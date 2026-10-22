"""Bande-son procédurale de « Une étoile pour la loutre » (10 s, 48 kHz, stéréo).

Tout est synthétisé avec numpy/scipy : nappe d'accords, scintillement de l'étoile filante,
éclaboussures (bruit filtré), bulles, carillon de la prise de l'étoile, retour à la surface.
Les moments clés correspondent aux images de la timeline (30 i/s) :
  météore 14→78, impact 78, plongeon ~104, sous l'eau 120→246, prise 208, jaillissement ~248, retombée ~258.
"""
import numpy as np
from scipy import signal
from scipy.io import wavfile
import os

SR = 48000
DUR = 10.0
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(7)

def fr(frame):  # image → seconde
    return frame / 30.0

def env_adsr(n, a, d, s, r, total):
    e = np.zeros(n)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    ns = max(0, int(total * SR) - na - nd - nr)
    i = 0
    e[i:i + na] = np.linspace(0, 1, na); i += na
    e[i:i + nd] = np.linspace(1, s, nd); i += nd
    e[i:i + ns] = s; i += ns
    e[i:i + nr] = np.linspace(s, 0, nr)
    return e[:n]

def place(buf, sound, start, gain=1.0):
    i0 = int(start * SR)
    i1 = min(N, i0 + len(sound))
    if i1 > i0:
        buf[i0:i1] += sound[: i1 - i0] * gain

def tone(freq, dur, harmonics=((1, 1.0), (2, 0.35), (3, 0.12)), detune=0.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    out = np.zeros(n)
    for h, a in harmonics:
        out += a * np.sin(2 * np.pi * freq * h * tt)
        if detune:
            out += a * 0.6 * np.sin(2 * np.pi * freq * h * (1 + detune) * tt + 0.3)
    return out / max(1e-9, np.max(np.abs(out)))

def bell(freq, dur, bright=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    out = (np.sin(2 * np.pi * freq * tt) * np.exp(-tt * 3.0)
           + 0.5 * bright * np.sin(2 * np.pi * freq * 2.76 * tt) * np.exp(-tt * 6.0)
           + 0.25 * bright * np.sin(2 * np.pi * freq * 5.4 * tt) * np.exp(-tt * 9.0))
    out *= (1 - np.exp(-tt * 400))
    return out / max(1e-9, np.max(np.abs(out)))

def lowpass(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), btype='low')
    return signal.lfilter(b, a, x)

def bandpass(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], btype='band')
    return signal.lfilter(b, a, x)

def splash(dur, size=1.0, seed=1):
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = r.standard_normal(n)
    # bruit filtré dont la coupure descend (gerbe puis retombée)
    out = np.zeros(n)
    chunks = 24
    for k in range(chunks):
        i0, i1 = k * n // chunks, (k + 1) * n // chunks
        fc = 9000 * (1 - k / chunks) ** 1.4 + 500
        seg = lowpass(noise[i0:i1], fc, 2)
        out[i0:i1] = seg
    out = bandpass(out, 180, 12000, 1)
    env = np.exp(-tt * (4.5 / size)) * (1 - np.exp(-tt * 300))
    # petites gouttes qui retombent
    drops = np.zeros(n)
    for _ in range(int(14 * size)):
        s = r.uniform(0.05, dur * 0.8)
        f0 = r.uniform(900, 2600)
        dn = int(0.06 * SR)
        d = np.sin(2 * np.pi * f0 * np.arange(dn) / SR * (1 + 0.4 * np.arange(dn) / dn)) * np.exp(-np.arange(dn) / SR * 60)
        i0 = int(s * SR)
        drops[i0:i0 + dn] += d[: max(0, min(dn, n - i0))] * 0.12
    thump = np.sin(2 * np.pi * 70 * tt * np.exp(-tt * 3)) * np.exp(-tt * 10) * 0.9 * size
    sig = out * env * 0.9 + drops + thump
    return sig / max(1e-9, np.max(np.abs(sig)))

def whoosh(dur, seed=3):
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    tt = np.arange(n) / SR
    noise = r.standard_normal(n)
    out = np.zeros(n)
    chunks = 30
    for k in range(chunks):
        i0, i1 = k * n // chunks, (k + 1) * n // chunks
        u = k / chunks
        lo = 200 + 1800 * np.sin(np.pi * u) ** 2
        out[i0:i1] = bandpass(noise[i0:i1], lo, lo * 2.5, 2)
    env = np.sin(np.pi * tt / dur) ** 1.5
    sig = out * env
    return sig / max(1e-9, np.max(np.abs(sig)))

def bubble(freq, dur=0.12):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = freq * (1 + 0.9 * tt / dur)  # la hauteur monte
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt * 28) * (1 - np.exp(-tt * 800))

