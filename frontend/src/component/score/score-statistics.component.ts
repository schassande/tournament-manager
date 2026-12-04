import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TableModule } from 'primeng/table';
import { ScoreDayRow, ScoreStepRow } from '../../service/draw/score-management-model';

/** Describes a competition day column in the score summary table. */
export interface ScoreDayColumn {
  id: string;
  label: string;
}

/** Displays division progress by day and by draw step in one summary table. */
@Component({
  selector: 'app-score-statistics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TableModule],
  templateUrl: './score-statistics.component.html',
  styleUrl: './score-statistics.component.css',
})
export class ScoreStatisticsComponent {
  /** Division progress rows grouped by competition day. */
  readonly dayRows = input<ScoreDayRow[]>([]);
  /** Tournament days used as the first group of table columns. */
  readonly dayColumns = input<ScoreDayColumn[]>([]);
  /** Division progress rows grouped by draw step. */
  readonly stepRows = input<ScoreStepRow[]>([]);

  /** Combines day and step rows while keeping the tournament division order. */
  readonly rows = computed(() => {
    const stepRowsByDivision = new Map(this.stepRows().map((row) => [row.division.id, row]));
    return this.dayRows().map((dayRow) => ({ dayRow, stepRow: stepRowsByDivision.get(dayRow.division.id) }));
  });

  /** Returns the greatest number of step columns required by any division. */
  readonly stepColumnCount = computed(() => Math.max(0, ...this.stepRows().map((row) => row.cells.length)));
  /** Returns the indexes used to render the shared step columns. */
  readonly stepIndexes = computed(() => Array.from({ length: this.stepColumnCount() }, (_, index) => index));

  /** Returns the number of non-division columns merged for an unavailable draw. */
  dataColumnCount(): number {
    return Math.max(1, this.dayColumns().length + this.stepColumnCount());
  }
}
