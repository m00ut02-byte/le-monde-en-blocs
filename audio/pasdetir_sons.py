"""Bibliothèque sonore + musique de la vidéo 18 « Comment une dalle de béton devient un pas de tir » (série CHANTIERS, problème -> solution, 12 plans).

Tout est synthétisé localement (numpy/scipy), déterministe : rien n'est téléchargé. Réutilise (via gratteciel_sons / maison_sons) : clac_a/b/c (leitmotiv),
whoosh de coupe, pops d'étiquettes, Mondo, carillon de félicitations, tonnerre, vapeur, clang d'acier. Fabrique : fusée qui se pose, mise à feu, grondement
des moteurs, béton qui explose, éclats qui ricochent, pelleteuse, rampe d'acier, souffle de flamme déviée, bruit énorme, boulons, déluge, réservoirs,
tour et bras hydrauliques, orage / éclair / paratonnerres, moteur qui toussote, fusée qui bascule, rembobinage, pinces, étincelles, fwoosh, porte du
hangar, chenilles, pas du piéton, goudron, galets, dézoom vers le globe, décollage final. Musique « tuto chill » de la vidéo 14 (`maison_sons.composer_musique`)
avec d'autres ancres : relances sur chaque « Alors » (L03, L05, L06, L07, L08, L09, L11), fin chaleureuse sur « Félicitations » puis coupe.

Relancer (depuis la racine du projet) :
    python audio/pasdetir_sons.py                       # tout
    python audio/pasdetir_sons.py --sans-musique        # bruitages seulement
    python audio/pasdetir_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts), SANS --cache
    python audio/pasdetir_sons.py --cache               # minutage du dernier passage ; JAMAIS après un changement de timing.ts
Sorties : public/blocs/pasdetir/son/*.wav (48 kHz, 16 bits, stéréo, crête vraie -1 dBFS), src/blocs/pasdetir/sons.json, contrôles dans out/blocs/pasdetir/son_controle/.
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
import gratteciel_sons as G  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, STEMS, bp, boucler, ebur128, ecrire_wav, env_exp, fondu, lent, lire_wav, lp, lufs_int, lufs_m_max,
    modes_amortis, mono_st, nrm, poser, st, tt, bruit_forme, craquer,
)
from hoover_sons import rng, bruit, choc, clac, gloup, tink  # noqa: E402
from maison_sons import _sortie_mono  # noqa: E402

TOI = PROJET / "src" / "blocs" / "pasdetir"
DOSSIER_SON = PROJET / "public" / "blocs" / "pasdetir" / "son"
REL_SON = "blocs/pasdetir/son"
CONTROLE = PROJET / "out" / "blocs" / "pasdetir" / "son_controle"
TMP = PROJET / "out" / "blocs" / "pasdetir" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON   # gratteciel_sons a posé son propre dossier à l'import : on le remplace


# ----------------------------------------------------------------------------------------------------- minutage
def _ts_extraction() -> str:
    src = (PROJET / "src").as_posix()
    return f"""import {{ DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/pasdetir/timing';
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


# ----------------------------------------------------------------------------------------------------- outils
def _sub(f_sub, d, tau, glisse=0.8):
    t = tt(d)
    return np.sin(2 * np.pi * np.cumsum(f_sub * (1 + glisse * np.exp(-t / 0.04))) / SR) * env_exp(t, 0.003, tau)


def _lit(d, xf, graine, build):
    """Boucle stéréo : build(r, D, c) -> mono de D = d + xf secondes, deux canaux indépendants, bouclage sans couture."""
    D = d + xf
    return boucler(st(*[build(rng(graine + c), D, c) for c in range(2)]), xf)


def _bed(D, centre, large, graine, lo_vit=0.8, creux=0.4):
    """Souffle large centré sur `centre` Hz, largeur `large` octaves, avec rafales lentes."""
    n = int(round(D * SR))
    b = nrm(bruit_forme(D, lambda tm, f: np.exp(-0.5 * (np.log2(f / centre) / large) ** 2), graine))[:n]
    return b * (creux + (1 - creux) * lent(D, lo_vit, graine + 1))


def _decroit(t, tau):
    return np.exp(-t / tau)


# ----------------------------------------------------------------------------------------------------- sons nouveaux
def s_fusee_pose(d=1.5):
    """La fusée se pose sur la dalle : clac lourd (béton + acier), boum grave, résonance de la jupe, petit rebond (1,5 s). Impact à 0,0 s."""
    r = rng(18010)
    x = np.zeros(int(d * SR))
    poser(x, _sub(44.0, d, 0.22), 0.0, 0.85)
    poser(x, nrm(choc(r, 5.0, 0.8, 0.9)), 0.0, 0.8)
    poser(x, nrm(clac(r, 0.8)), 0.0, 0.5)
    poser(x, nrm(modes_amortis(r, tt(1.0), [(150, 1.0, 0.22), (410, 0.7, 0.14), (930, 0.4, 0.08)], glisse=0.01, flou=0.3)), 0.0, 0.5)
    poser(x, nrm(clac(r, 0.55)), 0.2, 0.28)
    return _sortie_mono(x, "salle", 0.14, 0.0003, 0.4)


def s_mise_a_feu(d=4.5):
    """Mise à feu : « whump » d'allumage à 0,0 s, claquements, grondement qui enfle (0,2-2,0 s), plein régime jusqu'à 4,5 s."""
    r = rng(18020)
    n = int(d * SR)
    t = tt(d)
    mont = np.clip((t - 0.1) / 1.8, 0, 1) ** 1.5
    roar = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / (180 + 500 * np.clip(tm / 1.8, 0, 1))) / 1.5) ** 2), 18021))[:n] * (0.3 + 0.7 * lent(d, 7, 18022))
    x = roar * (0.15 + 0.85 * mont)
    x += 0.7 * _sub(48.0, d, 0.25) + 0.45 * np.sin(2 * np.pi * np.cumsum(38 + 6 * mont) / SR) * (0.1 + mont)
    x += 0.5 * bruit(r, n, 1500, 8000) * env_exp(t, 0.03, 0.35)
    poser(x, craquer(r, 1.6, 50, 300, 3000, g=0.8), 0.05, 0.4)
    x *= np.clip(t / 0.01, 0, 1) * np.clip((d - 0.05 - t) / 0.3, 0, 1)
    return _sortie_mono(x, "salle", 0.1, 0.001, 0.4)


def s_grondement_moteurs(d=8.0, xf=0.8):
    """Grondement des moteurs à plein régime : rugissement large, sub qui tremble, crépitement. Boucle de 8 s."""
    def b(r, D, c):
        n = int(round(D * SR))
        t = tt(D)
        x = _bed(D, 300, 1.7, 18030 + c, 2.5, 0.5) * 0.9
        x += 0.8 * nrm(lp(r.standard_normal(n), 100)) * (0.7 + 0.3 * lent(D, 4, 18033 + c))
        x += 0.5 * np.sin(2 * np.pi * 41 * t + r.uniform(0, 6)) + 0.3 * np.sin(2 * np.pi * 82.5 * t)
        x += 0.25 * bruit(r, n, 2500, 9000) * (0.4 + 0.6 * lent(D, 12, 18036 + c))
        return x
    return _lit(d, xf, 18030, b)


