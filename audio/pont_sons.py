"""Bibliothèque sonore + musique de la vidéo « le pont de Londres déménagé dans le désert » (série CHANTIERS, ≈ 43 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe : aucun fichier téléchargé, aucun service en
ligne. Les outils, instruments, mesures et plusieurs sons (tics de compteur, whoosh, corde, tampon, clapotis, ding...)
sont IMPORTÉS de audio/pyramide_sons.py, audio/barrage_sons.py, audio/parachute_sons.py et audio/wombat_sons.py (ne
renommer aucun de ces fichiers, ne rien y modifier) : ce script n'ajoute que ce qui manque (le « toc » de pierre en
trois hauteurs, pancarte, bus, klaxon, pont qui s'enfonce, caisse enregistreuse, billets, pinceau, cargo, camions,
pelleteuse, vanne, grande vague, bateau, appareil photo, « ? », désert...) et la musique « coup de bluff ».

Relancer (depuis la racine du projet) :
    python audio/pont_sons.py                        # tout (bruitages + musique + contrôles)
    python audio/pont_sons.py --sans-musique         # bruitages seulement (la musique existante est gardée)
    python audio/pont_sons.py --seulement musique    # ne refait QUE la musique (après un changement de minutage)
    python audio/pont_sons.py --seulement toc_a,bus_ronron --sans-musique   # ne refait que ces sons
    python audio/pont_sons.py --cache                # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/pont/son/*.wav (48 kHz, 16 bits, stéréo ; crête vraie des bruitages à -1 dBFS : le niveau se règle
    au mixage avec gain_db_conseille) ;
  - src/blocs/pont/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clés "_musique", "_info" ;
  - contrôles : out/blocs/pont/son_controle/ (planches forme d'onde + spectrogramme, loudness.txt).

Le minutage vient de audio/pont_cues.ts (esbuild + node). La musique suit les repères sonores des chapitres (CUES_Cn)
quand ils existent (ding_caisse en S03, bloc_cale en S07, grande_vague_eau en S09), sinon les mots de la voix. Un
repère marque le DÉBUT du fichier : l'instant utile est `repere_s` plus loin (la musique l'ajoute elle-même).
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
import wombat_sons as W  # noqa: E402
from pyramide_sons import (  # noqa: E402
    SR, FPS, Minutage, Piste, STEMS, Grille, ancres, bp, boucler, bruit_forme, clic_bois, cloche, ebur128,
    ecrire_wav, env_exp, fondu, goutte, grain, hp, i_basse, i_cor, i_glock, i_harpe, i_marimba, i_nappe, i_pizz,
    irs, lent, lire_wav, lp, lufs_int, lufs_m_max, modes_amortis, mono_st, n2f, nrm, p_grosse, p_tek,
    p_woodblock, pan_g, poser, poser_st, reso, reverb, st, tt, balayage_reso,
)

PONT = PROJET / "src" / "blocs" / "pont"
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "pont" / "son"
REL_SON = "blocs/pont/son"
CONTROLE = PROJET / "out" / "blocs" / "pont" / "son_controle"
TMP = PROJET / "out" / "blocs" / "pont" / "mix_tmp"
P.DOSSIER_SON = DOSSIER_SON            # les planches de contrôle de pyramide_sons lisent ce dossier

# instants utiles dans les fichiers (utilisés aussi par la musique pour suivre les repères des chapitres)
DING_CLOCHE = 0.12                     # ding_caisse : la cloche
VAGUE_SOMMET = 3.4                     # grande_vague_eau : la crête de la vague
CALE_CLIC = 0.06                       # bloc_cale : le clic


# =====================================================================================================
# 1. Minutage (audio/pont_cues.ts -> JSON)
# =====================================================================================================
def extraire_minutage(cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    bundle = TMP / "cues_sons.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "pont_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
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
    """Instant (s) du maximum d'amplitude dans les `fenetre` premières secondes."""
    m = np.abs(x if x.ndim == 1 else x.mean(1))[: int(fenetre * SR)]
    return round(float(np.argmax(m)) / SR, 3)


def somme(*sons):
    """Somme de sons mono ou stéréo de longueurs différentes -> stéréo."""
    sons = [mono_st(s) if s.ndim == 1 else s for s in sons]
    n = max(len(s) for s in sons)
    out = np.zeros((n, 2))
    for s in sons:
        out[: len(s)] += s
    return out


def panoramique(x, pan0, pan1):
    """Mono -> stéréo, le panoramique glisse de pan0 à pan1 sur la durée du son."""
    p = np.linspace(pan0, pan1, len(x))
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


# =====================================================================================================
# 2. LE LEITMOTIV : le « toc » de pierre, en trois hauteurs
# =====================================================================================================
def toc_mono(r, f0, d=0.55, tau=0.085, calage=True, sub_g=0.5):
    """Un bloc de granit posé : corps tonal court (fondamentale f0 et trois modes de pierre), « poc » médium (ce qu'un
    haut-parleur de téléphone restitue), contact sec, étincelle de granit, petit coup sourd dans le sol, second
    contact 26-36 ms après (le bloc bute contre son voisin : « calé »). Impact à 0,0 s."""
    t = tt(d)
    n = len(t)
    corps = nrm(modes_amortis(r, t, [(f0, 1.0, tau), (f0 * 2.32, 0.7, tau * 0.6), (f0 * 4.07, 0.45, tau * 0.35),
                                     (f0 * 6.6, 0.25, tau * 0.2)], glisse=0.03, flou=0.25))
    poc = nrm(bp(r.standard_normal(n), f0 * 1.8, f0 * 6.5) * env_exp(t, 0.0005, min(0.03, tau * 0.4)))
    contact = nrm(lp(bp(r.standard_normal(n), 500, 4500), 3800) * env_exp(t, 0.0003, 0.004))
    clac = nrm(modes_amortis(r, t, [(f0 * 7.5, 1.0, 0.012), (f0 * 11.0, 0.6, 0.008)], flou=0.6))
    sub = np.sin(2 * np.pi * np.cumsum(f0 * 0.34 + f0 * 0.4 * np.exp(-t / 0.03)) / SR) * env_exp(t, 0.002, tau * 0.9)
    x = 1.0 * corps + 0.8 * poc + 0.55 * contact + 0.35 * clac + sub_g * sub
    if calage:
        c2 = nrm(modes_amortis(r, t, [(f0 * 1.7, 1.0, 0.03), (f0 * 3.9, 0.5, 0.015)], flou=0.5))
        poser(x, 0.32 * c2 + 0.18 * contact, 0.026 + 0.01 * r.random())
    return np.tanh(1.4 * nrm(x)) / np.tanh(1.4)


def s_toc_pierre(graine, f0, d=0.6):
    """LEITMOTIV : le « toc » de pierre net et agréable. Trois hauteurs (a sol3, b do4, c mi4 : un accord de do)."""
    I = irs()
    r = np.random.default_rng(graine)
    x = toc_mono(r, f0, d)
    y = mono_st(x)
    rc = np.random.default_rng(graine + 7)
    t = tt(d)
    for c in range(2):                                   # un souffle de poussière, très discret
        pous = bp(rc.standard_normal(len(t)), 1500, 6500) * grain(rc, len(t), 0.8, 400) * env_exp(t, 0.02, 0.1)
        y[:, c] += 0.07 * pous / (np.abs(pous).max() + 1e-9)
    return fondu(reverb(y, I["air"], 0.1)[: len(t)], 0.0002, 0.15)


def s_toc_court(graine, f0):
    """« Toc » court et léger (0,26 s) pour les rafales et les poses en série."""
    I = irs()
    r = np.random.default_rng(graine)
    x = toc_mono(r, f0, 0.26, tau=0.045, calage=False, sub_g=0.2)
    return fondu(reverb(mono_st(x), I["air"], 0.07)[: len(x)], 0.0002, 0.1)


def s_toc_lourd():
    """Gros « toc » de fin de chantier (1,3 s) : le même bloc en dix fois plus gros, grave, poussière et gravats."""
    I = irs()
    r = np.random.default_rng(1040)
    d = 1.3
    t = tt(d)
    x = toc_mono(r, 130.0, d, tau=0.15, sub_g=1.0)
    x = 0.8 * x + 0.5 * toc_mono(np.random.default_rng(1041), 196.0, d, tau=0.1, sub_g=0.0)
    y = mono_st(np.tanh(1.3 * nrm(x)))
    rc = np.random.default_rng(1042)
    for c in range(2):
        pous = bp(rc.standard_normal(len(t)), 1200, 6000) * grain(rc, len(t), 0.75, 400) * env_exp(t, 0.03, 0.3)
        y[:, c] += 0.12 * pous / (np.abs(pous).max() + 1e-9)
    for _ in range(7):
        tg = 0.15 + rc.exponential(0.2)
        if tg < d - 0.2:
            poser(y, mono_st(nrm(modes_amortis(rc, tt(0.05), [(rc.uniform(1800, 4200), 1.0, 0.004)], flou=0.7)),
                             rc.uniform(-0.6, 0.6)), tg, 0.1 * np.exp(-tg / 0.5))
    return fondu(reverb(y, I["air"], 0.16)[: len(t)], 0.0003, 0.3)


TOC_F = (196.0, 262.0, 330.0)
_RAF_T: list = []


def s_toc_rafale():
    """Démontage / remontage en série (3,2 s) : des « toc » courts de plus en plus serrés (0,34 s -> 0,07 s), hauteurs
    tirées entre les trois, gauche/droite, et un dernier toc plein. Instants dans `repere_s.coups`."""
    I = irs()
    r = np.random.default_rng(1050)
    d = 3.2
    n = int(d * SR)
    L, R = np.zeros(n), np.zeros(n)
    prises = [[toc_mono(np.random.default_rng(1060 + 10 * k + j), f, 0.26, tau=0.045, calage=False, sub_g=0.2)
               for j in range(2)] for k, f in enumerate(TOC_F)]
    t0, ecart, k_prec = 0.04, 0.34, -1
    _RAF_T.clear()
    while ecart > 0.075 and t0 < 2.6:
        k = int(r.integers(0, 3))
        if k == k_prec:
            k = (k + 1) % 3
        k_prec = k
        poser_st(L, R, prises[k][int(r.integers(0, 2))], t0, 0.55 + 0.4 * r.random(), r.uniform(-0.6, 0.6))
        _RAF_T.append(round(t0, 3))
        t0 += ecart
        ecart *= 0.87
    poser_st(L, R, toc_mono(np.random.default_rng(1070), 262.0, 0.7, 0.1), t0 + 0.04, 1.0, 0.0)
    _RAF_T.append(round(t0 + 0.04, 3))
    return fondu(reverb(st(L, R), I["air"], 0.1)[:n], 0.0005, 0.3)


def rafale_instants():
    if not _RAF_T:
        s_toc_rafale()
    return list(_RAF_T)


def s_bloc_retire(graine, f0):
    """Un bloc de granit qu'on retire de l'ouvrage (0,75 s) : frottement de pierre qui monte (0,0-0,3 s) puis petit
    « tok » clair quand il se décolle et se soulève (0,3 s = `repere_s.decolle`)."""
    I = irs()
    r = np.random.default_rng(graine)
    n = int(0.75 * SR)
    x = np.zeros(n)
    ts = tt(0.3)
    p = ts / 0.3
    fc = 350 + 900 * p
    base = bp(r.standard_normal(len(ts)), 300, 2600)
    rac = (base + 0.7 * balayage_reso(base, fc, 4.0, 30)) * grain(r, len(ts), 0.5, 500)
    rac = nrm(rac) * np.clip(ts / 0.03, 0, 1) * (0.35 + 0.65 * p) * np.clip((0.3 - ts) / 0.02, 0, 1)
    poser(x, rac, 0.0, 0.8)
    poser(x, toc_mono(r, f0 * 1.5, 0.3, tau=0.04, calage=False, sub_g=0.1), 0.3, 0.9)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.09)[:n], 0.003, 0.15)


def s_bloc_cale():
    """Le bloc se cale dans le puzzle (0,5 s) : petit glissement de pierre, « tok » plein, puis « clic » sec de
    l'emboîtement et une étincelle de glockenspiel. Satisfaisant, jamais lourd. Le clic est à 0,06 s."""
    I = irs()
    r = np.random.default_rng(1100)
    n = int(0.55 * SR)
    x = np.zeros(n)
    tg = tt(0.05)
    poser(x, hp(r.standard_normal(len(tg)), 900) * np.hanning(len(tg)) * 0.25, 0.0)
    poser(x, toc_mono(r, 262.0, 0.4, tau=0.05, calage=False, sub_g=0.3), 0.04, 0.9)
    poser(x, clic_bois(r, 2900, 6200, 0.004, 0.05) * 0.8, 0.075)
    poser(x, nrm(modes_amortis(r, tt(0.12), [(2100, 1.0, 0.012), (3500, 0.5, 0.008)], flou=0.3)) * 0.35, 0.075)
    y = mono_st(x)
    poser(y, mono_st(i_glock(n2f(96), 0.45, r)[: int(0.5 * SR)]), 0.08, 0.2)
    return fondu(reverb(y, I["studio"], 0.1)[:n], 0.0003, 0.15)


