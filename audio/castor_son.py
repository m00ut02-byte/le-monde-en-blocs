"""Bande-son du test « barrage de castors » (10 s, 48 kHz, stéréo) : bruitages + ambiances synthétisés
(numpy/scipy, aucun fichier téléchargé), voix off Kyutai, mixage.

Relancer (depuis la racine du projet) :
    python audio/castor_son.py
Le script refait TOUT à chaque lancement :
  1. lit le minutage dans src/blocs/castor/timing.ts (évalué par node, sinon lu par expressions régulières)
     et les durées réelles de src/blocs/castor/voix.json ;
  2. recale les cues de src/blocs/castor/son.json (champs ancre/decalage -> image, fin_ancre/fin_decalage -> fin)
     et réécrit ce fichier ;
  3. synthétise les bruitages dans public/blocs/castor/son/*.wav (déterministe : mêmes graines, mêmes sons) ;
  4. mixe : voix devant (passe-haut, présence +3,5 dB vers 3 kHz, nivellement), ambiances et musique baissées sous
     la voix, normalisation à -16 LUFS intégré, limiteur de crêtes vraies à -1 dBTP ;
  5. écrit out/blocs/castor_audio.wav + public/blocs/castor/mix.wav (+ variante avec musique si la cue musique est
     inactive) et les contrôles : out/blocs/castor_audio_onde.png (forme d'onde ffmpeg),
     out/blocs/castor_audio_pistes.png (pistes par bus + repères des cues), out/blocs/castor_audio_rapport.json.
Options : --sans-synthese (réutilise les .wav déjà générés), --ecouter-musique (mix principal AVEC musique).
"""
import json
import re
import subprocess
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, iirpeak, istft, lfilter, resample_poly, sosfilt, stft

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
CASTOR = PROJET / "src" / "blocs" / "castor"
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "castor" / "son"
SORTIE = PROJET / "out" / "blocs"

SR = 48000
PAS = 0.01  # analyse par tranches de 10 ms


# =====================================================================================================
# 1. Minutage (timing.ts + voix.json) et recalage des cues
# =====================================================================================================
def lire_timing() -> dict:
    """Évalue timing.ts avec node (Node 24 lit le TypeScript) ; repli : lecture par expressions régulières."""
    src = CASTOR / "timing.ts"
    code = ("import('./src/blocs/castor/timing.ts').then(m=>process.stdout.write(JSON.stringify("
            "{FPS:m.FPS,DURATION:m.DURATION,SHOTS:m.SHOTS,VOIX:m.VOIX,BEATS:m.BEATS})))")
    try:
        r = subprocess.run(["node", "--no-warnings", "-e", code], cwd=PROJET, capture_output=True, text=True,
                           encoding="utf-8", timeout=60)
        t = json.loads(r.stdout)
        if all(t.get(k) is not None for k in ("FPS", "DURATION", "SHOTS", "VOIX", "BEATS")):
            return t
    except (OSError, ValueError, subprocess.TimeoutExpired):
        pass
    print("  (node indisponible : timing.ts lu par expressions régulières)")
    txt = src.read_text(encoding="utf-8")
    fps = int(re.search(r"export const FPS\s*=\s*(\d+)", txt).group(1))
    shots = {m.group(1): {"id": m.group(1), "from": int(m.group(2)), "to": int(m.group(3))}
             for m in re.finditer(r"([A-E]):\s*\{\s*id:\s*'[A-E]',\s*from:\s*(\d+),\s*to:\s*(\d+)", txt)}
    voix = [{"id": m.group(1), "from": int(m.group(2)), "to": int(m.group(3))}
            for m in re.finditer(r"id:\s*'(L\d+)'.*?from:\s*(\d+),\s*to:\s*(\d+)", txt)]
    bloc = re.search(r"export const BEATS\s*=\s*\{(.*?)\};", txt, re.S).group(1)
    beats = {m.group(1): int(m.group(2)) for m in re.finditer(r"(\w+):\s*(\d+)", bloc)}
    md = re.search(r"export const DURATION\s*=\s*(\d+)", txt)
    duree = int(md.group(1)) if md else max(s["to"] for s in shots.values())
    return {"FPS": fps, "DURATION": duree, "SHOTS": shots, "VOIX": voix, "BEATS": beats}


def resoudre(ancre: str, T: dict, voix_json: dict) -> int:
    if ancre == "ZERO":
        return 0
    if ancre == "DURATION":
        return int(T["DURATION"])
    p = ancre.split(".")
    if p[0] == "BEATS":
        return int(T["BEATS"][p[1]])
    if p[0] == "SHOTS":
        return int(T["SHOTS"][p[1]][p[2]])
    if p[0] == "VOIX":
        return int(next(v for v in T["VOIX"] if v["id"] == p[1])[p[2]])
    if p[0] == "FIN_VOIX":  # début de la phrase + durée réelle du fichier de voix
        debut = next(v for v in T["VOIX"] if v["id"] == p[1])["from"]
        duree = next(l for l in voix_json["lignes"] if l["id"] == p[1])["duree_s"]
        return int(debut + int(np.ceil(duree * T["FPS"])))
    raise ValueError(f"ancre inconnue : {ancre}")


def recaler(spec: dict, T: dict, voix_json: dict) -> list:
    """Recalcule image/fin de chaque cue et recopie le minutage dans son.json. Renvoie la liste des changements."""
    changes = []
    for c in spec["cues"]:
        img = resoudre(c["ancre"], T, voix_json) + int(c.get("decalage", 0))
        if c.get("image") != img:
            changes.append(f"{c['id']}: image {c.get('image')} -> {img}")
        c["image"] = img
        if "fin_ancre" in c:
            fin = resoudre(c["fin_ancre"], T, voix_json) + int(c.get("fin_decalage", 0))
            if c.get("fin") != fin:
                changes.append(f"{c['id']}: fin {c.get('fin')} -> {fin}")
            c["fin"] = fin
    spec["fps"] = T["FPS"]
    spec["duree_images"] = T["DURATION"]
    spec["timing"] = {"SHOTS": {k: [v["from"], v["to"]] for k, v in T["SHOTS"].items()},
                      "BEATS": T["BEATS"],
                      "VOIX": {v["id"]: [v["from"], v["to"]] for v in T["VOIX"]}}
    return changes


def ecrire_spec(spec: dict):
    """son.json lisible : une cue par ligne."""
    tete = [f'  "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in spec.items() if k != "cues"]
    lignes = [json.dumps(c, ensure_ascii=False) for c in spec["cues"]]
    txt = "{\n" + ",\n".join(tete) + ',\n  "cues": [\n    ' + ",\n    ".join(lignes) + "\n  ]\n}\n"
    (CASTOR / "son.json").write_text(txt, encoding="utf-8")


# =====================================================================================================
# 2. Outils de synthèse
# =====================================================================================================
def tt(d: float) -> np.ndarray:
    return np.arange(int(round(d * SR))) / SR


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x)


