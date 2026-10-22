"""Bibliothèque sonore + musique de la vidéo 7 « le mannequin du train fantôme » (Elmer McCurdy, série HISTOIRES VRAIES, ≈ 61 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en ligne.
Outils, instruments et plusieurs sons (tampon d'année, whoosh de coupe, pinceau, corde, compteur, `mondo_apparait`)
sont IMPORTÉS de audio/pyramide_sons.py, pont_sons.py, parachute_sons.py et wombat_sons.py : rien n'y est modifié.
Ce script n'ajoute que ce qui manque (train fantôme, caméra 16 mm, western, forains, légiste, cimetière, cinéma) et la
musique (boîte à musique / orgue de foire inquiétants), calée sur les mots de la voix.

Relancer (depuis la racine du projet) :
    python audio/mccurdy_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/mccurdy_sons.py --sans-musique         # bruitages seulement (la musique existante est gardée)
    python audio/mccurdy_sons.py --seulement musique    # ne refait QUE la musique (après un changement de timing.ts)
    python audio/mccurdy_sons.py --seulement coup_sourd,bras_craque --sans-musique
    python audio/mccurdy_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/mccurdy/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS : le niveau se règle
    au mixage avec gain_db_conseille) ;
  - src/blocs/mccurdy/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clés "_musique", "_info" ;
  - contrôles : out/blocs/mccurdy/son_controle/.

Le minutage vient de audio/mccurdy_cues.ts (esbuild + node).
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
    i_glock, i_nappe, i_pizz, i_marimba, irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm,
    p_grosse, p_montee, p_cymbale, p_tek, p_woodblock, poser, poser_st, reso, reverb, st, tt, bruit_forme, balayage_reso,
)

MCC = PROJET / "src" / "blocs" / "mccurdy"
DOSSIER_SON = PROJET / "public" / "blocs" / "mccurdy" / "son"
REL_SON = "blocs/mccurdy/son"
CONTROLE = PROJET / "out" / "blocs" / "mccurdy" / "son_controle"
TMP = PROJET / "out" / "blocs" / "mccurdy" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON


# =====================================================================================================
# 1. Minutage (audio/mccurdy_cues.ts -> JSON)
# =====================================================================================================
def _bundle(src: Path, bundle: Path):
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(src), "--bundle", "--platform=node", "--format=cjs", f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "svg", "wav", "mp3", "woff", "woff2", "ttf")]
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
            data = _bundle(ICI / "mccurdy_cues.ts", TMP / "cues_sons.cjs")
        except Exception as e:     # un chapitre en cours d'écriture ne compile pas : minutage seul, sans repères
            print(f"!! chapitres illisibles ({str(e)[:200]}) -> minutage seul, sans CUES")
            alt = TMP / "cues_seul.ts"
            txt = (ICI / "mccurdy_cues.ts").read_text(encoding="utf-8")
            txt = re.sub(r"import \{ CUES_C\d \}.*\n", "", txt)
            txt = re.sub(r"const cues = \[.*?\];", "const cues: any[] = [];", txt, flags=re.S)
            txt = txt.replace("'../src/", f"'{(PROJET / 'src').as_posix()}/")
            alt.write_text(txt, encoding="utf-8")
            data = _bundle(alt, TMP / "cues_seul.cjs")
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


def deux_voies(f, graine, d):
    """Deux canaux décorrélés d'un générateur f(graine)."""
    return st(f(graine), f(graine + 1))


def pk_voix(r, voy, d, f0a, f0b, **kw):
    return P.voyelle(r, voy, d, f0a, f0b, 1.0, **kw)


# =====================================================================================================
# 2. Ambiances
# =====================================================================================================
def buzz(t, f0, nh=14, pente=0.8):
    y = np.zeros(len(t))
    for k in range(1, nh + 1):
        y += np.sin(2 * np.pi * f0 * k * t + k) / k ** pente
    return y / nh ** 0.3


def s_ambiance_train_fantome(d=10.0):
    """Train fantôme (boucle de 10 s) : nappe grave, bourdonnement de néons qui vacille, grincements de rails lointains,
    petits clics de décor, souffle de fumée. Sourd et inquiétant, jamais agressif."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    t = tt(D)
    r = np.random.default_rng(7001)
    out = []
    for c in range(2):
        rc = np.random.default_rng(7010 + c)
        drone = lp(rc.standard_normal(n), 140) * (0.6 + 0.4 * lent(D, 0.25, 7011 + c)) * 6
        drone += 0.5 * np.sin(2 * np.pi * (55 + c * 0.4) * t) * (0.6 + 0.4 * lent(D, 0.3, 7015 + c))
        gate = (lent(D, 2.2, 7017 + c) > 0.28).astype(float)
        gate = lp(gate, 60)
        neon = bp(buzz(t, 100.0 + c * 0.3), 200, 3200) * (0.05 + 0.11 * gate) * (0.8 + 0.2 * lent(D, 6, 7019 + c))
        fum = bp(rc.standard_normal(n), 300, 2200) * (0.4 + 0.6 * lent(D, 0.5, 7021 + c)) * 0.07
        out.append(drone * 0.25 + neon + fum)
    L, R = out
    for k in range(3):                                                    # grincements lointains
        g = P.grincement(r, r.uniform(0.9, 1.5), 5.0, 8.0, modes=((140, 8, 1.0), (310, 9, 0.7), (680, 7, 0.35)))
        poser_st(L, R, nrm(g), r.uniform(0.5, D - 2.5), 0.13, r.uniform(-0.7, 0.7))
    for k in range(7):                                                    # clics de mécanisme de décor
        poser_st(L, R, P.clic_bois(r, 700, 1900, 0.02, 0.07), r.uniform(0, D - 0.3), 0.05, r.uniform(-0.8, 0.8))
    y = reverb(st(L, R), I["salle"], 0.3)[:n]
    return boucler(y, 0.8)


def s_neon_gresille(d=3.4):
    """Néon qui grésille : il s'allume en tremblant (« tzzt-tzzt-tzzzt », 0,0-1,0 s) puis bourdonne en continu.
    Allumage franc à 0,95 s."""
    I = irs()
    r = np.random.default_rng(7101)
    n = int(round(d * SR))
    t = tt(d)
    gate = np.zeros(n)
    for a, b in [(0.0, 0.07), (0.16, 0.22), (0.38, 0.47), (0.62, 0.7), (0.82, 0.9)]:
        gate[int(a * SR):int(b * SR)] = 1.0
    gate[int(0.95 * SR):] = 1.0
    gate = lp(gate, 900)
    x = bp(buzz(t, 100.0), 150, 4500) * (0.65 + 0.35 * lent(d, 5, 7102))
    x += bp(r.standard_normal(n), 2500, 9000) * grain(r, n, 0.7, 800) * 0.25
    x *= gate
    tk = tt(0.03)
    poser(x, nrm(bp(r.standard_normal(len(tk)), 800, 5000) * env_exp(tk, 0.0005, 0.006)), 0.95, 0.7)
    return finir(nrm(x), 0.002, 0.3, I["salle"], 0.15)


def s_grincement_wagonnet(d=1.9):
    """Le wagonnet du train fantôme qui avance : roues sur rails (cliquetis lent), plainte du métal et du bois (1,9 s)."""
    I = irs()
    r = np.random.default_rng(7201)
    n = int(round(d * SR))
    t = tt(d)
    g = P.grincement(r, d, 4.0, 9.0, modes=((210, 8, 1.0), (520, 9, 0.7), (1100, 7, 0.4), (2100, 6, 0.2)))
    x = nrm(g) * 0.9
    cl = np.zeros(n)
    for k in range(int(d * 5.2)):
        tk = tt(0.06)
        poser(cl, nrm(modes_amortis(r, tk, [(240, 1, 0.02), (800, 0.5, 0.01)], flou=0.5)) * env_exp(tk, 0.001, 0.02), k / 5.2 + 0.05, 0.5)
    x = x + cl * 0.6 + lp(r.standard_normal(n), 160) * 0.5 * np.sin(np.pi * t / d)
    return finir(nrm(x), 0.05, 0.25, I["salle"], 0.22)


def rire_phrase(r, nb=7, f0=210.0):
    """Rire de poupée de carton : « ha-ha-ha » mécaniques dont la hauteur tressaute."""
    x = np.zeros(int((nb * 0.2 + 0.4) * SR))
    for k in range(nb):
        f = f0 * (1.0 + 0.1 * r.standard_normal()) * (1 - 0.02 * k)
        v = P.voyelle(r, "a", 0.13, f, f * 0.9, 1.15, h=0.035, rauque=0.3, attaque=0.015, relache=0.04)
        poser(x, v, k * 0.2 + r.normal(0, 0.006), 0.9 - 0.04 * k)
    return x


def s_rire_carton_loin(d=2.8):
    """Rire de carton lointain : poupée mécanique de fête foraine qui ricane (« ha-ha-ha-ha ») dans un haut-parleur
    fatigué, très loin dans le tunnel, avec le ronron du moteur. Doux (2,8 s)."""
    I = irs()
    r = np.random.default_rng(7301)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, rire_phrase(r, 8), 0.2, 1.0)
    x = bp(x, 450, 3300, 2)
    moteur = bp(buzz(tt(d), 62.0, 9), 100, 900) * (0.4 + 0.2 * np.sin(2 * np.pi * 9 * tt(d))) * 0.12
    y = nrm(x) + moteur
    return finir(y, 0.05, 0.4, I["loin"], 0.55)


def s_camera_16mm(d=6.0):
    """Caméra 16 mm qui tourne (boucle de 6 s) : moteur à ressort, déclic de la fenêtre à 24 images par seconde,
    léger roulement des bobines."""
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    r = np.random.default_rng(7401)
    out = []
    for c in range(2):
        rc = np.random.default_rng(7410 + c)
        clic = np.zeros(n)
        tk = tt(0.012)
        un = bp(rc.standard_normal(len(tk)), 1400, 6500) * env_exp(tk, 0.0003, 0.0035)
        for k in range(int(D * 24)):
            poser(clic, un, k / 24 + 0.001, 0.6 + 0.4 * (k % 2) + 0.05 * rc.standard_normal())
        moteur = np.sin(2 * np.pi * 96 * t) * 0.45 + np.sin(2 * np.pi * 192 * t) * 0.3 + np.sin(2 * np.pi * 48 * t) * 0.3
        moteur = moteur * (1 + 0.15 * np.sin(2 * np.pi * 24 * t))
        souffle = bp(rc.standard_normal(n), 800, 3500) * 0.05
        bobine = lp(rc.standard_normal(n), 220) * (0.7 + 0.3 * np.sin(2 * np.pi * 4 * t)) * 3
        out.append(0.5 * nrm(clic) + 0.14 * moteur + souffle + 0.05 * bobine)
    return boucler(st(*out), 0.6)


def s_claquement_projecteur(d=1.1):
    """Projecteur de tournage qu'on allume : gros interrupteur qui claque (0,0 s), tic du filament, bourdonnement
    qui retombe (1,1 s). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(7501)
    n = int(round(d * SR))
    t = tt(d)
    clunk = nrm(modes_amortis(r, t, [(180, 1.0, 0.05), (420, 0.7, 0.035), (900, 0.5, 0.02), (2200, 0.3, 0.01)], flou=0.5))
    sourd = np.sin(2 * np.pi * np.cumsum(90 + 60 * np.exp(-t / 0.02)) / SR) * env_exp(t, 0.001, 0.05)
    clac = bp(r.standard_normal(n), 900, 5200) * env_exp(t, 0.0003, 0.006)
    hum = buzz(t, 100.0, 10) * (np.clip(t / 0.03, 0, 1)) * np.exp(-t / 0.35) * 0.3
    x = 0.8 * clunk + 0.7 * nrm(sourd) + 0.6 * nrm(clac) + hum
    return finir(nrm(x), 0.0003, 0.3, I["salle"], 0.15)


