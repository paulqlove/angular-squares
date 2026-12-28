import { Kickoff, TIME_TBD } from '../../core/utils/kickoff-time';

export interface ScheduledGame extends Kickoff {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeTeamFull: string;
  awayTeamFull: string;
  network: string;
}

export interface ScheduleData {
  teams: Record<string, ScheduledGame[]>;
  thanksgiving: ScheduledGame[];
}

/** "Sun, Jan 3, 1:00 PM ET", or "Sun, Jan 10, Time TBD" until the time is set. */
export function formatKickoff(game: Kickoff): string {
  const kickoff = new Date(game.date);
  const day: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/New_York' };
  if (game.timeTbd) return `${kickoff.toLocaleString('en-US', day)}, ${TIME_TBD}`;
  return `${kickoff.toLocaleString('en-US', { ...day, hour: 'numeric', minute: '2-digit' })} ET`;
}
