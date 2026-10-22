"""Bibliothèque sonore + musique de la vidéo complète « le plus grand barrage de castors » (≈ 40 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe (mêmes graines -> mêmes sons) :
aucun fichier téléchargé, aucun service en ligne.

Relancer (depuis la racine du projet) :
    python audio/barrage_sons.py              # tout (bruitages + musique + contrôles)
    python audio/barrage_sons.py --sans-musique
    python audio/barrage_sons.py --seulement nom1,nom2   # ne refait que ces sons (+ catalogue)

Sorties :
  - public/blocs/barrage/son/*.wav  (48 kHz, 16 bits, stéréo sauf mention ; crête des bruitages à -1 dBFS,
    le niveau de mixage se règle par gain_db au mixage) ;
  - src/blocs/barrage/sons.json : catalogue { "nom": { fichier, duree_s, description, ... } } + clé "_musique"
    (tempo, temps et mesures en secondes ET en images à 30 i/s, sections, stems) ;
  - contrôles : out/blocs/barrage/son_controle/ (spectrogrammes des bruitages, forme d'onde + spectrogramme de
    la musique et des stems, rapport de loudness ffmpeg ebur128).

La musique : 100 BPM (1 temps = 0,6 s = 18 images pile à 30 i/s ; 1 mesure = 2,4 s = 72 images), ré majeur,
« documentaire ludique et curieux » : marimba (synthèse modale), pizzicati (synthèse additive + caisse),
basse ronde, nappe discrète, petites percussions (shaker, claquement de doigts, woodblock, tambourin, grosse
caisse douce), célesta et glockenspiel, réverbération par réponse impulsionnelle synthétique, stéréo.
Les stems (melodie, cordes, basse, nappe, percussions) s'additionnent exactement pour donner musique.wav.
"""
import json
import re
import subprocess
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, fftconvolve, iirpeak, istft, lfilter, resample_poly, sosfilt, stft

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
BARRAGE = PROJET / "src" / "blocs" / "barrage"
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "barrage" / "son"
REL_SON = "blocs/barrage/son"
CONTROLE = PROJET / "out" / "blocs" / "barrage" / "son_controle"

SR = 48000
FPS = 30


# =====================================================================================================
# 1. Minutage (reproduit timing.ts à partir de voix.json : la vidéo n'a pas de numéro d'image en dur)
# =====================================================================================================
def lire_timing() -> dict:
    """Recalcule VOIX et la durée du plan S02 comme timing.ts (GAP lu dans le fichier)."""
    txt = (BARRAGE / "timing.ts").read_text(encoding="utf-8")
    m = re.search(r"const GAP[^=]*=\s*\{([^}]*)\}", txt)
    gap = {k: int(v) for k, v in re.findall(r"(L\d+):\s*(\d+)", m.group(1))} if m else {}
    voix = json.loads((BARRAGE / "voix.json").read_text(encoding="utf-8"))
    t, V = 3, {}
    for i, l in enumerate(voix["lignes"]):
        debut = 3 if i == 0 else t + gap.get(l["id"], 10)
        fin = debut + int(np.ceil(l["duree_s"] * FPS))
        V[l["id"]] = (debut, fin)
        t = fin
    return {"VOIX": V, "provisoire": bool(voix.get("provisoire", False)),
            "S02": (42, V["L02"][0] - 4) if "L02" in V else (42, 84)}


# =====================================================================================================
# 2. Outils de synthèse
# =====================================================================================================
def tt(d: float) -> np.ndarray:
    return np.arange(int(round(d * SR))) / SR


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, min(hi, SR / 2 - 200)], btype="band", fs=SR, output="sos"), x, axis=0)


def lp(x, f, o=2):
    return sosfilt(butter(o, min(f, SR / 2 - 200), btype="low", fs=SR, output="sos"), x, axis=0)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x, axis=0)


def reso(x, f, q):
    """Résonance étroite (mode propre d'un objet : bois, plastique, goutte…)."""
    b, a = iirpeak(min(f, SR / 2 - 100), q, fs=SR)
    return lfilter(b, a, x)


def fondu(x, a=0.002, r=0.02):
    x = np.array(x, dtype=np.float64, copy=True)
    n = len(x)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        x[:na] *= np.linspace(0, 1, na) if x.ndim == 1 else np.linspace(0, 1, na)[:, None]
    if nr:
        x[-nr:] *= np.linspace(1, 0, nr) if x.ndim == 1 else np.linspace(1, 0, nr)[:, None]
    return x


def env_exp(t, attaque, tau):
    return (1 - np.exp(-t / max(attaque, 1e-5))) * np.exp(-t / tau)


def poser(buf, snd, t0, g=1.0):
    """Ajoute un son (mono ou stéréo) dans un tampon de même nature à t0 secondes (t0 peut être < 0)."""
    i = int(round(t0 * SR))
    if i < 0:
        snd, i = snd[-i:], 0
    if i >= len(buf):
        return
    s = snd[: len(buf) - i] * g
    buf[i:i + len(s)] += s


def pan_g(pan):
    """Gains gauche/droite à puissance constante (-1 gauche … +1 droite)."""
    a = (pan + 1) * np.pi / 4
    return np.cos(a), np.sin(a)


def poser_st(L, R, snd, t0, g=1.0, pan=0.0):
    gl, gr = pan_g(pan)
    poser(L, snd, t0, g * gl)
    poser(R, snd, t0, g * gr)


def bruit_forme(d, gain, graine, nper=2048):
    """Bruit blanc sculpté dans le temps et en fréquence par STFT : gain(t[1,T], f[F,1]) -> matrice F×T."""
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    x = r.standard_normal(n + nper)
    f, t, Z = stft(x, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    G = gain(t[None, :], np.maximum(f[:, None], 1.0))
    _, y = istft(Z * G, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    return y[:n]


def lent(d, vitesse, graine):
    """Courbe aléatoire lente et lisse entre 0 et 1 (rafales, houle) : `vitesse` = variations par seconde."""
    r = np.random.default_rng(graine)
    k = max(4, int(d * vitesse) + 3)
    pts = r.random(k)
    x = np.interp(np.linspace(0, k - 1, int(round(d * SR))), np.arange(k), pts)
    return uniform_filter1d(x, size=max(1, int(SR / max(vitesse, 0.1) * 0.5)))


def balayage_reso(src, fcs, q, nb=80):
    """Filtre résonant dont la fréquence suit la courbe fcs (par blocs, lissé)."""
    out = np.zeros(len(src))
    for b in np.array_split(np.arange(len(src)), nb):
        bb, aa = iirpeak(float(np.clip(fcs[b[0]], 30, SR / 2 - 200)), q, fs=SR)
        out[b] = lfilter(bb, aa, src[b])
    return uniform_filter1d(out, 3)


def ir_salle(rt=1.6, f_amorti=4500.0, predelai=0.018, graine=1, precoces=True, largeur=1.0):
    """Réponse impulsionnelle stéréo synthétique : réflexions précoces éparses + queue diffuse dont les aigus
    s'éteignent plus vite que les graves (RT(f) décroissant), graves < 90 Hz allégés. Énergie normalisée."""
    d = rt * 1.25 + predelai
    n = int(round(d * SR))
    r = np.random.default_rng(graine)
    ir = np.zeros((n, 2))
    for c in range(2):
        def g(t, f, c=c):
            rt_f = rt / (1 + (f / f_amorti) ** 1.1) + 0.05
            entree = np.clip((t - predelai) / 0.025, 0, 1) ** 1.5
            grave = 1 / np.sqrt(1 + (90 / f) ** 4)
            return np.exp(-6.9 * np.maximum(t - predelai, 0) / rt_f) * entree * grave
        ir[:, c] = bruit_forme(d, g, graine * 10 + c, nper=1024)[:n]
        if precoces:
            for k in range(9):
                tk = predelai * 0.4 + r.uniform(0.003, 0.055)
                a = 1.6 * np.exp(-tk / 0.04) * r.choice([-1, 1]) * r.uniform(0.4, 1.0)
                ir[int(tk * SR), c] += a
    ir[:, 0], ir[:, 1] = lp(ir[:, 0], 9000), lp(ir[:, 1], 9000)
    m = ir.mean(1, keepdims=True)
    ir = m + (ir - m) * largeur
    ir /= np.sqrt((ir ** 2).sum(0)).max() + 1e-12
    return ir


def reverb(x, ir, humide=0.25):
    """x mono ou stéréo -> stéréo (n, 2) de même longueur + queue de la réponse."""
    if x.ndim == 1:
        wet = np.stack([fftconvolve(x, ir[:, 0]), fftconvolve(x, ir[:, 1])], 1)
        sec = np.zeros_like(wet)
        sec[: len(x)] = x[:, None]
    else:
        wet = np.stack([fftconvolve(x[:, 0], ir[:, 0]), fftconvolve(x[:, 1], ir[:, 1])], 1)
        sec = np.zeros_like(wet)
        sec[: len(x)] = x
    return sec * (1 - humide) + wet * humide


def reverb_simple(x, duree=1.2, amorti=3000.0, graine=1, humide=0.3, predelai=0.012):
    """Réverbération extérieure du test (reprise telle quelle pour les sons repris) : x mono -> (n, 2)."""
    r = np.random.default_rng(graine)
    n = int(duree * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n + int(predelai * SR), 2))
    for c in range(2):
        b = r.standard_normal(n) * np.exp(-t * 6.9 / duree)
        sourd = lp(b, amorti * 0.35)
        mel = np.exp(-t * 3.0 / duree)
        ir[int(predelai * SR):, c] = b * mel + sourd * (1 - mel)
        ir[:, c] = lp(ir[:, c], amorti)
    ir /= np.sqrt((ir ** 2).sum(0)).max() + 1e-12
    wet = np.stack([fftconvolve(x, ir[:, 0]), fftconvolve(x, ir[:, 1])], 1)
    sec = np.zeros_like(wet)
    sec[: len(x)] = x[:, None]
    return sec * (1 - humide) + wet * humide


def st(L, R):
    return np.stack([L, R], 1)


def mono_st(x, pan=0.0):
    gl, gr = pan_g(pan)
    return np.stack([x * gl, x * gr], 1)


def boucler(x, xf=0.6):
    """x a été généré avec `xf` secondes de plus que la durée voulue : la suite (après la fin) est fondue
    dans le début à puissance constante -> la fin enchaîne sans couture sur le début (boucle parfaite)."""
    n = len(x) - int(xf * SR)
    nx = int(xf * SR)
    y = np.array(x[:n], copy=True)
    a = np.linspace(0, np.pi / 2, nx)
    fi, fo = np.sin(a), np.cos(a)
    if x.ndim == 2:
        fi, fo = fi[:, None], fo[:, None]
    y[:nx] = x[:nx] * fi + x[n:n + nx] * fo
    return y


def clic_bois(r, f1, f2, tau=0.02, dur=0.08):
    """Petit choc de bois/plastique : impulsion très courte excitant deux modes."""
    m = np.pad(r.standard_normal(int(0.0008 * SR)) * np.hanning(int(0.0008 * SR)), (0, int(dur * SR)))
    t = tt(len(m) / SR)
    x = reso(m, f1, 6) * np.exp(-t / tau) + 0.6 * reso(m, f2, 9) * np.exp(-t / (tau * 0.5))
    return x * 3


def goutte(r, f0, tau=0.008, monte=1.4, d=0.04):
    """« Plic » de goutte / bulle de Minnaert : sinus dont la fréquence monte."""
    t = tt(d)
    f = f0 * (1 + monte * t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.0008, tau)


def ecrire_wav(chemin: Path, x: np.ndarray, crete_db=-1.0, gain=None):
    """16 bits avec tramage TPDF. Sans `gain` : crête normalisée à `crete_db` dBFS. Renvoie le gain appliqué."""
    x = np.asarray(x, dtype=np.float64)
    if gain is None:
        x = x - x.mean(0)
        gain = 10 ** (crete_db / 20) / (np.abs(x).max() + 1e-12)
    x = x * gain
    chemin.parent.mkdir(parents=True, exist_ok=True)
    d = np.random.default_rng(0).triangular(-1, 0, 1, x.shape) / 32768
    wavfile.write(chemin, SR, np.clip(np.round((x + d) * 32767), -32768, 32767).astype(np.int16))
    return gain


# =====================================================================================================
# 3. Sons repris du test (audio/castor_son.py), quelques retouches
# =====================================================================================================
def s_impact_buche():
    """Bûche lâchée sur le barrage : choc de bois sourd, terre et boue, grondement du barrage."""
    r = np.random.default_rng(11)
    d = 1.4
    t = tt(d)
    f = 46 + 46 * np.exp(-t / 0.045)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.0015, 0.13)
    corps = np.zeros_like(t)
    for fm, a, tau in [(118, 0.55, 0.10), (196, 0.5, 0.075), (311, 0.33, 0.055), (447, 0.2, 0.04),
                       (628, 0.12, 0.028), (905, 0.06, 0.018)]:
        corps += a * np.sin(2 * np.pi * fm * (1 + 0.004 * r.standard_normal()) * t + r.random() * 6) * \
            env_exp(t, 0.001, tau)
    contact = lp(bp(r.standard_normal(len(t)), 300, 3200), 2400) * env_exp(t, 0.0004, 0.006)
    terre = bp(r.standard_normal(len(t)), 120, 900) * env_exp(t, 0.002, 0.07)
    grond = lp(r.standard_normal(len(t)), 110, 4) * env_exp(t, 0.01, 0.3)
    x = 1.0 * sub + 0.7 * corps + 0.55 * contact + 0.45 * terre + 1.4 * grond
    x = reverb_simple(fondu(x, 0.0005, 0.1), duree=0.9, amorti=2200, graine=5, humide=0.14, predelai=0.02)
    return x[: int(round(d * SR))]


def s_craquement():
    """Branchages qui craquent : brindilles qui cassent, fibres qui se déchirent, feuilles froissées."""
    r = np.random.default_rng(12)
    d = 1.1
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k, t0 in enumerate([0.004, 0.032, 0.085]):
        nb = r.integers(6, 12)
        pan = r.uniform(-0.4, 0.4)
        for j in range(nb):
            tj = t0 + r.uniform(0, 0.022)
            g = r.uniform(0.4, 1.0) * (1.0 - 0.25 * k)
            m = r.standard_normal(int(0.0015 * SR)) * np.hanning(int(0.0015 * SR))
            clic = reso(np.pad(m, (0, int(0.03 * SR))), r.uniform(700, 2200), r.uniform(4, 9))
            poser_st(L, R, clic * 3, tj, g, pan)
    for j in range(55):
        tj = r.exponential(0.16)
        if tj > 0.85:
            continue
        g = r.uniform(0.15, 0.6) * np.exp(-tj / 0.3)
        m = r.standard_normal(int(0.0008 * SR))
        clic = reso(np.pad(m, (0, int(0.02 * SR))), r.uniform(1800, 5500), r.uniform(6, 16))
        poser_st(L, R, clic * 3, tj, g, r.uniform(-0.7, 0.7))
    for c, buf in enumerate((L, R)):
        g = lp((r.random(n) > 0.55).astype(float), 70)
        fe = bp(np.random.default_rng(40 + c).standard_normal(n), 2200, 9000) * np.clip(g, 0, None)
        buf += fe * env_exp(tt(d), 0.008, 0.22) * 0.5
    return st(L, R)


