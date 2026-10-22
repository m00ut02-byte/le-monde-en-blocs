#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 6 « et si on creusait un trou à travers la Terre ? » (≈ 42,6 s, 30 i/s, 48 kHz stéréo).

Relancer :
    python audio/tunnel_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/tunnel_mix.py --cache    # réutilise les repères du dernier passage

Quand le minutage ou les repères changent :
    python audio/tunnel_sons.py --seulement musique ; python audio/tunnel_mix.py

Ce script IMPORTE audio/parachute_mix.py (moteur : voix, ducking, anti-masquage, boucles, fin de marque, master) et
audio/wombat_mix.py (creux sur les mots, doublons de whoosh) : ne renommer aucun des deux.

Règles propres à cette vidéo (lues dans les `note` des chapitres)
  * oiseaux et pelleteuse de S01 coupés à la coupe vers l'espace (COUPE_GLOBE_S01 = mot « à » de L01 − 3 images) ;
    pelleteuse de S03 n'entre qu'à l'insert (mot « égratignure ») ; noyau de S04 et oiseaux de S05 jusqu'à la fin de leur plan.
  * S07 : creux de suspension (musique −24 dB, ambiances −12 dB, bruitages longs −12 dB) de la coupe à la relance ; le
    grondement du noyau est coupé net à la relance (image 721), la seconde nappe `centre_suspendu` aussi.
  * C4 : vagues et grillons de l'île jusqu'à la coupe vers S11 ; `chrono_tictac` démarre avant la coupe S09 -> S10 :
    prélude très bas (−16 dB) puis montée à la coupe, coupé à la coupe vers S11.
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
SUSP_MUS_DB = -24.0
SUSP_AMB_DB = -12.0
SUSP_LONGS_DB = -12.0
SUSP_RAMPE_S = 0.25
RELANCE_MUS_DB = -6.0
RELANCE_REMONTEE_S = 1.2
PRELUDE_CHRONO_DB = -16.0
BAISSE_RAMPE_S = 0.25

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "tunnel"
SORTIE_OUT = PROJET / "out" / "blocs" / "tunnel"
TMP = SORTIE_OUT / "mix_tmp"