def s_beton_explose(d=3.4):
    """Le béton explose sous la flamme : boum sourd, éclatement (0,0 s), nuage de gravats, pluie d'éclats qui retombent (0,2-3,0 s). Impact à 0,0 s."""
    r = rng(18040)
    n = int(d * SR)
    x = np.zeros(n)
    poser(x, _sub(36.0, d, 0.35), 0.0, 0.9)
    poser(x, nrm(choc(r, 6.0, 0.7, 1.2)), 0.0, 1.0)
    poser(x, bruit(r, int(1.4 * SR), 250, 7000) * env_exp(tt(1.4), 0.004, 0.3), 0.0, 0.5)
    poser(x, craquer(r, 0.6, 80, 600, 3500, g=0.9), 0.0, 0.5)
    for _ in range(34):
        poser(x, nrm(choc(r, float(r.uniform(0.2, 1.2)), 0.5, 0.3)), 0.15 + float(r.uniform(0, 2.6)) ** 1.15, float(r.uniform(0.08, 0.35)))
    return _sortie_mono(x, "salle", 0.15, 0.0003, 0.6)


def s_eclat_ricoche(graine, f):
    """Un éclat de béton qui ricoche sur le métal de la fusée : « tching » aigu, deux rebonds (0,9 s). Impact à 0,0 s."""
    r = rng(graine)
    x = np.zeros(int(0.9 * SR))
    poser(x, nrm(tink(f, 0.07, parts=((1.0, 1.0), (2.4, 0.5), (4.3, 0.3)), r=r)), 0.0, 0.8)
    poser(x, nrm(choc(r, 0.3, 0.2, 0.08)), 0.0, 0.45)
    poser(x, nrm(tink(f * 1.12, 0.05, r=r)), 0.11, 0.3)
    poser(x, nrm(tink(f * 0.93, 0.04, r=r)), 0.2, 0.15)
    return _sortie_mono(x, "air", 0.08, 0.0003, 0.2)


def s_eclats_mitraille(d=2.4):
    """Les morceaux de béton mitraillent la fusée : rafale de chocs et de ricochets de plus en plus serrés (0,0-1,9 s)."""
    r = rng(18060)
    x = np.zeros(int(d * SR))
    t0 = 0.0
    k = 0
    while t0 < 1.9:
        poser(x, nrm(choc(r, float(r.uniform(0.2, 0.7)), 0.3, 0.1)), t0, 0.5)
        poser(x, nrm(tink(float(r.uniform(1800, 4200)), 0.06, r=r)), t0 + 0.005, float(r.uniform(0.3, 0.7)))
        t0 += max(0.045, 0.2 * (0.93 ** k) + float(r.uniform(0, 0.04)))
        k += 1
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.4)


def s_pelleteuse(d=5.0):
    """Pelleteuse qui creuse : moteur diesel qui tourne, quatre coups de godet qui raclent (0,5 / 1,7 / 2,9 / 4,0 s), terre qui retombe."""
    r = rng(18070)
    n = int(d * SR)
    t = tt(d)
    pulse = 0.6 + 0.4 * np.sin(2 * np.pi * 11 * t) ** 2
    x = (np.sin(2 * np.pi * np.cumsum(46 + 3 * lent(d, 3, 18071)) / SR) * 0.5 + 0.25 * np.sin(2 * np.pi * 92 * t)) * pulse
    x += 0.35 * nrm(lp(r.standard_normal(n), 220)) * pulse + 0.1 * bruit(r, n, 800, 3500) * pulse
    for tk in (0.5, 1.7, 2.9, 4.0):
        L = 0.75
        u = tt(L)
        rac = nrm(bp(r.standard_normal(len(u)), 500, 3200, 2)) * np.sin(np.pi * u / L) ** 0.8 * (0.6 + 0.4 * lent(L, 20, 18072 + int(tk * 10)))
        poser(x, rac, tk, 0.55)
        poser(x, nrm(modes_amortis(r, tt(0.3), [(130, 1.0, 0.07), (360, 0.6, 0.04)], flou=0.5)), tk + L, 0.4)
        for _ in range(7):
            poser(x, nrm(choc(r, float(r.uniform(0.2, 0.7)), 0.8, 0.2)), tk + L + 0.05 + float(r.uniform(0, 0.4)), float(r.uniform(0.08, 0.25)))
    x *= np.clip(t / 0.3, 0, 1) * np.clip((d - 0.05 - t) / 0.4, 0, 1)
    return _sortie_mono(x, "salle", 0.1, 0.002, 0.4)


def s_rampe_clang(d=2.0):
    """Le déflecteur d'acier se pose : clang grave, long, thud dans le fond de la tranchée (2,0 s). Impact à 0,0 s."""
    r = rng(18080)
    x = np.zeros(int(d * SR))
    poser(x, G._clang(r, 0.6, d), 0.0, 0.9)
    poser(x, _sub(55.0, d, 0.2), 0.0, 0.6)
    poser(x, nrm(choc(r, 3.0, 0.9, 0.5)), 0.0, 0.6)
    return _sortie_mono(x, "salle", 0.2, 0.0003, 0.5)


def s_flamme_souffle(d=6.0, xf=0.6):
    """La flamme déviée file dans la tranchée : souffle chaud large, grondement, sifflement de gaz. Boucle de 6 s."""
    def b(r, D, c):
        n = int(round(D * SR))
        x = _bed(D, 600, 1.5, 18090 + c, 1.2, 0.35) * 0.9
        x += 0.8 * nrm(lp(r.standard_normal(n), 130)) * (0.6 + 0.4 * lent(D, 2, 18093 + c))
        x += 0.3 * nrm(bp(r.standard_normal(n), 2500, 7500, 2)) * (lent(D, 1.5, 18095 + c) ** 1.5)
        return x
    return _lit(d, xf, 18090, b)


def s_bruit_enorme(d=4.0):
    """Le bruit énorme et sourd : pulsations graves de plus en plus fortes (0,0-3,0 s), pression qui écrase, coup final à 3,3 s."""
    r = rng(18100)
    n = int(d * SR)
    t = tt(d)
    mont = np.clip(t / 3.2, 0, 1) ** 1.3
    am = (0.5 + 0.5 * np.sin(2 * np.pi * 5.5 * t - 1.2)) ** 1.5
    x = np.sin(2 * np.pi * np.cumsum(30 + 8 * mont) / SR) * (0.3 + 0.7 * am) * (0.25 + mont)
    x += 0.5 * nrm(lp(r.standard_normal(n), 120)) * (0.3 + 0.7 * am) * (0.2 + mont)
    x += 0.25 * _bed(d, 350, 1.2, 18101, 3, 0.3) * mont
    poser(x, _sub(34.0, 0.9, 0.3), 3.3, 1.1)
    poser(x, nrm(choc(r, 7.0, 0.9, 0.9)), 3.3, 0.6)
    x *= np.clip(t / 0.15, 0, 1) * np.clip((d - 0.03 - t) / 0.5, 0, 1)
    return _sortie_mono(x, "salle", 0.15, 0.003, 0.4)


def s_boulon_ping(graine, f):
    """Un boulon saute de la jupe : « ping » métallique aigu, petit cliquetis au retour (0,9 s). Impact à 0,0 s."""
    r = rng(graine)
    x = np.zeros(int(0.9 * SR))
    poser(x, nrm(tink(f, 0.14, parts=((1.0, 1.0), (2.76, 0.4), (5.4, 0.2)), r=r)), 0.0, 0.8)
    poser(x, nrm(modes_amortis(r, tt(0.04), [(4800, 1.0, 0.003)], flou=0.9)), 0.0, 0.4)
    poser(x, nrm(tink(f * 0.6, 0.05, r=r)), 0.42, 0.18)
    return _sortie_mono(x, "air", 0.08, 0.0003, 0.25)


