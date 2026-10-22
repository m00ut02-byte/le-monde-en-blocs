"""Identité sonore de la chaîne « Le Monde en Blocs » (fin de marque, identique à chaque vidéo).

Tout est synthétisé localement (numpy/scipy), de façon déterministe (mêmes graines -> mêmes sons) :
aucun fichier téléchargé, aucun service en ligne. Le script est AUTONOME (il ne dépend pas de
audio/barrage_sons.py, dont il reprend seulement le savoir-faire) : la signature de la chaîne ne doit pas
changer quand la bibliothèque d'une vidéo change.

Relancer (depuis la racine du projet) :
    python audio/marque_sons.py                        # tout (sons + démonstrations + catalogue + contrôles)
    python audio/marque_sons.py --impact-image 8       # image de l'impact du bouton dans la fin (défaut : FIN_IMPACT de Fin.tsx)
    python audio/marque_sons.py --prise 2              # prise de voix de fin_demo.wav (défaut : 1)

Sorties :
  - public/blocs/marque/son/signature.wav, bouton_clac.wav, etincelle_marque.wav (48 kHz, 16 bits, stéréo,
    crête à -1 dBFS : le niveau se règle au mixage, voir gain_db_conseille) ;
  - public/blocs/marque/son/fin_demo.wav : la fin de marque complète, clac + signature + voix « À demain ! »,
    sur la durée de FIN_MARQUE (1,4 s), à -14 LUFS (démonstration pour contrôle) ;
  - src/blocs/marque/sons.json : catalogue { nom: { fichier, duree_s, description, … } } + « _fin »
    (positions conseillées, en secondes et en images) + « _voix » (analyse des prises) ;
  - contrôles : out/blocs/marque/son_controle/ : spectrogrammes (regardés à l'œil) et variantes de la
    démonstration à comparer à l'oreille (autres prises, avec étincelle, voix après la signature).

La signature : si4 – mi5 – sol#5 (arpège de mi majeur montant : quarte puis tierce), une note toutes les
6 images (0 / 0,2 / 0,4 s), marimba en palissandre joué à la mailloche de laine + un soupçon de célesta,
petite pièce chaude. Mi majeur n'est pas un hasard : la voix « À demain ! » finit sur un sol#3 tenu (208 Hz,
prises 1 et 2). La mise en place conseillée : la syllabe « -main » tombe sur l'impact du bouton (1re note),
la 2e note passe sous la voyelle tenue, et la 3e note (sol#5) entre quand la voix se tait : la voix passe
le relais à la signature sur la même note, deux octaves plus haut, et la signature a le dernier mot.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, iirpeak, istft, lfilter, resample_poly, sosfilt, stft

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "marque" / "son"
REL_SON = "blocs/marque/son"
DOSSIER_VOIX = PUBLIC / "blocs" / "marque" / "voix"
REL_VOIX = "blocs/marque/voix"
CATALOGUE = PROJET / "src" / "blocs" / "marque" / "sons.json"
CONTROLE = PROJET / "out" / "blocs" / "marque" / "son_controle"

SR = 48000
FPS = 30

# ---------------------------------------------------------------------------------------------------------
# Réglages de la fin de marque (tout se règle ici)
# ---------------------------------------------------------------------------------------------------------
#: notes de la signature : (nom, numéro MIDI, début en images après l'impact, vélocité)
NOTES = [("si4", 71, 0, 0.74), ("mi5", 76, 6, 0.84), ("sol#5", 80, 12, 1.0)]
#: temps d'extinction de chaque note (s) : les deux premières s'effacent un peu pour laisser chanter la dernière
TAUS = [0.24, 0.27, 0.33]
#: durée du fichier signature (s) : la dernière note résonne jusqu'au bout, fondu compris
D_SIGNATURE = 0.9
#: mise en place conseillée (« sur le mot ») : début de la syllabe accentuée « -main » par rapport à l'impact
#: (s). Une image avant : le « m » passe juste avant le clac, la voyelle s'ouvre sur l'impact.
ECART_ACCENT = -1 / FPS
#: variante (« voix après ») : début du MOT « À » par rapport à l'impact (s) : après la 3e note
ECART_MOT_APRES = 14 / FPS
#: l'étincelle (clin d'œil de Mondo) par rapport à l'impact (s) : avec la 3e note, quand la voix s'est tue
ECART_ETINCELLE = 12 / FPS
#: niveaux de la démonstration, en LU par rapport à la voix (loudness momentanée maximale de chaque élément)
NIVEAU_CLAC = -4.0
NIVEAU_SIGNATURE = -5.0
NIVEAU_ETINCELLE = -13.0
CIBLE_LUFS = -14.0
PLAFOND_DBTP = -1.0


def n2f(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# =====================================================================================================
# 1. Outils de synthèse (repris de audio/barrage_sons.py)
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
    """Résonance étroite (mode propre d'un objet : bois, plastique, ressort…)."""
    b, a = iirpeak(min(f, SR / 2 - 100), q, fs=SR)
    return lfilter(b, a, x)


def fondu(x, a=0.002, r=0.02):
    x = np.array(x, dtype=np.float64, copy=True)
    n = len(x)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        x[:na] *= np.linspace(0, 1, na) if x.ndim == 1 else np.linspace(0, 1, na)[:, None]
    if nr:
        # demi-cosinus : la fin s'éteint sans cassure
        c = 0.5 * (1 + np.cos(np.linspace(0, np.pi, nr)))
        x[-nr:] *= c if x.ndim == 1 else c[:, None]
    return x


def env_exp(t, attaque, tau):
    return (1 - np.exp(-np.maximum(t, 0) / max(attaque, 1e-5))) * np.exp(-np.maximum(t, 0) / tau) * (t >= 0)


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
    a = (pan + 1) * np.pi / 4
    return np.cos(a), np.sin(a)


def mono_st(x, pan=0.0):
    gl, gr = pan_g(pan)
    return np.stack([x * gl, x * gr], 1) * np.sqrt(2) if pan == 0.0 else np.stack([x * gl, x * gr], 1)


def bruit_forme(d, gain, graine, nper=2048):
    """Bruit blanc sculpté dans le temps et en fréquence par STFT : gain(t[1,T], f[F,1]) -> matrice F×T."""
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    x = r.standard_normal(n + nper)
    f, t, Z = stft(x, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    G = gain(t[None, :], np.maximum(f[:, None], 1.0))
    _, y = istft(Z * G, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    return y[:n]


def ir_salle(rt=0.6, f_amorti=4000.0, predelai=0.012, graine=1, precoces=True, largeur=1.0):
    """Réponse impulsionnelle stéréo synthétique : réflexions précoces éparses + queue diffuse dont les aigus
    s'éteignent plus vite que les graves, graves < 90 Hz allégés. Énergie normalisée."""
    d = rt * 1.25 + predelai
    n = int(round(d * SR))
    r = np.random.default_rng(graine)
    ir = np.zeros((n, 2))
    for c in range(2):
        def g(t, f, c=c):
            rt_f = rt / (1 + (f / f_amorti) ** 1.1) + 0.05
            entree = np.clip((t - predelai) / 0.02, 0, 1) ** 1.5
            grave = 1 / np.sqrt(1 + (90 / f) ** 4)
            return np.exp(-6.9 * np.maximum(t - predelai, 0) / rt_f) * entree * grave
        ir[:, c] = bruit_forme(d, g, graine * 10 + c, nper=1024)[:n]
        if precoces:
            for k in range(9):
                tk = predelai * 0.4 + r.uniform(0.003, 0.05)
                a = 1.6 * np.exp(-tk / 0.04) * r.choice([-1, 1]) * r.uniform(0.4, 1.0)
                ir[int(tk * SR), c] += a
    ir[:, 0], ir[:, 1] = lp(ir[:, 0], 9000), lp(ir[:, 1], 9000)
    m = ir.mean(1, keepdims=True)
    ir = m + (ir - m) * largeur
    ir /= np.sqrt((ir ** 2).sum(0)).max() + 1e-12
    return ir


def reverb(x, ir, humide=0.2, n=None):
    """x mono ou stéréo -> stéréo (n, 2) : son direct (au centre si mono) + réverbération."""
    if x.ndim == 1:
        wet = np.stack([fftconvolve(x, ir[:, 0]), fftconvolve(x, ir[:, 1])], 1)
        sec = np.zeros_like(wet)
        sec[: len(x)] = x[:, None]
    else:
        wet = np.stack([fftconvolve(x[:, 0], ir[:, 0]), fftconvolve(x[:, 1], ir[:, 1])], 1)
        sec = np.zeros_like(wet)
        sec[: len(x)] = x
    y = sec * (1 - humide) + wet * humide
    return y if n is None else y[:n]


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


def lire_wav(chemin: Path) -> np.ndarray:
    sr, x = wavfile.read(chemin)
    x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else 1.0)
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0)
    return x


def lire_audio_mono(chemin: Path) -> np.ndarray:
    """Décode n'importe quel fichier audio (mp3 de la voix) en mono 48 kHz avec le ffmpeg local."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(chemin), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)


# =====================================================================================================
# 2. La signature
# =====================================================================================================
def lame(f, vel, r, d, tau=None):
    """Lame de marimba (palissandre) frappée par une mailloche de laine, avec son tube résonateur, et un
    soupçon de célesta à l'octave. Synthèse modale : modes 1 : 3,98 : 9,2 (lame accordée), chaque mode
    d'autant plus bref qu'il est aigu (le bois amortit les aigus : c'est ce qui fait « boisé » et pas « bip ») ;
    la mailloche douce filtre l'excitation (coupure 2,4-3,6 kHz selon la force) ; le tube fait enfler la
    fondamentale 10 ms après la frappe ; un « toc » feutré de contact."""
    t = tt(d)
    if tau is None:
        tau = float(np.clip(0.62 * (260 / f) ** 0.8, 0.14, 0.7))
    fc = 2400 + 1200 * vel
    y = np.zeros(len(t))
    for ratio, a, tr in [(1.0, 1.0, 1.0), (3.98, 0.42, 0.15), (9.2, 0.2, 0.045)]:
        fp = f * ratio
        if fp > 14000:
            continue
        maillet = 1 / (1 + (fp / fc) ** 2)
        y += a * maillet * np.sin(2 * np.pi * fp * t + r.random() * 0.3) * env_exp(t, 0.0007, tau * tr)
    y += 0.42 * np.sin(2 * np.pi * f * t - 0.4) * env_exp(t, 0.011, tau * 1.25)          # tube résonateur
    y += 0.10 * np.sin(2 * np.pi * 2 * f * t + 0.4) * env_exp(t, 0.003, tau * 0.75)      # célesta (octave)
    y += 0.035 * np.sin(2 * np.pi * 3 * f * t + 1.1) * env_exp(t, 0.002, tau * 0.35)     # célesta (quinte)
    # contact de la mailloche : bruit feutré très bref + le « cœur » du bois (deux modes très amortis)
    b = r.standard_normal(len(t))
    y += lp(b, 900 + 1900 * vel) * env_exp(t, 0.0003, 0.0028) * 0.2 * vel
    imp = np.zeros(len(t))
    k = int(0.0009 * SR)
    imp[:k] = r.standard_normal(k) * np.hanning(k)
    y += (reso(imp, 1150, 5) * np.exp(-t / 0.012) + 0.5 * reso(imp, 2950, 7) * np.exp(-t / 0.006)) * 0.5 * vel
    return y * vel


def appui(f, d, tau=0.34):
    """Note d'appui grave et ronde sous la dernière note (un vibraphone joué très doucement) : elle donne la
    fondamentale de l'accord (mi) et de la chaleur, sans attaque."""
    t = tt(d)
    return (np.sin(2 * np.pi * f * t) + 0.12 * np.sin(2 * np.pi * 2 * f * t + 0.5) * np.exp(-t / 0.12)) \
        * env_exp(t, 0.014, tau)


def s_signature():
    """La signature de la chaîne : si4 – mi5 – sol#5, une note toutes les 6 images, la dernière tenue.
    Les trois notes résonnent ensemble (accord de mi majeur), petite pièce chaude, 0,9 s tout compris."""
    r = np.random.default_rng(7001)
    n = int(round(D_SIGNATURE * SR))
    x = np.zeros(n)
    for (nom, m, img, vel), tau in zip(NOTES, TAUS):
        t0 = img / FPS
        poser(x, lame(n2f(m), vel, r, D_SIGNATURE - t0, tau), t0)
    t_fin = NOTES[-1][2] / FPS
    poser(x, appui(n2f(64), D_SIGNATURE - t_fin, 0.3) * 0.2, t_fin)   # mi4, très en dessous
    ir = ir_salle(rt=0.5, f_amorti=3600, predelai=0.011, graine=7)
    y = reverb(x, ir, 0.17, n)
    return fondu(y, 0.0003, 0.16)


# =====================================================================================================
# 3. Le bouton en blocs
# =====================================================================================================
def s_bouton_clac():
    """Le gros bouton « ABONNE-TOI » qu'on enfonce d'un coup. Impact à 0,0 s :
      - clic net du mécanisme (résonances de plastique dur 1,9 / 3,3 / 5,2 kHz, 3 à 6 ms) ;
      - « thunk » : la touche touche le fond du socle 9 ms après (sinus qui chute de 150 à 70 Hz + modes de
        caisse creuse 180-640 Hz, éteint en 0,2 s : lourd mais sec) : c'est le poids, le côté satisfaisant ;
      - petit ressort : à 0,067 s (2 images : la touche repart) un « boing » bref accordé sur mi, dont le
        vibrato s'éteint ; à 0,133 s (4 images : la touche arrive en butée haute) un petit « toc » de retour.
    Le calage des 2 et 4 images suit l'animation du bouton dans Fin.tsx (enfoncé 2 images, rebond à +4)."""
    r = np.random.default_rng(7101)
    d = 0.6
    t = tt(d)
    n = len(t)
    x = np.zeros(n)
    # --- clic du mécanisme ---
    k = int(0.0006 * SR)
    imp = np.zeros(n)
    imp[:k] = r.standard_normal(k) * np.hanning(k)
    clic = np.zeros(n)
    for fm, q, a, tau in [(1900, 6, 1.0, 0.006), (3300, 9, 0.7, 0.004), (5200, 12, 0.4, 0.0025), (1150, 5, 0.6, 0.009)]:
        clic += a * reso(imp, fm, q) * np.exp(-t / tau)
    clic = clic * 3 + bp(r.standard_normal(n), 1500, 8000) * env_exp(t, 0.0002, 0.0022) * 0.5
    x += 0.7 * clic
    # --- thunk (fond de course) ---
    tf = t - 0.009
    f = 68 + 84 * np.exp(-np.maximum(tf, 0) / 0.028)
    sub = np.sin(2 * np.pi * np.cumsum(f * (tf >= 0)) / SR) * env_exp(tf, 0.0018, 0.062)
    corps = np.zeros(n)
    for fm, a, tau in [(182, 0.6, 0.05), (262, 0.5, 0.04), (415, 0.34, 0.028), (640, 0.2, 0.018)]:
        corps += a * np.sin(2 * np.pi * fm * np.maximum(tf, 0) + r.random() * 6) * env_exp(tf, 0.001, tau)
    contact = lp(bp(r.standard_normal(n), 200, 2600), 1900) * env_exp(tf, 0.0004, 0.007)
    thunk = 0.8 * sub + 0.95 * corps + 0.6 * contact
    thunk = np.tanh(1.5 * thunk) / np.tanh(1.5)          # légère saturation : plus dense, plus « plein »
    x += thunk
    # --- ressort (la touche repart) ---
    tr_ = t - 2 / FPS
    f0 = n2f(64) * (0.86 + 0.14 * (1 - np.exp(-np.maximum(tr_, 0) / 0.03)))            # monte vers mi4
    vib = 1 + 0.06 * np.exp(-np.maximum(tr_, 0) / 0.06) * np.sin(2 * np.pi * 29 * np.maximum(tr_, 0))
    ph = 2 * np.pi * np.cumsum(f0 * vib * (tr_ >= 0)) / SR
    ressort = (np.sin(ph) + 0.5 * np.sin(2 * ph + 0.7) + 0.28 * np.sin(3.02 * ph + 1.3) + 0.12 * np.sin(4.1 * ph)) \
        * env_exp(tr_, 0.004, 0.085)
    x += 0.16 * bp(ressort, 250, 3800)
    # --- retour en butée haute ---
    k2 = int(0.0005 * SR)
    imp2 = np.zeros(n)
    i2 = int(round(4 / FPS * SR))
    imp2[i2:i2 + k2] = r.standard_normal(k2) * np.hanning(k2)
    t2 = np.maximum(t - 4 / FPS, 0)
    retour = (reso(imp2, 2400, 7) * np.exp(-t2 / 0.005) + 0.6 * reso(imp2, 4100, 10) * np.exp(-t2 / 0.003)
              + 0.5 * reso(imp2, 520, 4) * np.exp(-t2 / 0.012)) * 3
    x += 0.2 * retour
    ir = ir_salle(rt=0.28, f_amorti=4200, predelai=0.004, graine=71)
    return fondu(reverb(x, ir, 0.1, n), 0.0002, 0.2)


# =====================================================================================================
# 4. L'étincelle du clin d'œil
# =====================================================================================================
def s_etincelle_marque():
    """Petit scintillement pour le clin d'œil de Mondo : trois « tings » de cristal en mi majeur (sol#6, si6,
    mi7, à 0 / 45 / 90 ms), chacun fait de deux sinus à 3-5 Hz d'écart (le battement fait scintiller), puis
    une poussière de grains très aigus qui s'éparpille en stéréo et s'éteint. 0,7 s. Début à 0,0 s."""
    r = np.random.default_rng(7201)
    d = 0.7
    n = int(round(d * SR))
    y = np.zeros((n, 2))
    for k, m in enumerate([92, 95, 100]):          # sol#6, si6, mi7
        f = n2f(m)
        t = tt(0.6)
        p = np.sin(2 * np.pi * f * t) + 0.8 * np.sin(2 * np.pi * (f + 3 + k) * t + 1.0)
        p += 0.22 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.03)         # éclat de barre métallique
        p *= env_exp(t, 0.0008, 0.13 + 0.05 * k) * (0.7 + 0.15 * k)
        poser(y, mono_st(p, [-0.25, 0.2, 0.0][k]), k * 0.045)
    for k in range(16):                             # poussière
        f = n2f(r.choice([100, 104, 107, 112])) * (1 + 0.002 * r.standard_normal())
        t0 = 0.1 + r.exponential(0.14)
        if t0 > 0.45:
            continue
        t = tt(0.2)
        g = 0.22 * np.exp(-(t0 - 0.1) / 0.22) * r.uniform(0.5, 1.0)
        poser(y, mono_st(np.sin(2 * np.pi * f * t) * env_exp(t, 0.0006, 0.035), r.uniform(-0.8, 0.8)), t0, g)
    ta = tt(0.3)
    air = hp(r.standard_normal((len(ta), 2)), 7000) * (np.sin(np.pi * ta / 0.3) ** 2)[:, None] * 0.05
    poser(y, air, 0.0)
    ir = ir_salle(rt=0.8, f_amorti=7000, predelai=0.012, graine=72, precoces=False)
    return fondu(reverb(y, ir, 0.26, n), 0.0004, 0.25)


# =====================================================================================================
# 5. Mesures
# =====================================================================================================
K_B1, K_A1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
K_B2, K_A2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]


