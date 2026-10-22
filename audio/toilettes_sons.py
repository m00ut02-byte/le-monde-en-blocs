"""Bibliothèque sonore + musique de la vidéo 15 « Comment un trou devient des toilettes » (série CHANTIERS, 67,67 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : rien n'est téléchargé. Les outils, instruments et sons de la
vidéo 14 sont IMPORTÉS de `maison_sons` (clacs leitmotiv, tranchée, pelletées, vent d'hiver, eau en tuyau, oiseaux, pops, Mondo...) et
des vidéos précédentes, sans rien y modifier. Ce script ajoute : cabane et porte qui grince, mouches, volutes, cuvette, tuyaux, CHASSE
D'EAU et remplissage du réservoir, flotteur, GLOUGLOU de siphon (vedette), bulles, souffle d'air dans la colonne, eau qui stagne / qui
file, cubes qui restent, débordement, cuve, couches de la fosse, « miam » de bactéries, gravier, suintement, filtration, goutte dans
la nappe, rouleau, verrou. La musique « tuto chill » est la composition de la vidéo 14 (`maison_sons.composer_musique`), réutilisée
telle quelle avec des ancres différentes (voir `composer_musique_toilettes`).

Relancer (depuis la racine du projet) :
    python audio/toilettes_sons.py                       # tout (bruitages + musique + contrôles)
    python audio/toilettes_sons.py --sans-musique        # bruitages seulement
    python audio/toilettes_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts)
    python audio/toilettes_sons.py --seulement chasse_eau,glouglou_siphon --sans-musique
    python audio/toilettes_sons.py --cache               # minutage du dernier passage (sans esbuild) ; JAMAIS après un changement de timing.ts

Sorties : public/blocs/toilettes/son/*.wav (48 kHz, 16 bits, stéréo, crête vraie des bruitages à -1 dBFS), src/blocs/toilettes/sons.json
(+ "_musique", "_info"), contrôles dans out/blocs/toilettes/son_controle/.
"""
import inspect
import json
import re
import sys
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
sys.path.insert(0, str(ICI))
import maison_sons as MS  # noqa: E402
import pyramide_sons as P  # noqa: E402
import hoover_sons as H  # noqa: E402
import parachute_sons as PK  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, grain, hp, lent, lire_wav, lp, lufs_int, lufs_m_max,
    modes_amortis, mono_st, n2f, nrm, poser, reso, irs, st, tt, bruit_forme, craquer, clic_bois,
)
from hoover_sons import rng, bruit, choc, clac, gloup, tink, clic_net, pan_poser  # noqa: E402
from maison_sons import _sortie_mono, _sortie_st  # noqa: E402

TOI = PROJET / "src" / "blocs" / "toilettes"
DOSSIER_SON = PROJET / "public" / "blocs" / "toilettes" / "son"
REL_SON = "blocs/toilettes/son"
CONTROLE = PROJET / "out" / "blocs" / "toilettes" / "son_controle"
TMP = PROJET / "out" / "blocs" / "toilettes" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON). Pas de repli silencieux sur le cache : une extraction qui échoue ARRÊTE le script.
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/toilettes/timing';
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
    if cache:
        if not fichier_cache.exists():
            raise SystemExit("--cache demandé mais aucun cache : lancer sans --cache")
        print("!! minutage lu dans le CACHE (--cache) : à ne pas utiliser après un changement de timing.ts")
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    (TMP / "cues_sons.ts").write_text(_ts_extraction(), encoding="utf-8")
    data = H._bundle(TMP / "cues_sons.ts", TMP / "cues_sons.cjs")   # lève une exception si esbuild / node échoue : pas de repli
    fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


# =====================================================================================================
# 2. Pièces : cabane, cuvette, tuyaux
# =====================================================================================================
def s_cabane_pose(d=1.7):
    """La cabane de planches se pose sur le trou : cinq planches qui claquent en rafale (0,0-0,3 s), THUD de bois plein à 0,45 s, grincement de tassement."""
    r = rng(8010)
    x = np.zeros(int(d * SR))
    for k, tk in enumerate((0.0, 0.07, 0.13, 0.20, 0.26)):
        poser(x, nrm(modes_amortis(r, tt(0.12), [(700 + 90 * k, 1.0, 0.02), (1500 + 100 * k, 0.6, 0.012)], flou=0.6)), tk, 0.45 + 0.08 * k)
    poser(x, choc(r, 2.5, 0.8, 0.7), 0.45, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.6), [(180, 1.0, 0.1), (390, 0.7, 0.06), (820, 0.4, 0.035)], flou=0.5)), 0.452, 0.8)
    poser(x, P.corde(r, 0.5, 520, 380, 10, 22) * 0.25, 0.55, 1.0)
    return _sortie_mono(x, "air", 0.12, 0.0003, 0.3)


def s_porte_cabane(d=1.9):
    """La porte de cabane (croissant) grince sur ses gonds (0,0-1,2 s), puis claque mollement contre le montant à 1,35 s."""
    r = rng(8020)
    x = np.zeros(int(d * SR))
    poser(x, nrm(P.grincement(r, 1.1, 5, 10, modes=((420, 9, 1.0), (870, 8, 0.7), (1750, 6, 0.35)))) * 0.7, 0.0, 1.0)
    poser(x, P.corde(r, 0.9, 600, 950, 9, 18) * 0.3, 0.1, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(520, 1.0, 0.03), (1100, 0.6, 0.02)], flou=0.6)), 1.35, 0.8)
    poser(x, choc(r, 1.2, 0.8, 0.3), 1.35, 0.6)
    return _sortie_mono(x, "air", 0.1, 0.01, 0.3)


def s_mouches(d=6.0, xf=0.5):
    """Trois mouches qui bourdonnent (170-260 Hz, vol irrégulier qui va et vient), très discret. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(8030 + c)
        sig = np.zeros(n)
        for k in range(3):
            f0 = float(r.uniform(170, 260))
            f = f0 * (1 + 0.2 * (lent(D, 3, 8040 + 10 * c + k) - 0.5))
            ph = 2 * np.pi * np.cumsum(f) / SR
            buzz = np.sin(ph) + 0.5 * np.sin(2 * ph + 0.7) + 0.3 * np.sin(3 * ph + 1.9) + 0.15 * np.sin(5 * ph)
            buzz = buzz + 0.5 * nrm(bp(r.standard_normal(n), 800, 3500)) * 0.4
            gate = np.clip((lent(D, 0.6, 8050 + 10 * c + k) - 0.35) * 3.0, 0, 1) ** 1.5
            sig += nrm(bp(buzz, 150, 1800)) * gate
        out.append(sig)
    y = st(*out)
    return boucler(y / (np.abs(y).max() + 1e-9), xf)


def s_volutes_montent(d=3.2):
    """Volutes d'odeur qui montent : souffle mou et ondulant (280 -> 1 300 Hz, ondulation à 2,3 Hz), sommet vers 1,6 s, chuchotis grave dessous."""
    n = int(round(d * SR))
    out = []
    for c in range(2):
        def g(tm, f):
            fc = 280.0 * 2.2 ** (np.clip(tm, 0, d) / 2.5)
            return (np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2) * np.sin(np.pi * np.clip(tm / d, 0, 1)) ** 1.5
                    * (1 + 0.35 * np.sin(2 * np.pi * 2.3 * tm + c)) * (f > 90))
        out.append(nrm(bruit_forme(d, g, 8060 + c))[:n])
    return fondu(st(*out) * 0.9, 0.05, 0.4)


def s_cuvette_pose(d=1.5):
    """La cuvette de porcelaine se pose : tintement de céramique (1 180 / 2 250 / 3 600 Hz), corps creux, choc sourd, clac à 0,0 s, petit rebond (0,09 s)."""
    r = rng(8070)
    x = np.zeros(int(d * SR))
    poser(x, nrm(modes_amortis(r, tt(0.6), [(1180, 1.0, 0.1), (2250, 0.8, 0.07), (3600, 0.5, 0.045), (5400, 0.25, 0.025)], flou=0.4)), 0.0, 0.8)
    poser(x, nrm(modes_amortis(r, tt(0.4), [(380, 1.0, 0.05), (820, 0.6, 0.035)], flou=0.5)), 0.0, 0.6)
    poser(x, choc(r, 2.5, 0.7, 0.5), 0.0, 0.9)
    poser(x, nrm(clac(r, 0.85)), 0.0, 0.4)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(1300, 1.0, 0.06), (2500, 0.6, 0.04)], flou=0.4)), 0.09, 0.3)
    return _sortie_mono(x, "salle", 0.16, 0.0002, 0.4)


