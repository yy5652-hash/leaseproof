"""Original sci-fi score for the Leaseproof film, synthesised here (no third-party music).

Pads, pulse bass, arpeggio, FM bells, risers and sub hits are generated in numpy and placed on
the film's own scene times, so every reveal lands on a musical accent. A few Mixkit sound
effects (Mixkit Sound Effects Free License, see ../../film/Leaseproof_*_音乐清单.md) are layered
on cuts. Narration is mixed on top with gentle ducking (music stays audible under the voice).

usage: python3 score.py land|port
"""
import json, subprocess, sys, os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
FF = '/Users/hudsonyu/Documents/Codex/claude-local-projects/revoice-2026-10-24/bin/ffmpeg'
SFX = os.path.expanduser('~/Library/Application Support/Claude/local-agent-mode-sessions/3c66681b-23fe-42e1-bf10-c7e3c1069241/88689e78-34e0-4592-9f5d-2c58ad7ffb01/rpm/plugin_01X7g1QCHUbUoZQaKLX1B8Nq/assets/audio/sfx')
rng = np.random.default_rng(7)  # fixed seed: the score renders identically every time

def hz(n):  # MIDI note -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)

def env_adsr(n, a, r, sus=1.0):
    e = np.ones(n) * sus
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    e[:na] = np.linspace(0, sus, na) ** 1.5
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** 2
    return e

def saw(f, n, ph=0.0):
    t = np.arange(n) / SR
    return 2 * ((f * t + ph) % 1.0) - 1

def lp(x, fc, order=2):
    b, a = signal.butter(order, min(fc, SR / 2 - 100) / (SR / 2), 'low')
    return signal.lfilter(b, a, x, axis=0)

def hp(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), 'high')
    return signal.lfilter(b, a, x, axis=0)

def add(buf, x, t0, gain=1.0):
    i = int(t0 * SR)
    if i >= len(buf): return
    if i < 0: x, i = x[-i:], 0
    m = min(len(x), len(buf) - i)
    buf[i:i + m] += gain * x[:m]

def stereo(x, pan=0.0):
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    return np.stack([x * l, x * r], 1) * 1.414

def reverb(x, dur=3.2, wet=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    ir = np.stack([rng.standard_normal(n), rng.standard_normal(n)], 1) * np.exp(-t * 6.5 / dur)[:, None]
    ir = lp(ir, 6000)
    ir /= np.sqrt((ir ** 2).sum(0, keepdims=True))
    y = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)
    return x * (1 - wet) + y * wet

# ---------------------------------------------------------------- instruments
def pad(notes, dur, bright=1.0):
    n = int((dur + 2.5) * SR)
    out = np.zeros((n, 2))
    t = np.arange(n) / SR
    for k, m in enumerate(notes):
        for d, pan in ((-0.09, -0.7), (0.0, 0.0), (0.08, 0.7)):
            v = saw(hz(m) * 2 ** (d / 12), n, rng.random())
            out += stereo(v, pan) * 0.12
        out += stereo(np.sin(2 * np.pi * hz(m - 12) * t), 0) * 0.08
    cut = 700 + 900 * bright * (0.5 + 0.5 * np.sin(2 * np.pi * t / 9.0))
    # time-varying low-pass, done in blocks
    y = np.zeros_like(out)
    blk = 2400
    zi = None
    for s in range(0, n, blk):
        b, a = signal.butter(2, cut[s] / (SR / 2), 'low')
        if zi is None: zi = np.zeros((2, 2))
        y[s:s + blk], zi = signal.lfilter(b, a, out[s:s + blk], axis=0, zi=zi)
    e = env_adsr(n, 1.8, 2.5)
    return y * e[:, None] / max(1, len(notes)) * 2.2

def pluck(m, dur=0.35, kind='tri'):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f0 = hz(m)
    v = 2 * np.abs(2 * ((f0 * t) % 1) - 1) - 1 if kind == 'tri' else np.sin(2 * np.pi * f0 * t)
    v += 0.3 * np.sin(2 * np.pi * 2 * f0 * t)
    return lp(v * np.exp(-t * 9), 3500)