def s_eclats():
    """Éclats qui retombent après un impact : copeaux, mottes de boue, gouttes d'eau."""
    r = np.random.default_rng(13)
    d = 1.5
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    sorte = ["copeau", "goutte", "motte", "copeau", "goutte", "copeau", "goutte", "motte", "copeau", "goutte",
             "copeau", "goutte"]
    temps = np.cumsum(r.uniform(0.05, 0.13, len(sorte))) + 0.08
    for k, (s, t0) in enumerate(zip(sorte, temps)):
        g = np.exp(-k / 6) * r.uniform(0.6, 1.0)
        pan = r.uniform(-0.6, 0.6)
        if s == "copeau":
            m = np.pad(r.standard_normal(int(0.001 * SR)), (0, int(0.04 * SR)))
            x = (reso(m, r.uniform(900, 1700), 7) + 0.6 * reso(m, r.uniform(2300, 3600), 9)) * 2.5
            if r.random() < 0.6:
                x2 = np.zeros(len(x) + int(0.05 * SR))
                x2[: len(x)] += x
                x2[int(0.045 * SR):int(0.045 * SR) + len(x)] += 0.4 * x
                x = x2
        elif s == "goutte":
            tg = tt(0.035)
            fg = r.uniform(900, 1400) * (1 + 1.4 * tg / 0.035)
            x = np.sin(2 * np.pi * np.cumsum(fg) / SR) * env_exp(tg, 0.001, 0.009) * 0.9
            x += hp(r.standard_normal(len(tg)), 3000) * env_exp(tg, 0.0003, 0.003) * 0.3
        else:
            tm = tt(0.12)
            x = bp(r.standard_normal(len(tm)), 150, 900) * env_exp(tm, 0.002, 0.025) * 1.4
            x += np.sin(2 * np.pi * 160 * tm) * env_exp(tm, 0.002, 0.03) * 0.5
        poser_st(L, R, x, t0, g, pan)
    wl = reverb_simple(L, 0.7, 2600, 31, 0.15)[:n]
    wr = reverb_simple(R, 0.7, 2600, 32, 0.15)[:n]
    return st(wl[:, 0], wr[:, 1])


def s_swing_buche():
    """Souffle court d'un objet lourd qui descend (finit pile au bout du fichier : le caler sur l'impact)."""
    d = 0.36

    def g(t, f):
        p = np.clip(t / d, 0, 1)
        fc = 380 * (1500 / 380) ** p
        a = np.sin(np.pi * np.clip(p * 0.62, 0, 1)) ** 2 * (p < 1)
        return a * np.exp(-0.5 * (np.log2(f / fc) / 0.8) ** 2)

    return fondu(bruit_forme(d, g, 14), 0.005, 0.004)


def s_huard():
    """Huard lointain : le cri plaintif à trois notes, très réverbéré, sourd."""
    r = np.random.default_rng(15)
    d = 2.9
    t = tt(d)
    pts_t = [0.0, 0.14, 0.95, 1.18, 1.95, 2.2, 2.9]
    pts_f = [520, 598, 615, 925, 940, 800, 790]
    f0 = np.interp(t, pts_t, pts_f) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 1.2) / 0.4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    x = np.sin(ph) + 0.32 * np.sin(2 * ph + 0.4) + 0.11 * np.sin(3 * ph + 1.1) + 0.04 * np.sin(4 * ph)
    a = np.interp(t, [0, 0.12, 0.9, 1.0, 1.2, 1.9, 2.05, 2.2, 2.45, 2.9],
                  [0, 0.8, 0.95, 0.7, 1.0, 0.95, 0.75, 0.85, 0.6, 0])
    x *= a
    x += bp(r.standard_normal(len(t)), 900, 2200) * a * 0.03
    x = lp(x, 2400, 2)
    return reverb_simple(fondu(x, 0.02, 0.2), duree=3.0, amorti=1800, graine=16, humide=0.62, predelai=0.06)


def s_whoosh_envol(d):
    """Grand souffle d'envol pendant le recul vers le ciel (S02) : bande de bruit qui monte, enfle, s'élargit."""
    D = d + 0.6

    def g(tm, f, graine_l=0):
        p = np.clip(tm / d, 0, 1)
        fc = 170 * (2100 / 170) ** (p ** 1.25)
        largeur = 0.9 + 0.6 * p
        a = np.where(tm < d, (p ** 1.4) * (1 - 0.55 * np.clip((p - 0.8) / 0.2, 0, 1)),
                     0.45 * np.exp(-(tm - d) / 0.25))
        a = a * (0.85 + 0.15 * np.sin(2 * np.pi * 0.9 * tm + graine_l))
        bande = np.exp(-0.5 * (np.log2(f / fc) / largeur) ** 2)
        grave = 0.35 * np.exp(-0.5 * (np.log2(f / 70) / 0.8) ** 2) * np.exp(-0.5 * ((p - 0.35) / 0.25) ** 2)
        return a * (bande + grave) * (f > 30)

    L = bruit_forme(D, lambda tm, f: g(tm, f, 0.0), 17)
    R = bruit_forme(D, lambda tm, f: g(tm, f, 1.7), 18)
    m = (L + R) / 2
    p = np.clip(tt(D) / d, 0, 1)
    largeur = 0.25 + 0.75 * p
    L, R = m + (L - m) * largeur, m + (R - m) * largeur
    fs = 450 * (1400 / 450) ** (p ** 1.2)
    sif = balayage_reso(np.random.default_rng(19).standard_normal(len(p)), fs, 18, 60) * (p ** 2) * 0.25
    return fondu(st(L + sif, R + sif), 0.05, 0.15)


def s_vent_altitude(d=8.0):
    """Vent d'altitude : souffle large en rafales + deux sifflements qui dérivent (boucle)."""
    D = d + 0.6
    n = int(round(D * SR))
    out = []
    for c in range(2):
        rafale = 0.35 + 0.65 * lent(D, 0.35, 400)
        x = bruit_forme(D, lambda tm, f: 1 / (1 + (f / 900) ** 2) * (f > 60) * (1 + 0.3 * (f < 250)), 410 + c)
        x *= rafale
        src = np.random.default_rng(420 + c).standard_normal(n)
        for fc0, fc1, gs in [(680, 900, 0.5), (1150, 1400, 0.3)]:
            fs = fc0 + (fc1 - fc0) * lent(D, 0.25, 430 + int(fc0))
            x += balayage_reso(src, fs, 30) * rafale ** 2 * gs
        out.append(x)
    return boucler(st(*out), 0.6)


def s_radio_souffle(d=4.0):
    """Ambiance « satellite » : souffle radio feutré, petits grésillements, nappe très grave (le vide)."""
    n = int(round(d * SR))
    t = tt(d)
    out = []
    for c in range(2):
        rc = np.random.default_rng(22 + c)
        souffle = bp(rc.standard_normal(n), 500, 5500) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t + c))
        gr = hp((rc.random(n) > 0.9993) * rc.standard_normal(n), 2500) * 2.0
        out.append(souffle * 0.5 + gr)
    nappe = (np.sin(2 * np.pi * 55 * t) + 0.4 * np.sin(2 * np.pi * 82.5 * t + 1) + 0.2 * np.sin(2 * np.pi * 110 * t)) \
        * (0.7 + 0.3 * np.sin(2 * np.pi * 0.3 * t)) * 0.18
    return fondu(st(out[0] + nappe, out[1] + nappe), 0.2, 0.4)