def s_deluge(d=8.0, xf=0.7):
    """Le déluge : torrent d'eau qui tombe, rideau puissant, éclaboussures. Boucle de 8 s."""
    def b(r, D, c):
        n = int(round(D * SR))
        x = _bed(D, 3200, 1.6, 18110 + c, 1.0, 0.7) * 0.9
        x += 0.6 * _bed(D, 600, 1.3, 18113 + c, 0.7, 0.6)
        x += 0.25 * nrm(lp(r.standard_normal(n), 150))
        x += 0.18 * nrm(bp(r.standard_normal(n), 6000, 11000, 2)) * (0.5 + 0.5 * lent(D, 18, 18115 + c))
        return x
    return _lit(d, xf, 18110, b)


def s_reservoirs(d=6.0, xf=0.5):
    """Les réservoirs se remplissent : gargouillis graves, ébullition de l'oxygène liquide, vibration de cuve. Boucle de 6 s."""
    def b(r, D, c):
        n = int(round(D * SR))
        x = np.zeros(n)
        for _ in range(int(D * 9)):
            poser(x, gloup(r, float(r.uniform(70, 260)), float(r.uniform(0.1, 0.28))), float(r.uniform(0, D - 0.3)), float(r.uniform(0.2, 0.6)))
        x += 0.35 * nrm(lp(r.standard_normal(n), 300)) * (0.5 + 0.5 * lent(D, 1.5, 18120 + c))
        x += 0.25 * np.sin(2 * np.pi * 58 * tt(D) + r.uniform(0, 6))
        return x
    return _lit(d, xf, 18120, b)


def s_tour_clang(graine, e):
    """Un niveau de la tour qui se pose : clang d'acier moyen (1,1 s). Impact à 0,0 s."""
    return _sortie_mono(G._clang(rng(graine), e, 1.1), "salle", 0.1, 0.0003, 0.4)


def s_tour_monte(d=5.5):
    """La tour ombilicale monte : quatorze clangs d'acier de plus en plus aigus et serrés (0,0-4,6 s), moteur de grue en fond."""
    r = rng(18140)
    x = np.zeros(int(d * SR))
    t0 = 0.0
    for k in range(14):
        poser(x, G._clang(r, 0.7 + 0.04 * k, 1.1), t0, 0.7)
        t0 += 0.46 * (0.93 ** k) + 0.05
    t = tt(d)
    x += 0.12 * np.sin(2 * np.pi * np.cumsum(70 + 40 * t / d) / SR) * np.clip(t / 0.4, 0, 1) * np.clip((d - 0.1 - t) / 0.5, 0, 1)
    return _sortie_mono(x, "salle", 0.12, 0.0003, 0.5)


def s_bras_hydraulique(graine, f0):
    """Un bras ravitailleur pivote et se branche : plainte hydraulique (0,0-1,0 s), souffle d'air, « clonk » de verrouillage à 1,1 s (1,7 s)."""
    r = rng(graine)
    n = int(1.7 * SR)
    t = tt(1.7)
    glis = np.clip(t / 1.0, 0, 1)
    pl = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 0.5 * glis)) / SR) * 0.4 + 0.2 * np.sin(2 * np.pi * np.cumsum(2.01 * f0 * (1 + 0.5 * glis)) / SR)
    pl *= np.clip(t / 0.08, 0, 1) * np.clip((1.05 - t) / 0.12, 0, 1) * (t < 1.05)
    x = pl + 0.35 * nrm(bp(r.standard_normal(n), 900, 4500, 2)) * np.clip(t / 0.1, 0, 1) * np.clip((1.05 - t) / 0.2, 0, 1) * (0.5 + 0.5 * lent(1.7, 14, graine + 1))
    poser(x, nrm(modes_amortis(r, tt(0.5), [(170, 1.0, 0.09), (420, 0.8, 0.07), (1100, 0.5, 0.04), (2300, 0.3, 0.02)], flou=0.4)), 1.1, 0.9)
    poser(x, nrm(choc(r, 1.0, 0.8, 0.3)), 1.1, 0.5)
    return _sortie_mono(x, "salle", 0.1, 0.002, 0.3)


def s_orage(d=10.0, xf=0.8):
    """Orage : vent bas, grondements lointains qui roulent, rafales sourdes. Boucle de 10 s."""
    def b(r, D, c):
        n = int(round(D * SR))
        x = _bed(D, 300, 1.3, 18160 + c, 0.5, 0.3) * 0.7
        x += 1.1 * nrm(lp(r.standard_normal(n), 110)) * (lent(D, 0.5, 18163 + c) ** 1.5)
        x += 0.2 * nrm(bp(r.standard_normal(n), 1200, 3000, 2)) * (lent(D, 0.3, 18165 + c) ** 3)
        return x
    return _lit(d, xf, 18160, b)


def s_eclair(d=1.6):
    """L'éclair : claquement électrique sec à 0,0 s, crépitement qui s'étire (0,1-0,8 s), bourdonnement (1,6 s). Flash à 0,0 s."""
    r = rng(18170)
    n = int(d * SR)
    t = tt(d)
    x = bruit(r, n, 2500, 14000) * env_exp(t, 0.0005, 0.09) * 1.2
    x += 0.6 * np.sin(2 * np.pi * np.cumsum(50 + 400 * np.exp(-t / 0.05)) / SR) * env_exp(t, 0.001, 0.25)
    cr = craquer(r, 0.8, 90, 1500, 9000, g=0.9)
    poser(x, cr * np.linspace(1.0, 0.1, len(cr)), 0.04, 0.55)
    x += 0.12 * np.sin(2 * np.pi * 120 * t) * env_exp(t, 0.01, 0.6)
    return _sortie_mono(x, "air", 0.12, 0.0002, 0.4)


def s_paratonnerres(d=3.4):
    """Les trois paratonnerres sortent en télescope : raclement d'acier qui glisse (0,0-0,9 / 0,9-1,7 / 1,7-2,5 s), verrou « clonk » à 0,9 / 1,7 / 2,5 s."""
    r = rng(18180)
    x = np.zeros(int(d * SR))
    for k, (a, b) in enumerate(((0.0, 0.9), (0.8, 1.7), (1.6, 2.5))):
        u = tt(b - a)
        gl = nrm(bp(r.standard_normal(len(u)), 700 + 150 * k, 3200, 2)) * np.sin(np.pi * u / (b - a)) ** 0.6 * (0.6 + 0.4 * lent(b - a, 25, 18181 + k))
        gl += 0.4 * np.sin(2 * np.pi * np.cumsum(180 + 120 * u / (b - a)) / SR) * np.sin(np.pi * u / (b - a))
        poser(x, gl, a, 0.5)
        poser(x, nrm(modes_amortis(r, tt(0.6), [(240 + 30 * k, 1.0, 0.1), (610, 0.7, 0.07), (1500, 0.4, 0.04)], flou=0.4)), b, 0.8)
    return _sortie_mono(x, "salle", 0.12, 0.002, 0.5)


