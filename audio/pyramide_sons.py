"""Bibliothèque sonore + musique de la vidéo « la Grande Pyramide » (série CHANTIERS, ≈ 42 s).

Tout est synthétisé localement (numpy/scipy), de façon déterministe (mêmes graines -> mêmes sons) : aucun fichier
téléchargé, aucun service en ligne. Savoir-faire repris de audio/barrage_sons.py (outils, instruments, mesures),
recopié ici pour que le script soit autonome.

Relancer (depuis la racine du projet) :
    python audio/pyramide_sons.py                       # tout (bruitages + musique + contrôles)
    python audio/pyramide_sons.py --sans-musique        # bruitages seulement (la musique existante est gardée)
    python audio/pyramide_sons.py --seulement musique   # ne refait QUE la musique (après un changement de minutage)
    python audio/pyramide_sons.py --seulement toc_a,ho_hisse   # ne refait que ces sons (+ catalogue + contrôles)
    python audio/pyramide_sons.py --cache               # minutage du dernier passage (pas d'esbuild)

Sorties :
  - public/blocs/pyramide/son/*.wav (48 kHz, 16 bits, stéréo ; crête des bruitages à -1 dBFS : le niveau se règle
    au mixage avec gain_db_conseille) ;
  - src/blocs/pyramide/sons.json : { "nom": { fichier, duree_s, description, plans, ... } } + clé "_musique"
    (tempo, temps forts en secondes et en images, sections, pistes séparées, coupure conseillée) ;
  - contrôles : out/blocs/pyramide/son_controle/ (planches forme d'onde + spectrogramme, loudness ffmpeg ebur128).

Le minutage vient de audio/pyramide_cues.ts (esbuild + node) : les sons qui en dépendent (musique, toc_accelere,
riser_arete, vague_ravalement) sont recalculés à chaque lancement.

La musique suit aussi les repères sonores des chapitres (CUES_Cn) quand ils existent :
  - S01-S02 : les temps forts tombent sur les repères toc_a / toc_b / toc_c (sinon sur « posé », « 10 », « jour, »,
    « jours. ») ;
  - S04 : le grand accord tombe sur le repère toc_final (sinon sur « millions ») ;
  - S11 : le sommet de la montée (= coupure conseillée) tombe sur le repère vent_seul (sinon sur la fin de
    « montaient ? »).
Après un changement de minutage ou de repères : python audio/pyramide_sons.py --seulement musique

Contrôle « téléphone » : tout a été équilibré en mesurant aussi la sonie après un passe-haut à 300 Hz (un
haut-parleur de téléphone ne restitue rien en dessous) : le « toc » garde un « poc » médium, les peaux graves sont
doublées d'un tambour de bois, la basse a des harmoniques.
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, fftconvolve, iirpeak, istft, lfilter, resample_poly, sosfilt, stft

ICI = Path(__file__).resolve().parent
PROJET = ICI.parent
PYRAMIDE = PROJET / "src" / "blocs" / "pyramide"
PUBLIC = PROJET / "public"
DOSSIER_SON = PUBLIC / "blocs" / "pyramide" / "son"
REL_SON = "blocs/pyramide/son"
CONTROLE = PROJET / "out" / "blocs" / "pyramide" / "son_controle"
TMP = PROJET / "out" / "blocs" / "pyramide" / "mix_tmp"

SR = 48000
FPS = 30


# =====================================================================================================
# 1. Minutage (audio/pyramide_cues.ts -> JSON)
# =====================================================================================================
def extraire_minutage(cache: bool) -> dict:
    """Compile audio/pyramide_cues.ts (esbuild), l'exécute (node) et lit le JSON entre marqueurs. Le bundle porte
    un nom à part (cues_sons.cjs) pour ne pas écraser celui du mixage, qui peut tourner en même temps."""
    TMP.mkdir(parents=True, exist_ok=True)
    fichier_cache = TMP / "cues_sons.json"
    if cache and fichier_cache.exists():
        return json.loads(fichier_cache.read_text(encoding="utf-8"))
    bundle = TMP / "cues_sons.cjs"
    npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
    cmd = [npx, "esbuild", str(ICI / "pyramide_cues.ts"), "--bundle", "--platform=node", "--format=cjs",
           f"--outfile={bundle}", "--log-level=error"]
    cmd += [f"--loader:.{e}=dataurl" for e in ("png", "jpg", "jpeg", "svg", "wav", "mp3", "woff", "woff2", "ttf")]
    try:
        r = subprocess.run(cmd, cwd=PROJET, capture_output=True, text=True, encoding="utf-8", errors="replace",
                           timeout=300)
        if r.returncode != 0:
            raise RuntimeError("esbuild a échoué : " + (r.stderr or r.stdout)[-1200:])
        r = subprocess.run(["node", str(bundle)], cwd=PROJET, capture_output=True, text=True, encoding="utf-8",
                           errors="replace", timeout=300)
        m = re.search(r"@@JSON_DEBUT@@(.*?)@@JSON_FIN@@", r.stdout, re.S)
        if not m:
            raise RuntimeError("node n'a pas imprimé le JSON : " + (r.stderr or r.stdout)[-1200:])
        data = json.loads(m.group(1))
        fichier_cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        return data
    except Exception as e:  # repli : dernier minutage valide
        if fichier_cache.exists():
            print(f"!! minutage : extraction impossible ({str(e)[:300]}) -> repli sur {fichier_cache.name}")
            return json.loads(fichier_cache.read_text(encoding="utf-8"))
        raise


def _nu(mot: str) -> str:
    return re.sub(r"[^0-9a-zàâäçéèêëîïôöùûü,]", "", mot.lower())


class Minutage:
    """Accès au minutage en SECONDES (image / fps)."""

    def __init__(self, d: dict):
        self.d = d
        self.fps = d["fps"]
        self.duree = d["duration"] / self.fps
        self.voix = {v["id"]: v for v in d["voix"]}
        self.plans = {s["id"]: s for s in d["shots"]}
        self.cues = d.get("cues", [])

    def mot(self, ligne: str, fragment: str, occ: int = 0, fin: bool = False, exact: bool = False) -> float:
        """Début (ou fin) du mot affiché qui contient `fragment` (ou qui lui est égal, ponctuation ôtée)."""
        cible, vu = fragment.lower(), 0
        for m in self.voix[ligne]["mots"]:
            ok = _nu(m["mot"]).strip(",") == _nu(cible).strip(",") if exact else cible in m["mot"].lower()
            if ok:
                if vu == occ:
                    return (m["fin"] if fin else m["image"]) / self.fps
                vu += 1
        raise KeyError(f"mot « {fragment} » (occurrence {occ}) introuvable dans {ligne}")

    def plan(self, pid: str):
        s = self.plans[pid]
        return s["from"] / self.fps, s["to"] / self.fps

    def repere(self, cue_id: str, defaut: float | None = None) -> float | None:
        """Instant (s) d'un repère sonore exporté par un chapitre (CUES_Cn), ou `defaut` s'il n'existe pas."""
        for c in self.cues:
            if c.get("id") == cue_id:
                return c["image"] / self.fps
        return defaut

    def ding_s03(self) -> float:
        """Instant du « 20 ANS » de S03 (repère c2_ding : depuis le tour 2 il claque dans la virgule avant « selon »,
        plus sur « tradition ») : fin de l'accelerando, accord ouvert de la musique."""
        return self.repere("c2_ding", self.mot("L03", "tradition"))

    def cue(self, pid: str, sons: tuple):
        """Instant (s) du premier repère de chapitre du plan `pid` dont le son est dans `sons`, ou None."""
        a, b = self.plans[pid]["from"], self.plans[pid]["to"]
        ts = sorted(c["image"] / self.fps for c in self.cues if c.get("son") in sons and a <= c["image"] < b)
        return ts[0] if ts else None

    def pulsation(self):
        """Les quatre « toc » de S01-S02 et le pas de la pulsation qui s'en déduit : (instants, source, pas en s).
        Les repères toc_a / toc_b / toc_c des chapitres priment sur les mots de la voix."""
        tocs = [self.mot("L01", "posé"), self.mot("L02", "10"), self.mot("L02", "jour", 0), self.mot("L02", "jour", 1)]
        source = "mots (« posé », « 10 », « jour, », « jours. »)"
        c1, c2 = self.tocs_des_cues("S01"), self.tocs_des_cues("S02")
        if len(c1) >= 1 and len(c2) >= 3:
            tocs = [c1[0]] + c2[:3]
            source = "repères des chapitres (CUES_C1 : toc_a / toc_b / toc_c)"
        ecart = tocs[2] - tocs[1]
        pas = float(np.clip(ecart / max(1, round(ecart / 0.5)), 0.38, 0.66))      # ≈ 0,5 s
        return tocs, source, pas

    def grand_accord(self):
        """Instant du grand accord de S04 : le repère « toc_final » du chapitre s'il existe (le compteur se bloque
        là), sinon le mot « millions ». Renvoie (instant, source)."""
        t = self.cue("S04", ("toc_final",))
        a, b = self.plan("S04")
        if t is not None and a + 0.8 < t < b - 0.2:
            return t, "repère toc_final de CUES_C2"
        return self.mot("L04", "millions"), "mot « millions »"

    def montee(self):
        """Montée de S11 : (début, sommet, source). Début = mot « Comment ». Sommet = le repère « vent_seul » du
        chapitre s'il existe (c'est là que la musique se coupe), sinon la fin de « montaient ? »."""
        t_com = self.mot("L11", "Comment")
        t_on2 = self.mot("L11", "On", 1, exact=True)
        fin_plan = self.plans["S11"]["to"] / self.fps
        t = self.cue("S11", ("vent_seul",))
        if t is not None:
            return t_com, float(np.clip(t, t_com + 0.6, fin_plan - 0.3)), "repère vent_seul de CUES_C5"
        t_fin = self.mot("L11", "montaient", fin=True)
        return t_com, float(np.clip((t_fin + t_on2) / 2, t_com + 0.6, t_on2)), "fin du mot « montaient ? »"

    def tocs_des_cues(self, pid: str):
        """Images des « toc » posés par le chapitre dans ce plan (repères dont le son est une prise du leitmotiv)."""
        a, b = self.plans[pid]["from"], self.plans[pid]["to"]
        return sorted(c["image"] / self.fps for c in self.cues
                      if c.get("son") in ("toc_a", "toc_b", "toc_c") and a <= c["image"] < b)


# =====================================================================================================
# 2. Outils de synthèse (repris de barrage_sons.py)
# =====================================================================================================
def tt(d: float) -> np.ndarray:
    return np.arange(int(round(d * SR))) / SR


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, min(hi, SR / 2 - 200)], btype="band", fs=SR, output="sos"), x, axis=0)


def lp(x, f, o=2):
    return sosfilt(butter(o, min(f, SR / 2 - 200), btype="low", fs=SR, output="sos"), x, axis=0)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x, axis=0)


def reso(x, f, q):
    """Résonance étroite (mode propre d'un objet, formant d'une voix)."""
    b, a = iirpeak(min(f, SR / 2 - 100), q, fs=SR)
    return lfilter(b, a, x)


def nrm(x):
    m = np.abs(x).max()
    return x / m if m > 0 else x


def fondu(x, a=0.002, r=0.02):
    x = np.array(x, dtype=np.float64, copy=True)
    n = len(x)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        x[:na] *= np.linspace(0, 1, na) if x.ndim == 1 else np.linspace(0, 1, na)[:, None]
    if nr:
        x[-nr:] *= np.linspace(1, 0, nr) if x.ndim == 1 else np.linspace(1, 0, nr)[:, None]
    return x


def env_exp(t, attaque, tau):
    return (1 - np.exp(-t / max(attaque, 1e-5))) * np.exp(-t / tau)


def poser(buf, snd, t0, g=1.0):
    """Ajoute un son (mono ou stéréo) dans un tampon de même nature à t0 secondes (t0 peut être < 0)."""
    i = int(round(t0 * SR))
    if i < 0:
        snd, i = snd[-i:], 0
    if i >= len(buf):
        return
    s = snd[: len(buf) - i] * g
    buf[i:i + len(s)] += s


def pan_g(pan):
    a = (pan + 1) * np.pi / 4
    return np.cos(a), np.sin(a)


def poser_st(L, R, snd, t0, g=1.0, pan=0.0):
    gl, gr = pan_g(pan)
    poser(L, snd, t0, g * gl)
    poser(R, snd, t0, g * gr)