def s_tics_mesure(d):
    """Tics doux pendant le tracé de la mesure : un tic toutes les 3 images (pile sur les images)."""
    r = np.random.default_rng(23)
    n = int((d + 0.2) * SR)
    x = np.zeros(n)
    for k in range(int(d * FPS) // 3):
        tc = tt(0.03)
        f = 2150 if k % 2 == 0 else 1900
        c = (np.sin(2 * np.pi * f * tc) + 0.4 * np.sin(2 * np.pi * f * 2.3 * tc)) * env_exp(tc, 0.0004, 0.0035)
        c += bp(r.standard_normal(len(tc)), 2000, 6000) * env_exp(tc, 0.0002, 0.0012) * 0.4
        poser(x, c, k * 3 / FPS, 0.75 + 0.25 * r.random())
    return lp(x, 6000)


def s_ding():
    """« Ding » propre (cloche claire en la6) avec frappe et petite queue."""
    d = 1.8
    t = tt(d)
    f = 1760.0
    x = np.sin(2 * np.pi * f * t) * env_exp(t, 0.0008, 0.5)
    x += 0.16 * np.sin(2 * np.pi * f * 2.0 * t + 0.3) * env_exp(t, 0.0008, 0.4)
    x += 0.07 * np.sin(2 * np.pi * f * 3.01 * t) * env_exp(t, 0.0005, 0.18)
    x += 0.22 * np.sin(2 * np.pi * f * 2.76 * t) * env_exp(t, 0.0003, 0.035)
    return reverb_simple(fondu(x, 0.0005, 0.3), 1.4, 6000, 24, 0.22, 0.015)[: int(round(d * SR))]


def s_activite_eau(d=4.5):
    """Castors qui nagent et travaillent : coups de pattes dans l'eau, remous, petit plongeon (vers 2,2 s)."""
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    r = np.random.default_rng(25)
    for periode, pan0, pan1, g0 in [(0.42, -0.6, 0.1, 0.8), (0.36, 0.5, 0.2, 0.55)]:
        t0 = r.uniform(0, 0.2)
        while t0 < d - 0.2:
            ds = r.uniform(0.14, 0.22)
            ts_ = tt(ds)
            fc = r.uniform(450, 900)
            x = bp(r.standard_normal(len(ts_)), fc * 0.6, fc * 2.2) * np.sin(np.pi * ts_ / ds) ** 2
            poser_st(L, R, x, t0, g0 * r.uniform(0.6, 1.0), pan0 + (pan1 - pan0) * t0 / d)
            t0 += periode * r.uniform(0.85, 1.15)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(26 + c)
        buf += bp(rc.standard_normal(n), 250, 1400) * (0.3 + 0.7 * lent(d, 1.2, 27 + c)) * 0.25
    tp = tt(0.6)
    pl = bp(r.standard_normal(len(tp)), 400, 4000) * env_exp(tp, 0.004, 0.09)
    pl += np.sin(2 * np.pi * np.cumsum(180 * (1 + 2 * tp)) / SR) * env_exp(tp, 0.005, 0.05) * 0.6
    poser_st(L, R, pl, 2.2, 0.7, -0.4)
    return fondu(st(L, R), 0.1, 0.3)


def s_queue_claque():
    """Claquement de queue de castor sur l'eau : claque plate et sèche, « ploc » grave, gerbe, écho sur le lac."""
    r = np.random.default_rng(28)
    d = 2.6
    t = tt(d)
    n = len(t)
    claque = bp(r.standard_normal(n), 600, 7500) * env_exp(t, 0.0006, 0.0055) * 1.6
    claque += bp(r.standard_normal(n), 200, 900) * env_exp(t, 0.001, 0.02) * 0.9
    fb = 75 + 85 * (1 - np.exp(-t / 0.05))
    ploc = np.sin(2 * np.pi * np.cumsum(fb) / SR) * env_exp(t, 0.003, 0.08) * 0.9
    grain = lp((r.random(n) > 0.6).astype(float), 300)
    gerbe = bp(r.standard_normal(n), 1500, 9000) * grain * env_exp(np.maximum(t - 0.01, 0), 0.02, 0.22) * 0.55
    gerbe[: int(0.01 * SR)] = 0
    x = claque + ploc + gerbe
    for k in range(28):
        tg0 = 0.08 + r.exponential(0.25)
        if tg0 > 1.4:
            continue
        tg = tt(0.03)
        fg = r.uniform(900, 2200) * (1 + 1.2 * tg / 0.03)
        poser(x, np.sin(2 * np.pi * np.cumsum(fg) / SR) * env_exp(tg, 0.001, 0.007), tg0,
              r.uniform(0.08, 0.3) * np.exp(-tg0 / 0.6))
    ech = np.zeros(n)
    for dt, g in [(0.23, 0.22), (0.47, 0.11)]:
        poser(ech, lp(x, 1800), dt, g)
    return reverb_simple(fondu(x + ech, 0.0003, 0.2), 1.6, 3500, 29, 0.2, 0.02)[:n]


def s_branches_portees():
    """Branches feuillues portées / traînées : froissement de feuilles, brindilles qui raclent."""
    r = np.random.default_rng(30)
    d = 1.8
    n = int(round(d * SR))
    t = tt(d)
    e = np.sin(np.pi * t / d) ** 0.8
    out = []
    for c in range(2):
        rc = np.random.default_rng(31 + c)
        feuilles = bp(rc.standard_normal(n), 2000, 8500) * lp((rc.random(n) > 0.6).astype(float), 45)
        racle = bp(rc.standard_normal(n), 350, 1600) * lp((rc.random(n) > 0.8).astype(float), 25) * 0.8
        out.append((feuilles + racle) * e)
    for k in range(7):
        tj = r.uniform(0.1, d - 0.2)
        m = np.pad(r.standard_normal(int(0.001 * SR)), (0, int(0.02 * SR)))
        clic = reso(m, r.uniform(1500, 4000), 10) * 2
        i = int(tj * SR)
        for c in range(2):
            out[c][i:i + len(clic)] += clic[: n - i] * r.uniform(0.3, 0.7)
    return st(*out)


def s_boue_tassee():
    """Trois tapes de boue tassée (pattes de castor) à 0 / 0,5 / 1,25 s : claque humide, succion, bulles."""
    r = np.random.default_rng(33)
    d = 2.2
    x = np.zeros(int(round(d * SR)))
    for k, t0 in enumerate([0.0, 0.5, 1.25]):
        tm = tt(0.4)
        claque = bp(r.standard_normal(len(tm)), 180, 1300) * env_exp(tm, 0.0015, 0.022) * 1.3
        claque += np.sin(2 * np.pi * 170 * tm + 0.5) * env_exp(tm, 0.002, 0.035) * 0.6
        tsu = np.maximum(tm - 0.035, 0)
        succion = bp(r.standard_normal(len(tm)), 600, 2000) * lp((r.random(len(tm)) > 0.5).astype(float), 120) \
            * env_exp(tsu, 0.01, 0.05) * (tm > 0.035) * 0.7
        y = claque + succion
        for j in range(r.integers(1, 4)):
            poser(y, goutte(r, r.uniform(500, 1000), 0.006, 1.0, 0.025), 0.06 + r.uniform(0, 0.12), 0.25)
        poser(x, y, t0, 1.0 - 0.15 * k)
    return reverb_simple(fondu(x, 0.0005, 0.05), 0.5, 2500, 34, 0.1)[: len(x)]


def s_etincelle():
    """Petite étincelle sonore (clin d'œil, dents qui brillent) : quatre « tings » cristallins en arpège."""
    d = 1.4
    x = np.zeros(int(round(d * SR)))
    for k, f in enumerate([2349.3, 2960.0, 3520.0, 4698.6]):
        t = tt(0.9)
        p = np.sin(2 * np.pi * f * t) + np.sin(2 * np.pi * (f + 4) * t)
        p += 0.2 * np.sin(2 * np.pi * f * 2.01 * t)
        poser(x, p * env_exp(t, 0.0008, 0.16 + 0.04 * k) * 0.4, k * 0.035, 1.0 - 0.12 * k)
    r = np.random.default_rng(35)
    ta = tt(0.3)
    poser(x, hp(r.standard_normal(len(ta)), 6000) * np.sin(np.pi * ta / 0.3) ** 2 * 0.1, 0.0)
    return reverb_simple(fondu(x, 0.0005, 0.2), 1.0, 8000, 36, 0.25)[: len(x)]


# =====================================================================================================
# 4. Nouveaux bruitages
# =====================================================================================================
IR_PIECE = None   # petite pièce (bureau 2007)
IR_EXT = None     # extérieur (forêt, lac)
IR_EAU = None     # sous l'eau (sombre, court)


def irs():
    global IR_PIECE, IR_EXT, IR_EAU
    if IR_PIECE is None:
        IR_PIECE = ir_salle(rt=0.35, f_amorti=5000, predelai=0.004, graine=3)
        IR_EXT = ir_salle(rt=1.1, f_amorti=2600, predelai=0.025, graine=4, precoces=False)
        IR_EAU = ir_salle(rt=0.6, f_amorti=700, predelai=0.01, graine=5, precoces=False)


def touche(r, force=1.0, espace=False):
    """Une frappe de touche de clavier (clavier de bureau des années 2000) : appui (le capuchon touche le fond :
    clic plastique sec + petit coup sourd du châssis) puis relâchement 70-130 ms après, plus léger.
    Renvoie (son mono, instant du relâchement)."""
    d = 0.3
    n = int(round(d * SR))
    x = np.zeros(n)
    k = 0.72 if espace else 1.0  # barre d'espace : plus grave, avec cliquetis de la tige stabilisatrice
    for i_ev, (t0, g) in enumerate([(0.0, 1.0), (r.uniform(0.07, 0.13), 0.45)]):
        imp = np.pad(r.standard_normal(int(0.0006 * SR)) * np.hanning(int(0.0006 * SR)), (0, int(0.06 * SR)))
        te = tt(len(imp) / SR)
        clic = np.zeros(len(imp))
        for fm, q, a, tau in [(2400 * k, 7, 1.0, 0.006), (4100 * k, 10, 0.6, 0.004), (6300, 12, 0.35, 0.002),
                              (1250 * k, 5, 0.5, 0.009)]:
            clic += a * reso(imp, fm * r.uniform(0.9, 1.1), q) * np.exp(-te / tau)
        sourd = lp(imp, 700) * 6 * np.exp(-te / 0.012) * (1.0 if i_ev == 0 else 0.3)
        corps = np.sin(2 * np.pi * (230 * k) * te) * env_exp(te, 0.0005, 0.01) * 0.25 * (i_ev == 0)
        ev = (clic * 3 + sourd + corps) * g * force
        if espace and i_ev == 0:  # cliquetis de la tige
            ev2 = np.zeros(len(ev))
            poser(ev2, ev * 0.4, 0.0035)
            ev = ev + ev2
        poser(x, ev, t0)
    return x


def s_clavier_rafale():
    """Rafale de frappe au clavier (quelqu'un tape une recherche) : rythme humain irrégulier, mots séparés par
    la barre d'espace, une hésitation, puis « Entrée » plus appuyée à la fin (≈ 2,9 s). Petite pièce."""
    irs()
    r = np.random.default_rng(201)
    d = 3.4
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    mots = [6, 4, 7, 5]  # nombre de lettres par mot
    t = 0.05
    for i, nb in enumerate(mots):
        for j in range(nb):
            pan = r.uniform(-0.35, 0.25)
            poser_st(L, R, touche(r, r.uniform(0.55, 0.95)), t, 1.0, pan)
            t += float(np.clip(r.lognormal(np.log(0.085), 0.35), 0.045, 0.2))
        if i == 1:
            t += 0.28  # hésitation
        if i < len(mots) - 1:
            poser_st(L, R, touche(r, 0.9, espace=True), t, 1.0, 0.1)
            t += float(np.clip(r.lognormal(np.log(0.11), 0.3), 0.06, 0.25))
    t += 0.18
    poser_st(L, R, touche(r, 1.35), t, 1.0, 0.35)  # Entrée
    y = reverb(st(L, R), IR_PIECE, 0.18)[:n]
    return fondu(y, 0.001, 0.1)


def s_clavier_touches():
    """Quatre touches isolées (≈ 0,0 / 0,45 / 0,85 / 1,4 s), dont une barre d'espace (la 3e) : pour caler une
    frappe sur un geste précis du chercheur."""
    irs()
    r = np.random.default_rng(202)
    d = 1.9
    n = int(round(d * SR))
    x = np.zeros(n)
    for t0, f, esp in [(0.0, 0.9, False), (0.45, 0.75, False), (0.85, 0.95, True), (1.4, 1.1, False)]:
        poser(x, touche(r, f, esp), t0)
    return reverb(x, IR_PIECE, 0.18)[:n]


def s_clavier_entree():
    """Une seule touche « Entrée » franche (validation)."""
    irs()
    r = np.random.default_rng(203)
    x = touche(r, 1.4)
    return reverb(x, IR_PIECE, 0.18)[: len(x)]


def bouton_souris(r, g=1.0):
    """Micro-interrupteur de souris : clic métallique très sec (3-7 kHz) + coque plastique ; relâchement 60 ms."""
    n = int(0.16 * SR)
    x = np.zeros(n)
    for t0, a in [(0.0, 1.0), (0.062, 0.55)]:
        imp = np.pad(r.standard_normal(int(0.00025 * SR)), (0, int(0.04 * SR)))
        te = tt(len(imp) / SR)
        ev = reso(imp, 4600 * r.uniform(0.97, 1.03), 14) * np.exp(-te / 0.0018) * 1.0
        ev += reso(imp, 7200, 16) * np.exp(-te / 0.0012) * 0.6
        ev += reso(imp, 1700, 5) * np.exp(-te / 0.005) * 0.6
        ev += lp(imp, 900) * np.exp(-te / 0.006) * 3
        poser(x, ev * a * g * 3, t0)
    return x


def s_souris_clic():
    """Clic de souris (appui + relâchement)."""
    irs()
    r = np.random.default_rng(211)
    x = bouton_souris(r)
    return reverb(x, IR_PIECE, 0.12)[: len(x)]


def s_souris_double_clic():
    """Double-clic de souris (deux clics à 0,0 et 0,17 s)."""
    irs()
    r = np.random.default_rng(212)
    x = np.zeros(int(0.4 * SR))
    poser(x, bouton_souris(r), 0.0)
    poser(x, bouton_souris(r, 0.9), 0.17)
    return reverb(x, IR_PIECE, 0.12)[: len(x)]


def s_ui_zoom_bloup():
    """Petit son d'interface 2007 quand l'image satellite zoome : « bloup » rond (bulle qui monte de 260 à
    780 Hz), un second plus aigu juste derrière, un léger souffle de zoom. Doux, pas un bip."""
    irs()
    r = np.random.default_rng(221)
    d = 0.7
    x = np.zeros(int(round(d * SR)))
    for t0, f0, f1, g in [(0.0, 260, 780, 1.0), (0.055, 420, 1150, 0.45)]:
        t = tt(0.16)
        f = f0 + (f1 - f0) * (1 - np.exp(-t / 0.035))
        ph = 2 * np.pi * np.cumsum(f) / SR
        b = (np.sin(ph) + 0.18 * np.sin(2 * ph)) * env_exp(t, 0.004, 0.038)
        poser(x, b * g, t0)
    souffle = bruit_forme(0.35, lambda tm, fr: np.exp(-0.5 * (np.log2(fr / (900 + 4000 * tm / 0.35)) / 0.7) ** 2)
                          * np.sin(np.pi * np.clip(tm / 0.35, 0, 1)) ** 2, 222)
    poser(x, souffle * 0.12, 0.0)
    y = reverb(lp(x, 6000), IR_PIECE, 0.25)
    return fondu(y[: int(round(d * SR))], 0.0005, 0.1)


def s_ventilateur_pc(d=8.0):
    """Ventilateur d'ordinateur de bureau (2007) : souffle d'air feutré, ronronnement du moteur (passage des
    pales ≈ 230 Hz et harmoniques, légèrement instable), sifflement du disque dur (120 Hz), et de temps en
    temps le grattement de la tête du disque dur. Boucle."""
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    r = np.random.default_rng(231)
    out = []
    for c in range(2):
        air = bruit_forme(D, lambda tm, f: (1 / (1 + (f / 1100) ** 2)) * np.exp(-0.5 * (np.log2(f / 650) / 1.6) ** 2)
                          * (f > 80), 232 + c)
        out.append(air * 0.9)
    wob = 1 + 0.004 * (lent(D, 0.5, 233) - 0.5)
    ph = 2 * np.pi * np.cumsum(228 * wob) / SR
    moteur = 0.10 * np.sin(ph) + 0.05 * np.sin(2 * ph + 1) + 0.025 * np.sin(3 * ph + 2) + 0.01 * np.sin(4 * ph)
    moteur *= 1 + 0.25 * np.sin(2 * np.pi * 32.6 * t)  # modulation à la vitesse de rotation
    disque = 0.035 * np.sin(2 * np.pi * 120 * t) + 0.012 * np.sin(2 * np.pi * 240 * t + 0.5)
    tete = np.zeros(n)
    t0 = 0.8
    while t0 < D - 0.5:  # salves de la tête de lecture
        for k in range(r.integers(3, 9)):
            imp = np.pad(r.standard_normal(int(0.0004 * SR)), (0, int(0.012 * SR)))
            poser(tete, reso(imp, r.uniform(1800, 3200), 6) * np.exp(-tt(len(imp) / SR) / 0.002), t0 + k * r.uniform(0.012, 0.03), 0.6)
        t0 += r.uniform(1.4, 3.5)
    tete = lp(tete, 4000)
    y = st(out[0] + moteur + disque + tete * 0.9, out[1] + moteur * 0.95 + disque + tete * 0.7)
    return boucler(y, 0.6)


def s_whoosh_planete():
    """Whoosh spatial de la Terre qui tourne / caméra qui passe en orbite (≈ 3,6 s) : grondement grave qui
    enfle, souffle « jet » à effet de phase qui traverse de gauche à droite, scintillement aigu discret (étoiles),
    culmine vers 1,6 s puis s'éteint."""
    d = 3.6
    t = tt(d)
    n = len(t)
    pic = 1.6
    env = np.where(t < pic, (t / pic) ** 2.2, np.exp(-(t - pic) / 0.7))

    def g(tm, f):
        p = np.clip(tm / pic, 0, 1.5)
        fc = 250 * (2400 / 250) ** np.clip(p, 0, 1)
        return np.exp(-0.5 * (np.log2(f / fc) / 1.1) ** 2) * (f > 40)

    base = bruit_forme(d, g, 241)
    # effet de phase (flanger) : somme avec une copie retardée de 0,6 à 6 ms qui varie
    retard = (0.0006 + 0.0054 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.42 * t - 1.2))) * SR
    idx = np.arange(n) - retard
    jet = base + np.interp(idx, np.arange(n), base, left=0)
    jet *= env
    # traversée gauche -> droite
    pan = np.clip(-0.8 + 1.6 * t / d, -1, 1)
    a = (pan + 1) * np.pi / 4
    L, R = jet * np.cos(a), jet * np.sin(a)
    # grondement
    gr = lp(np.random.default_rng(242).standard_normal(n), 90, 4) * 6
    gr += np.sin(2 * np.pi * np.cumsum(38 + 12 * env) / SR) * 0.35
    gr *= np.where(t < pic + 0.2, (t / (pic + 0.2)) ** 1.5, np.exp(-(t - pic - 0.2) / 0.9))
    # scintillement d'étoiles : petits sinus aigus désaccordés
    r = np.random.default_rng(243)
    sc = np.zeros((n, 2))
    for k in range(14):
        f = r.choice([2637.0, 3136.0, 3520.0, 3951.1, 4698.6]) * (1 + 0.003 * r.standard_normal())
        t0 = r.uniform(0.3, 2.6)
        tk = tt(1.0)
        s = np.sin(2 * np.pi * f * tk) * env_exp(tk, 0.05, 0.25) * 0.05
        poser(sc, mono_st(s, r.uniform(-0.8, 0.8)), t0)
    y = st(L + gr, R + gr) + sc
    irs()
    return fondu(reverb(y, IR_EXT, 0.25)[:n], 0.01, 0.2)


def s_repere_carte():
    """Repère qui tombe et se plante sur la carte : petit choc boisé (cheville de bois sur table) avec un
    rebond, puis un « ding » léger et clair (mi7) 0,09 s après l'impact. Impact à 0,0 s."""
    irs()
    r = np.random.default_rng(251)
    d = 1.6
    x = np.zeros(int(round(d * SR)))
    for t0, g in [(0.0, 1.0), (0.055, 0.3)]:
        te = tt(0.15)
        choc = np.zeros(len(te))
        for fm, a, tau in [(920, 1.0, 0.028), (2150, 0.55, 0.014), (3600, 0.25, 0.007), (240, 0.7, 0.02)]:
            choc += a * np.sin(2 * np.pi * fm * r.uniform(0.98, 1.02) * te + r.random() * 6) * env_exp(te, 0.0004, tau)
        choc += lp(r.standard_normal(len(te)), 3000) * env_exp(te, 0.0002, 0.002) * 0.8
        poser(x, choc * g, t0)
    tb = tt(1.4)
    f = 2637.0
    ding = np.sin(2 * np.pi * f * tb) * env_exp(tb, 0.001, 0.45) + 0.12 * np.sin(2 * np.pi * f * 2.0 * tb) * \
        env_exp(tb, 0.001, 0.2) + 0.15 * np.sin(2 * np.pi * f * 2.76 * tb) * env_exp(tb, 0.0005, 0.03)
    poser(x, ding * 0.35, 0.09)
    return reverb(fondu(x, 0.0003, 0.2), IR_EXT, 0.18)[: len(x)]


