import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import {
  Attendee,
  RefereeBadgeColor,
  RefereeBadgeColors,
  RefereeCategory,
  RefereeUpgradeCoachVote,
  RefereeUpgradePanelVote,
  UpgradeVote,
} from '@tournament-manager/persistent-data-model';
import { forkJoin, map, Observable, of, switchMap, take } from 'rxjs';
import { MultiSelectModule } from 'primeng/multiselect';
import { RadioButtonModule } from 'primeng/radiobutton';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { TextareaModule } from 'primeng/textarea';
import { AbstractTournamentPage } from '../component/tournament-abstract.page';
import { AttendeeService } from '../service/attendee.service';
import { PersonService } from '../service/person.service';
import { RefereeUpgradeCoachVoteService } from '../service/referee-upgrade/referee-upgrade-coach-vote.service';
import { RefereeUpgradePanelVoteService } from '../service/referee-upgrade/referee-upgrade-panel-vote.service';
import { indexToSeeAssignments } from '../service/referee-upgrade/to-see-assignments';
import { UserService } from '../service/user.service';

/** Page used by referee coaches to evaluate and deliberate referee upgrades. */
@Component({
  selector: 'app-tournament-referee-upgrade',
  standalone: true,
  imports: [
    CardModule,
    InputTextModule,
    CommonModule, 
    FormsModule, 
    MultiSelectModule,
    RadioButtonModule,
    SelectModule, 
    TabsModule, 
    TextareaModule],
  template: `
    @if (tournament() && dataLoaded()) {
      <div class="page">
        @if (referees().length === 0) {
          <p class="empty-state">No referee is currently seeking an upgrade.</p>
        } @else {
        <p-tabs [value]="activeTab()" (valueChange)="activeTab.set($event.toString())">
          <p-tablist>
            @for (tab of tabs; track tab.value) {
              <p-tab [value]="tab.value" [attr.aria-label]="tab.label" [title]="tab.label">
                <span class="tab-heading">
                  <i [class]="'pi ' + tab.icon" aria-hidden="true"></i>
                  <span class="tab-label">{{ tab.label }}</span>
                </span>
              </p-tab>
            }
          </p-tablist>
          <p-tabpanels>
            <p-tabpanel value="coach">
              <div class="filters vote-filters">
                <div class="filter-field">
                  <label for="coach-name-filter">Name</label>
                  <input pInputText id="coach-name-filter" type="search" size="16" [ngModel]="nameFilter()"
                    (ngModelChange)="nameFilter.set($event)" />
                </div>
                <div class="filter-field">
                  <label for="coach-badge-filter">Badge</label>
                  <p-select inputId="coach-badge-filter" [options]="badgeOptions" [ngModel]="badgeFilter()" (ngModelChange)="badgeFilter.set($event)" optionLabel="label" optionValue="value" placeholder="Any badge" />
                </div>
                <div class="filter-field">
                  <label for="coach-category-filter">Category</label>
                  <p-select inputId="coach-category-filter" [options]="categoryOptions" [ngModel]="categoryFilter()" (ngModelChange)="categoryFilter.set($event)" optionLabel="label" optionValue="value" placeholder="Any category" />
                </div>
                <div class="filter-field">
                  <label for="coach-vote-filter">Vote</label>
                  <p-select inputId="coach-vote-filter" [options]="voteFilterOptions" optionLabel="label"
                    optionValue="value" [ngModel]="voteFilter()" (ngModelChange)="voteFilter.set($event)"
                    placeholder="All" />
                </div>
                <span class="vote-count" role="status">
                  {{ coachVotePercentage() }}% of votes completed
                </span>
              </div>
              <div class="vote-cards">
                @for (row of filteredCoachRows(); track row.attendee.id) {
                  @let headingId = 'coach-referee-' + row.attendee.id;
                  <p-card role="article" [attr.aria-labelledby]="headingId">
                    <div class="vote-card-content">
                      <ng-container *ngTemplateOutlet="cardIdentity; context: { $implicit: row, headingId }" />
                      <div class="coach-vote-fields">
                        <p-select [inputId]="'coach-vote-' + row.attendee.id" ariaLabel="Vote" size="large"
                          [options]="voteOptions" [fluid]="true" [styleClass]="voteClass(row.vote)" appendTo="body"
                          [(ngModel)]="row.vote" [disabled]="!canEdit()" (onChange)="saveCoachVote(row)" />
                        <textarea pTextarea autoResize [id]="'coach-comment-' + row.attendee.id" rows="1" [fluid]="true"
                          aria-label="Comment" [(ngModel)]="row.commentText" [disabled]="!canEdit()"
                          (blur)="saveCoachVote(row)"></textarea>
                      </div>
                    </div>
                  </p-card>
                }
              </div>
            </p-tabpanel>

            <p-tabpanel value="panel">
              <div class="filters vote-filters">
                <div class="filter-field">
                  <label for="panel-name-filter">Name</label>
                  <input pInputText id="panel-name-filter" type="search" size="16" [ngModel]="nameFilter()"
                    (ngModelChange)="nameFilter.set($event)" />
                </div>
                <div class="filter-field">
                  <label for="panel-badge-filter">Badge</label>
                  <p-select inputId="panel-badge-filter" [options]="badgeOptions" 
                    [ngModel]="badgeFilter()" (ngModelChange)="badgeFilter.set($event)" 
                    optionLabel="label" optionValue="value" placeholder="Any badge" />
                </div>
                <div class="filter-field">
                  <label for="panel-category-filter">Category</label>
                  <p-select inputId="panel-category-filter" [options]="categoryOptions" 
                    [ngModel]="categoryFilter()" (ngModelChange)="categoryFilter.set($event)" 
                    optionLabel="label" optionValue="value" placeholder="Any category" />
                </div>
                <div class="filter-field">
                  <label for="panel-vote-filter">Vote</label>
                  <p-select inputId="panel-vote-filter" [options]="voteFilterOptions" optionLabel="label"
                    optionValue="value" [ngModel]="panelVoteFilter()" (ngModelChange)="panelVoteFilter.set($event)"
                    placeholder="All" />
                </div>
                <span class="vote-count" role="status">
                  {{ panelVotePercentage() }}% of votes completed
                </span>
              </div>
              <div class="vote-cards">
                @for (row of filteredPanelRows(); track row.attendee.id) {
                  @let headingId = 'panel-referee-' + row.attendee.id;
                  <p-card class="panel-card" role="article" [attr.aria-labelledby]="headingId">
                    <div class="vote-card-content">
                      <ng-container *ngTemplateOutlet="cardIdentity; context: { $implicit: row, headingId }" />
                      <div class="panel-fields">
                        <p-select ariaLabel="Panel Vote" size="large" [options]="voteOptions" [fluid]="true"
                          [styleClass]="voteClass(row.panelVote.vote)" appendTo="body" [(ngModel)]="row.panelVote.vote"
                          [disabled]="!canEdit()" (onChange)="savePanelVote(row)" />
                        @if (row.panelVote.vote === 'Not yet') {
                          <div class="follow-up-field" title="Need to talk">
                            <i class="pi pi-comment" aria-hidden="true"></i>
                            <p-select ariaLabel="Need to talk" placeholder="Nobody" [options]="talkCoachOptions()"
                              optionLabel="label" optionValue="value" [fluid]="true" appendTo="body"
                              [(ngModel)]="row.panelVote.needToTalk" [disabled]="!canEdit()"
                              (onChange)="savePanelVote(row)" />
                          </div>
                        } @else if (row.panelVote.vote !== 'Yes') {
                          <div class="follow-up-field" title="Need to See">
                            <i class="pi pi-eye" aria-hidden="true"></i>
                            <p-multiselect ariaLabel="Need to See" placeholder="Need to See" [options]="coaches()"
                              optionLabel="attendee.person.shortName" optionValue="attendee.id" [fluid]="true"
                              appendTo="body" [(ngModel)]="row.panelVote.needToSee" [disabled]="!canEdit()"
                              (onChange)="savePanelVote(row)" />
                          </div>
                        }
                      </div>
                    </div>
                    @if (row.coachVoteGroups.length) {
                      <ul class="panel-coach-votes" aria-label="Coach votes">
                        @for (group of row.coachVoteGroups; track group.vote) {
                          <li>
                            <span class="coach-vote-total">
                              <strong [style.background-color]="voteColor(group.vote).background"
                                [style.color]="voteColor(group.vote).font">{{ group.vote }}</strong>
                              ({{ group.coaches.length }}):
                            </span>
                            @for (coach of group.coaches; track coach.attendee.id) {
                              <span>
                                {{ coach.attendee.person?.shortName }}
                                ({{ coach.attendee.refereeCoach?.badge }}/{{ coach.attendee.refereeCoach?.badgeSystem }})
                              </span>
                            }
                          </li>
                        }
                      </ul>
                    }
                    @if (row.comments.length) {
                      <ul class="panel-comments" aria-label="Coach comments">
                        @for (line of row.comments; track $index) {
                          <li>{{ line }}</li>
                        }
                      </ul>
                    } @else if (row.panelVote.vote === 'Not yet') {
                      <p class="panel-reasons-error" role="status">
                        {{ reasonAuthors(row.coachVoteGroups) }} should provide reasons
                      </p>
                    }
                  </p-card>
                }
              </div>
            </p-tabpanel>

            <p-tabpanel value="upgraded">
              <div class="filters vote-filters">
                <div class="filter-field">
                  <label for="upgraded-badge-filter">Badge</label>
                  <p-select inputId="upgraded-badge-filter" [options]="badgeOptions" [ngModel]="badgeFilter()"
                    (ngModelChange)="badgeFilter.set($event)" optionLabel="label" optionValue="value"
                    placeholder="Any badge" />
                </div>
                <div class="filter-field">
                  <label for="upgraded-category-filter">Category</label>
                  <p-select inputId="upgraded-category-filter" [options]="categoryOptions" [ngModel]="categoryFilter()"
                    (ngModelChange)="categoryFilter.set($event)" optionLabel="label" optionValue="value"
                    placeholder="Any category" />
                </div>
              </div>
              <div class="summary-cards">
                @for (row of upgradedRows(); track row.attendee.id) {
                  @let headingId = 'upgraded-referee-' + row.attendee.id;
                  <p-card role="article" [attr.aria-labelledby]="headingId">
                    <div class="upgraded-card-content">
                      <span class="badge-value" [style.background-color]="badgeColor(row).background"
                        [style.color]="badgeColor(row).font">
                        {{ currentBadge(row) }}/{{ row.attendee.referee?.badgeSystem }}
                      </span>
                      <span>{{ categoryLabel(row.attendee.referee?.category) }}</span>
                      <h3 [id]="headingId">{{ row.attendee.person?.lastName }} {{ row.attendee.person?.firstName }}</h3>
                    </div>
                  </p-card>
                }
              </div>
            </p-tabpanel>
            <p-tabpanel value="see">
              <div class="filters vote-filters">
                <div class="to-see-modes" role="radiogroup" aria-label="Group assignments">
                  <div class="filter-field">
                    <p-radiobutton inputId="see-by-coach" name="see-mode" value="coach" [(ngModel)]="toSeeMode" />
                    <label for="see-by-coach">By coach</label>
                  </div>
                  <div class="filter-field">
                    <p-radiobutton inputId="see-by-referee" name="see-mode" value="referee" [(ngModel)]="toSeeMode" />
                    <label for="see-by-referee">By referee</label>
                  </div>
                </div>
                @if (toSeeMode() === 'coach') {
                  <div class="filter-field">
                    <label for="see-coach-filter">Coach</label>
                    <p-select inputId="see-coach-filter" [options]="coachOptions()" [(ngModel)]="coachFilter"
                      optionLabel="label" optionValue="value" placeholder="Any coach" />
                  </div>
                } @else {
                  <div class="filter-field">
                    <label for="see-name-filter">Name</label>
                    <input pInputText id="see-name-filter" type="search" size="16" [(ngModel)]="nameFilter" />
                  </div>
                  <div class="filter-field">
                    <label for="see-badge-filter">Badge</label>
                    <p-select inputId="see-badge-filter" [options]="badgeOptions" [(ngModel)]="badgeFilter"
                      optionLabel="label" optionValue="value" placeholder="Any badge" />
                  </div>
                  <div class="filter-field">
                    <label for="see-category-filter">Category</label>
                    <p-select inputId="see-category-filter" [options]="categoryOptions" [(ngModel)]="categoryFilter"
                      optionLabel="label" optionValue="value" placeholder="Any category" />
                  </div>
                }
              </div>
              <div class="summary-cards to-see-cards">
                @if (toSeeMode() === 'coach') {
                  @for (group of toSeeByCoach(); track group.coach.attendee.id) {
                    @let headingId = 'see-coach-' + group.coach.attendee.id;
                    <p-card role="article" [attr.aria-labelledby]="headingId">
                      <h3 [id]="headingId">{{ group.coach.attendee.person?.shortName }}</h3>
                      <ul>
                        @for (referee of group.referees; track referee.attendee.id) {
                          <li><ng-container *ngTemplateOutlet="refereeSummary; context: { $implicit: referee }" /></li>
                        }
                      </ul>
                    </p-card>
                  } @empty {
                    <p role="status">No assignments to show.</p>
                  }
                } @else {
                  @for (group of toSeeByReferee(); track group.referee.attendee.id) {
                    @let headingId = 'see-referee-' + group.referee.attendee.id;
                    <p-card role="article" [attr.aria-labelledby]="headingId">
                      <h3 [id]="headingId">
                        <ng-container *ngTemplateOutlet="refereeSummary; context: { $implicit: group.referee }" />
                      </h3>
                      <ul>
                        @for (coach of group.coaches; track coach.attendee.id) {
                          <li>{{ coach.attendee.person?.shortName }}</li>
                        }
                      </ul>
                    </p-card>
                  } @empty {
                    <p role="status">No assignments to show.</p>
                  }
                }
              </div>
            </p-tabpanel>
            <p-tabpanel value="talk">
              <div class="filters vote-filters">
                <div class="filter-field">
                  <label for="talk-coach-filter">Coach</label>
                  <p-select inputId="talk-coach-filter" [options]="coachOptions()" [(ngModel)]="coachFilter"
                    optionLabel="label" optionValue="value" placeholder="Any coach" />
                </div>
                <div class="filter-field">
                  <input id="talk-missing-comments" type="checkbox" [(ngModel)]="missingCommentsOnly" />
                  <label for="talk-missing-comments">Missing comments only</label>
                </div>
              </div>
              <div class="summary-cards">
                @for (row of toTalkRows(); track row.attendee.id) {
                  @let headingId = 'talk-referee-' + row.attendee.id;
                  <p-card role="article" [attr.aria-labelledby]="headingId">
                    <header class="talk-card-header">
                      <h3 [id]="headingId">
                        <ng-container *ngTemplateOutlet="refereeSummary; context: { $implicit: row }" />
                      </h3>
                      <span>{{ row.coachShortName }}</span>
                    </header>
                    @if (row.comments.length) {
                      <ul aria-label="Coach comments">
                        @for (comment of row.comments; track $index) {
                          <li>{{ comment }}</li>
                        }
                      </ul>
                    } @else {
                      <p class="panel-reasons-error" role="status">{{ row.coachShortName }} must provide a comment.</p>
                    }
                  </p-card>
                } @empty {
                  <p role="status">No assignments to show.</p>
                }
              </div>
            </p-tabpanel>
          </p-tabpanels>
        </p-tabs>
        }
      </div>
    }

    <ng-template #refereeSummary let-row>
      <span class="badge-value" [style.background-color]="badgeColor(row).background" [style.color]="badgeColor(row).font">
        {{ currentBadge(row) }}/{{ row.attendee.referee?.badgeSystem }}
      </span>
      {{ categoryLabel(row.attendee.referee?.category) }}
      {{ row.attendee.person?.lastName }} {{ row.attendee.person?.firstName }}
    </ng-template>

    <ng-template #cardIdentity let-row let-headingId="headingId">
      <div class="referee-details">
        <span class="badge-value" [style.background-color]="badgeColor(row).background"
          [style.color]="badgeColor(row).font">
          {{ currentBadge(row) }}/{{ row.attendee.referee?.badgeSystem }}
        </span>
        <span>{{ categoryLabel(row.attendee.referee?.category) }}</span>
        @if (row.attendee.person?.gender; as gender) {
          <span>{{ gender }}</span>
        }
      </div>
      @let refereeName = ((row.attendee.person?.lastName ?? '') + ' ' +
        (row.attendee.person?.firstName ?? '')).trim();
      <h3 class="referee-name" [id]="headingId" [title]="refereeName">
        {{ refereeName }}
      </h3>
    </ng-template>

  `,
  styles: [`
    .page {
      margin: 0 auto;
      container: upgrade-page / inline-size;
    }
    .tab-heading {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
    @media (width < 600px) {
      .tab-label {
        display: none;
      }
    }
    .filters { display: flex; align-items: center; gap: 1rem; flex-wrap: nowrap; margin-bottom: 0.75rem; }
    .vote-filters {
      flex-wrap: wrap;
    }
    .to-see-modes {
      display: flex;
      align-items: center;
      gap: inherit;
    }
    .vote-cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
      gap: 1rem;
    }
    .summary-cards {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.5rem;
    }
    .upgraded-card-content {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.375rem 0.75rem;
      overflow-wrap: anywhere;
    }
    .upgraded-card-content h3 {
      margin: 0;
    }
    .to-see-cards h3,
    .talk-card-header h3 {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .summary-cards ul {
      margin: 0.5rem 0 0;
      padding-inline-start: 1.5rem;
      overflow-wrap: anywhere;
    }
    .talk-card-header {
      display: grid;
      grid-template-columns: minmax(0, 1fr) fit-content(45%);
      align-items: start;
      gap: 0.75rem;
    }
    .talk-card-header h3 {
      font-weight: 700;
    }
    .talk-card-header > span {
      text-align: end;
      overflow-wrap: anywhere;
    }
    .vote-card-content {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 0.375rem 0.5rem;
    }
    .referee-details {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      white-space: nowrap;
    }
    .referee-name {
      margin: 0;
      text-align: end;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .coach-vote-fields,
    .panel-fields {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.375rem;
    }
    .follow-up-field {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 0.5rem;
    }
    .panel-coach-votes {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
      margin: 0.5rem 0 0;
      padding: 0;
      list-style: none;
    }
    .panel-coach-votes li {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.125rem 0.5rem;
      padding: 0.125rem 0.5rem;
      overflow-wrap: anywhere;
    }
    .coach-vote-total {
      white-space: nowrap;
    }
    .coach-vote-total strong {
      padding-inline: 0.25rem;
      border-radius: 0.25rem;
    }
    .panel-comments {
      margin: 0.375rem 0 0;
      padding-inline-start: 1.25rem;
      overflow-wrap: anywhere;
    }
    .panel-card {
      align-self: start;
    }
    .panel-reasons-error {
      margin: 0.375rem 0 0;
      text-align: right;
      overflow-wrap: anywhere;
      color: var(--p-red-700, #b91c1c);
    }
    @container upgrade-page (min-width: 60rem) {
      .vote-cards {
        grid-template-columns: minmax(0, 1fr);
        gap: 0.5rem;
        --p-card-body-padding: 0.375rem 0.75rem;
      }
      .vote-card-content {
        grid-template-columns: auto minmax(0, 1.4fr) 11rem minmax(8rem, 1fr);
        gap: 0.75rem;
      }
      .referee-name {
        text-align: start;
      }
      .coach-vote-fields,
      .panel-fields {
        display: contents;
      }
    }
    .vote-count {
      margin-inline-start: auto;
      white-space: nowrap;
    }
    .filter-field { display: flex; align-items: center; gap: 0.4rem; white-space: nowrap; }
    .filter-field label { font-weight: 600; }
    .badge-value { display: inline-block; min-width: 2.5rem; padding: 0.2rem 0.4rem; border-radius: 0.25rem; text-align: center; }
    .vote-yes, .vote-yes .p-select-label { background: #b7e4c7 !important; color: black !important; }
    .vote-not-yet, .vote-not-yet .p-select-label { background: #f4b6b6 !important; color: black !important; }
    .vote-possible, .vote-possible .p-select-label { background: #b8c7f2 !important; color: black !important; }
    .vote-dns, .vote-dns .p-select-label { background: #e0e0e0 !important; color: black !important; }
    .vote-voting, .vote-voting .p-select-label { background: transparent !important; color: inherit !important; }
    .empty-state { margin: 2rem; text-align: center; }
  `],
})
export class TournamentRefereeUpgradeComponent extends AbstractTournamentPage {
  private readonly attendeeService = inject(AttendeeService);
  private readonly personService = inject(PersonService);
  private readonly userService = inject(UserService);
  private readonly coachVoteService = inject(RefereeUpgradeCoachVoteService);
  private readonly panelVoteService = inject(RefereeUpgradePanelVoteService);

