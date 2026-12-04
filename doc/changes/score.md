# Score management

Last updated: 2026-12-04

## Objective

When the `DRAW_DESIGNER` module is enabled for a tournament, provide a `manage-score` page for entering match scores, locking or reopening match results, and monitoring competition progress for each division.

## Scope

### In scope

- A score-management page containing a match table and a combined division/day/step progress statistics table.
- Frontend filtering of the tournament's games.
- Editing scores for unfinished draw games.
- Toggling the finished state of an allocated draw game.
- Delegating score changes and their draw consequences to the backend `setGameScore` function in `functions/src/draw/draw-manager.ts`.
- PrimeNG-based UI components.

### Out of scope

- Defining or editing draw structures.
- Allocating draw games to days, timeslots, or fields.
- Managing tournaments, divisions, teams, or attendees.
- Non-draw tournaments unless explicitly decided otherwise.

## Functional requirements

### Access

- The page is available only to attendees with the `ResultManager` role or to tournament managers.
- The page is relevant when `DRAW_DESIGNER` is enabled for the tournament.
- The route is `/tournament/:tournamentId/manage-score`.
- Add the entry at the end of the existing `Games` menu section.
- Display the entry only to users with `TournamentManager` or `ResultManager`.

### Match table

The page displays each tournament match with its associated `DrawGame` and the following columns:

- Day
- Timeslot
- Field
- Division
- What (`Game.what`)
- Team A (home team name)
- Score A (home-team score)
- Score B (away-team score)
- Team B (away team name)
- Finished

The filter bar supports:

- Day: a PrimeNG select containing competition days.
- Division: a PrimeNG select containing divisions with scheduled matches.
- Field: a PrimeNG select containing fields with scheduled matches.
- Unfinished only: a checkbox that keeps only unfinished matches.

When a day filter is active, hide the Day column. When a division filter is active, hide the Division column. When a field filter is active, hide the Field column.

For an unfinished match, Score A and Score B are editable numeric PrimeNG inputs with values from 0 to 99 and a maximum of two digits. Clicking an editable score selects its complete value so the next typed value replaces it. For a finished match, the scores are displayed as text.

Keyboard navigation moves from Score A to Score B with the right arrow when the caret is at the end of Score A, and from Score B to Score A with the left arrow when the caret is at the beginning of Score B. Up and down arrows move to the same score column in the previous or next visible match without changing the score value.

Pressing Enter moves from Score A to Score B on the same match, then from Score B to Score A on the next visible match.

The match table is always ordered by tournament day order, then timeslot start time, then field display order.

The match table and the combined progress-statistics table use intrinsic content width and must not stretch to fill the page; on narrow screens they may scroll horizontally.

Rows belonging to the same day and timeslot share one background color. The background alternates between light blue and white for each successive day/timeslot block in the currently visible, filtered table.

The Finished column displays an unlocked icon when `DrawGame.status !== 'FINISHED'` and a locked icon when `DrawGame.status === 'FINISHED'`. Clicking the unlocked icon saves the current scores and marks the match as finished. Clicking the locked icon requests reopening the match.

When an unfinished match has locally modified scores, a Save icon is displayed before the lock icon. Clicking Save persists both scores while keeping the match unfinished. Finished matches never display the Save icon because their scores are read-only.

### Combined division/day/step statistics

- Display one row per tournament division, one column per competition day, and one column per step.
- Place the day columns before the step columns.
- Each populated day cell displays the percentage of matches finished on that day.
- Each populated step cell displays the step name and the percentage of matches finished in that step.
- Because divisions may contain different numbers of steps, trailing cells may be empty.
- If a division has no games on a day, display `no game`.
- If a division has no active `DivisionDraw`, display the division row and merge all day and step cells into one cell containing a message that no `DivisionDraw` exists for that division.

## Business rules

- The default score is 0-0 when no score has been recorded.
- Score edits are kept as local drafts and do not call the backend directly.
- The Save action calls `setGameScore` with the game identifier, both draft scores, and `finished: false`.
- The unlocked Finished action calls `setGameScore` with the current scores and `finished: true`.
- The backend is authoritative for score validation, draw-game status changes, point calculations, dependent-team updates, and derived step/group data.
- When `Game.resultRequired` is true, a tied score is rejected by the backend.
- Preserve the existing step lifecycle during score management: keep `PLANIFYING`/`PLANIFIED` before results start, set the step to `RUNNING` when at least one playable match is finished, set it to `FINISHED` when every playable match is finished, and return it to `RUNNING` when a finished match is reopened. `CANCELED` matches are excluded from the playable-match completion check.
- Statistics use playable, non-canceled `DrawGame` records as the denominator. Day statistics include only games allocated to the relevant day; unallocated games are not included in any day column.