def lufs_m_max(x):
    """Loudness momentanée maximale (BS.1770, fenêtre 400 ms) en LUFS. Un son mono est mesuré comme s'il était
    joué au centre d'une image stéréo (même signal à gauche et à droite)."""
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    x = np.concatenate([x, np.zeros((int(0.4 * SR), 2))])
    y = lfilter(K_B2, K_A2, lfilter(K_B1, K_A1, x, axis=0), axis=0)
    e = uniform_filter1d((y ** 2).sum(1), size=int(0.4 * SR), mode="constant")
    return round(float(-0.691 + 10 * np.log10(e.max() + 1e-15)), 1)


def ebur128(chemin: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(chemin), "-filter_complex",
                        "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8",
                       errors="replace")
    txt = r.stderr[r.stderr.rfind("Summary:"):]

    def val(k):
        m = re.search(k + r":\s*(-?[\d.]+|-inf)", txt)
        return None if not m or m.group(1) == "-inf" else float(m.group(1))

    return {"I_lufs": val("I"), "LRA_lu": val("LRA"), "crete_vraie_dbfs": val("Peak")}


NOMS_NOTES = ["do", "do#", "ré", "ré#", "mi", "fa", "fa#", "sol", "sol#", "la", "la#", "si"]


def nom_note(f):
    m = 69 + 12 * np.log2(f / 440)
    k = int(round(m))
    return f"{NOMS_NOTES[k % 12]}{k // 12 - 1} {round((m - k) * 100):+d} c"


