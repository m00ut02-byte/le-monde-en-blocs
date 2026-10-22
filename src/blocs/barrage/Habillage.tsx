import React from 'react';
import { AbsoluteFill } from 'remotion';
import { CHAPITRES, FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne } from './timing';
import type { Shot } from './timing';
import { E, kf, noise, wobble, wobbleCos } from '../../anim/motion';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { COULEURS, CX_UTILE, Glyphes, POLICES, SAFE, SERRAGE_TITRE, coinsPixel, ombreEscalier, usePolicesHabillage } from './habillage/ui';
import { ECLIPSES_FILIGRANE } from './habillage/eclipses';

// Calque 2D GLOBAL de la vidéo complète (posé par l'assemblage par-dessus les chapitres) :
//  1) hook « CE BARRAGE SE VOIT DEPUIS L'ESPACE » pendant S01-S02, mot dit surligné (karaoké de L01) ;
//  2) pastille de série « ANIMAUX » en haut à gauche ;
//  3) sous-titres mot par mot de L02 à L10 (texte `affiche`), mot actif surligné, 1 à 4 mots,
//     jamais à cheval sur une coupe de SHOTS, bande y ≈ 1180-1420 ;
//  4) filigrane de la chaîne « LE MONDE EN BLOCS » (module src/blocs/marque), en haut à droite, à partir de S03.
// Pendant la FIN DE MARQUE (f ≥ FIN_MARQUE.from) le calque ne dessine RIEN : la fin est seule à l'écran.
// Rien d'autre : les éléments qui suivent la 3D (HUD satellite, mesure, étiquettes, dates…) sont
// dans ./habillage/ui.tsx et posés par les chapitres. Tout est une fonction pure de f.

/** Image d'impact de la bûche (plan S01, comme le test) : le hook et la pastille sursautent. */
export const IMPACT_HOOK_DEFAUT = 24;

/**
 * Avance (images) du surlignage sur le minutage des mots de voix.json. Ce minutage vient de l'alignement
 * ElevenLabs, qui retarde en moyenne de 0,06 s (≈ 2 images) sur la voix réelle : on allume donc 2 images plus tôt.
 * Un mot en avance de 1-2 images ne se voit pas ; un mot en retard, si.
 */
export const AVANCE_MOT = 2;
/**
 * Avance (images) de l'apparition d'un paquet sur son premier mot : le « pop » (4 images) se pose SUR la voix.
 * Mesuré sur les .wav (21 reprises de la voix après un silence) : un paquet apparaît entre 3 images avant et
 * 2 images après la reprise réelle (−100 ms … +55 ms). On préfère l'avance : on lit avant d'entendre.
 */
export const AVANCE_PAQUET = 3;
/**
 * Plaque d'ombre douce sous un texte (à mettre en FIN de text-shadow : elle passe sous le contour) : un halo sombre
 * qui suit la forme des lettres. Sur un fond clair (ciel, neige, sable) le blanc et le jaune s'en détachent ;
 * sur un fond sombre il ne se voit pas. c = épaisseur du contour du texte (px).
 */
export const haloSombre = (c: number) => `0 ${c}px ${Math.round(c * 2.4)}px rgba(8,5,3,0.7), 0 2px ${Math.round(c * 5.6)}px rgba(8,5,3,0.6), 0 0 ${c * 10}px rgba(8,5,3,0.35)`;
/** Attaque réelle de la voix dans chaque fichier Lxx.wav (s) : les fichiers commencent 30 ms avant (mesuré : 30-55 ms). */
const ATTAQUE_FICHIER_S = 0.035;

// ---------------------------------------------------------------------------------------------
// 1) HOOK (karaoké de L01)
// ---------------------------------------------------------------------------------------------

