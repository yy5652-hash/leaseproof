// Shared pieces: palette (Hokusai, see ../DESIGN.md), fonts, camera over real page screenshots,
// spotlight, cursor, captions. Camera technique adapted from video-shotcraft PageCam (CSS zoom, not scale).
import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { loadFont as loadSans } from '@remotion/google-fonts/PublicSans';
import { loadFont as loadSerif } from '@remotion/google-fonts/Newsreader';

export const SANS = loadSans('normal', { weights: ['400', '500', '600', '700', '800'], subsets: ['latin'] }).fontFamily;
export const SERIF = loadSerif('normal', { weights: ['400', '500'], subsets: ['latin'] }).fontFamily;

export const C = {
  night: '#0b1724', // Prussian-blue night, the darkest blue of the print
  night2: '#13253a',
  paper: '#f8f1df',
  ink: '#1d2f45',
  prussian: '#2b4a69',
  foam: '#c9d6dc',
  sky: '#8fb3d6',
  ochre: '#d4a35c',
  red: '#e07a5f', // vermilion lifted for dark ground
  redInk: '#a4412c',
  text: '#f3efe6',
  dim: '#9fb0bf',
};

export const FPS = 30;
export const f = (s: number) => Math.round(s * FPS);
export const EASE = Easing.bezier(0.33, 0, 0.15, 1); // camera
export const OUT = Easing.bezier(0, 0, 0.2, 1); // entrances: professional, no overshoot

/** 0..1 ramp between seconds a and b (absolute film time). */
export const useRamp = (a: number, b: number, ease = OUT) => {
  const fr = useCurrentFrame();
  return interpolate(fr, [f(a), f(b)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
};
/** Visible between a and b with fades of d seconds. */
export const useWindow = (a: number, b: number, d = 0.35) => {
  const fr = useCurrentFrame();
  return interpolate(fr, [f(a), f(a + d), f(b - d), f(b)], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
};

export type Key = { t: number; cx: number; cy: number; zoom: number; rx?: number; ry?: number };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const camAt = (keys: Key[], fr: number): Required<Key> => {
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (fr >= f(keys[i].t) && fr <= f(keys[i + 1].t)) { a = keys[i]; b = keys[i + 1]; break; }
  const t = f(a.t) === f(b.t) ? (fr >= f(b.t) ? 1 : 0) : interpolate(fr, [f(a.t), f(b.t)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });
  return { t: 0, cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), zoom: lerp(a.zoom, b.zoom, t), rx: lerp(a.rx ?? 0, b.rx ?? 0, t), ry: lerp(a.ry ?? 0, b.ry ?? 0, t) };
};

/** A real full-page screenshot (2x texture) floating as a sheet in the dark, seen by a 2.5D camera.
 *  Children are positioned in page CSS px. fy = screen y of the focal point (captions live below). */
export const Sheet: React.FC<{ src?: string; w: number; h: number; keys: Key[]; fy?: number; children?: React.ReactNode; dim?: number; sweep?: number }> = ({ src, w, h, keys, fy, children, dim = 0, sweep }) => {
  const fr = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const k = camAt(keys, fr);
  const FY = fy ?? height * 0.44;
  const FX = width / 2;
  return (
    <AbsoluteFill style={{ perspective: 2400, perspectiveOrigin: `${FX}px ${FY}px` }}>
      <div style={{
        position: 'absolute', width: w, height: h, zoom: k.zoom,
        transform: `translate(${FX / k.zoom - k.cx}px, ${FY / k.zoom - k.cy}px) rotateY(${k.ry}deg) rotateX(${k.rx}deg)`,
        transformOrigin: `${k.cx}px ${k.cy}px`, borderRadius: 6, overflow: 'hidden',
        boxShadow: '0 40px 120px rgba(0,0,0,0.55), 0 0 0 1px rgba(143,179,214,0.38), 0 0 70px rgba(143,179,214,0.16)',
      }}>
        {src ? <Img src={staticFile(src)} style={{ position: 'absolute', width: w, height: h }} /> : null}
        {children}
        {dim > 0 ? <div style={{ position: 'absolute', inset: 0, background: C.night, opacity: dim }} /> : null}
        {sweep !== undefined ? <GlassSweep at={sweep} /> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Spotlight in page space: everything but rect r is dimmed; HUD corner brackets lock on. */
export const Spot: React.FC<{ r: number[]; a: number; b: number; pad?: number }> = ({ r, a, b, pad = 14 }) => {
  const o = useWindow(a, b, 0.4);
  const lock = useRamp(a, a + 0.45);
  const g = 18 * (1 - lock); // brackets close in from outside
  const L = 22;
  const corner = (x: number, y: number, sx: number, sy: number) => (
    <div style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `scale(${sx}, ${sy})`, filter: 'drop-shadow(0 0 6px rgba(143,179,214,0.9))' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: L, height: 3, background: C.sky }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: 3, height: L, background: C.sky }} />
    </div>);
  const x0 = r[0] - pad - g, y0 = r[1] - pad - g, x1 = r[0] + r[2] + pad + g, y1 = r[1] + r[3] + pad + g;
  return (<>
    <div style={{ position: 'absolute', left: r[0] - pad, top: r[1] - pad, width: r[2] + pad * 2, height: r[3] + pad * 2, borderRadius: 10,
      boxShadow: `0 0 0 6000px rgba(11,23,36,${0.55 * o}), inset 0 0 40px rgba(143,179,214,${0.12 * o})` }} />
    <div style={{ position: 'absolute', inset: 0, opacity: o * lock }}>
      {corner(x0, y0, 1, 1)}{corner(x1, y0, -1, 1)}{corner(x0, y1, 1, -1)}{corner(x1, y1, -1, -1)}
    </div>
  </>);
};

/** A soft diagonal light band that crosses a glass surface once, starting at `at`. */
export const GlassSweep: React.FC<{ at: number; d?: number }> = ({ at, d = 1.3 }) => {
  const fr = useCurrentFrame();
  const p = interpolate(fr, [f(at), f(at + d)], [-0.4, 1.4], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.25, 1) });
  if (p <= -0.4 || p >= 1.4) return null;
  return <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'screen',
    background: `linear-gradient(115deg, transparent ${(p - 0.18) * 100}%, rgba(201,214,220,0.32) ${p * 100}%, transparent ${(p + 0.18) * 100}%)` }} />;
};

