import { geoGroupsFor, stepsFor, type Row } from './listing.ts';
import type { Vocabulary, WheelView } from './vocabulary.ts';
import { dayPosition, nextTwelveMonths, yearPlan, type Span } from './year.ts';

/** Ett programs bågar i en ring. `lane` är banan inom ringen, 0 ytterst. */
export interface WheelEntry { row: Row; arcs: Span[]; lane: number }
export interface Ring { id: string; label: string; lanes: number; entries: WheelEntry[] }

/** Om programmet hör till hjulets läge: öppet ämne och rätt geografisk grupp. Reglerna står i config/vocabulary.yaml. */
export function isInView({ program }: Row, v: Vocabulary, view: WheelView): boolean {
  const open = v.topic_tags.filter((t) => t.open).map((t) => t.value);
  return geoGroupsFor(program.tags.geo_level, v).some((g) => view.groups.includes(g)) && program.tags.topics.some((t) => open.includes(t));
}

/** Två bågar krockar om de möts någonstans på cirkeln. En liten lucka krävs så att de inte ser ut som en. */
const GAP = 0.1;
const collide = (a: Span, b: Span) =>
  [-12, 0, 12].some((shift) => a.from < b.to + shift + GAP && b.from + shift < a.to + GAP);

/** Startsidans hjul: en ring per grupp, och i ringen en båge per omgång från öppning till stängning. */
export function buildWheel(rows: Row[], v: Vocabulary, today: string, view: WheelView): Ring[] {
  const shown = rows
    .filter((row) => isInView(row, v, view) && nextTwelveMonths(row.program, today).length > 0)
    .map((row) => ({ row, arcs: yearPlan(row.program, today)!.open }))
    .sort((a, b) => a.arcs[0].from - b.arcs[0].from || a.row.program.id.localeCompare(b.row.program.id));

  return v.wheel.rings.map(({ id, label, tags }) => {
    const lanes: Span[][] = [];
    const entries = shown
      .filter(({ row: { program } }) => [...stepsFor(program.tags.career, v), ...program.tags.career].some((t) => tags.includes(t)))
      .map(({ row, arcs }) => {
        let lane = lanes.findIndex((taken) => !taken.some((a) => arcs.some((b) => collide(a, b))));
        if (lane < 0) lane = lanes.push([]) - 1;
        lanes[lane].push(...arcs);
        return { row, arcs, lane };
      });
    return { id, label, lanes: lanes.length, entries };
  });
}

/** "Stänger snart": nästa bekräftade deadline inom SOON_DAYS dagar, närmast först. */
export const closingSoon = (rows: Row[]) =>
  rows.filter((r) => r.item.facets.inom.length > 0).sort((a, b) => a.schedule.closesRank - b.schedule.closesRank);

const PREPARE_MONTHS = 3;

/** "Börja förbereda" på startsidan: nationella och internationella program med öppet ämne som inte har öppnat men gör det inom tre månader. */
export function openingSoon(rows: Row[], v: Vocabulary, today: string): Row[] {
  const start = dayPosition(today) % 1;
  const wait = ({ program }: Row) => nextTwelveMonths(program, today)[0]?.from - start;
  return rows
    .filter((row) => isInView(row, v, v.wheel.views[0]) && row.schedule.opens && row.program.dates.opens_kind !== 'announcement')
    .filter((row) => wait(row) > 0 && wait(row) <= PREPARE_MONTHS)
    .sort((a, b) => wait(a) - wait(b) || a.item.order.oppnar - b.item.order.oppnar);
}
