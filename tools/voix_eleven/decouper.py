"""Découpe une prise continue ElevenLabs en phrases (un .wav par phrase) + écrit le voix.json de la vidéo.

Outil RÉUTILISABLE : à lancer pour chaque nouvelle vidéo, après `eleven.py dire` (qui produit la prise .mp3 et son
.json contenant le texte dirigé et le minutage de CHAQUE caractère fourni par ElevenLabs). Rien à installer :
numpy + ffmpeg. Aucun service en ligne, aucune reconnaissance vocale.

Usage :
  python tools/voix_eleven/decouper.py --prise public/blocs/barrage/voix_eleven/narration.json \
      --phrases src/blocs/barrage/voix_kyutai.json \
      --sortie public/blocs/barrage/voix --json src/blocs/barrage/voix.json \
      --voix "ElevenLabs eleven_v4 — Corentin (API)" \
      --credit "Voix off : ElevenLabs (eleven_v4), voix « Corentin »."

Entrées
  --prise     le .json de la prise (champs « texte » = texte dirigé avec balises [entre crochets] et « alignement » =
              caractères + débuts + fins). Le .mp3 est celui de même nom (ou donné par --audio).
  --phrases   la liste des phrases : un .json (liste, ou {"lignes": [...]}) dont chaque élément a « id » et « affiche »
              (texte des sous-titres ; « texte » à défaut), ou un .txt avec une phrase par ligne « ID : texte affiché ».
              On peut donc repasser un voix.json existant pour recouper une prise.
Sorties
  --sortie    dossier des <id>.wav (48 kHz, mono, 16 bits) ; --json le voix.json (structure lue par timing.ts).
Options utiles
  --a-blanc   calcule et affiche les tableaux sans rien écrire ;  --detail   mot à mot : appariement + minutage brut -> final
  --avant-ms 30 --apres-ms 80 --fondu-ms 5 (marges et fondus), --seuil-db -45 (silence), --sans-recalage (minutage brut ElevenLabs)
  --verifier-seulement   relit les .wav déjà écrits et contrôle que chaque bord est dans le silence
Recoupe : repasser le voix.json produit comme --phrases redonne exactement les mêmes fichiers (outil déterministe).
Limite connue : le début de la toute première phrase inclut le souffle qui précède parfois la voix (ElevenLabs ajoute un
souffle de ~0,1 s à bas niveau avant le premier mot) : le fichier commence dans le silence, puis le souffle, puis la voix.

Méthode
 1. Les balises [entre crochets] (et <...>) et les lignes vides ne sont pas prononcées : l'alignement les représente par
    des caractères de durée quasi nulle ; on les ignore (masque), seuls les caractères prononcés comptent.
 2. Mots de la prise (jetons séparés par les espaces ; une ponctuation seule est collée au mot précédent) et mots affichés
    sont alignés par programmation dynamique, en ignorant casse, accents et ponctuation (« L'ESPACE » = « l'espace »).
    Un nombre en chiffres couvre tous ses mots prononcés (« 10 » = « Dix », « 800 » = « huit cents »), dans les deux sens.
    Un mot qui diffère encore (autre graphie) est apparié par similarité et signalé en anomalie.
 3. Temps d'un mot = début de son premier caractère, fin de son dernier caractère (pas de reconnaissance vocale).
 4. Coupes : le minutage des caractères est approximatif (±0,1 s, retard moyen ~0,06 s, la fin d'une phrase peut être
    donnée jusqu'à 0,3 s trop tard). On mesure donc l'énergie RMS (fenêtres de 5 ms) : la frontière entre deux phrases est
    la plage de silence (< seuil, -45 dB) la plus proche de l'écart annoncé par l'alignement. Fichier = de ~30 ms avant
    l'attaque à ~80 ms après la fin de la voix, coupé DANS le silence (jamais sur la phrase voisine), fondus de 5 ms,
    aucun autre traitement (ni normalisation ni égalisation ; seul rééchantillonnage 44,1 -> 48 kHz par ffmpeg).
 5. Recalage léger des mots sur le signal (désactivable : --sans-recalage) : un mot précédé d'une pause attendue
    (ponctuation ou écart de l'alignement) prend l'instant où le silence se termine s'il est proche de l'alignement ;
    le dernier mot finit à la fin mesurée de la voix. Tout le reste reste le minutage brut d'ElevenLabs.
 6. voix.json : par phrase « debut_s » (début du fichier dans la prise), « duree_s », « mots », « texte » (réellement
    prononcé, sans balises), « affiche ». Vérification finale : énergie des bords de chaque fichier (--verifier-seulement
    pour ne faire que ça).
"""
from __future__ import annotations

import argparse
import json
import math
import re
import shutil
import subprocess
import sys
import unicodedata
import wave
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np

RACINE = Path(__file__).resolve().parents[2]
SR = 48000
PAS_MS = 5  # fenêtre et pas de l'enveloppe d'énergie
PONCTUATION_PAUSE = ",;:.!?…—–"