def s_question_comique():
    """« ? » comique : petit « toc » de woodblock puis un sifflet à coulisse qui monte en questionnant
    (520 -> 1060 Hz, léger dépassement, vibrato), avec souffle d'air. ≈ 0,8 s."""
    irs()
    r = np.random.default_rng(261)
    d = 0.95
    x = np.zeros(int(round(d * SR)))
    poser(x, clic_bois(r, 1150, 2900, 0.025) * 0.5, 0.0)
    ts = tt(0.62)
    p = np.clip(ts / 0.38, 0, 1)
    courbe = 1 - (1 - p) ** 3
    f = 520 + 560 * courbe + 25 * np.sin(np.pi * np.clip((ts - 0.3) / 0.16, 0, 1)) * (ts > 0.3)
    f *= 1 + 0.012 * np.sin(2 * np.pi * 6.5 * ts) * np.clip((ts - 0.28) / 0.1, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    a = np.clip(ts / 0.04, 0, 1) * np.clip((0.62 - ts) / 0.12, 0, 1)
    ton = (np.sin(ph) + 0.12 * np.sin(2 * ph) + 0.04 * np.sin(3 * ph)) * a
    souffle = balayage_reso(r.standard_normal(len(ts)), f, 6, 50) * a * 0.15
    poser(x, (ton + souffle) * 0.7, 0.06)
    return reverb(fondu(x, 0.0005, 0.1), IR_PIECE, 0.2)[: len(x)]


def croc(r, g=1.0):
    """Un coup d'incisives dans le bois : raclement fibreux (copeaux arrachés, grain de crépitements) + petit
    craquement sourd + résonance du tronc."""
    d = r.uniform(0.07, 0.11)
    t = tt(d + 0.06)
    n = len(t)
    e = np.clip(t / (d * 0.7), 0, 1) ** 1.5 * np.clip((d - t) / (d * 0.3), 0, 1)
    racle = bp(r.standard_normal(n), 1300, 7500) * lp((r.random(n) > 0.7).astype(float), 400) * e
    cre = np.zeros(n)
    for k in range(r.integers(5, 12)):
        imp = np.pad(r.standard_normal(int(0.0005 * SR)), (0, int(0.015 * SR)))
        poser(cre, reso(imp, r.uniform(1800, 5200), r.uniform(5, 12)) * 2, r.uniform(0, d), r.uniform(0.3, 1.0))
    crunch = bp(r.standard_normal(n), 250, 1600) * env_exp(np.maximum(t - d * 0.6, 0), 0.001, 0.012) * (t > d * 0.6)
    x = racle * 0.8 + cre * 0.7 + crunch * 1.4
    x += 0.35 * reso(x, 420 * r.uniform(0.95, 1.05), 3) + 0.2 * reso(x, 980, 4)  # le tronc résonne
    return x * g


def s_rongement_bois(d=4.0):
    """Castor qui ronge un tronc : séries rapides de coups d'incisives (≈ 6-7 par seconde) avec de petites
    pauses, copeaux qui tombent. Boucle sans couture."""
    irs()
    D = d + 0.3
    n = int(round(D * SR))
    r = np.random.default_rng(271)
    L, R = np.zeros(n), np.zeros(n)
    t = 0.0
    while t < D:
        nb = r.integers(5, 10)
        for k in range(nb):
            poser_st(L, R, croc(r, r.uniform(0.6, 1.0)), t, 1.0, r.uniform(-0.15, 0.15))
            t += r.uniform(0.13, 0.17)
        if r.random() < 0.6:  # un copeau tombe
            poser_st(L, R, clic_bois(r, r.uniform(900, 1600), r.uniform(2400, 3600), 0.01) * 0.25,
                     t + r.uniform(0.05, 0.2), 1.0, r.uniform(-0.5, 0.5))
        t += r.uniform(0.15, 0.4)
    y = reverb(st(L, R), IR_EXT, 0.12)[:n]
    return boucler(y, 0.3)


def craquer(r, d, densite, f_lo, f_hi, q=(4, 9), g=1.0):
    """Salve de craquements (bois qui cède) : micro-clics résonants très serrés pendant d secondes."""
    x = np.zeros(int((d + 0.05) * SR))
    for k in range(int(densite * d)):
        imp = np.pad(r.standard_normal(int(0.0012 * SR)) * np.hanning(int(0.0012 * SR)), (0, int(0.03 * SR)))
        poser(x, reso(imp, r.uniform(f_lo, f_hi), r.uniform(*q)) * 3, r.uniform(0, d) ** 1.3 / d ** 0.3,
              r.uniform(0.3, 1.0) * g)
    return x


def grincement(r, d, rate0, rate1):
    """Grincement de bois sous tension (frottement collé-glissé) : train d'impulsions irrégulier dont la cadence
    varie, filtré par les modes du tronc."""
    t = tt(d)
    rate = rate0 + (rate1 - rate0) * (t / d) + 6 * (lent(d, 3, int(r.integers(1000))) - 0.5)
    ph = np.cumsum(rate) / SR
    trains = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * (0.6 + 0.4 * r.random(len(t)))
    x = sum(reso(trains, f, q) * a for f, q, a in [(190, 8, 1.0), (430, 9, 0.7), (960, 7, 0.4), (1700, 6, 0.2)])
    return x * np.sin(np.pi * t / d) ** 0.7


def s_arbre_chute():
    """Arbre qui cède et tombe (≈ 5,6 s) : grincements de la fibre (0,0-1,5 s), petit craquement (0,7 s), grand
    craquement qui fend le tronc (1,55 s), chute dans le froissement des feuilles (1,8-3,2 s), IMPACT au sol
    à 3,2 s (choc grave, branches qui cassent, feuilles), rebond, puis feuilles et brindilles qui se posent."""
    irs()
    r = np.random.default_rng(281)
    d = 5.6
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    poser_st(L, R, grincement(r, 0.65, 28, 45) * 1.6, 0.05, 1.0, -0.1)
    poser_st(L, R, grincement(r, 0.7, 35, 70) * 2.0, 0.85, 1.0, 0.0)
    poser_st(L, R, craquer(r, 0.12, 120, 600, 2600) * 0.9, 0.7, 1.0, -0.15)
    # grand craquement : salve dense + coup sourd du tronc qui se fend
    poser_st(L, R, craquer(r, 0.32, 400, 400, 3000, (3, 7)) * 0.9, 1.55, 1.0, 0.0)
    tb = tt(0.6)
    fend = np.sin(2 * np.pi * np.cumsum(90 + 60 * np.exp(-tb / 0.05)) / SR) * env_exp(tb, 0.002, 0.12)
    fend += bp(r.standard_normal(len(tb)), 150, 1200) * env_exp(tb, 0.001, 0.05)
    poser_st(L, R, fend * 0.8, 1.56)
    # chute : la couronne fend l'air, feuilles qui froissent de plus en plus fort, de gauche à droite

    def g_chute(tm, f):
        p = np.clip(tm / 1.4, 0, 1)
        return (p ** 2) * np.exp(-0.5 * (np.log2(f / (900 + 2500 * p)) / 1.3) ** 2) * (tm < 1.4)

    for c, buf in enumerate((L, R)):
        air = bruit_forme(1.45, g_chute, 282 + c)
        feuilles = bp(np.random.default_rng(284 + c).standard_normal(len(air)), 2500, 10000) * \
            lp((np.random.default_rng(286 + c).random(len(air)) > 0.55).astype(float), 60) * \
            np.clip(tt(1.45) / 1.4, 0, 1) ** 2
        poser(buf, (air * 1.2 + feuilles * 0.8) * (0.7 if c == 0 else 1.0), 1.8)
    # impact
    ti = 3.2
    tm = tt(1.6)
    sub = np.sin(2 * np.pi * np.cumsum(42 + 50 * np.exp(-tm / 0.06)) / SR) * env_exp(tm, 0.002, 0.25)
    sol = bp(r.standard_normal(len(tm)), 60, 500) * env_exp(tm, 0.003, 0.15)
    contact = bp(r.standard_normal(len(tm)), 300, 3000) * env_exp(tm, 0.0005, 0.02)
    poser_st(L, R, (sub * 1.4 + sol * 1.0 + contact * 0.6), ti)
    poser_st(L, R, craquer(r, 0.5, 160, 900, 4500, (4, 10)) * 0.55, ti + 0.01, 1.0, 0.2)
    poser_st(L, R, craquer(r, 0.6, 60, 1500, 5500, (6, 14)) * 0.35, ti + 0.15, 1.0, -0.3)
    for c, buf in enumerate((L, R)):  # feuilles qui s'écrasent puis se posent
        nn = len(tt(2.3))
        fe = bp(np.random.default_rng(288 + c).standard_normal(nn), 2000, 11000) * \
            lp((np.random.default_rng(290 + c).random(nn) > 0.5).astype(float), 80)
        poser(buf, fe * env_exp(tt(2.3), 0.01, 0.5) * 1.0, ti)
    tr = tt(0.5)  # rebond du tronc
    poser_st(L, R, (np.sin(2 * np.pi * 55 * tr) * env_exp(tr, 0.003, 0.08) + bp(r.standard_normal(len(tr)), 80, 600)
                    * env_exp(tr, 0.002, 0.04)) * 0.5, ti + 0.24)
    y = reverb(st(L, R), IR_EXT, 0.22)[:n]
    return fondu(y, 0.002, 0.4)


def s_eclaboussure():
    """Éclaboussure moyenne (quelque chose tombe ou plonge dans l'eau) : impact, « ploc » de la cavité d'air,
    gerbe qui retombe, gouttes. Impact à 0,0 s."""
    irs()
    r = np.random.default_rng(291)
    d = 1.8
    t = tt(d)
    n = len(t)
    impact = bp(r.standard_normal(n), 300, 6000) * env_exp(t, 0.001, 0.012) * 1.2
    fb = 90 + 150 * (1 - np.exp(-t / 0.06))
    ploc = np.sin(2 * np.pi * np.cumsum(fb) / SR) * env_exp(np.maximum(t - 0.015, 0), 0.004, 0.07) * (t > 0.015) * 0.9
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(292 + c)
        grain = lp((rc.random(n) > 0.55).astype(float), 250)
        gerbe = bp(rc.standard_normal(n), 900, 9000) * grain * env_exp(np.maximum(t - 0.02, 0), 0.03, 0.18)
        buf += impact + ploc + gerbe * 0.7
    for k in range(30):
        tg0 = 0.12 + r.exponential(0.25)
        if tg0 > 1.3:
            continue
        poser_st(L, R, goutte(r, r.uniform(700, 2400), 0.007, 1.2, 0.03), tg0, r.uniform(0.08, 0.3) *
                 np.exp(-tg0 / 0.6), r.uniform(-0.7, 0.7))
    return fondu(reverb(st(L, R), IR_EXT, 0.15)[:n], 0.0003, 0.2)


def s_bulles_eau():
    """Bulles sous l'eau (≈ 2 s) : quelques grosses bulles graves « gloup » puis un chapelet de petites bulles
    qui montent, étouffé comme entendu sous la surface."""
    irs()
    r = np.random.default_rng(301)
    d = 2.2
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k in range(4):
        poser_st(L, R, goutte(r, r.uniform(160, 300), 0.03, 0.8, 0.12) * 1.0, 0.02 + k * r.uniform(0.07, 0.12),
                 1.0, r.uniform(-0.3, 0.3))
    t0 = 0.25
    while t0 < 1.8:
        f0 = r.uniform(400, 1300) * (1 + 0.4 * t0)
        poser_st(L, R, goutte(r, f0, r.uniform(0.008, 0.02), r.uniform(0.6, 1.4), 0.05),
                 t0, r.uniform(0.25, 0.7) * np.exp(-max(0, t0 - 1.0) / 0.5), r.uniform(-0.6, 0.6))
        t0 += r.exponential(0.045) + 0.012
    y = st(lp(L, 2600), lp(R, 2600))
    return fondu(reverb(y, IR_EAU, 0.35)[:n], 0.001, 0.3)


def s_ambiance_sous_marine(d=10.0):
    """Ambiance sous-marine étouffée (boucle) : grondement sourd qui ondule, pression grave, chapelets de
    bulles lointaines, craquements très lointains, tout filtré comme sous la surface."""
    irs()
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    r = np.random.default_rng(311)
    out = []
    houle = 0.55 + 0.45 * lent(D, 0.12, 312)
    for c in range(2):
        gr = bruit_forme(D, lambda tm, f: 1 / (1 + (f / 220) ** 2.5) * (f > 25), 313 + c) * houle
        gr += bp(np.random.default_rng(315 + c).standard_normal(n), 300, 700) * 0.08 * lent(D, 0.3, 317 + c)
        out.append(gr)
    L, R = out
    L, R = L + 0.12 * np.sin(2 * np.pi * 64 * t) * houle, R + 0.12 * np.sin(2 * np.pi * 64 * t + 0.4) * houle
    t0 = 0.6
    while t0 < D - 1:
        pan = r.uniform(-0.8, 0.8)
        for k in range(r.integers(4, 12)):
            poser_st(L, R, goutte(r, r.uniform(300, 900), 0.015, 0.8, 0.06) * 0.25, t0 + k * r.uniform(0.04, 0.09),
                     1.0, pan)
        t0 += r.uniform(1.2, 3.0)
    y = st(lp(L, 1200), lp(R, 1200))
    return boucler(reverb(y, IR_EAU, 0.4)[:n], 0.6)


def s_glace_formation():
    """La glace se forme à la surface (≈ 4 s) : crépitements cristallins de plus en plus denses, tintements
    vitreux, deux « piou » dispersifs typiques d'un lac gelé (aigus d'abord, graves ensuite), craquement sourd."""
    irs()
    r = np.random.default_rng(321)
    d = 4.2
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    nb = 260
    for k in range(nb):
        u = r.random()
        t0 = 0.05 + (d - 0.9) * u ** 0.6  # de plus en plus dense
        imp = np.pad(r.standard_normal(int(0.0004 * SR)), (0, int(0.02 * SR)))
        cl = reso(imp, r.uniform(3000, 11000), r.uniform(15, 40)) * 3
        poser_st(L, R, cl, t0, r.uniform(0.1, 0.5) * (0.4 + 0.6 * t0 / d), r.uniform(-0.8, 0.8))
    for k in range(9):  # tintements vitreux
        tg = tt(0.8)
        f = r.uniform(2800, 5600)
        s = (np.sin(2 * np.pi * f * tg) + 0.4 * np.sin(2 * np.pi * f * 2.71 * tg)) * env_exp(tg, 0.0005, 0.14)
        poser_st(L, R, s * 0.12, r.uniform(0.4, d - 0.9), 1.0, r.uniform(-0.7, 0.7))
    for t0, pan, g in [(1.3, -0.4, 0.22), (2.9, 0.5, 0.18)]:  # « piou » dispersif de la glace
        tp = tt(0.45)
        f = 300 + 5200 * np.exp(-tp / 0.07)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(tp, 0.001, 0.16)
        poser_st(L, R, s * g, t0, 1.0, pan)
    tc = tt(0.4)  # craquement sourd de la plaque
    poser_st(L, R, (bp(r.standard_normal(len(tc)), 80, 900) * env_exp(tc, 0.002, 0.05)
                    + np.sin(2 * np.pi * 70 * tc) * env_exp(tc, 0.002, 0.08) * 0.5) * 0.6, 2.2)
    y = reverb(st(L, R), IR_EXT, 0.3)[:n]
    return fondu(y, 0.01, 0.4)


def s_vent_hiver(d=10.0):
    """Vent d'hiver (boucle) : rafales froides plus âpres que le vent d'altitude, sifflements plus aigus,
    poudrerie (neige soufflée qui grésille)."""
    D = d + 0.6
    n = int(round(D * SR))
    out = []
    rafale = 0.25 + 0.75 * lent(D, 0.45, 331) ** 1.3
    for c in range(2):
        x = bruit_forme(D, lambda tm, f: 1 / (1 + (f / 1600) ** 2) * (f > 70) * (1 + 0.5 * (f < 300)), 332 + c)
        x *= rafale
        src = np.random.default_rng(334 + c).standard_normal(n)
        for fc0, fc1, gs in [(900, 1300, 0.55), (1500, 2100, 0.3), (620, 760, 0.3)]:
            fs = fc0 + (fc1 - fc0) * lent(D, 0.3, 336 + int(fc0) + c)
            x += balayage_reso(src, fs, 35) * rafale ** 2.2 * gs
        neige = hp(np.random.default_rng(340 + c).standard_normal(n), 5000) * \
            lp((np.random.default_rng(342 + c).random(n) > 0.6).astype(float), 200) * rafale ** 3 * 0.25
        out.append(x + neige)
    return boucler(st(*out), 0.6)


def tic_horloge(r, f1=1500, f2=3800, g=1.0):
    """Tic boisé d'horloge mécanique."""
    return clic_bois(r, f1 * r.uniform(0.98, 1.02), f2 * r.uniform(0.98, 1.02), 0.015) * g


def s_saisons_defilement():
    """Une saison qui passe : petit whoosh qui monte (0,0-0,45 s) terminé par un tic d'horloge boisé à 0,45 s.
    À répéter à chaque changement de saison (caler le tic sur la coupe)."""
    irs()
    r = np.random.default_rng(351)
    d = 0.9
    n = int(round(d * SR))

    def g(tm, f):
        p = np.clip(tm / 0.45, 0, 1)
        return (p ** 1.6) * (tm < 0.46) * np.exp(-0.5 * (np.log2(f / (500 + 3500 * p)) / 0.9) ** 2)

    L = bruit_forme(d, g, 352)
    R = bruit_forme(d, g, 353)
    tic = tic_horloge(r, 1700, 4100, 1.0)
    x = st(L, R) * 0.9
    poser(x, mono_st(tic * 0.8), 0.45)
    return fondu(reverb(x, IR_PIECE, 0.15)[:n], 0.002, 0.1)


def s_compteur_tic(graine, f1, f2):
    """Tic de compteur à palettes (année qui change) : la palette se libère puis claque, deux clics à 7 ms."""
    irs()
    r = np.random.default_rng(graine)
    x = np.zeros(int(0.22 * SR))
    poser(x, clic_bois(r, f1 * 1.35, f2 * 1.2, 0.006) * 0.4, 0.0)
    poser(x, clic_bois(r, f1, f2, 0.012), 0.007)
    tb = tt(0.05)
    poser(x, lp(r.standard_normal(len(tb)), 1200) * env_exp(tb, 0.0005, 0.006) * 0.5, 0.007)
    return reverb(x, IR_PIECE, 0.12)[: len(x)]


def pas_boue(r, g=1.0):
    """Un pas dans le marais : le pied entre dans l'eau (petite éclaboussure + ploc), la boue s'écrase sous le
    poids (bulles), puis la succion quand le pied se lève (≈ 0,28 s après) avec un « plop » final."""
    d = 0.75
    t = tt(d)
    n = len(t)
    x = np.zeros(n)
    x += bp(r.standard_normal(n), 300, 3500) * env_exp(t, 0.002, 0.035) * 0.9
    x += np.sin(2 * np.pi * np.cumsum(110 + 120 * (1 - np.exp(-t / 0.04))) / SR) * env_exp(t, 0.003, 0.05) * 0.7
    x += bp(r.standard_normal(n), 90, 600) * env_exp(np.maximum(t - 0.02, 0), 0.01, 0.07) * (t > 0.02) * 1.0
    for k in range(r.integers(2, 5)):
        poser(x, goutte(r, r.uniform(250, 600), 0.01, 0.8, 0.04) * 0.4, r.uniform(0.04, 0.2))
    ts0 = 0.28 + r.uniform(-0.03, 0.03)
    tsu = tt(0.2)
    fcs = 300 + 1200 * (tsu / 0.2) ** 1.5
    suc = balayage_reso(r.standard_normal(len(tsu)), fcs, 5, 30) * np.sin(np.pi * tsu / 0.2) ** 1.5
    suc *= 0.6 + 0.4 * np.sin(2 * np.pi * 38 * tsu)
    poser(x, suc * 1.1, ts0)
    poser(x, goutte(r, r.uniform(350, 550), 0.012, 1.0, 0.05) * 0.8, ts0 + 0.19)
    return x * g


def s_pas_marais():
    """Quatre pas qui pataugent dans le marais (pieds à 0,0 / 0,62 / 1,22 / 1,86 s), alternés gauche-droite,
    avec gouttes qui retombent. Couper où l'on veut (fondu)."""
    irs()
    r = np.random.default_rng(361)
    d = 2.9
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k, t0 in enumerate([0.0, 0.62, 1.22, 1.86]):
        poser_st(L, R, pas_boue(r, r.uniform(0.8, 1.0)), t0, 1.0, -0.2 if k % 2 == 0 else 0.2)
    return fondu(reverb(st(L, R), IR_EXT, 0.12)[:n], 0.001, 0.2)


def s_moustiques(d=8.0):
    """Bourdonnement de moustiques (boucle) : trois moustiques (≈ 520, 590, 660 Hz, timbre riche en
    harmoniques des battements d'ailes) qui tournent autour de la tête : approche/éloignement, effet Doppler,
    passage gauche-droite."""
    D = d + 0.5
    n = int(round(D * SR))
    t = tt(D)
    L, R = np.zeros(n), np.zeros(n)
    for k, (f0, graine) in enumerate([(520, 371), (590, 372), (660, 373)]):
        rr = np.random.default_rng(graine)
        ang = 2 * np.pi * np.cumsum(0.25 + 0.5 * lent(D, 0.6, graine + 10)) / SR + rr.random() * 6
        dist = 0.25 + 1.2 * lent(D, 0.5, graine + 20)
        vitesse = np.gradient(dist) * SR
        f = f0 * (1 + 0.015 * (lent(D, 2.0, graine + 30) - 0.5)) * (1 - vitesse / 343 * 2)
        ph = 2 * np.pi * np.cumsum(f) / SR
        son = sum(np.sin(h * ph + h * 0.7) / h ** 0.85 for h in range(1, 14))
        son *= 1 + 0.25 * np.sin(2 * np.pi * 27 * t + k)
        son = lp(son, 7000)
        a = 1 / dist ** 1.4
        a /= a.max()
        pan = np.sin(ang)
        L += son * a * np.cos((pan + 1) * np.pi / 4)
        R += son * a * np.sin((pan + 1) * np.pi / 4)
    return boucler(st(L, R), 0.5)


def s_claque_joue():
    """Claque sur la joue (l'explorateur écrase un moustique) : claquement de peau sec et charnu, petit
    souffle de pièce extérieure. Impact à 0,0 s."""
    irs()
    r = np.random.default_rng(381)
    d = 0.7
    t = tt(d)
    n = len(t)
    peau = bp(r.standard_normal(n), 900, 7000) * env_exp(t, 0.0003, 0.004) * 1.4
    peau += bp(r.standard_normal(n), 500, 3000) * env_exp(t, 0.0005, 0.015) * 0.6
    chair = np.sin(2 * np.pi * np.cumsum(150 + 80 * np.exp(-t / 0.01)) / SR) * env_exp(t, 0.001, 0.02) * 0.8
    x = peau + chair
    return fondu(reverb(x, IR_EXT, 0.12)[:n], 0.0002, 0.15)


def s_ambiance_marais_boreal(d=20.0):
    """Ambiance de marais boréal (boucle de 20 s) : clapotis contre le barrage et les roseaux, petites bulles,
    filet d'eau, vent léger dans les roseaux, bruant à gorge blanche lointain (le sifflement « Ô-doux-Ca-na-da »
    de la forêt boréale) et quelques pépiements lointains, bourdon d'insectes très bas."""
    irs()
    D = d + 0.8
    n = int(round(D * SR))
    L, R = np.zeros(n), np.zeros(n)
    rafale = 0.3 + 0.7 * lent(D, 0.18, 300) ** 1.5
    for c, buf in enumerate((L, R)):
        r = np.random.default_rng(100 + c)
        houle = 0.35 + 0.65 * lent(D, 0.5, 200 + c)
        buf += bp(r.standard_normal(n), 140, 800) * houle * 0.22
        t0 = r.uniform(0, 0.3)
        while t0 < D:
            dl = r.uniform(0.16, 0.34)
            tl = tt(dl)
            e = np.sin(np.pi * tl / dl) ** 1.5 * np.exp(-tl / (dl * 0.6))
            fc = r.uniform(280, 900)
            x = bp(r.standard_normal(len(tl)), fc * 0.7, fc * 1.5) * e
            if r.random() < 0.35:
                tc = tt(0.03)
                x[: len(tc)] += bp(r.standard_normal(len(tc)), 700, 2600) * env_exp(tc, 0.001, 0.008) * 0.8
            poser(buf, x, t0, r.uniform(0.35, 1.0))
            t0 += r.exponential(0.32) + 0.08
        t0 = r.uniform(0.2, 1.0)
        while t0 < D:
            poser(buf, goutte(r, r.uniform(350, 750), 0.012, 0.9, 0.05), t0, r.uniform(0.05, 0.16))
            t0 += r.exponential(0.9) + 0.15
        g = lp(np.clip(r.standard_normal(n), 0, None), 25)
        buf += bp(r.standard_normal(n), 1500, 5000) * g * 0.05
        buf += lp(r.standard_normal(n), 420) * rafale * 0.12
        buf += bp(r.standard_normal(n), 2500, 8000) * rafale ** 2 * lp((r.random(n) > 0.5).astype(float), 40) * 0.07
    # bruant à gorge blanche lointain : deux notes tenues puis triolets, sifflement pur
    oiseaux_L, oiseaux_R = np.zeros(n), np.zeros(n)
    rb = np.random.default_rng(391)
    for t0, pan, tr in [(2.5, -0.6, 0), (11.0, 0.5, 1), (17.5, -0.2, 0)]:
        notes = [(0.0, 0.55, 3150), (0.62, 0.55, 4200)] + [(1.25 + 0.17 * k, 0.12, 3950 + (60 if k % 3 == 0 else 0))
                                                          for k in range(6 if tr == 0 else 4)]
        chant = np.zeros(int(2.6 * SR))
        for a, du, f in notes:
            tn = tt(du)
            fv = f * (1 + 0.004 * np.sin(2 * np.pi * 7 * tn))
            s = np.sin(2 * np.pi * np.cumsum(fv) / SR) * np.sin(np.pi * tn / du) ** 0.6
            poser(chant, s, a)
        poser_st(oiseaux_L, oiseaux_R, lp(chant, 5000) * 0.05, t0, 1.0, pan)
    for k in range(18):  # pépiements lointains
        t0 = rb.uniform(0.5, D - 1)
        tp = tt(0.07)
        f = rb.uniform(3500, 6500) * (1 + rb.uniform(-0.3, 0.3) * tp / 0.07)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tp / 0.07) ** 2
        for j in range(rb.integers(1, 4)):
            poser_st(oiseaux_L, oiseaux_R, s * 0.025, t0 + j * 0.09, 1.0, rb.uniform(-0.8, 0.8))
    ob = reverb(st(oiseaux_L, oiseaux_R), IR_EXT, 0.55)[:n]
    t = tt(D)
    insectes = bp(np.random.default_rng(395).standard_normal(n), 180, 260) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t)) * 0.03
    y = st(L + insectes, R + insectes) + ob
    return boucler(y, 0.8)


