import { longDate, pageModified } from './page-dates';

describe('pageModified', () => {
  const dates = { '/how-to-play': '2026-11-13', '/team/*': '2026-11-18' };

  it('returns the date set for the page', () => {
    expect(pageModified('/how-to-play', dates)).toBe('2026-11-13');
  });

  it('uses the shared date for every team page', () => {
    expect(pageModified('/team/dallas-cowboys', dates)).toBe('2026-11-18');
  });

  it('returns nothing for a page with no date', () => {
    expect(pageModified('/dashboard', dates)).toBeUndefined();
  });

  it('reads scripts/page-dates.json by default', () => {
    expect(pageModified('/super-bowl-party-games')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('longDate', () => {
  it('spells the date out without shifting the day', () => {
    expect(longDate('2026-12-04')).toBe('December 4, 2026');
    expect(longDate('2027-01-01')).toBe('January 1, 2027');
  });
});
