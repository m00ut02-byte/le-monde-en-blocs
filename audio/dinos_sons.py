"""Bibliothèque sonore + musique de la vidéo 16 « Et si tu étais téléporté chez les dinosaures ? » (série ET SI… ?, 12 plans).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : rien n'est téléchargé, aucun service payant. Réutilise les sons déjà
faits (feu qui crépite, grillons, moustiques, brise, bulles, froissement de fronde, whoosh de coupe, pops d'étiquettes, Mondo) en les
important de leurs modules, et fabrique les sons du Crétacé (éclair de téléportation, forêt, T-rex lointain et grondement final, raptor, lézard,
rivière, crocodile, chute, archet, feu qui prend, gamelle, troupeau, tampon TOXIQUE, larve, jingle...). La musique « aventure légère » est la
composition de la vidéo 14 (`maison_sons.composer_musique`) réutilisée avec d'autres ancres (voir `composer_musique_dinos`) : marimba et
percussions de bois, SUSPENSE (mineur + battement de tambour) sur S03, S05 et S12, RELANCE sur chaque « Priorité » (L02, L04, L07, L09),
fin chaleureuse sur « ailleurs » puis coupe à la fin de marque.

Relancer (depuis la racine du projet) :
    python audio/dinos_sons.py                       # tout (bruitages + musique + contrôles)
    python audio/dinos_sons.py --sans-musique        # bruitages seulement
    python audio/dinos_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts), SANS --cache
    python audio/dinos_sons.py --seulement croco_gerbe,trex_pas --sans-musique
    python audio/dinos_sons.py --cache               # minutage du dernier passage (sans esbuild) ; JAMAIS après un changement de timing.ts

Sorties : public/blocs/dinos/son/*.wav (48 kHz, 16 bits, stéréo, crête vraie des bruitages à -1 dBFS), src/blocs/dinos/sons.json
(+ "_musique", "_info"), contrôles dans out/blocs/dinos/son_controle/.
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

TOI = PROJET / "src" / "blocs" / "dinos"
DOSSIER_SON = PROJET / "public" / "blocs" / "dinos" / "son"
REL_SON = "blocs/dinos/son"
CONTROLE = PROJET / "out" / "blocs" / "dinos" / "son_controle"
TMP = PROJET / "out" / "blocs" / "dinos" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts -> JSON). Pas de repli silencieux sur le cache : une extraction qui échoue ARRÊTE le script.
# =====================================================================================================
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/dinos/timing';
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
# 2. Sons nouveaux du Crétacé (synthèse locale, déterministe)
# =====================================================================================================
import barrage_sons as BA  # noqa: E402
import tunnel_sons as TU  # noqa: E402
import gibraltar_sons as GI  # noqa: E402
import termites_sons as TE  # noqa: E402
import toilettes_sons as TO  # noqa: E402
P.DOSSIER_SON = DOSSIER_SON


def _pas_lourd(r, taille, f_sub=58.0, d=1.2):
    """Un pas de géant : boum sous-grave, choc de terre, froissement de fougères."""
    t = tt(d)
    sub = np.sin(2 * np.pi * np.cumsum(f_sub * (1 + 0.7 * np.exp(-t / 0.05))) / SR) * env_exp(t, 0.004, 0.16 * taille ** 0.4)
    y = sub * 0.9 + choc(r, taille, 0.9, d) * 0.7
    y += bruit(r, len(t), 700, 3800) * env_exp(t, 0.003, 0.12) * 0.25
    return nrm(y)


def s_eclair_teleport(d=2.6):
    """Éclair de téléportation : montée aiguë qui se charge (0,0-0,5 s), COUP électrique à 0,5 s (zap + boum), arcs crépitants qui s'éteignent, scintillement (2,6 s)."""
    r = rng(9001)
    n = int(round(d * SR))
    t = tt(d)
    ch = np.clip(t / 0.5, 0, 1)
    whine = np.sin(2 * np.pi * np.cumsum(260 + 3600 * ch ** 2.2) / SR) * ch ** 2 * (t < 0.52) * 0.5
    souffle = bruit(r, n, 400, 6000) * ch ** 2.5 * (t < 0.52) * 0.6
    x = whine + souffle
    zap = bruit(r, n, 1500, 9000) * env_exp(np.maximum(t - 0.5, 0), 0.0004, 0.16) * (t >= 0.5)
    x += 1.0 * zap
    arcs = bruit(r, n, 1800, 8500) * (lent(d, 22, 9002) > 0.55) * np.exp(-np.maximum(t - 0.5, 0) / 0.55) * (t >= 0.5)
    x += 0.7 * arcs
    boum = np.zeros(n)
    poser(boum, choc(r, 3.2, 0.5, 0.9), 0.5, 1.0)
    poser(boum, np.sin(2 * np.pi * np.cumsum(70 * (1 + 0.8 * np.exp(-tt(1.0) / 0.12))) / SR) * env_exp(tt(1.0), 0.003, 0.3), 0.5, 0.9)
    x += boum
    for k in range(9):
        poser(x, nrm(tink(float(r.uniform(2400, 5200)), float(r.uniform(0.08, 0.3)), r=r)), 0.6 + 0.2 * k + float(r.uniform(0, 0.1)), 0.14 * (1 - 0.08 * k))
    return _sortie_mono(x, "salle", 0.14, 0.0003, 0.5)


