// Landscape film, 1920x1080, 132.9 s. Times are absolute seconds on the narration timeline
// (public/timeline.json, produced with the voiced narration; the mixed track is public/film.wav).
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame, Easing } from 'remotion';
import { C, SANS, SERIF, f, FPS, Sheet, Spot, Cursor, Captions, Ground, useRamp, useWindow, Key, Sub, ScanLine, LightCut, GLOW } from './kit';
import timeline from '../public/timeline.json';
import shots from '../public/shots.json';

const R = (shot: string, k: string) => { const r = (shots as any).shots[shot].rects[k]; return [r.x, r.y, r.w, r.h]; };
const H = (shot: string) => (shots as any).shots[shot].h as number;
const ctr = (shot: string, k: string) => { const [x, y, w, h] = R(shot, k); return { cx: x + w / 2, cy: y + h / 2 }; };

/** A scene: a window of film time with a short crossfade at each end. */
export const Scene: React.FC<{ a: number; b: number; children: React.ReactNode; fadeIn?: number; fadeOut?: number }> = ({ a, b: b0, children, fadeIn = 0.4, fadeOut = 0.01 }) => {
  const b = fadeOut < 0.05 ? b0 + 0.5 : b0; // stay opaque under the next scene's fade-in: no dip to the ground
  const fr = useCurrentFrame();
  const A = f(a), B = f(b), A2 = Math.max(A + 1, f(a + fadeIn)), B2 = Math.min(B - 1, f(b - fadeOut));
  const o = interpolate(fr, [A, A2, B2, B], [fadeIn < 0.05 ? 1 : 0, 1, 1, fadeOut < 0.05 ? 1 : 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (fr < f(a) || fr > f(b)) return null;
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

// ---------------------------------------------------------------- S1 hook: the lease itself
const LEASE = [
  ['h', 'ASSURED TENANCY AGREEMENT'],
  ['p', 'This agreement is made on 1 September 2026 between Harbour Lettings Ltd ("the Landlord") and the Tenant.'],
  ['s', '1. The Property'], ['p', '1.1 The Landlord lets to the Tenant the property known as Flat 4, 27 Camden Road, London.'],
  ['s', '2. Term'], ['p', '2.1 The tenancy shall be for a fixed term of 12 months starting on 1 September 2026.'],
  ['s', '3. Rent'], ['p', '3.1 The Rent is £1,300 per calendar month payable in advance on the 1st day of each month.'],
  ['s', '4. Deposit'], ['x', ''], ['p', '4.2 The Landlord will protect the deposit in a government authorised scheme within 30 days of receipt.'],
  ['s', '5. Payments'], ['p', '5.1 The Tenant shall pay a renewal fee of £180 upon any extension of this Agreement.'],
  ['p', '5.2 A professional cleaning charge of £250 shall be payable by the Tenant at the end of the tenancy.'],
];
export const LeasePaper: React.FC = () => {
  const line = useRamp(2.0, 3.4, Easing.bezier(0.6, 0, 0.3, 1));
  const note = useRamp(3.3, 4.0);
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1000, height: 1300, background: C.paper, padding: '90px 100px', boxSizing: 'border-box', fontFamily: SERIF, color: '#1b2430', fontSize: 25, lineHeight: 1.5 }}>
      {LEASE.map(([k, t], i) => k === 'h' ? <div key={i} style={{ textAlign: 'center', fontSize: 30, letterSpacing: '0.06em', fontWeight: 500, marginBottom: 26 }}>{t}</div>
        : k === 's' ? <div key={i} style={{ fontWeight: 500, fontSize: 26, margin: '22px 0 4px' }}>{t}</div>
        : k === 'x' ? (
          <div key={i} style={{ position: 'relative', margin: '0 0 56px' }}>
            4.1 A deposit equal to <span style={{ position: 'relative' }}>six (6) weeks’ rent
              <span style={{ position: 'absolute', left: 0, bottom: -3, height: 3, width: `${line * 100}%`, background: C.redInk }} /></span> shall be paid on signing.
            <div style={{ position: 'absolute', left: 34, top: 44, opacity: note, transform: `translateY(${(1 - note) * 8}px)`, fontFamily: SANS, fontSize: 22, fontWeight: 600, color: C.redInk, whiteSpace: 'nowrap' }}>
              Over the legal cap of five weeks
            </div>
          </div>)
        : <p key={i} style={{ margin: '0 0 8px' }}>{t}</p>)}
    </div>
  );
};
const S1: React.FC = () => {
  const keys: Key[] = [{ t: 0, cx: 500, cy: 520, zoom: 0.92, rx: 22, ry: -14 }, { t: 2.2, cx: 420, cy: 640, zoom: 1.55, rx: 8, ry: -6 }, { t: 7.5, cx: 430, cy: 650, zoom: 1.7, rx: 4, ry: -3 }];
  return <Scene a={0} b={7.5} fadeIn={0.6}><Ground /><Sheet src="" w={1000} h={1300} keys={keys} fy={470}><LeasePaper /><ScanLine x={0} y0={60} y1={720} w={1000} a={0.3} b={2.0} /></Sheet></Scene>;
};