def bruit_forme(d, gain, graine, nper=2048):
    """Bruit blanc sculpté dans le temps et en fréquence par STFT : gain(t[1,T], f[F,1]) -> matrice F×T."""
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    x = r.standard_normal(n + nper)
    f, t, Z = stft(x, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    G = gain(t[None, :], np.maximum(f[:, None], 1.0))
    _, y = istft(Z * G, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    return y[:n]


def lent(d, vitesse, graine):
    """Courbe aléatoire lente et lisse entre 0 et 1 (rafales, houle) : `vitesse` = variations par seconde."""
    r = np.random.default_rng(graine)
    k = max(4, int(d * vitesse) + 3)
    pts = r.random(k)
    x = np.interp(np.linspace(0, k - 1, int(round(d * SR))), np.arange(k), pts)
    return uniform_filter1d(x, size=max(1, int(SR / max(vitesse, 0.1) * 0.5)))


def balayage_reso(src, fcs, q, nb=80):
    """Filtre résonant dont la fréquence suit la courbe fcs (par blocs, lissé)."""
    out = np.zeros(len(src))
    for b in np.array_split(np.arange(len(src)), nb):
        if not len(b):
            continue
        bb, aa = iirpeak(float(np.clip(fcs[b[0]], 30, SR / 2 - 200)), q, fs=SR)
        out[b] = lfilter(bb, aa, src[b])
    return uniform_filter1d(out, 3)


def ir_salle(rt=1.6, f_amorti=4500.0, predelai=0.018, graine=1, precoces=True, largeur=1.0):
    """Réponse impulsionnelle stéréo synthétique : réflexions précoces éparses + queue diffuse dont les aigus
    s'éteignent plus vite que les graves, graves < 90 Hz allégés. Énergie normalisée."""
    d = rt * 1.25 + predelai
    n = int(round(d * SR))
    r = np.random.default_rng(graine)
    ir = np.zeros((n, 2))
    for c in range(2):
        def g(t, f, c=c):
            rt_f = rt / (1 + (f / f_amorti) ** 1.1) + 0.05
            entree = np.clip((t - predelai) / 0.025, 0, 1) ** 1.5
            grave = 1 / np.sqrt(1 + (90 / f) ** 4)
            return np.exp(-6.9 * np.maximum(t - predelai, 0) / rt_f) * entree * grave
        ir[:, c] = bruit_forme(d, g, graine * 10 + c, nper=1024)[:n]
        if precoces:
            for k in range(9):
                tk = predelai * 0.4 + r.uniform(0.003, 0.055)
                a = 1.6 * np.exp(-tk / 0.04) * r.choice([-1, 1]) * r.uniform(0.4, 1.0)
                ir[int(tk * SR), c] += a
    ir[:, 0], ir[:, 1] = lp(ir[:, 0], 9000), lp(ir[:, 1], 9000)
    m = ir.mean(1, keepdims=True)
    ir = m + (ir - m) * largeur
    ir /= np.sqrt((ir ** 2).sum(0)).max() + 1e-12
    return ir


def reverb(x, ir, humide=0.25):
    """x mono ou stéréo -> stéréo (n + queue, 2)."""
    if x.ndim == 1:
        wet = np.stack([fftconvolve(x, ir[:, 0]), fftconvolve(x, ir[:, 1])], 1)
        sec = np.zeros_like(wet)
        sec[: len(x)] = x[:, None]
    else:
        wet = np.stack([fftconvolve(x[:, 0], ir[:, 0]), fftconvolve(x[:, 1], ir[:, 1])], 1)
        sec = np.zeros_like(wet)
        sec[: len(x)] = x
    return sec * (1 - humide) + wet * humide


def st(L, R):
    return np.stack([L, R], 1)


def mono_st(x, pan=0.0):
    gl, gr = pan_g(pan)
    return np.stack([x * gl, x * gr], 1)


def boucler(x, xf=0.6):
    """x a été généré avec `xf` secondes de plus que la durée voulue : la suite est fondue dans le début à
    puissance constante -> la fin enchaîne sans couture sur le début (boucle parfaite)."""
    n = len(x) - int(xf * SR)
    nx = int(xf * SR)
    y = np.array(x[:n], copy=True)
    a = np.linspace(0, np.pi / 2, nx)
    fi, fo = np.sin(a), np.cos(a)
    if x.ndim == 2:
        fi, fo = fi[:, None], fo[:, None]
    y[:nx] = x[:nx] * fi + x[n:n + nx] * fo
    return y


def clic_bois(r, f1, f2, tau=0.02, dur=0.08):
    """Petit choc de bois : impulsion très courte excitant deux modes."""
    m = np.pad(r.standard_normal(int(0.0008 * SR)) * np.hanning(int(0.0008 * SR)), (0, int(dur * SR)))
    t = tt(len(m) / SR)
    x = reso(m, f1, 6) * np.exp(-t / tau) + 0.6 * reso(m, f2, 9) * np.exp(-t / (tau * 0.5))
    return x * 3


def goutte(r, f0, tau=0.008, monte=1.4, d=0.04):
    """« Plic » de goutte / bulle de Minnaert : sinus dont la fréquence monte."""
    t = tt(d)
    f = f0 * (1 + monte * t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.0008, tau)


def ecrire_wav(chemin: Path, x: np.ndarray, crete_db=-1.0, gain=None):
    """16 bits avec tramage TPDF. Sans `gain` : crête normalisée à `crete_db` dBFS. Renvoie le gain appliqué."""
    x = np.asarray(x, dtype=np.float64)
    if gain is None:
        x = x - x.mean(0)
        crete = max(np.abs(x).max(), np.abs(resample_poly(x, 4, 1, axis=0)).max())   # crête VRAIE (entre échantillons)
        gain = 10 ** (crete_db / 20) / (crete + 1e-12)
    x = x * gain
    chemin.parent.mkdir(parents=True, exist_ok=True)
    d = np.random.default_rng(0).triangular(-1, 0, 1, x.shape) / 32768
    wavfile.write(chemin, SR, np.clip(np.round((x + d) * 32767), -32768, 32767).astype(np.int16))
    return gain


def modes_amortis(r, t, modes, glisse=0.0, flou=0.4):
    """Somme de modes propres amortis [(f, amplitude, tau)], phases aléatoires, fréquence qui retombe un peu
    après le choc (`glisse`), doublés d'une bande de bruit de même enveloppe (`flou`) : un choc, pas une note."""
    y = np.zeros(len(t))
    for f, a, tau in modes:
        f = f * (1 + 0.012 * r.standard_normal())
        fi = f * (1 + glisse * np.exp(-t / 0.02))
        y += a * np.sin(2 * np.pi * np.cumsum(fi) / SR + r.random() * 6.283) * env_exp(t, 0.0012, tau)
        if flou:
            y += a * flou * nrm(bp(r.standard_normal(len(t)), f * 0.72, f * 1.38)) * env_exp(t, 0.001, tau * 0.7)
    return y


def grain(r, n, seuil, f_lisse):
    """Enveloppe granuleuse aléatoire (0..1) : hache un bruit en grains (gravier, sable, fibres)."""
    g = lp((r.random(n) > seuil).astype(float), f_lisse)
    return np.clip(g / (np.abs(g).max() + 1e-9), 0, None)


IRS = {}


def irs():
    """Acoustiques : plein air sur le plateau (sec, court), fosse de la carrière (parois proches), lointain
    (sombre, diffus), studio du labo (mat)."""
    if not IRS:
        IRS["air"] = ir_salle(rt=0.55, f_amorti=2400, predelai=0.03, graine=41, precoces=False)
        IRS["fosse"] = ir_salle(rt=0.85, f_amorti=3000, predelai=0.012, graine=42, precoces=True)
        IRS["loin"] = ir_salle(rt=1.5, f_amorti=1500, predelai=0.05, graine=43, precoces=False)
        IRS["studio"] = ir_salle(rt=0.28, f_amorti=5000, predelai=0.004, graine=44, precoces=True)
        IRS["salle"] = ir_salle(rt=1.6, f_amorti=4200, predelai=0.02, graine=45, largeur=1.0)
    return IRS


# =====================================================================================================
# 3. LE LEITMOTIV : le « toc » du bloc de pierre qui se cale
# =====================================================================================================
def toc(graine, taille=1.0, poussiere=1.0, d=1.15, humide=0.12, calage=True, sub_g=0.8, gravats=0, telephone=False):
    """Bloc de calcaire de 2 à 3 tonnes qui descend de la hauteur des patins et se cale dans son logement.
    Couches : contact pierre contre pierre (clac bref, mat), corps (modes graves très amortis, 120-700 Hz : ce
    qu'on entend sur un téléphone), coup sourd dans le sol (48-90 Hz), second contact 30-45 ms après (le bloc
    vient buter contre son voisin : c'est ce qui dit « calé »), gravier écrasé, grondement, souffle de poussière
    en stéréo. `taille` > 1 = plus gros, plus grave, plus long. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(graine)
    n = int(round(d * SR))
    t = tt(d)
    k = taille ** -0.45

    def b():
        return r.standard_normal(n)

    corps = nrm(modes_amortis(r, t, [(118 * k, 1.0, 0.11 * taille), (187 * k, 0.85, 0.085 * taille),
                                     (296 * k, 0.8, 0.06), (438 * k, 0.62, 0.044), (655 * k, 0.42, 0.03),
                                     (990 * k, 0.24, 0.018)], glisse=0.05))
    # le « poc » : bouffée large bande 180-1100 Hz, très courte. C'est elle qu'un haut-parleur de téléphone
    # restitue (il ne descend pas sous 250 Hz) : sans elle le leitmotiv n'existe qu'au casque.
    # (tour 2) `telephone` = la version du LEITMOTIV (toc_a / toc_b / toc_c) : 80 à 85 % de son énergie était sous 300 Hz,
    # il sortait 4 à 6 dB sous les chocs secondaires sur un haut-parleur de téléphone. Le « poc » monte dans le médium
    # (350-1600 Hz) et dure presque deux fois plus, le clac de pierre sonne trois fois plus longtemps, le grave recule.
    if telephone:
        cogne = nrm(bp(b(), 350 * k, 1600 * k) * env_exp(t, 0.0006, 0.045 * taille ** 0.5))
    else:
        cogne = nrm(bp(b(), 180 * k, 1100 * k) * env_exp(t, 0.0006, 0.024 * taille ** 0.5))
    contact = nrm(lp(bp(b(), 450, 4200), 3400) * env_exp(t, 0.0004, 0.0045))
    dc = (0.020, 0.014, 0.009) if telephone else (0.007, 0.005, 0.0035)
    clac = nrm(modes_amortis(r, t, [(1450 * k, 1.0, dc[0]), (2300 * k, 0.7, dc[1]), (3350 * k, 0.4, dc[2])],
                             flou=0.8))
    f = (48 + 40 * np.exp(-t / 0.035)) * k
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(t, 0.002, 0.12 * taille)
    gravier = nrm(bp(b(), 900, 5200) * grain(r, n, 0.78, 450) * env_exp(np.maximum(t - 0.006, 0), 0.004, 0.05)
                  * (t > 0.006))
    grond = nrm(lp(b(), 105, 4) * env_exp(t, 0.01, 0.2 * taille))
    # le grave passe par une saturation douce : ses harmoniques (2f, 3f...) font « entendre » le poids même sur
    # un petit haut-parleur, et la crête n'est plus mangée par le seul infra-grave
    grave = 1.0 * corps + 0.5 * sub_g * sub + 0.25 * grond
    grave = np.tanh(2.2 * grave / (np.abs(grave).max() + 1e-9)) / np.tanh(2.2)
    if telephone:
        x = 0.6 * grave + 1.3 * cogne + 1.0 * contact + 0.8 * clac + 0.35 * gravier
    else:
        x = 0.9 * grave + 1.0 * cogne + 0.65 * contact + 0.42 * clac + 0.28 * gravier
    if calage:
        dt = r.uniform(0.03, 0.045)
        c2 = nrm(modes_amortis(r, t, [(230 * k, 1.0, 0.05), (370 * k, 0.8, 0.036), (590 * k, 0.5, 0.022),
                                      (1700 * k, 0.3, 0.006)], flou=0.6))
        co2 = nrm(lp(bp(b(), 600, 3800), 3000) * env_exp(t, 0.0004, 0.004))
        poser(x, 0.42 * c2 + 0.26 * co2, dt)
    # saturation douce de l'ensemble : l'attaque s'épaissit et le « toc » gagne 2 à 3 dB de sonie à crête égale
    x = np.tanh(1.7 * nrm(x)) / np.tanh(1.7)
    y = mono_st(x)
    if poussiere > 0:
        def gp(tm, fr):
            e = np.clip(tm / 0.05, 0, 1) ** 1.3 * np.exp(-np.maximum(tm - 0.05, 0) / (0.22 * poussiere + 0.05))
            return e * np.exp(-0.5 * (np.log2(fr / 2600) / 1.15) ** 2)
        pL, pR = bruit_forme(d, gp, graine * 7 + 1), bruit_forme(d, gp, graine * 7 + 2)
        pn = max(np.abs(pL).max(), np.abs(pR).max()) + 1e-9
        y[:, 0] += pL / pn * 0.1 * min(poussiere, 1.6)
        y[:, 1] += pR / pn * 0.1 * min(poussiere, 1.6)
    for j in range(gravats):  # petits cailloux qui roulent après le choc
        tg = 0.12 + r.exponential(0.22)
        if tg > d - 0.2:
            continue
        te = tt(0.05)
        c = modes_amortis(r, te, [(r.uniform(1800, 4200), 1.0, 0.004), (r.uniform(900, 1600), 0.6, 0.006)], flou=0.7)
        poser(y, mono_st(nrm(c), r.uniform(-0.6, 0.6)), tg, r.uniform(0.04, 0.12) * np.exp(-tg / 0.5))
    y = reverb(y, I["air"], humide)[:n]
    return fondu(y, 0.0003, min(0.12, d * 0.3))


def s_toc_final():
    """Gros « toc » du compteur qui se bloque : deux couches (le bloc + un coup très grave), longue poussière,
    gravats qui roulent, queue de plein air."""
    y = toc(905, taille=1.75, poussiere=1.9, d=2.3, humide=0.2, sub_g=1.0, gravats=9)
    t = tt(2.3)
    r = np.random.default_rng(906)
    boum = np.sin(2 * np.pi * np.cumsum(36 + 34 * np.exp(-t / 0.05)) / SR) * env_exp(t, 0.003, 0.32)
    boum += 0.6 * nrm(modes_amortis(r, t, [(74, 1.0, 0.2), (112, 0.8, 0.14), (168, 0.6, 0.1), (252, 0.4, 0.07)],
                                    flou=0.3))
    boum = np.tanh(2.0 * nrm(boum)) / np.tanh(2.0)      # harmoniques : le « boum » reste lisible sans caisson
    # un second « poc » large (250-1400 Hz) : la masse qui s'arrête, pour les petits haut-parleurs
    poc = nrm(bp(r.standard_normal(len(t)), 250, 1400) * env_exp(t, 0.0008, 0.04))
    y = nrm(y) + mono_st(boum) * 0.3 + mono_st(poc) * 0.5
    return fondu(y, 0.0003, 0.3)


def temps_acceleres(t0, t1, premier, plancher=0.062, part_roulement=0.2):
    """Instants d'un accelerando qui finit en roulement, entre t0 et t1 : les intervalles raccourcissent en
    progression géométrique, du `premier` intervalle (s) jusqu'à `plancher`, puis un roulement régulier (un coup
    tous les `plancher` environ, au moins 5 coups) occupe la dernière partie (`part_roulement` de la durée).
    La base est lente, le haut file : même allure que la loi de montée de la pyramide (hauteur = 1 - (1-t)^(1/3)),
    mais avec un vrai roulement audible à la fin. Le dernier coup tombe un `plancher` AVANT t1 : t1 est l'arrivée
    (ding, accord), posée à part."""
    T = t1 - t0
    R = float(np.clip(part_roulement * T, 5 * plancher, 0.5 * T))
    G = T - R
    premier = float(np.clip(premier, plancher * 1.5, G / 3))
    rho = plancher / premier
    q0 = 1 - premier * (1 - rho) / G
    nb = max(3, int(round(np.log(rho) / np.log(min(max(q0, 0.2), 0.98)))))
    lo, hi = 0.05, 0.9999                                   # q tel que les nb intervalles remplissent G
    for _ in range(60):
        q = (lo + hi) / 2
        if premier * (1 - q ** nb) / (1 - q) > G:
            hi = q
        else:
            lo = q
    out = [t0]
    for k in range(nb):
        out.append(out[-1] + premier * q ** k)
    nr = max(5, int(round(R / plancher)))
    pas = (t1 - out[-1]) / nr
    for k in range(1, nr):
        out.append(out[nb] + k * pas)
    return out


def s_toc_accelere(duree, premier):
    """Les « toc » de l'accéléré, tout faits : de plus en plus serrés jusqu'au roulement, sur `duree` secondes ;
    le roulement enfle et son dernier coup tombe juste avant la fin, où l'on pose le ding « 20 ANS »."""
    ts = temps_acceleres(0.0, duree, premier)
    n = int(round((duree + 0.5) * SR))
    y = np.zeros((n, 2))
    r = np.random.default_rng(930)
    prises = [toc(931 + i, taille=0.55 + 0.04 * i, poussiere=0.25, d=0.32, humide=0.06, calage=False, sub_g=0.35)
              for i in range(4)]
    legers = [toc(941 + i, taille=0.42 + 0.03 * i, poussiere=0.15, d=0.2, humide=0.04, calage=False, sub_g=0.2)
              for i in range(4)]
    ecarts = np.diff(ts + [duree])
    i_roul = int(np.argmax(ecarts < ecarts.min() * 1.15))     # premier coup du roulement
    for i, tk in enumerate(ts):
        if i < i_roul:                                        # l'accelerando : chaque coup un peu plus léger
            p = i / max(1, i_roul)
            g = (0.95 - 0.35 * p) * (0.9 + 0.1 * r.random())
            s = prises[int(r.integers(4))]
        else:                                                 # le roulement : coups courts, qui enflent
            p = (i - i_roul) / max(1, len(ts) - 1 - i_roul)
            g = (0.42 + 0.33 * p) * (0.9 + 0.1 * r.random())
            s = legers[i % 4]
        gl, gr = pan_g(float(np.clip(-0.35 + 0.7 * r.random(), -1, 1)))
        poser(y, s * np.array([gl, gr]) * 1.414, tk, g)
    return fondu(y, 0.0003, 0.2), [round(x, 3) for x in ts]


# =====================================================================================================
# 4. LE CHANTIER
# =====================================================================================================
def raclement(r, n, env, bande=(180, 3200), seuil=0.72, f_grain=380, grave=0.5, crisse=0.25):
    """Frottement lourd collé-glissé sur la roche sablée : bruit de bande haché en grains, grondement de la masse
    qui avance, crissement du sable écrasé."""
    x = nrm(bp(r.standard_normal(n), *bande) * grain(r, n, seuil, f_grain))
    gr = nrm(lp(r.standard_normal(n), 140, 4)) * grave
    cr = nrm(bp(r.standard_normal(n), 2600, 7500) * grain(r, n, 0.9, 900)) * crisse
    return (x + gr + cr) * env


def grincement(r, d, rate0, rate1, modes=((190, 8, 1.0), (430, 9, 0.7), (960, 7, 0.4), (1700, 6, 0.2))):
    """Grincement de bois sous tension (frottement collé-glissé) : train d'impulsions irrégulier dont la cadence
    varie, filtré par les modes de la pièce de bois."""
    t = tt(d)
    rate = rate0 + (rate1 - rate0) * (t / d) + 6 * (lent(d, 3, int(r.integers(1000))) - 0.5)
    rate = rate * (1 + 0.45 * nrm(lp(r.standard_normal(len(t)), 45)))   # collé-glissé irrégulier : pas une crécelle
    ph = np.cumsum(np.clip(rate, 4, None)) / SR
    trains = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * (0.35 + 0.65 * r.random(len(t)))
    trains = lp(trains, 2400)                      # impulsions adoucies : on entend le bois qui chante, pas un cliquetis
    x = sum(reso(trains, f, q * 2.6) * a for f, q, a in modes)
    return x * np.sin(np.pi * t / d) ** 0.7


def craquer(r, d, densite, f_lo, f_hi, q=(4, 9), g=1.0):
    """Salve de craquements (fibres ou pierre qui cèdent) : micro-clics résonants très serrés pendant d secondes."""
    x = np.zeros(int((d + 0.05) * SR))
    for k in range(int(densite * d)):
        imp = np.pad(r.standard_normal(int(0.0012 * SR)) * np.hanning(int(0.0012 * SR)), (0, int(0.03 * SR)))
        poser(x, reso(imp, r.uniform(f_lo, f_hi), r.uniform(*q)) * 3, r.uniform(0, d) ** 1.3 / d ** 0.3,
              r.uniform(0.3, 1.0) * g)
    return x


def s_traineau_racle(graine, d0):
    """À-coup du traîneau : les patins de bois chargés raclent la roche sablée pendant d0 s, le bois gémit, puis
    le traîneau se pose (petit coup sourd). Début du mouvement à 0,0 s."""
    I = irs()
    r = np.random.default_rng(graine)
    d = d0 + 0.45
    n = int(round(d * SR))
    t = tt(d)
    env = np.clip(t / 0.045, 0, 1) ** 0.7 * np.clip((d0 - t) / 0.2, 0, 1) ** 1.4
    env *= 0.75 + 0.5 * lent(d, 9, graine + 1)
    x = nrm(raclement(r, n, env))
    gem = np.zeros(n)
    poser(gem, nrm(grincement(r, min(0.3, d0 * 0.7), 26, 48)), 0.02)
    arret = nrm(modes_amortis(r, tt(0.25), [(92, 1.0, 0.06), (150, 0.7, 0.045), (265, 0.4, 0.03)], flou=0.5))
    poser(x, arret, d0 - 0.03, 0.4)
    x = x + 0.22 * gem
    y = mono_st(x)
    def gp(tm, fr):
        return np.clip(tm / 0.1, 0, 1) * np.exp(-np.maximum(tm - d0, 0) / 0.12) * np.exp(-0.5 * (np.log2(fr / 3000) / 1.0) ** 2)
    pL, pR = bruit_forme(d, gp, graine + 5), bruit_forme(d, gp, graine + 6)
    pn = max(np.abs(pL).max(), np.abs(pR).max()) + 1e-9
    y += st(pL, pR) / pn * 0.07
    return fondu(reverb(y, I["air"], 0.1)[:n], 0.002, 0.12)


def s_glisse_bloc():
    """Le bloc glisse du traîneau (pierre sur bois puis sur pierre) : frottement qui enfle et finit PILE au bout
    du fichier (0,42 s) : caler la fin sur le « toc »."""
    r = np.random.default_rng(310)
    d = 0.42
    n = int(round(d * SR))
    t = tt(d)
    env = (t / d) ** 1.6
    x = nrm(raclement(r, n, env, bande=(250, 2600), seuil=0.6, f_grain=500, grave=0.35, crisse=0.15))
    x += 0.25 * nrm(sum(reso(x, f, q) * a for f, q, a in [(240, 6, 1.0), (520, 7, 0.6)]))
    return fondu(mono_st(nrm(x)), 0.004, 0.006)


def s_bois_frotte():
    """Bois qui frotte sur du bois (levier dans son encoche, traîneau vide qu'on dégage) : frottement rêche,
    saccadé, résonances de poutre."""
    I = irs()
    r = np.random.default_rng(320)
    d = 0.85
    n = int(round(d * SR))
    t = tt(d)
    sac = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(38 + 30 * t / d) / SR) ** 2
    env = np.sin(np.pi * np.clip(t / 0.7, 0, 1)) ** 0.8 * sac
    x = nrm(bp(r.standard_normal(n), 450, 3600) * grain(r, n, 0.55, 600)) * env
    x += 0.5 * nrm(sum(reso(x, f, q) * a for f, q, a in [(290, 7, 1.0), (640, 8, 0.7), (1380, 6, 0.4)]))
    return fondu(reverb(nrm(x), I["air"], 0.1)[:n], 0.004, 0.1)


def s_levier_craque():
    """Levier de bois (grosse poutre) qui plie sous le poids : gémissement qui monte (0-0,5 s) puis craquement
    sec des fibres à 0,5 s et petit coup sourd."""
    I = irs()
    r = np.random.default_rng(330)
    d = 1.1
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, nrm(grincement(r, 0.5, 24, 62)) * 0.8, 0.0)
    poser(x, nrm(craquer(r, 0.14, 260, 500, 2800, (3, 7))), 0.5, 1.0)
    tb = tt(0.4)
    sourd = modes_amortis(r, tb, [(105, 1.0, 0.07), (170, 0.7, 0.05), (310, 0.4, 0.03)], glisse=0.1, flou=0.5)
    poser(x, nrm(sourd), 0.51, 0.55)
    poser(x, nrm(craquer(r, 0.25, 40, 900, 3600, (5, 10))), 0.62, 0.3)
    return fondu(reverb(nrm(x), I["fosse"], 0.12)[:n], 0.003, 0.15)


def corde(r, d, f_a, f_b, r0, r1):
    """Un grincement de corde de fibres tendue : collé-glissé lent dont le timbre monte avec la tension, plus le
    râpeux des fibres qui se serrent."""
    t = tt(d)
    n = len(t)
    rate = r0 + (r1 - r0) * (t / d) ** 1.5 + 5 * (lent(d, 4, int(r.integers(1000))) - 0.5)
    rate = rate * (1 + 0.5 * nrm(lp(r.standard_normal(n), 40)))         # fibres qui lâchent une à une, sans régularité
    ph = np.cumsum(np.clip(rate, 3, None)) / SR
    trains = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * (0.3 + 0.7 * r.random(n))
    fc = f_a + (f_b - f_a) * (t / d)
    doux = lp(trains, 3000)                        # résonances longues (Q 32-36) : un grincement tendu, pas une crécelle
    y = balayage_reso(doux, fc, 32, 40) + 0.6 * balayage_reso(doux, fc * 1.93, 36, 40) + 0.3 * reso(doux, 420, 9)
    fibres = bp(r.standard_normal(n), 1500, 6000) * lp(trains, 220)
    return (nrm(y) + 0.35 * nrm(fibres)) * np.sin(np.pi * t / d) ** 0.6


def s_corde_grince(court=False):
    """Corde épaisse qui grince sous la tension : trois grincements (0,0 / 0,5 / 0,95 s) de plus en plus tendus.
    Version courte : un seul grincement (0,45 s)."""
    I = irs()
    r = np.random.default_rng(341 if court else 340)
    if court:
        x = corde(r, 0.45, 620, 980, 24, 70)
        d = 0.6
    else:
        d = 1.6
        x = np.zeros(int(round(d * SR)))
        poser(x, corde(r, 0.42, 520, 760, 18, 46), 0.0, 0.8)
        poser(x, corde(r, 0.36, 640, 900, 24, 58), 0.5, 0.9)
        poser(x, corde(r, 0.5, 700, 1150, 26, 84), 0.95, 1.0)
    n = int(round(d * SR))
    x = np.pad(x, (0, max(0, n - len(x))))[:n]
    return fondu(reverb(nrm(x), I["air"], 0.1)[:n], 0.003, 0.1)


def coup_maillet(r):
    """Maillet de bois (massue) sur ciseau de cuivre qui mord le calcaire tendre : « toc » de bois mat, métal mou
    très amorti (aucun tintement), pierre qui s'effrite, petit coup sourd."""
    d = 0.3
    t = tt(d)
    n = len(t)
    bois = nrm(modes_amortis(r, t, [(520, 1.0, 0.022), (830, 0.7, 0.016), (1340, 0.45, 0.011), (2100, 0.2, 0.006)],
                             flou=0.5))
    cuivre = nrm(modes_amortis(r, t, [(2850, 1.0, 0.009), (4400, 0.6, 0.006), (6100, 0.3, 0.004)], flou=0.4))
    contact = nrm(lp(bp(r.standard_normal(n), 800, 6000), 5000) * env_exp(t, 0.0003, 0.0025))
    pierre = nrm(bp(r.standard_normal(n), 1500, 6500) * grain(r, n, 0.7, 700)
                 * env_exp(np.maximum(t - 0.004, 0), 0.003, 0.028) * (t > 0.004))
    sourd = np.sin(2 * np.pi * 140 * t + r.random()) * env_exp(t, 0.002, 0.03)
    return 1.0 * bois + 0.3 * cuivre + 0.5 * contact + 0.3 * pierre + 0.35 * sourd


def s_maillet_ciseau(graine):
    I = irs()
    r = np.random.default_rng(graine)
    x = coup_maillet(r)
    n = int(0.45 * SR)
    return fondu(reverb(nrm(x), I["fosse"], 0.14)[:n], 0.0003, 0.1)


def coup_pic(r):
    """Pic à tête de pierre sur le calcaire : choc sec pierre contre pierre, plus dur et plus clair que le maillet,
    petit coup sourd du manche, miettes qui s'effritent."""
    d = 0.35
    t = tt(d)
    n = len(t)
    pierre = nrm(modes_amortis(r, t, [(980, 1.0, 0.012), (1650, 0.8, 0.009), (2700, 0.5, 0.006), (4100, 0.3, 0.004)],
                               flou=0.8))
    contact = nrm(bp(r.standard_normal(n), 700, 7500) * env_exp(t, 0.0003, 0.003))
    sourd = np.sin(2 * np.pi * np.cumsum(105 + 40 * np.exp(-t / 0.015)) / SR) * env_exp(t, 0.002, 0.04)
    miettes = nrm(bp(r.standard_normal(n), 1800, 7000) * grain(r, n, 0.82, 800)
                  * env_exp(np.maximum(t - 0.01, 0), 0.01, 0.06) * (t > 0.01))
    return 1.0 * pierre + 0.7 * contact + 0.45 * sourd + 0.35 * miettes


def s_pic_pierre(graine):
    I = irs()
    r = np.random.default_rng(graine)
    n = int(0.5 * SR)
    return fondu(reverb(nrm(coup_pic(r)), I["fosse"], 0.14)[:n], 0.0003, 0.1)


def eclat(r, f_lo=1800, f_hi=5200):
    te = tt(0.05)
    return nrm(modes_amortis(r, te, [(r.uniform(f_lo, f_hi), 1.0, r.uniform(0.003, 0.006)),
                                     (r.uniform(900, 1700), 0.5, 0.006)], flou=0.8))


def s_eclats_pierre():
    """Éclats de calcaire qui retombent et rebondissent sur la roche (0,05-1,1 s) : petits « tic » secs de pierre,
    rebonds de plus en plus serrés, filet de sable."""
    I = irs()
    r = np.random.default_rng(360)
    d = 1.4
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k in range(9):
        t0 = 0.05 + r.uniform(0, 0.45)
        pan = r.uniform(-0.7, 0.7)
        g = r.uniform(0.4, 1.0)
        dt = r.uniform(0.07, 0.14)
        e = eclat(r)
        for j in range(int(r.integers(2, 5))):  # rebonds
            poser_st(L, R, e, t0, g, pan)
            t0 += dt
            dt *= 0.62
            g *= 0.5
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(361 + c)
        sable = bp(rc.standard_normal(n), 3000, 9000) * grain(rc, n, 0.6, 300) * env_exp(tt(d), 0.05, 0.3)
        buf += nrm(sable) * 0.12
    return fondu(reverb(st(L, R), I["fosse"], 0.12)[:n], 0.001, 0.2)


def s_bloc_decolle():
    """Le bloc se décolle du banc : salve de micro-fissures (0,0-0,2 s), CRAC sec du calcaire qui cède à 0,2 s,
    coup sourd du bloc qui bouge d'un cran (0,24 s), bouffée de poussière, miettes qui tombent."""
    I = irs()
    r = np.random.default_rng(370)
    d = 1.6
    n = int(round(d * SR))
    x = np.zeros(n)
    poser(x, nrm(craquer(r, 0.2, 180, 900, 5200, (3, 6))), 0.0, 0.5)
    tc = tt(0.3)
    crac = nrm(bp(r.standard_normal(len(tc)), 350, 6000) * env_exp(tc, 0.0004, 0.012)) \
        + 0.6 * nrm(modes_amortis(r, tc, [(620, 1.0, 0.02), (1150, 0.7, 0.012), (2300, 0.4, 0.007)], flou=0.8))
    poser(x, nrm(crac), 0.2, 1.0)
    poser(x, nrm(craquer(r, 0.1, 300, 700, 4200, (3, 6))), 0.2, 0.5)
    tb = tt(0.6)
    sourd = np.sin(2 * np.pi * np.cumsum(55 + 40 * np.exp(-tb / 0.03)) / SR) * env_exp(tb, 0.003, 0.13) \
        + 0.8 * nrm(modes_amortis(r, tb, [(125, 1.0, 0.09), (200, 0.7, 0.07), (330, 0.4, 0.04)], flou=0.4))
    poser(x, nrm(sourd), 0.24, 0.75)
    y = mono_st(nrm(x))

    def gp(tm, fr):
        tm2 = np.maximum(tm - 0.22, 0)
        return (tm > 0.22) * np.clip(tm2 / 0.06, 0, 1) * np.exp(-tm2 / 0.35) * np.exp(-0.5 * (np.log2(fr / 2400) / 1.2) ** 2)
    pL, pR = bruit_forme(d, gp, 371), bruit_forme(d, gp, 372)
    pn = max(np.abs(pL).max(), np.abs(pR).max()) + 1e-9
    y += st(pL, pR) / pn * 0.13
    for k in range(10):
        tg = 0.35 + r.exponential(0.3)
        if tg < d - 0.15:
            poser(y, mono_st(eclat(r), r.uniform(-0.6, 0.6)), tg, r.uniform(0.05, 0.16) * np.exp(-tg / 0.7))
    return fondu(reverb(y, I["fosse"], 0.15)[:n], 0.001, 0.25)


def frottis_sable(r, d, fc=(900, 6500), seuil=0.45, f_grain=1200, forme=1.5):
    """Un frottement dans le sable sec (pied, patin) : souffle granuleux qui enfle et retombe."""
    t = tt(d)
    n = len(t)
    return nrm(bp(r.standard_normal(n), *fc) * (0.5 + 0.5 * grain(r, n, seuil, f_grain))) * np.sin(np.pi * t / d) ** forme


