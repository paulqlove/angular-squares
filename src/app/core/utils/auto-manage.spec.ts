import { autoManageTimes, autoRunLabel, readAutoManage, readAutoManageResult } from './auto-manage';

describe('auto-manage readers', () => {
  it('reads settings only when enabled', () => {
    expect(readAutoManage({ enabled: true, resize: true })).toEqual({ enabled: true, resize: true });
    expect(readAutoManage({ enabled: true })).toEqual({ enabled: true, resize: false });
    expect(readAutoManage({ enabled: false })).toBeUndefined();
    expect(readAutoManage(null)).toBeUndefined();
  });

  it('reads a result and drops junk', () => {
    expect(readAutoManageResult({ state: 'done', at: 5, note: 'ok', resizedFrom: 100, resizedTo: 50 }))
      .toEqual({ state: 'done', at: 5, note: 'ok', resizedFrom: 100, resizedTo: 50 });
    expect(readAutoManageResult({ state: 'nope', at: 5, note: 'x' })).toBeUndefined();
    expect(readAutoManageResult({ state: 'done', at: 'x', note: 'x' })).toBeUndefined();
  });

  it('labels the run time five minutes after kickoff and is empty without one', () => {
    const date = new Date(2026, 10, 8, 19, 20).toISOString();
    expect(autoRunLabel({ date })).toContain('7:25');
    expect(autoRunLabel({ date: '' })).toBe('');
    expect(autoRunLabel(undefined)).toBe('');
    expect(autoRunLabel(null)).toBe('');
  });

  it('says Time TBD, on the listed day, until the kickoff is set', () => {
    // Midnight ET on Jan 10 is still Jan 9 in Central time.
    expect(autoRunLabel({ date: '2027-01-10T05:00Z', timeTbd: true })).toMatch(/10 · Time TBD$/);
  });
});

describe('autoManageTimes', () => {
  const now = Date.parse('2027-01-02T12:00Z');

  it('saves kickoff plus five minutes on the board and in the queue', () => {
    const runAt = Date.parse('2027-01-03T18:05Z');
    expect(autoManageTimes({ date: '2027-01-03T18:00Z' }, now)).toEqual({ runAt, queueAt: runAt });
  });

  it('saves no lock time until the kickoff is set, only when to look again', () => {
    expect(autoManageTimes({ date: '2027-01-10T05:00Z', timeTbd: true }, now)).toEqual({ queueAt: Date.parse('2027-01-10T05:05Z') });
  });

  it('refuses a game with no date, or one that is already over', () => {
    expect(() => autoManageTimes(null, now)).toThrow('No kickoff time for this game');
    expect(() => autoManageTimes({ date: '' }, now)).toThrow('No kickoff time for this game');
    expect(() => autoManageTimes({ date: '2027-01-02T07:00Z' }, now)).toThrow('This game is already over');
  });

  it('still takes a game with no time on its own day', () => {
    expect(autoManageTimes({ date: '2027-01-02T05:00Z', timeTbd: true }, now)).toEqual({ queueAt: Date.parse('2027-01-02T05:05Z') });
  });
});