type MotHook = { texte: string; /** index du mot de L01 qui l'allume */ mot: number };
type LigneHook = { mots: MotHook[]; taille: number; retard: number; rot: number; cle?: boolean };
const HOOK: LigneHook[] = [
  // retards < 0 : à l'image 0 (l'aperçu TikTok / Reels / Shorts) les 3 lignes sont POSÉES à leur taille (le « pop »
  // et le gros de l'écrasement ont eu lieu avant l'image 0 ; il ne reste que la fin du rebond) : toute la promesse se lit
  { mots: [{ texte: 'CE', mot: 0 }, { texte: 'BARRAGE', mot: 1 }], taille: 104, retard: -9, rot: -2 },
  { mots: [{ texte: 'SE', mot: 4 }, { texte: 'VOIT', mot: 5 }, { texte: 'DEPUIS', mot: 6 }], taille: 76, retard: -7, rot: 1 },
  { mots: [{ texte: "L'ESPACE", mot: 7 }], taille: 140, retard: -5, rot: -3, cle: true },
];
/** Haut du bloc du hook (y ≈ 300-750). */
export const HOOK_HAUT = 300;
const L01 = ligne('L01');
/** Décalage (images) entre les sorties des 3 lignes du hook (cascade). */
const HOOK_CASCADE = 1;
/** Une ligne du hook n'est plus dessinée HOOK_EFFACE images après le début de sa sortie. */
const HOOK_EFFACE = 4;
/**
 * Début de la sortie du hook : le plus tard possible (« L'ESPACE » reste à l'écran jusqu'à la fin du mot), mais la
 * dernière ligne est effacée UNE image avant la coupe S02 → S03 : aucune trace du hook sur la vue satellite.
 */
export const HOOK_SORTIE = Math.min(L01.to - 1, SHOTS.S02.to - 1 - HOOK_EFFACE - (3 - 1) * HOOK_CASCADE);
/** Dernière image où le hook est encore visible (contrôle : doit être < SHOTS.S02.to). */
export const HOOK_DERNIERE_IMAGE = HOOK_SORTIE + (3 - 1) * HOOK_CASCADE + HOOK_EFFACE - 1;

/** Index du mot de L01 en cours (−1 avant le premier). */
function motL01(f: number): number {
  let i = -1;
  L01.mots.forEach((m, k) => {
    if (f >= L01.from + m.debut_s * FPS - AVANCE_MOT) i = k;
  });
  return i;
}