def reso(x, f, q):
    """Résonance étroite (mode propre d'un objet : bois, goutte…)."""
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
    """Ajoute un son mono dans un tampon mono à t0 secondes."""
    i = int(round(t0 * SR))
    if i >= len(buf):
        return
    s = snd[: len(buf) - i] * g
    buf[i:i + len(s)] += s


def poser_st(L, R, snd, t0, g=1.0, pan=0.0):
    poser(L, snd, t0, g * np.sqrt(0.5 * (1 - pan)))
    poser(R, snd, t0, g * np.sqrt(0.5 * (1 + pan)))


def bruit_forme(d, gain, graine, nper=2048):
    """Bruit blanc sculpté dans le temps et en fréquence par STFT : gain(t[1,T], f[F,1]) -> matrice F×T."""
    r = np.random.default_rng(graine)
    n = int(d * SR)
    x = r.standard_normal(n + nper)
    f, t, Z = stft(x, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    G = gain(t[None, :], np.maximum(f[:, None], 1.0))
    _, y = istft(Z * G, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    return y[:n]


def lent(d, vitesse, graine, n_pts=None):
    """Courbe aléatoire lente et lisse entre 0 et 1 (rafales, houle) : `vitesse` = variations par seconde."""
    r = np.random.default_rng(graine)
    k = max(4, int(d * vitesse) + 3)
    pts = r.random(k)
    x = np.interp(np.linspace(0, k - 1, int(d * SR)), np.arange(k), pts)
    return uniform_filter1d(x, size=max(1, int(SR / max(vitesse, 0.1) * 0.5)))


def reverb(x, duree=1.2, amorti=3000.0, graine=1, humide=0.3, predelai=0.012):
    """Réverbération extérieure simple : réponse impulsionnelle stéréo de bruit à décroissance exponentielle,
    de plus en plus sourde. x mono -> (n, 2)."""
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


def ecrire_wav(chemin: Path, x: np.ndarray, crete_db=-1.0):
    """Normalise la crête à -1 dBFS (le niveau de mixage est donné par gain_db dans son.json), 16 bits."""
    x = np.asarray(x, dtype=np.float64)
    x = x - x.mean(0)
    x *= 10 ** (crete_db / 20) / (np.abs(x).max() + 1e-12)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    d = np.random.default_rng(0).triangular(-1, 0, 1, x.shape) / 32768  # tramage TPDF
    wavfile.write(chemin, SR, np.clip(np.round((x + d) * 32767), -32768, 32767).astype(np.int16))


# =====================================================================================================
# 3. Les sons
# =====================================================================================================
def s_impact_buche():
    """Bûche lâchée sur le barrage : choc de bois sourd (modes graves), terre et boue, grondement du barrage."""
    r = np.random.default_rng(11)
    d = 1.4
    t = tt(d)
    # coup de poing grave : sinus qui chute de 92 à 46 Hz
    f = 46 + 46 * np.exp(-t / 0.045)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.0015, 0.13)
    # corps de la bûche : modes propres du bois, graves et vite étouffés (« sourd »)
    corps = np.zeros_like(t)
    for fm, a, tau in [(118, 0.55, 0.10), (196, 0.5, 0.075), (311, 0.33, 0.055), (447, 0.2, 0.04),
                       (628, 0.12, 0.028), (905, 0.06, 0.018)]:
        corps += a * np.sin(2 * np.pi * fm * (1 + 0.004 * r.standard_normal()) * t + r.random() * 6) * \
            env_exp(t, 0.001, tau)
    # contact : bruit court étouffé (bois contre bois/terre)
    contact = lp(bp(r.standard_normal(len(t)), 300, 3200), 2400) * env_exp(t, 0.0004, 0.006)
    # terre et boue tassées
    terre = bp(r.standard_normal(len(t)), 120, 900) * env_exp(t, 0.002, 0.07)
    # grondement du barrage qui encaisse
    grond = lp(r.standard_normal(len(t)), 110, 4) * env_exp(t, 0.01, 0.3)
    x = 1.0 * sub + 0.7 * corps + 0.55 * contact + 0.45 * terre + 1.4 * grond
    x = reverb(fondu(x, 0.0005, 0.1), duree=0.9, amorti=2200, graine=5, humide=0.14, predelai=0.02)
    return x[: int(d * SR)]


def s_craquement():
    """Branchages qui craquent sous la bûche : brindilles qui cassent (clics résonants), fibres qui se
    déchirent, feuilles froissées."""
    r = np.random.default_rng(12)
    d = 1.1
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    # quelques gros craquements (branche qui casse = salve de micro-clics en 10-25 ms)
    for k, t0 in enumerate([0.004, 0.032, 0.085]):
        nb = r.integers(6, 12)
        pan = r.uniform(-0.4, 0.4)
        for j in range(nb):
            tj = t0 + r.uniform(0, 0.022)
            g = r.uniform(0.4, 1.0) * (1.0 - 0.25 * k)
            m = r.standard_normal(int(0.0015 * SR)) * np.hanning(int(0.0015 * SR))
            clic = reso(np.pad(m, (0, int(0.03 * SR))), r.uniform(700, 2200), r.uniform(4, 9))
            poser_st(L, R, clic * 3, tj, g, pan)
    # brindilles : petits clics plus aigus, de plus en plus rares
    for j in range(55):
        tj = r.exponential(0.16)
        if tj > 0.85:
            continue
        g = r.uniform(0.15, 0.6) * np.exp(-tj / 0.3)
        m = r.standard_normal(int(0.0008 * SR))
        clic = reso(np.pad(m, (0, int(0.02 * SR))), r.uniform(1800, 5500), r.uniform(6, 16))
        poser_st(L, R, clic * 3, tj, g, r.uniform(-0.7, 0.7))
    # feuilles froissées : bruit aigu granuleux
    for c, buf in enumerate((L, R)):
        g = (r.random(n) > 0.55).astype(float)
        g = lp(g, 70)
        fe = bp(np.random.default_rng(40 + c).standard_normal(n), 2200, 9000) * np.clip(g, 0, None)
        buf += fe * env_exp(tt(d), 0.008, 0.22) * 0.5
    return st(L, R)


def s_eclats():
    """Éclats qui retombent après l'impact : copeaux, mottes de boue, gouttes d'eau."""
    r = np.random.default_rng(13)
    d = 1.5
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    sorte = ["copeau", "goutte", "motte", "copeau", "goutte", "copeau", "goutte", "motte", "copeau", "goutte",
             "copeau", "goutte"]
    temps = np.cumsum(r.uniform(0.05, 0.13, len(sorte))) + 0.08
    for k, (s, t0) in enumerate(zip(sorte, temps)):
        g = np.exp(-k / 6) * r.uniform(0.6, 1.0)
        pan = r.uniform(-0.6, 0.6)
        if s == "copeau":  # petit bout de bois qui tape : 2 modes, très court
            m = r.standard_normal(int(0.001 * SR))
            m = np.pad(m, (0, int(0.04 * SR)))
            x = reso(m, r.uniform(900, 1700), 7) + 0.6 * reso(m, r.uniform(2300, 3600), 9)
            x *= 2.5
            if r.random() < 0.6:  # petit rebond
                x2 = np.zeros(len(x) + int(0.05 * SR))
                x2[: len(x)] += x
                x2[int(0.045 * SR):int(0.045 * SR) + len(x)] += 0.4 * x
                x = x2
        elif s == "goutte":  # « plic » : bulle qui monte en fréquence
            tg = tt(0.035)
            fg = r.uniform(900, 1400) * (1 + 1.4 * tg / 0.035)
            x = np.sin(2 * np.pi * np.cumsum(fg) / SR) * env_exp(tg, 0.001, 0.009) * 0.9
            x += hp(r.standard_normal(len(tg)), 3000) * env_exp(tg, 0.0003, 0.003) * 0.3
        else:  # motte de boue : « flop » mat
            tm = tt(0.12)
            x = bp(r.standard_normal(len(tm)), 150, 900) * env_exp(tm, 0.002, 0.025) * 1.4
            x += np.sin(2 * np.pi * 160 * tm) * env_exp(tm, 0.002, 0.03) * 0.5
        poser_st(L, R, x, t0, g, pan)
    wl = reverb(L, 0.7, 2600, 31, 0.15)[:n]
    wr = reverb(R, 0.7, 2600, 32, 0.15)[:n]
    return st(wl[:, 0], wr[:, 1])


def s_swing_buche():
    """Souffle court de la bûche qui descend (fini pile à l'impact)."""
    d = 0.36

    def g(t, f):
        p = np.clip(t / d, 0, 1)
        fc = 380 * (1500 / 380) ** p
        a = np.sin(np.pi * np.clip(p * 0.62, 0, 1)) ** 2 * (p < 1)
        return a * np.exp(-0.5 * (np.log2(f / fc) / 0.8) ** 2)

    x = bruit_forme(d, g, 14)
    return fondu(x, 0.005, 0.004)


def s_marais(d=12.0):
    """Marais boréal : clapotis contre le barrage et les roseaux, petites bulles, filet d'eau, vent léger
    dans les roseaux. Stéréo décorrélée."""
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        r = np.random.default_rng(100 + c)
        # vagues : base d'eau grave modulée par des « clapots » successifs
        houle = 0.35 + 0.65 * lent(d, 0.5, 200 + c)
        base = bp(r.standard_normal(n), 140, 800) * houle * 0.22
        buf += base
        t0 = r.uniform(0, 0.3)
        while t0 < d:
            dl = r.uniform(0.16, 0.34)
            tl = tt(dl)
            e = np.sin(np.pi * tl / dl) ** 1.5 * np.exp(-tl / (dl * 0.6))
            fc = r.uniform(280, 900)
            x = bp(r.standard_normal(len(tl)), fc * 0.7, fc * 1.5) * e
            # léger « clac » de l'eau contre le bois au début du clapot
            if r.random() < 0.35:
                tc = tt(0.03)
                x[: len(tc)] += bp(r.standard_normal(len(tc)), 700, 2600) * env_exp(tc, 0.001, 0.008) * 0.8
            poser(buf, x, t0, r.uniform(0.35, 1.0))
            t0 += r.exponential(0.32) + 0.08
        # petites bulles qui remontent
        t0 = r.uniform(0.2, 1.0)
        while t0 < d:
            tb = tt(0.05)
            fb = r.uniform(350, 750) * (1 + 0.9 * tb / 0.05)
            poser(buf, np.sin(2 * np.pi * np.cumsum(fb) / SR) * env_exp(tb, 0.002, 0.012), t0, r.uniform(0.05, 0.16))
            t0 += r.exponential(0.9) + 0.15
        # filet d'eau (gargouillis aigu discret)
        g = lp(np.clip(r.standard_normal(n), 0, None), 25)
        buf += bp(r.standard_normal(n), 1500, 5000) * g * 0.05
        # vent léger + roseaux qui frémissent
        rafale = 0.3 + 0.7 * lent(d, 0.18, 300) ** 1.5  # même rafale à gauche et à droite (cohérent)
        buf += lp(r.standard_normal(n), 420) * rafale * 0.12
        buf += bp(r.standard_normal(n), 2500, 8000) * rafale ** 2 * lp((r.random(n) > 0.5).astype(float), 40) * 0.07
    return st(L, R)


def s_huard():
    """Huard (plongeon huard) lointain : le « cri plaintif » (wail) à trois notes, très réverbéré, sourd."""
    r = np.random.default_rng(15)
    d = 2.9
    t = tt(d)
    # contour de hauteur : note 1 (~600 Hz) -> glissé vers ~930 Hz -> retombe vers ~800 Hz
    pts_t = [0.0, 0.14, 0.95, 1.18, 1.95, 2.2, 2.9]
    pts_f = [520, 598, 615, 925, 940, 800, 790]
    f0 = np.interp(t, pts_t, pts_f) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 1.2) / 0.4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    x = np.sin(ph) + 0.32 * np.sin(2 * ph + 0.4) + 0.11 * np.sin(3 * ph + 1.1) + 0.04 * np.sin(4 * ph)
    a = np.interp(t, [0, 0.12, 0.9, 1.0, 1.2, 1.9, 2.05, 2.2, 2.45, 2.9], [0, 0.8, 0.95, 0.7, 1.0, 0.95, 0.75,
                                                                            0.85, 0.6, 0])
    x *= a
    x += bp(r.standard_normal(len(t)), 900, 2200) * a * 0.03  # souffle
    x = lp(x, 2400, 2)  # lointain : aigus absorbés
    y = reverb(fondu(x, 0.02, 0.2), duree=3.0, amorti=1800, graine=16, humide=0.62, predelai=0.06)
    return y