def s_ambiance_foret(d=12.0, xf=0.8):
    """Forêt du Crétacé : souffle chaud et humide, insectes qui grésillent (3-6 kHz), cris lointains étranges (hululements graves, bramements rauques), AUCUN chant d'oiseau moderne. Boucle de 12 s."""
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        r = rng(9010 + c)
        base = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 260.0) / 1.6) ** 2), 9012 + c))[:n] * (0.5 + 0.5 * lent(D, 0.4, 9014 + c)) * 0.5
        ins = np.zeros(n)
        for k in range(5):
            fm = float(r.uniform(28, 75))
            porte = nrm(bp(r.standard_normal(n), float(r.uniform(2800, 5600)), float(r.uniform(6200, 7600)), 3))
            gate = (0.5 + 0.5 * np.sin(2 * np.pi * fm * t + k)) ** 2 * np.clip((lent(D, 0.5, 9020 + 10 * c + k) - 0.35) * 3, 0, 1)
            ins += porte * gate * 0.5
        cris = np.zeros(n)
        for j in range(4):
            t0 = float(r.uniform(0.8, D - 3.0))
            dur = float(r.uniform(0.9, 1.6))
            m = int(dur * SR)
            tt_ = np.arange(m) / SR
            if j % 2 == 0:   # hululement grave qui glisse
                f = float(r.uniform(260, 420)) * (1 + 0.35 * np.sin(np.pi * tt_ / dur)) * (1 + 0.03 * np.sin(2 * np.pi * 5 * tt_))
                ph = 2 * np.pi * np.cumsum(f) / SR
                y = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
            else:            # bramement rauque
                f = float(r.uniform(110, 170)) * (1 - 0.35 * tt_ / dur)
                ph = 2 * np.pi * np.cumsum(f) / SR
                y = sum(np.sin(k_ * ph) / k_ for k_ in range(1, 12)) * (1 + 0.5 * np.sin(2 * np.pi * 28 * tt_))
                y = reso(y, 700, 3) * 0.6 + lp(y, 1500) * 0.4
            y = nrm(lp(y, 2000)) * np.sin(np.pi * tt_ / dur) ** 1.5
            poser(cris, y, t0, 1.0)
        out.append(base + 0.55 * ins + 0.22 * cris)
    y = st(*out)
    return boucler(y / (np.abs(y).max() + 1e-9), xf)


def s_rugissement_lointain(d=4.0):
    """Rugissement lointain du T-rex (L01) : attaque rauque à 0,25 s, grognement qui monte puis s'étire en grondement (0,25-2,6 s), écho de vallée. Étouffé : il est loin."""
    r = rng(9030)
    n = int(round(d * SR))
    t = tt(d)
    tr = np.clip((t - 0.25) / 2.3, 0, 1)
    f0 = (75 + 70 * np.sin(np.pi * np.clip(tr * 1.1, 0, 1)) ** 0.8) * (1 + 0.04 * np.sin(2 * np.pi * 7 * t))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    src = sum(np.sin(k * ph + k) / k ** 0.9 for k in range(1, 30))
    src *= 1 + 0.6 * np.sin(2 * np.pi * 22 * t)
    src += 0.7 * bruit(r, n, 150, 2500) * (0.6 + 0.4 * lent(d, 14, 9031))
    y = reso(src, 420, 2.5) + 0.6 * reso(src, 950, 3) + 0.4 * lp(src, 300)
    env = np.clip((t - 0.25) / 0.12, 0, 1) * np.sin(np.pi * np.clip(tr, 0, 1)) ** 0.6 * (t > 0.25)
    y = np.tanh(2.2 * nrm(y)) * env
    y = lp(y, 1600)
    return _sortie_mono(nrm(y) * 0.9, "salle", 0.4, 0.001, 0.8)


def s_grondement_final(d=5.0):
    """Grondement grave final (S12) : tout le sol vibre, grognement sous-grave (40-70 Hz) qui enfle de 0,0 à 2,8 s, souffle rauque d'un animal énorme tout près, retombée. Menaçant mais sourd."""
    r = rng(9040)
    n = int(round(d * SR))
    t = tt(d)
    env = np.sin(np.pi * np.clip(t / 4.2, 0, 1)) ** 1.3 * np.clip(t / 0.6, 0, 1)
    f0 = (46 + 18 * np.sin(np.pi * np.clip(t / 3.0, 0, 1))) * (1 + 0.05 * np.sin(2 * np.pi * 5.5 * t))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    sub = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 9)) * (1 + 0.5 * np.sin(2 * np.pi * 19 * t))
    gr = reso(sub, 180, 2) * 0.8 + lp(sub, 140)
    hiss = bruit(r, n, 200, 1800) * (0.5 + 0.5 * lent(d, 9, 9041)) * np.clip((t - 1.0) / 1.2, 0, 1) * np.sin(np.pi * np.clip(t / 4.5, 0, 1)) * 0.35
    y = np.tanh(1.5 * nrm(gr)) * env + hiss
    return _sortie_mono(nrm(lp(y, 900)), "salle", 0.2, 0.002, 0.6)


def s_trex_pas(d=3.4):
    """Deux pas géants du T-rex : boum sous-grave et sol qui tremble à 0,15 s puis à 1,55 s (le second plus proche), craquements de branches, tintement de petits objets."""
    r = rng(9050)
    x = np.zeros(int(round(d * SR)))
    poser(x, _pas_lourd(r, 5.0, 48.0, 1.6), 0.15, 0.9)
    poser(x, _pas_lourd(r, 7.5, 42.0, 1.6), 1.55, 1.0)
    for tk in (0.22, 1.62):
        poser(x, nrm(P.craquer(r, 0.6, 40, 400, 3000)) * 0.3, tk, 0.5)
    return _sortie_mono(x, "salle", 0.2, 0.001, 0.5)


def s_raptor_feule(d=1.7):
    """Feulement du raptor : trois « kek » secs (0,0 / 0,16 / 0,3 s), souffle sifflant (0,5-1,1 s), petit cri aigu qui monte (1,0-1,5 s)."""
    r = rng(9060)
    x = np.zeros(int(round(d * SR)))
    for k, tk in enumerate((0.0, 0.16, 0.3)):
        m = int(0.07 * SR)
        y = reso(r.standard_normal(m), 1400 + 250 * k, 6) + reso(r.standard_normal(m), 2700, 8) * 0.6
        poser(x, nrm(y) * np.exp(-tt(0.07) / 0.02), tk, 0.8)
    t = tt(0.7)
    poser(x, nrm(bp(r.standard_normal(len(t)), 3000, 9000)) * np.sin(np.pi * t / 0.7) ** 1.2, 0.5, 0.45)
    t = tt(0.5)
    f = 1500 + 1700 * (t / 0.5) ** 0.8
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.04 * np.sin(2 * np.pi * 38 * t))) / SR
    y = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)) * np.sin(np.pi * t / 0.5) ** 1.5
    poser(x, nrm(lp(y, 6000)), 1.0, 0.5)
    return _sortie_mono(x, "air", 0.12, 0.0004, 0.2)


