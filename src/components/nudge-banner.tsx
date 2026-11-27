import React from 'react';
import { View } from 'react-native';
import { NudgeKind } from '@/core/nudges';
import { radius, spacing, useColors } from '@/theme';
import { Button, Txt } from './ui';

export function NudgeBanner({ kind, title, text, onAction, actionLabel }: { kind: NudgeKind; title?: string; text: string; onAction?: () => void; actionLabel?: string }) {
  const c = useColors();
  const tone = kind === 'celebrate' ? c.success : kind === 'proactive_coach' ? c.info : c.accent;
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: c.surface, borderLeftWidth: 3, borderLeftColor: tone, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm }}>
      {title ? <Txt variant="label" style={{ color: tone }}>{title}</Txt> : null}
      <Txt>{text}</Txt>
      {onAction && actionLabel ? <Button size="sm" title={actionLabel} variant="ghost" onPress={onAction} style={{ alignSelf: 'flex-start', marginTop: spacing.xs }} /> : null}
    </View>
  );
}
