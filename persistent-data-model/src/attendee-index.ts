import { Attendee } from './tournament';
import { AttendeeRole, isReferee } from './person';

/** Server-owned deterministic tournament/email lookup; never stores copied roles. */
export interface AttendeeIndex { attendeeId: string; }

/** Collection containing the tournament/email identity index. */
export const colAttendeeIndex = 'attendee-index';

/** Canonical email used for identity matching; does not rewrite dots or plus suffixes. */
export function normalizeIdentityEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Escapes path and compound-key delimiters in a collision-free order. */
export function identityKeyComponent(value: string): string {
  return value.replace(/%/g, '%25').replace(/\//g, '%2F').replace(/:/g, '%3A');
}

/** Returns the index document ID; callers validate Firestore size limits. */
export function attendeeIndexId(tournamentId: string, email: string): string {
  return `${identityKeyComponent(tournamentId)}:${identityKeyComponent(normalizeIdentityEmail(email))}`;
}

/** Roles that confer referee-coach eligibility, including combined roles. */
export const attendeeCoachRoles: readonly AttendeeRole[] = ['Coach', 'CoachReferee', 'PlayerCoach', 'PlayerCoachReferee'];

/** Removes coaching duties while preserving the player's referee participation in combined roles. */
export function rolesWithoutCoach(roles: readonly AttendeeRole[]): AttendeeRole[] {
  const remaining = roles.filter(role => role !== 'Coach' && role !== 'CoachReferee').map(role => {
    if (role === 'PlayerCoach') return 'Player';
    if (role === 'PlayerCoachReferee') return 'PlayerReferee';
    return role;
  });
  return [...new Set(remaining)];
}

/** Reconstructs referee participation for older roster rows that only stored the query flags. */
export function refereeRosterRoles(attendee: Attendee): AttendeeRole[] {
  const roles = attendee.roles ?? [];
  if (!attendee.isReferee || roles.some(isReferee)) return roles;
  return [...roles, attendee.isPlayer ? 'PlayerReferee' : 'Referee'];
}

/** Removes referee participation while retaining the player and coach parts of combined roles. */
export function rolesWithoutReferee(roles: readonly AttendeeRole[]): AttendeeRole[] {
  const remaining = roles.filter(role => role !== 'Referee').map(role => {
    if (role === 'PlayerReferee') return 'Player';
    if (role === 'PlayerCoachReferee') return 'PlayerCoach';
    return role;
  });
  return [...new Set(remaining)];
}

/** Supported persisted attendee roles. */
export const attendeeRoles: readonly AttendeeRole[] = [
  'Referee', 'Player', 'PlayerCoach', 'PlayerReferee', 'CoachReferee', 'Coach', 'PlayerCoachReferee',
  'RefereeManager', 'RefereeUpgradeManager', 'RefereeRankManager', 'RefereeCoachLeader', 'TournamentManager',
  'GameAllocator', 'ResultManager',
];

/** Derives query/UI flags from authoritative roles; clients cannot assign independent privileges. */
export function attendeeRoleFlags(roles: readonly AttendeeRole[]): Pick<Attendee,
  'isPlayer' | 'isReferee' | 'isRefereeCoach' | 'isTournamentManager'> {
  return {
    isPlayer: roles.some(role => ['Player', 'PlayerCoach', 'PlayerReferee', 'PlayerCoachReferee'].includes(role)),
    isReferee: roles.some(role => ['Referee', 'PlayerReferee', 'PlayerCoachReferee'].includes(role)),
    isRefereeCoach: roles.some(role => attendeeCoachRoles.includes(role)),
    isTournamentManager: roles.includes('TournamentManager'),
  };
}
