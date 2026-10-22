"""Bibliothèque sonore + musique de la vidéo 14 « Comment quatre murs deviennent une maison » (série CHANTIERS, ≈ 65 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et habillage sont IMPORTÉS de pyramide_sons, hoover_sons, chicago_sons, chaloupe_sons, termites_sons,
gibraltar_sons… (rien n'y est modifié). Ce script ajoute : le « clac » de pièce posée (leitmotiv), les briques et les tuiles en rafale,
l'hiver (vent, glace qui gonfle et craque, mur qui se fend), la tranchée, le béton, l'humidité qui grimpe, la bande étanche (zip),
la pluie (herbe, toit), la flaque, le seau (ploc), le toit qui se plie, le rideau d'eau, la gouttière, l'eau en tuyau, le poêle,
la chaleur, la laine, la douche, la casserole, le souffle, la buée, la VMC, la porte, les volets, le paillasson, les oiseaux de
printemps, et la musique « tuto chill » calée sur le minutage (pulsation régulière, relances sur chaque « Alors… », chaleureuse à la fin).

Relancer (depuis la racine du projet) :
    python audio/maison_sons.py                       # tout (bruitages + musique + contrôles)
    python audio/maison_sons.py --sans-musique        # bruitages seulement
    python audio/maison_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts)
    python audio/maison_sons.py --seulement clac_a,porte_pose --sans-musique
    python audio/maison_sons.py --cache               # minutage du dernier passage (pas d'esbuild)

Sorties : public/blocs/maison/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS, le niveau se règle au
mixage avec gain_db_conseille), src/blocs/maison/sons.json (+ clés "_musique", "_info"), contrôles dans out/blocs/maison/son_controle/.
"""
import json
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
import chicago_sons as C  # noqa: E402
import hoover_sons as H  # noqa: E402
import chaloupe_sons as CH  # noqa: E402
import termites_sons as T  # noqa: E402
import gibraltar_sons as G  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, grain, hp, i_basse, i_nappe,
    i_marimba, i_glock, i_pizz, i_cor, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm,
    p_woodblock, p_tronc, p_shaker, p_doum, p_grosse, p_clap, p_cymbale, poser, reso, reverb, st, tt, bruit_forme, craquer, clic_bois,
)
from hoover_sons import rng, bruit, enrouler, choc, clac, gloup, tink, clic_net, pan_poser  # noqa: E402

MAI = PROJET / "src" / "blocs" / "maison"
DOSSIER_SON = PROJET / "public" / "blocs" / "maison" / "son"
REL_SON = "blocs/maison/son"
CONTROLE = PROJET / "out" / "blocs" / "maison" / "son_controle"
TMP = PROJET / "out" / "blocs" / "maison" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON)
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/maison/timing';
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


def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    try:
        (TMP / "cues_sons.ts").write_text(_ts_extraction(), encoding="utf-8")
        data = H._bundle(TMP / "cues_sons.ts", TMP / "cues_sons.cjs")
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


def _fin_n(n, x):
    return np.pad(x, ((0, max(0, n - len(x))), (0, 0)) if x.ndim == 2 else (0, max(0, n - len(x))))[:n]


def _sortie_st(L, R, n, ir="air", hum=0.1, a=0.0005, rel=0.2):
    y = reverb(st(L[:n], R[:n]), irs()[ir], hum)[:n]
    return fondu(y, a, rel)


def _sortie_mono(x, ir="air", hum=0.1, a=0.0003, rel=0.2, pan=0.0):
    y = reverb(mono_st(nrm(x), pan), irs()[ir], hum)[: len(x)]
    return fondu(y, a, rel)


# =====================================================================================================
# 2. Le leitmotiv, les briques, les tuiles, les pièces qui se posent
# =====================================================================================================
def s_clac_piece(graine, e):
    """LEITMOTIV : une pièce qui se pose sur la maison : « tak » sec, corps de bois-brique qui répond, « tonk » sourd, petit rebond (0,5 s). Impact à 0,0 s."""
    r = rng(graine)
    x = np.zeros(int(0.5 * SR))
    poser(x, clac(r, e), 0.0, 0.9)
    poser(x, nrm(modes_amortis(r, tt(0.25), [(430 * e, 1.0, 0.07), (910 * e, 0.55, 0.05), (1650 * e, 0.3, 0.03)], flou=0.5)), 0.003, 0.45)
    poser(x, clac(r, e * 1.18), 0.082, 0.3)
    return mono_st(fondu(nrm(x), 0.0001, 0.12))


def brique(r, e):
    """Une brique de terre cuite qui se cale : tak sec + corps creux (0,16 s)."""
    x = np.zeros(int(0.16 * SR))
    poser(x, nrm(modes_amortis(r, tt(0.06), [(2600 * e, 1.0, 0.0035), (4300 * e, 0.6, 0.0025)], flou=0.8)), 0.0, 0.6)
    poser(x, nrm(modes_amortis(r, tt(0.14), [(900 * e, 1.0, 0.03), (1750 * e, 0.6, 0.02), (2700 * e, 0.3, 0.012)], flou=0.4)), 0.0, 0.8)
    return fondu(nrm(x), 0.0001, 0.04)


def tuile(r, e):
    """Une tuile de terre cuite qui claque sur la précédente : tintement sec de céramique + corps creux (0,22 s)."""
    x = np.zeros(int(0.22 * SR))
    poser(x, nrm(modes_amortis(r, tt(0.18), [(1250 * e, 1.0, 0.016), (2100 * e, 0.7, 0.011), (3400 * e, 0.45, 0.007), (5200 * e, 0.25, 0.004)], flou=0.5)), 0.0, 0.8)
    poser(x, nrm(modes_amortis(r, tt(0.1), [(520 * e, 1.0, 0.03), (880 * e, 0.5, 0.02)], flou=0.4)), 0.001, 0.5)
    m = 200
    poser(x, nrm(bp(r.standard_normal(m), 2500, 7000) * np.hanning(m)), 0.0, 0.4)
    return fondu(nrm(x), 0.0001, 0.05)


def s_briques_rafale(d=2.6, rangees=12, fin=2.05, graine=7010):
    """Les murs montent rangée par rangée : une salve de 4 briques par rangée (0,0 s -> `fin`), de plus en plus rapprochées et aiguës,
    gros « tonk » du dernier rang et poussière à `fin` + 0,1 s."""
    r = rng(graine)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for i in range(rangees):
        t0 = fin * (i / (rangees - 1)) ** 0.9
        e = 1.0 + 0.25 * i / rangees
        for j, dt in enumerate((0.0, 0.02, 0.045, 0.07)):
            pan_poser(L, R, brique(r, e * float(r.uniform(0.95, 1.06))), t0 + dt, 0.4 + 0.4 * i / rangees, float(r.uniform(-0.9, 0.9)))
    pan_poser(L, R, choc(r, 3.0, 0.9, 0.7), fin + 0.1, 0.9, 0.0)
    pan_poser(L, R, clac(r, 0.8), fin + 0.1, 0.65, 0.0)
    pan_poser(L, R, nrm(bruit(r, int(1.0 * SR), 800, 4500)) * np.exp(-tt(1.0) / 0.4), fin + 0.15, 0.16, 0.0)
    return _sortie_st(L, R, n, "air", 0.1, 0.0003, 0.4)


def s_tuiles_rafale(d=3.6, rangees=8, fin=2.7, graine=7020):
    """Les tuiles se posent du bas vers le faîte : 8 rangées de 5 tuiles qui claquent en se chevauchant (0,15 -> `fin`), de plus en plus
    aiguës, « tonk » de faîtage à `fin` + 0,2 s."""
    r = rng(graine)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for i in range(rangees):
        t0 = 0.15 + (fin - 0.15) * (i / (rangees - 1)) ** 0.9
        e = 0.9 + 0.35 * i / rangees
        sens = 1 if i % 2 == 0 else -1
        for j in range(5):
            pan_poser(L, R, tuile(r, e * float(r.uniform(0.96, 1.05))), t0 + 0.032 * j, 0.45 + 0.4 * i / rangees, sens * (-0.8 + 1.6 * j / 4))
    fa = nrm(modes_amortis(r, tt(0.5), [(700, 1.0, 0.09), (1450, 0.6, 0.06), (2800, 0.35, 0.03)], flou=0.5))
    pan_poser(L, R, fa, fin + 0.2, 0.8, 0.0)
    pan_poser(L, R, choc(r, 2.0, 0.8, 0.5), fin + 0.2, 0.55, 0.0)
    return _sortie_st(L, R, n, "air", 0.1, 0.0003, 0.4)


def s_tuile_pose(graine, e):
    """UNE tuile qui se pose (0,4 s) : tintement de céramique et petit rebond."""
    r = rng(graine)
    x = np.zeros(int(0.4 * SR))
    poser(x, tuile(r, e), 0.0, 1.0)
    poser(x, tuile(r, e * 1.1), 0.07, 0.25)
    return mono_st(fondu(nrm(x), 0.0001, 0.1))


def s_dalle_pose(d=1.3):
    """Le toit plat (grande dalle) se pose : choc grave et large à 0,0 s, « clac » sourd, poussière."""
    r = rng(7030)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, choc(r, 3.6, 0.6, 0.9), 0.0, 1.0)
    poser(x, nrm(clac(r, 0.7)), 0.0, 0.7)
    poser(x, nrm(modes_amortis(r, tt(0.7), [(95, 1.0, 0.18), (190, 0.6, 0.1), (420, 0.4, 0.06)], glisse=0.1, flou=0.4)), 0.004, 0.6)
    poser(x, nrm(bruit(r, int(1.0 * SR), 700, 4000)) * np.exp(-tt(1.0) / 0.35), 0.03, 0.14)
    return _sortie_mono(x, "air", 0.12, 0.0003, 0.3)


def s_toit_plie(d=2.4):
    """Le toit plat se plie en deux pentes : poutres qui gémissent (0,0-1,1 s), puis gros « clac » de bois à 1,15 s, poussière."""
    r = rng(7040)
    n = int(round(d * SR))
    x = np.zeros(n)
    gem = P.grincement(r, 1.1, 8, 20, modes=((150, 9, 1.0), (330, 9, 0.7), (720, 8, 0.4), (1400, 6, 0.2)))
    poser(x, nrm(gem) * 0.7, 0.0, 1.0)
    poser(x, P.corde(r, 0.8, 380, 620, 8, 22) * 0.35, 0.2, 1.0)
    poser(x, nrm(clac(r, 0.75)), 1.15, 1.0)
    poser(x, choc(r, 3.0, 0.8, 0.8), 1.15, 0.8)
    poser(x, nrm(modes_amortis(r, tt(0.5), [(260, 1.0, 0.1), (560, 0.6, 0.07), (1100, 0.35, 0.04)], flou=0.5)), 1.16, 0.55)
    poser(x, nrm(bruit(r, int(1.1 * SR), 900, 4500)) * np.exp(-tt(1.1) / 0.4), 1.2, 0.12)
    return _sortie_mono(x, "air", 0.12, 0.003, 0.3)


def s_gouttiere_pose(graine, e, d=1.4):
    """Un élément de zinc se clipse : « tonk » métallique creux à 0,0 s, résonance du tube, deux clics de fixation (0,12 et 0,2 s)."""
    r = rng(graine)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, nrm(modes_amortis(r, tt(1.0), [(620 * e, 1.0, 0.28), (1350 * e, 0.7, 0.2), (2400 * e, 0.45, 0.12), (3900 * e, 0.25, 0.07)], flou=0.3)), 0.0, 1.0)
    poser(x, nrm(bp(r.standard_normal(400), 1800, 6500) * np.hanning(400)), 0.0, 0.5)
    poser(x, choc(r, 1.0, 0.6, 0.3), 0.0, 0.4)
    poser(x, nrm(clic_net(r, 2900, 10)), 0.12, 0.5)
    poser(x, nrm(clic_net(r, 3700, 10)), 0.2, 0.4)
    return _sortie_mono(x, "air", 0.12, 0.0002, 0.35)


def s_volet_clac(graine, e):
    """Volets de bois peints : petit grincement de gond (0,0-0,17 s), puis « clac » de planches contre le mur à 0,17 s, rebond (0,9 s)."""
    r = rng(graine)
    n = int(round(0.9 * SR))
    x = np.zeros(n)
    poser(x, P.corde(r, 0.18, 1300 * e, 1700 * e, 20, 40) * 0.25, 0.0, 1.0)
    t0 = 0.17
    poser(x, nrm(modes_amortis(r, tt(0.3), [(820 * e, 1.0, 0.05), (1500 * e, 0.7, 0.035), (2600 * e, 0.45, 0.02), (4100 * e, 0.25, 0.01)], flou=0.6)), t0, 0.9)
    poser(x, nrm(bp(r.standard_normal(300), 2200, 7000) * np.hanning(300)), t0, 0.6)
    poser(x, choc(r, 1.4, 0.8, 0.3), t0, 0.35)
    poser(x, nrm(modes_amortis(r, tt(0.2), [(900 * e, 1.0, 0.03), (1700 * e, 0.5, 0.02)], flou=0.5)), t0 + 0.075, 0.33)
    return mono_st(fondu(nrm(x), 0.0003, 0.2))


