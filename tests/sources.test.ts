import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { sourceRows, underReview } from '../src/lib/sources.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const data = loadDataset();
const v = loadVocabulary();
const rows = sourceRows(data);

describe('källsidan', () => {
  it('visar varje källa en gång', () => {
    expect(rows.map((r) => r.source.id).sort()).toEqual(data.sources.map((s) => s.id).sort());
  });
  it('visar alla finansiärer som använder en källa, en gång var', () => {
    const row = rows.find((r) => r.source.id === 'K138')!;
    expect(new Set(row.users.map((u) => u.href)).size).toBe(row.users.length);
    for (const { data: p } of data.programs) {
      for (const id of p.sources) expect(rows.find((r) => r.source.id === id)!.users.map((u) => u.href)).toContain(`finansiar/${p.funder}`);
    }
  });
  it('en källa utan ändrade uppgifter har inget ändringsdatum, övriga har ett datum ur evidence', () => {
    const quoted = new Set(data.programs.flatMap((p) => p.data.evidence.map((e) => e.url)));
    for (const r of rows) expect(r.changed !== null, r.source.id).toBe(quoted.has(r.source.url));
    for (const r of rows) expect(r.read >= r.source.last_checked && r.read >= (r.changed ?? ''), r.source.id).toBe(true);
  });
  it('alla statusar har en förklaring', () => {
    expect(Object.keys(v.link_status_help).sort()).toEqual([...v.link_statuses].sort());
    expect(Object.keys(v.source_status_help).sort()).toEqual([...v.source_statuses].sort());
  });
  it('namn som har blivit program står inte under granskning', () => {
    expect(underReview(data).some((x) => x.moved_to)).toBe(false);
    expect(underReview(data)).toHaveLength(data.toVerify.filter((x) => !x.moved_to).length);
  });
});
