// Evaluation: assemble synthetic leases from eval/clause-bank.json (written by a different model,
// GPT via Codex), run the full Leaseproof pipeline, and score against the planted labels.
// Usage: npx tsx --env-file=../.env eval/run-eval.ts [--n 15] [--seed 7] [--repeats 1]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { redact } from '../src/core/redact';
import { normalize } from '../src/core/text';
import { analyze, type LibraryRule, type Report } from '../server/analyze';
import { activeExtract } from '../server/extract';
const ONLY = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? new Set(process.argv[i + 1].split(',')) : null; })();

interface Variant { text: string; violates: string[]; note?: string }
interface Slot { slot: string; heading: string; variants: Variant[] }
type Bank = Record<'england' | 'nyc', { slots: Slot[] }>;
interface Line { text: string; violates: string[]; slot: string }
interface Lease { id: string; jurisdiction: 'england' | 'nyc'; rent: number; text: string; lines: Line[] }

const arg = (k: string, d: number) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const N = arg('--n', 15), SEED = arg('--seed', 7), REPEATS = arg('--repeats', 1), CONC = 4;
const bank: Bank = JSON.parse(readFileSync('../eval/clause-bank.json', 'utf8'));
const rules: LibraryRule[] = JSON.parse(readFileSync('src/rules.json', 'utf8'));

let s = SEED;
const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

function fill(text: string, j: 'england' | 'nyc', rent: number) {
  const sym = j === 'england' ? '£' : '$';
  const week = (rent * 12) / 52;
  const fmt = (n: number) => sym + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return text.replace(/\{([A-Z_0-9]+)\}/g, (_m, k: string) => {
    if (k === 'RENT') return fmt(rent);
    const w = k.match(/^DEPOSIT_(\d+)W$/); if (w) return fmt(Math.floor(Number(w[1]) * week * 100) / 100);
    const m = k.match(/^DEPOSIT_(\d+)M$/); if (m) return fmt(Number(m[1]) * rent);
    const hw = k.match(/^HOLDING_(\d+)W$/); if (hw) return fmt(Math.floor(Number(hw[1]) * week * 100) / 100);
    return `[${k}]`;
  });
}

function makeLease(j: 'england' | 'nyc', i: number): Lease {
  const rent = j === 'england' ? 50 * Math.round(18 + rnd() * 30) : 50 * Math.round(36 + rnd() * 50);
  const lines: Line[] = [];
  const out = [j === 'england' ? 'ASSURED TENANCY AGREEMENT' : 'RESIDENTIAL LEASE AGREEMENT'];
  let bad = 0;
  bank[j].slots.forEach((slot, k) => {
    const badOnes = slot.variants.filter(v => v.violates.length);
    const clean = slot.variants.filter(v => !v.violates.length);
    const wantBad = badOnes.length && (rnd() < 0.3 || (bad < 2 && k >= bank[j].slots.length - 4));
    const v = wantBad ? pick(badOnes) : (clean.length ? pick(clean) : pick(badOnes));
    if (v.violates.length) bad++;
    const text = fill(v.text, j, rent);
    out.push(`${k + 1}. ${slot.heading}`, `${k + 1}.1 ${text}`);
    lines.push({ text, violates: v.violates, slot: slot.slot });
  });
  out.push(`${bank[j].slots.length + 1}. Signatures`, 'Signed by the parties on the date above.');
  return { id: `${j}-${i + 1}`, jurisdiction: j, rent, text: out.join('\n'), lines };
}

