"""Bibliothèque sonore + musique de la vidéo 6 « et si on creusait un trou à travers la Terre ? » (série ET SI… ?, ≈ 42 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en
ligne. Les outils, instruments, mesures et plusieurs sons (pelleteuse, whoosh, tampon, tics et ding de compteur, pop,
`mondo_apparait`, `question_pop`...) sont IMPORTÉS de audio/pont_sons.py et de ses dépendances (pyramide_sons,
barrage_sons, parachute_sons, wombat_sons) : ne rien y modifier. Ce script n'ajoute que ce qui manque (prairie, puits,
globe transpercé, forage, noyau, thermomètre, saut, chute, centre, île, chronomètre, pastilles « 42 ») et la musique.

Relancer (depuis la racine du projet) :
    python audio/tunnel_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/tunnel_sons.py --sans-musique         # bruitages seulement (la musique existante est gardée)
    python audio/tunnel_sons.py --seulement musique    # ne refait QUE la musique (après un changement de minutage)
    python audio/tunnel_sons.py --seulement oiseaux_prairie,zip_globe --sans-musique
    python audio/tunnel_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/tunnel/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS : le niveau se règle
    au mixage avec gain_db_conseille) ;
  - src/blocs/tunnel/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clés "_musique", "_info" ;
  - contrôles : out/blocs/tunnel/son_controle/ (planches forme d'onde + spectrogramme, loudness.txt).

Le minutage vient de audio/tunnel_cues.ts (esbuild + node). La musique est calée sur les mots de la voix (aucun repère
de chapitre à ce jour : `CUES_Cn` vides).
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
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, Grille, ancres, balayage_reso, bp, boucler, bruit_forme, clic_bois, cloche, ebur128,
    ecrire_wav, env_exp, fondu, grain, hp, i_basse, i_cor, i_glock, i_harpe, i_marimba, i_nappe, i_pizz, irs, lent,
    lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_grosse, p_montee, p_cymbale, p_tek,
    p_woodblock, poser, poser_st, reso, reverb, st, tt,
)

TUNNEL = PROJET / "src" / "blocs" / "tunnel"
DOSSIER_SON = PROJET / "public" / "blocs" / "tunnel" / "son"
REL_SON = "blocs/tunnel/son"
CONTROLE = PROJET / "out" / "blocs" / "tunnel" / "son_controle"
TMP = PROJET / "out" / "blocs" / "tunnel" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON            # les planches de contrôle de pyramide_sons lisent ce dossier


# =====================================================================================================
# 1. Minutage (audio/tunnel_cues.ts -> JSON)
# =====================================================================================================
def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    bundle = TMP / "cues_sons.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "tunnel_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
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


def panoramique(x, pan0, pan1):
    p = np.linspace(pan0, pan1, len(x))
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def finir(x, a=0.002, r=0.05, ir=None, humide=0.1):
    """Mono ou stéréo -> stéréo, réverbération courte, coupé à la durée d'origine, fondus."""
    n = len(x)
    y = x if x.ndim == 2 else mono_st(x)
    if ir is not None:
        y = reverb(y, ir, humide)[:n]
    return fondu(y, a, r)


# =====================================================================================================
# 2. Ambiances : prairie, noyau, île
# =====================================================================================================
def s_oiseaux_prairie(d=8.0):
    """Oiseaux de prairie un matin d'été (boucle de 8 s) : trois espèces qui se répondent (sifflets en « tulu », trille
    de carillon, petit rire), un moineau qui pépie, brise légère dans l'herbe. Doux, jamais strident."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    r = np.random.default_rng(6101)
    L, R = np.zeros(n), np.zeros(n)
    for t0, nom, g, pan in [(0.4, "tulu", 0.9, -0.6), (1.5, "carillon", 0.8, 0.5), (3.1, "ricane", 0.7, 0.7),
                            (3.9, "tulu", 0.8, -0.3), (5.3, "carillon", 0.8, 0.3), (6.2, "ricane", 0.6, -0.7),
                            (7.2, "tulu", 0.85, 0.2)]:
        ph = W.sifflet_oiseau(W.PHRASES[nom], 1.0)
        poser_st(L, R, ph, t0, 0.22 * g, pan)
    for t0, pan in ((2.2, 0.1), (2.55, 0.15), (4.7, -0.5), (4.95, -0.45), (5.15, -0.5), (7.7, 0.6)):   # pépiements brefs
        f0 = r.uniform(3400, 4300)
        pep = W.sifflet_oiseau([(0.0, 0.05, f0, f0 * 1.25), (0.07, 0.04, f0 * 1.2, f0 * 0.95)], 1.0)
        poser_st(L, R, pep, t0, 0.14, pan)
    br = W.brise(D, 6110, 0.18, fc=620)
    y = st(L, R) + br[:n]
    return boucler(reverb(y, I["air"], 0.12)[:n], 0.6)


def s_noyau_grondement(d=8.0):
    """Grondement chaud du noyau (boucle de 8 s) : sous-grave qui respire (42 Hz), rouleau de lave sourd, souffle
    chaud 100-380 Hz, quelques craquements de braise. Presque rien au-dessus de 400 Hz."""
    D = d + 0.6
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = np.random.default_rng(6120 + c)
        roule = lp(r.standard_normal(n), 95) * (0.65 + 0.35 * lent(D, 0.3, 6121 + c))
        roule = roule / (np.abs(roule).max() + 1e-9)
        f = 41 + 5 * lent(D, 0.25, 6123 + c)
        sub = np.sin(2 * np.pi * np.cumsum(f) / SR + c) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        sub = sub / 1.4 * (0.6 + 0.4 * lent(D, 0.35, 6125 + c))
        chaud = bp(r.standard_normal(n), 100, 380) * (0.5 + 0.5 * lent(D, 0.5, 6127 + c))
        chaud = chaud / (np.abs(chaud).max() + 1e-9)
        braise = np.zeros(n)
        for _ in range(26):
            poser(braise, lp(clic_bois(r, 700, 1900, 0.006, 0.03), 1800) * r.uniform(0.3, 1.0), r.uniform(0, D - 0.05))
        out.append(0.7 * roule + 0.6 * sub + 0.4 * chaud + 0.12 * braise)
    return boucler(st(*out), 0.6)


def s_vagues_nuit(d=10.0):
    """Vagues douces de nuit sur une plage (boucle de 10 s) : houle lente (6 s et 4 s), jamais de déferlante, écume
    très discrète. Plus sombre et plus calme que `vagues_mer`."""
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(6140 + c)
        houle = (0.5 + 0.5 * np.sin(2 * np.pi * t / 6.0 + 1.3 * c)) ** 2.2 * 0.8 + (0.5 + 0.5 * np.sin(2 * np.pi * t / 4.0 + 2.1 + c)) ** 2 * 0.35
        houle = houle * (0.85 + 0.15 * lent(D, 0.6, 6145 + c))
        bas = lp(rc.standard_normal(n), 260) * houle
        mi = bp(rc.standard_normal(n), 250, 1600) * houle ** 1.8
        ecume = hp(rc.standard_normal(n), 3200) * grain(rc, n, 0.6, 500) * np.clip(houle - 0.55, 0, None) ** 1.5
        buf += 0.8 * bas / (np.abs(bas).max() + 1e-9) + 0.5 * mi / (np.abs(mi).max() + 1e-9) + 0.1 * ecume / (np.abs(ecume).max() + 1e-9)
    return boucler(st(L, R), 0.6)


def s_grillons_tropicaux(d=8.0):
    """Grillons et rainettes d'une nuit tropicale (boucle de 8 s) : trilles plus lents et plus graves que ceux du
    désert, deux bandes d'insectes désynchronisées, une rainette lointaine qui répond."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    L1, R1 = W.grillons(D, 6160, 6, 2700, 3400, 0.8, 4, 0.05, 0.4)
    L2, R2 = W.grillons(D, 6161, 5, 3700, 4400, 1.1, 2, 0.06, 0.3)
    L3, R3 = W.grillons(D, 6162, 2, 2100, 2400, 1.6, 7, 0.04, 0.3)
    y = st(L1 + L2 + L3, R1 + R2 + R3)
    ran = np.zeros(n)
    for t0 in (1.7, 1.95, 2.2, 5.3, 5.55, 6.5):             # rainette : « pip » rond, très loin
        tp = tt(0.06)
        poser(ran, np.sin(2 * np.pi * np.cumsum(1500 + 700 * (tp / 0.06)) / SR) * np.sin(np.pi * tp / 0.06), t0, 0.12)
    y = y + mono_st(ran, 0.4)
    return boucler(reverb(y, I["air"], 0.1)[:n], 0.6)


# =====================================================================================================
# 3. S01-S03 : le trou, le globe, le crayon, le forage
# =====================================================================================================
def s_caillou_puits():
    """Un caillou lâché dans un puits sans fond (3,4 s) : « tic » du départ (0,0 s), il cogne les parois (« tk » de plus
    en plus espacés, sourds et lointains), sifflement grave qui s'éloigne ; il ne touche JAMAIS le fond : tout s'éteint
    dans le noir. Départ à 0,0 s."""
    I = irs()
    r = np.random.default_rng(6201)
    d = 3.4
    n = int(d * SR)
    x = np.zeros(n)
    poser(x, clic_bois(r, 1800, 4200, 0.006, 0.04) * 0.9, 0.0)
    for k, t0 in enumerate([0.22, 0.46, 0.76, 1.12, 1.56, 2.08, 2.7]):
        poser(x, lp(clic_bois(r, 1500, 3600, 0.008, 0.05), 3800 * 0.62 ** k), t0, 0.8 * 0.62 ** k)
    td = tt(3.0)
    f = 260 * np.exp(-td / 1.3) + 55
    ph = 2 * np.pi * np.cumsum(f) / SR
    chute = (np.sin(ph) + 0.4 * np.sin(2 * ph)) * (1 - np.exp(-td / 0.15)) * np.exp(-td / 0.95)
    poser(x, chute, 0.1, 0.05)
    poser(x, lp(bp(r.standard_normal(len(td)), 200, 900), 700) * np.exp(-td / 0.9), 0.1, 0.02)
    y = reverb(mono_st(nrm(x)), I["loin"], 0.4)[:n]
    y = y * (np.clip((d - tt(d)) / 1.4, 0, 1)[:, None] ** 1.5)
    return fondu(y, 0.0004, 0.05)


