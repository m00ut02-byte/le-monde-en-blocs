"""Bande-son synthétisée de « Lessive maison » (30 s) : musique douce + bruitages calés sur la timeline de index.html.
python recettes/lessive/audio.py  ->  recettes/lessive/lessive.wav
"""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
HOOK = 4.4
DUR = 30.0 + HOOK
N = int(SR * DUR)
rng = np.random.default_rng(3)
L = np.zeros(N)
R = np.zeros(N)

# --- timeline (identique à index.html) ---
ST = [3.2, 7.0, 11.0, 15.0, 19.0, 23.0]
FIN = 26.5
DONE = [6.75, 10.7, 14.75, 18.6, 22.85, 26.35]
RS, LS = ST[4], ST[5]


def t_(d):
    return np.arange(int(SR * d)) / SR


def add(t0, sig, g=1.0, pan=0.0, absolute=False):
    i = int((t0 if absolute else t0 + HOOK) * SR)
    if i >= N or i + len(sig) <= 0:
        return
    if i < 0:
        sig = sig[-i:]
        i = 0
    sig = sig[: N - i]
    L[i:i + len(sig)] += sig * g * np.sqrt(0.5 * (1 - pan))
    R[i:i + len(sig)] += sig * g * np.sqrt(0.5 * (1 + pan))


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype='low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype='high', fs=SR, output='sos'), x)


def noise(d):
    return rng.standard_normal(int(SR * d))


def fade(x, a=0.005, r=0.02):
    n = len(x)
    e = np.ones(n)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return x * e


# ---------------- sons ----------------
def pop(f=700, d=0.12):
    t = t_(d)
    f_t = f * (1 + 0.9 * np.exp(-t * 60))
    ph = 2 * np.pi * np.cumsum(f_t) / SR
    return fade(np.sin(ph) * np.exp(-t * 32), 0.001, 0.01)


def pluck(f, d=1.2, bright=1.0):
    t = t_(d)
    s = np.zeros_like(t)
    for h in range(1, 7):
        s += np.sin(2 * np.pi * f * h * t) / h ** 1.3 * np.exp(-t * (2.2 + h * 1.6 / bright))
    return fade(s * 0.5, 0.002, 0.05)


def bell(f, d=1.6):
    t = t_(d)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in
            [(1, 1, 3), (2.0, .5, 4.5), (2.76, .35, 6), (5.4, .2, 9)])
    return fade(s * 0.4, 0.001, 0.1)


def ding(f=1320):
    t = t_(0.5)
    s = (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.5 * t)) * np.exp(-t * 9)
    return fade(s * 0.5, 0.001, 0.05)


def whoosh(d=0.35, lo=300, hi=3000):
    x = bp(noise(d), lo, hi)
    e = np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.6
    return x * e * 0.35


def click(f=3000):
    t = t_(0.03)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 200)


def thump(f0=130, d=0.22):
    t = t_(d)
    ph = 2 * np.pi * np.cumsum(f0 * (0.5 + 0.5 * np.exp(-t * 25))) / SR
    s = np.sin(ph) * np.exp(-t * 18) + lp(noise(d), 900) * np.exp(-t * 60) * 0.3
    return fade(s, 0.001, 0.02)


def bloop(d=0.16):
    t = t_(d)
    f_t = 520 + 1300 * (1 - np.exp(-t * 28))
    ph = 2 * np.pi * np.cumsum(f_t) / SR
    return fade(np.sin(ph) * np.exp(-t * 26) * 0.8, 0.002, 0.02)


def pour(d, f0=350, f1=1300):
    """eau qui coule : bruit filtré + résonance qui monte (le bocal se remplit)"""
    out = np.zeros(int(SR * d) + SR)
    hop, win = int(0.025 * SR), int(0.06 * SR)
    w = np.hanning(win)
    k = 0
    for i in range(0, int(SR * d), hop):
        p = i / (SR * d)
        fc = f0 + (f1 - f0) * p ** 0.8
        seg = bp(rng.standard_normal(win), fc * 0.8, fc * 1.25) * 2.2 + bp(rng.standard_normal(win), 1500, 6000) * 0.5
        gurgle = 0.7 + 0.3 * np.sin(k * 1.7) * rng.random()
        out[i:i + win] += seg * w * gurgle
        k += 1
    out = out[: int(SR * d)]
    e = np.minimum(1, np.minimum(np.arange(len(out)) / (0.08 * SR), (len(out) - np.arange(len(out))) / (0.15 * SR)))
    return out * e * 0.22


def scrape(d=0.13):
    x = bp(noise(d), 1800, 7000)
    am = 0.5 + 0.5 * (rng.random(len(x)) > 0.6)
    am = lp(am, 300)
    e = np.sin(np.pi * np.linspace(0, 1, len(x))) ** 0.8
    return x * am * e * 0.5


def clink(f=2300):
    t = t_(0.35)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in
            [(1, 1, 14), (2.71, .6, 20), (5.1, .3, 30)])
    return fade(s * 0.35, 0.0005, 0.03)


