import { getSupabase } from './supabase';
import { useAppStore } from '@/store/app-store';
import { initialSync } from './sync';

export async function sendOtp(email: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error('no-backend');
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyOtp(email: string, token: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error('no-backend');
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
  const user = data.user;
  if (user) {
    useAppStore.getState().setUser(user.id, user.email ?? email);
    await initialSync(user.id);
    await loadEntitlements();
  }
}

export async function signOut(): Promise<void> {
  const sb = getSupabase();
  await sb?.auth.signOut();
  useAppStore.getState().setUser(null, null);
}

export async function restoreSession(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  const user = data.session?.user;
  if (user) {
    useAppStore.getState().setUser(user.id, user.email ?? null);
    await loadEntitlements();
  }
}

export async function loadEntitlements(): Promise<void> {
  const sb = getSupabase();
  const { userId, setEntitlements } = useAppStore.getState();
  if (!sb || !userId) return;
  const { data } = await sb.from('entitlements').select('premium, access_code').eq('user_id', userId).maybeSingle();
  if (data) setEntitlements({ premium: Boolean(data.premium), accessCode: data.access_code ?? null });
}

export async function redeemAccessCode(code: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { data, error } = await sb.rpc('redeem_access_code', { p_code: code.trim().toUpperCase() });
  if (error) throw error;
  if (data === true) {
    useAppStore.getState().setEntitlements({ premium: true, accessCode: code.trim().toUpperCase() });
    return true;
  }
  return false;
}

export async function deleteAccount(): Promise<void> {
  const sb = getSupabase();
  const { userId } = useAppStore.getState();
  if (sb && userId) {
    const { error } = await sb.functions.invoke('delete-account', { body: {} });
    if (error) throw error;
    await sb.auth.signOut();
  }
  useAppStore.getState().resetAll();
}

export async function exportData(): Promise<string> {
  const s = useAppStore.getState();
  return JSON.stringify({ exportedAt: new Date().toISOString(), profile: s.profile, habits: s.habits, logs: s.logs, coachMemory: s.coachMemory, weeklyInsights: s.weeklyInsights, scorecard: s.scorecard }, null, 2);
}
