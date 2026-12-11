import { Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { MainMenuComponent } from '../component/main-menu.component';
import { TournamentService } from '../service/tournament.service';

/** Hosts the application toolbar and applies the active route's page width. */
@Component({
  selector: 'app-root',
  imports: [MainMenuComponent, RouterOutlet],
  template: `
    <app-main-menu [wide]="wide()" />
    <main class="route-content" [class.standard-layout]="!wide()">
      <router-outlet />
    </main>
  `,
  styles: [
    `
      .route-content {
        box-sizing: border-box;
        margin-top: 58px;
        min-width: 0;
      }
    `,
  ],
})
export class AppComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly tournamentService = inject(TournamentService);
  readonly wide = signal(false);

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.updateLayout());
  }

  /** Loads the selected tournament and applies the layout on initial navigation. */
  ngOnInit(): void {
    this.updateLayout();
    this.tournamentService.loadCurrentTournamentFromLocalStorage().subscribe();
  }

  /** Reads the active leaf route, defaulting to the standard page format. */
  private updateLayout(): void {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    this.wide.set(route.data['layout'] === 'wide');
  }
}
