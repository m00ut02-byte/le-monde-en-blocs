"""Voix off locales avec Kyutai TTS 1.6B (français / anglais), sur le GPU.

Exemples (depuis le dossier du projet) :
  tools/voix_kyutai/voix.bat --demo                         dialogue de deux loutres, joué à la fin
  tools/voix_kyutai/voix.bat --interactif --voix fabien     tape des phrases, entends-les aussitôt
  tools/voix_kyutai/voix.bat "Bonjour !" --voix developpeuse --ecouter -o out/voix_kyutai/bonjour.wav
  tools/voix_kyutai/voix.bat --fichier tools/voix_kyutai/exemples/scenes.txt --lignes --voix livre03 --ecouter
  tools/voix_kyutai/voix.bat --fichier tools/voix_kyutai/exemples/dialogue.txt --dialogue --voix fabien --voix2 developpeuse
  tools/voix_kyutai/voix.bat --planche -o out/voix_kyutai/planche
  tools/voix_kyutai/voix.bat --liste

Pause dans le texte : <break time="0.5s"/>
Chaque .wav est accompagné d'un .json : durée + minutage de chaque mot (pour les sous-titres).
Pas de clonage : Kyutai n'a publié que des voix pré-calculées (voir voix_fr.json).
"""
from __future__ import annotations

import argparse
import base64
import difflib
import html
import json
import os
import subprocess
import sys
import time
from pathlib import Path

os.environ.setdefault("NO_TORCH_COMPILE", "1")  # torch.compile a besoin de triton, absent sous Windows
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

import numpy as np  # noqa: E402
import sphn  # noqa: E402

# torch et moshi (≈ 6 s d'import) ne sont chargés que dans charger() : les erreurs de saisie
# et --liste s'affichent tout de suite.
torch = None

ICI = Path(__file__).resolve().parent
CATALOGUE = json.loads((ICI / "voix_fr.json").read_text(encoding="utf-8"))
GROUPES = {
    "demo": "Voix de la démo Kyutai",
    "dons": "Voix de bénévoles",
    "livres": "Lecteurs de livres audio (CML-TTS)",
    "fun": "Pour s'amuser (pas pour des vidéos monétisées)",
}
RETARD_ACOUSTIQUE = 2
TEXTE_PLANCHE = ("Bonjour ! Savais-tu que les loutres de mer se tiennent la main pendant leur sommeil ? "
                 "C'est pour ne pas dériver chacune de son côté.")


# ---------------------------------------------------------------- modèle

def charger(temp: float, lenteur: float) -> TTSModel:
    global torch
    print("[kyutai] chargement du modèle (10 à 30 s)…", file=sys.stderr)
    t0 = time.time()
    import torch as _torch
    from moshi.models.loaders import CheckpointInfo
    from moshi.models.tts import DEFAULT_DSM_TTS_REPO, TTSModel
    torch = _torch
    info = CheckpointInfo.from_hf_repo(DEFAULT_DSM_TTS_REPO)
    model = TTSModel.from_checkpoint_info(info, n_q=32, temp=temp, device="cuda")
    model.padding_bonus = lenteur
    print(f"[kyutai] modèle chargé en {time.time() - t0:.0f} s", file=sys.stderr)
    return model


def voix_valide(nom: str) -> str | None:
    """None si la voix existe, sinon un message d'erreur avec des suggestions."""
    if nom in CATALOGUE or "/" in nom or nom.endswith(".safetensors"):
        return None
    proches = difflib.get_close_matches(nom, list(CATALOGUE), n=3, cutoff=0.5)
    return (f"Voix inconnue : « {nom} »" + (f" — tu voulais dire {', '.join(proches)} ?" if proches else "")
            + "\nToutes les voix : tools/voix_kyutai/voix.bat --liste")


