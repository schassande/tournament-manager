import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { RegionService } from '../../service/region.service';
import { TournamentService } from '../../service/tournament.service';
import { UserService } from '../../service/user.service';
import { HomeComponent } from './home.page';

describe('HomeComponent', () => {
  it('displays the public tournament card with its details when location data arrives', () => {
    const countriesLoaded = signal(false);
    const tournament = {
      id: 'cup', name: 'Spring Cup', city: 'Lyon', countryId: 'fr', regionId: 'eu',
      startDate: new Date(2026, 3, 18).getTime() / 1000,
      endDate: new Date(2026, 3, 19).getTime() / 1000,
      days: [{}, {}], divisions: [{ shortName: 'MX' }], description: 'Open tournament',
    };
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        { provide: UserService, useValue: { currentUser$: signal(null) } },
        { provide: TournamentService, useValue: { byStartDateRange: () => of([tournament]) } },
        {
          provide: RegionService,
          useValue: {
            countriesLoaded,
            regionById: () => ({ name: 'Europe' }),
            countryById: () => ({ name: 'France' }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const card: HTMLElement = fixture.nativeElement.querySelector('.public-tournaments p-card');
    const link = card.querySelector('h2 a');
    expect(link?.textContent?.trim()).toBe('Spring Cup');
    expect(link?.getAttribute('href')).toBe('/tournament/cup/home');
    expect(card.textContent).toContain('2026/04/18 → 2026/04/19 (2 days)');
    expect(card.textContent).toContain('Divisions MX');
    expect(card.textContent).toContain('Open tournament');

    countriesLoaded.set(true);
    fixture.detectChanges();
    expect(card.textContent).toContain('Europe / France / Lyon');
  });
});
