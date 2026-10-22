#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 5 « le pont de Londres déménagé dans le désert » (≈ 43,7 s, 30 i/s, 48 kHz stéréo).

Relancer :
    python audio/pont_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/pont_mix.py --cache    # réutilise les repères du dernier passage

Quand le minutage ou les repères changent :
    python audio/pont_sons.py --seulement musique ; python audio/pont_mix.py

Ce script IMPORTE audio/parachute_mix.py (moteur : voix, ducking, anti-masquage, boucles, fin de marque, master) et
audio/wombat_mix.py (creux sur les mots, doublons de whoosh) : ne renommer aucun des deux.

Règles propres à cette vidéo (lues dans les `note` des chapitres)
  * pas de leitmotiv de premier plan : tous les « toc » ont leur gain de chapitre, ils restent sous la voix.
  * boucles : ambiance_londres et clapot_tamise (S01) jusqu'à la fin de S03 ; vagues_mer coupée à la coupe vers les camions
    et baissée de 6 dB sur le globe ; vent_desert et grillon_desert de C3 jusqu'à la fin de C3 (la reprise de C4 prend
    le relais) ; vent de C4 jusqu'à la fin de S09, baissé de 6 dB sous la vague ; grillons de C4 coupés à la coupe de S09 ;
    clapot_tamise de S10 jusqu'à la fin de marque.
  * coupures : corne_cargo fondue sur 10 images à la coupe vers les camions, camions_convoi sur 12 images à la coupe vers S07,
    pelleteuse_creuse fondue à l'ouverture de la vanne, grande_vague_eau n'entre (fondu) qu'à l'ouverture de la vanne,
    bateau_moteur de C4 coupé à la fin de S09 (C5 a son propre bateau), mondo_apparait de S11 rogné à la coupe.
  * deux `whoosh_coupe_*` à moins de 6 images : on garde le dernier.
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
BAISSE_VENT_DB = -6.0
BAISSE_VAGUES_DB = -6.0
BAISSE_RAMPE_S = 0.25

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "pont"
SORTIE_OUT = PROJET / "out" / "blocs" / "pont"
TMP = SORTIE_OUT / "mix_tmp"

