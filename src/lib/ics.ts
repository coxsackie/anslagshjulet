import { calculatedNote, type CalendarEvent } from './events.ts';

/** Kalenderfiler enligt RFC 5545. Heldagshändelser, så att tidszonen aldrig flyttar en sista dag. */
export interface IcsEntry { event: CalendarEvent; program: string; funder: string; opensText: string; closesText: string; url: string; changed: string }

const DISCLAIMER = 'Kontrollera alltid datum hos finansiären och ditt lärosätes interna tidsfrister.';
const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([;,])/g, '\\$1');
const day = (iso: string) => iso.replaceAll('-', '');
const encoder = new TextEncoder();

/** Rader över 75 byte delas. Delningen får aldrig hamna mitt i ett tecken som å, ä eller ö. */
function fold(line: string): string {
  let out = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      out += '\r\n ';
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

/** Påminnelse klockan 9 så många dagar före en heldagshändelse. */
const alarm = (daysBefore: number, text: string) =>
  ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-P${daysBefore - 1}DT15H`, `DESCRIPTION:${escape(text)}`, 'END:VALARM'];

export function icsEvent({ event, program, funder, opensText, closesText, url, changed }: IcsEntry): string {
  const title = `${event.label}: ${program} – ${funder}`;
  // På en beräknad sista dag vore "3 dagar kvar" missvisande. Då kommer bara den tidiga påminnelsen.
  const alarms = event.kind !== 'closes' ? [] : event.confirmed ? [14, 3] : [14];
  const description = [
    ...(event.confirmed ? [] : [calculatedNote(event)]),
    `Öppnar enligt uppgift: ${opensText}`,
    `Stänger enligt uppgift: ${closesText}`,
    url,
    DISCLAIMER,
  ].join('\n');
  return [
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${day(changed)}T000000Z`,
    `DTSTART;VALUE=DATE:${day(event.date)}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(description)}`,
    `URL:${url}`,
    'TRANSP:TRANSPARENT',
    ...alarms.flatMap((days) => alarm(days, title)),
    'END:VEVENT',
  ].map(fold).join('\r\n');
}

export const icsCalendar = (name: string, events: string[]) =>
  [
    ...[
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Anslagshjulet//Kalender//SV', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      `NAME:${escape(name)}`, `X-WR-CALNAME:${escape(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D',
    ].map(fold),
    ...events,
    'END:VCALENDAR',
  ].join('\r\n') + '\r\n';
