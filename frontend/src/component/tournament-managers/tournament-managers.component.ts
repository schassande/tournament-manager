import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { forkJoin, take } from 'rxjs';
import {
  Attendee,
  isManagerRole,
  isRefereeCoach,
  ManagerAssignment,
  ManagerRole,
  managerRoleLabels,
  normalizeIdentityEmail,
  Person,
  requiresDrawDesigner,
  requiresRefereeCoach,
} from '@tournament-manager/persistent-data-model';
import { AttendeeService } from '../../service/attendee.service';
import { PersonService } from '../../service/person.service';
import { UserService } from '../../service/user.service';
import { managerDirectory, ManagerEntry, searchManagers } from './manager-directory';

/** Editable copy of an attendee's management assignments. Closing the dialog discards this copy. */
interface ManagerDraft {
  entry?: ManagerEntry;
  firstName: string;
  lastName: string;
  email: string;
  roles: ManagerRole[];
}

/** Tournament manager directory and role editor. */
@Component({
  selector: 'app-tournament-managers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AutoCompleteModule,
    BadgeModule,
    ButtonModule,
    CheckboxModule,
    ConfirmDialogModule,
    DialogModule,
    FormsModule,
    InputTextModule,
    MessageModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './tournament-managers.component.html',
  styleUrl: './tournament-managers.component.css',
})
export class TournamentManagersComponent {
  readonly tournamentId = input.required<string>();
  readonly drawEnabled = input.required<boolean>();
  readonly requiresRefereeCoach = requiresRefereeCoach;
  readonly labels = managerRoleLabels;
  private readonly attendees = inject(AttendeeService);
  private readonly people = inject(PersonService);
  private readonly users = inject(UserService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly participants = signal<Attendee[]>([]);
  private readonly accounts = signal<Person[]>([]);
  private readonly revision = signal(0);
  readonly directory = computed(() => managerDirectory(this.accounts(), this.participants()));
  readonly cards = computed(() => this.directory().filter((entry) => entry.attendee?.roles?.some(isManagerRole)));
  private readonly tournamentManagerCount = computed(
    () => this.participants().filter((item) => item.roles?.includes('TournamentManager')).length,
  );
  readonly visibleRoles = computed(() =>
    (Object.keys(this.labels) as ManagerRole[]).filter((role) => this.drawEnabled() || !requiresDrawDesigner(role)),
  );
  readonly query = signal('');
  readonly suggestions = computed(() => searchManagers(this.directory(), this.query()));
  readonly draft = signal<ManagerDraft | null>(null);
  readonly hasCoachRole = computed(() => this.draft()?.entry?.attendee?.roles?.some(isRefereeCoach) ?? false);
  readonly error = signal('');
  readonly loadError = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  searchValue: ManagerEntry | string | null = null;

  constructor() {
    effect((onCleanup) => {
      this.revision();
      this.loading.set(true);
      this.loadError.set('');
      const request = forkJoin({
        people: this.people.all().pipe(take(1)),
        attendees: this.attendees.findByTournament(this.tournamentId()),
      }).subscribe({
        next: (data) => {
          this.accounts.set(data.people);
          this.participants.set(data.attendees);
          this.loading.set(false);
        },
        error: () => {
          this.loadError.set('Unable to load people and tournament attendees.');
          this.loading.set(false);
        },
      });
      onCleanup(() => request.unsubscribe());
    });
  }

  /** Loads fresh attendees and accounts after a failed read or concurrent update. */
  reload(): void {
    this.revision.update((value) => value + 1);
  }

  /** Presets Tournament manager for new attendees and copies the stored management roles for edits. */
  open(entry?: ManagerEntry): void {
    this.error.set('');
    this.searchValue = null;
    this.query.set('');
    this.draft.set({
      entry,
      firstName: entry?.firstName ?? '',
      lastName: entry?.lastName ?? '',
      email: entry?.email ?? '',
      roles: entry?.attendee ? (entry.attendee.roles?.filter(isManagerRole) ?? []) : ['TournamentManager'],
    });
  }

  /** Closes the editor after cancel or a successful write. */
  close(): void {
    this.draft.set(null);
    this.error.set('');
  }

  /** Returns the assigned roles displayed as badges on a manager card. */
  cardRoles(entry: ManagerEntry): ManagerRole[] {
    return this.visibleRoles().filter((role) => entry.attendee?.roles?.includes(role));
  }

  /** Reports whether removing tournament management would revoke the signed-in user's access or the last manager. */
  protectedManager(entry?: ManagerEntry): boolean {
    if (!entry?.attendee?.roles?.includes('TournamentManager')) return false;
    return (
      normalizeIdentityEmail(entry.email) === normalizeIdentityEmail(this.users.currentUser$()?.email ?? '') ||
      this.tournamentManagerCount() === 1
    );
  }

  /** Preserves other selections when the Tournament manager checkbox disables specialist choices. */
  toggle(draft: ManagerDraft, role: ManagerRole, checked: boolean): void {
    this.draft.set({ ...draft, roles: checked ? [...draft.roles, role] : draft.roles.filter((item) => item !== role) });
  }

  /** Saves the identity and selected roles against the attendee version that was opened. */
  save(draft: ManagerDraft): void {
    const personId = draft.entry?.person?.id ?? draft.entry?.attendee?.person?.personId;
    void this.persist(draft.entry, {
      firstName: draft.firstName,
      lastName: draft.lastName,
      email: draft.email,
      roles: draft.roles,
      ...(personId ? { personId } : {}),
    });
  }

  /** Requires confirmation before removing management assignments from a participant. */
  remove(entry: ManagerEntry): void {
    this.confirmation.confirm({
      header: 'Remove manager',
      message: `Remove all management roles from ${entry.label}? Their tournament participation will be kept.`,
      acceptButtonProps: { label: 'Remove', severity: 'danger' },
      rejectLabel: 'Cancel',
      accept: () => void this.persist(entry, null),
    });
  }

  /** Updates the displayed directory only after the backend commits the role edit. */
  private async persist(entry: ManagerEntry | undefined, edit: ManagerAssignment['edit']): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const attendee = entry?.attendee;
      const saved = await this.attendees.saveManager({
        tournamentId: this.tournamentId(),
        edit,
        ...(attendee ? { attendeeId: attendee.id, lastChange: attendee.lastChange } : {}),
      });
      if (this.destroyRef.destroyed) return;
      this.participants.update((items) => [...items.filter((item) => item.id !== saved.id), saved]);
      this.close();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Unable to save manager.');
      this.reload();
    } finally {
      this.busy.set(false);
    }
  }
}