def s_tuyau_pose(graine, e, glisse=1.2, d=2.0):
    """Un tuyau de plastique creux se pose. Si `glisse` > 0 : il glisse (raclement 0,0 -> `glisse` s) avant de s'arrêter sur un « tonk » à `glisse` s ; sinon le tonk est à 0,0 s."""
    r = rng(graine)
    n = int(round(d * SR))
    x = np.zeros(n)
    if glisse > 0:
        m = int(glisse * SR)
        env = np.sin(np.pi * np.arange(m) / m) ** 0.7 * (0.6 + 0.4 * lent(glisse, 6, graine + 1))
        poser(x, nrm(P.raclement(r, m, env, bande=(300, 2600), seuil=0.7, f_grain=240, grave=0.5, crisse=0.1)) * 0.6, 0.0, 0.8)
    t0 = glisse
    poser(x, nrm(modes_amortis(r, tt(0.7), [(260 * e, 1.0, 0.16), (560 * e, 0.7, 0.1), (1150 * e, 0.4, 0.06), (2300 * e, 0.2, 0.03)], flou=0.4)), t0, 1.0)
    poser(x, choc(r, 1.2, 0.7, 0.3), t0, 0.5)
    poser(x, nrm(clic_net(r, 2800, 10)), t0, 0.35)
    return _sortie_mono(x, "air", 0.12, 0.002, 0.3)


def s_tuyau_grince(graine, doux, d=1.4):
    """Le tuyau plastique plie / bascule : grincement (0,0-0,9 s), puis « tonk » de butée à 1,0 s (version `doux` : à 0,85 s, plus léger)."""
    r = rng(graine)
    x = np.zeros(int(d * SR))
    t_ton = 0.85 if doux else 1.0
    gr = P.grincement(r, 0.9 if doux else 0.95, 6 if doux else 7, 12 if doux else 16, modes=((260, 9, 1.0), (540, 9, 0.7), (1120, 7, 0.4), (2200, 5, 0.2)))
    poser(x, nrm(gr) * (0.45 if doux else 0.7), 0.0, 1.0)
    poser(x, P.corde(r, 0.7, 380, 520, 9, 18) * 0.25, 0.1, 1.0)
    poser(x, nrm(modes_amortis(r, tt(0.5), [(350, 1.0, 0.08), (780, 0.7, 0.05), (1500, 0.4, 0.03)], flou=0.4)), t_ton, 0.7 if doux else 1.0)
    poser(x, nrm(clic_net(r, 2600, 10)), t_ton, 0.3)
    return _sortie_mono(x, "air", 0.1, 0.005, 0.3)


# =====================================================================================================
# 3. Chasse d'eau, réservoir, flotteur
# =====================================================================================================
def s_chasse_eau(d=5.0):
    """LA CHASSE D'EAU (vedette) : clonk du levier à 0,0 s, ruée d'eau qui s'assombrit (0,12-3,0 s), tourbillon de cuvette qui descend (0,7-3,3 s),
    gargouillis de plus en plus serrés (1,7-3,4 s), grand « glou-glou » final à 3,3 / 3,55 s, aspiration d'air (3,5 s), dernières gouttes."""
    r = rng(8100)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    lev = np.zeros(int(0.3 * SR))
    poser(lev, nrm(modes_amortis(r, tt(0.2), [(1100, 1.0, 0.03), (2300, 0.6, 0.02)], flou=0.6)), 0.0, 0.8)
    poser(lev, choc(r, 0.6, 0.9, 0.15), 0.0, 0.5)
    pan_poser(L, R, lev, 0.0, 0.55, 0.0)
    for c, buf in enumerate((L, R)):
        def g(tm, f):
            a = np.clip((tm - 0.12) / 0.4, 0, 1) ** 1.2 * np.exp(-np.maximum(tm - 1.2, 0) / 1.0)
            fc = 3000.0 * np.exp(-0.38 * np.maximum(tm, 0))
            return a * np.exp(-0.5 * (np.log2(f / fc) / 1.3) ** 2) * (f > 120)
        flux = nrm(bruit_forme(d, g, 8101 + c))[:n] * (0.75 + 0.25 * lent(d, 9, 8103 + c))
        buf += flux * 0.9
        fcs = 1300.0 * np.exp(-0.32 * np.clip(t - 1.0, 0, None)) * (1.0 + 0.12 * c)
        env_w = np.clip((t - 0.7) / 0.5, 0, 1) * np.clip((3.3 - t) / 0.7, 0, 1) * (0.6 + 0.4 * lent(d, 5, 8105 + c))
        buf += nrm(P.balayage_reso(r.standard_normal(n), fcs, 14)) * env_w * 0.38
    u = 1.7
    while u < 3.4:
        p = (u - 1.7) / 1.7
        pan_poser(L, R, gloup(r, float(r.uniform(140, 420)) * (1 - 0.3 * p), 0.1 + 0.05 * p), u, 0.25 + 0.4 * p, float(r.uniform(-0.5, 0.5)))
        u += max(0.035, 0.16 * (1 - 0.8 * p)) * float(r.uniform(0.7, 1.3))
    pan_poser(L, R, gloup(r, 200, 0.3), 3.3, 0.95, 0.0)
    pan_poser(L, R, gloup(r, 150, 0.35), 3.55, 0.8, 0.1)
    for c, buf in enumerate((L, R)):
        suck = nrm(bruit_forme(0.7, lambda tm, f: np.exp(-0.5 * (np.log2(f / (500.0 * 5.5 ** np.clip(tm / 0.5, 0, 1))) / 0.9) ** 2) * np.sin(np.pi * np.clip(tm / 0.7, 0, 1)), 8110 + c))
        poser(buf, suck, 3.5, 0.5)
    for k, tk in enumerate((4.1, 4.45, 4.8)):
        pan_poser(L, R, P.goutte(r, float(r.uniform(1100, 1700)), 0.01, 1.4, 0.05), tk, 0.25 / (1 + 0.4 * k), float(r.uniform(-0.3, 0.3)))
    return _sortie_st(L, R, n, "salle", 0.14, 0.001, 0.5)


def s_reservoir_remplit(d=6.0):
    """Le réservoir se remplit (robinet à flotteur) : clic d'ouverture à 0,0 s, sifflement de soupape (2,5-9 kHz + 3,3 kHz) et chute d'eau dans la cuve dont la
    résonance MONTE (260 -> 860 Hz) à mesure que le niveau monte ; le flotteur remonte et COUPE net à 5,0 s (tic, plic, gouttes)."""
    r = rng(8200)
    n = int(round(d * SR))
    t = tt(d)
    prog = np.clip((t - 0.1) / 4.9, 0, 1)
    fin = np.where(t < 5.0, 1.0, np.exp(-(t - 5.0) / 0.05)) * np.clip((t - 0.02) / 0.06, 0, 1)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = rng(8201 + c)
        hiss = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / 5200.0) / 0.9) ** 2), 8203 + c))[:n] * (0.8 + 0.2 * lent(d, 10, 8205 + c))
        sif = nrm(reso(rc.standard_normal(n), 3300, 40)) * 0.2 * (0.5 + 0.5 * lent(d, 3, 8207 + c))
        fcs = 260.0 * (1 + 2.3 * prog)
        jet = nrm(P.balayage_reso(nrm(bp(rc.standard_normal(n), 300, 3000)), fcs, 8)) * 0.8
        buf += (0.55 * hiss + sif + 0.8 * jet) * fin
    u = 0.2
    while u < 4.9:
        p = (u - 0.1) / 4.9
        pan_poser(L, R, gloup(r, 150 + 260 * p + float(r.uniform(-20, 20)), 0.09), u, 0.18, float(r.uniform(-0.4, 0.4)))
        u += float(r.uniform(0.12, 0.3))
    pan_poser(L, R, nrm(clic_net(r, 1800, 8)), 0.0, 0.5, 0.0)
    pan_poser(L, R, choc(r, 0.5, 0.8, 0.1), 0.0, 0.25, 0.0)
    pan_poser(L, R, nrm(clic_net(r, 2400, 9)), 5.02, 0.6, 0.0)
    pan_poser(L, R, P.goutte(r, 900, 0.012, 1.5, 0.06), 5.12, 0.35, 0.1)
    pan_poser(L, R, P.goutte(r, 1250, 0.01, 1.4, 0.05), 5.4, 0.22, -0.1)
    return _sortie_st(L, R, n, "studio", 0.12, 0.002, 0.4)


def s_plic_flotteur(graine, f, d=0.5):
    """Le flotteur (boule de plastique creux) bouge sur son bras : « tok » creux à 0,0 s + petit « bloup / plic » d'eau (0,03 s)."""
    r = rng(graine)
    x = np.zeros(int(d * SR))
    poser(x, nrm(modes_amortis(r, tt(0.25), [(f, 1.0, 0.05), (f * 1.95, 0.5, 0.03), (f * 3.1, 0.25, 0.015)], flou=0.4)), 0.0, 0.9)
    poser(x, nrm(clic_net(r, 2400, 9)), 0.0, 0.3)
    poser(x, P.goutte(r, f * 1.5, 0.012, 1.4, 0.08), 0.03, 0.5)
    poser(x, gloup(r, f * 0.4, 0.14), 0.03, 0.3)
    return _sortie_mono(x, "studio", 0.1, 0.0003, 0.15)


