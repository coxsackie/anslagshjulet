import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { parse } from 'yaml';

const site = parse(readFileSync('config/site.yaml', 'utf8'));

export default defineConfig({ site: site.url, base: site.base, trailingSlash: 'ignore' });
