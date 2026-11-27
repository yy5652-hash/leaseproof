// Renders the Leaseproof film frame by frame from film/stage.html and the stills from capture.cjs, then mixes audio.
// node film/render.cjs landscape|portrait [--scale 1|2] [--from s] [--to s] [--out file.mp4] [--frames t1,t2,...]
// Pipeline adapted from the SafeSpace Hacks film (same author).
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { chromium } = require(path.resolve(__dirname, '../../safespace-hacks/node_modules/@playwright/test'));
const FF = path.resolve(__dirname, '../../revoice-2026-10-24/bin/ffmpeg');
const args = process.argv.slice(2);
const MODE = args[0] || 'landscape';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const SCALE = Number(opt('scale', 1));
const FPS = 30;
const WORK = path.join(__dirname, 'work', MODE);
const meta = JSON.parse(fs.readFileSync(path.join(WORK, 'shots.json'))).shots;
const NAR = JSON.parse(fs.readFileSync(path.join(__dirname, 'narration_v2.json')));
const wavDur = (id) => (fs.statSync(path.join(__dirname, 'audio_v2', id + '.wav')).size - 44) / (44100 * 2);
const CAP = Object.fromEntries(NAR.map((l) => [l.id, l.cap || l.say]));

const LAYOUT = MODE === 'landscape'
  ? { W: 1920, H: 1080, sx: 240, sy: 44, sw: 1440, sh: 810, headY: 880, headSize: 50, subY: 962, subSize: 33, subW: 1560 }
  : { W: 1080, H: 1920, sx: 60, sy: 170, sw: 960, sh: 1300, headY: 1530, headSize: 52, subY: 1650, subSize: 38, subW: 960, portrait: true };

const ease = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const lerp = (a, b, p) => a + (b - a) * p;
const S = (name) => { if (!meta[name]) throw Error('no shot ' + name); return meta[name]; };
const R = (shot, key) => {
  if (key.includes('+')) {
    const rs = key.split('+').map((k) => R(shot, k));
    const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
    return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
  }
  const base = shot === 'result_copied' ? 'result' : shot;
  const r = S(shot).rects[key] || S(base).rects[key]; if (!r) throw Error(`no rect ${shot}.${key}`); return r;
};
// Camera {x, y, w}; height follows the screen's aspect. bias = where the target sits vertically (0 top, 1 bottom).
function cam(shot, key, w, bias = 0.5) {
  const s = S(shot);
  w = Math.min(w || s.w, s.w);
  const h = (w * LAYOUT.sh) / LAYOUT.sw;
  if (!key) return { x: (s.w - w) / 2, y: 0, w };
  const r = R(shot, key);
  const x = Math.max(0, Math.min(s.w - w, r.x + r.w / 2 - w / 2));
  const y = Math.max(0, Math.min(s.h - h, r.y + r.h / 2 - h * bias));
  return { x, y, w };
}
const center = (shot, key, fx = 0.5, fy = 0.5) => { const r = R(shot, key); return { x: r.x + r.w * fx, y: r.y + r.h * fy }; };

