"""Bibliothèque sonore + musique de la vidéo 13 « Et si on bouchait le détroit de Gibraltar ? » (série ET SI… ?, ≈ 65-75 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et habillage sont IMPORTÉS de pyramide_sons, hoover_sons, chaloupe_sons, termites_sons… (rien n'y est modifié).
Ce script ajoute : vagues et ressac, courant du détroit, mouettes, vent chaud, vapeur, eau qui se retire, craquements de sel,
port (clapotis, cordages, barque), forage, roche qui craque et s'effondre, GRONDEMENT de cascade, eau qui monte, blocs de pierre,
sifflotement de Mondo, et la musique calée sur le minutage (légère -> suspense sur le vide -> silence avant « c'est déjà arrivé »
-> mystère -> tension -> épique sur la cascade -> apaisée), en sourdine.

Relancer (depuis la racine du projet) :
    python audio/gibraltar_sons.py                       # tout (bruitages + musique + contrôles)
    python audio/gibraltar_sons.py --sans-musique        # bruitages seulement
    python audio/gibraltar_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts)
    python audio/gibraltar_sons.py --seulement cascade_grondement --sans-musique
    python audio/gibraltar_sons.py --cache               # minutage du dernier passage (pas d'esbuild)

Sorties : public/blocs/gibraltar/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS, le niveau se règle
au mixage avec gain_db_conseille), src/blocs/gibraltar/sons.json (+ clés "_musique", "_info").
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
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, grain, hp, i_basse, i_nappe,
    i_marimba, i_glock, i_pizz, i_cor, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, mono_st, n2f, nrm,
    p_woodblock, p_tronc, p_shaker, p_doum, p_grosse, p_montee, p_cymbale, poser, reso, reverb, st, tt, bruit_forme, craquer,
)
from hoover_sons import rng, bruit, enrouler, choc, clac, gloup, tink, clic_net  # noqa: E402

GIB = PROJET / "src" / "blocs" / "gibraltar"
DOSSIER_SON = PROJET / "public" / "blocs" / "gibraltar" / "son"
REL_SON = "blocs/gibraltar/son"
CONTROLE = PROJET / "out" / "blocs" / "gibraltar" / "son_controle"
TMP = PROJET / "out" / "blocs" / "gibraltar" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON)
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/gibraltar/timing';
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


# =====================================================================================================
# 2. Ambiances
# =====================================================================================================
def s_vagues_ressac(d=10.0, xf=0.8):
    """Vagues et ressac sur la côte : déferlement qui enfle et reflue (≈ 5 s), écume, clapots. Boucle."""
    return CH.s_houle_nuit(d, xf, 1300, 0.85)


def s_courant_detroit(d=10.0, xf=0.7):
    """Courant puissant du détroit : large écoulement grave, remous et gloups. Boucle."""
    return H.s_fleuve_gronde(d, 1310, False, xf)


def s_mouettes(d=10.0, xf=0.8):
    """Mer légère et groupes de cris de mouettes claires, sur la côte. Boucle."""
    r = rng(1320)
    mer = CH.s_houle_nuit(d, xf, 1321, 0.35) * 0.45
    nm = len(mer)
    L, R = np.zeros(nm + 2 * SR), np.zeros(nm + 2 * SR)
    for tg, nb, f0, pan in ((0.6, 3, 1200, -0.5), (2.9, 2, 1400, 0.5), (4.6, 3, 1100, -0.2), (6.7, 2, 1300, 0.6), (8.1, 3, 1180, 0.1)):
        tc = tg
        for _ in range(nb):
            dd = float(r.uniform(0.35, 0.7))
            H.pan_poser(L, R, CH.mouette(r, dd, f0 * float(r.uniform(0.92, 1.1))), tc, 0.6, pan)
            tc += dd + float(r.uniform(0.08, 0.3))
    cris = reverb(st(enrouler(L, nm), enrouler(R, nm)), irs()["air"], 0.2)[:nm]
    return mer + 0.5 * cris


def s_vent_chaud(d=10.0, xf=0.8):
    """Vent chaud et sec de la Méditerranée en plein soleil, rafales douces. Boucle."""
    D = d + xf
    v = P.vent(D, 1330, 520, sifflets=((380, 520, 0.14),), sable=0.15, rafales=0.3)
    return boucler(v / (np.abs(v).max() + 1e-9), xf)


def s_vapeur_siffle(d=6.0, xf=0.6):
    """Vapeur qui monte et siffle doucement : souffle clair 3-9 kHz qui respire, fin sifflement tremblant, bulles lointaines. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(1340)
    out = []
    for c in range(2):
        x = bruit_forme(D, lambda tm, f: (f > 2500) / (1 + (f / 8500.0) ** 4) * (0.65 + 0.35 * np.sin(2 * np.pi * (1 / 3.0) * tm + 1.3 * c)), 1341 + c)
        sif = P.balayage_reso(rng(1345 + c).standard_normal(n), 5200 + 350 * lent(D, 0.4, 1347 + c), 40)
        out.append(nrm(x) + 0.12 * nrm(sif) * (0.5 + 0.5 * lent(D, 0.5, 1349 + c)))
    y = st(*out)
    gl = np.zeros(n)
    for _ in range(int(D * 1.5)):
        poser(gl, gloup(r, r.uniform(300, 600), 0.07), r.uniform(0, D - 0.1), r.uniform(0.04, 0.12))
    return boucler(y / (np.abs(y).max() + 1e-9) + 0.4 * mono_st(lp(gl, 1500)), xf)


def s_eau_se_retire(d=8.0, xf=0.7):
    """L'eau se retire : deux reflux (période 4 s), souffle qui s'assombrit en s'éloignant, gargouillis et gloups qui s'espacent. Boucle."""
    D = d + xf
    n = int(round(D * SR))

    def g(tm, f, dec=0.0):
        ph = np.mod(tm + dec, 4.0) / 4.0
        amp = np.sin(np.pi * np.clip(ph * 1.05, 0, 1)) ** 1.4
        fc = 2800.0 * (0.11 ** ph)
        return amp * np.exp(-0.5 * (np.log2(f / fc) / 1.1) ** 2) * (f > 40)
    y = st(nrm(bruit_forme(D, lambda tm, f: g(tm, f, 0.0), 1351)), nrm(bruit_forme(D, lambda tm, f: g(tm, f, 0.3), 1352)))
    r = rng(1353)
    gl = np.zeros(n)
    for k in range(int(D * 3.5)):
        u = r.uniform(0, D - 0.15)
        ph = (u % 4.0) / 4.0
        poser(gl, gloup(r, 420 * (1 - 0.6 * ph) * r.uniform(0.7, 1.2), 0.12), u, r.uniform(0.06, 0.2) * (1 - 0.7 * ph))
    return boucler(0.9 * y + 0.5 * mono_st(lp(gl, 1100)), xf)


