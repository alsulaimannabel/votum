/**
 * Dünner Client für die Anthropic Messages API mit Prompt Caching und Tool Use.
 * Modelle über Env steuerbar: großes Modell für Coaching und Analyse, kleines für Nudges.
 */
export const MODEL_LARGE = Deno.env.get('CLAUDE_MODEL_LARGE') ?? 'claude-sonnet-5';
export const MODEL_SMALL = Deno.env.get('CLAUDE_MODEL_SMALL') ?? 'claude-haiku-4-5-20251001';

export interface Msg { role: 'user' | 'assistant'; content: string | unknown[] }
export interface Tool { name: string; description: string; input_schema: Record<string, unknown> }

export interface ClaudeResult {
  text: string;
  toolUse: { name: string; input: Record<string, unknown> }[];
  usage: { input_tokens: number; output_tokens: number };
}

export async function callClaude(opts: { model: string; system: string; messages: Msg[]; tools?: Tool[]; maxTokens?: number; forceTool?: string }): Promise<ClaudeResult> {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY fehlt');
  const body: Record<string, unknown> = {
    model: opts.model,
    max_tokens: opts.maxTokens ?? 800,
    system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
    messages: opts.messages,
  };
  if (opts.tools?.length) {
    body.tools = opts.tools;
    if (opts.forceTool) body.tool_choice = { type: 'tool', name: opts.forceTool };
  }
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Claude ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const text = (data.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim();
  const toolUse = (data.content ?? []).filter((b: { type: string }) => b.type === 'tool_use').map((b: { name: string; input: Record<string, unknown> }) => ({ name: b.name, input: b.input }));
  return { text, toolUse, usage: data.usage ?? { input_tokens: 0, output_tokens: 0 } };
}

/** Entfernt Gedankenstriche aus KI-Ausgaben (Stilregel). */
export function cleanDashes(s: string): string {
  return s.replace(/\s*[–—]\s*/g, ', ').replace(/,\s*,/g, ',');
}