def s_whoosh_envol(d):
    """Grand souffle d'envol pendant le recul : bande de bruit qui monte (180 Hz -> 2 kHz), enfle,
    s'élargit, puis laisse la place au vent d'altitude. d = durée du recul (s)."""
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
    largeur = 0.25 + 0.75 * p  # s'élargit en montant
    L, R = m + (L - m) * largeur, m + (R - m) * largeur
    # léger sifflement d'air qui monte (résonance étroite)
    fs = 450 * (1400 / 450) ** (p ** 1.2)
    sif = np.zeros(len(p))
    blocs = np.array_split(np.arange(len(p)), 60)
    src = np.random.default_rng(19).standard_normal(len(p))
    for b in blocs:
        bb, aa = iirpeak(fs[b[0]], 18, fs=SR)
        sif[b] = lfilter(bb, aa, src[b])
    sif = uniform_filter1d(sif, 3) * (p ** 2) * 0.25
    return fondu(st(L + sif, R + sif), 0.05, 0.15)


def s_vent_altitude(d=6.5):
    """Vent d'altitude : souffle large en rafales + deux sifflements qui dérivent lentement."""
    n = int(d * SR)
    out = []
    for c in range(2):
        rafale = 0.35 + 0.65 * lent(d, 0.35, 400 + c * 0)  # rafales communes
        x = bruit_forme(d, lambda tm, f: 1 / (1 + (f / 900) ** 2) * (f > 60) * (1 + 0.3 * (f < 250)), 410 + c)
        x *= rafale
        src = np.random.default_rng(420 + c).standard_normal(n)
        for fc0, fc1, gs in [(680, 900, 0.5), (1150, 1400, 0.3)]:
            fs = fc0 + (fc1 - fc0) * lent(d, 0.25, 430 + int(fc0))
            sif = np.zeros(n)
            for b in np.array_split(np.arange(n), 80):
                bb, aa = iirpeak(fs[b[0]], 30, fs=SR)
                sif[b] = lfilter(bb, aa, src[b])
            x += uniform_filter1d(sif, 3) * rafale ** 2 * gs
        out.append(x)
    return st(*out)


