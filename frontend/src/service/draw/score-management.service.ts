import { inject, Injectable } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { from, map, Observable } from 'rxjs';

/** Payload sent to the score-management callable function. */
export interface SetGameScoreRequest {
  gameId: string;
  homeScore: number;
  awayScore: number;
  finished: boolean;
}

/** Provides the typed frontend contract for updating draw-game scores. */
@Injectable({
  providedIn: 'root',
})
export class ScoreManagementService {
  private readonly functions = inject(Functions);

  /** Saves a score and its finished state through the authorized backend transaction. */
  setGameScore(request: SetGameScoreRequest): Observable<void> {
    const call = httpsCallable<SetGameScoreRequest, void>(this.functions, 'setGameScore');
    return from(call(request)).pipe(map((result) => result.data));
  }
}
