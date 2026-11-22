import './style.css';
import { STRINGS, type Lang, type Strings } from './i18n';
import { normalize, type Page } from './core/text';
import { redact, type Redaction } from './core/redact';
import { draftEmail } from './email';
import sampleText from '../fixtures/london-sample.txt?raw';
import sampleEn from './sample-report.en.json';
import sampleZh from './sample-report.zh.json';

interface Finding { rule_id: string; title: string; title_zh?: string; citation: string; source_url?: string; quote: string; page?: number; clause?: string; severity: 'illegal' | 'risky' | 'check'; explanation: string; amount: number | null; origin: 'computed' | 'model' }
interface Report { jurisdiction: string; rent?: { perMonth: number; perWeek: number; currency: string }; findings: Finding[]; stats: { proposed: number; verified: number; dropped: number; computed: number }; refused: boolean; seconds?: number }

type View = { name: 'home' } | { name: 'paste' } | { name: 'busy'; msg: 'reading' | 'checking' } | { name: 'result'; pages: Page[]; redactions: Redaction[]; report: Report; sample: boolean } | { name: 'error'; code: string };

const STAKE = new Set(['eng-tfa-prohibited-payments', 'eng-tfa-deposit-cap', 'eng-tfa-holding-deposit-cap', 'eng-tfa-default-late-rent', 'eng-tfa-variation-assignment-fee', 'nyc-gol-7108-deposit-cap', 'nyc-rpl-238a-late-fee', 'nyc-rpl-238a-application-fee', 'nyc-fare-act-broker-fee']);
const app = document.querySelector<HTMLDivElement>('#app')!;
let lang: Lang = (() => { try { const s = localStorage.getItem('lp-lang'); if (s === 'en' || s === 'zh') return s; } catch { /* storage blocked */ } return navigator.language.startsWith('zh') ? 'zh' : 'en'; })();
let view: View = { name: 'home' };
let lastInput: { pages: Page[]; redactions: Redaction[] } | null = null;

const stripNo = (s: string) => s.replace(/^\s*\d{1,2}(?:\.\d{1,2})*\.?\s+/, '');
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const t = (): Strings => STRINGS[lang];
const title = (f: Finding) => lang === 'zh' && f.title_zh ? f.title_zh : f.title;
const money = (n: number, cur = 'GBP') => new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n);

function setView(v: View) { view = v; render(); window.scrollTo({ top: 0 }); }

function header() {
  return `<header class="bar">
    <a class="brand" href="#" data-act="home" aria-label="Leaseproof home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h10l4 4v14H5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 13.5l2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>Leaseproof</a>
    <div class="lang" role="group" aria-label="Language">
      <button data-lang="en" aria-pressed="${lang === 'en'}">EN</button><button data-lang="zh" aria-pressed="${lang === 'zh'}">中文</button>
    </div></header>`;
}

function footer() {
  return `<footer class="foot"><p>${esc(t().disclaimer)}</p><p>${esc(t().palette)}</p></footer>`;
}

function paperPreview() {
  const r = (lang === 'zh' ? sampleZh : sampleEn) as Report;
  const pick = ['eng-tfa-deposit-cap', 'eng-tfa-prohibited-payments', 'eng-rra-s21-abolished'];
  const items = pick.map(id => r.findings.find(f => f.rule_id === id)).filter(Boolean) as Finding[];
  return `<figure class="paper preview" aria-label="${esc(t().sampleName)}">
    <figcaption>${esc(t().sampleName)}</figcaption>
    ${items.map(f => `<div class="clause marked sev-${f.severity}">
      <p class="lease">${esc(stripNo(f.quote))}</p>
      <aside class="note"><strong>${esc(title(f))}</strong><span class="cite">${esc(f.citation.split(';')[0])}</span><span class="ok">${esc(t().found(f.clause))}</span></aside>
    </div>`).join('')}
  </figure>`;
}

function home() {
  return `<main class="home">
    <section class="intro">
      <h1>${esc(t().title)}</h1>
      <p class="lead">${esc(t().lead)}</p>
      <div class="actions">
        <button class="btn primary" data-act="upload">${esc(t().upload)}</button><input type="file" accept="application/pdf,.pdf,.txt" hidden id="file">
        <button class="btn" data-act="paste">${esc(t().paste)}</button>
        <button class="btn ghost" data-act="sample">${esc(t().sample)}</button>
      </div>
      <p class="fine">${esc(t().privacy)}</p>
      <p class="fine">${esc(t().scope)}</p>
    </section>
    ${paperPreview()}
  </main>
  <section class="proof"><h2>${esc(t().proofTitle)}</h2><p class="proofline">${esc(t().proof)}</p><p class="fine">${esc(t().proofHow)}</p></section>
  <section class="how"><h2>${esc(t().howTitle)}</h2><ol>${t().how.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>`;
}