def fizz(d):
    x = hp(noise(d), 4500) * 0.08
    imp = (rng.random(int(SR * d)) > 0.9985) * rng.standard_normal(int(SR * d))
    x += hp(imp, 2500) * 0.6
    e = np.exp(-np.linspace(0, 2.2, len(x))) * np.minimum(1, np.arange(len(x)) / (0.05 * SR))
    return x * e


def motor(d):
    t = t_(d)
    f = 92 + 4 * np.sin(2 * np.pi * 7 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    saw = 2 * ((ph / (2 * np.pi)) % 1) - 1
    s = lp(saw, 900) * 0.5 + lp(saw * np.sign(np.sin(ph * 2)), 2500) * 0.15 + bp(noise(d), 300, 2000) * 0.25
    e = np.minimum(1, np.minimum(t / 0.08, (d - t) / 0.12))
    return s * e * 0.55


# ---------------- musique (96 BPM, do majeur, ukulélé synthétique) ----------------
BPM = 96
beat = 60 / BPM
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]  # C Am F G
mus = np.zeros(N)


def madd(t0, sig, g):
    i = int((t0 + HOOK) * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    mus[i:i + len(sig)] += sig * g


bar = 0
t = 0.0
while t < 27.0:
    ch = chords[bar % 4]
    # strum : temps 1, 2&, 3, 4
    for b, g in [(0, 1.0), (1.5, .7), (2, .9), (3, .7)]:
        tb = t + b * beat
        if tb >= 27.0:
            break
        for k, m in enumerate(ch):
            madd(tb + k * 0.012, pluck(NOTE(m), 0.9), 0.10 * g)
    for b in (0, 2):  # basse
        tb = t + b * beat
        if tb < 27.0:
            madd(tb, pluck(NOTE(ch[0] - 24), 1.0, 0.5), 0.22)
    for b in np.arange(0, 4, 0.5):  # shaker
        tb = t + b * beat
        if tb < 27.0:
            sh = hp(noise(0.05), 6000) * np.exp(-t_(0.05) * 70)
            madd(tb, sh, 0.035 if b % 1 else 0.02)
    t += 4 * beat
    bar += 1
# accord final
for k, m in enumerate([60, 64, 67, 72, 76]):
    madd(27.0 + k * 0.05, pluck(NOTE(m), 2.8), 0.12)
madd(27.0, pluck(NOTE(36), 2.8, 0.5), 0.25)
# nappe douce qui tient la fin
tp = t_(3.2)
pad = sum(np.sin(2 * np.pi * NOTE(m) * tp + 0.3 * np.sin(2 * np.pi * 5 * tp)) for m in [48, 60, 64, 67, 72])
pad *= np.minimum(1, tp / 0.4) * np.minimum(1, (3.2 - tp) / 1.5)
madd(26.8, lp(pad, 2500) * 0.035, 1.0)
mus *= np.clip((np.arange(N) - HOOK * SR) / (0.8 * SR), 0, 1)  # entrée douce
L += mus
R += mus

# ---------------- bruitages ----------------
title = 'LESSIVE MAISON'
for i, ch in enumerate(title):
    if ch != ' ':
        add(0.15 + i * 0.055 + 0.04, pop(480 + i * 32), 0.32, pan=-0.5 + i / 13)
add(2.35, whoosh(0.55, 400, 2500), 0.6)
add(2.75, thump(170, 0.25), 0.7)
for i in range(6):
    add(2.88 + i * 0.06, pop(900 + i * 60, 0.06), 0.18, pan=-0.6 + i * 0.24)
add(2.95, whoosh(0.3, 600, 4000), 0.5)
for s in ST + [FIN]:
    add(s, click(2600), 0.25)
for d in DONE:
    add(d, ding(1320), 0.35)

# 1. eau
add(ST[0], whoosh(0.4), 0.7, pan=-0.5)
add(ST[0] + 1.0, pour(2.1), 1.0, pan=-0.2)
add(ST[0] + 1.6, hp(noise(1.5), 3000) * 0.04 * np.sin(np.pi * np.linspace(0, 1, int(SR * 1.5))), 1.0)  # vapeur
add(ST[0] + 3.28, whoosh(0.4), 0.6, pan=-0.6)
# 2. savon
add(ST[1], whoosh(0.4), 0.7, pan=0.5)
for k in range(15):
    add(ST[1] + 0.6 + k * 0.17, scrape(0.13), 0.9, pan=0.25)
for k in range(32):
    add(ST[1] + 0.62 + k * 0.075 + 0.33, bloop(0.06), 0.06, pan=0.1)
add(ST[1] + 3.25, whoosh(0.45), 0.6, pan=0.6)
# 3. remuer
add(ST[2], whoosh(0.4), 0.6, pan=0.4)
sw = bp(noise(3.0), 180, 700) * (0.6 + 0.4 * np.sin(2 * np.pi * np.arange(int(SR * 3.0)) / SR / 0.75))
add(ST[2] + 0.45, fade(sw * 0.25, 0.3, 0.4), 1.0)
for k in range(4):
    add(ST[2] + 0.62 + k * 0.75, clink(2300 + 60 * (k % 2)), 0.8)
add(ST[2] + 3.45, whoosh(0.45), 0.6, pan=0.5)
# 4. cristaux de soude
add(ST[3], whoosh(0.4), 0.6, pan=0.5)
for k in range(40):
    add(ST[3] + 0.86 + rng.random() * 0.9, click(3500 + rng.random() * 3000), 0.12, pan=rng.random() * 0.4 - 0.2)
add(ST[3] + 1.2, fizz(2.2), 1.0)
add(ST[3] + 2.9, whoosh(0.45), 0.6, pan=0.6)
# 5. repos : nuit puis mixeur
for k, m in enumerate([88, 91, 96, 93]):
    add(RS + 0.1 + k * 0.22, bell(NOTE(m)), 0.22, pan=0.3)
add(RS + 1.85, whoosh(0.4, 200, 1500), 0.6)
add(RS + 2.08, thump(110, 0.25), 0.7)
add(RS + 2.3, motor(1.1), 0.9)
add(RS + 3.47, whoosh(0.35, 300, 2500), 0.5)
# 6. lavande
add(LS, whoosh(0.4), 0.6, pan=-0.5)
add(LS + 0.55, whoosh(0.3, 800, 5000), 0.35)
for k in range(10):
    add(LS + 1.05 + k * 0.19 + 0.42, bloop(), 0.45, pan=0.05 * ((k % 3) - 1))
add(LS + 3.15, whoosh(0.35), 0.5, pan=-0.6)
# fin
for k, m in enumerate([72, 76, 79, 84]):
    add(FIN + k * 0.07, pluck(NOTE(m), 1.2, 2.0), 0.2)
add(26.78, thump(150, 0.18), 0.8)
add(26.78, lp(noise(0.05), 3000) * np.exp(-t_(0.05) * 80), 0.5)
for k, m in enumerate([96, 100, 103, 108, 103]):
    add(27.0 + k * 0.05, bell(NOTE(m), 0.8), 0.12, pan=-0.4 + k * 0.2)
for k in range(6):
    tp = 27.1 + k * 0.38 + 2.3
    if tp < DUR - 0.1:
        add(tp, pop(1400 + k * 90, 0.05), 0.2, pan=-0.3 + k * 0.12)

# ---------------- accroche (temps absolus) ----------------
def coin_ching(f=2600):
    t = t_(0.45)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in [(1, 1, 9), (1.5, .6, 12), (2.4, .4, 16)])
    return fade(s * 0.3, 0.0005, 0.05)


