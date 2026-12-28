import { AUTO_MANAGE_DELAY_MS, isAutoManageWaiting, planAutoManage, savedRunAt } from "./auto-manage";
import { KickoffTime } from "./kickoff";

/** Once an hour, boards due this soon get their kickoff checked, so a game that moves a day earlier is caught in time. */
export const CHECK_AHEAD_MS = 48 * 60 * 60 * 1000;
/** A board whose day has come with still no kickoff time is looked at again after this long. */
export const RECHECK_MS = 60 * 60 * 1000;

export interface AutoManageRunDeps {
  /** autoManageQueue entries up to this time: { boardId: ms }. */
  readQueue: (until: number) => Promise<Record<string, number> | null>;
  readGame: (boardId: string) => Promise<unknown>;
  readKickoff: (board: Record<string, unknown>) => Promise<KickoffTime>;
  update: (updates: Record<string, unknown>) => Promise<void>;
  now?: () => number;
  log?: (message: string, details?: Record<string, unknown>) => void;
}

interface QueuedBoard {
  boardId: string;
  queuedAt: number;
  raw: Record<string, unknown>;
}

const BOARD_ID = /^[A-Za-z0-9]{6}$/;

/**
 * Runs every board whose time has come, always against the linked game's kickoff as ESPN has it now: a board never
 * locks at ESPN's midnight stand-in, and follows a game that moves. If ESPN can't be reached the saved time stands.
 * A board leaves the queue after it runs, and also when the host switched it off or the game is gone.
 */
export async function runDueAutoManage(deps: AutoManageRunDeps): Promise<{ due: number; ran: number }> {
  const now = (deps.now ?? Date.now)();
  const onTheHour = Math.floor(now / 60_000) % 60 === 0;
  const queue = (await deps.readQueue(onTheHour ? now + CHECK_AHEAD_MS : now)) ?? {};
  const ids = Object.keys(queue).filter((id) => BOARD_ID.test(id));
  const kickoffOf = kickoffLookup(deps);
  const updates: Record<string, unknown> = {};
  let ran = 0;
  await Promise.all(ids.map(async (boardId) => {
    const raw = await deps.readGame(boardId);
    if (!isAutoManageWaiting(raw)) {
      updates[`autoManageQueue/${boardId}`] = null;
      return;
    }
    const time = planRunTime({ boardId, queuedAt: queue[boardId], raw }, await kickoffOf(raw), now);
    Object.assign(updates, time.updates);
    if (time.runAt === null || time.runAt > now) return;
    Object.assign(updates, planAutoManage(boardId, withRunAt(raw, time.runAt), now), { [`autoManageQueue/${boardId}`]: null });
    ran += 1;
    deps.log?.("auto-manage ran", { boardId });
  }));
  if (Object.keys(updates).length > 0) await deps.update(updates);
  return { due: ids.filter((id) => queue[id] <= now).length, ran };
}

/** When the board should run by the real kickoff (null while it isn't set), and the writes that save any change. */
function planRunTime(board: QueuedBoard, kickoff: KickoffTime, now: number): { runAt: number | null; updates: Record<string, unknown> } {
  const saved = savedRunAt(board.raw);
  let runAt = saved;
  if (kickoff === "tbd") runAt = null;
  else if (kickoff !== null) runAt = kickoff + AUTO_MANAGE_DELAY_MS;

  const updates: Record<string, unknown> = {};
  if (runAt !== saved) updates[`games/${board.boardId}/autoManage/runAt`] = runAt;
  const queueAt = runAt ?? (board.queuedAt > now ? board.queuedAt : now + RECHECK_MS);
  if (queueAt !== board.queuedAt) updates[`autoManageQueue/${board.boardId}`] = queueAt;
  return { runAt, updates };
}

/** One ESPN request per game, however many boards follow it. */
function kickoffLookup(deps: AutoManageRunDeps): (raw: Record<string, unknown>) => Promise<KickoffTime> {
  const seen = new Map<string, Promise<KickoffTime>>();
  return (raw) => {
    const key = `${raw["espnSport"]}/${raw["espnEventId"]}`;
    const found = seen.get(key) ?? deps.readKickoff(raw);
    seen.set(key, found);
    return found;
  };
}

function withRunAt(raw: Record<string, unknown>, runAt: number): Record<string, unknown> {
  return { ...raw, autoManage: { ...(raw["autoManage"] as object), runAt } };
}
