#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo 3 « les castors parachutés » (≈ 43,8 s, 30 i/s, 48 kHz stéréo).

Relancer (depuis n'importe où) :
    python audio/parachute_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/parachute_mix.py --cache    # réutilise les repères du dernier passage (pas d'esbuild)

Quand le minutage ou les repères d'un chapitre changent :
    python audio/parachute_sons.py --seulement musique     # recale la musique sur les repères
    python audio/parachute_mix.py                          # puis le mixage (rien n'est écrit en dur : tout vient du TypeScript)

Entrées : voix public/blocs/parachute/voix/L01..L11.wav (posées à VOIX[i].from) ; repères CUES_C1…CUES_C5 + fin de marque via
audio/parachute_cues.ts (esbuild + node) ; sons src/blocs/parachute/sons.json + public/blocs/parachute/son/*.wav ; fin de marque
src/blocs/marque/sons.json + public/blocs/marque/voix/a_demain.mp3.
Sorties : public/blocs/parachute/mix.wav (+ copie out/blocs/parachute/mix.wav), out/blocs/parachute/mix_rapport.txt.

Les fonctions génériques (lecture, filtres, loudness BS.1770, chaîne de voix, ducking, limiteur, master, « À demain ! ») sont
IMPORTÉES de audio/pyramide_mix.py : ne pas renommer ce fichier.

Règles propres à cette vidéo
  * gain d'un repère = `gain_db` du chapitre (absolu, plafonné au `gain_db_conseille` du catalogue), sinon le conseillé ; puis
    un réglage global par bus (BUS_*_DB). Un bruitage reste à au moins 4 dB sous la crête de la voix (sauf le leitmotiv).
  * les BOUCLES (ambiances) sont coupées à la fin de leur plan (FIN_BOUCLE), avec un fondu court : elles ne débordent jamais sur le
    plan suivant ; ni aucun son de l'histoire au-delà de FIN_MARQUE.from (fondu de 6 images).
  * LEITMOTIV `caisse_clac_*` : gain 0 dB du fichier (le seul son à ce niveau, crête −1 dBFS soit ≈ 3,5 dB au-dessus de la crête de
    la voix), et un creux de 5 dB de la musique, des ambiances et des bruitages longs autour de chaque clac de premier plan.
  * ANTI-MASQUAGE : pour chaque bruitage ou ambiance (hors leitmotiv), on mesure, image de 100 ms par image de 100 ms, l'écart
    voix − son dans la bande 300-3400 Hz là où la voix parle ; s'il est < MASQUE_MARGE_DB, le gain du repère est baissé de la
    différence (au plus MASQUE_ATT_MAX_DB). Les repères touchés sont listés dans le rapport.
  * master : −14 LUFS intégrés, limiteur à anticipation (crête vraie ≤ −1 dBTP), dither TPDF.
"""
from __future__ import annotations

import argparse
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
import pyramide_mix as PM  # noqa: E402
from pyramide_mix import (  # noqa: E402
    SR, FPS, SPF, biquad, crete_vraie_db, db, ecrire_wav16, en_stereo, enveloppe_voix, filtre, fondu_cos, lin, lire_wav,
    limiteur, lufs_integre, lufs_m_max, master, mesure_ffmpeg, pondere_k, traiter_voix,
)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:  # pragma: no cover
    pass

# =====================================================================================================
# Réglages
# =====================================================================================================
MUSIQUE_DB = 2.0               # gain de la musique avant ducking (fichier ≈ −19,7 LUFS)
BUS_AMBIANCES_DB = 4.0         # réglage global des ambiances (le catalogue les vise à −32 LUFS)
BUS_BRUITAGES_DB = -3.0        # réglage global des bruitages (hors leitmotiv)
LEIT_EXTRA_DB = 0.0            # le clac de premier plan : 0 dB du fichier (+ cet écart)
CLAC_CREUX_DB = -5.0           # creux de musique / ambiances / bruitages longs autour d'un clac de premier plan
CLAC_AVANT_S, CLAC_TENUE_S, CLAC_RELACHE_S = 0.03, 0.15, 0.25
MASQUE_MARGE_DB = 6.0          # écart voix − son minimal là où la voix parle
MASQUE_ATT_MAX_DB = 12.0
VOIX_ACTIVE_DB = -35.0         # une trame de 100 ms (bande 300-3400 Hz) est « voix qui parle » au-dessus de ce niveau
MUSIQUE_ECART_CIBLE_DB = 12.0  # écart voix − musique visé, phrase par phrase (réglage lent de la musique)
MUSIQUE_CORR_MAX = (-4.0, 4.0)
CLAC_SATURATION_DB = 6.0       # le clac est poussé de cette valeur puis écrêté en douceur à sa crête : plus de corps, même crête
CLAC_VOIX_CREUX_DB = -3.0      # creux de la voix autour d'un clac de premier plan (même courbe que la musique, plus court)
BOUCLE_FONDU_SORTIE_S = 0.12   # fondu à la coupe d'une boucle
BOUCLE_FONDU_ENTREE_S = 0.08
BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement"}
STEMS = ["melodie", "basse", "nappe", "percussions"]
DUCK_STEMS_DB = PM.DUCK_STEMS_DB
FIN_FONDU_FINAL_IMAGES = PM.FIN_FONDU_FINAL_IMAGES
COUPURE_FONDU_IMAGES = PM.COUPURE_FONDU_IMAGES

PROJET = ICI.parent
PUBLIC = PROJET / "public"
SRC = PROJET / "src" / "blocs" / "parachute"
MARQUE = PROJET / "src" / "blocs" / "marque"
SORTIE_OUT = PROJET / "out" / "blocs" / "parachute"
TMP = SORTIE_OUT / "mix_tmp"
CUES_JSON = TMP / "cues_mix.json"
MIX_PUBLIC = PUBLIC / "blocs" / "parachute" / "mix.wav"
MIX_OUT = SORTIE_OUT / "mix.wav"
RAPPORT = SORTIE_OUT / "mix_rapport.txt"
SON_DIR = "blocs/parachute/son"

AVERT: list[str] = []


def avert(msg: str) -> None:
    AVERT.append(msg)
    print("  ! " + msg)


# =====================================================================================================
# 1. Repères (TypeScript -> JSON)
# =====================================================================================================
def extraire_cues(utiliser_cache: bool) -> dict:
    TMP.mkdir(parents=True, exist_ok=True)
    if utiliser_cache and CUES_JSON.exists():
        print("repères : cache", CUES_JSON)
        return json.loads(CUES_JSON.read_text(encoding="utf-8"))
    bundle = TMP / "cues_mix.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "parachute_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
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
    CUES_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return data


class Contexte:
    def __init__(self, data: dict, catalogue: dict):
        self.data, self.catalogue = data, catalogue
        self.fps, self.duration = data["fps"], data["duration"]
        self.shots = {s["id"]: s for s in data["shots"]}
        self.cues = {c["id"]: c for c in data["cues"]}
        self.fin = data["fin"]
        self.fin_from = int(self.fin["from"])
        self.fin_impact = self.fin_from + int(self.fin["impact"])

    def plan_de(self, image: int) -> dict:
        for s in self.shots.values():
            if s["from"] <= image < s["to"]:
                return s
        return list(self.shots.values())[-1]

    def fin_boucle(self, cue: dict) -> tuple[int, str]:
        """Image où une boucle s'arrête. Par défaut : la fin du plan où elle commence ; exceptions décrites par les chapitres."""
        i = cue["id"]
        if i == "c4_s08_ambiance":
            return self.shots["S09"]["to"], "fin de S09 (note du chapitre)"
        if i == "c5_s11_vent":
            return int(self.cues["c5_s11_vallee"]["image"]), "coupe vers la prairie (repère c5_s11_vallee)"
        if i in ("c5_s11_vallee", "c5_s11_clapotis"):
            return self.fin_from, "début de la fin de marque"
        p = self.plan_de(int(cue["image"]))
        return int(p["to"]), f"fin du plan {p['id']}"


class Piste:
    def __init__(self, cue_id, son, bus, debut, donnees, gain_db, note, image, leit=False, avant=False):
        self.cue_id, self.son, self.bus, self.debut, self.donnees = cue_id, son, bus, debut, donnees
        self.gain_db, self.note, self.image, self.leit, self.avant = gain_db, note, image, leit, avant

    @property
    def fin(self) -> int:
        return self.debut + len(self.donnees)


def poser(buffer: np.ndarray, p: Piste, facteur: np.ndarray | None = None) -> None:
    a, b = max(0, p.debut), min(len(buffer), p.fin)
    if b > a:
        seg = p.donnees[a - p.debut: b - p.debut]
        buffer[a:b] += seg * (facteur[a:b, None] if facteur is not None else 1.0)


_CACHE: dict[str, np.ndarray] = {}


def charger_son(cat: dict, nom: str) -> np.ndarray:
    if nom not in _CACHE:
        _CACHE[nom] = en_stereo(lire_wav(PUBLIC / cat[nom]["fichier"]))
    return _CACHE[nom]


def est_clac(nom: str) -> bool:
    return nom.startswith("caisse_clac")


def rendre(cue: dict, X: Contexte) -> Piste | None:
    cat = X.catalogue
    nom = cue["son"]
    info = cat.get(nom)
    if info is None or nom.startswith("_") or not (PUBLIC / info["fichier"]).exists():
        avert(f"{cue['id']} : son « {nom} » absent : repère ignoré")
        return None
    src = charger_son(cat, nom)
    boucle = bool(info.get("boucle"))
    image = int(cue["image"])
    decal = image * SPF
    resume = []
    n = len(src)
    coupe = False
    if boucle:
        fin_img, pourquoi = X.fin_boucle(cue)
        n = (fin_img - image) * SPF
        coupe = True
        reps = int(np.ceil(n / len(src)))
        src = np.tile(src, (reps, 1))
        resume.append(f"boucle ×{reps}, coupée à l'image {fin_img} ({pourquoi})")
    elif abs(float(info.get("repere_s", {}).get("fin", -1)) - float(info["duree_s"])) < 0.03:
        arrivee = image + int(round(info["duree_s"] * FPS))      # « caler la FIN »
        decal = arrivee * SPF - len(src)
        resume.append(f"fin du fichier calée sur l'image {arrivee}")
    out = src[:n].copy()
    # coupe franche vers la fin de marque
    limite = X.fin_from * SPF
    tronque = False
    if decal + n > limite:
        if decal >= limite:
            avert(f"{cue['id']} : après la coupe vers la fin de marque : ignoré")
            return None
        n = limite - decal
        out = out[:n]
        tronque = True
        resume.append(f"tronqué à la fin de marque (image {X.fin_from})")
    total = X.duration * SPF
    if decal + n > total:
        n = total - decal
        out = out[:n]
    env = np.ones(n)
    nin = min(n, int((BOUCLE_FONDU_ENTREE_S if boucle else 0.0005) * SR))
    env[:nin] *= fondu_cos(nin, True)
    if boucle and not tronque:
        nout = min(n, int(BOUCLE_FONDU_SORTIE_S * SR))
    elif tronque:
        nout = min(n, COUPURE_FONDU_IMAGES * SPF) if not boucle else min(n, int(BOUCLE_FONDU_SORTIE_S * SR))
    else:
        nout = min(n, int(0.004 * SR))
    if nout > 0:
        env[n - nout:] *= fondu_cos(nout, False)
    out *= env[:, None]
    bus = "amb" if boucle else ("sfxd" if nom in BRUITAGES_LONGS else "sfx")
    conseille = float(info.get("gain_db_conseille") or 0.0)
    g = cue.get("gain_db")
    if g is None:
        g, src_gain = conseille, "conseillé"
    elif g > conseille + 1e-9:
        g, src_gain = conseille, f"plafonné (repère {g:+.1f} > {conseille:+.1f})"
    else:
        g, src_gain = float(g), "repère"
    leit = est_clac(nom)
    avant = leit and cue.get("gain_db") is None            # clac de premier plan
    if leit:
        g += LEIT_EXTRA_DB
        pic0 = np.abs(out).max()
        k = lin(CLAC_SATURATION_DB)
        out = np.tanh(out * k / pic0 * 0.9) / np.tanh(0.9 * k) * pic0       # même crête, plus d'énergie
    elif bus == "amb":
        g += BUS_AMBIANCES_DB
    else:
        g += BUS_BRUITAGES_DB
    out *= lin(g)
    if bus in ("sfx", "sfxd") and not leit:
        cap = PM.VOIX_LUFS + PM.VOIX_CRETE_DB + PM.PIC_BRUITAGES_REL_VOIX_DB
        pic = db(np.abs(out).max())
        if pic > cap:
            out *= lin(cap - pic)
            g += cap - pic
            src_gain += f"; crête ramenée à {cap:.1f} dBFS"
    note = f"gain {g:+.1f} dB ({src_gain}); bus {bus}" + ("; " + "; ".join(resume) if resume else "")
    return Piste(cue["id"], nom, bus, decal, out, g, note, image, leit=leit, avant=avant)


# =====================================================================================================
# 2. Anti-masquage : écart voix − son par mots
# =====================================================================================================
def bande(x: np.ndarray) -> np.ndarray:
    """Bande de la parole 300-3400 Hz (mono ou stéréo moyennée)."""
    if x.ndim > 1:
        x = x.mean(axis=1)
    return filtre(x, biquad("hp", 300, q=0.707), biquad("lp", 3400, q=0.707))


WIN, HOP = int(0.1 * SR), int(0.05 * SR)


def energie_trames(carre: np.ndarray) -> np.ndarray:
    cs = np.concatenate([[0.0], np.cumsum(carre)])
    nb = (len(carre) - WIN) // HOP + 1
    k = np.arange(nb) * HOP
    return (cs[k + WIN] - cs[k]) / WIN


def marge_masquage(p: Piste, facteur: np.ndarray | None, ev_db: np.ndarray, N: int) -> tuple[float, int]:
    """Plus petit écart (dB) voix − son sur les trames où la voix parle ; (inf, -1) si pas de recouvrement."""
    full = np.zeros(N)
    a, b = max(0, p.debut), min(N, p.fin)
    seg = p.donnees[a - p.debut: b - p.debut]
    if facteur is not None:
        seg = seg * facteur[a:b, None]
    full[a:b] = bande(seg) ** 2 if len(seg) > 64 else 0.0
    es = 10 * np.log10(energie_trames(full) + 1e-14)
    k = min(len(es), len(ev_db))
    actif = (ev_db[:k] > VOIX_ACTIVE_DB) & (es[:k] > -90.0)
    if not actif.any():
        return float("inf"), -1
    marge = ev_db[:k] - es[:k]
    marge = np.where(actif, marge, np.inf)
    i = int(np.argmin(marge))
    return float(marge[i]), i


# =====================================================================================================
# 3. Construction de la ligne de temps
# =====================================================================================================
def construire(X: Contexte):
    N = X.duration * SPF
    cat_marque = json.loads((MARQUE / "sons.json").read_text(encoding="utf-8"))
    stereo = lambda m: np.stack([m, m], axis=1)

    # --- voix : narration -----------------------------------------------------------------------------
    print("voix ...")
    voix_brute = np.zeros(N)
    lignes = []
    for v in X.data["voix"]:
        x = lire_wav(PUBLIC / v["fichier"])
        if x.ndim > 1:
            x = x.mean(axis=1)
        y = traiter_voix(x)
        lignes.append({"id": v["id"], "from": v["from"], "to": v["to"], "y": y, "mots": v["mots"],
                       "lufs": lufs_integre(stereo(y)), "texte": v.get("texte", "")})
    moy = float(np.mean([l["lufs"] for l in lignes]))
    for l in lignes:
        corr = float(np.clip(moy - l["lufs"], -PM.EGALISATION_MAX_DB, PM.EGALISATION_MAX_DB))
        l["corr_db"] = corr
        y = l["y"] * lin(corr)
        a = l["from"] * SPF
        b = min(N, a + len(y))
        voix_brute[a:b] += y[: b - a]
    g_voix = PM.VOIX_LUFS - lufs_integre(stereo(voix_brute))
    voix_st, _ = limiteur(stereo(voix_brute * lin(g_voix)), PM.VOIX_LUFS + PM.VOIX_CRETE_DB, anticip_ms=3.0, relache_ms=60.0)
    g_voix += PM.VOIX_LUFS - lufs_integre(voix_st)
    for l in lignes:
        l["m_max"] = lufs_m_max(stereo(l["y"] * lin(l["corr_db"] + g_voix)))
    m_ref = float(np.median([l["m_max"] for l in lignes]))

    # --- voix : « À demain ! » ------------------------------------------------------------------------
    class _X:  # ce que charger_a_demain lit
        fin, fin_from = X.fin, X.fin_from
    fin_v = PM.charger_a_demain(_X, "a_demain")
    m_traite, m_brut = lufs_m_max(stereo(fin_v["seg"])), lufs_m_max(stereo(fin_v["brut"]))
    g_fin_voix = m_ref + PM.A_DEMAIN_EXTRA_DB - m_traite
    g_fin_vs_fichier = (m_traite + g_fin_voix) - m_brut
    seg_fin = fin_v["seg"] * lin(g_fin_voix)
    voix_tot = voix_brute * lin(g_voix)
    a0 = fin_v["debut"]
    b0 = min(N, a0 + len(seg_fin))
    voix_tot[a0:b0] += seg_fin[: b0 - a0]
    voix_st, _ = limiteur(stereo(voix_tot), PM.VOIX_LUFS + PM.VOIX_CRETE_DB, anticip_ms=3.0, relache_ms=60.0)
    voix = voix_st[:, 0]
    duck = enveloppe_voix(voix)
    ev_db = 10 * np.log10(energie_trames(bande(voix) ** 2) + 1e-14)      # énergie de la voix par trame de 100 ms

    # --- repères --------------------------------------------------------------------------------------
    print("repères ...")
    pistes: list[Piste] = []
    for cue in sorted(X.data["cues"], key=lambda c: (c["image"], c["id"])):
        if cue["son"].startswith("musique") or cue["son"] == "_coupe_musique":
            avert(f"{cue['id']} : repère de musique ignoré (la musique est posée par le mixage)")
            continue
        p = rendre(cue, X)
        if p:
            pistes.append(p)

    # creux autour des clacs de premier plan (musique, ambiances, bruitages longs)
    creux = np.ones(N)           # facteur linéaire
    for p in pistes:
        if p.avant:
            t = p.image * SPF + int(0.011 * SR)
            a = max(0, t - int(CLAC_AVANT_S * SR))
            b = t + int(CLAC_TENUE_S * SR)
            c = b + int(CLAC_RELACHE_S * SR)
            bas = lin(CLAC_CREUX_DB)
            courbe = np.ones(N)
            courbe[a:b] = bas
            nr = min(c, N) - b
            if nr > 0:
                courbe[b:b + nr] = bas + (1 - bas) * (0.5 - 0.5 * np.cos(np.pi * np.arange(nr) / nr))
            na = min(a, int(0.02 * SR))
            if na > 0:
                courbe[a - na:a] = 1 - (1 - bas) * (0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na))
            creux = np.minimum(creux, courbe)
    duck_fac = {"amb": 10 ** (PM.DUCK_AMBIANCES_DB * duck / 20) * creux,
                "sfxd": 10 ** (PM.DUCK_BRUITAGES_LONGS_DB * duck / 20) * creux, "sfx": None}

    # anti-masquage
    masques = []
    for p in pistes:
        if p.leit:
            continue          # le leitmotiv n'est jamais baissé : son rôle est de ressortir (écarts mesurés dans le rapport)
        m, k = marge_masquage(p, duck_fac.get(p.bus), ev_db, N)
        if m < MASQUE_MARGE_DB:
            att = min(MASQUE_ATT_MAX_DB, MASQUE_MARGE_DB - m)
            p.donnees = p.donnees * lin(-att)
            p.gain_db -= att
            p.note += f"; BAISSÉ de {att:.1f} dB (anti-masquage : écart voix−son {m:.1f} dB vers {k * HOP / SR:.2f} s)"
            masques.append((p.cue_id, p.son, m, att, k * HOP / SR))

    bus = {k: np.zeros((N, 2)) for k in ("amb", "sfxd", "sfx")}
    for p in pistes:
        poser(bus[p.bus], p, duck_fac.get(p.bus) if p.bus != "sfx" else None)
    amb_nu = np.zeros((N, 2))
    for p in pistes:
        if p.bus == "amb":
            poser(amb_nu, p)

    # --- fin de marque ----------------------------------------------------------------------------
    print("fin de marque ...")
    marque = np.zeros((N, 2))
    prise_cle = f"a_demain_{fin_v['prise']}"
    for c in X.fin["cues"]:
        if c["son"].startswith("a_demain"):
            continue
        info = cat_marque.get(c["son"])
        fichier = PUBLIC / (c.get("fichier") or (info or {}).get("fichier", ""))
        if not info or not fichier.exists():
            avert(f"{c['id']} : « {c['son']} » (fin de marque) absent")
            continue
        src = en_stereo(lire_wav(fichier))
        g_ref = info.get("gain_db_par_prise", {}).get(prise_cle, info.get("gain_db_conseille", c.get("gain_db", 0.0)))
        g = float(g_ref) + g_fin_vs_fichier + PM.MARQUE_SONS_DB
        debut = (X.fin_from + int(c["image"])) * SPF
        out = src.copy()
        env = np.ones(len(out))
        nin = min(len(out), int(0.0005 * SR))
        env[:nin] *= fondu_cos(nin, True)
        if debut + len(out) > N:
            out, env = out[: N - debut], env[: N - debut]
        if debut + len(out) >= N - SPF:
            nf = min(len(out), FIN_FONDU_FINAL_IMAGES * SPF)
            env[len(out) - nf:] *= fondu_cos(nf, False)
        else:
            nf = min(len(out), int(0.005 * SR))
            env[len(out) - nf:] *= fondu_cos(nf, False)
        out = out * env[:, None] * lin(g)
        marque[debut: debut + len(out)] += out

    # --- musique ----------------------------------------------------------------------------------
    print("musique ...")
    mus = np.zeros((N, 2))
    mus_nu = np.zeros((N, 2))
    ref = en_stereo(lire_wav(PUBLIC / SON_DIR / "musique.wav"))
    env_debut = np.ones(N)
    nd = SPF
    env_debut[:nd] = fondu_cos(nd, True)
    # sécurité : la musique est déjà éteinte avant la fin de marque ; on assure un fondu de 6 images qui finit sur FIN_MARQUE.from
    env_fin = np.ones(N)
    nf = COUPURE_FONDU_IMAGES * SPF
    env_fin[X.fin_from * SPF - nf: X.fin_from * SPF] = fondu_cos(nf, False)
    env_fin[X.fin_from * SPF:] = 0.0
    somme_stems = np.zeros((N, 2))
    for nom in STEMS:
        st = en_stereo(lire_wav(PUBLIC / SON_DIR / f"musique_{nom}.wav"))[:N]
        if len(st) < N:
            st = np.pad(st, ((0, N - len(st)), (0, 0)))
        somme_stems += st
        base = lin(MUSIQUE_DB) * env_debut * env_fin
        mus_nu += st * base[:, None]
        mus += st * (base * (10 ** (DUCK_STEMS_DB[nom] * duck / 20)) * creux)[:, None]
    residu = db(np.abs(somme_stems - ref[:N]).max()) if len(ref) >= N else float("nan")
    mus = filtre(mus, biquad("peak", 2500, -2.0, 0.7))
    mus_nu = filtre(mus_nu, biquad("peak", 2500, -2.0, 0.7))
    # réglage lent de la musique : écart voix − musique ramené vers MUSIQUE_ECART_CIBLE_DB phrase par phrase
    noeuds_t, noeuds_c, corr_mus = [0.0], [0.0], []
    for l in lignes:
        a = l["from"] * SPF
        b = min(N, a + len(l["y"]))
        d = e_k(voix_st[a:b]) - e_k(mus[a:b])
        c = float(np.clip(d - MUSIQUE_ECART_CIBLE_DB, *MUSIQUE_CORR_MAX))   # trop près de la voix -> la musique baisse
        corr_mus.append((l["id"], d, c))
        noeuds_t.append((a + b) / 2 / SR)
        noeuds_c.append(c)
    noeuds_t.append(N / SR)
    noeuds_c.append(noeuds_c[-1])
    courbe = 10 ** (np.interp(np.arange(N) / SR, noeuds_t, noeuds_c) / 20)
    mus *= courbe[:, None]
    mus_nu *= courbe[:, None]
    # creux de la voix autour des clacs de premier plan
    voix_st = voix_st * (creux ** (CLAC_VOIX_CREUX_DB / CLAC_CREUX_DB))[:, None]
    return {"N": N, "voix": voix_st, "duck": duck, "mus": mus, "mus_nu": mus_nu, "amb": bus["amb"], "sfxd": bus["sfxd"],
            "sfx": bus["sfx"], "fin": marque, "pistes": pistes, "lignes": lignes, "g_voix": g_voix, "m_ref": m_ref,
            "masques": masques, "corr_mus": corr_mus, "residu_stems_db": residu, "fin_voix": fin_v, "creux": creux, "duck_fac": duck_fac}


# =====================================================================================================
# 4. Mesures
# =====================================================================================================
def e_k(x: np.ndarray) -> float:
    """Niveau pondéré K (dB, énergie moyenne) d'un morceau stéréo."""
    if len(x) < 10:
        return -120.0
    xk = pondere_k(x)
    return float(10 * np.log10((xk ** 2).sum(axis=1).mean() + 1e-20) - 0.691)


def mesures_phrases(M: dict, X: Contexte, ecrit: np.ndarray, g: float) -> list:
    out = []
    reste = M["mus"] + M["amb"] + M["sfxd"] + M["sfx"]
    for l in M["lignes"]:
        a = l["from"] * SPF
        b = min(M["N"], a + len(l["y"]))
        v = e_k(M["voix"][a:b] * g)
        mu = e_k(M["mus"][a:b] * g)
        am = e_k(M["amb"][a:b] * g)
        sf = e_k((M["sfx"][a:b] + M["sfxd"][a:b]) * g)
        re_ = e_k(reste[a:b] * g)
        # dégagement par mot : voix / reste dans 300-3400 Hz
        pires = []
        for m in l["mots"]:
            ma, mb = m["image"] * SPF, max(m["image"] * SPF + int(0.08 * SR), m["fin"] * SPF)
            ev = float(np.mean(bande(M["voix"][ma:mb]) ** 2) + 1e-14)
            er = float(np.mean(bande(reste[ma:mb]) ** 2) + 1e-14)
            pires.append((10 * np.log10(ev / er), m["mot"], m["image"]))
        pires.sort()
        out.append({"id": l["id"], "voix": v, "musique": mu, "ambiances": am, "bruitages": sf, "reste": re_,
                    "ecart_musique": v - mu, "ecart_reste": v - re_, "pire_mot": pires[0], "n_mots_lt6": sum(1 for p in pires if p[0] < 6.0)})
    return out


def mesure_clacs(M: dict, somme_pre: np.ndarray, y: np.ndarray, g: float) -> list:
    """Pour chaque clac : relèvement de l'énergie du mix (passe-haut 400 Hz) dans les 120 ms qui suivent l'attaque, par
    rapport au même mix sans ce clac ; crête du clac dans le mix final ; crête de la voix dans la phrase en cours."""
    res = []
    for p in M["pistes"]:
        if not p.leit:
            continue
        t = p.image * SPF + int(0.011 * SR)
        a, b = t, t + int(0.12 * SR)
        sans = somme_pre.copy()
        poser(sans, Piste(p.cue_id, p.son, "x", p.debut, -p.donnees, 0, "", p.image))
        hp = lambda x: filtre(x[max(0, a - 2400): b], biquad("hp", 400, q=0.707))[-(b - a):]
        e1 = float(np.mean(hp(somme_pre) ** 2) + 1e-14)
        e0 = float(np.mean(hp(sans) ** 2) + 1e-14)
        pic = db(np.abs(y[a - 800: b]).max())
        pv = db(np.abs(M["voix"][a - SR: a + SR] * g).max())
        res.append({"id": p.cue_id, "image": p.image, "avant": p.avant, "releve_db": 10 * np.log10(e1 / e0), "crete_dbfs": pic,
                    "crete_voix_proche_dbfs": pv, "gain_db": p.gain_db})
    return res


# =====================================================================================================
# 5. Rapport
# =====================================================================================================
def rapport(chemin: Path, X: Contexte, M: dict, info: dict, ff: dict, extra: dict) -> None:
    L = ["Mixage « les castors parachutés » — généré par audio/parachute_mix.py", ""]
    L.append(f"Durée : {X.duration} images = {X.duration / FPS:.3f} s ; fin de marque à l'image {X.fin_from}")
    L.append(f"Mesure ffmpeg ebur128 : {ff['I']:.2f} LUFS intégrés, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU")
    L.append(f"Mesure interne : {extra['I_int']:.2f} LUFS, crête vraie {extra['TP_int']:.2f} dBTP, échantillons saturés : {extra['nb_sat']}")
    L.append(f"Master : gain {info['gain_master_db']:+.2f} dB, réduction max du limiteur {info['reduction_max_db']:.2f} dB, "
             f"{info['part_limitee'] * 100:.1f} % du temps à plus de 0,2 dB")
    L.append(f"Somme des stems de musique vs musique.wav : {M['residu_stems_db']:.1f} dBFS (résidu)")
    L.append("")
    L.append("Réglage lent de la musique (écart voix−musique avant / correction) : " + "  ".join(f"{i} {d:.1f}/{c:+.1f}" for i, d, c in M["corr_mus"]))
    L.append("Loudness par bus (intégré, pré-master) : " + "  ".join(f"{k} {v:.1f}" for k, v in extra["bus_I"].items()))
    L.append("")
    L.append("PHRASE PAR PHRASE (niveau K moyen sur la phrase, post-master, dB) ; écart = voix − autre")
    L.append("  id    voix  musique  ambiance  bruitages  | voix−musique  voix−(tout le reste)  | mot le moins dégagé (voix/reste dB) ; mots < 6 dB")
    for p in extra["phrases"]:
        pm = p["pire_mot"]
        L.append(f"  {p['id']}  {p['voix']:6.1f} {p['musique']:7.1f} {p['ambiances']:8.1f} {p['bruitages']:9.1f}  |  {p['ecart_musique']:6.1f}"
                 f"        {p['ecart_reste']:6.1f}          |  « {pm[1]} » (img {pm[2]}) {pm[0]:.1f} ; {p['n_mots_lt6']}")
    L.append("")
    L.append("LEITMOTIV « clac » (caisse_clac_*)")
    for c in extra["clacs"]:
        L.append(f"  {c['id']:22s} img {c['image']:5d}  {'premier plan' if c['avant'] else 'arrière-plan'}  gain {c['gain_db']:+.1f} dB  "
                 f"relèvement (>400 Hz, 120 ms) {c['releve_db']:+.1f} dB  crête {c['crete_dbfs']:.1f} dBFS (voix proche : {c['crete_voix_proche_dbfs']:.1f})")
    L.append("")
    L.append("ANTI-MASQUAGE : repères baissés pour ne pas couvrir un mot")
    if M["masques"]:
        for i, s, m, att, t in M["masques"]:
            L.append(f"  {i:24s} {s:18s} écart voix−son {m:5.1f} dB vers {t:.2f} s -> -{att:.1f} dB")
    else:
        L.append("  (aucun)")
    L.append("")
    L.append("REPÈRES POSÉS")
    for p in sorted(M["pistes"], key=lambda q: q.debut):
        L.append(f"  {p.debut / SR:7.3f} s -> {p.fin / SR:7.3f} s  {p.cue_id:24s} {p.son:18s} {p.note}")
    L.append("")
    L.append("BOUCLES : fin de chaque boucle vs fin de son plan")
    for p in M["pistes"]:
        if p.bus == "amb":
            L.append(f"  {p.cue_id:20s} {p.son:16s} finit à l'image {p.fin / SPF:.1f}")
    L.append("")
    L.append("Contrôle des débuts/fins : début " + f"{extra['debut_db']:.1f} dBFS, fin {extra['fin_db']:.1f} dBFS, dernier échantillon {extra['dernier']:+.5f}")
    if AVERT:
        L.append("")
        L.append("AVERTISSEMENTS")
        L += ["  " + a for a in AVERT]
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text("\n".join(L), encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="store_true")
    args = ap.parse_args()
    catalogue = json.loads((SRC / "sons.json").read_text(encoding="utf-8"))
    data = extraire_cues(args.cache)
    X = Contexte(data, catalogue)
    print(f"{len(data['cues'])} repères, {len(data['voix'])} phrases, {X.duration} images ({X.duration / FPS:.3f} s), fin de marque {X.fin_from}")
    M = construire(X)
    somme = M["voix"] + M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    print("master ...")
    y, info = master(somme)
    g = lin(info["gain_master_db"])
    ecrire_wav16(MIX_PUBLIC, y)
    MIX_OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(MIX_PUBLIC, MIX_OUT)
    ecrit = lire_wav(MIX_PUBLIC)
    ff = mesure_ffmpeg(MIX_PUBLIC)
    brut = wavfile.read(str(MIX_PUBLIC))[1]
    extra = {
        "I_int": lufs_integre(ecrit), "TP_int": crete_vraie_db(ecrit),
        "nb_sat": int(((brut == 32767) | (brut == -32768)).sum()),
        "bus_I": {k: lufs_integre(M[k]) for k in ("voix", "mus", "amb", "sfxd", "sfx", "fin")},
        "phrases": mesures_phrases(M, X, ecrit, g),
        "clacs": mesure_clacs(M, somme, ecrit, g),
        "fin_db": db(np.sqrt((ecrit[-2400:] ** 2).mean())), "debut_db": db(np.sqrt((ecrit[:2400] ** 2).mean())),
        "dernier": float(ecrit[-1].mean()),
    }
    rapport(RAPPORT, X, M, info, ff, extra)
    print(f"mix : {ff['I']:.2f} LUFS, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU, durée {len(ecrit) / SR:.3f} s")
    print("fichier :", MIX_PUBLIC)
    print("rapport :", RAPPORT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
