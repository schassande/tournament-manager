import {CallableRequest, HttpsError, onCall} from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import {setGameScore} from './draw-manager';
import {verifiedIdentity} from '../identity/authorization';

/** Request payload accepted by the score-management callable. */
export interface SetGameScoreRequest {
  gameId: string;
  homeScore: number;
  awayScore: number;
  finished: boolean;
}

/** Validates the callable score-update payload before entering the transaction. */
function parseRequest(data: SetGameScoreRequest | undefined): SetGameScoreRequest {
  if (!data || typeof data.gameId !== 'string' || typeof data.finished !== 'boolean') {
    throw new HttpsError('invalid-argument', 'gameId, homeScore, awayScore, and finished are required.');
  }
  if (!Number.isInteger(data.homeScore) || !Number.isInteger(data.awayScore)
    || data.homeScore < 0 || data.homeScore > 99 || data.awayScore < 0 || data.awayScore > 99) {
    throw new HttpsError('invalid-argument', 'Scores must be integers between 0 and 99.');
  }
  return data;
}

/** Updates one draw-game score and all derived draw data atomically. */
export async function setGameScoreHandler(request: CallableRequest<SetGameScoreRequest>): Promise<void> {
  const identity = verifiedIdentity(request);
  const data = parseRequest(request.data);
  await setGameScore(data.gameId, data.homeScore, data.awayScore, data.finished, admin.firestore(), identity);
}

/** Firebase callable endpoint for authorized score updates. */
export const setGameScoreCallable = onCall(setGameScoreHandler);
