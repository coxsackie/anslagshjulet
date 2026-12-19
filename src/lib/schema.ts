import { z } from 'zod';
import { isIsoDate } from './dates.ts';
import type { Vocabulary } from './vocabulary.ts';

const isoDate = z.string().refine(isIsoDate, 'måste vara ett giltigt datum, ÅÅÅÅ-MM-DD');
const text = z.string().trim().min(1);
const optionalText = text.nullable();
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'får bara innehålla a–z, 0–9 och bindestreck');
const programId = z.string().regex(/^F\d{3,}$/, 'måste se ut som F001');
const sourceId = z.string().regex(/^K\d{3,}$/, 'måste se ut som K001');
const months = z.array(z.number().int().min(1).max(12));

const oneOf = (values: string[]) =>
  z.string().refine((v) => values.includes(v), { error: (i) => `"${i.input}" finns inte i config/vocabulary.yaml` });
const listOf = (values: string[]) =>
  z.array(oneOf(values)).refine((v) => new Set(v).size === v.length, 'innehåller samma värde två gånger');

export function buildSchemas(v: Vocabulary) {
  const evidence = z
    .strictObject({
      field: text,
      old: z.unknown(),
      new: z.unknown(),
      date: isoDate,
      by: oneOf(v.checked_by),
      quote: text.optional(),
      url: z.url({ protocol: /^https?$/ }).optional(),
      note: text.optional(),
    })
    .refine((e) => (e.by === 'human' && e.note) || (e.quote && e.url), {
      message: 'kräver ordagrant citat (quote) och url; bara en människa får ange en motivering (note) i stället',
    });

  const program = z.strictObject({
    id: programId,
    slug,
    fields: listOf(v.fields.map((f) => f.id)).min(1),
    funder: slug,
    name: text,
    subject: text,
    eligibility: text,
    career_level: text,
    geography: text,
    amount: text,
    amount_type: text,
    duration: text,
    notes: optionalText,
    dates: z.strictObject({
      opens_text: text,
      closes_text: text,
      basis: text,
      status: oneOf(v.date_statuses),
      opens_months: months,
      opens_precision: oneOf(v.date_precision).nullable(),
      closes_months: months,
      closes_precision: oneOf(v.date_precision).nullable(),
      next_opening: isoDate.nullable(),
      next_deadline: isoDate.nullable(),
      recurrence: oneOf(v.date_recurrence).optional(),
      next_year: z.number().int().min(2026).max(2100).optional(),
      opens_kind: oneOf(v.opens_kinds).optional(),
    }),
    tags: z.strictObject({
      career: listOf(v.career_tags.map((t) => t.value)).min(1),
      topics: listOf(v.topic_tags.map((t) => t.value)).min(1),
      support_type: oneOf(v.support_types),
      funder_type: oneOf(v.funder_types),
      geo_level: oneOf(v.geo_levels),
      profession_requirement: oneOf(v.profession_requirement.map((p) => p.value)).nullable(),
      institutions: z.array(slug),
      regions: z.array(slug),
    }),
    status: oneOf(v.program_statuses),
    sources: z.array(sourceId).min(1),
    source_status: oneOf(v.source_statuses),
    last_checked: isoDate,
    checked_by: oneOf(v.checked_by),
    next_check: isoDate,
    evidence: z.array(evidence),
    /** Sätts av agenten när den inte kunde bekräfta uppgifterna. Visas överst på programsidan. */
    attention: oneOf(v.attention.map((a) => a.value)).optional(),
    status_history: z.array(z.strictObject({ date: isoDate, note: text })),
  });

  return {
    program,
    funder: z.strictObject({ id: slug, name: text }),
    source: z.strictObject({
      id: sourceId,
      title: text,
      url: z.url({ protocol: /^https?$/ }),
      last_checked: isoDate,
      link_status: oneOf(v.link_statuses),
      /** När länken senast provades. last_checked är när innehållet lästes. */
      link_checked: isoDate.optional(),
    }),
    institution: z.strictObject({
      id: slug,
      name: text,
      category: text,
      reviewed: text,
      entry: text,
      result: text,
      sources: z.array(sourceId).min(1),
      last_checked: isoDate,
      /** Orterna (regionerna) som lärosätet ligger i. Används av valet "Var arbetar du?". */
      regions: z.array(slug).min(1).optional(),
    }),
    region: z.strictObject({
      id: slug,
      name: text,
      /** Största orterna, som visas inom parentes efter regionens namn. */
      cities: text.optional(),
      environment: text,
      funding_paths: text,
      result: text,
      sources: z.array(sourceId).min(1),
      last_checked: isoDate,
    }),
    toVerify: z.strictObject({
      name: text,
      relevance: text,
      eligibility: text,
      amount: text,
      opens: text,
      closes: text,
      review_status: text,
      source: sourceId.nullable(),
      moved_to: programId.nullable(),
    }),
  };
}

type Schemas = ReturnType<typeof buildSchemas>;
export type Program = z.infer<Schemas['program']>;
export type Funder = z.infer<Schemas['funder']>;
export type Source = z.infer<Schemas['source']>;
export type Institution = z.infer<Schemas['institution']>;
export type Region = z.infer<Schemas['region']>;
export type ToVerify = z.infer<Schemas['toVerify']>;
