import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AttendeeService } from '../service/attendee.service';
import { PDrawTypeService } from '../service/draw/pdrawtype.service';
import { TournamentHomeService } from '../service/tournament-home.service';
import { TournamentService } from '../service/tournament.service';
import { UserService } from '../service/user.service';
import { AppComponent } from './app.component';

describe('site menu referee entries', () => {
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
