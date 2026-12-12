import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';
import { of } from 'rxjs';
import { Attendee } from '@tournament-manager/persistent-data-model';
import { AttendeeService } from '../service/attendee.service';
import { PDrawTypeService } from '../service/draw/pdrawtype.service';
import { PersonService } from '../service/person.service';
import { RegionService } from '../service/region.service';
import { TournamentHomeService } from '../service/tournament-home.service';
import { TournamentService } from '../service/tournament.service';
import { UserService } from '../service/user.service';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('site menu referee entries', () => {
  it('opens the referee roster and manages its first referee as a panel chair alone', async () => {
    const tournament = { id: 'cup', name: 'Cup', divisions: [], defaultRefereeBadgeSystem: 5 };
    const actor = { roles: ['RefereeCoachLeader'], isRefereeCoach: false, person: { email: 'chair@example.com' } };
    const attendeeService = {
      findByEmail: () => of([actor]),
      hasTournamentReferee: () => of(false),
      loadRosterAttendees: jasmine.createSpy().and.returnValue(of([actor])),
      save: jasmine.createSpy().and.callFake((attendee: Attendee) => of({ ...attendee, id: 'new-ref' })),
      delete: jasmine.createSpy().and.resolveTo(),
    };
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter(routes), provideNoopAnimations(), ConfirmationService, DialogService,
        { provide: TournamentService, useValue: {
          currentTournament: signal(tournament), byId: () => of(tournament),
          loadCurrentTournamentFromLocalStorage: () => of(), setCurrentTournament: () => {},
        } },
        { provide: TournamentHomeService, useValue: {} },
        { provide: AttendeeService, useValue: attendeeService },
        { provide: RegionService, useValue: {} },
        { provide: PersonService, useValue: {} },
        { provide: PDrawTypeService, useValue: { platformAdminStatus: () => of({ isPlatformAdmin: false }) } },
        { provide: UserService, useValue: {
          currentUser$: () => ({ email: 'chair@example.com' }), isConnected: () => true,
        } },
      ],
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.menu-toggle').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const entries = Array.from(document.querySelectorAll<HTMLButtonElement>('.drawer-entry-nested'));
    const link = entries.find(button => button.textContent?.trim() === 'Referees')!;
    expect(link.disabled).toBeFalse();
    link.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/tournament/cup/referee');
    expect(attendeeService.loadRosterAttendees).toHaveBeenCalledOnceWith('cup');

    const page: HTMLElement = fixture.nativeElement.querySelector('app-tournament-referee');
    expect(page.querySelector<HTMLInputElement>('.pr-toggle-switch input')!.disabled).toBeTrue();
    page.querySelector<HTMLButtonElement>('[label="Add a full time referee"] button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const firstName = page.querySelector<HTMLTableCellElement>('tbody td')!;
    firstName.click();
    fixture.detectChanges();
    const input = firstName.querySelector('input')!;
    input.value = 'Alex';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    expect(attendeeService.save.calls.mostRecent().args[0].person.firstName).toBe('Alex');
    page.querySelector<HTMLElement>('[aria-label="remove referee"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(attendeeService.delete).toHaveBeenCalledOnceWith('new-ref');
    expect(page.querySelector('[aria-label="remove referee"]')).toBeNull();
  });

  for (const signedIn of [true, false]) {
    it(`enables the eligible entries for a ${signedIn ? 'coach' : 'guest'} when the tournament has referees`, async () => {
      const tournament = { id: 'empty', name: 'Cup', enablesModules: ['UPGRADE', 'RANKING'] };
      const currentTournament = signal(tournament);
      const attendeeService = {
        findByEmail: () => of([{ roles: ['TournamentManager'], isRefereeCoach: true }]),
        hasTournamentReferee: jasmine.createSpy().and.callFake((id: string) => of(id === 'populated')),
      };
      const homeService = {
        byTournament: jasmine.createSpy().and.callFake((id: string) => of({ refereeCount: id === 'populated' ? 1 : 0 })),
      };
      TestBed.configureTestingModule({
        imports: [AppComponent],
        providers: [
          provideRouter([]),
          provideNoopAnimations(),
          { provide: TournamentService, useValue: { currentTournament, loadCurrentTournamentFromLocalStorage: () => of() } },
          { provide: TournamentHomeService, useValue: homeService },
          { provide: AttendeeService, useValue: attendeeService },
          { provide: PDrawTypeService, useValue: { platformAdminStatus: () => of({ isPlatformAdmin: false }) } },
          {
            provide: UserService,
            useValue: { currentUser$: () => signedIn ? { email: 'coach@example.com' } : null, isConnected: () => signedIn },
          },
        ],
      });
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      fixture.nativeElement.querySelector('.menu-toggle').click();
      fixture.detectChanges();
      await fixture.whenStable();

      const expected = signedIn ? ['Allocations', 'Planning', 'Upgrades', 'Ranking'] : ['Planning'];
      const entries = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.drawer-entry-nested'));
      expect(entries().filter(button => button.disabled).map(button => button.textContent?.trim())).toEqual(expected);
      entries().find(button => button.disabled)!.click();

      currentTournament.set({ ...tournament, id: 'populated' });
      fixture.detectChanges();
      await fixture.whenStable();
      expect(entries().filter(button => button.disabled)).toEqual([]);
      expect(entries().map(button => button.textContent?.trim())).toEqual(jasmine.arrayContaining(expected));
      expect(signedIn ? homeService.byTournament : attendeeService.hasTournamentReferee).not.toHaveBeenCalled();
    });
  }
});