def s_raptor_course(d=2.0):
    """Course du raptor : sept foulées sèches de plus en plus rapprochées (0,0-0,95 s), froissement de fougères, BOND (whoosh) à 1,25 s, atterrissage à 1,45 s, coup de mâchoire sec à 1,5 s."""
    r = rng(9070)
    n = int(round(d * SR))
    x = np.zeros(n)
    tk, dt = 0.0, 0.17
    for k in range(7):
        m = int(0.07 * SR)
        pas = lp(r.standard_normal(m), 900) * np.exp(-tt(0.07) / 0.02) + 0.3 * bruit(r, m, 1500, 5000) * np.exp(-tt(0.07) / 0.015)
        poser(x, nrm(pas), tk, 0.55 + 0.05 * k)
        tk += dt
        dt = max(0.085, dt * 0.9)
    t = tt(1.2)
    poser(x, bruit(r, len(t), 1500, 6500) * (0.4 + 0.6 * lent(1.2, 18, 9071)) * np.sin(np.pi * t / 1.2) * 0.3, 0.0, 1.0)
    t = tt(0.35)
    poser(x, nrm(bruit_forme(0.35, lambda tm, f: np.exp(-0.5 * (np.log2(f / (500.0 * 4 ** np.clip(tm / 0.25, 0, 1))) / 0.8) ** 2) * np.sin(np.pi * np.clip(tm / 0.35, 0, 1)), 9072)), 1.12, 0.8)
    poser(x, _pas_lourd(r, 0.9, 90.0, 0.4), 1.45, 0.7)
    poser(x, nrm(modes_amortis(r, tt(0.12), [(900, 1.0, 0.012), (2100, 0.6, 0.008)], flou=0.5)), 1.5, 0.6)
    return _sortie_mono(x, "air", 0.12, 0.0004, 0.2)


def s_lezard_detale(d=1.4):
    """Un petit lézard détale dans les feuilles : trottinement minuscule et très rapide (0,0-0,95 s), froissement qui s'éloigne, dernier frisson à 1,05 s."""
    r = rng(9080)
    n = int(round(d * SR))
    x = np.zeros(n)
    tk = 0.0
    while tk < 0.95:
        m = int(0.025 * SR)
        poser(x, nrm(bp(r.standard_normal(m), 2200, 7500)) * np.exp(-tt(0.025) / 0.006), tk, float(r.uniform(0.3, 0.7)) * (1 - 0.35 * tk))
        tk += float(r.uniform(0.022, 0.045))
    t = tt(1.1)
    poser(x, bruit(r, len(t), 1200, 6000) * (0.3 + 0.7 * lent(1.1, 22, 9081)) * np.sin(np.pi * t / 1.1) * 0.35, 0.0, 1.0)
    poser(x, nrm(bp(r.standard_normal(int(0.04 * SR)), 3000, 8000)) * np.exp(-tt(0.04) / 0.01), 1.05, 0.2)
    return _sortie_mono(x, "air", 0.08, 0.0004, 0.15)


