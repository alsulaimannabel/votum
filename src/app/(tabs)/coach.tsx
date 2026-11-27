import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Button, Card, Input, Txt } from '@/components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '@/store/app-store';
import { applyProposal, askCoach } from '@/lib/ai';
import { t } from '@/i18n';
import { radius, spacing, useColors } from '@/theme';

export default function CoachScreen() {
  const c = useColors();
  const { profile, coachMessages, pushCoachMessage, setProposalAccepted, canUseCoach, countCoachUse, setCoachMemory } = useAppStore();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    if (!profile?.aiConsent) { setError(t('coach.disabled')); return; }
    if (!canUseCoach()) { setError(t('coach.limit')); return; }
    setError(null);
    setInput('');
    pushCoachMessage({ role: 'user', content: text });
    setBusy(true);
    try {
      const reply = await askCoach(text);
      countCoachUse();
      pushCoachMessage({ role: 'assistant', content: reply.content, proposal: reply.proposal });
      if (reply.memoryUpdate) setCoachMemory(reply.memoryUpdate);
    } catch {
      setError(t('coach.offline'));
    } finally {
      setBusy(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={88}>
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm }}>
          <Txt variant="title">{t('coach.title')}</Txt>
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {coachMessages.length === 0 ? <Txt muted>{profile?.aiConsent ? t('coach.empty') : t('coach.disabled')}</Txt> : null}
          {coachMessages.map((m) => (
            <View key={m.id} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%', gap: spacing.sm }}>
              <View style={{ backgroundColor: m.role === 'user' ? c.accentSoft : c.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: m.role === 'user' ? c.accent : c.border }}>
                <Txt>{m.content}</Txt>
              </View>
              {m.proposal ? (
                <Card style={{ gap: spacing.sm }}>
                  <Txt variant="label" muted>{t('coach.proposal')}</Txt>
                  <Txt variant="small">{m.proposal.summary}</Txt>
                  {m.proposal.accepted === undefined ? (
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                      <Button size="sm" title={t('common.accept')} onPress={() => { applyProposal(m.proposal!); setProposalAccepted(m.id, true); }} style={{ flex: 1 }} />
                      <Button size="sm" title={t('common.decline')} variant="ghost" onPress={() => setProposalAccepted(m.id, false)} style={{ flex: 1 }} />
                    </View>
                  ) : <Txt variant="small" muted>{m.proposal.accepted ? '✓' : '✕'}</Txt>}
                </Card>
              ) : null}
            </View>
          ))}
          {busy ? <Txt variant="small" muted>...</Txt> : null}
          {error ? <Txt variant="small" style={{ color: c.danger }}>{error}</Txt> : null}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, alignItems: 'center', borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>
          <View style={{ flex: 1 }}>
            <Input value={input} onChangeText={setInput} placeholder={t('coach.placeholder')} multiline style={{ minHeight: 48, maxHeight: 110 }} onSubmitEditing={send} />
          </View>
          <Button title="↑" onPress={send} loading={busy} disabled={!input.trim()} style={{ paddingHorizontal: 20, minWidth: 56 }} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
