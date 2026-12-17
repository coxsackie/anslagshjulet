import { periodText, seasonOf } from './schedule.ts';
import type { Program } from './schema.ts';
import { roundsOf, type Round } from './year.ts';

/**
 * Händelserna i kalendern. Bekräftade datum kommer från källan. Beräknade händelser ligger på månadens första dag,
 * eftersom källan bara anger månad eller årstid, och säger det i namnet.
 */
export interface CalendarEvent {
  /** Samma omgång behåller sitt id när ett beräknat datum blir bekräftat, så att händelsen flyttas i kalendern. */
  uid: string;
  kind: 'prepare' | 'opens' | 'closes';
  date: string;
  confirmed: boolean;
  /** T.ex. "Öppnar" eller "Sista ansökningsdag i mars (beräknad)". */
  label: string;
}

const LEAD_MONTHS = 3;
const KIND = { prepare: 'forbered', opens: 'oppnar', closes: 'stanger' };
const pad = (n: number) => String(n).padStart(2, '0');

/** Månader räknade från år 0. */
const monthOf = (iso: string) => +iso.slice(0, 4) * 12 + +iso.slice(5, 7) - 1;
const firstDay = (month: number) => `${Math.floor(month / 12)}-${pad((month % 12) + 1)}-01`;
const yearOf = (month: number) => Math.floor(month / 12);

/** Samma dag `months` månader tidigare, eller månadens sista dag om dagen inte finns. */
export function monthsBefore(iso: string, months: number): string {
  const target = monthOf(iso) - months;
  const last = new Date(Date.UTC(yearOf(target), (target % 12) + 1, 0)).getUTCDate();
  return `${firstDay(target).slice(0, 8)}${pad(Math.min(+iso.slice(8), last))}`;
}

/** Periodens första månad. En årstid börjar i december, mars, juni eller september. */
const firstMonth = (month: number, precision: string | null) => (precision === 'season' ? ((seasonOf(month) * 3 + 11) % 12) + 1 : month);

/** Kommande händelser från och med `today`, ett år framåt för det som är beräknat. */
export function eventsOf(program: Program, today: string): CalendarEvent[] {
  const rounds = roundsOf(program, today);
  if (!rounds) return [];
  const { deadline, opening, usual, recurring } = rounds;
  const d = program.dates;
  const horizon = `${+today.slice(0, 4) + 1}${today.slice(4)}`;
  const announced = d.opens_kind === 'announcement';
  const several = recurring.length + (usual ? 1 : 0) > 1;
  const events: CalendarEvent[] = [];

  const add = (kind: CalendarEvent['kind'], round: string, date: string, confirmed: boolean, label: string) => {
    if (date < today || (!confirmed && date >= horizon)) return;
    events.push({ uid: `${program.id}-${round}-${KIND[kind]}@anslagshjulet`, kind, date, confirmed, label });
  };
  const opensLabel = (month: number) => `${announced ? 'Annonseras' : 'Öppnar'} ${periodText([month], d.opens_precision)} (beräknad)`;
  const closesLabel = (month: number) => `Sista ansökningsdag ${periodText([month], d.closes_precision)} (beräknad)`;
  const prepare = (round: string, date: string) => add('prepare', round, date, false, 'Börja förbereda (beräknad)');
  /** Omgången heter efter året den öppnar (eller stänger) och, om det finns flera per år, månaden. */
  const name = (round: Round, month: number) => `${yearOf(month)}${several ? `-${pad(round.opens ?? round.closes!)}` : ''}`;

  /** Första månaden på eller efter `from` som motsvarar en återkommande månad. */
  const next = (month: number, from: number) => from + ((((month - 1 - from) % 12) + 12) % 12);

  if (deadline || opening) {
    const end = deadline ? monthOf(deadline) : null;
    const usualOpens = usual?.opens ? firstMonth(usual.opens, d.opens_precision) : null;
    // Väntad öppning: den senaste gången månaden infaller före deadline.
    const expected = opening ? monthOf(opening) : usualOpens ? end! - ((((end! - usualOpens + 1) % 12) + 12) % 12) : null;
    const round = name(usual ?? { closes: (end ?? expected!) % 12 + 1 }, expected ?? end!);

    if (opening) {
      prepare(round, monthsBefore(opening, LEAD_MONTHS));
      add('opens', round, opening, true, 'Öppnar');
    } else {
      // Utan bekräftad öppning skapas ingen öppningshändelse: omgången kan redan vara öppen.
      prepare(round, firstDay((expected ?? end!) - LEAD_MONTHS));
    }
    if (deadline) add('closes', round, deadline, true, 'Sista ansökningsdag');
    else if (usual?.closes) {
      const date = firstDay(next(firstMonth(usual.closes, d.closes_precision), expected!));
      if (date > opening!) add('closes', round, date, false, closesLabel(usual.closes));
    }
  }

  const start = monthOf(today);
  for (const r of recurring) {
    const opens = r.opens ? firstMonth(r.opens, d.opens_precision) : null;
    const closes = r.closes ? firstMonth(r.closes, d.closes_precision) : null;
    // Omgångar som började för upp till ett år sedan kan fortfarande ha sin sista dag kvar.
    const first = next((opens ?? closes)!, start - 12);
    for (const at of [first, first + 12, first + 24]) {
      if (d.next_year && yearOf(at) !== d.next_year) continue;
      const round = name(r, at);
      if (!(announced && !closes)) prepare(round, firstDay(at - LEAD_MONTHS));
      if (opens) add('opens', round, firstDay(at), false, opensLabel(r.opens!));
      if (closes) add('closes', round, firstDay(opens ? next(closes, at) : at), false, closesLabel(r.closes!));
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
}

/** Kort sammanfattning av varför en beräknad händelse ligger där den ligger. */
export const calculatedNote = (event: CalendarEvent) =>
  event.kind === 'prepare'
    ? 'Beräknat: tre månader före öppning, eller före sista dag när öppningen är okänd.'
    : 'Beräknat: källan anger månad eller årstid, inte dag. Händelsen ligger på periodens första dag och flyttas när datumet bekräftas.';
