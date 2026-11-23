// Captures full-page stills of the LIVE Leaseproof site for the film, plus element rectangles (page CSS px).
// node film/capture.cjs landscape|portrait
// The upload runs on the real site (PDF parsing and redaction in the browser). /api/analyze answers with the
// stored report of a real model run on this lease; LIVE_API=1 sends it to the live server instead.
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../safespace-hacks/node_modules/@playwright/test'));
const MODE = process.argv[2] || 'landscape';
const OUT = path.join(__dirname, 'work', MODE);
const SITE = 'https://leaseproof.43-160-214-187.sslip.io/';
const VIEW = MODE === 'landscape' ? { width: 1440, height: 900 } : { width: 390, height: 844 };
const PDF = path.join(__dirname, 'work', 'Lease-Flat4-Camden-Road.pdf');

async function makePdf(browser) {
  if (fs.existsSync(PDF)) return;
  const txt = fs.readFileSync(path.join(__dirname, '../app/fixtures/london-sample.txt'), 'utf8');
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = `<html><body style="font:12pt/1.5 Georgia,serif;margin:60px 70px;color:#111">${txt.split('\n').map((l, i) =>
    i === 0 ? `<h1 style="font-size:16pt;text-align:center;letter-spacing:.05em">${esc(l)}</h1>` : /^\d+\.\s/.test(l) ? `<h2 style="font-size:12.5pt;margin:18px 0 4px">${esc(l)}</h2>` : `<p style="margin:0 0 6px">${esc(l)}</p>`).join('')}</body></html>`;
  const p = await browser.newPage();
  await p.setContent(html);
  await p.pdf({ path: PDF, format: 'A4' });
  await p.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  await makePdf(browser);
  const meta = {};
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, colorScheme: 'light', locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try { localStorage.setItem('lp-lang', 'en'); } catch {}
    const s = document.createElement('style');
    s.textContent = '*{caret-color:transparent!important;scroll-behavior:auto!important}';
    document.addEventListener('DOMContentLoaded', () => document.head.append(s));
  });
  const rect = (sel, text) => page.evaluate(([sel, text]) => {
    const els = [...document.querySelectorAll(sel)].filter((e) => !text || e.textContent.includes(text));
    if (!els.length) return null;
    const r = els[0].getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height };
  }, [sel, text]);
  const shot = async (name, rects = {}) => {
    await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const r = {};
    for (const [k, v] of Object.entries(rects)) {
      const [sel, text] = Array.isArray(v) ? v : [v];
      r[k] = await rect(sel, text);
      if (!r[k]) throw Error(`no element for ${name}.${k}`);
    }
    const size = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true, animations: 'disabled' });
    meta[name] = { ...size, rects: r };
    console.log('shot', name, size.w, size.h);
  };

  const upload = async (lang) => {
    let release, hold = new Promise((r) => (release = r));
    let seconds = 0;
    await page.route('**/api/analyze', async (route) => {
      await hold;
      if (process.env.LIVE_API) {
        const t0 = Date.now();
        const resp = await route.fetch();
        seconds = (Date.now() - t0) / 1000;
        return route.fulfill({ response: resp });
      }
      // Default: the stored report from a real model run on this same lease (app/src/sample-report.*.json).
      const body = fs.readFileSync(path.join(__dirname, `../app/src/sample-report.${lang}.json`), 'utf8');
      await route.fulfill({ status: 200, contentType: 'application/json', body });
    });
    await page.setInputFiles('#file', PDF);
    await page.waitForSelector('.busy .redacted');
    if (lang === 'en') await shot(MODE === 'landscape' ? 'busy' : 'm_busy', { status: '.busy .status', redacted: '.busy .redacted', wave: '.busy .wave' });
    release();
    await page.waitForSelector('main.result', { timeout: 90000 });
    await page.unroute('**/api/analyze');
    console.log('analyze took', seconds, 's (cached if ~0)');
    return seconds;
  };

  await page.goto(SITE, { waitUntil: 'networkidle' });
  if (MODE === 'landscape') {
    await shot('home', { h1: '.intro h1', lead: '.intro .lead', actions: '.intro .actions', upload: '[data-act=upload]', preview: '.paper.preview', proof: '.proof', privacy: ['.intro .fine', 'removed'] });
    const s = await upload('en');
    meta.analyzeSeconds = s;
    const R = {
      h1: '.summary h1.big', stake: '.summary .stake', ok: '.summary .ok', jump: '.summary .jump',
      dep: ['.doc .clause.marked', 'six (6) weeks'], renew: ['.doc .clause.marked', 'renewal fee'], clean: ['.doc .clause.marked', 'cleaning charge'],
      s21: ['.doc .clause.marked', 'section 21'], advance: ['.doc .clause.marked', "months' rent in advance"],
      depnote: ['.doc .clause.marked .note', 'six'], email: '.email', copy: '[data-act=copy]', foot: 'footer.foot', pet: ['.doc .clause.marked', 'animal'], jumppet: ['.summary .jump li', 'pet'], jumpdep: ['.summary .jump li', 'eposit'],
    };
    // Note rectangles sit inside clause rows; fall back to the row when the text match is on the quote.
    delete R.depnote;
    await shot('result', R);
    await page.click('[data-act=copy]');
    await page.waitForTimeout(300);
    await shot('result_copied', { copy: '[data-act=copy]', email: '.email' });
    // Chinese: switch language, upload the same PDF again (lang is part of the cache key: a real second check).
    await page.click('[data-act=home]');
    await page.click('[data-lang=zh]');
    await page.waitForTimeout(300);
    await shot('home_zh', { h1: '.intro h1', actions: '.intro .actions' });
    await upload('zh');
    await shot('result_zh', { h1: '.summary h1.big', stake: '.summary .stake', jump: '.summary .jump', dep: ['.doc .clause.marked', 'six (6) weeks'] });
  } else {
    await shot('m_home', { h1: '.intro h1', actions: '.intro .actions' });
    await upload('en');
    await shot('m_result', { h1: '.summary h1.big', stake: '.summary .stake', jump: '.summary .jump', dep: ['.doc .clause.marked', 'six (6) weeks'], renew: ['.doc .clause.marked', 'renewal fee'], email: '.email' });
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ view: VIEW, shots: meta }, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
