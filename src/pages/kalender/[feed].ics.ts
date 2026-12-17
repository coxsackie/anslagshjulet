import type { APIRoute } from 'astro';
import { allFeeds, feedSource } from '../../lib/feeds.ts';
import { icsCalendar } from '../../lib/ics.ts';

export function getStaticPaths() {
  const source = feedSource();
  return allFeeds(source.vocabulary).map((feed) => ({ params: { feed: feed.file }, props: { feed, source } }));
}

export const GET: APIRoute = ({ props: { feed, source } }) =>
  new Response(icsCalendar(feed.title, source.eventsFor(feed.params)), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
