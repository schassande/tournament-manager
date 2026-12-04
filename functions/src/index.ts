import { onRequest } from 'firebase-functions/v2/https';

import * as admin from 'firebase-admin';
import * as cors from 'cors';
import * as express from 'express';
import { allocationStatisticsRouter } from './allocation-statistics';
import { createPerson } from './person/create-person';
import { fitImportRouter } from './fit-import';
import { tournamentHomeRouter } from './tournament-home';
import { waterCarrierRouter } from './water-carrier/read-planning';

/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */
admin.initializeApp();
const corsTrue = cors.default({ origin: true });
const secrets = ['APP_API_KEY'];
const app = express.default();
app.disable('x-powered-by');
app.use(corsTrue);
app.use('/refereeAllocationStatistics', allocationStatisticsRouter);
app.use('/fitImport', fitImportRouter);
app.use('/tournamentHome', tournamentHomeRouter);
app.use('/waterCarrier', waterCarrierRouter);

export const api = onRequest({ secrets }, app);
export { createPerson };
export { deletePerson } from './person/delete-person';
export { saveAttendee } from './attendee/save-attendee';
export { deleteAttendee } from './attendee/delete-attendee';
export { mergeAttendees } from './attendee/merge-attendees';
export { createTournament } from './tournament/create-tournament';
export { deleteTournament } from './tournament/delete-tournament';
export { removeRankingReferees } from './referee-ranking/remove-ranking-referees';
export { repairRefereeRanking } from './referee-ranking/repair-referee-ranking';
export { deleteRefereeRanking } from './referee-ranking/delete-referee-ranking';
export { initializePDrawTypes } from './draw-type/initialize-p-draw-types';
export { getPlatformAdminStatus } from './draw-type/platform-admin-status';
export { setGameScoreCallable as setGameScore } from './draw/set-game-score';
