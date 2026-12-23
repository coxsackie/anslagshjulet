import type { Dataset } from './data.ts';
import { checkLevelOf } from './level.ts';
import { dateStatusOf } from './schedule.ts';
import type { Program } from './schema.ts';
import type { Vocabulary } from './vocabulary.ts';
import { makeXlsx } from './xlsx.ts';

/** Nedladdningsfilerna. Texterna är ordagranna; belopp och datum räknas aldrig om. */
export const LICENSE = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed.sv' };
export const DISCLAIMER =
  'Uppgifterna sammanställs från finansiärernas egna webbplatser och kan vara ofullständiga eller inaktuella. Kontrollera alltid aktuell utlysning hos finansiären och ditt lärosätes interna tidsfrister.';

interface Context { data: Dataset; vocabulary: Vocabulary; today: string; urlOf: (slug: string) => string }
interface Column { title: string; width: number; about: string; value: (p: Program) => string }

/** Kolumnerna i CSV och Excel, i ordning. Beskrivningarna visas också på nedladdningssidan. */
export function columnsFor({ data, vocabulary: v, today, urlOf }: Context): Column[] {
  const funders = new Map(data.funders.map((f) => [f.id, f.name]));
  const sources = new Map(data.sources.map((s) => [s.id, s.url]));
  const places = new Map([...data.institutions, ...data.regions].map((p) => [p.id, p.name]));
  const list = (values: string[]) => values.join('; ');
  const column = (title: string, width: number, about: string, value: Column['value']): Column => ({ title, width, about, value });
  return [
    column('Post-ID', 9, 'Programmets stabila nummer. Ändras aldrig.', (p) => p.id),
    column('Finansiär', 34, '', (p) => funders.get(p.funder)!),
    column('Program', 38, '', (p) => p.name),
    column('Ämne', 34, 'Finansiärens ämne, i fritext.', (p) => p.subject),
    column('Vem kan söka', 50, 'Behörighet, i fritext.', (p) => p.eligibility),
    column('Karriärsteg', 28, 'I fritext.', (p) => p.career_level),
    column('Geografi', 24, 'I fritext.', (p) => p.geography),
    column('Belopp', 28, 'Ordagrant. Räknas aldrig om.', (p) => p.amount),
    column('Typ av beloppsuppgift', 20, 'Vad beloppet avser.', (p) => p.amount_type),
    column('Bidragsperiod', 20, '', (p) => p.duration),
    column('Öppnar', 26, 'Som uppgiften lyder i källan, ibland bara månad eller årstid.', (p) => p.dates.opens_text),
    column('Stänger', 26, 'Som uppgiften lyder i källan, ibland bara månad eller årstid.', (p) => p.dates.closes_text),
    column('Underlag för datum', 26, '', (p) => p.dates.basis),
    column('Bekräftad öppning', 14, 'ÅÅÅÅ-MM-DD. Tom när datumet inte är bekräftat.', (p) => p.dates.next_opening ?? ''),
    column('Bekräftad sista dag', 14, 'ÅÅÅÅ-MM-DD. Tom när datumet inte är bekräftat. Kan ha passerat.', (p) => p.dates.next_deadline ?? ''),
    column('Datumstatus', 30, 'Vad vi vet om nästa omgång.', (p) => dateStatusOf(p, today)),
    column('Karriärtaggar', 28, 'Används i filtret. Flera värden skiljs med semikolon.', (p) => list(p.tags.career)),
    column('Ämnestaggar', 34, 'Används i filtret. Flera värden skiljs med semikolon.', (p) => list(p.tags.topics)),
    column('Krav på yrke', 22, 'Om programmet bara är öppet för vissa yrken.', (p) => v.profession_requirement.find((r) => r.value === p.tags.profession_requirement)?.label ?? ''),
    column('Stödform', 22, '', (p) => p.tags.support_type),
    column('Finansiärstyp', 26, '', (p) => p.tags.funder_type),
    column('Geografisk nivå', 16, '', (p) => p.tags.geo_level),
    column('Lärosäte eller region', 26, 'Ifyllt när programmet är knutet till en plats.', (p) => list([...p.tags.institutions, ...p.tags.regions].map((id) => places.get(id)!))),
    column('Bra att veta', 40, '', (p) => p.notes ?? ''),
    column('Programstatus', 13, 'Avslutade program finns kvar i filen.', (p) => p.status),
    column('Kontrollnivå', 24, 'Räknas fram ur vem som kan söka, datum och belopp. Se Källor och metod.', (p) => checkLevelOf(p, v, today).value),
    column('Senast kontrollerad', 14, 'ÅÅÅÅ-MM-DD.', (p) => p.last_checked),
    column('Källor', 50, 'Webbadresser, skilda med mellanslag.', (p) => p.sources.map((id) => sources.get(id)!).join(' ')),
    column('Sida på Anslagshjulet', 44, '', (p) => urlOf(p.slug)),
  ];
}

const programsOf = (c: Context) => c.data.programs.map(({ data }) => data);
const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

export function toCsv(c: Context): string {
  const columns = columnsFor(c);
  return [columns.map((x) => x.title), ...programsOf(c).map((p) => columns.map((x) => x.value(p)))].map((row) => `${row.map(quote).join(',')}\r\n`).join('');
}

export function toJson(c: Context): string {
  const funders = new Map(c.data.funders.map((f) => [f.id, f.name]));
  const sources = new Map(c.data.sources.map((s) => [s.id, s]));
  return JSON.stringify({
    title: 'Anslagshjulet', generated: c.today, license: LICENSE, disclaimer: DISCLAIMER,
    programs: programsOf(c).map((p) => ({
      ...p,
      funder: { id: p.funder, name: funders.get(p.funder) },
      url: c.urlOf(p.slug),
      sources: p.sources.map((id) => ({ id, title: sources.get(id)!.title, url: sources.get(id)!.url })),
    })),
  }, null, 1);
}

export function toXlsx(c: Context): Buffer {
  const columns = columnsFor(c);
  return makeXlsx([
    { name: 'Program', filter: true, widths: columns.map((x) => x.width), rows: [columns.map((x) => x.title), ...programsOf(c).map((p) => columns.map((x) => x.value(p)))] },
    {
      name: 'Om filen', widths: [26, 110],
      rows: [
        ['Anslagshjulet', 'Forskningsfinansiering inom medicin och hälsa'],
        ['Hämtad från', c.urlOf('').replace(/program\/$/, '')], ['Skapad', c.today],
        ['Licens', `${LICENSE.name}, ${LICENSE.url}. Ange källan: Anslagshjulet, Fotios Papadopoulos.`], ['Observera', DISCLAIMER],
        ...columns.filter((x) => x.about).map((x) => [x.title, x.about]),
      ],
    },
  ]);
}
