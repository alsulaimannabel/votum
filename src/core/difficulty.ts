import { DifficultyLevel, Habit, HabitLog } from './types';
import { completionRate, isScheduled, logFor } from './streaks';
import { addDays, lastNDays } from './dates';

export type DifficultyAction = 'keep' | 'increase' | 'decrease';

export interface DifficultyDecision {
  action: DifficultyAction;
  newLevel: DifficultyLevel;
  reason: string;
}

/**
 * Goldilocks-Regel, bewertet werden nur abgeschlossene Tage (bis gestern):
 * - Mindestens 14 bewertbare Tage und Quote >= 90 %: Steigern vorschlagen (max 5)
 * - Mindestens 5 bewertbare Tage in den letzten 7 und Quote < 50 %: automatisch runter (min 1)
 * - sonst halten
 */
export function adaptDifficulty(habit: Habit, logs: HabitLog[], todayKey: string): DifficultyDecision {
  const level = habit.difficultyLevel;
  const keep: DifficultyDecision = { action: 'keep', newLevel: level, reason: 'im Zielbereich' };
  const yesterday = addDays(todayKey, -1);
  const start = habit.createdAt.slice(0, 10);

  const ratedDays = (days: number) =>
    lastNDays(yesterday, days).filter((d) => d >= start && isScheduled(habit, d) && logFor(logs, habit.id, d)?.status !== 'skipped').length;

  if (ratedDays(7) >= 5 && completionRate(habit, logs, yesterday, 7) < 0.5 && level > 1) {
    return { action: 'decrease', newLevel: (level - 1) as DifficultyLevel, reason: 'unter 50 % in den letzten 7 Tagen' };
  }
  if (ratedDays(14) >= 14 && completionRate(habit, logs, yesterday, 14) >= 0.9 && level < 5) {
    return { action: 'increase', newLevel: (level + 1) as DifficultyLevel, reason: 'über 90 % in den letzten 14 Tagen' };
  }
  return keep;
}
