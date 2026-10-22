"""Bibliothèque sonore + musique de la vidéo 12 « les termites et leurs 4 000 pyramides » (série ANIMAUX, ≈ 71 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et sons d'habillage sont IMPORTÉS de pyramide_sons.py, hoover_sons.py, chaloupe_sons.py, etc. (rien n'y est
modifié). Ce script ajoute : vent chaud, insectes et oiseaux de la caatinga, branches sèches, grattements de mandibules, petits
pas, grains qui roulent, boulette qui se pose, feuille sèche traînée, éboulement de terre, plongée dans le sol, air du sous-sol,
whoosh de dézoom, souffle d'altitude, pyramides qui se posent, trait qui barre, et la musique (marimba et percussions boisées
« chantier » ludiques, montée d'émerveillement S08-S09, retour intime S12, note chaude finale), calée sur le minutage, en sourdine.

Relancer (depuis la racine du projet) :
    python audio/termites_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/termites_sons.py --sans-musique         # bruitages seulement
    python audio/termites_sons.py --seulement musique    # ne refait QUE la musique (après un changement de timing.ts)
    python audio/termites_sons.py --seulement boulette_pose_a --sans-musique
    python audio/termites_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties : public/blocs/termites/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS, le niveau se règle
au mixage avec gain_db_conseille), src/blocs/termites/sons.json (+ clés "_musique", "_info").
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
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, grain, hp, i_basse, i_nappe,
    i_marimba, i_glock, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_woodblock,
    p_tronc, p_shaker, p_doum, p_grosse, poser, reso, reverb, st, tt, bruit_forme, craquer,
)
from hoover_sons import rng, bruit, enrouler, choc, cigales, clic_net, vague_air  # noqa: E402

TER = PROJET / "src" / "blocs" / "termites"
DOSSIER_SON = PROJET / "public" / "blocs" / "termites" / "son"
REL_SON = "blocs/termites/son"
CONTROLE = PROJET / "out" / "blocs" / "termites" / "son_controle"
TMP = PROJET / "out" / "blocs" / "termites" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON)
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/termites/timing';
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


# =====================================================================================================
# 2. Ambiances : vent chaud, insectes, oiseaux, sous-sol, altitude
# =====================================================================================================
def s_vent_chaud(d=10.0, xf=0.8):
    """Vent chaud et sec de la caatinga, rafales douces, un peu de poussière. Boucle."""
    D = d + xf
    v = P.vent(D, 1700, souffle_fc=480, sifflets=((420, 560, 0.2),), sable=0.35, rafales=0.35)
    return boucler(v / (np.abs(v).max() + 1e-9), xf)


def grillons(D, graine):
    """Grillons : trains de petits « tri-tri » aigus (4 kHz) par grappes irrégulières."""
    r = rng(graine)
    n = int(round(D * SR))
    out = np.zeros(n)
    for _ in range(int(D * 1.6)):
        t0 = r.uniform(0, D - 0.5)
        f = r.uniform(3800, 4900)
        k = int(r.integers(3, 7))
        for j in range(k):
            tc = t0 + j * 0.065
            m = int(0.04 * SR)
            tm = np.arange(m) / SR
            poser(out, np.sin(2 * np.pi * f * tm) * np.sin(np.pi * tm / 0.04) ** 2, tc, r.uniform(0.3, 0.7))
    return nrm(bp(out, 3000, 6500)) * (0.5 + 0.5 * lent(D, 0.5, graine + 1))


def oiseau_note(r, d=0.25, f0=2600.0):
    t = tt(d)
    u = t / d
    f = f0 * (1 + 0.35 * np.sin(np.pi * u) + 0.12 * np.sin(2 * np.pi * 22 * t) * u)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return nrm((np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.sin(np.pi * u) ** 0.8)


def s_caatinga_insectes(d=10.0, xf=0.8):
    D = d + xf
    c = st(cigales(D, 1711), cigales(D, 1712))
    g = st(grillons(D, 1713), grillons(D, 1714))
    return boucler(0.55 * c / (np.abs(c).max() + 1e-9) + 0.7 * g / (np.abs(g).max() + 1e-9), xf)


def s_oiseaux_caatinga(d=10.0, xf=0.8):
    """Quelques oiseaux de forêt sèche, rares et lointains (trois motifs), un souffle d'air. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(1720)
    L, R = np.zeros(n), np.zeros(n)
    for _ in range(5):
        t0 = r.uniform(0.2, D - 1.6)
        f0 = r.uniform(2200, 3600)
        pan = r.uniform(-0.8, 0.8)
        for j in range(int(r.integers(2, 5))):
            P.poser_st(L, R, oiseau_note(r, r.uniform(0.15, 0.3), f0 * (1 + 0.08 * j)), t0 + j * r.uniform(0.2, 0.32), r.uniform(0.3, 0.7), pan)
    y = reverb(st(L, R), irs()["loin"], 0.4)[:n]
    air = st(bruit(r, n, 300, 1500) * 0.05, bruit(r, n, 300, 1500) * 0.05)
    return boucler(y / (np.abs(y).max() + 1e-9) + air, xf)


