import { getSupabase } from './supabase';
import { hasBackend } from './env';
import { useAppStore } from '@/store/app-store';
import { CoachProposal, Habit, HabitLog, WeeklyInsight } from '@/core/types';
import { completionRate, currentStreak } from '@/core/streaks';
import { todayKey, weekdayOf } from '@/core/dates';
import { t, tArr } from '@/i18n';
import { detectCrisis } from './safety';
import { shrinkToTwoMinutes } from '@/core/two-minutes';

export interface CoachReply {
  content: string;
  proposal: CoachProposal | null;
  memoryUpdate?: { summary?: string; facts?: string[]; obstacles?: string[] } | null;
  crisis?: boolean;
}

export interface DesignedHabit {
  name: string;
  cue: string;
  craving: string;
  response: string;
  reward: string;
  twoMinuteVersion: string;
  stackAnchor: string | null;
  implementationIntention: string | null;
  difficultyLevel: 1 | 2 | 3 | 4 | 5;
  environmentTips: string[];
}

function buildContext() {
  const s = useAppStore.getState();
  const today = todayKey();
  return {
    locale: s.profile?.locale ?? 'de',
    profile: s.profile ? { displayName: s.profile.displayName, goal: s.profile.goal, identities: s.profile.identityStatements.map((i) => i.text) } : null,
    memory: s.coachMemory,
    habits: s.habits
      .filter((h) => !h.archivedAt)
      .map((h) => ({
        id: h.id, name: h.name, type: h.type, twoMinuteVersion: h.twoMinuteVersion, stackAnchor: h.stackAnchor, cue: h.cue,
        difficultyLevel: h.difficultyLevel, paused: h.paused, streak: currentStreak(h, s.logs, today), rate14: Math.round(completionRate(h, s.logs, today, 14) * 100),
      })),
    recentLogs: s.logs.filter((l) => l.date >= addDaysStr(today, -14)).map((l) => ({ habitId: l.habitId, date: l.date, status: l.status, mood: l.mood, note: l.note })),
    today,
  };
}

function addDaysStr(key: string, n: number) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const sb = getSupabase();
  if (!sb) throw new Error('no-backend');
  const { data, error } = await sb.functions.invoke(fn, { body });
  if (error) throw error;
  return data as T;
}

/** Daily Coach: Chat. Fällt ohne Backend auf regelbasierte Antworten zurück. */
export async function askCoach(userMessage: string): Promise<CoachReply> {
  if (detectCrisis(userMessage)) {
    useAppStore.getState().pauseCoach(12);
    return { content: t('coach.crisis'), proposal: null, crisis: true };
  }
  const history = useAppStore.getState().coachMessages.slice(-12).map((m) => ({ role: m.role, content: m.content }));
  if (hasBackend) {
    const reply = await invoke<CoachReply>('daily-coach', { message: userMessage, history, context: buildContext() });
    if (reply.crisis) useAppStore.getState().pauseCoach(12);
    return reply;
  }
  return localCoach(userMessage);
}

/** Habit Designer: strukturierter Output nach den vier Gesetzen. */
export async function designHabit(input: { rawHabit: string; identity: string | null; goal: string; anchor?: string; time?: string; location?: string; type: 'build' | 'break' }): Promise<DesignedHabit> {
  if (hasBackend) return invoke<DesignedHabit>('habit-designer', { ...(input as Record<string, unknown>), locale: useAppStore.getState().profile?.locale ?? 'de' });
  return localDesign(input);
}

/** Insight Analyst: Wochenreview. */
export async function generateWeeklyInsight(weekStart: string): Promise<Omit<WeeklyInsight, 'id' | 'createdAt'>> {
  if (hasBackend) {
    const r = await invoke<{ summary: string; patterns: string[]; wins: string[]; lever: string }>('insight-analyst', { weekStart, context: buildContext() });
    return { weekStart, ...r };
  }
  return localInsight(weekStart);
}

