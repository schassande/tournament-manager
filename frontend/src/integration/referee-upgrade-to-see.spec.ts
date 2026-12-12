import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { TournamentRefereeUpgradeComponent } from '../page/tournament-referee-upgrade.page';
import { AttendeeService } from '../service/attendee.service';
import { PersonService } from '../service/person.service';
import { RefereeUpgradeCoachVoteService } from '../service/referee-upgrade/referee-upgrade-coach-vote.service';
import { RefereeUpgradePanelVoteService } from '../service/referee-upgrade/referee-upgrade-panel-vote.service';
import { TournamentService } from '../service/tournament.service';
import { UserService } from '../service/user.service';

describe('Referee upgrade follow-up cards', () => {
  let fixture: ComponentFixture<TournamentRefereeUpgradeComponent>;
  let page: TournamentRefereeUpgradeComponent;
  let panel: HTMLElement;

  beforeEach(async () => {
    const referees = [
      { id: 'r1', person: { lastName: 'Noël', firstName: 'Eva' },
        referee: { badge: 2, badgeSystem: 4, category: 'S', upgrade: { badge: 3 } } },
      { id: 'r2', person: { lastName: 'Avery', firstName: 'Sam' },
        referee: { badge: 1, badgeSystem: 4, category: 'O', upgrade: { badge: 2 } } },
    ];
    const coaches = ['Bea', 'Al', 'Jo'].map((shortName) => ({ id: shortName, person: { shortName } }));
    const votes = [
      { refereeAttendeeId: 'r1', needToSee: ['Bea', 'Al', 'Al', 'removed'], needToTalk: 'Al', vote: 'Not yet' },
      { refereeAttendeeId: 'r2', needToSee: ['Al'], needToTalk: 'Bea', vote: 'Not yet' },
    ];
    const coachVotes = [
      { refereeAttendeeId: 'r1', coachAttendeeId: 'Bea', vote: 'Possible', comments: ['Watch positioning.', ' '] },
      { refereeAttendeeId: 'r1', coachAttendeeId: 'Al', vote: 'Not yet', comments: ['Discuss the restart.'] },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideNoopAnimations(),
        { provide: TournamentService, useValue: { currentTournament: () => ({ id: 't1' }) } },
        { provide: UserService, useValue: { currentUser$: () => null } },
        { provide: AttendeeService, useValue: {
          findTournamentReferees: () => of(referees),
          findTournamentRefereeCoaches: () => of(coaches),
        } },
        { provide: RefereeUpgradePanelVoteService, useValue: { findByTournament: () => of(votes) } },
        { provide: RefereeUpgradeCoachVoteService, useValue: { findByTournament: () => of(coachVotes) } },
        { provide: PersonService, useValue: {} },
        { provide: Router, useValue: {} },
      ],
    });
    fixture = TestBed.createComponent(TournamentRefereeUpgradeComponent);
    page = fixture.componentInstance;
    page.activeTab.set('see');
    await render();
    panel = fixture.nativeElement.querySelector('.to-see-cards').closest('p-tabpanel');
  });

  /** Applies control changes and waits for Angular forms and tabs to finish rendering. */
  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Reads the visible fields in DOM order while ignoring template formatting whitespace. */
  function texts(selector: string): string[] {
    return Array.from(panel.querySelectorAll(selector), (node) => node.textContent!.trim().replace(/\s+/g, ' '));
  }

  it('shows one discussion card per referee with the assigned coach and comments from all authors', async () => {
    const talkTab = fixture.nativeElement.querySelector('[role="tab"][aria-label="To talk"]') as HTMLElement;
    talkTab.focus();
    talkTab.click();
    await render();
    panel = fixture.nativeElement.querySelector('#talk-coach-filter').closest('p-tabpanel');
    expect(texts('h3')).toEqual(['2/4 Senior Noël Eva', '1/4 Open Avery Sam']);
    expect(texts('header > span')).toEqual(['Al', 'Bea']);
    expect(panel.querySelectorAll('p-card')[1].querySelectorAll('li').length).toBe(0);
    expect(texts('p-card [role="status"]')).toEqual(['Bea must provide a comment.']);
    const missing = panel.querySelector<HTMLInputElement>('#talk-missing-comments')!;
    missing.click();
    await render();
    expect(texts('h3')).toEqual(['1/4 Open Avery Sam']);

    page.coachFilter.set('Al');
    await render();
    expect(texts('h3')).toEqual([]);
    missing.click();
    await render();
    expect(texts('h3')).toEqual(['2/4 Senior Noël Eva']);
    expect(texts('li')).toEqual(['Bea: Watch positioning.', 'Al: Discuss the restart.']);
    const title = panel.querySelector('h3')!;
    const coach = panel.querySelector('header > span')!.getBoundingClientRect();
    expect(getComputedStyle(title).fontWeight).toBe('700');
    expect(coach.left).toBeGreaterThan(title.getBoundingClientRect().right);
    expect(coach.top).toBeCloseTo(title.getBoundingClientRect().top, 0);
  });

  it('aligns the mode selector and active filters on wide panels and wraps them on narrow panels', async () => {
    const modes = panel.querySelector<HTMLElement>('[role="radiogroup"]')!;
    const pageContainer = panel.closest<HTMLElement>('.page')!;
    pageContainer.style.width = '1200px';
    for (const mode of ['coach', 'referee'] as const) {
      page.toSeeMode.set(mode);
      await render();
      const bounds = modes.getBoundingClientRect();
      for (const label of panel.querySelectorAll('label[for$="-filter"]')) {
        const filter = label.getBoundingClientRect();
        expect(filter.left).toBeGreaterThan(bounds.right);
        expect(filter.top).toBeLessThan(bounds.bottom);
        expect(filter.bottom).toBeGreaterThan(bounds.top);
      }
    }
    pageContainer.style.width = '320px';
    const name = panel.querySelector('#see-name-filter')!.getBoundingClientRect();
    expect(name.top).toBeGreaterThan(modes.getBoundingClientRect().bottom);
  });

  it('groups assignments by coach by default and ignores inactive referee filters', async () => {
    page.nameFilter.set('unmatched');
    await render();
    expect(texts('h3')).toEqual(['Al', 'Bea']);
    expect(texts('p-card:first-child li')).toEqual(['1/4 Open Avery Sam', '2/4 Senior Noël Eva']);
    expect(panel.querySelector('#see-name-filter')).toBeNull();
    page.coachFilter.set('Bea');
    await render();
    expect(texts('h3')).toEqual(['Bea']);
    expect(texts('li')).toEqual(['2/4 Senior Noël Eva']);
  });

  it('switches by radio and combines badge, category and name filters independently of coach selection', async () => {
    page.coachFilter.set('Bea');
    panel.querySelector<HTMLInputElement>('#see-by-referee')!.click();
    await render();
    expect(panel.querySelector('#see-coach-filter')).toBeNull();
    expect(texts('h3')).toEqual(['1/4 Open Avery Sam', '2/4 Senior Noël Eva']);
    const name = panel.querySelector<HTMLInputElement>('#see-name-filter')!;
    name.value = 'EVA noel';
    name.dispatchEvent(new Event('input'));
    page.badgeFilter.set(2);
    page.categoryFilter.set('S');
    await render();
    expect(texts('h3')).toEqual(['2/4 Senior Noël Eva']);
    expect(texts('li')).toEqual(['Al', 'Bea']);
    page.categoryFilter.set('O');
    await render();
    expect(texts('h3')).toEqual([]);
    page.categoryFilter.set('S');
    page.badgeFilter.set(1);
    await render();
    expect(texts('h3')).toEqual([]);
    panel.querySelector<HTMLInputElement>('#see-by-coach')!.click();
    await render();
    expect(texts('h3')).toEqual(['Bea']);
  });
});