# =====================================================================================================
# 4. Siphon, glouglou (vedette), colonne
# =====================================================================================================
def s_bouchon_eau(d=1.2):
    """Le coude se remplit d'eau qui clapote et se calme : « bloup » grave à 0,0 s, deux clapotis (0,28 / 0,5 s), plic final à 0,9 s."""
    r = rng(8300)
    x = np.zeros(int(d * SR))
    poser(x, gloup(r, 240, 0.2), 0.0, 1.0)
    poser(x, P.goutte(r, 520, 0.012, 1.3, 0.06), 0.05, 0.5)
    poser(x, gloup(r, 300, 0.14), 0.28, 0.5)
    poser(x, gloup(r, 340, 0.12), 0.5, 0.3)
    poser(x, nrm(lp(r.standard_normal(int(0.5 * SR)), 900)) * np.exp(-tt(0.5) / 0.15), 0.0, 0.2)
    poser(x, P.goutte(r, 900, 0.01, 1.5, 0.05), 0.9, 0.2)
    return _sortie_mono(x, "studio", 0.1, 0.0004, 0.3)


def s_volute_butte(d=1.4):
    """Les volutes butent sur le bouchon d'eau : petit choc mat et étouffé à 0,0 s (140 -> 80 Hz) et soupir qui retombe (0,0-0,9 s)."""
    r = rng(8310)
    n = int(round(d * SR))
    t = tt(d)
    x = np.sin(2 * np.pi * np.cumsum(140 - 60 * np.clip(t / 0.15, 0, 1)) / SR) * env_exp(t, 0.004, 0.08) * 0.8
    x += nrm(lp(r.standard_normal(n), 600)) * env_exp(t, 0.003, 0.05) * 0.4
    sigh = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / (400.0 * 0.62 ** np.clip(tm / 0.9, 0, 1))) / 0.9) ** 2) * np.exp(-0.5 * ((tm - 0.3) / 0.28) ** 2), 8311))[:n]
    return _sortie_mono(nrm(x) * 0.8 + sigh * 0.45, "studio", 0.1, 0.0005, 0.3)


def s_colonne_devale(d=3.2):
    """L'eau dévale la colonne de chute : ruée dans le tube (résonances 300 / 640 / 1 250 Hz) qui s'assombrit en s'éloignant (2 500 -> 400 Hz, sommet 0,5 s), arrivée en bas : « glub » à 2,6 s."""
    r = rng(8320)
    n = int(round(d * SR))
    out = []
    for c in range(2):
        def g(tm, f):
            fc = 2500.0 * np.exp(-0.62 * np.clip(tm, 0, d))
            a = np.clip(tm / 0.25, 0, 1) * np.exp(-np.maximum(tm - 0.8, 0) / 1.1)
            return a * np.exp(-0.5 * (np.log2(f / fc) / 1.2) ** 2) * (f > 100)
        flux = nrm(bruit_forme(d, g, 8321 + c))[:n] * (0.7 + 0.3 * lent(d, 8, 8323 + c))
        src = r.standard_normal(n)
        env = np.clip(tt(d) / 0.25, 0, 1) * np.exp(-np.maximum(tt(d) - 0.8, 0) / 1.3)
        tube = (nrm(reso(src, 300, 30)) + 0.7 * nrm(reso(src, 640, 30)) + 0.4 * nrm(reso(src, 1250, 25))) * env * 0.35
        out.append(flux + tube)
    y = st(*out)
    x = np.zeros(n)
    poser(x, gloup(r, 150, 0.3), 2.6, 0.7)
    poser(x, gloup(r, 190, 0.2), 2.45, 0.35)
    return _sortie_st(*(y[:, 0] + x, y[:, 1] + x), n, "air", 0.12, 0.003, 0.5)


def _glou(r, f0, g=1.0):
    """Une syllabe « glou » : petite bulle qui monte (« gl ») puis creux qui retombe (« ou »), 0,12 s, impact à 0,0 s."""
    x = np.zeros(int(0.16 * SR))
    poser(x, P.goutte(r, f0 * 0.8, 0.012, 1.1, 0.06), 0.0, 0.8)
    poser(x, gloup(r, f0, 0.1), 0.035, 1.0)
    poser(x, nrm(reso(clic_net(r, 1500, 6), f0 * 1.9, 14)), 0.02, 0.25)
    return x * g


def s_glouglou_siphon(d=4.2):
    """LE GLOUGLOU DU SIPHON (vedette) : la chasse tire sur le lavabo. Grondement de tuyau qui s'éveille (0,0-0,6 s), « glou glou glou » par grappes de 2-3 de plus en plus
    graves et rapprochées (0,30-2,5 s), bégaiement final (2,5-2,9 s), grand SLURP qui monte (2,7-3,35 s, sommet à 3,0 s) avec fond de gouffre qui vibre, souffle d'air dans le
    siphon vide (3,5-3,9 s) et un dernier « bloup » (3,75 s)."""
    r = rng(8400)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    body = nrm(reso(r.standard_normal(n), 420, 25)) * 0.13 + nrm(reso(r.standard_normal(n), 880, 20)) * 0.07
    body = body * np.sin(np.pi * np.clip((t - 0.1) / 3.0, 0, 1)) ** 1.2 * (0.5 + 0.5 * lent(d, 6, 8401))
    rum = nrm(lp(r.standard_normal(n), 380)) * np.clip(t / 0.3, 0, 1) * np.clip((3.1 - t) / 0.4, 0, 1) * 0.18
    pan_poser(L, R, body + rum, 0.0, 1.0, 0.0)
    debuts = [0.30, 0.62, 0.90, 1.20, 1.45, 1.70, 1.92, 2.12, 2.30, 2.45]
    for k, tg in enumerate(debuts):
        p = k / (len(debuts) - 1)
        nb = 2 + int(r.integers(0, 2))
        for j in range(nb):
            f0 = (500 - 250 * p) * float(r.uniform(0.88, 1.12)) * (1 - 0.06 * j)
            pan_poser(L, R, _glou(r, f0), tg + (0.095 - 0.03 * p) * j, 0.35 + 0.5 * p, float(r.uniform(-0.3, 0.3)))
    tk = 2.52
    while tk < 2.92:
        pan_poser(L, R, _glou(r, float(r.uniform(190, 260))), tk, 0.85, float(r.uniform(-0.2, 0.2)))
        tk += float(r.uniform(0.045, 0.07))
    dd = 0.75
    td = tt(dd)
    f_sub = 260 * np.exp(-1.05 * np.clip(td / 0.6, 0, 1)) * (1 + 0.1 * np.sin(2 * np.pi * 14 * td))
    sub = np.sin(2 * np.pi * np.cumsum(f_sub) / SR) * np.sin(np.pi * np.clip(td / 0.6, 0, 1)) ** 0.8
    for c, buf in enumerate((L, R)):
        gl = nrm(bruit_forme(dd, lambda tm, f: np.exp(-0.5 * (np.log2(f / (350.0 * 7.4 ** np.clip(tm / 0.5, 0, 1))) / 0.8) ** 2) * np.sin(np.pi * np.clip(tm / 0.65, 0, 1)) ** 1.2, 8410 + c))
        poser(buf, gl, 2.7, 0.8)
        poser(buf, nrm(sub), 2.75, 0.55)
        air = nrm(bruit_forme(0.5, lambda tm, f: np.exp(-0.5 * (np.log2(f / 2300.0) / 0.7) ** 2) * np.sin(np.pi * np.clip(tm / 0.45, 0, 1)), 8414 + c))
        poser(buf, air, 3.5, 0.16)
    pan_poser(L, R, gloup(r, 330, 0.12), 3.75, 0.4, 0.0)
    return _sortie_st(L, R, n, "salle", 0.2, 0.004, 0.5)


def s_bulles_petites(d=1.4):
    """Petites bulles qui éclatent à la surface du siphon : dix « plic » aigus (0,0-1,1 s), de moins en moins forts."""
    r = rng(8420)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k in range(10):
        tk = 1.1 * (k / 9.0) ** 0.9 + float(r.uniform(0, 0.04))
        pan_poser(L, R, P.goutte(r, float(r.uniform(900, 2200)), float(r.uniform(0.008, 0.012)), float(r.uniform(0.8, 1.6)), 0.06), tk, 0.7 * (1 - 0.06 * k), float(r.uniform(-0.5, 0.5)))
    return _sortie_st(L, R, n, "salle", 0.16, 0.0005, 0.3)