def s_bras_craque(d=1.2):
    """Le bras se détache : craquement sec de bois et de plâtre (0,0 s), petit « tic » de l'os en deuxième (0,09 s),
    trois éclats qui tombent (0,2-0,55 s), silence. Jamais répugnant : tout est sec. Craquement à 0,0 s."""
    I = irs()
    r = np.random.default_rng(7601)
    n = int(round(d * SR))
    x = np.zeros(n)
    tk = tt(0.25)
    snap = nrm(bp(r.standard_normal(len(tk)), 1200, 7000) * env_exp(tk, 0.0002, 0.012))
    bois = nrm(modes_amortis(r, tk, [(760, 1.0, 0.03), (1850, 0.7, 0.02), (3300, 0.4, 0.012)], flou=0.6))
    poser(x, snap + 0.9 * bois, 0.0, 1.0)
    poser(x, nrm(bp(r.standard_normal(len(tk)), 2000, 6000) * env_exp(tk, 0.0003, 0.006)), 0.09, 0.55)
    for tt0, g in [(0.21, 0.35), (0.33, 0.28), (0.52, 0.2)]:
        poser(x, P.clic_bois(r, 900 + 400 * r.random(), 2400, 0.02, 0.07), tt0, g)
    pl = craquer_fin(r)
    poser(x, pl, 0.0, 0.5)
    return finir(nrm(x), 0.0002, 0.15, I["salle"], 0.17)


def craquer_fin(r):
    c = P.craquer(r, 0.18, 70, 1500, 5000, g=0.5)
    return nrm(c) if np.abs(c).max() > 0 else c


def s_coup_sourd(d=2.8):
    """Coup sourd de la révélation (« ce mannequin était un homme ») : choc très grave (0,0 s), le sol qui tremble,
    queue de salle profonde qui s'éteint (2,8 s). À poser sur « homme ». Presque rien au-dessus de 300 Hz."""
    I = irs()
    r = np.random.default_rng(7701)
    n = int(round(d * SR))
    t = tt(d)
    f = 34 + 38 * np.exp(-t / 0.08)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.003, 0.7)
    corps = lp(r.standard_normal(n), 160, 3) * env_exp(t, 0.002, 0.16)
    harm = np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * env_exp(t, 0.003, 0.18) * 0.5     # téléphone : de quoi l'entendre
    claque = bp(r.standard_normal(n), 120, 900) * env_exp(t, 0.0008, 0.03)
    x = nrm(sub) + 0.8 * nrm(corps) + 0.5 * nrm(harm) + 0.35 * nrm(claque)
    y = reverb(mono_st(nrm(x)), I["salle"], 0.3)[:n]
    return fondu(y, 0.0004, 0.5)


def s_vent_prairie(d=10.0):
    """Vent de prairie de l'Oklahoma (boucle de 10 s) : souffle chaud en rafales, herbes qui frissonnent, un sifflement
    lointain dans les fils du télégraphe."""
    D = d + 0.8
    n = int(round(D * SR))
    y = P.vent(D, 7801, souffle_fc=520, sifflets=((300, 400, 0.12), (610, 720, 0.12)), sable=0.0, rafales=0.35)
    out = []
    for c in range(2):
        rc = np.random.default_rng(7810 + c)
        herbe = hp(rc.standard_normal(n), 3500) * (0.4 + 0.6 * lent(D, 0.9, 7812 + c))
        out.append(nrm(herbe) * 0.06)
    y = y * 0.9 + st(*out)
    return boucler(y, 0.8)


def chuff(r, g=1.0):
    t = tt(0.28)
    x = bp(r.standard_normal(len(t)), 350, 3600) * env_exp(t, 0.012, 0.075)
    x += 0.8 * np.sin(2 * np.pi * np.cumsum(70 + 30 * np.exp(-t / 0.03)) / SR) * env_exp(t, 0.003, 0.06)
    return nrm(x) * g


def s_train_vapeur_souffle(d=6.0):
    """Locomotive à vapeur à l'arrêt (boucle de 6 s) : « chhh-chhh » lent de la pompe, vapeur qui fuit en sifflant,
    cliquetis de bielles, grondement de chaudière."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = np.random.default_rng(7910 + c)
        L = np.zeros(n)
        pas = 0.8
        for k in range(int(D / pas) + 1):
            poser(L, chuff(rc), k * pas, 1.0 if k % 2 == 0 else 0.7)
            poser(L, chuff(rc), k * pas + 0.17, 0.45)
        fuite = hp(rc.standard_normal(n), 3800) * (0.6 + 0.4 * lent(D, 0.7, 7913 + c)) * 0.08
        chaud = lp(rc.standard_normal(n), 120) * 0.6
        clic = np.zeros(n)
        for k in range(int(D * 3.7)):
            poser(clic, P.clic_bois(rc, 500, 1300, 0.015, 0.05), k / 3.7, 0.15)
        out.append(nrm(L) * 0.55 + fuite + chaud * 0.12 + clic)
    return boucler(reverb(st(*out), I["air"], 0.12)[:n], 0.6)


def s_sifflet_vapeur(d=2.6):
    """Sifflet de locomotive à vapeur : accord de deux tuyaux (si bémol et mi bémol) qui s'élance avec un jet de
    vapeur, tient 1,5 s, retombe. Lointain et chaud (2,6 s)."""
    I = irs()
    r = np.random.default_rng(8001)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.07, 0, 1) ** 0.8 * np.clip((1.75 - t) / 0.7, 0, 1) ** 1.2 * (1 + 0.06 * np.sin(2 * np.pi * 5.5 * t))
    env = np.where(t > 1.75, 0, env)
    x = np.zeros(n)
    for f, g in [(466.2, 1.0), (622.3, 0.8)]:
        fi = f * (1 - 0.03 * np.exp(-t / 0.12))
        ph = 2 * np.pi * np.cumsum(fi) / SR
        x += g * (np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph))
    souffle = bp(r.standard_normal(n), 1500, 6000) * env * 0.35
    x = (x * env + souffle) * 0.8 + bp(r.standard_normal(n), 2500, 9000) * env_exp(t, 0.05, 0.5) * 0.12
    return finir(nrm(x), 0.01, 0.5, I["loin"], 0.4)


def s_freins_train(d=3.8):
    """Un train à vapeur qui freine : crissement métallique des roues qui descend (0,0-3,0 s), souffle d'air
    comprimé, petit coup de tampon à l'arrêt (3,25 s)."""
    I = irs()
    r = np.random.default_rng(8101)
    n = int(round(d * SR))
    t = tt(d)
    p = np.clip(t / 3.0, 0, 1)
    f = 3300 - 1900 * p ** 0.8
    amp = np.clip(t / 0.3, 0, 1) * (1 - p) ** 0.5 * (0.7 + 0.3 * lent(d, 7, 8102))
    sq = np.zeros(n)
    for k, (m, g) in enumerate([(1.0, 1.0), (1.5, 0.5), (2.02, 0.35)]):
        ph = 2 * np.pi * np.cumsum(f * m * (1 + 0.012 * np.sin(2 * np.pi * (6 + 2 * k) * t))) / SR
        sq += g * np.sin(ph)
    bruit = bp(r.standard_normal(n), 1500, 6500) * amp * 0.5
    grondement = lp(r.standard_normal(n), 220) * amp * 1.4
    x = sq * amp * 0.5 + bruit + grondement
    hiss = hp(r.standard_normal(n), 3000) * np.clip((t - 2.3) / 0.3, 0, 1) * np.exp(-(t - 2.3).clip(0) / 0.7) * 0.4
    tb = tt(0.5)
    tamp = nrm(modes_amortis(r, tb, [(120, 1.0, 0.1), (340, 0.7, 0.07), (1100, 0.4, 0.03)], flou=0.5))
    poser(x, tamp, 3.25, 0.6)
    return finir(nrm(x + hiss), 0.02, 0.35, I["air"], 0.15)


def s_cruches_tintent(d=1.6):
    """Deux cruches de whisky en terre qui s'entrechoquent dans les bras d'Elmer : « tonk » creux (0,0 s),
    deuxième plus aigu (0,3 s), petit tintement final et clapotis du liquide (1,6 s)."""
    I = irs()
    r = np.random.default_rng(8201)
    n = int(round(d * SR))
    x = np.zeros(n)
    tk = tt(0.5)
    for t0, f, g in [(0.0, 1.0, 1.0), (0.3, 1.25, 0.8), (0.62, 1.1, 0.35)]:
        k = nrm(modes_amortis(r, tk, [(f * 640, 1.0, 0.07), (f * 1480, 0.6, 0.04), (f * 2650, 0.35, 0.022)], flou=0.4))
        creux = np.sin(2 * np.pi * f * 230 * tk) * env_exp(tk, 0.002, 0.05)
        poser(x, nrm(k) + 0.6 * nrm(creux), t0, g)
    tg = tt(0.4)
    glou = np.sin(2 * np.pi * np.cumsum(260 + 220 * np.sin(2 * np.pi * 7 * tg)) / SR) * env_exp(tg, 0.01, 0.1)
    poser(x, nrm(glou), 0.85, 0.12)
    return finir(nrm(x), 0.0003, 0.2, I["air"], 0.12)


def s_porte_grange(d=3.0):
    """Porte de grange : bois qui gémit sur ses gonds (0,0-1,9 s), traînée sourde, butée de bois (2,0 s)."""
    I = irs()
    r = np.random.default_rng(8301)
    n = int(round(d * SR))
    t = tt(d)
    g = P.grincement(r, 1.9, 4.0, 6.5, modes=((150, 8, 1.0), (330, 9, 0.8), (720, 7, 0.4), (1400, 6, 0.2)))
    x = np.zeros(n)
    poser(x, nrm(g) * np.clip(tt(len(g) / SR) / 0.2, 0, 1), 0.05, 0.9)
    poser(x, lp(r.standard_normal(int(1.9 * SR)), 260) * 0.5 * np.sin(np.pi * tt(1.9) / 1.9), 0.05, 1.0)
    tb = tt(0.9)
    butee = nrm(modes_amortis(r, tb, [(95, 1.0, 0.16), (230, 0.8, 0.1), (520, 0.5, 0.06), (1100, 0.25, 0.03)], flou=0.5))
    butee += 0.8 * np.sin(2 * np.pi * np.cumsum(60 + 70 * np.exp(-tb / 0.03)) / SR) * env_exp(tb, 0.002, 0.15)
    poser(x, nrm(butee), 2.0, 1.0)
    return finir(nrm(x), 0.02, 0.35, I["salle"], 0.2)


