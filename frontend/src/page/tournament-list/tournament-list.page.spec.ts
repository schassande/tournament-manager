import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { BehaviorSubject, of } from 'rxjs';
import { AttendeeService } from '../../service/attendee.service';
import { DateService } from '../../service/date.service';
import { RegionService } from '../../service/region.service';
import { TournamentDeletionService } from '../../service/tournament-deletion.service';
import { TournamentService } from '../../service/tournament.service';
import { UserService } from '../../service/user.service';
import { TournamentListComponent } from './tournament-list.page';

describe('TournamentListComponent', () => {
  const currentUser = signal<{ email: string } | null>(null);
  let memberships: BehaviorSubject<Set<string>>;

  /** Selects a toolbar option and waits for PrimeNG to apply the table filters. */
  async function selectOption(fixture: ComponentFixture<TournamentListComponent>, inputId: string, label: string) {
    const page: HTMLElement = fixture.nativeElement;
    page.querySelector<HTMLElement>(`#${inputId}`)!.click();
    fixture.detectChanges();
    const options = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
    options.find(option => option.textContent?.trim() === label)!.click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    currentUser.set(null);
    memberships = new BehaviorSubject(new Set(['cup']));
    const regions = [{ id: 'eu', name: 'Europe' }, { id: 'oc', name: 'Oceania' }];
    const countries = [{ id: 'fr', name: 'France' }, { id: 'au', name: 'Australia' }];
    const tournaments = ['cup', 'open'].map((id, index) => ({
      id, name: id, days: [], startDate: 0, endDate: 0, regionId: regions[index].id, countryId: countries[index].id,
    }));
    TestBed.configureTestingModule({
      imports: [TournamentListComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        ConfirmationService,
        { provide: UserService, useValue: { currentUser$: currentUser } },
        { provide: TournamentService, useValue: { all: () => of(tournaments) } },
        {
          provide: RegionService,
          useValue: {
            regions, countries, countriesLoaded: signal(true),
            regionById: (id: string) => regions.find(region => region.id === id),
            countryById: (id: string) => countries.find(country => country.id === id),
          },
        },
        { provide: AttendeeService, useValue: { watchManagedTournamentIds: () => memberships } },
        { provide: TournamentDeletionService, useValue: { deleteTournament: jasmine.createSpy('deleteTournament') } },
      ],
    });
  });

  it('combines the toolbar location filters and clears the selections and results', async () => {
    const fixture = TestBed.createComponent(TournamentListComponent);
    const page: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    const names = () => Array.from(page.querySelectorAll('tbody tr td:first-child'), cell => cell.textContent?.trim());

    expect(Array.from(page.querySelectorAll('th'), th => th.textContent?.trim()))
      .toEqual(['Name', 'Region', 'Country', 'Dates', 'Nb Days']);
    expect(names()).toEqual(['cup', 'open']);
    const firstRow = page.querySelector<HTMLTableRowElement>('tbody tr')!;
    expect(getComputedStyle(firstRow.cells[1]).textAlign).toBe('center');
    expect(getComputedStyle(firstRow.cells[2]).textAlign).toBe('center');
    await selectOption(fixture, 'region-filter', 'Europe');
    expect(names()).toEqual(['cup']);
    await selectOption(fixture, 'country-filter', 'Australia');
    expect(names()).toEqual([]);
    await selectOption(fixture, 'region-filter', 'Oceania');
    expect(names()).toEqual(['open']);

    page.querySelector<HTMLButtonElement>('p-button[label="Clear"] button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(names()).toEqual(['cup', 'open']);
    expect(page.querySelector('#region-filter')?.textContent?.trim()).toBe('All');
    expect(page.querySelector('#country-filter')?.textContent?.trim()).toBe('All');
  });

  it('filters by inclusive calendar dates and keeps the region filter when switching periods', async () => {
    const today = new Date(2026, 11, 11).getTime() / 1000;
    const tomorrow = new Date(2026, 11, 12).getTime() / 1000;
    const events = [
      { name: 'Finished yesterday', startDate: today - 7200, endDate: today - 1 },
      { name: 'Ends today', startDate: today - 604800, endDate: today },
      { name: 'Starts tonight', startDate: tomorrow - 1, endDate: tomorrow + 7200 },
      { name: 'Today only', startDate: today + 3600, endDate: today + 7200 },
      { name: 'Starts tomorrow', startDate: tomorrow, endDate: tomorrow + 3600 },
    ];
    const tournaments = events.map(event => ({ ...event, days: [], regionId: 'eu' }));
    tournaments.push({ ...tournaments[3], name: 'Other region', regionId: 'oc' });
    const all = jasmine.createSpy('all').and.returnValue(of(tournaments));
    TestBed.overrideProvider(TournamentService, { useValue: { all } });
    spyOn(TestBed.inject(DateService), 'dateToEpoch').and.returnValue(today + 43200);
    const fixture = TestBed.createComponent(TournamentListComponent);
    const page: HTMLElement = fixture.nativeElement;
    const names = () => Array.from(page.querySelectorAll('tbody tr td:first-child'), cell => cell.textContent?.trim());
    fixture.detectChanges();
    await fixture.whenStable();

    await selectOption(fixture, 'region-filter', 'Europe');
    await selectOption(fixture, 'period-filter', 'Past');
    expect(names()).toEqual(['Finished yesterday']);
    await selectOption(fixture, 'period-filter', 'Current');
    expect(names()).toEqual(['Ends today', 'Starts tonight', 'Today only']);
    await selectOption(fixture, 'period-filter', 'Next');
    expect(names()).toEqual(['Starts tomorrow']);
    await selectOption(fixture, 'period-filter', 'All');
    expect(names()).toEqual(events.map(event => event.name));
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('updates the column on login and logout and limits its buttons to managed rows', async () => {
    const fixture = TestBed.createComponent(TournamentListComponent);
    const table: HTMLElement = fixture.nativeElement;
    const rows = () => Array.from(table.querySelectorAll('tbody tr'));
    fixture.detectChanges();
    expect(table.querySelector('thead')?.textContent).not.toContain('Action');
    expect(rows().map(row => row.children.length)).toEqual([5, 5]);

    currentUser.set({ email: 'manager@example.org' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(table.querySelector('thead')?.textContent).toContain('Action');
    expect(rows().map(row => row.children.length)).toEqual([6, 6]);
    expect(rows().map(row => row.querySelectorAll('button.action').length)).toEqual([2, 0]);

    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    rows()[0].querySelector<HTMLButtonElement>('.action-edit')!.click();
    expect(navigate).toHaveBeenCalledOnceWith(['/tournament', 'cup', 'edit']);

    memberships.next(new Set());
    fixture.detectChanges();
    expect(table.querySelector('thead')?.textContent).toContain('Action');
    expect(table.querySelector('button.action')).toBeNull();
    currentUser.set(null);
    fixture.detectChanges();
    expect(rows().map(row => row.children.length)).toEqual([5, 5]);
  });

  it('checks membership again when a pending deletion is confirmed', async () => {
    currentUser.set({ email: 'manager@example.org' });
    const confirm = spyOn(TestBed.inject(ConfirmationService), 'confirm');
    const fixture = TestBed.createComponent(TournamentListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.action-remove').click();
    expect(confirm).toHaveBeenCalledTimes(1);

    memberships.next(new Set());
    confirm.calls.mostRecent().args[0].accept!();
    expect(TestBed.inject(TournamentDeletionService).deleteTournament).not.toHaveBeenCalled();
  });
});
