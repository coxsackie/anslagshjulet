import { readFileSync } from 'node:fs';
import { loadDataset } from '../src/lib/data.ts';
import { validateDataset } from '../src/lib/validate.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';

const data = loadDataset();
const baseline = JSON.parse(readFileSync('data/baseline.json', 'utf8'));
const errors = validateDataset(data, loadVocabulary(), baseline);

if (errors.length > 0) {
  console.error(`Datan har ${errors.length} fel. Bygget stoppas.\n`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`Datan är godkänd: ${data.programs.length} program, ${data.funders.length} finansiärer, ${data.sources.length} källor.`);
