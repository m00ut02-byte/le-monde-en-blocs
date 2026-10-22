"""Bande-son procédurale de la vidéo VoxLoutre (10 s, 48 kHz, stéréo) — tout en numpy/scipy, aucun fichier externe.

Musique : ukulélé synthétique (cordes pincées additives), Do - Sol - Lam - Fa - Do, 120 bpm, shaker.
Bruitages calés sur les images de src/scenes/VoxLoutre.tsx (30 i/s) : papier claqué, scotch,
chute + atterrissage, feutre qui crisse, machine à écrire, « boing », carillons d'étoiles.
"""
import os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR, DUR = 48000, 10.0
N = int(SR * DUR)
rng = np.random.default_rng(3)
L = np.zeros(N)
R = np.zeros(N)
fr = lambda frame: frame / 30.0


def place(snd, at, gain=1.0, pan=0.0):
    i0 = int(at * SR)
    i1 = min(N, i0 + len(snd))
    if i1 <= i0:
        return
    s = snd[: i1 - i0] * gain
    L[i0:i1] += s * np.sqrt(0.5 * (1 - pan))
    R[i0:i1] += s * np.sqrt(0.5 * (1 + pan))


def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], btype='band')
    return signal.lfilter(b, a, x)


def lp(x, fc, order=2):
    b, a = signal.butter(order, fc / (SR / 2), btype='low')
    return signal.lfilter(b, a, x)


def env(n, attack=0.002, decay=0.1):
    t = np.arange(n) / SR
    return (1 - np.exp(-t / attack)) * np.exp(-t / decay)


