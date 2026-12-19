import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { isGameCode, normalizeCodeInput } from '../../../core/utils/game-code';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { heroChevronDown, heroChevronRight, heroHashtag, heroLockClosed, heroPlus, heroSquares2x2 } from '@ng-icons/heroicons/outline';
import { AuthService } from '../../../core/services/auth.service';
import { GameService } from '../../../core/services/game.service';
import { miniCellClass, miniGridCells, miniGridClass } from '../../../core/utils/mini-grid';
import { YourGameRow, forgetRecentVisit, pickYourGameIds, readRecentVisits, toYourGameRow } from '../../../core/utils/recent-games';
import { PHONE_QUERY } from '../../../shared/media-queries';
import { ModalComponent } from '../modal/modal.component';
import { SheetHeaderComponent } from '../modal/sheet-header.component';

/** What opened Your games: its own header button, or another control on the page. */
export type YourGamesOpener = 'trigger' | 'external';

/** How many games the menu lists. */
const SHOWN = 5;
/** Extra ids read in case some of the newest were deleted since. */
const SPARE = 3;
/** How long the popover takes to retract, plus a little; the phone sheet's exit fits inside it too. */
const CLOSE_MS = 220;

/**
 * Your Games, in the game page header: the five most recent games for hosts, players and guests alike, the one on screen
 * marked, then Join with a code and My dashboard. Its header button opens a popover on desktop and a bottom sheet on phones.
 * Another control on the page can open it with `toggle('external')`, as the game page's host bar does in place of the
 * header button: a centred dialog on desktop and the same bottom sheet on phones.
 */
