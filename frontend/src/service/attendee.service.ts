import { inject, Injectable } from '@angular/core';
import { collectionData, getDocs, query, where } from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { from, map, Observable, tap } from 'rxjs';
import {
  Attendee, AttendeeRole, ManagerAssignment, normalizeIdentityEmail, refereeRosterRoles, rolesWithoutReferee,
} from '@tournament-manager/persistent-data-model';
import { AbstractPersistentDataService } from './abstract-persistent-data.service';

export const nonRefereeCoachRoles: AttendeeRole[] = [
  'RefereeCoachLeader',
  'RefereeManager',
  'RefereeUpgradeManager',
  'RefereeRankManager',
  'Player',
  'Coach',
  'Referee',
  'TournamentManager',
  'GameAllocator',
  'ResultManager',
];

@Injectable({
  providedIn: 'root',
})
export class AttendeeService extends AbstractPersistentDataService<Attendee> {
  private readonly functions = inject(Functions);

  /** Applies a scoped role edit without overwriting other participation data. */
  public async saveManager(manager: ManagerAssignment): Promise<Attendee> {
    const call = httpsCallable<{ manager: ManagerAssignment }, Attendee>(this.functions, 'saveAttendee');
    return (await call({ manager })).data;
  }

  /** Saves through the authorized server transaction and preserves caller object identity. */
  public override save(item: Attendee): Observable<Attendee> {
    const call = httpsCallable<{ attendee: Attendee }, Attendee>(this.functions, 'saveAttendee');
    return from(call({ attendee: item })).pipe(
      map((result) => result.data),
      tap((saved) => Object.assign(item, saved)),
    );
  }

  /** Merges a duplicate attendee into the selected target through the backend. */
  public merge(tournamentId: string, targetAttendeeId: string, sourceAttendeeId: string, proposedEmail: string): Observable<Attendee> {
    const call = httpsCallable<{ tournamentId: string; targetAttendeeId: string; sourceAttendeeId: string; proposedEmail: string }, Attendee>(this.functions, 'mergeAttendees');
    return from(call({ tournamentId, targetAttendeeId, sourceAttendeeId, proposedEmail })).pipe(map((result) => result.data));
  }

  /** Deletes the participant and its identity index through the server. */
  public override async delete(id: string): Promise<void> {
    await httpsCallable<{ id: string }, void>(this.functions, 'deleteAttendee')({ id });
  }

  /** Returns the persisted collection used by inherited read operations. */
  protected override getCollectionName(): string {
    return 'attendee';
  }

  /** Normalizes legacy presentation values in memory without granting write permissions. */
  protected override adjustItemOnLoad(item: Attendee): Attendee {
    if (item.refereeCoach) {
      const fontColor = this.normalizeCoachColor(item.refereeCoach.fontColor, '#000000');
      const backgroundColor = this.normalizeCoachColor(item.refereeCoach.backgroundColor, '#ffffff');
      item.refereeCoach.fontColor = fontColor;
      item.refereeCoach.backgroundColor = backgroundColor;
    }
    return item;
  }

  /** Normalizes legacy hexadecimal coach colors to valid CSS color values. */
  private normalizeCoachColor(color: string | undefined, fallback: string): string {
    if (!color) return fallback;
    return /^x?[0-9a-f]{6}$/i.test(color) ? `#${color.replace(/^x/i, '')}` : color;
  }
  /** Finds normalized-email membership independently of the optional Person link. */
  findByEmail(tournamentId: string, email: string): Observable<Attendee[]> {
    const normalized = email.trim().toLowerCase();
    return this.findByTournament(tournamentId).pipe(
      map((attendees) => attendees.filter((attendee) => attendee.person?.email?.trim().toLowerCase() === normalized)),
    );
  }

  /** Finds the attendees linked to a person within a tournament. */
  findByPerson(tournamentId: string, personId: string): Observable<Attendee[]> {
    return this.query(
      query(
        this.itemsCollection(),
        where('tournamentId', '==', tournamentId),
        where('person.personId', '==', personId),
      ),
    );
  }

  /**
   * Loads only the attendees belonging to a tournament.
   * @param tournamentId identifier of the tournament
   * @returns attendees attached to the tournament
   */
  findByTournament(tournamentId: string): Observable<Attendee[]> {
    return this.query(query(this.itemsCollection(), where('tournamentId', '==', tournamentId)));
  }

  /** Loads roster and actor together, preserving stored coach fields during full-document referee edits. */
  loadRosterAttendees(tournamentId: string): Observable<Attendee[]> {
    const snapshot = this.runInContext(() => {
      const members = query(this.itemsCollection(), where('tournamentId', '==', tournamentId));
      return getDocs(members);
    });
    return from(snapshot).pipe(map(rows => rows.docs.map(row => ({ ...row.data(), id: row.id }) as Attendee)));
  }

  /** Watches manager roles across tournaments for the attendee's normalized email. */
  watchManagedTournamentIds(email: string): Observable<ReadonlySet<string>> {
    const memberships = this.runInContext(() => {
      const byEmail = query(this.itemsCollection(), where('person.email', '==', normalizeIdentityEmail(email)));
      return collectionData(byEmail) as Observable<Attendee[]>;
    });
    return memberships.pipe(map(attendees => {
      const managers = attendees.filter(attendee => attendee.roles?.includes('TournamentManager'));
      return new Set(managers.map(attendee => attendee.tournamentId));
    }));
  }

  /** Loads tournament managers using server-derived role flags. */
  findTournamentManager(tournamentId: string): Observable<Attendee[]> {
    return this.query(
      query(
        this.itemsCollection(),
        where('tournamentId', '==', tournamentId),
        where('isTournamentManager', '==', true),
      ),
    );
  }
  /** Loads tournament referees using server-derived role flags. */
  findTournamentReferees(tournamentId: string): Observable<Attendee[]> {
    return this.query(this.tournamentRefereesQuery(tournamentId));
  }

  /** Checks for a registered referee, including player referees, with a single matching document. */
  hasTournamentReferee(tournamentId: string): Observable<boolean> {
    return this.queryOne(this.tournamentRefereesQuery(tournamentId)).pipe(map(referee => referee !== null));
  }
  /** Loads tournament coaches using server-derived role flags. */
  findTournamentRefereeCoaches(tournamentId: string): Observable<Attendee[]> {
    return this.query(
      query(this.itemsCollection(), where('tournamentId', '==', tournamentId), where('isRefereeCoach', '==', true)),
    );
  }
  /** Reports whether an attendee has no roles outside referee participation. */
  isOnlyReferee(attendee: Attendee): boolean {
    return rolesWithoutReferee(refereeRosterRoles(attendee)).length === 0;
  }
  /** Reports whether an attendee has no roles outside coach participation. */
  isOnlyRefereeCoach(attendee: Attendee): boolean {
    return attendee.roles.filter((role) => nonRefereeCoachRoles.indexOf(role) >= 0).length === 0;
  }

  /** Selects all attendees registered as referees for the given tournament. */
  private tournamentRefereesQuery(tournamentId: string) {
    return query(this.itemsCollection(), where('tournamentId', '==', tournamentId), where('isReferee', '==', true));
  }
}
