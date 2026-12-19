import type { APIRoute } from 'astro';
import { feedSource, ortFeeds } from '../../../lib/feeds.ts';
import { icsCalendar } from '../../../lib/ics.ts';

/** En kalender per ort med ortens lokala och regionala program. */
export function getStaticPaths() {
  const source = feedSource();
  return ortFeeds(source.data, source.vocabulary).map((feed) => ({ params: { ort: feed.id }, props: { feed, source } }));
}

export const GET: APIRoute = ({ props: { feed, source } }) =>
  new Response(icsCalendar(feed.title, source.eventsForOrt(feed.id)), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
