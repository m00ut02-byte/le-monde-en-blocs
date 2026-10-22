"""Voix off Kyutai posée sur la vidéo « Lessive maison » (bande-son d'origine conservée).

Lit voix_off.json (voix, textes minutés), génère chaque phrase, la place à son heure, baisse un peu
les bruitages pendant qu'elle parle, puis assemble la vidéo :
  C:\\Users\\Shadow\\kyutai-tts\\.venv\\Scripts\\python.exe recettes/lessive/voix_off.py
Sorties : out/lessive_v2_voix.mp4 + out/lessive_v2_voix/ (voix.wav, mix.wav, segments/, rapport.json, sous_titres.srt)
"""
import json
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from scipy.signal import butter, lfilter, resample_poly, sosfilt

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent.parent
sys.path.insert(0, str(PROJET / "tools" / "voix_kyutai"))
import kyutai_voix as kv  # noqa: E402

DUCK_DB = 8.0                    # baisse des bruitages sous la voix ; une phrase peut en demander plus (champ « duck »)
VOIX_RMS_DB = -15.0              # niveau des passages parlés
PLAFOND_VOIX = 0.80              # crête de la voix seule (limiteur rapide)
PLAFOND = 0.87                   # crête du mixage (≈ -1,2 dBFS, marge pour les plateformes)
PAS = 0.01                       # analyse par tranches de 10 ms


def charger_spec():
    spec = json.loads((ICI / "voix_off.json").read_text(encoding="utf-8"))
    for s in spec["segments"]:
        s.setdefault("lenteur", 0.0)
        s.setdefault("graine", 1)
    return spec


def generer_segments(spec, dossier: Path) -> dict:
    """Une prise validée (champ « fichier ») est réutilisée telle quelle : régénérer la même phrase
    dans un autre lot donnerait une autre prise. Les autres segments sont générés."""
    sons = {}
    a_generer = []
    for s in spec["segments"]:
        f = PROJET / s["fichier"] if s.get("fichier") else None
        if f and f.exists():
            x, sr_v = kv.sphn.read(str(f))
            meta = json.loads(f.with_suffix(".json").read_text(encoding="utf-8"))
            c = float(s.get("coupe_debut", 0.0))  # retire un bruit parasite en tête de prise
            sons[s["id"]] = (x[0][int(c * sr_v):], [(m["mot"], max(0.0, m["debut"] - c)) for m in meta["mots"]], sr_v)
        else:
            a_generer.append(s)
    if not a_generer:
        return sons
    model = kv.charger(0.6, 0.0)
    voix = kv.resoudre_voix(model, spec["voix"])
    lots = defaultdict(list)
    for s in a_generer:
        lots[(float(s["lenteur"]), int(s["graine"]))].append(s)
    for (lenteur, graine), segs in lots.items():
        model.padding_bonus = lenteur
        for i in range(0, len(segs), 8):
            lot = segs[i:i + 8]
            res = kv.generer(model, [[s["texte"]] for s in lot], [[voix]] * len(lot), 2.0, graine, 1)
            for s, (x, mots) in zip(lot, res):
                kv.ecrire(dossier / "segments" / f"{s['id']}.wav", x, model.mimi.sample_rate, mots, s["texte"],
                          spec["voix"])
                sons[s["id"]] = (x, mots, model.mimi.sample_rate)
    return sons


def suivi(act: np.ndarray, pas: float, attaque: float, relache) -> np.ndarray:
    """Lissage attaque/relâche d'une enveloppe échantillonnée tous les `pas` secondes
    (`relache` peut varier d'une tranche à l'autre)."""
    ka = 1 - np.exp(-pas / attaque)
    kr = 1 - np.exp(-pas / np.broadcast_to(np.asarray(relache, float), act.shape))
    out, y = np.empty_like(act), 0.0
    for i, v in enumerate(act):
        y += (ka if v > y else kr[i]) * (v - y)
        out[i] = y
    return out


def niveaux(x: np.ndarray, hop: int) -> np.ndarray:
    nf = len(x) // hop
    return 20 * np.log10(np.sqrt((x[: nf * hop].reshape(nf, hop) ** 2).mean(1)) + 1e-9)