def s_riviere_lente(d=10.0, xf=0.8):
    """Rivière brune et lente : écoulement large et doux, ondulations lentes, petits clapotis et glouglous sur la berge. Boucle de 10 s."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(9090 + c)
        flux = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 520.0) / 1.5) ** 2), 9092 + c))[:n] * (0.55 + 0.45 * lent(D, 0.7, 9094 + c))
        bas = nrm(lp(r.standard_normal(n), 160)) * (0.5 + 0.5 * lent(D, 0.4, 9096 + c)) * 0.6
        gl = np.zeros(n)
        for _ in range(int(D * 1.6)):
            poser(gl, gloup(r, float(r.uniform(180, 520)), float(r.uniform(0.07, 0.15))), float(r.uniform(0, D - 0.3)), float(r.uniform(0.1, 0.35)))
        out.append(flux + bas + 0.5 * gl)
    return boucler(st(*out), xf)


def s_croco_bulles(d=1.8):
    """Bulles du Deinosuchus qui remonte : une douzaine de bulles (0,0-1,2 s) de plus en plus grosses et rapprochées, grosse bulle à 1,3 s."""
    r = rng(9100)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k in range(12):
        p = k / 11.0
        tk = 1.2 * p ** 0.85 + float(r.uniform(0, 0.03))
        pan_poser(L, R, gloup(r, 200 + 300 * (1 - p) + float(r.uniform(-40, 40)), 0.05 + 0.08 * p), tk, 0.25 + 0.4 * p, float(r.uniform(-0.5, 0.5)))
    pan_poser(L, R, gloup(r, 150, 0.3), 1.3, 0.9, 0.0)
    return _sortie_st(L, R, n, "studio", 0.12, 0.0005, 0.3)


def s_croco_gerbe(d=2.2):
    """Gerbe d'eau quand la gueule du crocodile jaillit : explosion d'eau à 0,0 s (grave puis éclaboussure), retombée de gouttes (0,2-1,6 s), vagues qui clapotent."""
    r = rng(9110)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        burst = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / (1800.0 * np.exp(-1.1 * np.clip(tm, 0, None)) + 300)) / 1.4) ** 2) * np.exp(-np.maximum(tm, 0) / 0.5) * np.clip(tm / 0.01, 0, 1), 9111 + c))[:n]
        buf += burst * 0.9
    pan_poser(L, R, choc(r, 2.2, 0.9, 0.7), 0.0, 0.7, 0.0)
    for _ in range(26):
        tk = float(r.uniform(0.15, 1.7)) ** 1.0
        pan_poser(L, R, P.goutte(r, float(r.uniform(900, 2800)), 0.01, 1.4, 0.05), tk, 0.3 * float(np.exp(-tk / 0.9)), float(r.uniform(-0.8, 0.8)))
    for tk in (0.4, 0.75, 1.1):
        pan_poser(L, R, gloup(r, float(r.uniform(150, 260)), 0.2), tk, 0.35, float(r.uniform(-0.4, 0.4)))
    return _sortie_st(L, R, n, "air", 0.14, 0.0003, 0.4)


def s_croco_claque(d=1.0):
    """Claquement de mâchoire du crocodile : CLAC énorme et mouillé à 0,0 s, second claquement plus sec à 0,07 s, choc sourd, goutte qui retombe."""
    r = rng(9120)
    x = np.zeros(int(round(d * SR)))
    poser(x, nrm(modes_amortis(r, tt(0.3), [(420, 1.0, 0.04), (950, 0.8, 0.03), (2100, 0.5, 0.02)], flou=0.6)), 0.0, 0.9)
    poser(x, choc(r, 2.0, 0.6, 0.5), 0.0, 0.9)
    poser(x, nrm(clic_net(r, 1800, 8)), 0.0, 0.5)
    poser(x, nrm(modes_amortis(r, tt(0.15), [(1200, 1.0, 0.015), (3000, 0.5, 0.01)], flou=0.5)), 0.07, 0.6)
    poser(x, nrm(bruit(r, int(0.12 * SR), 500, 4000)) * np.exp(-tt(0.12) / 0.03), 0.02, 0.3)
    poser(x, P.goutte(r, 1500, 0.01, 1.4, 0.05), 0.55, 0.2)
    return _sortie_mono(x, "air", 0.1, 0.0002, 0.25)


def s_chute_fesses(d=1.3):
    """Chute sur les fesses dans la boue : THUD sourd à 0,0 s, « splotch » de boue, froissement de sac et de feuilles, petit rebond mou (0,28 s), glissade."""
    r = rng(9130)
    x = np.zeros(int(round(d * SR)))
    poser(x, choc(r, 1.6, 0.95, 0.6), 0.0, 1.0)
    poser(x, nrm(lp(r.standard_normal(int(0.4 * SR)), 900)) * np.exp(-tt(0.4) / 0.1), 0.0, 0.5)
    poser(x, gloup(r, 210, 0.2), 0.02, 0.5)
    poser(x, nrm(bruit(r, int(0.5 * SR), 600, 4500)) * np.exp(-tt(0.5) / 0.15) * (0.5 + 0.5 * lent(0.5, 20, 9131)), 0.03, 0.35)
    poser(x, choc(r, 0.7, 0.95, 0.3), 0.28, 0.4)
    poser(x, gloup(r, 170, 0.18), 0.45, 0.3)
    return _sortie_mono(x, "air", 0.1, 0.0002, 0.25)


def s_archet_frotte(d=3.4):
    """L'archet frotte le bâton : sept allers-retours de bois sur bois qui crissent (0,0 / 0,55 / 1,05 / 1,5 / 1,9 / 2,25 / 2,55 s), de plus en plus rapides, puis souffle de fumée (2,8-3,4 s)."""
    r = rng(9140)
    x = np.zeros(int(round(d * SR)))
    for k, tk in enumerate((0.0, 0.55, 1.05, 1.5, 1.9, 2.25, 2.55)):
        L_ = 0.34 - 0.02 * k
        m = int(L_ * SR)
        env = np.sin(np.pi * np.arange(m) / m) ** 0.7
        ras = P.raclement(r, m, env, bande=(500, 3200), seuil=0.65, f_grain=300 + 20 * k, grave=0.3, crisse=0.25)
        tt_ = tt(L_)
        f = (900 + 500 * (k % 2)) * (1 + 0.25 * (tt_ / L_) * (1 if k % 2 == 0 else -1))
        cri = reso(r.standard_normal(m), 1100, 25) * 0.0 + np.sin(2 * np.pi * np.cumsum(f) / SR) * env * 0.08
        poser(x, nrm(ras) * 0.8 + cri, tk, 0.75 + 0.03 * k)
    t = tt(0.8)
    poser(x, nrm(bruit(r, len(t), 2500, 8000)) * np.sin(np.pi * t / 0.8) * 0.2, 2.7, 1.0)
    return _sortie_mono(x, "air", 0.1, 0.0004, 0.3)


def s_feu_prend(d=3.2):
    """Le feu prend : braise qui crépite (0,0-1,0 s), « fouf » de la flamme qui s'élève à 1,05 s, crépitement qui s'installe (jusqu'à 3,2 s)."""
    r = rng(9150)
    n = int(round(d * SR))
    t = tt(d)
    cr = P.craquer(r, d, 12, 700, 5500)
    x = cr[:n] * (0.35 + 1.2 * np.clip((t - 0.5) / 1.5, 0, 1)) * 0.4
    fouf = nrm(bruit_forme(1.0, lambda tm, f: np.exp(-0.5 * (np.log2(f / (240.0 + 500 * np.clip(tm / 0.3, 0, 1))) / 1.1) ** 2) * np.exp(-0.5 * ((tm - 0.18) / 0.22) ** 2), 9151))
    poser(x, fouf, 1.0, 0.85)
    flamme = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / 320.0) / 1.3) ** 2) * np.clip((tm - 1.0) / 0.5, 0, 1), 9152))[:n] * (0.6 + 0.4 * lent(d, 9, 9153)) * 0.5
    x = x + flamme
    return _sortie_mono(nrm(x), "air", 0.08, 0.003, 0.5)