// ---------------------------------------------------------------- S2 context: the Great Wave
const S2: React.FC = () => {
  const fr = useCurrentFrame();
  const k = interpolate(fr, [f(7.1), f(21.1)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const date = useWindow(12.1, 20.9, 0.5);
  const up = useRamp(12.1, 12.9);
  return (
    <Scene a={7.1} b={21.1} fadeIn={0.8}>
      <AbsoluteFill style={{ background: C.night, overflow: 'hidden' }}>
        <Img src={staticFile('wave.jpg')} style={{ position: 'absolute', width: 1920 * 1.02, left: -20, top: -150, transform: `scale(${1 + 0.16 * k}) translate(${-40 * k}px, ${-30 * k}px)`, transformOrigin: '72% 62%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(11,23,36,0.86) 0%, rgba(11,23,36,0.55) 38%, rgba(11,23,36,0) 62%)' }} />
        <div style={{ position: 'absolute', left: 140, top: 250, opacity: date, transform: `translateY(${(1 - up) * 16}px)` }}>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 150, color: C.text, lineHeight: 1, textShadow: GLOW }}>1 May 2026</div>
          <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 46, color: C.foam, marginTop: 26, width: 760, lineHeight: 1.25 }}>England’s Renters’ Rights Act takes effect.</div>
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

// ---------------------------------------------------------------- S3 the product
const S3: React.FC = () => {
  const keys: Key[] = [{ t: 21.1, cx: 720, cy: 560, zoom: 0.95, rx: 16, ry: 18 }, { t: 23.4, cx: 720, cy: 450, zoom: 1.45, rx: 0, ry: 0 }, { t: 26.3, cx: 700, cy: 470, zoom: 1.55 }];
  const up = R('home', 'upload');
  return <Scene a={21.1} b={26.5}><Ground /><Sheet src="home.png" w={1440} h={H('home')} keys={keys} sweep={21.5}>
    <Cursor from={[960, 720]} to={[up[0] + 30, up[1] + 26]} a={23.8} click={25.4} b={26.4} />
  </Sheet></Scene>;
};

