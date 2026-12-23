import { checkLevelOf } from './level.ts';
import type { Dataset } from './data.ts';
import { searchable, type ListItem } from './filter.ts';
import { dateStatusOf, scheduleOf, SOON_DAYS, type Schedule } from './schedule.ts';
import type { Program } from './schema.ts';
import { slugify } from './slug.ts';
import type { Vocabulary } from './vocabulary.ts';

export interface Option { value: string; label: string }
export interface Row { program: Program; funder: string; source: string; schedule: Schedule; badges: string[]; item: ListItem }

/** Karriärtaggens namn på sajten. Värdet i datan kan vara kortare, t.ex. "Senior" för "Senior forskare". */
export const careerLabel = (value: string, v: Vocabulary) => v.career_tags.find((t) => t.value === value)?.label ?? value;

const option = (label: string): Option => ({ value: slugify(label), label });

/** Karriärsteg som ett program ska visas för. Saknas uppgift om steg visas det för alla. */
export function stepsFor(tags: string[], v: Vocabulary): string[] {
  const choices = v.career_tags.filter((t) => t.kind === 'step' || t.kind === 'other');
  const known = v.career_tags.filter((t) => tags.includes(t.value));
  const decisive = known.filter((t) => ['step', 'other', 'all_after_phd'].includes(t.kind));
  const all = decisive.length === 0 || known.some((t) => t.all_steps);
  const afterPhd = known.some((t) => t.kind === 'all_after_phd');
  return choices.filter((t) => all || tags.includes(t.value) || (afterPhd && t.after_phd)).map((t) => t.value);
}

/** Yrkesval som ett program ska visas för. Bara `exclusive` döljer det för någon. */
export function professionsFor(tags: string[], requirement: string | null, v: Vocabulary): string[] {
  return v.profession_choices
    .filter((c) => requirement !== 'exclusive' || c.tags.some((t) => tags.includes(t)))
    .map((c) => c.id);
}

/** Ämnen som ett program ska visas för. Öppet ämne visas för alla ämnen inom samma fält. */
export function topicsFor(tags: string[], v: Vocabulary): string[] {
  const openFields = v.topic_tags.filter((t) => t.open && tags.includes(t.value)).map((t) => t.field);
  return v.topic_tags.filter((t) => tags.includes(t.value) || openFields.includes(t.field)).map((t) => t.value);
}

/** Ämnesvalen under sina rubriker, i bokstavsordning. Samma ordning överallt på sajten. */
export const topicGroups = (v: Vocabulary): { label: string; options: Option[] }[] =>
  v.topic_groups.map(({ id, label }) => ({
    label,
    options: v.topic_tags.filter((t) => t.group === id).map((t) => option(t.value)).sort((a, b) => a.label.localeCompare(b.label, 'sv')),
  }));

/** Lokala, nationella eller internationella: gruppen som programmets geografiska nivå hör till. */
export const geoGroupsFor = (level: string, v: Vocabulary) => v.geo_groups.filter((g) => g.levels.includes(level)).map((g) => g.id);

export function badgesFor(program: Program, v: Vocabulary): string[] {
  const { career, profession_requirement: requirement } = program.tags;
  const badges = v.career_tags.filter((t) => t.kind === 'badge' && career.includes(t.value)).map((t) => t.label ?? t.value);
  if (requirement === 'exclusive') {
    const who = v.career_tags.filter((t) => t.kind === 'profession' && career.includes(t.value)).map((t) => t.value.toLowerCase());
    badges.push(`Endast ${who.join(', ')}`);
  }
  if (requirement === 'unclear') badges.push(v.profession_requirement.find((r) => r.value === requirement)!.label);
  return [...new Set(badges)];
}

/**
 * Orterna ett lokalt program hör till. Har programmet egna regioner gäller bara de; annars lärosätenas orter.
 * Nationella och internationella program hör inte till någon ort och visas därför för alla orter.
 */
export function ortsFor(program: Program, data: Pick<Dataset, 'institutions'>, v: Vocabulary): string[] {
  const local = v.geo_groups.find((g) => g.places)?.levels.includes(program.tags.geo_level);
  if (!local) return [];
  if (program.tags.regions.length > 0) return program.tags.regions;
  const byInstitution = new Map(data.institutions.map((x) => [x.id, x.regions ?? []]));
  return [...new Set(program.tags.institutions.flatMap((id) => byInstitution.get(id) ?? []))];
}

/** Ortens namn på sajten, t.ex. "Skåne (Lund, Malmö)". */
export const ortLabel = (region: { name: string; cities?: string }) => (region.cities ? `${region.name} (${region.cities})` : region.name);

