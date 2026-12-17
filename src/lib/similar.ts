import type { Row } from './listing.ts';
import type { Vocabulary } from './vocabulary.ts';

const common = (a: string[], b: string[]) => a.filter((x) => b.includes(x));

/**
 * Program som liknar `row`: minst ett gemensamt ämne, öppna för samma yrken och
 * inte knutna till ett lärosäte eller en region som `row` saknar.
 */
export function similarTo(row: Row, rows: Row[], v: Vocabulary, limit = 3): Row[] {
  const openTopics = v.topic_tags.filter((t) => t.open).map((t) => t.value);
  const placesOf = (r: Row) => [...r.item.places.larosate, ...r.item.places.region];

  const score = (other: Row) => {
    const topics = common(row.program.tags.topics, other.program.tags.topics);
    const open = common(topics, openTopics).length;
    const places = placesOf(other);
    const samePlace = common(places, placesOf(row)).length > 0;
    const steps = common(row.item.facets.steg, other.item.facets.steg).length;
    const allowed = topics.length > 0 && steps > 0 && (places.length === 0 || samePlace)
      && row.item.facets.yrke.every((y) => other.item.facets.yrke.includes(y));
    if (!allowed) return 0;
    const allSteps = new Set([...row.item.facets.steg, ...other.item.facets.steg]).size;
    return (topics.length - open) * 3 + open + (2 * steps) / allSteps
      + (row.program.tags.support_type === other.program.tags.support_type ? 2 : 0)
      + (samePlace ? 1 : 0);
  };

  return rows
    .filter((r) => r.program.id !== row.program.id && r.program.status !== 'Pausad')
    .map((r) => ({ r, points: score(r) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || a.r.item.order.stanger - b.r.item.order.stanger)
    .slice(0, limit)
    .map(({ r }) => r);
}
