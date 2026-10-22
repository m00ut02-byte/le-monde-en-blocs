"""Bibliothèque sonore + musique de la vidéo 11 « la chaloupe du William Brown » (série HISTOIRES VRAIES, ≈ 66,5 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et sons d'habillage sont IMPORTÉS de pyramide_sons.py, pont_sons.py, hoover_sons.py et chicago_sons.py
(rien n'y est modifié). Ce script ajoute : la houle, le vent, la pluie, la coque qui craque, le choc contre la glace, les
éclats de bois, les rames, la fuite, l'écope, le plouf et les remous, la lanterne, l'aube (mouettes, cloche lointaine), le
tribunal (murmure, marteau, papiers), les réactions de Mondo, et la musique (cordes graves et retenues, silence total sur
S10, reprise grave au tribunal, note suspendue sur la question finale), calée sur le minutage et TOUJOURS en sourdine.

Relancer (depuis la racine du projet) :
    python audio/chaloupe_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/chaloupe_sons.py --sans-musique         # bruitages seulement
    python audio/chaloupe_sons.py --seulement musique    # ne refait QUE la musique (après un changement de timing.ts)
    python audio/chaloupe_sons.py --seulement plouf_a,choc_glace --sans-musique
    python audio/chaloupe_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties : public/blocs/chaloupe/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS, le niveau se règle
au mixage avec gain_db_conseille), src/blocs/chaloupe/sons.json (+ clés "_musique", "_info"), contrôles dans
out/blocs/chaloupe/son_controle/.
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
    i_marimba, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_grosse, p_cymbale,
    p_doum, p_tronc, poser, reso, reverb, st, tt, bruit_forme, corde,
)
from hoover_sons import rng, bruit, enrouler, pan_poser, choc, gloup, tink, clic_net, vague_air  # noqa: E402

CHA = PROJET / "src" / "blocs" / "chaloupe"
DOSSIER_SON = PROJET / "public" / "blocs" / "chaloupe" / "son"
REL_SON = "blocs/chaloupe/son"
CONTROLE = PROJET / "out" / "blocs" / "chaloupe" / "son_controle"
TMP = PROJET / "out" / "blocs" / "chaloupe" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON   # (hoover_sons l'a pointé chez lui à l'import)


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON)
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/chaloupe/timing';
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
# 2. Briques de synthèse propres à la vidéo
# =====================================================================================================
def stereo_bruit(D, gain, graine):
    return st(*[nrm(bruit_forme(D, gain, graine + c)) for c in range(2)])


def bois_craque(r, d, fa, fb, rugosite=(10, 30), lourd=0.5):
    """Plainte d'un bois sous contrainte : collé-glissé lent (corde) + résonance de caisse grave."""
    c = corde(r, d, fa, fb, rugosite[0], rugosite[1])
    y = nrm(c) + lourd * nrm(reso(c, 150, 7)) + 0.3 * nrm(reso(c, 330, 9))
    return nrm(lp(y, 2600))


def eclaboussure(r, taille=1.0, d=1.0, sourd=0.0):
    """Gerbe d'eau retombant : souffle large qui s'éteint, corps, gouttes qui claquent."""
    n = int(d * SR)
    t = tt(d)
    x = bruit(r, n, 450, 7500) * env_exp(t, 0.002, 0.11 * taille ** 0.5)
    if sourd:
        x = lp(x, 2500 - 1500 * min(sourd, 1.0)) * 1.4
    corps = np.zeros(n)
    poser(corps, gloup(r, 200 / taille ** 0.4, 0.22), 0.0, 0.9)
    for _ in range(int(22 * taille)):
        poser(corps, P.goutte(r, r.uniform(800, 3200), 0.01, 1.6, 0.05), r.uniform(0.03, 0.55 * d), r.uniform(0.08, 0.35) * (1 - 0.7 * sourd))
    return nrm(x + 0.9 * nrm(corps))


