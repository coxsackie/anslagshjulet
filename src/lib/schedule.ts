import { MONTHS } from './dates.ts';
import type { Program } from './schema.ts';

/** confirmed = datum med år från källan. recurring = månad eller årstid utan bekräftat datum. other = inget att räkna på. */
export interface DateLabel {
  text: string;
  kind: 'confirmed' | 'recurring' | 'other';
  daysLeft?: number;
}
export interface Schedule {
  opens: DateLabel | null;
  closes: DateLabel;
  /** Sorteringsvärden: bekräftade datum först, sedan återkommande månader, sist okända. */
  opensRank: number;
  closesRank: number;
}

const UNKNOWN_RANK = 1_000_000;
const RECURRING_RANK = 100_000;
const DAY = 86_400_000;

/** Dagens datum i Sverige som ÅÅÅÅ-MM-DD. */
export const todayInSweden = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(now);

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** Högst så här många dagar kvar visas med brådskande färg. */
export const URGENT_DAYS = 10;
/** "Stänger snart": nästa bekräftade deadline är högst så här många dagar bort. */
export const SOON_DAYS = 60;
export const daysText = (days: number) => (days === 0 ? 'stänger i dag' : days === 1 ? '1 dag kvar' : `${days} dagar kvar`);

/** "2027-01-05" blir "5 jan 2027". */
export function shortDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const name = MONTHS[month - 1];
  return `${day} ${name.length > 4 ? name.slice(0, 3) : name} ${year}`;
}

/** Årstidens nummer för en månad: 0 = vinter (december–februari), 3 = höst. */
export const seasonOf = (month: number) => Math.floor((month % 12) / 3);
export const SEASONS = ['vintern', 'våren', 'sommaren', 'hösten'];
export const joinWords = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} och ${words.at(-1)}`;

/** "i mars och oktober" eller, när källan bara anger årstid, "på hösten". */
export function periodText(months: number[], precision: string | null): string {
  const sorted = [...months].sort((a, b) => a - b);
  if (precision !== 'season') return `i ${joinWords(sorted.map((m) => MONTHS[m - 1]))}`;
  return `på ${joinWords([...new Set(sorted.map((m) => SEASONS[seasonOf(m)]))])}`;
}

const CONFIRMED_STATUS = 'Bekräftad kommande deadline';
export const PASSED_STATUS = 'Senaste omgång passerad – nästa ej bekräftad';

/** Datumstatus sedd från `today`. En bekräftad deadline som har passerat är inte längre kommande. */
export function dateStatusOf(program: Program, today: string): string {
  const { status, next_deadline: deadline } = program.dates;
  return status === CONFIRMED_STATUS && deadline && deadline < today ? PASSED_STATUS : status;
}

/** Samma uppgifter som i listan på en rad, t.ex. "brukar öppna i mars · brukar stänga i april". */
export function scheduleText({ opens, closes }: Schedule): string {
  const end = closes.kind === 'confirmed' ? `sista dag ${closes.text}` : closes.text === 'Ej verifierat' ? 'sista dag ej verifierad' : closes.text;
  return [opens?.text, end].filter(Boolean).join(' · ');
}

/** Vad listan ska säga om när ett program öppnar och stänger, sett från `today`. */
export function scheduleOf(program: Program, today: string): Schedule {
  const d = program.dates;
  const none = { opens: null, opensRank: UNKNOWN_RANK, closesRank: UNKNOWN_RANK };
  const other = (text: string): DateLabel => ({ text, kind: 'other' });

  if (program.status === 'Pausad' || d.status === 'Pausad') return { ...none, closes: other('Pausad') };
  if (d.status === 'Löpande ansökan') return { ...none, closes: other('Löpande ansökan') };

  const [year, month] = today.split('-').map(Number);
  const deadline = d.next_deadline && d.next_deadline >= today ? d.next_deadline : null;
  const opening = d.next_opening && d.next_opening > today ? d.next_opening : null;
  const predictable = d.recurrence !== 'irregular';
  const roundPassed = dateStatusOf(program, today) === PASSED_STATUS || (d.next_deadline !== null && !deadline);

  const recurringRank = (months: number[]) => {
    const waits = months.map((m) => {
      if (d.next_year) return Math.max(0, (d.next_year - year) * 12 + m - month);
      const wait = (m - month + 12) % 12;
      return wait === 0 && roundPassed ? 12 : wait;
    });
    return RECURRING_RANK + Math.min(...waits);
  };
  const recurring = (months: number[], precision: string | null, usual: string, next: string): DateLabel => ({
    text: d.next_year ? `${next} ${periodText(months, precision)} ${d.next_year}` : `${usual} ${periodText(months, precision)}`,
    kind: 'recurring',
  });

  let opens: DateLabel | null = null;
  let opensRank = UNKNOWN_RANK;
  if (opening) {
    opens = { text: `öppnar ${shortDate(opening)}`, kind: 'confirmed' };
    opensRank = daysBetween(today, opening);
  } else if (deadline && d.next_opening) {
    opens = { text: 'öppen nu', kind: 'confirmed' };
  } else if (!deadline && d.opens_months.length > 0 && predictable) {
    // Med bekräftad deadline vore "brukar öppna" missvisande: omgången kan redan vara öppen.
    opens = d.opens_kind === 'announcement'
      ? recurring(d.opens_months, d.opens_precision, 'annonseras', 'annonseras')
      : recurring(d.opens_months, d.opens_precision, 'brukar öppna', 'väntas öppna');
    opensRank = recurringRank(d.opens_months);
  }

  if (deadline) {
    const daysLeft = daysBetween(today, deadline);
    return { opens, opensRank, closes: { text: shortDate(deadline), kind: 'confirmed', daysLeft }, closesRank: daysLeft };
  }
  if (!predictable) return { opens, opensRank, closes: other('Ingen fast period'), closesRank: UNKNOWN_RANK };
  if (d.closes_months.length > 0) {
    return {
      opens, opensRank,
      closes: recurring(d.closes_months, d.closes_precision, 'brukar stänga', 'väntas stänga'),
      closesRank: recurringRank(d.closes_months),
    };
  }
  return { opens, opensRank, closes: other('Ej verifierat'), closesRank: UNKNOWN_RANK };
}