def s_pieds_patinent():
    """Pieds nus qui patinent dans le sable : quatre appuis qui dérapent, de plus en plus pressés (0,0 / 0,2 /
    0,37 / 0,52 s), puis une longue glissade (0,66-1,1 s). Chaque appui : plante du pied sourde + sable chassé."""
    I = irs()
    r = np.random.default_rng(380)
    d = 1.35
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for k, (t0, du) in enumerate([(0.0, 0.17), (0.2, 0.15), (0.37, 0.13), (0.52, 0.12), (0.66, 0.44)]):
        pan = -0.22 if k % 2 == 0 else 0.22
        s = frottis_sable(r, du, forme=1.2 if k < 4 else 0.8)
        tp = tt(0.12)
        plante = nrm(bp(r.standard_normal(len(tp)), 70, 320) * env_exp(tp, 0.004, 0.028))
        poser_st(L, R, s, t0, 0.7 + 0.08 * k, pan)
        poser_st(L, R, plante, t0, 0.5, pan)
    return fondu(reverb(st(L, R), I["air"], 0.08)[:n], 0.003, 0.12)


def s_etiquette_choc():
    """L'étiquette « 2 À 3 TONNES » s'abat sur le bloc : coup sourd et plat (panneau lourd sur la pierre), court,
    avec un souffle de poussière. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(390)
    d = 0.75
    t = tt(d)
    n = len(t)
    sub = np.sin(2 * np.pi * np.cumsum(58 + 34 * np.exp(-t / 0.03)) / SR) * env_exp(t, 0.002, 0.09)
    corps = nrm(modes_amortis(r, t, [(150, 1.0, 0.055), (240, 0.8, 0.045), (390, 0.5, 0.03), (610, 0.25, 0.018)],
                              glisse=0.06, flou=0.6))
    paf = nrm(bp(r.standard_normal(n), 250, 1700) * env_exp(t, 0.0005, 0.012))
    clac = nrm(bp(r.standard_normal(n), 1800, 5000) * env_exp(t, 0.0003, 0.003))
    x = nrm(0.9 * sub + 1.0 * corps + 0.7 * paf + 0.2 * clac)
    y = mono_st(x)

    def gp(tm, fr):
        return np.clip(tm / 0.04, 0, 1) * np.exp(-np.maximum(tm - 0.04, 0) / 0.16) * np.exp(-0.5 * (np.log2(fr / 2800) / 1.1) ** 2)
    pL, pR = bruit_forme(d, gp, 391), bruit_forme(d, gp, 392)
    pn = max(np.abs(pL).max(), np.abs(pR).max()) + 1e-9
    y += st(pL, pR) / pn * 0.08
    return fondu(reverb(y, I["air"], 0.1)[:n], 0.0003, 0.15)


def s_souffle_poussiere():
    """Bouffée de poussière seule (sans choc) : souffle doux qui s'ouvre puis retombe, large en stéréo."""
    d = 0.9

    def gp(tm, fr):
        return np.clip(tm / 0.07, 0, 1) ** 1.2 * np.exp(-np.maximum(tm - 0.07, 0) / 0.24) * np.exp(-0.5 * (np.log2(fr / 2500) / 1.2) ** 2)
    return fondu(st(bruit_forme(d, gp, 395), bruit_forme(d, gp, 396)), 0.005, 0.2)


# ---------------------------------------------------------------------------------------------------
# Voix à formants (équipe de haleurs)
# ---------------------------------------------------------------------------------------------------
VOYELLES = {  # (formant Hz, largeur de bande Hz, gain)
    "o": [(430, 70, 1.0), (810, 80, 0.5), (2450, 120, 0.08), (3300, 150, 0.03)],
    "a": [(700, 90, 1.0), (1150, 100, 0.6), (2600, 130, 0.12), (3400, 160, 0.05)],
    "an": [(280, 80, 0.5), (620, 110, 1.0), (980, 120, 0.5), (2550, 150, 0.08)],
    "i": [(290, 60, 1.0), (2150, 110, 0.35), (2950, 140, 0.2), (3500, 180, 0.06)],
    "e": [(420, 70, 1.0), (1900, 110, 0.4), (2600, 140, 0.12)],
    "ou": [(320, 70, 1.0), (750, 80, 0.35), (2300, 120, 0.04)],
    "eu": [(400, 70, 1.0), (1400, 100, 0.4), (2400, 130, 0.08)],
}


def voyelle(r, voy, d, f0a, f0b, ech=1.0, h=0.05, souffle=0.15, rauque=0.25, attaque=0.03, relache=0.07, pente=1.3,
            vers=None):
    """Une voyelle d'homme en synthèse source-filtre : source glottale (harmoniques en phase, pente spectrale,
    micro-variations de hauteur et d'amplitude, sous-harmonique « rauque » de l'effort), souffle d'aspiration
    (le « h » d'attaque dure `h` secondes), formants de la voyelle (résonateurs en parallèle). La voix s'éclaircit
    quand elle force et s'assombrit en s'éteignant ; avec `vers`, la bouche bouge : les formants glissent de la
    voyelle `voy` à la voyelle `vers` (une voyelle parfaitement immobile sonne « synthétiseur »)."""
    n = int(round(d * SR))
    t = np.arange(n) / SR
    f0 = f0a + (f0b - f0a) * (t / d) ** 0.7
    derive = lent(d, 8, int(r.integers(1 << 30))) - 0.5
    gigue = lp(r.standard_normal(n), 70)
    gigue /= np.abs(gigue).max() + 1e-9
    f0 = f0 * (1 + 0.03 * derive + 0.012 * gigue)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    K = int(min(48, 5200 / max(f0a, f0b)))
    src = np.zeros(n)
    for k in range(1, K + 1):
        src += np.sin(k * ph) / k ** pente
    src *= 1 + rauque * np.sin(ph / 2 + 1.0) + 0.08 * gigue
    voise = np.clip((t - h * 0.6) / attaque, 0, 1) ** 1.2 * np.clip((d - t) / relache, 0, 1)
    asp = hp(r.standard_normal(n), 600) * (0.6 + 0.4 * np.sin(ph))
    env_asp = np.clip(t / 0.015, 0, 1) * (np.exp(-t / max(h, 0.01)) * 2.5 + souffle) * np.clip((d - t) / relache, 0, 1)
    src = src / (np.abs(src).max() + 1e-9)
    clair = voise ** 0.6                                    # effort -> timbre : sombre à l'attaque et à l'extinction
    src = src * clair + lp(src, 1100) * 1.6 * (1 - clair)
    exc = src * voise + asp / (np.abs(asp).max() + 1e-9) * env_asp * 0.35
    y = np.zeros(n)
    for F, B, g in VOYELLES[voy]:
        y += g * reso(exc, F * ech, max(2.0, F / B))
    if vers is not None:
        y2 = np.zeros(n)
        for F, B, g in VOYELLES[vers]:
            y2 += g * reso(exc, F * ech, max(2.0, F / B))
        m = np.clip((t / d - 0.15) / 0.6, 0, 1)
        m = m * m * (3 - 2 * m)
        y = y * (1 - m) + y2 * m
    return nrm(lp(y, 5200))


def sifflante(r, d):
    """Le « sss » de « hisse »."""
    t = tt(d)
    return nrm(bp(r.standard_normal(len(t)), 4300, 9500) * np.sin(np.pi * t / d) ** 0.8)


def homme(r):
    """Tirage d'un timbre d'homme : hauteur de base (Hz), échelle des formants, côté dans l'image sonore."""
    return r.uniform(98, 150), r.uniform(0.93, 1.07), r.uniform(-0.65, 0.65)


def s_ho_hisse():
    """« Ho… hisse » d'une équipe : l'homme de tête lance le « ho » (0,0 s), toute la file répond « hisse »
    (0,62 s, l'à-coup tombe là). Synthèse vocale à formants : 1 meneur + 7 hommes décalés."""
    I = irs()
    r = np.random.default_rng(400)
    d = 1.7
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    # le meneur : « hô » tenu, qui monte un peu
    poser_st(L, R, voyelle(r, "o", 0.42, 128, 142, 1.0, h=0.07, rauque=0.2, vers="ou"), 0.0, 0.9, -0.1)
    for i in range(3):  # deux ou trois voix reprennent le « ho » plus bas
        f, e, pan = homme(r)
        poser_st(L, R, voyelle(r, "o", r.uniform(0.3, 0.4), f, f * 1.05, e, h=0.06, vers="ou"), r.uniform(0.01, 0.06),
                 0.35, pan)
    for i in range(7):  # « hisse » : voyelle brève et tendue puis sifflante
        f, e, pan = homme(r)
        t0 = 0.62 + r.normal(0, 0.022)
        di = r.uniform(0.15, 0.2)
        poser_st(L, R, voyelle(r, "i", di, f * 1.3, f * 1.12, e, h=0.05, rauque=0.3, relache=0.05), t0, 0.6, pan)
        poser_st(L, R, sifflante(r, r.uniform(0.2, 0.27)), t0 + di - 0.04, 0.2, pan)
    y = reverb(st(L, R), I["air"], 0.16)[:n]
    return fondu(y, 0.003, 0.2)


def s_han_equipe(graine):
    """« Han ! » d'effort d'une équipe (6 hommes, grave, bref) sur l'à-coup, puis l'air relâché. Attaque à 0,0 s."""
    I = irs()
    r = np.random.default_rng(graine)
    d = 0.95
    n = int(round(d * SR))
    L, R = np.zeros(n), np.zeros(n)
    for i in range(6):
        f, e, pan = homme(r)
        f *= 0.9
        t0 = abs(r.normal(0, 0.02))
        dv = r.uniform(0.2, 0.3)
        poser_st(L, R, voyelle(r, "a", dv, f * 1.22, f * 0.85, e, h=0.045, rauque=0.4, attaque=0.018, pente=1.15,
                               vers="an"),
                 t0, r.uniform(0.6, 1.0), pan)
        ts = tt(0.3)  # l'air relâché après l'effort
        air = nrm(bp(r.standard_normal(len(ts)), 500, 3500) * env_exp(ts, 0.03, 0.08))
        poser_st(L, R, air, t0 + dv - 0.03, 0.1, pan)
    return fondu(reverb(st(L, R), I["air"], 0.15)[:n], 0.002, 0.2)


def parole_indistincte(r, nb):
    """Quelques syllabes d'une voix lointaine qu'on ne comprend pas (appel, consigne) : voyelles enchaînées,
    hauteur qui retombe en fin de phrase."""
    f, e, _ = homme(r)
    x = np.zeros(int((nb * 0.24 + 0.4) * SR))
    t0 = 0.0
    for k in range(nb):
        dv = r.uniform(0.11, 0.2)
        fa = f * (1.25 - 0.3 * k / max(1, nb - 1)) * r.uniform(0.95, 1.08)
        v = voyelle(r, r.choice(["a", "o", "e", "ou", "eu", "an", "i"]), dv, fa, fa * r.uniform(0.9, 1.05), e,
                    h=r.uniform(0.0, 0.03), rauque=0.15, attaque=0.02, relache=0.04)
        poser(x, v, t0, r.uniform(0.6, 1.0))
        t0 += dv + r.uniform(0.0, 0.05)
    return x[: int((t0 + 0.1) * SR)]


def s_foule_effort(d=8.0):
    """Foule à l'effort, devinée (boucle de 8 s) : dizaines de voix d'hommes qui ahanent sans cadence commune,
    pieds qui piétinent le sable, cordes qui gémissent ; lointain et diffus."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(420)
    L, R = np.zeros(n), np.zeros(n)
    for k in range(int(D * 7)):
        f, e, pan = homme(r)
        dv = r.uniform(0.16, 0.4)
        v = voyelle(r, r.choice(["an", "o", "eu", "a", "ou"]), dv, f * r.uniform(1.0, 1.25), f * r.uniform(0.82, 1.0), e,
                    h=r.uniform(0.02, 0.06), rauque=r.uniform(0.2, 0.45), pente=1.25)
        poser_st(L, R, v, r.uniform(0, D - 0.5), r.uniform(0.15, 0.6), pan)
    for c, buf in enumerate((L, R)):
        rc = np.random.default_rng(421 + c)
        pieds = bp(rc.standard_normal(n), 800, 5000) * grain(rc, n, 0.5, 30) * (0.5 + 0.5 * lent(D, 1.5, 423 + c))
        buf += nrm(pieds) * 0.16
    for k in range(4):
        poser_st(L, R, corde(r, r.uniform(0.35, 0.5), 560, 900, 14, 40), r.uniform(0.3, D - 1), 0.12, r.uniform(-0.7, 0.7))
    y = reverb(st(lp(L, 3200), lp(R, 3200)), I["loin"], 0.35)[:n]
    return boucler(y, 0.8)


def s_ambiance_chantier(d=12.0):
    """Ambiance de chantier lointain (boucle de 12 s) : « toc » épars de blocs qu'on pose au loin, tic-tac de
    maillets de deux équipes de carriers, voix indistinctes, un traîneau qui racle, fond d'air chaud."""
    I = irs()
    D = d + 0.8
    n = int(round(D * SR))
    r = np.random.default_rng(430)
    y = np.zeros((n, 2))
    t0 = 0.7
    k = 0
    while t0 < D - 1.2:  # blocs posés au loin
        s = toc(431 + k, taille=r.uniform(0.9, 1.3), poussiere=0.3, d=0.9, humide=0.0)
        s = lp(s, r.uniform(700, 1200))
        gl, gr = pan_g(r.uniform(-0.7, 0.7))
        poser(y, s * np.array([gl, gr]) * 1.414, t0, r.uniform(0.35, 0.7))
        t0 += r.uniform(1.9, 3.4)
        k += 1
    for site, (periode, pan, f_coupe, g) in enumerate([(0.43, -0.55, 2600, 0.2), (0.37, 0.5, 2000, 0.14)]):
        t0 = r.uniform(0.3, 1.5)
        while t0 < D - 1:  # séries de coups de maillet
            for j in range(int(r.integers(3, 7))):
                c = lp(nrm(coup_maillet(r)), f_coupe)
                poser(y, mono_st(c, pan + r.uniform(-0.05, 0.05)), t0 + j * periode * r.uniform(0.96, 1.04),
                      g * r.uniform(0.7, 1.0))
            t0 += r.uniform(3.0, 4.6)
    for k in range(5):  # voix qu'on ne comprend pas
        v = lp(parole_indistincte(r, int(r.integers(2, 6))), 1500)
        poser(y, mono_st(v, r.uniform(-0.7, 0.7)), r.uniform(0.3, D - 2), r.uniform(0.1, 0.2))
    for k in range(2):  # un traîneau qui racle
        dr = r.uniform(0.5, 0.8)
        tr = tt(dr)
        s = lp(nrm(raclement(r, len(tr), np.sin(np.pi * tr / dr) ** 0.8)), 1400)
        poser(y, mono_st(s, r.uniform(-0.5, 0.5)), r.uniform(1, D - 2), 0.12)
    y = reverb(y, I["loin"], 0.4)[:n]
    for c in range(2):  # air chaud
        air = bruit_forme(D, lambda tm, f: 1 / (1 + (f / 500) ** 2) * (f > 70), 440 + c)
        y[:, c] += air / (np.abs(air).max() + 1e-9) * 0.07 * (0.6 + 0.4 * lent(D, 0.3, 442 + c))
    return boucler(y, 0.8)


def s_gorgees_eau():
    """L'ouvrier boit à la jarre : trois gorgées (0,05 / 0,47 / 0,88 s : « glou » de la gorge, résonance de la
    jarre de terre cuite) puis un « ah » de soulagement soufflé (1,35 s)."""
    I = irs()
    r = np.random.default_rng(450)
    d = 2.0
    n = int(round(d * SR))
    x = np.zeros(n)
    for k, t0 in enumerate([0.05, 0.47, 0.88]):
        f0 = [235, 215, 250][k]
        g1 = goutte(r, f0, 0.035, 0.9, 0.13)                      # la bulle d'air dans la gorge
        g2 = goutte(r, f0 * 1.9, 0.02, 0.6, 0.08) * 0.35
        tg = tt(0.16)
        gorge = nrm(bp(r.standard_normal(len(tg)), 350, 1700) * np.sin(np.pi * tg / 0.16) ** 2) * 0.22
        clic = nrm(lp(r.standard_normal(len(tg)), 2500) * env_exp(tg, 0.0005, 0.004)) * 0.25  # la glotte se ferme
        poser(x, g1, t0)
        poser(x, g2, t0 + 0.035)
        poser(x, gorge, t0 - 0.02)
        poser(x, clic, t0 + 0.11)
    x += 0.5 * reso(x, 205, 5) + 0.25 * reso(x, 470, 6)  # la panse de la jarre résonne
    ah = voyelle(r, "a", 0.42, 125, 100, 1.0, h=0.2, souffle=1.2, rauque=0.05, attaque=0.08, relache=0.2)
    poser(x, lp(ah, 3500), 1.35, 0.3)
    return fondu(reverb(nrm(x), I["air"], 0.08)[:n], 0.003, 0.2)


def vent(d, graine, souffle_fc=700, sifflets=((560, 760, 0.4), (980, 1250, 0.22)), sable=0.3, rafales=0.4,
         depart_fort=False):
    """Vent du plateau : souffle large en rafales, sifflements qui dérivent, grésillement du sable soulevé."""
    n = int(round(d * SR))
    out = []
    raf = 0.3 + 0.7 * lent(d, rafales, graine)
    if depart_fort:  # une rafale qui se lève dès le début
        t = tt(d)
        raf = np.maximum(raf, 0.9 * np.exp(-((t - 0.9) / 0.9) ** 2))
    for c in range(2):
        x = bruit_forme(d, lambda tm, f: 1 / (1 + (f / souffle_fc) ** 2) * (f > 55) * (1 + 0.35 * (f < 220)),
                        graine + 10 + c)
        x = x / (np.abs(x).max() + 1e-9) * raf
        src = np.random.default_rng(graine + 20 + c).standard_normal(n)
        for fc0, fc1, gs in sifflets:
            fs = fc0 + (fc1 - fc0) * lent(d, 0.25, graine + 30 + int(fc0) + c)
            s = balayage_reso(src, fs, 28)
            x += s / (np.abs(s).max() + 1e-9) * raf ** 2 * gs * 0.5
        rc = np.random.default_rng(graine + 40 + c)
        gres = hp(rc.standard_normal(n), 4500) * grain(rc, n, 0.55, 180) * raf ** 2.5
        x += gres / (np.abs(gres).max() + 1e-9) * sable * 0.3
        out.append(x)
    return st(*out)


def s_vent_sable(d=10.0):
    """Vent de sable (boucle de 10 s) : rafales chaudes, deux sifflements sourds, sable qui grésille."""
    return boucler(vent(d + 0.6, 460), 0.6)


def s_vent_seul(d=9.0):
    """Le vent SEUL pour le silence final (9 s, pas une boucle) : une rafale se lève dans la première seconde
    (elle prend la place de la musique coupée), puis le vent retombe et erre ; un seul sifflement, peu de sable."""
    y = vent(d, 470, souffle_fc=560, sifflets=((480, 640, 0.3),), sable=0.18, rafales=0.3, depart_fort=True)
    return fondu(y, 0.06, 1.5)


# =====================================================================================================
# 5. LE LABO (S08)
# =====================================================================================================
def s_sable_laboure():
    """Maquette : le patin laboure le sable SEC par deux à-coups (0,0-0,4 s et 0,55-1,0 s) : grésillement dense
    des grains, bourrelet qui s'éboule entre les deux. Petit, proche, mat (studio)."""
    I = irs()
    r = np.random.default_rng(500)
    d = 1.25
    n = int(round(d * SR))
    x = np.zeros(n)
    for t0, du, g in [(0.0, 0.4, 0.9), (0.55, 0.45, 1.0)]:
        tu = tt(du)
        env = np.clip(tu / 0.03, 0, 1) * np.clip((du - tu) / 0.12, 0, 1) * (0.7 + 0.3 * np.sin(2 * np.pi * 23 * tu) ** 2)
        s = nrm(bp(r.standard_normal(len(tu)), 1300, 9000) * (0.4 + 0.6 * grain(r, len(tu), 0.5, 1500))) * env
        s += 0.3 * nrm(bp(r.standard_normal(len(tu)), 250, 900) * grain(r, len(tu), 0.6, 200)) * env
        poser(x, s, t0, g)
    te = tt(0.25)  # le bourrelet s'éboule
    eb = nrm(bp(r.standard_normal(len(te)), 2500, 9000) * grain(r, len(te), 0.8, 500)) * env_exp(te, 0.01, 0.07)
    poser(x, eb, 0.4, 0.3)
    poser(x, eb[::-1].copy() * 0 + eb, 1.0, 0.25)
    return fondu(reverb(nrm(x), I["studio"], 0.1)[:n], 0.002, 0.1)


def s_gouttes_sable():
    """Quelques gouttes d'eau sur le sable (0,0 / 0,14 / 0,3 / 0,41 s) : petit « pt » mat du sable qui boit,
    à peine un « plic » ; jamais un filet d'eau."""
    I = irs()
    r = np.random.default_rng(510)
    d = 0.9
    x = np.zeros(int(round(d * SR)))
    for t0, g in [(0.0, 1.0), (0.14, 0.8), (0.3, 0.95), (0.41, 0.7)]:
        tg = tt(0.08)
        pt = nrm(bp(r.standard_normal(len(tg)), 500, 3200) * env_exp(tg, 0.0006, 0.009))
        pt += 0.5 * np.sin(2 * np.pi * r.uniform(150, 210) * tg) * env_exp(tg, 0.001, 0.012)
        plic = goutte(r, r.uniform(1100, 1700), 0.006, 1.2, 0.03) * 0.3
        poser(x, pt, t0, g)
        poser(x, plic, t0 + 0.004, g)
    return fondu(reverb(nrm(x), I["studio"], 0.12)[: len(x)], 0.0005, 0.15)


def s_glisse_sable_humide():
    """Le mini-traîneau file sur le sable humide : glissement lisse, sans grain ni à-coup, qui s'élance puis
    ralentit (0,75 s) : tout le contraire de sable_laboure."""
    I = irs()
    d = 0.85

    def g(tm, f):
        p = np.clip(tm / 0.75, 0, 1)
        fc = 700 * (2300 / 700) ** np.sin(np.pi * p ** 0.7)
        return np.sin(np.pi * p ** 0.75) ** 1.3 * (tm < 0.75) * np.exp(-0.5 * (np.log2(f / fc) / 0.75) ** 2)
    L, R = bruit_forme(d, g, 520), bruit_forme(d, g, 521)
    m = (L + R) / 2
    y = st(m + (L - m) * 0.4, m + (R - m) * 0.4)
    return fondu(reverb(y / (np.abs(y).max() + 1e-9), I["studio"], 0.1)[: len(m)], 0.004, 0.08)


def cloche(f, d, tau, r, partiels=((1.0, 1.0, 1.0), (2.0, 0.16, 0.8), (3.01, 0.07, 0.36), (2.76, 0.22, 0.07))):
    t = tt(d)
    return sum(a * np.sin(2 * np.pi * f * k * t + r.random()) * env_exp(t, 0.0008, tau * tr) for k, a, tr in partiels)


def s_ding():
    """« Ding » propre (cloche claire en la6, dans le ton de la musique) : « 20 ANS », « JUSTE À CÔTÉ ».
    Frappe à 0,0 s."""
    I = irs()
    r = np.random.default_rng(530)
    x = cloche(1760.0, 1.8, 0.5, r)
    return fondu(reverb(fondu(x, 0.0005, 0.3), I["salle"], 0.2)[: len(x)], 0.0003, 0.3)


