import type { GameData } from './game-data';

/** A board's entry on its host's list (`users/{uid}/games/{gameId}`), which the dashboard reads. */
export interface HostListing {
  createdAt: number;
  name: string;
}

/** The rules cap a listed name at 100 characters, as they do the board's own name. */
const NAME_MAX = 100;

/** The list entry for a board, from what the board itself holds. A board missing its date is listed as new. */
export function hostListing(game: Partial<Pick<GameData, 'createdAt' | 'name'>>, now: number = Date.now()): HostListing {
  const createdAt = typeof game.createdAt === 'number' && Number.isFinite(game.createdAt) ? game.createdAt : now;
  return { createdAt, name: (game.name || 'Football Squares').slice(0, NAME_MAX) };
}

