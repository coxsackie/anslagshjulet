import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

/** Inställningarna i config/site.yaml. */
export interface Site {
  url: string;
  base: string;
  beta: boolean;
  contact_email: string;
  agent_active: boolean;
  statistics_url: string | null;
}

export const loadSite = (root = process.cwd()): Site => parse(readFileSync(`${root}/config/site.yaml`, 'utf8'));
