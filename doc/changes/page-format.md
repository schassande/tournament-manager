# Page layout format

Last updated: 2026-12-04

## Objective

Improve the application page layout by distinguishing standard pages from wide pages and by applying a consistent responsive content width.

## Scope

### In scope

- Define a reusable layout convention for standard pages and wide pages.
- Give standard pages a centered content area with a maximum width of 1200 px.
- Apply the standard-page width convention to both the page content and the top application banner containing the menu icon and page title.
- Keep the layout usable on small screens.
- Identify the existing routes that use the standard layout and the routes that use the wide layout.
- Classify pages 22 and 23 in the numbered route inventory below as wide; classify every other current route as standard.

### Out of scope

- Changes to page business behavior, routing, authorization, persistence, or backend contracts.
- Redesign of the navigation drawer or the visual styling of individual page controls.
- A requirement that wide pages always use the full viewport width; they may use a narrower layout when appropriate.

## Functional requirements

1. The application shall support two page layout categories:
   - **Standard page**: a responsive page that does not require the full viewport width.
   - **Wide page**: a page whose main content benefits from the available viewport width, such as planning pages.
2. A standard page shall use a content region no wider than 1200 px and centered in the available width.
3. The standard-page constraint shall apply consistently to the page content and the entire top application banner, including its background, navigation-menu icon, and page title.
4. On wide pages, both the top banner contents (menu icon and title) and the main page content shall have access to the full available viewport width; individual content blocks may remain narrower if appropriate.
5. The implementation shall preserve responsive behavior when the viewport is narrower than 1200 px.
6. The routes numbered 22 (`/tournament/:tournamentId/referee-planning`) and 23 (`/tournament/:tournamentId/allocation/:tournamentAllocationId/fragment/:fragmentAllocationId`) shall use the wide layout. Every other current route, including route 16 (`/tournament/:tournamentId/game`) and route 21 (`/tournament/:tournamentId/allocation`), shall use the standard layout.

## Business rules

No business rules are changed.

## User interface and workflow

- The existing fixed application toolbar remains the common top banner.
- On wide pages, position the menu icon and title within the available viewport width rather than within the standard 1200 px container.
- The layout mechanism shall use shared CSS classes controlled by the active route on the existing Angular application shell.
- The page category shall follow the active route on navigation and direct entry.

## Data model and persistence

No data model or persistence changes are required.

## Errors, validation, and permissions

No new errors, validation rules, or permissions are required.

## Compatibility and migration

- Existing routes and deep links must continue to work.
- Direct navigation between standard and wide routes must update the layout without requiring a reload.
- Existing page-specific responsive behavior and internal scrolling must remain functional.
- No data migration is required.

## Technical specifications

- Inspect the shared Angular shell in `frontend/src/app/app.component.ts` and `frontend/src/component/main-menu.component.ts`.
- Inspect the route definitions in `frontend/src/app/app.routes.ts` and the page styles under `frontend/src/page/`.
- Mark the selected wide routes with route metadata in `frontend/src/app/app.routes.ts`; treat missing metadata as standard. Read the active leaf route when navigation completes, including initial direct navigation, and apply the corresponding class to the shell content container and the existing toolbar.
- Keep the toolbar fixed at the top. On standard routes, center the entire toolbar, including its background, within a responsive 1200 px maximum width. On wide routes, let it span the available viewport width. Keep the menu icon and title readable on small viewports.
- Put the shared max-width, centering, box sizing, and responsive inline padding rules in `frontend/src/styles.css` (or equivalently shared shell styles). Make the page outlet's content region follow the same class-driven width as the toolbar controls.
- Account for Angular component style encapsulation when applying the shared classes to `MainMenuComponent`; pass the layout state or class through the existing shell rather than depending on a component-local selector reaching across the component boundary.
- Review page-local `max-width`, margins, overflow, and fixed viewport heights, including `frontend/src/page/referee-planning/referee-planning.page.css`, `frontend/src/page/tournament-draw-planning/tournament-draw-planning.page.css`, and `frontend/src/page/tournament-referee-ranking/tournament-referee-ranking.page.css`; remove conflicting width constraints and preserve internal scrolling and available vertical space.
- Constrain the fixed Referee ranking tab panels to the same centered standard-page width; their fixed positioning otherwise escapes the shared route container.
- Constrain the fixed referee list page container to the same centered 1200 px standard-page width; its existing fixed positioning with `left: 0` and `right: 0` otherwise escapes the shared route container.
- The chosen mechanism must allow pages with internal scroll regions to keep their current scrolling behavior.
- The implementation must follow `frontend/AGENTS.md`, including responsive layout, accessibility, JSDoc for reusable contracts, and frontend build verification.

## Acceptance criteria

- Standard pages render their content in a centered region whose maximum width is 1200 px.
- The entire standard-page top banner, including its background and controls, follows the same centered maximum-width convention.
- On every selected wide route, the top banner contents and main page content use the available viewport width.
- Wide pages retain access to the viewport width required by their planning or tabular content.
- Only routes selected by the user from the numbered route inventory receive the wide layout; all other routes receive the standard layout.
- Layouts remain usable without horizontal overflow on narrow viewports, except where an existing data table explicitly requires controlled horizontal scrolling.
- Existing application routes, navigation, and page behavior remain unchanged.
- The frontend builds successfully and relevant layout tests or browser checks pass.

### List of new tests

