import type { Program } from './schema.ts';
import { daysBetween } from './schedule.ts';
import type { Fact, Vocabulary } from './vocabulary.ts';

/**
 * Kontrollnivån räknas fram ur programmets egna uppgifter, så att den stiger av sig själv
 * när ett belopp eller datum bekräftas. Reglerna står i config/vocabulary.yaml under check_levels.
 */
export interface CheckLevel {
  /** Nivåns namn, t.ex. "Fullständig". */
  value: string;
  /** 0 = bäst. */
  rank: number;
  /** Uppgifter som saknas, i ordningen vem, datum, belopp. */
  missing: Fact[];
  /** Fullständig men inte kontrollerad på länge. */
  old: boolean;
}

/** Tomt, "Ej verifierat" eller "Ej säkert verifierat". */
const unknown = (value: string | null | undefined) => !value?.trim() || /^Ej (säkert )?verifierat/i.test(value);

/** Vilka av de tre uppgifterna som är kända. */
export function knownFacts(p: Program, v: Vocabulary): Record<Fact, boolean> {
  const { known_dates, known_dates_with_month } = v.check_levels;
  const d = p.dates;
  const months = d.opens_months.length > 0 || d.closes_months.length > 0;
  return {
    eligibility: !unknown(p.eligibility),
    // Sista dagen avgör. Många finansiärer anger bara den, så en okänd öppning räknas inte som en lucka.
    dates: (known_dates.includes(d.status) || (known_dates_with_month.includes(d.status) && months)) && !unknown(d.closes_text),
    amount: !unknown(p.amount),
  };
}

export function checkLevelOf(p: Program, v: Vocabulary, today: string): CheckLevel {
  const { levels, max_age_days } = v.check_levels;
  const known = knownFacts(p, v);
  const missing = (Object.keys(known) as Fact[]).filter((fact) => !known[fact]);
  const old = daysBetween(p.last_checked, today) > max_age_days;
  // En gammal kontroll räknas som en uppgift till som saknas, men bara för att sänka en fullständig post.
  const count = missing.length + (old && missing.length === 0 ? 1 : 0);
  const rank = levels.findIndex((l) => count <= l.missing);
  return { value: levels[rank].value, rank, missing, old: old && missing.length === 0 };
}

/** "Belopp saknas", "Datum och belopp saknas" eller null. */
export function missingText(level: CheckLevel, v: Vocabulary): string | null {
  if (level.missing.length === 0) return null;
  const names = level.missing.map((fact, i) => (i === 0 ? v.check_levels.facts[fact] : v.check_levels.facts[fact].toLowerCase()));
  return `${names.length > 1 ? `${names.slice(0, -1).join(', ')} och ${names.at(-1)}` : names[0]} saknas`;
}
