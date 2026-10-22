"""Bibliothèque sonore + musique de la vidéo « les castors parachutés » (série ANIMAUX, ≈ 42 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en
ligne. Les outils, instruments, mesures et quelques sons (ding, tics de compteur, tampon, whoosh, éclaboussure, arbre
qui tombe) sont IMPORTÉS de audio/pyramide_sons.py et audio/barrage_sons.py : ce script n'ajoute que ce qui manque
(avion, toile, caisse, mule, castor, hangar, vallée, musique de comédie d'aventure).

Relancer (depuis la racine du projet) :
    python audio/parachute_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/parachute_sons.py --sans-musique         # bruitages seulement (la musique existante est gardée)
    python audio/parachute_sons.py --seulement musique    # ne refait QUE la musique (après un changement de minutage)
    python audio/parachute_sons.py --seulement caisse_clac_a,braiment_mule   # ne refait que ces sons
    python audio/parachute_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/parachute/son/*.wav (48 kHz, 16 bits, stéréo ; crête des bruitages à -1 dBFS : le niveau se règle
    au mixage avec gain_db_conseille) ;
  - src/blocs/parachute/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clés "_musique", "_info" ;
  - contrôles : out/blocs/parachute/son_controle/ (planches forme d'onde + spectrogramme, loudness.txt).

Le minutage vient de audio/parachute_cues.ts (esbuild + node). La musique suit les repères sonores des chapitres
(CUES_Cn) quand ils existent (avion_passage, ding_final), sinon les mots de la voix : après un changement de minutage
ou de repères, relancer avec --seulement musique.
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
import barrage_sons as B  # noqa: E402
import pyramide_sons as P  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, VOYELLES, Minutage, Piste, STEMS, Grille, ancres, bp, boucler, bruit_forme, clic_bois, cloche, ebur128,
    ecrire_wav, env_exp, fondu, goutte, grain, hp, i_basse, i_cor, i_glock, i_harpe, i_marimba, i_nappe, i_pizz,
    irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_doum, p_grosse, p_shaker,
    p_tek, p_woodblock, pan_g, poser, poser_st, reso, reverb, st, tt, voyelle,
)

PARACHUTE = PROJET / "src" / "blocs" / "parachute"
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "parachute" / "son"
REL_SON = "blocs/parachute/son"
CONTROLE = PROJET / "out" / "blocs" / "parachute" / "son_controle"
TMP = PROJET / "out" / "blocs" / "parachute" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON            # les planches de contrôle de pyramide_sons lisent ce dossier


# =====================================================================================================
# 1. Minutage (audio/parachute_cues.ts -> JSON)
# =====================================================================================================
def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    bundle = TMP / "cues_sons.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "parachute_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
           f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "svg", "wav", "mp3", "woff", "woff2", "ttf")]
    try:
        r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace",
                           timeout=300)
        if r.returncode != 0:
            raise RuntimeError("esbuild a échoué : " + (r.stderr or r.stdout)[-1200:])
        r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=300)
        m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
        if not m:
            raise RuntimeError("node n'a pas imprimé le JSON : " + (r.stderr or r.stdout)[-1200:])
        data = json.loads(m.group(1))
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:  # repli : dernier minutage valide
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


# =====================================================================================================
# 2. L'avion et l'air
# =====================================================================================================
def s_avion_passage(d=5.2, tp=2.3):
    """Bimoteur à hélices des années 40 qui passe au-dessus (5,2 s) : deux moteurs légèrement désaccordés (le
    battement fait le ronronnement), effet Doppler (la hauteur chute d'environ six demi-tons entre l'approche et l'éloignement), le son s'éclaircit et
    enfle en approchant, glisse de gauche à droite. Le passage (le plus fort, le plus grave) est à 2,3 s."""
    I = irs()
    t = tt(d)
    n = len(t)
    v, h, c = 62.0, 42.0, 340.0
    x = v * (t - tp)
    ray = np.sqrt(x * x + h * h)
    fac = 1.0 / (1.0 + v * x / ray / c)
    amp = (h / ray) ** 1.05
    fc = 650 + 3200 * (h / ray) ** 1.6
    jit = 1 + 0.006 * (lent(d, 6, 801)[:n] - 0.5)
    y = np.zeros(n)
    for fb, seed in ((86.0, 0.0), (86.0 * 1.031, 1.7)):
        f = fb * fac * jit
        ph = 2 * np.pi * np.cumsum(f) / SR
        m = np.zeros(n)
        for k in range(1, 27):
            m += np.sin(k * ph + 0.9 * k * k + seed) / k ** 0.75 / (1 + (k * f / fc) ** 2.2)
        y += m * (1 + 0.18 * np.sin(ph * 0.5 + seed))          # le cycle d'allumage
    r = np.random.default_rng(802)
    y = nrm(y) + 0.35 * nrm(bp(r.standard_normal(n), 120, 1100) * (0.6 + 0.4 * lent(d, 9, 803)[:n]))
    y *= amp
    pan = np.clip(x / (3.5 * h), -1, 1) * 0.75
    gl, gr = pan_g(pan)
    out = st(y * gl, y * gr)
    out = reverb(out, I["air"], 0.1)[:n]
    return fondu(out, 0.4, 0.5)


def s_avion_loin(d=6.0):
    """Moteurs d'avion LOINTAINS en boucle parfaite (6 s) : deux moteurs désaccordés dont seules les basses
    parviennent jusqu'ici, très légère houle. Fond du plan en plein ciel. Fréquences entières par seconde de
    boucle : la boucle est sans couture."""
    I = irs()
    n = int(round(d * SR))
    t = np.arange(n) / SR
    y = np.zeros(n)
    for fb, ph0 in ((90.0, 0.0), (93.0, 1.9)):
        m = np.zeros(n)
        for k in range(1, 15):
            m += np.sin(2 * np.pi * k * fb * t + 0.9 * k * k + ph0) / k ** 0.9 / (1 + (k * fb / 650) ** 2.4)
        y += m * (1 + 0.18 * np.sin(2 * np.pi * fb * t * 0.5 + ph0))
    y = y * (1 + 0.1 * np.sin(2 * np.pi * (2 / d) * t))
    r = np.random.default_rng(805)
    bruit = boucler(bp(r.standard_normal(n + int(0.6 * SR)), 100, 700), 0.6)
    y = nrm(y) + 0.3 * nrm(bruit)
    return reverb(mono_st(y * 0.5), I["loin"], 0.3)[:n]


def s_vent_chute(d=8.0):
    """Vent de chute libre en boucle (8 s) : souffle plus vif et plus aigu que le vent du plateau, deux sifflements
    qui dérivent, pas de sable. Fond de S01 et S11 sous la voix."""
    return boucler(P.vent(d + 0.6, 820, souffle_fc=1500, sifflets=((900, 1300, 0.5), (1800, 2400, 0.28)), sable=0.0,
                          rafales=0.5), 0.6)


# =====================================================================================================
# 3. La toile
# =====================================================================================================
def s_toile_pop():
    """Le parachute s'ouvre : « pop » feutré (coup d'air sourd qui retombe de 135 à 40 Hz + souffle) suivi d'un
    frémissement de toile qui se tend. Début du « pop » à 0,0 s."""
    I = irs()
    r = np.random.default_rng(810)
    d = 1.1
    t = tt(d)
    n = len(t)
    thump = np.sin(2 * np.pi * np.cumsum(40 + 95 * np.exp(-t / 0.04)) / SR) * env_exp(t, 0.004, 0.11)
    air = nrm(bp(r.standard_normal(n), 120, 1800) * env_exp(t, 0.006, 0.07))
    fremit = bp(r.standard_normal(n), 500, 3500) * grain(r, n, 0.6, 300) * env_exp(np.maximum(t - 0.04, 0), 0.02, 0.25)
    fremit *= (t > 0.04)
    x = 1.0 * nrm(thump) + 0.9 * air + 0.45 * nrm(fremit)
    return fondu(reverb(nrm(lp(x, 2800)), I["air"], 0.1)[:n], 0.0008, 0.15)


def s_toile_claque():
    """La toile claque dans le vent : six claquements qui s'espacent et faiblissent (0,0 / 0,17 / 0,34 / 0,53 / 0,72
    / 0,95 s) sur un frémissement continu. Premier claquement à 0,0 s."""
    I = irs()
    r = np.random.default_rng(812)
    d = 1.5
    t = tt(d)
    n = len(t)
    x = np.zeros(n)
    ts = [0.0, 0.17, 0.34, 0.53, 0.72, 0.95]
    gs = [1.0, 0.8, 0.9, 0.6, 0.5, 0.35]
    for t0, g in zip(ts, gs):
        te = tt(0.16)
        claque = bp(r.standard_normal(len(te)), 700, 5000) * env_exp(te, 0.0004, 0.012)
        corps = np.sin(2 * np.pi * (190 + 70 * np.exp(-te / 0.02)) * te) * env_exp(te, 0.001, 0.035)
        fouet = bp(r.standard_normal(len(te)), 2500, 7000) * env_exp(te, 0.0003, 0.006)
        poser(x, nrm(claque) + 0.7 * nrm(corps) + 0.5 * nrm(fouet), t0 + r.normal(0, 0.006), g)
    fr = bp(r.standard_normal(n), 400, 3000) * grain(r, n, 0.55, 250) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * t)) \
        * np.exp(-t / 0.9) * np.clip(t / 0.03, 0, 1)
    x += 0.35 * nrm(fr)
    return fondu(reverb(nrm(x), I["air"], 0.1)[:n], 0.0004, 0.2)


def s_toile_affaisse():
    """La toile s'affaisse sur l'herbe : l'air s'échappe en un long soupir qui s'assombrit (2200 -> 260 Hz) et deux
    ou trois plis qui retombent (0,3 / 0,9 / 1,5 s). Durée 2,4 s."""
    I = irs()
    r = np.random.default_rng(814)
    d = 2.4

    def g(tm, f):
        fc = 2200 * np.exp(-tm / 0.9) + 260
        a = (1 - np.exp(-tm / 0.08)) * np.exp(-tm / 0.85)
        return a * np.exp(-0.5 * (np.log2(f / fc) / 1.0) ** 2) * (f > 70)
    L, R = bruit_forme(d, g, 814), bruit_forme(d, g, 815)
    y = st(L, R)
    y /= np.abs(y).max() + 1e-9
    for t0, gg in ((0.3, 0.5), (0.9, 0.4), (1.5, 0.3)):
        te = tt(0.3)
        pli = bp(r.standard_normal(len(te)), 300, 2200) * env_exp(te, 0.02, 0.07) + \
            0.6 * np.sin(2 * np.pi * 85 * te) * env_exp(te, 0.01, 0.06)
        poser_st(y[:, 0], y[:, 1], nrm(pli) * 0.35, t0, gg, r.uniform(-0.4, 0.4))
    return fondu(reverb(y, I["air"], 0.1)[: int(d * SR)], 0.01, 0.4)


# =====================================================================================================
# 4. La caisse
# =====================================================================================================
def s_caisse_sol_herbe():
    """La caisse touche l'herbe : coup sourd de bois qui s'enfonce (140 Hz), herbe écrasée, petit rebond feutré
    à 0,16 s. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(820)
    d = 1.0
    t = tt(d)
    n = len(t)
    sourd = np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-t / 0.03)) / SR) * env_exp(t, 0.002, 0.1)
    bois = modes_amortis(r, t, [(140, 1.0, 0.06), (320, 0.7, 0.04), (680, 0.4, 0.02)], flou=0.5)
    herbe = bp(r.standard_normal(n), 2000, 7000) * grain(r, n, 0.5, 900) * env_exp(t, 0.004, 0.18)
    sol = lp(r.standard_normal(n), 600) * env_exp(t, 0.001, 0.05)
    x = 1.0 * nrm(sourd) + 0.8 * nrm(bois) + 0.5 * nrm(herbe) + 0.5 * nrm(sol)
    rebond = 0.3 * nrm(modes_amortis(r, tt(0.3), [(140, 1.0, 0.05), (320, 0.6, 0.03)], flou=0.4))
    poser(x, rebond, 0.16)
    return fondu(reverb(nrm(x), I["air"], 0.1)[:n], 0.0005, 0.25)


