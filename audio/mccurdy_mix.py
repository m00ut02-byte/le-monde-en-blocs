#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 7 « Elmer McCurdy, le mannequin du train fantôme » (1823 images, 30 i/s, 48 kHz stéréo).

Relancer :
    python audio/mccurdy_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/mccurdy_mix.py --cache    # réutilise les repères du dernier passage

Quand le minutage ou les repères changent :
    python audio/mccurdy_sons.py --seulement musique ; python audio/mccurdy_mix.py

Ce script IMPORTE audio/parachute_mix.py (moteur) et audio/wombat_mix.py (creux sur les mots, doublons de whoosh) : ne renommer aucun des deux.

Règles propres à cette vidéo (notes des chapitres)
  * c1_ambiance / c1_camera16 : tout le chapitre C1 (coupés au début de S04) ; vent_prairie jusqu'à la fin de S05 ;
    train_vapeur_souffle jusqu'à la porte de la grange ; horloge_tictac et foule_foraine (C2) jusqu'à la fin de S07 ;
    foule de S09 coupée à l'image 1068 ; bétonnière jusqu'à la fin de S12 ; projecteur jusqu'à FIN_MARQUE.from.
  * whoosh_bascule_1911 : une seule fois (C2) ; deux whoosh_coupe_* à moins de 6 images : on garde le dernier.
  * porte_grange : −6 dB de plus (démarre pendant les cruches) ; eclat_etouffe : −5 dB de plus (jamais de coup de feu net).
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
MUSIQUE_DB = 3.0
BUS_AMBIANCES_DB = 4.0
BUS_BRUITAGES_DB = -3.0
WHOOSH_DOUBLON_IMAGES = 6
TAMPON_ATT_MAX_DB = 4.0
PORTE_GRANGE_EXTRA_DB = -6.0
ECLAT_EXTRA_DB = -5.0
PX.MUSIQUE_CORR_MAX = (-9.0, 4.0)   # la musique peut descendre plus bas sous la voix (L03, L10 trop serrées)

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "mccurdy"
SORTIE_OUT = PROJET / "out" / "blocs" / "mccurdy"
TMP = SORTIE_OUT / "mix_tmp"

