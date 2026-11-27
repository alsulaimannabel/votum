import { corsHeaders, json } from '../_shared/cors.ts';
import { checkAndCountUsage, requireAiConsent, requireUser } from '../_shared/auth.ts';
import { callClaude, cleanDashes, MODEL_LARGE } from '../_shared/claude.ts';
import { DAILY_COACH_SYSTEM } from '../_shared/prompts.ts';
import { CRISIS_REPLY, detectCrisis } from '../_shared/safety.ts';

const TOOLS = [
  {
    name: 'propose_change',
    description: 'Schlägt eine Änderung an den Gewohnheiten vor. Der Nutzer bestätigt sie in der App.',
    input_schema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['create_habit', 'update_habit', 'pause_habit', 'set_reminder'] },
        habitId: { type: 'string' },
        patch: { type: 'object', description: 'Teilfelder einer Gewohnheit (name, twoMinuteVersion, stackAnchor, reminderTime, difficultyLevel, cue, ...)' },
        habit: { type: 'object', description: 'Für create_habit: vollständige Felder' },
        reminderTime: { type: 'string' },
        summary: { type: 'string', description: 'Ein Satz, was sich ändert' },
      },
      required: ['kind', 'summary'],
    },
  },
  {
    name: 'update_memory',
    description: 'Ergänzt das Gedächtnis über den Nutzer. Nur dauerhafte, unsensible Fakten.',
    input_schema: {
      type: 'object',
      properties: { summary: { type: 'string' }, facts: { type: 'array', items: { type: 'string' } }, obstacles: { type: 'array', items: { type: 'string' } } },
    },
  },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const ctx = await requireUser(req);
    await requireAiConsent(ctx);
    const body = await req.json();
    const locale: 'de' | 'en' = body.context?.locale === 'en' ? 'en' : 'de';
    const message: string = String(body.message ?? '').slice(0, 2000);

    if (detectCrisis(message)) {
      return json({ content: CRISIS_REPLY[locale], proposal: null, crisis: true });
    }

    await checkAndCountUsage(ctx, 'daily-coach', 10, 200);

    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
    const context = JSON.stringify(body.context ?? {}, null, 0).slice(0, 12000);
    const messages = [
      ...history.map((m: { role: 'user' | 'assistant'; content: string }) => ({ role: m.role, content: String(m.content).slice(0, 1500) })),
      { role: 'user' as const, content: `KONTEXT (JSON): ${context}\n\nNACHRICHT: ${message}` },
    ];
    // Erste Nachricht muss vom Nutzer kommen
    while (messages.length && messages[0].role !== 'user') messages.shift();

    const r = await callClaude({ model: MODEL_LARGE, system: DAILY_COACH_SYSTEM, messages, tools: TOOLS, maxTokens: 600 });

    const proposalCall = r.toolUse.find((t) => t.name === 'propose_change');
    const memoryCall = r.toolUse.find((t) => t.name === 'update_memory');
    const content = cleanDashes(r.text || (proposalCall ? String(proposalCall.input.summary ?? '') : ''));

    // Gesprächsverlauf serverseitig nur als Kurzprotokoll speichern (für spätere Zusammenfassung)
    await ctx.admin.from('coach_conversations').insert([
      { user_id: ctx.userId, role: 'user', content: message },
      { user_id: ctx.userId, role: 'assistant', content },
    ]);

    if (memoryCall) {
      const { data: cur } = await ctx.admin.from('coach_memory').select('*').eq('user_id', ctx.userId).maybeSingle();
      const facts = Array.from(new Set([...(cur?.facts ?? []), ...((memoryCall.input.facts as string[]) ?? [])])).slice(-30);
      const obstacles = Array.from(new Set([...(cur?.obstacles ?? []), ...((memoryCall.input.obstacles as string[]) ?? [])])).slice(-30);
      const summary = (memoryCall.input.summary as string) ?? cur?.summary ?? '';
      await ctx.admin.from('coach_memory').upsert({ user_id: ctx.userId, summary, facts, obstacles, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    }

    return json({
      content,
      proposal: proposalCall ? { ...proposalCall.input, summary: cleanDashes(String(proposalCall.input.summary ?? '')) } : null,
      memoryUpdate: memoryCall ? memoryCall.input : null,
      crisis: false,
    });
  } catch (e) {
    if (e instanceof Response) return new Response(e.body, { status: e.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    console.error(e);
    return json({ error: 'internal' }, 500);
  }
});
