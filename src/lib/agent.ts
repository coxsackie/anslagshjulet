import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

/** Så många dagar får det gå mellan agenternas körningar. De körs varje vecka. */
export const MAX_AGENT_DAYS = 9;

/** Datumet för agenternas senaste körning, eller null om de aldrig har körts. */
export function lastAgentRun(root = process.cwd()): string | null {
  const file = `${root}/data/agent.yaml`;
  return existsSync(file) ? parse(readFileSync(file, 'utf8')).last_run : null;
}

/** Larmtexten om agenterna har stannat, annars null. */
export function agentAlarm(lastRun: string | null, today: string): string | null {
  if (!lastRun) return 'Agenterna ska vara igång men har aldrig körts.';
  const days = Math.round((Date.parse(today) - Date.parse(lastRun)) / 86_400_000);
  return days > MAX_AGENT_DAYS ? `Agenterna har inte kört på ${days} dagar (senast ${lastRun}). Öppna den schemalagda uppgiften i Claude och se vad som har hänt.` : null;
}