# =====================================================================================================
# 3. Londres : pancarte, bus, klaxon, Tamise, pont qui s'enfonce
# =====================================================================================================
def s_pancarte_plantee():
    """La pancarte « VENDU » plantée sur le parapet (1,4 s) : coup de bois sec (0,0 s) sur un coup sourd dans la pierre,
    petit rebond (0,1 s), puis la planche vibre (« dzoïng », 0,03-0,9 s)."""
    I = irs()
    r = np.random.default_rng(1001)
    d = 1.4
    t = tt(d)
    n = len(t)
    thud = np.sin(2 * np.pi * np.cumsum(78 + 110 * np.exp(-t / 0.018)) / SR) * env_exp(t, 0.001, 0.07)
    terre = lp(r.standard_normal(n), 650) * env_exp(t, 0.002, 0.04)
    croc = bp(r.standard_normal(n), 700, 4200) * grain(r, n, 0.6, 900) * env_exp(t, 0.002, 0.05)
    bois = modes_amortis(r, t, [(540, 1.0, 0.035), (1180, 0.6, 0.02), (2100, 0.3, 0.01)], flou=0.5)
    x = 0.9 * nrm(thud) + 0.5 * nrm(terre) + 0.5 * nrm(croc) + 1.0 * nrm(bois)
    poser(x, nrm(modes_amortis(r, tt(0.25), [(620, 1.0, 0.03), (1300, 0.5, 0.015)], flou=0.4)), 0.105, 0.35)
    wob = 1 + 0.025 * np.exp(-t / 0.2) * np.sin(2 * np.pi * 13 * t)
    vib = (np.sin(2 * np.pi * np.cumsum(300 * wob) / SR) + 0.55 * np.sin(2 * np.pi * np.cumsum(713 * wob) / SR))
    vib = vib * env_exp(t, 0.004, 0.28) * (0.65 + 0.35 * np.sin(2 * np.pi * 17 * t)) * (t > 0.03)
    x = nrm(x + 0.5 * nrm(vib))
    return fondu(reverb(mono_st(x), I["air"], 0.1)[:n], 0.0003, 0.2)


def moteur(d, f0, pulse_hz, graine, rev=None, bruit=0.5):
    """Moteur diesel : porteuse grave riche en harmoniques, hachée par les explosions (impulsions larges), souffle
    médium synchrone. `rev` = courbe de régime (1 = ralenti). Le médium (300-1200 Hz) porte le son sur téléphone."""
    r = np.random.default_rng(graine)
    t = tt(d)
    n = len(t)
    rev = np.ones(n) if rev is None else rev
    puls = (0.5 + 0.5 * np.cos(2 * np.pi * np.cumsum(pulse_hz * rev) / SR)) ** 3
    porteuse = sum(np.sin(2 * np.pi * np.cumsum(f0 * rev * k) / SR + k) / k ** 0.9 for k in range(1, 9))
    y = porteuse * (0.35 + 0.65 * puls)
    y = np.tanh(2.0 * y / (np.abs(y).max() + 1e-9))
    y = y + bruit * lp(r.standard_normal(n), 700) * (0.3 + 0.7 * puls) + 0.4 * bruit * bp(r.standard_normal(n), 300, 1200) * puls
    return nrm(lp(y, 1800))


def s_bus_ronron():
    """Le bus à impériale passe sur le pont (2,8 s) : ronron de diesel londonien qui accélère un peu, de gauche à
    droite (panoramique). Court, fait pour S01 et S02."""
    I = irs()
    d = 2.8
    t = tt(d)
    rev = 1 + 0.14 * (t / d) ** 1.2
    x = moteur(d, 48.0, 13.0, 1010, rev)
    x = x * (0.35 + 0.65 * np.exp(-(((t / d) - 0.5) / 0.38) ** 2))
    fm = np.random.default_rng(1011)
    x = x + 0.08 * bp(fm.standard_normal(len(t)), 1500, 5500) * grain(fm, len(t), 0.7, 300)    # pneus sur les pavés
    return fondu(reverb(panoramique(nrm(x), -0.75, 0.75), I["air"], 0.08)[: len(t)], 0.08, 0.35)


def honk(r, d, f_a, f_b):
    """Un coup de klaxon à poire ancien : anche nasillarde, hauteur qui glisse de f_a à f_b."""
    t = tt(d)
    f = f_a + (f_b - f_a) * np.clip(t / 0.05, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = sum(np.sin(k * ph + 0.3 * k) / k ** 0.7 for k in range(1, 14) if k * max(f_a, f_b) < 9000)
    y = y + 0.8 * reso(y, 1250, 3.0) + 0.5 * reso(y, 2400, 3.0)
    y = y * (1 + 0.12 * np.sin(2 * np.pi * 58 * t))
    return nrm(y) * np.clip(t / 0.012, 0, 1) * np.clip((d - t) / 0.035, 0, 1)


def s_klaxon_ancien():
    """Klaxon à poire d'un vieux bus (1,05 s) : « pou-ouh » en deux coups, un bref (0,0 s) et un long plus grave (0,25 s)."""
    I = irs()
    r = np.random.default_rng(1020)
    x = np.zeros(int(1.05 * SR))
    poser(x, honk(r, 0.17, 440.0, 466.0), 0.0, 0.9)
    poser(x, honk(r, 0.5, 350.0, 328.0), 0.25, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.14)[: len(x)], 0.001, 0.2)


def s_clapot_tamise():
    """Clapot de la Tamise contre la pierre (boucle de 6 s) : le clapotis du lac (parachute_sons), repris tel quel."""
    return PK.s_clapotis(6.0)


def s_ambiance_londres(d=12.0):
    """Londres dans la brume (boucle de 12 s) : grondement de ville lointain, passages de voitures, clapot de l'eau, deux
    cornes de bateau très loin (3,0 et 8,2 s). Fond de S01 et S02, très bas sous la voix."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    r = np.random.default_rng(1030)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(1031 + c)
        buf += lp(rc.standard_normal(n), 230) * (0.5 + 0.5 * lent(D, 0.35, 1033 + c)) * 0.7
        buf += bp(rc.standard_normal(n), 400, 1800) * (0.15 + 0.85 * lent(D, 0.5, 1035 + c)) ** 2 * 0.22
    base = boucler(st(L, R), 0.6)
    clap = PK.s_clapotis(d)
    out = base / (np.abs(base).max() + 1e-9) * 0.9 + clap / (np.abs(clap).max() + 1e-9) * 0.45
    oL, oR = np.zeros(len(out)), np.zeros(len(out))
    for t0, pan in ((3.0, -0.5), (8.2, 0.5)):
        corne = honk(r, 1.2, 130.0, 128.0) * np.sin(np.pi * tt(1.2) / 1.2) ** 0.8
        poser_st(oL, oR, lp(corne, 600), t0, 0.35, pan)
    out = out + reverb(st(oL, oR), I["loin"], 0.7)[: len(out)]
    return out


def s_pont_enfonce(graine, lourd):
    """Le pont s'enfonce d'un cran (a : 1,9 s, lourd ; b : 1,3 s, plus léger) : craquement de pierre qui cède, coup sourd
    (0,12 s = `repere_s.creux`), grondement qui s'étire, eau qui gicle et bulles qui remontent."""
    I = irs()
    r = np.random.default_rng(graine)
    d = 1.9 if lourd else 1.3
    n = int(d * SR)
    t = tt(d)
    k = 1.0 if lourd else 1.35
    L, R = np.zeros(n), np.zeros(n)
    creak = P.grincement(r, 0.5, 14, 38, modes=((150 * k, 8, 1.0), (330 * k, 9, 0.8), (760 * k, 7, 0.4)))
    poser_st(L, R, nrm(creak), 0.0, 0.55, 0.0)
    t0 = 0.12
    drop = np.sin(2 * np.pi * np.cumsum((50 + 60 * np.exp(-(t - 0.0) / 0.04)) * k) / SR) * env_exp(t, 0.003, 0.2)
    drop = np.tanh(1.8 * drop) / np.tanh(1.8)
    corps = nrm(modes_amortis(r, t, [(120 * k, 1.0, 0.16), (230 * k, 0.8, 0.1), (470 * k, 0.5, 0.06), (900 * k, 0.3, 0.03)],
                              glisse=0.05, flou=0.5))
    poser_st(L, R, nrm(drop) * 0.9 + corps * 0.8, t0, 1.0, 0.0)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(graine + 5 + c)
        gr = lp(rc.standard_normal(n), 120, 4) * env_exp(np.maximum(t - 0.1, 0), 0.05, 0.5 if lourd else 0.3)
        buf += 0.5 * gr / (np.abs(gr).max() + 1e-9)
        gic = bp(rc.standard_normal(n), 300, 2400) * (0.3 + 0.7 * lent(d, 4, graine + 9 + c)) * env_exp(np.maximum(t - 0.15, 0), 0.04, 0.5)
        buf += 0.35 * gic / (np.abs(gic).max() + 1e-9)
    tb = 0.25
    nb = 16 if lourd else 10
    for j in range(nb):
        tj = tb + j * (d - 0.5 - tb) / nb + r.uniform(0, 0.05)
        poser_st(L, R, goutte(r, r.uniform(180, 520) * (1 + 0.6 * j / nb), 0.02, 1.1, 0.07), tj,
                 r.uniform(0.2, 0.55) * (1 - 0.6 * j / nb), r.uniform(-0.6, 0.6))
    return fondu(reverb(st(L, R), I["fosse"], 0.2)[:n], 0.001, 0.4)


# =====================================================================================================
# 4. La vente : poignée de main, caisse enregistreuse, billets, compteur
# =====================================================================================================
def s_poignee_main():
    """Poignée de main sur le parapet (0,55 s) : deux claques douces main contre main (0,0 et 0,1 s), puis trois
    secousses feutrées (froissement de manches, 0,2 / 0,3 / 0,4 s)."""
    I = irs()
    r = np.random.default_rng(1110)
    n = int(0.6 * SR)
    x = np.zeros(n)
    for t0, g in ((0.0, 1.0), (0.1, 0.55)):
        te = tt(0.12)
        peau = bp(r.standard_normal(len(te)), 600, 3200) * env_exp(te, 0.0004, 0.012)
        corps = np.sin(2 * np.pi * np.cumsum(170 + 80 * np.exp(-te / 0.01)) / SR) * env_exp(te, 0.001, 0.03)
        poser(x, 0.9 * nrm(peau) + 0.6 * nrm(corps), t0, g)
    for t0 in (0.2, 0.3, 0.4):
        te = tt(0.09)
        poser(x, bp(r.standard_normal(len(te)), 500, 3500) * grain(r, len(te), 0.4, 900) * np.sin(np.pi * te / 0.09) ** 1.5, t0, 0.28)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.08)[:n], 0.001, 0.12)


def s_ding_caisse():
    """« Ka-ching » de caisse enregistreuse (2,1 s) : cliquetis mécanique (0,0 s), tiroir qui jaillit (0,08-0,16 s) et
    cloche claire (0,12 s = `repere_s.cloche`) qui sonne et s'éteint. Pour « 2 460 000 $ »."""
    I = irs()
    r = np.random.default_rng(1120)
    x = np.zeros(int(2.1 * SR))
    for t0, g in ((0.0, 0.7), (0.035, 0.9), (0.06, 0.6)):
        poser(x, clic_bois(r, 2100, 4700, 0.006, 0.04) * g, t0)
    tg = tt(0.18)
    glisse = bp(r.standard_normal(len(tg)), 500, 3000) * np.sin(np.pi * tg / 0.18) ** 1.2
    poser(x, nrm(glisse) * 0.5, 0.07)
    poser(x, nrm(modes_amortis(r, tt(0.3), [(130, 1.0, 0.06), (310, 0.7, 0.04), (780, 0.4, 0.02)], flou=0.5)), 0.15, 0.6)
    poser(x, cloche(2637.0, 1.9, 0.55, r), DING_CLOCHE, 1.0)
    poser(x, cloche(3322.4, 1.3, 0.3, r, ((1.0, 1.0, 1.0),)), DING_CLOCHE, 0.4)
    return fondu(reverb(x, I["salle"], 0.18)[: len(x)], 0.0003, 0.4)


def s_billets_envol():
    """Les billets s'envolent de la valise (1,9 s) : verrou qui claque (0,0 s), bouffée d'air (0,0-0,4 s), puis un
    essaim de feuilles de papier qui voltigent et retombent (froissements brillants, un peu de rebond)."""
    I = irs()
    r = np.random.default_rng(1130)
    d = 1.9
    n = int(d * SR)
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    verrou = clic_bois(r, 1500, 3600, 0.01, 0.06)
    poser_st(L, R, verrou, 0.0, 0.8, 0.0)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(1131 + c)
        puff = bp(rc.standard_normal(n), 500, 3800) * env_exp(t, 0.03, 0.14)
        buf += 0.4 * puff / (np.abs(puff).max() + 1e-9)
        pap = bp(rc.standard_normal(n), 2200, 9500) * grain(rc, n, 0.7, 700) * (t > 0.06)
        pap *= np.clip((t - 0.06) / 0.12, 0, 1) * np.exp(-np.clip(t - 0.5, 0, None) / 0.55)
        buf += 0.55 * pap / (np.abs(pap).max() + 1e-9)
        for _ in range(26):
            tj = 0.08 + rc.exponential(0.45)
            if tj > d - 0.2:
                continue
            te = tt(0.04)
            poser(buf, bp(rc.standard_normal(len(te)), 1800, 8000) * env_exp(te, 0.0005, 0.01), tj,
                  0.25 * rc.uniform(0.4, 1.0) * np.exp(-tj / 0.9))
    return fondu(reverb(st(L, R), I["air"], 0.1)[:n], 0.0003, 0.35)


