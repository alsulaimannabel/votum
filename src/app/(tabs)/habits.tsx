import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Chip, Header, Input, Screen, Section, Txt } from '@/components/ui';
import { useAppStore } from '@/store/app-store';
import { t } from '@/i18n';
import { spacing, useColors } from '@/theme';
import { currentStreak } from '@/core/streaks';
import { todayKey } from '@/core/dates';

export default function HabitsScreen() {
  const router = useRouter();
  const c = useColors();
  const { habits, logs, scorecard, addScorecard, removeScorecard, canAddHabit } = useAppStore();
  const [sc, setSc] = useState('');
  const today = todayKey();
  const list = habits.filter((h) => !h.archivedAt);

  return (
    <Screen>
      <Header
        title={t('habits.title')}
        action={<Button size="sm" title={`+ ${t('habits.new')}`} onPress={() => router.push('/habit/new')} disabled={!canAddHabit()} />}
      />
      {!canAddHabit() ? <Txt variant="small" muted>{t('profile.free')}</Txt> : null}

      {list.length === 0 ? <Txt muted>{t('habits.empty')}</Txt> : null}
      <View style={{ gap: spacing.md }}>
        {list.map((h) => (
          <Pressable key={h.id} onPress={() => router.push({ pathname: '/habit/[id]', params: { id: h.id } })} accessibilityRole="button">
            <Card style={{ gap: 4, opacity: h.paused ? 0.6 : 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt variant="h3">{h.name}</Txt>
                <Txt variant="small" style={{ color: h.type === 'break' ? c.danger : c.accent }}>{h.type === 'break' ? t('habits.break') : t('habits.build')}{h.paused ? ` · ${t('habits.paused')}` : ''}</Txt>
              </View>
              <Txt variant="small" muted>{h.twoMinuteVersion || h.cue}</Txt>
              <Txt variant="small" muted>{`${t('today.streak')}: ${currentStreak(h, logs, today)} · ${t('habits.difficulty')}: ${h.difficultyLevel}/5`}</Txt>
            </Card>
          </Pressable>
        ))}
      </View>

      <Section title={t('habits.scorecard')}>
        <Txt variant="small" muted>{t('habits.scorecardHint')}</Txt>
        <Input value={sc} onChangeText={setSc} placeholder="z. B. Handy im Bett" />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {(['+', '=', '-'] as const).map((r) => <Chip key={r} label={r} onPress={() => { if (sc.trim()) { addScorecard(sc.trim(), r); setSc(''); } }} />)}
        </View>
        {scorecard.filter((e) => e.date === today).map((e) => (
          <Pressable key={e.id} onLongPress={() => removeScorecard(e.id)} accessibilityHint="Lange drücken zum Löschen">
            <Txt variant="small">{`${e.rating}  ${e.habit}`}</Txt>
          </Pressable>
        ))}
      </Section>
    </Screen>
  );
}
