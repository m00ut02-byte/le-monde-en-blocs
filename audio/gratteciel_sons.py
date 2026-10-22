"""Bibliothèque sonore + musique de la vidéo 17 « Comment 100 étages deviennent un gratte-ciel » (série CHANTIERS, problème -> solution, 12 plans).

Tout est synthétisé localement (numpy/scipy), déterministe : rien n'est téléchargé. Réutilise : clac_a/b/c (leitmotiv), whoosh, pops d'étiquettes,
Mondo, scintillement, béton qui coule, succion de boue, eau en tuyau, carillon de félicitations. Fabrique : étages qui tombent, tour qui
s'enfonce, pieux battus, béton qui craque, poutres d'acier, vent, tourbillons, tour qui plie, verre/tasse qui glissent, mal de mer (muet),
pendule, robinet, pompes, eau qui monte, ascenseur, câble, vitres, tonnerre. Musique « tuto chill » de la vidéo 14 (`maison_sons.composer_musique`)
avec d'autres ancres : relances sur chaque « Alors » (L03, L04, L05, L07, L09, L10, L11), fin chaleureuse sur « Félicitations » puis coupe.

Relancer (depuis la racine du projet) :
    python audio/gratteciel_sons.py                       # tout
    python audio/gratteciel_sons.py --sans-musique        # bruitages seulement
    python audio/gratteciel_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts), SANS --cache
    python audio/gratteciel_sons.py --cache               # minutage du dernier passage ; JAMAIS après un changement de timing.ts
Sorties : public/blocs/gratteciel/son/*.wav (48 kHz, 16 bits, stéréo, crête vraie -1 dBFS), src/blocs/gratteciel/sons.json, contrôles dans out/blocs/gratteciel/son_controle/.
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
    SR, FPS, Minutage, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, lent, lire_wav, lp, lufs_int, lufs_m_max,
    modes_amortis, mono_st, nrm, poser, st, tt, bruit_forme, craquer,
)
from hoover_sons import rng, bruit, choc, clac, gloup, tink  # noqa: E402
from maison_sons import _sortie_mono  # noqa: E402

TOI = PROJET / "src" / "blocs" / "gratteciel"
DOSSIER_SON = PROJET / "public" / "blocs" / "gratteciel" / "son"
REL_SON = "blocs/gratteciel/son"
CONTROLE = PROJET / "out" / "blocs" / "gratteciel" / "son_controle"
TMP = PROJET / "out" / "blocs" / "gratteciel" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# ----------------------------------------------------------------------------------------------------- minutage
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/gratteciel/timing';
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
    fc = TMP / "cues_sons.json"
    if cache:
        if not fc.exists():
            raise SystemExit("--cache demandé mais aucun cache : lancer sans --cache")
        print("!! minutage lu dans le CACHE (--cache) : à ne pas utiliser après un changement de timing.ts")
        return json.loads(fc.read_text(encoding="utf-8"))
    (TMP / "cues_sons.ts").write_text(_ts_extraction(), encoding="utf-8")
    data = H._bundle(TMP / "cues_sons.ts", TMP / "cues_sons.cjs")   # lève si esbuild / node échoue : pas de repli silencieux
    fc.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


# ----------------------------------------------------------------------------------------------------- sons nouveaux
def _sub(f_sub, d, tau):
    t = tt(d)
    return np.sin(2 * np.pi * np.cumsum(f_sub * (1 + 0.8 * np.exp(-t / 0.04))) / SR) * env_exp(t, 0.003, tau)


def _etage(r, f_sub, taille):
    """Un étage qui tombe sur le précédent : boum grave, choc de béton, petit « tak » (0,55 s)."""
    x = np.zeros(int(0.55 * SR))
    poser(x, _sub(f_sub, 0.55, 0.11), 0.0, 0.8)
    poser(x, nrm(choc(r, taille, 0.8, 0.4)), 0.0, 0.7)
    poser(x, nrm(clac(r, 0.7 + 0.5 * (110.0 / f_sub))), 0.0, 0.35)
    return x


def s_etage_tombe(graine, f_sub, taille):
    return _sortie_mono(_etage(rng(graine), f_sub, taille), "air", 0.08, 0.0003, 0.2)


def s_etages_tombent(d=3.2):
    """Étages qui s'empilent : 14 thuds de plus en plus aigus et rapprochés (0,0-2,0 s), poussière finale (3,2 s)."""
    r = rng(17010)
    x = np.zeros(int(round(d * SR)))
    t0 = 0.0
    for k in range(14):
        poser(x, _etage(r, 52.0 + 4.2 * k, 2.2 - 0.09 * k), t0, 0.55 + 0.03 * k)
        t0 += 0.30 * (0.86 ** k) + 0.05
    poser(x, bruit(r, int(1.2 * SR), 300, 2500) * env_exp(tt(1.2), 0.05, 0.4), t0, 0.12)
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.5)


def s_tour_senfonce(d=3.0):
    """La tour s'enfonce dans l'argile : grondement grave qui descend (0,0-2,2 s), succion de boue (0,3-2,6 s), glou final à 2,7 s (3,0 s)."""
    r = rng(17020)
    n = int(round(d * SR))
    t = tt(d)
    grond = np.sin(2 * np.pi * np.cumsum(46 - 14 * t / d) / SR) * (np.clip(t / 0.5, 0, 1) * np.clip((2.5 - t) / 0.8, 0, 1)) * 0.8
    grond += nrm(lp(r.standard_normal(n), 140)) * np.clip(t / 0.6, 0, 1) * np.clip((2.6 - t) / 0.6, 0, 1) * 0.7
    succ = np.zeros(n)
    for k in range(18):
        poser(succ, gloup(r, float(r.uniform(90, 260)), float(r.uniform(0.12, 0.3))), 0.3 + 0.12 * k + float(r.uniform(0, 0.08)), float(r.uniform(0.2, 0.5)))
    x = grond + 0.6 * succ + 0.25 * bruit(r, n, 200, 900) * lent(d, 5, 17021) * np.clip((2.6 - t) / 0.4, 0, 1)
    poser(x, gloup(r, 120, 0.35), 2.7, 0.7)
    return _sortie_mono(x, "salle", 0.1, 0.002, 0.4)