/** Nudge Engine: Text für einen regelbasierten Nudge. Ohne Backend die i18n-Standardtexte. */
export async function nudgeText(kind: string, habit: Habit, streak: number): Promise<string> {
  if (hasBackend) {
    try {
      const r = await invoke<{ text: string }>('nudge-engine', { kind, habit: { name: habit.name, twoMinuteVersion: habit.twoMinuteVersion }, streak, locale: useAppStore.getState().profile?.locale ?? 'de' });
      if (r.text) return r.text;
    } catch {
      // Fallback unten
    }
  }
  const map: Record<string, string> = {
    gentle: t('today.gentle'), proactive_coach: t('today.proactive'), celebrate: t('today.celebrate', { streak }), plateau: t('today.plateau'),
  };
  return map[kind] ?? '';
}

// ---------- Lokale Fallbacks (ohne Backend lauffähig, keine KI) ----------

function localCoach(msg: string): CoachReply {
  const s = useAppStore.getState();
  const today = todayKey();
  const weakest = [...s.habits.filter((h) => !h.archivedAt && !h.paused)].sort((a, b) => completionRate(a, s.logs, today, 7) - completionRate(b, s.logs, today, 7))[0];
  const de = (s.profile?.locale ?? 'de') === 'de';
  if (!weakest) {
    return { content: de ? 'Lass uns mit einer einzigen kleinen Gewohnheit starten. Welche Identität soll sie stärken?' : 'Let us start with one small habit. Which identity should it strengthen?', proposal: null };
  }
  const lower = msg.toLowerCase();
  if (lower.includes('schwer') || lower.includes('schaff') || lower.includes('hard') || lower.includes('fail')) {
    return {
      content: de
        ? `Verstanden. Nicht du bist das Problem, das System ist zu groß. Für "${weakest.name}" schlage ich vor, die nächsten drei Tage nur die 2-Minuten-Version zu zählen: "${weakest.twoMinuteVersion}". Soll ich das so eintragen?`
        : `Got it. You are not the problem, the system is too big. For "${weakest.name}" I suggest counting only the two-minute version for three days: "${weakest.twoMinuteVersion}". Shall I set that?`,
      proposal: { kind: 'update_habit', habitId: weakest.id, patch: { difficultyLevel: Math.max(1, weakest.difficultyLevel - 1) as 1 | 2 | 3 | 4 | 5 }, summary: de ? `Schwierigkeit von "${weakest.name}" eine Stufe senken` : `Lower difficulty of "${weakest.name}" by one level` },
    };
  }
  const rate = Math.round(completionRate(weakest, s.logs, today, 7) * 100);
  return {
    content: de
      ? `Kurzer Blick auf deine Woche: "${weakest.name}" liegt bei ${rate} %. Was hat an den verpassten Tagen den Anfang verhindert: Zeit, Ort oder Energie?`
      : `Quick look at your week: "${weakest.name}" sits at ${rate}%. What blocked the start on the missed days: time, place or energy?`,
    proposal: null,
  };
}

function localDesign(input: { rawHabit: string; identity: string | null; anchor?: string; time?: string; location?: string; type: 'build' | 'break' }): DesignedHabit {
  const de = (useAppStore.getState().profile?.locale ?? 'de') === 'de';
  const anchor = input.anchor?.trim() || null;
  const intention = input.time && input.location
    ? de ? `Ich werde ${input.rawHabit} um ${input.time} in ${input.location}.` : `I will ${input.rawHabit} at ${input.time} in ${input.location}.`
    : null;
  return {
    name: input.rawHabit.trim(),
    cue: anchor ? (de ? `Direkt nach: ${anchor}` : `Right after: ${anchor}`) : (input.time ?? (de ? 'Feste Uhrzeit festlegen' : 'Set a fixed time')),
    craving: input.identity ? (de ? `Eine Stimme für: ${input.identity}` : `A vote for: ${input.identity}`) : (de ? 'Verbinde es mit etwas, das du magst.' : 'Pair it with something you enjoy.'),
    response: input.rawHabit.trim(),
    reward: de ? 'Sofort abhaken und die Serie wachsen sehen.' : 'Check it off immediately and watch the streak grow.',
    twoMinuteVersion: shrinkToTwoMinutes(input.rawHabit, de),
    stackAnchor: anchor,
    implementationIntention: intention,
    difficultyLevel: 2,
    environmentTips: de
      ? ['Lege alles Nötige am Vorabend sichtbar bereit.', 'Entferne den größten Ablenker aus dem Blickfeld.']
      : ['Prepare everything visibly the evening before.', 'Remove the biggest distraction from sight.'],
  };
}

