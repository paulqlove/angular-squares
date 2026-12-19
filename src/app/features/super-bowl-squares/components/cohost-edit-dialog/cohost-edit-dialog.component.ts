import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';

import { GroupPickerComponent } from '../../../../components/ui/group-picker/group-picker.component';
import { ModalComponent } from '../../../../components/ui/modal/modal.component';
import { SheetHeaderComponent } from '../../../../components/ui/modal/sheet-header.component';
import { ToggleComponent } from '../../../../components/ui/toggle/toggle.component';
import { GROUPED_SHOWN_HINT, GroupChoice, inGroup } from '../../../../core/utils/game-groups';
import { GamePageGroupsService } from '../../services/game-page-groups.service';
import { GameStateService } from '../../services/game-state.service';

/**
 * A co-host's Edit game (Creative's g4): Show in my open boards and the owner's groups to file the game in.
 * Nothing else: the rest of Edit game stays the owner's. Opens from the co-host's Edit button once the owner has a group.
 */
@Component({
  selector: 'app-cohost-edit-dialog',
  imports: [GroupPickerComponent, ModalComponent, SheetHeaderComponent, ToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal [open]="groups.coHostEditOpen()" labelledBy="cohost-edit-title" phone="sheet" extraClass="flex flex-col text-qs-ink" (dismissed)="close()">
      <app-sheet-header titleId="cohost-edit-title" [eyebrow]="picked" (closed)="close()">Edit <span class="text-qs-accent">game</span></app-sheet-header>
      <div class="flex flex-col gap-6 px-6 py-5">
        @if (groups.coHostCanShow()) {
          <div class="flex min-h-11 items-start justify-between gap-4">
            <div class="min-w-0">
              <p class="qs-label text-qs-ink">Show in my open boards</p>
              <p class="mt-1.5 text-xs text-qs-muted">{{ grouped() ? groupedHint : 'Players on your other games can see and join this one.' }}</p>
            </div>
            <app-toggle [checked]="shown()" [disabled]="grouped()" (onChange)="shown.set($event)"></app-toggle>
          </div>
        }
        <app-group-picker [groups]="groups.groups()" [value]="choice()?.groupId ?? null" (changed)="pickGroup($event)"></app-group-picker>
      </div>
      <div class="flex gap-2 border-t border-qs-line px-6 pb-5 pt-3">
        <button type="button" class="qs-btn qs-btn-secondary w-28 shrink-0" (click)="close()">Cancel</button>
        <button type="button" class="qs-btn qs-btn-ink min-w-0 flex-1" [disabled]="groups.saving()" (click)="save()">
          {{ groups.saving() ? 'Saving...' : 'Save changes' }}
        </button>
      </div>
    </app-modal>
  `
})
export class CoHostEditDialogComponent {
  constructor() {
    // Each open starts from the board as it is now
    effect(() => {
      if (!this.groups.coHostEditOpen()) return;
      untracked(() => {
        this.choice.set(this.groups.choice());
        // A game filed in a group before the switch was locked on shows (and saves) as on
        this.shown.set(this.state.showInOpenBoards || inGroup(this.choice()));
      });
    });
  }

  protected readonly choice = signal<GroupChoice | undefined>(undefined);
  /** The picker is on a group, so Show in my open boards is locked on. */
  protected readonly grouped = computed<boolean>(() => inGroup(this.choice()));
  protected readonly groupedHint = GROUPED_SHOWN_HINT;
  protected readonly groups: GamePageGroupsService = inject(GamePageGroupsService);
  protected readonly shown = signal<boolean>(false);
  private readonly state: GameStateService = inject(GameStateService);

  /** The eyebrow: how full the board is, as in the owner's Edit game. A getter: boardSize is a plain field, not a signal. */
  protected get picked(): string {
    return `${this.state.squaresPicked()} of ${this.state.boardSize} picked`;
  }

  protected close(): void {
    this.groups.coHostEditOpen.set(false);
  }

  protected pickGroup(choice: GroupChoice): void {
    if (inGroup(choice)) this.shown.set(true);
    this.choice.set(choice);
  }

  protected save(): void {
    void this.groups.saveCoHostEdit(this.shown(), this.choice());
  }
}
