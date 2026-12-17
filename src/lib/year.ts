import { MONTHS } from './dates.ts';
import { joinWords, seasonOf, SEASONS } from './schedule.ts';
import type { Program } from './schema.ts';

/**
 * Del av året, mätt i månader från 1 januari (0–12). Går spannet över nyår är `to` större än 12.
 * `endsAt` finns när spannet hör till ett bestämt år: slutet i månader räknat från år 0.
 */
export interface Span { from: number; to: number; confirmed: boolean; endsAt?: number }
export interface YearPlan {
  /** "Börja förbereda": tre månader före öppning, eller före stängning när öppningen är okänd. Alltid beräknat. */
  prepare: Span[];
  open: Span[];
  /** Text för den närmaste omgången, t.ex. "nu", "från december" eller "från januari 2027". */
  prepareText: string | null;
}

const LEAD_MONTHS = 3;
const wrap = (position: number) => ((position % 12) + 12) % 12;
const span = (from: number, to: number, confirmed: boolean): Span => {
  const start = wrap(from);
  return { from: start, to: start + (wrap(to - from) || 12), confirmed };
};

const daysInMonth = (iso: string) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7), 0)).getUTCDate();
/** Datumets läge på året. Med `end` räknas hela dagen in. */
export const dayPosition = (iso: string, end = false) =>
  +iso.slice(5, 7) - 1 + (+iso.slice(8) - (end ? 0 : 1)) / daysInMonth(iso);

/** Datumets läge i månader räknat från år 0. */
const absolute = (iso: string, end = false) => +iso.slice(0, 4) * 12 + dayPosition(iso, end);

/** Början och slutet av en månad, eller av hela årstiden när källan bara anger årstid. */
function period(month: number, precision: string | null): [number, number] {
  if (precision !== 'season') return [month - 1, month];
  const start = seasonOf(month) * 3 - 1;
  return [start, start + 3];
}

export interface Round { opens?: number; closes?: number }
export interface Rounds {
  deadline: string | null;
  opening: string | null;
  /** Den återkommande omgång som det bekräftade datumet hör till. */
  usual?: Round;
  /** Övriga återkommande omgångar, som månader utan bekräftat datum. */
  recurring: Round[];
}

/** Omgångarna sedda från `today`. Null när det inte finns något att räkna på. */
export function roundsOf(program: Program, today: string): Rounds | null {
  const d = program.dates;
  if (['Pausad', 'Avslutad'].includes(program.status) || d.status === 'Pausad' || d.status === 'Löpande ansökan') return null;

  const deadline = d.next_deadline && d.next_deadline >= today ? d.next_deadline : null;
  const opening = d.next_opening && (deadline || d.next_opening > today) ? d.next_opening : null;

  // Källtextens öppningar och stängningar står i samma ordning och hör ihop två och två.
  const paired = d.opens_months.length === d.closes_months.length;
  const recurring: Round[] = d.recurrence === 'irregular'
    ? []
    : paired || d.closes_months.length === 0
      ? d.opens_months.map((opens, i) => ({ opens, closes: d.closes_months[i] as number | undefined }))
      : d.closes_months.map((closes) => ({ closes }));

  // Den bekräftade omgången ersätter den återkommande omgång som den hör till.
  const index = deadline
    ? recurring.findIndex((r) => r.closes === +deadline.slice(5, 7))
    : opening ? recurring.findIndex((r) => r.opens === +opening.slice(5, 7)) : -1;
  return { deadline, opening, usual: index < 0 ? undefined : recurring.splice(index, 1)[0], recurring };
}