# --- on pointe le moteur sur les fichiers de la vidéo 6 ---
PX.SRC, PX.SORTIE_OUT, PX.TMP = SRC, SORTIE_OUT, TMP
PX.CUES_JSON = TMP / "cues_mix.json"
PX.MIX_PUBLIC = PUBLIC / "blocs" / "tunnel" / "mix.wav"
PX.MIX_OUT = SORTIE_OUT / "mix.wav"
PX.RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PX.SON_DIR = "blocs/tunnel/son"
PX.MUSIQUE_DB, PX.BUS_AMBIANCES_DB, PX.BUS_BRUITAGES_DB = MUSIQUE_DB, BUS_AMBIANCES_DB, BUS_BRUITAGES_DB
PX.BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement", "tics_roulement_court", "pelleteuse_creuse", "vent_chute_monte",
                      "vent_chute_descend", "chrono_tictac", "forage_minuscule", "centre_suspendu", "relance_whoosh"}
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
    cmd = [npx, "esbuild", str(ICI / "tunnel_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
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


def prelude_bas(p: PX.Piste, image: int, delta_db: float, rampe_s: float = BAISSE_RAMPE_S) -> str:
    """Très bas avant `image`, puis montée douce au niveau normal."""
    k = max(image * SPF - p.debut, 0)
    n = len(p.donnees)
    f = np.ones(n)
    g = lin(delta_db)
    f[:min(k, n)] = g
    r = min(int(rampe_s * SR), n - k)
    if r > 0 and k < n:
        f[k:k + r] = g + (1 - g) * (0.5 - 0.5 * np.cos(np.pi * np.arange(r) / r))
    p.donnees = p.donnees * f[:, None]
    return f"prélude à {delta_db:+.0f} dB avant l'image {image}, montée en {rampe_s:.2f} s"


class Contexte(PX.Contexte):
    def chap(self, cid: str) -> dict:
        return next(c for c in self.data["chapitres"] if c["id"] == cid)

    @property
    def coupe_globe(self) -> int:
        return mot_image(self.data, "L01", "à") - 3

    def fin_boucle(self, cue: dict):
        i = cue["id"]
        if i == "s01_oiseaux":
            return self.coupe_globe, "coupe vers l'espace (COUPE_GLOBE_S01)"
        if i == "c3_s07_grondement":
            return int(self.cues["c3_s07_relance"]["image"]) + 1, "relance (note du chapitre)"
        if i in ("c4_s09_vagues", "c4_s09_grillons"):
            return int(self.shots["S11"]["from"]), "coupe vers S11 (note du chapitre)"
        return super().fin_boucle(cue)


_rendre_origine = WM._rendre_origine      # moteur d'origine (wombat_mix a posé ses propres règles en l'important)


def rendre(cue: dict, X: Contexte):
    cue = dict(cue)
    cid = cue["id"]
    p = _rendre_origine(cue, X)
    if p is None:
        return None
    S = X.shots
    if cid == "s01_pelleteuse":
        p.note += "; " + coupe_fin(p, X.coupe_globe, 6)
    elif cid == "s03_pelleteuse":
        p.note += "; " + entree_a(p, mot_image(X.data, "L03", "égratignure"), 0.05)
    elif cid == "c3_s07_suspendu2":
        p.note += "; " + coupe_fin(p, int(X.cues["c3_s07_relance"]["image"]), 4)
    elif cid == "c4_s10_chrono":
        p.note += "; " + prelude_bas(p, int(S["S10"]["from"]), PRELUDE_CHRONO_DB)
        p.note += "; " + coupe_fin(p, int(S["S11"]["from"]), 6) + " (ne déborde pas sur S11)"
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


def creux_suspension(M: dict, X: Contexte) -> tuple[int, int]:
    """Plan S07 : le mix se creuse presque jusqu'au silence sous la voix, de la coupe à la relance."""
    a = int(X.shots["S07"]["from"])
    b = int(X.cues["c3_s07_relance"]["image"])
    N = M["N"]
    r = int(SUSP_RAMPE_S * SR)
    t0, t1 = a * SPF, b * SPF

    def courbe(db_):
        g = lin(db_)
        f = np.ones(N)
        f[t0:t1] = g
        n0 = min(r, t0)
        f[t0 - n0:t0] = 1 - (1 - g) * (0.5 - 0.5 * np.cos(np.pi * np.arange(n0) / max(n0, 1)))
        n1 = min(r, N - t1)
        f[t1:t1 + n1] = g + (1 - g) * (0.5 - 0.5 * np.cos(np.pi * np.arange(n1) / max(n1, 1)))
        return f

    for cle, d in (("mus", SUSP_MUS_DB), ("amb", SUSP_AMB_DB), ("sfxd", SUSP_LONGS_DB)):
        M[cle] = M[cle] * courbe(d)[:, None]
    # la relance revient un peu en retrait de la voix (« Mais tu fonces ») : musique −RELANCE_MUS_DB, qui remonte sur RELANCE_REMONTEE_S
    n = int(RELANCE_REMONTEE_S * SR)
    f = np.ones(N)
    k = np.arange(min(n, N - t1)) / n
    f[t1:t1 + len(k)] = lin(RELANCE_MUS_DB) + (1 - lin(RELANCE_MUS_DB)) * (0.5 - 0.5 * np.cos(np.pi * k))
    M["mus"] = M["mus"] * f[:, None]
    return a, b


def trous_silencieux(M: dict, exempte: tuple, seuil_db: float = -60.0, duree_s: float = 0.8) -> list:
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
    susp = creux_suspension(M, X)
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
    trous = trous_silencieux(M, (susp[0] / FPS, susp[1] / FPS))
    t = PX.RAPPORT.read_text(encoding="utf-8").replace("« les castors parachutés » — généré par audio/parachute_mix.py",
                                                       "« le trou à travers la Terre » — généré par audio/tunnel_mix.py")
    t += "\n\nDEUXIÈME PASSE (creux de la somme des bruitages sur un mot, voix/son < 4 dB)\n" + "\n".join("  " + c for c in WM.CREUX_LOG)
    t += "\n\nMOTS LES MOINS DÉGAGÉS PAR LES BRUITAGES/AMBIANCES SEULS (voix/son dB, hors musique)\n"
    t += "\n".join(f"  « {m} » img {i} : {d:.1f} dB" for d, m, i in WM.mots_masques(M))
    t += "\n\nÉCART VOIX - RESTE (musique + sons) PAR PHRASE, bande 300-3400 Hz (dB)\n" + "\n".join(f"  {i} : {d:.1f}" for i, d in ev)
    t += (f"\n\nSUSPENSION S07 : images {susp[0]} -> {susp[1]} (musique {SUSP_MUS_DB:+.0f} dB, ambiances {SUSP_AMB_DB:+.0f} dB, "
          f"bruitages longs {SUSP_LONGS_DB:+.0f} dB)")
    t += "\n\nTROUS SANS SON HORS VOIX (> 0,8 s ; suspension voulue de S07 exemptée)\n" + ("\n".join(f"  {a:.2f} s -> {b:.2f} s" for a, b in trous) or "  aucun")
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
