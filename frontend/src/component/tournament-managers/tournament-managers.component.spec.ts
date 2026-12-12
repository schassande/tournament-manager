import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { Attendee, attendeeRoleFlags, Person } from '@tournament-manager/persistent-data-model';
import { AttendeeService } from '../../service/attendee.service';
import { PersonService } from '../../service/person.service';
import { UserService } from '../../service/user.service';
import { TournamentManagersComponent } from './tournament-managers.component';

/** Builds a participant fixture with the role flags derived by the backend. */
function participant(id: string, roles: Attendee['roles'], personId?: string): Attendee {
  return {
    id,
    lastChange: 1,
    tournamentId: 'cup',
    roles,
    ...attendeeRoleFlags(roles),
    person: {
      firstName: 'Alex',
      lastName: 'Hill',
      shortName: id,
      email: id + '@example.com',
      regionId: '',
      countryId: '',
      ...(personId ? { personId } : {}),
    },
  };
}

describe('TournamentManagersComponent', () => {
  let fixture: ComponentFixture<TournamentManagersComponent>;
  let component: TournamentManagersComponent;
  let service: jasmine.SpyObj<AttendeeService>;
  const linked = participant('linked', ['GameAllocator', 'RefereeCoachLeader'], 'account');
  const unlinked = participant('unlinked', ['Referee', 'CoachReferee']);
  const account: Person = {
    ...linked.person!,
    email: 'linked@example.com',
    firstName: 'Alec',
    id: 'account',
    userAuthId: 'uid',
    lastChange: 1,
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj('attendees', ['findByTournament', 'saveManager']);
    service.findByTournament.and.returnValue(of([linked, unlinked]));
    await TestBed.configureTestingModule({
      imports: [TournamentManagersComponent],
      providers: [
        provideNoopAnimations(),
        { provide: AttendeeService, useValue: service },
        { provide: UserService, useValue: { currentUser$: () => null } },
        {
          provide: PersonService,
          useValue: { all: () => of([account, { ...account, id: 'new', email: 'new@example.com' }]) },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TournamentManagersComponent);
    fixture.componentRef.setInput('tournamentId', 'cup');
    fixture.componentRef.setInput('drawEnabled', false);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('finds all three identities once and reuses the unlinked participant for a first assignment', async () => {
    component.query.set('Hill');
    expect(component.suggestions().length).toBe(3);
    component.query.set('Hill UNLINKED');
    const [entry] = component.suggestions();
    expect(entry.attendee?.id).toBe(unlinked.id);
    component.open(entry);
    component.toggle(component.draft()!, 'RefereeCoachLeader', true);
    service.saveManager.and.resolveTo(participant('unlinked', ['Referee', 'CoachReferee', 'RefereeCoachLeader']));
    component.save(component.draft()!);
    await fixture.whenStable();
    expect(service.saveManager).toHaveBeenCalledOnceWith(jasmine.objectContaining({ attendeeId: unlinked.id }));
    expect(component.cards().length).toBe(2);
    expect(component.directory().length).toBe(3);
  });

  it('renders one card with visible roles and preserves hidden assignments through a promotion', async () => {
    const cards: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('.manager-card');
    expect(cards.length).toBe(1);
    expect(Array.from(cards[0].querySelectorAll('p-badge'), (badge) => badge.textContent?.trim())).toEqual([
      'Panel Chair',
    ]);
    cards[0].click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#manager-first').readOnly).toBeTrue();
    expect(fixture.nativeElement.querySelector('#GameAllocator')).toBeNull();
    component.toggle(component.draft()!, 'TournamentManager', true);
    expect(component.draft()?.roles).toEqual(['GameAllocator', 'RefereeCoachLeader', 'TournamentManager']);
    component.close();
    fixture.componentRef.setInput('drawEnabled', true);
    fixture.detectChanges();
    expect(Array.from(cards[0].querySelectorAll('p-badge'), (badge) => badge.textContent?.trim())).toEqual([
      'Games manager',
      'Panel Chair',
    ]);
    expect(service.saveManager).not.toHaveBeenCalled();
  });

  it('shows a danger Remove button before removing an assignment', async () => {
    fixture.nativeElement.querySelector('.remove').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const remove = document.querySelector('[role="alertdialog"] button.p-button-danger');
    expect(remove?.textContent?.trim()).toBe('Remove');
    expect(service.saveManager).not.toHaveBeenCalled();
  });

  it('lets an organizer select the three referee management roles and displays their badges on one card', async () => {
    const roles = ['RefereeManager', 'RefereeUpgradeManager', 'RefereeRankManager'] as const;
    const entry = component.directory().find((item) => item.attendee?.id === unlinked.id)!;
    component.open(entry);
    fixture.detectChanges();
    await fixture.whenStable();
    for (const role of roles) {
      const checkbox: HTMLInputElement = fixture.nativeElement.querySelector('#' + role);
      expect(checkbox.disabled).toBeFalse();
      checkbox.click();
      fixture.detectChanges();
    }
    service.saveManager.and.resolveTo(participant(unlinked.id, [...unlinked.roles, ...roles]));
    component.save(component.draft()!);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.saveManager.calls.mostRecent().args[0].edit?.roles).toEqual([...roles]);
    const card = Array.from(fixture.nativeElement.querySelectorAll('.manager-card') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.includes(unlinked.person!.email!))!;
    expect(Array.from(card.querySelectorAll('p-badge'), (badge) => badge.textContent?.trim())).toEqual([
      'Referee manager', 'Referee upgrade manager', 'Referee ranking manager',
    ]);
  });

  it('preselects Tournament manager in both creation paths and shows the Panel Chair prerequisite', async () => {
    const newPerson = component.directory().find((entry) => entry.person?.id === 'new')!;
    for (const entry of [undefined, newPerson]) {
      component.open(entry);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const manager: HTMLInputElement = fixture.nativeElement.querySelector('#TournamentManager');
      expect(manager.checked).toBeTrue();
      manager.click();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(component.draft()?.roles).toEqual([]);
      expect(fixture.nativeElement.querySelector('#RefereeCoachLeader').disabled).toBeTrue();
      expect(fixture.nativeElement.querySelectorAll('form p-message').length).toBe(1);
      component.close();
      fixture.detectChanges();
    }
    expect(service.saveManager).not.toHaveBeenCalled();
  });

  it('enables Panel Chair only for either stored referee coach role when editing', async () => {
    const entry = component.directory().find((item) => item.attendee?.id === unlinked.id)!;
    for (const role of ['Coach', 'CoachReferee', 'PlayerCoach', 'PlayerCoachReferee'] as const) {
      component.open({ ...entry, attendee: participant(unlinked.id, [role]) });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const eligible = role === 'Coach' || role === 'CoachReferee';
      expect(fixture.nativeElement.querySelector('#TournamentManager').checked).toBeFalse();
      for (const id of ['RefereeCoachLeader', 'RefereeUpgradeManager', 'RefereeRankManager']) {
        expect(fixture.nativeElement.querySelector('#' + id).disabled).toBe(!eligible);
        expect(fixture.nativeElement.querySelector(`label[for="${id}"]`).textContent.includes('*')).toBe(!eligible);
      }
      expect(fixture.nativeElement.querySelectorAll('form p-message').length).toBe(eligible ? 0 : 1);
    }
  });
});