function paste() {
  return `<main class="narrow"><form class="pasteform" data-act="paste-submit">
    <label for="lease">${esc(t().pasteLabel)}</label>
    <textarea id="lease" rows="16" placeholder="${esc(t().pastePlaceholder)}" required></textarea>
    <div class="actions"><button class="btn primary" type="submit">${esc(t().pasteGo)}</button><button class="btn ghost" type="button" data-act="home">${esc(t().cancel)}</button></div>
    <p class="fine">${esc(t().privacy)}</p></form></main>`;
}

function busy(msg: 'reading' | 'checking') {
  const red = lastInput?.redactions ?? [];
  return `<main class="narrow busy" aria-live="polite"><div class="wave" aria-hidden="true"></div>
    <p class="status">${esc(msg === 'reading' ? t().reading : t().checking)}</p>
    ${msg === 'checking' ? `<p class="fine">${esc(t().checkingNote)}</p>${redactionLine(red)}` : ''}</main>`;
}

function redactionLine(red: Redaction[]) {
  if (!red.length) return '';
  const parts = red.map(r => { const k = t().kinds[r.kind] ?? r.kind; return lang === 'zh' ? `${r.count} ${k}` : `${r.count} ${k}${r.count > 1 ? (k.endsWith('s') ? 'es' : 's') : ''}`; });
  return `<p class="redacted"><span>${esc(t().removed)}</span> ${esc(parts.join(lang === 'zh' ? '、' : ', '))}</p>`;
}

function highlight(text: string, quotes: string[]) {
  let html = esc(text);
  for (const q of quotes) {
    const e = esc(stripNo(q).replace(/^"|"$/g, '').replace(/(\.\.\.|…)$/, '').trim());
    if (e.length > 8 && html.includes(e)) html = html.replace(e, `<mark>${e}</mark>`);
  }
  return html;
}

function result(v: Extract<View, { name: 'result' }>) {
  const { report, pages, redactions } = v;
  const cur = report.rent?.currency ?? (report.jurisdiction === 'nyc' ? 'USD' : 'GBP');
  const fix = report.findings.filter(f => f.severity !== 'check');
  const ask = report.findings.filter(f => f.severity === 'check');
  const stake = fix.filter(f => STAKE.has(f.rule_id)).reduce((n, f) => n + (f.amount ?? 0), 0);
  // one row per line of the lease; each finding sits beside the line holding its quote
  const rows = pages.flatMap(p => p.text.split('\n')).filter(l => l.trim()).map(text => ({ text, head: /^\s*\d{1,2}\.?\s+[A-Z][\w\s]{0,40}$/.test(text), fs: [] as Finding[] }));
  for (const f of report.findings) {
    const key = normalize(stripNo(f.quote)).replace(/^"|"$/g, '').slice(0, 40);
    const row = rows.find(r => normalize(r.text).includes(key)) ?? rows.find(r => normalize(r.text).includes(key.slice(0, 20)));
    (row ?? rows[0]).fs.push(f);
  }
  const sev = t().sev;
  const note = (f: Finding) => `<aside class="note sev-${f.severity}">
      <span class="sev">${esc(sev[f.severity])}</span>
      <strong>${esc(title(f))}</strong>
      <p>${esc(f.explanation)}</p>
      ${f.amount ? `<p class="amt">${esc(money(f.amount, cur))}</p>` : ''}
      <span class="cite">${f.source_url ? `<a href="${esc(f.source_url)}" target="_blank" rel="noopener">${esc(f.citation)}</a>` : esc(f.citation)}</span>
      <span class="ok">${esc(f.origin === 'computed' ? t().computed : t().found(f.clause, pages.length > 1 ? f.page : undefined))}</span>
    </aside>`;
  const email = draftEmail(report.findings, cur);
  return `<main class="result">
    <section class="summary" aria-label="Summary">
      <h1 class="big">${esc(t().issues(fix.length))}${ask.length ? `<span class="sub">${esc(t().toCheck(ask.length))}</span>` : ''}</h1>
      ${stake > 0 ? `<p class="stake"><span class="num">${esc(money(stake, cur))}</span> ${esc(t().atStake)}</p>` : ''}
      <p class="ok">${esc(t().verified(report.findings.length))}</p>
      ${redactionLine(redactions)}
      ${report.findings.length === 0 ? `<p class="empty">${esc(t().none)}</p>` : ''}
      ${report.findings.length ? `<ul class="jump">${rows.flatMap((r, i) => r.fs.map(f => `<li class="sev-${f.severity}"><a href="#row-${i}">${esc(title(f))}</a>${f.clause && f.clause !== '0' ? `<span>${esc(lang === 'zh' ? `第 ${f.clause} 条` : `clause ${f.clause}`)}</span>` : ''}</li>`)).join('')}</ul>` : ''}
    </section>
    <article class="paper doc">
      ${rows.map((r, i) => `<div class="clause${r.fs.length ? ' marked sev-' + r.fs[0].severity : ''}${r.head ? ' head' : ''}" id="row-${i}">
          <p class="lease">${highlight(r.text, r.fs.map(f => f.quote))}</p>
          ${r.fs.length ? `<div class="notes">${r.fs.map(note).join('')}</div>` : ''}
        </div>`).join('')}
    </article>
    ${report.findings.length ? `<section class="email"><h2>${esc(t().emailTitle)}</h2><p class="fine">${esc(t().emailNote)}</p>
      <textarea id="email" rows="14" spellcheck="true">${esc(email)}</textarea>
      <div class="actions"><button class="btn primary" data-act="copy" aria-live="polite">${esc(t().copy)}</button><button class="btn ghost" data-act="home">${esc(t().again)}</button></div></section>` : `<div class="actions center"><button class="btn primary" data-act="home">${esc(t().again)}</button></div>`}
  </main>`;
}