def s_zip_globe():
    """Un trait transperce le globe (0,8 s) : « zzzip » aigu qui file de gauche à droite (0,0-0,5 s), petit « tic » de la
    sortie de l'autre côté (0,52 s)."""
    I = irs()
    r = np.random.default_rng(6210)
    d = 0.8
    n = int(d * SR)
    t = tt(d)

    def g(tm, f):
        p = np.clip(tm / 0.5, 0, 1)
        fc = 900 * 8.5 ** p
        return (tm < 0.55) * np.clip(tm / 0.01, 0, 1) * np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2)
    zz = nrm(bruit_forme(d, g, 6211))
    fs = 900 * 6.0 ** np.clip(t / 0.5, 0, 1)
    ton = np.sin(2 * np.pi * np.cumsum(fs) / SR) * np.clip(1 - t / 0.52, 0, 1) ** 0.6 * (t < 0.52)
    x = np.pad(zz * 0.9 + 0.25 * ton, (0, max(0, n - len(zz))))[:n]
    poser(x, clic_bois(r, 3200, 6800, 0.004, 0.03), 0.52, 0.7)
    return finir(panoramique(nrm(x), -0.85, 0.85), 0.0005, 0.12, I["studio"], 0.1)


def s_crayon_tunnel():
    """Le crayon trace le tunnel (2,0 s) : tap de la mine (0,0 s), long trait de graphite qui descend, grain fin, la main
    qui hésite deux fois, petit tap final (1,78 s)."""
    I = irs()
    r = np.random.default_rng(6220)
    n = int(2.0 * SR)
    x = np.zeros(n)
    poser(x, clic_bois(r, 1700, 3800, 0.006, 0.03) * 0.5, 0.0)
    trait = W.trait_craie(r, 1.65)
    tc = tt(1.65)[: len(trait)]
    trait = trait * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * tc + 1.0))
    for h in (0.62, 1.12):                                  # la main hésite
        trait = trait * (1 - 0.8 * np.exp(-((tc - h) / 0.03) ** 2))
    poser(x, trait, 0.05, 1.0)
    poser(x, clic_bois(r, 1700, 3800, 0.006, 0.03) * 0.45, 1.78)
    return finir(mono_st(nrm(x)), 0.001, 0.12, I["studio"], 0.1)


def s_forage_minuscule():
    """Le forage record : un moteur minuscule et ridicule (2,6 s). « ting » de démarrage (0,0 s), pop-pop-pop aigrelet
    (0,2-1,9 s) avec un hoquet à 1,4 s, ça s'essouffle (1,9-2,5 s) et un dernier « pff »."""
    I = irs()
    r = np.random.default_rng(6230)
    d = 2.6
    n = int(d * SR)
    t = tt(d)
    reg = np.where(t < 1.9, 1.0 + 0.08 * np.sin(2 * np.pi * 3 * t), 1.0 - 0.7 * np.clip((t - 1.9) / 0.65, 0, 1))
    reg = np.where((t > 1.38) & (t < 1.5), 0.45, reg)         # le hoquet
    marche = (t > 0.2) * np.clip((2.45 - t) / 0.5, 0, 1)
    pulse = (0.5 + 0.5 * np.cos(2 * np.pi * np.cumsum(15.0 * reg) / SR)) ** 4
    porteuse = sum(np.sin(2 * np.pi * np.cumsum(210 * reg * k) / SR + k) / k for k in range(1, 7))
    moteur_ = np.tanh(1.6 * porteuse / 2.2) * (0.3 + 0.7 * pulse)
    foret = np.sin(2 * np.pi * np.cumsum(1250 * reg + 60 * np.sin(2 * np.pi * 21 * t)) / SR) * (0.5 + 0.5 * pulse)
    souffle = bp(r.standard_normal(n), 1500, 4500) * (0.3 + 0.7 * pulse) * 0.5
    y = bp(0.9 * moteur_ + 0.25 * foret + souffle, 330, 4200) * marche
    x = nrm(y) * 0.9
    poser(x, cloche(2637.0, 0.5, 0.12, r) * 0.5, 0.0)
    pf = bp(r.standard_normal(int(0.4 * SR)), 900, 3500) * np.exp(-tt(0.4) / 0.12)
    poser(x, nrm(pf), 2.18, 0.4)
    return finir(mono_st(nrm(x)), 0.002, 0.08, I["air"], 0.1)


# =====================================================================================================
# 4. S04-S05 : thermomètre, élan, plongeon
# =====================================================================================================
def s_thermometre_eclate():
    """Le thermomètre monte puis éclate (2,6 s) : le mercure grimpe (sifflement qui monte en tremblant, 0,0-1,6 s), petits
    « tic » de graduations, puis ÉCLATEMENT de verre (1,6 s = `repere_s.eclat`) : craquement, pluie d'éclats
    cristallins, petit « pop » comique."""
    I = irs()
    r = np.random.default_rng(6240)
    d = 2.6
    n = int(d * SR)
    t = tt(d)
    x = np.zeros(n)
    p = np.clip(t / 1.6, 0, 1)
    f = 420 + 2300 * p ** 1.7
    treme = 1 + 0.025 * p * np.sin(2 * np.pi * (6 + 14 * p) * t)
    ph = 2 * np.pi * np.cumsum(f * treme) / SR
    x += (np.sin(ph) + 0.25 * np.sin(2 * ph)) * (0.18 + 0.5 * p ** 1.2) * (t < 1.6) * np.clip(t / 0.05, 0, 1)
    for k in range(10):                                      # graduations
        poser(x, clic_bois(r, 3000, 5200, 0.004, 0.02) * (0.2 + 0.04 * k), 0.1 + 0.15 * k)
    te = 1.6
    poser(x, nrm(hp(r.standard_normal(int(0.08 * SR)), 2500) * np.exp(-tt(0.08) / 0.015)), te, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(160, 1.0, 0.08), (410, 0.7, 0.05)], flou=0.5)), te, 0.8)
    for k in range(18):                                      # pluie d'éclats
        fe = r.uniform(2800, 9000)
        poser(x, nrm(modes_amortis(r, tt(0.4), [(fe, 1.0, r.uniform(0.04, 0.16)), (fe * 1.52, 0.4, 0.05)], flou=0.2)),
              te + 0.03 + r.uniform(0, 0.75) ** 1.3, r.uniform(0.12, 0.5))
    tp = tt(0.35)
    poser(x, np.sin(2 * np.pi * np.cumsum(520 * np.exp(-tp / 0.12) + 160) / SR) * env_exp(tp, 0.001, 0.07), te + 0.12, 0.5)
    return finir(mono_st(nrm(x)), 0.002, 0.3, I["salle"], 0.12)


def un_pas_herbe(r, g=1.0, f=105.0):
    t = tt(0.22)
    corps = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.8 * np.exp(-t / 0.03))) / SR) * env_exp(t, 0.002, 0.045)
    mat = lp(r.standard_normal(len(t)), 260) * env_exp(t, 0.002, 0.04)
    herbe = bp(r.standard_normal(len(t)), 2200, 7500) * env_exp(t, 0.01, 0.07) * (0.5 + 0.5 * np.sin(np.pi * np.clip(t / 0.15, 0, 1)))
    return g * (0.9 * nrm(corps) + 0.7 * nrm(mat) + 0.45 * nrm(herbe))


def s_elan_pas():
    """L'élan : deux pas dans l'herbe, le second plus appuyé (0,85 s). Pas à 0,0 s et à 0,27 s (`repere_s.pas`)."""
    I = irs()
    r = np.random.default_rng(6250)
    x = np.zeros(int(0.85 * SR))
    poser(x, un_pas_herbe(r, 0.8, 100.0), 0.0)
    poser(x, un_pas_herbe(r, 1.0, 118.0), 0.27)
    poser(x, bp(r.standard_normal(int(0.25 * SR)), 2500, 6500) * env_exp(tt(0.25), 0.05, 0.1) * 0.12, 0.42)   # l'herbe qui frôle
    return finir(mono_st(nrm(x)), 0.0005, 0.1, I["air"], 0.08)


