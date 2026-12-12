import * as admin from 'firebase-admin';
import { CallableRequest, HttpsError } from 'firebase-functions/v2/https';
import { Attendee, attendeeIndexId, attendeeRoleFlags, attendeeRoles, colAttendeeIndex,
  identityKeyComponent, ManagerAssignment, normalizeIdentityEmail, requiresDrawDesigner } from '../persistent-data-model';
import { authorizeTournamentMutation, requireDocumentId, verifiedIdentity } from '../identity/authorization';
import { isCoachRosterEdit, isRefereeRosterEdit } from './referee-roster';
import { applyManagerAssignment, updateManagerMetadata, validateDrawRoles, validateCoachDependentGrants } from './manager-assignment';

/** The existing full-document save and the scoped Managers tab command share one transactional endpoint. */
export type SaveAttendeeRequest = { attendee: Attendee } | { manager: ManagerAssignment };
/** Request identifying an attendee to delete. */
export interface DeleteAttendeeRequest { id: string; }

/** Validates the attendee contract and derives role flags. Scoped manager edits may retain roles read from storage. */
export function prepareAttendee(input: Attendee, retainedRoles: readonly string[] = []): Attendee {
  if (!input || typeof input !== 'object' || !Array.isArray(input.roles)
    || input.roles.some(role => !attendeeRoles.includes(role) && !retainedRoles.includes(role))) {
    throw new HttpsError('invalid-argument', 'Valid attendee roles are required.');
  }
  requireDocumentId(input.tournamentId);
  if (input.id) requireDocumentId(input.id);
  if (input.person !== undefined && (!input.person || typeof input.person !== 'object')) {
    throw new HttpsError('invalid-argument', 'Invalid attendee person.');
  }
  if (input.person && ['firstName', 'lastName', 'shortName', 'regionId', 'countryId']
    .some(key => typeof (input.person as unknown as Record<string, unknown>)[key] !== 'string')) {
    throw new HttpsError('invalid-argument', 'Attendee identity fields must be strings.');
  }
  if (input.person?.email !== undefined && typeof input.person.email !== 'string') {
    throw new HttpsError('invalid-argument', 'Invalid attendee email.');
  }
  const roles = [...new Set(input.roles)];
  const attendee = { ...input, roles, ...attendeeRoleFlags(roles), lastChange: Date.now() };
  if (input.person) attendee.person = { ...input.person,
    ...(input.person.email !== undefined ? { email: normalizeIdentityEmail(input.person.email) } : {}) };
  const email = attendee.person?.email;
  if (email && (!/^[^\s@]+@[^\s@]+$/.test(email)
    || Buffer.byteLength(attendeeIndexId(attendee.tournamentId, email), 'utf8') > 1500)) {
    throw new HttpsError('invalid-argument', 'Invalid or oversized attendee email.');
  }
  return attendee;
}

/** Resolves a current account inside the mutation transaction; validates changed explicit links. */
export async function resolvePersonLink(tx: admin.firestore.Transaction, attendee: Attendee,
  previous?: Attendee): Promise<void> {
  if (!attendee.person) return;
  const db = admin.firestore();
  const email = attendee.person.email || '';
  const supplied = attendee.person.personId;
  const changed = supplied && supplied !== previous?.person?.personId;
  if (changed) {
    requireDocumentId(supplied);
    const person = await tx.get(db.collection('person').doc(supplied));
    if (!person.exists || normalizeIdentityEmail(person.data()?.email || '') !== email) {
      throw new HttpsError('invalid-argument', 'The linked Person must have the attendee email.');
    }
  }
  if (!email) {
    delete attendee.person.personId;
    return;
  }
  const lookup = await tx.get(db.collection('email_personid').doc(identityKeyComponent(email)));
  const personId: unknown = lookup.data()?.personId;
  if (typeof personId === 'string') {
    const person = await tx.get(db.collection('person').doc(personId));
    if (person.exists && normalizeIdentityEmail(person.data()?.email || '') === email) {
      attendee.person.personId = personId;
      return;
    }
  }
  if (email !== normalizeIdentityEmail(previous?.person?.email || '') && !changed) delete attendee.person.personId;
}

