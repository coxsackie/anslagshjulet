import type { APIRoute } from 'astro';
import { loadDataset } from '../lib/data.ts';
import { buildRows } from '../lib/listing.ts';
import { todayInSweden } from '../lib/schedule.ts';
import { searchEntries } from '../lib/search.ts';
import { loadVocabulary } from '../lib/vocabulary.ts';

export const GET: APIRoute = () => {
  const data = loadDataset();
  const vocabulary = loadVocabulary();
  const entries = searchEntries(data, vocabulary, buildRows(data, vocabulary, todayInSweden()));
  return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