# ----------------------------------------------------------------------------------------------------------------------
# Texte : normalisation, nombres en toutes lettres
# ----------------------------------------------------------------------------------------------------------------------
def norm(s: str) -> str:
    """Minuscules, sans accents ni ponctuation : ne reste que lettres et chiffres."""
    s = unicodedata.normalize("NFKD", s.lower()).replace("œ", "oe").replace("æ", "ae")
    return "".join(ch for ch in s if not unicodedata.combining(ch) and ch.isalnum())


_UNITES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize",
           "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"]
_DIZAINES = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"]


def _moins_de_cent(n: int, final: bool) -> str:
    if n < 20:
        return _UNITES[n]
    d, u = divmod(n, 10)
    if d <= 6:
        if u == 0:
            return _DIZAINES[d]
        return f"{_DIZAINES[d]} et un" if u == 1 else f"{_DIZAINES[d]}-{_UNITES[u]}"
    if d == 7:
        return "soixante et onze" if u == 1 else f"soixante-{_UNITES[10 + u]}"
    if d == 8:
        return ("quatre-vingts" if final else "quatre-vingt") if u == 0 else f"quatre-vingt-{_UNITES[u]}"
    return f"quatre-vingt-{_UNITES[10 + u]}"


def _moins_de_mille(n: int, final: bool) -> str:
    c, r = divmod(n, 100)
    if c == 0:
        return _moins_de_cent(r, final)
    tete = "cent" if c == 1 else _UNITES[c] + " cent" + ("s" if r == 0 and final else "")
    return tete if r == 0 else f"{tete} {_moins_de_cent(r, final)}"


def nombre_fr(n: int) -> str:
    """Nombre entier (0 <= n < 10^9) en toutes lettres."""
    if n == 0:
        return "zéro"
    m, k, r = n // 1_000_000, (n // 1000) % 1000, n % 1000
    parts = []
    if m:
        parts.append("un million" if m == 1 else _moins_de_mille(m, False) + " millions")
    if k:
        parts.append("mille" if k == 1 else _moins_de_mille(k, False) + " mille")
    if r:
        parts.append(_moins_de_mille(r, True))
    return " ".join(parts)


def variantes_nombre(n: int) -> set[str]:
    """Façons de dire n (formes normalisées) : « mille neuf cent quatre-vingts », « dix-neuf cent quatre-vingts », pluriels."""
    if n >= 10**9:
        return set()
    formes = {nombre_fr(n)}
    if 1100 <= n <= 1999 and n % 100:
        formes.add(f"{_moins_de_cent(n // 100, False)} cent {_moins_de_cent(n % 100, True)}")
    if 1100 <= n <= 1999 and n % 100 == 0:
        formes.add(f"{_moins_de_cent(n // 100, False)} cents")
    res = set()
    for f in formes:
        v = norm(f)
        res.add(v)
        res.add(v.replace("vingts", "vingt").replace("cents", "cent"))
    return res


# ----------------------------------------------------------------------------------------------------------------------
# La prise : texte dirigé + alignement des caractères
# ----------------------------------------------------------------------------------------------------------------------
def masque_balises(texte: str) -> list[bool]:
    """True pour chaque caractère d'une balise [ ... ] ou < ... > (crochets compris) : non prononcé."""
    m = [False] * len(texte)
    fermeture = None
    for i, ch in enumerate(texte):
        if fermeture is None and ch in "[<":
            fermeture = "]" if ch == "[" else ">"
            m[i] = True
        elif fermeture is not None:
            m[i] = True
            if ch == fermeture:
                fermeture = None
    return m


def charger_prise(chemin: Path) -> dict:
    d = json.loads(chemin.read_text(encoding="utf-8"))
    al = d.get("alignement") or d.get("alignment")
    if not al or not al.get("characters"):
        sys.exit(f"{chemin} : pas de minutage des caractères (champ « alignement »).")
    chars = al["characters"]
    debuts = al["character_start_times_seconds"]
    fins = al["character_end_times_seconds"]
    if not (len(chars) == len(debuts) == len(fins)):
        sys.exit("Alignement incohérent : caractères, débuts et fins n'ont pas la même longueur.")
    texte = "".join(chars)
    anomalies = []
    if d.get("texte") and d["texte"] != texte:
        anomalies.append("le texte envoyé diffère des caractères de l'alignement : on utilise les caractères de l'alignement")
    return {"meta": d, "texte": texte, "debuts": debuts, "fins": fins, "anomalies": anomalies}


def jetons_prise(prise: dict) -> tuple[list[dict], list[bool]]:
    """Mots prononcés de la prise : {raw, norm, i0, i1, debut, fin} ; une ponctuation seule est collée au mot précédent."""
    texte, debuts, fins = prise["texte"], prise["debuts"], prise["fins"]
    masque = masque_balises(texte)
    bruts: list[list[int]] = []
    cur = None
    for i, ch in enumerate(texte):
        if masque[i] or ch.isspace():
            if cur:
                bruts.append(cur)
                cur = None
            continue
        if cur is None:
            cur = [i, i]
        else:
            cur[1] = i
    if cur:
        bruts.append(cur)
    mots: list[dict] = []
    for i0, i1 in bruts:
        al = [k for k in range(i0, i1 + 1) if texte[k].isalnum()]
        if not al:  # ponctuation seule (« — », « ? », « ! ») : rattachée au mot précédent
            if mots:
                mots[-1]["i1"] = i1
            continue
        mots.append({"i0": i0, "i1": i1, "norm": norm(texte[i0:i1 + 1]), "debut": debuts[al[0]], "fin": fins[al[-1]],
                     "nombre": texte[i0:i1 + 1].strip(PONCTUATION_PAUSE + "«»\"' ").isdigit()})
    for m in mots:
        m["raw"] = texte[m["i0"]:m["i1"] + 1]
    return mots, masque


