#!/usr/bin/env python
"""Mixage de la bande-son de la vidéo « la Grande Pyramide » (série CHANTIERS, ≈ 42,5 s, 30 i/s, 48 kHz stéréo).

Relancer (depuis n'importe où) :
    python audio/pyramide_mix.py            # extrait les repères (esbuild + node), mixe, mesure, écrit tout
    python audio/pyramide_mix.py --cache    # réutilise les repères du dernier passage (pas d'esbuild)
    python audio/pyramide_mix.py --variante # écrit dans out/blocs/pyramide/mix_variantes/ sans toucher au mix officiel

Quand le minutage ou les repères d'un chapitre changent (timing.ts, CUES_C1 … CUES_C5) :
    python audio/pyramide_sons.py --seulement musique    # recale la musique, toc_accelere, vague_ravalement, riser_arete
    python audio/pyramide_mix.py                         # puis le mixage (tout est relu du TypeScript, rien n'est en dur)

Entrées
  - voix        public/blocs/pyramide/voix/L01..L11.wav (voix ElevenLabs « Corentin » découpée dans une prise continue),
                posées à VOIX[i].from (images) de timing.ts ;
  - repères     CUES_C1 … CUES_C5 exportés par les chapitres + `fin` (la fin de marque : FIN_MARQUE et CUES_FIN du module
                src/blocs/marque), via audio/pyramide_cues.ts compilé avec esbuild puis exécuté avec node ; le JSON est mis
                en cache dans out/blocs/pyramide/mix_tmp/cues.json ;
  - sons        src/blocs/pyramide/sons.json + public/blocs/pyramide/son/*.wav (bruitages, ambiances, musique et ses 4 stems) ;
  - marque      src/blocs/marque/sons.json + public/blocs/marque/son/*.wav (bouton, signature, étincelle) et la voix
                « À demain ! » public/blocs/marque/voix/a_demain.mp3 (MP3 décodé par ffmpeg).
Sorties
  - public/blocs/pyramide/mix.wav (+ copie out/blocs/pyramide/mix.wav) : 48 kHz, 16 bits, stéréo, durée = DURATION / 30 s
    EXACTEMENT, −14 LUFS intégrés, crête vraie ≤ −1 dBTP ;
  - out/blocs/pyramide/mix_rapport.txt : repères placés (en secondes), sons manquants, règles appliquées, niveaux ;
  - out/blocs/pyramide/mix_controle.png (+ _fin.png, _toc.png) : forme d'onde, courbes de niveau par bus, piste de chaque son,
    zoom sur la coupure de la musique et la fin de marque, zoom sur chaque « toc » du leitmotiv.

AUCUN numéro d'image n'est écrit en dur : tout dérive du minutage courant (SHOTS, VOIX, FIN_MARQUE, CUES_C1…C5, CUES_FIN,
tous exportés par le TypeScript). Quand le minutage change, relancer ce script suffit.

Principes (repris du mixage de la vidéo 1, src/blocs/barrage ; ce qui est propre à la pyramide est marqué ★)
  * Placement à l'échantillon près : début = image × 1600 (48 000 / 30).
  * Convention de gain des repères : `gain_db` d'un repère = gain ABSOLU appliqué au fichier du catalogue (dont la
    crête est normalisée à −1 dBFS), comme l'indique sons.json (« niveau de mixage = gain_db_conseille »). Quand un chapitre
    n'en donne pas, on prend `gain_db_conseille`. Plafond : un repère ne peut pas dépasser `gain_db_conseille`. Ensuite :
    réglage global par bus (BUS_*_DB) et crête d'un bruitage ramenée à au moins 4 dB sous la crête de la voix.
  * ★ Le leitmotiv « toc » (S01, S02 : toc_a / toc_b / toc_c à la pose de chaque bloc ; aussi le toc de la coupe de S03 et le
    gros toc de S04) est réglé par MESURE (regler_leitmotiv) : chaque coup relève l'énergie du mix de 4 dB dans les 120 ms qui
    suivent son attaque, après un passe-haut à 300 Hz (haut-parleur de téléphone), sans dépasser la crête de la voix. Le rapport
    donne, pour chaque toc, ce relèvement en pleine bande et en bande « téléphone », et son niveau par rapport à la voix.
  * ★ Les sons marqués « caler la FIN » dans le catalogue (glisse_bloc, tics_roulement, riser_arete) sont posés pour que la
    fin du FICHIER tombe à l'échantillon près sur l'image d'arrivée (image du repère + round(durée × 30), ou l'image de la
    coupure de la musique pour la montée de S11).
  * ★ Les ambiances d'un même son répétées par des chapitres voisins (chantier S09 + S10, foule S09 + S10, vent S01 + S03) sont
    FUSIONNÉES en un seul tapis continu (sinon la boucle repartirait de son début à chaque repère : un saut audible).
  * ★ Un repère de son `_coupe_musique` n'est pas un son : à cette image la musique (les 4 stems) se COUPE net (fondu de 40 ms
    centré sur l'image, la réverbération meurt avec elle) ; seul le vent reste jusqu'à la fin du dernier plan.
  * ★ Quelques sons dont l'action à l'image est plus serrée que dans le fichier (gorgées, gouttes, patin du labo) sont découpés
    en extraits recalés un par un sur l'image de chaque geste (règle « segments »).
  * Coupe franche de la fin de marque : aucun son de l'histoire ne passe de l'autre côté de FIN_MARQUE.from (fondu sur les
    dernières images pour ceux qui dépasseraient) ; la fin de marque a son propre mixage (voix, bouton, signature, étincelle).
  * Ducking : la musique (par stems, −8 à −9 dB), les ambiances (−9 dB) et les bruitages longs (−6 dB) baissent sous la voix,
    avec anticipation, maintien et relâche douce.
  * Voix ElevenLabs : passe-haut 90 Hz, creux large à 300 Hz, présence de 1 dB à 3 kHz, creux de 2 dB à 8 kHz, de-esser
    5,5-10,5 kHz, compresseur doux, niveau commun (écart de chaque phrase ramené à ± 4 dB de la moyenne).
  * Master : gain pour −14 LUFS intégrés (BS.1770-4, mesuré aussi avec ffmpeg ebur128), limiteur à anticipation
    suréchantillonné ×4 (crête vraie ≤ −1 dBTP), dither TPDF à la conversion en 16 bits.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from scipy.signal import lfilter, resample_poly

try:  # sorties en UTF-8 même sous Windows
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:  # pragma: no cover
    pass

# =====================================================================================================
# 0. Réglages (tout ce qui se règle à l'oreille est ici)
# =====================================================================================================
SR = 48000
FPS = 30
SPF = SR // FPS  # 1600 échantillons par image

CIBLE_LUFS = -14.0          # loudness intégré final
PLAFOND_DBTP = -1.0         # crête vraie maximale
MARGE_LIMITEUR_DB = 0.12    # le limiteur vise PLAFOND - marge (les mesures ffmpeg varient de ~0,05 dB)

# Niveaux « avant master » (le master ajoute ensuite quelques dB communs à tout le monde).
VOIX_LUFS = -16.5           # loudness intégré de la voix seule, après traitement
# (tour 1 : -0,5 -> +1,5 dB, et le ducking creusé d'autant ci-dessous : même niveau sous la voix, 2 dB de plus dans les silences)
MUSIQUE_DB = 1.5           # gain de la musique (fichier à −18,9 LUFS -> ≈ −19,4 LUFS avant ducking, ≈ −28 pendant la voix)
BUS_AMBIANCES_DB = 6.0      # réglage global des ambiances (en plus des gains par repère ; le catalogue les vise à −32 LUFS)
BUS_BRUITAGES_DB = -3.0     # réglage global des bruitages (appliqué dans le gain de chaque repère ; ne touche pas le leitmotiv)
PIC_BRUITAGES_REL_VOIX_DB = -4.0   # la crête d'un bruitage reste au moins 4 dB sous la crête de la voix (clics, tics)
VOIX_CRETE_DB = 12.0        # la crête de la voix ne dépasse pas son loudness de plus de 12 dB (limiteur doux sur la voix)
EGALISATION_MAX_DB = 4.0    # une phrase dite plus bas/haut que les autres est recalée vers la moyenne, d'au plus ± 4 dB
LEITMOTIV_REL_VOIX_DB = -1.0   # ★ gain de DÉPART d'un « toc » : loudness momentané max = celui de la voix (médiane des phrases) − 1 dB
# ★ réglage fin de chaque « toc » (regler_leitmotiv) : il relève l'énergie du mix de LEIT_RELEVE_TEL_CIBLE_DB dans les 120 ms qui suivent
# son attaque, mesurée APRÈS un passe-haut à 300 Hz (haut-parleur de téléphone), dans des bornes : crête ≤ LEIT_CRETE_MAX_DBFS avant
# master (la voix culmine à −4,5), loudness momentané max entre voix + LEIT_REL_MIN_DB et voix + LEIT_REL_MAX_DB
LEIT_RELEVE_TEL_CIBLE_DB = 6.0      # (tour 2 : 4 -> 6 dB, mesurés après un passe-haut à 400 Hz au lieu de 300)
LEIT_CRETE_MAX_DBFS = -4.0           # (tour 2 : -5 -> -4)
LEIT_REL_MIN_DB, LEIT_REL_MAX_DB = -5.0, 1.0      # (tour 2 : plafond -0,5 -> +1 : le toc refait est plus médium, il masque moins la voix)
# ★ « toc accéléré » de S03 (la montée par paquets, sous « Pendant une vingtaine d'années, selon la tradition ») : loudness momentané
# max du son seul = celui de la voix (médiane des phrases) + cet écart. À −3 dB il pesait −2,4 dB d'énergie par rapport à la voix sur toute
# la phrase L03 (voix seulement +1,6 dB au-dessus du reste, 64 % dégagée) ; à −7 dB : +4,7 dB et 75 % (mesuré, revue de reprise).
ACCELERE_REL_VOIX_DB = -7.0

# ---- Fin de marque « Le Monde en Blocs » (FIN_MARQUE.from -> DURATION) ------------------------------------------
# Prise de la voix « À demain ! » : la n° 2 (décision du 10/10/2026, src/blocs/barrage/CONTRAT.md), copiée sous le nom
# canonique public/blocs/marque/voix/a_demain.mp3 ; audio/pyramide_cues.ts en tire le calage (calageVoixFin(2)).
A_DEMAIN = "a_demain"
A_DEMAIN_PRISE = {"a_demain": 2}                       # nom du fichier -> numéro de prise (calage, gains)
MARQUE_SONS_DB = 0.0         # réglage global du bouton, de la signature et de l'étincelle (la voix n'est pas touchée)
A_DEMAIN_EXTRA_DB = 0.0     # « À demain ! » au même loudness momentané que la médiane des phrases de la narration + cet écart
A_DEMAIN_FONDU_ENTREE_S = 0.012    # le fichier est rogné dans le souffle qui précède « À » : petit fondu d'entrée
A_DEMAIN_FONDU_SORTIE_S = 0.060    # fondu après couper_apres_s (sons.json)
FIN_FONDU_FINAL_IMAGES = 6         # l'étincelle (0,7 s) finit pile à la dernière image : fondue sur les 6 dernières images
COUPURE_FONDU_IMAGES = 6           # fondu des sons de l'histoire qui dépasseraient la coupe franche vers la fin de marque

# ★ Coupure de la musique (repère `_coupe_musique`) : fondu de 40 ms centré sur l'image du repère
COUPE_MUSIQUE_AVANT_S = 0.02
COUPE_MUSIQUE_APRES_S = 0.02
MUSIQUE_FONDU_ENTREE_IMAGES = 1      # (tour 2 : 4 -> 1 : le son existe dès la première image)

# Ducking sous la voix (consigne : −8 à −10 dB, attaque et relâche douces)
DUCK_STEMS_DB = {"melodie": -11.0, "nappe": -11.0, "basse": -10.0, "percussions": -10.0}
DUCK_AMBIANCES_DB = -9.0
DUCK_BRUITAGES_LONGS_DB = -6.0
DUCK_ATTAQUE_S = 0.08       # constante de temps de descente (la voix est annoncée 0,10 s à l'avance)
# (tour 1 des corrections : relâche 0,35 -> 0,15 s et maintien 0,40 -> 0,12 s : la musique REMONTE dans les silences entre
# deux phrases ; avant, elle restait baissée 98 % du temps et le son s'effondrait à chaque fin de phrase)
DUCK_RELACHE_S = 0.15       # constante de temps de remontée
DUCK_MAINTIEN_S = 0.12      # on ne remonte pas pendant les respirations plus courtes que ça
DUCK_ANTICIPATION_S = 0.10
DUCK_SEUIL_DB = -48.0       # niveau RMS (10 ms) au-dessus duquel la voix est « présente »

# Sons « longs » qui gênent la voix : ducking léger (les autres bruitages ne sont pas touchés)
BRUITAGES_LONGS = {"whoosh_recul", "tics_roulement"}
# Sons non bouclés qui sont des fonds : rangés avec les ambiances (ducking des ambiances)
FONDS = {"vent_seul"}

STEMS = ["melodie", "basse", "nappe", "percussions"]

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
PYRAMIDE = PROJET / "src" / "blocs" / "pyramide"
PUBLIC = PROJET / "public"
MARQUE = PROJET / "src" / "blocs" / "marque"
SORTIE_OUT = PROJET / "out" / "blocs" / "pyramide"
VARIANTES = SORTIE_OUT / "mix_variantes"
TMP = SORTIE_OUT / "mix_tmp"
CUES_JSON = TMP / "cues.json"
MIX_PUBLIC = PUBLIC / "blocs" / "pyramide" / "mix.wav"
MIX_OUT = SORTIE_OUT / "mix.wav"
RAPPORT = SORTIE_OUT / "mix_rapport.txt"
PNG = SORTIE_OUT / "mix_controle.png"
SON_DIR = "blocs/pyramide/son"

AVERT: list[str] = []   # avertissements, repris dans le rapport


def avert(msg: str) -> None:
    AVERT.append(msg)
    print("  ! " + msg)


# =====================================================================================================
# 1. Extraction des repères (TypeScript -> JSON)
# =====================================================================================================
def extraire_cues(utiliser_cache: bool) -> dict:
    """Compile audio/pyramide_cues.ts avec esbuild, l'exécute avec node et lit le JSON imprimé."""
    TMP.mkdir(parents=True, exist_ok=True)
    if utiliser_cache and CUES_JSON.exists():
        print("repères : cache", CUES_JSON)
        return json.loads(CUES_JSON.read_text(encoding="utf-8"))
    bundle = TMP / "cues.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [
        npx, "esbuild", str(ICI / "pyramide_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
        f"--outfile={bundle}", "--log-level=error",
    ] + [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "svg", "wav", "mp3", "woff", "woff2", "ttf")]
    try:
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
    except Exception as e:  # repli : dernier JSON valide
        if CUES_JSON.exists():
            avert(f"extraction des repères impossible ({str(e)[:300]}) : repli sur le cache {CUES_JSON.name}")
            return json.loads(CUES_JSON.read_text(encoding="utf-8"))
        raise



# =====================================================================================================
# 2. Outils audio
# =====================================================================================================
def lire_wav(chemin: Path) -> np.ndarray:
    sr, x = wavfile.read(str(chemin))
    if sr != SR:
        raise ValueError(f"{chemin.name} : {sr} Hz (48 000 attendu)")
    if x.dtype == np.int16:
        x = x.astype(np.float64) / 32768.0
    elif x.dtype == np.int32:
        x = x.astype(np.float64) / 2147483648.0
    else:
        x = x.astype(np.float64)
    return x


