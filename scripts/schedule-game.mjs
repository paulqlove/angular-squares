/**
 * One game for schedule.generated.ts from an ESPN event, or null when it has no teams yet.
 * ESPN sends midnight ET with timeValid false until the kickoff time is set; `timeTbd` carries that to the pages.
 */
export function toGame(event) {
  const competition = event.competitions?.[0];
  const side = homeAway => competition?.competitors?.find(c => c.homeAway === homeAway)?.team;
  const home = side('home');
  const away = side('away');
  if (!event.id || !event.date || !home || !away) {
    return null;
  }
  return {
    id: event.id,
    date: event.date,
    ...(competition.timeValid === false ? { timeTbd: true } : {}),
    homeTeam: home.abbreviation,
    awayTeam: away.abbreviation,
    homeTeamFull: home.displayName,
    awayTeamFull: away.displayName,
    network: (competition.broadcasts ?? []).flatMap(b => b.names ?? [])[0] ?? ''
  };
}
