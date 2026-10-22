#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 4 « le wombat et ses cubes » (≈ 42,1 s, 30 i/s, 48 kHz stéréo).

Relancer :
    python audio/wombat_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/wombat_mix.py --cache    # réutilise les repères du dernier passage

Quand le minutage ou les repères changent :
    python audio/wombat_sons.py --seulement musique ; python audio/wombat_mix.py

Ce script IMPORTE audio/parachute_mix.py (moteur : voix, ducking, anti-masquage, boucles, fin de marque, master) et en
remplace les réglages et quelques règles propres à cette vidéo : ne pas renommer parachute_mix.py.

Règles propres à cette vidéo
  * LEITMOTIV = le « pop » du cube (`pop_a…d`) joué au premier plan : mêmes traitements que le « clac » de la vidéo 3 (gain du
    catalogue, saturation douce à crête égale, creux de musique/ambiances autour, jamais baissé par l'anti-masquage).
    `pop_rafale` n'est PAS un leitmotiv de premier plan : bruitage normal.
  * boucles : `ambiance_crepuscule` coupée à la fin de S02, `ambiance_nuit` à la fin de C2 (début de S05), `ambiance_aube`
    à la fin de marque ; fondu court.
  * coupures demandées par les chapitres : `pop_rafale` de S11 (c5_s11_rafale) fondu de 3 images au passage au premier plan
    (image 1163), `tube_allume` (c4_s07_tube_allume) entre en fondu à la coupe S06 → S07, `trottine_wombat` de S11 et tout ce
    qui dépasse la fin de marque : fondu de 6 images ; deux `whoosh_coupe_*` qui arrivent à moins de 6 images l'un de l'autre :
    on n'en garde qu'un (le dernier).
  * `tampon_rate` (grave, perd peu à la coupure de bande mais peu audible) : gain généreux (+TAMPON_EXTRA_DB sur le conseillé).
  * master : −14 LUFS intégrés, crête vraie ≤ −1 dBTP.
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
import pyramide_mix as PM  # noqa: E402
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
MUSIQUE_DB = 3.0
BUS_AMBIANCES_DB = 4.0
BUS_BRUITAGES_DB = -3.0
TAMPON_EXTRA_DB = 6.0
POP_FONDU_COUPE_IMAGES = 3
WHOOSH_DOUBLON_IMAGES = 6
TUBE_FONDU_ENTREE_S = 0.10
LEITMOTIV = ("pop_a", "pop_b", "pop_c", "pop_d")

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "wombat"
SORTIE_OUT = PROJET / "out" / "blocs" / "wombat"
TMP = SORTIE_OUT / "mix_tmp"

# --- on pointe le moteur de la vidéo 3 sur les fichiers de la vidéo 4 ---
PX.SRC, PX.SORTIE_OUT, PX.TMP = SRC, SORTIE_OUT, TMP
PX.CUES_JSON = TMP / "cues_mix.json"
PX.MIX_PUBLIC = PUBLIC / "blocs" / "wombat" / "mix.wav"
PX.MIX_OUT = SORTIE_OUT / "mix.wav"
PX.RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PX.SON_DIR = "blocs/wombat/son"
PX.MUSIQUE_DB, PX.BUS_AMBIANCES_DB, PX.BUS_BRUITAGES_DB = MUSIQUE_DB, BUS_AMBIANCES_DB, BUS_BRUITAGES_DB
PX.BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement", "applaudissements"}
PX.est_clac = lambda nom: nom in LEITMOTIV
PX._CACHE.clear()


# =====================================================================================================
# Repères
# =====================================================================================================
def extraire_cues(utiliser_cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    if utiliser_cache and PX.CUES_JSON.exists():
        print("repères : cache", PX.CUES_JSON)
        return json.loads(PX.CUES_JSON.read_text(encoding="utf-8"))
    bundle = TMP / "cues_mix.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "wombat_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
           f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "svg", "wav", "mp3", "woff", "woff2", "ttf")]
    print("repères : esbuild ...")
    r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    if r.returncode != 0:
        raise RuntimeError("esbuild a échoué : " + (r.stderr or r.stdout)[-1500:])
    r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=300)
    m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
    if not m:
        raise RuntimeError("node n'a pas imprimé le JSON des repères : " + (r.stderr or r.stdout)[-1500:])
    data = json.loads(m.group(1))
    PX.CUES_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return data


class Contexte(PX.Contexte):
    def fin_boucle(self, cue: dict):
        son = cue["son"]
        if son == "ambiance_crepuscule":
            return self.shots["S02"]["to"], "fin de S02"
        if son == "ambiance_nuit":
            return self.shots["S05"]["from"], "fin du chapitre C2 (début de S05)"
        if son == "ambiance_aube":
            return self.fin_from, "début de la fin de marque"
        return super().fin_boucle(cue)