def lire_mp3_mono(chemin: Path) -> np.ndarray:
    """Décode un MP3 (ou tout fichier lisible par ffmpeg) en mono 48 kHz, flottant. ffmpeg retire lui-même le retard de
    l'encodeur MP3 (en-tête LAME) : le temps 0 est celui du premier échantillon utile."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(chemin), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                       capture_output=True)
    if r.returncode != 0 or not r.stdout:
        raise RuntimeError(f"ffmpeg n'a pas pu décoder {chemin} : {r.stderr.decode('utf-8', 'replace')[-400:]}")
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)


def en_stereo(x: np.ndarray) -> np.ndarray:
    if x.ndim == 1:
        return np.stack([x, x], axis=1)
    if x.shape[1] == 1:
        return np.concatenate([x, x], axis=1)
    return x[:, :2]


def db(x: float) -> float:
    return 20.0 * np.log10(max(abs(x), 1e-12))


def lin(d: float) -> float:
    return 10.0 ** (d / 20.0)


# --- Loudness BS.1770-4 (coefficients à 48 kHz) ---------------------------------------------------
_K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
_K2 = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def pondere_k(x: np.ndarray) -> np.ndarray:
    y = lfilter(_K1[0], _K1[1], x, axis=0)
    return lfilter(_K2[0], _K2[1], y, axis=0)


def _energie_blocs(xk: np.ndarray, fenetre_s: float, pas_s: float) -> np.ndarray:
    """Énergie moyenne (somme des canaux) par fenêtre glissante : tableau (nb_fenetres,)."""
    if xk.ndim == 1:
        xk = xk[:, None]
    n = int(round(fenetre_s * SR))
    h = int(round(pas_s * SR))
    carre = (xk ** 2).sum(axis=1)
    cs = np.concatenate([[0.0], np.cumsum(carre)])
    if len(carre) < n:
        return np.array([carre.mean() if len(carre) else 0.0])
    debuts = np.arange(0, len(carre) - n + 1, h)
    return (cs[debuts + n] - cs[debuts]) / n


def lufs_integre(x: np.ndarray) -> float:
    """Loudness intégré (portes -70 LUFS et -10 LU), BS.1770-4."""
    e = _energie_blocs(pondere_k(x), 0.4, 0.1)
    l = -0.691 + 10 * np.log10(e + 1e-20)
    gardes = e[l > -70.0]
    if len(gardes) == 0:
        return -70.0
    seuil = -0.691 + 10 * np.log10(gardes.mean()) - 10.0
    gardes = e[l > max(seuil, -70.0)]
    if len(gardes) == 0:
        return -70.0
    return float(-0.691 + 10 * np.log10(gardes.mean()))


def courbe_lufs(x: np.ndarray, fenetre_s: float, pas_s: float = 0.1) -> tuple[np.ndarray, np.ndarray]:
    """(temps du centre de fenêtre en s, LUFS) pour une fenêtre glissante (0,4 s = momentané, 3 s = court terme)."""
    xk = pondere_k(x)
    e = _energie_blocs(xk, fenetre_s, pas_s)
    t = np.arange(len(e)) * pas_s + fenetre_s / 2
    return t, -0.691 + 10 * np.log10(e + 1e-20)


def lufs_m_max(x: np.ndarray) -> float:
    """Loudness momentané (fenêtre de 0,4 s) maximal d'un signal stéréo."""
    if len(x) < int(0.4 * SR) + 2:
        x = np.pad(x, ((0, int(0.4 * SR) + 2 - len(x)), (0, 0)))
    _, l = courbe_lufs(x, 0.4, 0.05)
    return float(l.max())


def crete_vraie_db(x: np.ndarray) -> float:
    """Crête vraie (suréchantillonnage ×4) en dBFS."""
    y = resample_poly(x, 4, 1, axis=0)
    return db(np.abs(y).max())


