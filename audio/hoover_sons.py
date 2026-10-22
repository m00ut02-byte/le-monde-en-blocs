"""Bibliothèque sonore + musique de la vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » (série CHANTIERS, ≈ 67,9 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et sons d'habillage sont IMPORTÉS de pyramide_sons.py, pont_sons.py, wombat_sons.py, mccurdy_sons.py et
chicago_sons.py (rien n'y est modifié). Ce script ajoute : le fleuve, le vent chaud, le tunnel, la corde, le marteau-piqueur,
la mèche, la dynamite, la benne, le béton qui chauffe / se fissure / s'éboule, le « clac » des blocs (LEITMOTIV), l'eau glacée,
la vapeur, le pain de glace, la pompe, la légende (cloche), les scintillements, les réactions de Mondo, et la musique
(cuivres sourds, enclumes et tambours), calée sur le minutage.

Relancer (depuis la racine du projet) :
    python audio/hoover_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/hoover_sons.py --sans-musique         # bruitages seulement
    python audio/hoover_sons.py --seulement musique    # ne refait QUE la musique (après un changement de timing.ts)
    python audio/hoover_sons.py --seulement blocs_clac_a,meche_gresille --sans-musique
    python audio/hoover_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties : public/blocs/hoover/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS, le niveau se règle au
mixage avec gain_db_conseille), src/blocs/hoover/sons.json (+ clés "_musique", "_info"), contrôles dans out/blocs/hoover/son_controle/.
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve, resample_poly

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
sys.path.insert(0, str(ICI))
import pont_sons as PS  # noqa: E402
import pyramide_sons as P  # noqa: E402
import parachute_sons as PK  # noqa: E402
import wombat_sons as W  # noqa: E402
import mccurdy_sons as MC  # noqa: E402
import chicago_sons as C  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, grain, hp, i_basse, i_glock, i_nappe,
    i_marimba, i_pizz, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_grosse, p_cymbale,
    p_woodblock, p_doum, p_tronc, p_claquoir, poser, reso, reverb, st, tt, bruit_forme, balayage_reso, corde, raclement, craquer,
)

HOO = PROJET / "src" / "blocs" / "hoover"
DOSSIER_SON = PROJET / "public" / "blocs" / "hoover" / "son"
REL_SON = "blocs/hoover/son"
CONTROLE = PROJET / "out" / "blocs" / "hoover" / "son_controle"
TMP = PROJET / "out" / "blocs" / "hoover" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON), extrait par un petit fichier TypeScript écrit ici
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/hoover/timing';
const sortie = {{
  fps: FPS, duration: DURATION, gap_min: GAP_MIN,
  voix: VOIX.map((l) => ({{
    id: l.id, from: l.from, to: l.to, fichier: l.fichier, duree_s: l.duree_s, texte: l.texte, affiche: l.affiche,
    mots: l.mots.map((m) => ({{ mot: m.mot, image: l.from + Math.round(m.debut_s * FPS), fin: l.from + Math.round(m.fin_s * FPS) }})),
  }})),
  shots: Object.values(SHOTS).map((s) => ({{ id: s.id, from: s.from, to: s.to, nom: s.nom }})),
  cues: [],
  fin: {{ from: FIN_MARQUE.from, to: FIN_MARQUE.to }},
}};
process.stdout.write('\\n@@JSON_DEBUT@@' + JSON.stringify(sortie) + '@@JSON_FIN@@\\n');
"""


def _bundle(src: Path, bundle: Path):
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(src), "--bundle", "--platform=node", "--format=cjs", f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "webp", "svg", "wav", "mp3", "woff", "woff2", "ttf", "glb", "hdr")]
    r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    if r.returncode != 0:
        raise RuntimeError("esbuild a échoué : " + (r.stderr or r.stdout)[-800:])
    r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
    if not m:
        raise RuntimeError("node n'a pas imprimé le JSON : " + (r.stderr or r.stdout)[-800:])
    return json.loads(m.group(1))


def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    try:
        (TMP / "cues_sons.ts").write_text(_ts_extraction(), encoding="utf-8")
        data = _bundle(TMP / "cues_sons.ts", TMP / "cues_sons.cjs")
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


# =====================================================================================================
# 2. Outils communs
# =====================================================================================================
def rng(graine):
    return np.random.default_rng(graine)


def bruit(r, n, lo, hi, o=2):
    return nrm(bp(r.standard_normal(n), lo, hi, o))


def enrouler(x, n):
    """Boucle sans couture : ce qui dépasse n échantillons est ramené au début."""
    y = np.array(x[:n], dtype=np.float64, copy=True)
    extra = x[n:]
    while len(extra):
        k = min(len(extra), n)
        y[:k] += extra[:k]
        extra = extra[k:]
    return y


def pan_poser(L, R, snd, t0, g, pan):
    P.poser_st(L, R, snd, t0, g, pan)


def choc(r, taille=1.0, sourd=1.0, d=0.7):
    """Choc de pierre ou de béton : corps grave qui retombe, « poc » médium, éclat (étouffé si `sourd` est grand)."""
    t = tt(d)
    f0 = 100.0 / taille ** 0.5
    corps = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.9 * np.exp(-t / 0.03))) / SR) * env_exp(t, 0.002, 0.09 * taille ** 0.5)
    pocc = bruit(r, len(t), 220, 1500) * env_exp(t, 0.0008, 0.05 * taille ** 0.4)
    eclat = bruit(r, len(t), 1800, 6500) * env_exp(t, 0.0005, 0.012)
    y = 0.85 * corps + 0.7 * pocc + 0.3 * eclat * (1.0 - 0.7 * min(sourd, 1.0))
    return fondu(nrm(y), 0.0003, 0.05)


def gloup(r, f0, d=0.16, g=1.0):
    """« Gloup » épais : bulle grave dont la hauteur retombe, un peu de bruit gras."""
    t = tt(d)
    y = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.8 * np.exp(-t / 0.05) - 0.4 * t / d)) / SR) * env_exp(t, 0.004, d * 0.4)
    y += 0.35 * lp(r.standard_normal(len(t)), 700) * env_exp(t, 0.003, d * 0.3)
    return fondu(nrm(y) * g, 0.002, 0.03)


def tink(f, tau, d=None, parts=((1.0, 1.0), (2.76, 0.3), (5.4, 0.1)), r=None):
    """Tintement vitreux ou métallique (partiels inharmoniques)."""
    d = d or tau * 5
    t = tt(d)
    y = sum(a * np.sin(2 * np.pi * f * k * t + (r.random() * 6 if r is not None else 0)) for k, a in parts if f * k < 18000)
    return fondu(nrm(y * env_exp(t, 0.0004, tau)), 0.0002, 0.05)


def clic_net(r, f=3000, q=12, g=1.0):
    imp = np.pad(r.standard_normal(40) * np.hanning(40), (0, int(0.02 * SR)))
    return reso(imp, f, q) * 3 * g


def vague_air(d, f_lo, f_hi, pic, graine, largeur=0.6):
    """Souffle large dont l'intensité passe par un pic à `pic` s (un « fwoush »)."""
    n = int(round(d * SR))
    t = tt(d)
    env = np.exp(-0.5 * ((t - pic) / largeur) ** 2)
    return bruit(rng(graine), n, f_lo, f_hi) * env


# =====================================================================================================
# 3. Le fleuve, le vent, le tunnel, la corde
# =====================================================================================================
def s_fleuve_gronde(d=10.0, graine=910, loin=False, xf=0.7):
    D = d + xf
    n = int(round(D * SR))
    fc = 230.0 if loin else 420.0
    raf = 0.65 + 0.35 * lent(D, 0.4, graine)
    out = []
    for c in range(2):
        r = rng(graine + c)
        base = nrm(bruit_forme(D, lambda tm, f: (1 / (1 + (f / fc) ** 2)) * (f > 30) * (1 + 1.4 * (f < 140)), graine + 10 + c))
        mid = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 1100.0) / 0.8) ** 2), graine + 20 + c)) * 0.45 * (0.4 + 0.6 * lent(D, 1.2, graine + 30 + c))
        gl = np.zeros(n)
        for _ in range(int(D * (2 if loin else 5))):
            poser(gl, gloup(r, r.uniform(180, 520), 0.09), r.uniform(0, D - 0.1), r.uniform(0.05, 0.2))
        out.append(base[:n] * raf + mid[:n] * raf ** 1.5 + 0.25 * lp(gl, 1200))
    y = st(*out)
    if loin:
        y = lp(y, 1500)
    return boucler(y, xf)


def cigales(D, graine):
    r = rng(graine)
    n = int(round(D * SR))
    t = tt(D)
    x = bp(r.standard_normal(n), 3600, 6800)
    am = lp((np.sign(np.sin(2 * np.pi * (70 + 8 * lent(D, 1, graine)) * t)) > 0).astype(float), 500)
    return nrm(x * am) * lent(D, 0.7, graine + 1) ** 2


def s_vent_chaud_canyon(d=10.0, xf=0.7):
    D = d + xf
    v = P.vent(D, 920, souffle_fc=420, sifflets=((420, 560, 0.3), (760, 980, 0.15)), sable=0.5, rafales=0.3)
    c1, c2 = cigales(D, 931), cigales(D, 932)
    y = v / (np.abs(v).max() + 1e-9) + 0.22 * st(c1, c2)
    return boucler(y, xf)


def s_cigales_chaleur(d=8.0, xf=0.7):
    D = d + xf
    y = st(cigales(D, 941), cigales(D, 942))
    return boucler(y, xf)


def s_ambiance_couchant(d=10.0, xf=0.7):
    """Le canyon au couchant : vent doux, fleuve lointain, très peu d'aigus."""
    D = d + xf
    v = P.vent(D, 950, souffle_fc=330, sifflets=((300, 420, 0.2),), sable=0.12, rafales=0.25)
    v = v / (np.abs(v).max() + 1e-9)
    f = s_fleuve_gronde(d, 951, loin=True, xf=xf)
    f = np.pad(f, ((0, len(v) - len(f)), (0, 0)))[: len(v)]
    return boucler(0.8 * v + 0.55 * f / (np.abs(f).max() + 1e-9), xf) if len(f) == len(v) else boucler(v, xf)


def s_tunnel_engouffre(d=6.0):
    """L'eau s'engouffre dans un tunnel géant : roulement creux qui monte, résonances du tube (95/190/380 Hz), écho de roche."""
    I = irs()
    n = int(round(d * SR))
    t = tt(d)
    r = rng(960)
    swell = np.clip(t / 2.6, 0, 1) ** 1.4 * np.clip((d - t) / 1.2, 0, 1) ** 1.2
    out = []
    for c in range(2):
        rc = rng(961 + c)
        x = nrm(bruit_forme(d, lambda tm, f: (1 / (1 + (f / 520.0) ** 2)) * (f > 35) * (1 + 1.2 * (f < 160)), 962 + c))[:n]
        src = rc.standard_normal(n)
        tube = nrm(reso(src, 95, 22)) * 0.7 + nrm(reso(src, 190, 24)) * 0.5 + nrm(reso(src, 380, 20)) * 0.3
        gur = np.zeros(n)
        for _ in range(int(d * 6)):
            poser(gur, gloup(rc, rc.uniform(110, 300), 0.18), rc.uniform(0, d - 0.2) , rc.uniform(0.1, 0.35) * (0.3 + swell[int(rc.uniform(0, n - 1))]))
        out.append((x * (0.5 + 0.5 * swell) + tube * 0.55 * swell + 0.3 * lp(gur, 900)) * (0.25 + 0.75 * swell))
    y = st(*out)
    return fondu(reverb(y, I["loin"], 0.28)[:n], 0.02, 0.9)


def s_corde_balance(d=4.8):
    """Un ouvrier suspendu qui se balance au bout de sa corde : trois va-et-vient (période 1,6 s), souffle d'air au bas de la course,
    grincement de corde à chaque extrémité. Boucle sans couture."""
    n = int(round(d * SR))
    r = rng(970)
    L, R = np.zeros(n + 3 * SR), np.zeros(n + 3 * SR)
    per = 1.6
    for k in range(int(round(d / per)) + 1):
        t0 = k * per
        sw = vague_air(1.5, 350, 1800, 0.75, 971 + k, 0.28) * 0.5
        pan = -0.5 if k % 2 == 0 else 0.5
        pan_poser(L, R, sw, t0 - 0.75 + per / 2 + 0.0, 0.7, pan)
        cr = corde(r, 0.55, 520 + 70 * (k % 2), 760 + 90 * (k % 2), 14, 40) * 0.8
        pan_poser(L, R, cr, t0 - 0.05, 0.9, 0.15 * (1 if k % 2 else -1))
        pan_poser(L, R, clic_net(r, 1900, 6, 0.4), t0 + 0.4, 0.3, 0.0)
    L = np.pad(L, (SR, 0))[: n + 3 * SR]
    R = np.pad(R, (SR, 0))[: n + 3 * SR]
    y = st(enrouler(L, n), enrouler(R, n))
    return y


# =====================================================================================================
# 4. Marteau-piqueur, mèche, dynamite, rochers, benne
# =====================================================================================================
def coup_piqueur(r):
    d = 0.06
    t = tt(d)
    chk = bruit(r, len(t), 500, 4500) * env_exp(t, 0.0004, 0.006)
    thump = np.sin(2 * np.pi * 150 * t) * env_exp(t, 0.0006, 0.012)
    ring = np.sin(2 * np.pi * (2300 + 200 * r.random()) * t) * env_exp(t, 0.0004, 0.01)
    return nrm(0.8 * chk + 0.9 * thump + 0.25 * ring)


