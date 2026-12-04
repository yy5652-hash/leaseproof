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

type View = { name: 'home' } | { name: 'busy'; msg: 'reading' | 'checking' } | { name: 'result'; pages: Page[]; redactions: Redaction[]; report: Report; sample: boolean } | { name: 'error'; code: string };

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

const ICON_CLIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5l-7.8 7.8a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.4 8.4a1.7 1.7 0 01-2.4-2.4l7.7-7.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const ICON_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function composer() {
  return `<form class="composer" data-act="paste-submit" aria-label="${esc(t().go)}">
      <label class="sr" for="lease">${esc(t().pasteLabel)}</label>
      <textarea id="lease" rows="5" placeholder="${esc(t().composer)}"></textarea>
      <div class="drop" aria-hidden="true">${esc(t().dropHere)}</div>
      <div class="tools">
        <button type="button" class="tool" data-act="upload" aria-label="${esc(t().attach)}">${ICON_CLIP}<span>${esc(t().attach)}</span></button>
        <input type="file" accept="application/pdf,.pdf,.txt" hidden id="file">
        <span class="count" id="count" aria-live="polite"></span>
        <button type="submit" class="send" id="send" disabled aria-label="${esc(t().go)}"><span>${esc(t().go)}</span>${ICON_UP}</button>
      </div>
    </form>
    <div class="chips"><span>${esc(t().chipLabel)}</span><button class="chip" data-act="sample">${esc(t().chipSample)}</button></div>`;
}

function home() {
  return `<main class="home">
    <section class="intro">
      <h1>${esc(t().title)}</h1>
      <p class="lead">${esc(t().lead)}</p>
      ${composer()}
      <p class="fine center">${esc(t().privacy)}</p>
    </section>
  </main>
  <section class="proof"><h2>${esc(t().proofTitle)}</h2><p class="proofline">${esc(t().proof)}</p><p class="fine">${esc(t().proofHow)}</p><p class="fine">${esc(t().scope)}</p></section>
  <section class="how"><h2>${esc(t().howTitle)}</h2><ol>${t().how.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>`;
}

function busy(msg: 'reading' | 'checking') {
  const red = lastInput?.redactions ?? [];
  const lines = (lastInput?.pages ?? []).flatMap(p => p.text.split('\n')).filter(l => l.trim()).slice(0, 26);
  const body = lines.map(l => `<p>${esc(l).replace(/\[(NAME|EMAIL|PHONE|ADDRESS|POSTCODE|ZIP|ACCOUNT|SORT-CODE|SSN)\]/g, '<span class="bar-out" title="removed">$1</span>')}</p>`).join('');
  return `<main class="narrow busy" aria-live="polite">
    <p class="status">${esc(msg === 'reading' ? t().reading : t().checking)}</p>
    ${msg === 'checking' ? `<p class="fine">${esc(t().checkingNote)}</p>${redactionLine(red)}` : ''}
    ${lines.length ? `<div class="paper scan" aria-hidden="true"><div class="scanline"></div>${body}</div>` : '<div class="wave" aria-hidden="true"></div>'}</main>`;
}

function redactionLine(red: Redaction[]) {
  if (!red.length) return '';
  const parts = red.map(r => { const k = t().kinds[r.kind] ?? r.kind; return lang === 'zh' ? `${r.count} ${k}` : r.count > 1 && k === 'date of birth' ? `${r.count} dates of birth` : `${r.count} ${k}${r.count > 1 ? (k.endsWith('s') ? 'es' : 's') : ''}`; });
  return `<p class="redacted"><span>${esc(t().removed)}</span> ${esc(parts.join(lang === 'zh' ? '、' : ', '))}</p>`;
}

const SEV_ORDER = { illegal: 0, risky: 1, check: 2 } as const;

function markLine(text: string, fs: { f: Finding; i: number }[]) {
  let html = esc(text);
  let hit = false;
  for (const { f, i } of fs) {
    const e = esc(stripNo(f.quote).replace(/^"|"$/g, '').replace(/(\.\.\.|…)$/, '').trim());
    if (e.length > 8 && html.includes(e)) { html = html.replace(e, `<mark class="hl sev-${f.severity}" data-f="${i}" tabindex="0" role="button" aria-label="${esc(title(f))}">${e}</mark>`); hit = true; }
  }
  // a quote that spans lines: mark the whole line instead
  if (!hit && fs.length) html = `<mark class="hl sev-${fs[0].f.severity}" data-f="${fs[0].i}" tabindex="0" role="button" aria-label="${esc(title(fs[0].f))}">${html}</mark>`;
  return html;
}