def s_air_colonne(d=3.4):
    """L'air entre par le haut de la colonne : souffle qui gonfle dans un tube (résonances 170 / 510 / 850 / 1 190 Hz), sommet à 1,2 s, puis retombe."""
    r = rng(8500)
    n = int(round(d * SR))
    t = tt(d)
    src = r.standard_normal(n)
    y = nrm(reso(src, 170, 18)) + 0.7 * nrm(reso(src, 510, 22)) + 0.5 * nrm(reso(src, 850, 25)) + 0.3 * nrm(reso(src, 1190, 25))
    env = np.exp(-0.5 * ((t - 1.2) / 0.7) ** 2) * (0.8 + 0.2 * lent(d, 3, 8501))
    breath = nrm(lp(r.standard_normal(n), 1500)) * env * 0.6
    return _sortie_mono(nrm(y) * env + breath, "air", 0.1, 0.1, 0.5)


# =====================================================================================================
# 5. Pente : eau qui stagne / qui file, cubes
# =====================================================================================================
def s_eau_stagne(d=6.0, xf=0.5):
    """Eau qui stagne dans un tuyau trop plat : clapot sourd et lent, ronronnement grave, rares « bloup » épais. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(8600 + c)
        flux = nrm(bruit_forme(D, lambda tm, f: (f > 40) / (1 + (f / 220.0) ** 3), 8602 + c))[:n] * (0.5 + 0.5 * lent(D, 0.7, 8604 + c)) * 0.7
        res = nrm(reso(r.standard_normal(n), 140, 10)) * 0.2 * (0.4 + 0.6 * lent(D, 0.5, 8606 + c))
        gl = np.zeros(n)
        for _ in range(int(D * 0.5)):
            poser(gl, gloup(r, float(r.uniform(90, 180)), 0.22), float(r.uniform(0, D - 0.3)), float(r.uniform(0.3, 0.6)))
        out.append(flux + res + 0.6 * lp(gl, 600))
    return boucler(st(*out), xf)


def s_eau_file(d=6.0, xf=0.5):
    """Eau qui FILE vite dans un tuyau trop penché : écoulement plus clair et plus fort (200-3 000 Hz), gargouillis denses, résonances creuses (350 / 760 / 1 500 Hz). Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(8620 + c)
        flux = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1300.0) / 1.2) ** 2) * (f > 120), 8622 + c))[:n] * (0.7 + 0.3 * lent(D, 2.5, 8624 + c))
        src = r.standard_normal(n)
        tube = (nrm(reso(src, 350, 30)) + 0.8 * nrm(reso(src, 760, 30)) + 0.5 * nrm(reso(src, 1500, 25))) * (0.4 + 0.6 * lent(D, 1.4, 8626 + c)) * 0.3
        gl = np.zeros(n)
        for _ in range(int(D * 11)):
            poser(gl, gloup(r, r.uniform(150, 520), 0.07), r.uniform(0, D - 0.1), r.uniform(0.15, 0.4))
        out.append(0.85 * flux + tube + 0.45 * lp(gl, 1500))
    return boucler(st(*out), xf)


def s_cubes_restent(d=2.2):
    """Les petits cubes restent derrière : sept « tok » mats et discrets de plus en plus espacés et faibles (0,05 / 0,22 / 0,44 / 0,62 / 0,95 / 1,3 / 1,8 s)."""
    r = rng(8700)
    x = np.zeros(int(d * SR))
    for k, tk in enumerate((0.05, 0.22, 0.44, 0.62, 0.95, 1.3, 1.8)):
        e = float(r.uniform(0.9, 1.1))
        poser(x, nrm(modes_amortis(r, tt(0.1), [(520 * e, 1.0, 0.018), (980 * e, 0.5, 0.012)], flou=0.5)), tk, 0.8 * 0.85 ** k)
    return _sortie_mono(lp(x, 4000), "studio", 0.08, 0.001, 0.3)


# =====================================================================================================
# 6. Fosse : débordement, cuve, couches, bactéries
# =====================================================================================================
def s_deborde(d=3.4):
    """Le trou déborde : bouillonnement de plus en plus dense (gloup 120-400 Hz), filet qui enfle et se met à couler par-dessus (1,0-3,0 s), clapot final à 2,9 s."""
    r = rng(8800)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    u = 0.1
    while u < 3.0:
        p = u / 3.0
        pan_poser(L, R, gloup(r, float(r.uniform(120, 400)), 0.1), u, 0.25 + 0.5 * p, float(r.uniform(-0.5, 0.5)))
        u += max(0.04, 0.3 * (1 - 0.85 * p)) * float(r.uniform(0.7, 1.3))
    for c, buf in enumerate((L, R)):
        fl = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1100.0) / 1.2) ** 2) * (f > 150), 8801 + c))[:n]
        buf += fl * np.clip((t - 0.8) / 1.4, 0, 1) ** 1.5 * np.clip((d - t) / 0.4, 0, 1) * (0.6 + 0.4 * lent(d, 3, 8803 + c)) * 0.7
    pan_poser(L, R, gloup(r, 170, 0.3), 2.9, 0.8, 0.0)
    return _sortie_st(L, R, n, "air", 0.1, 0.01, 0.5)


def s_cuve_pose(d=2.4):
    """La grande cuve de béton se pose dans la terre (GROS thud) : choc à 0,0 s, boum creux de la cuve (55 / 110 / 230 Hz), clac, grondement de terre, grains, poussière, tassement."""
    r = rng(8900)
    x = np.zeros(int(d * SR))
    poser(x, choc(r, 6.0, 0.9, 1.0), 0.0, 1.0)
    poser(x, nrm(modes_amortis(r, tt(1.5), [(55, 1.0, 0.35), (110, 0.8, 0.22), (230, 0.5, 0.12), (470, 0.3, 0.07)], glisse=0.1, flou=0.3)), 0.004, 0.9)
    poser(x, nrm(clac(r, 0.7)), 0.0, 0.5)
    poser(x, nrm(lp(r.standard_normal(int(1.4 * SR)), 150, 3)) * np.exp(-tt(1.4) / 0.9), 0.03, 0.5)
    for _ in range(14):
        m = int(r.uniform(0.002, 0.006) * SR)
        poser(x, bp(r.standard_normal(m), 1500, 5000) * np.hanning(m), r.uniform(0.1, 1.2), r.uniform(0.1, 0.3))
    poser(x, nrm(bruit(r, int(1.4 * SR), 700, 4000)) * np.exp(-tt(1.4) / 0.5), 0.06, 0.12)
    poser(x, P.corde(r, 0.6, 170, 130, 6, 14) * 0.2, 0.9, 1.0)
    return _sortie_mono(x, "air", 0.14, 0.0002, 0.5)


def s_couches_fosse(d=3.6):
    """Les trois couches se forment : le LOURD se dépose (« bloum » sourd qui descend, 0,0 s), l'EAU s'étale au milieu (swish doux, 1,1 s), la CROÛTE de gras se fige (crépitement + « pof », 2,1 s)."""
    r = rng(8950)
    n = int(round(d * SR))
    x = np.zeros(n)
    td = tt(0.9)
    dep = np.sin(2 * np.pi * np.cumsum(150 * np.exp(-0.9 * np.clip(td / 0.5, 0, 1))) / SR) * env_exp(td, 0.01, 0.25)
    dep = nrm(dep) * 0.8 + 0.4 * nrm(lp(r.standard_normal(len(td)), 400)) * env_exp(td, 0.01, 0.12)
    poser(x, nrm(dep), 0.0, 1.0)
    for tk in (0.35, 0.5, 0.7):
        poser(x, nrm(clic_bois(r, 400, 800, 0.012)), tk, 0.2)
    sw = nrm(bruit_forme(1.0, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1000.0) / 1.0) ** 2) * np.exp(-0.5 * ((tm - 0.4) / 0.25) ** 2), 8951))
    poser(x, sw, 1.1, 0.55)
    poser(x, P.goutte(r, 700, 0.012, 1.2, 0.06), 1.5, 0.3)
    cr = craquer(r, 0.5, 28, 1800, 6500, (5, 10), 1.0)
    poser(x, nrm(cr), 2.1, 0.5)
    poser(x, nrm(lp(r.standard_normal(int(0.2 * SR)), 500)) * np.exp(-tt(0.2) / 0.05), 2.1, 0.6)
    return _sortie_mono(x, "studio", 0.1, 0.002, 0.4)


def miam(r, f0, d=0.3, bits=4):
    """Un « miam » de bactérie pixel : deux notes carrées en 8-bit qui glissent vers le bas (« mi-am »), minuscule clic de dents. Impact à 0,0 s."""
    x = np.zeros(int(d * SR))

    def note(tn, fa, fb, dur, g):
        tm = tt(dur)
        f = fa + (fb - fa) * (tm / dur)
        ph = 2 * np.pi * np.cumsum(f) / SR
        sq = ((np.sin(ph) > 0.45).astype(float) * 2 - 1) * np.minimum(tm / 0.004, 1) * np.exp(-tm / (dur * 0.8))
        poser(x, lp(sq, 7000), tn, g)
    note(0.0, f0 * 1.15, f0 * 0.8, 0.085, 0.8)
    note(0.11, f0, f0 * 0.62, 0.12, 0.9)
    q = 2 ** (bits - 1)
    x = np.round(nrm(x) * q) / q
    poser(x, nrm(clic_net(r, 3200, 10)), 0.0, 0.25)
    x = hp(x, 70)   # l'onde carrée asymétrique a une composante continue : on l'ôte (sinon clic aux bords)
    return mono_st(fondu(nrm(x), 0.0008, 0.03))


