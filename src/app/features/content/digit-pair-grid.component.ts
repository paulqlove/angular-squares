import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { heroArrowDown, heroArrowRight } from '@ng-icons/heroicons/outline';
import { DigitPairTable } from './digit-pair-ranks';

/** One 10 by 10 hit-rate table laid out like a board: side digits down, top digits across, the side column frozen on phones. */
@Component({
  selector: 'app-digit-pair-grid',
  imports: [NgIconComponent],
  providers: [provideIcons({ heroArrowDown, heroArrowRight })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block overflow-x-auto', tabindex: '0', role: 'region', '[attr.aria-label]': 'caption() + " Scroll sideways if needed."' },
  template: `
    <table class="w-full border-collapse text-center font-mono text-sm">
      <caption class="sr-only">{{ caption() }}</caption>
      <thead>
        <tr>
          <th scope="col" class="sticky left-0 z-20 whitespace-nowrap bg-qs-panel-2 p-2 text-left qs-label text-qs-muted">
            <span class="flex items-center justify-end gap-1">Top<ng-icon name="heroArrowRight" class="shrink-0 text-sm" aria-hidden="true"></ng-icon></span>
            <span class="mt-1 flex items-center gap-1"><ng-icon name="heroArrowDown" class="shrink-0 text-sm" aria-hidden="true"></ng-icon>Side</span>
          </th>
          @for (digit of digits; track digit) {
            <th scope="col" class="bg-qs-tile p-2 text-xs font-medium text-qs-tile-ink">{{ digit }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (side of digits; track side) {
          <tr>
            <th scope="row" class="sticky left-0 z-10 bg-qs-tile p-2 text-xs font-medium text-qs-tile-ink">{{ side }}</th>
            @for (top of digits; track top) {
              <td [class]="cellClass(share(side, top))" class="border border-qs-line p-2 font-medium">
                {{ share(side, top).toFixed(1) }}
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `
})
export class DigitPairGridComponent {
  public readonly caption = input.required<string>();
  public readonly table = input.required<DigitPairTable>();
  protected readonly digits: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  protected cellClass(share: number): string {
    if (share >= 3) return 'qs-heat-5';
    if (share >= 2) return 'qs-heat-4';
    if (share >= 1.5) return 'qs-heat-3';
    if (share >= 1) return 'qs-heat-2';
    if (share >= 0.5) return 'qs-heat-1';
    return 'qs-heat-0';
  }

  protected share(side: number, top: number): number {
    return this.table()[`${side},${top}`] ?? 0;
  }
}