def s_ding_resultat():
    """Petit « ding » de résultat du labo : deux notes légères qui montent (la6 à 0,0 s puis ré7 à 0,09 s),
    courtes, nettes : « EFFORT ÷ 2 »."""
    I = irs()
    r = np.random.default_rng(535)
    d = 1.3
    x = np.zeros(int(round(d * SR)))
    poser(x, cloche(1760.0, 0.8, 0.22, r), 0.0, 0.7)
    poser(x, cloche(2349.3, 1.1, 0.3, r), 0.09, 1.0)
    return fondu(reverb(x, I["studio"], 0.18)[: len(x)], 0.0003, 0.3)


# =====================================================================================================
# 6. L'HABILLAGE
# =====================================================================================================
def s_tic_compteur(graine, f1, f2):
    """Tic de compteur à palettes : la palette se libère puis claque, deux clics à 7 ms."""
    I = irs()
    r = np.random.default_rng(graine)
    x = np.zeros(int(0.22 * SR))
    poser(x, clic_bois(r, f1 * 1.35, f2 * 1.2, 0.006) * 0.4, 0.0)
    poser(x, clic_bois(r, f1, f2, 0.012), 0.007)
    tb = tt(0.05)
    poser(x, lp(r.standard_normal(len(tb)), 1200) * env_exp(tb, 0.0005, 0.006) * 0.5, 0.007)
    return reverb(x, I["studio"], 0.12)[: len(x)]


def s_tics_roulement(d=2.0):
    """Le compteur déroule à toute vitesse : tics en roulement de plus en plus serrés (14 -> 30 par seconde),
    deux hauteurs alternées, qui finissent NET au bout du fichier : caler la FIN (2,0 s) sur le gros « toc »."""
    I = irs()
    r = np.random.default_rng(550)
    n = int(round(d * SR))
    x = np.zeros(n)
    t0, i = 0.0, 0
    while t0 < d - 0.02:
        p = t0 / d
        f1, f2 = (2300, 4800) if i % 2 == 0 else (2050, 4400)
        c = clic_bois(r, f1 * r.uniform(0.98, 1.02), f2, 0.007, 0.03)
        poser(x, c, t0, (0.55 + 0.45 * p) * r.uniform(0.85, 1.0))
        t0 += 1 / (14 + 16 * p ** 1.3)
        i += 1
    return fondu(reverb(x, I["studio"], 0.1)[:n], 0.001, 0.004)


def s_tic_verrou():
    """Le cadre de visée se verrouille : tic SEC en deux temps (le cran saute à 0,0 s, le verrou claque à
    0,028 s), mécanique, sans note."""
    I = irs()
    r = np.random.default_rng(560)
    x = np.zeros(int(0.26 * SR))
    poser(x, clic_bois(r, 3100, 6200, 0.004, 0.03) * 0.45, 0.0)
    te = tt(0.08)
    verrou = nrm(modes_amortis(r, te, [(1500, 1.0, 0.009), (2650, 0.8, 0.006), (4300, 0.5, 0.004)], flou=0.9))
    verrou += 0.5 * nrm(lp(r.standard_normal(len(te)), 900) * env_exp(te, 0.0005, 0.007))
    poser(x, verrou, 0.028, 1.0)
    return fondu(reverb(nrm(x), I["studio"], 0.1)[: len(x)], 0.0002, 0.05)


def s_whoosh_bond(graine, f_bas, f_haut, d=0.34):
    """Bond élastique de la caméra : souffle court qui s'élance (la bande monte) et s'arrête net sur un petit
    « tup » d'amorti à d secondes."""
    I = irs()
    D = d + 0.2

    def g(tm, f):
        p = np.clip(tm / d, 0, 1)
        fc = f_bas * (f_haut / f_bas) ** (p ** 0.8)
        return np.sin(np.pi * p ** 0.6) ** 1.5 * (tm < d) * np.exp(-0.5 * (np.log2(f / fc) / 0.8) ** 2)
    L, R = bruit_forme(D, g, graine), bruit_forme(D, g, graine + 1)
    y = st(L, R)
    y /= np.abs(y).max() + 1e-9
    r = np.random.default_rng(graine + 2)
    te = tt(0.12)
    tup = nrm(modes_amortis(r, te, [(170, 1.0, 0.03), (300, 0.6, 0.02)], glisse=0.2, flou=0.5))
    poser(y, mono_st(tup), d - 0.01, 0.45)
    return fondu(reverb(y, I["air"], 0.1)[: int(D * SR)], 0.004, 0.08)


def s_whoosh_recul(d=1.3):
    """Grand souffle du recul / du panoramique rapide : bande de bruit qui monte, enfle et s'élargit pendant
    1,3 s puis retombe 0,5 s."""
    D = d + 0.5

    def g(tm, f, dephase=0.0):
        p = np.clip(tm / d, 0, 1)
        fc = 190 * (1900 / 190) ** (p ** 1.2)
        a = np.where(tm < d, (p ** 1.4) * (1 - 0.5 * np.clip((p - 0.8) / 0.2, 0, 1)), 0.5 * np.exp(-(tm - d) / 0.2))
        a = a * (0.85 + 0.15 * np.sin(2 * np.pi * 0.9 * tm + dephase))
        return a * np.exp(-0.5 * (np.log2(f / fc) / (0.9 + 0.5 * p)) ** 2) * (f > 35)
    L = bruit_forme(D, lambda tm, f: g(tm, f, 0.0), 580)
    R = bruit_forme(D, lambda tm, f: g(tm, f, 1.7), 581)
    m = (L + R) / 2
    larg = 0.3 + 0.7 * np.clip(tt(D) / d, 0, 1)
    return fondu(st(m + (L - m) * larg, m + (R - m) * larg), 0.04, 0.15)


def s_tampon_claque():
    """Le tampon « IL Y A PLUS DE 4 500 ANS » claque : coup de tampon de bois sur la pierre (claque plate + coup
    sourd), petit rebond du manche. Impact à 0,0 s."""
    I = irs()
    r = np.random.default_rng(590)
    d = 0.55
    t = tt(d)
    n = len(t)
    sourd = np.sin(2 * np.pi * np.cumsum(95 + 60 * np.exp(-t / 0.015)) / SR) * env_exp(t, 0.001, 0.045)
    claque = nrm(bp(r.standard_normal(n), 700, 4500) * env_exp(t, 0.0003, 0.005))
    bois = nrm(modes_amortis(r, t, [(610, 1.0, 0.02), (1420, 0.6, 0.012), (2500, 0.3, 0.006)], flou=0.5))
    x = 0.9 * sourd + 0.8 * claque + 0.6 * bois
    poser(x, bois, 0.07, 0.15)
    return fondu(reverb(nrm(x), I["air"], 0.14)[:n], 0.0003, 0.12)


def s_vague_ravalement(d):
    """La vague du ravalement descend du sommet à la base (d secondes) : frottement de pierre qu'on polit, dont
    la hauteur DESCEND de l'aigu au médium, avec un scintillement qui s'éteint ; se pose doucement à la fin."""
    D = d + 0.35

    def g(tm, f, c=0):
        p = np.clip(tm / d, 0, 1)
        fc = 5200 * (650 / 5200) ** (p ** 0.85)
        a = np.where(tm < d, np.sin(np.pi * np.clip(p * 0.9 + 0.1, 0, 1)) ** 0.8, 0.45 * np.exp(-(tm - d) / 0.1))
        return a * (np.exp(-0.5 * (np.log2(f / fc) / 0.7) ** 2) + 0.25 * (1 - p) * np.exp(-0.5 * (np.log2(f / 9000) / 0.5) ** 2))
    L, R = bruit_forme(D, g, 600), bruit_forme(D, g, 601)
    r = np.random.default_rng(602)
    n = len(L)
    gr = 0.65 + 0.35 * grain(r, n, 0.5, 900)
    y = st(L * gr, R * gr)
    pan = np.clip(tt(D) / d, 0, 1)  # léger glissement gauche -> droite
    y[:, 0] *= 1.0 - 0.25 * pan
    y[:, 1] *= 0.75 + 0.25 * pan
    return fondu(y / (np.abs(y).max() + 1e-9), 0.01, 0.12)


def s_riser_arete(d):
    """Montée pour la remontée de l'arête (S11) : souffle dont la bande grimpe de 250 Hz à 5 kHz, sifflement qui
    monte, tremblement de plus en plus rapide (les marches qui défilent), enfle jusqu'à la FIN du fichier puis
    se coupe net : caler la fin (d secondes) sur l'arrivée en haut."""
    r = np.random.default_rng(610)

    def g(tm, f, c=0):
        p = np.clip(tm / d, 0, 1)
        fc = 250 * (5000 / 250) ** (p ** 1.1)
        return p ** 2.0 * np.exp(-0.5 * (np.log2(f / fc) / (1.1 - 0.3 * p)) ** 2) * (f > 40)
    L, R = bruit_forme(d, g, 611), bruit_forme(d, g, 612)
    t = tt(d)[: len(L)]
    p = t / d
    marches = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(5 + 22 * p ** 1.6) / SR) ** 2
    fs = 320 * (2600 / 320) ** (p ** 1.3)
    sif = balayage_reso(r.standard_normal(len(t)), fs, 20, 70)
    sif = sif / (np.abs(sif).max() + 1e-9) * p ** 2.2 * 0.5
    m = (L + R) / 2
    larg = 0.3 + 0.7 * p
    y = st((m + (L - m) * larg) * marches, (m + (R - m) * larg) * marches)
    y = y / (np.abs(y).max() + 1e-9) + mono_st(sif)
    grave = np.sin(2 * np.pi * np.cumsum(55 + 70 * p ** 2) / SR) * p ** 1.5 * 0.2
    return fondu(y + mono_st(grave), 0.03, 0.006)


def i_harpe(f, vel, r):
    """Harpe (corde de boyau pincée au doigt, vers le tiers) : synthèse additive, chaque partiel s'éteint d'autant
    plus vite qu'il est aigu, légère inharmonicité, caisse douce, bruit du doigt."""
    d = float(np.clip(1.1 + 180 / f, 1.2, 2.8))
    t = tt(d)
    p = 0.3 + 0.06 * r.random()
    tau0 = float(np.clip(1.5 * (200 / f) ** 0.55, 0.35, 2.4))
    N = int(min(30, 8000 / f))
    k = np.arange(1, N + 1)[:, None]
    amp = np.abs(np.sin(np.pi * k * p)) / k ** 1.25 / (1 + (k * f / (1900 + 2600 * vel)) ** 2)
    tauk = tau0 / (1 + (k * f / 1500) ** 1.3)
    ph = r.random((N, 1)) * 2 * np.pi
    y = (amp * np.sin(2 * np.pi * k * f * np.sqrt(1 + 0.00012 * k ** 2) * t[None, :] + ph)
         * np.exp(-t[None, :] / tauk)).sum(0)
    y *= 1 - np.exp(-t / 0.002)
    y = 0.75 * y + 0.25 * sum(g * reso(y, fb, q) for fb, q, g in [(210, 4, 0.9), (390, 4, 0.7), (880, 3, 0.4)])
    y = nrm(y) + lp(r.standard_normal(len(t)), 1800) * env_exp(t, 0.0004, 0.004) * 0.04
    return fondu(y * vel ** 1.2, 0.0003, 0.08)


def s_question():
    """Le grand « ? » de la chute, dans le silence : un coup de tambour sur cadre sourd (0,0 s), puis trois notes
    de harpe qui montent par quintes et restent en suspens (ré - la - mi, 0,0 / 0,13 / 0,27 s), un reflet très
    aigu, et rien qui résout. Pas comique : intrigué."""
    I = irs()
    r = np.random.default_rng(620)
    d = 2.6
    n = int(round(d * SR))
    y = np.zeros((n, 2))
    poser(y, mono_st(p_doum(0.9, r, 72)), 0.0, 0.55)
    poser(y, mono_st(p_claquoir(0.8, r), -0.2), 0.0, 0.25)
    for t0, m, v, pan in [(0.0, 62, 0.8, -0.25), (0.13, 69, 0.85, 0.0), (0.27, 76, 1.0, 0.25)]:
        poser(y, mono_st(i_harpe(n2f(m), v, r), pan), t0, 0.5)
    poser(y, mono_st(cloche(n2f(88), 1.6, 0.5, r), 0.3), 0.27, 0.07)
    return fondu(reverb(y, I["salle"], 0.3)[:n], 0.0003, 0.6)


# =====================================================================================================
# 7. Instruments de la musique
# =====================================================================================================
def n2f(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def p_doum(vel, r, f0=82.0):
    """« Doum » : frappe au centre d'un grand tambour sur cadre (peau détendue) : modes de membrane, la hauteur
    retombe après la frappe, paume feutrée."""
    t = tt(0.75)
    gl = 1 + 0.16 * vel * np.exp(-t / 0.028)
    y = np.zeros(len(t))
    for ratio, a, tau in [(1.0, 1.0, 0.24), (1.59, 0.55, 0.13), (2.14, 0.32, 0.085), (2.30, 0.22, 0.07),
                          (2.65, 0.18, 0.055), (3.16, 0.1, 0.04), (3.6, 0.07, 0.03)]:
        y += a * np.sin(2 * np.pi * np.cumsum(f0 * ratio * gl) / SR + r.random() * 0.5) * env_exp(t, 0.0015, tau)
    y = nrm(y)
    y = np.tanh(1.6 * y) / np.tanh(1.6)                 # harmoniques de la peau : le doum existe aussi sur téléphone
    y += 0.4 * nrm(lp(r.standard_normal(len(t)), 500 + 900 * vel) * env_exp(t, 0.0005, 0.006))
    y += 0.85 * nrm(bp(r.standard_normal(len(t)), 220, 900) * env_exp(t, 0.001, 0.04))    # la paume sur la peau
    y += 0.55 * nrm(modes_amortis(r, t, [(f0 * 3.16, 1.0, 0.07), (f0 * 4.15, 0.8, 0.055), (f0 * 5.4, 0.5, 0.04)],
                                 flou=0.5))             # le cadre de bois répond (260-450 Hz)
    return fondu(nrm(y) * vel ** 1.2, 0.0003, 0.1)


def p_tek(vel, r, f0=330.0):
    """« Tek » : frappe du bout des doigts au bord de la peau : sec, clair, court."""
    t = tt(0.22)
    y = np.zeros(len(t))
    for ratio, a, tau in [(1.0, 1.0, 0.05), (1.59, 0.6, 0.035), (2.3, 0.4, 0.025), (3.6, 0.25, 0.014)]:
        y += a * np.sin(2 * np.pi * f0 * ratio * r.uniform(0.98, 1.02) * t + r.random()) * env_exp(t, 0.0008, tau)
    y = nrm(y) + 0.5 * nrm(bp(r.standard_normal(len(t)), 1800, 6000) * env_exp(t, 0.0003, 0.004))
    return fondu(nrm(y) * vel ** 1.2, 0.0002, 0.05)


def p_ka(vel, r):
    """« Ka » : note fantôme étouffée, entre deux frappes."""
    t = tt(0.1)
    y = nrm(bp(r.standard_normal(len(t)), 500, 2600) * env_exp(t, 0.0005, 0.008)) \
        + 0.6 * np.sin(2 * np.pi * 260 * t + r.random()) * env_exp(t, 0.001, 0.02)
    return nrm(y) * vel ** 1.2


def p_grosse(vel, r, f0=50.0):
    """Grand tambour grave (peau large, mailloche feutrée) : le temps fort. Partiels 80-180 Hz appuyés pour
    exister sur un haut-parleur de téléphone."""
    t = tt(1.3)
    gl = 1 + 0.2 * vel * np.exp(-t / 0.04)
    y = np.zeros(len(t))
    for ratio, a, tau in [(1.0, 1.0, 0.42), (1.59, 0.75, 0.26), (2.14, 0.5, 0.17), (2.65, 0.4, 0.12),
                          (3.16, 0.25, 0.08), (3.6, 0.2, 0.06), (4.15, 0.12, 0.04)]:
        y += a * np.sin(2 * np.pi * np.cumsum(f0 * ratio * gl) / SR + r.random() * 0.5) * env_exp(t, 0.002, tau)
    y = np.tanh(1.8 * nrm(y)) / np.tanh(1.8)            # harmoniques : le coup se devine sans caisson de basses
    y += 0.35 * nrm(lp(r.standard_normal(len(t)), 700) * env_exp(t, 0.0006, 0.008))
    y += 0.8 * nrm(bp(r.standard_normal(len(t)), 180, 800) * env_exp(t, 0.001, 0.05))     # la mailloche feutrée
    y += 0.4 * nrm(modes_amortis(r, t, [(f0 * 4.15, 1.0, 0.09), (f0 * 5.4, 0.7, 0.07), (f0 * 6.9, 0.4, 0.05)], flou=0.5))
    return fondu(nrm(y) * vel ** 1.2, 0.0003, 0.2)


def p_tronc(vel, r, f0=220.0):
    """Tambour de bois (tronc évidé frappé à la mailloche) : note courte et boisée vers 220-300 Hz. C'est lui qui
    porte la pulsation sur un haut-parleur de téléphone, là où les peaux graves disparaissent."""
    t = tt(0.4)
    y = modes_amortis(r, t, [(f0, 1.0, 0.085), (f0 * 2.02, 0.35, 0.05), (f0 * 2.74, 0.5, 0.035),
                             (f0 * 5.2, 0.25, 0.018)], glisse=0.03, flou=0.25)
    y = nrm(y) + 0.35 * nrm(bp(r.standard_normal(len(t)), 400, 2500) * env_exp(t, 0.0005, 0.006))
    return fondu(nrm(y) * vel ** 1.2, 0.0003, 0.08)


def p_claquoir(vel, r):
    """Claquoirs de bois (les deux lames se rencontrent, double contact à 9 ms)."""
    c = clic_bois(r, 1350 * r.uniform(0.97, 1.03), 2900, 0.02)
    x = np.zeros(len(c) + int(0.012 * SR))
    poser(x, c, 0.0)
    poser(x, clic_bois(r, 1500, 3300, 0.014), 0.009, 0.5)
    return nrm(x) * vel ** 1.2


def p_clap(vel, r):
    """Mains qui claquent à plusieurs."""
    t = tt(0.2)
    x = np.zeros(len(t))
    for dt in [0.0, 0.009, 0.019, 0.027]:
        poser(x, bp(r.standard_normal(len(t)), 900, 3400) * env_exp(t, 0.0004, 0.006), dt + r.uniform(0, 0.002),
              r.uniform(0.6, 1.0))
    x += 0.4 * bp(r.standard_normal(len(t)), 700, 2500) * env_exp(t, 0.002, 0.04)
    return nrm(x) * vel ** 1.2


def p_shaker(vel, r):
    """Hochet de graines : grains secs (4-11 kHz), enveloppe qui monte en 12 ms puis retombe."""
    t = tt(0.12)
    grains = (r.random(len(t)) < 0.3) * r.standard_normal(len(t)) + 0.3 * r.standard_normal(len(t))
    x = bp(grains, 4000, 11000)
    env = np.where(t < 0.012, (t / 0.012) ** 1.5, np.exp(-(t - 0.012) / 0.028))
    return nrm(x * env) * vel ** 1.2


def p_woodblock(vel, r, aigu=False):
    k = 1.35 if aigu else 1.0
    return nrm(clic_bois(r, 1150 * k, 2950 * k, 0.03)) * vel ** 1.2


def p_montee(d, graine):
    """Souffle de bruit dont la bande monte de 300 Hz à 6 kHz et qui enfle jusqu'au temps fort (fin du son)."""
    def g(tm, f):
        p = np.clip(tm / d, 0, 1)
        return p ** 2.5 * (tm < d) * np.exp(-0.5 * (np.log2(f / (300 * 20 ** p)) / 1.0) ** 2)
    return nrm(fondu(bruit_forme(d, g, graine), 0.01, 0.02))


def p_cymbale(r, d=2.4, tau=0.6):
    """Nappe de métal doux (bruit en résonances étroites 4-11 kHz) : l'éclat d'un grand accord."""
    t = tt(d)
    y = sum(reso(r.standard_normal(len(t)), r.uniform(4000, 11000), 25) for _ in range(9))
    y = (y + bp(r.standard_normal(len(t)), 5000, 14000) * 1.5) * env_exp(t, 0.004, tau)
    return nrm(y)


def i_marimba(f, vel, r):
    """Marimba : synthèse modale (lame accordée 1 : 3,98 : 9,2), mailloche d'autant plus dure que la frappe est
    forte, résonateur qui renforce la fondamentale."""
    d = float(np.clip(0.5 + 160 / f, 0.6, 2.2))
    t = tt(d)
    tau = float(np.clip(0.9 * (260 / f) ** 0.8, 0.15, 1.2))
    tc = 0.0016 - 0.0009 * vel

    def maillet(fp):
        x = 2 * fp * tc
        return abs(np.cos(np.pi * fp * tc) / (1 - x ** 2)) if abs(1 - x ** 2) > 1e-3 else np.pi / 4

    y = np.zeros(len(t))
    for ratio, a, tr in [(1.0, 1.0, 1.0), (3.98, 0.45, 0.2), (9.2, 0.22, 0.06), (15.5, 0.08, 0.025)]:
        fp = f * ratio * (1 + 0.0015 * r.standard_normal())
        if fp > 15000:
            continue
        y += a * maillet(fp) * np.sin(2 * np.pi * fp * t + r.random() * 0.3) * env_exp(t, 0.0005 + 0.4 * tc, tau * tr)
    y += 0.3 * np.sin(2 * np.pi * f * t) * env_exp(t, 0.01, tau * 1.15)
    y = nrm(y) + lp(r.standard_normal(len(t)), 1200 + 3000 * vel) * env_exp(t, 0.0003, 0.002) * 0.1 * vel
    return fondu(y * vel ** 1.2, 0.0003, 0.05)


def i_pizz(f, vel, r):
    """Pizzicato de cordes : corde pincée (point de pincement ≈ 1/7), caisse, bruit du doigt."""
    d = float(np.clip(0.35 + 70 / f, 0.45, 1.3))
    t = tt(d)
    p = 0.13 + 0.05 * r.random()
    tau0 = float(np.clip(0.6 * (196 / f) ** 0.5, 0.18, 0.9))
    N = int(min(36, 9000 / f))
    k = np.arange(1, N + 1)[:, None]
    amp = np.abs(np.sin(np.pi * k * p)) / k ** 1.1 / (1 + (k * f / (1500 + 2500 * vel)) ** 2)
    tauk = tau0 / (1 + (k * f / 1100) ** 1.2)
    ph = r.random((N, 1)) * 2 * np.pi
    y = (amp * np.sin(2 * np.pi * k * f * (1 + 0.0003 * k) * t[None, :] + ph) * np.exp(-t[None, :] / tauk)).sum(0)
    y *= 1 - np.exp(-t / 0.0015)
    caisse = sum(g * reso(y, fb, q) for fb, q, g in [(280, 4, 0.9), (460, 5, 0.7), (1050, 3, 0.5), (2700, 2.5, 0.3)])
    y = nrm(0.5 * y + 0.5 * caisse)
    return fondu(y * vel ** 1.2, 0.0003, 0.06)


def i_basse(f, vel, dur, r):
    """Basse ronde et douce : fondamentale + harmoniques 2-4 qui s'éteignent plus vite, saturation douce, attaque
    de doigt feutrée, relâchement propre. L'harmonique 2 est appuyée pour rester audible sur téléphone."""
    d = dur + 0.2
    t = tt(d)
    env = (1 - np.exp(-t / 0.007)) * (0.65 * np.exp(-t / 1.1) + 0.35 * np.exp(-t / 0.15))
    env *= np.clip((dur + 0.12 - t) / 0.12, 0, 1)
    ph = 2 * np.pi * f * t
    # harmoniques 2 à 5 appuyées : sur un téléphone la fondamentale (58-98 Hz) n'existe pas, ce sont elles qu'on entend
    y = np.sin(ph) + 0.7 * np.sin(2 * ph + 0.3) * np.exp(-t / 0.9) + 0.32 * np.sin(3 * ph + 1) * np.exp(-t / 0.45) \
        + 0.14 * np.sin(4 * ph + 2) * np.exp(-t / 0.25) + 0.06 * np.sin(5 * ph + 0.5) * np.exp(-t / 0.15)
    y = np.tanh(1.8 * y * env / 1.6) / np.tanh(1.8)
    y += lp(r.standard_normal(len(t)), 800) * env_exp(t, 0.001, 0.01) * 0.1
    return lp(y * vel, 1500) * 0.8


def i_nappe(notes, dur, fc, r, attaque=0.8, relache=1.5):
    """Nappe chaude (cordes tenues) : dents de scie à bande limitée, 3 voix désaccordées de ±7 cents par note
    réparties en stéréo, filtre doux, attaque lente, relâchement long. Renvoie (L, R), normalisées par voix."""
    d = dur + relache + 0.1
    t = tt(d)
    env = np.clip(t / attaque, 0, 1) ** 1.5 * np.clip((dur + relache - t) / relache, 0, 1)
    L, R = np.zeros(len(t)), np.zeros(len(t))
    for m in notes:
        f = n2f(m)
        N = int(min(24, 5000 / f))
        k = np.arange(1, N + 1)[:, None]
        amp = 1 / k / np.sqrt(1 + (k * f / fc) ** 4)
        for det, cote in [(-0.004, -1), (0.0, 0), (0.004, 1)]:
            ph = r.random((N, 1)) * 2 * np.pi
            v = (amp * np.sin(2 * np.pi * k * f * (1 + det) * t[None, :] + ph)).sum(0)
            gl, gr = pan_g(0.7 * cote)
            L += v * gl
            R += v * gr
    s = 1 / (np.sqrt(len(notes)) * 1.6)
    return L * env * s, R * env * s


def i_cor(f, vel, dur, r):
    """Voix chaude et lointaine (cor doux) pour le thème large : dents de scie désaccordées, filtre qui s'ouvre à
    l'attaque puis se referme, vibrato qui arrive sur les notes tenues."""
    d = dur + 0.5
    t = tt(d)
    env = (1 - np.exp(-t / 0.04)) * (0.8 + 0.2 * np.exp(-t / 0.25)) * np.clip((dur + 0.4 - t) / 0.4, 0, 1)
    fc = 700 + 1700 * vel * (0.45 + 0.55 * np.exp(-t / 0.3))
    vib = 1 + 0.005 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.3) / 0.3, 0, 1)
    y = np.zeros(len(t))
    N = int(min(24, 6000 / f))
    for det in (-0.003, 0.003):
        ph = 2 * np.pi * np.cumsum(f * (1 + det) * vib) / SR
        for k in range(1, N + 1):
            y += np.sin(k * ph + r.random()) / k / np.sqrt(1 + (k * f / fc) ** 4)
    return nrm(y * env) * vel