- Test that direct navigation and route changes assign wide layout only to the selected routes, with standard layout for routes without metadata.
- Add a browser or component-level check for a standard page at viewport widths below and above 1200 px.
- Add a browser or component-level check that a wide planning page keeps its intended wide layout and internal scrolling.

## Open decisions

None. The wide-route list is 22 and 23 in the numbered route inventory below. Every other current route is standard.

| No. | Route | Page | Short description |
|---:|---|---|---|
| 1 | `/admin/draw-types` | Draw types administration | Manage draw type definitions. |
| 2 | `/home` | Home | Application introduction and public tournament links. |
| 3 | `/user/login` | Login | Sign in with email or Google. |
| 4 | `/user/create` | Create an account | Register a user account. |
| 5 | `/user/account-validation-required` | Account validation required | Explain email verification after registration. |
| 6 | `/user/:id` | User profile | Edit personal details and delete an account. |
| 7 | `/tournament` | List of tournaments | Browse, filter, and manage tournaments. |
| 8 | `/tournament/create` | Create tournament | Create a tournament with the wizard. |
| 9 | `/tournament/:tournamentId/draw-designer` | Draw Designer | Configure tournament draw structures. |
| 10 | `/tournament/:tournamentId/home` | Tournament home | Display the tournament landing page. |
| 11 | `/tournament/:tournamentId/edit` | Edit tournament | Edit tournament settings, fields, days, and teams. |
| 12 | `/tournament/:tournamentId/referee` | Referees of the tournament | Manage tournament referees and availability. |
| 13 | `/tournament/:tournamentId/coach` | Referee Coaches of the tournament | Manage referee coaches and their details. |
| 14 | `/tournament/:tournamentId/referee-upgrade` | Referee upgrade | Manage upgrade votes and follow-up. |
| 15 | `/tournament/:tournamentId/basic-ranking` | Referee ranking | Configure and compare referee rankings. |
| 16 | `/tournament/:tournamentId/game` | Tournament games | Edit the match program by day. |
| 17 | `/tournament/:tournamentId/manage-score` | Manage scores | Enter and manage match scores. |
| 18 | `/tournament/:tournamentId/draw-planning` | Draw match planning | Organize match planning in the draw. |
| 19 | `/draw/:tournamentId` | View draw | View the tournament draw. |
| 20 | `/tournament/:tournamentId/fit-import` | FIT import | Import tournament data from FIT. |
| 21 | `/tournament/:tournamentId/allocation` | Referees & Coaches Allocations | Manage tournament allocation sets. |
| 22 | `/tournament/:tournamentId/referee-planning` | Referee planning | View referee and coach planning. |
| 23 | `/tournament/:tournamentId/allocation/:tournamentAllocationId/fragment/:fragmentAllocationId` | Referees & Coaches Allocation | Edit an allocation fragment. |

### Decisions made during analysis

- 2026-12-04: The user initially selected the two planning routes as wide, then reopened the route classification. This earlier choice is superseded pending the new numbered selection.
- 2026-12-04: The user selected full available width for the menu icon and title in the top banner on the two wide pages.
- 2026-12-04: The user selected shared CSS classes controlled by the active route on the existing Angular shell, without a dedicated layout component.
- 2026-12-04: The user selected routes 16, 21, and 22 as wide and requested clarification about route 23 before finalizing the mapping.
- 2026-12-04: The user replaced route 21 with route 23. The final wide routes are 16, 22, and 23; route 21 is standard.
- 2026-12-04: The user subsequently reclassified route 16 (the game list) as standard. Routes 22 and 23 are the current wide routes.

## Spec analysis

### Readiness

Ready for implementation.

### Verified impacts

| Area | Evidence | Expected impact |
|---|---|---|
| Application shell | `frontend/src/app/app.component.ts` renders the fixed menu above `router-outlet`; `frontend/src/component/main-menu.component.ts` owns the top toolbar | Add or adapt a shared width container without changing navigation behavior |
| Routing | `frontend/src/app/app.routes.ts` defines the current page categories and planning routes | Map routes to standard or wide layout |
| Existing styling | `frontend/src/styles.css` contains only a basic `.application-page` rule; several pages define their own `.page` or planning styles | Consolidate or override width rules carefully |
| Internal scrolling | `frontend/src/page/referee-planning/referee-planning.page.css` and `frontend/src/page/tournament-draw-planning/tournament-draw-planning.page.css` use viewport-height and overflow rules | Preserve those regions when adding horizontal layout containers |
| Documentation | `doc/pages.md` documents the current pages and explicitly describes planning pages with internal scrolling | Review and update page-layout documentation after the implementation |

### Remaining assumptions

- The 1200 px limit applies to the outer usable layout container; responsive inline padding is included via `box-sizing: border-box`.

### Recommended implementation breakdown

1. Mark routes 22 and 23 as wide, then add route-driven layout classes to the existing shell and toolbar.
2. Introduce the shared responsive width and padding convention in CSS.
3. Migrate affected page-level width rules while preserving internal table scrolling.
4. Update `doc/pages.md` and verify the frontend build and layout behavior.

### Recommended checks

- Check representative standard pages on narrow, medium, and wide viewports.
- Check the standard game page and the wide referee planning and allocation fragment pages for internal scroll and table usability.
- Check the fixed toolbar alignment with the page content.
- Verify that no route, permission, or persisted data behavior changes.
