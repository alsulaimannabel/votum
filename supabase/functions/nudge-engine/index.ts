import { corsHeaders, json } from '../_shared/cors.ts';
import { checkAndCountUsage, requireAiConsent, requireUser } from '../_shared/auth.ts';
import { callClaude, cleanDashes, MODEL_SMALL } from '../_shared/claude.ts';
import { NUDGE_SYSTEM } from '../_shared/prompts.ts';

/** Die Regel (ob und welcher Nudge) wird im Client entschieden. Hier wird nur der Text formuliert, mit kleinem Modell. */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const ctx = await requireUser(req);
    await requireAiConsent(ctx);
    await checkAndCountUsage(ctx, 'nudge-engine', 20, 100);
    const body = await req.json();
    const user = `locale: ${body.locale ?? 'de'}\nArt: ${body.kind}\nGewohnheit: ${body.habit?.name}\n2-Minuten-Version: ${body.habit?.twoMinuteVersion}\nSerie: ${body.streak ?? 0}`;
    const r = await callClaude({ model: MODEL_SMALL, system: NUDGE_SYSTEM, messages: [{ role: 'user', content: user }], maxTokens: 120 });
    return json({ text: cleanDashes(r.text).slice(0, 220) });
  } catch (e) {
    if (e instanceof Response) return new Response(e.body, { status: e.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    console.error(e);
    return json({ error: 'internal' }, 500);
  }
});
