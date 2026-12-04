import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { forkJoin, take } from 'rxjs';
import { DivisionDraw, Game, Tournament } from '@tournament-manager/persistent-data-model';
import { ScoreMatchTableComponent, ScoreChange } from '../../component/score/score-match-table.component';
import { ScoreDayColumn, ScoreStatisticsComponent } from '../../component/score/score-statistics.component';
import {
  buildScoreDayRows,
  buildScoreMatchRows,
  buildScoreStepRows,
  ScoreMatchRow,
} from '../../service/draw/score-management-model';
import { DivisionDrawService } from '../../service/draw/division-draw.service';
import { ScoreManagementService } from '../../service/draw/score-management.service';
import { DateService } from '../../service/date.service';
import { GameService } from '../../service/game.service';
import { TournamentService } from '../../service/tournament.service';

/** Provides score entry and progress monitoring for a draw-enabled tournament. */
@Component({
  selector: 'app-tournament-manage-score',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonModule,
    DialogModule,
    MessageModule,
    ProgressSpinnerModule,
    ScoreMatchTableComponent,
    ScoreStatisticsComponent,
  ],
  templateUrl: './tournament-manage-score.page.html',
  styleUrl: './tournament-manage-score.page.css',
})
export class TournamentManageScorePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly dateService = inject(DateService);
  private readonly drawService = inject(DivisionDrawService);
  private readonly gameService = inject(GameService);
  private readonly scoreService = inject(ScoreManagementService);
  private readonly tournamentService = inject(TournamentService);

  readonly tournament = signal<Tournament | null>(null);
  readonly draws = signal<DivisionDraw[]>([]);
  readonly games = signal<Game[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly message = signal('');
  readonly pendingIds = signal<Set<string>>(new Set<string>());
  readonly scoreDrafts = signal<Map<string, ScoreChange>>(new Map<string, ScoreChange>());
  readonly reopenRow = signal<ScoreMatchRow | null>(null);
  readonly confirmReopenVisible = signal(false);
  private scoreInputFocus: ScoreInputFocus | null = null;

  readonly matchRows = computed(() => {
    const tournament = this.tournament();
    if (!tournament) return [];
    return buildScoreMatchRows(
      tournament,
      this.draws(),
      this.games(),
      (dayId) => this.dayLabel(dayId),
      (timeslotId) => this.timeslotLabel(timeslotId),
    );
  });
  readonly stepRows = computed(() => {
    const tournament = this.tournament();
    return tournament ? buildScoreStepRows(tournament, this.draws()) : [];
  });
  readonly dayRows = computed(() => {
    const tournament = this.tournament();
    return tournament ? buildScoreDayRows(tournament, this.draws(), this.games()) : [];
  });
  readonly dayColumns = computed<ScoreDayColumn[]>(() =>
    (this.tournament()?.days ?? []).map((day) => ({ id: day.id, label: this.dayLabel(day.id) })),
  );

  /** Loads the tournament, draw definitions, and all tournament games once. */
  ngOnInit(): void {
    const tournamentId = this.route.snapshot.paramMap.get('tournamentId');
    if (!tournamentId) {
      this.error.set('Tournament identifier is missing.');
      this.loading.set(false);
      return;
    }
    this.loadData(tournamentId, true);
  }

  /** Stores an edited score locally until the user chooses a save action. */
  updateScoreDraft(change: ScoreChange): void {
    const persistedHomeScore = this.persistedScore(change.row, 'home');
    const persistedAwayScore = this.persistedScore(change.row, 'away');
    this.scoreDrafts.update((drafts) => {
      const next = new Map(drafts);
      if (change.homeScore === persistedHomeScore && change.awayScore === persistedAwayScore) {
        next.delete(change.row.game.id);
      } else {
        next.set(change.row.game.id, change);
      }
      return next;
    });
  }

  /** Saves an unfinished score and refreshes the shared page data after success. */
  saveScore(change: ScoreChange): void {
    this.persistScore(change, false);
  }

  /** Saves the locally edited scores without finishing the match. */
  saveDraft(row: ScoreMatchRow): void {
    const draft = this.scoreDrafts().get(row.game.id);
    if (draft) this.saveScore(draft);
  }

  /** Saves a row's scores and optionally marks the match as finished. */
  private persistScore(change: ScoreChange, finished: boolean): void {
    const row = change.row;
    if (this.pendingIds().has(row.game.id)) return;
    this.setPending(row.game.id, true);
    this.error.set('');
    this.scoreService
      .setGameScore({
        gameId: row.game.id,
        homeScore: change.homeScore,
        awayScore: change.awayScore,
        finished,
      })
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.setPending(row.game.id, false);
          this.scoreDrafts.update((drafts) => {
            const next = new Map(drafts);
            next.delete(row.game.id);
            return next;
          });
          this.message.set('Score saved.');
          this.captureScoreInputFocus();
          this.reloadCurrentTournament();
        },
        error: (cause: unknown) => {
          this.setPending(row.game.id, false);
          this.error.set(`Unable to save the score: ${this.errorText(cause)}`);
        },
      });
  }

  /** Finishes a match with its current persisted or locally edited scores. */
  finishMatch(row: ScoreMatchRow): void {
    this.persistScore({ row, homeScore: this.score(row, 'home'), awayScore: this.score(row, 'away') }, true);
  }

  /** Opens confirmation before reopening a finished match. */
  requestFinishedToggle(row: ScoreMatchRow): void {
    if (row.drawGame.status === 'FINISHED') {
      this.reopenRow.set(row);
      this.confirmReopenVisible.set(true);
      return;
    }
    this.finishMatch(row);
  }

  /** Confirms reopening the selected finished match. */
  confirmReopen(): void {
    const row = this.reopenRow();
    this.confirmReopenVisible.set(false);
    this.reopenRow.set(null);
    if (!row) return;
    this.persistScore({ row, homeScore: this.score(row, 'home'), awayScore: this.score(row, 'away') }, false);
  }

  /** Cancels the pending reopen confirmation. */
  cancelReopen(): void {
    this.confirmReopenVisible.set(false);
    this.reopenRow.set(null);
  }

  /** Returns a score with the specified side defaulted to zero. */
  score(row: ScoreMatchRow, side: 'home' | 'away'): number {
    const draft = this.scoreDrafts().get(row.game.id);
    if (draft) return side === 'home' ? draft.homeScore : draft.awayScore;
    return this.persistedScore(row, side);
  }

  /** Returns the score currently persisted for a match. */
  private persistedScore(row: ScoreMatchRow, side: 'home' | 'away'): number {
    const score = row.game.score;
    if (!score) return 0;
    return side === 'home' ? score.homeTeamScore : score.awayTeamScore;
  }

  /** Loads page data from the three tournament-level sources. */
  private loadData(tournamentId: string, showLoading: boolean): void {
    if (showLoading) this.loading.set(true);
    forkJoin({
      tournament: this.tournamentService.byId(tournamentId).pipe(take(1)),
      draws: this.drawService.byTournament(tournamentId).pipe(take(1)),
      games: this.gameService.byTournament(tournamentId).pipe(take(1)),
    }).subscribe({
      next: ({ tournament, draws, games }) => {
        if (!tournament) {
          this.error.set('Tournament not found.');
        } else {
          this.tournament.set(tournament);
          this.draws.set(draws);
          this.games.set(games);
          this.error.set('');
        }
        this.loading.set(false);
        this.restoreScoreInputFocus();
      },
      error: (cause: unknown) => {
        console.error('Unable to load score management data', cause);
        this.error.set(`Unable to load score management data: ${this.errorText(cause)}`);
        this.loading.set(false);
      },
    });
  }

  /** Refreshes the current tournament after a successful score mutation. */
  private reloadCurrentTournament(): void {
    const tournamentId = this.tournament()?.id;
    if (tournamentId) this.loadData(tournamentId, false);
  }

  /** Adds or removes a game identifier from the pending-save set. */
  private setPending(gameId: string, pending: boolean): void {
    this.pendingIds.update((ids) => {
      const next = new Set(ids);
      if (pending) next.add(gameId);
      else next.delete(gameId);
      return next;
    });
  }

  /** Formats a tournament day for the match table. */
  private dayLabel(dayId: string): string {
    const day = this.tournament()?.days.find((item) => item.id === dayId);
    return day ? new Intl.DateTimeFormat('fr-FR').format(new Date(day.date * 1000)) : '—';
  }

  /** Formats a tournament timeslot for the match table. */
  private timeslotLabel(timeslotId: string): string {
    const timeslot = this.tournament()
      ?.days.flatMap((day) => day.parts.flatMap((part) => part.timeslots))
      .find((item) => item.id === timeslotId);
    return timeslot ? this.dateService.toTime(timeslot.start) : '—';
  }

  /** Extracts a readable message from an unknown backend failure. */
  private errorText(cause: unknown): string {
    return cause instanceof Error ? cause.message : String(cause);
  }

  /** Captures the active score input and caret before a successful refresh replaces table data. */
  private captureScoreInputFocus(): void {
    const activeElement = document.activeElement;
    if (!(activeElement instanceof HTMLInputElement) || !activeElement.id.startsWith('score-')) return;
    this.scoreInputFocus = {
      id: activeElement.id,
      selectionStart: activeElement.selectionStart,
      selectionEnd: activeElement.selectionEnd,
    };
  }

  /** Restores the previously active score input after the refreshed table has rendered. */
  private restoreScoreInputFocus(): void {
    const focus = this.scoreInputFocus;
    this.scoreInputFocus = null;
    if (!focus) return;
    queueMicrotask(() => {
      const input = document.getElementById(focus.id);
      if (!(input instanceof HTMLInputElement)) return;
      input.focus({ preventScroll: true });
      if (focus.selectionStart !== null && focus.selectionEnd !== null) {
        input.setSelectionRange(focus.selectionStart, focus.selectionEnd);
      }
    });
  }
}

/** Describes the score input focus and caret position to restore after a refresh. */
interface ScoreInputFocus {
  id: string;
  selectionStart: number | null;
  selectionEnd: number | null;
}
