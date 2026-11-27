import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  CoachMemory, CoachMessage, Habit, HabitLog, IdentityStatement, LogStatus, Mood, Profile, ScorecardEntry, WeeklyInsight,
} from '@/core/types';
import { uid } from '@/lib/id';
import { todayKey } from '@/core/dates';

export type SyncOp =
  | { table: 'profiles'; op: 'upsert'; row: Record<string, unknown> }
  | { table: 'habits'; op: 'upsert'; row: Record<string, unknown> }
  | { table: 'habit_logs'; op: 'upsert'; row: Record<string, unknown> }
  | { table: 'habit_logs'; op: 'delete'; id: string }
  | { table: 'coach_memory'; op: 'upsert'; row: Record<string, unknown> }
  | { table: 'weekly_insights'; op: 'upsert'; row: Record<string, unknown> }
  | { table: 'scorecard_entries'; op: 'upsert'; row: Record<string, unknown> };

export interface Entitlements {
  premium: boolean;
  accessCode: string | null;
}

export const FREE_LIMITS = { habits: 3, coachMessagesPerDay: 10 };

interface AppState {
  profile: Profile | null;
  habits: Habit[];
  logs: HabitLog[];
  coachMessages: CoachMessage[];
  coachMemory: CoachMemory;
  weeklyInsights: WeeklyInsight[];
  scorecard: ScorecardEntry[];
  entitlements: Entitlements;
  coachUsage: { date: string; count: number };
  coachPausedUntil: string | null;
  syncQueue: SyncOp[];
  userId: string | null;
  userEmail: string | null;

  setProfile: (p: Profile) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  addIdentity: (text: string) => IdentityStatement;
  removeIdentity: (id: string) => void;

  addHabit: (h: Omit<Habit, 'id' | 'createdAt' | 'archivedAt' | 'paused'> & Partial<Pick<Habit, 'id' | 'paused'>>) => Habit;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  archiveHabit: (id: string) => void;
  canAddHabit: () => boolean;

  setLog: (habitId: string, date: string, status: LogStatus, extra?: { note?: string | null; mood?: Mood | null }) => void;
  clearLog: (habitId: string, date: string) => void;

  pushCoachMessage: (m: Omit<CoachMessage, 'id' | 'createdAt'>) => CoachMessage;
  setProposalAccepted: (messageId: string, accepted: boolean) => void;
  setCoachMemory: (m: Partial<CoachMemory>) => void;
  canUseCoach: () => boolean;
  countCoachUse: () => void;
  pauseCoach: (hours: number) => void;

  addWeeklyInsight: (w: Omit<WeeklyInsight, 'id' | 'createdAt'>) => void;
  addScorecard: (habit: string, rating: '+' | '-' | '=') => void;
  removeScorecard: (id: string) => void;

  setEntitlements: (e: Partial<Entitlements>) => void;
  setUser: (id: string | null, email: string | null) => void;
  enqueue: (op: SyncOp) => void;
  dequeue: (n: number) => void;
  hydrateFromRemote: (data: { habits: Habit[]; logs: HabitLog[]; profile: Profile | null; memory: CoachMemory | null; insights: WeeklyInsight[] }) => void;
  resetAll: () => void;
}

const emptyMemory: CoachMemory = { summary: '', facts: [], obstacles: [], updatedAt: new Date(0).toISOString() };

export const habitToRow = (h: Habit, userId: string | null) => ({
  id: h.id, user_id: userId, name: h.name, type: h.type, identity_id: h.identityId, cue: h.cue, craving: h.craving,
  response: h.response, reward: h.reward, two_minute_version: h.twoMinuteVersion, stack_anchor: h.stackAnchor,
  implementation_intention: h.implementationIntention, schedule_days: h.scheduleDays, reminder_time: h.reminderTime,
  location: h.location, difficulty_level: h.difficultyLevel, paused: h.paused, created_at: h.createdAt, archived_at: h.archivedAt,
});

