import { Habit, HabitLog } from './types';
import { addDays, lastNDays, weekdayOf } from './dates';

export function isScheduled(habit: Habit, dateKey: string): boolean {
  if (habit.scheduleDays.length === 0) return true;
  return habit.scheduleDays.includes(weekdayOf(dateKey));
}

export function logFor(logs: HabitLog[], habitId: string, dateKey: string): HabitLog | undefined {
  return logs.find((l) => l.habitId === habitId && l.date === dateKey);
}

/**
 * Aktuelle Serie: zählt rückwärts ab heute. Heute ohne Eintrag bricht die Serie nicht,
 * weil der Tag noch läuft. Nicht geplante Tage und "skipped" werden übersprungen.
 */
export function currentStreak(habit: Habit, logs: HabitLog[], todayKey: string): number {
  let streak = 0;
  let day = todayKey;
  let first = true;
  for (let i = 0; i < 3650; i++) {
    const log = logFor(logs, habit.id, day);
    if (!isScheduled(habit, day) || log?.status === 'skipped') {
      day = addDays(day, -1);
      first = false;
      continue;
    }
    if (log?.status === 'done') {
      streak++;
    } else if (first) {
      // heute noch offen, nicht werten
    } else {
      break;
    }
    first = false;
    day = addDays(day, -1);
    if (day < habit.createdAt.slice(0, 10)) break;
  }
  return streak;
}

export function longestStreak(habit: Habit, logs: HabitLog[], todayKey: string): number {
  const start = habit.createdAt.slice(0, 10);
  let best = 0;
  let run = 0;
  let day = start;
  while (day <= todayKey) {
    const log = logFor(logs, habit.id, day);
    if (!isScheduled(habit, day) || log?.status === 'skipped') {
      day = addDays(day, 1);
      continue;
    }
    if (log?.status === 'done') {
      run++;
      best = Math.max(best, run);
    } else if (day !== todayKey) {
      run = 0;
    }
    day = addDays(day, 1);
  }
  return best;
}

/**
 * Anzahl der zuletzt hintereinander verpassten geplanten Tage VOR heute.
 * Grundlage für "Never miss twice".
 */
export function consecutiveMissesBeforeToday(habit: Habit, logs: HabitLog[], todayKey: string): number {
  let misses = 0;
  let day = addDays(todayKey, -1);
  const start = habit.createdAt.slice(0, 10);
  while (day >= start) {
    if (!isScheduled(habit, day)) {
      day = addDays(day, -1);
      continue;
    }
    const log = logFor(logs, habit.id, day);
    if (log?.status === 'done') break;
    if (log?.status === 'skipped') {
      day = addDays(day, -1);
      continue;
    }
    misses++;
    day = addDays(day, -1);
  }
  return misses;
}

export function completionRate(habit: Habit, logs: HabitLog[], todayKey: string, days: number): number {
  const window = lastNDays(todayKey, days).filter((d) => d >= habit.createdAt.slice(0, 10));
  const scheduled = window.filter((d) => isScheduled(habit, d));
  const relevant = scheduled.filter((d) => logFor(logs, habit.id, d)?.status !== 'skipped');
  if (relevant.length === 0) return 0;
  const done = relevant.filter((d) => logFor(logs, habit.id, d)?.status === 'done').length;
  return done / relevant.length;
}

export interface HeatmapCell {
  date: string;
  done: number;
  scheduled: number;
}

export function heatmap(habits: Habit[], logs: HabitLog[], todayKey: string, days: number): HeatmapCell[] {
  return lastNDays(todayKey, days).map((date) => {
    const active = habits.filter((h) => !h.archivedAt && !h.paused && h.createdAt.slice(0, 10) <= date && isScheduled(h, date));
    const done = active.filter((h) => logFor(logs, h.id, date)?.status === 'done').length;
    return { date, done, scheduled: active.length };
  });
}

/** 1 %-Kurve: kumulativer Faktor 1.01^done * 0.99^missed über die Zeit, nur als Motivation */
export function onePercentCurve(habits: Habit[], logs: HabitLog[], todayKey: string, days: number): { date: string; value: number }[] {
  let value = 1;
  return heatmap(habits, logs, todayKey, days).map((c) => {
    const missed = Math.max(0, c.scheduled - c.done);
    value = value * Math.pow(1.01, c.done) * Math.pow(0.995, missed);
    return { date: c.date, value: Number(value.toFixed(4)) };
  });
}
