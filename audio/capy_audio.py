"""Bande-son du Short capybara (45,6 s, 48 kHz, stéréo) — 100 % synthétisée (numpy/scipy).

Calée sur la grille du storyboard : 100 BPM, temps = 0,6 s, mesure = 2,4 s.
Repères M.t du STORYBOARD.md → at(bar, beat). Sortie : public/capy/bande_son.wav
"""
import os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
BEAT = 0.6
BAR = 4 * BEAT
DUR = 19 * BAR
N = int(SR * DUR)
rng = np.random.default_rng(42)
L = np.zeros(N); R = np.zeros(N)
MUS = np.zeros(N)  # musique (traitée à part : filtre « vue radio » + coupure « Exprès »)


def at(bar, beat=1, sub=0.0):
    return (bar - 1) * BAR + (beat - 1 + sub) * BEAT


def add(buf, snd, t, gain=1.0):
    i0 = int(t * SR); i1 = min(N, i0 + len(snd))
    if i1 > i0: buf[i0:i1] += snd[: i1 - i0] * gain


def place(snd, t, gain=1.0, pan=0.0):
    i0 = int(t * SR); i1 = min(N, i0 + len(snd))
    if i1 <= i0: return
    s = snd[: i1 - i0] * gain
    L[i0:i1] += s * np.sqrt(0.5 * (1 - pan)); R[i0:i1] += s * np.sqrt(0.5 * (1 + pan))


def bp(x, lo, hi, o=2):
    b, a = signal.butter(o, [lo / (SR / 2), hi / (SR / 2)], btype='band'); return signal.lfilter(b, a, x)


def lp(x, fc, o=2):
    b, a = signal.butter(o, fc / (SR / 2), btype='low'); return signal.lfilter(b, a, x)


def tt(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))
def env(t, a=0.003, dcy=0.12): return (1 - np.exp(-t / a)) * np.exp(-t / dcy)


def pluck(f, d=1.0, bright=0.55):
    t = tt(d); o = np.zeros_like(t)
    for h in range(1, 9):
        o += (bright ** (h - 1)) * (0.8 / h) * np.sin(2 * np.pi * f * h * t + h) * np.exp(-t * (2.4 + 1.7 * h))
    o *= 1 - np.exp(-t * 900)
    return o / np.max(np.abs(o))


def marimba(f, d=0.6):
    t = tt(d)
    o = np.sin(2 * np.pi * f * t) * np.exp(-t * 7) + 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 18)
    return o * (1 - np.exp(-t * 600))


# ------------------------------------------------------------------ musique
NOTE = dict(C3=130.81, D3=146.83, E3=164.81, F3=174.61, G3=196.0, A3=220.0, B3=246.94,
            C4=261.63, D4=293.66, E4=329.63, F4=349.23, G4=392.0, A4=440.0, B4=493.88, C5=523.25, D5=587.33, E5=659.25)
UKE = {'C': ['G4', 'C4', 'E4', 'C5'], 'G': ['G4', 'D4', 'G4', 'B4'], 'Am': ['A4', 'C4', 'E4', 'A4'], 'F': ['A4', 'C4', 'F4', 'A4']}
BASS = {'C': 'C3', 'G': 'G3', 'Am': 'A3', 'F': 'F3'}
PROG = ['C', 'G', 'Am', 'F']
MEL = {'C': ['E5', 'G4', 'C5', 'G4'], 'G': ['D5', 'B4', 'G4', 'B4'], 'Am': ['C5', 'A4', 'E5', 'A4'], 'F': ['C5', 'A4', 'F4', 'A4']}
STRUM = [(0.0, 'D', 1.0), (1.0, 'D', 0.65), (1.5, 'U', 0.45), (2.5, 'U', 0.45), (3.0, 'D', 0.75), (3.5, 'U', 0.45)]

for bar in range(1, 20):
    ch = PROG[(bar - 1) % 4]
    t0 = at(bar)
    if bar == 19:
        # accord final tenu
        for k, n in enumerate(UKE['C']): add(MUS, pluck(NOTE[n], 2.4, 0.5), t0 + k * 0.014, 0.17)
        add(MUS, pluck(NOTE['C3'] / 2, 2.0, 0.3), t0, 0.25)
        continue
    for beat, dirn, vel in STRUM:
        notes = UKE[ch] if dirn == 'D' else UKE[ch][::-1]
        for k, n in enumerate(notes):
            add(MUS, pluck(NOTE[n], 0.9, 0.55) * vel, t0 + beat * BEAT + k * 0.012, 0.13)
    for b in (0, 2):
        add(MUS, pluck(NOTE[BASS[ch]] / 2, 0.8, 0.3), t0 + b * BEAT, 0.24)
    if bar >= 3 and bar not in (7, 8, 9, 10):  # petite mélodie de marimba (pas dans le ventre)
        for k, n in enumerate(MEL[ch]):
            add(MUS, marimba(NOTE[n], 0.5), t0 + k * BEAT + 0.5 * BEAT * (k % 2), 0.09)
    # shaker sur les contretemps
    for k in range(8):
        if k % 2:
            sh = bp(noise(0.05), 5000, 11000) * env(tt(0.05), 0.004, 0.018)
            add(MUS, sh, t0 + k * BEAT / 2, 0.045)

