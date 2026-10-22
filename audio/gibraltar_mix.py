#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 13 « les gibraltar et leurs 4 000 pyramides » (DURATION images, 30 i/s, 48 kHz stéréo).

Relancer (depuis la racine du projet) :
    python audio/gibraltar_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/gibraltar_mix.py --cache    # réutilise les repères du dernier passage

Quand le minutage ou les repères changent :
    python audio/gibraltar_sons.py --seulement musique ; python audio/gibraltar_mix.py

Sorties : public/blocs/gibraltar/mix.wav (+ copie out/blocs/gibraltar/mix/mix.wav), rapport out/blocs/gibraltar/mix/mix_rapport.txt.
Entrées : voix L01..L13 posées à VOIX[i].from ; musique et bruitages lus via src/blocs/gibraltar/sons.json ; repères CUES_C1..CUES_C4
(lus à l'exécution dans les chapitres) + CUES_FIN ; « À demain ! » = public/blocs/marque/voix.
Importe audio/parachute_mix.py, audio/wombat_mix.py, audio/pyramide_mix.py (moteur) : ne renommer aucun des trois.
Pas de leitmotiv propre à cette vidéo. repère `_coupe_musique` : fondu de 6 images qui finit sur FIN_MARQUE.from. master : −14 LUFS, ≤ −1 dBTP.
"""
from __future__ import annotations

import argparse
import copy
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import parachute_mix as PX  # noqa: E402
import wombat_mix as WM  # noqa: E402  (importe aussi pyramide_mix ; on en reprend les outils, pas les réglages)
from pyramide_mix import (  # noqa: E402
    SPF, SR, FPS, crete_vraie_db, db, ecrire_wav16, fondu_cos, lin, lire_wav, lufs_integre, master, mesure_ffmpeg,
)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:  # pragma: no cover
    pass

# =====================================================================================================
# Réglages propres à cette vidéo
# =====================================================================================================
MUSIQUE_DB = -3.8             # gain_db_conseille de la musique (sons.json) ; elle est muette de 901 à 1001 (silence voulu avant « c'est déjà arrivé »), on n'y touche pas
BUS_AMBIANCES_DB = 4.0
BUS_BRUITAGES_DB = -3.0
WHOOSH_DOUBLON_IMAGES = 6
TAMPON_ATT_MAX_DB = 4.0
PREMIER_PLAN_DB = -6.0        # un cliquet joué à plus que ça est « de premier plan » (creux autour)
MUSIQUE_MARGE_MIN_DB = 4.0    # la musique reste au moins ça sous la voix (bande 300-3400 Hz, trames de 100 ms où la voix parle) ...
MUSIQUE_ATT_MAX_DB = 9.0      # ... en descendant d'au plus ça (creux lissé sur ~0,25 s)
LEIT_MARGE_DB = 0.0           # un cliquet de premier plan ne dépasse jamais la voix (bande 300-3400 Hz, trames de 100 ms) ...
LEIT_ATT_MAX_DB = 14.0        # ... en le baissant d'au plus ça (sinon le leitmotiv disparaît)
LEIT_FOND_MARGE_DB = 4.0      # un cliquet de fond (« sous les mots ») reste au moins ça sous la voix
WM.MOT_CREUX_MAX_DB = 12.0    # creux maximal de la somme des bruitages sur un mot (8 dB par défaut)
FONDU_COUPE_PLAN_IMAGES = 6
LEITMOTIV = ()                 # pas de leitmotiv sonore dans cette vidéo
GRONDE_CHEVAUCHE_IMAGES = 24   # cascade_gronde démarre ce nombre d'images avant la fin de cascade_grondement (S10)
PX.MUSIQUE_CORR_MAX = (-9.0, 4.0)   # la musique peut descendre plus bas sous la voix

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "gibraltar"
SORTIE_OUT = PROJET / "out" / "blocs" / "gibraltar" / "mix"
TMP = SORTIE_OUT / "tmp"

# --- on pointe le moteur sur les fichiers de la vidéo 8 ---
PX.SRC, PX.SORTIE_OUT, PX.TMP = SRC, SORTIE_OUT, TMP
PX.CUES_JSON = TMP / "cues_mix.json"
PX.MIX_PUBLIC = PUBLIC / "blocs" / "gibraltar" / "mix.wav"
PX.MIX_OUT = SORTIE_OUT / "mix.wav"
PX.RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PX.SON_DIR = "blocs/gibraltar/son"
PX.MUSIQUE_DB, PX.BUS_AMBIANCES_DB, PX.BUS_BRUITAGES_DB = MUSIQUE_DB, BUS_AMBIANCES_DB, BUS_BRUITAGES_DB
PX.BRUITAGES_LONGS = {"whoosh_recul", "whoosh_dezoom", "tics_roulement_court", "blocs_mur_rafale", "fissures_courent", "eau_monte", "cascade_grondement", "roche_effondre"}
PX.est_clac = lambda nom: nom in LEITMOTIV
PX._CACHE.clear()


# =====================================================================================================
# Repères (esbuild + node)
# =====================================================================================================
TS_EXTRACTION = """import { CHAPITRES, DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX } from '%(src)s/blocs/gibraltar/timing';
import { CUES_FIN, FIN_DUREE, FIN_IMPACT, calageVoixFin } from '%(src)s/blocs/marque/FinDeVideo';
import { CUES_C1 } from '%(src)s/blocs/gibraltar/chapitres/C1';
import { CUES_C2 } from '%(src)s/blocs/gibraltar/chapitres/C2';
import { CUES_C3 } from '%(src)s/blocs/gibraltar/chapitres/C3';
import { CUES_C4 } from '%(src)s/blocs/gibraltar/chapitres/C4';

const cues = [
  ...CUES_C1.map((c) => ({ ...c, chap: 'C1' })),
  ...CUES_C2.map((c) => ({ ...c, chap: 'C2' })),
  ...CUES_C3.map((c) => ({ ...c, chap: 'C3' })),
  ...CUES_C4.map((c) => ({ ...c, chap: 'C4' })),
];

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
  fin: { from: FIN_MARQUE.from, to: FIN_MARQUE.to, duree: FIN_DUREE, impact: FIN_IMPACT, cues: CUES_FIN, voix: calageVoixFin(2) },
};