def s_sous_sol_air(d=8.0, xf=0.7):
    """Air du sous-sol : souffle sourd et frais dans les galeries, petits tic de terre, gouttes très rares. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(1730)
    base = st(*[nrm(bruit_forme(D, lambda tm, f: 1 / (1 + (f / 170) ** 3) * (f > 30), 1731 + c)) for c in range(2)])
    base = base * (0.7 + 0.3 * lent(D, 0.3, 1735))[:, None]
    L, R = np.zeros(n), np.zeros(n)
    for _ in range(int(D * 1.2)):
        P.poser_st(L, R, lp(bruit(r, len(tt(0.03)), 500, 2800), 2600) * env_exp(tt(0.03), 0.0005, 0.008), r.uniform(0, D - 0.1), r.uniform(0.02, 0.07), r.uniform(-0.7, 0.7))
    for _ in range(2):
        P.poser_st(L, R, P.goutte(r, r.uniform(700, 1100), 0.03, 1.5, 0.12), r.uniform(0.5, D - 0.5), 0.12, r.uniform(-0.5, 0.5))
    y = base / (np.abs(base).max() + 1e-9) + 0.5 * st(L, R)
    return boucler(reverb(y, irs()["salle"], 0.25)[:n], xf)


def s_souffle_altitude(d=8.0, xf=0.7):
    """Souffle d'altitude : air mince et clair qui file, léger sifflement, grave vide. Boucle."""
    D = d + xf
    L = bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1400) / 1.2) ** 2), 1741)
    R = bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1400) / 1.2) ** 2), 1742)
    amp = (0.65 + 0.35 * lent(D, 0.35, 1743))
    sif = P.balayage_reso(rng(1744).standard_normal(int(round(D * SR))), 1900 + 500 * lent(D, 0.2, 1745), 30)
    y = st(nrm(L) * amp + 0.18 * nrm(sif), nrm(R) * amp + 0.18 * nrm(sif[::-1]))
    return boucler(y, xf)


# =====================================================================================================
# 3. Bruitages : végétation, termites, terre
# =====================================================================================================
def s_branches_seches(graine, d=1.0):
    """Branches sèches et épineuses qu'on écarte : frottement raide, claquements de brindilles, une qui casse."""
    r = rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    frott = nrm(bp(r.standard_normal(n), 1200, 5500) * grain(r, n, 0.78, 300)) * (np.sin(np.pi * t / d) ** 1.2)
    x += 0.5 * frott
    cr = craquer(r, d, 22, 1500, 5200, (6, 14), 1.0)
    cr = np.pad(cr, (0, max(0, n - len(cr))))[:n]
    x += 0.8 * nrm(cr)
    poser(x, nrm(reso(clic_net(r, 1800, 9), 900, 12)) * 1.0, 0.55 * d, 0.9)
    return fondu(nrm(x), 0.01, 0.12)


def s_mandibules(graine, d=0.8):
    """Mandibules qui grattent la terre : petits grattements secs et rapides, par rafales."""
    r = rng(graine)
    n = int(round(d * SR))
    x = np.zeros(n)
    t0 = 0.02
    while t0 < d - 0.1:
        m = int(r.uniform(0.012, 0.03) * SR)
        sn = bp(r.standard_normal(m), r.uniform(2200, 4200), r.uniform(5200, 8500)) * np.hanning(m)
        poser(x, sn, t0, r.uniform(0.4, 1.0))
        t0 += r.uniform(0.035, 0.07) if r.random() > 0.15 else r.uniform(0.12, 0.2)
    x += 0.25 * lp(bruit(r, n, 400, 1800), 1500) * env_exp(tt(d), 0.01, d * 0.6)
    return fondu(nrm(x), 0.004, 0.06)


def s_mandibules_boucle(d=4.0, xf=0.4):
    D = d + xf
    y = np.zeros(int(round(D * SR)))
    r = rng(1752)
    for k in range(int(D * 2.2)):
        s = s_mandibules(1760 + k, r.uniform(0.35, 0.7))
        poser(y, s, r.uniform(0, D - 0.7), r.uniform(0.3, 0.8))
    return mono_st(boucler(nrm(y), xf))


