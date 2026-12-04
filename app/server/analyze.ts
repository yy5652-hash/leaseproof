// Full check: deterministic money rules + model findings, then every quote is
// verified against the original text. Unverified findings never reach the user.
import { segment, verifyQuote, type Page } from '../src/core/text';
import { findRent, findDeposits, weeksOfRent } from '../src/core/money';
import { extract, type RuleForModel } from './extract';

export interface Finding {
  rule_id: string; title: string; title_zh?: string; citation: string; source_url?: string;
  quote: string; page?: number; clause?: string;
  severity: 'illegal' | 'risky' | 'check'; explanation: string;
  amount: number | null; origin: 'computed' | 'model';
}
export interface Report {
  model?: string;
  jurisdiction: string; rent?: { perMonth: number; perWeek: number; currency: string };
  findings: Finding[]; stats: { proposed: number; verified: number; dropped: number; computed: number };
  refused: boolean;
}
export interface LibraryRule extends RuleForModel { title_zh?: string; source_url?: string; params?: Record<string, unknown> }

const fmt = (n: number, c: string) => `${c === 'GBP' ? '£' : '$'}${n.toFixed(2).replace(/\.00$/, '')}`;

export function moneyChecks(pages: Page[], jurisdiction: string, rules: Map<string, LibraryRule>, lang: 'en' | 'zh' = 'en'): Finding[] {
  const zh = lang === 'zh';
  const text = pages.map(p => p.text).join('\n');
  const rent = findRent(text);
  if (!rent) return [];
  const out: Finding[] = [];
  const clauses = segment(pages);
  const add = (id: string, quote: string, explanation: string, amount: number) => {
    const r = rules.get(id); if (!r) return;
    // one deposit, often restated in two clauses: report the cap breach once (the larger excess)
    const prev = out.findIndex(f => f.rule_id === id);
    if (prev >= 0) { if (amount > (out[prev].amount ?? 0)) out.splice(prev, 1); else return; }
    const v = verifyQuote(quote, pages, clauses);
    out.push({ rule_id: id, title: r.title, title_zh: r.title_zh, citation: r.citation, source_url: r.source_url, quote, page: v.page, clause: v.clauseId,
      severity: 'illegal', explanation, amount, origin: 'computed' });
  };
  for (const d of findDeposits(text, rent)) {
    if (jurisdiction === 'england' && d.kind === 'deposit') {
      const cap = rent.annual >= 50000 ? 6 : 5;
      const w = weeksOfRent(d.amount, rent);
      if (w > cap + 0.01) add('eng-tfa-deposit-cap', d.quote,
        zh ? `这笔押金相当于 ${w.toFixed(1)} 周房租（${fmt(d.amount, d.currency)}）。按月租 ${fmt(rent.perMonth, d.currency)} 计算，法定上限是 ${cap} 周（${fmt(cap * rent.perWeek, d.currency)}）。`
          : `This deposit is ${w.toFixed(1)} weeks' rent (${fmt(d.amount, d.currency)}). On a monthly rent of ${fmt(rent.perMonth, d.currency)}, the legal cap is ${cap} weeks (${fmt(cap * rent.perWeek, d.currency)}).`,
        Math.round((d.amount - cap * rent.perWeek) * 100) / 100);
    }
    if (jurisdiction === 'england' && d.kind === 'holding') {
      const w = weeksOfRent(d.amount, rent);
      if (w > 1.01) add('eng-tfa-holding-deposit-cap', d.quote,
        zh ? `这笔定金相当于 ${w.toFixed(1)} 周房租。按月租 ${fmt(rent.perMonth, d.currency)} 计算，上限是一周（${fmt(rent.perWeek, d.currency)}）。`
          : `This holding deposit is ${w.toFixed(1)} weeks' rent. On a monthly rent of ${fmt(rent.perMonth, d.currency)}, the cap is one week (${fmt(rent.perWeek, d.currency)}).`,
        Math.round((d.amount - rent.perWeek) * 100) / 100);
    }
    if (jurisdiction === 'nyc' && d.kind === 'deposit' && d.amount > rent.perMonth + 0.01) {
      add('nyc-gol-7108-deposit-cap', d.quote,
        zh ? `这笔押金为 ${fmt(d.amount, d.currency)}，超过一个月房租（${fmt(rent.perMonth, d.currency)}）。`
          : `This deposit is ${fmt(d.amount, d.currency)}, more than one month's rent (${fmt(rent.perMonth, d.currency)}).`,
        Math.round((d.amount - rent.perMonth) * 100) / 100);
    }
  }
  return out;
}