function localInsight(weekStart: string): Omit<WeeklyInsight, 'id' | 'createdAt'> {
  const s = useAppStore.getState();
  const de = (s.profile?.locale ?? 'de') === 'de';
  const weekLogs = s.logs.filter((l) => l.date >= weekStart && l.date < addDaysStr(weekStart, 7));
  const done = weekLogs.filter((l) => l.status === 'done');
  const byDay = new Map<number, number>();
  for (const l of done) byDay.set(weekdayOf(l.date), (byDay.get(weekdayOf(l.date)) ?? 0) + 1);
  const days = tArr('habits.weekdays');
  const best = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const worstHabit = [...s.habits.filter((h) => !h.archivedAt)].sort((a, b) => completionRate(a, s.logs, addDaysStr(weekStart, 6), 7) - completionRate(b, s.logs, addDaysStr(weekStart, 6), 7))[0];
  return {
    weekStart,
    summary: de ? `${done.length} Stimmen für deine Identität in dieser Woche.` : `${done.length} votes for your identity this week.`,
    patterns: best ? [de ? `Stärkster Tag: ${days[best[0]]} (${best[1]} erledigt)` : `Strongest day: ${days[best[0]]} (${best[1]} done)`] : [],
    wins: done.length > 0 ? [de ? `${done.length} Check-ins trotz Alltag.` : `${done.length} check-ins despite daily life.`] : [],
    lever: worstHabit
      ? de ? `Nächste Woche zählt bei "${worstHabit.name}" nur die 2-Minuten-Version. Einstieg sichern, dann wachsen.` : `Next week only the two-minute version counts for "${worstHabit.name}". Secure the start, then grow.`
      : de ? 'Lege eine erste Gewohnheit an.' : 'Create a first habit.',
  };
}

export function applyProposal(p: CoachProposal) {
  const s = useAppStore.getState();
  if (p.kind === 'update_habit' && p.habitId && p.patch) s.updateHabit(p.habitId, p.patch);
  if (p.kind === 'pause_habit' && p.habitId) s.updateHabit(p.habitId, { paused: true });
  if (p.kind === 'set_reminder' && p.habitId && p.reminderTime) s.updateHabit(p.habitId, { reminderTime: p.reminderTime });
  if (p.kind === 'create_habit' && p.habit && s.canAddHabit()) {
    s.addHabit({
      name: p.habit.name ?? 'Neue Gewohnheit', type: p.habit.type ?? 'build', identityId: p.habit.identityId ?? s.profile?.identityStatements[0]?.id ?? null,
      cue: p.habit.cue ?? '', craving: p.habit.craving ?? '', response: p.habit.response ?? '', reward: p.habit.reward ?? '',
      twoMinuteVersion: p.habit.twoMinuteVersion ?? '', stackAnchor: p.habit.stackAnchor ?? null, implementationIntention: p.habit.implementationIntention ?? null,
      scheduleDays: p.habit.scheduleDays ?? [], reminderTime: p.habit.reminderTime ?? null, location: p.habit.location ?? null, difficultyLevel: p.habit.difficultyLevel ?? 2,
    });
  }
}

export { HabitLog };