def _bang(r, e=1.0, d=1.0):
    """Coup de mouton sur un pieu : « bang » métallique sec, résonance du tube d'acier, choc sourd dans le sol."""
    x = np.zeros(int(round(d * SR)))
    poser(x, nrm(modes_amortis(r, tt(0.6), [(310 * e, 1.0, 0.16), (700 * e, 0.8, 0.1), (1300 * e, 0.6, 0.06), (2900 * e, 0.4, 0.03)], glisse=0.02, flou=0.5)), 0.0, 0.8)
    poser(x, nrm(modes_amortis(r, tt(0.05), [(2400, 1.0, 0.004), (4200, 0.6, 0.003)], flou=0.8)), 0.0, 0.6)
    poser(x, nrm(choc(r, 3.0, 0.9, 0.5)), 0.0, 0.8)
    return x


def s_pieu_bang(graine, e):
    return _sortie_mono(_bang(rng(graine), e, 1.1), "salle", 0.12, 0.0003, 0.3)


def s_pieux_battus(d=3.4):
    """Cinq pieux battus à la file (0,0 / 0,6 / 1,1 / 1,55 / 1,95 s), de plus en plus sourds, rebond final à 2,6 s."""
    r = rng(17030)
    x = np.zeros(int(round(d * SR)))
    for k, tk in enumerate((0.0, 0.6, 1.1, 1.55, 1.95)):
        poser(x, _bang(r, 1.0 - 0.07 * k, 1.1), tk, 0.9 - 0.05 * k)
    poser(x, nrm(clac(r, 0.9)), 2.6, 0.5)
    return _sortie_mono(x, "salle", 0.14, 0.0003, 0.5)


def s_beton_ecrase(d=3.4):
    """Béton qui craque et s'écrase : craquements serrés qui montent (0,0-1,3 s), tassement brutal à 1,4 s, éboulis de gravats (1,5-3,4 s)."""
    r = rng(17040)
    n = int(round(d * SR))
    x = np.zeros(n)
    cr = craquer(r, 1.4, 90, 400, 3200, g=0.9)
    poser(x, cr * np.linspace(0.3, 1.0, len(cr)), 0.0, 0.8)
    poser(x, nrm(choc(r, 4.0, 0.8, 1.0)), 1.4, 1.0)
    poser(x, _sub(48, 1.4, 0.25), 1.4, 0.8)
    for k in range(26):
        poser(x, nrm(choc(r, float(r.uniform(0.3, 1.0)), 0.5, 0.3)), 1.55 + float(r.uniform(0, 1.6)) ** 1.2, float(r.uniform(0.1, 0.35)))
    poser(x, bruit(r, int(1.8 * SR), 400, 3000) * env_exp(tt(1.8), 0.05, 0.6), 1.45, 0.2)
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.5)


def _clang(r, e, d=1.3):
    x = np.zeros(int(round(d * SR)))
    poser(x, nrm(modes_amortis(r, tt(d - 0.05), [(520 * e, 1.0, 0.28), (1180 * e, 0.8, 0.2), (1960 * e, 0.6, 0.14), (3300 * e, 0.4, 0.08), (5100 * e, 0.25, 0.05)], glisse=0.01, flou=0.25)), 0.0, 0.85)
    poser(x, nrm(modes_amortis(r, tt(0.04), [(3000, 1.0, 0.003), (5600, 0.6, 0.002)], flou=0.9)), 0.0, 0.5)
    return x


def s_poutre_clang(graine, e):
    return _sortie_mono(_clang(rng(graine), e), "salle", 0.1, 0.0003, 0.4)


def s_poutres_rafale(d=3.0):
    """Huit poutres d'acier qui se posent de bas en haut (0,0-1,9 s), de plus en plus aiguës et serrées."""
    r = rng(17050)
    x = np.zeros(int(round(d * SR)))
    t0 = 0.0
    for k in range(8):
        poser(x, _clang(r, 0.8 + 0.07 * k, 1.1), t0, 0.7)
        t0 += 0.42 * (0.9 ** k) + 0.06
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.5)


def s_vent_fort(d=10.0, xf=0.8):
    """Vent fort d'altitude : souffle large en rafales, sifflements aigus qui glissent, grondement grave. Boucle de 10 s."""
    D = d + xf
    n = int(round(D * SR))
    out = []
    for c in range(2):
        r = rng(17060 + c)
        raf = 0.35 + 0.65 * lent(D, 0.55, 17062 + c)
        souf = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 420.0) / 1.4) ** 2), 17064 + c))[:n] * raf
        sif = nrm(bp(r.standard_normal(n), 1400, 2400, 2)) * (lent(D, 0.8, 17066 + c) ** 2) * 0.5 * raf
        gr = nrm(lp(r.standard_normal(n), 120)) * raf * 0.7
        out.append(souf + sif + gr)
    return boucler(st(*out), xf)


def s_tourbillons_sifflent(d=8.0, xf=0.7):
    """Sifflements des tourbillons alternés gauche / droite (une alternance toutes les 0,8 s), souffle autour. Boucle de 8 s."""
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        r = rng(17070 + c)
        am = np.sin(np.pi * ((t / 0.8 + 0.5 * c) % 1.0)) ** 2
        f = 700 + 500 * np.sin(2 * np.pi * t / 0.8 + c * np.pi)
        sif = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + nrm(bp(r.standard_normal(n), 600, 1800, 2)) * 0.8
        souf = nrm(bruit_forme(D, lambda tm, ff: np.exp(-0.5 * (np.log2(ff / 500.0) / 1.2) ** 2), 17074 + c))[:n] * 0.4
        out.append(sif * am + souf)
    return boucler(st(*out), xf)


