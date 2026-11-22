// Model step: Claude reads the (already redacted) lease and maps clauses to rules
// from our verified library. It only proposes; quotes are checked in code afterwards.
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
