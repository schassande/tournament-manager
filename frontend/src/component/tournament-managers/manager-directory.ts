import { Attendee, normalizeIdentityEmail, Person } from '@tournament-manager/persistent-data-model';

/** Search result shared by the autocomplete and manager cards. */
export interface ManagerEntry {
  attendee?: Attendee;
  person?: Person;
  firstName: string;
  lastName: string;
  email: string;
  label: string;
  search: string;
}

/** Joins account and tournament identities once, retaining the attendee ID for subsequent edits. */
export function managerDirectory(people: Person[], attendees: Attendee[]): ManagerEntry[] {
  const byId = new Map(people.map((person) => [person.id, person]));
  const byEmail = new Map(
    people.filter((person) => person.email).map((person) => [normalizeIdentityEmail(person.email), person]),
  );
  const participants = new Set<string>();
  const entries = attendees.map((attendee) => {
    const identity = attendee.person;
    const person = identity?.personId
      ? byId.get(identity.personId)
      : byEmail.get(normalizeIdentityEmail(identity?.email ?? ''));
    if (person) participants.add(person.id);
    return directoryEntry(attendee, person);
  });
  for (const person of people) {
    if (!participants.has(person.id)) entries.push(directoryEntry(undefined, person));
  }
  return entries.sort((left, right) => left.label.localeCompare(right.label));
}

/** Formats both account and legacy attendee identity fields for matching. */
function directoryEntry(attendee?: Attendee, person?: Person): ManagerEntry {
  const identity = person ?? attendee?.person;
  const firstName = identity?.firstName ?? '';
  const lastName = identity?.lastName ?? '';
  const email = identity?.email ?? '';
  const label = [firstName, lastName].filter(Boolean).join(' ') || email;
  const search = [firstName, lastName, email, identity?.shortName, attendee?.person?.shortName]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return { attendee, person, firstName, lastName, email, label, search };
}

/** Matches all typed words anywhere in the searchable identity fields. */
export function searchManagers(entries: ManagerEntry[], query: string): ManagerEntry[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? entries.filter((entry) => words.every((word) => entry.search.includes(word))) : [];
}
