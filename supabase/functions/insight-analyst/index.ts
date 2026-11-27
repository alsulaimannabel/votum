import { corsHeaders, json } from '../_shared/cors.ts';
import { checkAndCountUsage, requireAiConsent, requireUser } from '../_shared/auth.ts';
import { callClaude, cleanDashes, MODEL_LARGE } from '../_shared/claude.ts';
import { INSIGHT_SYSTEM } from '../_shared/prompts.ts';

const TOOL = {
  name: 'weekly_review',
  description: 'Strukturiertes Wochenreview.',
  input_schema: {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      patterns: { type: 'array', items: { type: 'string' }, maxItems: 3 },
      wins: { type: 'array', items: { type: 'string' }, maxItems: 3 },
      lever: { type: 'string' },
    },
    required: ['summary', 'patterns', 'wins', 'lever'],
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const ctx = await requireUser(req);
    await requireAiConsent(ctx);
    await checkAndCountUsage(ctx, 'insight-analyst', 2, 10);
    const body = await req.json();
    const user = `weekStart: ${body.weekStart}\nKONTEXT (JSON): ${JSON.stringify(body.context ?? {}).slice(0, 16000)}`;
    const r = await callClaude({ model: MODEL_LARGE, system: INSIGHT_SYSTEM, messages: [{ role: 'user', content: user }], tools: [TOOL], forceTool: 'weekly_review', maxTokens: 700 });
    const out = r.toolUse[0]?.input;
    if (!out) return json({ error: 'no_structured_output' }, 502);
    return json({
      summary: cleanDashes(String(out.summary ?? '')),
      patterns: ((out.patterns as string[]) ?? []).map(cleanDashes),
      wins: ((out.wins as string[]) ?? []).map(cleanDashes),
      lever: cleanDashes(String(out.lever ?? '')),
    });
  } catch (e) {
    if (e instanceof Response) return new Response(e.body, { status: e.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    console.error(e);
    return json({ error: 'internal' }, 500);
  }
});
