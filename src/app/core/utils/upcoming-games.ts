/**
 * A game counts as upcoming until its kickoff. Kickoff times are ISO instants (ESPN sends `2026-12-08T01:15Z`), so the
 * check is the same in every time zone: a Monday 8:15 PM ET game is still upcoming at 7:30 PM ET, even though it is
 * already Tuesday in UTC. A date that doesn't parse is never upcoming, so a bad row can't sit on the list for ever.
 */
export function isUpcoming(kickoff: string, now: number): boolean {
  const time = Date.parse(kickoff);
  return Number.isFinite(time) && time > now;
}

/** The games whose kickoff is still ahead, in the order given. */
export function upcomingGames<T extends { date: string }>(games: readonly T[], now: number): T[] {
  return games.filter(game => isUpcoming(game.date, now));
}