def s_caisse_sol_table():
    """La caisse se pose sur la table du plan technique : bois sur bois, plus sec et plus clair que l'herbe, petit
    rebond à 0,11 s. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(822)
    d = 0.9
    t = tt(d)
    n = len(t)
    bois = modes_amortis(r, t, [(180, 1.0, 0.05), (430, 0.8, 0.03), (900, 0.5, 0.02), (1500, 0.3, 0.012)], flou=0.6)
    table = np.sin(2 * np.pi * np.cumsum(110 + 60 * np.exp(-t / 0.02)) / SR) * env_exp(t, 0.002, 0.07)
    clic = bp(r.standard_normal(n), 800, 4500) * env_exp(t, 0.0003, 0.006)
    x = 1.0 * nrm(bois) + 0.6 * nrm(table) + 0.6 * nrm(clic)
    poser(x, 0.35 * nrm(modes_amortis(r, tt(0.3), [(190, 1.0, 0.04), (470, 0.6, 0.02)], flou=0.4)), 0.11)
    return fondu(reverb(nrm(x), I["studio"], 0.1)[:n], 0.0004, 0.2)


def s_clac(graine, k=1.0):
    """LE « CLAC » (leitmotiv) : la caisse s'ouvre. Les sangles lâchent (tic, 0,0 s), les deux moitiés de bois
    claquent d'un coup (0,011 s), la charnière rebondit deux fois (0,085 et 0,14 s). Sec, net, court. Impact à
    0,011 s ; `k` change la hauteur du bois (prises a / b / c)."""
    I = irs()
    r = np.random.default_rng(graine)
    d = 0.6
    x = np.zeros(int(d * SR))
    poser(x, clic_bois(r, 2600 * k, 5400 * k, 0.004, 0.03) * 0.5, 0.0)
    te = tt(0.25)
    planches = nrm(modes_amortis(r, te, [(560 * k, 1.0, 0.03), (1250 * k, 0.8, 0.02), (2300 * k, 0.5, 0.012),
                                          (3700 * k, 0.3, 0.007)], glisse=0.02, flou=0.8))
    claque = nrm(bp(r.standard_normal(len(te)), 900, 5500) * env_exp(te, 0.0002, 0.006))
    corps = nrm(np.sin(2 * np.pi * 165 * k * te) * env_exp(te, 0.001, 0.035))
    poser(x, planches, 0.011, 1.0)
    poser(x, claque, 0.011, 0.8)
    poser(x, corps, 0.011, 0.6)
    poser(x, nrm(modes_amortis(r, tt(0.15), [(700 * k, 1.0, 0.015), (1500 * k, 0.6, 0.01)], flou=0.6)), 0.085, 0.35)
    poser(x, nrm(modes_amortis(r, tt(0.12), [(820 * k, 1.0, 0.012), (1700 * k, 0.6, 0.008)], flou=0.6)), 0.14, 0.15)
    return fondu(reverb(nrm(x), I["air"], 0.07)[: len(x)], 0.0002, 0.1)


# =====================================================================================================
# 5. La mule
# =====================================================================================================
def sabot(r, g=1.0, sec=1.0):
    """Un sabot sur un sentier de pierre : claquement de corne, choc sourd, gravier."""
    u = r.uniform(0.94, 1.08)
    corne = nrm(clic_bois(r, 1100 * u, 2600 * u, 0.012, 0.1))
    t = tt(len(corne) / SR)
    sourd = np.sin(2 * np.pi * np.cumsum(120 * u + 60 * np.exp(-t / 0.01)) / SR) * env_exp(t, 0.001, 0.03)
    gravier = bp(r.standard_normal(len(t)), 1500, 6000) * grain(r, len(t), 0.5, 2000) * env_exp(t, 0.001, 0.03)
    return nrm(sec * corne + 0.7 * nrm(sourd) + 0.3 * nrm(gravier)) * g


def s_pas_mule():
    """Pas de mule chargée de deux caisses, au pas (2,6 s, deux foulées de 1,1 s) : « clop-clop… clop-clop »
    (l'antérieur puis le postérieur de très près), caisses de bois qui s'entrechoquent sur le bât, petit
    grelot du harnais. Premier sabot à 0,0 s ; les sabots tombent à 0,0 / 0,2 / 0,55 / 0,75 s + 1,1 s."""
    I = irs()
    r = np.random.default_rng(830)
    d = 2.6
    L, R = np.zeros(int(d * SR)), np.zeros(int(d * SR))
    for k in range(2):
        for i, (dt, g, pan) in enumerate(((0.0, 1.0, -0.15), (0.2, 0.8, 0.15), (0.55, 0.95, 0.1), (0.75, 0.75, -0.1))):
            poser_st(L, R, sabot(r, g), k * 1.1 + dt + r.normal(0, 0.004), 1.0, pan)
        for dt in (0.1, 0.65):
            poser_st(L, R, clic_bois(r, 380, 860, 0.03, 0.12) * 0.22, k * 1.1 + dt, 1.0, r.uniform(-0.3, 0.3))
        poser_st(L, R, cloche(3100, 0.35, 0.05, r, ((1.0, 1.0, 1.0), (2.3, 0.4, 0.5))) * 0.04, k * 1.1 + 0.3, 1.0, 0.3)
    y = reverb(st(L, R), I["air"], 0.1)[: len(L)]
    return fondu(y, 0.001, 0.2)


def s_braiment_mule():
    """Braiment BREF et comique (1,0 s) : « hi- » qui monte en rauque (0,0-0,3 s, inspiration), « -han » qui
    retombe en grondant (0,27-0,8 s), voix rugueuse (modulation 38 Hz). Début à 0,0 s."""
    I = irs()
    r = np.random.default_rng(832)
    hee = voyelle(r, "i", 0.3, 330, 640, 1.1, h=0.02, souffle=0.2, rauque=0.7, attaque=0.02, relache=0.04, vers="an")
    haw = voyelle(r, "a", 0.55, 560, 290, 1.0, h=0.02, souffle=0.2, rauque=0.8, attaque=0.03, relache=0.14, vers="o")
    n = int(1.05 * SR)
    x = np.zeros(n)
    poser(x, hee, 0.0, 0.8)
    poser(x, haw, 0.27, 1.0)
    t = tt(1.05)
    x *= 1 + 0.45 * np.sin(2 * np.pi * 38 * t)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.1)[:n], 0.004, 0.12)


def s_ruade():
    """Ruade : « pff » de naseau (0,0 s), fouet de la patte (0,02-0,14 s), choc dans les caisses à 0,14 s,
    cliquetis de bois qui retombe. Impact à 0,14 s."""
    I = irs()
    r = np.random.default_rng(834)
    d = 1.0
    n = int(d * SR)
    x = np.zeros(n)
    poser(x, voyelle(r, "eu", 0.16, 150, 110, 1.0, h=0.04, souffle=0.3, rauque=0.5, relache=0.05) * 0.35, 0.0)

    def g(tm, f):
        p = np.clip(tm / 0.12, 0, 1)
        return (p ** 1.3) * (tm < 0.12) * np.exp(-0.5 * (np.log2(f / (250 + 1200 * p)) / 1.0) ** 2)
    poser(x, nrm(bruit_forme(0.12, g, 835)), 0.02, 0.55)
    te = tt(0.8)
    choc = nrm(np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-te / 0.02)) / SR) * env_exp(te, 0.002, 0.12))
    bois = nrm(modes_amortis(r, te, [(220, 1.0, 0.07), (480, 0.8, 0.045), (1050, 0.5, 0.025)], flou=0.6))
    poser(x, choc, 0.14, 1.0)
    poser(x, bois, 0.14, 0.9)
    for dt, gg in ((0.2, 0.5), (0.27, 0.4), (0.38, 0.3), (0.5, 0.2)):
        poser(x, clic_bois(r, r.uniform(300, 600), r.uniform(900, 1700), 0.03, 0.1) * 0.3, 0.14 + dt, gg)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.1)[:n], 0.001, 0.25)


def s_galop_eloigne():
    """Galop de mule qui s'éloigne (3,4 s) : foulée de 0,4 s en trois temps (« da-da-DA… »), de plus en plus
    faible et sourd (filtre qui se ferme de 6 kHz à 700 Hz), en glissant vers la droite. Premier sabot à 0,0 s."""
    I = irs()
    r = np.random.default_rng(836)
    d = 3.4
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    k = 0
    while k * 0.4 < d - 0.3:
        p = k * 0.4 / d
        dist = np.exp(-2.8 * p)
        fc = 700 + 5300 * (1 - p) ** 2
        for dt, g in ((0.0, 0.8), (0.1, 0.9), (0.2, 1.0)):
            s = lp(sabot(r, g), fc)
            poser_st(L, R, s, k * 0.4 + dt + r.normal(0, 0.004), dist, -0.2 + 0.9 * p)
        k += 1
    y = reverb(st(L, R), I["loin"], 0.2 + 0.2)[:n]
    return fondu(y, 0.001, 0.5)


# =====================================================================================================
# 6. Les castors
# =====================================================================================================
def souffle_formants(r, d, f1, f2, g=1.0, h=0.0):
    t = tt(d)
    b = r.standard_normal(len(t))
    y = reso(b, f1, 5) + 0.7 * reso(b, f2, 6) + 0.25 * hp(b, 3500)
    return nrm(y) * np.sin(np.pi * t / d) ** 1.2 * g


def s_halete_castor():
    """Castor qui halète de chaleur (1,8 s) : quatre cycles de 0,44 s, « haah » (expiration, 0,22 s) puis une
    inspiration plus faible et plus claire. Expirations à 0,0 / 0,44 / 0,88 / 1,32 s."""
    I = irs()
    r = np.random.default_rng(840)
    d = 1.8
    n = int(d * SR)
    x = np.zeros(n)
    for c in range(4):
        t0 = c * 0.44
        poser(x, souffle_formants(r, 0.22, 900 * r.uniform(0.93, 1.07), 2600, 1.0), t0, 1.0 - 0.08 * c)
        poser(x, souffle_formants(r, 0.16, 1400, 3300, 1.0), t0 + 0.25, 0.45)
        poser(x, voyelle(r, "a", 0.16, 260, 230, 1.5, h=0.03, souffle=0.4, rauque=0.1, attaque=0.04) * 0.1, t0 + 0.01, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.08)[:n], 0.005, 0.25)


def s_soupir_castor():
    """Petit soupir de castor blasé (1,5 s) : souffle long qui s'éteint, la voix à peine esquissée au début (un
    « hhmm » qui descend). Début à 0,0 s."""
    I = irs()
    r = np.random.default_rng(842)
    d = 1.5
    n = int(d * SR)
    t = tt(d)

    def g(tm, f):
        f1 = 800 - 300 * np.clip(tm / 1.1, 0, 1)
        a = (1 - np.exp(-tm / 0.1)) * np.exp(-tm / 0.55)
        return a * (np.exp(-0.5 * (np.log2(f / f1) / 0.5) ** 2) + 0.4 * np.exp(-0.5 * (np.log2(f / 2500) / 0.6) ** 2)) * (f > 120)
    souffle = nrm(bruit_forme(d, g, 842))
    voix = voyelle(r, "a", 1.0, 210, 150, 1.3, h=0.3, souffle=0.6, rauque=0.05, attaque=0.15, relache=0.5, vers="o")
    x = souffle.copy()
    poser(x, voix, 0.05, 0.28)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.08)[:n], 0.01, 0.3)


def couin(r, d, f_a, f_pic, f_b, voy="i", ech=1.6, rauque=0.1):
    """Petit cri aigu d'un animal : source glottale à hauteur pilotée (montée vers le pic puis retombée) filtrée
    par les formants d'une voyelle claire dilatée."""
    n = int(round(d * SR))
    t = np.arange(n) / SR
    u = t / d
    f0 = np.interp(u, [0, 0.35, 1.0], [f_a, f_pic, f_b]) * (1 + 0.012 * lp(r.standard_normal(n), 60) / 0.3)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    K = int(min(30, 6500 / max(f_a, f_pic, f_b)))
    src = sum(np.sin(k * ph) / k ** 1.1 for k in range(1, K + 1))
    src *= 1 + rauque * np.sin(ph / 2 + 1.0)
    env = np.clip(t / 0.01, 0, 1) * np.clip((d - t) / 0.06, 0, 1)
    exc = src / (np.abs(src).max() + 1e-9) * env + 0.05 * hp(r.standard_normal(n), 3000) * env
    y = sum(g * reso(exc, F * ech, max(2.0, F / Bw)) for F, Bw, g in VOYELLES[voy])
    return nrm(lp(y, 8000))