# =====================================================================================================
# 5. Corde, effort raté, pinceau
# =====================================================================================================
def s_boing_effort():
    """« Boing » discret de l'effort raté (0,9 s) : la corde se détend, ressort doux qui retombe de 440 à 200 Hz avec
    un petit tremblement, queue de ressort. Doux et comique ; impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(1140)
    d = 0.9
    t = tt(d)
    f = 200 + 240 * np.exp(-t / 0.13)
    wob = 1 + 0.07 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.3)
    ph = 2 * np.pi * np.cumsum(f * wob) / SR
    y = (np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)) * env_exp(t, 0.004, 0.25)
    y = y + 0.4 * reso(y, 880, 18) * 0.5
    tok = clic_bois(r, 900, 2200, 0.01, 0.05)
    y[: len(tok)] += 0.4 * nrm(tok)
    return fondu(reverb(mono_st(nrm(lp(y, 3500))), I["studio"], 0.1)[: len(t)], 0.001, 0.25)


def coup_pinceau(r, d):
    """Un coup de pinceau large sur la pierre : poils secs qui frottent (aigus), peinture qui s'étale (médium sourd)."""
    n = int(d * SR)
    t = tt(d)
    p = t / d
    poils = bp(r.standard_normal(n), 1800, 8000) * grain(r, n, 0.45, 2600)
    peinture = bp(r.standard_normal(n), 250, 1100) * (0.6 + 0.4 * grain(r, n, 0.5, 200))
    env = np.clip(t / 0.012, 0, 1) * np.clip((d - t) / (d * 0.5), 0, 1) ** 1.2 * (0.55 + 0.45 * np.sin(np.pi * p))
    return nrm(0.85 * nrm(poils) + 0.4 * nrm(peinture)) * env


def s_pinceau_x3():
    """Trois coups de pinceau pour numéroter un bloc (1,6 s) : « shhk » à 0,0 / 0,48 / 0,98 s, de 0,3 s environ, chacun
    précédé d'un petit toucher du pinceau sur la pierre. Un coup par chiffre."""
    I = irs()
    r = np.random.default_rng(1150)
    x = np.zeros(int(1.6 * SR))
    for t0, du, g in ((0.0, 0.3, 0.9), (0.48, 0.28, 1.0), (0.98, 0.36, 0.95)):
        poser(x, clic_bois(r, 700, 1900, 0.01, 0.04) * 0.25, t0)
        poser(x, coup_pinceau(r, du), t0 + 0.01, g)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.07)[: len(x)], 0.001, 0.15)


def s_pinceau_un():
    I = irs()
    r = np.random.default_rng(1152)
    x = np.zeros(int(0.5 * SR))
    poser(x, clic_bois(r, 700, 1900, 0.01, 0.04) * 0.25, 0.0)
    poser(x, coup_pinceau(r, 0.32), 0.01, 1.0)
    return fondu(reverb(mono_st(nrm(x)), I["air"], 0.07)[: len(x)], 0.001, 0.1)


# =====================================================================================================
# 6. Le voyage : cargo, vagues, camions
# =====================================================================================================
def s_corne_cargo():
    """Corne de cargo (3,4 s) : deux tuyaux en quinte (la1 et mi2) qui montent en 0,2 s, tiennent, puis s'éteignent avec
    un écho de port. Plein à 0,25 s (`repere_s.plein`)."""
    I = irs()
    r = np.random.default_rng(1160)
    d = 2.6
    t = tt(d)
    y = np.zeros(len(t))
    for f0, g in ((110.0, 1.0), (165.0, 0.8), (220.0, 0.35)):
        f = f0 * (0.965 + 0.035 * np.clip(t / 0.18, 0, 1)) * (1 + 0.0015 * np.sin(2 * np.pi * 5.5 * t))
        ph = 2 * np.pi * np.cumsum(f) / SR
        y += g * sum(np.sin(k * ph + r.random()) / k ** 0.85 for k in range(1, 18) if k * f0 < 4500)
    y = y + 0.5 * reso(y, 420, 2.5) + 0.3 * reso(y, 900, 2.5)
    y = y + 0.04 * lp(r.standard_normal(len(t)), 1400)
    env = np.clip(t / 0.2, 0, 1) ** 1.3 * np.clip((d - t) / 0.7, 0, 1) ** 1.2
    y = nrm(lp(y * env, 2600))
    return fondu(reverb(mono_st(y), I["loin"], 0.4)[: int(3.4 * SR)], 0.01, 0.8)


def s_vagues_mer(d=10.0):
    """Vagues de l'océan sous le cargo (boucle de 10 s) : houle qui monte et déferle en deux rythmes (5 s et 3,3 s),
    écume qui crépite à la crête."""
    D = d + 0.6
    n = int(round(D * SR))
    t = tt(D)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(1170 + c)
        houle = (0.5 + 0.5 * np.sin(2 * np.pi * t / 5.0 + 0.7 * c)) ** 2 * 0.7 + (0.5 + 0.5 * np.sin(2 * np.pi * t / 3.333 + 1.9 + c)) ** 2 * 0.4
        houle = houle * (0.8 + 0.2 * lent(D, 0.6, 1175 + c))
        bas = lp(rc.standard_normal(n), 300) * houle
        mi = bp(rc.standard_normal(n), 300, 2500) * houle ** 1.5
        ecume = hp(rc.standard_normal(n), 3500) * grain(rc, n, 0.6, 600) * np.clip(houle - 0.5, 0, None) ** 1.5
        buf += 0.8 * bas / (np.abs(bas).max() + 1e-9) + 0.55 * mi / (np.abs(mi).max() + 1e-9) + 0.25 * ecume / (np.abs(ecume).max() + 1e-9)
    return boucler(st(L, R), 0.6)


def passage_camion(d, graine, f0, sens=1):
    """Un camion qui passe (stéréo, d secondes) : diesel qui peine, léger Doppler, pneus sur les cailloux, deux
    secousses du plateau (gros bloc qui cogne)."""
    t = tt(d)
    n = len(t)
    x_ = (t / d) * 2 - 1
    rev = 1 + 0.07 * np.tanh(-3 * x_ * sens)
    moteur_ = moteur(d, f0, 11.0, graine, rev)
    amp = 0.18 + 0.82 * np.exp(-(x_ / 0.55) ** 2)
    rc = np.random.default_rng(graine + 3)
    gravier = bp(rc.standard_normal(n), 900, 5000) * grain(rc, n, 0.6, 500) * np.exp(-(x_ / 0.7) ** 2) * 0.35
    y = moteur_ + gravier
    for tj in (0.32 * d, 0.51 * d):
        tc = tt(0.2)
        poser(y, nrm(modes_amortis(rc, tc, [(110, 1.0, 0.07), (240, 0.7, 0.04), (700, 0.3, 0.02)], flou=0.5)) * 0.5, tj, 1.0)
    return panoramique(nrm(y * amp), -0.85 * sens, 0.85 * sens)


def s_camion_passe():
    """Un camion à plateau passe dans le désert (4,5 s), de gauche à droite : moteur qui peine, pneus sur les cailloux,
    deux secousses du bloc sur le plateau."""
    I = irs()
    return fondu(reverb(passage_camion(4.5, 1180, 38.0), I["air"], 0.08)[: int(4.5 * SR)], 0.15, 0.5)


def s_camions_convoi():
    """La file de camions (7,0 s) : trois camions qui passent à la queue leu leu (0,0 / 1,4 / 2,9 s), moteurs un peu
    différents. S06 vignette 3."""
    I = irs()
    n = int(7.0 * SR)
    out = np.zeros((n, 2))
    for t0, d, f0, gr in ((0.0, 4.0, 38.0, 1190), (1.4, 3.8, 43.0, 1200), (2.9, 3.6, 35.0, 1210)):
        v = passage_camion(d, gr, f0)
        v = fondu(v, 0.12, 0.4)
        poser(out[:, 0], v[:, 0], t0)
        poser(out[:, 1], v[:, 1], t0)
    return fondu(reverb(out, I["air"], 0.08)[:n], 0.05, 0.4)


# =====================================================================================================
# 7. Le désert : vent, grillon
# =====================================================================================================
def s_vent_desert(d=10.0):
    """Vent chaud du désert d'Arizona (boucle de 10 s) : souffle large en rafales molles, un sifflement sourd, grésillement de
    sable. Plus doux que celui de la pyramide."""
    return boucler(P.vent(d + 0.6, 1220, souffle_fc=520, sifflets=((420, 560, 0.25),), sable=0.2, rafales=0.3), 0.6)


def s_grillon_desert(d=8.0):
    """Grillons de plein jour dans le désert (boucle de 8 s) : trilles secs, six insectes désynchronisés, très sec."""
    I = irs()
    D = d + 0.6
    n = int(round(D * SR))
    L, R = W.grillons(D, 1230, 6, 4200, 4900, 0.45, 3, 0.035, 0.07)
    L2, R2 = W.grillons(D, 1231, 3, 3300, 3700, 0.9, 5, 0.03, 0.045)
    y = st(L + L2, R + R2)
    return boucler(reverb(y, I["air"], 0.05)[:n], 0.6)


# =====================================================================================================
# 8. Le chantier d'eau : pelleteuse, vanne, grande vague, bateau
# =====================================================================================================
def s_pelleteuse_creuse():
    """La pelleteuse creuse (4,4 s) : diesel qui monte en régime à chaque effort, plainte hydraulique du bras, godet qui
    racle le sable (0,9-1,9 s, 2,2-2,5 s), puis il se vide (2,95 s = `repere_s.vide`) avec un choc de ferraille."""
    I = irs()
    r = np.random.default_rng(1240)
    d = 4.4
    n = int(d * SR)
    t = tt(d)

    def bosse(a, b):
        return np.clip(np.sin(np.pi * np.clip((t - a) / (b - a), 0, 1)), 0, 1) ** 0.7 * ((t >= a) & (t <= b))
    effort = np.clip(bosse(0.3, 1.9) + bosse(2.1, 2.7) + 0.6 * bosse(3.2, 4.0), 0, 1)
    mot_ = moteur(d, 32.0, 9.5, 1241, 1 + 0.35 * effort, bruit=0.6)
    bras = np.clip(bosse(0.1, 0.9) + bosse(1.9, 2.9) + bosse(3.1, 3.9), 0, 1)
    whine = np.sin(2 * np.pi * np.cumsum(620 + 160 * bras + 25 * np.sin(2 * np.pi * 4 * t)) / SR) * bras
    whine = whine + 0.5 * np.sin(2 * np.pi * np.cumsum(1240 + 320 * bras) / SR) * bras
    racle_env = np.clip(bosse(0.8, 1.9) + 0.8 * bosse(2.1, 2.55), 0, 1)
    racle = bp(r.standard_normal(n), 250, 3200) * grain(r, n, 0.5, 450) * racle_env
    x = 1.0 * mot_ + 0.1 * whine + 0.7 * racle / (np.abs(racle).max() + 1e-9)
    tv = 2.95
    td = tt(1.1)
    cascade = bp(r.standard_normal(len(td)), 800, 6000) * grain(r, len(td), 0.65, 350) * env_exp(td, 0.01, 0.35)
    poser(x, nrm(cascade), tv, 0.7)
    poser(x, nrm(modes_amortis(r, tt(0.4), [(210, 1.0, 0.1), (470, 0.8, 0.06), (1100, 0.5, 0.04), (2300, 0.3, 0.02)], flou=0.6)), tv - 0.05, 0.7)
    return fondu(reverb(panoramique(nrm(x), -0.2, 0.2), I["air"], 0.1)[:n], 0.05, 0.4)


def s_sable_tombe():
    """Un godet de sable qui se vide (1,0 s) : cascade de grains puis un coup sourd. Pour les blocs de sable qui sautent."""
    I = irs()
    r = np.random.default_rng(1250)
    n = int(1.0 * SR)
    t = tt(1.0)
    L, R = np.zeros(n), np.zeros(n)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(1251 + c)
        casc = bp(rc.standard_normal(n), 800, 6500) * grain(rc, n, 0.65, 350) * env_exp(t, 0.01, 0.3)
        buf += casc / (np.abs(casc).max() + 1e-9)
    mat = lp(r.standard_normal(n), 380) * env_exp(t, 0.004, 0.06)
    poser_st(L, R, nrm(mat), 0.0, 0.6, 0.0)
    return fondu(reverb(st(L, R), I["air"], 0.08)[:n], 0.002, 0.2)


def s_vanne_ouvre():
    """La vanne s'ouvre (2,7 s) : volant de métal qui grince (0,0-0,95 s), gros « clong » de la butée (1,1 s =
    `repere_s.clong`), puis l'eau qui se met à couler (gargouillis qui enfle dès 1,15 s)."""
    I = irs()
    r = np.random.default_rng(1260)
    d = 2.7
    n = int(d * SR)
    t = tt(d)
    L, R = np.zeros(n), np.zeros(n)
    gr = P.grincement(r, 0.95, 10, 32, modes=((260, 8, 1.0), (540, 9, 0.8), (1100, 7, 0.45), (1900, 6, 0.2)))
    poser_st(L, R, nrm(gr), 0.0, 0.6, 0.0)
    for j, tj in enumerate((0.2, 0.55, 0.9)):
        poser_st(L, R, clic_bois(r, 1300, 3100, 0.01, 0.05), tj, 0.18, 0.0)
    tc = tt(0.8)
    clong = modes_amortis(r, tc, [(95, 1.0, 0.16), (180, 0.8, 0.1), (440, 0.7, 0.07), (1250, 0.4, 0.035), (2400, 0.25, 0.018)], flou=0.5)
    clong = np.tanh(1.6 * nrm(clong)) / np.tanh(1.6)
    poser_st(L, R, clong, 1.1, 1.0, 0.0)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(1262 + c)
        eau = bp(rc.standard_normal(n), 220, 2400) * (0.3 + 0.7 * lent(d, 5, 1265 + c)) * np.clip((t - 1.15) / 1.2, 0, 1) ** 1.2
        buf += 0.55 * eau / (np.abs(eau).max() + 1e-9)
    tb = 1.25
    while tb < d - 0.2:
        poser_st(L, R, goutte(r, r.uniform(250, 800), 0.015, 1.0, 0.05), tb, r.uniform(0.1, 0.35), r.uniform(-0.6, 0.6))
        tb += r.exponential(0.12) + 0.03
    return fondu(reverb(st(L, R), I["fosse"], 0.16)[:n], 0.002, 0.35)


