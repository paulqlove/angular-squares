import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { SplitPercents, splitCells } from '../../../core/utils/split-edit';

/** What each quarter is worth, as four tiles in the same grid as the Custom split inputs. */
@Component({
  selector: 'app-split-readout',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="grid grid-cols-4 gap-2" aria-label="Quarter split">
      @for (cell of cells(); track cell.label) {
        <div class="flex items-baseline justify-between gap-1 rounded-inner border border-qs-line bg-qs-panel-2 px-2.5 py-2">
          <dt class="qs-label text-qs-muted">{{ cell.label }}</dt>
          <dd class="text-sm tabular-nums text-qs-ink">{{ cell.value }}</dd>
        </div>
      }
    </dl>
  `
})
export class SplitReadoutComponent {
  public readonly pct = input.required<SplitPercents>();

  protected readonly cells = computed<{ label: string; value: string }[]>(() => splitCells(this.pct()));
}
