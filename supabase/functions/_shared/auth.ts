import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2';

export interface Ctx { userId: string; sb: SupabaseClient; admin: SupabaseClient }

/** Prüft das JWT des Aufrufers und liefert einen Client im Nutzerkontext plus einen Service-Client. */
export async function requireUser(req: Request): Promise<Ctx> {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const sb = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new Response('Unauthorized', { status: 401 });
  const admin = createClient(url, service);
  return { userId: data.user.id, sb, admin };
}

/** Serverseitiges Rate Limit je Nutzer, Funktion und Tag. Premium bekommt das höhere Limit. */
export async function checkAndCountUsage(ctx: Ctx, fn: string, freeLimit: number, premiumLimit: number): Promise<void> {
  const { data: ent } = await ctx.admin.from('entitlements').select('premium').eq('user_id', ctx.userId).maybeSingle();
  const limit = ent?.premium ? premiumLimit : freeLimit;
  const day = new Date().toISOString().slice(0, 10);
  const { data: row } = await ctx.admin.from('ai_usage').select('count').eq('user_id', ctx.userId).eq('day', day).eq('fn', fn).maybeSingle();
  const count = row?.count ?? 0;
  if (count >= limit) throw new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429, headers: { 'Content-Type': 'application/json' } });
  await ctx.admin.from('ai_usage').upsert({ user_id: ctx.userId, day, fn, count: count + 1 }, { onConflict: 'user_id,day,fn' });
}

export async function requireAiConsent(ctx: Ctx): Promise<void> {
  const { data } = await ctx.sb.from('profiles').select('ai_consent').eq('user_id', ctx.userId).maybeSingle();
  if (!data?.ai_consent) throw new Response(JSON.stringify({ error: 'ai_consent_missing' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
}