function result(v: Extract<View, { name: 'result' }>) {
  const { report, pages, redactions } = v;
  const cur = report.rent?.currency ?? (report.jurisdiction === 'nyc' ? 'USD' : 'GBP');
  const findings = [...report.findings].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
  const fix = findings.filter(f => f.severity !== 'check');
  const ask = findings.filter(f => f.severity === 'check');
  // a model-reported deposit figure is the whole deposit, not the excess: only code-computed caps count towards the total
  const stake = fix.filter(f => STAKE.has(f.rule_id) && !(f.origin === 'model' && /deposit-cap/.test(f.rule_id))).reduce((n, f) => n + (f.amount ?? 0), 0);
  const rows = pages.flatMap(p => p.text.split('\n')).filter(l => l.trim()).map(text => ({ text, head: /^\s*\d{1,2}\.?\s+[A-Z][\w\s]{0,40}$/.test(text), fs: [] as { f: Finding; i: number }[] }));
  findings.forEach((f, i) => {
    const key = normalize(stripNo(f.quote)).replace(/^"|"$/g, '').slice(0, 40);
    const row = rows.find(r => normalize(r.text).includes(key)) ?? rows.find(r => normalize(r.text).includes(key.slice(0, 20)));
    (row ?? rows[0]).fs.push({ f, i });
  });
  // composition bar, like a detector's breakdown: share of clause lines by worst finding
  const body = rows.filter(r => !r.head);
  const count = { illegal: 0, risky: 0, check: 0, clear: 0 } as Record<string, number>;
  body.forEach(r => { const w = r.fs.map(x => x.f.severity).sort((a, b) => SEV_ORDER[a] - SEV_ORDER[b])[0]; count[w ?? 'clear']++; });
  const total = body.length || 1;
  const flagged = total - count.clear;
  const sev = t().sev;
  const card = (f: Finding, i: number) => `<li class="card sev-${f.severity}" data-card="${i}">
      <button class="card-head" data-open="${i}" aria-expanded="false">
        <span class="dot" aria-hidden="true"></span>
        <span class="card-title"><strong>${esc(title(f))}</strong><span class="meta">${esc(sev[f.severity])}${f.clause && f.clause !== '0' ? ` · ${esc(lang === 'zh' ? `第 ${f.clause} 条` : `clause ${f.clause}`)}` : ''}</span></span>
        ${f.amount ? `<span class="amt">${esc(money(f.amount, cur))}</span>` : ''}
      </button>
      <div class="card-body">
        <blockquote>${esc(stripNo(f.quote))}</blockquote>
        <p>${esc(f.explanation)}</p>
        <span class="cite">${f.source_url ? `<a href="${esc(f.source_url)}" target="_blank" rel="noopener">${esc(f.citation)}</a>` : esc(f.citation)}</span>
        <span class="ok">${esc(f.origin === 'computed' ? t().computed : t().found(f.clause, pages.length > 1 ? f.page : undefined))}</span>
        <button class="linkish" data-goto="${i}">${esc(t().showInLease)}</button>
      </div>
    </li>`;
  const email = draftEmail(report.findings, cur);
  const seg = (k: string) => count[k] ? `<span class="seg seg-${k}" style="flex:${count[k]}" title="${esc(t().legend[k])}: ${count[k]}"></span>` : '';
  return `<main class="result">
    <div class="split">
      <article class="paper doc" aria-label="Lease">
        ${rows.map((r, i) => `<p class="line${r.head ? ' head' : ''}" id="row-${i}">${r.fs.length ? markLine(r.text, r.fs) : esc(r.text)}</p>`).join('')}
      </article>
      <aside class="panel" aria-label="Summary">
        <section class="verdict">
          <h1 class="big">${esc(t().issues(fix.length))}${ask.length ? `<span class="sub">${esc(t().toCheck(ask.length))}</span>` : ''}</h1>
          ${stake > 0 ? `<p class="stake"><span class="num">${esc(money(stake, cur))}</span> ${esc(t().atStake)}</p>` : ''}
          <div class="meter" role="img" aria-label="${esc(t().clauses(flagged, total))}">${seg('illegal')}${seg('risky')}${seg('check')}${seg('clear')}</div>
          <p class="meter-cap">${esc(t().clauses(flagged, total))}</p>
          <ul class="legend">${['illegal', 'risky', 'check', 'clear'].filter(k => count[k]).map(k => `<li class="lg-${k}"><span class="dot"></span>${esc(t().legend[k])} <b>${count[k]}</b></li>`).join('')}</ul>
          <p class="ok">${esc(t().verified(report.findings.length))}</p>
          ${redactionLine(redactions)}
          ${report.findings.length === 0 ? `<p class="empty">${esc(report.jurisdiction === 'other' ? t().outOfScope : t().none)}</p>` : ''}
          ${v.sample ? `<p class="sample-tag">${esc(t().sampleTag)}</p>` : ''}
          ${report.refused ? `<p class="partial" role="status">${esc(t().partial)}</p>` : ''}
        </section>
        ${findings.length ? `<h2 class="ftitle">${esc(t().findingsTitle)}</h2><ol class="cards">${findings.map(card).join('')}</ol>
          <a class="btn primary wide" href="#email">${esc(t().emailTitle)}</a>` : ''}
      </aside>
    </div>
    ${report.findings.length ? `<section class="email" id="email"><h2>${esc(t().emailTitle)}</h2><p class="fine">${esc(t().emailNote)}</p>
      <textarea id="email-text" rows="14" spellcheck="true">${esc(email)}</textarea>
      <div class="actions"><button class="btn primary" data-act="copy" aria-live="polite">${esc(t().copy)}</button><button class="btn ghost" data-act="home">${esc(t().again)}</button></div></section>` : `<div class="actions center"><button class="btn primary" data-act="home">${esc(t().again)}</button></div>`}
  </main>`;
}

