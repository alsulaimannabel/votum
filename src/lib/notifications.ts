import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Habit } from '@/core/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

/** Plant tägliche Erinnerungen für alle aktiven Gewohnheiten mit Uhrzeit neu. Idempotent. */
export async function rescheduleAll(habits: Habit[], locale: 'de' | 'en'): Promise<void> {
  if (Platform.OS === 'web') return;
  const ok = await ensurePermission();
  if (!ok) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('habits', { name: 'Gewohnheiten', importance: Notifications.AndroidImportance.DEFAULT });
  }
  for (const h of habits) {
    if (h.archivedAt || h.paused || !h.reminderTime) continue;
    const [hour, minute] = h.reminderTime.split(':').map(Number);
    if (Number.isNaN(hour) || Number.isNaN(minute)) continue;
    const body = h.stackAnchor
      ? locale === 'de' ? `Nach "${h.stackAnchor}": ${h.twoMinuteVersion || h.name}` : `After "${h.stackAnchor}": ${h.twoMinuteVersion || h.name}`
      : h.twoMinuteVersion || h.name;
    await Notifications.scheduleNotificationAsync({
      content: { title: h.name, body, data: { habitId: h.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'habits' } as Notifications.DailyTriggerInput,
    });
  }
}
