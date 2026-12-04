// Model step: a language model (Gemini in production; Claude or a local model are also wired) reads the
// already redacted lease and maps clauses to our rule library. It only proposes; quotes are checked in code afterwards.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

export interface RuleForModel { id: string; jurisdiction: string; title: string; rule: string; citation: string }

export const MODEL = 'claude-opus-5-5';

export function findingSchema(ruleIds: [string, ...string[]]) {
  return z.object({
    jurisdiction: z.enum(['england', 'nyc', 'other']),
    findings: z.array(z.object({
      rule_id: z.enum(ruleIds),
      quote: z.string().describe('Exact words copied from the lease, one sentence or clause, no paraphrase'),
      severity: z.enum(['illegal', 'risky', 'check']),
      explanation: z.string().describe('One or two plain-English sentences for a student tenant'),
      amount: z.number().nullable().describe('Money at stake stated in the clause, else null'),
    })),
  });
}
export type Extraction = z.infer<ReturnType<typeof findingSchema>>;

function systemPrompt(rules: RuleForModel[]) {
  const lines = rules.map(r => `- ${r.id} [${r.jurisdiction}] ${r.title}: ${r.rule} (${r.citation})`).join('\n');
  return `You review residential tenancy agreements for students renting in England or New York City.
Personal details in the lease were replaced by tokens such as [NAME] before you see it; ignore them.

Only report a finding when a clause in the lease matches one of these rules:
${lines}

For each finding:
- quote: copy the exact words from the lease (one sentence or clause). Never paraphrase, fix typos or join text from different places; findings whose quote is not in the lease are discarded.
- severity: "illegal" when the clause breaks the rule as written, "risky" when it depends on facts not in the lease, "check" when the tenant should ask about it.
- explanation: plain language for a student, no legal advice beyond what the rule says.
Report each problem once. If nothing matches, return an empty list.`;
}

export async function extract(leaseText: string, rules: RuleForModel[], lang: 'en' | 'zh' = 'en', client = new Anthropic()): Promise<{ data: Extraction; usage: unknown; refused: boolean }> {
  const ids = rules.map(r => r.id) as [string, ...string[]];
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(findingSchema(ids)) },
    system: [{ type: 'text', text: systemPrompt(rules), cache_control: { type: 'ephemeral', ttl: '1h' } }],
    messages: [{ role: 'user', content: `Write every explanation in ${lang === 'zh' ? 'Simplified Chinese' : 'English'}; quotes stay in the lease's own words.\n\nLease text (pages separated by form feeds):\n\n${leaseText}` }],
  });
  if (res.stop_reason === 'refusal' || !res.parsed_output) {
    return { data: { jurisdiction: 'other', findings: [] }, usage: res.usage, refused: true };
  }
  return { data: res.parsed_output, usage: res.usage, refused: false };
}

// Local open model (Gemma 4 31B on the owner's Mac via mlx-lm, OpenAI-compatible API). Same prompt and schema;
// the JSON is validated here and findings with an unknown rule id are dropped. LLM_URL selects this path.
export const LOCAL_MODEL = process.env.LLM_MODEL ?? 'gemma-4-31B-it-qat-4bit';
export async function extractLocal(leaseText: string, rules: RuleForModel[], lang: 'en' | 'zh' = 'en'): Promise<{ data: Extraction; usage: unknown; refused: boolean }> {
  const shape = '{"jurisdiction": "england" | "nyc" | "other", "findings": [{"rule_id": string, "quote": string, "severity": "illegal" | "risky" | "check", "explanation": string, "amount": number | null}]}';
  const res = await fetch(process.env.LLM_URL!.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(process.env.LLM_TOKEN ? { authorization: `Bearer ${process.env.LLM_TOKEN}` } : {}) },
    signal: AbortSignal.timeout(Number(process.env.LLM_TIMEOUT_MS ?? 240_000)),
    body: JSON.stringify({
      model: process.env.LLM_MODEL_PATH ?? LOCAL_MODEL, temperature: 0, max_tokens: 6000,
      messages: [
        { role: 'system', content: systemPrompt(rules) + `\n\nAnswer with one JSON object only, no prose and no code fence, in this shape:\n${shape}\nrule_id must be one of the ids listed above.` },
        { role: 'user', content: `Write every explanation in ${lang === 'zh' ? 'Simplified Chinese' : 'English'}; quotes stay in the lease's own words.\n\nLease text (pages separated by form feeds):\n\n${leaseText}` },
      ],
    }),
  });
  if (!res.ok) throw new Error(`local model ${res.status}`);
  const body = await res.json() as { choices: { message: { content: string } }[]; usage?: unknown };
  return parseLoose(body.choices[0]?.message?.content ?? '', rules, body.usage);
}