def s_gamelle_bout(d=6.0, xf=0.5):
    """La gamelle bout : grosses bulles qui crèvent, murmure de l'eau, vapeur qui siffle, petits tintements du métal. Boucle de 6 s."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(9160 + c)
        mur = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 700.0) / 1.2) ** 2), 9162 + c))[:n] * (0.6 + 0.4 * lent(D, 3, 9164 + c)) * 0.5
        vap = nrm(bp(r.standard_normal(n), 4000, 9500)) * (0.5 + 0.5 * lent(D, 1.2, 9166 + c)) * 0.25
        bul = np.zeros(n)
        for _ in range(int(D * 14)):
            poser(bul, gloup(r, float(r.uniform(300, 900)), float(r.uniform(0.04, 0.09))), float(r.uniform(0, D - 0.2)), float(r.uniform(0.15, 0.6)))
        met = np.zeros(n)
        for _ in range(int(D * 1.5)):
            poser(met, nrm(tink(float(r.uniform(1800, 3000)), 0.05, r=r)), float(r.uniform(0, D - 0.3)), float(r.uniform(0.04, 0.12)))
        out.append(mur + vap + 0.8 * bul + met)
    return boucler(st(*out), xf)


def s_pas_troupeau(d=7.0):
    """Le troupeau de tricératops passe en dessous : pas lourds irréguliers qui font trembler le sol (premier à 0,3 s), de plus en plus forts puis qui s'éloignent (sommet vers 3,5 s), grondement de terre, froissement de fougères écrasées."""
    r = rng(9170)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    tk = 0.3
    while tk < d - 0.8:
        g = float(np.sin(np.pi * np.clip(tk / d, 0, 1)) ** 1.2) * float(r.uniform(0.6, 1.0))
        pan_poser(L, R, _pas_lourd(r, float(r.uniform(2.5, 4.5)), float(r.uniform(52, 72)), 1.0), tk, 0.25 + 0.75 * g, float(r.uniform(-0.6, 0.6)))
        if r.random() < 0.6:   # deuxième animal, décalé
            pan_poser(L, R, _pas_lourd(r, float(r.uniform(2.0, 4.0)), float(r.uniform(60, 80)), 1.0), tk + float(r.uniform(0.1, 0.3)), 0.2 + 0.6 * g, float(r.uniform(-0.8, 0.8)))
        tk += float(r.uniform(0.5, 0.85))
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.1
    rum = nrm(lp(r.standard_normal(n), 120)) * env * (0.6 + 0.4 * lent(d, 5, 9171)) * 0.55
    fer = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / 1800.0) / 1.2) ** 2), 9172))[:n] * env * (0.4 + 0.6 * lent(d, 12, 9173)) * 0.18
    L += rum + fer
    R += rum * 0.95 + fer
    return _sortie_st(L, R, n, "salle", 0.12, 0.002, 0.6)


def s_larve_croc(d=0.9):
    """Croc de larve : croquant gras (0,0-0,15 s) puis éclatement mou et juteux (0,12 s), petit clapotis de mastication (0,3-0,7 s)."""
    r = rng(9180)
    x = np.zeros(int(round(d * SR)))
    poser(x, P.craquer(r, 0.18, 120, 1500, 6000)[: int(0.18 * SR)] * np.exp(-tt(0.18) / 0.06), 0.0, 0.9)
    poser(x, gloup(r, 260, 0.14), 0.1, 0.8)
    poser(x, nrm(bruit(r, int(0.1 * SR), 400, 3000)) * np.exp(-tt(0.1) / 0.03), 0.1, 0.5)
    for tk in (0.32, 0.46, 0.6):
        poser(x, gloup(r, float(r.uniform(200, 330)), 0.08), tk, 0.25)
    return _sortie_mono(x, "studio", 0.06, 0.0002, 0.2)


def s_beurk_trombone(d=1.4):
    """« Beurk » muet : petit trombone triste (glissando 330 -> 170 Hz, wah-wah qui se ferme, 0,0-1,1 s), sans aucune voix."""
    r = rng(9190)
    n = int(round(d * SR))
    t = tt(d)
    f = 330 * (170 / 330) ** np.clip(t / 1.0, 0, 1) * (1 + 0.02 * np.sin(2 * np.pi * 5.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    src = sum(np.sin(k * ph) / k for k in range(1, 14))
    wah = 1700 * (0.3 + 0.7 * np.exp(-t / 0.6)) * (1 + 0.15 * np.sin(2 * np.pi * 4 * t))
    y = P.balayage_reso(src, wah, 3.5) * 0.9 + lp(src, 400) * 0.3
    env = np.clip(t / 0.05, 0, 1) * np.clip((1.15 - t) / 0.2, 0, 1) * (0.85 + 0.15 * np.sin(2 * np.pi * 4 * t))
    return _sortie_mono(nrm(y) * env, "studio", 0.12, 0.002, 0.15)


def s_jingle_content(d=1.6):
    """Petit jingle content : quatre notes de marimba qui montent (sol - si - ré - sol, 0,0 / 0,12 / 0,24 / 0,36 s) et carillon final (0,36 s)."""
    r = rng(9200)
    x = np.zeros(int(round(d * SR)))
    for k, (m, tk) in enumerate(((67, 0.0), (71, 0.12), (74, 0.24), (79, 0.36))):
        poser(x, nrm(MS.i_marimba(n2f(m), 0.6 + 0.08 * k, r)), tk, 0.8 + 0.05 * k)
    poser(x, nrm(MS.i_glock(n2f(91), 0.5, r)), 0.36, 0.3)
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.4)


def s_tampon_toxique(d=1.8):
    """Coup de tampon TOXIQUE : THUD de tampon à 0,0 s, claquement net, puis buzzer d'alarme descendant à deux tons (0,12-0,75 s) et résonance."""
    r = rng(9210)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, choc(r, 1.3, 0.6, 0.5), 0.0, 1.0)
    poser(x, nrm(clic_net(r, 2200, 9)), 0.0, 0.6)
    for tk, f in ((0.12, 233.0), (0.43, 175.0)):
        m = int(0.3 * SR)
        t = tt(0.3)
        ph = 2 * np.pi * np.cumsum(f * (1 - 0.04 * t / 0.3)) / SR
        buz = np.sign(np.sin(ph)) * 0.6 + np.sin(ph) * 0.4
        poser(x, lp(buz, 1800) * np.clip(t / 0.01, 0, 1) * np.clip((0.3 - t) / 0.05, 0, 1), tk, 0.45)
    poser(x, nrm(modes_amortis(r, tt(0.9), [(150, 1.0, 0.25), (320, 0.5, 0.15)], flou=0.4)), 0.0, 0.3)
    return _sortie_mono(x, "air", 0.1, 0.0003, 0.3)