def jouer(x: np.ndarray, sr: int, appareil: str | None = None) -> None:
    """Joue le son sur la sortie audio par défaut de Windows (ou celle dont le nom contient `appareil`)."""
    import sounddevice as sd
    try:
        dev = None
        if appareil:
            dev = next((i for i, d in enumerate(sd.query_devices())
                        if d["max_output_channels"] > 0 and appareil.lower() in d["name"].lower()), None)
            if dev is None:
                print(f"  sortie audio « {appareil} » introuvable, j'utilise celle par défaut", file=sys.stderr)
        sd.play(x, sr, device=dev)
        sd.wait()
    except KeyboardInterrupt:  # Ctrl+C coupe la lecture, pas le programme
        sd.stop()
    except Exception as e:  # noqa: BLE001 — repli sur le lecteur intégré de Windows
        try:
            import tempfile
            import winsound
            tmp = Path(tempfile.gettempdir()) / "kyutai_lecture.wav"
            sphn.write_wav(str(tmp), x, sr)
            winsound.PlaySound(str(tmp), winsound.SND_FILENAME)
        except Exception:  # noqa: BLE001
            print(f"  lecture impossible ({e})", file=sys.stderr)


def resoudre_voix(model: TTSModel, nom: str) -> Path:
    if nom in CATALOGUE:
        nom = CATALOGUE[nom]["path"]
    if nom.endswith(".safetensors"):
        return Path(nom)
    return model.get_voice_path(nom)


def couper_silence_fin(x: np.ndarray, sr: int, seuil_db: float = -45.0, garde: float = 0.25) -> np.ndarray:
    win = int(0.02 * sr)
    n = len(x) // win
    if n == 0:
        return x
    rms = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(1) + 1e-12)
    actifs = np.where(20 * np.log10(rms) > seuil_db)[0]
    if len(actifs) == 0:
        return x
    x = x[: min(len(x), (actifs[-1] + 1) * win + int(garde * sr))].copy()
    f = min(len(x), int(0.015 * sr))
    x[-f:] *= np.linspace(1.0, 0.0, f)
    return x


def normaliser(x: np.ndarray, sr: int, cible_db: float = -20.0, crete_db: float = -1.0) -> np.ndarray:
    """Même niveau sonore d'une voix à l'autre (RMS des passages parlés), crête plafonnée."""
    win = int(0.02 * sr)
    n = len(x) // win
    if n == 0:
        return x
    rms = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(1) + 1e-12)
    parle = rms[20 * np.log10(rms) > -45.0]
    if len(parle) == 0:
        return x
    gain = 10 ** ((cible_db - 20 * np.log10(np.sqrt((parle ** 2).mean()))) / 20)
    crete = np.abs(x).max() * gain
    if crete > 10 ** (crete_db / 20):
        gain *= 10 ** (crete_db / 20) / crete
    return (x * gain).astype(np.float32)


def hauteur(x: np.ndarray, sr: int) -> float:
    """Hauteur médiane de la voix en Hz (autocorrélation sur les passages voisés)."""
    y, fs = x[::2], sr // 2
    win = int(0.04 * fs)
    lo, hi = int(fs / 400), int(fs / 70)
    f0s = []
    for i in range(0, len(y) - win, win // 2):
        s = y[i:i + win] - y[i:i + win].mean()
        if (s * s).mean() < 1e-4:
            continue
        ac = np.correlate(s, s, "full")[win - 1:]
        ac = ac / ac[0]
        k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] > 0.5:
            f0s.append(fs / k)
    return float(np.median(f0s)) if f0s else 0.0


def etiquette_hauteur(f0: float) -> str:
    if not f0:
        return ""
    return f"{'grave' if f0 < 145 else 'médium' if f0 < 185 else 'aiguë'} · {f0:.0f} Hz"


