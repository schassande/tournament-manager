import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { AttendeeService } from '../../service/attendee.service';
import { TitleService } from '../../service/title.service';
import { TournamentHomeService } from '../../service/tournament-home.service';
import { TournamentService } from '../../service/tournament.service';
import { UserService } from '../../service/user.service';
import { TournamentHomeComponent } from './tournament-home.page';

describe('TournamentHomeComponent toolbar title', () => {
  it('updates the route title when the public overview arrives', () => {
    const tournament = {
      id: 'cup', name: 'Spring Cup', startDate: 0, endDate: 200, timeZone: 'UTC', days: [], divisions: [], fields: [],
      venue: 'Central Stadium', city: 'Lyon',
    };
    const overview = new Subject<{ tournament: typeof tournament }>();
    TestBed.configureTestingModule({
      imports: [TournamentHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ tournamentId: 'cup' }) } } },
        { provide: TournamentHomeService, useValue: { byTournament: () => overview } },
        { provide: TournamentService, useValue: { byId: () => of(), currentTournament: () => null } },
        { provide: AttendeeService, useValue: {} },
        { provide: UserService, useValue: { currentUser$: () => null } },
      ],
    });
    const title = TestBed.inject(TitleService).title$;
    title.set('Tournament home');
    const fixture = TestBed.createComponent(TournamentHomeComponent);
    fixture.detectChanges();
    expect(title()).toBe('Tournament home');

    overview.next({ tournament });
    fixture.detectChanges();
    expect(title()).toBe('Spring Cup');
    const element: HTMLElement = fixture.nativeElement;
    const location = element.querySelector('.public-overview')?.firstElementChild;
    expect(location?.textContent?.trim()).toBe('Central Stadium, Lyon');
    expect(element.textContent).not.toContain('Spring Cup');
    expect(element.textContent).not.toContain('1970');
  });
});

describe('TournamentHomeComponent player-referee indicator', () => {
  it('shows the count and percentage only when at least one player referee is registered', () => {
    const tournament = { id: 'cup', days: [], divisions: [], fields: [], timeZone: 'UTC', startDate: 0, endDate: 200 };
    const data = { tournament, refereeCount: 2, playerRefereeCount: 0, playerRefereePercentage: 0, pyramid: [] };
    const overview = new Subject<typeof data>();
    TestBed.configureTestingModule({
      imports: [TournamentHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ tournamentId: 'cup' }) } } },
        { provide: TournamentHomeService, useValue: { byTournament: () => overview } },
        { provide: TournamentService, useValue: { byId: () => of(), currentTournament: () => null } },
        { provide: AttendeeService, useValue: {} },
        { provide: UserService, useValue: { currentUser$: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(TournamentHomeComponent);
    const element: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();

    overview.next(data);
    fixture.detectChanges();
    const indicators = element.querySelector<HTMLElement>('.cards')!;
    expect(indicators.textContent).not.toContain('Player referees');

    overview.next({ ...data, playerRefereeCount: 1, playerRefereePercentage: 50 });
    fixture.detectChanges();
    const card = Array.from(indicators.querySelectorAll('article')).find(article =>
      article.textContent?.includes('Player referees (50%)'),
    );
    expect(card?.querySelector('strong')?.textContent).toBe('1');
  });
});

describe('TournamentHomeComponent Actions panel', () => {
  for (const refereeCount of [0, 1]) {
    it(`shows eligible coach actions for a tournament with ${refereeCount} registered referees`, () => {
      const tournament = {
        id: 'cup', days: [], divisions: [], fields: [], enablesModules: ['UPGRADE'],
        timeZone: 'UTC', startDate: 0, endDate: 200,
      };
      TestBed.configureTestingModule({
        imports: [TournamentHomeComponent],
        providers: [
          provideRouter([]),
          { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ tournamentId: 'cup' }) } } },
          { provide: TournamentHomeService, useValue: { byTournament: () => of({ tournament, refereeCount, pyramid: [] }) } },
          { provide: TournamentService, useValue: { byId: () => of(), currentTournament: () => null } },
          { provide: AttendeeService, useValue: { findByEmail: () => of([{ roles: ['CoachReferee'] }]) } },
          { provide: UserService, useValue: { currentUser$: () => ({ email: 'coach@example.com' }) } },
        ],
      });
      const fixture = TestBed.createComponent(TournamentHomeComponent);
      fixture.detectChanges();

      const element: HTMLElement = fixture.nativeElement;
      const links = Array.from(element.querySelectorAll('.actions a'), link => link.textContent?.trim());
      const management = ['Manage referees', 'Manage referee Coaches'];
      const refereeActions = ['Allocate referees on games', 'View referee planning', 'Manage referee upgrades'];
      expect(links).toEqual(refereeCount ? [...management, ...refereeActions] : management);
    });
  }
});

describe('TournamentHomeComponent daily schedule', () => {
  it('shows the live playing-slot counts when the public overview omits the flags', () => {
    const slot = { id: 's1', start: 100, end: 200 };
    const day = { id: 'day', date: 0, parts: [{ timeslots: [slot] }] };
    const overview = {
      tournament: { id: 'cup', days: [day], fields: [], divisions: [], timeZone: 'UTC', startDate: 0, endDate: 200 },
    };
    const game = { ...slot, playingSlot: true };
    const pause = { ...slot, id: 'pause', playingSlot: false };
    const tournament = {
      id: 'cup',
      days: [
        { ...day, parts: [{ timeslots: [game, pause] }, { timeslots: [{ ...game, id: 's2' }] }] },
        { ...day, id: 'second', parts: [{ timeslots: [game] }] },
        { ...day, id: 'third', parts: [{ timeslots: [pause] }] },
      ],
    };
    const updates = new Subject<typeof tournament>();
    const currentTournament = signal({ ...tournament, id: 'previous-cup' });
    TestBed.configureTestingModule({
      imports: [TournamentHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ tournamentId: 'cup' }) } } },
        { provide: TournamentHomeService, useValue: { byTournament: () => of(overview) } },
        {
          provide: TournamentService,
          useValue: { byId: () => updates, currentTournament, setCurrentTournament: currentTournament.set },
        },
        { provide: AttendeeService, useValue: {} },
        { provide: UserService, useValue: { currentUser$: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(TournamentHomeComponent);
    const element: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    expect(element.querySelectorAll('.day-list span').length).toBe(1);
    expect(element.querySelector('.day-list strong')?.textContent).toContain('01/01/1970');
    expect(element.querySelector('.day-list')?.textContent).not.toContain('time slot');

    updates.next(tournament);
    fixture.detectChanges();
    const cells = element.querySelectorAll('.day-list span');
    expect(cells[0].textContent).toContain('(2 time slots)');
    expect(cells[1].textContent).toContain('(1 time slot)');
    expect(cells[2].textContent).toContain('(0 time slots)');
  });
});
