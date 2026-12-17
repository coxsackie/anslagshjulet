export const MONTHS = [
  'januari', 'februari', 'mars', 'april', 'maj', 'juni',
  'juli', 'augusti', 'september', 'oktober', 'november', 'december',
];
const MONTH_PATTERN = MONTHS.join('|');
// Fångar även "hösten" och "höstomgång", men inte "vård".
const SEASON_PATTERN = /(?<!\p{L})(vinter|vår(?!d)|sommar|höst)/iu;

/** Månader (1–12) som nämns vid namn i en fritext, i textens ordning och utan dubbletter. */
export function monthsInText(text: string | null): number[] {
  if (!text) return [];
  const found = [...text.matchAll(new RegExp(`(?<!\\p{L})(${MONTH_PATTERN})(?!\\p{L})`, 'giu'))];
  return [...new Set(found.map((m) => MONTHS.indexOf(m[1].toLowerCase()) + 1))];
}

/** 'month' om texten namnger en månad, 'season' om den bara anger årstid, annars null. */
export function precisionOf(text: string | null): 'month' | 'season' | null {
  if (monthsInText(text).length > 0) return 'month';
  return text && SEASON_PATTERN.test(text) ? 'season' : null;
}

/** True om ÅÅÅÅ-MM-DD är ett datum som finns i kalendern. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Alla fullständiga datum (dag, månad och år) som står utskrivna i en fritext, sorterade. */
export function fullDatesInText(text: string | null): string[] {
  if (!text) return [];
  const found = [...text.matchAll(new RegExp(`(?<!\\d)(\\d{1,2}) (${MONTH_PATTERN}) (\\d{4})(?!\\d)`, 'giu'))];
  return found
    .map(([, day, month, year]) => {
      const m = String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, '0');
      return `${year}-${m}-${day.padStart(2, '0')}`;
    })
    .filter(isIsoDate)
    .sort();
}

/**
 * Öppningsdatum för den aktuella eller kommande omgången, bara om hela datumet står i texten.
 * Med känd deadline: senaste datumet före deadline. Annars: första datumet efter `asOf`.
 */
export function confirmedOpening(text: string | null, deadline: string | null, asOf: string): string | null {
  const dates = fullDatesInText(text);
  if (deadline) return dates.filter((d) => d < deadline).at(-1) ?? null;
  return dates.find((d) => d > asOf) ?? null;
}