# ---------------------------------------------------------------- nappe
pad = np.zeros(N)
# Ré majeur 7 (ciel) → Si mineur (profondeur) → Sol majeur 7 → Ré (apaisement)
chords = [
    (0.0, 3.6, [146.83, 185.0, 220.0, 277.18]),            # D F# A C#
    (3.4, 7.1, [123.47, 146.83, 185.0, 220.0, 98.0]),      # B D F# A (+G grave)
    (6.9, 8.4, [98.0, 123.47, 146.83, 185.0, 246.94]),     # G B D F# B
    (8.2, 10.0, [146.83, 220.0, 293.66, 369.99, 440.0]),   # D A D F# A
]
for (a, b, notes) in chords:
    d = b - a + 1.2
    for i, f0 in enumerate(notes):
        s = tone(f0, d, harmonics=((1, 1.0), (2, 0.3), (3, 0.08), (4, 0.05)), detune=0.004 + 0.002 * i)
        e = env_adsr(len(s), 1.1, 0.4, 0.8, 1.2, d)
        place(pad, s * e, a, 0.12 / np.sqrt(len(notes)))
pad = lowpass(pad, 1800, 1)
# sous l'eau : la nappe s'étouffe (120 → 246)
muffle = np.ones(N)
u0, u1 = int(fr(116) * SR), int(fr(250) * SR)
ramp = int(0.4 * SR)
muffle[u0 + ramp:u1 - ramp] = 0.0
muffle[u0:u0 + ramp] = np.linspace(1, 0, ramp)
muffle[u1 - ramp:u1] = np.linspace(0, 1, ramp)
pad = pad * muffle + lowpass(pad, 420, 2) * (1 - muffle) * 1.3

# ---------------------------------------------------------------- événements
fx = np.zeros(N)
# scintillement de l'étoile filante (14 → 78) : arpège pentatonique aigu
penta = [1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02]
for k in range(26):
    s = fr(14) + k * (fr(78) - fr(14)) / 26 + rng.uniform(-0.03, 0.03)
    f0 = penta[int(rng.integers(len(penta)))]
    place(fx, bell(f0, 0.5, 0.6), s, 0.05 * (0.6 + 0.4 * k / 26))
# sifflement du météore
place(fx, whoosh(fr(78) - fr(14), 11), fr(14), 0.07)
# impact de l'étoile dans le lac
place(fx, splash(1.6, 1.3, 21), fr(78) - 0.02, 0.55)
place(fx, bell(392.0, 2.0, 1.0), fr(78), 0.22)
place(fx, bell(587.33, 2.0, 0.8), fr(78) + 0.08, 0.14)
# plongeon de la loutre (tête ~104, queue ~122)
place(fx, splash(1.1, 0.9, 22), fr(103), 0.4)
place(fx, splash(0.8, 0.6, 23), fr(121), 0.28)
# traversée de la surface par la caméra : gargouillis
place(fx, lowpass(np.random.default_rng(5).standard_normal(int(0.9 * SR)), 900, 2) * np.hanning(int(0.9 * SR)), fr(118), 0.2)
# bulles sous l'eau
for k in range(34):
    s = fr(122) + rng.uniform(0, fr(244) - fr(122))
    place(fx, bubble(rng.uniform(380, 1400), rng.uniform(0.07, 0.16)), s, 0.07)
# prise de l'étoile : carillon majeur ascendant + souffle
for i, f0 in enumerate([587.33, 739.99, 880.0, 1174.66, 1479.98]):
    place(fx, bell(f0, 2.5, 1.0), fr(208) + i * 0.07, 0.2)
place(fx, whoosh(0.7, 12), fr(205), 0.12)
# remontée : souffle qui monte, puis jaillissement
place(fx, whoosh(fr(248) - fr(222), 13), fr(222), 0.16)
place(fx, splash(1.8, 1.6, 24), fr(247), 0.7)
place(fx, splash(1.2, 1.0, 25), fr(257), 0.4)
# fin : petite note de conclusion sur le titre
place(fx, bell(1174.66, 2.5, 0.7), fr(276), 0.12)
place(fx, bell(880.0, 3.0, 0.7), fr(284), 0.1)

# ---------------------------------------------------------------- mixage
mix = pad + fx
# légère réverbération (quelques échos filtrés)
rev = np.zeros(N)
for delay, g in [(0.031, 0.35), (0.067, 0.25), (0.113, 0.18), (0.191, 0.12)]:
    d = int(delay * SR)
    rev[d:] += mix[:-d] * g
mix = mix + lowpass(rev, 3500, 1) * 0.5
# fondu d'entrée / sortie
fade_in = int(0.4 * SR); fade_out = int(0.8 * SR)
mix[:fade_in] *= np.linspace(0, 1, fade_in)
mix[-fade_out:] *= np.linspace(1, 0, fade_out)
# stéréo : légère largeur
left = mix + 0.08 * np.roll(fx, int(0.004 * SR))
right = mix - 0.08 * np.roll(fx, int(0.006 * SR))
st = np.stack([left, right], axis=1)
peak = np.max(np.abs(st))
st = st / peak * 0.85
out = os.path.join(os.path.dirname(__file__), '..', 'out', 'loutre_fable_audio.wav')
wavfile.write(out, SR, (st * 32767).astype(np.int16))
print('écrit', os.path.abspath(out), 'pic', round(float(peak), 3))