def s_sel_craque(d=6.0, xf=0.6):
    """Croûte de sel au soleil : petits craquements secs et cristallins éparpillés, tintements de cristaux, souffle chaud très bas. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    r = rng(1360)
    L, R = np.zeros(n + SR), np.zeros(n + SR)
    for _ in range(int(D * 16)):
        m = int(r.uniform(0.0015, 0.005) * SR)
        sn = bp(r.standard_normal(m), r.uniform(2500, 5500), r.uniform(7000, 11000)) * np.hanning(m)
        H.pan_poser(L, R, sn, r.uniform(0, D - 0.02), r.uniform(0.2, 1.0), r.uniform(-0.9, 0.9))
    for _ in range(int(D * 1.3)):
        H.pan_poser(L, R, tink(float(r.uniform(3200, 6800)), 0.04, 0.2, ((1.0, 1.0), (2.3, 0.25)), r), r.uniform(0, D - 0.3), r.uniform(0.1, 0.3), r.uniform(-0.8, 0.8))
    for _ in range(int(D * 0.5)):
        cr = _fin_n(int(0.3 * SR), craquer(r, 0.3, 40, 1800, 5200, (6, 14), 1.0))
        H.pan_poser(L, R, nrm(cr), r.uniform(0, D - 0.4), r.uniform(0.3, 0.6), r.uniform(-0.8, 0.8))
    m = st(enrouler(L, n), enrouler(R, n))
    air = st(bruit(r, n, 100, 700) * 0.04 * (0.6 + 0.4 * lent(D, 0.4, 1361)), bruit(r, n, 100, 700) * 0.04 * (0.6 + 0.4 * lent(D, 0.4, 1362)))
    return boucler(m / (np.abs(m).max() + 1e-9) + air, xf)


def s_port(d=8.0, xf=0.7):
    """Port : clapotis calme contre le quai, barque qui cogne doucement le bois, cordages qui grincent. Boucle."""
    r = rng(1370)
    mer = CH.s_clapotis_calme(d, xf)
    nm = len(mer)
    L, R = np.zeros(nm + 2 * SR), np.zeros(nm + 2 * SR)
    for tk in (0.9, 2.7, 4.6, 6.1):
        H.pan_poser(L, R, nrm(P.clic_bois(r, 260, 420, 0.03, 0.14)), tk + r.uniform(-0.1, 0.1), 0.5, r.uniform(-0.5, 0.5))
    for tc, fa, fb in ((1.6, 380, 520), (5.2, 450, 330)):
        H.pan_poser(L, R, P.corde(r, 1.4, fa, fb, 6, 12) * 0.5, tc, 0.4, r.uniform(-0.6, 0.6))
    ev = reverb(st(enrouler(L, nm), enrouler(R, nm)), irs()["air"], 0.15)[:nm]
    return mer + 0.35 * ev


def s_forage(d=6.0, xf=0.5):
    """Bateau-foreuse : moteur diesel sourd qui halète (9 Hz), tiges qui s'enfoncent (clangs toutes les 1,5 s), grincement de rotation. Boucle."""
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    r = rng(1380)
    out = []
    for c in range(2):
        rc = rng(1381 + c)
        puls = (0.55 + 0.45 * np.sin(2 * np.pi * 9.0 * t + c)) ** 1.5
        mot = sum(a * np.sin(2 * np.pi * 38.0 * k * t + rc.random() * 6) for k, a in ((1, 0.8), (2, 0.9), (3, 0.5), (4, 0.3), (6, 0.15))) * puls
        rot = nrm(reso(rc.standard_normal(n), 520, 14)) * 0.18 * (0.5 + 0.5 * lent(D, 0.5, 1383 + c))
        out.append(0.5 * mot / 2.2 + rot)
    y = st(*out)
    buf = np.zeros(n)
    for tk in np.arange(0.4, D - 0.5, 1.5):
        poser(buf, tink(float(r.uniform(380, 460)), 0.09, 0.5, ((1.0, 1.0), (2.4, 0.5), (4.1, 0.25)), r), tk, 0.55)
        poser(buf, choc(r, 0.4, 0.2, 0.2), tk, 0.3)
    y = y / (np.abs(y).max() + 1e-9) + 0.5 * mono_st(buf)
    return boucler(y, xf)


def _cascade(D, amp, graine):
    """Couches de la cascade : sub 15-90 Hz, rugissement 120-2500 Hz, écume 2-9 kHz ; amp(tm) = enveloppe."""
    out = []
    for c in range(2):
        sub = bruit_forme(D, lambda tm, f: amp(tm) * (f > 14) / (1 + (f / 75.0) ** 2) * (1 + 1.5 * (f < 55)), graine + c)
        roar = bruit_forme(D, lambda tm, f: amp(tm) ** 1.2 * np.exp(-0.5 * (np.log2(f / 650.0) / 1.5) ** 2) * (f > 110), graine + 10 + c)
        hiss = bruit_forme(D, lambda tm, f: amp(tm) ** 1.6 * np.exp(-0.5 * (np.log2(f / 4200.0) / 1.0) ** 2), graine + 20 + c)
        out.append((nrm(sub), nrm(roar), nrm(hiss)))
    return out


def s_cascade_gronde(d=12.0, xf=1.0):
    """GRONDEMENT de cascade énorme, continu : sub qui vibre, rugissement d'eau, écume. Boucle de 12 s."""
    D = d + xf
    couches = _cascade(D, lambda tm: np.ones_like(tm), 1400)
    out = []
    for c, (sub, roar, hiss) in enumerate(couches):
        m1 = 0.85 + 0.15 * lent(D, 0.35, 1430 + c)
        m2 = 0.7 + 0.3 * lent(D, 0.8, 1440 + c)
        out.append(1.0 * sub * m1 + 0.75 * roar * m2 + 0.3 * hiss * (0.6 + 0.4 * lent(D, 1.3, 1450 + c)))
    return boucler(st(*out), xf)


