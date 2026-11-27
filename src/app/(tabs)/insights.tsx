import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Screen, Section, Txt } from '@/components/ui';
import { Heatmap } from '@/components/heatmap';
import { Sparkline } from '@/components/sparkline';
import { useAppStore } from '@/store/app-store';
import { addDays, startOfWeekKey, todayKey } from '@/core/dates';
import { currentStreak, heatmap, longestStreak, onePercentCurve } from '@/core/streaks';
import { identityVotes } from '@/core/identity';
import { generateWeeklyInsight } from '@/lib/ai';
import { t } from '@/i18n';
import { spacing, useColors } from '@/theme';

export default function InsightsScreen() {
  const c = useColors();
  const { profile, habits, logs, weeklyInsights, addWeeklyInsight } = useAppStore();
  const today = todayKey();
  const active = habits.filter((h) => !h.archivedAt);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const cells = useMemo(() => heatmap(active, logs, today, 84), [active, logs, today]);
  const curve = useMemo(() => onePercentCurve(active, logs, today, 30).map((p) => p.value), [active, logs, today]);
  const votes = useMemo(() => identityVotes(profile?.identityStatements ?? [], habits, logs, today), [profile, habits, logs, today]);
  const lastWeekStart = addDays(startOfWeekKey(today), -7);
  const latest = weeklyInsights[0];

  const generate = async () => {
    setBusy(true); setErr(null);
    try {
      const w = await generateWeeklyInsight(lastWeekStart);
      addWeeklyInsight(w);
    } catch {
      setErr(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const enough = logs.length >= 3;

  return (
    <Screen>
      <Txt variant="title">{t('insights.title')}</Txt>

      <Section title={t('insights.heatmap')}>
        <Card><Heatmap cells={cells} /></Card>
      </Section>

      <Section title={t('insights.curve')}>
        <Card style={{ gap: spacing.sm }}>
          <Sparkline values={curve} />
          <Txt variant="small" muted>{`×${curve[curve.length - 1]?.toFixed(2) ?? '1.00'}`}</Txt>
        </Card>
      </Section>

      <Section title={t('insights.streaks')}>
        <Card style={{ gap: spacing.sm }}>
          {active.length === 0 ? <Txt muted>{t('habits.empty')}</Txt> : null}
          {active.map((h) => (
            <View key={h.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt variant="small" style={{ flex: 1 }}>{h.name}</Txt>
              <Txt variant="small" style={{ color: c.accent }}>{`${currentStreak(h, logs, today)} / max ${longestStreak(h, logs, today)}`}</Txt>
            </View>
          ))}
        </Card>
      </Section>

      <Section title={t('insights.identity')}>
        <Card style={{ gap: spacing.sm }}>
          {votes.map((v) => (
            <View key={v.identity.id} style={{ gap: 4 }}>
              <Txt variant="small">{v.identity.text}</Txt>
              <View style={{ height: 6, backgroundColor: c.surfaceAlt, borderRadius: 3 }}>
                <View style={{ height: 6, width: `${Math.min(100, (v.votesTotal / 100) * 100)}%`, backgroundColor: c.accent, borderRadius: 3 }} />
              </View>
              <Txt variant="small" muted>{`${t('insights.votes')}: ${v.votesTotal} / 100`}</Txt>
            </View>
          ))}
        </Card>
      </Section>

      <Section title={t('insights.weekly')} right={<Button size="sm" title={t('insights.generate')} variant="ghost" onPress={generate} loading={busy} disabled={!enough} />}>
        {!enough ? <Txt variant="small" muted>{t('insights.noData')}</Txt> : null}
        {err ? <Txt variant="small" style={{ color: c.danger }}>{err}</Txt> : null}
        {latest ? (
          <Card style={{ gap: spacing.md }}>
            <Txt variant="small" muted>{latest.weekStart}</Txt>
            <Txt>{latest.summary}</Txt>
            {latest.patterns.length ? <View><Txt variant="label" muted>{t('insights.patterns')}</Txt>{latest.patterns.map((p, i) => <Txt key={i} variant="small">{`• ${p}`}</Txt>)}</View> : null}
            {latest.wins.length ? <View><Txt variant="label" muted>{t('insights.wins')}</Txt>{latest.wins.map((p, i) => <Txt key={i} variant="small">{`• ${p}`}</Txt>)}</View> : null}
            <View><Txt variant="label" muted>{t('insights.lever')}</Txt><Txt style={{ color: c.accent }}>{latest.lever}</Txt></View>
          </Card>
        ) : null}
      </Section>
    </Screen>
  );
}
