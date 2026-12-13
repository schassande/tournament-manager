import * as admin from 'firebase-admin';
import { CallableRequest, HttpsError } from 'firebase-functions/v2/https';
import { Attendee, attendeeCoachRoles, attendeeIndexId, colAttendeeIndex, normalizeIdentityEmail, Tournament } from '../persistent-data-model';

/** Verified caller identity derived exclusively from Firebase Authentication. */
export interface Identity { uid: string; email: string; }

/** Rejects unauthenticated or unverified callers before any privileged access. */
export function verifiedIdentity(request: CallableRequest<unknown>): Identity {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const email = request.auth.token.email;
  if (request.auth.token.email_verified !== true || typeof email !== 'string' || !email.trim()) {
    throw new HttpsError('permission-denied', 'A verified email is required.');
  }
  return { uid: request.auth.uid, email: normalizeIdentityEmail(email) };
}

/** Validates one externally supplied Firestore document identifier. */
export function requireDocumentId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.includes('/') || value === '.' || value === '..'
    || /^__.*__$/.test(value) || Buffer.byteLength(value, 'utf8') > 1500) {
    throw new HttpsError('invalid-argument', 'A valid document identifier is required.');
  }
}

/** Reads platform authority in the same transaction as a privileged mutation. */
export async function platformAdmin(tx: admin.firestore.Transaction, identity: Identity): Promise<boolean> {
  if (identity.email.includes('/')) return false;
  const db = admin.firestore();
  const platformAdminSnapshot = await tx.get(db.collection('platform-admin').doc(identity.email));
  const legacyPlatformAdminSnapshot = await tx.get(db.collection('PlaformAdmin').doc(identity.email));
  return platformAdminSnapshot.exists || legacyPlatformAdminSnapshot.exists;
}

/** Resolves the current actor without relying on a mutable or missing Person link. */
export async function indexedAttendee(tx: admin.firestore.Transaction, identity: Identity,
  tournamentId: string): Promise<Attendee | undefined> {
  const db = admin.firestore();
  const index = await tx.get(db.collection(colAttendeeIndex).doc(attendeeIndexId(tournamentId, identity.email)));
  const id: unknown = index.data()?.attendeeId;
  if (typeof id !== 'string' || !id || id.includes('/')) return undefined;
  const snapshot = await tx.get(db.collection('attendee').doc(id));
  const attendee = snapshot.data() as Attendee | undefined;
  return attendee?.tournamentId === tournamentId && Array.isArray(attendee.roles) && typeof attendee.person?.email === 'string'
    && normalizeIdentityEmail(attendee.person.email) === identity.email ? { ...attendee, id } : undefined;
}

/** Authorizes management through current roles and returns the tournament read in this transaction. */
export async function authorizeManager(tx: admin.firestore.Transaction, identity: Identity,
  tournamentId: string): Promise<Tournament> {
  return authorizeTournamentMutation(tx, identity, tournamentId);
}

/** Authorizes tournament managers and admins, or an indexed attendee whose roles permit the requested roster edit. */
export async function authorizeTournamentMutation(tx: admin.firestore.Transaction, identity: Identity,
  tournamentId: string, canEditRoster?: (roles: Attendee['roles']) => boolean): Promise<Tournament> {
  requireDocumentId(tournamentId);
  const db = admin.firestore();
  const tournament = await tx.get(db.collection('tournament').doc(tournamentId));
  if (!tournament.exists) throw new HttpsError('not-found', 'Tournament not found.');
  const isAdmin = await platformAdmin(tx, identity);
  const actor = isAdmin ? undefined : await indexedAttendee(tx, identity, tournamentId);
  if (!isAdmin && !actor?.roles.includes('TournamentManager')
    && !(actor && canEditRoster?.(actor.roles))) {
    throw new HttpsError('permission-denied', 'Tournament manager access is required.');
  }
  return tournament.data() as Tournament;
}

/** Authorizes attendee merge for a tournament manager or an eligible referee coach. */
export async function authorizeAttendeeMerge(tx: admin.firestore.Transaction, identity: Identity,
  tournamentId: string): Promise<void> {
  requireDocumentId(tournamentId);
  const tournament = await tx.get(admin.firestore().collection('tournament').doc(tournamentId));
  if (!tournament.exists) throw new HttpsError('not-found', 'Tournament not found.');
  const actor = await indexedAttendee(tx, identity, tournamentId);
  if (!actor || (!actor.roles.includes('TournamentManager')
    && !actor.roles.some(role => attendeeCoachRoles.includes(role)))) {
    throw new HttpsError('permission-denied', 'Tournament manager or referee coach access is required.');
  }
}
