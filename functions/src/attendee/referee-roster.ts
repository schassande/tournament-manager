import { isDeepStrictEqual } from 'node:util';
import { Attendee, AttendeeRole, isReferee, normalizeIdentityEmail, refereeRosterRoles,
  attendeeCoachRoles, rolesWithoutCoach, rolesWithoutReferee } from '../persistent-data-model';

/** Compares role membership independently of array ordering. */
function sameRoles(left: AttendeeRole[], right: AttendeeRole[]): boolean {
  return isDeepStrictEqual(new Set(left), new Set(right));
}

/** Allows referee managers to edit referees and panel chairs to edit either referees or coaches. */
export function canEditRoster(roles: AttendeeRole[], previous?: Attendee, next?: Attendee): boolean {
  const isPanelChair = roles.includes('RefereeCoachLeader');
  return ((isPanelChair || roles.includes('RefereeManager')) && isRefereeRosterEdit(previous, next))
    || (isPanelChair && isCoachRosterEdit(previous, next));
}

/** Fields that the referee editor can change, including the flags derived by prepareAttendee. */
const rosterFields = new Set([
  'id', 'tournamentId', 'lastChange', 'roles', 'isReferee', 'isPlayer', 'isRefereeCoach', 'isTournamentManager',
  'person', 'player', 'referee', 'unavailabilities',
]);

/** Selects fields that a referee roster edit must preserve, including fields introduced by future clients. */
function protectedFields(row?: Attendee): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row ?? {}).filter(([key]) => !rosterFields.has(key)));
}

/** Checks coach roster writes against the stored coach's other duties, identity and unrelated data. */
export function isCoachRosterEdit(previous?: Attendee, next?: Attendee): boolean {
  if (previous && !previous.isRefereeCoach && !previous.roles?.some(role => attendeeCoachRoles.includes(role))) {
    return false;
  }
  const remaining = rolesWithoutCoach(previous?.roles ?? []);
  if (!next) return !!previous && !remaining.length;
  if (!sameRoles(remaining, rolesWithoutCoach(next.roles))) return false;
  if (!next.isRefereeCoach && !(previous && remaining.length)) return false;
  if (remaining.length && (normalizeIdentityEmail(previous?.person?.email ?? '') !== (next.person?.email ?? '')
    || previous?.person?.personId !== next.person?.personId)) return false;
  const before = protectedFields(previous);
  const after = protectedFields(next);
  delete before.refereeCoach;
  delete after.refereeCoach;
  return isDeepStrictEqual(before, after) && isDeepStrictEqual(previous?.referee, next.referee)
    && isDeepStrictEqual(previous?.player, next.player);
}

/**
 * Checks a referee roster edit against the attendee's persisted roles and protected fields.
 * An absent previous record denotes creation, and an absent next record denotes deletion.
 */
export function isRefereeRosterEdit(previous?: Attendee, next?: Attendee): boolean {
  const storedRoles = previous ? refereeRosterRoles(previous) : [];
  if (previous && !storedRoles.some(isReferee)) return false;
  const remaining = rolesWithoutReferee(storedRoles);
  if (!next) return !!previous && remaining.length === 0;

  if (!isDeepStrictEqual(protectedFields(previous), protectedFields(next))) return false;
  // A change of email or account on a mixed-role referee could transfer the other role's authority.
  const otherRoles = remaining.filter(role => role !== 'Player');
  if (otherRoles.length && (normalizeIdentityEmail(previous?.person?.email ?? '') !== (next.person?.email ?? '')
    || previous?.person?.personId !== next.person?.personId)) return false;

  if (!next.isReferee) return !!previous && remaining.length > 0 && sameRoles(remaining, next.roles);
  return sameRoles(otherRoles, rolesWithoutReferee(next.roles).filter(role => role !== 'Player'));
}