# =====================================================================================================
# 5. Instruments (musique) — synthèse soignée, vraies enveloppes
# =====================================================================================================
def n2f(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def i_marimba(f, vel, r):
    """Marimba : synthèse modale (lame accordée 1 : 3,98 : 9,2), spectre de la mailloche (impulsion en
    demi-sinus de durée de contact 0,7-1,6 ms : plus fort = plus dur = plus brillant), résonateur qui renforce
    la fondamentale, petit « toc » de contact."""
    d = float(np.clip(0.5 + 160 / f, 0.6, 2.2))
    t = tt(d)
    tau = float(np.clip(0.9 * (260 / f) ** 0.8, 0.15, 1.2))
    tc = 0.0016 - 0.0009 * vel

    def maillet(fp):
        x = 2 * fp * tc
        return abs(np.cos(np.pi * fp * tc) / (1 - x ** 2)) if abs(1 - x ** 2) > 1e-3 else np.pi / 4

    y = np.zeros(len(t))
    for ratio, a, tr in [(1.0, 1.0, 1.0), (3.98, 0.45, 0.2), (9.2, 0.22, 0.06), (15.5, 0.08, 0.025)]:
        fp = f * ratio * (1 + 0.0015 * r.standard_normal())
        if fp > 15000:
            continue
        y += a * maillet(fp) * np.sin(2 * np.pi * fp * t + r.random() * 0.3) * env_exp(t, 0.0005 + 0.4 * tc, tau * tr)
    y += 0.3 * np.sin(2 * np.pi * f * t) * env_exp(t, 0.01, tau * 1.15)  # résonateur (tube)
    y += lp(r.standard_normal(len(t)), 1200 + 3000 * vel) * env_exp(t, 0.0003, 0.002) * 0.18 * vel
    return fondu(y * vel, 0.0003, 0.05)


def i_pizz(f, vel, r):
    """Pizzicato de cordes : synthèse additive d'une corde pincée (point de pincement ≈ 1/7, chaque partiel
    s'éteint d'autant plus vite qu'il est aigu), filtrée par les résonances de la caisse (≈ 280, 460, 1050,
    2700 Hz), bruit du doigt."""
    d = float(np.clip(0.35 + 70 / f, 0.45, 1.3))
    t = tt(d)
    p = 0.13 + 0.05 * r.random()
    tau0 = float(np.clip(0.6 * (196 / f) ** 0.5, 0.18, 0.9))
    N = int(min(36, 9000 / f))
    k = np.arange(1, N + 1)[:, None]
    amp = np.abs(np.sin(np.pi * k * p)) / k ** 1.1 / (1 + (k * f / (1500 + 2500 * vel)) ** 2)
    tauk = tau0 / (1 + (k * f / 1100) ** 1.2)
    ph = r.random((N, 1)) * 2 * np.pi
    y = (amp * np.sin(2 * np.pi * k * f * (1 + 0.0003 * k) * t[None, :] + ph) * np.exp(-t[None, :] / tauk)).sum(0)
    y *= 1 - np.exp(-t / 0.0015)
    caisse = sum(g * reso(y, fb, q) for fb, q, g in [(280, 4, 0.9), (460, 5, 0.7), (1050, 3, 0.5), (2700, 2.5, 0.3)])
    y = 0.5 * y + 0.5 * caisse
    y += lp(r.standard_normal(len(t)), 2500) * env_exp(t, 0.0003, 0.004) * 0.05
    return fondu(y * vel, 0.0003, 0.06)


def i_basse(f, vel, dur, r):
    """Basse ronde et douce : fondamentale + harmoniques 2-4 qui s'éteignent plus vite (le son s'arrondit),
    légère saturation douce, attaque de doigt feutrée, relâchement propre."""
    d = dur + 0.2
    t = tt(d)
    env = (1 - np.exp(-t / 0.007)) * (0.65 * np.exp(-t / 1.1) + 0.35 * np.exp(-t / 0.15))
    env *= np.clip((dur + 0.12 - t) / 0.12, 0, 1)
    ph = 2 * np.pi * f * t
    y = np.sin(ph) + 0.32 * np.sin(2 * ph + 0.3) * np.exp(-t / 0.4) + 0.14 * np.sin(3 * ph + 1) * np.exp(-t / 0.18) \
        + 0.06 * np.sin(4 * ph + 2) * np.exp(-t / 0.09)
    y = np.tanh(1.4 * y * env) / np.tanh(1.4)
    y += lp(r.standard_normal(len(t)), 800) * env_exp(t, 0.001, 0.01) * 0.12
    return lp(y * vel, 1500)


def i_nappe(notes, dur, fc, r):
    """Nappe chaude : dents de scie à bande limitée (3 voix désaccordées de ±7 cents par note), filtre doux,
    attaque lente, relâchement long. Renvoie (L, R) : voix désaccordées réparties en stéréo."""
    d = dur + 1.6
    t = tt(d)
    env = np.clip(t / 0.8, 0, 1) ** 1.5 * np.clip((dur + 1.5 - t) / 1.5, 0, 1)
    L, R = np.zeros(len(t)), np.zeros(len(t))
    for m in notes:
        f = n2f(m)
        N = int(min(24, 5000 / f))
        k = np.arange(1, N + 1)[:, None]
        amp = 1 / k / np.sqrt(1 + (k * f / fc) ** 4)
        for det, cote in [(-0.004, -1), (0.0, 0), (0.004, 1)]:
            ph = r.random((N, 1)) * 2 * np.pi
            v = (amp * np.sin(2 * np.pi * k * f * (1 + det) * t[None, :] + ph)).sum(0)
            gl, gr = pan_g(0.7 * cote)
            L += v * gl
            R += v * gr
    return L * env, R * env


def i_celesta(f, vel, r):
    """Célesta (lames frappées par marteau feutré) : fondamentale longue, harmoniques douces, petit « ping »."""
    t = tt(2.4)
    y = np.sin(2 * np.pi * f * t) * env_exp(t, 0.002, 0.95)
    y += 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.4) * env_exp(t, 0.0015, 0.3)
    y += 0.08 * np.sin(2 * np.pi * 3 * f * t + 1.1) * env_exp(t, 0.001, 0.12)
    y += 0.12 * np.sin(2 * np.pi * 4.07 * f * t) * env_exp(t, 0.0008, 0.04)
    return fondu(y * vel, 0.0003, 0.3)