def s_alerte_ping(d=1.2):
    """Ping d'alerte du globe : deux pulsations sourdes rouges (0,0 et 0,3 s) comme un sonar, puis scintillement."""
    r = rng(9220)
    x = np.zeros(int(round(d * SR)))
    for tk in (0.0, 0.3):
        t = tt(0.5)
        poser(x, np.sin(2 * np.pi * 440 * t) * np.exp(-t / 0.12) + 0.4 * np.sin(2 * np.pi * 880 * t) * np.exp(-t / 0.06), tk, 0.7)
    poser(x, nrm(tink(2600, 0.2, r=r)), 0.62, 0.18)
    return _sortie_mono(x, "salle", 0.15, 0.0003, 0.3)



# =====================================================================================================
# 3. Catalogue
# =====================================================================================================
REPRIS = {   # nom -> plans conseillés (fonctions de maison_sons.REPRIS)
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12 (arrivée à 0,34 s)",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11 (arrivée à 0,42 s)",
    "whoosh_recul": "S12 le recul final sur le camp et le T-rex ; sommet à 1,3 s",
    "pop_etiquette_a": "S02, S04, S07, S09 : pastilles de priorité « 1 », « 2 », « 3 », « 4 » (alterner a / b / c) ; S05 étiquette « 10 M »",
    "pop_etiquette_b": "idem (alterner)",
    "pop_etiquette_c": "S01 hook « 68 MILLIONS D'ANNÉES » ; S09 tampons barrés « HERBE », « BLÉ », « FRUITS » (un pop par tampon)",
    "mondo_apparait": "S01, S05, S10, S12 : Mondo surgit (pop à 0,26 s)",
    "mondo_ohoh": "S10 Mondo arrête la main (caler 0,0 s sur son geste) ; S12 Mondo se cache les yeux",
    "mondo_sourit": "S11 le voyageur approuve, Mondo content",
    "scintillement_court": "S12 le globe s'allume / S06 les microbes disparaissent dans les bulles",
}