def texte_prononce(prise: dict, masque: list[bool], i0: int, i1: int) -> str:
    """Texte entre deux positions, balises retirées, espaces et lignes vides réduits à une espace."""
    brut = "".join(prise["texte"][k] if not masque[k] else " " for k in range(i0, i1 + 1))
    return re.sub(r"\s+", " ", brut).strip()


# ----------------------------------------------------------------------------------------------------------------------
# Les phrases (texte affiché) et leur appariement mot à mot avec la prise
# ----------------------------------------------------------------------------------------------------------------------
def charger_phrases(chemin: Path) -> list[tuple[str, str]]:
    if chemin.suffix.lower() == ".json":
        d = json.loads(chemin.read_text(encoding="utf-8"))
        lignes = d["lignes"] if isinstance(d, dict) else d
        return [(str(x["id"]), x.get("affiche") or x["texte"]) for x in lignes]
    res = []
    for ligne in chemin.read_text(encoding="utf-8").splitlines():
        if not ligne.strip() or ligne.lstrip().startswith("#"):
            continue
        m = re.match(r"^\s*([A-Za-z0-9_\-]+)\s*(?:\t|\||:)\s*(.+?)\s*$", ligne)
        if not m:
            sys.exit(f"{chemin} : ligne illisible « {ligne} » (attendu : ID : texte affiché).")
        res.append((m.group(1), m.group(2)))
    return res


def jetons_affiches(affiche: str) -> list[dict]:
    """Un élément par mot affiché ; une ponctuation seule est collée au mot précédent (avec une espace)."""
    res: list[dict] = []
    for tok in affiche.split():
        if not any(ch.isalnum() for ch in tok) and res:
            res[-1]["mot"] += " " + tok
        else:
            res.append({"mot": tok, "norm": norm(tok), "nombre": tok.strip(PONCTUATION_PAUSE + "«»\"' ").isdigit()})
    return res


def _egaux(d: list[dict], p: list[dict]) -> bool:
    jd, jp = "".join(x["norm"] for x in d), "".join(x["norm"] for x in p)
    if jd == jp:
        return True
    if len(d) == 1 and d[0]["nombre"] and d[0]["norm"].isdigit():
        return jp in variantes_nombre(int(d[0]["norm"]))
    if len(p) == 1 and p[0]["nombre"] and p[0]["norm"].isdigit():
        return jd in variantes_nombre(int(p[0]["norm"]))
    return False


def aligner(D: list[dict], P: list[dict], phrase_de: list[int]) -> list[tuple[int, int, int, int, str]]:
    """Alignement global (programmation dynamique) des mots affichés D sur les mots de la prise P.

    Retourne des appariements (d0, d1, p0, p1, genre) : D[d0:d1] <-> P[p0:p1]. genre : « = » égaux, « ~ » proches
    (graphie différente). Les mots sans vis-à-vis sont simplement sautés (coût 1)."""
    m, n = len(D), len(P)
    MAX = 6
    INF = 1e18
    cout = [[INF] * (n + 1) for _ in range(m + 1)]
    retour: list[list[tuple | None]] = [[None] * (n + 1) for _ in range(m + 1)]
    cout[0][0] = 0.0
    for i in range(m + 1):
        for j in range(n + 1):
            c = cout[i][j]
            if c >= INF:
                continue
            if i < m and c + 1.0 < cout[i + 1][j]:
                cout[i + 1][j] = c + 1.0
                retour[i + 1][j] = ("sd", i, j)
            if j < n and c + 1.0 < cout[i][j + 1]:
                cout[i][j + 1] = c + 1.0
                retour[i][j + 1] = ("sp", i, j)
            if i < m and j < n:
                for a in range(1, MAX + 1):
                    if i + a > m or phrase_de[i + a - 1] != phrase_de[i]:
                        break
                    for b in range(1, MAX + 1):
                        if j + b > n:
                            break
                        if _egaux(D[i:i + a], P[j:j + b]):
                            cc = c + 0.001 * (a + b - 2)
                            if cc < cout[i + a][j + b]:
                                cout[i + a][j + b] = cc
                                retour[i + a][j + b] = ("eq", i, j)
                # mot proche (autre graphie) : 1 pour 1, par similarité
                r = SequenceMatcher(None, D[i]["norm"], P[j]["norm"]).ratio()
                if r >= 0.6 and not _egaux(D[i:i + 1], P[j:j + 1]):
                    cc = c + 1.4 + (1.0 - r)
                    if cc < cout[i + 1][j + 1]:
                        cout[i + 1][j + 1] = cc
                        retour[i + 1][j + 1] = ("pr", i, j)
    # remontée
    res: list[tuple[int, int, int, int, str]] = []
    i, j = m, n
    while (i, j) != (0, 0):
        genre, pi, pj = retour[i][j]
        if genre == "eq":
            res.append((pi, i, pj, j, "="))
        elif genre == "pr":
            res.append((pi, i, pj, j, "~"))
        i, j = pi, pj
    res.reverse()
    return res


