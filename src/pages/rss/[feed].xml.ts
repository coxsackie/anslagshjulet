import type { APIRoute } from 'astro';
import { allFeeds, feedSource } from '../../lib/feeds.ts';
import { RSS_LIMIT, rssFeed } from '../../lib/rss.ts';

export function getStaticPaths() {
  const source = feedSource();
  return allFeeds(source.vocabulary).map((feed) => ({ params: { feed: feed.file }, props: { feed, source } }));
}

export const GET: APIRoute = ({ props: { feed, source }, url, site }) => {
  const changes = source.changesFor(feed.params).slice(0, RSS_LIMIT);
  const body = rssFeed({
    name: feed.title,
    home: new URL(import.meta.env.BASE_URL, site).href,
    self: new URL(url.pathname, site).href,
    style: `${import.meta.env.BASE_URL.replace(/\/$/, '')}/rss/stil.css`,
    latest: changes[0]?.date,
    items: changes.map((c: { text: string }) => c.text),
  });
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