// Only an explicit place or statute counts; a currency symbol alone says nothing (Scotland and Wales use £ too).
// "the law of England and Wales" is the usual governing-law line of an English lease, so it is set aside first.
const OUTSIDE_ENGLAND = /\bScotland\b|\bScottish\b|private residential tenancy|\bWales\b|\bWelsh\b|occupation contract|Northern Ireland/i;
const NYC_PLACE = /New York City|\bNYC\b|Manhattan|Brooklyn|\bQueens\b|\bBronx\b|Staten Island|New York,?\s+(?:NY|New York)\s+1(?:0[0-4]|1[1-6])\d\d\b/i;
const NY_STATE_ELSEWHERE = /\b(Buffalo|Rochester|Syracuse|Albany|Yonkers|Ithaca|Long Island|Westchester|Nassau|Suffolk)\b/i;
const withoutEnglandAndWales = (t: string) => t.replace(/England\s+(?:and|&)\s+Wales/gi, 'England');
function guessJurisdiction(text: string): string {
  const t = withoutEnglandAndWales(text);
  if (OUTSIDE_ENGLAND.test(t)) return 'other';
  if (/\bEngland\b|Housing Act 1988|assured (shorthold |periodic )?tenancy|Tenant Fees Act|Renters['’] Rights Act/i.test(t)) return 'england';
  if (NYC_PLACE.test(t) && !NY_STATE_ELSEWHERE.test(t)) return 'nyc';
  return 'other';
}
/** The model's call stands unless the text clearly places the lease elsewhere. */
function settleJurisdiction(model: string, text: string): string {
  const t = withoutEnglandAndWales(text);
  if (model === 'england' && OUTSIDE_ENGLAND.test(t)) return 'other';
  if (model === 'nyc' && NY_STATE_ELSEWHERE.test(t) && !NYC_PLACE.test(t)) return 'other';
  return model !== 'other' ? model : guessJurisdiction(text);
}

export async function analyze(pages: Page[], library: LibraryRule[], extractFn: typeof extract = extract, lang: 'en' | 'zh' = 'en'): Promise<Report> {
  const rules = new Map(library.map(r => [r.id, r]));
  const text = pages.map(p => p.text).join('\n\f\n');
  const { data, refused, usage } = await extractFn(text, library, lang);
  const jurisdiction = settleJurisdiction(data.jurisdiction, text);
  // Outside England and NYC none of the 28 rules apply: report that instead of applying them.
  if (jurisdiction === 'other') return { jurisdiction, refused, findings: [], model: (usage as { model?: string } | undefined)?.model, stats: { proposed: data.findings.length, verified: 0, dropped: data.findings.length, computed: 0 } };
  const computed = moneyChecks(pages, jurisdiction, rules, lang);
  const clauses = segment(pages);
  const verified: Finding[] = [];
  let dropped = 0;
  for (const f of data.findings) {
    const r = rules.get(f.rule_id);
    const v = verifyQuote(f.quote, pages, clauses);
    if (!r || !v.found || r.jurisdiction !== jurisdiction) { dropped++; continue; }
    // numeric caps are owned by code: skip the model's version of a computed rule
    if (computed.some(c => c.rule_id === f.rule_id)) continue;
    if (verified.some(x => x.rule_id === f.rule_id && x.quote === f.quote)) continue;
    verified.push({ ...f, title: r.title, title_zh: r.title_zh, citation: r.citation, source_url: r.source_url, page: v.page, clause: v.clauseId, origin: 'model' });
  }
  const rent = findRent(pages.map(p => p.text).join('\n'));
  const order = { illegal: 0, risky: 1, check: 2 };
  const findings = [...computed, ...verified].sort((a, b) => order[a.severity] - order[b.severity]);
  return {
    jurisdiction, refused, findings, model: (usage as { model?: string } | undefined)?.model,
    rent: rent ? { perMonth: rent.perMonth, perWeek: rent.perWeek, currency: rent.currency } : undefined,
    stats: { proposed: data.findings.length, verified: verified.length, dropped, computed: computed.length },
  };
}