def trombone(f, d):
    t = t_(d)
    ff = f * (1 + 0.012 * np.sin(2 * np.pi * 6 * t) * np.minimum(1, t / 0.15))
    ph = 2 * np.pi * np.cumsum(ff) / SR
    saw = 2 * ((ph / (2 * np.pi)) % 1) - 1
    e = np.minimum(1, np.minimum(t / 0.04, (d - t) / 0.08))
    return lp(saw, 1400) * e * 0.4


A = dict(absolute=True)
add(0.0, whoosh(0.3, 500, 3000), 0.5, **A)
add(0.12, thump(140, 0.25), 0.8, **A)
for k in range(12):
    c_t0 = 0.22 + k * 0.1
    add(c_t0, whoosh(0.25, 1500, 6000), 0.15, pan=(-0.7 if k % 2 == 0 else 0.7), **A)
    add(c_t0 + 0.5, coin_ching(2400 + (k % 4) * 150), 0.5, pan=0.1, **A)
for k in range(26):
    add(0.3 + k * 0.05, click(4200), 0.12, **A)
add(1.6, coin_ching(3200), 0.8, **A)
add(1.6, hp(noise(0.12), 2500) * np.exp(-t_(0.12) * 30), 0.25, **A)
add(1.95, thump(90, 0.3), 1.0, **A)
add(1.95, lp(noise(0.08), 2500) * np.exp(-t_(0.08) * 50), 0.6, **A)
add(2.05, trombone(NOTE(58), 0.28), 0.5, **A)
add(2.36, trombone(NOTE(55), 0.6), 0.5, **A)
add(2.62, pop(820, 0.1), 0.4, **A)
add(2.66, ding(1760), 0.4, **A)
add(HOOK - 0.4, whoosh(0.45, 300, 4000), 0.7, **A)

# ---------------- mixage ----------------
st = np.stack([L, R], axis=1)
st = np.tanh(st * 1.4) / np.tanh(1.4)
st *= 0.89 / max(1e-9, np.abs(st).max())
st[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))[:, None]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lessive.wav')
wavfile.write(out, SR, (st * 32767).astype(np.int16))
print('ok ->', out)
