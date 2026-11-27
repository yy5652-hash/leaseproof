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
export const Sheet: React.FC<{ src: string; w: number; h: number; keys: Key[]; fy?: number; children?: React.ReactNode; dim?: number }> = ({ src, w, h, keys, fy, children, dim = 0 }) => {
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
        boxShadow: '0 40px 120px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)',
      }}>
        {src ? <Img src={staticFile(src)} style={{ position: 'absolute', width: w, height: h }} /> : null}
        {children}
        {dim > 0 ? <div style={{ position: 'absolute', inset: 0, background: C.night, opacity: dim }} /> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Spotlight in page space: everything but rect r is dimmed. */
export const Spot: React.FC<{ r: number[]; a: number; b: number; pad?: number }> = ({ r, a, b, pad = 14 }) => {
  const o = useWindow(a, b, 0.4);
  return <div style={{
    position: 'absolute', left: r[0] - pad, top: r[1] - pad, width: r[2] + pad * 2, height: r[3] + pad * 2, borderRadius: 10,
    boxShadow: `0 0 0 6000px rgba(11,23,36,${0.5 * o})`, outline: `2px solid rgba(43,74,105,${0.9 * o})`,
  }} />;
};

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

/** Dark ground with a faint vignette; never pure flat black. */
export const Ground: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${C.night2} 0%, ${C.night} 70%)` }} />
);