# ch. 3 (M7 → M10) : musique étouffée « dans le ventre »
i0, i1 = int(at(7) * SR), int(at(11) * SR)
seg = lp(MUS[i0:i1], 600, 2) * 1.5
fade = np.ones(i1 - i0); r = int(0.15 * SR); fade[:r] = np.linspace(0, 1, r); fade[-r:] = np.linspace(1, 0, r)
MUS[i0:i1] = MUS[i0:i1] * (1 - fade) + seg * fade
# « Exprès. » (M2.3) : la musique s'arrête un temps
j0, j1 = int(at(2, 3) * SR), int(at(2, 4) * SR)
MUS[j0:j1] *= np.linspace(0.05, 0.0, j1 - j0)
MUS[j1:int(at(3) * SR)] *= 0.0
MUS *= np.clip(np.arange(N) / (0.2 * SR), 0, 1)
MUS *= np.clip((N - np.arange(N)) / (0.5 * SR), 0, 1)
L += MUS * 0.707; R += MUS * 0.707


# ------------------------------------------------------------------ bruitages
def pop(f=900):
    t = tt(0.12); fr = f * (1 + 2.2 * np.exp(-t / 0.015))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(t, 0.002, 0.04) * 0.6


def scratch():
    t = tt(0.45)
    fr = 300 + 900 * np.abs(np.sin(2 * np.pi * 3.2 * t)) * np.exp(-t / 0.25)
    tone = np.sin(2 * np.pi * np.cumsum(fr) / SR)
    return (0.55 * tone + 0.5 * bp(noise(0.45), 800, 5000)) * env(t, 0.003, 0.18) * 0.7


def clonk():
    t = tt(0.9); o = np.zeros_like(t)
    for f, a, dcy in [(523, 1, 0.5), (1287, 0.6, 0.25), (2311, 0.45, 0.12), (3720, 0.3, 0.07)]:
        o += a * np.sin(2 * np.pi * f * t) * np.exp(-t / dcy)
    return (o + 0.6 * np.sin(2 * np.pi * 90 * t) * np.exp(-t / 0.06)) * (1 - np.exp(-t * 2000)) * 0.45


def tick(): t = tt(0.05); return np.sin(2 * np.pi * 2400 * t) * env(t, 0.001, 0.012) * 0.5


def boing(f0=180, f1=420, d=0.4):
    t = tt(d); fr = f0 + (f1 - f0) * (1 - np.exp(-t / 0.07)) + 25 * np.sin(2 * np.pi * 14 * t) * np.exp(-t / 0.15)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(t, 0.003, 0.14) * 0.55


def whoosh(d=0.5, lo=300, hi=2600):
    x = noise(d); n = len(x); o = np.zeros(n)
    for i in range(0, n, 512):
        u = i / n; c = lo + (hi - lo) * u; o[i:i + 512] = bp(x[i:i + 512], c, c + 900, 1)
    t = np.arange(n) / SR
    return o * np.sin(np.pi * t / t[-1]) ** 2 * 0.5


def bubble(f):
    t = tt(0.09); fr = f * (1 + 0.8 * t / 0.09)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(t, 0.002, 0.03) * 0.35


def ding(f=1568): t = tt(1.2); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 3) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 7)) * (1 - np.exp(-t * 700)) * 0.4


def roll(d=0.55):
    o = np.zeros(int(d * SR))
    for k in range(int(d / 0.035)):
        hit = bp(noise(0.06), 150, 1500) * env(tt(0.06), 0.001, 0.02)
        i0 = int(k * 0.035 * SR); i1 = min(len(o), i0 + len(hit)); o[i0:i1] += hit[: i1 - i0] * (0.3 + 0.7 * k / (d / 0.035))
    return o * 0.4


def plonk():
    t = tt(0.4); fr = 260 * np.exp(-t / 0.2) + 90
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(t, 0.002, 0.12) * 0.7


def shimmer():
    o = np.zeros(int(1.0 * SR))
    for k, f in enumerate([2093, 2637, 3136, 3951, 3136, 4186]):
        s = np.sin(2 * np.pi * f * tt(0.6)) * env(tt(0.6), 0.003, 0.15)
        i0 = int(k * 0.07 * SR); o[i0:i0 + len(s)] += s[: len(o) - i0]
    return o * 0.22


def yawn():
    t = tt(0.9); fr = 330 - 160 * t / 0.9
    v = np.sin(2 * np.pi * np.cumsum(fr) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(fr * 2) / SR)
    return lp(v, 1200) * np.sin(np.pi * t / t[-1]) * 0.3


