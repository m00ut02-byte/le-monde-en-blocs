"""Bibliothèque sonore + musique de la vidéo 9 « le poisson-globe qui dessine des cercles » (série ANIMAUX, 64,6 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Les sons d'habillage (whoosh de coupe, tampon, « ? », entrée de Mondo, tics de compteur, ding, pops d'étiquette, gratte-tête)
sont IMPORTÉS de audio/chicago_sons.py (et, par lui, pont/parachute/wombat/pyramide) : rien n'y est modifié.
La musique (marimba / kalimba et nappe aquatique) est composée DEPUIS le minutage (timing.ts).

Relancer (depuis la racine du projet) :
    python audio/poissonglobe_sons.py                       # tout (bruitages + musique + contrôles)
    python audio/poissonglobe_sons.py --seulement musique   # ne refait QUE la musique (après un changement de timing.ts / CUES)
    python audio/poissonglobe_sons.py --seulement bulles_detendeur_a,flash_photo --sans-musique
    python audio/poissonglobe_sons.py --cache               # minutage du dernier passage (pas d'esbuild)

Sorties : public/blocs/poissonglobe/son/*.wav (48 kHz, 16 bits, stéréo), src/blocs/poissonglobe/sons.json,
contrôles dans out/blocs/poissonglobe/son_controle/.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve, resample_poly

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
sys.path.insert(0, str(ICI))
import chicago_sons as C  # noqa: E402
import pyramide_sons as P  # noqa: E402
import wombat_sons as W  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, bp, boucler, cloche, ebur128, ecrire_wav, env_exp, fondu, grain, hp, i_basse,
    i_nappe, irs, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_woodblock, poser, poser_st,
    reso, reverb, tt, bruit_forme, clic_bois, goutte, i_marimba, i_glock,
)

PG = PROJET / "src" / "blocs" / "poissonglobe"
DOSSIER_SON = PROJET / "public" / "blocs" / "poissonglobe" / "son"
REL_SON = "blocs/poissonglobe/son"
CONTROLE = PROJET / "out" / "blocs" / "poissonglobe" / "son_controle"
TMP = PROJET / "out" / "blocs" / "poissonglobe" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts + CUES_C1..C5 -> JSON)
# =====================================================================================================
def _ts_extraction(avec_chapitres: bool) -> str:
    src = (PROJET / "src").as_posix()
    haut = f"import {{ CHAPITRES, DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/poissonglobe/timing';\n"
    if avec_chapitres:
        for i in range(1, 6):
            haut += f"import {{ CUES_C{i} }} from '{src}/blocs/poissonglobe/chapitres/C{i}';\n"
        cues = "const cues = [\n" + "".join(f"  ...CUES_C{i}.map((c) => ({{ ...c, chap: 'C{i}' }})),\n" for i in range(1, 6)) + "];\n"
    else:
        cues = "const cues: any[] = [];\n"
    corps = """
const sortie = {
  fps: FPS,
  duration: DURATION,
  gap_min: GAP_MIN,
  voix: VOIX.map((l) => ({
    id: l.id, from: l.from, to: l.to, fichier: l.fichier, duree_s: l.duree_s, texte: l.texte, affiche: l.affiche,
    mots: l.mots.map((m) => ({ mot: m.mot, image: l.from + Math.round(m.debut_s * FPS), fin: l.from + Math.round(m.fin_s * FPS) })),
  })),
  shots: Object.values(SHOTS).map((s) => ({ id: s.id, from: s.from, to: s.to, nom: s.nom })),
  chapitres: Object.values(CHAPITRES).map((c) => ({ id: c.id, from: c.from, to: c.to })),
  cues,
  fin: { from: FIN_MARQUE.from, to: FIN_MARQUE.to },
};
process.stdout.write('\\n@@JSON_DEBUT@@' + JSON.stringify(sortie) + '@@JSON_FIN@@\\n');
"""
    return haut + cues + corps


def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    C.TMP = TMP   # C._bundle n'utilise pas TMP, mais par prudence
    try:
        try:
            (TMP / "cues_sons.ts").write_text(_ts_extraction(True), encoding="utf-8")
            data = C._bundle(TMP / "cues_sons.ts", TMP / "cues_sons.cjs")
        except Exception as e:
            print(f"!! chapitres illisibles ({str(e)[:200]}) -> minutage seul, sans CUES")
            (TMP / "cues_seul.ts").write_text(_ts_extraction(False), encoding="utf-8")
            data = C._bundle(TMP / "cues_seul.ts", TMP / "cues_seul.cjs")
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


# =====================================================================================================
# 2. Outils
# =====================================================================================================
def finir(x, a=0.002, r=0.05, ir=None, humide=0.1):
    return C.finir(x, a, r, ir, humide)


def glisse(f):
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def eau(x, fc=5200):
    """Sourdine sous-marine : on rogne les aigus."""
    return lp(x, fc)


def stereo_bruit(d, f, graine, **kw):
    """Deux bruits indépendants (L, R) sculptés par la même fonction de gain : un souffle large."""
    return np.stack([bruit_forme(d, f, graine), bruit_forme(d, f, graine + 1)], 1)


def gauss(f, fc, larg=0.8):
    return np.exp(-0.5 * (np.log2(f / fc) / larg) ** 2)


def bulle(r, f0, d=0.12, monte=1.6, tau=0.025):
    return goutte(r, f0, tau, monte, d)


# =====================================================================================================
# 3. Les bruitages
# =====================================================================================================
def s_ambiance_mer(d=12.0):
    """Sous la mer, en boucle : grondement doux (liquide qui bouge), petits craquements de crevettes, bulles lointaines."""
    xf = 0.8
    D = d + xf
    n = int(D * SR)
    r = np.random.default_rng(9101)
    L, R = np.zeros(n), np.zeros(n)
    t = tt(D)
    for ch, gr in ((L, 9102), (R, 9103)):
        g = np.random.default_rng(gr)
        base = lp(g.standard_normal(n), 140, 3) * 0.9 + lp(g.standard_normal(n), 520, 2) * 0.25
        lent_ = 0.75 + 0.25 * np.sin(2 * np.pi * (0.13 * t + g.random()))
        ch += base * lent_
    for k in range(int(D * 5)):          # craquements
        tc = r.uniform(0, D)
        c = nrm(hp(r.standard_normal(int(0.004 * SR)), 2500)) * np.hanning(int(0.004 * SR))
        poser_st(L, R, c, tc, r.uniform(0.02, 0.07), r.uniform(-0.9, 0.9))
    for k in range(int(D * 2.2)):        # bulles lointaines
        b = bulle(r, r.uniform(500, 1500), 0.14, 1.5, 0.03)
        poser_st(L, R, lp(b, 2800), r.uniform(0, D), r.uniform(0.03, 0.09), r.uniform(-0.8, 0.8))
    x = np.stack([L, R], 1) / (np.abs(np.stack([L, R], 1)).max() + 1e-9)
    return boucler(x, xf)


def s_bulles_detendeur(graine, d=3.2):
    """Expiration d'un plongeur : « pshhh » étouffé qui s'ouvre et se referme, grappe de bulles (200-1400 Hz) qui montent, cliquetis du détendeur."""
    r = np.random.default_rng(graine)
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    t = tt(d)
    env = np.clip(t / 0.12, 0, 1) * np.exp(-np.clip(t - 0.9, 0, None) / 0.55)
    souffle = lp(hp(r.standard_normal(n), 400), 3500) * env
    for ch in (L, R):
        ch += 0.5 * np.roll(souffle, int(r.integers(0, 90)))
    nb = int(70 * (1.0 + 0.2 * r.random()))
    for i in range(nb):
        tb = abs(r.normal(0.7, 0.55)) + 0.02
        f0 = r.uniform(250, 1000) * (1 + 0.6 * min(tb, 1.5))
        b = lp(bulle(r, f0, 0.16, 1.7, r.uniform(0.012, 0.03)), 4200)
        poser_st(L, R, b, tb, r.uniform(0.08, 0.28), r.uniform(-0.7, 0.7))
    c = nrm(modes_amortis(r, tt(0.05), [(1900, 1.0, 0.01), (3100, 0.6, 0.006)], flou=0.5))
    poser_st(L, R, c, 0.0, 0.16, 0.2)
    poser_st(L, R, c, 0.045, 0.08, 0.2)
    return fondu(np.stack([L, R], 1), 0.002, 0.3)


def s_palme(graine, d=0.75):
    """Un coup de palme : poussée d'eau douce (150-900 Hz) qui s'élance et s'écoule, petit remous au retour."""
    def g(tm, f):
        p = (tm / 0.28) * np.exp(1 - tm / 0.28)
        p2 = ((tm - 0.3) / 0.2).clip(0) * np.exp(1 - ((tm - 0.3) / 0.2).clip(0)) * (tm > 0.3) * 0.35
        return (p + p2) * gauss(f, 380 + 300 * np.exp(-tm / 0.2), 1.0)
    x = stereo_bruit(d, g, graine)
    return fondu(x / np.abs(x).max(), 0.01, 0.2)


