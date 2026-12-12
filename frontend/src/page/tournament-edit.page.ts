import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { Country, defaultSlotType, Division, ModulesNames, Person, Tournament } from '@tournament-manager/persistent-data-model';
import { UserService } from '../service/user.service';
import { TournamentService } from '../service/tournament.service';
import { TournamentManagersComponent } from '../component/tournament-managers/tournament-managers.component';
import { DateService } from '../service/date.service';
import { RegionService } from '../service/region.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TournamentFieldsEditComponent } from '../component/tournament-fields-edit.component';
import { TournamentDaysEditComponent } from '../component/tournament-days-edit.component';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { TournamentDivisionsEditComponent } from '../component/tournament-divisions-edit.component';
import { TextareaModule } from 'primeng/textarea';
import { InputTextModule } from 'primeng/inputtext';
import { TabsModule } from 'primeng/tabs';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { TOURNAMENT_FEATURES, TournamentFeatureOption } from '../config/tournament-features';

@Component({
  selector: 'app-tournament-edit',
  standalone: true,
  imports: [ 
    ButtonModule,
    CheckboxModule,
    CommonModule,
    FormsModule, 
    InputTextModule, 
    MessageModule, 
    SelectModule, 
    TabsModule, 
    TextareaModule, 
    TournamentFieldsEditComponent, 
    TournamentDaysEditComponent, 
    TournamentManagersComponent,
    TournamentDivisionsEditComponent],
  template: `
  @if (tournament()) {
  <div class="page">

    <div style="margin: 20px; text-align: center;">
      @for(error of errors(); track error) {
        <p-message severity="error">{{ error }}</p-message>
      }
    </div>

    <p-tabs [value]="activeTab()" (valueChange)="tabSelected($event)">
      <p-tablist>
        <p-tab value="general">General</p-tab>
        <p-tab value="fields">Fields</p-tab>
        <p-tab value="days">Days</p-tab>
        <p-tab value="divisions">Divisions and teams</p-tab>
        <p-tab value="managers">Managers</p-tab>
        <p-tab value="features">Features</p-tab>
      </p-tablist>
      <p-tabpanels>
        <p-tabpanel value="general">
          <div class="form-field">
            <label for="name">Name *</label>
            <input id="name" type="text" pInputText [(ngModel)]="tournament()!.name" required (onChange)="nameModified()"/>
          </div>
          <div class="form-field">
            <label for="description">Description</label>
            <textarea id="description" pInputTextarea [(ngModel)]="tournament()!.description" (onChange)="descriptionModified()"></textarea>
          </div>
          <div class="form-field">
            <label for="country">Country *</label>
            <p-select id="description" size="small" [options]="countries" [(ngModel)]="country"
              optionLabel="name" [filter]="true" filterBy="name"
              appendTo="body" placeholder="Country" (onChange)="countrySelected()" />
          </div>
        </p-tabpanel>

        <p-tabpanel value="fields">
          <app-tournament-fields-edit [(fields)]="tournament()!.fields" (fieldsChange)="fieldsChanged()">
          </app-tournament-fields-edit>
        </p-tabpanel>

        <p-tabpanel value="days">
          <app-tournament-days-edit
            [tournament]="tournament()!"
            (dayChange)="onDayChange()"
            (startDateChange)="onTournamentStartDateChange($event)"
            (endDateChange)="onTournamentEndDateChange($event)">
          </app-tournament-days-edit>
        </p-tabpanel>

        <p-tabpanel value="divisions">
      <app-tournament-divisions-edit
        [tournament]="tournament()!" (divisionsChanged)="onDivisionsChanged($event)" >
      </app-tournament-divisions-edit>
        </p-tabpanel>

        <p-tabpanel value="managers">
          @if (activeTab() === 'managers' && tournament()!.id) {
            <app-tournament-managers [tournamentId]="tournament()!.id" [drawEnabled]="isFeatureEnabled('DRAW_DESIGNER')" />
          }
        </p-tabpanel>

        <p-tabpanel value="features">
          <table class="feature-table">
            <thead>
              <tr><th>Enabled</th><th>Feature</th><th>Description</th></tr>
            </thead>
            <tbody>
              @for (feature of features; track feature.module) {
                <tr>
                  <td>
                    <p-checkbox
                      [inputId]="feature.module"
                      [binary]="true"
                      [ngModel]="isFeatureEnabled(feature.module)"
                      (ngModelChange)="featureChanged(feature.module, $event)" />
                  </td>
                  <td><label [for]="feature.module">{{ feature.name }}</label></td>
                  <td>{{ feature.description }}</td>
                </tr>
              }
            </tbody>
          </table>
        </p-tabpanel>
      </p-tabpanels>
    </p-tabs>
    <div style="height: 100px;"></div>
  </div>
  }
  `,
  styles: [`
    .page {
      margin: 0 auto;
    }
    .form-field {
      margin: 5px 0;
      vertical-align: middle;
    }
    .form-field label {
      display: inline-block;
      width: 150px;
      text-align: right;
      margin-right: 10px;
      vertical-align: top;
    }

    .chapterSection .form-field textarea {
      width: 450px;
      height: 60px;
    }
    .feature-table { width: 100%; border-collapse: collapse; }
    .feature-table th, .feature-table td { padding: 8px; border-bottom: 1px solid #ddd; text-align: left; }
    .feature-table th:first-child, .feature-table td:first-child { width: 90px; text-align: center; }
  `],
})
export class TournamentEditComponent  implements OnInit {
  // Services
  private activatedRoute = inject(ActivatedRoute);
  private tournamentService = inject(TournamentService);
  private router = inject(Router);
  private userService = inject(UserService);
  private dateService = inject(DateService);
  private regionService = inject(RegionService);