  readonly tabs = [
    { value: 'coach', label: 'Coach vote', icon: 'pi-user-edit' },
    { value: 'panel', label: 'Panel Vote', icon: 'pi-users' },
    { value: 'upgraded', label: 'Upgraded', icon: 'pi-angle-double-up' },
    { value: 'see', label: 'To See', icon: 'pi-eye' },
    { value: 'talk', label: 'To talk', icon: 'pi-comment' },
  ];
  readonly activeTab = signal('coach');
  readonly toSeeMode = signal<'coach' | 'referee'>('coach');
  readonly referees = signal<RefereeUpgradeReferee[]>([]);
  readonly coaches = signal<RefereeUpgradeCoach[]>([]);
  readonly panelCoaches = computed(() => [...this.coaches()].sort((a, b) =>
    (a.attendee.person?.shortName ?? '').localeCompare(b.attendee.person?.shortName ?? ''),
  ));
  readonly coachVotes = signal<RefereeUpgradeCoachVote[]>([]);
  readonly panelVotes = signal<RefereeUpgradePanelVote[]>([]);
  readonly currentCoach = signal<Attendee | undefined>(undefined);
  readonly dataLoaded = signal(false);
  readonly nameFilter = signal('');
  badgeFilter = signal<number | null>(null);
  categoryFilter = signal<RefereeCategory | null>(null);
  readonly voteFilter = signal<UpgradeVote | null>(null);
  readonly panelVoteFilter = signal<UpgradeVote | null>(null);
  coachFilter = signal<string | null>(null);