def s_petits_pas(d=4.0, xf=0.4, densite=9.0, graine=1770, gr=0.0):
    """Pas minuscules : ticks secs très rapides en cadence irrégulière, léger froissement de terre. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(graine)
    L, R = np.zeros(n), np.zeros(n)
    for _ in range(int(D * densite)):
        m = int(r.uniform(0.004, 0.009) * SR)
        tic = nrm(bp(r.standard_normal(m), r.uniform(2500, 5500), r.uniform(6500, 9000))) * np.hanning(m) * r.uniform(0.3, 1.0)
        P.poser_st(L, R, tic, r.uniform(0, D - 0.02), 1.0, r.uniform(-0.8, 0.8))
    y = st(L, R)
    if gr:
        y = y + gr * st(bruit(r, n, 600, 2500) * lent(D, 3, graine + 1), bruit(r, n, 600, 2500) * lent(D, 3, graine + 2))
    return boucler(y / (np.abs(y).max() + 1e-9), xf)


def s_grains_roulent(d=1.4):
    """Une poignée de grains de terre qui roulent et dégringolent : clics fins de moins en moins denses."""
    r = rng(1780)
    n = int(round(d * SR))
    x = np.zeros(n)
    for _ in range(150):
        u = r.random() ** 1.8 * d * 0.92
        m = int(r.uniform(0.002, 0.006) * SR)
        poser(x, bp(r.standard_normal(m), r.uniform(1800, 5000), 9000) * np.hanning(m), u, r.uniform(0.2, 0.9) * (1 - 0.6 * u / d))
    x += 0.3 * lp(bruit(r, n, 300, 2500), 2000) * env_exp(tt(d), 0.01, d * 0.35)
    return fondu(nrm(x), 0.003, 0.15)


def s_boulette_pose(graine, taille=1.0, d=0.45):
    """Une boulette de terre se pose : « pof » sourd et mat à 0,0 s, trois grains qui rebondissent."""
    r = rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    f0 = 150 / taille ** 0.4
    corps = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.8 * np.exp(-t / 0.02))) / SR) * env_exp(t, 0.001, 0.05 * taille ** 0.4)
    mat = lp(bruit(r, n, 300, 2500), 1800) * env_exp(t, 0.0008, 0.025)
    x = 0.8 * nrm(corps) + 0.7 * nrm(mat)
    for j in range(3):
        m = int(0.004 * SR)
        poser(x, bp(r.standard_normal(m), 2000, 6500) * np.hanning(m), 0.04 + 0.045 * j + r.uniform(0, 0.015), 0.22 / (j + 1))
    return fondu(nrm(x), 0.0003, 0.1)


def s_feuille_trainee(d=1.7):
    """Feuille morte et sèche traînée dans une galerie : froissement croustillant, qui va et vient, plis qui craquent."""
    r = rng(1790)
    n = int(round(d * SR))
    t = tt(d)
    env = (np.clip(t / 0.08, 0, 1) * np.clip((d - t) / 0.3, 0, 1)) * (0.55 + 0.45 * lent(d, 5, 1791))
    x = nrm(bp(r.standard_normal(n), 2400, 8500) * grain(r, n, 0.72, 520)) * env
    x += 0.2 * nrm(lp(r.standard_normal(n), 400)) * env
    for u in (0.4, 0.95, 1.3):
        poser(x, clic_net(r, r.uniform(3000, 5000), 8), u * d / 1.7, 0.5)
    return fondu(nrm(x), 0.01, 0.2)


def s_terre_eboule(d=2.4):
    """Éboulement de terre : tassement grave (0,0-0,3 s) puis motte qui glisse et grains qui dégringolent."""
    r = rng(1800)
    n = int(round(d * SR))
    t = tt(d)
    x = 0.9 * lp(bruit(r, n, 40, 400), 300) * env_exp(t, 0.02, 0.5)
    x += 0.7 * lp(bruit(r, n, 200, 3000), 2500) * env_exp(t, 0.03, 0.45) * (0.6 + 0.4 * lent(d, 6, 1801))
    for _ in range(110):
        u = r.random() ** 1.6 * d * 0.9
        m = int(r.uniform(0.002, 0.006) * SR)
        poser(x, bp(r.standard_normal(m), 1500, 5000) * np.hanning(m), u, r.uniform(0.1, 0.5))
    poser(x, choc(r, 1.4, 1.0, 0.5), 0.0, 0.6)
    return fondu(reverb(mono_st(nrm(x)), irs()["studio"], 0.15)[:n], 0.0004, 0.4)


def s_plongee_sol(d=2.2):
    """La caméra plonge dans le sol : souffle qui descend (0,0-1,2 s), choc de terre étouffé à 1,2 s, puis l'air sourd du sous-sol."""
    I = irs()
    D = d
    n = int(round(D * SR))
    r = rng(1810)

    def g(tm, f):
        p = np.clip(tm / 1.2, 0, 1)
        fc = 2400 * (140 / 2400) ** (p ** 0.9)
        a = np.where(tm < 1.2, np.sin(0.5 * np.pi * p) ** 1.3, np.exp(-(tm - 1.2) / 0.5))
        return a * np.exp(-0.5 * (np.log2(f / fc) / 1.0) ** 2) * (f > 30)
    y = st(bruit_forme(D, g, 1811), bruit_forme(D, g, 1812))
    y = y / (np.abs(y).max() + 1e-9)
    thump = mono_st(nrm(lp(choc(r, 1.8, 1.0, 0.7), 450)))
    poser(y, thump, 1.15, 0.9)
    poser(y, mono_st(nrm(lp(bruit(r, int(0.9 * SR), 60, 300), 250)) * env_exp(tt(0.9), 0.05, 0.4)), 1.2, 0.35)
    return fondu(reverb(y, I["studio"], 0.2)[:n], 0.004, 0.25)


# =====================================================================================================
# 4. Habillage : dézoom, pyramides, trait qui barre
# =====================================================================================================
def s_whoosh_dezoom(d=3.4):
    """Dézoom jusqu'à l'orbite : souffle qui monte et s'élargit pendant 3,0 s (sommet à 3,0 s), s'évapore en air fin (3,4 s)."""
    D = d
    top = 3.0

    def g(tm, f, dep=0.0):
        p = np.clip(tm / top, 0, 1)
        fc = 160 * (3800 / 160) ** (p ** 1.3)
        a = np.where(tm < top, p ** 1.6, np.exp(-(tm - top) / 0.12))
        a = a * (0.85 + 0.15 * np.sin(2 * np.pi * 0.7 * tm + dep))
        return a * np.exp(-0.5 * (np.log2(f / fc) / (0.9 + 0.7 * p)) ** 2) * (f > 35)
    L = bruit_forme(D, lambda tm, f: g(tm, f, 0.0), 1821)
    R = bruit_forme(D, lambda tm, f: g(tm, f, 1.7), 1822)
    return fondu(st(L, R), 0.05, 0.1)


def s_pyramide_pose(graine, taille=1.0):
    """Une pyramide se pose : bloc de pierre énorme, coup grave et sec à 0,0 s, grondement qui s'éteint (0,9 s)."""
    r = rng(graine)
    y = choc(r, 2.2 * taille, 0.35, 0.9)
    y = y + 0.3 * lp(bruit(r, len(y), 40, 250), 200) * env_exp(tt(len(y) / SR), 0.003, 0.25)
    return fondu(mono_st(nrm(y)), 0.0003, 0.2)


def s_pyramides_rafale(d=3.4):
    """Les pyramides se posent en rangées : coups de pierre de plus en plus serrés (écart 0,42 s -> 0,1 s) qui finissent en grondement."""
    r = rng(1840)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    t0, ecart = 0.0, 0.42
    k = 0
    while t0 < d - 0.7:
        s = choc(r, r.uniform(0.9, 1.7), 0.5, 0.5)
        P.poser_st(L, R, s, t0, 0.9 - 0.3 * min(k, 8) / 8 * r.uniform(0.7, 1.0), r.uniform(-0.7, 0.7))
        t0 += ecart
        ecart = max(0.095, ecart * 0.8)
        k += 1
    y = st(L, R) + 0.35 * mono_st(lp(bruit(r, n, 50, 300), 200) * np.clip(tt(d) / d, 0, 1) ** 1.5)
    return fondu(reverb(nrm(y), irs()["air"], 0.2)[:n], 0.0004, 0.4)


