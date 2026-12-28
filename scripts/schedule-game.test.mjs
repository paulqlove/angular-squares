// Run: npm run test:scripts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toGame } from './schedule-game.mjs';

const event = timeValid => ({
  id: '401873175',
  date: '2027-01-10T05:00Z',
  competitions: [{
    timeValid,
    broadcasts: [{ names: ['FOX'] }],
    competitors: [
      { homeAway: 'home', team: { abbreviation: 'WSH', displayName: 'Washington Commanders' } },
      { homeAway: 'away', team: { abbreviation: 'DAL', displayName: 'Dallas Cowboys' } }
    ]
  }]
});

test('marks a game whose kickoff time is not set', () => {
  assert.equal(toGame(event(false)).timeTbd, true);
});

test('leaves a set kickoff as it was', () => {
  assert.deepEqual(toGame(event(true)), {
    id: '401873175', date: '2027-01-10T05:00Z', homeTeam: 'WSH', awayTeam: 'DAL',
    homeTeamFull: 'Washington Commanders', awayTeamFull: 'Dallas Cowboys', network: 'FOX'
  });
});

test('skips an event with no teams', () => {
  assert.equal(toGame({ id: '1', date: '2027-01-10T05:00Z' }), null);
});