  readonly voteOptions: UpgradeVote[] = ['Yes', 'Possible', 'Not yet', 'DNS', 'Voting'];
  readonly voteFilterOptions = [
    { label: 'All', value: null },
    ...this.voteOptions.map((vote) => ({ label: vote, value: vote })),
  ];
  readonly badgeOptions = [{ label: 'All', value: null }, ...[1, 2, 3, 4, 5].map((value) => ({ label: `${value}`, value }))];
  readonly categoryOptions = [
    { label: 'All', value: null },
    { label: 'Junior', value: 'J' as RefereeCategory }, { label: 'Open', value: 'O' as RefereeCategory },
    { label: 'Senior', value: 'S' as RefereeCategory }, { label: 'Master', value: 'M' as RefereeCategory },
  ];

  readonly talkCoachOptions = computed(() => [
    { label: 'Nobody', value: null },
    ...this.coaches().map((coach) => ({ label: coach.attendee.person?.shortName ?? '', value: coach.attendee.id })),
  ]);
  readonly coachOptions = computed(() => [
    { label: 'All', value: null },
    ...this.coaches().map((coach) => ({ label: coach.attendee.person?.shortName ?? '', value: coach.attendee.id })),
  ]);

  readonly coachRows = computed<CoachVoteRow[]>(() => this.filteredReferees().map((referee) => {
    const coachId = this.currentCoach()?.id;
    const vote = this.coachVotes().find((item) => item.refereeAttendeeId === referee.attendee.id && item.coachAttendeeId === coachId);
    return { ...referee, vote: vote?.vote ?? 'Voting', commentText: (vote?.comments ?? []).join('\n') };
  }));