def s_moteur_toussote(graine, nb, d=1.4):
    """Un moteur qui toussote : pétarades irrégulières, flammes qui crachent, ratés (%d claquements)."""
    r = rng(graine)
    x = np.zeros(int(d * SR))
    t0 = 0.05
    for k in range(nb):
        poser(x, _sub(float(r.uniform(60, 95)), 0.3, 0.07, 0.4), t0, 0.7)
        poser(x, bruit(r, int(0.25 * SR), 300, 5000) * env_exp(tt(0.25), 0.004, 0.06), t0, float(r.uniform(0.4, 0.8)))
        poser(x, nrm(clac(r, float(r.uniform(0.6, 1.2)))), t0, 0.2)
        t0 += float(r.uniform(0.1, 0.32)) * (1 + 0.15 * k)
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.3)


def s_moteur_toussote_serie(d=3.4):
    """Le moteur 2 crachote par à-coups : six pétarades irrégulières (0,0-2,6 s), un raté, un dernier toussotement (3,4 s)."""
    r = rng(18200)
    x = np.zeros(int(d * SR))
    for tk, g in ((0.0, 0.8), (0.35, 0.6), (0.9, 0.9), (1.25, 0.5), (1.9, 1.0), (2.15, 0.6), (2.9, 0.4)):
        poser(x, s_moteur_toussote(int(r.integers(1, 10 ** 6)), 2, 0.7)[:, 0], tk, g)
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.4)


def s_fusee_bascule(d=3.8):
    """La fusée bascule (gag) : gémissement d'acier qui monte (0,0-2,2 s), craquements, énorme choc au sol à 2,4 s, éboulis et résonance (3,8 s)."""
    r = rng(18210)
    n = int(d * SR)
    t = tt(d)
    f = 65 + 70 * np.clip(t / 2.3, 0, 1) ** 1.6
    gem = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.012 * np.sin(2 * np.pi * 5 * t))) / SR) * 0.5 + 0.3 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR)
    gem *= np.clip(t / 0.5, 0, 1) * (t < 2.35) * np.clip((2.4 - t) / 0.08, 0, 1)
    x = gem + 0.25 * nrm(lp(r.standard_normal(n), 220)) * np.clip(t / 0.6, 0, 1) * (t < 2.4)
    poser(x, craquer(r, 1.6, 20, 300, 1800, g=0.9), 0.5, 0.6)
    poser(x, _sub(34.0, 1.4, 0.3), 2.4, 1.2)
    poser(x, nrm(choc(r, 8.0, 0.8, 1.2)), 2.4, 1.0)
    poser(x, G._clang(r, 0.45, 1.3), 2.4, 0.8)
    for _ in range(16):
        poser(x, nrm(choc(r, float(r.uniform(0.3, 1.2)), 0.5, 0.3)), 2.55 + float(r.uniform(0, 1.0)) ** 1.2, float(r.uniform(0.1, 0.3)))
    return _sortie_mono(x, "salle", 0.15, 0.002, 0.5)


def s_rembobinage(d=1.8):
    """Rembobinage : zip aigu de bande qui défile à l'envers, « vrrrip » qui monte (0,0-1,5 s) et se coupe sec (1,8 s)."""
    r = rng(18220)
    n = int(d * SR)
    t = tt(d)
    f = 250 * (2 ** (5.2 * np.clip(t / 1.5, 0, 1)))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + 0.3 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)
    x *= (0.7 + 0.3 * np.sin(2 * np.pi * 38 * t))
    x += 0.5 * nrm(bp(r.standard_normal(n), 1500, 9000, 2)) * np.clip(t / 0.2, 0, 1)
    x *= np.clip(t / 0.03, 0, 1) * (t < 1.55) * np.clip((1.55 - t) / 0.02, 0, 1)
    poser(x, nrm(clac(r, 1.2)), 1.58, 0.45)
    return _sortie_mono(x, "air", 0.08, 0.002, 0.25)


def s_pince_clamp(graine, e):
    """Une pince de maintien se referme sur la jupe : cliquets (0,0-0,15 s), clank métallique de serrage à 0,17 s (0,8 s)."""
    r = rng(graine)
    x = np.zeros(int(0.8 * SR))
    for k in range(4):
        poser(x, nrm(modes_amortis(r, tt(0.02), [(2600 + 300 * k, 1.0, 0.003)], flou=0.9)), 0.03 * k, 0.3)
    poser(x, nrm(modes_amortis(r, tt(0.6), [(260 * e, 1.0, 0.14), (700 * e, 0.8, 0.09), (1700 * e, 0.5, 0.05)], glisse=0.01, flou=0.4)), 0.17, 0.9)
    poser(x, nrm(choc(r, 1.5, 0.9, 0.3)), 0.17, 0.5)
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.3)


def s_pinces_rafale(d=2.0):
    """Les quatre pinces serrent à la suite (0,17 / 0,5 / 0,8 / 1,1 s)."""
    r = rng(18240)
    x = np.zeros(int(d * SR))
    for k, tk in enumerate((0.0, 0.33, 0.63, 0.93)):
        poser(x, s_pince_clamp(int(r.integers(1, 10 ** 6)), 0.9 + 0.06 * k)[:, 0], tk, 0.8)
    return _sortie_mono(x, "salle", 0.05, 0.0003, 0.3)


def s_etincelles(d=3.0):
    """Les cierges magiques : crépitement d'étincelles dense, sifflement de gerbe qui s'étoffe (0,0-3,0 s)."""
    r = rng(18250)
    n = int(d * SR)
    t = tt(d)
    cr = craquer(r, d, 140, 2500, 12000, g=0.9)[:n]
    x = cr * (0.35 + 0.65 * np.clip(t / 0.6, 0, 1))
    x += 0.35 * nrm(bp(r.standard_normal(n), 3500, 11000, 2)) * np.clip(t / 0.4, 0, 1) * (0.5 + 0.5 * lent(d, 12, 18251))
    x *= np.clip((d - 0.05 - t) / 0.4, 0, 1)
    return _sortie_mono(x, "air", 0.08, 0.005, 0.3)


def s_fwoosh(graine, f):
    """Une petite flamme d'hydrogène s'allume : « fwoosh » doux et chaud, petit souffle qui retombe (1,0 s). Allumage à 0,0 s."""
    r = rng(graine)
    n = int(1.0 * SR)
    t = tt(1.0)
    x = nrm(bp(r.standard_normal(n), f, f * 6, 2)) * env_exp(t, 0.05, 0.22)
    x += 0.5 * _sub(70.0, 1.0, 0.12, 0.3)
    x += 0.2 * bruit(r, n, 3000, 9000) * env_exp(t, 0.01, 0.07)
    return _sortie_mono(x, "air", 0.08, 0.002, 0.3)


def s_hangar_porte(d=6.0):
    """La porte du hangar monte : moteurs graves, chaînes qui cliquettent (0,0-5,4 s), panneaux qui grincent, « clonk » d'arrêt à 5,5 s."""
    r = rng(18270)
    n = int(d * SR)
    t = tt(d)
    on = np.clip(t / 0.5, 0, 1) * (t < 5.5) * np.clip((5.5 - t) / 0.15, 0, 1)
    x = (np.sin(2 * np.pi * np.cumsum(52 + 8 * lent(d, 1, 18271)) / SR) * 0.5 + 0.3 * np.sin(2 * np.pi * 104 * t)) * on
    x += 0.4 * nrm(lp(r.standard_normal(n), 200)) * on
    x += 0.35 * nrm(bp(r.standard_normal(n), 1500, 4500, 2)) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t) ** 4) * on
    for k in range(5):
        u = tt(0.5)
        poser(x, np.sin(2 * np.pi * np.cumsum(500 + 200 * u * 2) / SR) * np.sin(np.pi * u / 0.5) * 0.4, 0.8 + 1.0 * k + float(r.uniform(0, 0.3)), 0.25)
    poser(x, nrm(modes_amortis(r, tt(0.8), [(110, 1.0, 0.2), (280, 0.8, 0.12), (700, 0.5, 0.07)], flou=0.4)), 5.5, 0.9)
    return _sortie_mono(x, "salle", 0.2, 0.003, 0.5)