  // Properties
  tournament = signal<Tournament|null>(null);
  activeTab = signal('general');
  country: Country|undefined;
  countries: Country[] = this.regionService.countries;
  readonly features: TournamentFeatureOption[] = TOURNAMENT_FEATURES;
  errors = signal<string[]>([]);
  constructor() {
    effect(() => {
      const tournament = this.tournament();
      if (tournament) {
        this.country = this.regionService.countryById(tournament.countryId);
      }
    });
  }
  ngOnInit() {
    this.activatedRoute.queryParamMap.subscribe(params => {
      const tab = params.get('tab');
      if (tab && this.tabs.includes(tab)) this.activeTab.set(tab);
    });
    this.userService.currentUser$$.subscribe((currentUser) => {
      if (currentUser) this.init(currentUser);
    });
  }

  /** Updates the active tab and persists it in the page URL. */
  tabSelected(tab: string | number | undefined) {
    if (typeof tab !== 'string' || !this.tabs.includes(tab)) return;
    this.activeTab.set(tab);
    this.router.navigate([], { relativeTo: this.activatedRoute, queryParams: { tab }, queryParamsHandling: 'merge' });
  }

  private readonly tabs = ['general', 'fields', 'days', 'divisions', 'managers', 'features'];

  /** Returns whether a module is enabled for the current tournament. */
  isFeatureEnabled(module: ModulesNames): boolean {
    return this.tournament()?.enablesModules?.includes(module) ?? false;
  }

  /** Updates and immediately persists the tournament module selection. */
  featureChanged(module: ModulesNames, selected: boolean): void {
    this.tournament.update(tournament => {
      if (!tournament) return tournament;
      let modules = (tournament.enablesModules ?? []).filter(item => item !== module);
      if (selected) modules = [...modules, module];
      if (selected && module === 'FIT_IMPORT') modules = modules.filter(item => item !== 'DRAW_DESIGNER');
      if (selected && module === 'DRAW_DESIGNER') modules = modules.filter(item => item !== 'FIT_IMPORT');
      tournament.enablesModules = modules;
      this.save();
      return tournament;
    });
  }

  onDivisionsChanged(divisions: Division[]) {
    this.tournament.update(tournament => {
      tournament!.divisions = divisions;
      this.save();
      return tournament;
    });
  }
  nameModified() {
    this.save();
  }
  descriptionModified() {
    this.save();
  }
  countrySelected() {
    this.tournament.update(tournament => {
      if (!tournament || !this.country) return tournament;
      const region = this.regionService.regionByCountryId(this.country.id);
      if (!region) {
        console.error('Region not found for country: ', tournament.countryId);
        return tournament;
      }
      tournament.countryId = this.country.id;
      tournament.regionId = region.id;
      console.log('Country selected: ', this.country.name + '/'+ region.name);
      this.save();
      return tournament
    });
  }

  fieldsChanged() {
    console.log('TournamentEdit: fieldsChanged', this.tournament()?.fields);
    this.save();
  }

  onTournamentStartDateChange(startDate: number) {
    this.tournament.update(tournament => {
      tournament!.startDate = startDate;
      this.save();
      return tournament;
    });
  }
  onTournamentEndDateChange(endDate: number) {
    this.tournament.update(tournament => {
      tournament!.endDate = endDate;
      this.save();
      return tournament;
    });
  }

  onDayChange() {
    this.tournament.update(tournament => {
      this.save();
      return tournament;
    });
  }

  private save() {
    if (!this.tournament()) return;
    if (!this.checkTournamentBeforeSave(this.tournament()!)) return;
    const id = this.tournament()!.id;
    console.debug('Saving tournament: ', this.tournament());
    this.tournamentService.save(this.tournament()!).subscribe({
      next: (t) => {
        this.tournament.set(t);
        if (id === '') {
          this.router.navigate([`/tournament/${t.id}/edit`]);
        }
      },
      error: (err) => {
        console.error('Error saving tournament: ', err, this.tournament());
      }
    });
  }