function score(lease: Lease, report: Report) {
  const lineOf = (quote: string) => {
    const q = normalize(quote).replace(/^"|"$/g, '').replace(/^\d{1,2}(\.\d{1,2})*\.?\s+/, '').slice(0, 40);
    return lease.lines.findIndex(l => normalize(l.text).includes(q) || q.includes(normalize(l.text).slice(0, 40)));
  };
  const hitLines = new Map<number, string[]>();
  let fpStrong = 0, fpCheck = 0, unmatched = 0;
  for (const f of report.findings) {
    const i = lineOf(f.quote);
    if (i < 0) { unmatched++; continue; }
    hitLines.set(i, [...(hitLines.get(i) ?? []), f.rule_id]);
    if (!lease.lines[i].violates.length) { if (f.severity === 'check') fpCheck++; else fpStrong++; }
  }
  const planted = lease.lines.map((l, i) => ({ i, l })).filter(x => x.l.violates.length);
  const found = planted.filter(x => hitLines.has(x.i));
  const exact = planted.filter(x => (hitLines.get(x.i) ?? []).some(r => x.l.violates.includes(r)));
  const strong = report.findings.filter(f => f.severity !== 'check').length;
  return { planted: planted.length, found: found.length, exact: exact.length, strong, fpStrong, fpCheck, unmatched,
    missed: planted.filter(x => !hitLines.has(x.i)).map(x => `${x.l.slot}:${x.l.violates.join('+')}`),
    fps: report.findings.filter(f => { const i = lineOf(f.quote); return i >= 0 && !lease.lines[i].violates.length && f.severity !== 'check'; }).map(f => `${lease.lines[lineOf(f.quote)].slot}:${f.rule_id}`),
    proposed: report.stats.proposed, dropped: report.stats.dropped, seconds: 0 };
}

const leases = [...Array.from({ length: N }, (_, i) => makeLease('england', i)), ...Array.from({ length: N }, (_, i) => makeLease('nyc', i))];
mkdirSync('../eval/out', { recursive: true });
writeFileSync('../eval/out/leases.json', JSON.stringify(leases, null, 1));

const jobs = leases.filter(l => !ONLY || ONLY.has(l.id)).flatMap(l => Array.from({ length: REPEATS }, (_, r) => ({ l, r })));
const results: (ReturnType<typeof score> & { id: string; repeat: number })[] = [];
let next = 0;
async function worker() {
  while (next < jobs.length) {
    const { l, r } = jobs[next++];
    let t0 = Date.now();
    try {
      let report: Report | undefined;
      for (let a = 0; a < 3 && !report; a++) {
        t0 = Date.now();
        try { report = await analyze([{ page: 1, text: redact(l.text).text }], rules, activeExtract); }
        catch (e) { if (a === 2) throw e; console.log(`${l.id}#${r} retry after: ${(e as Error).message.slice(0, 80)}`); await new Promise(res => setTimeout(res, 10_000)); }
      }
      const sc = { ...score(l, report!), seconds: (Date.now() - t0) / 1000, id: l.id, repeat: r, model: (report as unknown as { model?: string }).model ?? '' };
      results.push(sc);
      console.log(`${l.id}#${r} [${sc.model}] planted ${sc.planted} found ${sc.found} exact ${sc.exact} fp ${sc.fpStrong} check-fp ${sc.fpCheck} dropped ${sc.dropped} ${sc.seconds}s`);
    } catch (e) { console.log(`${l.id}#${r} ERROR ${(e as Error).message}`); }
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

const sum = (k: keyof (typeof results)[0]) => results.reduce((n, x) => n + (x[k] as number), 0);
const byJ = (j: string) => results.filter(x => x.id.startsWith(j));
const summary = {
  leases: leases.length, runs: results.length,
  recall_line: sum('found') / sum('planted'), recall_exact_rule: sum('exact') / sum('planted'),
  precision_strong: 1 - sum('fpStrong') / Math.max(1, sum('strong')),
  clean_lines_flagged_strong: sum('fpStrong'), clean_lines_asked: sum('fpCheck'),
  invented_quotes_dropped: sum('dropped'), model_findings_proposed: sum('proposed'),
  median_seconds: results.map(x => x.seconds).sort((a, b) => a - b)[Math.floor(results.length / 2)],
  per_jurisdiction: Object.fromEntries(['england', 'nyc'].map(j => [j, { recall_line: byJ(j).reduce((n, x) => n + x.found, 0) / Math.max(1, byJ(j).reduce((n, x) => n + x.planted, 0)), fp_strong: byJ(j).reduce((n, x) => n + x.fpStrong, 0) }])),
  missed: results.flatMap(x => x.missed), false_positives: results.flatMap(x => x.fps),
};
writeFileSync('../eval/out/results.json', JSON.stringify({ summary, results }, null, 1));
console.log(JSON.stringify(summary, null, 1));
