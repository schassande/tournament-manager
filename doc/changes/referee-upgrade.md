# Referee Upgrade

Last updated: 2026-08-18

## Objective

Provide the tournament referee-coach panel with a tool to evaluate and decide whether referees should be upgraded during a tournament.

## Scope

### In scope

- A tournament page at `/tournament/:tournamentId/referee-upgrade`.
- Individual coach votes, visible to all referee coaches in the tournament.
- A panel decision and the associated follow-up actions.
- Summary views for upgraded referees, referees to see again, and referees to talk to.
- Shared frontend/backend types and Firebase persistence services for coach and panel votes.
- A menu entry named `Referee upgrade`.

### Out of scope

- Automatically changing the referee's badge or referee information after a panel decision.
- Evaluation of referees who are not marked as seeking an upgrade.
- Any workflow for referee-coach upgrades; this feature concerns referees only.

## Functional requirements

### Eligible referees

Eligible referees are tournament attendees whose `referee.upgrade` section is present in `RefereeInfo` and whose requested upgrade badge is not `0`:

```ts
upgrade?: {
  badge: number;
  badgeSystem: RefereeBadgeSystem;
};
```

The current shared model stores this information on `Attendee.referee` (`persistent-data-model/src/tournament.ts` and `persistent-data-model/src/referee.ts`). A badge value of `0` means that no upgrade is requested.

At page load, the frontend must load the current referee attendees for the tournament and derive the active eligible set from their current `referee.upgrade` values. The attendee ID is the stable identity used to compare this set with the referee IDs referenced by persisted upgrade votes. No historical eligibility snapshot is required.

### Vote values

The shared type must be:

```ts
type UpgradeVote = 'Yes' | 'Not yet' | 'Possible' | 'DNS' | 'Voting';
```

- `Yes`: the coach considers that the referee has the required level.
- `Possible`: the coach considers that the referee may have the required level, but the decision should be confirmed after seeing the referee again.
- `Not yet`: the coach considers that the referee does not yet have the required skills.
- `DNS`: Do Not See; the coach did not see the referee, or did not see enough of the referee to decide.
- `Voting`: the coach has not voted yet.

Votes are public to all referee coaches of the tournament.

### Shared and persisted models

The common upgrade reference is:

```ts
interface RefereeUpgradeVote {
  tournamentId: string;
  refereeAttendeeId: string;
  vote: UpgradeVote;
}
```

The persisted models must be defined as follows, with the exact inheritance/field syntax adapted to the repository's TypeScript model conventions:

```ts
interface RefereeUpgradeCoachVote extends PersistentObject {
  tournamentId: string;
  refereeAttendeeId: string;
  coachAttendeeId: string;
  vote: UpgradeVote;
  comments: string[];
}

interface RefereeUpgradePanelVote extends PersistentObject {
  tournamentId: string;
  refereeAttendeeId: string;
  vote: UpgradeVote;
  updatedByCoachAttendeeId: string;
  needToSee: string[];
  needToTalk: string | null;
}
```

The frontend must provide an Angular service for each persisted model. The Firebase collection names and document identity are defined below; backend security enforcement must validate the documented permissions.

## Business rules

- Every eligible referee is displayed in the coach and panel workflows.
- On every page load, only referees present in the current eligible set are included in coach-vote rows, panel-vote rows, and all summary or follow-up views.
- If a referee referenced by a persisted `RefereeUpgradeCoachVote` or `RefereeUpgradePanelVote` is no longer in the current eligible set, both vote types are ignored for the active workflow. This includes panel follow-up assignments and aggregated coach comments for that referee.
- On page load, create the connected referee coach's missing coach votes with `Voting` and empty comments; do not create coach-vote documents for other coaches.
- On page load, create a missing panel vote for every eligible referee with `Voting`, no follow-up assignments, and the connected coach as the initial author.
- A coach's initial vote is `Voting`.
- A panel vote is initially `Voting`.
- The panel's `needToTalk` control is enabled only when the panel vote is `Not yet` and defaults to `null`, displayed as `Nobody`.
- The `Upgraded` summary contains referees whose panel vote is `Yes`.
- The `To See` summary is derived from `RefereeUpgradePanelVote.needToSee`.
- The `To talk` summary is derived from `RefereeUpgradePanelVote.needToTalk`.
- Empty coach comments are omitted from aggregated comments. Each non-empty comment line is prefixed with the coach short name, and each displayed comment line has a bullet point. Line breaks entered in the coach comment field are persisted as separate `comments` array elements.

