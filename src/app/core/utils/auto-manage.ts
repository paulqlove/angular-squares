import { Kickoff, TIME_TBD, easternDate, kickoffMs } from './kickoff-time';

/** The server runs a board this long after kickoff, so late joiners can still fill squares. */
export const AUTO_MANAGE_DELAY_MS = 5 * 60 * 1000;
/** A game that kicked off longer ago than this is over. */
const GAME_LENGTH_MS = 4 * 60 * 60 * 1000;

export interface AutoManageSettings {
  enabled: boolean;
  /** Also shrink a half-empty board before drawing the numbers. */
  resize: boolean;
  /** When the server runs it, in ms: kickoff plus 5 minutes. Missing until the game has a kickoff time. */
  runAt?: number;
}

/** What the server did (or chose not to do) when the board's turn came. */
export interface AutoManageResult {
  state: 'done' | 'skipped' | 'missed';
  at: number;
  note: string;
  resizedFrom?: number;
  resizedTo?: number;
}

export function readAutoManage(value: unknown): AutoManageSettings | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Record<string, unknown>;
  return v['enabled'] === true ? { enabled: true, resize: v['resize'] === true, ...(typeof v['runAt'] === 'number' ? { runAt: v['runAt'] } : {}) } : undefined;
}

export function readAutoManageResult(value: unknown): AutoManageResult | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Record<string, unknown>;
  if (v['state'] !== 'done' && v['state'] !== 'skipped' && v['state'] !== 'missed') return undefined;
  if (typeof v['at'] !== 'number' || typeof v['note'] !== 'string') return undefined;
  return {
    state: v['state'],
    at: v['at'],
    note: v['note'].slice(0, 200),
    ...(typeof v['resizedFrom'] === 'number' ? { resizedFrom: v['resizedFrom'] } : {}),
    ...(typeof v['resizedTo'] === 'number' ? { resizedTo: v['resizedTo'] } : {})
  };
}

/**
 * The times to save when a host turns Auto-lock and draw on: when the board locks, and when the server first looks at it.
 * Until ESPN sets the kickoff there is no lock time; the server looks from ESPN's stand-in on and fills it in.
 */
export function autoManageTimes(game: Kickoff | null | undefined, now: number): { runAt?: number; queueAt: number } {
  const at = game ? Date.parse(game.date) : NaN;
  if (!Number.isFinite(at)) throw new Error('No kickoff time for this game');
  const queueAt = at + AUTO_MANAGE_DELAY_MS;
  if (game?.timeTbd) return { queueAt };
  if (at + GAME_LENGTH_MS < now) throw new Error('This game is already over');
  return { runAt: queueAt, queueAt };
}

/** "Sun, Nov 8 at 7:25 PM": when a board for this game gets locked and drawn, or "Sun, Jan 10 · Time TBD" until its time is set. */
export function autoRunLabel(game: Kickoff | null | undefined): string {
  if (game?.timeTbd) return `${dayLabel(easternDate(game.date))} · ${TIME_TBD}`;
  const kickoff = kickoffMs(game);
  if (kickoff === undefined) return '';
  const d = new Date(kickoff + AUTO_MANAGE_DELAY_MS);
  return `${dayLabel(d)} at ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

function dayLabel(d: Date): string {
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