def analyser_voix(v: np.ndarray) -> dict:
    """Ce qu'il faut savoir d'une prise « À demain ! » pour la placer : où commence vraiment le mot (chaque
    prise démarre par un souffle), où elle finit, sa mélodie (hauteur par autocorrélation), son spectre."""
    h = int(0.01 * SR)
    e = np.array([np.sqrt((v[k:k + 2 * h] ** 2).mean()) for k in range(0, len(v) - 2 * h, h)])
    db = 20 * np.log10(e + 1e-9)
    mx = db.max()
    i0 = int(np.argmax(db > mx - 9))
    debut_mot = float(i0 * 0.01)
    fin = float((len(db) - np.argmax(db[::-1] > mx - 25)) * 0.01 + 0.01)
    # certaines prises finissent par un clic (début du son suivant, coupé net) : à couper au mixage
    k10 = int(0.01 * SR)
    clic_fin = np.sqrt((v[-k10:] ** 2).mean()) > 5 * np.sqrt((v[-11 * k10:-k10] ** 2).mean()) + 1e-5
    # la syllabe accentuée (« -main ») : après le creux d'énergie du « d », quand le niveau remonte à mi-pente
    imax = int(db.argmax())
    accent = debut_mot
    if imax - i0 > 6:
        idip = i0 + 3 + int(db[i0 + 3:imax].argmin())
        mi = (db[idip] + mx) / 2
        accent = float((idip + int(np.argmax(db[idip:imax + 1] >= mi))) * 0.01)
    # mélodie
    vb = bp(v, 70, 900, 4)
    w = int(0.04 * SR)
    f0 = []
    for k in range(0, len(vb) - w, h):
        s = vb[k:k + w] - vb[k:k + w].mean()
        tc = k / SR + 0.02
        if np.sqrt((s ** 2).mean()) < 0.004 or tc < debut_mot - 0.02 or tc > fin:
            continue
        a = np.correlate(s, s, "full")[w - 1:]
        a = a / (a[0] + 1e-12)
        lo, hi = int(SR / 320), int(SR / 85)
        j = lo + int(a[lo:hi].argmax())
        if a[j] < 0.5:
            continue
        dd = (a[j - 1] - a[j + 1]) / (2 * (a[j - 1] - 2 * a[j] + a[j + 1]))
        f0.append((tc, SR / (j + dd)))
    # la tenue finale = le plus long plateau (±60 cents) de la fin du mot
    tenue = None
    if len(f0) > 8:
        fs = np.array([f for _, f in f0])
        ts = np.array([t_ for t_, _ in f0])
        cont = np.concatenate([[True], np.diff(ts) < 0.025])
        dernier_trou = np.where(~cont)[0]
        # on ignore les petits fragments voisés isolés après le mot (résidus de souffle)
        blocs = np.split(np.arange(len(fs)), dernier_trou)
        principal = max(blocs, key=len)
        fin_bloc = fs[principal][-10:]
        tenue = float(np.median(fin_bloc))
        sommet = float(fs[principal].max())
        depart = float(np.median(fs[principal][:6]))
    f, _, Z = stft(v, fs=SR, nperseg=2048, noverlap=1536)
    P = np.abs(Z) ** 2
    bandes = {}
    for lo_, hi_ in [(125, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000)]:
        m = (f >= lo_) & (f < hi_)
        bandes[f"{lo_}-{hi_}"] = round(float(10 * np.log10(P[m].sum() / P.sum() + 1e-12)), 1)
    out = {"duree_fichier_s": round(len(v) / SR, 3), "debut_mot_s": round(debut_mot, 2),
           "accent_s": round(accent, 2), "fin_voix_s": round(fin, 2),
           "couper_apres_s": round(min(fin + 0.15, len(v) / SR), 2), "clic_en_fin_de_fichier": bool(clic_fin),
           "crete_dbfs": round(float(20 * np.log10(np.abs(v).max() + 1e-12)), 1), "lufs_m_max": lufs_m_max(v),
           "spectre_par_octave_db": bandes}
    if tenue:
        out["melodie"] = {"depart": f"{depart:.0f} Hz ({nom_note(depart)})", "sommet": f"{sommet:.0f} Hz ({nom_note(sommet)})",
                          "tenue_finale": f"{tenue:.0f} Hz ({nom_note(tenue)})", "tenue_finale_hz": round(tenue, 1)}
    return out