process.stdout.write('\\n@@JSON_DEBUT@@' + JSON.stringify(sortie) + '@@JSON_FIN@@\\n');
"""


def extraire_cues(utiliser_cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    if utiliser_cache and PX.CUES_JSON.exists():
        print("repères : cache", PX.CUES_JSON)
        return json.loads(PX.CUES_JSON.read_text(encoding="utf-8"))
    ts = TMP / "cues_mix.ts"
    ts.write_text(TS_EXTRACTION % {"src": (PROJET / "src").as_posix()}, encoding="utf-8")
    bundle = TMP / "cues_mix.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ts), "--bundle", "--platform=node", "--format=cjs", f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "webp", "svg", "wav", "mp3", "woff", "woff2", "ttf", "glb", "hdr")]
    print("repères : esbuild ...")
    r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    if r.returncode != 0:
        raise RuntimeError("esbuild a échoué (un chapitre ne compile pas ?) : " + (r.stderr or r.stdout)[-1500:])
    r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=300)
    m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
    if not m:
        raise RuntimeError("node n'a pas imprimé le JSON des repères : " + (r.stderr or r.stdout)[-1500:])
    data = json.loads(m.group(1))
    PX.CUES_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return data


def coupe_fin(p: PX.Piste, image: int, images: int) -> str:
    n = image * SPF - p.debut
    if n <= 0 or n >= len(p.donnees):
        return f"(coupe image {image} hors du son : rien à faire)"
    d = p.donnees[:n].copy()
    nf = min(n, images * SPF)
    d[n - nf:] *= fondu_cos(nf, False)[:, None]
    p.donnees = d
    return f"coupé à l'image {image} (fondu {images} images)"


def sortie_progressive(p: PX.Piste, a: int, b: int) -> str:
    """Fondu de sortie de l'image `a` à l'image `b`, puis plus rien."""
    ka, kb = a * SPF - p.debut, b * SPF - p.debut
    if kb <= 0 or ka >= len(p.donnees):
        return f"(fondu {a}-{b} hors du son : rien à faire)"
    ka, kb = max(0, ka), min(len(p.donnees), kb)
    d = p.donnees[:kb].copy()
    d[ka:] *= fondu_cos(kb - ka, False)[:, None]
    p.donnees = d
    return f"fondu de sortie de l'image {a} à {b}, puis coupé"


class Contexte(PX.Contexte):
    def fin_boucle(self, cue: dict):
        if cue["son"] == "legende_ambiance":
            m = re.search(r"image (\d+)", cue.get("note") or "")
            if m:
                return int(m.group(1)), "retour de la lumière (note du chapitre)"
        return super().fin_boucle(cue)


DOUBLON_IMAGES = 3


def retirer_doublons_meme_son(data: dict) -> list:
    """Même son à moins de DOUBLON_IMAGES images d'écart : on garde le premier (les `_coupe_musique` ne comptent pas)."""
    sortis, vus = [], {}
    for c in sorted(data["cues"], key=lambda c: c["image"]):
        if c["son"].startswith("_"):
            continue
        a = vus.get(c["son"])
        if a is not None and c["image"] - a["image"] < DOUBLON_IMAGES:
            data["cues"].remove(c)
            sortis.append(f"{c['id']} retiré (doublon de {a['id']} : {c['son']} à {c['image'] - a['image']} image(s))")
        else:
            vus[c["son"]] = c
    return sortis