def s_tour_plie(d=3.6):
    """La tour plie comme un roseau : gémissement d'acier grave qui monte (0,0-2,2 s), craquements (0,5-2,5 s), soupir de retour (3,6 s)."""
    r = rng(17080)
    n = int(round(d * SR))
    t = tt(d)
    f = 70 + 55 * np.clip(t / 2.2, 0, 1) ** 1.5 - 30 * np.clip((t - 2.2) / 1.2, 0, 1)
    gem = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t))) / SR) * 0.6
    gem += 0.35 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR)
    gem *= np.clip(t / 0.6, 0, 1) * np.clip((d - 0.1 - t) / 0.9, 0, 1)
    cr = np.zeros(n)
    poser(cr, craquer(r, 2.0, 22, 300, 1800, g=0.9), 0.5, 0.7)
    x = gem + cr + 0.2 * nrm(lp(r.standard_normal(n), 200)) * np.clip(t / 0.8, 0, 1)
    return _sortie_mono(x, "salle", 0.12, 0.002, 0.5)


def s_verre_glisse(d=1.2):
    """Un verre qui glisse sur une table : frottement de verre (0,0-0,7 s), tintement d'arrêt à 0,75 s."""
    r = rng(17090)
    n = int(round(d * SR))
    t = tt(d)
    fr = nrm(bp(r.standard_normal(n), 2500, 6000, 2)) * np.clip(t / 0.05, 0, 1) * (t < 0.72) * (0.6 + 0.4 * lent(d, 12, 17091))
    x = fr * 0.5 + 0.12 * np.sin(2 * np.pi * 2350 * t) * (t < 0.72) * (0.5 + 0.5 * lent(d, 9, 17092))
    poser(x, nrm(tink(2900, 0.25, r=r)), 0.75, 0.6)
    poser(x, nrm(tink(4300, 0.12, r=r)), 0.77, 0.25)
    return _sortie_mono(x, "air", 0.08, 0.002, 0.2)


def s_tasse_glisse(d=1.4):
    """Une tasse de café qui roule et se renverse : raclement (0,0-0,6 s), tintement d'arrêt à 0,65 s, clapotis (0,8-1,4 s)."""
    r = rng(17100)
    n = int(round(d * SR))
    t = tt(d)
    x = nrm(bp(r.standard_normal(n), 900, 3200, 2)) * np.clip(t / 0.04, 0, 1) * (t < 0.62) * (0.5 + 0.5 * lent(d, 14, 17101)) * 0.5
    poser(x, nrm(tink(1800, 0.18, r=r)), 0.65, 0.5)
    for k in range(9):
        poser(x, gloup(r, float(r.uniform(300, 700)), float(r.uniform(0.05, 0.1))), 0.8 + 0.065 * k, float(r.uniform(0.15, 0.3)))
    return _sortie_mono(x, "air", 0.08, 0.002, 0.2)


def s_mal_de_mer(d=1.8):
    """« Oh là là » du mal de mer, MUET : trombone qui se tord (deux houles de 0,0 à 1,6 s), wah-wah qui se ferme."""
    n = int(round(d * SR))
    t = tt(d)
    f = 300 + 70 * np.sin(2 * np.pi * 0.62 * t) + 60 * np.sin(2 * np.pi * 1.7 * t) - 90 * np.clip(t / d, 0, 1)
    ph = np.cumsum(f) / SR
    x = sum(a * np.sin(2 * np.pi * h * ph) for h, a in enumerate((1.0, 0.5, 0.3, 0.18), 1))
    wah = 0.5 + 0.5 * np.sin(2 * np.pi * 2.6 * t - 1.0)
    x = (lp(x, 900) * (1 - wah) + bp(x, 700, 2200) * wah * 1.4) * np.clip(t / 0.08, 0, 1) * np.clip((d - 0.1 - t) / 0.3, 0, 1)
    x *= 1 + 0.1 * np.sin(2 * np.pi * 5.8 * t)
    return _sortie_mono(x, "air", 0.06, 0.004, 0.25)


def s_pendule_grondement(d=6.0):
    """Le grand pendule : grondement grave qui va et vient (un swing toutes les 1,5 s, amorti), clonk de vérin à chaque bout (0,75 / 2,25 / 3,75 / 5,25 s)."""
    r = rng(17120)
    n = int(round(d * SR))
    t = tt(d)
    am = np.abs(np.sin(2 * np.pi * t / 3.0)) ** 1.5 * np.exp(-t / 5.5)
    gr = np.sin(2 * np.pi * np.cumsum(42 + 10 * np.abs(np.sin(2 * np.pi * t / 3.0))) / SR) * 0.7 + nrm(lp(r.standard_normal(n), 110)) * 0.6
    x = gr * (0.15 + 0.85 * am) * np.clip(t / 0.3, 0, 1) * np.clip((d - 0.05 - t) / 0.4, 0, 1)
    x += 0.15 * nrm(bp(r.standard_normal(n), 250, 900, 2)) * am
    for k, tk in enumerate((0.75, 2.25, 3.75, 5.25)):
        poser(x, nrm(modes_amortis(r, tt(0.35), [(180, 1.0, 0.08), (420, 0.6, 0.05)], flou=0.4)), tk, 0.35 * (0.8 ** k))
    return _sortie_mono(x, "salle", 0.1, 0.004, 0.4)