def s_grande_vague_eau():
    """La grande vague d'eau arrive dans le canal (5,4 s) : grondement qui monte de plus en plus fort et de plus en plus
    clair (0,0-3,4 s), éclaboussure de la crête (3,4 s = `repere_s.sommet`), puis l'eau file en bouillonnant, gloups,
    et s'apaise."""
    I = irs()
    r = np.random.default_rng(1270)
    d = 5.4
    n = int(d * SR)
    t = tt(d)
    ts = VAGUE_SOMMET

    def g(tm, f, dec):
        mont = (np.clip(tm / ts, 0, 1) ** 2.2) * (tm < ts)
        apres = (0.55 * np.exp(-np.clip(tm - ts, 0, None) / 1.2) + 0.12) * (tm >= ts)
        a = mont + apres
        fc = np.where(tm < ts, 200 + 1700 * np.clip(tm / ts, 0, 1) ** 1.5, 1500 - 700 * np.clip((tm - ts) / 2.0, 0, 1))
        return a * np.exp(-0.5 * (np.log2(f / fc) / 1.35) ** 2) * (f > 40)
    L = bruit_forme(d, lambda tm, f: g(tm, f, 0), 1271)
    R = bruit_forme(d, lambda tm, f: g(tm, f, 1), 1272)
    L, R = L / (np.abs(L).max() + 1e-9), R / (np.abs(R).max() + 1e-9)
    mont = (np.clip(t / ts, 0, 1) ** 1.8) * (t < ts) + 0.5 * np.exp(-np.clip(t - ts, 0, None) / 1.4) * (t >= ts)
    rum = lp(r.standard_normal(n), 110, 3) * mont
    rum = rum / (np.abs(rum).max() + 1e-9) * 0.5
    L, R = L + rum, R + rum
    te = tt(1.8)
    impact = bp(r.standard_normal(len(te)), 300, 6500) * env_exp(te, 0.002, 0.03)
    ploc = np.sin(2 * np.pi * np.cumsum(90 + 150 * (1 - np.exp(-te / 0.06))) / SR) * env_exp(np.maximum(te - 0.015, 0), 0.004, 0.09)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(1273 + c)
        gerbe = bp(rc.standard_normal(len(te)), 900, 9500) * grain(rc, len(te), 0.5, 300) * env_exp(np.maximum(te - 0.02, 0), 0.03, 0.22)
        poser(buf, 0.9 * impact / (np.abs(impact).max() + 1e-9) + 0.7 * ploc + 0.9 * gerbe / (np.abs(gerbe).max() + 1e-9), ts, 0.9)
    for _ in range(34):
        tg = ts + 0.1 + r.exponential(0.45)
        if tg < d - 0.3:
            poser_st(L, R, goutte(r, r.uniform(500, 2400), 0.008, 1.2, 0.035), tg, r.uniform(0.08, 0.3) * np.exp(-(tg - ts) / 1.0), r.uniform(-0.7, 0.7))
    for tg in (ts + 0.5, ts + 1.0, ts + 1.7):
        poser_st(L, R, goutte(r, r.uniform(150, 230), 0.04, 0.7, 0.14), tg, 0.6, r.uniform(-0.3, 0.3))
    return fondu(reverb(st(L, R), I["salle"], 0.14)[:n], 0.02, 0.8)


def s_bateau_moteur():
    """Le petit bateau à moteur passe sous le pont (4,0 s), de gauche à droite : « pop-pop-pop » de petit moteur, clapot de
    l'étrave, et un « pouët » bref (2,5 s = `repere_s.pouet`)."""
    I = irs()
    r = np.random.default_rng(1280)
    d = 4.0
    n = int(d * SR)
    t = tt(d)
    x_ = (t / d) * 2 - 1
    rate = 9.0 * (1 + 0.05 * np.tanh(-3 * x_))
    ph = np.cumsum(rate) / SR
    puls = (0.5 + 0.5 * np.cos(2 * np.pi * ph)) ** 5
    corps = np.sin(2 * np.pi * np.cumsum(95 * (0.7 + 0.5 * puls)) / SR) * (0.2 + puls)
    corps = np.tanh(2 * corps)
    souffle = bp(r.standard_normal(n), 300, 1800) * (0.2 + puls)
    clap = bp(r.standard_normal(n), 400, 3000) * (0.35 + 0.65 * lent(d, 3, 1281))
    x = 0.8 * nrm(corps) + 0.55 * souffle / (np.abs(souffle).max() + 1e-9) + 0.25 * clap / (np.abs(clap).max() + 1e-9)
    x = nrm(lp(x, 2600)) * (0.25 + 0.75 * np.exp(-(x_ / 0.6) ** 2))
    y = panoramique(x, -0.8, 0.8)
    poser(y[:, 0], honk(r, 0.16, 760.0, 780.0), 2.5, 0.2)
    poser(y[:, 1], honk(r, 0.16, 760.0, 780.0), 2.5, 0.28)
    return fondu(reverb(y, I["air"], 0.1)[:n], 0.1, 0.4)


def s_eau_monte():
    """L'eau monte sous le pont (3,2 s) : le même son que dans la vidéo 3 (souffle qui enfle, bulles qui s'accélèrent)."""
    return PK.s_eau_monte(3.2)


# =====================================================================================================
# 9. Habillage : photo, tampon, « ? », Mondo, ding
# =====================================================================================================
def s_declic_appareil(graine, avec_moteur):
    """Déclic d'appareil photo de touriste : le miroir claque (0,0 s), l'obturateur se referme (0,05 s), et pour la prise
    a le petit moteur qui avance la pellicule (0,14-0,34 s). a : 0,55 s, b : 0,3 s."""
    I = irs()
    r = np.random.default_rng(graine)
    d = 0.55 if avec_moteur else 0.3
    x = np.zeros(int(d * SR))
    te = tt(0.06)
    poser(x, np.sin(2 * np.pi * np.cumsum(190 + 90 * np.exp(-te / 0.01)) / SR) * env_exp(te, 0.0008, 0.015) * 0.5, 0.0)
    poser(x, clic_bois(r, 1700, 3900, 0.008, 0.05) * 0.8, 0.0)
    poser(x, clic_bois(r, 2900, 6100, 0.005, 0.04) * 0.9, 0.05)
    if avec_moteur:
        tm = tt(0.2)
        mot_ = np.sin(2 * np.pi * np.cumsum(520 + 120 * (tm / 0.2)) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 70 * tm))
        poser(x, mot_ * np.sin(np.pi * tm / 0.2) ** 0.7 * 0.12, 0.14)
        poser(x, clic_bois(r, 2400, 5200, 0.005, 0.03) * 0.5, 0.35)
    return fondu(reverb(mono_st(nrm(x)), I["studio"], 0.1)[: len(x)], 0.0003, 0.1)


def s_question_pop():
    """Le « ? » qui surgit (1,1 s) : un pop rond (0,0 s), un « boing » interrogatif qui monte (0,1-0,5 s) et le point
    final, un petit pop un ton plus haut resté en l'air (0,64 s). Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(1290)
    n = int(1.1 * SR)
    x = np.zeros(n)
    poser(x, W.pop_core(r, 523.3, 0.3), 0.0, 0.7)
    tb = tt(0.42)
    f = 330 * (1 + 1.3 * (tb / 0.42) ** 1.8) * (1 + 0.03 * np.sin(2 * np.pi * 12 * tb))
    ph = 2 * np.pi * np.cumsum(f) / SR
    boing = (np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.sin(np.pi * tb / 0.42) ** 0.6
    poser(x, boing, 0.1, 0.5)
    poser(x, W.pop_core(r, 784.0, 0.3), 0.64, 0.6)
    return fondu(reverb(mono_st(nrm(lp(x, 6500))), I["studio"], 0.12)[:n], 0.0004, 0.25)


def s_mondo_apparait():
    """Mondo surgit (0,8 s) : petit souffle qui s'élance (0,0-0,25 s) et pop joyeux (0,26 s = `repere_s.pop`)."""
    I = irs()
    r = np.random.default_rng(1300)
    w = P.s_whoosh_bond(1301, 500, 2800, 0.25)
    w = w if w.ndim == 2 else mono_st(w)
    pop = mono_st(nrm(W.pop_core(r, 659.3, 0.5)))
    out = np.zeros((int(0.8 * SR), 2))
    poser(out[:, 0], w[:, 0], 0.0, 0.6)
    poser(out[:, 1], w[:, 1], 0.0, 0.6)
    poser(out[:, 0], pop[:, 0], 0.26, 0.9)
    poser(out[:, 1], pop[:, 1], 0.26, 0.9)
    return fondu(reverb(out, I["studio"], 0.1)[: len(out)], 0.0005, 0.2)


