import type { Dataset } from './data.ts';
import { searchable } from './filter.ts';
import type { Row } from './listing.ts';
import { scheduleText } from './schedule.ts';
import { slugify } from './slug.ts';
import type { Vocabulary } from './vocabulary.ts';

/**
 * Sökrutans träffar. Filen /sok.json byggs av searchEntries() och hämtas först när någon klickar i rutan.
 * Här ligger inget som bara finns i Node vid körning, eftersom findEntries() körs i webbläsaren.
 */
export const KINDS = [
  { id: 'amne', label: 'Ämnen', limit: 3 },
  { id: 'finansiar', label: 'Finansiärer', limit: 4 },
  { id: 'larosate', label: 'Lärosäten', limit: 2 },
  { id: 'region', label: 'Regioner', limit: 2 },
  { id: 'program', label: 'Program', limit: 6 },
] as const;
export type Kind = (typeof KINDS)[number]['id'];

/** id = ämnets värde i filtret eller sidans slug. text = övriga ord som ger träff, redan normaliserade. */
export interface Entry { kind: Kind; id: string; name: string; detail?: string; text: string }

export function searchEntries(data: Dataset, v: Vocabulary, rows: Row[]): Entry[] {
  const entry = (kind: Kind, id: string, name: string, words = '', detail?: string): Entry => ({ kind, id, name, detail, text: searchable(`${name} ${words}`) });
  return [
    ...v.topic_tags.map((t) => entry('amne', slugify(t.value), t.value, t.terms)),
    ...data.funders.filter((f) => rows.some((r) => r.program.funder === f.id)).map((f) => entry('finansiar', f.id, f.name)),
    ...data.institutions.map((x) => entry('larosate', x.id, x.name)),
    ...data.regions.map((x) => entry('region', x.id, x.name, 'region')),
    ...rows.map((r) => entry('program', r.program.slug, r.program.name, `${r.funder} ${r.program.subject} ${r.program.id}`, `${r.funder} · ${scheduleText(r.schedule)}`)),
  ];
}

/** Varje skrivet ord ska börja ett ord i träffen. Längre ord får också stå inne i ett ord ("barncancer"). */
export function findEntries(entries: Entry[], query: string): { kind: Kind; label: string; found: Entry[]; total: number }[] {
  const words = searchable(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  // 0 = namnet börjar så, 1 = ett ord i namnet börjar så, 2 = övriga träffar.
  const rank = (e: Entry) => {
    const name = searchable(e.name);
    if (name.startsWith(words.join(' '))) return 0;
    return words.every((w) => ` ${name}`.includes(` ${w}`)) ? 1 : 2;
  };
  const fits = (e: Entry) => words.every((w) => (w.length <= 3 ? ` ${e.text}`.includes(` ${w}`) : e.text.includes(w)));
  return KINDS.map(({ id, label, limit }) => {
    const found = entries.filter((e) => e.kind === id && fits(e)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'sv'));
    return { kind: id, label, found: found.slice(0, limit), total: found.length };
  }).filter((g) => g.total > 0);
}
