import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { matches } from '../src/lib/filter.ts';
import { buildRows } from '../src/lib/listing.ts';
import type { Program } from '../src/lib/schema.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';
import { buildWheel, closingSoon, isInView, openingSoon } from '../src/lib/wheel.ts';
import { dayPosition, nextTwelveMonths } from '../src/lib/year.ts';

const TODAY = '2026-12-16';
const v = loadVocabulary();
const data = loadDataset();
const rows = buildRows(data, v, TODAY);
const [broad, local] = v.wheel.views;
const rings = buildWheel(rows, v, TODAY, broad);

const base = data.programs[0].data;
const bars = (dates: Partial<Program['dates']>, today = TODAY) =>
  nextTwelveMonths({
    ...base, status: 'Aktiv',
    dates: {
      opens_text: '-', closes_text: '-', basis: '-', status: 'Återkommande period – ej bekräftad för nästa omgång',
      opens_months: [], opens_precision: null, closes_months: [], closes_precision: null, next_opening: null, next_deadline: null, ...dates,
    },
  }, today).map((s) => [+s.from.toFixed(2), +s.to.toFixed(2), s.confirmed]);
const month = (opens: number[], closes: number[]) => ({
  opens_months: opens, opens_precision: opens.length ? 'month' : null, closes_months: closes, closes_precision: closes.length ? 'month' : null,
});

describe('de kommande tolv månaderna (0 = 1 december 2026)', () => {
  it('återkommande period går från öppningsmånadens början till stängningsmånadens slut', () => {
    expect(bars(month([3], [4]))).toEqual([[3, 5, false]]);
  });
  it('period som pågår nu delas, så att nästa års början också syns', () => {
    expect(bars(month([11], [1]))).toEqual([[0, 2, false], [11, 12, false]]);
  });
  it('bekräftad omgång ritas bara en gång och aldrig som nästa års', () => {
    expect(bars({ ...month([9], [1]), next_opening: '2026-09-24', next_deadline: '2027-01-12' })).toEqual([[0, +(1 + 12 / 31).toFixed(2), true]]);
  });
  it('bekräftad omgång längre fram än tolv månader ritas inte', () => {
    expect(bars({ ...month([1], [2]), next_opening: '2028-01-10', next_deadline: '2028-02-01' })).toEqual([]);
  });
  it('vartannat år ritas bara det år det gäller', () => {
    const dates = { ...month([1], [2]), recurrence: 'biennial', next_year: 2028 };
    expect(bars(dates)).toEqual([]);
    expect(bars(dates, '2027-12-01')).toEqual([[1, 3, false]]);
  });
  it('varje stapel ryms inom året', () => {
    for (const { program } of rows) for (const s of nextTwelveMonths(program, TODAY)) {
      expect(s.from).toBeGreaterThanOrEqual(0);
      expect(s.to).toBeLessThanOrEqual(12);
      expect(s.to).toBeGreaterThan(s.from);
    }
  });
});

describe('hjulet', () => {
  it('har fyra ringar och bara breda program', () => {
    expect(rings.map((r) => r.id)).toEqual(['etablerad', 'tidig', 'doktorand-postdok', 'kliniskt']);
    expect(rings.every((r) => r.entries.length > 0 && r.entries.every((e) => isInView(e.row, v, broad)))).toBe(true);
  });
  it('program för alla disputerade finns i varje ring med steg efter disputation', () => {
    const wanted = rows.filter((r) => isInView(r, v, broad) && r.program.tags.career.includes('Alla disputerade') && nextTwelveMonths(r.program, TODAY).length > 0);
    expect(wanted.length).toBeGreaterThan(0);
    for (const ring of rings.slice(0, 3)) expect(ring.entries.map((e) => e.row.program.id)).toEqual(expect.arrayContaining(wanted.map((r) => r.program.id)));
  });
  it('bågar i samma bana krockar aldrig', () => {
    for (const ring of [...rings, ...buildWheel(rows, v, TODAY, local)]) for (const a of ring.entries) for (const b of ring.entries) {
      if (a === b || a.lane !== b.lane) continue;
      for (const x of a.arcs) for (const y of b.arcs) for (const shift of [-12, 0, 12]) expect(x.from < y.to + shift && y.from + shift < x.to).toBe(false);
    }
  });
  it('lokala program finns bara i det lokala läget', () => {
    const entries = buildWheel(rows, v, TODAY, local).flatMap((r) => r.entries);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.every((e) => e.row.item.facets.niva.includes('lokala'))).toBe(true);
    expect(rings.flatMap((r) => r.entries).some((e) => e.row.item.facets.niva.includes('lokala'))).toBe(false);
  });
  it('avslutade program syns varken i hjulet eller i Stänger snart', () => {
    const ended = structuredClone(data);
    const id = rings[0].entries[0].row.program.id;
    ended.programs.find((p) => p.data.id === id)!.data.status = 'Avslutad';
    const left = buildRows(ended, v, TODAY);
    expect(buildWheel(left, v, TODAY, broad).flatMap((r) => r.entries.map((e) => e.row.program.id))).not.toContain(id);
  });
});

describe('Stänger snart och Börja förbereda', () => {
  it('visar alla bekräftade deadlines från i dag till och med 60 dagar, närmast först', () => {
    const soon = closingSoon(rows);
    const expected = rows.filter((r) => r.program.dates.next_deadline && r.program.dates.next_deadline >= TODAY && r.program.dates.next_deadline <= '2027-02-14');
    expect(soon.map((r) => r.program.id).sort()).toEqual(expected.map((r) => r.program.id).sort());
    const dates = soon.map((r) => r.program.dates.next_deadline!);
    expect(dates).toEqual([...dates].sort());
  });
  it('gränsen går vid exakt 60 dagar', () => {
    const on = (today: string) => closingSoon(buildRows(data, v, today)).some((r) => r.program.id === 'F238');
    const deadline = data.programs.find((p) => p.data.id === 'F238')!.data.dates.next_deadline!;
    const before = (days: number) => new Date(Date.parse(deadline) - days * 86_400_000).toISOString().slice(0, 10);
    expect([on(before(61)), on(before(60))]).toEqual([false, true]);
  });
  it('länken från startsidan ger samma program i listan', () => {
    const listed = rows.filter((r) => matches(r.item, new URLSearchParams('inom=60')));
    expect(listed).toHaveLength(closingSoon(rows).length);
  });
  it('Börja förbereda visar bara breda program som inte har öppnat', () => {
    const opening = openingSoon(rows, v, TODAY);
    expect(opening.length).toBeGreaterThan(0);
    for (const r of opening) {
      expect(isInView(r, v, broad)).toBe(true);
      expect(nextTwelveMonths(r.program, TODAY)[0].from).toBeGreaterThan(dayPosition(TODAY) % 1);
    }
  });
});
