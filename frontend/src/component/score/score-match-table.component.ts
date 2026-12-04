import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { ScoreMatchRow } from '../../service/draw/score-management-model';

/** Describes a selectable filter value in the score match table. */
interface ScoreFilterOption {
  label: string;
  value: string;
}

/** Describes a score edit emitted to the score-management page. */
export interface ScoreChange {
  row: ScoreMatchRow;
  homeScore: number;
  awayScore: number;
}

/** Displays and filters scheduled draw matches and their editable scores. */
@Component({
  selector: 'app-score-match-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckboxModule, FormsModule, InputNumberModule, MessageModule, SelectModule, TableModule],
  templateUrl: './score-match-table.component.html',
  styleUrl: './score-match-table.component.css',
})
export class ScoreMatchTableComponent {
  /** Rows loaded by the score-management page. */
  readonly rows = input<ScoreMatchRow[]>([]);
  /** Identifiers currently being saved. */
  readonly pendingIds = input<Set<string>>(new Set<string>());
  /** Locally edited scores that have not been persisted yet. */
  readonly scoreDrafts = input<ReadonlyMap<string, ScoreChange>>(new Map<string, ScoreChange>());
  /** Current page-level error message. */
  readonly errorMessage = input('');
  /** Emits a score modification for the page-local draft. */
  readonly scoreChanged = output<ScoreChange>();
  /** Emits a request to persist an unfinished score draft. */
  readonly saveRequested = output<ScoreMatchRow>();
  /** Emits a request to toggle a match's finished state. */
  readonly finishedRequested = output<ScoreMatchRow>();

  readonly selectedDayId = signal('');
  readonly selectedDivisionId = signal('');
  readonly selectedFieldId = signal('');
  readonly unfinishedOnly = signal(false);
  private readonly scoreCaretPositions = new Map<string, number | null>();

  readonly slotGroupTone = computed(() => {
    const tones = new Map<string, 'slot-group-light' | 'slot-group-white'>();
    let groupIndex = 0;
    let previousGroupKey = '';
    for (const row of this.filteredRows()) {
      const groupKey = `${row.game.dayId}:${row.game.timeslotId}`;
      if (groupKey !== previousGroupKey) {
        if (previousGroupKey) groupIndex++;
        previousGroupKey = groupKey;
      }
      tones.set(groupKey, groupIndex % 2 === 0 ? 'slot-group-light' : 'slot-group-white');
    }
    return tones;
  });

  readonly dayOptions = computed<ScoreFilterOption[]>(() =>
    this.options(
      this.rows().map((row) => ({
        value: row.game.dayId,
        label: row.dayLabel,
      })),
    ),
  );
  readonly divisionOptions = computed<ScoreFilterOption[]>(() =>
    this.options(
      this.rows().map((row) => ({
        value: row.division.id,
        label: row.division.shortName,
      })),
    ),
  );
  readonly fieldOptions = computed<ScoreFilterOption[]>(() =>
    this.options(
      this.rows().map((row) => ({
        value: row.game.fieldId,
        label: row.fieldLabel,
      })),
    ),
  );
  readonly filteredRows = computed(() => this.rows().filter((row) => this.matchesFilters(row)));

  /** Returns the displayed score, defaulting missing persisted scores to zero. */
  score(row: ScoreMatchRow, side: 'home' | 'away'): number {
    const draft = this.scoreDrafts().get(row.game.id);
    if (draft) return side === 'home' ? draft.homeScore : draft.awayScore;
    const score = row.game.score;
    if (!score) return 0;
    return side === 'home' ? score.homeTeamScore : score.awayTeamScore;
  }

  /** Returns whether the row is currently waiting for a backend response. */
  isPending(row: ScoreMatchRow): boolean {
    return this.pendingIds().has(row.game.id);
  }

  /** Returns whether the row contains scores changed since the last successful save. */
  hasUnsavedChanges(row: ScoreMatchRow): boolean {
    return this.scoreDrafts().has(row.game.id);
  }

  /** Returns the stable DOM identifier used to preserve score-input focus across refreshes. */
  scoreInputId(row: ScoreMatchRow, side: 'home' | 'away'): string {
    return `score-${row.game.id}-${side}`;
  }

  /** Selects the full score value when the user clicks a score input. */
  selectScoreInput(event: MouseEvent): void {
    const target = event.target;
    const input =
      target instanceof HTMLInputElement ? target : target instanceof HTMLElement ? target.closest('input') : null;
    if (!input) return;
    input.select();
    this.scoreCaretPositions.set(input.id, null);
  }

  /** Remembers the caret position before PrimeNG processes the next navigation key. */
  rememberScoreCaret(event: KeyboardEvent): void {
    const input = this.scoreInputFromEvent(event);
    if (!input) return;
    this.scoreCaretPositions.set(input.id, input.selectionStart === input.selectionEnd ? input.selectionStart : null);
  }