# Importance de chaque tiers d'octave pour l'intelligibilité de la parole (norme ANSI S3.5-1997, tableau 3)
TIERS = [160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000]
IMPORTANCE = [0.0083, 0.0095, 0.0150, 0.0289, 0.0440, 0.0578, 0.0653, 0.0711, 0.0818, 0.0844, 0.0882, 0.0898,
              0.0868, 0.0844, 0.0771, 0.0527, 0.0364, 0.0185]


def bandes_tiers(x):
    f, t, Z = stft(x, fs=SR, nperseg=1024, noverlap=768)
    P = np.abs(Z) ** 2
    return t, np.stack([P[(f >= c / 2 ** (1 / 6)) & (f < c * 2 ** (1 / 6))].sum(0) for c in TIERS])


def voix_degagee(voix: np.ndarray, reste: np.ndarray) -> float:
    """Part de la voix qui « dépasse » du reste (modèle des lueurs de Cooke, 2006) : parmi les cases
    temps × fréquence (21 ms × tiers d'octave) où la voix est présente (moins de 40 dB sous son maximum), la
    part, pondérée par l'importance de chaque bande pour l'intelligibilité, où la voix est au moins 3 dB
    au-dessus des autres sons. 100 % = rien ne la gêne. C'est un indicateur objectif, pas une écoute."""
    _, V = bandes_tiers(voix)
    _, R = bandes_tiers(reste)
    Lv, Lr = 10 * np.log10(V + 1e-15), 10 * np.log10(R + 1e-15)
    actif = Lv > Lv.max() - 40
    w = np.array(IMPORTANCE)[:, None] * actif
    return round(float(100 * (w * (Lv > Lr + 3)).sum() / (w.sum() + 1e-12)), 1)


def part_degagee(cible: np.ndarray, reste: np.ndarray, t0: float, t1: float) -> int:
    """Part de l'ÉNERGIE d'un son (entre t0 et t1) qui dépasse d'au moins 3 dB tout le reste, case par case
    (21 ms × tiers d'octave). Sert à savoir si chaque note de la signature s'entend sous la voix et le clac."""
    t, C = bandes_tiers(cible)
    _, R = bandes_tiers(reste)
    sel = (t >= t0) & (t < t1)
    C, R = C[:, sel], R[:, sel]
    Lc, Lr = 10 * np.log10(C + 1e-15), 10 * np.log10(R + 1e-15)
    actif = Lc > Lc.max() - 30
    return int(round(100 * float((C * actif * (Lc > Lr + 3)).sum() / ((C * actif).sum() + 1e-15))))


