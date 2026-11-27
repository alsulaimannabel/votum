import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';

/** DSGVO: löscht den Nutzer in auth.users, alle Tabellen hängen per ON DELETE CASCADE daran. */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const ctx = await requireUser(req);
    const { error } = await ctx.admin.auth.admin.deleteUser(ctx.userId);
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Response) return new Response(e.body, { status: e.status, headers: corsHeaders });
    console.error(e);
    return json({ error: 'internal' }, 500);
  }
});
