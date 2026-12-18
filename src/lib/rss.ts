import type { Baseline } from './baseline.ts';
import type { Dataset } from './data.ts';
import { careerLabel } from './listing.ts';
import { shortDate } from './schedule.ts';
import type { Program } from './schema.ts';
import type { Vocabulary } from './vocabulary.ts';

/** Antal ändringar i varje flöde. */
export const RSS_LIMIT = 50;

/** Fälten som visas i flödet. Övriga ändringar är uträknade värden som redan framgår av dessa. */
const LABELS: Record<string, string> = {
  name: 'Namn', status: 'Programstatus', eligibility: 'Vem kan söka', career_level: 'Karriärsteg', subject: 'Ämne',
  amount: 'Belopp', amount_type: 'Typ av beloppsuppgift', duration: 'Bidragsperiod', geography: 'Geografi', notes: 'Bra att veta',
  'dates.opens_text': 'Öppnar', 'dates.closes_text': 'Stänger', 'dates.status': 'Vad vi vet om datumen',
  'tags.career': 'Karriärsteg i filtret', 'tags.topics': 'Ämnen i filtret', 'tags.support_type': 'Stödform',
  'tags.funder_type': 'Finansiärstyp', 'tags.geo_level': 'Geografisk nivå', 'tags.profession_requirement': 'Krav på yrke',
  'tags.institutions': 'Lärosäte', 'tags.regions': 'Region',
};

export interface Change { guid: string; date: string; title: string; lines: string[]; program: Program }

/** En post per program och dag, nyast först. */
export function changesOf(data: Dataset, v: Vocabulary, baseline: Baseline): Change[] {
  const places = new Map([...data.institutions, ...data.regions].map((p) => [p.id, p.name]));
  const funders = new Map(data.funders.map((f) => [f.id, f.name]));
  const show = (field: string, value: unknown): string => {
    const list = (Array.isArray(value) ? value : [value]).filter((x) => x !== null && x !== undefined && x !== '');
    const word = (x: unknown) =>
      field === 'tags.career' ? careerLabel(String(x), v) :
      field === 'tags.profession_requirement' ? (v.profession_requirement.find((r) => r.value === x)?.label ?? String(x)) : (places.get(String(x)) ?? String(x));
    return list.map(word).join(', ') || 'ingen uppgift';
  };

  return data.programs
    .flatMap(({ data: program }) => {
      const dates = [...new Set(program.evidence.map((e) => e.date))].sort();
      return dates.flatMap((date): Change[] => {
        const isNew = !baseline.programs[program.id] && date === dates[0];
        // Ändras samma fält flera gånger på en dag visas det första gamla och det sista nya värdet.
        const fields = new Map<string, { old: unknown; new: unknown }>();
        for (const e of program.evidence) {
          if (e.date === date && LABELS[e.field]) fields.set(e.field, { old: fields.has(e.field) ? fields.get(e.field)!.old : e.old, new: e.new });
        }
        if (fields.size === 0 && !isNew) return [];
        const lines = [...fields].map(([field, change]) => {
          const now = `${LABELS[field]}: ${show(field, change.new)}`;
          return isNew ? now : `${now} (tidigare: ${show(field, change.old)})`;
        });
        const title = `${isNew ? 'Nytt program' : 'Ändrat'}: ${program.name} – ${funders.get(program.funder)}`;
        return [{ guid: `${program.id}-${date}`, date, title, lines, program }];
      });
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.program.id.localeCompare(b.program.id));
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`).toUTCString();

export function rssItem({ guid, date, title, lines }: Change, url: string): string {
  const html = `<p>Uppdaterat ${shortDate(date)}.</p><ul>${lines.map((l) => `<li>${escape(l)}</li>`).join('')}</ul>`;
  return `<item><title>${escape(title)}</title><link>${escape(url)}</link><guid isPermaLink="false">${guid}</guid><pubDate>${utc(date)}</pubDate><description>${escape(html)}</description></item>`;
}

/** style är adressen till stilmallen som gör flödet läsbart i en webbläsare. */
export const rssFeed = (o: { name: string; home: string; self: string; style?: string; latest?: string; items: string[] }) =>
  `<?xml version="1.0" encoding="UTF-8"?>
${o.style ? `<?xml-stylesheet type="text/css" href="${escape(o.style)}"?>\n` : ''}<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${escape(o.name)}</title><link>${escape(o.home)}</link><atom:link href="${escape(o.self)}" rel="self" type="application/rss+xml" />
<description>Nya och ändrade anslag inom medicin och hälsa. Kontrollera alltid aktuell utlysning hos finansiären.</description><language>sv</language>
${o.latest ? `<lastBuildDate>${utc(o.latest)}</lastBuildDate>\n` : ''}${o.items.join('\n')}
</channel></rss>
`;