def i_glock(f, vel, r):
    """Glockenspiel : barre métallique (partiels 1 : 2,76 : 5,40 : 8,93), frappe brillante, longue tenue."""
    t = tt(2.2)
    y = np.zeros(len(t))
    for ratio, a, tau in [(1.0, 1.0, 1.1), (2.76, 0.3, 0.3), (5.4, 0.12, 0.09), (8.93, 0.05, 0.03)]:
        if f * ratio < 18000:
            y += a * np.sin(2 * np.pi * f * ratio * t + r.random()) * env_exp(t, 0.0004, tau)
    return fondu(y * vel, 0.0002, 0.3)


def p_shaker(vel, r):
    """Shaker : grains secs filtrés (4-12 kHz), enveloppe qui monte en 12 ms (les grains voyagent) puis
    retombe."""
    t = tt(0.12)
    grains = (r.random(len(t)) < 0.3) * r.standard_normal(len(t)) + 0.3 * r.standard_normal(len(t))
    x = bp(grains, 4200, 12000)
    env = np.where(t < 0.012, (t / 0.012) ** 1.5, np.exp(-(t - 0.012) / 0.028))
    return x * env * vel


def p_kick(vel, r):
    """Grosse caisse douce (feutrée) : sinus qui chute de 120 à 50 Hz, très peu de clic."""
    t = tt(0.45)
    f = 50 + 70 * np.exp(-t / 0.03)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.002, 0.16)
    y += lp(r.standard_normal(len(t)), 1500) * env_exp(t, 0.0005, 0.003) * 0.12
    return y * vel


def p_snap(vel, r):
    """Claquement de doigts : bruit bref dans la bande 1,2-4 kHz + résonance de la paume vers 2,2 kHz."""
    t = tt(0.15)
    nz = r.standard_normal(len(t))
    x = bp(nz, 1200, 4500) * env_exp(t, 0.0004, 0.010)
    x += reso(nz * env_exp(t, 0.0003, 0.004), 2200 * r.uniform(0.97, 1.03), 4) * 0.8
    return x * vel


def p_woodblock(vel, r, aigu=False):
    """Woodblock (tic-tac d'horloge pour l'accéléré)."""
    k = 1.35 if aigu else 1.0
    return clic_bois(r, 1150 * k, 2950 * k, 0.03) * 0.35 * vel


def p_tambourin(vel, r):
    """Tambourin léger : cymbalettes (résonances métalliques étroites 5-12 kHz) + frottement."""
    t = tt(0.4)
    nz = r.standard_normal(len(t))
    x = np.zeros(len(t))
    for k in range(7):
        x += reso(nz, r.uniform(5000, 12000), 30) * r.uniform(0.5, 1.0)
    x *= env_exp(t, 0.001, 0.11)
    x += bp(nz, 6000, 14000) * env_exp(t, 0.0005, 0.02) * 0.6
    return x * vel


def p_montee(d, r):
    """Montée (riser) : souffle de bruit dont la bande monte de 300 Hz à 6 kHz et qui enfle jusqu'au temps fort."""
    def g(tm, f):
        p = np.clip(tm / d, 0, 1)
        return p ** 2.5 * (tm < d) * np.exp(-0.5 * (np.log2(f / (300 * 20 ** p)) / 1.0) ** 2)
    return fondu(bruit_forme(d, g, int(r.integers(1, 1000))), 0.01, 0.02)


# =====================================================================================================
# 6. La musique : composition et rendu par pistes (stems)
# =====================================================================================================
BPM = 100
TEMPS = 60 / BPM          # 0,6 s = 18 images
MESURE = 4 * TEMPS        # 2,4 s = 72 images
D_MUSIQUE = 45.0

# Classes de hauteur des accords + basse (MIDI)
ACCORDS = {
    "D": ([2, 6, 9], 38), "Bm7": ([11, 2, 6, 9], 35), "G": ([7, 11, 2, 9], 43), "E7": ([4, 8, 11, 2], 40),
    "A7": ([9, 1, 4, 7], 45), "Gmaj7": ([7, 11, 2, 6], 43), "F#m7": ([6, 9, 1, 4], 42),
    "Em9": ([4, 7, 11, 2, 6], 40), "A7sus4": ([9, 2, 4, 7], 45),
}
# Grille : une entrée par mesure = liste de (temps, accord)
GRILLE = [
    [(0, "D")], [(0, "Bm7")], [(0, "G")], [(0, "E7"), (2, "A7")],          # 0-3  intro puis A
    [(0, "D")], [(0, "Bm7")], [(0, "G")], [(0, "E7"), (2, "A7")],          # 4-7  A
    [(0, "Gmaj7")], [(0, "F#m7")], [(0, "Em9")], [(0, "A7sus4"), (3, "A7")],  # 8-11 calme (sous l'eau) + montée
    [(0, "D")], [(0, "Bm7")], [(0, "G")], [(0, "E7"), (2, "A7")],          # 12-15 reprise (accéléré) puis élan
    [(0, "D")], [(0, "Bm7")], [(0, "G")], [(0, "E7"), (2, "A7")],          # 16-19 final (coupé / fondu)
]
# Caractère de chaque mesure
SECTION = ["intro", "intro", "A", "A", "A", "A", "A", "A", "calme", "calme", "calme", "montee",
           "accelere", "accelere", "final", "final", "final", "final", "final", "final"]
SECTIONS_NOMMEES = [
    {"nom": "intro", "debut_mesure": 0, "fin_mesure": 2, "note": "pizzicati + shaker légers, la marimba s'annonce"},
    {"nom": "A", "debut_mesure": 2, "fin_mesure": 8, "note": "thème curieux à la marimba, basse, petites percussions"},
    {"nom": "calme", "debut_mesure": 8, "fin_mesure": 11,
     "note": "variation calme et étouffée (coupe sous l'eau) : nappe filtrée, célesta, basse tenue"},
    {"nom": "montee", "debut_mesure": 11, "fin_mesure": 12,
     "note": "le filtre s'ouvre, arpège de marimba qui monte, souffle qui enfle jusqu'au temps fort de la mesure 12"},
    {"nom": "accelere", "debut_mesure": 12, "fin_mesure": 14,
     "note": "reprise du thème avec tic-tac de woodblock en croches (l'accéléré 1980 -> 1990)"},
    {"nom": "final", "debut_mesure": 14, "fin_mesure": 19,
     "note": "remontée finale : glockenspiel en doublure, tambourin, shaker en doubles croches ; fondu 43,4-45 s"},
]

MELODIES = {
    "D_a": [(0, 81, .9), (0.5, 78, .6), (1, 81, .7), (2, 86, .9), (2.75, 85, .5), (3, 83, .7), (3.5, 81, .6)],
    "D_b": [(0, 78, .8), (1, 81, .6), (1.5, 83, .6), (2, 81, .8), (3, 74, .7)],
    "Bm7_a": [(0, 78, .85), (1, 74, .6), (1.5, 78, .6), (2, 83, .85), (3, 81, .7)],
    "Bm7_b": [(0, 83, .8), (0.5, 81, .5), (1, 78, .6), (2, 74, .7), (2.5, 76, .5), (3, 78, .7)],
    "G_a": [(0, 79, .85), (0.5, 83, .6), (1, 86, .8), (2, 83, .7), (2.5, 79, .6), (3, 76, .7)],
    "G_b": [(0, 83, .8), (1, 79, .6), (2, 74, .7), (2.5, 76, .6), (3, 79, .7), (3.5, 81, .6)],
    "EA_a": [(0, 80, .8), (1, 83, .6), (2, 85, .8), (2.5, 88, .7), (3, 79, .6), (3.5, 76, .5)],  # finit en question
    "EA_b": [(0, 80, .7), (0.5, 83, .6), (1, 86, .7), (2, 85, .8), (3, 88, .6), (3.25, 86, .5), (3.5, 85, .6)],
    "intro": [(2.5, 81, .45), (3, 83, .5), (3.5, 85, .55)],  # petite anacrouse curieuse vers la mesure A
}
MELODIE_PAR_MESURE = {1: "intro", 2: "G_a", 3: "EA_a", 4: "D_a", 5: "Bm7_a", 6: "G_b", 7: "EA_b",
                      12: "D_a", 13: "Bm7_b", 14: "G_a", 15: "EA_b", 16: "D_b", 17: "Bm7_a", 18: "G_a", 19: "EA_a"}
CELESTA = {
    8: [(0, 78, .7), (1, 74, .45), (2, 71, .5), (3, 74, .45)],
    9: [(0, 76, .7), (1, 73, .45), (2, 69, .5), (2.5, 71, .35), (3, 73, .45)],
    10: [(0, 74, .7), (1, 71, .45), (1.5, 74, .35), (2, 78, .55), (3, 76, .45)],
    11: [(0, 74, .5)],
}


def notes_accord(pcs, lo, hi):
    return [m for m in range(lo, hi + 1) if m % 12 in pcs]


class Piste:
    """Une piste stéréo (stem) : signal sec + envoi mono vers la réverbération commune."""

    def __init__(self, n):
        self.sec = np.zeros((n, 2))
        self.envoi = np.zeros(n)

    def poser(self, snd, t0, g=1.0, pan=0.0, envoi=0.2):
        gl, gr = pan_g(pan)
        poser(self.sec[:, 0], snd, t0, g * gl)
        poser(self.sec[:, 1], snd, t0, g * gr)
        poser(self.envoi, snd, t0, g * envoi)

    def poser_st(self, L, R, t0, g=1.0, envoi=0.2):
        poser(self.sec[:, 0], L, t0, g)
        poser(self.sec[:, 1], R, t0, g)
        poser(self.envoi, (L + R) * 0.5, t0, g * envoi)


def accord_a(mes, temps):
    """Accord en vigueur à (mesure, temps)."""
    nom = GRILLE[mes][0][1]
    for tb, a in GRILLE[mes]:
        if temps >= tb:
            nom = a
    return nom


def composer_musique():
    """Rend les 5 stems (melodie, cordes, basse, nappe, percussions) : dict nom -> (n, 2)."""
    n = int(D_MUSIQUE * SR)
    r = np.random.default_rng(500)
    P = {k: Piste(n) for k in ("melodie", "cordes", "basse", "nappe", "percussions")}

    def humain(t0, s=0.004):
        return t0 + float(np.clip(r.normal(0, s), -2.5 * s, 2.5 * s))

    def hv(v, s=0.07):
        return float(np.clip(v * (1 + r.normal(0, s)), 0.05, 1.2))

    nb_mesures = int(np.ceil(D_MUSIQUE / MESURE))
    for mes in range(nb_mesures):
        if mes >= len(GRILLE):
            break
        t_m = mes * MESURE
        sec = SECTION[mes]
        # ---------------- nappe ----------------
        for i, (tb, nom) in enumerate(GRILLE[mes]):
            fin_b = GRILLE[mes][i + 1][0] if i + 1 < len(GRILLE[mes]) else 4
            pcs, _ = ACCORDS[nom]
            voix = notes_accord(pcs, 57, 74)[:5]
            dur = (fin_b - tb) * TEMPS
            fc = {"calme": 1400, "montee": 2200, "intro": 1800}.get(sec, 2600)
            g = {"calme": 0.035, "montee": 0.045, "intro": 0.026, "final": 0.042}.get(sec, 0.032)
            Lp, Rp = i_nappe(voix, dur, fc, r)
            P["nappe"].poser_st(Lp, Rp, t_m + tb * TEMPS, g / np.sqrt(len(voix)), envoi=0.5)
        # ---------------- basse ----------------
        def note_basse(temps, decal=0, dur=0.9, vel=0.85):
            nom = accord_a(mes, temps)
            racine = ACCORDS[nom][1] + decal
            P["basse"].poser(i_basse(n2f(racine), hv(vel, 0.05), dur * TEMPS, r), humain(t_m + temps * TEMPS, 0.003),
                             0.5, 0.0, 0.04)

        if sec in ("A", "accelere", "final"):
            note_basse(0, 0, 1.25)
            note_basse(1.5, 0, 0.4, 0.6)
            note_basse(2, 7 if len(GRILLE[mes]) == 1 else 0, 0.9, 0.8)
            note_basse(3.5, 12 if sec == "final" else 0, 0.4, 0.6)
        elif sec == "calme":
            note_basse(0, 0, 3.8, 0.45)
        elif sec == "montee":
            for k in range(8):
                note_basse(k * 0.5, 0, 0.45, 0.45 + 0.05 * k)
        # ---------------- pizzicati (cordes) ----------------
        if sec != "calme":
            if sec == "intro":
                positions = [0, 1, 2, 3, 3.5] if mes == 1 else [0, 1, 2, 3]
            elif sec == "A":
                positions = [0, 0.5, 1.5, 2, 2.5, 3.5]
            else:
                positions = [k * 0.5 for k in range(8)]
            motif = [0, 2, 4, 2, 1, 3, 4, 3]
            for j, pos in enumerate(positions):
                nom = accord_a(mes, pos)
                tons = notes_accord(ACCORDS[nom][0], 50, 74)
                m = tons[motif[int(pos * 2) % 8] % len(tons)]
                v = 0.75 if pos % 1 == 0 else 0.55
                if sec == "montee":
                    v = 0.4 + 0.5 * pos / 4
                if sec == "final" and pos % 1 == 0:
                    v = 0.85
                P["cordes"].poser(i_pizz(n2f(m), hv(v), r), humain(t_m + pos * TEMPS), 0.55,
                                  -0.35 + 0.1 * (j % 2), 0.22)
                if sec == "final" and pos in (0, 2):  # double à l'octave grave dans le final
                    P["cordes"].poser(i_pizz(n2f(m - 12), hv(v * 0.8), r), humain(t_m + pos * TEMPS), 0.45, -0.2, 0.2)
        # ---------------- mélodie (marimba, célesta, glockenspiel) ----------------
        nomm = MELODIE_PAR_MESURE.get(mes)
        if nomm:
            gain_m = {"intro": 0.45, "final": 0.55}.get(sec, 0.5)
            for pos, m, v in MELODIES[nomm]:
                t0 = humain(t_m + pos * TEMPS)
                P["melodie"].poser(i_marimba(n2f(m), hv(v * (1.05 if sec == "final" else 0.95)), r), t0, gain_m,
                                   0.25, 0.28)
                if sec == "final":
                    P["melodie"].poser(i_glock(n2f(m + 12), hv(v * 0.6), r), t0 + 0.004, 0.1, 0.4, 0.4)
        if mes in CELESTA:
            for pos, m, v in CELESTA[mes]:
                P["melodie"].poser(i_celesta(n2f(m), hv(v), r), humain(t_m + pos * TEMPS, 0.008), 0.12, 0.15, 0.6)
        if sec == "montee":  # arpège de marimba en doubles croches qui monte
            tons = notes_accord(ACCORDS["A7sus4"][0], 57, 95)
            for k in range(16):
                m = tons[min(len(tons) - 1, k)] if k < 12 else [85, 88, 91, 93][k - 12]
                P["melodie"].poser(i_marimba(n2f(m), hv(0.35 + 0.5 * k / 15), r), humain(t_m + k * TEMPS / 4, 0.003),
                                   0.45, -0.3 + 0.6 * k / 15, 0.3)
        # ---------------- percussions ----------------
        perc = P["percussions"]
        if sec == "intro":
            for pos in (0.5, 1.5, 2.5, 3.5):
                perc.poser(p_shaker(hv(0.5 if mes == 0 else 0.7), r), humain(t_m + pos * TEMPS), 0.25, 0.45, 0.15)
        elif sec in ("A", "accelere", "final"):
            pas = 0.25 if sec == "final" else 0.5
            for k in range(int(4 / pas)):
                pos = k * pas
                acc = 0.85 if (pos % 1) == 0.5 else (0.5 if pos % 1 == 0 else 0.35)
                perc.poser(p_shaker(hv(acc), r), humain(t_m + pos * TEMPS, 0.003), 0.25, 0.45, 0.15)
            for pos in (0, 2):
                perc.poser(p_kick(hv(0.8), r), t_m + pos * TEMPS, 0.35, 0.0, 0.03)
            for pos in (1, 3):
                perc.poser(p_snap(hv(0.8), r), humain(t_m + pos * TEMPS, 0.005), 0.3, -0.25, 0.3)
            if sec == "accelere":
                for k in range(8):
                    perc.poser(p_woodblock(hv(0.75 if k % 2 == 0 else 0.55), r, aigu=(k % 2 == 1)),
                               t_m + k * TEMPS / 2, 0.55, 0.3 if k % 2 else -0.3, 0.2)
            if sec == "final":
                for pos in (1, 3):
                    perc.poser(p_tambourin(hv(0.7), r), humain(t_m + pos * TEMPS, 0.004), 0.12, 0.5, 0.25)
        elif sec == "montee":
            for k in range(16):
                perc.poser(p_shaker(hv(0.3 + 0.6 * k / 15), r), t_m + k * TEMPS / 4, 0.25, 0.45, 0.15)
            perc.poser(p_montee(MESURE, r), t_m, 0.25, 0.0, 0.25)
            perc.poser(p_montee(MESURE, r), t_m, 0.12, -0.6, 0.0)
    # Cymbale douce (bruit filtré) sur le temps fort qui ouvre la reprise (mesure 12) : marque l'arrivée
    tc = tt(2.0)
    rc = np.random.default_rng(510)
    cym = sum(reso(rc.standard_normal(len(tc)), rc.uniform(4000, 11000), 25) for _ in range(9))
    cym = (cym + bp(rc.standard_normal(len(tc)), 5000, 14000) * 1.5) * env_exp(tc, 0.002, 0.55)
    P["percussions"].poser(cym * 0.05, 12 * MESURE, 1.0, 0.2, 0.4)

    # ---------------- réverbération commune, filtrage « sous l'eau », fondu final ----------------
    ir = ir_salle(rt=1.7, f_amorti=4200, predelai=0.02, graine=7, largeur=1.0)
    stems = {}
    t = tt(D_MUSIQUE)
    fc = np.full(n, 20000.0)
    a, b = 8 * MESURE, 11 * MESURE
    fc = np.where((t >= a - 0.4) & (t < a + 0.3), 20000 * (1500 / 20000) ** np.clip((t - a + 0.4) / 0.7, 0, 1), fc)
    fc = np.where((t >= a + 0.3) & (t < b), 1500, fc)
    fc = np.where((t >= b) & (t < b + MESURE), 1500 * (20000 / 1500) ** np.clip((t - b) / MESURE, 0, 1) ** 1.6, fc)
    fondu_fin = np.clip((D_MUSIQUE - 0.2 - t) / 1.4, 0, 1) ** 1.5
    for nom, p in P.items():
        wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
        x = p.sec + wet
        if nom != "melodie":
            x = filtre_variable(x, fc)
        stems[nom] = x * fondu_fin[:, None]
    return stems