# =====================================================================================================
# 6. La fin de marque complète (démonstration)
# =====================================================================================================
def lire_minutage() -> dict:
    """Durée de la fin de marque (timing.ts : FIN_MARQUE) et image de l'impact (Fin.tsx : FIN_IMPACT)."""
    duree, impact = 42, 8
    try:
        txt = (PROJET / "src" / "blocs" / "barrage" / "timing.ts").read_text(encoding="utf-8")
        m = re.search(r"FIN_MARQUE\s*=\s*\{\s*from:\s*SHOTS\.S11\.to,\s*to:\s*SHOTS\.S11\.to\s*\+\s*(\d+)", txt)
        if m:
            duree = int(m.group(1))
    except OSError:
        pass
    try:
        txt = (PROJET / "src" / "blocs" / "marque" / "c" / "Fin.tsx").read_text(encoding="utf-8")
        m = re.search(r"export const FIN_IMPACT\s*=\s*(\d+)", txt)
        if m:
            impact = int(m.group(1))
    except OSError:
        pass
    return {"duree_images": duree, "impact_image": impact}


def limiteur(x, plafond_db, avance=0.004, relache=0.07):
    """Limiteur à anticipation (crêtes estimées sur le signal suréchantillonné 4 fois) : le gain descend en
    4 ms AVANT la crête et remonte en 70 ms. Renvoie (signal, réduction maximale en dB)."""
    c = 10 ** (plafond_db / 20)
    sur = np.abs(resample_poly(x, 4, 1, axis=0)).max(1)
    pk = sur[: len(x) * 4].reshape(len(x), 4).max(1)
    besoin = np.minimum(1.0, c / (pk + 1e-12))
    L = int(avance * SR)
    g = minimum_filter1d(besoin, size=2 * L + 1, mode="nearest")
    a = 1 - np.exp(-1 / (relache * SR))
    out = np.empty_like(g)
    cur = 1.0
    for i, v in enumerate(g):
        cur = v if v < cur else cur + (1 - cur) * a
        if cur > v:
            cur = v
        out[i] = cur
    out = minimum_filter1d(out, size=L + 1, mode="nearest")
    out = uniform_filter1d(out, size=L + 1, mode="nearest")
    return x * out[:, None], round(float(-20 * np.log10(out.min())), 1)


def t_mot_sur_le_mot(av: dict, t_impact: float) -> float:
    """Mise en place conseillée : la syllabe « -main » commence à ECART_ACCENT de l'impact. Renvoie l'instant
    du début du mot « À »."""
    return t_impact + ECART_ACCENT - (av["accent_s"] - av["debut_mot_s"])


def placer_fin(sons: dict, voix: np.ndarray, av: dict, D: float, t_impact: float, t_mot: float,
               etincelle=False):
    """Pose les éléments de la fin de marque : clac et signature sur l'impact, le MOT « À » de la voix à
    t_mot. Si le fichier voix devait commencer avant 0, son début (silence et souffle) est rogné avec un fondu
    de 15 ms. Renvoie les pistes séparées (stéréo, avant mastering), les positions, et le gain de chaque
    fichier (dB) quand la voix est jouée telle quelle (0 dB)."""
    n = int(round(D * SR))
    t_voix = t_mot - av["debut_mot_s"]                          # début du FICHIER voix
    pistes = {k: np.zeros((n, 2)) for k in ("voix", "bouton_clac", "signature", "etincelle_marque")}
    v = hp(voix, 70, 2)
    lv = lufs_m_max(v)
    g = {"voix": 0.0,
         "bouton_clac": lv + NIVEAU_CLAC - lufs_m_max(sons["bouton_clac"]),
         "signature": lv + NIVEAU_SIGNATURE - lufs_m_max(sons["signature"]),
         "etincelle_marque": lv + NIVEAU_ETINCELLE - lufs_m_max(sons["etincelle_marque"])}
    v = fondu(v[: int(round(av["couper_apres_s"] * SR))], 0.0, 0.06)   # la fin du fichier n'est pas toujours propre
    rogne = max(0.0, -t_voix)
    if rogne > 0:
        v = fondu(v[int(round(rogne * SR)):], 0.015, 0.0)
    poser(pistes["voix"], np.stack([v, v], 1), max(t_voix, 0.0))
    poser(pistes["bouton_clac"], sons["bouton_clac"], t_impact, 10 ** (g["bouton_clac"] / 20))
    poser(pistes["signature"], sons["signature"], t_impact, 10 ** (g["signature"] / 20))
    if etincelle:
        poser(pistes["etincelle_marque"], sons["etincelle_marque"], t_impact + ECART_ETINCELLE,
              10 ** (g["etincelle_marque"] / 20))
    else:
        del pistes["etincelle_marque"], g["etincelle_marque"]
    pos = {"impact_s": round(t_impact, 4), "voix_fichier_s": round(t_voix, 4), "voix_rogner_debut_s": round(rogne, 4),
           "voix_mot_s": round(t_mot, 4), "voix_accent_s": round(t_voix + av["accent_s"], 4),
           "voix_fin_s": round(t_voix + av["fin_voix_s"], 4)}
    return pistes, pos, g


def masteriser(pistes: dict, chemin: Path):
    """Somme, limiteur, puis gain pour viser CIBLE_LUFS (mesure ffmpeg ebur128) sans dépasser PLAFOND_DBTP.
    Renvoie (mix, mesures, gain maître total en dB, réduction maximale du limiteur en dB)."""
    brut = sum(pistes.values())
    n = len(brut)
    g_db, red = 0.0, 0.0
    mes = {}
    for _ in range(8):
        x, red = limiteur(brut * 10 ** (g_db / 20), PLAFOND_DBTP - 0.3)
        x = fondu(x, 0.0, 0.03)
        ecrire_wav(chemin, x, gain=1.0)
        mes = ebur128(chemin)
        if mes["I_lufs"] is None or abs(mes["I_lufs"] - CIBLE_LUFS) < 0.05:
            break
        g_db += CIBLE_LUFS - mes["I_lufs"]
    return x[:n], mes, round(g_db, 1), red


