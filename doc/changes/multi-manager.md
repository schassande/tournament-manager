# Tournament manager and specialist role assignments

Last updated: 2026-12-12

## Objective

Use the Managers tab on the tournament edit page to assign tournament management, game allocation, result management, referee coach leadership, referee management, referee upgrades and referee ranking to attendees, including people who have no application account.

## Scope

### In scope

Person lookup, manager cards, attendee creation, role editing and removal, validation, attendee email indexing and tournament manager metadata.

### Out of scope

Creating a Person from this workflow. Account registration and the permissions each role grants elsewhere in the application retain their existing behavior.

## Functional requirements

- List each attendee holding at least one of the managed roles once, even when they hold several roles.
- Search both registered people and current tournament attendees by words in their first name, last name, short name or email. Accept an email address as search text. Show each matching identity once in the suggestions, including attendees who have no management role yet.

| Search result | Action on selection |
| --- | --- |
| Person who has not joined this tournament | Open the creation dialog with the Person's read-only identity. Create a linked attendee on save. |
| Person already attending this tournament | Open the existing attendee by ID with the Person's read-only identity and the attendee's current roles. |
| Tournament attendee without a Person | Open the existing attendee by ID with their editable identity and current roles. Saving updates the same attendee. |

- Provide a separate Create manager action to enter a first name, last name and email and create an attendee with no personId.
- Allow multiple specialist roles. Use the following labels for both the checkboxes and the role badges on manager cards.

| Display label | Stored value in `Attendee.roles` |
| --- | --- |
| Tournament manager | `TournamentManager` |
| Games manager | `GameAllocator` |
| Result manager | `ResultManager` |
| Panel Chair | `RefereeCoachLeader` |
| Referee manager | `RefereeManager` |
| Referee upgrade manager | `RefereeUpgradeManager` |
| Referee ranking manager | `RefereeRankManager` |

## Business rules

- A new `RefereeCoachLeader`, `RefereeUpgradeManager` or `RefereeRankManager` assignment requires the attendee to already hold `CoachReferee` or its alias `Coach` in the same tournament. A Person profile or a coaching role in another tournament does not satisfy this prerequisite.
- When creating an attendee, preselect Tournament manager for both manual entry and selection of a Person who has not joined the tournament. The organizer can clear it before saving. When editing an existing attendee, initialize the checkboxes from their stored roles, including when assigning their first management role.
- Games manager and Result manager can only be assigned when `DRAW_DESIGNER` is enabled. Disabling the module preserves existing assignments in `Attendee.roles`. While it is disabled, hide both role labels on manager cards and omit their checkboxes from the dialog. Saving edits to visible fields preserves the hidden roles. Re-enabling the module shows the retained assignments again. Panel Chair has no module prerequisite.
- Selecting Tournament manager disables all specialist checkboxes and preserves their checked states. Saving adds `TournamentManager` to the selected roles. If an organizer later clears Tournament manager, the specialist roles remain selected and assigned unless explicitly removed.
- At least one management role is required to save the dialog. A tournament must always retain at least one TournamentManager. A current tournament manager cannot revoke their own tournament management role, including by editing their card.
- Removing a manager requires PrimeNG confirmation. Remove management assignments from the attendee and preserve their other participation, roles and references, following the existing attendee retention rule.

## User interface and workflow

1. Place the combined Person and attendee autocomplete beside the Create manager button, above the list of manager cards.
2. On each card show first and last name on the left of the header and a trash action on the right. Show email and the linked-account icon used on tournament-referee on the first content line. Below the email, display one PrimeNG Badge per visible management role, using its display label.
3. Activating a card opens the editor. Its trash action opens the confirmation independently. The confirmation's Remove button uses PrimeNG's `danger` severity. Canceling either dialog leaves the saved data intact.
4. For a linked attendee, display first name, last name and email from Person as read-only. For an unlinked attendee, make all three fields editable. Provide role checkboxes and Create or Save plus Cancel.
5. In both creation and editing, mark the three roles that require a referee coach with an asterisk when the attendee lacks the prerequisite. Disable their checkboxes and show one shared warning at the bottom of the dialog, explaining the asterisk. For eligible coaches, omit the asterisks and warning.

## Data model and persistence

- Store management assignments in Attendee.roles. The existing model puts the optional link in Attendee.person.personId and the tournament identity fields under Attendee.person.
- Use the existing server attendee save function for creation and updates, including removal of management assignments. Derive role flags from the resulting roles and preserve unrelated attendee fields.
- Keep Tournament.managerAttendeeIds and Tournament.managerEmails synchronized with the attendees holding TournamentManager. Include each attendee ID and normalized email once. A specialist role alone does not qualify for these arrays.
- Email uniqueness for attendees is scoped to the tournament. An edit may retain the attendee's own email. Person email uniqueness applies across accounts.

## Errors, validation, and permissions

- For manual entry require nonblank first and last names, a valid email address and at least one selected management role. Reject an email belonging to a Person or another attendee in this tournament. For a linked Person require at least one role.
- Surface a rejected save in the dialog and keep the form available for correction. The backend must enforce validation, module eligibility and protection against self-removal and loss of the last tournament manager, including concurrent edits.
- When a save adds any coach-dependent role, check the attendee's previously persisted roles in the transaction. Reject the grant if neither qualifying role is present, including if coach eligibility changed after the dialog opened. This prerequisite applies to new grants and does not revoke a previously stored assignment during an unrelated edit.
- Preserve the existing management authorization through the verified user's indexed TournamentManager assignment or platform administrator status. Identify the acting attendee independently of an optional Person link.

