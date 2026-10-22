"""Bibliothèque sonore + musique de la vidéo « le wombat et ses cubes » (série ANIMAUX, ≈ 41 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en
ligne. Les outils, instruments, mesures et plusieurs sons (tics de compteur, whoosh, pizzicati, marimba...) sont
IMPORTÉS de audio/pyramide_sons.py, audio/barrage_sons.py et audio/parachute_sons.py (ne pas renommer ces fichiers) :
ce script n'ajoute que ce qui manque (pop du cube, wombat, bush, craie, tampon, intestin, squish, applaudissements,
flash, confettis, musique espiègle).

Relancer (depuis la racine du projet) :
    python audio/wombat_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/wombat_sons.py --sans-musique         # bruitages seulement (la musique existante est gardée)
    python audio/wombat_sons.py --seulement musique    # ne refait QUE la musique (après un changement de minutage)
    python audio/wombat_sons.py --seulement pop_a,squish_b   # ne refait que ces sons
    python audio/wombat_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/wombat/son/*.wav (48 kHz, 16 bits, stéréo ; crête des bruitages à -1 dBFS : le niveau se règle au
    mixage avec gain_db_conseille) ;
  - src/blocs/wombat/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clés "_musique", "_info" ;
  - contrôles : out/blocs/wombat/son_controle/ (planches forme d'onde + spectrogramme, loudness.txt).

Le minutage vient de audio/wombat_cues.ts (esbuild + node). La musique suit les repères sonores des chapitres (CUES_Cn)
quand ils existent (pop_*, ding_compteur, tampon_rate, squish_*), sinon les mots de la voix. Un repère marque le DÉBUT
du fichier : l'instant utile est `repere_s` plus loin (la musique l'ajoute elle-même).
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
import barrage_sons as B  # noqa: E402,F401
import pyramide_sons as P  # noqa: E402
import parachute_sons as PK  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, Grille, ancres, bp, boucler, bruit_forme, clic_bois, cloche, ebur128,
    ecrire_wav, env_exp, fondu, goutte, grain, hp, i_basse, i_cor, i_glock, i_harpe, i_marimba, i_nappe, i_pizz,
    irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_doum, p_grosse,
    p_tek, p_woodblock, pan_g, poser, poser_st, reso, reverb, st, tt, voyelle, balayage_reso,
)

WOMBAT = PROJET / "src" / "blocs" / "wombat"
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "wombat" / "son"
REL_SON = "blocs/wombat/son"
CONTROLE = PROJET / "out" / "blocs" / "wombat" / "son_controle"
TMP = PROJET / "out" / "blocs" / "wombat" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON            # les planches de contrôle de pyramide_sons lisent ce dossier

POP_DECALAGE = 0.01                    # instant utile du pop dans son fichier (mesuré au lancement, voir main)
SQUISH_DECALAGE = 0.05                 # instant de la pression maximale dans squish_* (idem)


# =====================================================================================================
# 1. Minutage (audio/wombat_cues.ts -> JSON)
# =====================================================================================================
def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    bundle = TMP / "cues_sons.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "wombat_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
           f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "svg", "wav", "mp3", "woff", "woff2", "ttf")]
    try:
        r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace",
                           timeout=300)
        if r.returncode != 0:
            raise RuntimeError("esbuild a échoué : " + (r.stderr or r.stdout)[-1200:])
        r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=300)
        m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
        if not m:
            raise RuntimeError("node n'a pas imprimé le JSON : " + (r.stderr or r.stdout)[-1200:])
        data = json.loads(m.group(1))
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:  # repli : dernier minutage valide
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


def pic(x, fenetre=0.25):
    """Instant (s) du maximum d'amplitude dans les `fenetre` premières secondes (repère « utile » d'un fichier)."""
    m = np.abs(x if x.ndim == 1 else x.mean(1))[: int(fenetre * SR)]
    return round(float(np.argmax(m)) / SR, 3)


# =====================================================================================================
# 2. LE LEITMOTIV : le « pop » du cube qui apparaît
# =====================================================================================================
def pop_core(r, f_fin, d=0.7, dur_tok=0.12, rebond=1.0):
    """Un pop rond, élastique et propre : une bulle qui monte (de 0,62 à 1 fois f_fin en 40 ms) avec un petit
    rebond élastique (13 Hz, amorti), un « tok » de bois sur l'attaque et un souffle de bouchon très court."""
    t = tt(d)
    mont = 1 - np.exp(-t / 0.02)
    f = f_fin * (0.62 + 0.38 * mont) * (1 + 0.045 * rebond * np.exp(-t / 0.1) * np.sin(2 * np.pi * 13 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    corps = (np.sin(ph) + 0.32 * np.sin(2 * ph + 0.6) * np.exp(-t / 0.06)
             + 0.1 * np.sin(3 * ph + 1.1) * np.exp(-t / 0.03)) * env_exp(t, 0.0012, 0.07)
    te = tt(dur_tok)
    tok = modes_amortis(r, te, [(f_fin * 1.6, 1.0, 0.010), (f_fin * 3.2, 0.6, 0.007), (f_fin * 5.4, 0.3, 0.004)],
                        flou=0.25)
    bouchon = bp(r.standard_normal(len(te)), 1200, 5200) * env_exp(te, 0.0004, 0.004)
    x = nrm(corps)
    x[: len(te)] += 0.5 * nrm(tok) + 0.2 * nrm(bouchon)
    return x


def s_pop(graine, f_fin):
    I = irs()
    r = np.random.default_rng(graine)
    x = pop_core(r, f_fin, 0.7)
    n = len(x)
    return fondu(reverb(mono_st(nrm(lp(x, 7000))), I["air"], 0.06)[:n], 0.0003, 0.2)


GAMME_POP = (587.3, 659.3, 784.0, 880.0, 987.8, 1174.7)   # ré5 mi5 sol5 la5 si5 ré6 : pentatonique de sol majeur


_RAF_T: list = []


def s_pop_rafale():
    """Le sentier se couvre de cubes : 15 pops de plus en plus serrés (0,17 -> 0,07 s), hauteurs tirées dans la
    pentatonique de sol, gauche/droite, gain variable. Durée 2,3 s. Instants dans `repere_s.pops`."""
    I = irs()
    r = np.random.default_rng(711)
    D = 2.3
    L, R = np.zeros(int(D * SR)), np.zeros(int(D * SR))
    t0 = 0.05
    _RAF_T.clear()
    while t0 < 1.7:
        p = t0 / 1.7
        f = GAMME_POP[int(r.integers(0, len(GAMME_POP)))]
        poser_st(L, R, pop_core(r, f, 0.45, 0.09), t0, 0.55 + 0.4 * r.random(), r.uniform(-0.7, 0.7))
        _RAF_T.append(round(t0, 3))
        t0 += 0.17 - 0.1 * p ** 0.8 + r.uniform(-0.008, 0.008)
    y = reverb(st(L, R), I["air"], 0.1)[: len(L)]
    return fondu(lp(y, 7000), 0.0005, 0.25)


def pops_rafale_instants():
    if not _RAF_T:
        s_pop_rafale()
    return list(_RAF_T)


# =====================================================================================================
# 3. Le wombat : pas, mâchonnement, grognement, reniflement, bâillement
# =====================================================================================================
def un_pas(r, g=1.0, f=95.0, sec=1.0):
    """Un pas feutré dans l'herbe sèche : appui sourd de patte, froissement de brins secs, une brindille parfois."""
    d = 0.35
    t = tt(d)
    n = len(t)
    appui = np.sin(2 * np.pi * np.cumsum(f * 0.7 + f * np.exp(-t / 0.02)) / SR) * env_exp(t, 0.004, 0.05)
    patte = lp(r.standard_normal(n), 900) * env_exp(t, 0.003, 0.045)
    herbe = bp(r.standard_normal(n), 1800, 7500) * grain(r, n, 0.5, 700) * env_exp(t, 0.006, 0.09)
    x = 0.8 * nrm(appui) + 0.7 * nrm(patte) + 0.9 * sec * nrm(herbe)
    if r.random() < 0.3:
        poser(x, clic_bois(r, 1400, 3100, 0.006, 0.03) * 0.06, r.uniform(0.01, 0.06))
    return nrm(x) * g


def s_pas_feutres():
    """Wombat qui marche tranquille dans l'herbe sèche (2,4 s) : six pas de 0,43 s, un peu de balancement
    (gain et côté alternés). Pas à 0,0 / 0,42 / 0,86 / 1,27 / 1,72 / 2,1 s."""
    I = irs()
    r = np.random.default_rng(920)
    d = 2.5
    L, R = np.zeros(int(d * SR)), np.zeros(int(d * SR))
    for k, t0 in enumerate((0.0, 0.42, 0.86, 1.27, 1.72, 2.1)):
        poser_st(L, R, un_pas(r, 1.0 - 0.15 * (k % 2), 90 + 12 * (k % 2)), t0 + r.normal(0, 0.004), 1.0,
                 -0.18 if k % 2 else 0.18)
    return fondu(reverb(st(L, R), I["air"], 0.08)[: len(L)], 0.001, 0.2)


def s_trottine_wombat():
    """Wombat qui trottine en se dandinant (1,8 s) : huit petits pas toutes les 0,21 s, un lourd puis un léger,
    gauche/droite. Pas à 0,0 + k x 0,21 s."""
    I = irs()
    r = np.random.default_rng(922)
    d = 1.95
    L, R = np.zeros(int(d * SR)), np.zeros(int(d * SR))
    for k in range(8):
        poser_st(L, R, un_pas(r, 1.0 if k % 2 == 0 else 0.62, 105 if k % 2 == 0 else 120, sec=1.1), k * 0.21 + r.normal(0, 0.003),
                 1.0, -0.25 if k % 2 else 0.25)
    return fondu(reverb(st(L, R), I["air"], 0.08)[: len(L)], 0.001, 0.2)


def un_croc(r, g=1.0):
    """Un coup de mâchoire dans l'herbe sèche : « croc » sec et croustillant, jamais mouillé."""
    d = 0.16
    t = tt(d)
    n = len(t)
    cr = bp(r.standard_normal(n), 1200, 5500) * grain(r, n, 0.45, 1500) * env_exp(t, 0.002, 0.035)
    mach = lp(r.standard_normal(n), 380) * env_exp(t, 0.004, 0.03)
    tic = clic_bois(r, 1500 * r.uniform(0.9, 1.1), 3300, 0.006, 0.04)
    x = 0.9 * nrm(cr) + 0.45 * nrm(mach)
    poser(x, 0.3 * nrm(tic), 0.0)
    return nrm(x) * g


def s_machonne_herbe():
    """Mâchonnement d'herbe sèche (2,4 s) : un brin arraché (« krrt », 0,0 s) puis sept coups de mâchoire
    croustillants, par séries de trois et quatre. Coups à 0,2 / 0,5 / 0,8 / 1,1 / 1,55 / 1,85 / 2,15 s."""
    I = irs()
    r = np.random.default_rng(924)
    d = 2.55
    n = int(d * SR)
    x = np.zeros(n)
    te = tt(0.14)
    poser(x, nrm(bp(r.standard_normal(len(te)), 2500, 8000) * grain(r, len(te), 0.4, 1800) * env_exp(te, 0.004, 0.05)), 0.0, 0.5)
    for k, t0 in enumerate((0.2, 0.5, 0.8, 1.1, 1.55, 1.85, 2.15)):
        poser(x, un_croc(r, 1.0 - 0.12 * (k % 3)), t0 + r.normal(0, 0.006), 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.07)[:n], 0.002, 0.2)


def s_grognement_content():
    """Petit grognement content (0,85 s) : deux « hm » graves et ronds qui montent un peu, le second un peu plus haut,
    tout doux. Premier à 0,0 s, second à 0,32 s."""
    I = irs()
    r = np.random.default_rng(926)
    d = 0.85
    n = int(d * SR)
    x = np.zeros(n)
    poser(x, voyelle(r, "o", 0.24, 118, 142, 1.1, h=0.012, souffle=0.1, rauque=0.12, attaque=0.04, relache=0.09,
                     vers="eu"), 0.0, 0.85)
    poser(x, voyelle(r, "o", 0.3, 130, 168, 1.1, h=0.012, souffle=0.1, rauque=0.1, attaque=0.05, relache=0.12,
                     vers="eu"), 0.32, 1.0)
    return fondu(reverb(mono_st(nrm(lp(x, 3600))), I["air"], 0.07)[:n], 0.01, 0.2)


def s_reniflement():
    """Reniflements (1,3 s) : trois petits coups d'air rapides et de plus en plus appuyés (0,0 / 0,16 / 0,32 s), un
    long (0,62 s), une petite expiration (0,96 s). Du souffle sec, rien de mouillé."""
    I = irs()
    r = np.random.default_rng(928)
    d = 1.3
    n = int(d * SR)
    x = np.zeros(n)

    def reni(du, g, fc):
        t = tt(du)
        env = np.sin(np.pi * np.clip(t / du, 0, 1) ** 0.7) ** 1.5
        y = bp(r.standard_normal(len(t)), 900, 4600) + 0.7 * reso(r.standard_normal(len(t)), fc, 6)
        return nrm(y) * env * g
    for t0, du, g in ((0.0, 0.11, 0.55), (0.16, 0.11, 0.75), (0.32, 0.12, 1.0), (0.62, 0.26, 1.0)):
        poser(x, reni(du, g, 1800 + 300 * r.random()), t0)
    te = tt(0.25)
    poser(x, nrm(lp(r.standard_normal(len(te)), 1100)) * np.sin(np.pi * te / 0.25) ** 1.5, 0.96, 0.35)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.06)[:n], 0.003, 0.15)