def s_porte_pose(d=2.0):
    """La porte se pose : air déplacé et gond (0,0-0,4 s), « THUD » de bois plein à 0,42 s, loquet qui claque (0,5 et 0,56 s), résonance."""
    r = rng(7060)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    m = int(0.5 * SR)
    whoomp = nrm(bruit_forme(0.5, lambda tm, f: (f > 40) / (1 + (f / 500.0) ** 2) * np.exp(-0.5 * ((tm - 0.3) / 0.15) ** 2), 7061))[:m]
    pan_poser(L, R, whoomp, 0.0, 0.35, 0.0)
    pan_poser(L, R, P.corde(r, 0.35, 520, 760, 16, 30) * 0.5, 0.0, 0.4, -0.2)
    th = np.zeros(int(0.9 * SR))
    poser(th, choc(r, 3.5, 0.8, 0.8), 0.0, 1.0)
    poser(th, nrm(modes_amortis(r, tt(0.6), [(150, 1.0, 0.09), (310, 0.7, 0.06), (700, 0.4, 0.04)], flou=0.5)), 0.002, 0.8)
    pan_poser(L, R, th, 0.42, 1.0, 0.0)
    pan_poser(L, R, nrm(clic_net(r, 2300, 9)), 0.5, 0.5, 0.1)
    pan_poser(L, R, nrm(clic_net(r, 3300, 9)), 0.56, 0.4, 0.1)
    pan_poser(L, R, nrm(modes_amortis(r, tt(0.4), [(210, 1.0, 0.1), (460, 0.5, 0.05)], flou=0.4)), 0.6, 0.25, 0.0)
    return _sortie_st(L, R, n, "air", 0.12, 0.003, 0.3)


def s_paillasson_frotte(d=2.0):
    """Frotti d'un paillasson de fibres : trois passages de semelle râpeux (0,10 / 0,62 / 1,15 s), petit appui à chaque début."""
    r = rng(7090)
    n = int(round(d * SR))
    x = np.zeros(n)
    for t0 in (0.10, 0.62, 1.15):
        m = int(0.34 * SR)
        env = np.sin(np.pi * np.arange(m) / m) ** 0.8
        sw = nrm(bp(r.standard_normal(m), 1100, 6500) * grain(r, m, 0.55, 1100)) * env
        sw = sw + 0.5 * nrm(bp(r.standard_normal(m), 300, 1100) * grain(r, m, 0.6, 500)) * env
        poser(x, nrm(sw), t0, 0.8)
        poser(x, nrm(lp(r.standard_normal(500), 300) * np.hanning(500)), t0, 0.3)
    return mono_st(fondu(nrm(x), 0.003, 0.15))


# =====================================================================================================
# 3. L'hiver : vent, glace, mur qui se fend ; la tranchée, le béton
# =====================================================================================================
def s_vent_hiver(d=10.0, xf=0.8):
    """Vent d'hiver glacé : souffle large en rafales, sifflements aigus qui dérivent, grésil de neige. Boucle."""
    D = d + xf
    v = P.vent(D, 7100, souffle_fc=520, sifflets=((320, 460, 0.2), (780, 1050, 0.1)), sable=0.22, rafales=0.5)
    return boucler(v / (np.abs(v).max() + 1e-9), xf)


def s_bascule_hiver(d=2.2):
    """Le décor bascule en hiver : coup de vent glacé qui monte (sommet à 0,9 s), scintillement de givre qui s'éparpille (0,5-2,0 s)."""
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        def g(tm, f):
            fc = 400.0 * (9.0 ** np.clip(tm / 0.9, 0, 1)) * (1.0 - 0.45 * np.clip((tm - 0.9) / 1.2, 0, 1))
            return np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2) * np.exp(-0.5 * ((tm - 0.9) / 0.45) ** 2)
        buf += nrm(bruit_forme(d, g, 7110 + c))[:n] * 0.9
    sc = H.s_scintillement(1.6, 7112, 0.9)
    poser(L, sc[:, 0], 0.5, 0.5)
    poser(R, sc[:, 1], 0.5, 0.5)
    return fondu(st(L, R), 0.01, 0.5)


def s_glace_craque(graine, taille):
    """Glace qui craque : claquement vitreux net à 0,0 s, résonance cristalline, fissures qui filent (0,05-0,5 s), gémissement grave (1,5 s)."""
    r = rng(graine)
    d = 1.5
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, nrm(hp(r.standard_normal(900), 2500) * np.hanning(900)), 0.0, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.9), [(2100 / taille ** 0.2, 1.0, 0.25), (3300 / taille ** 0.2, 0.7, 0.18), (5200, 0.5, 0.12), (7100, 0.3, 0.08)], flou=0.3)), 0.0, 0.7)
    for k in range(6):
        tk = 0.05 + 0.45 * ((k + r.random()) / 6) ** 1.2
        poser(x, nrm(reso(clic_net(r, 3500, 8), float(r.uniform(2500, 6500)), 12)), tk, 0.45 / (1 + 0.3 * k))
    poser(x, choc(r, 2.0 * taille, 0.5, 0.5), 0.0, 0.5)
    poser(x, P.corde(r, 0.9, 190, 140, 6, 14) * 0.3, 0.45, 1.0)
    return _sortie_mono(x, "air", 0.12, 0.0003, 0.3)


def s_glace_gonfle(d=3.0):
    """L'eau du sol gèle et gonfle : gémissements graves de plus en plus forts (0-2,6 s), petits craquements de cristaux qui s'accumulent."""
    r = rng(7120)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    gem = P.grincement(r, 2.6, 5, 17, modes=((120, 10, 1.0), (260, 9, 0.7), (520, 8, 0.5), (1000, 6, 0.2)))
    poser(x, nrm(gem) * np.linspace(0.3, 1.0, len(gem)), 0.0, 0.8)
    x += nrm(lp(r.standard_normal(n), 90, 3)) * np.clip(t / 2.4, 0, 1) ** 1.5 * np.clip((d - t) / 0.4, 0, 1) * 0.35
    for k in range(10 + int(14 * d)):
        tk = (d - 0.2) * (r.random() ** 0.6)
        poser(x, nrm(reso(clic_net(r, 3500, 8), float(r.uniform(2800, 7000)), 14)), tk, 0.12 + 0.28 * tk / d)
    return _sortie_mono(x, "air", 0.12, 0.01, 0.4)


def s_coin_souleve(d=1.8):
    """Le coin du mur se soulève : pierre qui racle (0,0-0,9 s), puis « tonk » sourd d'arrêt à 1,0 s, grains qui tombent."""
    r = rng(7130)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.1, 0, 1) * np.clip((0.95 - t) / 0.12, 0, 1)
    x = P.raclement(r, n, env, bande=(150, 2400), seuil=0.75, f_grain=320, grave=0.6, crisse=0.2)
    x = nrm(x) * 0.8
    poser(x, choc(r, 2.8, 0.8, 0.7), 1.0, 1.0)
    for _ in range(8):
        m = int(r.uniform(0.002, 0.006) * SR)
        poser(x, bp(r.standard_normal(m), 1500, 5000) * np.hanning(m), r.uniform(1.05, 1.6), r.uniform(0.1, 0.3))
    return _sortie_mono(x, "air", 0.1, 0.01, 0.3)


def s_mur_fend(d=3.0):
    """Le mur se fend : craquement net à 0,0 s, fissure en zigzag (claquements alternés gauche-droite à 0,15 / 0,3 / 0,42 / 0,58 s), éclats qui tombent, poussière."""
    r = rng(7140)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    pan_poser(L, R, nrm(H.craque_beton(r, 1.3, 1.0)), 0.0, 1.0, 0.0)
    for k, tk in enumerate((0.15, 0.30, 0.42, 0.58)):
        snap = np.zeros(1000)
        snap[:700] = nrm(hp(r.standard_normal(700), 1200 + 600 * k) * np.hanning(700))
        pan_poser(L, R, snap + 0.5 * nrm(reso(clic_net(r), 600 + 300 * k, 8)), tk, 0.7, -0.8 if k % 2 == 0 else 0.8)
    for tk, ta in ((0.85, 0.7), (1.1, 1.0), (1.55, 1.6)):
        pan_poser(L, R, choc(r, ta, 0.8, 0.4), tk, 0.45, float(r.uniform(-0.6, 0.6)))
    pan_poser(L, R, nrm(lp(r.standard_normal(n), 180, 3)) * np.exp(-tt(d) / 0.9) * 0.4, 0.0, 0.6, 0.0)
    pan_poser(L, R, nrm(bruit(r, int(1.6 * SR), 1500, 6500)) * np.exp(-tt(1.6) / 0.5), 0.1, 0.1, 0.0)
    return _sortie_st(L, R, n, "air", 0.12, 0.0003, 0.5)


def s_fissure_ferme(d=1.0):
    """La fissure se referme (craquement joué à l'envers) : grains qui reviennent, souffle qui enfle, « clac » sec à 0,95 s."""
    r = rng(7150)
    x = H.craque_beton(r, 0.9, 0.9, 5)
    x = nrm(x[: int(d * SR)])[::-1]
    m = np.concatenate([x, np.zeros(int(0.1 * SR))])[: int(d * SR)]
    return mono_st(fondu(nrm(m), 0.02, 0.02))


def s_tranchee_ouvre(d=2.8):
    """On creuse la tranchée sous les murs : terre qui s'ouvre et racle (0,0-1,7 s), mottes qui retombent (« pof » sourds), grondement, poussière."""
    r = rng(7160)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    env = np.clip(t / 0.15, 0, 1) * np.clip((1.8 - t) / 0.4, 0, 1)
    rac = P.raclement(r, n, env, bande=(120, 2000), seuil=0.7, f_grain=260, grave=0.7, crisse=0.15)
    pan_poser(L, R, nrm(rac), 0.0, 0.7, 0.0)
    pan_poser(L, R, nrm(lp(r.standard_normal(n), 140, 3)) * np.clip(t / 0.6, 0, 1) * np.clip((d - 0.4 - t) / 1.2, 0, 1), 0.0, 0.5, 0.0)
    tk = 0.5
    while tk < 2.3:
        pof = nrm(lp(r.standard_normal(int(0.25 * SR)), 520, 3)) * np.exp(-tt(0.25) / 0.06)
        pan_poser(L, R, pof, tk, float(r.uniform(0.4, 0.9)), float(r.uniform(-0.7, 0.7)))
        pan_poser(L, R, gloup(r, 110, 0.15, 0.5), tk, 0.25, 0.0)
        tk += r.exponential(0.2) + 0.1
    pan_poser(L, R, nrm(bruit(r, int(1.5 * SR), 1200, 5500)) * np.exp(-tt(1.5) / 0.6), 0.2, 0.1, 0.0)
    return _sortie_st(L, R, n, "air", 0.1, 0.01, 0.5)


def s_maison_se_pose(d=1.8):
    """La maison se repose, droite, sur ses fondations : lourd choc grave à 0,0 s, craquement de tassement, grains et poussière."""
    r = rng(7170)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, choc(r, 5.0, 0.9, 1.0), 0.0, 1.0)
    poser(x, nrm(modes_amortis(r, tt(1.0), [(70, 1.0, 0.25), (140, 0.7, 0.15), (320, 0.5, 0.08)], glisse=0.12, flou=0.4)), 0.003, 0.9)
    poser(x, nrm(clac(r, 0.7)), 0.0, 0.55)
    for _ in range(9):
        m = int(r.uniform(0.002, 0.006) * SR)
        poser(x, bp(r.standard_normal(m), 1500, 5000) * np.hanning(m), r.uniform(0.05, 0.9), r.uniform(0.1, 0.3))
    poser(x, nrm(bruit(r, int(1.4 * SR), 700, 4000)) * np.exp(-tt(1.4) / 0.5), 0.05, 0.14)
    return _sortie_mono(x, "air", 0.12, 0.0002, 0.4)


def s_pointilles_bleus(d=1.7):
    """La ligne pointillée de la limite du gel se dessine : douze petits tics cristallins qui montent (0,0-1,1 s), « ting » de givre à 1,2 s."""
    r = rng(7180)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k in range(12):
        pan_poser(L, R, tink(3000 * 2 ** (k / 24), 0.03, 0.12, ((1.0, 1.0), (2.3, 0.3)), r), 0.1 * k, 0.5, -0.6 + 1.2 * k / 11)
    pan_poser(L, R, tink(4698, 0.5, 1.0, ((1.0, 1.0), (2.76, 0.25), (5.4, 0.1)), r), 1.2, 0.5, 0.0)
    return _sortie_st(L, R, n, "salle", 0.15, 0.0005, 0.4)


# =====================================================================================================
# 4. L'humidité, la bande étanche, la pluie, l'eau
# =====================================================================================================
def s_humidite_grimpe(d=3.8):
    """L'humidité grimpe dans les briques : petit grésillement mouillé qui monte en hauteur (0,0-3,4 s), minuscules « plic » de plus en plus aigus."""
    r = rng(7200)
    n = int(round(d * SR))
    t = tt(d)

    def g(tm, f):
        fc = 1500.0 * 4.0 ** np.clip(tm / (d - 0.3), 0, 1)
        return np.exp(-0.5 * (np.log2(f / fc) / 0.8) ** 2) * np.clip(tm / 0.4, 0, 1) * np.clip((d - tm) / 0.4, 0, 1)
    out = []
    for c in range(2):
        rc = rng(7201 + c)
        s = nrm(bruit_forme(d, g, 7203 + c))[:n] * (0.2 + 0.8 * grain(rc, n, 0.5, 2500))
        out.append(nrm(s))
    y = st(*out) * 0.8
    gt = np.zeros(n)
    for _ in range(int(d * 12)):
        u = float(r.uniform(0.1, d - 0.2))
        poser(gt, P.goutte(r, 600 + 1500 * u / d * float(r.uniform(0.8, 1.2)), 0.007, 1.3, 0.04), u, float(r.uniform(0.1, 0.3)))
    return fondu(y + mono_st(gt) * 0.6, 0.02, 0.4)


