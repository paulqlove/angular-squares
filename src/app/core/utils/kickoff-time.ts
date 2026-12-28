/** When a game starts. ESPN sends midnight ET as a stand-in until the time is set; `timeTbd` marks those. */
export interface Kickoff {
  date: string;
  timeTbd?: boolean;
}

export const TIME_TBD = 'Time TBD';

/** The `timeTbd` field for a game, from ESPN's `timeValid` flag. Left out when the time is set. */
export function timeTbdField(event: { timeValid?: boolean } | undefined, competition: { timeValid?: boolean } | undefined): Pick<Kickoff, 'timeTbd'> {
  return event?.timeValid === false || competition?.timeValid === false ? { timeTbd: true } : {};
}

/** The kickoff in ms, or undefined until the time is set. */
export function kickoffMs(game: Kickoff | null | undefined): number | undefined {
  const at = game && !game.timeTbd ? Date.parse(game.date) : NaN;
  return Number.isFinite(at) ? at : undefined;
}

/** The US Eastern calendar day of an instant, as a local date. Midnight ET is still the evening before further west. */
export function easternDate(isoDate: string): Date {
  const [year, month, day] = new Date(isoDate).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).split('-').map(Number);
  return new Date(year, month - 1, day);
}