# --- on pointe le moteur sur les fichiers de la vidéo 5 ---
PX.SRC, PX.SORTIE_OUT, PX.TMP = SRC, SORTIE_OUT, TMP
PX.CUES_JSON = TMP / "cues_mix.json"
PX.MIX_PUBLIC = PUBLIC / "blocs" / "pont" / "mix.wav"
PX.MIX_OUT = SORTIE_OUT / "mix.wav"
PX.RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PX.SON_DIR = "blocs/pont/son"
PX.MUSIQUE_DB, PX.BUS_AMBIANCES_DB, PX.BUS_BRUITAGES_DB = MUSIQUE_DB, BUS_AMBIANCES_DB, BUS_BRUITAGES_DB
PX.BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement", "toc_rafale", "camions_convoi", "pelleteuse_creuse",
                      "bateau_moteur", "bus_ronron", "corne_cargo", "grande_vague_eau", "eau_monte"}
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
    cmd = [npx, "esbuild", str(ICI / "pont_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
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


def image_dans_note(cue: dict, motif: str):
    m = re.search(motif, cue.get("note", ""))
    return int(m.group(1)) if m else None


class Contexte(PX.Contexte):
    def chap(self, cid: str) -> dict:
        return next(c for c in self.data["chapitres"] if c["id"] == cid)

    def fin_boucle(self, cue: dict):
        i = cue["id"]
        if i in ("s01_ambiance", "s01_clapot"):
            return self.shots["S03"]["to"], "fin de S03 (note du chapitre)"
        if i == "c3_vagues":
            return int(self.cues["c3_vent"]["image"]), "coupe vers les camions (image du repère c3_vent)"
        if i in ("c3_vent", "c3_grillons"):
            return self.chap("C3")["to"] + 4, "fin de C3 (+4 images de recouvrement avec la reprise de C4)"
        if i == "c4_s08_vent":
            return self.shots["S09"]["to"], "fin de S09 (fond de S08 et de S09)"
        if i == "c4_s08_grillon":
            return self.shots["S09"]["from"], "coupe de S09 (note du chapitre)"
        if i == "c5_s10_clapot":
            return self.fin_from, "début de la fin de marque (note : jusqu'à la fin de S11)"
        return super().fin_boucle(cue)


# =====================================================================================================
# Règles de coupe / de niveau par repère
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
    if k >= len(p.donnees):
        p.donnees = p.donnees[:0]
        return f"entièrement avant l'image {image} : supprimé"
    d = p.donnees[k:].copy()
    nf = min(len(d), int(fondu_s * SR))
    d[:nf] *= fondu_cos(nf, True)[:, None]
    p.debut += k
    p.donnees = d
    return f"entre en fondu ({fondu_s:.2f} s) à l'image {image}"


def baisse_a(p: PX.Piste, image: int, delta_db: float, rampe_s: float = BAISSE_RAMPE_S) -> str:
    k = max(image * SPF - p.debut, 0)
    n = len(p.donnees)
    if k >= n:
        return ""
    f = np.ones(n)
    r = min(int(rampe_s * SR), n - k)
    g = lin(delta_db)
    f[k:k + r] = 1 - (1 - g) * (0.5 - 0.5 * np.cos(np.pi * np.arange(r) / max(r, 1)))
    f[k + r:] = g
    p.donnees = p.donnees * f[:, None]
    return f"baissé de {abs(delta_db):.0f} dB à partir de l'image {image}"


_rendre_origine = WM._rendre_origine      # moteur d'origine (wombat_mix a posé ses propres règles en l'important)


def rendre(cue: dict, X: Contexte):
    cue = dict(cue)
    cid = cue["id"]
    p = _rendre_origine(cue, X)
    if p is None:
        return None
    S = X.shots
    if cid == "c3_vagues":
        globe = int(X.cues["c3_coupe_globe"]["image"]) + int(round(X.catalogue["whoosh_coupe_a"]["repere_s"]["arrivee"] * FPS))
        p.note += "; " + baisse_a(p, globe, BAISSE_VAGUES_DB)
    elif cid == "c3_corne":
        p.note += "; " + coupe_fin(p, int(X.cues["c3_vent"]["image"]) + 10, 10)
    elif cid == "c3_convoi":
        p.note += "; " + coupe_fin(p, int(S["S07"]["from"]) + 12, 12)
    elif cid == "c4_s08_vent":
        im = image_dans_note(cue, r"le baisser sous la vague à partir de l'image (\d+)")
        if im:
            p.note += "; " + baisse_a(p, im, BAISSE_VENT_DB)
    elif cid == "c4_s09_pelleteuse":
        im = image_dans_note(cue, r"fondre à partir de l'image (\d+)")
        if im:
            p.note += "; " + coupe_fin(p, im + 15, 15)
    elif cid == "c4_s09_vague":
        im = image_dans_note(cue, r"vanne \(image (\d+)\)")
        if im:
            p.note += "; " + entree_a(p, im, 0.5)
    elif cid == "c4_s09_bateau":
        p.note += "; " + coupe_fin(p, int(S["S09"]["to"]), 6) + " (C5 montre déjà son propre bateau : pas de double pouët)"
    elif cid == "c5_s11_mondo":
        p.note += "; " + entree_a(p, int(S["S11"]["from"]), 0.02)
    return p


PX.rendre = rendre

_marge_origine = WM._marge_origine


def marge_masquage(p, facteur, ev_db, N):
    """Le tampon tombe volontairement sur un mot (« 1968 », « goutte », « 1971 ») : son anti-masquage est limité."""
    m, k = _marge_origine(p, facteur, ev_db, N)
    if p.son == "tampon_claque":
        m = max(m, PX.MASQUE_MARGE_DB - TAMPON_ATT_MAX_DB)
    return m, k


PX.marge_masquage = marge_masquage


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
    t = PX.RAPPORT.read_text(encoding="utf-8").replace("« les castors parachutés » — généré par audio/parachute_mix.py",
                                                       "« le pont de Londres » — généré par audio/pont_mix.py")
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
