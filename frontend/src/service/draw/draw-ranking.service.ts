import { Injectable } from "@angular/core";
import { DivisionDraw, GamePoolOptions, Group, SpecificDataPool, TeamPoint, Step, DrawTypeSubGroup } from "@tournament-manager/persistent-data-model";
import { DrawAbstractService, GroupAllocParams } from "./draw-abstract.service";

@Injectable({ providedIn: 'root' })
export class DrawRankingService extends DrawAbstractService {
  constructor(){ super()}

  /**
   * Allocates games for a group Type SEMI*: 1vs2,3vs4
   * @param step is the Step object
   * @param group is the Group object containing teams and where the game must be allocated
   * @param groupDesc is the descriptor of the group (from DrawType)
   * @param whatPrefix is the prefix to use for naming the 'what' of a game
   */
  public allocateGroupGames(groupAllocParams : GroupAllocParams) {
    const { group, whatPrefix} =  groupAllocParams;
    for(let idx=0; idx < group.teams.length; idx+=2) {
      const idxHome = idx;
      const idxAway = idx + 1;
      group.games.push({
        homeTeam: group.teams[idxHome],
        awayTeam: group.teams[idxAway],
        id: crypto.randomUUID(),
        resultRequired: true,
        round: 1,
        status: 'DRAWN',
        what: whatPrefix + '-'+(idxHome+1)+'vs'+(idxAway+1),
      });
    }
  }
}