def s_chenilles(d=6.0, xf=0.5):
    """Les chenilles du crawler : cliquetis grave, lourd et lent (un maillon toutes les 0,45 s), moteur diesel sourd. Boucle de 6 s."""
    def b(r, D, c):
        n = int(round(D * SR))
        t = tt(D)
        x = np.zeros(n)
        k = 0
        tk = 0.0
        while tk < D - 0.3:
            e = 1.0 + 0.1 * (k % 2)
            poser(x, nrm(modes_amortis(r, tt(0.35), [(95 * e, 1.0, 0.09), (230 * e, 0.8, 0.06), (520 * e, 0.5, 0.04)], flou=0.5)), tk, 0.7)
            poser(x, nrm(bruit(r, int(0.06 * SR), 1200, 4500)) * env_exp(tt(0.06), 0.002, 0.02), tk, 0.3)
            tk += 0.45 + float(r.uniform(-0.015, 0.015))
            k += 1
        x += 0.5 * np.sin(2 * np.pi * np.cumsum(40 + 2 * lent(D, 2, 18281 + c)) / SR) + 0.3 * nrm(lp(r.standard_normal(n), 160))
        x += 0.12 * nrm(bp(r.standard_normal(n), 300, 900, 2))
        return x
    return _lit(d, xf, 18280, b)


def s_pas(graine, f0):
    """Un pas d'homme sur la route : appui sourd, craquement de cailloux (0,4 s). Impact à 0,0 s."""
    r = rng(graine)
    x = np.zeros(int(0.4 * SR))
    poser(x, _sub(f0, 0.3, 0.05, 0.3), 0.0, 0.7)
    poser(x, bruit(r, int(0.15 * SR), 900, 5000) * env_exp(tt(0.15), 0.003, 0.04), 0.0, 0.5)
    poser(x, nrm(choc(r, 0.3, 0.8, 0.1)), 0.02, 0.3)
    return _sortie_mono(x, "air", 0.06, 0.0003, 0.1)


def s_pas_pieton(d=4.0, xf=0.4):
    """Le piéton marche (technicien qui double le crawler) : ~1,8 pas par seconde, alterné. Boucle de 4 s."""
    def b(r, D, c):
        x = np.zeros(int(round(D * SR)))
        tk, k = 0.05, 0
        while tk < D - 0.3:
            poser(x, s_pas(int(r.integers(1, 10 ** 6)), 78 if k % 2 else 92)[:, 0], tk, 0.8 if k % 2 else 1.0)
            tk += 0.55 + float(r.uniform(-0.02, 0.02))
            k += 1
        return x
    return _lit(d, xf, 18290, b)


def s_goudron(d=2.8):
    """Le goudron se fend sous la chenille : craquements qui montent (0,0-1,4 s), fente et écrasement à 1,5 s, miettes (2,8 s)."""
    r = rng(18300)
    n = int(d * SR)
    x = np.zeros(n)
    cr = craquer(r, 1.4, 60, 150, 1800, g=0.9)
    poser(x, cr * np.linspace(0.3, 1.0, len(cr)), 0.0, 0.6)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(380, 1.0, 0.03), (1100, 0.6, 0.02)], flou=0.8)), 1.5, 0.8)
    poser(x, _sub(42.0, 1.2, 0.2), 1.5, 0.9)
    poser(x, nrm(choc(r, 3.0, 1.0, 0.9)), 1.5, 0.9)
    for _ in range(22):
        poser(x, nrm(choc(r, float(r.uniform(0.2, 0.7)), 0.7, 0.15)), 1.6 + float(r.uniform(0, 1.1)) ** 1.3, float(r.uniform(0.1, 0.3)))
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.4)


def s_galets_crunch(graine, e):
    """Des galets de rivière s'entassent : crissement de gravier, quelques chocs ronds (1,0 s). Début à 0,0 s."""
    r = rng(graine)
    n = int(1.0 * SR)
    t = tt(1.0)
    x = nrm(bp(r.standard_normal(n), 1200 * e, 6500, 2)) * env_exp(t, 0.004, 0.25) * (0.5 + 0.5 * lent(1.0, 40, graine + 1))
    for _ in range(14):
        poser(x, nrm(choc(r, float(r.uniform(0.2, 0.5)), 0.4, 0.1)), float(r.uniform(0, 0.55)), float(r.uniform(0.2, 0.5)))
    poser(x, _sub(70.0 * e, 0.5, 0.08, 0.2), 0.0, 0.5)
    return _sortie_mono(x, "air", 0.08, 0.0003, 0.25)


def s_galets_versement(d=3.4):
    """Les lits de galets se versent : cinq cascades de cailloux ronds (0,0 / 0,6 / 1,2 / 1,8 / 2,4 s), tassement final (3,4 s)."""
    r = rng(18320)
    x = np.zeros(int(d * SR))
    for k in range(5):
        poser(x, s_galets_crunch(int(r.integers(1, 10 ** 6)), 0.9 + 0.05 * k)[:, 0], 0.6 * k, 0.7)
    poser(x, _sub(50.0, 1.0, 0.25), 2.9, 0.5)
    return _sortie_mono(x, "salle", 0.1, 0.0003, 0.5)


def s_whoosh_globe(d=3.0):
    """Le dézoom vers le globe : grand whoosh qui monte (0,0-1,3 s) puis redescend, souffle d'espace, sommet à 1,3 s (3,0 s)."""
    r = rng(18330)
    n = int(d * SR)
    t = tt(d)
    env = np.exp(-0.5 * ((t - 1.3) / 0.7) ** 2)
    out = []
    for c in range(2):
        rr = rng(18331 + c)
        fc = 250 * (2 ** (4.4 * env))
        x = bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / (250 * 2 ** (4.4 * np.exp(-0.5 * ((tm - 1.3) / 0.7) ** 2)))) / 1.1) ** 2), 18332 + c)[:n]
        x = nrm(x) * env
        x += 0.35 * np.sin(2 * np.pi * np.cumsum(120 + 500 * env) / SR) * env
        out.append(x + 0.25 * nrm(lp(rr.standard_normal(n), 200)) * env)
    y = st(*out)
    return fondu(y, 0.01, 0.2)


