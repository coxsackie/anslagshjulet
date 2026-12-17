import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { buildRows, filterOptions, topicGroups } from '../src/lib/listing.ts';
import { findEntries, searchEntries } from '../src/lib/search.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const data = loadDataset();
const v = loadVocabulary();
const entries = searchEntries(data, v, buildRows(data, v, '2026-12-16'));
const names = (query: string, kind: string) => findEntries(entries, query).find((g) => g.kind === kind)?.found.map((e) => e.name) ?? [];

describe('ämnesgrupper', () => {
  it('varje ämne finns i exakt en grupp', () => {
    const shown = topicGroups(v).flatMap((g) => g.options.map((o) => o.label));
    expect([...shown].sort()).toEqual(v.topic_tags.map((t) => t.value).sort());
    expect(filterOptions(data, v).amne).toHaveLength(v.topic_tags.length);
    expect(topicGroups(v).every((g) => g.options.length > 0)).toBe(true);
  });
  it('ämnena står i svensk bokstavsordning', () => {
    for (const { options } of topicGroups(v)) {
      const labels = options.map((o) => o.label);
      expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'sv')));
    }
  });
});

describe('sökrutan', () => {
  it('vedertagna ämnesord leder till rätt ämne', () => {
    for (const [word, topic] of [['kardiologi', 'Hjärta, kärl och lunga'], ['pediatrik', 'Barn och unga'], ['onkologi', 'Cancer'], ['ortopedi', 'Rörelseorgan, reumatologi och hud'], ['tandläkare', 'Odontologi']]) {
      expect(names(word, 'amne'), word).toContain(topic);
    }
  });
  it('träffar finansiärer, lärosäten, regioner och program', () => {
    expect(names('vetenskapsr', 'finansiar')[0]).toBe('Vetenskapsrådet (VR)');
    expect(names('karolinska', 'larosate')).toEqual(['Karolinska Institutet']);
    expect(names('skåne', 'region')).toEqual(['Skåne']);
    expect(findEntries(entries, 'cancerfonden projekt').find((g) => g.kind === 'program')!.found.some((e) => e.id === 'cancerfonden-projekt')).toBe(true);
  });
  it('accenter och versaler spelar ingen roll, och korta ord måste börja ett ord', () => {
    expect(names('SKANE', 'region')).toEqual(['Skåne']);
    expect(names('ki', 'amne')).not.toContain('Psykiatri, psykologi och beroende');
  });
  it('tomt eller okänt ger inga träffar', () => {
    expect(findEntries(entries, '  ')).toEqual([]);
    expect(findEntries(entries, 'xyzzy')).toEqual([]);
  });
});
