"""Bibliothèque sonore + musique de la vidéo 8 « Chicago a soulevé ses immeubles » (série CHANTIERS, ≈ 46,5 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et quelques sons d'habillage (tampon, « ? » de Mondo, whoosh de coupe, compteur) sont IMPORTÉS de
audio/pyramide_sons.py, pont_sons.py, parachute_sons.py et wombat_sons.py : rien n'y est modifié.
Ce script ajoute ce qui manque (cliquet de vérin = LEITMOTIV, sifflet, boue, mule, rondins, vaisselle, rue de 1860, lac,
brume, mouches, terre...) et la musique (piano de saloon, banjo, basse, petite percussion), calée sur le minutage.

Relancer (depuis la racine du projet) :
    python audio/chicago_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/chicago_sons.py --sans-musique         # bruitages seulement (la musique existante est gardée)
    python audio/chicago_sons.py --seulement musique    # ne refait QUE la musique (après un changement de timing.ts)
    python audio/chicago_sons.py --seulement cliquet_verin_a,sifflet_contremaitre --sans-musique
    python audio/chicago_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/chicago/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS : le niveau se règle
    au mixage avec gain_db_conseille) ;
  - src/blocs/chicago/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clés "_musique", "_info" ;
  - contrôles : out/blocs/chicago/son_controle/.

Le minutage vient de timing.ts (+ CUES_C1..C4 s'ils compilent) par un petit fichier TypeScript que CE script écrit lui-même
dans out/blocs/chicago/mix_tmp/ (esbuild + node) : il ne dépend d'aucun autre fichier de l'équipe.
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
    SR, FPS, Minutage, Piste, STEMS, bp, boucler, cloche, ebur128, ecrire_wav, env_exp, fondu, grain, hp, i_basse,
    i_glock, i_nappe, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_grosse, p_cymbale,
    p_woodblock, poser, poser_st, reso, reverb, st, tt, bruit_forme,
)

CHI = PROJET / "src" / "blocs" / "chicago"
DOSSIER_SON = PROJET / "public" / "blocs" / "chicago" / "son"
REL_SON = "blocs/chicago/son"
CONTROLE = PROJET / "out" / "blocs" / "chicago" / "son_controle"
TMP = PROJET / "out" / "blocs" / "chicago" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (timing.ts + CUES_C1..C4 -> JSON), extrait par un fichier TypeScript écrit ici
# =====================================================================================================
def _ts_extraction(avec_chapitres: bool) -> str:
    src = (PROJET / "src").as_posix()
    haut = f"import {{ CHAPITRES, DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX }} from '{src}/blocs/chicago/timing';\n"
    if avec_chapitres:
        haut += f"import {{ CUES_C1 }} from '{src}/blocs/chicago/chapitres/C1';\n"
        haut += f"import {{ CUES_C2 }} from '{src}/blocs/chicago/chapitres/C2';\n"
        haut += f"import {{ CUES_C3 }} from '{src}/blocs/chicago/chapitres/C3';\n"
        haut += f"import {{ CUES_C4 }} from '{src}/blocs/chicago/chapitres/C4';\n"
        cues = ("const cues = [\n  ...CUES_C1.map((c) => ({ ...c, chap: 'C1' })),\n  ...CUES_C2.map((c) => ({ ...c, chap: 'C2' })),\n"
                "  ...CUES_C3.map((c) => ({ ...c, chap: 'C3' })),\n  ...CUES_C4.map((c) => ({ ...c, chap: 'C4' })),\n];\n")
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


def _bundle(src: Path, bundle: Path):
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(src), "--bundle", "--platform=node", "--format=cjs", f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "webp", "svg", "wav", "mp3", "woff", "woff2", "ttf", "glb", "hdr")]
    r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    if r.returncode != 0:
        raise RuntimeError("esbuild a échoué : " + (r.stderr or r.stdout)[-800:])
    r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
    if not m:
        raise RuntimeError("node n'a pas imprimé le JSON : " + (r.stderr or r.stdout)[-800:])
    return json.loads(m.group(1))


def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    try:
        try:
            (TMP / "cues_sons.ts").write_text(_ts_extraction(True), encoding="utf-8")
            data = _bundle(TMP / "cues_sons.ts", TMP / "cues_sons.cjs")
        except Exception as e:     # un chapitre en cours d'écriture ne compile pas : minutage seul, sans repères
            print(f"!! chapitres illisibles ({str(e)[:200]}) -> minutage seul, sans CUES")
            (TMP / "cues_seul.ts").write_text(_ts_extraction(False), encoding="utf-8")
            data = _bundle(TMP / "cues_seul.ts", TMP / "cues_seul.cjs")
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


def finir(x, a=0.002, r=0.05, ir=None, humide=0.1):
    """Mono ou stéréo -> stéréo, réverbération courte, coupé à la durée d'origine, fondus."""
    n = len(x)
    y = x if x.ndim == 2 else mono_st(x)
    if ir is not None:
        y = reverb(y, ir, humide)[:n]
    return fondu(y, a, r)


def sinus_glisse(f, ph0=0.0):
    return np.sin(2 * np.pi * np.cumsum(f) / SR + ph0)


def sat(x, k=2.2):
    """Saturation douce : le coup grave gagne des harmoniques (il existe aussi sur un haut-parleur de téléphone)."""
    return np.tanh(k * nrm(x)) / np.tanh(k)


def poc(r, d, lo=260.0, hi=1100.0, tau=0.03):
    """Le « poc » médium d'un choc (260-1100 Hz) : ce que le téléphone restitue d'un coup grave."""
    t = tt(d)
    return nrm(bp(r.standard_normal(len(t)), lo, hi) * env_exp(t, 0.0008, tau))


# =====================================================================================================
# 2. LE LEITMOTIV : le cliquet du vérin à vis, et sa rafale
# =====================================================================================================
def cliquet(r, e=1.0, corps=1.0):
    """Un cran de cliquet de vérin (0,3 s, mono, impact à 0,0 s) : le cliquet se soulève sur la dent (« tik », aigu),
    retombe dans la suivante (« tak », 14 ms plus tard), corps de fonte qui répond (600-2000 Hz : ce qu'on entend sur
    téléphone), anneau de fonte, la barre qui bouge dans sa douille (« tonk » sourd)."""
    d = 0.3
    x = np.zeros(int(d * SR))
    tik = nrm(modes_amortis(r, tt(0.06), [(2500 * e, 1.0, 0.005), (4200 * e, 0.7, 0.004), (6400 * e, 0.4, 0.0025)], flou=0.8))
    tak = nrm(modes_amortis(r, tt(0.12), [(1550 * e, 1.0, 0.011), (2800 * e, 0.7, 0.007), (4400 * e, 0.35, 0.004)], flou=0.7))
    corp = nrm(modes_amortis(r, tt(0.2), [(640 * e, 1.0, 0.05), (1330 * e, 0.6, 0.03), (2150 * e, 0.3, 0.02)], flou=0.4))
    barre = nrm(modes_amortis(r, tt(0.15), [(240 * e, 1.0, 0.04), (520 * e, 0.7, 0.03)], flou=0.5))
    poser(x, tik, 0.0, 0.5)
    poser(x, tak, 0.0145, 1.0)
    poser(x, corp, 0.0145, 0.6 * corps)
    poser(x, barre, 0.075, 0.2 * corps)
    t = tt(d)
    x += 0.10 * np.sin(2 * np.pi * 1850 * e * t + r.random() * 6) * env_exp(t, 0.001, 0.09)
    return x


def s_cliquet_verin(graine, e):
    """Le LEITMOTIV : un cran de cliquet de vérin à vis, net et métallique (0,3 s). Impact (« tik ») à 0,0 s, « tak » à 14 ms."""
    I = irs()
    r = np.random.default_rng(graine)
    return finir(nrm(cliquet(r, e)), 0.0002, 0.08, I["air"], 0.07)


def s_cliquets_rafale(d=1.8):
    """LA rafale de S08 : 600 ouvriers donnent leur tour de vis ensemble. ~110 cliquets à quelques ms les uns des autres
    (le « clac » collectif à 0,2 s), des retardataires qui cliquettent encore (0,25-0,8 s), le coup sourd de l'immeuble qui
    monte d'un cran (0,21 s), grincement de charpente, poussière qui retombe."""
    I = irs()
    r = np.random.default_rng(3101)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    banque = [cliquet(np.random.default_rng(3110 + i), 0.85 + 0.04 * i, 1.0) for i in range(8)]
    t0 = 0.20
    for k in range(110):
        poser_st(L, R, banque[int(r.integers(8))], t0 + r.normal(0, 0.014), r.uniform(0.25, 0.6), r.uniform(-0.9, 0.9))
    for k in range(45):
        poser_st(L, R, banque[int(r.integers(8))], t0 + 0.03 + r.exponential(0.14), r.uniform(0.12, 0.34), r.uniform(-0.9, 0.9))
    te = tt(1.6)
    sub = sinus_glisse(46 + 40 * np.exp(-te / 0.03)) * env_exp(te, 0.003, 0.28)
    corps = lp(r.standard_normal(len(te)), 220) * env_exp(te, 0.002, 0.12)
    brique = modes_amortis(r, te, [(95, 1.0, 0.12), (180, 0.7, 0.09), (410, 0.4, 0.05)], flou=0.5)
    thump = nrm(sub) + 0.7 * nrm(corps) + 0.6 * nrm(brique)
    poser_st(L, R, nrm(thump), 0.21, 1.5, 0.0)
    gr = nrm(P.grincement(r, 1.1, 14, 40, modes=((110, 8, 1.0), (260, 9, 0.8), (560, 7, 0.4))))
    poser_st(L, R, gr, 0.25, 0.3, -0.1)
    tp = tt(1.4)
    poussiere = hp(r.standard_normal(len(tp)), 3500) * grain(r, len(tp), 0.6, 600) * env_exp(tp, 0.02, 0.4)
    poser_st(L, R, nrm(poussiere), 0.28, 0.12, 0.0)
    y = reverb(st(L, R), I["air"], 0.1)[:n]
    return fondu(y, 0.002, 0.4)


def s_verin_glisse(d=0.9):
    """Un vérin qu'on glisse sous la poutre (S07) : fonte qui racle le bois (0,0-0,45 s), il se cale (« tok » à 0,5 s), un
    cran de cliquet pour l'essayer (0,66 s)."""
    I = irs()
    r = np.random.default_rng(3301)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    env = np.clip(t / 0.05, 0, 1) * np.clip((0.46 - t) / 0.08, 0, 1) * (0.7 + 0.3 * np.sin(2 * np.pi * 15 * t))
    rac = bp(r.standard_normal(n), 700, 4200) * grain(r, n, 0.6, 700) * env
    rac += 0.5 * sum(reso(rac, f, q) * a for f, q, a in [(420, 8, 1.0), (1150, 8, 0.6)])
    x += nrm(rac) * 0.7
    tok = nrm(modes_amortis(r, tt(0.3), [(310, 1.0, 0.05), (680, 0.7, 0.03), (1500, 0.4, 0.015)], flou=0.5))
    poser(x, tok, 0.5, 1.0)
    poser(x, nrm(cliquet(r, 1.0)), 0.66, 0.5)
    return finir(nrm(x), 0.004, 0.2, I["air"], 0.1)


