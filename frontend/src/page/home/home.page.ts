import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Tournament } from '@tournament-manager/persistent-data-model';
import { TournamentCardComponent } from '../../component/tournament-card/tournament-card.component';
import { DateService } from '../../service/date.service';
import { TournamentService } from '../../service/tournament.service';
import { UserService } from '../../service/user.service';

/** Presents the application and public tournaments around the current month. */
@Component({
  selector: 'app-home',
  imports: [AsyncPipe, RouterLink, TournamentCardComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly tournamentService = inject(TournamentService);
  private readonly dateService = inject(DateService);
  private readonly userService = inject(UserService);

  /** Public tournaments whose start date falls in the previous, current or next calendar month. */
  readonly publicTournaments: Observable<Tournament[]> = this.loadPublicTournaments();

  readonly currentUser = this.userService.currentUser$;

  /** Loads only the tournaments in the three-month display period. */
  private loadPublicTournaments(): Observable<Tournament[]> {
    const currentDate = new Date();
    const firstDayOfPreviousMonth = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() - 1,
      1,
    );
    const firstDayAfterNextMonth = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() + 2,
      1,
    );
    const periodStart = this.dateService.dateToEpoch(firstDayOfPreviousMonth);
    const periodEnd = this.dateService.dateToEpoch(firstDayAfterNextMonth);

    return this.tournamentService.byStartDateRange(periodStart, periodEnd);
  }
}