def caw(r, f0, d=0.3, g=1.0):
    t = tt(d)
    f = f0 * (1.15 - 0.45 * (t / d) ** 0.8)
    ph = 2 * np.pi * np.cumsum(f) / SR
    src = np.zeros(len(t))
    for k in range(1, 14):
        src += np.sin(k * ph) / k ** 0.9
    src *= 1 + 0.5 * np.sin(2 * np.pi * 70 * t)            # voix rauque
    y = 1.0 * reso(src, 800, 5) + 0.7 * reso(src, 1500, 6) + 0.3 * reso(src, 2600, 6)
    y += 0.3 * bp(r.standard_normal(len(t)), 1000, 4500)
    return nrm(y) * np.sin(np.pi * t / d) ** 0.5 * g


def s_corbeaux_envol(d=3.4):
    """Corbeaux qui s'envolent de la grange : croassements rauques de plus en plus nombreux (0,0-2,0 s), claquements
    d'ailes qui s'éloignent (0,05-3,0 s). Ils partent vers la gauche puis le fond."""
    I = irs()
    r = np.random.default_rng(8401)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k in range(9):
        t0 = 0.05 + 1.9 * (k / 9) ** 0.8 + r.uniform(0, 0.12)
        poser_st(L, R, caw(r, r.uniform(480, 680), r.uniform(0.22, 0.34)), t0, 0.7 - 0.04 * k, r.uniform(-0.9, 0.2))
    for b in range(14):
        t0, pan = r.uniform(0.0, 0.8), r.uniform(-0.9, 0.3)
        for f in range(int(r.uniform(5, 11))):
            tf = tt(0.14)
            claque = bp(r.standard_normal(len(tf)), 150, 1400) * env_exp(tf, 0.012, 0.045)
            poser_st(L, R, nrm(claque), t0 + f * 0.105 * (1 + 0.04 * r.standard_normal()), 0.22 * (1 - t0 / 3.4), pan)
    y = reverb(st(L, R), I["loin"], 0.35)[:n]
    fade = np.clip((d - np.arange(n) / SR) / 1.2, 0, 1)[:, None]
    return fondu(y * fade, 0.005, 0.3)


def s_eclat_etouffe(d=2.0):
    """Éclat lumineux ÉTOUFFÉ à la porte de la grange (le coup de feu n'est pas montré) : gonflement mou, « fwoomp »
    sans aucune attaque nette, scintillement qui retombe. Pic à 0,14 s. Rien de sec ni de métallique."""
    I = irs()
    r = np.random.default_rng(8501)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.14, 0, 1) ** 2.0 * np.exp(-np.clip(t - 0.14, 0, None) / 0.35)
    x = lp(r.standard_normal(n), 1100, 3) * env * 4
    sub = np.sin(2 * np.pi * np.cumsum(46 + 14 * np.exp(-t / 0.2)) / SR) * env
    sh = np.zeros(n)
    for f0 in (2300, 3100, 4200):
        sh += reso(r.standard_normal(n), f0, 20) * env_exp(t, 0.1, 0.5)
    x = nrm(x) + 0.8 * nrm(sub) + 0.12 * nrm(sh)
    y = lp(x, 3500)
    return finir(nrm(y), 0.06, 0.6, I["salle"], 0.3)


def s_horloge_tictac(d=4.0):
    """Horloge murale du croque-mort (boucle de 4 s) : « tic… tac… » lent à chaque seconde, bois et laiton, la salle
    vide autour."""
    I = irs()
    r = np.random.default_rng(8601)
    n = int(round(d * SR))
    x = np.zeros(n)
    tk = tt(0.2)
    for k in range(int(d)):
        f = 1.0 if k % 2 == 0 else 0.78
        c = modes_amortis(r, tk, [(f * 1900, 1.0, 0.012), (f * 3700, 0.5, 0.008), (f * 640, 0.6, 0.03)], flou=0.5)
        poser(x, nrm(c) * np.exp(-tk / 0.05), float(k), 1.0)
    return finir(nrm(x), 0.0003, 0.1, I["salle"], 0.18)


def s_soupir(d=1.7):
    """Soupir du croque-mort qui s'ennuie : grande expiration lasse (« haaah »), voix soufflée qui retombe (1,7 s)."""
    I = irs()
    r = np.random.default_rng(8701)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.3, 0, 1) ** 1.3 * np.clip((d - t) / 0.7, 0, 1) ** 1.5
    souffle = r.standard_normal(n)
    f1 = 700 - 250 * t / d
    s = balayage_reso(souffle, f1, 4) + 0.6 * balayage_reso(souffle, 1200 - 300 * t / d, 5)
    v = P.voyelle(r, "a", d - 0.1, 135, 98, 1.0, h=0.2, souffle=0.9, rauque=0.05, attaque=0.2, relache=0.5)
    x = nrm(s) * env + 0.35 * np.pad(nrm(v), (0, max(0, n - len(v))))[:n] * env
    return finir(nrm(x), 0.05, 0.4, I["salle"], 0.15)


def s_tintement_piece(d=1.6):
    """Une pièce glissée dans la bouche d'Elmer : petit « tic » du métal sur les dents (0,0 s), tintement clair et
    long (0,01-1,4 s), brillance qui scintille. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(8801)
    n = int(round(d * SR))
    t = tt(d)
    x = cloche(3150, d, 0.34, r, partiels=((1.0, 1.0, 1.0), (2.32, 0.4, 0.55), (4.1, 0.2, 0.3), (6.3, 0.08, 0.15)))
    x += 0.5 * cloche(4750, d, 0.2, r, partiels=((1.0, 1.0, 1.0), (2.4, 0.3, 0.5)))
    x *= np.minimum(1, t / 0.0008)
    tk = tt(0.02)
    tic = nrm(bp(r.standard_normal(len(tk)), 2000, 8000) * env_exp(tk, 0.0002, 0.003))
    poser(x, tic * 0.7, 0.0, 1.0)
    scin = hp(r.standard_normal(n), 7000) * grain(r, n, 0.9, 500) * env_exp(t, 0.01, 0.4)
    x = nrm(x) + 0.15 * nrm(scin)
    return finir(nrm(x), 0.0002, 0.4, I["air"], 0.14)


def s_cloche_boutique(d=2.6):
    """Clochette de la porte de la boutique : quatre coups de clochette sur ressort qui s'éteignent (0,0-0,6 s), jingle
    qui s'apaise (2,6 s). Premier coup à 0,0 s."""
    I = irs()
    r = np.random.default_rng(8901)
    n = int(round(d * SR))
    x = np.zeros(n)
    for t0, g, f in [(0.0, 1.0, 2640), (0.13, 0.8, 2700), (0.3, 0.55, 2610), (0.5, 0.35, 2680)]:
        c = cloche(f, 1.6, 0.5, r, partiels=((1.0, 1.0, 1.0), (2.41, 0.45, 0.5), (5.9, 0.2, 0.25)))
        poser(x, fondu(c, 0.0004, 0.3), t0, g)
    tj = tt(1.5)
    jing = hp(r.standard_normal(len(tj)), 5500) * grain(r, len(tj), 0.85, 600) * env_exp(tj, 0.004, 0.25)
    poser(x, nrm(jing), 0.05, 0.25)
    return finir(nrm(x), 0.0002, 0.6, I["salle"], 0.2)


# ---------- instruments de la musique ----------
def i_boite(f, vel, r):
    """Boîte à musique : lame d'acier pincée (partiels 1 : 2,76 : 5,4 qui s'éteignent vite), petit « tic » du peigne
    et une très légère instabilité de hauteur (cylindre qui tourne un peu faux)."""
    d = float(np.clip(0.9 + 400 / f, 1.0, 2.4))
    t = tt(d)
    y = np.zeros(len(t))
    ft = f * (1 + 0.004 * np.sin(2 * np.pi * 3.1 * t + r.random() * 6))
    for ratio, a, tau in [(1.0, 1.0, 0.9), (2.76, 0.32, 0.28), (5.4, 0.14, 0.1), (8.9, 0.05, 0.04)]:
        if f * ratio < 14000:
            y += a * np.sin(2 * np.pi * np.cumsum(ft * ratio) / SR + r.random() * 6) * env_exp(t, 0.0004, tau * (d / 1.5) ** 0.5)
    tc = tt(0.02)
    tic = bp(r.standard_normal(len(tc)), 2500, 9000) * env_exp(tc, 0.0002, 0.004) * 0.25
    y = nrm(y)
    y[:len(tc)] += tic
    return fondu(nrm(y) * vel, 0.0002, 0.4)


def i_orgue(f, vel, dur, r, clair=1.0):
    """Orgue de foire : jeux de anches (dents de scie à bande limitée) à 8' et 4', souffle de soufflet, petit « chiff »
    d'attaque, un tremblement de pression lent. Nasillard, un peu faux, inquiétant."""
    d = dur + 0.16
    t = tt(d)
    env = (1 - np.exp(-t / 0.018)) * np.clip((dur + 0.1 - t) / 0.08, 0, 1) * (1 + 0.35 * np.exp(-t / 0.04))
    vib = 1 + 0.0035 * np.sin(2 * np.pi * 5.8 * t + r.random() * 6)
    y = np.zeros(len(t))
    for oct_, g, fc in [(1.0, 1.0, 2400 * clair), (2.0, 0.45, 3200 * clair), (1.005, 0.5, 1800 * clair)]:
        ph = 2 * np.pi * np.cumsum(f * oct_ * vib) / SR
        N = int(min(22, 7000 / (f * oct_)))
        for k in range(1, N + 1):
            y += g * np.sin(k * ph) / k ** 0.95 / np.sqrt(1 + (k * f * oct_ / fc) ** 4)
    souffle = bp(r.standard_normal(len(t)), 1200, 4500) * env_exp(t, 0.004, 0.035) * 0.3
    return nrm((y + souffle * 3) * env) * vel


# ---------- ambiances de foire ----------
ORGUE_MEL = [  # valse mineure de manège : (temps dans la mesure, note MIDI, durée en temps) pour chaque mesure
    [(0, 76, 1), (1, 81, 1), (2, 76, 1)], [(0, 72, 1), (1, 76, 1), (2, 72, 1)], [(0, 74, 1), (1, 77, 1), (2, 74, 1)],
    [(0, 72, 1), (1, 69, 1), (2, 72, 1)], [(0, 71, 1), (1, 76, 1), (2, 80, 1)], [(0, 81, 1.5), (1.5, 80, 0.5), (2, 81, 1)],
    [(0, 77, 1), (1, 74, 1), (2, 71, 1)], [(0, 69, 2), (2, 68, 1)],
]
ORGUE_ACC = [("Am", 45), ("Am", 45), ("Dm", 38), ("Am", 45), ("E", 40), ("Am", 45), ("Dm", 38), ("E", 40)]
ACC_NOTES = {"Am": [57, 60, 64], "Dm": [57, 62, 65], "E": [56, 59, 64]}


