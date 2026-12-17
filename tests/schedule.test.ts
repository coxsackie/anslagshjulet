import { expect, it, describe } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { dateStatusOf, PASSED_STATUS, periodText, scheduleOf, shortDate, todayInSweden } from '../src/lib/schedule.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';
import type { Program } from '../src/lib/schema.ts';

const base = loadDataset().programs[0].data;
const RECURRING = 'Återkommande period – ej bekräftad för nästa omgång';
const CONFIRMED = 'Bekräftad kommande deadline';
const make = (dates: Partial<Program['dates']>, status = 'Aktiv'): Program => ({
  ...base, status,
  dates: {
    opens_text: '-', closes_text: '-', basis: '-', status: RECURRING, opens_months: [], opens_precision: null,
    closes_months: [], closes_precision: null, next_opening: null, next_deadline: null, ...dates,
  },
});
const on = (dates: Partial<Program['dates']>, today = '2026-12-15') => scheduleOf(make(dates), today);

it('skriver datum och perioder på svenska', () => {
  expect(shortDate('2027-03-04')).toBe('4 mars 2027');
  expect(shortDate('2027-01-19')).toBe('19 jan 2027');
  expect(periodText([10, 3], 'month')).toBe('i mars och oktober');
  expect(periodText([1], 'season')).toBe('på vintern');
  expect(periodText([9], 'season')).toBe('på hösten');
});
it('räknar dagen i svensk tid', () => {
  expect(todayInSweden(new Date('2026-12-15T23:30:00Z'))).toBe('2026-12-16');
});

describe('scheduleOf', () => {
  const round = { status: CONFIRMED, next_opening: '2027-01-05', next_deadline: '2027-01-19', opens_months: [1], opens_precision: 'month', closes_months: [1], closes_precision: 'month' };
  it('bekräftat datum har år och dagar kvar', () => {
    expect(on(round)).toMatchObject({ opens: { text: 'öppnar 5 jan 2027' }, closes: { text: '19 jan 2027', kind: 'confirmed', daysLeft: 35 } });
    expect(on(round, '2027-01-05').opens?.text).toBe('öppen nu');
    expect(on(round, '2027-01-19').closes.daysLeft).toBe(0);
  });
  it('visar ingen gissad öppning bredvid en bekräftad deadline', () => {
    expect(on({ ...round, next_opening: null }).opens).toBeNull();
  });
  it('passerat datum blir återkommande period utan år', () => {
    const passed = on(round, '2027-01-20');
    expect(passed.closes).toEqual({ text: 'brukar stänga i januari', kind: 'recurring' });
    expect(passed.closesRank).toBeGreaterThan(on({ closes_months: [12], closes_precision: 'month' }, '2027-01-20').closesRank);
  });
  it('bekräftad status gäller till och med sista dagen', () => {
    expect(dateStatusOf(make(round), '2027-01-19')).toBe(CONFIRMED);
    expect(dateStatusOf(make(round), '2027-01-20')).toBe(PASSED_STATUS);
    expect(loadVocabulary().date_statuses).toEqual(expect.arrayContaining([CONFIRMED, PASSED_STATUS]));
  });
  it('visar årstid, aldrig månad, när källan bara anger årstid', () => {
    expect(on({ opens_months: [9], opens_precision: 'season' }).opens?.text).toBe('brukar öppna på hösten');
  });
  it('vartannat år visar rätt år', () => {
    const text = on({ recurrence: 'biennial', next_year: 2028, opens_months: [4], opens_precision: 'month', closes_months: [4], closes_precision: 'month' });
    expect(text.opens?.text).toBe('väntas öppna i april 2028');
    expect(text.closes.text).toBe('väntas stänga i april 2028');
  });
  it('utan fast cykel beräknas inget', () => {
    expect(on({ recurrence: 'irregular', opens_months: [4], opens_precision: 'month', closes_months: [8], closes_precision: 'month' }))
      .toMatchObject({ opens: null, closes: { text: 'Ingen fast period' } });
  });
  it('utskick kallas inte öppning', () => {
    expect(on({ opens_kind: 'announcement', opens_months: [2], opens_precision: 'month' }).opens?.text).toBe('annonseras i februari');
  });
  it('okänt, löpande och pausat', () => {
    expect(on({ status: 'Okänd / per utlysning' }).closes.text).toBe('Ej verifierat');
    expect(on({ status: 'Löpande ansökan' }).closes.text).toBe('Löpande ansökan');
    expect(scheduleOf(make({}, 'Pausad'), '2026-12-15').closes.text).toBe('Pausad');
  });
});
