import React from 'react';
import { useRouter } from 'expo-router';
import { Button, Screen, Txt } from '@/components/ui';
import { emptyHabit, HabitForm } from '@/components/habit-form';
import { useAppStore } from '@/store/app-store';
import { t } from '@/i18n';

export default function NewHabit() {
  const router = useRouter();
  const { profile, addHabit, canAddHabit } = useAppStore();
  return (
    <Screen>
      <Txt variant="title">{t('habits.new')}</Txt>
      {!canAddHabit() ? <Txt muted>{t('profile.free')}</Txt> : (
        <HabitForm initial={emptyHabit(profile?.identityStatements[0]?.id ?? null)} submitLabel={t('common.save')} onSubmit={(v) => { addHabit(v); router.back(); }} />
      )}
      <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
