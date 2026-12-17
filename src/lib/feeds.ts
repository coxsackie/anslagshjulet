import { readFileSync } from 'node:fs';
import type { Baseline } from './baseline.ts';
import { loadDataset } from './data.ts';
import { eventsOf } from './events.ts';
import { matches } from './filter.ts';
import { feedName } from './form.ts';
import { icsEvent } from './ics.ts';
import { buildAllRows, careerLabel, type Option, type Row } from './listing.ts';
import { changesOf, rssItem } from './rss.ts';
import { todayInSweden } from './schedule.ts';
import { slugify } from './slug.ts';
import { loadVocabulary, type Vocabulary } from './vocabulary.ts';

/** Ett färdigt flöde: ett filnamn och valen det står för. */
export interface Feed { file: string; params: URLSearchParams; title: string }

/** Valen som flödena kombineras av, i den ordning de står i filnamnet. */
export function feedChoices(v: Vocabulary): Record<'steg' | 'yrke' | 'amne' | 'niva', Option[]> {
  return {
    steg: v.career_tags.filter((t) => t.kind === 'step').map((t) => ({ value: slugify(t.value), label: careerLabel(t.value, v) })),
    yrke: v.profession_choices.map((c) => ({ value: c.id, label: c.label })),
    amne: v.topic_tags.map((t) => ({ value: slugify(t.value), label: t.value })),
    niva: v.geo_groups.map((g) => ({ value: g.id, label: g.label })),
  };
}

/** Ett flöde per kombination av karriärsteg, yrke, ämne och geografi, inklusive "inget valt". */
export function allFeeds(v: Vocabulary): Feed[] {
  let combos: [string, Option][][] = [[]];
  for (const [key, options] of Object.entries(feedChoices(v))) {
    combos = combos.flatMap((chosen) => [chosen, ...options.map((o): [string, Option] => [key, o]).map((c) => [...chosen, c])]);
  }
  return combos.map((chosen) => {
    const params = new URLSearchParams(chosen.map(([key, o]) => [key, o.value]));
    return { file: feedName(params), params, title: ['Anslagshjulet', ...chosen.map(([, o]) => o.label)].join(' · ') };
  });
}

export const programUrl = (slug: string) => new URL(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/program/${slug}`, import.meta.env.SITE).href;

/** Läser datan en gång och skriver varje händelse och ändring en gång. Flödena är sedan bara urval. */
export function feedSource() {
  const data = loadDataset();
  const v = loadVocabulary();
  const today = todayInSweden();
  const all = buildAllRows(data, v, today);
  const rows = all.filter((r) => r.program.status !== 'Avslutad');
  const baseline: Baseline = JSON.parse(readFileSync('data/baseline.json', 'utf8'));

  const events = new Map(all.map(({ program: p, funder }) => [
    p.id,
    eventsOf(p, today).map((event) => ({
      date: event.date,
      text: icsEvent({
        event, funder, program: p.name, opensText: p.dates.opens_text, closesText: p.dates.closes_text, url: programUrl(p.slug),
        changed: [p.last_checked, ...p.evidence.map((e) => e.date)].sort().at(-1)!,
      }),
    })),
  ]));
  const changes = changesOf(data, v, baseline)
    .filter((c) => c.program.status !== 'Avslutad')
    .map((c) => ({ id: c.program.id, date: c.date, text: rssItem(c, programUrl(c.program.slug)) }));

  const select = (params: URLSearchParams): Row[] => rows.filter((r) => matches(r.item, params));
  return {
    all, vocabulary: v, events,
    eventsFor: (params: URLSearchParams) =>
      select(params).flatMap((r) => events.get(r.program.id)!).sort((a, b) => a.date.localeCompare(b.date)).map((e) => e.text),
    changesFor: (params: URLSearchParams) => {
      const ids = new Set(select(params).map((r) => r.program.id));
      return changes.filter((c) => ids.has(c.id));
    },
  };
}

/** Underlaget till nedladdningsfilerna. */
export const exportContext = () => ({ data: loadDataset(), vocabulary: loadVocabulary(), today: todayInSweden(), urlOf: programUrl });
