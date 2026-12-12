import * as admin from 'firebase-admin';
import { HttpsError } from 'firebase-functions/v2/https';
import { requireDocumentId } from '../identity/authorization';
import {
  Attendee, isManagerRole, isRefereeCoach, ManagerAssignment, normalizeIdentityEmail, Person, requiresRefereeCoach, requiresDrawDesigner, Tournament,
} from '../persistent-data-model';

/** Builds only the fields editable by the Managers tab, using the current stored participant as the base. */
export async function applyManagerAssignment(tx: admin.firestore.Transaction, command: ManagerAssignment,
  id: string, previous?: Attendee): Promise<Attendee> {
  if (previous && previous.lastChange !== command.lastChange) {
    throw new HttpsError('aborted', 'This attendee has changed. Reopen their card to edit the latest version.');
  }
  const base: Attendee = previous ?? { id, tournamentId: command.tournamentId, lastChange: 0,
    roles: [], isTournamentManager: false, isPlayer: false, isReferee: false, isRefereeCoach: false };
  const otherRoles = (base.roles ?? []).filter(role => !isManagerRole(role));
  const edit = command.edit;
  if (edit === null && previous) return { ...base, id, roles: otherRoles };
  if (!edit || !Array.isArray(edit.roles) || !edit.roles.length || !edit.roles.every(isManagerRole)) {
    throw new HttpsError('invalid-argument', 'Select at least one management role.');
  }
  const person = await managerIdentity(tx, edit, previous?.person);
  return { ...base, id, person, roles: [...otherRoles, ...edit.roles] };
}

/** Reads linked identity from its account, or validates the three editable identity fields. */
async function managerIdentity(tx: admin.firestore.Transaction, edit: NonNullable<ManagerAssignment['edit']>,
  previous?: Attendee['person']): Promise<NonNullable<Attendee['person']>> {
  const personId = edit.personId || previous?.personId;
  if (personId) {
    requireDocumentId(personId);
    if (previous?.personId && previous.personId !== personId) {
      throw new HttpsError('invalid-argument', 'The linked account cannot be changed here.');
    }
    const profile = (await tx.get(admin.firestore().collection('person').doc(personId))).data() as Person | undefined;
    if (!profile && previous?.personId === personId && previous) return previous;
    if (!profile) throw new HttpsError('not-found', 'The selected account no longer exists.');
    if (previous && !previous.personId && previous.email &&
      normalizeIdentityEmail(previous.email) !== normalizeIdentityEmail(profile.email)) {
      throw new HttpsError('invalid-argument', 'The selected account belongs to another email.');
    }
    return { ...previous, personId, firstName: profile.firstName, lastName: profile.lastName,
      shortName: profile.shortName, email: profile.email, countryId: profile.countryId, regionId: profile.regionId };
  }
  if (typeof edit.firstName !== 'string' || !edit.firstName.trim() || typeof edit.lastName !== 'string' ||
    !edit.lastName.trim() || typeof edit.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(edit.email.trim())) {
    throw new HttpsError('invalid-argument', 'Enter a first name, last name and valid email.');
  }
  return { shortName: '', countryId: '', regionId: '', ...previous, firstName: edit.firstName.trim(),
    lastName: edit.lastName.trim(), email: normalizeIdentityEmail(edit.email) };
}

/** Requires a coach role on the stored attendee for new coach-dependent management grants, preserving legacy assignments. */
export function validateCoachDependentGrants(next: Attendee, previous?: Attendee): void {
  if (next.roles.some(role => requiresRefereeCoach(role) && !previous?.roles?.includes(role)) &&
    !(previous?.roles?.some(isRefereeCoach) && next.roles.some(isRefereeCoach))) {
    throw new HttpsError('failed-precondition',
      'Assign this attendee a referee coach role in this tournament before granting this management role.');
  }
}

/** Checks newly granted draw roles against the module configuration read by the transaction. */
export function validateDrawRoles(tournament: Tournament, next: Attendee, previous?: Attendee): void {
  if (!tournament.enablesModules?.includes('DRAW_DESIGNER') &&
    next.roles.some(role => requiresDrawDesigner(role) && !previous?.roles?.includes(role))) {
    throw new HttpsError('failed-precondition', 'Enable Draw Designer before assigning games or result management.');
  }
}

/** Maintains manager display metadata from authoritative attendee roles and guards against revoking the last manager. */
export async function updateManagerMetadata(tx: admin.firestore.Transaction, actorEmail: string,
  next: Attendee, previous?: Attendee): Promise<void> {
  const wasManager = previous?.roles?.includes('TournamentManager');
  const isManager = next.roles.includes('TournamentManager');
  if (!wasManager && !isManager) return;
  const email = normalizeIdentityEmail(next.person?.email ?? '');
  const oldEmail = normalizeIdentityEmail(previous?.person?.email ?? '');
  if (wasManager && oldEmail === actorEmail && (!isManager || email !== oldEmail)) {
    throw new HttpsError('failed-precondition', 'You cannot remove your own tournament management access.');
  }
  if (isManager && !email) throw new HttpsError('invalid-argument', 'Tournament managers need an email.');
  const db = admin.firestore();
  const rows = await tx.get(db.collection('attendee').where('tournamentId', '==', next.tournamentId)
    .select('roles', 'person.email'));
  const managers = new Map<string, string>();
  for (const row of rows.docs) {
    if (row.id !== next.id && row.get('roles')?.includes('TournamentManager')) {
      managers.set(row.id, normalizeIdentityEmail(row.get('person.email') ?? ''));
    }
  }
  if (isManager) managers.set(next.id, email);
  if (!managers.size) throw new HttpsError('failed-precondition', 'At least one tournament manager is required.');
  tx.update(db.collection('tournament').doc(next.tournamentId), { managerAttendeeIds: [...managers.keys()],
    managerEmails: [...new Set(managers.values())].filter(Boolean) });
}
