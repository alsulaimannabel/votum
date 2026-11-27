import { Redirect } from 'expo-router';
import { useAppStore } from '@/store/app-store';

export default function Index() {
  const profile = useAppStore((s) => s.profile);
  return <Redirect href={profile ? '/(tabs)' : '/(onboarding)'} />;
}