def s_baillement():
    """Bâillement (2,4 s) : inspiration qui monte (0,0-0,95 s), petit couinement au sommet (1,05 s), longue
    expiration chantante qui retombe (1,25-2,3 s). Mignon, pas bruyant."""
    I = irs()
    r = np.random.default_rng(930)
    d = 2.4
    n = int(d * SR)
    x = np.zeros(n)

    def g_in(tm, f):
        p = np.clip(tm / 0.95, 0, 1)
        fc = 450 + 1500 * p
        return (p ** 1.5) * np.clip((0.95 - tm) / 0.07, 0, 1) * np.exp(-0.5 * (np.log2(f / fc) / 0.8) ** 2)

    def g_out(tm, f):
        p = np.clip(tm / 1.05, 0, 1)
        fc = 1300 - 800 * p
        return (1 - p) ** 1.1 * np.clip(tm / 0.08, 0, 1) * (tm < 1.05) * np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2)
    poser(x, nrm(bruit_forme(0.95, g_in, 931)), 0.0, 0.5)
    poser(x, voyelle(r, "a", 0.5, 170, 250, 1.1, h=0.02, souffle=0.9, rauque=0.05, attaque=0.2, relache=0.1), 0.45, 0.12)
    poser(x, voyelle(r, "i", 0.22, 880, 1050, 1.3, h=0.01, souffle=0.2, rauque=0.0, attaque=0.05, relache=0.08), 1.03, 0.1)
    poser(x, voyelle(r, "a", 1.05, 255, 138, 1.1, h=0.02, souffle=0.5, rauque=0.1, attaque=0.1, relache=0.4, vers="o"), 1.25, 0.5)
    poser(x, nrm(bruit_forme(1.05, g_out, 932)), 1.25, 0.28)
    return fondu(reverb(mono_st(nrm(lp(x, 4200))), I["air"], 0.07)[:n], 0.01, 0.35)


def s_rentre_terrier():
    """Le wombat rentre au terrier (1,5 s) : quelques pas qui s'étouffent, grattement de terre sèche, dernier appui
    sourd. Début à 0,0 s ; disparu à 1,2 s."""
    I = irs()
    r = np.random.default_rng(932)
    d = 1.6
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for k, t0 in enumerate((0.0, 0.2, 0.42, 0.66)):
        s = lp(un_pas(r, 0.9 - 0.16 * k, 100, 0.9), 3500 - 600 * k)
        poser_st(L, R, s, t0, 1.0, 0.2 - 0.1 * k)
    te = tt(0.5)
    terre = bp(r.standard_normal(len(te)), 350, 2600) * grain(r, len(te), 0.5, 500) * np.sin(np.pi * te / 0.5) ** 1.2
    poser_st(L, R, nrm(terre), 0.78, 0.55, 0.0)
    poser_st(L, R, lp(un_pas(r, 1.0, 85, 0.4), 700), 1.2, 0.55, 0.0)
    return fondu(reverb(st(L, R), I["fosse"], 0.1)[:n], 0.002, 0.3)


# =====================================================================================================
# 4. Le bush : grillons, oiseaux, brise, chouette
# =====================================================================================================
def grillons(D, graine, nb, fmin, fmax, periode, pulses, pas_pulse, g):
    n = int(round(D * SR))
    L, R = np.zeros(n), np.zeros(n)
    r = np.random.default_rng(graine)
    for _ in range(nb):
        f = r.uniform(fmin, fmax)
        T = periode * r.uniform(0.85, 1.2)
        t0 = r.uniform(0, T)
        pan = r.uniform(-0.9, 0.9)
        gi = g * r.uniform(0.4, 1.0)
        tp = tt(0.011)
        pulse = np.sin(2 * np.pi * f * tp) * np.hanning(len(tp))
        chirp = np.zeros(int((pulses * pas_pulse + 0.02) * SR))
        for k in range(pulses):
            poser(chirp, pulse, k * pas_pulse, 1.0)
        while t0 < D - 0.1:
            poser_st(L, R, chirp, t0, gi * r.uniform(0.7, 1.0), pan)
            t0 += T * r.uniform(0.9, 1.1)
    return L, R


def sifflet_oiseau(notes, g=1.0):
    """Phrase de sifflements : notes = [(début, durée, f0, f1)], vibrato léger, un peu de deuxième harmonique."""
    fin = max(a + du for a, du, _, _ in notes)
    out = np.zeros(int((fin + 0.05) * SR))
    for a, du, f0, f1 in notes:
        tn = tt(du)
        f = f0 + (f1 - f0) * (tn / du) ** 0.9
        ph = 2 * np.pi * np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * 7 * tn))) / SR
        y = (np.sin(ph) + 0.12 * np.sin(2 * ph)) * np.sin(np.pi * tn / du) ** 0.8
        poser(out, y, a, g)
    return out


PHRASES = {
    "tulu": [(0.0, 0.16, 3200, 2700), (0.2, 0.14, 2900, 2400), (0.4, 0.34, 2500, 1900)],
    "carillon": [(0.0, 0.12, 2300, 3100), (0.15, 0.12, 2600, 3400), (0.3, 0.12, 2100, 2900), (0.45, 0.12, 2700, 3600),
                 (0.6, 0.3, 3000, 2200)],
    "ricane": [(0.0, 0.07, 4600, 5200), (0.1, 0.07, 4400, 5000), (0.2, 0.07, 4700, 5400), (0.3, 0.1, 4300, 3600)],
}


def brise(D, graine, g, fc=520):
    y = P.vent(D, graine, souffle_fc=fc, sifflets=((420, 580, 0.18),), sable=0.0, rafales=0.25)
    return y / (np.abs(y).max() + 1e-9) * g


def s_ambiance_crepuscule(d=16.0):
    """Bush au crépuscule (boucle de 16 s) : grillons rapides et doux, deux oiseaux lointains (« tu-lu-lu »), un peu
    de brise dans les eucalyptus. Fond de S01-S02, très bas sous la voix."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    L, R = grillons(D, 901, 9, 4300, 5100, 0.55, 4, 0.03, 0.05)
    L2, R2 = grillons(D, 902, 4, 3600, 4000, 0.8, 3, 0.04, 0.025)
    r = np.random.default_rng(903)
    oL, oR = np.zeros(n), np.zeros(n)
    for t0, kind, pan in ((4.6, "tulu", -0.5), (11.2, "tulu", 0.6), (8.1, "ricane", 0.2)):
        poser_st(oL, oR, sifflet_oiseau(PHRASES[kind], 0.05 if kind == "tulu" else 0.03), t0, 1.0, pan)
    ob = reverb(st(oL, oR), I["loin"], 0.5)[:n]
    y = st(L + L2, R + R2) + ob + brise(D, 904, 0.05)
    return boucler(reverb(y, I["air"], 0.08)[:n], 0.8)


def hou(r, d, f0, f1):
    t = tt(d)
    f = f0 + (f1 - f0) * (t / d)
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.006 * np.sin(2 * np.pi * 5 * t))) / SR
    y = np.sin(ph) + 0.35 * np.sin(2 * ph + 0.4) + 0.12 * np.sin(3 * ph)
    return lp(y, 1900) * (np.sin(np.pi * t / d) ** 1.1) ** 1.0


def s_ambiance_nuit(d=16.0):
    """Nuit de lune dans le bush (boucle de 16 s) : grillons plus lents et plus rares, une chouette lointaine
    (« hou-hou », deux fois, à 3,0 et 10,5 s), brise. Fond de S03-S04."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    L, R = grillons(D, 911, 5, 3500, 4100, 1.1, 3, 0.05, 0.04)
    r = np.random.default_rng(912)
    oL, oR = np.zeros(n), np.zeros(n)
    for t0, g, pan in ((3.0, 0.2, -0.4), (10.5, 0.16, 0.5)):
        poser_st(oL, oR, hou(r, 0.28, 440, 400), t0, g, pan)
        poser_st(oL, oR, hou(r, 0.55, 400, 325), t0 + 0.38, g, pan)
        poser_st(oL, oR, hou(r, 0.28, 440, 400), t0 + 1.9, g * 0.45, pan)
        poser_st(oL, oR, hou(r, 0.55, 400, 325), t0 + 2.28, g * 0.45, pan)
    ob = reverb(st(oL, oR), I["loin"], 0.65)[:n]
    y = st(L, R) + ob + brise(D, 913, 0.07, 450)
    return boucler(reverb(y, I["air"], 0.08)[:n], 0.8)