def s_trait_barre(graine, d=0.5):
    """Un trait de feutre barre l'étiquette : balayage rapide (0,02-0,28 s) et petit tap de fin à 0,3 s."""
    r = rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    env = np.where((t > 0.02) & (t < 0.28), np.sin(np.pi * np.clip((t - 0.02) / 0.26, 0, 1)) ** 0.7, 0)
    fc = 1600 + 2600 * np.clip((t - 0.02) / 0.26, 0, 1)
    y = P.balayage_reso(r.standard_normal(n), fc, 6) * env
    y = nrm(y) + 0.4 * nrm(bp(r.standard_normal(n), 2500, 7000) * grain(r, n, 0.6, 700)) * env
    tap = nrm(modes_amortis(r, tt(0.1), [(700, 1.0, 0.015), (1500, 0.5, 0.008)], flou=0.5))
    poser(y, tap, 0.3, 0.7)
    return fondu(mono_st(nrm(y)), 0.002, 0.08)


# =====================================================================================================
# 5. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> (module source, plans conseillés)
    "tampon_claque": (P, "S10 tampon « ≈ 4 000 ANS » ; S11 tampon « 2018 » (caler 0,0 s sur la pose)"),
    "whoosh_coupe_a": (PS, "Coupes entre plans (arrivée à 0,34 s) : S01->S02, S03->S04, S06->S07, S09->S10, S11->S12"),
    "whoosh_coupe_b": (PS, "Coupes entre plans (arrivée à 0,42 s) : S02->S03, S04->S05, S07->S08, S10->S11, S12->S13"),
    "whoosh_recul": (PS, "S02 globe qui part vers le Brésil ; S08 panoramique sur les rangées ; sommet à 1,3 s"),
    "tic_compteur_a": (PS, "S02 compteur « 200 000 000 » ; S08 « 4 000 PYRAMIDES » (alterner avec b)"),
    "tic_compteur_b": (PS, "S02, S08 (alterner avec a)"),
    "tics_roulement_court": (PS, "S02 et S08 : roulement court avant l'arrivée du chiffre (caler la FIN sur le chiffre)"),
    "pop_etiquette_a": (C, "S03 étiquettes « 2,5 M » et « 9 M » ; S04 « NID »"),
    "pop_etiquette_b": (C, "S04 « REINE » ; S10 couches datées"),
    "mondo_apparait": (PS, "S02, S05, S08, S13 : Mondo surgit à l'écran (pop à 0,26 s)"),
}