def s_plongeon():
    """Le plongeon (1,6 s) : « hop ! » étouffé de l'effort (0,0-0,17 s), puis le souffle de l'air qui s'engouffre et
    s'enfonce vers le grave (0,16-1,5 s). Saut à 0,16 s (`repere_s.saut`)."""
    I = irs()
    r = np.random.default_rng(6260)
    d = 1.6
    n = int(d * SR)
    x = np.zeros(n)
    th = tt(0.2)
    ph = 2 * np.pi * np.cumsum(135 + 70 * np.clip(th / 0.16, 0, 1)) / SR
    glotte = sum(np.sin(k * ph) / k for k in range(1, 22))
    bouche = reso(glotte, 480, 5) + 0.7 * reso(glotte, 880, 6)
    hop = nrm(bouche) * np.sin(np.pi * np.clip(th / 0.18, 0, 1)) ** 0.6 * (th < 0.18)
    h_ = bp(r.standard_normal(len(th)), 700, 3200) * env_exp(th, 0.01, 0.05)
    poser(x, hop * 0.9 + 0.35 * nrm(h_), 0.0)
    poser(x, nrm(lp(r.standard_normal(int(0.04 * SR)), 900) * np.exp(-tt(0.04) / 0.008)), 0.15, 0.5)
    dv = 1.4

    def g(tm, f):
        p = np.clip(tm / dv, 0, 1)
        fc = 3200 * 0.13 ** p
        return (tm < dv) * np.clip(tm / 0.06, 0, 1) * (1 - p) ** 0.8 * np.exp(-0.5 * (np.log2(f / fc) / 1.2) ** 2)
    poser(x, nrm(bruit_forme(dv, g, 6261)), 0.16, 0.8)
    return finir(panoramique(nrm(x), -0.1, 0.1), 0.001, 0.2, I["fosse"], 0.15)


# =====================================================================================================
# 5. S06-S08 : le vent de chute, le centre, la relance
# =====================================================================================================
def vent_chute(d, monte, graine):
    """Vent de chute : bande de bruit qui MONTE de 150 à 2 700 Hz et enfle (monte) ou l'inverse (descend), rouleau grave
    qui suit la force, sifflement résonant sur la même trajectoire. Deux canaux décorrélés."""
    n = int(round(d * SR))
    t = tt(d)
    cv = np.clip((t / d) if monte else (1 - t / d), 0, 1)
    sortie = []
    for c in range(2):
        def g(tm, f):
            pp = np.clip(tm / d, 0, 1)
            pp = pp if monte else 1 - pp
            fc = 150 * 18 ** pp
            return (0.05 + 0.95 * pp ** 1.7) * np.exp(-0.5 * (np.log2(f / fc) / 1.35) ** 2) * (1 + 0.6 * (f < 220) * pp ** 2)
        x = bruit_forme(d, g, graine + c)
        x = x / (np.abs(x).max() + 1e-9)
        src = np.random.default_rng(graine + 5 + c).standard_normal(n)
        sif = balayage_reso(src, 520 + 2300 * cv ** 1.1, 30)
        sif = sif / (np.abs(sif).max() + 1e-9) * (0.04 + 0.96 * cv ** 2.2) * 0.45
        roule = lp(np.random.default_rng(graine + 9 + c).standard_normal(n), 140)
        roule = roule / (np.abs(roule).max() + 1e-9) * cv ** 1.6 * 0.5
        rafale = 0.88 + 0.12 * lent(d, 4.0, graine + 13 + c)[:n]
        sortie.append((x + sif + roule) * rafale)
    return st(*sortie)


def s_vent_chute_monte():
    """Le vent de chute qui MONTE (3,0 s) : souffle qui s'élève de 150 à 2 700 Hz et enfle jusqu'à un plein vent qui
    s'arrête net : la chute accélère (S06, « 28 000 KM/H »)."""
    return fondu(vent_chute(3.0, True, 6300), 0.02, 0.03)


def s_vent_chute_descend():
    """Le vent qui REDESCEND (3,0 s) : plein vent qui retombe en hauteur et en force jusqu'à presque rien : la Terre
    freine (S08)."""
    return fondu(vent_chute(3.0, False, 6310), 0.01, 0.6)


def s_centre_suspendu():
    """Le passage du centre (1,5 s) : un son suspendu et cristallin, quasi silence, qui flotte (quatre partiels de verre
    très aigus qui battent lentement, voile d'air). Très doux : gain conseillé très bas."""
    I = irs()
    d = 1.5
    t = tt(d)
    out = []
    for c in range(2):
        r = np.random.default_rng(6320 + c)
        x = np.zeros(len(t))
        for f, a, dt in ((1568.0, 1.0, 1.7), (2349.3, 0.55, 2.3), (3136.0, 0.4, 1.3), (4698.6, 0.2, 2.9)):
            x += a * (np.sin(2 * np.pi * f * t + r.random() * 6) + 0.8 * np.sin(2 * np.pi * (f + dt * (1 + 0.3 * c)) * t + r.random() * 6))
        env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2.2
        voile = hp(r.standard_normal(len(t)), 5000) * env * 0.05
        out.append(x / 5.0 * env * (0.85 + 0.15 * np.sin(2 * np.pi * (3 + c) * t)) + voile)
    return fondu(reverb(st(*out), I["salle"], 0.3)[: len(t)], 0.15, 0.4)


def s_relance_whoosh():
    """La relance au centre (1,8 s) : « tu fonces » : claque d'air (0,0 s), choc sous-grave qui s'effondre, grand whoosh
    qui part vers le haut en s'élargissant, « zing » qui file. Impact à 0,03 s (`repere_s.impact`)."""
    I = irs()
    r = np.random.default_rng(6330)
    d = 1.8
    n = int(d * SR)
    t = tt(d)
    x = np.sin(2 * np.pi * np.cumsum(46 + 95 * np.exp(-t / 0.1)) / SR) * env_exp(t, 0.002, 0.42)

    def g(tm, f):
        fc = 450 + 3800 * np.exp(-tm / 0.5)
        return np.clip(tm / 0.025, 0, 1) * np.exp(-tm / 0.55) * np.exp(-0.5 * (np.log2(f / fc) / 1.5) ** 2)
    x = x + 0.9 * nrm(bruit_forme(d, g, 6331))[:n]
    tz = tt(0.45)
    poser(x, np.sin(2 * np.pi * np.cumsum(500 * 5.0 ** (tz / 0.45)) / SR) * env_exp(tz, 0.003, 0.14), 0.0, 0.35)
    poser(x, nrm(hp(r.standard_normal(int(0.05 * SR)), 1800) * np.exp(-tt(0.05) / 0.012)), 0.0, 0.8)
    return finir(panoramique(nrm(x), -0.3, 0.3), 0.0003, 0.4, I["salle"], 0.14)


# =====================================================================================================
# 6. S09-S11 : la main, le crabe, le chronomètre, les pastilles
# =====================================================================================================
def s_main_attrape():
    """La main attrape le bord : « tap » mat et satisfaisant (gant de cuir sur pierre : corps sourd à 190 Hz, claque de
    cuir, quelques grains de sable qui glissent) (0,5 s). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(6340)
    t = tt(0.5)
    corps = np.sin(2 * np.pi * np.cumsum(190 * (1 + 0.5 * np.exp(-t / 0.02))) / SR) * env_exp(t, 0.0006, 0.05)
    cuir = bp(r.standard_normal(len(t)), 700, 2600) * env_exp(t, 0.0004, 0.012)
    mat = lp(r.standard_normal(len(t)), 420) * env_exp(t, 0.0006, 0.035)
    sable = hp(r.standard_normal(len(t)), 3500) * grain(r, len(t), 0.55, 900) * env_exp(t, 0.02, 0.09) * 0.4
    x = 1.0 * nrm(corps) + 0.8 * nrm(cuir) + 0.7 * nrm(mat) + 0.2 * nrm(sable)
    x = np.tanh(1.3 * nrm(x)) / np.tanh(1.3)
    return finir(mono_st(x), 0.0002, 0.1, I["studio"], 0.1)


def s_crabe_clics():
    """Le crabe (1,7 s) : pinces qui font « tic-tic » (0,0 / 0,09 s), petite course sur le sable (0,55-1,2 s : clics
    menus alternés gauche-droite), un dernier « clic-clic » (1,45 s). Tout petit, sec."""
    I = irs()
    r = np.random.default_rng(6350)
    n = int(1.7 * SR)
    L, R = np.zeros(n), np.zeros(n)
    for t0, g in ((0.0, 1.0), (0.09, 0.8), (1.45, 0.9), (1.55, 0.7)):
        poser_st(L, R, clic_bois(r, 2800, 6200, 0.004, 0.03), t0, g, 0.3)
    t0, k = 0.04, 0                                           # petits pas ininterrompus (jamais plus de 45 ms sans clic)
    while t0 < 1.62:
        if not (abs(t0 - 0.09) < 0.02 or abs(t0 - 1.45) < 0.02 or abs(t0 - 1.55) < 0.02):
            course = 0.5 <= t0 <= 1.25
            poser_st(L, R, clic_bois(r, 2200, 5200, 0.003, 0.02), t0, (0.4 if course else 0.2) + 0.1 * (k % 2), -0.5 if k % 2 else 0.5)
        t0 += 0.04 + r.uniform(0, 0.006) + (0.0 if 0.5 <= t0 <= 1.25 else 0.0)
        k += 1
    return finir(st(L, R), 0.0005, 0.08, I["air"], 0.08)


def s_chrono_tictac():
    """Le chronomètre : tic-tac de plus en plus vite (0,0-2,0 s, de 0,3 s à 0,07 s entre deux), puis « clac » mécanique
    de l'arrêt (2,1 s = `repere_s.clac`) et « ding » clair de fin (2,12 s, do6) (3,8 s)."""
    I = irs()
    r = np.random.default_rng(6360)
    n = int(3.8 * SR)
    x = np.zeros(n)
    t0, k, T = 0.0, 0, 2.0
    while t0 < T:
        p = t0 / T
        tic = clic_bois(r, 2400 if k % 2 == 0 else 1700, 5200 if k % 2 == 0 else 3600, 0.004, 0.03)
        tc_ = tt(len(tic) / SR)
        corps = np.sin(2 * np.pi * (1100 if k % 2 == 0 else 820) * tc_) * env_exp(tc_, 0.0005, 0.007)
        poser(x, nrm(tic) * 0.8 + 0.4 * corps, t0, 0.6 + 0.4 * p)
        t0 += 0.3 * (0.07 / 0.3) ** (p ** 0.8) + 0.002
        k += 1
    tc = 2.1
    poser(x, nrm(lp(r.standard_normal(int(0.1 * SR)), 520)) * np.exp(-tt(0.1) / 0.02), tc, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.25), [(930, 1.0, 0.04), (1910, 0.8, 0.03), (3350, 0.5, 0.02)], flou=0.5)), tc, 0.9)
    poser(x, clic_bois(r, 1500, 4500, 0.006, 0.04), tc, 0.8)
    poser(x, cloche(1046.5, 1.6, 0.55, r), 2.12, 0.55)
    poser(x, cloche(1568.0, 1.2, 0.35, r), 2.12, 0.28)
    return finir(mono_st(nrm(x)), 0.0005, 0.5, I["salle"], 0.16)