def s_moisissure_pousse(d=1.5):
    """La moisissure gagne le mur : quatre « bloup » mous qui s'enfoncent (0,0 / 0,22 / 0,45 / 0,75 s), léger chuintement."""
    r = rng(7210)
    n = int(round(d * SR))
    x = np.zeros(n)
    for k, tk in enumerate((0.0, 0.22, 0.45, 0.75)):
        poser(x, gloup(r, 330 - 40 * k, 0.16), tk, 0.9 - 0.12 * k)
    poser(x, nrm(bruit(r, n, 700, 2600)) * lent(d, 4, 7211) * np.exp(-tt(d) / 0.7), 0.0, 0.12)
    return _sortie_mono(x, "studio", 0.1, 0.003, 0.3)


def s_sucre_trempe(d=2.0):
    """Le sucre trempé dans le café : « blup » mou à 0,0 s, effervescence fine qui monte (0,15-1,5 s), pétillements."""
    r = rng(7220)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    poser(x, gloup(r, 260, 0.2), 0.0, 1.0)
    fiz = nrm(hp(r.standard_normal(n), 3000) * grain(r, n, 0.6, 3000)) * np.clip((t - 0.1) / 0.5, 0, 1) * np.clip((1.7 - t) / 0.6, 0, 1)
    x += 0.4 * fiz
    for _ in range(14):
        u = float(r.uniform(0.2, 1.6))
        poser(x, P.goutte(r, float(r.uniform(900, 2400)), 0.006, 1.4, 0.04), u, float(r.uniform(0.1, 0.25)))
    return _sortie_mono(x, "studio", 0.1, 0.003, 0.3)


def s_bande_glisse(d=1.3):
    """La bande étanche glisse entre le béton et les briques (zip) : ratchet qui accélère (60 -> 130 par s), friction lisse (0,05-0,85 s), « tup » d'arrêt à 0,95 s."""
    r = rng(7230)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    tk = 0.04
    while tk < 0.88:
        p = tk / 0.88
        poser(x, nrm(clic_net(r, 3400 + 1800 * p, 9)), tk, 0.45 + 0.4 * p)
        tk += 1.0 / (60 + 70 * p)
    env = np.clip((t - 0.04) / 0.1, 0, 1) * np.clip((0.88 - t) / 0.08, 0, 1)
    fr = nrm(bp(r.standard_normal(n), 2600, 7500)) * env * (0.7 + 0.3 * lent(d, 12, 7231))
    x = x + 0.35 * fr
    poser(x, choc(r, 0.8, 0.9, 0.2), 0.95, 0.55)
    poser(x, nrm(clic_bois(r, 700, 1500, 0.015)), 0.95, 0.4)
    return _sortie_mono(x, "studio", 0.08, 0.002, 0.15)


def s_mur_seche(d=2.2):
    """Le mur sèche du haut vers le bas : souffle chaud et doux qui descend en hauteur (0,0-1,6 s), trois étincelles claires qui s'éteignent."""
    r = rng(7240)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        def g(tm, f):
            fc = 5000.0 * (0.18 ** np.clip(tm / 1.7, 0, 1))
            return np.exp(-0.5 * (np.log2(f / fc) / 0.8) ** 2) * np.sin(np.pi * np.clip(tm / 1.9, 0, 1)) ** 1.2
        buf += nrm(bruit_forme(d, g, 7241 + c))[:n]
    for j, (m, tk) in enumerate(((100, 0.4), (96, 0.8), (91, 1.2))):
        pan_poser(L, R, tink(n2f(m), 0.3, 0.8, ((1.0, 1.0), (2.76, 0.2)), r), tk, 0.1, -0.4 + 0.4 * j)
    return _sortie_st(L, R, n, "salle", 0.15, 0.02, 0.5)


def _pluie(d, xf, graine, voile_fc, med_fc, g_med, f_gouttes, n_gouttes, g_gouttes, n_clics, f_clics, g_clics, tuiles=False):
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(graine + c)
        voile = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / voile_fc) / 0.9) ** 2), graine + 2 + c))[:n] * (0.75 + 0.25 * lent(D, 2.0, graine + 4 + c))
        med = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / med_fc) / 0.8) ** 2), graine + 6 + c))[:n] * g_med
        gt = np.zeros(n)
        for _ in range(int(D * n_gouttes)):
            poser(gt, P.goutte(r, r.uniform(*f_gouttes), 0.006, 1.2, 0.03), r.uniform(0, D - 0.04), r.uniform(0.05, 0.25))
        for _ in range(int(D * n_clics)):
            if tuiles:
                poser(gt, nrm(reso(clic_net(r, 2500, 6), r.uniform(*f_clics), 10)), r.uniform(0, D - 0.04), r.uniform(0.15, 0.5) * g_clics)
            else:
                poser(gt, clic_net(r, r.uniform(*f_clics), 6, 0.35), r.uniform(0, D - 0.03), g_clics)
        out.append(0.9 * voile + med + g_gouttes * gt)
    return boucler(st(*out), xf)


def s_pluie_herbe(d=8.0, xf=0.7):
    """Pluie fine sur l'herbe et la terre : voile doux 4-9 kHz, peu de médium, gouttes mates. Boucle."""
    return _pluie(d, xf, 7300, 6800, 1200, 0.22, (500, 1700), 45, 0.35, 8, (900, 2000), 0.25)


def s_pluie_toit(d=8.0, xf=0.7):
    """Pluie battante sur un toit : voile 3-6 kHz, ruissellement médium, tic-tic de gouttes sur la dalle et les tuiles. Boucle."""
    return _pluie(d, xf, 7320, 4600, 2000, 0.6, (1200, 3800), 60, 0.5, 26, (1500, 3600), 0.8, tuiles=True)


def s_pluie_cesse(d=4.6):
    """La pluie cesse : le voile s'éteint en 2,5 s, les gouttes s'espacent (dernières à 3-4,2 s)."""
    r = rng(7340)
    n = int(round(d * SR))
    t = tt(d)
    base = s_pluie_toit(d, 0.5)[:n]
    env = np.exp(-t / 1.3)[:, None]
    gt = np.zeros(n)
    u = 0.0
    while u < d - 0.3:
        poser(gt, P.goutte(r, float(r.uniform(900, 2400)), 0.008, 1.4, 0.05), u, float(r.uniform(0.25, 0.55)))
        u += 0.05 + 0.5 * (u / d) ** 1.5 + float(r.uniform(0, 0.12))
    return fondu(base * env + mono_st(gt) * 0.9, 0.01, 0.6)


def s_flaque_grossit(d=3.4):
    """La flaque grossit sur le toit : étalement d'eau (souffle 400-2500 Hz qui monte), petits « plic » et clapots de plus en plus nombreux."""
    r = rng(7350)
    n = int(round(d * SR))
    t = tt(d)
    spread = [nrm(bruit_forme(d, lambda tm, f: (f > 200) * np.exp(-0.5 * (np.log2(f / (500.0 * 3.0 ** np.clip(tm / d, 0, 1))) / 1.0) ** 2), 7351 + c))[:n] for c in range(2)]
    y = st(*spread) * (0.15 + 0.85 * np.clip(t / d, 0, 1) ** 1.3)[:, None] * np.clip((d - t) / 0.4, 0, 1)[:, None] * 0.5
    gt = np.zeros(n)
    u = 0.1
    while u < d - 0.2:
        p = u / d
        poser(gt, P.goutte(r, float(r.uniform(700, 2000)), 0.01, 1.5, 0.05), u, 0.3 + 0.5 * p)
        poser(gt, gloup(r, float(r.uniform(180, 380)), 0.12), u + 0.02, 0.15 + 0.35 * p)
        u += max(0.06, 0.45 * (1 - 0.85 * p)) * float(r.uniform(0.6, 1.3))
    return fondu(y + mono_st(lp(gt, 3500)), 0.01, 0.4)


def ploc(r, f0, metal, d=0.6):
    """Une goutte dans un seau : « plic » d'eau (f0 monte) + résonance du seau en métal (`metal` 0..1)."""
    x = np.zeros(int(d * SR))
    poser(x, P.goutte(r, f0, 0.012, 1.6, 0.08), 0.005, 1.0)
    poser(x, nrm(gloup(r, f0 * 0.28, 0.14)), 0.01, 0.25)
    poser(x, nrm(modes_amortis(r, tt(0.5), [(650, 1.0, 0.07), (1250, 0.7, 0.05), (1900, 0.4, 0.035)], flou=0.3)), 0.0, 0.35 * metal)
    return fondu(nrm(x), 0.0004, 0.1)


def s_ploc_seau(graine, f0, metal):
    r = rng(graine)
    return _sortie_mono(ploc(r, f0, metal), "studio", 0.1, 0.0004, 0.12)


def s_seau_gouttes(d=6.0, xf=0.5):
    """Le seau sous la fuite : une goutte du plafond tombe toutes les 0,5-1,1 s (« ploc » plus plein quand le seau se remplit). Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(7370)
    L, R = np.zeros(n + SR), np.zeros(n + SR)
    u = 0.2
    k = 0
    while u < D - 0.7:
        pan_poser(L, R, ploc(r, float(r.uniform(850, 1250)), float(r.uniform(0.3, 0.9))), u, float(r.uniform(0.6, 1.0)), float(r.uniform(-0.2, 0.2)))
        u += float(r.uniform(0.5, 1.1))
        k += 1
    y = reverb(st(enrouler(L, n), enrouler(R, n)), irs()["studio"], 0.12)[:n]
    return boucler(y, xf)


def s_goutte_tete(d=0.8):
    """Une goutte tombe sur la tête de Mondo : « plic » vif à 0,0 s puis petit « poc » mat de la lune, léger rebond."""
    r = rng(7380)
    x = np.zeros(int(d * SR))
    poser(x, P.goutte(r, 1500, 0.011, 1.8, 0.07), 0.0, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.2), [(230, 1.0, 0.05), (470, 0.5, 0.03)], flou=0.4)), 0.004, 0.55)
    poser(x, nrm(bp(r.standard_normal(300), 600, 2400) * np.hanning(300)), 0.003, 0.3)
    poser(x, P.goutte(r, 1100, 0.008, 1.5, 0.05), 0.12, 0.2)
    return _sortie_mono(x, "studio", 0.08, 0.0003, 0.2)


def s_rideau_eau(d=6.0, xf=0.5):
    """Rideau d'eau qui tombe du bord du toit : chute continue 300-5000 Hz, nappe fine aiguë, éclaboussures au pied. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(7400 + c)
        chute = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1600.0) / 1.3) ** 2) * (f > 150), 7402 + c))[:n] * (0.8 + 0.2 * lent(D, 1.2, 7404 + c))
        nappe = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 6000.0) / 0.9) ** 2), 7406 + c))[:n] * 0.45
        gl = np.zeros(n)
        for _ in range(int(D * 7)):
            poser(gl, gloup(r, r.uniform(180, 420), 0.12), r.uniform(0, D - 0.15), r.uniform(0.08, 0.25))
        out.append(0.85 * chute + nappe + 0.35 * lp(gl, 1300))
    return boucler(st(*out), xf)


def s_gouttiere_gargouille(d=6.0, xf=0.5):
    """Gouttière qui gargouille : écoulement 500-3500 Hz, trains de « gloup » rapides de 150 à 520 Hz, résonance de zinc (780 Hz). Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(7410 + c)
        flux = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1700.0) / 1.1) ** 2) * (f > 300), 7412 + c))[:n] * (0.5 + 0.5 * lent(D, 2.0, 7414 + c))
        src = r.standard_normal(n)
        zinc = nrm(reso(src, 780, 30)) * 0.18 * (0.3 + 0.7 * lent(D, 0.9, 7416 + c))
        gl = np.zeros(n)
        u = 0.1
        while u < D - 0.5:
            for j in range(int(r.integers(2, 5))):
                poser(gl, gloup(r, float(r.uniform(150, 520)), 0.08), u + 0.07 * j, float(r.uniform(0.15, 0.4)))
            u += float(r.uniform(0.3, 0.9))
        out.append(0.7 * flux + zinc + 0.55 * lp(gl, 1500))
    return boucler(st(*out), xf)


def s_eau_tuyau(d=6.0, xf=0.5):
    """Eau qui file dans un tuyau enterré : écoulement grave étouffé, gargouillis, résonances creuses du tube (300 / 640 / 1250 Hz). Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(7420 + c)
        flux = nrm(bruit_forme(D, lambda tm, f: (1 / (1 + (f / 1000.0) ** 2)) * (f > 70), 7422 + c))[:n] * (0.6 + 0.4 * lent(D, 1.4, 7424 + c))
        src = r.standard_normal(n)
        tube = (nrm(reso(src, 300, 30)) + 0.7 * nrm(reso(src, 640, 30)) + 0.4 * nrm(reso(src, 1250, 25))) * (0.3 + 0.7 * lent(D, 0.8, 7426 + c)) * 0.28
        gl = np.zeros(n)
        for _ in range(int(D * 5)):
            poser(gl, gloup(r, r.uniform(120, 360), 0.09), r.uniform(0, D - 0.1), r.uniform(0.12, 0.35))
        out.append(0.8 * flux + tube + 0.45 * lp(gl, 1100))
    return boucler(st(*out), xf)


