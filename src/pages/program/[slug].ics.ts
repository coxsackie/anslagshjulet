import type { APIRoute } from 'astro';
import { feedSource } from '../../lib/feeds.ts';
import { icsCalendar } from '../../lib/ics.ts';

/** En kalender per program. Filen finns även utan kommande händelser och för avslutade program, så att en prenumeration aldrig slutar fungera. */
export function getStaticPaths() {
  const { all, events } = feedSource();
  return all.map(({ program, funder }) => ({
    params: { slug: program.slug },
    props: { name: `${program.name} – ${funder}`, events: events.get(program.id)!.map((e) => e.text) },
  }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(icsCalendar(props.name, props.events), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