// ---------------------------------------------------------------- S4 redaction in the browser
const S4: React.FC = () => {
  const c = ctr('busy', 'redacted');
  const keys: Key[] = [{ t: 26.3, cx: 720, cy: 420, zoom: 1.2 }, { t: 28.6, cx: c.cx, cy: c.cy + 90, zoom: 1.75 }, { t: 35.7, cx: c.cx, cy: c.cy + 100, zoom: 1.85 }];
  return <Scene a={26.3} b={35.9}><Ground /><Sheet src="busy.png" w={1440} h={H('busy')} keys={keys}><Spot r={R('busy', 'redacted')} a={28.8} b={35.6} />
    <ScanLine x={R('busy', 'redacted')[0] - 14} w={R('busy', 'redacted')[2] + 28} y0={R('busy', 'redacted')[1] - 10} y1={R('busy', 'redacted')[1] + R('busy', 'redacted')[3] + 10} a={29.2} b={31.4} />
    <ScanLine x={R('busy', 'redacted')[0] - 14} w={R('busy', 'redacted')[2] + 28} y0={R('busy', 'redacted')[1] - 10} y1={R('busy', 'redacted')[1] + R('busy', 'redacted')[3] + 10} a={31.6} b={33.8} /></Sheet></Scene>;
};

// ---------------------------------------------------------------- S5-S9 the result page, one long take
const LONG: Key[] = (() => {
  const renew = ctr('result', 'renew'), dep = ctr('result_dep', 'dep'), card = ctr('result_dep', 'card'), verdict = ctr('result', 'verdict');
  return [
    { t: 35.7, cx: 720, cy: 560, zoom: 0.95, rx: 12, ry: 0 },
    { t: 37.4, cx: verdict.cx - 40, cy: verdict.cy, zoom: 1.75 },
    { t: 41.4, cx: verdict.cx - 40, cy: verdict.cy + 6, zoom: 1.78 },
    { t: 42.6, cx: 500, cy: renew.cy + 18, zoom: 1.55, ry: -5 },
    { t: 45.6, cx: 500, cy: renew.cy + 18, zoom: 1.58, ry: -5 },
    { t: 47.0, cx: dep.cx + 40, cy: dep.cy + 10, zoom: 1.7, ry: 0 },
    { t: 48.2, cx: dep.cx + 40, cy: dep.cy + 10, zoom: 1.72, ry: 0 },
    { t: 49.4, cx: card.cx - 20, cy: card.cy + 20, zoom: 1.85, ry: -4 },
    { t: 60.6, cx: card.cx - 20, cy: card.cy + 24, zoom: 1.9, ry: -2 },
  ];
})();
// The pet clause: the line and its finding card sit side by side once the highlight is clicked.
const PETK: Key[] = (() => {
  const pet = ctr('result_pet', 'pet'), card = ctr('result_pet', 'card');
  const cx = (pet.cx + card.cx) / 2 + 20, cy = (pet.cy + card.cy) / 2;
  return [{ t: 60.4, cx, cy: cy + 80, zoom: 1.1, ry: 8 }, { t: 62.4, cx, cy, zoom: 1.4, ry: 0 }, { t: 70.4, cx, cy: cy + 6, zoom: 1.46, ry: -3 }];
})();
const DepMath: React.FC = () => {
  const o = useWindow(51.3, 60.9, 0.5);
  const l1 = useRamp(51.5, 52.1), l2 = useRamp(55.3, 55.9), l3 = useRamp(57.4, 58.1);
  const row = (v: number, label: string, val: string, col: string, size: number) => (
    <div style={{ opacity: v, transform: `translateY(${(1 - v) * 14}px)`, display: 'flex', alignItems: 'baseline', gap: 36, marginBottom: 26 }}>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 50, color: C.foam, width: 640, textAlign: 'right' }}>{label}</div>
      <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: size, color: col, fontVariantNumeric: 'tabular-nums', textShadow: col === C.ochre ? '0 0 40px rgba(212,163,92,0.45)' : GLOW }}>{val}</div>
    </div>);
  return (
    <AbsoluteFill style={{ opacity: o, justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(11,23,36,0.86)' }} />
      <div style={{ position: 'relative', marginTop: -120 }}>
        {row(l1, 'Six weeks’ rent', '£1,800', C.text, 120)}
        {row(l2, 'Legal limit, five weeks', '£1,500', C.text, 120)}
        {row(l3, 'Too much', '£300', C.ochre, 180)}
      </div>
    </AbsoluteFill>
  );
};
const S5to7: React.FC = () => {
  const fr = useCurrentFrame();
  return (<>
    <Scene a={35.7} b={61.0}>
      <Ground />
      <Sheet src={fr >= f(46.6) ? 'result_dep.png' : 'result.png'} w={1440} h={H('result')} keys={LONG} sweep={36.1}>
        <Spot r={R('result', 'verdict')} a={37.0} b={41.6} pad={6} />
        <Spot r={R('result', 'renew')} a={42.8} b={44.2} pad={8} />
        <Spot r={R('result', 'clean')} a={44.4} b={45.9} pad={8} />
        <Spot r={R('result_dep', 'dep')} a={46.8} b={48.6} pad={8} />
        <Spot r={R('result_dep', 'card')} a={48.6} b={51.4} pad={6} />
      </Sheet>
      <DepMath />
    </Scene>
    <Scene a={60.4} b={70.6} fadeIn={0.6}>
      <Ground />
      <Sheet src="result_pet.png" w={1440} h={H('result_pet')} keys={PETK}>
        <Spot r={R('result_pet', 'pet')} a={62.4} b={65.6} pad={8} />
        <Spot r={R('result_pet', 'card')} a={65.8} b={70.3} pad={6} />
      </Sheet>
    </Scene>
  </>);
};
const S8: React.FC = () => {
  const j = ctr('result', 'cards'), e = ctr('result', 'email'), cp = R('result', 'copy');
  const keys: Key[] = [{ t: 70.5, cx: j.cx - 60, cy: j.cy - 120, zoom: 1.2, ry: -8 }, { t: 71.8, cx: j.cx - 60, cy: j.cy - 140, zoom: 1.3 }, { t: 72.8, cx: j.cx - 60, cy: j.cy - 140, zoom: 1.32 }];
  const keys2: Key[] = [{ t: 73.0, cx: e.cx + 120, cy: e.cy - 40, zoom: 1.25, ry: -8 }, { t: 74.4, cx: e.cx + 120, cy: e.cy + 40, zoom: 1.4, ry: 0 }, { t: 77.7, cx: e.cx + 120, cy: e.cy + 60, zoom: 1.42 }];
  const fr = useCurrentFrame();
  return (<>
    <Scene a={70.5} b={73.2}><Ground /><Sheet src="result.png" w={1440} h={H('result')} keys={keys}><Spot r={R('result', 'cards')} a={70.8} b={73.0} pad={6} /></Sheet></Scene>
    <Scene a={72.9} b={78.0}><Ground />
      <Sheet src={fr >= f(75.0) ? 'result_copied.png' : 'result.png'} w={1440} h={H('result')} keys={keys2}>
        <Cursor from={[700, 1780]} to={[cp[0] + 60, cp[1] + 26]} a={73.6} click={75.0} b={77.6} />
      </Sheet>
    </Scene>
  </>);
};
const S9: React.FC = () => {
  const e = ctr('result', 'email'), ft = ctr('result', 'foot');
  const keys: Key[] = [{ t: 77.7, cx: e.cx + 120, cy: e.cy + 60 + 45 / 1.42, zoom: 1.42 }, { t: 79.2, cx: ft.cx - 120, cy: ft.cy - 40, zoom: 1.45, rx: 10 }, { t: 87.7, cx: ft.cx - 120, cy: ft.cy - 30, zoom: 1.52, rx: 6 }];
  return <Scene a={77.7} b={87.9} fadeIn={0.01}><Ground /><Sheet src="result_copied.png" w={1440} h={H('result')} keys={keys} fy={430}><Spot r={R('result', 'foot')} a={79.4} b={87.6} /></Sheet></Scene>;
};

// ---------------------------------------------------------------- S10 how it works
import rules from '../../app/src/rules.json';
const RuleWall: React.FC = () => {
  const fr = useCurrentFrame();
  const list = (rules as any[]).map((r) => r.title.replace(/\s*\(ADDED\)/, ''));
  const y = interpolate(fr, [f(87.7), f(94)], [60, -260], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', right: 120, top: 0, width: 760, height: 1080, overflow: 'hidden', maskImage: 'linear-gradient(to bottom, transparent, black 18%, black 70%, transparent)' }}>
      <div style={{ transform: `translateY(${y}px)` }}>
        {list.map((t, i) => <div key={i} style={{ fontFamily: SANS, fontSize: 30, lineHeight: 1.65, color: C.dim }}>{t}</div>)}
      </div>
    </div>
  );
};
const S10: React.FC = () => {
  const a = useWindow(88.0, 93.8, 0.45), b = useWindow(93.6, 98.2, 0.45), c = useWindow(98.0, 102.7, 0.45);
  const n = useRamp(88.3, 89.1);
  const dep = R('result', 'dep');
  const qk: Key[] = [{ t: 93.6, cx: dep[0] + dep[2] / 2 - 30, cy: dep[1] + 30, zoom: 1.9, ry: 12 }, { t: 98.4, cx: dep[0] + dep[2] / 2, cy: dep[1] + 36, zoom: 2.05, ry: 4 }];
  return (
    <Scene a={87.7} b={102.9}>
      <Ground />
      <AbsoluteFill style={{ opacity: a }}>
        <RuleWall />
        <div style={{ position: 'absolute', left: 150, top: 230 }}>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 260, color: C.text, lineHeight: 1, opacity: n, textShadow: GLOW }}>28</div>
          <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 50, color: C.foam, width: 720, lineHeight: 1.2, marginTop: 20 }}>rules for England and New York City, each tied to its statute</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: b }}>
        <Sheet src="result.png" w={1440} h={H('result')} keys={qk} fy={420} />

      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: c, justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ fontFamily: SERIF, fontSize: 64, color: C.dim, textDecoration: `line-through ${C.red} 4px`, marginBottom: 40 }}>“The Tenant waives all rights …”</div>
        <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 70, color: C.text, width: 1300, textAlign: 'center', lineHeight: 1.2 }}>A quote that isn’t in your lease never reaches you.</div>
      </AbsoluteFill>
    </Scene>
  );
};