# --- on pointe le moteur sur les fichiers de la vidéo 6 ---
PX.SRC, PX.SORTIE_OUT, PX.TMP = SRC, SORTIE_OUT, TMP
PX.CUES_JSON = TMP / "cues_mix.json"
PX.MIX_PUBLIC = PUBLIC / "blocs" / "mccurdy" / "mix.wav"
PX.MIX_OUT = SORTIE_OUT / "mix.wav"
PX.RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PX.SON_DIR = "blocs/mccurdy/son"
PX.MUSIQUE_DB, PX.BUS_AMBIANCES_DB, PX.BUS_BRUITAGES_DB = MUSIQUE_DB, BUS_AMBIANCES_DB, BUS_BRUITAGES_DB
PX.BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement_court", "charrette_roule", "beton_coule", "pinceau_geant", "frisson_foule", "whoosh_bascule_1911", "corbeaux_envol"}
PX.est_clac = lambda nom: False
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
    cmd = [npx, "esbuild", str(ICI / "mccurdy_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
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


def mot_image(data: dict, ligne: str, fragment: str) -> int:
    """Image globale du premier mot affiché de `ligne` qui contient `fragment` (comme motDe côté TypeScript)."""
    l = next(v for v in data["voix"] if v["id"] == ligne)
    return int(next(m for m in l["mots"] if fragment.lower() in m["mot"].lower())["image"])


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
    if k >= len(p.donnees):
        p.donnees = p.donnees[:0]
        return f"entièrement avant l'image {image} : supprimé"
    d = p.donnees[k:].copy()
    nf = min(len(d), int(fondu_s * SR))
    d[:nf] *= fondu_cos(nf, True)[:, None]
    p.debut += k
    p.donnees = d
    return f"entre en fondu ({fondu_s:.2f} s) à l'image {image}"


class Contexte(PX.Contexte):
    def fin_boucle(self, cue: dict):
        i = cue["id"]
        S = self.shots
        if i in ("c1_ambiance", "c1_camera16"):
            return int(S["S04"]["from"]), "fin du chapitre C1 (S01-S03)"
        if i == "c2_vent":
            return int(S["S05"]["to"]), "coupe vers S06 (note du chapitre)"
        if i == "c2_vapeur":
            return int(self.cues["c2_porte_grange"]["image"]), "la grange (note du chapitre)"
        if i in ("c2_horloge", "c2_foule"):
            return int(S["S07"]["to"]), "fin de S07 (note du chapitre)"
        if i == "c3_s09_foule":
            return 1068, "image 1068 (note du chapitre)"
        if i == "c4_s12_betonniere":
            return int(S["S12"]["to"]), "fin de S12 (coupe vers S13)"
        if i == "c4_s13_projecteur":
            return self.fin_from, "FIN_MARQUE.from"
        return super().fin_boucle(cue)


_rendre_origine = WM._rendre_origine      # moteur d'origine (wombat_mix a posé ses propres règles en l'important)


def rendre(cue: dict, X: Contexte):
    cue = dict(cue)
    cid = cue["id"]
    p = _rendre_origine(cue, X)
    if p is None:
        return None
    extra = {"c2_porte_grange": PORTE_GRANGE_EXTRA_DB, "c2_eclat": ECLAT_EXTRA_DB}.get(cid)
    if extra:
        p.donnees = p.donnees * lin(extra)
        p.gain_db += extra
        p.note += f"; {extra:+.0f} dB de plus (note du chapitre)"
    fin_plan = {"c2_eclat": "S05", "c2_corbeaux": "S05", "c4_s12_beton": "S12"}.get(cid)
    if fin_plan:
        p.note += "; " + coupe_fin(p, int(X.shots[fin_plan]["to"]), 6) + " (ne déborde pas sur le plan suivant)"
    return p


PX.rendre = rendre

_marge_origine = WM._marge_origine


def marge_masquage(p, facteur, ev_db, N):
    """Les tampons tombent volontairement sur des mots (« 12 », « surface », « PARIS ») : anti-masquage limité."""
    m, k = _marge_origine(p, facteur, ev_db, N)
    if p.son == "tampon_claque":
        m = max(m, PX.MASQUE_MARGE_DB - TAMPON_ATT_MAX_DB)
    return m, k


PX.marge_masquage = marge_masquage


def trous_silencieux(M: dict, exempte: tuple = (-9, -9), seuil_db: float = -60.0, duree_s: float = 0.8) -> list:
    """Trous de plus de `duree_s` sans aucun son hors voix (musique, ambiances, bruitages, fin de marque), hors suspension voulue."""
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
            dedans = debut * 0.05 >= exempte[0] - 0.1 and i * 0.05 <= exempte[1] + 0.1
            if (i - debut) * 0.05 > duree_s and not dedans:
                out.append((debut * 0.05, i * 0.05))
            debut = None
    return out


def ecart_voix_reste(M: dict) -> list:
    """Par phrase : niveau RMS (bande parole) de la voix moins celui de tout le reste, en dB."""
    reste = M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    out = []
    for l in M["lignes"]:
        a = l["from"] * SPF
        b = min(M["N"], a + len(l["y"]))
        ev = float(np.mean(PX.bande(M["voix"][a:b]) ** 2) + 1e-14)
        es = float(np.mean(PX.bande(reste[a:b]) ** 2) + 1e-14)
        out.append((l["id"], 10 * np.log10(ev / es)))
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="store_true")
    args = ap.parse_args()
    catalogue = json.loads((SRC / "sons.json").read_text(encoding="utf-8"))
    data = copy.deepcopy(extraire_cues(args.cache))
    WM.WHOOSH_DOUBLON_IMAGES = WHOOSH_DOUBLON_IMAGES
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
        if b > pl["to"] + 1 and pl["to"] < X.fin_from:
            PX.avert(f"{p.cue_id} ({p.son}) déborde de {pl['id']} sur le plan suivant : jusqu'à l'image {b:.0f} (plan fini à {pl['to']})")
    WM.creux_sur_mots(M)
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
        "clacs": [],
        "fin_db": db(np.sqrt((ecrit[-2400:] ** 2).mean())), "debut_db": db(np.sqrt((ecrit[:2400] ** 2).mean())),
        "dernier": float(ecrit[-1].mean()),
    }
    PX.rapport(PX.RAPPORT, X, M, info, ff, extra)
    ev = ecart_voix_reste(M)
    trous = trous_silencieux(M)
    t = PX.RAPPORT.read_text(encoding="utf-8")
    t += "\n\nDEUXIÈME PASSE (creux de la somme des bruitages sur un mot, voix/son < 4 dB)\n" + "\n".join("  " + c for c in WM.CREUX_LOG)
    t += "\n\nMOTS LES MOINS DÉGAGÉS PAR LES BRUITAGES/AMBIANCES SEULS (voix/son dB, hors musique)\n"
    t += "\n".join(f"  « {m} » img {i} : {d:.1f} dB" for d, m, i in WM.mots_masques(M))
    t += "\n\nÉCART VOIX - RESTE (musique + sons) PAR PHRASE, bande 300-3400 Hz (dB)\n" + "\n".join(f"  {i} : {d:.1f}" for i, d in ev)
    t += "\n\nTROUS SANS SON HORS VOIX (> 0,8 s)\n" + ("\n".join(f"  {a:.2f} s -> {b:.2f} s" for a, b in trous) or "  aucun")
    PX.RAPPORT.write_text(t, encoding="utf-8")
    print("écart voix - reste par phrase :", ", ".join(f"{i} {d:.1f}" for i, d in ev))
    print("trous > 0,8 s sans son hors voix :", trous or "aucun")
    print(f"mix : {ff['I']:.2f} LUFS, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU, durée {len(ecrit) / SR:.3f} s "
          f"({len(ecrit)} échantillons, attendu {X.duration * SPF})")
    print("fichier :", PX.MIX_PUBLIC)
    print("rapport :", PX.RAPPORT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
