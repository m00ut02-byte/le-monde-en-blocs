#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 14 « comment quatre murs deviennent une maison » (DURATION images, 30 i/s, 48 kHz stéréo).

Relancer (depuis la racine du projet) :
    python audio/maison_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/maison_mix.py --cache    # réutilise les repères du dernier passage

Quand le minutage ou les repères changent :
    python audio/maison_sons.py --seulement musique ; python audio/maison_mix.py
    (ATTENTION : maison_sons.py retombe SILENCIEUSEMENT sur out/blocs/maison/mix_tmp/cues_sons.json, un minutage périmé, quand esbuild
    échoue : relire sa sortie pour une ligne « !! minutage : extraction impossible » ; ce mixage vérifie la durée de la musique.)

Sorties : public/blocs/maison/mix.wav (+ copie out/blocs/maison/mix/mix.wav), rapport out/blocs/maison/mix/mix_rapport.txt.
Entrées : voix L01..L15 posées à VOIX[i].from ; musique et bruitages lus via src/blocs/maison/sons.json ; repères CUES_C1..CUES_C4
(lus à l'exécution dans les chapitres) + CUES_FIN ; « À demain ! » = public/blocs/marque/voix.
Importe audio/parachute_mix.py, audio/wombat_mix.py, audio/pyramide_mix.py (moteur) : ne renommer aucun des trois.

Règles propres à cette vidéo
  * LEITMOTIV = le « clac » de la pièce qui se pose (clac_a/b/c, catalogue : categorie « leitmotiv ») : premier plan (creux de musique
    autour, jamais au-dessus de la voix dans 300-3400 Hz), comme les blocs_clac de la vidéo 10.
  * fins de boucles et fondus : lus dans la `note` de chaque repère (« jusqu'à l'image N », « (image N) », « jusqu'à N », « fondu de N
    images ») ; à défaut, fin du plan où la boucle commence. Boucles à niveau variable : vent_hiver −4 dB pendant S11 (« −24 dB sous
    la laine »), poele_crepite −6 dB pendant S12 (« −22 dB en S12 »). pluie_herbe s'éteint en fondu de l'entrée de pluie_cesse à la
    fin de S09 (« relayée par pluie_cesse »).
  * doublons : même son à moins de 3 images -> le premier ; deux whoosh de coupe dont les arrivées sont à moins de 6 images -> le
    dernier ; deux pop_etiquette (a/b/c) à moins de 12 images -> le premier (plaque posée une seule fois).
  * ambiances = gain de catalogue (−20 à −23 dB) + BUS_AMBIANCES_DB (+4, comme Gibraltar) puis ducking de 9 dB sous la voix : bus ≈ −35 LUFS
    pour une voix à −16,7 LUFS. Strictement le conseillé : BUS_AMBIANCES_DB = 0.0.
  * bruitages coupés en fondu à la coupe de leur plan quand leur queue déborde de plus de 15 images et sonne encore (hors whoosh de coupe
    et habillage) ; clac jamais plus haut que la crête de la voix − 1 dB ; la voix n'est jamais creusée autour d'un clac.
  * repère `_coupe_musique` : fondu de 6 images qui finit sur FIN_MARQUE.from. master : −14 LUFS, ≤ −1 dBTP.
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

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "maison"
SORTIE_OUT = PROJET / "out" / "blocs" / "maison" / "mix"
TMP = SORTIE_OUT / "tmp"

# =====================================================================================================
# Réglages propres à cette vidéo
# =====================================================================================================
_CAT = json.loads((SRC / "sons.json").read_text(encoding="utf-8"))
MUSIQUE_DB = float(_CAT["musique"]["gain_db_conseille"])    # gain conseillé du catalogue (relu à chaque passage)
BUS_AMBIANCES_DB = 4.0        # réglage de bus des ambiances (comme Gibraltar) : gain de catalogue (−20 à −23 dB) + 4 ; 0.0 = strictement le conseillé (bus ≈ 4 dB plus bas)
BUS_BRUITAGES_DB = -3.0
WHOOSH_DOUBLON_IMAGES = 6
POP_DOUBLON_IMAGES = 12
DOUBLON_IMAGES = 3
PREMIER_PLAN_DB = -6.0        # un clac joué à plus que ça est « de premier plan » (creux autour)
MUSIQUE_MARGE_MIN_DB = 4.0    # la musique reste au moins ça sous la voix (bande 300-3400 Hz, trames de 100 ms où la voix parle) ...
MUSIQUE_ATT_MAX_DB = 9.0      # ... en descendant d'au plus ça (creux lissé sur ~0,25 s)
LEIT_MARGE_DB = 0.0           # un clac de premier plan ne dépasse jamais la voix (bande 300-3400 Hz, trames de 100 ms) ...
LEIT_ATT_MAX_DB = 14.0        # ... en le baissant d'au plus ça (sinon le leitmotiv disparaît)
LEIT_FOND_MARGE_DB = 4.0      # un clac de fond (« sous les mots ») reste au moins ça sous la voix
WM.MOT_CREUX_MAX_DB = 12.0    # creux maximal de la somme des bruitages sur un mot (8 dB par défaut)
LEITMOTIV = ("clac_a", "clac_b", "clac_c")
LEIT_CRETE_REL_VOIX_DB = -1.0 # la crête d'un clac reste au moins ça sous la crête de la voix (locale, sinon globale si la voix se tait) : « aucun bruitage plus fort que la voix »
PX.CLAC_VOIX_CREUX_DB = 0.0   # la voix n'est jamais creusée autour d'un clac (elle reste devant)
DEBORDE_MIN_IMAGES = 15       # un bruitage qui déborde de son plan de plus que ça ...
DEBORDE_NIVEAU_MAX_DB = -24.0 # ... et qui sonne encore à plus de −24 dB de sa crête à la coupe est coupé en fondu à la coupe (hors whoosh de coupe et habillage)
BOUCLE_FONDU_DEFAUT_S = 0.20  # fondu de sortie d'une boucle qui n'en précise pas (6 images)
RAMPE_CREUX_IMAGES = 8        # rampes d'un changement de niveau en cours de boucle
PX.MUSIQUE_CORR_MAX = (-9.0, 4.0)   # la musique peut descendre plus bas sous la voix

# --- on pointe le moteur sur les fichiers de la vidéo 14 ---
PX.SRC, PX.SORTIE_OUT, PX.TMP = SRC, SORTIE_OUT, TMP
PX.CUES_JSON = TMP / "cues_mix.json"
PX.MIX_PUBLIC = PUBLIC / "blocs" / "maison" / "mix.wav"
PX.MIX_OUT = SORTIE_OUT / "mix.wav"
PX.RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PX.SON_DIR = "blocs/maison/son"
PX.MUSIQUE_DB, PX.BUS_AMBIANCES_DB, PX.BUS_BRUITAGES_DB = MUSIQUE_DB, BUS_AMBIANCES_DB, BUS_BRUITAGES_DB
PX.BOUCLE_FONDU_SORTIE_S = BOUCLE_FONDU_DEFAUT_S
PX.BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement_court", "briques_rafale", "tuiles_rafale", "terre_pelletees", "beton_coule", "laine_remplit"}
PX.est_clac = lambda nom: nom in LEITMOTIV
PX._CACHE.clear()


# =====================================================================================================
# Repères (esbuild + node)
# =====================================================================================================
TS_EXTRACTION = """import { CHAPITRES, DURATION, FIN_MARQUE, FPS, GAP_MIN, SHOTS, VOIX } from '%(src)s/blocs/maison/timing';
import { CUES_FIN, FIN_DUREE, FIN_IMPACT, calageVoixFin } from '%(src)s/blocs/marque/FinDeVideo';
import { CUES_C1 } from '%(src)s/blocs/maison/chapitres/C1';
import { CUES_C2 } from '%(src)s/blocs/maison/chapitres/C2';
import { CUES_C3 } from '%(src)s/blocs/maison/chapitres/C3';
import { CUES_C4 } from '%(src)s/blocs/maison/chapitres/C4';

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


# =====================================================================================================
# Coupes, fondus, niveaux en cours de boucle
# =====================================================================================================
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


def fondu_final(p: PX.Piste, images: int) -> str:
    """Fondu de sortie sur les `images` dernières images du son (la note du chapitre le demande)."""
    n = len(p.donnees)
    nf = min(n, images * SPF)
    if nf <= int(PX.BOUCLE_FONDU_SORTIE_S * SR):
        return ""
    d = p.donnees.copy()
    d[n - nf:] *= fondu_cos(nf, False)[:, None]
    p.donnees = d
    return f"fondu de sortie de {images} images (note du chapitre)"


def niveau_entre(p: PX.Piste, a: int, b: int, delta_db: float, rampe_images: int = RAMPE_CREUX_IMAGES) -> str:
    """Change le niveau de la piste de `delta_db` entre les images a et b (rampes en cosinus surélevé)."""
    n = len(p.donnees)
    ka, kb = max(0, a * SPF - p.debut), min(n, b * SPF - p.debut)
    if kb <= ka:
        return f"(niveau {delta_db:+.0f} dB images {a}-{b} hors du son : rien à faire)"
    f = np.ones(n)
    bas = lin(delta_db)
    r = rampe_images * SPF
    f[ka:kb] = bas
    r1, r2 = min(r, ka), min(r, n - kb)
    if r1 > 0:
        f[ka - r1:ka] = 1 - (1 - bas) * (0.5 - 0.5 * np.cos(np.pi * np.arange(r1) / r1))
    if r2 > 0:
        f[kb:kb + r2] = bas + (1 - bas) * (0.5 - 0.5 * np.cos(np.pi * np.arange(r2) / r2))
    p.donnees = p.donnees * f[:, None]
    return f"{delta_db:+.0f} dB de l'image {a} à {b}"


def coupe_au_plan(p: PX.Piste, X) -> str:
    """Un bruitage dont la queue déborde de plus de DEBORDE_MIN_IMAGES images sur le plan suivant et sonne encore fort à la coupe
    (béton qui coule pendant l'humidité, pluie qui cesse pendant la nuit d'hiver…) : fondu de 8 images centré sur la coupe, puis plus rien."""
    if p.bus not in ("sfx", "sfxd") or p.leit:
        return ""
    info = X.catalogue.get(p.son, {})
    if info.get("categorie") == "habillage" or p.son.startswith("whoosh_coupe") or p.son == "whoosh_recul":
        return ""
    pl = X.plan_de(int(p.image) + 10)           # un son qui démarre dans les 10 dernières images d'un plan appartient au suivant
    fin = int(pl["to"])
    if fin >= X.fin_from or p.fin / SPF - fin < DEBORDE_MIN_IMAGES:
        return ""
    k = fin * SPF - p.debut
    if k <= 0 or k >= len(p.donnees):
        return ""
    mono = np.abs(p.donnees).mean(axis=1)
    h = int(0.1 * SR)
    pic = max(float(np.sqrt(np.mean(mono[i:i + h] ** 2))) for i in range(0, len(mono) - h, h // 2))
    niv = float(np.sqrt(np.mean(mono[k:k + h] ** 2)))
    rel = db(niv + 1e-12) - db(pic + 1e-12)
    if rel < DEBORDE_NIVEAU_MAX_DB:
        return ""
    deborde = p.fin / SPF - fin
    a, b = max(0, k - 3 * SPF), min(len(p.donnees), k + 5 * SPF)
    d = p.donnees[:b].copy()
    d[a:b] *= fondu_cos(b - a, False)[:, None]
    p.donnees = d
    return f"coupé en fondu à la coupe du plan {pl['id']} (image {fin}) : la queue (encore à {rel:.0f} dB de la crête) débordait de {deborde:.0f} images"


class Contexte(PX.Contexte):
    def fin_boucle(self, cue: dict):
        """Fin d'une boucle lue dans la `note` du repère, sinon fin du plan où elle commence."""
        note = cue.get("note") or ""
        m = re.search(r"jusqu['’]à (?:l['’]image )?(\d+)", note) or re.search(r"image (\d+)\)", note) or re.search(r"image (\d+)", note)
        if m:
            fin = int(m.group(1))
            if fin > int(cue["image"]):
                return min(fin, self.fin_from), "fin donnée par la note du chapitre"
        return super().fin_boucle(cue)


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


def retirer_doublons_pop(data: dict, catalogue: dict) -> list:
    """Deux pop_etiquette (a, b ou c) dont les « pop » tombent à moins de POP_DOUBLON_IMAGES images : on garde le premier."""
    def pop(c):
        return c["image"] + int(round(catalogue[c["son"]].get("repere_s", {}).get("pop", 0.0) * FPS))
    pops = sorted([c for c in data["cues"] if c["son"].startswith("pop_etiquette")], key=pop)
    sortis = []
    for a, b in zip(pops, pops[1:]):
        if pop(b) - pop(a) < POP_DOUBLON_IMAGES and b in data["cues"]:
            data["cues"].remove(b)
            sortis.append(f"{b['id']} retiré (doublon de {a['id']} : pops aux images {pop(a)} / {pop(b)})")
    return sortis


COUPES_PLAN: list = []
_rendre_origine = WM._rendre_origine      # moteur d'origine (wombat_mix a posé ses propres règles en l'important)


def rendre(cue: dict, X: Contexte):
    cue = dict(cue)
    p = _rendre_origine(cue, X)
    if p is None:
        return None
    if p.leit and not p.avant and p.gain_db > PREMIER_PLAN_DB:
        p.avant = True
        p.note += "; premier plan (creux autour)"
    note = cue.get("note") or ""
    i, S = cue["id"], X.shots
    if p.bus == "amb":
        m = re.search(r"fondu (?:de )?(\d+) images", note)
        if m:
            t = fondu_final(p, int(m.group(1)))
            if t:
                p.note += "; " + t
    if i == "c3_s10_vent":
        p.note += "; " + niveau_entre(p, int(S["S11"]["from"]), int(S["S11"]["to"]), -4.0)       # « −24 dB pendant S11 sous la laine »
    elif i == "c3_s10_crepite":
        p.note += "; " + niveau_entre(p, int(S["S12"]["from"]), int(S["S12"]["to"]), -6.0)       # « −22 dB en S12 (jour) »
    elif i == "c2_pluie":
        cesse = X.cues.get("c2_pluie_cesse")
        if cesse:
            p.note += "; " + sortie_progressive(p, int(cesse["image"]), int(S["S09"]["to"]))      # « relayée par pluie_cesse »
    t = coupe_au_plan(p, X)
    if t:
        p.note += "; " + t
        COUPES_PLAN.append(f"{p.cue_id} ({p.son}) : {t}")
    return p


PX.rendre = rendre

def mesure_leitmotiv(M: dict, somme_pre: np.ndarray, y: np.ndarray, g: float) -> list:
    """Comme PX.mesure_clacs, mais sans planter pour un clac posé dans la première seconde (fenêtres bornées au fichier)."""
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
    # crête : jamais plus haute que la crête de la voix (locale ±0,4 s ; globale si la voix se tait à cet endroit) moins LEIT_CRETE_REL_VOIX_DB
    vmax = float(np.abs(M["voix"]).max())
    for p in M["pistes"]:
        if not p.leit or len(p.donnees) == 0:
            continue
        pic = float(np.abs(p.donnees).max())
        t = p.image * SPF
        v = float(np.abs(M["voix"][max(0, t - int(0.4 * SR)): t + int(0.4 * SR)]).max())
        ref = v if v > 0.25 * vmax else vmax
        exc = db(pic) - (db(ref) + LEIT_CRETE_REL_VOIX_DB)
        if exc > 0.05:
            PX.poser(M["sfx"], PX.Piste(p.cue_id, p.son, "x", p.debut, p.donnees * (lin(-exc) - 1.0), 0, "", p.image))
            p.donnees = p.donnees * lin(-exc)
            p.gain_db -= exc
            p.note += f"; BAISSÉ de {exc:.1f} dB (crête > crête de la voix {LEIT_CRETE_REL_VOIX_DB:+.0f} dB)"
            log.append(f"{p.cue_id:22s} {p.son:18s} crête au-dessus de la voix -> -{exc:.1f} dB")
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


def trous_mix_final(y: np.ndarray, seuil_db: float = -60.0, duree_s: float = 0.8) -> list:
    """Même contrôle sur le mix final (voix comprise)."""
    x = y.mean(axis=1) if y.ndim > 1 else y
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


def bruitages_vs_voix(M: dict) -> list:
    """Pour chaque repère de bruitage/ambiance : crête du son (après bus et ducking) moins la crête de la voix dans ±0,4 s (dB) ;
    si la voix ne parle pas dans cette fenêtre, par rapport à la crête de la voix sur toute la vidéo. Triés du plus fort au plus faible."""
    vmax = float(np.abs(M["voix"]).max())
    out = []
    for p in M["pistes"]:
        if len(p.donnees) == 0:
            continue
        fac = M["duck_fac"].get(p.bus)
        a, b = max(0, p.debut), min(M["N"], p.fin)
        if b <= a:
            continue
        seg = p.donnees[a - p.debut: b - p.debut]
        if fac is not None:
            seg = seg * fac[a:b, None]
        # fenêtres de 100 ms : crête du son vs crête de la voix autour
        h = int(0.1 * SR)
        pire = -200.0
        for k in range(0, len(seg), h):
            s = np.abs(seg[k:k + h]).max()
            if s < 1e-6:
                continue
            c = a + k
            v = np.abs(M["voix"][max(0, c - int(0.4 * SR)): c + h + int(0.4 * SR)]).max()
            ref = v if v > 0.25 * vmax else vmax          # voix qui parle vraiment à côté, sinon la crête globale de la voix
            pire = max(pire, db(s) - db(ref))
        out.append((pire, p.cue_id, p.son, p.bus, p.leit))
    return sorted(out, reverse=True)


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


def verifier_musique(data: dict) -> None:
    """La musique doit durer exactement DURATION images (sinon elle a été composée sur un minutage périmé)."""
    sr, x = wavfile.read(str(PUBLIC / "blocs" / "maison" / "son" / "musique.wav"))
    images = x.shape[0] / sr * FPS
    if abs(images - data["duration"]) > 0.5:
        PX.avert(f"MUSIQUE PÉRIMÉE : musique.wav = {images:.1f} images, la vidéo en compte {data['duration']} -> python audio/maison_sons.py --seulement musique")
    else:
        print(f"musique : {images:.1f} images = DURATION ({data['duration']}) : à jour")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="store_true")
    args = ap.parse_args()
    catalogue = json.loads((SRC / "sons.json").read_text(encoding="utf-8"))
    data = copy.deepcopy(extraire_cues(args.cache))
    verifier_musique(data)
    manquants = sons_introuvables(data, catalogue)
    print("sons introuvables dans sons.json :", manquants or "aucun")
    WM.WHOOSH_DOUBLON_IMAGES = WHOOSH_DOUBLON_IMAGES
    doublons = retirer_doublons_meme_son(data) + retirer_doublons_pop(data, catalogue) + WM.retirer_doublons_whoosh(data, catalogue)
    for t in doublons:
        PX.avert(t)
        print("doublon :", t)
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
    trous_f = trous_mix_final(ecrit)
    bv = bruitages_vs_voix(M)
    t = PX.RAPPORT.read_text(encoding="utf-8").replace("« les castors parachutés » — généré par audio/parachute_mix.py",
                                                       "« comment quatre murs deviennent une maison » — généré par audio/maison_mix.py")
    t = t.replace("LEITMOTIV « clac » (caisse_clac_*)", "LEITMOTIV « clac » (clac_a/b/c)")
    t += "\n\nDOUBLONS RETIRÉS\n" + ("\n".join("  " + d for d in doublons) or "  aucun")
    t += "\n\nBRUITAGES COUPÉS EN FONDU À LA COUPE DE LEUR PLAN (queue qui débordait)\n" + ("\n".join("  " + c for c in COUPES_PLAN) or "  aucun")
    t += "\n\nDEUXIÈME PASSE (creux de la somme des bruitages sur un mot, voix/son < 4 dB)\n" + "\n".join("  " + c for c in WM.CREUX_LOG)
    t += "\n\nMOTS LES MOINS DÉGAGÉS PAR LES BRUITAGES/AMBIANCES SEULS (voix/son dB, hors musique et hors leitmotiv de premier plan)\n"
    t += "\n".join(f"  « {m} » img {i} : {d:.1f} dB" for d, m, i in WM.mots_masques(M))
    t += "\n\nÉCART VOIX - MUSIQUE SEULE / VOIX - RESTE PAR PHRASE, bande 300-3400 Hz (dB)\n" + "\n".join(f"  {i} : {a:.1f} / {b:.1f}" for i, a, b in ev)
    t += "\n\nCRÊTE DU SON MOINS CRÊTE DE LA VOIX (±0,4 s ; dB ; pré-master ; < 0 = le son reste sous la voix) : les 12 plus forts\n"
    t += "\n".join(f"  {d:+6.1f}  {c:24s} {s:18s} {b}{' (leitmotiv)' if lt else ''}" for d, c, s, b, lt in bv[:12])
    t += "\n\nTROUS SANS SON HORS VOIX (> 0,8 s)\n" + ("\n".join(f"  {a:.2f} s -> {b:.2f} s" for a, b in trous) or "  aucun")
    t += "\n\nTROUS DANS LE MIX FINAL, VOIX COMPRISE (> 0,8 s sous -60 dBFS)\n" + ("\n".join(f"  {a:.2f} s -> {b:.2f} s" for a, b in trous_f) or "  aucun")
    t += "\n\nSONS INTROUVABLES DANS sons.json (repères ignorés)\n" + ("\n".join("  " + m for m in manquants) or "  aucun")
    PX.RAPPORT.write_text(t, encoding="utf-8")
    print("écart voix - musique / voix - reste par phrase :", ", ".join(f"{i} {a:.1f}/{b:.1f}" for i, a, b in ev))
    print("son le plus fort vs voix (dB, <0 = sous la voix) :", ", ".join(f"{c} {d:+.1f}" for d, c, s, b, lt in bv[:6]))
    print("trous > 0,8 s sans son hors voix :", trous or "aucun", "| dans le mix final :", trous_f or "aucun")
    print(f"mix : {ff['I']:.2f} LUFS, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU, durée {len(ecrit) / SR:.3f} s "
          f"({len(ecrit)} échantillons, attendu {X.duration * SPF}), échantillons saturés {extra['nb_sat']}")
    print("fichier :", PX.MIX_PUBLIC)
    print("rapport :", PX.RAPPORT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