const Hook: React.FC<{ f: number; impact: number }> = ({ f, impact }) => {
  if (f >= SHOTS.S02.to) return null;
  const choc = wobble(f, impact, 18, 3.6, 7.5);
  const chocEcr = wobbleCos(f, impact, 0.09, 3.6, 8);
  const dit = motL01(f);
  // mot du hook allumé = le dernier mot du hook déjà dit (« BARRAGE » reste allumé pendant « de castors »)
  const allumeHook = Math.max(-1, ...HOOK.flatMap((l) => l.mots.map((m) => m.mot)).filter((k) => k <= dit));
  return (
    <div
      style={{
        position: 'absolute',
        left: CX_UTILE - 470,
        width: 940,
        top: HOOK_HAUT,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `translateY(${choc}px) scale(${1 + chocEcr * 0.6}, ${1 - chocEcr})`,
        transformOrigin: '50% 100%',
      }}
    >
      {HOOK.map((l, i) => {
        const t0 = l.retard;
        if (f < t0) return <div key={i} style={{ height: l.taille * 1.18 }} />;
        const pop = kf(f, [[t0, 0.72], [t0 + 5, 1, E.outBack]]);
        const ecr = wobbleCos(f, t0, 0.38, 2.6, 6.5);
        // sortie en cascade : anticipation (gonfle) puis s'envole et rétrécit
        const e = HOOK_SORTIE + i * HOOK_CASCADE;
        // plus rien de cette ligne à partir de e + HOOK_EFFACE (et donc rien à la coupe S02 → S03)
        if (f >= e + HOOK_EFFACE) return <div key={i} style={{ height: l.taille * 1.18 }} />;
        const sortie = kf(f, [[e, 1], [e + 2, 1.1, E.out], [e + HOOK_EFFACE, 0.55, E.in]]);
        const montee = kf(f, [[e + 2, 0], [e + HOOK_EFFACE, -70, E.in]]);
        // jamais de texte à moitié transparent (illisible) : il reste plein, rétrécit et s'envole, puis disparaît
        const opa = 1;
        const flotte = noise(`hook${i}`, f / 14) * 3;
        const sx = pop * sortie * (1 + ecr * 0.7);
        const sy = pop * sortie * (1 - ecr);
        const c = Math.max(4, Math.round(l.taille / 17));
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'center',
              columnGap: l.taille * 0.42,
              opacity: opa,
              transform: `translateY(${montee + flotte}px) rotate(${l.rot}deg) scale(${sx}, ${sy})`,
              transformOrigin: '50% 90%',
              marginTop: l.cle ? 6 : 0,
            }}
          >
            {l.mots.map((m) => {
              const allume = m.mot === allumeHook;
              const tMot = L01.from + (L01.mots[m.mot]?.debut_s ?? 0) * FPS - AVANCE_MOT;
              // le mot dit saute (écrasement → étirement) ; L'ESPACE donne un vrai coup de poing
              const saut = f >= tMot ? wobbleCos(f, tMot, l.cle ? 0.22 : 0.12, 3.2, 7) : 0;
              const couleur = l.cle || allume ? COULEURS.jaune : COULEURS.blanc;
              return (
                <span
                  key={m.texte}
                  style={{
                    display: 'inline-block',
                    fontFamily: POLICES.titre,
                    fontWeight: 700,
                    fontSize: l.taille,
                    lineHeight: 1.18,
                    letterSpacing: `${SERRAGE_TITRE}em`,
                    color: couleur,
                    whiteSpace: 'nowrap',
                    textShadow: `${ombreEscalier(c, c, 3)}, ${haloSombre(c)}`,
                    transform: `translateY(${allume && !l.cle ? -5 : 0}px) scale(${1 + saut * 0.6 + (allume && !l.cle ? 0.05 : 0)}, ${1 - saut + (allume && !l.cle ? 0.05 : 0)})`,
                    transformOrigin: '50% 85%',
                  }}
                >
                  {m.texte}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) PASTILLE DE SÉRIE « ANIMAUX »
// ---------------------------------------------------------------------------------------------

/** Patte en pixels (7×6), 1 = plein. */
const PATTE = ['0100010', '1100011', '0001000', '0111110', '1111111', '0111110'];

const Patte: React.FC<{ px: number; couleur: string }> = ({ px, couleur }) => (
  <div style={{ position: 'relative', width: 7 * px, height: 6 * px, flexShrink: 0 }}>
    {PATTE.flatMap((rang, y) =>
      rang.split('').map((v, x) =>
        v === '1' ? <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px, height: px, background: couleur }} /> : null,
      ),
    )}
  </div>
);

// (revue v4 : la pastille sautait à chaque chapitre et un reflet la traversait toutes les 3 s : avec le filigrane à
//  droite, la ligne d'en-tête faisait « interface de jeu ». Après le hook elle se range : plus petite, un peu
//  transparente, immobile. Elle ne vit que pendant le hook : pop d'entrée, sursaut à l'impact de la bûche, un reflet.)
/** Image où la pastille commence à se ranger, et durée du rangement. */
const PASTILLE_RANGE = SHOTS.S03.from + 12;
const PASTILLE_RANGE_DUREE = 8;

const Pastille: React.FC<{ f: number; impact: number }> = ({ f, impact }) => {
  const pop = kf(f, [[0, 0.86], [6, 1, E.outBack]]);
  const hop = wobble(f, impact, -7, 3.2, 7);
  const ecr = 0;
  // rangée après le hook : échelle 1 → 0,75, opacité 1 → 0,85
  const range = kf(f, [[PASTILLE_RANGE, 0], [PASTILLE_RANGE + PASTILLE_RANGE_DUREE, 1, E.inOut]]);
  // un seul reflet, pendant le hook
  const ph = (f - 50) / 14;
  const reflet = ph >= 0 && ph <= 1 ? ph : -1;
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.gauche,
        top: SAFE.haut + 14,
        transform: `translateY(${hop}px) scale(${pop * (1 + ecr * 0.6) * (1 - 0.25 * range)}, ${pop * (1 - ecr) * (1 - 0.25 * range)})`,
        transformOrigin: '0% 50%',
        opacity: 1 - 0.15 * range,
      }}
    >
      <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
      <div style={{ position: 'relative', background: COULEURS.encre, padding: 4, clipPath: coinsPixel(6) }}>
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '10px 18px 12px 14px',
            background: COULEURS.serie,
            boxShadow: `inset 0 5px 0 ${COULEURS.serieClair}, inset 0 -6px 0 ${COULEURS.serieSombre}`,
            clipPath: coinsPixel(4),
          }}
        >
          <Patte px={5} couleur={COULEURS.blanc} />
          <span
            style={{
              fontFamily: POLICES.titre,
              fontWeight: 700,
              fontSize: 32,
              lineHeight: 1,
              letterSpacing: 2,
              color: COULEURS.blanc,
              textShadow: `3px 3px 0 ${COULEURS.serieSombre}`,
              marginTop: 2,
            }}
          >
            ANIMAUX
          </span>
          {reflet >= 0 ? (
            <div style={{ position: 'absolute', top: -20, bottom: -20, width: 26, left: `${-20 + reflet * 130}%`, background: 'rgba(255,255,255,0.45)', transform: 'skewX(-20deg)' }} />
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) SOUS-TITRES MOT PAR MOT
// ---------------------------------------------------------------------------------------------

export type MotMinute = { mot: string; /** image (globale, fractionnaire) où le mot commence / finit */ a: number; b: number };
export type Paquet = {
  ligne: string;
  plan: Shot['id'];
  mots: MotMinute[];
  /** affichage : [a, b) en images globales, toujours DANS le plan `plan` */
  a: number;
  b: number;
  /** true = le paquet se referme (2 images, sans transparence) avant de disparaître en plein plan ;
   *  false = le paquet suivant enchaîne, ou la coupe du plan l'emporte */
  fondu: boolean;
};

/** Phrases sous-titrées (L01 est déjà écrite par le hook : pas de doublon). */
export const LIGNES_SOUS_TITREES = VOIX.filter((v) => v.id !== 'L01').map((v) => v.id);

const PLANS = Object.values(SHOTS);
const planDe = (f: number): Shot => PLANS.find((s) => f >= s.from && f < s.to) ?? SHOTS.S11;

const FIN_PHRASE = /[.,;:!?…]$/;
/** Taille nominale des sous-titres (Silkscreen 700). */
export const TAILLE_SOUS = 74;
/** Taille minimale quand un paquet est réduit pour tenir sur une ligne. */
const TAILLE_SOUS_MIN = 60;
/** Largeur utile des sous-titres (px). */
const LARGEUR_SOUS = 840; // (revue v4 : 900 → 840 : les lignes longues mordaient de 25 à 35 px sur la colonne d'icônes, x > 940)
/** Écart entre deux mots (px). */
const ECART_MOTS = 40;
/** Avance moyenne d'une lettre de Silkscreen 700 resserrée, en em (mesurée sur rendu). */
const AVANCE_EM = 0.78;
/** Taille des chiffres (Press Start 2P) relative au texte (Silkscreen) : mêmes hauteurs de capitales. */
const RAPPORT_CHIFFRES = 0.86;
/** Centre vertical des sous-titres (bande 1180-1420). */
export const SOUS_Y = 1300;
/** Un paquet reste affiché jusqu'à TENUE_SOUS images après la fin de son dernier mot (borné au plan). */
const TENUE_SOUS = 12;

/**
 * Lisibilité sur TOUS les fonds (ciel pâle, neige, sable jaune, forêt chargée) :
 *  - contour presque noir, épais (1/12 de la taille : 6 px à 74 px), fermé aussi du côté de l'extrusion ;
 *  - extrusion en marches plus sombre que celle du reste de l'habillage (elle reste du côté sombre sur fond clair) ;
 *  - sous les lettres, une plaque d'ombre douce (halo sombre qui suit la forme du texte) : le blanc et le jaune
 *    se détachent même sur un fond aussi clair qu'eux ;
 *  - jamais de texte à moitié transparent (ni à l'entrée ni à la sortie).
 */
const ENCRE_SOUS = '#0C0805';
const RELIEF_SOUS = '#3A2412';
export function ombreSous(taille: number): string {
  const c = Math.max(5, Math.round(taille / 12));
  return `${ombreEscalier(c, 4, 2, ENCRE_SOUS, RELIEF_SOUS)}, ${haloSombre(c)}`;
}

/** Texte affiché d'un mot : majuscules, sans la ponctuation finale (sauf « ? »). */
export const nettoie = (m: string) => m.replace(/[\s.,;:…]+$/, '').toUpperCase();
const lettres = (mots: MotMinute[]) => mots.reduce((s, x) => s + nettoie(x.mot).length, 0);
/** Taille de police d'un paquet : 74 px, réduite (≥ 60) pour tenir sur UNE ligne ; sinon 74 sur deux lignes. */
export function tailleSous(mots: MotMinute[]): number {
  const t = (LARGEUR_SOUS - ECART_MOTS * (mots.length - 1)) / (lettres(mots) * AVANCE_EM);
  return t >= TAILLE_SOUS ? TAILLE_SOUS : t >= TAILLE_SOUS_MIN ? Math.floor(t) : TAILLE_SOUS;
}

/**
 * Petits mots qui ne terminent pas un paquet : on ne coupe pas après un article, une préposition, « ne », un
 * pronom sujet (sinon le mot ne s'allume qu'une image avant que le paquet change, et la lecture accroche).
 */
const LIANTS = new Set(['LE', 'LA', 'LES', 'UN', 'UNE', 'DES', 'DE', 'DU', 'AU', 'AUX', 'ET', 'OU', 'NI', 'NE', 'QUE', 'POUR', 'PAR', 'SUR', 'SOUS', 'SANS', 'EN', 'À', 'DANS', 'IL', 'ELLE', 'ON']);
/** Coût d'une coupure après un petit mot : fort s'il est dit en moins de MOT_ECLAIR images (il clignoterait), léger sinon. */
const COUT_LIANT = 8;
const COUT_LIANT_ECLAIR = 30;
const MOT_ECLAIR = 5;

/** Coût d'un paquet pour le découpage optimal (plus bas = mieux). */
function cout(g: MotMinute[]): number {
  if (g.length > 4) return Infinity;
  const n = lettres(g) + g.length - 1;
  const uneLigne = (LARGEUR_SOUS - ECART_MOTS * (g.length - 1)) / (lettres(g) * AVANCE_EM) >= TAILLE_SOUS_MIN;
  let c = 10; // chaque paquet coûte : on préfère peu de paquets
  if (g.length === 1) c += 22; // un mot seul : à éviter (sauf si inévitable ou si l'alternative coupe après un petit mot)
  if (!uneLigne) c += 40 + Math.max(0, n - 24) * 40; // deux lignes : en dernier recours seulement
  else c += Math.max(0, n - 15) * 1.5; // réduit : léger coût
  return c;
}

/** Découpage optimal d'un segment (programmation dynamique sur les coupures). */
function decoupe(seg: MotMinute[]): MotMinute[][] {
  const best: number[] = [0];
  const prev: number[] = [0];
  for (let j = 1; j <= seg.length; j++) {
    best[j] = Infinity;
    // couper APRÈS un petit mot de liaison coûte cher (sauf en fin de segment : la ponctuation ou la pause l'impose)
    const der = seg[j - 1];
    const liant = j < seg.length && LIANTS.has(nettoie(der.mot)) ? (seg[j].a - der.a < MOT_ECLAIR ? COUT_LIANT_ECLAIR : COUT_LIANT) : 0;
    for (let i = Math.max(0, j - 4); i < j; i++) {
      const c = best[i] + cout(seg.slice(i, j)) + liant;
      if (c < best[j]) {
        best[j] = c;
        prev[j] = i;
      }
    }
  }
  const out: MotMinute[][] = [];
  for (let j = seg.length; j > 0; j = prev[j]) out.unshift(seg.slice(prev[j], j));
  return out;
}

/**
 * Regroupe les mots en paquets de 1 à 4.
 * Coupures obligatoires : fin de proposition (ponctuation), pause de la voix, coupe de plan ;
 * puis découpage optimal de chaque segment (équilibré, une ligne de préférence, jamais coupé après un petit mot).
 */
export function paquets(): Paquet[] {
  const res: Omit<Paquet, 'fondu'>[] = [];
  for (const l of VOIX) {
    if (!LIGNES_SOUS_TITREES.includes(l.id)) continue;
    const mots: MotMinute[] = l.mots.map((m, i) => {
      const a = l.from + m.debut_s * FPS;
      // premier mot de la phrase : l'alignement le donne 1 à 4 images après l'attaque réelle (mesurée au début du
      // fichier) → on le recale sur l'attaque, pour que le sous-titre parte AVEC la voix
      return { mot: m.mot, a: i === 0 ? Math.min(a, l.from + ATTAQUE_FICHIER_S * FPS + AVANCE_MOT) : a, b: l.from + m.fin_s * FPS };
    });
    const segments: MotMinute[][] = [[]];
    mots.forEach((m, i) => {
      segments[segments.length - 1].push(m);
      const suiv = mots[i + 1];
      if (!suiv) return;
      const autrePlan = planDe(Math.round(suiv.a)).id !== planDe(Math.round(m.a)).id;
      const pause = suiv.a - m.a > nettoie(m.mot).length * 2.2 + 0.45 * FPS;
      if (autrePlan || pause || FIN_PHRASE.test(m.mot)) segments.push([]);
    });
    for (const seg of segments) {
      for (const g of decoupe(seg)) {
        res.push({ ligne: l.id, plan: planDe(Math.round(g[0].a)).id, mots: g, a: g[0].a, b: g[g.length - 1].b });
      }
    }
  }
  // durée d'affichage : jusqu'au paquet suivant (s'il suit de près), sinon fin du dernier mot + TENUE_SOUS images,
  // toujours bornée au plan (jamais à cheval sur une coupe ; S11 et la fin de marque n'ont aucun sous-titre)
  return res.map((p, i) => {
    const plan = SHOTS[p.plan];
    const suiv = res[i + 1];
    const debut = Math.max(plan.from, p.a - AVANCE_PAQUET);
    const fin = Math.min(plan.to, FIN_MARQUE.from, p.b + TENUE_SOUS);
    const enchaine = !!suiv && suiv.plan === p.plan && suiv.a - AVANCE_PAQUET <= fin;
    return { ...p, a: debut, b: enchaine ? suiv.a - AVANCE_PAQUET : fin, fondu: !enchaine && fin < plan.to };
  });
}

/** Paquets calculés une fois (VOIX ne change pas pendant un rendu). */
export const PAQUETS: Paquet[] = paquets();

const SousTitres: React.FC<{ f: number }> = ({ f }) => {
  const p = PAQUETS.find((x) => f >= x.a && f < x.b);
  if (!p) return null;
  const t0 = p.a;
  const pop = kf(f, [[t0, 0.8], [t0 + 4, 1, E.outBack]]);
  const ecr = wobbleCos(f, t0, 0.12, 3, 8);
  // sortie en plein plan : le paquet reste PLEIN et s'aplatit en 2 images (jamais de texte à moitié transparent) ;
  // à une coupe, il tient jusqu'à la dernière image du plan
  const ferme = p.fondu ? kf(f, [[p.b - 2.5, 0], [p.b, 1, E.in]]) : 0;
  const taille = tailleSous(p.mots);
  const ombre = ombreSous(taille);
  let actif = 0;
  p.mots.forEach((m, i) => {
    if (f >= m.a - AVANCE_MOT) actif = i;
  });
  return (
    <div
      style={{
        position: 'absolute',
        left: CX_UTILE - LARGEUR_SOUS / 2 - 20,
        width: LARGEUR_SOUS + 40,
        top: SOUS_Y,
        transform: `translateY(-50%) scale(${pop * (1 + ecr * 0.5) * (1 + 0.08 * ferme)}, ${pop * (1 - ecr) * (1 - 0.85 * ferme)})`,
        transformOrigin: '50% 60%',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'baseline',
        columnGap: ECART_MOTS,
        rowGap: 4,
      }}
    >
      {p.mots.map((m, i) => {
        const estActif = i === actif;
        const txt = nettoie(m.mot);
        const chiffre = /^\d/.test(txt);
        // le mot actif grossit, mais jamais de plus de ~14 px de chaque côté (pas de mots collés)
        const largeur = txt.length * AVANCE_EM * taille;
        const marge = 28 / largeur;
        const tMot = Math.max(m.a - AVANCE_MOT, t0);
        const saut = estActif ? 1 + Math.min(chiffre ? 0.1 : 0.06, marge * 0.6) + Math.min(0.1, marge * 0.4) * wobbleCos(f, tMot, 1, 4, 9) : 1;
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              // chiffres en Press Start 2P (le « 4 » de Silkscreen se lit mal), même hauteur de capitales
              fontFamily: chiffre ? POLICES.chiffres : POLICES.titre,
              fontWeight: chiffre ? 400 : 700,
              fontSize: chiffre ? Math.round(taille * RAPPORT_CHIFFRES) : taille,
              lineHeight: chiffre ? 1.18 / RAPPORT_CHIFFRES : 1.18,
              letterSpacing: chiffre ? 0 : `${SERRAGE_TITRE}em`,
              // un nombre déjà affiché par un calque (tampon, compteur) n'est pas allumé en jaune : une seule info forte à la fois
              color: estActif && !chiffre ? COULEURS.jaune : COULEURS.blanc,
              textShadow: ombre,
              transform: `scale(${saut}) translateY(${estActif ? -4 : 0}px)`,
              transformOrigin: '50% 80%',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {chiffre ? txt : <Glyphes texte={txt} />}
          </span>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------------------------

/** Le filigrane de la chaîne arrive au début de S03 (jamais pendant le hook S01-S02 : la 1re seconde est au sujet). */
export const FILIGRANE_DEBUT = SHOTS.S03.from;
/** Première image SANS habillage : la fin de marque (Mondo, « ABONNE-TOI », « À DEMAIN ! ») est seule à l'écran. */
export const HABILLAGE_FIN = FIN_MARQUE.from;

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image d'impact de la bûche en S01 (défaut IMPACT_HOOK_DEFAUT = 24) */
  impact?: number;
  /** false = ne pas dessiner le filigrane de la chaîne (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /**
   * Intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse.
   * Défaut : ECLIPSES_FILIGRANE (calculé depuis la caméra et la tête de l'explorateur de C5, voir habillage/eclipses.ts).
   */
  eclipses?: [number, number][];
};

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = ECLIPSES_FILIGRANE }) => {
  usePolicesHabillage();
  // fin de marque : plus rien (ni pastille, ni filigrane, ni sous-titre) — coupe franche avec le plan S11
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      <SousTitres f={f} />
      <Hook f={f} impact={impact} />
      <Pastille f={f} impact={impact} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};