def s_pop_42(graine, f_fin):
    I = irs()
    r = np.random.default_rng(graine)
    x = W.pop_core(r, f_fin, 0.5)
    return finir(mono_st(nrm(lp(x, 7000))), 0.0004, 0.15, I["studio"], 0.1)


# =====================================================================================================
# 7. Catalogue des bruitages
# =====================================================================================================
REUTILISES = ["pelleteuse_creuse", "sable_tombe", "tic_compteur_a", "tic_compteur_b", "tics_roulement", "tics_roulement_court",
              "ding_compteur", "tampon_claque", "question_pop", "mondo_apparait", "whoosh_coupe_a", "whoosh_coupe_b",
              "whoosh_recul"]
PLANS_REUTILISES = {
    "pelleteuse_creuse": "S01 la pelleteuse de la prairie qui s'active ; S03 elle regarde son godet (très bas)",
    "sable_tombe": "S05 poussière et gravats au bord du trou quand le voyageur saute ; S09 sable de l'île",
    "tic_compteur_a": "S06 compteur de vitesse 28 000 KM/H (un tic par palier)", "tic_compteur_b": "S06 (alterner avec a)",
    "tics_roulement": "S06 le compteur grimpe (finir sur le dernier chiffre) ; S02 « 12 742 KM »",
    "tics_roulement_court": "S02 la ligne de mesure qui se déroule ; S06",
    "ding_compteur": "S06 « 28 000 KM/H » atteint ; S10 « 42:00 » si on veut un ding plus long",
    "tampon_claque": "S11 étiquettes, « 42 » tamponné ; S04 « ≈ 5 500 °C »",
    "question_pop": "S01 « ? » de Mondo ; S11 si une étiquette interroge",
    "mondo_apparait": "S01, S05, S07, S11 : l'entrée de Mondo (les 4 moments)",
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04, S08->S09, S10->S11",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S05->S06, S06->S07",
    "whoosh_recul": "S01 recul dans l'espace sur « à travers la Terre » ; S11 recul final sur le globe",
}


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        "oiseaux_prairie": (s_oiseaux_prairie, "Oiseaux de prairie un matin d'été : trois espèces qui se répondent, pépiements, brise douce. Boucle de 8 s.", "S01, S05 (fond de la prairie, très bas)", "ambiance", B_),
        "caillou_puits": (s_caillou_puits, "Caillou lâché dans un puits sans fond : « tic » du départ (0,0 s), il cogne les parois de plus en plus loin et sourd, sifflement grave qui s'éloigne, JAMAIS d'impact : tout s'éteint (3,4 s).", "S01 le voyageur penché laisse tomber un caillou (caler le départ sur la main qui lâche)", "bruitage", {"repere_s": {"depart": 0.0}}),
        "zip_globe": (s_zip_globe, "Le trait transperce le globe : « zzzip » aigu de gauche à droite (0,0-0,5 s) et « tic » de la sortie à 0,52 s (0,8 s).", "S01 sur « à travers la Terre » : le trait qui traverse le globe", "bruitage", {"repere_s": {"entree": 0.0, "sortie": 0.52}}),
        "crayon_tunnel": (s_crayon_tunnel, "Le crayon trace le tunnel : tap de mine (0,0 s), long trait de graphite avec deux hésitations (0,05-1,7 s), tap final à 1,78 s (2,0 s).", "S02 le tunnel se dessine de haut en bas (caler le début sur le premier trait)", "bruitage", {"repere_s": {"debut": 0.0, "fin": 1.78}}),
        "forage_minuscule": (s_forage_minuscule, "Forage record : petit moteur ridicule, « ting » de démarrage (0,0 s), pop-pop-pop aigrelet, hoquet à 1,4 s, il s'essouffle et fait « pff » (2,6 s).", "S03 la tour de forage minuscule sur le haut de la coupe", "bruitage", {"repere_s": {"demarre": 0.0, "hoquet": 1.4, "pff": 2.18}}),
        "noyau_grondement": (s_noyau_grondement, "Grondement chaud du noyau : sous-grave qui respire (42 Hz), lave sourde, braises. Boucle de 8 s, presque rien au-dessus de 400 Hz.", "S04 le noyau qui pulse ; S07 le centre (très bas, avant le silence)", "ambiance", B_),
        "thermometre_eclate": (s_thermometre_eclate, "Le thermomètre : le mercure monte en sifflant et tremblant (0,0-1,6 s), il éclate (1,6 s) : craquement, pluie d'éclats de verre, petit « pop » (2,6 s).", "S04 « ≈ 5 500 °C » : le thermomètre éclate (caler 1,6 s sur l'éclatement)", "bruitage", {"repere_s": {"eclat": 1.6}}),
        "elan_pas": (s_elan_pas, "Élan : deux pas dans l'herbe, le second plus appuyé (0,85 s). Pas à 0,0 s et 0,27 s.", "S05 le voyageur prend son élan", "bruitage", {"repere_s": {"pas": [0.0, 0.27]}}),
        "plongeon": (s_plongeon, "Plongeon : « hop ! » étouffé (0,0-0,17 s) puis souffle d'air qui s'engouffre vers le grave (1,6 s). Saut à 0,16 s.", "S05 sur « sautes » (caler 0,16 s sur le décollage)", "bruitage", {"repere_s": {"hop": 0.0, "saut": 0.16}}),
        "vent_chute_monte": (s_vent_chute_monte, "Vent de chute qui MONTE en hauteur (150 -> 2 700 Hz) et en force sur 3,0 s, plein vent à la fin, arrêt net.", "S06 la chute accélère (3,0 s : caler la FIN sur « 28 000 KM/H » / la coupe vers S07)", "bruitage", {"repere_s": {"fin": 3.0}}),
        "vent_chute_descend": (s_vent_chute_descend, "Vent qui REDESCEND en hauteur et en force sur 3,0 s : plein vent puis presque rien (freinage).", "S08 la Terre freine (caler le DÉBUT sur « freine, »)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "centre_suspendu": (s_centre_suspendu, "Passage du centre : son suspendu et cristallin, quasi silence, qui flotte 1,5 s (partiels de verre aigus qui battent, voile d'air). TRÈS doux.", "S07 le centre : apesanteur, « 0 KG » (mixer à -28 dB ou plus, musique coupée)", "habillage", {"repere_s": {"milieu": 0.75}, "gain_db": -28.0}),
        "relance_whoosh": (s_relance_whoosh, "Relance au centre : claque d'air (0,0 s), choc sous-grave (0,03 s), grand whoosh qui part vers le haut, « zing » (1,8 s).", "S07 sur « Mais tu fonces » : la vitesse reprend d'un coup (caler 0,03 s)", "bruitage", {"repere_s": {"impact": 0.03}}),
        "main_attrape": (s_main_attrape, "La main attrape le bord : « tap » mat de gant de cuir sur la pierre, grains de sable (0,5 s). Impact à 0,0 s.", "S09 sur « le bord » : la main se referme sur le bord du trou", "bruitage", {"repere_s": {"impact": 0.0}}),
        "vagues_nuit": (s_vagues_nuit, "Vagues douces de nuit sur la plage : houle lente (6 s et 4 s), écume discrète. Boucle de 10 s.", "S09, S10 (fond de l'île, bas)", "ambiance", B_),
        "grillons_tropicaux": (s_grillons_tropicaux, "Grillons et rainettes de nuit tropicale : trilles lents, deux bandes d'insectes, rainette lointaine. Boucle de 8 s.", "S09, S10 (fond de l'île)", "ambiance", B_),
        "crabe_clics": (s_crabe_clics, "Le crabe : pinces « tic-tic » (0,0 s), petite course de clics menus (0,55-1,2 s), « clic-clic » final (1,45 s) (1,7 s).", "S09 le crabe qui regarde le voyageur", "bruitage", {"repere_s": {"pinces": 0.0, "course": 0.55, "final": 1.45}}),
        "chrono_tictac": (s_chrono_tictac, "Chronomètre : tic-tac qui accélère (0,0-2,0 s), « clac » mécanique à 2,1 s puis « ding » clair (do6) à 2,12 s (3,8 s).", "S10 le chronomètre claque sur « 42:00 » (caler 2,1 s sur le « 42:00 »)", "habillage", {"repere_s": {"clac": 2.1, "ding": 2.12}}),
        "pop_42_a": (lambda: s_pop_42(6401, 523.3), "Pop de la pastille « 42 », première hauteur (do5, 0,5 s). Alterner a -> d : quatre hauteurs montantes (do, mi, sol, do).", "S11 les pastilles « 42 » qui apparaissent sur les tunnels (a, b, c, d dans l'ordre)", "habillage", {"repere_s": {"pop": 0.0}}),
        "pop_42_b": (lambda: s_pop_42(6402, 659.3), "Pop de la pastille « 42 », deuxième hauteur (mi5).", "S11 (2e pastille)", "habillage", {"repere_s": {"pop": 0.0}}),
        "pop_42_c": (lambda: s_pop_42(6403, 784.0), "Pop de la pastille « 42 », troisième hauteur (sol5).", "S11 (3e pastille)", "habillage", {"repere_s": {"pop": 0.0}}),
        "pop_42_d": (lambda: s_pop_42(6404, 1046.5), "Pop de la pastille « 42 », quatrième hauteur (do6).", "S11 (4e pastille)", "habillage", {"repere_s": {"pop": 0.0}}),
    }
    ancien = PS.catalogue(M)
    for nom in REUTILISES:
        fn, desc, plans, categorie, extra = ancien[nom]
        cat[nom] = (fn, desc + " (repris de la vidéo 5)", PLANS_REUTILISES.get(nom, plans), categorie, extra)
    return cat


GROUPES = [("pop_42_a", "pop_42_b", "pop_42_c", "pop_42_d"), ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b")]


# =====================================================================================================
# 8. La musique : curieux et joueur -> tension amusée -> grand élan -> course -> suspension -> descente -> île -> joie
# =====================================================================================================
CH = {
    "C": (36, [60, 64, 67]), "Am": (45, [57, 60, 64]), "F": (41, [60, 65, 69]), "G": (43, [59, 62, 67]),
    "G7": (43, [59, 62, 65]), "Dm": (38, [62, 65, 69]), "E7": (40, [56, 62, 64]), "Em7": (40, [59, 62, 67]),
    "Fmaj7": (41, [60, 64, 69]), "Am7": (45, [60, 64, 67]), "Dm7": (38, [60, 65, 69]),
}
GAMME = [0, 2, 4, 5, 7, 9, 11]                                     # do majeur


def degre(i, base=60):
    """i-ième degré de la gamme de do majeur à partir de `base` (peut être négatif)."""
    return base + 12 * (i // 7) + GAMME[i % 7]


def coupe(x, dur, rel=0.03):
    return fondu(x[: int(round(dur * SR))], 0.0003, rel)


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(6500)
    sections = {}
    info = {"temps_forts": [], "sections": [], "grilles": {}, "sources": {}}
    T_FIN = M.d["fin"]["from"] / FPS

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

    def clar(S, m, t0, vel, dur, g, pan=0.1, envoi=0.3):
        S["melodie"].poser(coupe(W.i_clarinette(n2f(m), hv(vel), dur, r), dur + 0.1, 0.06), hu(t0, 0.003), g, pan, envoi)

    def basson(S, m, t0, vel, dur, g=0.35, pan=-0.1):
        S["basse"].poser(coupe(W.i_basson(n2f(m), hv(vel), dur, r), dur + 0.08, 0.05), hu(t0, 0.003), g, pan, 0.08)

    def bassiste(S, m, t0, vel, dur, g=0.5):
        S["basse"].poser(coupe(i_basse(n2f(m), hv(vel), dur, r), dur + 0.15, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def glock(S, m, t0, vel, g=0.1, pan=0.3):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def harpe(S, m, t0, vel, g=0.2, pan=0.0, envoi=0.3):
        S["melodie"].poser(i_harpe(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, envoi)

    def cor(S, m, t0, vel, dur, g=0.17, pan=0.1):
        S["melodie"].poser(coupe(i_cor(n2f(m), vel, dur, r), dur + 0.2, 0.08), t0, g, pan, 0.4)

    def caisse(S, t0, vel, g=0.2, pan=0.1):
        S["percussions"].poser(PK.p_caisse_claire(hv(vel), r), hu(t0, 0.003), g, pan, 0.12)

    def wood(S, t0, vel, g, aigu=False, pan=0.0):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, pan, 0.15)

    def tek(S, t0, vel, g, pan=0.2):
        S["percussions"].poser(p_tek(hv(vel), r), hu(t0), g, pan, 0.15)

    def grosse(S, t0, vel, g=0.25):
        S["percussions"].poser(p_grosse(vel, r), t0, g, 0.0, 0.14)

    def cymbale(S, t0, g=0.12, d=2.0, tau=0.6):
        S["percussions"].poser(p_cymbale(r, d, tau), t0, g, 0.0, 0.2)

    def montee(S, t0, t1, g=0.2):
        S["percussions"].poser(p_montee(t1 - t0, int(r.integers(1 << 20))), t0, g, 0.0, 0.1)

    def nappe(S, notes, ta, tb, g, fc=1800, att=0.5, rel=0.5):
        Lp, Rp = i_nappe(notes, (tb - ta) + 0.15, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.5)

    def accord_pizz(S, nom, t0, vel=0.8, g=0.32, dur=0.35):
        for j, m in enumerate(CH[nom][1]):
            pizz(S, m, t0 + j * 0.012, vel, dur, g, -0.3 + 0.3 * j, 0.25)

    def roulement(S, ta, tb, vmax, g=0.2, pas0=0.07, pas1=0.035):
        t0, i = ta, 0
        while t0 < tb - 0.02:
            p = (t0 - ta) / max(tb - ta, 1e-3)
            caisse(S, t0, vmax * (0.25 + 0.75 * p), g, 0.15 if i % 2 else -0.05)
            t0 += pas0 + (pas1 - pas0) * p
            i += 1

    def grille(points, pas, nom):
        a = ancres(points, pas)
        gr = Grille(a)
        info["grilles"][nom] = {"ancres": [(round(x, 3), int(k)) for x, k in a], "pas_s": [round(p, 3) for p in gr.pas()]}
        return gr, a

    def note_marche(nom, q, suivant):
        racine, tons = CH[nom]
        rel = [(m - racine) % 12 for m in tons]
        tierce = racine + next((x for x in rel if x in (3, 4)), 4)
        quinte = racine + 7
        if q % 4 == 0:
            return racine
        if q % 4 == 1:
            return tierce
        if q % 4 == 2:
            return quinte
        if suivant and suivant != nom:
            rs = CH[suivant][0]
            return rs - 1 if rs - 1 > racine - 8 else rs + 1
        return racine + 12 if racine < 44 else racine

    def groove(S, g, b0, b1, prog, tmax, stab=0.0, arp=None, arp_g=0.22, arp_vel=0.5, basse_g=0.42, wd=0.0, arp_dur=0.22):
        """Basse qui marche, contretemps de pizzicati, arpège de marimba, woodblock : cycle d'accords entre les temps b0 et b1."""
        b, i = b0, 0
        while b < b1 - 1e-6:
            nom, ln = prog[i % len(prog)]
            ln = min(ln, b1 - b)
            t0, t1 = g(b), g(b + ln)
            if t0 >= tmax:
                break
            racine, tons = CH[nom]
            suivant = prog[(i + 1) % len(prog)][0]
            dur_b = (t1 - t0) / ln
            for q in range(int(ln)):
                ts = g(b + q)
                if ts >= tmax:
                    break
                m = note_marche(nom, q, suivant if q == int(ln) - 1 else None)
                bassiste(S, m, ts, 0.8 if q % 2 == 0 else 0.6, dur_b * 0.78, basse_g)
            if stab > 0:
                for q in np.arange(0.5, ln, 1.0):
                    if g(b + q) >= tmax:
                        break
                    if int(q) % 2 == 1:
                        for j, m in enumerate(tons):
                            pizz(S, m, g(b + q) + j * 0.012, 0.55, 0.3, stab * 0.4, -0.3 + 0.3 * j, 0.25)
            if arp:
                for s in range(int(ln * 2)):
                    idx = arp[s % len(arp)]
                    if idx is None:
                        continue
                    m = tons[idx % len(tons)] + 12 * (idx // len(tons)) + 12
                    ts = g(b + s / 2)
                    if ts >= tmax:
                        break
                    marimba(S, m, ts, arp_vel * (1.0 if s % 2 == 0 else 0.75), arp_dur, arp_g, 0.35 - 0.15 * (s % 5))
            if wd > 0:
                for q in range(int(ln)):
                    if g(b + q + 0.5) >= tmax:
                        break
                    wood(S, g(b + q + 0.5), 0.35, wd, bool(q % 2), 0.3 if q % 2 else -0.3)
            b += ln
            i += 1

    # --- repères dans la voix --------------------------------------------------------------------
    s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11 = [M.plan(f"S{k:02d}")[0] for k in range(1, 12)]
    t_trou = mot("L01", "trou")
    t_terre = mot("L01", "terre")
    t_treize = mot("L02", "treize")
    t_km2 = mot("L02", "kilomètres")
    t_12 = mot("L03", "12")
    t_egr = mot("L03", "égratignure")
    t_centre = mot("L04", "centre")
    t_chaud = mot("L04", "chaud")
    t_soleil = mot("L04", "soleil")
    t_imag = mot("L05", "imaginons")
    t_tu5 = mot("L05", "tu")
    t_saute = mot("L05", "sautes")
    t_28 = mot("L06", "vingt-huit")
    t_heure = mot("L06", "heure")
    t_pese = mot("L07", "pèses")
    t_rien = mot("L07", "rien")
    t_mais = mot("L07", "mais")
    t_freine = mot("L08", "freine")
    t_plus8 = mot("L08", "plus", 1)
    t_bord = mot("L09", "bord")
    t_pile = mot("L09", "pile")
    t_42a = mot("L10", "42")
    t_tok = mot("L11", "paris")
    t_42b = mot("L11", "42")
    t_aussi = mot("L11", "aussi")
    info["sources"] = {"minutage": "mots de la voix (aucun repère de chapitre)",
                       "mots": {"terre": round(t_terre, 2), "sautes": round(t_saute, 2), "mais": round(t_mais, 2),
                                "freine": round(t_freine, 2), "bord": round(t_bord, 2), "42": round(t_42a, 2), "aussi": round(t_aussi, 2)}}

    # =================================================================================================
    # A (S01-S03) : curieux et joueur, do majeur, pizzicati et marimba
    # =================================================================================================
    SA = section("A")
    gA, aA = grille([0.0, t_terre, t_treize, t_egr, s04], 0.46, "A")
    b_terre, b_treize, b_egr = aA[1][1], aA[2][1], aA[3][1]
    groove(SA, gA, 0, b_terre, [("C", 4), ("Am", 4), ("F", 4), ("G7", 4)], t_terre - 0.1, stab=0.4, arp=[0, 1, 2, 1], arp_g=0.2, arp_vel=0.45, basse_g=0.4)
    for k, (m, du) in enumerate(((72, 0.18), (76, 0.18), (79, 0.18), (76, 0.3))):           # « et si on creusait... » : motif curieux
        marimba(SA, m, 0.12 + 0.2 * k, 0.65, du, 0.24, -0.3 + 0.2 * k)
    pizz(SA, 43, t_trou, 0.8, 0.3, 0.3, -0.3)                                                # « trou » : un plop grave
    pizz(SA, 36, t_trou + 0.04, 0.8, 0.4, 0.3, -0.3)
    fort("trou", t_trou, "« trou » : plop de pizzicati graves")
    for j, m in enumerate((43, 55, 59, 62, 65, 71)):                                         # « à travers la Terre ? » : la question reste en l'air
        harpe(SA, m, t_terre - 0.02 + j * 0.03, 0.8, 0.2, -0.5 + 0.2 * j)
    clar(SA, 79, t_terre + 0.02, 0.6, 0.6, 0.16, 0.2)
    glock(SA, 103, t_terre + 0.08, 0.5, 0.1)
    nappe(SA, [55, 59, 62, 65], t_terre, s02 + 0.2, 0.12, 1500, 0.15, 0.3)
    fort("terre", t_terre, "« Terre ? » : sol 7 suspendu, harpe et clarinette (la question reste en l'air)")
    t_run0, t_run1 = t_treize - 0.35, t_km2 + 0.4                                            # S02 : le marimba monte avec la distance
    nr = 14
    for k in range(nr):
        marimba(SA, degre(k, 55), t_run0 + (t_run1 - t_run0) * k / (nr - 1), 0.45 + 0.4 * k / nr, 0.2, 0.2, -0.5 + 1.0 * k / nr)
    groove(SA, gA, b_terre, b_treize, [("F", 4), ("G7", 4)], t_treize, stab=0.4, basse_g=0.4)
    accord_pizz(SA, "C", t_run1 + 0.05, 0.85, 0.3, 0.4)
    bassiste(SA, 36, t_run1 + 0.05, 0.85, 0.5, 0.42)
    fort("treize_mille", t_treize, "« treize mille » : le marimba monte avec la distance")
    for k, tt_ in enumerate((s03 + 0.35, s03 + 0.55, s03 + 0.75, t_12 - 0.1, t_12 + 0.1, t_12 + 0.3)):   # S03 : tout petits « tip tip tip » de forage
        pizz(SA, 84 + (k % 3) * 2, tt_, 0.5, 0.12, 0.2, 0.3 - 0.2 * (k % 3), 0.3)
    bassiste(SA, 43, s03 + 0.3, 0.7, 1.4, 0.3)
    bassiste(SA, 36, t_12 - 0.2, 0.7, 1.4, 0.3)
    wood(SA, t_12, 0.4, 0.2, True, 0.3)
    for m, du, dt in ((76, 0.28, 0.0), (74, 0.28, 0.3), (71, 0.8, 0.62)):                     # « une égratignure. » : « wah wah waaah »
        basson(SA, m, t_egr + 0.15 + dt, 0.8, du, 0.5)
    fort("egratignure", t_egr, "« égratignure. » : basson qui se dégonfle (wah wah waaah)")
    nappe(SA, [48, 55, 60, 64], s03, s04, 0.08, 1300, 0.6, 0.5)

    # =================================================================================================
    # B (S04) : tension amusée sur la chaleur (la mineur), basse en pédale, pizzicati sournois
    # =================================================================================================
    SB = section("B")
    gB, aB = grille([s04, t_centre, t_chaud, t_soleil, s05], 0.4, "B")
    groove(SB, gB, 0, aB[3][1], [("Am", 4), ("E7", 4), ("Dm", 2), ("E7", 2)], t_soleil + 0.02, stab=0.5, basse_g=0.4, wd=0.2)
    for k in range(6):                                                                       # trémolo de marimba qui chauffe
        marimba(SB, degre(5 + (k % 3), 57), t_centre + 0.15 * k, 0.4 + 0.07 * k, 0.12, 0.17, -0.3 + 0.12 * k)
    basson(SB, 57, t_centre, 0.8, 0.5, 0.5)
    montee(SB, t_chaud - 0.1, t_soleil, 0.16)
    roulement(SB, t_chaud + 0.1, t_soleil, 0.9, 0.17)
    nappe(SB, [45, 57, 60, 64], t_chaud, t_soleil, 0.16, 1400, 0.5, 0.1)
    fort("chaud", t_chaud, "« chaud » : la nappe et le roulement montent (tension amusée)")
    for j, m in enumerate((40, 52, 56, 59, 62, 68)):                                         # « Soleil. » : l'accord de mi 7 claque
        harpe(SB, m, t_soleil + j * 0.025, 0.85, 0.2, -0.5 + 0.2 * j)
    accord_pizz(SB, "E7", t_soleil, 0.9, 0.36, 0.4)
    glock(SB, 100, t_soleil + 0.02, 0.6, 0.12)
    cymbale(SB, t_soleil, 0.12, 1.2, 0.35)
    grosse(SB, t_soleil, 0.7, 0.24)
    bassiste(SB, 40, t_soleil, 0.9, 0.5, 0.45)
    fort("soleil", t_soleil, "« Soleil. » : accord de mi 7, harpe, glockenspiel, cymbale")
    for k, tt_ in enumerate((t_soleil + 0.2, t_soleil + 0.34, t_soleil + 0.48)):             # petits « pic pic » : le thermomètre monte
        pizz(SB, 88 + 2 * k, tt_, 0.5, 0.1, 0.18, 0.4 - 0.3 * k, 0.3)

    # =================================================================================================
    # C (S05) : « imaginons » puis le GRAND ÉLAN sur « sautes »
    # =================================================================================================
    SC = section("C")
    for j, m in enumerate((48, 55, 60, 64, 67, 72, 76)):                                      # « imaginons » : la harpe ouvre la porte
        harpe(SC, m, t_imag + j * 0.04, 0.65, 0.2, -0.5 + 0.14 * j)
    glock(SC, 100, t_imag + 0.05, 0.5, 0.1)
    glock(SC, 105, t_imag + 0.2, 0.4, 0.08, -0.3)
    for k in range(7):
        pizz(SC, degre(k % 4 * 2 - 2, 60), t_imag + 0.55 + 0.16 * k, 0.5, 0.15, 0.18, -0.4 + 0.15 * k)
    bassiste(SC, 36, t_imag, 0.8, 1.0, 0.4)
    bassiste(SC, 43, t_imag + 0.5, 0.7, 0.8, 0.36)
    for k, m in enumerate((degre(0, 60), degre(2, 60), degre(4, 60), degre(7, 60))):         # « que le tunnel tienne. » : fanfare timide
        clar(SC, m, mot("L05", "que") + 0.3 * k, 0.5, 0.3, 0.14, 0.2)
    roulement(SC, t_tu5 - 0.1, t_saute, 1.0, 0.2, 0.08, 0.035)
    montee(SC, t_tu5 - 0.1, t_saute, 0.22)
    nr = 9
    for k in range(nr):                                                                      # gamme qui s'élance
        marimba(SC, degre(k, 60), t_tu5 - 0.05 + (t_saute - t_tu5 + 0.05) * k / nr, 0.5 + 0.35 * k / nr, 0.15, 0.2, -0.5 + k / nr)
    fort("elan", t_tu5, "« Tu » : le roulement et la gamme s'élancent")
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72, 76, 79, 84)):                         # « sautes » : GRAND ÉLAN
        harpe(SC, m, t_saute + j * 0.03, 0.9, 0.22, -0.6 + 0.13 * j)
    cor(SC, 72, t_saute, 0.8, 1.4, 0.2, 0.1)
    cor(SC, 67, t_saute, 0.7, 1.4, 0.15, -0.1)
    glock(SC, 103, t_saute, 0.6, 0.12)
    glock(SC, 108, t_saute + 0.09, 0.45, 0.09, -0.3)
    grosse(SC, t_saute, 0.9, 0.3)
    cymbale(SC, t_saute, 0.16, 2.0, 0.7)
    bassiste(SC, 36, t_saute, 0.95, 1.2, 0.5)
    nappe(SC, [48, 55, 60, 64, 67], t_saute, s06, 0.18, 2200, 0.1, 0.4)
    accord_pizz(SC, "C", t_saute + 0.02, 0.9, 0.3, 0.4)
    for k in range(4):                                                                       # arpèges qui sautent
        marimba(SC, degre(2 * k, 72), t_saute + 0.5 + 0.12 * k, 0.6, 0.15, 0.18, 0.3 - 0.2 * k)
    fort("saute", t_saute, "« sautes ! » : GRAND ÉLAN, harpe en glissando, cors, grosse caisse, cymbale")

    # =================================================================================================
    # D (S06) : la course ascendante pendant l'accélération (marimba/pizzicati de plus en plus serrés, basse qui monte)
    # =================================================================================================
    SD = section("D")
    tD1 = s07 - 0.1                                           # dernière note juste avant le centre
    k, tk = 0, s06 + 0.1
    pas0, pas1 = 0.2, 0.055
    while tk < tD1 - 0.04:
        p = (tk - s06) / (tD1 - s06)
        m = min(degre(k % 9 + 2 * (k // 9), 55), 100)
        (marimba if k % 2 == 0 else pizz)(SD, m, tk, 0.45 + 0.45 * p, 0.12, 0.2 + 0.05 * p, -0.5 + (k % 7) / 7.0)
        tk += pas0 * (pas1 / pas0) ** p
        k += 1
    for q, m in enumerate((36, 38, 40, 41, 43, 45, 47, 48)):                                 # la basse grimpe d'un degré à chaque temps
        bassiste(SD, m, s06 + 0.05 + q * (s07 - s06 - 0.3) / 8, 0.8, 0.35, 0.42)
    nb = int((tD1 - s06) / 0.09)
    for kk in range(0, nb, 2):
        tq = s06 + 0.1 + kk * 0.09 * (1 - 0.4 * kk / max(1, nb))
        if tq < tD1:
            tek(SD, tq, 0.4 + 0.4 * kk / max(1, nb), 0.1)
    montee(SD, t_28 - 0.5, tD1, 0.2)
    roulement(SD, t_28, tD1, 1.0, 0.2, 0.06, 0.03)
    for j, m in enumerate((55, 59, 62, 67, 71, 74, 79, 83)):                                  # « vingt-huit mille » : la harpe s'emballe
        harpe(SD, m, t_28 + j * 0.05, 0.7, 0.18, -0.4 + 0.12 * j)
    cor(SD, 72, t_28, 0.7, 0.9, 0.15, 0.1)
    fort("vingt_huit", t_28, "« vingt-huit mille » : harpe et cor, la course s'emballe")
    nappe(SD, [48, 55, 60, 64, 67], s06 + 0.4, tD1, 0.13, 2400, 0.8, 0.05)
    cor(SD, 76, t_heure, 0.85, max(0.3, tD1 - t_heure), 0.2, 0.1)
    glock(SD, 108, tD1 - 0.12, 0.6, 0.1)
    fort("course", s06, "S06 : course ascendante (gamme de plus en plus serrée, basse qui monte, roulement), coupée net avant le centre")

    # =================================================================================================
    # E (S07 avant « Mais ») : SUSPENSION totale : une nappe aérienne et quelques glockenspiels qui flottent
    # =================================================================================================
    SE = section("E")
    nappe(SE, [72, 79, 84, 88, 91], s07 + 0.05, t_mais - 0.12, 0.2, 3500, 0.9, 0.5)
    for k, (m, tk) in enumerate(((103, s07 + 0.5), (96, s07 + 0.95), (100, t_pese + 0.1), (108, t_rien + 0.1))):
        glock(SE, m, tk, 0.4, 0.1, -0.4 + 0.3 * k)
    harpe(SE, 79, s07 + 0.2, 0.3, 0.1, 0.0, 0.5)
    fort("suspension", s07, "S07 : suspension totale au centre (nappe aérienne + glockenspiels qui flottent)")

    # =================================================================================================
    # F (S07 « Mais tu fonces ») : la relance, puissante
    # =================================================================================================
    SF = section("F")
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72, 76, 79, 84, 88)):
        harpe(SF, m, t_mais + j * 0.025, 0.9, 0.2, -0.6 + 0.11 * j)
    cor(SF, 72, t_mais + 0.02, 0.9, 1.2, 0.22, 0.1)
    cor(SF, 67, t_mais + 0.02, 0.8, 1.2, 0.16, -0.1)
    grosse(SF, t_mais + 0.02, 0.95, 0.32)
    cymbale(SF, t_mais, 0.18, 1.8, 0.6)
    bassiste(SF, 36, t_mais + 0.02, 0.95, 0.9, 0.5)
    glock(SF, 103, t_mais + 0.02, 0.6, 0.12)
    for k in range(int((s08 - t_mais) / 0.075)):                                             # course de marimba en doubles croches
        tk = t_mais + 0.1 + 0.075 * k
        if tk < s08 - 0.05:
            marimba(SF, degre(k % 10, 62) + 12 * (k // 10), tk, 0.7, 0.1, 0.2, -0.5 + (k % 5) / 5.0)
    for k in range(int((s08 - t_mais) / 0.15)):
        wood(SF, t_mais + 0.1 + 0.15 * k, 0.5, 0.14, bool(k % 2), 0.3 if k % 2 else -0.3)
    nappe(SF, [48, 55, 60, 64, 67], t_mais, s08 + 0.1, 0.2, 2600, 0.05, 0.4)
    fort("fonces", t_mais, "« Mais » : la relance, accord plein, harpe, cors, grosse caisse, course de marimba")

    # =================================================================================================
    # G (S08) : descente apaisée au freinage : ritardando, notes de plus en plus espacées, cordes chaudes
    # =================================================================================================
    SG = section("G")
    t_g1 = s09 - 0.25
    k, tk = 0, s08 + 0.12
    while tk < t_g1:
        p = (tk - s08) / (t_g1 - s08)
        m = max(52, min(degre(max(9 - k, -4), 60), 95))
        (marimba if k % 2 == 0 else pizz)(SG, m, tk, 0.7 - 0.25 * p, 0.25 + 0.3 * p, 0.2, 0.4 - 0.8 * (k % 5) / 5.0, 0.3)
        tk += 0.1 * (0.6 / 0.1) ** p
        k += 1
    for m, dtq in ((53, 0.0), (48, 1.0), (45, 1.9), (41, 2.6)):
        if s08 + dtq < t_g1:
            bassiste(SG, m, s08 + 0.08 + dtq, 0.7, 1.0, 0.4)
    nappe(SG, [53, 57, 60, 65], s08, t_plus8, 0.17, 1500, 0.6, 0.6)
    nappe(SG, [48, 55, 60, 64, 67], t_plus8, s09, 0.17, 1400, 0.5, 1.2)
    cor(SG, 65, t_freine, 0.55, 1.2, 0.14, 0.1)
    clar(SG, 72, t_plus8, 0.4, 0.8, 0.12, 0.2)
    for j, m in enumerate((55, 64, 71, 79)):                                                 # le dernier soupir de harpe
        harpe(SG, m, t_g1 - 0.2 + j * 0.06, 0.45, 0.14, -0.3 + 0.2 * j)
    fort("freine", t_freine, "« freine, » : cor doux, cordes chaudes, la descente ralentit (ritardando)")

    # =================================================================================================
    # H (S09) : émerveillement doux sur l'île : cordes, harpe, glockenspiel (les étoiles), clarinette
    # =================================================================================================
    SH = section("H")
    gH, aH = grille([s09, t_pile, t_bord, s10], 0.55, "H")
    prH = [("Fmaj7", 4), ("Em7", 4), ("Am7", 4), ("G", 4)]
    b, i = 0, 0
    while b < aH[3][1] - 0.01:
        nom, ln = prH[i % 4]
        ln = min(ln, aH[3][1] - b)
        ta, tb = gH(b), gH(b + ln)
        racine, tons = CH[nom]
        Lp, Rp = i_nappe(tons + [racine + 12], (tb - ta) + 0.3, 1700, r, 0.5, 0.7)
        SH["nappe"].poser_st(Lp, Rp, ta - 0.03, 0.17, envoi=0.5)
        bassiste(SH, racine, ta, 0.65, (tb - ta) * 0.9, 0.34)
        for s_, idx in enumerate((0, 1, 2, 1, 2, 1, 0, 1)):
            ts = ta + s_ * ((tb - ta) / 8.0)
            if ts < min(tb - 0.05, t_bord):
                harpe(SH, tons[idx % 3] + 12 * (1 + (s_ % 2)), ts, 0.45, 0.16, -0.4 + 0.1 * s_, 0.35)
        b += ln
        i += 1
    for k, (m, tk) in enumerate(((100, s09 + 0.3), (103, s09 + 0.9), (96, s09 + 1.5), (108, s09 + 2.0), (100, t_pile + 0.1), (105, t_pile + 0.4))):
        if tk < t_bord:
            glock(SH, m, tk, 0.4, 0.09, -0.5 + 0.25 * k)                                      # les étoiles de l'île
    clar(SH, 76, s09 + 0.5, 0.45, 0.8, 0.12, 0.2)
    clar(SH, 79, s09 + 1.4, 0.45, 0.9, 0.12, 0.2)
    clar(SH, 77, t_pile, 0.45, 0.9, 0.12, 0.2)
    clar(SH, 72, t_bord - 0.5, 0.5, 0.9, 0.14, 0.2)
    for j, m in enumerate((48, 55, 60, 64, 67, 72, 76, 79)):                                  # « bord. » : il l'attrape, soupir de soulagement
        harpe(SH, m, t_bord + j * 0.04, 0.75, 0.2, -0.5 + 0.14 * j)
    glock(SH, 103, t_bord, 0.6, 0.12)
    cor(SH, 67, t_bord, 0.6, 1.0, 0.15, 0.1)
    fort("bord", t_bord, "« bord. » : il l'attrape ; harpe et glockenspiel, soupir de soulagement")

    # =================================================================================================
    # I (S10-S11) : résolution joyeuse en do majeur, marimba + pizzicati, accord final et clin d'oeil
    # =================================================================================================
    SI = section("I")
    gI, aI = grille([s10, t_42a, s11, t_tok, t_42b, t_aussi], 0.46, "I")
    groove(SI, gI, 0, aI[5][1], [("C", 4), ("Am", 4), ("F", 4), ("G", 4)], t_aussi - 0.05, stab=0.55, arp=[0, 1, 2, 1, 2, 1], arp_g=0.24, arp_vel=0.55, basse_g=0.44, wd=0.18)
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72, 76)):                                  # « 42 » : accord et fanfare
        harpe(SI, m, t_42a + j * 0.03, 0.85, 0.2, -0.5 + 0.14 * j)
    cor(SI, 72, t_42a, 0.8, 1.2, 0.18, 0.1)
    glock(SI, 103, t_42a, 0.6, 0.12)
    grosse(SI, t_42a, 0.8, 0.26)
    cymbale(SI, t_42a, 0.12, 1.5, 0.5)
    fort("42", t_42a, "« 42 » : le chronomètre claque, accord de do majeur et fanfare")
    for k, m in enumerate((84, 88, 91, 96)):                                                  # « Paris-Tokyo » : deux points reliés
        glock(SI, m, t_tok + 0.12 * k, 0.5, 0.1, -0.5 + 0.35 * k)
    clar(SI, 79, s11 + 0.2, 0.45, 0.5, 0.12, 0.2)
    clar(SI, 76, mot("L11", "tunnel"), 0.5, 0.4, 0.14, 0.2)
    clar(SI, 79, mot("L11", "même"), 0.5, 0.4, 0.14, 0.2)
    for k in range(3):                                                                       # « 42 minutes » : marimba qui tombe juste
        marimba(SI, (72, 76, 79)[k], t_42b + 0.3 * k, 0.8, 0.3, 0.26, 0.4 - 0.4 * k)
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72, 76)):                                  # « aussi. » : accord final
        harpe(SI, m, t_aussi + j * 0.03, 0.85, 0.2, -0.5 + 0.14 * j)
    d_fin = max(0.5, T_FIN - 0.1 - t_aussi)
    nappe(SI, [36, 48, 55, 60, 64, 67], t_aussi, T_FIN - 0.1, 0.2, 2000, 0.05, 0.5)
    cor(SI, 72, t_aussi, 0.7, d_fin * 0.8, 0.15, 0.1)
    glock(SI, 103, t_aussi, 0.55, 0.12)
    glock(SI, 108, t_aussi + 0.09, 0.4, 0.08, -0.3)
    SI["basse"].poser(i_basse(n2f(36), 0.9, d_fin * 0.7, r), t_aussi, 0.5, 0.0, 0.04)
    grosse(SI, t_aussi, 0.7, 0.22)
    pizz(SI, 55, t_aussi + 0.7, 0.8, 0.2, 0.3, -0.2)                                          # le clin d'oeil : sol - do
    pizz(SI, 60, t_aussi + 0.9, 0.9, 0.3, 0.34, 0.2)
    fort("aussi", t_aussi, "« aussi. » : accord de do majeur final, clin d'oeil de pizzicati (sol - do)")

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, équilibrage automatique de la sonie par section, enveloppes
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    ir_sec = {"A": I["air"], "B": I["air"], "C": I["studio"], "D": I["air"], "E": I["salle"], "F": I["salle"], "G": I["salle"],
              "H": I["salle"], "I": I["salle"]}
    fin = np.clip((T_FIN - t) / 0.9, 0, 1) ** 1.5
    EQ = {"A": {"percussions": 9.0, "melodie": 2.0}, "B": {"percussions": 9.0, "melodie": 2.0}, "C": {"percussions": 8.0, "melodie": 2.0},
          "D": {"percussions": 8.0, "melodie": 3.0}, "E": {"melodie": 3.0}, "F": {"percussions": 6.0, "melodie": 2.0},
          "G": {"percussions": 6.0, "melodie": 3.0}, "H": {"percussions": 6.0, "melodie": 2.0}, "I": {"percussions": 6.0, "melodie": 1.0}}
    bornes = [("A", "curieux et joueur (S01-S03)", 0.0, s04, "do majeur, basse qui marche, pizzicati et marimba ; la question reste en l'air sur « Terre ? » ; marimba qui monte avec les kilomètres ; basson qui se dégonfle sur « égratignure »"),
              ("B", "tension amusée sur la chaleur (S04)", s04, s05, "la mineur, basse en pédale, pizzicati sournois, nappe et roulement qui montent, accord de mi 7 sur « Soleil. »"),
              ("C", "imaginons, le grand élan (S05)", s05, s06, "harpe magique sur « imaginons », roulement et gamme, GRAND ÉLAN sur « sautes ! »"),
              ("D", "la course ascendante (S06)", s06, s07, "marimba et pizzicati de plus en plus serrés, basse qui monte, roulement, coupée net avant le centre"),
              ("E", "suspension au centre (S07)", s07, t_mais - 0.05, "quasi silence : nappe aérienne et glockenspiels qui flottent"),
              ("F", "la relance (S07)", t_mais - 0.05, s08, "« Mais tu fonces » : accord plein, harpe, cors, grosse caisse, course de marimba"),
              ("G", "descente apaisée (S08)", s08, s09, "ritardando : notes de plus en plus espacées, cor doux, cordes chaudes"),
              ("H", "émerveillement sur l'île (S09)", s09, s10, "Fmaj7 / Em7 / Am7 / G : cordes, harpe, glockenspiel (les étoiles), clarinette ; soupir sur « bord. »"),
              ("I", "résolution joyeuse (S10-S11)", s10, T_FIN, "do majeur vif : marimba, pizzicati, fanfare sur « 42 », accord final sur « aussi. », clin d'oeil, éteinte avant la fin de marque")]
    CIBLE = {"A": -19.0, "B": -20.0, "C": -19.0, "D": -18.5, "E": -29.0, "F": -17.5, "G": -22.0, "H": -21.5, "I": -19.0}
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
    for nom, titre, a, b_, note in bornes:
        mix_s = sum(rendu[nom].values())
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 12.0))
        gains[nom] = round(gdb, 1)
        for k in STEMS:
            stems[k] += rendu[nom][k] * 10 ** (gdb / 20) * fin[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.44 * lp(stems["percussions"], 90, 2)
    for nom, titre, a, b_, note in bornes:
        gr = info["grilles"].get(nom)
        info["sections"].append({"nom": nom, "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)),
                                 "pas_s": gr["pas_s"] if gr else None, "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    return stems, info


# =====================================================================================================
# 9. Mesures, contrôles, catalogue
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
    print(f"1. minutage : {M.d['duration']} images ({M.duree:.2f} s), {len(M.cues)} repères de chapitres")
    cat = catalogue(M)
    chemin_json = TUNNEL / "sons.json"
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
    # `--seulement musique` : on ne refait que la musique (aucun bruitage régénéré, ceux qui existent sont gardés)
    seuls_bruits = None if seulement is None else (seulement - {"musique"})
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        if seuls_bruits is None or nom in seuls_bruits or not chemin.exists():
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
            ecrire_wav(chemin, x)
            regenere = True
    for groupe in GROUPES:                                     # les prises d'un même son à la même sonie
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
        lignes_loud.append(f"{nom:<22}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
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
        print("   RMS des pistes (dBFS) :", rms, "| gains de section (dB) :", info["gains_section_db"])
        apres = mix[int((info["fin_musique_s"] + 0.05) * SR):] * g
        niveau_apres = round(float(20 * np.log10(np.abs(apres).max() + 1e-12)), 1) if len(apres) else None
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "do majeur (curieux, élan, course, île, résolution), la mineur (la chaleur), suspension aérienne au centre",
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "grilles": info["grilles"], "sources": info["sources"],
            "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": int(round(info["fin_musique_s"] * FPS)),
            "niveau_apres_fin_dbfs": niveau_apres,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {s["id"]: [s["from"], s["to"]] for s in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain "
                    "que musique.wav (leur somme redonne musique.wav). La musique est DÉJÀ éteinte à fin_musique_s (= début "
                    "de la fin de marque, fondu de 0,9 s) : rien à couper. Si le minutage change : "
                    "python audio/tunnel_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s["nom"]: lufs_int(xm[int(s["debut_s"] * SR):int(s["fin_s"] * SR)]) for s in info["sections"]}
    desc_stems = {"percussions": "caisse claire discrète, grosse caisse, woodblock, tek, cymbale douce, souffles de montée",
                  "basse": "basse ronde qui marche, basson malicieux", "melodie": "pizzicati, marimba, clarinette, cor doux, harpe, glockenspiel",
                  "nappe": "cordes tenues et nappe aérienne du centre"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, les temps forts et la fin.",
        "plans": "S01 à S11 (éteinte avant la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-24.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<22}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S11", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<22}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/tunnel_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (pop_42 a-d, tic a-b, whoosh a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30)"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
    P.planche_detail(["caillou_puits", "zip_globe", "thermometre_eclate", "main_attrape", "chrono_tictac"], CONTROLE / "detail_chocs.png")
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
