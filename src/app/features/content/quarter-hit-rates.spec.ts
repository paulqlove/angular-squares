import { bottomDigitPairs, topDigitPairs } from './digit-pair-ranks';
import { FIRST_QUARTER_HIT_RATES, HALFTIME_HIT_RATES, THIRD_QUARTER_HIT_RATES } from './quarter-hit-rates';

describe('quarter hit rates', () => {
  const tables = { FIRST_QUARTER_HIT_RATES, HALFTIME_HIT_RATES, THIRD_QUARTER_HIT_RATES };

  for (const [name, table] of Object.entries(tables)) {
    it(`${name} covers all 100 squares and adds up to 100 percent, give or take rounding`, () => {
      const shares = Object.values(table);
      expect(shares.length).toBe(100);
      expect(Math.abs(shares.reduce((sum, share) => sum + share, 0) - 100)).toBeLessThan(1);
    });

    it(`${name} reads the same both ways round`, () => {
      for (const [key, share] of Object.entries(table)) {
        expect(table[key.split(',').reverse().join(',')]).toBe(share);
      }
    });
  }

  it('puts 0 and 0 first in the first quarter, then 7 and 0', () => {
    expect(topDigitPairs(FIRST_QUARTER_HIT_RATES, 2)).toEqual([
      { away: 0, home: 0, share: 15.6 },
      { away: 7, home: 0, share: 11.9 }
    ]);
  });

  it('never saw 5 and 5 at halftime', () => {
    expect(bottomDigitPairs(HALFTIME_HIT_RATES, 55).find(pair => pair.away === 5 && pair.home === 5)?.share).toBe(0);
  });
});