const LAND = () => ({
  S1: { dur: 7.5, card: 'hook', say: [['n1', 1.2]] },
  S2: { dur: 13.6, card: 'ctx', say: [['n2', 0.6]] },
  S3: { dur: 5.2, say: [['n3', 0.8]], head: [[0.8, 5.2, 'Leaseproof']],
    keys: [[0, 'home', cam('home', null, 1440)], [3.2, 'home', cam('home', 'h1+actions', 1180, 0.45)]],
    cursor: [[3.4, 4.8, 'home', 'upload', 0.5]] },
  S4: { dur: 9.4, say: [['n4', 0.3]], head: [[0.3, 9.2, 'Removed in your browser']],
    keys: [[0, 'busy', cam('busy', 'status+redacted', 1300, 0.5)], [2.0, 'busy', cam('busy', 'status+redacted', 920, 0.5)]],
    spot: [[2.4, 9.0, 'busy', 'redacted']] },
  S5: { dur: 10.2, say: [['n5', 0.6]], head: [[0.6, 5.2, '9 issues to fix · £780 at stake'], [5.4, 10, 'Quoted word for word, statute linked']],
    keys: [[0, 'result', cam('result', 'h1+stake+ok+jump', 1300, 0.4)], [4.6, 'result', cam('result', 'h1+stake+ok+jump', 1300, 0.4)], [6.2, 'result', cam('result', 'renew', 1220, 0.5)], [8.4, 'result', cam('result', 'clean', 1220, 0.5)]],
    spot: [[0.9, 4.4, 'result', 'h1+stake'], [6.6, 8.2, 'result', 'renew'], [8.6, 10, 'result', 'clean']] },
  S6: { dur: 15, say: [['n6', 0.3], ['n12', 5.6]], head: [[0.3, 14.8, 'Deposit cap: calculated from your rent']],
    keys: [[0, 'result', cam('result', 'clean', 1220, 0.5)], [1.0, 'result', cam('result', 'dep', 1220, 0.5)]],
    spot: [[1.6, 14.7, 'result', 'dep']] },
  S7: { dur: 9.6, say: [['n13', 0.5]], head: [[0.5, 9.4, 'Pets: tenants have the right to ask']],
    keys: [[0, 'result', cam('result', 'dep', 1220, 0.5)], [1.0, 'result', cam('result', 'pet', 1220, 0.5)], [9.3, 'result', cam('result', 'pet', 1220, 0.5)]],
    spot: [[1.6, 8.9, 'result', 'pet']] },
  S8: { dur: 7.2, say: [['n7', 0.3]], head: [[0.3, 7, 'Jump to any issue. Copy the email.']],
    keys: [[0, 'result', cam('result', 'jump', 1300, 0.5)], [2.4, 'result', cam('result', 'jump', 1300, 0.5)], [3.0, 'result', cam('result', 'email', 1150, 0.55)], [5.0, 'result_copied', cam('result', 'email', 1150, 0.55)]],
    spot: [[0.4, 2.3, 'result', 'jump'], [5.2, 7, 'result_copied', 'copy']],
    cursor: [[3.6, 4.95, 'result', 'copy', 0.5]] },
  S9: { dur: 10, say: [['n14', 0.4]], head: [[0.4, 9.8, 'Not legal advice. Free help, on every page.']],
    keys: [[0, 'result_copied', cam('result_copied', 'email', 1150, 0.55)], [1.0, 'result_copied', cam('result_copied', 'foot', 1150, 0.7)]],
    spot: [[1.6, 9.7, 'result_copied', 'foot']] },
  S10: { dur: 15.0, card: 'flow', say: [['n8', 0.6]], flowAt: [0.4, 0.9, 6.6] },
  S11: { dur: 16.8, card: 'nums', say: [['n9', 0.8]], numsAt: [6.8, 11.0, 14.0, 15.0] },
  S12: { dur: 6, card: 'duo', say: [['n10', 0.6]] },
  S13: { dur: 7.4, card: 'end', say: [['n11', 1.0]] },
});
const PORT = (L) => ({
  S1: L.S1,
  S3: { dur: 4.6, say: [['n3', 0.5]], head: [[0.5, 4.6, 'Leaseproof']],
    keys: [[0, 'm_home', cam('m_home', 'h1+actions', 390, 0.4)]], cursor: [[2.8, 4.2, 'm_home', 'actions', 0.2]] },
  S4: { dur: 9.0, say: [['n4', 0.3]], head: [[0.3, 8.8, 'Removed in your browser']],
    keys: [[0, 'm_busy', cam('m_busy', null, 390)]] },
  S5: { dur: 10.2, say: [['n5', 0.6]], head: [[0.6, 10.0, '9 issues · £780 at stake']],
    keys: [[0, 'm_result', cam('m_result', 'h1+stake', 390, 0.3)], [4.8, 'm_result', cam('m_result', 'h1+stake', 390, 0.3)], [6.2, 'm_result', cam('m_result', 'renew', 390, 0.5)]],
    spot: [[0.9, 4.6, 'm_result', 'h1+stake'], [6.6, 9.4, 'm_result', 'renew']] },
  S6: { dur: 5.6, say: [['n6', 0.3]], head: [[0.3, 5.4, 'Deposit cap: from your rent']],
    keys: [[0, 'm_result', cam('m_result', 'renew', 390, 0.5)], [0.8, 'm_result', cam('m_result', 'dep', 390, 0.5)]],
    spot: [[1.3, 5.4, 'm_result', 'dep']] },
  S11: L.S11,
  S13: L.S13,
});
const SCENES = MODE === 'landscape' ? LAND() : PORT({ S1: { dur: 7.5, card: 'hook', say: [['n1', 1.2]] }, S11: { dur: 16.8, card: 'nums', say: [['n9', 0.8]], numsAt: [6.8, 11.0, 14.0, 15.0] }, S13: { dur: 6.2, card: 'end', say: [['n11', 1.0]] } });
const ORDER = Object.keys(SCENES);

// Captions: split long lines into sentence chunks timed by length.
function chunks(text) {
  const parts = text.match(/[^.!?]+[.!?]+(\s|$)/g)?.map((s) => s.trim()) || [text];
  const out = [];
  for (const p of parts) {
    if (p.length <= (LAYOUT.portrait ? 60 : 95)) { out.push(p); continue; }
    const bits = p.split(/(?<=,)\s+/); let cur = '';
    for (const b of bits) { if (cur && (cur + ' ' + b).length > (LAYOUT.portrait ? 60 : 95)) { out.push(cur); cur = b; } else cur = cur ? cur + ' ' + b : b; }
    if (cur) out.push(cur);
  }
  return out;
}