def s_radio_souffle(d=3.2):
    """Ambiance « satellite » : souffle radio feutré, petits grésillements, nappe très grave (le vide)."""
    n = int(d * SR)
    t = tt(d)
    out = []
    for c in range(2):
        rc = np.random.default_rng(22 + c)
        souffle = bp(rc.standard_normal(n), 500, 5500) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t + c))
        gr = (rc.random(n) > 0.9993) * rc.standard_normal(n)
        gr = hp(gr, 2500) * 2.0
        out.append(souffle * 0.5 + gr)
    nappe = (np.sin(2 * np.pi * 55 * t) + 0.4 * np.sin(2 * np.pi * 82.5 * t + 1) + 0.2 * np.sin(2 * np.pi * 110 * t)) \
        * (0.7 + 0.3 * np.sin(2 * np.pi * 0.3 * t)) * 0.18
    return st(out[0] + nappe, out[1] + nappe)


def s_tics_mesure(d, fps):
    """Tics doux pendant le tracé de la mesure : un tic toutes les 3 images (pile sur les images),
    timbre de petit compteur mécanique feutré, le dernier un peu avant le « ding »."""
    r = np.random.default_rng(23)
    n = int((d + 0.2) * SR)
    x = np.zeros(n)
    nb = int(d * fps) // 3
    for k in range(nb):
        t0 = k * 3 / fps
        tc = tt(0.03)
        f = 2150 if k % 2 == 0 else 1900
        c = (np.sin(2 * np.pi * f * tc) + 0.4 * np.sin(2 * np.pi * f * 2.3 * tc)) * env_exp(tc, 0.0004, 0.0035)
        c += bp(r.standard_normal(len(tc)), 2000, 6000) * env_exp(tc, 0.0002, 0.0012) * 0.4
        poser(x, c, t0, 0.75 + 0.25 * r.random())
    return lp(x, 6000)


def s_ding():
    """« Ding » propre (cloche claire en la6, 1760 Hz) avec frappe et petite queue."""
    d = 1.8
    t = tt(d)
    f = 1760.0
    x = np.sin(2 * np.pi * f * t) * env_exp(t, 0.0008, 0.5)
    x += 0.16 * np.sin(2 * np.pi * f * 2.0 * t + 0.3) * env_exp(t, 0.0008, 0.4)
    x += 0.07 * np.sin(2 * np.pi * f * 3.01 * t) * env_exp(t, 0.0005, 0.18)
    x += 0.22 * np.sin(2 * np.pi * f * 2.76 * t) * env_exp(t, 0.0003, 0.035)  # frappe
    y = reverb(fondu(x, 0.0005, 0.3), 1.4, 6000, 24, 0.22, 0.015)
    return y[: int(d * SR)]


def s_activite_eau(d=4.0):
    """Plan D : castors qui nagent et travaillent : coups de pattes dans l'eau, remous, petit plongeon."""
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    r = np.random.default_rng(25)
    # nage : coups de pattes réguliers (2 nageurs à des rythmes différents, qui se déplacent)
    for nageur, (periode, pan0, pan1, g0) in enumerate([(0.42, -0.6, 0.1, 0.8), (0.36, 0.5, 0.2, 0.55)]):
        t0 = r.uniform(0, 0.2)
        while t0 < d - 0.2:
            ds = r.uniform(0.14, 0.22)
            ts_ = tt(ds)
            e = np.sin(np.pi * ts_ / ds) ** 2
            fc = r.uniform(450, 900)
            x = bp(r.standard_normal(len(ts_)), fc * 0.6, fc * 2.2) * e
            pan = pan0 + (pan1 - pan0) * t0 / d
            poser_st(L, R, x, t0, g0 * r.uniform(0.6, 1.0), pan)
            t0 += periode * r.uniform(0.85, 1.15)
    # remous
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(26 + c)
        buf += bp(rc.standard_normal(n), 250, 1400) * (0.3 + 0.7 * lent(d, 1.2, 27 + c)) * 0.25
    # petit plongeon (un castor qui plonge) vers 2,2 s
    tp = tt(0.6)
    pl = bp(r.standard_normal(len(tp)), 400, 4000) * env_exp(tp, 0.004, 0.09)
    fb = 180 * (1 + 2 * tp)
    pl += np.sin(2 * np.pi * np.cumsum(fb) / SR) * env_exp(tp, 0.005, 0.05) * 0.6
    poser_st(L, R, pl, 2.2, 0.7, -0.4)
    return st(L, R)


def s_queue_claque():
    """Claquement de queue de castor sur l'eau (signal d'alarme iconique) : claque plate et sèche,
    « ploc » grave de la cavité d'air, gerbe d'éclaboussures, écho sur le lac."""
    r = np.random.default_rng(28)
    d = 2.6
    t = tt(d)
    n = len(t)
    # claque : surface plate qui frappe l'eau (large bande, très courte)
    claque = bp(r.standard_normal(n), 600, 7500) * env_exp(t, 0.0006, 0.0055) * 1.6
    claque += bp(r.standard_normal(n), 200, 900) * env_exp(t, 0.001, 0.02) * 0.9
    # « ploc » : cavité d'air (sinus qui monte de 75 à 160 Hz)
    fb = 75 + 85 * (1 - np.exp(-t / 0.05))
    ploc = np.sin(2 * np.pi * np.cumsum(fb) / SR) * env_exp(t, 0.003, 0.08) * 0.9
    # gerbe : bruit aigu granuleux qui retombe
    grain = lp((r.random(n) > 0.6).astype(float), 300)
    gerbe = bp(r.standard_normal(n), 1500, 9000) * grain * env_exp(np.maximum(t - 0.01, 0), 0.02, 0.22) * 0.55
    gerbe[: int(0.01 * SR)] = 0
    x = claque + ploc + gerbe
    # gouttes qui retombent
    for k in range(28):
        tg0 = 0.08 + r.exponential(0.25)
        if tg0 > 1.4:
            continue
        tg = tt(0.03)
        fg = r.uniform(900, 2200) * (1 + 1.2 * tg / 0.03)
        poser(x, np.sin(2 * np.pi * np.cumsum(fg) / SR) * env_exp(tg, 0.001, 0.007), tg0,
              r.uniform(0.08, 0.3) * np.exp(-tg0 / 0.6))
    # écho sur le lac (deux réflexions sourdes) + réverbération ouverte
    ech = np.zeros(n)
    for dt, g in [(0.23, 0.22), (0.47, 0.11)]:
        poser(ech, lp(x, 1800), dt, g)
    y = reverb(fondu(x + ech, 0.0003, 0.2), 1.6, 3500, 29, 0.2, 0.02)
    return y[:n]


