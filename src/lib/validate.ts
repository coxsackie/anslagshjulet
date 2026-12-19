import type { z } from 'zod';
import { factFields, hash, type Baseline } from './baseline.ts';
import type { Dataset } from './data.ts';
import { buildSchemas, type Program } from './schema.ts';
import type { Vocabulary } from './vocabulary.ts';

/** Returnerar alla fel i datan som läsbara rader. Tom lista betyder att bygget får fortsätta. */
export function validateDataset(data: Dataset, vocabulary: Vocabulary, baseline: Baseline): string[] {
  const errors: string[] = [];
  const schemas = buildSchemas(vocabulary);

  const check = (where: string, schema: z.ZodType, value: unknown) => {
    const result = schema.safeParse(value);
    if (result.success) return true;
    for (const issue of result.error.issues) errors.push(`${where}: ${issue.path.join('.') || 'posten'} ${issue.message}`);
    return false;
  };
  const unique = (what: string, entries: [key: string, where: string][]) => {
    const seen = new Map<string, string>();
    for (const [key, where] of entries) {
      if (seen.has(key)) errors.push(`Dubblett: ${what} "${key}" finns i både ${seen.get(key)} och ${where}`);
      else seen.set(key, where);
    }
  };

  data.funders.forEach((f, i) => check(`funders.yaml #${i + 1}`, schemas.funder, f));
  data.sources.forEach((s, i) => check(`sources.yaml #${i + 1} (${s?.id})`, schemas.source, s));
  data.institutions.forEach((x, i) => check(`institutions.yaml #${i + 1}`, schemas.institution, x));
  data.regions.forEach((x, i) => check(`regions.yaml #${i + 1}`, schemas.region, x));
  data.toVerify.forEach((x, i) => check(`to_verify.yaml #${i + 1}`, schemas.toVerify, x));
  const programs = data.programs.filter(({ file, data: p }) => check(file, schemas.program, p));

  unique('finansiär', data.funders.map((f) => [f.id, 'funders.yaml']));
  unique('finansiärsnamn', data.funders.map((f) => [f.name, 'funders.yaml']));
  unique('källa', data.sources.map((s) => [s.id, 'sources.yaml']));
  unique('käll-URL', data.sources.map((s) => [s.url, s.id]));
  unique('lärosäte', data.institutions.map((x) => [x.id, 'institutions.yaml']));
  unique('region', data.regions.map((x) => [x.id, 'regions.yaml']));
  unique('Post-ID', programs.map(({ file, data: p }) => [p.id, file]));
  unique('slug', programs.map(({ file, data: p }) => [p.slug, file]));
  unique('program', programs.map(({ file, data: p }) => [`${p.funder} / ${p.name} / ${p.subject}`, file]));

  const funders = new Set(data.funders.map((f) => f.id));
  const sources = new Map(data.sources.map((s) => [s.id, s]));
  const institutions = new Set(data.institutions.map((x) => x.id));
  const regions = new Set(data.regions.map((x) => x.id));
  const programIds = new Set(programs.map(({ data: p }) => p.id));
  const checkSources = (where: string, ids: string[]) => {
    for (const id of ids) {
      const source = sources.get(id);
      if (!source) errors.push(`${where}: källan ${id} finns inte i sources.yaml`);
      else if (source.link_status === 'Trasig') errors.push(`${where}: källan ${id} är trasig (${source.url})`);
    }
  };

  for (const x of data.institutions) checkSources(`Lärosäte ${x.name}`, x.sources ?? []);
  for (const x of data.institutions) for (const id of x.regions ?? []) if (!regions.has(id)) errors.push(`Lärosäte ${x.name}: okänd region ${id}`);
  for (const x of data.regions) checkSources(`Region ${x.name}`, x.sources ?? []);
  for (const x of data.toVerify) {
    if (x.source) checkSources(`Att verifiera: ${x.name}`, [x.source]);
    if (x.moved_to && !programIds.has(x.moved_to)) errors.push(`Att verifiera: ${x.name} pekar på ${x.moved_to} som inte finns`);
  }

  for (const { file, data: p } of programs) {
    if (file !== `${p.id}-${p.slug}.yaml`) errors.push(`${file}: filen ska heta ${p.id}-${p.slug}.yaml`);
    if (!funders.has(p.funder)) errors.push(`${file}: finansiären ${p.funder} finns inte i funders.yaml`);
    checkSources(file, p.sources);
    for (const id of p.tags.institutions) if (!institutions.has(id)) errors.push(`${file}: okänt lärosäte ${id}`);
    for (const id of p.tags.regions) if (!regions.has(id)) errors.push(`${file}: okänd region ${id}`);
    checkDates(file, p, errors);
    checkAgainstBaseline(file, p, baseline, errors);
  }

  for (const id of Object.keys(baseline.programs)) {
    if (!programIds.has(id)) errors.push(`${id}: programmet saknas eller är ogiltigt. Program raderas aldrig; sätt status Avslutad`);
  }
  for (const [id, name] of Object.entries(baseline.funders)) {
    const current = data.funders.find((f) => f.id === id);
    if (!current) errors.push(`Finansiären ${id} saknas i funders.yaml`);
    else if (current.name !== name) errors.push(`Finansiären ${id} har bytt namn från "${name}" till "${current.name}"`);
  }
  return errors;
}