def s_cri_castor():
    """Cri BREF de castor surpris (« iip ! », 0,45 s) : monte à 1 900 Hz en 0,12 s puis retombe, suivi d'un petit
    « ip » plus faible à 0,3 s. Début à 0,0 s."""
    I = irs()
    r = np.random.default_rng(844)
    n = int(0.6 * SR)
    x = np.zeros(n)
    poser(x, couin(r, 0.3, 900, 1900, 1200), 0.0, 1.0)
    poser(x, couin(r, 0.14, 1000, 1500, 1100), 0.3, 0.45)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.08)[:n], 0.002, 0.08)


# =====================================================================================================
# 7. L'eau
# =====================================================================================================
def s_clapotis(d=6.0):
    """Clapotis tranquille du lac contre le chalet (boucle de 6 s) : vaguelettes, bulles, filet d'eau."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        r = np.random.default_rng(850 + c)
        buf += bp(r.standard_normal(n), 140, 800) * (0.35 + 0.65 * lent(D, 0.5, 860 + c)) * 0.2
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
    return boucler(reverb(st(L, R), I["air"], 0.12)[:n], 0.6)


def s_eau_monte(d=3.2):
    """L'eau monte autour du chalet (3,2 s) : le souffle de l'eau enfle, les bulles s'accélèrent (5 -> 22 par
    seconde) et leur hauteur monte (la cavité se remplit), « gloups » graves espacés."""
    I = irs()
    r = np.random.default_rng(852)
    n = int(d * SR)
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    niv = 0.25 + 0.75 * (t / d) ** 1.2
    for c, buf in enumerate((L, R)):
        buf += bp(np.random.default_rng(853 + c).standard_normal(n), 250, 2000) * niv * (0.7 + 0.3 * lent(d, 3, 855 + c)) * 0.35
    tc = 0.05
    while tc < d - 0.15:
        p = tc / d
        poser_st(L, R, goutte(r, r.uniform(350, 800) * (1 + 0.9 * p), r.uniform(0.01, 0.03), r.uniform(0.5, 1.3), 0.06),
                 tc, r.uniform(0.15, 0.5) * (0.5 + p), r.uniform(-0.7, 0.7))
        tc += r.exponential(1 / (5 + 17 * p)) + 0.01
    for t0 in (0.4, 1.3, 2.1, 2.8):
        poser_st(L, R, goutte(r, r.uniform(140, 220), 0.04, 0.7, 0.14) * 0.9, t0, 1.0, r.uniform(-0.3, 0.3))
    return fondu(reverb(st(L, R), I["air"], 0.15)[:n], 0.01, 0.35)


# =====================================================================================================
# 8. Le hangar et le tas de tissu
# =====================================================================================================
def s_tas_tissu():
    """Le tas de parachutes dégringole sur le garde (1,9 s) : gros « whoump » de tissu qui s'effondre (0,0 s), puis
    des paquets qui roulent et tombent (0,13 / 0,31 / 0,5 / 0,8 / 1,1 s), frottement de toile sur toile."""
    I = irs()
    r = np.random.default_rng(860)
    d = 1.9
    n = int(d * SR)
    t = tt(d)
    x = np.zeros(n)
    for t0, g, f in ((0.0, 1.0, 75), (0.13, 0.7, 90), (0.31, 0.75, 70), (0.5, 0.55, 95), (0.8, 0.4, 80), (1.1, 0.28, 90)):
        te = tt(0.4)
        sourd = np.sin(2 * np.pi * np.cumsum(f * 0.6 + f * np.exp(-te / 0.04)) / SR) * env_exp(te, 0.006, 0.09)
        tissu = lp(r.standard_normal(len(te)), 900) * env_exp(te, 0.004, 0.08)
        poser(x, nrm(sourd) + 0.8 * nrm(tissu), t0 + r.normal(0, 0.005), g)
    froisse = bp(r.standard_normal(n), 600, 5000) * grain(r, n, 0.55, 280) * env_exp(t, 0.03, 0.55)
    x += 0.5 * nrm(froisse)
    def g(tm, f):
        return np.exp(-0.5 * (np.log2(f / (700 + 500 * tm)) / 1.2) ** 2) * np.exp(-tm / 0.5) * np.clip(tm / 0.1, 0, 1)
    x += 0.4 * nrm(bruit_forme(d, g, 861))
    return fondu(reverb(nrm(x), I["salle"], 0.12)[:n], 0.0005, 0.3)


def s_porte_hangar():
    """Porte coulissante de hangar (2,6 s) : roulement des galets sur le rail (0,0-2,0 s, grondement à 6 Hz),
    grincement du métal, puis butée : choc métallique et résonance du hangar à 2,0 s."""
    I = irs()
    r = np.random.default_rng(862)
    d = 2.6
    n = int(d * SR)
    t = tt(d)
    mouv = np.clip(t / 0.15, 0, 1) * np.clip((2.0 - t) / 0.25, 0, 1)
    roul = lp(r.standard_normal(n), 380) * (0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(5 + 2.5 * np.clip(t / 2, 0, 1)) / SR) ** 2)
    rail = bp(r.standard_normal(n), 900, 3500) * grain(r, n, 0.6, 400) * 0.3
    x = (nrm(roul) * 1.0 + nrm(rail) * 0.5) * mouv
    gr = P.grincement(r, 1.9, 5.0, 8.0) if hasattr(P, "grincement") else np.zeros(int(1.9 * SR))
    poser(x, nrm(gr) * 0.45 * np.clip(tt(len(gr) / SR) / 0.3, 0, 1), 0.1)
    tb = tt(0.9)
    butee = nrm(modes_amortis(r, tb, [(180, 1.0, 0.18), (410, 0.8, 0.12), (850, 0.6, 0.08), (1700, 0.3, 0.05)], flou=0.5))
    butee += 0.8 * nrm(np.sin(2 * np.pi * np.cumsum(70 + 80 * np.exp(-tb / 0.03)) / SR) * env_exp(tb, 0.002, 0.12))
    poser(x, nrm(butee), 2.0, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["salle"], 0.18)[:n], 0.02, 0.3)


# =====================================================================================================
# 9. Habillage : dings, tics, tampon, whoosh
# =====================================================================================================
def s_ding_idee():
    """« Ding » d'idée (l'ampoule s'allume) : deux cloches claires, sol6 à 0,0 s puis ré7 à 0,11 s, avec un reflet
    cristallin ; plus léger et plus pétillant que le ding de la pyramide."""
    I = irs()
    r = np.random.default_rng(870)
    d = 1.7
    x = np.zeros(int(d * SR))
    poser(x, cloche(1568.0, 1.2, 0.35, r), 0.0, 0.8)
    poser(x, cloche(2349.3, 1.6, 0.5, r), 0.11, 1.0)
    poser(x, cloche(4698.6, 0.5, 0.12, r, ((1.0, 1.0, 1.0),)), 0.115, 0.1)
    return fondu(reverb(x, I["studio"], 0.2)[: len(x)], 0.0003, 0.4)


def s_ding_final():
    """« Ding » final du compteur (76 / « 75 SUR 76 ») : la6 plein et long avec sa quinte (mi7) un rien plus bas,
    qui s'épanouit 2,2 s. Frappe à 0,0 s."""
    I = irs()
    r = np.random.default_rng(872)
    d = 2.4
    x = np.zeros(int(d * SR))
    poser(x, cloche(1760.0, 2.2, 0.7, r), 0.0, 1.0)
    poser(x, cloche(2637.0, 1.8, 0.45, r), 0.0, 0.42)
    return fondu(reverb(x, I["salle"], 0.22)[: len(x)], 0.0003, 0.5)