# =====================================================================================================
# 7. Images de contrôle
# =====================================================================================================
def spectro_img(x, w=600, h=150, fmax=16000, plancher=80):
    """Spectrogramme (log fréquence, dB) en image RGB uint8."""
    from PIL import Image
    m = x.mean(1) if x.ndim == 2 else x
    nper = 1024
    f, tf, Z = stft(m, fs=SR, nperseg=nper, noverlap=nper * 7 // 8)
    S = 20 * np.log10(np.abs(Z) + 1e-9)
    S = np.clip((S - S.max() + plancher) / plancher, 0, 1)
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
        a = int(min(v, 1.0) * (h / 2 - 2))
        img[h // 2 - a:h // 2 + a + 1, i] = (230, 200, 90)
    return img


def y_freq(fq, h, fmax=16000):
    return int(h - 1 - np.log(fq / 40) / np.log(fmax / 40) * (h - 1))


def planche(lignes: list, D: float, chemin: Path, reperes=(), W=1400, hs=190, titre=""):
    """Une ligne par piste (forme d'onde + spectrogramme), sur une même échelle de temps, graduée tous les
    0,1 s, avec repères verticaux [(t, étiquette, couleur)] et graduations de fréquence."""
    from PIL import Image, ImageDraw
    n = int(round(D * SR))
    marge = 46
    blocs = []
    for nom, x in lignes:
        if len(x) < n:
            x = np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])])
        img = np.concatenate([onde_img(x[:n], W, 56), spectro_img(x[:n], W, hs)], 0)
        img = np.concatenate([np.full((img.shape[0], marge, 3), 10, np.uint8), img], 1)
        im = Image.fromarray(img)
        dr = ImageDraw.Draw(im)
        for fq in (100, 200, 500, 1000, 2000, 5000, 10000):
            yy = 56 + y_freq(fq, hs)
            dr.line([(marge - 4, yy), (marge, yy)], fill=(200, 200, 200))
            dr.text((2, yy - 5), f"{fq if fq < 1000 else str(fq // 1000) + 'k'}", fill=(170, 170, 170))
        for k in range(int(D * 10) + 1):
            xi = marge + int(k / 10 / D * W)
            dr.line([(xi, 0), (xi, 6 if k % 5 else 12)], fill=(255, 255, 255))
            if k % 5 == 0:
                dr.text((xi + 2, 12), f"{k / 10:.1f}", fill=(200, 200, 200))
        for tr, et, coul in reperes:
            xi = marge + int(tr / D * W)
            dr.line([(xi, 0), (xi, img.shape[0])], fill=coul)
            dr.text((xi + 3, 28), et, fill=coul)
        dr.text((marge + W - 8 * len(nom) - 10, 4), nom, fill=(255, 255, 255))
        blocs.append(np.array(im))
        blocs.append(np.full((4, W + marge, 3), 60, np.uint8))
    if titre:
        from PIL import Image as _I
        im = _I.fromarray(np.full((18, W + marge, 3), 10, np.uint8))
        ImageDraw.Draw(im).text((4, 3), titre, fill=(255, 255, 255))
        blocs.insert(0, np.array(im))
    chemin.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.concatenate(blocs, 0)).save(chemin)


