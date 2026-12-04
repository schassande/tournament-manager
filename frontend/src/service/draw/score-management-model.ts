import {
  Division,
  DivisionDraw,
  DrawGame,
  Game,
  Group,
  Step,
  Team,
  Tournament,
} from '@tournament-manager/persistent-data-model';

/** A draw game together with the hierarchy that owns it. */
export interface ScoreDrawGame {
  draw: DivisionDraw;
  step: Step;
  group: Group;
  drawGame: DrawGame;
}

/** A scheduled match enriched with display references for the score table. */
export interface ScoreMatchRow {
  game: Game;
  drawGame: DrawGame;
  draw: DivisionDraw;
  step: Step;
  division: Division;
  dayLabel: string;
  timeslotLabel: string;
  fieldLabel: string;
  homeTeamLabel: string;
  awayTeamLabel: string;
}

/** One step-progress cell displayed in the step statistics table. */
export interface ScoreStepCell {
  stepName: string;
  percent: number;
}

/** One division row displayed in the step statistics table. */
export interface ScoreStepRow {
  division: Division;
  draw?: DivisionDraw;
  cells: Array<ScoreStepCell | undefined>;
}

/** One day-progress cell displayed in the day statistics table. */
export interface ScoreDayCell {
  dayId: string;
  percent?: number;
}

/** One division row displayed in the day statistics table. */
export interface ScoreDayRow {
  division: Division;
  draw?: DivisionDraw;
  cells: ScoreDayCell[];
}

/** Flattens all draw games while retaining their draw hierarchy. */
export function flattenScoreDrawGames(draw: DivisionDraw): ScoreDrawGame[] {
  return draw.steps.flatMap((step) =>
    step.groups.flatMap((group) => group.games.map((drawGame) => ({ draw, step, group, drawGame }))),
  );
}

/** Computes the completion percentage for playable draw games. */
export function scoreCompletionPercent(drawGames: DrawGame[]): number {
  const playableGames = drawGames.filter((drawGame) => drawGame.status !== 'CANCELED');
  if (!playableGames.length) return 0;
  return Math.round(
    (playableGames.filter((drawGame) => drawGame.status === 'FINISHED').length / playableGames.length) * 100,
  );
}

/** Finds the active draw selected for a division by the tournament activation list. */
export function activeScoreDraw(
  tournament: Tournament,
  draws: DivisionDraw[],
  divisionId: string,
): DivisionDraw | undefined {
  const activeDrawIds = new Set(tournament.currentDrawDivisionIds ?? []);
  return draws.find((draw) => draw.divisionId === divisionId && activeDrawIds.has(draw.id));
}

/** Builds the rows for the division/step progress table. */
export function buildScoreStepRows(tournament: Tournament, draws: DivisionDraw[]): ScoreStepRow[] {
  const activeDraws = tournament.divisions.map((division) => activeScoreDraw(tournament, draws, division.id));
  const maxStepCount = Math.max(0, ...activeDraws.map((draw) => draw?.steps.length ?? 0));
  return tournament.divisions.map((division, divisionIndex) => {
    const draw = activeDraws[divisionIndex];
    return {
      division,
      draw,
      cells: draw
        ? Array.from({ length: maxStepCount }, (_, index) => {
            const step = [...draw.steps].sort((left, right) => left.position - right.position)[index];
            if (!step) return undefined;
            const drawGames = step.groups.flatMap((group) => group.games);
            return { stepName: step.name, percent: scoreCompletionPercent(drawGames) };
          })
        : Array.from({ length: maxStepCount }, () => undefined),
    };
  });
}

/** Builds the rows for the division/day progress table. */
export function buildScoreDayRows(tournament: Tournament, draws: DivisionDraw[], games: Game[]): ScoreDayRow[] {
  const gamesById = new Map(games.map((game) => [game.id, game]));
  return tournament.divisions.map((division) => {
    const draw = activeScoreDraw(tournament, draws, division.id);
    const drawGames = draw ? flattenScoreDrawGames(draw) : [];
    return {
      division,
      draw,
      cells: tournament.days.map((day) => {
        const dayGames = drawGames
          .filter((item) => item.drawGame.status !== 'CANCELED')
          .filter((item) => item.drawGame.gameId && gamesById.get(item.drawGame.gameId)?.dayId === day.id)
          .map((item) => item.drawGame);
        return {
          dayId: day.id,
          percent: dayGames.length ? scoreCompletionPercent(dayGames) : undefined,
        };
      }),
    };
  });
}

/** Builds scheduled score-table rows from the tournament games and draw hierarchy. */
export function buildScoreMatchRows(
  tournament: Tournament,
  draws: DivisionDraw[],
  games: Game[],
  formatDay: (dayId: string) => string,
  formatTimeslot: (timeslotId: string) => string,
): ScoreMatchRow[] {
  const drawGamesById = new Map<string, ScoreDrawGame>();
  draws.forEach((draw) => flattenScoreDrawGames(draw).forEach((item) => drawGamesById.set(item.drawGame.id, item)));
  const rows = games.flatMap((game) => {
    const drawGameId = game.scheduleInfo?.drawGameId;
    const hierarchy = drawGameId ? drawGamesById.get(drawGameId) : undefined;
    const division = tournament.divisions.find((item) => item.id === game.divisionId);
    if (!hierarchy || !division) return [];
    return [
      {
        game,
        drawGame: hierarchy.drawGame,
        draw: hierarchy.draw,
        step: hierarchy.step,
        division,
        dayLabel: formatDay(game.dayId),
        timeslotLabel: formatTimeslot(game.timeslotId),
        fieldLabel: tournament.fields.find((field) => field.id === game.fieldId)?.name ?? '—',
        homeTeamLabel: findTeamName(division, game.homeTeamId),
        awayTeamLabel: findTeamName(division, game.awayTeamId),
      },
    ];
  });
  return rows.sort((left, right) => compareScoreMatchRows(left, right, tournament));
}

/** Orders matches by tournament day, timeslot start, and field display order. */
function compareScoreMatchRows(left: ScoreMatchRow, right: ScoreMatchRow, tournament: Tournament): number {
  const dayOrder = new Map(tournament.days.map((day, index) => [day.id, index]));
  const timeslotById = new Map(
    tournament.days
      .flatMap((day) => day.parts.flatMap((part) => part.timeslots))
      .map((timeslot) => [timeslot.id, timeslot]),
  );
  const fieldOrder = new Map(tournament.fields.map((field, index) => [field.id, field.orderView ?? index]));
  const dayComparison =
    (dayOrder.get(left.game.dayId) ?? Number.MAX_SAFE_INTEGER) -
    (dayOrder.get(right.game.dayId) ?? Number.MAX_SAFE_INTEGER);
  if (dayComparison !== 0) return dayComparison;
  const leftTimeslot = timeslotById.get(left.game.timeslotId);
  const rightTimeslot = timeslotById.get(right.game.timeslotId);
  const timeslotComparison =
    (leftTimeslot?.start ?? Number.MAX_SAFE_INTEGER) - (rightTimeslot?.start ?? Number.MAX_SAFE_INTEGER);
  if (timeslotComparison !== 0) return timeslotComparison;
  return (
    (fieldOrder.get(left.game.fieldId) ?? Number.MAX_SAFE_INTEGER) -
    (fieldOrder.get(right.game.fieldId) ?? Number.MAX_SAFE_INTEGER)
  );
}

/** Resolves a team display name while preserving an unavailable-value marker. */
function findTeamName(division: Division, teamId: string | undefined): string {
  return division.teams.find((team: Team) => team.id === teamId)?.name ?? '—';
}
