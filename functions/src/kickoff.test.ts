import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchKickoff, readKickoff } from "./kickoff";

/** The parts of ESPN's game summary that carry the kickoff (Cowboys at Commanders, Dec 28 2026). */
const summary = (date: unknown, timeValid?: boolean): unknown => ({ header: { id: "401873175", timeValid, competitions: [{ date }] } });

describe("readKickoff", () => {
  it("reads a set kickoff", () => {
    assert.equal(readKickoff(summary("2027-01-03T18:00Z", true)), Date.parse("2027-01-03T18:00Z"));
    assert.equal(readKickoff(summary("2027-01-03T18:00Z")), Date.parse("2027-01-03T18:00Z"));
  });

  it("says tbd for ESPN's midnight stand-in, wherever the flag is", () => {
    assert.equal(readKickoff(summary("2027-01-10T05:00Z", false)), "tbd");
    assert.equal(readKickoff({ header: { competitions: [{ date: "2027-01-10T05:00Z", timeValid: false }] } }), "tbd");
  });

  it("returns null when the answer has no usable kickoff", () => {
    for (const bad of [null, {}, { header: {} }, summary(undefined), summary("soon")]) assert.equal(readKickoff(bad), null);
  });
});

describe("fetchKickoff", () => {
  const board = { espnEventId: "401873175", espnSport: "nfl" };

  it("asks for the linked game's own summary", async () => {
    const urls: string[] = [];
    const kickoff = await fetchKickoff(board, async (url) => { urls.push(url); return summary("2027-01-03T18:00Z", true); });
    assert.equal(kickoff, Date.parse("2027-01-03T18:00Z"));
    assert.deepEqual(urls, ["https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=401873175"]);
  });

  it("returns null when ESPN fails or the board has no linked game", async () => {
    assert.equal(await fetchKickoff(board, async () => { throw new Error("offline"); }), null);
    assert.equal(await fetchKickoff({ espnSport: "nfl" }, async () => assert.fail("no request expected")), null);
  });
});