def s_orgue_foire(d=9.6):
    """Orgue de foire qui joue une valse mineure de manège (boucle de 9,6 s = 8 mesures à 3 temps de 0,4 s) : mélodie
    nasillarde, basse « oum », accords « pa-pa », petite caisse. Lointain, un peu faux, jamais joyeux."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(9001)
    L, R = np.zeros(n), np.zeros(n)
    beat = 0.4
    for rep in range(2):
        for m in range(8):
            t_m = (rep * 8 + m) * 3 * beat
            if t_m >= D:
                continue
            for b, midi, ln in ORGUE_MEL[m]:
                poser_st(L, R, i_orgue(n2f(midi), 0.75, ln * beat * 0.92, r), t_m + b * beat, 0.34, 0.25)
            nom, bas = ORGUE_ACC[m]
            poser_st(L, R, i_orgue(n2f(bas), 0.9, beat * 0.8, r, 0.5), t_m, 0.34, -0.3)
            for b in (1, 2):
                for mm in ACC_NOTES[nom]:
                    poser_st(L, R, i_orgue(n2f(mm), 0.55, beat * 0.5, r, 0.7), t_m + b * beat, 0.12, -0.15)
            poser_st(L, R, PK.p_caisse_claire(0.45, r), t_m + 2 * beat, 0.09, 0.0)
    y = reverb(st(lp(L, 5000), lp(R, 5000)), I["loin"], 0.4)[:n]
    return boucler(y, 0.8)


def s_foule_foraine(d=10.0):
    """Foule de fête foraine (boucle de 10 s) : dizaines de voix, rires, cris d'enfants, pas sur la sciure, un coup
    de cloche de stand de temps en temps. Joyeux et lointain."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(9101)
    L, R = np.zeros(n), np.zeros(n)
    for k in range(int(D * 6.5)):
        f, e, pan = P.homme(r)
        f *= r.choice([1.0, 1.0, 1.7, 2.1])                  # hommes, femmes, enfants
        dv = r.uniform(0.15, 0.45)
        v = P.voyelle(r, r.choice(["a", "o", "eu", "an", "i", "e"]), dv, f * r.uniform(1.0, 1.2), f * r.uniform(0.8, 1.0), e,
                      h=r.uniform(0.0, 0.04), rauque=r.uniform(0.1, 0.3))
        poser_st(L, R, v, r.uniform(0, D - 0.5), r.uniform(0.15, 0.55), pan)
    for k in range(5):                                       # rires
        t0, pan = r.uniform(0, D - 2), r.uniform(-0.8, 0.8)
        poser_st(L, R, rire_phrase(r, int(r.integers(3, 6)), r.choice([150.0, 230.0, 300.0])), t0, 0.28, pan)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(9110 + c)
        pas = bp(rc.standard_normal(n), 600, 4500) * grain(rc, n, 0.5, 40) * (0.5 + 0.5 * lent(D, 1.4, 9112 + c))
        buf += nrm(pas) * 0.12
    for t0 in (2.3, 6.9):
        poser_st(L, R, fondu(cloche(2200, 1.2, 0.35, r), 0.0003, 0.3), t0, 0.07, 0.5)
    y = reverb(st(lp(L, 4500), lp(R, 4500)), I["loin"], 0.3)[:n]
    return boucler(y, 0.8)


# ---------- étapes de l'histoire ----------
def s_pinceau_geant(d=2.2):
    """Pinceau géant chargé de peinture fluo : coup large et mouillé de gauche à droite (0,1-1,6 s), peinture qui
    clapote, petit « flop » en levant le pinceau (2,0 s). Ça glisse, rien de sec."""
    I = irs()
    r = np.random.default_rng(9201)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip((t - 0.1) / 0.3, 0, 1) * np.clip((1.65 - t) / 0.3, 0, 1) * (0.75 + 0.25 * np.sin(2 * np.pi * 1.4 * t))
    poils = bp(r.standard_normal(n), 900, 6500) * grain(r, n, 0.6, 700) * env
    mouille = lp(r.standard_normal(n), 520) * env * 1.4
    clap = np.zeros(n)
    for k in range(18):
        tk = tt(0.06)
        poser(clap, np.sin(2 * np.pi * np.cumsum(r.uniform(260, 520) + 300 * np.exp(-tk / 0.02)) / SR) * env_exp(tk, 0.003, 0.02),
              r.uniform(0.15, 1.6), r.uniform(0.15, 0.5))
    tf = tt(0.2)
    flop = np.sin(2 * np.pi * np.cumsum(420 - 250 * tf / 0.2) / SR) * env_exp(tf, 0.004, 0.05) + 0.4 * bp(r.standard_normal(len(tf)), 300, 2000) * env_exp(tf, 0.004, 0.03)
    poser(clap, nrm(flop), 1.95, 0.5)
    x = nrm(poils) * 0.7 + nrm(mouille) * 0.5 + clap * 0.6
    return finir(nrm(x), 0.01, 0.2, I["studio"], 0.12)


def s_tampon_mannequin(d=1.1):
    """Gros tampon de caoutchouc « MANNEQUIN » : coup sourd du manche (0,0 s), « splotch » d'encre grasse (0,01 s),
    rebond du bois (0,11 s). Plus lourd et plus gras que le tampon d'année. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(9301)
    n = int(round(d * SR))
    t = tt(d)
    sourd = np.sin(2 * np.pi * np.cumsum(78 + 50 * np.exp(-t / 0.018)) / SR) * env_exp(t, 0.0012, 0.08)
    gras = bp(r.standard_normal(n), 250, 1800) * env_exp(t, 0.004, 0.045)
    claque = bp(r.standard_normal(n), 900, 5200) * env_exp(t, 0.0003, 0.007)
    bois = modes_amortis(r, t, [(520, 1.0, 0.03), (1300, 0.6, 0.018), (2300, 0.3, 0.008)], flou=0.5)
    x = 0.9 * nrm(sourd) + 0.7 * nrm(gras) + 0.7 * nrm(claque) + 0.5 * nrm(bois)
    rebond = nrm(modes_amortis(r, tt(0.2), [(560, 1.0, 0.025), (1400, 0.5, 0.012)], flou=0.4))
    poser(x, rebond, 0.11, 0.25)
    return finir(nrm(x), 0.0003, 0.2, I["studio"], 0.12)


def s_pince_metal(d=1.0):
    """Pince du légiste : « clic » du métal qui se referme sur la pièce (0,0 s), deux petits « tic » de crémaillère
    (0,12 et 0,19 s), frottement doux de la pièce qu'on sort (0,3-0,7 s), minuscule tintement à la fin (0,78 s)."""
    I = irs()
    r = np.random.default_rng(9401)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    tk = tt(0.15)
    for t0, g in [(0.0, 1.0), (0.12, 0.45), (0.19, 0.4)]:
        c = modes_amortis(r, tk, [(3100, 1.0, 0.03), (5400, 0.7, 0.02), (8200, 0.35, 0.012)], flou=0.4)
        poser(x, nrm(c), t0, g)
    fr = hp(r.standard_normal(n), 3500) * np.clip((t - 0.3) / 0.1, 0, 1) * np.clip((0.7 - t) / 0.1, 0, 1) * grain(r, n, 0.7, 600) * 0.2
    x = x + fr
    ti = cloche(5200, 0.5, 0.12, r, partiels=((1.0, 1.0, 1.0), (2.4, 0.3, 0.5)))
    poser(x, ti, 0.78, 0.2)
    return finir(nrm(x), 0.0003, 0.15, I["studio"], 0.12)


def s_betonniere(d=8.0):
    """Bétonnière en marche (boucle de 8 s) : tambour qui tourne (un tour toutes les 1,6 s), gravier et béton qui
    roulent, petit moteur qui tousse. Plein de médiums, bien présent."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = np.random.default_rng(9510 + c)
        tour = 0.55 + 0.45 * np.sin(2 * np.pi * t / 1.6 + 1.0 * c) ** 2
        gravier = bp(rc.standard_normal(n), 500, 4200) * grain(rc, n, 0.5, 90) * tour
        masse = lp(rc.standard_normal(n), 240) * tour * 3
        moteur = np.zeros(n)
        for k in range(int(D * 20)):
            tk = tt(0.04)
            poser(moteur, np.sin(2 * np.pi * 70 * tk) * env_exp(tk, 0.001, 0.012), k / 20, 0.5 + 0.3 * rc.random())
        out.append(nrm(gravier) * 0.7 + nrm(masse) * 0.45 + nrm(moteur) * 0.25)
    return boucler(reverb(st(*out), I["air"], 0.1)[:n], 0.8)


def s_beton_coule(d=4.5):
    """Béton qui coule de la goulotte : jet épais et lourd (0,2-3,8 s), gargouillis, éclaboussures molles qui comblent
    la tombe, dernier glou (4,5 s). Gris, gras, sans éclat."""
    I = irs()
    r = np.random.default_rng(9601)
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip((t - 0.15) / 0.4, 0, 1) * np.clip((3.9 - t) / 0.6, 0, 1) ** 0.8 * (0.8 + 0.2 * lent(d, 2, 9602))
    jet = lp(r.standard_normal(n), 900) * env * 3
    masse = lp(r.standard_normal(n), 200) * env * 3
    gar = np.zeros(n)
    for k in range(70):
        tg = tt(0.12)
        f0 = r.uniform(140, 420)
        poser(gar, np.sin(2 * np.pi * np.cumsum(f0 + r.uniform(60, 220) * tg / 0.12) / SR) * env_exp(tg, 0.01, 0.035), r.uniform(0.2, 3.9), r.uniform(0.2, 0.8) * (env[int(min(n - 1, r.uniform(0.2, 3.9) * SR))] if False else 1))
    gar = gar * env
    sp = bp(r.standard_normal(n), 400, 2500) * grain(r, n, 0.8, 60) * env * 0.5
    x = nrm(jet) * 0.6 + nrm(masse) * 0.6 + nrm(gar) * 0.4 + nrm(sp) * 0.3
    return finir(nrm(x), 0.02, 0.35, I["air"], 0.1)


def s_truelle(d=2.2):
    """Dernier coup de truelle : trois longs passages de métal sur du béton frais (0,05-1,5 s), de plus en plus doux,
    puis une petite tape plate (1,75 s) : c'est lissé. Tape à 1,75 s."""
    I = irs()
    r = np.random.default_rng(9701)
    n = int(round(d * SR))
    t = tt(d)
    x = np.zeros(n)
    for t0, du, g in [(0.05, 0.5, 1.0), (0.6, 0.5, 0.8), (1.15, 0.45, 0.55)]:
        tl = tt(du)
        h = np.sin(np.pi * tl / du) ** 1.2
        bruit = bp(r.standard_normal(len(tl)), 1400, 7000) * grain(r, len(tl), 0.45, 1200) * h
        mouille = lp(r.standard_normal(len(tl)), 700) * h * 1.5
        poser(x, nrm(bruit) * 0.6 + nrm(mouille) * 0.5, t0, g)
    tp = tt(0.3)
    tape = nrm(modes_amortis(r, tp, [(190, 1.0, 0.03), (480, 0.7, 0.015)], flou=0.5)) + 0.5 * nrm(bp(r.standard_normal(len(tp)), 800, 3500) * env_exp(tp, 0.0005, 0.01))
    poser(x, tape, 1.75, 0.8)
    return finir(nrm(x), 0.01, 0.3, I["air"], 0.1)