def s_miam(graine, f0):
    return miam(rng(graine), f0)


def s_miam_rafale(d=1.7):
    """Les bactéries grignotent : huit « miam » pixel de hauteurs différentes, de plus en plus rapprochés (0,0 -> 1,2 s), répartis gauche-droite."""
    r = rng(9000)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    tk = 0.0
    for k in range(8):
        pan_poser(L, R, miam(r, float(r.uniform(360, 620)))[:, 0], tk, 0.7, -0.7 + 1.4 * ((k * 3) % 8) / 7)
        tk += 0.28 - 0.14 * k / 7
    return _sortie_st(L, R, n, "studio", 0.06, 0.0005, 0.2)


def s_fosse_bulles(d=6.0, xf=0.5):
    """Bulles lentes et épaisses qui crèvent dans la fosse : « bloup » graves (120-300 Hz) irréguliers, murmure sourd. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(9020 + c)
        gt = np.zeros(n)
        u = float(r.uniform(0, 0.3))
        while u < D - 0.3:
            poser(gt, P.goutte(r, float(r.uniform(120, 300)), 0.04, 0.5, 0.15), u, float(r.uniform(0.3, 0.9)))
            u += float(r.uniform(0.25, 0.8))
        mur = nrm(bruit_forme(D, lambda tm, f: (f > 40) / (1 + (f / 250.0) ** 2), 9022 + c))[:n] * (0.4 + 0.6 * lent(D, 0.8, 9024 + c)) * 0.25
        out.append(gt + mur)
    return boucler(st(*out), xf)


# =====================================================================================================
# 7. Épandage : gravier, suintement, filtration, nappe
# =====================================================================================================
def s_gravier_deverse(d=3.2):
    """Du gravier qu'on déverse dans la tranchée : cascade de grains (1,2-7 kHz) et grondement sourd (0,05-2,2 s), cailloux qui claquent, dernier éboulis qui se tasse (2,4-3,0 s)."""
    r = rng(9100)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.1, 0, 1) * np.clip((2.3 - t) / 0.5, 0, 1) * (0.75 + 0.25 * lent(d, 5, 9101))
    gv = nrm(bp(r.standard_normal(n), 1200, 7000)) * grain(r, n, 0.5, 1400) * env
    rum = nrm(lp(r.standard_normal(n), 420)) * env * 0.35
    x = gv + rum
    for _ in range(260):
        tk = float(r.uniform(0.05, 2.3))
        poser(x, clic_net(r, float(r.uniform(1500, 4500)), 8, 0.6), tk, float(r.uniform(0.1, 0.5)))
    for k in range(14):
        tk = 2.35 + 0.65 * (k / 13.0) ** 0.8
        poser(x, clic_net(r, float(r.uniform(1500, 4000)), 8, 0.6), tk, float(r.uniform(0.15, 0.4)) * (1 - 0.06 * k))
    return _sortie_mono(x, "air", 0.08, 0.005, 0.5)


def s_suintement(d=6.0, xf=0.5):
    """L'eau suinte par les trous du tuyau : petites gouttes claires (900-2 600 Hz), filet fin et discret (3-7 kHz). Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(9200 + c)
        gt = np.zeros(n)
        for _ in range(int(D * 5)):
            poser(gt, P.goutte(r, float(r.uniform(900, 2600)), 0.008, 1.3, 0.05), float(r.uniform(0, D - 0.1)), float(r.uniform(0.1, 0.45)))
        fil = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 4800.0) / 0.9) ** 2), 9202 + c))[:n] * (0.4 + 0.6 * lent(D, 2.0, 9204 + c)) * 0.1
        out.append(gt + fil)
    return boucler(st(*out), xf)


def s_eau_eclaircit(d=4.2):
    """L'eau se filtre dans le sol et s'éclaircit : gargouillis sombre (0,0-1,6 s) dont le grain monte de 450 à 3 200 Hz, puis brillance claire et sept tintements qui montent (2,2-3,7 s). Sommet « clair » à 2,4 s."""
    r = rng(9300)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        def g(tm, f):
            fc = 450.0 * 7.1 ** np.clip(tm / 3.0, 0, 1)
            return np.exp(-0.5 * (np.log2(f / fc) / 1.0) ** 2) * np.sin(np.pi * np.clip(tm / d, 0, 1)) ** 1.1
        buf += nrm(bruit_forme(d, g, 9301 + c))[:n] * 0.9
    u = 0.1
    while u < 1.7:
        pan_poser(L, R, gloup(r, float(r.uniform(140, 320)), 0.1), u, 0.4 * (1 - u / 2.0), float(r.uniform(-0.4, 0.4)))
        u += float(r.uniform(0.1, 0.22))
    for j, m in enumerate((96, 98, 100, 103, 105, 108, 110)):
        pan_poser(L, R, tink(n2f(m), 0.25, 0.9, ((1.0, 1.0), (2.76, 0.2)), r), 2.2 + 0.22 * j, 0.1 + 0.015 * j, -0.5 + 1.0 * j / 6)
    return _sortie_st(L, R, n, "salle", 0.18, 0.02, 0.6)


def s_goutte_nappe(d=3.0):
    """Une goutte tombe dans la nappe d'eau profonde : « ploc » plein à 0,0 s, gros écho de salle, deux ronds dans l'eau (0,55 et 0,9 s), scintillement qui s'éteint."""
    r = rng(9400)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    poser(x, P.goutte(r, 620, 0.02, 0.9, 0.12), 0.0, 1.0)
    poser(x, gloup(r, 180, 0.2), 0.02, 0.45)
    poser(x, P.goutte(r, 700, 0.012, 1.0, 0.08), 0.55, 0.25)
    poser(x, P.goutte(r, 780, 0.01, 1.0, 0.07), 0.9, 0.12)
    shim = (np.sin(2 * np.pi * 1150 * t) + np.sin(2 * np.pi * 1163 * t)) * env_exp(t, 0.01, 0.6) * 0.06
    return _sortie_mono(x + shim, "salle", 0.5, 0.0004, 0.7)


# =====================================================================================================
# 8. Rouleau et verrou
# =====================================================================================================
def s_rouleau_pop(d=1.3):
    """Le rouleau de papier se pose sur son support : « pop » à 0,0 s, le rouleau tourne (cliquetis qui ralentit de 70 à 8 par seconde, 0,12-0,95 s, chuchotis de papier), « pat » de fin à 0,98 s."""
    r = rng(9500)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    tp = tt(0.12)
    poser(x, np.sin(2 * np.pi * np.cumsum(900 * np.exp(-1.28 * np.clip(tp / 0.06, 0, 1))) / SR) * env_exp(tp, 0.001, 0.025), 0.0, 0.8)
    poser(x, nrm(bp(r.standard_normal(int(0.1 * SR)), 400, 3000)) * np.exp(-tt(0.1) / 0.03), 0.0, 0.4)
    tk = 0.12
    while tk < 0.95:
        p = (tk - 0.12) / 0.83
        poser(x, nrm(clic_bois(r, 1500, 2600, 0.008)), tk, 0.4 * (1 - 0.5 * p))
        tk += 1.0 / (70 - 62 * p ** 0.7)
    env = np.clip((t - 0.12) / 0.1, 0, 1) * np.clip((0.95 - t) / 0.3, 0, 1)
    x += nrm(bp(r.standard_normal(n), 3000, 8000)) * grain(r, n, 0.55, 2000) * env * 0.2
    poser(x, nrm(lp(r.standard_normal(int(0.1 * SR)), 450)) * np.exp(-tt(0.1) / 0.03), 0.98, 0.35)
    return _sortie_mono(x, "salle", 0.1, 0.0005, 0.25)


def s_verrou_clic(d=0.8):
    """Le verrou se ferme : glissement métallique (0,0-0,12 s), CLAC de la tige dans la gâche à 0,13 s, petit ressort (0,2 s)."""
    r = rng(9600)
    x = np.zeros(int(d * SR))
    m = int(0.12 * SR)
    poser(x, nrm(bp(r.standard_normal(m), 1800, 6500)) * np.sin(np.pi * np.arange(m) / m) ** 0.8, 0.0, 0.5)
    poser(x, nrm(clic_net(r, 2400, 9)), 0.13, 0.9)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(1400, 1.0, 0.03), (2600, 0.6, 0.02), (4100, 0.3, 0.012)], flou=0.4)), 0.13, 0.6)
    poser(x, choc(r, 0.8, 0.8, 0.2), 0.13, 0.4)
    poser(x, nrm(clic_net(r, 3500, 10)), 0.2, 0.3)
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.25)


