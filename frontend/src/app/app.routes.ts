import { Routes } from '@angular/router';
import { AuthGuard } from './auth-guard';

export const routes: Routes = [
  {
    path: 'admin/draw-types',
    loadComponent: () => import('../page/admin-draw-types/admin-draw-types.page').then((m) => m.AdminDrawTypesPage),
    data: { title: 'Draw types administration' },
    canActivate: [AuthGuard],
  },
  {
    path: 'home',
    loadComponent: () => import('../page/home/home.page').then((m) => m.HomeComponent),
    data: { title: 'Touch Tournament Manager' },
    pathMatch: 'full',
  },

  {
    path: 'user/login',
    loadComponent: () => import('../page/user-login.page').then((m) => m.UserLoginComponent),
    data: { title: 'Login' },
    pathMatch: 'full',
  },
  {
    path: 'user/create',
    loadComponent: () => import('../page/user-create/user-create.page').then((m) => m.default),
    data: { title: 'Create an account' },
    pathMatch: 'full',
  },
  {
    path: 'user/account-validation-required',
    loadComponent: () =>
      import('../page/account-validation-required/account-validation-required.page').then(
        (m) => m.AccountValidationRequiredComponent,
      ),
    data: { title: 'Account validation required' },
    pathMatch: 'full',
  },

  {
    path: 'user/:id',
    loadComponent: () => import('../page/user-profile/user-profile.page').then((m) => m.UserProfilePage),
    data: { title: 'User profile' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament',
    loadComponent: () => import('../page/tournament-list/tournament-list.page').then((m) => m.TournamentListComponent),
    data: { title: 'List of tournaments' },
  },
  {
    path: 'tournament/create',
    loadComponent: () =>
      import('../page/tournament-wizard/tournament-wizard.page').then((m) => m.TournamentWizardComponent),
    data: { title: 'Create tournament' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/draw-designer',
    loadComponent: () =>
      import('../page/tournament-draw-designer/tournament-draw-designer.page').then(
        (m) => m.TournamentDrawDesignerPage,
      ),
    data: { title: 'Draw Designer' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/home',
    loadComponent: () => import('../page/tournament-home/tournament-home.page').then((m) => m.TournamentHomeComponent),
    data: { title: 'Tournament home' },
  },
  {
    path: 'tournament/:tournamentId/edit',
    loadComponent: () => import('../page/tournament-edit.page').then((m) => m.TournamentEditComponent),
    data: { title: 'Edit tournament' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/referee',
    loadComponent: () => import('../page/tournament-referee.page').then((m) => m.TournamentRefereeComponent),
    data: { title: 'Referees of the tournament' },
    canActivate: [AuthGuard],
    pathMatch: 'full',
  },
  {
    path: 'tournament/:tournamentId/coach',
    loadComponent: () =>
      import('../page/tournament-referee-coach/tournament-referee-coach.page').then(
        (m) => m.TournamentRefereeCoachComponent,
      ),
    data: { title: 'Referee Coaches of the tournament' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/referee-upgrade',
    loadComponent: () =>
      import('../page/tournament-referee-upgrade.page').then((m) => m.TournamentRefereeUpgradeComponent),
    data: { title: 'Referee upgrade' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/basic-ranking',
    loadComponent: () =>
      import('../page/tournament-referee-ranking/tournament-referee-ranking.page').then(
        (m) => m.TournamentRefereeRankingComponent,
      ),
    data: { title: 'Referee ranking' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/game',
    loadComponent: () =>
      import('../page/tournament-games/tournament-games.page').then((m) => m.TournamentGamesComponent),
    data: { title: 'Tournament games' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/manage-score',
    loadComponent: () =>
      import('../page/tournament-manage-score/tournament-manage-score.page').then((m) => m.TournamentManageScorePage),
    data: { title: 'Manage scores' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/draw-planning',
    loadComponent: () =>
      import('../page/tournament-draw-planning/tournament-draw-planning.page').then(
        (m) => m.TournamentDrawPlanningPage,
      ),
    data: { title: 'Draw match planning', layout: 'wide' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/draw',
    loadComponent: () => import('../page/draw-view/draw-view.page').then((m) => m.DrawViewPage),
    data: { title: 'View draw' },
  },
  {
    path: 'tournament/:tournamentId/fit-import',
    loadComponent: () => import('../page/tournament-fit-import.page').then((m) => m.TournamentFitImportComponent),
    data: { title: 'FIT import' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/allocation',
    loadComponent: () =>
      import('../page/tournament-referees-allocations.page').then((m) => m.TournamentRefereesAllocationsComponent),
    data: { title: 'Referees & Coaches Allocations' },
    canActivate: [AuthGuard],
  },
  {
    path: 'tournament/:tournamentId/referee-planning',
    loadComponent: () =>
      import('../page/referee-planning/referee-planning.page').then((m) => m.RefereePlanningComponent),
    data: { title: 'Referee planning', layout: 'wide' },
  },
  {
    path: 'tournament/:tournamentId/allocation/:tournamentAllocationId/fragment/:fragmentAllocationId',
    loadComponent: () =>
      import('../page/tournament-referees-allocation.page').then((m) => m.TournamentRefereesAllocationComponent),
    data: { title: 'Referees & Coaches Allocation', layout: 'wide' },
    canActivate: [AuthGuard],
  },

  { path: '', redirectTo: '/home', pathMatch: 'full' },
];
