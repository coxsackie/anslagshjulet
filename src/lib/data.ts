import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import type { Funder, Institution, Program, Region, Source, ToVerify } from './schema.ts';

export interface Dataset {
  programs: { file: string; data: Program }[];
  funders: Funder[];
  sources: Source[];
  institutions: Institution[];
  regions: Region[];
  toVerify: ToVerify[];
}

const readYaml = (path: string) => parse(readFileSync(path, 'utf8'));

/** Läser all data från disk. Innehållet är inte kontrollerat; det gör `npm run validate`. */
export function loadDataset(root = process.cwd()): Dataset {
  const dir = `${root}/data`;
  return {
    programs: readdirSync(`${dir}/programs`)
      .filter((f) => f.endsWith('.yaml'))
      .sort()
      .map((file) => ({ file, data: readYaml(`${dir}/programs/${file}`) })),
    funders: readYaml(`${dir}/funders.yaml`),
    sources: readYaml(`${dir}/sources.yaml`),
    institutions: readYaml(`${dir}/institutions.yaml`),
    regions: readYaml(`${dir}/regions.yaml`),
    toVerify: readYaml(`${dir}/to_verify.yaml`),
  };
}
