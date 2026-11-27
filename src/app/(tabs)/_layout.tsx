import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, Text } from 'react-native';
import { t } from '@/i18n';
import { useColors } from '@/theme';

const icons: Record<string, string> = { index: '●', habits: '≡', coach: '◌', insights: '▲', profile: '◉' };

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingTop: 6,
          // Auf breiten Bildschirmen mittig und auf Lesebreite begrenzt
          ...(Platform.OS === 'web' ? { maxWidth: 720, width: '100%', alignSelf: 'center', borderTopLeftRadius: 16, borderTopRightRadius: 16 } : null),
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        tabBarIconStyle: { marginBottom: -2 },
        tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 17 }}>{icons[route.name] ?? '•'}</Text>,
      })}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="habits" options={{ title: t('tabs.habits') }} />
      <Tabs.Screen name="coach" options={{ title: t('tabs.coach') }} />
      <Tabs.Screen name="insights" options={{ title: t('tabs.insights') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
