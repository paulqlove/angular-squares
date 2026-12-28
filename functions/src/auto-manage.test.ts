import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AUTO_MANAGE_GRACE_MS, AUTO_MANAGE_DELAY_MS, drawLine, planAutoManage, reshuffleSquares, smallestFit } from "./auto-manage";
import { AutoManageRunDeps, CHECK_AHEAD_MS, RECHECK_MS, runDueAutoManage } from "./auto-manage-run";
import { KickoffTime } from "./kickoff";

const KICKOFF = Date.parse("2026-11-08T18:00:00Z");
const RUN_AT = KICKOFF + AUTO_MANAGE_DELAY_MS;
const AT = RUN_AT + 1000;

function settings(resize = false, enabled = true): Record<string, unknown> {
  return { enabled, resize, runAt: RUN_AT };
}

function board(picks: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const squares: Record<string, string> = {};
  for (let i = 0; i < picks; i++) squares[`${Math.floor(i / 10)}-${i % 10}`] = i % 2 ? "Ann" : "Bo";
  return { boardSize: 100, squares, isLocked: false, isRandomized: false, autoManage: settings(), ...extra };
}

describe("planAutoManage", () => {
  it("does nothing before the run time", () => {
    assert.equal(planAutoManage("ABC123", board(40), RUN_AT - 1), null);
  });

  it("does nothing when the switch is off, has no run time, or it already ran", () => {
    assert.equal(planAutoManage("ABC123", board(40, { autoManage: settings(false, false) }), AT), null);
    assert.equal(planAutoManage("ABC123", board(40, { autoManage: { enabled: true, resize: true } }), AT), null);
    assert.equal(planAutoManage("ABC123", board(40, { autoManageResult: { state: "done" } }), AT), null);
    assert.equal(planAutoManage("ABC123", { ...board(40), autoManage: undefined }, AT), null);
  });

  it("locks and draws a valid 10x10 board without resizing", () => {
    const u = planAutoManage("ABC123", board(40), AT)!;
    assert.equal(u["games/ABC123/isLocked"], true);
    assert.equal(u["games/ABC123/isRandomized"], true);
    assert.equal(u["games/ABC123/boardSize"], undefined);
    assert.deepEqual([...(u["games/ABC123/homeNumbers"] as number[])].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.deepEqual([...(u["games/ABC123/awayNumbers"] as number[])].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal((u["games/ABC123/autoManageResult"] as { state: string }).state, "done");
  });

  it("shrinks a half-empty board only when resize is on, keeping every pick", () => {
    const off = planAutoManage("ABC123", board(40), AT)!;
    assert.equal(off["games/ABC123/boardSize"], undefined);

    const u = planAutoManage("ABC123", board(40, { autoManage: settings(true) }), AT)!;
    assert.equal(u["games/ABC123/boardSize"], 50);
    const squares = u["games/ABC123/squares"] as Record<string, string>;
    assert.equal(Object.keys(squares).length, 40);
    assert.equal(Object.values(squares).filter((n) => n === "Ann").length, 20);
    for (const key of Object.keys(squares)) {
      const [r, c] = key.split("-").map(Number);
      assert.ok(r < 5 && c < 10, key);
    }
    assert.equal((u["games/ABC123/homeNumbers"] as number[]).length, 10);
    assert.deepEqual([...(u["games/ABC123/awayNumbers"] as number[])].sort(), [0, 1, 2, 3, 4]);
  });

  it("goes to 25 when 25 or fewer picks, and draws five groups on both sides", () => {
    const u = planAutoManage("ABC123", board(20, { autoManage: settings(true) }), AT)!;
    assert.equal(u["games/ABC123/boardSize"], 25);
    assert.equal((u["games/ABC123/homeNumbers"] as number[]).length, 5);
    const r = u["games/ABC123/autoManageResult"] as { resizedFrom: number; resizedTo: number };
    assert.deepEqual([r.resizedFrom, r.resizedTo], [100, 25]);
  });

  it("never shrinks a full board or a board with numbers already drawn", () => {
    const full = planAutoManage("ABC123", board(100, { autoManage: settings(true) }), AT)!;
    assert.equal(full["games/ABC123/boardSize"], undefined);
    const drawn = planAutoManage("ABC123", board(20, { isRandomized: true, autoManage: settings(true) }), AT)!;
    assert.equal(drawn["games/ABC123/boardSize"], undefined);
    assert.equal(drawn["games/ABC123/homeNumbers"], undefined);
    assert.equal(drawn["games/ABC123/isLocked"], true);
  });

  it("leaves an empty board open and says so", () => {
    const u = planAutoManage("ABC123", board(0), AT)!;
    assert.equal(u["games/ABC123/isLocked"], undefined);
    assert.equal((u["games/ABC123/autoManageResult"] as { state: string }).state, "skipped");
  });

  it("skips a board that is already locked and drawn", () => {
    const u = planAutoManage("ABC123", board(40, { isLocked: true, isRandomized: true }), AT)!;
    assert.equal((u["games/ABC123/autoManageResult"] as { state: string }).state, "skipped");
    assert.equal(Object.keys(u).length, 1);
  });

  it("changes nothing after a long outage (the game is long over)", () => {
    const u = planAutoManage("ABC123", board(40), RUN_AT + AUTO_MANAGE_GRACE_MS + 1)!;
    assert.equal((u["games/ABC123/autoManageResult"] as { state: string }).state, "missed");
    assert.equal(u["games/ABC123/isLocked"], undefined);
  });
});

describe("runDueAutoManage", () => {
  it("runs a due board once, then drops it from the queue", async () => {
    let stored = board(20, { autoManage: settings(true) });
    const writes: Record<string, unknown>[] = [];
    const deps = {
      readQueue: async () => ({ ABC123: RUN_AT }),
      readGame: async () => stored,
      readKickoff: async () => KICKOFF,
      update: async (u: Record<string, unknown>) => {
        writes.push(u);
        stored = { ...stored, autoManageResult: u["games/ABC123/autoManageResult"] };
      },
      now: () => AT,
    };
    const first = await runDueAutoManage(deps);
    assert.deepEqual(first, { due: 1, ran: 1 });
    assert.equal(writes[0]["games/ABC123/isLocked"], true);
    assert.equal(writes[0]["autoManageQueue/ABC123"], null);

    const second = await runDueAutoManage(deps);
    assert.equal(second.ran, 0);
  });

  it("drops a queue row for a board that was switched off or deleted, and ignores bad ids", async () => {
    const writes: Record<string, unknown>[] = [];
    const games: Record<string, unknown> = { OFF123: board(20, { autoManage: undefined }), ON1234: null };
    const result = await runDueAutoManage({
      readKickoff: async () => KICKOFF,
      readQueue: async () => ({ OFF123: RUN_AT, GONE12: RUN_AT, "../x": RUN_AT }),
      readGame: async (id) => games[id] ?? null,
      update: async (u) => { writes.push(u); },
      now: () => AT,
    });
    assert.deepEqual(result, { due: 2, ran: 0 });
    assert.equal(writes[0]["autoManageQueue/OFF123"], null);
    assert.equal(writes[0]["autoManageQueue/GONE12"], null);
    assert.equal(Object.keys(writes[0]).length, 2);
  });

  it("does nothing when nothing is due", async () => {
    let called = false;
    const result = await runDueAutoManage({ readQueue: async () => null, readGame: async () => null, readKickoff: async () => null, update: async () => { called = true; }, now: () => AT });
    assert.deepEqual(result, { due: 0, ran: 0 });
    assert.equal(called, false);
  });
});

describe("runDueAutoManage and the real kickoff", () => {
  /** ESPN's midnight ET stand-in for Jan 10 2027, saved as if it were a kickoff. */
  const FILLER_RUN = Date.parse("2027-01-10T05:00Z") + AUTO_MANAGE_DELAY_MS;
  const HOUR = 3_600_000;
  const linked = { espnEventId: "401873175", espnSport: "nfl" };

  /** One job run over an in-memory queue; the writes land in `store` the way the database applies them. */
  function setup(runAt: number | undefined, queuedAt: number) {
    const store = {
      queue: { ABC123: queuedAt } as Record<string, number>,
      game: board(40, { ...linked, autoManage: { enabled: true, resize: false, ...(runAt ? { runAt } : {}) } }),
    };
    const lookups: number[] = [];
    const run = (now: number, kickoff: KickoffTime) => {
      const deps: AutoManageRunDeps = {
        readQueue: async (until) => Object.fromEntries(Object.entries(store.queue).filter(([, at]) => at <= until)),
        readGame: async () => store.game,
        readKickoff: async () => { lookups.push(now); return kickoff; },
        update: async (updates) => {
          for (const [path, value] of Object.entries(updates)) {
            if (path === "autoManageQueue/ABC123") value === null ? delete store.queue["ABC123"] : (store.queue["ABC123"] = value as number);
            else if (path === "games/ABC123/autoManage/runAt") store.game["autoManage"] = { enabled: true, resize: false, ...(value === null ? {} : { runAt: value }) };
            else store.game[path.replace("games/ABC123/", "")] = value;
          }
        },
        now: () => now,
      };
      return runDueAutoManage(deps);
    };
    const savedRunAt = () => (store.game["autoManage"] as { runAt?: number }).runAt;
    return { store, run, lookups, savedRunAt };
  }

  it("never locks at the midnight stand-in, even on a board saved with it, and looks again in an hour", async () => {
    const t = setup(FILLER_RUN, FILLER_RUN);
    const now = FILLER_RUN + 1000;
    assert.deepEqual(await t.run(now, "tbd"), { due: 1, ran: 0 });
    assert.equal(t.store.game["isLocked"], false);
    assert.equal(t.savedRunAt(), undefined);
    assert.equal(t.store.queue["ABC123"], now + RECHECK_MS);
  });

  it("follows the kickoff once ESPN sets it, then locks 5 minutes after it", async () => {
    const t = setup(undefined, FILLER_RUN);
    const kickoff = Date.parse("2027-01-10T21:25Z");
    const hourly = FILLER_RUN - AUTO_MANAGE_DELAY_MS - 30 * HOUR;
    await t.run(hourly, "tbd");
    assert.equal(t.store.queue["ABC123"], FILLER_RUN);
    await t.run(hourly + HOUR, kickoff);
    assert.equal(t.savedRunAt(), kickoff + AUTO_MANAGE_DELAY_MS);
    assert.equal(t.store.queue["ABC123"], kickoff + AUTO_MANAGE_DELAY_MS);
    await t.run(kickoff + AUTO_MANAGE_DELAY_MS - 1000, kickoff);
    assert.equal(t.store.game["isLocked"], false);
    assert.equal((await t.run(kickoff + AUTO_MANAGE_DELAY_MS, kickoff)).ran, 1);
    assert.equal(t.store.game["isLocked"], true);
    assert.equal(t.store.queue["ABC123"], undefined);
  });

  it("catches a game moved a day earlier before its new kickoff", async () => {
    const t = setup(FILLER_RUN, FILLER_RUN);
    const saturday = Date.parse("2027-01-09T21:30Z");
    const hourly = Date.parse("2027-01-08T12:00Z");
    assert.ok(FILLER_RUN - hourly < CHECK_AHEAD_MS);
    await t.run(hourly, saturday);
    assert.equal(t.store.queue["ABC123"], saturday + AUTO_MANAGE_DELAY_MS);
    assert.equal((await t.run(saturday + AUTO_MANAGE_DELAY_MS, saturday)).ran, 1);
  });

  it("moves a board to a later kickoff instead of locking at the old one", async () => {
    const t = setup(RUN_AT, RUN_AT);
    const later = KICKOFF + 4 * HOUR;
    assert.equal((await t.run(AT, later)).ran, 0);
    assert.equal(t.store.game["isLocked"], false);
    assert.equal(t.store.queue["ABC123"], later + AUTO_MANAGE_DELAY_MS);
  });

  it("runs a normal game as before, and changes nothing on the hourly look", async () => {
    const t = setup(RUN_AT, RUN_AT);
    const before = structuredClone(t.store);
    await t.run(KICKOFF - 10 * HOUR, KICKOFF);
    assert.deepEqual(t.store, before);
    assert.equal((await t.run(RUN_AT, KICKOFF)).ran, 1);
    assert.equal(t.store.game["isLocked"], true);
  });

  it("only looks ahead on the hour", async () => {
    const t = setup(RUN_AT, RUN_AT);
    await t.run(KICKOFF - 10 * HOUR + 60_000, KICKOFF);
    assert.equal(t.lookups.length, 0);
  });

  it("uses the saved time when ESPN can't be reached, and keeps waiting when there is none", async () => {
    const set = setup(RUN_AT, RUN_AT);
    assert.equal((await set.run(AT, null)).ran, 1);
    const unset = setup(undefined, FILLER_RUN);
    assert.equal((await unset.run(FILLER_RUN, null)).ran, 0);
    assert.equal(unset.store.queue["ABC123"], FILLER_RUN + RECHECK_MS);
  });

  it("asks ESPN once for boards on the same game", async () => {
    let asked = 0;
    await runDueAutoManage({
      readQueue: async () => ({ AAA111: RUN_AT, BBB222: RUN_AT }),
      readGame: async () => board(40, linked),
      readKickoff: async () => { asked += 1; return KICKOFF; },
      update: async () => undefined,
      now: () => AT,
    });
    assert.equal(asked, 1);
  });
});

describe("helpers", () => {
  it("picks the smallest board that fits", () => {
    assert.equal(smallestFit(100, 25), 25);
    assert.equal(smallestFit(100, 26), 50);
    assert.equal(smallestFit(100, 51), null);
    assert.equal(smallestFit(50, 25), 25);
    assert.equal(smallestFit(25, 5), null);
  });

  it("reshuffles into unique cells and refuses when the picks do not fit", () => {
    const picks = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`0-${i}`, `P${i % 3}`]));
    const out = reshuffleSquares(picks, 5, 5)!;
    assert.equal(new Set(Object.keys(out)).size, 25);
    assert.equal(reshuffleSquares(picks, 4, 5), null);
  });

  it("draws every digit once", () => {
    assert.deepEqual(drawLine(10).sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.deepEqual(drawLine(5).sort(), [0, 1, 2, 3, 4]);
  });
});