def mouette(r, d=0.6, f0=1100.0):
    """Cri de mouette : sifflement riche en harmoniques qui monte puis retombe, vibrato rapide, souffle."""
    t = tt(d)
    u = t / d
    f = f0 * (1 + 0.5 * np.sin(np.pi * u ** 0.7)) * (1 + 0.025 * np.sin(2 * np.pi * 34 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = sum(np.sin(k * ph + 0.4 * k) / k ** 1.05 for k in range(1, 8))
    y = bp(y, 800, 6500) + 0.25 * bruit(r, len(t), 1500, 5500)
    return nrm(y * np.sin(np.pi * u) ** 0.6 * (0.7 + 0.3 * u))


def cloche_lointaine_coup(r, f0=330.0, d=6.0):
    t = tt(d)
    modes = [(f0 * 0.5, 0.55, 3.2), (f0, 1.0, 2.6), (f0 * 2.0, 0.7, 1.9), (f0 * 2.4, 0.55, 1.6), (f0 * 3.0, 0.35, 1.2),
             (f0 * 4.2, 0.25, 0.8), (f0 * 5.4, 0.15, 0.5)]
    return nrm(modes_amortis(r, t, modes, flou=0.15))


# =====================================================================================================
# 3. La mer : houle, vent, pluie, clapotis
# =====================================================================================================
def s_houle_nuit(d=10.0, xf=0.8, graine=1100, force=1.0):
    """Grosse houle de nuit : déferlement grave qui enfle et reflue (période ≈ 5 s), clapots, écume. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        r = rng(graine + c)
        base = nrm(bruit_forme(D, lambda tm, f: (f > 25) / (1 + (f / (170.0 * (0.6 + 0.4 * force))) ** 2), graine + 10 + c))[:n]
        sw = (0.5 + 0.5 * np.sin(2 * np.pi * t / 5.0 + 1.7 * c + 0.5 * lent(D, 0.3, graine + 20 + c))) ** 1.4
        ecume = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 1400.0) / 1.1) ** 2), graine + 30 + c))[:n] * sw ** 3
        lap = np.zeros(n)
        for _ in range(int(D * (2.5 + 2 * force))):
            poser(lap, gloup(r, r.uniform(110, 360), 0.14), r.uniform(0, D - 0.15), r.uniform(0.05, 0.25))
        out.append(base * (0.35 + 0.65 * sw) + (0.18 + 0.12 * force) * ecume + 0.3 * lp(lap, 900))
    return boucler(st(*out), xf)


def s_clapotis_calme(d=8.0, xf=0.7):
    """Mer calmée de l'aube : léchage doux et lent, aucun déferlement. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(1150 + c)
        base = nrm(bruit_forme(D, lambda tm, f: (f > 40) / (1 + (f / 260.0) ** 2), 1152 + c))[:n] * (0.3 + 0.7 * lent(D, 0.5, 1154 + c))
        lap = np.zeros(n)
        for _ in range(int(D * 3.2)):
            poser(lap, gloup(r, r.uniform(240, 520), 0.09), r.uniform(0, D - 0.1), r.uniform(0.05, 0.22))
        out.append(0.8 * base + 0.35 * lp(lap, 1400))
    return boucler(st(*out), xf)


def s_vague_passe(d=2.8):
    """Une vague passe par-dessus le plat-bord : souffle qui monte (0,0-0,7 s), glissade d'eau, paquet d'eau qui retombe dans la chaloupe (0,75 s), clapots."""
    r = rng(1170)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    souffle = bruit(r, n, 200, 3200) * np.exp(-0.5 * ((t - 0.55) / 0.3) ** 2)
    pan_poser(L, R, nrm(souffle), 0.0, 0.7, 0.0)
    pan_poser(L, R, eclaboussure(r, 2.2, 1.5, 0.3), 0.7, 0.9, 0.1)
    for k in range(9):
        pan_poser(L, R, gloup(r, r.uniform(120, 300), 0.16), 1.0 + 0.14 * k + 0.05 * r.random(), 0.3 * (1 - 0.08 * k), r.uniform(-0.6, 0.6))
    return fondu(reverb(st(L, R), irs()["air"], 0.1)[:n], 0.01, 0.4)


def s_vent_nuit(d=10.0, xf=0.8):
    D = d + xf
    v = P.vent(D, 1180, souffle_fc=520, sifflets=((300, 430, 0.22),), sable=0.0, rafales=0.5)
    return boucler(v / (np.abs(v).max() + 1e-9), xf)


def s_vent_aube(d=10.0, xf=0.8):
    D = d + xf
    v = P.vent(D, 1190, souffle_fc=360, sifflets=((420, 520, 0.08),), sable=0.0, rafales=0.25)
    return boucler(v / (np.abs(v).max() + 1e-9), xf)


def s_pluie_tempete(d=8.0, xf=0.7):
    """Pluie battante sur la mer et sur le bois : voile de 2-9 kHz, ruissellement médium, gouttes qui claquent. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(1200 + c)
        voile = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 5200.0) / 0.9) ** 2), 1202 + c))[:n] * (0.75 + 0.25 * lent(D, 2.0, 1204 + c))
        medium = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 1500.0) / 0.8) ** 2), 1206 + c))[:n] * 0.5
        gt = np.zeros(n)
        for _ in range(int(D * 55)):
            poser(gt, P.goutte(r, r.uniform(1400, 4200), 0.006, 1.2, 0.03), r.uniform(0, D - 0.04), r.uniform(0.05, 0.25))
        for _ in range(int(D * 14)):
            poser(gt, clic_net(r, r.uniform(900, 2400), 6, 0.35), r.uniform(0, D - 0.03))
        out.append(0.9 * voile + medium + 0.5 * gt)
    return boucler(st(*out), xf)


# =====================================================================================================
# 4. La coque, la glace, le bois
# =====================================================================================================
def s_coque_craque(graine, fa, fb, d=1.3):
    """Un craquement long de coque clinquée sous la houle : plainte du bois, petit clac des clins qui jouent."""
    r = rng(graine)
    x = bois_craque(r, d, fa, fb)
    n = len(x)
    y = x * np.clip(tt(d)[:n] / 0.08, 0, 1) * np.clip((d - tt(d)[:n]) / 0.3, 0, 1)
    poser(y, P.clic_bois(r, 380, 1150, 0.03, 0.12), 0.0, 0.5)
    poser(y, P.clic_bois(r, 520, 1500, 0.02, 0.1), d * 0.55, 0.35)
    return fondu(reverb(mono_st(nrm(y)), irs()["air"], 0.08)[:len(y)], 0.002, 0.15)


def s_coque_grince_boucle(d=6.0):
    """La coque qui travaille dans la houle : quatre plaintes irrégulières, clapots sourds contre les planches. Boucle."""
    r = rng(1230)
    n = int(round(d * SR))
    L, R = np.zeros(n + 3 * SR), np.zeros(n + 3 * SR)
    for tc, dd, fa, fb, pan in ((0.2, 1.1, 140, 210, -0.4), (1.9, 0.8, 190, 150, 0.3), (3.1, 1.3, 130, 200, -0.1), (4.8, 0.9, 170, 240, 0.4)):
        c = bois_craque(r, dd, fa, fb)
        pan_poser(L, R, c * np.clip((dd - tt(dd)) / 0.2, 0, 1), tc, 0.7, pan)
    for _ in range(int(d * 1.3)):
        pan_poser(L, R, choc(r, 0.8, 0.9, 0.3) * 0.7, r.uniform(0, d), r.uniform(0.15, 0.4), r.uniform(-0.5, 0.5))
    return st(enrouler(L, n), enrouler(R, n))


def s_choc_glace(d=4.4):
    """Le trois-mâts percute l'iceberg : coup sourd énorme (0,0 s), claquement du bois, glace qui s'écrase et se brise, plainte de la coque (0,25-2,6 s), éclats, grondement."""
    I = irs()
    r = rng(1250)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    boom = np.sin(2 * np.pi * np.cumsum(30 + 90 * np.exp(-t / 0.08)) / SR) * env_exp(t, 0.003, 0.5)
    boom = np.tanh(2.2 * boom) / np.tanh(2.2)
    pan_poser(L, R, boom, 0.0, 1.0, 0.0)
    crac = nrm(modes_amortis(r, tt(0.6), [(260, 1.0, 0.12), (640, 0.8, 0.1), (1450, 0.6, 0.07), (2900, 0.4, 0.04)], flou=0.5))
    pan_poser(L, R, crac, 0.0, 0.85, 0.0)
    pan_poser(L, R, nrm(hp(r.standard_normal(1400), 1400) * np.hanning(1400)), 0.0, 0.8, 0.0)
    env_c = np.clip(t / 0.02, 0, 1) * np.exp(-t / 0.75)
    crunch = nrm(bruit(r, n, 1100, 7500) * grain(r, n, 0.9, 500)) * env_c
    pan_poser(L, R, crunch, 0.0, 0.7, 0.0)
    pan_poser(L, R, bois_craque(r, 2.4, 120, 80, (12, 40), 0.7), 0.25, 0.7, -0.2)
    for _ in range(46):
        tk = float(1.9 * r.random() ** 1.6) + 0.05
        pan_poser(L, R, P.clic_bois(r, r.uniform(500, 2400), r.uniform(1800, 5200), 0.02, 0.1), tk, r.uniform(0.15, 0.5) * (1.1 - tk / 2.4), r.uniform(-0.9, 0.9))
    pan_poser(L, R, nrm(lp(r.standard_normal(n), 190, 3)) * env_exp(t, 0.02, 0.95), 0.0, 0.8, 0.0)
    pan_poser(L, R, eclaboussure(r, 2.0, 1.6, 0.2), 0.5, 0.35, 0.2)
    return fondu(reverb(st(L, R), I["fosse"], 0.16)[:n], 0.0005, 0.5)


def s_navire_gite(d=3.6):
    """Le trois-mâts gîte : longues plaintes graves qui descendent, câbles qui chantent, objets qui glissent et roulent, eau qui coule sur le pont."""
    I = irs()
    r = rng(1260)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    for tc, dd, fa, fb, pan in ((0.0, 1.6, 150, 95, -0.3), (0.9, 1.9, 110, 70, 0.3), (1.8, 1.7, 130, 80, 0.0)):
        pan_poser(L, R, bois_craque(r, dd, fa, fb, (12, 36), 0.7) * np.clip((dd - tt(dd)) / 0.3, 0, 1), tc, 0.8, pan)
    for tc, fa, fb, pan in ((0.3, 620, 540, -0.6), (1.4, 700, 610, 0.6)):
        pan_poser(L, R, corde(r, 0.7, fa, fb, 10, 24) * 0.5, tc, 0.4, pan)
    sw = np.exp(-0.5 * ((t - 1.8) / 0.8) ** 2)
    pan_poser(L, R, nrm(bruit(r, n, 150, 2500)) * sw, 0.0, 0.5, 0.0)
    for _ in range(14):
        pan_poser(L, R, P.clic_bois(r, r.uniform(300, 1400), r.uniform(1200, 3500), 0.02, 0.1), r.uniform(0.6, 3.0), r.uniform(0.15, 0.45), r.uniform(-0.8, 0.8))
    return fondu(reverb(st(L, R), I["fosse"], 0.14)[:n], 0.02, 0.5)


def s_eclats_bois(d=1.6):
    """Éclats de bois qui sautent et retombent sur la glace et dans l'eau (0,0-1,2 s)."""
    r = rng(1270)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    pan_poser(L, R, nrm(hp(r.standard_normal(900), 1200) * np.hanning(900)), 0.0, 0.6, 0.0)
    for k in range(60):
        tk = float(1.15 * r.random() ** 1.5)
        pan_poser(L, R, P.clic_bois(r, r.uniform(700, 2800), r.uniform(2200, 5600), 0.012, 0.07), tk, r.uniform(0.15, 0.6) * (1.1 - tk / 1.6), r.uniform(-0.9, 0.9))
    for tk in (0.85, 1.05, 1.22):
        pan_poser(L, R, P.goutte(r, 900, 0.02, 1.2, 0.08) * 0.8, tk, 0.3, r.uniform(-0.5, 0.5))
    return fondu(st(L, R), 0.0005, 0.2)


# =====================================================================================================
# 5. Rames, fuite, écope, plouf, remous
# =====================================================================================================
def rames(d, per, graine, loin=False):
    """Deux avirons en cadence : tolet qui claque, pale qui entre, traction (clapots), pale qui sort et égoutte. Boucle sans couture."""
    r = rng(graine)
    n = int(round(d * SR))
    L, R = np.zeros(n + 3 * SR), np.zeros(n + 3 * SR)
    for k in range(int(round(d / per))):
        t0 = 0.15 + k * per
        pan = 0.35 if k % 2 == 0 else -0.35
        pan_poser(L, R, P.clic_bois(r, 420, 1150, 0.03, 0.14) * 0.9, t0, 0.8, pan)
        dip = nrm(bruit(r, int(0.5 * SR), 600, 3500)) * np.exp(-0.5 * ((tt(0.5) - 0.2) / 0.1) ** 2)
        pan_poser(L, R, dip, t0 + 0.1, 0.4, pan)
        for j in range(5):
            pan_poser(L, R, gloup(r, r.uniform(180, 420), 0.1), t0 + 0.3 + 0.1 * j, 0.25, pan)
        pan_poser(L, R, P.clic_bois(r, 250, 640, 0.04, 0.15) * 0.5, t0 + per * 0.5, 0.35, -pan)
        for j in range(6):
            pan_poser(L, R, P.goutte(r, r.uniform(900, 2400), 0.01, 1.5, 0.05), t0 + per * 0.62 + 0.07 * j + 0.03 * r.random(), 0.2, pan)
    y = st(enrouler(L, n), enrouler(R, n))
    if loin:
        y = reverb(lp(y, 1700, 2), irs()["loin"], 0.4)[:n]
    return y


def s_fuite_eau(d=4.0, xf=0.5):
    """Filet d'eau entre deux planches : écoulement fin et continu, gouttes, gargouillis au fond. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(1300 + c)
        filet = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 2600.0) / 0.9) ** 2), 1302 + c))[:n] * (0.6 + 0.4 * lent(D, 3, 1304 + c))
        gt = np.zeros(n)
        for _ in range(int(D * 9)):
            poser(gt, P.goutte(r, r.uniform(700, 2200), 0.012, 1.6, 0.06), r.uniform(0, D - 0.06), r.uniform(0.1, 0.4))
        for _ in range(int(D * 3)):
            poser(gt, gloup(r, r.uniform(160, 340), 0.1), r.uniform(0, D - 0.12), r.uniform(0.08, 0.2))
        out.append(0.55 * filet + 0.6 * gt)
    return boucler(st(*out), xf)


def s_ecope(graine, taille=1.0, d=1.0):
    """Un coup d'écope : l'eau est puisée (clapot), balancée, retombe en mer (0,35 s)."""
    r = rng(graine)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    pan_poser(L, R, gloup(r, 230, 0.2) * 0.8, 0.0, 0.6, -0.2)
    pan_poser(L, R, vague_air(0.5, 300, 2200, 0.2, graine + 1, 0.1) * 0.5, 0.05, 0.4, 0.0)
    pan_poser(L, R, eclaboussure(r, taille, 0.65, 0.1), 0.35, 1.0, 0.25)
    return fondu(st(L, R), 0.002, 0.15)


def s_ecope_rafale(d=4.2):
    """On écope sans arrêt : sept coups irréguliers avec les mains et les chapeaux, de plus en plus las."""
    r = rng(1330)
    n = int(round(d * SR))
    L, R = np.zeros(n + SR), np.zeros(n + SR)
    t0 = 0.0
    for k in range(7):
        e = s_ecope(1331 + k, 0.7 + 0.5 * r.random(), 1.0)
        g = 0.6 + 0.25 * r.random()
        poser(L, e[:, 0], t0, g)
        poser(R, e[:, 1], t0, g)
        t0 += 0.45 + 0.22 * r.random() + 0.03 * k
    return fondu(st(L[:n], R[:n]), 0.002, 0.25)


def s_plouf(graine, taille=1.0, d=2.4):
    """Plouf lourd et étouffé d'un corps qui passe par-dessus bord (0,0 s) : jamais de cri, gerbe sourde, bulles qui remontent, premiers cercles."""
    I = irs()
    r = rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    corps = np.sin(2 * np.pi * np.cumsum(150 / taille ** 0.3 * (1 + 0.8 * np.exp(-t / 0.05)) - 70 * t / d) / SR) * env_exp(t, 0.003, 0.12)
    pan_poser(L, R, nrm(corps), 0.0, 0.8, 0.0)
    pan_poser(L, R, eclaboussure(r, 1.7 * taille, 1.4, 0.7), 0.0, 1.0, 0.0)
    pan_poser(L, R, gloup(r, 120, 0.3) * 0.8, 0.03, 0.5, 0.0)
    for k in range(12):
        pan_poser(L, R, P.goutte(r, 300 + 90 * k + 40 * r.random(), 0.02, 2.0, 0.07), 0.3 + 0.09 * k + 0.04 * r.random(), 0.22, r.uniform(-0.5, 0.5))
    for k in range(6):
        pan_poser(L, R, gloup(r, r.uniform(200, 380), 0.12), 0.8 + 0.22 * k, 0.28 * (1 - 0.13 * k), r.uniform(-0.6, 0.6))
    return fondu(reverb(st(L, R), I["air"], 0.12)[:n], 0.0005, 0.5)


def s_remous(d=3.6):
    """Remous après un plouf : cercles qui s'étalent, clapots de plus en plus doux (0,0-3,0 s)."""
    I = irs()
    r = rng(1360)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    base = nrm(bruit_forme(d, lambda tm, f: (f > 60) / (1 + (f / 420.0) ** 2), 1361))[:n]
    pan_poser(L, R, base * env_exp(t, 0.15, 1.5), 0.0, 0.55, 0.0)
    tk, k = 0.05, 0
    while tk < 3.0:
        pan_poser(L, R, gloup(r, r.uniform(230, 420), 0.1), tk, 0.42 * np.exp(-tk / 1.6), r.uniform(-0.7, 0.7))
        tk += 0.16 + 0.09 * k
        k += 1
    return fondu(reverb(st(L, R), I["air"], 0.12)[:n], 0.02, 0.8)


# =====================================================================================================
# 6. La lanterne, l'aube
# =====================================================================================================
def s_lanterne_flamme(d=5.0, xf=0.5):
    """Flamme de lanterne : souffle tiède et vacillant, crépitements rares, chaîne qui tinte tout bas. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(1400)
    f = nrm(bruit_forme(D, lambda tm, f: np.exp(-(np.log(f / 900.0) / 1.0) ** 2), 1401))[:n] * (0.35 + 0.65 * lent(D, 4.0, 1402) ** 1.5)
    cr = np.zeros(n)
    for _ in range(int(D * 4)):
        poser(cr, clic_net(r, r.uniform(1800, 5000), 8, 0.4), r.uniform(0, D - 0.03), r.uniform(0.2, 0.8))
    ch = np.zeros(n)
    for _ in range(int(D * 0.7)):
        poser(ch, tink(r.uniform(1500, 2800), 0.06, 0.3, ((1.0, 1.0), (2.4, 0.3)), r), r.uniform(0, D - 0.3), 0.25)
    return boucler(mono_st(0.8 * f + 0.45 * nrm(cr) + 0.35 * ch), xf)


def s_lanterne_leve(d=1.3):
    """Le second lève sa lanterne : chaîne et anse qui tintent (0,0-0,35 s), grincement du métal, flamme qui s'avive (0,45 s)."""
    r = rng(1410)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    for k in range(7):
        poser(x, tink(r.uniform(1600, 3400), 0.05, 0.25, ((1.0, 1.0), (2.76, 0.3), (5.4, 0.1)), r), 0.04 * k + 0.02 * r.random(), 0.35 * (1 - 0.08 * k))
    poser(x, corde(r, 0.35, 900, 1250, 8, 18) * 0.4, 0.05)
    flamme = nrm(bruit(r, n, 250, 2400)) * np.exp(-0.5 * ((t - 0.55) / 0.18) ** 2)
    return fondu(mono_st(nrm(x + 0.6 * flamme)), 0.002, 0.2)


def s_aube_mouettes(d=10.0, xf=0.8):
    """Aube sur une mer calmée : léchage doux et quatre groupes de cris de mouettes lointaines. Boucle."""
    r = rng(1420)
    mer = s_clapotis_calme(d, xf) * 0.55
    D = d + xf
    n = int(round(D * SR))
    L, R = np.zeros(n + SR), np.zeros(n + SR)
    for tg, nb, f0, pan in ((0.8, 3, 1150, -0.5), (3.6, 2, 1350, 0.4), (6.0, 4, 1050, -0.2), (8.3, 2, 1250, 0.6)):
        tc = tg
        for _ in range(nb):
            dd = float(r.uniform(0.35, 0.65))
            pan_poser(L, R, mouette(r, dd, f0 * float(r.uniform(0.92, 1.1))), tc, 0.5, pan)
            tc += dd + float(r.uniform(0.08, 0.3))
    nm = len(mer)
    cris = reverb(st(enrouler(L, nm), enrouler(R, nm)), irs()["loin"], 0.3)[:nm]
    return mer + 0.45 * cris


def s_cloche_lointaine(d=7.0):
    """Cloche lointaine du matin (un port, un navire ?) : deux coups sombres espacés (0,0 et 3,0 s), très réverbérés. Coup à 0,0 s."""
    r = rng(1430)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, cloche_lointaine_coup(r, 330.0, 6.0), 0.0, 0.8)
    poser(x, cloche_lointaine_coup(r, 330.0, 4.0), 3.0, 0.55)
    return fondu(reverb(mono_st(lp(nrm(x), 2600)), irs()["loin"], 0.55)[:n], 0.001, 1.0)


# =====================================================================================================
# 7. Le tribunal
# =====================================================================================================
def s_tribunal_murmure(d=10.0, xf=0.8):
    """Murmure d'une salle d'audience (une trentaine de personnes qui chuchotent), dans une grande salle de bois. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(1500 + c)
        y = np.zeros(n)
        for v in range(9):
            f1, f2 = r.uniform(380, 700), r.uniform(1100, 2000)
            src = r.standard_normal(n)
            voix = nrm(bp(src, f1 * 0.85, f1 * 1.2)) + 0.6 * nrm(bp(src, f2 * 0.85, f2 * 1.2)) + 0.25 * nrm(bp(src, 2500, 4200))
            syl = lent(D, float(r.uniform(2.8, 5.0)), 1510 + 9 * c + v) ** 2
            y += voix * syl * (0.4 + 0.6 * lent(D, 0.35, 1530 + 9 * c + v))
        out.append(nrm(lp(y, 3400)))
    return boucler(reverb(st(*out), irs()["salle"], 0.45)[:n], xf)


def s_marteau(graine, e=1.0):
    """Coup de marteau de juge sur son socle de bois (0,0 s) : « tok » sec et dense, écho de salle."""
    r = rng(graine)
    d = 1.8
    n = int(round(d * SR))
    x = np.zeros(n)
    tok = nrm(modes_amortis(r, tt(0.2), [(950 * e, 1.0, 0.012), (2100 * e, 0.7, 0.008), (3500 * e, 0.4, 0.005)], flou=0.8))
    corps = nrm(modes_amortis(r, tt(0.35), [(190 * e, 1.0, 0.09), (410 * e, 0.6, 0.05)], glisse=0.1, flou=0.3))
    poser(x, tok, 0.0, 0.8)
    poser(x, corps, 0.0, 0.9)
    poser(x, nrm(hp(r.standard_normal(500), 2500) * np.hanning(500)), 0.0, 0.3)
    return fondu(reverb(mono_st(nrm(x)), irs()["salle"], 0.3)[:n], 0.0002, 0.4)


def s_papiers_froisses(d=2.0):
    """Petits papiers pliés qu'on remue dans un chapeau (0,0-1,5 s) : froissements secs et soyeux, feutre."""
    r = rng(1560)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.05, 0, 1) * np.clip((1.6 - t) / 0.3, 0, 1)
    froisse = bruit(r, n, 2200, 9500) * grain(r, n, 0.93, 500) * 3 * env
    feutre = bruit(r, n, 300, 1400) * (0.3 + 0.7 * lent(d, 7, 1561)) * env * 0.5
    x = nrm(froisse) + feutre
    for _ in range(14):
        poser(x, nrm(hp(r.standard_normal(500), 2500) * np.hanning(500)), r.uniform(0.05, 1.5), r.uniform(0.2, 0.5))
    return fondu(reverb(mono_st(nrm(x)), irs()["studio"], 0.1)[:n], 0.003, 0.3)