# ----------------------------------------------------------------------------------------------------------------------
# Signal : décodage, enveloppe, plages de silence
# ----------------------------------------------------------------------------------------------------------------------
def decoder(audio: Path) -> np.ndarray:
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg introuvable dans le PATH.")
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(audio), "-f", "s16le", "-acodec", "pcm_s16le", "-ar", str(SR), "-ac", "1", "-"],
                       capture_output=True)
    if r.returncode != 0:
        sys.exit("ffmpeg : " + r.stderr.decode("utf-8", "replace")[:400])
    return np.frombuffer(r.stdout, dtype=np.int16)


def enveloppe_db(x: np.ndarray) -> np.ndarray:
    """RMS en dBFS par fenêtre de PAS_MS ms (sans recouvrement) : db[k] couvre [k*PAS, (k+1)*PAS)."""
    w = SR * PAS_MS // 1000
    n = len(x) // w
    f = x[: n * w].astype(np.float64) / 32768.0
    rms = np.sqrt((f.reshape(n, w) ** 2).mean(axis=1))
    return 20.0 * np.log10(rms + 1e-9)


def plages_silence(db: np.ndarray, seuil: float, min_images: int = 2) -> list[tuple[float, float]]:
    """Plages (début_s, fin_s) où l'énergie reste sous le seuil, d'au moins min_images fenêtres."""
    res, a = [], None
    for k, v in enumerate(db):
        if v < seuil:
            if a is None:
                a = k
        elif a is not None:
            if k - a >= min_images:
                res.append((a * PAS_MS / 1000, k * PAS_MS / 1000))
            a = None
    if a is not None and len(db) - a >= min_images:
        res.append((a * PAS_MS / 1000, len(db) * PAS_MS / 1000))
    return res


def rms_db(x: np.ndarray) -> float:
    if len(x) == 0:
        return -120.0
    return float(20 * math.log10(math.sqrt(float(np.mean((x.astype(np.float64) / 32768.0) ** 2))) + 1e-9))