def s_projecteur_cinema(d=8.0):
    """Projecteur de cinéma dans la salle noire (boucle de 8 s) : ronron de la lampe et du ventilateur, cliquetis
    doux du défilement, petites poussières qui crépitent. Feutré par la salle."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = np.random.default_rng(9810 + c)
        clic = np.zeros(n)
        tk = tt(0.012)
        un = lp(bp(rc.standard_normal(len(tk)), 900, 4200), 3500) * env_exp(tk, 0.0004, 0.004)
        for k in range(int(D * 24)):
            poser(clic, un, k / 24, 0.6 + 0.4 * (k % 2))
        ventil = bp(rc.standard_normal(n), 200, 1500) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t)) * 0.25
        lampe = buzz(t, 100.0, 8) * 0.06
        crepite = hp(rc.standard_normal(n), 3000) * grain(rc, n, 0.997, 400) * 1.2
        out.append(0.28 * nrm(clic) + ventil + lampe + 0.06 * nrm(crepite) + lp(rc.standard_normal(n), 120) * 0.25)
    return boucler(reverb(st(*out), I["salle"], 0.2)[:n], 0.8)


def s_frisson_foule(d=3.0):
    """Frisson de la salle de cinéma : petite inspiration collective (0,0-0,7 s), « ouh » grave de plusieurs voix qui
    monte (0,3-1,6 s), scintillement de cordes aigu qui tremble (0,6-2,6 s). Fait froid dans le dos, sans cri."""
    I = irs()
    r = np.random.default_rng(9901)
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    t = tt(d)
    insp = bp(r.standard_normal(n), 900, 4800) * np.clip(t / 0.5, 0, 1) ** 2 * np.clip((0.8 - t) / 0.15, 0, 1) * 0.5
    for pan in (-0.6, -0.2, 0.2, 0.6):
        poser_st(L, R, nrm(insp), r.uniform(0.0, 0.1), 0.2, pan)
    for k in range(4):
        f, e, pan = P.homme(r)
        v = P.voyelle(r, "ou", 1.2, f * 0.95, f * 1.18, e, h=0.15, souffle=0.5, rauque=0.1, attaque=0.25, relache=0.5)
        poser_st(L, R, v, 0.3 + 0.08 * k, 0.28, pan)
    tt2 = tt(2.0)
    shim = np.zeros(len(tt2))
    for f0 in (2300, 2900, 3500):
        ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.05 * tt2 / 2.0)) / SR
        shim += np.sin(ph + 3 * np.sin(2 * np.pi * 8 * tt2))
    shim *= np.sin(np.pi * tt2 / 2.0) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * tt2) ** 2)
    poser_st(L, R, nrm(shim), 0.6, 0.1, 0.0)
    y = reverb(st(L, R), I["salle"], 0.3)[:n]
    return fondu(y, 0.05, 0.5)


def s_whoosh_bascule_1911(d=2.6):
    """Bascule vers 1911 (remonter le temps) : tourbillon de souffle qui s'élève et tourne (0,0-1,7 s), tic-tac d'horloge
    qui rembobine à toute vitesse en descendant, puis gros « fwomp » chaud et poussière à l'arrivée (1,75 s).
    Arrivée à 1,75 s : caler ce repère sur la coupe vers S04."""
    I = irs()
    r = np.random.default_rng(10001)
    n = int(round(d * SR))
    t = tt(d)
    p = np.clip(t / 1.75, 0, 1)
    fs = 250 * 14 ** p
    s = balayage_reso(r.standard_normal(n), fs, 3) * p ** 1.6 * (t < 1.75)
    tour = (0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(2 + 9 * p) / SR))
    s = s * tour
    rewind = np.zeros(n)
    tk = tt(0.03)
    tic = nrm(modes_amortis(r, tk, [(1900, 1, 0.01), (700, 0.5, 0.015)], flou=0.4))
    t0 = 0.0
    while t0 < 1.7:
        poser(rewind, tic, t0, 0.35 * (0.3 + 0.7 * t0 / 1.7))
        t0 += 0.36 - 0.3 * (t0 / 1.7) ** 0.7 + 0.01
    ta = tt(1.0)
    arr = lp(r.standard_normal(len(ta)), 700) * env_exp(ta, 0.02, 0.28) * 3
    arr += np.sin(2 * np.pi * np.cumsum(70 + 80 * np.exp(-ta / 0.05)) / SR) * env_exp(ta, 0.004, 0.2)
    poussiere = hp(r.standard_normal(len(ta)), 2500) * grain(r, len(ta), 0.9, 500) * env_exp(ta, 0.1, 0.4) * 0.25
    x = nrm(s) * 0.9 + rewind * 0.5
    poser(x, nrm(arr) + poussiere, 1.75, 0.9)
    return finir(nrm(x), 0.01, 0.4, I["salle"], 0.18)


def s_charrette_roule(d=4.8):
    """Charrette de foire tirée par la mule (boucle de 4,8 s) : sabots au trot (un « clop-clop » toutes les 0,4 s),
    roues de bois qui cahotent, essieu qui gémit, grelots du harnais."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    out = []
    for c in range(2):
        rc = np.random.default_rng(10110 + c)
        sab = np.zeros(n)
        tk = tt(0.12)
        for k in range(int(D / 0.2) + 1):
            f = 1.0 if k % 2 == 0 else 0.82
            cl = nrm(modes_amortis(rc, tk, [(f * 420, 1.0, 0.025), (f * 900, 0.6, 0.014), (f * 190, 0.8, 0.04)], flou=0.5))
            poser(sab, cl, k * 0.2 + 0.01 * rc.standard_normal(), 1.0 if k % 2 == 0 else 0.75)
        roue = bp(rc.standard_normal(n), 120, 1100) * grain(rc, n, 0.6, 60) * 1.2
        essieu = P.grincement(rc, D, 4.0, 7.0, modes=((310, 8, 1.0), (690, 8, 0.6), (1500, 6, 0.2)))
        grelot = hp(rc.standard_normal(n), 5500) * grain(rc, n, 0.93, 500) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.5 * t) ** 2)
        out.append(0.8 * nrm(sab) + 0.45 * nrm(roue) + 0.18 * nrm(essieu) + 0.1 * nrm(grelot))
    return boucler(reverb(st(*out), I["air"], 0.1)[:n], 0.6)


def s_cercueil_pose(d=1.4):
    """Cercueil posé sur le sol ou dans la fosse : coup creux de bois (0,0 s), résonance de la caisse, petit glissement
    de sable (1,4 s). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(10201)
    n = int(round(d * SR))
    t = tt(d)
    creux = nrm(modes_amortis(r, t, [(110, 1.0, 0.22), (240, 0.8, 0.14), (410, 0.5, 0.09), (880, 0.3, 0.04)], flou=0.5))
    sourd = np.sin(2 * np.pi * np.cumsum(64 + 40 * np.exp(-t / 0.03)) / SR) * env_exp(t, 0.002, 0.14)
    claque = bp(r.standard_normal(n), 600, 3200) * env_exp(t, 0.0004, 0.01)
    sable = lp(hp(r.standard_normal(n), 800), 4000) * grain(r, n, 0.7, 300) * env_exp(t, 0.06, 0.35)
    x = nrm(creux) + 0.8 * nrm(sourd) + 0.4 * nrm(claque) + 0.15 * nrm(sable)
    return finir(nrm(x), 0.0004, 0.3, I["air"], 0.14)


def s_tape_main(d=0.5):
    """Deux forains qui se tapent dans la main (« clac ! ») : une claque nette (0,0 s) et un petit rire complice
    (0,2 s). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(10301)
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, P.p_clap(1.0, r), 0.0, 1.0)
    for i, t0 in enumerate((0.2, 0.31)):
        v = P.voyelle(r, "a", 0.08, 150 + 15 * i, 135, 1.0, h=0.02, rauque=0.3)
        poser(x, v, t0, 0.25)
    return finir(nrm(x), 0.0002, 0.1, I["air"], 0.1)


# =====================================================================================================
# 3. Catalogue
# =====================================================================================================
REUTILISES = ["tampon_claque", "mondo_apparait", "whoosh_coupe_a", "whoosh_coupe_b", "whoosh_recul", "pinceau_un", "corde_grince",
              "ding_compteur", "tic_compteur_a", "tic_compteur_b", "tics_roulement_court"]
PLANS_REUTILISES = {
    "tampon_claque": "S01 « 1976 », S04 « 1911 », S09 tampons 1916 / 1933 / 1967 / 1976, S12 « 1977 » : le coup de tampon d'année",
    "mondo_apparait": "S04, S10, S13 : l'entrée de Mondo (les trois moments)",
    "whoosh_coupe_a": "Coupes S01->S02, S03->S04 (en plus de whoosh_bascule_1911 ?), S05->S06, S08->S09, S10->S11, S12->S13",
    "whoosh_coupe_b": "Coupes S02->S03, S04->S05, S06->S07, S07->S08, S11->S12",
    "whoosh_recul": "S13 recul sur l'écran du cinéma ; S03 recul du technicien si on veut un souffle",
    "pinceau_un": "S10 petit coup de pinceau en plus du pinceau géant (retouche)",
    "corde_grince": "S01-S02 la potence de décor et la corde sous les bras d'Elmer qui grincent ; S12 le cercueil descendu dans la fosse",
    "ding_compteur": "S05 « 46 $ » : le compteur s'arrête",
    "tic_compteur_a": "S05 le compteur « 46 $ » qui monte (un tic par palier)",
    "tic_compteur_b": "S05 (alterner avec a)",
    "tics_roulement_court": "S05 le compteur « 46 $ » qui roule jusqu'au chiffre",
}