const T = { keys: [], cursor: [], spot: [], head: [], say: [], cards: [], subs: [] };
let t0 = 0;
for (const id of ORDER) {
  const s = SCENES[id];
  for (const [t, shot, c] of s.keys || []) T.keys.push({ t: t0 + t, shot, cam: c });
  for (const [a, b, shot, key, fy] of s.cursor || []) T.cursor.push({ a: t0 + a, b: t0 + b, shot, key, fy });
  for (const [a, b, shot, key] of s.spot || []) T.spot.push({ a: t0 + a, b: t0 + b, shot, key });
  for (const [a, b, text] of s.head || []) T.head.push({ a: t0 + a, b: t0 + b, text });
  for (const [line, at] of s.say || []) {
    const a = t0 + at, d = wavDur(line), b = a + d;
    T.say.push({ id: line, a, b });
    const cs = chunks(CAP[line]); const tot = cs.reduce((n, c) => n + c.length, 0); let x = a;
    for (const c of cs) { const dd = (d * c.length) / tot; T.subs.push({ a: x, b: x + dd, text: c }); x += dd; }
  }
  if (s.card) T.cards.push({ a: t0, b: t0 + s.dur, card: s.card, scene: s });
  t0 += s.dur;
}
const END = t0;
for (const l of T.say) if (l.b > END - 0.5) throw Error('line runs past the end: ' + l.id);
T.say.sort((a, b) => a.a - b.a).forEach((l, i, arr) => { if (i && l.a < arr[i - 1].b + 0.15) throw Error('lines overlap: ' + arr[i - 1].id + ' ' + l.id); });
for (const id of ORDER) { const s = SCENES[id]; let a = 0; for (const [line, at] of s.say || []) a = Math.max(a, at + wavDur(line)); if (a > s.dur - 0.2) throw Error(`scene ${id}: speech ends at ${a.toFixed(2)} of ${s.dur}`); }

const win = (list, t, fade = 0.35) => {
  for (const w of list) if (t >= w.a && t < w.b) return { w, o: Math.min(1, (t - w.a) / fade, (w.b - t) / fade) };
  return null;
};
function stateAt(t) {
  const st = { cards: {}, t };
  const c = win(T.cards, t, 0.5);
  if (c) {
    st.cards[c.w.card] = c.w.a === 0 ? Math.min(1, (c.w.b - t) / 0.5) : c.o;
    if (c.w.b === END) st.cards[c.w.card] = Math.min(1, (t - c.w.a) / 0.6);
    st.lt = t - c.w.a; st.flowAt = c.w.scene.flowAt; st.numsAt = c.w.scene.numsAt;
    // While a card is fully opaque the screen is hidden; during its fades the screen shows through.
  }
  const K = T.keys;
  const opaque = c && st.cards[c.w.card] >= 1;
  if (!opaque) {
    let i = K.findIndex((k, j) => t >= k.t && (j === K.length - 1 || t < K[j + 1].t));
    if (i < 0) i = 0;
    const k = K[i], nx = K[i + 1];
    let camNow = k.cam;
    if (nx && nx.shot === k.shot || nx && (nx.shot === 'result_copied' && k.shot === 'result')) {
      const p = ease((t - k.t) / (nx.t - k.t));
      if (nx.shot === k.shot) camNow = { x: lerp(k.cam.x, nx.cam.x, p), y: lerp(k.cam.y, nx.cam.y, p), w: lerp(k.cam.w, nx.cam.w, p) };
    }
    const img = (shot, c2) => ({ src: `work/${MODE}/${shot}.png`, pw: S(shot).w, cam: c2, shot });
    st.cur = img(k.shot, camNow);
    if (i > 0 && K[i - 1].shot !== k.shot && t - k.t < 0.4) { st.prev = img(K[i - 1].shot, K[i - 1].cam); st.mix = ease((t - k.t) / 0.4); }
    const sp = win(T.spot, t, 0.4);
    if (sp && (sp.w.shot === k.shot || (sp.w.shot === 'result' && k.shot === 'result_copied') || (sp.w.shot === 'result_copied' && k.shot === 'result'))) st.spot = { ...R(sp.w.shot, sp.w.key), o: sp.o };
    const cu = T.cursor.find((w) => t >= w.a && t < w.b + 0.6);
    if (cu) {
      const target = center(cu.shot, cu.key, 0.5, cu.fy);
      const startC = { x: target.x + 260, y: target.y + 220 };
      const p = ease((t - cu.a) / (cu.b - cu.a - 0.25));
      st.cursor = { x: lerp(startC.x, target.x, p), y: lerp(startC.y, target.y, p), o: Math.min(1, (t - cu.a) / 0.25, (cu.b + 0.6 - t) / 0.3), press: t > cu.b - 0.15 && t < cu.b + 0.1 };
      if (t >= cu.b - 0.05 && t < cu.b + 0.45) st.ripple = { ...target, p: (t - cu.b + 0.05) / 0.5 };
    }
    const h = win(T.head, t, 0.45);
    if (h) st.head = { text: h.w.text, o: h.o };
  }
  const sub = T.subs.find((x) => t >= x.a - 0.05 && t < x.b + 0.2);
  if (sub) st.sub = sub.text;
  return st;
}

