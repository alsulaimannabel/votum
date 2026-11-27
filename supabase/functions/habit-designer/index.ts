import { corsHeaders, json } from '../_shared/cors.ts';
import { checkAndCountUsage, requireAiConsent, requireUser } from '../_shared/auth.ts';
import { callClaude, cleanDashes, MODEL_LARGE } from '../_shared/claude.ts';
import { HABIT_DESIGNER_SYSTEM } from '../_shared/prompts.ts';

const TOOL = {
  name: 'design_habit',
  description: 'Gibt die nach den vier Gesetzen gestaltete Gewohnheit strukturiert zurück.',
  input_schema: {
    type: 'object',
    properties: {
      name: { type: 'string' }, cue: { type: 'string' }, craving: { type: 'string' }, response: { type: 'string' }, reward: { type: 'string' },
      twoMinuteVersion: { type: 'string' }, stackAnchor: { type: ['string', 'null'] }, implementationIntention: { type: ['string', 'null'] },
      difficultyLevel: { type: 'integer', minimum: 1, maximum: 5 }, environmentTips: { type: 'array', items: { type: 'string' }, maxItems: 3 },
    },
    required: ['name', 'cue', 'craving', 'response', 'reward', 'twoMinuteVersion', 'stackAnchor', 'implementationIntention', 'difficultyLevel', 'environmentTips'],
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const ctx = await requireUser(req);
    await requireAiConsent(ctx);
    await checkAndCountUsage(ctx, 'habit-designer', 10, 60);
    const body = await req.json();
    const user = `locale: ${body.locale ?? 'de'}\nZiel: ${body.goal ?? ''}\nIdentität: ${body.identity ?? ''}\nType: ${body.type ?? 'build'}\nIdee: ${body.rawHabit}\nAnker: ${body.anchor ?? ''}\nZeit: ${body.time ?? ''}\nOrt: ${body.location ?? ''}`;
    const r = await callClaude({ model: MODEL_LARGE, system: HABIT_DESIGNER_SYSTEM, messages: [{ role: 'user', content: user }], tools: [TOOL], forceTool: 'design_habit', maxTokens: 700 });
    const out = r.toolUse[0]?.input;
    if (!out) return json({ error: 'no_structured_output' }, 502);
    for (const k of Object.keys(out)) if (typeof out[k] === 'string') out[k] = cleanDashes(out[k] as string);
    if (Array.isArray(out.environmentTips)) out.environmentTips = (out.environmentTips as string[]).map(cleanDashes);
    return json(out);
  } catch (e) {
    if (e instanceof Response) return new Response(e.body, { status: e.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    console.error(e);
    return json({ error: 'internal' }, 500);
  }
});