`needToTalk` is only actionable for a `Not yet` panel vote. `needToSee` may remain populated for other panel outcomes, including `Possible`.

## User interface and workflow

The page is available to attendees with the tournament `RefereeCoach` role. It contains five tabs: `Coach vote`, `Panel Vote`, `Upgraded`, `To See`, and `To talk`.

Each tab has an icon before its title. Below a viewport width of 600 px, all five tabs display just their icons and retain their full accessible names. The mobile tab bar hides the navigation arrows. At 600 px and above the titles are visible alongside the icons.

The two vote tabs share a `Name` search field. As the user types, the frontend filters the loaded referee cards. Every whitespace-separated term must occur somewhere in the first or last name, in any order, ignoring case and accents. For example, `noel elo` matches `Élodie Noël`. Clearing the search restores the cards that match the other active filters.

### Coach vote tab

The tab shows one card per eligible referee. On narrow screens the vote and comment fields stack. At intermediate widths, cards can sit side by side. With at least 60 rem available, each referee occupies a compact horizontal card with identity, vote and comment on one line. The comment field starts at one line and automatically adjusts its height to fit both saved text and edits. Each card contains:

- Badge/badge system, displayed for example as `4/5` (read-only)
- Category (`RefereeCategory`, read-only)
- Gender (read-only)
- Last name (read-only)
- First name (read-only)
- Vote, a PrimeNG select with all `UpgradeVote` values and default `Voting` (editable). On wide cards the selector occupies an 11 rem column so each vote fits beside the dropdown arrow.
- Comment, a multiline editable field intended especially to explain `Not yet` or `Possible`; entered line breaks are persisted as separate `comments` array elements

In the three-row layout, the badge, category and gender sit together at the left of the first row, with the referee's last name and first name aligned to the right. The vote and comment each occupy a full row below. A long name is ellipsized and its full text is available in the heading title. At every width, the card displays the values directly, with accessible names for the vote selector and comment field. Filter labels appear above the cards.

Cards are sorted by current badge ascending, category in the order Junior, Open, Senior, Master, then last name and first name alphabetically. Filters are available for badge values `1` through `5` and categories Junior, Open, Senior, and Master.

The `Vote` filter combines with badge and category to show referees with the selected vote from the current coach. It defaults to `All`. Selecting `Voting` includes referees for whom the coach has yet to record a vote.

The end of the filter row shows the percentage of visible referees for whom the current coach has recorded `Yes`, `Possible`, `Not yet` or `DNS`. Both vote tabs round to the nearest whole percent and show `0%` when the filters match no cards.

Both sets of vote cards use the same colors. `Yes` uses pastel green, `Not yet` pastel red, `Possible` pastel blue and `DNS` light gray, all with black text. `Voting` keeps the default background.

### Panel Vote tab

The `Vote` filter shows cards matching the panel decision and combines with the badge and category filters. It defaults to `All`. Selecting `Voting` includes referees awaiting a panel decision. Each vote tab keeps its own vote filter.

The percentage at the end of the filters uses the panel decision for each visible referee. For example, two completed panel votes and one `Voting` produce `67% of votes completed`.

All panel members may edit the panel vote. Each eligible referee has a card containing:

