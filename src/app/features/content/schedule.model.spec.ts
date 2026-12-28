import { formatKickoff } from './schedule.model';

describe('formatKickoff', () => {
  it('shows a set kickoff in Eastern time', () => {
    expect(formatKickoff({ date: '2027-01-03T18:00Z' })).toBe('Sun, Jan 3, 1:00 PM ET');
  });

  it('says Time TBD in place of the midnight stand-in', () => {
    // Cowboys at Commanders, as ESPN sent it on Dec 28 2026 with timeValid false.
    expect(formatKickoff({ date: '2027-01-10T05:00Z', timeTbd: true })).toBe('Sun, Jan 10, Time TBD');
  });

  it('keeps a real midnight kickoff', () => {
    expect(formatKickoff({ date: '2027-01-10T05:00Z' })).toBe('Sun, Jan 10, 12:00 AM ET');
  });
});
