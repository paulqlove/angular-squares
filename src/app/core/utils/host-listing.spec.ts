import { hostListing } from './host-listing';

describe('hostListing', () => {
  it('lists the board under its own name and date', () => {
    expect(hostListing({ createdAt: 1700, name: 'TEN @ DAL Football Squares' }, 9999)).toEqual({ createdAt: 1700, name: 'TEN @ DAL Football Squares' });
  });

  it('lists a board with no name as Football Squares', () => {
    expect(hostListing({ createdAt: 1700, name: '' }, 9999).name).toBe('Football Squares');
  });

  it('lists a board with no readable date as made now', () => {
    expect(hostListing({ name: 'Pool' }, 9999).createdAt).toBe(9999);
    expect(hostListing({ createdAt: Number.NaN, name: 'Pool' }, 9999).createdAt).toBe(9999);
  });

  it('keeps the name within the 100 characters the rules allow', () => {
    expect(hostListing({ createdAt: 1, name: 'x'.repeat(140) }).name).toHaveLength(100);
  });
});