  readonly filteredCoachRows = computed(() => {
    const vote = this.voteFilter();
    const rows = vote === null ? this.coachRows() : this.coachRows().filter((row) => row.vote === vote);
    return this.filterByName(rows);
  });
  readonly coachVotePercentage = computed(() =>
    this.completedVotePercentage(this.filteredCoachRows().map((row) => row.vote)),
  );

  readonly panelRows = computed<PanelVoteRow[]>(() => this.filteredReferees().map((referee) => {
    const panelVote = this.panelVotes().find((item) => item.refereeAttendeeId === referee.attendee.id) ?? this.newPanelVote(referee.attendee.id);
    return {
      ...referee,
      panelVote: { ...panelVote, needToSee: [...panelVote.needToSee] },
      coachVoteGroups: this.groupCoachesByVote(referee.attendee.id),
      comments: this.aggregateCommentsFor(referee.attendee.id),
    };
  }));

  readonly filteredPanelRows = computed(() => {
    const vote = this.panelVoteFilter();
    const rows = vote === null ? this.panelRows() : this.panelRows().filter((row) => row.panelVote.vote === vote);
    return this.filterByName(rows);
  });
  readonly panelVotePercentage = computed(() =>
    this.completedVotePercentage(this.filteredPanelRows().map((row) => row.panelVote.vote)),
  );