# ----------------------------------------------------------------------------------------------------------------------
# Programme principal
# ----------------------------------------------------------------------------------------------------------------------
def ms(t: float) -> float:
    return round(t * 1000) / 1000


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--prise", required=True, help=".json de la prise (texte dirigé + alignement des caractères)")
    p.add_argument("--audio", help=".mp3 de la prise (défaut : même nom que --prise, extension .mp3)")
    p.add_argument("--phrases", required=True, help="liste des phrases (.json avec id + affiche, ou .txt « ID : texte »)")
    p.add_argument("--sortie", required=True, help="dossier des <id>.wav")
    p.add_argument("--json", dest="sortie_json", required=True, help="voix.json à écrire")
    p.add_argument("--fichier-prefixe", help="préfixe du champ « fichier » (défaut : chemin de --sortie relatif à public/)")
    p.add_argument("--voix", help="champ « voix » du voix.json")
    p.add_argument("--credit", help="champ « credit » du voix.json")
    p.add_argument("--note", help="champ « note » du voix.json (défaut : texte généré)")
    p.add_argument("--prise-chemin", help="champ « prise » du voix.json (défaut : chemin du .mp3 relatif à la racine)")
    p.add_argument("--avant-ms", type=float, default=30.0, help="marge avant l'attaque (défaut 30)")
    p.add_argument("--apres-ms", type=float, default=80.0, help="marge après la fin de la voix (défaut 80)")
    p.add_argument("--fondu-ms", type=float, default=5.0, help="fondu aux bords (défaut 5)")
    p.add_argument("--seuil-db", type=float, default=-45.0, help="seuil de silence en dBFS (défaut -45)")
    p.add_argument("--pause-min-ms", type=float, default=100.0, help="pause minimale pour recaler un mot après une pause (défaut 100)")
    p.add_argument("--sans-recalage", action="store_true", help="mots = minutage brut d'ElevenLabs, sans recalage sur l'énergie")
    p.add_argument("--a-blanc", action="store_true", help="calcule et affiche, n'écrit rien")
    p.add_argument("--detail", action="store_true", help="affiche, pour chaque mot, l'appariement avec la prise et son minutage (brut -> final)")
    p.add_argument("--verifier-seulement", action="store_true", help="ne fait que vérifier les .wav existants (bords dans le silence)")
    a = p.parse_args()

    chemin_prise = Path(a.prise).resolve()
    audio = Path(a.audio).resolve() if a.audio else chemin_prise.with_suffix(".mp3")
    if not audio.exists():
        sys.exit(f"Audio introuvable : {audio}")
    dossier = Path(a.sortie).resolve()
    sortie_json = Path(a.sortie_json).resolve()
    avant, apres, fondu = a.avant_ms / 1000, a.apres_ms / 1000, a.fondu_ms / 1000
    anomalies: list[str] = []

    prise = charger_prise(chemin_prise)
    anomalies += prise["anomalies"]
    P, masque = jetons_prise(prise)
    phrases = charger_phrases(Path(a.phrases).resolve())
    ids = [i for i, _ in phrases]
    if len(set(ids)) != len(ids):
        sys.exit("Identifiants de phrases en double.")

    # --- mots affichés
    D: list[dict] = []
    phrase_de: list[int] = []
    for k, (pid, aff) in enumerate(phrases):
        mots = jetons_affiches(aff)
        if " ".join(m["mot"] for m in mots) != " ".join(aff.split()):
            anomalies.append(f"{pid} : les mots ne reconstituent pas le texte affiché")
        for m in mots:
            D.append({**m, "phrase": k})
            phrase_de.append(k)

    # --- appariement
    paires = aligner(D, P, phrase_de)
    apparie = {}  # indice de mot affiché -> (p0, p1, genre)
    for d0, d1, p0, p1, genre in paires:
        for dd in range(d0, d1):
            apparie[dd] = (p0, p1, genre, d0, d1)
    p_utilises = set()
    for _, _, p0, p1, _ in paires:
        p_utilises.update(range(p0, p1))

    # --- signal
    x = decoder(audio)
    total = len(x) / SR
    db = enveloppe_db(x)
    silences = plages_silence(db, a.seuil_db)

    if a.verifier_seulement:
        verifier(dossier, [i for i, _ in phrases], sortie_json, None, x, a.seuil_db)
        return

    # --- bornes alignées de chaque phrase
    infos: list[dict] = []
    for k, (pid, aff) in enumerate(phrases):
        idx = [i for i in range(len(D)) if D[i]["phrase"] == k]
        appar = [i for i in idx if i in apparie]
        if not appar:
            sys.exit(f"{pid} : aucun mot de la phrase retrouvé dans la prise.")
        p_deb = min(apparie[i][0] for i in appar)
        p_fin = max(apparie[i][1] for i in appar) - 1
        infos.append({"id": pid, "affiche": aff, "idx": idx, "p0": p_deb, "p1": p_fin,
                      "a0": P[p_deb]["debut"], "a1": P[p_fin]["fin"]})
        non = [D[i]["mot"] for i in idx if i not in apparie]
        if non:
            anomalies.append(f"{pid} : mots affichés sans équivalent dans la prise : {', '.join(non)}")
        for i in idx:
            if i in apparie and apparie[i][2] == "~":
                p0, p1 = apparie[i][0], apparie[i][1]
                anomalies.append(f"{pid} : « {D[i]['mot']} » apparié à « {P[p0]['raw']} » (graphie différente, minutage de ce mot à vérifier)")
        sautes = [P[j]["raw"] for j in range(p_deb, p_fin + 1) if j not in p_utilises]
        if sautes:
            anomalies.append(f"{pid} : mots de la prise sans équivalent affiché : {', '.join(sautes)}")
    for j in range(len(P)):
        if j not in p_utilises and not any(inf["p0"] <= j <= inf["p1"] for inf in infos):
            anomalies.append(f"mot de la prise hors de toute phrase : « {P[j]['raw']} »")
    for k in range(1, len(infos)):
        if infos[k]["p0"] <= infos[k - 1]["p1"]:
            anomalies.append(f"{infos[k]['id']} : chevauche {infos[k - 1]['id']} dans la prise")

    # --- frontières dans le signal (plage de silence la plus proche de l'écart annoncé par l'alignement)
    def plage_frontiere(t_fin: float, t_debut: float, tol: float = 0.45):
        centre = (t_fin + t_debut) / 2
        cand = [r for r in silences if r[1] > t_fin - tol and r[0] < t_debut + tol and r[1] - r[0] >= 0.02]
        if not cand:
            return None
        return max(cand, key=lambda r: (r[1] - r[0]) - 0.4 * abs((r[0] + r[1]) / 2 - centre))

    n = len(infos)
    for k in range(n):
        infos[k]["voix_fin"] = None
        infos[k]["voix_debut"] = None
    # première phrase : le silence du tout début de la prise
    prem = silences[0] if silences and silences[0][0] == 0 else None
    if prem is None:
        anomalies.append(f"{infos[0]['id']} : la prise ne commence pas dans le silence, fichier coupé au tout début")
        infos[0]["voix_debut"] = 0.0
    else:
        infos[0]["voix_debut"] = prem[1]
    dern = silences[-1] if silences and silences[-1][1] >= total - 0.011 else None
    if dern is None:
        anomalies.append(f"{infos[-1]['id']} : la prise ne finit pas dans le silence, fichier coupé à la fin de la prise")
        infos[-1]["voix_fin"] = total
    else:
        infos[-1]["voix_fin"] = dern[0]
    frontieres = []
    for k in range(n - 1):
        r = plage_frontiere(infos[k]["a1"], infos[k + 1]["a0"])
        if r is None:
            # pas de silence net : on prend le minimum d'énergie autour de l'écart annoncé
            t0, t1 = infos[k]["a1"] - 0.2, infos[k + 1]["a0"] + 0.1
            f0, f1 = max(0, int(t0 * 1000 / PAS_MS)), min(len(db), int(t1 * 1000 / PAS_MS) + 1)
            kmin = f0 + int(np.argmin(db[f0:f1]))
            tm = kmin * PAS_MS / 1000
            r = (tm, tm + PAS_MS / 1000)
            anomalies.append(f"{infos[k]['id']}|{infos[k + 1]['id']} : pas de silence net sous {a.seuil_db:g} dB, coupe au minimum d'énergie ({tm:.3f} s, {db[kmin]:.0f} dB)")
        frontieres.append(r)
        infos[k]["voix_fin"] = r[0]
        infos[k + 1]["voix_debut"] = r[1]

    # --- coupes (grille de 1 ms, jamais en dehors de la plage de silence, jamais sur la phrase voisine)
    for k in range(n):
        inf = infos[k]
        if k == 0:
            deb = max(0.0, inf["voix_debut"] - avant) if prem else 0.0
        else:
            r0, r1 = frontieres[k - 1]
            gap = r1 - r0
            deb = r1 - avant if gap >= avant + apres else r0 + gap * apres / (avant + apres)
        if k == n - 1:
            fin = min(total, inf["voix_fin"] + apres) if dern else total
        else:
            r0, r1 = frontieres[k]
            gap = r1 - r0
            fin = r0 + apres if gap >= avant + apres else r0 + gap * apres / (avant + apres)
        inf["coupe0"], inf["coupe1"] = ms(deb), ms(fin)
        # écart avec la coupe « théorique » donnée par l'alignement seul
        inf["nominal0"], inf["nominal1"] = inf["a0"] - avant, inf["a1"] + apres
    for k in range(1, n):
        if infos[k]["coupe0"] < infos[k - 1]["coupe1"] - 1e-9:
            anomalies.append(f"{infos[k]['id']} : coupe de début avant la fin de {infos[k - 1]['id']}")

    # --- mots : minutage ElevenLabs, recalé légèrement sur l'énergie
    pause_min = a.pause_min_ms / 1000
    for k, inf in enumerate(infos):
        T0 = inf["coupe0"]
        duree = inf["coupe1"] - T0
        # temps bruts de chaque mot affiché (début du 1er caractère du 1er mot prononcé, fin du dernier)
        debut, fin_al, precede = [], [], []
        dernier_p = None
        for i in inf["idx"]:
            if i in apparie:
                p0, p1 = apparie[i][0], apparie[i][1]
                debut.append(P[p0]["debut"])
                fin_al.append(P[p1 - 1]["fin"])
                precede.append(P[p0 - 1] if p0 > 0 else None)
                dernier_p = p1 - 1
            else:  # mot sans équivalent : interpolé plus bas
                debut.append(None)
                fin_al.append(None)
                precede.append(None)
        # interpolation des mots non appariés
        for j in range(len(debut)):
            if debut[j] is None:
                g = next((debut[q] for q in range(j - 1, -1, -1) if debut[q] is not None), inf["a0"])
                dr = next((debut[q] for q in range(j + 1, len(debut)) if debut[q] is not None), inf["a1"])
                debut[j] = (g + dr) / 2
                fin_al[j] = debut[j]
        brut = list(debut)
        decale = 0
        if not a.sans_recalage:
            runs = [r for r in silences if r[1] - r[0] >= pause_min and r[0] > inf["voix_debut"] and r[1] < inf["voix_fin"]]
            utilisees: set[int] = set()
            for j in range(1, len(debut)):
                pre = precede[j]
                if pre is None:
                    continue
                fin_pre_txt = pre["raw"].rstrip()
                attendue = (fin_pre_txt and fin_pre_txt[-1] in PONCTUATION_PAUSE) or (debut[j] - fin_al[j - 1] >= 0.15)
                if not attendue:
                    continue
                # la pause doit se trouver ENTRE le mot précédent et celui-ci, et ne servir qu'à un seul mot
                cand = [q for q, r in enumerate(runs)
                        if q not in utilisees and r[0] >= debut[j - 1] + 0.04 and debut[j] - 0.30 <= r[1] <= debut[j] + 0.12]
                if cand:
                    q = min(cand, key=lambda q: abs(runs[q][1] - debut[j]))
                    utilisees.add(q)
                    if abs(runs[q][1] - debut[j]) > 0.005:
                        decale += 1
                    debut[j] = runs[q][1]
        # relatif au fichier, jamais avant l'attaque mesurée ni après la fin
        rel = [max(d - T0, inf["voix_debut"] - T0) for d in debut]
        fin_voix = inf["voix_fin"] - T0
        if a.sans_recalage:
            fin_voix = min(fin_al[-1] - T0, duree)
        for j in range(1, len(rel)):
            rel[j] = max(rel[j], rel[j - 1] + 0.03)
        derniere = min(rel[-1], fin_voix - 0.10)
        rel[-1] = derniere
        for j in range(len(rel) - 2, -1, -1):
            rel[j] = min(rel[j], rel[j + 1] - 0.03)
        rel = [max(0.0, v) for v in rel]
        mots_json = []
        for j, i in enumerate(inf["idx"]):
            fin_j = rel[j + 1] if j + 1 < len(rel) else max(fin_voix, rel[j] + 0.05)
            mots_json.append({"mot": D[i]["mot"], "debut_s": round(rel[j], 3), "fin_s": round(min(fin_j, duree), 3)})
        inf["mots"] = mots_json
        inf["detail"] = [(D[i]["mot"], (P[apparie[i][0]]["raw"] if i in apparie else None), (apparie[i][2] if i in apparie else None),
                          brut[j] - T0, rel[j]) for j, i in enumerate(inf["idx"])]
        inf["recales"] = decale
        inf["ecart_fin"] = fin_al[-1] - inf["voix_fin"]
        inf["ecart_debut"] = (brut[0] - inf["voix_debut"])
        inf["max_dec"] = max((abs((rel[j] + T0) - brut[j]) for j in range(len(rel))), default=0.0)
        inf["texte"] = texte_prononce(prise, masque, P[inf["p0"]]["i0"], P[inf["p1"]]["i1"])
        inf["duree"] = duree

    # --- sorties
    prefixe = a.fichier_prefixe
    if prefixe is None:
        pub = RACINE / "public"
        try:
            prefixe = dossier.relative_to(pub).as_posix()
        except ValueError:
            prefixe = dossier.as_posix()
    meta = prise["meta"]
    modele = meta.get("modele", "eleven_v4")
    chemin_prise_json = a.prise_chemin
    if chemin_prise_json is None:
        try:
            chemin_prise_json = audio.relative_to(RACINE).as_posix()
        except ValueError:
            chemin_prise_json = audio.as_posix()
    note = a.note or note_par_defaut(avant, apres, fondu, a.seuil_db, not a.sans_recalage)
    lignes = []
    segments = []
    for inf in infos:
        s0, s1 = round(inf["coupe0"] * SR), round(inf["coupe1"] * SR)
        seg = x[s0:s1].astype(np.float64)
        nf = max(1, int(round(fondu * SR)))
        if len(seg) > 2 * nf:
            rampe = np.linspace(0.0, 1.0, nf)
            seg[:nf] *= rampe
            seg[-nf:] *= rampe[::-1]
        segments.append(np.round(seg).astype(np.int16))
        duree_s = math.ceil(len(seg) / SR * 1000 - 1e-6) / 1000
        lignes.append({
            "id": inf["id"], "texte": inf["texte"], "affiche": inf["affiche"],
            "fichier": f"{prefixe}/{inf['id']}.wav", "debut_s": inf["coupe0"], "duree_s": duree_s, "mots": inf["mots"],
        })
    voix_json = {
        "voix": a.voix or f"ElevenLabs {modele}",
        "credit": a.credit or f"Voix off : ElevenLabs ({modele}).",
        "provisoire": False,
        "prise": chemin_prise_json,
        "note": note,
        "lignes": lignes,
    }
    rapport(infos, D, anomalies, total, a.seuil_db, db)
    if a.detail:
        detail(infos)
    if a.a_blanc:
        print("\n(à blanc : rien n'a été écrit)")
        return
    dossier.mkdir(parents=True, exist_ok=True)
    for inf, seg in zip(infos, segments):
        with wave.open(str(dossier / f"{inf['id']}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(seg.tobytes())
    sortie_json.parent.mkdir(parents=True, exist_ok=True)
    sortie_json.write_text(json.dumps(voix_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nÉcrit : {n} fichiers dans {dossier} et {sortie_json}")
    verifier(dossier, ids, sortie_json, infos, x, a.seuil_db)


def note_par_defaut(avant: float, apres: float, fondu: float, seuil: float, recalage: bool) -> str:
    txt = (
        "Voix ElevenLabs : UNE prise continue (champ `prise`) découpée en un .wav par phrase par tools/voix_eleven/decouper.py. "
        "`texte` = ce qui est réellement prononcé (balises de direction retirées), `affiche` = sous-titres. "
        "`debut_s` (par ligne) = début du fichier dans la prise continue : timing.ts pose la phrase à VOIX_DEBUT + round(debut_s × 30), "
        "on garde donc le rythme naturel de la voix. "
        "`mots` = un élément par mot AFFICHÉ (découpe de `affiche` sur les espaces ; une ponctuation seule comme « : » ou « ? » est collée "
        "au mot précédent, donc mots.map(m => m.mot).join(' ') === affiche). Un nombre écrit en chiffres couvre tous ses mots prononcés "
        "(« 10 » = « dix », « 800 » = « huit cents »). "
        "debut_s / fin_s des mots en secondes depuis le début du .wav de la phrase : fin_s d'un mot = debut_s du suivant (la pause qui suit "
        "un mot lui est comptée), le dernier finit à la fin mesurée de la voix. "
        "Minutage des mots = minutage de chaque caractère fourni par ElevenLabs (aucune reconnaissance vocale ; précision d'environ 0,1 s, "
        "l'alignement retarde en moyenne de 0,06 s)"
    )
    if recalage:
        txt += (", recalé sur l'énergie du signal pour un mot qui reprend après une pause (instant où le silence se termine) et pour la fin de chaque phrase"
                " (l'alignement peut la donner jusqu'à 0,3 s trop tard)")
    txt += (
        f". Chaque fichier (48 kHz, mono, 16 bits) va de {avant * 1000:.0f} ms avant l'attaque à {apres * 1000:.0f} ms après la fin de la voix, "
        f"coupé dans le silence (énergie sous {seuil:g} dB), fondus de {fondu * 1000:.0f} ms aux bords, aucun autre traitement (ni normalisation ni égalisation). "
        "Reproduire : python tools/voix_eleven/decouper.py --help."
    )
    return txt


def rapport(infos: list[dict], D: list[dict], anomalies: list[str], total: float, seuil: float, db: np.ndarray) -> None:
    print(f"Prise : {total:.3f} s, {len(infos)} phrases, {len(D)} mots affichés\n")
    print("id   debut_s  duree_s  fin_s   pause avant   coupe vs alignement (début / fin)   écart aligné-mesuré (début / fin)   mots recalés (max)")
    prec_fin = None
    for k, inf in enumerate(infos):
        pause = "" if k == 0 else f"{inf['voix_debut'] - infos[k - 1]['voix_fin']:.3f} s"
        print(f"{inf['id']}  {inf['coupe0']:7.3f}  {inf['duree']:7.3f}  {inf['coupe1']:6.3f}  {pause:>11}   "
              f"{inf['coupe0'] - inf['nominal0']:+7.3f} / {inf['coupe1'] - inf['nominal1']:+7.3f}          "
              f"{inf['ecart_debut']:+7.3f} / {inf['ecart_fin']:+7.3f}            {inf['recales']} ({inf['max_dec']:.3f} s)")
        if inf["ecart_fin"] > 0.15 or inf["ecart_fin"] < -0.15:
            anomalies.append(f"{inf['id']} : la fin annoncée par l'alignement diffère de {inf['ecart_fin']:+.2f} s de la fin mesurée de la voix (fin recalée sur le signal)")
        if abs(inf["ecart_debut"]) > 0.15:
            anomalies.append(f"{inf['id']} : le début annoncé par l'alignement diffère de {inf['ecart_debut']:+.2f} s de l'attaque mesurée de la voix")
    print()
    if anomalies:
        print("Anomalies / remarques :")
        for t in anomalies:
            print("  - " + t)
    else:
        print("Aucune anomalie.")


def detail(infos: list[dict]) -> None:
    print("\nDétail des mots (affiché <- mot de la prise ; temps relatifs au fichier : brut ElevenLabs -> final) :")
    for inf in infos:
        print(f"{inf['id']}  (début du fichier dans la prise : {inf['coupe0']:.3f} s)")
        for (mot, raw, genre, brut, fin) in inf["detail"]:
            marque = " " if abs(fin - brut) < 0.0005 else "*"
            print(f"   {marque} {mot:<14} <- {str(raw):<14} {genre or '?'}  {brut:6.3f} -> {fin:6.3f}")


def verifier(dossier: Path, ids: list[str], sortie_json: Path, infos: list[dict] | None, take: np.ndarray, seuil: float) -> None:
    """Relit les .wav écrits : format, durée, énergie des 10 premières et dernières millisecondes."""
    print("\nVérification des fichiers (énergie RMS des 10 ms de chaque bord) :")
    data = json.loads(sortie_json.read_text(encoding="utf-8")) if sortie_json.exists() else None
    ok = True
    for k, pid in enumerate(ids):
        f = dossier / f"{pid}.wav"
        if not f.exists():
            print(f"  {pid} : fichier absent")
            ok = False
            continue
        with wave.open(str(f), "rb") as w:
            fmt = (w.getframerate(), w.getnchannels(), w.getsampwidth() * 8)
            y = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        n10 = SR // 100
        d0, d1 = rms_db(y[:n10]), rms_db(y[-n10:])
        # énergie de la source juste à l'intérieur de la coupe (avant fondu) : c'est elle qui dit si on coupe dans le silence
        src = ""
        if infos is not None:
            s0, s1 = round(infos[k]["coupe0"] * SR), round(infos[k]["coupe1"] * SR)
            e0, e1 = rms_db(take[s0:s0 + n10]), rms_db(take[s1 - n10:s1])
            src = f"   source sans fondu : {e0:6.1f} / {e1:6.1f} dB"
            bon = e0 < seuil and e1 < seuil
        else:
            bon = d0 < seuil and d1 < seuil
        flag = "" if bon and fmt == (SR, 1, 16) else "   <-- A VERIFIER"
        if flag:
            ok = False
        dj = ""
        if data:
            lj = next((l for l in data["lignes"] if l["id"] == pid), None)
            if lj and abs(lj["duree_s"] - len(y) / SR) > 0.0011:
                dj = "   <-- durée du json différente"
                ok = False
        print(f"  {pid} : {fmt[0]} Hz, {fmt[1]} voie, {fmt[2]} bits, {len(y) / SR:6.3f} s | début {d0:6.1f} dB, fin {d1:6.1f} dB{src}{flag}{dj}")
    print("  -> tous les bords sont dans le silence" if ok else "  -> ATTENTION : voir les lignes marquées")


if __name__ == "__main__":
    main()
