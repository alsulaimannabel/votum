import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, TextProps, View, ViewProps, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { font, radius, spacing, useColors } from '@/theme';

/** Platz, damit Inhalte nicht unter der Tab-Leiste verschwinden. */
export const TAB_BAR_INSET = 96;

export function Screen({ children, scroll = true, style }: { children: React.ReactNode; scroll?: boolean; style?: ViewStyle }) {
  const c = useColors();
  const inner = <View style={[styles.inner, style]}>{children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_INSET }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

export function Txt({ variant = 'body', muted, style, ...rest }: TextProps & { variant?: keyof typeof font; muted?: boolean }) {
  const c = useColors();
  return <Text {...rest} style={[font[variant], { color: muted ? c.textMuted : c.text }, style]} />;
}

export function Card({ style, ...rest }: ViewProps) {
  const c = useColors();
  return <View {...rest} style={[{ backgroundColor: c.surface, borderRadius: radius.md, padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, style]} />;
}

export function Button({ title, onPress, variant = 'primary', size = 'md', disabled, loading, style }: { title: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger'; size?: 'md' | 'sm'; disabled?: boolean; loading?: boolean; style?: ViewStyle }) {
  const c = useColors();
  const bg = variant === 'primary' ? c.accent : variant === 'danger' ? c.danger : 'transparent';
  const fg = variant === 'primary' ? '#15130C' : variant === 'danger' ? '#fff' : c.text;
  const small = size === 'sm';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg, borderRadius: radius.pill, paddingVertical: small ? 9 : 14, paddingHorizontal: small ? spacing.lg : spacing.xl,
          alignItems: 'center', minHeight: small ? 40 : 48, justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          borderWidth: variant === 'ghost' ? 1 : 0, borderColor: c.border,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text numberOfLines={1} style={{ color: fg, fontSize: small ? 14 : 16, fontWeight: '600' }}>{title}</Text>}
    </Pressable>
  );
}

export function Input(props: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.xs }}>
      {props.label ? <Txt variant="label" muted>{props.label}</Txt> : null}
      <TextInput
        placeholderTextColor={c.textMuted}
        {...props}
        accessibilityLabel={props.label ?? props.placeholder}
        style={[{ backgroundColor: c.surfaceAlt, color: c.text, borderRadius: radius.sm, paddingHorizontal: spacing.lg, paddingVertical: 14, fontSize: 16, minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, props.multiline && { minHeight: 90, textAlignVertical: 'top' }, props.style]}
      />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: active ? c.accentSoft : c.surfaceAlt, borderWidth: 1, borderColor: active ? c.accent : c.border, minHeight: 36, justifyContent: 'center', maxWidth: 260 }}>
      <Text numberOfLines={1} style={{ color: active ? c.accent : c.textMuted, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

/** Kopfzeile mit Titel links und optionaler Aktion rechts. Bricht auf schmalen Geräten um. */
export function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <Txt variant="title">{title}</Txt>
      {action ? <View style={{ alignSelf: 'flex-start' }}>{action}</View> : null}
    </View>
  );
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}>
        <Txt variant="label" muted style={{ flexShrink: 1 }}>{title}</Txt>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.xl, maxWidth: 720, width: '100%', alignSelf: 'center' },
});