def s_robinet_crachote(d=4.0):
    """Robinet qui crachote puis coule : toux d'air et gouttes (0,0-1,8 s), jet qui s'installe à 1,85 s, eau qui coule jusqu'à 4,0 s."""
    r = rng(17130)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    for tk, g in ((0.1, 0.6), (0.55, 0.8), (0.95, 0.6), (1.3, 0.9), (1.62, 0.7)):
        poser(x, bruit(r, int(0.14 * SR), 400, 3500) * env_exp(tt(0.14), 0.01, 0.05), tk, g * 0.6)
        poser(x, gloup(r, float(r.uniform(260, 520)), 0.1), tk + 0.1, g * 0.4)
    jet = nrm(bp(r.standard_normal(n), 1500, 7000, 2)) * np.clip((t - 1.85) / 0.25, 0, 1) * (0.7 + 0.3 * lent(d, 9, 17131))
    x += jet * 0.5 + nrm(bp(r.standard_normal(n), 300, 900, 2)) * np.clip((t - 1.9) / 0.3, 0, 1) * 0.3
    poser(x, nrm(gloup(r, 150, 0.2)), 1.85, 0.4)
    return _sortie_mono(x, "air", 0.06, 0.002, 0.3)


def s_pompes_demarrent(d=3.2):
    """Des pompes qui démarrent de bas en haut : quatre clonk + montée de ronron (0,0 / 0,6 / 1,2 / 1,8 s), ronron en fond (3,2 s)."""
    r = rng(17140)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    for k, tk in enumerate((0.0, 0.6, 1.2, 1.8)):
        poser(x, nrm(modes_amortis(r, tt(0.3), [(130 + 18 * k, 1.0, 0.07), (330 + 30 * k, 0.6, 0.04)], flou=0.4)), tk, 0.7)
        m = np.clip((t - tk) / 0.9, 0, 1) ** 1.5
        f = 52 + 9 * k
        x += (np.sin(2 * np.pi * np.cumsum(f * (0.5 + 0.5 * m)) / SR) * 0.3 + 0.12 * np.sin(2 * np.pi * np.cumsum(2 * f * (0.5 + 0.5 * m)) / SR)) * m * 0.45
    x += nrm(lp(r.standard_normal(n), 400)) * np.clip(t / 2.0, 0, 1) * 0.08
    return _sortie_mono(x, "salle", 0.1, 0.002, 0.5)


def s_pompes_ronron(d=6.0, xf=0.5):
    """Ronron de pompes qui tournent : bourdonnement grave stable, souffle d'eau dans les tuyaux. Boucle de 6 s."""
    D = d + xf
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        r = rng(17150 + c)
        x = sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) for f, a in ((52, 0.5), (104, 0.25), (61, 0.35), (122, 0.15), (76, 0.3)))
        x = x * (0.85 + 0.15 * np.sin(2 * np.pi * 0.4 * t + c))
        x += 0.5 * nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / 600.0) / 1.5) ** 2), 17154 + c))[:n] * (0.6 + 0.4 * lent(D, 1.5, 17156 + c))
        out.append(x)
    return boucler(st(*out), xf)


def s_eau_monte(d=4.5):
    """L'eau monte dans la gaine : glouglou qui monte en hauteur par gloups plus aigus (0,0-4,0 s), ruissellement (4,5 s)."""
    r = rng(17160)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    for k in range(34):
        tk = 0.1 + k * 0.115 + float(r.uniform(0, 0.04))
        poser(x, gloup(r, 140 + 520 * (tk / d) ** 1.2 + float(r.uniform(-30, 30)), float(r.uniform(0.08, 0.16))), tk, float(r.uniform(0.3, 0.6)))
    x += 0.3 * nrm(bp(r.standard_normal(n), 400, 2600, 2)) * (np.clip(t / 0.5, 0, 1) * np.clip((d - 0.1 - t) / 0.4, 0, 1)) * (0.6 + 0.4 * lent(d, 8, 17161))
    return _sortie_mono(x, "salle", 0.1, 0.002, 0.3)


def s_ascenseur_ding(d=2.0):
    """Ding d'ascenseur qui arrive : deux notes de carillon (0,0 s et 0,28 s), résonance douce (2,0 s)."""
    r = rng(17170)
    x = np.zeros(int(round(d * SR)))
    poser(x, nrm(tink(1568, 0.45, parts=((1.0, 1.0), (2.0, 0.3), (3.0, 0.1)), r=r)), 0.0, 0.8)
    poser(x, nrm(tink(1047, 0.7, parts=((1.0, 1.0), (2.0, 0.3), (3.0, 0.1)), r=r)), 0.28, 0.9)
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.4)


def s_cable_grince(d=3.2):
    """Un câble d'ascenseur interminable qui s'étire : cinq grincements d'acier qui montent (0,0 / 0,7 / 1,3 / 1,85 / 2,35 s), vibration finale."""
    r = rng(17180)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    for k, tk in enumerate((0.0, 0.7, 1.3, 1.85, 2.35)):
        L = 0.5 - 0.04 * k
        f0 = 380 + 160 * k
        u = tt(L)
        g = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.25 * u / L)) / SR)
        g = (g + 0.4 * np.sin(2 * np.pi * np.cumsum(f0 * 2.5 * (1 + 0.25 * u / L)) / SR)) * np.sin(np.pi * u / L) ** 0.7
        poser(x, g * (0.8 + 0.05 * k) + 0.3 * nrm(bp(r.standard_normal(len(u)), 800, 3500, 2)) * np.sin(np.pi * u / L), tk, 0.45)
    x += 0.15 * np.sin(2 * np.pi * 95 * t) * np.clip(t / 0.5, 0, 1) * np.clip((d - 0.1 - t) / 0.4, 0, 1)
    return _sortie_mono(x, "salle", 0.1, 0.002, 0.4)