/** A horizontal scan line moving down a region (page space), the product "reading". */
export const ScanLine: React.FC<{ x: number; y0: number; y1: number; w: number; a: number; b: number }> = ({ x, y0, y1, w, a, b }) => {
  const fr = useCurrentFrame();
  const p = interpolate(fr, [f(a), f(b)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.4, 0, 0.6, 1) });
  const o = useWindow(a, b, 0.2);
  const y = y0 + (y1 - y0) * p;
  return (<div style={{ position: 'absolute', left: x, top: 0, width: w, height: 0, opacity: o, pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: y - 90, width: w, height: 90, background: 'linear-gradient(to bottom, rgba(143,179,214,0), rgba(143,179,214,0.22))' }} />
    <div style={{ position: 'absolute', left: 0, top: y - 1.5, width: w, height: 3, background: C.sky, boxShadow: '0 0 18px 4px rgba(143,179,214,0.75)' }} />
  </div>);
};

/** Full-frame light sweep used on the big cuts (a clean optical transition, no template wipe). */
export const LightCut: React.FC<{ at: number; d?: number }> = ({ at, d = 0.7 }) => {
  const fr = useCurrentFrame();
  const { width } = useVideoConfig();
  if (fr < f(at - d / 2) || fr > f(at + d / 2)) return null;
  const p = interpolate(fr, [f(at - d / 2), f(at + d / 2)], [0, 1], { easing: Easing.bezier(0.5, 0, 0.5, 1) });
  const x = -0.3 * width + 1.6 * width * p;
  const o = Math.sin(Math.PI * p);
  return <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen', opacity: o }}>
    <div style={{ position: 'absolute', left: x - 260, top: -200, width: 520, height: '160%', transform: 'rotate(12deg)',
      background: 'linear-gradient(90deg, transparent, rgba(143,179,214,0.18) 35%, rgba(243,239,230,0.55) 50%, rgba(143,179,214,0.18) 65%, transparent)' }} />
  </AbsoluteFill>;
};

/** Glow for the big numbers: soft light around bold type, like a lit display. */
export const GLOW = '0 0 36px rgba(143,179,214,0.38), 0 0 2px rgba(243,239,230,0.4)';