def s_cascade_grondement(d=11.0):
    """GRONDEMENT de cascade énorme et long : sort du silence, enfle 4,5 s, plein, boom grave à 3,6 s, retombe jusqu'à 11 s."""
    def amp(tm):
        mont = np.clip(tm / 4.5, 0, 1) ** 1.8
        return mont * np.clip((d - tm) / 2.5, 0, 1) ** 1.2
    couches = _cascade(d, amp, 1460)
    out = []
    for c, (sub, roar, hiss) in enumerate(couches):
        out.append(1.0 * sub * (0.85 + 0.15 * lent(d, 0.35, 1490 + c)) + 0.75 * roar * (0.7 + 0.3 * lent(d, 0.8, 1495 + c)) + 0.3 * hiss)
    y = st(*out)
    r = rng(1499)
    boom = mono_st(lp(choc(r, 4.0, 1.0, 1.2), 160) * 1.0)
    poser(y, boom, 3.6, 0.5)
    return fondu(y, 0.01, 1.2)


def s_eau_monte(d=8.0):
    """L'eau monte et remplit le bassin : écoulement qui s'épaissit, gloups plus aigus et serrés, clapots (8 s)."""
    n = int(round(d * SR))
    r = rng(1500)

    def g(tm, f):
        p = np.clip(tm / d, 0, 1)
        fc = 260.0 * (2200 / 260.0) ** p
        return (0.15 + 0.85 * p ** 1.1) * np.exp(-0.5 * (np.log2(f / fc) / 1.2) ** 2) * (f > 40)
    y = st(nrm(bruit_forme(d, g, 1501)), nrm(bruit_forme(d, g, 1502)))
    gl = np.zeros(n)
    u = 0.1
    while u < d - 0.3:
        p = u / d
        poser(gl, gloup(r, 150 + 450 * p * r.uniform(0.8, 1.2), 0.13), u, r.uniform(0.1, 0.3) * (0.5 + 0.5 * p))
        u += max(0.05, 0.4 * (1 - 0.85 * p)) * r.uniform(0.6, 1.3)
    return fondu(0.8 * y + 0.5 * mono_st(lp(gl, 1500)), 0.05, 0.8)


# =====================================================================================================
# 3. Bruitages : pierre, roche, Mondo
# =====================================================================================================
def s_bloc_pose(graine, taille=1.0, d=0.7):
    """Un bloc de pierre se pose : « tak » sec et masse grave à 0,0 s, quelques grains qui retombent (0,7 s)."""
    r = rng(graine)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, choc(r, 1.7 * taille, 0.35, 0.65), 0.0, 0.9)
    poser(x, clac(r, 0.75 / taille ** 0.2), 0.0, 0.55)
    for _ in range(7):
        m = int(r.uniform(0.002, 0.006) * SR)
        poser(x, bp(r.standard_normal(m), 1500, 5000) * np.hanning(m), r.uniform(0.04, 0.4), r.uniform(0.1, 0.35))
    return fondu(mono_st(nrm(x)), 0.0003, 0.15)


def s_roche_effondre(d=6.0):
    """La digue de roche s'effondre : craquement sec à 0,0 s, blocs énormes qui s'écrasent (0,3-3,5 s), grondement, poussière (6,0 s)."""
    I = irs()
    r = rng(1520)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    H.pan_poser(L, R, nrm(H.craque_beton(r, 2.4, 1.3)), 0.0, 0.85, 0.0)
    gron = nrm(lp(r.standard_normal(n), 140, 3)) * np.clip(t / 0.9, 0, 1) ** 1.2 * np.clip((d - 0.8 - t) / 2.6, 0, 1) ** 1.2
    H.pan_poser(L, R, gron, 0.0, 1.0, 0.0)
    mid = nrm(lp(r.standard_normal(n), 900, 3)) * np.clip(t / 0.6, 0, 1) * np.clip((d - 0.6 - t) / 2.2, 0, 1)
    H.pan_poser(L, R, mid, 0.0, 0.5, 0.0)
    tk = 0.3
    while tk < 3.6:
        H.pan_poser(L, R, choc(r, float(r.uniform(1.5, 5.0)), 0.8, 0.9), tk, float(r.uniform(0.5, 1.0)), float(r.uniform(-0.8, 0.8)))
        tk += r.exponential(0.2) + 0.06
    pous = nrm(bruit_forme(d, lambda tm, f: (1 / (1 + (f / 2400.0) ** 2)) * (f > 200) * np.exp(-tm / 2.0) * np.clip(tm / 0.3, 0, 1), 1521))[:n] * 0.3
    return fondu(reverb(st(L, R) + mono_st(pous), I["salle"], 0.2)[:n], 0.0005, 0.8)


def s_mondo_siffle(d=3.6):
    """Mondo sifflote en douce : petit air joyeux de huit notes (0,0-3,0 s), souffle léger."""
    r = rng(1530)
    n = int(round(d * SR))
    notes = [(79, 0.26), (76, 0.26), (74, 0.26), (76, 0.26), (79, 0.3), (83, 0.4), (81, 0.3), (79, 0.62)]
    f = np.full(n, 1500.0)
    amp = np.zeros(n)
    t0 = 0.05
    for m, du in notes:
        a, b = int(t0 * SR), int(min(n, (t0 + du) * SR))
        f[a:] = n2f(m)
        seg = np.arange(b - a) / SR
        amp[a:b] = np.clip(seg / 0.025, 0, 1) * np.clip((du - seg) / 0.05, 0, 1)
        t0 += du + 0.03
    ti = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * ti) * (ti > 0.3)
    glis = lp(f * vib, 60, 1)
    ph = 2 * np.pi * np.cumsum(glis) / SR
    y = (np.sin(ph) + 0.1 * np.sin(2 * ph)) * amp
    y += 0.07 * bp(r.standard_normal(n), 1800, 4200) * amp
    return fondu(mono_st(nrm(y)), 0.005, 0.1)


