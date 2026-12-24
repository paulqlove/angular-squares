import { DigitPairTable } from './digit-pair-ranks';

/**
 * How often each last-digit pair is the score at the end of a quarter, in percent of games.
 * Tallied from nflverse play-by-play: 3,252 regular season and playoff games, 2015 season through Dec 21, 2026.
 * Row = higher digit, column = lower digit. A pair's games are split evenly between its two ways round.
 */
const FIRST_QUARTER: number[][] = [
  [15.6],
  [0.3, 0.0],
  [0.2, 0.0, 0.0],
  [8.3, 0.0, 0.1, 4.2],
  [2.9, 0.0, 0.0, 0.9, 0.1],
  [0.1, 0.0, 0.0, 0.0, 0.0, 0.0],
  [1.7, 0.0, 0.0, 0.8, 0.2, 0.0, 0.1],
  [11.9, 0.1, 0.1, 5.4, 1.4, 0.0, 1.0, 7.5],
  [0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.1, 0.0],
  [0.2, 0.0, 0.0, 0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
];

const HALFTIME: number[][] = [
  [6.3],
  [1.5, 0.2],
  [0.3, 0.1, 0.0],
  [4.9, 1.0, 0.3, 3.5],
  [3.1, 0.4, 0.2, 2.1, 1.7],
  [0.2, 0.0, 0.0, 0.3, 0.1, 0.0],
  [2.3, 0.3, 0.2, 1.9, 1.1, 0.1, 1.1],
  [5.7, 1.3, 0.4, 4.2, 2.6, 0.2, 1.8, 4.3],
  [0.5, 0.1, 0.0, 0.2, 0.2, 0.0, 0.1, 0.4, 0.0],
  [1.0, 0.1, 0.0, 0.5, 0.6, 0.0, 0.4, 0.7, 0.0, 0.2]
];

const THIRD_QUARTER: number[][] = [
  [4.4],
  [1.3, 0.6],
  [0.6, 0.2, 0.0],
  [3.7, 1.0, 0.4, 2.9],
  [2.7, 1.1, 0.4, 1.7, 1.8],
  [0.5, 0.2, 0.0, 0.3, 0.3, 0.1],
  [2.1, 0.7, 0.3, 1.5, 1.4, 0.2, 1.0],
  [4.2, 1.4, 0.5, 3.0, 2.8, 0.4, 1.6, 3.5],
  [0.7, 0.3, 0.1, 0.7, 0.6, 0.2, 0.4, 0.8, 0.1],
  [1.0, 0.5, 0.1, 0.8, 0.5, 0.1, 0.5, 1.0, 0.1, 0.2]
];

export const FIRST_QUARTER_HIT_RATES: DigitPairTable = bothWaysRound(FIRST_QUARTER);
export const HALFTIME_HIT_RATES: DigitPairTable = bothWaysRound(HALFTIME);
export const THIRD_QUARTER_HIT_RATES: DigitPairTable = bothWaysRound(THIRD_QUARTER);

/** The full "side,top" table. The higher digit comes first, so a pair is named "7 and 0". */
function bothWaysRound(rates: number[][]): DigitPairTable {
  const table: DigitPairTable = {};
  rates.forEach((row, high) => row.forEach((share, low) => {
    table[`${high},${low}`] = share;
    table[`${low},${high}`] = share;
  }));
  return table;
}
