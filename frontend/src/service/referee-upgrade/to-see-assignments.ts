import { Attendee, RefereeUpgradePanelVote } from '@tournament-manager/persistent-data-model';

/** An eligible referee or coach from the current tournament roster. */
interface Participant {
  attendee: Attendee;
}

/** Indexes active observation assignments in both directions, using attendee IDs to distinguish namesakes. */
export function indexToSeeAssignments(
  referees: Participant[],
  coaches: Participant[],
  votes: RefereeUpgradePanelVote[],
) {
  const coachIdsByReferee = new Map(votes.map((vote) => [vote.refereeAttendeeId, new Set(vote.needToSee)]));
  const refereesByCoach = new Map<string, Participant[]>();
  const coachesByReferee = new Map<string, Participant[]>();
  const coachesById = new Map(coaches.map((coach) => [coach.attendee.id, coach]));
  const sortedReferees = [...referees].sort(({ attendee: a }, { attendee: b }) =>
    (a.person?.lastName ?? '').localeCompare(b.person?.lastName ?? '')
      || (a.person?.firstName ?? '').localeCompare(b.person?.firstName ?? ''),
  );

  // Only current referees and coaches contribute cards or list items.
  for (const referee of sortedReferees) {
    const assigned: Participant[] = [];
    for (const coachId of coachIdsByReferee.get(referee.attendee.id) ?? []) {
      const coach = coachesById.get(coachId);
      if (!coach) continue;
      assigned.push(coach);
      const group = refereesByCoach.get(coachId);
      if (group) group.push(referee);
      else refereesByCoach.set(coachId, [referee]);
    }
    if (assigned.length) {
      assigned.sort((a, b) => (a.attendee.person?.shortName ?? '').localeCompare(b.attendee.person?.shortName ?? ''));
      coachesByReferee.set(referee.attendee.id, assigned);
    }
  }
  return { refereesByCoach, coachesByReferee };
}