# =====================================================================================================
# 3. Chantier : sifflet, bois qui travaille, immeuble qui monte
# =====================================================================================================
def sifflet(d, t_on, t_off, f0, graine):
    I = irs()
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    dt = np.clip(t - t_on, 0, None)
    f = f0 * (1 + 0.04 * (1 - np.exp(-dt / 0.05)) - 0.03 * np.clip((t - (t_off - 0.15)) / 0.15, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    pois = 1 + 0.55 * np.sin(2 * np.pi * 36 * t + 0.4 * lent(d, 5, graine + 1))      # la bille du sifflet roule
    tone = (np.sin(ph) + 0.22 * np.sin(2 * ph + 0.4) + 0.06 * np.sin(3 * ph)) * pois
    env = np.clip((t - t_on) / 0.025, 0, 1) * np.clip((t_off - t) / 0.07, 0, 1) * (t < t_off)
    souffle = bp(r.standard_normal(n), 2200, 7500) * env * 0.32
    inspire = bp(r.standard_normal(n), 700, 3500) * np.exp(-0.5 * ((t - (t_on - 0.07)) / 0.03) ** 2) * 0.25
    x = tone * env * 0.8 + souffle + inspire
    return finir(nrm(x), 0.004, 0.25, I["loin"], 0.28)


def s_sifflet_contremaitre():
    """Coup de sifflet de contremaître (sifflet à bille, 2,85 kHz, 1,6 s) : une prise d'air (0,05 s), le coup net à
    0,12 s qui tient jusqu'à 1,0 s, écho de rue. Début du coup à 0,12 s."""
    return sifflet(1.6, 0.12, 1.0, 2850.0, 3401)


def s_sifflet_court():
    """Coup de sifflet bref (0,7 s) : début à 0,08 s, fin à 0,42 s. Pour un deuxième coup ou un coup de rappel."""
    return sifflet(0.75, 0.08, 0.42, 3000.0, 3411)


def s_poutre_grince(d=2.6):
    """Une grosse poutre qui gémit sous la charge : grincement de bois sous tension qui s'accélère un peu (0,05-2,2 s),
    deux petits claquements de fibres (0,9 s et 1,6 s), gémissement grave. Pas une crécelle : cadence irrégulière."""
    I = irs()
    r = np.random.default_rng(3501)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    poser(x, nrm(P.grincement(r, 2.2, 24, 44, modes=((95, 8, 1.0), (210, 9, 0.8), (430, 7, 0.5), (890, 6, 0.3)))), 0.05, 0.9)
    poser(x, nrm(lp(r.standard_normal(int(2.1 * SR)), 180)) * np.sin(np.pi * tt(2.1) / 2.1) ** 0.8, 0.05, 0.5)
    for t0 in (0.9, 1.6):
        poser(x, nrm(P.craquer(r, 0.12, 200, 500, 2600, (3, 7))), t0, 0.7)
    return finir(nrm(x), 0.02, 0.4, I["salle"], 0.18)


def s_craquement_monte(d=3.2):
    """Le bois qui monte vers la rupture (S04 / S06 / S07, tension) : craquements de plus en plus serrés (0-2,3 s),
    gémissement qui se tend, GRAND craquement sec à 2,4 s, éclats qui retombent. Craquement à 2,4 s."""
    I = irs()
    r = np.random.default_rng(3601)
    n = int(round(d * SR))
    x = np.zeros(n)
    for k in range(150):
        u = r.random() ** 0.5                       # densité croissante vers la fin
        poser(x, nrm(P.craquer(r, 0.05, 80, 600, 3200, (3, 8))), 2.3 * u, 0.12 + 0.45 * u)
    poser(x, nrm(P.grincement(r, 2.3, 18, 60, modes=((130, 8, 1.0), (300, 9, 0.8), (700, 7, 0.4), (1500, 6, 0.2)))), 0.0, 0.7)
    tk = tt(0.4)
    snap = nrm(bp(r.standard_normal(len(tk)), 900, 7000) * env_exp(tk, 0.0002, 0.012))
    bois = nrm(modes_amortis(r, tk, [(380, 1.0, 0.06), (820, 0.7, 0.035), (1900, 0.4, 0.018)], flou=0.6))
    poser(x, snap + 0.9 * bois, 2.4, 1.3)
    for dt, g in [(0.18, 0.35), (0.3, 0.3), (0.46, 0.25), (0.7, 0.18)]:
        poser(x, P.clic_bois(r, 700 + 700 * r.random(), 2200, 0.02, 0.07), 2.4 + dt, g)
    return finir(nrm(x), 0.01, 0.3, I["salle"], 0.15)


def s_immeuble_monte(d=6.0):
    """L'immeuble monte, lentement (S01 hôtel, S09 îlot) : grondement grave tenu qui enfle (0-2,5 s), deux ou trois
    gémissements de poutres, crans de vérins épars, brique et poussière qui s'égrènent. Pas une boucle."""
    I = irs()
    r = np.random.default_rng(3701)
    n = int(round(d * SR))
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    sw = np.clip(t / 2.5, 0, 1) ** 1.5 * np.clip((d - t) / 1.2, 0, 1)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(3710 + c)
        grond = (np.sin(2 * np.pi * (41 + 0.6 * c) * t) + 0.6 * np.sin(2 * np.pi * (82 + c) * t + 1) + 0.35 * np.sin(2 * np.pi * (123 + c) * t + 2)) * sw
        grond *= 0.7 + 0.3 * np.sin(2 * np.pi * 0.6 * t + c)
        buf += 0.30 * grond + 0.9 * lp(rc.standard_normal(n), 130) * sw * (0.6 + 0.4 * lent(d, 0.8, 3720 + c)) * 1.6
        buf += 0.45 * hp(rc.standard_normal(n), 3000) * grain(rc, n, 0.8, 400) * 0.1 * sw
    for t0, dd in [(0.9, 1.3), (2.6, 1.6), (4.1, 1.1)]:
        poser_st(L, R, nrm(P.grincement(r, dd, 20, 34, modes=((100, 8, 1.0), (240, 9, 0.8), (520, 7, 0.4)))), t0, 0.42, r.uniform(-0.6, 0.6))
    for k in range(9):
        poser_st(L, R, cliquet(r, r.uniform(0.9, 1.1)), r.uniform(0.3, d - 0.8), r.uniform(0.07, 0.17), r.uniform(-0.8, 0.8))
    y = reverb(st(L, R), I["salle"], 0.18)[:n]
    return fondu(y, 0.4, 0.8)


def s_ambiance_verins(d=10.0):
    """Chantier de vérins (boucle de 10 s) : cliquets épars de dizaines d'ouvriers au loin, maillets qui tapent, voix
    étouffées qu'on ne comprend pas, une poutre qui gémit, grondement de la foule. Fond de S07, S08 (avant le sifflet) et S09."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(3801)
    L, R = np.zeros(n), np.zeros(n)
    banque = [lp(cliquet(np.random.default_rng(3810 + i), 0.85 + 0.05 * i, 1.0), float(r.uniform(3500, 9000))) for i in range(8)]
    for k in range(int(D * 9)):
        poser_st(L, R, banque[int(r.integers(8))], r.uniform(0, D - 0.3), r.uniform(0.08, 0.3), r.uniform(-0.9, 0.9))
    for k in range(int(D * 2.2)):
        poser_st(L, R, lp(P.coup_maillet(r), 4000), r.uniform(0, D - 0.3), r.uniform(0.05, 0.15), r.uniform(-0.9, 0.9))
    for k in range(5):
        v = lp(P.parole_indistincte(r, int(r.integers(3, 6))), 1900)
        poser_st(L, R, nrm(v), r.uniform(0, D - 1.5), 0.10, r.uniform(-0.8, 0.8))
    for k in range(3):
        poser_st(L, R, nrm(P.grincement(r, 1.1, 22, 36, modes=((100, 8, 1.0), (240, 9, 0.8), (520, 7, 0.4)))), r.uniform(0.2, D - 1.6), 0.10, r.uniform(-0.7, 0.7))
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(3830 + c)
        buf += lp(rc.standard_normal(n), 380) * (0.5 + 0.5 * lent(D, 0.4, 3835 + c)) * 0.2
    return boucler(reverb(st(L, R), I["loin"], 0.3)[:n], 0.8)


# =====================================================================================================
# 4. La boue : succion, pas, pancarte plantée, éclaboussure, mule, rondins, charpente
# =====================================================================================================
def bulles_boue(r, d, dens, f_lo, f_hi):
    """Train de bulles qui éclatent dans la boue épaisse : « bloup » graves à longue queue."""
    x = np.zeros(int(round((d + 0.1) * SR)))
    for k in range(int(dens * d)):
        poser(x, P.goutte(r, r.uniform(f_lo, f_hi), r.uniform(0.012, 0.035), r.uniform(0.6, 1.6), 0.1),
              r.uniform(0, d), r.uniform(0.25, 1.0))
    return x


def slurp(d, f_a, f_b, graine, t_fin=None):
    """Bande de bruit qui monte de f_a à f_b : le « chlorp » de la boue qui lâche."""
    t_fin = d if t_fin is None else t_fin

    def g(tm, f):
        p = np.clip(tm / t_fin, 0, 1)
        fc = f_a * (f_b / f_a) ** p
        return (tm < t_fin) * np.sin(np.pi * p) ** 1.2 * np.exp(-0.5 * (np.log2(f / fc) / 0.7) ** 2)
    return nrm(bruit_forme(d, g, graine))


def s_boue_succion(d=1.4):
    """La boue lâche sa proie (botte, sabot, roue) : « chlorp » qui monte (0-0,55 s), bulles qui éclatent (0,1-0,9 s),
    « ploc » final à 0,62 s. Très grave, étouffé."""
    r = np.random.default_rng(3901)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, slurp(0.7, 180, 900, 3902, 0.55), 0.0, 0.8)
    poser(x, nrm(bulles_boue(r, 0.8, 22, 140, 520)), 0.1, 0.6)
    poser(x, nrm(P.goutte(r, 200, 0.03, 2.2, 0.14)), 0.62, 0.9)
    return finir(nrm(lp(x, 2600)), 0.01, 0.25, irs()["air"], 0.08)


def s_pas_boue(graine, d=0.85):
    """Un pas lourd dans la boue : « splat » mou et coup sourd (0,0 s), bulles, puis la succion quand le pied se retire
    (0,3-0,65 s). Impact à 0,0 s."""
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    splat = bp(r.standard_normal(n), 220, 2200) * env_exp(t, 0.002, 0.05)
    thud = sat(sinus_glisse(70 + 60 * np.exp(-t / 0.02)) * env_exp(t, 0.002, 0.08))
    x = 0.9 * nrm(splat) + 0.45 * nrm(thud)
    poser(x, nrm(bulles_boue(r, 0.3, 30, 150, 500)), 0.04, 0.35)
    poser(x, slurp(0.45, 200, 750, graine + 1, 0.35), 0.3, 0.5)
    poser(x, nrm(P.goutte(r, 210, 0.03, 2.0, 0.12)), 0.62, 0.35)
    return finir(nrm(lp(x, 3000)), 0.001, 0.15, irs()["air"], 0.06)


def s_pancarte_ploc(d=1.25):
    """La pancarte « PAS DE FOND » plantée dans la boue : « ploc » d'une bulle qui monte et crève (0,0 s), coup de bois
    sur le piquet, coup sourd, éclaboussure (0,0-0,3 s) et gouttes qui retombent (0,1-0,8 s), la planche vibre.
    Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(4001)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    poser(x, nrm(P.goutte(r, 240, 0.035, 1.1, 0.16)), 0.0, 1.0)
    thud = sat(sinus_glisse(78 + 90 * np.exp(-t / 0.02)) * env_exp(t, 0.001, 0.07))
    poser(x, nrm(thud), 0.0, 0.5)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(480, 1.0, 0.04), (1080, 0.6, 0.025), (2000, 0.3, 0.012)], flou=0.5)), 0.005, 0.8)
    ecl = bp(r.standard_normal(n), 500, 5000) * grain(r, n, 0.5, 700) * env_exp(t, 0.003, 0.12)
    poser(x, nrm(ecl), 0.0, 0.6)
    for k in range(10):
        poser(x, P.goutte(r, r.uniform(500, 1700), 0.01, 1.2, 0.05), r.uniform(0.08, 0.8), r.uniform(0.15, 0.4))
    wob = 1 + 0.02 * np.exp(-t / 0.15) * np.sin(2 * np.pi * 11 * t)
    vib = (np.sin(2 * np.pi * np.cumsum(280 * wob) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(655 * wob) / SR)) * env_exp(t, 0.004, 0.28)
    x += 0.22 * nrm(vib) * (t > 0.05)
    return finir(nrm(x), 0.0003, 0.25, I["air"], 0.1)


def s_eclaboussure_boue(d=1.1):
    """Éclaboussure de boue épaisse (une roue qui cale, une mule qui se débat) : paquet de boue lancé (0,0 s), « gloup »
    de bulles, plaques qui retombent (0,2-0,9 s)."""
    r = np.random.default_rng(4101)
    n = int(round(d * SR))
    t = tt(d)
    x = lp(r.standard_normal(n), 2200) * env_exp(t, 0.004, 0.16) * grain(r, n, 0.35, 1100)
    x = nrm(x)
    poser(x, nrm(bulles_boue(r, 0.5, 26, 150, 600)), 0.04, 0.5)
    for k in range(7):
        poser(x, nrm(lp(r.standard_normal(int(0.07 * SR)), 900) * env_exp(tt(0.07), 0.002, 0.02)), r.uniform(0.2, 0.95), r.uniform(0.2, 0.5))
    return finir(nrm(lp(x, 3500)), 0.001, 0.25, irs()["air"], 0.07)


def s_mule_souffle(d=1.9):
    """La mule souffle par les naseaux, blasée (1,9 s) : « pfffrrr » à vibration de lèvres (0,0-1,0 s), grondement grave de
    gorge, deux petites gouttes « ptt » à la fin. Début à 0,0 s."""
    I = irs()
    r = np.random.default_rng(4201)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.04, 0, 1) * np.exp(-np.clip(t - 0.15, 0, None) / 0.5)
    flutter = (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(25 - 11 * t / d) / SR + 2 * lent(d, 6, 4202))) ** 0.8
    x = nrm(bp(r.standard_normal(n), 250, 3200)) * env * flutter
    v = P.voyelle(r, "eu", 0.9, 92, 64, 1.0, h=0.02, souffle=0.4, rauque=0.8, attaque=0.05, relache=0.3)
    poser(x, nrm(v), 0.08, 0.35)
    for t0 in (1.2, 1.34):
        poser(x, nrm(bp(r.standard_normal(int(0.05 * SR)), 800, 3500) * env_exp(tt(0.05), 0.002, 0.012)), t0, 0.4)
    return finir(nrm(x), 0.004, 0.3, I["air"], 0.1)


def s_mule_braiment(d=2.6):
    """Le braiment de la mule, comique (2,6 s) : inspiration rauque (0,0-0,3 s), « hiii » qui monte en saccades (0,28 s),
    « hawn » qui retombe en grondant (0,8 s), puis un deuxième « hi-han » plus court et plus las (1,5 s et 1,9 s)."""
    I = irs()
    r = np.random.default_rng(4301)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)

    def g(tm, f):
        p = np.clip(tm / 0.3, 0, 1)
        return (tm < 0.3) * np.sin(np.pi * p) * np.exp(-0.5 * (np.log2(f / (500 * 5 ** p)) / 0.8) ** 2)
    poser(x, nrm(bruit_forme(0.32, g, 4302)), 0.0, 0.5)
    for (dv, fa, fb, t0, gg, vers) in [(0.5, 300, 720, 0.28, 0.8, "an"), (0.35, 360, 700, 1.5, 0.7, "an")]:
        hee = P.voyelle(r, "i", dv, fa, fb, 1.1, h=0.02, souffle=0.2, rauque=0.7, attaque=0.03, relache=0.05, vers=vers)
        hee = hee * (1 - 0.35 * (0.5 + 0.5 * np.sin(2 * np.pi * 15 * tt(len(hee) / SR))))     # spasmes du braiment
        poser(x, hee, t0, gg)
    for (dv, fa, fb, t0, gg) in [(0.6, 640, 260, 0.78, 1.0), (0.45, 600, 240, 1.88, 0.85)]:
        poser(x, P.voyelle(r, "a", dv, fa, fb, 1.0, h=0.02, souffle=0.2, rauque=0.85, attaque=0.03, relache=0.15, vers="o"), t0, gg)
    x *= 1 + 0.45 * np.sin(2 * np.pi * 38 * t)
    return finir(nrm(x), 0.004, 0.2, I["air"], 0.1)


def s_mule_patauge(d=2.6):
    """La mule enfoncée jusqu'au ventre se débat (S03, 2,6 s) : quatre efforts (« hnn » grave + clapotis de boue + succion
    qui n'aboutit pas, à 0,0 / 0,6 / 1,2 / 1,85 s), harnais et brancard qui craquent, grelot. Le dernier effort retombe."""
    I = irs()
    r = np.random.default_rng(4401)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k, t0 in enumerate((0.0, 0.6, 1.2, 1.85)):
        g = 1.0 - 0.15 * k
        poser_st(L, R, nrm(P.voyelle(r, "eu", 0.32, 130, 105, 1.0, h=0.03, souffle=0.4, rauque=0.7, attaque=0.04, relache=0.1)), t0, 0.45 * g, -0.2)
        poser_st(L, R, nrm(s_eclaboussure_boue()[:int(0.7 * SR), 0]), t0 + 0.05, 0.7 * g, 0.3)
        poser_st(L, R, slurp(0.45, 180, 700, 4410 + k, 0.35), t0 + 0.12, 0.45 * g, 0.0)
        poser_st(L, R, nrm(P.grincement(r, 0.3, 22, 40, modes=((140, 8, 1.0), (330, 9, 0.7), (720, 7, 0.4)))), t0 + 0.02, 0.3, 0.4)
        poser_st(L, R, cloche(3100, 0.35, 0.05, r, ((1.0, 1.0, 1.0), (2.3, 0.4, 0.5))), t0 + 0.04, 0.05, 0.3)
    y = reverb(st(L, R), I["air"], 0.09)[:n]
    return fondu(y, 0.003, 0.3)


