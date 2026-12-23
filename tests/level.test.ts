import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { checkLevelOf, knownFacts, missingText } from '../src/lib/level.ts';
import type { Program } from '../src/lib/schema.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const v = loadVocabulary();
const data = loadDataset();
const today = '2026-12-23';
const programs = data.programs.map((p) => p.data);
const base = programs.find((p) => p.id === 'F005')!;
/** F005 med ändrade uppgifter. */
const with_ = (change: Partial<Program> & { status?: string }): Program => ({
  ...base,
  ...change,
  dates: { ...base.dates, ...(change.status ? { status: change.status } : {}) },
});

describe('kontrollnivån', () => {
  it('reglerna använder bara datumstatusar som finns i vokabulären', () => {
    const { known_dates, known_dates_with_month, levels } = v.check_levels;
    for (const s of [...known_dates, ...known_dates_with_month]) expect(v.date_statuses).toContain(s);
    expect(levels.at(-1)!.missing).toBe(3);
  });
  it('ett program med alla tre uppgifter, kontrollerat nyligen, är fullständigt', () => {
    expect(knownFacts(base, v)).toEqual({ eligibility: true, dates: true, amount: true });
    expect(checkLevelOf(base, v, today)).toMatchObject({ value: 'Fullständig', rank: 0, missing: [], old: false });
  });
  it('ett belopp som saknas sänker en nivå, och programmet stiger när beloppet bekräftas', () => {
    const before = with_({ amount: 'Ej verifierat' });
    expect(checkLevelOf(before, v, today).value).toBe('En uppgift saknas');
    expect(missingText(checkLevelOf(before, v, today), v)).toBe('Belopp saknas');
    expect(checkLevelOf({ ...before, amount: '500 000 SEK' }, v, today).value).toBe('Fullständig');
  });
  it('okänt datum och okänt belopp ger flera uppgifter saknas', () => {
    const p = with_({ amount: 'Ej verifierat', status: 'Okänd / per utlysning' });
    expect(checkLevelOf(p, v, today).value).toBe('Flera uppgifter saknas');
    expect(missingText(checkLevelOf(p, v, today), v)).toBe('Datum och belopp saknas');
  });
  it('en passerad omgång räknas som känd bara när månaden är känd', () => {
    const passed = with_({ status: 'Senaste omgång passerad – nästa ej bekräftad' });
    expect(knownFacts(passed, v).dates).toBe(true);
    const noMonth = { ...passed, dates: { ...passed.dates, opens_months: [], closes_months: [] } };
    expect(knownFacts(noMonth, v).dates).toBe(false);
  });
  it('en fullständig post som inte kontrollerats på över ett år sjunker en nivå', () => {
    const level = checkLevelOf(with_({ last_checked: '2025-11-01' }), v, today);
    expect(level).toMatchObject({ value: 'En uppgift saknas', missing: [], old: true });
    expect(missingText(level, v)).toBeNull();
  });
  it('alla program får en nivå, och fördelningen stämmer med provräkningen', () => {
    const active = programs.filter((p) => p.status !== 'Avslutad');
    const count = (value: string) => active.filter((p) => checkLevelOf(p, v, today).value === value).length;
    expect(v.check_levels.levels.map((l) => count(l.value)).reduce((a, b) => a + b, 0)).toBe(active.length);
    expect(count('Fullständig')).toBeGreaterThan(0);
    expect(count('Flera uppgifter saknas')).toBeGreaterThan(0);
  });
});