/** Valen i "Var arbetar du?": alla regioner, i bokstavsordning. */
export const ortOptions = (data: Pick<Dataset, 'regions'>): Option[] =>
  data.regions.map((r) => ({ value: r.id, label: ortLabel(r) })).sort((a, b) => a.label.localeCompare(b.label, 'sv'));

/** Typ av beloppsuppgift, eller null när beloppet inte är verifierat och typen inte säger något. */
export const amountType = (p: Program) => (p.amount.startsWith('Ej verifierat') ? null : p.amount_type.toLowerCase());

/** Alla program som ska synas i listan, med filtervärden och sorteringsordning uträknade för `today`. */
export const buildRows = (data: Dataset, v: Vocabulary, today: string) =>
  buildAllRows(data, v, today).filter((r) => r.program.status !== 'Avslutad');

/** Även avslutade program, vars sidor finns kvar så att gamla länkar fungerar. */
export function buildAllRows(data: Dataset, v: Vocabulary, today: string): Row[] {
  const funders = new Map(data.funders.map((f) => [f.id, f.name]));
  const sources = new Map(data.sources.map((s) => [s.id, s.url]));
  const places = new Map([...data.institutions, ...data.regions].map((p) => [p.id, p.name]));

  const rows = data.programs.map(({ data: program }): Row => {
    const t = program.tags;
    const schedule = scheduleOf(program, today);
    const funder = funders.get(program.funder)!;
    const text = [
      program.id, funder, program.name, program.subject, program.geography, ...t.topics,
      ...[...t.institutions, ...t.regions].map((id) => places.get(id)!),
    ].join(' ');
    return {
      program, funder,
      source: sources.get(program.sources[0])!,
      schedule,
      badges: badgesFor(program, v),
      item: {
        id: program.id,
        text: searchable(text),
        facets: {
          steg: stepsFor(t.career, v).map(slugify),
          yrke: professionsFor(t.career, t.profession_requirement, v),
          amne: topicsFor(t.topics, v).map(slugify),
          stod: [slugify(t.support_type)],
          typ: [slugify(t.funder_type)],
          niva: geoGroupsFor(t.geo_level, v),
          datum: [slugify(dateStatusOf(program, today))],
          kalla: [slugify(checkLevelOf(program, v, today).value)],
          inom: (schedule.closes.daysLeft ?? Infinity) <= SOON_DAYS ? [String(SOON_DAYS)] : [],
        },
        places: { larosate: t.institutions, region: t.regions, ort: ortsFor(program, data, v) },
        order: { stanger: 0, oppnar: 0, finansiar: 0 },
      },
    };
  });

  const name = (a: Row, b: Row) => a.funder.localeCompare(b.funder, 'sv') || a.program.name.localeCompare(b.program.name, 'sv') || a.program.id.localeCompare(b.program.id);
  const rank = (key: keyof ListItem['order'], compare: (a: Row, b: Row) => number) =>
    [...rows].sort((a, b) => compare(a, b) || name(a, b)).forEach((row, i) => { row.item.order[key] = i; });
  rank('finansiar', () => 0);
  rank('oppnar', (a, b) => a.schedule.opensRank - b.schedule.opensRank);
  rank('stanger', (a, b) => a.schedule.closesRank - b.schedule.closesRank);
  return rows.sort((a, b) => a.item.order.stanger - b.item.order.stanger);
}

/** Valen i filterpanelen. Lärosäten och regioner tas bara med om något program är knutet till dem. */
export function filterOptions(data: Dataset, v: Vocabulary) {
  const used = (key: 'institutions' | 'regions') => new Set(data.programs.flatMap(({ data: p }) => p.tags[key]));
  const placeOptions = (list: { id: string; name: string }[], ids: Set<string>): Option[] =>
    list.filter((x) => ids.has(x.id)).map((x) => ({ value: x.id, label: x.name })).sort((a, b) => a.label.localeCompare(b.label, 'sv'));
  return {
    steg: v.career_tags.filter((t) => t.kind === 'step' || t.kind === 'other').map((t): Option => ({ value: slugify(t.value), label: careerLabel(t.value, v) })),
    yrke: v.profession_choices.map((c): Option => ({ value: c.id, label: c.label })),
    amne: topicGroups(v).flatMap((g) => g.options),
    stod: v.support_types.map(option),
    typ: v.funder_types.map(option),
    niva: v.geo_groups.map((g): Option => ({ value: g.id, label: g.label })),
    datum: v.date_statuses.map(option),
    kalla: v.check_levels.levels.map((l) => option(l.value)),
    inom: [{ value: String(SOON_DAYS), label: `Stänger inom ${SOON_DAYS} dagar` }],
    larosate: placeOptions(data.institutions, used('institutions')),
    region: placeOptions(data.regions, used('regions')),
    ort: ortOptions(data),
  };
}