# =====================================================================================================
# 9. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> plans conseillés (les fonctions viennent de maison_sons.REPRIS / catalogue)
    "terre_pelletee_a": "S01 une pelletée de terre au bord du trou (alterner a / b)",
    "terre_pelletee_b": "S01 idem (alterner)",
    "terre_pelletees": "S01 le trou se creuse : cinq pelletées de suite (pof à 0,18 / 0,78 / 1,33 / 1,98 / 2,53 s) ; S11 la cabane et le trou sont recouverts",
    "souffle_poussiere": "S01 la cabane se pose, S11 la cuve se pose (renfort de poussière)",
    "mondo_ohoh": "S07 Mondo sursaute au glouglou ; S02 il se pince le nez (caler 0,0 s sur la grimace)",
    "mondo_sourit": "S15 Mondo content (reste pour la fin de marque)",
    "mondo_apparait": "S02, S07, S15 : Mondo surgit à l'écran (pop à 0,26 s)",
    "pop_etiquette_a": "S06 « SIPHON » ; S10 « 1 À 3 CM / M » ; S11 « FOSSE SEPTIQUE » (alterner a / b / c)",
    "pop_etiquette_b": "idem (alterner)",
    "pop_etiquette_c": "S01 le mot-clé « TOILETTES » s'allume ; idem (alterner)",
    "scintillement_court": "S14 l'eau devient limpide ; S15 le circuit complet",
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12, S13->S14 (arrivée à 0,34 s)",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11, S12->S13, S14->S15 (arrivée à 0,42 s)",
    "whoosh_recul": "S15 le recul sur toute la maison et le jardin ; sommet à 1,3 s",
}