# =====================================================================================================
# 4. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> (module source, plans conseillés)
    "tampon_claque": (P, "S07 tampon « −6 MILLIONS D'ANNÉES » ; S12 tampon « < 2 ANS » (caler 0,0 s sur la pose)"),
    "whoosh_coupe_a": (PS, "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12 (arrivée à 0,34 s)"),
    "whoosh_coupe_b": (PS, "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11, S12->S13 (arrivée à 0,42 s)"),
    "whoosh_recul": (PS, "S05 panoramique, S06 recul sur le bassin ; sommet à 1,3 s"),
    "whoosh_dezoom": (T, "S02 sur « quatorze kilomètres » : le dézoom sur la maquette (caler le sommet, 3,0 s, sur la fin du dézoom)"),
    "tic_compteur_a": (PS, "S02 « 14 KM » ; S04 « −1 M / AN » ; S11 « +10 M / JOUR » (alterner avec b)"),
    "tic_compteur_b": (PS, "S02, S04, S06 « ≈ 1 000 ANS », S11 (alterner avec a)"),
    "tics_roulement_court": (PS, "S04, S06, S08, S11 : roulement court avant l'arrivée du chiffre (caler la FIN sur le chiffre)"),
    "pop_etiquette_a": (C, "S03 étiquettes « vapeur » / « fleuves » ; S10 « × 1 000 AMAZONE »"),
    "pop_etiquette_b": (C, "S08 « + DE 1 KM » ; S03 petites flèches"),
    "mondo_apparait": (PS, "S01, S05, S10, S13 : Mondo surgit à l'écran (pop à 0,26 s)"),
    "blocs_mur_rafale": (H, "S01 sur « mur » : les blocs du mur se posent en rafale de gauche à droite"),
}


