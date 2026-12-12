import { RegionService } from '../service/region.service';
import { Component, inject, Input, OnInit } from '@angular/core';
import { Country, Gender, Person, Referee, RefereeCategory, Team, TeamDivision, Tournament } from '@tournament-manager/persistent-data-model';
import { PersonService } from '../service/person.service';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { FieldsetModule } from 'primeng/fieldset';
import { SelectModule } from 'primeng/select';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { TabsModule } from 'primeng/tabs';
import { FormsModule } from '@angular/forms';
import { AttendeeUnavailabilityComponent } from './attendee-unavailability.component';

@Component({
  selector: 'app-tournament-referee-edit',
  template: `
<div>
@if (referee?.attendee?.person) {
  <p-tabs value="general">
    <p-tablist>
      <p-tab value="general">General</p-tab>
      <p-tab value="unavailability">Unavailability</p-tab>
    </p-tablist>
    <p-tabpanels>
      <p-tabpanel value="general">
        <div class="fieldSet"></div>
        @if (tournament?.allowPlayerReferees) {
          <div class="form-field">
            <label for="playerTeam">Player referee?</label>
            <p-toggleswitch [(ngModel)]="referee!.isPR"/>
          </div>
        }
        @if (referee!.isPR) {
          <div class="form-field">
            <label for="playerTeam">Team</label>
            <p-select id="team" size="small" [options]="teams"
              [(ngModel)]="referee!.team" class="longText"
              appendTo="body" placeholder="Team" (onChange)="teamSelected($event.value)">
              <ng-template let-team #item #selectedItem >
                <div class="flex items-center gap-2">
                    <div>{{ team.divisionShortName }}/{{ team.shortName }}</div>
                </div>
              </ng-template>
            </p-select>
          </div>
        } @else {
          <div class="form-field">
            <label for="playerTeam">Search a person:</label>
            <p-autocomplete [(ngModel)]="existingStr" [suggestions]="existingPersons" optionLabel="firstName"
              [forceSelection]="true" [disabled]="identityLocked" (completeMethod)="searchExisting()" class="longText"
              (onSelect)="onSelectPerson($event.value)">
              <ng-template #header>
                <div class="font-medium px-3 py-2">Found persons</div>
              </ng-template>
              <ng-template let-person #item>
                <div>{{ personToLabel(person) }}</div>
              </ng-template>
            </p-autocomplete>
          </div>
          <div class="fieldSet"></div>
          <p-fieldset legend="Person information" class="fieldSet">
            <div class="form-field">
              <label for="firstName">First name</label>
              <input id="firstName" type="text" pInputText [(ngModel)]="referee!.attendee.person!.firstName"
              required minlength="2" maxlength="30" class="longText"/>
            </div>
            <div class="form-field">
              <label for="lastName">Last name</label>
              <input id="lastName" type="text" pInputText [(ngModel)]="referee!.attendee.person!.lastName" required minlength="2" maxlength="30" class="longText"/>
            </div>
            <div class="form-field">
              <label for="shortName">Short name</label>
              <input id="shortName" type="text" pInputText [(ngModel)]="referee!.attendee.person!.shortName" required maxlength="6" minlength="3" style="width: 5rem;" />
            </div>
            <div class="form-field">
              <label for="country">Country</label>
              <p-select id="country" size="small" [options]="countries" optionLabel="name"
                [(ngModel)]="refereeCountry" [filter]="true" class="longText"
                appendTo="body" (onChange)="countrySelected($event.value)" required>
                <ng-template let-country #item>{{ country.name }}</ng-template>
                <ng-template let-country #selectedItem>{{ country.name }}</ng-template>
                <ng-template #dropdownicon><i class="pi pi-map"></i></ng-template>
              </p-select>
            </div>
            <div class="form-field">
              <label for="gender">Gender</label>
              <p-select id="gender" size="small" [options]="genders" [(ngModel)]="referee!.attendee.person!.gender" appendTo="body" required/>
            </div>
            <div class="form-field">
              <label for="email">Email</label>
              <input id="email" type="email" pInputText [(ngModel)]="referee!.attendee.person!.email"
                [disabled]="identityLocked" class="longText" maxlength="50"/>
            </div>
            <div class="form-field">
              <label for="phone">Phone</label>
              <input id="phone" type="phone" pInputText [(ngModel)]="referee!.attendee.person!.phone"/>
            </div>
          </p-fieldset>
          <div class="fieldSet"></div>
          <p-fieldset legend="Referee information">
            <div class="form-field">
              <label for="refereeBadgeSystem">Badge System</label>
              <input id="refereeBadgeSystem" type="number" pInputText
                [(ngModel)]="referee!.attendee!.referee!.badgeSystem"
                min="3" max="6" style="width: 2rem;" (change)="adjustUpgrade()"/>
                <span>levels</span>
              @if (refereeCountry?.badgeSystem) {
                <span class="inputInfo">Country badge system: {{refereeCountry!.badgeSystem}}</span>
              }
            </div>
            <div class="form-field">
              <label for="refereeBadge">Badge Level</label>
              <input id="refereeBadge" type="number" pInputText
                [(ngModel)]="referee!.attendee!.referee!.badge" (change)="adjustUpgrade()"
                min="0" max="{{referee!.attendee!.referee!.badgeSystem}}" style="width: 2rem;"/>
            </div>
            <div class="form-field">
              <label for="refereeCategory">Category</label>
              <p-select id="refereeCategory" size="small" [options]="refereeCategories" [filter]="true"
                [(ngModel)]="referee!.attendee!.referee!.category" appendTo="body" required/>
            </div>
            @if (referee!.attendee!.referee!.badge < referee!.attendee!.referee!.badgeSystem) {
              <div class="form-field">
                <label for="refereeBadge">Upgrade?</label>
                <span style="vertical-align: middle;">
                  <p-toggleswitch [(ngModel)]="refereeUpgrade" (onChange)="onUpgradeChange()"/>
                </span>
                @if (refereeUpgrade) {
                  <span style="vertical-align: middle; margin: 0 5px;">to</span>
                  <input id="refereeBadge" type="number" pInputText
                    [(ngModel)]="referee!.attendee!.referee!.upgrade!.badge"
                    min="0" max="{{referee!.attendee!.referee!.upgrade!.badgeSystem}}"
                    style="margin-left: 5px; width: 2rem;" />
                }
              </div>
            }
          </p-fieldset>
        }
      </p-tabpanel>
      <p-tabpanel value="unavailability">
        @if (referee && tournament) {
          <app-attendee-unavailability [attendee]="referee.attendee" [tournament]="tournament"></app-attendee-unavailability>
        }
      </p-tabpanel>
    </p-tabpanels>
  </p-tabs>
}
</div>`,
  styles: [`
    .fieldSet { margin-top: 10px; }
    .form-field { margin-bottom: 5px; }
    .longText {  width: 60%; }
    .form-field label { width: 25%; display: inline-block; text-align: right; padding-right: 5px; }
    .categorySelect { width: 5rem; }
    .inputInfo { font-size: 0.8rem;  margin-left: 5px; font-style: italic;}
  `],
  imports: [
    AutoCompleteModule,
    FieldsetModule,
    FormsModule,
    SelectModule,
    TabsModule,
    ToggleSwitchModule,
    AttendeeUnavailabilityComponent
  ],
  standalone: true
})
export class TournamentRefereeEditComponent implements OnInit{
  regionService = inject(RegionService);
  personService = inject(PersonService);