def filtre_variable(x, fc_t, nper=2048):
    """Passe-bas dont la coupure suit fc_t (par échantillon) : masque appliqué en STFT (linéaire -> les stems
    restent additifs)."""
    hop = nper // 4
    out = np.zeros_like(x)
    for c in range(x.shape[1]):
        f, tf, Z = stft(x[:, c], fs=SR, nperseg=nper, noverlap=nper - hop)
        idx = np.clip((tf * SR).astype(int), 0, len(fc_t) - 1)
        fcs = fc_t[idx][None, :]
        G = 1 / np.sqrt(1 + (f[:, None] / fcs) ** 4)
        _, y = istft(Z * G, fs=SR, nperseg=nper, noverlap=nper - hop)
        out[:, c] = y[: len(x)]
    return out


def s_musique_final():
    """Ponctuation finale (≈ 3,5 s) en ré majeur : roulement de marimba ré-fa#-la-ré, accord de pizzicati,
    basse, glockenspiel qui scintille, nappe brève. Accent à 0,0 s (le placer sur la dernière image ou sur un
    temps fort de la musique)."""
    r = np.random.default_rng(520)
    d = 3.6
    n = int(round(d * SR))
    P = Piste(n)
    roul = [74, 78, 81, 86]
    for k in range(18):
        t0 = 0.05 + k * 0.065
        P.poser(i_marimba(n2f(roul[k % 4]), 0.75 * (1 - k / 22), r), t0, 0.45, -0.2 + 0.4 * (k % 4) / 3, 0.35)
    for m in (50, 57, 66, 74):
        P.poser(i_pizz(n2f(m), 0.9, r), r.uniform(0, 0.012), 0.5, -0.3, 0.3)
    P.poser(i_marimba(n2f(86), 1.0, r), 0.0, 0.55, 0.2, 0.35)
    P.poser(i_basse(n2f(38), 0.9, 1.6, r), 0.0, 0.6, 0.0, 0.05)
    P.poser(i_glock(n2f(98), 0.6, r), 0.0, 0.15, 0.4, 0.5)
    P.poser(i_glock(n2f(93), 0.5, r), 0.16, 0.12, -0.3, 0.5)
    P.poser(p_kick(0.7, r), 0.0, 0.5, 0.0, 0.03)
    Lp, Rp = i_nappe([62, 66, 69, 74], 1.2, 2500, r)
    P.poser_st(Lp, Rp, 0.0, 0.03, 0.6)
    ir = ir_salle(rt=1.7, f_amorti=4200, predelai=0.02, graine=7)
    wet = np.stack([fftconvolve(P.envoi, ir[:, 0])[:n], fftconvolve(P.envoi, ir[:, 1])[:n]], 1)
    return fondu(P.sec + wet, 0.0005, 0.8)


def i_synth_chaud(f, vel, dur, r):
    """Synthé chaud (cuivre doux) : dents de scie désaccordées, filtre qui s'ouvre à l'attaque puis se referme,
    vibrato qui arrive sur les notes tenues."""
    d = dur + 0.5
    t = tt(d)
    env = (1 - np.exp(-t / 0.012)) * (0.75 + 0.25 * np.exp(-t / 0.2)) * np.clip((dur + 0.35 - t) / 0.35, 0, 1)
    fc = 900 + 3200 * vel * np.exp(-t / 0.18)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.25) / 0.3, 0, 1)
    y = np.zeros(len(t))
    N = int(min(30, 9000 / f))
    for det in (-0.0035, 0.0035):
        ph = 2 * np.pi * np.cumsum(f * (1 + det) * vib) / SR
        for k in range(1, N + 1):
            y += np.sin(k * ph + r.random()) / k / np.sqrt(1 + (k * f / fc) ** 4)
    return y * env * vel


def s_jingle_victoire():
    """Petit jingle de victoire (≈ 2,6 s, ré majeur, 100 BPM) : anacrouse la-ré-fa#-la en doubles croches
    (synthé chaud), accord de ré majeur tenu sur le temps fort à 0,6 s, basse, marimba et glockenspiel qui
    scintillent, petit shaker. Le temps fort (accord) est à 0,6 s."""
    r = np.random.default_rng(530)
    d = 3.0
    n = int(round(d * SR))
    P = Piste(n)
    for k, m in enumerate([69, 74, 78, 81]):
        P.poser(i_synth_chaud(n2f(m), 0.7 + 0.08 * k, 0.12, r), k * 0.15, 0.22, -0.15 + 0.1 * k, 0.25)
        P.poser(i_marimba(n2f(m + 12), 0.6, r), k * 0.15, 0.25, 0.3, 0.3)
    for m in (62, 66, 69, 74):
        P.poser(i_synth_chaud(n2f(m), 0.9, 1.3, r), 0.6 + r.uniform(0, 0.008), 0.2, -0.3 + 0.2 * (m - 62) / 6, 0.3)
    P.poser(i_basse(n2f(50), 0.9, 1.2, r), 0.6, 0.5, 0.0, 0.05)
    P.poser(i_basse(n2f(38), 0.9, 1.2, r), 0.6, 0.35, 0.0, 0.05)
    P.poser(i_marimba(n2f(86), 1.0, r), 0.6, 0.4, 0.25, 0.3)
    P.poser(i_glock(n2f(98), 0.7, r), 0.6, 0.14, 0.4, 0.5)
    P.poser(i_glock(n2f(102), 0.5, r), 0.75, 0.1, -0.4, 0.5)
    P.poser(p_kick(0.7, r), 0.6, 0.5, 0.0, 0.03)
    P.poser(p_tambourin(0.7, r), 0.6, 0.12, 0.5, 0.3)
    for k in range(4):
        P.poser(p_shaker(0.5, r), k * 0.15, 0.2, 0.45, 0.15)
    ir = ir_salle(rt=1.5, f_amorti=4500, predelai=0.02, graine=8)
    wet = np.stack([fftconvolve(P.envoi, ir[:, 0])[:n], fftconvolve(P.envoi, ir[:, 1])[:n]], 1)
    return fondu(P.sec + wet, 0.0005, 0.6)


# =====================================================================================================
# 7. Catalogue
# =====================================================================================================
def catalogue(T: dict) -> dict:
    """nom -> (fonction sans argument, description, champs en plus). Les durées dépendant du minutage sont
    recalculées à chaque lancement."""
    s02 = max(0.6, (T["S02"][1] - T["S02"][0]) / FPS)
    l02 = T["VOIX"].get("L02", (88, 157))
    d_tics = float(np.clip((l02[1] - l02[0]) / FPS * 0.75, 1.0, 2.5))
    B = {"boucle": True}
    return {
        # --- repris du test ---
        "impact_buche": (s_impact_buche, "Bûche lâchée sur le barrage : choc de bois sourd, terre, grondement. Impact à 0,0 s.", {}),
        "swing_buche": (s_swing_buche, "Souffle court d'un objet lourd qui descend ; finit pile au bout du fichier (0,36 s) : caler la fin sur l'impact.", {}),
        "craquement_branches": (s_craquement, "Branchages qui craquent sous un poids, brindilles, feuilles froissées. Début à 0,0 s.", {}),
        "eclats": (s_eclats, "Éclats qui retombent après un impact : copeaux, mottes de boue, gouttes (0,1-1,2 s).", {}),
        "huard": (s_huard, "Plongeon huard lointain, cri plaintif à trois notes, très réverbéré (ambiance du lac).", {}),
        "whoosh_envol": (lambda: s_whoosh_envol(s02), f"Grand souffle d'envol pour le recul vers le ciel (S02) : monte pendant {s02:.2f} s (durée de S02 recalculée depuis timing.ts) puis traîne 0,6 s.", {"repere_s": {"sommet": round(s02, 3)}}),
        "vent_altitude": (lambda: s_vent_altitude(8.0), "Vent d'altitude en rafales avec sifflements (vue satellite, globe). Boucle de 8 s.", B),
        "radio_souffle": (lambda: s_radio_souffle(4.0), "Ambiance « image satellite » : souffle radio feutré, grésillements, nappe très grave. 4 s, fondus aux bouts.", {}),
        "tics_mesure": (lambda: s_tics_mesure(d_tics), f"Tics doux pendant le tracé de la ligne de mesure : un tic toutes les 3 images pendant {d_tics:.2f} s (placer la 1re image du tracé à 0,0 s).", {}),
        "ding": (s_ding, "« Ding » propre (cloche claire en la6) : le chiffre « 800 m » s'affiche. Frappe à 0,0 s.", {}),
        "activite_eau": (s_activite_eau, "Castors qui nagent : coups de pattes, remous, petit plongeon vers 2,2 s.", {}),
        "queue_claque": (s_queue_claque, "Claquement de queue de castor sur l'eau, gerbe, écho sur le lac. Impact à 0,0 s.", {}),
        "branches_portees": (s_branches_portees, "Branches feuillues portées ou traînées : feuilles qui froissent, brindilles qui raclent (1,8 s).", {}),
        "boue_tassee": (s_boue_tassee, "Trois tapes de boue tassée par les pattes à 0,0 / 0,5 / 1,25 s : claque humide, succion, bulles.", {"repere_s": {"tapes": [0.0, 0.5, 1.25]}}),
        "etincelle": (s_etincelle, "Petite étincelle cristalline (clin d'œil, dents orange qui brillent) : arpège de 4 « tings » dès 0,0 s.", {}),
        # --- nouveaux ---
        "clavier_rafale": (s_clavier_rafale, "Frappe au clavier en rafale (le chercheur tape) : rythme humain, barres d'espace, une hésitation, « Entrée » appuyée vers 2,9 s. Petite pièce.", {}),
        "clavier_touches": (s_clavier_touches, "Quatre touches isolées à 0,0 / 0,45 / 0,85 (barre d'espace) / 1,4 s, pour caler une frappe sur un geste.", {"repere_s": {"touches": [0.0, 0.45, 0.85, 1.4]}}),
        "clavier_entree": (s_clavier_entree, "Une touche « Entrée » franche (appui à 0,0 s, relâchement ≈ 0,1 s).", {}),
        "souris_clic": (s_souris_clic, "Clic de souris (micro-interrupteur) : appui à 0,0 s, relâchement à 0,06 s.", {}),
        "souris_double_clic": (s_souris_double_clic, "Double-clic de souris : clics à 0,0 et 0,17 s.", {}),
        "ui_zoom_bloup": (s_ui_zoom_bloup, "Son d'interface 2007 quand l'image satellite zoome : « bloup » rond qui monte + second bloup + souffle de zoom. Attaque à 0,0 s.", {}),
        "ventilateur_pc": (lambda: s_ventilateur_pc(8.0), "Ventilateur d'ordinateur de bureau + sifflement de disque dur + grattements de tête de lecture. Boucle de 8 s (ambiance du bureau du chercheur, à mettre bas).", B),
        "whoosh_planete": (s_whoosh_planete, "Whoosh spatial : la Terre en blocs qui tourne / caméra qui monte en orbite. Grondement + souffle à effet de phase gauche -> droite + scintillement d'étoiles ; sommet à 1,6 s, fin 3,6 s.", {"repere_s": {"sommet": 1.6}}),
        "repere_carte": (s_repere_carte, "Repère qui tombe sur la carte : petit choc boisé avec rebond (impact à 0,0 s) puis « ding » léger à 0,09 s.", {"repere_s": {"impact": 0.0, "ding": 0.09}}),
        "question_comique": (s_question_comique, "« ? » comique : « toc » de woodblock à 0,0 s puis sifflet à coulisse qui monte en questionnant (0,06-0,7 s).", {}),
        "rongement_bois": (lambda: s_rongement_bois(4.0), "Castor qui ronge un tronc : séries rapides de coups d'incisives qui arrachent des copeaux (≈ 6-7 par seconde), petites pauses. Boucle de 4 s.", B),
        "arbre_chute": (s_arbre_chute, "Arbre qui cède et tombe : grincements (0-1,5 s), craquement (0,7 s), grand craquement qui fend le tronc (1,55 s), chute dans les feuilles (1,8-3,2 s), IMPACT au sol à 3,2 s, rebond 3,44 s, feuilles qui se posent.", {"repere_s": {"craquement": 1.55, "chute": 1.8, "impact": 3.2}}),
        "eclaboussure": (s_eclaboussure, "Éclaboussure moyenne (branche ou castor qui plonge) : impact à 0,0 s, ploc, gerbe, gouttes.", {}),
        "bulles_eau": (s_bulles_eau, "Bulles sous l'eau : grosses bulles « gloup » puis chapelet de petites bulles qui montent, étouffé (2,2 s).", {}),
        "ambiance_sous_marine": (lambda: s_ambiance_sous_marine(10.0), "Ambiance sous-marine étouffée : grondement qui ondule, pression grave, bulles lointaines. Boucle de 10 s (vue en coupe de la hutte).", B),
        "glace_formation": (s_glace_formation, "La glace se forme : crépitements cristallins de plus en plus denses, tintements, deux « piou » de lac gelé (1,3 et 2,9 s), craquement sourd (2,2 s). 4,2 s.", {"repere_s": {"piou": [1.3, 2.9], "craquement": 2.2}}),
        "vent_hiver": (lambda: s_vent_hiver(10.0), "Vent d'hiver âpre en rafales, sifflements aigus, poudrerie. Boucle de 10 s.", B),
        "saisons_defilement": (s_saisons_defilement, "Une saison qui passe : petit whoosh montant puis tic d'horloge boisé à 0,45 s (caler le tic sur la coupe de saison ; à répéter).", {"repere_s": {"tic": 0.45}}),
        "compteur_annee_tic": (lambda: s_compteur_tic(361, 2300, 4800), "Tic de compteur à palettes (l'année change). Clic à 0,007 s. Alterner avec compteur_annee_tic_b.", {"repere_s": {"tic": 0.007}}),
        "compteur_annee_tic_b": (lambda: s_compteur_tic(362, 2050, 4400), "Variante un peu plus grave du tic de compteur (alterner pour éviter l'effet mitraillette).", {"repere_s": {"tic": 0.007}}),
        "pas_marais": (s_pas_marais, "Quatre pas qui pataugent dans le marais (pieds à 0,0 / 0,62 / 1,22 / 1,86 s), succion quand le pied se lève, gouttes.", {"repere_s": {"pas": [0.0, 0.62, 1.22, 1.86]}}),
        "moustiques": (lambda: s_moustiques(8.0), "Trois moustiques qui tournent autour de la tête (Doppler, gauche-droite). Boucle de 8 s.", B),
        "claque_joue": (s_claque_joue, "Claque sur la joue (moustique écrasé) : claquement de peau sec et charnu. Impact à 0,0 s.", {}),
        "jingle_victoire": (s_jingle_victoire, "Petit jingle de victoire (synthé chaud, ré majeur, 100 BPM) : anacrouse en doubles croches, accord tenu sur le temps fort à 0,6 s (l'explorateur lève les bras).", {"repere_s": {"temps_fort": 0.6}}),
        "ambiance_marais_boreal": (lambda: s_ambiance_marais_boreal(20.0), "Ambiance de marais boréal : clapotis, bulles, vent dans les roseaux, bruant à gorge blanche lointain (≈ 2,5 / 11 / 17,5 s), pépiements, insectes. Boucle de 20 s.", B),
        "musique_final": (s_musique_final, "Ponctuation musicale finale en ré majeur (même timbres que la musique) : accent à 0,0 s, roulement de marimba, glockenspiel ; résonne 3,6 s.", {}),
    }