function errorView(code: string) {
  return `<main class="narrow"><p class="status err" role="alert">${esc(t().errors[code] ?? t().errors.network)}</p>
    <div class="actions"><button class="btn primary" data-act="paste">${esc(t().paste)}</button><button class="btn ghost" data-act="home">${esc(t().again)}</button></div></main>`;
}

function render() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  const body = view.name === 'home' ? home() : view.name === 'paste' ? paste() : view.name === 'busy' ? busy(view.msg) : view.name === 'result' ? result(view) : errorView(view.code);
  app.innerHTML = header() + body + footer();
}

async function check(pages: Page[], sample = false) {
  const red = pages.map(p => ({ page: p.page, ...redact(p.text) }));
  const counts = new Map<string, number>();
  red.forEach(r => r.redactions.forEach(x => counts.set(x.kind, (counts.get(x.kind) ?? 0) + x.count)));
  const redactions = [...counts].map(([kind, count]) => ({ kind, count }));
  const clean = red.map(r => ({ page: r.page, text: r.text }));
  lastInput = { pages: clean, redactions };
  if (sample) return setView({ name: 'result', pages: clean, redactions, report: (lang === 'zh' ? sampleZh : sampleEn) as Report, sample: true });
  setView({ name: 'busy', msg: 'checking' });
  try {
    const res = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pages: clean, lang }) });
    const data = await res.json();
    if (!res.ok) return setView({ name: 'error', code: data.error ?? 'network' });
    setView({ name: 'result', pages: clean, redactions, report: data as Report, sample: false });
  } catch { setView({ name: 'error', code: 'network' }); }
}

async function onFile(file: File) {
  if (file.name.endsWith('.txt')) return check([{ page: 1, text: await file.text() }]);
  setView({ name: 'busy', msg: 'reading' });
  try {
    const { pdfToPages } = await import('./pdf');
    const pages = await pdfToPages(file);
    if (pages.reduce((n, p) => n + p.text.trim().length, 0) < 200) return setView({ name: 'error', code: 'no-text' });
    await check(pages);
  } catch { setView({ name: 'error', code: 'no-text' }); }
}

app.addEventListener('click', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-lang]');
  if (!el) return;
  if (el.dataset.lang) {
    lang = el.dataset.lang as Lang;
    try { localStorage.setItem('lp-lang', lang); } catch { /* storage blocked */ }
    if (view.name === 'result' && view.sample) view = { ...view, report: (lang === 'zh' ? sampleZh : sampleEn) as Report };
    return render();
  }
  const act = el.dataset.act;
  if (act === 'home') { e.preventDefault(); setView({ name: 'home' }); }
  if (act === 'upload') document.querySelector<HTMLInputElement>('#file')?.click();
  if (act === 'paste') setView({ name: 'paste' });
  if (act === 'sample') void check([{ page: 1, text: sampleText }], true);
  if (act === 'copy') {
    const ta = document.querySelector<HTMLTextAreaElement>('#email')!;
    void navigator.clipboard.writeText(ta.value).then(() => { el.textContent = t().copied; });
  }
});
app.addEventListener('change', e => {
  const input = e.target as HTMLInputElement;
  if (input.id === 'file' && input.files?.[0]) void onFile(input.files[0]);
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const text = document.querySelector<HTMLTextAreaElement>('#lease')!.value;
  void check([{ page: 1, text }]);
});

render();