def retirer_doublons_whoosh(data: dict, catalogue: dict) -> list[str]:
    """Deux whoosh de coupe qui arrivent à moins de WHOOSH_DOUBLON_IMAGES images l'un de l'autre : on garde le dernier."""
    def arrivee(c):
        return c["image"] + int(round(catalogue[c["son"]].get("repere_s", {}).get("arrivee", 0.0) * FPS))
    wh = sorted([c for c in data["cues"] if c["son"].startswith("whoosh_coupe")], key=arrivee)
    sortis = []
    for a, b in zip(wh, wh[1:]):
        if arrivee(b) - arrivee(a) < WHOOSH_DOUBLON_IMAGES and a in data["cues"]:
            data["cues"].remove(a)
            sortis.append(f"{a['id']} retiré (doublon avec {b['id']} : arrivées {arrivee(a)} / {arrivee(b)})")
    return sortis


# =====================================================================================================
# Règles de coupe par repère (appliquées après le rendu générique)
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


def entree_a(p: PX.Piste, image: int, fondu_s: float) -> str:
    k = image * SPF - p.debut
    if k <= 0:
        return ""
    d = p.donnees[k:].copy()
    nf = min(len(d), int(fondu_s * SR))
    d[:nf] *= fondu_cos(nf, True)[:, None]
    p.debut += k
    p.donnees = d
    return f"entre en fondu ({fondu_s:.2f} s) à l'image {image}"


_rendre_origine = PX.rendre
COUPES_REPORT: list[str] = []


def rendre(cue: dict, X: Contexte):
    cue = dict(cue)
    nom = cue["son"]
    cat = X.catalogue
    if nom == "tampon_rate" and nom in cat:
        # gain généreux : le plafond du catalogue est relevé pour ce son grave (le gain du repère est lu tel quel)
        cat[nom] = dict(cat[nom], gain_db_conseille=float(cat[nom]["gain_db_conseille"]) + TAMPON_EXTRA_DB)
        cue["gain_db"] = None
    p = _rendre_origine(cue, X)
    if p is None:
        return None
    if cue["id"] == "c5_s11_rafale":
        p.note += "; " + coupe_fin(p, int(X.shots["S11"]["from"]) + 57, POP_FONDU_COUPE_IMAGES)   # 1163 (premier plan)
    elif cue["id"] == "c4_s07_tube_allume":
        p.note += "; " + entree_a(p, int(X.shots["S07"]["from"]), TUBE_FONDU_ENTREE_S)
    elif cue["id"] == "c5_s10_applaudissements":
        p.note += "; " + coupe_fin(p, int(X.shots["S10"]["to"]), 6)
    return p


PX.rendre = rendre

_marge_origine = PX.marge_masquage
TAMPON_ATT_MAX_DB = 4.0


def marge_masquage(p, facteur, ev_db, N):
    """Le tampon « RATÉ » tombe exactement sur le mot « Raté » (voulu) : son anti-masquage est limité à TAMPON_ATT_MAX_DB."""
    m, k = _marge_origine(p, facteur, ev_db, N)
    if p.son == "tampon_rate":
        m = max(m, PX.MASQUE_MARGE_DB - TAMPON_ATT_MAX_DB)
    return m, k


PX.marge_masquage = marge_masquage


MOT_MARGE_DB = 4.0
MOT_CREUX_MAX_DB = 8.0
CREUX_RAMPE_S = 0.03
CREUX_LOG: list[str] = []


def creux_sur_mots(M: dict) -> None:
    """Deuxième passe : quand SEULE la somme de plusieurs bruitages/ambiances couvre un mot (voix/son < MOT_MARGE_DB dans
    300-3400 Hz), on creuse cette somme (jamais le pop de premier plan) sur la durée du mot, rampes de 30 ms."""
    N = M["N"]
    hors = np.zeros((N, 2))
    for p in M["pistes"]:
        if p.leit and p.avant:
            PX.poser(hors, p)
    r = int(CREUX_RAMPE_S * SR)
    for l in M["lignes"]:
        for m in l["mots"]:
            ma, mb = m["image"] * SPF, max(m["image"] * SPF + int(0.08 * SR), m["fin"] * SPF)
            ev = float(np.mean(PX.bande(M["voix"][ma:mb]) ** 2) + 1e-14)
            bus = {k: M[k] - (hors if k == "sfx" else 0) for k in ("sfx", "sfxd", "amb")}
            es = float(np.mean(PX.bande(bus["sfx"][ma:mb] + bus["sfxd"][ma:mb] + bus["amb"][ma:mb]) ** 2) + 1e-14)
            marge = 10 * np.log10(ev / es)
            if marge >= MOT_MARGE_DB:
                continue
            att = min(MOT_CREUX_MAX_DB, MOT_MARGE_DB - marge)
            f = np.ones(N)
            a, b = max(0, ma - r), min(N, mb + r)
            f[a:b] = lin(-att)
            n1, n2 = min(r, ma - a), min(r, b - mb)
            f[a:a + n1] = 1 - (1 - lin(-att)) * (0.5 - 0.5 * np.cos(np.pi * np.arange(n1) / max(n1, 1)))
            f[b - n2:b] = 1 - (1 - lin(-att)) * (0.5 + 0.5 * np.cos(np.pi * np.arange(n2) / max(n2, 1)))
            for k in ("sfx", "sfxd", "amb"):
                M[k] = (hors if k == "sfx" else 0) + bus[k] * f[:, None]
            CREUX_LOG.append(f"« {m['mot']} » img {m['image']} : écart {marge:.1f} dB -> creux de {att:.1f} dB sur les bruitages")


