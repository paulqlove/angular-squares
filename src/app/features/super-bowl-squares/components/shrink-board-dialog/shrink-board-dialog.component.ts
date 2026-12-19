import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { ModalComponent } from '../../../../components/ui/modal/modal.component';
import { SheetHeaderComponent } from '../../../../components/ui/modal/sheet-header.component';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { heroLockClosed } from '@ng-icons/heroicons/outline';
import { BoardSize, getBoardDimensions } from '../../../../core/services/game.service';

/** Shown when the host locks a board that is half empty or less: offers a smaller board before it locks and draws the numbers. */
@Component({
  selector: 'app-shrink-board-dialog',
  imports: [ModalComponent, NgIconComponent, SheetHeaderComponent],
  providers: [provideIcons({ heroLockClosed })],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <app-modal [open]="isOpen" labelledBy="shrink-board-title" size="xl" extraClass="flex max-h-[90vh] flex-col overflow-hidden" (dismissed)="closed.emit()">
      <app-sheet-header titleId="shrink-board-title" eyebrow="Before you lock" (closed)="closed.emit()">Only <span class="text-qs-accent">{{ squaresFilled }}</span> of {{ boardSize }} picked</app-sheet-header>

      <div class="flex-1 space-y-4 overflow-y-auto px-6 pb-6 pt-5">
        <p class="text-sm text-qs-muted">
          A smaller board fills up and every square counts for more. Players keep the same number of squares, shuffled into new spots.
        </p>

        <div class="grid gap-3" [class]="sizes.length > 1 ? 'sm:grid-cols-2' : ''" role="radiogroup" aria-label="Board size">
          @for (s of sizes; track s) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="selected === s"
              (click)="selected = s"
              class="relative flex items-center gap-4 rounded-inner border bg-qs-panel-2 p-4 text-left transition-colors duration-150 hover:border-qs-accent"
              [class]="selected === s ? 'border-qs-accent ring-2 ring-qs-accent-soft' : 'border-qs-line'"
            >
              <div class="grid w-20 shrink-0 gap-[3px]" [style.grid-template-columns]="'repeat(' + dims(s).cols + ', minmax(0, 1fr))'" aria-hidden="true">
                @for (i of cells(s); track i) {
                  <span class="aspect-square rounded-[2px]" [class]="isFilled(i, s) ? 'bg-qs-accent' : 'bg-qs-line'"></span>
                }
              </div>
              <div class="min-w-0">
                <p class="text-lg font-semibold text-qs-ink">{{ s }} squares</p>
                <p class="text-xs text-qs-muted">{{ dims(s).rows }}×{{ dims(s).cols }} · {{ percent(s) }}% full</p>
                @if (s === recommended) {
                  <span class="qs-badge qs-badge-ok mt-2 inline-flex">Best fit</span>
                }
              </div>
            </button>
          }
        </div>
      </div>

      <div class="flex flex-col-reverse gap-2 border-t border-qs-line px-6 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
        <button type="button" (click)="lockAsIs.emit()" class="qs-btn qs-btn-ghost w-full text-qs-muted sm:w-auto">
          <ng-icon name="heroLockClosed" class="text-base"></ng-icon>
          Lock and draw as is
        </button>
        <button type="button" (click)="converted.emit(selected)" class="qs-btn qs-btn-primary w-full sm:w-auto">Convert to {{ selected }}, lock and draw</button>
      </div>
    </app-modal>
  `
})
export class ShrinkBoardDialogComponent implements OnChanges {
  @Input() boardSize: BoardSize = 100;
  @Input() isOpen = false;
  /** Sizes the picks fit into, largest first. */
  @Input() sizes: BoardSize[] = [];
  @Input() squaresFilled = 0;

  @Output() closed = new EventEmitter<void>();
  @Output() converted = new EventEmitter<BoardSize>();
  @Output() lockAsIs = new EventEmitter<void>();

  /** The smallest board the picks fit into. */
  get recommended(): BoardSize {
    return this.sizes[this.sizes.length - 1];
  }

  selected: BoardSize = 50;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']?.currentValue) this.selected = this.recommended;
  }

  cells(size: BoardSize): number[] {
    return Array.from({ length: size }, (_, i) => i);
  }

  dims(size: BoardSize): { rows: number; cols: number } {
    return getBoardDimensions(size);
  }

  /** Spreads the picked cells around the preview so it does not read as a block. */
  isFilled(index: number, size: BoardSize): boolean {
    return (index * 37) % size < this.squaresFilled;
  }

  percent(size: BoardSize): number {
    return Math.round((this.squaresFilled / size) * 100);
  }
}
