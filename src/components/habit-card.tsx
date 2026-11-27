import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Habit } from '@/core/types';
import { radius, spacing, useColors } from '@/theme';
import { Txt } from './ui';
import { t } from '@/i18n';

interface Props {
  habit: Habit;
  done: boolean;
  streak: number;
  mini?: boolean;
  onToggle: () => void;
  onOpen: () => void;
}

export function HabitCard({ habit, done, streak, mini, onToggle, onOpen }: Props) {
  const c = useColors();
  const scale = useSharedValue(1);
  const fill = useSharedValue(done ? 1 : 0);

  useEffect(() => {
    fill.value = withTiming(done ? 1 : 0, { duration: 220 });
  }, [done, fill]);

  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    backgroundColor: fill.value > 0.5 ? c.success : 'transparent',
    borderColor: fill.value > 0.5 ? c.success : c.border,
  }));

  const handleToggle = () => {
    scale.value = withSequence(withSpring(1.25, { damping: 6 }), withSpring(1));
    Haptics.notificationAsync(done ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success).catch(() => {});
    onToggle();
  };

  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={habit.name} style={({ pressed }) => [styles.card, { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.9 : 1 }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Txt variant="h3" style={done ? { textDecorationLine: 'line-through', color: c.textMuted } : undefined}>{habit.name}</Txt>
        <Txt variant="small" muted numberOfLines={2}>
          {mini ? `${t('today.miniVersion')} ${habit.twoMinuteVersion}` : habit.stackAnchor ? `${habit.stackAnchor}: ${habit.twoMinuteVersion || habit.response}` : habit.cue || habit.twoMinuteVersion}
        </Txt>
        {streak > 0 ? <Txt variant="small" style={{ color: c.accent }}>{`${t('today.streak')} ${streak} ${t('today.days')}`}</Txt> : null}
      </View>
      <Pressable
        onPress={handleToggle}
        hitSlop={12}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`${habit.name} ${done ? 'erledigt' : 'offen'}`}
      >
        <Animated.View style={[styles.ring, ring]}>
          {done ? <Txt style={{ color: '#0E0F12', fontWeight: '700', fontSize: 18 }}>✓</Txt> : null}
        </Animated.View>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  ring: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