# =====================================================================================================
# 10. Catalogue des bruitages
# =====================================================================================================
def catalogue(M: Minutage) -> dict:
    """nom -> (fonction, description, plans, catégorie, champs en plus)."""
    B_ = {"boucle": True}
    return {
        # --- le leitmotiv : le toc de pierre ---
        "toc_a": (lambda: s_toc_pierre(1001 + 100, TOC_F[0]), "LEITMOTIV « TOC » de pierre, prise a (grave, sol3) : un bloc de granit se pose net, corps tonal court, « poc » médium, second contact « calé ». Impact à 0,0 s. Alterner a / b / c (accord de do).", "S05 blocs qui partent, S07 blocs qui se posent, S11 chute ; partout où un bloc se pose ou se retire", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_b": (lambda: s_toc_pierre(1102, TOC_F[1]), "LEITMOTIV « TOC », prise b (médium, do4).", "S05, S07, S11 (alterner)", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_c": (lambda: s_toc_pierre(1103, TOC_F[2]), "LEITMOTIV « TOC », prise c (clair, mi4).", "S05, S07, S11 (alterner)", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_court_a": (lambda: s_toc_court(1111, TOC_F[0]), "« Toc » court et léger, prise a (0,26 s), pour poser des blocs en série.", "S05 démontage, S07 remontage (enchaîner a / b / c)", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_court_b": (lambda: s_toc_court(1112, TOC_F[1]), "« Toc » court, prise b.", "S05, S07", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_court_c": (lambda: s_toc_court(1113, TOC_F[2]), "« Toc » court, prise c.", "S05, S07", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_lourd": (s_toc_lourd, "Gros « toc » de fin de chantier : le même bloc en dix fois plus gros (grave, poussière, gravats), 1,3 s. Impact à 0,0 s.", "S07 dernier bloc du pont ; S08 le pont posé sur le sable", "leitmotiv", {"repere_s": {"impact": 0.0}}),
        "toc_rafale": (s_toc_rafale, "Rafale de « toc » courts de plus en plus serrés (0,34 s -> 0,07 s, hauteurs variées, gauche/droite) puis un toc plein : le pont se démonte / se remonte vite (3,2 s). Instants dans `repere_s.coups`.", "S05 le pont se démonte ; S07 les arches se remontent (caler le début sur le début du mouvement)", "leitmotiv", {"repere_s": {"coups": rafale_instants(), "dernier": rafale_instants()[-1]}}),
        "bloc_retire_a": (lambda: s_bloc_retire(1121, TOC_F[1]), "Un bloc qu'on retire : frottement de pierre qui monte puis « tok » clair du décollement à 0,3 s (0,75 s).", "S05 chaque bloc qui part (caler 0,3 s sur le décollement)", "bruitage", {"repere_s": {"decolle": 0.3}}),
        "bloc_retire_b": (lambda: s_bloc_retire(1122, TOC_F[2]), "Un bloc qu'on retire, prise b (un peu plus clair).", "S05 (alterner a / b)", "bruitage", {"repere_s": {"decolle": 0.3}}),
        "bloc_cale": (s_bloc_cale, "Le bloc se cale dans le puzzle : glissement, « tok » plein, « clic » sec d'emboîtement (0,06 s) et étincelle de glock (0,55 s).", "S07 le bloc « 7 » se cale ; S11 si un numéro s'allume", "habillage", {"repere_s": {"clic": CALE_CLIC}}),
        # --- Londres ---
        "pancarte_plantee": (s_pancarte_plantee, "La pancarte « VENDU » plantée : coup de bois sec et coup sourd à 0,0 s, rebond à 0,1 s, la planche vibre jusqu'à ~0,9 s (1,4 s).", "S01 l'Américain plante la pancarte (impact à 0,0 s)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "bus_ronron": (s_bus_ronron, "Le bus à impériale passe sur le pont : ronron de diesel qui accélère un peu, de gauche à droite (2,8 s).", "S01 le bus passe ; S02 le bus fait la grimace", "bruitage", {}),
        "klaxon_ancien": (s_klaxon_ancien, "Klaxon à poire de vieux bus : « pou-ouh », un coup bref (0,0 s) et un long plus grave (0,25 s) (1,05 s).", "S02 le bus qui grimace en passant ; S01 si le bus klaxonne", "bruitage", {"repere_s": {"coup1": 0.0, "coup2": 0.25}}),
        "clapot_tamise": (s_clapot_tamise, "Clapot de la Tamise contre la pierre : vaguelettes, bulles, filet d'eau. Boucle de 6 s.", "S01-S03 (fond), S10 si l'eau du lac", "ambiance", B_),
        "ambiance_londres": (s_ambiance_londres, "Londres dans la brume : grondement de ville lointain, voitures, clapot, deux cornes de bateau très loin (3,0 et 8,2 s). Boucle de 12 s.", "S01-S03 (fond, très bas)", "ambiance", B_),
        "pont_enfonce_a": (lambda: s_pont_enfonce(1310, True), "Le pont s'enfonce d'un cran (lourd, 1,9 s) : craquement de pierre, coup sourd à 0,12 s (pic du grondement à 0,3 s), eau qui gicle, bulles qui remontent.", "S02 chaque cran de la descente (1er et 3e)", "bruitage", {"repere_s": {"creux": 0.12, "pic": 0.3}}),
        "pont_enfonce_b": (lambda: s_pont_enfonce(1320, False), "Le pont s'enfonce d'un cran, version plus légère (1,3 s).", "S02 2e cran", "bruitage", {"repere_s": {"creux": 0.12}}),
        # --- la vente ---
        "poignee_main": (s_poignee_main, "Poignée de main sur le parapet : deux claques douces (0,0 et 0,1 s) puis trois secousses feutrées (0,6 s).", "S03 la poignée de main", "bruitage", {"repere_s": {"claque": 0.0, "secousses": [0.2, 0.3, 0.4]}}),
        "ding_caisse": (s_ding_caisse, "« Ka-ching » de caisse enregistreuse : cliquetis (0,0 s), tiroir qui jaillit, cloche claire à 0,12 s qui sonne 2 s (2,1 s).", "S03 compteur « 2 460 000 $ » (caler la cloche, 0,12 s, sur l'arrivée du dernier chiffre)", "habillage", {"repere_s": {"cloche": DING_CLOCHE}}),
        "billets_envol": (s_billets_envol, "Les billets s'envolent de la valise : verrou (0,0 s), bouffée d'air, essaim de feuilles qui voltigent et retombent (1,9 s).", "S03 la valise s'ouvre (caler le début sur l'ouverture)", "bruitage", {"repere_s": {"ouverture": 0.0}}),
        "tic_compteur_a": (lambda: P.s_tic_compteur(541, 2300, 4800), "Tic de compteur à palettes. Clic à 0,007 s. Alterner avec b.", "S03 compteur de dollars, S05 compteur de blocs", "habillage", {"repere_s": {"tic": 0.007}}),
        "tic_compteur_b": (lambda: P.s_tic_compteur(542, 2050, 4400), "Tic de compteur, un peu plus grave. Alterner avec a.", "S03, S05", "habillage", {"repere_s": {"tic": 0.007}}),
        "tics_roulement": (lambda: P.s_tics_roulement(2.0), "Le compteur déroule : tics de plus en plus serrés (14 -> 30/s) qui finissent NET au bout du fichier (2,0 s) : caler la FIN sur le ding.", "S03 compteur de dollars (finir sur ding_caisse) ; S05 « 10 000 BLOCS » (finir sur ding_compteur)", "habillage", {"repere_s": {"fin": 2.0}}),
        "tics_roulement_court": (lambda: P.s_tics_roulement(1.0), "La même version courte (1,0 s), fin NETTE.", "S05 (si le compteur monte en une seconde)", "habillage", {"repere_s": {"fin": 1.0}}),
        "ding_compteur": (W.s_ding_compteur, "« Ding » clair de compteur : sol6 + sa quinte, 2,4 s. Frappe à 0,0 s (dans la tonalité de do de la musique).", "S05 « 10 000 BLOCS »", "habillage", {"repere_s": {"ding": 0.0}}),
        # --- corde, effort, pinceau ---
        "corde_grince": (lambda: P.s_corde_grince(False), "Corde épaisse qui grince sous la tension : trois grincements (0,0 / 0,5 / 0,95 s) de plus en plus tendus (1,6 s).", "S04 l'Américain tire le pont à la corde", "bruitage", {"repere_s": {"grincements": [0.0, 0.5, 0.95]}}),
        "corde_grince_court": (lambda: P.s_corde_grince(True), "Un seul grincement de corde (0,6 s).", "S04 un à-coup", "bruitage", {"repere_s": {"grincement": 0.0}}),
        "boing_effort": (s_boing_effort, "« Boing » discret de l'effort raté : la corde se détend, ressort doux qui retombe (0,9 s). Impact à 0,0 s.", "S04 l'Américain essoufflé, rien ne bouge (très bas)", "bruitage", {"repere_s": {"impact": 0.0}}),
        "pinceau_x3": (s_pinceau_x3, "Trois coups de pinceau pour numéroter un bloc : « shhk » à 0,0 / 0,48 / 0,98 s (1,6 s).", "S05 le très gros plan : l'ouvrier peint le numéro", "bruitage", {"repere_s": {"coups": [0.0, 0.48, 0.98]}}),
        "pinceau_un": (s_pinceau_un, "Un seul coup de pinceau (0,5 s).", "S05 les numéros qu'on peint sur les piles", "bruitage", {"repere_s": {"coup": 0.01}}),
        # --- le voyage ---
        "corne_cargo": (s_corne_cargo, "Corne de cargo : deux tuyaux en quinte qui montent en 0,2 s, tiennent, s'éteignent avec écho de port (3,4 s). Plein à 0,25 s.", "S06 vignette 1 (le cargo)", "bruitage", {"repere_s": {"plein": 0.25}}),
        "vagues_mer": (s_vagues_mer, "Vagues de l'océan : houle en deux rythmes (5 s et 3,3 s), écume. Boucle de 10 s.", "S06 vignette 1 et vignette 2 (globe, très bas)", "ambiance", B_),
        "camion_passe": (s_camion_passe, "Un camion à plateau passe de gauche à droite : diesel qui peine, pneus sur les cailloux, deux secousses du bloc (4,5 s).", "S06 vignette 3 ; S07 arrivée d'un camion", "bruitage", {}),
        "camions_convoi": (s_camions_convoi, "La file de camions : trois camions qui passent à la queue leu leu (0,0 / 1,4 / 2,9 s) (7,0 s).", "S06 vignette 3 (file de camions dans le désert)", "bruitage", {"repere_s": {"camions": [0.0, 1.4, 2.9]}}),
        # --- le désert ---
        "vent_desert": (s_vent_desert, "Vent chaud du désert : rafales molles, un sifflement sourd, sable qui grésille. Boucle de 10 s.", "S06 vignette 3, S07 à S09 (fond)", "ambiance", B_),
        "grillon_desert": (s_grillon_desert, "Grillons de plein jour : trilles secs, six insectes désynchronisés. Boucle de 8 s.", "S07, S08 (fond ; S08 : plus présents pour le gag)", "ambiance", B_),
        # --- le chantier d'eau ---
        "pelleteuse_creuse": (s_pelleteuse_creuse, "La pelleteuse creuse : diesel qui monte à chaque effort, plainte hydraulique, godet qui racle (0,8-1,9 s et 2,1-2,55 s), il se vide à 2,95 s (4,4 s).", "S09 les pelleteuses sous les arches (caler 2,95 s sur le godet qui se vide)", "bruitage", {"repere_s": {"racle": [0.8, 2.1], "vide": 2.95}}),
        "sable_tombe": (s_sable_tombe, "Un godet de sable qui se vide : cascade de grains + coup sourd (1,0 s).", "S09 blocs de sable qui sautent", "bruitage", {"repere_s": {"impact": 0.0}}),
        "vanne_ouvre": (s_vanne_ouvre, "La vanne s'ouvre : volant de métal qui grince (0-0,95 s), « clong » à 1,1 s, l'eau se met à couler (2,7 s).", "S09 sur « l'eau » : la vanne au loin (caler 1,1 s sur la butée)", "bruitage", {"repere_s": {"clong": 1.1}}),
        "grande_vague_eau": (s_grande_vague_eau, "La grande vague d'eau arrive : grondement qui monte (0-3,4 s), éclaboussure de la crête à 3,4 s, l'eau file en bouillonnant et s'apaise (5,4 s).", "S09 la vague bleue file sous le pont (caler 3,4 s sur la crête sous le pont)", "bruitage", {"repere_s": {"sommet": VAGUE_SOMMET}}),
        "bateau_moteur": (s_bateau_moteur, "Le petit bateau passe sous le pont : « pop-pop-pop » de petit moteur, clapot, « pouët » à 2,5 s (4,0 s).", "S09 le bateau passe aussitôt dessous", "bruitage", {"repere_s": {"pouet": 2.5}}),
        "eau_monte": (s_eau_monte, "L'eau monte autour du pont : souffle qui enfle, bulles qui s'accélèrent (3,2 s). Repris de la vidéo 3.", "S09 le canal se remplit ; S10 si l'eau frémit encore", "bruitage", {}),
        # --- habillage ---
        "declic_appareil_a": (lambda: s_declic_appareil(1330, True), "Déclic d'appareil photo : miroir (0,0 s), obturateur (0,05 s), petit moteur de la pellicule (0,55 s).", "S10 les touristes photographient le pont (alterner a / b, décalés)", "habillage", {"repere_s": {"declic": 0.0}}),
        "declic_appareil_b": (lambda: s_declic_appareil(1331, False), "Déclic d'appareil photo, sans moteur (0,3 s).", "S10 (rafale de photos : poser b plusieurs fois)", "habillage", {"repere_s": {"declic": 0.0}}),
        "tampon_claque": (P.s_tampon_claque, "Le tampon d'année claque : coup de tampon de bois sur la pierre, rebond du manche (0,55 s). Impact à 0,0 s.", "S01 tampon « 1968 » ; S10 tampon « 1971 »", "habillage", {"repere_s": {"impact": 0.0}}),
        "question_pop": (s_question_pop, "Le « ? » : pop rond (0,0 s), « boing » interrogatif qui monte, petit pop final resté en l'air (0,64 s) (1,1 s).", "S04 le grand « ? »", "habillage", {"repere_s": {"impact": 0.0, "point": 0.64}}),
        "mondo_apparait": (s_mondo_apparait, "Mondo surgit : petit souffle qui s'élance et pop joyeux à 0,26 s (0,8 s).", "S01, S04, S08, S11 : l'entrée de Mondo", "habillage", {"repere_s": {"pop": 0.26}}),
        "whoosh_coupe_a": (lambda: PK.s_whoosh_coupe(681, 300, 1500, 0.34), "Whoosh de coupe : bond élastique qui s'arrête sur un petit « tup » (0,34 s + queue).", "Coupes S02->S03, S04->S05...", "habillage", {"repere_s": {"arrivee": 0.34}}),
        "whoosh_coupe_b": (lambda: PK.s_whoosh_coupe(684, 400, 2200, 0.42), "Whoosh de coupe, un rien plus long et plus aigu (0,42 s + queue).", "Coupes S06->S07, S09->S10, S10->S11", "habillage", {"repere_s": {"arrivee": 0.42}}),
        "whoosh_recul": (P.s_whoosh_recul, "Grand souffle de recul : monte et s'élargit 1,3 s, retombe 0,5 s.", "S04 grand recul sur le pont entier ; S11 recul final", "habillage", {"repere_s": {"sommet": 1.3}}),
    }


GROUPES = [("toc_a", "toc_b", "toc_c"), ("toc_court_a", "toc_court_b", "toc_court_c"), ("bloc_retire_a", "bloc_retire_b"),
           ("tic_compteur_a", "tic_compteur_b"), ("whoosh_coupe_a", "whoosh_coupe_b")]


# =====================================================================================================
# 11. La musique : « coup de bluff » (basse qui marche, pizzicati, marimba), Londres, western-désert, résolution chaude
# =====================================================================================================
# nom : (basse MIDI, accord moyen MIDI)
CH = dict(W.CH)
CH.update({
    "Dm": (38, [62, 65, 69]), "F": (41, [60, 65, 69]), "G7": (43, [59, 62, 65]), "Fmaj7": (41, [60, 64, 69]),
    "Dm7": (38, [60, 65, 69]), "A7": (45, [61, 64, 67]), "E": (40, [56, 59, 64]), "C/E": (40, [60, 64, 67]),
    "Bb": (46, [58, 62, 65]), "Am": (45, [60, 64, 69]), "E7": (40, [56, 62, 64]), "G": (43, [59, 62, 67]),
})


def i_guitare(f, vel, r):
    """Guitare « twang » de western : corde pincée près du chevalet, attaque qui glisse un peu sous la note, résonance de
    caisse brillante (1,6 kHz), bruit du médiator."""
    d = float(np.clip(0.5 + 90 / f, 0.6, 1.4))
    t = tt(d)
    fm = f * (1 - 0.012 * np.exp(-t / 0.03))
    y = np.zeros(len(t))
    for k in range(1, 15):
        if k * f > 7500:
            break
        y += (1 / k ** 0.9) * np.sin(2 * np.pi * np.cumsum(fm * k) / SR + r.random() * 0.4) * np.exp(-t / (0.55 / (1 + 0.35 * k)))
    y = 0.6 * y + 0.9 * reso(y, 1600, 2.0) + 0.5 * reso(y, 3100, 2.5)
    y = nrm(y) + 0.25 * bp(r.standard_normal(len(t)), 2000, 6500) * env_exp(t, 0.0003, 0.006)
    return fondu(nrm(y) * vel ** 1.1, 0.0003, 0.08)


def coupe(x, dur, rel=0.03):
    return fondu(x[: int(round(dur * SR))], 0.0003, rel)


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(2500)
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
        S["melodie"].poser(coupe(W.i_clarinette(n2f(m), hv(vel), dur, r), dur + 0.1, 0.06), hu(t0, 0.003), g, pan, envoi)

    def basson(S, m, t0, vel, dur, g=0.35, pan=-0.1):
        S["basse"].poser(coupe(W.i_basson(n2f(m), hv(vel), dur, r), dur + 0.08, 0.05), hu(t0, 0.003), g, pan, 0.08)

    def bassiste(S, m, t0, vel, dur, g=0.5):
        S["basse"].poser(coupe(i_basse(n2f(m), hv(vel), dur, r), dur + 0.15, 0.08), hu(t0, 0.003), g, 0.0, 0.04)

    def glock(S, m, t0, vel, g=0.1, pan=0.3):
        S["melodie"].poser(i_glock(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, 0.4)

    def harpe(S, m, t0, vel, g=0.2, pan=0.0, envoi=0.3):
        S["melodie"].poser(i_harpe(n2f(m), hv(vel), r), hu(t0, 0.002), g, pan, envoi)

    def guitare(S, m, t0, vel, g=0.3, pan=-0.2, envoi=0.35):
        S["melodie"].poser(i_guitare(n2f(m), hv(vel), r), hu(t0, 0.003), g, pan, envoi)

    def cor(S, m, t0, vel, dur, g=0.17, pan=0.1):
        S["melodie"].poser(coupe(i_cor(n2f(m), vel, dur, r), dur + 0.2, 0.08), t0, g, pan, 0.4)

    def caisse(S, t0, vel, g=0.2, pan=0.1):
        S["percussions"].poser(PK.p_caisse_claire(hv(vel), r), hu(t0, 0.003), g, pan, 0.12)

    def wood(S, t0, vel, g, aigu=False, pan=0.0):
        S["percussions"].poser(p_woodblock(hv(vel), r, aigu=aigu), hu(t0), g, pan, 0.15)

    def tek(S, t0, vel, g, pan=0.2):
        S["percussions"].poser(p_tek(hv(vel), r), hu(t0), g, pan, 0.15)

    def grosse(S, t0, vel, g=0.25):
        S["percussions"].poser(p_grosse(vel, r), t0, g, 0.0, 0.14)

    def accord_pizz(S, nom, t0, vel=0.8, g=0.32, dur=0.35):
        racine, tons = CH[nom]
        for j, m in enumerate(tons):
            pizz(S, m, t0 + j * 0.012, vel, dur, g, -0.3 + 0.3 * j, 0.25)

    def roulement(S, ta, tb, vmax, g=0.2, pas0=0.06, pas1=0.045):
        t0, i = ta, 0
        while t0 < tb - 0.02:
            p = (t0 - ta) / max(tb - ta, 1e-3)
            caisse(S, t0, vmax * (0.25 + 0.75 * np.sin(np.pi * p)), g, 0.15 if i % 2 else -0.05)
            t0 += pas0 + (pas1 - pas0) * np.sin(np.pi * p)
            i += 1

    def grille(points, pas, nom):
        a = ancres(points, pas)
        gr = Grille(a)
        info["grilles"][nom] = {"ancres": [(round(x, 3), int(k)) for x, k in a], "pas_s": [round(p, 3) for p in gr.pas()]}
        return gr

    def note_marche(nom, q, suivant):
        """Basse qui marche : fondamentale, tierce, quinte, puis note d'approche chromatique vers l'accord suivant."""
        racine, tons = CH[nom]
        rel = [(m - racine) % 12 for m in tons]
        tierce = racine + next((x for x in rel if x in (3, 4)), 4)
        quinte = racine + 7
        if q % 4 == 0:
            return racine
        if q % 4 == 1:
            return tierce
        if q % 4 == 2:
            return quinte
        if suivant and suivant != nom:
            rs = CH[suivant][0]
            return rs - 1 if rs - 1 > racine - 8 else rs + 1
        return racine + 12 if racine < 44 else racine

    def bloc(S, g, b0, b1, prog, tmax, bas="marche", stab=0.0, arp=None, arp_vel=0.5, arp_g=0.22, nappe_g=0.0,
             nappe_fc=1800, wd=0.0, tk=0.0, grs=0.0, arp_inst="pizz", basse_g=0.42, arp_dur=0.22, galop=0.0):
        """Joue une progression d'accords (cyclique) entre les temps b0 et b1 de la grille g."""
        b, i = b0, 0
        while b < b1 - 1e-6:
            nom, ln = prog[i % len(prog)]
            ln = min(ln, b1 - b)
            t0, t1 = g(b), g(b + ln)
            if t0 >= tmax:
                break
            racine, tons = CH[nom]
            suivant = prog[(i + 1) % len(prog)][0]
            dur_b = (t1 - t0) / ln
            if bas == "marche":
                for q in range(int(ln)):
                    ts = g(b + q)
                    if ts >= tmax:
                        break
                    m = note_marche(nom, q, suivant if q == int(ln) - 1 else None)
                    bassiste(S, m, ts, 0.8 if q % 2 == 0 else 0.6, dur_b * 0.78, basse_g)
            elif bas == "basse":
                bassiste(S, racine, t0, 0.8, dur_b * min(ln, 2) * 0.85, basse_g)
                if ln >= 2:
                    bassiste(S, racine + (7 if ln > 2 else 0), g(b + ln / 2), 0.6, dur_b * 0.8, basse_g * 0.8)
            elif bas == "basson":
                for q in range(int(ln)):
                    ts = g(b + q)
                    if ts >= tmax:
                        break
                    basson(S, racine + 12, ts, 0.75 if q % 2 == 0 else 0.55, dur_b * 0.5, basse_g)
            if stab > 0:
                for q in np.arange(0.5, ln, 1.0):                 # contretemps : « pa-pa » de pizzicati
                    if g(b + q) >= tmax:
                        break
                    if int(q) % 2 == 1:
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
                    elif arp_inst == "guitare":
                        guitare(S, m - 12, ts, v, arp_g, pan)
                    else:
                        marimba(S, m, ts, v, arp_dur, arp_g, -pan)
            if nappe_g > 0:
                Lp, Rp = i_nappe(tons + [tons[0] - 12], (t1 - t0) + 0.15, nappe_fc, r, 0.35, 0.5)
                S["nappe"].poser_st(Lp, Rp, t0 - 0.03, nappe_g, envoi=0.5)
            if wd > 0:
                for q in range(int(ln)):
                    if g(b + q + 0.5) >= tmax:
                        break
                    wood(S, g(b + q + 0.5), 0.35, wd, bool(q % 2), 0.3 if q % 2 else -0.3)
            if tk > 0:
                for q in range(int(ln)):
                    if g(b + q + 0.5) >= tmax:
                        break
                    tek(S, g(b + q + 0.5), 0.4, tk)
            if galop > 0:                                         # galop de cheval : long-bref-bref à chaque temps
                for q in range(int(ln)):
                    for frac, vv in ((0.0, 0.55), (0.62, 0.4), (0.82, 0.5)):
                        tq = g(b + q + frac)
                        if tq >= tmax:
                            break
                        wood(S, tq, vv, galop, frac > 0.5, 0.0)
            if grs > 0:
                grosse(S, t0, 0.55, grs)
            b += ln
            i += 1

    def cue_prox(plan, sons, mot_ref, repere, tol=1.0):
        """Instant du repère de chapitre (+ instant utile dans le fichier) s'il existe et reste proche du mot attendu."""
        a, b = M.plan(plan)
        ts = sorted(c["image"] / FPS + repere for c in M.cues if c.get("son") in sons and a <= c["image"] / FPS < b)
        ts = [x for x in ts if abs(x - mot_ref) < tol]
        return ts[0] if ts else None

    s02, s03 = M.plan("S02")[0], M.plan("S03")[0]
    s04, s05, s06, s07, s08, s09, s10, s11 = (M.plan(k)[0] for k in ("S04", "S05", "S06", "S07", "S08", "S09", "S10", "S11"))

    # ------------------------------------------------------------------------------------------------
    # A. S01-S03 : Londres, le coup de bluff. Basse qui marche en la mineur, pizzicati, 'Londres.' en accord, 'vente.',
    #    marimba qui monte avec le prix, ding sur 'dollars.'
    # ------------------------------------------------------------------------------------------------
    PA = section("A")
    t_amer, t_pont, t_lond = mot("L01", "américain"), mot("L01", "pont"), mot("L01", "londres")
    t_enf, t_tam, t_vente = mot("L02", "enfonçait"), mot("L02", "tamise"), mot("L02", "vente")
    t_prix, t_deux, t_mill, t_dem = mot("L03", "prix"), mot("L03", "deux"), mot("L03", "millions"), mot("L03", "demi")
    t_doll = mot("L03", "dollars")
    t_ding, src_ding = t_doll, "mot « dollars. »"
    cd = cue_prox("S03", ("ding_caisse",), t_doll, DING_CLOCHE, 0.8)
    if cd is not None:
        t_ding, src_ding = cd, "repère ding_caisse de CUES_C1 + décalage du fichier"
    info["sources"]["ding_S03"] = src_ding
    gA = grille([0.0, t_lond, t_vente, t_ding, s04], 0.5, "A")
    bloc(PA, gA, 0, float(gA.b[1]), [("Am", 4), ("E7", 2), ("Am", 2)], t_lond - 0.05, stab=0.5, tk=0.06, wd=0.1, basse_g=0.45,
         arp=[3, None, 4, None, 5, 4, None, 2], arp_vel=0.5, arp_g=0.2)
    bloc(PA, gA, float(gA.b[1]), float(gA.b[2]), [("Dm", 2), ("Am", 2), ("E7", 2), ("Am", 1)], t_vente - 0.05, stab=0.45, tk=0.06, wd=0.1,
         basse_g=0.45, arp=[3, None, 4, None, 2, None, 4, None], arp_vel=0.45, arp_g=0.18, arp_inst="marimba")
    bloc(PA, gA, float(gA.b[2]), float(gA.b[3]), [("Am", 2), ("G7", 2), ("G7", 1)], t_ding - 0.04, stab=0.5, tk=0.08, wd=0.1,
         basse_g=0.45, arp=[0, 1, 2, 4, 1, 2, 4, 5], arp_vel=0.5, arp_g=0.2, arp_inst="marimba")
    # « un Américain » : petit clin d'oeil de marimba (la do mi)
    for j, m in enumerate((69, 72, 76)):
        marimba(PA, m, t_amer + j * 0.08, 0.6, 0.2, 0.2, -0.3 + 0.3 * j)
    # « le pont de Londres. » : montée puis accord plein (tout l'orchestre) = la pancarte VENDU
    PA["percussions"].poser(P.p_montee(max(0.35, t_lond - t_pont), 2503), t_pont, 0.16, 0.0, 0.2)
    accord_pizz(PA, "Am", t_lond, 0.95, 0.4, 0.5)
    for j, m in enumerate((45, 57, 60, 64, 69)):
        harpe(PA, m, t_lond + j * 0.02, 0.8, 0.22, -0.4 + 0.2 * j)
    glock(PA, 105, t_lond + 0.02, 0.6, 0.12)
    grosse(PA, t_lond, 0.7, 0.3)
    wood(PA, t_lond, 0.7, 0.2)
    PA["basse"].poser(i_basse(n2f(45), 0.9, 0.7, r), t_lond, 0.45, 0.0, 0.04)
    fort("londres", t_lond, "« Londres. » : accord de la mineur plein (pizzicati, harpe, glockenspiel, grosse caisse)")
    # « s'enfonçait » : la ligne descend par à-coups (le pont s'enfonce)
    for j, m in enumerate((76, 74, 72, 71, 69, 67)):
        marimba(PA, m, t_enf + j * 0.2, 0.55, 0.2, 0.18, 0.3 - 0.1 * j)
        PA["basse"].poser(coupe(W.i_basson(n2f(m - 24), hv(0.55), 0.2, r), 0.25, 0.05), hu(t_enf + j * 0.2), 0.3, -0.1, 0.08)
    glock(PA, 100, t_tam, 0.5, 0.1)
    # « vente. » : coup net, caisse claire en roulement qui le précède
    roulement(PA, t_vente - 0.32, t_vente - 0.02, 0.5, 0.18, 0.06, 0.04)
    accord_pizz(PA, "Am", t_vente, 0.9, 0.36, 0.4)
    wood(PA, t_vente, 0.7, 0.2)
    grosse(PA, t_vente, 0.6, 0.22)
    fort("vente", t_vente, "« vente. » : roulement de caisse claire et accord pizzicato")
    # le prix : marimba qui monte avec chaque nombre
    for t_n, m_ in ((t_deux, 72), (t_mill, 76), (t_dem, 79)):
        marimba(PA, m_, t_n, 0.7, 0.3, 0.22, 0.0)
        pizz(PA, m_ - 12, t_n, 0.7, 0.25, 0.2)
    PA["percussions"].poser(P.p_montee(max(0.5, t_ding - t_dem), 2504), t_dem, 0.15, 0.0, 0.2)
    # « dollars. » : accord de do éclatant, harpe, glock, grosse caisse (le ka-ching)
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72)):
        harpe(PA, m, t_ding + j * 0.02, 0.85, 0.24, -0.5 + 0.16 * j)
    glock(PA, 108, t_ding, 0.6, 0.13, 0.2)
    glock(PA, 112, t_ding + 0.07, 0.5, 0.09, -0.2)
    accord_pizz(PA, "C", t_ding, 0.9, 0.34, 0.5)
    grosse(PA, t_ding, 0.8, 0.3)
    PA["basse"].poser(i_basse(n2f(36), 0.9, 0.9, r), t_ding, 0.45, 0.0, 0.04)
    fort("dollars", t_ding, f"« dollars. » : accord de do éclatant, harpe, glockenspiel (le ka-ching) — source : {src_ding}")

    # ------------------------------------------------------------------------------------------------
    # B. S04-S05 : « comment emporter un pont ? » (suspendu, mi mineur) puis « dix mille blocs » (ré mineur, conspirateur)
    # ------------------------------------------------------------------------------------------------
    PB = section("B")
    t_com, t_300, t_met = mot("L04", "comment"), mot("L04", "300"), mot("L04", "mètres")
    t_pie, t_dix, t_mil, t_blo = mot("L05", "pièces"), mot("L05", "dix"), mot("L05", "mille"), mot("L05", "blocs")
    t_gra, t_chac, t_num = mot("L05", "granit"), mot("L05", "chacun"), mot("L05", "numéroté")
    gB = grille([s04, t_300, s05, t_dix, t_blo, t_num, s06], 0.5, "B")
    bloc(PB, gB, 0, float(gB.b[1]), [("Em", 2), ("Am7", 2), ("Em", 2)], t_300, bas="basse", stab=0.0, tk=0.04, basse_g=0.4,
         arp=[0, None, 2, None, 1, None, 3, None], arp_vel=0.4, arp_g=0.17, arp_inst="marimba", arp_dur=0.4)
    for j, m in enumerate((64, 67, 71, 74)):                     # « 300 » : la question se creuse
        marimba(PB, m, t_300 + j * 0.06, 0.6, 0.25, 0.2, -0.3 + 0.2 * j)
    accord_pizz(PB, "Em7", t_300, 0.85, 0.3, 0.4)
    fort("trois_cents", t_300, "« 300 » : accord de mi mineur 7 en pizzicati, marimba qui monte")
    for k, (m_, du_) in enumerate(((71, 0.28), (74, 0.28), (78, 1.1))):   # « mètres ? » : la clarinette reste en l'air
        clar(PB, m_, t_met + 0.05 + k * 0.3, 0.55, du_, 0.2, 0.15)
    fort("metres", t_met, "« mètres ? » : clarinette qui monte et reste en l'air (la question)")
    bloc(PB, gB, float(gB.b[2]), float(gB.b[3]), [("Dm", 2), ("A7", 2)], t_dix - 0.04, stab=0.5, tk=0.07, wd=0.1, basse_g=0.45,
         arp=[3, None, 4, None, 5, None, 4, None], arp_vel=0.45, arp_g=0.18)
    accord_pizz(PB, "Dm", t_pie, 0.8, 0.3, 0.3)                   # « En pièces détachées : » : le coup de théâtre
    wood(PB, t_pie, 0.6, 0.18)
    bloc(PB, gB, float(gB.b[3]), float(gB.b[4]), [("Dm", 2), ("A7", 2)], t_blo - 0.03, stab=0.55, tk=0.09, wd=0.12, basse_g=0.45,
         arp=[0, 1, 2, 1, 3, 2, 4, 3], arp_vel=0.5, arp_g=0.2, arp_inst="marimba")
    for t_n, m_ in ((t_dix, 62), (t_mil, 65)):                   # « dix » « mille » : deux notes qui montent
        marimba(PB, m_, t_n, 0.75, 0.3, 0.22, 0.0)
    PB["percussions"].poser(P.p_montee(max(0.3, t_blo - t_mil), 2505), t_mil, 0.14, 0.0, 0.2)
    accord_pizz(PB, "Dm", t_blo, 0.95, 0.38, 0.45)                # « blocs » : accent
    grosse(PB, t_blo, 0.7, 0.28)
    glock(PB, 98, t_blo, 0.6, 0.12)
    fort("blocs", t_blo, "« blocs » : accord de ré mineur plein (le thème des blocs)")
    bloc(PB, gB, float(gB.b[4]), float(gB.b[5]), [("Dm", 2), ("G7", 2), ("A7", 2)], t_num - 0.05, stab=0.55, tk=0.1, wd=0.12, basse_g=0.45,
         arp=[0, 2, 1, 3, 2, 4, 3, 5], arp_vel=0.5, arp_g=0.2, arp_inst="marimba")
    gam = [62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79, 81]       # le compteur grimpe : gamme de marimba jusqu'à « numéroté. »
    for i_, m_ in enumerate(gam):
        tk_ = t_chac + (t_num - t_chac) * (i_ / len(gam)) ** 0.9 * 0.96
        marimba(PB, m_, tk_, 0.5 + 0.4 * i_ / len(gam), 0.2, 0.18, -0.5 + i_ / len(gam))
    roulement(PB, t_chac, t_num - 0.03, 0.6, 0.17, 0.065, 0.04)
    accord_pizz(PB, "A7", t_num, 0.95, 0.36, 0.5)                # « numéroté. » : la touche finale (dominante, on enchaîne en voyage)
    for j, m in enumerate((45, 57, 61, 64, 67, 73)):
        harpe(PB, m, t_num + j * 0.02, 0.8, 0.2, -0.4 + 0.15 * j)
    glock(PB, 109, t_num, 0.6, 0.12)
    grosse(PB, t_num, 0.7, 0.26)
    fort("numerote", t_num, "« numéroté. » : gamme de marimba, roulement, accord de la 7 plein")

    # ------------------------------------------------------------------------------------------------
    # C. S06 : le voyage. Do majeur, croches de marimba en galop de caravane, basse qui marche, 'camions.'
    # ------------------------------------------------------------------------------------------------
    PC = section("C")
    t_cargo, t_pana, t_cam = mot("L06", "cargo"), mot("L06", "panama"), mot("L06", "camions")
    gC = grille([s06, s07], 0.4, "C")
    bloc(PC, gC, 0, float(gC.b[1]), [("C", 2), ("F", 2), ("G", 2), ("G7", 2)], s07 - 0.04, stab=0.5, tk=0.09, wd=0.12, basse_g=0.45,
         arp=[0, 1, 2, 1, 2, 1, 0, 1], arp_vel=0.5, arp_g=0.2, arp_inst="marimba")
    for t_ in np.arange(s06, s07 - 0.2, 0.2):                    # shaker : on roule
        S_ = PC["percussions"]
        S_.poser(PK.p_caisse_claire(hv(0.3), r), hu(float(t_) + 0.1, 0.002), 0.08, 0.1, 0.1)
    cor(PC, 55, t_cargo, 0.7, 0.9, 0.16, -0.1)                   # « cargo » : la corne grave
    cor(PC, 62, t_cargo, 0.6, 0.9, 0.1, 0.1)
    fort("cargo", t_cargo, "« cargo, » : cor grave tenu")
    for j, m in enumerate((84, 88, 91, 96)):                     # « Panama » : le globe qui brille
        glock(PC, m, t_pana + j * 0.07, 0.5, 0.1, -0.3 + 0.2 * j)
    PC["percussions"].poser(P.p_montee(max(0.3, t_cam - 0.35 - mot("L06", "puis")), 2506), mot("L06", "puis"), 0.14, 0.0, 0.2)
    accord_pizz(PC, "G7", t_cam, 0.9, 0.34, 0.4)                 # « camions. » : dominante, la suite arrive
    wood(PC, t_cam, 0.7, 0.2)
    fort("camions", t_cam, "« camions. » : accord de sol 7 (on enchaîne sur l'Arizona)")

    # ------------------------------------------------------------------------------------------------
    # D. S07-S08 : l'Arizona, western. Guitare 'twang' en la mineur (la - sol - fa - mi), galop de bois, sifflet de clarinette,
    #    puzzle de marimba ; S08 : le gag, clarinette solitaire, 'wah-wah' de basson
    # ------------------------------------------------------------------------------------------------
    PD = section("D")
    t_ariz, t_bpb = mot("L07", "arizona"), mot("L07", "remonte")
    t_bloc1, t_bloc2 = mot("L07", "bloc", 0), mot("L07", "bloc", 1)
    t_puz, t_gea = mot("L07", "puzzle"), mot("L07", "géant")
    t_pet, t_prob, t_des = mot("L08", "petit"), mot("L08", "problème"), mot("L08", "désert")
    t_pas, t_gou, t_dess = mot("L08", "pas"), mot("L08", "goutte"), mot("L08", "dessous")
    t_cale = t_gea + 0.35
    cc = cue_prox("S07", ("bloc_cale",), t_cale, CALE_CLIC, 1.2)
    src_cale = "mot « géant. » + 0,35 s"
    if cc is not None:
        t_cale, src_cale = cc, "repère bloc_cale de CUES_C3 + décalage du fichier"
    info["sources"]["cale_S07"] = src_cale
    gD = grille([s07, s08, s09], 0.5, "D")
    bloc(PD, gD, 0, float(gD.b[1]), [("Am", 2), ("G", 2), ("F", 2), ("E7", 2)], s08 - 0.05, bas="basse", stab=0.0, tk=0.06, basse_g=0.42,
         arp=[0, 1, 2, 1, 2, 1, 0, 1], arp_vel=0.55, arp_g=0.27, arp_inst="guitare", galop=0.1)
    cor(PD, 69, t_ariz, 0.7, 0.55, 0.12, 0.1)                    # « Arizona, » : l'appel de western (la - mi)
    clar(PD, 69, t_ariz, 0.6, 0.5, 0.2, 0.1)
    clar(PD, 76, t_ariz + 0.55, 0.6, 0.9, 0.2, 0.1)
    guitare(PD, 45, t_ariz, 0.9, 0.3, -0.2)
    guitare(PD, 52, t_ariz + 0.02, 0.8, 0.26, 0.0)
    fort("arizona", t_ariz, "« Arizona, » : bascule western (guitare twang, appel de clarinette la - mi)")
    for t_b, m_ in ((t_bloc1, 72), (t_bloc2, 76)):               # « bloc par bloc » : les pièces s'emboîtent
        marimba(PD, m_, t_b, 0.8, 0.2, 0.26, 0.0)
        wood(PD, t_b, 0.7, 0.2, True)
    for k in range(5):
        marimba(PD, 67 + 2 * k, t_puz + k * 0.08, 0.5 + 0.08 * k, 0.15, 0.2, -0.5 + 0.25 * k)
    marimba(PD, 81, t_gea, 0.9, 0.5, 0.26, 0.0)
    guitare(PD, 57, t_gea, 0.95, 0.34, -0.2)
    for j, m in enumerate((57, 60, 64, 69)):
        pizz(PD, m, t_gea + j * 0.012, 0.85, 0.4, 0.32, -0.3 + 0.2 * j)
    grosse(PD, t_gea, 0.7, 0.26)
    fort("geant", t_gea, "« géant. » : accord de la mineur sec (guitare, pizzicati, marimba)")
    glock(PD, 100, t_cale + 0.02, 0.6, 0.12)                      # le bloc se cale : clic satisfaisant
    glock(PD, 107, t_cale + 0.06, 0.5, 0.09)
    fort("cale", t_cale, f"le bloc « 7 » se cale (étincelle de glockenspiel) — source : {src_cale}")
    # S08 : le gag
    accord_pizz(PD, "Dm", t_pet, 0.9, 0.3, 0.5)                   # « Petit » : un coup mineur
    basson(PD, 50, t_prob, 0.8, 0.45, 0.4)                        # « problème : » : basson qui s'affaisse
    basson(PD, 47, t_prob + 0.45, 0.8, 0.5, 0.4)
    for k, m in enumerate((57, 57, 52)):                           # « il est en plein désert. » : guitare seule, sèche
        guitare(PD, m, t_des - 0.9 + k * 0.45, 0.55, 0.22, -0.2, 0.5)
    t_sol = t_pas + 0.15
    for k, (m_, du_) in enumerate(((76, 0.55), (74, 0.5), (72, 0.5), (71, 0.5), (69, 1.0))):   # « Pas une goutte d'eau » : sifflet solitaire
        clar(PD, m_, t_sol + k * 0.5, 0.5, du_, 0.2, 0.1)
    for k in range(4):                                             # le wah-wah du basson sur « dessous. »
        nm = (62, 61, 60, 59)[k]
        tw = t_dess - 0.45 + k * 0.3
        basson(PD, nm - 12 + 12, tw, 0.8, 0.28 if k < 3 else 0.55, 0.45)
        clar(PD, nm, tw, 0.6, 0.28 if k < 3 else 0.55, 0.17, 0.1)
    fort("dessous", t_dess, "« dessous. » : wah-wah du basson et de la clarinette qui descendent")

    # ------------------------------------------------------------------------------------------------
    # E. S09 : on creuse. Do majeur, pelleteuses (pulsation de bois), l'eau arrive (harpe qui monte), le bateau passe
    # ------------------------------------------------------------------------------------------------
    PE = section("E")
    t_alo, t_cre, t_can = mot("L09", "alors"), mot("L09", "creusé"), mot("L09", "canal")
    t_fait, t_eau, t_pon = mot("L09", "fait"), mot("L09", "l'eau"), mot("L09", "pont")
    t_cr = t_eau + VAGUE_SOMMET - 3.0
    t_vag, src_vag = t_pon, "mot « pont. »"
    cv = cue_prox("S09", ("grande_vague_eau",), t_pon, VAGUE_SOMMET, 1.0)
    if cv is not None:
        t_vag, src_vag = cv, "repère grande_vague_eau de CUES_C4 + décalage du fichier"
    info["sources"]["vague_S09"] = src_vag
    gE = grille([s09, t_cre, t_eau, t_vag, s10], 0.45, "E")
    bloc(PE, gE, 0, float(gE.b[2]), [("C", 2), ("F", 2), ("G", 2), ("C", 2)], t_eau - 0.03, stab=0.45, tk=0.08, wd=0.14, basse_g=0.46,
         arp=[0, 2, 1, 2, 0, 2, 4, 2], arp_vel=0.5, arp_g=0.2, arp_inst="marimba")
    accord_pizz(PE, "C", t_alo, 0.8, 0.3, 0.3)
    accord_pizz(PE, "F", t_cre, 0.9, 0.34, 0.35)
    wood(PE, t_cre, 0.7, 0.2)
    fort("creuse", t_cre, "« creusé » : accord de fa, pelleteuse en bois")
    PE["percussions"].poser(P.p_montee(max(0.4, t_eau - t_fait), 2507), t_fait, 0.16, 0.0, 0.2)
    for j, m in enumerate((55, 59, 62, 67, 71, 74, 79, 83, 86, 91)):    # « l'eau » : la harpe monte avec la vague
        tk_ = t_eau + (t_vag - t_eau) * (j / 10) ** 0.9 * 0.95
        harpe(PE, m, tk_, 0.6 + 0.35 * j / 10, 0.19, -0.5 + j / 10)
    bloc(PE, gE, float(gE.b[2]), float(gE.b[3]), [("G", 2), ("G7", 1)], t_vag - 0.04, stab=0.4, tk=0.1, basse_g=0.45,
         arp=[0, 1, 2, 4, 1, 2, 4, 5], arp_vel=0.55, arp_g=0.2, arp_inst="marimba")
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72, 79)):       # la vague sous le pont : grand accord de do, cymbale
        harpe(PE, m, t_vag + j * 0.02, 0.9, 0.26, -0.5 + 0.14 * j)
    accord_pizz(PE, "C", t_vag, 0.95, 0.36, 0.5)
    PE["percussions"].poser(P.p_cymbale(r, 1.6, 0.5), t_vag, 0.04, 0.0, 0.3)
    grosse(PE, t_vag, 0.85, 0.32)
    glock(PE, 108, t_vag, 0.6, 0.13)
    PE["basse"].poser(i_basse(n2f(36), 0.9, 0.9, r), t_vag, 0.45, 0.0, 0.04)
    fort("vague", t_vag, f"l'eau arrive sous le pont : grand accord de do, harpe, cymbale — source : {src_vag}")
    t_boat = t_vag + 0.5                                         # le petit bateau : un air de pizzicati
    for k, m in enumerate((79, 76, 72, 76, 79, 84)):
        pizz(PE, m, t_boat + k * 0.14, 0.7, 0.2, 0.22, -0.3 + 0.12 * k)

    # ------------------------------------------------------------------------------------------------
    # F. S10-S11 : la carte postale, puis la chute. Résolution chaude en do majeur (cordes, cor, harpe), 'blocs bien rangés.'
    #    en trois notes du toc, accord final, petit clin d'oeil de pizzicati, extinction avant la fin de marque
    # ------------------------------------------------------------------------------------------------
    PF = section("F")
    t_tro, t_lon10, t_enj = mot("L10", "trois"), mot("L10", "londres"), mot("L10", "enjambe")
    t_lac, t_diz = mot("L10", "lac"), mot("L10", "d'arizona")
    t_mon, t_fond, t_juste = mot("L11", "monument"), mot("L11", "fond"), mot("L11", "juste")
    t_des, t_blo11, t_bien, t_rang = mot("L11", "des"), mot("L11", "blocs"), mot("L11", "bien"), mot("L11", "rangés")
    accs = [("C", s10), ("Fmaj7", t_lon10), ("Am7", t_enj), ("G", t_lac), ("C", t_diz), ("Cmaj7", s11), ("Am7", t_fond),
            ("Dm7", t_juste), ("G", t_des)]
    for k, (nom, ta) in enumerate(accs):
        tb = accs[k + 1][1] if k + 1 < len(accs) else t_rang
        racine, tons = CH[nom]
        Lp, Rp = i_nappe(tons + [tons[0] - 12], (tb - ta) + 0.2, 1500, r, 0.4, 0.5)
        PF["nappe"].poser_st(Lp, Rp, ta - 0.03, 0.15 if k < 5 else 0.12, envoi=0.5)
        bassiste(PF, racine, ta, 0.7, tb - ta, 0.34)
        for s_, idx in enumerate((0, 1, 2, 1)):                    # arpège lent de harpe
            ts = ta + s_ * ((tb - ta) / 4.0)
            if ts < tb - 0.05:
                harpe(PF, tons[idx % 3] + 12, ts, 0.5, 0.15, -0.3 + 0.2 * s_, 0.35)
    for tn_, m_, du_ in ((t_tro, 64, 0.5), (t_tro + 0.55, 67, 0.5), (t_tro + 1.1, 72, 0.9)):    # « Trois ans plus tard, » : thème de cor
        cor(PF, m_, tn_, 0.65, du_, 0.17, 0.1)
    for tn_, m_, du_ in ((t_lon10, 69, 0.6), (t_enj, 67, 0.5), (t_lac, 72, 0.5), (t_diz, 76, 1.2)):      # « Londres... enjambe... lac... d'Arizona. »
        cor(PF, m_, tn_, 0.7, du_, 0.17, 0.1)
        clar(PF, m_ + 12, tn_ + 0.01, 0.45, du_, 0.1, 0.3)
    for j, m in enumerate((48, 55, 60, 64, 67, 72, 76)):          # « d'Arizona. » : la carte postale s'ouvre
        harpe(PF, m, t_diz + j * 0.03, 0.8, 0.2, -0.5 + 0.14 * j)
    glock(PF, 103, t_diz, 0.55, 0.12)
    glock(PF, 108, t_diz + 0.09, 0.4, 0.08, -0.3)
    fort("carte_postale", t_diz, "« d'Arizona. » : la carte postale, harpe et glockenspiel (do majeur chaud)")
    for k, (tn_, m_) in enumerate(((s10 + 0.3, 79), (s10 + 0.9, 76), (s10 + 1.5, 79), (t_lon10 + 0.5, 81), (t_enj + 0.4, 79))):   # touristes : étincelles
        glock(PF, m_ + 12, tn_, 0.35, 0.06, -0.4 + 0.2 * k)
    # S11 : la chute
    cor(PF, 60, s11 + 0.1, 0.6, 1.0, 0.13, 0.1)
    for tn_, m_, du_ in ((t_mon, 64, 0.6), (t_fond, 67, 0.5), (t_juste, 69, 0.4)):
        clar(PF, m_, tn_, 0.45, du_, 0.16, 0.15)
    fort("monument", t_mon, "« monument, » : cor et clarinette tendres")
    for tn_, m_ in ((t_blo11, 55), (t_bien, 60), (t_rang, 64)):    # « blocs bien rangés. » : les trois hauteurs du toc, en marimba
        marimba(PF, m_, tn_, 0.8, 0.5, 0.3, 0.0)
        pizz(PF, m_ - 12, tn_, 0.7, 0.4, 0.25)
    d_fin = max(0.5, T_FIN - 0.1 - t_rang)
    Lp, Rp = i_nappe([36, 48, 55, 60, 64, 67], d_fin, 2000, r, 0.05, 0.5)
    PF["nappe"].poser_st(Lp, Rp, t_rang - 0.02, 0.2, envoi=0.5)
    cor(PF, 72, t_rang, 0.6, d_fin * 0.8, 0.15, 0.1)
    for j, m in enumerate((36, 48, 55, 60, 64, 67, 72, 76)):
        harpe(PF, m, t_rang + j * 0.03, 0.8, 0.2, -0.5 + 0.14 * j)
    glock(PF, 103, t_rang, 0.55, 0.12)
    glock(PF, 108, t_rang + 0.09, 0.4, 0.08, -0.3)
    PF["basse"].poser(i_basse(n2f(36), 0.9, d_fin * 0.7, r), t_rang, 0.5, 0.0, 0.04)
    grosse(PF, t_rang, 0.6, 0.2)
    pizz(PF, 55, t_rang + 0.7, 0.8, 0.2, 0.3, -0.2)                 # le clin d'oeil : sol - do, deux pizzicati secs
    pizz(PF, 60, t_rang + 0.9, 0.9, 0.3, 0.34, 0.2)
    fort("rangés", t_rang, "« rangés. » : accord de do majeur final (toc, toc, toc puis tout le monde), clin d'oeil de pizzicati")

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, équilibrage automatique de la sonie par section, enveloppes
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    ir_sec = {"A": I["air"], "B": I["air"], "C": I["air"], "D": I["loin"], "E": I["studio"], "F": I["salle"]}
    fin = np.clip((T_FIN - t) / 0.9, 0, 1) ** 1.5
    EQ = {"A": {"percussions": 9.0, "melodie": 2.0}, "B": {"percussions": 10.0, "melodie": 3.0}, "C": {"percussions": 9.0, "melodie": 3.0},
          "D": {"percussions": 9.0, "melodie": 2.0}, "E": {"percussions": 8.0, "melodie": 3.0}, "F": {"percussions": 4.0, "melodie": 1.0}}
    bornes = [("A", "Londres, le coup de bluff (S01-S03)", 0.0, s04, "basse qui marche en la mineur, pizzicati, marimba, accord plein sur « Londres. » et sur le ding de « dollars. »"),
              ("B", "comment emporter un pont (S04-S05)", s04, s06, "suspendu en mi mineur (la question reste en l'air), puis ré mineur conspirateur : « dix mille blocs, chacun numéroté »"),
              ("C", "le voyage (S06)", s06, s07, "croches de marimba en do majeur, basse qui marche, cor grave sur « cargo », sol 7 sur « camions. »"),
              ("D", "l'Arizona (S07-S08)", s07, s09, "western : guitare twang et galop de bois en la mineur, appel de clarinette ; puzzle de marimba ; S08 : sifflet solitaire et wah-wah"),
              ("E", "on creuse (S09)", s09, s10, "do majeur vif : pelleteuses en bois, harpe qui monte avec la vague, grand accord sous le pont, air de pizzicati pour le bateau"),
              ("F", "la carte postale et la chute (S10-S11)", s10, T_FIN, "résolution chaude : cordes, cor, harpe ; « blocs bien rangés. » sur les trois hauteurs du toc ; accord de do final, éteint avant la fin de marque")]
    CIBLE = {"A": -19.0, "B": -20.0, "C": -19.5, "D": -20.5, "E": -19.0, "F": -19.5}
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
        gdb = float(np.clip(CIBLE[nom] - (mesure if mesure is not None else CIBLE[nom]), -9.0, 9.0))
        gains[nom] = round(gdb, 1)
        for k in STEMS:
            stems[k] += rendu[nom][k] * 10 ** (gdb / 20) * fin[:, None]
    info["gains_section_db"] = gains
    stems["percussions"] = stems["percussions"] - 0.44 * lp(stems["percussions"], 90, 2)
    for nom, titre, a, b_, note in bornes:
        gr = info["grilles"].get(nom) or info["grilles"].get(nom + "1")
        info["sections"].append({"nom": nom, "titre": titre, "debut_s": round(a, 3), "fin_s": round(b_, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b_ * FPS)),
                                 "pas_s": gr["pas_s"] if gr else None, "note": note})
    info["fin_musique_s"] = round(T_FIN, 3)
    return stems, info