# =====================================================================================================
# 8. Mesures et contrôles
# =====================================================================================================
CIBLES_I = {"ventilateur_pc": -40.0, "radio_souffle": -34.0}


def gain_conseille(nom: str, e: dict) -> float:
    """Point de départ pour le mixage (avant ducking sous la voix, mix final vers -16 LUFS) : boucles d'ambiance
    vers -30 LUFS intégré, bruitages ponctuels vers -20 LUFS momentané max, musique vers -26 LUFS. À ajuster
    à l'oreille."""
    if nom in CIBLES_I and e.get("lufs_i") is not None:
        return round(CIBLES_I[nom] - e["lufs_i"], 1)
    if e.get("boucle") and e.get("lufs_i") is not None:
        return round(-30.0 - e["lufs_i"], 1)
    return round(min(0.0, -20.0 - e["lufs_m_max"]), 1)  # jamais au-dessus de 0 dB (fichiers à -1 dBFS)


def lire_wav(chemin: Path) -> np.ndarray:
    sr, x = wavfile.read(chemin)
    x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else 1.0)
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0)
    return x


def ebur128(chemin: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(chemin), "-filter_complex",
                        "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8",
                       errors="replace")
    txt = r.stderr[r.stderr.rfind("Summary:"):]

    def val(k):
        m = re.search(k + r":\s*(-?[\d.]+|-inf)", txt)
        return None if not m or m.group(1) == "-inf" else float(m.group(1))

    return {"I_lufs": val("I"), "LRA_lu": val("LRA"), "crete_vraie_dbfs": val("Peak")}


def lufs_int(x):
    """Loudness intégrée BS.1770 (portes -70 et -10 LU)."""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    y = lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)
    blk, hopb = int(0.4 * SR), int(0.1 * SR)
    z = np.array([(y[i:i + blk] ** 2).mean(0).sum() for i in range(0, len(y) - blk + 1, hopb)])
    z1 = z[-0.691 + 10 * np.log10(z + 1e-15) > -70]
    if not len(z1):
        return None
    rel = -0.691 + 10 * np.log10(z1.mean()) - 10
    z2 = z1[(-0.691 + 10 * np.log10(z1 + 1e-15)) > rel]
    return round(float(-0.691 + 10 * np.log10(z2.mean())), 1)


def sonie_sections(x):
    return {s["nom"]: lufs_int(x[int(s["debut_mesure"] * MESURE * SR):int(min(D_MUSIQUE, s["fin_mesure"] * MESURE) * SR)])
            for s in SECTIONS_NOMMEES}


def lufs_m_max(x):
    """Loudness momentanée maximale (BS.1770, fenêtre 400 ms) en LUFS."""
    if x.ndim == 1:
        x = np.stack([x, x], 1) / np.sqrt(2)
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    y = lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)
    e = uniform_filter1d((y ** 2).sum(1), size=int(0.4 * SR))
    return round(float(-0.691 + 10 * np.log10(e.max() + 1e-15)), 1)


def spectro_img(x, w=600, h=150, fmax=16000):
    """Spectrogramme (log fréquence, dB) en image RGB uint8."""
    from PIL import Image
    m = x.mean(1) if x.ndim == 2 else x
    nper = 1024
    f, tf, Z = stft(m, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    S = 20 * np.log10(np.abs(Z) + 1e-9)
    S = np.clip((S - S.max() + 80) / 80, 0, 1)
    fl = np.geomspace(40, fmax, h)
    rows = np.interp(fl, f, np.arange(len(f))).astype(int)
    img = S[rows][::-1]
    img = np.array(Image.fromarray((img * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)) / 255.0
    rgb = np.stack([np.clip(1.5 * img, 0, 1), np.clip(1.6 * img - 0.55, 0, 1),
                    np.clip(0.55 * np.sin(np.pi * img) + np.clip(3 * img - 2.2, 0, 1), 0, 1)], 2)
    return (rgb * 255).astype(np.uint8)


def onde_img(x, w=600, h=60):
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    cols = np.array_split(m, w)
    pk = np.array([c.max() if len(c) else 0 for c in cols])
    img = np.full((h, w, 3), 18, np.uint8)
    for i, v in enumerate(pk):
        a = int(v * (h / 2 - 2))
        img[h // 2 - a:h // 2 + a + 1, i] = (230, 200, 90)
    return img


def planche_sons(noms: list, chemin: Path):
    from PIL import Image, ImageDraw
    cases = []
    for nom in noms:
        x = lire_wav(DOSSIER_SON / f"{nom}.wav")
        img = np.concatenate([onde_img(x, 600, 50), spectro_img(x, 600, 130)], 0)
        im = Image.fromarray(img)
        ImageDraw.Draw(im).text((6, 4), f"{nom}  {len(x) / SR:.2f} s", fill=(255, 255, 255))
        cases.append(np.array(im))
    col = 3
    lignes = [np.concatenate(cases[i:i + col] + [np.zeros_like(cases[0])] * (col - len(cases[i:i + col])), 1)
              for i in range(0, len(cases), col)]
    Image.fromarray(np.concatenate(lignes, 0)).save(chemin)


def planche_musique(stems: dict, mix: np.ndarray, chemin: Path):
    from PIL import Image, ImageDraw
    W = 1800
    blocs = []
    for nom, x in [("musique (mix)", mix)] + list(stems.items()):
        img = np.concatenate([onde_img(x, W, 70), spectro_img(x, W, 160)], 0)
        im = Image.fromarray(img)
        dr = ImageDraw.Draw(im)
        for k in range(int(D_MUSIQUE / MESURE) + 1):
            xi = int(k * MESURE / D_MUSIQUE * W)
            dr.line([(xi, 0), (xi, 8)], fill=(255, 255, 255))
            dr.text((xi + 2, 8), str(k), fill=(200, 200, 200))
        for s in SECTIONS_NOMMEES:
            xi = int(s["debut_mesure"] * MESURE / D_MUSIQUE * W)
            dr.line([(xi, 0), (xi, 229)], fill=(120, 220, 255))
            dr.text((xi + 3, 22), s["nom"], fill=(120, 220, 255))
        dr.text((W - 160, 4), nom, fill=(255, 255, 255))
        blocs.append(np.array(im))
    Image.fromarray(np.concatenate(blocs, 0)).save(chemin)


# =====================================================================================================
# 9. Programme principal
# =====================================================================================================
def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    sans_musique = "--sans-musique" in sys.argv
    seulement = None
    if "--seulement" in sys.argv:
        seulement = set(sys.argv[sys.argv.index("--seulement") + 1].split(","))
    T = lire_timing()
    print(f"1. minutage : S02 = {T['S02']} (voix provisoire : {T['provisoire']})")
    cat = catalogue(T)
    chemin_json = BARRAGE / "sons.json"
    sortie = {}
    CONTROLE.mkdir(parents=True, exist_ok=True)
    print("2. bruitages")
    for nom, (fn, desc, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        if seulement is None or nom in seulement or not chemin.exists():
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
            ecrire_wav(chemin, x)
        x = lire_wav(chemin)
        mes = ebur128(chemin)
        entree = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc,
                  "lufs_m_max": lufs_m_max(x), "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"]}
        entree.update(extra)
        entree["gain_db_conseille"] = gain_conseille(nom, entree)
        sortie[nom] = entree
        print(f"   {nom:<24}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
              f"I {entree['lufs_i']}   crête {entree['crete_vraie_dbfs']}")
    # ---------------- musique ----------------
    noms_stems = ["melodie", "cordes", "basse", "nappe", "percussions"]
    if not sans_musique and (seulement is None or "musique" in seulement or not (DOSSIER_SON / "musique.wav").exists()):
        print("3. musique (composition + rendu des stems)")
        stems = composer_musique()
        mix = sum(stems.values())
        crete = max(np.abs(resample_poly(mix, 4, 1, axis=0)).max(), max(np.abs(s).max() for s in stems.values()))
        g = 10 ** (-1.5 / 20) / crete
        ecrire_wav(DOSSIER_SON / "musique.wav", mix, gain=g)
        for k, s in stems.items():
            ecrire_wav(DOSSIER_SON / f"musique_{k}.wav", s, gain=g)
        planche_musique({k: stems[k] * g for k in noms_stems}, mix * g, CONTROLE / "musique.png")
        rms = {k: round(float(20 * np.log10(np.sqrt(((stems[k] * g) ** 2).mean()) + 1e-12)), 1) for k in noms_stems}
        print("   RMS des stems (dBFS) :", rms)
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    temps_s = [round(k * TEMPS, 4) for k in range(int(D_MUSIQUE / TEMPS) + 1)]
    mesures_s = [round(k * MESURE, 4) for k in range(int(D_MUSIQUE / MESURE) + 1)]
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Fond musical « documentaire ludique et curieux », 100 BPM, ré majeur, 45 s (à couper) : "
                       "marimba, pizzicati, basse ronde, nappe, petites percussions ; variation calme et étouffée "
                       "19,2-26,4 s, montée 26,4-28,8 s, reprise avec tic-tac 28,8-33,6 s, remontée finale dès 33,6 s, "
                       "fondu 43,4-45 s. Voir « _musique » pour les temps.",
        "lufs_i": mes_m["I_lufs"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"], "lufs_m_max": lufs_m_max(xm),
        "gain_db_conseille": round(-26.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie_sections(xm)}
    desc_stems = {"melodie": "marimba (thème), célesta (partie calme), glockenspiel (final)",
                  "cordes": "pizzicati", "basse": "basse ronde", "nappe": "nappe de synthé chaude",
                  "percussions": "shaker, grosse caisse douce, claquements de doigts, woodblock, tambourin, montée, cymbale douce"}
    for k in noms_stems:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Stem de la musique : {desc_stems[k]}. Même gain que musique.wav : "
                                                 "la somme des 5 stems redonne musique.wav.",
                                  "lufs_m_max": lufs_m_max(xs)}
    sortie["_musique"] = {
        "fichier": f"{REL_SON}/musique.wav",
        "bpm": BPM, "temps_par_mesure": 4, "tonalite": "ré majeur",
        "duree_s": D_MUSIQUE,
        "premier_temps_s": 0.0,
        "temps_s": round(TEMPS, 4), "mesure_s": round(MESURE, 4),
        "temps_images": round(TEMPS * FPS, 3), "mesure_images": round(MESURE * FPS, 3),
        "note": "Le 1er temps fort est à 0,0 s du fichier. À 30 i/s, 1 temps = 18 images et 1 mesure = 72 images "
                "pile : si la musique démarre à l'image M0 de la vidéo, les temps tombent sur M0 + 18 k. "
                "Les stems ont le même gain que musique.wav (leur somme = musique.wav) : baisser la nappe et la "
                "mélodie sous la voix, garder basse et percussions.",
        "temps": temps_s,
        "mesures": mesures_s,
        "temps_image": [int(round(s * FPS)) for s in temps_s],
        "mesures_image": [int(round(s * FPS)) for s in mesures_s],
        "accords": [[a for _, a in GRILLE[k]] for k in range(len(GRILLE))],
        "sections": [dict(s, debut_s=round(s["debut_mesure"] * MESURE, 3), fin_s=round(min(D_MUSIQUE, s["fin_mesure"] * MESURE), 3))
                     for s in SECTIONS_NOMMEES],
        "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in noms_stems},
        "fondu_fin_s": [43.4, 44.8],
    }
    sortie["_info"] = {"genere_par": "audio/barrage_sons.py", "frequence_echantillonnage": SR, "bits": 16,
                       "canaux": 2, "normalisation": "bruitages : crête à -1 dBFS (niveau de mixage = gain_db au "
                                                     "mixage) ; musique et stems : gain commun, crête vraie ≤ -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    planche_sons(list(cat.keys()), CONTROLE / "bruitages.png")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE / "bruitages.png", CONTROLE / "musique.png")
    print("   musique ebur128 :", mes_m)


if __name__ == "__main__":
    main()
