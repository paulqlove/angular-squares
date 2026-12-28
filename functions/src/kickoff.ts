import { isSportType, SCOREBOARD_URLS } from "./espn";

/** A kickoff in ms, "tbd" while ESPN hasn't set the time, or null when ESPN couldn't tell us. */
export type KickoffTime = number | "tbd" | null;

interface SummaryHeader {
  timeValid?: boolean;
  competitions?: Array<{ date?: unknown; timeValid?: boolean }>;
}

/** The kickoff in an ESPN game summary. Until the time is set, ESPN sends midnight ET with timeValid false. */
export function readKickoff(summary: unknown): KickoffTime {
  const header = (summary as { header?: SummaryHeader } | null)?.header;
  const competition = header?.competitions?.[0];
  if (!competition) return null;
  if (header?.timeValid === false || competition.timeValid === false) return "tbd";
  const at = typeof competition.date === "string" ? Date.parse(competition.date) : NaN;
  return Number.isFinite(at) ? at : null;
}

/** The kickoff of a board's linked game, from that game's own summary (the scoreboard lists only the current week). */
export async function fetchKickoff(
  board: Record<string, unknown>,
  fetchJson: (url: string) => Promise<unknown> = getJson
): Promise<KickoffTime> {
  const { espnEventId, espnSport = "nfl" } = board;
  if (typeof espnEventId !== "string" || !espnEventId || typeof espnSport !== "string" || !isSportType(espnSport)) return null;
  const url = SCOREBOARD_URLS[espnSport].replace(/\/scoreboard$/, `/summary?event=${encodeURIComponent(espnEventId)}`);
  return readKickoff(await fetchJson(url).catch(() => null));
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`ESPN ${response.status}`);
  return response.json();
}