def generer(model: TTSModel, scripts: list[list[str]], voix: list[list[Path]], cfg: float,
            graine: int, articulation: int) -> list[tuple[np.ndarray, list[tuple[str, float]]]]:
    """Génère un lot. scripts[b] = liste de tours de parole, voix[b] = voix de chaque locuteur."""
    entries = [model.prepare_script(s, padding_between=articulation) for s in scripts]
    attrs = [model.make_condition_attributes(v, cfg_coef=cfg) for v in voix]
    torch.manual_seed(graine)
    res = model.generate(entries, attrs)
    sr = model.mimi.sample_rate
    spf = int(sr / model.mimi.frame_rate)
    with model.mimi.streaming(len(entries)), torch.no_grad():
        pcm = np.concatenate([model.mimi.decode(f[:, 1:, :]).cpu().numpy()
                              for f in res.frames[model.delay_steps:]], axis=-1)
    sorties = []
    for b in range(len(entries)):
        x = np.clip(pcm[b, 0], -1, 1)
        fin = res.end_steps[b]
        if fin is None:
            print(f"[kyutai] attention : texte {b + 1} pas entièrement prononcé", file=sys.stderr)
        else:
            x = x[: (fin + model.final_padding) * spf]
        x = normaliser(couper_silence_fin(x, sr), sr)
        mots: list[tuple[str, float]] = []
        for w, step in res.all_transcripts[b]:
            if mots and not any(c.isalnum() for c in w):  # « ! », « ? »… collés au mot précédent
                mots[-1] = (mots[-1][0] + " " + w, mots[-1][1])
            else:
                # le son d'un mot sort 2 pas (0,16 s) avant son pas de lecture : retard acoustique, mesuré avec Whisper
                mots.append((w, max(0.0, (step - RETARD_ACOUSTIQUE) / model.mimi.frame_rate)))
        sorties.append((x, mots))
    return sorties


# ---------------------------------------------------------------- sorties

def ecrire(chemin: Path, x: np.ndarray, sr: int, mots: list[tuple[str, float]], texte: str,
           voix: str, locuteurs: list[int] | None = None) -> dict:
    chemin.parent.mkdir(parents=True, exist_ok=True)
    sphn.write_wav(str(chemin), x, sr)
    duree = len(x) / sr
    liste = []
    for i, (w, t) in enumerate(mots):
        fin = mots[i + 1][1] if i + 1 < len(mots) else duree - 0.25
        mot = {"mot": w, "debut": round(t, 2), "fin": round(max(t + 0.05, fin), 2)}
        if locuteurs:
            mot["locuteur"] = locuteurs[i]
        liste.append(mot)
    meta = {"fichier": chemin.name, "duree": round(duree, 2), "voix": voix, "texte": texte, "mots": liste}
    chemin.with_suffix(".json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    return meta


def mp3_base64(wav: Path) -> str:
    mp3 = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-ac", "1", "-b:a", "64k", "-f", "mp3", "-"],
                         capture_output=True, check=True).stdout
    return base64.b64encode(mp3).decode()


def lire_texte(args) -> str:
    if args.fichier:
        return Path(args.fichier).read_text(encoding="utf-8").strip()
    if args.texte:
        return " ".join(args.texte).strip()
    sys.exit("Donne un texte, ou --fichier, ou --planche (voir --help).")


# ---------------------------------------------------------------- modes

def mode_liste():
    for g, titre in GROUPES.items():
        print(f"\n== {titre}")
        for nom, v in CATALOGUE.items():
            if v["groupe"] == g:
                print(f"  {nom:<14} {v['licence']:<10} {v.get('note', '')}")


def mode_simple(model, args):
    texte = lire_texte(args)
    sortie = Path(args.o or "out/voix_kyutai/voix.wav")
    (x, mots), = generer(model, [[texte]], [[resoudre_voix(model, args.voix)]], args.cfg, args.graine,
                         args.articulation)
    meta = ecrire(sortie, x, model.mimi.sample_rate, mots, texte, args.voix)
    print(f"{sortie}  ({meta['duree']} s)")
    if args.ecouter:
        print(f"  [{args.voix}] {texte}")
        jouer(x, model.mimi.sample_rate, args.sortie_audio)


def mode_lignes(model, args):
    lignes = [l.strip() for l in lire_texte(args).splitlines() if l.strip()]
    dossier = Path(args.o or "out/voix_kyutai/scenes")
    v = resoudre_voix(model, args.voix)
    resume, sons = [], []
    for i0 in range(0, len(lignes), args.lot):
        lot = lignes[i0:i0 + args.lot]
        for j, (x, mots) in enumerate(generer(model, [[l] for l in lot], [[v]] * len(lot), args.cfg,
                                              args.graine, args.articulation)):
            n = i0 + j + 1
            meta = ecrire(dossier / f"{n:02d}.wav", x, model.mimi.sample_rate, mots, lot[j], args.voix)
            resume.append({"scene": n, "fichier": meta["fichier"], "duree": meta["duree"], "texte": lot[j]})
            sons.append(x)
            print(f"{dossier / meta['fichier']}  ({meta['duree']} s)")
    (dossier / "scenes.json").write_text(json.dumps(resume, ensure_ascii=False, indent=1), encoding="utf-8")
    if args.ecouter:
        for scene, x in zip(resume, sons):
            print(f"  scène {scene['scene']} : {scene['texte']}")
            jouer(x, model.mimi.sample_rate, args.sortie_audio)


