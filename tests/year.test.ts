import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { buildRows } from '../src/lib/listing.ts';
import { todayInSweden } from '../src/lib/schedule.ts';
import type { Program } from '../src/lib/schema.ts';
import { similarTo } from '../src/lib/similar.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';
import { dayPosition, isOutdated, splitAtNewYear, yearPlan } from '../src/lib/year.ts';

const data = loadDataset();
const base = data.programs[0].data;
const plan = (dates: Partial<Program['dates']>, today = '2026-12-16', status = 'Aktiv') =>
  yearPlan({
    ...base, status,
    dates: {
      opens_text: '-', closes_text: '-', basis: '-', status: 'Återkommande period – ej bekräftad för nästa omgång',
      opens_months: [], opens_precision: null, closes_months: [], closes_precision: null, next_opening: null, next_deadline: null, ...dates,
    },
  }, today);
const month = (opens: number[], closes: number[]) => ({
  opens_months: opens, opens_precision: opens.length ? 'month' : null, closes_months: closes, closes_precision: closes.length ? 'month' : null,
});

describe('yearPlan', () => {
  it('återkommande period: hela månader, streckad, förberedelse tre månader före', () => {
    expect(plan(month([3], [4]))).toEqual({
      open: [{ from: 2, to: 4, confirmed: false }], prepare: [{ from: 11, to: 14, confirmed: false }], prepareText: 'från december',
    });
  });
  it('omgång över nyår delas i två', () => {
    const [open] = plan(month([11], [1]))!.open;
    expect(splitAtNewYear(open).map((s) => [s.from, s.to])).toEqual([[10, 12], [0, 1]]);
  });
  it('bara stängning: förberedelse tre månader före stängningsmånaden', () => {
    expect(plan(month([], [10]))).toMatchObject({ open: [{ from: 9, to: 10 }], prepare: [{ from: 6, to: 9 }], prepareText: 'från juli' });
  });
  it('bekräftad omgång ritas heldragen med rätt dagar', () => {
    const p = plan({ ...month([3], [4]), next_opening: '2027-03-03', next_deadline: '2027-04-15' }, '2026-12-02')!;
    expect(p.open).toEqual([{ from: dayPosition('2027-03-03'), to: expect.closeTo(dayPosition('2027-04-15', true)), confirmed: true, endsAt: expect.closeTo(2027 * 12 + 3.5) }]);
    expect(p.prepareText).toBe('från december 2026');
    expect(plan({ ...month([1], [1]), next_opening: '2027-01-05', next_deadline: '2027-01-19' })!.prepareText).toBe('nu');
  });
  it('öppen omgång har ingen förberedelse', () => {
    expect(plan({ ...month([9], [1]), next_opening: '2026-09-01', next_deadline: '2027-01-15' })).toMatchObject({ prepare: [], prepareText: null });
  });
  it('bekräftad deadline med okänd öppning: bara sista dagen är heldragen', () => {
    const p = plan({ ...month([5], [2]), next_deadline: '2027-02-02' })!;
    expect(p.open.map((s) => s.confirmed)).toEqual([false, true]);
  });
  it('ingen förberedelse när den väntade öppningen redan har varit', () => {
    const dates = { opens_months: [9], opens_precision: 'season', closes_months: [1], closes_precision: 'month', next_deadline: '2027-01-29' };
    expect(plan(dates)).toMatchObject({ prepare: [], prepareText: null });
    expect(plan(dates, '2026-07-01')!.prepareText).toBe('nu');
  });
  it('bekräftad omgång ersätter sin egen månad men inte de andra', () => {
    const p = plan({ ...month([], [1, 5, 9]), next_deadline: '2027-01-15' })!;
    expect(p.open.filter((s) => s.confirmed)).toHaveLength(1);
    expect(p.open.filter((s) => !s.confirmed).map((s) => s.from)).toEqual([4, 8]);
  });
  it('årstid ritas som hela årstiden och skrivs aldrig som månad', () => {
    expect(plan({ opens_months: [9], opens_precision: 'season' })).toMatchObject({ open: [{ from: 8, to: 11 }], prepareText: 'från sommaren' });
    expect(plan({ opens_months: [1], opens_precision: 'season' })).toMatchObject({ open: [{ from: 11, to: 14 }], prepareText: 'från hösten' });
  });
  it('vartannat år får rätt år', () => {
    expect(plan({ ...month([4], [4]), recurrence: 'biennial', next_year: 2028 })!.prepareText).toBe('från januari 2028');
    expect(plan({ ...month([1], [1]), recurrence: 'biennial', next_year: 2028 })!.prepareText).toBe('från oktober 2027');
  });
  it('annonsering ger ingen förberedelse', () => {
    expect(plan({ opens_months: [2], opens_precision: 'month', opens_kind: 'announcement' })).toMatchObject({ prepare: [], prepareText: null });
  });
  it('utan fast cykel, pausat, avslutat och okänt ritas inget', () => {
    expect(plan({ ...month([4], [8]), recurrence: 'irregular' })).toBeNull();
    expect(plan(month([3], [4]), undefined, 'Pausad')).toBeNull();
    expect(plan(month([3], [4]), undefined, 'Avslutad')).toBeNull();
    expect(plan({})).toBeNull();
  });
  it('alla program ger giltiga lägen på raden', () => {
    for (const { data: p } of data.programs) {
      const result = yearPlan(p, todayInSweden());
      for (const s of [...(result?.open ?? []), ...(result?.prepare ?? [])].flatMap(splitAtNewYear)) {
        expect(s.from, p.id).toBeGreaterThanOrEqual(0);
        expect(s.to, p.id).toBeLessThanOrEqual(12);
        expect(s.to, p.id).toBeGreaterThan(s.from);
      }
    }
  });
});

it('varnar först när kontrollen är äldre än tolv månader', () => {
  expect(isOutdated('2026-10-23', '2027-10-23')).toBe(false);
  expect(isOutdated('2026-10-23', '2027-10-24')).toBe(true);
});

it('liknande program delar ämne och är aldrig programmet självt eller knutna till en annan plats', () => {
  const v = loadVocabulary();
  const rows = buildRows(data, v, '2026-12-16');
  for (const row of rows) {
    const places = [...row.program.tags.institutions, ...row.program.tags.regions];
    for (const { program: s } of similarTo(row, rows, v)) {
      const other = [...s.tags.institutions, ...s.tags.regions];
      expect(s.id).not.toBe(row.program.id);
      expect(s.tags.topics.some((t) => row.program.tags.topics.includes(t))).toBe(true);
      expect(other.length === 0 || other.some((x) => places.includes(x))).toBe(true);
    }
  }
});
