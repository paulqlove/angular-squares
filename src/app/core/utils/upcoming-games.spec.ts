import { isUpcoming, upcomingGames } from './upcoming-games';

// Mon, Dec 7 2026, 8:15 PM ET, as ESPN writes it (no seconds, UTC).
const MNF = '2026-12-08T01:15Z';
const at = (iso: string): number => Date.parse(iso);

describe('isUpcoming', () => {
  it('keeps a game until its kickoff and drops it from kickoff on', () => {
    expect(isUpcoming(MNF, at('2026-12-08T01:14:59Z'))).toBe(true);
    expect(isUpcoming(MNF, at('2026-12-08T01:15:00Z'))).toBe(false);
    expect(isUpcoming(MNF, at('2026-12-08T04:00:00Z'))).toBe(false);
  });

  it('keeps an evening ET game after midnight UTC, while it is still that day in the US', () => {
    // 7:30 PM ET on Dec 7 is already Dec 8 in UTC.
    expect(isUpcoming(MNF, at('2026-12-08T00:30:00Z'))).toBe(true);
    // 4:30 PM PT on Dec 7 is the same instant seen from the West Coast.
    expect(isUpcoming(MNF, at('2026-12-07T16:30:00-08:00'))).toBe(true);
  });

  it('drops a game that kicked off earlier in the same US day', () => {
    // Thanksgiving 12:30 PM CT game, checked at 6 PM CT the same day.
    expect(isUpcoming('2026-11-26T18:30Z', at('2026-11-26T18:00:00-06:00'))).toBe(false);
  });

  it('reads kickoff times written with an offset', () => {
    expect(isUpcoming('2026-11-26T16:30:00-05:00', at('2026-11-26T21:29:00Z'))).toBe(true);
    expect(isUpcoming('2026-11-26T16:30:00-05:00', at('2026-11-26T21:31:00Z'))).toBe(false);
  });

  it('never counts a missing or broken date as upcoming', () => {
    expect(isUpcoming('', at('2026-01-01T00:00:00Z'))).toBe(false);
    expect(isUpcoming('TBD', at('2026-01-01T00:00:00Z'))).toBe(false);
  });
});

describe('upcomingGames', () => {
  const games = [
    { id: 'nyg', date: '2026-11-22T18:00Z' },
    { id: 'kc', date: '2026-11-26T21:30Z' },
    { id: 'sea', date: MNF }
  ];

  it('drops the games that have kicked off and keeps the order', () => {
    expect(upcomingGames(games, at('2026-11-30T15:00:00Z')).map(g => g.id)).toEqual(['sea']);
    expect(upcomingGames(games, at('2026-11-20T00:00:00Z')).map(g => g.id)).toEqual(['nyg', 'kc', 'sea']);
  });

  it('returns an empty list once every game has kicked off, without changing the input', () => {
    expect(upcomingGames(games, at('2026-12-09T00:00:00Z'))).toEqual([]);
    expect(games.length).toBe(3);
  });
});
