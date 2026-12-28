import { easternDate, kickoffMs, timeTbdField } from './kickoff-time';

describe('timeTbdField', () => {
  it('reads the flag wherever each ESPN feed puts it', () => {
    // The game summary flags the event; the scoreboard and team schedule flag the competition.
    expect(timeTbdField({ timeValid: false }, undefined)).toEqual({ timeTbd: true });
    expect(timeTbdField({}, { timeValid: false })).toEqual({ timeTbd: true });
  });

  it('adds nothing when ESPN says the time is set, or says nothing', () => {
    expect(timeTbdField({ timeValid: true }, { timeValid: true })).toEqual({});
    expect(timeTbdField({}, {})).toEqual({});
    expect(timeTbdField(undefined, undefined)).toEqual({});
  });
});

describe('easternDate', () => {
  it('reads the stand-in time as its US Eastern day, in winter and summer time', () => {
    expect(easternDate('2027-01-10T05:00Z').getTime()).toBe(new Date(2027, 0, 10).getTime());
    expect(easternDate('2026-09-13T04:00Z').getTime()).toBe(new Date(2026, 8, 13).getTime());
  });
});

describe('kickoffMs', () => {
  it('gives a set kickoff in ms', () => {
    expect(kickoffMs({ date: '2027-01-03T18:00Z' })).toBe(Date.parse('2027-01-03T18:00Z'));
  });

  it('gives nothing for the midnight stand-in, a missing game or a bad date', () => {
    expect(kickoffMs({ date: '2027-01-10T05:00Z', timeTbd: true })).toBeUndefined();
    expect(kickoffMs(undefined)).toBeUndefined();
    expect(kickoffMs(null)).toBeUndefined();
    expect(kickoffMs({ date: '' })).toBeUndefined();
  });
});
