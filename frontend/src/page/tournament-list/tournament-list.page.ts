import { AsyncPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectModule } from 'primeng/select';
import { Table, TableModule } from 'primeng/table';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { map, Observable, Subscription } from 'rxjs';
import { Country, Region, Tournament } from '@tournament-manager/persistent-data-model';
import { AttendeeService } from '../../service/attendee.service';
import { DateService } from '../../service/date.service';
import { RegionService } from '../../service/region.service';
import { TournamentDeletionProgress, TournamentDeletionService } from '../../service/tournament-deletion.service';
import { TournamentService } from '../../service/tournament.service';
import { UserService } from '../../service/user.service';

/** Lists public tournaments and exposes management actions for eligible rows. */
@Component({
  imports: [AsyncPipe, ButtonModule, ConfirmDialogModule, DialogModule, FormsModule, IconFieldModule, InputIconModule,
    InputTextModule, ProgressBarModule, SelectModule, TableModule, ToggleSwitchModule],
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

  selectedTournament: Tournament|undefined = undefined;
  protected readonly regions = computed(() => this.regionService.countriesLoaded() ? this.regionService.regions : []);
  protected readonly countries = computed(() => this.regionService.countriesLoaded() ? this.regionService.countries : []);
  filters: any = {};
  deletionInProgress = false;
  deletionProgress: TournamentDeletionProgress | undefined;
  private deletionSubscription: Subscription | undefined;
  tournaments: Observable<TournamentView[]> = this.tournamentService.all().pipe(
    map((tournaments: Tournament[]) => {
      return tournaments.map((tournament: Tournament) => {
        const tv: TournamentView = {...tournament,
          startDateStr: this.dateService.toDateStr(tournament.startDate, 'YYYY/MM/DD'),
          endDateStr: this.dateService.toDateStr(tournament.endDate, 'YYYY/MM/DD'),
          region: this.regionService.regionById(tournament.regionId),
          country: this.regionService.countryById(tournament.countryId)
        };
        tv.nbDay = tv.days.length;
        return tv;
      });
    })
  );

  /** Applies the free-text filter to the requested table field. */
  applyFilter(table: Table, value: string | undefined, field: string) {
    table.filter(value, field, 'contains');
  }

  /** Applies or clears the duration filter. */
  applyNbDayFilter(table: Table, value: number | null) {
    if (value === 1) {
      table.filter(1, 'nbDay', 'equals');
    } else if (value === 2) {
      table.filter(1, 'nbDay', 'greaterThan');
    } else {
      table.filter(null, 'nbDay', 'equals');
    }
  }

  /** Filters by local calendar day, including both the first and last day in Current. */
  applyDateFilter(table: Table, period: 'past' | 'current' | 'future' | null): void {
    const today = this.dateService.to00h00(this.dateService.dateToEpoch(new Date()));
    const tomorrow = this.dateService.addDay(today, 1);
    // Current overlaps today: it starts before tomorrow and ends on or after today's midnight.
    const startCutoff = period === 'current' || period === 'future' ? tomorrow : null;
    const endCutoff = period === 'current' || period === 'past' ? today : null;
    table.filter(startCutoff, 'startDate', period === 'future' ? 'gte' : 'lt');
    table.filter(endCutoff, 'endDate', period === 'past' ? 'lt' : 'gte');
  }

  /** Stores the filters emitted by the PrimeNG table. */
  onFilterChange(event: any) {
    this.filters = event ?? {};
    console.log('onFilterChange: ', this.filters);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.filters));
  }

  /** Resets both the visible and stored filters. */
  clear(table: Table, form: NgForm) {
    form.resetForm();
    this.filters = {};
    localStorage.removeItem(this.STORAGE_KEY);
    table.clear();
  }

  /** Opens tournament creation. */
  createTournament() {
    this.router.navigate(['/tournament/create']);
  }

  /** Opens the public home page for the selected tournament. */
  onTournamentSelected() {
    if (this.selectedTournament) {
      // console.debug('Selected tournament: ', this.selectedTournament);
      this.tournamentService.setCurrentTournament(this.selectedTournament);
      this.router.navigate([`/tournament/${this.selectedTournament.id}/home`]);
    }
  }

  /** Checks the live membership for this row, including while a deletion is awaiting confirmation. */
  protected canManage(tournament: Tournament): boolean {
    return this.managedTournamentIds.hasValue() && this.managedTournamentIds.value().has(tournament.id);
  }

  /** Opens the editor for a tournament managed by the connected user. */
  editTournament(tournament: Tournament, $event: MouseEvent) {
    $event.stopPropagation(); // Prevent row selection
    if (!this.canManage(tournament)) return;
    this.router.navigate(['/tournament', tournament.id, 'edit']);
  }

  /** Confirms deletion and rechecks the manager role before starting it. */
  removeTournament(tournament: Tournament, $event: MouseEvent) {
    $event.stopPropagation(); // Prevent row selection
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
}

/** Tournament enriched with dates and location labels for the list. */
export interface TournamentView extends Tournament {
  startDateStr: string;
  endDateStr: string;
  region: Region|undefined;
  country: Country|undefined;
}