def s_branches_portees():
    """Branches feuillues portées / traînées : froissement de feuilles, brindilles qui raclent le bois."""
    r = np.random.default_rng(30)
    d = 1.8
    n = int(d * SR)
    t = tt(d)
    e = np.sin(np.pi * t / d) ** 0.8
    out = []
    for c in range(2):
        rc = np.random.default_rng(31 + c)
        g = lp((rc.random(n) > 0.6).astype(float), 45)
        feuilles = bp(rc.standard_normal(n), 2000, 8500) * g
        g2 = lp((rc.random(n) > 0.8).astype(float), 25)
        racle = bp(rc.standard_normal(n), 350, 1600) * g2 * 0.8
        out.append((feuilles + racle) * e)
    # quelques brindilles qui accrochent
    for k in range(7):
        tj = r.uniform(0.1, d - 0.2)
        m = np.pad(r.standard_normal(int(0.001 * SR)), (0, int(0.02 * SR)))
        clic = reso(m, r.uniform(1500, 4000), 10) * 2
        i = int(tj * SR)
        for c in range(2):
            out[c][i:i + len(clic)] += clic[: n - i] * r.uniform(0.3, 0.7)
    return st(*out)


def s_boue_tassee():
    """Trois tapes de boue tassée (pattes de castor) : claque humide, succion, petites bulles."""
    r = np.random.default_rng(33)
    d = 2.2
    x = np.zeros(int(d * SR))
    for k, t0 in enumerate([0.0, 0.5, 1.25]):
        tm = tt(0.4)
        claque = bp(r.standard_normal(len(tm)), 180, 1300) * env_exp(tm, 0.0015, 0.022) * 1.3
        claque += np.sin(2 * np.pi * 170 * tm + 0.5) * env_exp(tm, 0.002, 0.035) * 0.6
        tsu = np.maximum(tm - 0.035, 0)
        succion = bp(r.standard_normal(len(tm)), 600, 2000) * lp((r.random(len(tm)) > 0.5).astype(float), 120) \
            * env_exp(tsu, 0.01, 0.05) * (tm > 0.035) * 0.7
        y = claque + succion
        for j in range(r.integers(1, 4)):
            tb = tt(0.025)
            fb = r.uniform(500, 1000) * (1 + tb / 0.025)
            poser(y, np.sin(2 * np.pi * np.cumsum(fb) / SR) * env_exp(tb, 0.001, 0.006), 0.06 + r.uniform(0, 0.12),
                  0.25)
        poser(x, y, t0, 1.0 - 0.15 * k)
    return reverb(fondu(x, 0.0005, 0.05), 0.5, 2500, 34, 0.1)[: len(x)]


def s_etincelle():
    """Petite étincelle sonore du clin d'œil : quatre « tings » cristallins en arpège rapide (ré majeur),
    léger scintillement et souffle d'air."""
    d = 1.4
    x = np.zeros(int(d * SR))
    for k, f in enumerate([2349.3, 2960.0, 3520.0, 4698.6]):
        t = tt(0.9)
        p = np.sin(2 * np.pi * f * t) + np.sin(2 * np.pi * (f + 4) * t)  # battement = scintillement
        p += 0.2 * np.sin(2 * np.pi * f * 2.01 * t)
        poser(x, p * env_exp(t, 0.0008, 0.16 + 0.04 * k) * 0.4, k * 0.035, 1.0 - 0.12 * k)
    r = np.random.default_rng(35)
    ta = tt(0.3)
    poser(x, hp(r.standard_normal(len(ta)), 6000) * np.sin(np.pi * ta / 0.3) ** 2 * 0.1, 0.0)
    return reverb(fondu(x, 0.0005, 0.2), 1.0, 8000, 36, 0.25)[: len(x)]


# ---------------------------------- musique (option) -------------------------------------------------
def s_musique(d):
    """Pad doux + motif de marimba en ré majeur, 96 BPM (1 mesure = 2,5 s), 4 accords :
    Ré maj9 – Si m7 – Sol maj9 – La sus4->La. Livré désactivé par défaut (voir rapport)."""
    D = d + 1.5
    n = int(D * SR)
    L, R = np.zeros(n), np.zeros(n)
    r = np.random.default_rng(37)
    note = lambda m: 440 * 2 ** ((m - 69) / 12)  # noqa: E731
    mesure = 2.5
    accords = [[50, 57, 62, 64, 66, 69], [47, 54, 57, 62, 66], [43, 55, 59, 62, 66, 69], [45, 57, 62, 64, 69]]
    nb = int(np.ceil(d / mesure))
    for k in range(nb):
        ac = accords[k % 4]
        t0 = k * mesure
        dn = mesure + 1.0
        t = tt(dn)
        e = np.minimum(1, t / 0.7) * np.minimum(1, np.maximum(0, (dn - t) / 1.0))
        for m in ac[1:]:
            for c, (buf, det) in enumerate(((L, -0.0035), (R, 0.0035))):
                f = note(m) * (1 + det)
                v = np.zeros_like(t)
                for h in range(1, 9):  # dent de scie douce (harmoniques en 1/h^1.7)
                    v += np.sin(2 * np.pi * f * h * t + h * (c + 1)) / h ** 1.7
                poser(buf, v * e * 0.05, t0)
        # basse « pizzicato » sur la fondamentale, temps 1 et 3
        for b in (0, 2):
            tb = tt(1.2)
            fb = note(ac[0] - 12 + 12)
            pz = (np.sin(2 * np.pi * fb * tb) + 0.3 * np.sin(4 * np.pi * fb * tb)) * env_exp(tb, 0.004, 0.35)
            poser_st(L, R, pz * 0.35, t0 + b * mesure / 4)
    # motif de marimba (penta de ré), croches clairsemées, rapports de lame 1 : 3,93 : 9,94
    motif = [(0, 81), (0.5, 74), (1.0, 78), (1.5, 76), (2.5, 74), (3.0, 69), (3.5, 71)]
    croche = mesure / 8
    for k in range(nb):
        for pos, m in motif:
            tn = k * mesure + pos * 2 * croche
            if tn > d:
                continue
            f = note(m + (2 if k % 4 == 3 and m == 74 else 0))
            tm = tt(0.9)
            mar = np.sin(2 * np.pi * f * tm) * env_exp(tm, 0.001, 0.32) \
                + 0.22 * np.sin(2 * np.pi * f * 3.93 * tm) * env_exp(tm, 0.0006, 0.06) \
                + 0.05 * np.sin(2 * np.pi * f * 9.94 * tm) * env_exp(tm, 0.0003, 0.02)
            poser_st(L, R, mar * 0.3 * r.uniform(0.8, 1.0), tn, 1.0, r.uniform(-0.35, 0.35))
    L, R = lp(L, 5000), lp(R, 5000)
    y = np.stack([reverb(L, 1.8, 4000, 38, 0.3)[:n, 0], reverb(R, 1.8, 4000, 39, 0.3)[:n, 1]], 1)
    return fondu(y, 0.01, 1.0)