def s_decollage(d=8.0):
    """Décollage final : grondement qui monte (0,0-6,0 s), crépitement, rugissement puissant qui s'éloigne (6,0-8,0 s)."""
    r = rng(18340)
    n = int(d * SR)
    t = tt(d)
    mont = np.clip(t / 5.5, 0, 1) ** 1.6
    pointe = 0.25 + 0.75 * mont
    roar = nrm(bruit_forme(d, lambda tm, f: np.exp(-0.5 * (np.log2(f / (150 + 550 * np.clip(tm / 6, 0, 1))) / 1.6) ** 2), 18341))[:n] * (0.5 + 0.5 * lent(d, 8, 18342))
    x = roar * pointe + 0.9 * np.sin(2 * np.pi * np.cumsum(32 + 14 * mont) / SR) * pointe
    x += 0.5 * nrm(lp(r.standard_normal(n), 100)) * pointe
    x += 0.3 * bruit(r, n, 2500, 10000) * mont * (0.5 + 0.5 * lent(d, 15, 18343))
    poser(x, craquer(r, d, 70, 400, 4000, g=0.7)[:n], 0.0, 0.3)
    x *= np.clip(t / 0.05, 0, 1) * np.clip((d - 0.03 - t) / 0.9, 0, 1) ** 0.7
    return _sortie_mono(x, "salle", 0.12, 0.002, 0.5)


# ----------------------------------------------------------------------------------------------------- catalogue
def _ex(**kw):
    return {"repere_s": kw}