  readonly upgradedRows = computed(() => this.filteredReferees().filter((referee) =>
    this.panelVotes().find((vote) => vote.refereeAttendeeId === referee.attendee.id)?.vote === 'Yes'));

  private readonly toSeeAssignments = computed(() =>
    indexToSeeAssignments(this.referees(), this.coaches(), this.panelVotes()),
  );
  readonly toSeeByCoach = computed(() => {
    const { refereesByCoach } = this.toSeeAssignments();
    return this.panelCoaches()
      .filter((coach) => this.coachFilter() === null || coach.attendee.id === this.coachFilter())
      .map((coach) => ({ coach, referees: refereesByCoach.get(coach.attendee.id) ?? [] }))
      .filter((group) => group.referees.length > 0);
  });
  readonly toSeeByReferee = computed(() => {
    const { coachesByReferee } = this.toSeeAssignments();
    return this.filterByName(this.filteredReferees())
      .map((referee) => ({ referee, coaches: coachesByReferee.get(referee.attendee.id) ?? [] }))
      .filter((group) => group.coaches.length > 0);
  });
  readonly missingCommentsOnly = signal(false);
  readonly toTalkRows = computed(() => {
    const rows = this.talkRows();
    return this.missingCommentsOnly() ? rows.filter((row) => row.comments.length === 0) : rows;
  });