def s_ambiance_aube(d=16.0):
    """Aube dans le bush (boucle de 16 s) : chœur d'oiseaux (trilles, sifflets, carillons, petits cris) de plus en
    plus présents, brise douce, plus de grillons. Fond de S11."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(921)
    oL, oR = np.zeros(n), np.zeros(n)
    kinds = ["tulu", "carillon", "ricane", "trille", "pit", "sifflet"]
    for _ in range(22):
        t0 = r.uniform(0.3, D - 2.2)
        kind = kinds[int(r.integers(0, len(kinds)))]
        g = r.uniform(0.04, 0.12)
        if kind in PHRASES:
            snd = sifflet_oiseau(PHRASES[kind], 1.0)
        else:
            snd = PK.chant_oiseau(r, kind)
        poser_st(oL, oR, snd, t0, g, r.uniform(-0.85, 0.85))
    ob = reverb(st(oL, oR), I["loin"], 0.3)[:n]
    y = ob + brise(D, 922, 0.04, 600)
    return boucler(reverb(y, I["air"], 0.06)[:n], 0.8)


def s_rafale_vent():
    """Une rafale de vent qui passe sur la pierre (2,8 s) : monte vite, retombe, un sifflement léger. S04 « même quand le
    vent souffle »."""
    y = P.vent(3.0, 915, souffle_fc=900, sifflets=((600, 900, 0.28),), sable=0.05, rafales=0.8, depart_fort=True)
    return fondu(y[: int(2.8 * SR)], 0.15, 0.9)


# =====================================================================================================
# 5. La boulette, la pâte, la craie, le tampon
# =====================================================================================================
def s_boulette_roule():
    """La boulette ronde roule sur la pierre puis tombe dans l'herbe (2,6 s) : roulement qui accélère (0,0-1,45 s), petit
    « tic » au bord (1,45 s), souffle de chute, chute dans l'herbe à 1,62 s (appui sourd + froissement) et un
    petit rebond à 1,8 s."""
    I = irs()
    r = np.random.default_rng(940)
    d = 2.6
    n = int(d * SR)
    t = tt(d)
    x = np.zeros(n)
    tr = tt(1.45)
    nr = len(tr)
    p = tr / 1.45
    rate = 5 + 9 * p ** 1.1
    rot = 0.62 + 0.38 * np.sin(2 * np.pi * np.cumsum(rate) / SR) ** 2
    br = r.standard_normal(nr)
    roule = (bp(br, 350, 2000) * (1 - p) + bp(br, 900, 4600) * p) * grain(r, nr, 0.45, 1800) * rot
    corps = lp(r.standard_normal(nr), 500) * rot * 0.5
    env = (0.25 + 0.75 * p ** 0.9) * np.clip(tr / 0.05, 0, 1) * np.clip((1.45 - tr) / 0.02, 0, 1)
    x[:nr] += (nrm(roule) + nrm(corps)) * env * 0.9
    for _ in range(9):                                        # petits défauts de la pierre : tics
        poser(x, clic_bois(r, r.uniform(1500, 2600), r.uniform(3200, 5200), 0.004, 0.02) * 0.12, r.uniform(0.1, 1.4))
    poser(x, clic_bois(r, 1900, 4100, 0.006, 0.04) * 0.3, 1.45)

    def g_chute(tm, f):
        q = np.clip(tm / 0.15, 0, 1)
        return np.sin(np.pi * q) * (tm < 0.15) * np.exp(-0.5 * (np.log2(f / (1600 - 900 * q)) / 0.8) ** 2)
    poser(x, nrm(bruit_forme(0.15, g_chute, 941)), 1.47, 0.25)
    for t0, g in ((1.62, 1.0), (1.8, 0.4)):
        te = tt(0.4)
        sourd = np.sin(2 * np.pi * np.cumsum(70 + 70 * np.exp(-te / 0.025)) / SR) * env_exp(te, 0.003, 0.06)
        herbe = bp(r.standard_normal(len(te)), 1800, 7500) * grain(r, len(te), 0.5, 800) * env_exp(te, 0.005, 0.11)
        mat = lp(r.standard_normal(len(te)), 800) * env_exp(te, 0.003, 0.04)
        poser(x, 0.8 * nrm(sourd) + 0.8 * nrm(herbe) + 0.5 * nrm(mat), t0, g)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.07)[:n], 0.003, 0.25)


def s_pate_tuyau():
    """La pâte sort du tuyau (1,6 s) : glissement doux et neutre, un souffle rond qui enfle et retombe (aucun
    grincement, rien d'organique), puis un petit « plop » mat quand elle se détache (1,38 s)."""
    I = irs()
    r = np.random.default_rng(942)
    d = 1.6

    def g(tm, f):
        p = np.clip(tm / 1.35, 0, 1)
        fc = 300 + 260 * p
        env = np.sin(np.pi * p) ** 1.3 * (tm < 1.4) * (0.85 + 0.15 * np.sin(2 * np.pi * 5 * tm))
        return env * np.exp(-0.5 * (np.log2(f / fc) / 0.9) ** 2)
    L, R = bruit_forme(d, g, 943), bruit_forme(d, g, 944)
    y = st(L, R)
    y /= np.abs(y).max() + 1e-9
    te = tt(0.18)
    plop = np.sin(2 * np.pi * np.cumsum(190 - 70 * (te / 0.18)) / SR) * env_exp(te, 0.002, 0.04)
    poser_st(y[:, 0], y[:, 1], nrm(plop), 1.38, 0.35, 0.0)
    return fondu(reverb(y, I["studio"], 0.1)[: int(d * SR)], 0.04, 0.25)


def trait_craie(r, d, g=1.0):
    n = int(round(d * SR))
    t = np.arange(n) / SR
    grains = bp(r.standard_normal(n), 2500, 8500) * grain(r, n, 0.35, 2200)
    corps = bp(r.standard_normal(n), 300, 1100) * grain(r, n, 0.6, 800) * 0.35
    env = np.clip(t / 0.02, 0, 1) * np.clip((d - t) / 0.05, 0, 1) * (0.75 + 0.25 * lent(d, 10, int(r.integers(1 << 30)))[:n])
    return nrm(grains / (np.abs(grains).max() + 1e-9) + corps / (np.abs(corps).max() + 1e-9) * 0.4) * env * g


def s_craie_tableau():
    """Craie sur un tableau (2,1 s) : un tap, un trait courbe (le rond, 0,0-0,55 s), trois traits droits (0,7 / 1,1 / 1,45 s),
    un tap final. Doux, grain de craie, aucun crissement."""
    I = irs()
    r = np.random.default_rng(944)
    d = 2.1
    x = np.zeros(int(d * SR))
    poser(x, clic_bois(r, 1700, 3800, 0.006, 0.03) * 0.5, 0.0)
    for t0, du, g in ((0.02, 0.55, 1.0), (0.7, 0.3, 0.9), (1.1, 0.3, 0.9), (1.45, 0.28, 0.9)):
        poser(x, trait_craie(r, du), t0, g)
    poser(x, clic_bois(r, 1700, 3800, 0.006, 0.03) * 0.5, 1.76)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.1)[: len(x)], 0.001, 0.15)


def s_craie_court():
    """Un seul trait de craie (0,55 s) avec son tap d'attaque : pour un souligné ou un rond isolé."""
    I = irs()
    r = np.random.default_rng(946)
    x = np.zeros(int(0.6 * SR))
    poser(x, clic_bois(r, 1700, 3800, 0.006, 0.03) * 0.5, 0.0)
    poser(x, trait_craie(r, 0.45), 0.03, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.1)[: len(x)], 0.001, 0.1)


def s_tampon_rate():
    """Le tampon rouge « RATÉ » claque (0,7 s) : gros coup sourd de tampon de caoutchouc sur la table, claque plate,
    petit rebond de bois à 0,09 s, table qui vibre. Impact à 0,0 s. Un cran plus lourd que celui des vidéos
    précédentes."""
    I = irs()
    r = np.random.default_rng(950)
    d = 0.7
    t = tt(d)
    n = len(t)
    sourd = np.sin(2 * np.pi * np.cumsum(78 + 70 * np.exp(-t / 0.016)) / SR) * env_exp(t, 0.001, 0.07)
    claque = nrm(bp(r.standard_normal(n), 500, 3800) * env_exp(t, 0.0003, 0.006))
    gomme = lp(r.standard_normal(n), 1200) * env_exp(t, 0.001, 0.02)
    table = nrm(modes_amortis(r, t, [(230, 1.0, 0.05), (540, 0.7, 0.03), (1150, 0.4, 0.015)], flou=0.5))
    x = 0.55 * nrm(sourd) + 1.3 * claque + 0.6 * nrm(gomme) + 0.8 * table
    poser(x, nrm(modes_amortis(r, tt(0.2), [(640, 1.0, 0.02), (1450, 0.5, 0.01)], flou=0.4)), 0.09, 0.18)
    return fondu(reverb(nrm(x), I["studio"], 0.12)[:n], 0.0003, 0.15)


def s_wah_wah_deception():
    """Petit « wah-wah-wah-waaah » de déception (1,9 s, optionnel, à part du tampon) : trompette bouchée en quatre notes qui
    descendent (si bémol, la, la bémol, sol qui glisse vers le fa dièse en vibrato), 'wah' de la sourdine qui s'ouvre et se
    ferme. Notes à 0,0 / 0,4 / 0,8 / 1,2 s. Doux et comique."""
    I = irs()
    r = np.random.default_rng(952)
    d = 2.1
    x = np.zeros(int(d * SR))
    notes = ((0.0, 0.33, 466.2, 466.2), (0.4, 0.33, 440.0, 440.0), (0.8, 0.33, 415.3, 415.3), (1.2, 0.7, 392.0, 340.0))
    for t0, du, fa, fb in notes:
        n = int((du + 0.05) * SR)
        t = np.arange(n) / SR
        u = np.clip(t / du, 0, 1)
        f = fa + (fb - fa) * u ** 2.0
        vib = 1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.25) / 0.3, 0, 1) * (du > 0.5)
        ph = 2 * np.pi * np.cumsum(f * vib) / SR
        K = int(min(18, 5000 / fa))
        src = sum(np.sin(k * ph) / k for k in range(1, K + 1))
        fcs = 480 + 1050 * np.sin(np.pi * u) ** 1.0
        y = balayage_reso(src, fcs, 4.5) + 0.3 * lp(src, 1500)
        env = np.clip(t / 0.03, 0, 1) * np.clip((du + 0.04 - t) / 0.06, 0, 1) * (1 - 0.25 * u)
        poser(x, nrm(y) * env, t0, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.1)[: len(x)], 0.002, 0.2)


# =====================================================================================================
# 6. L'intestin : tube qui s'allume, ligne de mesure, squish, clic de coin
# =====================================================================================================
def s_tube_allume():
    """Le tube s'allume de la bouche à la queue (3,9 s) : douze notes de marimba et de glockenspiel qui montent dans la
    pentatonique de sol, de plus en plus serrées, de gauche à droite, sur un halo qui monte ; la dernière note
    (sol6 + accord de glock) tombe à 2,8 s (`repere_s.derniere_note`) : c'est l'arrivée de la lumière au bout. CALER
    LE REPÈRE 2,8 s sur l'instant où la queue s'allume."""
    I = irs()
    r = np.random.default_rng(960)
    D = 3.9
    L, R = np.zeros(int(D * SR)), np.zeros(int(D * SR))
    midi = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91]
    N = len(midi)
    for k, m in enumerate(midi):
        p = k / (N - 1)
        t0 = 2.8 * p ** 0.85
        pan = -0.6 + 1.2 * p
        poser_st(L, R, i_marimba(n2f(m), 0.5 + 0.3 * p, r), t0, 0.7, pan)
        poser_st(L, R, i_glock(n2f(m + 12), 0.4, r), t0, 0.16, pan)
    for j, m in enumerate((91, 95, 98)):
        poser_st(L, R, i_glock(n2f(m), 0.6, r), 2.8 + j * 0.012, 0.28, 0.0)
    t = tt(D)
    f = 300 * 4 ** np.clip(t / 2.8, 0, 1)
    halo = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)) \
        * np.clip(t / 2.8, 0, 1) ** 1.6 * np.clip((D - t) / 0.9, 0, 1) * (t < 2.9) * np.exp(-np.clip(t - 2.8, 0, None) / 0.3)
    halo = lp(halo, 3000) * 0.1
    L += halo
    R += halo
    return fondu(reverb(st(L, R), I["studio"], 0.16)[: len(L)], 0.002, 0.5)


def s_ligne_mesure():
    """La ligne de mesure se déroule (2,0 s) : cliquetis de mètre ruban qui démarre, file à 26 clics par seconde pendant
    1,3 s sur un glissement doux, ralentit et s'arrête sur un « tink » de la languette (1,5 s = `repere_s.arret`)."""
    I = irs()
    r = np.random.default_rng(962)
    d = 2.1
    n = int(d * SR)
    t = tt(d)
    x = np.zeros(n)
    t0 = 0.0
    while t0 < 1.48:
        if t0 < 0.15:
            ecart = 1 / (6 + 20 * (t0 / 0.15))
        elif t0 > 1.2:
            ecart = 1 / (26 - 18 * ((t0 - 1.2) / 0.3))
        else:
            ecart = 1 / 26
        poser(x, clic_bois(r, r.uniform(2700, 3300), r.uniform(5200, 6300), 0.004, 0.025) * 0.5, t0, r.uniform(0.7, 1.0))
        t0 += ecart
    glisse = lp(r.standard_normal(n), 1500) * np.clip(t / 0.05, 0, 1) * np.clip((1.5 - t) / 0.1, 0, 1) * (t < 1.5)
    x += 0.25 * nrm(glisse)
    poser(x, cloche(2637.0, 0.5, 0.13, r, ((1.0, 1.0, 1.0), (2.76, 0.3, 0.4))) * 0.5, 1.5)
    poser(x, nrm(modes_amortis(r, tt(0.12), [(900, 1.0, 0.02), (2100, 0.5, 0.012)], flou=0.4)) * 0.3, 1.5)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.1)[:n], 0.001, 0.2)


def s_squish(graine, f0, d=0.5):
    """Pression élastique d'une contraction : « squish » de caoutchouc propre. La hauteur plonge de 1,5 à 0,75 fois f0 en 70 ms
    (on appuie), remonte à f0 avec un petit rebond (on relâche), souffle d'air étouffé. Pression maximale à ~0,05 s."""
    I = irs()
    r = np.random.default_rng(graine)
    t = tt(d)
    n = len(t)
    f = f0 * np.interp(t, [0, 0.07, 0.2, 0.26, 0.4, d], [1.5, 0.75, 1.05, 0.97, 1.0, 1.0])
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = sum(np.sin(k * ph + 0.4 * k) / k ** 1.7 for k in range(1, 8))
    env = (1 - np.exp(-t / 0.004)) * (0.6 * np.exp(-t / 0.2) + 0.4 * np.exp(-t / 0.05))
    y = (reso(y, 520, 2.0) * 0.5 + y) * env
    air = bp(r.standard_normal(n), 1200, 3800) * env_exp(t, 0.002, 0.03) * 0.3
    tok = clic_bois(r, 700, 1500, 0.01, 0.05)
    x = nrm(lp(y, 2400)) + nrm(air) * 0.28
    x[: len(tok)] += 0.25 * nrm(tok)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.08)[:n], 0.0004, 0.15)


