import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

interface CareerTag {
  value: string;
  kind: 'step' | 'all_after_phd' | 'profession' | 'badge' | 'other';
  after_phd?: boolean;
  all_steps?: boolean;
  label?: string;
}

/** De tre uppgifter som avgör kontrollnivån. */
export type Fact = 'eligibility' | 'dates' | 'amount';

export interface WheelView { id: string; groups: string[]; label: string }

export interface Vocabulary {
  fields: { id: string; label: string }[];
  career_tags: CareerTag[];
  profession_choices: { id: string; label: string; tags: string[] }[];
  profession_requirement: { value: string; label: string }[];
  topic_groups: { id: string; label: string }[];
  topic_tags: { value: string; field: string; group: string; open?: boolean; terms?: string }[];
  support_types: string[];
  funder_types: string[];
  geo_levels: string[];
  /** places = gruppen där man kan välja ort ("Var arbetar du?"). */
  geo_groups: { id: string; label: string; levels: string[]; places?: boolean }[];
  date_statuses: string[];
  date_precision: string[];
  date_recurrence: string[];
  opens_kinds: string[];
  program_statuses: string[];
  source_statuses: string[];
  link_statuses: string[];
  link_status_help: Record<string, string>;
  check_levels: {
    known_dates: string[];
    known_dates_with_month: string[];
    max_age_days: number;
    levels: { value: string; missing: number; help: string }[];
    facts: Record<Fact, string>;
  };
  checked_by: string[];
  attention: { value: string; label: string; text: string }[];
  wheel: { views: WheelView[]; rings: { id: string; label: string; tags: string[] }[] };
}

export function loadVocabulary(root = process.cwd()): Vocabulary {
  return parse(readFileSync(`${root}/config/vocabulary.yaml`, 'utf8')) as Vocabulary;
}
