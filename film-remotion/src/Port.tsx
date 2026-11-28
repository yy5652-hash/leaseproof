// Portrait cut, 1080x1920, 59.9 s, on the portrait narration timeline (public/p/timeline.json + p/film.wav).
import React from 'react';
import { AbsoluteFill, Audio, Img, staticFile, useCurrentFrame, interpolate } from 'remotion';
import { C, SANS, SERIF, f, FPS, Sheet, Spot, Cursor, Captions, Ground, useRamp, useWindow, Key, Sub, ScanLine, LightCut, GLOW } from './kit';
import { Scene, LeasePaper, Roll } from './Land';
import timeline from '../public/p/timeline.json';
import shots from '../public/p/shots.json';

const R = (shot: string, k: string) => { const r = (shots as any).shots[shot].rects[k]; return [r.x, r.y, r.w, r.h]; };
const H = (shot: string) => (shots as any).shots[shot].h as number;
const ctr = (shot: string, k: string) => { const [x, y, w, h] = R(shot, k); return { cx: x + w / 2, cy: y + h / 2 }; };
const Z = 2.6;

const P1: React.FC = () => {
  const keys: Key[] = [{ t: 0, cx: 500, cy: 560, zoom: 0.78, rx: 20, ry: -12 }, { t: 2.2, cx: 360, cy: 650, zoom: 1.45, rx: 6, ry: -4 }, { t: 7.5, cx: 370, cy: 660, zoom: 1.55, rx: 3, ry: -2 }];
  return <Scene a={0} b={7.5} fadeIn={0.6}><Ground /><Sheet src="" w={1000} h={1300} keys={keys} fy={800}><LeasePaper /><ScanLine x={0} y0={60} y1={720} w={1000} a={0.3} b={2.0} /></Sheet></Scene>;
};
const P3: React.FC = () => {
  const a = R('m_home', 'upload');
  const keys: Key[] = [{ t: 7.5, cx: 195, cy: 380, zoom: 2.0, rx: 14, ry: 14 }, { t: 9.4, cx: 195, cy: 470, zoom: Z }, { t: 12.3, cx: 195, cy: 475, zoom: Z + 0.05 }];
  return <Scene a={7.5} b={12.4}><Ground /><Sheet src="p/m_home.png" w={390} h={H('m_home')} keys={keys} fy={760} sweep={7.9}>
    <Cursor from={[260, 470]} to={[a[0] + 20, a[1] + 24]} a={9.8} click={11.3} b={12.3} />
  </Sheet></Scene>;
};
const P4: React.FC = () => {
  const c = ctr('m_busy', 'redacted');
  const keys: Key[] = [{ t: 12.1, cx: 195, cy: 300, zoom: Z }, { t: 13.8, cx: c.cx, cy: c.cy + 70, zoom: 2.2 }, { t: 21.3, cx: c.cx, cy: c.cy + 80, zoom: 2.25 }];
  return <Scene a={12.1} b={21.4}><Ground /><Sheet src="p/m_busy.png" w={390} h={H('m_busy')} keys={keys} fy={760}><Spot r={R('m_busy', 'redacted')} a={14.0} b={21.0} pad={8} />
    <ScanLine x={R('m_busy', 'redacted')[0] - 8} w={R('m_busy', 'redacted')[2] + 16} y0={R('m_busy', 'redacted')[1] - 6} y1={R('m_busy', 'redacted')[1] + R('m_busy', 'redacted')[3] + 6} a={14.6} b={16.8} /></Sheet></Scene>;
};
const P5: React.FC = () => {
  const top = ctr('m_result', 'stake'), renew = ctr('m_result', 'renew'), dep = ctr('m_result', 'dep');
  const keys: Key[] = [
    { t: 21.1, cx: 195, cy: top.cy + 40, zoom: 2.2, rx: 10 }, { t: 22.6, cx: 195, cy: top.cy + 60, zoom: Z }, { t: 26.6, cx: 195, cy: top.cy + 60, zoom: Z },
    { t: 27.8, cx: 195, cy: renew.cy, zoom: Z, ry: -5 }, { t: 31.2, cx: 195, cy: renew.cy, zoom: Z, ry: -2 },
    { t: 32.4, cx: 195, cy: dep.cy, zoom: Z }, { t: 37.1, cx: 195, cy: dep.cy, zoom: Z + 0.08 },
  ];
  return <Scene a={21.1} b={37.1}><Ground /><Sheet src="p/m_result.png" w={390} h={H('m_result')} keys={keys} fy={760} sweep={21.5}>
    <Spot r={R('m_result', 'h1').map((v, i) => i === 3 ? v + 46 : v)} a={22.0} b={26.6} pad={8} />
    <Spot r={R('m_result', 'renew')} a={28.0} b={31.2} pad={8} />
    <Spot r={R('m_result', 'dep')} a={32.6} b={36.9} pad={8} />
  </Sheet></Scene>;
};
const P11: React.FC = () => {
  const intro = useWindow(37.5, 44.4, 0.45), g = useWindow(44.2, 53.9, 0.4);
  const c1 = useRamp(44.5, 45.1), c2 = useRamp(47.7, 48.3), c3 = useRamp(50.7, 51.3);
  const block = (v: number, big: React.ReactNode, label: string) => (
    <div style={{ opacity: v, transform: `translateY(${(1 - v) * 16}px)`, marginBottom: 56, textAlign: 'center' }}>
      <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 150, color: C.text, lineHeight: 1, fontVariantNumeric: 'tabular-nums', textShadow: GLOW }}>{big}</div>
      <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 50, color: C.foam, marginTop: 12 }}>{label}</div>
    </div>);
  return (
    <Scene a={36.9} b={53.9}>
      <Ground />
      <AbsoluteFill style={{ opacity: intro, justifyContent: 'center', alignItems: 'center', marginTop: -200 }}>
        <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 280, color: C.text, lineHeight: 1, textShadow: GLOW }}><Roll to={60} a={37.7} /></div>
        <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 54, color: C.foam, marginTop: 24, width: 860, textAlign: 'center', lineHeight: 1.25 }}>test leases, built from clause wordings written by a different AI model</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: g, justifyContent: 'center', alignItems: 'center', marginTop: -220 }}>
        {block(c1, <><Roll to={289} a={44.5} /><span style={{ color: C.dim, fontWeight: 600 }}> / 301</span></>, 'unlawful clauses found')}
        {block(c2, <>0<span style={{ color: C.dim, fontWeight: 600 }}> / 1,079</span></>, 'lawful clauses flagged')}
        {block(c3, '0', 'invented quotes')}
      </AbsoluteFill>
    </Scene>
  );
};
const P13: React.FC = () => {
  const w = useRamp(54.5, 55.4), l = useRamp(55.5, 56.2), u = useRamp(56.6, 57.4);
  return (
    <Scene a={53.7} b={59.9} fadeOut={0.01}>
      <AbsoluteFill style={{ background: C.night, overflow: 'hidden' }}>
        <Img src={staticFile('wave.jpg')} style={{ position: 'absolute', height: 1920, left: -900, top: 0, opacity: 0.3 }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 42%, rgba(11,23,36,0.5), rgba(11,23,36,0.92) 75%)' }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', marginTop: -220 }}>
        <div style={{ opacity: w, fontFamily: SERIF, fontWeight: 500, fontSize: 140, color: C.text, textShadow: GLOW }}>Leaseproof</div>
        <div style={{ opacity: l, fontFamily: SANS, fontWeight: 500, fontSize: 52, color: C.foam, marginTop: 8, width: 800, textAlign: 'center', lineHeight: 1.25 }}>Read your lease before you sign it.</div>
        <div style={{ opacity: u, fontFamily: SANS, fontWeight: 600, fontSize: 38, color: C.sky, marginTop: 60 }}>leaseproof.43-160-214-187.sslip.io</div>
        <div style={{ opacity: u, fontFamily: SANS, fontSize: 32, color: C.dim, marginTop: 60, textAlign: 'center', lineHeight: 1.45, width: 900 }}>
          Art: Hokusai, The Great Wave, The Met.<br />Music: original score; effects from Mixkit.
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

export const Port: React.FC = () => (
  <AbsoluteFill style={{ background: C.night }}>
    <P1 /><P3 /><P4 /><P5 /><P11 /><P13 />
    {[7.5, 21.1, 36.9, 53.7].map((t) => <LightCut key={t} at={t} />)}
    <Captions subs={(timeline as any).subs as Sub[]} size={68} bottom={150} maxW={960} />
    <Audio src={staticFile('p/film.wav')} />
  </AbsoluteFill>
);
export const PORT_FRAMES = Math.round(59.9 * FPS);