/** Tidslinjen på programsidan, sedd från `today`. Null när det inte finns något att rita. */
export function yearPlan(program: Program, today: string): YearPlan | null {
  const found = roundsOf(program, today);
  if (!found) return null;
  const { deadline, opening, usual, recurring: rounds } = found;
  const d = program.dates;

  const plan: YearPlan = { prepare: [], open: [], prepareText: null };
  const announced = d.opens_kind === 'announcement';
  const prepare = (before: number, confirmed: boolean) => {
    const result = span(before - LEAD_MONTHS, before, false);
    if (confirmed) plan.prepare.unshift(result);
    else plan.prepare.push(result);
  };

  if (deadline || opening) {
    const usualStart = usual?.opens ? period(usual.opens, d.opens_precision)[0] : null;
    const start = opening ? dayPosition(opening) : usualStart;

    if (deadline) {
      const end = dayPosition(deadline, true);
      const endsAt = absolute(deadline, true);
      if (opening) plan.open.push({ ...span(start!, end, true), endsAt });
      else {
        if (start !== null) plan.open.push({ ...span(start, end, false), endsAt });
        plan.open.push({ ...span(dayPosition(deadline), end, true), endsAt });
      }
    } else {
      const round = usual?.closes ? span(start!, period(usual.closes, d.closes_precision)[1], false) : span(start!, start! + 1, false);
      plan.open.push({ ...round, endsAt: absolute(opening!) + round.to - round.from });
      plan.open.push({ ...span(start!, dayPosition(opening!, true), true), endsAt: absolute(opening!, true) });
    }

    if (!opening || opening > today) {
      const anchor = start ?? +deadline!.slice(5, 7) - 1;
      // Öppningens månad räknad från år 0, bakåt från det datum som är känt.
      const last = opening ?? deadline!;
      const lastMonth = +last.slice(0, 4) * 12 + +last.slice(5, 7) - 1;
      const anchorMonth = lastMonth - wrap(lastMonth - Math.floor(anchor));
      const from = anchorMonth - LEAD_MONTHS;
      const now = +today.slice(0, 4) * 12 + dayPosition(today);
      const opensAt = anchorMonth + wrap(anchor) % 1;
      // Har den väntade öppningen redan varit kan omgången vara öppen, och då är förberedelsen inaktuell.
      if (now < opensAt) {
        prepare(anchor, true);
        plan.prepareText = now >= opensAt - LEAD_MONTHS ? 'nu' : `från ${MONTHS[wrap(from)]} ${Math.floor(from / 12)}`;
      }
    }
  }

  for (const { opens, closes } of rounds) {
    const start = opens ? period(opens, d.opens_precision) : null;
    const end = closes ? period(closes, d.closes_precision) : null;
    const round = span((start ?? end)![0], (end ?? start)![1], false);
    plan.open.push(d.next_year ? { ...round, endsAt: d.next_year * 12 + round.to } : round);
    if (announced && !end) continue;
    prepare((start ?? end)![0], false);
  }

  if (!plan.prepareText && !deadline && !opening && plan.prepare.length > 0) {
    const precision = d.opens_months.length > 0 ? d.opens_precision : d.closes_precision;
    const starts = plan.prepare.map((p) => p.from).sort((a, b) => a - b);
    if (d.next_year) {
      const anchor = wrap(starts[0] + LEAD_MONTHS);
      plan.prepareText = `från ${MONTHS[starts[0]]} ${anchor < LEAD_MONTHS ? d.next_year - 1 : d.next_year}`;
    } else {
      const names = starts.map((s) => (precision === 'season' ? SEASONS[seasonOf(s + 1)] : MONTHS[s]));
      plan.prepareText = `från ${joinWords(names)}`;
    }
  }
  return plan.open.length > 0 ? plan : null;
}

/** Delar ett spann vid nyår, så att det kan ritas på en rad från januari till december. */
export const splitAtNewYear = (s: Span): Span[] =>
  s.to <= 12 ? [s] : [{ ...s, to: 12 }, { ...s, from: 0, to: s.to - 12 }];

/**
 * När programmet är öppet under tolv månader från och med den här månaden. 0 = månadens första dag, 12 = ett år senare.
 * Återkommande perioder upprepas varje år. Perioder med ett bestämt år ritas bara där de hör hemma.
 */
export function nextTwelveMonths(program: Program, today: string): Span[] {
  const start = +today.slice(0, 4) * 12 + +today.slice(5, 7) - 1;
  return (yearPlan(program, today)?.open ?? [])
    .flatMap(({ from, to, confirmed, endsAt }) => {
      const length = to - from;
      if (endsAt !== undefined) return [{ from: endsAt - length - start, to: endsAt - start, confirmed }];
      const first = wrap(from - start);
      return [{ from: first, to: first + length, confirmed }, { from: first - 12, to: first + length - 12, confirmed }];
    })
    .filter((s) => s.to > 0 && s.from < 12)
    .map((s) => ({ ...s, from: Math.max(0, s.from), to: Math.min(12, s.to) }))
    .sort((a, b) => a.from - b.from || a.to - b.to);
}

/** True när uppgifterna kontrollerades för mer än tolv månader sedan. */
export function isOutdated(lastChecked: string, today: string): boolean {
  return `${+lastChecked.slice(0, 4) + 1}${lastChecked.slice(4)}` < today;
}