def synthetiser(spec: dict, T: dict):
    fps = T["FPS"]
    cue = {c["id"]: c for c in spec["cues"]}
    d_whoosh = max(0.5, (T["SHOTS"]["B"]["to"] - cue["whoosh_envol"]["image"]) / fps)
    d_tics = max(0.2, (T["BEATS"]["mesureFin"] - T["BEATS"]["mesureDebut"]) / fps)
    d_total = T["DURATION"] / fps
    sons = {
        "impact_buche": s_impact_buche(),
        "craquement_branches": s_craquement(),
        "eclats": s_eclats(),
        "swing_buche": s_swing_buche(),
        "marais": s_marais(max(12.0, d_total + 1)),
        "huard": s_huard(),
        "whoosh_envol": s_whoosh_envol(d_whoosh),
        "vent_altitude": s_vent_altitude(6.5),
        "radio_souffle": s_radio_souffle(max(3.2, (T["SHOTS"]["C"]["to"] - T["SHOTS"]["C"]["from"]) / fps + 0.5)),
        "tics_mesure": s_tics_mesure(d_tics, fps),
        "ding": s_ding(),
        "activite_eau": s_activite_eau(4.5),
        "queue_claque": s_queue_claque(),
        "branches_portees": s_branches_portees(),
        "boue_tassee": s_boue_tassee(),
        "etincelle": s_etincelle(),
        "musique": s_musique(d_total),
    }
    for nom, x in sons.items():
        ecrire_wav(DOSSIER_SON / f"{nom}.wav", x)
    return sorted(sons)


# =====================================================================================================
# 4. Mixage
# =====================================================================================================
def lire_wav(chemin: Path) -> np.ndarray:
    sr, x = wavfile.read(chemin)
    x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else (2 ** 31 if x.dtype == np.int32 else 1.0))
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0)
    return x


def suivi(act, pas, attaque, relache, y0=0.0):
    """Lissage attaque/relâche d'une enveloppe échantillonnée tous les `pas` secondes."""
    ka = 1 - np.exp(-pas / attaque)
    kr = 1 - np.exp(-pas / np.broadcast_to(np.asarray(relache, float), act.shape))
    out, y = np.empty_like(act), y0
    for i, v in enumerate(act):
        y += (ka if v > y else kr[i]) * (v - y)
        out[i] = y
    return out


def niveaux(x, hop):
    nf = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: nf * hop].reshape(nf, hop) ** 2).mean(1)) + 1e-9)


def lisser_vers(v, hop, n):
    return np.interp(np.arange(n), (np.arange(len(v)) + 0.5) * hop, v)


def presence(f0=3000.0, gain_db=3.5, q=0.9):
    """Égaliseur en cloche (RBJ)."""
    a_ = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / SR
    al = np.sin(w0) / (2 * q)
    b = np.array([1 + al * a_, -2 * np.cos(w0), 1 - al * a_])
    a = np.array([1 + al / a_, -2 * np.cos(w0), 1 - al / a_])
    return b / a[0], a / a[0]


def limiter(x, plafond, fenetre=0.005):
    crete = maximum_filter1d(np.abs(x) if x.ndim == 1 else np.abs(x).max(1), size=int(fenetre * SR))
    g = np.minimum(1.0, plafond / np.maximum(crete, 1e-9))
    return uniform_filter1d(minimum_filter1d(g, size=int(0.02 * SR)), size=int(0.01 * SR))


def lufs(x):
    """Loudness intégrée BS.1770-4 (pondération K, blocs de 400 ms, portes -70 LUFS et -10 LU), 48 kHz."""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    y = lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)
    blk, hopb = int(0.4 * SR), int(0.1 * SR)
    z = np.array([(y[i:i + blk] ** 2).mean(0).sum() for i in range(0, len(y) - blk + 1, hopb)])
    lk = -0.691 + 10 * np.log10(z + 1e-15)
    z1 = z[lk > -70]
    rel = -0.691 + 10 * np.log10(z1.mean()) - 10
    z2 = z1[(-0.691 + 10 * np.log10(z1 + 1e-15)) > rel]
    return float(-0.691 + 10 * np.log10(z2.mean()))


def lufs_m_max(x):
    """Loudness momentanée maximale (blocs de 400 ms, pas de 100 ms), en LUFS."""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    y = lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)
    e = uniform_filter1d((y ** 2).sum(1), size=int(0.4 * SR))
    return round(float(-0.691 + 10 * np.log10(e.max() + 1e-15)), 1)


def crete_vraie(x):
    return float(np.abs(resample_poly(x, 4, 1, axis=0)).max())


def limiteur_vrai(x, plafond):
    """Limiteur de crêtes vraies : enveloppe mesurée sur le signal suréchantillonné ×4, regard en avant 10 ms."""
    sur = np.abs(resample_poly(x, 4, 1, axis=0)).max(1)
    crete = sur[: len(x) * 4].reshape(len(x), 4).max(1)
    crete = maximum_filter1d(crete, size=int(0.002 * SR))
    g = np.minimum(1.0, plafond / np.maximum(crete, 1e-9))
    g = uniform_filter1d(minimum_filter1d(g, size=int(0.02 * SR)), size=int(0.01 * SR))
    # relâche douce (80 ms) pour éviter le pompage
    gs = -suivi(-g[::48], 0.001, 0.0005, 0.08, y0=-1.0)
    g = np.minimum(g, np.interp(np.arange(len(x)), np.arange(len(gs)) * 48, gs))
    return x * g[:, None], g