- Badge/badge system, category, gender, last name and first name (read-only)
- Panel Vote, a large PrimeNG select with all `UpgradeVote` values and default `Voting` (editable). It uses the full card width on narrow cards and an 11 rem column on wide screens.
- Individual votes displayed in borderless groups, for example `Yes (1): Robert (4/4)`. Only the vote label carries its vote color. The count is the number of coaches in that group for the referee. Coaches appear in short-name order with their badge and badge system. Coaches with no saved vote appear in `Voting`. Empty groups are omitted.
- `Need to See`, a multi-select of coach short names visible for `Voting`, `Possible` and `DNS`.
- `Need to talk`, a select of coach short names visible for `Not yet`, with `Nobody` as its default. For `Yes`, the card shows only the panel vote selector.
- `Comment`, the concatenation of non-empty coach comment lines prefixed by coach short name, with a bullet point before each line (read-only)

When the panel decision is `Not yet` and the referee has no nonblank coach comments, the bottom right of the card displays a red reminder such as `Anne, Robert should provide reasons`. It names the coaches who individually voted `Not yet`. If none can be named, the reminder reads `The panel should provide reasons`. A comment from any coach on that card clears the reminder.

Panel cards use the same referee heading, sorting and badge/category filters as the `Coach vote` tab. The panel vote and its applicable follow-up selector stack below the heading on narrow cards and sit beside it on wide screens. The eye identifies `Need to See` and the speech bubble identifies `Need to talk`. Coach vote groups wrap below the controls, followed by any comments.

### Upgraded tab

This read-only summary shows one card per referee whose panel vote is `Yes`. Each card spans the full width of the tab on all screen sizes and displays the current badge/badge system, category, last name, and first name in that order. It uses the same sorting and badge/category filters as the vote cards.

### To See tab

Radio buttons switch between two read-only views of the panel’s `needToSee` assignments. The active filters sit on the same row as the mode selector and wrap when space is limited. Only current referees and coaches with an assignment appear. Each card spans the available width.

- `By coach` opens by default. Each card is headed by the coach’s short name and lists the assigned referees as bullets, ordered by last name and first name. The coach selector filters the cards.
- `By referee` shows one card per assigned referee, with a bulleted list of coaches ordered by short name. The badge, category and name filters work together as in `Coach vote`, including case- and accent-insensitive matching of every search term.

Both views display referees in the order badge/badge system, category, last name, first name. Switching views applies only the visible filters.

### To talk tab

When a card has no nonblank coach comments, a red reminder names the assigned coach who must provide a comment. Select `Missing comments only` to show these cards. This checkbox is initially unchecked and combines with the coach filter.

Each referee assigned to a coach through `needToTalk` has one full-width, read-only card. The bold title shows the current badge/badge system, category, last name and first name. The assigned coach’s short name appears at the top right. Below the title, each nonblank comment from any current coach appears as a bullet prefixed with its author’s short name. Referees with no comments still have a card. Cards are sorted by coach, then referee last name and first name. The coach filter selects cards by assigned coach.

## Data model and persistence

The feature requires new shared types in `persistent-data-model`, new Firebase collection constants, and Angular persistence services. Backend persistence and authorization must validate `tournamentId`, attendee identities, eligibility, and the referee-coach role rather than trusting client data.

The selected persistence approach is to use dedicated root-level Firebase collections, with one document per vote and `tournamentId` stored as a field used for filtering.

Vote document IDs are deterministic composite IDs: `tournamentId_refereeAttendeeId_coachAttendeeId` for coach votes, and `tournamentId_refereeAttendeeId` for panel votes. This enforces one coach vote per coach/referee/tournament and one panel vote per referee/tournament.

The Firebase collections are `referee-upgrade-coach-vote` and `referee-upgrade-panel-vote`.

The panel consists of all tournament attendees with the `RefereeCoach` role. No separate panel-membership configuration is required.

When the panel vote changes away from `Not yet`, `needToTalk` is cleared to `null`, while `needToSee` is retained.

Table sorting and badge filters use the referee's current `referee.badge`, not the requested upgrade badge.

Votes are retained in Firebase for traceability when a coach or referee is removed, loses the relevant role, or is no longer eligible, but they are excluded from active views. In particular, a referee who no longer has an upgrade request must not cause new vote documents to be created, and existing coach and panel vote documents for that referee must not be deleted or used by the page.

