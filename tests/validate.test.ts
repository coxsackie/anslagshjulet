import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Baseline } from '../src/lib/baseline.ts';
import { loadDataset, type Dataset } from '../src/lib/data.ts';
import type { Program } from '../src/lib/schema.ts';
import { validateDataset } from '../src/lib/validate.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const original = loadDataset();
const baseline: Baseline = JSON.parse(readFileSync('data/baseline.json', 'utf8'));
const vocabulary = loadVocabulary();

let data: Dataset;
let program: Program;
const errors = () => validateDataset(data, vocabulary, baseline);

beforeEach(() => {
  data = structuredClone(original);
  program = data.programs[0].data;
});

it('godkänner datan som den ligger i repot', () => {
  expect(errors()).toEqual([]);
});

describe('stoppar', () => {
  it('okänd vokabulär', () => {
    program.tags.topics = ['Astronomi'];
    expect(errors()).toContainEqual(expect.stringContaining('"Astronomi" finns inte i config/vocabulary.yaml'));
  });
  it('källa som saknas', () => {
    program.sources = ['K999'];
    expect(errors()).toContainEqual(expect.stringContaining('K999 finns inte'));
  });
  it('källa som är trasig', () => {
    data.sources[0].link_status = 'Trasig';
    expect(errors()).toContainEqual(expect.stringContaining('K001 är trasig'));
  });
  it('dubblett av slug', () => {
    data.programs[1].data.slug = program.slug;
    expect(errors()).toContainEqual(expect.stringContaining('Dubblett: slug'));
  });
  it('datum som inte finns', () => {
    program.next_check = '2027-02-30';
    expect(errors()).toContainEqual(expect.stringContaining('next_check måste vara ett giltigt datum'));
  });
  it('bekräftad status utan deadline', () => {
    program.dates.status = 'Bekräftad kommande deadline';
    expect(errors()).toContainEqual(expect.stringContaining('stämmer inte med next_deadline'));
  });
  it('vartannat år utan nästa år', () => {
    program.dates.recurrence = 'biennial';
    expect(errors()).toContainEqual(expect.stringContaining('next_year ska anges'));
  });
  it('nytt datumfält utan evidence', () => {
    program.dates.recurrence = 'irregular';
    expect(errors()).toContainEqual(expect.stringContaining('dates.recurrence är ändrat utan evidence'));
  });
  it('raderat program', () => {
    data.programs.shift();
    expect(errors()).toContainEqual(expect.stringContaining('F001: programmet saknas'));
  });
  it('ändrad slug och ändrat finansiärsnamn', () => {
    program.slug = 'ny-slug';
    data.funders[0].name = 'Nytt namn';
    expect(errors()).toContainEqual(expect.stringContaining('slug har ändrats'));
    expect(errors()).toContainEqual(expect.stringContaining('har bytt namn'));
  });
});

describe('evidence', () => {
  const entry = { field: 'amount', old: '', new: 'Högst 3 MSEK', date: '2026-12-15' };

  it('krävs för varje ändrad sakuppgift', () => {
    program.amount = 'Högst 3 MSEK';
    expect(errors()).toEqual([expect.stringContaining('amount är ändrat utan evidence')]);
  });
  it('med citat och url godkänner ändringen', () => {
    program.amount = 'Högst 3 MSEK';
    program.evidence = [{ ...entry, by: 'agent', quote: 'högst 3 MSEK', url: 'https://www.vr.se/' }];
    expect(errors()).toEqual([]);
  });
  it('måste gälla det nuvarande värdet', () => {
    program.amount = 'Högst 4 MSEK';
    program.evidence = [{ ...entry, by: 'agent', quote: 'högst 3 MSEK', url: 'https://www.vr.se/' }];
    expect(errors()).toEqual([expect.stringContaining('amount är ändrat utan evidence')]);
  });
  it('från agenten räcker inte utan citat, men en människa får motivera', () => {
    program.amount = 'Högst 3 MSEK';
    program.evidence = [{ ...entry, by: 'agent', note: 'Ser rätt ut' }];
    expect(errors()).toContainEqual(expect.stringContaining('kräver ordagrant citat'));
    program.evidence = [{ ...entry, by: 'human', note: 'Bekräftat per telefon' }];
    expect(errors()).toEqual([]);
  });
  it('krävs för nya program', () => {
    const added = structuredClone(program);
    Object.assign(added, { id: 'F250', slug: 'nytt-program', name: 'Nytt program' });
    data.programs.push({ file: 'F250-nytt-program.yaml', data: added });
    expect(errors()).toContainEqual(expect.stringContaining('F250-nytt-program.yaml: amount är ändrat utan evidence'));
  });
});