def s_eau_sort_jardin(d=3.2):
    """L'eau ressort du tuyau loin dans le jardin : jaillissement de « glou » denses (0,0-0,9 s), puis filet continu sur l'herbe qui s'éteint (3,2 s)."""
    r = rng(7430)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    u = 0.0
    while u < 0.9:
        p = u / 0.9
        pan_poser(L, R, gloup(r, float(r.uniform(200, 460)), 0.1), u, 0.8 - 0.5 * p, float(r.uniform(-0.4, 0.4)))
        u += 0.05 + 0.08 * p
    for c, buf in enumerate((L, R)):
        fl = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / 2200.0) / 1.2) ** 2) * (f > 200), 7431 + c))[:n]
        buf += fl * np.clip(t / 0.15, 0, 1) * np.clip((d - t) / 0.7, 0, 1) * (0.55 + 0.25 * lent(d, 2, 7433 + c)) * 0.8
    return _sortie_st(L, R, n, "air", 0.08, 0.002, 0.4)


# =====================================================================================================
# 5. Le poêle, la chaleur, la laine
# =====================================================================================================
def s_poele_porte(d=1.6):
    """Porte en fonte du poêle : grincement de gond (0,0-0,45 s), « clong » de fonte à 0,5 s, loquet (0,66 et 0,72 s)."""
    r = rng(7500)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, P.corde(r, 0.45, 650, 1150, 12, 36) * 0.55, 0.0, 1.0)
    poser(x, nrm(modes_amortis(r, tt(1.0), [(310, 1.0, 0.4), (640, 0.8, 0.28), (1280, 0.55, 0.18), (2300, 0.3, 0.1)], glisse=0.01, flou=0.3)), 0.5, 1.0)
    poser(x, nrm(bp(r.standard_normal(500), 1500, 5000) * np.hanning(500)), 0.5, 0.5)
    poser(x, nrm(clic_net(r, 2800, 10)), 0.66, 0.5)
    poser(x, nrm(clic_net(r, 3600, 10)), 0.72, 0.4)
    return _sortie_mono(x, "studio", 0.14, 0.003, 0.3)


def s_poele_allume(d=2.6):
    """Le poêle s'allume : « fouf » de l'air qui s'enflamme (sommet 0,15 s), petit coup sourd, crépitement qui s'installe (0,3-2,4 s)."""
    r = rng(7510)
    n = int(round(d * SR))
    t = tt(d)
    fouf = nrm(bruit_forme(d, lambda tm, f: (f > 60) * np.exp(-0.5 * (np.log2(f / 500.0) / 1.2) ** 2) * np.exp(-0.5 * ((tm - 0.15) / 0.12) ** 2), 7511))[:n]
    x = fouf * 0.9
    x += np.sin(2 * np.pi * np.cumsum(70 - 25 * np.clip(t / 0.3, 0, 1)) / SR) * env_exp(t, 0.01, 0.2) * 0.5
    cr = _fin_n(n, craquer(r, 2.2, 14, 1100, 5200, (5, 12), 1.0))
    x += 0.5 * nrm(cr) * np.clip((t - 0.25) / 0.5, 0, 1) * np.clip((d - t) / 0.4, 0, 1)
    return _sortie_mono(x, "studio", 0.1, 0.003, 0.3)


def s_poele_crepite(d=6.0, xf=0.5):
    """Feu qui crépite dans le poêle : ronflement grave vivant (80-400 Hz), craquements de braises, petits pops, souffle chaud. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        rc = rng(7520 + c)
        ron = nrm(bruit_forme(D, lambda tm, f: (f > 45) * np.exp(-0.5 * (np.log2(f / 170.0) / 1.1) ** 2), 7522 + c))[:n] * (0.35 + 0.65 * lent(D, 1.6, 7524 + c))
        souf = nrm(hp(rc.standard_normal(n), 3500)) * 0.08 * (0.5 + 0.5 * lent(D, 3, 7526 + c))
        cr = nrm(_fin_n(n, craquer(rc, D - 0.1, 11, 1100, 5200, (5, 12), 1.0)))
        pops = np.zeros(n)
        for _ in range(int(D * 1.2)):
            poser(pops, nrm(reso(clic_net(rc, 3000, 5), rc.uniform(500, 1400), 10)), rc.uniform(0, D - 0.1), rc.uniform(0.4, 1.0))
        out.append(0.55 * ron + souf + 0.5 * cr + 0.4 * pops)
    return boucler(st(*out), xf)


def s_whoosh_chaud(d=1.6, pic=0.7, graine=7530, grave=1.0):
    """Souffle chaud qui monte (cubes de chaleur) : bande 200-1400 Hz qui s'élève, sommet à `pic`, léger scintillement grave."""
    n = int(round(d * SR))
    out = []
    for c in range(2):
        def g(tm, f):
            fc = 200.0 * grave * (7.0 ** np.clip(tm / (pic * 1.6), 0, 1))
            return np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2) * np.exp(-0.5 * ((tm - pic) / (0.32 * d / 1.6 + 0.1)) ** 2)
        out.append(nrm(bruit_forme(d, g, graine + c))[:n])
    y = st(*out)
    t = tt(d)
    sh = np.sin(2 * np.pi * np.cumsum(180 + 240 * np.clip(t / d, 0, 1)) / SR) * np.exp(-0.5 * ((t - pic) / 0.4) ** 2) * 0.12
    return fondu(y + mono_st(sh), 0.02, 0.3)


def s_chaleur_rebondit(d=1.6):
    """Les cubes de chaleur rebondissent sous la laine et restent en bas : sept « bop » mous qui rapetissent et s'espacent moins (0,0 -> 0,8 s), petit tassement."""
    r = rng(7540)
    n = int(round(d * SR))
    x = np.zeros(n)
    ts = [0.0, 0.2, 0.36, 0.49, 0.6, 0.69, 0.76]
    for k, tk in enumerate(ts):
        f0 = 480 - 22 * k
        tb = tt(0.16)
        bop = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.5 * np.exp(-tb / 0.03))) / SR) * env_exp(tb, 0.003, 0.05)
        poser(x, nrm(bop), tk, 0.85 * 0.82 ** k)
    poser(x, nrm(lp(r.standard_normal(2000), 700) * np.hanning(2000)), 0.8, 0.25)
    return _sortie_mono(x, "studio", 0.1, 0.002, 0.2)


def s_laine_pouf(graine, f0, d=0.8):
    """Un bloc de laine se pose : « pouf » doux (grave 90-130 Hz, attaque 12 ms), frottement de fibres. Impact à 0,0 s."""
    r = rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    body = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.6 * np.exp(-t / 0.04))) / SR) * env_exp(t, 0.01, 0.14)
    air = nrm(lp(r.standard_normal(n), 800, 3)) * env_exp(t, 0.012, 0.12)
    fib = nrm(bp(r.standard_normal(n), 1500, 4500)) * env_exp(t, 0.02, 0.1) * 0.12
    x = 0.8 * body + 0.7 * air + fib
    return mono_st(fondu(nrm(x), 0.004, 0.2))


def s_laine_remplit(d=3.2):
    """Le grenier se remplit de laine : neuf « pouf » doux de plus en plus serrés (0,0 -> 2,3 s), gros pouf final à 2,5 s, bruissement de fibres."""
    r = rng(7550)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    ts = 2.3 * (np.arange(9) / 8.0) ** 0.8
    for k, tk in enumerate(ts):
        sn = s_laine_pouf(7551 + k, float(r.uniform(95, 135)), 0.6)[:, 0]
        pan_poser(L, R, sn, float(tk), 0.45 + 0.35 * k / 8, float(r.uniform(-0.7, 0.7)))
    pan_poser(L, R, s_laine_pouf(7570, 85, 0.9)[:, 0], 2.5, 0.9, 0.0)
    fib = nrm(bp(r.standard_normal(n), 1500, 4500)) * grain(r, n, 0.7, 700) * np.clip(t / 2.0, 0, 1) * np.clip((d - t) / 0.4, 0, 1)
    pan_poser(L, R, fib, 0.0, 0.06, 0.0)
    return _sortie_st(L, R, n, "studio", 0.1, 0.002, 0.3)


# =====================================================================================================
# 6. L'humidité intérieure : douche, casserole, souffle, buée, VMC
# =====================================================================================================
def s_douche(d=6.0, xf=0.5):
    """Douche qui coule : jet large 2-9 kHz, gouttes sur le carrelage, légère résonance de la cabine. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(7600 + c)
        jet = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 4800.0) / 1.0) ** 2), 7602 + c))[:n] * (0.8 + 0.2 * lent(D, 2.5, 7604 + c))
        bas = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 600.0) / 1.2) ** 2) * (f > 100), 7606 + c))[:n] * 0.3
        gt = np.zeros(n)
        for _ in range(int(D * 40)):
            poser(gt, clic_net(r, r.uniform(2500, 6000), 8, 0.3), r.uniform(0, D - 0.03), r.uniform(0.2, 0.8))
        cab = reso(r.standard_normal(n), 420, 18)
        out.append(0.9 * jet + bas + 0.35 * gt + 0.12 * nrm(cab) * (0.4 + 0.6 * lent(D, 0.8, 7608 + c)))
    return boucler(st(*out), xf)


def s_casserole_fremit(d=6.0, xf=0.5):
    """Casserole qui frémit : bulles qui éclatent (500-1800 Hz) par grappes, souffle de vapeur, léger cliquetis de couvercle. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(7620 + c)
        gt = np.zeros(n)
        mod = lent(D, 1.5, 7622 + c)
        for _ in range(int(D * 20)):
            u = float(r.uniform(0, D - 0.06))
            poser(gt, P.goutte(r, float(r.uniform(500, 1800)), 0.008, 1.2, 0.04), u, float(r.uniform(0.15, 0.5)) * (0.5 + 0.5 * mod[int(u * SR)]))
        vap = nrm(bp(r.standard_normal(n), 3000, 9500)) * 0.12 * (0.5 + 0.5 * lent(D, 2.5, 7624 + c))
        cl = np.zeros(n)
        for _ in range(int(D * 0.6)):
            poser(cl, nrm(clic_bois(r, 1800, 3200, 0.012)), r.uniform(0, D - 0.1), 0.15)
        out.append(0.8 * gt + vap + cl)
    return boucler(st(*out), xf)


def s_souffle_habitant(d=1.4):
    """Un habitant souffle : petit souffle d'inspiration (0,0-0,4 s) puis expiration plus longue et douce (0,45-1,2 s), sans voix."""
    r = rng(7630)
    n = int(round(d * SR))
    t = tt(d)
    out = []
    for c in range(2):
        def g(tm, f):
            ins = np.exp(-0.5 * ((tm - 0.2) / 0.13) ** 2) * 0.55
            exp_ = np.exp(-0.5 * ((tm - 0.78) / 0.25) ** 2)
            return (ins + exp_) * np.exp(-0.5 * (np.log2(f / 1700.0) / 1.1) ** 2) * (f > 300)
        out.append(nrm(bruit_forme(d, g, 7631 + c))[:n])
    y = st(*out)
    return fondu(y * 0.9 + mono_st(reso(r.standard_normal(n), 900, 4) * 0.03 * np.exp(-0.5 * ((t - 0.78) / 0.25) ** 2)), 0.02, 0.3)


def s_buee_couine(d=1.7):
    """La buée gagne la vitre froide : trois petits couinements de caoutchouc sur le verre (0,1 / 0,55 / 1,0 s), de plus en plus aigus."""
    r = rng(7640)
    n = int(round(d * SR))
    x = np.zeros(n)
    for k, tk in enumerate((0.1, 0.55, 1.0)):
        dd = 0.2 - 0.02 * k
        tb = tt(dd)
        f = (2000 + 350 * k) * (1 + 0.28 * np.sin(np.pi * tb / dd)) * (1 + 0.02 * np.sin(2 * np.pi * 38 * tb))
        sq = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        sq = sq * np.sin(np.pi * tb / dd) ** 0.7
        sq += 0.25 * nrm(bp(r.standard_normal(len(tb)), 3000, 8000)) * np.sin(np.pi * tb / dd)
        poser(x, nrm(sq), tk, 0.7)
    return _sortie_mono(x, "studio", 0.08, 0.003, 0.2)


def s_gouttes_vitre(d=2.2):
    """Des gouttes de buée glissent sur la vitre : trois traînées fines et mouillées (0,2 / 0,9 / 1,5 s) qui finissent par un petit « plic »."""
    r = rng(7650)
    n = int(round(d * SR))
    x = np.zeros(n)
    for tk in (0.2, 0.9, 1.5):
        m = int(0.3 * SR)
        env = np.sin(np.pi * np.arange(m) / m) ** 1.2
        poser(x, nrm(bp(r.standard_normal(m), 3500, 8000) * grain(r, m, 0.5, 2500)) * env, tk, 0.28)
        poser(x, P.goutte(r, float(r.uniform(1200, 2200)), 0.008, 1.5, 0.05), tk + 0.32, 0.5)
    return _sortie_mono(x, "studio", 0.08, 0.003, 0.2)