// ---------------------------------------------------------------- S11 the test
export const Roll: React.FC<{ to: number; a: number; d?: number }> = ({ to, a, d = 1.1 }) => {
  const t = useRamp(a, a + d, Easing.bezier(0.2, 0, 0.1, 1));
  return <>{Math.round(to * t).toLocaleString('en-GB')}</>;
};
const S11: React.FC = () => {
  const intro = useWindow(103.3, 110.2, 0.45);
  const g = useWindow(110.0, 119.6, 0.4);
  const c1 = useRamp(110.3, 110.9), c2 = useRamp(113.6, 114.2), c3 = useRamp(116.5, 117.1);
  const row = (v: number, big: React.ReactNode, label: string) => (
    <div style={{ opacity: v, transform: `translateY(${(1 - v) * 16}px)`, display: 'flex', alignItems: 'baseline', gap: 40, marginBottom: 34 }}>
      <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 160, color: C.text, lineHeight: 1, width: 900, textAlign: 'right', fontVariantNumeric: 'tabular-nums', textShadow: GLOW }}>{big}</div>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 48, color: C.foam }}>{label}</div>
    </div>);
  return (
    <Scene a={102.7} b={119.7}>
      <Ground />
      <AbsoluteFill style={{ opacity: intro, justifyContent: 'center', paddingLeft: 180 }}>
        <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 240, color: C.text, lineHeight: 1, marginTop: -120, textShadow: GLOW }}><Roll to={60} a={103.5} /></div>
        <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 52, color: C.foam, marginTop: 24, width: 1100, lineHeight: 1.25 }}>test leases, built from clause wordings written by a different AI model</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: g, justifyContent: 'center', alignItems: 'center', marginTop: -90 }}><div style={{ width: 1560 }}>
        {row(c1, <><Roll to={289} a={110.3} /><span style={{ color: C.dim, fontWeight: 600 }}> / 301</span></>, 'unlawful clauses found')}
        {row(c2, <><span>0</span><span style={{ color: C.dim, fontWeight: 600 }}> / 1,079</span></>, 'lawful clauses flagged')}
        {row(c3, '0', 'invented quotes')}
      </div></AbsoluteFill>
    </Scene>
  );
};

