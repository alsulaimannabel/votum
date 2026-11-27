import React from 'react';
import { View } from 'react-native';
import { useColors } from '@/theme';

/** Einfache Balken-Sparkline ohne SVG-Abhängigkeit. */
export function Sparkline({ values, height = 72 }: { values: number[]; height?: number }) {
  const c = useColors();
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return (
    <View accessibilityLabel="Verlaufskurve" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height }}>
      {values.map((v, i) => (
        <View key={i} style={{ flex: 1, height: Math.max(3, ((v - min) / span) * height), backgroundColor: i === values.length - 1 ? c.accent : c.accentSoft, borderRadius: 2 }} />
      ))}
    </View>
  );
}
