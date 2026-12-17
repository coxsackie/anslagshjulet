import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import readXlsx from 'read-excel-file/node';
import { describe, expect, it } from 'vitest';
import { loadDataset } from '../src/lib/data.ts';
import { columnsFor, toCsv, toJson, toXlsx } from '../src/lib/export.ts';
import { loadVocabulary } from '../src/lib/vocabulary.ts';
import { columnName, makeXlsx } from '../src/lib/xlsx.ts';

const data = loadDataset();
const context = { data, vocabulary: loadVocabulary(), today: '2026-12-16', urlOf: (slug: string) => `https://x.se/program/${slug}` };
const columns = columnsFor(context);
const expected = [columns.map((c) => c.title), ...data.programs.map(({ data: p }) => columns.map((c) => c.value(p)))];

/** En enkel CSV-läsare enligt RFC 4180, skriven oberoende av exporten. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g)) {
    row.push(quoted !== undefined ? quoted.replaceAll('""', '"') : plain);
    if (end === '\r\n') { rows.push(row); row = []; }
  }
  return rows;
}

describe('nedladdning', () => {
  it('kolumnerna har unika namn och ingen text saknas', () => {
    expect(new Set(expected[0]).size).toBe(columns.length);
    expect(expected.flat().every((x) => typeof x === 'string' && !/undefined|\[object/.test(x))).toBe(true);
  });
  it('CSV innehåller alla program ordagrant', () => {
    expect(parseCsv(toCsv(context))).toEqual(expected);
  });
  it('Excel innehåller samma tabell som CSV', async () => {
    const sheets = await readXlsx(toXlsx(context)) as unknown as { sheet: string; data: unknown[][] }[];
    expect(sheets.map((s) => s.sheet)).toEqual(['Program', 'Om filen']);
    const rows = sheets[0].data.map((row) => expected[0].map((_, i) => String(row[i] ?? '')));
    expect(rows).toEqual(expected.map((row) => row.map((x) => x.trim())));
  });
  it('Excel-filen är en hel zip-fil med giltig XML', () => {
    const dir = mkdtempSync(join(tmpdir(), 'xlsx-'));
    try {
      writeFileSync(join(dir, 'a.xlsx'), makeXlsx([{ name: 'A & B', widths: [10], rows: [['<x> & "y"', 'å\u0001ä'], ['=1+1', '']] }]));
      expect(execFileSync('unzip', ['-t', join(dir, 'a.xlsx')], { encoding: 'utf8' })).toContain('No errors detected');
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
  it('belopp är alltid text, precis som i datafilen', () => {
    const json = JSON.parse(toJson(context));
    expect(json.programs.map((p: { amount: unknown }) => p.amount)).toEqual(data.programs.map((p) => p.data.amount));
    expect(json.license.name).toBe('CC BY 4.0');
    expect(json.programs).toHaveLength(data.programs.length);
  });
  it('kolumnnamn i Excel', () => {
    expect([0, 25, 26, 28, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'AC', 'ZZ', 'AAA']);
  });
});