# =====================================================================================================
# 12. Mesures, contrôles, catalogue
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
    chemin_json = PONT / "sons.json"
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
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        x = lire_wav(chemin)
        mes = ebur128(chemin)
        entree = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc,
                  "plans": plans, "categorie": categorie,
                  "lufs_m_max": lufs_m_max(x), "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"]}
        entree.update(json.loads(json.dumps(extra)))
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
        print("   RMS des pistes (dBFS) :", rms, "| gains de section (dB) :", info["gains_section_db"])
        apres = mix[int((info["fin_musique_s"] + 0.05) * SR):] * g
        niveau_apres = round(float(20 * np.log10(np.abs(apres).max() + 1e-12)), 1) if len(apres) else None
        mus = {
            "fichier": f"{REL_SON}/musique.wav", "duree_s": round(M.duree, 3), "premier_temps_s": 0.0,
            "tonalite": "la mineur (Londres), mi mineur / ré mineur (la question, les blocs), do majeur (le voyage, l'eau, la résolution), western en la mineur (l'Arizona)",
            "temps_forts_s": [f["s"] for f in info["temps_forts"]], "temps_forts": info["temps_forts"],
            "sections": info["sections"], "grilles": info["grilles"], "sources": info["sources"],
            "gains_section_db": info["gains_section_db"],
            "fin_musique_s": info["fin_musique_s"], "fin_musique_image": int(round(info["fin_musique_s"] * FPS)),
            "niveau_apres_fin_dbfs": niveau_apres,
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS}, "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {s["id"]: [s["from"], s["to"]] for s in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo et dure toute la vidéo. Les 4 pistes ont le même gain "
                    "que musique.wav (leur somme redonne musique.wav). La musique est DÉJÀ éteinte à fin_musique_s (= début "
                    "de la fin de marque, fondu de 0,9 s) : rien à couper. Si le minutage ou les repères changent : "
                    "python audio/pont_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s["nom"]: lufs_int(xm[int(s["debut_s"] * SR):int(s["fin_s"] * SR)]) for s in info["sections"]}
    desc_stems = {"percussions": "caisse claire discrète, grosse caisse, woodblock (galop), tek, cymbale douce, souffles de montée",
                  "basse": "basse ronde qui marche, basson malicieux", "melodie": "pizzicati, marimba, guitare twang, clarinette, cor doux, harpe, glockenspiel",
                  "nappe": "cordes tenues (S10, S11)"}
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
    sortie["_info"] = {"genere_par": "audio/pont_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (toc a-c, toc_court a-c, bloc_retire a-b, tic a-b, whoosh a-b) ramenées à la même sonie ; niveau de mixage = gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : gain commun, crête vraie <= -1,5 dBFS",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes. Un repère de chapitre (Cue.image) marque le DÉBUT du fichier : image du fichier = image de l'événement - round(repere_s * 30)"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    for i in range(0, len(noms), 12):
        P.planche_sons(noms[i:i + 12], CONTROLE / f"bruitages_{i // 12 + 1}.png")
    P.planche_detail(["toc_a", "toc_b", "toc_c", "bloc_cale", "pancarte_plantee"], CONTROLE / "detail_chocs.png")
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
