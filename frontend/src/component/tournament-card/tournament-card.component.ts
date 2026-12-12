import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardModule } from 'primeng/card';
import { Tournament } from '@tournament-manager/persistent-data-model';
import { DateService } from '../../service/date.service';
import { RegionService } from '../../service/region.service';
import { TournamentService } from '../../service/tournament.service';

/** Displays a public tournament summary with optional actions supplied by the page. */
@Component({
  selector: 'app-tournament-card',
  imports: [CardModule, RouterLink],
  templateUrl: './tournament-card.component.html',
  styleUrl: './tournament-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentCardComponent {
  readonly tournament = input.required<Tournament>();

  private readonly dateService = inject(DateService);
  private readonly regionService = inject(RegionService);
  private readonly tournamentService = inject(TournamentService);

  protected readonly location = computed(() => {
    const { regionId, countryId, city } = this.tournament();
    const loaded = this.regionService.countriesLoaded();
    const region = loaded ? this.regionService.regionById(regionId)?.name : undefined;
    const country = loaded ? this.regionService.countryById(countryId)?.name : undefined;
    return [region, country, city?.trim()].filter(Boolean).join(' / ');
  });
  protected readonly dates = computed(() => {
    const { startDate, endDate, days } = this.tournament();
    const start = this.dateService.toDateStr(startDate, 'YYYY/MM/DD');
    return days.length > 1 ? `${start} → ${this.dateService.toDateStr(endDate, 'YYYY/MM/DD')}` : start;
  });
  protected readonly divisions = computed(() =>
    (this.tournament().divisions ?? []).map(division => division.shortName).filter(Boolean).join(', '),
  );

  /** Selects this tournament when its home link is followed. */
  protected selectTournament(): void {
    this.tournamentService.setCurrentTournament(this.tournament());
  }
}