def lisser_vers(v: np.ndarray, hop: int, n: int) -> np.ndarray:
    """Courbe par tranche -> courbe par échantillon (interpolation linéaire, sans marches)."""
    return np.interp(np.arange(n), (np.arange(len(v)) + 0.5) * hop, v)


def presence(sr: int, f0=3000.0, gain_db=4.0, q=0.9):
    """Égaliseur en cloche (RBJ) : un peu de présence pour que les consonnes passent les bruitages."""
    a_ = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / sr
    al = np.sin(w0) / (2 * q)
    b = np.array([1 + al * a_, -2 * np.cos(w0), 1 - al * a_])
    a = np.array([1 + al / a_, -2 * np.cos(w0), 1 - al / a_])
    return b / a[0], a / a[0]


def limiter(x: np.ndarray, plafond: float, sr: int) -> np.ndarray:
    """Gain qui ramène les crêtes sous le plafond (détection 5 ms, retour en douceur)."""
    crete = maximum_filter1d(np.abs(x) if x.ndim == 1 else np.abs(x).max(1), size=int(0.005 * sr))
    g = np.minimum(1.0, plafond / np.maximum(crete, 1e-9))
    return uniform_filter1d(minimum_filter1d(g, size=int(0.02 * sr)), size=int(0.01 * sr))