def traiter_voix(spec, cues_voix, n):
    """Voix : passe-haut 70 Hz, présence, fondus, nivellement des syllabes, niveau, limiteur rapide."""
    mx = spec["mix"]
    hop = int(PAS * SR)
    voix = np.zeros(n)
    hp70 = butter(2, 70, btype="high", fs=SR, output="sos")
    b_pr, a_pr = presence(mx.get("voix_presence_hz", 3000), mx.get("voix_presence_db", 3.5))
    zones = []
    for c in cues_voix:
        x = lire_wav(PUBLIC / c["fichier"])
        if x.ndim == 2:
            x = x.mean(1)
        y = lfilter(b_pr, a_pr, sosfilt(hp70, x)) * 10 ** (c.get("gain_db", 0) / 20)
        y = fondu(y, 0.005, 0.01)
        i0 = int(round(c["image"] / spec["fps"] * SR))
        y = y[: max(0, n - i0)]
        voix[i0:i0 + len(y)] += y
        zones.append((i0 / SR, (i0 + len(y)) / SR))
    lv = niveaux(sosfilt(butter(4, 4000, fs=SR, output="sos"), voix), hop)
    actif = lv > -45
    cible = float(np.median(lv[actif]))
    gdb = np.where(actif, np.clip(cible - lv, -4.0, 5.0), 0.0)
    gdb = -suivi(-gdb, PAS, 0.03, 0.15)
    voix *= 10 ** (lisser_vers(gdb, hop, n) / 20)
    lv = niveaux(voix, hop)
    parle = lv > -45
    voix *= 10 ** ((mx.get("voix_rms_db", -15.0) - 10 * np.log10((10 ** (lv[parle] / 10)).mean())) / 20)
    voix *= limiter(voix, 0.8)
    return voix, zones


def courbe_duck(voix, zones, n, profondeur_db):
    """Gain (linéaire, par échantillon) qui baisse un bus sous la voix : anticipé de 0,1 s, maintenu dans les
    petites pauses d'une phrase, remonte en 0,12 s après le dernier mot."""
    hop = int(PAS * SR)
    lv = niveaux(voix, hop)
    nf = len(lv)
    act = np.clip((lv + 50) / 10, 0, 1)
    centre = maximum_filter1d(act, size=35)
    tenu = np.concatenate([np.full(7, centre[0]), centre[:-7]])
    avance = maximum_filter1d(act, size=11, origin=-5)
    dans = np.zeros(nf, bool)
    for a, b in zones:
        dans[max(0, int(a / PAS)):min(nf, int((b - 0.04) / PAS))] = True
    act = np.where(dans, tenu, avance)
    duck = suivi(act * profondeur_db, PAS, 0.04, np.where(dans, 0.25, 0.12))
    return 10 ** (-lisser_vers(duck, hop, n) / 20)


def placer_cue(c, fps, n):
    """Lit le fichier d'une cue, le coupe à `fin` avec fondus, applique gain et panoramique -> (n, 2)."""
    x = lire_wav(PUBLIC / c["fichier"])
    if x.ndim == 1:  # mono -> centre à puissance constante
        x = np.stack([x, x], 1) / np.sqrt(2)
    i0 = int(round(c["image"] / fps * SR))
    if "fin" in c:
        x = x[: max(0, int(round((c["fin"] - c["image"]) / fps * SR)))]
    fi, fo = c.get("fondu_entree_s", 0.0), c.get("fondu_sortie_s", 0.0)
    if fi > 0 or fo > 0:
        x = fondu(x, fi, fo)
    pan = float(c.get("pan", 0.0))  # balance à puissance constante (-1 gauche … +1 droite)
    if pan:
        ang = (pan + 1) * np.pi / 4
        x = x * np.array([np.cos(ang), np.sin(ang)]) * np.sqrt(2)
    x = x * 10 ** (c.get("gain_db", 0) / 20)
    out = np.zeros((n, 2))
    if i0 < n:
        m = min(len(x), n - i0)
        out[i0:i0 + m] = x[:m]
    return out


def mixer(spec, avec_musique: bool):
    fps = spec["fps"]
    n = int(round(spec["duree_images"] / fps * SR))
    mx = spec["mix"]
    cues = [c for c in spec["cues"] if c["bus"] != "voix" and (c.get("actif", True) or
                                                               (avec_musique and c["bus"] == "musique"))]
    voix, zones = traiter_voix(spec, [c for c in spec["cues"] if c["bus"] == "voix" and c.get("actif", True)], n)
    bus = {b: np.zeros((n, 2)) for b in ("bruitages", "ambiance", "musique")}
    par_cue = {}
    for c in cues:
        par_cue[c["id"]] = placer_cue(c, fps, n)
        bus[c["bus"]] += par_cue[c["id"]]
    sortie = {"voix": np.stack([voix, voix], 1) / np.sqrt(2)}
    ducks = {b: courbe_duck(voix, zones, n, mx["duck_db"].get(b, 0.0)) for b in bus}
    for b, x in bus.items():
        sortie[b] = x * ducks[b][:, None]
    mix = sum(sortie.values())
    # normalisation loudness + limiteur de crêtes vraies (2 passes : le limiteur retire un peu de loudness)
    plafond = 10 ** ((mx["plafond_dbtp"] - 0.3) / 20)  # 0,3 dB de marge (encodage AAC)
    gain_total = 10 ** ((mx["lufs_cible"] - lufs(mix)) / 20)
    for _ in range(5):
        mix_final, g = limiteur_vrai(mix * gain_total, plafond)
        ecart = mx["lufs_cible"] - lufs(mix_final)
        if abs(ecart) < 0.05:
            break
        gain_total *= 10 ** (ecart / 20)
    pistes = {k: v * gain_total * g[:, None] for k, v in sortie.items()}
    # loudness momentanée maximale (fenêtre 400 ms) de chaque cue telle qu'elle sonne dans le mix final
    sonie = {c["id"]: lufs_m_max(par_cue[c["id"]] * (ducks[c["bus"]] * g * gain_total)[:, None]) for c in cues}
    sonie["voix"] = lufs_m_max(pistes["voix"])
    return mix_final, pistes, g, gain_total, sonie


def ecrire_mix(chemin: Path, x):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    d = np.random.default_rng(1).triangular(-1, 0, 1, x.shape) / 32768
    wavfile.write(chemin, SR, np.clip(np.round((x + d) * 32767), -32768, 32767).astype(np.int16))


# =====================================================================================================
# 5. Contrôles
# =====================================================================================================
def ebur128(chemin: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(chemin), "-filter_complex",
                        "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8",
                       errors="replace")
    txt = r.stderr[r.stderr.rfind("Summary:"):]
    val = lambda k: float(re.search(k + r":\s*(-?[\d.]+|-inf)", txt).group(1))  # noqa: E731
    return {"I_lufs": val("I"), "LRA_lu": val("LRA"), "crete_vraie_dbfs": val("Peak")}


def png(chemin: Path, img: np.ndarray):
    """Écrit une image RGB uint8 (H, W, 3) en PNG sans dépendance."""
    h, w, _ = img.shape
    raw = b"".join(b"\x00" + img[y].tobytes() for y in range(h))

    def bloc(tag, data):
        c = tag + data
        return len(data).to_bytes(4, "big") + c + zlib.crc32(c).to_bytes(4, "big")

    chemin.write_bytes(b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", w.to_bytes(4, "big") + h.to_bytes(4, "big")
                                                   + bytes([8, 2, 0, 0, 0])) + bloc(b"IDAT", zlib.compress(raw, 6))
                       + bloc(b"IEND", b""))


