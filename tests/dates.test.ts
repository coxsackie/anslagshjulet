import { describe, expect, it } from 'vitest';
import { confirmedOpening, fullDatesInText, isIsoDate, monthsInText, precisionOf } from '../src/lib/dates.ts';

describe('monthsInText', () => {
  it('hittar månader i textens ordning utan dubbletter', () => {
    expect(monthsInText('Projekt: 1 mars; små stöd januari/augusti; mars')).toEqual([3, 1, 8]);
  });
  it('ger tom lista när ingen månad nämns', () => {
    expect(monthsInText('Se årets utlysning')).toEqual([]);
    expect(monthsInText(null)).toEqual([]);
  });
});

describe('precisionOf', () => {
  it.each([
    ['11 februari', 'month'],
    ['Vår; 2027 mars', 'month'],
    ['Hösten 2026', 'season'],
    ['Höstomgång enligt årets kalender', 'season'],
    ['Primärvård, se kalender', null],
    ['Löpande', null],
  ])('%s ger %s', (text, expected) => expect(precisionOf(text)).toBe(expected));
});

describe('isIsoDate', () => {
  it('godtar bara datum som finns', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2027-2-1')).toBe(false);
  });
});

describe('confirmedOpening', () => {
  const asOf = '2026-12-10';
  it('tar bara datum med dag, månad och år', () => {
    expect(fullDatesInText('1 mars; 7 april 2027; maj 2027')).toEqual(['2027-04-07']);
    expect(confirmedOpening('11 februari', null, asOf)).toBeNull();
    expect(confirmedOpening('Februari 2027; exakt dag kontrolleras', '2027-05-11', asOf)).toBeNull();
  });
  it('väljer omgången som hör till deadline', () => {
    expect(confirmedOpening('8 september 2026 / 1 januari 2027', '2027-02-01', asOf)).toBe('2027-01-01');
  });
  it('tar inte med en öppning som redan har passerat när deadline är okänd', () => {
    expect(confirmedOpening('16 oktober 2026', null, asOf)).toBeNull();
    expect(confirmedOpening('9 april 2026; nästa 7 april 2027', null, asOf)).toBe('2027-04-07');
  });
});
