import { createHash } from 'node:crypto';
import type { Program } from './schema.ts';

/** Fält som får ändras utan citat: bokföring samt importens förslag som Fotis avgör. */
const EXEMPT = new Set([
  'last_checked', 'checked_by', 'next_check', 'evidence', 'status_history', 'attention',
  'tags.profession_requirement', 'tags.institutions', 'tags.regions',
]);

export interface Baseline {
  funders: Record<string, string>;
  programs: Record<string, { slug: string; funder: string; fields: Record<string, string> }>;
}

export const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex').slice(0, 12);

/** Alla sakuppgifter i ett program som platta sökvägar, t.ex. "dates.next_deadline". */
export function factFields(program: Program): Record<string, unknown> {
  const { dates, tags, ...rest } = program;
  const prefixed = (prefix: string, group: object) =>
    Object.fromEntries(Object.entries(group).map(([key, value]) => [`${prefix}.${key}`, value]));
  const out = { ...rest, ...prefixed('dates', dates), ...prefixed('tags', tags) };
  return Object.fromEntries(Object.entries(out).filter(([key]) => !EXEMPT.has(key)));
}

export function makeBaseline(programs: Program[], funders: { id: string; name: string }[]): Baseline {
  return {
    funders: Object.fromEntries(funders.map((f) => [f.id, f.name])),
    programs: Object.fromEntries(
      programs.map((p) => [
        p.id,
        {
          slug: p.slug,
          funder: p.funder,
          fields: Object.fromEntries(Object.entries(factFields(p)).map(([k, v]) => [k, hash(v)])),
        },
      ]),
    ),
  };
}
