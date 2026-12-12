import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, FilterService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule } from 'primeng/paginator';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectModule } from 'primeng/select';
import { map, Subscription, tap } from 'rxjs';
import { Tournament } from '@tournament-manager/persistent-data-model';
import { TournamentCardComponent } from '../../component/tournament-card/tournament-card.component';
import { AttendeeService } from '../../service/attendee.service';
import { DateService } from '../../service/date.service';
import { RegionService } from '../../service/region.service';
import { TournamentDeletionProgress, TournamentDeletionService } from '../../service/tournament-deletion.service';
import { TournamentService } from '../../service/tournament.service';
import { UserService } from '../../service/user.service';

/** Period of a tournament relative to the local calendar day. */
type TournamentPeriod = 'past' | 'current' | 'future';

/** Lists public tournament cards and exposes management actions to their managers. */
@Component({
  imports: [
    ButtonModule, ConfirmDialogModule, DialogModule, InputTextModule, PaginatorModule,
    ProgressBarModule, ReactiveFormsModule, SelectModule, TournamentCardComponent,
  ],
  templateUrl: './tournament-list.page.html',
  styleUrl: './tournament-list.page.css',
})
export class TournamentListComponent {
  readonly nbDayOptions = [
    { label: 'All',        value: null },
    { label: '1 day',      value: 1    },
    { label: 'Multi days', value: 2    }
  ];
  readonly dateOptions = [
    { label: 'All',     value: null      },
    { label: 'Past',    value: 'past'    },
    { label: 'Current', value: 'current' },
    { label: 'Next',    value: 'future'  }
  ];
  readonly STORAGE_KEY = 'tournament-list.filters';
  protected readonly pageSize = 20;
  protected readonly filtersExpanded = signal(false);

  private readonly formBuilder = inject(FormBuilder);
  private readonly filterService = inject(FilterService);
  private tournamentService = inject(TournamentService);
  private confirmationService = inject(ConfirmationService);
  private router = inject(Router);
  private dateService = inject(DateService);
  private regionService = inject(RegionService);
  private tournamentDeletionService = inject(TournamentDeletionService);
  protected readonly currentUser = inject(UserService).currentUser$;
  private readonly attendeeService = inject(AttendeeService);
  private readonly managedTournamentIds = rxResource({
    params: () => this.currentUser()?.email,
    stream: ({ params: email }) => this.attendeeService.watchManagedTournamentIds(email),
  });

  protected readonly regions = computed(() => this.regionService.countriesLoaded() ? this.regionService.regions : []);
  protected readonly countries = computed(() => this.regionService.countriesLoaded() ? this.regionService.countries : []);
  protected readonly filters = this.formBuilder.group({
    name: this.formBuilder.nonNullable.control(''),
    region: this.formBuilder.control<string | null>(null),
    country: this.formBuilder.control<string | null>(null),
    duration: this.formBuilder.control<number | null>(null),
    period: this.formBuilder.control<TournamentPeriod | null>(null),
  });
  private readonly criteria = toSignal(this.filters.valueChanges.pipe(
    map(() => this.filters.getRawValue()),
    tap(value => localStorage.setItem(this.STORAGE_KEY, JSON.stringify(value))),
  ), { initialValue: this.filters.getRawValue() });
  protected readonly tournaments = toSignal(this.tournamentService.all());
  protected readonly filteredTournaments = computed(() => {
    const filters = this.criteria();
    const today = this.dateService.to00h00(this.dateService.dateToEpoch(new Date()));
    const tomorrow = this.dateService.addDay(today, 1);
    const descending = filters.period === 'past' || filters.period === 'current';
    // Sort a filtered copy so pagination always follows the order of the entire result.
    return (this.tournaments() ?? []).filter(tournament => {
      const days = tournament.days.length;
      return this.filterService.filters['contains'](tournament.name, filters.name)
        && (!filters.region || tournament.regionId === filters.region)
        && (!filters.country || tournament.countryId === filters.country)
        && (!filters.duration || (filters.duration === 1 ? days === 1 : days > 1))
        && (!filters.period || this.periodOf(tournament, today, tomorrow) === filters.period);
    }).sort((a, b) => descending ? b.startDate - a.startDate : a.startDate - b.startDate);
  });
  protected readonly first = linkedSignal({ source: this.filteredTournaments, computation: () => 0 });
  protected readonly page = computed(() => this.filteredTournaments().slice(this.first(), this.first() + this.pageSize));

  deletionInProgress = false;
  deletionProgress: TournamentDeletionProgress | undefined;
  private deletionSubscription: Subscription | undefined;

  /** Resets both the visible and stored filters. */
  clear() {
    this.filters.reset();
    localStorage.removeItem(this.STORAGE_KEY);
  }

  /** Opens tournament creation. */
  createTournament() {
    this.router.navigate(['/tournament/create']);
  }

  /** Checks live membership, including while a deletion is awaiting confirmation. */
  protected canManage(tournament: Tournament): boolean {
    return this.managedTournamentIds.hasValue() && this.managedTournamentIds.value().has(tournament.id);
  }

  /** Opens the editor for a tournament managed by the connected user. */
  editTournament(tournament: Tournament) {
    if (!this.canManage(tournament)) return;
    this.router.navigate(['/tournament', tournament.id, 'edit']);
  }

  /** Confirms deletion and rechecks the manager role before starting it. */
  removeTournament(tournament: Tournament) {
    if (!this.canManage(tournament)) return;
    console.debug('Remove tournament: ', tournament);
    this.confirmationService.confirm({
      message: 'Do you want to delete the tournament '+tournament.name+'?',
      header: 'Confirmation',
      icon: 'pi pi-exclamation-triangle',
      rejectLabel: 'Cancel',
      acceptLabel: 'Delete',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true},
      acceptButtonProps: { label: 'Delete', severity: 'danger'},
      accept: () => {
        if (!this.canManage(tournament)) {
          this.confirmationService.close();
          return;
        }
        this.deletionInProgress = true;
        this.deletionProgress = undefined;
        this.deletionSubscription?.unsubscribe();
        this.deletionSubscription = this.tournamentDeletionService.deleteTournament(tournament.id).subscribe({
          next: (progress) => this.deletionProgress = progress,
          error: (error: unknown) => {
            this.deletionInProgress = false;
            console.error('Error deleting tournament: ', error);
          },
          complete: () => {
            this.deletionInProgress = false;
            this.deletionProgress = undefined;
            if (this.tournamentService.getCurrentTournament()?.id === tournament.id) {
              this.tournamentService.setCurrentTournament(null);
            }
            console.log(`Tournament ${tournament.name} deleted.`);
          },
        });
        this.confirmationService.close();
      },
      reject: () => {
        // The user choose to not remove player referees
        this.confirmationService.close();
      },
    });
  }
  /** Classifies a tournament using both persisted dates and inclusive local calendar days. */
  private periodOf(tournament: Tournament, today: number, tomorrow: number): TournamentPeriod {
    if (tournament.endDate < today) return 'past';
    if (tournament.startDate >= tomorrow) return 'future';
    return 'current';
  }
}