/** Pointer that travels to (x,y) in page space and clicks at time `click`. */
export const Cursor: React.FC<{ from: [number, number]; to: [number, number]; a: number; click: number; b: number }> = ({ from, to, a, click, b }) => {
  const fr = useCurrentFrame();
  const t = interpolate(fr, [f(a), f(click - 0.15)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.2, 1) });
  const vis = useWindow(a, b, 0.25);
  const press = interpolate(fr, [f(click - 0.08), f(click), f(click + 0.12)], [1, 0.86, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ring = interpolate(fr, [f(click), f(click + 0.5)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const x = lerp(from[0], to[0], t), y = lerp(from[1], to[1], t);
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: vis }}>
      {fr >= f(click) ? <div style={{ position: 'absolute', left: -24 * ring - 4, top: -24 * ring - 4, width: 48 * ring + 8, height: 48 * ring + 8, borderRadius: '50%', border: `2px solid ${C.prussian}`, opacity: 1 - ring }} /> : null}
      <svg width="26" height="34" viewBox="0 0 26 34" style={{ transform: `scale(${press})`, transformOrigin: '0 0', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }}>
        <path d="M1 1 L1 27 L8 20.5 L12.5 31 L17 29 L12.6 18.8 L22 18.8 Z" fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

export type Sub = { a: number; b: number; text: string };
/** Narration captions: one sentence piece at a time, large enough for a phone (Q11). */
export const Captions: React.FC<{ subs: Sub[]; size?: number; bottom?: number; maxW?: number; hide?: number[] }> = ({ subs, size = 56, bottom = 64, maxW = 1560, hide = [] }) => {
  const fr = useCurrentFrame();
  const t = fr / FPS;
  const s = subs.find((x) => t >= x.a - 0.05 && t < x.b + 0.25 && !hide.some((h) => Math.abs(h - x.a) < 0.05));
  const o = s ? interpolate(t, [s.a - 0.05, s.a + 0.12, s.b + 0.1, s.b + 0.25], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  const band = bottom + size * 2.5 + 90;
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', pointerEvents: 'none' }}>
      {/* A steady lower band, like a cinema subtitle zone: present the whole film, so nothing pops. */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: band, background: `linear-gradient(to top, rgba(8,16,26,0.93) 0%, rgba(8,16,26,0.88) ${Math.round(((bottom + size * 2.5) / band) * 100)}%, rgba(8,16,26,0))` }} />
      {s ? <div style={{ position: 'relative', marginBottom: bottom, maxWidth: maxW, textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: size, lineHeight: 1.22, color: C.text, opacity: o, textShadow: '0 2px 10px rgba(0,0,0,0.7)', textWrap: 'balance' as any }}>
        {s.text}
      </div> : null}
    </AbsoluteFill>
  );
};

/** Dark ground: vignette, a receding line grid (the floor of a holographic room) and a few slow motes. */
export const Ground: React.FC = () => {
  const fr = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const drift = (fr / FPS) * 24; // grid flows toward the viewer
  const motes = React.useMemo(() => {
    let s = 12345; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    return Array.from({ length: 34 }, () => ({ x: r(), y: r(), z: 0.3 + r() * 0.7, ph: r() * 6.28 }));
  }, []);
  const t = fr / FPS;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 38%, ${C.night2} 0%, ${C.night} 70%)`, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: -width * 0.5, width: width * 2, top: height * 0.56, height: height * 1.2,
        transform: 'perspective(700px) rotateX(74deg)', transformOrigin: '50% 0%',
        backgroundImage: `linear-gradient(rgba(143,179,214,0.22) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(143,179,214,0.22) 1.5px, transparent 1.5px)`,
        backgroundSize: '90px 90px', backgroundPosition: `0px ${drift}px`,
        maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.9) 30%, rgba(0,0,0,0.4) 80%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: height * 0.56 - 60, height: 120, background: 'radial-gradient(ellipse at 50% 50%, rgba(143,179,214,0.14), transparent 70%)' }} />
      {motes.map((m, i) => {
        const x = ((m.x + t * 0.004 * m.z) % 1) * width, y = (m.y * height + Math.sin(t * 0.3 + m.ph) * 14 * m.z);
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: 2 + 2 * m.z, height: 2 + 2 * m.z, borderRadius: '50%',
          background: C.foam, opacity: 0.12 + 0.22 * m.z * (0.6 + 0.4 * Math.sin(t * 0.8 + m.ph)), boxShadow: '0 0 6px rgba(201,214,220,0.6)' }} />;
      })}
    </AbsoluteFill>
  );
};
