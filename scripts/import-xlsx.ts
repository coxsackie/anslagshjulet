/**
 * Engångsimport från Excel till YAML. Efter importen är YAML-filerna master.
 * Skriptet vägrar köra om det redan finns program, så att senare ändringar inte skrivs över.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import readXlsxFile from 'read-excel-file/node';
import { stringify } from 'yaml';
import { makeBaseline } from '../src/lib/baseline.ts';
import { confirmedOpening, precisionOf } from '../src/lib/dates.ts';
import type { Funder, Institution, Program, Region, Source, ToVerify } from '../src/lib/schema.ts';
import { slugify } from '../src/lib/slug.ts';

const XLSX = 'data/Forskningsfinansiarer_medicin_halsa_v2.xlsx';
/** Datum då Excel-filens "nästa kända deadline" räknades fram, enligt fliken Datamodell. */
const DATA_AS_OF = '2026-12-10';

if (existsSync('data/programs') && readdirSync('data/programs').length > 0) {
  console.error('data/programs innehåller redan filer. YAML är master, så importen körs inte igen.');
  process.exit(1);
}

const workbook = await readXlsxFile(XLSX);

type Row = Record<string, string | null>;

function cellText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim() || null;
}

/** Läser en flik som rader med kolumnrubriken som nyckel. Rubrikraden hittas via sin första cell. */
function readSheet(name: string, firstHeader: string): Row[] {
  const sheet = workbook.find((s) => s.sheet === name);
  if (!sheet) throw new Error(`Fliken ${name} saknas`);
  const cells = sheet.data.map((row) => row.map(cellText));
  const headerRow = cells.findIndex((row) => row[0] === firstHeader);
  if (headerRow < 0) throw new Error(`Rubrikraden i fliken ${name} saknas`);
  const headers = cells[headerRow];
  return cells
    .slice(headerRow + 1)
    .filter((row) => row.some((cell) => cell !== null))
    .map((row) => Object.fromEntries(headers.flatMap((h, i) => (h ? [[h, row[i]]] : []))));
}

const required = (row: Row, column: string): string => {
  const value = row[column];
  if (value === null || value === undefined) throw new Error(`${column} saknas i ${JSON.stringify(row)}`);
  return value;
};
const list = (value: string | null) => (value ? value.split(';').map((s) => s.trim()).filter(Boolean) : []);
const sourceList = (row: Row, columns: string[]) => columns.flatMap((c) => row[c] ?? []);

const sources: Source[] = readSheet('Källor', 'Käll-ID').map((r) => ({
  id: required(r, 'Käll-ID'),
  title: required(r, 'Sida / dokument'),
  url: required(r, 'Fullständig URL'),
  last_checked: required(r, 'Kontrolldatum'),
  link_status: 'Ej kontrollerad',
}));

const institutions: Institution[] = readSheet('Lärosäten', 'Lärosäte').map((r) => ({
  id: slugify(required(r, 'Lärosäte')),
  name: required(r, 'Lärosäte'),
  category: required(r, 'Kategori'),
  reviewed: required(r, 'Vad kunde granskas?'),
  entry: required(r, 'Ingång / lista'),
  result: required(r, 'Resultat och begränsning'),
  sources: sourceList(r, ['Källa 1', 'Källa 2']),
  last_checked: required(r, 'Kontrollerat'),
}));

const regions: Region[] = readSheet('Regioner', 'Region').map((r) => ({
  id: slugify(required(r, 'Region')),
  name: required(r, 'Region'),
  environment: required(r, 'Sjukhus / forskningsmiljö'),
  funding_paths: required(r, 'Finansieringsvägar'),
  result: required(r, 'Resultat och begränsning'),
  sources: sourceList(r, ['Källa 1', 'Källa 2']),
  last_checked: required(r, 'Kontrollerat'),
}));

const toVerify: ToVerify[] = readSheet('Fler att verifiera', 'Anslagsgivare').map((r) => ({
  name: required(r, 'Anslagsgivare'),
  relevance: required(r, 'Ämne / relevans'),
  eligibility: required(r, 'Behörighet'),
  amount: required(r, 'Vanlig storlek'),
  opens: required(r, 'Öppnar'),
  closes: required(r, 'Stänger'),
  review_status: required(r, 'Granskningsläge'),
  source: /^K\d+$/.test(r['Listkälla'] ?? '') ? r['Listkälla'] : null,
  moved_to: r['Granskningsläge']?.match(/Flyttad till Finansiering \((F\d+)\)/)?.[1] ?? null,
}));