def piqueur(D, cadence, debut, fin, graine):
    """Marteau-piqueur : rafale de coups pneumatiques (≈ `cadence` Hz), souffle d'air, corps qui vibre, entre `debut` et `fin` (s)."""
    r = rng(graine)
    n = int(round(D * SR))
    t = tt(D)
    L, R = np.zeros(n + SR // 4), np.zeros(n + SR // 4)
    mod = np.zeros(n)
    k = debut
    while k < fin:
        fe = np.clip(min((k - debut) / 0.22, (fin - k) / 0.3), 0.15, 1.0)
        g = r.uniform(0.75, 1.0) * fe
        pan_poser(L, R, coup_piqueur(r), k, g, r.uniform(-0.1, 0.1))
        k += (1.0 / cadence) * (1 + 0.07 * r.standard_normal()) * (1 + 0.8 * (1 - fe))
    coups = st(L[:n], R[:n])
    on = np.clip(np.minimum((t - debut) / 0.12, (fin - t) / 0.35), 0, 1)
    souffle = bruit(r, n, 2500, 9000) * on * 0.18
    corps = nrm(reso(r.standard_normal(n), 95, 6)) * on * 0.25 * (0.8 + 0.2 * np.sin(2 * np.pi * cadence * t))
    return coups + mono_st(souffle + corps)


def s_marteau_piqueur_rafale(d=3.4):
    return piqueur(d, 27, 0.1, d - 0.35, 981)


def s_marteau_piqueur_boucle(d=3.0, xf=0.5):
    D = d + xf
    y = piqueur(D, 27, -1.0, D + 1.0, 982)
    return boucler(y, xf)


def s_meche_gresille(d=3.2):
    """Mèche de dynamite qui brûle : sifflement de gerbe d'étincelles (4-9 kHz), crépitements serrés, « psst » de crachotement."""
    r = rng(985)
    n = int(round(d * SR))
    t = tt(d)
    base = bruit(r, n, 3800, 9500) * (0.55 + 0.45 * lent(d, 9, 986))
    cr = np.zeros(n + 2000)
    for _ in range(int(d * 140)):
        poser(cr, clic_net(r, r.uniform(2500, 7500), 8, r.uniform(0.2, 1.0)), r.uniform(0, d - 0.03))
    spit = bruit(r, n, 1500, 5000) * grain(r, n, 0.992, 220) * 3
    env = np.clip(t / 0.06, 0, 1) * np.clip((d - 0.1 - t) / 0.12, 0, 1) * (1 - 0.15 * t / d)
    y = (0.7 * base + 0.6 * nrm(cr[:n]) + 0.4 * nrm(spit)) * env
    return mono_st(nrm(y))


def s_dynamite_detonation(d=6.0):
    """Détonation SOURDE de dynamite dans la falaise : coup grave étouffé à 0,0 s (pas de claquement aigu), onde de choc,
    puis cascade de rochers qui dégringolent et rebondissent (0,4-4,2 s), poussière qui retombe."""
    I = irs()
    r = rng(990)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    boom = np.sin(2 * np.pi * np.cumsum(24 + 80 * np.exp(-t / 0.09)) / SR) * env_exp(t, 0.004, 0.55)
    boom = np.tanh(2.0 * boom) / np.tanh(2.0)
    sourd = lp(r.standard_normal(n), 1700, 3) * env_exp(t, 0.001, 0.08) + 0.6 * bruit(r, n, 120, 700) * env_exp(t, 0.002, 0.28)
    onde = nrm(lp(r.standard_normal(n), 160, 3)) * env_exp(t, 0.02, 1.3)
    base = nrm(0.9 * boom + 0.7 * nrm(sourd) + 0.5 * onde)
    pan_poser(L, R, base, 0.0, 1.0, 0.0)
    tk, k = 0.35, 0
    while tk < 4.3:
        taille = float(np.clip(r.lognormal(0.0, 0.7) * (1.4 - tk / 4.3), 0.15, 3.0))
        pan_poser(L, R, choc(r, taille, 0.8), tk, 0.45 * min(1.0, 0.35 + taille * 0.4) * (1.1 - tk / 5.5), r.uniform(-0.8, 0.8))
        tk += r.exponential(0.07 + 0.22 * (tk / 4.3) ** 1.5) + 0.02
        k += 1
    poussiere = nrm(bruit_forme(d, lambda tm, f: (1 / (1 + (f / 2600.0) ** 2)) * (f > 200) * np.exp(-tm / 1.6) * np.clip(tm / 0.15, 0, 1), 991))[:n] * 0.28
    y = st(L, R) + mono_st(poussiere)
    return fondu(reverb(y, I["fosse"], 0.2)[:n], 0.0005, 0.6)


def s_rochers_roulent(d=4.2):
    """Un gros rocher qui dévale la pente : grondement de gravier en rotation (3,5 tours/s qui ralentissent), rebonds de plus en plus
    rapprochés (0,25 / 0,72 / 1,13 / 1,48 / 1,78 / 2,02 s...), cailloux qui suivent."""
    I = irs()
    r = rng(995)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    rot = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(3.5 * (1 - 0.45 * t / d)) / SR)
    env = np.clip(t / 0.3, 0, 1) * np.clip((d - 0.2 - t) / 1.6, 0, 1) ** 1.2
    roule = bruit(r, n, 90, 1100) * grain(r, n, 0.82, 700) * (0.5 + 0.5 * rot) * env
    pan_poser(L, R, nrm(roule), 0.0, 0.8, 0.0)
    tb, gap, i = 0.25, 0.47, 0
    while tb < d - 0.6 and gap > 0.045:
        pan_poser(L, R, choc(r, max(0.5, 1.8 - 0.15 * i), 0.5), tb, 0.9 - 0.04 * i, -0.2 + 0.1 * i)
        tb += gap
        gap *= 0.82
        i += 1
    for _ in range(26):
        pan_poser(L, R, choc(r, 0.12, 0.2, 0.25), r.uniform(0.3, d - 0.3), r.uniform(0.1, 0.3), r.uniform(-0.9, 0.9))
    return fondu(reverb(st(L, R), I["fosse"], 0.15)[:n], 0.01, 0.4)


def s_cable_benne(d=6.0):
    """Le câble qui porte la benne : grincement grave tenu de la poulie, brins qui claquent, plainte métallique. Boucle sans couture."""
    r = rng(1000)
    n = int(round(d * SR))
    L, R = np.zeros(n + 3 * SR), np.zeros(n + 3 * SR)
    for k in range(3):
        cr = corde(r, 2.6, 330 + 40 * k, 470 + 60 * k, 9, 22)
        pan_poser(L, R, cr, k * d / 3 - 0.2, 0.8, -0.2 + 0.2 * k)
    poulie = nrm(balayage_reso(r.standard_normal(n), 640 + 180 * (lent(d, 0.35, 1001) - 0.5), 30)) * (0.5 + 0.5 * lent(d, 0.5, 1002))
    for _ in range(int(d * 3)):
        pan_poser(L, R, clic_net(r, r.uniform(1400, 3200), 7, 0.5), r.uniform(0, d), r.uniform(0.2, 0.5), r.uniform(-0.6, 0.6))
    y = st(enrouler(np.pad(L, (SR, 0))[: n + 3 * SR], n), enrouler(np.pad(R, (SR, 0))[: n + 3 * SR], n))
    return y * 0.9 + mono_st(0.35 * poulie)


def s_benne_verse(d=4.0):
    """La benne verse son béton : verrou qui claque (0,0 s), jet épais et granuleux (0,25-2,9 s), paquet qui s'affale (2,9 s), gouttes."""
    I = irs()
    r = rng(1010)
    n = int(round(d * SR))
    t = tt(d)
    verrou = modes_amortis(r, tt(0.5), [(900, 1.0, 0.1), (1700, 0.7, 0.07), (3100, 0.35, 0.04), (260, 0.9, 0.05)], flou=0.3)
    x = np.zeros(n)
    poser(x, nrm(verrou), 0.0, 0.8)
    poser(x, choc(r, 2.5, 0.2), 0.0, 0.5)
    jet = np.clip((t - 0.25) / 0.5, 0, 1) * np.clip((2.9 - t) / 0.45, 0, 1) ** 0.8 * (0.7 + 0.3 * lent(d, 5, 1011))
    gras = nrm(lp(r.standard_normal(n), 420, 3)) * jet
    gravier = bruit(r, n, 900, 4200) * grain(r, n, 0.85, 900) * jet * 0.7
    gloups = np.zeros(n)
    for _ in range(40):
        tg = r.uniform(0.4, 2.8)
        poser(gloups, gloup(r, r.uniform(90, 220), 0.2), tg, r.uniform(0.1, 0.4))
    x += 0.9 * gras + 0.5 * nrm(gravier) + 0.4 * lp(gloups, 800)
    poser(x, choc(r, 3.0, 0.9, 0.9), 2.9, 0.9)
    for k in range(5):
        poser(x, gloup(r, 300 + 40 * k, 0.1, 0.4), 3.05 + 0.22 * k + 0.05 * r.random(), 0.3 * (1 - 0.15 * k))
    return fondu(reverb(mono_st(nrm(x)), I["fosse"], 0.12)[:n], 0.001, 0.5)


# =====================================================================================================
# 5. Le béton : il chauffe, il se fissure, il s'éboule ; la pompe
# =====================================================================================================
def s_beton_chaud_gresille(d=6.0):
    """Béton frais qui chauffe en durcissant : friture douce (2,5-9 kHz), crépitements épars, ronflement de chaleur très grave,
    petits « tink » de dilatation. Boucle sans couture."""
    r = rng(1020)
    n = int(round(d * SR))
    L, R = np.zeros(n + SR), np.zeros(n + SR)
    for c, (buf) in enumerate((L, R)):
        buf[:n] += 0.8 * bruit(rng(1021 + c), n, 2500, 9000) * (0.5 + 0.5 * lent(d, 4, 1023 + c))
        for _ in range(int(d * 38)):
            poser(buf, clic_net(r, r.uniform(1800, 6500), 8, r.uniform(0.15, 0.9)), r.uniform(0, d))
        for _ in range(int(d * 0.9)):
            poser(buf, tink(r.uniform(1400, 2600), 0.08, 0.5, ((1.0, 1.0), (2.3, 0.25)), r), r.uniform(0, d), 0.25)
    ronfle = nrm(lp(r.standard_normal(n), 110, 3)) * (0.5 + 0.5 * lent(d, 0.5, 1025))
    y = st(enrouler(L, n), enrouler(R, n))
    return y / (np.abs(y).max() + 1e-9) * 0.8 + mono_st(0.4 * ronfle)


def s_thermometre_monte(d=2.7):
    """Le thermomètre monte dans le rouge : glissando de 380 à 2100 Hz de plus en plus tendu, bulles de mercure qui crépitent, « ting » à 2,55 s."""
    r = rng(1030)
    n = int(round(d * SR))
    t = tt(d)
    p = np.clip(t / 2.5, 0, 1)
    f = 380 * (2100 / 380) ** (p ** 1.4) * (1 + 0.006 * np.sin(2 * np.pi * (4 + 14 * p) * t))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.25 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    y *= np.clip(t / 0.05, 0, 1) * np.where(t < 2.5, 0.55 + 0.45 * p, np.exp(-(t - 2.5) / 0.03)) * 0.5
    x = y
    for _ in range(int(2.5 * 22 * 1)):
        tb = r.uniform(0, 2.4)
        fb = 700 + 1800 * (tb / 2.5) + 300 * r.random()
        poser(x, tink(fb, 0.012, 0.06, ((1.0, 1.0),), r), tb, 0.1 + 0.15 * (tb / 2.5))
    poser(x, tink(2637, 0.45, 1.2, ((1.0, 1.0), (2.76, 0.3), (5.4, 0.1)), r), 2.55, 0.7)
    return mono_st(nrm(x))


def s_monolithe_chauffe(d=5.0):
    """Le monolithe rougeoie : bourdonnement grave qui enfle (55/58 Hz désaccordés, 110 Hz), friture de chaleur, craquements de plus en plus
    nombreux, cloc sourd final à 4,6 s."""
    I = irs()
    r = rng(1040)
    n = int(round(d * SR))
    t = tt(d)
    p = t / d
    bourd = (np.sin(2 * np.pi * np.cumsum(55 + 12 * p ** 2) / SR) + np.sin(2 * np.pi * np.cumsum(58.7 + 12 * p ** 2) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(110 + 24 * p ** 2) / SR)) * (0.25 + 0.75 * p ** 1.6)
    fri = bruit(r, n, 2500, 9000) * (0.15 + 0.85 * p ** 2) * 0.5
    cr = np.zeros(n + 4000)
    for _ in range(int(60 * d * 0.5)):
        tc = d * r.random() ** 0.6
        poser(cr, clic_net(r, r.uniform(600, 3500), 8, r.uniform(0.2, 1.0)), tc, 0.4 + 0.6 * tc / d)
    x = nrm(bourd) * 0.7 + fri + 0.7 * nrm(cr[:n])
    poser(x, choc(r, 3.0, 1.0), 4.6, 0.6)
    return fondu(reverb(mono_st(nrm(x)), I["salle"], 0.1)[:n], 0.05, 0.3)


def craque_beton(r, taille=1.0, d=1.3, suites=4):
    """Un craquement de béton : claquement sec (0,0 s), toc creux du corps, résonance de dalle, puis petits craquements qui filent le long de la fissure."""
    t = tt(d)
    n = len(t)
    x = np.zeros(n)
    snap = hp(r.standard_normal(1200), 1500) * np.hanning(1200)
    poser(x, nrm(snap) * 1.2, 0.0)
    poser(x, nrm(modes_amortis(r, tt(0.5), [(420 / taille ** 0.3, 1.0, 0.12), (980 / taille ** 0.3, 0.7, 0.08), (2300, 0.4, 0.04)], flou=0.5)), 0.001, 0.9)
    poser(x, choc(r, 1.5 * taille, 0.6, 0.5), 0.0, 0.5)
    for k in range(suites):
        tk = 0.05 + 0.5 * (k + r.random()) / suites
        poser(x, nrm(hp(r.standard_normal(500), 1200 + 600 * k) * np.hanning(500)), tk, 0.45 / (1 + 0.5 * k))
        poser(x, nrm(reso(clic_net(r, 900, 6), 700 + 300 * r.random(), 8)), tk, 0.25)
    poser(x, bruit(r, int(0.5 * SR), 3000, 8000) * np.exp(-tt(0.5) / 0.12), 0.05, 0.1)
    return x


def s_fissure_craque(graine, taille):
    I = irs()
    r = rng(graine)
    x = craque_beton(r, taille)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.1)[: len(x)], 0.0003, 0.2)


