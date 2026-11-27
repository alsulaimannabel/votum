import { Habit, HabitLog } from './types';
import { completionRate, consecutiveMissesBeforeToday, currentStreak, isScheduled, logFor } from './streaks';

export type NudgeKind = 'none' | 'gentle' | 'proactive_coach' | 'celebrate' | 'plateau';

export interface NudgeDecision {
  habitId: string;
  kind: NudgeKind;
  reason: string;
  suggestMiniVersion: boolean;
}

const MILESTONES = new Set([3, 7, 14, 21, 30, 60, 90, 180, 365]);

/**
 * Regelbasierte Entscheidung (ohne KI). Die KI formuliert nur den Text.
 * - 1 verpasster Tag: freundlicher Hinweis
 * - 2 oder mehr verpasste Tage: Coach meldet sich, schlägt die 2-Minuten-Version vor
 * - Meilenstein erreicht: feiern
 * - 10 bis 21 Tage dabei, Quote gut, aber keine Meilensteine: Plateau-Begleitung
 */
export function decideNudge(habit: Habit, logs: HabitLog[], todayKey: string): NudgeDecision {
  const base = { habitId: habit.id, suggestMiniVersion: false };
  if (habit.paused || habit.archivedAt) return { ...base, kind: 'none', reason: 'pausiert' };

  const todayLog = logFor(logs, habit.id, todayKey);
  const streak = currentStreak(habit, logs, todayKey);

  if (todayLog?.status === 'done' && MILESTONES.has(streak)) {
    return { ...base, kind: 'celebrate', reason: `Serie ${streak}` };
  }

  const misses = consecutiveMissesBeforeToday(habit, logs, todayKey);
  if (misses >= 2) {
    return { ...base, kind: 'proactive_coach', reason: `${misses} Tage verpasst`, suggestMiniVersion: true };
  }
  if (misses === 1 && !todayLog) {
    return { ...base, kind: 'gentle', reason: 'gestern verpasst' };
  }

  const ageDays = Math.max(0, Math.round((new Date(todayKey).getTime() - new Date(habit.createdAt.slice(0, 10)).getTime()) / 86400000));
  if (ageDays >= 10 && ageDays <= 21 && completionRate(habit, logs, todayKey, 7) >= 0.6 && !todayLog) {
    return { ...base, kind: 'plateau', reason: 'Plateau des latenten Potenzials' };
  }

  return { ...base, kind: 'none', reason: isScheduled(habit, todayKey) ? 'normal' : 'nicht geplant' };
}

export interface ReminderTimeStats {
  hour: number;
  doneCount: number;
}

/**
 * Lernt die beste Erinnerungszeit aus Check-in-Zeitpunkten (Stunde mit den meisten "done").
 * Gibt null zurück, wenn zu wenig Daten vorliegen (unter 5).
 */
export function bestReminderHour(logs: HabitLog[], habitId: string): number | null {
  const done = logs.filter((l) => l.habitId === habitId && l.status === 'done');
  if (done.length < 5) return null;
  const counts = new Map<number, number>();
  for (const l of done) {
    const h = new Date(l.createdAt).getHours();
    counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  let best: number | null = null;
  let bestCount = 0;
  for (const [h, c] of counts) {
    if (c > bestCount) {
      best = h;
      bestCount = c;
    }
  }
  return best;
}