def bass_note(m, dur=0.28):
    n = int(dur * SR)
    t = np.arange(n) / SR
    v = np.sin(2 * np.pi * hz(m) * t) + 0.35 * saw(hz(m), n)
    v = lp(v, 380)
    a = np.minimum(1, t / 0.008)
    return v * a * np.exp(-t * 7)

def bell(m, dur=3.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fc = hz(m)
    idx = 2.2 * np.exp(-t * 3)
    v = np.sin(2 * np.pi * fc * t + idx * np.sin(2 * np.pi * fc * 3.5 * t))
    v += 0.4 * np.sin(2 * np.pi * fc * 2.01 * t) * np.exp(-t * 2)
    return v * np.exp(-t * 1.6) * np.minimum(1, t / 0.003)

def sub_hit(dur=2.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 30 + 45 * np.exp(-t * 4)
    ph = 2 * np.pi * np.cumsum(f) / SR
    v = np.sin(ph) * np.exp(-t * 1.8)
    noise = lp(rng.standard_normal(n), 1800) * np.exp(-t * 14) * 0.5
    return np.tanh((v + noise) * 1.6)

def riser(dur=2.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    p = t / dur
    noise = rng.standard_normal(n)
    y = np.zeros(n)
    blk = 1200
    zi = np.zeros(2)
    for s in range(0, n, blk):
        fc = 300 + 7000 * p[s] ** 2.2
        b, a = signal.butter(1, [max(50, fc * 0.7) / (SR / 2), min(SR / 2 - 200, fc * 1.3) / (SR / 2)], 'band')
        y[s:s + blk], zi = signal.lfilter(b, a, noise[s:s + blk], zi=zi)
    tone = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (2.5 * p)) / SR) * 0.25
    return (y * 1.8 + tone) * p ** 2.0

def drone(m, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    v = np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m + 7) * t) + 0.25 * lp(saw(hz(m), n), 500)
    v *= 0.8 + 0.2 * np.sin(2 * np.pi * t / 5.5)
    return v * env_adsr(n, 1.2, 2.0)

