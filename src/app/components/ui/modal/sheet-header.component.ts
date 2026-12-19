import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { heroXMark } from '@ng-icons/heroicons/outline';

/**
 * The one header for every sheet and dialog, styled after Manage players: an optional mono eyebrow, a large two-tone
 * title and a close X, over a 1px divider. Project the title's words; wrap the accent word in `text-qs-accent`.
 * The eyebrow comes from data the sheet already has (a count, a game's fill); leave it out rather than write filler.
 */
@Component({
  selector: 'app-sheet-header',
  imports: [NgIconComponent],
  providers: [provideIcons({ heroXMark })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex shrink-0 items-start justify-between gap-4 border-b border-qs-line px-6 pb-5 pt-6' },
  template: `
    <div class="min-w-0">
      @if (eyebrow()) {
        <p class="qs-eyebrow max-w-full"><span class="truncate">{{ eyebrow() }}</span></p>
      }
      <h2 [id]="titleId()" class="qs-title text-3xl" [class.mt-2]="eyebrow()"><ng-content></ng-content></h2>
    </div>
    <button type="button" (click)="closed.emit()" class="qs-btn qs-btn-ghost -mr-2 w-11 shrink-0 px-0 text-qs-muted hover:text-qs-ink" aria-label="Close">
      <ng-icon name="heroXMark" class="text-xl" aria-hidden="true"></ng-icon>
    </button>
  `
})
export class SheetHeaderComponent {
  /** The X was pressed. The owner closes the sheet, the same as for Esc or a backdrop tap. */
  public readonly closed = output<void>();
  /** The small line above the title, or empty for none. */
  public readonly eyebrow = input<string>('');
  /** The heading's id, for the modal's `labelledBy`. */
  public readonly titleId = input.required<string>();
}