def cat_reprise(M, nom):
    mod, plans = REPRIS[nom]
    for cand in (mod, PS, C, H, P):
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
        # --- ambiances ---
        "vent_chaud": (s_vent_chaud, "Vent chaud et sec de la caatinga, rafales douces, un peu de poussière. Boucle de 10 s.", "S01 (dès l'image 0, bas), S02, S03, S11, S13 en fond", "ambiance", B_),
        "caatinga_insectes": (s_caatinga_insectes, "Cigales et grillons de la forêt sèche en plein soleil. Boucle de 10 s.", "S01 à S03 (fond), S11 ; S13 très bas", "ambiance", B_),
        "oiseaux_caatinga": (s_oiseaux_caatinga, "Quelques oiseaux de forêt sèche, rares et lointains, un souffle d'air. Boucle de 10 s.", "S02 plongée dans la caatinga ; S03 ; S11 (en fond)", "ambiance", B_),
        "sous_sol_air": (s_sous_sol_air, "Air sourd et frais des galeries : grave étouffé, petits tic de terre, gouttes très rares. Boucle de 8 s.", "S05 après la plongée ; S06, S07 ; S12 (bas)", "ambiance", B_),
        "souffle_altitude": (s_souffle_altitude, "Air mince et clair d'altitude, sifflement léger, aucun grave. Boucle de 8 s.", "S09 dès que l'orbite approche (monter pendant le dézoom)", "ambiance", B_),
        "mandibules_boucle": (s_mandibules_boucle, "Colonie qui gratte et creuse en fond : grattements secs irréguliers. Boucle de 4 s.", "S06 (galeries), S07 (bas)", "ambiance", B_),
        "petits_pas": (lambda: s_petits_pas(4.0, 0.4, 9.0, 1770), "Pas minuscules d'un ou deux termites : ticks secs rapides, irréguliers. Boucle de 4 s.", "S01 termite macro, S12 boulette qui arrive, S13", "ambiance", B_),
        "petits_pas_file": (lambda: s_petits_pas(4.0, 0.4, 24.0, 1775, 0.4), "File d'ouvriers : beaucoup de petits pas, froissement de terre. Boucle de 4 s.", "S07 la file dans la galerie montante", "ambiance", B_),
        # --- bruitages ---
        "branches_seches_a": (lambda: s_branches_seches(1740, 1.0), "Branches sèches et épineuses qu'on écarte : frottement raide, brindilles qui claquent, une casse à 0,55 s (1,0 s). Prise a.", "S02 Mondo se faufile entre les épines (caler 0,55 s sur la piqûre)", "bruitage", {"repere_s": {"casse": 0.55}}),
        "branches_seches_b": (lambda: s_branches_seches(1741, 1.3), "Branches sèches, prise b (plus longue, casse à 0,7 s).", "S02, S11 arbustes qui disparaissent (alterner)", "bruitage", {"repere_s": {"casse": 0.7}}),
        "mandibules_a": (lambda: s_mandibules(1751, 0.8), "Mandibules qui grattent la terre : grattements secs et rapides (0,8 s). Prise a.", "S01 le termite creuse ; S06 ; S07 (alterner a / b)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "mandibules_b": (lambda: s_mandibules(1753, 0.55), "Mandibules, prise b (plus courte).", "S01, S06, S07 (alterner)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "grains_roulent": (s_grains_roulent, "Poignée de grains de terre qui roulent et dégringolent (1,4 s), de moins en moins denses.", "S01 le grain qui roule du sommet ; S07 ; S08 la terre qui s'envole", "bruitage", {"repere_s": {"debut": 0.0}}),
        "boulette_pose_a": (lambda: s_boulette_pose(1791, 1.0), "Boulette de terre qui se pose : « pof » mat à 0,0 s et trois grains qui rebondissent (0,45 s). Prise a.", "S01 « termites » (caler 0,0 s sur la pose) ; S07 chaque dépôt (alterner a / b / c) ; S12", "bruitage", {"repere_s": {"impact": 0.0}}),
        "boulette_pose_b": (lambda: s_boulette_pose(1792, 1.15), "Boulette, prise b (plus grave).", "S07, S12 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "boulette_pose_c": (lambda: s_boulette_pose(1793, 0.8), "Boulette, prise c (plus claire et plus petite).", "S07, S12, S13 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "feuille_trainee": (s_feuille_trainee, "Feuille morte et sèche traînée dans la galerie : froissement croustillant qui va et vient, plis qui craquent (1,7 s).", "S06 le termite tire sa feuille (caler le début sur le premier geste)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "terre_eboule": (s_terre_eboule, "Éboulement de terre : tassement grave à 0,0 s puis motte qui glisse et grains qui dégringolent (2,4 s).", "S04 la butte s'ouvre en coupe ; S10 coupe aux couches ; S11 terre qui glisse", "bruitage", {"repere_s": {"debut": 0.0}}),
        "plongee_sol": (s_plongee_sol, "La caméra plonge dans le sol : souffle qui descend (0,0-1,2 s), choc de terre étouffé à 1,2 s, air sourd du sous-sol (2,2 s).", "S05 sur « dessous » (caler 1,2 s sur le passage sous la surface)", "bruitage", {"repere_s": {"debut": 0.0, "sous_la_terre": 1.2}}),
        # --- habillage ---
        "whoosh_dezoom": (s_whoosh_dezoom, "Dézoom jusqu'à l'orbite : souffle qui monte et s'élargit (0,0-3,0 s, sommet à 3,0 s) puis s'évapore en air fin (3,4 s).", "S09 sur « Le tout » (caler le sommet, 3,0 s, sur l'arrivée à l'orbite)", "habillage", {"repere_s": {"sommet": 3.0}}),
        "pyramide_pose_a": (lambda: s_pyramide_pose(1831, 1.0), "Une pyramide se pose : coup de pierre grave et sec à 0,0 s, grondement qui s'éteint (0,9 s). Prise a.", "S08 la première pyramide (caler 0,0 s sur la pose) ; alterner a / b", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pyramide_pose_b": (lambda: s_pyramide_pose(1832, 1.2), "Pyramide qui se pose, prise b (plus grave).", "S08 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pyramides_rafale": (s_pyramides_rafale, "Les pyramides se posent en rangées : coups de pierre de plus en plus serrés (0,42 s -> 0,1 s) qui finissent en grondement (3,4 s).", "S08 sur « 4 000 pyramides » (rangées qui se multiplient jusqu'à l'horizon)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "trait_barre_a": (lambda: s_trait_barre(1851), "Trait de feutre qui barre une étiquette : balayage rapide (0,02-0,28 s) et tap de fin à 0,3 s (0,5 s). Prise a.", "S04 étiquette « NID » barrée (caler 0,3 s sur la fin du trait)", "habillage", {"repere_s": {"balayage": 0.02, "tap": 0.3}}),
        "trait_barre_b": (lambda: s_trait_barre(1852), "Trait qui barre, prise b.", "S04 étiquette « REINE » barrée (alterner)", "habillage", {"repere_s": {"balayage": 0.02, "tap": 0.3}}),
    }
    for nom in REPRIS:
        cat[nom] = cat_reprise(M, nom)
    return cat


GROUPES = [("boulette_pose_a", "boulette_pose_b", "boulette_pose_c"), ("pyramide_pose_a", "pyramide_pose_b"),
           ("mandibules_a", "mandibules_b"), ("branches_seches_a", "branches_seches_b"), ("trait_barre_a", "trait_barre_b"),
           ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b")]


# =====================================================================================================
# 6. La musique : marimba et percussions boisées de chantier, ludique ; émerveillement S08-S09 ; intime S12
# =====================================================================================================
ACC = {   # nom -> (basse MIDI, nappe, arpège de marimba)
    "C": (36, [55, 60, 64, 67], [60, 64, 67, 72]),
    "Am": (33, [57, 60, 64, 69], [57, 60, 64, 69]),
    "F": (41, [53, 57, 60, 65], [60, 65, 69, 72]),
    "G": (43, [55, 59, 62, 67], [62, 67, 71, 74]),
    "Cmaj9": (36, [55, 59, 64, 67, 74], [64, 67, 71, 74]),
    "Fmaj7": (41, [53, 57, 60, 64], [60, 64, 69, 72]),
}


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue).

    A (S01-S04) : chantier ludique, 104 bpm, ostinato de marimba et woodblocks (do / la mineur), accent sur « termites ».
    B (S05-S07) : plongée (le groove s'allège), puis ostinato d'ouvriers qui s'épaissit à chaque grain de terre.
    C (S08-S09) : montée d'émerveillement : nappe qui s'ouvre, arpèges de glockenspiel, grand accord sur « pyramides » et sur l'orbite.
    D (S10-S11) : retombée ludique, curiosité ; S12 : retour intime, marimba doux, nappe tiède ;
        S13 : note chaude finale (do majeur 9), tenue jusqu'à la fin de marque, éteinte par un fondu de 0,7 s.
    """
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = rng(12012)
    sections = {}
    info = {"temps_forts": [], "sections": [], "trous": []}
    T_FIN = M.d["fin"]["from"] / FPS
    s = {k: M.plan(k) for k in ("S%02d" % i for i in range(1, 14))}

    def mt(ligne, frag, occ=0, fin=False, defaut=None):
        try:
            return M.mot(ligne, frag, occ, fin)
        except KeyError:
            if defaut is not None:
                return defaut
            return M.voix[ligne]["from"] / FPS + 0.5

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, sg=0.004):
        return t0 + float(np.clip(r.normal(0, sg), -2.5 * sg, 2.5 * sg))

    def hv(v, sg=0.06):
        return float(np.clip(v * (1 + r.normal(0, sg)), 0.05, 1.1))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def mari(S, m, t0, vel, g=0.2, pan=-0.1, envoi=0.25):
        S["melodie"].poser(i_marimba(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def glock(S, m, t0, vel, g=0.1, pan=0.4):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def basse(S, m, t0, vel, dur, g=0.35):
        S["basse"].poser(fondu(i_basse(n2f(m), hv(vel), dur, r)[: int(round((dur + 0.1) * SR))], 0.0003, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def pad(S, notes, ta, tb, g, fc=1400, att=0.9, rel=0.9):
        Lp, Rp = i_nappe(list(notes), max(0.2, tb - ta) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.5)

    def wood(S, t0, vel, g=0.07, aigu=False):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, -0.2, 0.2)

    def tronc(S, t0, vel, g=0.07, f0=200.0):
        S["percussions"].poser(p_tronc(hv(vel), r, f0), hu(t0), g, 0.1, 0.15)

    def shake(S, t0, vel, g=0.045):
        S["percussions"].poser(p_shaker(hv(vel), r), hu(t0), g, 0.3, 0.15)

    def grille(t0, t1, bpm):
        """Nombre de croches multiple de 8, de même durée : la dernière tombe juste sur la fin de la section."""
        nb = max(8, int(round((t1 - t0) / (30.0 / bpm) / 8)) * 8)
        return nb, (t1 - t0) / nb

    def groove(S, t0, t1, bpm, prog, dens=1.0, vel=0.5, g_m=0.16):
        """Groove de chantier sur une grille de croches : un accord par mesure de 8 croches, marimba en motif décalé."""
        nb, b = grille(t0, t1, bpm)
        motif = (0, 2, 1, 3, 2, 1, 3, 2)
        for k in range(nb):
            tk = t0 + k * b
            bm, nap, arp = ACC[prog[(k // 8) % len(prog)]]
            if k % 8 == 0:
                pad(S, nap, tk, tk + 8 * b, 0.2 * dens, 1100, 0.5, 0.6)
                basse(S, bm, tk, 0.55, 3.2 * b, 0.32)
            if k % 8 == 4:
                basse(S, bm + 7, tk, 0.4, 1.4 * b, 0.22)
            if k % 2 == 0 or r.random() < 0.45 * dens:
                mari(S, arp[motif[k % 8]] + (12 if k % 16 >= 12 else 0), tk, vel * (1.0 if k % 2 == 0 else 0.7), g_m)
            if k % 4 == 0:
                tronc(S, tk, 0.55 if k % 8 == 0 else 0.4, 0.06)
            if k % 4 == 2:
                wood(S, tk, 0.5, 0.06, aigu=(k % 8 == 6))
            shake(S, tk + 0.5 * b, 0.35)
        return b

    # =============== A : S01-S04, le chantier ludique ===============
    SA = section("A")
    a0, a1 = 0.0, s["S05"][0]
    b_a = groove(SA, a0 + 0.3, a1, 104, ["C", "Am", "F", "G"], dens=0.9, vel=0.5)
    t_ter = mt("L01", "termites")
    for j, m in enumerate((72, 76, 79, 84)):
        mari(SA, m, t_ter + 0.12 * j, 0.62, 0.16)
    fort("termites", t_ter, "S01 « termites » : petit arpège de marimba qui monte (do mi sol do)")
    t_200 = mt("L02", "200", 0, False, s["S02"][0] + 3.0)
    glock(SA, 91, t_200, 0.5, 0.1)
    glock(SA, 96, t_200 + 0.12, 0.45, 0.08)
    fort("200 millions", t_200, "S02 « 200 millions » : deux notes de glockenspiel")
    t_ch = mt("L03", "Chacune")
    wood(SA, t_ch, 0.7, 0.09, True)
    wood(SA, t_ch + b_a, 0.6, 0.08, False)
    fort("Chacune", t_ch, "S03 : deux woodblocks, la mesure")
    t_nid = mt("L04", "aucune")
    SA["percussions"].poser(p_grosse(0.5, r, 62.0), t_nid, 0.08, 0.0, 0.1)
    fort("aucune", t_nid, "S04 « aucune » : un coup sourd, le groove respire")

    # =============== B : S05-S07, la plongée, les ouvriers ===============
    SB = section("B")
    b0, b1 = s["S05"][0], s["S08"][0]
    t_dess = mt("L05", "dessous", 0, False, b0 + 1.5)
    pad(SB, [50, 57, 62, 65], b0, b0 + 3.0, 0.2, 800, 0.8, 1.0)
    for j, m in enumerate((69, 64, 60, 55, 52)):
        mari(SB, m, t_dess + 0.2 * j - 0.1, 0.5 - 0.04 * j, 0.14)
    fort("dessous", t_dess, "S05 « dessous » : marimba qui descend en gouttes (plongée)")
    c0_ = s["S06"][0]
    nb, bb = grille(c0_, b1, 112)
    for k in range(nb):
        tk = c0_ + k * bb
        bm, nap, arp = ACC[("Am", "F", "Am", "G")[(k // 8) % 4]]
        if k % 8 == 0:
            pad(SB, nap, tk, tk + 8 * bb, 0.16, 900, 0.5, 0.6)
            basse(SB, bm, tk, 0.5, 3.0 * bb, 0.3)
        ramp = float(np.clip((tk - c0_) / max(1.0, b1 - c0_), 0, 1))
        if k % 2 == 0 or ramp > 0.5:
            mari(SB, arp[(0, 1, 2, 1, 3, 2, 1, 2)[k % 8]], tk, 0.4 + 0.3 * ramp, 0.15 + 0.03 * ramp)
        if k % 2 == 1 and ramp > 0.3:
            mari(SB, arp[2] - 12, tk, 0.3 + 0.25 * ramp, 0.1)
        if k % 4 == 0:
            tronc(SB, tk, 0.4 + 0.2 * ramp, 0.05)
        if k % 2 == 1:
            wood(SB, tk, 0.3 + 0.2 * ramp, 0.045, aigu=True)
    t_tun = mt("L06", "tunnels")
    mari(SB, 69, t_tun, 0.55, 0.16)
    mari(SB, 76, t_tun + 0.15, 0.5, 0.14)
    fort("tunnels", t_tun, "S06 « tunnels » : deux notes de marimba en question")
    t_gr = mt("L07", "Grain", 0, False, s["S07"][0] + 3.5)
    t_gr2 = mt("L07", "grain", 2, False, t_gr + 0.8)
    for j in range(4):
        mari(SB, 72 + (0, 4, 7, 12)[j], t_gr2 + 0.1 * j, 0.55 + 0.08 * j, 0.16)
    fort("grain par grain", t_gr2, "S07 « Grain par grain » : arpège qui s'empile, la butte grandit")

    # =============== C : S08-S09, l'émerveillement ===============
    SC = section("C")
    c0, c1 = s["S08"][0], s["S10"][0]
    t_pyr = mt("L08", "pyramides")
    t_add = mt("L08", "Additionnez")
    pad(SC, ACC["F"][1], c0, t_pyr, 0.2, 900, 0.9, 0.4)
    SC["percussions"].poser(P.p_montee(max(0.5, t_pyr - t_add), 12020), t_add, 0.06, 0.0, 0.2)
    for j, m in enumerate((72, 76, 79, 84, 88)):
        glock(SC, m, t_add + 0.9 + 0.22 * j, 0.45 + 0.05 * j, 0.09)
    pad(SC, [55, 60, 64, 67, 71, 74], t_pyr, s["S09"][0] + 2.0, 0.26, 2200, 0.15, 1.2)
    basse(SC, 36, t_pyr, 0.7, 2.6, 0.32)
    SC["percussions"].poser(p_grosse(0.7, r, 50.0), t_pyr, 0.1, 0.0, 0.12)
    for j, m in enumerate((84, 88, 91, 96)):
        glock(SC, m, t_pyr + 0.1 * j, 0.6, 0.11)
    fort("pyramides", t_pyr, "S08 « pyramides » : grand accord de do majeur 9, glockenspiel en cascade, grosse caisse")
    nb, bb = grille(s["S09"][0], c1, 96)
    for k in range(nb):
        tk = s["S09"][0] + k * bb
        bm, nap, arp = ACC[("Fmaj7", "Cmaj9", "Am", "G")[(k // 8) % 4]]
        if k % 8 == 0:
            pad(SC, nap, tk, tk + 8 * bb, 0.2, 2500, 0.8, 1.0)
            basse(SC, bm, tk, 0.45, 3.5 * bb, 0.26)
        if k % 2 == 0:
            glock(SC, arp[(k // 2) % 4] + 12, tk, 0.4, 0.08)
        if k % 4 == 0:
            mari(SC, arp[(k // 4) % 4], tk, 0.4, 0.12)
    t_esp = mt("L09", "espace", 0, False, c1 - 1.5)
    pad(SC, ACC["Cmaj9"][1], t_esp, c1 + 0.2, 0.22, 2800, 0.1, 1.0)
    for j, m in enumerate((88, 91, 95, 100)):
        glock(SC, m, t_esp + 0.13 * j, 0.55, 0.1)
    fort("espace", t_esp, "S09 « espace » : sommet de l'émerveillement, glockenspiel haut sur do majeur 9")

    # =============== D : S10-S13 ===============
    SD = section("D")
    d0, d1 = s["S10"][0], s["S12"][0]
    nb, bb = grille(d0, d1, 100)
    for k in range(nb):
        tk = d0 + k * bb
        bm, nap, arp = ACC[("C", "F", "Am", "G")[(k // 8) % 4]]
        if k % 8 == 0:
            pad(SD, nap, tk, tk + 8 * bb, 0.17, 1000, 0.6, 0.7)
            basse(SD, bm, tk, 0.5, 3.0 * bb, 0.28)
        if k % 2 == 0:
            mari(SD, arp[(0, 2, 1, 3)[(k // 2) % 4]], tk, 0.42, 0.14)
        if k % 4 == 0:
            wood(SD, tk, 0.4, 0.05)
    t_4000 = mt("L10", "4", 0, False, s["S10"][0] + 2.5)
    mari(SD, 55, t_4000, 0.7, 0.2)
    mari(SD, 67, t_4000, 0.55, 0.14)
    fort("4 000 ans", t_4000, "S10 « 4 000 ans » : un sol grave de marimba, le temps long")
    t_2018 = mt("L11", "2018", 0, False, s["S11"][0] + 3.5)
    glock(SD, 88, t_2018, 0.5, 0.1)
    glock(SD, 93, t_2018 + 0.15, 0.45, 0.09)
    fort("2018", t_2018, "S11 « 2018 » : deux notes claires, la découverte")
    # S12 intime : marimba seul, doux, lent ; nappe tiède
    e0, e1 = s["S12"][0], s["S13"][0]
    pad(SD, [53, 57, 60, 64], e0, e1 + 0.3, 0.24, 700, 1.2, 1.0)
    basse(SD, 41, e0 + 0.2, 0.4, e1 - e0 - 0.3, 0.2)
    t_cr = mt("L12", "creusent", 0, False, e0 + 2.5)
    pas_e = (e1 - e0) / 8.0
    for j, m in enumerate((72, 69, 65, 69, 72, 69, 64, 60)):
        mari(SD, m, e0 + 0.3 + j * pas_e * 0.95, 0.36 - 0.01 * j, 0.14, envoi=0.4)
    mari(SD, 60, t_cr, 0.4, 0.14, envoi=0.45)
    fort("S12", e0, "S12 : retour intime, marimba doux sur fa majeur 7, la nappe tiède")
    # S13 : note chaude finale
    q0 = s["S13"][0]
    t_gra = mt("L13", "gravats", 0, False, T_FIN - 1.2)
    pad(SD, ACC["C"][1], q0, T_FIN + 0.3, 0.18, 800, 1.0, 0.8)
    pad(SD, ACC["Cmaj9"][1], t_gra - 0.2, T_FIN + 0.6, 0.26, 1200, 0.5, 1.4)
    basse(SD, 36, t_gra - 0.1, 0.6, T_FIN - t_gra + 0.4, 0.3)
    mari(SD, 72, t_gra, 0.55, 0.2, envoi=0.5)
    mari(SD, 79, t_gra + 0.4, 0.45, 0.16, envoi=0.5)
    mari(SD, 76, t_gra + 0.8, 0.4, 0.14, envoi=0.5)
    fort("gravats", t_gra, "S13 « gravats » : note chaude finale, do majeur 9 qui se pose et reste")

    # =============== Rendu ===============
    t = np.arange(n) / SR
    fin = np.clip((T_FIN - t) / 0.7, 0, 1) ** 1.5
    ir_sec = {"A": I["salle"], "B": I["studio"], "C": I["salle"], "D": I["salle"]}
    EQ = {k_: {"percussions": 26.0, "basse": 4.0, "melodie": 10.0, "nappe": -8.0} for k_ in "ABCD"}
    CIBLE = {"A": -23.5, "B": -24.0, "C": -22.0, "D": -24.5}
    bornes = [("A", "S01-S04 : le chantier ludique", (a0, a1), "marimba et woodblocks (do / la mineur / fa / sol), 104 bpm, accent sur « termites »"),
              ("B", "S05-S07 : la plongée et les ouvriers", (b0, b1), "plongée de marimba, puis ostinato d'ouvriers qui s'épaissit (112 bpm)"),
              ("C", "S08-S09 : l'émerveillement", (c0, c1), "nappe qui s'ouvre, cascade de glockenspiel, do majeur 9 sur « pyramides » et sur l'orbite"),
              ("D", "S10-S13 : retombée, intime, note finale", (d0, T_FIN), "ludique doux, marimba seul sur S12, note chaude finale tenue")]
    noms_plans = {"A": "S01-S04", "B": "S05-S07", "C": "S08-S09", "D": "S10-S13"}
    rendu = {}
    for nom, Pst in sections.items():
        ir = ir_sec[nom]
        rendu[nom] = {}
        for kst in STEMS:
            p = Pst[kst]
            if not np.any(p.sec) and not np.any(p.envoi):
                rendu[nom][kst] = np.zeros((n, 2))
                continue
            wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
            rendu[nom][kst] = (p.sec + wet) * 10 ** (EQ.get(nom, {}).get(kst, 0.0) / 20)
    stems = {kst: np.zeros((n, 2)) for kst in STEMS}
    gains = {}
    for nom, titre, (a, b_), note in bornes:
        mix_s = sum(rendu[nom].values()) * fin[:, None]
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 14.0))
        gains[nom] = round(gdb, 1)
        for kst in STEMS:
            stems[kst] += rendu[nom][kst] * 10 ** (gdb / 20) * fin[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.4 * lp(stems["percussions"], 90, 2)
    for nom, titre, (a, b_), note in bornes:
        info["sections"].append({"nom": nom, "plan": noms_plans[nom], "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    info["tempos_bpm"] = {"A": 104, "B_S06_S07": 112, "S09": 96, "S10_S11": 100}
    return stems, info


# =====================================================================================================
# 7. Principal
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
    chemin_json = TER / "sons.json"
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
            "tonalite": "do majeur / la mineur (S01-S07, S10-S11), do majeur 9 (S08-S09, S13), fa majeur 7 (S12)",
            "tempos_bpm": info["tempos_bpm"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "trous_de_silence": info["trous"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "La note finale tient jusqu'à la fin de marque, où un fondu de 0,7 s l'éteint (rien à couper au mixage ; repère _coupe_musique = FIN_MARQUE.from). "
                    "Toujours en sourdine : gain_db_conseille ≈ -26 LUFS sous la voix. Si timing.ts change : python audio/termites_sons.py --seulement musique.",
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
    desc_stems = {"percussions": "woodblocks, troncs et shaker discrets, grosse caisse rare",
                  "basse": "basse ronde (do, la, fa, sol)", "melodie": "marimba et glockenspiel",
                  "nappe": "nappe chaude tenue, qui s'ouvre sur S08-S09 et se pose sur la note finale"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo (marimba et percussions boisées de chantier ludique ; montée d'émerveillement sur S08-S09 ; retour intime sur S12 ; note chaude finale), composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections et les temps forts.",
        "plans": "S01 à S13 (éteinte à la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-26.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<24}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S13", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/termites_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (boulette a-b-c, pyramide a-b, mandibules a-b, branches a-b, trait a-b, tic a-b, whoosh a-b, pop a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (tics_roulement_court) : image = image d'arrivée - round(duree_s * 30)",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_plongee', image: motDe('L05', 'dessous') - im(sons.plongee_sol.repere_s.sous_la_terre), son: 'plongee_sol' }];",
                       "regeneration": "python audio/termites_sons.py --seulement musique   (après un changement de timing.ts)"}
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
