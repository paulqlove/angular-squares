import { Injectable, inject } from '@angular/core';
import { get, increment, ref, set, update } from 'firebase/database';
import { AutoManageSettings, autoManageTimes } from '../utils/auto-manage';
import { normalizeSport } from '../utils/game-parse';
import { Kickoff } from '../utils/kickoff-time';
import { OpenBoardRow, findOpenBoardRows } from '../utils/open-boards';
import { OpenListTarget, fileBoardUpdates, isListKey, listedBoardIds, newListKey } from '../utils/open-lists';
import { AuthService } from './auth.service';
import { EspnService } from './espn.service';
import { GameDatabaseService } from './game-database.service';
import { GameRecordService } from './game-record.service';

/**
 * Host settings on a board (auto-manage, square limit, open boards) and the
 * per-board visitor counters. GameService delegates here.
 */
@Injectable({
  providedIn: 'root'
})
export class BoardSettingsService {
  /** Auto-manage is on by default for new boards. A host can switch that off in the profile menu (users/{uid}/autoManageOff). */
  public async getAutoManageDefault(uid: string): Promise<boolean> {
    if (!this.database.isBrowser || !uid) return true;
    try {
      return (await get(ref(this.database.db, `users/${uid}/autoManageOff`))).val() !== true;
    } catch {
      return true;
    }
  }

  /**
   * The other boards in this board's More list (its group, or the host's No group boards). A board
   * from before groups has no list yet and reads the host's older list. Empty on any error.
   */
  public async getOpenBoards(board: OpenListTarget): Promise<OpenBoardRow[]> {
    if (!this.database.isBrowser || !board.ownerId) return [];
    try {
      const path = board.openListId ? `openLists/${board.openListId}` : `openBoards/${board.ownerId}`;
      const snap = await get(ref(this.database.db, path));
      const ids = listedBoardIds(snap.val(), board.ownerId, board.id);
      return await findOpenBoardRows(ids, id => this.records.getGame(id), board.id, board.ownerId);
    } catch {
      return [];
    }
  }

  /** Counts one visitor's first full-board view, Start-your-own click or other-board join per board. Never throws. */
  public async recordBoardStatOnce(boardId: string, field: 'fullBoardViews' | 'fullBoardViewsWithOpenBoards' | 'startYourOwnClicks' | 'otherBoardJoins'): Promise<void> {
    if (!this.database.isBrowser) return;
    const key = `qs_stat_${field}_${boardId}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
      await update(ref(this.database.db, `boardStats/${boardId}`), { [field]: increment(1) });
    } catch {
      // storage or rules not available: a missed count is fine
    }
  }

  /**
   * The host turns auto-manage on or off. On uses the picked game's kickoff, or looks the linked game up when the
   * picker has no set time. The server runs the board 5 minutes after kickoff, from autoManageQueue. Off clears everything.
   */
  public async setAutoManage(gameId: string, settings: AutoManageSettings | null, kickoffAt?: number): Promise<void> {
    if (!this.database.isBrowser) return;
    if (this.authService.blockPreviewWrite()) throw new Error('Preview only');
    if (!settings || !settings.enabled) {
      await update(ref(this.database.db), {
        [`games/${gameId}/autoManage`]: null,
        [`games/${gameId}/autoManageResult`]: null,
        [`autoManageQueue/${gameId}`]: null
      });
      return;
    }
    const { runAt, queueAt } = autoManageTimes(await this.kickoffFor(gameId, kickoffAt), Date.now());
    await update(ref(this.database.db), {
      [`games/${gameId}/autoManage`]: { enabled: true, resize: !!settings.resize, ...(runAt ? { runAt } : {}) },
      [`games/${gameId}/autoManageResult`]: null,
      [`autoManageQueue/${gameId}`]: queueAt
    });
  }

  public async setAutoManageDefault(uid: string, on: boolean): Promise<void> {
    if (!this.database.isBrowser) return;
    await update(ref(this.database.db), { [`users/${uid}/autoManageOff`]: on ? null : true });
  }

  /**
   * The host or co-host turns "Show in my open boards" on or off. A board from before groups is
   * filed into No group on the way, and the owner's older list entry is cleared. Returns the board's list.
   */
  public async setShowInOpenBoards(board: OpenListTarget, on: boolean): Promise<string> {
    if (!this.database.isBrowser) throw new Error('Cannot save on server');
    if (this.authService.blockPreviewWrite()) throw new Error('Preview only');
    const listId = board.openListId || await this.ungroupedKey(board.ownerId);
    const updates = fileBoardUpdates(board, listId, on);
    if (this.authService.currentUser()?.uid === board.ownerId) updates[`openBoards/${board.ownerId}/${board.id}`] = null;
    await update(ref(this.database.db), updates);
    return listId;
  }

  /** The owner's No group key, made on first use. Only the owner can make it; a co-host only reads it. */
  public async ungroupedKey(ownerId: string): Promise<string> {
    const keyRef = ref(this.database.db, `groupLists/${ownerId}/ungrouped`);
    const existing = (await get(keyRef)).val();
    if (isListKey(existing)) return existing;
    const key = newListKey();
    try {
      await set(keyRef, key);
      return key;
    } catch (error) {
      // Another tab may have made it first: the rule lets it be written only once
      const again = (await get(keyRef)).val();
      if (isListKey(again)) return again;
      throw error;
    }
  }

  /** Sets or clears the most squares one name can claim on a board (Season Pass; the database rule checks the pass). */
  public async setSquareLimit(gameId: string, limit: number | null): Promise<void> {
    if (!this.database.isBrowser) return;
    if (this.authService.blockPreviewWrite()) throw new Error('Preview only');
    await update(ref(this.database.db), { [`games/${gameId}/maxSquaresPerPlayer`]: limit === null ? null : limit });
  }

  /** The kickoff the picker had, else the linked game's from ESPN (which also says when the time isn't set yet). */
  private async kickoffFor(gameId: string, kickoffAt: number | undefined): Promise<Kickoff | null> {
    if (kickoffAt !== undefined) return { date: new Date(kickoffAt).toISOString() };
    const game = await this.records.getGame(gameId);
    return game?.espnEventId ? this.espnService.getGame(game.espnEventId, normalizeSport(game.espnSport)) : null;
  }

  private readonly authService: AuthService = inject(AuthService);
  private readonly database: GameDatabaseService = inject(GameDatabaseService);
  private readonly espnService: EspnService = inject(EspnService);
  private readonly records: GameRecordService = inject(GameRecordService);
}
