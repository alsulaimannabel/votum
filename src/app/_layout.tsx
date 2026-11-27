import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme, View, ActivityIndicator } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAppStore } from '@/store/app-store';
import { setLocale } from '@/i18n';
import { restoreSession } from '@/lib/auth';
import { flushSyncQueue } from '@/lib/sync';
import { rescheduleAll } from '@/lib/notifications';
import { palette } from '@/theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = scheme === 'light' ? palette.light : palette.dark;
  const router = useRouter();
  const segments = useSegments();
  const profile = useAppStore((s) => s.profile);
  const habits = useAppStore((s) => s.habits);
  const [hydrated, setHydrated] = useState(useAppStore.persist.hasHydrated());

  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    if (useAppStore.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (profile) setLocale(profile.locale);
    restoreSession().then(() => flushSyncQueue()).catch(() => {});
  }, [hydrated, profile]);

  useEffect(() => {
    if (!hydrated || !profile) return;
    rescheduleAll(habits, profile.locale).catch(() => {});
  }, [hydrated, habits, profile]);

  useEffect(() => {
    if (!hydrated) return;
    const inOnboarding = segments[0] === '(onboarding)';
    if (!profile && !inOnboarding) router.replace('/(onboarding)');
    if (profile && inOnboarding) router.replace('/(tabs)');
  }, [hydrated, profile, segments, router]);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="habit/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="habit/[id]" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
