import { Habit, HabitLog, IdentityStatement } from './types';

export interface IdentityVotes {
  identity: IdentityStatement;
  votesToday: number;
  votesTotal: number;
}

export function identityVotes(
  identities: IdentityStatement[],
  habits: Habit[],
  logs: HabitLog[],
  todayKey: string,
): IdentityVotes[] {
  return identities.map((identity) => {
    const habitIds = new Set(habits.filter((h) => h.identityId === identity.id).map((h) => h.id));
    const done = logs.filter((l) => habitIds.has(l.habitId) && l.status === 'done');
    return {
      identity,
      votesToday: done.filter((l) => l.date === todayKey).length,
      votesTotal: done.length,
    };
  });
}
