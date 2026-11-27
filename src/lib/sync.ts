import { getSupabase } from './supabase';
import { habitToRow, logToRow, profileToRow, useAppStore } from '@/store/app-store';
import { CoachMemory, Habit, HabitLog, Profile, WeeklyInsight } from '@/core/types';

let running = false;

/** Schiebt die lokale Warteschlange zum Server. Offline oder ohne Login passiert nichts. */
export async function flushSyncQueue(): Promise<void> {
  const sb = getSupabase();
  const { userId, syncQueue, dequeue } = useAppStore.getState();
  if (!sb || !userId || running || syncQueue.length === 0) return;
  running = true;
  try {
    const batch = syncQueue.slice(0, 50);
    for (const op of batch) {
      if (op.op === 'delete') {
        const { error } = await sb.from(op.table).delete().eq('id', op.id);
        if (error) throw error;
      } else {
        const row = { ...op.row, user_id: userId };
        const conflict = op.table === 'profiles' || op.table === 'coach_memory' ? 'user_id' : 'id';
        const { error } = await sb.from(op.table).upsert(row, { onConflict: conflict });
        if (error) throw error;
      }
    }
    dequeue(batch.length);
    if (useAppStore.getState().syncQueue.length > 0) {
      running = false;
      return flushSyncQueue();
    }
  } catch (e) {
    console.warn('[sync] fehlgeschlagen, bleibt in der Warteschlange', e);
  } finally {
    running = false;
  }
}

/** Beim ersten Login: alles Lokale dem Nutzer zuordnen und hochladen, dann Serverstand laden. */
export async function initialSync(userId: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const s = useAppStore.getState();
  const ops = [
    ...(s.profile ? [{ table: 'profiles' as const, op: 'upsert' as const, row: profileToRow(s.profile, userId) }] : []),
    ...s.habits.map((h) => ({ table: 'habits' as const, op: 'upsert' as const, row: habitToRow(h, userId) })),
    ...s.logs.map((l) => ({ table: 'habit_logs' as const, op: 'upsert' as const, row: logToRow(l, userId) })),
  ];
  useAppStore.setState({ syncQueue: [...ops, ...s.syncQueue.filter((o) => o.op === 'delete')] });
  await flushSyncQueue();
  await pullFromRemote();
}

export async function pullFromRemote(): Promise<void> {
  const sb = getSupabase();
  const { userId, hydrateFromRemote } = useAppStore.getState();
  if (!sb || !userId) return;
  const [p, h, l, m, w] = await Promise.all([
    sb.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('habits').select('*').eq('user_id', userId),
    sb.from('habit_logs').select('*').eq('user_id', userId),
    sb.from('coach_memory').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('weekly_insights').select('*').eq('user_id', userId).order('week_start', { ascending: false }).limit(12),
  ]);
  const profile: Profile | null = p.data
    ? { id: userId, displayName: p.data.display_name, goal: p.data.goal, identityStatements: p.data.identity_statements ?? [], locale: p.data.locale, aiConsent: p.data.ai_consent, createdAt: p.data.created_at }
    : null;
  const habits: Habit[] = (h.data ?? []).map((r) => ({
    id: r.id, name: r.name, type: r.type, identityId: r.identity_id, cue: r.cue ?? '', craving: r.craving ?? '', response: r.response ?? '', reward: r.reward ?? '',
    twoMinuteVersion: r.two_minute_version ?? '', stackAnchor: r.stack_anchor, implementationIntention: r.implementation_intention, scheduleDays: r.schedule_days ?? [],
    reminderTime: r.reminder_time, location: r.location, difficultyLevel: r.difficulty_level, paused: r.paused, createdAt: r.created_at, archivedAt: r.archived_at,
  }));
  const logs: HabitLog[] = (l.data ?? []).map((r) => ({ id: r.id, habitId: r.habit_id, date: r.date, status: r.status, note: r.note, mood: r.mood, createdAt: r.created_at }));
  const memory: CoachMemory | null = m.data ? { summary: m.data.summary ?? '', facts: m.data.facts ?? [], obstacles: m.data.obstacles ?? [], updatedAt: m.data.updated_at } : null;
  const insights: WeeklyInsight[] = (w.data ?? []).map((r) => ({ id: r.id, weekStart: r.week_start, summary: r.summary, patterns: r.patterns ?? [], wins: r.wins ?? [], lever: r.lever, createdAt: r.created_at }));
  hydrateFromRemote({ habits, logs, profile, memory, insights });
}
