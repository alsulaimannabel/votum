import React, { useState } from 'react';
import { Alert, Pressable, Share, Switch, View } from 'react-native';
import { Button, Card, Chip, Input, Screen, Section, Txt } from '@/components/ui';
import { useAppStore } from '@/store/app-store';
import { t, setLocale } from '@/i18n';
import { spacing, useColors } from '@/theme';
import { hasBackend } from '@/lib/env';
import { deleteAccount, exportData, redeemAccessCode, sendOtp, signOut, verifyOtp } from '@/lib/auth';

export default function ProfileScreen() {
  const c = useColors();
  const { profile, updateProfile, addIdentity, removeIdentity, coachMemory, setCoachMemory, userEmail, entitlements, resetAll } = useAppStore();
  const [newIdentity, setNewIdentity] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [access, setAccess] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!profile) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg(e instanceof Error ? e.message : t('common.error')); } finally { setBusy(false); }
  };

  const confirmDelete = () =>
    Alert.alert(t('profile.deleteAll'), t('profile.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => run(async () => { await deleteAccount(); resetAll(); }) },
    ]);

  return (
    <Screen>
      <Txt variant="title">{t('profile.title')}</Txt>

      <Section title={t('profile.goal')}>
        <Input value={profile.goal} onChangeText={(v) => updateProfile({ goal: v })} multiline />
      </Section>

      <Section title={t('profile.identity')}>
        <Card style={{ gap: spacing.sm }}>
          {profile.identityStatements.map((s) => (
            <View key={s.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
              <Txt style={{ flex: 1 }}>{s.text}</Txt>
              <Pressable onPress={() => removeIdentity(s.id)} hitSlop={10} accessibilityLabel={t('common.delete')}><Txt style={{ color: c.textMuted }}>✕</Txt></Pressable>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}><Input value={newIdentity} onChangeText={setNewIdentity} placeholder={t('onboarding.identityPrefix')} /></View>
            <Button title="+" onPress={() => { if (newIdentity.trim()) { addIdentity(newIdentity.trim()); setNewIdentity(''); } }} />
          </View>
        </Card>
      </Section>

      <Section title={t('profile.memory')}>
        <Txt variant="small" muted>{t('profile.memoryHint')}</Txt>
        <Input value={coachMemory.summary} onChangeText={(v) => setCoachMemory({ summary: v })} multiline placeholder="..." />
        <Input value={coachMemory.facts.join('\n')} onChangeText={(v) => setCoachMemory({ facts: v.split('\n').filter(Boolean) })} multiline label="Fakten" />
        <Input value={coachMemory.obstacles.join('\n')} onChangeText={(v) => setCoachMemory({ obstacles: v.split('\n').filter(Boolean) })} multiline label="Hindernisse" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt>{t('profile.aiConsent')}</Txt>
          <Switch
            value={profile.aiConsent}
            onValueChange={(v) => updateProfile({ aiConsent: v })}
            trackColor={{ false: c.border, true: c.accent }}
            thumbColor={c.surface}
            ios_backgroundColor={c.border}
          />
        </View>
      </Section>

      <Section title={t('profile.language')}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Chip label="Deutsch" active={profile.locale === 'de'} onPress={() => { updateProfile({ locale: 'de' }); setLocale('de'); }} />
          <Chip label="English" active={profile.locale === 'en'} onPress={() => { updateProfile({ locale: 'en' }); setLocale('en'); }} />
        </View>
      </Section>

      <Section title={t('profile.account')}>
        <Card style={{ gap: spacing.md }}>
          <Txt variant="small" muted>{entitlements.premium ? t('profile.premium') : t('profile.free')}</Txt>
          {!hasBackend ? <Txt variant="small" muted>{t('profile.local')}</Txt> : userEmail ? (
            <>
              <Txt>{t('profile.signedInAs', { email: userEmail })}</Txt>
              <Button title={t('profile.signOut')} variant="ghost" onPress={() => run(signOut)} loading={busy} />
              {!entitlements.premium ? (
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <View style={{ flex: 1 }}><Input value={access} onChangeText={setAccess} placeholder={t('profile.accessCode')} autoCapitalize="characters" /></View>
                  <Button title={t('profile.redeem')} onPress={() => run(async () => { const ok = await redeemAccessCode(access); setMsg(ok ? '✓' : '✕'); })} loading={busy} />
                </View>
              ) : null}
            </>
          ) : (
            <>
              <Input value={email} onChangeText={setEmail} placeholder={t('profile.email')} autoCapitalize="none" keyboardType="email-address" />
              {!otpSent ? (
                <Button title={t('profile.sendCode')} onPress={() => run(async () => { await sendOtp(email.trim()); setOtpSent(true); })} loading={busy} disabled={!email.includes('@')} />
              ) : (
                <>
                  <Input value={code} onChangeText={setCode} placeholder={t('profile.code')} keyboardType="number-pad" />
                  <Button title={t('profile.verify')} onPress={() => run(() => verifyOtp(email.trim(), code.trim()))} loading={busy} />
                </>
              )}
            </>
          )}
          {msg ? <Txt variant="small" style={{ color: c.textMuted }}>{msg}</Txt> : null}
        </Card>
        <Button title={t('profile.export')} variant="ghost" onPress={() => run(async () => { Share.share({ message: await exportData() }); })} />
        <Button title={t('profile.deleteAll')} variant="danger" onPress={confirmDelete} />
      </Section>
    </Screen>
  );
}
