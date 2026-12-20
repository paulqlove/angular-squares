import type { GameData } from './game-data';
import { hostListing } from './host-listing';

/** What a new board's single save needs: the board as saved, and who owns it. */
export interface NewBoard {
  /** The board's record. The save swaps its createdAt for the server's time; the list entry keeps this one. */
  game: GameData;
  gameId: string;
  /** A co-host's email, saved where only the owner (and that email's account) can read it. */
  managerEmail?: string;
  ownerId: string;
}

/**
 * Every path a new board writes, for one multi-path update: the board, the host's one active-board slot (so the rules
 * can hold free hosts to one board at a time), and the board's entry on the host's list. The entry used to be a second
 * write, and when that one never landed the board showed in Your games but not on the dashboard, with no way to delete it.
 */
export function newBoardWrites(board: NewBoard, serverTime: unknown): Record<string, unknown> {
  const { game, gameId, ownerId } = board;
  const email = board.managerEmail?.trim();
  return {
    [`games/${gameId}`]: { ...game, createdAt: serverTime },
    [`activeBoards/${ownerId}`]: gameId,
    [`users/${ownerId}/games/${gameId}`]: hostListing(game),
    ...(email ? { [`gameCoHosts/${ownerId}/${gameId}`]: email } : {})
  };
}