def s_fissures_courent(d=3.2):
    """Les fissures courent sur la façade : craquements de plus en plus rapprochés et de plus en plus aigus (0-1,8 s), puis trois morceaux
    qui se détachent et tombent (1,95 / 2,2 / 2,65 s)."""
    I = irs()
    r = rng(1060)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    tk, k = 0.0, 0
    while tk < 1.8:
        p = tk / 1.8
        snap = nrm(hp(r.standard_normal(700), 900 + 2400 * p) * np.hanning(700))
        snd = np.zeros(1000)
        snd[:700] = snap
        pan_poser(L, R, snd + 0.5 * nrm(reso(clic_net(r), 500 + 1500 * p, 8)), tk, 0.7, -0.8 + 1.6 * p)
        tk += 0.22 * (1 - 0.8 * p) + 0.03 + 0.03 * r.random()
        k += 1
    for tc, tail in ((1.95, 1.0), (2.2, 1.4), (2.65, 2.2)):
        pan_poser(L, R, choc(r, tail * 1.4, 0.7), tc, 0.9, r.uniform(-0.5, 0.5))
        pan_poser(L, R, bruit(r, int(0.6 * SR), 1500, 5500) * np.exp(-tt(0.6) / 0.15), tc, 0.12, 0.0)
    return fondu(reverb(st(L, R), I["salle"], 0.12)[:n], 0.0005, 0.4)


def s_eboulement_facade(d=4.4):
    """Un pan de béton s'effondre : craquement initial (0,0 s), grondement qui s'amplifie, blocs qui s'écrasent (0,4-3,2 s), poussière."""
    I = irs()
    r = rng(1070)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    cr = craque_beton(r, 1.6, 1.0)
    pan_poser(L, R, nrm(cr), 0.0, 0.8, 0.0)
    gron = nrm(lp(r.standard_normal(n), 220, 3)) * np.clip(t / 0.8, 0, 1) ** 1.2 * np.clip((d - 0.4 - t) / 1.6, 0, 1) ** 1.2
    pan_poser(L, R, gron, 0.0, 0.9, 0.0)
    tk = 0.4
    while tk < 3.3:
        pan_poser(L, R, choc(r, float(r.uniform(0.6, 3.0)), 0.8), tk, float(r.uniform(0.4, 0.9)), float(r.uniform(-0.8, 0.8)))
        tk += r.exponential(0.16) + 0.04
    pous = nrm(bruit_forme(d, lambda tm, f: (1 / (1 + (f / 2400.0) ** 2)) * (f > 200) * np.exp(-tm / 1.7) * np.clip(tm / 0.2, 0, 1), 1071))[:n] * 0.3
    return fondu(reverb(st(L, R) + mono_st(pous), I["salle"], 0.18)[:n], 0.0005, 0.6)


# =====================================================================================================
# 6. LE LEITMOTIV : le « clac » du bloc qui se met en place
# =====================================================================================================
def clac(r, e=1.0):
    """Un bloc de béton qui se cale sur ses voisins (0,35 s, impact à 0,0 s) : « tak » dur et sec de matière dense (1,2-4 kHz),
    corps de pierre (700 et 1600 Hz) qui répond, « tonk » sourd de la masse qui s'assoit."""
    d = 0.35
    x = np.zeros(int(d * SR))
    tak = nrm(modes_amortis(r, tt(0.08), [(2200 * e, 1.0, 0.004), (3600 * e, 0.6, 0.003), (5200 * e, 0.3, 0.002)], flou=0.8))
    corps = nrm(modes_amortis(r, tt(0.22), [(760 * e, 1.0, 0.04), (1620 * e, 0.6, 0.025), (2500 * e, 0.3, 0.015)], flou=0.4))
    masse = nrm(modes_amortis(r, tt(0.2), [(150 * e, 1.0, 0.07), (310 * e, 0.6, 0.04)], glisse=0.1, flou=0.3))
    poser(x, tak, 0.0, 0.6)
    poser(x, corps, 0.0, 0.8)
    poser(x, masse, 0.004, 0.55)
    return fondu(x, 0.0001, 0.05)


def s_blocs_clac(graine, e):
    return mono_st(nrm(clac(rng(graine), e)))


def s_blocs_clac_rafale(d=2.3):
    """Les blocs se mettent en place en cascade : 14 « clac » de gauche à droite (0,0-1,1 s) de plus en plus rapprochés, gros « tonk » de
    clôture à 1,25 s, poussière (2,3 s)."""
    I = irs()
    r = rng(1100)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    tk = 0.0
    for k in range(14):
        pan_poser(L, R, clac(r, 0.9 + 0.3 * r.random()), tk, 0.5 + 0.4 * k / 14, -0.85 + 1.7 * k / 13)
        tk += 0.12 - 0.05 * k / 13 + 0.01 * r.random()
    pan_poser(L, R, choc(r, 3.0, 0.9, 0.8), 1.25, 0.9, 0.0)
    pan_poser(L, R, clac(r, 0.8), 1.25, 0.7, 0.0)
    pan_poser(L, R, nrm(bruit(r, int(1.0 * SR), 800, 4000)) * np.exp(-tt(1.0) / 0.4), 1.3, 0.18, 0.0)
    return fondu(reverb(st(L, R), I["air"], 0.1)[:n], 0.0003, 0.4)


def s_colonnes_montent(d=4.0):
    """Accéléré de S14 : les colonnes montent, des dizaines de « clac » de plus en plus aigus et serrés (0-3,3 s), grondement qui enfle,
    scintillement final (3,4 s)."""
    I = irs()
    r = rng(1110)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    tk, k = 0.0, 0
    while tk < 3.3:
        p = tk / 3.3
        pan_poser(L, R, clac(r, 0.85 + 0.5 * p), tk, 0.5 + 0.3 * p, float(r.uniform(-0.8, 0.8)))
        tk += 0.17 * (1 - 0.85 * p) + 0.012
        k += 1
    gron = nrm(lp(r.standard_normal(n), 200, 3)) * np.clip(t / 3.2, 0, 1) ** 1.3 * np.clip((d - t) / 0.5, 0, 1)
    pan_poser(L, R, gron, 0.0, 0.5, 0.0)
    for j in range(6):
        pan_poser(L, R, tink(2093 * 2 ** (j / 4), 0.5, 1.2, ((1.0, 1.0), (2.76, 0.3)), r), 3.35 + 0.07 * j, 0.25, -0.5 + 0.2 * j)
    return fondu(reverb(st(L, R), I["air"], 0.12)[:n], 0.001, 0.5)


# =====================================================================================================
# 7. L'eau glacée, la vapeur, la glace, la pompe
# =====================================================================================================
def s_eau_glacee_tuyau(d=6.0):
    """L'eau glacée circule dans un tuyau : écoulement lisse et grave, gargouillis, résonances métalliques du tube (520/1180/2300 Hz) et
    tintements de givre. Boucle sans couture."""
    r = rng(1120)
    n = int(round(d * SR))
    L, R = np.zeros(n + 2 * SR), np.zeros(n + 2 * SR)
    flux = [nrm(bruit_forme(d, lambda tm, f: (1 / (1 + (f / 900.0) ** 2)) * (f > 80), 1121 + c))[:n] for c in range(2)]
    src = r.standard_normal(n)
    tube = (nrm(reso(src, 520, 40)) + 0.7 * nrm(reso(src, 1180, 40)) + 0.4 * nrm(reso(src, 2300, 30))) * (0.3 + 0.7 * lent(d, 0.9, 1123)) * 0.35
    for c, buf in enumerate((L, R)):
        buf[:n] += flux[c] * (0.6 + 0.3 * lent(d, 1.5, 1124 + c)) + tube
        for _ in range(int(d * 5)):
            poser(buf, gloup(r, r.uniform(280, 700), 0.07, 0.4), r.uniform(0, d), 0.25)
        for _ in range(int(d * 1.2)):
            poser(buf, tink(r.uniform(3200, 5200), 0.15, 0.5, ((1.0, 1.0), (2.3, 0.2)), r), r.uniform(0, d), 0.15)
    return st(enrouler(L, n), enrouler(R, n))


def s_tuyaux_allument(d=3.0):
    """Le réseau de tuyaux bleus s'allume : 14 « tings » de tuyau qui montent par la gamme pentatonique en accélérant (0,0-2,2 s),
    souffle d'eau qui enfle dessous, accord glacé final à 2,3 s."""
    I = irs()
    r = rng(1130)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    penta = [0, 2, 4, 7, 9]
    tk = 0.0
    for k in range(14):
        m = 72 + penta[k % 5] + 12 * (k // 5)
        pan_poser(L, R, tink(n2f(m), 0.18, 0.8, ((1.0, 1.0), (2.0, 0.3), (3.0, 0.12), (4.1, 0.05)), r), tk, 0.35 + 0.02 * k, -0.7 + 1.4 * (k % 7) / 6)
        tk += 0.24 - 0.14 * k / 13
    pan_poser(L, R, vague_air(d, 600, 5000, 2.0, 1131, 0.8) * 0.5, 0.0, 0.5, 0.0)
    for j, m in enumerate((84, 88, 91, 96)):
        pan_poser(L, R, tink(n2f(m), 0.7, 1.8, ((1.0, 1.0), (2.76, 0.2)), r), 2.3 + 0.01 * j, 0.22, -0.4 + 0.27 * j)
    return fondu(reverb(st(L, R), I["air"], 0.15)[:n], 0.001, 0.6)


def s_tuyau_clong(graine, e):
    """Coup sur un tuyau d'acier plein d'eau : « clong » (0,0 s), résonance creuse qui tient 1 s, ressac d'eau dedans."""
    r = rng(graine)
    d = 1.5
    n = int(d * SR)
    x = nrm(modes_amortis(r, tt(d), [(340 * e, 1.0, 0.45), (710 * e, 0.7, 0.3), (1180 * e, 0.5, 0.22), (2250 * e, 0.3, 0.12)], glisse=0.01, flou=0.25))
    x += 0.4 * nrm(bruit(r, n, 150, 700)) * lent(d, 5, graine + 1) * np.exp(-tt(d) / 0.5)
    y = np.array(x)
    return mono_st(fondu(nrm(y), 0.0003, 0.2))


def s_vapeur_froide(d=3.6):
    """Vapeur froide de l'usine à glace : souffle clair (2,5-10 kHz) qui monte en 0,25 s et retombe doucement, grondement de détente, tintements de givre."""
    r = rng(1140)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.25, 0, 1) ** 1.3 * np.exp(-np.maximum(t - 0.5, 0) / 1.3)
    out = []
    for c in range(2):
        rc = rng(1141 + c)
        x = bruit(rc, n, 2500, 10500) * (0.7 + 0.3 * lent(d, 7, 1143 + c)) * env
        gr = nrm(lp(rc.standard_normal(n), 380, 3)) * env * 0.4
        out.append(x + gr)
    y = st(*out)
    for _ in range(9):
        buf = np.zeros(n)
        poser(buf, tink(float(r.uniform(3500, 6500)), 0.1, 0.35, ((1.0, 1.0), (2.3, 0.2)), r), float(r.uniform(0.6, d - 0.5)), 0.18)
        y += mono_st(buf, float(r.uniform(-0.8, 0.8)))
    return fondu(y, 0.01, 0.8)


def s_pain_glace_glisse(d=1.9):
    """Un pain de glace glisse sur le sol de l'usine : raclement sourd et humide (0,0-1,25 s), couinement de glace, « tonk » d'arrêt à 1,35 s,
    petit craquement de glace."""
    I = irs()
    r = rng(1150)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.08, 0, 1) * np.clip((1.3 - t) / 0.3, 0, 1) * (1 - 0.35 * t / 1.3)
    rac = raclement(r, n, env, bande=(150, 2600), seuil=0.78, f_grain=300, grave=0.5, crisse=0.15)
    cou = balayage_reso(r.standard_normal(n), 1700 + 400 * lent(d, 3, 1151), 40) * env * grain(r, n, 0.9, 300)
    x = nrm(rac) * 0.9 + 0.35 * nrm(cou)
    poser(x, choc(r, 2.2, 0.7), 1.35, 0.8)
    poser(x, nrm(hp(r.standard_normal(800), 3000) * np.hanning(800)), 1.38, 0.3)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.1)[:n], 0.01, 0.2)


def s_pompe_manivelle(d=3.2):
    """Pompe à manivelle : deux tours (période 1,6 s), cliquet qui égrène 7 crans, couinement de l'axe, « pshh » d'aspiration et gros « poum » du piston
    qui pousse le coulis. Boucle sans couture."""
    r = rng(1160)
    n = int(round(d * SR))
    L, R = np.zeros(n + 2 * SR), np.zeros(n + 2 * SR)
    per = 1.6
    for k in range(int(round(d / per))):
        t0 = k * per
        for j in range(7):
            pan_poser(L, R, C.cliquet(r, 0.8 + 0.02 * j, 0.4), t0 + 0.05 + 0.055 * j, 0.25 + 0.03 * j, -0.3)
        pan_poser(L, R, corde(r, 0.5, 900, 1300, 20, 52) * 0.7, t0 + 0.0, 0.5, 0.2)
        pan_poser(L, R, vague_air(0.5, 600, 3500, 0.2, 1161 + k, 0.1) * 0.5, t0 + 0.55, 0.5, 0.0)
        pan_poser(L, R, choc(r, 3.0, 0.9, 0.6), t0 + 0.8, 0.9, 0.0)
        pan_poser(L, R, gloup(r, 120, 0.3, 1.0), t0 + 0.84, 0.6, 0.1)
        pan_poser(L, R, gloup(r, 150, 0.25, 0.5), t0 + 1.1, 0.4, -0.1)
    return st(enrouler(L, n), enrouler(R, n))


def s_pompe_coulis_remplit(d=4.2):
    """La pompe pousse le coulis dans un tuyau qui se remplit : « gloup » épais à 3,5 par seconde, de plus en plus aigus et forts (0-3,5 s), souffle de
    pression, gros « bloup » final à 3,75 s quand le tuyau est plein."""
    I = irs()
    r = rng(1170)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    tk, k = 0.05, 0
    while tk < 3.5:
        p = tk / 3.5
        pan_poser(L, R, gloup(r, 85 + 140 * p, 0.2, 1.0), tk, 0.45 + 0.45 * p, -0.3 + 0.6 * (k % 2))
        pan_poser(L, R, choc(r, 3.0, 1.0, 0.3), tk - 0.01, 0.2, 0.0)
        tk += 0.285 - 0.07 * p
        k += 1
    souf = nrm(bruit_forme(d, lambda tm, f: (1 / (1 + (f / 600.0) ** 2)) * (f > 60), 1171))[:n] * np.clip(t / 3.5, 0, 1) * np.clip((d - t) / 0.4, 0, 1)
    pan_poser(L, R, souf, 0.0, 0.3, 0.0)
    pan_poser(L, R, gloup(r, 260, 0.35, 1.0), 3.75, 0.9, 0.0)
    pan_poser(L, R, tink(1760, 0.3, 0.8, ((1.0, 1.0), (2.76, 0.2)), r), 3.78, 0.15, 0.0)
    return fondu(reverb(st(L, R), I["air"], 0.1)[:n], 0.005, 0.3)


