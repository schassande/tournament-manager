import {
  Division,
  DivisionDraw,
  DrawGame,
  Game,
  Group,
  Step,
  Tournament,
} from '@tournament-manager/persistent-data-model';
import { buildScoreDayRows, buildScoreStepRows, scoreCompletionPercent } from './score-management-model';

/** Creates a minimal draw game fixture for score-statistics tests. */
function drawGame(id: string, status: DrawGame['status'], gameId?: string): DrawGame {
  return {
    id,
    gameId,
    round: 0,
    what: id,
    resultRequired: false,
    status,
    homeTeam: { teamSelectorType: 'TEAM_ID', teamId: 'home' },
    awayTeam: { teamSelectorType: 'TEAM_ID', teamId: 'away' },
  };
}

/** Creates a minimal tournament fixture with one active draw division. */
function fixture(): { tournament: Tournament; draws: DivisionDraw[]; games: Game[] } {
  const division: Division = {
    id: 'division-1',
    name: 'Division 1',
    shortName: 'D1',
    backgroundColor: '#fff',
    fontColor: '#000',
    teams: [],
  };
  const firstGame = drawGame('draw-game-1', 'FINISHED', 'game-1');
  const secondGame = drawGame('draw-game-2', 'DRAWN', 'game-2');
  const group: Group = {
    id: 'group-1',
    position: 0,
    type: 'POOL',
    name: 'Pool',
    games: [firstGame, secondGame],
    teams: [],
    specificData: {},
  };
  const step: Step = {
    id: 'step-1',
    status: 'RUNNING',
    position: 0,
    name: 'Step 1',
    drawType: {
      nbTeam: 2,
      drawName: 'Test draw',
      nbGroup: 1,
      nbGames: 2,
      requirePointCalculationConfig: false,
      groups: [],
    },
    spreadTeamsAlgo: 'Random',
    inputTeams: [],
    groups: [group],
    outputTeams: [],
  };
  const draw: DivisionDraw = {
    id: 'draw-1',
    lastChange: 0,
    tournamentId: 'tournament-1',
    name: 'Draw 1',
    divisionId: division.id,
    steps: [step],
    managerAttendeeIds: [],
    pointCalculations: [],
  };
  const tournament: Tournament = {
    id: 'tournament-1',
    lastChange: 0,
    name: 'Tournament',
    description: '',
    startDate: 0,
    endDate: 0,
    nbDay: 1,
    venue: '',
    city: '',
    countryId: '',
    regionId: '',
    timeZone: 'Europe/Paris',
    fields: [],
    days: [{ id: 'day-1', date: 0, parts: [] }],
    divisions: [division],
    managerAttendeeIds: [],
    managerEmails: [],
    currentDrawDivisionIds: [draw.id],
  };
  const games: Game[] = [
    {
      id: 'game-1',
      lastChange: 0,
      tournamentId: tournament.id,
      scheduleId: '',
      divisionId: division.id,
      dayId: 'day-1',
      timeslotId: '',
      fieldId: '',
      what: 'Game 1',
      scheduleInfo: { divisionDrawId: draw.id, stepId: step.id, groupId: group.id, drawGameId: firstGame.id },
    },
    {
      id: 'game-2',
      lastChange: 0,
      tournamentId: tournament.id,
      scheduleId: '',
      divisionId: division.id,
      dayId: 'day-1',
      timeslotId: '',
      fieldId: '',
      what: 'Game 2',
      scheduleInfo: { divisionDrawId: draw.id, stepId: step.id, groupId: group.id, drawGameId: secondGame.id },
    },
  ];
  return { tournament, draws: [draw], games };
}

describe('score-management-model', () => {
  it('excludes canceled games from completion percentages', () => {
    expect(scoreCompletionPercent([drawGame('finished', 'FINISHED'), drawGame('canceled', 'CANCELED')])).toBe(100);
  });

  it('builds active step and day statistics from shared draw data', () => {
    const data = fixture();
    const stepRows = buildScoreStepRows(data.tournament, data.draws);
    const dayRows = buildScoreDayRows(data.tournament, data.draws, data.games);

    expect(stepRows[0].cells[0]).toEqual({ stepName: 'Step 1', percent: 50 });
    expect(dayRows[0].cells[0].percent).toBe(50);
  });
});