def s_rondins_roulent(d=4.0):
    """Les rondins roulent sous la maison dans la boue (boucle de 4 s) : roulement grave et mouillé, un « poum » sourd à
    chaque tour de rondin (≈ 2,2 par seconde, irrégulier), chuintement de boue écrasée, coups de bois épars."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    r = np.random.default_rng(4501)
    out = []
    for c in range(2):
        rc = np.random.default_rng(4510 + c)
        x = lp(rc.standard_normal(n), 170) * (0.55 + 0.45 * np.sin(2 * np.pi * 2.2 * t + c)) * 1.6
        x += 0.5 * bp(rc.standard_normal(n), 500, 2600) * grain(rc, n, 0.7, 500) * (0.4 + 0.6 * lent(D, 2.2, 4520 + c))
        out.append(x)
    L, R = out
    tm = 0.12
    while tm < D - 0.3:
        te = tt(0.35)
        poum = nrm(sinus_glisse(62 + 50 * np.exp(-te / 0.03)) * env_exp(te, 0.002, 0.09)) + 0.5 * nrm(lp(r.standard_normal(len(te)), 900) * env_exp(te, 0.002, 0.07))
        poser_st(L, R, poum, tm, r.uniform(0.35, 0.6), r.uniform(-0.3, 0.3))
        if r.random() < 0.35:
            poser_st(L, R, nrm(modes_amortis(r, tt(0.2), [(r.uniform(150, 260), 1.0, 0.05), (r.uniform(480, 800), 0.6, 0.03)], flou=0.5)), tm + 0.05, 0.25, r.uniform(-0.6, 0.6))
        tm += r.uniform(0.38, 0.55)
    return boucler(reverb(st(L, R), I["air"], 0.1)[:n], 0.6)


def s_charpente_grince(d=3.2):
    """La charpente de la maison en bois qui travaille quand elle avance (3,2 s) : trois gémissements de poutres (0,05 / 1,0
    / 2,0 s), claquement d'assemblage (« tok » de cheville) au début de chacun, un clou qui couine."""
    I = irs()
    r = np.random.default_rng(4601)
    n = int(round(d * SR))
    x = np.zeros(n)
    for t0, dd, f in [(0.05, 0.8, 1.0), (1.0, 0.85, 1.2), (2.0, 1.0, 0.8)]:
        poser(x, nrm(P.grincement(r, dd, 26, 46, modes=((120 * f, 8, 1.0), (260 * f, 9, 0.8), (560 * f, 7, 0.45), (1150 * f, 6, 0.2)))), t0 + 0.04, 0.8)
        poser(x, nrm(modes_amortis(r, tt(0.2), [(420 * f, 1.0, 0.03), (920 * f, 0.6, 0.02), (1900 * f, 0.3, 0.01)], flou=0.5)), t0, 0.7)
    tc = tt(0.3)
    fq = 2400 + 700 * np.sin(np.pi * tc / 0.3)
    poser(x, nrm(sinus_glisse(fq) * np.sin(np.pi * tc / 0.3) ** 1.5), 1.45, 0.1)
    return finir(nrm(x), 0.01, 0.4, I["salle"], 0.15)


def s_rondin_pose(d=1.0):
    """Un rondin qu'on laisse tomber devant la maison (S06, les deux ouvriers) : choc de bois creux (0,0 s), coup sourd dans la
    boue, clapotis, il roule un peu. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(4701)
    n = int(round(d * SR))
    t = tt(d)
    x = nrm(modes_amortis(r, t, [(150, 1.0, 0.09), (330, 0.8, 0.06), (700, 0.5, 0.035), (1500, 0.2, 0.015)], flou=0.5))
    x += 0.45 * nrm(sat(sinus_glisse(65 + 60 * np.exp(-t / 0.02)) * env_exp(t, 0.002, 0.1)))
    x += 0.5 * poc(r, d, 220, 1000, 0.04)
    poser(x, nrm(bulles_boue(r, 0.3, 24, 150, 500)), 0.03, 0.35)
    poser(x, nrm(lp(r.standard_normal(int(0.6 * SR)), 260) * np.sin(np.pi * tt(0.6) / 0.6)), 0.25, 0.3)
    return finir(nrm(x), 0.0003, 0.2, I["air"], 0.08)


# =====================================================================================================
# 5. L'hôtel et la maison : tasse, vaisselle, coucou
# =====================================================================================================
def s_tasse_the(d=1.35):
    """Tasse de thé reposée sur sa soucoupe (S01, S10) : « tink » de porcelaine à 0,0 s et son second contact 45 ms plus
    tard, petit cliquetis qui se calme (0,1-0,25 s), cuillère qui tinte doucement dans le thé (0,55 s). Rien ne tremble."""
    I = irs()
    r = np.random.default_rng(4801)
    n = int(round(d * SR))
    x = np.zeros(n)
    tk = tt(0.5)
    por = nrm(modes_amortis(r, tk, [(1180, 0.5, 0.05), (2350, 1.0, 0.04), (3980, 0.6, 0.03), (6200, 0.3, 0.02)], flou=0.2))
    poser(x, por, 0.0, 1.0)
    poser(x, nrm(modes_amortis(r, tk, [(2500, 1.0, 0.03), (4300, 0.6, 0.02), (6500, 0.3, 0.012)], flou=0.2)), 0.045, 0.55)
    for t0, g in [(0.11, 0.18), (0.17, 0.12), (0.24, 0.08)]:
        poser(x, nrm(modes_amortis(r, tt(0.1), [(2800, 1.0, 0.012), (4700, 0.5, 0.008)], flou=0.3)), t0, g)
    poser(x, cloche(3100, 0.9, 0.12, r, ((1.0, 1.0, 1.0), (2.76, 0.3, 0.4), (5.4, 0.1, 0.2))), 0.55, 0.16)
    return finir(nrm(x), 0.0002, 0.35, I["salle"], 0.14)


def s_vaisselle_couverts(d=6.0):
    """Repas de famille (boucle de 6 s) : fourchette sur l'assiette, couteau qui racle, verre qui tinte, assiette qu'on
    pose, cuillère dans le bol ; une dizaine de petits bruits discrets, espacés, jamais deux fois pareil."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    r = np.random.default_rng(4901)
    L, R = np.zeros(n), np.zeros(n)
    evt = []
    t0 = 0.2
    while t0 < D - 0.5:
        evt.append(t0)
        t0 += r.uniform(0.28, 0.7)
    for t0 in evt:
        k = int(r.integers(5))
        pan = r.uniform(-0.7, 0.7)
        g = r.uniform(0.3, 0.9)
        if k == 0:        # fourchette sur l'assiette
            s = modes_amortis(r, tt(0.25), [(r.uniform(1700, 2300), 1.0, 0.03), (r.uniform(3600, 4600), 0.6, 0.02), (r.uniform(5500, 7000), 0.3, 0.012)], flou=0.3)
        elif k == 1:      # couteau qui racle
            s = bp(r.standard_normal(int(0.12 * SR)), 1800, 7000) * grain(r, int(0.12 * SR), 0.5, 800) * np.sin(np.pi * tt(0.12) / 0.12)
        elif k == 2:      # verre
            s = cloche(r.uniform(2700, 3500), 0.9, 0.3, r, ((1.0, 1.0, 1.0), (2.32, 0.4, 0.5), (4.1, 0.15, 0.3)))
        elif k == 3:      # assiette posée
            s = modes_amortis(r, tt(0.35), [(r.uniform(220, 320), 0.8, 0.06), (r.uniform(1100, 1500), 1.0, 0.05), (r.uniform(2700, 3300), 0.5, 0.03)], flou=0.3)
        else:             # cuillère dans le bol
            s = modes_amortis(r, tt(0.3), [(r.uniform(2900, 3400), 1.0, 0.07), (r.uniform(5200, 6300), 0.4, 0.04)], flou=0.2)
        poser_st(L, R, nrm(s), t0, 0.5 * g, pan)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(4920 + c)
        buf += lp(rc.standard_normal(n), 300) * 0.02
    return boucler(reverb(st(L, R), I["salle"], 0.16)[:n], 0.6)


def s_coucou_enfant(d=1.1):
    """Le coucou de l'enfant à la caméra (S06 « habitants compris ») : souffle d'un bras qui s'agite (0,0-0,1 s), petit couinement
    de jouet qui monte (« hé ! », 0,08-0,2 s) et deux notes de clochette qui montent, sol6 puis do7 (0,16 et 0,3 s). Aucune voix humaine."""
    I = irs()
    r = np.random.default_rng(5001)
    n = int(round(d * SR))
    x = np.zeros(n)
    tb = tt(0.1)
    poser(x, nrm(bp(r.standard_normal(len(tb)), 1500, 5000) * np.sin(np.pi * tb / 0.1)), 0.0, 0.18)
    tc = tt(0.13)
    f = 900 + 600 * (tc / 0.13) ** 1.3
    chirp = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * tc / 0.13) ** 0.7
    poser(x, nrm(chirp), 0.08, 0.4)
    poser(x, fondu(cloche(1568.0, 0.8, 0.22, r, ((1.0, 1.0, 1.0), (2.76, 0.25, 0.3), (5.4, 0.08, 0.15))), 0.0004, 0.3), 0.16, 0.8)
    poser(x, fondu(cloche(2093.0, 0.9, 0.28, r, ((1.0, 1.0, 1.0), (2.76, 0.25, 0.3), (5.4, 0.08, 0.15))), 0.0004, 0.35), 0.3, 1.0)
    return finir(nrm(x), 0.001, 0.3, I["studio"], 0.12)


def s_pas_escalier_bois(d=1.5):
    """Trois pas sur un escalier de planches (S09 clients, S10 le client sur le perron) : « tok » creux de bois à 0,0 / 0,42 / 0,84 s,
    la planche qui plie (petit gémissement) au deuxième pas. Impact du premier pas à 0,0 s."""
    I = irs()
    r = np.random.default_rng(5101)
    n = int(round(d * SR))
    x = np.zeros(n)
    for k, t0 in enumerate((0.0, 0.42, 0.84)):
        te = tt(0.35)
        s = nrm(modes_amortis(r, te, [(190 * (1 + 0.06 * k), 1.0, 0.06), (420, 0.8, 0.04), (900, 0.5, 0.025), (1900, 0.25, 0.012)], flou=0.5))
        s += 0.35 * nrm(sat(sinus_glisse(95 + 55 * np.exp(-te / 0.02)) * env_exp(te, 0.002, 0.07)))
        poser(x, s, t0, 1.0 - 0.1 * k)
    poser(x, nrm(P.grincement(r, 0.3, 14, 24, modes=((260, 8, 1.0), (560, 9, 0.7), (1100, 6, 0.3)))), 0.44, 0.2)
    return finir(nrm(x), 0.0003, 0.25, I["air"], 0.09)


def s_gratte_tete(d=1.7):
    """Le client perplexe se gratte la tête sous son chapeau (S10, fin) : grattements de tissu et de feutre (0,0-0,6 s), puis un
    « hmm ? » de flûte à coulisse qui monte et redescend (0,7-1,4 s). Comique, doux."""
    I = irs()
    r = np.random.default_rng(5201)
    n = int(round(d * SR))
    x = np.zeros(n)
    for k, t0 in enumerate((0.0, 0.17, 0.33, 0.49)):
        dd = 0.13
        te = tt(dd)
        s = bp(r.standard_normal(len(te)), 1800, 8000) * grain(r, len(te), 0.45, 1200) * np.sin(np.pi * te / dd)
        poser(x, nrm(s), t0, 0.5 - 0.06 * k)
    tg = tt(0.7)
    p = tg / 0.7
    f = 420 * (1 + 0.12 * np.sin(np.pi * np.clip(p / 0.5, 0, 1))) * (1 + 0.6 * np.clip((p - 0.5) / 0.5, 0, 1) ** 1.5)
    f = f * (1 + 0.012 * np.sin(2 * np.pi * 6 * tg))
    tone = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.1 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * p) ** 0.6
    poser(x, nrm(tone), 0.7, 0.5)
    return finir(nrm(x), 0.004, 0.3, I["studio"], 0.1)


def s_mondo_rit(d=1.45):
    """Mondo rit en se tenant le ventre (S10, queue) : rafale de petites notes de marimba aiguës qui rebondissent (« ti-ti-ti-ti-ti-ti »,
    de plus en plus serrées et de plus en plus basses) puis un dernier « tiou » qui retombe. Pas de voix : un rire de jouet."""
    I = irs()
    r = np.random.default_rng(5301)
    n = int(round(d * SR))
    x = np.zeros(n)
    t0, gap, midi = 0.0, 0.17, 91
    for k in range(9):
        poser(x, P.i_marimba(n2f(midi), 0.8 - 0.04 * k, r)[: int(0.35 * SR)], t0, 0.9 - 0.05 * k)
        t0 += gap
        gap = max(0.09, gap * 0.86)
        midi -= (1 if k % 2 else 3) if k < 7 else 4
    return finir(nrm(x), 0.0005, 0.35, I["studio"], 0.12)


# =====================================================================================================
# 6. Ambiances : rue de 1860, lac, vent et mouettes, brume, mouches
# =====================================================================================================
def s_rue_1860(d=12.0):
    """Rumeur d'une rue de Chicago en 1860 (boucle de 12 s) : marché lointain (voix étouffées qu'on ne comprend pas),
    roues cerclées de fer sur la boue, sabots épars, un forgeron qui frappe l'enclume au loin (3 coups), grelot d'attelage,
    vent bas. Pour S03, S06, S09 (très bas)."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(5401)
    L, R = np.zeros(n), np.zeros(n)
    for k in range(int(D * 0.9)):
        v = lp(P.parole_indistincte(r, int(r.integers(3, 7))), 2100)
        if r.random() < 0.3:
            v = lp(P.parole_indistincte(r, int(r.integers(3, 6))), 2600)
        poser_st(L, R, nrm(v), r.uniform(0, D - 1.2), r.uniform(0.07, 0.17), r.uniform(-0.9, 0.9))
    for t0, dd, sens in [(1.5, 3.0, 1), (7.2, 3.4, -1)]:           # chariot qui passe
        te = tt(dd)
        env = np.sin(np.pi * te / dd) ** 1.2
        roul = lp(r.standard_normal(len(te)), 130) * env * 1.4
        cl = np.zeros(len(te))
        for kk in range(int(dd * 7)):
            poser(cl, P.clic_bois(r, 600, 1400, 0.015, 0.05), kk / 7 + r.uniform(0, 0.03), 0.15 * np.sin(np.pi * kk / (dd * 7)))
        pan = np.linspace(-0.8 * sens, 0.8 * sens, len(te))
        chariot = nrm(roul) + cl * 2.0
        gl, gr = (np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))
        poser(L, chariot * gl, t0, 0.28)
        poser(R, chariot * gr, t0, 0.28)
    for k in range(7):
        poser_st(L, R, PK.sabot(r, 1.0, 0.8), r.uniform(0, D - 0.4), r.uniform(0.07, 0.16), r.uniform(-0.8, 0.8))
    for t0 in (2.3, 2.75, 3.1):
        poser_st(L, R, cloche(1900, 0.5, 0.06, r, ((1.0, 1.0, 1.0), (2.4, 0.4, 0.5), (3.7, 0.2, 0.3))), t0 + 4.4, 0.05, 0.6)
    for k in range(3):
        poser_st(L, R, cloche(3100, 0.35, 0.05, r, ((1.0, 1.0, 1.0), (2.3, 0.4, 0.5))), r.uniform(0.5, D - 1), 0.025, r.uniform(-0.8, 0.8))
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(5430 + c)
        buf += lp(rc.standard_normal(n), 260) * (0.4 + 0.6 * lent(D, 0.3, 5435 + c)) * 0.14
    return boucler(reverb(st(L, R), I["loin"], 0.28)[:n], 0.8)


def s_lac_clapotis(d=8.0):
    """Le lac Michigan qui clapote au ras des rues (boucle de 8 s) : petites vagues paresseuses sur la vase, gouttes, gargouillis,
    roseaux qui frissonnent. Doux, large. Pour S02 (fond)."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        r = np.random.default_rng(5501 + c)
        buf += bp(r.standard_normal(n), 120, 700) * (0.3 + 0.7 * lent(D, 0.4, 5510 + c)) * 0.22
        t0 = r.uniform(0, 0.3)
        while t0 < D:
            dl = r.uniform(0.22, 0.5)
            tl = tt(dl)
            e = np.sin(np.pi * tl / dl) ** 1.5
            fc = r.uniform(250, 800)
            x = bp(r.standard_normal(len(tl)), fc * 0.7, fc * 1.6) * e
            poser(buf, x, t0, r.uniform(0.4, 1.0))
            t0 += r.exponential(0.5) + 0.15
        t0 = r.uniform(0.2, 1.0)
        while t0 < D:
            poser(buf, P.goutte(r, r.uniform(380, 820), 0.014, 0.9, 0.05), t0, r.uniform(0.05, 0.16))
            t0 += r.exponential(0.8) + 0.15
        buf += hp(r.standard_normal(n), 3200) * (0.3 + 0.7 * lent(D, 0.5, 5520 + c)) * grain(r, n, 0.55, 300) * 0.045
    return boucler(reverb(st(L, R), I["air"], 0.12)[:n], 0.6)


