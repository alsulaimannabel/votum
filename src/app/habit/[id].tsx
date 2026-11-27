import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Screen, Txt } from '@/components/ui';
import { HabitForm } from '@/components/habit-form';
import { useAppStore } from '@/store/app-store';
import { t } from '@/i18n';
import { spacing, useColors } from '@/theme';
import { completionRate, currentStreak, longestStreak } from '@/core/streaks';
import { todayKey } from '@/core/dates';

export default function HabitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useColors();
  const { habits, logs, updateHabit, archiveHabit } = useAppStore();
  const habit = habits.find((h) => h.id === id);
  const [edit, setEdit] = useState(false);
  const today = todayKey();
  if (!habit) return <Screen><Txt muted>{t('common.error')}</Txt><Button title={t('common.back')} variant="ghost" onPress={() => router.back()} /></Screen>;

  const { id: _id, createdAt: _c, archivedAt: _a, paused: _p, ...formValue } = habit;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}>
        <Txt variant="title" style={{ flex: 1 }} numberOfLines={2}>{habit.name}</Txt>
        <Button size="sm" title={edit ? t('common.cancel') : t('common.edit')} variant="ghost" onPress={() => setEdit(!edit)} />
      </View>

      {!edit ? (
        <>
          <Card style={{ gap: spacing.sm }}>
            <Row label={t('today.streak')} value={`${currentStreak(habit, logs, today)} (max ${longestStreak(habit, logs, today)})`} />
            <Row label="30 Tage" value={`${Math.round(completionRate(habit, logs, today, 30) * 100)} %`} />
            <Row label={t('habits.difficulty')} value={`${habit.difficultyLevel}/5`} />
          </Card>
          <Card style={{ gap: spacing.sm }}>
            <Row label={t('habits.cue')} value={habit.cue} />
            <Row label={t('habits.craving')} value={habit.craving} />
            <Row label={t('habits.response')} value={habit.response} />
            <Row label={t('habits.reward')} value={habit.reward} />
            <Row label={t('habits.twoMinute')} value={habit.twoMinuteVersion} />
            {habit.stackAnchor ? <Row label={t('habits.stackAnchor')} value={habit.stackAnchor} /> : null}
            {habit.implementationIntention ? <Row label={t('habits.intention')} value={habit.implementationIntention} /> : null}
            {habit.reminderTime ? <Row label={t('habits.reminder')} value={habit.reminderTime} /> : null}
          </Card>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title={habit.paused ? t('habits.resume') : t('habits.pause')} variant="ghost" onPress={() => updateHabit(habit.id, { paused: !habit.paused })} style={{ flex: 1 }} />
            <Button title={t('habits.archive')} variant="danger" onPress={() => { archiveHabit(habit.id); router.back(); }} style={{ flex: 1 }} />
          </View>
        </>
      ) : (
        <HabitForm initial={formValue} submitLabel={t('common.save')} onSubmit={(v) => { updateHabit(habit.id, v); setEdit(false); }} />
      )}
      <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} style={{ borderColor: c.border }} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="label" muted>{label}</Txt>
      <Txt>{value}</Txt>
    </View>
  );
}