def s_whoosh_coupe(graine, f_bas, f_haut, d):
    """Whoosh de coupe entre deux plans : bond élastique de la caméra (celui de la pyramide), un rien plus long."""
    return P.s_whoosh_bond(graine, f_bas, f_haut, d)


def s_arbre_ronge_loin():
    """Arbre rongé qui tombe AU LOIN (S10, fond de vallée) : l'arbre du barrage, privé de ses premiers grincements,
    assombri (coupé à 1,6 kHz) et noyé dans un grand écho ; craquement à 0,5 s, impact à 2,0 s."""
    I = irs()
    x = B.s_arbre_chute()[int(1.2 * SR):]
    x = lp(x, 1600) * 0.8
    y = reverb(x, I["loin"], 0.5)
    return fondu(y, 0.05, 0.8)


def s_plouf():
    """Un castor plonge à l'eau (éclaboussure du barrage, 1,8 s). Impact à 0,0 s."""
    return B.s_eclaboussure()


# =====================================================================================================
# 10. Ambiance de vallée
# =====================================================================================================
def chant_oiseau(r, kind):
    if kind == "trille":
        notes = [(0.07 * i, 0.045, 4300 + 60 * i, 5300) for i in range(int(r.integers(6, 11)))]
    elif kind == "sifflet":
        notes = [(0.0, 0.4, 3300, 2900), (0.5, 0.4, 2700, 2250)]
    else:
        notes = [(0.0, 0.07, 5500, 6600), (0.1, 0.06, 5700, 6800)]
    fin = max(a + du for a, du, _, _ in notes)
    out = np.zeros(int((fin + 0.05) * SR))
    for a, du, f0, f1 in notes:
        tn = tt(du)
        f = f0 + (f1 - f0) * (tn / du)
        poser(out, np.sin(2 * np.pi * np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * 7 * tn))) / SR) * np.sin(np.pi * tn / du) ** 0.8, a)
    return out