def s_usine_ronron(d=8.0):
    """L'usine à glace en plein désert : bourdonnement de compresseurs (50 Hz et harmoniques), halètement lent à 2,5 Hz, ventilateurs et courant d'air froid. Boucle."""
    r = rng(1180)
    n = int(round(d * SR))
    t = tt(d)
    out = []
    for c in range(2):
        rc = rng(1181 + c)
        hum = sum(a * np.sin(2 * np.pi * 50 * k * t + rc.random() * 6) for k, a in ((1, 0.6), (2, 0.9), (3, 0.45), (4, 0.3), (6, 0.12)))
        hum *= 0.85 + 0.15 * np.sin(2 * np.pi * 2.5 * t)
        vent = nrm(bruit_forme(d, lambda tm, f: np.exp(-(np.log(f / 1400.0) / 1.0) ** 2), 1183 + c))[:n] * (0.6 + 0.4 * lent(d, 0.6, 1185 + c))
        pale = nrm(reso(rc.standard_normal(n), 780, 25)) * 0.3 * (0.4 + 0.6 * lent(d, 0.4, 1187 + c))
        out.append(0.55 * hum / 2.2 + 0.5 * vent + pale)
    y = st(*out)
    return y


def s_reflet_glace(d=2.4):
    """Le reflet glacé qui court sur la façade (S01, « refroidir ») : souffle scintillant qui file de gauche à droite, petits tintements de givre qui montent."""
    I = irs()
    r = rng(1190)
    n = int(round(d * SR))
    t = tt(d)
    air = nrm(bruit(r, n, 3000, 12000)) * np.exp(-0.5 * ((t - 1.0) / 0.45) ** 2)
    pan = np.clip((t - 0.2) / 1.6, 0, 1) * 2 - 1
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    y = np.stack([air * gl, air * gr], 1) * 0.5
    L, R = y[:, 0].copy(), y[:, 1].copy()
    for j, m in enumerate((84, 88, 91, 95, 100)):
        pan_poser(L, R, tink(n2f(m), 0.6, 1.5, ((1.0, 1.0), (2.76, 0.25)), r), 0.3 + 0.28 * j, 0.25, -0.8 + 0.4 * j)
    return fondu(reverb(st(L, R), I["salle"], 0.2)[:n], 0.02, 0.8)


def s_scintillement(d=2.0, graine=1200, g=1.0):
    """Scintillement : une dizaine de tintements cristallins aigus qui montent et s'éparpillent, traînée d'écho."""
    I = irs()
    r = rng(graine)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for j in range(int(5 + 5 * d)):
        tk = (d * 0.65) * (j / (5 + 5 * d)) ** 0.8
        m = 88 + [0, 2, 4, 7, 9][j % 5] + 12 * (j // 10)
        pan_poser(L, R, tink(n2f(m + int(r.integers(0, 2)) * 12 * 0), 0.35, 1.0, ((1.0, 1.0), (2.76, 0.25), (5.4, 0.1)), r), tk, 0.18 * g, r.uniform(-0.8, 0.8))
    return fondu(reverb(st(L, R), I["salle"], 0.25)[:n], 0.001, 0.5)


# =====================================================================================================
# 8. La légende, Mondo, ambiances de plans
# =====================================================================================================
def cloche_grave(f, d, tau, r, mineur=True):
    """Grosse cloche : partiels inharmoniques avec la tierce mineure (2,4 × f) pour le côté mystérieux (ou majeure en `mineur=False`)."""
    t = tt(d)
    tierce = 2.4 if mineur else 2.5
    parts = [(0.5, 0.6, 1.0), (1.0, 1.0, 1.0), (2.0, 0.55, 0.8), (tierce, 0.6, 0.7), (3.0, 0.35, 0.5), (4.1, 0.25, 0.35), (5.4, 0.15, 0.2)]
    y = sum(a * np.sin(2 * np.pi * f * k * t + r.random() * 6) * env_exp(t, 0.0008, tau * tr) for k, a, tr in parts)
    y *= 1 + 0.12 * np.sin(2 * np.pi * 3.3 * t)
    return fondu(nrm(y), 0.0005, 0.5)


def s_legende_cloche(d=5.2):
    """Cloche de légende, mystérieuse : un coup grave (fa dièse 3) à 0,0 s qui chante 4 s, tierce mineure, écho de caverne, souffle d'air."""
    I = irs()
    r = rng(1210)
    n = int(round(d * SR))
    x = np.pad(cloche_grave(185.0, 4.4, 2.4, r), (0, n))[:n]
    air = bruit(r, n, 500, 3000) * np.exp(-0.5 * ((tt(d) - 1.2) / 0.9) ** 2) * 0.12
    y = reverb(mono_st(nrm(x) + air, 0.0), I["salle"], 0.38)[:n]
    return fondu(y, 0.001, 0.7)


def s_legende_accent(d=2.2):
    """Accent de légende (plus court) : cloche médium (si 3) avec scintillement frileux dessus."""
    I = irs()
    r = rng(1220)
    n = int(round(d * SR))
    x = np.pad(cloche_grave(247.0, 1.8, 0.9, r), (0, n))[:n]
    for j, m in enumerate((83, 86, 90)):
        poser(x, tink(n2f(m), 0.5, 1.2, ((1.0, 1.0), (2.76, 0.2)), r), 0.1 + 0.12 * j, 0.16)
    return fondu(reverb(mono_st(nrm(x)), I["salle"], 0.3)[:n], 0.001, 0.5)


def s_legende_revient(d=2.4):
    """La lumière normale revient (S15, « Impossible ») : carillon majeur clair et chaud (sol 4, si 4, ré 5) qui s'ouvre, souffle ascendant."""
    I = irs()
    r = rng(1230)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    pan_poser(L, R, vague_air(d, 800, 5000, 0.35, 1231, 0.25) * 0.4, 0.0, 0.5, 0.0)
    for j, m in enumerate((67, 71, 74, 79)):
        pan_poser(L, R, i_glock(n2f(m), 0.7, r), 0.18 + 0.1 * j, 0.5, -0.4 + 0.27 * j)
    pan_poser(L, R, np.pad(cloche_grave(392.0, 1.6, 0.8, r, False), (0, 0)), 0.2, 0.25, 0.0)
    return fondu(reverb(st(L, R), I["salle"], 0.25)[:n], 0.001, 0.6)


def s_legende_ambiance(d=8.0, xf=0.8):
    """Fond de légende (S15, début) : nappe sombre fa mineur (87/131/175 Hz) qui respire, murmure de vent, frissons aigus rares. Boucle."""
    r = rng(1240)
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = rng(1241 + c)
        pad = sum(np.sin(2 * np.pi * f * (1 + det) * t + rc.random() * 6) * a for f, a in ((87.3, 1.0), (130.8, 0.6), (174.6, 0.5), (207.7, 0.3)) for det in (-0.003, 0.003))
        pad *= 0.65 + 0.35 * np.sin(2 * np.pi * t / 4.0 + c)
        souffle = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 1100.0) / 0.9) ** 2), 1243 + c))[:n] * (0.2 + 0.8 * lent(D, 0.3, 1245 + c))
        out.append(0.4 * pad / 3 + 0.5 * souffle)
    y = st(*out)
    for _ in range(2):
        buf = np.zeros(n)
        poser(buf, tink(float(r.uniform(2800, 4200)), 0.5, 1.4, ((1.0, 1.0), (2.76, 0.2)), r), float(r.uniform(1, D - 2)), 0.1)
        y += mono_st(buf, float(r.uniform(-0.7, 0.7)))
    return boucler(y, xf)


def s_durcit_ticks(d=5.0):
    """Le béton qui continue de durcir (S16) : petits tic-tic minuscules et chauds qui s'égrènent, reflets doux de glockenspiel. Boucle."""
    r = rng(1250)
    n = int(round(d * SR))
    L, R = np.zeros(n + SR), np.zeros(n + SR)
    for _ in range(int(d * 9)):
        pan_poser(L, R, clic_net(r, float(r.uniform(900, 2800)), 14, float(r.uniform(0.2, 0.8))), float(r.uniform(0, d)), 0.35, float(r.uniform(-0.8, 0.8)))
    for j in range(int(d * 0.8)):
        pan_poser(L, R, tink(n2f(float(r.choice([79, 84, 86, 91]))), 0.6, 1.5, ((1.0, 1.0), (2.76, 0.15)), r), float(r.uniform(0, d)), 0.1, float(r.uniform(-0.6, 0.6)))
    return st(enrouler(L, n), enrouler(R, n))


def s_ambiance_chantier_lointain(d=12.0, xf=0.8):
    """Chantier au loin, en plein soleil : coups d'outils étouffés, chaînes qui tintent, camions sourds, vent chaud. Boucle, très bas."""
    r = rng(1260)
    D = d + xf
    n = int(round(D * SR))
    L, R = np.zeros(n + 2 * SR), np.zeros(n + 2 * SR)
    for _ in range(int(D * 1.1)):
        y = lp(choc(r, float(r.uniform(0.3, 1.0)), 1.0, 0.4), 2200)
        pan_poser(L, R, y, float(r.uniform(0, D)), float(r.uniform(0.15, 0.5)), float(r.uniform(-0.9, 0.9)))
    for _ in range(int(D * 0.5)):
        pan_poser(L, R, lp(tink(float(r.uniform(900, 2200)), 0.2, 0.8, ((1.0, 1.0), (2.4, 0.3)), r), 3500), float(r.uniform(0, D)), 0.12, float(r.uniform(-0.9, 0.9)))
    v = P.vent(D, 1261, souffle_fc=380, sifflets=((420, 560, 0.15),), sable=0.2, rafales=0.3)
    y = st(L[:n], R[:n]) + 0.5 * v / (np.abs(v).max() + 1e-9)
    return boucler(lp(y, 4500), xf)


def s_mondo_ohoh(d=1.1):
    """Mondo grimace « oh oh » : deux notes de marimba qui descendent (si bémol 4 à 0,0 s, sol 4 à 0,28 s), petit frisson de vibrato (0,7 s)."""
    r = rng(1270)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, i_marimba(n2f(70), 0.8, r), 0.0, 0.9)
    poser(x, i_marimba(n2f(67), 0.7, r), 0.28, 0.9)
    poser(x, i_marimba(n2f(66), 0.4, r), 0.62, 0.5)
    return mono_st(nrm(x))


def s_mondo_clin(d=0.8):
    """Clin d'œil complice de Mondo : deux plings malicieux qui montent (ré 6 à 0,0 s, la 6 à 0,13 s) et un petit souffle."""
    r = rng(1280)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, i_glock(n2f(86), 0.8, r), 0.0, 0.8)
    poser(x, i_glock(n2f(93), 0.8, r), 0.13, 1.0)
    poser(x, vague_air(0.4, 2000, 8000, 0.1, 1281, 0.08) * 0.3, 0.02, 0.4)
    return mono_st(nrm(x))


def s_mondo_grelotte(d=1.9):
    """Mondo grelotte de froid : claquements de dents (30 clics secs et serrés, 0,0-1,5 s), tremblement de vibraphone (mi 6 modulé à 9 Hz), souffle « brrr »."""
    r = rng(1290)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    tk = 0.05
    while tk < 1.5:
        poser(x, clic_net(r, float(r.uniform(2400, 3400)), 10, float(r.uniform(0.6, 1.0))), tk)
        poser(x, choc(r, 0.2, 0.0, 0.08), tk, 0.1)
        tk += float(r.uniform(0.035, 0.07))
    vib = np.sin(2 * np.pi * 1318.5 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * env_exp(t, 0.01, 0.9)
    brr = bruit(r, n, 300, 1800) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * t)) * np.exp(-0.5 * ((t - 0.7) / 0.6) ** 2)
    return mono_st(nrm(0.8 * nrm(x) + 0.3 * nrm(vib) + 0.25 * nrm(brr)))


def s_mondo_sourit(d=0.9):
    """Mondo sourit : trois notes chaudes de marimba qui montent (do 5, mi 5, sol 5)."""
    r = rng(1300)
    n = int(round(d * SR))
    x = np.zeros(n)
    for j, m in enumerate((72, 76, 79)):
        poser(x, i_marimba(n2f(m), 0.7, r), 0.12 * j, 0.9)
    return mono_st(nrm(x))


def s_pouce_ting(d=1.0):
    """Le pouce levé de l'ouvrier : « ting » de cloche claire (ré 6 à 0,0 s) et petit « pop » joyeux (0,0 s)."""
    r = rng(1310)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, tink(n2f(86), 0.5, 1.4, ((1.0, 1.0), (2.76, 0.25), (5.4, 0.1)), r), 0.0, 0.8)
    poser(x, nrm(W_pop(r)), 0.0, 0.5)
    return mono_st(nrm(x))


def W_pop(r):
    t = tt(0.1)
    f = 500 * (1 + 1.2 * np.exp(-t / 0.02))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.001, 0.025)


def s_pas_beton_frais(graine):
    """Un pas lourd dans le béton frais : « splotch » épais et sourd, succion lente quand le pied remonte (0,85 s)."""
    return C.s_pas_boue(graine)