def planche_pistes(chemin: Path, pistes: dict, mix, spec):
    """Une bande par bus + le mix, repères verticaux : cues (gris), plans (blanc)."""
    W, Hb = 1500, 110
    noms = ["voix", "bruitages", "ambiance", "musique", "mix"]
    couleurs = {"voix": (250, 200, 80), "bruitages": (240, 110, 90), "ambiance": (90, 190, 140),
                "musique": (140, 150, 240), "mix": (230, 230, 230)}
    img = np.full((Hb * len(noms), W, 3), 22, np.uint8)
    n = len(mix)
    for k, nom in enumerate(noms):
        x = mix if nom == "mix" else pistes.get(nom, np.zeros_like(mix))
        a = np.abs(x).max(1)
        cols = np.array_split(a, W)
        pk = np.array([c.max() if len(c) else 0 for c in cols])
        rm = np.array([np.sqrt((c ** 2).mean()) if len(c) else 0 for c in cols])
        y0 = k * Hb + Hb // 2
        img[k * Hb, :] = 60
        for i in range(W):
            hpk, hrm = int(pk[i] * (Hb / 2 - 4)), int(rm[i] * (Hb / 2 - 4))
            col = np.array(couleurs[nom])
            img[y0 - hpk:y0 + hpk + 1, i] = (col * 0.55).astype(np.uint8)
            img[y0 - hrm:y0 + hrm + 1, i] = col
    fps = spec["fps"]
    for c in spec["cues"]:
        xi = int(c["image"] / fps * SR / n * W)
        if 0 <= xi < W:
            img[:, xi, :] = np.maximum(img[:, xi, :], 95)
    for s, (a, b) in spec["timing"]["SHOTS"].items():
        xi = min(W - 1, int(a / fps * SR / n * W))
        img[:, xi, :] = 255
    png(chemin, img)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    sans_synth = "--sans-synthese" in sys.argv
    musique_dans_mix = "--ecouter-musique" in sys.argv
    print("1. minutage")
    T = lire_timing()
    voix_json = json.loads((CASTOR / "voix.json").read_text(encoding="utf-8"))
    spec = json.loads((CASTOR / "son.json").read_text(encoding="utf-8"))
    changes = recaler(spec, T, voix_json)
    ecrire_spec(spec)
    print("   son.json recalé sur timing.ts" + (" : " + " ; ".join(changes) if changes else " (inchangé)"))
    if not sans_synth:
        print("2. synthèse des bruitages")
        noms = synthetiser(spec, T)
        print("   ", ", ".join(noms))
    print("3. mixage")
    fps = spec["fps"]
    mix, pistes, g, gain_total, sonie = mixer(spec, avec_musique=musique_dans_mix)
    SORTIE.mkdir(parents=True, exist_ok=True)
    ecrire_mix(SORTIE / "castor_audio.wav", mix)
    ecrire_mix(PUBLIC / "blocs" / "castor" / "mix.wav", mix)
    music_cue = next((c for c in spec["cues"] if c["bus"] == "musique"), None)
    variante = None
    if music_cue and not music_cue.get("actif", True) and not musique_dans_mix:
        mix_m, _, _, _, sonie_m = mixer(spec, avec_musique=True)
        sonie["musique"] = sonie_m.get("musique")
        variante = SORTIE / "castor_audio_avec_musique.wav"
        ecrire_mix(variante, mix_m)
    print("4. contrôles")
    mes = ebur128(SORTIE / "castor_audio.wav")
    mes_m = ebur128(variante) if variante else None

    def db(v):
        return round(float(20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-12)), 1)

    parle = np.abs(pistes["voix"]).max(1) > 10 ** (-45 / 20)
    parle = maximum_filter1d(parle.astype(np.uint8), size=int(0.05 * SR)).astype(bool)
    autres = pistes["bruitages"] + pistes["ambiance"] + pistes["musique"]
    niveaux_bus = {
        "voix_parlee_rms_db": db(pistes["voix"][parle]),
        "fond_sous_voix_rms_db": db(autres[parle]),
        "fond_hors_voix_rms_db": db(autres[~parle]),
        "ambiance_hors_voix_rms_db": db(pistes["ambiance"][~parle]),
        "gain_normalisation_db": round(float(20 * np.log10(gain_total)), 1),
        "reduction_max_limiteur_db": round(float(20 * np.log10(g.min())), 1),
        "lufs_python": round(lufs(mix), 2),
        "crete_vraie_python_dbtp": round(20 * np.log10(crete_vraie(mix)), 2),
    }
    table = []
    for c in sorted(spec["cues"], key=lambda c: c["image"]):
        ligne = {"id": c["id"], "bus": c["bus"], "image": c["image"], "t_s": round(c["image"] / fps, 3),
                 "ancre": f"{c['ancre']}{c.get('decalage', 0):+d}", "gain_db": c.get("gain_db", 0),
                 "actif": c.get("actif", True), "lufs_m_max": sonie.get(c["id"] if c["bus"] != "voix" else "voix")}
        if "fin" in c:
            ligne.update(fin=c["fin"], fin_s=round(c["fin"] / fps, 3))
        table.append(ligne)
    rapport = {"mesures_ffmpeg": mes, "mesures_ffmpeg_avec_musique": mes_m, "niveaux": niveaux_bus,
               "cues": table, "timing": spec["timing"],
               "sorties": [str(SORTIE / "castor_audio.wav"), str(PUBLIC / "blocs" / "castor" / "mix.wav")]
               + ([str(variante)] if variante else [])}
    (SORTIE / "castor_audio_rapport.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=1),
                                                      encoding="utf-8")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(SORTIE / "castor_audio.wav"), "-filter_complex",
                    "showwavespic=s=1500x400:split_channels=1:colors=0xE8C060|0x60C0E8", "-frames:v", "1",
                    str(SORTIE / "castor_audio_onde.png")], check=True)
    planche_pistes(SORTIE / "castor_audio_pistes.png", pistes, mix, spec)
    print(f"   {'cue':<17}{'bus':<10}{'image':>6}{'t (s)':>8}{'fin':>6}{'gain':>6}{'LUFS-M':>8}  ancre")
    for l in table:
        print(f"   {l['id']:<17}{l['bus']:<10}{l['image']:>6}{l['t_s']:>8.3f}{l.get('fin', ''):>6}"
              f"{l['gain_db']:>6}{str(l['lufs_m_max']):>8}  {l['ancre']}{'' if l['actif'] else '  (inactive)'}")
    print("   ffmpeg ebur128 :", mes)
    if mes_m:
        print("   variante avec musique :", mes_m)
    print("   niveaux :", niveaux_bus)
    print("   sorties :", ", ".join(rapport["sorties"]))


if __name__ == "__main__":
    main()