_rendre_origine = WM._rendre_origine      # moteur d'origine (wombat_mix a posé ses propres règles en l'important)


def rendre(cue: dict, X: Contexte):
    cue = dict(cue)
    p = _rendre_origine(cue, X)
    if p is None:
        return None
    if p.leit and not p.avant and p.gain_db > PREMIER_PLAN_DB:
        p.avant = True
        p.note += "; premier plan (creux autour)"
    return p


PX.rendre = rendre

_marge_origine = WM._marge_origine


def marge_masquage(p, facteur, ev_db, N):
    """Les tampons tombent volontairement sur un mot (« 1995 »…) : anti-masquage limité."""
    m, k = _marge_origine(p, facteur, ev_db, N)
    if p.son in ("tampon_claque", "tampon_eau"):
        m = max(m, PX.MASQUE_MARGE_DB - TAMPON_ATT_MAX_DB)
    return m, k


PX.marge_masquage = marge_masquage


def mesure_leitmotiv(M: dict, somme_pre: np.ndarray, y: np.ndarray, g: float) -> list:
    """Comme PX.mesure_clacs, mais sans planter pour un cliquet posé dans la première seconde (fenêtres bornées au fichier)."""
    res = []
    N = len(y)
    for p in M["pistes"]:
        if not p.leit:
            continue
        t = p.image * SPF + int(0.011 * SR)
        a, b = t, min(N, t + int(0.12 * SR))
        if b - a < 16:
            continue
        sans = somme_pre.copy()
        PX.poser(sans, PX.Piste(p.cue_id, p.son, "x", p.debut, -p.donnees, 0, "", p.image))
        hp = lambda x: PX.filtre(x[max(0, a - 2400): b], PX.biquad("hp", 400, q=0.707))[-(b - a):]
        e1 = float(np.mean(hp(somme_pre) ** 2) + 1e-14)
        e0 = float(np.mean(hp(sans) ** 2) + 1e-14)
        pic = db(np.abs(y[max(0, a - 800): b]).max())
        pv = db(np.abs(M["voix"][max(0, a - SR): min(N, a + SR)] * g).max() + 1e-9)
        res.append({"id": p.cue_id, "image": p.image, "avant": p.avant, "releve_db": 10 * np.log10(e1 / e0), "crete_dbfs": pic,
                    "crete_voix_proche_dbfs": pv, "gain_db": p.gain_db})
    return res