def crunch():
    t = tt(0.18); return bp(noise(0.18), 900, 5000) * env(t, 0.002, 0.05) * 0.9


def squeak():
    t = tt(0.25); fr = 1200 + 900 * np.sin(np.pi * t / 0.25)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(t, 0.004, 0.09) * 0.4


def stamp():
    t = tt(0.5)
    return (np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.08) * 1.2 + bp(noise(0.5), 200, 2500) * np.exp(-t / 0.03)) * 0.6


def chomp():
    t = tt(0.12)
    return (bp(noise(0.12), 300, 2500) * env(t, 0.001, 0.025) + np.sin(2 * np.pi * 160 * t) * env(t, 0.002, 0.03)) * 0.6


def clac():
    t = tt(0.15)
    return (bp(noise(0.15), 1500, 6000) * env(t, 0.001, 0.02) + np.sin(2 * np.pi * 900 * t) * env(t, 0.001, 0.03) * 0.5) * 0.7


def thud():
    t = tt(0.25)
    return np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t / 0.08) + 50) / SR) * env(t, 0.002, 0.07) * 0.8


def ting(f=2637):
    t = tt(0.5)
    return np.sin(2 * np.pi * f * t) * env(t, 0.002, 0.12) * 0.3


def gulp():
    t = tt(0.3); fr = 420 - 260 * t / 0.3
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(t, 0.01, 0.1) * 0.6


# ch.1 — accroche
place(pop(), at(1, 3), 0.8)
place(scratch(), at(2, 3), 0.9)
# ch.2 — le brin entre (M3.1), CLONK (M3.2), compteur, grande bouchée (M6.1), déglutition (M6.3)
place(whoosh(0.35, 500, 2500), at(3, 1) - 0.1, 0.5)
place(clonk(), at(3, 2), 0.9)
for k in range(6):
    place(tick(), at(4, 3) + k * BEAT, 0.7, -0.3)
place(boing(), at(6, 1), 0.8)
place(gulp(), at(6, 3), 0.8)
# ch.3 — scanner (M7.1), la poche s'illumine (M7.3), morceaux qui arrivent (M8.2), bactéries qui mordent
#        (M8.4, M9.1, M9.2, M9.3), fermentation (M9.4), pouces levés (M10.1)
place(whoosh(0.5), at(7, 1) - 0.25, 0.7)
place(shimmer(), at(7, 3), 0.6)
for k in range(3):
    place(bubble(380 + k * 60), at(8, 2) + k * 0.12, 0.9)
for (b, bt) in [(8, 4), (9, 1), (9, 2), (9, 3)]:
    place(chomp(), at(b, bt), 0.9, rng.uniform(-0.4, 0.4))
for k in range(12):
    place(bubble(500 + rng.random() * 900), at(9, 4) + k * 0.05 + rng.random() * 0.03, 0.8, rng.uniform(-0.5, 0.5))
place(ding(), at(10, 1), 0.8)
# ch.4 — roulement (avant M11.1), plonk (M12.1), clac du couvercle (M12.2), scintillement (M12.3)
place(roll(0.55), at(11, 1) - 0.55, 0.8)
place(plonk(), at(12, 1), 0.9, -0.3)
place(clac(), at(12, 2), 0.8, -0.3)
place(shimmer(), at(12, 3), 0.9, 0.3)
# ch.5 — matin + bâillement (M14.1), deux bouchées (M14.3, M14.4), boucle (M15.3), étoiles (M16.1)
place(ding(1318.5), at(14, 1), 0.6)
place(yawn(), at(14, 1, 0.3), 0.8)
place(crunch(), at(14, 3), 0.9)
place(crunch(), at(14, 4), 0.8)
place(whoosh(0.9, 400, 1800), at(15, 3), 0.6)
place(shimmer(), at(16, 1), 0.7)
# ch.6 — lapin (M17.1), atterrissage (M17.2), clin d'œil (M17.3), plongeon (M17.4), carte (M19.1),
#        tampon VRAI (M19.2), clin d'œil de Capi (M19.3)
place(squeak(), at(17, 1), 0.9, 0.4)
place(thud(), at(17, 2), 0.6, 0.3)
place(ting(), at(17, 3), 0.8, 0.3)
place(whoosh(0.3, 2000, 500), at(17, 4), 0.5)
place(whoosh(0.35, 500, 2500), at(19, 1) - 0.1, 0.6)
place(stamp(), at(19, 2), 1.0)
place(ting(3136), at(19, 3), 0.8)

st = np.stack([L, R], 1)
st = np.tanh(st * 1.5) / np.tanh(1.5)
st /= np.max(np.abs(st)) / 0.89
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'capy', 'bande_son.wav')
os.makedirs(os.path.dirname(out), exist_ok=True)
wavfile.write(out, SR, (st * 32767).astype(np.int16))
print('ok ->', os.path.abspath(out), f'{DUR:.1f} s')