export const logToRow = (l: HabitLog, userId: string | null) => ({
  id: l.id, user_id: userId, habit_id: l.habitId, date: l.date, status: l.status, note: l.note, mood: l.mood, created_at: l.createdAt,
});

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: null,
      habits: [],
      logs: [],
      coachMessages: [],
      coachMemory: emptyMemory,
      weeklyInsights: [],
      scorecard: [],
      entitlements: { premium: false, accessCode: null },
      coachUsage: { date: todayKey(), count: 0 },
      coachPausedUntil: null,
      syncQueue: [],
      userId: null,
      userEmail: null,

      setProfile: (profile) => {
        set({ profile });
        get().enqueue({ table: 'profiles', op: 'upsert', row: profileToRow(profile, get().userId) });
      },
      updateProfile: (patch) => {
        const p = get().profile;
        if (!p) return;
        const profile = { ...p, ...patch };
        set({ profile });
        get().enqueue({ table: 'profiles', op: 'upsert', row: profileToRow(profile, get().userId) });
      },
      addIdentity: (text) => {
        const st: IdentityStatement = { id: uid(), text, createdAt: new Date().toISOString() };
        const p = get().profile;
        if (p) get().updateProfile({ identityStatements: [...p.identityStatements, st] });
        return st;
      },
      removeIdentity: (id) => {
        const p = get().profile;
        if (!p) return;
        get().updateProfile({ identityStatements: p.identityStatements.filter((s) => s.id !== id) });
        set({ habits: get().habits.map((h) => (h.identityId === id ? { ...h, identityId: null } : h)) });
      },

      canAddHabit: () => {
        const s = get();
        const active = s.habits.filter((h) => !h.archivedAt).length;
        return s.entitlements.premium || active < FREE_LIMITS.habits;
      },
      addHabit: (input) => {
        const habit: Habit = {
          ...input,
          id: input.id ?? uid(),
          paused: input.paused ?? false,
          createdAt: new Date().toISOString(),
          archivedAt: null,
        };
        set({ habits: [...get().habits, habit] });
        get().enqueue({ table: 'habits', op: 'upsert', row: habitToRow(habit, get().userId) });
        return habit;
      },
      updateHabit: (id, patch) => {
        const habits = get().habits.map((h) => (h.id === id ? { ...h, ...patch } : h));
        set({ habits });
        const h = habits.find((x) => x.id === id);
        if (h) get().enqueue({ table: 'habits', op: 'upsert', row: habitToRow(h, get().userId) });
      },
      archiveHabit: (id) => get().updateHabit(id, { archivedAt: new Date().toISOString() }),

      setLog: (habitId, date, status, extra) => {
        const existing = get().logs.find((l) => l.habitId === habitId && l.date === date);
        const log: HabitLog = existing
          ? { ...existing, status, note: extra?.note ?? existing.note, mood: extra?.mood ?? existing.mood }
          : { id: uid(), habitId, date, status, note: extra?.note ?? null, mood: extra?.mood ?? null, createdAt: new Date().toISOString() };
        set({ logs: [...get().logs.filter((l) => l.id !== log.id), log] });
        get().enqueue({ table: 'habit_logs', op: 'upsert', row: logToRow(log, get().userId) });
      },
      clearLog: (habitId, date) => {
        const existing = get().logs.find((l) => l.habitId === habitId && l.date === date);
        if (!existing) return;
        set({ logs: get().logs.filter((l) => l.id !== existing.id) });
        get().enqueue({ table: 'habit_logs', op: 'delete', id: existing.id });
      },

      pushCoachMessage: (m) => {
        const msg: CoachMessage = { ...m, id: uid(), createdAt: new Date().toISOString() };
        set({ coachMessages: [...get().coachMessages, msg].slice(-200) });
        return msg;
      },
      setProposalAccepted: (messageId, accepted) =>
        set({
          coachMessages: get().coachMessages.map((m) =>
            m.id === messageId && m.proposal ? { ...m, proposal: { ...m.proposal, accepted } } : m,
          ),
        }),
      setCoachMemory: (m) => {
        const memory = { ...get().coachMemory, ...m, updatedAt: new Date().toISOString() };
        set({ coachMemory: memory });
        get().enqueue({ table: 'coach_memory', op: 'upsert', row: { user_id: get().userId, summary: memory.summary, facts: memory.facts, obstacles: memory.obstacles, updated_at: memory.updatedAt } });
      },
      canUseCoach: () => {
        const s = get();
        if (!s.profile?.aiConsent) return false;
        if (s.coachPausedUntil && new Date(s.coachPausedUntil) > new Date()) return false;
        if (s.entitlements.premium) return true;
        const usage = s.coachUsage.date === todayKey() ? s.coachUsage.count : 0;
        return usage < FREE_LIMITS.coachMessagesPerDay;
      },
      countCoachUse: () => {
        const today = todayKey();
        const u = get().coachUsage;
        set({ coachUsage: u.date === today ? { date: today, count: u.count + 1 } : { date: today, count: 1 } });
      },
      pauseCoach: (hours) => set({ coachPausedUntil: new Date(Date.now() + hours * 3600000).toISOString() }),

      addWeeklyInsight: (w) => {
        const insight: WeeklyInsight = { ...w, id: uid(), createdAt: new Date().toISOString() };
        set({ weeklyInsights: [insight, ...get().weeklyInsights.filter((x) => x.weekStart !== w.weekStart)] });
        get().enqueue({ table: 'weekly_insights', op: 'upsert', row: { id: insight.id, user_id: get().userId, week_start: insight.weekStart, summary: insight.summary, patterns: insight.patterns, wins: insight.wins, lever: insight.lever, created_at: insight.createdAt } });
      },
      addScorecard: (habit, rating) => {
        const e: ScorecardEntry = { id: uid(), date: todayKey(), habit, rating };
        set({ scorecard: [...get().scorecard, e] });
        get().enqueue({ table: 'scorecard_entries', op: 'upsert', row: { id: e.id, user_id: get().userId, date: e.date, habit: e.habit, rating: e.rating } });
      },
      removeScorecard: (id) => set({ scorecard: get().scorecard.filter((e) => e.id !== id) }),

      setEntitlements: (e) => set({ entitlements: { ...get().entitlements, ...e } }),
      setUser: (userId, userEmail) => set({ userId, userEmail }),
      enqueue: (op) => set({ syncQueue: [...get().syncQueue, op].slice(-2000) }),
      dequeue: (n) => set({ syncQueue: get().syncQueue.slice(n) }),
      hydrateFromRemote: ({ habits, logs, profile, memory, insights }) => {
        // Server gewinnt bei Konflikten, lokale Einträge ohne Server-Gegenstück bleiben erhalten.
        const localHabits = get().habits.filter((h) => !habits.some((r) => r.id === h.id));
        const localLogs = get().logs.filter((l) => !logs.some((r) => r.id === l.id));
        set({
          habits: [...habits, ...localHabits],
          logs: [...logs, ...localLogs],
          profile: profile ?? get().profile,
          coachMemory: memory ?? get().coachMemory,
          weeklyInsights: insights.length ? insights : get().weeklyInsights,
        });
      },
      resetAll: () =>
        set({
          profile: null, habits: [], logs: [], coachMessages: [], coachMemory: emptyMemory, weeklyInsights: [], scorecard: [],
          entitlements: { premium: false, accessCode: null }, coachUsage: { date: todayKey(), count: 0 }, coachPausedUntil: null,
          syncQueue: [], userId: null, userEmail: null,
        }),
    }),
    { name: 'votum-store-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export function profileToRow(p: Profile, userId: string | null) {
  return {
    user_id: userId, display_name: p.displayName, goal: p.goal, identity_statements: p.identityStatements,
    locale: p.locale, ai_consent: p.aiConsent, created_at: p.createdAt,
  };
}
