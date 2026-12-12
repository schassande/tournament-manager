import { AttendeeRole } from './person';

/** Attendee roles editable from the Managers tab, in display order. */
export const managerRoleLabels = {
  TournamentManager: 'Tournament manager',
  GameAllocator: 'Games manager',
  ResultManager: 'Result manager',
  RefereeCoachLeader: 'Panel Chair',
  RefereeManager: 'Referee manager',
  RefereeUpgradeManager: 'Referee upgrade manager',
  RefereeRankManager: 'Referee ranking manager',
} as const;

/** One management assignment on a tournament attendee. */
export type ManagerRole = keyof typeof managerRoleLabels;

/** Identifies roles owned by the manager editor. */
export function isManagerRole(role: AttendeeRole): role is ManagerRole {
  return Object.prototype.hasOwnProperty.call(managerRoleLabels, role);
}

/** Management roles that require prior referee coaching duties in the tournament. */
export function requiresRefereeCoach(role: AttendeeRole): boolean {
  return role === 'RefereeCoachLeader' || role === 'RefereeUpgradeManager' || role === 'RefereeRankManager';
}

/** Draw-dependent assignments remain stored while the module is disabled. */
export function requiresDrawDesigner(role: AttendeeRole): boolean {
  return role === 'GameAllocator' || role === 'ResultManager';
}

/** Manager editor command for saveAttendee. Existing attendees carry the revision displayed by the editor. */
export interface ManagerAssignment {
  tournamentId: string;
  attendeeId?: string;
  lastChange?: number;
  edit: { roles: ManagerRole[]; personId?: string; firstName: string; lastName: string; email: string } | null;
}