/** Skrivsätt i kolumnerna Anslagsgivare och Geografi som pekar ut ett lärosäte eller en region. */
const word = (pattern: string) => new RegExp(`(?<!\\p{L})(?:${pattern})(?!\\p{L})`, 'u');
const INSTITUTION_NAMES: Record<string, RegExp> = {
  'karolinska-institutet': word('Karolinska Institutets?|KI(?::s)?'),
  'uppsala-universitet': word('Uppsala universitet|UU'),
  'lunds-universitet': word('Lunds universitet|LU'),
  'goteborgs-universitet': word('Göteborgs universitet|Sahlgrenska akademin'),
  'umea-universitet': word('Umeå universitets?'),
  'linkopings-universitet': word('Linköpings universitet|LiU'),
  'orebro-universitet': word('Örebro universitet'),
  'chalmers-tekniska-hogskola': word('Chalmers'),
  'lulea-tekniska-universitet': word('Luleå tekniska universitet'),
  'hogskolan-kristianstad': word('Högskolan Kristianstad|HKR'),
  'hogskolan-i-boras': word('Högskolan i Borås'),
  'jonkoping-university': word('Hälsohögskolan Jönköping|HHJ'),
  'malmo-universitet': word('Malmö'),
  linneuniversitetet: word('Linné'),
  'hogskolan-i-halmstad': word('Halmstad'),
  'blekinge-tekniska-hogskola': word('BTH'),
  'sveriges-lantbruksuniversitet': word('SLU'),
  'roda-korsets-hogskola': word('Röda Korsets'),
};
const REGION_NAMES: Record<string, RegExp> = {
  ...Object.fromEntries(regions.map((r) => [r.id, word(`Region ${r.name}`)])),
  'vastra-gotaland': word('Västra Götalandsregionen|VGR'),
  'jamtland-harjedalen': word('Region Jämtland Härjedalen|Östersunds sjukhus'),
  ostergotland: word('Region Östergötland|Östgötaregionens'),
};
for (const id of Object.keys(INSTITUTION_NAMES)) if (!institutions.some((x) => x.id === id)) throw new Error(`Okänt lärosäte ${id}`);
for (const id of Object.keys(REGION_NAMES)) if (!regions.some((x) => x.id === id)) throw new Error(`Okänd region ${id}`);
const matching = (names: Record<string, RegExp>, text: string) =>
  Object.entries(names).filter(([, pattern]) => pattern.test(text)).map(([id]) => id);

const PROFESSION_TAGS = ['Läkare', 'Kliniskt verksam', 'Vårdprofession'];
const funders = new Map<string, Funder>();

const programs: Program[] = readSheet('Finansiering', 'Anslagsgivare').map((r) => {
  const funderName = required(r, 'Anslagsgivare');
  const funderId = slugify(funderName);
  const known = funders.get(funderId);
  if (known && known.name !== funderName) throw new Error(`Två finansiärer får samma id: ${known.name}, ${funderName}`);
  funders.set(funderId, { id: funderId, name: funderName });

  const opens = required(r, 'Öppnar / brukar öppna');
  const closes = required(r, 'Stänger / brukar stänga');
  const opensMonths = list(r['Öppnar månad(er)']).map(Number);
  const closesMonths = list(r['Stänger månad(er)']).map(Number);
  const deadline = r['Nästa kända deadline'];
  const career = list(r['Karriärtaggar']);
  const place = `${funderName} | ${required(r, 'Geografi / anknytning')}`;

  const primary = sources.find((s) => s.id === r['Källa 1']);
  if (primary?.url !== r['Primär URL']) throw new Error(`${r['Post-ID']}: Primär URL är inte samma som Källa 1`);

  return {
    id: required(r, 'Post-ID'),
    slug: required(r, 'Slug'),
    fields: ['medicin-halsa'],
    funder: funderId,
    name: required(r, 'Program / stödform'),
    subject: required(r, 'Ämne'),
    eligibility: required(r, 'Vem kan söka?'),
    career_level: required(r, 'Karriärnivå'),
    geography: required(r, 'Geografi / anknytning'),
    amount: required(r, 'Storlek per mottagare / projekt'),
    amount_type: required(r, 'Typ av beloppsuppgift'),
    duration: required(r, 'Bidragsperiod'),
    notes: r['Viktigt att känna till'],
    dates: {
      opens_text: opens,
      closes_text: closes,
      basis: required(r, 'Underlag för datum'),
      status: required(r, 'Datumstatus'),
      opens_months: opensMonths,
      opens_precision: opensMonths.length > 0 ? precisionOf(opens) : null,
      closes_months: closesMonths,
      closes_precision: closesMonths.length > 0 ? precisionOf(closes) : null,
      next_opening: confirmedOpening(opens, deadline, DATA_AS_OF),
      next_deadline: deadline,
    },
    tags: {
      career,
      topics: list(r['Ämnestaggar']),
      support_type: required(r, 'Stödform'),
      funder_type: required(r, 'Finansiärstyp'),
      geo_level: required(r, 'Geografisk nivå'),
      profession_requirement: career.some((t) => PROFESSION_TAGS.includes(t)) ? 'unclear' : null,
      institutions: matching(INSTITUTION_NAMES, place),
      regions: matching(REGION_NAMES, place),
    },
    status: required(r, 'Programstatus'),
    sources: sourceList(r, ['Källa 1', 'Källa 2', 'Källa 3']),
    source_status: required(r, 'Källstatus'),
    last_checked: required(r, 'Kontrollerat'),
    checked_by: 'import',
    next_check: required(r, 'Nästa kontroll'),
    evidence: [],
    status_history: [],
  };
});

const funderList = [...funders.values()].sort((a, b) => a.id.localeCompare(b.id));
const save = (path: string, value: unknown) => writeFileSync(path, stringify(value, { lineWidth: 0 }));

mkdirSync('data/programs', { recursive: true });
for (const p of programs) save(`data/programs/${p.id}-${p.slug}.yaml`, p);
save('data/funders.yaml', funderList);
save('data/sources.yaml', sources);
save('data/institutions.yaml', institutions);
save('data/regions.yaml', regions);
save('data/to_verify.yaml', toVerify);
writeFileSync('data/baseline.json', `${JSON.stringify(makeBaseline(programs, funderList), null, 1)}\n`);
console.log(`Importerade ${programs.length} program, ${funderList.length} finansiärer, ${sources.length} källor, ${institutions.length} lärosäten, ${regions.length} regioner och ${toVerify.length} att verifiera.`);