function parseLoose(raw: string, rules: RuleForModel[], usage: unknown): { data: Extraction; usage: unknown; refused: boolean } {
  const ids = new Set(rules.map(r => r.id));
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
  const loose = z.object({ jurisdiction: z.string(), findings: z.array(z.object({ rule_id: z.string(), quote: z.string(), severity: z.string(), explanation: z.string(), amount: z.number().nullable().optional() })) });
  const p = loose.safeParse((() => { try { return JSON.parse(json); } catch { return null; } })());
  if (!p.success) throw new Error('model returned invalid JSON');
  const jur = (['england', 'nyc'].includes(p.data.jurisdiction) ? p.data.jurisdiction : 'other') as Extraction['jurisdiction'];
  const findings = p.data.findings
    .filter(f => ids.has(f.rule_id))
    .map(f => ({ ...f, severity: (['illegal', 'risky', 'check'].includes(f.severity) ? f.severity : 'check') as 'illegal' | 'risky' | 'check', amount: f.amount ?? null })) as Extraction['findings'];
  return { data: { jurisdiction: jur, findings }, usage, refused: false };
}

// Gemini (free tier, Google AI Studio). JSON mode with a response schema; models are tried in order when one is busy.
export const GEMINI_MODELS = (process.env.GEMINI_MODELS ?? 'gemini-3.5-flash,gemini-3.8-flash,gemini-3.7-flash,gemini-3.6-flash,gemini-flash-latest,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest').split(',');
export let lastModel = '';
// Free-tier daily quota is per model; a model that hit it is skipped until its retry time.
const exhausted = new Map<string, number>();
export async function extractGemini(leaseText: string, rules: RuleForModel[], lang: 'en' | 'zh' = 'en'): Promise<{ data: Extraction; usage: unknown; refused: boolean }> {
  const ids = rules.map(r => r.id);
  const schema = { type: 'object', required: ['jurisdiction', 'findings'], properties: {
    jurisdiction: { type: 'string', enum: ['england', 'nyc', 'other'] },
    findings: { type: 'array', items: { type: 'object', required: ['rule_id', 'quote', 'severity', 'explanation', 'amount'], properties: {
      rule_id: { type: 'string', enum: ids }, quote: { type: 'string' }, severity: { type: 'string', enum: ['illegal', 'risky', 'check'] },
      explanation: { type: 'string' }, amount: { type: 'number', nullable: true } } } } } };
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt(rules) }] },
    contents: [{ role: 'user', parts: [{ text: `Write every explanation in ${lang === 'zh' ? 'Simplified Chinese' : 'English'}; quotes stay in the lease's own words.\n\nLease text (pages separated by form feeds):\n\n${leaseText}` }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 8192, responseMimeType: 'application/json', responseSchema: schema },
  });
  const errors: string[] = [];
  for (let round = 0; round < 2; round++) {
    for (const model of GEMINI_MODELS) {
      if ((exhausted.get(model) ?? 0) > Date.now()) continue;
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
        body, signal: AbortSignal.timeout(Number(process.env.LLM_TIMEOUT_MS ?? 90_000)),
      }).catch(e => ({ ok: false, status: 0, text: async () => String(e) }) as unknown as Response);
      if (res.ok) {
        const out = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]; usageMetadata?: unknown };
        const c = out.candidates?.[0];
        lastModel = model;
        if (!c || c.finishReason === 'SAFETY' || c.finishReason === 'PROHIBITED_CONTENT') return { data: { jurisdiction: 'other', findings: [] }, usage: out.usageMetadata, refused: true };
        try { return parseLoose((c.content?.parts ?? []).map(p => p.text ?? '').join(''), rules, { model, ...(out.usageMetadata as object) }); }
        catch (e) { errors.push(`${model} ${(e as Error).message}`); continue; }
      }
      const text = await res.text();
      errors.push(`${model} ${res.status}`);
      if (res.status === 429 && /PerDay/.test(text)) {
        const wait = Number(/"retryDelay":\s*"(\d+)s"/.exec(text)?.[1] ?? 3600);
        exhausted.set(model, Date.now() + wait * 1000);
      } else if (res.status === 429) await new Promise(r => setTimeout(r, 5000));
      else if (![0, 500, 503].includes(res.status)) throw new Error(`gemini ${model} ${res.status} ${text.slice(0, 160)}`);
    }
    await new Promise(r => setTimeout(r, 3000));
  }
  throw new Error('gemini unavailable: ' + errors.slice(-4).join('; '));
}

/** The extractor the server uses: the local model when LLM_URL is set, else Claude. */
export const activeExtract = process.env.LLM_URL ? extractLocal : process.env.GEMINI_API_KEY ? extractGemini : extract;