/** Reads index ownership before writes, rejecting collisions and preserving another owner's entry. */
export async function prepareIndexMutation(tx: admin.firestore.Transaction, attendee: Attendee,
  previous?: Attendee): Promise<() => void> {
  const db = admin.firestore();
  const oldEmail = previous?.person?.email;
  const newEmail = attendee.person?.email;
  const oldRef = oldEmail ? db.collection(colAttendeeIndex).doc(attendeeIndexId(attendee.tournamentId, oldEmail)) : null;
  const newRef = newEmail ? db.collection(colAttendeeIndex).doc(attendeeIndexId(attendee.tournamentId, newEmail)) : null;
  const oldSnapshot = oldRef ? await tx.get(oldRef) : undefined;
  const newSnapshot = newRef ? await tx.get(newRef) : undefined;
  if (newSnapshot?.exists && newSnapshot.data()?.attendeeId !== attendee.id) {
    throw new HttpsError('already-exists', 'This email already belongs to an attendee in this tournament.');
  }
  return () => {
    if (oldRef && oldRef.path !== newRef?.path && oldSnapshot?.data()?.attendeeId === attendee.id) tx.delete(oldRef);
    if (newRef) tx.set(newRef, { attendeeId: attendee.id });
  };
}

/** Saves a full participant or applies a manager edit, maintaining its index and manager metadata atomically. */
export async function saveAttendeeHandler(request: CallableRequest<SaveAttendeeRequest>): Promise<Attendee> {
  const identity = verifiedIdentity(request);
  const data = request.data;
  if (!data || typeof data !== 'object' || ('manager' in data) === ('attendee' in data)) {
    throw new HttpsError('invalid-argument', 'Specify one attendee or manager edit.');
  }
  const command = 'manager' in data ? data.manager : undefined;
  const prepared = 'attendee' in data ? prepareAttendee(data.attendee) : undefined;
  const tournamentId = command?.tournamentId ?? prepared?.tournamentId;
  requireDocumentId(tournamentId);
  const id = command?.attendeeId ?? prepared?.id;
  if (id) requireDocumentId(id);
  const db = admin.firestore();
  const ref = id ? db.collection('attendee').doc(id) : db.collection('attendee').doc();
  return db.runTransaction(async tx => {
    const previous = (await tx.get(ref)).data() as Attendee | undefined;
    if (id && !previous) throw new HttpsError('not-found', 'Attendee not found.');
    if (previous && previous.tournamentId !== tournamentId) {
      throw new HttpsError('permission-denied', 'An attendee cannot change tournaments.');
    }
    const tournament = await authorizeTournamentMutation(tx, identity, tournamentId,
      () => !!prepared && (isRefereeRosterEdit(previous, prepared) || isCoachRosterEdit(previous, prepared)));
    const input = command ? await applyManagerAssignment(tx, command, ref.id, previous) : prepared!;
    if (command?.edit && !tournament.enablesModules?.includes('DRAW_DESIGNER')) {
      input.roles.push(...(previous?.roles ?? []).filter(requiresDrawDesigner));
    }
    const attendee = prepareAttendee({ ...input, id: ref.id }, command ? previous?.roles : undefined);
    validateDrawRoles(tournament, attendee, previous);
    validateCoachDependentGrants(attendee, previous);
    await resolvePersonLink(tx, attendee, previous);
    if (command?.edit && !input.person?.personId && attendee.person?.personId) {
      throw new HttpsError('already-exists', 'This email belongs to an account. Select it from the search results.');
    }
    const writeIndex = await prepareIndexMutation(tx, attendee, previous);
    await updateManagerMetadata(tx, identity.email, attendee, previous);
    tx.set(ref, attendee);
    writeIndex();
    return attendee;
  });
}

/** Deletes an attendee and only its own index entry in a single authorized transaction. */
export async function deleteAttendeeHandler(request: CallableRequest<DeleteAttendeeRequest>): Promise<void> {
  const identity = verifiedIdentity(request);
  requireDocumentId(request.data?.id);
  const db = admin.firestore();
  await db.runTransaction(async tx => {
    const ref = db.collection('attendee').doc(request.data.id);
    const old = (await tx.get(ref)).data() as Attendee | undefined;
    if (!old) return;
    await authorizeTournamentMutation(tx, identity, old.tournamentId,
      () => isRefereeRosterEdit(old) || isCoachRosterEdit(old));
    const removed = { ...old, id: ref.id, roles: [], person: undefined };
    const writeIndex = await prepareIndexMutation(tx, removed, old);
    await updateManagerMetadata(tx, identity.email, removed, old);
    tx.delete(ref);
    writeIndex();
  });
}