def cat_reprise(M, nom):
    fn, desc, _p, categorie, extra = MS.cat_reprise(M, nom)
    return (fn, desc, REPRIS[nom], categorie, extra)


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        # --- LEITMOTIV (repris de la vidéo 14) ---
        "clac_a": (lambda: MS.s_clac_piece(7001, 0.95), "LEITMOTIV (repris vidéo 14) : une pièce se pose : tak sec, corps de bois, tonk sourd, petit rebond (0,5 s). Impact à 0,0 s. Prise a, la plus grave.", "chaque pièce qui se pose : cuvette S03, réservoir S04, tuyau S06, chapeau S08, cuve S11, drains S13, rouleau / verrou S15 (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "clac_b": (lambda: MS.s_clac_piece(7002, 1.08), "LEITMOTIV : clac de pièce posée, prise b (médium).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        "clac_c": (lambda: MS.s_clac_piece(7003, 1.22), "LEITMOTIV : clac de pièce posée, prise c (la plus claire).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"clac": 0.0}}),
        # --- S01 / S02 : le trou, la cabane, l'hiver ---
        "trou_creuse": (MS.s_tranchee_ouvre, "Le trou se creuse (repris de `tranchee_ouvre`, vidéo 14) : terre qui racle (0-1,8 s), mottes qui retombent, grondement, poussière (2,8 s).", "S01 sur « creuses » (caler 0,0 s sur le début du creusement)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "cabane_pose": (s_cabane_pose, "La cabane de planches se pose sur le trou : cinq planches qui claquent (0,0-0,3 s), THUD de bois plein à 0,45 s, grincement de tassement (1,7 s).", "S01 la cabane se pose (caler 0,45 s sur le contact avec le sol)", "bruitage", {"repere_s": {"debut": 0.0, "thud": 0.45}}),
        "cabane_porte_grince": (s_porte_cabane, "La porte de cabane grince sur ses gonds (0,0-1,2 s), puis claque mollement à 1,35 s (1,9 s).", "S02 la porte de la cabane (caler 1,35 s sur le claquement)", "bruitage", {"repere_s": {"debut": 0.0, "claque": 1.35}}),
        "mouches": (s_mouches, "Trois mouches qui bourdonnent, vol irrégulier, très discret. Boucle de 6 s.", "S02 autour de la cabane (début du plan, bas)", "ambiance", B_),
        "volutes_montent": (s_volutes_montent, "Volutes vertes d'odeur qui montent : souffle mou et ondulant (280 -> 1 300 Hz), sommet vers 1,6 s (3,2 s).", "S02 volutes autour de la cabane ; S05 volutes qui remontent le tuyau et sortent de la cuvette", "bruitage", {"repere_s": {"debut": 0.0, "sommet": 1.6}}),
        "vent_hiver": (MS.s_vent_hiver, "Vent d'hiver glacé (repris vidéo 14) : souffle en rafales, sifflements aigus, grésil de neige. Boucle de 10 s.", "S02 dès la bascule en hiver, jusqu'à la fin du plan (bas)", "ambiance", B_),
        "bascule_hiver": (MS.s_bascule_hiver, "Le décor bascule en hiver (repris vidéo 14) : coup de vent glacé qui monte (sommet 0,9 s), scintillement de givre (2,2 s).", "S02 sur « hiver » (caler 0,9 s sur la neige qui s'installe)", "bruitage", {"repere_s": {"sommet": 0.9}}),
        "mondo_grelotte": (H.s_mondo_grelotte, "Mondo grelotte (repris vidéo 12) : dents qui claquent (0,0-1,5 s), tremblement de vibraphone, souffle « brrr » (1,9 s).", "S02 Mondo grelotte devant la cabane (début à son apparition)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "oiseaux_printemps": (MS.s_oiseaux_printemps, "Oiseaux de printemps (repris vidéo 14) : trilles, sifflements, tchip, brise douce. Boucle de 10 s.", "S01 dès l'image 0 (bas), S15 le circuit fini", "ambiance", B_),
        # --- S03 : cuvette et tuyau ---
        "cuvette_pose": (s_cuvette_pose, "La cuvette de porcelaine se pose : tintement de céramique, corps creux, choc sourd, clac à 0,0 s, petit rebond (1,5 s).", "S03 la cuvette se pose dans la salle de bain (caler 0,0 s sur le contact)", "bruitage", {"repere_s": {"clac": 0.0}}),
        "tuyau_enterre_pose": (lambda: s_tuyau_pose(8051, 1.0, 1.2, 2.0), "Le tuyau d'évacuation file sous le jardin : glissement de plastique (0,0-1,2 s) puis TONK creux d'arrivée à 1,2 s (2,0 s).", "S03 le tuyau part de la maison et arrive au trou (caler 1,2 s sur son arrivée)", "bruitage", {"repere_s": {"debut": 0.0, "tonk": 1.2}}),
        "tuyau_clipse_a": (lambda: s_tuyau_pose(8052, 1.0, 0.0, 0.9), "Un bout de tuyau se clipse : tonk creux de plastique à 0,0 s (0,9 s). Prise a.", "S06 le tuyau sous la cuvette, S13 chaque tuyau de drain (alterner a / b)", "bruitage", {"repere_s": {"tonk": 0.0}}),
        "tuyau_clipse_b": (lambda: s_tuyau_pose(8053, 1.15, 0.0, 0.9), "Un bout de tuyau se clipse, prise b (plus aiguë).", "S06, S13 (alterner)", "bruitage", {"repere_s": {"tonk": 0.0}}),
        "eau_tuyau": (MS.s_eau_tuyau, "Eau qui file dans un tuyau enterré (repris vidéo 14) : écoulement grave étouffé, gargouillis, résonances creuses. Boucle de 6 s.", "S03 l'eau dans le tuyau, S10 l'eau qui glisse à bonne pente, S11 le trou qui se remplit", "ambiance", B_),
        # --- S04 : réservoir ---
        "chasse_eau": (s_chasse_eau, "LA CHASSE D'EAU (vedette) : clonk du levier à 0,0 s, ruée d'eau qui s'assombrit (0,12-3,0 s), tourbillon, gargouillis serrés, grand glou-glou final à 3,3 / 3,55 s, aspiration d'air, dernières gouttes (5,0 s).", "S04 la chasse part (caler 0,0 s sur le levier / le départ de l'eau) ; S07 la chasse qui dévale", "bruitage", {"repere_s": {"levier": 0.0, "flux": 0.12, "gloup_final": 3.3}}),
        "reservoir_remplit": (s_reservoir_remplit, "Le réservoir se remplit par le robinet à flotteur : clic d'ouverture à 0,0 s, sifflement de soupape et chute d'eau dont la résonance MONTE, le flotteur coupe net à 5,0 s (tic, plic, gouttes) (6,0 s).", "S04 après la chasse : le flotteur descend, le robinet s'ouvre (0,0 s), le niveau remonte, le flotteur referme (5,0 s)", "bruitage", {"repere_s": {"ouvre": 0.0, "ferme": 5.0}}),
        "plic_flotteur_a": (lambda: s_plic_flotteur(8210, 650), "Le flotteur bouge sur son bras : tok creux de plastique à 0,0 s + petit bloup d'eau (0,5 s). Prise a (grave) : le flotteur DESCEND.", "S04 le flotteur descend avec le niveau", "bruitage", {"repere_s": {"tok": 0.0}}),
        "plic_flotteur_b": (lambda: s_plic_flotteur(8211, 820), "Le flotteur bouge, prise b (plus aiguë) : le flotteur REMONTE et referme le robinet.", "S04 le flotteur remonte et coupe le robinet (caler 0,0 s sur la fermeture)", "bruitage", {"repere_s": {"tok": 0.0}}),
        # --- S05 / S06 : odeurs, siphon ---
        "tuyau_tord": (lambda: s_tuyau_grince(8310, False), "Le tuyau plastique se plie en S : grincement (0,0-0,9 s) puis TONK de butée à 1,0 s (1,4 s).", "S06 sur « tords » (caler 1,0 s sur le clac de fin de pliage ; ajouter clac_x au même instant)", "bruitage", {"repere_s": {"debut": 0.0, "tonk": 1.0}}),
        "bouchon_eau": (s_bouchon_eau, "Le coude se remplit d'eau : bloup grave à 0,0 s, deux clapotis (0,28 / 0,5 s), plic final à 0,9 s (1,2 s).", "S06 sur « bouche » (l'eau bleue se pose dans le creux du S)", "bruitage", {"repere_s": {"bloup": 0.0}}),
        "volute_butte": (s_volute_butte, "Les volutes butent sur le bouchon d'eau : petit choc mat à 0,0 s et soupir qui retombe (1,4 s).", "S06 les volutes vertes butent sur le bouchon d'eau", "bruitage", {"repere_s": {"choc": 0.0}}),
        # --- S07 : chasse, glouglou ---
        "colonne_devale": (s_colonne_devale, "L'eau dévale la colonne de chute : ruée dans le tube qui s'assombrit en s'éloignant, glub d'arrivée à 2,6 s (3,2 s).", "S07 sur « chasse » / « dévale » (caler 0,0 s sur le départ de l'eau en haut de la colonne)", "bruitage", {"repere_s": {"debut": 0.0, "arrivee": 2.6}}),
        "glouglou_siphon": (s_glouglou_siphon, "LE GLOUGLOU DU SIPHON (vedette) : grondement (0-0,6 s), glou-glou par grappes de plus en plus graves et serrées (0,30-2,5 s), bégaiement, grand SLURP qui monte (sommet 3,0 s), souffle d'air dans le siphon vide, dernier bloup à 3,75 s (4,2 s).", "S07 sur « glouglou » : le siphon du lavabo se vide (caler 0,30 s sur la première bulle, le slurp à 3,0 s sur le niveau qui disparaît)", "bruitage", {"repere_s": {"debut": 0.30, "slurp": 3.0, "bloup_final": 3.75}}),
        "bulles_petites": (s_bulles_petites, "Petites bulles qui éclatent dans le siphon : dix plic aigus (0,0-1,1 s), de moins en moins forts (1,4 s).", "S07 bulles qui remontent dans le lavabo", "bruitage", {"repere_s": {"debut": 0.0}}),
        "mondo_ohoh": cat_reprise(M, "mondo_ohoh"),
        # --- S08 : ventilation ---
        "colonne_monte": (lambda: s_tuyau_pose(8071, 1.15, 1.4, 2.2), "La colonne monte et sort du toit : glissement de plastique (0,0-1,4 s) puis TONK d'arrêt à 1,4 s (2,2 s).", "S08 sur « toit » (caler 1,4 s sur la sortie de la colonne au-dessus des tuiles)", "bruitage", {"repere_s": {"debut": 0.0, "tonk": 1.4}}),
        "chapeau_pose": (lambda: MS.s_gouttiere_pose(8072, 1.15, 1.2), "Le chapeau de ventilation se clipse en haut : tonk métallique creux à 0,0 s, deux clics de fixation (1,2 s).", "S08 le chapeau se pose en haut de la colonne", "bruitage", {"repere_s": {"clac": 0.0}}),
        "air_colonne": (s_air_colonne, "L'air entre par le haut de la colonne : souffle qui gonfle dans un tube, sommet à 1,2 s, puis retombe (3,4 s).", "S08 sur « air » : les flèches d'air bleu clair entrent par le haut (caler 1,2 s sur l'arrivée des flèches)", "bruitage", {"repere_s": {"debut": 0.0, "sommet": 1.2}}),
        "air_neuf": (MS.s_air_neuf, "De l'air neuf (repris vidéo 14) : souffle clair (sommet 0,6 s), trois notes de carillon qui montent (2,0 s).", "S08 les siphons restent pleins (le carillon rassurant, sur « laisser entrer l'air »)", "bruitage", {"repere_s": {"carillon": 0.5}}),
        # --- S09 / S10 : pente ---
        "eau_stagne": (s_eau_stagne, "Eau qui stagne dans un tuyau trop plat : clapot sourd et lent, ronronnement grave, rares bloup épais. Boucle de 6 s.", "S09 première moitié : tuyau trop plat, tout stagne", "ambiance", B_),
        "eau_file": (s_eau_file, "Eau qui FILE dans un tuyau trop penché : écoulement clair et fort, gargouillis denses, résonances creuses. Boucle de 6 s.", "S09 seconde moitié : tuyau très penché, l'eau file seule", "ambiance", B_),
        "cubes_restent": (s_cubes_restent, "Les petits cubes restent derrière : sept tok mats et discrets de plus en plus espacés (2,2 s).", "S09 sur « abandonne » (les cubes gris-brun restent dans le tuyau, l'eau file)", "bruitage", {"repere_s": {"debut": 0.05}}),
        "tuyau_penche": (lambda: s_tuyau_grince(8330, True), "Le tuyau prend sa pente douce : grincement léger (0,0-0,8 s), tonk de butée à 0,85 s (1,4 s).", "S10 sur « penches » (caler 0,85 s sur la fin du basculement)", "bruitage", {"repere_s": {"debut": 0.0, "tonk": 0.85}}),
        # --- S11 / S12 : fosse ---
        "deborde": (s_deborde, "Le trou déborde : bouillonnement de plus en plus dense, filet qui enfle et coule par-dessus (1,0-3,0 s), clapot final à 2,9 s (3,4 s).", "S11 sur « déborder » (l'eau gris-brun monte puis coule par-dessus le bord)", "bruitage", {"repere_s": {"debut": 0.0, "clapot": 2.9}}),
        "cuve_pose": (s_cuve_pose, "La grande cuve de béton se pose dans la terre (GROS thud) : choc à 0,0 s, boum creux (55 / 110 / 230 Hz), clac, grondement de terre, grains, tassement (2,4 s).", "S11 sur « cuve » / « fosse » (caler 0,0 s sur le contact avec le fond du trou)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "couches_fosse": (s_couches_fosse, "Les trois couches se forment : lourd qui se dépose (bloum à 0,0 s), eau qui s'étale (swish à 1,1 s), croûte de gras qui se fige (crépitement + pof à 2,1 s) (3,6 s).", "S12 sur « lourd » (0,0 s), « gras » (caler 2,1 s) ; le swish d'eau entre les deux", "bruitage", {"repere_s": {"depot": 0.0, "eau": 1.1, "croute": 2.1}}),
        "miam_a": (lambda: s_miam(9010, 430), "Un miam de bactérie pixel : deux notes carrées 8-bit qui glissent vers le bas, clic de dents (0,3 s). Prise a. Impact à 0,0 s.", "S12 une bactérie grignote (alterner a / b / c)", "bruitage", {"repere_s": {"miam": 0.0}}),
        "miam_b": (lambda: s_miam(9011, 520), "Un miam de bactérie pixel, prise b.", "S12 (alterner)", "bruitage", {"repere_s": {"miam": 0.0}}),
        "miam_c": (lambda: s_miam(9012, 610), "Un miam de bactérie pixel, prise c (la plus aiguë).", "S12 (alterner)", "bruitage", {"repere_s": {"miam": 0.0}}),
        "miam_rafale": (s_miam_rafale, "Les bactéries grignotent : huit miam pixel de hauteurs différentes, de plus en plus rapprochés (0,0 -> 1,2 s) (1,7 s).", "S12 sur « bactéries » (l'ensemble qui grignote le dépôt)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "fosse_bulles": (s_fosse_bulles, "Bulles lentes et épaisses qui crèvent dans la fosse, murmure sourd. Boucle de 6 s.", "S12 fond de la fosse en coupe (bas)", "ambiance", B_),
        "terre_pelletees": cat_reprise(M, "terre_pelletees"),
        # --- S13 / S14 : épandage ---
        "gravier_deverse": (s_gravier_deverse, "Du gravier qu'on déverse : cascade de grains et grondement (0,05-2,2 s), cailloux qui claquent, éboulis qui se tasse (2,4-3,0 s) (3,2 s).", "S13 sur « gravier » (caler 0,05 s sur le début de la chute dans la tranchée)", "bruitage", {"repere_s": {"debut": 0.05, "tasse": 2.4}}),
        "suintement": (s_suintement, "L'eau suinte par les trous du tuyau : petites gouttes claires, filet fin. Boucle de 6 s.", "S13 sur « percés » / S14 début : l'eau suinte par les trous (bas)", "ambiance", B_),
        "eau_s_eclaircit": (s_eau_eclaircit, "L'eau se filtre dans le sol et s'éclaircit : gargouillis sombre qui s'éclaircit (0-1,6 s) puis brillance claire et sept tintements qui montent (2,2-3,7 s) (4,2 s).", "S14 sur « terre » / « propre » (l'eau descend de gris à bleu limpide ; caler 2,4 s sur le moment où elle est claire)", "bruitage", {"repere_s": {"debut": 0.0, "clair": 2.4}}),
        "goutte_nappe": (s_goutte_nappe, "Une goutte tombe dans la nappe : ploc plein à 0,0 s, gros écho de salle, deux ronds dans l'eau, scintillement (3,0 s).", "S14 sur « nappe » (la goutte claire rejoint la nappe ; caler 0,0 s sur le contact)", "bruitage", {"repere_s": {"plic": 0.0}}),
        # --- S15 ---
        "rouleau_pop": (s_rouleau_pop, "Le rouleau de papier se pose : pop à 0,0 s, le rouleau tourne (cliquetis qui ralentit, 0,12-0,95 s), pat de fin à 0,98 s (1,3 s).", "S15 sur « rouleau » (caler 0,0 s sur le pop de pose)", "bruitage", {"repere_s": {"pop": 0.0, "fin": 0.98}}),
        "verrou_clic": (s_verrou_clic, "Le verrou se ferme : glissement métallique (0-0,12 s), CLAC de la tige à 0,13 s, petit ressort à 0,2 s (0,8 s).", "S15 sur « verrou » (caler 0,13 s sur le claquement)", "bruitage", {"repere_s": {"clic": 0.13}}),
        "felicitations_ding": (MS.s_felicitations_ding, "Félicitations (repris vidéo 14) : arpège de carillon en do majeur (0,0 / 0,09 / 0,18 / 0,27 s), accord de marimba, scintillement (2,6 s).", "S15 sur « Félicitations » (caler 0,27 s sur l'accord)", "habillage", {"repere_s": {"accord": 0.27}}),
    }
    for nom in REPRIS:
        if nom not in cat:
            cat[nom] = cat_reprise(M, nom)
    return cat


FADE_FIN = {"mondo_ohoh": 0.03, "mondo_grelotte": 0.03}
GROUPES = [("clac_a", "clac_b", "clac_c"), ("tuyau_clipse_a", "tuyau_clipse_b"), ("miam_a", "miam_b", "miam_c"),
           ("terre_pelletee_a", "terre_pelletee_b"), ("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c")]


# =====================================================================================================
# 10. La musique : composition de la vidéo 14 réutilisée, ancres et modes changés (substitution du texte source, vérifiée)
# =====================================================================================================
ALORS = ("L03", "L06", "L08", "L10", "L11", "L13")
EV_MODE = ('ev_mode = [(0.0, "sol"), (prem("L02"), "prob"), (prem("L03"), "sol"), (prem("L04"), "prob"), (mt("L04", "alors"), "sol"), '
           '(prem("L05"), "prob"), (prem("L06"), "sol"), (prem("L07"), "prob"), (prem("L08"), "sol"), (prem("L09"), "prob"), '
           '(prem("L10"), "sol"), (prem("L11"), "prob"), (mt("L11", "alors"), "sol"), (prem("L13"), "prob"), (mt("L13", "alors"), "sol"), '
           '(t_fel, "fin")]')


def _composer_source() -> str:
    src = inspect.getsource(MS.composer_musique)

    def rep(ancien, nouveau, regex=False):
        nonlocal src
        if regex:
            src2, k = re.subn(ancien, lambda _m: nouveau, src, flags=re.S)
            assert k == 1, ancien
        else:
            assert ancien in src, ancien
            src2 = src.replace(ancien, nouveau)
        src = src2
    rep('ALORS = ("L03", "L05", "L07", "L09", "L11", "L14")', f"ALORS = {ALORS!r}")
    rep("tA = [prem(l) for l in ALORS]", 'tA = [mt(l, "alors") for l in ALORS]')
    rep('t_maison = mt("L01", "maison")', 't_maison = mt("L01", "toilettes")')
    rep(r"ev_mode = \[.*?\(t_fel, \"fin\"\)\]", EV_MODE, regex=True)
    rep("rng(14014)", "rng(15015)")
    rep("S01 « maison » : arpège", "S01 « toilettes » : arpège")
    rep("hook « 4 MURS → UNE MAISON »", "hook « UN TROU → DES TOILETTES »")
    rep('fort("maison", t_maison', 'fort("toilettes", t_maison')
    return src


def composer_musique_toilettes(M: Minutage):
    ns = dict(vars(MS))
    exec(compile(_composer_source(), "<musique_toilettes>", "exec"), ns)   # noqa: S102 (source de notre propre dépôt)
    return ns["composer_musique"](M)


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
    print(f"1. minutage : {M.d['duration']} images ({M.duree:.3f} s), fin de marque {M.d['fin']}")
    cat = catalogue(M)
    chemin_json = TOI / "sons.json"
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
        entree = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc, "plans": plans, "categorie": categorie,
                  "lufs_m_max": lufs_m_max(x), "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"]}
        extra = json.loads(json.dumps(extra))
        gain_force = extra.pop("gain_db", None)
        entree.update(extra)
        entree["gain_db_conseille"] = gain_force if gain_force is not None else PK.gain_conseille(categorie, entree)
        sortie[nom] = entree
        lignes_loud.append(f"{nom:<24}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   I {str(entree['lufs_i']):>6}   "
                           f"crête vraie {entree['crete_vraie_dbfs']}   gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) or not (DOSSIER_SON / "musique.wav").exists()
    if faire_musique:
        print("3. musique (composition depuis le minutage + rendu des pistes)")
        stems, info = composer_musique_toilettes(M)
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
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "duree_images": int(M.d["duration"]), "premier_temps_s": 0.0,
            "tonalite": "do majeur / la mineur : phrases « Mais… » en la mineur - ré mineur - fa - mi mineur, phrases « Alors… » en do - fa - sol - do, S15 do majeur 9 - fa majeur 7",
            "tempos_bpm": info["tempos_bpm"], "pas_s_par_segment": info["pas_s"], "ancres_grille": info["ancres"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 et dure EXACTEMENT toute la vidéo (DURATION). Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "Pulsation régulière à ≈ 112 bpm (grille élastique) ancrée sur chaque « Alors » (L03, L06, L08, L10, L11, L13 = relances `alors_Lxx` dans temps_forts : roulé de hochet, marimba qui monte, "
                    "accent de carillon sur le mot) et sur « Félicitations » (S15 : accord chaleureux). La note finale tient jusqu'à la fin de marque où un fondu de 0,8 s l'éteint. "
                    "Toujours en sourdine sous la voix : gain_db_conseille ≈ -25 LUFS intégré. Si timing.ts change : python audio/toilettes_sons.py --seulement musique (SANS --cache).",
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
    desc_stems = {"percussions": "tambour de bois, grosse peau douce, claps, hochet, woodblock, cymbale", "basse": "basse ronde (do, la, ré, fa, sol, mi)",
                  "melodie": "marimba, pizzicati, carillon et cors", "nappe": "nappe tenue : sombre sur les phrases « Mais… », claire sur les « Alors… », chaleureuse en S15"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, « tuto chill » de chantier : pulsation régulière à ≈ 112 bpm, relance avant chaque « Alors… » (L03, L06, L08, L10, L11, L13), mineure sur les « Mais… », majeure sur les « Alors… », chaleureuse en S15. Composée à partir du minutage (0,0 s = image 0). Voir « _musique ».",
        "plans": "S01 à S15 (éteinte à la fin de marque)", "categorie": "musique", "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"],
        "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"], "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-25.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<24}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S15", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/toilettes_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (clac a-b-c, tuyau_clipse a-b, miam a-b-c, terre a-b, whoosh coupe a-b, pop a-b-c) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30).",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_glouglou', image: motDe('L07', 'glouglou') - im(sons.glouglou_siphon.repere_s.debut), son: 'glouglou_siphon' }];",
                       "regeneration": "python audio/toilettes_sons.py --seulement musique   (après un changement de timing.ts, SANS --cache)"}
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