def s_clic_coin(graine, k):
    """Un coin se forme : « clic » net et sec (0,22 s), deux modes de bois et une petite étincelle aiguë à 6,3 kHz.
    Impact à ~0,0 s."""
    I = irs()
    r = np.random.default_rng(graine)
    d = 0.22
    t = tt(d)
    x = clic_bois(r, 2900 * k, 5800 * k, 0.004, 0.05) * 0.9
    x = np.pad(x, (0, max(0, len(t) - len(x))))[: len(t)]
    x += 0.5 * nrm(modes_amortis(r, t, [(1800 * k, 1.0, 0.012), (3300 * k, 0.5, 0.008)], flou=0.3))
    x += 0.15 * np.sin(2 * np.pi * 6300 * k * t) * env_exp(t, 0.0004, 0.02)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.06)[: len(t)], 0.0002, 0.06)


# =====================================================================================================
# 7. La salle, le flash, les confettis, les dings
# =====================================================================================================
def un_clap(r):
    t = tt(0.14)
    x = np.zeros(len(t))
    lo, hi = r.uniform(700, 1400), r.uniform(2800, 5000)
    for dt in (0.0, 0.006 * r.random(), 0.012 * r.random()):
        poser(x, bp(r.standard_normal(len(t)), lo, hi) * env_exp(t, 0.0004, 0.006), dt, r.uniform(0.6, 1.0))
    x += 0.3 * lp(r.standard_normal(len(t)), 700) * env_exp(t, 0.002, 0.02)
    return nrm(x)


def s_applaudissements():
    """Applaudissements d'une petite salle (14 personnes, 5,4 s) : ça démarre en 0,5 s, tient jusqu'à 3,3 s, puis
    s'éteint par paquets. Quelques claps secs isolés à la fin. Pas de voix."""
    I = irs()
    r = np.random.default_rng(970)
    d = 5.4
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    for _ in range(14):
        pan = r.uniform(-0.9, 0.9)
        gi = r.uniform(0.35, 0.9)
        cad = r.uniform(2.6, 4.2)
        t0 = r.uniform(0.0, 0.5)
        while t0 < d - 0.3:
            env = np.clip(t0 / 0.5, 0, 1) * np.clip((4.9 - t0) / 1.8, 0, 1) ** 1.2
            if r.random() < env:
                poser_st(L, R, un_clap(r), t0, gi * (0.55 + 0.45 * env), pan)
            t0 += 1 / cad * r.uniform(0.7, 1.3)
    return fondu(reverb(st(L, R), I["salle"], 0.22)[:n], 0.01, 0.5)


def s_flash_appareil(graine, avec_charge):
    """Flash d'appareil photo ancien. Avec charge : sifflement de condensateur qui monte (0,0-0,55 s), puis déclic de
    l'obturateur (0,55 s) et éclat à 0,562 s = `repere_s.flash`. Sans charge : déclic et éclat à 0,0 s."""
    I = irs()
    r = np.random.default_rng(graine)
    d = 1.3 if avec_charge else 0.8
    n = int(d * SR)
    x = np.zeros(n)
    t0 = 0.0
    if avec_charge:
        tc = tt(0.55)
        f = 1200 * 4 ** (tc / 0.55)
        x[: len(tc)] += 0.1 * np.sin(2 * np.pi * np.cumsum(f) / SR) * (tc / 0.55) ** 1.5 * np.clip((0.55 - tc) / 0.004, 0, 1)
        t0 = 0.55
    poser(x, clic_bois(r, 1400, 3100, 0.006, 0.04) * 0.6, t0)
    poser(x, nrm(modes_amortis(r, tt(0.1), [(420, 1.0, 0.02), (980, 0.6, 0.012)], flou=0.5)) * 0.4, t0 + 0.004)
    te = tt(0.45)
    burst = bp(r.standard_normal(len(te)), 1500, 9000) * env_exp(te, 0.0005, 0.045)
    ring = np.sin(2 * np.pi * 7200 * te) * env_exp(te, 0.0004, 0.12) * 0.25 + np.sin(2 * np.pi * 3100 * te) * env_exp(te, 0.0004, 0.08) * 0.2
    poser(x, nrm(burst) + ring, t0 + 0.012, 1.0)
    poser(x, nrm(lp(r.standard_normal(len(te)), 600)) * env_exp(te, 0.002, 0.05) * 0.3, t0 + 0.012, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["salle"], 0.1)[:n], 0.0003, 0.25)


def s_confettis():
    """Canon à confettis (2,6 s) : « fouf » d'air et « pop » joyeux (0,0 s), puis la pluie de papier qui voltige et retombe
    (frémissement brillant, quelques petits chocs). Pop à 0,01 s."""
    I = irs()
    r = np.random.default_rng(972)
    d = 2.6
    n = int(d * SR)
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    souffle = lp(r.standard_normal(int(0.25 * SR)), 1200) * env_exp(tt(0.25), 0.004, 0.05)
    poser_st(L, R, nrm(souffle), 0.0, 0.7)
    poser_st(L, R, pop_core(r, 784.0, 0.5, 0.1), 0.012, 0.9)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(973 + c)
        pluie = bp(rc.standard_normal(n), 3000, 10500) * grain(rc, n, 0.78, 500) * (0.5 + 0.5 * lent(d, 7, 975 + c)[:n])
        pluie *= np.clip((t - 0.08) / 0.1, 0, 1) * np.exp(-np.clip(t - 0.3, 0, None) / 0.95)
        buf += 0.6 * pluie / (np.abs(pluie).max() + 1e-9)
        for _ in range(7):
            poser(buf, clic_bois(rc, rc.uniform(1800, 3200), rc.uniform(4000, 6000), 0.005, 0.02) * 0.1, rc.uniform(0.2, 1.8))
    return fondu(reverb(st(L, R), I["salle"], 0.14)[:n], 0.001, 0.5)


def s_ding_compteur():
    """« Ding » final du compteur (« ≈ 100 PAR JOUR ») : sol6 clair avec sa quinte (ré7), 2,2 s. Frappe à 0,0 s. Dans la
    tonalité de la musique (sol majeur)."""
    I = irs()
    r = np.random.default_rng(980)
    x = np.zeros(int(2.4 * SR))
    poser(x, cloche(1568.0, 2.1, 0.6, r), 0.0, 1.0)
    poser(x, cloche(2349.3, 1.7, 0.4, r), 0.0, 0.42)
    return fondu(reverb(x, I["salle"], 0.2)[: len(x)], 0.0003, 0.5)


def s_ding_trophee():
    """« Ding » du trophée (S10) : deux cloches qui montent (ré6 à 0,0 s puis sol6 + si6 à 0,12 s), éclat de fête, 2,0 s."""
    I = irs()
    r = np.random.default_rng(982)
    x = np.zeros(int(2.2 * SR))
    poser(x, cloche(1174.7, 1.4, 0.4, r), 0.0, 0.7)
    poser(x, cloche(1568.0, 1.9, 0.55, r), 0.12, 1.0)
    poser(x, cloche(1975.5, 1.6, 0.45, r), 0.12, 0.6)
    poser(x, cloche(4698.6, 0.5, 0.12, r, ((1.0, 1.0, 1.0),)), 0.125, 0.1)
    return fondu(reverb(x, I["salle"], 0.2)[: len(x)], 0.0003, 0.5)