def leitmotiv_sous_la_voix(M: dict) -> list:
    """Le leitmotiv échappe à l'anti-masquage du moteur : on l'applique ici. Premier plan : marge LEIT_MARGE_DB, baisse plafonnée
    à LEIT_ATT_MAX_DB (sinon il disparaît) ; fond (« sous les mots ») : marge LEIT_FOND_MARGE_DB, baisse plafonnée à 12 dB.
    Les bus et la piste sont corrigés ; retourne le journal."""
    N = M["N"]
    ev_db = 10 * np.log10(PX.energie_trames(PX.bande(M["voix"]) ** 2) + 1e-14)
    log = []
    for p in M["pistes"]:
        if not p.leit:
            continue
        marge, plafond = (LEIT_MARGE_DB, LEIT_ATT_MAX_DB) if p.avant else (LEIT_FOND_MARGE_DB, PX.MASQUE_ATT_MAX_DB)
        m, k = PX.marge_masquage(p, None, ev_db, N)
        if m >= marge:
            continue
        att = min(plafond, marge - m)
        PX.poser(M["sfx"], PX.Piste(p.cue_id, p.son, "x", p.debut, p.donnees * (lin(-att) - 1.0), 0, "", p.image))
        p.donnees = p.donnees * lin(-att)
        p.gain_db -= att
        p.note += f"; BAISSÉ de {att:.1f} dB sous la voix (leitmotiv : écart voix-son {m:.1f} dB vers {k * PX.HOP / SR:.2f} s)"
        log.append(f"{p.cue_id:22s} {p.son:18s} {'premier plan' if p.avant else 'fond'}  écart voix-son {m:5.1f} dB vers {k * PX.HOP / SR:.2f} s -> -{att:.1f} dB")
    return log