def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    cat = {
        "ambiance_train_fantome": (s_ambiance_train_fantome, "Ambiance du train fantôme : nappe grave, néons qui bourdonnent et vacillent, grincements de rails lointains, clics de décor. Boucle de 10 s.", "S01 (fond de toute la scène), S02, S03, S09 entrée du train fantôme, S10 atelier si besoin (très bas)", "ambiance", B_),
        "neon_gresille": (s_neon_gresille, "Néon qui s'allume en grésillant (0,0-0,9 s, tremblements) puis bourdonne en continu (3,4 s). Allumage franc à 0,95 s.", "S01 néons verts et violets de la façade ; S09 entrée de train fantôme", "bruitage", {"repere_s": {"allume": 0.95}}),
        "grincement_wagonnet": (s_grincement_wagonnet, "Le wagonnet à tête de monstre : roues qui cliquettent sur les rails, plainte du métal (1,9 s).", "S01 le wagonnet à l'arrêt qui bouge un peu ; S09 l'entrée du train fantôme", "bruitage", {}),
        "rire_carton_loin": (s_rire_carton_loin, "Rire de poupée de carton très loin : « ha-ha-ha-ha » mécaniques dans un haut-parleur fatigué, ronron du moteur (2,8 s).", "S01 sur « train fantôme » (décors de carton qui rient au loin) ; S03 avant la révélation (très bas)", "bruitage", {"repere_s": {"premier_ha": 0.25}}),
        "camera_16mm": (s_camera_16mm, "Caméra 16 mm qui tourne : moteur à ressort et déclic de la fenêtre à 24 images/s. Boucle de 6 s.", "S01-S03 la caméra de l'équipe de télé en marche (bas sous la voix)", "ambiance", B_),
        "claquement_projecteur": (s_claquement_projecteur, "Gros projecteur de tournage allumé : interrupteur qui claque (0,0 s), tic du filament, bourdonnement qui retombe (1,1 s). Impact à 0,0 s.", "S01 les deux projecteurs qui s'allument ; S02-S03 un projecteur qui braque le mannequin", "bruitage", {"repere_s": {"impact": 0.0}}),
        "bras_craque": (s_bras_craque, "Le bras se détache : craquement sec (0,0 s), petit « tic » de l'os (0,09 s), éclats qui tombent (0,2-0,55 s). Tout est sec, rien de répugnant. Craquement à 0,0 s.", "S02 sur « détache » (caler 0,0 s sur le décrochage du bras)", "bruitage", {"repere_s": {"craque": 0.0, "os": 0.09}}),
        "coup_sourd": (s_coup_sourd, "Coup sourd de la révélation : choc très grave (0,0 s), le sol qui tremble, queue de salle profonde (2,8 s). La musique est coupée autour.", "S03 sur « homme » (impact à 0,0 s, juste après le silence)", "habillage", {"repere_s": {"impact": 0.0}, "gain_db": -9.0}),
        "vent_prairie": (s_vent_prairie, "Vent chaud de la prairie de l'Oklahoma, herbes qui frissonnent, sifflement dans les fils du télégraphe. Boucle de 10 s.", "S04 le train arrêté dans la prairie ; S05 la grange au crépuscule ; S12 cimetière (très bas)", "ambiance", B_),
        "train_vapeur_souffle": (s_train_vapeur_souffle, "Locomotive à vapeur à l'arrêt : « chhh-chhh » lent, vapeur qui fuit, bielles, chaudière. Boucle de 6 s.", "S04 le train arrêté (fond), S05 Elmer ressort du wagon", "ambiance", B_),
        "sifflet_vapeur": (s_sifflet_vapeur, "Sifflet de locomotive : accord de deux tuyaux avec jet de vapeur, tient 1,5 s puis retombe (2,6 s). Départ à 0,0 s.", "S04 le train qui siffle à l'arrivée (« braque un train »)", "bruitage", {"repere_s": {"depart": 0.0}}),
        "freins_train": (s_freins_train, "Le train freine : crissement métallique qui descend (0,0-3,0 s), air comprimé, petit coup de tampon à l'arrêt (3,25 s).", "S04 le train s'arrête dans la prairie, tout début du plan (caler 3,25 s sur l'arrêt)", "bruitage", {"repere_s": {"arret": 3.25}}),
        "cruches_tintent": (s_cruches_tintent, "Deux cruches de terre qui s'entrechoquent : « tonk » creux (0,0 s), deuxième plus aigu (0,3 s), clapotis du whisky (1,6 s).", "S05 sur « cruches » : Elmer ressort avec une cruche sous chaque bras", "bruitage", {"repere_s": {"tonk": 0.0, "tonk2": 0.3}}),
        "porte_grange": (s_porte_grange, "Porte de grange : bois qui gémit sur ses gonds (0,0-1,9 s), butée de bois (2,0 s).", "S05 la porte de la grange (juste avant l'éclat de lumière)", "bruitage", {"repere_s": {"butee": 2.0}}),
        "corbeaux_envol": (s_corbeaux_envol, "Corbeaux qui s'envolent : croassements rauques de plus en plus nombreux (0,0-2,0 s), claquements d'ailes qui s'éloignent (3,4 s).", "S05 sur « l'abat » (juste après l'éclat de lumière : caler 0,0 s sur l'envol)", "bruitage", {"repere_s": {"envol": 0.0}}),
        "eclat_etouffe": (s_eclat_etouffe, "Éclat lumineux ÉTOUFFÉ : gonflement mou sans attaque nette, « fwoomp », scintillement. AUCUN coup de feu net. Pic à 0,14 s.", "S05 sur « l'abat » : l'éclair à la porte de la grange (caler 0,14 s sur le pic de lumière)", "bruitage", {"repere_s": {"pic": 0.14}, "gain_db": -12.0}),
        "horloge_tictac": (s_horloge_tictac, "Horloge murale du croque-mort : un « tic… tac… » par seconde, bois et laiton. Boucle de 4 s.", "S06 la boutique du croque-mort qui attend devant l'horloge (bas)", "ambiance", B_),
        "soupir": (s_soupir, "Soupir lassé du croque-mort : grande expiration soufflée qui retombe (1,7 s).", "S06 « personne ne réclame son corps » : il soupire", "bruitage", {"repere_s": {"debut": 0.0}}),
        "tintement_piece": (s_tintement_piece, "Pièce glissée dans la bouche d'Elmer : « tic » du métal sur les dents (0,0 s), tintement clair (1,4 s), scintillement. Impact à 0,0 s.", "S07 sur « pièce » / « bouche » (caler 0,0 s sur le dépôt de la pièce) ; S11 la pièce de 1924 sortie à la pince (plus bas)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "cloche_boutique": (s_cloche_boutique, "Clochette de la porte de boutique : quatre coups sur ressort qui s'éteignent, jingle (2,6 s). Premier coup à 0,0 s.", "S06 / S07 un client entre dans la boutique ; S08 les faux frères entrent", "bruitage", {"repere_s": {"premier_coup": 0.0}}),
        "orgue_foire": (s_orgue_foire, "Orgue de foire qui joue une valse mineure de manège : mélodie nasillarde, basse, accords, petite caisse. Boucle de 9,6 s.", "S09 tente de fête foraine (fond, avec foule_foraine) ; S13 si on veut un souvenir lointain", "ambiance", B_),
        "foule_foraine": (s_foule_foraine, "Foule de fête foraine : voix, rires, enfants, pas sur la sciure, cloche de stand. Boucle de 10 s.", "S09 la tente rayée et la foule ; S07 la file de curieux (très bas)", "ambiance", B_),
        "pinceau_geant": (s_pinceau_geant, "Pinceau géant de peinture fluo : coup large et mouillé (0,1-1,6 s), clapotis, « flop » en levant (2,0 s).", "S10 le pinceau recouvre Elmer d'orange fluo (alterner avec pinceau_un pour les couches suivantes)", "bruitage", {"repere_s": {"debut": 0.1, "flop": 1.95}}),
        "tampon_mannequin": (s_tampon_mannequin, "Gros tampon de caoutchouc « MANNEQUIN » : coup sourd, encre grasse, rebond du bois (1,1 s). Impact à 0,0 s.", "S10 l'étiquette « MANNEQUIN » collée sur Elmer (caler 0,0 s sur le collage)", "habillage", {"repere_s": {"impact": 0.0}}),
        "pince_metal": (s_pince_metal, "Pince du légiste : clic du métal sur la pièce (0,0 s), crémaillère (0,12 / 0,19 s), frottement doux, minuscule tintement (0,78 s).", "S11 le légiste sort la pièce de la bouche (caler 0,0 s sur la prise)", "bruitage", {"repere_s": {"prise": 0.0, "tintement": 0.78}}),
        "betonniere": (s_betonniere, "Bétonnière en marche : tambour, gravier, moteur qui tousse. Boucle de 8 s.", "S12 la bétonnière arrive et tourne (fond, avant le béton qui coule)", "ambiance", B_),
        "beton_coule": (s_beton_coule, "Béton qui coule de la goulotte : jet épais (0,2-3,8 s), gargouillis, éclaboussures molles (4,5 s).", "S12 le béton recouvre la tombe (caler le début sur l'ouverture de la goulotte)", "bruitage", {"repere_s": {"debut": 0.15}}),
        "truelle": (s_truelle, "Dernier coup de truelle : trois passages doux de métal sur du béton frais (0,05-1,5 s), tape plate (1,75 s). Tape à 1,75 s.", "S12 sur « jamais » : le béton lissé (caler 1,75 s sur la tape)", "bruitage", {"repere_s": {"tape": 1.75}}),
        "projecteur_cinema": (s_projecteur_cinema, "Projecteur de cinéma dans la salle noire : lampe, ventilateur, défilement doux, poussières. Boucle de 8 s.", "S13 la salle de cinéma (fond, sous la voix)", "ambiance", B_),
        "frisson_foule": (s_frisson_foule, "Frisson de la salle : inspiration collective, « ouh » grave de plusieurs voix qui monte, cordes aiguës qui tremblent (3,0 s).", "S13 les spectateurs frissonnent (sur « She Freak » ou à l'apparition de la petite silhouette orange)", "bruitage", {"repere_s": {"debut": 0.0, "pic": 1.2}}),
        "whoosh_bascule_1911": (s_whoosh_bascule_1911, "Remonter le temps : tourbillon qui s'élève, tic-tac qui rembobine, grand « fwomp » chaud à l'arrivée (1,75 s) (2,6 s).", "Coupe S03 -> S04 : caler 1,75 s sur la première image du flash-back sépia (donc commencer 1,75 s avant)", "habillage", {"repere_s": {"arrivee": 1.75}}),
        "charrette_roule": (s_charrette_roule, "Charrette de foire tirée par la mule : sabots au trot, roues de bois, essieu qui gémit, grelots. Boucle de 4,8 s.", "S08 la charrette file avec le cercueil (de la porte jusqu'à la sortie du plan)", "ambiance", B_),
        "cercueil_pose": (s_cercueil_pose, "Cercueil posé : coup creux de bois (0,0 s), résonance de la caisse, glissement de sable (1,4 s). Impact à 0,0 s.", "S06 le cercueil dressé dans le coin ; S08 chargé sur la charrette ; S12 posé au fond de la fosse", "bruitage", {"repere_s": {"impact": 0.0}}),
        "tape_main": (s_tape_main, "Deux forains qui se tapent dans la main : « clac ! » net (0,0 s) et petit rire complice (0,2 s). Impact à 0,0 s.", "S08 les forains se tapent dans la main dès la porte passée", "bruitage", {"repere_s": {"clac": 0.0}}),
    }
    ancien = PS.catalogue(M)
    for nom in REUTILISES:
        fn, desc, plans, categorie, extra = ancien[nom]
        cat[nom] = (fn, desc + " (repris des vidéos précédentes)", PLANS_REUTILISES.get(nom, plans), categorie, extra)
    return cat


GROUPES = [("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b")]


# =====================================================================================================
# 4. La musique : boîte à musique inquiétante (1976), western (1911), orgue de foire (montage), mystère (fin)
# =====================================================================================================
THEME = [  # le thème de la boîte à musique, valse lente en la mineur (temps, note MIDI) ; 24 temps
    (0, 69), (1, 72), (2, 76), (3, 81), (4, 76), (5, 72), (6, 71), (7, 74), (8, 77), (9, 76), (10, 74), (11, 71),
    (12, 69), (13, 72), (14, 76), (15, 81), (16, 80), (17, 76), (18, 74), (19, 72), (20, 71), (21, 69),
]
THEME_BASSE = [(0, 45), (3, 45), (6, 40), (9, 40), (12, 45), (15, 45), (18, 38), (21, 40)]


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(7700)
    sections = {}
    info = {"temps_forts": [], "sections": [], "trous": []}
    T_FIN = M.d["fin"]["from"] / FPS
    mot = M.mot

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, s=0.004):
        return t0 + float(np.clip(r.normal(0, s), -2.5 * s, 2.5 * s))

    def hv(v, s=0.06):
        return float(np.clip(v * (1 + r.normal(0, s)), 0.05, 1.15))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def coupe(x, dur, rel=0.03):
        return fondu(x[: int(round(dur * SR))], 0.0003, rel)

    def boite(S, m, t0, vel=0.6, g=0.22, pan=0.15, envoi=0.45):
        S["melodie"].poser(i_boite(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def orgue(S, m, t0, dur, vel=0.7, g=0.2, pan=0.1, clair=1.0, envoi=0.3, detune=0.0):
        f = n2f(m) * (1 - detune)
        S["melodie"].poser(coupe(i_orgue(f, hv(vel), dur, r, clair), dur + 0.2, 0.06), hu(t0, 0.003), g, pan, envoi)

    def pizz(S, m, t0, vel, dur, g, pan=0.0, envoi=0.2):
        S["melodie"].poser(coupe(i_pizz(n2f(m), hv(vel), r), dur), hu(t0), g, pan, envoi)

    def marimba(S, m, t0, vel, dur, g, pan=0.0, envoi=0.25):
        S["melodie"].poser(coupe(i_marimba(n2f(m), hv(vel), r), dur, 0.05), hu(t0), g, pan, envoi)

    def glock(S, m, t0, vel, g=0.1, pan=0.3):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def basse(S, m, t0, vel, dur, g=0.45):
        S["basse"].poser(coupe(i_basse(n2f(m), hv(vel), dur, r), dur + 0.15, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def nappe(S, notes, ta, tb, g, fc=1500, att=0.8, rel=0.8):
        Lp, Rp = i_nappe(notes, (tb - ta) + 0.1, fc, r, att, rel)
        S["nappe"].poser_st(Lp, Rp, ta - 0.03, g, envoi=0.5)

    def grosse(S, t0, vel, g=0.22):
        S["percussions"].poser(p_grosse(vel, r), t0, g, 0.0, 0.14)

    def tek(S, t0, vel, g, pan=0.2):
        S["percussions"].poser(p_tek(hv(vel), r), hu(t0), g, pan, 0.15)

    def wood(S, t0, vel, g, aigu=False, pan=0.0):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, pan, 0.15)

    def caisse(S, t0, vel, g=0.15, pan=0.1):
        S["percussions"].poser(PK.p_caisse_claire(hv(vel), r), hu(t0, 0.003), g, pan, 0.12)

    def cymbale(S, t0, g=0.1, d=2.0, tau=0.6):
        S["percussions"].poser(p_cymbale(r, d, tau), t0, g, 0.0, 0.2)

    def cloche_s(S, f, t0, g=0.12, d=3.0, tau=1.2):
        c = fondu(cloche(f, d, tau, r), 0.0005, 0.5)
        S["melodie"].poser(c, t0, g, 0.0, 0.5)

    # ---------- repères du texte ----------
    s = {k: M.plan(k) for k in ("S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08", "S09", "S10", "S11", "S12", "S13")}
    t_det = mot("L02", "détache")
    t_homme = mot("L03", "homme")
    t_abat = mot("L05", "abat")
    t_cruches = mot("L05", "cruches")
    t_expose = mot("L06", "expose")
    t_piece7 = mot("L07", "pièce")
    t_vrai = mot("L10", "vrai")
    t_piece11 = mot("L11", "pièce")
    t_beton = mot("L12", "béton")
    t_jamais = mot("L12", "jamais")
    t_she = mot("L13", "She")
    t_fin13 = s["S13"][1]

    # ---------- A : 1976 tendu (S01-S03) : boîte à musique, nappe grave, cœur sourd ----------
    SA = section("A")
    a0, a1 = 0.0, s["S04"][0]
    beat = 0.78
    t0 = 0.45
    while t0 < t_homme + 0.1:
        for b, midi in THEME:
            tn = t0 + b * beat
            if tn < t_homme - 0.05 and tn < a1:
                boite(SA, midi, tn, 0.62, 0.24, 0.2 * (1 if (b % 2) else -1))
        for b, midi in THEME_BASSE:
            tn = t0 + b * beat
            if tn < t_homme - 0.05:
                basse(SA, midi, tn, 0.7, beat * 2.4, 0.36)
        t0 += 22 * beat
    nappe(SA, [33, 40, 45], a0, t_homme, 0.2, 700, 1.2, 0.5)
    nappe(SA, [57, 60, 64], t_det + 0.6, t_homme, 0.12, 1400, 1.0, 0.3)                 # tension aiguë avant la révélation
    tt0 = 2 * beat
    while tt0 < t_homme - 0.5:                                                            # pouls sourd
        grosse(SA, tt0 + 0.5, 0.45 + 0.35 * min(1, tt0 / max(t_homme, 1)), 0.14)
        tek(SA, tt0 + 0.5 + beat, 0.25, 0.04)
        tt0 += 2 * beat
    fort("detache", t_det, "« détache » : toute la musique s'arrête net (trou de 0,6 s) ; le craquement est un bruitage")
    fort("homme", t_homme, "« homme » : trou de 1,5 s (silence, coup sourd par le bruitage) puis nappe seule")
    t_reprise = t_homme + 1.5                                                             # silence rompu : une note de boîte, nappe
    nappe(SA, [33, 40, 45, 52], t_reprise, a1 - 0.2, 0.2, 500, 0.8, 0.4)
    boite(SA, 81, t_reprise + 0.35, 0.5, 0.2, 0.0)
    boite(SA, 76, t_reprise + 1.25, 0.45, 0.2, 0.3)
    S_end_a = a1
    # ---------- B : 1911, western (S04-S07) ----------
    SB = section("B")
    b0, b1 = s["S04"][0], s["S08"][0]
    bt = 0.5
    ACC_W = [("Dm", 38, [62, 65, 69]), ("Dm", 38, [62, 65, 69]), ("Bb", 34, [58, 62, 65]), ("A", 33, [57, 61, 64])]
    t_gal_fin = t_abat - 0.05
    k = 0
    tb = b0 + 0.05
    while tb < t_gal_fin:                                                                 # galop de bois + basse de pizz
        nom, bas, ch = ACC_W[(k // 4) % 4]
        q = k % 4
        if q == 0:
            pizz(SB, bas + 12, tb, 0.85, 0.4, 0.4, -0.1)
        elif q == 2:
            pizz(SB, bas + 19, tb, 0.7, 0.3, 0.3, -0.1)
        else:
            for j, mm in enumerate(ch):
                pizz(SB, mm - 12 + 12, tb + j * 0.012, 0.55, 0.25, 0.2, -0.3 + 0.3 * j)
        wood(SB, tb, 0.55, 0.12, False, 0.1)
        wood(SB, tb + bt * 0.5, 0.35, 0.08, True, 0.15)
        wood(SB, tb + bt * 0.75, 0.3, 0.07, True, 0.15)
        tb += bt
        k += 1
    mel = [(0, 74, 1.5), (1.5, 77, 0.5), (2, 81, 1.0), (3, 79, 1.0), (4, 77, 1.5), (5.5, 74, 0.5), (6, 72, 1.0), (7, 74, 1.0)]
    for rep in range(2):
        for bb, midi, ln in mel:
            tn = b0 + 0.4 + (rep * 8 + bb) * bt
            if tn < t_gal_fin - 0.3:
                orgue(SB, midi, tn, ln * bt * 0.85, 0.6, 0.12, 0.2, 0.6, 0.35)
    nappe(SB, [50, 57, 62], b0, t_abat - 0.1, 0.1, 900, 0.8, 0.4)
    fort("bascule", b0, "début de S04 : bascule en 1911, galop de bois et pizzicati de western, « harmonica » d'orgue")
    for j, m_ in enumerate((76, 72, 67, 62)):                                              # « cruches » : descente comique
        marimba(SB, m_, t_cruches + 0.18 * j, 0.7, 0.3, 0.26, 0.3 - 0.2 * j)
    fort("cruches", t_cruches, "« cruches » : descente comique de marimba (46 $ seulement)")
    fort("abat", t_abat, "« l'abat » : tout s'arrête (rien n'est montré), l'éclat est un bruitage")
    t_apres = t_abat + 1.0
    s6, s7 = s["S06"][0], s["S07"][0]
    nappe(SB, [38, 45, 53], t_apres, s6 + 0.5, 0.12, 600, 0.6, 0.4)
    cloche_s(SB, 220.0, t_apres + 0.1, 0.06, 3.0, 1.4)                                    # glas lointain
    # S06 : sournois, pizz qui rôdent + boîte à musique
    t = s6 + 0.1
    bas_w = [38, 38, 41, 40]
    i6 = 0
    pas6 = 0.62
    while t < s7 - 0.1:
        pizz(SB, bas_w[i6 % 4], t, 0.8, 0.4, 0.34, -0.2)
        pizz(SB, bas_w[i6 % 4] + 12 + (3 if i6 % 2 else 0), t + pas6 * 0.5, 0.45, 0.25, 0.14, 0.3)
        tek(SB, t + pas6 * 0.5, 0.25, 0.05)
        t += pas6
        i6 += 1
    nappe(SB, [38, 45, 50, 53], s6 + 0.3, s7 - 0.1, 0.1, 700, 0.8, 0.4)
    for b, midi in THEME[:7]:                                                              # « l'expose » : le thème revient
        boite(SB, midi, t_expose - 0.2 + b * 0.5, 0.55, 0.22, 0.2)
    fort("expose", t_expose, "« l'expose » : le thème de la boîte à musique revient (1976 = 1911)")
    # S07 : la pièce
    t = s7 + 0.05
    i7 = 0
    while t < s["S07"][1] - 0.05:
        pizz(SB, 50 + (0, 3, 5, 3)[i7 % 4], t, 0.7, 0.3, 0.25, 0.2)
        tek(SB, t, 0.3, 0.05)
        t += 0.5
        i7 += 1
    for j, m_ in enumerate((88, 93)):
        glock(SB, m_, t_piece7 + 0.06 * j, 0.75, 0.13, 0.3 - 0.4 * j)
    fort("piece7", t_piece7, "« pièce » : glockenspiel qui brille (la pièce)")
    # ---------- C : montage de foire (S08-S10), orgue rapide puis déformé ----------
    SC = section("C")
    c0, c1 = s["S08"][0], s["S11"][0]
    s9a, s10a = s["S09"][0], s["S10"][0]
    PHR = [(0, 76, 1.0), (1, 81, 0.5), (1.5, 80, 0.5), (2, 81, 1.0), (3, 76, 1.0), (4, 77, 1.0), (5, 76, 0.5), (5.5, 74, 0.5),
           (6, 72, 1.0), (7, 71, 1.0), (8, 72, 1.0), (9, 76, 0.5), (9.5, 77, 0.5), (10, 81, 1.0), (11, 80, 1.0), (12, 81, 1.0),
           (13, 76, 1.0), (14, 74, 1.0), (15, 69, 1.0)]
    HARM = [("Am", 45)] * 4 + [("E", 40)] * 4 + [("Am", 45)] * 2 + [("Dm", 38)] * 2 + [("E", 40)] * 2 + [("Am", 45)] * 2
    tc, q = c0 + 0.03, 0
    total = c1 - 0.05
    while tc < total:
        p10 = float(np.clip((tc - s10a) / max(c1 - s10a, 1e-3), 0, 1)) if tc >= s10a else 0.0
        bpm = 128.0 if tc < s9a else (158.0 if tc < s10a else 158.0 - 88.0 * p10 ** 1.3)
        pas = 60.0 / bpm
        det = 0.045 * p10 ** 1.5                                                           # pitch qui s'écroule : le manège se détraque
        pos = q % 16
        nom, bas = HARM[pos]
        for bb, midi, ln in PHR:
            if bb == pos:
                orgue(SC, midi, tc, ln * pas * 0.9, 0.78, 0.16, 0.2, 1.1, 0.3, det)
        if pos % 2 == 0:
            orgue(SC, bas, tc, pas * 0.8, 0.9, 0.22, -0.3, 0.5, 0.15, det)
            basse(SC, bas, tc, 0.75, pas * 0.8, 0.28)
            grosse(SC, tc, 0.5 + 0.2 * (pos % 4 == 0), 0.16)
        else:
            for mm in ACC_NOTES[nom]:
                orgue(SC, mm, tc, pas * 0.5, 0.55, 0.07, -0.1, 0.7, 0.2, det)
            caisse(SC, tc, 0.55, 0.12)
        if pos in (6, 14) and tc < s10a:
            caisse(SC, tc + pas * 0.5, 0.5, 0.1)
        tc += pas
        q += 1
    cymbale(SC, c0, 0.1, 1.6, 0.5)
    fort("forains", c0, "S08 : l'orgue de foire entre (valse-marche mineure, 128 bpm), basse « oum » et caisse")
    fort("montage", s9a, "S09 : le montage accélère (158 bpm)")
    fort("deraille", s10a, "S10 : le manège se détraque, tempo et hauteur qui s'écroulent")
    nappe(SC, [45, 52, 57], s10a, c1 - 0.05, 0.1, 900, 0.5, 0.3)
    # ---------- D : légiste, béton, cinéma (S11-S13) ----------
    SD = section("D")
    d0 = s["S11"][0]
    # S11 : froid et clinique, notes de boîte isolées + la pièce
    for j, (m_, dt) in enumerate(((93, 0.15), (88, 0.95), (81, 1.7), (84, 2.2))):
        if d0 + dt < t_piece11 - 0.1:
            boite(SD, m_, d0 + dt, 0.45, 0.14, 0.35 - 0.2 * j)
    nappe(SD, [57, 64, 69, 76], d0 + 0.1, s["S12"][0] - 0.1, 0.1, 1500, 0.9, 0.5)
    boite(SD, 105, t_piece11 + 0.05, 0.8, 0.16, 0.2)
    boite(SD, 100, t_piece11 + 0.17, 0.7, 0.14, -0.2)
    glock(SD, 96, t_piece11 + 0.05, 0.7, 0.1, 0.0)
    fort("piece11", t_piece11, "« pièce » (1924) : tintement de boîte à musique et glockenspiel")
    # S12 : solennel, glas et nappe grave ; le béton
    s12 = s["S12"][0]
    nappe(SD, [33, 40, 45, 52], s12, t_beton, 0.2, 600, 1.0, 0.5)
    for j, tcl in enumerate(np.arange(s12 + 0.4, t_jamais - 0.8, 2.6)):
        cloche_s(SD, 146.8 if j % 2 else 110.0, float(tcl), 0.09, 4.0, 1.8)
    nappe(SD, [33, 40, 45, 52, 57], t_beton, t_jamais - 0.05, 0.22, 800, 0.4, 0.4)
    fort("beton", t_beton, "« béton » : la nappe s'épaissit et un glas grave sonne")
    for j, mm in enumerate((45, 52, 57, 64, 69)):                                          # « jamais » : accord de résolution
        pizz(SD, mm, t_jamais + j * 0.02, 0.5, 1.2, 0.18, -0.3 + 0.15 * j)
    boite(SD, 69, t_jamais + 0.1, 0.55, 0.2, 0.0)
    nappe(SD, [45, 52, 57, 60], t_jamais, s["S13"][0] + 0.2, 0.16, 800, 0.3, 0.5)
    fort("jamais", t_jamais, "« jamais » : le glas se tait, accord de la mineur qui se pose (c'est lissé)")
    # S13 : le thème en boîte à musique, mystérieux, et la chute
    s13 = s["S13"][0]
    beat13 = 0.62
    nappe(SD, [33, 45, 52], s13 + 0.1, T_FIN - 0.1, 0.18, 600, 1.0, 0.8)
    t = s13 + 0.25
    for b, midi in THEME:
        tn = t + b * beat13
        if tn < t_she - 0.2:
            boite(SD, midi, tn, 0.55, 0.22, 0.25 if b % 2 else -0.25)
    for b, midi in THEME_BASSE:
        tn = t + b * beat13
        if tn < t_she - 0.3:
            basse(SD, midi, tn, 0.6, beat13 * 2.5, 0.28)
    nappe(SD, [57, 63, 69, 75], t_she - 0.1, T_FIN - 0.1, 0.1, 1800, 0.6, 0.8)          # accord sans résolution : tritons
    for j, m_ in enumerate((93, 99, 105)):
        boite(SD, m_, t_she + 0.25 + 0.4 * j, 0.6, 0.15, -0.3 + 0.3 * j)
    fort("she", t_she, "« She Freak » : accord suspendu à triton, boîte à musique aiguë ; la musique se tient jusqu'à la fin de marque sans résoudre")
    boite(SD, 69, T_FIN - 1.7, 0.5, 0.2, 0.0)
    boite(SD, 70, T_FIN - 1.0, 0.4, 0.15, 0.2)                                              # dernière note fausse d'un demi-ton

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, équilibrage de la sonie par section, trous de silence, fondu de fin
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    fin = np.clip((T_FIN - t) / 0.9, 0, 1) ** 1.5
    masque = np.ones(n)
    trous = [(t_det - 0.04, t_det + 0.6, "détache"), (t_homme - 0.06, t_homme + 1.5, "homme"), (t_abat - 0.04, t_abat + 1.0, "abat")]
    for a, b, nom in trous:
        i0, i1 = int(a * SR), int(b * SR)
        ramp = int(0.03 * SR)
        masque[i0:i1] = 0.0
        masque[max(0, i0 - ramp):i0] = np.linspace(1, 0, i0 - max(0, i0 - ramp))
        masque[i1:i1 + ramp] = np.linspace(0, 1, len(masque[i1:i1 + ramp]))
        info["trous"].append({"nom": nom, "debut_s": round(a, 3), "fin_s": round(b, 3)})
    ir_sec = {"A": I["salle"], "B": I["air"], "C": I["studio"], "D": I["salle"]}
    EQ = {"A": {"percussions": 4.0, "melodie": 2.0}, "B": {"percussions": 7.0, "melodie": 3.0},
          "C": {"percussions": 5.0, "melodie": 1.0}, "D": {"melodie": 2.0}}
    CIBLE = {"A": -20.0, "B": -19.0, "C": -18.5, "D": -21.0}
    bornes = [("A", "1976 tendu (S01-S03)", a0, a1, "boîte à musique en la mineur (valse lente), nappe et pouls sourds ; tout s'arrête sur « détache » puis un grand trou sur « homme »"),
              ("B", "flash-back western 1911 (S04-S07)", b0, b1, "galop de bois, pizzicati, « harmonica » d'orgue ; descente comique sur « cruches » ; trou sur « l'abat » ; S06 sournois avec la boîte à musique qui revient ; pièce brillante sur S07"),
              ("C", "montage de foire (S08-S10)", c0, c1, "orgue de foire (valse-marche mineure) à 128 puis 158 bpm, qui s'écroule en tempo et en hauteur dans S10"),
              ("D", "légiste, béton, cinéma (S11-S13)", d0, T_FIN, "notes de boîte isolées (légiste), glas et nappe grave (béton), thème de la boîte à musique et accord sans résolution (cinéma), éteinte avant la fin de marque")]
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
    for nom, titre, a, b_, note in bornes:
        mix_s = sum(rendu[nom].values())
        mesure = lufs_int(mix_s[int(a * SR):int(min(b_, D) * SR)])
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -20.0, 12.0))
        gains[nom] = round(gdb, 1)
        env = np.zeros(n)
        i0, i1 = int(a * SR), int(min(b_, D) * SR)
        env[i0:i1] = 1.0
        rp = int(0.02 * SR)
        env[i0:i0 + rp] = np.linspace(0, 1, len(env[i0:i0 + rp]))
        for k in STEMS:
            stems[k] += rendu[nom][k] * 10 ** (gdb / 20) * (fin * masque)[:, None]
    # les sections se chevauchent par leurs queues de réverbération : on les laisse (elles sont déjà dans leur section)
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.44 * lp(stems["percussions"], 90, 2)
    for nom, titre, a, b_, note in bornes:
        info["sections"].append({"nom": nom, "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)), "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    return stems, info


# =====================================================================================================
# 5. Mesures, contrôles, catalogue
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
    chemin_json = MCC / "sons.json"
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
            "tonalite": "la mineur (boîte à musique), ré mineur (western), la mineur (orgue de foire), accord à triton sans résolution (fin)",
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "trous_de_silence": info["trous"], "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": fin_img,
            "coupe_musique_image": fin_img, "coupure_s": info["fin_musique_s"], "coupure_image": fin_img,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {sh["id"]: [sh["from"], sh["to"]] for sh in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain que "
                    "musique.wav (leur somme redonne musique.wav). Le repère `_coupe_musique` recommandé est à l'image "
                    "coupe_musique_image (= début de la fin de marque) : la musique s'y éteint déjà en fondu de 0,9 s, le repère "
                    "(chapitre C4 : { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' }) la coupe net par sécurité. "
                    "Trois trous de silence (détache, homme, abat) sont déjà faits dans la musique. "
                    "Si timing.ts change : python audio/mccurdy_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s_["nom"]: lufs_int(xm[int(s_["debut_s"] * SR):int(s_["fin_s"] * SR)]) for s_ in info["sections"]}
    desc_stems = {"percussions": "pouls sourd, galop de bois, caisse claire, grosse caisse, cymbale douce",
                  "basse": "basse ronde (boîte à musique, orgue de foire)",
                  "melodie": "boîte à musique, pizzicati, orgue de foire, marimba, glockenspiel, glas",
                  "nappe": "cordes tenues graves et aiguës, tension"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, les temps forts, les trous de silence et la coupure.",
        "plans": "S01 à S13 (éteinte à la fin de marque)", "categorie": "musique",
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
                                  "plans": "S01 à S13", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<24}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/mccurdy_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (tic a-b, whoosh a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30)",
                       "coupe_musique": "repère spécial `_coupe_musique` (pas un fichier) : la musique se coupe net à son image ; recommandé = _musique.coupe_musique_image",
                       "regeneration": "python audio/mccurdy_sons.py --seulement musique   (après un changement de timing.ts ou des CUES)"}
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
