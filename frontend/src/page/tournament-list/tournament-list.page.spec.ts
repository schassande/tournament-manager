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

  /** Selects a toolbar option and waits for the cards to update. */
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
    const startDate = new Date(2026, 11, 11, 9).getTime() / 1000;
    const tournaments = [
      {
        id: 'cup', name: 'cup', days: [{}, {}], startDate, endDate: startDate + 86400,
        regionId: 'eu', countryId: 'fr', city: 'Lyon', description: 'December tournament',
        divisions: [{ shortName: 'MX' }, { shortName: 'W' }],
      },
      { id: 'open', name: 'open', days: [{}], startDate, endDate: startDate, regionId: 'oc', countryId: 'au' },
    ];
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
    const names = () => Array.from(page.querySelectorAll('h2 a'), link => link.textContent?.trim());
    expect(names()).toEqual(['cup', 'open']);
    const [cup, open] = Array.from(page.querySelectorAll<HTMLElement>('p-card'));
    expect(cup.querySelector('h2 a')?.getAttribute('href')).toBe('/tournament/cup/home');
    expect(cup.textContent).toContain('Europe / France / Lyon');
    expect(cup.textContent).toContain('2026/12/11 → 2026/12/12 (2 days)');
    expect(cup.textContent).toContain('MX, W');
    expect(cup.querySelector('.card-description')?.textContent?.trim()).toBe('December tournament');
    expect(open.textContent).toContain('Oceania / Australia');
    expect(open.textContent).toContain('2026/12/11 (1 day)');
    expect(open.textContent).not.toContain('→');
    expect(open.querySelector('.card-description')).toBeNull();
    expect(cup.getBoundingClientRect().width).toBeLessThanOrEqual(600);
    expect(open.getBoundingClientRect().top).toBeGreaterThan(cup.getBoundingClientRect().bottom);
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

  it('starts with collapsed filters below 600px and preserves the active region when toggled', async () => {
    const fixture = TestBed.createComponent(TournamentListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    await selectOption(fixture, 'region-filter', 'Europe');

    // Give the rendered toolbar its own viewport so the test also exercises the CSS breakpoint.
    const frame = document.body.appendChild(document.createElement('iframe'));
    frame.style.border = '0';
    try {
      const viewport = frame.contentDocument!;
      document.head.querySelectorAll('style').forEach(style => viewport.head.appendChild(style.cloneNode(true)));
      const page: HTMLElement = viewport.body.appendChild(fixture.nativeElement);
      const toggle = page.querySelector<HTMLButtonElement>('.filter-toggle')!;
      const bounds = (selector: string) => page.querySelector(selector)!.getBoundingClientRect();
      const resize = async (width: number) => {
        frame.style.width = `${width}px`;
        await new Promise<void>(resolve => frame.contentWindow!.requestAnimationFrame(() => resolve()));
        expect(frame.contentWindow!.innerWidth).toBe(width);
      };
      await resize(599);
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(bounds('.filter-options').width).toBe(0);
      expect(bounds('#clear-tournament-filters').width).toBe(0);
      expect(bounds('input[formControlName="name"]').width).toBeGreaterThan(0);
      toggle.click();
      fixture.detectChanges();
      for (const width of [320, 599]) {
        await resize(width);
        expect(toggle.getBoundingClientRect().width).toBeGreaterThan(0);
        expect(bounds('.filter-search').bottom).toBeLessThan(bounds('label[for="region-filter"]').top);
        expect(bounds('#region-filter').top).toBe(bounds('#country-filter').top);
        expect(bounds('#duration-filter').top).toBe(bounds('#period-filter').top);
        expect(bounds('#country-filter').bottom).toBeLessThan(bounds('#duration-filter').top);
        expect(bounds('#period-filter').bottom).toBeLessThan(bounds('p-button[label="Clear"]').top);
        expect(bounds('p-button[label="Clear"]').top).toBe(bounds('.new-tournament-button').top);
        expect(bounds('p-button[label="Clear"]').left).toBe(bounds('.filter-search').left);
        expect(bounds('.new-tournament-button').right).toBe(bounds('.filter-search').right);
      }

      toggle.click();
      fixture.detectChanges();
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(bounds('#region-filter').width).toBe(0);
      expect(bounds('#period-filter').width).toBe(0);
      expect(bounds('p-button[label="Clear"]').width).toBe(0);
      expect(bounds('.new-tournament-button').right).toBe(bounds('.filter-search').right);
      expect(page.querySelectorAll('p-card').length).toBe(1);
      await resize(600);
      expect(toggle.getBoundingClientRect().width).toBe(0);
      expect(bounds('#region-filter').width).toBeGreaterThan(0);
      expect(bounds('p-button[label="Clear"]').width).toBeGreaterThan(0);
      await resize(599);
      toggle.click();
      fixture.detectChanges();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(bounds('#region-filter').width).toBeGreaterThan(0);
      expect(bounds('p-button[label="Clear"]').width).toBeGreaterThan(0);
      expect(page.querySelector('#region-filter')?.textContent?.trim()).toBe('Europe');
    } finally {
      frame.remove();
    }
  });

  it('filters by inclusive calendar dates and keeps the region filter when switching periods', async () => {
    const today = new Date(2026, 11, 11).getTime() / 1000;
    const tomorrow = new Date(2026, 11, 12).getTime() / 1000;
    const events = [
      { name: 'Finished yesterday', startDate: today - 7200, endDate: today - 1 },
      { name: 'Finished last month', startDate: today - 2678400, endDate: today - 2505600 },
      { name: 'Ends today', startDate: today - 604800, endDate: today },
      { name: 'Starts tonight', startDate: tomorrow - 1, endDate: tomorrow + 7200 },
      { name: 'Today only', startDate: today + 3600, endDate: today + 7200 },
      { name: 'Starts tomorrow', startDate: tomorrow, endDate: tomorrow + 3600 },
      { name: 'Starts next week', startDate: tomorrow + 604800, endDate: tomorrow + 612000 },
    ];
    const tournaments = events.map(event => ({ ...event, id: event.name, days: [{}], regionId: 'eu' })).reverse();
    tournaments.push({ ...tournaments[0], id: 'other', name: 'Other region', regionId: 'oc' });
    const all = jasmine.createSpy('all').and.returnValue(of(tournaments));
    TestBed.overrideProvider(TournamentService, { useValue: { all } });
    spyOn(TestBed.inject(DateService), 'dateToEpoch').and.returnValue(today + 43200);
    const fixture = TestBed.createComponent(TournamentListComponent);
    const page: HTMLElement = fixture.nativeElement;
    const names = () => Array.from(page.querySelectorAll('h2 a'), link => link.textContent?.trim());
    fixture.detectChanges();
    await fixture.whenStable();

    await selectOption(fixture, 'region-filter', 'Europe');
    await selectOption(fixture, 'period-filter', 'Past');
    expect(names()).toEqual(['Finished yesterday', 'Finished last month']);
    await selectOption(fixture, 'period-filter', 'Current');
    expect(names()).toEqual(['Starts tonight', 'Today only', 'Ends today']);
    await selectOption(fixture, 'period-filter', 'Next');
    expect(names()).toEqual(['Starts tomorrow', 'Starts next week']);
    await selectOption(fixture, 'period-filter', 'All');
    expect(names()).toEqual([
      'Finished last month', 'Ends today', 'Finished yesterday', 'Today only', 'Starts tonight',
      'Starts tomorrow', 'Starts next week',
    ]);
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('sorts all cards before pagination and resets the page when filtering', async () => {
    const tournaments = Array.from({ length: 22 }, (_, index) => ({
      id: String(index), name: `Cup ${index}`, days: [{}], startDate: index * 86400, endDate: index * 86400,
    })).reverse();
    TestBed.overrideProvider(TournamentService, { useValue: { all: () => of(tournaments) } });
    const fixture = TestBed.createComponent(TournamentListComponent);
    const page: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    const names = () => Array.from(page.querySelectorAll('h2 a'), link => link.textContent?.trim());
    expect(names().length).toBe(20);
    expect(names()[0]).toBe('Cup 0');
    page.querySelector<HTMLButtonElement>('.p-paginator-next')!.click();
    fixture.detectChanges();
    expect(names()).toEqual(['Cup 20', 'Cup 21']);

    await selectOption(fixture, 'period-filter', 'Past');
    expect(names().length).toBe(20);
    expect(names()[0]).toBe('Cup 21');
    const search = page.querySelector<HTMLInputElement>('input[formControlName="name"]')!;
    search.value = 'Cup 21';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(names()).toEqual(['Cup 21']);
    expect(page.querySelector('p-paginator')).toBeNull();
  });

  it('updates management icons on login, role change and logout', async () => {
    const fixture = TestBed.createComponent(TournamentListComponent);
    const page: HTMLElement = fixture.nativeElement;
    const cards = () => Array.from(page.querySelectorAll('p-card'));
    fixture.detectChanges();
    expect(page.querySelector('button.action')).toBeNull();

    currentUser.set({ email: 'manager@example.org' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(cards().map(card => card.querySelectorAll('.card-heading button.action').length)).toEqual([2, 0]);

    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    cards()[0].querySelector<HTMLButtonElement>('.action-edit')!.click();
    expect(navigate).toHaveBeenCalledOnceWith(['/tournament', 'cup', 'edit']);

    memberships.next(new Set());
    fixture.detectChanges();
    expect(page.querySelector('button.action')).toBeNull();
    memberships.next(new Set(['cup']));
    fixture.detectChanges();
    expect(page.querySelector('button.action')).toBeTruthy();
    currentUser.set(null);
    fixture.detectChanges();
    expect(page.querySelector('button.action')).toBeNull();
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