def s_cable_claque(d=1.4):
    """Une fibre du câble lâche (gag) : ting tendu qui monte (0,0-0,2 s), claquement de fouet à 0,22 s, vibration qui retombe."""
    r = rng(17190)
    x = np.zeros(int(round(d * SR)))
    u = tt(0.2)
    poser(x, np.sin(2 * np.pi * np.cumsum(700 + 3000 * (u / 0.2) ** 2) / SR) * np.sin(np.pi * u / 0.4) * 0.5, 0.0, 0.6)
    poser(x, nrm(modes_amortis(r, tt(0.05), [(3500, 1.0, 0.004), (6200, 0.7, 0.003)], flou=0.9)), 0.22, 0.9)
    poser(x, nrm(modes_amortis(r, tt(1.1), [(880, 1.0, 0.25), (1760, 0.4, 0.15)], glisse=-0.03, flou=0.1)), 0.22, 0.35)
    return _sortie_mono(x, "air", 0.08, 0.002, 0.3)


def s_vitre_pose(graine, e):
    """Une vitre qui se pose : tink de verre clair, résonance fine, clic de joint (0,9 s)."""
    r = rng(graine)
    x = np.zeros(int(0.9 * SR))
    poser(x, nrm(tink(2300 * e, 0.22, parts=((1.0, 1.0), (2.3, 0.4), (4.1, 0.2), (6.4, 0.1)), r=r)), 0.0, 0.8)
    poser(x, nrm(modes_amortis(r, tt(0.1), [(900 * e, 1.0, 0.015)], flou=0.6)), 0.0, 0.45)
    return _sortie_mono(x, "air", 0.08, 0.0003, 0.2)


def s_vitres_rafale(d=3.0):
    """Douze vitres posées étage par étage : tink de plus en plus aigus et serrés (0,0-2,0 s), scintillement final."""
    r = rng(17200)
    x = np.zeros(int(round(d * SR)))
    t0 = 0.0
    for k in range(12):
        poser(x, nrm(tink(1900 + 130 * k, 0.15, parts=((1.0, 1.0), (2.3, 0.4), (4.1, 0.2)), r=r)), t0, 0.6)
        t0 += 0.3 * (0.92 ** k) + 0.04
    for k in range(7):
        poser(x, nrm(tink(float(r.uniform(3500, 6500)), 0.2, r=r)), t0 + 0.15 + 0.09 * k, 0.18)
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.5)


def s_tonnerre(d=5.0):
    """Coup de tonnerre : claquement sec à 0,0 s, craquement déchirant, grondement qui roule et s'éloigne (5,0 s)."""
    r = rng(17210)
    n = int(round(d * SR))
    t = tt(d)
    x = bruit(r, n, 1200, 9000) * env_exp(t, 0.0003, 0.08) + 0.7 * bruit(r, n, 200, 3000) * env_exp(t, 0.001, 0.35)
    roule = nrm(lp(r.standard_normal(n), 160)) * (0.55 + 0.45 * lent(d, 3.5, 17211)) * np.clip(t / 0.15, 0, 1) * np.exp(-t / 1.8)
    x += 1.4 * roule + 0.8 * np.sin(2 * np.pi * np.cumsum(60 * (1 + 0.5 * np.exp(-t / 0.3))) / SR) * env_exp(t, 0.004, 0.9)
    return _sortie_mono(x, "salle", 0.15, 0.0003, 0.7)


# ----------------------------------------------------------------------------------------------------- catalogue
REPRIS = {   # nom -> plans conseillés (fonctions reprises de maison_sons / vidéos précédentes)
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12 (arrivée à 0,34 s)",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11 (arrivée à 0,42 s)",
    "whoosh_recul": "S01 la caméra monte avec la tour ; S12 recul final sur la tour finie ; sommet à 1,3 s",
    "pop_etiquette_a": "Étiquettes : S03 « PIEUX », S05 « NOYAU », S09 « 660 T » (alterner a / b / c)",
    "pop_etiquette_b": "idem : S04 « OSSATURE », S09 « AMORTISSEUR » (alterner)",
    "pop_etiquette_c": "idem : S01 hook « GRATTE-CIEL », S11 « SKY LOBBY » (alterner)",
    "mondo_apparait": "S01, S08, S09, S12 : Mondo surgit (pop à 0,26 s)",
    "mondo_ohoh": "S08 Mondo a le teint vert (mal de mer) : caler 0,0 s sur son geste",
    "mondo_sourit": "S09 Mondo émerveillé ; S12 Mondo content au sommet",
    "scintillement_court": "S12 les fenêtres qui s'allument au coucher du soleil",
    "beton_coule": "S03 le radier se coule (caler 0,15 s sur le début du jet) ; S05 le noyau de béton qui monte",
    "boue_succion": "S02 la boue qui remonte autour de la tour (en complément de tour_senfonce)",
}
DEPUIS_MAISON = ("clac_a", "clac_b", "clac_c", "eau_tuyau", "felicitations_ding")


