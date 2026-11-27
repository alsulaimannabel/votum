import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Chip, Input, Screen, Txt } from '@/components/ui';
import { t, setLocale } from '@/i18n';
import { useAppStore } from '@/store/app-store';
import { uid } from '@/lib/id';
import { designHabit } from '@/lib/ai';
import { spacing, useColors } from '@/theme';
import { getLocales } from 'expo-localization';

type Step = 'welcome' | 'name' | 'goal' | 'identity' | 'habits' | 'stack' | 'twomin' | 'consent';
const ORDER: Step[] = ['welcome', 'name', 'goal', 'identity', 'habits', 'stack', 'twomin', 'consent'];

interface Draft { name: string; anchor: string; time: string; location: string; twoMin: string }

export default function Onboarding() {
  const router = useRouter();
  const c = useColors();
  const setProfile = useAppStore((s) => s.setProfile);
  const addHabit = useAppStore((s) => s.addHabit);
  const [step, setStep] = useState<Step>('welcome');
  const [locale, setLoc] = useState<'de' | 'en'>(getLocales()[0]?.languageCode === 'en' ? 'en' : 'de');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [identity, setIdentity] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([{ name: '', anchor: '', time: '', location: '', twoMin: '' }]);
  const [busy, setBusy] = useState(false);

  const idx = ORDER.indexOf(step);
  const next = () => setStep(ORDER[Math.min(idx + 1, ORDER.length - 1)]);
  const back = () => setStep(ORDER[Math.max(idx - 1, 0)]);
  const update = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const validDrafts = drafts.filter((d) => d.name.trim());

  const finish = async (aiConsent: boolean) => {
    setBusy(true);
    const identityId = uid();
    setProfile({
      id: uid(), displayName: name.trim() || 'Du', goal: goal.trim(), locale, aiConsent,
      identityStatements: identity.trim() ? [{ id: identityId, text: identity.trim(), createdAt: new Date().toISOString() }] : [],
      createdAt: new Date().toISOString(),
    });
    for (const d of validDrafts) {
      let designed = null;
      if (aiConsent) {
        try {
          designed = await designHabit({ rawHabit: d.name, identity: identity || null, goal, anchor: d.anchor, time: d.time, location: d.location, type: 'build' });
        } catch {
          designed = null;
        }
      }
      addHabit({
        name: designed?.name ?? d.name.trim(), type: 'build', identityId: identity.trim() ? identityId : null,
        cue: designed?.cue ?? (d.anchor ? `${d.anchor}` : d.time), craving: designed?.craving ?? '', response: designed?.response ?? d.name.trim(),
        reward: designed?.reward ?? '', twoMinuteVersion: d.twoMin.trim() || designed?.twoMinuteVersion || '', stackAnchor: d.anchor.trim() || designed?.stackAnchor || null,
        implementationIntention: designed?.implementationIntention ?? (d.time && d.location ? `${d.name} um ${d.time} in ${d.location}` : null),
        scheduleDays: [], reminderTime: /^\d{1,2}:\d{2}$/.test(d.time.trim()) ? d.time.trim().padStart(5, '0') : null, location: d.location.trim() || null,
        difficultyLevel: designed?.difficultyLevel ?? 2,
      });
    }
    setBusy(false);
    router.replace('/(tabs)');
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {ORDER.map((s, i) => <View key={s} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= idx ? c.accent : c.border }} />)}
      </View>

      {step === 'welcome' && (
        <View style={{ gap: spacing.xl, paddingTop: spacing.xxl }}>
          <Txt variant="title">{t('onboarding.welcome')}</Txt>
          <Txt muted>{t('onboarding.intro')}</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Chip label="Deutsch" active={locale === 'de'} onPress={() => { setLoc('de'); setLocale('de'); }} />
            <Chip label="English" active={locale === 'en'} onPress={() => { setLoc('en'); setLocale('en'); }} />
          </View>
          <Button title={t('onboarding.start')} onPress={next} />
        </View>
      )}

      {step === 'name' && (
        <StepBox title={t('onboarding.nameQ')} onNext={next} onBack={back} canNext={name.trim().length > 0}>
          <Input value={name} onChangeText={setName} placeholder="Name" autoFocus />
        </StepBox>
      )}

      {step === 'goal' && (
        <StepBox title={t('onboarding.goalQ')} hint={t('onboarding.goalHint')} onNext={next} onBack={back} canNext={goal.trim().length > 2}>
          <Input value={goal} onChangeText={setGoal} multiline autoFocus />
        </StepBox>
      )}

      {step === 'identity' && (
        <StepBox title={t('onboarding.identityQ')} hint={t('onboarding.identityHint')} onNext={next} onBack={back} canNext={identity.trim().length > 2}>
          <Txt muted>{t('onboarding.identityPrefix')}</Txt>
          <Input value={identity} onChangeText={setIdentity} placeholder={locale === 'de' ? '... jeden Tag etwas liest' : '... reads a bit every day'} autoFocus />
        </StepBox>
      )}

      {step === 'habits' && (
        <StepBox title={t('onboarding.habitsQ')} hint={t('onboarding.habitsHint')} onNext={next} onBack={back} canNext={validDrafts.length > 0}>
          {drafts.map((d, i) => <Input key={i} value={d.name} onChangeText={(v) => update(i, { name: v })} placeholder={t('onboarding.habitPlaceholder')} />)}
          {drafts.length < 3 && <Button title={t('onboarding.addHabit')} variant="ghost" onPress={() => setDrafts([...drafts, { name: '', anchor: '', time: '', location: '', twoMin: '' }])} />}
        </StepBox>
      )}

      {step === 'stack' && (
        <StepBox title={t('onboarding.stackQ')} hint={t('onboarding.stackHint')} onNext={next} onBack={back} canNext>
          {drafts.map((d, i) => d.name.trim() ? (
            <Card key={i} style={{ gap: spacing.md }}>
              <Txt variant="h3">{d.name}</Txt>
              <Input value={d.anchor} onChangeText={(v) => update(i, { anchor: v })} placeholder={t('onboarding.anchorPlaceholder')} />
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1 }}><Input value={d.time} onChangeText={(v) => update(i, { time: v })} placeholder={t('onboarding.timePlaceholder')} keyboardType="numbers-and-punctuation" /></View>
                <View style={{ flex: 1 }}><Input value={d.location} onChangeText={(v) => update(i, { location: v })} placeholder={t('onboarding.locationPlaceholder')} /></View>
              </View>
            </Card>
          ) : null)}
        </StepBox>
      )}

      {step === 'twomin' && (
        <StepBox title={t('onboarding.twoMinQ')} hint={t('onboarding.twoMinHint')} onNext={next} onBack={back} canNext>
          {drafts.map((d, i) => d.name.trim() ? (
            <Input key={i} label={d.name} value={d.twoMin} onChangeText={(v) => update(i, { twoMin: v })} placeholder={t('onboarding.twoMinPlaceholder')} />
          ) : null)}
        </StepBox>
      )}

      {step === 'consent' && (
        <View style={{ gap: spacing.xl }}>
          <Txt variant="h2">{t('onboarding.aiConsentTitle')}</Txt>
          <Txt muted>{t('onboarding.aiConsentText')}</Txt>
          <Button title={t('onboarding.aiConsentYes')} onPress={() => finish(true)} loading={busy} />
          <Button title={t('onboarding.aiConsentNo')} variant="ghost" onPress={() => finish(false)} disabled={busy} />
          <Button title={t('common.back')} variant="ghost" onPress={back} disabled={busy} />
        </View>
      )}
    </Screen>
  );
}

function StepBox({ title, hint, children, onNext, onBack, canNext }: { title: string; hint?: string; children: React.ReactNode; onNext: () => void; onBack: () => void; canNext: boolean }) {
  return (
    <View style={{ gap: spacing.lg }}>
      <Txt variant="h2">{title}</Txt>
      {hint ? <Txt muted>{hint}</Txt> : null}
      {children}
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
        <Button title={t('common.back')} variant="ghost" onPress={onBack} style={{ flex: 1 }} />
        <Button title={t('common.next')} onPress={onNext} disabled={!canNext} style={{ flex: 2 }} />
      </View>
    </View>
  );
}