def i_glock(f, vel, r):
    t = tt(2.2)
    y = np.zeros(len(t))
    for ratio, a, tau in [(1.0, 1.0, 1.1), (2.76, 0.3, 0.3), (5.4, 0.12, 0.09), (8.93, 0.05, 0.03)]:
        if f * ratio < 18000:
            y += a * np.sin(2 * np.pi * f * ratio * t + r.random()) * env_exp(t, 0.0004, tau)
    return fondu(nrm(y) * vel, 0.0002, 0.3)


# =====================================================================================================
# 8. La musique : grilles de temps calées sur les mots, composition par sections, pistes séparées
# =====================================================================================================
class Grille:
    """Grille de temps à tempo légèrement élastique : des ancres (instant en s, numéro de pas), interpolation
    linéaire entre deux ancres, prolongée aux bouts avec la pente du segment voisin."""

    def __init__(self, ancres):
        self.t = np.array([a[0] for a in ancres], float)
        self.b = np.array([a[1] for a in ancres], float)

    def __call__(self, b):
        b = float(b)
        if b <= self.b[0]:
            return float(self.t[0] + (b - self.b[0]) * (self.t[1] - self.t[0]) / (self.b[1] - self.b[0]))
        if b >= self.b[-1]:
            return float(self.t[-1] + (b - self.b[-1]) * (self.t[-1] - self.t[-2]) / (self.b[-1] - self.b[-2]))
        return float(np.interp(b, self.b, self.t))

    def pas(self):
        """Durée du pas dans chaque segment (s)."""
        return [float((self.t[i + 1] - self.t[i]) / (self.b[i + 1] - self.b[i])) for i in range(len(self.t) - 1)]

    def bpm(self, pas_par_temps=1.0):
        p = self.pas()
        return round(60 / (float(np.mean(p)) * pas_par_temps), 1)


def ancres(points, pas):
    """Cale une suite d'instants sur une grille de pas nominal `pas` : entre deux instants on compte le nombre de
    pas le plus proche (au moins 1). Renvoie [(instant, numéro de pas)]."""
    out = [(points[0], 0)]
    for p in points[1:]:
        out.append((p, out[-1][1] + max(1, int(round((p - out[-1][0]) / pas)))))
    return out


class Piste:
    """Une piste stéréo : signal sec + envoi mono vers la réverbération de la section."""

    def __init__(self, n):
        self.sec = np.zeros((n, 2))
        self.envoi = np.zeros(n)

    def poser(self, snd, t0, g=1.0, pan=0.0, envoi=0.2):
        gl, gr = pan_g(pan)
        poser(self.sec[:, 0], snd, t0, g * gl)
        poser(self.sec[:, 1], snd, t0, g * gr)
        poser(self.envoi, snd, t0, g * envoi)

    def poser_st(self, L, R, t0, g=1.0, envoi=0.2):
        poser(self.sec[:, 0], L, t0, g)
        poser(self.sec[:, 1], R, t0, g)
        poser(self.envoi, (L + R) * 0.5, t0, g * envoi)


STEMS = ("percussions", "basse", "melodie", "nappe")

# Prises d'un même son : mises à la même sonie après la synthèse (voir main).
GROUPES = [("toc_a", "toc_b", "toc_c"), ("toc_court_a", "toc_court_b", "toc_court_c"),
           ("traineau_racle_a", "traineau_racle_b"), ("maillet_ciseau_a", "maillet_ciseau_b", "maillet_ciseau_c"),
           ("pic_pierre_a", "pic_pierre_b"), ("han_equipe_a", "han_equipe_b"), ("tic_compteur_a", "tic_compteur_b"),
           ("whoosh_bond_a", "whoosh_bond_b", "whoosh_bond_c")]

# Équilibre des pistes par section (dB), réglé à la mesure (sonie pleine bande ET sonie « téléphone », c'est-à-dire
# passe-haut à 300 Hz) : les percussions sont la vedette de A et doivent rester lisibles partout ; sans cette
# correction la pulsation de S01-S02 disparaissait sur un haut-parleur de téléphone.
EQUILIBRE = {
    "A": {"percussions": 7.0, "melodie": 4.0, "nappe": 3.0, "basse": -2.0},
    "B": {"percussions": 4.0, "melodie": -1.0},
    "C": {"percussions": 7.0},
    "D": {"percussions": 13.0},
    "E": {"percussions": 5.0, "melodie": 1.0, "nappe": -1.0},
    "F": {"percussions": 4.0, "melodie": -1.0, "nappe": -1.5},
}

# Accords (notes MIDI) : la musique est en ré dorien (ré mi fa sol la si do), la partie large passe en fa majeur.
ACC = {
    "Dm": {"harpe": [50, 57, 62, 65, 69], "nappe": [57, 62, 65, 69], "basse": 38},
    "G": {"harpe": [55, 59, 62, 67, 71], "nappe": [55, 59, 62, 67], "basse": 43},
    "F": {"harpe": [53, 57, 60, 65, 69], "nappe": [53, 57, 60, 65, 67], "basse": 41},
    "C": {"harpe": [48, 55, 60, 64, 67], "nappe": [55, 60, 64, 67], "basse": 36},
    "C/E": {"harpe": [52, 55, 60, 64, 67], "nappe": [52, 55, 60, 64, 67], "basse": 40},
    "Dm7": {"harpe": [50, 57, 60, 65, 69], "nappe": [50, 57, 60, 65, 69], "basse": 38},
    "Bb": {"harpe": [46, 53, 58, 62, 65], "nappe": [53, 58, 60, 62, 65], "basse": 34},
    "Csus": {"harpe": [48, 55, 60, 65, 67], "nappe": [55, 60, 65, 67], "basse": 36},
    "D5": {"harpe": [50, 57, 62, 64, 69, 74], "nappe": [50, 57, 62, 64, 69], "basse": 38},
}


