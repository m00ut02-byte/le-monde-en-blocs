"""Page d'écoute Kyutai, affichée dans le navigateur intégré de l'app Claude.

Lancée par l'app via .claude/launch.json (configuration « voix-kyutai »), http://localhost:8770 :
  - boutons lecture pour les exemples et les 42 voix (fichiers de out/voix_kyutai)
  - zone de texte + choix de voix + bouton : la voix est générée puis jouée
Le modèle se charge en arrière-plan dès le démarrage (10 à 30 s) ; tout le travail GPU
passe par un seul fil d'exécution (chargement puis générations, une à la fois).
"""
import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import kyutai_voix as kv  # noqa: E402

VIDEOS = ICI.parent.parent / "out"
AUDIO = VIDEOS / "voix_kyutai"
ESSAIS = AUDIO / "essais"
PAGE = ICI / "ecoute.html"

etat = {"modele": "chargement", "erreur": None}
gpu = ThreadPoolExecutor(max_workers=1)  # un seul fil pour le GPU
modele = None
_hauteurs: dict[str, float] = {}


def _charger():
    global modele
    try:
        modele = kv.charger(0.6, 0.0)
        etat["modele"] = "pret"
    except Exception as e:  # noqa: BLE001
        etat.update(modele="erreur", erreur=str(e))


def _generer(texte: str, voix: str, voix2: str | None, lenteur: float, graine: int) -> dict:
    t0 = time.time()
    modele.padding_bonus = lenteur
    if voix2:  # dialogue : une réplique par ligne, voix et voix2 en alternance
        script = [l.strip() for l in texte.splitlines() if l.strip()]
        voix_paths = [kv.resoudre_voix(modele, voix), kv.resoudre_voix(modele, voix2)]
    else:
        script = [" ".join(texte.split())]
        voix_paths = [kv.resoudre_voix(modele, voix)]
    (x, mots), = kv.generer(modele, [script], [voix_paths], 2.0, graine, 1)
    ESSAIS.mkdir(parents=True, exist_ok=True)
    n = 1 + max((int(p.name[:3]) for p in ESSAIS.glob("[0-9][0-9][0-9]_*.wav")), default=0)
    nom = f"{n:03d}_{voix}{'_et_' + voix2 if voix2 else ''}.wav"
    meta = kv.ecrire(ESSAIS / nom, x, modele.mimi.sample_rate, mots, texte,
                     voix + (f" + {voix2}" if voix2 else ""))
    return {"url": f"/audio/essais/{nom}", "fichier": str(ESSAIS / nom), "duree": meta["duree"],
            "texte": texte, "voix": meta["voix"], "genere_en": round(time.time() - t0, 1)}


def hauteur_de(nom: str) -> float:
    """Hauteur mesurée sur l'échantillon de la planche (0 si absent), mise en cache."""
    if nom not in _hauteurs:
        wav = AUDIO / "planche" / f"{nom}.wav"
        _hauteurs[nom] = 0.0
        if wav.exists():
            x, sr = kv.sphn.read(str(wav))
            _hauteurs[nom] = kv.hauteur(x[0], sr)
    return _hauteurs[nom]


def catalogue() -> dict:
    groupes = []
    for g, titre in kv.GROUPES.items():
        noms = [n for n, v in kv.CATALOGUE.items() if v["groupe"] == g]
        if g == "livres":  # du plus grave au plus aigu, pour choisir plus vite
            noms.sort(key=hauteur_de)
        voix = [{"nom": n, "licence": kv.CATALOGUE[n]["licence"], "note": kv.CATALOGUE[n].get("note", ""),
                 "hauteur": kv.etiquette_hauteur(hauteur_de(n)),
                 "echantillon": f"/audio/planche/{n}.wav" if (AUDIO / "planche" / f"{n}.wav").exists() else None}
                for n in noms]
        groupes.append({"id": g, "titre": titre, "voix": voix})
    return {"groupes": groupes}


def lire_meta(wav: Path) -> dict:
    j = wav.with_suffix(".json")
    meta = json.loads(j.read_text(encoding="utf-8")) if j.exists() else {}
    return {"texte": meta.get("texte", ""), "voix": meta.get("voix", ""), "duree": meta.get("duree")}


def exemples() -> list[dict]:
    liste = []
    d = AUDIO / "exemple_dialogue.wav"
    if d.exists():
        liste.append({"titre": "Dialogue de deux loutres", "url": "/audio/exemple_dialogue.wav", **lire_meta(d)})
    for i, w in enumerate(sorted((AUDIO / "exemples" / "scenes").glob("*.wav")), 1):
        liste.append({"titre": f"Anecdote, scène {i}", "url": f"/audio/exemples/scenes/{w.name}", **lire_meta(w)})
    return liste