# =====================================================================================================
# 9. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> (module source, plans conseillés dans cette vidéo)
    "tampon_claque": (PS, "S02 tampon « 1931 » ; S14 tampon « 1935 » ; S15 tampon « FAUX » (caler 0,0 s sur la pose)"),
    "question_pop": (PS, "S05 si un « ? » apparaît à côté de Mondo (sinon mondo_ohoh)"),
    "mondo_apparait": (PS, "S05, S08, S11, S16 : l'entrée de Mondo (les quatre moments ; pop à 0,26 s)"),
    "whoosh_coupe_a": (PS, "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12, S13->S14 (arrivée à 0,34 s)"),
    "whoosh_coupe_b": (PS, "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11, S12->S13, S14->S15 (arrivée à 0,42 s)"),
    "whoosh_recul": (PS, "S01 poussée de caméra qui s'éloigne ; S14 le lac monte si besoin (sommet à 1,3 s)"),
    "tic_compteur_a": (PS, "S09 « 200 COLONNES », S11 « 1 000 T / JOUR », S12 « 900 KM » : un tic par palier"),
    "tic_compteur_b": (PS, "S09, S11, S12 (alterner avec a)"),
    "tics_roulement": (PS, "S07 le compteur d'années jusqu'à « 125 ANS » (caler la FIN sur ding_compteur) ; S16 « 90 ANS »"),
    "tics_roulement_court": (PS, "S09 « 200 », S12 « 900 KM » (caler la FIN sur ding_compteur)"),
    "ding_compteur": (PS, "S07 « 125 ANS » arrivé ; S09, S11, S12 chiffre arrivé"),
    "corde_grince": (PS, "S04 la corde d'un acrobate qui tire (trois grincements) ; S05 le câble de la benne"),
    "eau_monte": (PS, "S14 le lac qui monte derrière le barrage"),
    "grande_vague_eau": (PS, "S03 le fleuve avalé par les tunnels (sommet à 3,4 s)"),
    "betonniere": (MC, "S05 fond de chantier avant la benne (gain bas)"),
    "beton_coule": (MC, "S05 le béton qui se déverse (en renfort de benne_verse) ; S09 la couche coulée dans le coffrage ; S13 coulis"),
    "truelle": (MC, "S14 / S16 coup de truelle final (tape à 1,75 s)"),
    "ding_trophee": (W, "S14 « 2 ANS D'AVANCE » arrivé (ding plein à 0,12 s)"),
    "brillance_vitrine": (W, "S16 le barrage brille au couchant, petite fanfare de cristal"),
    "compteur_grimpe": (C, "S07 « 125 ANS » (caler la FIN sur l'arrivée du chiffre) ; S09 « 200 » ; S11 « 1 000 » ; S12 « 900 »"),
    "compteur_grimpe_court": (C, "S09, S12 (version 1,0 s), S14 « 2 ANS »"),
    "pop_etiquette_a": (C, "S03 étiquette « 4 TUNNELS » ; S11 « 1 000 T / JOUR »"),
    "pop_etiquette_b": (C, "S09 étiquette « 200 COLONNES » ; S12 « 900 KM »"),
    "pop_etiquette_c": (C, "S14 étiquette « 2 ANS D'AVANCE » ; S15 ligne « 1,50 M »"),
}