## User interface and workflow

- The page loads the tournament context and all tournament games once, then passes the shared raw data to the three dedicated child components.
- The match table, step-statistics table, and day-statistics table are separate components.
- The combined day/step statistics table appears above the match table as the score summary.
- Filtering is performed in the frontend because a tournament is expected to contain approximately 500 matches at most.
- Do not save score changes automatically after each modification. Display a Save action for an unfinished row with modified scores. Disable the affected row while a callable operation is pending, display a success or error message, and keep the local draft available when the operation fails.
- Refreshing data after a successful save must preserve the active score input and caret position so that an unrelated score entry is not interrupted.
- Require confirmation before reopening a finished match.
- Loading, saving, validation, authorization, and backend errors must be visible to the user.
- The UI must support keyboard access, labels, focus states, and sufficient contrast for the score inputs, filters, and finished-state action.

## Data model and persistence

- Load all `Game` records for the tournament using the existing `GameService.byTournament(tournamentId)` query.
- Resolve each game's `scheduleInfo` to its `DivisionDraw`, `Step`, `Group`, and `DrawGame` data.
- Reuse the existing `Game`, `DrawGame`, `Division`, `Day`, `Timeslot`, `Field`, `DivisionDraw`, and `Step` models.
- Persist score changes through the backend transaction; the frontend must not directly persist draw-derived data.
- No new persisted fields are currently required.

## Errors, validation, and permissions

- Enforce access for tournament managers and `ResultManager` attendees.
- Validate score inputs as integers from 0 through 99 in the frontend and again at the backend boundary.
- Reject or clearly report updates for games that are not allocated to a draw game, are canceled, or cannot be resolved in the draw hierarchy.
- Display backend failures without leaving the UI in a state that falsely indicates the score was saved.

## Compatibility and migration

- Existing persisted `Game.score` values remain compatible; missing scores are displayed as 0-0 according to the business rule.
- Existing `DrawGame` and `Step` statuses remain authoritative; no migration is currently specified.
- The existing documentation for `DivisionDraw`, `Step`, `DrawGame`, and `Game` must remain accurate after implementation.

## Technical specifications

- Implement a dedicated score-management page with focused match-table and combined-statistics child components under `frontend`.
- Use standalone Angular components, `ChangeDetectionStrategy.OnPush`, typed models, and signals/computed state where appropriate, following `frontend/AGENTS.md`.
- Keep filtering and statistics calculations in frontend components or focused helpers; avoid repeated tournament-game queries.
- Expose `setGameScore` as a Firebase callable function receiving `{ gameId, homeScore, awayScore, finished }`.
- The callable function must require an authenticated user and authorize `TournamentManager` or `ResultManager` for the tournament owning the game.
- Add or reuse a typed frontend service for invoking the callable score-update operation.
- Keep backend HTTP/callable handlers small and place draw-specific mutation logic in focused modules, following `functions/AGENTS.md`.
- `setGameScore` must preserve the atomic transaction that updates the `Game`, `DrawGame`, `DivisionDraw`, points, rankings, and dependent games.
- Add JSDoc for new reusable contracts, interfaces, services, and public functions.
- Update relevant documentation in `/doc` if the implemented route, contract, persistence semantics, or workflow differs from this specification.

## Acceptance criteria

- An authorized user can open the score-management page for a tournament with `DRAW_DESIGNER` enabled.
- An unauthorized user cannot access or mutate scores through the page or backend operation.
- The page loads all tournament games in one tournament-level query and shares the loaded data with all three tables.
- The match table displays the required columns and supports all specified filters.
- Day, Division, and Field columns are hidden when their corresponding filters are active.
- Unfinished matches expose valid 0-to-99 score inputs; finished matches display read-only scores.
- Toggling the finished icon updates the score/draw state through the backend and refreshes the affected rows and statistics.
- Backend-derived points, rankings, dependent teams, group completion, and step completion remain consistent after finishing or reopening a match.
- The combined statistics table displays the division, day, and step columns, percentages, empty-day messages, and no-active-draw message.
- Loading, validation, authorization, and backend errors are presented without false success state.

### List of new tests

- Page access for tournament managers, result managers, and unauthorized attendees.
- One tournament-level game load shared by the three table components.
- Match-table filtering and conditional column visibility.
- Score input bounds, default score display, and read-only behavior for finished matches.
- Local score drafts, explicit unfinished saves, finished transitions, and failed-save draft retention.
- Step and day percentage calculations, including divisions without active draws and days without games.
- Backend score update authorization, validation, atomic persistence, status transitions, point recalculation, and dependent-team propagation.

## Open decisions
No blocking decisions remain. The specification is ready for implementation.