def mouette(r, d=0.45, f0=1100.0, g=1.0):
    """Un cri de mouette (« kyow ») : hauteur qui monte puis retombe, voix rauque, formants clairs."""
    t = tt(d)
    p = t / d
    f = f0 * (1 + 0.45 * np.sin(np.pi * p ** 0.7)) * (1 - 0.25 * p) * (1 + 0.02 * np.sin(2 * np.pi * 9 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    src = np.zeros(len(t))
    for k in range(1, 11):
        src += np.sin(k * ph) / k
    src *= 1 + 0.3 * np.sin(2 * np.pi * 60 * t)
    y = reso(src, 1700, 4) + 0.7 * reso(src, 3300, 5) + 0.35 * reso(src, 900, 4)
    y += 0.15 * bp(r.standard_normal(len(t)), 1500, 6000)
    return nrm(y) * np.sin(np.pi * np.clip(p, 0, 1)) ** 0.5 * g


def s_vent_mouettes(d=12.0):
    """Vent du lac et mouettes (boucle de 12 s) : souffle humide en rafales, un sifflement dans les haubans, quatre mouettes
    qui crient au loin (« kyow-kyow-kyaaa »). Pour S02 (fond de plan large)."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(5601)
    y = P.vent(D, 5602, souffle_fc=620, sifflets=((420, 560, 0.18),), sable=0.0, rafales=0.3)
    L, R = y[:, 0].copy(), y[:, 1].copy()
    for t0, pan in [(1.2, -0.6), (4.8, 0.5), (7.4, -0.3), (9.9, 0.7)]:
        nb = int(r.integers(2, 4))
        tm = t0
        for k in range(nb):
            dd = r.uniform(0.28, 0.4) if k < nb - 1 else r.uniform(0.6, 0.8)
            poser_st(L, R, lp(mouette(r, dd, r.uniform(950, 1250)), 4200), tm, 0.2, pan)
            tm += dd * 0.85 + r.uniform(0.04, 0.12)
    return boucler(reverb(st(L, R), I["loin"], 0.3)[:n], 0.8)


def s_brume_inquietante(d=12.0):
    """Brume du choléra (S04, boucle de 12 s) : nappe très grave et désaccordée (55 et 58 Hz qui battent), seconde mineure et
    triton dans le médium, souffle de brume qui respire, un glas lointain. Inquiétant, jamais agressif, aucune mélodie."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = np.random.default_rng(5701 + c)
        grave = np.sin(2 * np.pi * (55 + 0.3 * c) * t) + 0.5 * np.sin(2 * np.pi * (58.3 + 0.2 * c) * t + 1) + 0.45 * np.sin(2 * np.pi * 110 * t) + 0.3 * np.sin(2 * np.pi * 116.6 * t + 2)
        grave *= 0.75 + 0.25 * np.sin(2 * np.pi * (1 / 6.0) * t + c)
        pad = np.zeros(n)
        for f, a in [(220.0, 1.0), (233.1, 0.9), (311.1, 0.6)]:
            for k in range(1, 9):
                pad += a * np.sin(2 * np.pi * f * k * (1 + 0.001 * c) * t + k * 1.3 + c) / k
        pad = lp(pad, 520, 2) * (0.5 + 0.5 * lent(D, 0.18, 5710 + c)) * 0.22
        brume = bp(rc.standard_normal(n), 200, 900) * (0.4 + 0.6 * lent(D, 0.35, 5715 + c)) * 0.18
        out.append(0.28 * grave + pad + brume)
    L, R = out
    r = np.random.default_rng(5720)
    poser_st(L, R, fondu(cloche(110.0, 4.0, 1.4, r, ((1.0, 1.0, 1.0), (2.0, 0.3, 0.6), (2.76, 0.2, 0.3))), 0.002, 0.6), 4.0, 0.22, -0.4)
    return boucler(reverb(st(L, R), I["salle"], 0.3)[:n], 0.8)


def s_mouches_bourdon(d=7.0):
    """Mouches qui bourdonnent autour de la flaque (S04, boucle de 7 s, DISCRÈT) : trois mouches qui passent et repassent, bourdonnement
    de 150 à 260 Hz qui vibre, sifflement d'ailes, une qui se pose un instant."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    L, R = np.zeros(n), np.zeros(n)
    r = np.random.default_rng(5801)
    for k in range(3):
        f0 = r.uniform(150, 260)
        ff = f0 * (1 + 0.08 * lent(D, 2.5, 5810 + k) + 0.03 * np.sin(2 * np.pi * r.uniform(3, 7) * t))
        ph = 2 * np.pi * np.cumsum(ff) / SR
        buzz = sum(np.sin(j * ph + j) / j ** 0.8 for j in range(1, 9))
        buzz *= 1 + 0.5 * np.sin(2 * np.pi * (ff * 0.5).cumsum() / SR)
        ailes = bp(r.standard_normal(n), 1800, 4500) * 0.2
        env = (lent(D, 0.5, 5820 + k) ** 2.2) * (0.4 + 0.6 * lent(D, 1.5, 5830 + k))
        pan = np.cos(2 * np.pi * (0.2 + 0.1 * k) * t + k * 2)
        s = (nrm(buzz) + ailes) * env
        L += s * (0.5 - 0.5 * pan) * 0.55
        R += s * (0.5 + 0.5 * pan) * 0.55
    return boucler(reverb(st(L, R), I["air"], 0.1)[:n], 0.6)


# =====================================================================================================
# 7. Terre et sol (S05)
# =====================================================================================================
def s_terre_pelletee(graine, d=0.9):
    """Une pelletée de terre qui tombe sur la conduite (S05) : chuintement de terre qui glisse (0-0,35 s), mottes qui roulent (0,1-0,4 s),
    « pof » sourd à 0,18 s. Impact (« pof ») à 0,18 s."""
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    x = nrm(bp(r.standard_normal(n), 400, 3500) * grain(r, n, 0.45, 800) * env_exp(t, 0.01, 0.12)) * 0.8
    for k in range(5):
        poser(x, nrm(modes_amortis(r, tt(0.1), [(r.uniform(90, 250), 1.0, 0.025), (r.uniform(400, 800), 0.4, 0.015)], flou=0.5)), r.uniform(0.1, 0.45), r.uniform(0.15, 0.4))
    pof = nrm(lp(r.standard_normal(n), 420) * env_exp(t, 0.004, 0.07)) + 0.6 * nrm(sinus_glisse(70 + 40 * np.exp(-t / 0.03)) * env_exp(t, 0.003, 0.09))
    y = np.zeros(n)
    poser(y, pof, 0.18, 1.0)
    x = x + y
    return finir(nrm(x), 0.003, 0.2, irs()["air"], 0.07)


def s_terre_pelletees(d=3.4):
    """Cinq pelletées de terre sur la conduite (S05 « les recouvrir de terre »), espacées à 0,0 / 0,6 / 1,15 / 1,8 / 2,35 s, de plus
    en plus nombreuses puis le dernier tas qui s'écroule (2,5 s). Chaque « pof » tombe 0,18 s après son départ."""
    n = int(round(d * SR))
    x = np.zeros((n, 2))
    for k, (t0, gr) in enumerate([(0.0, 1.0), (0.6, 0.9), (1.15, 1.0), (1.8, 0.85), (2.35, 1.0)]):
        s = s_terre_pelletee(6100 + k)
        poser(x[:, 0], s[:, 0], t0, gr)
        poser(x[:, 1], s[:, 1], t0, gr)
    r = np.random.default_rng(6120)
    t2 = tt(0.9)
    poser(x[:, 0], lp(r.standard_normal(len(t2)), 500) * np.sin(np.pi * t2 / 0.9) ** 1.5 * 0.5, 2.5, 1.0)
    poser(x[:, 1], lp(r.standard_normal(len(t2)), 500) * np.sin(np.pi * t2 / 0.9) ** 1.5 * 0.5, 2.5, 1.0)
    return fondu(x / (np.abs(x).max() + 1e-9), 0.002, 0.3)


def s_rue_monte(d=3.0):
    """La rue monte sous l'effet du remblai (S05 « la rue monte ») : grondement sourd qui enfle (0-1,8 s), terre qui glisse et
    cailloux qui roulent, plaintes de bois, tassement final (2,0 s)."""
    I = irs()
    r = np.random.default_rng(6201)
    n = int(round(d * SR))
    t = tt(d)
    sw = np.sin(np.pi * np.clip(t / 2.2, 0, 1)) ** 1.2 * (t < 2.2)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(6210 + c)
        buf += lp(rc.standard_normal(n), 120) * sw * 1.6
        buf += bp(rc.standard_normal(n), 300, 1800) * grain(rc, n, 0.55, 500) * sw * 0.35
    for k in range(6):
        poser_st(L, R, nrm(modes_amortis(r, tt(0.12), [(r.uniform(120, 300), 1.0, 0.03), (r.uniform(500, 1100), 0.4, 0.02)], flou=0.5)), r.uniform(0.2, 2.0), r.uniform(0.1, 0.25), r.uniform(-0.7, 0.7))
    poser_st(L, R, nrm(P.grincement(r, 1.2, 20, 34, modes=((100, 8, 1.0), (240, 9, 0.8)))), 0.4, 0.2, 0.2)
    te = tt(0.6)
    tas = nrm(lp(r.standard_normal(len(te)), 300) * env_exp(te, 0.01, 0.15)) + 0.6 * nrm(sinus_glisse(55 + 30 * np.exp(-te / 0.05)) * env_exp(te, 0.004, 0.15))
    poser_st(L, R, tas, 2.0, 0.5, 0.0)
    return finir(reverb(st(L, R), I["salle"], 0.14)[:n], 0.1, 0.5)


def s_conduite_posee(d=1.8):
    """La grosse conduite de brique se pose sur l'ancienne rue (S05 « égouts ») : coup sourd lourd (0,0 s), résonance creuse du tube
    (« boum » 180-880 Hz), tintement de briques, sable qui s'égrène. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(6301)
    n = int(round(d * SR))
    t = tt(d)
    thud = sinus_glisse(52 + 50 * np.exp(-t / 0.03)) * env_exp(t, 0.002, 0.3)
    tube = modes_amortis(r, t, [(180, 1.0, 0.16), (420, 0.8, 0.11), (880, 0.5, 0.07), (1500, 0.25, 0.035)], flou=0.4)
    brique = modes_amortis(r, tt(0.3), [(1900, 1.0, 0.012), (3200, 0.6, 0.008), (4800, 0.3, 0.005)], flou=0.6)
    x = 0.5 * nrm(sat(thud)) + 0.9 * nrm(tube) + 0.5 * poc(r, d, 200, 900, 0.08)
    poser(x, nrm(brique), 0.0, 0.4)
    sable = hp(r.standard_normal(n), 2500) * grain(r, n, 0.65, 500) * env_exp(t, 0.03, 0.4)
    x += 0.15 * nrm(sable)
    return finir(nrm(x), 0.0003, 0.4, I["salle"], 0.16)


# =====================================================================================================
# 8. Habillage : tampon du choléra, pop d'étiquette, compteur qui grimpe
# =====================================================================================================
def s_tampon_cholera(d=0.9):
    """Le tampon rouge « CHOLÉRA » : un cran plus lourd et plus sombre que le tampon d'année (coup sourd à 70 Hz, bois à 420 Hz), petit
    glas grave en dessous (164 Hz). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(6401)
    t = tt(d)
    n = len(t)
    sourd = sat(sinus_glisse(70 + 50 * np.exp(-t / 0.018)) * env_exp(t, 0.001, 0.07))
    claque = nrm(bp(r.standard_normal(n), 400, 3200) * env_exp(t, 0.0003, 0.006))
    bois = nrm(modes_amortis(r, t, [(420, 1.0, 0.03), (980, 0.6, 0.018), (1900, 0.3, 0.008)], flou=0.5))
    x = 0.5 * nrm(sourd) + 0.7 * poc(r, d, 250, 1100, 0.03) + 0.8 * claque + 0.8 * bois
    poser(x, bois, 0.08, 0.15)
    x = nrm(x) + 0.18 * nrm(cloche(164.0, d, 0.5, r, ((1.0, 1.0, 1.0), (2.76, 0.25, 0.5))))
    return finir(nrm(x), 0.0003, 0.25, I["air"], 0.12)


def s_pop_etiquette(graine, f):
    """Pop d'étiquette qui se pose (S05 « ÉGOUT », « ANCIENNE RUE », « NOUVELLE RUE ») : bulle ronde et élastique, léger « tic » d'épingle.
    Trois hauteurs qui montent : do5, mi5, sol5."""
    I = irs()
    r = np.random.default_rng(graine)
    x = W.pop_core(r, f, 0.5)
    tk = tt(0.02)
    x[: len(tk)] += 0.25 * nrm(bp(r.standard_normal(len(tk)), 2500, 8000) * env_exp(tk, 0.0002, 0.003))
    return finir(nrm(x), 0.0004, 0.15, I["studio"], 0.1)


def tics_climat(d, r0, r1, f_a, f_b, graine, finale):
    I = irs()
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    x = np.zeros(n)
    t0, i = 0.0, 0
    while t0 < d - 0.05:
        p = t0 / d
        f1 = (f_a + (f_b - f_a) * p) * (1 if i % 2 == 0 else 0.9)
        poser(x, nrm(P.clic_bois(r, f1 * r.uniform(0.98, 1.02), f1 * 2.1, 0.006, 0.03)), t0, (0.5 + 0.5 * p) * r.uniform(0.85, 1.0))
        t0 += 1 / (r0 + (r1 - r0) * p ** 1.1)
        i += 1
    if finale:
        poser(x, nrm(modes_amortis(r, tt(0.05), [(1900, 1.0, 0.012), (3400, 0.6, 0.007)], flou=0.8)), d - 0.04, 1.4)
    return fondu(reverb(x, I["studio"], 0.1)[:n], 0.001, 0.003)


def s_compteur_grimpe(d):
    """Le compteur grimpe à toute vitesse (« 6 000 VÉRINS », « 600 OUVRIERS ») : tics secs de 20 à 48 par seconde dont la hauteur monte, un
    « tak » de verrouillage marqué sur le tout dernier instant : caler la FIN du fichier sur l'arrivée du chiffre."""
    return tics_climat(d, 20, 48, 2000, 3600, 6501, True)


def s_whoosh_saut(d=0.9):
    """Le saut de l'immeuble d'un cran dans le plan large (S09, « monte d'un bloc ») : souffle ascendant doux avec fin sur un coup
    sourd de poutre qui se cale (0,55 s)."""
    I = irs()
    r = np.random.default_rng(6601)
    D = d

    def g(tm, f):
        p = np.clip(tm / 0.55, 0, 1)
        fc = 160 * (1300 / 160) ** p
        return (tm < 0.55) * p ** 1.4 * np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2)
    y = mono_st(nrm(bruit_forme(D, g, 6602)))
    tb = tt(0.4)
    coup = nrm(modes_amortis(r, tb, [(110, 1.0, 0.08), (230, 0.7, 0.05), (520, 0.4, 0.03)], flou=0.5)) + 0.7 * nrm(sinus_glisse(55 + 45 * np.exp(-tb / 0.03)) * env_exp(tb, 0.003, 0.12))
    poser(y[:, 0], coup, 0.55, 0.7)
    poser(y[:, 1], coup, 0.55, 0.7)
    return fondu(reverb(y, I["air"], 0.1)[: int(D * SR)], 0.01, 0.2)


# =====================================================================================================
# 9. Catalogue
# =====================================================================================================
REUTILISES = ["tampon_claque", "question_pop", "mondo_apparait", "whoosh_coupe_a", "whoosh_coupe_b", "whoosh_recul",
              "tic_compteur_a", "tic_compteur_b", "tics_roulement", "tics_roulement_court", "ding_compteur"]
PLANS_REUTILISES = {
    "tampon_claque": "S01 tampon « 1861 » (image 20-30 environ, voir CUES) ; tout coup de tampon sec",
    "question_pop": "S02 le grand « ? » de Mondo (caler 0,0 s sur l'apparition du « ? »)",
    "mondo_apparait": "S02, S05, S10 : l'entrée de Mondo (les trois moments ; pop à 0,26 s)",
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04, S05->S06, S07->S08, S09->S10 (arrivée à 0,34 s)",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S06->S07, S08->S09 (arrivée à 0,42 s)",
    "whoosh_recul": "S01 contre-plongée qui monte avec l'hôtel ; S09 recul sur l'îlot si besoin (sommet à 1,3 s)",
    "tic_compteur_a": "S07 « 6 000 VÉRINS », S08 « 600 OUVRIERS », S09 « JOUR 1 → 5 » : un tic par palier",
    "tic_compteur_b": "S07, S08, S09 (alterner avec a)",
    "tics_roulement": "S07 le compteur « 6 000 » qui roule (caler la FIN sur ding_compteur)",
    "tics_roulement_court": "S08 « 600 OUVRIERS » (caler la FIN sur ding_compteur)",
    "ding_compteur": "S07 « 6 000 VÉRINS » arrivé ; S08 « 600 » arrivé",
}


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        # --- le leitmotiv : le cliquet du vérin ---
        "cliquet_verin_a": (lambda: s_cliquet_verin(7011, 0.94), "LEITMOTIV : UN cran de cliquet de vérin à vis, net et métallique : « tik » aigu à 0,0 s puis « tak » 14 ms plus tard, corps de fonte, anneau (0,3 s). Prise a, la plus grave. Alterner a / b / c.", "S01 vérins sous l'hôtel qui montent ; S07 chaque vérin posé ; S08 le tour d'UN ouvrier ; S09 ; S10 le dernier cran", "leitmotiv", {"repere_s": {"tik": 0.0, "tak": 0.0145}}),
        "cliquet_verin_b": (lambda: s_cliquet_verin(7012, 1.0), "LEITMOTIV : cran de cliquet, prise b (médium).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"tik": 0.0, "tak": 0.0145}}),
        "cliquet_verin_c": (lambda: s_cliquet_verin(7013, 1.08), "LEITMOTIV : cran de cliquet, prise c (la plus claire).", "idem (alterner a / b / c)", "leitmotiv", {"repere_s": {"tik": 0.0, "tak": 0.0145}}),
        "cliquets_rafale": (s_cliquets_rafale, "LA RAFALE de S08 : ~150 cliquets à quelques ms les uns des autres, « clac » collectif à 0,2 s, retardataires jusqu'à 0,8 s, coup sourd de l'immeuble qui monte d'un cran (0,21 s), poutres qui gémissent, poussière (1,8 s).", "S08 sur « tour » (caler 0,2 s sur le geste de toute la rangée ; l'immeuble monte à 0,21 s)", "leitmotiv", {"repere_s": {"clac": 0.2, "thump": 0.21}}),
        "verin_glisse": (s_verin_glisse, "Un vérin glissé sous la poutre : fonte qui racle le bois (0,0-0,45 s), « tok » du calage (0,5 s), un cran d'essai (0,66 s) (0,9 s).", "S07 chaque ouvrier à genoux qui glisse son vérin ; la rangée du travelling (un par ouvrier, décalés)", "bruitage", {"repere_s": {"tok": 0.5, "cliquet": 0.66}}),
        # --- chantier ---
        "sifflet_contremaitre": (s_sifflet_contremaitre, "Coup de sifflet de contremaître (sifflet à bille 2,85 kHz) : prise d'air (0,05 s), coup net à 0,12 s qui tient jusqu'à 1,0 s, écho de rue (1,6 s).", "S08 sur « sifflet » (caler 0,12 s sur la bouche gonflée qui souffle)", "bruitage", {"repere_s": {"debut": 0.12, "fin": 1.0}}),
        "sifflet_court": (s_sifflet_court, "Coup de sifflet bref (0,7 s) : début à 0,08 s, fin à 0,42 s.", "S08 coup de rappel si besoin ; S07 contremaître qui fait signe", "bruitage", {"repere_s": {"debut": 0.08}}),
        "poutre_grince": (s_poutre_grince, "Une grosse poutre qui gémit sous la charge : grincement de bois qui s'accélère un peu, deux claquements de fibres (0,9 et 1,6 s) (2,6 s).", "S01 sous l'hôtel ; S07 la poutre qui prend le poids ; S09", "bruitage", {"repere_s": {"craquements": [0.9, 1.6]}}),
        "craquement_monte": (s_craquement_monte, "Le bois monte vers la rupture : craquements de plus en plus serrés (0-2,3 s), gémissement qui se tend, GRAND craquement à 2,4 s, éclats qui retombent (3,2 s).", "S01 l'hôtel qui décolle (caler 2,4 s sur la fente qui s'ouvre) ; S07 la poutre qui prend le poids", "bruitage", {"repere_s": {"craque": 2.4}}),
        "immeuble_monte": (s_immeuble_monte, "L'immeuble monte : grondement grave tenu qui enfle (0-2,5 s), gémissements de poutres, crans de vérins épars, poussière (6,0 s, pas une boucle).", "S01 tout le plan de l'hôtel (début à l'image 0) ; S09 l'îlot de Lake Street qui monte (fond)", "bruitage", {}),
        "ambiance_verins": (s_ambiance_verins, "Chantier de vérins : cliquets épars de dizaines d'ouvriers au loin, maillets, voix étouffées, poutre qui gémit, foule. Boucle de 10 s.", "S07, S08 (avant le sifflet), S09 (fond)", "ambiance", B_),
        # --- boue ---
        "boue_succion": (s_boue_succion, "La boue lâche sa proie : « chlorp » qui monte (0-0,55 s), bulles qui éclatent, « ploc » final à 0,62 s (1,4 s). Très grave.", "S03 la botte de l'homme / le sabot de la mule qu'on retire", "bruitage", {"repere_s": {"ploc": 0.62}}),
        "pas_boue_a": (lambda: s_pas_boue(7101), "Un pas lourd dans la boue : « splat » mou et coup sourd à 0,0 s, bulles, succion quand le pied se retire (0,3-0,65 s) (0,85 s). Prise a.", "S03 l'homme à la pancarte qui marche ; S06 les deux ouvriers qui portent le rondin (alterner a / b)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pas_boue_b": (lambda: s_pas_boue(7102), "Un pas dans la boue, prise b.", "S03, S06 (alterner)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pancarte_ploc": (s_pancarte_ploc, "La pancarte « PAS DE FOND » plantée dans la boue : « ploc » de bulle, coup de bois sur le piquet, coup sourd, éclaboussure et gouttes qui retombent, la planche vibre (1,25 s). Impact à 0,0 s.", "S03 sur « pancartes » / « pas de fond » (caler 0,0 s sur le piquet qui s'enfonce)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "eclaboussure_boue": (s_eclaboussure_boue, "Éclaboussure de boue épaisse : paquet lancé (0,0 s), bulles, plaques qui retombent (0,2-0,95 s) (1,1 s).", "S03 la roue de la charrette qui cale, la mule qui se débat ; S06", "bruitage", {"repere_s": {"impact": 0.0}}),
        "mule_souffle": (s_mule_souffle, "La mule souffle par les naseaux, blasée : « pfffrrr » à vibration de lèvres (0-1,0 s), grondement de gorge, deux gouttes « ptt » (1,2 et 1,34 s) (1,9 s).", "S03 la mule regarde la caméra, blasée (caler 0,0 s sur le regard) ; S06 la mule qui tire", "bruitage", {"repere_s": {"debut": 0.0}}),
        "mule_braiment": (s_mule_braiment, "Le braiment comique de la mule : inspiration rauque, « hiii » qui monte en saccades (0,28 s), « hawn » qui retombe (0,78 s), puis un deuxième « hi-han » plus las (1,5 s et 1,88 s) (2,6 s).", "S03 gag de la mule embourbée (après le ploc) ; S06 la mule qui proteste (gain bas)", "bruitage", {"repere_s": {"hee": 0.28, "haw": 0.78, "hee2": 1.5, "haw2": 1.88}}),
        "mule_patauge": (s_mule_patauge, "La mule enfoncée se débat : quatre efforts (« hnn » + clapotis + succion qui n'aboutit pas à 0,0 / 0,6 / 1,2 / 1,85 s), harnais et brancard qui craquent, grelot (2,6 s).", "S03 plan de la mule embourbée (début du plan)", "bruitage", {"repere_s": {"efforts": [0.0, 0.6, 1.2, 1.85]}}),
        "rondins_roulent": (s_rondins_roulent, "Les rondins roulent sous la maison dans la boue : roulement grave et mouillé, un « poum » à chaque tour (~2,2 par seconde), chuintement de boue, coups de bois. Boucle de 4 s.", "S06 pendant que la maison avance (fond du plan)", "ambiance", B_),
        "charpente_grince": (s_charpente_grince, "La charpente de la maison qui travaille en avançant : trois gémissements de poutres (0,05 / 1,0 / 2,0 s) avec leur claquement d'assemblage, un clou qui couine (3,2 s).", "S06 la maison qui démarre et avance", "bruitage", {"repere_s": {"gemissements": [0.05, 1.0, 2.0]}}),
        "rondin_pose": (s_rondin_pose, "Un rondin qu'on laisse tomber devant la maison : choc de bois creux et coup sourd à 0,0 s, clapotis, il roule un peu (1,0 s). Impact à 0,0 s.", "S06 les deux ouvriers posent le rondin à l'avant (caler 0,0 s sur le poser)", "bruitage", {"repere_s": {"impact": 0.0}}),
        # --- hôtel et maison ---
        "tasse_the": (s_tasse_the, "Tasse de thé reposée sur sa soucoupe : « tink » de porcelaine à 0,0 s et son second contact à 0,045 s, cliquetis qui se calme, cuillère qui tinte à 0,55 s (1,35 s). Rien ne tremble.", "S01 sur « clients » : le client repose sa tasse ; S10 le client sort avec sa tasse (gain bas)", "bruitage", {"repere_s": {"tink": 0.0, "cuillere": 0.55}}),
        "vaisselle_couverts": (s_vaisselle_couverts, "Repas de famille : fourchette sur assiette, couteau qui racle, verre qui tinte, assiette posée, cuillère dans le bol, discrets et espacés. Boucle de 6 s.", "S06 la famille dîne derrière la fenêtre (très bas) ; S01 la chambre du client (encore plus bas)", "ambiance", B_),
        "coucou_enfant": (s_coucou_enfant, "Coucou de l'enfant : souffle d'un bras qui s'agite, couinement de jouet qui monte (« hé ! », 0,08 s), deux notes de clochette sol6 (0,16 s) et do7 (0,3 s) (1,1 s). Aucune voix humaine.", "S06 sur « habitants » (caler 0,16 s sur la main levée à la fenêtre)", "bruitage", {"repere_s": {"he": 0.08, "cloche1": 0.16, "cloche2": 0.3}}),
        "pas_escalier_bois": (s_pas_escalier_bois, "Trois pas sur un escalier de planches : « tok » creux de bois à 0,0 / 0,42 / 0,84 s, la planche qui plie au deuxième (1,5 s).", "S09 clients sur les escaliers provisoires ; S10 le client sur le perron", "bruitage", {"repere_s": {"pas": [0.0, 0.42, 0.84]}}),
        "gratte_tete": (s_gratte_tete, "Le client perplexe se gratte la tête sous son chapeau : quatre grattements de feutre (0,0-0,6 s) puis un « hmm ? » de flûte à coulisse qui monte (0,7-1,4 s) (1,7 s).", "S10 fin : il regarde l'escalier et se gratte la tête (sur « raide » ou « jour »)", "bruitage", {"repere_s": {"grattements": [0.0, 0.17, 0.33, 0.49], "hmm": 0.7}}),
        "mondo_rit": (s_mondo_rit, "Mondo rit en se tenant le ventre : rafale de notes de marimba aiguës qui rebondissent, de plus en plus serrées et basses (1,45 s). Rire de jouet, pas de voix.", "S10 queue du plan (Mondo qui rit, avant la fin de marque)", "bruitage", {"repere_s": {"debut": 0.0}}),
        # --- ambiances ---
        "rue_1860": (s_rue_1860, "Rumeur de rue de Chicago en 1860 : voix étouffées de marché qu'on ne comprend pas, roues cerclées de fer, sabots, forgeron au loin (3 coups vers 6,7 s), grelots. Boucle de 12 s.", "S03, S06, S09 (fond, très bas)", "ambiance", B_),
        "lac_clapotis": (s_lac_clapotis, "Le lac Michigan qui clapote au ras des rues : vaguelettes paresseuses, gouttes, gargouillis, roseaux. Boucle de 8 s.", "S02 (fond du plan large)", "ambiance", B_),
        "vent_mouettes": (s_vent_mouettes, "Vent du lac et quatre mouettes qui crient au loin (« kyow-kyow-kyaaa » vers 1,2 / 4,8 / 7,4 / 9,9 s). Boucle de 12 s.", "S02 (fond du plan large), S01 (très bas)", "ambiance", B_),
        "brume_inquietante": (s_brume_inquietante, "Brume du choléra : nappe très grave désaccordée (55 et 58 Hz qui battent), seconde mineure et triton, souffle qui respire, glas lointain (4,0 s). Boucle de 12 s.", "S04 tout le plan (fond ; tenir jusqu'à la coupe S04 -> S05)", "ambiance", B_),
        "mouches_bourdon": (s_mouches_bourdon, "Trois mouches qui bourdonnent autour de la flaque verte, discrètes. Boucle de 7 s.", "S04 (très bas)", "ambiance", B_),
        # --- terre et sol ---
        "terre_pelletee_a": (lambda: s_terre_pelletee(7201), "Une pelletée de terre sur la conduite : chuintement (0-0,35 s), mottes, « pof » sourd à 0,18 s (0,9 s). Prise a.", "S05 chaque pelletée (« terre ») ; alterner a / b", "bruitage", {"repere_s": {"pof": 0.18}}),
        "terre_pelletee_b": (lambda: s_terre_pelletee(7202), "Une pelletée de terre, prise b.", "S05 (alterner)", "bruitage", {"repere_s": {"pof": 0.18}}),
        "terre_pelletees": (s_terre_pelletees, "Cinq pelletées de terre de suite (départs 0,0 / 0,6 / 1,15 / 1,8 / 2,35 s), tas qui s'écroule à 2,5 s (3,4 s). Les « pof » tombent à 0,18 / 0,78 / 1,33 / 1,98 / 2,53 s.", "S05 sur « les recouvrir de terre » (caler 0,0 s ~0,2 s avant « terre »)", "bruitage", {"repere_s": {"pof": [0.18, 0.78, 1.33, 1.98, 2.53]}}),
        "rue_monte": (s_rue_monte, "La rue monte avec le remblai : grondement sourd qui enfle (0-1,8 s), terre qui glisse, cailloux, plainte de bois, tassement à 2,0 s (3,0 s).", "S05 sur « terre » à « remonter » (la rue qui monte de 1,8 m)", "bruitage", {"repere_s": {"sommet": 1.8, "tassement": 2.0}}),
        "conduite_posee": (s_conduite_posee, "La grosse conduite de brique se pose : coup sourd lourd à 0,0 s, résonance creuse du tube, tintement de briques, sable (1,8 s). Impact à 0,0 s.", "S05 sur « égouts » (caler 0,0 s sur la pose de la conduite)", "bruitage", {"repere_s": {"impact": 0.0}}),
        # --- habillage ---
        "tampon_cholera": (s_tampon_cholera, "Le tampon rouge « CHOLÉRA » : plus lourd et plus sombre que le tampon d'année, petit glas en dessous (0,9 s). Impact à 0,0 s.", "S04 le tampon « CHOLÉRA » (caler 0,0 s sur la pose ; vers « choléra »)", "habillage", {"repere_s": {"impact": 0.0}}),
        "pop_etiquette_a": (lambda: s_pop_etiquette(7301, 523.3), "Pop d'étiquette qui se pose : bulle ronde et élastique + « tic » d'épingle (0,5 s). Prise a (do5).", "S05 étiquette « ÉGOUT »", "habillage", {"repere_s": {"pop": 0.006}}),
        "pop_etiquette_b": (lambda: s_pop_etiquette(7302, 659.3), "Pop d'étiquette, prise b (mi5).", "S05 étiquette « ANCIENNE RUE »", "habillage", {"repere_s": {"pop": 0.006}}),
        "pop_etiquette_c": (lambda: s_pop_etiquette(7303, 784.0), "Pop d'étiquette, prise c (sol5).", "S05 étiquette « NOUVELLE RUE »", "habillage", {"repere_s": {"pop": 0.006}}),
        "compteur_grimpe": (lambda: s_compteur_grimpe(1.8), "Le compteur grimpe à toute vitesse : tics secs de 20 à 48 par seconde dont la hauteur monte, « tak » de verrouillage sur le tout dernier instant (1,8 s). CALER LA FIN sur l'arrivée du chiffre.", "S07 « 6 000 VÉRINS » ; S08 « 600 OUVRIERS » (version courte) ; S09 « JOUR 1 → 5 »", "habillage", {"repere_s": {"fin": 1.8}}),
        "compteur_grimpe_court": (lambda: s_compteur_grimpe(1.0), "La même version courte (1,0 s), fin NETTE : caler la FIN sur l'arrivée du chiffre.", "S08 « 600 OUVRIERS » ; S09 « 1,40 M »", "habillage", {"repere_s": {"fin": 1.0}}),
        "whoosh_saut": (s_whoosh_saut, "L'immeuble monte d'un cran dans le plan large : souffle ascendant doux (0-0,55 s) qui finit sur un coup sourd de poutre qui se cale à 0,55 s (0,9 s).", "S09 l'îlot de Lake Street qui monte d'un bloc ; S01 l'hôtel", "habillage", {"repere_s": {"cale": 0.55}}),
    }
    ancien = PS.catalogue(M)
    for nom in REUTILISES:
        fn, desc, plans, categorie, extra = ancien[nom]
        cat[nom] = (fn, desc + " (repris des vidéos précédentes)", PLANS_REUTILISES.get(nom, plans), categorie, extra)
    return cat


GROUPES = [("cliquet_verin_a", "cliquet_verin_b", "cliquet_verin_c"), ("pas_boue_a", "pas_boue_b"), ("pop_etiquette_a", "pop_etiquette_b", "pop_etiquette_c"),
           ("terre_pelletee_a", "terre_pelletee_b"), ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b")]


# =====================================================================================================
# 10. La musique : piano de saloon et banjo des années 1860, tempo vif de chantier
# =====================================================================================================
_PIANOS = {}


def i_piano(f, vel, dur, r):
    """Piano de saloon (honky-tonk) : trois cordes par note à peine désaccordées (±8 cents), partiels légèrement inharmoniques,
    attaque de marteau, résonance métallique de la table, étouffoir à la fin de la note. Brillant, un peu aigre."""
    cle = (round(f, 1), int(round(vel * 10)), int(round(dur * 20)))
    if cle in _PIANOS:
        return _PIANOS[cle]
    d = float(np.clip(dur + 0.3, 0.35, 2.6))
    t = tt(d)
    N = int(min(34, 9000 / f))
    k = np.arange(1, N + 1)[:, None]
    B = 0.0004 * (f / 262.0) ** 1.2
    fk = f * k * np.sqrt(1 + B * k ** 2)
    amp = (np.abs(np.sin(np.pi * k * 0.14)) + 0.18) / k ** 0.85 / (1 + (k * f / (2200 + 4200 * vel)) ** 2)
    tau = np.clip(1.5 * (262.0 / f) ** 0.6, 0.15, 2.4) / (1 + k * f / 1000.0)
    y = np.zeros(len(t))
    for det in (-0.0050, 0.0, 0.0046):
        ph = r.random((N, 1)) * 2 * np.pi
        y += (amp * np.sin(2 * np.pi * fk * (1 + det) * t[None, :] + ph) * np.exp(-t[None, :] / tau)).sum(0)
    y = nrm(y) * (1 - np.exp(-t / 0.0012))
    y = y + 0.3 * nrm(reso(y, 2400, 2.5)) + 0.25 * nrm(reso(y, 1150, 3))
    marteau = bp(r.standard_normal(len(t)), 800, 4800) * env_exp(t, 0.0003, 0.006)
    y = nrm(y) + 0.22 * vel * nrm(marteau)
    y *= np.clip((dur + 0.14 - t) / 0.14, 0, 1)
    y = fondu(nrm(y) * vel ** 1.1, 0.0002, 0.03)
    _PIANOS[cle] = y
    return y


def i_banjo(f, vel, r):
    """Banjo : corde pincée près du chevalet (attaque qui « twange » vers le bas), peau tendue qui répond (500 et 1150 Hz : le
    « bonk » nasillard), clic du médiator, extinction rapide. Brillant, sec, entraînant."""
    d = float(np.clip(0.3 + 55 / f, 0.35, 0.9))
    t = tt(d)
    fm = f * (1 + 0.010 * np.exp(-t / 0.015))
    N = int(min(28, 9000 / f))
    k = np.arange(1, N + 1)[:, None]
    amp = np.abs(np.sin(np.pi * k * 0.12)) / k ** 0.75 / (1 + (k * f / (3500 + 2500 * vel)) ** 2)
    tau0 = float(np.clip(0.45 * (294.0 / f) ** 0.5, 0.12, 0.6))
    tauk = tau0 / (1 + k * f / 1500.0)
    base = 2 * np.pi * np.cumsum(fm) / SR
    ph = r.random((N, 1)) * 2 * np.pi
    y = (amp * np.sin(k * base[None, :] + ph) * np.exp(-t[None, :] / tauk)).sum(0)
    y = nrm(y)
    peau = 0.6 * reso(y, 520, 3) + 0.5 * reso(y, 1150, 3) + 0.4 * reso(y, 2900, 2.5)
    y = nrm(0.5 * y + peau)
    y += 0.3 * bp(r.standard_normal(len(t)), 1500, 7000) * env_exp(t, 0.0002, 0.003)
    return fondu(nrm(y) * vel ** 1.1, 0.0003, 0.05)


def i_wah(f_a, f_b, d, r, vel=0.8):
    """Trombone à sourdine qui glisse (« wah-wah-waaah ») : dents de scie à bande limitée dont la hauteur glisse de f_a à f_b et dont le
    filtre s'ouvre et se ferme comme une sourdine, vibrato lent. Le trait comique."""
    t = tt(d)
    p = t / d
    f = f_a * (f_b / f_a) ** (p ** 0.9) * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.3, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    fc = 450 + 1500 * (0.5 - 0.5 * np.cos(2 * np.pi * 2.4 * p))
    y = np.zeros(len(t))
    for kk in range(1, 25):
        y += np.sin(kk * ph + 0.3 * kk) / kk / np.sqrt(1 + (kk * f / fc) ** 4)
    env = np.clip(t / 0.04, 0, 1) * np.clip((d - t) / 0.08, 0, 1) ** 1.2
    return nrm(y * env) * vel


def coupe(x, dur, rel=0.03):
    return fondu(x[: int(round(dur * SR))], 0.0003, rel)


CH = {   # accord : (basse, quinte basse, main gauche, accord de banjo), notes MIDI en do majeur ; transposé par section
    "C": (36, 43, [55, 60, 64], [60, 64, 67]),
    "C/E": (40, 43, [55, 60, 64], [60, 64, 67]),
    "F": (41, 48, [57, 60, 65], [60, 65, 69]),
    "G": (43, 50, [55, 59, 62], [59, 62, 67]),
    "G7": (43, 50, [53, 59, 62], [59, 62, 65]),
    "Am": (45, 52, [57, 60, 64], [60, 64, 69]),
    "Dm": (38, 45, [57, 62, 65], [62, 65, 69]),
    "E7": (40, 47, [56, 59, 62], [59, 62, 68]),
    "A7": (45, 52, [55, 61, 64], [61, 64, 67]),
    "Fm": (41, 48, [56, 60, 65], [60, 65, 68]),
}
# thème du chantier : (mesure, position en doubles-croches (8 par mesure), note MIDI, durée en doubles-croches)
THEME = [
    (0, 0, 76, 2), (0, 2, 79, 2), (0, 4, 84, 3), (0, 7, 79, 1),
    (1, 0, 76, 2), (1, 2, 79, 2), (1, 4, 84, 4),
    (2, 0, 83, 2), (2, 2, 81, 2), (2, 4, 79, 2), (2, 6, 77, 2),
    (3, 0, 76, 3), (3, 3, 72, 1), (3, 4, 72, 4),
    (4, 0, 81, 2), (4, 2, 84, 2), (4, 4, 89, 3), (4, 7, 84, 1),
    (5, 0, 79, 2), (5, 2, 84, 2), (5, 4, 88, 4),
    (6, 0, 86, 2), (6, 2, 84, 2), (6, 4, 83, 2), (6, 6, 81, 2),
    (7, 0, 79, 3), (7, 3, 76, 1), (7, 4, 72, 4),
]
THEME_ACC = ["C", "C", "G7", "C", "F", "C/E", "G7", "C"]


class Sec:
    """Une section à grille de temps : la durée est découpée en un nombre PAIR de temps de même longueur (mesure à 2 temps), pour que
    les temps forts tombent pile sur les coupes ; le tempo s'écarte au plus de ~10 % du tempo visé."""

    def __init__(self, t0, t1, bpm, tr=0):
        L = t1 - t0
        self.t0, self.t1, self.tr = t0, t1, tr
        self.nb = max(2, 2 * int(round(L / (2 * 60.0 / bpm))))
        self.b = L / self.nb
        self.bpm = round(60.0 / self.b, 1)

    def T(self, beat):
        return self.t0 + beat * self.b


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(8800)
    sections = {}
    info = {"temps_forts": [], "sections": [], "trous": []}
    T_FIN = M.d["fin"]["from"] / FPS
    mot = M.mot
    tr = [0]

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, s=0.004):
        return t0 + float(np.clip(r.normal(0, s), -2.5 * s, 2.5 * s))

    def hv(v, s=0.06):
        return float(np.clip(v * (1 + r.normal(0, s)), 0.05, 1.15))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def piano(S, m, t0, dur, vel, g=0.22, pan=-0.1, envoi=0.18):
        S["melodie"].poser(i_piano(n2f(m + tr[0]), hv(vel), dur, r), hu(t0, 0.003), g, pan, envoi)

    def banjo(S, m, t0, vel, g=0.15, pan=0.22, envoi=0.12):
        S["melodie"].poser(i_banjo(n2f(m + tr[0]), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def strum(S, notes, t0, vel, g=0.12, pan=0.25):
        for j, m in enumerate(notes):
            banjo(S, m, t0 + 0.007 * j, vel * (1 - 0.06 * j), g, pan)

    def basse(S, m, t0, vel, dur, g=0.42):
        S["basse"].poser(coupe(i_basse(n2f(m + tr[0]), hv(vel), dur, r), dur + 0.1, 0.06), hu(t0, 0.003), g, 0.0, 0.03)

    def tronc(S, t0, vel, g=0.16, f0=150.0):
        S["percussions"].poser(P.p_tronc(hv(vel), r, f0), hu(t0), g, 0.0, 0.1)

    def caisse(S, t0, vel, g=0.13, pan=0.1):
        S["percussions"].poser(PK.p_caisse_claire(hv(vel), r), hu(t0, 0.003), g, pan, 0.1)

    def shaker(S, t0, vel, g=0.07, pan=0.3):
        S["percussions"].poser(P.p_shaker(hv(vel), r), hu(t0, 0.003), g, pan, 0.08)

    def wood(S, t0, vel, g=0.1, aigu=False, pan=-0.2):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, pan, 0.12)

    def grosse(S, t0, vel, g=0.18):
        S["percussions"].poser(p_grosse(vel, r), t0, g, 0.0, 0.12)

    def cymbale(S, t0, g=0.1, d=1.8, tau=0.5):
        S["percussions"].poser(p_cymbale(r, d, tau), t0, g, 0.0, 0.2)

    def glock(S, m, t0, vel, g=0.12, pan=0.3):
        S["melodie"].poser(i_glock(n2f(m + tr[0]), hv(vel), r), hu(t0, 0.002), g, pan, 0.35)

    def nappe(S, notes, ta, tb, g, fc=1400, att=0.6, rel=0.6):
        Lp, Rp = i_nappe([m + tr[0] for m in notes], (tb - ta) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.4)

    def cor(S, m, t0, dur, vel, g=0.2):
        S["nappe"].poser(P.i_cor(n2f(m + tr[0]), hv(vel), dur, r), hu(t0, 0.004), g, 0.1, 0.25)

    def wah(S, ma, mb, t0, d, vel=0.8, g=0.22):
        S["melodie"].poser(i_wah(n2f(ma + tr[0]), n2f(mb + tr[0]), d, r, vel), t0, g, 0.05, 0.25)

    def oom(S, sec, beat, ch, vel=0.8, full=True, ghost=True):
        """Une mesure à 2 temps : basse (temps 1 = fondamentale, temps 2 = quinte), accords du piano et du banjo sur le contretemps."""
        bm, bf, lh, bj = CH[ch]
        t1, t2 = sec.T(beat), sec.T(beat + 1)
        basse(S, bm, t1, 0.85 * vel, sec.b * 0.8)
        basse(S, bf, t2, 0.65 * vel, sec.b * 0.7, 0.34)
        if full:
            for j, m in enumerate(lh):
                piano(S, m, t2 + 0.012 * j, sec.b * 0.5, 0.52 * vel, 0.1, -0.2)
            if ghost:
                for j, m in enumerate(lh[1:]):
                    piano(S, m, sec.T(beat + 0.5) + 0.01 * j, sec.b * 0.3, 0.32 * vel, 0.06, -0.2)
            strum(S, [m for m in bj], sec.T(beat + 0.5), 0.34 * vel, 0.07)
            strum(S, [m + 12 for m in bj], t2, 0.4 * vel, 0.07)
            strum(S, [m for m in bj], sec.T(beat + 1.5), 0.34 * vel, 0.07)
        tronc(S, t1, 0.5 * vel, 0.12)
        caisse(S, t2, 0.4 * vel, 0.1)
        for h in range(4):
            shaker(S, sec.T(beat + 0.5 * h), (0.28 if h % 2 else 0.18) * vel, 0.05)

    def theme(S, sec, start_beat, b0, b1, vel=0.8, banjo_on=True, g_p=0.2, g_b=0.12):
        for (b, p16, m, ln) in THEME:
            if b0 <= b < b1:
                beat = start_beat + 2 * (b - b0) + p16 / 4.0
                t0 = sec.T(beat)
                dur = ln / 4.0 * sec.b * 0.92
                piano(S, m, t0, dur, 0.78 * vel, g_p, -0.1)
                piano(S, m - 12, t0, dur, 0.5 * vel, g_p * 0.55, -0.25)
                if banjo_on:
                    banjo(S, m, t0, 0.55 * vel, g_b, 0.3)
                    if ln >= 4:
                        for q in range(1, ln // 2):
                            banjo(S, m, t0 + q * sec.b / 2.0, 0.38 * vel, g_b * 0.8, 0.3)

    def stab(S, t0, ch, vel=0.9, dur=0.2, haut=True):
        """Accord frappé à l'unisson par tout l'orchestre."""
        bm, bf, lh, bj = CH[ch]
        for j, m in enumerate(lh):
            piano(S, m, t0 + 0.006 * j, dur, vel * 0.8, 0.14, -0.2)
        if haut:
            for j, m in enumerate(bj):
                piano(S, m + 12, t0 + 0.006 * j, dur, vel * 0.9, 0.14, 0.0)
        strum(S, [m + 12 for m in bj], t0, vel * 0.6, 0.1)
        basse(S, bm, t0, vel, dur * 1.2, 0.5)
        caisse(S, t0, vel * 0.7, 0.15)
        tronc(S, t0, vel * 0.8, 0.15)

    def tea(S, t0, pas, vel=0.55, g=0.17):
        """Le petit motif poli du thé de l'hôtel (mi ré do sol), en piano doux et banjo : S01 et S10."""
        for (dt, m, dd) in [(0.0, 76, 0.9), (1.0, 74, 0.9), (2.0, 72, 1.8), (3.8, 67, 1.2)]:
            piano(S, m, t0 + dt * pas, dd * pas, vel, g, 0.0)
        banjo(S, 79, t0 + 2.0 * pas, vel * 0.4, 0.07)

    # ---------- repères du texte ----------
    s = {k: M.plan(k) for k in ("S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08", "S09", "S10")}
    t_clients1 = mot("L01", "clients")
    t_dedans = mot("L01", "dedans")
    t_pourquoi = mot("L02", "Pourquoi")
    t_marais = mot("L02", "marais")
    t_lac = mot("L02", "lac")
    t_bourb = mot("L03", "bourbiers")
    t_plante = mot("L03", "plante")
    t_pas = mot("L03", "pas", exact=True)
    t_fond = mot("L03", "fond")
    t_stagne = mot("L04", "stagne")
    t_chol = mot("L04", "choléra")
    t_frappe = mot("L04", "frappe")
    t_solu = mot("L05", "solution")
    t_egouts = mot("L05", "égouts")
    t_terre = mot("L05", "terre")
    t_remonter = mot("L05", "remonter")
    t_ville = mot("L05", "ville")
    t_rouler = mot("L06", "rouler")
    t_habit = mot("L06", "habitants")
    t_compris = mot("L06", "compris")
    t_brique = mot("L07", "brique")
    t_milliers = mot("L07", "milliers")
    t_verins = mot("L07", "vérins")
    t_siff = mot("L08", "sifflet")
    t_600 = mot("L08", "600")
    t_ouvr = mot("L08", "ouvriers")
    t_tour = mot("L08", "tour")
    t_tous = mot("L08", "tous")
    t_en = mot("L08", "en", exact=True)
    t_meme = mot("L08", "même")
    t_temps = mot("L08", "temps")
    t_monte = mot("L09", "monte")
    t_cinq = mot("L09", "5", exact=True)
    t_jours = mot("L09", "jours")
    t_bout = mot("L09", "boutiques")
    t_ouv = mot("L09", "ouvertes")
    t_hotel = mot("L10", "hôtel")
    t_clients10 = mot("L10", "clients")
    t_sauf = mot("L10", "sauf")
    t_escalier = mot("L10", "escalier")
    t_raide = mot("L10", "raide")
    t_jour = mot("L10", "jour.")

    # ---------- A (S01) : 1861, l'hôtel qui monte — thème du chantier, vif et amusé ----------
    SA = section("A")
    tr[0] = 0
    sa = Sec(*s["S01"], 140, 0)
    nbars = sa.nb // 2
    grosse(SA, 0.0, 0.5, 0.12)
    for i in range(nbars):
        ch = THEME_ACC[i % 8]
        derniere = i == nbars - 1
        if derniere:
            oom(SA, sa, 2 * i, "G7", 0.55, full=True, ghost=False)
        else:
            oom(SA, sa, 2 * i, ch, 0.85)
    theme(SA, sa, 0, 0, min(nbars - 1, 8), 0.85)
    t_tea = sa.T(2 * (nbars - 1))
    tea(SA, t_tea + 0.0, sa.b * 0.5, 0.5, 0.15)
    piano(SA, 100, t_dedans, 0.25, 0.5, 0.13, 0.3)
    piano(SA, 40, t_dedans + 0.16, 0.5, 0.9, 0.22, -0.2)
    fort("hotel", 0.0, "S01 : le thème du chantier en piano de saloon et banjo, oum-pah vif (≈ 145 bpm)")
    fort("clients", t_clients1, "« clients » : la musique se retire, petit motif poli du thé (mi ré do sol)")
    fort("dedans", t_dedans, "« dedans » : clin d'œil comique piano aigu puis très grave")

    # ---------- B (S02) : pourquoi ? — curieux, léger, la question reste en l'air ----------
    SB = section("B")
    sb = Sec(*s["S02"], 104, 0)
    for i in range(sb.nb // 2):
        ch = ["C", "Am", "G"][i % 3]
        bm, bf, lh, bj = CH[ch]
        basse(SB, bm, sb.T(2 * i), 0.6, sb.b * 0.8, 0.36)
        basse(SB, bf, sb.T(2 * i + 1), 0.45, sb.b * 0.6, 0.28)
        strum(SB, bj, sb.T(2 * i + 1), 0.32, 0.07)
        wood(SB, sb.T(2 * i), 0.3, 0.07)
        wood(SB, sb.T(2 * i + 1), 0.25, 0.06, True)
        shaker(SB, sb.T(2 * i + 0.5), 0.2, 0.04)
    for j, m in enumerate((67, 74)):                                              # « Pourquoi ? » : sol -> ré, en l'air
        banjo(SB, m, t_pourquoi + 0.22 * j, 0.8, 0.2, 0.2)
    glock(SB, 86, t_pourquoi + 0.3, 0.6, 0.1)
    for j, m in enumerate((72, 70, 69)):                                          # « marais » : la boue qui s'enfonce
        banjo(SB, m, t_marais + 0.17 * j, 0.6, 0.15, -0.2)
    basse(SB, 33, t_marais + 0.2, 0.8, 0.6, 0.45)
    for j, m in enumerate((60, 64, 67, 72, 76)):                                  # « lac » : arpège d'eau
        banjo(SB, m, t_lac + 0.07 * j, 0.55, 0.12, -0.3 + 0.15 * j)
    fort("pourquoi", t_pourquoi, "« Pourquoi ? » : sol puis ré au banjo, la question reste en l'air (Mondo et son « ? »)")
    fort("marais", t_marais, "« marais » : descente molle (do, si bémol, la) et basse qui s'enfonce")

    # ---------- C (S03) : bourbiers — pas de souris, tuba qui boite, banjo qui trébuche ----------
    SC = section("C")
    sc = Sec(*s["S03"], 96, 0)
    for i in range(sc.nb // 2):
        ch = ["C", "C", "G7"][i % 3]
        bm, bf, lh, bj = CH[ch]
        basse(SC, bm, sc.T(2 * i), 0.9, sc.b * 0.9, 0.5)
        basse(SC, bm + 1, sc.T(2 * i + 1) + 0.06, 0.6, sc.b * 0.5, 0.36)        # le demi-ton qui boite
        tronc(SC, sc.T(2 * i), 0.7, 0.16, 120.0)
        tronc(SC, sc.T(2 * i + 1) + 0.04, 0.45, 0.1, 120.0)
        for j, m in enumerate((60, 61, 60, 59)):                                    # banjo qui trébuche (voisin chromatique)
            banjo(SC, m + 12, sc.T(2 * i) + j * sc.b / 2.0, 0.45, 0.12, 0.3)
        shaker(SC, sc.T(2 * i + 0.5), 0.15, 0.04)
    banjo(SC, 91, t_plante, 0.85, 0.18, 0.2)
    banjo(SC, 84, t_plante + 0.1, 0.7, 0.14, -0.2)
    wah(SC, 55, 31, t_pas, 0.62, 0.85, 0.24)           # « pas de fond » : trombone qui plonge
    fort("bourbiers", t_bourb, "S03 : tuba qui boite (demi-ton), banjo qui trébuche, tambour de bois lourd")
    fort("pas_de_fond", t_pas, "« pas de fond » : trombone à sourdine qui plonge de sol à do (wah-wah)")

    # ---------- D (S04) : le choléra — la musique se vide, mineur, lente, nappe grave ----------
    SD = section("D")
    sd = Sec(*s["S04"], 66, 0)
    nappe(SD, [33, 40, 46], s["S04"][0], s["S04"][1] - 0.1, 0.22, 600, 0.8, 0.5)
    nappe(SD, [57, 60, 63], t_stagne - 0.1, s["S04"][1] - 0.1, 0.1, 900, 0.6, 0.5)
    piano(SD, 33, sd.T(0), sd.b * 1.8, 0.7, 0.2, -0.2)
    piano(SD, 40, sd.T(2), sd.b * 1.8, 0.6, 0.18, -0.2)
    for j, m in enumerate((52, 53, 52, 51)):
        banjo(SD, m + 24, sd.T(0.5 + j * 1.0), 0.3, 0.07, 0.4)
    for j in range(max(1, sd.nb)):
        wood(SD, sd.T(j) + 0.0, 0.25, 0.06, j % 2 == 1)
    for j, m in enumerate((58, 59, 60)):                                            # « stagne » : le reptation chromatique
        piano(SD, m, t_stagne + 0.2 * j, 0.5, 0.4, 0.12, 0.1)
    for j, m in enumerate((40, 46, 50, 56)):                                        # « choléra » : amas grave
        piano(SD, m, t_chol + 0.01 * j, 1.0, 0.85, 0.2, -0.1 + 0.1 * j)
    basse(SD, 28, t_chol, 0.9, 1.0, 0.5)
    grosse(SD, t_chol, 0.7, 0.2)
    for j, m in enumerate((57, 56, 52, 45)):                                        # « frappe » : descente finale
        piano(SD, m, t_frappe + 0.12 * j, 0.6, 0.6 - 0.05 * j, 0.14, 0.0)
    fort("miasme", s["S04"][0], "S04 : nappe grave désaccordée, la = la plus basse, plus de banjo gai, horloge de bois")
    fort("cholera", t_chol, "« choléra » : amas grave au piano et grosse caisse")

    # ---------- E (S05) : la solution — la musique repart (sol majeur), idée qui scintille, remontée sur « remonter » ----------
    SE = section("E")
    tr[0] = 7
    t_run = t_remonter
    se = Sec(s["S05"][0], t_run, 140, 7)
    for i in range(se.nb // 2):
        oom(SE, se, 2 * i, THEME_ACC[i % 8], 0.8)
    theme(SE, se, 0, 0, min(se.nb // 2, 4), 0.75, True)
    glock(SE, 91, t_solu, 0.8, 0.14)
    glock(SE, 96, t_solu + 0.12, 0.8, 0.14, -0.2)
    basse(SE, 31, t_egouts, 0.9, 0.4, 0.5)                                           # « égouts » : le tuyau
    piano(SE, 48, t_egouts, 0.4, 0.8, 0.2, -0.2)
    run = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79]
    dur_run = max(0.5, t_ville - t_remonter)
    for j, m in enumerate(run):
        tj = t_remonter + dur_run * (j / len(run)) ** 0.9
        piano(SE, m, tj, 0.12, 0.6 + 0.3 * j / len(run), 0.17, 0.0)
        banjo(SE, m + 12, tj + 0.01, 0.55, 0.11, 0.3)
    caisse(SE, t_remonter, 0.3, 0.1)
    for j in range(8):
        caisse(SE, t_remonter + dur_run * (j / 8.0) ** 0.9, 0.3 + 0.07 * j, 0.1)
    stab(SE, t_ville, "C", 1.0, 0.7)
    cymbale(SE, t_ville, 0.12, 2.0, 0.6)
    grosse(SE, t_ville, 0.7, 0.18)
    nappe(SE, [55, 60, 64, 67], t_ville, s["S05"][1], 0.14, 1600, 0.05, 0.5)
    fort("solution", t_solu, "« solution » : scintillement de glockenspiel (l'idée), la musique repart en sol majeur")
    fort("egouts", t_egouts, "« égouts » : tuba et piano grave (le tuyau)")
    fort("remonter", t_remonter, "« remonter » : gamme montante au piano et au banjo, caisse claire qui s'emballe")
    fort("ville", t_ville, "« ville » : accord plein de tout l'orchestre, cymbale")

    # ---------- F (S06) : la maison qui roule — galop de bois, banjo en roulement, thème en sourdine ----------
    SF = section("F")
    tr[0] = 0
    sf = Sec(s["S06"][0], t_habit - 0.05, 150, 0)
    for i in range(sf.nb // 2):
        oom(SF, sf, 2 * i, THEME_ACC[i % 8], 0.72)
        for q in range(4):                                                          # le pas de la mule : clop-clop
            wood(SF, sf.T(2 * i + 0.5 * q) + 0.0, 0.4 + 0.1 * (q % 2), 0.09, q % 2 == 1)
    theme(SF, sf, 0, 0, min(sf.nb // 2, 4), 0.6, True, 0.17, 0.1)
    for j, m in enumerate((79, 84, 88)):                                           # « habitants compris » : coucou
        glock(SF, m + 12, t_habit + 0.0 + 0.14 * j, 0.7, 0.13, 0.3 - 0.3 * j)
    banjo(SF, 91, t_compris, 0.8, 0.18, 0.2)
    banjo(SF, 96, t_compris + 0.12, 0.8, 0.18, 0.2)
    fort("rouler", t_rouler, "S06 : galop de bois et banjo qui roule, thème en sourdine")
    fort("habitants", t_habit, "« habitants compris » : la musique se tait, glockenspiel et banjo en coucou")

    # ---------- G (S07) : des milliers de vérins — ostinato de banjo en cliquets, crescendo (ré majeur) ----------
    SG = section("G")
    tr[0] = 2
    sg = Sec(*s["S07"], 150, 2)
    nb7 = sg.nb // 2
    for i in range(nb7):
        v = 0.55 + 0.35 * i / max(1, nb7 - 1)
        ch = ["C", "C", "F", "G7"][i % 4]
        bm, bf, lh, bj = CH[ch]
        oom(SG, sg, 2 * i, ch, v, full=i >= 1)
        for h in range(8):                                                           # le cliquet, huit fois par mesure
            banjo(SG, bj[h % 3] + 12, sg.T(2 * i + 0.25 * h), (0.32 + 0.3 * i / max(1, nb7 - 1)) * (1.15 if h % 2 == 0 else 0.8), 0.07, 0.3)
    basse(SG, 33, t_verins, 0.95, 0.4, 0.5)
    stab(SG, t_verins, "G7", 0.9, 0.2)
    fort("verins", t_verins, "« vérins » : accord frappé, ostinato de banjo en cliquets qui s'emballe")

    # ---------- H (S08) : le sifflet — silence, roulement, GRAND ACCORD sur « tour », puis « tous en même temps » ----------
    SH = section("H")
    tr[0] = 2
    sh = Sec(*s["S08"], 150, 2)
    t_pre = t_siff - 0.05
    for i in range((sh.nb // 2)):
        if sh.T(2 * i + 1) < t_pre - 0.1:
            oom(SH, sh, 2 * i, "C", 0.55, full=False)
            wood(SH, sh.T(2 * i), 0.3, 0.07, True)
    nap_deb = t_600 + 0.1
    nappe(SH, [55, 60, 64, 67], nap_deb, t_tour + 0.05, 0.18, 1800, 0.9, 0.2)
    ts = [t_600 + (t_tour - 0.03 - t_600) * (u / 22.0) ** 1.7 for u in range(23)]
    for j, tj in enumerate(ts):
        caisse(SH, tj, 0.2 + 0.7 * j / 22.0, 0.13)
        if j % 3 == 0:
            basse(SH, 36 + (j // 3), tj, 0.4 + 0.5 * j / 22.0, 0.15, 0.3)
    stab(SH, t_tour, "C", 1.05, 0.9)
    cymbale(SH, t_tour, 0.16, 2.4, 0.7)
    grosse(SH, t_tour, 0.95, 0.24)
    glock(SH, 100, t_tour + 0.02, 0.9, 0.14)
    nappe(SH, [55, 60, 64, 72], t_tour, t_tour + 0.9, 0.16, 2000, 0.05, 0.6)
    for tj, ch, v in [(t_tous, "C", 0.85), (t_en, "F", 0.8), (t_meme, "G7", 0.85)]:
        stab(SH, tj, ch, v, 0.14)
    stab(SH, t_temps, "C", 1.05, 0.5)
    cymbale(SH, t_temps, 0.14, 2.0, 0.6)
    grosse(SH, t_temps, 0.9, 0.22)
    fort("sifflet", t_siff, "« sifflet » : la musique se retire d'un coup (silence) sous le sifflet")
    fort("tour", t_tour, "« tour » : GRAND ACCORD de tout l'orchestre après un roulement de caisse (600 ouvriers en même temps)")
    fort("tous_en_meme_temps", t_tous, "« tous en même temps » : quatre accords secs à l'unisson (un par mot, le dernier plus plein)")

    # ---------- I (S09) : le pâté de maisons monte — large, chaleureux, cor et gamme montante (mi majeur) ----------
    SI = section("I")
    tr[0] = 4
    si = Sec(*s["S09"], 128, 4)
    for i in range(si.nb // 2):
        oom(SI, si, 2 * i, ["C", "F", "G", "C", "F", "G7"][i % 6], 0.75)
    nappe(SI, [48, 55, 60, 64], s["S09"][0], s["S09"][1], 0.17, 1400, 0.8, 0.6)
    for j, (m, off) in enumerate([(60, 0.0), (64, 2.0), (67, 4.0), (72, 6.0), (76, 8.0)]):          # cor : le thème qui monte d'un degré
        if off + 2 <= si.nb:
            cor(SI, m, si.T(off), si.b * 2.2, 0.75, 0.2)
    for j, m in enumerate((60, 62, 64, 65, 67, 69, 71, 72)):                       # « monte » : gamme montante
        piano(SI, m + 12, t_monte + 0.07 * j, 0.15, 0.6 + 0.04 * j, 0.16)
    t5 = [t_cinq + (t_jours - t_cinq + 0.25) * u / 4.0 for u in range(5)]           # cinq jours, cinq marches
    for j, tj in enumerate(t5):
        piano(SI, 60 + 12 + 2 * j, tj, 0.2, 0.62 + 0.06 * j, 0.17)
        banjo(SI, 72 + 12 + 2 * j, tj + 0.01, 0.5, 0.11)
    strum(SI, [64, 67, 72], t_bout, 0.7, 0.13)
    stab(SI, t_ouv, "C", 0.95, 0.5)
    glock(SI, 96, t_ouv, 0.8, 0.14)
    glock(SI, 100, t_ouv + 0.1, 0.8, 0.12, -0.3)
    cymbale(SI, t_ouv, 0.1, 1.8, 0.5)
    fort("monte", t_monte, "« monte » : gamme montante au piano, cor qui s'élève (mi majeur)")
    fort("cinq_jours", t_cinq, "« en 5 jours » : cinq marches montantes (une par jour)")
    fort("ouvertes", t_ouv, "« boutiques ouvertes » : accord plein, glockenspiel (les boutiques restent ouvertes)")

    # ---------- J (S10) : l'hôtel, la chute — motif du thé, escalier de plus en plus raide, trait comique ----------
    SJ = section("J")
    tr[0] = 0
    sj = Sec(s["S10"][0], t_sauf - 0.12, 112, 0)
    for i in range(sj.nb // 2):
        oom(SJ, sj, 2 * i, ["C", "F", "C", "G7"][i % 4], 0.5, full=True, ghost=False)
    tea(SJ, t_hotel + 0.05, 0.3, 0.5, 0.15)
    tea(SJ, t_clients10 + 0.0, 0.22, 0.5, 0.15)
    nappe(SJ, [48, 55, 60, 64], t_clients10 + 0.3, t_sauf - 0.1, 0.1, 1000, 0.6, 0.3)
    for j, m in enumerate((53, 56, 60)):                                             # « sauf » : le mode mineur, « aïe »
        piano(SJ, m, t_sauf + 0.014 * j, 0.7, 0.6, 0.16, -0.1)
    basse(SJ, 29, t_sauf, 0.8, 0.7, 0.4)
    escalier = [60, 61, 63, 66, 70, 75, 81]                                         # marches de plus en plus hautes : « plus raide »
    t0e = t_escalier
    t1e = t_raide + 0.1
    for j, m in enumerate(escalier):
        tj = t0e + (t1e - t0e) * (j / (len(escalier) - 1.0))
        piano(SJ, m, tj, 0.25, 0.55 + 0.05 * j, 0.17, 0.0)
        wood(SJ, tj, 0.35, 0.06, True)
    for q in range(4):                                                               # « raide » : la note tenue qui tremble
        banjo(SJ, 81 + 12, t1e + 0.07 * q, 0.5, 0.1, 0.3)
    wah(SJ, 72, 38, t_jour, 0.5, 0.85, 0.25)                                         # « jour » : le trombone qui s'effondre
    t_fin_comique = t_jour + 0.52
    stab(SJ, t_fin_comique, "C", 0.95, 0.7, haut=False)
    wood(SJ, t_fin_comique, 0.6, 0.12, False)
    for j, (dtt, m) in enumerate([(0.12, 84), (0.25, 84), (0.37, 79), (0.48, 84)]):  # le rire de Mondo : petits « plink »
        banjo(SJ, m + 12, t_fin_comique + dtt, 0.5 - 0.06 * j, 0.1, 0.3)
    fort("hotel_retour", s["S10"][0], "S10 : retour du petit motif poli du thé (mi ré do sol), très doux")
    fort("sauf", t_sauf, "« sauf » : accord mineur, « aïe »")
    fort("escalier", t_escalier, "« escalier » : marches au piano de plus en plus hautes (de plus en plus raide) jusqu'à « raide »")
    fort("jour", t_jour, "« jour » : trombone à sourdine qui s'effondre, accord final et petits plink (Mondo qui rit)")

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, équilibrage de la sonie, trou de silence du sifflet, fondu final
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    FONDU_FIN = 0.35
    fin = np.clip((T_FIN - t) / FONDU_FIN, 0, 1) ** 1.5
    masque = np.ones(n)
    for a, b, nom, plancher in [(t_siff - 0.05, t_600 - 0.02, "sifflet", 0.0)]:
        i0, i1 = int(a * SR), int(b * SR)
        ramp = int(0.04 * SR)
        masque[i0:i1] = plancher
        masque[max(0, i0 - ramp):i0] = np.linspace(1, plancher, i0 - max(0, i0 - ramp))
        masque[i1:i1 + ramp] = np.linspace(plancher, 1, len(masque[i1:i1 + ramp]))
        info["trous"].append({"nom": nom, "debut_s": round(a, 3), "fin_s": round(b, 3)})
    ir_sec = {"A": I["studio"], "B": I["air"], "C": I["air"], "D": I["salle"], "E": I["studio"], "F": I["studio"], "G": I["studio"],
              "H": I["studio"], "I": I["air"], "J": I["studio"]}
    EQ = {k: {"percussions": 9.0, "melodie": 1.0} for k in "ABCEFGHIJ"}
    EQ["D"] = {"melodie": 2.0}
    EQ["H"] = {"percussions": 9.0, "melodie": 1.0}
    CIBLE = {"A": -19.0, "B": -21.0, "C": -20.0, "D": -22.0, "E": -19.0, "F": -20.0, "G": -19.0, "H": -18.0, "I": -18.5, "J": -20.5}
    noms_plans = {"A": "S01", "B": "S02", "C": "S03", "D": "S04", "E": "S05", "F": "S06", "G": "S07", "H": "S08", "I": "S09", "J": "S10"}
    bornes = [("A", "S01 : l'hôtel monte, thème du chantier", s["S01"], "piano de saloon et banjo, oum-pah vif (≈ 145 bpm), motif poli du thé sur « clients », clin d'œil sur « dedans »"),
              ("B", "S02 : pourquoi ?", s["S02"], "léger et curieux, la question de Mondo reste en l'air (sol -> ré), descente molle sur « marais »"),
              ("C", "S03 : bourbiers", s["S03"], "tuba qui boite, banjo qui trébuche, trombone à sourdine qui plonge sur « pas de fond »"),
              ("D", "S04 : choléra", s["S04"], "mineur, lente, nappe grave, horloge de bois ; amas grave sur « choléra »"),
              ("E", "S05 : la solution", s["S05"], "repart en sol majeur, scintillement sur « solution », gamme montante sur « remonter », accord plein sur « ville »"),
              ("F", "S06 : la maison qui roule", s["S06"], "galop de bois et banjo en roulement, thème en sourdine, coucou en glockenspiel"),
              ("G", "S07 : des milliers de vérins", s["S07"], "ostinato de banjo en cliquets, crescendo, ré majeur"),
              ("H", "S08 : le sifflet", s["S08"], "silence sous le sifflet, roulement de caisse claire, GRAND ACCORD sur « tour », quatre accords secs sur « tous en même temps »"),
              ("I", "S09 : le pâté de maisons monte", s["S09"], "large et chaleureux (mi majeur), cor qui monte, gamme sur « monte », cinq marches pour cinq jours"),
              ("J", "S10 : l'escalier trop raide", (s["S10"][0], T_FIN), "motif du thé, accord mineur sur « sauf », marches de plus en plus hautes, trombone qui s'effondre sur « jour », rire de Mondo en plink")]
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
    for nom, titre, (a, b_), note in bornes:
        mix_s = sum(rendu[nom].values())
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 14.0))
        gains[nom] = round(gdb, 1)
        for k in STEMS:
            stems[k] += rendu[nom][k] * 10 ** (gdb / 20) * (fin * masque)[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.40 * lp(stems["percussions"], 90, 2)
    for nom, titre, (a, b_), note in bornes:
        info["sections"].append({"nom": nom, "plan": noms_plans[nom], "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    info["tempos_bpm"] = {noms_plans[k]: v for k, v in {"A": sa.bpm, "B": sb.bpm, "C": sc.bpm, "D": sd.bpm, "E": se.bpm, "F": sf.bpm, "G": sg.bpm,
                                                       "H": sh.bpm, "I": si.bpm, "J": sj.bpm}.items()}
    return stems, info


# =====================================================================================================
# 11. Mesures, contrôles, catalogue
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
    chemin_json = CHI / "sons.json"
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
        crete = max(np.abs(resample_poly(mix, 4, 1, axis=0)).max(), max(np.abs(s).max() for s in stems.values()))
        g = 10 ** (-1.5 / 20) / crete
        ecrire_wav(DOSSIER_SON / "musique.wav", mix, gain=g)
        for k, s in stems.items():
            ecrire_wav(DOSSIER_SON / f"musique_{k}.wav", s, gain=g)
        sg = {k: stems[k] * g for k in STEMS}
        P.planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique.png")
        rms = {k: round(float(20 * np.log10(np.sqrt((sg[k] ** 2).mean()) + 1e-12)), 1) for k in STEMS}
        print("   RMS des pistes (dBFS) :", rms, "| gains de section (dB) :", info["gains_section_db"])
        fin_img = int(round(info["fin_musique_s"] * FPS))
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "do majeur (S01-S04), sol majeur (S05), do (S06), ré majeur (S07-S08), mi majeur (S09), do majeur (S10) ; la mineur sombre en S04",
            "tempos_bpm": info["tempos_bpm"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "trous_de_silence": info["trous"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que "
                    "musique.wav (leur somme redonne musique.wav). Le repère `_coupe_musique` recommandé est à l'image "
                    "coupe_musique_image (= début de la fin de marque) : la musique s'y éteint déjà en fondu de 0,35 s, le repère "
                    "(chapitre C4 : { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' }) la coupe net par sécurité. "
                    "Un trou de silence (sous le sifflet de S08) est déjà fait dans la musique. "
                    "Si timing.ts change : python audio/chicago_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s_["nom"]: lufs_int(xm[int(s_["debut_s"] * SR):int(s_["fin_s"] * SR)]) for s_ in info["sections"]}
    desc_stems = {"percussions": "tambour de bois, caisse claire, shaker, claquoirs, grosse caisse, cymbale douce",
                  "basse": "basse ronde d'oum-pah",
                  "melodie": "piano de saloon, banjo, glockenspiel, trombone à sourdine",
                  "nappe": "cordes tenues (brume du choléra), cor chaud (S09)"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo (piano de saloon et banjo des années 1860), composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, les temps forts, le trou de silence et la coupure.",
        "plans": "S01 à S10 (éteinte à la fin de marque)", "categorie": "musique",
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
                                  "plans": "S01 à S10", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/chicago_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (cliquet a-b-c, pas_boue a-b, pop_etiquette a-b-c, terre_pelletee a-b, tic a-b, whoosh a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30). Les sons « caler la FIN » (compteur_grimpe*, tics_roulement*) : image = image d'arrivée - round(duree_s * 30)",
                       "coupe_musique": "repère spécial `_coupe_musique` (pas un fichier) : la musique se coupe net à son image ; recommandé = _musique.coupe_musique_image",
                       "exemple_cues": "import sons from '../sons.json'; const im = (s: number) => Math.round(s * 30); export const CUES_C3: Cue[] = [{ id: 'c3_siffle', image: motDe('L08', 'sifflet') - im(sons.sifflet_contremaitre.repere_s.debut), son: 'sifflet_contremaitre' }, { id: 'c3_rafale', image: motDe('L08', 'tour') - im(sons.cliquets_rafale.repere_s.clac), son: 'cliquets_rafale' }];",
                       "regeneration": "python audio/chicago_sons.py --seulement musique   (après un changement de timing.ts ou des CUES)"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