  constructor() {
    super();
    effect(() => {
      const tournament = this.tournament();
      if (tournament) this.load(tournament.id);
    });
  }

  /** Whether the connected user is an attendee referee coach in this tournament. */
  canEdit(): boolean {
    return this.currentCoach()?.isRefereeCoach === true;
  }

  /** Return the current badge used by sorting and filtering. */
  currentBadge(row: RefereeUpgradeReferee): number {
    return row.attendee.referee?.badge ?? 0;
  }

  /** Convert the persisted referee category code to its display label. */
  categoryLabel(category: RefereeCategory | undefined): string {
    return ({ J: 'Junior', O: 'Open', S: 'Senior', M: 'Master' } as Record<RefereeCategory, string>)[category ?? 'O'];
  }

  /** Return the display colors associated with an upgrade vote. */
  voteColor(vote: UpgradeVote): { background: string; font: string } {
    return {
      Yes: { background: '#b7e4c7', font: 'black' },
      'Not yet': { background: '#f4b6b6', font: 'black' },
      Possible: { background: '#b8c7f2', font: 'black' },
      DNS: { background: '#e0e0e0', font: 'black' },
      Voting: { background: 'transparent', font: 'inherit' },
    }[vote];
  }

  /** Return the CSS class used to render a vote widget with its vote color. */
  voteClass(vote: UpgradeVote): string {
    return `vote-${vote.toLowerCase().replace(' ', '-')}`;
  }

  /** Return the configured colors for an arbitre's current badge. */
  badgeColor(row: RefereeUpgradeReferee): RefereeBadgeColor {
    return this.badgeColorForValues(this.currentBadge(row), row.attendee.referee?.badgeSystem);
  }

  /** Return the configured colors for a badge value and badge system. */
  badgeColorForValues(badge: number, badgeSystem: number | undefined): RefereeBadgeColor {
    return RefereeBadgeColors.find((color) => color.badgeSystem === badgeSystem && color.badge === badge)
      ?? { badgeSystem: 0, badge: 0, background: 'transparent', font: 'inherit' };
  }

  /** Persist the current coach's vote and split entered line breaks into comment lines. */
  saveCoachVote(row: CoachVoteRow): void {
    const coach = this.currentCoach();
    const tournament = this.tournament();
    if (!coach || !tournament || !this.canEdit()) return;
    const existing = this.coachVotes().find((vote) => vote.refereeAttendeeId === row.attendee.id && vote.coachAttendeeId === coach.id);
    const vote: RefereeUpgradeCoachVote = {
      id: existing?.id ?? '', lastChange: existing?.lastChange ?? 0,
      tournamentId: tournament.id, refereeAttendeeId: row.attendee.id, coachAttendeeId: coach.id,
      vote: row.vote, comments: row.commentText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    };
    this.coachVoteService.save(vote).subscribe((saved) => this.upsertCoachVote(saved));
  }

  /** Persist the panel decision and enforce the `needToTalk` business rule. */
  savePanelVote(row: PanelVoteRow): void {
    const coach = this.currentCoach();
    if (!coach || !this.canEdit()) return;
    row.panelVote.updatedByCoachAttendeeId = coach.id;
    this.panelVoteService.save(row.panelVote).subscribe((saved) => this.upsertPanelVote(saved));
  }

  /** Names the coaches who voted Not yet, falling back to the panel if none can be named. */
  protected reasonAuthors(groups: CoachVoteGroup[]): string {
    const group = groups.find(({ vote }) => vote === 'Not yet');
    const names = group?.coaches.map(({ attendee: { person } }) =>
      person?.shortName?.trim() || [person?.firstName, person?.lastName].filter(Boolean).join(' ').trim(),
    );
    return names?.filter(Boolean).join(', ') || 'The panel';
  }