def mesure_ffmpeg(chemin: Path) -> dict:
    """Mesure indépendante par ffmpeg ebur128 (intégré, LRA, crête vraie)."""
    r = subprocess.run(
        ["ffmpeg", "-nostats", "-hide_banner", "-i", str(chemin), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    t = r.stderr
    resume = t[t.rfind("Summary:"):] if "Summary:" in t else t
    def trouve(motif):
        m = re.search(motif, resume)
        return float(m.group(1)) if m else float("nan")
    return {
        "I": trouve(r"I:\s+(-?[\d.]+)\s+LUFS"),
        "LRA": trouve(r"LRA:\s+(-?[\d.]+)\s+LU"),
        "TP": trouve(r"Peak:\s+(-?[\d.]+)\s+dBFS"),
    }


# --- Filtres RBJ ---------------------------------------------------------------------------------
def biquad(kind: str, f0: float, gain_db: float = 0.0, q: float = 0.707):
    a_ = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / SR
    cw, sw = np.cos(w0), np.sin(w0)
    alpha = sw / (2 * q)
    if kind == "peak":
        b = [1 + alpha * a_, -2 * cw, 1 - alpha * a_]
        a = [1 + alpha / a_, -2 * cw, 1 - alpha / a_]
    elif kind == "hshelf":
        sq = 2 * np.sqrt(a_) * alpha
        b = [a_ * ((a_ + 1) + (a_ - 1) * cw + sq), -2 * a_ * ((a_ - 1) + (a_ + 1) * cw), a_ * ((a_ + 1) + (a_ - 1) * cw - sq)]
        a = [(a_ + 1) - (a_ - 1) * cw + sq, 2 * ((a_ - 1) - (a_ + 1) * cw), (a_ + 1) - (a_ - 1) * cw - sq]
    elif kind == "hp":
        b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
        a = [1 + alpha, -2 * cw, 1 - alpha]
    elif kind == "lp":
        b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]
        a = [1 + alpha, -2 * cw, 1 - alpha]
    else:
        raise ValueError(kind)
    b = np.array(b) / a[0]
    a = np.array(a) / a[0]
    return b, a


def filtre(x: np.ndarray, *filtres) -> np.ndarray:
    for b, a in filtres:
        x = lfilter(b, a, x, axis=0)
    return x


def fondu_cos(n: int, montant: bool) -> np.ndarray:
    """Rampe douce 0 -> 1 (montant) ou 1 -> 0, sur n échantillons."""
    if n <= 0:
        return np.zeros(0)
    t = (np.arange(n) + 0.5) / n
    r = 0.5 - 0.5 * np.cos(np.pi * t)
    return r if montant else r[::-1]


def suivi_asym(cible: np.ndarray, pas_s: float, tau_montee: float, tau_descente: float, init: float = 0.0) -> np.ndarray:
    """Filtre à un pôle asymétrique : monte avec tau_montee, redescend avec tau_descente."""
    am = 1 - np.exp(-pas_s / tau_montee)
    ad = 1 - np.exp(-pas_s / tau_descente)
    sortie = np.empty(len(cible))
    v = init
    for i, c in enumerate(cible):
        v += (c - v) * (am if c > v else ad)
        sortie[i] = v
    return sortie


def vers_echantillons(courbe: np.ndarray, pas_s: float, n: int) -> np.ndarray:
    """Interpole une courbe échantillonnée tous les pas_s (valeur au centre de chaque pas) à la fréquence audio."""
    t = (np.arange(len(courbe)) + 0.5) * pas_s
    return np.interp(np.arange(n) / SR, t, courbe)


# =====================================================================================================
# 3. Voix : chaîne de traitement + enveloppe de ducking
# =====================================================================================================
def compresseur(x: np.ndarray, seuil_db: float, ratio: float, genou_db: float, attaque_ms: float, relache_ms: float,
                anticipation_ms: float) -> tuple[np.ndarray, np.ndarray]:
    """Compresseur feed-forward à 1 kHz de contrôle (détection RMS 4 ms). Retourne (signal, réduction en dB <= 0)."""
    hop = SR // 1000
    n = len(x)
    nb = n // hop
    carre = (x[: nb * hop] ** 2).reshape(nb, hop).mean(axis=1)
    carre = uniform_filter1d(carre, 4, mode="nearest")
    niv = 10 * np.log10(carre + 1e-12)
    over = niv - seuil_db
    sortie = np.where(
        2 * over < -genou_db, niv,
        np.where(2 * np.abs(over) <= genou_db,
                 niv + (1 / ratio - 1) * (over + genou_db / 2) ** 2 / (2 * genou_db),
                 seuil_db + over / ratio),
    )
    red = niv - sortie  # >= 0
    lisse = suivi_asym(red, 0.001, attaque_ms / 1000, relache_ms / 1000)
    dec = int(round(anticipation_ms))
    if dec > 0:
        lisse = np.concatenate([lisse[dec:], np.repeat(lisse[-1:], dec)])
    gain = -vers_echantillons(lisse, 0.001, n)
    return x * 10 ** (gain / 20), gain


def _bande(x: np.ndarray, f1: float, f2: float) -> np.ndarray:
    """Bande passante f1-f2 (2 passe-haut + 2 passe-bas de Butterworth 2 pôles)."""
    return filtre(x, biquad("hp", f1, q=0.707), biquad("hp", f1, q=0.707), biquad("lp", f2, q=0.707), biquad("lp", f2, q=0.707))


def desser(x: np.ndarray, f1: float = 5500.0, f2: float = 10500.0, seuil_db: float = -15.0, ratio: float = 3.5,
           max_db: float = 9.0) -> np.ndarray:
    """De-esser à bande séparée : quand l'énergie 5,5-10,5 kHz dépasse (seuil_db) celle du médium 300-3500 Hz, la bande
    sibilante seule est baissée (ratio, au plus max_db). Détection toutes les 2 ms, attaque 3 ms, relâche 40 ms."""
    sib = _bande(x, f1, f2)
    ref = _bande(x, 300.0, 3500.0)
    hop = SR // 500
    n = len(x) // hop
    if n < 2:
        return x
    es = 10 * np.log10((sib[: n * hop] ** 2).reshape(n, hop).mean(axis=1) + 1e-14)
    er = 10 * np.log10((ref[: n * hop] ** 2).reshape(n, hop).mean(axis=1) + 1e-14)
    rap = np.where(er > -60.0, es - er, -60.0)
    red = np.minimum(max_db, np.maximum(0.0, rap - seuil_db) * (1.0 - 1.0 / ratio))
    red = suivi_asym(red, 0.002, 0.003, 0.040)
    g = 10 ** (-vers_echantillons(red, 0.002, len(x)) / 20)
    return x + (g - 1.0) * sib


def traiter_voix(x: np.ndarray) -> np.ndarray:
    """Chaîne de la voix ElevenLabs (mono). Mesurée sur L01-L10 (tiers d'octave, rapport au tiers de 1 kHz) : la prise
    est chaude (250-500 Hz à +9 dB) et brillante (bosse de sibilance à 8 kHz, −1 dB). On reste MODÉRÉ : on ne
    rajoute pas d'« air » (l'ancienne chaîne, faite pour une voix terne, ajoutait 3 dB de 2 à 16 kHz et rendait la voix
    agressive).
      passe-haut 90 Hz ; creux large −3 dB à 300 Hz (le grave-médium se bat avec la basse et la marimba) ;
      présence +1 dB à 3 kHz ; creux −2 dB à 8 kHz ; de-esser 5,5-10,5 kHz ; compresseur doux (2:1)."""
    y = filtre(
        x,
        biquad("hp", 90, q=0.707),
        biquad("peak", 300, -3.0, 0.7),
        biquad("peak", 3000, +1.0, 1.2),
        biquad("peak", 8000, -2.0, 1.4),
    )
    y = desser(y)
    y, _ = compresseur(y, seuil_db=-24.0, ratio=2.0, genou_db=10.0, attaque_ms=8, relache_ms=140, anticipation_ms=3)
    return y


def enveloppe_voix(voix_mono: np.ndarray) -> np.ndarray:
    """Courbe de ducking d(t) dans [0, 1] (1 = pleinement baissé) à la fréquence audio."""
    pas = 0.01
    hop = int(SR * pas)
    nb = len(voix_mono) // hop
    rms = np.sqrt((voix_mono[: nb * hop] ** 2).reshape(nb, hop).mean(axis=1) + 1e-14)
    brute = (20 * np.log10(rms) > DUCK_SEUIL_DB).astype(float)
    # maintien causal : après la dernière activité, on garde le ducking DUCK_MAINTIEN_S de plus
    m = max(1, int(round(DUCK_MAINTIEN_S / pas)))
    cs = np.concatenate([[0.0], np.cumsum(brute)])
    idx = np.arange(len(brute))
    cible = ((cs[idx + 1] - cs[np.maximum(0, idx - m)]) > 0).astype(float)
    # anticipation : la baisse commence avant la voix (on connaît le futur)
    a = int(round(DUCK_ANTICIPATION_S / pas))
    if a > 0:
        cible = np.concatenate([cible[a:], np.zeros(a)])
    d = suivi_asym(cible, pas, DUCK_ATTAQUE_S, DUCK_RELACHE_S)
    return np.clip(vers_echantillons(d, pas, len(voix_mono)), 0.0, 1.0)


# =====================================================================================================
# 4. Limiteur à anticipation, crête vraie
# =====================================================================================================
def limiteur(x: np.ndarray, plafond_db: float, anticip_ms: float = 4.0, relache_ms: float = 90.0) -> tuple[np.ndarray, np.ndarray]:
    """Limiteur de crête vraie : gain lissé calculé sur le signal suréchantillonné ×4, jamais supérieur au gain requis.
    Retourne (signal limité, gain linéaire par échantillon)."""
    n = len(x)
    plafond = lin(plafond_db)
    sur = resample_poly(x, 4, 1, axis=0)                   # (4n, 2)
    pic = np.abs(sur).max(axis=1)[: n * 4].reshape(n, 4).max(axis=1)   # crête vraie estimée à chaque échantillon
    requis = np.minimum(1.0, plafond / np.maximum(pic, 1e-9))
    h = max(1, int(round(anticip_ms / 1000 * SR / 2)))
    L = 2 * h + 1                                           # fenêtre impaire : minimum puis moyenne se recouvrent exactement
    s = uniform_filter1d(minimum_filter1d(requis, size=L, mode="nearest"), size=L, mode="nearest")
    s = np.minimum(s, requis)                               # garde-fou : jamais plus de gain que requis
    # relâche exponentielle, calculée par blocs d'1 ms (borne par le minimum du bloc, donc toujours sûre)
    hop = SR // 1000
    nb = int(np.ceil(n / hop))
    pad = np.concatenate([s, np.ones(nb * hop - n)])
    red = 1.0 - pad.reshape(nb, hop).min(axis=1)           # réduction maximale du bloc (>= 0)
    r = np.exp(-0.001 / (relache_ms / 1000))
    e = np.empty(nb)
    v = 0.0
    for i in range(nb):
        v = red[i] if red[i] > v * r else v * r
        e[i] = v
    gain = np.minimum(np.repeat(1.0 - e, hop)[:n], s)
    return x * gain[:, None], gain



# =====================================================================================================
# 5. Règles de traitement des repères
# =====================================================================================================
class Contexte:
    def __init__(self, data: dict, catalogue: dict):
        self.data = data
        self.fps = data["fps"]
        self.duration = data["duration"]
        self.shots = {s["id"]: s for s in data["shots"]}
        self.chap = {c["id"]: c for c in data["chapitres"]}
        self.voix = {v["id"]: v for v in data["voix"]}
        self.cues = {c["id"]: c for c in data["cues"]}
        self.catalogue = catalogue
        # fin de marque : FIN_MARQUE (coupe franche) et CUES_FIN (images locales)
        self.fin = data["fin"]
        self.fin_from = int(self.fin["from"])
        self.fin_impact = self.fin_from + int(self.fin["impact"])
        # ★ image où la musique se coupe net (repère de son `_coupe_musique`)
        self.coupe = next((int(c["image"]) for c in data["cues"] if c["son"] == "_coupe_musique"), None)
        # loudness momentané max « de référence » de la voix (médiane des phrases), renseigné par construire()
        self.m_voix_ref: float | None = None

    def S(self, plan: str) -> dict:
        return self.shots[plan]

    def chapitre_de(self, image: int) -> dict:
        for c in self.chap.values():
            if c["from"] <= image < c["to"]:
                return c
        return list(self.chap.values())[-1]


def table_regles(X: Contexte) -> dict:
    """Règles explicites par identifiant de repère. Aucune image en dur : tout est dérivé de SHOTS, des repères eux-mêmes
    (images des chapitres) et du catalogue. Les notes des chapitres sont du texte libre : elles ne sont pas lues."""
    S = X.S
    cat = X.catalogue
    regles: dict = {}

    def ajoute(i: str, r: dict) -> None:
        if i in X.cues:
            regles[i] = r
        else:
            avert(f"règle prévue pour le repère « {i} » mais il n'existe plus (identifiant changé ?) : règle ignorée")

    def img(i: str, defaut: int | None = None) -> int | None:
        return int(X.cues[i]["image"]) if i in X.cues else defaut

    coupe = X.coupe
    if coupe is None:
        avert("aucun repère `_coupe_musique` : la musique s'éteint en fondu jusqu'à l'impact du bouton de la fin de marque")
    # image de départ de la montée de S11 (= début de la remontée de l'arête) : la montée finit sur la coupure
    riser_img = None
    if coupe is not None and "riser_arete" in cat:
        riser_img = coupe - int(round(cat["riser_arete"]["duree_s"] * FPS))

    FE, FS = 8, 12          # fondu d'entrée / de sortie des tapis d'ambiance (images)
    fin_s02, fin_s04, fin_s07 = S("S02")["to"], S("S04")["to"], S("S07")["to"]
    fin_s09, fin_s10 = S("S09")["to"], S("S10")["to"]

    # --- Tapis d'ambiance (une seule boucle continue par son, d'un repère au suivant) ---------------------------------
    # Le vent de C1 (S01-S02) et celui de C2 (S03-S04) sont le même son : un seul tapis, de l'image 0 à la fin de S04.
    # (tour 2 : fondu d'entrée 8 -> 2 images : le mix démarrait à -46 / -37 / -31 dBFS sur les trois premières images)
    ajoute("s01_ambiance", {"fin": fin_s02, "fondu_entree": 2, "fondu_sortie": (fin_s02 - FS, fin_s02)})
    # (tour 2) le premier à-coup (image 2) est le premier son de la vidéo, juste avant la voix : il doit s'entendre
    ajoute("s01_han0", {"extra_db": 5.0})
    ajoute("s01_racle0", {"extra_db": 4.0})
    if "s01_vent" in X.cues and "c2_vent" in X.cues:
        ajoute("s01_vent", {"fin": fin_s04, "fondu_entree": 3, "fondu_sortie": (fin_s04 - FS, fin_s04)})
        ajoute("c2_vent", {"saute": f"fusionné dans s01_vent (même boucle de vent, continue de {img('s01_vent')} à {fin_s04})"})
    else:
        avert("s01_vent / c2_vent : repères absents, tapis de vent non fusionné")
    # C3 : le chantier de S05 à S07, le vent du plateau à la sortie de la fosse ; rien en S08 (la rupture s'entend)
    # (tour 2 : fondus de sortie 10 -> 3 images : les deux dernières images de S07 tombaient à -32 dBFS avant la coupe du labo)
    ajoute("c3_amb_chantier", {"fin": fin_s07, "fondu_entree": FE, "fondu_sortie": (fin_s07 - 3, fin_s07)})
    ajoute("c3_vent_plateau", {"fin": fin_s07, "fondu_entree": 15, "fondu_sortie": (fin_s07 - 3, fin_s07)})
    # C4 + C5 : le vent de S09 ne va pas plus loin que S09 ; le chantier de S09 se poursuit en S10 (même son : un tapis)
    # jusqu'au décollage de S11, où il s'éteint avant la coupure ; la foule de S09 monte pendant le recul puis baisse
    # en S10 (le repère c5_s10_foule la donne à −20 dB absolus) jusqu'à la fin de S10.
    ajoute("c4_s09_vent", {"fin": fin_s09, "fondu_entree": FE, "fondu_sortie": (fin_s09 - FS, fin_s09)})
    if coupe is not None:
        ajoute("c4_s09_chantier", {"fin": coupe, "fondu_entree": FE, "fondu_sortie": (riser_img, coupe)})
        ajoute("c5_s10_ambiance", {"saute": f"fusionné dans c4_s09_chantier (même boucle, continue de {img('c4_s09_chantier')} à {coupe})"})
    if "c4_s09_foule" in X.cues and "c5_s10_foule" in X.cues:
        rec = img("c4_s09_recul", img("c4_s09_foule") + 26)
        fin_l09 = max(rec + 32, min(S("S10")["from"] - 5, next(v["mots"][-1]["fin"] for v in X.data["voix"] if v["id"] == "L09")))
        ecart = float(X.cues["c5_s10_foule"].get("gain_db", cat["foule_effort"]["gain_db_conseille"])) - cat["foule_effort"]["gain_db_conseille"]
        f0, s10 = img("c4_s09_foule"), S("S10")["from"]
        ajoute("c4_s09_foule", {"fin": fin_s10, "fondu_entree": FE, "fondu_sortie": (fin_s10 - FS, fin_s10),
                                # (tour 2 : la foule montait à 0 dB pile sous « milliers à 20 000 hommes », L09 n'était dégagée
                                # qu'à 65 % : elle plafonne à -5 dB tant que la voix parle, puis s'ouvre avant la coupe)
                                "courbe_db": [(f0, -9.0), (rec - 6, -9.0), (rec + 31, -7.0), (fin_l09, -7.0), (fin_l09 + 4, 0.0), (s10, 0.0), (s10 + 10, ecart)]})
        ajoute("c5_s10_foule", {"saute": f"fusionné dans c4_s09_foule (même boucle, continue de {f0} à {fin_s10} ; baisse de {-ecart:.1f} dB à S10)"})
    # C5 : le vent de S11 tient jusqu'à la coupure, puis se fond (15 images) dans le vent seul
    if coupe is not None:
        ajoute("c5_s11_vent", {"fin": coupe + 15, "fondu_entree": 12, "fondu_sortie": (coupe, coupe + 15)})
        # le vent SEUL : bien présent dans le silence de la coupure ; fondu court sur la coupe vers la fin de marque
        # (tour 1 : fondu de coupure 9 -> 2 images : le vent tient jusqu'à la coupe, plus de blanc avant « À demain ! »)
        # (tour 2 : il DÉBORDE de 6 images sur la fin de marque, en fondu : il y avait deux images de silence numérique total,
        # -93 dBFS, entre le vent et « À demain ! »)
        ajoute("c5_s11_vent_seul", {"fondu_entree": 6, "hors_coupure": True, "fin": X.fin_from + 6,
                                    "fondu_sortie": (X.fin_from - 1, X.fin_from + 6), "extra_db": 2.0})
        # la montée finit pile sur la coupure de la musique (le fichier a été refait à la durée « Comment » -> coupure)
        # (tour 1 : +8 dB, la montée était presque inaudible et la coupure de la musique manquait de contraste)
        ajoute("c5_s11_montee", {"caler_fin": coupe, "extra_db": 8.0})
    # (tour 1 : la corde qui grince AVANT la coupe S08 -> S09 comble le silence de la fin du labo)
    ajoute("c4_s09_corde", {"extra_db": 5.0})
    # (tour 1 : le souffle de raccord vers S09 doit s'entendre : il comble le trou de la fin du labo)
    ajoute("c4_s09_raccord", {"extra_db": 9.0})
    ajoute("c5_s11_question", {"fondu_coupure_images": 12})   # la queue du « ? » meurt avant la fin de marque
    # (tour 2) la vague du ravalement de S03 dure maintenant 1 s (du ding « 20 ANS » à la fin de « tradition ») : en S04 le
    # même fichier, posé sur « blocs », ne doit pas déborder sur la carrière : il s'éteint sur la coupe de S05
    ajoute("c2_vague", {"fin": fin_s04 + 2, "fondu_sortie": (fin_s04 - 8, fin_s04 + 2)})
    # (tour 2) accents sonores sur les coupes qui étaient muettes
    ajoute("c4_s09_han_1", {"extra_db": 3.0})
    ajoute("c4_s09_racle_1", {"extra_db": 3.0})
    # (tour 2) les à-coups suivants tombent SOUS la voix de L09 (la phrase la moins dégagée avec L02) : ils reculent
    for k in (2, 3, 4):
        ajoute(f"c4_s09_racle_{k}", {"extra_db": -4.0})
        ajoute(f"c4_s09_han_{k}", {"extra_db": -2.0})
    ajoute("c3_gratte_fin", {"extrait": (0.62, 1.15, 0.66)})   # la « glissade » de pieds_patinent, pendant que le pied gratte

    # --- ★ Le leitmotiv : niveau réglé sur la voix, hors plafond de crête --------------------------------------------
    for i in ("s01_toc", "s02_toc0", "s02_toc1", "s02_toc2"):
        ajoute(i, {"niveau_rel_voix_db": LEITMOTIV_REL_VOIX_DB, "crete_libre": True, "leitmotiv": True})
    # (tour 1 : le repère c2_toc_coupe n'existe plus : le 3e toc de S02 tombe 4 images avant la coupe, toc_accelere enchaîne)
    ajoute("c2_accelere", {"niveau_rel_voix_db": ACCELERE_REL_VOIX_DB, "crete_libre": True})      # sous « Pendant une vingtaine d'années »
    # (tour 1 : -1,5 -> -7 dB : le coup grave écrasait « millions » au limiteur ; son attaque dans le médium vient
    # maintenant du repère c2_toc_final_clac, audible sur un téléphone)
    # (il n'est plus réglé par mesure « téléphone » : presque tout son grave, le réglage le montait au maximum sans effet)
    ajoute("c2_toc_final", {"niveau_rel_voix_db": -7.0, "crete_libre": True})   # le compteur se bloque, sur « millions »

    # --- ★ Sons recalés geste par geste (le fichier est plus lent que l'image) ----------------------------------------
    # gorgées : l'image boit de +0 à +10 images (jarre prise sur « nourris »), s'essuie la bouche de +11 à +19 ; le fichier
    # fait trois gorgées espacées de 12 images puis un « ah » à 1,35 s
    ajoute("c5_s10_gorgees", {"segments": [
        {"a": 0.03, "b": 0.40, "onset": 0.05, "dimage": 2, "fondu_sortie_s": 0.06},
        {"a": 0.45, "b": 0.82, "onset": 0.47, "dimage": 6, "fondu_sortie_s": 0.06},
        {"a": 0.86, "b": 1.25, "onset": 0.88, "dimage": 10, "fondu_sortie_s": 0.06},
        {"a": 1.40, "b": 1.95, "onset": 1.46, "dimage": 13, "fondu_sortie_s": 0.12, "extra_db": 6.0},
    ]})
    # quatre gouttes : le chapitre les pose toutes les 5 images (791, 796, 801, 806), le fichier les espace de 4,2 / 4,8 / 3,3 images
    ajoute("c4_s08_gouttes", {"segments": [
        {"a": 0.000, "b": 0.135, "onset": 0.005, "dimage": 0, "fondu_sortie_s": 0.012},
        {"a": 0.135, "b": 0.295, "onset": 0.140, "dimage": 5, "fondu_sortie_s": 0.012},
        {"a": 0.295, "b": 0.405, "onset": 0.300, "dimage": 10, "fondu_sortie_s": 0.012},
        {"a": 0.405, "b": 0.900, "onset": 0.410, "dimage": 15, "fondu_sortie_s": 0.050},
    ]})
    # patin qui laboure : deux à-coups dans le fichier (0,0 et 0,55 s), le chapitre tire à 758 et 770 (12 images d'écart)
    ajoute("c4_s08_laboure", {"segments": [
        {"a": 0.000, "b": 0.52, "onset": 0.0, "dimage": 0, "fondu_sortie_s": 0.05},
        {"a": 0.52, "b": 1.25, "onset": 0.55, "dimage": 12, "fondu_sortie_s": 0.08},
    ]})
    return regles


# =====================================================================================================
# 6. Rendu d'un repère
# =====================================================================================================
class Piste:
    """Un son posé sur la ligne de temps."""
    def __init__(self, cue_id, son, bus, debut, donnees, gain_db, note_regle, image):
        self.cue_id, self.son, self.bus = cue_id, son, bus
        self.debut = debut            # échantillon
        self.donnees = donnees        # (n, 2) float64, gain compris
        self.gain_db = gain_db
        self.regle = note_regle
        self.image = image
        self.leitmotiv = False   # ★ un « toc » du leitmotiv (mesuré dans le rapport)

    @property
    def fin(self) -> int:
        return self.debut + len(self.donnees)


_CACHE_WAV: dict[str, np.ndarray] = {}


def charger_son(catalogue: dict, nom: str) -> np.ndarray:
    if nom not in _CACHE_WAV:
        _CACHE_WAV[nom] = en_stereo(lire_wav(PUBLIC / catalogue[nom]["fichier"]))
    return _CACHE_WAV[nom]


def resoudre_nom(catalogue: dict, nom: str) -> tuple[str, str | None]:
    """Retourne (nom utilisable, remarque). Si le nom n'existe pas, choisit le plus proche."""
    ok = nom in catalogue and not nom.startswith("_") and (PUBLIC / catalogue[nom]["fichier"]).exists()
    if ok:
        return nom, None
    candidats = [k for k in catalogue if not k.startswith("_") and (PUBLIC / catalogue[k]["fichier"]).exists()]
    proche = difflib.get_close_matches(nom, candidats, n=1, cutoff=0.0)
    choix = proche[0] if proche else candidats[0]
    return choix, f"son « {nom} » absent du catalogue : remplacé par « {choix} »"


def gain_du_repere(cue: dict, info: dict) -> tuple[float, str]:
    conseille = info.get("gain_db_conseille")
    if conseille is None:
        conseille = 0.0
    g = cue.get("gain_db")
    if g is None:
        return conseille, "conseillé"
    plafond = conseille
    if g > plafond + 1e-9:
        return plafond, f"plafonné (repère {g:+.1f} dB > plafond {plafond:+.1f} dB)"
    return float(g), "repère"


def rendre_repere(cue: dict, regle: dict, X: Contexte, catalogue: dict, suffixe: str = "") -> Piste | None:
    nom, remarque = resoudre_nom(catalogue, cue["son"])
    if remarque:
        avert(f"{cue['id']} : {remarque}")
    info = catalogue[nom]
    boucle = bool(info.get("boucle"))
    src = charger_son(catalogue, nom)
    if regle.get("inverse"):
        src = src[::-1].copy()

    image = int(cue["image"])
    debut_img = int(regle.get("debut", image))
    decal = debut_img * SPF
    resume = []
    extrait = regle.get("extrait")
    if extrait:
        # ★ morceau du fichier (a, b, attaque en s) dont l'attaque est calée à l'échantillon près sur l'image du geste
        a_s, b_s, onset_s = extrait
        ia, ib = int(round(a_s * SR)), min(len(src), int(round(b_s * SR)))
        src = src[ia:ib]
        decal = image * SPF - int(round((onset_s - a_s) * SR))
        resume.append(f"extrait {a_s:.3f}-{b_s:.3f} s du fichier, attaque ({onset_s:.3f} s) calée sur l'image {image}")
    else:
        # ★ sons « caler la FIN » (glisse_bloc, tics_roulement, riser_arete) : la fin du FICHIER tombe à l'échantillon près sur
        # l'image d'arrivée (règle `caler_fin`, sinon convention du catalogue : image du repère + round(durée × 30))
        arrivee = regle.get("caler_fin")
        if (arrivee is None and not boucle and "debut" not in regle and not regle.get("inverse")
                and "fin" not in regle and "coupe_s" not in regle
                and abs(float(info.get("repere_s", {}).get("fin", -1)) - float(info["duree_s"])) < 0.03):
            arrivee = image + int(round(info["duree_s"] * FPS))
        if arrivee is not None:
            decal = int(arrivee) * SPF - len(src)
            resume.append(f"fin du fichier calée à l'échantillon près sur l'image {int(arrivee)} ({int(arrivee) / FPS:.3f} s)")

    # --- longueur --------------------------------------------------------------------------------
    coupe = False
    if "fin" in regle:
        n = (int(regle["fin"]) - debut_img) * SPF
        coupe = True
    elif "coupe_s" in regle:
        n = int(round(regle["coupe_s"] * SR))
        coupe = True
    elif boucle:
        fin_chap = X.chapitre_de(image)["to"]
        n = (fin_chap - debut_img) * SPF
        coupe = True
        avert(f"{cue['id']} : boucle « {nom} » sans fin explicite : prolongée jusqu'à la fin du chapitre ({fin_chap})")
    else:
        n = len(src)
    if n <= 0:
        avert(f"{cue['id']} : durée nulle ou négative, repère ignoré")
        return None
    if n > len(src):
        if boucle:
            reps = int(np.ceil(n / len(src)))
            src = np.tile(src, (reps, 1))
            resume.append(f"boucle ×{reps}")
        else:
            n = len(src)
            coupe = False
    out = src[:n].copy()
    if coupe:
        resume.append(f"coupé à {n / SR:.3f} s")

    # --- coupe franche vers la fin de marque : rien de l'histoire ne la traverse -------------------------------
    limite = X.fin_from * SPF
    tronque_coupure = False
    if not regle.get("hors_coupure") and decal + n > limite:
        if decal >= limite:
            avert(f"{cue['id']} : le repère commence après la coupe vers la fin de marque (image {X.fin_from}) : ignoré")
            return None
        n = limite - decal
        out = out[:n]
        coupe = True
        tronque_coupure = True
        resume.append(f"tronqué à la coupe vers la fin de marque (image {X.fin_from})")

    # --- fin de la vidéo : on tronque ---------------------------------------------------------------
    total = X.duration * SPF
    if decal + n > total:
        n = total - decal
        out = out[:n]
        resume.append("tronqué à la fin de la vidéo")
        coupe = True
    if n <= 0:
        return None

    # --- fondus ----------------------------------------------------------------------------------
    ent = regle.get("fondu_entree")
    sor = regle.get("fondu_sortie")           # (image_a, image_b) absolues
    sor_n = regle.get("fondu_sortie_n")       # nombre d'images avant la fin
    sor_s = regle.get("fondu_sortie_s")       # secondes avant la fin
    env = np.ones(n)
    nf_min = int((0.004 if extrait else 0.0005) * SR)   # un extrait de fichier entre en 4 ms
    # fondu d'entrée : au minimum 0,5 ms (anti-clic) ; sinon celui demandé
    nin = max(nf_min, int((ent or 0) * SPF))
    nin = min(nin, n)
    env[:nin] *= fondu_cos(nin, True)
    if ent:
        resume.append(f"fondu d'entrée {ent} i")
    # fondu de sortie
    fin_abs = decal + n
    if sor:
        a = max(0, int(sor[0]) * SPF - decal)
        b = min(n, int(sor[1]) * SPF - decal)
        if b > a:
            env[a:b] *= fondu_cos(b - a, False)
            env[b:] = 0.0
            resume.append(f"fondu de sortie {sor[0]}→{sor[1]}")
    else:
        if sor_n:
            nout = min(n, sor_n * SPF)
            resume.append(f"fondu de sortie {sor_n} i")
        elif sor_s:
            nout = min(n, int(sor_s * SR))
            resume.append(f"fondu de sortie {sor_s:.2f} s")
        elif tronque_coupure and not regle.get("arret_net"):
            fc = int(regle.get("fondu_coupure_images", COUPURE_FONDU_IMAGES))
            nout = min(n, fc * SPF)     # le son aurait traversé la coupe : fondu qui finit sur la coupe
            resume.append(f"fondu de sortie {fc} i (coupe)")
        elif coupe and not regle.get("arret_net"):
            nout = min(n, int(0.008 * SR))     # coupe franche : 8 ms anti-clic
        else:
            nout = min(n, int(0.004 * SR)) if coupe else 0
        if regle.get("arret_net"):
            nout = min(n, int(0.008 * SR))
            resume.append("arrêt net")
        if nout > 0:
            env[n - nout:] *= fondu_cos(nout, False)
    out *= env[:, None]

    # --- bus -------------------------------------------------------------------------------------
    bus = regle.get("bus")
    if bus is None:
        if boucle or nom in FONDS:
            bus = "amb"
        elif nom in BRUITAGES_LONGS:
            bus = "sfxd"
        elif nom.startswith("musique"):
            bus = "musique"
        else:
            bus = "sfx"

    # --- gain ------------------------------------------------------------------------------------
    g, src_gain = gain_du_repere(cue, info)
    courbe = regle.get("courbe_db")
    if courbe:
        fr = np.array([p[0] for p in courbe], float) * SPF
        dbv = np.array([p[1] for p in courbe], float)
        pos = decal + np.arange(n)
        c = np.interp(pos, fr, dbv)
        out *= (10 ** (c / 20))[:, None]
        resume.append("courbe de gain " + ", ".join(f"{p[0]}:{p[1]:+.0f}dB" for p in courbe))
    if regle.get("extra_db"):
        g += float(regle["extra_db"])
        src_gain += f"; +{regle['extra_db']:.0f} dB demandés par le mixage"
    trim = BUS_AMBIANCES_DB if bus == "amb" else (BUS_BRUITAGES_DB if bus in ("sfx", "sfxd") else 0.0)
    g += trim
    if regle.get("gain_final_db") is not None:
        # gain final imposé par le mixage (trim de bus compris), hors plafond du catalogue
        g = float(regle["gain_final_db"]) + float(regle.get("extra_db", 0.0))
        src_gain = "imposé par le mixage (revue 1)"
    if regle.get("niveau_rel_voix_db") is not None and X.m_voix_ref is not None:
        # ★ niveau réglé par mesure sur la voix : loudness momentané max du son seul = médiane des phrases + rel
        rel = float(regle["niveau_rel_voix_db"])
        cible = X.m_voix_ref + rel
        g = cible - lufs_m_max(out) + float(regle.get("extra_db", 0.0))
        src_gain = f"niveau réglé par mesure : momentané max du son seul = voix {rel:+.1f} dB (cible {cible:.1f} LUFS-M avant master)"
    if regle.get("passe_bas_hz"):
        out = filtre(out, biquad("lp", float(regle["passe_bas_hz"]), q=0.707), biquad("lp", float(regle["passe_bas_hz"]), q=0.707))
        resume.append(f"passe-bas {regle['passe_bas_hz']:.0f} Hz")
    unit = out.copy() if regle.get("leitmotiv") else None   # ★ le toc à 0 dB (pour le réglage fin)
    out *= lin(g)
    if bus in ("sfx", "sfxd") and not regle.get("crete_libre"):
        cap = VOIX_LUFS + VOIX_CRETE_DB + PIC_BRUITAGES_REL_VOIX_DB          # dBFS, avant master
        pic = db(np.abs(out).max())
        if pic > cap:
            out *= lin(cap - pic)
            g += cap - pic
            src_gain += f"; crête ramenée à {cap:.1f} dBFS ({pic - cap:.1f} dB)"
    # (le trim de bus est déjà dans g)

    if regle.get("inverse"):
        resume.append("joué à l'envers")
    desc = f"gain {g:+.1f} dB ({src_gain}); bus {bus}" + ("; " + "; ".join(resume) if resume else "")
    piste = Piste(cue["id"] + suffixe, nom, bus, decal, out, g, desc, image)
    piste.leitmotiv = bool(regle.get("leitmotiv"))
    piste.unit = unit
    return piste



# =====================================================================================================
# 7. Construction de la ligne de temps
# =====================================================================================================
def poser(buffer: np.ndarray, p: Piste) -> None:
    a = max(0, p.debut)
    b = min(len(buffer), p.fin)
    if b > a:
        buffer[a:b] += p.donnees[a - p.debut: b - p.debut]


def spectre_octaves(x: np.ndarray) -> dict:
    """Niveau par octave (63 Hz … 16 kHz) d'un signal mono, en dB par rapport à l'octave de 1 kHz."""
    from scipy.signal import welch
    f, p = welch(x, SR, nperseg=16384)
    out = {}
    for c in (63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000):
        m = (f >= c / np.sqrt(2)) & (f < c * np.sqrt(2))
        out[c] = 10 * np.log10(p[m].sum() + 1e-20)
    ref = out[1000]
    return {c: v - ref for c, v in out.items()}


def indice_sibilance(x: np.ndarray) -> float:
    """Énergie 5,5-10,5 kHz par rapport au médium 300-3500 Hz (dB), sur les trames de 10 ms où la voix parle :
    valeur au 99e centile (les « s » les plus forts)."""
    sib, ref = _bande(x, 5500.0, 10500.0), _bande(x, 300.0, 3500.0)
    hop = SR // 100
    n = len(x) // hop
    es = 10 * np.log10((sib[: n * hop] ** 2).reshape(n, hop).mean(axis=1) + 1e-14)
    er = 10 * np.log10((ref[: n * hop] ** 2).reshape(n, hop).mean(axis=1) + 1e-14)
    m = er > -50.0
    return float(np.percentile((es - er)[m], 99)) if m.any() else float("nan")


def charger_a_demain(X: Contexte, nom: str) -> dict:
    """Voix « À demain ! » : décodage du MP3, chaîne de la narration, rognage du souffle du début et de la queue.
    Retourne le segment traité (niveau pas encore réglé), le segment brut de même durée, et le calage (échantillon)."""
    if nom not in A_DEMAIN_PRISE:
        raise ValueError(f"prise inconnue « {nom} » (attendu : {', '.join(A_DEMAIN_PRISE)})")
    prise = A_DEMAIN_PRISE[nom]
    cal = X.fin["voix"]                                   # calageVoixFin(2), exporté par audio/pyramide_cues.ts
    if int(cal["prise"]) != prise:
        raise ValueError(f"le calage exporté est celui de la prise {cal['prise']}, pas de la prise {prise}")
    chemin = PUBLIC / "blocs" / "marque" / "voix" / f"{nom}.mp3"
    x = lire_mp3_mono(chemin)
    y = traiter_voix(x)          # même chaîne que la narration, sur le fichier entier (pas d'amorce de filtre à la coupe)
    a = int(round(cal["rogner_s"] * SR))
    b = min(len(x), int(round(cal["couper_apres_s"] * SR)))
    brut = x[a:b].copy()
    seg = y[a:b].copy()
    nin = min(len(seg), int(A_DEMAIN_FONDU_ENTREE_S * SR))
    nout = min(len(seg), int(A_DEMAIN_FONDU_SORTIE_S * SR))
    seg[:nin] *= fondu_cos(nin, True)
    seg[len(seg) - nout:] *= fondu_cos(nout, False)
    return {"nom": nom, "prise": prise, "fichier": str(chemin), "cal": cal, "seg": seg, "brut": brut,
            "debut": (X.fin_from + int(cal["image"])) * SPF, "rogner_s": cal["rogner_s"], "couper_s": cal["couper_apres_s"]}


def construire(X: Contexte, catalogue: dict, a_demain: str = A_DEMAIN):
    N = X.duration * SPF
    cat_marque = json.loads((MARQUE / "sons.json").read_text(encoding="utf-8"))
    # --- voix : la narration ---------------------------------------------------------------------------
    print("voix ...")
    voix_brute = np.zeros(N)
    lignes = []
    brut_tout, traite_tout = [], []
    for v in X.data["voix"]:
        x = lire_wav(PUBLIC / v["fichier"])
        if x.ndim > 1:
            x = x.mean(axis=1)
        y = traiter_voix(x)
        brut_tout.append(x)
        traite_tout.append(y)
        # niveau commun : chaque phrase au même loudness (écart limité à ± EGALISATION_MAX_DB de la moyenne)
        lignes.append({"id": v["id"], "from": v["from"], "y": y, "lufs": lufs_integre(np.stack([y, y], axis=1))})
    moy = float(np.mean([l["lufs"] for l in lignes]))
    for l in lignes:
        corr = float(np.clip(moy - l["lufs"], -EGALISATION_MAX_DB, EGALISATION_MAX_DB))
        l["corr_db"] = corr
        l["ecart_avant_db"] = moy - l["lufs"]
        y = l["y"] * lin(corr)
        a = l["from"] * SPF
        b = min(N, a + len(y))
        voix_brute[a:b] += y[: b - a]
    # La voix est en mono posée au centre : on la mesure comme un signal stéréo (+3 dB de BS.1770 pour deux canaux
    # identiques), c'est ce que verra le master. Le limiteur doux rabote les crêtes à VOIX_CRETE_DB au-dessus du loudness.
    stereo = lambda m: np.stack([m, m], axis=1)
    g_voix = VOIX_LUFS - lufs_integre(stereo(voix_brute))
    voix_st, _ = limiteur(stereo(voix_brute * lin(g_voix)), VOIX_LUFS + VOIX_CRETE_DB, anticip_ms=3.0, relache_ms=60.0)
    g_voix += VOIX_LUFS - lufs_integre(voix_st)
    # loudness momentané maximal de chaque phrase (niveau auquel « À demain ! » est réglé)
    for l in lignes:
        l["m_max"] = lufs_m_max(stereo(l["y"] * lin(l["corr_db"] + g_voix)))
    m_max_narration = float(np.median([l["m_max"] for l in lignes]))
    X.m_voix_ref = m_max_narration          # ★ référence du réglage par mesure des « toc » (niveau_rel_voix_db)

    # --- voix : « À demain ! » (fin de marque), même chaîne, réglée sur la médiane des phrases ---------------
    fin_v = charger_a_demain(X, a_demain)
    m_traite = lufs_m_max(stereo(fin_v["seg"]))
    m_brut = lufs_m_max(stereo(fin_v["brut"]))
    g_fin_voix = m_max_narration + A_DEMAIN_EXTRA_DB - m_traite          # dB appliqués au segment traité
    g_fin_vs_fichier = (m_traite + g_fin_voix) - m_brut                  # dB par rapport au fichier MP3 d'origine
    seg_fin = fin_v["seg"] * lin(g_fin_voix)
    voix_tot = voix_brute * lin(g_voix)
    a0 = fin_v["debut"]
    b0 = min(N, a0 + len(seg_fin))
    voix_tot[a0:b0] += seg_fin[: b0 - a0]
    voix_st, _ = limiteur(stereo(voix_tot), VOIX_LUFS + VOIX_CRETE_DB, anticip_ms=3.0, relache_ms=60.0)
    voix = voix_st[:, 0]
    duck = enveloppe_voix(voix)
    fin_v.update({"g_db": g_fin_voix, "g_vs_fichier_db": g_fin_vs_fichier, "m_max_traite": m_traite + g_fin_voix,
                  "m_max_brut": m_brut, "m_max_narration": m_max_narration, "y": seg_fin})

    # --- repères -------------------------------------------------------------------------------------
    print("repères ...")
    regles_table = table_regles(X)
    inutilises = set(regles_table)
    pistes: list[Piste] = []
    manquants: list[str] = []
    for cue in sorted(X.data["cues"], key=lambda c: (c["image"], c["id"])):
        inutilises.discard(cue["id"])
        nom0 = cue["son"]
        if nom0 == "_coupe_musique":
            # ★ pas un son : l'image où la musique se coupe net (traité plus bas, dans la partie « musique »)
            pistes.append(Piste(cue["id"], nom0, "-", int(cue["image"]) * SPF, np.zeros((0, 2)), 0.0,
                                f"COUPURE FRANCHE de la musique (pas un son) : fondu de {(COUPE_MUSIQUE_AVANT_S + COUPE_MUSIQUE_APRES_S) * 1000:.0f} ms "
                                f"centré sur l'image {cue['image']} ; seul le vent reste jusqu'à la fin du dernier plan", int(cue["image"])))
            continue
        if nom0 not in catalogue:
            manquants.append(f"{cue['id']} : « {nom0} »")
        regle = dict(regles_table.get(cue["id"], {}))
        if "saute" in regle:
            pistes.append(Piste(cue["id"], nom0, "-", int(cue["image"]) * SPF, np.zeros((0, 2)), 0.0,
                                "non posé : " + regle["saute"], int(cue["image"])))
            continue
        if nom0.startswith("musique"):
            avert(f"{cue['id']} : repère de musique « {nom0} » ignoré (la musique est posée par le mixage)")
            continue
        segs = regle.get("segments")
        if segs:
            base = {kk: vv for kk, vv in regle.items() if kk != "segments"}
            for k, sg in enumerate(segs):
                c2 = dict(cue)
                c2["image"] = int(cue["image"]) + int(sg["dimage"])
                r2 = dict(base)
                r2["extrait"] = (sg["a"], sg["b"], sg["onset"])
                if sg.get("fondu_sortie_s"):
                    r2["fondu_sortie_s"] = sg["fondu_sortie_s"]
                if sg.get("extra_db"):
                    r2["extra_db"] = float(r2.get("extra_db", 0.0)) + float(sg["extra_db"])
                p = rendre_repere(c2, r2, X, catalogue, suffixe=f"#{k + 1}")
                if p:
                    pistes.append(p)
            continue
        p = rendre_repere(cue, regle, X, catalogue)
        if p:
            pistes.append(p)
    for i in sorted(inutilises):
        avert(f"règle « {i} » de la table sans repère correspondant (identifiant changé ?)")

    # --- bus de bruitages ----------------------------------------------------------------------------
    bus = {k: np.zeros((N, 2)) for k in ("amb", "sfxd", "sfx")}
    for p in pistes:
        if p.bus in bus and len(p.donnees):
            poser(bus[p.bus], p)
    # ducking
    amb_brut, sfxd_brut = bus["amb"].copy(), bus["sfxd"].copy()
    bus["amb"] = bus["amb"] * (10 ** (DUCK_AMBIANCES_DB * duck / 20))[:, None]
    bus["sfxd"] = bus["sfxd"] * (10 ** (DUCK_BRUITAGES_LONGS_DB * duck / 20))[:, None]

    # --- fin de marque : bouton, signature, étincelle (CUES_FIN, images locales + FIN_MARQUE.from) -----------
    print("fin de marque ...")
    marque = np.zeros((N, 2))
    prise_cle = f"a_demain_{fin_v['prise']}"
    for c in X.fin["cues"]:
        if c["son"].startswith("a_demain"):
            continue                                            # la voix est posée plus haut (charger_a_demain)
        info = cat_marque.get(c["son"])
        fichier = PUBLIC / (c.get("fichier") or (info or {}).get("fichier", ""))
        if not info or not fichier.exists():
            manquants.append(f"{c['id']} : « {c['son']} » (fin de marque)")
            continue
        src = en_stereo(lire_wav(fichier))
        g_ref = info.get("gain_db_par_prise", {}).get(prise_cle, info.get("gain_db_conseille", c.get("gain_db", 0.0)))
        g = float(g_ref) + fin_v["g_vs_fichier_db"] + MARQUE_SONS_DB   # gain donné pour la voix à 0 dB -> suit le gain de la voix
        image_g = X.fin_from + int(c["image"])
        debut = image_g * SPF
        out = src.copy()
        env = np.ones(len(out))
        resume = [f"gain du catalogue {g_ref:+.1f} dB (prise {fin_v['prise']}) + {fin_v['g_vs_fichier_db']:+.1f} dB (gain de la voix)"]
        if abs(g_ref - float(c.get("gain_db", g_ref))) > 0.05:
            resume.append(f"CUES_FIN donnait {float(c['gain_db']):+.1f} dB (prise 1) : catalogue retenu")
        nin = min(len(out), int(0.0005 * SR))
        env[:nin] *= fondu_cos(nin, True)
        fin_abs = debut + len(out)
        if fin_abs > N:
            out = out[: N - debut]
            env = env[: N - debut]
            resume.append("tronqué à la fin de la vidéo")
        if debut + len(out) >= N - SPF:       # un son qui va jusqu'à la dernière image : fondu final (sinon la vidéo reboucle sur un clic)
            nf = min(len(out), FIN_FONDU_FINAL_IMAGES * SPF)
            env[len(out) - nf:] *= fondu_cos(nf, False)
            resume.append(f"fondu sur les {FIN_FONDU_FINAL_IMAGES} dernières images")
        else:
            nf = min(len(out), int(0.005 * SR))
            env[len(out) - nf:] *= fondu_cos(nf, False)
        out = out * env[:, None] * lin(g)
        p = Piste(c["id"], c["son"], "fin", debut, out, g, f"gain {g:+.1f} dB ({'; '.join(resume)}); bus fin (ni ducking ni plafond)", image_g)
        pistes.append(p)
        marque[debut: debut + len(out)] += out
    # la voix « À demain ! » dans la liste des pistes (pour le rapport et la forme d'onde)
    cue_voix = next((c for c in X.fin["cues"] if c["son"].startswith("a_demain")), {"id": "fin_voix"})
    pistes.append(Piste(cue_voix["id"], a_demain, "-", fin_v["debut"], np.zeros((0, 2)), fin_v["g_db"],
                        f"voix « À demain ! » (voir bus voix) : prise {fin_v['prise']}, fichier rogné de {fin_v['rogner_s']:.3f} s, coupé à "
                        f"{fin_v['couper_s']:.2f} s, posée à l'image {X.fin_from + int(fin_v['cal']['image'])}", X.fin_from + int(fin_v["cal"]["image"])))

    # --- musique -------------------------------------------------------------------------------------
    print("musique ...")
    mus = np.zeros((N, 2))
    mus_nu = np.zeros((N, 2))          # la même, sans ducking (pour mesurer le ducking réellement appliqué)
    stems_somme = np.zeros((N, 2))
    ref = en_stereo(lire_wav(PUBLIC / SON_DIR / "musique.wav"))
    # ★ coupure de la musique à l'image du repère `_coupe_musique` : fondu de 40 ms centré sur l'image, les 4 stems ensemble.
    # Sans repère : la musique tient jusqu'à la coupe vers la fin de marque, puis s'éteint jusqu'à l'impact du bouton.
    env_coupe = np.ones(N)
    if X.coupe is not None:
        t0 = X.coupe * SPF
        a, b = t0 - int(COUPE_MUSIQUE_AVANT_S * SR), t0 + int(COUPE_MUSIQUE_APRES_S * SR)
        env_coupe[a:b] = fondu_cos(b - a, False)
        env_coupe[b:] = 0.0
    else:
        a, b = X.fin_from * SPF, (X.fin_impact - 1) * SPF
        env_coupe[a:b] = fondu_cos(b - a, False)
        env_coupe[b:] = 0.0
    env_debut = np.ones(N)
    nd = MUSIQUE_FONDU_ENTREE_IMAGES * SPF
    env_debut[:nd] = fondu_cos(nd, True)
    for nom in STEMS:
        st = en_stereo(lire_wav(PUBLIC / SON_DIR / f"musique_{nom}.wav"))[:N]
        if len(st) < N:
            st = np.pad(st, ((0, N - len(st)), (0, 0)))
        stems_somme += st
        base = lin(MUSIQUE_DB) * env_coupe * env_debut
        mus_nu += st * base[:, None]
        mus += st * (base * (10 ** (DUCK_STEMS_DB[nom] * duck / 20)))[:, None]
    # contrôle : somme des stems = musique.wav
    residu = db(np.abs(stems_somme - ref[:N]).max()) if len(ref) >= N else float("nan")
    # creux d'EQ statique là où vit la voix (2,5 kHz)
    mus = filtre(mus, biquad("peak", 2500, -2.0, 0.7))
    mus_nu = filtre(mus_nu, biquad("peak", 2500, -2.0, 0.7))
    # ducking réellement appliqué : énergie avec / sans ducking, sur les échantillons où la voix est pleinement présente
    # (ducking > 0,9) et où la musique existe encore (avant sa coupure)
    limite_mus = (X.coupe if X.coupe is not None else X.fin_from) * SPF
    pleinement = (duck > 0.9) & (np.arange(N) < limite_mus)
    def duck_eff(duque: np.ndarray, nu: np.ndarray) -> float:
        e1, e0 = float((duque[pleinement] ** 2).sum()) + 1e-20, float((nu[pleinement] ** 2).sum()) + 1e-20
        return 10 * np.log10(e1 / e0)
    duck_effectif = {"musique": duck_eff(mus, mus_nu), "ambiances": duck_eff(bus["amb"], amb_brut), "bruitages longs": duck_eff(bus["sfxd"], sfxd_brut)}
    # ★ réglage fin du leitmotiv (a besoin de tous les bus : voix, musique, ambiances, bruitages, marque)
    reglage_leit = regler_leitmotiv(X, pistes, voix_st, mus, bus, marque)
    return {
        "N": N, "voix": voix_st, "duck": duck, "mus": mus, "amb": bus["amb"], "sfxd": bus["sfxd"], "sfx": bus["sfx"],
        "fin": marque, "pistes": pistes, "manquants": manquants, "lignes": lignes, "g_voix": g_voix,
        "residu_stems_db": residu, "amb_brut": amb_brut, "sfxd_brut": sfxd_brut, "img_final": None,
        "info_final": None, "fin_voix": fin_v, "coupe": X.coupe, "duck_effectif": duck_effectif, "reglage_leitmotiv": reglage_leit,
        "spectre_voix": {"brut": spectre_octaves(np.concatenate(brut_tout)), "traite": spectre_octaves(np.concatenate(traite_tout)),
                         "sib_brut": indice_sibilance(np.concatenate(brut_tout)), "sib_traite": indice_sibilance(np.concatenate(traite_tout))},
    }


# =====================================================================================================
# 8. Master
# =====================================================================================================
def master(somme: np.ndarray) -> tuple[np.ndarray, dict]:
    x = filtre(somme, biquad("hp", 28, q=0.707))
    I0 = lufs_integre(x)
    g = CIBLE_LUFS - I0
    info = {"I_avant": I0}
    for it in range(8):
        y, gain_lim = limiteur(x * lin(g), PLAFOND_DBTP - MARGE_LIMITEUR_DB)
        I = lufs_integre(y)
        err = CIBLE_LUFS - I
        if abs(err) < 0.02:
            break
        g += err
    # zones où le limiteur travaille de plus de 1 dB (fusionnées si elles sont à moins de 80 ms l'une de l'autre)
    red_db = -20 * np.log10(np.maximum(gain_lim, 1e-6))
    fort = np.where(red_db > 1.0)[0]
    zones = []
    for i in fort:
        if zones and i - zones[-1][1] < int(0.08 * SR):
            zones[-1][1] = i
            zones[-1][2] = max(zones[-1][2], float(red_db[i]))
        else:
            zones.append([int(i), int(i), float(red_db[i])])
    info.update({
        "zones_limiteur": [(a / SR, b / SR, m) for a, b, m in zones],
        "gain_master_db": g, "I_final": I, "iterations": it + 1,
        "reduction_max_db": float(-20 * np.log10(gain_lim.min())),
        "part_limitee": float((gain_lim < 0.9772).mean()),   # > 0,2 dB de réduction
    })
    return y, info


def ecrire_wav16(chemin: Path, y: np.ndarray) -> None:
    rng = np.random.default_rng(1234)
    d = (rng.random(y.shape) - rng.random(y.shape)) / 32768.0   # TPDF ±1 LSB
    q = np.clip(np.round((y + d) * 32767.0), -32768, 32767).astype(np.int16)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(str(chemin), SR, q)



# =====================================================================================================
# 9. Contrôle visuel (PNG) et rapport
# =====================================================================================================
def dessiner(chemin: Path, X: Contexte, M: dict, y: np.ndarray, gain_master: float, niveaux: dict) -> None:
    from PIL import Image, ImageDraw, ImageFont
    N = len(y)
    dur = N / SR
    L, R_, W = 250, 30, 2500
    px = (W - L - R_) / dur
    def fonte(t):
        for p in ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/segoeui.ttf"):
            try:
                return ImageFont.truetype(p, t)
            except Exception:
                pass
        return ImageFont.load_default()
    f12, f14, f18 = fonte(12), fonte(14), fonte(18)
    COUL = {"voix": (230, 120, 20), "musique": (40, 100, 200), "amb": (40, 150, 80), "sfxd": (150, 70, 170),
            "sfx": (200, 40, 110), "fin": (20, 170, 190), "master": (40, 40, 40)}
    noms_pistes = []
    for p in sorted(M["pistes"], key=lambda p: (p.image, p.cue_id)):
        if p.bus != "-" and p.son not in noms_pistes:
            noms_pistes.append(p.son)
    h_pistes = 15 * len(noms_pistes)
    H = 40 + 34 + 34 + 230 + 250 + 40 + h_pistes + 30
    im = Image.new("RGB", (W, H), (255, 255, 255))
    d = ImageDraw.Draw(im)
    X0 = lambda s: L + s * px
    y0 = 10
    d.text((10, y0), f"mix.wav — {dur:.3f} s, {niveaux['I']:.1f} LUFS, crête vraie {niveaux['TP']:.2f} dBTP, LRA {niveaux['LRA']:.1f} LU",
           fill=(0, 0, 0), font=f18)
    # axe du temps
    y0 = 40
    for s in range(0, int(dur) + 1):
        xx = X0(s)
        d.line([(xx, y0), (xx, H - 30)], fill=(235, 235, 235))
        d.text((xx + 2, y0 - 2), f"{s}s", fill=(120, 120, 120), font=f12)
    # plans
    y0 = 58
    pal = [(235, 240, 250), (250, 240, 230)]
    plans = list(X.shots.values()) + [{"id": "FIN", "from": X.fin_from, "to": X.duration}]
    for i, s in enumerate(sorted(plans, key=lambda s: s["from"])):
        a, b = X0(s["from"] / FPS), X0(s["to"] / FPS)
        d.rectangle([a, y0, b, y0 + 28], fill=pal[i % 2], outline=(170, 170, 170))
        d.text((a + 4, y0 + 6), s["id"], fill=(0, 0, 0), font=f14)
    d.text((8, y0 + 6), "plans", fill=(0, 0, 0), font=f14)
    y0 += 34
    for v in X.data["voix"]:
        a, b = X0(v["from"] / FPS), X0(v["to"] / FPS)
        d.rectangle([a, y0, b, y0 + 28], fill=(250, 215, 170), outline=COUL["voix"])
        d.text((a + 4, y0 + 6), v["id"], fill=(0, 0, 0), font=f14)
    fv = M["fin_voix"]
    a, b = X0(fv["debut"] / SR), X0((fv["debut"] + len(fv["y"])) / SR)
    d.rectangle([a, y0, b, y0 + 28], fill=(250, 215, 170), outline=COUL["voix"])
    d.text((a + 2, y0 + 6), "À demain", fill=(0, 0, 0), font=f12)
    d.text((8, y0 + 6), "voix", fill=(0, 0, 0), font=f14)
    y0 += 34
    # forme d'onde
    hh = 230
    d.text((8, y0 + hh // 2 - 8), "forme d'onde\n(mix final)", fill=(0, 0, 0), font=f14)
    d.rectangle([L, y0, W - R_, y0 + hh], outline=(190, 190, 190))
    mid = y0 + hh / 2
    m = y.max(axis=1)
    mn = y.min(axis=1)
    nbx = int(W - L - R_)
    for i in range(nbx):
        a = int(i * N / nbx)
        b = max(a + 1, int((i + 1) * N / nbx))
        hi, lo = m[a:b].max(), mn[a:b].min()
        d.line([(L + i, mid - hi * hh / 2), (L + i, mid - lo * hh / 2)], fill=COUL["master"])
    plaf = lin(PLAFOND_DBTP)
    for sg in (+1, -1):
        d.line([(L, mid - sg * plaf * hh / 2), (W - R_, mid - sg * plaf * hh / 2)], fill=(220, 0, 0))
    d.text((W - R_ - 90, y0 + 2), "−1 dBTP", fill=(220, 0, 0), font=f12)
    y0 += hh + 10
    # niveaux par bus (momentané 0,4 s)
    hh = 240
    d.text((8, y0 + 4), "niveau par bus\n(LUFS momentané,\napres gain master)", fill=(0, 0, 0), font=f14)
    d.rectangle([L, y0, W - R_, y0 + hh], outline=(190, 190, 190))
    lo_db, hi_db = -60.0, -6.0
    def ypos(v): return y0 + hh * (1 - (np.clip(v, lo_db, hi_db) - lo_db) / (hi_db - lo_db))
    for v in range(-60, -5, 10):
        d.line([(L, ypos(v)), (W - R_, ypos(v))], fill=(235, 235, 235))
        d.text((L - 40, ypos(v) - 6), str(v), fill=(120, 120, 120), font=f12)
    g = lin(gain_master)
    for cle, nom in (("mus", "musique"), ("amb", "amb"), ("sfxd", "sfxd"), ("sfx", "sfx"), ("fin", "fin"), ("voix", "voix")):
        t, l = courbe_lufs(M[cle] * g, 0.4, 0.1)
        pts = [(X0(tt), ypos(ll)) for tt, ll in zip(t, l)]
        d.line(pts, fill=COUL[nom], width=2)
    t, l = courbe_lufs(y, 0.4, 0.1)
    d.line([(X0(tt), ypos(ll)) for tt, ll in zip(t, l)], fill=COUL["master"], width=2)
    t, l = courbe_lufs(y, 3.0, 0.1)
    d.line([(X0(tt), ypos(ll)) for tt, ll in zip(t, l)], fill=(120, 120, 120), width=1)
    lx = L + 8
    for nom, txt in (("voix", "voix"), ("musique", "musique"), ("amb", "ambiances"), ("sfxd", "bruitages longs"), ("sfx", "bruitages"),
                     ("fin", "sons de marque"), ("master", "mix (gris : 3 s)")):
        d.rectangle([lx, y0 + 6, lx + 14, y0 + 18], fill=COUL[nom])
        d.text((lx + 18, y0 + 4), txt, fill=(0, 0, 0), font=f12)
        lx += 130
    y0 += hh + 10
    # pistes
    d.text((8, y0 + 2), "repères placés (une ligne par son)", fill=(0, 0, 0), font=f14)
    y0 += 22
    for i, nom in enumerate(noms_pistes):
        yy = y0 + 15 * i
        if i % 2 == 0:
            d.rectangle([0, yy, W, yy + 15], fill=(248, 248, 248))
        d.text((8, yy + 1), nom, fill=(0, 0, 0), font=f12)
    for p in M["pistes"]:
        if p.bus == "-" or not len(p.donnees):
            continue
        i = noms_pistes.index(p.son)
        yy = y0 + 15 * i
        a, b = X0(p.debut / SR), X0(p.fin / SR)
        d.rectangle([a, yy + 2, max(b, a + 3), yy + 12], fill=COUL.get(p.bus, (0, 0, 0)))
    im.save(chemin)


def dessiner_fin(chemin: Path, X: Contexte, M: dict, y: np.ndarray, gain_master: float) -> None:
    """Zoom sur la fin : les 2,5 s qui précèdent la coupe vers la fin de marque, puis la fin de marque. Forme d'onde du mix,
    niveau (RMS 20 ms, dBFS après master) de chaque bus, repères : coupe, impact, accord final, notes de la signature."""
    from PIL import Image, ImageDraw, ImageFont
    a_img = max(0, X.fin_from - 75)
    a, b = a_img * SPF, len(y)
    dur = (b - a) / SR
    L, R_, W = 150, 30, 2000
    px = (W - L - R_) / dur
    try:
        f12, f14 = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 12), ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 14)
    except Exception:
        f12 = f14 = ImageFont.load_default()
    H1, H2 = 220, 260
    im = Image.new("RGB", (W, 60 + H1 + 30 + H2 + 70), (255, 255, 255))
    d = ImageDraw.Draw(im)
    X0 = lambda img: L + (img * SPF - a) / SR * px
    d.text((10, 8), f"Zoom sur la fin : images {a_img} → {X.duration}  ({a_img / FPS:.2f} s → {X.duration / FPS:.2f} s)", fill=(0, 0, 0), font=f14)
    marques = [(X.fin_from, "coupe → fin de marque", (200, 0, 0)), (X.fin_impact, "impact du bouton", (0, 120, 0))]
    if M.get("coupe") is not None:
        marques.append((M["coupe"], "musique coupée", (40, 100, 200)))
    cal = M["fin_voix"]["cal"]
    marques.append((X.fin_from + cal["mot"], "« À »", (230, 120, 20)))
    marques.append((X.fin_from + cal["fin"], "fin de la voix", (230, 120, 20)))
    for k, (img, nom, coul) in enumerate(marques):
        xx = X0(img)
        d.line([(xx, 40), (xx, 60 + H1 + 30 + H2)], fill=coul)
        d.text((xx + 3, 28 + 12 * (k % 3)), f"{nom} ({img:.1f})", fill=coul, font=f12)
    for i, nt in enumerate((0, 6, 12)):
        xx = X0(X.fin_impact + nt)
        d.line([(xx, 60 + H1 + 24), (xx, 60 + H1 + 30)], fill=(0, 120, 0), width=2)
    y0 = 60
    d.rectangle([L, y0, W - R_, y0 + H1], outline=(190, 190, 190))
    d.text((8, y0 + H1 // 2 - 8), "forme d'onde", fill=(0, 0, 0), font=f14)
    mid = y0 + H1 / 2
    seg = y[a:b].max(axis=1), y[a:b].min(axis=1)
    nbx = int(W - L - R_)
    n = len(seg[0])
    for i in range(nbx):
        u, v = int(i * n / nbx), max(int(i * n / nbx) + 1, int((i + 1) * n / nbx))
        d.line([(L + i, mid - seg[0][u:v].max() * H1 / 2), (L + i, mid - seg[1][u:v].min() * H1 / 2)], fill=(40, 40, 40))
    y0 += H1 + 30
    d.rectangle([L, y0, W - R_, y0 + H2], outline=(190, 190, 190))
    d.text((8, y0 + 4), "niveau RMS 20 ms (dBFS)", fill=(0, 0, 0), font=f12)
    lo, hi = -70.0, -6.0
    ypos = lambda v: y0 + H2 * (1 - (np.clip(v, lo, hi) - lo) / (hi - lo))
    for v in range(-70, -5, 10):
        d.line([(L, ypos(v)), (W - R_, ypos(v))], fill=(235, 235, 235))
        d.text((L - 30, ypos(v) - 6), str(v), fill=(120, 120, 120), font=f12)
    g = lin(gain_master)
    coul = {"voix": (230, 120, 20), "mus": (40, 100, 200), "amb": (40, 150, 80), "sfxd": (150, 70, 170), "sfx": (200, 40, 110), "fin": (20, 170, 190)}
    hop = SR // 50
    for cle, c in list(coul.items()) + [("_mix", (0, 0, 0))]:
        x = (y if cle == "_mix" else M[cle] * g)[a:b]
        k = len(x) // hop
        rms = np.sqrt((x[: k * hop] ** 2).reshape(k, hop, 2).mean(axis=(1, 2)) + 1e-14)
        pts = [(L + (i + 0.5) * hop / SR * px, ypos(20 * np.log10(r))) for i, r in enumerate(rms)]
        d.line(pts, fill=c, width=2 if cle == "_mix" else 1)
    lx = L + 8
    for nom, txt in (("voix", "voix"), ("mus", "musique"), ("amb", "ambiances"), ("sfxd", "bruitages longs"), ("sfx", "bruitages"), ("fin", "sons de marque"), ("_mix", "mix")):
        c = coul.get(nom, (0, 0, 0))
        d.rectangle([lx, y0 + H2 + 8, lx + 14, y0 + H2 + 20], fill=c)
        d.text((lx + 18, y0 + H2 + 6), txt, fill=(0, 0, 0), font=f12)
        lx += 140
    chemin.parent.mkdir(parents=True, exist_ok=True)
    im.save(chemin)


def rapport(chemin: Path, X: Contexte, M: dict, y: np.ndarray, info: dict, ff: dict, ff_pre: dict, extra: dict) -> None:
    L = []
    N = len(y)
    fv = M["fin_voix"]
    cal = fv["cal"]
    L.append("RAPPORT DE MIXAGE — bande-son « la Grande Pyramide » (série CHANTIERS)")
    L.append("=" * 78)
    L.append("Généré par audio/pyramide_mix.py")
    L.append(f"Sortie : {extra['sortie']}" + (f"  (copie : {MIX_OUT})" if extra["officiel"] else "  (VARIANTE : le mix officiel n'est pas touché)"))
    L.append(f"Format : {SR} Hz, 16 bits, stéréo, {N} échantillons = {N / SR:.4f} s = {N // SPF} images "
             f"(DURATION = {X.duration} images)")
    L.append(f"Voix de narration : {extra['voix_nom']}")
    L.append(f"Voix « À demain ! » : {fv['nom']}.mp3 (prise n° {fv['prise']}, la même que la vidéo 1)")
    L.append("")
    L.append("NIVEAUX FINAUX (mesure ffmpeg ebur128 sur le fichier écrit)")
    L.append(f"  Loudness intégré : {ff['I']:.2f} LUFS   (cible {CIBLE_LUFS:.1f})")
    L.append(f"  Crête vraie      : {ff['TP']:.2f} dBTP    (plafond {PLAFOND_DBTP:.1f})")
    L.append(f"  Écart de loudness: {ff['LRA']:.1f} LU")
    L.append(f"  Contrôle interne : {extra['I_int']:.2f} LUFS (BS.1770 maison), crête vraie {extra['TP_int']:.2f} dBTP, "
             f"crête échantillon {extra['pic_db']:.2f} dBFS")
    L.append(f"  Saturation       : {extra['nb_sat']} échantillon(s) à ±32767/-32768 (attendu : 0)")
    L.append(f"  Limiteur         : réduction maximale {info['reduction_max_db']:.2f} dB, "
             f"{100 * info['part_limitee']:.2f} % du temps au-delà de 0,2 dB de réduction")
    if info["zones_limiteur"]:
        L.append("  Limiteur, zones à plus de 1 dB de réduction : " + ", ".join(
            f"{a:.2f}-{b:.2f} s (max {m:.1f} dB)" for a, b, m in info["zones_limiteur"]))
    else:
        L.append("  Limiteur, zones à plus de 1 dB de réduction : aucune")
    L.append(f"  Gain master      : {info['gain_master_db']:+.2f} dB appliqué à la somme ({info['iterations']} itération(s) ; "
             f"somme avant master {info['I_avant']:.2f} LUFS)")
    L.append(f"  Durée            : {N} échantillons (attendu {X.duration * SPF} = DURATION × {SPF}) : "
             + ("OK" if N == X.duration * SPF else "ÉCART !"))
    L.append("")
    L.append("NIVEAUX PAR BUS (loudness intégré, après ducking, avant gain master)")
    for k, nom in (("voix", "voix"), ("mus", "musique"), ("amb", "ambiances"), ("sfxd", "bruitages longs"), ("sfx", "bruitages"),
                   ("fin", "sons de marque")):
        L.append(f"  {nom:<16}: {extra['bus_I'][k]:7.2f} LUFS intégré   crête {extra['bus_pic'][k]:6.2f} dBFS")
    L.append(f"  Voix traitée ramenée à {VOIX_LUFS:.1f} LUFS (gain {M['g_voix']:+.2f} dB). Écart de chaque phrase à la moyenne AVANT égalisation "
             f"(+ = plus faible que la moyenne) : " + ", ".join(f"{l['id']} {l['ecart_avant_db']:+.1f}" for l in M["lignes"]))
    L.append(f"  Correction appliquée (limitée à ± {EGALISATION_MAX_DB:.1f} dB) : " + ", ".join(f"{l['id']} {l['corr_db']:+.1f}" for l in M["lignes"]))
    L.append(f"  Somme des stems vs musique.wav : écart max {M['residu_stems_db']:.1f} dBFS (≈ identiques si < -60)")
    L.append("")
    sp = M["spectre_voix"]
    L.append("VOIX : SPECTRE AVANT / APRÈS LA CHAÎNE DE TRAITEMENT (L01-L11 bout à bout, niveau par octave, dB par rapport à l'octave de 1 kHz)")
    L.append("  octave centrée    brute   traitée   écart")
    for c in sp["brut"]:
        L.append(f"  {c:>9d} Hz   {sp['brut'][c]:6.1f}   {sp['traite'][c]:6.1f}   {sp['traite'][c] - sp['brut'][c]:+5.1f}")
    L.append(f"  Sibilance (énergie 5,5-10,5 kHz / médium 300-3500 Hz, 99e centile des trames de 10 ms) : brute {sp['sib_brut']:+.1f} dB, "
             f"traitée {sp['sib_traite']:+.1f} dB")
    L.append("  Chaîne : passe-haut 90 Hz ; creux −3 dB à 300 Hz (Q 0,7) ; +1 dB à 3 kHz (Q 1,2) ; −2 dB à 8 kHz (Q 1,4) ; "
             "de-esser 5,5-10,5 kHz (seuil −15 dB, 3,5:1, −9 dB max) ; compresseur 2:1 à −24 dB. L'ancienne chaîne (voix terne) "
             "ajoutait +3 dB de 2 à 16 kHz : abandonnée.")
    L.append("")
    L.append("ÉQUILIBRE PENDANT LA VOIX (loudness 3 s glissant, médiane sur les instants où la voix parle ; après gain master)")
    for k, v in extra["equilibre"].items():
        L.append(f"  {k:<30}: {v}")
    L.append("")
    L.append("INTELLIGIBILITÉ : voix / (tout le reste) par phrase, énergie pondérée K sur la durée de la phrase")
    L.append("  (à droite : énergie de chaque bus par rapport à la voix, en dB ; plus c'est négatif, plus c'est discret ;")
    L.append("   « dégagée » = part des cases temps × tiers d'octave de la voix où elle dépasse le reste de 3 dB)")
    for r in extra["snr"]:
        nom = "FIN  « À demain ! »" if r[0] == "FIN" else r[0]
        L.append(f"  {nom:<18}{r[1]:5.1f} s → {r[2]:5.1f} s   voix {r[3]:+5.1f} dB au-dessus du reste   dégagée {r[5]:3.0f} %   |   "
                 + "  ".join(f"{k} {v:+5.1f}" if v > -100 else f"{k}     -" for k, v in r[4].items()))
    L.append("")
    L.append("FIN DE MARQUE (images globales = FIN_MARQUE.from + image locale de CUES_FIN)")
    L.append(f"  FIN_MARQUE : image {X.fin_from} → {X.duration} ({X.fin_from / FPS:.3f} s → {X.duration / FPS:.3f} s) ; impact du bouton : "
             f"image {X.fin_impact} ({X.fin_impact / FPS:.3f} s) = locale {X.fin['impact']}")
    L.append(f"  Voix « À demain ! » : {fv['nom']}.mp3 = prise {fv['prise']} ; fichier rogné de {fv['rogner_s']:.3f} s et coupé après {fv['couper_s']:.2f} s "
             f"(fondu {A_DEMAIN_FONDU_SORTIE_S * 1000:.0f} ms), posée à l'image {X.fin_from + int(cal['image'])} (locale {cal['image']}) ; "
             f"« À » à l'image locale {cal['mot']}, « -main » à {cal['accent']} (impact {X.fin['impact']}), fin de la voix à {cal['fin']}")
    L.append(f"  Niveau de la voix : momentané max {fv['m_max_traite']:.1f} LUFS (avant master) = médiane des phrases de la narration "
             f"({fv['m_max_narration']:.1f}) {A_DEMAIN_EXTRA_DB:+.1f} dB ; gain appliqué à la voix traitée {fv['g_db']:+.1f} dB, "
             f"soit {fv['g_vs_fichier_db']:+.1f} dB par rapport au fichier MP3 (momentané max du MP3 : {fv['m_max_brut']:.1f} LUFS)")
    L.append("  Sons de marque : gain du catalogue src/blocs/marque/sons.json pour la prise retenue (« gain_db_par_prise », voix à 0 dB) "
             "+ le gain de la voix ci-dessus ; bus à part, sans ducking ni plafond")
    for p in sorted(M["pistes"], key=lambda p: p.debut):
        if p.bus == "fin":
            L.append(f"    image {p.image:5d} ({p.debut / SR:7.3f} s → {p.fin / SR:7.3f} s)  {p.cue_id:<16} {p.son:<18} {p.regle}")
    if M["info_final"]:
        i = M["info_final"]
        L.append(f"  Musique : accord final (musique_final) à l'image {i['image']} ({i['image'] / FPS:.3f} s), tenu jusqu'à la coupe {i['debut_fondu']}, "
                 f"fondu jusqu'à l'image {i['fin_fondu']} (une image avant l'impact) : le clac tombe dans un air propre ; "
                 f"ambiances et bruitages de l'histoire fondus sur les {COUPURE_FONDU_IMAGES} images qui précèdent la coupe")
    L.append("")
    L.append("CALAGE DES VOIX (corrélation croisée du fichier d'origine avec mix.wav, en échantillons ; 0 = à la position VOIX[i].from × 1600)")
    L.append("  " + ", ".join(f"{i} {d:+d}" for i, d in extra["calage"]))
    L.append(f"RACCORD FIN → DÉBUT (si la vidéo boucle) : niveau RMS des 50 derniers ms {extra['fin_db']:.1f} dBFS, des 50 premiers ms "
             f"{extra['debut_db']:.1f} dBFS ; dernier échantillon {extra['dernier']:+.5f}, premier {extra['premier']:+.5f}")
    L.append("")
    L.append("DUCKING")
    L.append(f"  musique (stems) : " + ", ".join(f"{k} {v:+.0f} dB" for k, v in DUCK_STEMS_DB.items())
             + f" ; ambiances {DUCK_AMBIANCES_DB:+.0f} dB ; bruitages longs {DUCK_BRUITAGES_LONGS_DB:+.0f} dB")
    L.append(f"  anticipation {DUCK_ANTICIPATION_S * 1000:.0f} ms, attaque τ={DUCK_ATTAQUE_S * 1000:.0f} ms, maintien "
             f"{DUCK_MAINTIEN_S * 1000:.0f} ms, relâche τ={DUCK_RELACHE_S * 1000:.0f} ms ; voix « présente » au-dessus de "
             f"{DUCK_SEUIL_DB:.0f} dBFS RMS (10 ms) — calculé sur la voix réelle (narration + « À demain ! »)")
    L.append(f"  part du temps où le ducking dépasse 50 % : {100 * float((M['duck'] > 0.5).mean()):.0f} %")
    L.append("  Ducking (1 = plein) juste avant le début du fichier de chaque phrase, à −100 ms / −50 ms / 0 : "
             + ", ".join(f"{i} {a:.2f}/{b:.2f}/{c:.2f}" for i, a, b, c in extra["duck_attaque"]))
    L.append("  Remontée de la musique après la dernière phrase (L11) : ducking sous 50 % " + extra["duck_relache"])
    L.append("")
    L.extend(lignes_rapport_pyramide(X, M, extra))
    L.append("VOIX PLACÉES")
    for v in X.data["voix"]:
        L.append(f"  {v['id']}  image {v['from']:4d} → {v['to']:4d}   {v['from'] / FPS:7.3f} s → {v['to'] / FPS:7.3f} s   "
                 f"({v['texte'][:60]})")
    L.append(f"  FIN  image {X.fin_from + int(cal['image']):4d} → {X.fin_from + int(round(cal['fin'])):4d}   "
             f"{(X.fin_from + cal['image']) / FPS:7.3f} s → {(X.fin_from + cal['fin']) / FPS:7.3f} s   (À demain !)")
    L.append("")
    L.append(f"REPÈRES PLACÉS : {sum(1 for p in M['pistes'] if p.bus != '-' and len(p.donnees))} sons posés "
             f"({len(X.data['cues'])} repères dans les chapitres + {len(X.fin['cues'])} de la fin de marque)")
    L.append(f"  Niveaux : « M-max » = loudness momentané (0,4 s) maximal du son seul, « crête » = crête du son seul, après gain master "
             f"et avant ducking. Référence : voix pendant qu'elle parle, momentané médian {extra['ref_voix']:.1f} LUFS.")
    L.append("  image     début s   fin s   repère                  son                         M-max  crête   règle appliquée")
    for p in sorted(M["pistes"], key=lambda p: (p.debut, p.cue_id)):
        if p.bus == "-":
            L.append(f"  {p.image:5d}     {p.debut / SR:7.3f}    -      {p.cue_id:<22}  {p.son:<26}   -      -     {p.regle}")
            continue
        L.append(f"  {p.image:5d}     {p.debut / SR:7.3f}  {p.fin / SR:7.3f}  {p.cue_id:<22}  {p.son:<26} {p.m_max:6.1f} {p.pic:6.1f}   {p.regle}")
    L.append("")
    L.append("VÉRIFICATIONS DES REPÈRES")
    v = extra["verif"]
    L.append(f"  {v['n_cues']} repères des chapitres + {v['n_fin']} de la fin de marque, {v['n_poses']} sons posés.")
    L.append("  Repères hors de la durée (image < 0 ou ≥ DURATION) : " + ("aucun" if not v["hors_duree"] else ""))
    for t in v["hors_duree"]:
        L.append("    - " + t)
    L.append("  Repères de l'histoire posés après la coupe vers la fin de marque : " + ("aucun" if not v["apres_coupe"] else ""))
    for t in v["apres_coupe"]:
        L.append("    - " + t)
    L.append(f"  Sons de l'histoire tronqués par la coupe franche (fondu de {COUPURE_FONDU_IMAGES} images sauf règle contraire) : "
             + ("aucun" if not v["tronques"] else f"{len(v['tronques'])}"))
    for t in v["tronques"]:
        L.append("    - " + t)
    L.append("  Silences : trous de plus de 0,25 s où le mix passe sous -45 LUFS (momentané 0,4 s) : "
             + ("aucun" if not extra["trous"] else ""))
    for t in extra["trous"]:
        L.append("    - " + t)
    L.append("")
    L.append("SONS MANQUANTS : " + ("aucun" if not M["manquants"] else ""))
    for s in M["manquants"]:
        L.append("  " + s)
    L.append("AVERTISSEMENTS : " + ("aucun" if not AVERT else ""))
    for a in AVERT:
        L.append("  - " + a)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text("\n".join(L) + "\n", encoding="utf-8")



def verifier_reperes(X: Contexte, M: dict) -> dict:
    """Aucun repère manquant ou hors durée : liste ce qui sort de [0, DURATION[ ou tombe après la coupe vers la fin de marque."""
    hors, apres, tronques = [], [], []
    for c in X.data["cues"]:
        if c["image"] < 0 or c["image"] >= X.duration:
            hors.append(f"{c['id']} (image {c['image']}, durée {X.duration})")
        elif c["image"] >= X.fin_from and c["son"] != "musique_final":
            apres.append(f"{c['id']} (image {c['image']} ≥ coupe {X.fin_from})")
    for c in X.fin["cues"]:
        g = X.fin_from + int(c["image"])
        if int(c["image"]) < 0 or g >= X.duration:
            hors.append(f"{c['id']} (fin de marque, image locale {c['image']}, globale {g})")
    for p in M["pistes"]:
        if "tronqué à la coupe" in p.regle:
            tronques.append(f"{p.cue_id} ({p.son}, image {p.image})")
    return {"n_cues": len(X.data["cues"]), "n_fin": len(X.fin["cues"]),
            "n_poses": sum(1 for p in M["pistes"] if p.bus != "-" and len(p.donnees)),
            "hors_duree": hors, "apres_coupe": apres, "tronques": tronques}


def trous_du_mix(y: np.ndarray, seuil_lufs: float = -45.0, duree_min_s: float = 0.25) -> list:
    """Intervalles où le loudness momentané du mix passe sous le seuil plus longtemps que duree_min_s."""
    t, l = courbe_lufs(y, 0.4, 0.05)
    bas = l < seuil_lufs
    sortie = []
    i = 0
    while i < len(bas):
        if bas[i]:
            j = i
            while j + 1 < len(bas) and bas[j + 1]:
                j += 1
            a, b = t[i] - 0.2, t[j] + 0.2
            if b - a >= duree_min_s:
                sortie.append(f"{max(0.0, a):.2f} s → {min(len(y) / SR, b):.2f} s (images {int(max(0.0, a) * FPS)} → {int(min(len(y) / SR, b) * FPS)})")
            i = j + 1
        else:
            i += 1
    return sortie


def regler_leitmotiv(X: Contexte, pistes: list, voix: np.ndarray, mus: np.ndarray, bus: dict, marque: np.ndarray) -> list:
    """★ Réglage fin des « toc » du leitmotiv. Pour chacun : gain tel que le toc relève l'énergie du mix de
    LEIT_RELEVE_TEL_CIBLE_DB dans les 120 ms qui suivent son attaque, mesurée après un passe-haut à 300 Hz (téléphone), borné par
    la crête (LEIT_CRETE_MAX_DBFS) et par le loudness momentané max (voix + LEIT_REL_MIN_DB … + LEIT_REL_MAX_DB). Le toc est remplacé
    dans le bus des bruitages. Retourne une description par toc."""
    N = len(voix)
    leit = sorted((p for p in pistes if p.leitmotiv and getattr(p, "unit", None) is not None and len(p.unit)), key=lambda p: p.debut)

    def tel(x: np.ndarray) -> np.ndarray:
        return filtre(x, biquad("hp", 400, q=0.707), biquad("hp", 400, q=0.707))

    def e(x: np.ndarray) -> float:
        return float((x ** 2).mean()) + 1e-20

    infos = []
    for p in leit:
        m_unit, pk_unit = lufs_m_max(p.unit), db(np.abs(p.unit).max())
        # (tour 2) le premier toc de S02 tombe sur une syllabe (« dix ») : il garde l'ancien plancher, les autres sont dans des trous de voix
        g_min = X.m_voix_ref + (-7.0 if p.cue_id == "s02_toc0" else LEIT_REL_MIN_DB) - m_unit
        g_max = min(X.m_voix_ref + LEIT_REL_MAX_DB - m_unit, LEIT_CRETE_MAX_DBFS - pk_unit)
        a = p.debut
        b = min(N, a + int(0.12 * SR))
        a0 = max(0, a - SR // 2)
        i0 = a - a0
        somme = voix[a0:b] + mus[a0:b] + bus["amb"][a0:b] + bus["sfxd"][a0:b] + bus["sfx"][a0:b] + marque[a0:b]
        n = min(len(p.unit), b - a)
        actuel, unite = np.zeros_like(somme), np.zeros_like(somme)
        actuel[i0:i0 + n] = p.donnees[:n]
        unite[i0:i0 + n] = p.unit[:n]
        reste = somme - actuel
        cible = 10 ** (LEIT_RELEVE_TEL_CIBLE_DB / 10) - 1
        g_ideal = 10 * np.log10(cible * e(tel(reste)[i0:]) / e(tel(unite)[i0:]))
        g = float(np.clip(g_ideal, g_min, g_max))
        borne = "" if abs(g - g_ideal) < 1e-6 else (" (borné par la crête/le niveau max)" if g < g_ideal else " (borné par le niveau min)")
        nouveau = p.unit * lin(g)
        fin = min(N, p.debut + len(nouveau))
        bus[p.bus][p.debut:fin] += (nouveau - p.donnees)[: fin - p.debut]
        p.donnees, p.gain_db = nouveau, g
        p.regle += (f"; RÉGLAGE FIN du leitmotiv : gain {g:+.1f} dB (idéal {g_ideal:+.1f} dB pour relever le mix de "
                    f"{LEIT_RELEVE_TEL_CIBLE_DB:+.0f} dB en bande téléphone{borne})")
        infos.append({"id": p.cue_id, "gain_db": g, "ideal_db": float(g_ideal), "borne": borne.strip(" ()"), "rel_voix_db": g + m_unit - X.m_voix_ref})
    return infos


def mesure_leitmotiv(M: dict, g: float, fenetre_s: float = 0.12) -> list:
    """★ Pour chaque « toc » du leitmotiv : ce qu'il ajoute au mix dans les `fenetre_s` qui suivent son attaque.
    - « relève » : énergie (RMS) du mix complet / énergie du mix privé de ce toc, en dB (pleine bande puis après un
      passe-haut à 300 Hz = haut-parleur de téléphone) ; 3 dB = le toc double l'énergie du reste, c'est un coup franc ;
    - « toc / reste » : niveau du toc seul par rapport à TOUT le reste (voix, musique, ambiances, autres bruitages) ;
    - « toc / voix » : par rapport à la voix seule dans la même fenêtre (None si elle se tait)."""
    somme = (M["voix"] + M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]) * g
    voix = M["voix"] * g

    def e(x: np.ndarray) -> float:
        return 10 * np.log10(float((x ** 2).mean()) + 1e-20)

    def tel(x: np.ndarray) -> np.ndarray:
        return filtre(x, biquad("hp", 400, q=0.707), biquad("hp", 400, q=0.707))

    res = []
    for p in M["pistes"]:
        if not getattr(p, "leitmotiv", False) or not len(p.donnees):
            continue
        a = max(0, p.debut)
        b = min(len(somme), a + int(fenetre_s * SR))
        a0 = max(0, a - SR // 2)          # un peu de contexte avant pour amorcer les filtres
        tout = somme[a0:b].copy()
        toc = np.zeros_like(tout)
        n = min(len(p.donnees) - (a - p.debut), b - a)
        toc[a - a0: a - a0 + n] = p.donnees[a - p.debut: a - p.debut + n] * g
        reste = tout - toc
        i0 = a - a0
        v = e(voix[a:b])
        res.append({
            "id": p.cue_id, "image": p.image, "t": p.debut / SR, "son": p.son,
            "releve_db": e(tout[i0:]) - e(reste[i0:]),
            "releve_tel_db": e(tel(tout)[i0:]) - e(tel(reste)[i0:]),
            "toc_vs_reste_db": e(toc[i0:]) - e(reste[i0:]),
            "toc_vs_reste_tel_db": e(tel(toc)[i0:]) - e(tel(reste)[i0:]),
            "toc_vs_voix_db": (e(toc[i0:]) - v) if v > -75 else None,
            "m_max": p.m_max if hasattr(p, "m_max") else float("nan"),
        })
    return res


def dessiner_toc(chemin: Path, M: dict, y: np.ndarray, g: float, mesures: list) -> None:
    """★ Un panneau par « toc » du leitmotiv : forme d'onde du mix final (gris), de la voix (orange) et du toc seul (rouge)
    de 0,3 s avant à 0,9 s après l'attaque."""
    from PIL import Image, ImageDraw, ImageFont
    pistes = [p for p in M["pistes"] if getattr(p, "leitmotiv", False) and len(p.donnees)]
    if not pistes:
        return
    cols = min(3, len(pistes))
    rows = (len(pistes) + cols - 1) // cols
    pw, ph, marge = 640, 230, 12
    im = Image.new("RGB", (cols * (pw + marge) + marge, rows * (ph + 34 + marge) + marge), (255, 255, 255))
    d = ImageDraw.Draw(im)
    try:
        f12, f14 = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 12), ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 14)
    except Exception:
        f12 = f14 = ImageFont.load_default()
    voix = M["voix"][:, 0] * g
    avant, apres = int(0.3 * SR), int(0.9 * SR)
    for k, p in enumerate(pistes):
        cx, cy = marge + (k % cols) * (pw + marge), marge + (k // cols) * (ph + 34 + marge)
        a = max(0, p.debut - avant)
        b = min(len(y), p.debut + apres)
        mes = next((m for m in mesures if m["id"] == p.cue_id), None)
        titre = f"{p.cue_id} — image {p.image} ({p.debut / SR:.3f} s) — {p.son}"
        if mes:
            titre += f" — relève {mes['releve_db']:+.1f} dB (tél. {mes['releve_tel_db']:+.1f})"
        d.text((cx, cy), titre, fill=(0, 0, 0), font=f12)
        y0 = cy + 18
        d.rectangle([cx, y0, cx + pw, y0 + ph], outline=(190, 190, 190))
        mid = y0 + ph / 2
        toc = np.zeros(len(y))
        fin = min(len(y), p.debut + len(p.donnees))
        toc[p.debut:fin] = p.donnees[: fin - p.debut, :].mean(axis=1) * g
        for serie, coul in ((y.mean(axis=1), (150, 150, 150)), (voix, (230, 120, 20)), (toc, (210, 30, 60))):
            for i in range(pw):
                u, v = a + int(i * (b - a) / pw), a + max(int(i * (b - a) / pw) + 1, int((i + 1) * (b - a) / pw))
                seg = serie[u:v]
                if len(seg):
                    d.line([(cx + i, mid - seg.max() * ph / 2), (cx + i, mid - seg.min() * ph / 2)], fill=coul)
        xa = cx + (p.debut - a) / (b - a) * pw
        d.line([(xa, y0), (xa, y0 + ph)], fill=(0, 120, 0))
        d.text((cx + 4, y0 + ph + 2), "gris : mix final · orange : voix · rouge : toc seul · vert : attaque", fill=(90, 90, 90), font=f12)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    im.save(chemin)


def lignes_rapport_pyramide(X: Contexte, M: dict, extra: dict) -> list:
    """★ Sections du rapport propres à la pyramide : musique et sa coupure, leitmotiv, tapis fusionnés, sons recalés."""
    L = []
    L.append("MUSIQUE")
    L.append(f"  musique.wav (4 stems : {', '.join(STEMS)}) posée à l'image 0 (coupée à {X.duration} images), gain {MUSIQUE_DB:+.1f} dB, "
             f"fondu d'entrée {MUSIQUE_FONDU_ENTREE_IMAGES} images. Somme des stems = musique.wav (écart max {M['residu_stems_db']:.1f} dBFS).")
    if M["coupe"] is not None:
        L.append(f"  COUPURE NETTE à l'image {M['coupe']} ({M['coupe'] / FPS:.3f} s) : repère `_coupe_musique` du chapitre 5 ; les 4 stems fondent en "
                 f"{(COUPE_MUSIQUE_AVANT_S + COUPE_MUSIQUE_APRES_S) * 1000:.0f} ms (de {M['coupe'] / FPS - COUPE_MUSIQUE_AVANT_S:.3f} s à "
                 f"{M['coupe'] / FPS + COUPE_MUSIQUE_APRES_S:.3f} s) ; la montée `riser_arete` se coupe à la même image, le vent reste seul.")
        L.append(f"  Vérification : niveau RMS de la musique seule 100 ms avant la coupure {extra['coupe_avant_db']:.1f} dBFS, 100 ms après "
                 f"{extra['coupe_apres_db']:.1f} dBFS ; dernière image où la musique dépasse −60 dBFS : {extra['coupe_derniere_image']}.")
    else:
        L.append(f"  Sans repère de coupure : la musique tient jusqu'à la coupe ({X.fin_from}) puis s'éteint en fondu jusqu'à l'image {X.fin_impact - 1}.")
    L.append("  Calage sur les mots : la musique a été recalée par `python audio/pyramide_sons.py --seulement musique` sur les repères des chapitres "
             "(temps forts = les « toc » de S01 et de S02, grand accord = toc_final, sommet de la montée = coupure) : voir sons.json > _musique.source_*.")
    de = M["duck_effectif"]
    L.append("  Ducking réellement appliqué (énergie avec / sans ducking, là où la voix est pleinement présente) : "
             + ", ".join(f"{k} {v:+.1f} dB" for k, v in de.items()) + f"  (réglages : stems {', '.join(f'{k} {v:+.0f}' for k, v in DUCK_STEMS_DB.items())} dB)")
    L.append("")
    L.append("LEITMOTIV « toc » : ce que chaque coup ajoute au mix dans les 120 ms qui suivent son attaque (après master)")
    L.append(f"  Réglage : chaque toc est réglé par mesure (regler_leitmotiv) pour relever le mix de {LEIT_RELEVE_TEL_CIBLE_DB:+.0f} dB en bande téléphone dans les 120 ms "
             f"de son attaque, borné par la crête ({LEIT_CRETE_MAX_DBFS:+.0f} dBFS avant master) et par son loudness momentané max entre la voix {LEIT_REL_MIN_DB:+.1f} et "
             f"{LEIT_REL_MAX_DB:+.1f} dB (voix de référence : médiane des phrases, {X.m_voix_ref:.1f} LUFS-M avant master). Toc accéléré de S03 : voix {ACCELERE_REL_VOIX_DB:+.0f} dB.")
    L.append("  relève = énergie du mix avec le toc / sans le toc (3 dB = le toc double l'énergie du reste) ; tél. = après passe-haut 300 Hz ;")
    L.append("  toc/reste = toc seul par rapport à tout le reste ; toc/voix = par rapport à la voix seule dans la fenêtre.")
    L.append("  repère                  image  temps s   son        relève   (tél.)   toc/reste  (tél.)   toc/voix   M-max toc    gain      M-max vs voix")
    reg = {r["id"]: r for r in M.get("reglage_leitmotiv", [])}
    for m in extra["leitmotiv"]:
        r = reg.get(m["id"], {})
        tv = f"{m['toc_vs_voix_db']:+6.1f} dB" if m["toc_vs_voix_db"] is not None else "voix absente"
        L.append(f"  {m['id']:<22} {m['image']:5d}  {m['t']:7.3f}   {m['son']:<10} {m['releve_db']:+5.1f} dB {m['releve_tel_db']:+5.1f} dB   "
                 f"{m['toc_vs_reste_db']:+6.1f} dB {m['toc_vs_reste_tel_db']:+5.1f} dB   {tv}   {m['m_max']:6.1f} LUFS  {r.get('gain_db', float('nan')):+6.1f} dB  {r.get('rel_voix_db', float('nan')):+5.1f} dB  {r.get('borne', '')}")
    L.append("")
    L.append("TAPIS D'AMBIANCE FUSIONNÉS, SONS CALÉS À L'ÉCHANTILLON ET SONS RECALÉS GESTE PAR GESTE (voir aussi la colonne « règle appliquée » plus bas)")
    for p in sorted(M["pistes"], key=lambda p: (p.debut, p.cue_id)):
        if p.bus == "-" and p.regle.startswith("non posé"):
            L.append(f"  {p.cue_id:<22} {p.regle}")
        elif ("calée sur l'image" in p.regle) or ("extrait" in p.regle) or ("calée à l'échantillon" in p.regle) or ("fin du fichier calée" in p.regle):
            L.append(f"  {p.cue_id:<22} {p.son:<22} {p.regle.split(';', 1)[-1].strip()}")
    L.append("")
    return L


# =====================================================================================================
# 10. Programme principal
# =====================================================================================================
def mediane_pendant_voix(M: dict, y: np.ndarray, g: float) -> dict:
    """Médiane du loudness 3 s de chaque bus sur les instants où la voix parle (centre de fenêtre dans une phrase)."""
    res = {}
    t, lv = courbe_lufs(M["voix"] * g, 3.0, 0.1)
    masque = np.zeros(len(t), bool)
    for v in M["lignes"]:
        a = v["from"] / FPS
        b = a + len(v["y"]) / SR
        masque |= (t >= a) & (t <= b)
    def med(x):
        tt, l = courbe_lufs(x, 3.0, 0.1)
        n = min(len(l), len(masque))
        l = l[:n][masque[:n]]
        return float(np.median(l)) if len(l) else float("nan")
    v_med = med(M["voix"] * g)
    res["voix (LUFS 3 s)"] = f"{v_med:.1f}"
    for k, nom in (("mus", "musique"), ("amb", "ambiances"), ("sfxd", "bruitages longs"), ("sfx", "bruitages")):
        m = med(M[k] * g)
        res[f"{nom} (LUFS 3 s)"] = f"{m:.1f}   ({m - v_med:+.1f} LU par rapport à la voix)"
    m = med(y)
    res["mix complet (LUFS 3 s)"] = f"{m:.1f}"
    return res


def voix_degagee(voix_mono: np.ndarray, reste_mono: np.ndarray, a: int, b: int) -> float:
    """Part (%) des cases temps × tiers d'octave de la voix qui ne sont pas masquées : sur [a, b) échantillons, STFT de
    20 ms (pas de 10 ms), bandes de tiers d'octave de 100 Hz à 8 kHz ; on ne compte que les cases où la voix est
    à moins de 30 dB de sa case la plus forte ; une case est « dégagée » si la voix y dépasse le reste de 3 dB."""
    from scipy.signal import stft
    nper = SR // 50
    kw = dict(fs=SR, nperseg=nper, noverlap=nper // 2, boundary=None, padded=False)
    f, _, Zv = stft(voix_mono[a:b], **kw)
    _, _, Zr = stft(reste_mono[a:b], **kw)
    bords = [100.0 * 2 ** (k / 3) for k in range(0, 19)]
    ev, er = [], []
    for lo, hi in zip(bords[:-1], bords[1:]):
        m = (f >= lo) & (f < hi)
        if m.any():
            ev.append((np.abs(Zv[m]) ** 2).sum(axis=0))
            er.append((np.abs(Zr[m]) ** 2).sum(axis=0))
    ev, er = np.array(ev), np.array(er)
    utile = ev > ev.max() * 1e-3
    if not utile.any():
        return float("nan")
    return float(100.0 * ((ev > er * 10 ** 0.3) & utile).sum() / utile.sum())


def snr_par_phrase(M: dict, g: float) -> list:
    """Par phrase : voix / reste (dB), énergie pondérée K de chaque bus par rapport à la voix (dB) et part de la voix
    non masquée (%). Dernière ligne : « À demain ! » (de son premier mot à la fin de la voix mesurée par la marque)."""
    voix = pondere_k(M["voix"] * g)
    autres = M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    reste = pondere_k(autres * g)
    bus = {nom: pondere_k(M[k] * g) for k, nom in (("mus", "musique"), ("amb", "ambiances"), ("sfxd", "longs"), ("sfx", "bruitages"), ("fin", "marque"))}
    mono_v = (M["voix"] * g).mean(axis=1)
    mono_r = (autres * g).mean(axis=1)
    sortie = []
    fenetres = [(l["id"], l["from"] * SPF, l["from"] * SPF + len(l["y"])) for l in M["lignes"]]
    fv = M["fin_voix"]
    cal = fv["cal"]
    fenetres.append(("FIN", int(round(fv["debut"] + (cal["mot"] - cal["image"]) * SPF)),
                     int(fv["debut"] + (cal["fin"] - cal["image"]) * SPF)))
    for ident, a, b in fenetres:
        ev = float((voix[a:b] ** 2).sum()) + 1e-20
        er = float((reste[a:b] ** 2).sum()) + 1e-20
        parts = {nom: 10 * np.log10((float((x[a:b] ** 2).sum()) + 1e-20) / ev) for nom, x in bus.items()}
        sortie.append((ident, a / SR, b / SR, 10 * np.log10(ev / er), parts, voix_degagee(mono_v, mono_r, a, b)))
    return sortie


def calage_voix(M: dict, mix: np.ndarray, X: Contexte) -> list:
    """Décalage (en échantillons) entre chaque phrase du fichier voix d'origine et sa position dans mix.wav, par
    corrélation croisée sur ±50 ms : 0 = calée à l'échantillon (les filtres ajoutent au plus quelques échantillons).
    Dernière entrée : « À demain ! » (segment rogné du MP3)."""
    mono = mix.mean(axis=1)
    sortie = []
    marge = int(0.05 * SR)

    def decalage(x: np.ndarray, a: int) -> int:
        seg = mono[max(0, a - marge): a + len(x) + marge]
        dec = a - max(0, a - marge)
        n = 1 << int(np.ceil(np.log2(len(seg) + len(x))))
        cc = np.fft.irfft(np.fft.rfft(seg, n) * np.conj(np.fft.rfft(x, n)), n)
        lags = np.arange(-len(x) + 1, len(seg))
        cc = np.concatenate([cc[-(len(x) - 1):], cc[: len(seg)]]) if len(x) > 1 else cc[: len(seg)]
        return int(lags[int(np.argmax(cc))] - dec)

    for v in X.data["voix"]:
        x = lire_wav(PUBLIC / v["fichier"])
        if x.ndim > 1:
            x = x.mean(axis=1)
        sortie.append((v["id"], decalage(x, v["from"] * SPF)))
    fv = M["fin_voix"]
    sortie.append(("FIN", decalage(fv["brut"], fv["debut"])))
    return sortie


def metriques_pistes(M: dict, g: float) -> float:
    """Pour chaque son posé : loudness momentané maximal (0,4 s) et crête, après gain master, avant ducking.
    Retourne la médiane du loudness momentané de la voix pendant qu'elle parle (référence)."""
    t, lv = courbe_lufs(M["voix"] * g, 0.4, 0.1)
    masque = np.zeros(len(t), bool)
    for v in M["lignes"]:
        a = v["from"] / FPS
        masque |= (t >= a + 0.2) & (t <= a + len(v["y"]) / SR - 0.2)
    ref = float(np.median(lv[masque]))
    for p in M["pistes"]:
        if p.bus == "-" or not len(p.donnees):
            p.m_max, p.pic = float("nan"), float("nan")
            continue
        x = p.donnees * g
        if len(x) < int(0.4 * SR) + 2:
            x = np.pad(x, ((0, int(0.4 * SR) + 2 - len(x)), (0, 0)))
        _, l = courbe_lufs(x, 0.4, 0.05)
        p.m_max = float(l.max())
        p.pic = db(np.abs(p.donnees * g).max())
    return ref


def main() -> int:
    global A_DEMAIN
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", action="store_true", help="réutiliser les repères du dernier passage (pas d'esbuild)")
    ap.add_argument("--a-demain", default=A_DEMAIN, choices=sorted(A_DEMAIN_PRISE),
                    help=f"fichier de la voix « À demain ! » dans public/blocs/marque/voix/ (défaut : {A_DEMAIN})")
    ap.add_argument("--variante", action="store_true",
                    help="écrit le mix dans out/blocs/pyramide/mix_variantes/ au lieu du mix officiel (pour comparer des prises à l'oreille)")
    args = ap.parse_args()

    catalogue = json.loads((PYRAMIDE / "sons.json").read_text(encoding="utf-8"))
    data = extraire_cues(args.cache)
    if "fin" not in data:
        raise RuntimeError("le cache des repères n'a pas la clé « fin » (fin de marque) : relancer sans --cache")
    X = Contexte(data, catalogue)
    A_DEMAIN = args.a_demain
    print(f"{len(data['cues'])} repères, {len(data['voix'])} phrases, {X.duration} images ({X.duration / FPS:.3f} s) ; "
          f"fin de marque {X.fin_from} → {X.duration} ; « À demain ! » = {A_DEMAIN}")

    M = construire(X, catalogue, a_demain=A_DEMAIN)
    somme = M["voix"] + M["mus"] + M["amb"] + M["sfxd"] + M["sfx"] + M["fin"]
    print("master ...")
    y, info = master(somme)
    g = lin(info["gain_master_db"])

    if args.variante:
        VARIANTES.mkdir(parents=True, exist_ok=True)
        suf = A_DEMAIN
        sortie_wav = VARIANTES / f"mix_{suf}.wav"
        rapport_txt = VARIANTES / f"mix_{suf}_rapport.txt"
        png = VARIANTES / f"mix_{suf}_controle.png"
        ecrire_wav16(sortie_wav, y)
    else:
        sortie_wav, rapport_txt, png = MIX_PUBLIC, RAPPORT, PNG
        ecrire_wav16(MIX_PUBLIC, y)
        MIX_OUT.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(MIX_PUBLIC, MIX_OUT)

    # contrôle sur le fichier réellement écrit
    ecrit = lire_wav(sortie_wav)
    ff = mesure_ffmpeg(sortie_wav)
    brut = np.frombuffer(wavfile.read(str(sortie_wav))[1].tobytes(), dtype=np.int16)
    extra = {
        "I_int": lufs_integre(ecrit), "TP_int": crete_vraie_db(ecrit), "pic_db": db(np.abs(ecrit).max()),
        "nb_sat": int(((brut == 32767) | (brut == -32768)).sum()),
        "bus_I": {k: lufs_integre(M[k]) for k in ("voix", "mus", "amb", "sfxd", "sfx", "fin")},
        "bus_pic": {k: db(np.abs(M[k]).max()) for k in ("voix", "mus", "amb", "sfxd", "sfx", "fin")},
        "equilibre": mediane_pendant_voix(M, ecrit, g),
        "snr": snr_par_phrase(M, g),
        "sortie": str(sortie_wav), "officiel": not args.variante,
        "voix_nom": data_voix_nom(),
    }
    extra["ref_voix"] = metriques_pistes(M, g)
    extra["leitmotiv"] = mesure_leitmotiv(M, g)
    mus_g = M["mus"] * g
    if M["coupe"] is not None:
        c0 = M["coupe"] * SPF
        rms = lambda x: db(np.sqrt((x ** 2).mean()))
        extra["coupe_avant_db"] = rms(mus_g[c0 - SR // 10 - SPF: c0 - SPF])
        extra["coupe_apres_db"] = rms(mus_g[c0 + SPF: c0 + SPF + SR // 10])
        par_image = np.sqrt((mus_g[: (len(mus_g) // SPF) * SPF] ** 2).reshape(-1, SPF, 2).mean(axis=(1, 2)) + 1e-14)
        presentes = np.where(20 * np.log10(par_image) > -60.0)[0]
        extra["coupe_derniere_image"] = int(presentes[-1]) if len(presentes) else -1
    extra["calage"] = calage_voix(M, ecrit, X)
    extra["fin_db"] = db(np.sqrt((ecrit[-2400:] ** 2).mean()))
    extra["debut_db"] = db(np.sqrt((ecrit[:2400] ** 2).mean()))
    extra["dernier"] = float(ecrit[-1].mean())
    extra["premier"] = float(ecrit[0].mean())
    duck = M["duck"]
    at = lambda t: float(duck[int(np.clip(round(t * SR), 0, len(duck) - 1))])
    extra["duck_attaque"] = [(l["id"], at(l["from"] / FPS - 0.1), at(l["from"] / FPS - 0.05), at(l["from"] / FPS)) for l in M["lignes"]]
    der = M["lignes"][-1]
    fin_der = (der["from"] * SPF + len(der["y"])) / SR
    apres = np.where(duck[int(fin_der * SR):] < 0.5)[0]
    extra["duck_relache"] = (f"{apres[0] / SR:.2f} s après la fin de la voix ({fin_der:.2f} s)" if len(apres) else "jamais")
    extra["verif"] = verifier_reperes(X, M)
    extra["trous"] = trous_du_mix(ecrit)
    rapport(rapport_txt, X, M, ecrit, info, ff, {}, extra)
    try:
        dessiner(png, X, M, ecrit, info["gain_master_db"], ff)
        dessiner_fin(png.with_name(png.stem + "_fin.png"), X, M, ecrit, info["gain_master_db"])
        dessiner_toc(png.with_name(png.stem + "_toc.png"), M, ecrit, g, extra["leitmotiv"])
    except Exception as e:  # le PNG n'est qu'un contrôle
        avert(f"PNG de contrôle non écrit : {e}")
        rapport(rapport_txt, X, M, ecrit, info, ff, {}, extra)
    print(f"mix : {ff['I']:.2f} LUFS, crête vraie {ff['TP']:.2f} dBTP, LRA {ff['LRA']:.1f} LU")
    print("fichier :", sortie_wav)
    print("rapport :", rapport_txt)
    return 0


def data_voix_nom() -> str:
    """Nom de la voix de narration (src/blocs/pyramide/voix.json) et sa prise continue."""
    try:
        j = json.loads((PYRAMIDE / "voix.json").read_text(encoding="utf-8"))
        return f"{j.get('voix', '?')} — prise continue {j.get('prise', '?')} découpée en {len(j.get('lignes', []))} phrases"
    except Exception:  # pragma: no cover
        return "?"


if __name__ == "__main__":
    sys.exit(main())