def s_ambiance_vallee(d=16.0):
    """Ambiance de vallée de montagne en été (boucle de 16 s) : ruisseau (souffle clair + bulles), vent dans les
    sapins, oiseaux (trilles, sifflets, petits cris) lointains, bourdon d'insectes très bas."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    L, R = np.zeros(n), np.zeros(n)
    rafale = 0.3 + 0.7 * lent(D, 0.15, 880)

    def g(tm, f):
        return (f > 300) * (f < 4800) * np.exp(-0.5 * (np.log2(f / 1500) / 1.4) ** 2)
    for c, buf in enumerate((L, R)):
        r = np.random.default_rng(881 + c)
        buf += nrm(bruit_forme(D, g, 884 + c))[:n] * (0.65 + 0.35 * lent(D, 3, 887 + c)) * 0.2
        buf += lp(r.standard_normal(n), 380) * rafale * 0.1
        buf += bp(r.standard_normal(n), 900, 2200) * rafale ** 2 * 0.03
        t0 = r.uniform(0.2, 1.0)
        while t0 < D - 0.1:
            poser(buf, goutte(r, r.uniform(500, 1400), 0.01, 0.8, 0.05), t0, r.uniform(0.04, 0.12))
            t0 += r.exponential(0.25) + 0.05
    ob_L, ob_R = np.zeros(n), np.zeros(n)
    rb = np.random.default_rng(890)
    for _ in range(15):
        t0 = rb.uniform(0.4, D - 2.5)
        kind = ("trille", "sifflet", "pit")[int(rb.integers(0, 3))]
        poser_st(ob_L, ob_R, chant_oiseau(rb, kind) * rb.uniform(0.02, 0.05), t0, 1.0, rb.uniform(-0.8, 0.8))
    ob = reverb(st(ob_L, ob_R), I["loin"], 0.45)[:n]
    t = tt(D)
    insectes = bp(np.random.default_rng(895).standard_normal(n), 180, 260) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t)) * 0.025
    return boucler(st(L + insectes, R + insectes) + ob, 0.8)


# =====================================================================================================
# 11. Catalogue des bruitages
# =====================================================================================================
def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    return {
        # --- l'avion et l'air ---
        "avion_passage": (s_avion_passage, "Bimoteur à hélices (années 40) qui passe au-dessus : deux moteurs désaccordés, effet Doppler, il enfle, passe de gauche à droite et s'éloigne (5,2 s). Le passage, le plus fort et le plus grave, est à 2,3 s.", "S01 « depuis un avion » (caler 2,3 s sur le passage de l'avion dans le cadre)", "bruitage", {"repere_s": {"passage": 2.3}}),
        "avion_loin": (s_avion_loin, "Moteurs d'avion lointains, boucle parfaite de 6 s : ronron grave sans aigus. Fond des plans en plein ciel, sous la voix.", "S01, S02 (fond, quand l'avion est loin) ; fin de S11 très bas", "ambiance", B_),
        "vent_chute": (s_vent_chute, "Vent de chute libre, boucle de 8 s : souffle vif, deux sifflements qui dérivent, sans sable.", "S01, S11 (fond du ciel, sous la voix)", "ambiance", B_),
        # --- la toile ---
        "toile_pop": (s_toile_pop, "Le parachute s'ouvre : « pop » feutré (coup d'air sourd + frémissement de toile qui se tend). Début à 0,0 s.", "S01 parachutes qui s'ouvrent derrière l'avion (« pop, pop »), S02, S11", "bruitage", {}),
        "toile_claque": (s_toile_claque, "La toile claque dans le vent : six claquements qui s'espacent et faiblissent (0,0 / 0,17 / 0,34 / 0,53 / 0,72 / 0,95 s) sur un frémissement.", "S01, S02, S11 (parachute qui se gonfle ou ballotte)", "bruitage", {"repere_s": {"claques": [0.0, 0.17, 0.34, 0.53, 0.72, 0.95]}}),
        "toile_affaisse": (s_toile_affaisse, "La toile s'affaisse sur l'herbe : long soupir d'air qui s'assombrit, deux ou trois plis qui retombent (2,4 s).", "S02 premier parachute au sol ; S10 parachutes affaissés ; S11 atterrissage", "bruitage", {}),
        # --- la caisse ---
        "caisse_sol_herbe": (s_caisse_sol_herbe, "La caisse touche l'herbe : coup sourd de bois qui s'enfonce, herbe écrasée, petit rebond feutré à 0,16 s. Impact à 0,0 s.", "S02 premier atterrissage ; S10 ; S11 atterrissage de Geronimo ; S08 essais", "bruitage", {"repere_s": {"impact": 0.0, "rebond": 0.16}}),
        "caisse_sol_table": (s_caisse_sol_table, "La caisse se pose sur la table du plan technique : bois sur bois, sec et clair, rebond à 0,11 s. Impact à 0,0 s.", "S07 la caisse touche la table (juste avant le clac)", "bruitage", {"repere_s": {"impact": 0.0, "rebond": 0.11}}),
        "caisse_clac_a": (lambda: s_clac(901, 1.0), "LEITMOTIV « CLAC », prise 1 : la caisse s'ouvre. Sangles qui lâchent (0,0 s), deux moitiés de bois qui claquent d'un coup (0,011 s), la charnière rebondit à 0,085 et 0,14 s. Sec, net. Impact à 0,011 s.", "S07 (la démonstration), S08 chaque essai, S09 la caisse de Geronimo, S10 caisses qui s'ouvrent, S11", "leitmotiv", {"repere_s": {"impact": 0.011}}),
        "caisse_clac_b": (lambda: s_clac(902, 0.9), "LEITMOTIV « CLAC », prise 2 (bois un peu plus grave). Impact à 0,011 s. Alterner a / b / c.", "S08 essai 2, S10", "leitmotiv", {"repere_s": {"impact": 0.011}}),
        "caisse_clac_c": (lambda: s_clac(903, 1.12), "LEITMOTIV « CLAC », prise 3 (bois un peu plus clair). Impact à 0,011 s. Alterner a / b / c.", "S08 essai 3, S10, S11", "leitmotiv", {"repere_s": {"impact": 0.011}}),
        # --- la mule ---
        "pas_mule": (s_pas_mule, "Pas de mule chargée de deux caisses, au pas : « clop-clop » (sabots à 0,0 / 0,2 / 0,55 / 0,75 s, puis +1,1 s), caisses de bois qui s'entrechoquent, petit grelot (2,6 s).", "S05 la mule avance (en boucle en la rejouant toutes les 1,1 s)", "bruitage", {"repere_s": {"sabots": [0.0, 0.2, 0.55, 0.75, 1.1, 1.3, 1.65, 1.85], "foulee": 1.1}}),
        "braiment_mule": (s_braiment_mule, "Braiment BREF et comique : « hi- » rauque qui monte (0,0-0,3 s) puis « -han » qui retombe (0,27-0,8 s). Début à 0,0 s.", "S05 « paniquaient » (la mule renifle puis brait)", "bruitage", {"repere_s": {"han": 0.27}}),
        "ruade": (s_ruade, "Ruade : « pff » de naseau, fouet de la patte, choc dans les caisses à 0,14 s, cliquetis de bois. Impact à 0,14 s.", "S05 la mule rue", "bruitage", {"repere_s": {"impact": 0.14}}),
        "galop_eloigne": (s_galop_eloigne, "Galop de mule qui s'éloigne : foulée de 0,4 s en trois temps, de plus en plus faible et sourde, glisse vers la droite (3,4 s).", "S05 la mule détale, le garde court derrière", "bruitage", {"repere_s": {"foulee": 0.4}}),
        # --- les castors ---
        "halete_castor": (s_halete_castor, "Castor qui halète de chaleur : quatre cycles de 0,44 s (expiration « haah » puis inspiration plus claire). Expirations à 0,0 / 0,44 / 0,88 / 1,32 s.", "S05 « surchauffaient » (castor en sueur dans sa caisse)", "bruitage", {"repere_s": {"expirations": [0.0, 0.44, 0.88, 1.32]}}),
        "soupir_castor": (s_soupir_castor, "Petit soupir de castor blasé : souffle long qui s'éteint, voix esquissée au début (1,5 s). Début à 0,0 s.", "S08 Geronimo blasé à chaque essai ; S09 « il soupire »", "bruitage", {}),
        "cri_castor": (s_cri_castor, "Cri BREF de castor surpris : « iip ! » qui monte à 1 900 Hz puis retombe, petit « ip » à 0,3 s (0,6 s). Début à 0,0 s.", "S01 le castor affolé quand la toile s'ouvre ; S05 quand la mule rue", "bruitage", {}),
        # --- l'eau ---
        "clapotis": (s_clapotis, "Clapotis tranquille du lac contre le chalet, boucle de 6 s : vaguelettes, bulles, filet d'eau.", "S03 fond du chalet inondé ; S10 ruisseau (très bas)", "ambiance", B_),
        "eau_monte": (s_eau_monte, "L'eau monte autour du chalet : souffle qui enfle, bulles de plus en plus nombreuses et de plus en plus aiguës, « gloups » graves (3,2 s).", "S03 « inondaient tout » (l'eau monte d'un cran)", "bruitage", {}),
        "plouf": (s_plouf, "Un castor plonge à l'eau (éclaboussure du barrage, 1,8 s). Impact à 0,0 s.", "S10 castors qui filent au ruisseau ; S11 Geronimo et les trois femelles vers l'eau", "bruitage", {"repere_s": {"impact": 0.0}}),
        # --- le hangar ---
        "tas_tissu": (s_tas_tissu, "Le tas de parachutes dégringole sur le garde : « whoump » de tissu (0,0 s), paquets qui roulent (0,13-1,1 s), froissements (1,9 s).", "S06 « plein » (le tas tombe sur le garde)", "bruitage", {"repere_s": {"chute": 0.0}}),
        "porte_hangar": (s_porte_hangar, "Porte coulissante de hangar : roulement sur le rail et grincement (0,0-2,0 s), butée métallique à 2,0 s (2,6 s).", "S06 le garde ouvre la porte (caler 2,0 s sur l'arrêt de la porte)", "bruitage", {"repere_s": {"butee": 2.0}}),
        # --- l'habillage ---
        "ding_idee": (s_ding_idee, "« Ding » d'idée : deux cloches claires qui montent (sol6 à 0,0 s, ré7 à 0,11 s), reflet cristallin (1,7 s).", "S06 l'ampoule s'allume", "habillage", {"repere_s": {"ding": 0.0}}),
        "ding_final": (s_ding_final, "« Ding » final du compteur : la6 plein et sa quinte, long (2,4 s). Frappe à 0,0 s.", "S02 le compteur atteint 76 (sur « seize ») ; S10 « 75 SUR 76 »", "habillage", {"repere_s": {"ding": 0.0}}),
        "tic_compteur_a": (lambda: P.s_tic_compteur(541, 2300, 4800), "Tic de compteur à palettes. Clic à 0,007 s. Alterner avec b.", "S02 compteur de castors (un tic par castor ou par paquet)", "habillage", {"repere_s": {"tic": 0.007}}),
        "tic_compteur_b": (lambda: P.s_tic_compteur(542, 2050, 4400), "Tic de compteur à palettes, un peu plus grave. Alterner avec a.", "S02 ; S08 compteur d'essais", "habillage", {"repere_s": {"tic": 0.007}}),
        "tics_roulement": (lambda: P.s_tics_roulement(2.0), "Le compteur déroule à toute vitesse : tics de plus en plus serrés (14 -> 30 par seconde) qui finissent NET au bout du fichier (2,0 s) : caler la FIN sur le « ding_final » ; rogner le début à volonté.", "S02 compteur de 0 à 76 (finir sur « seize »)", "habillage", {"repere_s": {"fin": 2.0}}),
        "tampon_claque": (P.s_tampon_claque, "Le tampon claque : claque plate + coup sourd, petit rebond du manche. Impact à 0,0 s.", "S01 tampon « 1948 » ; S06 « SURPLUS · 1945 » ; S04 « AUCUNE ROUTE »", "habillage", {}),
        "whoosh_coupe_a": (lambda: s_whoosh_coupe(571, 300, 1500, 0.34), "Whoosh de coupe, 1er : bond élastique qui s'élance et s'arrête sur un petit « tup » (0,34 s + queue).", "Coupes S02->S03, S04->S05 (alterner a / b)", "habillage", {"repere_s": {"arrivee": 0.34}}),
        "whoosh_coupe_b": (lambda: s_whoosh_coupe(574, 400, 2200, 0.42), "Whoosh de coupe, 2e : un rien plus long et plus aigu (0,42 s + queue).", "Coupes S05->S06, S08->S09, S10->S11", "habillage", {"repere_s": {"arrivee": 0.42}}),
        "whoosh_recul": (P.s_whoosh_recul, "Grand souffle de recul ou de panoramique : monte et s'élargit 1,3 s, retombe 0,5 s.", "S02 grand recul sur la vallée ; S01 bascule vers l'avion", "habillage", {"repere_s": {"sommet": 1.3}}),
        # --- le lointain ---
        "arbre_ronge_loin": (s_arbre_ronge_loin, "Arbre rongé qui tombe AU LOIN : craquement à 0,5 s, impact à 2,0 s, assombri et noyé dans un grand écho.", "S10 « un premier arbre rongé tombe au fond »", "bruitage", {"repere_s": {"craquement": 0.5, "impact": 2.0}}),
        "ambiance_vallee": (s_ambiance_vallee, "Ambiance de vallée de montagne en été, boucle de 16 s : ruisseau, vent dans les sapins, oiseaux lointains, bourdon d'insectes.", "S02 (très bas), S10, S11 (fond de la vallée)", "ambiance", B_),
    }


GROUPES = [("caisse_clac_a", "caisse_clac_b", "caisse_clac_c"), ("tic_compteur_a", "tic_compteur_b"),
           ("whoosh_coupe_a", "whoosh_coupe_b")]


# =====================================================================================================
# 12. La musique : comédie d'aventure, pizzicati, petite caisse claire militaire
# =====================================================================================================
CH = {  # nom : (basse MIDI, accord moyen MIDI)
    "C": (36, [60, 64, 67]), "C/E": (40, [60, 64, 67]), "C/G": (43, [60, 64, 67]),
    "F": (41, [60, 65, 69]), "G": (43, [59, 62, 67]), "G7": (43, [59, 62, 65, 67]), "Gsus": (43, [60, 62, 67]),
    "Am": (45, [60, 64, 69]), "Dm": (38, [62, 65, 69]), "Em": (40, [59, 64, 67]), "E7": (40, [59, 62, 64, 68]),
    "D7": (38, [60, 66, 69]), "Fm": (41, [60, 65, 68]),
}


def p_caisse_claire(vel, r):
    """Petite caisse claire militaire, discrète : fût sec (185 Hz), timbre qui crépite, claquement de baguette."""
    t = tt(0.18)
    corps = np.sin(2 * np.pi * (185 + 40 * np.exp(-t / 0.01)) * t) * env_exp(t, 0.0005, 0.03)
    timbre = nrm(bp(r.standard_normal(len(t)), 1800, 7500) * env_exp(t, 0.0003, 0.05))
    clic = nrm(bp(r.standard_normal(len(t)), 600, 3000) * env_exp(t, 0.0002, 0.004))
    return fondu(nrm(0.5 * nrm(corps) + 1.0 * timbre + 0.6 * clic) * vel ** 1.2, 0.0002, 0.04)


def coupe(x, dur, rel=0.03):
    return fondu(x[: int(round(dur * SR))], 0.0003, rel)


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(1700)
    sections = {}
    info = {"temps_forts": [], "sections": [], "grilles": {}}
    T_FIN = M.d["fin"]["from"] / FPS                       # la fin de marque : la musique est finie ici

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, s=0.004):
        return t0 + float(np.clip(r.normal(0, s), -2.5 * s, 2.5 * s))

    def hv(v, s=0.06):
        return float(np.clip(v * (1 + r.normal(0, s)), 0.05, 1.15))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def mot(l, frag, occ=0, fin=False):
        return M.mot(l, frag, occ, fin)

    def pizz(S, m, t0, vel, dur, g, pan=0.0, envoi=0.2):
        S["melodie"].poser(coupe(i_pizz(n2f(m), hv(vel), r), dur), hu(t0), g, pan, envoi)

    def marimba(S, m, t0, vel, dur, g, pan=0.0, envoi=0.25):
        S["melodie"].poser(coupe(i_marimba(n2f(m), hv(vel), r), dur, 0.05), hu(t0), g, pan, envoi)

    def bassiste(S, m, t0, vel, dur, g=0.5):
        S["basse"].poser(coupe(i_basse(n2f(m), hv(vel), dur, r), dur + 0.15, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def caisse(S, t0, vel, g=0.2, pan=0.1):
        S["percussions"].poser(p_caisse_claire(hv(vel), r), hu(t0, 0.003), g, pan, 0.12)

    def roulement(S, ta, tb, vmax, g=0.2, pas0=0.06, pas1=0.045):
        """Roulement de caisse claire en cloche (monte puis redescend), léger."""
        t0, i = ta, 0
        while t0 < tb - 0.02:
            p = (t0 - ta) / max(tb - ta, 1e-3)
            v = vmax * (0.25 + 0.75 * np.sin(np.pi * p) ** 1.0)
            caisse(S, t0, v, g, 0.15 if i % 2 else -0.05)
            t0 += pas0 + (pas1 - pas0) * np.sin(np.pi * p)
            i += 1

    def bloc(S, g, b0, b1, prog, tmax, basse=True, stab=0.0, arp=None, arp_vel=0.5, arp_g=0.22, nappe_g=0.0,
             nappe_fc=1800, wood=0.0, tek=0.0, grosse=0.0, arp_inst="pizz", basse_g=0.5, marche=False, arp_dur=0.22):
        """Joue une progression d'accords (cyclique) entre les temps b0 et b1 de la grille g."""
        b, i = b0, 0
        while b < b1 - 1e-6:
            nom, ln = prog[i % len(prog)]
            ln = min(ln, b1 - b)
            t0, t1 = g(b), g(b + ln)
            if t0 >= tmax:
                break
            racine, tons = CH[nom]
            dur_b = (t1 - t0) / ln                                   # durée d'un temps ici
            if basse:
                if marche and ln >= 2:                               # basse qui marche : racine, quinte, racine, ...
                    for q in range(int(ln)):
                        bassiste(S, racine + (7 if q % 2 else 0), g(b + q), 0.7, dur_b * 0.8, basse_g)
                else:
                    bassiste(S, racine, t0, 0.8, dur_b * min(ln, 2) * 0.85, basse_g)
                    if ln >= 2:
                        bassiste(S, racine + (7 if ln > 2 else 0), g(b + ln / 2), 0.6, dur_b * 0.8, basse_g * 0.8)
            if stab > 0:                                             # le « pah » : accord pizzicato à contre-temps
                for q in np.arange(1.0 if ln >= 2 else 0.5, ln, 2.0 if ln >= 2 else 1.0):
                    for j, m in enumerate(tons):
                        pizz(S, m, g(b + q) + j * 0.012, 0.55, 0.3, stab * 0.4, -0.3 + 0.3 * j, 0.25)
            if arp:
                tn = tons
                for s in range(int(ln * 2)):
                    idx = arp[s % len(arp)]
                    if idx is None:
                        continue
                    m = tn[idx % len(tn)] + 12 * (idx // len(tn)) + 12
                    ts = g(b + s / 2)
                    if ts >= tmax:
                        break
                    if arp_inst == "pizz":
                        pizz(S, m, ts, arp_vel * (1.0 if s % 2 == 0 else 0.75), arp_dur, arp_g, -0.35 + 0.15 * (s % 5))
                    else:
                        marimba(S, m, ts, arp_vel * (1.0 if s % 2 == 0 else 0.75), arp_dur, arp_g, 0.3 - 0.15 * (s % 5))
            if nappe_g > 0:
                Lp, Rp = i_nappe(tons + [tons[0] - 12], (t1 - t0) + 0.15, nappe_fc, r, 0.35, 0.5)
                S["nappe"].poser_st(Lp, Rp, t0 - 0.03, nappe_g, envoi=0.5)
            if wood > 0:
                for q in range(int(ln)):
                    S["percussions"].poser(p_woodblock(hv(0.35), r, aigu=bool(q % 2)), hu(g(b + q + 0.5)), wood, 0.3 if q % 2 else -0.3, 0.15)
            if tek > 0:
                for q in range(int(ln)):
                    S["percussions"].poser(p_tek(hv(0.4), r), hu(g(b + q + 0.5)), tek, 0.2, 0.15)
            if grosse > 0 and nom is not None:
                S["percussions"].poser(p_grosse(hv(0.55), r), t0, grosse, 0.0, 0.14)
            b += ln
            i += 1

    def grille(points, pas, nom):
        a = ancres(points, pas)
        g = Grille(a)
        info["grilles"][nom] = {"ancres": [(round(x, 3), int(k)) for x, k in a], "pas_s": [round(p, 3) for p in g.pas()]}
        return g

    # ------------------------------------------------------------------------------------------------
    # A. S01-S02 : le largage. Pizzicati malicieux, caisse claire militaire pour l'avion, montée vers le 76
    # ------------------------------------------------------------------------------------------------
    s02, s03 = M.plan("S02")[0], M.plan("S03")[0]
    PA = section("A")
    t_av = M.cue("S01", ("avion_passage",))
    src_av = "repère avion_passage de CUES_C1 + 2,3 s (passage dans le fichier)"
    if t_av is None:
        t_av, src_av = mot("L01", "depuis"), "mot « depuis »"
    else:
        # le repère marque le DÉBUT du fichier : le passage (accent musical) est 2,3 s plus loin (repere_s du catalogue)
        t_av = max(0.6, t_av + 2.3)
    t_76 = M.cue("S02", ("ding_final",))
    src_76 = "repère ding_final de CUES_C1"
    if t_76 is None:
        t_76, src_76 = mot("L02", "76", fin=True), "fin du mot « 76 »"
    gA = grille([0.0, t_av, t_76], 0.5, "A")
    prog_A = [("C", 2), ("G", 2), ("C", 2), ("G7", 1), ("C", 2), ("F", 2), ("C", 2), ("G", 2), ("Am", 2), ("F", 1), ("G7", 1)]
    # avant l'avion : pizzicati joueurs ; à l'avion : accord plein ; puis la montée vers le 76
    bloc(PA, gA, 0, float(gA.b[1]), prog_A, s03, stab=0.5, arp=[3, None, 5, None, 4, 3, None, 2], arp_vel=0.5, arp_g=0.22, wood=0.1, basse_g=0.5)
    prog_A2 = [("C", 2), ("F", 2), ("C", 2), ("G", 2), ("Am", 2), ("F", 1), ("G7", 1), ("C", 2)]
    bloc(PA, gA, float(gA.b[1]), 40, prog_A2, s03, stab=0.5, arp=[3, 4, 5, 4, 3, 4, 5, 7], arp_vel=0.55, arp_g=0.22, wood=0.1, tek=0.08,
         basse_g=0.55, marche=True)
    # caisse claire militaire pour l'avion : roulement qui enfle puis retombe + deux coups d'accent au passage
    roulement(PA, max(0.2, t_av - 0.95), t_av + 0.85, 0.42, 0.18)
    caisse(PA, t_av, 0.55, 0.2)
    caisse(PA, t_av + 0.25, 0.45, 0.18)
    fort("avion", t_av, f"passage de l'avion (caisse claire militaire) — source : {src_av}")
    # montée de harpe vers le « 76 »
    gamme = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]
    t_deb = max(s02, t_76 - 1.4)
    for i, m in enumerate(gamme):
        tk = t_deb + (t_76 - t_deb) * (i / len(gamme)) ** 0.85 * 0.97
        marimba(PA, m, tk, 0.45 + 0.4 * i / len(gamme), 0.3, 0.2, -0.5 + i / len(gamme))
    PA["percussions"].poser(P.p_montee(max(0.5, t_76 - t_deb), 1703), t_deb, 0.18, 0.0, 0.2)
    accord76 = [48, 55, 60, 64, 67, 72]
    for j, m in enumerate(accord76):
        PA["melodie"].poser(i_harpe(n2f(m), 0.8, r), t_76 + j * 0.02, 0.26, -0.4 + 0.15 * j, 0.3)
    PA["melodie"].poser(i_glock(n2f(96), 0.5, r), t_76, 0.12, 0.2, 0.3)
    PA["percussions"].poser(p_grosse(0.8, r), t_76, 0.4, 0.0, 0.14)
    PA["basse"].poser(i_basse(n2f(36), 0.9, 0.9, r), t_76, 0.5, 0.0, 0.04)
    fort("compteur76", t_76, f"le compteur atteint 76 (accord plein, grosse caisse) — source : {src_76}")

    # ------------------------------------------------------------------------------------------------
    # B. S03-S05 : le problème. Soucieux et comique, plan de la route, puis le gag de la mule
    # ------------------------------------------------------------------------------------------------
    s04, s05, s06 = M.plan("S04")[0], M.plan("S05")[0], M.plan("S06")[0]
    PB = section("B")
    t_surch, t_pani = mot("L05", "surchauffaient"), mot("L05", "paniquaient")
    gB = grille([s03, s04, s05, t_surch, t_pani], 0.5, "B")
    # S03 : les inondations (mineur inquiet mais léger)
    bloc(PB, gB, 0, float(gB.b[1]), [("Am", 2), ("E7", 2), ("Am", 2)], s04, stab=0.5, arp=[3, None, 4, None, 5, None, 4, None],
         arp_vel=0.5, arp_g=0.2, wood=0.1, basse_g=0.5)
    PB["melodie"].poser(i_harpe(n2f(81), 0.5, r), mot("L03", "Pourquoi"), 0.18, 0.2, 0.3)
    # S04 : la maquette, clairsemé et mystérieux : basse qui marche, woodblock, étincelles de glockenspiel
    bloc(PB, gB, float(gB.b[1]), float(gB.b[2]), [("Dm", 2), ("Am", 2), ("E7", 2)], s05, stab=0.0, arp=None, wood=0.16, basse_g=0.42, marche=True)
    for k, tg in enumerate((mot("L04", "aucune"), mot("L04", "route"), mot("L04", "va"))):
        PB["melodie"].poser(i_glock(n2f(88 + 2 * k), 0.4 + 0.1 * k, r), tg, 0.14, 0.3 - 0.3 * k, 0.4)
    fort("route", mot("L04", "aucune"), "« aucune route » : glockenspiel")
    # S05 : la chaleur (deux temps bêtes), puis la panique (cavalcade)
    bloc(PB, gB, float(gB.b[2]), float(gB.b[3]), [("C", 1), ("G7", 1), ("C", 1)], s05 + 99, stab=0.5, arp=[3, None, 3, None], arp_vel=0.45,
         arp_g=0.2, wood=0.12, basse_g=0.45)
    bloc(PB, gB, float(gB.b[3]), float(gB.b[4]) + 1.6, [("Dm", 1), ("E7", 1), ("Am", 1)], s06, stab=0.5, arp=[3, 4, 5, 4], arp_vel=0.6, arp_g=0.22,
         wood=0.14, tek=0.12, basse_g=0.5, marche=False)
    # cavalcade chromatique sur « paniquaient »
    chrom = list(range(64, 64 + 14))
    for i, m in enumerate(chrom):
        marimba(PB, m, t_pani + i * 0.045, 0.5 + 0.35 * i / len(chrom), 0.12, 0.22, -0.5 + i / len(chrom))
    fort("surchauffe", t_surch, "« surchauffaient » : la pulsation s'emballe")
    fort("panique", t_pani, "« paniquaient » : cavalcade de marimba")
    roulement(PB, t_pani + 0.05, t_pani + 0.65, 0.5, 0.2, 0.05, 0.035)

    # ------------------------------------------------------------------------------------------------
    # C. S06-S07 : le hangar et l'idée. Caisse claire militaire, chute du tas, puis plan technique précis
    # ------------------------------------------------------------------------------------------------
    PC = section("C")
    s07, s08 = M.plan("S07")[0], M.plan("S08")[0]
    t_plein = mot("L06", "plein")
    t_tas = M.cue("S06", ("tas_tissu",))          # repère c3_tas : le « whoump » est à 0,0 s du fichier
    if t_tas is not None:
        t_plein = t_tas
    t_ouvre = mot("L07", "ouvre")
    t_sol = mot("L07", "sol")
    gC = grille([s06, t_plein, s07, t_ouvre, t_sol], 0.5, "C")
    # S06 : hangar, la pointe des pieds : basse qui marche + caisse claire militaire en motif
    bloc(PC, gC, 0, float(gC.b[1]), [("Em", 2), ("Am", 2), ("D7", 2), ("G7", 2)], t_plein, stab=0.4, arp=None, wood=0.1, basse_g=0.45,
         marche=True)
    b = 0.0
    motif = [(0, 0.45, True), (0.75, 0.3, False), (1, 0.6, False), (2, 0.4, False), (2.5, 0.3, False), (2.75, 0.45, False), (3, 0.7, False)]
    while b < gC.b[1]:
        for dt, v, ruff in motif:
            tt_ = gC(b + dt)
            if tt_ < t_plein - 0.05:
                if ruff:
                    caisse(PC, tt_ - 0.045, v * 0.5, 0.17)
                caisse(PC, tt_, v, 0.17)
        b += 4
    # le tas dégringole : gamme descendante de marimba, puis crash doux
    for i, m in enumerate([88, 86, 84, 83, 81, 79, 77, 76, 74, 72]):
        marimba(PC, m, t_plein + i * 0.055, 0.7 - 0.25 * i / 10, 0.14, 0.22, 0.5 - i * 0.1)
    PC["percussions"].poser(P.p_cymbale(r, 1.2, 0.3), t_plein, 0.05, 0.0, 0.3)
    PC["percussions"].poser(p_grosse(0.7, r), t_plein, 0.3, 0.0, 0.14)
    fort("tas", t_plein, "le tas de parachutes dégringole : gamme descendante")
    # S07 : l'idée prend forme, ostinato de marimba net, et un silence pour le « clac »
    bloc(PC, gC, float(gC.b[2]), 40, [("C", 2), ("G", 2), ("Am", 2), ("F", 2)], t_sol - 0.12, stab=0.4,
         arp=[0, 2, 1, 2, 0, 2, 1, 2], arp_vel=0.5, arp_g=0.2, arp_inst="marimba", arp_dur=0.2, wood=0.14, basse_g=0.45)
    for j, m in enumerate([60, 64, 67, 72, 76]):
        PC["melodie"].poser(i_harpe(n2f(m), 0.7, r), t_ouvre + j * 0.025, 0.22, -0.3 + 0.15 * j, 0.3)
    fort("ouvre", t_ouvre, "« s'ouvre » : arpège de harpe")
    PC["melodie"].poser(i_glock(n2f(96), 0.4, r), s07 + 0.02, 0.1, 0.2, 0.3)
    fort("silence_clac", t_sol - 0.12, "la musique se tait : place au CLAC de la caisse (reprise au plan S08)")

    # ------------------------------------------------------------------------------------------------
    # D. S08 : Geronimo, blasé. Bas, paresseux, trois chutes de plus en plus lasses
    # ------------------------------------------------------------------------------------------------
    PD = section("D")
    s09 = M.plan("S09")[0]
    t_largue, t_enc1, t_enc2 = mot("L08", "largué"), mot("L08", "encore", 0), mot("L08", "encore", 1)
    # les trois chutes suivent les « clac » de la caisse (repères c4_s08_clac_n ; impact à 0,011 s dans le fichier)
    clacs8 = sorted(c["image"] / FPS + 0.011 for c in M.cues if str(c.get("id", "")).startswith("c4_s08_clac_"))
    if len(clacs8) >= 3:
        t_largue, t_enc1, t_enc2 = clacs8[:3]
    gD = grille([s08, t_largue, t_enc1], 0.6, "D")
    bloc(PD, gD, 0, 40, [("Am", 2), ("Dm", 2), ("E7", 2), ("Am", 2)], s09, stab=0.35, arp=[None, 2, None, 1, None, 0, None, None],
         arp_vel=0.45, arp_g=0.22, arp_inst="marimba", arp_dur=0.3, wood=0.1, basse_g=0.5)
    for t0_, v_, nom_ in ((t_largue, 0.8, "1"), (t_enc1, 0.6, "2"), (t_enc2, 0.4, "3")):
        for j, m in enumerate([83, 79, 76, 72, 67]):                       # chute en pizzicato
            pizz(PD, m, t0_ + j * 0.085, v_ * (1 - 0.1 * j), 0.2, 0.26, 0.4 - 0.2 * j)
        PD["percussions"].poser(p_doum(v_ * 0.7, r), t0_ + 0.45, 0.28, -0.1, 0.14)
        fort("chute" + nom_, t0_, "chute n° " + nom_ + " (de plus en plus lasse)")
    # cor bas et fatigué : la ligne « blasée »
    for k, (b_, m_, d_) in enumerate(((0, 69, 1.5), (2, 67, 1.5), (4, 65, 1.5))):
        PD["melodie"].poser(coupe(i_cor(n2f(m_ - 12), 0.4, d_ * 0.6, r), d_ * 0.7), gD(b_) + 0.2, 0.12, -0.1, 0.4)

    # ------------------------------------------------------------------------------------------------
    # E. S09 : l'attendrissement. Cordes tenues, harpe lente, glockenspiel, plus doux
    # ------------------------------------------------------------------------------------------------
    PE = section("E")
    s10 = M.plan("S10")[0]
    t_caisse = mot("L09", "caisse")
    gE = grille([s09, t_caisse], 0.62, "E")
    bloc(PE, gE, 0, float(gE.b[1]), [("C", 2), ("Em", 2)], t_caisse, stab=0.0, arp=[0, 2, 4, 2], arp_vel=0.42, arp_g=0.2, arp_inst="marimba",
         arp_dur=0.5, basse_g=0.4, nappe_g=0.12, nappe_fc=1400)
    bloc(PE, gE, float(gE.b[1]), 40, [("F", 2), ("C/G", 2), ("G", 1)], s10, stab=0.0, arp=[0, 2, 4, 2], arp_vel=0.4, arp_g=0.2,
         arp_inst="marimba", arp_dur=0.5, basse_g=0.42, nappe_g=0.13, nappe_fc=1500)
    for b_, m_, d_ in ((0, 76, 2), (2, 74, 1), (3, 72, 1)):
        PE["melodie"].poser(i_cor(n2f(m_), 0.38, d_ * 0.55, r), gE(b_), 0.12, 0.1, 0.4)
        PE["melodie"].poser(i_glock(n2f(m_ + 12), 0.3, r), gE(b_), 0.07, 0.3, 0.4)
    # sur « caisse » : le retour dans la caisse, la mélodie se pose sur fa majeur
    PE["melodie"].poser(i_cor(n2f(69), 0.45, 1.2, r), t_caisse, 0.14, 0.1, 0.4)
    PE["melodie"].poser(i_glock(n2f(81), 0.35, r), t_caisse, 0.08, 0.3, 0.4)
    fort("caisse", t_caisse, "« caisse » : il rentre dans sa caisse (fa majeur, cor doux)")

    # ------------------------------------------------------------------------------------------------
    # F. S10 : le bilan, fier et chaleureux. Nappe large, thème au cor, harpe, grosse caisse
    # ------------------------------------------------------------------------------------------------
    PF = section("F")
    s11 = M.plan("S11")[0]
    t_76b = mot("L10", "76")
    t_seul = mot("L10", "seul")
    gF = grille([s10, t_76b], 0.5, "F")
    bloc(PF, gF, 0, float(gF.b[1]), [("C", 2), ("Am", 1), ("F", 2)], s11, stab=0.0, arp=[0, 2, 4, 2, 5, 4, 2, 4], arp_vel=0.5, arp_g=0.2,
         arp_inst="pizz", arp_dur=0.4, basse_g=0.5, nappe_g=0.12, nappe_fc=1900, grosse=0.3)
    bloc(PF, gF, float(gF.b[1]), 40, [("F", 1), ("G", 2), ("Gsus", 2)], s11 - 0.05, stab=0.0, arp=[0, 2, 4, 2, 5, 4, 2, 4], arp_vel=0.55,
         arp_g=0.2, arp_inst="pizz", arp_dur=0.4, basse_g=0.5, nappe_g=0.14, nappe_fc=2000, grosse=0.3)
    for b_, m_, d_ in ((0, 72, 1), (1, 76, 1), (2, 81, 1), (3, 79, 1), (4, 77, 1), (5, 79, 1.5), (6.5, 83, 0.5)):
        t_ = gF(b_)
        if t_ < s11 - 0.1:
            PF["melodie"].poser(i_cor(n2f(m_), 0.62, d_ * 0.5 * 0.9, r), t_, 0.16, 0.1, 0.4)
            PF["melodie"].poser(i_harpe(n2f(m_ + 12), 0.5, r), t_, 0.12, 0.3, 0.35)
    # « un seul » : coup de grosse caisse ; « 76 » : accord éclatant
    PF["percussions"].poser(p_grosse(0.8, r), t_seul, 0.34, 0.0, 0.14)
    for j, m in enumerate([48, 55, 60, 65, 69, 72]):
        PF["melodie"].poser(i_harpe(n2f(m), 0.75, r), t_76b + j * 0.02, 0.22, -0.4 + 0.15 * j, 0.3)
    PF["percussions"].poser(P.p_cymbale(r, 1.6, 0.5), t_76b, 0.05, 0.0, 0.3)
    fort("seul", t_seul, "« un seul » : grosse caisse")
    fort("bilan76", t_76b, "« 76 » : accord éclatant")

    # ------------------------------------------------------------------------------------------------
    # G. S11 : la question, puis la fin fière. Accord suspendu, thème qui monte, grand accord final
    # ------------------------------------------------------------------------------------------------
    PG = section("G")
    t_prem = mot("L11", "Premier")
    t_fem = mot("L11", "femelles")
    gG = grille([s11, t_prem, t_fem], 0.5, "G")
    # le plan se joue en trois temps : suspendu / thème montant / dernier accord
    Lp, Rp = i_nappe([48, 55, 60, 62, 67], (gG(2) - gG(0)) + 0.2, 1700, r, 0.3, 0.5)
    PG["nappe"].poser_st(Lp, Rp, s11 - 0.03, 0.12, envoi=0.5)
    bassiste(PG, 43, s11, 0.8, 1.0, 0.45)
    for j, m in enumerate([55, 60, 62, 67, 71]):
        PG["melodie"].poser(i_harpe(n2f(m), 0.55, r), s11 + j * 0.03, 0.2, -0.4 + 0.2 * j, 0.3)
    PG["melodie"].poser(i_cor(n2f(74), 0.5, (gG(2) - gG(0)) * 0.8, r), s11, 0.12, 0.1, 0.4)
    bloc(PG, gG, float(gG.b[1]), float(gG.b[2]), [("C", 2), ("F", 1), ("G", 1)], t_fem, stab=0.0, arp=[0, 2, 4, 2, 5, 4, 2, 4], arp_vel=0.55, arp_g=0.2,
         arp_inst="pizz", arp_dur=0.4, basse_g=0.55, nappe_g=0.14, nappe_fc=2200, grosse=0.3)
    for b_, m_, d_ in ((2, 76, 1), (3, 79, 1), (4, 81, 1), (5, 83, 1)):
        PG["melodie"].poser(i_cor(n2f(m_), 0.7, d_ * 0.5, r), gG(b_), 0.17, 0.1, 0.4)
        PG["melodie"].poser(i_harpe(n2f(m_ + 12), 0.55, r), gG(b_), 0.12, 0.3, 0.35)
    # le grand accord final (femelles) : tout le monde, puis il s'éteint avant la fin de marque
    d_fin = max(0.5, T_FIN - 0.1 - t_fem)
    Lp, Rp = i_nappe([48, 55, 60, 64, 67, 72], d_fin, 2300, r, 0.05, 0.4)
    PG["nappe"].poser_st(Lp, Rp, t_fem - 0.02, 0.22, envoi=0.5)
    Lp, Rp = i_nappe([60, 64, 67, 72, 76], d_fin, 2300, r, 0.05, 0.4)
    PG["nappe"].poser_st(Lp, Rp, t_fem - 0.02, 0.12, envoi=0.5)
    PG["melodie"].poser(i_cor(n2f(84), 0.85, d_fin * 0.8, r), t_fem, 0.2, 0.1, 0.4)
    for j, m in enumerate([36, 48, 55, 60, 64, 67, 72, 76]):
        PG["melodie"].poser(i_harpe(n2f(m), 0.85, r), t_fem + j * 0.025, 0.2, -0.5 + 0.14 * j, 0.3)
    PG["melodie"].poser(i_glock(n2f(96), 0.6, r), t_fem, 0.12, 0.3, 0.4)
    PG["melodie"].poser(i_glock(n2f(103), 0.45, r), t_fem + 0.08, 0.08, -0.3, 0.4)
    PG["basse"].poser(i_basse(n2f(36), 1.0, d_fin * 0.7, r), t_fem, 0.6, 0.0, 0.04)
    PG["percussions"].poser(p_grosse(1.0, r), t_fem, 0.45, 0.0, 0.14)
    PG["percussions"].poser(P.p_cymbale(r, 2.4, 0.7), t_fem, 0.06, 0.0, 0.3)
    roulement(PG, t_fem - 0.7, t_fem - 0.03, 0.5, 0.18, 0.05, 0.03)
    fort("question", s11, "« Et Geronimo ? » : accord suspendu")
    fort("premier", t_prem, "« Premier » : le thème fier démarre")
    fort("final", t_fem, "« femelles » : GRAND ACCORD FINAL, il s'éteint avant la fin de marque")

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, enveloppes, somme par piste
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    ir_sec = {k: I["salle"] for k in sections}
    ir_sec["C"] = I["studio"]
    ir_sec["A"] = I["air"]
    # extinction propre : plus rien après FIN_MARQUE.from (fondu de 0,9 s qui finit pile là)
    fin = np.clip((T_FIN - t) / 0.9, 0, 1) ** 1.5
    EQ = {"A": {"percussions": 9.0, "melodie": 2.0, "basse": -2.0},
          "B": {"percussions": 11.0, "melodie": 4.0, "basse": -3.0},
          "C": {"percussions": 8.0, "melodie": 4.0, "basse": -3.0},
          "D": {"percussions": 9.0, "melodie": 5.0, "basse": -3.0},
          "E": {"percussions": 6.0, "melodie": 3.0, "basse": -2.0, "nappe": -2.0},
          "F": {"percussions": 2.0, "melodie": 0.0},
          "G": {"percussions": 2.0, "nappe": -1.0}}
    GS = {"A": 0.0, "B": 2.5, "C": 1.0, "D": 2.0, "E": -1.5, "F": 0.0, "G": -1.0}     # gain de section (dB)
    stems = {k: np.zeros((n, 2)) for k in STEMS}
    for nom, Pst in sections.items():
        ir = ir_sec[nom]
        for k in STEMS:
            p = Pst[k]
            if not np.any(p.sec) and not np.any(p.envoi):
                continue
            wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
            stems[k] += (p.sec + wet) * fin[:, None] * 10 ** ((EQ.get(nom, {}).get(k, 0.0) + GS[nom]) / 20)
    stems["percussions"] = stems["percussions"] - 0.44 * lp(stems["percussions"], 90, 2)

    bornes = [("A", "le largage (S01-S02)", 0.0, s03, "pizzicati malicieux en do majeur, caisse claire militaire pour l'avion, "
               "montée de marimba vers le 76, accord plein + grosse caisse sur le ding"),
              ("B", "le problème (S03-S05)", s03, s06, "la mineur soucieux mais léger, puis maquette mystérieuse (basse qui marche, "
               "glockenspiel), puis gag de la mule : pulsation qui s'emballe et cavalcade chromatique"),
              ("C", "le hangar et l'idée (S06-S07)", s06, s08, "basse sur la pointe des pieds + motif de caisse claire militaire, gamme "
               "descendante sur la chute du tas, ostinato de marimba net pour le plan technique, silence pour le clac"),
              ("D", "Geronimo blasé (S08)", s08, s09, "bas et paresseux, trois chutes en pizzicati de plus en plus lasses"),
              ("E", "l'attendrissement (S09)", s09, s10, "cordes tenues, marimba douce, cor doux et glockenspiel, retour dans la caisse sur fa majeur"),
              ("F", "le bilan (S10)", s10, s11, "large, fier et chaleureux : nappe, thème au cor et à la harpe, grosse caisse"),
              ("G", "la fin fière (S11)", s11, T_FIN, "accord suspendu sur la question, thème qui monte, grand accord final sur « femelles », "
               "extinction avant la fin de marque")]
    for nom, titre, a, b_, note in bornes:
        info["sections"].append({"nom": nom, "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)),
                                 "pas_s": info["grilles"][nom]["pas_s"] if nom in info["grilles"] else None, "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    return stems, info


# =====================================================================================================
# 13. Mesures et contrôles
# =====================================================================================================
def gain_conseille(cat: str, e: dict) -> float:
    if cat == "ambiance" and e.get("lufs_i") is not None:
        return round(min(0.0, -32.0 - e["lufs_i"]), 1)
    cible = {"leitmotiv": -13.0, "bruitage": -20.0, "habillage": -23.0}.get(cat, -20.0)
    return round(min(0.0, cible - e["lufs_m_max"]), 1)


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
    print(f"1. minutage : {M.d['duration']} images ({M.duree:.2f} s), {len(M.cues)} repères de chapitres")
    cat = catalogue(M)
    chemin_json = PARACHUTE / "sons.json"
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
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        if seulement is None or nom in seulement or not chemin.exists():
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
            ecrire_wav(chemin, x)
    # les prises d'un même son (a / b / c) à la même sonie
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
        entree.update(json.loads(json.dumps(extra)))
        entree["gain_db_conseille"] = gain_conseille(categorie, entree)
        sortie[nom] = entree
        lignes_loud.append(f"{nom:<20}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
                           f"I {str(entree['lufs_i']):>6}   crête vraie {entree['crete_vraie_dbfs']}   "
                           f"gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    # ---------------- musique ----------------
    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) \
        or not (DOSSIER_SON / "musique.wav").exists()
    if faire_musique:
        print("3. musique (composition depuis le minutage + rendu des pistes)")
        stems, info = composer_musique(M)
        mix = sum(stems.values())
        crete = max(np.abs(resample_poly(mix, 4, 1, axis=0)).max(), max(np.abs(s).max() for s in stems.values()))
        g = 10 ** (-1.5 / 20) / crete
        ecrire_wav(DOSSIER_SON / "musique.wav", mix, gain=g)
        for k, s in stems.items():
            ecrire_wav(DOSSIER_SON / f"musique_{k}.wav", s, gain=g)
        sg = {k: stems[k] * g for k in STEMS}
        P.planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique.png")
        rms = {k: round(float(20 * np.log10(np.sqrt((sg[k] ** 2).mean()) + 1e-12)), 1) for k in STEMS}
        print("   RMS des pistes (dBFS) :", rms)
        mus = {
            "fichier": f"{REL_SON}/musique.wav",
            "duree_s": round(M.duree, 3),
            "premier_temps_s": 0.0,
            "tonalite": "do majeur (S01-S08, S10-S11), la mineur et touches de mineur dans le gag, fa majeur à la fin de S09",
            "temps_forts_s": [f["s"] for f in info["temps_forts"]],
            "temps_forts": info["temps_forts"],
            "sections": info["sections"],
            "grilles": info["grilles"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": int(round(info["fin_musique_s"] * FPS)),
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS},
            "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {s["id"]: [s["from"], s["to"]] for s in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même "
                    "gain que musique.wav (leur somme redonne musique.wav). La musique est DÉJÀ éteinte à "
                    "fin_musique_s (= début de la fin de marque, fondu de 0,9 s) : rien à couper. Si le minutage ou les "
                    "repères changent : python audio/parachute_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s["nom"]: lufs_int(xm[int(s["debut_s"] * SR):int(s["fin_s"] * SR)]) for s in info["sections"]}
    desc_stems = {"percussions": "caisse claire militaire discrète, grosse caisse, tambour sur cadre, woodblock, cymbale douce, souffles de montée",
                  "basse": "basse ronde", "melodie": "pizzicati, marimba, harpe, cor doux, glockenspiel",
                  "nappe": "cordes tenues (fin de S09, S10, S11)"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, composée à partir du minutage (0,0 s = image 0). Voir « _musique » "
                       "pour les sections, les temps forts et la fin.",
        "plans": "S01 à S11 (éteinte avant la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm),
        "gain_db_conseille": round(-24.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<20}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que "
                                                 "musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S11", "categorie": "musique",
                                  "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<20}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/parachute_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (a / b / c) "
                                        "ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de "
                                        "départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
    P.planche_detail(["caisse_clac_a", "caisse_sol_table", "ruade", "toile_pop", "cri_castor"], CONTROLE / "detail_chocs.png")
    P.planche_detail(["braiment_mule", "soupir_castor", "halete_castor"], CONTROLE / "detail_voix.png", fmax=5000.0)
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
