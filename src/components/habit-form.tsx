import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Input, Txt } from '@/components/ui';
import { DifficultyLevel, Habit, HabitType } from '@/core/types';
import { useAppStore } from '@/store/app-store';
import { designHabit } from '@/lib/ai';
import { t, tArr } from '@/i18n';
import { spacing, useColors } from '@/theme';

export type HabitFormValue = Omit<Habit, 'id' | 'createdAt' | 'archivedAt' | 'paused'>;

export function emptyHabit(identityId: string | null): HabitFormValue {
  return {
    name: '', type: 'build', identityId, cue: '', craving: '', response: '', reward: '', twoMinuteVersion: '', stackAnchor: null,
    implementationIntention: null, scheduleDays: [], reminderTime: null, location: null, difficultyLevel: 2,
  };
}

export function HabitForm({ initial, onSubmit, submitLabel }: { initial: HabitFormValue; onSubmit: (v: HabitFormValue) => void; submitLabel: string }) {
  const c = useColors();
  const profile = useAppStore((s) => s.profile);
  const [v, setV] = useState<HabitFormValue>(initial);
  const [busy, setBusy] = useState(false);
  const [tips, setTips] = useState<string[]>([]);
  const set = (patch: Partial<HabitFormValue>) => setV({ ...v, ...patch });
  const isBreak = v.type === 'break';
  const days = tArr('habits.weekdays');

  const design = async () => {
    if (!v.name.trim()) return;
    setBusy(true);
    try {
      const identity = profile?.identityStatements.find((i) => i.id === v.identityId)?.text ?? null;
      const d = await designHabit({ rawHabit: v.name, identity, goal: profile?.goal ?? '', anchor: v.stackAnchor ?? undefined, time: v.reminderTime ?? undefined, location: v.location ?? undefined, type: v.type });
      set({ name: d.name, cue: d.cue, craving: d.craving, response: d.response, reward: d.reward, twoMinuteVersion: d.twoMinuteVersion, stackAnchor: d.stackAnchor, implementationIntention: d.implementationIntention, difficultyLevel: d.difficultyLevel });
      setTips(d.environmentTips ?? []);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {(['build', 'break'] as HabitType[]).map((ty) => <Chip key={ty} label={t(`habits.${ty}`)} active={v.type === ty} onPress={() => set({ type: ty })} />)}
      </View>
      {isBreak ? <Txt variant="small" muted>{t('habits.breakIntro')}</Txt> : null}

      <Input label={t('habits.name')} value={v.name} onChangeText={(x) => set({ name: x })} placeholder={t('onboarding.habitPlaceholder')} />
      {profile?.aiConsent ? <Button title={t('habits.designWithAi')} variant="ghost" onPress={design} loading={busy} disabled={!v.name.trim()} /> : null}
      {tips.length ? <Card style={{ gap: 4 }}>{tips.map((tip, i) => <Txt key={i} variant="small" muted>{`• ${tip}`}</Txt>)}</Card> : null}

      {profile?.identityStatements.length ? (
        <View style={{ gap: spacing.xs }}>
          <Txt variant="label" muted>{t('habits.identity')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {profile.identityStatements.map((s) => <Chip key={s.id} label={s.text} active={v.identityId === s.id} onPress={() => set({ identityId: s.id })} />)}
          </View>
        </View>
      ) : null}

      <Input label={isBreak ? t('habits.breakCue') : t('habits.cue')} value={v.cue} onChangeText={(x) => set({ cue: x })} />
      <Input label={isBreak ? t('habits.breakCraving') : t('habits.craving')} value={v.craving} onChangeText={(x) => set({ craving: x })} />
      <Input label={isBreak ? t('habits.breakResponse') : t('habits.response')} value={v.response} onChangeText={(x) => set({ response: x })} />
      <Input label={isBreak ? t('habits.breakReward') : t('habits.reward')} value={v.reward} onChangeText={(x) => set({ reward: x })} />
      {!isBreak ? <Input label={t('habits.twoMinute')} value={v.twoMinuteVersion} onChangeText={(x) => set({ twoMinuteVersion: x })} placeholder={t('onboarding.twoMinPlaceholder')} /> : null}
      {!isBreak ? <Input label={t('habits.stackAnchor')} value={v.stackAnchor ?? ''} onChangeText={(x) => set({ stackAnchor: x || null })} placeholder={t('onboarding.anchorPlaceholder')} /> : null}
      <Input label={t('habits.intention')} value={v.implementationIntention ?? ''} onChangeText={(x) => set({ implementationIntention: x || null })} placeholder="Ich werde ... um ... in ..." />

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}><Input label={t('habits.reminder')} value={v.reminderTime ?? ''} onChangeText={(x) => set({ reminderTime: x || null })} placeholder="07:30" /></View>
        <View style={{ flex: 1 }}><Input label={t('habits.location')} value={v.location ?? ''} onChangeText={(x) => set({ location: x || null })} /></View>
      </View>

      <View style={{ gap: spacing.xs }}>
        <Txt variant="label" muted>{t('habits.schedule')}</Txt>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Chip key={d} label={days[d]} active={v.scheduleDays.length === 0 || v.scheduleDays.includes(d)} onPress={() => {
              const cur = v.scheduleDays.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : v.scheduleDays;
              const nx = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d];
              set({ scheduleDays: nx.length === 7 ? [] : nx });
            }} />
          ))}
        </View>
      </View>

      <View style={{ gap: spacing.xs }}>
        <Txt variant="label" muted>{`${t('habits.difficulty')} ${v.difficultyLevel}/5`}</Txt>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([1, 2, 3, 4, 5] as DifficultyLevel[]).map((l) => <Chip key={l} label={String(l)} active={v.difficultyLevel === l} onPress={() => set({ difficultyLevel: l })} />)}
        </View>
      </View>

      <Button title={submitLabel} onPress={() => onSubmit({ ...v, name: v.name.trim(), reminderTime: v.reminderTime && /^\d{1,2}:\d{2}$/.test(v.reminderTime) ? v.reminderTime.padStart(5, '0') : null })} disabled={!v.name.trim()} style={{ backgroundColor: c.accent }} />
    </View>
  );
}