// ---------------------------------------------------------------- S12 two languages, two screens
const S12: React.FC = () => {
  const fr = useCurrentFrame();
  const t = interpolate(fr, [f(119.5), f(125.5)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const zk: Key[] = [{ t: 119.5, cx: 720, cy: 420, zoom: 0.78, ry: 16, rx: 4 }, { t: 125.5, cx: 720, cy: 430, zoom: 0.84, ry: 12, rx: 3 }];
  return (
    <Scene a={119.5} b={125.7}>
      <Ground />
      <AbsoluteFill style={{ left: -380 }}><Sheet src="result_zh.png" w={1440} h={H('result_zh')} keys={zk} fy={520} sweep={119.9} /></AbsoluteFill>
      <div style={{ position: 'absolute', left: 1360, top: 110 - 20 * t, width: 390, height: 844, transform: `perspective(2000px) rotateY(${-14 + 4 * t}deg) scale(0.98)`, borderRadius: 44, overflow: 'hidden', border: '12px solid #0f1a26', boxShadow: '0 40px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)' }}>
        <Img src={staticFile('p/m_result.png')} style={{ width: 390 }} />
      </div>
    </Scene>
  );
};

// ---------------------------------------------------------------- S13 end
const S13: React.FC = () => {
  const w = useRamp(126.3, 127.2), l = useRamp(127.3, 128.0), u = useRamp(128.4, 129.2);
  return (
    <Scene a={125.5} b={132.9} fadeOut={0.01}>
      <AbsoluteFill style={{ background: C.night, overflow: 'hidden' }}>
        <Img src={staticFile('wave.jpg')} style={{ position: 'absolute', width: 1960, left: -20, top: -160, opacity: 0.28 }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, rgba(11,23,36,0.55), rgba(11,23,36,0.92) 75%)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', marginTop: -90 }}>
        <div style={{ opacity: w, transform: `translateY(${(1 - w) * 14}px)`, fontFamily: SERIF, fontWeight: 500, fontSize: 150, color: C.text, textShadow: GLOW }}>Leaseproof</div>
        <div style={{ opacity: l, fontFamily: SANS, fontWeight: 500, fontSize: 54, color: C.foam, marginTop: 8 }}>Read your lease before you sign it.</div>
        <div style={{ opacity: u, fontFamily: SANS, fontWeight: 600, fontSize: 40, color: C.sky, marginTop: 56 }}>leaseproof.43-160-214-187.sslip.io</div>
        <div style={{ opacity: u, fontFamily: SANS, fontSize: 24, color: C.dim, marginTop: 70, textAlign: 'center', lineHeight: 1.5 }}>
          In the product: Google Gemini (free tier), on text with personal details removed in the browser.<br />
          Art: Katsushika Hokusai, Under the Wave off Kanagawa, c. 1830–32. The Met, public domain. Music: original score made for this film; sound effects from Mixkit.
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

export const Land: React.FC = () => (
  <AbsoluteFill style={{ background: C.night }}>
    <S1 /><S2 /><S3 /><S4 /><S5to7 /><S8 /><S9 /><S10 /><S11 /><S12 /><S13 />
    {[21.1, 35.7, 87.7, 102.7, 125.5].map((t) => <LightCut key={t} at={t} />)}
    <Captions subs={(timeline as any).subs as Sub[]} hide={[98.07]} />
    <Audio src={staticFile('film.wav')} />
  </AbsoluteFill>
);
export const LAND_FRAMES = Math.round(132.9 * FPS);