def s_vmc_demarre(d=2.8):
    """La VMC démarre : ventilateur qui prend ses tours (25 -> 108 Hz en 1,6 s), souffle d'air qui enfle, tic-tic des pales qui accélère. Plein régime vers 1,7 s."""
    r = rng(7660)
    n = int(round(d * SR))
    t = tt(d)
    f = 25.0 + 83.0 * (1 - np.exp(-t / 0.75))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (np.sin(ph) + 0.55 * np.sin(2 * ph + 0.4) + 0.3 * np.sin(3 * ph + 1.0) + 0.15 * np.sin(4 * ph + 2.0)) * np.clip(t / 0.5, 0, 1) ** 1.2
    air = nrm(bruit_forme(d, lambda tm, ff: (ff > 150) * np.exp(-0.5 * (np.log2(ff / (500.0 * (1 + 2.2 * np.clip(tm / 1.7, 0, 1)))) / 1.2) ** 2) * np.clip(tm / 1.2, 0, 1), 7661))[:n]
    tic = np.zeros(n)
    tk = 0.05
    while tk < 1.6:
        poser(tic, nrm(clic_bois(r, 900, 1900, 0.01)), tk, 0.12 + 0.18 * tk / 1.6)
        tk += 0.28 / (1 + 4 * tk / 1.6)
    x = 0.5 * y / 2.0 + 0.55 * air + tic
    return mono_st(fondu(nrm(x), 0.01, 0.4))


def s_vmc_ronron(d=6.0, xf=0.5):
    """Ronron doux de la VMC : ventilateur à 108 Hz (cycles entiers, boucle parfaite), souffle d'air 300-2500 Hz, léger sifflement de roulement. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = rng(7670 + c)
        ph = 2 * np.pi * 108.0 * t + 0.003 * 108.0 * 3.0 * (-np.cos(2 * np.pi * t / 3.0 + c) + np.cos(c))
        hum = np.sin(ph) + 0.6 * np.sin(2 * ph + 0.4) + 0.32 * np.sin(3 * ph + 1.0) + 0.16 * np.sin(4 * ph + 2.0) + 0.06 * np.sin(6 * ph)
        air = nrm(bruit_forme(D, lambda tm, f: (f > 200) * np.exp(-0.5 * (np.log2(f / 900.0) / 1.2) ** 2), 7672 + c))[:n] * (0.7 + 0.3 * lent(D, 0.8, 7674 + c))
        whir = nrm(reso(rc.standard_normal(n), 2100, 40)) * 0.05 * (0.4 + 0.6 * lent(D, 0.6, 7676 + c))
        out.append(0.45 * hum / 2.1 + 0.6 * air + whir)
    return boucler(st(*out), xf)


def s_vapeur_aspire(d=2.6):
    """La VMC aspire la vapeur par les bouches : souffle d'aspiration qui enfle (0,0-1,7 s) en montant, se coupe doucement, petit « tchoup » final."""
    r = rng(7680)
    n = int(round(d * SR))
    out = []
    for c in range(2):
        def g(tm, f):
            fc = 500.0 * (4.5 ** np.clip(tm / 1.7, 0, 1))
            return np.exp(-0.5 * (np.log2(f / fc) / 1.0) ** 2) * np.clip(tm / 1.7, 0, 1) ** 1.8 * np.clip((2.1 - tm) / 0.5, 0, 1)
        out.append(nrm(bruit_forme(d, g, 7681 + c))[:n])
    y = st(*out)
    x = np.zeros(n)
    poser(x, gloup(r, 260, 0.1), 2.0, 0.5)
    return fondu(y + mono_st(x), 0.02, 0.4)


def s_air_neuf(d=2.0):
    """De l'air neuf entre au-dessus de la fenêtre : petit souffle clair 1-6 kHz (sommet 0,6 s) et trois notes de carillon qui montent (0,5 / 0,62 / 0,74 s)."""
    r = rng(7690)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        def g(tm, f):
            return np.exp(-0.5 * (np.log2(f / 2800.0) / 0.9) ** 2) * np.exp(-0.5 * ((tm - 0.6) / 0.3) ** 2)
        buf += nrm(bruit_forme(d, g, 7691 + c))[:n] * 0.8
    for j, m in enumerate((88, 91, 96)):
        pan_poser(L, R, tink(n2f(m), 0.4, 1.0, ((1.0, 1.0), (2.76, 0.2)), r), 0.5 + 0.12 * j, 0.22, -0.3 + 0.3 * j)
    return _sortie_st(L, R, n, "salle", 0.15, 0.02, 0.5)


def s_vitre_desembue(d=1.8):
    """La vitre se désembue : deux passes de chiffon qui couinent (0,0-0,5 s et 0,6-1,1 s), puis « ting » clair à 1,25 s."""
    r = rng(7700)
    n = int(round(d * SR))
    x = np.zeros(n)
    for tk in (0.0, 0.6):
        m = int(0.5 * SR)
        env = np.sin(np.pi * np.arange(m) / m) ** 0.8
        sq = nrm(P.balayage_reso(r.standard_normal(m), 2300 + 600 * np.sin(np.pi * np.arange(m) / m), 45)) * env
        sq += 0.3 * nrm(bp(r.standard_normal(m), 3000, 8000) * grain(r, m, 0.5, 2000)) * env
        poser(x, nrm(sq), tk, 0.6)
    poser(x, tink(n2f(100), 0.5, 1.0, ((1.0, 1.0), (2.76, 0.2)), r), 1.25, 0.25)
    return _sortie_mono(x, "studio", 0.1, 0.003, 0.3)


def s_felicitations_ding(d=2.6):
    """Félicitations : arpège de carillon chaud en do majeur (do, mi, sol, do à 0,0 / 0,09 / 0,18 / 0,27 s), accord de marimba, scintillement."""
    r = rng(7710)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for j, m in enumerate((84, 88, 91, 96)):
        pan_poser(L, R, nrm(i_glock(n2f(m), 0.7, r)), 0.09 * j, 0.5, -0.4 + 0.27 * j)
    for j, m in enumerate((72, 76, 79)):
        pan_poser(L, R, nrm(i_marimba(n2f(m), 0.6, r)), 0.27, 0.35, -0.2 + 0.2 * j)
    sc = H.s_scintillement(1.8, 7711, 0.6)
    poser(L, sc[:, 0], 0.3, 0.35)
    poser(R, sc[:, 1], 0.3, 0.35)
    return _sortie_st(L, R, n, "salle", 0.2, 0.0005, 0.6)