  private init(currentUser: Person) {
    const tournamentId = this.activatedRoute.snapshot.paramMap.get('tournamentId') as string;
    if (tournamentId) {
      this.tournamentService.byId(tournamentId).pipe(take(1)).subscribe(t => {
        if (t) {
          t.id = tournamentId;
          this.tournament.set(t);
        } else {
          console.error('Tournament not found: ', tournamentId, t);
          this.router.navigate(['/tournament']);
        }
      });
    } else {
      this.tournament.set(this.buildDefaultTournament(currentUser));
    }
  }


  // ================================================ //
  // =============== INTERNAL METHODS =============== //
  // ================================================ //

  private checkTournamentBeforeSave(tournament: Tournament): boolean {
    this.errors.update(() => {
      const errors = [];
      if (!tournament.name || tournament.name.length <4) errors.push('Tournament name is too short (4 characters minimum)');
      if (!tournament.regionId) errors.push('Tournament region is not defined');
      if (!tournament.id && !tournament.managerAttendeeIds.length) errors.push('Tournament managers are not defined');
      if (!tournament.id && !tournament.managerEmails.length) errors.push('Emails of tournament manager are not defined');
      if (!tournament.countryId) errors.push('Tournament country is not defined');
      if (tournament.divisions.length === 0) errors.push('At least one tournament division is required');
      if (tournament.fields.length === 0) errors.push('At least one tournament field is required');
      if (tournament.days.length === 0) errors.push('At least one tournament day is required');
      if (tournament.startDate <= 0) errors.push('Tournament start date is is not defined');
      return errors;
    });
    return this.errors().length === 0;
  }

  private buildDefaultTournament(currentUser: Person): Tournament {
    const startDateEpoch = this.dateService.setTime(this.dateService.tomorrow(), 9, 0);
    const defaultDuration = 50*60*1000;
    const ts =  [[startDateEpoch, defaultDuration, this.dateService.addMilli(startDateEpoch, defaultDuration)]];
    for(let i=0; i<4; i++) {
      const begin:number = ts[ts.length-1][2]; // end of last timeslot
      ts.push([begin, defaultDuration, this.dateService.addMilli(begin, defaultDuration)]);
    }
    const nowEpoch = new Date().getTime();
    return {
      id: '',
      lastChange: nowEpoch,
      name: 'test',
      description: '',
      startDate: startDateEpoch,
      endDate: startDateEpoch,
      nbDay: 1,
      timeZone: 'UTC+01:00',
      venue: '',
      city: '',
      countryId: '',
      regionId: '',
      fields: [
        { id: '1', name: 'Field 1', video: false, quality: 1, orderView: 1 },
        { id: '2', name: 'Field 2', video: false, quality: 1, orderView: 2 }
      ],
      days: [{
        id: '1',
        date: startDateEpoch,
        parts: [{
          id: '1',
          name: '1',
          dayId: '1',
          timeslots: ts.map((t) => { return {
            id: crypto.randomUUID(),
            start: t[0],
            duration: t[1],
            end: t[2],
            slotType: defaultSlotType,
            playingSlot: true
          }  }),
          allFieldsAvaillable: true,
          availableFieldIds: []
        }]
      }],
      divisions: [
        {
          id:'100', name: 'Mens Open', shortName: 'MO', backgroundColor: 'blue', fontColor: 'white', teams: [
            {id:'101', divisionName: 'Mens Open', name: 'Team MO 1', shortName: 'MO1'},
            {id:'102', divisionName: 'Mens Open', name: 'Team MO 2', shortName: 'MO2'},
            {id:'103', divisionName: 'Mens Open', name: 'Team MO 3', shortName: 'MO3'},
            {id:'104', divisionName: 'Mens Open', name: 'Team MO 4', shortName: 'MO4'},
          ]
        },
        {
          id:'200', name: 'Womens Open', shortName: 'WO', backgroundColor: 'pink', fontColor: 'black', teams: [
            {id:'201', divisionName: 'Mens Open', name: 'Team WO 1', shortName: 'WO1'},
            {id:'202', divisionName: 'Mens Open', name: 'Team WO 2', shortName: 'WO2'},
            {id:'203', divisionName: 'Mens Open', name: 'Team WO 3', shortName: 'wO3'},
            {id:'204', divisionName: 'Mens Open', name: 'Team WO 4', shortName: 'WO4'},
          ]
        },
        {
          id:'300', name: 'Mixed Open', shortName: 'XO', backgroundColor: 'yellow', fontColor: 'black', teams: [
            {id:'301', divisionName: 'Mixed Open', name: 'Team XO 1', shortName: 'XO1'},
            {id:'302', divisionName: 'Mixed Open', name: 'Team XO 2', shortName: 'XO2'},
            {id:'303', divisionName: 'Mixed Open', name: 'Team XO 3', shortName: 'xO3'},
            {id:'304', divisionName: 'Mixed Open', name: 'Team xO 4', shortName: 'XO4'},
          ]
        }
      ],
      managerAttendeeIds :[ currentUser.id ],
      managerEmails :[ currentUser.email],
    };
  }
}