def composer_musique(M: Minutage):
    """Compose et rend la musique à partir du minutage. Renvoie (pistes {nom: (n, 2)}, infos pour le catalogue)."""
    I = irs()
    D = M.duree
    n = int(round(D * SR))
    r = np.random.default_rng(700)
    sections = {}

    def section(nom):
        sections[nom] = {k: Piste(n) for k in STEMS}
        return sections[nom]

    def hu(t0, s=0.004):
        return t0 + float(np.clip(r.normal(0, s), -2.5 * s, 2.5 * s))

    def hv(v, s=0.06):
        return float(np.clip(v * (1 + r.normal(0, s)), 0.05, 1.15))

    def accord_harpe(P, notes, t0, vel, ecart=0.022, g=0.3, envoi=0.3):
        for i, m in enumerate(notes):
            P["melodie"].poser(i_harpe(n2f(m), hv(vel * (0.85 + 0.15 * i / max(1, len(notes) - 1))), r),
                               t0 + i * ecart, g, -0.35 + 0.7 * i / max(1, len(notes) - 1), envoi)

    def nappe(P, notes, t0, dur, fc, g, attaque=0.8, relache=1.5, rampe=None):
        Lp, Rp = i_nappe(notes, dur, fc, r, attaque, relache)
        if rampe is not None:  # crescendo : rampe(p) pour p = 0..1 sur la durée tenue
            c = rampe(np.clip(np.arange(len(Lp)) / SR / max(dur, 1e-3), 0, 1))
            Lp, Rp = Lp * c, Rp * c
        P["nappe"].poser_st(Lp, Rp, t0, g, envoi=0.5)

    def roulement(P, ta, tb, v0, v1, pas0=0.066, pas1=0.058, pan=0.0, g=0.3):
        t0, i = ta, 0
        while t0 < tb - 0.02:
            p = (t0 - ta) / max(tb - ta, 1e-3)
            v = v0 + (v1 - v0) * p ** 1.4
            P["percussions"].poser(p_tek(hv(v), r, 300 if i % 2 else 345) if i % 3 else p_ka(hv(v), r),
                                   hu(t0, 0.003), g, pan + (0.15 if i % 2 else -0.15), 0.18)
            t0 += pas0 + (pas1 - pas0) * p
            i += 1

    info = {"temps_forts": [], "sections": [], "grilles": {}}

    def fort(nom, t, note):
        info["temps_forts"].append({"nom": nom, "s": round(t, 3), "image": int(round(t * FPS)), "note": note})

    # ------------------------------------------------------------------------------------------------
    # A. « Le métronome » (S01-S02) : pulsation de peaux et de bois, temps forts sur les « toc »
    # ------------------------------------------------------------------------------------------------
    s01, s02, s03, s04 = M.plan("S01"), M.plan("S02"), M.plan("S03"), M.plan("S04")
    tocs, source_tocs, P0 = M.pulsation()            # P0 : pas de la pulsation (≈ 0,5 s)
    anc_a = ancres(tocs, P0)
    gA = Grille(anc_a)
    temps_toc = {a[1] for a in anc_a}
    PA = section("A")
    info["grilles"]["A"] = gA
    k_min = 0
    while gA(k_min - 1) > 0.12:
        k_min -= 1
    PA["percussions"].poser(p_grosse(0.5, r), 0.0, 0.5, 0.0, 0.1)       # l'image 0 n'est pas muette
    PA["percussions"].poser(p_claquoir(0.5, r), 0.0, 0.16, -0.3, 0.2)
    nappe(PA, [38, 45, 50], 0.0, s03[0] + 0.3, 800, 0.05, attaque=1.6, relache=1.0)
    k_fin = anc_a[-1][1]
    for k in range(k_min, k_fin + 1):
        t = gA(k)
        if k in temps_toc:
            PA["percussions"].poser(p_grosse(1.0, r), t, 0.5, 0.0, 0.1)
            PA["percussions"].poser(p_doum(0.95, r), t, 0.44, -0.1, 0.12)
            PA["percussions"].poser(p_tronc(1.0, r, n2f(62)), t, 0.42, 0.1, 0.15)
            PA["percussions"].poser(p_tronc(0.8, r, n2f(57)), t, 0.3, -0.15, 0.15)
            PA["basse"].poser(i_basse(n2f(38), 0.95, P0 * 1.6, r), t, 0.55, 0.0, 0.04)
            PA["melodie"].poser(i_harpe(n2f(50), 0.55, r), t, 0.2, -0.2, 0.3)
            PA["melodie"].poser(i_harpe(n2f(57), 0.45, r), t + 0.012, 0.16, 0.2, 0.3)
            fort(f"toc_{len([x for x in info['temps_forts'] if x['nom'].startswith('toc_')]) + 1}", t,
                 "temps fort de la pulsation : y poser le « toc »")
        elif k < 0:
            v = 0.38 + 0.3 * (k - k_min) / max(1, -k_min)
            PA["percussions"].poser(p_doum(hv(v), r), hu(t), 0.5, -0.1, 0.12)
            PA["percussions"].poser(p_tronc(hv(v), r, n2f(57)), hu(t), 0.4, 0.1, 0.15)
        else:
            PA["percussions"].poser(p_doum(hv(0.62 if k % 2 == 0 else 0.5), r), hu(t), 0.5, -0.1, 0.12)
            PA["percussions"].poser(p_tronc(hv(0.62 if k % 2 == 0 else 0.5), r, n2f(57)), hu(t), 0.4, 0.1, 0.15)
        if k >= -2 and k < k_fin:
            PA["percussions"].poser(p_tek(hv(0.55), r), hu(gA(k + 0.5)), 0.4, 0.25, 0.18)
        if 0 <= k < k_fin:
            PA["percussions"].poser(p_claquoir(hv(0.45), r), hu(gA(k + 0.5)), 0.2, -0.45 if k % 2 else 0.45, 0.22)
            if k % 2 == 1:
                PA["percussions"].poser(p_ka(hv(0.4), r), hu(gA(k + 0.75)), 0.3, 0.1, 0.15)
            PA["percussions"].poser(p_shaker(hv(0.3), r), hu(gA(k + 0.25)), 0.13, 0.5, 0.15)
            PA["percussions"].poser(p_shaker(hv(0.45), r), hu(gA(k + 0.5)), 0.13, 0.5, 0.15)
    PA["percussions"].poser(p_ka(0.35, r), gA(-0.5), 0.28, 0.1, 0.15)    # levée « ta-ka-DOUM » vers le 1er toc
    PA["percussions"].poser(p_ka(0.5, r), gA(-0.25), 0.28, 0.15, 0.15)
    for k, m, v in [(2, 62, 0.5), (3, 69, 0.5), (4, 76, 0.55)]:          # la caméra recule : trois notes s'ouvrent
        if k < anc_a[1][1] - 1:
            PA["melodie"].poser(i_harpe(n2f(m), v, r), hu(gA(k)), 0.24, -0.2 + 0.2 * (k - 2), 0.35)

    # ------------------------------------------------------------------------------------------------
    # B. « Le compte » (S03-S04) : accelerando jusqu'au roulement, grand accord sur « millions »
    # ------------------------------------------------------------------------------------------------
    PB = section("B")
    t_trad = M.ding_s03()
    t_fin_l03 = M.voix["L03"]["to"] / FPS
    t_mil, source_accord = M.grand_accord()
    premier_acc = 0.8 * P0
    coups = temps_acceleres(s03[0], t_trad, premier_acc)
    for i, tk in enumerate(coups):
        p = i / max(1, len(coups) - 1)
        suivant = (coups[i + 1] - tk) if i + 1 < len(coups) else 0.06
        if i == 0:
            PB["percussions"].poser(p_grosse(0.75, r), tk, 0.6, 0.0, 0.1)
            PB["basse"].poser(i_basse(n2f(38), 0.85, 0.5, r), tk, 0.5, 0.0, 0.04)
        if suivant > 0.14:
            PB["percussions"].poser(p_doum(hv(0.55 + 0.25 * p), r), tk, 0.45, -0.1, 0.12)
            PB["percussions"].poser(p_claquoir(hv(0.4 + 0.3 * p), r), tk, 0.14, 0.4, 0.2)
            PB["percussions"].poser(p_tronc(hv(0.55 + 0.25 * p), r, n2f(57)), tk, 0.28, 0.1, 0.15)
        else:
            PB["percussions"].poser(p_tek(hv(0.45 + 0.4 * p), r, 300 if i % 2 else 345), tk, 0.3,
                                    0.2 if i % 2 else -0.2, 0.18)
    fort("accelerando", s03[0], "début de l'accelerando (coupe de S03)")
    # arrivée sur « tradition » (le ding « 20 ANS ») : accord ouvert, puis le roulement retombe pendant le ravalement
    PB["percussions"].poser(p_grosse(0.9, r), t_trad, 0.65, 0.0, 0.1)
    PB["basse"].poser(i_basse(n2f(38), 0.9, s04[0] - t_trad, r), t_trad, 0.5, 0.0, 0.04)
    accord_harpe(PB, [50, 57, 62, 64, 69], t_trad, 0.75, g=0.28)
    nappe(PB, [50, 57, 62, 64], t_trad - 0.25, s04[0] - t_trad + 0.2, 1500, 0.12, attaque=0.3, relache=0.8)
    fort("tradition", t_trad, "arrivée de l'accelerando : accord ouvert (poser le ding « 20 ANS »)")
    roulement(PB, t_trad + 0.07, s04[0] - 0.02, 0.5, 0.14)
    gliss = [86, 84, 81, 79, 76, 74, 72, 69, 67, 64, 62, 60, 57, 55, 52, 50]   # la vague descend : harpe du haut en bas
    tg0, tg1 = max(t_trad + 0.15, t_fin_l03 - 0.1), s04[0] - 0.03
    for i, m in enumerate(gliss):
        tk = tg0 + (tg1 - tg0) * i / (len(gliss) - 1)
        PB["melodie"].poser(i_harpe(n2f(m), hv(0.5 - 0.15 * i / len(gliss)), r), tk, 0.22,
                            -0.4 + 0.8 * i / len(gliss), 0.35)
    # S04 : pulsation en double vitesse qui pousse jusqu'à « millions »
    nb_b = max(4, int(round((t_mil - s04[0]) / (P0 / 2))))
    gB = Grille([(s04[0], 0), (t_mil, nb_b)])
    info["grilles"]["B"] = gB
    montee_basse = [38, 40, 41, 43, 45]
    for j in range(nb_b):
        t = gB(j)
        p = j / nb_b
        PB["percussions"].poser(p_tek(hv(0.3 + 0.4 * p), r), hu(t, 0.003), 0.3, 0.2, 0.18)
        if j % 2 == 0:
            PB["percussions"].poser(p_doum(hv(0.5 + 0.4 * p), r), hu(t, 0.003), 0.48, -0.1, 0.12)
            PB["percussions"].poser(p_tronc(hv(0.45 + 0.4 * p), r, n2f(57 if j % 4 else 62)), hu(t, 0.003), 0.26, 0.1, 0.15)
            pairs_restants = (nb_b - j + 1) // 2
            if pairs_restants <= len(montee_basse):
                m = montee_basse[len(montee_basse) - pairs_restants]
                PB["basse"].poser(i_basse(n2f(m), 0.6 + 0.3 * p, gB(j + 2) - t, r), t, 0.5, 0.0, 0.04)
        else:
            PB["percussions"].poser(p_claquoir(hv(0.3 + 0.3 * p), r), hu(t, 0.003), 0.14, -0.4, 0.2)
        PB["percussions"].poser(p_shaker(hv(0.3 + 0.4 * p), r), gB(j + 0.5), 0.1, 0.5, 0.15)
    PB["percussions"].poser(p_grosse(0.6, r), s04[0], 0.55, 0.0, 0.1)
    d_r = min(1.2, (t_mil - s04[0]) * 0.5)
    roulement(PB, t_mil - d_r, t_mil - 0.03, 0.12, 0.8, g=0.3)
    PB["percussions"].poser(p_montee(d_r + 0.3, 701), t_mil - d_r - 0.3, 0.2, 0.0, 0.25)
    nappe(PB, [50, 57, 62, 64], s04[0], t_mil - s04[0], 2000, 0.16, attaque=0.3, relache=0.3,
          rampe=lambda p: 0.25 + 0.75 * p ** 1.5)
    # le GRAND ACCORD sur « millions » : quinte ouverte de ré + neuvième, sur toute la largeur
    ta = t_mil
    PB["percussions"].poser(p_grosse(1.0, r), ta, 0.8, 0.0, 0.14)
    PB["percussions"].poser(p_doum(1.0, r), ta, 0.5, -0.1, 0.14)
    PB["percussions"].poser(p_clap(0.8, r), ta, 0.14, 0.2, 0.3)
    PB["percussions"].poser(p_cymbale(np.random.default_rng(702)), ta, 0.045, 0.2, 0.5)
    PB["basse"].poser(i_basse(n2f(38), 1.0, 2.0, r), ta, 0.6, 0.0, 0.05)
    PB["basse"].poser(i_basse(n2f(26), 0.9, 2.0, r), ta, 0.35, 0.0, 0.03)
    accord_harpe(PB, [38, 45, 50, 57, 62, 64, 69, 74, 76], ta, 0.95, ecart=0.02, g=0.34)
    PB["melodie"].poser(i_marimba(n2f(74), 0.9, r), ta, 0.3, 0.2, 0.35)
    PB["melodie"].poser(i_glock(n2f(86), 0.6, r), ta + 0.02, 0.07, 0.4, 0.5)
    PB["melodie"].poser(i_glock(n2f(93), 0.5, r), ta + 0.16, 0.05, -0.3, 0.5)
    fort("millions", ta, "GRAND ACCORD (ré, quinte ouverte + neuvième)")

    # ------------------------------------------------------------------------------------------------
    # C. « La carrière et la question » (S05-S07) : motif documentaire curieux, harpe + marimba, basse ronde
    # ------------------------------------------------------------------------------------------------
    PC = section("C")
    s05, s06, s07, s08 = M.plan("S05"), M.plan("S06"), M.plan("S07"), M.plan("S08")
    t_cu, t_pi, t_bo = M.mot("L05", "cuivre"), M.mot("L05", "pierre"), M.mot("L05", "bois")
    demi = (t_bo - t_cu) / 2
    Pc = float(np.clip(demi / max(1, round(demi / 0.88)), 0.7, 1.08))     # le temps (≈ 0,88 s, noire à ≈ 68)
    u = Pc / 2                                                           # le pas : la croche
    pts = [t_mil, M.mot("L05", "Sans"), t_cu, t_pi, t_bo, M.mot("L06", "tonnes"), s07[0],
           M.mot("L07", "carrière"), s08[0]]
    anc_c = ancres(pts, u)
    gC = Grille(anc_c)
    info["grilles"]["C"] = gC
    e0 = anc_c[1][1]                    # croche de « Sans » : début du motif
    e_car = anc_c[7][1] - e0            # croche de « carrière » : la révélation
    e_fin = anc_c[8][1] - e0            # croche de la coupe vers le labo

    def tc(j):                          # instant de la croche j comptée depuis « Sans »
        return gC(e0 + j)

    prog_c = ["Dm", "Dm", "G", "Dm", "F", "C"]
    mel_c = [
        [(0, 69, .7), (1.5, 72, .5), (2, 74, .75), (3, 72, .5), (3.5, 69, .5)],
        [(0, 65, .7), (1, 67, .5), (2, 69, .7), (3, 71, .55), (3.5, 72, .55)],          # si bécarre : couleur dorienne
        [(0, 74, .8), (1, 71, .55), (2, 67, .6), (3, 69, .5), (3.5, 71, .5)],
        [(0.5, 69, .5), (1, 65, .55), (1.5, 63, .42), (2, 62, .7)],                     # fa - mi bémol - ré : la touche d'Égypte
        [(0, 65, .6), (1, 69, .55), (2, 72, .65), (3, 76, .6), (3.5, 77, .5)],          # la question monte
        [(0, 79, .7), (1, 76, .55)],
    ]
    motif_h = [0, 2, 3, 2, 4, 2, 3, 1]
    nb_mes = int(np.ceil(e_car / 4))
    for mes in range(nb_mes):
        # la dernière mesure avant la révélation est toujours « C », l'avant-dernière « F » ; le milieu se répète
        if mes >= nb_mes - 2:
            idx = len(prog_c) - (nb_mes - mes)
        else:
            idx = mes % 4
        acc = ACC[prog_c[idx]]
        j0 = mes * 4
        j1 = min(j0 + 4, e_car)
        nappe(PC, acc["nappe"], tc(j0), tc(j1) - tc(j0), 1500, 0.055, attaque=0.5, relache=0.9)
        for pos, vel, dur in [(0, 0.8, 1.7), (2, 0.6, 1.2), (3.5, 0.5, 0.45)]:
            if j0 + pos < e_car:
                m = acc["basse"] + (7 if pos == 2 and prog_c[idx] in ("Dm", "G") else 0)
                PC["basse"].poser(i_basse(n2f(m), hv(vel, 0.04), dur * u, r), hu(tc(j0 + pos), 0.003), 0.5, 0.0, 0.04)
        for s in range(8):          # la harpe égrène l'accord en doubles croches
            pos = s * 0.5
            if j0 + pos >= e_car:
                break
            m = acc["harpe"][motif_h[s] % len(acc["harpe"])]
            PC["melodie"].poser(i_harpe(n2f(m), hv(0.55 if s % 2 == 0 else 0.38), r), hu(tc(j0 + pos)), 0.22,
                                -0.4 + 0.12 * (s % 3), 0.3)
        for pos, m, v in mel_c[idx]:
            if j0 + pos < e_car:
                PC["melodie"].poser(i_marimba(n2f(m), hv(v), r), hu(tc(j0 + pos)), 0.3, 0.28, 0.3)
        for pos in range(4):
            if j0 + pos >= e_car:
                break
            if pos == 0:
                PC["percussions"].poser(p_doum(hv(0.6), r), hu(tc(j0)), 0.45, -0.1, 0.12)
                PC["percussions"].poser(p_tronc(hv(0.5), r, n2f(57)), hu(tc(j0)), 0.2, 0.1, 0.15)
            elif pos == 2:
                PC["percussions"].poser(p_tek(hv(0.42), r), hu(tc(j0 + 2)), 0.28, 0.25, 0.18)
            else:
                PC["percussions"].poser(p_ka(hv(0.3), r), hu(tc(j0 + pos)), 0.22, 0.1, 0.15)
            PC["percussions"].poser(p_shaker(hv(0.32), r), hu(tc(j0 + pos)), 0.08, 0.5, 0.15)
            PC["percussions"].poser(p_shaker(hv(0.45), r), hu(tc(j0 + pos + 0.5)), 0.08, 0.5, 0.15)
        if mes % 2 == 1:
            PC["percussions"].poser(p_claquoir(hv(0.4), r), hu(tc(j0 + 3)), 0.12, -0.4, 0.22)
    for nom, tm in [("cuivre", t_cu), ("pierre", t_pi), ("bois", t_bo)]:
        fort(nom, tm, "temps de la mesure : le geste tombe dessus (maillet, pic, levier)")
    fort("tonnes", M.mot("L06", "tonnes"), "temps de la mesure : l'étiquette s'abat")
    # la révélation sur « carrière » : la musique s'ouvre d'un coup en ré (quinte + neuvième), la harpe s'envole
    tr = tc(e_car)
    PC["percussions"].poser(p_grosse(0.75, r), tr, 0.6, 0.0, 0.12)
    PC["percussions"].poser(p_doum(0.8, r), tr, 0.45, -0.1, 0.12)
    PC["basse"].poser(i_basse(n2f(38), 0.9, max(0.4, tc(e_fin) - tr - 0.15), r), tr, 0.55, 0.0, 0.04)
    nappe(PC, ACC["D5"]["nappe"], tr - 0.2, tc(e_fin) - tr, 2800, 0.1, attaque=0.3, relache=0.4)
    envol = [50, 57, 62, 64, 69, 74, 76, 81, 86]
    for i, m in enumerate(envol):
        PC["melodie"].poser(i_harpe(n2f(m), hv(0.6 + 0.25 * i / len(envol)), r), tr + i * 0.055, 0.26,
                            -0.4 + 0.8 * i / len(envol), 0.35)
    PC["melodie"].poser(i_marimba(n2f(81), 0.8, r), tr, 0.3, 0.28, 0.3)
    for j, m, v in [(1, 86, 0.7), (2, 81, 0.55)]:
        if e_car + j < e_fin:
            PC["melodie"].poser(i_marimba(n2f(m), v, r), tc(e_car + j), 0.3, 0.28, 0.3)
            PC["percussions"].poser(p_tek(0.4, r), tc(e_car + j), 0.28, 0.25, 0.18)
    fort("carriere", tr, "révélation : l'harmonie s'ouvre en ré, la harpe s'envole (début du panoramique)")

    # ------------------------------------------------------------------------------------------------
    # D. « Le labo » (S08) : léger et joueur, sec (studio) : marimba piqué, pizzicati, woodblock
    # ------------------------------------------------------------------------------------------------
    PD = section("D")
    s09, s10, s11 = M.plan("S09"), M.plan("S10"), M.plan("S11")
    t_div, t_par = M.mot("L08", "divisé"), M.mot("L08", "par")
    anc_d = ancres([s08[0], t_div, t_par], u)
    gD = Grille(anc_d)
    info["grilles"]["D"] = gD
    k_div, k_par = anc_d[1][1], anc_d[2][1]
    peine = [  # le couloir sec : ça force, petites notes qui butent (broderie chromatique)
        ("Dm7", [(0, 62, .75), (0.5, 69, .5), (1, 68, .45), (1.5, 69, .55)]),
        ("G", [(0, 67, .75), (0.5, 71, .5), (1, 70, .45), (1.5, 71, .55)]),
    ]
    for k in range(0, k_div, 2):
        nom, notes = peine[(k // 2) % 2]
        acc = ACC[nom]
        for pos, m, v in notes:
            if k + pos < k_div:
                PD["melodie"].poser(i_marimba(n2f(m), hv(v), r), hu(gD(k + pos), 0.003), 0.32, 0.2, 0.12)
        for pos, dec, v in [(0, 0, 0.85), (1, 7, 0.65)]:
            if k + pos < k_div:
                PD["basse"].poser(i_basse(n2f(acc["basse"] + dec), v, 0.5 * u, r), gD(k + pos), 0.45, 0.0, 0.02)
                PD["melodie"].poser(i_pizz(n2f(acc["harpe"][2 + pos]), hv(0.6), r), hu(gD(k + pos + 0.5)), 0.22, -0.3, 0.12)
                PD["percussions"].poser(p_woodblock(hv(0.6), r, aigu=(pos == 1)), hu(gD(k + pos + 0.5), 0.003), 0.2,
                                        0.3 if pos else -0.3, 0.1)
                PD["percussions"].poser(p_ka(hv(0.4), r), gD(k + pos), 0.25, 0.0, 0.08)
                for q in (0.25, 0.75):
                    PD["percussions"].poser(p_shaker(hv(0.35), r), gD(k + pos + q), 0.08, 0.5, 0.08)
    # « divisé » : ça file ! la marimba grimpe d'un trait jusqu'au « par deux » (le ding de résultat)
    trait = [62, 64, 67, 69, 72, 74, 76, 79]
    for i, m in enumerate(trait):
        PD["melodie"].poser(i_marimba(n2f(m), hv(0.5 + 0.4 * i / len(trait)), r),
                            t_div + (t_par - t_div) * i / len(trait), 0.32, -0.3 + 0.6 * i / len(trait), 0.14)
    PD["basse"].poser(i_basse(n2f(43), 0.8, (t_par - t_div) * 0.9, r), t_div, 0.45, 0.0, 0.02)
    PD["percussions"].poser(p_shaker(0.6, r), t_div, 0.1, 0.5, 0.1)
    PD["melodie"].poser(i_marimba(n2f(81), 0.95, r), t_par, 0.34, 0.2, 0.2)
    PD["melodie"].poser(i_marimba(n2f(74), 0.8, r), t_par, 0.26, -0.2, 0.2)
    for m in (50, 57, 64):
        PD["melodie"].poser(i_pizz(n2f(m), 0.85, r), t_par + r.uniform(0, 0.01), 0.24, -0.2, 0.15)
    PD["basse"].poser(i_basse(n2f(38), 0.9, 0.6 * u, r), t_par, 0.5, 0.0, 0.02)
    PD["percussions"].poser(p_woodblock(0.8, r), t_par, 0.22, -0.3, 0.12)
    t_tag = gD(k_par + 1)                              # « environ » : le clin d'œil, puis un silence
    PD["melodie"].poser(i_marimba(n2f(74), 0.6, r), t_tag, 0.3, 0.25, 0.15)
    PD["melodie"].poser(i_marimba(n2f(62), 0.7, r), t_tag, 0.3, -0.25, 0.15)
    PD["basse"].poser(i_basse(n2f(38), 0.8, 0.35 * u, r), t_tag, 0.45, 0.0, 0.02)
    PD["percussions"].poser(p_woodblock(0.7, r, aigu=True), t_tag, 0.2, 0.3, 0.12)
    fort("divise", t_div, "le trait de marimba s'élance (le traîneau file)")
    fort("par_deux", t_par, "arrivée du trait : poser le ding de résultat")

    # ------------------------------------------------------------------------------------------------
    # E. « Les bras » (S09-S10) : large et chaleureux, fa majeur, nappe de cordes, harpe, thème tenu
    # ------------------------------------------------------------------------------------------------
    PE = section("E")
    t_bras = M.mot("L09", "bras")
    anc_e = ancres([t_bras, M.mot("L09", "20"), M.mot("L10", "mobilisés"), M.mot("L10", "nourris"), s11[0]], Pc)
    gE = Grille(anc_e)
    info["grilles"]["E"] = gE
    nb_e = anc_e[-1][1]
    prog_e = ["F", "F", "C/E", "C/E", "Dm7", "Bb", "Csus"]
    theme_e = [(0, 69, 1.0, .8), (1, 72, .5, .65), (1.5, 74, .5, .65), (2, 76, 1.0, .85), (3, 74, .5, .65),
               (3.5, 72, .5, .6), (4, 69, 1.0, .8), (5, 74, .5, .7), (5.5, 77, .5, .7), (6, 79, .5, .85),
               (6.5, 76, .5, .75)]
    # entrée : la nappe se lève dès la coupe, la harpe monte vers « bras »
    intro = [41, 48, 53, 57, 60, 65, 69]
    for i, m in enumerate(intro):
        tk = s09[0] + 0.04 + (t_bras - s09[0] - 0.06) * i / len(intro)
        PE["melodie"].poser(i_harpe(n2f(m), hv(0.4 + 0.4 * i / len(intro)), r), tk, 0.24, -0.4 + 0.8 * i / len(intro), 0.35)
    nappe(PE, ACC["F"]["nappe"], s09[0], t_bras - s09[0], 1600, 0.09, attaque=t_bras - s09[0], relache=0.5)
    for b in range(nb_e):
        t = gE(b)
        idx = min(len(prog_e) - 1, int(b * len(prog_e) / nb_e)) if nb_e != len(prog_e) else b
        acc = ACC[prog_e[idx]]
        change = (b == 0) or prog_e[idx] != prog_e[min(len(prog_e) - 1, int((b - 1) * len(prog_e) / nb_e)) if nb_e != len(prog_e) else b - 1]
        dur_t = gE(b + 1) - t
        nappe(PE, acc["nappe"], t - 0.05, dur_t, 2600, 0.12, attaque=0.35, relache=0.9)
        PE["basse"].poser(i_basse(n2f(acc["basse"]), 0.9 if change else 0.7, dur_t * 0.95, r), t, 0.55, 0.0, 0.04)
        PE["percussions"].poser(p_doum(hv(0.7), r), hu(t), 0.48, -0.1, 0.14)
        if b % 2 == 0:
            PE["percussions"].poser(p_grosse(hv(0.75), r), t, 0.55, 0.0, 0.12)
        PE["percussions"].poser(p_tek(hv(0.4), r), hu(gE(b + 0.5)), 0.26, 0.25, 0.2)
        PE["percussions"].poser(p_ka(hv(0.3), r), hu(gE(b + 0.75)), 0.2, 0.1, 0.15)
        for q in range(4):
            PE["percussions"].poser(p_shaker(hv(0.45 if q % 2 else 0.3), r), hu(gE(b + q / 4)), 0.08, 0.5, 0.15)
        tons = acc["harpe"] + [m + 12 for m in acc["harpe"][1:4]]
        for s, i_t in enumerate([0, 2, 4, 5, 7, 5]):       # la harpe ondule en sextolets
            PE["melodie"].poser(i_harpe(n2f(tons[i_t % len(tons)]), hv(0.55 if s == 0 else 0.4), r),
                                hu(gE(b + s / 6)), 0.2, -0.45 + 0.15 * s, 0.35)
        if prog_e[idx] == "Csus":                          # la suspension se résout sur le demi-temps
            nappe(PE, ACC["C"]["nappe"], gE(b + 0.5), dur_t * 0.5, 2600, 0.1, attaque=0.2, relache=0.6)
    for pos, m, dur, v in theme_e:
        pos2 = pos * nb_e / len(prog_e)
        if pos2 < nb_e:
            t = hu(gE(pos2), 0.006)
            PE["melodie"].poser(i_cor(n2f(m), v, dur * Pc * 0.95, r), t, 0.17, 0.1, 0.4)
            PE["melodie"].poser(i_harpe(n2f(m + 12), v * 0.75, r), t, 0.16, 0.3, 0.35)
    fort("bras", t_bras, "entrée du thème large (fa majeur)")
    fort("mobilises", M.mot("L10", "mobilisés"), "temps de la mesure : l'à-coup de la file")
    fort("nourris", M.mot("L10", "nourris"), "temps de la mesure (si bémol : l'accord le plus chaud)")

    # ------------------------------------------------------------------------------------------------
    # F. « La chute » (S11) : arrivée en ré mineur, « on le sait », puis la MONTÉE le long de l'arête
    # ------------------------------------------------------------------------------------------------
    PF = section("F")
    t0f = s11[0]
    t_com, t_haut, source_sommet = M.montee()                                    # sommet de la montée = coupure
    PF["percussions"].poser(p_grosse(0.85, r), t0f, 0.6, 0.0, 0.14)
    PF["percussions"].poser(p_doum(0.8, r), t0f, 0.45, -0.1, 0.14)
    PF["basse"].poser(i_basse(n2f(38), 0.9, max(0.5, t_com - t0f - 0.1), r), t0f, 0.55, 0.0, 0.04)
    accord_harpe(PF, [38, 50, 57, 62, 64, 69], t0f, 0.75, ecart=0.03, g=0.28)
    PF["melodie"].poser(i_cor(n2f(74), 0.75, Pc * 1.6, r), t0f, 0.17, 0.1, 0.4)
    nappe(PF, [50, 57, 62, 64, 65], t0f - 0.05, t_com - t0f, 1700, 0.09, attaque=0.4, relache=0.7)
    t_b8 = gE(nb_e + 1)
    if t_b8 < t_com - 0.3:
        PF["percussions"].poser(p_doum(0.5, r), t_b8, 0.45, -0.1, 0.14)
        PF["percussions"].poser(p_tek(0.35, r), gE(nb_e + 1.5), 0.26, 0.25, 0.2)
    try:
        t_sait = M.mot("L11", "sait")
        if t_sait < t_com - 0.2:                             # « On le sait. » : deux accords posés, sûrs d'eux
            accord_harpe(PF, [48, 55, 60, 64], M.mot("L11", "On", 0, exact=True), 0.5, ecart=0.02, g=0.22)
            accord_harpe(PF, [53, 60, 65, 67, 69], t_sait, 0.7, ecart=0.02, g=0.26)
            PF["basse"].poser(i_basse(n2f(41), 0.75, 0.5, r), t_sait, 0.5, 0.0, 0.04)
            PF["percussions"].poser(p_doum(0.6, r), t_sait, 0.45, -0.1, 0.14)
    except KeyError:
        pass
    # la montée
    dm = t_haut - t_com
    tics = temps_acceleres(t_com, t_haut, 0.26, plancher=0.055, part_roulement=0.3)
    for i, tk in enumerate(tics):
        p = (tk - t_com) / dm
        PF["percussions"].poser(p_woodblock(hv(0.45 + 0.5 * p), r, aigu=bool(i % 2)), tk, 0.2, 0.3 if i % 2 else -0.3, 0.2)
        if i % 2 == 0:
            PF["percussions"].poser(p_tek(hv(0.3 + 0.5 * p), r), tk, 0.26, 0.0, 0.2)
    gamme = [50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 86]
    for i, m in enumerate(gamme):
        tk = t_com + dm * (i / (len(gamme) - 1)) ** 0.8 * 0.97
        PF["melodie"].poser(i_harpe(n2f(m), hv(0.45 + 0.5 * i / len(gamme)), r), tk, 0.24,
                            -0.5 + i / len(gamme), 0.35)
    paliers = [("ré sus", [50, 57, 62, 67], 38), ("mi", [52, 59, 64, 67], 40), ("fa", [53, 60, 65, 69], 41),
               ("sol", [55, 62, 67, 71], 43), ("la sus", [57, 62, 64, 69, 74], 45)]
    for i, (_, notes, bas) in enumerate(paliers):
        ta_, tb_ = t_com + dm * i / 5, t_com + dm * (i + 1) / 5
        dernier = i == len(paliers) - 1
        nappe(PF, notes, ta_ - 0.04, (tb_ - ta_) if not dernier else (tb_ - ta_) + 2.2, 1500 + 500 * i,
              0.08 + 0.03 * i, attaque=0.1, relache=0.25 if not dernier else 2.5)
        PF["basse"].poser(i_basse(n2f(bas), 0.6 + 0.08 * i, (tb_ - ta_) if not dernier else 2.0, r), ta_, 0.5, 0.0, 0.04)
        PF["melodie"].poser(i_cor(n2f(notes[-1] + 12), 0.5 + 0.1 * i, (tb_ - ta_) if not dernier else 1.8, r), ta_,
                            0.13, 0.1, 0.4)
    roulement(PF, t_com + dm * 0.4, t_haut - 0.02, 0.15, 0.85, g=0.28)
    PF["percussions"].poser(p_montee(dm, 703), t_com, 0.24, 0.0, 0.25)
    fort("montee", t_com, "début de la montée le long de l'arête")
    fort("haut", t_haut, "sommet de la montée : COUPURE NETTE conseillée ici (le « toc » ne vient pas)")

    # ------------------------------------------------------------------------------------------------
    # Rendu : réverbération par section, enveloppes de section, somme par piste
    # ------------------------------------------------------------------------------------------------
    t = np.arange(n) / SR
    env_sec = {k: np.ones(n) for k in sections}
    env_sec["C"] = np.clip((s08[0] + 0.01 - t) / 0.09, 0, 1)        # rupture nette avant le labo (fondu de 90 ms)
    env_sec["D"] = np.clip((s09[0] + 0.05 - t) / 0.2, 0, 1)         # le labo s'efface avant le thème large
    ir_sec = {k: I["salle"] for k in sections}
    ir_sec["D"] = I["studio"]
    fin = np.clip((D - 0.05 - t) / 0.4, 0, 1)
    stems = {k: np.zeros((n, 2)) for k in STEMS}
    for nom, P in sections.items():
        ir = ir_sec[nom]
        for k in STEMS:
            p = P[k]
            if not np.any(p.sec) and not np.any(p.envoi):
                continue
            wet = np.stack([fftconvolve(p.envoi, ir[:, 0])[:n], fftconvolve(p.envoi, ir[:, 1])[:n]], 1)
            stems[k] += (p.sec + wet) * (env_sec[nom] * fin)[:, None] * 10 ** (EQUILIBRE[nom].get(k, 0.0) / 20)

    # les peaux graves : étagère basse de -5 dB sous 90 Hz (l'infra-grave mangeait la marge de crête et la sonie
    # sans rien apporter sur un petit haut-parleur)
    stems["percussions"] = stems["percussions"] - 0.44 * lp(stems["percussions"], 90, 2)

    bornes = [("A", "le métronome (S01-S02)", 0.0, s03[0], gA.bpm(),
               "pulsation sourde de tambour sur cadre, claquoirs et hochet ; temps forts = les 4 « toc » ; bourdon de ré"),
              ("B", "le compte (S03-S04)", s03[0], M.plan("S05")[0], gB.bpm(2),
               "accelerando (loi de montée) jusqu'au roulement, accord ouvert sur « tradition », glissando de harpe "
               "descendant pendant le ravalement, pulsation doublée et roulement en crescendo, GRAND ACCORD sur « millions »"),
              ("C", "la carrière et la question (S05-S07)", M.plan("S05")[0], s08[0], gC.bpm(2),
               "motif documentaire curieux en ré dorien : harpe en doubles croches, marimba, basse ronde, tambour sur "
               "cadre léger ; « cuivre / pierre / bois » et « tonnes » sur les temps ; l'harmonie s'ouvre sur « carrière »"),
              ("D", "le labo (S08)", s08[0], s09[0], gD.bpm(1),
               "sec et joueur : marimba piquée qui bute (couloir sec), pizzicati, woodblock ; trait montant sur "
               "« divisé », arrivée sur « par deux », clin d'œil sur « environ » puis silence"),
              ("E", "les bras (S09-S10)", s09[0], s11[0], gE.bpm(1),
               "large et chaleureux, fa majeur (fa, do/mi, ré mineur 7, si bémol, do) : nappe de cordes, harpe en "
               "sextolets, thème tenu (cor doux + harpe), grand tambour un temps sur deux"),
              ("F", "la chute (S11)", s11[0], D, None,
               "arrivée en ré mineur, deux accords sur « On le sait », puis montée de " + f"{dm:.2f}".replace(".", ",") +
               " s (gamme de harpe, paliers ré-mi-fa-sol-la suspendu, tics de bois qui accélèrent, roulement) ; "
               "après le sommet : seul l'accord suspendu s'éteint (à couper net au mixage)")]
    for nom, titre, a, b, bpm, note in bornes:
        info["sections"].append({"nom": nom, "titre": titre, "debut_s": round(a, 3), "fin_s": round(b, 3),
                                 "debut_image": int(round(a * FPS)), "fin_image": int(round(b * FPS)),
                                 "bpm": bpm, "note": note})
    info["source_tocs"] = source_tocs
    info["source_accord"] = source_accord
    info["source_sommet"] = source_sommet
    info["pulsation_s"] = round(P0, 4)
    info["temps_C_s"] = round(Pc, 4)
    info["coupure_s"] = round(t_haut, 3)
    info["montee"] = [round(t_com, 3), round(t_haut, 3)]
    info["accelere"] = {"debut_s": round(s03[0], 3), "fin_s": round(t_trad, 3), "premier_intervalle_s": round(premier_acc, 3),
                        "coups_s": [round(x, 3) for x in coups]}
    info["temps"] = {
        "A": [round(gA(k), 3) for k in range(k_min, k_fin + 1)],
        "B": [round(gB(j), 3) for j in range(0, nb_b + 1, 2)],
        "C": [round(tc(j), 3) for j in range(0, e_fin + 1, 2)],
        "D": [round(gD(k), 3) for k in range(0, k_par + 2)],
        "E": [round(gE(b), 3) for b in range(0, nb_e + 1)],
    }
    return stems, info


# =====================================================================================================
# 9. Catalogue
# =====================================================================================================
def catalogue(M: Minutage) -> dict:
    """nom -> (fonction sans argument, description, plans, catégorie, champs en plus). Les durées qui dépendent du
    minutage sont recalculées à chaque lancement."""
    s03 = M.plan("S03")
    t_trad = M.ding_s03()
    d_acc = t_trad - s03[0]
    _, _, P0 = M.pulsation()
    premier_acc = 0.8 * P0
    # (tour 2) la vague du ravalement dure du ding « 20 ANS » jusqu'à 2 images après la fin de la voix de L03
    d_vague = float(np.clip((M.voix["L03"]["mots"][-1]["fin"] + 2) / FPS - t_trad, 0.45, 1.2))
    t_com, t_haut, _ = M.montee()
    d_riser = t_haut - t_com
    acc = {}

    def toc_accelere():
        y, ts = s_toc_accelere(d_acc, premier_acc)
        acc["ts"] = ts
        return y

    B = {"boucle": True}
    fr = lambda x: f"{x:.2f}".replace(".", ",")
    return {
        # --- 1. le leitmotiv ---
        "toc_a": (lambda: toc(901, telephone=True), "LEITMOTIV, prise 1 : le bloc se cale dans son logement. Pierre contre pierre (mat), corps grave, coup sourd, second contact contre le voisin 35 ms après, gravier écrasé, souffle de poussière. Impact à 0,0 s.", "S01 « posé » ; S02 1er toc ; partout où un bloc se pose", "leitmotiv", {}),
        "toc_b": (lambda: toc(902, taille=1.08, telephone=True), "LEITMOTIV, prise 2 (un rien plus grave). Impact à 0,0 s.", "S02 2e toc ; alterner avec a et c", "leitmotiv", {}),
        "toc_c": (lambda: toc(903, taille=0.93, telephone=True), "LEITMOTIV, prise 3 (un rien plus clair). Impact à 0,0 s.", "S02 3e toc ; alterner avec a et b", "leitmotiv", {}),
        "toc_court_a": (lambda: toc(911, taille=0.55, poussiere=0.25, d=0.32, humide=0.06, calage=False, sub_g=0.35), "« Toc » court et léger pour l'accéléré (0,32 s, sans second contact ni poussière longue) : s'enchaîne de plus en plus vite jusqu'au roulement. Alterner a / b / c.", "S03 chaque assise qui « pop » ; S11 dernier à-coup au pied du mur", "leitmotiv", {}),
        "toc_court_b": (lambda: toc(912, taille=0.62, poussiere=0.25, d=0.32, humide=0.06, calage=False, sub_g=0.35), "« Toc » court, variante un peu plus grave.", "S03", "leitmotiv", {}),
        "toc_court_c": (lambda: toc(913, taille=0.48, poussiere=0.25, d=0.32, humide=0.06, calage=False, sub_g=0.35), "« Toc » court, variante un peu plus claire.", "S03", "leitmotiv", {}),
        "toc_accelere": (toc_accelere, f"L'accéléré TOUT FAIT : toc_court enchaînés de plus en plus vite jusqu'au roulement, (intervalles de {fr(premier_acc)} s à 0,06 s, puis roulement qui enfle), pendant {fr(d_acc)} s = de la coupe de S03 au mot « tradition » (recalculé depuis le minutage). Poser le début sur la coupe de S03 ; les mêmes instants sont joués par les percussions de la musique.", "S03 (à la place de toc_court posés un à un)", "leitmotiv", {"repere_s": {"coups": None, "fin": round(d_acc, 3)}}),
        "toc_final": (s_toc_final, "GROS « toc » : le compteur se bloque sur « ≈ 2 300 000 ». Deux couches (bloc énorme + coup très grave), longue poussière, gravats qui roulent, queue de plein air. Impact à 0,0 s.", "S04 blocage du compteur", "leitmotiv", {}),
        # --- 2. le chantier ---
        "traineau_racle_a": (lambda: s_traineau_racle(301, 0.45), "À-coup court du traîneau : les patins chargés raclent la roche sablée 0,45 s, le bois gémit, le traîneau se pose (petit coup sourd à 0,42 s). Début du mouvement à 0,0 s.", "S01 à-coups avant « posé » ; S02 ; S07 « rythme » ; S09 ; S10 ; S11", "bruitage", {"repere_s": {"arret": 0.42}}),
        "traineau_racle_b": (lambda: s_traineau_racle(302, 0.7), "À-coup plus long du traîneau (0,7 s), même matière. Alterner avec a.", "S07 ; S09 ; S11 arrivée au pied", "bruitage", {"repere_s": {"arret": 0.67}}),
        "glisse_bloc": (s_glisse_bloc, "Le bloc glisse du traîneau vers son logement : frottement de pierre qui enfle et finit PILE au bout du fichier (0,42 s) : caler la FIN sur le « toc ».", "S01, S02 juste avant chaque toc", "bruitage", {"repere_s": {"fin": 0.42}}),
        "bois_frotte": (s_bois_frotte, "Bois qui frotte sur du bois (levier glissé dans son encoche, traîneau vide qu'on dégage) : rêche, saccadé, 0,7 s.", "S01, S02 dégagement du traîneau ; S05 leviers glissés sous le bloc", "bruitage", {}),
        "levier_craque": (s_levier_craque, "Levier de bois qui plie : gémissement qui monte (0-0,5 s), craquement sec des fibres à 0,5 s, petit coup sourd.", "S05 « bois » (caler le craquement, 0,5 s, sur le décollement) ; S01 leviers", "bruitage", {"repere_s": {"craquement": 0.5}}),
        "corde_grince": (lambda: s_corde_grince(False), "Corde épaisse qui grince sous la tension : trois grincements (0,0 / 0,5 / 0,95 s) de plus en plus tendus.", "S09 mains sur la corde ; S07 ; S10", "bruitage", {"repere_s": {"grincements": [0.0, 0.5, 0.95]}}),
        "corde_grince_court": (lambda: s_corde_grince(True), "Un seul grincement de corde (0,45 s), pour ponctuer un à-coup.", "S01, S02, S07, S09, S10 sur chaque à-coup", "bruitage", {}),
        "maillet_ciseau_a": (lambda: s_maillet_ciseau(351), "Maillet de bois sur ciseau de cuivre, prise 1 : « toc » de bois mat, métal mou très amorti (aucun tintement), calcaire qui s'effrite. Frappe à 0,0 s.", "S05 carrier du bas ; gros plan « cuivre »", "bruitage", {}),
        "maillet_ciseau_b": (lambda: s_maillet_ciseau(352), "Maillet sur ciseau, prise 2.", "S05 (alterner)", "bruitage", {}),
        "maillet_ciseau_c": (lambda: s_maillet_ciseau(353), "Maillet sur ciseau, prise 3.", "S05 (alterner)", "bruitage", {}),
        "pic_pierre_a": (lambda: s_pic_pierre(355), "Pic à tête de pierre sur le calcaire, prise 1 : choc sec pierre contre pierre, plus dur et plus clair que le maillet, miettes. Frappe à 0,0 s.", "S05 carrier du haut ; « pierre »", "bruitage", {}),
        "pic_pierre_b": (lambda: s_pic_pierre(356), "Pic de pierre, prise 2.", "S05 (alterner : le « tic, tac » des deux carriers)", "bruitage", {}),
        "eclats_pierre": (s_eclats_pierre, "Éclats de calcaire qui retombent et rebondissent sur la roche (0,05-1,1 s), filet de sable.", "S05 après les coups ; S01 après le toc (léger)", "bruitage", {}),
        "bloc_decolle": (s_bloc_decolle, "Notre bloc se décolle du banc : micro-fissures (0,0-0,2 s), CRAC du calcaire à 0,2 s, coup sourd du bloc qui bouge d'un cran (0,24 s), bouffée de poussière, miettes.", "S05 « bois » (caler le crac, 0,2 s, sur le décollement)", "bruitage", {"repere_s": {"crac": 0.2, "coup": 0.24}}),
        "pieds_patinent": (s_pieds_patinent, "Pieds nus qui patinent dans le sable : quatre appuis qui dérapent (0,0 / 0,2 / 0,37 / 0,52 s) puis une longue glissade (0,66-1,1 s).", "S06 « 2 à 3 » (finir la glissade sur « tonnes »)", "bruitage", {"repere_s": {"appuis": [0.0, 0.2, 0.37, 0.52], "glissade": 0.66}}),
        "etiquette_choc": (s_etiquette_choc, "L'étiquette s'abat sur le bloc : coup sourd et plat, court, petit souffle de poussière. Impact à 0,0 s.", "S06 « tonnes » ; S09 étiquette ; toute étiquette qui se pose lourdement", "habillage", {}),
        "souffle_poussiere": (s_souffle_poussiere, "Bouffée de poussière seule (sans choc), large en stéréo, 0,9 s.", "S06 poussière du sol qui saute ; S11 arrêt au pied ; renfort d'un toc", "bruitage", {}),
        "ho_hisse": (s_ho_hisse, "« Ho… hisse » d'une équipe en synthèse vocale à formants : le meneur lance « ho » (0,0 s), la file répond « hisse » (0,62 s : l'à-coup). EXPÉRIMENTAL : à valider à l'oreille ; en cas de doute utiliser han_equipe.", "S09 l'homme de tête donne la cadence", "voix", {"repere_s": {"ho": 0.0, "hisse": 0.62}, "experimental": True}),
        "han_equipe_a": (lambda: s_han_equipe(411), "« Han ! » d'effort collectif (6 hommes, grave, bref) puis l'air relâché. Attaque à 0,0 s. Repli sûr du « ho hisse ».", "S01, S02, S07, S09, S10, S11 sur les à-coups", "voix", {}),
        "han_equipe_b": (lambda: s_han_equipe(412), "« Han ! » collectif, autre équipe (alterner avec a).", "idem", "voix", {}),
        "foule_effort": (lambda: s_foule_effort(8.0), "Foule à l'effort devinée : dizaines de voix qui ahanent sans cadence commune, piétinement dans le sable, cordes. Lointain, diffus. Boucle de 8 s.", "S09 recul sur la file (monter pendant le recul) ; S10 très bas", "ambiance", B),
        "ambiance_chantier": (lambda: s_ambiance_chantier(12.0), "Chantier lointain : « toc » épars, tic-tac de maillets de deux équipes, voix indistinctes, traîneau qui racle, air chaud. Boucle de 12 s.", "S01, S02, S05-S07, S09-S11 en fond très bas (pas en S03, S04, S08)", "ambiance", B),
        "gorgees_eau": (s_gorgees_eau, "L'ouvrier boit à la jarre : trois gorgées (0,05 / 0,47 / 0,88 s) avec la résonance de la terre cuite, puis un « ah » soufflé (1,35 s).", "S10 « nourris »", "bruitage", {"repere_s": {"gorgees": [0.05, 0.47, 0.88], "ah": 1.35}}),
        "vent_sable": (lambda: s_vent_sable(10.0), "Vent de sable sur le plateau : rafales chaudes, deux sifflements sourds, sable qui grésille. Boucle de 10 s.", "S01, S03, S04, S07, S09, S11 (1) en fond", "ambiance", B),
        "vent_seul": (lambda: s_vent_seul(9.0), "Le vent SEUL du silence final (9 s, pas une boucle) : une rafale se lève dans la première seconde, puis le vent retombe et erre. Le démarrer à la coupure de la musique.", "S11 (3) en haut du chantier, jusqu'à la fin de marque", "ambiance", {}),
        # --- 3. le labo ---
        "sable_laboure": (s_sable_laboure, "Maquette : le patin laboure le sable SEC par deux à-coups (0,0-0,4 s et 0,55-1,0 s), le bourrelet s'éboule entre les deux. Proche, mat.", "S08 couloir sec", "bruitage", {"repere_s": {"a_coups": [0.0, 0.55]}}),
        "gouttes_sable": (s_gouttes_sable, "Quelques gouttes sur le sable (0,0 / 0,14 / 0,3 / 0,41 s) : « pt » mat du sable qui boit, à peine un « plic ».", "S08 « mouillant »", "bruitage", {"repere_s": {"gouttes": [0.0, 0.14, 0.3, 0.41]}}),
        "glisse_sable_humide": (s_glisse_sable_humide, "Le mini-traîneau file sur le sable humide : glissement lisse, sans grain ni à-coup (0,75 s).", "S08 « divisé »", "bruitage", {}),
        "ding_resultat": (s_ding_resultat, "Petit « ding » de résultat : deux notes légères qui montent (la6 à 0,0 s, ré7 à 0,09 s).", "S08 « par deux » (« EFFORT ÷ 2 »)", "habillage", {}),
        # --- 4. l'habillage ---
        "tic_compteur_a": (lambda: s_tic_compteur(541, 2300, 4800), "Tic de compteur à palettes. Clic à 0,007 s. Alterner avec b.", "S03 années ; S04 un tic par bond de caméra", "habillage", {"repere_s": {"tic": 0.007}}),
        "tic_compteur_b": (lambda: s_tic_compteur(542, 2050, 4400), "Tic de compteur, variante plus grave.", "S03, S04", "habillage", {"repere_s": {"tic": 0.007}}),
        "tics_roulement": (lambda: s_tics_roulement(2.0), "Le compteur déroule à toute vitesse : tics de plus en plus serrés (14 -> 30 par seconde) qui finissent NET au bout du fichier (2,0 s) : caler la FIN sur toc_final ; rogner le début à volonté.", "S04 « 2,3 millions »", "habillage", {"repere_s": {"fin": 2.0}}),
        "tic_verrou": (s_tic_verrou, "Le cadre de visée se verrouille : tic sec en deux temps (cran à 0,0 s, verrou à 0,028 s), mécanique, sans note.", "S04 départ ; S05 « NOTRE BLOC » ; S06, S07, S09, S10 clignotements ; S11", "habillage", {"repere_s": {"verrou": 0.028}}),
        "whoosh_bond_a": (lambda: s_whoosh_bond(571, 300, 1500), "Bond élastique de la caméra, 1er bond : souffle court qui s'élance et s'arrête sur un petit « tup » (0,34 s).", "S04 1er bond (le cube -> la rangée)", "habillage", {"repere_s": {"arret": 0.34}}),
        "whoosh_bond_b": (lambda: s_whoosh_bond(574, 360, 1900, 0.36), "Bond de caméra, 2e bond (un peu plus haut et plus large).", "S04 2e bond (la rangée -> la face)", "habillage", {"repere_s": {"arret": 0.36}}),
        "whoosh_bond_c": (lambda: s_whoosh_bond(577, 420, 2500, 0.42), "Bond de caméra, 3e bond (le plus grand).", "S04 dernier bond (la pyramide entière)", "habillage", {"repere_s": {"arret": 0.42}}),
        "whoosh_recul": (s_whoosh_recul, "Grand souffle de recul ou de panoramique rapide : monte et s'élargit 1,3 s (sommet à 1,3 s), retombe 0,5 s.", "S01 recul sur « toutes les 2 minutes » ; S07 panoramique « Une carrière »", "habillage", {"repere_s": {"sommet": 1.3}}),
        "tampon_claque": (s_tampon_claque, "Le tampon claque : claque plate + coup sourd, petit rebond du manche. Impact à 0,0 s.", "S05 tampon « IL Y A PLUS DE 4 500 ANS »", "habillage", {}),
        "ding": (s_ding, "« Ding » propre (cloche claire en la6, dans le ton de la musique). Frappe à 0,0 s.", "S03 « 20 ANS » ; S07 « JUSTE À CÔTÉ »", "habillage", {}),
        "question": (s_question, "Le grand « ? » de la chute, dans le silence : coup de tambour sur cadre sourd + claquoir (0,0 s), trois notes de harpe qui montent par quintes et restent en suspens (0,0 / 0,13 / 0,27 s). Intrigué, pas comique.", "S11 « débat »", "habillage", {}),
        "vague_ravalement": (lambda: s_vague_ravalement(d_vague), f"La vague du ravalement descend du sommet à la base : frottement de pierre polie dont la hauteur DESCEND, {fr(d_vague)} s (= fin de la voix de L03 -> coupe de S04, recalculé) puis se pose 0,35 s.", "S03 fin (ravalement) ; S04 « blocs » (la vague referme le parement)", "habillage", {"repere_s": {"base": round(d_vague, 3)}}),
        "riser_arete": (lambda: s_riser_arete(d_riser), f"Montée de la remontée de l'arête : souffle qui grimpe, sifflement, tremblement qui accélère, {fr(d_riser)} s (= « Comment » -> sommet, recalculé) ; enfle jusqu'à la FIN du fichier et se coupe net : caler la fin sur l'arrivée en haut (= coupure de la musique).", "S11 (2) « Comment ils montaient ? »", "habillage", {"repere_s": {"fin": round(d_riser, 3)}}),
        "riser_arete_long": (lambda: s_riser_arete(2.6), "La même montée en version longue (2,6 s, durée fixe), si la remontée de l'arête dure plus longtemps à l'image : caler la FIN du fichier sur l'arrivée en haut et rogner le début (fondu d'entrée de 0,2 s) à la durée voulue.", "S11 (2), à la place de riser_arete", "habillage", {"repere_s": {"fin": 2.6}}),
    }, acc


# =====================================================================================================
# 10. Mesures et contrôles
# =====================================================================================================
def gain_conseille(cat: str, e: dict) -> float:
    """Point de départ pour le mixage (voix vers -16 LUFS) : leitmotiv -13 LUFS momentané max (c'est la vedette),
    bruitages -20, habillage -23, voix d'équipe -24, ambiances -32 LUFS intégré. Jamais au-dessus de 0 dB."""
    if cat == "ambiance" and e.get("lufs_i") is not None:
        return round(min(0.0, -32.0 - e["lufs_i"]), 1)
    cible = {"leitmotiv": -13.0, "bruitage": -20.0, "habillage": -23.0, "voix": -24.0}.get(cat, -20.0)
    return round(min(0.0, cible - e["lufs_m_max"]), 1)


def lire_wav(chemin: Path) -> np.ndarray:
    sr, x = wavfile.read(chemin)
    x = x.astype(np.float64) / (32768.0 if x.dtype == np.int16 else 1.0)
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0)
    return x


def ebur128(chemin: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(chemin), "-filter_complex",
                        "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8",
                       errors="replace")
    txt = r.stderr[r.stderr.rfind("Summary:"):]

    def val(k):
        m = re.search(k + r":\s*(-?[\d.]+|-inf)", txt)
        return None if not m or m.group(1) == "-inf" else float(m.group(1))

    return {"I_lufs": val("I"), "LRA_lu": val("LRA"), "crete_vraie_dbfs": val("Peak")}


def _k(x):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    return lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)