def reprise(M, nom, plans):
    if nom == "tonnerre":
        return (G.s_tonnerre, "Coup de tonnerre : claquement sec à 0,0 s, craquement déchirant, grondement qui roule et s'éloigne (5,0 s).", plans, "bruitage", _ex(coup=0.0))
    if nom == "vapeur_siffle":
        fn, desc, _p, categorie, extra = MS.cat_reprise(M, nom)
    else:
        fn, desc, _p, categorie, extra = G.cat_reprise(M, nom)
    return (fn, desc, plans, categorie, extra)


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {}
    for nom in ("clac_a", "clac_b", "clac_c"):
        fn, desc, _p, c, ex = G.cat_reprise(M, nom)
        cat[nom] = (fn, desc, "LEITMOTIV : chaque « Alors tu… » pose sa pièce avec un clac (S01 fusée posée, S03 déflecteur, S05 déluge, S06 bras branchés, S07 paratonnerres, S08 pinces, S09 cierges, S11 galets, S12 « tir ») ; alterner a / b / c", c, ex)
    imp = _ex(impact=0.0)
    cat.update({
        "fusee_pose": (s_fusee_pose, "La fusée se pose sur la dalle : clac lourd béton-acier, boum grave, résonance de la jupe, petit rebond (1,5 s). Impact à 0,0 s.", "S01 la fusée touche la dalle (caler 0,0 s sur le contact)", "bruitage", imp),
        "mise_a_feu": (s_mise_a_feu, "Mise à feu : whump d'allumage à 0,0 s, claquements, grondement qui enfle (0,2-2,0 s), plein régime jusqu'à 4,5 s.", "S02 les moteurs s'allument (caler 0,0 s sur le premier éclair de flamme ; plein régime vers 1,8 s)", "bruitage", _ex(allumage=0.0, plein=1.8)),
        "grondement_moteurs": (s_grondement_moteurs, "Grondement des moteurs à plein régime : rugissement large, sub qui tremble, crépitement. Boucle de 8 s.", "S02 après `mise_a_feu`, S03 (essai), S12 en fond du décollage ; entrer et sortir en fondu", "ambiance", B_),
        "beton_explose": (s_beton_explose, "Le béton explose : boum sourd, éclatement à 0,0 s, gravats, pluie d'éclats qui retombent (0,2-3,0 s) (3,4 s).", "S02 la dalle explose (caler 0,0 s sur l'éclatement)", "bruitage", imp),
        "eclat_ricoche_a": (lambda: s_eclat_ricoche(18051, 2300), "Un éclat qui ricoche sur le métal de la fusée : tching aigu, deux rebonds (0,9 s). Impact à 0,0 s. Prise a.", "S02 un morceau frappe la fusée (alterner a / b)", "bruitage", imp),
        "eclat_ricoche_b": (lambda: s_eclat_ricoche(18052, 3100), "Un éclat qui ricoche, prise b (plus aiguë).", "S02 (alterner)", "bruitage", imp),
        "eclats_mitraille": (s_eclats_mitraille, "Les morceaux mitraillent la fusée : rafale de chocs et de ricochets de plus en plus serrés (0,0-1,9 s) (2,4 s).", "S02 pluie de débris sur la fusée (caler 0,0 s sur le premier choc)", "bruitage", _ex(debut=0.0, dernier=1.9)),
        "pelleteuse_creuse": (s_pelleteuse, "Pelleteuse qui creuse : diesel, quatre coups de godet à 0,5 / 1,7 / 2,9 / 4,0 s, terre qui retombe (5,0 s).", "S03 la tranchée se creuse (caler 0,5 s sur le premier coup de godet)", "bruitage", _ex(debut=0.0, godets=[0.5, 1.7, 2.9, 4.0])),
        "rampe_clang": (s_rampe_clang, "Le déflecteur d'acier se pose : clang grave et long, thud au fond de la tranchée (2,0 s). Impact à 0,0 s.", "S03 la rampe se pose (clac du leitmotiv en plus si voulu)", "bruitage", imp),
        "flamme_souffle": (s_flamme_souffle, "La flamme déviée file dans la tranchée : souffle chaud large, grondement, sifflement de gaz. Boucle de 6 s.", "S03 l'essai de flamme déviée vers −X (fondu d'entrée / sortie)", "ambiance", B_),
        "bruit_enorme": (s_bruit_enorme, "Le bruit énorme et sourd : pulsations graves de plus en plus fortes (0,0-3,0 s), pression qui écrase, coup final à 3,3 s (4,0 s).", "S04 les anneaux de bruit montent (caler 3,3 s sur le coup final / le tremblement maximal)", "bruitage", _ex(debut=0.0, coup=3.3)),
        "boulon_ping_a": (lambda: s_boulon_ping(18101, 3200), "Un boulon saute de la jupe : ping métallique aigu, petit cliquetis (0,9 s). Impact à 0,0 s. Prise a.", "S04 les boulons sautent (alterner a / b / c)", "bruitage", imp),
        "boulon_ping_b": (lambda: s_boulon_ping(18102, 2600), "Un boulon qui saute, prise b (plus grave).", "S04 (alterner)", "bruitage", imp),
        "boulon_ping_c": (lambda: s_boulon_ping(18103, 3900), "Un boulon qui saute, prise c (plus aiguë).", "S04 (alterner)", "bruitage", imp),
        "deluge_torrent": (s_deluge, "Le déluge : torrent d'eau qui tombe, rideau puissant, éclaboussures. Boucle de 8 s.", "S05 le déluge couvre le pas de tir (fondu d'entrée sur le début des jets)", "ambiance", B_),
        "vapeur_siffle": reprise(M, "vapeur_siffle", "S05 le nuage de vapeur gonfle (entrer après le déluge) ; monter avec la quantité"),
        "reservoirs_gargouillent": (s_reservoirs, "Les réservoirs se remplissent : gargouillis graves, ébullition, vibration de cuve. Boucle de 6 s.", "S06 la jauge remonte, réservoirs en coupe (fondu d'entrée)", "ambiance", B_),
        "tour_clang_a": (lambda: s_tour_clang(18141, 0.8), "Un niveau de la tour qui se pose : clang d'acier (1,1 s). Impact à 0,0 s. Prise a.", "S06 un niveau isolé de la tour (alterner a / b)", "bruitage", imp),
        "tour_clang_b": (lambda: s_tour_clang(18142, 1.0), "Un niveau de la tour, prise b (plus claire).", "S06 (alterner)", "bruitage", imp),
        "tour_monte": (s_tour_monte, "La tour ombilicale monte : quatorze clangs de plus en plus aigus et serrés (0,0-4,6 s), grue en fond (5,5 s).", "S06 la tour monte étage par étage (caler 0,0 s sur le premier niveau)", "bruitage", _ex(debut=0.0, dernier=4.6)),
        "bras_hydraulique_a": (lambda: s_bras_hydraulique(18151, 260), "Un bras pivote et se branche : plainte hydraulique (0,0-1,0 s), clonk de verrouillage à 1,1 s (1,7 s). Prise a.", "S06 un bras se branche (alterner a / b / c ; caler 1,1 s sur le contact)", "bruitage", _ex(debut=0.0, verrou=1.1)),
        "bras_hydraulique_b": (lambda: s_bras_hydraulique(18152, 300), "Un bras qui se branche, prise b (plus aiguë).", "S06 (alterner)", "bruitage", _ex(debut=0.0, verrou=1.1)),
        "bras_hydraulique_c": (lambda: s_bras_hydraulique(18153, 230), "Un bras qui se branche, prise c (plus grave).", "S06 (alterner) ; S12 les bras qui se replient", "bruitage", _ex(debut=0.0, verrou=1.1)),
        "orage_ambiance": (s_orage, "Orage : vent bas, grondements lointains qui roulent, rafales sourdes. Boucle de 10 s.", "S07 tout le plan (entrée en fondu au début de l'orage)", "ambiance", B_),
        "eclair": (s_eclair, "L'éclair : claquement électrique sec à 0,0 s, crépitement qui s'étire, bourdonnement (1,6 s). Flash à 0,0 s.", "S07 l'éclair touche (caler 0,0 s sur le flash ; `tonnerre` suit avec 0,4 s de retard)", "bruitage", _ex(flash=0.0)),
        "tonnerre": reprise(M, "tonnerre", "S07 le tonnerre qui suit l'éclair (caler 0,0 s sur le flash + ~0,4 s)"),
        "paratonnerres_sortent": (s_paratonnerres, "Les trois paratonnerres sortent en télescope : raclement d'acier (0,0-2,5 s), verrou clonk à 0,9 / 1,7 / 2,5 s (3,4 s).", "S07 les mâts sortent du sol (caler 0,0 s sur le premier mât)", "bruitage", _ex(debut=0.0, verrous=[0.9, 1.7, 2.5])),
        "moteur_toussote_a": (lambda: s_moteur_toussote(18201, 3, 1.4), "Un moteur qui toussote : trois pétarades irrégulières (1,4 s). Prise a.", "S08 le moteur 2 crachote (alterner a / b)", "bruitage", _ex(debut=0.05)),
        "moteur_toussote_b": (lambda: s_moteur_toussote(18202, 4, 1.4), "Un moteur qui toussote : quatre pétarades, prise b.", "S08 (alterner)", "bruitage", _ex(debut=0.05)),
        "moteur_toussote_serie": (s_moteur_toussote_serie, "Le moteur 2 crachote par à-coups : sept salves irrégulières (0,0-3,0 s) (3,4 s).", "S08 le moteur toussote avant la bascule (caler 0,0 s sur la première flamme)", "bruitage", _ex(debut=0.0)),
        "fusee_bascule": (s_fusee_bascule, "La fusée bascule : gémissement d'acier (0,0-2,2 s), craquements, énorme choc au sol à 2,4 s, éboulis (3,8 s).", "S08 la fusée penche et tombe (caler 0,0 s sur le début de la bascule, 2,4 s sur le contact)", "bruitage", _ex(debut=0.0, impact=2.4)),
        "rembobinage": (s_rembobinage, "Rembobinage : zip de bande à l'envers qui monte (0,0-1,5 s), coupe sèche à 1,55 s (1,8 s).", "S08 l'image se rembobine après la bascule (caler 0,0 s sur le début du rembobinage)", "bruitage", _ex(debut=0.0, fin=1.55)),
        "pince_clamp_a": (lambda: s_pince_clamp(18231, 1.0), "Une pince se referme sur la jupe : cliquets (0,0-0,15 s), clank de serrage à 0,17 s (0,8 s). Prise a.", "S08 une pince serre (alterner a / b ; caler 0,17 s sur le contact)", "bruitage", _ex(clamp=0.17)),
        "pince_clamp_b": (lambda: s_pince_clamp(18232, 0.88), "Une pince qui serre, prise b (plus grave).", "S08 (alterner)", "bruitage", _ex(clamp=0.17)),
        "pinces_rafale": (lambda: s_pinces_rafale(), "Les quatre pinces serrent à la suite (0,17 / 0,5 / 0,8 / 1,1 s) (2,0 s).", "S08 les quatre pinces se ferment (caler 0,17 s sur la première)", "bruitage", _ex(clamps=[0.17, 0.5, 0.8, 1.1])),
        "etincelles_crepitent": (s_etincelles, "Les cierges magiques : crépitement d'étincelles dense, sifflement de gerbe qui s'étoffe (3,0 s).", "S09 les gerbes des cierges (caler 0,0 s sur l'allumage)", "bruitage", _ex(debut=0.0)),
        "fwoosh_a": (lambda: s_fwoosh(18261, 280), "Une petite flamme d'hydrogène s'allume : fwoosh chaud et doux (1,0 s). Allumage à 0,0 s. Prise a.", "S09 l'hydrogène brûle en petites flammes (alterner a / b)", "bruitage", _ex(allumage=0.0)),
        "fwoosh_b": (lambda: s_fwoosh(18262, 380), "Une petite flamme d'hydrogène, prise b (plus claire).", "S09 (alterner)", "bruitage", _ex(allumage=0.0)),
        "hangar_porte": (s_hangar_porte, "La porte du hangar monte : moteurs graves, chaînes qui cliquettent (0,0-5,4 s), clonk d'arrêt à 5,5 s (6,0 s).", "S10 la porte du hangar s'ouvre (caler 0,0 s sur le début du mouvement)", "bruitage", _ex(debut=0.0, arret=5.5)),
        "chenilles_cliquetis": (s_chenilles, "Les chenilles du crawler : cliquetis grave, lourd et lent, diesel sourd. Boucle de 6 s.", "S10 le crawler roule (entrée en fondu à la sortie du hangar) ; S12 dernier retour", "ambiance", B_),
        "pas_pieton": (s_pas_pieton, "Le piéton marche : ~1,8 pas par seconde, alterné. Boucle de 4 s.", "S10 le technicien double le crawler (niveau bas, sous les chenilles)", "ambiance", B_),
        "pas_a": (lambda: s_pas(18291, 92), "Un pas isolé sur la route (0,4 s). Prise a.", "S10/S11 un pas isolé (alterner a / b)", "bruitage", imp),
        "pas_b": (lambda: s_pas(18292, 78), "Un pas isolé, prise b (plus grave).", "S10/S11 (alterner)", "bruitage", imp),
        "goudron_craque": (s_goudron, "Le goudron se fend : craquements qui montent (0,0-1,4 s), fente et écrasement à 1,5 s, miettes (2,8 s).", "S11 le goudron se fend sous la chenille (caler 1,5 s sur la fente)", "bruitage", _ex(debut=0.0, fente=1.5)),
        "galets_crunch_a": (lambda: s_galets_crunch(18311, 1.0), "Des galets de rivière s'entassent : crissement de gravier, chocs ronds (1,0 s). Prise a.", "S11 une couche de galets se pose (alterner a / b)", "bruitage", _ex(debut=0.0)),
        "galets_crunch_b": (lambda: s_galets_crunch(18312, 0.85), "Des galets qui s'entassent, prise b (plus grave).", "S11 (alterner)", "bruitage", _ex(debut=0.0)),
        "galets_versement": (s_galets_versement, "Les lits de galets se versent : cinq cascades de cailloux (0,0 / 0,6 / 1,2 / 1,8 / 2,4 s), tassement final (3,4 s).", "S11 les couches de galets se posent par lits (caler 0,0 s sur la première)", "bruitage", _ex(lits=[0.0, 0.6, 1.2, 1.8, 2.4])),
        "whoosh_globe": (s_whoosh_globe, "Le dézoom vers le globe : grand whoosh qui monte puis redescend, sommet à 1,3 s (3,0 s).", "S12 le dézoom jusqu'au globe (caler 1,3 s sur l'arrivée du globe)", "bruitage", _ex(debut=0.0, sommet=1.3)),
        "decollage_final": (s_decollage, "Décollage final : grondement qui monte (0,0-6,0 s), crépitement, rugissement qui s'éloigne (8,0 s).", "S12 le décollage au coucher du soleil (caler 0,0 s sur l'allumage ; plein vers 5,0 s ; fondu avant la fin de marque)", "bruitage", _ex(debut=0.0, plein=5.0)),
        "mondo_apparait": reprise(M, "mondo_apparait", "S01, S05, S09, S12 : Mondo surgit (pop à 0,26 s)"),
        "mondo_sourit": reprise(M, "mondo_sourit", "S12 Mondo content, il salue"),
        "felicitations_ding": reprise(M, "felicitations_ding", "S12 « Félicitations »"),
        "pop_etiquette_a": reprise(M, "pop_etiquette_a", "Étiquettes : S03 « DÉFLECTEUR », S06 « TOUR OMBILICALE », S08 « BRAS DE MAINTIEN » (alterner a / b / c)"),
        "pop_etiquette_b": reprise(M, "pop_etiquette_b", "idem (alterner)"),
        "pop_etiquette_c": reprise(M, "pop_etiquette_c", "idem : S01 hook « PAS DE TIR », S05 « 1 000 000 L », S10 « 1,6 KM/H », S12 « +460 M/S »"),
        "whoosh_coupe_a": reprise(M, "whoosh_coupe_a", "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12 (arrivée à 0,34 s)"),
        "whoosh_coupe_b": reprise(M, "whoosh_coupe_b", "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11 (arrivée à 0,42 s)"),
    })
    return cat


