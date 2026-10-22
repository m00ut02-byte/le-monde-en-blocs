"""Voix off ElevenLabs par l'API officielle (même moteur que le site, avec tous les réglages).

Usage :
  python tools/voix_eleven/eleven.py solde
  python tools/voix_eleven/eleven.py voix [--langue fr]
  python tools/voix_eleven/eleven.py dire --texte fichier.txt --voix <voice_id> --sortie out/x/prise1 \
         [--modele eleven_v4] [--stabilite 0.5] [--similarite 0.75] [--vitesse 1.0] [--langue fr] [--graine 1]

`dire` écrit <sortie>.mp3 (192 kb/s), <sortie>.json (minutage de chaque caractère fourni par ElevenLabs,
réglages, coût en crédits) et affiche la durée. La clé est lue dans le fichier .env (ELEVENLABS_API_KEY) et
n'est jamais affichée.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
API = "https://api.elevenlabs.io"


def cle() -> str | None:
    """Clé lue dans .env, sinon dans la variable ELEVENLABS_API_KEY. Dans une session cloud Claude Code
    (CLAUDE_CODE_REMOTE), la clé est un « secret réseau » que le proxy ajoute lui-même aux requêtes : on n'en envoie pas."""
    env = RACINE / ".env"
    if env.exists():
        for ligne in env.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*ELEVENLABS_API_KEY\s*=\s*(\S+)", ligne)
            if m:
                return m.group(1).strip("\"'")
    if os.environ.get("ELEVENLABS_API_KEY"):
        return os.environ["ELEVENLABS_API_KEY"]
    if os.environ.get("CLAUDE_CODE_REMOTE"):
        return None
    sys.exit("Clé absente : ajoute ELEVENLABS_API_KEY=... dans le fichier .env à la racine du projet.")


def appel(methode: str, chemin: str, corps: dict | None = None, delai: int = 300):
    donnees = json.dumps(corps).encode("utf-8") if corps is not None else None
    entetes = {"Content-Type": "application/json"}
    k = cle()
    if k:
        entetes["xi-api-key"] = k
    req = urllib.request.Request(API + chemin, data=donnees, method=methode, headers=entetes)
    try:
        with urllib.request.urlopen(req, timeout=delai) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"Erreur ElevenLabs {e.code} sur {chemin} : {e.read().decode('utf-8', 'replace')[:600]}")


def solde() -> dict:
    s = appel("GET", "/v1/user/subscription")
    return {"formule": s.get("tier"), "utilises": s.get("character_count"), "limite": s.get("character_limit"), "restants": s.get("character_limit", 0) - s.get("character_count", 0)}


def duree(fichier: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(fichier)], capture_output=True, text=True)
    return float(r.stdout.strip() or 0)


def dire(texte: str, voix: str, sortie: Path, modele: str, stabilite: float, similarite: float, vitesse: float | None, langue: str | None, graine: int | None) -> dict:
    avant = solde()
    reglages: dict = {"stability": stabilite, "similarity_boost": similarite}
    if vitesse is not None:
        reglages["speed"] = vitesse
    corps: dict = {"text": texte, "model_id": modele, "voice_settings": reglages}
    if langue:
        corps["language_code"] = langue
    if graine is not None:
        corps["seed"] = graine
    rep = appel("POST", f"/v1/text-to-speech/{voix}/with-timestamps?output_format=mp3_44100_192", corps)
    sortie.parent.mkdir(parents=True, exist_ok=True)
    mp3 = sortie.with_suffix(".mp3")
    mp3.write_bytes(base64.b64decode(rep["audio_base64"]))
    apres = solde()
    infos = {
        "fichier": str(mp3.relative_to(RACINE)).replace("\\", "/"),
        "duree_s": round(duree(mp3), 3),
        "voix": voix,
        "modele": modele,
        "reglages": reglages,
        "langue": langue,
        "graine": graine,
        "credits": apres["utilises"] - avant["utilises"],
        "solde_restant": apres["restants"],
        "texte": texte,
        "alignement": rep.get("alignment"),
        "alignement_normalise": rep.get("normalized_alignment"),
    }
    sortie.with_suffix(".json").write_text(json.dumps(infos, ensure_ascii=False, indent=1), encoding="utf-8")
    return infos


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="cmd", required=True)
    sp.add_parser("solde")
    v = sp.add_parser("voix")
    v.add_argument("--langue", default=None)
    d = sp.add_parser("dire")
    d.add_argument("--texte", required=True, help="fichier texte (UTF-8) contenant la narration dirigée")
    d.add_argument("--voix", required=True)
    d.add_argument("--sortie", required=True, help="chemin sans extension")
    d.add_argument("--modele", default="eleven_v4")
    d.add_argument("--stabilite", type=float, default=0.5)
    d.add_argument("--similarite", type=float, default=0.75)
    d.add_argument("--vitesse", type=float, default=None)
    d.add_argument("--langue", default="fr")
    d.add_argument("--graine", type=int, default=None)
    a = p.parse_args()
    if a.cmd == "solde":
        print(json.dumps(solde(), ensure_ascii=False))
    elif a.cmd == "voix":
        for x in appel("GET", "/v2/voices?page_size=100")["voices"]:
            lang = (x.get("labels") or {}).get("language")
            if a.langue and lang != a.langue:
                continue
            print(f"{x['voice_id']} | {x['name']} | {x.get('category')} | {lang}")
    else:
        texte = Path(a.texte).read_text(encoding="utf-8").strip()
        infos = dire(texte, a.voix, RACINE / a.sortie, a.modele, a.stabilite, a.similarite, a.vitesse, a.langue or None, a.graine)
        print(json.dumps({k: v for k, v in infos.items() if k not in ("alignement", "alignement_normalise", "texte")}, ensure_ascii=False))
        al = infos["alignement"]
        print("minutage des caractères :", "oui" if al and al.get("characters") else "NON FOURNI")


if __name__ == "__main__":
    main()