  /** Groups this referee's coaches by vote, treating a missing vote as Voting. */
  private groupCoachesByVote(refereeAttendeeId: string): CoachVoteGroup[] {
    const votesByCoach = new Map(this.coachVotes()
      .filter((vote) => vote.refereeAttendeeId === refereeAttendeeId)
      .map((vote) => [vote.coachAttendeeId, vote.vote]));

    return this.voteOptions.map((vote) => ({
      vote,
      coaches: this.panelCoaches().filter((coach) => (votesByCoach.get(coach.attendee.id) ?? 'Voting') === vote),
    })).filter((group) => group.coaches.length > 0);
  }

  private load(tournamentId: string): void {
    this.dataLoaded.set(false);
    const user = this.userService.currentUser$();
    forkJoin({
      referees: this.loadReferees(tournamentId), coaches: this.loadCoaches(tournamentId),
      coachVotes: this.coachVoteService.findByTournament(tournamentId), panelVotes: this.panelVoteService.findByTournament(tournamentId),
      currentCoach: user
        ? this.attendeeService.findByEmail(tournamentId, user.email).pipe(
          take(1),
          map((attendees) => attendees.find((attendee) => attendee.isRefereeCoach)),
        )
        : of(undefined),
    }).subscribe(({ referees, coaches, coachVotes, panelVotes, currentCoach }) => {
      const activeRefereeIds = new Set(referees.map((referee) => referee.attendee.id));
      this.referees.set(referees);
      this.coaches.set(coaches);
      this.currentCoach.set(currentCoach);
      this.coachVotes.set(this.keepVotesForActiveReferees(coachVotes, activeRefereeIds));
      this.panelVotes.set(this.keepVotesForActiveReferees(panelVotes, activeRefereeIds));
      this.dataLoaded.set(true);
      this.ensureInitialVotes(
        tournamentId,
        referees,
        coaches,
        this.coachVotes(),
        this.panelVotes(),
      );
    });
  }

  /** Keep historical vote documents out of the active page state when their referee no longer seeks an upgrade. */
  private keepVotesForActiveReferees<T extends { refereeAttendeeId: string }>(
    votes: T[],
    activeRefereeIds: Set<string>): T[] {
    return votes.filter((vote) => activeRefereeIds.has(vote.refereeAttendeeId));
  }

  /** Create only the connected coach's missing votes and every missing panel decision. */
  private ensureInitialVotes(
    tournamentId: string,
    referees: RefereeUpgradeReferee[],
    coaches: RefereeUpgradeCoach[],
    coachVotes: RefereeUpgradeCoachVote[],
    panelVotes: RefereeUpgradePanelVote[],
  ): void {
    const currentCoach = this.currentCoach();
    const coachVoteSaves = currentCoach
      ? referees
        .filter((referee) => !coachVotes.some((vote) => vote.refereeAttendeeId === referee.attendee.id && vote.coachAttendeeId === currentCoach.id))
        .map((referee) => this.coachVoteService.save({
          id: '', lastChange: 0, tournamentId, refereeAttendeeId: referee.attendee.id,
          coachAttendeeId: currentCoach.id, vote: 'Voting', comments: [],
        }))
      : [];
    const panelVoteSaves = referees
      .filter((referee) => !panelVotes.some((vote) => vote.refereeAttendeeId === referee.attendee.id))
      .map((referee) => this.panelVoteService.save({
        id: '', lastChange: 0, tournamentId, refereeAttendeeId: referee.attendee.id,
        vote: 'Voting', updatedByCoachAttendeeId: currentCoach?.id ?? coaches[0]?.attendee.id ?? '',
        needToSee: [], needToTalk: null,
      }));
    if (coachVoteSaves.length) forkJoin(coachVoteSaves).subscribe((saved) => this.coachVotes.update((votes) => [...votes, ...saved]));
    if (panelVoteSaves.length) forkJoin(panelVoteSaves).subscribe((saved) => this.panelVotes.update((votes) => [...votes, ...saved]));
  }

  private loadReferees(tournamentId: string): Observable<RefereeUpgradeReferee[]> {
    return this.attendeeService.findTournamentReferees(tournamentId).pipe(
      map((attendees) => attendees.filter((attendee) => attendee.referee?.upgrade && attendee.referee.upgrade.badge > 0)),
      map((attendees) => this.attachPeople(attendees)),
    );
  }

  private loadCoaches(tournamentId: string): Observable<RefereeUpgradeCoach[]> {
    return this.attendeeService.findTournamentRefereeCoaches(tournamentId).pipe(map((attendees) => this.attachPeople(attendees)));
  }

  private attachPeople<T extends Attendee>(attendees: T[]): Array<{ attendee: T; }> {
    return attendees.map((attendee) => { return { attendee }; });
  }

  /** Returns the rounded percentage of completed visible votes, or zero when no cards match. */
  private completedVotePercentage(votes: UpgradeVote[]): number {
    if (!votes.length) return 0;
    const completed = votes.filter((vote) => vote !== 'Voting').length;
    return Math.round(100 * completed / votes.length);
  }

