import type { GameData } from './game-data';
import { newBoardWrites } from './new-board-writes';

const game = { id: 'ABC234', name: 'Office Pool', ownerId: 'host1', createdAt: 1700 } as GameData;
const SERVER_TIME = { '.sv': 'timestamp' };

describe('newBoardWrites', () => {
  it('saves the board and its dashboard entry in the same write', () => {
    const writes = newBoardWrites({ game, gameId: 'ABC234', ownerId: 'host1' }, SERVER_TIME);
    expect(writes['users/host1/games/ABC234']).toEqual({ createdAt: 1700, name: 'Office Pool' });
    expect(writes['games/ABC234']).toEqual({ ...game, createdAt: SERVER_TIME });
    expect(writes['activeBoards/host1']).toBe('ABC234');
  });

  it('saves a co-host email only when one was given', () => {
    expect(Object.keys(newBoardWrites({ game, gameId: 'ABC234', ownerId: 'host1', managerEmail: '  ' }, SERVER_TIME))).not.toContain('gameCoHosts/host1/ABC234');
    expect(newBoardWrites({ game, gameId: 'ABC234', ownerId: 'host1', managerEmail: ' dana@example.com ' }, SERVER_TIME)['gameCoHosts/host1/ABC234']).toBe('dana@example.com');
  });
});
