import { expect, test } from 'vitest';
import { agentAlarm } from '../src/lib/agent.ts';

test('larmar först när agenterna inte har kört på mer än nio dagar', () => {
  expect(agentAlarm('2027-01-11', '2027-01-20')).toBeNull();
  expect(agentAlarm('2027-01-11', '2027-01-21')).toContain('10 dagar');
  expect(agentAlarm(null, '2027-01-21')).toContain('aldrig');
});