def s_papier_pioche(d=1.2):
    """Une main tire un papier plié du chapeau : froissement (0,0-0,5 s), glissement doux du papier qui sort (0,55-0,85 s)."""
    r = rng(1570)
    n = int(round(d * SR))
    t = tt(d)
    x = bruit(r, n, 2200, 9000) * grain(r, n, 0.93, 500) * 3 * np.clip(t / 0.03, 0, 1) * np.clip((0.5 - t) / 0.15, 0, 1)
    gl = bruit(r, n, 1800, 7000) * np.exp(-0.5 * ((t - 0.7) / 0.1) ** 2)
    x = nrm(x) * 0.8 + 0.7 * nrm(gl)
    poser(x, nrm(hp(r.standard_normal(400), 3000) * np.hanning(400)), 0.86, 0.35)
    return fondu(mono_st(nrm(x)), 0.003, 0.2)


def s_tribunal_salle(d=8.0, xf=0.7):
    """Silence de la salle d'audience : air sourd, bougies qui crépitent à peine, bois qui travaille, toux lointaine. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(1580)
    air = nrm(bruit_forme(D, lambda tm, f: (f > 40) / (1 + (f / 240.0) ** 2), 1581))[:n] * 0.5 * (0.6 + 0.4 * lent(D, 0.4, 1582))
    cr = np.zeros(n)
    for _ in range(int(D * 2)):
        poser(cr, clic_net(r, r.uniform(2500, 6000), 8, 0.3), r.uniform(0, D - 0.03), r.uniform(0.15, 0.5))
    bo = np.zeros(n)
    for tc in (1.5, 4.6):
        poser(bo, bois_craque(r, 0.6, 180, 260), tc, 0.5)
    y = mono_st(air) + mono_st(0.35 * nrm(cr)) + mono_st(0.4 * bo)
    return boucler(reverb(y, irs()["salle"], 0.3)[:n], xf)


# =====================================================================================================
# 8. Mondo, compteurs
# =====================================================================================================
def s_mondo_triste(d=1.5):
    """Mondo retire son bonnet, tête basse : trois notes de marimba qui descendent, souffle apaisé."""
    r = rng(1600)
    n = int(round(d * SR))
    x = np.zeros(n)
    for m, tn, v in ((74, 0.0, 0.8), (69, 0.34, 0.7), (62, 0.74, 0.65)):
        poser(x, i_marimba(n2f(m), v, r), tn, 0.8)
    poser(x, nrm(lp(r.standard_normal(int(0.5 * SR)), 900)) * np.exp(-tt(0.5) / 0.18) * 0.2, 0.9)
    return fondu(mono_st(x), 0.002, 0.3)


def s_mondo_hausse(d=1.2):
    """Mondo hausse les épaules : deux notes de marimba qui hésitent (monte, retombe), « bof » grave."""
    r = rng(1610)
    n = int(round(d * SR))
    x = np.zeros(n)
    for m, tn, v in ((66, 0.0, 0.7), (69, 0.22, 0.65), (64, 0.58, 0.7)):
        poser(x, i_marimba(n2f(m), v, r), tn, 0.8)
    poser(x, nrm(lp(r.standard_normal(int(0.4 * SR)), 700)) * np.exp(-tt(0.4) / 0.12) * 0.2, 0.55)
    return fondu(mono_st(x), 0.002, 0.3)


def s_compteur_sombre(d=1.0):
    """Compteur sobre (14, 41) : « tonk » mat et grave (0,0 s), pas de fête."""
    r = rng(1620)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, nrm(modes_amortis(r, tt(0.5), [(130, 1.0, 0.1), (260, 0.6, 0.06), (520, 0.3, 0.03)], glisse=0.08, flou=0.3)), 0.0, 0.9)
    poser(x, nrm(modes_amortis(r, tt(0.2), [(1900, 1.0, 0.012), (3100, 0.5, 0.008)], flou=0.5)), 0.0, 0.3)
    return fondu(reverb(mono_st(nrm(x)), irs()["studio"], 0.15)[:n], 0.0002, 0.25)


# =====================================================================================================
# 9. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> (module source, plans conseillés dans cette vidéo)
    "tampon_claque": (PS, "S02 tampon « 1841 » ; S11 tampon « 1842 » (caler 0,0 s sur la pose)"),
    "question_pop": (PS, "S13 si un « ? » apparaît à côté de Mondo ou des étiquettes"),
    "mondo_apparait": (PS, "S02 (Mondo surgit sur son glaçon), S10 (il apparaît), S13 (il revient) ; pop à 0,26 s"),
    "mondo_grelotte": (H, "S02 Mondo grelotte sur son glaçon (début à son apparition)"),
    "whoosh_coupe_a": (PS, "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12 (arrivée à 0,34 s)"),
    "whoosh_coupe_b": (PS, "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11, S12->S13 (arrivée à 0,42 s)"),
    "whoosh_recul": (PS, "S01 zoom lent si besoin ; sommet à 1,3 s"),
    "tic_compteur_a": (PS, "S03 compteur « 41 » : un tic par personne (alterner avec b) ; S08 compteur « 14 »"),
    "tic_compteur_b": (PS, "S03, S08 (alterner avec a)"),
    "tics_roulement_court": (PS, "S03 « 41 » et S08 « 14 » : roulement court (caler la FIN sur compteur_sombre)"),
    "pop_etiquette_a": (C, "S12 « 6 MOIS » ; S13 étiquette « HÉROS ? »"),
    "pop_etiquette_b": (C, "S13 étiquette « MEURTRIER ? »"),
}


def cat_reprise(M, nom):
    mod, plans = REPRIS[nom]
    for cand in (mod, PS, C, H, P):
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
        # --- la mer ---
        "houle_nuit": (s_houle_nuit, "Grosse houle de nuit : déferlement grave qui enfle et reflue (≈ 5 s), clapots, écume. Boucle de 10 s.", "S01 à S03 fond du plan (très bas puis plus présent en S03) ; S05 à S08", "ambiance", B_),
        "houle_tempete": (lambda: s_houle_nuit(8.0, 0.8, 1120, 1.0 + 0.0), "Houle de tempête : mêmes vagues, plus denses et plus fortes. Boucle de 8 s.", "S04 (pluie et vagues) ; renfort de pluie_tempete", "ambiance", B_),
        "vague_passe": (s_vague_passe, "Une vague passe par-dessus le plat-bord : souffle qui monte (0,0-0,7 s), paquet d'eau qui retombe dans la chaloupe à 0,75 s, clapots (2,8 s).", "S01 la vague qui passe (caler 0,75 s sur la retombée) ; S04", "bruitage", {"repere_s": {"retombee": 0.75}}),
        "vent_nuit": (s_vent_nuit, "Vent froid de nuit en rafales, sans sable. Boucle de 10 s.", "S01 à S08 (fond, très bas)", "ambiance", B_),
        "vent_aube": (s_vent_aube, "Vent léger du matin, presque rien. Boucle de 10 s.", "S09, S13 (fond, très bas)", "ambiance", B_),
        "pluie_tempete": (s_pluie_tempete, "Pluie battante sur la mer et sur le bois : voile aigu, ruissellement, gouttes. Boucle de 8 s.", "S04 tout le plan ; fond bas de S05", "ambiance", B_),
        "clapotis_calme": (s_clapotis_calme, "Mer calmée de l'aube : léchage doux et lent. Boucle de 8 s.", "S10 (fond du plan), S13", "ambiance", B_),
        # --- coque, glace, bois ---
        "coque_craque_a": (lambda: s_coque_craque(1221, 140, 210), "Craquement long de coque clinquée sous la houle : plainte du bois, petits claquements des clins (1,3 s). Prise a.", "S01 la chaloupe surchargée ; S05 le second se lève ; S06 (alterner a / b / c)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "coque_craque_b": (lambda: s_coque_craque(1222, 190, 130), "Craquement de coque, prise b (plus grave qui descend).", "S01, S04, S05 (alterner)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "coque_craque_c": (lambda: s_coque_craque(1223, 120, 230), "Craquement de coque, prise c (plus long, qui monte).", "S01, S04, S07 (alterner)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "coque_grince_boucle": (s_coque_grince_boucle, "La coque qui travaille dans la houle : quatre plaintes irrégulières, clapots sourds contre les planches. Boucle de 6 s.", "S01 à S08 (fond de la chaloupe, bas)", "ambiance", B_),
        "choc_glace": (s_choc_glace, "Le trois-mâts percute l'iceberg : coup sourd énorme à 0,0 s, claquement du bois, glace qui s'écrase, plainte de la coque (0,25-2,6 s), éclats (4,4 s).", "S02 sur « percute » (caler 0,0 s sur le choc)", "bruitage", {"repere_s": {"choc": 0.0, "plainte": 0.25}}),
        "navire_gite": (s_navire_gite, "Le trois-mâts gîte : plaintes graves qui descendent, câbles qui chantent, objets qui roulent, eau sur le pont (3,6 s).", "S02 juste après le choc ; S03 le navire qui s'enfonce (poupe levée)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "eclats_bois": (s_eclats_bois, "Éclats de bois qui sautent et retombent sur la glace et dans l'eau (0,0-1,2 s).", "S02 après le choc (en renfort de choc_glace)", "bruitage", {"repere_s": {"debut": 0.0}}),
        # --- rames, fuite, écope, plouf ---
        "rames_canot": (lambda: rames(4.4, 2.2, 1280), "Deux avirons en cadence (un coup toutes les 2,2 s) : tolet qui claque, pale qui entre, traction, gouttes. Boucle de 4,4 s.", "S03 le canot du capitaine qui s'éloigne (début fort, fondu de plus en plus loin)", "ambiance", B_),
        "rames_loin": (lambda: rames(6.6, 2.2, 1290, True), "Les mêmes avirons au loin, étouffés et réverbérés. Boucle de 6,6 s.", "S03 à la fin du plan du canot (par-dessus ou à la place de rames_canot)", "ambiance", B_),
        "fuite_eau": (s_fuite_eau, "Filet d'eau entre deux planches : écoulement fin, gouttes, gargouillis. Boucle de 4 s.", "S04 le filet d'eau dans la chaloupe ; S05 à S07 très bas", "ambiance", B_),
        "ecope_a": (lambda: s_ecope(1331, 1.0), "Un coup d'écope : l'eau puisée, balancée, retombant en mer (retombée à 0,35 s) (1,0 s). Prise a.", "S04 les mains et les chapeaux (un par geste, alterner a / b)", "bruitage", {"repere_s": {"retombee": 0.35}}),
        "ecope_b": (lambda: s_ecope(1332, 0.7), "Un coup d'écope plus petit, prise b.", "S04 (alterner)", "bruitage", {"repere_s": {"retombee": 0.35}}),
        "ecope_rafale": (s_ecope_rafale, "On écope sans arrêt : sept coups irréguliers, de plus en plus las (4,2 s).", "S04 sur « avec les mains, avec les chapeaux » (fond du geste)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "plouf_a": (lambda: s_plouf(1341, 1.0), "Plouf lourd et étouffé d'un passager qui passe par-dessus bord (impact à 0,0 s) : gerbe sourde, bulles, premiers cercles. AUCUN cri (2,4 s). Prise a.", "S06 le basculement (caler 0,0 s sur la sortie de cadre) ; S07 les sœurs (alterner a / b)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "plouf_b": (lambda: s_plouf(1342, 1.3), "Plouf, prise b (plus grosse, plus grave).", "S06, S07 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "remous": (s_remous, "Remous après un plouf : cercles qui s'étalent, clapots de plus en plus doux (3,6 s).", "S06 et S07 juste après le plouf (caler 0,0 s sur le plouf)", "bruitage", {"repere_s": {"debut": 0.0}}),
        # --- lanterne, aube ---
        "lanterne_flamme": (s_lanterne_flamme, "Flamme de lanterne : souffle tiède et vacillant, crépitements rares, chaîne qui tinte tout bas. Boucle de 5 s.", "S05 à S07 (la lanterne du second, bas)", "ambiance", B_),
        "lanterne_leve": (s_lanterne_leve, "Le second lève sa lanterne : chaîne et anse qui tintent (0,0-0,35 s), grincement du métal, flamme qui s'avive à 0,5 s (1,3 s).", "S05 le second se lève lanterne en main (caler 0,0 s sur le geste)", "bruitage", {"repere_s": {"debut": 0.0, "flamme": 0.5}}),
        "aube_mouettes": (s_aube_mouettes, "Aube sur mer calmée : léchage doux et quatre groupes de cris de mouettes lointaines. Boucle de 10 s.", "S09 (dès le début du plan) ; S10 et S13 plus bas", "ambiance", B_),
        "cloche_lointaine": (s_cloche_lointaine, "Cloche lointaine du matin : deux coups sombres (0,0 et 3,0 s), très réverbérés (7,0 s).", "S09 sur « navire apparaît » (coup à 0,0 s sur la voile qui apparaît)", "bruitage", {"repere_s": {"coup": 0.0, "coup2": 3.0}}),
        # --- tribunal ---
        "tribunal_murmure": (s_tribunal_murmure, "Murmure d'une salle d'audience : une trentaine de personnes qui chuchotent, grande salle de bois. Boucle de 10 s.", "S11 (fond, plus fort sur « réclament justice »), S12 (bas)", "ambiance", B_),
        "tribunal_salle": (s_tribunal_salle, "Silence de la salle d'audience : air sourd, bougies qui crépitent, bois qui travaille. Boucle de 8 s.", "S11 sur « Le seul jugé », S12 (en alternance avec le murmure), S13 si besoin", "ambiance", B_),
        "marteau_a": (lambda: s_marteau(1551, 1.0), "Coup de marteau de juge sur son socle de bois : « tok » sec, écho de salle (impact à 0,0 s) (1,8 s). Prise a.", "S12 le marteau tombe (caler 0,0 s sur la frappe)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "marteau_b": (lambda: s_marteau(1552, 0.9), "Coup de marteau, prise b (plus grave).", "S12 (si deux coups)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "papiers_froisses": (s_papiers_froisses, "Petits papiers pliés qu'on remue dans un chapeau (0,0-1,5 s) (2,0 s).", "S12 sur « tirer au sort » (insert du chapeau)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "papier_pioche": (s_papier_pioche, "Une main tire un papier plié du chapeau : froissement (0-0,5 s), glissement du papier qui sort (0,55-0,85 s) (1,2 s).", "S12 la main en pioche un (caler 0,8 s sur le papier qui sort)", "bruitage", {"repere_s": {"sort": 0.8}}),
        # --- Mondo, compteurs ---
        "mondo_triste": (s_mondo_triste, "Mondo retire son bonnet, tête basse : trois notes de marimba qui descendent (0,0 / 0,34 / 0,74 s), souffle apaisé (1,5 s).", "S10 Mondo retire son bonnet (caler 0,0 s sur le geste)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "mondo_hausse": (s_mondo_hausse, "Mondo hausse les épaules : deux notes qui hésitent (0,0 et 0,22 s) puis « bof » grave à 0,58 s (1,2 s).", "S13 Mondo hausse les épaules (caler 0,58 s sur le haussement)", "bruitage", {"repere_s": {"hesite": 0.0, "bof": 0.58}}),
        "compteur_sombre": (s_compteur_sombre, "Compteur sobre : « tonk » mat et grave à 0,0 s, sans effet festif (1,0 s).", "S03 « 41 » arrivé ; S08 « 14 » arrivé (après tics_roulement_court)", "habillage", {"repere_s": {"tonk": 0.0}}),
    }
    for nom in REPRIS:
        cat[nom] = cat_reprise(M, nom)
    return cat


GROUPES = [("coque_craque_a", "coque_craque_b", "coque_craque_c"), ("ecope_a", "ecope_b"), ("plouf_a", "plouf_b"),
           ("marteau_a", "marteau_b"), ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b"),
           ("pop_etiquette_a", "pop_etiquette_b")]


# =====================================================================================================
# 10. La musique : cordes graves et retenues
# =====================================================================================================
class Sec:
    pass


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue).

    A (S01-S03) : cordes graves en ré mineur, battement sourd, choc sur « percute », glissement vers le grave quand le navire coule.
    B (S04-S07) : tension retenue (sol mineur, la), pas de montée héroïque ; un seul coup sur « pousse », le cor seul qui tremble sur « supplie ».
    C (S08-S09) : presque rien en S08, fa majeur retenu et fragile à l'aube, FINI avant S10.
    S10 : SILENCE TOTAL (la musique est coupée à zéro, mesuré).
    D (S11-S13) : reprise grave au tribunal, accord suspendu (la sus) sur la question finale, jamais résolu.
    """
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = rng(11011)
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

    def basse(S, m, t0, vel, dur, g=0.4):
        S["basse"].poser(fondu(i_basse(n2f(m), hv(vel), dur, r)[: int(round((dur + 0.1) * SR))], 0.0003, 0.08), hu(t0, 0.003), g, 0.0, 0.03)

    def grosse(S, t0, vel, g=0.2, f0=46.0):
        S["percussions"].poser(p_grosse(vel, r, f0), t0, g, 0.0, 0.12)

    def doum(S, t0, vel, g=0.14, f0=62.0):
        S["percussions"].poser(p_doum(hv(vel), r, f0), hu(t0), g, 0.0, 0.1)

    def tronc(S, t0, vel, g=0.08, f0=170.0):
        S["percussions"].poser(p_tronc(hv(vel), r, f0), hu(t0), g, 0.0, 0.1)

    def cordes(S, notes, ta, tb, g, fc=700, att=1.4, rel=1.2):
        Lp, Rp = i_nappe(list(notes), max(0.2, (tb - ta)) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.45)

    def cor(S, m, t0, dur, vel, g=0.12):
        S["melodie"].poser(P.i_cor(n2f(m), hv(vel), dur, r), hu(t0, 0.004), g, 0.1, 0.3)

    # =============== A : S01-S03, la nuit, la glace ===============
    SA = section("A")
    a0, a1 = 0.0, s["S03"][1]
    cordes(SA, [38, 45, 50], a0, a1 + 0.2, 0.19, 520, 2.2, 1.4)
    basse(SA, 38, a0 + 0.2, 0.5, a1 - a0, 0.3)
    t = a0 + 1.4
    while t < a1 - 1.2:
        doum(SA, t, 0.3, 0.1)
        doum(SA, t + 0.34, 0.2, 0.075)
        t += 2.7
    t_quel = mt("L01", "quelqu")
    cordes(SA, [57, 64], t_quel, s["S01"][1] + 0.4, 0.1, 900, 0.9, 0.9)
    fort("quelqu'un", t_quel, "S01 : une quinte aiguë et fragile sur « quelqu'un va devoir… »")
    t_perc = mt("L02", "percute")
    grosse(SA, t_perc, 0.95, 0.26, 44.0)
    doum(SA, t_perc, 0.8, 0.14, 56.0)
    cordes(SA, [38, 39, 50], t_perc, t_perc + 1.6, 0.15, 650, 0.05, 1.2)
    fort("percute", t_perc, "S02 « percute » : grosse caisse, cluster ré / mi bémol dans les cordes graves")
    t_qua = mt("L03", "Quarante")
    cordes(SA, [45, 52, 57], t_qua, a1 - 0.3, 0.13, 800, 2.0, 1.0)
    fort("Quarante", t_qua, "S03 « Quarante » : quinte qui gonfle lentement")
    t_enf = mt("L03", "chaloupe", 0, False, a1 - 1.8)
    for j, m in enumerate((50, 47, 43, 38)):
        basse(SA, m, t_enf + 0.42 * j, 0.55, 0.5, 0.3)
    grosse(SA, a1 - 0.5, 0.6, 0.15, 42.0)
    fort("coule", t_enf, "S03 : la basse descend de quarte en quarte (le navire coule)")

    # =============== B : S04-S07, la tempête, l'ordre, la poussée ===============
    SB = section("B")
    b0, b1 = s["S04"][0], s["S07"][1]
    pas = 60.0 / 62.0
    k, tk = 0, b0
    while tk < s["S05"][0] - 0.2:
        acc = ((38, [45, 50, 53]), (34, [41, 46, 50]))[(k // 4) % 2]
        if k % 4 == 0:
            cordes(SB, acc[1], tk, tk + 4 * pas, 0.15, 620, 1.1, 0.9)
        if k % 2 == 0:
            basse(SB, acc[0], tk, 0.55, pas * 1.6, 0.3)
            tronc(SB, tk + 0.02, 0.35, 0.06)
        k += 1
        tk += pas
    fort("S04", b0, "S04 : Ré mineur / si bémol, battement lent de 62 bpm sous la pluie")
    t_ordre = mt("L05", "ordre")
    cordes(SB, [43, 50, 55, 58], s["S05"][0], s["S06"][0] + 0.3, 0.17, 650, 1.6, 1.2)
    grosse(SB, t_ordre, 0.7, 0.18, 46.0)
    fort("ordre", t_ordre, "S05 « ordre » : sol mineur grave tenu, un seul coup de grosse caisse")
    t_hom = mt("L05", "hommes")
    doum(SB, t_hom, 0.6, 0.13, 54.0)
    cordes(SB, [44, 51], t_hom, s["S06"][0] + 0.3, 0.09, 600, 0.6, 1.0)
    t_pou = mt("L06", "pousse")
    cordes(SB, [45, 49, 52], s["S06"][0] + 0.2, mt("L07", "supplie") - 0.1, 0.14, 600, 1.2, 1.2)
    grosse(SB, t_pou, 0.55, 0.15, 42.0)
    fort("pousse", t_pou, "S06 « pousse » : un seul coup sourd, rien d'autre (la gravité du geste, pas son spectacle)")
    t_gla = mt("L06", "glac")
    cordes(SB, [81, 88], t_gla, t_gla + 2.4, 0.045, 3000, 0.5, 1.2)
    t_sup = mt("L07", "supplie")
    cordes(SB, [45, 52, 57, 61], t_sup, mt("L07", "sœurs") + 0.1, 0.13, 700, 0.9, 0.5)
    cor(SB, 69, t_sup, 1.6, 0.42, 0.13)
    cor(SB, 70, t_sup + 1.5, 1.8, 0.4, 0.12)
    fort("supplie", t_sup, "S07 « supplie » : cor seul qui tremble sur la, puis si bémol")
    t_soe = mt("L07", "sœurs")
    cordes(SB, [38, 45, 50, 53], t_soe, b1 + 0.2, 0.17, 520, 1.2, 1.5)
    cor(SB, 67, t_soe + 0.15, 2.4, 0.4, 0.12)
    doum(SB, t_soe, 0.5, 0.11, 52.0)
    fort("sœurs", t_soe, "S07 « sœurs » : retour à ré mineur grave, le cor descend sur sol")

    # =============== C : S08-S09, le décompte, l'aube (fini avant S10) ===============
    SC = section("C")
    c0, c1 = s["S08"][0], s["S10"][0]
    t_14 = mt("L08", "14")
    cordes(SC, [50], c0, s["S09"][0] + 0.5, 0.1, 480, 1.2, 1.0)
    basse(SC, 38, c0 + 0.2, 0.5, 2.8, 0.26)
    doum(SC, t_14, 0.5, 0.1, 54.0)
    fort("14", t_14, "S08 « 14 » : un seul battement grave")
    cordes(SC, [41, 48, 53, 57], s["S09"][0], c1 + 0.3, 0.14, 1000, 1.8, 1.2)
    t_nav = mt("L09", "navire")
    cor(SC, 65, t_nav, 2.0, 0.42, 0.11)
    t_sau = mt("L09", "sauv")
    cor(SC, 69, t_sau, 1.6, 0.38, 0.1)
    fort("navire", t_nav, "S09 « navire » : fa majeur à l'aube, cor lointain sur fa puis la (« sauvés »)")

    # =============== D : S11-S13, le tribunal, la question ===============
    SD = section("D")
    d0 = s["S11"][0]
    cordes(SD, [38, 45, 50, 53], d0, s["S12"][0] + 0.8, 0.2, 520, 0.8, 1.0)
    basse(SD, 38, d0 + 0.05, 0.7, 3.5, 0.34)
    grosse(SD, d0 + 0.02, 0.8, 0.2, 44.0)
    fort("S11", d0, "S11 : reprise grave au tribunal, ré mineur, une grosse caisse")
    t_seul = mt("L11", "seul", 1)
    doum(SD, t_seul, 0.65, 0.13, 52.0)
    cor(SD, 62, t_seul, 2.2, 0.4, 0.11)
    fort("seul", t_seul, "S11 « Le seul jugé » : cor seul sur ré")
    t_mois = mt("L12", "mois")
    cordes(SD, [43, 50, 57, 62], s["S12"][0] + 0.7, mt("L12", "sort") + 0.2, 0.15, 620, 1.0, 0.6)
    doum(SD, t_mois, 0.55, 0.12, 52.0)
    fort("6 mois", t_mois, "S12 « 6 mois » : sol mineur, un battement")
    t_sort = mt("L12", "sort")
    cordes(SD, [45, 52, 59], t_sort, s["S13"][0] + 0.4, 0.14, 700, 0.8, 1.0)
    fort("sort", t_sort, "S12 « tirer au sort » : la sus 2 en suspens")
    q0 = s["S13"][0]
    cordes(SD, [38, 45], q0, mt("L13", "ou", 0, False, T_FIN - 3.0) + 0.4, 0.13, 450, 1.2, 1.0)
    t_q = mt("L13", "ou", 0, False, T_FIN - 3.0)
    t_meur = mt("L13", "meurtrier")
    cordes(SD, [45, 52, 59, 64], t_q, T_FIN + 0.6, 0.2, 800, 1.6, 1.4)
    cor(SD, 71, t_meur - 0.1, max(1.0, T_FIN - t_meur + 0.4), 0.4, 0.11)
    fort("question", t_q, "S13 « ou c'est un meurtrier ? » : la sus 2 tenue, jamais résolue ; cor sur si (la neuvième) sur « meurtrier »")

    # =============== Rendu ===============
    t = np.arange(n) / SR
    fin = np.clip((T_FIN - t) / 0.6, 0, 1) ** 1.5
    # S10 : SILENCE TOTAL. Fondu de 0,45 s qui finit 0,1 s après la coupe de S10, muet jusqu'à la coupe de S11.
    s10a, s10b = s["S10"]
    s11a = s["S11"][0]
    f_a, f_b = s10a - 0.35, s10a + 0.1
    mute = np.ones(n)
    mute[(t >= f_a) & (t < f_b)] = np.cos(0.5 * np.pi * (t[(t >= f_a) & (t < f_b)] - f_a) / (f_b - f_a)) ** 2
    mute[(t >= f_b) & (t < s11a)] = 0.0
    ir_sec = {"A": I["salle"], "B": I["salle"], "C": I["loin"], "D": I["salle"]}
    EQ = {k_: {"percussions": 11.0, "basse": 8.0, "melodie": 7.0} for k_ in "ABCD"}
    CIBLE = {"A": -22.0, "B": -21.5, "C": -24.5, "D": -22.0}
    bornes = [("A", "S01-S03 : la nuit et la glace", (a0, a1), "cordes graves en ré mineur, battement sourd, choc sur « percute », la basse descend quand le navire coule"),
              ("B", "S04-S07 : la tension", (b0, b1), "sol mineur et la majeur retenus, un seul coup sur « pousse », cor seul sur « supplie »"),
              ("C", "S08-S09 : le décompte et l'aube", (c0, c1), "quasi-silence puis fa majeur fragile, coupé avant S10"),
              ("D", "S11-S13 : le tribunal et la question", (d0, T_FIN), "reprise grave, la sus 2 tenue sur la question finale")]
    noms_plans = {"A": "S01-S03", "B": "S04-S07", "C": "S08-S09", "D": "S11-S13"}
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
        mix_s = sum(rendu[nom].values()) * (mute * fin)[:, None]
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 14.0))
        gains[nom] = round(gdb, 1)
        for kst in STEMS:
            stems[kst] += rendu[nom][kst] * 10 ** (gdb / 20) * (mute * fin)[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.4 * lp(stems["percussions"], 90, 2)
    for kst in STEMS:   # le filtre ci-dessus fait sonner un peu : on remet le silence de S10 à zéro numérique
        stems[kst] = stems[kst] * mute[:, None]
    tot = sum(stems.values())
    seg = tot[int(f_b * SR):int(s11a * SR)]
    info["max_abs_s10"] = float(np.abs(seg).max()) if len(seg) else 0.0
    for nom, titre, (a, b_), note in bornes:
        info["sections"].append({"nom": nom, "plan": noms_plans[nom], "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": note})
    info["silence_s10"] = [round(s10a, 3), round(s11a, 3)]
    info["fin_musique_s"] = round(T_FIN, 3)
    info["tempos_bpm"] = {"S04": round(60.0 / pas, 1)}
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
    chemin_json = CHA / "sons.json"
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
        print("   RMS des pistes (dBFS) :", rms, "| gains de section (dB) :", info["gains_section_db"], "| max |x| sur S10 :", info["max_abs_s10"])
        fin_img = int(M.d["fin"]["from"])
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "ré mineur (S01-S07, S11-S13), fa majeur (S09), la sus 2 suspendu sur la question finale",
            "tempos_bpm": info["tempos_bpm"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "trous_de_silence": info["trous"], "gains_section_db": info["gains_section_db"],
            "silence_total_s10": {"debut_s": info["silence_s10"][0], "fin_s": info["silence_s10"][1],
                                  "debut_image": int(round(info["silence_s10"][0] * FPS)), "fin_image": int(round(info["silence_s10"][1] * FPS)),
                                  "max_abs_mesure": info["max_abs_s10"]},
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "Elle est MUETTE (zéro numérique) pendant S10 (fondu de 0,45 s qui finit 0,1 s après la coupe de S10) et revient pile à la coupe de S11. "
                    "La note suspendue de la question finale tient jusqu'à la fin de marque, où un fondu de 0,6 s l'éteint (rien à couper au mixage). "
                    "Toujours en sourdine : gain_db_conseille ≈ -24 LUFS sous la voix. Si timing.ts change : python audio/chaloupe_sons.py --seulement musique.",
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
    desc_stems = {"percussions": "grosse caisse et tambours graves, rares, troncs sourds",
                  "basse": "basse ronde (ré grave, descente de quarte en quarte quand le navire coule)",
                  "melodie": "cor seul et lointain (supplication, aube, question)",
                  "nappe": "cordes graves tenues, quintes, cluster, accord la sus 2 suspendu"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo (cordes graves et retenues ; silence total sur S10 ; reprise grave au tribunal ; note suspendue sur la question finale), composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, les temps forts et le silence.",
        "plans": "S01 à S13 sauf S10 (muette ; éteinte à la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-26.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<26}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S13 sauf S10", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<26}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/chaloupe_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (coque a-b-c, écope a-b, plouf a-b, marteau a-b, tic a-b, whoosh a-b, pop a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (tics_roulement_court) : image = image d'arrivée - round(duree_s * 30)",
                       "regles_tiktok": "aucun cri, aucun son de détresse : le plouf est sourd et bref, les remous sont doux ; pas de noyade sonore",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C1: Cue[] = [{ id: 'c1_choc', image: motDe('L02', 'percute') - im(sons.choc_glace.repere_s.choc), son: 'choc_glace' }];",
                       "regeneration": "python audio/chaloupe_sons.py --seulement musique   (après un changement de timing.ts)"}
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