  /** Moves between score inputs at the requested keyboard boundaries. */
  navigateScoreInput(event: KeyboardEvent, row: ScoreMatchRow, side: 'home' | 'away'): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const input = this.scoreInputFromEvent(event);
    if (!input) return;

    if (event.key === 'Enter') {
      if (side === 'home') {
        this.focusScoreInput(row, 'away');
        event.preventDefault();
        return;
      }
      const rows = this.filteredRows();
      const rowIndex = rows.findIndex((item) => item.game.id === row.game.id);
      const nextRow = rows[rowIndex + 1];
      if (nextRow) {
        this.focusScoreInput(nextRow, 'home');
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const direction = event.key === 'ArrowUp' ? -1 : 1;
      const rows = this.filteredRows();
      const rowIndex = rows.findIndex((item) => item.game.id === row.game.id);
      const targetRow = rows[rowIndex + direction];
      if (targetRow) this.focusScoreInput(targetRow, side);
      event.preventDefault();
      return;
    }

    const previousCaret = this.scoreCaretPositions.get(input.id);
    const atStart =
      input.selectionStart === 0 && input.selectionEnd === 0 && (previousCaret === undefined || previousCaret === 0);
    const atEnd =
      input.selectionStart === input.selectionEnd &&
      (input.selectionEnd === input.value.length || previousCaret === input.value.length);
    if (event.key === 'ArrowLeft' && side === 'away' && atStart) {
      this.focusScoreInput(row, 'home');
      event.preventDefault();
    } else if (event.key === 'ArrowRight' && side === 'home' && atEnd) {
      this.focusScoreInput(row, 'away');
      event.preventDefault();
    }
  }

  /** Emits a changed score after enforcing the input range. */
  onScoreChanged(row: ScoreMatchRow, side: 'home' | 'away', value: number | null): void {
    if (this.isPending(row) || value === null || !Number.isInteger(value) || value < 0 || value > 99) return;
    const homeScore = side === 'home' ? value : this.score(row, 'home');
    const awayScore = side === 'away' ? value : this.score(row, 'away');
    this.scoreChanged.emit({ row, homeScore, awayScore });
  }

  /** Requests saving the current scores without finishing the match. */
  saveScores(row: ScoreMatchRow): void {
    if (!this.isPending(row) && this.hasUnsavedChanges(row)) this.saveRequested.emit(row);
  }

  /** Requests a finished-state change for the selected row. */
  toggleFinished(row: ScoreMatchRow): void {
    if (!this.isPending(row)) this.finishedRequested.emit(row);
  }

  /** Returns the alternating background class for a day/timeslot group. */
  rowTone(row: ScoreMatchRow): string {
    return this.slotGroupTone().get(`${row.game.dayId}:${row.game.timeslotId}`) ?? 'slot-group-white';
  }

  /** Returns the icon representing the current finished state. */
  finishedIcon(row: ScoreMatchRow): string {
    return row.drawGame.status === 'FINISHED' ? 'pi pi-lock' : 'pi pi-lock-open';
  }

  /** Returns whether a filter should hide its matching column. */
  hasDayFilter(): boolean {
    return Boolean(this.selectedDayId());
  }

  /** Returns whether a filter should hide its matching column. */
  hasDivisionFilter(): boolean {
    return Boolean(this.selectedDivisionId());
  }

  /** Returns whether a filter should hide its matching column. */
  hasFieldFilter(): boolean {
    return Boolean(this.selectedFieldId());
  }

  /** Returns whether a row satisfies the currently selected filters. */
  private matchesFilters(row: ScoreMatchRow): boolean {
    return (
      (!this.selectedDayId() || row.game.dayId === this.selectedDayId()) &&
      (!this.selectedDivisionId() || row.division.id === this.selectedDivisionId()) &&
      (!this.selectedFieldId() || row.game.fieldId === this.selectedFieldId()) &&
      (!this.unfinishedOnly() || row.drawGame.status !== 'FINISHED')
    );
  }

  /** Deduplicates and alphabetically orders filter options. */
  private options(values: ScoreFilterOption[]): ScoreFilterOption[] {
    return [...new Map(values.map((option) => [option.value, option])).values()].sort((left, right) =>
      left.label.localeCompare(right.label),
    );
  }

  /** Finds the native score input that received a keyboard event. */
  private scoreInputFromEvent(event: KeyboardEvent): HTMLInputElement | null {
    const target = event.target;
    return target instanceof HTMLInputElement ? target : target instanceof HTMLElement ? target.closest('input') : null;
  }

  /** Focuses and selects a score input identified by its match and side. */
  private focusScoreInput(row: ScoreMatchRow, side: 'home' | 'away'): void {
    const input = document.getElementById(this.scoreInputId(row, side));
    if (!(input instanceof HTMLInputElement) || input.disabled) return;
    input.focus({ preventScroll: true });
    input.select();
    this.scoreCaretPositions.set(input.id, null);
  }
}