function checkDates(file: string, p: Program, errors: string[]) {
  const d = p.dates;
  const confirmed = d.status === 'Bekräftad kommande deadline';
  if (confirmed !== (d.next_deadline !== null)) {
    errors.push(`${file}: datumstatus "${d.status}" stämmer inte med next_deadline ${d.next_deadline ?? 'tom'}`);
  }
  if (d.next_opening && d.next_deadline && d.next_opening >= d.next_deadline) {
    errors.push(`${file}: öppningen ${d.next_opening} ligger inte före deadline ${d.next_deadline}`);
  }
  if ((d.recurrence === 'biennial') !== (d.next_year !== undefined)) {
    errors.push(`${file}: next_year ska anges om, och bara om, recurrence är biennial`);
  }
  if (d.opens_kind && d.opens_months.length === 0) errors.push(`${file}: opens_kind kräver opens_months`);
  for (const side of ['opens', 'closes'] as const) {
    if ((d[`${side}_months`].length > 0) !== (d[`${side}_precision`] !== null)) {
      errors.push(`${file}: ${side}_precision ska anges om, och bara om, ${side}_months har värden`);
    }
  }
}

/** Nya program saknar utgångsvärden. Då krävs evidence för de uppgifter en sökande planerar efter. */
const NEW_PROGRAM_NEEDS_EVIDENCE = new Set([
  'eligibility', 'amount', 'dates.opens_text', 'dates.closes_text', 'dates.next_opening', 'dates.next_deadline',
]);
const isUnknown = (value: unknown) => value === null || (typeof value === 'string' && value.startsWith('Ej verifierat'));

function checkAgainstBaseline(file: string, p: Program, baseline: Baseline, errors: string[]) {
  const base = baseline.programs[p.id];
  if (base && base.slug !== p.slug) errors.push(`${file}: slug har ändrats från ${base.slug}. Slug är stabil`);
  if (base && base.funder !== p.funder) errors.push(`${file}: finansiären har ändrats från ${base.funder}`);
  for (const [field, value] of Object.entries(factFields(p))) {
    if (field === 'id' || field === 'slug' || field === 'funder') continue;
    if (base ? base.fields[field] === hash(value) : !NEW_PROGRAM_NEEDS_EVIDENCE.has(field) || isUnknown(value)) continue;
    const latest = p.evidence.filter((e) => e.field === field).at(-1);
    if (!latest || hash(latest.new) !== hash(value)) errors.push(`${file}: ${field} är ändrat utan evidence för det nya värdet`);
  }
}
