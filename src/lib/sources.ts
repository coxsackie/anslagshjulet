import type { Dataset } from './data.ts';
import type { Source } from './schema.ts';

/** En rad på källsidan. users = finansiärer, lärosäten och regioner vars uppgifter bygger på källan. */
export interface SourceRow { source: Source; host: string; users: { href: string; name: string }[]; changed: string | null; read: string }

export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export function sourceRows(data: Dataset): SourceRow[] {
  const programs = data.programs.map((p) => p.data);
  return data.sources.map((source): SourceRow => {
    const funders = new Set(programs.filter((p) => p.sources.includes(source.id)).map((p) => p.funder));
    const users = [
      ...data.funders.filter((f) => funders.has(f.id)).map((f) => ({ href: `finansiar/${f.id}`, name: f.name })),
      ...data.institutions.filter((x) => x.sources.includes(source.id)).map((x) => ({ href: `larosate/${x.id}`, name: x.name })),
      ...data.regions.filter((x) => x.sources.includes(source.id)).map((x) => ({ href: `region/${x.id}`, name: `Region ${x.name}` })),
    ];
    // Senaste dagen då någon uppgift ändrades med ett citat från just den här sidan.
    const dates = programs.flatMap((p) => p.evidence).filter((e) => e.url === source.url).map((e) => e.date).sort();
    const changed = dates.at(-1) ?? null;
    // Ett citat från sidan betyder att den lästes den dagen, även om last_checked är äldre.
    const read = changed && changed > source.last_checked ? changed : source.last_checked;
    return { source, host: hostOf(source.url), users, changed, read };
  }).sort((a, b) => (a.users[0]?.name ?? 'Ö').localeCompare(b.users[0]?.name ?? 'Ö', 'sv') || a.source.id.localeCompare(b.source.id));
}

/** Finansiärer som är hittade men inte kontrollerade. De som har blivit program är borttagna. */
export const underReview = (data: Dataset) =>
  data.toVerify.filter((x) => !x.moved_to).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