def sfx(rel, gain=1.0):
    p = os.path.join(SFX, rel)
    out = subprocess.run([FF, '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(out, np.float32).reshape(-1, 2).astype(np.float64) * gain

def load_wav(p):
    sr, x = wavfile.read(p)
    x = x.astype(np.float64)
    if x.dtype != np.float32 and np.abs(x).max() > 2: x /= 32768.0
    if x.ndim > 1: x = x.mean(1)
    if sr != SR:
        g = np.gcd(sr, SR)
        x = signal.resample_poly(x, SR // g, sr // g)
    return x

# ---------------------------------------------------------------- the cue sheets
# Chords (D minor, i-VI-III-VII colour): MIDI notes.
Dm9 = [50, 57, 62, 65, 69, 76]
Bb = [46, 53, 58, 62, 65, 69]
F = [41, 53, 57, 60, 65, 69]
C = [48, 55, 60, 64, 67, 74]
Gm = [43, 55, 58, 62, 65, 70]
Asus = [45, 57, 62, 64, 69, 76]
Dadd9 = [50, 57, 62, 64, 66, 69, 74]
ROOTS = {id(Dm9): 38, id(Bb): 34, id(F): 41, id(C): 36, id(Gm): 31, id(Asus): 33, id(Dadd9): 38}
ARP = {id(Dm9): [62, 65, 69, 72, 74, 72, 69, 65], id(Bb): [62, 65, 70, 74, 77, 74, 70, 65], id(F): [60, 65, 69, 72, 77, 72, 69, 65],
       id(C): [60, 64, 67, 72, 76, 72, 67, 64], id(Gm): [62, 67, 70, 74, 79, 74, 70, 67], id(Asus): [64, 69, 74, 76, 81, 76, 74, 69],
       id(Dadd9): [62, 66, 69, 74, 76, 74, 69, 66]}

CUES = {
  'land': dict(
    END=132.9,
    pads=[(0, 7.4, Dm9, 0.4), (7.2, 14.0, Dm9, 0.6), (14.0, 21.1, Bb, 0.7), (21.1, 30.7, F, 1.0), (30.7, 40.3, C, 1.0),
          (40.3, 49.9, Dm9, 1.1), (49.9, 59.5, Bb, 1.1), (59.5, 70.5, F, 1.0), (70.5, 79.2, C, 0.9), (79.2, 87.8, Gm, 0.8),
          (87.8, 95.2, Dm9, 1.0), (95.2, 102.7, Asus, 1.0), (102.7, 110.2, Bb, 1.1), (110.2, 119.5, F, 1.3), (119.5, 125.6, C, 1.2),
          (125.6, 132.9, Dadd9, 1.3)],
    drones=[(0, 8.0, 26), (125.6, 7.3, 26)],
    pulse=[(21.1, 87.8, 0.55), (87.8, 102.7, 0.75), (110.2, 119.5, 0.9)],
    arp=[(35.7, 70.5, 0.5), (87.8, 101.6, 0.6), (110.2, 119.5, 0.6), (119.5, 125.5, 0.45)],
    bells=[(2.0, 81), (12.1, 74), (21.1, 77), (36.8, 81), (51.5, 74), (55.3, 76), (57.4, 81), (88.3, 81), (110.3, 81), (113.6, 79), (116.5, 74), (126.3, 86)],
    hits=[(21.1, 0.9), (57.4, 0.7), (103.5, 1.0), (110.3, 0.75), (125.6, 0.8)],
    risers=[(21.1, 2.6), (103.5, 3.0), (125.6, 2.4)],
    fx=[(0.3, 'data/data-scan.mp3', 0.35), (7.1, 'transition/swoosh-slow.mp3', 0.45), (26.3, 'transition/sweep-scifi-fast.mp3', 0.5),
        (28.8, 'data/data-compute.mp3', 0.3), (35.7, 'transition/transition-tech.mp3', 0.45), (70.5, 'transition/sweep-fast-small.mp3', 0.4),
        (75.0, 'scifi/scifi-click.mp3', 0.6), (25.4, 'scifi/scifi-click.mp3', 0.6), (87.7, 'transition/warp-slide.mp3', 0.45),
        (98.0, 'data/glitch-virtual-quick.mp3', 0.5), (119.5, 'transition/air-woosh-deep.mp3', 0.4)],
    grid0=21.1, tail=(129.5, 3.4)),
  'port': dict(
    END=59.9,
    pads=[(0, 7.5, Dm9, 0.4), (7.5, 12.4, F, 1.0), (12.4, 21.1, C, 0.9), (21.1, 29.0, Dm9, 1.1), (29.0, 37.0, Bb, 1.1),
          (37.0, 44.4, Bb, 1.1), (44.4, 53.7, F, 1.3), (53.7, 59.9, Dadd9, 1.3)],
    drones=[(0, 8.0, 26), (53.7, 6.2, 26)],
    pulse=[(7.5, 37.0, 0.55), (44.4, 53.7, 0.9)],
    arp=[(21.1, 36.9, 0.5), (44.4, 53.7, 0.6)],
    bells=[(2.0, 81), (7.5, 77), (22.6, 81), (37.7, 81), (44.5, 81), (47.7, 79), (50.7, 74), (54.5, 86)],
    hits=[(7.5, 0.9), (37.7, 1.0), (44.5, 0.75), (53.7, 0.8)],
    risers=[(7.5, 2.4), (37.7, 2.8), (53.7, 2.2)],
    fx=[(0.3, 'data/data-scan.mp3', 0.35), (11.3, 'scifi/scifi-click.mp3', 0.6), (12.1, 'transition/sweep-scifi-fast.mp3', 0.5),
        (14.0, 'data/data-compute.mp3', 0.3), (21.1, 'transition/transition-tech.mp3', 0.45)],
    grid0=7.5, tail=(57.0, 2.9)),
}

def build(which):
    cue = CUES[which]
    END = cue['END']
    n = int((END + 4) * SR)
    mus = np.zeros((n, 2))
    for a, b, ch, br in cue['pads']:
        add(mus, pad(ch, b - a, br), a - 0.3, 0.55)
    for a, d, m in cue['drones']:
        add(mus, stereo(lp(drone(m, d), 900)), a, 0.35)
    beat = 60 / 100  # 100 BPM grid, phase-locked to the product reveal
    def chord_at(t):
        for a, b, ch, _ in cue['pads']:
            if a <= t < b: return ch
        return cue['pads'][-1][2]
    bass = np.zeros((n, 2))
    for a, b, g in cue['pulse']:
        k0 = int(np.ceil((a - cue['grid0']) / (beat / 2)))
        t = cue['grid0'] + k0 * beat / 2
        while t < b - 0.05:
            ch = chord_at(t)
            acc = 1.0 if round((t - cue['grid0']) / (beat / 2)) % 2 == 0 else 0.6
            add(bass, stereo(bass_note(ROOTS[id(ch)])), t, g * acc * 0.55)
            t += beat / 2
    arp = np.zeros((n, 2))
    for a, b, g in cue['arp']:
        k0 = int(np.ceil((a - cue['grid0']) / (beat / 4)))
        k = k0
        t = cue['grid0'] + k * beat / 4
        while t < b - 0.05:
            seq = ARP[id(chord_at(t))]
            m = seq[k % len(seq)] + 12
            add(arp, stereo(pluck(m), 0.5 * np.sin(k * 0.7)), t, g * 0.11)
            t += beat / 4; k += 1
    # ping-pong delay on the arp (3/16 note)
    dly = int(beat * 0.75 * SR)
    echo = np.zeros_like(arp)
    echo[dly:, 0] = arp[:-dly, 1] * 0.45
    echo[2 * dly:, 1] = arp[:-2 * dly, 0] * 0.3
    arp = arp + echo
    hi = np.zeros((n, 2))
    for t, m in cue['bells']:
        add(hi, stereo(bell(m), 0.25 if m % 2 else -0.25), t, 0.16)
    for t, d in cue['risers']:
        r = riser(d)
        add(hi, stereo(r, 0) * np.array([1.0, 0.85]), t - d, 0.12)
    low = np.zeros((n, 2))
    for t, g in cue['hits']:
        add(low, stereo(sub_hit()), t, 0.55 * g)
    hi = lp(hi, 9000, 4)  # keep risers and bell partials soft, no hiss
    mus = reverb(mus + 0.6 * arp + hi, 3.6, 0.38) + bass + low
    mus = hp(mus, 28)
    # end: everything settles on the last chord, fades to a clean ring-out (no dead tail)
    ta, td = cue['tail']
    tt = np.arange(n) / SR
    fade = np.clip(1 - (tt - ta) / td, 0, 1) ** 1.4
    fade[tt < ta] = 1
    mus *= fade[:, None]
    fx = np.zeros((n, 2))
    for t, rel, g in cue['fx']:
        add(fx, sfx(rel), t, g)
    return mus, fx, END

def mix(which):
    mus, fx, END = build(which)
    n = len(mus)
    tl = json.load(open(os.path.join(ROOT, 'public', 'timeline.json' if which == 'land' else 'p/timeline.json')))
    narr = np.zeros(n)
    for l in tl['say']:
        add(narr, load_wav(os.path.join(ROOT, '..', 'film', 'audio_v2', l['id'] + '.wav')), l['a'], 1.0)
    # ducking: smooth narration envelope, music dips about 7 dB under the voice (stays audible)
    env = np.abs(narr)
    k = int(0.25 * SR)
    env = signal.fftconvolve(env, np.ones(k) / k, 'same')
    env = np.clip(env / (np.percentile(env[env > 1e-4], 70) + 1e-9), 0, 1)
    duck = 1 - 0.45 * env
    out = 1.6 * mus * duck[:, None] + fx * (1 - 0.3 * env)[:, None] + stereo(narr) * 1.25
    out = out[:int(END * SR)]
    out /= max(1e-9, np.abs(out).max()) / 0.9
    raw = os.path.join(HERE, f'mix_{which}_raw.wav')
    wavfile.write(raw, SR, out.astype(np.float32))
    wavfile.write(os.path.join(HERE, f'music_{which}.wav'), SR, (mus[:int(END * SR)] / np.abs(mus).max() * 0.9).astype(np.float32))
    dst = os.path.join(HERE, 'next', f'film_{which}.wav')
    subprocess.run([FF, '-y', '-v', 'error', '-i', raw, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'pcm_s16le', dst], check=True)
    print(which, 'ok', round(END, 2), 's ->', dst)

if __name__ == '__main__':
    for w in sys.argv[1:] or ['land', 'port']:
        mix(w)