def mots_masques(M: dict) -> list:
    """Voix / (bruitages + ambiances SANS musique ni leitmotiv de premier plan), mot par mot, bande 300-3400 Hz."""
    sfx = M["sfx"] + M["sfxd"] + M["amb"]
    hors = np.zeros_like(sfx)
    for p in M["pistes"]:
        if p.leit and p.avant:
            PX.poser(hors, p)
    sfx = sfx - hors
    out = []
    for l in M["lignes"]:
        for m in l["mots"]:
            ma, mb = m["image"] * SPF, max(m["image"] * SPF + int(0.08 * SR), m["fin"] * SPF)
            ev = float(np.mean(PX.bande(M["voix"][ma:mb]) ** 2) + 1e-14)
            es = float(np.mean(PX.bande(sfx[ma:mb]) ** 2) + 1e-14)
            out.append((10 * np.log10(ev / es), m["mot"], m["image"]))
    return sorted(out)[:8]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="store_true")
    args = ap.parse_args()
    catalogue = json.loads((SRC / "sons.json").read_text(encoding="utf-8"))
    data = extraire_cues(args.cache)
    data = copy.deepcopy(data)
    for s in retirer_doublons_whoosh(data, catalogue):
        PX.avert(s)
    X = Contexte(data, catalogue)
    # la coupe de pop_rafale (1163) est lue dans le plan S11 : on vérifie qu'elle tombe bien sur « premier plan »
    print(f"{len(data['cues'])} repères, {len(data['voix'])} phrases, {X.duration} images ({X.duration / FPS:.3f} s), fin de marque {X.fin_from}")
    M = PX.construire(X)
    # débordements d'un plan sur le suivant (information pour la validation à l'oreille)
    for p in M["pistes"]:
        if p.bus == "amb":
            continue
        a, b = p.debut / SPF, p.fin / SPF
        pl = X.plan_de(int(p.image))
        if b > pl["to"] + 1 and pl["to"] < X.fin_from:
            PX.avert(f"{p.cue_id} ({p.son}) déborde de {pl['id']} sur le plan suivant : jusqu'à l'image {b:.0f} (plan fini à {pl['to']})")
    creux_sur_mots(M)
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
        "clacs": PX.mesure_clacs(M, somme, ecrit, g),
        "fin_db": db(np.sqrt((ecrit[-2400:] ** 2).mean())), "debut_db": db(np.sqrt((ecrit[:2400] ** 2).mean())),
        "dernier": float(ecrit[-1].mean()),
    }
    PX.rapport(PX.RAPPORT, X, M, info, ff, extra)
    t = PX.RAPPORT.read_text(encoding="utf-8").replace("« les castors parachutés » — généré par audio/parachute_mix.py",
                                                       "« le wombat et ses cubes » — généré par audio/wombat_mix.py")
    t = t.replace("LEITMOTIV « clac » (caisse_clac_*)", "LEITMOTIV « pop » (pop_a…d)")
    t += "\n\nDEUXIÈME PASSE (creux de la somme des bruitages sur un mot, voix/son < 4 dB)\n" + "\n".join("  " + c for c in CREUX_LOG)
    t += "\n\nMOTS LES MOINS DÉGAGÉS PAR LES BRUITAGES/AMBIANCES SEULS (voix/son dB, hors musique et hors pop de premier plan)\n"
    t += "\n".join(f"  « {m} » img {i} : {d:.1f} dB" for d, m, i in mots_masques(M))
    PX.RAPPORT.write_text(t, encoding="utf-8")
    print(f"mix : {ff['I']:.2f} LUFS, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU, durée {len(ecrit) / SR:.3f} s")
    print("fichier :", PX.MIX_PUBLIC)
    print("rapport :", PX.RAPPORT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