def lufs_int(x):
    """Loudness intégrée BS.1770 (portes -70 et -10 LU)."""
    y = _k(x)
    blk, hopb = int(0.4 * SR), int(0.1 * SR)
    z = np.array([(y[i:i + blk] ** 2).mean(0).sum() for i in range(0, len(y) - blk + 1, hopb)])
    if not len(z):
        return None
    z1 = z[-0.691 + 10 * np.log10(z + 1e-15) > -70]
    if not len(z1):
        return None
    rel = -0.691 + 10 * np.log10(z1.mean()) - 10
    z2 = z1[(-0.691 + 10 * np.log10(z1 + 1e-15)) > rel]
    return round(float(-0.691 + 10 * np.log10(z2.mean())), 1)


def lufs_m_max(x):
    """Loudness momentanée maximale (BS.1770, fenêtre 400 ms) en LUFS."""
    if x.ndim == 1:
        x = np.stack([x, x], 1) / np.sqrt(2)
    e = uniform_filter1d((_k(x) ** 2).sum(1), size=int(0.4 * SR))
    return round(float(-0.691 + 10 * np.log10(e.max() + 1e-15)), 1)


def spectro_img(x, w=600, h=150, fmax=16000):
    from PIL import Image
    m = x.mean(1) if x.ndim == 2 else x
    nper = 1024
    if len(m) < nper * 2:
        m = np.pad(m, (0, nper * 2 - len(m)))
    f, tf, Z = stft(m, fs=SR, nperseg=nper, noverlap=nper * 3 // 4)
    S = 20 * np.log10(np.abs(Z) + 1e-9)
    S = np.clip((S - S.max() + 80) / 80, 0, 1)
    fl = np.geomspace(40, fmax, h)
    rows = np.interp(fl, f, np.arange(len(f))).astype(int)
    img = S[rows][::-1]
    img = np.array(Image.fromarray((img * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)) / 255.0
    rgb = np.stack([np.clip(1.5 * img, 0, 1), np.clip(1.6 * img - 0.55, 0, 1),
                    np.clip(0.55 * np.sin(np.pi * img) + np.clip(3 * img - 2.2, 0, 1), 0, 1)], 2)
    return (rgb * 255).astype(np.uint8)


def onde_img(x, w=600, h=60):
    m = np.abs(x).max(1) if x.ndim == 2 else np.abs(x)
    cols = np.array_split(m, w)
    pk = np.array([c.max() if len(c) else 0 for c in cols])
    img = np.full((h, w, 3), 18, np.uint8)
    for i, v in enumerate(pk):
        a = int(v * (h / 2 - 2))
        img[h // 2 - a:h // 2 + a + 1, i] = (230, 200, 90)
    return img


def planche_sons(noms: list, chemin: Path, col=3):
    """Planche de contrôle : forme d'onde + spectrogramme (40 Hz - 16 kHz, échelle log) de chaque son."""
    from PIL import Image, ImageDraw
    cases = []
    for nom in noms:
        x = lire_wav(DOSSIER_SON / f"{nom}.wav")
        img = np.concatenate([onde_img(x, 600, 50), spectro_img(x, 600, 130)], 0)
        im = Image.fromarray(img)
        ImageDraw.Draw(im).text((6, 4), f"{nom}  {len(x) / SR:.2f} s", fill=(255, 255, 255))
        cases.append(np.array(im))
    lignes = [np.concatenate(cases[i:i + col] + [np.zeros_like(cases[0])] * (col - len(cases[i:i + col])), 1)
              for i in range(0, len(cases), col)]
    Image.fromarray(np.concatenate(lignes, 0)).save(chemin)


def planche_detail(noms: list, chemin: Path, fmax=6000.0, W=1500, H=240):
    """Vue de près (fréquences LINÉAIRES de 0 à 6 kHz, bonne résolution en temps) : sert à juger les sons délicats
    (harmoniques et formants des voix, régularité des grincements, attaque et calage du « toc »)."""
    from PIL import Image, ImageDraw
    blocs = []
    for nom in noms:
        x = lire_wav(DOSSIER_SON / f"{nom}.wav")
        m = x.mean(1)
        nper = 1536
        f, tf, Z = stft(np.pad(m, (0, nper)), fs=SR, nperseg=nper, noverlap=nper - 96)
        S = 20 * np.log10(np.abs(Z[f <= fmax]) + 1e-9)
        S = np.clip((S - S.max() + 70) / 70, 0, 1)[::-1]
        img = np.array(Image.fromarray((S * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)) / 255.0
        rgb = np.stack([np.clip(1.5 * img, 0, 1), np.clip(1.6 * img - 0.55, 0, 1),
                        np.clip(0.55 * np.sin(np.pi * img) + np.clip(3 * img - 2.2, 0, 1), 0, 1)], 2)
        im = Image.fromarray(np.concatenate([onde_img(x, W, 60), (rgb * 255).astype(np.uint8)], 0))
        dr = ImageDraw.Draw(im)
        dr.text((6, 4), f"{nom}  {len(x) / SR:.2f} s   (0 - {fmax / 1000:.0f} kHz, linéaire)", fill=(255, 255, 255))
        for k in range(1, int(fmax // 1000)):
            y = 60 + int(H * (1 - k * 1000 / fmax))
            dr.line([(0, y), (10, y)], fill=(255, 255, 255))
            dr.text((12, y - 5), f"{k}k", fill=(200, 200, 200))
        d = len(x) / SR
        pas = 0.1 if d < 3 else 1.0
        for k in range(1, int(d / pas) + 1):
            X = int(k * pas / d * W)
            dr.line([(X, 54), (X, 60)], fill=(255, 255, 255))
        blocs.append(np.array(im))
    Image.fromarray(np.concatenate(blocs, 0)).save(chemin)


def planche_musique(stems: dict, mix: np.ndarray, info: dict, D: float, chemin: Path, t0=0.0, t1=None):
    """Forme d'onde + spectrogramme du mix et de chaque piste, avec les sections (bleu) et les temps forts (rouge)."""
    from PIL import Image, ImageDraw
    t1 = D if t1 is None else t1
    W = 1800
    a, b = int(t0 * SR), int(t1 * SR)
    blocs = []
    for nom, x in [("musique (mix)", mix)] + list(stems.items()):
        x = x[a:b]
        img = np.concatenate([onde_img(x / (np.abs(mix).max() + 1e-9), W, 70), spectro_img(x, W, 160)], 0)
        im = Image.fromarray(img)
        dr = ImageDraw.Draw(im)

        def X(ts):
            return int((ts - t0) / (t1 - t0) * W)
        for s in range(int(np.ceil(t0)), int(t1) + 1):
            dr.line([(X(s), 0), (X(s), 6)], fill=(255, 255, 255))
            if (t1 - t0) < 20 or s % 2 == 0:
                dr.text((X(s) + 2, 6), str(s), fill=(190, 190, 190))
        for s in info["sections"]:
            if t0 <= s["debut_s"] <= t1:
                dr.line([(X(s["debut_s"]), 0), (X(s["debut_s"]), 229)], fill=(120, 220, 255))
                dr.text((X(s["debut_s"]) + 3, 20), s["nom"], fill=(120, 220, 255))
        for f in info["temps_forts"]:
            if t0 <= f["s"] <= t1:
                dr.line([(X(f["s"]), 34), (X(f["s"]), 229)], fill=(255, 90, 90))
                dr.text((X(f["s"]) + 2, 34 + 10 * (info["temps_forts"].index(f) % 3)), f["nom"], fill=(255, 150, 150))
        dr.text((W - 170, 4), nom, fill=(255, 255, 255))
        blocs.append(np.array(im))
    Image.fromarray(np.concatenate(blocs, 0)).save(chemin)


def maquette(M: Minutage, sortie: dict):
    """Maquette d'ÉCOUTE (ce n'est pas le mixage) : la voix, la musique baissée et les sons principaux posés aux
    instants prévus par le storyboard, avec les gains conseillés. Sert à vérifier le calage (mots / temps forts /
    « toc ») et les niveaux relatifs, à l'œil (planches) et à l'oreille (fichiers .wav dans son_controle/)."""
    from PIL import Image, ImageDraw
    n = int(round(M.duree * SR))
    voix = np.zeros((n, 2))
    for v in M.d["voix"]:
        ch = PUBLIC / v["fichier"]
        if ch.exists():
            x = lire_wav(ch)
            poser(voix, x if x.ndim == 2 else mono_st(x) * 1.414, v["from"] / FPS)
    lv = lufs_int(voix)
    if lv is not None:
        voix *= 10 ** ((-16.0 - lv) / 20)                    # voix vers -16 LUFS
    mus = lire_wav(DOSSIER_SON / "musique.wav")[:n] * 10 ** ((-25.0 - sortie["musique"]["lufs_i"]) / 20)
    mu = sortie["_musique"]
    t_coupe = mu["coupure_s"]
    t = np.arange(n) / SR
    mus = mus * np.clip((t_coupe + 0.04 - t) / 0.04, 0, 1)[:, None]      # la coupure nette de S11
    sfx = np.zeros((n, 2))
    marques = []

    def son(nom, t0, g_db=0.0, cale_fin=False):
        x = lire_wav(DOSSIER_SON / f"{nom}.wav")
        if cale_fin:
            t0 = t0 - len(x) / SR
        poser(sfx, x, t0, 10 ** ((sortie[nom]["gain_db_conseille"] + g_db) / 20))
        marques.append((nom, t0 if not cale_fin else t0 + len(x) / SR))

    forts = {f["nom"]: f["s"] for f in mu["temps_forts"]}
    for i, nom in enumerate(["toc_a", "toc_b", "toc_c", "toc_a"]):
        tk = forts[f"toc_{i + 1}"]
        son("glisse_bloc", tk, cale_fin=True)
        son(nom, tk)
        son("traineau_racle_a", tk - 1.1, -3)
        son("han_equipe_a" if i % 2 == 0 else "han_equipe_b", tk - 1.1, -3)
    son("whoosh_recul", M.mot("L01", "toutes") - 0.3)
    son("toc_accelere", mu["accelere"]["debut_s"])
    son("ding", forts["tradition"])
    son("vague_ravalement", forts["tradition"])
    son("tic_verrou", M.plan("S04")[0] + 0.1)
    for k, nom in enumerate(["whoosh_bond_a", "whoosh_bond_b", "whoosh_bond_c"]):
        son(nom, M.mot("L04", "Fais") + 0.42 * k)
        son("tic_compteur_a" if k % 2 == 0 else "tic_compteur_b", M.mot("L04", "Fais") + 0.42 * k + 0.34)
    son("tics_roulement", forts["millions"], cale_fin=True)
    son("toc_final", forts["millions"])
    son("tampon_claque", M.plan("S05")[0] + 0.12)
    # la chute
    son("traineau_racle_b", M.plan("S11")[0] + 0.1)
    son("toc_court_a", M.plan("S11")[0] + 0.77)
    son("riser_arete", t_coupe, cale_fin=True)
    son("vent_seul", t_coupe, 0.0)
    son("question", M.mot("L11", "débat"))
    for a, b, nom in [(0.0, M.plan("S05")[0] + 0.8, "debut"), (M.plan("S11")[0] - 0.5, M.duree, "fin")]:
        ia, ib = int(a * SR), int(b * SR)
        mix = (voix + mus + sfx)[ia:ib]
        ecrire_wav(CONTROLE / f"maquette_{nom}.wav", mix, gain=min(1.0, 0.89 / (np.abs(mix).max() + 1e-9)))
        W = 1800
        blocs = []
        for titre, x in [("maquette (voix + musique + sons)", mix), ("voix", voix[ia:ib]), ("musique à -25 LUFS", mus[ia:ib]),
                         ("sons (gains conseillés)", sfx[ia:ib])]:
            im = Image.fromarray(np.concatenate([onde_img(x / 0.9, W, 70), spectro_img(x, W, 150)], 0))
            dr = ImageDraw.Draw(im)
            X = lambda ts: int((ts - a) / (b - a) * W)
            for sec in range(int(np.ceil(a)), int(b) + 1):
                dr.line([(X(sec), 0), (X(sec), 6)], fill=(255, 255, 255))
                dr.text((X(sec) + 2, 6), str(sec), fill=(190, 190, 190))
            if titre == "voix":
                for v in M.d["voix"]:
                    for j, m in enumerate(v["mots"]):
                        tm = m["image"] / FPS
                        if a <= tm <= b:
                            dr.line([(X(tm), 70), (X(tm), 219)], fill=(120, 220, 255))
                            dr.text((X(tm) + 2, 74 + 11 * (j % 4)), m["mot"], fill=(170, 235, 255))
            elif titre.startswith("sons"):
                for j, (nm, tm) in enumerate(marques):
                    if a <= tm <= b:
                        dr.line([(X(tm), 70), (X(tm), 219)], fill=(255, 90, 90))
                        dr.text((X(tm) + 2, 74 + 11 * (j % 6)), nm, fill=(255, 170, 170))
            else:
                for f in mu["temps_forts"]:
                    if a <= f["s"] <= b:
                        dr.line([(X(f["s"]), 70), (X(f["s"]), 219)], fill=(255, 220, 90))
            dr.text((W - 260, 4), titre, fill=(255, 255, 255))
            blocs.append(np.array(im))
        Image.fromarray(np.concatenate(blocs, 0)).save(CONTROLE / f"maquette_{nom}.png")
    # fichiers d'écoute : les sons à valider à l'oreille, bout à bout (0,35 s de silence entre deux), aux gains conseillés
    for nom_f, liste in [("ecoute_leitmotiv", ["toc_a", "toc_b", "toc_c", "toc_court_a", "toc_court_b", "toc_court_c",
                                               "toc_accelere", "toc_final"]),
                         ("ecoute_voix", ["ho_hisse", "han_equipe_a", "han_equipe_b", "gorgees_eau", "foule_effort"]),
                         ("ecoute_chantier", ["traineau_racle_a", "traineau_racle_b", "glisse_bloc", "bois_frotte",
                                              "levier_craque", "corde_grince", "corde_grince_court", "maillet_ciseau_a",
                                              "maillet_ciseau_b", "pic_pierre_a", "pic_pierre_b", "eclats_pierre",
                                              "bloc_decolle", "pieds_patinent", "etiquette_choc"])]:
        morceaux = []
        for nm in liste:
            x = lire_wav(DOSSIER_SON / f"{nm}.wav") * 10 ** (sortie[nm]["gain_db_conseille"] / 20)
            morceaux += [x, np.zeros((int(0.35 * SR), 2))]
        bout = np.concatenate(morceaux, 0)
        ecrire_wav(CONTROLE / f"{nom_f}.wav", bout, gain=min(2.0, 0.89 / (np.abs(bout).max() + 1e-9)))
    # niveaux autour des « toc » : le leitmotiv doit passer au-dessus de la musique et tenir tête à la voix
    lignes = []
    for i in range(4):
        tk = forts[f"toc_{i + 1}"]
        ia, ib = int((tk - 0.05) * SR), int((tk + 0.35) * SR)
        f3 = lambda x: round(float(-0.691 + 10 * np.log10((_k(x[ia:ib]) ** 2).mean(0).sum() + 1e-15)), 1)
        lignes.append(f"toc_{i + 1} à {tk:.2f} s : sons {f3(sfx)} LUFS, musique {f3(mus)} LUFS, voix {f3(voix)} LUFS (fenêtre de 0,4 s)")
    return lignes


# =====================================================================================================
# 11. Programme principal
# =====================================================================================================
def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    sans_musique = "--sans-musique" in sys.argv
    seulement = None
    if "--seulement" in sys.argv:
        seulement = set(sys.argv[sys.argv.index("--seulement") + 1].split(","))
    M = Minutage(extraire_minutage("--cache" in sys.argv))
    print(f"1. minutage : {M.d['duration']} images ({M.duree:.2f} s), {len(M.cues)} repères de chapitres")
    cat, acc = catalogue(M)
    chemin_json = PYRAMIDE / "sons.json"
    ancien = {}
    if chemin_json.exists():
        try:
            ancien = json.loads(chemin_json.read_text(encoding="utf-8"))
        except Exception:
            ancien = {}
    sortie = {}
    CONTROLE.mkdir(parents=True, exist_ok=True)
    DOSSIER_SON.mkdir(parents=True, exist_ok=True)
    depend_minutage = {"toc_accelere", "vague_ravalement", "riser_arete"}
    print("2. bruitages")
    lignes_loud = []
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        refaire = (seulement is None or nom in seulement or not chemin.exists()
                   or (nom in depend_minutage and seulement is not None and "musique" in seulement))
        if refaire:
            x = fn()
            if x.ndim == 1:
                x = mono_st(x)
            ecrire_wav(chemin, x)

    # les prises d'un même son doivent avoir la même sonie (un chapitre qui alterne a / b / c sans régler de gain
    # ne doit pas entendre de saut) : on ramène chaque groupe à la sonie momentanée de sa prise la plus douce
    for groupe in GROUPES:
        mesures = {nom: lufs_m_max(lire_wav(DOSSIER_SON / f"{nom}.wav")) for nom in groupe}
        cible = min(mesures.values())
        for nom, v in mesures.items():
            if v - cible > 0.15:
                ecrire_wav(DOSSIER_SON / f"{nom}.wav", lire_wav(DOSSIER_SON / f"{nom}.wav"), gain=10 ** ((cible - v) / 20))
    for nom, (fn, desc, plans, categorie, extra) in cat.items():
        chemin = DOSSIER_SON / f"{nom}.wav"
        x = lire_wav(chemin)
        mes = ebur128(chemin)
        entree = {"fichier": f"{REL_SON}/{nom}.wav", "duree_s": round(len(x) / SR, 3), "description": desc,
                  "plans": plans, "categorie": categorie,
                  "lufs_m_max": lufs_m_max(x), "lufs_i": mes["I_lufs"], "crete_vraie_dbfs": mes["crete_vraie_dbfs"]}
        entree.update(json.loads(json.dumps(extra)))
        if nom == "toc_accelere":
            entree["repere_s"]["coups"] = acc.get("ts") or ancien.get(nom, {}).get("repere_s", {}).get("coups")
        entree["gain_db_conseille"] = gain_conseille(categorie, entree)
        sortie[nom] = entree
        lignes_loud.append(f"{nom:<22}{entree['duree_s']:>6.2f} s   M max {entree['lufs_m_max']:>6} LUFS   "
                           f"I {str(entree['lufs_i']):>6}   crête vraie {entree['crete_vraie_dbfs']}   "
                           f"gain conseillé {entree['gain_db_conseille']} dB")
        print("   " + lignes_loud[-1])

    # ---------------- musique ----------------
    faire_musique = (not sans_musique and (seulement is None or "musique" in seulement)) \
        or not (DOSSIER_SON / "musique.wav").exists()
    if faire_musique:
        print("3. musique (composition depuis le minutage + rendu des pistes)")
        stems, info = composer_musique(M)
        mix = sum(stems.values())
        crete = max(np.abs(resample_poly(mix, 4, 1, axis=0)).max(), max(np.abs(s).max() for s in stems.values()))
        g = 10 ** (-1.5 / 20) / crete
        ecrire_wav(DOSSIER_SON / "musique.wav", mix, gain=g)
        for k, s in stems.items():
            ecrire_wav(DOSSIER_SON / f"musique_{k}.wav", s, gain=g)
        sg = {k: stems[k] * g for k in STEMS}
        planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique.png")
        mi = info["sections"][2]["debut_s"]
        planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique_debut.png", 0.0, mi)
        planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique_milieu.png", mi, info["sections"][4]["debut_s"])
        planche_musique(sg, mix * g, info, M.duree, CONTROLE / "musique_fin.png", info["sections"][4]["debut_s"], M.duree)
        rms = {k: round(float(20 * np.log10(np.sqrt((sg[k] ** 2).mean()) + 1e-12)), 1) for k in STEMS}
        print("   RMS des pistes (dBFS) :", rms)
        mus = {
            "fichier": f"{REL_SON}/musique.wav",
            "duree_s": round(M.duree, 3),
            "premier_temps_s": 0.0,
            "tonalite": "ré dorien (S01-S08, S11), fa majeur (S09-S10)",
            "tempo_bpm": {s["nom"]: s["bpm"] for s in info["sections"]},
            "pulsation_s": info["pulsation_s"], "temps_C_s": info["temps_C_s"],
            "temps_forts_s": [f["s"] for f in info["temps_forts"]],
            "temps_forts": info["temps_forts"],
            "sections": info["sections"],
            "temps_par_section_s": info["temps"],
            "accelere": info["accelere"],
            "montee_s": info["montee"],
            "coupure_s": info["coupure_s"], "coupure_image": int(round(info["coupure_s"] * FPS)),
            "source_tocs": info["source_tocs"],
            "source_accord": info["source_accord"], "source_sommet": info["source_sommet"],
            "stems": {k: f"{REL_SON}/musique_{k}.wav" for k in STEMS},
            "rms_stems_dbfs": rms,
            "minutage": {"duration": M.d["duration"], "shots": {s["id"]: [s["from"], s["to"]] for s in M.d["shots"]},
                         "voix": {v["id"]: [v["from"], v["to"]] for v in M.d["voix"]}},
            "note": "musique.wav commence à l'image 0 de la vidéo (0,0 s du fichier = image 0) et dure toute la vidéo. "
                    "Les 4 pistes ont le même gain que musique.wav : leur somme redonne musique.wav. La coupure nette "
                    "du haut du chantier n'est PAS faite : couper toutes les pistes à coupure_s (fondu de 30 à 60 ms) "
                    "et démarrer vent_seul. Si le minutage change : python audio/pyramide_sons.py --seulement musique.",
        }
    else:
        mus = ancien.get("_musique", {})
        info = {"sections": mus.get("sections", []), "temps_forts": mus.get("temps_forts", [])}
    mes_m = ebur128(DOSSIER_SON / "musique.wav")
    xm = lire_wav(DOSSIER_SON / "musique.wav")
    sonie = {s["nom"]: lufs_int(xm[int(s["debut_s"] * SR):int(s["fin_s"] * SR)]) for s in info["sections"]}
    desc_stems = {"percussions": "tambour sur cadre (doum, tek, ka), grand tambour, tambour de bois, claquoirs, hochet, mains, woodblock, souffles de montée",
                  "basse": "basse ronde", "melodie": "harpe, marimba, cor doux, pizzicati, glockenspiel",
                  "nappe": "nappe de cordes tenues (bourdon de ré, accords)"}
    sortie["musique"] = {
        "fichier": f"{REL_SON}/musique.wav", "duree_s": round(len(xm) / SR, 3),
        "description": "Musique de toute la vidéo, composée à partir du minutage (0,0 s = image 0). Voir « _musique » "
                       "pour les sections, les temps forts et la coupure.",
        "plans": "S01 à S11 (couper net à _musique.coupure_s)", "categorie": "musique",
        "lufs_i": mes_m["I_lufs"], "lra_lu": mes_m["LRA_lu"], "crete_vraie_dbfs": mes_m["crete_vraie_dbfs"],
        "lufs_m_max": lufs_m_max(xm),
        "gain_db_conseille": round(-24.0 - (mes_m["I_lufs"] or -16.0), 1),
        "sonie_par_section_lufs": sonie}
    lignes_loud.append(f"{'musique':<22}{len(xm) / SR:>6.2f} s   I {mes_m['I_lufs']} LUFS   LRA {mes_m['LRA_lu']}   "
                       f"crête vraie {mes_m['crete_vraie_dbfs']}   par section {sonie}")
    for k in STEMS:
        xs = lire_wav(DOSSIER_SON / f"musique_{k}.wav")
        ms = ebur128(DOSSIER_SON / f"musique_{k}.wav")
        sortie[f"musique_{k}"] = {"fichier": f"{REL_SON}/musique_{k}.wav", "duree_s": round(len(xs) / SR, 3),
                                  "description": f"Piste séparée de la musique : {desc_stems[k]}. Même gain que "
                                                 "musique.wav : la somme des 4 pistes redonne musique.wav.",
                                  "plans": "S01 à S11", "categorie": "musique",
                                  "lufs_i": ms["I_lufs"], "lufs_m_max": lufs_m_max(xs)}
        lignes_loud.append(f"{'musique_' + k:<22}{len(xs) / SR:>6.2f} s   I {ms['I_lufs']} LUFS   M max {lufs_m_max(xs)}")
    sortie["_musique"] = mus
    sortie["_info"] = {"genere_par": "audio/pyramide_sons.py", "frequence_echantillonnage": SR, "bits": 16, "canaux": 2,
                       "normalisation": "bruitages : crête vraie à -1 dBFS, sauf les prises d'un même son (a / b / c) "
                                        "ramenées à la même sonie (crête entre -1 et -5 dBFS) ; niveau de mixage = "
                                        "gain_db_conseille (point de départ, voix à -16 LUFS) ; musique et pistes : "
                                        "gain commun, crête vraie <= -1,5 dBFS",
                       "telephone": "sons et musique équilibrés en mesurant aussi la sonie après un passe-haut à 300 Hz",
                       "boucles": "les sons marqués boucle=true enchaînent sans couture fin -> début",
                       "reperes": "repere_s = instants utiles à l'intérieur du fichier, en secondes"}
    chemin_json.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    print("4. contrôles")
    noms = list(cat.keys())
    pages = [noms[i:i + 12] for i in range(0, len(noms), 12)]
    for i, page in enumerate(pages):
        planche_sons(page, CONTROLE / f"bruitages_{i + 1}.png")
    planche_detail(["toc_a", "toc_final", "toc_accelere", "maillet_ciseau_a", "pic_pierre_a"], CONTROLE / "detail_chocs.png")
    planche_detail(["ho_hisse", "han_equipe_a", "gorgees_eau", "foule_effort"], CONTROLE / "detail_voix.png", fmax=5000.0)
    planche_detail(["levier_craque", "corde_grince", "corde_grince_court", "traineau_racle_a", "bloc_decolle"],
                   CONTROLE / "detail_frottements.png")
    try:
        lignes_maq = maquette(M, sortie)
        lignes_loud += ["", "Maquette d'écoute (voix à -16 LUFS, musique à -25 LUFS, sons aux gains conseillés) :"] + lignes_maq
        for ligne_maq in lignes_maq:
            print("   maquette :", ligne_maq)
    except Exception as e:  # la maquette est un contrôle : elle ne doit jamais empêcher d'écrire le catalogue
        print("!! maquette d'écoute non produite :", str(e)[:300])
    (CONTROLE / "loudness.txt").write_text("\n".join(lignes_loud) + "\n", encoding="utf-8")
    print("   catalogue :", chemin_json)
    print("   planches  :", CONTROLE)
    print("   musique ebur128 :", mes_m, "| par section :", sonie)


if __name__ == "__main__":
    main()