def s_question_claque():
    """Le grand « ? » qui claque (1,5 s) : « tok » de bois (0,0 s), « boing » qui monte en point d'interrogation (0,06-0,4 s),
    trois notes de marimba en suspens (si, ré, fa dièse à 0,45 / 0,62 / 0,85 s). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(984)
    d = 1.6
    n = int(d * SR)
    x = np.zeros(n)
    poser(x, clic_bois(r, 1100, 2600, 0.012, 0.06) * 0.8, 0.0)
    poser(x, nrm(modes_amortis(r, tt(0.2), [(260, 1.0, 0.04), (620, 0.6, 0.02)], flou=0.4)), 0.0, 0.7)
    tb = tt(0.34)
    f = 380 + 560 * (tb / 0.34) ** 1.6
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.03 * np.sin(2 * np.pi * 14 * tb))) / SR
    boing = (np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.sin(np.pi * tb / 0.34) ** 0.7
    poser(x, boing, 0.06, 0.42)
    for t0, m, v in ((0.45, 71, 0.6), (0.62, 74, 0.7), (0.85, 78, 0.85)):
        poser(x, i_marimba(n2f(m), v, r), t0, 0.5)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.14)[:n], 0.0004, 0.35)


def s_brillance_vitrine():
    """Le cube brille dans sa vitrine (1,6 s) : cinq notes de glockenspiel qui montent, légères, et se perdent (sol6 si6
    ré7 sol7 si7)."""
    I = irs()
    r = np.random.default_rng(986)
    x = np.zeros(int(1.8 * SR))
    for k, m in enumerate((91, 95, 98, 103, 107)):
        poser(x, i_glock(n2f(m), 0.45 - 0.05 * k, r), 0.0 + 0.09 * k, 0.5)
    return fondu(reverb(mono_st(nrm(x), 0.0), I["salle"], 0.25)[: len(x)], 0.001, 0.5)


# =====================================================================================================
# 8. Catalogue des bruitages
# =====================================================================================================
def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    pas_t = [0.0, 0.42, 0.86, 1.27, 1.72, 2.1]
    return {
        # --- le leitmotiv ---
        "pop_a": (lambda: s_pop(701, 587.3), "LEITMOTIV « POP », prise a (ré5) : la bulle élastique du cube qui apparaît, un « bloup » boisé rond avec un petit rebond. Alterner a / b / c / d (de plus en plus haut).", "S01 4e cube sur « cubes. » ; S03 chaque pile ; S09 le cube sort ; S11 le dernier cube", "leitmotiv", {}),
        "pop_b": (lambda: s_pop(702, 659.3), "LEITMOTIV « POP », prise b (mi5).", "S01-S03, S11 (alterner)", "leitmotiv", {}),
        "pop_c": (lambda: s_pop(703, 784.0), "LEITMOTIV « POP », prise c (sol5).", "S02, S03, S11 (alterner)", "leitmotiv", {}),
        "pop_d": (lambda: s_pop(704, 880.0), "LEITMOTIV « POP », prise d (la5), la plus aiguë et la plus guillerette.", "S02, S03, S09 cube fini, S11 (alterner)", "leitmotiv", {}),
        "pop_rafale": (s_pop_rafale, "Rafale de 15 pops de plus en plus serrés (pentatonique de sol, gauche/droite) : le sentier se couvre de cubes. 2,3 s.", "S02 recul sur le sentier couvert de cubes (caler le début sur le début du recul) ; S11 recul sur le sentier", "leitmotiv", {"repere_s": {"pops": pops_rafale_instants(), "dernier": pops_rafale_instants()[-1]}}),
        # --- le wombat ---
        "pas_feutres": (s_pas_feutres, "Wombat qui marche dans l'herbe sèche : six pas feutrés de 0,43 s, balancement gauche/droite (2,5 s).", "S03 en début de plan ; S04 second wombat qui arrive (très bas) ; S11", "bruitage", {"repere_s": {"pas": pas_t, "foulee": 0.43}}),
        "trottine_wombat": (s_trottine_wombat, "Wombat qui trottine en se dandinant : huit petits pas toutes les 0,21 s, un lourd puis un léger (1,95 s).", "S03 « Il les pose » (le long du sentier), S11", "bruitage", {"repere_s": {"pas": [round(k * 0.21, 3) for k in range(8)], "foulee": 0.42}}),
        "machonne_herbe": (s_machonne_herbe, "Mâchonnement d'herbe sèche : un brin arraché puis sept coups de mâchoire croustillants (2,55 s). Sec, jamais mouillé.", "S01 début (il mâchonne), S05 si le wombat grignote", "bruitage", {"repere_s": {"croc": [0.2, 0.5, 0.8, 1.1, 1.55, 1.85, 2.15]}}),
        "grognement_content": (s_grognement_content, "Petit grognement content : deux « hm » ronds qui montent (0,85 s), très doux.", "S01 regard caméra, S03 satisfait après un pop, S11", "bruitage", {"repere_s": {"hm1": 0.0, "hm2": 0.32}}),
        "reniflement": (s_reniflement, "Reniflements secs : trois coups d'air rapides, un long, une petite expiration (1,3 s).", "S04 le second wombat renifle le cube", "bruitage", {"repere_s": {"reniflements": [0.0, 0.16, 0.32, 0.62]}}),
        "baillement": (s_baillement, "Bâillement mignon : inspiration qui monte, petit couinement au sommet (1,03 s), longue expiration chantante (2,4 s).", "S11 « il bâille » avant de rentrer", "bruitage", {"repere_s": {"sommet": 1.03}}),
        "rentre_terrier": (s_rentre_terrier, "Le wombat rentre au terrier : quatre pas qui s'étouffent, grattement de terre, dernier appui sourd (1,6 s).", "S11 fin de plan", "bruitage", {"repere_s": {"disparu": 1.2}}),
        # --- le bush ---
        "ambiance_crepuscule": (s_ambiance_crepuscule, "Bush au crépuscule, boucle de 16 s : grillons rapides, deux oiseaux lointains, brise. Très bas.", "S01-S02 (fond)", "ambiance", B_),
        "ambiance_nuit": (s_ambiance_nuit, "Nuit de lune, boucle de 16 s : grillons lents, chouette lointaine (3,0 s et 10,5 s), brise.", "S03-S04 (fond)", "ambiance", B_),
        "ambiance_aube": (s_ambiance_aube, "Aube dans le bush, boucle de 16 s : chœur d'oiseaux, brise douce, plus de grillons.", "S11 (fond jusqu'à la fin de marque, très bas)", "ambiance", B_),
        "rafale_vent": (s_rafale_vent, "Rafale de vent sur la pierre : monte vite, retombe, sifflement léger (2,8 s).", "S04 « même quand le vent souffle » côté cube", "bruitage", {"repere_s": {"sommet": 0.9}}),
        # --- la boulette, la pâte, la craie, le tampon ---
        "boulette_roule": (s_boulette_roule, "La boulette roule sur la pierre en accélérant (0,0-1,45 s), « tic » au bord (1,45 s), tombe dans l'herbe à 1,62 s, petit rebond à 1,8 s (2,6 s).", "S04 moitié gauche (la boulette) : caler 1,45 s sur le bord de la pierre", "bruitage", {"repere_s": {"bord": 1.45, "herbe": 1.62, "rebond": 1.8}}),
        "pate_tuyau": (s_pate_tuyau, "La pâte sort du tuyau : glissement rond, doux et neutre, « plop » mat quand elle se détache à 1,38 s (1,6 s).", "S05 la pâte ronde sort du tuyau ; S09 le cube sort", "bruitage", {"repere_s": {"detache": 1.38}}),
        "craie_tableau": (s_craie_tableau, "Craie sur un tableau : un trait courbe (rond, 0,02-0,57 s), trois traits droits (0,7 / 1,1 / 1,45 s), tap final (2,1 s). Doux, sans crissement.", "S05 Mondo dessine un rond puis un carré ; S06 le schéma naïf", "bruitage", {"repere_s": {"rond": 0.02, "traits": [0.7, 1.1, 1.45], "fin": 1.76}}),
        "craie_court": (s_craie_court, "Un seul trait de craie avec son tap (0,6 s).", "S06 souligné / mention « SORTIE CARRÉE ? »", "bruitage", {"repere_s": {"trait": 0.03}}),
        "tampon_rate": (s_tampon_rate, "Le tampon rouge « RATÉ » claque : coup sourd de caoutchouc, claque, rebond du manche (0,7 s). Impact à 0,0 s.", "S06 sur « Raté : »", "habillage", {"repere_s": {"impact": 0.0}}),
        "wah_wah_deception": (s_wah_wah_deception, "OPTIONNEL, séparé du tampon : « wah-wah-wah-waaah » de trompette bouchée qui descend (2,1 s). Notes à 0,0 / 0,4 / 0,8 / 1,2 s.", "S06 après le tampon, quand le carré devient rond / le wombat est gêné (très bas)", "habillage", {"repere_s": {"notes": [0.0, 0.4, 0.8, 1.2]}}),
        # --- l'intestin ---
        "tube_allume": (s_tube_allume, "Le tube s'allume de la bouche à la queue : 11 notes de marimba + glock qui montent (sol majeur, gauche -> droite), halo qui monte ; dernière note à 2,8 s (3,9 s).", "S07 l'allumage du serpentin : CALER 2,8 s sur l'instant où la queue s'allume", "habillage", {"repere_s": {"derniere_note": 2.8}}),
        "ligne_mesure": (s_ligne_mesure, "La ligne de mesure se déroule : cliquetis de mètre ruban à 26 par seconde, arrêt sur un « tink » à 1,5 s (2,1 s).", "S07 « 10 MÈTRES » : caler 1,5 s sur l'arrivée de la ligne au bout", "habillage", {"repere_s": {"arret": 1.5}}),
        "squish_a": (lambda: s_squish(990, 240.0), "Pression élastique des contractions, prise a : « squish » de caoutchouc propre. Pression maximale au repère.", "S09 chaque contraction (alterner a / b / c) ; S08 le curseur qui enfonce la zone souple", "bruitage", {}),
        "squish_b": (lambda: s_squish(991, 270.0), "Pression élastique, prise b (un peu plus aiguë).", "S09, S08", "bruitage", {}),
        "squish_c": (lambda: s_squish(992, 205.0), "Pression élastique, prise c (un peu plus grave).", "S09, S08", "bruitage", {}),
        "clic_coin_a": (lambda: s_clic_coin(995, 1.0), "Un coin se forme : « clic » net et sec (0,22 s).", "S09 chaque coin qui se dessine (« CONTRACTION → COIN »)", "habillage", {}),
        "clic_coin_b": (lambda: s_clic_coin(996, 1.12), "Un coin se forme, prise b (un rien plus clair).", "S09 (alterner a / b)", "habillage", {}),
        # --- salle, flash, confettis, dings ---
        "applaudissements": (s_applaudissements, "Applaudissements d'une petite salle (14 personnes) : démarrent en 0,5 s, tiennent jusqu'à ~3,3 s, s'éteignent (5,4 s).", "S10 la chercheuse reçoit le trophée, le wombat applaudit", "bruitage", {"repere_s": {"plein": 0.6, "extinction": 3.3}}),
        "flash_appareil_a": (lambda: s_flash_appareil(974, True), "Flash d'appareil photo ancien AVEC charge : sifflement de condensateur qui monte (0-0,55 s), déclic et éclat à 0,562 s (1,3 s).", "S10 flash qui remet le trophée (caler 0,56 s sur l'éclat)", "habillage", {"repere_s": {"flash": 0.562}}),
        "flash_appareil_b": (lambda: s_flash_appareil(975, False), "Flash d'appareil photo ancien SANS charge : déclic et éclat à 0,0 s (0,8 s). Pour les flashs répétés.", "S10 flashs en rafale (poser b plusieurs fois, décalés)", "habillage", {"repere_s": {"flash": 0.012}}),
        "confettis": (s_confettis, "Canon à confettis : « fouf » d'air + pop joyeux à 0,012 s, pluie de papier qui voltige (2,6 s).", "S10 confettis en blocs", "bruitage", {"repere_s": {"pop": 0.012}}),
        "tic_compteur_a": (lambda: P.s_tic_compteur(541, 2300, 4800), "Tic de compteur à palettes. Clic à 0,007 s. Alterner avec b.", "S02 compteur de cubes", "habillage", {"repere_s": {"tic": 0.007}}),
        "tic_compteur_b": (lambda: P.s_tic_compteur(542, 2050, 4400), "Tic de compteur, un peu plus grave. Alterner avec a.", "S02", "habillage", {"repere_s": {"tic": 0.007}}),
        "tics_roulement": (lambda: P.s_tics_roulement(2.0), "Le compteur déroule : tics de plus en plus serrés (14 -> 30/s) qui finissent NET au bout du fichier (2,0 s) : caler la FIN sur le ding_compteur.", "S02 compteur jusqu'à « 100 » (caler la fin sur le ding)", "habillage", {"repere_s": {"fin": 2.0}}),
        "tics_roulement_court": (lambda: P.s_tics_roulement(1.0), "La même version courte (1,0 s), fin NETTE : caler la FIN sur le ding_compteur.", "S02 (si le compteur monte en une seconde)", "habillage", {"repere_s": {"fin": 1.0}}),
        "ding_compteur": (s_ding_compteur, "« Ding » final du compteur : sol6 + sa quinte, 2,4 s. Frappe à 0,0 s.", "S02 « ≈ 100 PAR JOUR »", "habillage", {"repere_s": {"ding": 0.0}}),
        "ding_trophee": (s_ding_trophee, "« Ding » du trophée : deux cloches qui montent, éclat de fête (2,2 s). Premier à 0,0 s, plein à 0,12 s.", "S10 le trophée est remis", "habillage", {"repere_s": {"ding": 0.12}}),
        "question_claque": (s_question_claque, "Le grand « ? » qui claque : tok de bois, « boing » qui monte, trois notes de marimba en suspens (1,6 s). Impact à 0,0 s.", "S05 le « ? » au-dessus du tuyau", "habillage", {"repere_s": {"impact": 0.0}}),
        "brillance_vitrine": (s_brillance_vitrine, "Le cube brille dans sa vitrine : cinq notes de glockenspiel qui montent et se perdent (1,8 s).", "S02 début (cube qui tourne, règle « 2 CM »)", "habillage", {"repere_s": {"debut": 0.0}}),
        "whoosh_coupe_a": (lambda: PK.s_whoosh_coupe(681, 300, 1500, 0.34), "Whoosh de coupe, 1er : bond élastique qui s'arrête sur un petit « tup » (0,34 s + queue).", "Coupes S01->S02 (le recul est un whoosh_recul), S03->S04, S05->S06...", "habillage", {"repere_s": {"arrivee": 0.34}}),
        "whoosh_coupe_b": (lambda: PK.s_whoosh_coupe(684, 400, 2200, 0.42), "Whoosh de coupe, 2e : un rien plus long et plus aigu (0,42 s + queue).", "Coupes S07->S08, S09->S10, S10->S11", "habillage", {"repere_s": {"arrivee": 0.42}}),
        "whoosh_recul": (P.s_whoosh_recul, "Grand souffle de recul : monte et s'élargit 1,3 s, retombe 0,5 s.", "S02 recul sur le sentier ; S11 grand recul sur le sentier jalonné", "habillage", {"repere_s": {"sommet": 1.3}}),
    }


GROUPES = [("pop_a", "pop_b", "pop_c", "pop_d"), ("squish_a", "squish_b", "squish_c"), ("clic_coin_a", "clic_coin_b"),
           ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b")]
# instants utiles mesurés après la synthèse : nom -> clé de repere_s
PIC_AUTO = {"pop_a": "pop", "pop_b": "pop", "pop_c": "pop", "pop_d": "pop", "squish_a": "pression", "squish_b": "pression",
            "squish_c": "pression", "clic_coin_a": "clic", "clic_coin_b": "clic"}


# =====================================================================================================
# 9. La musique : espiègle et légère, en sol majeur (pizzicati, marimba, clarinette, basson malicieux)
# =====================================================================================================
CH = {  # nom : (basse MIDI, accord moyen MIDI)
    "G": (43, [59, 62, 67]), "Em": (40, [59, 64, 67]), "C": (36, [60, 64, 67]), "D": (38, [62, 66, 69]),
    "Am": (45, [60, 64, 69]), "D7": (38, [60, 66, 69]), "Bm": (47, [62, 66, 71]), "Em7": (40, [59, 62, 67]),
    "Am7": (45, [60, 64, 67]), "Csus": (36, [62, 67, 72]), "Cmaj7": (36, [59, 64, 67]), "D/F#": (42, [62, 66, 69]),
    "Gsus": (43, [62, 67, 69]), "G/B": (47, [62, 67, 71]), "E7": (40, [59, 62, 68]),
}


def i_clarinette(f, vel, dur, r):
    """Clarinette : harmoniques impairs dominants (le timbre « boisé et creux »), souffle léger, vibrato qui arrive sur les
    notes tenues, attaque douce."""
    d = dur + 0.12
    t = tt(d)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.0 * t) * np.clip((t - 0.25) / 0.3, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    K = int(min(15, 5500 / f))
    y = sum(np.sin(k * ph + 0.3 * k) / (k ** 1.05 if k % 2 else 3.2 * k ** 1.3) for k in range(1, K + 1))
    y = y + 0.4 * reso(y, 1500, 2.0)
    souffle = bp(r.standard_normal(len(t)), max(300, f), 3500) * 0.05 * np.exp(-t / 0.15)
    env = (1 - np.exp(-t / 0.025)) * np.clip((dur + 0.06 - t) / 0.06, 0, 1) * (0.88 + 0.12 * np.exp(-t / 0.2))
    return nrm(lp(y, 3200) * env + souffle * env) * vel


def i_basson(f, vel, dur, r):
    """Basson malicieux : dents de scie adoucies, formant creux vers 450 Hz, attaque nette, staccato volontiers."""
    d = dur + 0.1
    t = tt(d)
    ph = 2 * np.pi * f * t
    K = int(min(16, 3500 / f))
    y = sum(np.sin(k * ph + 0.7 * k) / k / (1 + (k * f / 1100) ** 2) for k in range(1, K + 1))
    y = 0.55 * y + 0.7 * reso(y, 450, 2.5) + 0.25 * reso(y, 1100, 3.0)
    env = (1 - np.exp(-t / 0.012)) * np.clip((dur + 0.04 - t) / 0.05, 0, 1) * (0.85 + 0.15 * np.exp(-t / 0.15))
    bruit = bp(r.standard_normal(len(t)), 400, 2200) * 0.04 * env_exp(t, 0.002, 0.02)
    return nrm(lp(y, 2300) * env + bruit) * vel


def coupe(x, dur, rel=0.03):
    return fondu(x[: int(round(dur * SR))], 0.0003, rel)


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(2100)
    sections = {}
    info = {"temps_forts": [], "sections": [], "grilles": {}, "sources": {}}
    T_FIN = M.d["fin"]["from"] / FPS

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, s=0.004):
        return t0 + float(np.clip(r.normal(0, s), -2.5 * s, 2.5 * s))

    def hv(v, s=0.06):
        return float(np.clip(v * (1 + r.normal(0, s)), 0.05, 1.15))

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    def mot(l, frag, occ=0, fin=False):
        return M.mot(l, frag, occ, fin)

    def pizz(S, m, t0, vel, dur, g, pan=0.0, envoi=0.2):
        S["melodie"].poser(coupe(i_pizz(n2f(m), hv(vel), r), dur), hu(t0), g, pan, envoi)

    def marimba(S, m, t0, vel, dur, g, pan=0.0, envoi=0.25):
        S["melodie"].poser(coupe(i_marimba(n2f(m), hv(vel), r), dur, 0.05), hu(t0), g, pan, envoi)

    def clar(S, m, t0, vel, dur, g, pan=0.1, envoi=0.3):
        S["melodie"].poser(coupe(i_clarinette(n2f(m), hv(vel), dur, r), dur + 0.1, 0.06), hu(t0, 0.003), g, pan, envoi)

    def basson(S, m, t0, vel, dur, g=0.35, pan=-0.1):
        S["basse"].poser(coupe(i_basson(n2f(m), hv(vel), dur, r), dur + 0.08, 0.05), hu(t0, 0.003), g, pan, 0.08)

    def bassiste(S, m, t0, vel, dur, g=0.5):
        S["basse"].poser(coupe(i_basse(n2f(m), hv(vel), dur, r), dur + 0.15, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def glock(S, m, t0, vel, g=0.1, pan=0.3):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def caisse(S, t0, vel, g=0.2, pan=0.1):
        S["percussions"].poser(PK.p_caisse_claire(hv(vel), r), hu(t0, 0.003), g, pan, 0.12)

    def roulement(S, ta, tb, vmax, g=0.2, pas0=0.06, pas1=0.045):
        t0, i = ta, 0
        while t0 < tb - 0.02:
            p = (t0 - ta) / max(tb - ta, 1e-3)
            caisse(S, t0, vmax * (0.25 + 0.75 * np.sin(np.pi * p)), g, 0.15 if i % 2 else -0.05)
            t0 += pas0 + (pas1 - pas0) * np.sin(np.pi * p)
            i += 1

    def bloc(S, g, b0, b1, prog, tmax, bas="basson", stab=0.0, arp=None, arp_vel=0.5, arp_g=0.22, nappe_g=0.0,
             nappe_fc=1800, wood=0.0, tek=0.0, grosse=0.0, arp_inst="pizz", basse_g=0.4, marche=False, arp_dur=0.22):
        """Joue une progression d'accords (cyclique) entre les temps b0 et b1 de la grille g."""
        b, i = b0, 0
        while b < b1 - 1e-6:
            nom, ln = prog[i % len(prog)]
            ln = min(ln, b1 - b)
            t0, t1 = g(b), g(b + ln)
            if t0 >= tmax:
                break
            racine, tons = CH[nom]
            dur_b = (t1 - t0) / ln
            if bas == "basson":
                for q in range(int(ln)):
                    ts = g(b + q)
                    if ts >= tmax:
                        break
                    m = racine + 12 + (7 if (marche and q % 2) else 0)
                    basson(S, m, ts, 0.75 if q % 2 == 0 else 0.55, dur_b * 0.5, basse_g)
            elif bas == "basse":
                bassiste(S, racine, t0, 0.8, dur_b * min(ln, 2) * 0.85, basse_g)
                if ln >= 2:
                    bassiste(S, racine + (7 if ln > 2 else 0), g(b + ln / 2), 0.6, dur_b * 0.8, basse_g * 0.8)
            if stab > 0:
                for q in np.arange(1.0 if ln >= 2 else 0.5, ln, 2.0 if ln >= 2 else 1.0):
                    if g(b + q) >= tmax:
                        break
                    for j, m in enumerate(tons):
                        pizz(S, m, g(b + q) + j * 0.012, 0.55, 0.3, stab * 0.4, -0.3 + 0.3 * j, 0.25)
            if arp:
                for s in range(int(ln * 2)):
                    idx = arp[s % len(arp)]
                    if idx is None:
                        continue
                    m = tons[idx % len(tons)] + 12 * (idx // len(tons)) + 12
                    ts = g(b + s / 2)
                    if ts >= tmax:
                        break
                    v = arp_vel * (1.0 if s % 2 == 0 else 0.75)
                    pan = -0.35 + 0.15 * (s % 5)
                    if arp_inst == "pizz":
                        pizz(S, m, ts, v, arp_dur, arp_g, pan)
                    elif arp_inst == "clar":
                        clar(S, m, ts, v, arp_dur, arp_g, pan)
                    else:
                        marimba(S, m, ts, v, arp_dur, arp_g, -pan)
            if nappe_g > 0:
                Lp, Rp = i_nappe(tons + [tons[0] - 12], (t1 - t0) + 0.15, nappe_fc, r, 0.35, 0.5)
                S["nappe"].poser_st(Lp, Rp, t0 - 0.03, nappe_g, envoi=0.5)
            if wood > 0:
                for q in range(int(ln)):
                    if g(b + q + 0.5) >= tmax:
                        break
                    S["percussions"].poser(p_woodblock(hv(0.35), r, aigu=bool(q % 2)), hu(g(b + q + 0.5)), wood, 0.3 if q % 2 else -0.3, 0.15)
            if tek > 0:
                for q in range(int(ln)):
                    if g(b + q + 0.5) >= tmax:
                        break
                    S["percussions"].poser(p_tek(hv(0.4), r), hu(g(b + q + 0.5)), tek, 0.2, 0.15)
            if grosse > 0:
                S["percussions"].poser(p_grosse(hv(0.55), r), t0, grosse, 0.0, 0.14)
            b += ln
            i += 1

    def grille(points, pas, nom):
        a = ancres(points, pas)
        gr = Grille(a)
        info["grilles"][nom] = {"ancres": [(round(x, 3), int(k)) for x, k in a], "pas_s": [round(p, 3) for p in gr.pas()]}
        return gr

    def cues_de(plan, sons, decalage=0.0):
        a, b = M.plans[plan]["from"], M.plans[plan]["to"]
        return sorted(c["image"] / FPS + decalage for c in M.cues if c.get("son") in sons and a <= c["image"] < b)

    POPS = ("pop_a", "pop_b", "pop_c", "pop_d")

    # ------------------------------------------------------------------------------------------------
    # A. S01-S02 : l'accroche. Pizzicati malicieux, le quatrième cube, la vitrine, la montée vers « 100 »
    # ------------------------------------------------------------------------------------------------
    s02, s03 = M.plan("S02")[0], M.plan("S03")[0]
    PA = section("A")
    t_mot_pop = mot("L01", "cubes")
    t_pop, src_pop = t_mot_pop, "mot « cubes. »"
    pops = cues_de("S01", POPS, POP_DECALAGE)
    if pops:
        t_pop, src_pop = min(pops, key=lambda x: abs(x - t_mot_pop)), "repère pop_* de CUES_C1 + décalage du fichier"
    t_ding, src_ding = mot("L02", "100"), "mot « 100 »"
    dg = cues_de("S02", ("ding_compteur",))
    if dg:
        t_ding, src_ding = dg[0], "repère ding_compteur de CUES_C1"
    info["sources"]["pop_S01"], info["sources"]["ding_S02"] = src_pop, src_ding
    gA = grille([0.0, t_pop, t_ding, s03], 0.5, "A")
    bloc(PA, gA, 0, float(gA.b[1]), [("G", 2), ("Em", 2), ("C", 2), ("D", 2)], t_pop, stab=0.5, marche=True,
         arp=[3, None, 5, None, 4, 3, None, 2], arp_vel=0.5, arp_g=0.22, wood=0.1, tek=0.05, basse_g=0.4)
    bloc(PA, gA, float(gA.b[1]), float(gA.b[2]), [("G", 2), ("C", 2), ("D", 2), ("G", 2)], t_ding - 0.05, stab=0.45, marche=True,
         arp=[0, 2, 4, 2, 5, 4, 2, 4], arp_vel=0.5, arp_g=0.22, arp_inst="marimba", wood=0.1, tek=0.08, basse_g=0.42)
    bloc(PA, gA, float(gA.b[2]), float(gA.b[3]), [("D", 2)], s03, stab=0.5, arp=[3, 4, 5, 4], arp_vel=0.5, arp_g=0.2, basse_g=0.4)
    # le quatrième cube : petite course de marimba, accord pizzicato, étincelle, « oh ! » de clarinette
    for j, m in enumerate((79, 83, 86, 91)):
        marimba(PA, m, t_pop + j * 0.045, 0.6, 0.2, 0.22, -0.3 + 0.2 * j)
    for j, m in enumerate((55, 59, 62, 67)):
        pizz(PA, m, t_pop + j * 0.012, 0.8, 0.35, 0.32, -0.3 + 0.2 * j)
    glock(PA, 103, t_pop + 0.04, 0.55, 0.12)
    clar(PA, 74, t_pop + 0.14, 0.55, 0.28, 0.2)
    fort("pop_cube", t_pop, f"4e cube (marimba + pizzicati + « oh ! » de clarinette) — source : {src_pop}")
    # la vitrine : le cube tourne, glockenspiel en scintillement
    for k, m in enumerate((91, 95, 98, 95, 91, 98)):
        glock(PA, m, s02 + 0.1 + 0.17 * k, 0.4, 0.08, -0.3 + 0.12 * k)
    # montée vers « 100 »
    gamme = [67, 69, 71, 72, 74, 76, 78, 79, 81, 83, 84, 86, 88, 90, 91]
    t_deb = max(s02 + 1.0, t_ding - 1.1, mot("L02", "près"))
    for i, m in enumerate(gamme):
        tk = t_deb + (t_ding - t_deb) * (i / len(gamme)) ** 0.85 * 0.97
        marimba(PA, m, tk, 0.45 + 0.4 * i / len(gamme), 0.3, 0.2, -0.5 + i / len(gamme))
    PA["percussions"].poser(P.p_montee(max(0.5, t_ding - t_deb), 2103), t_deb, 0.16, 0.0, 0.2)
    for j, m in enumerate((48, 55, 59, 62, 67, 71)):
        PA["melodie"].poser(i_harpe(n2f(m), 0.8, r), t_ding + j * 0.02, 0.26, -0.4 + 0.15 * j, 0.3)
    glock(PA, 103, t_ding, 0.6, 0.13, 0.2)
    glock(PA, 110, t_ding + 0.06, 0.5, 0.09, -0.2)
    PA["percussions"].poser(p_grosse(0.8, r), t_ding, 0.3, 0.0, 0.14)
    PA["basse"].poser(i_basse(n2f(43), 0.9, 0.9, r), t_ding, 0.45, 0.0, 0.04)
    fort("compteur100", t_ding, f"« ≈ 100 PAR JOUR » (accord plein, grosse caisse douce) — source : {src_ding}")

    # ------------------------------------------------------------------------------------------------
    # B. S03-S04 : sur la pointe des pieds la nuit, puis « un cube, ça ne roule pas »
    # ------------------------------------------------------------------------------------------------
    s04, s05 = M.plan("S04")[0], M.plan("S05")[0]
    PB = section("B")
    t_roule, t_pas = mot("L04", "roule"), mot("L04", "pas")
    gB = grille([s03, s04, t_roule, s05], 0.6, "B")
    bloc(PB, gB, 0, float(gB.b[1]), [("Em", 2), ("Bm", 2), ("Em", 1)], s04, marche=True, stab=0.4,
         arp=[None, 3, None, 4, None, 5, None, 4], arp_vel=0.45, arp_g=0.2, wood=0.08, basse_g=0.42)
    p3 = cues_de("S03", POPS, POP_DECALAGE) or [mot("L03", "pose") + 0.2, mot("L03", "souches")]
    for k, tp_ in enumerate(p3[:4]):                           # un clin d'œil de marimba et de glockenspiel à chaque pop
        marimba(PB, 86 + 2 * (k % 3), tp_, 0.5, 0.2, 0.2, 0.2 - 0.2 * k)
        glock(PB, 98 + 2 * (k % 3), tp_ + 0.02, 0.4, 0.09)
        fort(f"pop_S03_{k + 1}", tp_, "pile de cubes sur une souche / une pierre : clin d'œil de marimba")
    bloc(PB, gB, float(gB.b[1]), float(gB.b[2]), [("C", 2), ("D7", 2), ("G", 1)], t_roule - 0.06, marche=True, stab=0.4,
         arp=[3, None, 4, None], arp_vel=0.45, arp_g=0.2, wood=0.1, basse_g=0.42)
    t_terr = mot("L04", "territoire")
    for j, m in enumerate((71, 74, 71, 67)):                   # clarinette sournoise sur « territoire »
        clar(PB, m, t_terr + 0.05 + j * 0.2, 0.5, 0.17, 0.2, 0.15)
    pizz(PB, 43, mot("L04", "cube"), 0.8, 0.3, 0.3, -0.2)
    for k, m in enumerate((91, 88, 86, 84, 83, 81, 79, 76, 74, 72)):   # la boulette dégringole sur « roule »
        marimba(PB, m, t_roule + k * 0.04, 0.6 - 0.04 * k, 0.1, 0.2, 0.5 - 0.1 * k)
    PB["percussions"].poser(p_woodblock(0.9, r, aigu=False), t_pas, 0.3, 0.0, 0.15)
    pizz(PB, 43, t_pas, 0.9, 0.4, 0.34, 0.0)
    pizz(PB, 55, t_pas + 0.02, 0.7, 0.4, 0.22, 0.1)
    basson(PB, 43 + 12, t_pas, 0.8, 0.3, 0.4)
    fort("boulette_roule", t_roule, "« roule » : la boulette dégringole (marimba descendant)")
    fort("cube_ne_roule_pas", t_pas, "« pas. » : le cube reste (bois sec + pizzicato)")
    for q in range(3):                                         # et il repart sur la pointe des pieds
        pizz(PB, 62 + 5 * (q % 2), t_pas + 0.55 + q * 0.3, 0.4 - 0.1 * q, 0.2, 0.16, 0.2)

    # ------------------------------------------------------------------------------------------------
    # C. S05-S06 : l'énigme. Interrogatif, puis le gag du tampon et le « wah » du basson
    # ------------------------------------------------------------------------------------------------
    s06, s07 = M.plan("S06")[0], M.plan("S07")[0]
    PC = section("C")
    t_coins, t_tuyau, t_rond = mot("L05", "coins"), mot("L05", "tuyau"), mot("L05", "rond")
    t_rate, src_rate = mot("L06", "Raté"), "mot « Raté : »"
    tr = cues_de("S06", ("tampon_rate",))
    if tr:
        t_rate, src_rate = tr[0], "repère tampon_rate de CUES_C3"
    info["sources"]["tampon_S06"] = src_rate
    gC1 = grille([s05, t_coins, t_rond, s06], 0.6, "C1")
    bloc(PC, gC1, 0, float(gC1.b[3]), [("Csus", 2), ("Em7", 2), ("Am7", 2), ("D/F#", 2)], t_rond + 0.9, bas="basse", stab=0.0,
         arp=[3, None, None, 4, None, 5, None, None], arp_vel=0.45, arp_g=0.2, arp_inst="marimba", arp_dur=0.4, wood=0.05,
         basse_g=0.34, nappe_g=0.1, nappe_fc=1500)
    for j, m in enumerate((74, 76, 79)):                       # « ... avec un tuyau » : la phrase monte
        clar(PC, m, t_tuyau - 0.05 + j * 0.16, 0.5, 0.14, 0.2, 0.1)
    clar(PC, 83, t_rond, 0.62, 1.1, 0.22, 0.1)                 # « rond ? » : la note reste en suspens, plus haut
    glock(PC, 95, t_rond + 0.1, 0.4, 0.09)
    fort("rond_question", t_rond, "« rond ? » : la clarinette monte et reste en suspens")
    gC2 = grille([s06, t_rate, s07], 0.5, "C2")
    bloc(PC, gC2, 0, float(gC2.b[1]), [("C", 2), ("G", 2)], t_rate - 0.12, marche=True, stab=0.45,
         arp=[0, 2, 4, 2], arp_vel=0.5, arp_g=0.2, arp_inst="marimba", wood=0.12, basse_g=0.42)
    t_elle, t_est, t_ronde = mot("L06", "elle"), mot("L06", "est"), mot("L06", "ronde")
    for tn_, m_, du_, v_ in ((t_elle, 58, 0.13, 0.85), (t_est, 56, 0.13, 0.85), (t_ronde, 53, 0.65, 1.0)):   # le « wah-wah » du basson
        basson(PC, m_, tn_, v_, du_, 0.55)
    pizz(PC, 48, t_ronde + 0.6, 0.7, 0.4, 0.26, 0.0)
    pizz(PC, 55, t_ronde + 0.62, 0.55, 0.4, 0.2, 0.2)
    fort("rate", t_rate, f"« Raté » : la musique se tait avant le tampon — source : {src_rate}")
    fort("wah_wah", t_ronde, "« ronde. » : le basson retombe (wah-wah)")

    # ------------------------------------------------------------------------------------------------
    # D. S07-S09 : l'horloger. Tic-tac mécanique, deux temps nets, une pression = un temps fort
    # ------------------------------------------------------------------------------------------------
    s08, s09, s10 = M.plan("S08")[0], M.plan("S09")[0], M.plan("S10")[0]
    PD = section("D")
    t_10, t_long = mot("L07", "10"), mot("L07", "long")
    gD1 = grille([s07, t_10, s08], 0.4, "D1")
    bloc(PD, gD1, 0, float(gD1.b[2]), [("G", 2), ("C", 2), ("G", 2), ("D", 2)], s08, marche=True, stab=0.3,
         arp=[0, 2, 1, 2, 0, 2, 1, 2], arp_vel=0.48, arp_g=0.2, arp_inst="marimba", arp_dur=0.2, wood=0.2, tek=0.12, basse_g=0.4)
    for k, m in enumerate((67, 71, 74, 79)):
        marimba(PD, m, t_10 + k * 0.05, 0.6, 0.2, 0.2, -0.3 + 0.2 * k)
    glock(PD, 103, t_10 + 0.05, 0.5, 0.1)
    basson(PD, 43, t_long, 0.9, 0.55, 0.5)
    PD["percussions"].poser(p_grosse(0.7, r), t_long, 0.22, 0.0, 0.14)
    fort("dix_metres", t_10, "« 10 » : course de marimba, étincelle")
    t_dures, t_soup = mot("L08", "dures"), mot("L08", "souples")
    gD2 = grille([s08, t_dures, t_soup, s09], 0.45, "D2")
    bloc(PD, gD2, 0, float(gD2.b[3]), [("Am7", 2), ("D7", 2), ("G", 2)], s09, marche=False, stab=0.0,
         arp=[0, None, 2, None], arp_vel=0.4, arp_g=0.16, arp_inst="marimba", wood=0.12, tek=0.08, basse_g=0.3)
    PD["percussions"].poser(p_woodblock(0.95, r, aigu=False), t_dures, 0.35, -0.2, 0.15)
    basson(PD, 43, t_dures, 0.9, 0.35, 0.5)
    pizz(PD, 83, t_soup, 0.5, 0.3, 0.26, 0.3)
    glock(PD, 98, t_soup, 0.35, 0.08)
    fort("dur", t_dures, "« dures » : bois grave + basson (ferme)")
    fort("souple", t_soup, "« souples » : pizzicato aigu (léger)")
    pr = cues_de("S09", ("squish_a", "squish_b", "squish_c"), SQUISH_DECALAGE)
    press, src_press = [mot("L09", "chaque"), mot("L09", "contraction"), mot("L09", "zones"), mot("L09", "sculptent"),
                        mot("L09", "coins")], "mots (chaque, contraction, zones, sculptent, coins)"
    if len(pr) >= 3:
        press, src_press = pr, "repères squish_* de CUES_C4 + décalage du fichier"
    info["sources"]["pressions_S09"] = src_press
    basses, hautes = (43, 47, 50, 55, 59, 62, 67), (67, 71, 74, 79, 83, 86, 91)
    for k, tp_ in enumerate(press):
        j = min(k, len(basses) - 1)
        PD["percussions"].poser(p_tek(0.85, r), hu(tp_, 0.002), 0.3, 0.0, 0.1)
        PD["percussions"].poser(p_woodblock(0.9, r, aigu=False), hu(tp_, 0.002), 0.3, -0.2, 0.1)
        bassiste(PD, basses[j], tp_, 0.85, 0.2, 0.4)
        basson(PD, basses[j] + 12, tp_, 0.9, 0.12, 0.45)
        marimba(PD, hautes[j], tp_ + 0.02, 0.7, 0.2, 0.22, -0.4 + 0.15 * j)
        PD["percussions"].poser(p_woodblock(0.4, r, aigu=True), hu(tp_ + 0.2), 0.12, 0.3, 0.1)
        fort(f"pression_{k + 1}", tp_, "une contraction = un temps fort (tek + bois + basson + marimba qui monte)")
    PD["percussions"].poser(P.p_montee(0.5, 2104), press[0] - 0.5, 0.1, 0.0, 0.2)
    t_fin9 = press[-1]
    for j, m in enumerate((48, 55, 59, 62, 67, 71)):
        PD["melodie"].poser(i_harpe(n2f(m), 0.8, r), t_fin9 + 0.03 + j * 0.02, 0.24, -0.4 + 0.15 * j, 0.3)
    glock(PD, 103, t_fin9 + 0.06, 0.55, 0.12)
    clar(PD, 79, t_fin9 + 0.05, 0.6, 0.5, 0.2)
    PD["percussions"].poser(p_grosse(0.8, r), t_fin9, 0.3, 0.0, 0.14)

    # ------------------------------------------------------------------------------------------------
    # E. S10 : le prix. Petite fanfare, rires de marimba, puis la réflexion
    # ------------------------------------------------------------------------------------------------
    s11 = M.plan("S11")[0]
    PE = section("E")
    t_prix, t_rire, t_puis, t_refl = mot("L10", "prix"), mot("L10", "rire"), mot("L10", "puis"), mot("L10", "réfléchir")
    gE = grille([s10, t_prix, t_rire, t_refl, s11], 0.45, "E")
    bloc(PE, gE, 0, float(gE.b[1]), [("G", 2), ("D", 2)], t_prix, marche=True, stab=0.4, arp=[3, None, 4, None],
         arp_vel=0.5, arp_g=0.2, wood=0.1, tek=0.06, basse_g=0.4)
    roulement(PE, t_prix - 0.8, t_prix - 0.02, 0.55, 0.18, 0.06, 0.035)
    bloc(PE, gE, float(gE.b[1]), float(gE.b[2]), [("G", 2), ("C", 2), ("D", 2)], t_rire, marche=True, stab=0.45,
         arp=[0, 2, 4, 2], arp_vel=0.5, arp_g=0.2, arp_inst="marimba", wood=0.1, tek=0.06, basse_g=0.44, grosse=0.2)
    for tn_, m_, du_ in ((0.0, 74, 0.12), (0.15, 74, 0.12), (0.3, 74, 0.12), (0.45, 79, 0.9)):    # la petite fanfare
        PE["melodie"].poser(coupe(i_cor(n2f(m_), 0.7, du_, r), du_ + 0.2, 0.08), t_prix + tn_, 0.17, 0.1, 0.4)
        PE["melodie"].poser(coupe(i_cor(n2f(m_ - 3), 0.6, du_, r), du_ + 0.2, 0.08), t_prix + tn_, 0.1, -0.1, 0.4)
        clar(PE, m_ + 12, t_prix + tn_, 0.5, du_, 0.1, 0.3)
    caisse(PE, t_prix, 0.7, 0.2)
    caisse(PE, t_prix + 0.15, 0.6, 0.18)
    caisse(PE, t_prix + 0.3, 0.6, 0.18)
    caisse(PE, t_prix + 0.45, 0.9, 0.22)
    PE["percussions"].poser(P.p_cymbale(r, 1.6, 0.5), t_prix + 0.45, 0.03, 0.0, 0.3)
    PE["percussions"].poser(p_grosse(0.8, r), t_prix + 0.45, 0.3, 0.0, 0.14)
    for j, m in enumerate((55, 59, 62, 67, 71, 74)):
        PE["melodie"].poser(i_harpe(n2f(m), 0.7, r), t_prix + 0.45 + j * 0.03, 0.18, -0.4 + 0.15 * j, 0.3)
    for k in range(3):                                         # « rire » : ha-ha-ha de marimba
        marimba(PE, 79, t_rire + 0.02 + k * 0.14, 0.7 - 0.1 * k, 0.1, 0.22, -0.3 + 0.3 * k)
        pizz(PE, 67, t_rire + 0.02 + k * 0.14, 0.6, 0.12, 0.18, 0.2)
    bloc(PE, gE, float(gE.b[3]), float(gE.b[4]), [("Am7", 2), ("D/F#", 2)], s11 + 0.2, bas="basse", stab=0.0,
         arp=[0, None, 2, None], arp_vel=0.35, arp_g=0.15, arp_inst="marimba", arp_dur=0.5, basse_g=0.32, nappe_g=0.1, nappe_fc=1400)
    for k, (m_, du_) in enumerate(((79, 0.7), (76, 0.7), (74, 1.0))):          # « réfléchir » : on se gratte le menton
        clar(PE, m_, t_refl + k * 0.55, 0.45, du_, 0.2, 0.1)
    fort("prix", t_prix, "« prix » : petite fanfare (cor, clarinette, caisse claire, cymbale)")
    fort("rire", t_rire, "« rire » : ha-ha-ha de marimba")
    fort("refl", t_refl, "« réfléchir » : clarinette pensive qui descend")

    # ------------------------------------------------------------------------------------------------
    # F. S11 : l'aube, tendre. Cordes douces, harpe, clarinette, accord final sur « blocs. », extinction
    # ------------------------------------------------------------------------------------------------
    PF = section("F")
    t_nat, t_quel, t_fab, t_blocs = mot("L11", "nature"), mot("L11", "quelqu"), mot("L11", "fabrique"), mot("L11", "blocs")
    accs = [("G", s11), ("Cmaj7", t_nat), ("Em7", t_quel), ("D", t_fab)]
    for k, (nom, ta) in enumerate(accs):
        tb = accs[k + 1][1] if k + 1 < len(accs) else t_blocs
        racine, tons = CH[nom]
        Lp, Rp = i_nappe(tons + [tons[0] - 12], (tb - ta) + 0.2, 1500, r, 0.4, 0.5)
        PF["nappe"].poser_st(Lp, Rp, ta - 0.03, 0.14, envoi=0.5)
        bassiste(PF, racine, ta, 0.7, tb - ta, 0.34)
        for s_, idx in enumerate((0, 1, 2, 1)):                # arpège lent de harpe
            ts = ta + s_ * ((tb - ta) / 4.0)
            if ts < tb - 0.05:
                PF["melodie"].poser(i_harpe(n2f(tons[idx % 3] + 12), 0.5, r), hu(ts), 0.15, -0.3 + 0.2 * s_, 0.35)
    for tn_, m_, du_ in ((s11 + 0.2, 71, 0.55), (t_nat, 74, 0.5), (t_quel, 76, 0.4), (t_fab - 0.1, 74, 0.35)):
        clar(PF, m_, tn_, 0.45, du_, 0.17, 0.15)
    d_fin = max(0.5, T_FIN - 0.1 - t_blocs)
    Lp, Rp = i_nappe([43, 50, 55, 59, 62, 67], d_fin, 2000, r, 0.05, 0.5)
    PF["nappe"].poser_st(Lp, Rp, t_blocs - 0.02, 0.2, envoi=0.5)
    PF["melodie"].poser(coupe(i_cor(n2f(79), 0.6, d_fin * 0.8, r), d_fin * 0.9, 0.3), t_blocs, 0.15, 0.1, 0.4)
    for j, m in enumerate((43, 55, 59, 62, 67, 71, 74)):
        PF["melodie"].poser(i_harpe(n2f(m), 0.75, r), t_blocs + j * 0.03, 0.2, -0.5 + 0.14 * j, 0.3)
    glock(PF, 103, t_blocs, 0.55, 0.12)
    glock(PF, 110, t_blocs + 0.09, 0.4, 0.08, -0.3)
    PF["basse"].poser(i_basse(n2f(43), 0.9, d_fin * 0.7, r), t_blocs, 0.5, 0.0, 0.04)
    PF["percussions"].poser(p_grosse(0.6, r), t_blocs, 0.2, 0.0, 0.14)
    fort("aube", s11, "l'aube : cordes douces, harpe, clarinette tendre")
    fort("final", t_blocs, "« blocs. » : accord final de sol, étincelle ; il s'éteint avant la fin de marque")

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, enveloppes, somme par piste
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    ir_sec = {"A": I["air"], "B": I["air"], "C": I["studio"], "D": I["studio"], "E": I["salle"], "F": I["salle"]}
    fin = np.clip((T_FIN - t) / 0.9, 0, 1) ** 1.5
    EQ = {"A": {"percussions": 9.0, "melodie": 2.0, "basse": 0.0},
          "B": {"percussions": 11.0, "melodie": 3.0, "basse": 0.0},
          "C": {"percussions": 10.0, "melodie": 3.0, "basse": 0.0},
          "D": {"percussions": 11.0, "melodie": 3.0, "basse": 0.0},
          "E": {"percussions": 5.0, "melodie": 2.0, "basse": 0.0},
          "F": {"percussions": 4.0, "melodie": 1.0, "basse": 0.0}}
    GS = {"A": -1.5, "B": 3.5, "C": 0.5, "D": 0.5, "E": 0.0, "F": -4.0}     # gain de section (dB), réglé à la mesure
    stems = {k: np.zeros((n, 2)) for k in STEMS}
    for nom, Pst in sections.items():
        ir = ir_sec[nom]
        for k in STEMS:
            p = Pst[k]
            if not np.any(p.sec) and not np.any(p.envoi):
                continue
            wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
            stems[k] += (p.sec + wet) * fin[:, None] * 10 ** ((EQ.get(nom, {}).get(k, 0.0) + GS[nom]) / 20)
    stems["percussions"] = stems["percussions"] - 0.44 * lp(stems["percussions"], 90, 2)
    bornes = [("A", "l'accroche (S01-S02)", 0.0, s03, "pizzicati malicieux, 4e cube (marimba + clarinette), vitrine de glockenspiel, montée vers « 100 », accord plein sur le ding"),
              ("B", "la nuit (S03-S04)", s03, s05, "sur la pointe des pieds : basson staccato, pizzicati, clins d'œil de marimba à chaque pop ; la boulette dégringole, le cube reste"),
              ("C", "l'énigme (S05-S06)", s05, s07, "interrogatif (suspendu, clarinette qui monte et reste en l'air) ; silence avant le tampon, wah-wah du basson sur « ronde »"),
              ("D", "l'horloger (S07-S09)", s07, s10, "tic-tac mécanique de bois et de marimba ; deux temps nets (dur / souple) ; un temps fort par pression, de plus en plus haut ; accord plein sur le cube"),
              ("E", "le prix (S10)", s10, s11, "petite fanfare (cor, clarinette, caisse claire, cymbale), ha-ha-ha de marimba, clarinette pensive"),
              ("F", "l'aube (S11)", s11, T_FIN, "tendre : cordes douces, harpe, clarinette ; accord de sol final sur « blocs. » ; extinction avant la fin de marque")]
    for nom, titre, a, b_, note in bornes:
        gr = info["grilles"].get(nom) or info["grilles"].get(nom + "1")
        info["sections"].append({"nom": nom, "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)),
                                 "pas_s": gr["pas_s"] if gr else None, "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    return stems, info


# =====================================================================================================
# 10. Mesures, contrôles, catalogue
# =====================================================================================================
def main():
    global POP_DECALAGE, SQUISH_DECALAGE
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
    chemin_json = WOMBAT / "sons.json"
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
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        if seulement is None or nom in seulement or not chemin.exists():
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
            ecrire_wav(chemin, x)
    for groupe in GROUPES:                                     # les prises d'un même son à la même sonie
        mesures = {nom: lufs_m_max(lire_wav(DOSSIER_SON / f"{nom}.wav")) for nom in groupe}
        cible = min(mesures.values())
        for nom, v in mesures.items():
            if v - cible > 0.15:
                ecrire_wav(DOSSIER_SON / f"{nom}.wav", lire_wav(DOSSIER_SON / f"{nom}.wav"), gain=10 ** ((cible - v) / 20))
    pics = {nom: pic(lire_wav(DOSSIER_SON / f"{nom}.wav")) for nom in PIC_AUTO}
    POP_DECALAGE = round(float(np.mean([pics[k] for k in ("pop_a", "pop_b", "pop_c", "pop_d")])), 3)
    SQUISH_DECALAGE = round(float(np.mean([pics[k] for k in ("squish_a", "squish_b", "squish_c")])), 3)
    print(f"   instants utiles mesurés : {pics} -> POP_DECALAGE {POP_DECALAGE}, SQUISH_DECALAGE {SQUISH_DECALAGE}")
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        x = lire_wav(chemin)
        mes = ebur128(chemin)
        entree = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc,
                  "plans": plans, "categorie": categorie,
                  "lufs_m_max": lufs_m_max(x), "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"]}
        entree.update(json.loads(json.dumps(extra)))
        if nom in PIC_AUTO:
            entree["repere_s"] = {PIC_AUTO[nom]: pics[nom]}
        entree["gain_db_conseille"] = PK.gain_conseille(categorie, entree)
        sortie[nom] = entree
        lignes_loud.append(f"{nom:<22}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
                           f"I {str(entree['lufs_i']):>6}   crête vraie {entree['crete_vraie_dbfs']}   "
                           f"gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    # ---------------- musique ----------------
    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) \
        or not (DOSSIER_SON / "musique.wav").exists()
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
        print("   RMS des pistes (dBFS) :", rms)
        apres = mix[int((info["fin_musique_s"] + 0.05) * SR):] * g
        niveau_apres = round(float(20 * np.log10(np.abs(apres).max() + 1e-12)), 1) if len(apres) else None
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "sol majeur (espiègle), mi mineur / suspendu pour la nuit et l'énigme",
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "grilles": info["grilles"], "sources": info["sources"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": int(round(info["fin_musique_s"] * FPS)),
            "niveau_apres_fin_dbfs": niveau_apres,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {s["id"]: [s["from"], s["to"]] for s in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain "
                    "que musique.wav (leur somme redonne musique.wav). La musique est DÉJÀ éteinte à fin_musique_s (= début "
                    "de la fin de marque, fondu de 0,9 s) : rien à couper. Si le minutage ou les repères changent : "
                    "python audio/wombat_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s["nom"]: lufs_int(xm[int(s["debut_s"] * SR):int(s["fin_s"] * SR)]) for s in info["sections"]}
    desc_stems = {"percussions": "caisse claire discrète, grosse caisse, woodblock, tek, cymbale douce, souffles de montée",
                  "basse": "basson malicieux et basse ronde", "melodie": "pizzicati, marimba, clarinette, cor doux, harpe, glockenspiel",
                  "nappe": "cordes tenues (S05, S10, S11)"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, composée à partir du minutage (0,0 s = image 0). Voir « _musique » pour les sections, les temps forts et la fin.",
        "plans": "S01 à S11 (éteinte avant la fin de marque)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm), "gain_db_conseille": round(-24.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<22}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S11", "categorie": "musique", "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<22}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/wombat_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (pop a-d, squish a-c, clic_coin a-b, tic a-b, whoosh a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30)"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
    P.planche_detail(["pop_a", "pop_d", "squish_a", "clic_coin_a", "tampon_rate"], CONTROLE / "detail_chocs.png")
    P.planche_detail(["grognement_content", "baillement", "reniflement"], CONTROLE / "detail_wombat.png", fmax=5000.0)
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