async function mixAudio(out) {
  const inputs = [], filters = [];
  T.say.forEach((l, n) => { inputs.push('-i', path.join(__dirname, 'audio_v2', l.id + '.wav')); filters.push(`[${n}:a]aresample=48000,adelay=${Math.round(l.a * 1000)}:all=1[v${n}]`); });
  const nv = T.say.length;
  filters.push(`${T.say.map((_, n) => `[v${n}]`).join('')}amix=inputs=${nv}:normalize=0,apad=whole_dur=${END},volume=1.6[narr]`);
  filters.push('[narr]asplit=2[narrA][narrK]');
  inputs.push('-i', path.join(__dirname, 'music/satie_gymnopedie1.ogg'), '-i', path.join(__dirname, 'music/grieg_morning_mood.flac'));
  const si = nv, gi = nv + 1;
  // Satie under the problem (hook + context), Grieg from the product reveal on.
  const switchAt = (SCENES.S2 ? SCENES.S1.dur + SCENES.S2.dur : SCENES.S1.dur) - 1.5;
  filters.push(`[${si}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${switchAt + 2.5},afade=t=in:d=1.0,afade=t=out:st=${switchAt}:d=2.5,volume=0.55[m1]`);
  filters.push(`[${gi}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${(END - switchAt).toFixed(2)},afade=t=in:d=2.0,afade=t=out:st=${(END - switchAt - 5).toFixed(2)}:d=5,adelay=${Math.round(switchAt * 1000)}:all=1,volume=0.5[m2]`);
  filters.push(`[m1][m2]amix=inputs=2:normalize=0,apad=whole_dur=${END}[music]`);
  filters.push('[music][narrK]sidechaincompress=threshold=0.02:ratio=5:attack=30:release=500[duck]');
  filters.push(`[narrA][duck]amix=inputs=2:normalize=0,atrim=0:${END},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[out]`);
  const r = spawnSync(FF, ['-y', '-v', 'error', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', out], { stdio: 'inherit' });
  if (r.status) throw Error('audio mix failed');
}

(async () => {
  console.log('END', END.toFixed(2));
  const from = Number(opt('from', 0)), to = Math.min(Number(opt('to', END)), END);
  const frames = opt('frames', null);
  const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: LAYOUT.W, height: LAYOUT.H }, deviceScaleFactor: SCALE });
  await page.goto('file://' + path.join(__dirname, 'stage.html'), { waitUntil: 'networkidle' });
  const imgs = { zh: 'work/landscape/result_zh.png', mob: 'work/portrait/m_result.png' };
  await page.evaluate(([l, i]) => window.setup(l, i), [LAYOUT, imgs]);
  if (frames) {
    for (const s of frames.split(',')) {
      await page.evaluate((st) => window.apply(st), stateAt(Number(s)));
      await page.screenshot({ path: path.join(WORK, `frame_${s}.png`) });
    }
    await browser.close();
    console.log('frames done');
    return;
  }
  const out = opt('out', path.join(WORK, 'film.mp4'));
  const silent = out.replace(/\.mp4$/, '_video.mp4');
  const enc = spawn(FF, ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${LAYOUT.W}:${LAYOUT.H}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
  const t1 = Date.now();
  for (let n = n0; n < n1; n++) {
    await page.evaluate((st) => window.apply(st), stateAt(n / FPS));
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once('drain', r));
    if (n % 300 === 0) console.log(`frame ${n}/${n1} ${((Date.now() - t1) / 1000).toFixed(0)}s`);
  }
  enc.stdin.end();
  await new Promise((r) => enc.on('close', r));
  await browser.close();
  const wav = out.replace(/\.mp4$/, '.wav');
  await mixAudio(wav);
  const ss = from > 0 ? ['-ss', String(from)] : [];
  const r = spawnSync(FF, ['-y', '-v', 'error', '-i', silent, ...ss, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
  if (r.status) throw Error('mux failed');
  fs.writeFileSync(path.join(WORK, 'timeline.json'), JSON.stringify({ END, say: T.say, subs: T.subs }, null, 1));
  console.log('done', out, 'END', END);
})().catch((e) => { console.error(e); process.exit(1); });