def cat_reprise(M, nom):
    mod, plans = REPRIS[nom]
    for cand in (mod, PS, C, W, MC, P):
        try:
            ancien = cand.catalogue(M)
        except Exception:
            continue
        if nom in ancien:
            fn, desc, _p, categorie, extra = ancien[nom]
            return (fn, desc + " (repris des vidéos précédentes)", plans, categorie, extra)
    raise KeyError(nom)


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        # --- le canyon, le fleuve, la chaleur ---
        "fleuve_gronde": (s_fleuve_gronde, "Le fleuve Colorado qui gronde au fond du canyon : grondement d'eau brune, roulement, glouglous. Boucle de 10 s.", "S02 fond du plan (le fleuve brun-rouge) ; S03 avant les tunnels ; S01 très bas", "ambiance", B_),
        "fleuve_lointain": (lambda: s_fleuve_gronde(10.0, 915, True), "Le fleuve vu de loin, sourd et feutré. Boucle de 10 s.", "S01 sous le barrage ; S16 fond très bas", "ambiance", B_),
        "vent_chaud_canyon": (s_vent_chaud_canyon, "Vent chaud du canyon en rafales sourdes, cigales qui grésillent au loin. Boucle de 10 s.", "S02 (fond du plan), S06, S07 (la chaleur), S04 très bas", "ambiance", B_),
        "cigales_chaleur": (s_cigales_chaleur, "Cigales seules, midi écrasant. Boucle de 8 s.", "S02 au moment de l'ouvrier qui s'éponge ; S06 (chaleur)", "ambiance", B_),
        "ambiance_couchant": (s_ambiance_couchant, "Le canyon au couchant : vent doux et fleuve lointain, rien d'aigu. Boucle de 10 s.", "S01 (fond), S14 (le lac), S16 (le barrage aujourd'hui)", "ambiance", B_),
        "ambiance_chantier_lointain": (s_ambiance_chantier_lointain, "Chantier au loin : outils étouffés, chaînes qui tintent, vent. Boucle de 12 s.", "S05, S09, S13 (fond, très bas)", "ambiance", B_),
        # --- tunnels, falaises ---
        "tunnel_engouffre": (s_tunnel_engouffre, "L'eau s'engouffre dans un tunnel géant : roulement creux qui monte sur 2,6 s, résonances du tube, écho de roche (6,0 s, pas une boucle).", "S03 les 4 bouches qui avalent le fleuve (début du plan, tenir jusqu'à l'assèchement)", "bruitage", {}),
        "corde_balance": (s_corde_balance, "Un ouvrier qui se balance au bout de sa corde : trois va-et-vient (1,6 s), souffle d'air au bas de la course, grincement aux extrémités. Boucle de 4,8 s.", "S04 les acrobates suspendus (fond du plan)", "ambiance", B_),
        "marteau_piqueur_rafale": (s_marteau_piqueur_rafale, "Rafale de marteau-piqueur : démarrage progressif en 0,2 s (début à 0,1 s), 27 coups par seconde, arrêt à 3,05 s (3,4 s).", "S04 un acrobate attaque la roche avant d'allumer la mèche", "bruitage", {"repere_s": {"debut": 0.1, "fin": 3.05}}),
        "marteau_piqueur_boucle": (s_marteau_piqueur_boucle, "Marteau-piqueur en continu, 27 coups/s. Boucle de 3 s.", "S04 fond (très bas, plusieurs acrobates au loin)", "ambiance", B_),
        "meche_gresille": (s_meche_gresille, "Mèche de dynamite qui brûle : sifflement d'étincelles, crépitements serrés (3,2 s). Début à 0,0 s, s'éteint vers 3,05 s.", "S04 l'ouvrier allume la mèche (caler 0,0 s sur l'allumage)", "bruitage", {"repere_s": {"debut": 0.0, "fin": 3.05}}),
        "dynamite_detonation": (s_dynamite_detonation, "Détonation SOURDE de dynamite : coup grave étouffé à 0,0 s, onde de choc, cascade de rochers qui roulent (0,35-4,3 s), poussière (6,0 s).", "S04 l'explosion sur la falaise (caler 0,0 s sur la bouffée de poussière)", "bruitage", {"repere_s": {"boom": 0.0, "rochers": 0.35}}),
        "rochers_roulent": (s_rochers_roulent, "Un rocher dévale la pente : grondement de gravier, rebonds de plus en plus serrés (0,25 / 0,72 / 1,13 s ...), cailloux (4,2 s).", "S04 les rochers qui dégringolent (après la dynamite) ; S07 morceaux de façade", "bruitage", {"repere_s": {"rebond1": 0.25}}),
        # --- benne, béton ---
        "cable_benne": (s_cable_benne, "Le câble de la benne sous charge : grincement grave tenu de la poulie, brins qui claquent. Boucle de 6 s.", "S05 la benne qui descend au bout du câble (tout le plan)", "ambiance", B_),
        "benne_verse": (s_benne_verse, "La benne verse son béton : verrou qui claque à 0,0 s, jet épais 0,25-2,9 s, paquet qui s'affale à 2,9 s, gouttes (4,0 s).", "S05 la benne se renverse sur « béton » (caler 0,0 s sur le basculement ; l'affaissement tombe 2,9 s après)", "bruitage", {"repere_s": {"verrou": 0.0, "jet": 0.25, "affale": 2.9}}),
        "beton_chaud_gresille": (s_beton_chaud_gresille, "Béton frais qui chauffe : friture douce, crépitements épars, ronflement de chaleur, petits tink de dilatation. Boucle de 6 s.", "S06 gros plan du béton qui fume ; S07 le monolithe (bas)", "ambiance", B_),
        "thermometre_monte": (s_thermometre_monte, "Le thermomètre monte dans le rouge : glissando tendu de 380 à 2100 Hz, bulles de mercure, « ting » à 2,55 s (2,7 s). CALER LE TING sur le haut du thermomètre.", "S06 le thermomètre (démarrer ~2,5 s avant qu'il atteigne le rouge)", "bruitage", {"repere_s": {"ting": 2.55}}),
        "monolithe_chauffe": (s_monolithe_chauffe, "Le monolithe rougeoie : bourdonnement grave qui enfle, friture, craquements de plus en plus nombreux, cloc sourd à 4,6 s (5,0 s).", "S07 début du plan jusqu'aux fissures (début à la coupe)", "bruitage", {"repere_s": {"cloc": 4.6}}),
        "fissure_craque_a": (lambda: s_fissure_craque(1051, 1.0), "Un craquement de béton : claquement sec à 0,0 s, toc creux, craquements qui filent (1,3 s). Prise a.", "S07 chaque fissure qui s'ouvre (alterner a / b / c)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "fissure_craque_b": (lambda: s_fissure_craque(1052, 1.3), "Craquement de béton, prise b (plus grave).", "S07 (alterner)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "fissure_craque_c": (lambda: s_fissure_craque(1053, 0.8), "Craquement de béton, prise c (plus sec).", "S07 (alterner)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "fissures_courent": (s_fissures_courent, "Les fissures courent sur la façade : craquements de plus en plus serrés et aigus (0-1,8 s) puis trois morceaux qui tombent (1,95 / 2,2 / 2,65 s) (3,2 s).", "S07 sur « fissurant de partout » (caler 0,0 s ~0,2 s avant « fissurant » ; les morceaux tombent sur « partout »)", "bruitage", {"repere_s": {"debut": 0.0, "chutes": [1.95, 2.2, 2.65]}}),
        "eboulement_facade": (s_eboulement_facade, "Un pan de béton s'effondre : craquement à 0,0 s, grondement, blocs qui s'écrasent (0,4-3,2 s), poussière (4,4 s).", "S07 fin du plan (des morceaux tombent) ; en renfort de fissures_courent", "bruitage", {"repere_s": {"craque": 0.0}}),
        # --- le leitmotiv : le clac des blocs ---
        "blocs_clac_a": (lambda: s_blocs_clac(1081, 0.9), "LEITMOTIV : UN bloc de béton qui se cale : « tak » sec et dur à 0,0 s, corps de pierre, « tonk » sourd (0,35 s). Prise a, la plus grave. Alterner a / b / c.", "S08 le monolithe se redécoupe ; S09 chaque couche posée ; S14 colonnes qui montent ; S16 dernier clac", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "blocs_clac_b": (lambda: s_blocs_clac(1082, 1.0), "LEITMOTIV : clac de bloc, prise b (médium).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "blocs_clac_c": (lambda: s_blocs_clac(1083, 1.12), "LEITMOTIV : clac de bloc, prise c (la plus claire).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "blocs_clac_rafale": (s_blocs_clac_rafale, "LA CASCADE de S08 : 14 clacs de gauche à droite (0,0-1,1 s) qui s'accélèrent, gros tonk de clôture à 1,25 s, poussière (2,3 s).", "S08 sur « blocs » : le monolithe se découpe en damier (le tonk de clôture à 1,25 s tombe quand le damier est complet)", "leitmotiv", {"repere_s": {"premier": 0.0, "tonk": 1.25}}),
        "colonnes_montent": (s_colonnes_montent, "Accéléré de S14 : des dizaines de clacs de plus en plus aigus et serrés (0-3,3 s), grondement qui enfle, scintillement final (3,35 s) (4,0 s).", "S14 début du plan (les colonnes montent jusqu'au sommet ; le scintillement tombe sur le sommet atteint)", "bruitage", {"repere_s": {"sommet": 3.35}}),
        # --- eau glacée, vapeur, glace, pompe ---
        "eau_glacee_tuyau": (s_eau_glacee_tuyau, "L'eau glacée circule dans un tuyau : écoulement lisse, gargouillis, résonances métalliques et tintements de givre. Boucle de 6 s.", "S10 le serpentin bleu (fond du plan) ; S12 le réseau de tuyaux", "ambiance", B_),
        "tuyaux_allument": (s_tuyaux_allument, "Le réseau de tuyaux bleus s'allume : 14 tings pentatoniques qui montent en accélérant (0-2,2 s), souffle d'eau, accord glacé à 2,3 s (3,0 s).", "S12 sur « tuyaux » (caler 0,0 s sur le premier tuyau qui s'allume ; l'accord tombe quand « 900 KM » est complet)", "bruitage", {"repere_s": {"debut": 0.0, "accord": 2.3}}),
        "tuyau_clong_a": (lambda: s_tuyau_clong(1131, 0.95), "Coup sur un tuyau d'acier plein d'eau : « clong » creux à 0,0 s, résonance 1 s (1,5 s). Prise a.", "S10 le serpentin posé sur la couche ; S13 le tuyau plein", "bruitage", {"repere_s": {"clong": 0.0}}),
        "tuyau_clong_b": (lambda: s_tuyau_clong(1132, 1.12), "Coup sur un tuyau, prise b (plus aigu).", "S10, S13 (alterner)", "bruitage", {"repere_s": {"clong": 0.0}}),
        "vapeur_froide": (s_vapeur_froide, "Vapeur froide de l'usine : souffle clair qui monte en 0,25 s, retombe en 2 s, tintements de givre (3,6 s).", "S11 début (usine en plein soleil, vapeur froide) ; S10 l'eau glacée arrive", "bruitage", {"repere_s": {"debut": 0.0}}),
        "pain_glace_glisse": (s_pain_glace_glisse, "Un pain de glace glisse sur le sol : raclement humide 0,0-1,25 s, couinement, tonk d'arrêt à 1,35 s, craquement de glace (1,9 s).", "S11 les pains de glace qui glissent dehors (un par pain, décalés)", "bruitage", {"repere_s": {"arret": 1.35}}),
        "usine_ronron": (s_usine_ronron, "L'usine à glace : compresseurs (50 Hz + harmoniques), halètement à 2,5 Hz, ventilateurs, air froid. Boucle de 8 s.", "S11 tout le plan (fond)", "ambiance", B_),
        "pompe_manivelle": (s_pompe_manivelle, "Pompe à manivelle : deux tours (1,6 s), cliquet sur 7 crans, couinement, aspiration, gros poum du piston à 0,8 s et 2,4 s. Boucle de 3,2 s.", "S13 la pompe pousse le coulis (tout le plan, poum = piston)", "ambiance", {"boucle": True, "repere_s": {"poum": [0.8, 2.4]}}),
        "pompe_coulis_remplit": (s_pompe_coulis_remplit, "Le coulis remplit un tuyau : gloups épais à 3,5/s de plus en plus aigus (0-3,5 s), souffle de pression, BLOUP final à 3,75 s (4,2 s).", "S13 les tuyaux qui se remplissent un à un (le bloup = tuyau plein)", "bruitage", {"repere_s": {"bloup": 3.75}}),
        "pas_beton_frais_a": (lambda: s_pas_beton_frais(7401), "Un pas lourd dans le béton frais : splotch épais, succion (0,85 s). Prise a.", "S15 l'ouvrier enjambe le coffrage (alterner a / b)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pas_beton_frais_b": (lambda: s_pas_beton_frais(7402), "Un pas dans le béton frais, prise b.", "S15 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        # --- légende, scintillements ---
        "legende_cloche": (s_legende_cloche, "Cloche de légende, mystérieuse : coup grave à 0,0 s qui chante 4 s, tierce mineure, écho de caverne (5,2 s).", "S15 début du plan, sur « légende » (caler 0,0 s sur la lumière qui s'assombrit)", "bruitage", {"repere_s": {"coup": 0.0}}),
        "legende_accent": (s_legende_accent, "Accent de légende : cloche médium à 0,0 s et scintillement frileux (2,2 s).", "S15 sur « ouvriers coulés dans le béton » (silhouette)", "bruitage", {"repere_s": {"coup": 0.0}}),
        "legende_revient": (s_legende_revient, "La lumière normale revient : souffle montant, carillon majeur clair (0,18-0,5 s) et cloche chaude (2,4 s).", "S15 sur « Impossible » (caler 0,18 s sur le retour de la lumière)", "bruitage", {"repere_s": {"carillon": 0.18}}),
        "legende_ambiance": (s_legende_ambiance, "Fond de légende : nappe sombre fa mineur qui respire, murmure de vent, frissons aigus rares. Boucle de 8 s.", "S15 début du plan jusqu'à « Impossible » (couper net sur le retour de lumière)", "ambiance", B_),
        "reflet_glace": (s_reflet_glace, "Le reflet glacé qui court sur la façade : souffle scintillant de gauche à droite (pic à 1,0 s), tintements de givre qui montent (2,4 s).", "S01 sur « refroidir » (caler 0,3 s sur le départ du reflet bleu)", "bruitage", {"repere_s": {"debut": 0.3, "pic": 1.0}}),
        "scintillement": (lambda: s_scintillement(2.0, 1200, 1.0), "Scintillement cristallin : une quinzaine de tintements aigus qui montent et s'éparpillent (2,0 s).", "S16 les étincelles « ça durcit encore » ; S14 le lac qui brille", "habillage", {"repere_s": {"debut": 0.0}}),
        "scintillement_court": (lambda: s_scintillement(0.9, 1201, 1.2), "Petit scintillement (0,9 s).", "S10 l'eau devient glacée ; S12 chaque tuyau ; S09 règle 1,50 M", "habillage", {"repere_s": {"debut": 0.0}}),
        "durcit_ticks": (s_durcit_ticks, "Le béton qui durcit encore : petits tic-tic chauds et minuscules, reflets doux. Boucle de 5 s.", "S16 sous « continue de durcir » (très bas)", "ambiance", B_),
        # --- Mondo ---
        "mondo_ohoh": (s_mondo_ohoh, "Mondo grimace « oh oh » : deux notes de marimba qui descendent (0,0 et 0,28 s), petit frisson (1,1 s).", "S05 Mondo surgit inquiet (caler 0,0 s sur la grimace)", "bruitage", {"repere_s": {"oh": 0.0, "oh2": 0.28}}),
        "mondo_clin": (s_mondo_clin, "Clin d'œil complice de Mondo : deux plings qui montent (0,0 et 0,13 s) (0,8 s).", "S08 Mondo fait un clin d'œil sur « en blocs »", "bruitage", {"repere_s": {"ping": 0.0}}),
        "mondo_grelotte": (s_mondo_grelotte, "Mondo grelotte : dents qui claquent (0,0-1,5 s), tremblement de vibraphone, souffle « brrr » (1,9 s).", "S11 Mondo grelotte avec son glaçon sur la lune (début à son apparition)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "mondo_sourit": (s_mondo_sourit, "Mondo sourit : trois notes chaudes de marimba qui montent (0,9 s).", "S16 Mondo sourit et reste pour la fin de marque", "bruitage", {"repere_s": {"debut": 0.0}}),
        "pouce_ting": (s_pouce_ting, "Le pouce levé de l'ouvrier : ting de cloche claire et petit pop joyeux à 0,0 s (1,0 s).", "S13 l'ouvrier lève le pouce (caler 0,0 s sur le pouce)", "habillage", {"repere_s": {"ting": 0.0}}),
    }
    cat["eclats_pierre"] = (P.s_eclats_pierre, "Éclats de calcaire qui retombent et rebondissent sur la roche (0,05-1,1 s), filet de sable (repris de la vidéo 1).", "S04 éclats qui retombent après la dynamite ; S03 le roc qui se détache", "bruitage", {})
    cat["souffle_poussiere"] = (P.s_souffle_poussiere, "Bouffée de poussière seule (sans choc), large en stéréo, 0,9 s (reprise de la vidéo 1).", "S04 bouffée de poussière après l'explosion ; S07 poussière de la façade fissurée", "bruitage", {})
    for nom in REPRIS:
        cat[nom] = cat_reprise(M, nom)
    return cat


GROUPES = [("blocs_clac_a", "blocs_clac_b", "blocs_clac_c"), ("fissure_craque_a", "fissure_craque_b", "fissure_craque_c"),
           ("tuyau_clong_a", "tuyau_clong_b"), ("pas_beton_frais_a", "pas_beton_frais_b"), ("tic_compteur_a", "tic_compteur_b"),
           ("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c")]


# =====================================================================================================
# 10. La musique : cuivres sourds, enclumes et tambours
# =====================================================================================================
def coupe(x, dur, rel=0.03):
    return fondu(x[: int(round(dur * SR))], 0.0003, rel)


def i_cuivre(f, vel, dur, r):
    """Cuivre sourd (cor / trombone) : deux dents de scie désaccordées dont le filtre s'ouvre lentement, vibrato tardif, attaque en gonflement."""
    d = dur + 0.5
    t = tt(d)
    att = 0.05 + 0.12 * (1 - min(vel, 1.0))
    env = (1 - np.exp(-t / att)) * np.clip((dur + 0.4 - t) / 0.4, 0, 1) * (0.85 + 0.15 * np.exp(-t / 0.4))
    fc = 380 + 1500 * min(vel, 1.0) * (1 - np.exp(-t / 0.18))
    vib = 1 + 0.005 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - 0.35) / 0.4, 0, 1)
    N = int(min(26, 7000 / f))
    k = np.arange(1, N + 1)[:, None]
    y = np.zeros(len(t))
    for det in (-0.004, 0.004):
        ph = 2 * np.pi * np.cumsum(f * (1 + det) * vib) / SR
        y += (np.sin(k * ph[None, :] + 0.5 * k) / k ** 0.9 / np.sqrt(1 + (k * f / fc[None, :]) ** 4)).sum(0)
    y = y * env + 0.04 * lp(r.standard_normal(len(t)), 900) * env_exp(t, 0.01, 0.12)
    return nrm(y) * vel


def p_enclume(vel, r, e=1.0):
    """Coup de marteau sur une enclume / tôle d'acier : « tang » métallique sec, partiels inharmoniques, queue courte."""
    d = 1.1
    t = tt(d)
    y = modes_amortis(r, t, [(520 * e, 1.0, 0.35), (1385 * e, 0.7, 0.24), (2410 * e, 0.5, 0.16), (3880 * e, 0.3, 0.09), (5650 * e, 0.15, 0.05)], flou=0.2)
    y += 0.7 * bruit(r, len(t), 1500, 7500) * env_exp(t, 0.0003, 0.006)
    y += 0.5 * np.sin(2 * np.pi * 210 * t) * env_exp(t, 0.001, 0.05)
    return fondu(nrm(y) * vel, 0.0002, 0.1)


class Sec:
    """Section à grille de temps calée sur un plan : le premier temps tombe pile sur la coupe, le tempo vise `bpm` à ±15 %."""

    def __init__(self, t0, t1, bpm):
        L = t1 - t0
        self.t0, self.t1 = t0, t1
        self.nb = max(2, int(round(L / (60.0 / bpm))))
        self.b = L / self.nb
        self.bpm = round(60.0 / self.b, 1)

    def T(self, beat):
        return self.t0 + beat * self.b


ACC = {   # accord : (basse MIDI, [voicing des cuivres])
    "Dm": (38, [57, 62, 65]), "Bb": (34, [58, 62, 65]), "Gm": (43, [55, 58, 62]), "A": (33, [57, 61, 64]), "Eb": (39, [58, 63, 67]),
    "F": (41, [57, 60, 65]), "C": (36, [55, 60, 64]), "Am": (45, [57, 60, 64]),
}


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = rng(8810)
    sections = {}
    info = {"temps_forts": [], "sections": [], "trous": []}
    T_FIN = M.d["fin"]["from"] / FPS
    mot = M.mot
    s = {k: M.plan(k) for k in ("S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08", "S09", "S10", "S11", "S12", "S13", "S14", "S15", "S16")}

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, sg=0.004):
        return t0 + float(np.clip(r.normal(0, sg), -2.5 * sg, 2.5 * sg))

    def hv(v, sg=0.06):
        return float(np.clip(v * (1 + r.normal(0, sg)), 0.05, 1.15))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def cuivre(S, m, t0, dur, vel, g=0.2, pan=0.0):
        S["nappe"].poser(i_cuivre(n2f(m), hv(vel), dur, r), hu(t0, 0.003), g, pan, 0.25)

    def accord_cuivres(S, ch, t0, dur, vel, g=0.14, haut=0):
        for j, m in enumerate(ACC[ch][1]):
            cuivre(S, m + 12 * haut, t0 + 0.01 * j, dur, vel * (1 - 0.06 * j), g, -0.3 + 0.3 * j)

    def basse(S, m, t0, vel, dur, g=0.42):
        S["basse"].poser(coupe(i_basse(n2f(m), hv(vel), dur, r), dur + 0.1, 0.06), hu(t0, 0.003), g, 0.0, 0.03)

    def grosse(S, t0, vel, g=0.2, f0=50.0):
        S["percussions"].poser(p_grosse(vel, r, f0), t0, g, 0.0, 0.12)

    def doum(S, t0, vel, g=0.16, f0=70.0):
        S["percussions"].poser(p_doum(hv(vel), r, f0), hu(t0), g, 0.0, 0.1)

    def enclume(S, t0, vel, g=0.1, e=1.0, pan=0.2):
        S["percussions"].poser(p_enclume(hv(vel), r, e), hu(t0, 0.003), g, pan, 0.15)

    def tronc(S, t0, vel, g=0.14, f0=190.0):
        S["percussions"].poser(p_tronc(hv(vel), r, f0), hu(t0), g, 0.0, 0.1)

    def claq(S, t0, vel, g=0.1):
        S["percussions"].poser(p_claquoir(hv(vel), r), hu(t0, 0.003), g, 0.2, 0.08)

    def wood(S, t0, vel, g=0.1, aigu=False, pan=-0.2):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, pan, 0.12)

    def cymb(S, t0, g=0.1, d=2.2, tau=0.6):
        S["percussions"].poser(p_cymbale(r, d, tau), t0, g, 0.0, 0.2)

    def glock(S, m, t0, vel, g=0.12, pan=0.3):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.35)

    def marimba(S, m, t0, vel, g=0.16, pan=-0.2):
        S["melodie"].poser(i_marimba(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, 0.2)

    def pizz(S, m, t0, vel, g=0.16, pan=0.15):
        S["melodie"].poser(i_pizz(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, 0.15)

    def nappe(S, notes, ta, tb, g, fc=1200, att=0.6, rel=0.6):
        Lp, Rp = i_nappe(list(notes), (tb - ta) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.4)

    def cor(S, m, t0, dur, vel, g=0.2):
        S["nappe"].poser(P.i_cor(n2f(m), hv(vel), dur, r), hu(t0, 0.004), g, 0.1, 0.25)

    # =============== A : S01, le barrage dans son canyon, hook ===============
    t_125 = mot("L01", "125")
    t_refr = mot("L01", "refroidir")
    SA = section("A")
    a0, a1 = s["S01"]
    sa = Sec(a0, a1, 84)
    basse(SA, 26, a0 + 0.0, 0.8, a1 - a0 + 0.3, 0.55)
    nappe(SA, [50, 57, 62], a0, a1 + 0.2, 0.2, 700, 1.2, 0.8)
    accord_cuivres(SA, "Dm", a0 + 0.25, sa.b * 3.5, 0.6, 0.15)
    grosse(SA, a0 + 0.27, 0.9, 0.22)
    doum(SA, sa.T(2), 0.6, 0.16)
    fort("hook", a0 + 0.27, "S01 : coup de tambour grave sur « Ce barrage », cuivres sourds en ré mineur")
    enclume(SA, t_125, 1.0, 0.16, 0.9)
    grosse(SA, t_125, 1.0, 0.26, 45.0)
    accord_cuivres(SA, "Gm", t_125, 1.4, 0.85, 0.16)
    fort("125", t_125, "« 125 » : enclume, tambour grave, accord de sol mineur")
    for j, m in enumerate((86, 89, 93, 98)):
        glock(SA, m, t_refr + 0.08 * j, 0.7, 0.14, -0.4 + 0.3 * j)
    nappe(SA, [62, 69, 74], t_refr, a1 + 0.1, 0.12, 2200, 0.2, 0.3)
    fort("refroidir", t_refr, "« refroidir » : glockenspiel glacé qui monte, nappe claire")
    cymb(SA, a1 - 0.12, 0.08, 1.0, 0.3)

    # =============== B : S02 à S04, épique et brûlant (ré mineur, 92 bpm) ===============
    SB = section("B")

    def epic(Sx, sec, chords, vel, theme=False, enclumes=True, crescendo=0.0):
        for k in range(sec.nb):
            ch = chords[(k // 4) % len(chords)]
            bm, voic = ACC[ch]
            p = k / max(1, sec.nb - 1)
            v = vel * (1 + crescendo * p)
            t1 = sec.T(k)
            basse(Sx, bm + 12, t1, 0.8 * v, sec.b * 0.45, 0.4)
            basse(Sx, bm + 12, sec.T(k + 0.5), 0.55 * v, sec.b * 0.4, 0.32)
            if k % 4 == 0:
                grosse(Sx, t1, 0.9 * v, 0.2)
                doum(Sx, t1, 0.75 * v, 0.12)
                accord_cuivres(Sx, ch, t1, sec.b * 3.8, 0.55 * v, 0.14)
            elif k % 4 == 2:
                doum(Sx, t1, 0.6 * v, 0.1, 80.0)
            if enclumes and k % 2 == 1:
                enclume(Sx, sec.T(k + 0.5), 0.45 * v, 0.09, 1.0 + 0.1 * (k % 4 == 3), 0.25)
            if enclumes and k % 4 == 3:
                enclume(Sx, sec.T(k + 0.75), 0.35 * v, 0.07, 1.2, -0.2)
            tronc(Sx, t1, 0.4 * v, 0.07)
        if theme:
            for b0, notes in ((0, [(0, 62, 1.5), (1.5, 65, 0.5), (2, 69, 2.0)]), (4, [(0, 67, 1.5), (1.5, 65, 0.5), (2, 62, 2.0)])):
                for (db, m, dd) in notes:
                    if b0 + db < sec.nb:
                        cuivre(Sx, m, sec.T(b0 + db), dd * sec.b * 0.95, 0.75 * vel, 0.17, 0.0)

    b2, b3, b4 = s["S02"], s["S03"], s["S04"]
    s2, s3, s4 = Sec(*b2, 92), Sec(*b3, 92), Sec(*b4, 92)
    epic(SB, s2, ["Dm", "Bb"], 0.7, theme=True)
    nappe(SB, [57, 62, 65], b2[0], b2[1], 0.12, 900, 1.0, 0.5)
    fort("S02", b2[0], "S02 : ré mineur, pulsation grave (92 bpm), thème des cuivres")
    epic(SB, s3, ["Gm", "A"], 0.85, theme=False)
    nappe(SB, [55, 58, 62], b3[0], b3[1], 0.12, 1000, 0.8, 0.5)
    t_tun = mot("L03", "tunnels")
    grosse(SB, t_tun, 1.0, 0.24)
    accord_cuivres(SB, "A", t_tun, 1.5, 0.9, 0.16)
    fort("tunnels", t_tun, "« tunnels » : grand coup de tambour et accord de la majeur (tension)")
    epic(SB, s4, ["Dm", "Eb"], 0.8, theme=False, crescendo=0.2)
    t_dyn = mot("L04", "dynamite")
    for j in range(4):
        tronc(SB, t_dyn - 0.5 + 0.12 * j, 0.5 + 0.1 * j, 0.1)
    grosse(SB, t_dyn + 0.1, 1.0, 0.24, 45.0)
    fort("dynamite", t_dyn, "« dynamite » : roulement de troncs puis grand coup grave")

    # =============== C : S05 à S07, le problème (tension, ré mineur lent) ===============
    SC = section("C")
    c5, c6, c7 = s["S05"], s["S06"], s["S07"]
    t_prob = mot("L05", "problème")
    basse(SC, 26, c5[0], 0.7, c5[1] - c5[0] + 0.2, 0.55)
    s5 = Sec(*c5, 66)
    for k in range(s5.nb):
        doum(SC, s5.T(k), 0.55 - 0.06 * (k % 2), 0.15, 62.0)
    nappe(SC, [50, 56, 62], c5[0], c5[1], 0.16, 600, 0.9, 0.5)
    accord_cuivres(SC, "Dm", t_prob - 0.05, 1.6, 0.8, 0.17)
    for m in (63, 69):
        cuivre(SC, m, t_prob + 0.0, 1.6, 0.8, 0.12)
    enclume(SC, t_prob, 0.9, 0.16, 0.8)
    fort("probleme", t_prob, "« problème » : cuivres dissonants (ré / mi bémol), enclume")
    basse(SC, 26, c6[0], 0.7, c6[1] - c6[0] + 0.2, 0.5)
    nappe(SC, [50, 57, 63], c6[0], c6[1], 0.18, 500, 1.5, 0.5)
    tk_, gap = c6[0] + 0.1, 0.5
    while tk_ < c6[1] - 0.2:
        tronc(SC, tk_, 0.4 + 0.5 * (tk_ - c6[0]) / (c6[1] - c6[0]), 0.1, 320.0)
        tk_ += gap
        gap = max(0.09, gap * 0.9)
    t_chauffe = mot("L06", "chauffe")
    enclume(SC, t_chauffe, 0.8, 0.12, 1.1)
    fort("chauffe", t_chauffe, "« chauffe » : enclume ; tics de plus en plus rapprochés (la chaleur monte)")
    t_125b = mot("L07", "125")
    t_fiss = mot("L07", "fissurant")
    t_part = mot("L07", "partout")
    basse(SC, 26, c7[0], 0.8, c7[1] - c7[0] + 0.2, 0.55)
    nappe(SC, [50, 57, 62, 66], c7[0], t_125b + 0.2, 0.2, 700, 2.2, 0.3)
    s7 = Sec(c7[0], t_125b, 100)
    for k in range(s7.nb):
        doum(SC, s7.T(k), 0.5 + 0.5 * k / s7.nb, 0.12 + 0.05 * k / s7.nb, 70.0)
        if k % 2 == 1:
            enclume(SC, s7.T(k), 0.35 + 0.4 * k / s7.nb, 0.08)
    for j in range(10):
        grosse(SC, t_125b - 1.0 + 0.1 * j, 0.4 + 0.06 * j, 0.1, 55.0)
    accord_cuivres(SC, "Dm", t_125b, 2.2, 1.0, 0.2)
    cuivre(SC, 63, t_125b, 2.2, 0.95, 0.16)
    cymb(SC, t_125b, 0.1, 2.5, 0.8)
    grosse(SC, t_125b, 1.0, 0.3, 42.0)
    enclume(SC, t_125b, 1.0, 0.18, 0.85)
    fort("125b", t_125b, "S07 « 125 » : grand accord de ré mineur avec mi bémol, tambours, cymbale")
    r_f = np.random.default_rng(4)
    for j in range(14):
        tj = t_fiss - 0.1 + (t_part - t_fiss + 0.5) * (j / 14) ** 1.1
        claq(SC, tj, 0.5 + 0.4 * r_f.random(), 0.1)
        if j % 3 == 0:
            enclume(SC, tj, 0.35, 0.07, 1.3, -0.2)
    basse(SC, 26, t_part, 0.9, 1.0, 0.5)
    fort("fissurant", t_fiss, "« fissurant » : claquements de bois et tôles qui filent")

    # =============== D : S08 à S13, l'astuce (malice : fa majeur, pizz et marimba) ===============
    SD = section("D")
    t_idee = mot("L08", "idée")
    t_blocs = mot("L08", "blocs")
    d8 = s["S08"]
    s8 = Sec(*d8, 104)
    nappe(SD, [53, 57, 60], d8[0], d8[1], 0.08, 1500, 0.8, 0.5)
    for k in range(s8.nb):
        pizz(SD, [41, 48][k % 2] + 12 * (k % 2 == 0), s8.T(k), 0.5 + 0.1 * (k % 2), 0.16, -0.1)
        if k % 2 == 1:
            wood(SD, s8.T(k), 0.4, 0.07, k % 4 == 3)
    for j, m in enumerate((84, 88, 91)):
        glock(SD, m, t_idee + 0.07 * j, 0.7, 0.14, 0.2 + 0.1 * j)
    fort("idee", t_idee, "« idée » : trois notes de glockenspiel (la lumière de l'idée)")
    for j, m in enumerate((65, 69, 72, 77, 81)):
        marimba(SD, m, t_blocs + 0.07 * j, 0.8, 0.2, -0.4 + 0.2 * j)
    claq(SD, t_blocs, 0.9, 0.16)
    wood(SD, t_blocs + 0.02, 0.8, 0.12, True)
    cuivre(SD, 65, t_blocs, 1.6, 0.6, 0.12)
    fort("blocs", t_blocs, "« blocs » : arpège de marimba qui monte, claquoir (le damier de colonnes)")

    d9 = s["S09"]
    s9 = Sec(*d9, 112)
    PAT = ["F", "Dm", "Bb", "C"]
    for k in range(s9.nb):
        ch = PAT[(k // 4) % 4]
        bm, voic = ACC[ch]
        pizz(SD, bm + 12 + (7 if k % 2 else 0), s9.T(k), 0.65, 0.2, -0.1)
        for hh in range(2):
            marimba(SD, voic[hh + 1] + 12 + (12 if (k + hh) % 3 == 0 else 0), s9.T(k + 0.5 * hh), 0.5 + 0.1 * hh, 0.12, 0.3)
        if k % 2 == 0:
            wood(SD, s9.T(k), 0.5, 0.08)
        else:
            claq(SD, s9.T(k), 0.5, 0.06)
    t_200 = mot("L09", "200")
    for j, m in enumerate((77, 81, 84, 89)):
        marimba(SD, m, t_200 + 0.06 * j, 0.8, 0.16, -0.3 + 0.2 * j)
    t_150 = mot("L09", "1,50")
    glock(SD, 96, t_150, 0.8, 0.14, 0.3)
    fort("200", t_200, "« 200 » : volée de marimba qui monte")

    d10 = s["S10"]
    s10 = Sec(*d10, 112)
    for k in range(s10.nb):
        ch = ["Bb", "F", "Gm", "C"][(k // 4) % 4]
        bm, voic = ACC[ch]
        pizz(SD, bm + 12, s10.T(k), 0.6, 0.18)
        glock(SD, voic[2] + 24 + 2 * (k % 3), s10.T(k + 0.5), 0.45, 0.09, 0.3 - 0.2 * (k % 2))
        if k % 2 == 1:
            wood(SD, s10.T(k), 0.4, 0.06, True)
    t_glacee = mot("L10", "glacée")
    for j, m in enumerate((79, 83, 86, 91, 95)):
        glock(SD, m, t_glacee + 0.08 * j, 0.7, 0.14, -0.5 + 0.25 * j)
    nappe(SD, [65, 72, 77], t_glacee, d10[1] + 0.3, 0.1, 2500, 0.3, 0.4)
    fort("glacee", t_glacee, "« glacée » : gamme de glockenspiel glacé qui monte")

    d11 = s["S11"]
    s11 = Sec(*d11, 108)
    for k in range(s11.nb):
        ch = ["F", "Dm", "Bb", "C"][(k // 4) % 4]
        bm, voic = ACC[ch]
        pizz(SD, bm + 12 + (5 if k % 2 else 0), s11.T(k), 0.6, 0.18, -0.15)
        marimba(SD, voic[2] + 12, s11.T(k + 0.5), 0.5, 0.11, 0.25)
        if k % 2 == 0:
            wood(SD, s11.T(k), 0.45, 0.07, False, 0.15)
    t_1000 = mot("L11", "000")
    for j in range(6):
        glock(SD, 91 + 2 * (j % 4), t_1000 + 0.07 * j, 0.6, 0.1, -0.4 + 0.15 * j)
    t_glace = mot("L11", "glace")
    for j in range(12):
        glock(SD, 96, t_glace + 0.05 * j, 0.5 - 0.02 * j, 0.09, 0.3 * (-1) ** j)
    fort("glace11", t_glace, "« glace » : trémolo de glockenspiel (frisson)")

    d12 = s["S12"]
    s12 = Sec(*d12, 112)
    for k in range(s12.nb):
        ch = ["Bb", "C", "Dm", "F"][(k // 4) % 4]
        bm, voic = ACC[ch] if ch in ACC else ACC["F"]
        pizz(SD, bm + 12, s12.T(k), 0.7, 0.2)
        pizz(SD, bm + 19, s12.T(k + 0.5), 0.45, 0.12)
        marimba(SD, voic[1] + 12, s12.T(k + 0.5), 0.55, 0.12, 0.3)
        tronc(SD, s12.T(k), 0.4, 0.07)
        if k % 4 == 0:
            cor(SD, voic[2] + 12, s12.T(k), 4 * s12.b * 0.9, 0.5, 0.12)
        if k % 2 == 1:
            claq(SD, s12.T(k), 0.5, 0.06)
    t_900 = mot("L12", "900")
    for j, m in enumerate((77, 81, 84, 89, 93)):
        marimba(SD, m, t_900 + 0.06 * j, 0.8, 0.14, -0.4 + 0.2 * j)
    fort("900", t_900, "« 900 » : volée de marimba")

    d13 = s["S13"]
    s13 = Sec(*d13, 120)
    for k in range(s13.nb):
        ch = ["F", "Bb", "C", "F"][(k // 4) % 4]
        bm, voic = ACC[ch]
        pizz(SD, bm + 12, s13.T(k), 0.75, 0.2)
        tronc(SD, s13.T(k), 0.55, 0.1, 150.0)
        claq(SD, s13.T(k + 0.5), 0.5, 0.08)
        marimba(SD, voic[2] + 12, s13.T(k + 0.5), 0.5, 0.12, 0.3)
        if k % 4 == 2:
            doum(SD, s13.T(k), 0.6, 0.12, 80.0)
    t_betonf = mot("L13", "béton", occ=1)
    marimba(SD, 89, t_betonf, 0.9, 0.18, 0.0)
    marimba(SD, 93, t_betonf + 0.09, 0.9, 0.16, 0.2)
    glock(SD, 101, t_betonf + 0.18, 0.8, 0.14, 0.3)
    fort("beton13", t_betonf, "« béton » (fin de S13) : le pouce levé, marimba et glock qui montent")
    fort("S13", d13[0], "S13 : la pompe, pizz et claquoirs, malice à 120 bpm")

    # =============== E : S14, le triomphe (fa majeur, cuivres pleins) ===============
    SE = section("E")
    e0, e1 = s["S14"]
    t_1935 = mot("L14", "1935")
    s14 = Sec(e0, e1, 104)
    grosse(SE, e0, 1.0, 0.26, 48.0)
    cymb(SE, e0, 0.12, 2.5, 0.8)
    theme14 = [(0, 72, 1.0), (1, 77, 1.0), (2, 81, 1.5), (3.5, 79, 0.5), (4, 77, 2.0), (6, 84, 2.0)]
    for (db, m, dd) in theme14:
        if db < s14.nb:
            cuivre(SE, m, s14.T(db), dd * s14.b * 0.93, 0.95, 0.19, 0.0)
            cuivre(SE, m - 12, s14.T(db), dd * s14.b * 0.93, 0.85, 0.15, 0.1)
    for k in range(s14.nb):
        ch = ["F", "Bb", "C", "F"][(k // 2) % 4]
        bm, voic = ACC[ch]
        basse(SE, bm + 12, s14.T(k), 0.9, s14.b * 0.5, 0.45)
        basse(SE, bm + 12, s14.T(k + 0.5), 0.65, s14.b * 0.4, 0.36)
        doum(SE, s14.T(k), 0.8, 0.14, 70.0)
        if k % 2 == 0:
            accord_cuivres(SE, ch, s14.T(k), 2 * s14.b * 0.95, 0.85, 0.12, 0)
            grosse(SE, s14.T(k), 0.85, 0.16, 52.0)
        else:
            enclume(SE, s14.T(k), 0.5, 0.07)
        glock(SE, voic[2] + 24, s14.T(k + 0.5), 0.5, 0.08, 0.3)
    cymb(SE, t_1935, 0.12, 2.2, 0.7)
    grosse(SE, t_1935, 1.0, 0.24, 46.0)
    accord_cuivres(SE, "Bb", t_1935, 1.4, 1.0, 0.17, 1)
    fort("1935", t_1935, "« 1935 » : cymbale, tambour, cuivres pleins (si bémol)")
    t_av = mot("L14", "avance")
    accord_cuivres(SE, "F", t_av, 1.6, 1.0, 0.17, 1)
    cymb(SE, t_av, 0.12, 2.5, 0.8)
    grosse(SE, t_av, 1.0, 0.24, 48.0)
    fort("avance", t_av, "« avance » : accord de fa majeur plein, cymbale (le triomphe)")

    # =============== F : S15, la légende (frisson léger, puis retour de la lumière) ===============
    SF = section("F")
    f0, f1 = s["S15"]
    t_imp = mot("L15", "Impossible")
    t_leg = mot("L15", "légende")
    nappe(SF, [50, 53, 57, 62], f0, t_imp + 0.1, 0.2, 700, 1.0, 0.6)
    basse(SF, 26, f0, 0.6, t_imp - f0 + 0.1, 0.45)
    for j, m in enumerate((81, 84, 82, 76)):
        glock(SF, m, t_leg + 0.35 + 0.55 * j, 0.45, 0.1, -0.4 + 0.3 * j)
    doum(SF, f0 + 0.3, 0.5, 0.14, 62.0)
    doum(SF, f0 + 1.3, 0.35, 0.1, 62.0)
    fort("legende", f0, "S15 : nappe de ré mineur très douce, glockenspiel frileux (la légende)")
    nappe(SF, [53, 57, 60, 65], t_imp - 0.05, f1 + 0.2, 0.2, 1600, 0.25, 0.6)
    basse(SF, 41, t_imp, 0.7, f1 - t_imp, 0.4)
    for j, m in enumerate((79, 84, 88)):
        glock(SF, m, t_imp + 0.08 + 0.1 * j, 0.7, 0.13, 0.1 + 0.2 * j)
    marimba(SF, 77, t_imp + 0.4, 0.5, 0.1, -0.2)
    fort("impossible", t_imp, "« Impossible » : la lumière revient, accord de fa majeur doux")
    t_150b = mot("L15", "1,50")
    glock(SF, 96, t_150b, 0.8, 0.13, 0.3)
    pizz(SF, 53, t_150b + 0.05, 0.6, 0.12)
    cuivre(SF, 65, t_150b + 0.3, 1.6, 0.5, 0.1)

    # =============== G : S16, chaleur de la fin ===============
    SG = section("G")
    g0, g1 = s["S16"]
    g_end = T_FIN
    t_90 = mot("L16", "90")
    t_durc = mot("L16", "durcir")
    t_cont = mot("L16", "continue")
    nappe(SG, [53, 57, 60, 65], g0, g_end, 0.22, 1400, 1.2, 0.8)
    s16 = Sec(g0, g_end, 72)
    chs = ["F", "Dm", "Bb", "C", "F", "Am", "Bb", "F"]
    for k in range(0, s16.nb, 2):
        ch = chs[(k // 2) % len(chs)]
        bm, voic = ACC[ch] if ch in ACC else ACC["F"]
        basse(SG, bm + 12, s16.T(k), 0.6, s16.b * 1.8, 0.34)
        cor(SG, voic[2] + 12, s16.T(k), s16.b * 1.9, 0.55, 0.14)
    for j, m in enumerate((72, 76, 79, 84)):
        glock(SG, m + 12, t_90 + 0.1 * j, 0.5, 0.1, -0.3 + 0.2 * j)
    cor(SG, 69, t_cont, 2.4, 0.6, 0.15)
    cor(SG, 72, t_cont, 2.4, 0.55, 0.12)
    for j, m in enumerate((89, 93, 96, 101)):
        glock(SG, m, t_durc + 0.12 * j, 0.55, 0.11, 0.3 - 0.2 * j)
    fort("durcir", t_durc, "« durcir » : notes de glockenspiel douces qui montent (le béton qui durcit encore)")
    fort("S16", g0, "S16 : chaleur, cor et nappe en fa majeur, tempo lent (72 bpm), fondu à la fin de marque")

    # =============== Rendu : réverbération par section, équilibrage de la sonie, fondu final ===============
    t = np.arange(n) / SR
    FONDU_FIN = 0.35
    fin = np.clip((T_FIN - t) / FONDU_FIN, 0, 1) ** 1.5
    ir_sec = {"A": I["salle"], "B": I["salle"], "C": I["salle"], "D": I["air"], "E": I["salle"], "F": I["salle"], "G": I["salle"]}
    EQ = {k: {"percussions": 6.0, "melodie": 1.0} for k in "ABCDEFG"}
    EQ["B"] = {"percussions": 7.0, "melodie": 1.0}
    CIBLE = {"A": -19.5, "B": -21.0, "C": -23.0, "D": -21.5, "E": -18.5, "F": -24.0, "G": -21.5}
    noms_plans = {"A": "S01", "B": "S02-S04", "C": "S05-S07", "D": "S08-S13", "E": "S14", "F": "S15", "G": "S16"}
    bornes = [("A", "S01 : le hook", (a0, a1), "pédale grave, cuivres sourds en ré mineur, enclume sur « 125 », givre sur « refroidir »"),
              ("B", "S02-S04 : épique et brûlant", (b2[0], b4[1]), "ostinato de basse, tambours graves, enclumes, thème des cuivres, grand coup sur « tunnels » et « dynamite »"),
              ("C", "S05-S07 : le problème", (c5[0], c7[1]), "tension : pédale, battements, dissonance sur « problème », tics de chaleur, crescendo jusqu'à « 125 », claquements de fissures"),
              ("D", "S08-S13 : l'astuce", (d8[0], d13[1]), "malice : pizzicati, marimba, bois, glockenspiel de glace, pompe en rythme, pouce levé"),
              ("E", "S14 : le triomphe", (e0, e1), "cuivres pleins en fa majeur, tambours, cymbales, accords sur « 1935 » et « avance »"),
              ("F", "S15 : la légende", (f0, f1), "frisson léger : nappe sombre et glockenspiel frileux, puis la lumière revient en fa majeur sur « Impossible »"),
              ("G", "S16 : chaleur", (g0, T_FIN), "cor, nappe et glockenspiel doux en fa majeur, fondu sur la fin de marque")]
    rendu = {}
    for nom, Pst in sections.items():
        ir = ir_sec[nom]
        rendu[nom] = {}
        for k in STEMS:
            p = Pst[k]
            if not np.any(p.sec) and not np.any(p.envoi):
                rendu[nom][k] = np.zeros((n, 2))
                continue
            wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
            rendu[nom][k] = (p.sec + wet) * 10 ** (EQ.get(nom, {}).get(k, 0.0) / 20)
    stems = {k: np.zeros((n, 2)) for k in STEMS}
    gains = {}
    for nom, titre, (a, b_), note in bornes:
        mix_s = sum(rendu[nom].values())
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 14.0))
        gains[nom] = round(gdb, 1)
        for k in STEMS:
            stems[k] += rendu[nom][k] * 10 ** (gdb / 20) * fin[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.40 * lp(stems["percussions"], 90, 2)
    for nom, titre, (a, b_), note in bornes:
        info["sections"].append({"nom": nom, "plan": noms_plans[nom], "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    info["tempos_bpm"] = {"S01": sa.bpm, "S02": s2.bpm, "S03": s3.bpm, "S04": s4.bpm, "S05": s5.bpm, "S08": s8.bpm, "S09": s9.bpm,
                          "S10": s10.bpm, "S11": s11.bpm, "S12": s12.bpm, "S13": s13.bpm, "S14": s14.bpm, "S16": s16.bpm}
    return stems, info


# =====================================================================================================
# 11. Principal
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
    M = Minutage(extraire_minutage("--cache" in sys.argv))
    print(f"1. minutage : {M.d['duration']} images ({M.duree:.2f} s)")
    cat = catalogue(M)
    chemin_json = HOO / "sons.json"
    ancien = {}
    if chemin_json.exists():
        try:
            ancien = json.loads(chemin_json.read_text(encoding="utf-8"))
        except Exception:
            ancien = {}
    sortie = {}
    CONTROLE.mkdir(parents=True, exist_ok=True)
    DOSSIER_SON.mkdir(parents=True, exist_ok=True)
    print("2. bruitages")
    lignes_loud = []
    seuls_bruits = None if seulement is None else (seulement - {"musique"})
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        if seuls_bruits is None or nom in seuls_bruits or not chemin.exists():
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
            if not np.all(np.isfinite(x)):
                raise RuntimeError(f"{nom} : valeurs non finies")
            ecrire_wav(chemin, x)
    if seuls_bruits is None or any(nom in seuls_bruits for g in GROUPES for nom in g):
        for groupe in GROUPES:
            mesures = {nom: lufs_m_max(lire_wav(DOSSIER_SON / f"{nom}.wav")) for nom in groupe}
            cible = min(mesures.values())
            for nom, v in mesures.items():
                if v - cible > 0.15:
                    ecrire_wav(DOSSIER_SON / f"{nom}.wav", lire_wav(DOSSIER_SON / f"{nom}.wav"), gain=10 ** ((cible - v) / 20))
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        x = lire_wav(chemin)
        mes = ebur128(chemin)
        entree = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc,
                  "plans": plans, "categorie": categorie,
                  "lufs_m_max": lufs_m_max(x), "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"]}
        extra = json.loads(json.dumps(extra))
        gain_force = extra.pop("gain_db", None)
        entree.update(extra)
        entree["gain_db_conseille"] = gain_force if gain_force is not None else PK.gain_conseille(categorie, entree)
        sortie[nom] = entree
        lignes_loud.append(f"{nom:<26}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
                           f"I {str(entree['lufs_i']):>6}   crête vraie {entree['crete_vraie_dbfs']}   "
                           f"gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) or not (DOSSIER_SON / "musique.wav").exists()
    if faire_musique:
        print("3. musique (composition depuis le minutage + rendu des pistes)")
        stems, info = composer_musique(M)
        mix = sum(stems.values())
        crete = max(np.abs(resample_poly(mix, 4, 1, axis=0)).max(), max(np.abs(s_).max() for s_ in stems.values()))
        g = 10 ** (-1.5 / 20) / crete
        ecrire_wav(DOSSIER_SON / "musique.wav", mix, gain=g)
        for k, s_ in stems.items():
            ecrire_wav(DOSSIER_SON / f"musique_{k}.wav", s_, gain=g)
        sg = {k: stems[k] * g for k in STEMS}
        try:
            P.planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique.png")
        except Exception as e:
            print("   (planche musique non écrite :", str(e)[:120], ")")
        rms = {k: round(float(20 * np.log10(np.sqrt((sg[k] ** 2).mean()) + 1e-12)), 1) for k in STEMS}
        print("   RMS des pistes (dBFS) :", rms, "| gains de section (dB) :", info["gains_section_db"])
        fin_img = int(M.d["fin"]["from"])
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "ré mineur (S01-S07), fa majeur (S08-S16)",
            "tempos_bpm": info["tempos_bpm"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "trous_de_silence": info["trous"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "Le repère `_coupe_musique` recommandé est à l'image coupe_musique_image (= début de la fin de marque) : la musique s'y éteint déjà en fondu de 0,35 s, "
                    "le repère (chapitre C4 : { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' }) la coupe net par sécurité. "
                    "Si timing.ts change : python audio/hoover_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s_["nom"]: lufs_int(xm[int(s_["debut_s"] * SR):int(s_["fin_s"] * SR)]) for s_ in info["sections"]}
    desc_stems = {"percussions": "grosse caisse, tambour, enclumes et tôles, troncs, claquoirs, bois, cymbales",
                  "basse": "basse ronde (pédale grave de ré, pulsation)", "melodie": "pizzicati, marimba, glockenspiel",
                  "nappe": "cuivres sourds, cors, cordes tenues"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo (épique de chantier : cuivres sourds, enclumes et tambours ; tension S05-S07 ; malice S08-S13 ; triomphe S14 ; frisson S15 ; chaleur S16), composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, les temps forts et la coupure.",
        "plans": "S01 à S16 (éteinte à la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-24.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<26}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S16", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<26}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/hoover_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (clac a-b-c, fissure a-b-c, clong a-b, pas a-b, tic a-b, whoosh a-b, pop a-b-c) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (compteur_grimpe*, tics_roulement*) : image = image d'arrivée - round(duree_s * 30)",
                       "coupe_musique": "repère spécial `_coupe_musique` (pas un fichier) : la musique se coupe net à son image ; recommandé = _musique.coupe_musique_image",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_boom', image: motDe('L04', 'dynamite') - im(sons.dynamite_detonation.repere_s.boom), son: 'dynamite_detonation' }];",
                       "regeneration": "python audio/hoover_sons.py --seulement musique   (après un changement de timing.ts)"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        try:
            P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
        except Exception as e:
            print("   (planche non écrite :", str(e)[:100], ")")
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