# =====================================================================================================
# 7. Oiseaux de printemps
# =====================================================================================================
def chirp(r, f0, f1, d, courbe=1.0, vib=0.0):
    t = tt(d)
    p = (t / d) ** courbe
    f = (f0 + (f1 - f0) * p) * (1 + vib * np.sin(2 * np.pi * 30 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + 0.25 * np.sin(2 * ph)
    return y * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.8


def s_oiseaux_printemps(d=10.0, xf=0.8):
    """Oiseaux de printemps : trilles aigus, sifflements à deux notes, « tchip » isolés, petite brise douce. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(7800)
    L, R = np.zeros(n + 2 * SR), np.zeros(n + 2 * SR)
    plan = [(1.2, "trille", -0.6), (2.6, "siffle", 0.5), (4.0, "tchip", 0.2), (4.7, "tchip", -0.3), (5.6, "trille", 0.6), (6.9, "siffle", -0.4), (8.1, "tchip", 0.4), (8.7, "trille", -0.1)]
    for tg, typ, pan in plan:
        f = float(r.uniform(0.94, 1.08))
        if typ == "trille":
            for i in range(int(r.integers(5, 9))):
                pan_poser(L, R, chirp(r, 4300 * f * (1 + 0.03 * i), 5300 * f * (1 + 0.03 * i), 0.065, 1.2), tg + 0.085 * i, 0.55, pan)
        elif typ == "siffle":
            pan_poser(L, R, chirp(r, 2900 * f, 3600 * f, 0.18, 1.0, 0.01), tg, 0.7, pan)
            pan_poser(L, R, chirp(r, 3600 * f, 2700 * f, 0.24, 1.0, 0.01), tg + 0.22, 0.65, pan)
            pan_poser(L, R, chirp(r, 2800 * f, 3300 * f, 0.16, 1.0, 0.01), tg + 0.6, 0.55, pan)
        else:
            pan_poser(L, R, chirp(r, 4200 * f, 5400 * f, 0.05, 1.0), tg, 0.5, pan)
            pan_poser(L, R, chirp(r, 4400 * f, 5600 * f, 0.05, 1.0), tg + 0.11, 0.4, pan)
    birds = reverb(st(L[:n], R[:n]), irs()["air"], 0.2)[:n]
    brise = P.vent(D, 7801, souffle_fc=380, sifflets=(), sable=0.0, rafales=0.3)
    brise = brise / (np.abs(brise).max() + 1e-9) * 0.12
    return boucler(birds / (np.abs(birds).max() + 1e-9) + brise, xf)


# =====================================================================================================
# 8. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> (module source, plans conseillés)
    "terre_pelletee_a": (C, "S03 une pelletée de terre qui retombe au bord de la tranchée (alterner a / b)"),
    "terre_pelletee_b": (C, "S03 idem (alterner)"),
    "terre_pelletees": (C, "S03 la tranchée se creuse sous les murs : cinq pelletées de suite (pof à 0,18 / 0,78 / 1,33 / 1,98 / 2,53 s)"),
    "beton_coule": (H, "S03 le béton gris coule dans la tranchée (caler 0,15 s sur le début du jet)"),
    "eclaboussure_boue": (C, "S08 la flaque boueuse au pied du mur, éclaboussure du rideau d'eau"),
    "boue_succion": (C, "S08 la terre détrempée au pied des murs (succion lente)"),
    "souffle_poussiere": (H, "S01 après les briques, S02 le coin qui se soulève, S07 le toit qui se plie (renfort de poussière)"),
    "mondo_ohoh": (H, "S06 la goutte tombe sur Mondo (sursaut) ; S10 Mondo lève les yeux vers la chaleur qui file (inquiet)"),
    "mondo_sourit": (H, "S15 Mondo se tourne vers nous, content (reste pour la fin de marque) ; S10 Mondo au chaud (joues roses)"),
    "mondo_apparait": (PS, "S06, S10, S15 : Mondo surgit à l'écran (pop à 0,26 s)"),
    "pop_etiquette_a": (C, "S03 « LIMITE DU GEL » ; S04 médaillon du sucre ; S10 « ≈ 1/3 » (alterner a / b / c)"),
    "pop_etiquette_b": (C, "S12 « 10 L / JOUR » ; S14 « VMC » (alterner)"),
    "pop_etiquette_c": (C, "S01 le mot-clé « MAISON » s'allume ; S10, S14 (alterner)"),
    "tic_compteur_a": (PS, "S12 le compteur « 10 L / JOUR » (alterner avec b)"),
    "tic_compteur_b": (PS, "S12 (alterner avec a)"),
    "tics_roulement_court": (PS, "S12 roulement court avant l'arrivée de « 10 » (caler la FIN sur le chiffre)"),
    "compteur_grimpe_court": (C, "S12 version courte du compteur qui grimpe (fin NETTE : caler la FIN sur l'arrivée de « 10 »)"),
    "ding_compteur": (PS, "S12 « 10 L / JOUR » : le chiffre se fige (frappe à 0,0 s)"),
    "scintillement_court": (H, "S14 la vitre qui se désembue ; S15 la maison finie sous le soleil"),
    "whoosh_coupe_a": (PS, "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12, S13->S14 (arrivée à 0,34 s)"),
    "whoosh_coupe_b": (PS, "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11, S12->S13, S14->S15 (arrivée à 0,42 s)"),
    "whoosh_recul": (PS, "S15 le recul sur la maison complète ; sommet à 1,3 s"),
    "vapeur_siffle": (G, "S12 la vapeur s'accumule sous le plafond ; S14 la vapeur aspirée (monter/descendre avec le gain)"),
}


def cat_reprise(M, nom):
    mod, plans = REPRIS[nom]
    if nom == "vapeur_siffle":
        return (G.s_vapeur_siffle, "Vapeur qui monte et siffle doucement : souffle clair, sifflement tremblant, bulles lointaines. Boucle de 6 s (repris de la vidéo 13).", plans, "ambiance", {"boucle": True})
    for cand in (mod, PS, C, H, P, T, CH):
        try:
            ancien = cand.catalogue(M)
            if isinstance(ancien, tuple):
                ancien = ancien[0]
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
        # --- LEITMOTIV : le clac de la pièce posée ---
        "clac_a": (lambda: s_clac_piece(7001, 0.95), "LEITMOTIV : une pièce se pose sur la maison : « tak » sec, corps de bois-brique, « tonk » sourd, petit rebond (0,5 s). Impact à 0,0 s. Prise a, la plus grave.", "partout où une pièce se pose : S06 toit plat, S09 gouttière, S14 bouches, S15 porte / volets / paillasson (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "clac_b": (lambda: s_clac_piece(7002, 1.08), "LEITMOTIV : clac de pièce posée, prise b (médium).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "clac_c": (lambda: s_clac_piece(7003, 1.22), "LEITMOTIV : clac de pièce posée, prise c (la plus claire).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        # --- briques, tuiles, pièces ---
        "briques_rafale": (s_briques_rafale, "Les murs montent rangée par rangée : douze salves de 4 briques de plus en plus rapprochées et aiguës (0,0-2,05 s), gros tonk du dernier rang à 2,15 s, poussière (2,6 s).", "S01 les quatre murs de briques montent d'un coup (caler 0,0 s sur la première rangée ; le tonk à 2,15 s sur la dernière)", "bruitage", {"repere_s": {"debut": 0.0, "derniere_rangee": 2.05, "tonk": 2.15}}),
        "briques_rafale_courte": (lambda: s_briques_rafale(1.6, 7, 1.1, 7011), "Version courte : sept rangées de briques (0,0-1,1 s), tonk final à 1,2 s (1,6 s).", "S01 si les murs montent plus vite ; S15 (remontage rapide)", "bruitage", {"repere_s": {"debut": 0.0, "derniere_rangee": 1.1, "tonk": 1.2}}),
        "tuiles_rafale": (s_tuiles_rafale, "Les tuiles se posent en se chevauchant, du bas vers le faîte : huit rangées de cinq tuiles qui claquent (0,15-2,7 s), de plus en plus aiguës, tonk de faîtage à 2,9 s (3,6 s).", "S07 les tuiles se posent (caler 0,15 s sur la première rangée ; le tonk à 2,9 s sur le faîte)", "bruitage", {"repere_s": {"debut": 0.15, "derniere_rangee": 2.7, "tonk": 2.9}}),
        "tuile_pose_a": (lambda: s_tuile_pose(7021, 1.0), "UNE tuile qui se pose : tintement de céramique et petit rebond (0,4 s). Impact à 0,0 s. Prise a.", "S07 une tuile isolée (alterner a / b)", "bruitage", {"repere_s": {"clac": 0.0}}),
        "tuile_pose_b": (lambda: s_tuile_pose(7022, 1.14), "Une tuile qui se pose, prise b (plus claire).", "S07 (alterner)", "bruitage", {"repere_s": {"clac": 0.0}}),
        "dalle_pose": (s_dalle_pose, "Le toit plat (grande dalle) se pose : choc grave et large à 0,0 s, clac sourd, poussière (1,3 s).", "S06 le toit plat se pose (caler 0,0 s sur le contact)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "toit_plie": (s_toit_plie, "Le toit plat se plie en deux pentes : poutres qui gémissent (0,0-1,1 s), gros clac de bois à 1,15 s, poussière (2,4 s).", "S07 le toit bascule en pente (caler 1,15 s sur le clac de fin de pliage)", "bruitage", {"repere_s": {"debut": 0.0, "clac": 1.15}}),
        "gouttiere_pose": (lambda: s_gouttiere_pose(7051, 1.0), "Une gouttière de zinc se clipse : tonk métallique creux à 0,0 s, résonance du tube, deux clics de fixation (1,4 s).", "S09 la gouttière se pose au bord du toit", "bruitage", {"repere_s": {"clac": 0.0}}),
        "descente_pose": (lambda: s_gouttiere_pose(7052, 0.78, 1.6), "La descente (tuyau vertical) se pose : tonk plus grave, résonance plus longue (1,6 s).", "S09 la descente se pose au coin de la maison", "bruitage", {"repere_s": {"clac": 0.0}}),
        "porte_pose": (s_porte_pose, "La porte se pose : air déplacé et gond (0,0-0,4 s), THUD de bois plein à 0,42 s, loquet (0,5 et 0,56 s) (2,0 s).", "S15 la porte se pose (caler 0,42 s sur le contact)", "bruitage", {"repere_s": {"thud": 0.42, "loquet": 0.5}}),
        "volet_clac_a": (lambda: s_volet_clac(7071, 1.0), "Volets de bois : petit grincement de gond, clac de planches contre le mur à 0,17 s, rebond (0,9 s). Prise a.", "S15 les volets se posent de part et d'autre des fenêtres (un par volet, alterner a / b)", "bruitage", {"repere_s": {"clac": 0.17}}),
        "volet_clac_b": (lambda: s_volet_clac(7072, 1.14), "Volets de bois, prise b (plus claire).", "S15 (alterner)", "bruitage", {"repere_s": {"clac": 0.17}}),
        "paillasson_frotte": (s_paillasson_frotte, "Frotti de paillasson : trois passages de semelle râpeux (0,10 / 0,62 / 1,15 s), petit appui à chaque début (2,0 s).", "S15 Mondo s'essuie sur le paillasson (petits rebonds)", "bruitage", {"repere_s": {"frotte": [0.10, 0.62, 1.15]}}),
        "felicitations_ding": (s_felicitations_ding, "Félicitations : arpège de carillon en do majeur (0,0 / 0,09 / 0,18 / 0,27 s), accord de marimba, scintillement (2,6 s).", "S15 sur « Félicitations » / quand Mondo se tourne vers nous", "habillage", {"repere_s": {"accord": 0.27}}),
        # --- hiver, glace, mur qui se fend, tranchée, béton ---
        "vent_hiver": (s_vent_hiver, "Vent d'hiver glacé : souffle large en rafales, sifflements aigus, grésil de neige. Boucle de 10 s.", "S02 (dès la bascule en hiver), S10 nuit d'hiver (bas), S11 dehors", "ambiance", B_),
        "bascule_hiver": (s_bascule_hiver, "Le décor bascule en hiver : coup de vent glacé qui monte (sommet à 0,9 s), scintillement de givre (2,2 s).", "S02 début du plan (caler 0,9 s sur la neige qui s'installe)", "bruitage", {"repere_s": {"sommet": 0.9}}),
        "glace_craque_a": (lambda: s_glace_craque(7101, 1.0), "Glace qui craque : claquement vitreux net à 0,0 s, résonance cristalline, fissures qui filent, gémissement grave (1,5 s). Prise a.", "S02 la glace bleue craque (alterner a / b)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "glace_craque_b": (lambda: s_glace_craque(7102, 1.4), "Glace qui craque, prise b (plus grave).", "S02 (alterner)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "glace_gonfle": (s_glace_gonfle, "L'eau du sol gèle et gonfle : gémissements graves de plus en plus forts (0-2,6 s), craquements de cristaux qui s'accumulent (3,0 s).", "S02 sur « gèle, gonfle » (début de la glace bleue qui gonfle)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "coin_souleve": (s_coin_souleve, "Le coin du mur se soulève : pierre qui racle (0-0,9 s), tonk sourd d'arrêt à 1,0 s, grains (1,8 s).", "S02 sur « soulève » (caler 1,0 s sur le sommet du soulèvement)", "bruitage", {"repere_s": {"debut": 0.0, "tonk": 1.0}}),
        "mur_fend": (s_mur_fend, "Le mur se fend : craquement net à 0,0 s, zigzag (0,15 / 0,3 / 0,42 / 0,58 s), éclats qui tombent, poussière (3,0 s).", "S02 sur « fend » (caler 0,0 s sur l'apparition de la fissure)", "bruitage", {"repere_s": {"fend": 0.0, "zigzag": [0.15, 0.30, 0.42, 0.58]}}),
        "fissure_ferme": (s_fissure_ferme, "La fissure se referme (craquement à l'envers) : grains qui reviennent, clac sec vers 0,89 s (1,0 s).", "S03 la maison se repose droite et la fissure disparaît", "bruitage", {"repere_s": {"claque": 0.89}}),
        "tranchee_ouvre": (s_tranchee_ouvre, "La tranchée s'ouvre sous les murs : terre qui racle (0-1,8 s), mottes qui retombent (« pof » sourds), grondement, poussière (2,8 s).", "S03 sur « creuses » (caler 0,0 s sur le début du creusement)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "maison_se_pose": (s_maison_se_pose, "La maison se repose droite sur ses fondations : lourd choc grave à 0,0 s, tassement, grains et poussière (1,8 s).", "S03 fin du plan (le béton a pris, la maison se repose)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pointilles_bleus": (s_pointilles_bleus, "La ligne pointillée de la limite du gel se dessine : douze tics cristallins qui montent (0,0-1,1 s), ting de givre à 1,2 s (1,7 s).", "S03 sur « plus bas que le gel » (la ligne bleue se trace)", "habillage", {"repere_s": {"debut": 0.0, "ting": 1.2}}),
        # --- humidité, bande étanche ---
        "humidite_grimpe": (s_humidite_grimpe, "L'humidité grimpe dans les briques : grésillement mouillé qui monte en hauteur (0-3,4 s), minuscules plic (3,8 s).", "S04 sur « grimpe » (tout le plan, la tache sombre qui monte)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "moisissure_pousse": (s_moisissure_pousse, "La moisissure gagne : quatre bloup mous (0,0 / 0,22 / 0,45 / 0,75 s), léger chuintement (1,5 s).", "S04 sur « moisit » ; S13 la tache noire qui s'étend dans l'angle", "bruitage", {"repere_s": {"debut": 0.0}}),
        "sucre_trempe": (s_sucre_trempe, "Le sucre trempé dans le café : blup mou à 0,0 s, effervescence fine qui monte (0,15-1,5 s), pétillements (2,0 s).", "S04 le médaillon du sucre (caler 0,0 s sur son apparition)", "habillage", {"repere_s": {"blup": 0.0}}),
        "bande_glisse": (s_bande_glisse, "La bande étanche glisse (zip) : ratchet qui accélère (60 -> 130/s), friction lisse (0,05-0,85 s), tup d'arrêt à 0,95 s (1,3 s).", "S05 sur « glisses » (caler 0,95 s sur l'arrêt de la bande entre béton et briques)", "bruitage", {"repere_s": {"debut": 0.04, "arret": 0.95}}),
        "mur_seche": (s_mur_seche, "Le mur sèche du haut vers le bas : souffle chaud qui descend en hauteur (0-1,7 s), trois étincelles claires (2,2 s).", "S05 fin du plan (l'humidité s'arrête, le mur sèche)", "bruitage", {"repere_s": {"debut": 0.0}}),
        # --- pluie, eau ---
        "pluie_herbe": (s_pluie_herbe, "Pluie fine sur l'herbe et la terre : voile doux 4-9 kHz, peu de médium, gouttes mates. Boucle de 8 s.", "S06 fond de pluie dehors (début), S08, S09 jusqu'à la fin de la pluie", "ambiance", B_),
        "pluie_toit": (s_pluie_toit, "Pluie battante sur un toit : voile 3-6 kHz, ruissellement médium, tic-tic de gouttes sur dalle et tuiles. Boucle de 8 s.", "S06 sur le toit plat, S07 sur les tuiles, S08 (fond)", "ambiance", B_),
        "pluie_cesse": (s_pluie_cesse, "La pluie cesse : le voile s'éteint en 2,5 s, les gouttes s'espacent (dernières à 3-4,2 s) (4,6 s).", "S09 fin du plan (la pluie cesse une fois l'eau évacuée)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "flaque_grossit": (s_flaque_grossit, "La flaque grossit sur le toit : étalement d'eau qui monte, plic et clapots de plus en plus nombreux (3,4 s).", "S06 sur « stagne » (la flaque qui grossit sur le toit plat)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "ploc_seau_a": (lambda: s_ploc_seau(7361, 850, 0.9), "Une goutte dans le seau presque vide : plic + résonance métallique (0,6 s). Prise a. Impact à 0,005 s.", "S06 les gouttes du plafond dans le seau (alterner a / b / c)", "bruitage", {"repere_s": {"ploc": 0.005}}),
        "ploc_seau_b": (lambda: s_ploc_seau(7362, 1050, 0.6), "Goutte dans le seau, prise b (un peu plus plein).", "S06 (alterner)", "bruitage", {"repere_s": {"ploc": 0.005}}),
        "ploc_seau_c": (lambda: s_ploc_seau(7363, 1250, 0.3), "Goutte dans le seau, prise c (bien plein, plus mouillé).", "S06 (alterner)", "bruitage", {"repere_s": {"ploc": 0.005}}),
        "seau_gouttes": (s_seau_gouttes, "Le seau sous la fuite : une goutte toutes les 0,5-1,1 s, ploc plus ou moins plein. Boucle de 6 s.", "S06 fond du salon (tout le plan intérieur)", "ambiance", B_),
        "goutte_tete": (s_goutte_tete, "Une goutte sur la tête de Mondo : plic vif à 0,0 s, petit poc mat, rebond (0,8 s).", "S06 la goutte touche Mondo (caler 0,0 s sur le contact)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "rideau_eau": (s_rideau_eau, "Rideau d'eau qui tombe du bord du toit : chute continue, nappe aiguë fine, éclaboussures au pied. Boucle de 6 s.", "S08 le rideau d'eau au bord du toit (tout le plan)", "ambiance", B_),
        "gouttiere_gargouille": (s_gouttiere_gargouille, "Gouttière qui gargouille : écoulement, trains de gloup, résonance de zinc. Boucle de 6 s.", "S09 l'eau suit la gouttière puis la descente", "ambiance", B_),
        "eau_tuyau": (s_eau_tuyau, "Eau qui file dans un tuyau enterré : écoulement grave étouffé, gargouillis, résonances creuses. Boucle de 6 s.", "S09 l'eau dans le tuyau enterré (visible en coupe)", "ambiance", B_),
        "eau_sort_jardin": (s_eau_sort_jardin, "L'eau ressort loin dans le jardin : jaillissement de glou (0,0-0,9 s), filet sur l'herbe qui s'éteint (3,2 s).", "S09 fin du plan (sortie du tuyau dans le jardin ; caler 0,0 s sur la sortie)", "bruitage", {"repere_s": {"sortie": 0.0}}),
        # --- poêle, chaleur, laine ---
        "poele_porte": (s_poele_porte, "Porte en fonte du poêle : grincement de gond (0-0,45 s), clong de fonte à 0,5 s, loquet (0,66 / 0,72 s) (1,6 s).", "S10 le poêle s'ouvre (caler 0,5 s sur le clong)", "bruitage", {"repere_s": {"clong": 0.5, "loquet": 0.66}}),
        "poele_allume": (s_poele_allume, "Le poêle s'allume : fouf de l'air qui s'enflamme (sommet 0,15 s), coup sourd, crépitement qui s'installe (2,6 s).", "S10 sur « poêle » (caler 0,15 s sur la flamme)", "bruitage", {"repere_s": {"fouf": 0.15}}),
        "poele_crepite": (s_poele_crepite, "Feu qui crépite dans le poêle : ronflement grave, craquements de braises, pops, souffle chaud. Boucle de 6 s.", "S10 et S11 (nuit d'hiver, fond du salon)", "ambiance", B_),
        "whoosh_chaud_a": (lambda: s_whoosh_chaud(1.6, 0.7, 7531), "Souffle chaud qui monte : bande 200-1400 Hz qui s'élève, sommet à 0,65 s (1,6 s).", "S10 les cubes de chaleur montent du poêle (sur « monte »)", "bruitage", {"repere_s": {"sommet": 0.65}}),
        "whoosh_chaud_b": (lambda: s_whoosh_chaud(2.6, 1.3, 7533, 0.8), "Souffle chaud plus long et plus grave, sommet à 1,23 s (2,6 s).", "S10 la chaleur traverse le plafond, le grenier et le toit (sur « file par le toit »)", "bruitage", {"repere_s": {"sommet": 1.23}}),
        "chaleur_rebondit": (s_chaleur_rebondit, "Les cubes de chaleur rebondissent sous la laine : sept bop mous qui rapetissent (0,0-0,76 s), tassement (1,6 s).", "S11 la chaleur reste en bas, sous le grenier isolé", "bruitage", {"repere_s": {"debut": 0.0}}),
        "laine_pouf_a": (lambda: s_laine_pouf(7541, 95), "Un bloc de laine se pose : pouf doux grave, frottement de fibres (0,8 s). Prise a. Impact à 0,0 s.", "S11 un bloc de laine isolé (alterner a / b / c)", "bruitage", {"repere_s": {"pouf": 0.0}}),
        "laine_pouf_b": (lambda: s_laine_pouf(7542, 110), "Pouf de laine, prise b.", "S11 (alterner)", "bruitage", {"repere_s": {"pouf": 0.0}}),
        "laine_pouf_c": (lambda: s_laine_pouf(7543, 128), "Pouf de laine, prise c (plus aiguë).", "S11 (alterner)", "bruitage", {"repere_s": {"pouf": 0.0}}),
        "laine_remplit": (s_laine_remplit, "Le grenier se remplit de laine : neuf poufs doux de plus en plus serrés (0,0-2,3 s), gros pouf final à 2,5 s, bruissement (3,2 s).", "S11 sur « tapisses le grenier de laine » (caler 0,0 s sur le premier bloc jaune)", "bruitage", {"repere_s": {"debut": 0.0, "pouf_final": 2.5}}),
        # --- humidité intérieure ---
        "douche": (s_douche, "Douche qui coule : jet large 2-9 kHz, gouttes sur le carrelage, résonance de cabine. Boucle de 6 s.", "S12 la douche fume derrière le rideau (fond du plan)", "ambiance", B_),
        "casserole_fremit": (s_casserole_fremit, "Casserole qui frémit : bulles par grappes, souffle de vapeur, cliquetis de couvercle. Boucle de 6 s.", "S12 la casserole sur la plaque", "ambiance", B_),
        "souffle_habitant": (s_souffle_habitant, "Un habitant souffle : inspiration (0,0-0,4 s), expiration douce (0,45-1,2 s), sans voix (1,4 s).", "S12 l'habitant assis souffle de petits nuages (sur « respirant »)", "bruitage", {"repere_s": {"debut": 0.0, "expire": 0.55}}),
        "buee_couine": (s_buee_couine, "La buée gagne la vitre : trois couinements de caoutchouc sur le verre (0,1 / 0,55 / 1,0 s) de plus en plus aigus (1,7 s).", "S13 sur « vitres froides » (la buée gagne la vitre)", "bruitage", {"repere_s": {"debut": 0.1}}),
        "gouttes_vitre": (s_gouttes_vitre, "Gouttes de buée qui glissent sur la vitre : trois traînées mouillées (0,2 / 0,9 / 1,5 s), plic final de chacune (2,2 s).", "S13 les gouttes qui coulent sur la vitre", "bruitage", {"repere_s": {"gouttes": [0.2, 0.9, 1.5]}}),
        "vmc_demarre": (s_vmc_demarre, "La VMC démarre : ventilateur qui prend ses tours (25 -> 108 Hz), souffle d'air qui enfle, tic-tic des pales. Plein régime vers 1,6 s (2,8 s).", "S14 sur « ventilation » (le ventilateur du caisson prend ses tours ; enchaîner sur vmc_ronron)", "bruitage", {"repere_s": {"debut": 0.0, "plein": 1.6}}),
        "vmc_ronron": (s_vmc_ronron, "Ronron doux de la VMC : ventilateur à 108 Hz, souffle d'air, léger sifflement de roulement. Boucle parfaite de 6 s.", "S14 (après vmc_demarre, jusqu'à la fin du plan), S15 en très bas si la VMC est audible", "ambiance", B_),
        "vapeur_aspire": (s_vapeur_aspire, "La VMC aspire la vapeur : souffle d'aspiration qui enfle en montant (0-1,7 s), se coupe, petit tchoup (2,6 s).", "S14 sur « aspire » (la vapeur part par les bouches)", "bruitage", {"repere_s": {"debut": 0.0, "pic": 1.7}}),
        "air_neuf": (s_air_neuf, "De l'air neuf entre au-dessus de la fenêtre : souffle clair (sommet 0,6 s), trois notes de carillon qui montent (0,5 / 0,62 / 0,74 s) (2,0 s).", "S14 les cubes bleu clair entrent au-dessus de la fenêtre (sur « jour et nuit »)", "bruitage", {"repere_s": {"carillon": 0.5}}),
        "vitre_desembue": (s_vitre_desembue, "La vitre se désembue : deux passes de chiffon qui couinent, ting clair à 1,25 s (1,8 s).", "S14 fin du plan (la vitre redevient claire, sur « VMC »)", "bruitage", {"repere_s": {"debut": 0.0, "ting": 1.25}}),
        # --- ambiance de printemps ---
        "oiseaux_printemps": (s_oiseaux_printemps, "Oiseaux de printemps : trilles, sifflements à deux notes, tchip isolés, brise douce. Boucle de 10 s.", "S01 (dès l'image 0), S03 et S05 (printemps, bas), S15 la maison finie", "ambiance", B_),
    }
    for nom in REPRIS:
        cat[nom] = cat_reprise(M, nom)
    return cat


FADE_FIN = {"mondo_ohoh": 0.03}   # repris des vidéos précédentes, mais finissait sur un petit clic : fondu de sortie
GROUPES = [("clac_a", "clac_b", "clac_c"), ("tuile_pose_a", "tuile_pose_b"), ("glace_craque_a", "glace_craque_b"),
           ("ploc_seau_a", "ploc_seau_b", "ploc_seau_c"), ("volet_clac_a", "volet_clac_b"), ("laine_pouf_a", "laine_pouf_b", "laine_pouf_c"),
           ("whoosh_chaud_a", "whoosh_chaud_b"), ("terre_pelletee_a", "terre_pelletee_b"), ("tic_compteur_a", "tic_compteur_b"),
           ("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c")]


# =====================================================================================================
# 9. La musique « tuto chill »
# =====================================================================================================
ACC = {   # nom -> (basse MIDI, nappe, arpège)
    "C": (36, [55, 60, 64, 67], [60, 64, 67, 72]),
    "G": (43, [55, 59, 62, 67], [62, 67, 71, 74]),
    "F": (41, [53, 57, 60, 65], [60, 65, 69, 72]),
    "Am": (33, [57, 60, 64, 69], [57, 60, 64, 69]),
    "Dm": (38, [53, 57, 62, 65], [62, 65, 69, 74]),
    "Em": (40, [55, 59, 64, 67], [64, 67, 71, 76]),
    "Cmaj9": (36, [55, 59, 64, 67, 74], [64, 67, 71, 74]),
    "Fmaj7": (41, [53, 57, 60, 64], [60, 64, 69, 72]),
}
PROG = {"sol": ["C", "F", "G", "C"], "prob": ["Am", "Dm", "F", "Em"], "fin": ["Cmaj9", "Fmaj7", "Cmaj9"]}
ARP = (0, 2, 1, 3, 2, 1, 3, 2)


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue).

    Une grille de temps de ≈ 112 bpm, ancrée sur chaque « Alors » (L03, L05, L07, L09, L11, L14) et sur « Félicitations » : la pulsation est
    régulière (tempo élastique de ±4 %) et chaque « Alors » tombe sur un premier temps. Avant chaque « Alors », une RELANCE : roulé de hochet,
    petits tambours de bois, quatre notes de marimba qui montent, puis accent de carillon et de cymbale sur le mot.
    Harmonie : les phrases « Mais… » (problème) sont en la mineur / ré mineur / fa (marimba grave, nappe sombre), les phrases « Alors… » (solution)
    en do / fa / sol (marimba plus haut, carillon, nappe claire). S15 : do majeur 9 chaleureux (cordes, cor, carillon), pulsation légère jusqu'à
    la fin de la voix, accord final qui se pose et s'éteint par un fondu de 0,8 s à la fin de marque.
    """
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = rng(14014)
    T_FIN = M.d["fin"]["from"] / FPS
    sections = {k: Piste(n) for k in STEMS}
    info = {"temps_forts": [], "sections": []}

    def mt(ligne, frag, occ=0, fin=False):
        return M.mot(ligne, frag, occ, fin)

    def prem(ligne):
        return M.voix[ligne]["mots"][0]["image"] / FPS

    def hu(t0, sg=0.004):
        return max(0.0, t0 + float(np.clip(r.normal(0, sg), -2.5 * sg, 2.5 * sg)))

    def hv(v, sg=0.06):
        return float(np.clip(v * (1 + r.normal(0, sg)), 0.05, 1.1))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    S = sections

    def mari(m, t0, vel, g=0.16, pan=-0.1, envoi=0.25):
        S["melodie"].poser(i_marimba(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def pizz(m, t0, vel, g=0.2, pan=0.1, envoi=0.3):
        S["melodie"].poser(i_pizz(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def glock(m, t0, vel, g=0.09, pan=0.4):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def cor(m, t0, dur, vel, g=0.1, pan=0.0):
        S["melodie"].poser(i_cor(n2f(m), vel, dur, r), t0, g, pan, 0.4)

    def basse(m, t0, vel, dur, g=0.26):
        S["basse"].poser(fondu(i_basse(n2f(m), hv(vel), dur, r)[: int(round((dur + 0.1) * SR))], 0.0003, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def pad(notes, ta, tb, g, fc=1200, att=0.6, rel=0.8):
        Lp, Rp = i_nappe(list(notes), max(0.2, tb - ta) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.5)

    def wood(t0, vel, g=0.05, aigu=False):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, -0.2, 0.2)

    def tronc(t0, vel, g=0.055, f0=200.0):
        S["percussions"].poser(p_tronc(hv(vel), r, f0), hu(t0), g, 0.1, 0.15)

    def shake(t0, vel, g=0.035):
        S["percussions"].poser(p_shaker(hv(vel), r), hu(t0, 0.003), g, 0.3, 0.15)

    def doum(t0, vel, g=0.09, f0=64.0):
        S["percussions"].poser(p_doum(hv(vel), r, f0), t0, g, 0.0, 0.1)

    def clap(t0, vel, g=0.04):
        S["percussions"].poser(p_clap(hv(vel), r), hu(t0, 0.003), g, -0.15, 0.2)

    # ---- repères de la voix ----
    ALORS = ("L03", "L05", "L07", "L09", "L11", "L14")
    tA = [prem(l) for l in ALORS]
    t_fel = mt("L15", "licitations")
    t_fin_voix = M.voix["L15"]["to"] / FPS
    t_maison = mt("L01", "maison")
    pas0 = 60.0 / 112.0
    anc = P.ancres([0.0] + tA + [t_fel], pas0)
    grille = P.Grille(anc)
    anch_b = [a[1] for a in anc]
    nb = 0
    while grille(nb) < T_FIN + 0.2:
        nb += 1
    ev_mode = [(0.0, "sol"), (prem("L02"), "prob"), (prem("L03"), "sol"), (prem("L04"), "prob"), (prem("L05"), "sol"),
               (prem("L06"), "sol"), (mt("L06", "mais"), "prob"), (prem("L07"), "sol"), (prem("L08"), "prob"), (prem("L09"), "sol"),
               (mt("L10", "mais"), "prob"), (prem("L11"), "sol"), (prem("L12"), "prob"), (prem("L14"), "sol"), (t_fel, "fin")]

    def mode_at(t, ps):
        m = "sol"
        for te, me in ev_mode:
            if te <= t + 0.45 * ps:
                m = me
        return m

    # ---- machine à états sur les temps : segments (ancres), modes, accords ----
    beats = []
    cur_mode, age, idx, chord = None, 0, 0, "C"
    for b in range(nb):
        tb = grille(b)
        ps = grille(b + 1) - tb
        seg = max(i for i in range(len(anch_b)) if anch_b[i] <= b)
        k = b - anch_b[seg]
        rest = (anch_b[seg + 1] - b) if seg + 1 < len(anch_b) else 99
        mode = mode_at(tb, ps)
        new = False
        long_slot = 3 if mode == "fin" else 4
        if k == 0:
            new, idx, cur_mode = True, 0, mode
        elif mode != cur_mode and age >= 2:
            new, idx, cur_mode = True, 0, mode
        elif age >= long_slot and rest >= 2:
            new, idx = True, idx + 1
        if new:
            age = 0
            chord = PROG[cur_mode][idx % len(PROG[cur_mode])]
        beats.append(dict(b=b, t=tb, ps=ps, k=k, age=age, mode=cur_mode, chord=chord, new=new, seg=seg, rest=rest))
        age += 1
    starts = [i for i, e in enumerate(beats) if e["new"]]
    for j, i in enumerate(starts):
        beats[i]["fin_slot"] = beats[starts[j + 1]]["t"] if j + 1 < len(starts) else T_FIN + 1.0
    info["tempos_bpm"] = {"nominal": 112, "min": round(60 / max(e["ps"] for e in beats), 1), "max": round(60 / min(e["ps"] for e in beats), 1)}

    arp_i = 0
    glock_poses = set()
    for e in beats:
        tb, ps, k, age, mode, ch = e["t"], e["ps"], e["k"], e["age"], e["mode"], e["chord"]
        bm, nap, arp = ACC[ch]
        fin_zone = tb >= t_fel
        avant_relance = e["rest"] == 1
        sonne = tb < t_fin_voix + 0.05
        if e["new"]:
            ta, tb2 = tb, e["fin_slot"]
            if mode == "sol":
                pad(nap, ta, tb2 + 0.25, 0.16, 1500, 0.35, 0.8)
            elif mode == "prob":
                pad(nap, ta, tb2 + 0.25, 0.17, 800, 0.5, 0.8)
            else:
                pad(nap, ta, tb2 + 0.4, 0.2, 1800, 0.5, 1.2)
            if sonne or ch == "Cmaj9":
                basse(bm, tb, 0.5, min(1.7 * ps, e["fin_slot"] - tb + 0.1), 0.26)
            if mode == "sol" and not fin_zone and not avant_relance:
                glock(arp[3] + 12, tb + 0.01, 0.4, 0.07)
        if fin_zone:
            if sonne:
                if k % 2 == 0:
                    tronc(tb, 0.34, 0.04)
                    if age == 0:
                        doum(tb, 0.3, 0.06)
                shake(tb + 0.5 * ps, 0.22, 0.03)
                if age in (0, 2):
                    mari(arp[(0, 2, 3, 1)[arp_i % 4]], tb, 0.45, 0.15)
                    arp_i += 1
                if age == 1:
                    pizz(arp[1], tb + 0.5 * ps, 0.34, 0.14)
            continue
        if avant_relance:
            continue
        # ---- percussions : pulsation régulière ----
        if k % 2 == 0:
            tronc(tb, 0.5 if k % 4 == 0 else 0.38)
        if k % 4 == 0:
            doum(tb, 0.5, 0.08)
        if k % 4 in (1, 3):
            clap(tb, 0.3, 0.03)
        shake(tb + 0.5 * ps, 0.3, 0.035)
        if k % 2 == 1:
            shake(tb, 0.18, 0.025)
        if mode == "sol" and k % 4 == 1:
            wood(tb + 0.5 * ps, 0.45, 0.045, aigu=(k % 8 == 5))
        elif mode == "prob" and k % 8 == 1:
            wood(tb + 0.5 * ps, 0.35, 0.04)
        # ---- basse ----
        if age == 2:
            basse(bm + 7, tb, 0.4, 0.9 * ps, 0.2)
        if age == 3 and mode == "sol" and k % 8 == 3:
            basse(bm + 12, tb + 0.5 * ps, 0.34, 0.5 * ps, 0.16)
        # ---- mélodie : marimba syncopé + pizz sur les contretemps ----
        oct_ = 0 if mode == "sol" else -12
        vel_m = 0.5 if mode == "sol" else 0.4
        note = arp[ARP[arp_i % 8] % len(arp)] + oct_
        if age in (0, 2, 3):
            mari(note, tb, vel_m, 0.16)
            arp_i += 1
        if age == 1:
            mari(note, tb + 0.5 * ps, vel_m * 0.9, 0.14)
            arp_i += 1
        if age in (0, 3) and (mode == "sol" or k % 8 in (0, 3)):
            pizz(arp[ARP[(arp_i + 3) % 8] % len(arp)] + oct_, tb + 0.5 * ps, 0.38, 0.17)

    # ---- accents : début, « maison », relances sur les « Alors », « Félicitations » ----
    doum(0.0, 0.7, 0.12, 60.0)
    glock(84, 0.02, 0.5, 0.08)
    fort("depart", 0.0, "image 0 : tambour et carillon, la pulsation démarre (hook « 4 MURS → UNE MAISON »)")
    for j, m in enumerate((72, 76, 79, 84)):
        mari(m, t_maison + 0.11 * j, 0.62, 0.16)
    glock(96, t_maison + 0.44, 0.45, 0.08)
    fort("maison", t_maison, "S01 « maison » : arpège de marimba qui monte (le mot-clé s'allume)")
    for ta, lid in zip(tA, ALORS):
        bi = max(i for i, e in enumerate(beats) if e["t"] <= ta + 0.02)
        ps = beats[max(0, bi - 1)]["ps"]
        for j in range(6):
            shake(ta - ps * (6 - j) / 6.0 * 1.0, 0.18 + 0.1 * j, 0.03 + 0.003 * j)
        for j, (dt, f0) in enumerate(((0.75, 170.0), (0.5, 200.0), (0.25, 235.0))):
            tronc(ta - dt * ps, 0.36 + 0.1 * j, 0.05 + 0.01 * j, f0)
        for j, m in enumerate((64, 67, 72, 76)):
            mari(m, ta - ps * (1.0 - 0.25 * j) - 0.01, 0.34 + 0.07 * j, 0.15, envoi=0.3)
        mari(72, ta, 0.66, 0.2)
        glock(84, ta, 0.55, 0.09)
        glock(96, ta + 0.01, 0.42, 0.07)
        S["percussions"].poser(p_cymbale(r, 1.6, 0.3), ta, 0.035, 0.0, 0.3)
        doum(ta, 0.75, 0.11, 58.0)
        fort(f"alors_{lid}", ta, f"{lid} « Alors » : relance (roulé, marimba qui monte) puis accent sur le premier temps")
    # ---- la fin : « Félicitations », accord chaleureux ----
    pad([48, 55, 60, 64, 71, 79], t_fel - 0.2, T_FIN + 1.0, 0.1, 1800, 0.35, 1.5)
    for j, m in enumerate((84, 88, 91, 96)):
        glock(m, t_fel + 0.09 * j, 0.55, 0.09, -0.3 + 0.2 * j)
    cor(60, t_fel - 0.05, 3.2, 0.7, 0.1, -0.2)
    cor(67, t_fel - 0.05, 3.2, 0.7, 0.08, 0.2)
    doum(t_fel, 0.7, 0.1, 55.0)
    fort("felicitations", t_fel, "S15 « Félicitations » : do majeur 9, carillon, cors, accord chaleureux")
    t_acc = [e["t"] for e in beats if e["new"] and e["chord"] == "Cmaj9"][-1]
    for j, m in enumerate((72, 76, 79, 83)):
        mari(m, t_acc + 0.14 * j, 0.5 - 0.04 * j, 0.15)
    glock(100, t_acc + 0.55, 0.4, 0.07)
    fort("accord_final", t_acc, "S15 accord final de do majeur 9, qui s'éteint à la fin de marque")

    # ---- rendu des pistes, niveaux par section ----
    t = np.arange(n) / SR
    fin = np.clip((T_FIN - t) / 0.8, 0, 1) ** 1.5
    ir_pst = {"percussions": I["studio"], "basse": I["studio"], "melodie": I["salle"], "nappe": I["salle"]}
    EQ = {"percussions": 26.0, "basse": 4.0, "melodie": 10.0, "nappe": -8.0}
    rendu = {}
    for kst in STEMS:
        p = sections[kst]
        ir = ir_pst[kst]
        wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
        rendu[kst] = (p.sec + wet) * 10 ** (EQ[kst] / 20) * fin[:, None]
    bornes = [("A", 0.0, tA[0]), ("B", tA[0], tA[1]), ("C", tA[1], tA[2]), ("D", tA[2], tA[3]), ("E", tA[3], tA[4]), ("F", tA[4], tA[5]),
              ("G", tA[5], t_fel), ("H", t_fel, T_FIN)]
    CIBLE = {"A": -23.0, "B": -23.5, "C": -23.5, "D": -23.5, "E": -23.5, "F": -23.5, "G": -23.5, "H": -24.5}
    mix0 = sum(rendu.values())
    centres, gdbs = [], {}
    for nom, a, b_ in bornes:
        mesure = lufs_int(mix0[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -30.0, 12.0))
        gdbs[nom] = round(gdb, 1)
        centres.append((0.5 * (a + b_), gdb))
    courbe_db = np.interp(t, [c[0] for c in centres], [c[1] for c in centres])
    gain = 10 ** (courbe_db / 20)
    stems = {kst: rendu[kst] * gain[:, None] for kst in STEMS}
    stems["percussions"] = stems["percussions"] - 0.4 * lp(stems["percussions"], 90, 2)
    for nom, a, b_ in bornes:
        plans = [s_["id"] for s_ in M.d["shots"] if min(s_["to"] / FPS, b_) - max(s_["from"] / FPS, a) > 0.5]
        info["sections"].append({"nom": nom, "plan": "-".join(plans) if len(plans) < 3 else f"{plans[0]}-{plans[-1]}", "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "gain_db": gdbs[nom]})
    info["gains_section_db"] = gdbs
    info["fin_musique_s"] = round(T_FIN, 3)
    info["pas_s"] = [round(x, 4) for x in grille.pas()]
    info["ancres"] = [{"s": round(a[0], 3), "temps": a[1]} for a in anc]
    info["temps_par_mode"] = {m_: sum(1 for e in beats if e["mode"] == m_) for m_ in ("sol", "prob", "fin")}
    return stems, info


# =====================================================================================================
# 10. Principal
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
    chemin_json = MAI / "sons.json"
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
            if nom in FADE_FIN:
                x = fondu(x, 0.0, FADE_FIN[nom])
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
        lignes_loud.append(f"{nom:<24}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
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
            "tonalite": "do majeur / la mineur : phrases « Mais… » en la mineur - ré mineur - fa - mi mineur, phrases « Alors… » en do - fa - sol - do, S15 do majeur 9 - fa majeur 7",
            "tempos_bpm": info["tempos_bpm"], "pas_s_par_segment": info["pas_s"], "ancres_grille": info["ancres"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "Pulsation régulière à ≈ 112 bpm (grille élastique de ±4 %) ancrée sur chaque « Alors » (L03, L05, L07, L09, L11, L14 = relances `alors_Lxx` dans temps_forts : roulé de hochet, marimba qui monte, accent de carillon sur le mot) "
                    "et sur « Félicitations » (S15 : accord chaleureux). La note finale tient jusqu'à la fin de marque où un fondu de 0,8 s l'éteint (rien à couper au mixage). "
                    "Toujours en sourdine sous la voix : gain_db_conseille ≈ -25 LUFS intégré. Si timing.ts change : python audio/maison_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {}
    for s_ in info["sections"]:
        seg = xm[int(s_["debut_s"] * SR):int(s_["fin_s"] * SR)]
        sonie[s_["nom"]] = lufs_int(seg) if len(seg) > int(0.5 * SR) else None
    desc_stems = {"percussions": "tambour de bois, grosse peau douce, claps, hochet, woodblock, cymbale",
                  "basse": "basse ronde (do, la, ré, fa, sol, mi)",
                  "melodie": "marimba, pizzicati, carillon et cors",
                  "nappe": "nappe tenue : sombre sur les phrases « Mais… », claire sur les « Alors… », chaleureuse en S15"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, « tuto chill » de chantier : pulsation régulière à ≈ 112 bpm, relance avant chaque « Alors… » (L03, L05, L07, L09, L11, L14), mineure sur les « Mais… », majeure sur les « Alors… », chaleureuse en S15. Composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections et les temps forts.",
        "plans": "S01 à S15 (éteinte à la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-25.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<24}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S15", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/maison_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (clac a-b-c, tuile a-b, glace a-b, ploc a-b-c, volet a-b, pouf a-b-c, whoosh chaud a-b, tic a-b, whoosh coupe a-b, pop a-b-c) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (tics_roulement_court, compteur_grimpe_court) : image = image d'arrivée - round(duree_s * 30)",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_toit_plie', image: motDe('L07', 'penches') - im(sons.toit_plie.repere_s.clac), son: 'toit_plie' }];",
                       "regeneration": "python audio/maison_sons.py --seulement musique   (après un changement de timing.ts)"}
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