@Component({
  selector: 'app-your-games-menu',
  imports: [ModalComponent, NgIconComponent, NgTemplateOutlet, RouterLink, SheetHeaderComponent],
  providers: [provideIcons({ heroChevronDown, heroChevronRight, heroHashtag, heroLockClosed, heroPlus, heroSquares2x2 })],
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    /* The header sets a light focus ring for its navy bar; the menu is a light panel. */
    .yg-panel :where(a, button, input):focus-visible { outline: 2px solid var(--qs-ink); outline-offset: -2px; }
    .qs-mini { background: var(--qs-line); }
    .qs-mini-open { background: color-mix(in srgb, var(--qs-accent) 38%, var(--qs-panel)); }
    .qs-mini-claimed, .qs-mini-taken { background: color-mix(in srgb, var(--qs-line-strong) 40%, var(--qs-panel)); }
    .qs-mini-blank { background: var(--qs-panel); }
  `],
  template: `
    <div class="relative">
      @if (showTrigger()) {
        <button
          #trigger
          type="button"
          (click)="toggle()"
          [attr.aria-expanded]="open()"
          aria-haspopup="true"
          aria-controls="your-games-menu"
          class="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-btn p-2.5 text-qs-tile-muted transition-colors hover:bg-white/10 hover:text-qs-tile-ink sm:px-3"
          [class.text-qs-tile-ink]="open()"
          aria-label="Your games"
        >
          <ng-icon name="heroSquares2x2" class="text-xl"></ng-icon>
          <span class="qs-label hidden sm:inline">Your games</span>
          <!-- The wrapper hides the arrow on phones: ng-icon's own display: inline-block beats a hidden class on the icon. -->
          <span class="hidden sm:inline-flex" aria-hidden="true">
            <ng-icon name="heroChevronDown" class="yg-chevron text-sm" [class.rotate-180]="open()"></ng-icon>
          </span>
        </button>
      }

      @if ((open() || closing()) && !dialog()) {
        <div
          id="your-games-menu"
          class="yg-panel yg-pop absolute right-0 top-full z-50 mt-2 w-[360px] max-w-[calc(100vw-2rem)] rounded-[12px] border border-qs-line bg-qs-panel p-1.5 text-qs-ink shadow-pop"
          [class.yg-closing]="!open()"
          [style.--yg-origin]="originX() + 'px'"
        >
          <ng-container *ngTemplateOutlet="body"></ng-container>
        </div>
      }

      <app-modal [open]="open() && dialog()" labelledBy="your-games-title" phone="sheet" [motion]="phone() ? 'slide' : 'pop'" extraClass="yg-panel text-qs-ink" (dismissed)="close()">
        @if (phone()) {
          <span class="mx-auto mb-2 mt-2.5 block h-1 w-10 rounded bg-qs-line-strong" aria-hidden="true"></span>
        }
        <app-sheet-header titleId="your-games-title" [eyebrow]="rows().length ? countLabel() : ''" (closed)="close()">Your <span class="text-qs-accent">games</span></app-sheet-header>
        <div class="px-3 pb-4 pt-2" style="--yg-start: 80ms">
          <ng-container *ngTemplateOutlet="body"></ng-container>
        </div>
      </app-modal>
    </div>

    <ng-template #body>
      @if (!dialog()) {
        <div class="flex items-baseline justify-between px-3 py-2.5">
          <h2 class="qs-label">Your games</h2>
          @if (rows().length) {
            <span class="qs-label text-qs-muted">{{ countLabel() }}</span>
          }
        </div>
      }

      <div class="flex flex-col">
        @if (!loaded()) {
          @for (i of [0, 1, 2]; track i) {
            <div [style.--i]="i" class="yg-row flex min-h-14 items-center gap-3 px-3 py-2" aria-hidden="true">
              <span class="h-[30px] w-[30px] animate-pulse rounded-[3px] bg-qs-panel-2"></span>
              <span class="flex flex-1 flex-col gap-1.5">
                <span class="h-3.5 w-2/3 animate-pulse rounded bg-qs-panel-2"></span>
                <span class="h-3 w-1/3 animate-pulse rounded bg-qs-panel-2"></span>
              </span>
            </div>
          }
        } @else if (failed() && !rows().length) {
          <p class="yg-row px-3 py-3 text-sm text-qs-muted">Couldn't load your games. Try again in a moment.</p>
        }
        @for (row of rows(); track row.id) {
          <a
            [routerLink]="['/game', row.id]"
            [state]="{ boardSize: row.boardSize }"
            (click)="close()"
            [attr.aria-current]="row.id === currentGameId() ? 'page' : null"
            [attr.data-autofocus]="$first ? '' : null"
            [attr.aria-label]="'Open ' + row.name"
            [style.--i]="$index"
            class="yg-row relative grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-btn px-3 py-2 transition-colors hover:bg-qs-panel-2"
            [class.bg-qs-panel-2]="row.id === currentGameId()"
          >
            @if (row.id === currentGameId()) {
              <span class="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-[3px] bg-qs-ink" aria-hidden="true"></span>
            }
            <span [class]="'qs-mini grid w-[30px] shrink-0 gap-px rounded-[2px] p-px ' + gridClass(row)" aria-hidden="true">
              @for (i of cells(row); track i) {
                <span class="aspect-square" [class]="cellClass(row, i)"></span>
              }
            </span>
            <span class="flex min-w-0 flex-col">
              <span class="flex min-w-0 items-center gap-1.5">
                <span translate="no" class="truncate text-[15px] font-semibold tracking-[-0.015em]">{{ row.name }}</span>
                @if (row.host) {
                  <span class="shrink-0 rounded-[4px] border border-qs-line-strong px-1.5 py-[3px] font-mono text-[11.5px] font-medium uppercase leading-none tracking-[0.08em] text-qs-muted">Host</span>
                }
                @if (row.id === currentGameId()) {
                  <span class="shrink-0 rounded-[4px] border border-qs-ink px-1.5 py-[3px] font-mono text-[11.5px] font-medium uppercase leading-none tracking-[0.08em] text-qs-ink">Viewing</span>
                }
              </span>
              <span translate="no" class="truncate text-[13px] text-qs-muted">{{ row.matchup }}</span>
            </span>
            <span class="flex flex-col items-end gap-[3px] whitespace-nowrap text-right">
              @switch (row.state) {
                @case ('locked') {
                  <span class="inline-flex items-center gap-1 text-[13px] text-qs-muted"><ng-icon name="heroLockClosed" class="text-[13px]"></ng-icon>Locked</span>
                }
                @case ('ready') {
                  <span class="text-[13px] text-qs-muted">Ready to lock</span>
                  <span class="font-mono text-xs uppercase tracking-[0.06em] text-qs-muted">Full</span>
                }
                @default {
                  <span class="text-[13px] text-qs-muted">Filling</span>
                  <span class="font-mono text-xs font-medium uppercase tracking-[0.06em] text-qs-accent">{{ row.openCount }} open</span>
                }
              }
            </span>
          </a>
        }
      </div>

      <div class="yg-row mt-1.5 flex flex-col border-t border-qs-line pt-1.5" [style.--i]="footerIndex()">
        @if (joining()) {
          <form class="flex items-center gap-2 px-1.5 py-1" (submit)="$event.preventDefault(); join()">
            <label for="your-games-code" class="sr-only">Game code</label>
            <input
              id="your-games-code"
              type="text"
              [value]="code()"
              (input)="setCode($any($event.target))"
              placeholder="ABC123"
              autocapitalize="characters"
              autocomplete="off"
              spellcheck="false"
              [attr.aria-invalid]="notFound() ? 'true' : null"
              [attr.aria-describedby]="notFound() ? 'your-games-code-error' : null"
              class="min-h-11 min-w-0 flex-1 rounded-btn border border-qs-line-strong bg-qs-panel-2 px-3 text-center font-mono text-base uppercase tracking-[0.2em] text-qs-ink"
            />
            <button type="submit" class="qs-btn qs-btn-primary" [disabled]="!codeValid()">Join</button>
          </form>
          @if (notFound()) {
            <p id="your-games-code-error" class="qs-error-in px-3 pb-1.5 text-sm text-qs-bad" role="alert">Game not found</p>
          }
        } @else {
          <button type="button" (click)="startJoin()" class="flex min-h-11 items-center gap-3 rounded-btn px-3 text-left text-sm transition-colors hover:bg-qs-panel-2">
            <ng-icon name="heroHashtag" class="shrink-0 text-lg text-qs-muted"></ng-icon>
            <span>Join with a code</span>
          </button>
        }
        @if (loaded() && rows().length <= 1) {
          <a [routerLink]="createLink()" [queryParams]="createQuery()" (click)="close()" class="flex min-h-11 items-center gap-3 rounded-btn px-3 text-sm transition-colors hover:bg-qs-panel-2">
            <ng-icon name="heroPlus" class="shrink-0 text-lg text-qs-muted"></ng-icon>
            <span>Create a game</span>
          </a>
        }
        <a routerLink="/dashboard" (click)="close(); dashboardClick.emit(openedBy)" class="flex min-h-11 items-center gap-3 rounded-btn px-3 text-sm transition-colors hover:bg-qs-panel-2">
          <ng-icon name="heroSquares2x2" class="shrink-0 text-lg text-qs-muted"></ng-icon>
          <span>My dashboard</span>
          <ng-icon name="heroChevronRight" class="ml-auto shrink-0 text-base text-qs-muted"></ng-icon>
        </a>
      </div>
    </ng-template>
  `
})
export class YourGamesMenuComponent {
  /** The game on screen, listed first and marked Viewing. */
  currentGameId = input.required<string>();
  /** False hides the header button at every size, where another control opens the menu instead (the game page's host bar). */
  showTrigger = input(true);
  /** My dashboard was tapped, with what opened the menu: its own button, or another control on the page. */
  dashboardClick = output<YourGamesOpener>();

  /** Closes the menu. Focus goes back to the button unless the close came from a click somewhere else on the page. */
  close(returnFocus = true): void {
    if (!this.open()) return;
    this.open.set(false);
    clearTimeout(this.closeTimer);
    // The popover stays on screen while it retracts; the dialog and the phone sheet run their own exit
    this.closing.set(!this.dialog());
    this.closeTimer = setTimeout(() => {
      this.closing.set(false);
      this.joining.set(false);
      this.code.set('');
      this.notFound.set(false);
    }, CLOSE_MS);
    // The dialog hands focus back to whatever opened it
    if (returnFocus && !this.dialog()) this.trigger()?.nativeElement.focus({ preventScroll: true });
  }

  /**
   * Closes the popover on a click anywhere else. The dialog and the phone sheet close from their own backdrop.
   * Reads the click's path, not its target: Join with a code swaps its button for the code field before this runs,
   * so the target is no longer inside the menu.
   */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.open() && !this.dialog() && !event.composedPath().includes(this.host.nativeElement)) this.close(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open() && !this.dialog()) this.close();
  }

  toggle(openedBy: YourGamesOpener = 'trigger'): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.openedBy = openedBy;
    // Reopened mid-close: the panel turns back from where it is, and the reset that waited for the exit is dropped
    clearTimeout(this.closeTimer);
    this.closing.set(false);
    this.phone.set(typeof window !== 'undefined' && !!window.matchMedia?.(PHONE_QUERY).matches);
    this.dialog.set(this.phone() || openedBy === 'external');
    this.originX.set((this.trigger()?.nativeElement.offsetWidth ?? 120) / 2);
    this.open.set(true);
    setTimeout(() => this.focusFirst());
    void this.load();
  }

  /** True while the popover retracts after closing. */
  protected closing = signal(false);
  protected code = signal('');
  protected codeValid = computed(() => isGameCode(this.code()));
  protected countLabel = computed(() => (this.rows().length === 1 ? '1 game' : `${this.rows().length} recent`));
  /** Guests can't host, so their Create goes to the public set-up page, which asks them to sign in when they finish. */
  protected createLink = computed(() => (this.auth.canCreateGame() ? '/dashboard' : '/create'));
  protected createQuery = computed(() => (this.auth.canCreateGame() ? { create: 'true' } : {}));
  /** Set when the menu opens: the dialog (a bottom sheet on phones) rather than the header popover. */
  protected dialog = signal(false);
  protected failed = signal(false);
  /** The footer falls in after the rows above it. */
  protected footerIndex = computed(() => (this.loaded() ? this.rows().length : 3));
  protected joining = signal(false);
  protected loaded = signal(false);
  /** Set when Join finds no game with the typed code. Cleared as soon as they edit the code. */
  protected notFound = signal(false);
  protected open = signal(false);
  /** Half the button's width, so the popover grows from under the button's middle. */
  protected originX = signal(60);
  /** Set when the menu opens: phones get the bottom sheet. */
  protected phone = signal(false);
  protected rows = signal<YourGameRow[]>([]);

  protected cellClass(row: YourGameRow, index: number): string {
    return miniCellClass(index, row.squaresFilled, row.state !== 'filling');
  }

  protected cells(row: YourGameRow): number[] {
    return miniGridCells(row.boardSize);
  }

  protected gridClass(row: YourGameRow): string {
    return miniGridClass(row.boardSize);
  }

  /** Opens the game, or says "Game not found" under the field and keeps the code there when no game has it. */
  protected async join(): Promise<void> {
    if (!this.codeValid() || this.checking) return;
    const code = this.code();
    this.checking = true;
    // A failed check (offline) still goes to the game page, as before
    const found = await this.gameService.gameExists(code).catch(() => true);
    this.checking = false;
    if (code !== this.code()) return;
    if (!found) {
      this.notFound.set(true);
      return;
    }
    this.close();
    void this.router.navigate(['/game', code]);
  }

  /** Keeps the field to letters and digits, upper-cased. No maxlength on the field: it would cut a pasted "ABC-123" to "ABC-12" before the dash is dropped. */
  protected setCode(input: HTMLInputElement): void {
    this.code.set(normalizeCodeInput(input));
    this.notFound.set(false);
  }

  protected startJoin(): void {
    this.joining.set(true);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('#your-games-code')?.focus());
  }

  private auth = inject(AuthService);
  /** True while Join checks the code, so a double tap doesn't check twice. */
  private checking = false;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;
  private gameService = inject(GameService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Bumped on each open, so an older load that finishes late doesn't overwrite a newer one. */
  private loadId = 0;
  private openedBy: YourGamesOpener = 'trigger';
  private router = inject(Router);
  private trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  /**
   * Moves focus to the first game. Runs on open and again once the games load, but not after someone has moved on
   * from the first control themselves.
   */
  private focusFirst(): void {
    if (!this.open() || typeof document === 'undefined') return;
    const panel = this.host.nativeElement.querySelector<HTMLElement>('.yg-panel');
    if (!panel) return;
    const controls = [...panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input')];
    const active = document.activeElement;
    if (active && panel.contains(active) && active !== controls[0]) return;
    const target = panel.querySelector<HTMLElement>('a[aria-label^="Open "]') ?? controls[0];
    target?.focus({ preventScroll: true });
  }

  /** Reads the account's own games and this device's visits, then only the few games the menu shows. */
  private async load(): Promise<void> {
    const id = ++this.loadId;
    const user = this.auth.currentUser();
    const uid = user?.uid ?? null;
    let failed = false;
    const index = user && !user.isGuest
      ? await this.gameService.getYourGameIndex(user.uid).catch(() => ((failed = true), []))
      : [];
    const ids = pickYourGameIds(readRecentVisits(), index, this.currentGameId(), SHOWN + SPARE);
    const games = await Promise.all(ids.map(gameId => this.gameService.getGame(gameId).catch(() => ((failed = true), undefined))));
    if (id !== this.loadId) return;
    const rows: YourGameRow[] = [];
    games.forEach((game, i) => {
      if (game) rows.push(toYourGameRow({ ...game, id: ids[i] }, uid));
      else if (game === null) forgetRecentVisit(ids[i]);
    });
    this.rows.set(rows.slice(0, SHOWN));
    this.failed.set(failed);
    this.loaded.set(true);
    setTimeout(() => this.focusFirst());
  }
}