def pluck(freq, dur=1.2, bright=1.0):
    """Corde pincée : harmoniques qui s'éteignent d'autant plus vite qu'elles sont aiguës."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for h in range(1, 9):
        out += (bright ** (h - 1)) * (0.8 / h) * np.sin(2 * np.pi * freq * h * t + h) * np.exp(-t * (2.2 + 1.6 * h))
    out *= 1 - np.exp(-t * 900)
    return out / np.max(np.abs(out))


def noise(dur):
    return rng.standard_normal(int(dur * SR))


# ---------------- musique ----------------
NOTE = {'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'G4': 392.0, 'A4': 440.0, 'B4': 493.88,
        'C5': 523.25, 'E5': 659.25, 'G3': 196.0, 'A3': 220.0, 'B3': 246.94, 'F3': 174.61, 'C3': 130.81}
CHORDS = [('C', ['G4', 'C4', 'E4', 'A4'], 'C3'), ('G', ['G4', 'D4', 'G4', 'B4'], 'G3'),
          ('Am', ['G4', 'C4', 'E4', 'A4'], 'A3'), ('F', ['A4', 'C4', 'F4', 'A4'], 'F3'), ('C', ['G4', 'C4', 'E4', 'C5'], 'C3')]
# accords du ukulélé (cordes G C E A, accordage rentrant) — doigtés simplifiés
UKE = {'C': ['G4', 'C4', 'E4', 'C5'], 'G': ['G4', 'D4', 'G4', 'B4'], 'Am': ['A4', 'C4', 'E4', 'A4'], 'F': ['A4', 'C4', 'F4', 'A4']}
BEAT = 0.5
pattern = [(0.0, 'D', 1.0), (1.0, 'D', 0.7), (1.5, 'U', 0.5), (2.5, 'U', 0.45), (3.0, 'D', 0.8), (3.5, 'U', 0.5)]
music = np.zeros(N)
for bar, (name, _, bass) in enumerate(CHORDS):
    t0 = bar * 4 * BEAT
    notes = UKE[name]
    for beat, direction, vel in pattern:
        start = t0 + beat * BEAT
        order = notes if direction == 'D' else notes[::-1]
        for k, nn in enumerate(order):  # strum : cordes décalées de 12 ms
            s = pluck(NOTE[nn], 1.0, 0.55) * vel * (0.9 if k else 1.0)
            i0 = int((start + k * 0.012) * SR)
            i1 = min(N, i0 + len(s))
            if i1 > i0:
                music[i0:i1] += s[: i1 - i0] * 0.16
    # basse douce sur les temps 1 et 3
    for b in (0, 2):
        i0 = int((t0 + b * BEAT) * SR)
        s = pluck(NOTE[bass] / 2, 0.9, 0.3) * 0.22
        i1 = min(N, i0 + len(s))
        if i1 > i0:
            music[i0:i1] += s[: i1 - i0]
# shaker sur les contretemps
for k in range(int(DUR / (BEAT / 2))):
    if k % 2:
        sh = bp(noise(0.06), 5000, 11000) * env(int(0.06 * SR), 0.004, 0.02)
        i0 = int(k * BEAT / 2 * SR)
        i1 = min(N, i0 + len(sh))
        music[i0:i1] += sh[: i1 - i0] * 0.05
music *= np.clip(np.arange(N) / (0.25 * SR), 0, 1)  # fondu d'entrée
music *= np.clip((N - np.arange(N)) / (0.6 * SR), 0, 1)  # fondu de sortie
place(music, 0, 1.0, 0.0)


# ---------------- bruitages ----------------
def slap(big=1.0):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    crack = bp(noise(0.16), 900, 6000) * np.exp(-t / 0.018)
    thump = np.sin(2 * np.pi * 95 * t) * np.exp(-t / 0.05) * big
    return (crack * 0.9 + thump * 0.8) / 1.6


def tape_rip():
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    x = bp(noise(0.22), 1500, 7000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 70 * t)))
    return x * np.clip(np.sin(np.pi * t / t[-1]), 0, None) ** 0.5 * 0.6


def whoosh(dur, lo=300, hi=3000):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = noise(dur)
    sweep = np.zeros(n)
    for i in range(0, n, 512):  # balayage de filtre par blocs
        u = i / n
        sweep[i:i + 512] = bp(x[i:i + 512], lo + (hi - lo) * u, lo + (hi - lo) * u + 800, 1)
    return sweep * np.sin(np.pi * t / t[-1]) ** 2 * 0.5


def scribble(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    am = 0.55 + 0.45 * np.sin(2 * np.pi * 11 * t) * np.sin(2 * np.pi * 3.3 * t + 1)
    return bp(noise(dur), 2500, 6500) * am * np.clip(np.sin(np.pi * t / t[-1]), 0, None) ** 0.3 * 0.35


def click():
    n = int(0.03 * SR)
    t = np.arange(n) / SR
    return (bp(noise(0.03), 2000, 8000) * np.exp(-t / 0.004) + np.sin(2 * np.pi * 1800 * t) * np.exp(-t / 0.003) * 0.3) * 0.6


def boing(f0=220, f1=620, dur=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = f0 + (f1 - f0) * (1 - np.exp(-t / 0.08)) + 18 * np.sin(2 * np.pi * 16 * t) * np.exp(-t / 0.15)
    ph = 2 * np.pi * np.cumsum(freq) / SR
    return np.sin(ph) * env(n, 0.003, 0.14) * 0.5


def chime(freq):
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t * 3) + 0.4 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t * 7)
    return x * (1 - np.exp(-t * 600)) * 0.35


place(slap(), fr(6), 0.9, -0.2)
place(slap(), fr(15), 0.9, 0.2)
place(tape_rip(), fr(20), 0.7, -0.5)
place(whoosh(0.4, 400, 2200), fr(30), 0.6)
place(slap(1.6), fr(43), 1.0)
place(click() * 0.6, fr(64), 0.4)
place(whoosh(0.6, 200, 1400), fr(84), 0.5)
place(scribble(0.5), fr(92), 0.8, 0.1)
place(boing(330, 660, 0.25), fr(108), 0.5)
place(slap(0.8), fr(112), 0.8, -0.4)
place(scribble(0.35), fr(120), 0.7, -0.2)
place(whoosh(0.6, 1400, 300), fr(170), 0.45)
place(whoosh(0.3, 500, 2500), fr(180), 0.5)
place(slap(1.2), fr(186), 0.9)
place(boing(600, 260, 0.3), fr(184), 0.45)  # « oh ! »
text = 'Elle le range dans une poche de peau, sous son bras.'
for i, ch in enumerate(text):
    if ch != ' ':
        place(click(), fr(190 + i / 1.7) + rng.uniform(0, 0.008), 0.55 + rng.uniform(-0.1, 0.1), rng.uniform(-0.3, 0.3))
place(scribble(0.45), fr(200), 0.7, -0.4)
place(scribble(0.4), fr(207), 0.6, -0.4)
place(boing(200, 700, 0.4), fr(230), 0.6)
place(slap(1.4) * 0.8, fr(248), 0.8)
for k, (fr_, freq) in enumerate([(236, 1318.5), (241, 1568.0), (246, 2093.0)]):
    place(chime(freq), fr(fr_), 0.6, [-0.6, 0.6, 0.4][k])

# ---------------- mixage ----------------
st = np.stack([L, R], axis=1)
st = np.tanh(st * 1.6) / np.tanh(1.6)  # léger compresseur doux
st /= np.max(np.abs(st)) / 0.89
out = os.path.join(os.path.dirname(__file__), '..', 'out', 'loutre_vox_audio.wav')
wavfile.write(out, SR, (st * 32767).astype(np.int16))
print('ok ->', os.path.abspath(out))
