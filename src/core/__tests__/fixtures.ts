import { Habit, HabitLog } from '../types';

export function makeHabit(over: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    name: 'Lesen',
    type: 'build',
    identityId: 'i1',
    cue: 'Nach dem Kaffee',
    craving: 'Ruhe am Morgen',
    response: '10 Seiten lesen',
    reward: 'Haken setzen',
    twoMinuteVersion: 'Eine Seite lesen',
    stackAnchor: 'Kaffee trinken',
    implementationIntention: null,
    scheduleDays: [],
    reminderTime: '07:30',
    location: 'Küche',
    difficultyLevel: 3,
    paused: false,
    createdAt: '2026-09-01T06:00:00.000Z',
    archivedAt: null,
    ...over,
  };
}

export function doneLogs(habitId: string, dates: string[], hour = 8): HabitLog[] {
  return dates.map((date, i) => ({
    id: `${habitId}-${i}`,
    habitId,
    date,
    status: 'done' as const,
    note: null,
    mood: null,
    createdAt: `${date}T${String(hour).padStart(2, '0')}:00:00.000`,
  }));
}