def cat_reprise(M, nom):
    if nom in DEPUIS_MAISON:
        return MS.catalogue(M)[nom]
    fn, desc, _p, categorie, extra = MS.cat_reprise(M, nom)
    return (fn, desc, REPRIS[nom], categorie, extra)


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {}
    for nom in ("clac_a", "clac_b", "clac_c"):
        fn, desc, _p, c, ex = cat_reprise(M, nom)
        cat[nom] = (fn, desc, "LEITMOTIV : chaque « Alors tu… » pose sa pièce avec un clac (S03 radier, S04 première poutre, S05 noyau, S07 sommet affiné, S09 boule posée, S10 réservoir, S11 palier, S12 paratonnerre) ; alterner a / b / c", c, ex)
    imp = {"repere_s": {"impact": 0.0}}
    cat.update({
        "etage_tombe_a": (lambda: s_etage_tombe(17001, 50.0, 2.2), "Un étage qui tombe sur le précédent : boum grave, choc de béton, petit tak (0,55 s). Impact à 0,0 s. Prise a, la plus grave.", "S01 un étage isolé qui se pose (alterner a / b / c, du grave à l'aigu quand la tour monte)", "bruitage", imp),
        "etage_tombe_b": (lambda: s_etage_tombe(17002, 72.0, 1.7), "Un étage qui tombe, prise b (médium).", "S01 (alterner)", "bruitage", imp),
        "etage_tombe_c": (lambda: s_etage_tombe(17003, 98.0, 1.3), "Un étage qui tombe, prise c (la plus aiguë, la tour est haute).", "S01 (alterner)", "bruitage", imp),
        "etages_tombent": (s_etages_tombent, "Les étages s'empilent : 14 thuds de plus en plus aigus et rapprochés (0,0-2,0 s), poussière finale (3,2 s).", "S01 les étages de béton tombent l'un sur l'autre (caler 0,0 s sur le premier étage, il finit vers 2,0 s)", "bruitage", {"repere_s": {"debut": 0.0, "dernier": 2.0}}),
        "tour_senfonce": (s_tour_senfonce, "La tour s'enfonce dans l'argile : grondement grave qui descend (0,0-2,2 s), succion de boue (0,3-2,6 s), glou final à 2,7 s (3,0 s).", "S02 la tour s'enfonce et penche (caler 0,0 s sur le début de l'enfoncement)", "bruitage", {"repere_s": {"debut": 0.0, "glou": 2.7}}),
        "boue_succion": cat_reprise(M, "boue_succion"),
        "pieu_bang_a": (lambda: s_pieu_bang(17031, 1.0), "UN pieu battu : bang métallique sec, résonance du tube, choc sourd dans le sol (1,1 s). Impact à 0,0 s. Prise a.", "S03 un pieu qui touche le rocher (alterner a / b)", "bruitage", imp),
        "pieu_bang_b": (lambda: s_pieu_bang(17032, 0.86), "UN pieu battu, prise b (plus grave).", "S03 (alterner)", "bruitage", imp),
        "pieux_battus": (s_pieux_battus, "Cinq pieux battus à la file (0,0 / 0,6 / 1,1 / 1,55 / 1,95 s), de plus en plus sourds, rebond final à 2,6 s (3,4 s).", "S03 la grille de pieux descend (caler 0,0 s sur le premier ; instants dans repere_s.coups)", "bruitage", {"repere_s": {"coups": [0.0, 0.6, 1.1, 1.55, 1.95], "clac": 2.6}}),
        "beton_coule": cat_reprise(M, "beton_coule"),
        "beton_ecrase": (s_beton_ecrase, "Béton qui craque et s'écrase : craquements serrés (0,0-1,3 s), tassement brutal à 1,4 s, éboulis de gravats (1,5-3,4 s).", "S04 les étages du bas se fissurent puis se tassent (caler 1,4 s sur le tassement)", "bruitage", {"repere_s": {"debut": 0.0, "tassement": 1.4}}),
        "poutre_clang_a": (lambda: s_poutre_clang(17051, 1.0), "Une poutre d'acier qui se pose : clang métallique long, tintement des harmoniques (1,3 s). Impact à 0,0 s. Prise a.", "S04 une poutre qui se pose (alterner a / b / c)", "bruitage", imp),
        "poutre_clang_b": (lambda: s_poutre_clang(17052, 1.18), "Une poutre d'acier, prise b (plus claire).", "S04 (alterner)", "bruitage", imp),
        "poutre_clang_c": (lambda: s_poutre_clang(17053, 1.4), "Une poutre d'acier, prise c (la plus aiguë).", "S04 (alterner)", "bruitage", imp),
        "poutres_rafale": (s_poutres_rafale, "Huit poutres d'acier qui se posent de bas en haut (0,0-1,9 s), de plus en plus aiguës et serrées.", "S04 l'ossature d'acier monte (caler 0,0 s sur la première poutre)", "bruitage", {"repere_s": {"debut": 0.0, "dernier": 1.9}}),
        "vent_fort": (s_vent_fort, "Vent fort d'altitude : souffle large en rafales, sifflements aigus, grondement grave. Boucle de 10 s.", "S05 le vent pousse la tour (tout le plan, monter avec la flexion), S06, S07", "ambiance", B_),
        "tour_plie": (s_tour_plie, "La tour plie comme un roseau : gémissement d'acier grave qui monte (0,0-2,2 s), craquements (0,5-2,5 s), soupir de retour (3,6 s).", "S05 la tour se courbe (caler 0,0 s sur le début de la flexion, sommet de flexion vers 2,2 s)", "bruitage", {"repere_s": {"debut": 0.0, "sommet": 2.2}}),
        "tourbillons_sifflent": (s_tourbillons_sifflent, "Sifflement des tourbillons : sifflements alternés gauche / droite (alternance toutes les 0,8 s). Boucle de 8 s.", "S06 tourbillons qui secouent la tour ; S07 baisser quand ils se brisent", "ambiance", B_),
        "verre_glisse": (s_verre_glisse, "Un verre qui glisse sur une table : frottement de verre (0,0-0,7 s), tintement d'arrêt à 0,75 s (1,2 s).", "S08 un verre glisse sur un bureau (caler 0,75 s sur l'arrêt)", "bruitage", {"repere_s": {"debut": 0.0, "arret": 0.75}}),
        "tasse_glisse": (s_tasse_glisse, "Une tasse de café qui roule et se renverse : raclement (0,0-0,6 s), tintement d'arrêt à 0,65 s, clapotis (0,8-1,4 s).", "S08 le café se renverse (caler 0,65 s sur l'arrêt de la tasse)", "bruitage", {"repere_s": {"debut": 0.0, "arret": 0.65}}),
        "mal_de_mer": (s_mal_de_mer, "« Oh là là » du mal de mer, MUET : trombone qui se tord en deux houles (0,0-1,6 s), wah-wah qui se ferme (1,8 s).", "S08 Mondo et les employés ont le mal de mer (caler 0,0 s sur la grimace)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "mondo_apparait": cat_reprise(M, "mondo_apparait"),
        "mondo_ohoh": cat_reprise(M, "mondo_ohoh"),
        "mondo_sourit": cat_reprise(M, "mondo_sourit"),
        "pendule_grondement": (s_pendule_grondement, "Le grand pendule de 660 T : grondement grave qui va et vient (un swing toutes les 1,5 s, amorti), clonk de vérin à chaque bout (0,75 / 2,25 / 3,75 / 5,25 s) (6,0 s).", "S09 la boule part de l'autre côté (caler 0,75 s sur le premier bout de course)", "bruitage", {"repere_s": {"debut": 0.0, "bouts": [0.75, 2.25, 3.75, 5.25]}}),
        "robinet_crachote": (s_robinet_crachote, "Robinet qui crachote puis coule : toux d'air et gouttes (0,0-1,8 s), jet qui s'installe à 1,85 s, eau qui coule jusqu'à 4,0 s.", "S10 le robinet du sommet crachote puis coule (caler 1,85 s sur l'eau qui arrive)", "bruitage", {"repere_s": {"debut": 0.0, "coule": 1.85}}),
        "pompes_demarrent": (s_pompes_demarrent, "Des pompes qui démarrent de bas en haut : quatre clonk + montée de ronron (0,0 / 0,6 / 1,2 / 1,8 s), ronron en fond (3,2 s).", "S10 les pompes s'allument de bas en haut (caler 0,0 s sur la première)", "bruitage", {"repere_s": {"pompes": [0.0, 0.6, 1.2, 1.8]}}),
        "pompes_ronron": (s_pompes_ronron, "Ronron de pompes qui tournent : bourdonnement grave stable, souffle d'eau dans les tuyaux. Boucle de 6 s.", "S10 après `pompes_demarrent` (fond bas)", "ambiance", B_),
        "eau_monte": (s_eau_monte, "L'eau monte dans la gaine : glouglou qui monte en hauteur par gloups plus aigus (0,0-4,0 s), ruissellement (4,5 s).", "S10 l'eau bleue monte par paliers (caler 0,0 s sur le bas de la gaine)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "eau_tuyau": cat_reprise(M, "eau_tuyau"),
        "cable_grince": (s_cable_grince, "Un câble d'ascenseur interminable qui s'étire : cinq grincements d'acier qui montent (0,0 / 0,7 / 1,3 / 1,85 / 2,35 s), vibration finale (3,2 s).", "S11 le câble s'étire et s'amincit (caler 0,0 s sur le début de l'étirement)", "bruitage", {"repere_s": {"grincements": [0.0, 0.7, 1.3, 1.85, 2.35]}}),
        "cable_claque": (s_cable_claque, "Une fibre du câble lâche (gag) : ting tendu (0,0-0,2 s), claquement de fouet à 0,22 s, vibration (1,4 s).", "S11 la fibre lâche (caler 0,22 s sur la rupture)", "bruitage", {"repere_s": {"debut": 0.0, "claque": 0.22}}),
        "ascenseur_ding": (s_ascenseur_ding, "Ding d'ascenseur qui arrive : deux notes de carillon (0,0 s et 0,28 s), résonance douce (2,0 s).", "S11 la cabine arrive au palier de l'étage 50 (« ding » à 0,0 s)", "bruitage", {"repere_s": {"ding": 0.0}}),
        "vitre_pose_a": (lambda: s_vitre_pose(17201, 1.0), "Une vitre qui se pose : tink de verre clair, résonance fine, clic de joint (0,9 s). Impact à 0,0 s. Prise a.", "S12 une vitre isolée (alterner a / b)", "bruitage", imp),
        "vitre_pose_b": (lambda: s_vitre_pose(17202, 1.12), "Une vitre qui se pose, prise b (plus claire).", "S12 (alterner)", "bruitage", imp),
        "vitres_rafale": (s_vitres_rafale, "Douze vitres posées étage par étage : tink de plus en plus aigus et serrés (0,0-2,0 s), scintillement final (3,0 s).", "S12 le mur-rideau se pose (caler 0,0 s sur la première vitre)", "bruitage", {"repere_s": {"debut": 0.0, "dernier": 2.0}}),
        "tonnerre": (s_tonnerre, "Coup de tonnerre : claquement sec à 0,0 s, craquement déchirant, grondement qui roule et s'éloigne (5,0 s).", "S12 l'éclair frappe le paratonnerre (caler 0,0 s sur le flash)", "bruitage", {"repere_s": {"coup": 0.0}}),
        "felicitations_ding": cat_reprise(M, "felicitations_ding"),
        "scintillement_court": cat_reprise(M, "scintillement_court"),
        "pop_etiquette_a": cat_reprise(M, "pop_etiquette_a"),
        "pop_etiquette_b": cat_reprise(M, "pop_etiquette_b"),
        "pop_etiquette_c": cat_reprise(M, "pop_etiquette_c"),
        "whoosh_recul": cat_reprise(M, "whoosh_recul"),
        "whoosh_coupe_a": cat_reprise(M, "whoosh_coupe_a"),
        "whoosh_coupe_b": cat_reprise(M, "whoosh_coupe_b"),
    })
    return cat


FADE_FIN = {"mondo_ohoh": 0.03}
GROUPES = [("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c"), ("clac_a", "clac_b", "clac_c"),
           ("etage_tombe_a", "etage_tombe_b", "etage_tombe_c"), ("poutre_clang_a", "poutre_clang_b", "poutre_clang_c"), ("pieu_bang_a", "pieu_bang_b"),
           ("vitre_pose_a", "vitre_pose_b")]

# ----------------------------------------------------------------------------------------------------- musique
ALORS = ("L03", "L04", "L05", "L07", "L09", "L10", "L11")   # sept « Alors » : relances (le mot « Alors » lui-même, même en milieu de phrase)
EV_MODE = ('ev_mode = [(0.0, "sol"), (prem("L02"), "prob"), (mt("L03", "alors"), "sol"), (prem("L04"), "prob"), (mt("L04", "alors"), "sol"), '
           '(prem("L05"), "prob"), (mt("L05", "alors"), "sol"), (prem("L06"), "prob"), (mt("L07", "alors"), "sol"), (prem("L08"), "prob"), '
           '(mt("L09", "alors"), "sol"), (prem("L10"), "prob"), (mt("L10", "alors"), "sol"), (prem("L11"), "prob"), (mt("L11", "alors"), "sol"), '
           '(prem("L12"), "sol"), (t_fel, "fin")]')
BORNES = ('bornes = [("A", 0.0, tA[0])] + [(chr(66 + i), tA[i], tA[i + 1]) for i in range(len(tA) - 1)] + '
          '[(chr(65 + len(tA)), tA[-1], t_fel), (chr(66 + len(tA)), t_fel, T_FIN)]')
CIBLE = 'CIBLE = {k: -23.5 for k in "ABCDEFGHI"}; CIBLE["A"] = -23.0; CIBLE["I"] = -24.5'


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
    rep('t_fel = mt("L15", "licitations")', 't_fel = mt("L12", "licitations")')
    rep('t_fin_voix = M.voix["L15"]["to"] / FPS', 't_fin_voix = M.voix["L12"]["to"] / FPS')
    rep('t_maison = mt("L01", "maison")', 't_maison = mt("L01", "gratte")')
    rep(r"ev_mode = \[.*?\(t_fel, \"fin\"\)\]", EV_MODE, regex=True)
    rep(r"bornes = \[.*?\(\"H\", t_fel, T_FIN\)\]", BORNES, regex=True)
    rep(r"CIBLE = \{.*?\}", CIBLE, regex=True)
    rep("rng(14014)", "rng(17017)")
    rep("S01 « maison » : arpège", "S01 « gratte-ciel » : arpège")
    rep("hook « 4 MURS → UNE MAISON »", "hook « 100 ÉTAGES → UN GRATTE-CIEL »")
    rep('fort("maison", t_maison', 'fort("gratte_ciel", t_maison')
    rep("S15 « Félicitations »", "S12 « Félicitations »")
    return src


def composer_musique_gratteciel(M: Minutage):
    ns = dict(vars(MS))
    exec(compile(_composer_source(), "<musique_gratteciel>", "exec"), ns)   # noqa: S102 (source de notre propre dépôt)
    return ns["composer_musique"](M)


# ----------------------------------------------------------------------------------------------------- principal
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
            if not extra.get("boucle"):
                x = fondu(x, 0.005, 0.0)   # fondu d'entrée de 5 ms : pas de clic au début du fichier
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
        lignes_loud.append(f"{nom:<22}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   I {str(entree['lufs_i']):>6}   "
                           f"crête vraie {entree['crete_vraie_dbfs']}   gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) or not (DOSSIER_SON / "musique.wav").exists()
    if faire_musique:
        print("3. musique (composition depuis le minutage + rendu des pistes)")
        stems, info = composer_musique_gratteciel(M)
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
            "tonalite": "la mineur - ré mineur - fa sur les « Mais… », do - fa - sol sur les « Alors… » ; fin do majeur 9 sur « Félicitations »",
            "tempos_bpm": info["tempos_bpm"], "pas_s_par_segment": info["pas_s"], "ancres_grille": info["ancres"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 et dure EXACTEMENT toute la vidéo (DURATION). Les 4 pistes ont le même gain que musique.wav. "
                    "Pulsation régulière à ≈ 112 bpm ancrée sur chaque « Alors » (L03, L04, L05, L07, L09, L10, L11 : relances `alors_Lxx` dans temps_forts) et sur « Félicitations » (L12 : accord chaleureux). "
                    "La note finale tient jusqu'à la fin de marque où un fondu de 0,8 s l'éteint. Gain conseillé ≈ -25 LUFS intégré sous la voix. "
                    "Si timing.ts change : python audio/gratteciel_sons.py --seulement musique (SANS --cache).",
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
    desc_stems = {"percussions": "tambour de bois, grosse peau douce, claps, hochet, woodblock, cymbale", "basse": "basse ronde",
                  "melodie": "marimba, pizzicati, carillon et cors", "nappe": "nappe tenue : sombre sur les « Mais… », claire sur les « Alors… », chaleureuse sur « Félicitations »"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, « tuto chill » de chantier (marimba, percussions de bois) à ≈ 112 bpm : relance sur chaque « Alors » (L03, L04, L05, L07, L09, L10, L11), mineure sur les « Mais… », majeure sur les « Alors… », chaleureuse sur « Félicitations » (L12). Composée à partir du minutage (0,0 s = image 0). Voir « _musique ».",
        "plans": "S01 à S12 (éteinte à la fin de marque)", "categorie": "musique", "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"],
        "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"], "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-25.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<22}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S12", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<22}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/gratteciel_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS (prises d'un même son ramenées à la même sonie) ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS ; fondu d'entrée de 5 ms sur chaque son non bouclé",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30).",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_ecrase', image: motDe('L04', 'écrasent') - im(sons.beton_ecrase.repere_s.tassement), son: 'beton_ecrase' }];",
                       "regeneration": "python audio/gratteciel_sons.py --seulement musique   (après un changement de timing.ts, SANS --cache)"}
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