  @Input() referee: Referee|undefined;
  @Input() identityLocked = false;
  @Input() teams : TeamDivision[] = []
  @Input() tournament : Tournament|undefined = undefined;

  refereeCountry : Country | undefined = undefined;
  readonly genders: Gender[] = ['M', 'F'];
  countries = this.regionService.countries;
  readonly refereeCategories : RefereeCategory[] = ['J', 'O', 'S', 'M'];
  refereeUpgrade: boolean = false;
  existingStr: string = '';
  existingPersons: Person[] = [];

  ngOnInit(): void {
    console.log('TournamentRefereeEditComponent.ngOnInit()', this.referee, this.teams, this.tournament);

    if (this.referee && this.referee.attendee.person && this.referee.attendee.person.countryId) {
      this.refereeCountry = this.regionService.countryById(this.referee!.attendee.person!.countryId);
      // console.log(this.refereeCountry);
    }
    this.computeRefereeUpgrade();
  }

  private computeRefereeUpgrade() {
    if (!this.referee || !this.referee.attendee || !this.referee.attendee.referee) return;
    this.refereeUpgrade = this.referee.attendee.referee.upgrade != undefined 
      && this.referee.attendee.referee.upgrade.badge > 0
      && this.referee.attendee.referee.badge < this.referee.attendee.referee.badgeSystem;

  }
  countrySelected(country: Country) {
    console.log('Selected country',country)
    this.referee!.attendee.person!.countryId = country.id;
    this.referee!.attendee.person!.regionId = this.regionService.regionByCountryId(country.id)!.id;
  }
  teamSelected(team: Team) {
    // update the referee with the selected team
    this.referee!.team = team;
    if (this.referee!.attendee.player) {
      this.referee!.attendee.player.teamId = team.id;
    } else {
      this.referee!.attendee.player = { teamId: team.id, num: -1 };
    }
  }
  searchExisting() {
    console.log('search person with keyword', this.existingStr);
    this.personService.search({keyword: this.existingStr}).subscribe(persons => {
      this.existingPersons = persons;
    });
  }
  /** Copies the selected account's identity and referee details into the tournament roster. */
  onSelectPerson(person: Person): void {
    if (this.identityLocked || !this.referee) return;
    const { id, email, firstName, lastName, shortName, countryId, regionId, gender, phone } = person;
    this.referee.attendee.person = { personId: id, email, firstName, lastName, shortName, countryId, regionId,
      ...(gender && { gender }), ...(phone && { phone }) };
    if (person.referee) this.referee.attendee.referee = person.referee;
  }
  personToLabel(person:any): string {
    const country = this.regionService.countryById(person.countryId)
    return person.firstName + ' ' + person.lastName + (country ? ' ('+country.shortName+')' : '');
  }
  adjustUpgrade() {
    if (this.referee!.attendee.referee!.badge > this.referee!.attendee.referee!.badgeSystem) {
      this.referee!.attendee.referee!.badge = this.referee!.attendee.referee!.badgeSystem
    }
    if (this.referee!.attendee.referee?.badge === this.referee!.attendee.referee?.badgeSystem) {
      this.refereeUpgrade = false;
      this.onUpgradeChange();
    }
  }
  onUpgradeChange() {
    this.computeRefereeUpgrade();
  }
}