def cat_reprise(M, nom):
    mod, plans = REPRIS[nom]
    if nom == "blocs_mur_rafale":
        return (H.s_blocs_clac_rafale, "Les blocs du mur se mettent en place en cascade de gauche à droite (0,0-1,1 s), gros « tonk » final (2,3 s) (repris de la vidéo 7).", plans, "bruitage", {"repere_s": {"debut": 0.0}})
    for cand in (mod, PS, C, H, P, T):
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
        "vagues_ressac": (s_vagues_ressac, "Vagues et ressac sur la côte : déferlement qui enfle et reflue (≈ 5 s), écume, clapots. Boucle de 10 s.", "S01 (dès l'image 0, bas) ; S04 jetée ; S13 en fond", "ambiance", B_),
        "courant_detroit": (s_courant_detroit, "Courant puissant du détroit : écoulement grave large, remous et gloups. Boucle de 10 s.", "S01 sous les vagues, S02 (bas) ; S09 avant la rupture ; S13", "ambiance", B_),
        "mouettes": (s_mouettes, "Mer légère et groupes de cris de mouettes claires. Boucle de 10 s.", "S01 (début), S04 jetée de port, S05 quai de Marseille, S13 fin", "ambiance", B_),
        "vent_chaud": (s_vent_chaud, "Vent chaud et sec de la Méditerranée en plein soleil, rafales douces. Boucle de 10 s.", "S03 soleil ; S05 désert de Marseille ; S06 gouffre ; S07 (bas)", "ambiance", B_),
        "vapeur_siffle": (s_vapeur_siffle, "Vapeur qui monte et siffle doucement : souffle clair, sifflement tremblant, bulles lointaines. Boucle de 6 s.", "S03 sur « s'évapore » (monter quand la vapeur monte)", "ambiance", B_),
        "eau_se_retire": (s_eau_se_retire, "L'eau se retire : reflux qui s'assombrit en s'éloignant (période 4 s), gargouillis qui s'espacent. Boucle de 8 s.", "S04 niveau qui baisse ; S05 « les plages reculent » (fond du plan)", "ambiance", B_),
        "sel_craque": (s_sel_craque, "Croûte de sel au soleil : craquements secs et cristallins, tintements de cristaux, souffle chaud très bas. Boucle de 6 s.", "S06 sur « sel » ; S07 (bas) ; S08 la couche de sel", "ambiance", B_),
        "port": (s_port, "Port : clapotis calme contre le quai, barque qui cogne le bois, cordages qui grincent. Boucle de 8 s.", "S04 la jetée de port ; S05 quai de Marseille", "ambiance", B_),
        "forage": (s_forage, "Bateau-foreuse : moteur diesel sourd qui halète, tiges qui s'enfoncent (clang toutes les 1,5 s), grincement. Boucle de 6 s.", "S08 le bateau-foreuse et la carotte", "ambiance", B_),
        "cascade_gronde": (s_cascade_gronde, "GRONDEMENT de cascade énorme, continu : sub qui vibre, rugissement d'eau, écume. Boucle de 12 s.", "S10 (enchaîner après cascade_grondement) et S11 (bas, qui décroît avec le gain)", "ambiance", B_),
        # --- bruitages longs ---
        "cascade_grondement": (s_cascade_grondement, "GRONDEMENT de cascade énorme et long : sort du silence, enfle 4,5 s, plein, boom grave à 3,6 s, retombe jusqu'à 11 s.", "S10 dès « L'Atlantique » (caler le début 0,0 s sur la coupe vers S10 ; le boom à 3,6 s sur la cascade qui se déchaîne)", "bruitage", {"repere_s": {"debut": 0.0, "boom": 3.6, "plein": 4.5}}),
        "eau_monte": (s_eau_monte, "L'eau monte et remplit le bassin : écoulement qui s'épaissit, gloups plus aigus et serrés (8 s).", "S11 « remontait » ; S12 la maquette qui se remplit (début sur « moins de deux ans »)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "roche_effondre": (s_roche_effondre, "La digue de roche s'effondre : craquement à 0,0 s, blocs énormes qui s'écrasent (0,3-3,5 s), grondement, poussière (6,0 s).", "S09 sur « cédé » (caler 0,0 s sur la rupture)", "bruitage", {"repere_s": {"rupture": 0.0}}),
        # --- bruitages courts ---
        "roche_craque_a": (lambda: H.s_fissure_craque(1540, 2.0), "Craquement de roche : claquement sec à 0,0 s, toc creux, résonance, fissures qui filent (1,3 s). Prise a.", "S09 la digue se fissure (alterner a / b)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "roche_craque_b": (lambda: H.s_fissure_craque(1541, 2.8), "Craquement de roche, prise b (plus grave).", "S09, S10 (alterner)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "fissures_courent": (H.s_fissures_courent, "Les fissures courent le long de la roche (3,2 s).", "S09 « barrière » : le filet d'eau passe, la roche se lézarde", "bruitage", {"repere_s": {"debut": 0.0}}),
        "bloc_pierre_pose_a": (lambda: s_bloc_pose(1550, 1.0), "Un bloc de pierre se pose : « tak » sec et masse grave à 0,0 s, grains qui retombent (0,7 s). Prise a.", "S01 le mur se pose bloc par bloc (alterner a / b / c) ; S13 Mondo retire le dernier bloc", "bruitage", {"repere_s": {"impact": 0.0}}),
        "bloc_pierre_pose_b": (lambda: s_bloc_pose(1551, 1.2), "Bloc de pierre, prise b (plus grave).", "S01, S02 (le mur), S13 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "bloc_pierre_pose_c": (lambda: s_bloc_pose(1552, 0.8), "Bloc de pierre, prise c (plus claire et plus petite).", "S01, S13 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "mondo_siffle": (s_mondo_siffle, "Mondo sifflote en douce un petit air joyeux de huit notes (0,0-3,0 s).", "S13 quand il retire le dernier bloc (début à son premier geste)", "bruitage", {"repere_s": {"debut": 0.0}}),
    }
    for nom in REPRIS:
        cat[nom] = cat_reprise(M, nom)
    return cat


GROUPES = [("bloc_pierre_pose_a", "bloc_pierre_pose_b", "bloc_pierre_pose_c"), ("roche_craque_a", "roche_craque_b"),
           ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b")]


# =====================================================================================================
# 5. La musique
# =====================================================================================================
ACC = {   # nom -> (basse MIDI, nappe, arpège)
    "C": (36, [55, 60, 64, 67], [60, 64, 67, 72]),
    "Am": (33, [57, 60, 64, 69], [57, 60, 64, 69]),
    "F": (41, [53, 57, 60, 65], [60, 65, 69, 72]),
    "G": (43, [55, 59, 62, 67], [62, 67, 71, 74]),
    "Dm": (38, [53, 57, 62, 65], [62, 65, 69, 74]),
    "Em": (40, [55, 59, 64, 67], [64, 67, 71, 76]),
    "Cmaj9": (36, [55, 59, 64, 67, 74], [64, 67, 71, 74]),
    "Fmaj7": (41, [53, 57, 60, 64], [60, 64, 69, 72]),
    "Cm": (36, [55, 60, 63, 67], [60, 63, 67, 72]),
    "Ab": (44, [56, 60, 63, 68], [60, 63, 68, 72]),
    "Eb": (39, [55, 58, 63, 67], [63, 67, 70, 75]),
    "Bb": (46, [58, 62, 65, 70], [62, 65, 70, 74]),
    "Fm": (41, [56, 60, 65, 68], [60, 65, 68, 72]),
}


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue).

    A  (S01-S04)  : léger et curieux, marimba et pizzicati en do / la mineur, 108 bpm, clins sur « mur », « robinet », « s'évapore », « baisse ».
    B  (S05-S06)  : suspense qui monte sur le vide : nappe sombre, bourdon grave, cœur qui bat de plus en plus vite, montée de bruit,
                    puis COUPE NETTE (silence) un peu avant L07.
    SIL           : silence complet de la fin du suspense jusqu'à la fin du mot « arrivé » de L07 (« c'est déjà arrivé »).
    C  (fin L07-S09) : mystère ancien (S07), pizzicati curieux de géologues (S08), tension qui monte (S09) jusqu'à « cédé ».
    D  (S10)      : ÉPIQUE sur la cascade : cors en do mineur, timbales, cymbale, nappe large.
    E  (S11-S12)  : l'épique retombe et se rassure, la nappe passe en majeur, glockenspiel qui monte avec l'eau ;
    F  (S13)      : apaisé, marimba doux, note finale tenue jusqu'à la fin de marque et éteinte par un fondu de 0,7 s.
    """
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = rng(13013)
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

    def pizz(S, m, t0, vel, g=0.18, pan=0.1, envoi=0.3):
        S["melodie"].poser(i_pizz(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def glock(S, m, t0, vel, g=0.1, pan=0.4):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def cor(S, m, t0, dur, vel, g=0.12, pan=0.0):
        S["melodie"].poser(i_cor(n2f(m), vel, dur, r), t0, g, pan, 0.4)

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

    def doum(S, t0, vel, g=0.1, f0=58.0):
        S["percussions"].poser(p_doum(hv(vel), r, f0), t0, g, 0.0, 0.1)

    def grosse(S, t0, vel, g=0.12, f0=48.0):
        S["percussions"].poser(p_grosse(hv(vel), r, f0), t0, g, 0.0, 0.15)

    def grille(t0, t1, bpm):
        nb = max(8, int(round((t1 - t0) / (30.0 / bpm) / 8)) * 8)
        return nb, (t1 - t0) / nb

    # ---- repères de la voix ----
    t_sil_a = s["S07"][0] - 0.7                      # début du silence (cœur du suspense coupé net)
    t_arr = mt("L07", "arrivé", 0, True, s["S07"][0] + 2.0)  # fin du mot « arrivé »
    t_s10 = s["S10"][0]
    t_ced = mt("L09", "cédé", 0, False, t_s10 - 1.0)
    info["trous"].append({"debut_s": round(t_sil_a, 3), "fin_s": round(t_arr, 3), "note": "silence avant « c'est déjà arrivé » (L07), jusqu'à la fin du mot « arrivé »"})

    # =============== A : S01-S04, léger et curieux ===============
    SA = section("A")
    a0, a1 = 0.0, s["S05"][0]
    nb, bb = grille(a0 + 0.3, a1, 108)
    prog = ["C", "Am", "F", "G"]
    motif = (0, 2, 1, 3, 2, 1, 3, 2)
    for k in range(nb):
        tk = a0 + 0.3 + k * bb
        bm, nap, arp = ACC[prog[(k // 8) % 4]]
        if k % 8 == 0:
            pad(SA, nap, tk, tk + 8 * bb, 0.16, 1100, 0.5, 0.6)
            basse(SA, bm, tk, 0.5, 3.2 * bb, 0.28)
        if k % 8 == 4:
            basse(SA, bm + 7, tk, 0.38, 1.4 * bb, 0.2)
        if k % 2 == 0:
            if (k // 8) % 2 == 0:
                mari(SA, arp[motif[k % 8]] + (12 if k % 16 >= 12 else 0), tk, 0.5, 0.16)
            else:
                pizz(SA, arp[motif[k % 8]] + (12 if k % 16 >= 12 else 0), tk, 0.5, 0.2)
        elif r.random() < 0.35:
            pizz(SA, arp[motif[k % 8]], tk, 0.38, 0.14)
        if k % 4 == 0:
            tronc(SA, tk, 0.5 if k % 8 == 0 else 0.38, 0.05)
        if k % 4 == 2:
            wood(SA, tk, 0.45, 0.05, aigu=(k % 8 == 6))
        shake(SA, tk + 0.5 * bb, 0.3, 0.035)
    t_mur = mt("L01", "mur")
    for j, m in enumerate((72, 76, 79, 84)):
        mari(SA, m, t_mur + 0.11 * j, 0.62, 0.16)
    fort("mur", t_mur, "S01 « mur » : petit arpège de marimba qui monte")
    t_rob = mt("L02", "robinet", 0, False, s["S02"][0] + 3.0)
    glock(SA, 91, t_rob, 0.5, 0.1)
    glock(SA, 96, t_rob + 0.12, 0.45, 0.08)
    fort("robinet", t_rob, "S02 « robinet » : deux notes de glockenspiel")
    t_ev = mt("L03", "évapore", 0, False, s["S03"][0] + 2.0)
    for j, m in enumerate((84, 88, 91, 96)):
        glock(SA, m, t_ev + 0.1 * j, 0.42, 0.07)
    fort("évapore", t_ev, "S03 « s'évapore » : glockenspiel qui monte comme la vapeur")
    t_bai = mt("L04", "baisse", 0, False, s["S04"][0] + 2.0)
    for j, m in enumerate((79, 76, 72)):
        pizz(SA, m, t_bai + 0.18 * j, 0.5, 0.2)
    fort("baisse", t_bai, "S04 « baisse » : trois pizzicati qui descendent")

    # =============== B : S05-S06, suspense sur le vide ===============
    SB = section("B")
    b0, b1 = s["S05"][0], t_sil_a
    mid = s["S06"][0]
    pad(SB, [45, 52, 57, 60], b0, mid + 0.5, 0.2, 700, 1.2, 0.8)
    basse(SB, 33, b0, 0.5, mid - b0, 0.28)
    for k, m in enumerate((69, 72, 76, 72, 69, 67, 69, 64)):
        pizz(SB, m, b0 + 0.3 + k * 0.55 * (mid - b0) / 4.4, 0.4 - 0.02 * k, 0.17, envoi=0.4)
    t_mont = mt("L05", "montagnes", 0, False, b0 + 3.0)
    for j, m in enumerate((64, 62, 59)):
        mari(SB, m, t_mont + 0.2 * j, 0.5, 0.14, envoi=0.45)
    fort("montagnes", t_mont, "S05 « montagnes » : trois notes de marimba qui plongent")
    pad(SB, [38, 45, 50, 53, 57], mid, b1 + 0.4, 0.26, 600, 0.8, 0.3)
    pad(SB, [57, 58, 62, 66], mid + 1.0, b1 + 0.4, 0.10, 1600, 1.8, 0.3)       # accord tendu
    basse(SB, 26, mid, 0.6, b1 - mid + 0.3, 0.3)
    tc = mid + 0.2
    bpm_c = 56.0
    while tc < b1 - 0.1:
        p = (tc - mid) / max(1.0, b1 - mid)
        doum(SB, tc, 0.45 + 0.4 * p, 0.10 + 0.04 * p)
        doum(SB, tc + 0.18 * (60.0 / bpm_c), 0.3 + 0.3 * p, 0.06 + 0.03 * p, 52.0)
        bpm_c = 56.0 + 64.0 * p ** 1.3
        tc += 60.0 / bpm_c
    t_gouf = mt("L06", "gouffre", 0, False, mid + 2.0)
    for j, m in enumerate((81, 77, 74)):
        glock(SB, m, t_gouf + 0.35 * j, 0.5, 0.09, 0.2 + 0.2 * j)
    fort("gouffre", t_gouf, "S06 « gouffre » : trois notes de glockenspiel lointain qui tombent")
    tm0 = max(mid + 1.0, b1 - 3.2)
    SB["percussions"].poser(p_montee(max(0.6, b1 - tm0), 13020), tm0, 0.07, 0.0, 0.25)
    for j in range(6):                                                         # tremolo de pizz qui s'accélère
        pizz(SB, 57 + (0, 3, 0, 3, 6, 3)[j], b1 - 1.6 + j * (0.28 - 0.035 * j), 0.5 + 0.06 * j, 0.14)
    grosse(SB, b1 - 0.35, 0.6, 0.12, 42.0)
    fort("silence", t_sil_a, "S06 fin : la musique se coupe net, silence jusqu'à la fin de « arrivé »")

    # =============== C : après « arrivé » -> S09, mystère, curiosité, tension ===============
    SC = section("C")
    c0, c1 = t_arr, t_s10
    t_mil = mt("L07", "millions", 0, False, c0 + 1.5)
    pad(SC, [38, 45, 50, 57], c0 - 0.1, s["S08"][0] + 1.0, 0.22, 500, 0.4, 1.2)
    basse(SC, 26, c0, 0.5, 3.0, 0.28)
    grosse(SC, c0 + 0.02, 0.6, 0.14, 44.0)
    for j, m in enumerate((62, 57, 53)):
        glock(SC, m + 24, t_mil + 0.3 * j, 0.45, 0.09, -0.3 + 0.3 * j)
    fort("arrivé", c0, "S07 fin de « arrivé » : coup grave, la musique revient dans l'ancien")
    e0 = s["S08"][0]
    nb, bb = grille(e0, s["S09"][0], 88)
    for k in range(nb):
        tk = e0 + k * bb
        bm, nap, arp = ACC[("Dm", "Am", "F", "Em")[(k // 8) % 4]]
        if k % 8 == 0:
            pad(SC, nap, tk, tk + 8 * bb, 0.17, 900, 0.7, 0.8)
            basse(SC, bm, tk, 0.45, 3.0 * bb, 0.26)
        if k % 2 == 0:
            pizz(SC, arp[(0, 2, 1, 3)[(k // 2) % 4]], tk, 0.45, 0.2)
        if k % 4 == 0:
            tronc(SC, tk, 0.4, 0.045)
        if k % 8 == 6:
            mari(SC, arp[3] + 12, tk, 0.4, 0.12)
    t_sal = mt("L08", "sel", 0, False, e0 + 2.0)
    t_km = mt("L08", "kilomètre", 0, False, s["S09"][0] - 1.0)
    for j, m in enumerate((72, 76, 79)):
        glock(SC, m + 12, t_sal + 0.12 * j, 0.45, 0.08)
    fort("sel", t_sal, "S08 « sel » : trois notes de glockenspiel (la couche blanche)")
    mari(SC, 50, t_km, 0.6, 0.2)
    mari(SC, 57, t_km, 0.5, 0.14)
    fort("kilomètre", t_km, "S08 « kilomètre » : sol grave de marimba, le poids de la couche")
    g0 = s["S09"][0]
    pad(SC, [38, 45, 51, 57], g0, t_ced + 0.3, 0.22, 900, 0.5, 0.3)
    pad(SC, [56, 59, 62, 66], g0 + 0.5, t_ced + 0.3, 0.13, 1800, 1.5, 0.3)
    basse(SC, 26, g0, 0.55, t_ced - g0 + 0.3, 0.3)
    tc = g0 + 0.2
    while tc < t_ced - 0.05:
        p = (tc - g0) / max(1.0, t_ced - g0)
        doum(SC, tc, 0.5 + 0.4 * p, 0.10 + 0.05 * p)
        tc += 0.62 - 0.38 * p
    SC["percussions"].poser(p_montee(max(0.6, min(3.0, t_ced - g0)), 13030), max(g0, t_ced - 3.0), 0.09, 0.0, 0.25)
    grosse(SC, t_ced, 0.85, 0.16, 40.0)
    fort("cédé", t_ced, "S09 « cédé » : grosse caisse, la montée de tension s'arrête net")

    # =============== D : S10, ÉPIQUE sur la cascade ===============
    SD = section("D")
    d0, d1 = t_s10, s["S11"][0]
    t_amaz = mt("L10", "Amazone", 0, False, d0 + 3.0)
    SD["percussions"].poser(p_cymbale(r, 3.2, 0.9), d0, 0.08, 0.0, 0.3)
    grosse(SD, d0, 1.0, 0.2, 44.0)
    pad(SD, [43, 48, 55, 60, 63, 67, 72], d0, d1 + 1.5, 0.3, 3200, 0.2, 1.5)
    nb, bb = grille(d0, d1, 92)
    for k in range(nb):
        tk = d0 + k * bb
        bm, nap, arp = ACC[("Cm", "Ab", "Eb", "Bb")[(k // 8) % 4]]
        if k % 8 == 0:
            basse(SD, bm, tk, 0.8, 3.6 * bb, 0.34)
            for j, m in enumerate((arp[0], arp[2], arp[3])):
                cor(SD, m, tk, 7 * bb, 0.8, 0.11, pan=(-0.3, 0.0, 0.3)[j])
            cor(SD, (arp[3] if (k // 8) % 2 == 0 else arp[2]) + 12, tk + 2 * bb, 5 * bb, 0.85, 0.10, 0.1)
        if k % 2 == 0:
            doum(SD, tk, 0.9 if k % 8 == 0 else 0.6, 0.14 if k % 8 == 0 else 0.09, 52.0)
        if k % 4 == 3:
            tronc(SD, tk, 0.6, 0.06, 150.0)
        if k % 2 == 1:
            shake(SD, tk, 0.4, 0.05)
    SD["percussions"].poser(p_montee(2.0, 13040), max(d0 + 0.5, t_amaz - 2.0), 0.06, 0.0, 0.2)
    grosse(SD, t_amaz, 0.9, 0.17, 42.0)
    for j, m in enumerate((79, 84, 87, 91)):
        cor(SD, m, t_amaz + 0.12 * j, 1.2, 0.85, 0.08, 0.0)
    fort("cascade", d0, "S10 : cymbale et grosse caisse, cors en do mineur, timbales — l'épique")
    fort("Amazone", t_amaz, "S10 « Amazone » : grosse caisse et cors en fanfare montante")

    # =============== E : S11-S12, retombée puis l'eau remonte ===============
    SE = section("E")
    f0, f1 = s["S11"][0], s["S12"][0]
    t_met = mt("L11", "dix", 0, False, f0 + 1.5)
    pad(SE, ACC["Cm"][1], f0 - 0.1, f1 + 0.3, 0.2, 1500, 1.0, 1.0)
    basse(SE, 36, f0, 0.55, f1 - f0, 0.28)
    nb, bb = grille(f0, f1, 80)
    for k in range(nb):
        tk = f0 + k * bb
        bm, nap, arp = ACC[("Cm", "Ab", "Fm", "G")[(k // 8) % 4]]
        if k % 8 == 0:
            cor(SE, arp[0] + 12, tk, 6 * bb, 0.6, 0.09)
        if k % 2 == 0:
            mari(SE, arp[(0, 1, 2, 3)[(k // 2) % 4]], tk, 0.42, 0.14)
        if k % 4 == 0:
            doum(SE, tk, 0.6, 0.08, 52.0)
    fort("dix mètres", t_met, "S11 « dix mètres » : l'épique retombe en marimba grave et timbale")
    h0, h1 = f1, s["S13"][0]
    pad(SE, ACC["Fmaj7"][1], h0 - 0.1, h1 + 0.6, 0.22, 1800, 0.8, 1.0)
    pad(SE, ACC["Cmaj9"][1], h0 + (h1 - h0) * 0.5, h1 + 0.6, 0.18, 2200, 1.2, 1.0)
    basse(SE, 41, h0, 0.5, (h1 - h0) * 0.5, 0.24)
    basse(SE, 36, h0 + (h1 - h0) * 0.5, 0.5, (h1 - h0) * 0.5 + 0.2, 0.26)
    gam = (60, 64, 67, 69, 72, 76, 79, 81, 84, 88)
    for j in range(len(gam)):
        tj = h0 + 0.4 + j * (h1 - h0 - 0.8) / len(gam)
        glock(SE, gam[j], tj, 0.4 + 0.03 * j, 0.09)
        if j % 2 == 0:
            mari(SE, gam[j] - 12, tj, 0.4, 0.13, envoi=0.4)
    t_pl = mt("L12", "pleine", 0, False, h1 - 1.0)
    fort("pleine", t_pl, "S12 « pleine » : le glockenspiel arrive au sommet, do majeur 9")

    # =============== F : S13, apaisé, note finale ===============
    q0 = s["S13"][0]
    t_dis = mt("L13", "disparaître", 0, False, T_FIN - 1.2)
    SF = section("F")
    pad(SF, ACC["C"][1], q0, T_FIN + 0.3, 0.2, 800, 1.0, 0.8)
    pad(SF, ACC["Cmaj9"][1], t_dis - 0.3, T_FIN + 0.6, 0.24, 1200, 0.5, 1.4)
    basse(SF, 36, q0 + 0.2, 0.45, T_FIN - q0, 0.22)
    pas_q = (t_dis - q0) / 8.0
    for j, m in enumerate((72, 69, 67, 69, 72, 76, 74, 72)):
        mari(SF, m, q0 + 0.3 + j * pas_q * 0.95, 0.36 - 0.008 * j, 0.14, envoi=0.45)
    mari(SF, 72, t_dis, 0.55, 0.2, envoi=0.5)
    mari(SF, 79, t_dis + 0.4, 0.45, 0.16, envoi=0.5)
    mari(SF, 76, t_dis + 0.8, 0.4, 0.14, envoi=0.5)
    fort("disparaître", t_dis, "S13 « disparaître » : note chaude finale, do majeur 9 qui se pose et reste")

    # =============== Rendu ===============
    t = np.arange(n) / SR
    fin = np.clip((T_FIN - t) / 0.7, 0, 1) ** 1.5
    # silence : coupe douce (0,25 s) qui finit à t_sil_a, rien jusqu'à la fin du mot « arrivé »
    dip = np.where(t < t_sil_a - 0.25, 1.0, np.cos(0.5 * np.pi * np.clip((t - (t_sil_a - 0.25)) / 0.25, 0, 1)) ** 2)
    dip = np.where(t >= t_arr - 0.02, 1.0, dip)
    ir_sec = {"A": I["salle"], "B": I["studio"], "C": I["salle"], "D": I["fosse"], "E": I["salle"], "F": I["salle"]}
    EQ = {k_: {"percussions": 26.0, "basse": 4.0, "melodie": 10.0, "nappe": -8.0} for k_ in "ABCDEF"}
    CIBLE = {"A": -23.5, "B": -24.0, "C": -25.0, "D": -20.5, "E": -24.0, "F": -26.0}
    bornes = [("A", "S01-S04 : léger et curieux", (a0, a1), "marimba et pizzicati (do / la mineur / fa / sol), 108 bpm"),
              ("B", "S05-S06 : suspense sur le vide", (b0, t_sil_a), "bourdon grave, cœur qui bat de plus en plus vite, montée, coupe nette avant L07"),
              ("C", "S07-S09 : mystère, géologues, tension", (c0, c1), "après « arrivé » : coup grave, pizzicati curieux, tension jusqu'à « cédé »"),
              ("D", "S10 : épique sur la cascade", (d0, d1), "cors en do mineur, grosse caisse, cymbale, nappe large"),
              ("E", "S11-S12 : retombée puis l'eau remonte", (f0, h1), "marimba grave, nappe qui passe en majeur, glockenspiel qui monte"),
              ("F", "S13 : apaisé", (q0, T_FIN), "marimba doux, note finale tenue jusqu'à la fin de marque")]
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
        mix_s = sum(rendu[nom].values()) * (fin * dip)[:, None]
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 14.0))
        gains[nom] = round(gdb, 1)
        for kst in STEMS:
            stems[kst] += rendu[nom][kst] * 10 ** (gdb / 20) * (fin * dip)[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.4 * lp(stems["percussions"], 90, 2)
    for nom, titre, (a, b_), note in bornes:
        info["sections"].append({"nom": nom, "plan": titre.split(" : ")[0], "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    info["silence"] = {"debut_s": round(t_sil_a, 3), "fin_s": round(t_arr, 3), "debut_image": int(round(t_sil_a * FPS)), "fin_image": int(round(t_arr * FPS))}
    info["tempos_bpm"] = {"A": 108, "B_coeur": "56 -> 120", "S08": 88, "S10": 92, "S11": 80}
    return stems, info


# =====================================================================================================
# 6. Principal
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
    chemin_json = GIB / "sons.json"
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
            "tonalite": "do majeur / la mineur (S01-S04), la mineur sombre (S05-S06), ré mineur (S07-S08), do mineur (S10-S11), do majeur 9 (S12-S13)",
            "tempos_bpm": info["tempos_bpm"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "trous_de_silence": info["trous"], "silence": info["silence"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "SILENCE : la musique est coupée (fondu 0,25 s) de silence.debut_image à silence.fin_image (fin du mot « arrivé » de L07) ; elle reprend alors par un coup grave. "
                    "La note finale tient jusqu'à la fin de marque, où un fondu de 0,7 s l'éteint (rien à couper au mixage ; repère _coupe_musique = FIN_MARQUE.from). "
                    "Toujours en sourdine sous la voix, sauf S10 (épique, un peu plus présente) : gain_db_conseille ≈ -26 LUFS. Si timing.ts change : python audio/gibraltar_sons.py --seulement musique.",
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
    desc_stems = {"percussions": "woodblocks, troncs, shaker, battement grave, timbales, cymbale",
                  "basse": "basse ronde (do, la, ré, fa, sol) et bourdon grave",
                  "melodie": "marimba, pizzicati, glockenspiel et cors",
                  "nappe": "nappe tenue : sombre sur le vide, large sur la cascade, chaude sur la fin"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo (légère et curieuse ; suspense qui monte sur le vide S05-S06 ; SILENCE avant « c'est déjà arrivé » ; mystère et tension S07-S09 ; épique sur la cascade S10 ; l'eau remonte S11-S12 ; apaisée S13), composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, le silence et les temps forts.",
        "plans": "S01 à S13 (muette de _musique.silence.debut_image à .fin_image ; éteinte à la fin de marque)", "categorie": "musique",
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
    sortie["_info"] = {"genere_par": "audio/gibraltar_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (bloc a-b-c, roche a-b, tic a-b, whoosh a-b, pop a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (tics_roulement_court) : image = image d'arrivée - round(duree_s * 30)",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C3: Cue[] = [{ id: 'c3_rupture', image: motDe('L09', 'cédé') - im(sons.roche_effondre.repere_s.rupture), son: 'roche_effondre' }];",
                       "regeneration": "python audio/gibraltar_sons.py --seulement musique   (après un changement de timing.ts)"}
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