def cat_reprise(M, nom):
    fn, desc, _p, categorie, extra = MS.cat_reprise(M, nom)
    return (fn, desc, REPRIS[nom], categorie, extra)


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        # --- S01 : arrivée ---
        "eclair_teleport": (s_eclair_teleport, "Éclair de téléportation : montée aiguë qui se charge (0,0-0,5 s), COUP électrique + boum à 0,5 s, arcs crépitants, scintillement (2,6 s).", "S01 le voyageur apparaît (caler 0,5 s sur le flash blanc)", "bruitage", {"repere_s": {"debut": 0.0, "flash": 0.5}}),
        "ambiance_foret": (s_ambiance_foret, "Forêt du Crétacé : souffle chaud et humide, insectes qui grésillent, cris lointains étranges (hululements graves, bramements rauques), aucun oiseau moderne. Boucle de 12 s.", "S01 dès l'image 0 (après l'éclair), S02, S03, S09 (bas)", "ambiance", B_),
        "rugissement_lointain": (s_rugissement_lointain, "Rugissement lointain du T-rex, étouffé par la distance : attaque rauque à 0,25 s, grondement qui s'étire jusqu'à 2,6 s, écho de vallée (4,0 s).", "S01 sur « T-rex » (caler 0,25 s sur la silhouette dans la brume)", "bruitage", {"repere_s": {"debut": 0.25}}),
        "mondo_apparait": cat_reprise(M, "mondo_apparait"),
        # --- S02 / S03 : priorité 1 ---
        "pop_etiquette_a": cat_reprise(M, "pop_etiquette_a"),
        "pop_etiquette_b": cat_reprise(M, "pop_etiquette_b"),
        "pop_etiquette_c": cat_reprise(M, "pop_etiquette_c"),
        "fronde_froisse": (TE.s_feuille_trainee, "Une grande fronde de fougère qui se froisse et glisse sur le voyageur (1,7 s, repris de la vidéo des termites).", "S02 il s'accroupit sous la fronde (caler 0,0 s sur le mouvement)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "vent_leger": (lambda: GI.s_vent_chaud(10.0), "Brise chaude et humide dans les feuilles (repris de la vidéo Gibraltar). Boucle de 10 s.", "S02, S04, S09 : fond très bas (sous l'ambiance de forêt)", "ambiance", B_),
        "lezard_detale": (s_lezard_detale, "Petit lézard qui détale dans les feuilles : trottinement minuscule et rapide (0,0-0,95 s), froissement qui s'éloigne (1,4 s).", "S03 le lézard traverse la clairière (caler 0,0 s sur son départ)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "raptor_feule": (s_raptor_feule, "Feulement du raptor : trois « kek » secs (0,0 / 0,16 / 0,3 s), souffle sifflant, petit cri aigu qui monte (1,0-1,5 s) (1,7 s).", "S03 le raptor surgit des fougères (caler 0,0 s sur son apparition)", "bruitage", {"repere_s": {"kek": 0.0, "cri": 1.0}}),
        "raptor_course": (s_raptor_course, "Course du raptor : sept foulées sèches de plus en plus rapprochées (0,0-0,95 s), BOND à 1,25 s, atterrissage à 1,45 s, claquement de mâchoire à 1,5 s (2,0 s).", "S03 le raptor court puis rattrape le lézard d'un bond (caler 1,45 s sur l'atterrissage, avant la coupe)", "bruitage", {"repere_s": {"debut": 0.0, "bond": 1.2, "atterrit": 1.45}}),
        # --- S04 / S05 : priorité 2, rivière, crocodile ---
        "riviere_lente": (s_riviere_lente, "Rivière brune et lente : écoulement large et doux, ondulations, clapotis et glouglous sur la berge. Boucle de 10 s.", "S04 et S05 (tout le plan, fond)", "ambiance", B_),
        "croco_bulles": (s_croco_bulles, "Bulles du Deinosuchus qui remonte : douze bulles de plus en plus grosses (0,0-1,2 s), grosse bulle à 1,3 s (1,8 s).", "S05 les deux yeux émergent (caler 1,3 s sur l'apparition des yeux)", "bruitage", {"repere_s": {"debut": 0.0, "grosse": 1.3}}),
        "croco_gerbe": (s_croco_gerbe, "Gerbe d'eau quand la gueule jaillit : explosion à 0,0 s, retombée de gouttes (0,2-1,6 s) (2,2 s).", "S05 la gueule jaillit de l'eau (caler 0,0 s sur le jaillissement)", "bruitage", {"repere_s": {"jaillit": 0.0}}),
        "croco_claque": (s_croco_claque, "Claquement de mâchoire énorme et mouillé à 0,0 s, second claquement plus sec à 0,07 s (1,0 s).", "S05 les mâchoires claquent dans le vide (caler 0,0 s)", "bruitage", {"repere_s": {"claque": 0.0}}),
        "chute_fesses": (s_chute_fesses, "Chute sur les fesses dans la boue : THUD à 0,0 s, splotch, rebond mou à 0,28 s (1,3 s).", "S05 le voyageur recule et tombe (caler 0,0 s sur l'impact)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "mondo_ohoh": cat_reprise(M, "mondo_ohoh"),
        # --- S06 : feu, eau bouillie ---
        "archet_frotte": (s_archet_frotte, "L'archet frotte le bâton : sept allers-retours de bois sur bois qui crissent, de plus en plus rapides (0,0-2,9 s), souffle de fumée (3,4 s).", "S06 le voyageur frotte (caler 0,0 s sur le premier aller-retour)", "bruitage", {"repere_s": {"debut": 0.0, "dernier": 2.55, "fumee": 2.7}}),
        "feu_prend": (s_feu_prend, "Le feu prend : braise qui crépite (0,0-1,0 s), « fouf » de la flamme à 1,05 s, crépitement qui s'installe (3,2 s).", "S06 la flamme apparaît (caler 1,05 s sur la flamme)", "bruitage", {"repere_s": {"debut": 0.0, "fouf": 1.05}}),
        "feu_crepite": (MS.s_poele_crepite, "Feu qui crépite : ronflement grave, craquements de braises, pops, souffle chaud (repris de la vidéo maison). Boucle de 6 s.", "S06 après `feu_prend`, S08 (nuit, plan entier), S11 (fond) ; bas", "ambiance", B_),
        "gamelle_bout": (s_gamelle_bout, "La gamelle bout : grosses bulles qui crèvent, murmure de l'eau, vapeur qui siffle, tintements du métal. Boucle de 6 s.", "S06 la gamelle sur le feu (dès qu'elle bout)", "ambiance", B_),
        "bulles_microbes": (TO.s_bulles_petites, "Petites bulles qui éclatent à la surface : dix « plic » aigus (0,0-1,1 s) (repris de la vidéo 15 toilettes) (1,4 s).", "S06 les microbes pixel disparaissent dans les bulles", "bruitage", {"repere_s": {"debut": 0.0}}),
        "scintillement_court": cat_reprise(M, "scintillement_court"),
        # --- S07 / S08 : abri, nuit ---
        "pas_troupeau": (s_pas_troupeau, "Le troupeau de tricératops passe en dessous : pas lourds irréguliers qui font trembler le sol (premier à 0,3 s), sommet vers 3,5 s, puis ils s'éloignent (7,0 s).", "S07 le troupeau passe sur le sentier (caler 0,0 s sur son entrée à l'écran, le sol tremble)", "bruitage", {"repere_s": {"debut": 0.0, "sommet": 3.5}}),
        "grillons_nuit": (TU.s_grillons_tropicaux, "Grillons de nuit chauds (repris de la vidéo tunnel). Boucle de 8 s.", "S08 toute la nuit (fond)", "ambiance", B_),
        "moustiques": (BA.s_moustiques, "Moustiques qui bourdonnent autour du feu (repris de la vidéo barrage). Boucle de 8 s.", "S08 sur « moustiques » (les chasser avec la fumée : baisser peu à peu)", "ambiance", B_),
        # --- S09 / S10 / S11 : manger ---
        "tampon_toxique": (s_tampon_toxique, "Coup de tampon TOXIQUE : THUD à 0,0 s, claquement net, buzzer d'alarme descendant à deux tons (0,12-0,75 s) (1,8 s).", "S10 le panneau « TOXIQUE » est frappé (caler 0,0 s sur le tampon)", "bruitage", {"repere_s": {"tampon": 0.0, "buzzer": 0.12}}),
        "larve_croc": (s_larve_croc, "Croc de larve : croquant gras (0,0-0,15 s), éclatement mou à 0,12 s, mastication (0,3-0,7 s) (0,9 s).", "S11 il croque la larve (caler 0,0 s sur la bouchée)", "bruitage", {"repere_s": {"croc": 0.0}}),
        "beurk_trombone": (s_beurk_trombone, "« Beurk » muet : petit trombone triste (glissando 330 -> 170 Hz, wah-wah qui se ferme), sans voix (1,4 s).", "S11 la grimace du voyageur (caler 0,0 s sur le début de la grimace)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "jingle_content": (s_jingle_content, "Petit jingle content : quatre notes de marimba qui montent (0,0 / 0,12 / 0,24 / 0,36 s) + carillon (1,6 s).", "S11 il lève le pouce (caler 0,36 s sur le pouce)", "habillage", {"repere_s": {"debut": 0.0, "pouce": 0.36}}),
        "mondo_sourit": cat_reprise(M, "mondo_sourit"),
        # --- S12 : conclusion ---
        "alerte_ping": (s_alerte_ping, "Ping d'alerte du globe : deux pulsations de sonar (0,0 et 0,3 s) puis scintillement (1,2 s).", "S12 la zone rouge s'allume sur le globe (caler 0,0 s)", "habillage", {"repere_s": {"ping": 0.0}}),
        "grondement_final": (s_grondement_final, "Grondement grave final : sol qui vibre, grognement sous-grave qui enfle (0,0-2,8 s), souffle rauque d'un animal énorme tout près (5,0 s).", "S12 le T-rex se dresse derrière le voyageur (démarrer au début du recul)", "bruitage", {"repere_s": {"debut": 0.0, "sommet": 2.1}}),
        "trex_pas": (s_trex_pas, "Deux pas géants du T-rex : boum sous-grave à 0,15 s puis à 1,55 s (plus proche), craquements de branches (3,4 s).", "S12 le T-rex avance derrière le voyageur (caler 0,15 s / 1,55 s sur ses pas)", "bruitage", {"repere_s": {"pas1": 0.15, "pas2": 1.55}}),
        "whoosh_recul": cat_reprise(M, "whoosh_recul"),
        "whoosh_coupe_a": cat_reprise(M, "whoosh_coupe_a"),
        "whoosh_coupe_b": cat_reprise(M, "whoosh_coupe_b"),
    }
    return cat


FADE_FIN = {"mondo_ohoh": 0.03}
FADE_DEBUT = ("lezard_detale", "alerte_ping", "raptor_course", "croco_gerbe")   # départ à zéro (pas de clic au début du fichier)
GROUPES = [("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c")]

# =====================================================================================================
# 10. La musique : composition de la vidéo 14 réutilisée, ancres et modes changés (substitution du texte source, vérifiée)
# =====================================================================================================
ALORS = ("L02", "L04", "L07", "L09")   # les quatre « Priorité » : relances
EV_MODE = ('ev_mode = [(0.0, "sol"), (prem("L03"), "prob"), (prem("L04"), "sol"), (prem("L05"), "prob"), (prem("L06"), "sol"), '
           '(prem("L12"), "prob"), (t_fel, "fin")]')
BORNES = ('bornes = [("A", 0.0, tA[0]), ("B", tA[0], tA[1]), ("C", tA[1], tA[2]), ("D", tA[2], tA[3]), ("E", tA[3], t_fel), ("F", t_fel, T_FIN)]')
CIBLE = 'CIBLE = {"A": -23.0, "B": -23.5, "C": -23.5, "D": -23.5, "E": -23.5, "F": -24.5}'
SUSPENSE = '''
    # ---- SUSPENSE (S03, S05, S12) : battement de coeur grave sur chaque temps pair + frôlement de cymbale, nappe grave ----
    for e in beats:
        if e["mode"] == "prob" and e["t"] < t_fel and e["k"] % 2 == 0 and e["rest"] > 1:
            doum(e["t"], 0.55, 0.1, 50.0)
            doum(e["t"] + 0.32 * e["ps"], 0.35, 0.07, 46.0)
        if e["mode"] == "prob" and e["new"] and e["t"] < t_fel:
            pad([36, 43, 51], e["t"], e["fin_slot"] + 0.2, 0.12, 500, 0.6, 0.8)
'''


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
    rep('t_fel = mt("L15", "licitations")', 't_fel = mt("L12", "ailleurs")')
    rep('t_fin_voix = M.voix["L15"]["to"] / FPS', 't_fin_voix = M.voix["L12"]["to"] / FPS')
    rep('t_maison = mt("L01", "maison")', 't_maison = mt("L01", "68")')
    rep(r"ev_mode = \[.*?\(t_fel, \"fin\"\)\]", EV_MODE, regex=True)
    rep(r"bornes = \[.*?\(\"H\", t_fel, T_FIN\)\]", BORNES, regex=True)
    rep(r"CIBLE = \{.*?\}", CIBLE, regex=True)
    rep("rng(14014)", "rng(16016)")
    rep("S01 « maison » : arpège", "S01 « 68 » : arpège")
    rep("hook « 4 MURS → UNE MAISON »", "hook « 68 MILLIONS D'ANNÉES »")
    rep('fort("maison", t_maison', 'fort("68_millions", t_maison')
    rep("    # ---- la fin : « Félicitations », accord chaleureux ----", SUSPENSE + "    # ---- la fin : « ailleurs », accord chaleureux ----")
    return src


def composer_musique_dinos(M: Minutage):
    ns = dict(vars(MS))
    exec(compile(_composer_source(), "<musique_dinos>", "exec"), ns)   # noqa: S102 (source de notre propre dépôt)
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
            if nom in FADE_DEBUT:
                x = fondu(x, 0.004, 0.0)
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
        stems, info = composer_musique_dinos(M)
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
            "tonalite": "do majeur (aventure) / la mineur - ré mineur - fa - mi mineur (suspense S03, S05, S12 avec battement de tambour grave) ; fin do majeur 9 - fa majeur 7 sur « ailleurs »",
            "tempos_bpm": info["tempos_bpm"], "pas_s_par_segment": info["pas_s"], "ancres_grille": info["ancres"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 et dure EXACTEMENT toute la vidéo (DURATION). Les 4 pistes ont le même gain que musique.wav (leur somme redonne musique.wav). "
                    "Pulsation régulière à ≈ 112 bpm (grille élastique) ancrée sur chaque « Priorité » (L02, L04, L07, L09 = relances `alors_Lxx` dans temps_forts : roulé de hochet, marimba qui monte, "
                    "accent de carillon sur le mot) et sur « ailleurs » (L12 : accord chaleureux, après le suspense de S12). La note finale tient jusqu'à la fin de marque où un fondu de 0,8 s l'éteint. "
                    "Toujours en sourdine sous la voix : gain_db_conseille ≈ -25 LUFS intégré. Si timing.ts change : python audio/dinos_sons.py --seulement musique (SANS --cache).",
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
                  "melodie": "marimba, pizzicati, carillon et cors", "nappe": "nappe tenue : sombre sur les phrases « Mais… », claire sur les « Alors… », chaleureuse sur « ailleurs »"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, aventure légère et ludique (marimba, percussions de bois) à ≈ 112 bpm : relance sur chaque « Priorité » (L02, L04, L07, L09), suspense (mineur + battement grave) sur S03, S05 et S12, fin chaleureuse sur « ailleurs » (L12). Composée à partir du minutage (0,0 s = image 0). Voir « _musique ».",
        "plans": "S01 à S12 (éteinte à la fin de marque)", "categorie": "musique", "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"],
        "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"], "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-25.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<24}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S12", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/dinos_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (clac a-b-c, tuyau_clipse a-b, miam a-b-c, terre a-b, whoosh coupe a-b, pop a-b-c) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30).",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_glouglou', image: motDe('L07', 'glouglou') - im(sons.glouglou_siphon.repere_s.debut), son: 'glouglou_siphon' }];",
                       "regeneration": "python audio/dinos_sons.py --seulement musique   (après un changement de timing.ts, SANS --cache)"}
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