def s_lampe_clic(d=0.5):
    """Lampe étanche qu'on allume : clic de bouton en deux temps (enfoncé / relâché), rondelle de caoutchouc, petit « bzzt » de lampe."""
    r = np.random.default_rng(9201)
    x = np.zeros(int(d * SR))
    poser(x, nrm(clic_bois(r, 1700, 3600, 0.008, 0.05)), 0.0, 1.0)
    poser(x, nrm(clic_bois(r, 1250, 2800, 0.012, 0.07)), 0.085, 0.8)
    t = tt(0.3)
    poser(x, nrm(glisse(180 + 520 * np.clip(t / 0.12, 0, 1)) * env_exp(t, 0.02, 0.1)), 0.1, 0.12)
    poser(x, lp(r.standard_normal(int(0.04 * SR)), 900) * np.hanning(int(0.04 * SR)), 0.0, 0.12)
    return finir(eau(nrm(x), 6500), 0.0003, 0.12, irs()["studio"], 0.1)


def s_revelation(d=3.0):
    """« Révélation » douce : nappe brillante qui s'ouvre (fa majeur 7), traînée de scintillements qui montent, le tout enveloppé d'eau."""
    r = np.random.default_rng(9301)
    I = irs()
    t = tt(d)
    Ln, Rn = i_nappe([65, 69, 72, 76, 81], d - 1.0, 3200, r, attaque=0.9, relache=1.0)
    n = int(d * SR)
    L, R = Ln[:n], Rn[:n]
    for j, m in enumerate([84, 88, 91, 93, 96, 100]):
        k = i_glock(n2f(m), 0.55, r)
        poser_st(L, R, k, 0.25 + 0.17 * j, 0.3 / (1 + 0.1 * j), (-1) ** j * 0.5)
    y = np.stack([L, R], 1)
    return fondu(reverb(nrm(y), I["salle"], 0.22)[:n], 0.02, 0.9)


def s_sable_laboure(boucle=True, d=4.0):
    """Sable labouré par les nageoires : frottement granuleux (900-5000 Hz) en à-coups, 5 battements par seconde, un petit « fouf » d'eau poussée à chaque battement."""
    xf = 0.5 if boucle else 0.0
    D = d + xf
    r = np.random.default_rng(9401)
    n = int(D * SR)
    bruit = [r.standard_normal(n), r.standard_normal(n)]
    t = tt(D)
    pas = 0.2
    ph = (t % pas) / pas
    env = np.clip(ph / 0.1, 0, 1) * np.exp(-ph / 0.32)
    gr = [grain(np.random.default_rng(9410 + i), n, 0.82, 2500) for i in range(2)]
    ch = []
    for i in range(2):
        s = bp(bruit[i], 900, 5200) * (0.35 + 0.65 * gr[i]) * env
        fouf = lp(bruit[i], 260) * np.clip(ph / 0.05, 0, 1) * np.exp(-ph / 0.12) * 1.6
        ch.append(s + fouf)
    x = np.stack(ch, 1)
    x = x / np.abs(x).max()
    if boucle:
        x = boucler(x, xf)
        return x
    return fondu(x, 0.01, 0.3)


def s_sable_coup(d=0.5):
    """UN battement de nageoire dans le sable : « frrch » granuleux court et un « fouf » d'eau poussée (0,0 s)."""
    r = np.random.default_rng(9421)
    n = int(d * SR)
    t = tt(d)
    env = np.clip(t / 0.02, 0, 1) * np.exp(-t / 0.09)
    gr = grain(r, n, 0.78, 3000)
    cols = [bp(r.standard_normal(n), 900, 5400) * (0.3 + 0.7 * gr) * env + 1.3 * lp(r.standard_normal(n), 260) * np.exp(-t / 0.07) * np.clip(t / 0.02, 0, 1) for _ in range(2)]
    return fondu(np.stack(cols, 1) / np.abs(cols[0]).max() * 0.9, 0.001, 0.1)


def s_gerbe_grains(d=1.0):
    """Gerbe de grains de sable lancée par la nageoire : jet (0,0-0,15 s) puis pluie de grains minuscules qui retombent et ricochent."""
    r = np.random.default_rng(9431)
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    t = tt(d)
    jet = bp(r.standard_normal(n), 1500, 7000) * np.clip(t / 0.01, 0, 1) * np.exp(-t / 0.07)
    L += jet
    R += np.roll(jet, 31)
    for i in range(160):
        tg = 0.03 + r.exponential(0.22)
        if tg > d - 0.05:
            continue
        g = clic_bois(r, r.uniform(2800, 7500), r.uniform(5000, 9000), 0.002, 0.012)
        poser_st(L, R, g, tg, r.uniform(0.02, 0.1) * np.exp(-tg / 0.4), r.uniform(-0.9, 0.9))
    return fondu(eau(np.stack([L, R], 1) / max(np.abs(L).max(), 1e-9), 8000), 0.001, 0.25)


def s_coquillage_pose(graine, f, d=0.9):
    """Éclat de coquillage posé sur la crête : petit clic cristallin (nacre) suivi d'une résonance courte et claire, à la hauteur f."""
    r = np.random.default_rng(graine)
    x = np.zeros(int(d * SR))
    poser(x, nrm(clic_bois(r, f * 0.8, f * 1.7, 0.004, 0.03)), 0.0, 0.5)
    poser(x, nrm(modes_amortis(r, tt(0.7), [(f, 1.0, 0.14), (f * 2.76, 0.45, 0.06), (f * 5.4, 0.2, 0.025)], flou=0.12)), 0.0, 0.9)
    return finir(nrm(x), 0.0003, 0.25, irs()["salle"], 0.18)


def s_flash_photo(d=1.9):
    """Flash d'appareil photo sous l'eau : charge qui monte (sifflement 1,2 -> 6 kHz de 0,0 à 1,0 s), « clac » de déclencheur à 1,05 s, éclat blanc (1,05-1,3 s)."""
    r = np.random.default_rng(9501)
    n = int(d * SR)
    t = tt(d)
    f = 1200 + 4800 * np.clip(t / 1.0, 0, 1) ** 1.6
    charge = glisse(f) * np.clip(t / 0.15, 0, 1) * (t < 1.0) * (0.3 + 0.7 * t) * (1 + 0.3 * np.sin(2 * np.pi * 40 * t))
    charge = eau(charge, 7500)
    x = charge * 0.55
    poser(x, nrm(clic_bois(r, 1100, 2500, 0.012, 0.09)), 1.05, 1.0)
    poser(x, nrm(clic_bois(r, 800, 1900, 0.018, 0.1)), 1.1, 0.7)
    te = tt(0.5)
    flash = bp(r.standard_normal(len(te)), 2500, 9500) * env_exp(te, 0.0008, 0.07)
    poser(x, nrm(flash), 1.05, 0.55)
    poser(x, nrm(lp(r.standard_normal(len(te)), 300) * env_exp(te, 0.002, 0.1)), 1.05, 0.6)
    return finir(nrm(x), 0.005, 0.25, irs()["air"], 0.12)