  /** Keeps vote cards whose referee's first and last names together contain every search term. */
  private filterByName<T extends RefereeUpgradeReferee>(rows: T[]): T[] {
    const terms = this.normalizeName(this.nameFilter()).split(/\s+/).filter(Boolean);
    if (!terms.length) return rows;

    return rows.filter(({ attendee }) => {
      const name = this.normalizeName(`${attendee.person?.firstName ?? ''} ${attendee.person?.lastName ?? ''}`);
      return terms.every((term) => name.includes(term));
    });
  }

  /** Lowercases names and strips Unicode accent marks for local substring matching. */
  private normalizeName(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  }

  private filteredReferees(): RefereeUpgradeReferee[] {
    return [...this.referees()]
      .filter((referee) => this.badgeFilter() === null || this.currentBadge(referee) === this.badgeFilter())
      .filter((referee) => this.categoryFilter() === null || referee.attendee.referee?.category === this.categoryFilter())
      .sort((a, b) => this.compareReferees(a, b));
  }

  private compareReferees(a: RefereeUpgradeReferee, b: RefereeUpgradeReferee): number {
    const badge = this.currentBadge(a) - this.currentBadge(b);
    if (badge) return badge;
    const categories: RefereeCategory[] = ['J', 'O', 'S', 'M'];
    const category = categories.indexOf(a.attendee.referee?.category ?? 'M') - categories.indexOf(b.attendee.referee?.category ?? 'M');
    if (category) return category;
    return `${a.attendee.person?.lastName ?? ''} ${a.attendee.person?.firstName ?? ''}`
      .localeCompare(`${b.attendee.person?.lastName ?? ''} ${b.attendee.person?.firstName ?? ''}`);
  }

  /** Lists referees assigned to a coach for discussion, with their aggregated comments. */
  private talkRows(): TalkCard[] {
    const assignments = new Map(this.panelVotes().map((vote) => [vote.refereeAttendeeId, vote.needToTalk]));
    const coaches = new Map(this.coaches().map(({ attendee }) => [attendee.id, attendee]));
    const rows: TalkCard[] = [];

    // Keep each current referee with an assigned coach matching the selected filter.
    for (const referee of this.referees()) {
      const coachId = assignments.get(referee.attendee.id);
      if (!coachId || (this.coachFilter() !== null && coachId !== this.coachFilter())) continue;
      const coach = coaches.get(coachId);
      if (!coach) continue;
      rows.push({
        ...referee,
        coachShortName: coach.person?.shortName ?? '',
        comments: this.aggregateCommentsFor(referee.attendee.id),
      });
    }
    return rows.sort((a, b) => a.coachShortName.localeCompare(b.coachShortName)
      || (a.attendee.person?.lastName ?? '').localeCompare(b.attendee.person?.lastName ?? '')
      || (a.attendee.person?.firstName ?? '').localeCompare(b.attendee.person?.firstName ?? ''));
  }

  /** Returns nonblank comments from the referee's current coaches, prefixed with the coach's short name. */
  private aggregateCommentsFor(refereeAttendeeId: string): string[] {
    return this.coaches().flatMap((coach) => {
      const vote = this.coachVotes().find((item) => 
        item.refereeAttendeeId === refereeAttendeeId 
        && item.coachAttendeeId === coach.attendee.id);
      return (vote?.comments ?? []).filter((comment) => comment?.trim())
        .map((comment) => `${coach.attendee.person?.shortName ?? ''}: ${comment}`);
    });
  }

  private newPanelVote(refereeAttendeeId: string): RefereeUpgradePanelVote {
    return { 
      id: '', 
      lastChange: 0, 
      tournamentId: this.tournament()!.id, 
      refereeAttendeeId, 
      vote: 'Voting', 
      updatedByCoachAttendeeId: this.currentCoach()?.id ?? '', 
      needToSee: [], 
      needToTalk: null 
    };
  }

  private upsertCoachVote(vote: RefereeUpgradeCoachVote): void { 
    this.coachVotes.update((votes) => [...votes.filter((item) => item.id !== vote.id), vote]); 
  }
  private upsertPanelVote(vote: RefereeUpgradePanelVote): void { 
    this.panelVotes.update((votes) => [...votes.filter((item) => item.id !== vote.id), vote]); 
  }
}

interface RefereeUpgradeReferee {
  attendee: Attendee;
}

interface RefereeUpgradeCoach {
  attendee: Attendee;
}

interface CoachVoteRow extends RefereeUpgradeReferee {
  vote: UpgradeVote;
  commentText: string;
}

/** Coaches sharing one vote on a referee, ordered by short name. */
interface CoachVoteGroup {
  vote: UpgradeVote;
  coaches: RefereeUpgradeCoach[];
}

/** Panel decision and individual coach vote groups displayed on one referee's card. */
interface PanelVoteRow extends RefereeUpgradeReferee {
  panelVote: RefereeUpgradePanelVote;
  coachVoteGroups: CoachVoteGroup[];
  comments: string[];
}

/** A referee assigned for discussion, with the responsible coach and comments from all current coaches. */
interface TalkCard extends RefereeUpgradeReferee {
  coachShortName: string;
  comments: string[];
}