def musique_sous_la_voix(M: dict) -> list:
    """Filet de sécurité : là où la musique (qui suit la voix phrase par phrase) passe à moins de MUSIQUE_MARGE_MIN_DB de la voix
    (accord final posé sur un mot, par exemple), creux local de la musique, lissé. Retourne le journal."""
    N = M["N"]
    ev = 10 * np.log10(PX.energie_trames(PX.bande(M["voix"]) ** 2) + 1e-14)
    em = 10 * np.log10(PX.energie_trames(PX.bande(M["mus"]) ** 2) + 1e-14)
    k = min(len(ev), len(em))
    ecart = ev[:k] - em[:k]
    actif = ev[:k] > PX.VOIX_ACTIVE_DB
    att = np.where(actif, np.clip(MUSIQUE_MARGE_MIN_DB - ecart, 0.0, MUSIQUE_ATT_MAX_DB), 0.0)
    if not (att > 0).any():
        return []
    att = np.maximum.reduce([np.roll(att, d) for d in (-2, -1, 0, 1, 2)])          # on élargit le creux de ±100 ms
    centres = (np.arange(k) * PX.HOP + PX.WIN // 2) / SR
    courbe = np.interp(np.arange(N) / SR, centres, att)
    w = int(0.08 * SR)
    courbe = np.convolve(courbe, np.ones(w) / w, mode="same")
    M["mus"] = M["mus"] * (10 ** (-courbe / 20))[:, None]
    log, i = [], 0
    while i < k:
        if att[i] > 0:
            j = i
            while j < k and att[j] > 0:
                j += 1
            log.append(f"{i * PX.HOP / SR:.2f}-{j * PX.HOP / SR:.2f} s : creux de musique jusqu'à -{att[i:j].max():.1f} dB (écart voix-musique {np.where(actif, ecart, np.inf)[i:j].min():.1f} dB)")
            i = j
        else:
            i += 1
    return log


def voix_vs_musique(M: dict) -> tuple:
    """Trames de 100 ms où la voix parle : plus petit écart voix - musique (bande 300-3400 Hz) et nombre de trames où la musique la dépasse."""
    ev = 10 * np.log10(PX.energie_trames(PX.bande(M["voix"]) ** 2) + 1e-14)
    em = 10 * np.log10(PX.energie_trames(PX.bande(M["mus"]) ** 2) + 1e-14)
    k = min(len(ev), len(em))
    actif = ev[:k] > PX.VOIX_ACTIVE_DB
    ecart = (ev[:k] - em[:k])[actif]
    i = int(np.argmin(ecart))
    t = np.arange(k)[actif][i] * PX.HOP / SR
    return float(ecart[i]), float(t), int((ecart < 0).sum()), int(actif.sum())


def trous_silencieux(M: dict, seuil_db: float = -60.0, duree_s: float = 0.8) -> list:
    """Trous de plus de `duree_s` sans aucun son hors voix (musique, ambiances, bruitages, fin de marque)."""
    hors = M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    x = hors.mean(axis=1)
    h = int(0.05 * SR)
    nb = len(x) // h
    e = 10 * np.log10((x[:nb * h].reshape(nb, h) ** 2).mean(axis=1) + 1e-14)
    muet = e < seuil_db
    out, debut = [], None
    for i, m in enumerate(list(muet) + [False]):
        if m and debut is None:
            debut = i
        if not m and debut is not None:
            if (i - debut) * 0.05 > duree_s:
                out.append((debut * 0.05, i * 0.05))
            debut = None
    return out


def ecart_voix_reste(M: dict) -> list:
    """Par phrase : niveau RMS (bande parole) de la voix moins celui de la musique seule, puis de tout le reste, en dB."""
    reste = M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    out = []
    for l in M["lignes"]:
        a = l["from"] * SPF
        b = min(M["N"], a + len(l["y"]))
        ev = float(np.mean(PX.bande(M["voix"][a:b]) ** 2) + 1e-14)
        es = float(np.mean(PX.bande(reste[a:b]) ** 2) + 1e-14)
        em = float(np.mean(PX.bande(M["mus"][a:b]) ** 2) + 1e-14)
        out.append((l["id"], 10 * np.log10(ev / em), 10 * np.log10(ev / es)))
    return out


def sons_introuvables(data: dict, catalogue: dict) -> list:
    """Repères dont le `son` n'est pas dans sons.json (ou dont le fichier manque), hors `_coupe_musique` (repère sans fichier)."""
    out = []
    for c in data["cues"]:
        nom = c["son"]
        if nom == "_coupe_musique":
            continue
        info = catalogue.get(nom)
        if info is None or nom.startswith("_") or not (PUBLIC / info["fichier"]).exists():
            out.append(f"{c['id']} -> {nom}")
    return out


def chaine_gronde(data: dict, catalogue: dict) -> None:
    """S10 : cascade_gronde (boucle) s'enchaîne après cascade_grondement (le chapitre ne la pose pas, il l'indique en note).
    Si le chapitre a déjà posé un cascade_gronde dans S10, on n'ajoute rien."""
    s10 = next(s for s in data["shots"] if s["id"] == "S10")
    gr = [c for c in data["cues"] if c["son"] == "cascade_grondement" and s10["from"] <= c["image"] < s10["to"]]
    if not gr or any(c["son"] == "cascade_gronde" and s10["from"] <= c["image"] < s10["to"] for c in data["cues"]):
        return
    debut = gr[0]["image"] + round(catalogue["cascade_grondement"]["duree_s"] * FPS) - GRONDE_CHEVAUCHE_IMAGES
    if debut >= s10["to"]:
        return
    data["cues"].append({"id": "mix_s10_gronde", "image": debut, "son": "cascade_gronde", "gain_db": catalogue["cascade_gronde"]["gain_db_conseille"] + 3.0,
                         "note": "enchaîné après cascade_grondement (ajouté par le mixage)", "chap": "C3"})


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="store_true")
    args = ap.parse_args()
    catalogue = json.loads((SRC / "sons.json").read_text(encoding="utf-8"))
    data = copy.deepcopy(extraire_cues(args.cache))
    chaine_gronde(data, catalogue)
    manquants = sons_introuvables(data, catalogue)
    print("sons introuvables dans sons.json :", manquants or "aucun")
    WM.WHOOSH_DOUBLON_IMAGES = WHOOSH_DOUBLON_IMAGES
    for t in retirer_doublons_meme_son(data):
        PX.avert(t)
        print("doublon :", t)
    for s in WM.retirer_doublons_whoosh(data, catalogue):
        PX.avert(s)
    X = Contexte(data, catalogue)
    print(f"{len(data['cues'])} repères, {len(data['voix'])} phrases, {X.duration} images ({X.duration / FPS:.3f} s), fin de marque {X.fin_from}")
    M = PX.construire(X)
    for p in M["pistes"]:
        if p.bus == "amb" or len(p.donnees) == 0:
            continue
        b = p.fin / SPF
        pl = X.plan_de(int(p.image))
        if b > pl["to"] + 1 and pl["to"] < X.fin_from and not p.son.startswith("whoosh_coupe"):   # la queue d'un whoosh de coupe est voulue
            PX.avert(f"{p.cue_id} ({p.son}) déborde de {pl['id']} sur le plan suivant : jusqu'à l'image {b:.0f} (plan fini à {pl['to']})")
    leit_log = leitmotiv_sous_la_voix(M)
    for l in leit_log:
        print("  leitmotiv baissé :", l)
    WM.creux_sur_mots(M)
    mus_log = musique_sous_la_voix(M)
    for l in mus_log:
        print("  musique :", l)
    vm = voix_vs_musique(M)
    print(f"voix - musique (trames où la voix parle) : min {vm[0]:.1f} dB vers {vm[1]:.2f} s ; musique au-dessus de la voix sur {vm[2]} trames / {vm[3]}")
    somme = M["voix"] + M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    print("master ...")
    y, info = master(somme)
    g = lin(info["gain_master_db"])
    ecrire_wav16(PX.MIX_PUBLIC, y)
    PX.MIX_OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(PX.MIX_PUBLIC, PX.MIX_OUT)
    ecrit = lire_wav(PX.MIX_PUBLIC)
    ff = mesure_ffmpeg(PX.MIX_PUBLIC)
    brut = wavfile.read(str(PX.MIX_PUBLIC))[1]
    extra = {
        "I_int": lufs_integre(ecrit), "TP_int": crete_vraie_db(ecrit),
        "nb_sat": int(((brut == 32767) | (brut == -32768)).sum()),
        "bus_I": {k: lufs_integre(M[k]) for k in ("voix", "mus", "amb", "sfxd", "sfx", "fin")},
        "phrases": PX.mesures_phrases(M, X, ecrit, g),
        "clacs": mesure_leitmotiv(M, somme, ecrit, g),
        "fin_db": db(np.sqrt((ecrit[-2400:] ** 2).mean())), "debut_db": db(np.sqrt((ecrit[:2400] ** 2).mean())),
        "dernier": float(ecrit[-1].mean()),
    }
    PX.rapport(PX.RAPPORT, X, M, info, ff, extra)
    ev = ecart_voix_reste(M)
    trous = trous_silencieux(M)
    t = PX.RAPPORT.read_text(encoding="utf-8").replace("« les castors parachutés » — généré par audio/parachute_mix.py",
                                                       "« les gibraltar et leurs 4 000 pyramides » — généré par audio/gibraltar_mix.py")
    t += "\n\nDEUXIÈME PASSE (creux de la somme des bruitages sur un mot, voix/son < 4 dB)\n" + "\n".join("  " + c for c in WM.CREUX_LOG)
    t += "\n\nMOTS LES MOINS DÉGAGÉS PAR LES BRUITAGES/AMBIANCES SEULS (voix/son dB, hors musique et hors leitmotiv de premier plan)\n"
    t += "\n".join(f"  « {m} » img {i} : {d:.1f} dB" for d, m, i in WM.mots_masques(M))
    t += "\n\nÉCART VOIX - MUSIQUE SEULE / VOIX - RESTE PAR PHRASE, bande 300-3400 Hz (dB)\n" + "\n".join(f"  {i} : {a:.1f} / {b:.1f}" for i, a, b in ev)
    t += "\n\nTROUS SANS SON HORS VOIX (> 0,8 s)\n" + ("\n".join(f"  {a:.2f} s -> {b:.2f} s" for a, b in trous) or "  aucun")
    t += "\n\nSONS INTROUVABLES DANS sons.json (repères ignorés)\n" + ("\n".join("  " + m for m in manquants) or "  aucun")
    PX.RAPPORT.write_text(t, encoding="utf-8")
    print("écart voix - musique / voix - reste par phrase :", ", ".join(f"{i} {a:.1f}/{b:.1f}" for i, a, b in ev))
    print("trous > 0,8 s sans son hors voix :", trous or "aucun")
    print(f"mix : {ff['I']:.2f} LUFS, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU, durée {len(ecrit) / SR:.3f} s "
          f"({len(ecrit)} échantillons, attendu {X.duration * SPF}), échantillons saturés {extra['nb_sat']}")
    print("fichier :", PX.MIX_PUBLIC)
    print("rapport :", PX.RAPPORT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