def essais() -> list[dict]:
    return [{"url": f"/audio/essais/{w.name}", "nom": w.name, **lire_meta(w)}
            for w in sorted(ESSAIS.glob("*.wav"), reverse=True)][:30]


class Gestionnaire(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(AUDIO), **k)

    def log_message(self, fmt, *args):  # journal discret : seulement les appels à l'API
        if args and "/api/" in str(args[0]):
            sys.stderr.write("[web] " + fmt % args + "\n")

    def _json(self, code: int, obj) -> None:
        corps = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(corps)

    def do_GET(self):
        chemin = self.path.split("?", 1)[0]
        if chemin in ("/", "/index.html"):
            corps = PAGE.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(corps)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(corps)
        elif chemin == "/api/etat":
            self._json(200, etat)
        elif chemin == "/api/catalogue":
            self._json(200, catalogue())
        elif chemin == "/api/exemples":
            self._json(200, exemples())
        elif chemin == "/api/essais":
            self._json(200, essais())
        elif chemin == "/api/videos":  # vidéos avec voix off (…_voix.mp4), les plus récentes d'abord
            vids = sorted(VIDEOS.glob("*_voix.mp4"), key=lambda p: p.stat().st_mtime, reverse=True)
            self._json(200, [{"nom": v.name, "url": f"/video/{v.name}"} for v in vids])
        elif chemin.startswith("/audio/"):
            self.path = self.path[len("/audio"):]  # sert out/voix_kyutai (protégé contre les « .. »)
            super().do_GET()
        elif chemin.startswith("/video/"):
            self._video(chemin[len("/video/"):])
        else:
            self.send_error(404)

    def _video(self, nom: str) -> None:
        """Vidéos de out/ (mp4 seulement), avec requêtes partielles pour pouvoir avancer dans la lecture."""
        f = (VIDEOS / unquote(nom)).resolve()
        if f.parent != VIDEOS.resolve() or f.suffix.lower() != ".mp4" or not f.is_file():
            return self.send_error(404)
        taille = f.stat().st_size
        debut, fin = 0, taille - 1
        plage = self.headers.get("Range", "")
        if plage.startswith("bytes="):
            a, _, b = plage[6:].split(",")[0].partition("-")
            if a:
                debut, fin = int(a), (min(int(b), taille - 1) if b else taille - 1)
            elif b:
                debut = max(0, taille - int(b))
        self.send_response(206 if plage else 200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-store")  # toujours la dernière version rendue
        self.send_header("Content-Length", str(fin - debut + 1))
        if plage:
            self.send_header("Content-Range", f"bytes {debut}-{fin}/{taille}")
        self.end_headers()
        with open(f, "rb") as fh:
            fh.seek(debut)
            reste = fin - debut + 1
            while reste > 0:
                bloc = fh.read(min(1 << 20, reste))
                if not bloc:
                    break
                try:
                    self.wfile.write(bloc)
                except OSError:  # le navigateur a abandonné ce morceau pour en demander un autre
                    return
                reste -= len(bloc)

    def do_POST(self):
        if self.path != "/api/generer":
            return self.send_error(404)
        try:
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            texte = (req.get("texte") or "").strip()
            voix, voix2 = req.get("voix") or "fabien", req.get("voix2") or None
            if not texte:
                return self._json(400, {"erreur": "Écris d'abord un texte."})
            if len(texte) > 2000:
                return self._json(400, {"erreur": "Texte trop long (2000 caractères maximum)."})
            for v in (voix, voix2):
                if v and v not in kv.CATALOGUE:
                    return self._json(400, {"erreur": f"Voix inconnue : {v}"})
            if voix2 and len([l for l in texte.splitlines() if l.strip()]) < 2:
                return self._json(400, {"erreur": "Pour un dialogue, écris une réplique par ligne (au moins 2 lignes)."})
            lenteur = max(-3.0, min(3.0, float(req.get("lenteur", 0))))
            graine = int(req.get("graine", 1))
            res = gpu.submit(_generer, texte, voix, voix2, lenteur, graine).result(timeout=600)
            self._json(200, res)
        except Exception as e:  # noqa: BLE001
            if etat["modele"] == "erreur":
                return self._json(503, {"erreur": f"Le modèle n'a pas pu se charger : {etat['erreur']}"})
            self._json(500, {"erreur": str(e)})


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=8770)
    port = p.parse_args().port
    gpu.submit(_charger)
    serveur = ThreadingHTTPServer(("127.0.0.1", port), Gestionnaire)
    print(f"[web] page d'écoute sur http://localhost:{port}", file=sys.stderr)
    serveur.serve_forever()


if __name__ == "__main__":
    main()