## Compatibility and migration

Editing management assignments preserves unrelated stored roles, including the former identifiers `RefereeUpgrade` and `RefereeRanker`. The three new assignments use their explicit manager identifiers.

Existing tournament managers, specialists and attendees with unrelated roles must remain usable. The previous email-entry UI could create unlinked managers with empty names. Keep these records visible by email and allow their names to be completed when edited. For a stored personId whose account has since been deleted, retain the attendee and its stored identity as a display fallback.

The current data model defines the tournament manager arrays as display metadata. Opening the tab must never grant roles from legacy email lists. The earlier workflow in doc/changes/tournament-manager.md predates indexed authorization.

## Technical specifications

| Area | Behavior before implementation | Implementation impact |
| --- | --- | --- |
| Managers tab | In frontend/src/page/tournament-edit.page.ts, loadManagers uses findTournamentManager and saveManagerData writes the tournament and attendee separately. | Load attendees for the tournament and filter on the managed role set. Replace the email row with the autocomplete, cards and dialog. Avoid writing a stale tournament object over updated manager metadata. |
| Identity and presentation | frontend/src/service/person.service.ts provides PersonService.search and supports older profiles without Person.search. frontend/src/service/attendee.service.ts provides findByTournament. frontend/src/page/tournament-referee.page.ts uses the pi-user linked-account-icon beside an email. | Combine Person matches with attendees from the current tournament. Match membership by personId or, where a link is missing, by nonempty normalized email. Carry the existing attendee ID in the combined suggestion. Keep people with identical names and distinct identities separate. Build cards from attendees keyed by attendee ID. |
| Roles and module | persistent-data-model/src/person.ts defines attendee roles. persistent-data-model/src/attendee-index.ts derives isTournamentManager from roles. Module settings are stored in Tournament.enablesModules. | Use managerRoleLabels for editable roles and badge labels. Check module prerequisites at save time. |
| Save and index | In functions/src/attendee/mutations.ts, prepareIndexMutation rejects a tournament email collision, while resolvePersonLink automatically links a matching account. saveAttendeeHandler currently writes the attendee and index only. | Distinguish manual entry from explicit Person selection in the existing save contract so manual entry can reject an account collision. Preserve other attendee callers' account-linking behavior. Apply management changes against current stored roles and synchronize the tournament metadata in the transaction, including email changes and demotions. |
| Documentation and tests | doc/datamodel.md and doc/changes/attendee-index.md describe indexed authorization and tournament-scoped email uniqueness. doc/functions.md documents the current save contract. tests/firestore/attendee-index.test.cjs covers the index. | The authorization and uniqueness documentation remains accurate. Update the callable documentation and the Managers tab workflow when implemented. |

## Acceptance criteria

- Each referee management role can be assigned independently or combined with the others. Reopening the participant shows the saved selections and one badge per assigned role. Removing a management role preserves the other assignments and participation roles.

- Opening either attendee creation path shows Tournament manager checked. Clearing it enables eligible specialist choices. Canceling creates no assignment. Opening an existing attendee never adds a default role.
- With Tournament manager unchecked, an attendee with either `CoachReferee` or `Coach` can select Panel Chair. For a new attendee or an attendee without either role, Panel Chair stays visible and disabled with the prerequisite warning, even after Tournament manager is unchecked.
- Selecting a Person opens their read-only identity and saving updates a single tournament attendee. Manual creation without an account produces an indexed, unlinked attendee and creates no Person.
- Given one match from each of the three categories, the autocomplete shows exactly three suggestions. Selecting the unlinked attendee and assigning two management roles keeps their attendee ID and produces one manager card. Reopening the tab still shows one card for that attendee.
- After reload, each manager has one card with their identity and roles. Editing an attendee preserves roles outside the editor's scope.
- Role selection follows the confirmed checkbox and module rules. Invalid or duplicate manual identities produce no partial writes.
- Given an attendee holding Games manager and Panel Chair, disabling `DRAW_DESIGNER` leaves only Panel Chair visible on their card. Editing their name while the module is disabled and then re-enabling it shows both assignments again.
- Given a Panel Chair, adding Tournament manager and reopening the editor shows both roles checked, with Panel Chair disabled. After another authorized organizer clears Tournament manager and saves, the attendee still holds `RefereeCoachLeader`.
- An authorized promotion, demotion or email change leaves the attendee, email index and both tournament manager arrays consistent. A canceled or prohibited removal leaves all records intact.

### List of new tests

- Verify the default in both creation paths, retention of stored roles on edit, and the Panel Chair checkbox and warning for each qualifying role and for an ineligible attendee. Verify a server request cannot newly grant Panel Chair without the persisted prerequisite, including when the client submits a coach role in the same request.
- UI cases for identity search across all four fields and all three categories, one suggestion for a Person with a matching attendee, distinct results for namesakes, promotion of an unlinked attendee, one card per multi-role attendee, module gating, and confirmation or cancellation.
- Server cases for an existing Person during manual entry, duplicate tournament email, retention of the attendee's own email, and the same attendee email in different tournaments.
- Transaction cases for promotion, email change, removal of management roles while retaining other roles, self-demotion and concurrent attempts to remove the last managers.

## Open decisions

The manager editor, its transactional save contract, the Panel Chair coaching prerequisite and the Tournament manager creation default are implemented.