Verified repository conventions include `PersistentObject extends WithId`, attendee role flags in `persistent-data-model/src/tournament.ts`, and reusable persistence helpers in `functions/src/common-persistence.ts`. No existing upgrade-vote collection or service was found.

## Errors, validation, and permissions

- Only referee coaches belonging to the tournament may access the page.
- All referee coaches may view all coach votes and panel data.
- Only eligible referees may receive votes.
- Votes must be one of the five `UpgradeVote` values.
- Comments must be persisted and displayed without empty entries.

The exact backend authorization mechanism, concurrent-edit handling, and user-visible error messages should follow existing application conventions; no feature-specific decision is required for implementation.

## Compatibility and migration

No existing persisted upgrade-vote data or collections were found, so no data migration is currently identified. Adding the feature requires route/menu integration and new shared model exports. Existing attendees without `referee.upgrade` must remain unaffected.

## Acceptance criteria

- An authorized referee coach can open the new route from the tournament menu.
- Only eligible referees appear in the upgrade workflow.
- On page load, the page loads the tournament's current referee attendees and excludes persisted coach and panel votes whose referee attendee IDs are no longer associated with an eligible upgrade request.
- When an eligible referee stops seeking an upgrade, their existing `RefereeUpgradeCoachVote` and `RefereeUpgradePanelVote` documents remain persisted but disappear from every active tab, including `To See` and `To talk`.
- A coach can view and persist one vote and comments per eligible referee, with `Voting` as the initial state.
- Every referee coach can see all persisted coach votes.
- Panel members can view coach votes, edit panel votes, assign coaches to `Need to See` and `Need to talk`, and see aggregated comments.
- The five tabs display the required datasets, sorting, filtering, and read-only/editable behavior.
- The panel vote `Not yet` state enables `Need to talk`; other states follow the clarified rule.
- Unauthorized users and invalid or ineligible writes are rejected by the backend.
- Existing application routes and attendee workflows remain functional.
- Documentation is updated for the new data model, route, permissions, and workflow.

## Open decisions

- Comment length limits and any additional sanitization rules.

## Verified implementation impact

| Area | Evidence | Expected impact |
|---|---|---|
| Shared model | `persistent-data-model/src/referee.ts`, `persistent-data-model/src/tournament.ts` | Add upgrade vote types and preserve existing referee eligibility fields. |
| Persistence | `persistent-data-model/src/collection-names.ts`, `functions/src/common-persistence.ts` | Add collection contracts and backend persistence/validation. |
| Frontend route | `frontend/src/app/app.routes.ts` | Add lazy-loaded `tournament-referee-upgrade` page. |
| Frontend services | `frontend/src/service/abstract-persistent-data.service.ts`, `frontend/src/service/attendee.service.ts` | Add vote services and reuse tournament attendee lookup. |
| Menu | `frontend/src/component/main-menu.component.ts` | Add the `Referee upgrade` tournament menu entry. |
| Documentation | `doc/datamodel.md`, `doc/pages.md`, `doc/functions.md` | Update data model, page, persistence, and authorization documentation during implementation. |

## Readiness

Ready for implementation.

## Summary

The feature is specified as a referee upgrade voting workflow for all tournament referee coaches, with public coach votes, a shared panel decision, follow-up assignments, and five workflow or summary tabs.

## Remaining assumptions

- Existing application conventions will determine the maximum comment length and any text sanitization.

## Recommended implementation breakdown

1. Add shared models and Firebase collection constants.
2. Add backend persistence, validation, and authorization for coach and panel votes.
3. Add Angular services, route, menu entry, and the five-tab page.
4. Update data-model, page, function, and permission documentation.

## Recommended checks

- Run shared model, frontend build, and backend tests.
- Verify authorization for referee coaches and rejection of invalid or ineligible writes.
- Verify deterministic document IDs and concurrent update behavior.
- Verify sorting, filters, card layout at narrow and wide widths, comment line splitting, and bullet rendering.
- Verify that inactive attendees' historical votes remain persisted but are absent from active views.