def mode_dialogue(model, args):
    tours = [l.strip() for l in lire_texte(args).splitlines() if l.strip()]
    voix = [resoudre_voix(model, args.voix), resoudre_voix(model, args.voix2)]
    (x, mots), = generer(model, [tours], [voix], args.cfg, args.graine, args.articulation)
    # attribue chaque mot à son locuteur (tours alternés, en commençant par --voix)
    locuteurs = []
    for k, tour in enumerate(tours):
        n = sum(1 for e in model.prepare_script([tour]) if e.tokens and any(c.isalnum() for c in e.text))
        locuteurs += [k % 2] * n
    locuteurs = (locuteurs + [locuteurs[-1] if locuteurs else 0] * len(mots))[: len(mots)]
    sortie = Path(args.o or "out/voix_kyutai/dialogue.wav")
    meta = ecrire(sortie, x, model.mimi.sample_rate, mots, "\n".join(tours), f"{args.voix} + {args.voix2}",
                  locuteurs)
    print(f"{sortie}  ({meta['duree']} s)")
    if args.ecouter:
        noms = [args.voix, args.voix2]
        largeur = max(len(n) for n in noms)
        for k, tour in enumerate(tours):
            print(f"  {noms[k % 2]:>{largeur}} : {tour}")
        jouer(x, model.mimi.sample_rate, args.sortie_audio)


AIDE_INTERACTIF = """
Tape une phrase puis Entrée : elle est dite à voix haute et enregistrée dans {dossier}
  /voix NOM      changer de voix (ex. /voix developpeuse, /voix livre03)
  /liste         toutes les voix
  /autre         nouvelle prise de la dernière phrase
  /rejouer       réécouter la dernière phrase
  /lenteur 1.5   parler plus lentement (0 = normal, -1 = plus vite)
  /quitter       arrêter (ou Ctrl+C)
Astuce : <break time="0.5s"/> dans une phrase pour marquer une pause (approximative :
si le modèle étire les mots au lieu de se taire, /autre refait une prise)."""


