import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Chip, Input, Screen, Txt } from '@/components/ui';
import { HabitCard } from '@/components/habit-card';
import { NudgeBanner } from '@/components/nudge-banner';
import { useAppStore } from '@/store/app-store';
import { todayKey } from '@/core/dates';
import { currentStreak, isScheduled, logFor } from '@/core/streaks';
import { identityVotes } from '@/core/identity';
import { decideNudge, NudgeDecision } from '@/core/nudges';
import { adaptDifficulty } from '@/core/difficulty';
import { nudgeText } from '@/lib/ai';
import { flushSyncQueue } from '@/lib/sync';
import { t } from '@/i18n';
import { spacing, useColors } from '@/theme';
import { Mood } from '@/core/types';

export default function TodayScreen() {
  const router = useRouter();
  const c = useColors();
  const { profile, habits, logs, setLog, clearLog, updateHabit } = useAppStore();
  const today = todayKey();
  const [nudgeTexts, setNudgeTexts] = useState<Record<string, string>>({});
  const [reflectFor, setReflectFor] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [mood, setMood] = useState<Mood | null>(null);

  const active = useMemo(() => habits.filter((h) => !h.archivedAt && !h.paused && isScheduled(h, today)), [habits, today]);
  const votes = useMemo(() => identityVotes(profile?.identityStatements ?? [], habits, logs, today), [profile, habits, logs, today]);
  const votesToday = votes.reduce((a, v) => a + v.votesToday, 0);

  const nudges = useMemo(() => active.map((h) => ({ habit: h, d: decideNudge(h, logs, today) })).filter((x) => x.d.kind !== 'none'), [active, logs, today]);

  // Gleiche Hinweise werden zu einem Banner zusammengefasst und nennen die betroffenen Gewohnheiten.
  const nudgeGroups = useMemo(() => {
    const map = new Map<string, { kind: NudgeDecision['kind']; habits: typeof active; lead: string }>();
    for (const { habit, d } of nudges) {
      const g = map.get(d.kind);
      if (g) g.habits.push(habit);
      else map.set(d.kind, { kind: d.kind, habits: [habit], lead: habit.id });
    }
    return [...map.values()];
  }, [nudges, active]);
  const difficulty = useMemo(() => active.map((h) => ({ habit: h, d: adaptDifficulty(h, logs, today) })).filter((x) => x.d.action !== 'keep'), [active, logs, today]);

  useEffect(() => {
    // Automatisches Herunterskalieren (Gesetz 3), Steigern nur als Vorschlag
    for (const { habit, d } of difficulty) {
      if (d.action === 'decrease' && habit.difficultyLevel !== d.newLevel) updateHabit(habit.id, { difficultyLevel: d.newLevel });
    }
  }, [difficulty, updateHabit]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const out: Record<string, string> = {};
      const seen = new Set<string>();
      for (const { habit, d } of nudges) {
        if (seen.has(d.kind)) continue;
        seen.add(d.kind);
        out[habit.id] = await nudgeText(d.kind, habit, currentStreak(habit, logs, today));
      }
      if (alive) setNudgeTexts(out);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nudges.map((n) => n.habit.id + n.d.kind).join(',')]);

  const toggle = (habitId: string) => {
    const existing = logFor(logs, habitId, today);
    if (existing?.status === 'done') clearLog(habitId, today);
    else {
      setLog(habitId, today, 'done');
      setReflectFor(habitId);
    }
    flushSyncQueue().catch(() => {});
  };

  const saveReflection = () => {
    if (reflectFor) setLog(reflectFor, today, 'done', { note: note.trim() || null, mood });
    setReflectFor(null); setNote(''); setMood(null);
  };

  const doneCount = active.filter((h) => logFor(logs, h.id, today)?.status === 'done').length;

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Txt variant="title">{t('today.greeting', { name: profile?.displayName ?? '' })}</Txt>
        <Txt muted>{t('today.votesToday', { count: votesToday })}</Txt>
      </View>

      {nudgeGroups.map((g) => (
        <NudgeBanner
          key={g.kind}
          kind={g.kind}
          title={g.habits.map((h) => h.name).join(' · ')}
          text={nudgeTexts[g.lead] ?? ''}
          actionLabel={g.kind === 'proactive_coach' || g.kind === 'plateau' ? t('today.openCoach') : undefined}
          onAction={g.kind === 'proactive_coach' || g.kind === 'plateau' ? () => router.push('/(tabs)/coach') : undefined}
        />
      ))}

      {difficulty.filter((x) => x.d.action === 'increase').map(({ habit, d }) => (
        <Card key={habit.id} style={{ gap: spacing.md }}>
          <Txt>{`${habit.name}: ${t('today.difficultyUp')}`}</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title={t('common.accept')} onPress={() => updateHabit(habit.id, { difficultyLevel: d.newLevel })} style={{ flex: 1 }} />
            <Button title={t('common.decline')} variant="ghost" onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))}

      <View style={{ gap: spacing.md }}>
        {active.length === 0 ? <Txt muted>{t('today.noHabits')}</Txt> : null}
        {active.map((h) => {
          const nudge: NudgeDecision | undefined = nudges.find((n) => n.habit.id === h.id)?.d;
          return (
            <HabitCard
              key={h.id}
              habit={h}
              done={logFor(logs, h.id, today)?.status === 'done'}
              streak={currentStreak(h, logs, today)}
              mini={nudge?.suggestMiniVersion}
              onToggle={() => toggle(h.id)}
              onOpen={() => router.push({ pathname: '/habit/[id]', params: { id: h.id } })}
            />
          );
        })}
        {active.length > 0 && doneCount === active.length ? <Txt style={{ color: c.success, textAlign: 'center' }}>{t('today.allDone')}</Txt> : null}
      </View>

      {reflectFor ? (
        <Card style={{ gap: spacing.md }}>
          <Txt variant="h3">{t('today.reflect')}</Txt>
          <Input value={note} onChangeText={setNote} placeholder={t('today.reflectPlaceholder')} multiline />
          <Txt variant="label" muted>{t('today.mood')}</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {([1, 2, 3, 4, 5] as Mood[]).map((m) => <Chip key={m} label={['😣', '😕', '😐', '🙂', '😄'][m - 1]} active={mood === m} onPress={() => setMood(m)} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title={t('common.save')} onPress={saveReflection} style={{ flex: 1 }} />
            <Button title={t('common.cancel')} variant="ghost" onPress={() => setReflectFor(null)} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}

      {votes.length > 0 ? (
        <Card style={{ gap: spacing.sm }}>
          {votes.map((v) => (
            <View key={v.identity.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
              <Txt variant="small" style={{ flex: 1 }}>{v.identity.text}</Txt>
              <Txt variant="small" style={{ color: c.accent }}>{`${v.votesToday} / ${v.votesTotal}`}</Txt>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