function openCard(i: string, scrollPanel: boolean) {
  document.querySelectorAll('.card.open').forEach(c => { if ((c as HTMLElement).dataset.card !== i) { c.classList.remove('open'); c.querySelector('.card-head')?.setAttribute('aria-expanded', 'false'); } });
  document.querySelectorAll('mark.hl.active').forEach(m => m.classList.remove('active'));
  const c = document.querySelector<HTMLElement>(`.card[data-card="${i}"]`);
  if (!c) return;
  const on = !c.classList.contains('open') || scrollPanel;
  c.classList.toggle('open', on);
  c.querySelector('.card-head')?.setAttribute('aria-expanded', String(on));
  if (on) document.querySelectorAll(`mark.hl[data-f="${i}"]`).forEach(m => m.classList.add('active'));
  if (scrollPanel && on) {
    const panel = c.closest<HTMLElement>('.panel')!;
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (getComputedStyle(panel).position === 'sticky') {
      // desktop: scroll only the side panel, keep the lease where the reader is
      const top = c.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 12;
      panel.scrollTo({ top, behavior: smooth });
    } else c.scrollIntoView({ block: 'start', behavior: smooth });
  }
}

function errorView(code: string) {
  return `<main class="narrow"><p class="status err" role="alert">${esc(t().errors[code] ?? t().errors.network)}</p>
    <div class="actions"><button class="btn primary" data-act="paste">${esc(t().paste)}</button><button class="btn ghost" data-act="home">${esc(t().again)}</button></div></main>`;
}

function render() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  const body = view.name === 'home' ? home() : view.name === 'busy' ? busy(view.msg) : view.name === 'result' ? result(view) : errorView(view.code);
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
    // a blocked or empty model answer is not a clean lease; with code-computed findings it is a partial check
    if (data.refused && !(data.findings ?? []).length) return setView({ name: 'error', code: 'incomplete' });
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
  const tgt = e.target as HTMLElement;
  const hl = tgt.closest<HTMLElement>('mark.hl');
  if (hl) return openCard(hl.dataset.f!, true);
  const head = tgt.closest<HTMLElement>('[data-open]');
  if (head) return openCard(head.dataset.open!, false);
  const go = tgt.closest<HTMLElement>('[data-goto]');
  if (go) { const m = document.querySelector<HTMLElement>(`mark.hl[data-f="${go.dataset.goto}"]`); m?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); m?.focus({ preventScroll: true }); return; }
  const el = tgt.closest<HTMLElement>('[data-act],[data-lang]');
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
  if (act === 'paste') { setView({ name: 'home' }); document.querySelector<HTMLTextAreaElement>('#lease')?.focus(); }
  if (act === 'sample') void check([{ page: 1, text: sampleText }], true);
  if (act === 'copy') {
    const ta = document.querySelector<HTMLTextAreaElement>('#email-text')!;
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
  if (text.trim()) void check([{ page: 1, text }]);
});
app.addEventListener('input', e => {
  const ta = e.target as HTMLTextAreaElement;
  if (ta.id !== 'lease') return;
  ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, window.innerHeight * 0.5) + 'px';
  const n = ta.value.trim().length;
  document.querySelector('#count')!.textContent = t().chars(n);
  (document.querySelector('#send') as HTMLButtonElement).disabled = n === 0;
});
app.addEventListener('keydown', e => {
  const tgt = e.target as HTMLElement;
  if (tgt.id === 'lease' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); (tgt.closest('form') as HTMLFormElement).requestSubmit(); }
  if (tgt.matches('mark.hl') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCard(tgt.dataset.f!, true); }
});
// drag a PDF anywhere onto the composer
for (const ev of ['dragenter', 'dragover'] as const) app.addEventListener(ev, e => { const c = (e.target as HTMLElement).closest('.composer'); if (c && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); c.classList.add('dragging'); } });
app.addEventListener('dragleave', e => { const c = (e.target as HTMLElement).closest('.composer'); if (c && !c.contains(e.relatedTarget as Node)) c.classList.remove('dragging'); });
app.addEventListener('drop', e => { const c = (e.target as HTMLElement).closest('.composer'); if (!c) return; e.preventDefault(); c.classList.remove('dragging'); const file = e.dataTransfer?.files[0]; if (file) void onFile(file); });

render();