def mode_interactif(model, args):
    sr = model.mimi.sample_rate
    dossier = Path(args.o or "out/voix_kyutai/interactif")
    dossier.mkdir(parents=True, exist_ok=True)
    n = len(list(dossier.glob("*.wav")))  # continue la numérotation d'une séance à l'autre
    voix, graine, dernier = args.voix, args.graine, None
    print(AIDE_INTERACTIF.format(dossier=dossier))
    while True:
        try:
            ligne = input(f"\n[{voix}] texte > ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not ligne:
            continue
        if ligne.startswith("/"):
            cmd, _, val = ligne[1:].partition(" ")
            cmd, val = cmd.lower(), val.strip()
            if cmd in ("quitter", "q", "quit", "exit"):
                break
            if cmd == "autre" and dernier:
                ligne, graine = dernier[0], graine + 1  # même phrase, autre tirage
            else:
                if cmd == "voix" and val:
                    err = voix_valide(val)
                    print(err if err else f"  voix = {val}")
                    voix = voix if err else val
                elif cmd == "liste":
                    mode_liste()
                elif cmd in ("rejouer", "autre"):
                    if dernier:
                        jouer(dernier[1], sr, args.sortie_audio)
                    else:
                        print("  Rien à rejouer pour l'instant : tape d'abord une phrase.")
                elif cmd == "lenteur" and val:
                    try:
                        model.padding_bonus = float(val.replace(",", "."))
                        print(f"  lenteur = {model.padding_bonus}")
                    except ValueError:
                        print("  /lenteur attend un nombre, ex. /lenteur 1.5")
                else:
                    print(AIDE_INTERACTIF.format(dossier=dossier))
                continue
        t0 = time.time()
        try:
            (x, mots), = generer(model, [[ligne]], [[resoudre_voix(model, voix)]], args.cfg, graine,
                                 args.articulation)
        except Exception as e:  # noqa: BLE001 — une phrase ratée ne doit pas fermer la séance
            print(f"  erreur : {e}")
            continue
        n += 1
        fichier = dossier / f"{n:03d}_{Path(voix).stem if '/' in voix else voix}.wav"
        meta = ecrire(fichier, x, sr, mots, ligne, voix)
        print(f"  {meta['duree']} s, générée en {time.time() - t0:.1f} s -> {fichier}")
        dernier = (ligne, x)
        jouer(x, sr, args.sortie_audio)
    print("\nÀ bientôt !")


def mode_planche(model, args):
    texte = " ".join(args.texte).strip() if args.texte else TEXTE_PLANCHE
    dossier = Path(args.o or "out/voix_kyutai/planche")
    noms = [n for n in CATALOGUE if args.groupes is None or CATALOGUE[n]["groupe"] in args.groupes]
    t0 = time.time()
    cartes = []
    for i0 in range(0, len(noms), args.lot):
        lot = noms[i0:i0 + args.lot]
        res = generer(model, [[texte]] * len(lot), [[resoudre_voix(model, n)] for n in lot], args.cfg,
                      args.graine, args.articulation)
        for nom, (x, mots) in zip(lot, res):
            meta = ecrire(dossier / f"{nom}.wav", x, model.mimi.sample_rate, mots, texte, nom)
            cartes.append((nom, meta["duree"], hauteur(x, model.mimi.sample_rate)))
        print(f"[kyutai] {min(i0 + args.lot, len(noms))}/{len(noms)} voix", file=sys.stderr)
    duree_gen = time.time() - t0
    page = construire_planche(dossier, texte, cartes, duree_gen)
    print(f"{page}  ({len(cartes)} voix en {duree_gen:.0f} s)")


# ---------------------------------------------------------------- planche HTML

def construire_planche(dossier: Path, texte: str, cartes: list[tuple[str, float, float]], duree_gen: float) -> Path:
    sections = []
    for g, titre in GROUPES.items():
        items = [c for c in cartes if CATALOGUE[c[0]]["groupe"] == g]
        if not items:
            continue
        lic = CATALOGUE[items[0][0]]["licence"]
        blocs = []
        for nom, duree, f0 in sorted(items, key=lambda c: c[2]) if g == "livres" else items:
            v = CATALOGUE[nom]
            infos = " — ".join(t for t in (etiquette_hauteur(f0), v.get("note", "")) if t)
            note = f'<p class="note">{html.escape(infos)}</p>' if infos else ""
            blocs.append(
                f'<article class="carte" data-nom="{nom}">'
                f'<header><h3>{nom}</h3><button class="etoile" title="Favori" aria-label="Favori {nom}">☆</button></header>'
                f'{note}<audio controls preload="none" src="data:audio/mpeg;base64,{mp3_base64(dossier / (nom + ".wav"))}"></audio>'
                f'<footer><span>{duree:.1f} s</span><button class="copier" data-cmd="--voix {nom}">copier --voix {nom}</button></footer>'
                f'</article>')
        sections.append(f'<section><h2>{html.escape(titre)} <span class="lic">{html.escape(lic)}</span></h2>'
                        f'<div class="grille">{"".join(blocs)}</div></section>')
    page = dossier / "planche.html"
    page.write_text(PLANCHE.replace("{{TEXTE}}", html.escape(texte))
                    .replace("{{N}}", str(len(cartes)))
                    .replace("{{DUREE}}", f"{duree_gen:.0f}")
                    .replace("{{SECTIONS}}", "".join(sections)), encoding="utf-8")
    return page


PLANCHE = """<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Voix Kyutai FR</title>
<style>
:root{--fond:#f6f4ef;--carte:#fffdf8;--texte:#1f1d1a;--doux:#6b665d;--trait:#e2ddd2;--accent:#c2562b;--ok:#2f7d4f;--warn:#a5671a}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--fond:#171614;--carte:#211f1c;--texte:#ece8df;--doux:#a39d91;--trait:#35322d;--accent:#e9875c;--ok:#6cc08f;--warn:#e0a957}}
:root[data-theme="dark"]{--fond:#171614;--carte:#211f1c;--texte:#ece8df;--doux:#a39d91;--trait:#35322d;--accent:#e9875c;--ok:#6cc08f;--warn:#e0a957}
*{box-sizing:border-box}body{margin:0;background:var(--fond);color:var(--texte);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1180px;margin:0 auto;padding:28px 16px 60px}
h1{font-size:26px;margin:0 0 6px}.intro{color:var(--doux);margin:0 0 18px}
blockquote{margin:0 0 22px;padding:12px 16px;border-left:3px solid var(--accent);background:var(--carte);border-radius:0 8px 8px 0}
.barre{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px}
.barre button,.copier{font:inherit;font-size:13px;border:1px solid var(--trait);background:var(--carte);color:var(--texte);border-radius:7px;padding:5px 10px;cursor:pointer}
.barre button[aria-pressed="true"]{border-color:var(--accent);color:var(--accent)}
h2{font-size:18px;margin:30px 0 12px;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.lic{font-size:12px;font-weight:600;color:var(--ok);border:1px solid currentColor;border-radius:99px;padding:1px 8px}
section:last-of-type .lic{color:var(--warn)}
.grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.carte{background:var(--carte);border:1px solid var(--trait);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px}
.carte header{display:flex;justify-content:space-between;align-items:center}
.carte h3{margin:0;font-size:15px;font-family:ui-monospace,Consolas,monospace}
.note{margin:0;font-size:13px;color:var(--doux)}
.etoile{border:0;background:none;font-size:20px;line-height:1;color:var(--doux);cursor:pointer;padding:0 2px}
.carte.fav{border-color:var(--accent)}.carte.fav .etoile{color:var(--accent)}
audio{width:100%;height:36px}
.carte footer{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--doux)}
.cache{display:none}
.credits{margin-top:40px;font-size:13px;color:var(--doux);border-top:1px solid var(--trait);padding-top:14px}
</style></head><body><main>
<h1>Planche d'écoute — voix françaises Kyutai TTS</h1>
<p class="intro">{{N}} voix, même texte, générées en {{DUREE}} s sur ta RTX A4500. Clique ☆ pour garder tes favorites.</p>
<blockquote>{{TEXTE}}</blockquote>
<div class="barre"><button id="favs" aria-pressed="false">Afficher seulement mes favoris</button><button id="liste">Copier la liste des favoris</button></div>
{{SECTIONS}}
<p class="credits">Licences : modèle Kyutai TTS en CC-BY 4.0 (créditer « Kyutai TTS »). Voix démo et bénévoles en CC0. Lecteurs CML-TTS en CC-BY 4.0 (créditer « CML-TTS »). De Gaulle : enregistrement de 1940, mais imiter une personne réelle dans une vidéo monétisée est à éviter.</p>
</main><script>
const K="kyutai-favoris";let favs=new Set();try{favs=new Set(JSON.parse(localStorage.getItem(K)||"[]"))}catch(e){}
const save=()=>{try{localStorage.setItem(K,JSON.stringify([...favs]))}catch(e){}};
const paint=()=>document.querySelectorAll(".carte").forEach(c=>{const f=favs.has(c.dataset.nom);c.classList.toggle("fav",f);c.querySelector(".etoile").textContent=f?"★":"☆"});
document.addEventListener("click",e=>{const t=e.target;
 if(t.classList.contains("etoile")){const n=t.closest(".carte").dataset.nom;favs.has(n)?favs.delete(n):favs.add(n);save();paint();filtre()}
 if(t.classList.contains("copier")){navigator.clipboard?.writeText(t.dataset.cmd);const o=t.textContent;t.textContent="copié ✓";setTimeout(()=>t.textContent=o,1200)}});
document.addEventListener("play",e=>document.querySelectorAll("audio").forEach(a=>{if(a!==e.target)a.pause()}),true);
const bf=document.getElementById("favs");const filtre=()=>{const on=bf.getAttribute("aria-pressed")==="true";document.querySelectorAll(".carte").forEach(c=>c.classList.toggle("cache",on&&!favs.has(c.dataset.nom)))};
bf.onclick=()=>{bf.setAttribute("aria-pressed",bf.getAttribute("aria-pressed")==="true"?"false":"true");filtre()};
document.getElementById("liste").onclick=e=>{navigator.clipboard?.writeText([...favs].join(", ")||"(aucun favori)");e.target.textContent="copié ✓";setTimeout(()=>e.target.textContent="Copier la liste des favoris",1200)};
paint();
</script></body></html>"""


# ---------------------------------------------------------------- main

def main():
    p = argparse.ArgumentParser(description="Voix off locales Kyutai TTS (FR/EN)")
    p.add_argument("texte", nargs="*", help="texte à dire (sinon --fichier)")
    p.add_argument("--fichier", help="fichier texte UTF-8")
    p.add_argument("--voix", default="fabien", help="nom de voix (voir --liste) ou chemin du dépôt kyutai/tts-voices")
    p.add_argument("--voix2", help="2e voix pour --dialogue")
    p.add_argument("-o", help="fichier .wav de sortie (ou dossier pour --lignes / --planche)")
    p.add_argument("--lignes", action="store_true", help="un .wav par ligne du fichier (scènes)")
    p.add_argument("--dialogue", action="store_true", help="lignes alternées entre --voix et --voix2")
    p.add_argument("--planche", action="store_true", help="même texte avec toutes les voix + page d'écoute")
    p.add_argument("--groupes", nargs="*", choices=list(GROUPES), help="limiter la planche à ces groupes")
    p.add_argument("--liste", action="store_true", help="afficher les voix disponibles")
    p.add_argument("--lenteur", type=float, default=0.0, help="> 0 : parle plus lentement, < 0 : plus vite (ex. 1.5)")
    p.add_argument("--temp", type=float, default=0.6, help="variété de l'intonation (0.6 par défaut)")
    p.add_argument("--cfg", type=float, default=2.0, help="fidélité au texte et à la voix : 1.0 à 4.0 par pas de 0.5")
    p.add_argument("--articulation", type=int, default=1, help="espacement forcé entre les mots (0 = naturel, 1 = défaut)")
    p.add_argument("--graine", type=int, default=1, help="change-la pour obtenir une autre prise")
    p.add_argument("--lot", type=int, default=8, help="nombre de générations en parallèle sur le GPU")
    p.add_argument("--ecouter", action="store_true", help="jouer le résultat sur les haut-parleurs")
    p.add_argument("--demo", action="store_true", help="exemple prêt à lancer : dialogue de deux loutres, joué à la fin")
    p.add_argument("--interactif", action="store_true",
                   help="tape des phrases et entends-les aussitôt (le modèle reste chargé)")
    p.add_argument("--sortie-audio", help="partie du nom de la sortie audio à utiliser (ex. Shadow) si tu n'entends rien")
    args = p.parse_args()

    if args.liste:
        return mode_liste()
    if args.demo:
        args.fichier = str(ICI / "exemples" / "dialogue.txt")
        args.dialogue = args.ecouter = True
        args.voix2 = args.voix2 or "developpeuse"
        args.o = args.o or "out/voix_kyutai/demo_dialogue.wav"
    # vérifications AVANT de charger le modèle, qui prend 10 à 30 s
    if args.fichier and not Path(args.fichier).is_file():
        sys.exit(f"Fichier introuvable : {args.fichier}\nDes exemples prêts à l'emploi sont dans {ICI / 'exemples'}")
    for v in (args.voix, args.voix2):
        if v and (err := voix_valide(v)):
            sys.exit(err)
    if args.dialogue and not args.voix2:
        sys.exit("--dialogue a besoin de --voix2 (la voix du 2e personnage).")
    if not (args.texte or args.fichier or args.planche or args.interactif):
        sys.exit("Donne un texte entre guillemets, ou --fichier, --demo, --interactif (voir --help).")

    model = charger(args.temp, args.lenteur)
    if args.interactif:
        mode_interactif(model, args)
    elif args.planche:
        mode_planche(model, args)
    elif args.dialogue:
        mode_dialogue(model, args)
    elif args.lignes:
        mode_lignes(model, args)
    else:
        mode_simple(model, args)


if __name__ == "__main__":
    main()
