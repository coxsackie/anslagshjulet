/**
 * Larm om agenterna har stannat. Körs en gång om dagen efter publiceringen.
 * Misslyckas kommandot skickar GitHub ett mejl till den som äger repot. Sajten byggs ändå.
 */
import { agentAlarm, lastAgentRun } from '../src/lib/agent.ts';
import { todayInSweden } from '../src/lib/schedule.ts';
import { loadSite } from '../src/lib/site.ts';

if (!loadSite().agent_active) console.log('Agenterna är inte igång än. Inget att kontrollera.');
else {
  const alarm = agentAlarm(lastAgentRun(), todayInSweden());
  if (alarm) { console.error(alarm); process.exit(1); }
  console.log(`Agenterna kördes senast ${lastAgentRun()}.`);
}