FADE_FIN = {}
GROUPES = [("whoosh_coupe_a", "whoosh_coupe_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c"), ("clac_a", "clac_b", "clac_c"),
           ("eclat_ricoche_a", "eclat_ricoche_b"), ("boulon_ping_a", "boulon_ping_b", "boulon_ping_c"), ("tour_clang_a", "tour_clang_b"),
           ("bras_hydraulique_a", "bras_hydraulique_b", "bras_hydraulique_c"), ("moteur_toussote_a", "moteur_toussote_b"),
           ("pince_clamp_a", "pince_clamp_b"), ("fwoosh_a", "fwoosh_b"), ("pas_a", "pas_b"), ("galets_crunch_a", "galets_crunch_b")]

# ----------------------------------------------------------------------------------------------------- musique
ALORS = ("L03", "L05", "L06", "L07", "L08", "L09", "L11")   # sept « Alors » : relances (le mot « Alors » lui-même, même en milieu de phrase)
EV_MODE = ('ev_mode = [(0.0, "sol"), (prem("L02"), "prob"), (mt("L03", "alors"), "sol"), (prem("L04"), "prob"), (mt("L05", "alors"), "sol"), '
           '(prem("L06"), "prob"), (mt("L06", "alors"), "sol"), (prem("L07"), "prob"), (mt("L07", "alors"), "sol"), (prem("L08"), "prob"), '
           '(mt("L08", "alors"), "sol"), (prem("L09"), "prob"), (mt("L09", "alors"), "sol"), (prem("L10"), "prob"), (mt("L10", "avec"), "sol"), '
           '(prem("L11"), "prob"), (mt("L11", "alors"), "sol"), (prem("L12"), "sol"), (t_fel, "fin")]')
BORNES = G.BORNES
CIBLE = G.CIBLE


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
    rep('t_maison = mt("L01", "maison")', 't_maison = mt("L01", "tir")')
    rep(r"ev_mode = \[.*?\(t_fel, \"fin\"\)\]", EV_MODE, regex=True)
    rep(r"bornes = \[.*?\(\"H\", t_fel, T_FIN\)\]", BORNES, regex=True)
    rep(r"CIBLE = \{.*?\}", CIBLE, regex=True)
    rep("rng(14014)", "rng(18018)")
    rep("S01 « maison » : arpège", "S01 « pas de tir » : arpège")
    rep("hook « 4 MURS → UNE MAISON »", "hook « UNE DALLE → UN PAS DE TIR »")
    rep('fort("maison", t_maison', 'fort("pas_de_tir", t_maison')
    rep("S15 « Félicitations »", "S12 « Félicitations »")
    return src


def composer_musique_pasdetir(M: Minutage):
    ns = dict(vars(MS))
    exec(compile(_composer_source(), "<musique_pasdetir>", "exec"), ns)   # noqa: S102 (source de notre propre dépôt)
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
        lignes_loud.append(f"{nom:<24}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   I {str(entree['lufs_i']):>6}   "
                           f"crête vraie {entree['crete_vraie_dbfs']}   gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) or not (DOSSIER_SON / "musique.wav").exists()
    if faire_musique:
        print("3. musique (composition depuis le minutage + rendu des pistes)")
        stems, info = composer_musique_pasdetir(M)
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
                    "Pulsation régulière à ≈ 112 bpm ancrée sur chaque « Alors » (L03, L05, L06, L07, L08, L09, L11 : relances `alors_Lxx` dans temps_forts) et sur « Félicitations » (L12 : accord chaleureux). "
                    "La note finale tient jusqu'à la fin de marque où un fondu de 0,8 s l'éteint. Gain conseillé ≈ -25 LUFS intégré sous la voix. "
                    "Si timing.ts change : python audio/pasdetir_sons.py --seulement musique (SANS --cache).",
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
        "description": "Musique de toute la vidéo, « tuto chill » de chantier (marimba, percussions de bois) à ≈ 112 bpm : relance sur chaque « Alors » (L03, L05, L06, L07, L08, L09, L11), mineure sur les « Mais… », majeure sur les « Alors… », chaleureuse sur « Félicitations » (L12). Composée à partir du minutage (0,0 s = image 0). Voir « _musique ».",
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
    sortie["_info"] = {"genere_par": "audio/pasdetir_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS (prises d'un même son ramenées à la même sonie) ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS ; fondu d'entrée de 5 ms sur chaque son non bouclé",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30).",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C1: Cue[] = [{ id: 'c1_pose', image: motDe('L01', 'tir') - im(sons.fusee_pose.repere_s.impact), son: 'fusee_pose' }];",
                       "regeneration": "python audio/pasdetir_sons.py --seulement musique   (après un changement de timing.ts, SANS --cache)"}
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