def mixer(spec, sons: dict, dossier: Path) -> dict:
    sr, bande = wavfile.read(PROJET / spec["bande_son"])
    bande = bande.astype(np.float32) / 32768.0
    if bande.ndim == 1:
        bande = np.stack([bande, bande], 1)
    n = len(bande)
    hop = int(PAS * sr)
    voix = np.zeros(n, np.float32)
    hp = butter(2, 70, btype="high", fs=sr, output="sos")
    b_pr, a_pr = presence(sr)
    rapport, srt = [], []
    for s in spec["segments"]:
        x, mots, sr_v = sons[s["id"]]
        y = sosfilt(hp, resample_poly(x, sr, sr_v))
        y = lfilter(b_pr, a_pr, y).astype(np.float32)
        fi, fo = int(0.005 * sr), int(0.010 * sr)  # fondus d'entrée / sortie
        y[:fi] *= np.linspace(0, 1, fi)
        y[-fo:] *= np.linspace(1, 0, fo)
        i0 = int(round(s["debut"] * sr))
        y = y[: max(0, n - i0)]
        voix[i0:i0 + len(y)] += y
        duree = len(x) / sr_v
        fin = s["debut"] + duree - 0.25  # fin de la parole (chaque fichier finit par 0,25 s de silence)
        rapport.append({"id": s["id"], "debut": s["debut"], "fin": round(fin, 2), "fin_max": s.get("fin_max"),
                        "duree": round(duree, 2), "lenteur": s["lenteur"], "texte": s["texte"],
                        "depasse": bool(s.get("fin_max") and fin > s["fin_max"] + 1e-3),
                        "mots": [{"mot": w, "t": round(s["debut"] + t, 2)} for w, t in mots]})
    # nivellement de la voix : les syllabes faibles (fins de phrase) remontent jusqu'à +6 dB, les fortes baissent jusqu'à -4 dB
    # (niveau mesuré sous 4 kHz : les « s » ne sont pas remontés)
    lv = niveaux(sosfilt(butter(4, 4000, fs=sr, output="sos"), voix), hop)
    actif = lv > -45
    cible = float(np.median(lv[actif]))
    gdb = np.where(actif, np.clip(cible - lv, -4.0, 6.0), 0.0)
    gdb = -suivi(-gdb, PAS, 0.03, 0.15)  # baisse rapide (30 ms), remontée douce (150 ms)
    voix *= (10 ** (lisser_vers(gdb, hop, n) / 20)).astype(np.float32)
    # niveau des passages parlés, puis limiteur rapide sur la voix seule
    lv = niveaux(voix, hop)
    parle = lv > -45
    voix *= 10 ** ((VOIX_RMS_DB - 10 * np.log10((10 ** (lv[parle] / 10)).mean())) / 20)
    voix *= limiter(voix, PLAFOND_VOIX, sr).astype(np.float32)
    lv = niveaux(voix, hop)
    nf = len(lv)
    # ducking : profondeur fixe par phrase (8 dB, plus sous la râpe ou le mixeur), anticipée de 0,10 s ;
    # maintenue 0,25 s dans les petites pauses À L'INTÉRIEUR d'une phrase seulement : après le dernier mot,
    # la bande remonte vite (0,10 s) pour que les dings et transitions entre étapes gardent leur niveau
    act = np.clip((lv + 50) / 10, 0, 1)
    centre = maximum_filter1d(act, size=35)                         # fenêtre [i-17, i+17]
    tenu = np.concatenate([np.full(7, centre[0]), centre[:-7]])     # -> fenêtre [i-24, i+10]
    avance = maximum_filter1d(act, size=11, origin=-5)              # fenêtre [i, i+10]
    profondeur = np.full(nf, DUCK_DB)
    dans_phrase = np.zeros(nf, bool)
    for s in spec["segments"]:
        x_s, mots_s, sr_s = sons[s["id"]]
        a = int((s["debut"] - 0.3) / PAS)
        b = int((s["debut"] + len(x_s) / sr_s + 0.3) / PAS)
        profondeur[max(0, a):min(nf, b)] = float(s.get("duck", DUCK_DB))
        fin_parole = s["debut"] + len(x_s) / sr_s - 0.25
        dans_phrase[max(0, int(s["debut"] / PAS)):min(nf, int((fin_parole + 0.05) / PAS))] = True
    for z in spec.get("zones", []):  # allègements locaux (ex. laisser passer un bruitage marquant)
        profondeur[max(0, int(z["de"] / PAS)):min(nf, int(z["a"] / PAS))] = float(z["duck"])
    act = np.where(dans_phrase, tenu, avance)
    duck = suivi(act * profondeur, PAS, 0.04, np.where(dans_phrase, 0.25, 0.10))
    gain = 10 ** (-lisser_vers(duck, hop, n) / 20)
    mix = bande * gain[:, None] + voix[:, None]
    # limiteur final de sécurité
    g = limiter(mix, PLAFOND, sr)
    mix *= g[:, None]
    voix *= g.astype(np.float32)  # voix.wav = la voix telle qu'elle est réellement mixée
    # mesures
    def db(v):
        return round(float(20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-12)), 1)
    m = np.zeros(n, bool)
    m[: nf * hop] = parle.repeat(hop)
    mesures = {"voix_rms_db": db(voix[m]), "bande_sous_voix_rms_db": db((bande * gain[:, None])[m]),
               "bande_hors_voix_rms_db": db(bande[~m]), "crete_finale": round(float(np.abs(mix).max()), 3),
               "reduction_limiteur_db": round(float(20 * np.log10(g.min())), 1)}
    wavfile.write(dossier / "voix.wav", sr, (np.clip(voix, -1, 1) * 32767).astype(np.int16))
    wavfile.write(dossier / "mix.wav", sr, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
    # sous-titres mot à mot regroupés par phrase
    for k, r in enumerate(rapport, 1):
        srt.append(f"{k}\n{_t(r['debut'])} --> {_t(r['fin'] - 0.2)}\n{r['texte']}\n")
    (dossier / "sous_titres.srt").write_text("\n".join(srt), encoding="utf-8")
    return {"segments": rapport, "mesures": mesures}


def _t(s: float) -> str:
    ms = int(round(max(0.0, s) * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def main():
    spec = charger_spec()
    dossier = PROJET / "out" / Path(spec["sortie"]).stem
    (dossier / "segments").mkdir(parents=True, exist_ok=True)
    sons = generer_segments(spec, dossier)
    rapport = mixer(spec, sons, dossier)
    (dossier / "rapport.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=1), encoding="utf-8")
    sortie = PROJET / spec["sortie"]
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(PROJET / spec["video"]), "-i", str(dossier / "mix.wav"),
                    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-movflags", "+faststart", "-shortest", str(sortie)], check=True)
    for r in rapport["segments"]:
        alerte = "  <-- DÉPASSE" if r["depasse"] else ""
        print(f"{r['id']:<3} {r['debut']:5.2f} → {r['fin']:5.2f} s (max {r['fin_max']}){alerte}  {r['texte']}")
    print("niveaux :", rapport["mesures"])
    print("vidéo :", sortie)


if __name__ == "__main__":
    main()