def s_soucoupe_wiiou(d=2.0):
    """Soucoupe volante comique : thérémine « wii-iiou » (glissando 380 -> 1250 -> 520 Hz, vibrato qui s'installe), traîne de petites bulles."""
    r = np.random.default_rng(9601)
    t = tt(d)
    p = np.clip(t / 1.0, 0, 1)
    f = 380 * (1250 / 380) ** (np.sin(np.pi / 2 * p) ** 1.5) * ((520 / 1250) ** np.clip((t - 1.0) / 0.9, 0, 1))
    f = f * (1 + 0.018 * np.sin(2 * np.pi * 6.2 * t) * np.clip(t / 0.4, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    y *= np.clip(t / 0.08, 0, 1) * np.clip((d - 0.1 - t) / 0.25, 0, 1)
    L, R = y.copy(), y.copy()
    for i in range(24):
        poser_st(L, R, lp(bulle(r, r.uniform(700, 2000), 0.1, 1.5, 0.02), 4000), r.uniform(0.2, 1.9), r.uniform(0.04, 0.1), r.uniform(-0.8, 0.8))
    x = np.stack([L, R], 1)
    return finir(nrm(x), 0.005, 0.15, irs()["air"], 0.12)


def s_rateau_gratte(d=1.3):
    """Râteau qui gratte le sable (gag du plongeur innocent) : quatre passages de dents métalliques sur le gravier, cliquetis des dents."""
    r = np.random.default_rng(9701)
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for k, t0 in enumerate([0.0, 0.3, 0.6, 0.92]):
        dd = 0.26
        tm = tt(dd)
        env = np.clip(tm / 0.03, 0, 1) * np.exp(-tm / 0.12)
        gr = grain(r, len(tm), 0.7, 3500)
        s = bp(r.standard_normal(len(tm)), 1800, 7500) * (0.3 + 0.7 * gr) * env
        s += 0.35 * reso(r.standard_normal(len(tm)), 3300 + 150 * k, 18) * env
        for j in range(6):   # dents
            s[int((0.02 + 0.03 * j) * SR): int((0.02 + 0.03 * j) * SR) + 150] += 0.9 * r.standard_normal(150)
        poser_st(L, R, nrm(s), t0, 0.8, r.uniform(-0.3, 0.3))
    return fondu(eau(np.stack([L, R], 1) / np.abs(L).max(), 9000), 0.002, 0.25)


def s_coeurs_pling(d=1.6):
    """Petits cœurs de Mondo : trois « pling » de plus en plus aigus et doux (sol6, si6, ré7) qui s'envolent, à 0,0 / 0,17 / 0,34 s."""
    r = np.random.default_rng(9801)
    x = np.zeros(int(d * SR))
    for k, (m, g) in enumerate([(91, 0.9), (95, 0.75), (98, 0.62)]):
        poser(x, nrm(cloche(n2f(m), 1.0, 0.28, r, ((1.0, 1.0, 1.0), (2.0, 0.18, 0.5), (3.0, 0.07, 0.3)))), 0.17 * k, g)
    return finir(nrm(x), 0.0004, 0.4, irs()["salle"], 0.2)


def s_femelle_arrive(d=2.2):
    """La femelle arrive : glissando doux ascendant (330 -> 660 Hz, voix de flûte aquatique), ondulation, quatre étincelles de kalimba."""
    r = np.random.default_rng(9901)
    t = tt(d)
    p = np.clip(t / 1.4, 0, 1)
    f = 330 * 2 ** (p ** 1.3) * (1 + 0.006 * np.sin(2 * np.pi * 5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (np.sin(ph) + 0.18 * np.sin(2 * ph)) * np.clip(t / 0.5, 0, 1) * np.clip((d - 0.1 - t) / 0.7, 0, 1) * 0.6
    L, R = y.copy(), y.copy()
    souffle = lp(r.standard_normal(len(t)), 1800) * np.clip(t / 0.5, 0, 1) * np.clip((d - t) / 0.8, 0, 1) * 0.05
    L += souffle
    R += np.roll(souffle, 40)
    for j, m in enumerate([84, 88, 91, 96]):
        poser_st(L, R, i_glock(n2f(m), 0.45, r), 0.9 + 0.2 * j, 0.22, 0.6 * (-1) ** j)
    return finir(np.stack([L, R], 1) / np.abs(L).max(), 0.01, 0.5, irs()["salle"], 0.2)


def s_oeuf_pop(graine, f, d=0.45):
    """Un œuf pondu : petit « pop » mou et rond."""
    r = np.random.default_rng(graine)
    x = W.pop_core(r, f, d, 0.1, 0.6) * 0.8
    return finir(eau(nrm(x), 4500), 0.0006, 0.2, irs()["studio"], 0.1)


def s_oeufs_pondus(d=2.4):
    """La ponte : huit petits « pop » mous au centre du cercle, d'abord espacés puis plus serrés (0,0 -> 1,8 s)."""
    r = np.random.default_rng(9951)
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for k, t0 in enumerate([0.0, 0.36, 0.68, 0.95, 1.2, 1.42, 1.62, 1.8]):
        f = r.uniform(320, 520)
        poser_st(L, R, nrm(eau(W.pop_core(r, f, 0.4, 0.1, 0.6), 4500)), t0, r.uniform(0.55, 0.9), r.uniform(-0.5, 0.5))
    return finir(np.stack([L, R], 1), 0.001, 0.3, irs()["studio"], 0.12)


def s_eclosion(d=2.6):
    """Éclosion : pétillement qui monte (micro-bulles aiguës, de plus en plus denses) et quelques « ting » de coquille qui craque."""
    r = np.random.default_rng(9961)
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for i in range(260):
        p = r.beta(2.2, 1.4)
        t0 = p * (d - 0.4)
        b = lp(bulle(r, r.uniform(1500, 4200), 0.07, 1.4, 0.008), 7000)
        poser_st(L, R, b, t0, r.uniform(0.05, 0.14) * (0.4 + p), r.uniform(-0.9, 0.9))
    for i in range(7):
        t0 = r.uniform(0.2, d - 0.6)
        poser_st(L, R, nrm(modes_amortis(r, tt(0.2), [(r.uniform(3200, 5200), 1.0, 0.03), (7000, 0.4, 0.015)], flou=0.2)), t0, 0.14, r.uniform(-0.7, 0.7))
    t = tt(d)
    s = lp(hp(r.standard_normal(n), 3000), 9000) * (t / d) ** 1.5 * np.clip((d - t) / 0.5, 0, 1) * 0.05
    L += s
    R += np.roll(s, 23)
    return finir(np.stack([L, R], 1) / np.abs(L).max(), 0.01, 0.4, irs()["salle"], 0.12)


def s_crabe_pinces(d=1.4):
    """Petit crabe : cliquetis de pinces (paires de « tic-tic » secs et légers, 0,0 -> 1,05 s) et trottinement de pattes sur le sable."""
    r = np.random.default_rng(9971)
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for t0 in [0.0, 0.09, 0.3, 0.38, 0.45, 0.72, 0.8, 1.02]:
        poser_st(L, R, nrm(clic_bois(r, r.uniform(2400, 3300), r.uniform(5200, 6500), 0.004, 0.025)), t0, r.uniform(0.5, 0.9), -0.4)
    for k in range(18):
        poser_st(L, R, nrm(hp(r.standard_normal(int(0.01 * SR)), 2000)) * np.hanning(int(0.01 * SR)), 0.1 + k * 0.058, r.uniform(0.04, 0.09), 0.4)
    return finir(eau(np.stack([L, R], 1) / np.abs(L).max(), 9000), 0.001, 0.2, irs()["studio"], 0.08)


def s_courant_souffle(d=3.4):
    """Courant qui se calme : souffle d'eau large qui passe vite au début (sommet 0,2 s) puis ralentit, s'assourdit et s'éteint en 3,4 s."""
    def g(tm, f):
        a = np.exp(-tm / 1.1) * np.clip(tm / 0.15, 0, 1) + 0.05 * np.exp(-tm / 2.0)
        fc = 250 + 900 * np.exp(-tm / 0.9)
        return a * gauss(f, fc, 1.1) * (1 + 0.25 * np.sin(2 * np.pi * (1.5 + 3 * np.exp(-tm / 1.0)) * tm))
    x = stereo_bruit(d, g, 9981)
    return fondu(x / np.abs(x).max(), 0.02, 0.5)


def s_efface_sable(d=5.0):
    """La mer efface le sable : long souffle doux qui enfle puis se dissipe (sommet 1,6 s), poussière de grains fins qui s'étale."""
    r = np.random.default_rng(9991)

    def g(tm, f):
        a = (tm / 1.6) ** 1.4 * (tm < 1.6) + np.exp(-(tm - 1.6) / 1.5) * (tm >= 1.6)
        return a * gauss(f, 600 + 700 * np.exp(-tm / 2.0), 1.3)
    x = stereo_bruit(d, g, 9992)
    n = len(x)
    t = tt(d)
    gr = grain(r, n, 0.9, 3000)
    fin = hp(r.standard_normal(n), 2500) * gr * np.exp(-((t - 1.8) / 1.2) ** 2) * 0.1
    x[:, 0] += fin
    x[:, 1] += np.roll(fin, 29)
    return fondu(x / np.abs(x).max(), 0.05, 0.9)


def s_fwip_nageoire(d=0.35):
    """Premier coup de nageoire du nouveau cercle : petit « fwip » vif (bande 500 -> 2600 Hz qui monte) et un grain de sable."""
    def g(tm, f):
        p = (tm / 0.07).clip(0, 1)
        e = p * np.exp(-np.clip(tm - 0.07, 0, None) / 0.07) * (tm < 0.3)
        return e * gauss(f, 500 * 5 ** np.clip(tm / 0.13, 0, 1), 0.8)
    x = stereo_bruit(d, g, 9995)
    return fondu(x / np.abs(x).max(), 0.002, 0.08)


def s_balayage_jour_nuit(d=3.2):
    """Accéléré jour/nuit : balayage de souffle qui monte (lumière du jour) puis redescend (nuit), avec un fin scintillement de l'eau (0,0 -> 3,2 s)."""
    r = np.random.default_rng(9998)

    def g(tm, f):
        p = np.clip(tm / d, 0, 1)
        fc = 300 * 14 ** np.sin(np.pi * p)
        return np.sin(np.pi * p) ** 0.8 * gauss(f, fc, 0.7)
    x = stereo_bruit(d, g, 9996)
    t = tt(d)
    p = np.clip(t / d, 0, 1)
    ton = glisse(220 * 4 ** np.sin(np.pi * p)) * np.sin(np.pi * p) * 0.18
    x[:, 0] += ton
    x[:, 1] += ton
    n = len(t)
    for i in range(30):
        poser_st(x[:, 0], x[:, 1], lp(bulle(r, r.uniform(1800, 3800), 0.06, 1.4, 0.01), 7000), r.uniform(0.2, d - 0.3), r.uniform(0.04, 0.1), r.uniform(-0.8, 0.8))
    return fondu(x / np.abs(x).max(), 0.03, 0.35)


def s_jour_suivant(d=0.5):
    """Le compteur change de jour : « tonk » boisé rond et une petite bulle (impact à 0,0 s)."""
    r = np.random.default_rng(9999)
    x = np.zeros(int(d * SR))
    poser(x, nrm(i_marimba(n2f(60), 0.9, r))[: int(d * SR)], 0.0, 0.8)
    poser(x, nrm(clic_bois(r, 1500, 3200, 0.01, 0.06)), 0.0, 0.5)
    poser(x, lp(bulle(r, 1100, 0.1, 1.6, 0.02), 4000), 0.05, 0.3)
    return finir(nrm(x), 0.0003, 0.2, irs()["studio"], 0.1)


def s_tampon_eau(d=0.9):
    """Tampon d'année sous l'eau (1995 -> 2011) : le tampon de la chaîne, rendu mat et bruni par l'eau, avec un « bloup » (impact à 0,0 s)."""
    r = np.random.default_rng(9990)
    x = eau(P.s_tampon_claque(), 3500)
    n = int(d * SR)
    y = np.zeros((n, 2))
    poser(y[:, 0], x[:, 0], 0.0, 0.9)
    poser(y[:, 1], x[:, 1], 0.0, 0.9)
    b = lp(bulle(r, 380, 0.2, 1.8, 0.04), 1800)
    poser_st(y[:, 0], y[:, 1], b, 0.06, 0.4, 0.0)
    return fondu(y, 0.0003, 0.2)


# =====================================================================================================
# 4. Catalogue
# =====================================================================================================
REUTILISES = ["tampon_claque", "question_pop", "mondo_apparait", "whoosh_coupe_a", "whoosh_coupe_b", "whoosh_recul",
              "tic_compteur_a", "tic_compteur_b", "tics_roulement", "tics_roulement_court", "ding_compteur"]
PLANS_REUTILISES = {
    "tampon_claque": "S03 tampons d'années (1995 -> 2010) ; S05 tampon « 2011 » (préférer tampon_eau pour le grain sous-marin, ou poser les deux)",
    "question_pop": "S04 le « ? » de Mondo (caler 0,0 s sur l'apparition du « ? »)",
    "mondo_apparait": "S04, S07, S11, S16 : l'entrée de Mondo (pop à 0,26 s)",
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10, S11->S12 (arrivée à 0,34 s)",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S06->S07, S08->S09, S10->S11, S12->S13 (arrivée à 0,42 s)",
    "whoosh_recul": "S02 descente vers le centre inversée / S07 recul sur le cercle géant / S15 vue de dessus (sommet à 1,3 s)",
    "tic_compteur_a": "S09 compteur « JOUR 1 → 8 » : un tic par jour (alterner a / b)",
    "tic_compteur_b": "S09 (alterner avec a)",
    "tics_roulement": "S03 défilé des années 1995 -> 2010 (caler la FIN sur le tampon) ; S09 si le compteur roule",
    "tics_roulement_court": "S09 « JOUR 1 → 8 » en accéléré (caler la FIN sur le jour 8)",
    "ding_compteur": "S09 « JOUR 8 » arrivé ; S07 « 30 M » arrivé",
}
EXTRA_REUTILISES = {   # (fabrique, description, plans, catégorie, extra) : repris d'autres bibliothèques
    "ding": (P.s_ding, "Ding clair (la), le même que la vidéo 1 (1,8 s). Frappe à 0,0 s.", "S02 « 2 M » arrivé, S07 « 30 M »", "habillage", {"repere_s": {"ding": 0.0}}),
    "pop_etiquette_a": (lambda: C.s_pop_etiquette(7301, 523.3), "Pop d'étiquette qui se pose : bulle ronde et élastique + « tic » d'épingle (0,5 s). Prise a (do5). Repris de la vidéo 8.", "S06 règle « 12 CM », S07 étiquette « 30 M », S04 étiquettes d'hypothèses (« COURANTS ? »)", "habillage", {"repere_s": {"pop": 0.006}}),
    "pop_etiquette_b": (lambda: C.s_pop_etiquette(7302, 659.3), "Pop d'étiquette, prise b (mi5). Repris de la vidéo 8.", "S04 « FARCEURS ? »", "habillage", {"repere_s": {"pop": 0.006}}),
    "pop_etiquette_c": (lambda: C.s_pop_etiquette(7303, 784.0), "Pop d'étiquette, prise c (sol5). Repris de la vidéo 8.", "S04 « EXTRATERRESTRES ? »", "habillage", {"repere_s": {"pop": 0.006}}),
    "gratte_tete": (C.s_gratte_tete, "Le plongeur se gratte la tête sous son casque : quatre grattements puis « hmm ? » de flûte à coulisse (1,7 s). Repris de la vidéo 8.", "S03 le plongeur se gratte le casque", "bruitage", {"repere_s": {"grattements": [0.0, 0.17, 0.33, 0.49], "hmm": 0.7}}),
}


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        "ambiance_mer": (s_ambiance_mer, "Ambiance sous-marine en boucle de 12 s : grondement doux, petits craquements de crevettes, bulles lointaines. Très bas sous la voix.", "Fond de tout le film, à partir de l'image 0 (couper avec la musique ou la laisser jusqu'au bout)", "ambiance", B_),
        "bulles_detendeur_a": (lambda: s_bulles_detendeur(9211), "Bulles de détendeur de plongeur : expiration (« pshhh » étouffé, grappe de bulles 250-1400 Hz qui montent, cliquetis du détendeur à 0,0 s) (3,2 s). Prise a.", "S01 plongeurs qui descendent ; S03 ; S05 le photographe embusqué (bas) ; S07", "bruitage", {"repere_s": {"debut": 0.0, "pic": 0.7}}),
        "bulles_detendeur_b": (lambda: s_bulles_detendeur(9212), "Expiration de plongeur, prise b (plus fournie).", "idem (alterner a / b)", "bruitage", {"repere_s": {"debut": 0.0, "pic": 0.7}}),
        "palme_a": (lambda: s_palme(9221), "Coup de palme : poussée d'eau douce (150-900 Hz) qui s'élance puis s'écoule, petit remous (0,75 s). Pic à 0,28 s. Prise a.", "S01 les deux plongeurs palment (un par coup, alterner a / b)", "bruitage", {"repere_s": {"pic": 0.28}}),
        "palme_b": (lambda: s_palme(9222), "Coup de palme, prise b.", "S01, S03, S05, S07 (alterner)", "bruitage", {"repere_s": {"pic": 0.28}}),
        "lampe_clic": (s_lampe_clic, "Lampe étanche qu'on allume : clic de bouton en deux temps (0,0 et 0,085 s) et petit « bzzt » montant (0,5 s).", "S01 sur « plongeurs » : chaque plongeur allume sa lampe (caler 0,0 s sur le geste)", "bruitage", {"repere_s": {"clic": 0.0}}),
        "revelation": (s_revelation, "Révélation douce : nappe brillante qui s'ouvre (fa majeur 7) et six scintillements qui montent, traînée d'écho (3,0 s). Pic de brillance vers 1,2 s.", "S01 le cercle apparaît dans le faisceau (« cercle parfait ») ; S02 le labyrinthe s'allume (version plus discrète : gain bas)", "bruitage", {"repere_s": {"debut": 0.0, "pic": 1.2}}),
        "sable_laboure": (lambda: s_sable_laboure(True), "Sable labouré par les nageoires : frottement granuleux rythmé, 5 battements par seconde (un toutes les 0,2 s), « fouf » d'eau poussée. Boucle de 4 s.", "S08 pendant le labour ; S09 en accéléré (gain bas, ou lu plus vite) ; S10 très bas", "ambiance", B_),
        "sable_coup": (s_sable_coup, "UN battement de nageoire dans le sable : « frrch » granuleux et « fouf » d'eau (0,5 s). Impact à 0,0 s.", "S08 chaque à-coup du poisson, quand les battements sont irréguliers ; S16 le premier battement (avec fwip_nageoire)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "gerbe_grains": (s_gerbe_grains, "Gerbe de grains de sable lancée par la nageoire : jet à 0,0 s puis pluie de grains minuscules qui retombent (1,0 s).", "S08 chaque gerbe de grains (caler 0,0 s sur le jet)", "bruitage", {"repere_s": {"jet": 0.0}}),
        "coquillage_pose_a": (lambda: s_coquillage_pose(9301, 2093.0, 0.9), "Éclat de coquillage posé sur une crête : petit clic de nacre et résonance claire (do7), 0,9 s. Prise a.", "S10 chaque éclat posé (alterner a / b / c, du plus grave au plus aigu)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "coquillage_pose_b": (lambda: s_coquillage_pose(9302, 2349.0, 0.9), "Éclat de coquillage posé, prise b (ré7).", "S10 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "coquillage_pose_c": (lambda: s_coquillage_pose(9303, 2637.0, 0.9), "Éclat de coquillage posé, prise c (mi7).", "S10 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "flash_photo": (s_flash_photo, "Flash d'appareil photo sous l'eau : charge qui monte (sifflement 1,2 -> 6 kHz de 0,0 à 1,0 s), déclic à 1,05 s, éclat blanc (1,9 s). CALER 1,05 s sur le flash.", "S05 le photographe embusqué : la charge démarre ~1 s avant le flash, le déclic tombe sur le cadre photo blanc", "bruitage", {"repere_s": {"declic": 1.05, "charge": 0.0}}),
        "soucoupe_wiiou": (s_soucoupe_wiiou, "Soucoupe volante comique : « wii-iiou » de thérémine (380 -> 1250 -> 520 Hz, vibrato), traînée de bulles (2,0 s). Sommet à 1,0 s.", "S04 gag 3 (« extraterrestres ») : la mini-soucoupe file au-dessus du cercle (caler 1,0 s sur le milieu de sa course)", "bruitage", {"repere_s": {"sommet": 1.0}}),
        "rateau_gratte": (s_rateau_gratte, "Râteau qui gratte le sable : quatre passages de dents métalliques sur le gravier (0,0 / 0,3 / 0,6 / 0,92 s) (1,3 s).", "S04 gag 2 (« plongeurs farceurs ») : le plongeur au râteau, l'air innocent", "bruitage", {"repere_s": {"passages": [0.0, 0.3, 0.6, 0.92]}}),
        "coeurs_pling": (s_coeurs_pling, "Petits cœurs de Mondo : trois « pling » de plus en plus aigus et doux (sol6, si6, ré7) à 0,0 / 0,17 / 0,34 s (1,6 s).", "S11 Mondo attendri, ses petits cœurs sortent (caler 0,0 s sur le premier cœur)", "bruitage", {"repere_s": {"coeurs": [0.0, 0.17, 0.34]}}),
        "femelle_arrive": (s_femelle_arrive, "La femelle arrive : glissando doux ascendant (330 -> 660 Hz), souffle d'eau et quatre étincelles de kalimba (0,9 / 1,1 / 1,3 / 1,5 s) (2,2 s).", "S11 sur « femelle » (début du fichier un peu avant son entrée dans le cadre)", "bruitage", {"repere_s": {"etincelles": [0.9, 1.1, 1.3, 1.5]}}),
        "oeuf_pop_a": (lambda: s_oeuf_pop(9511, 330.0), "Un œuf pondu : petit « pop » mou et rond (0,45 s). Prise a, grave.", "S12 un œuf pondu, un par œuf visible (alterner a / b / c)", "bruitage", {"repere_s": {"pop": 0.0}}),
        "oeuf_pop_b": (lambda: s_oeuf_pop(9512, 392.0), "Un œuf pondu, prise b (médium).", "S12 (alterner)", "bruitage", {"repere_s": {"pop": 0.0}}),
        "oeuf_pop_c": (lambda: s_oeuf_pop(9513, 466.0), "Un œuf pondu, prise c (plus clair).", "S12 (alterner)", "bruitage", {"repere_s": {"pop": 0.0}}),
        "oeufs_pondus": (s_oeufs_pondus, "La ponte complète : huit petits « pop » mous, espacés puis plus serrés (0,0 / 0,36 / 0,68 / 0,95 / 1,2 / 1,42 / 1,62 / 1,8 s) (2,4 s).", "S12 la femelle pond au centre (caler 0,0 s sur le premier œuf)", "bruitage", {"repere_s": {"pops": [0.0, 0.36, 0.68, 0.95, 1.2, 1.42, 1.62, 1.8]}}),
        "eclosion": (s_eclosion, "Éclosion : pétillement de micro-bulles aiguës de plus en plus dense et sept « ting » de coquille qui craque (2,6 s).", "S14 les œufs éclosent en larves (démarrer ~0,3 s avant la première éclosion)", "bruitage", {"repere_s": {"debut": 0.0}}),
        "crabe_pinces": (s_crabe_pinces, "Petit crabe : cliquetis de pinces (« tic-tic », 0,0 -> 1,05 s) et trottinement de pattes sur le sable (1,4 s).", "S14 le mâle chasse un petit crabe", "bruitage", {"repere_s": {"pinces": [0.0, 0.3, 0.72, 1.02]}}),
        "courant_souffle": (s_courant_souffle, "Courant qui se calme : souffle d'eau large, rapide au début puis qui ralentit, s'assourdit et s'éteint (3,4 s). Sommet à 0,2 s.", "S13 les lignes de courant : rapide au-dessus du sable, qui ralentit dans les sillons (démarrer au début du schéma)", "bruitage", {"repere_s": {"sommet": 0.2}}),
        "efface_sable": (s_efface_sable, "La mer efface le sable : long souffle doux qui enfle jusqu'à 1,6 s puis se dissipe, poussière de grains fins (5,0 s).", "S15 l'accéléré où le courant adoucit les crêtes et efface le cercle (début du fichier sur le début de l'accéléré)", "bruitage", {"repere_s": {"sommet": 1.6}}),
        "fwip_nageoire": (s_fwip_nageoire, "Premier coup de nageoire du nouveau cercle : petit « fwip » vif qui monte (0,35 s). Impact à 0,0 s.", "S16 le tout dernier geste du petit poisson (caler 0,0 s sur le coup de nageoire)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "balayage_jour_nuit": (s_balayage_jour_nuit, "Accéléré jour/nuit : balayage de souffle qui monte (jour) puis redescend (nuit), ton tenu discret et scintillement de l'eau (3,2 s). Sommet à 1,6 s.", "S09 la lumière qui alterne ; jouer ce fichier une fois ou deux de suite sur le plan (le jour est au sommet)", "bruitage", {"repere_s": {"sommet": 1.6}}),
        "jour_suivant": (s_jour_suivant, "Le compteur change de jour : « tonk » boisé de marimba, clic et petite bulle (0,5 s). Impact à 0,0 s.", "S09 compteur « JOUR 1 → 8 » : un par jour (en plus ou à la place de tic_compteur)", "habillage", {"repere_s": {"impact": 0.0}}),
        "tampon_eau": (s_tampon_eau, "Tampon d'année sous l'eau : le tampon de la chaîne, mat et bruni par l'eau, avec un « bloup » à 0,06 s (0,9 s). Impact à 0,0 s.", "S03 tampons d'années 1995 -> 2010 ; S05 tampon « 2011 »", "habillage", {"repere_s": {"impact": 0.0}}),
    }
    ancien = C.PS.catalogue(M)
    for nom in REUTILISES:
        fn, desc, plans, categorie, extra = ancien[nom]
        cat[nom] = (fn, desc + " (repris des vidéos précédentes)", PLANS_REUTILISES.get(nom, plans), categorie, extra)
    cat.update(EXTRA_REUTILISES)
    return cat


GROUPES = [("bulles_detendeur_a", "bulles_detendeur_b"), ("palme_a", "palme_b"), ("coquillage_pose_a", "coquillage_pose_b", "coquillage_pose_c"),
           ("oeuf_pop_a", "oeuf_pop_b", "oeuf_pop_c"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c"),
           ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b")]


# =====================================================================================================
# 5. La musique : marimba / kalimba et nappe aquatique, depuis le minutage
# =====================================================================================================
def i_kalimba(f, vel, r):
    """Kalimba : lame de métal pincée (partiels 1 / 5,4 / 11,7), petit « tick » de pouce, résonateur de bois."""
    d = float(np.clip(0.5 + 120 / f, 0.7, 2.0))
    t = tt(d)
    y = np.zeros(len(t))
    for ratio, a, tau in [(1.0, 1.0, 0.7), (5.4, 0.28, 0.12), (11.7, 0.1, 0.04)]:
        fp = f * ratio * (1 + 0.002 * r.standard_normal())
        if fp < 16000:
            y += a * np.sin(2 * np.pi * fp * t + r.random() * 0.4) * env_exp(t, 0.0008, tau)
    tick = bp(r.standard_normal(len(t)), 1800, 6500) * env_exp(t, 0.0003, 0.004) * 0.12 * vel
    return fondu((nrm(y) + tick) * vel, 0.0004, 0.2)


# Accords en do/fa : (basse, nappe, arpège)  — notes MIDI
CH = {
    "Dm": (38, [57, 62, 65, 69], [62, 65, 69, 74]),
    "Dm9": (38, [57, 60, 65, 69], [60, 65, 69, 72]),
    "Bb": (46, [58, 62, 65, 70], [62, 65, 70, 74]),
    "F": (41, [57, 60, 65, 69], [60, 65, 69, 72]),
    "C": (48, [55, 60, 64, 67], [64, 67, 72, 76]),
    "Gm": (43, [58, 62, 67, 70], [62, 67, 70, 74]),
    "Am": (45, [57, 60, 64, 69], [64, 69, 72, 76]),
    "Bbmaj7": (46, [57, 62, 65, 69], [62, 65, 69, 74]),
    "F/A": (45, [57, 60, 65, 69], [65, 69, 72, 77]),
    "Csus": (48, [55, 60, 65, 67], [65, 67, 72, 77]),
    "A7": (45, [55, 61, 64, 67], [61, 64, 67, 73]),
}


def composer_musique(M: Minutage):
    """Compose et rend la musique depuis le minutage. Renvoie (pistes {nom: (n, 2)}, infos). Une section par groupe de plans."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(9090)
    s = {pid: (M.plan(pid)[0], M.plan(pid)[1]) for pid in M.plans}
    T_FIN = M.d["fin"]["from"] / FPS            # la musique s'arrête ici (début de la fin de marque)
    info = {"temps_forts": [], "sections": []}
    sections = {}

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def hv(v, sg=0.06):
        return float(np.clip(v * (1 + r.normal(0, sg)), 0.05, 1.1))

    def hu(t0, sg=0.004):
        return t0 + float(np.clip(r.normal(0, sg), -2.5 * sg, 2.5 * sg))

    def mari(S, m, t0, vel, g=0.2, pan=-0.1, envoi=0.25):
        S["melodie"].poser(i_marimba(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def kal(S, m, t0, vel, g=0.17, pan=0.25, envoi=0.35):
        S["melodie"].poser(i_kalimba(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def glock(S, m, t0, vel, g=0.1, pan=0.4):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def basse(S, m, t0, vel, dur, g=0.4):
        S["basse"].poser(i_basse(n2f(m), hv(vel), dur, r), hu(t0, 0.003), g, 0.0, 0.05)

    def pad(S, notes, ta, tb, g, fc=1500, att=0.9, rel=0.9):
        Lp, Rp = i_nappe(notes, (tb - ta) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, 0.5)

    def wood(S, t0, vel, g=0.07, aigu=False):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, -0.2, 0.2)

    def bulle_perc(S, t0, g=0.06):
        S["percussions"].poser(lp(bulle(r, r.uniform(600, 1600), 0.12, 1.6, 0.025), 3500), t0, g, r.uniform(-0.6, 0.6), 0.4)

    def grille(t0, t1, bpm):
        """Nombre PAIR de temps de même durée : le dernier temps tombe juste sur la coupe."""
        nb = max(4, int(round((t1 - t0) / (60.0 / bpm) / 4)) * 4)
        return nb, (t1 - t0) / nb

    def bar_chords(prog, k):
        return CH[prog[(k // 4) % len(prog)]]

    # ---------------- A : mystère et suspense (S01-S04), ré mineur, très lent ----------------
    A = section("A")
    a0, a1 = s["S01"][0], s["S04"][1]
    nb, b = grille(a0, a1, 62)
    prog = ["Dm", "Bb", "Dm9", "Gm"]
    for k in range(nb):
        t0 = a0 + k * b
        bm, nap, arp = bar_chords(prog, k)
        if k % 4 == 0:
            pad(A, nap, t0, t0 + 4 * b, 0.34, fc=1100, att=1.4, rel=1.2)
            basse(A, bm, t0, 0.8, 3.6 * b, 0.34)
        if k % 2 == 0:
            kal(A, arp[(k // 2) % 4] - 12 + (12 if (k // 2) % 4 == 3 else 0), t0 + 0.5 * b, 0.45 + 0.1 * ((k // 2) % 2), 0.13)
        if k % 8 == 5:
            kal(A, arp[2] + 12, t0 + 0.25 * b, 0.35, 0.1)
        if k % 4 == 2:
            bulle_perc(A, t0 + 0.3 * b, 0.05)
    # S02 : « labyrinthe » : trois notes qui s'allument ; S03 : tension montante ; S04 : trois points d'interrogation
    t_lab = M.mot("L02", "labyrinthe")
    for j, m in enumerate([62, 65, 69]):
        kal(A, m + 12, t_lab + 0.14 * j, 0.55, 0.15)
    fort("labyrinthe", t_lab, "S02 « labyrinthe » : trois notes de kalimba qui s'allument (ré, fa, la)")
    t_pers = M.mot("L03", "personne")
    for j, m in enumerate([57, 60, 63]):
        pad(A, [m, m + 7, m + 12], t_pers + 0.6 * j, t_pers + 0.6 * j + 0.9, 0.12, fc=900, att=0.3, rel=0.5)
    fort("personne", t_pers, "S03 « personne » : accords en demi-ton qui s'éteignent, le mystère s'épaissit")
    t_q = [M.mot("L04", "courants"), M.mot("L04", "farceurs"), M.mot("L04", "extraterrestres")]
    for j, tq in enumerate(t_q):
        mari(A, [74, 77, 81][j], tq + 0.05, 0.6, 0.17)
        mari(A, [74, 77, 81][j] - 5, tq + 0.17, 0.4, 0.1)
        fort(["courants", "farceurs", "extraterrestres"][j], tq, "S04 hypothèse " + str(j + 1) + " : petit motif de marimba qui s'interroge")
    # ---------------- B : suspense de S05, déclic amusé à la révélation (S05-S07), fa majeur ----------------
    B = section("B")
    b0, b1 = s["S05"][0], s["S07"][1]
    t_flash = s["S06"][0]
    nbB, bB = grille(b0, b1, 92)
    progB = ["Dm", "Csus", "F", "C"]
    # S05 : tension (nappe qui monte, kalimba en trémolo, silence avant le déclic)
    t5 = s["S05"]
    pad(B, [57, 60, 63, 68], t5[0], t5[1], 0.3, fc=1000, att=2.0, rel=0.4)
    for j in range(10):
        tj = t5[0] + 0.9 + j * 0.2 * (0.93 ** j)
        if tj < t5[1] - 0.15:
            kal(B, 81 + (j % 3) * 3, tj, 0.35 + 0.04 * j, 0.1)
    t_ph = M.mot("L05", "photographe")
    fort("photographe", t_ph, "S05 « photographe » : le motif de tension démarre")
    # S06 : « Un poisson-globe… de 12 centimètres. » : déclic amusé, motif sautillant (marimba + kalimba)
    t6 = s["S06"]
    fort("declic", t6[0], "S06 (coupe vers le gros plan) : déclic amusé, arpège sautillant qui rit")
    for j, m in enumerate([72, 76, 79, 84, 79, 76]):
        mari(B, m, t6[0] + 0.06 + 0.12 * j, 0.7 - 0.04 * j, 0.2)
    pad(B, CH["F"][1], t6[0], t6[1], 0.26, fc=1700, att=0.15, rel=0.7)
    basse(B, 41, t6[0], 0.9, 1.0, 0.36)
    bb = (t6[1] - t6[0]) / 6
    for j in range(7):
        tb_ = t6[0] + 0.9 + j * bb * 0.55
        if tb_ < t6[1] - 0.2:
            kal(B, [84, 81, 84, 88, 84, 81, 79][j], tb_, 0.5, 0.12)
    t_12 = M.mot("L06", "12")
    mari(B, 91, t_12, 0.7, 0.14)
    # S07 : comparaison, découragé : marimba boiteux, descente comique
    t7 = s["S07"]
    pad(B, CH["Dm"][1], t7[0], t7[1], 0.24, fc=1300, att=0.4, rel=0.8)
    basse(B, 38, t7[0], 0.8, 1.2, 0.34)
    t_30 = M.mot("L07", "30")
    for j, m in enumerate([81, 79, 77, 76, 74, 69]):
        mari(B, m, t_30 + 0.25 * j + 0.3, 0.55, 0.14)
    fort("trente_metres", t_30, "S07 « 30 mètres » : le marimba plonge d'une quinte, découragé")
    # ---------------- C : rythme de travail têtu (S08-S10), ré mineur, ostinato ----------------
    Cc = section("C")
    c0, c1 = s["S08"][0], s["S10"][1]
    progC = ["Dm", "Dm", "Bb", "C"]
    for pid, bpm, dens in (("S08", 104, 1.0), ("S09", 132, 1.6), ("S10", 96, 0.8)):
        p0, p1 = s[pid]
        nbc, bc = grille(p0, p1, bpm)
        for k in range(nbc):
            t0 = p0 + k * bc
            bm, nap, arp = bar_chords(progC, k)
            if k % 4 == 0:
                pad(Cc, nap, t0, t0 + 4 * bc, 0.2 * (1.3 if pid == "S09" else 1.0), fc=1500, att=0.5, rel=0.6)
            # ostinato : croches têtues, une note de chaque accord
            motif = [arp[0], arp[1], arp[0], arp[2], arp[1], arp[0], arp[2], arp[1]]
            for h in range(2):
                m = motif[(k * 2 + h) % 8] - (12 if pid != "S10" else 0)
                mari(Cc, m, t0 + 0.5 * h * bc, 0.55 + 0.2 * (h == 0) + 0.1 * (pid == "S09"), 0.19)
            basse(Cc, bm, t0, 0.8, 0.8 * bc, 0.38) if k % 2 == 0 else None
            if pid != "S10":
                wood(Cc, t0, 0.5, 0.07)
                wood(Cc, t0 + 0.5 * bc, 0.3, 0.04, True)
                if dens > 1.2:
                    wood(Cc, t0 + 0.25 * bc, 0.25, 0.03, True)
                    wood(Cc, t0 + 0.75 * bc, 0.25, 0.03, True)
        fort("debut_" + pid, p0, pid + " : début de l'ostinato" + (" accéléré" if pid == "S09" else ""))
    # S10 : coquillages posés : glock sur les crêtes
    t_coq = M.mot("L10", "coquillages")
    for j, m in enumerate([93, 96, 100, 96, 105]):
        glock(Cc, m, t_coq + 0.4 + 0.45 * j, 0.55, 0.13)
    fort("coquillages", t_coq, "S10 « coquillages » : étincelles de glockenspiel sur les crêtes")
    # ---------------- D : tendre et un peu romantique (S11-S14), si bémol majeur ----------------
    Dm_ = section("D")
    d0, d1 = s["S11"][0], s["S14"][1]
    progD = ["Bbmaj7", "F/A", "Gm", "C"]
    nbD, bD = grille(d0, d1, 62)
    melod = [74, 77, 76, 74, 72, 74, 69, 72]
    for k in range(nbD):
        t0 = d0 + k * bD
        bm, nap, arp = bar_chords(progD, k)
        if k % 4 == 0:
            pad(Dm_, nap, t0, t0 + 4 * bD, 0.36, fc=1900, att=1.0, rel=1.1)
            basse(Dm_, bm, t0, 0.8, 3.2 * bD, 0.34)
        for h in range(2):
            kal(Dm_, arp[(k + 2 * h) % 4] - 12 + (12 if h else 0), t0 + 0.5 * h * bD, 0.48, 0.14, 0.3 if h else -0.3)
        if k % 2 == 0:
            mari(Dm_, melod[(k // 2) % 8], t0 + 0.02, 0.5, 0.17)
    t_fem = M.mot("L11", "femelle")
    for j, m in enumerate([79, 84, 88]):
        glock(Dm_, m, t_fem + 0.1 + 0.16 * j, 0.5, 0.11)
    fort("femelle", t_fem, "S11 « femelle » : trois étincelles de glockenspiel, premier pas du thème tendre")
    t_pond = s["S12"][0] + 0.6 * (s["S12"][1] - s["S12"][0])
    pad(Dm_, [70, 74, 77, 81], t_pond, t_pond + 2.2, 0.2, fc=2600, att=0.6, rel=0.9)
    fort("ponte", t_pond, "S12 : la nappe s'ouvre sur la ponte (au centre)")
    # ---------------- E : nostalgique (S15), ré mineur très lent ----------------
    E = section("E")
    e0, e1 = s["S15"]
    nbE, bE = grille(e0, e1, 54)
    progE = ["Dm", "Bb", "Gm", "Dm"]
    melE = [81, 79, 77, 74, 76, 74, 72, 69]
    for k in range(nbE):
        t0 = e0 + k * bE
        bm, nap, arp = bar_chords(progE, k)
        if k % 4 == 0:
            pad(E, nap, t0, t0 + 4 * bE, 0.34, fc=1100, att=1.2, rel=1.2)
            basse(E, bm, t0, 0.7, 3.4 * bE, 0.3)
        if k % 2 == 0:
            mari(E, melE[(k // 2) % 8] - 12, t0 + 0.02, 0.45 - 0.01 * k, 0.17, -0.1)
        if k % 4 == 3:
            kal(E, arp[0], t0 + 0.5 * bE, 0.3, 0.1)
    fort("efface", e0, "S15 : nostalgie, la mélodie descend comme le sable qui s'efface")
    # ---------------- F : petite relance lumineuse (S16), fa majeur ----------------
    F = section("F")
    f0, f1 = s["S16"][0], T_FIN
    progF = ["F", "C", "Bb", "F"]
    nbF, bF = grille(f0, f1, 100)
    for k in range(nbF):
        t0 = f0 + k * bF
        bm, nap, arp = bar_chords(progF, k)
        if k % 4 == 0:
            pad(F, nap, t0, t0 + 4 * bF, 0.26, fc=2400, att=0.5, rel=0.8)
            basse(F, bm, t0, 0.85, 3.0 * bF, 0.34)
        kal(F, arp[k % 4] + 12 * ((k // 4) % 2), t0, 0.5 + 0.02 * k, 0.15, 0.3 * (-1) ** k)
        if k % 2 == 1:
            mari(F, arp[(k + 1) % 4], t0 + 0.5 * bF, 0.45, 0.14)
    # dernier arpège ascendant puis la note haute qui tient jusqu'à la coupe
    t_fin = f1 - 1.1
    for j, m in enumerate([77, 81, 84, 89]):
        glock(F, m, t_fin + 0.14 * j, 0.55 + 0.05 * j, 0.12)
    fort("relance", f0, "S16 : relance lumineuse en fa majeur, arpèges de kalimba qui montent")
    fort("coupe", T_FIN, "coupure propre de la musique (début de la fin de marque)")
    # ---------------- Rendu : réverbération, équilibrage de la sonie par section, fondu final ----------------
    t = np.arange(n) / SR
    FONDU_FIN = 0.35
    fin = np.clip((T_FIN - t) / FONDU_FIN, 0, 1) ** 1.5
    ir = I["salle"]
    EQ = {"A": {"percussions": 4.0, "melodie": 2.0}, "B": {"melodie": 1.0}, "C": {"percussions": 6.0, "melodie": 1.0}, "D": {"melodie": 1.0}, "E": {"melodie": 1.0}, "F": {"melodie": 1.0}}
    TRIM = {"nappe": -13.0, "percussions": 20.0, "melodie": 5.0, "basse": 2.0}   # équilibre des pistes (réglé à la mesure)
    CIBLE = {"A": -22.0, "B": -20.0, "C": -19.0, "D": -21.0, "E": -23.0, "F": -19.5}
    plans_sec = {"A": ("S01", "S04"), "B": ("S05", "S07"), "C": ("S08", "S10"), "D": ("S11", "S14"), "E": ("S15", "S15"), "F": ("S16", "S16")}
    titres = {"A": "mystère et suspense : nappe aquatique, kalimba clairsemé, bulles lointaines ; trois notes sur « labyrinthe », trois points d'interrogation en S04",
              "B": "S05 tension (trémolo de kalimba qui accélère), déclic amusé à la coupe S05->S06 puis marimba sautillant ; S07 descente découragée sur « 30 mètres »",
              "C": "rythme de travail têtu : ostinato de marimba en croches et woodblocks, accéléré en S09 (132), adouci en S10 avec étincelles de glockenspiel",
              "D": "tendre et un peu romantique (si bémol majeur) : kalimba qui berce, thème de marimba, nappe chaude qui s'ouvre sur la ponte",
              "E": "nostalgique : ré mineur très lent, mélodie qui descend comme le sable, nappe qui s'assombrit",
              "F": "petite relance lumineuse (fa majeur), arpèges de kalimba ascendants, note haute tenue jusqu'à la coupure"}
    bornes = {"A": (a0, a1), "B": (b0, b1), "C": (c0, c1), "D": (d0, d1), "E": (e0, e1), "F": (f0, T_FIN)}
    stems = {k: np.zeros((n, 2)) for k in STEMS}
    gains = {}
    for nom, Pst in sections.items():
        rend = {}
        for k in STEMS:
            p = Pst[k]
            if not np.any(p.sec) and not np.any(p.envoi):
                rend[k] = np.zeros((n, 2))
                continue
            wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
            rend[k] = (p.sec + wet) * 10 ** ((EQ.get(nom, {}).get(k, 0.0) + TRIM[k]) / 20)
        mix_s = sum(rend.values())
        a, b_ = bornes[nom]
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 14.0))
        gains[nom] = round(gdb, 1)
        for k in STEMS:
            stems[k] += rend[k] * 10 ** (gdb / 20) * fin[:, None]
    info["gains_section_db"] = gains
    for nom, (a, b_) in bornes.items():
        info["sections"].append({"nom": nom, "plan": "-".join(dict.fromkeys(plans_sec[nom])), "titre": titres[nom], "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": titres[nom]})
    info["fin_musique_s"] = round(T_FIN, 3)
    return stems, info


# =====================================================================================================
# 6. Mesures, contrôles, catalogue
# =====================================================================================================
def verifier_boucle(x):
    """Saut entre la fin et le début de la boucle (écart de l'échantillon bouclé par rapport au pas moyen)."""
    saut = np.abs(x[0] - x[-1]).max()
    pas = np.abs(np.diff(x[:2000], axis=0)).max()
    return round(float(saut), 4), round(float(pas), 4)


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
    chemin_json = PG / "sons.json"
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
    if seulement is not None and not seuls_bruits:
        seuls_bruits = set()
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        if seuls_bruits is None or nom in seuls_bruits or not chemin.exists():
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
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
        if extra.get("boucle"):
            entree["saut_boucle"] = verifier_boucle(x)
        entree["gain_db_conseille"] = gain_force if gain_force is not None else P_gain(categorie, entree)
        sortie[nom] = entree
        lignes_loud.append(f"{nom:<24}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
                           f"I {str(entree['lufs_i']):>6}   crête vraie {entree['crete_vraie_dbfs']}   "
                           f"gain conseillé {entree['gain_db_conseille']} dB" + (f"   saut boucle {entree['saut_boucle']}" if 'saut_boucle' in entree else ""))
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
        P.planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique.png")
        rms = {k: round(float(20 * np.log10(np.sqrt((sg[k] ** 2).mean()) + 1e-12)), 1) for k in STEMS}
        print("   RMS des pistes (dBFS) :", rms, "| gains de section (dB) :", info["gains_section_db"])
        fin_img = int(round(info["fin_musique_s"] * FPS))
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "ré mineur (S01-S04, S08-S10, S15), fa majeur (S05-S07, S16), si bémol majeur (S11-S14)",
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que "
                    "musique.wav (leur somme redonne musique.wav). Le repère `_coupe_musique` recommandé est à l'image "
                    "coupe_musique_image (= début de la fin de marque) : la musique s'y éteint déjà en fondu de 0,35 s. "
                    "Si timing.ts change : python audio/poissonglobe_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s_["nom"]: lufs_int(xm[int(s_["debut_s"] * SR):int(s_["fin_s"] * SR)]) for s_ in info["sections"]}
    desc_stems = {"percussions": "woodblocks, bulles lointaines", "basse": "basse ronde", "melodie": "marimba, kalimba, glockenspiel",
                  "nappe": "nappe aquatique (cordes tenues douces)"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo (marimba / kalimba et nappe aquatique), composée à partir du minutage (0,0 s = image 0) : mystère en S01-S04, déclic amusé à la révélation S05-S07, ostinato têtu S08-S10, tendre S11-S14, nostalgique S15, relance lumineuse S16. Voir « _musique ».",
        "plans": "S01 à S16 (éteinte à la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-24.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<24}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S16", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/poissonglobe_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (bulles_detendeur a-b, palme a-b, coquillage_pose a-b-c, oeuf_pop a-b-c, pop_etiquette a-b-c, tic a-b, whoosh a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début (saut_boucle = [écart fin/début, pas moyen])",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (tics_roulement*) : image = image d'arrivée - round(duree_s * 30)",
                       "coupe_musique": "repère spécial `_coupe_musique` (pas un fichier) : la musique se coupe net à son image ; recommandé = _musique.coupe_musique_image",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C2: Cue[] = [{ id: 'c2_flash', image: flashImage - im(sons.flash_photo.repere_s.declic), son: 'flash_photo' }];",
                       "regeneration": "python audio/poissonglobe_sons.py --seulement musique   (après un changement de timing.ts ou des CUES)"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


def P_gain(categorie, entree):
    import pyramide_sons as PY
    return PY.gain_conseille(categorie, entree)


if __name__ == "__main__":
    main()