# =====================================================================================================
# 8. Programme principal
# =====================================================================================================
def arg(nom, defaut, typ=float):
    return typ(sys.argv[sys.argv.index(nom) + 1]) if nom in sys.argv else defaut


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    M = lire_minutage()
    impact_image = arg("--impact-image", M["impact_image"], int)
    prise_demo = arg("--prise", 1, int)
    D = M["duree_images"] / FPS
    t_impact = impact_image / FPS
    CONTROLE.mkdir(parents=True, exist_ok=True)
    sortie = {}

    # ---------------- 1. les trois sons ----------------
    print("1. sons de la marque")
    fabrique = {
        "signature": (s_signature,
                      "Signature de la chaîne : trois notes de marimba chaud, si4 – mi5 – sol#5 (mi majeur), une "
                      "toutes les 6 images (0 / 0,2 / 0,4 s), la dernière tenue ; petite pièce. 1re note à 0,0 s : "
                      "la caler sur l'impact du bouton."),
        "bouton_clac": (s_bouton_clac,
                        "Le gros bouton en blocs qu'on enfonce : clic net + « thunk » grave (impact à 0,0 s), "
                        "petit ressort à 0,067 s (la touche repart), « toc » de retour en butée à 0,133 s."),
        "etincelle_marque": (s_etincelle_marque,
                             "Petit scintillement du clin d'œil : trois tings de cristal (sol#6, si6, mi7) puis une "
                             "poussière de grains aigus en stéréo. Début à 0,0 s."),
    }
    sons = {}
    for nom, (fn, desc) in fabrique.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        ecrire_wav(chemin, fn())
        x = lire_wav(chemin)
        sons[nom] = x
        mes = ebur128(chemin)
        mono = x.mean(1)
        correl = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
        perte = float(10 * np.log10((mono ** 2).mean() / ((x ** 2).mean() + 1e-15) + 1e-15))
        sortie[nom] = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc,
                       "lufs_m_max": lufs_m_max(x), "crete_vraie_dbfs": mes["crete_vraie_dbfs"],
                       "mono": {"correlation_gd": round(correl, 2), "perte_en_mono_db": round(perte, 1)}}
        print(f"   {nom:<18}{len(x) / SR:>5.2f} s   M max {sortie[nom]['lufs_m_max']:>6} LUFS   "
              f"crête vraie {mes['crete_vraie_dbfs']} dBFS   corrélation G/D {correl:.2f}   mono {perte:+.1f} dB")
    sortie["signature"].update({
        "tonalite": "mi majeur",
        "notes": [{"nom": nom, "midi": m, "hz": round(n2f(m), 2), "debut_s": round(img / FPS, 4), "debut_image": img,
                   "velocite": vel, "extinction_s": tau} for (nom, m, img, vel), tau in zip(NOTES, TAUS)],
        "appui": {"nom": "mi4", "hz": round(n2f(64), 2), "debut_s": round(NOTES[-1][2] / FPS, 4),
                  "note": "note d'appui très douce sous la dernière note (fondamentale de l'accord)"},
        "repere_s": {"notes": [round(img / FPS, 4) for _, _, img, _ in NOTES]}})
    sortie["bouton_clac"]["repere_s"] = {"impact": 0.0, "fond_de_course": 0.009, "ressort": round(2 / FPS, 4),
                                         "retour": round(4 / FPS, 4)}
    sortie["etincelle_marque"]["repere_s"] = {"tings": [0.0, 0.045, 0.09]}
    planche([(k, v) for k, v in sons.items()], 0.9, CONTROLE / "sons.png", W=1200, hs=220,
            titre="Sons de la marque (0,9 s affichees)")

    # ---------------- 2. la voix ----------------
    print("2. analyse des prises « À demain ! »")
    prises = {}
    for p in (1, 2, 3):
        ch = DOSSIER_VOIX / f"a_demain_{p}.mp3"
        if ch.exists():
            v = lire_audio_mono(ch)
            prises[p] = (v, analyser_voix(v))
            a = prises[p][1]
            print(f"   prise {p} : mot à {a['debut_mot_s']:.2f} s, « -main » à {a['accent_s']:.2f} s, fin {a['fin_voix_s']:.2f} s, "
                  f"M max {a['lufs_m_max']} LUFS, crête {a['crete_dbfs']} dBFS, clic en fin de fichier : "
                  f"{'OUI' if a['clic_en_fin_de_fichier'] else 'non'}, mélodie {a.get('melodie', {})}")
    canon = DOSSIER_VOIX / "a_demain.mp3"
    identique = None
    if canon.exists():
        octets = canon.read_bytes()
        identique = next((p for p in prises if (DOSSIER_VOIX / f"a_demain_{p}.mp3").read_bytes() == octets), None)
        print(f"   a_demain.mp3 est identique à la prise {identique}")
    if prise_demo not in prises:
        raise SystemExit(f"Prise {prise_demo} introuvable dans {DOSSIER_VOIX}")
    sortie["_voix"] = {
        "prises": {f"a_demain_{p}": dict(a, fichier=f"{REL_VOIX}/a_demain_{p}.mp3") for p, (_, a) in prises.items()},
        "a_demain_mp3": {"fichier": f"{REL_VOIX}/a_demain.mp3", "identique_a_la_prise": identique} if canon.exists() else None,
        "note": "debut_mot_s = début réel du mot « À » dans le fichier (avant : silence et souffle) ; accent_s = "
                "début de la syllabe « -main » ; fin_voix_s = fin utile ; couper_apres_s = où couper le fichier "
                "(fondu de 60 ms) pour enlever sa queue, indispensable si clic_en_fin_de_fichier. Ce sont ces "
                "repères, pas le début du fichier, qu'on cale par rapport à l'impact."}

    # ---------------- 3. où mettre la voix ? ----------------
    print("3. place de la voix par rapport à l'impact (part de voix dégagée, 100 % = rien ne la gêne)")
    balayage = {}
    for p, (v, a) in prises.items():
        ligne = []
        for k in range(-10, 17):
            pistes, pos, _ = placer_fin(sons, v, a, 3.0, 1.0, 1.0 + k / FPS)
            reste = (pistes["bouton_clac"] + pistes["signature"]).mean(1)
            vd = voix_degagee(pistes["voix"].mean(1), reste)
            fin_voix = t_impact + k / FPS - a["debut_mot_s"] + a["fin_voix_s"]
            ligne.append({"mot_vs_impact_images": k, "mot_vs_impact_s": round(k / FPS, 3), "voix_degagee_pct": vd,
                          "voix_finie_avant_la_coupe": bool(fin_voix <= D - 0.03)})
        balayage[p] = ligne
        k_conseil = (t_mot_sur_le_mot(a, t_impact) - t_impact) * FPS
        print(f"   prise {p} : " + "  ".join(f"{l['mot_vs_impact_images']:+d}:{l['voix_degagee_pct']:.0f}"
                                               f"{'' if l['voix_finie_avant_la_coupe'] else '*'}" for l in ligne))
        print(f"             mise en place conseillée : mot à {k_conseil:+.1f} images de l'impact")
    print("   (écart en images entre l'impact et le début du mot « À » ; * = la voix dépasse la fin)")

    # ---------------- 4. démonstrations ----------------
    print(f"4. fin de marque complète : {M['duree_images']} images = {D:.2f} s, impact à l'image {impact_image} "
          f"({t_impact:.3f} s)")
    demos = {}

    def img(t_):
        return round(t_ * FPS, 2)

    def demo(nom, dossier, p, mode="sur_le_mot", etincelle=False):
        v, a = prises[p]
        t_mot = t_mot_sur_le_mot(a, t_impact) if mode == "sur_le_mot" else t_impact + ECART_MOT_APRES
        pistes, pos, g = placer_fin(sons, v, a, D, t_impact, t_mot, etincelle)
        chemin = dossier / f"{nom}.wav"
        mix, mes, g_maitre, red = masteriser(pistes, chemin)
        reste = sum(x for k, x in pistes.items() if k != "voix").mean(1)
        vd = voix_degagee(pistes["voix"].mean(1), reste)
        cretes = {k: round(float(20 * np.log10(np.abs(x).max() + 1e-12) + g_maitre), 1) for k, x in pistes.items()}
        autres = sum(x for k, x in pistes.items() if k != "signature").mean(1)
        bornes = [t_impact + i / FPS for _, _, i, _ in NOTES] + [D]
        sd = [part_degagee(pistes["signature"].mean(1), autres, bornes[i], bornes[i + 1]) for i in range(len(NOTES))]
        elements = {"bouton_clac": {"debut_s": pos["impact_s"], "debut_image": img(pos["impact_s"])},
                    "signature": {"debut_s": pos["impact_s"], "debut_image": img(pos["impact_s"]),
                                  "notes_s": [round(pos["impact_s"] + i / FPS, 4) for _, _, i, _ in NOTES]},
                    "voix": {"fichier": f"{REL_VOIX}/a_demain_{p}.mp3", "debut_fichier_s": pos["voix_fichier_s"],
                             "debut_fichier_image": img(pos["voix_fichier_s"]),
                             "rogner_debut_s": pos["voix_rogner_debut_s"],
                             "rogner_debut_images": img(pos["voix_rogner_debut_s"]),
                             "mot_s": pos["voix_mot_s"], "accent_s": pos["voix_accent_s"], "fin_s": pos["voix_fin_s"]}}
        if etincelle:
            elements["etincelle_marque"] = {"debut_s": round(pos["impact_s"] + ECART_ETINCELLE, 4),
                                            "debut_image": img(pos["impact_s"] + ECART_ETINCELLE)}
        for k in elements:
            elements[k]["gain_db_voix_a_0"] = round(g[k], 1)
            elements[k]["gain_db_dans_la_demo"] = round(g[k] + g_maitre, 1)
            elements[k]["crete_dans_la_demo_dbfs"] = cretes[k]
        rel = chemin.relative_to(PUBLIC).as_posix() if PUBLIC in chemin.parents else chemin.relative_to(PROJET).as_posix()
        place = "« -main » sur l'impact" if mode == "sur_le_mot" else "voix après la signature"
        e = {"fichier": rel, "duree_s": round(len(mix) / SR, 3),
             "description": f"Démonstration de la fin de marque (contrôle) : clac + signature + voix « À demain ! » "
                            f"(prise {p}){' + étincelle' if etincelle else ''}, {place}, {D:.1f} s, {CIBLE_LUFS:.0f} LUFS.",
             "mise_en_place": mode, "prise": p,
             "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"], "lufs_m_max": lufs_m_max(mix),
             "limiteur_reduction_max_db": abs(red), "voix_degagee_pct": vd,
             "signature_degagee_par_note_pct": sd, "elements": elements,
             "silence_final_s": round(D - max(pos["voix_fin_s"], pos["impact_s"] + D_SIGNATURE), 3)}
        demos[nom] = (pistes, mix, pos, g_maitre, etincelle)
        print(f"   {nom:<26} I {mes['I_lufs']} LUFS  crête vraie {mes['crete_vraie_dbfs']} dBTP  limiteur {abs(red):.1f} dB  "
              f"voix dégagée {vd} %  notes dégagées {sd} %  voix : fichier {pos['voix_fichier_s']:+.3f} s, mot {pos['voix_mot_s']:.3f}, "
              f"« -main » {pos['voix_accent_s']:.3f}, fin {pos['voix_fin_s']:.3f} s")
        print(f"   {'':<26} crêtes (dBFS) {cretes}  gains voix à 0 dB : "
              + ", ".join(f"{k} {v_:+.1f}" for k, v_ in g.items()) + f"  maître {g_maitre:+.1f} dB")
        return e

    sortie["fin_demo"] = demo("fin_demo", DOSSIER_SON, prise_demo)
    variantes = {}
    for p in prises:
        variantes[f"fin_prise{p}"] = demo(f"fin_prise{p}", CONTROLE, p)
        variantes[f"fin_prise{p}_etincelle"] = demo(f"fin_prise{p}_etincelle", CONTROLE, p, etincelle=True)
        variantes[f"fin_prise{p}_voix_apres"] = demo(f"fin_prise{p}_voix_apres", CONTROLE, p, mode="voix_apres")

    # gains conseillés pour le mixage de la vidéo : relatifs à la voix (qui fixe le niveau)
    for nom, niveau in [("bouton_clac", NIVEAU_CLAC), ("signature", NIVEAU_SIGNATURE), ("etincelle_marque", NIVEAU_ETINCELLE)]:
        sortie[nom]["niveau_vs_voix_lu"] = niveau
        par = {p: variantes[f"fin_prise{p}_etincelle"]["elements"][nom]["gain_db_voix_a_0"] for p in prises}
        p_ref = identique if identique in prises else prise_demo
        sortie[nom]["gain_db_conseille"] = par[p_ref]
        sortie[nom]["gain_db_conseille_note"] = (
            f"gain du fichier quand la voix {'a_demain.mp3' if identique in prises else f'a_demain_{p_ref}.mp3'} "
            f"(= prise {p_ref}) est jouée à 0 dB ; si la voix est jouée à G dB, ajouter G")
        sortie[nom]["gain_db_par_prise"] = {f"a_demain_{p}": g_ for p, g_ in par.items()}

    def par_prise(a):
        d0 = ECART_ACCENT - a["accent_s"]          # début du fichier voix par rapport à l'impact
        return {"debut_fichier_vs_impact_s": round(d0, 4), "debut_fichier_vs_impact_images": img(d0),
                "mot_vs_impact_images": img(d0 + a["debut_mot_s"]), "fin_voix_vs_impact_images": img(d0 + a["fin_voix_s"]),
                "impact_image_mini_sans_rogner": int(np.ceil(-d0 * FPS - 1e-6)),
                "avec_impact_actuel": {"debut_fichier_s": round(t_impact + d0, 4), "debut_fichier_image": img(t_impact + d0),
                                       "rogner_debut_s": round(max(0.0, -(t_impact + d0)), 4),
                                       "rogner_debut_images": img(max(0.0, -(t_impact + d0))),
                                       "fin_voix_s": round(t_impact + d0 + a["fin_voix_s"], 4)}}

    sortie["_fin"] = {
        "duree_images": M["duree_images"], "duree_s": round(D, 4), "impact_image": impact_image, "impact_s": round(t_impact, 4),
        "regle": "Tout se cale sur l'IMPACT du bouton (image I). bouton_clac et signature commencent à I ; les notes "
                 "de la signature tombent à I, I+6 et I+12 images. La voix : la syllabe « -main » commence à I−1 "
                 "image (le « m » juste avant le clac, la voyelle s'ouvre sur l'impact) ; la voix se tait vers "
                 "I+11 à I+14 et la 3e note (sol#5, à I+12) prend le relais du sol#3 final de la voix. Le fichier "
                 "voix commence donc à I − 1 − accent_s × 30 images : si c'est avant le début de la fin de marque, "
                 "soit on rogne ce début (silence et souffle : rien d'utile avant debut_mot_s), soit on fait "
                 "partir la voix dans les dernières images du plan précédent. L'étincelle (facultative) à I+12, "
                 "avec la 3e note. La signature finit à I+27 images.",
        "relatif_a_l_impact_images": {"bouton_clac": 0, "signature": 0, "signature_notes": [i for _, _, i, _ in NOTES],
                                      "signature_fin": round(D_SIGNATURE * FPS), "voix_syllabe_main": img(ECART_ACCENT),
                                      "etincelle_marque": img(ECART_ETINCELLE)},
        "relatif_a_l_impact_s": {"bouton_clac": 0.0, "signature": 0.0,
                                 "signature_notes": [round(i / FPS, 4) for _, _, i, _ in NOTES],
                                 "signature_fin": D_SIGNATURE, "voix_syllabe_main": round(ECART_ACCENT, 4),
                                 "etincelle_marque": round(ECART_ETINCELLE, 4)},
        "voix_par_prise": dict({f"a_demain_{p}": par_prise(a) for p, (_, a) in prises.items()},
                               **({"a_demain": par_prise(prises[identique][1])} if identique in prises else {})),
        "variante_voix_apres": {"mot_vs_impact_images": round(ECART_MOT_APRES * FPS),
                                "note": "le mot « À » commence 14 images après l'impact : on entend d'abord le clac "
                                        "et les trois notes, puis la voix sur la résonance. Plus lisible pour la "
                                        "signature, mais la voix arrive tard et finit au ras de la coupe."},
        "niveaux_vs_voix_lu": {"bouton_clac": NIVEAU_CLAC, "signature": NIVEAU_SIGNATURE, "etincelle_marque": NIVEAU_ETINCELLE,
                               "note": "écart de loudness momentanée maximale (fenêtre 400 ms) entre chaque élément "
                                       "et la voix : gain du son = gain de la voix dans la vidéo + gain_db_conseille"},
        "balayage_place_de_la_voix": {f"a_demain_{p}": l for p, l in balayage.items()},
        "variantes_a_ecouter": variantes,
    }
    sortie["_info"] = {"genere_par": "audio/marque_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "sons : crête à -1 dBFS (niveau = gain_db_conseille au mixage) ; démonstrations : "
                                        f"{CIBLE_LUFS:.0f} LUFS intégrés, crête vraie ≤ {PLAFOND_DBTP:.0f} dBTP (limiteur)",
                       "chemins": "relatifs au dossier public/ (staticFile de Remotion), sauf les variantes à écouter "
                                  "(relatives à la racine du projet, dans out/)"}
    CATALOGUE.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")

    # ---------------- 5. contrôles ----------------
    print("5. contrôles")
    for nom, (pistes, mix, pos, g_maitre, etinc) in demos.items():
        k = 10 ** (g_maitre / 20)
        rep = [(pos["impact_s"], "impact", (120, 220, 255))]
        rep += [(pos["impact_s"] + i / FPS, nm, (140, 255, 160)) for nm, _, i, _ in NOTES[1:]]
        rep += [(pos["voix_mot_s"], "mot", (255, 150, 200)), (pos["voix_accent_s"], "-main", (255, 150, 200)),
                (pos["voix_fin_s"], "fin voix", (255, 150, 200))]
        reste = sum(x for kk, x in pistes.items() if kk != "voix")
        planche([("voix seule", pistes["voix"] * k), ("clac + signature" + (" + etincelle" if etinc else ""), reste * k),
                 ("mix final", mix)], len(mix) / SR, CONTROLE / f"{nom}.png", rep,
                titre=f"{nom} : {len(mix) / SR:.2f} s (graduations 0,1 s)")
    print("   catalogue :", CATALOGUE)
    print("   contrôles :", CONTROLE)


if __name__ == "__main__":
    main()
