import React from 'react';
import { FIN_MARQUE, FPS, SHOTS, VOIX } from '../timing';
import type { Ligne, Shot } from '../timing';
import { E, kf, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE } from '../../barrage/habillage/ui';
import { Lettres, aUnAccent, haloSombre, largeurLettres, traitImage, unites } from './texte';

// Sous-titres mot par mot de la vidéo « la Grande Pyramide » : L02 → L11 en entier, et le DÉBUT de L01
// (« LA GRANDE PYRAMIDE, / C'EST ») : la suite de L01 est écrite par le hook, qui ne nomme pas le sujet. Sans ce
// paquet d'accroche, un spectateur sans le son lisait « ENVIRON 1 BLOC TOUTES LES 2 MINUTES » sans savoir de quoi.
// Il n'est PAS à l'image 0 (l'aperçu ne montre que le hook) : il arrive avec la voix, à l'image 3.
// Repris de la vidéo 1 (src/blocs/barrage/Habillage.tsx), avec cinq différences :
//   1) ils sont écrits dans le lettrage de la chaîne (./texte.tsx) et plus en Silkscreen, dont le « M » et le « N »
//      se lisaient « H » en taille téléphone ; capitales de 56 px au lieu de 45 ;
//   2) le découpage en paquets est ÉDITORIAL (table DECOUPE : 2 à 4 mots, unités de sens, jamais un mot seul),
//      vérifié contre voix.json ; s'il ne correspond plus à la voix, un découpage automatique prend le relais ;
//   3) un paquet peut tenir sur DEUX rangs choisis à la main (« / » dans la table) plutôt qu'être rétréci ;
//   4) les nombres : « 2,3 » est un seul mot ; « 20 » + « 000 » (deux mots de voix.json) = un seul nombre « 20 000 »
//      écrit avec une espace fine ;
//   5) la taille est calculée sur la largeur exacte des lettres, plus sur une moyenne.
// Jamais à cheval sur une coupe de SHOTS, bande y ≈ 1180-1420, rien à partir de FIN_MARQUE.from.

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
/** Avance (images) de l'apparition d'un paquet sur son premier mot : on lit avant d'entendre. */
export const AVANCE_PAQUET = 3;
/** Attaque réelle de la voix dans chaque fichier Lxx.wav (s) : les fichiers commencent 30 ms avant. */
const ATTAQUE_FICHIER_S = 0.035;
/** Un paquet reste jusqu'à TENUE_SOUS images après la fin de son dernier mot (borné au plan). */
const TENUE_SOUS = 12;
/** Le paquet d'accroche, lui, passe la main au hook : il se referme TENUE_ACCROCHE images après le premier mot du hook. */
const TENUE_ACCROCHE = 4;

/** Pixel de lettre nominal (capitales de 56 px) et minimal (rang rétréci pour tenir sur la largeur). */
export const PX_SOUS = 8;
export const PX_SOUS_MIN = 6;
/** Largeur utile d'un rang (px) : centré sur la zone utile, il s'arrête avant la colonne d'icônes (x < 920). */
export const LARGEUR_SOUS = 840;
/** Écart entre deux mots, en pixels de lettre (le même que dans un texte d'un seul tenant). */
const ECART_MOTS = 5;
/** Centre vertical des sous-titres (bande 1180-1420). */
export const SOUS_Y = 1300;

/**
 * Découpage éditorial : un élément = un paquet affiché ; « / » = passage au second rang.
 * Les mots sont ceux de `affiche` (voix.json), dans l'ordre, sans en oublier.
 */
export const DECOUPE: Record<string, string[]> = {
  // L01 : seulement les mots d'avant le hook (voir ACCROCHE_AVANT)
  L01: ["La Grande Pyramide, / c'est"],
  L02: ['En comptant', '10 heures par jour,', 'tous les jours.'],
  L03: ['Pendant une', "vingtaine d'années,", 'selon la tradition.'],
  L04: ['Fais le compte :', 'environ 2,3', 'millions de blocs.'],
  L05: ['Sans fer', 'ni chariot à roues :', 'du cuivre,', 'de la pierre,', 'du bois.'],
  L06: ['2 à 3 tonnes', 'le bloc,', 'en moyenne.'],
  L07: ['Alors, comment', 'tenir ce rythme ?', 'Une carrière', 'juste à côté.'],
  L08: ['Peut-être / en mouillant', 'le sable :', "en labo, l'effort", 'est divisé', 'par deux, environ.'],
  L09: ['Et des bras :', 'de quelques / milliers', 'à 20 000 hommes.'],
  L10: ['Des Égyptiens', 'mobilisés / et nourris,', 'pas des esclaves.'],
  L11: ['Qui tirait / les blocs ?', 'On le sait.', 'Comment ils / montaient ?', 'On en débat / encore.'],
};

export type MotMinute = { mot: string; /** image (globale, fractionnaire) où le mot commence / finit */ a: number; b: number };
export type Paquet = {
  ligne: string;
  plan: Shot['id'];
  /** un ou deux rangs de mots */
  rangs: MotMinute[][];
  /** affichage : [a, b[ en images globales, toujours DANS le plan `plan` */
  a: number;
  b: number;
  /** true = le paquet se referme (2 images, sans transparence) en plein plan ; false = le suivant enchaîne, ou la coupe l'emporte */
  fondu: boolean;
  /** pixel de lettre de ce paquet (capitale = 7 × px) */
  px: number;
  /** true = paquet d'accroche (début de L01, pendant le hook) : masqué par `<SousTitres accroche={false} />` */
  accroche?: boolean;
};

/** Phrases sous-titrées en entier (L01 n'a qu'un paquet d'accroche : la suite est écrite par le hook, pas de doublon). */
export const LIGNES_SOUS_TITREES = VOIX.filter((v) => v.id !== 'L01').map((v) => v.id);
/** Phrase dont seul le début est sous-titré, et fragment du premier mot que le hook écrit lui-même. */
export const LIGNE_ACCROCHE = 'L01';
export const ACCROCHE_AVANT = 'environ';

const PLANS = Object.values(SHOTS);
const planDe = (f: number): Shot => PLANS.find((s) => f >= s.from && f < s.to) ?? SHOTS.S11;

/**
 * Texte affiché d'un mot : capitales ; la ponctuation finale tombe (« . ; : … »), sauf « ? » et « ! » ;
 * la virgule ne reste qu'au MILIEU d'un rang (« ALORS, COMMENT »).
 */
export function afficheMot(mot: string, finDeRang: boolean): string {
  let t = mot.toUpperCase().replace(/\s*[.;:…]+$/, '');
  if (finDeRang) t = t.replace(/,$/, '');
  return t;
}

const texteRang = (rang: MotMinute[]) => rang.map((m, i) => afficheMot(m.mot, i === rang.length - 1));
/** Largeur d'un rang, en pixels de lettre. */
export function unitesRang(rang: MotMinute[]): number {
  return texteRang(rang).reduce((s, t) => s + unites(t), 0) + ECART_MOTS * (rang.length - 1);
}
/** Pixel de lettre d'un paquet : 8, réduit par pas de 0,5 (≥ 6) pour que le rang le plus long tienne dans LARGEUR_SOUS. */
export function pxPaquet(rangs: MotMinute[][]): number {
  const u = Math.max(...rangs.map(unitesRang));
  return u * PX_SOUS <= LARGEUR_SOUS ? PX_SOUS : Math.max(PX_SOUS_MIN, Math.floor((LARGEUR_SOUS / u) * 2) / 2);
}

/** Mots minutés d'une phrase ; « 20 » + « 000 » → un seul mot « 20 000 ». */
export function motsMinutes(l: Ligne): MotMinute[] {
  const mots: MotMinute[] = l.mots.map((m, i) => {
    const a = l.from + m.debut_s * FPS;
    // premier mot : l'alignement le donne 1 à 4 images après l'attaque réelle → recalé sur l'attaque du fichier
    return { mot: m.mot, a: i === 0 ? Math.min(a, l.from + ATTAQUE_FICHIER_S * FPS + AVANCE_MOT) : a, b: l.from + m.fin_s * FPS };
  });
  const out: MotMinute[] = [];
  for (const m of mots) {
    const der = out[out.length - 1];
    if (der && /^\d{1,3}$/.test(der.mot) && /^\d{3}[.,;:!?…]?$/.test(m.mot)) out[out.length - 1] = { mot: `${der.mot} ${m.mot}`, a: der.a, b: m.b };
    else out.push(m);
  }
  return out;
}

/** Applique la table DECOUPE à une phrase ; null si la table ne correspond pas aux mots de voix.json. */
function decoupeEditoriale(l: Ligne, mots: MotMinute[]): MotMinute[][][] | null {
  const table = DECOUPE[l.id];
  if (!table) return null;
  let k = 0;
  const paquets: MotMinute[][][] = [];
  for (const p of table) {
    const rangs: MotMinute[][] = [];
    for (const texte of p.split(' / ')) {
      const rang: MotMinute[] = [];
      let acc = '';
      while (acc !== texte) {
        const m = mots[k++];
        if (!m) return null;
        acc = acc ? `${acc} ${m.mot}` : m.mot;
        if (acc.length > texte.length) return null;
        rang.push(m);
      }
      rangs.push(rang);
    }
    paquets.push(rangs);
  }
  return k === mots.length ? paquets : null;
}

/** Petits mots qui ne terminent pas un paquet (découpage automatique de secours). */
const LIANTS = new Set(['LE', 'LA', 'LES', 'UN', 'UNE', 'DES', 'DE', 'DU', 'AU', 'AUX', 'ET', 'OU', 'NI', 'NE', 'QUE', 'POUR', 'PAR', 'SUR', 'SOUS', 'SANS', 'EN', 'À', 'DANS', 'IL', 'ILS', 'ELLE', 'ON', 'CE']);
/**
 * Découpage automatique de secours (si la voix change sans que DECOUPE suive) : programmation dynamique,
 * 2 à 4 mots par paquet, coupure de préférence après une ponctuation, jamais après un petit mot, un seul rang.
 */
function decoupeAuto(mots: MotMinute[]): MotMinute[][][] {
  const n = mots.length;
  const best: number[] = [0];
  const prev: number[] = [0];
  for (let j = 1; j <= n; j++) {
    best[j] = Infinity;
    const der = mots[j - 1].mot;
    const fin = j === n ? 0 : /[.?!:;…]$/.test(der) ? -30 : /,$/.test(der) ? -12 : LIANTS.has(afficheMot(der, true)) ? 25 : 0;
    for (let i = Math.max(0, j - 4); i < j; i++) {
      const g = mots.slice(i, j);
      const dedans = g.slice(0, -1).filter((m) => /[.?!:;…]$/.test(m.mot)).length * 60;
      const large = Math.max(0, unitesRang(g) * PX_SOUS_MIN - LARGEUR_SOUS) * 2;
      const c = best[i] + 10 + (g.length === 1 ? 40 : 0) + dedans + large + fin;
      if (c < best[j]) {
        best[j] = c;
        prev[j] = i;
      }
    }
  }
  const out: MotMinute[][][] = [];
  for (let j = n; j > 0; j = prev[j]) out.unshift([mots.slice(prev[j], j)]);
  return out;
}

/** true pour chaque phrase dont le découpage vient de la table DECOUPE (false = secours automatique). */
export const DECOUPE_SUIVIE: Record<string, boolean> = {};

/** Tous les paquets de la vidéo, dans l'ordre. */
export function paquets(): Paquet[] {
  const res: Omit<Paquet, 'fondu'>[] = [];
  for (const l of VOIX) {
    const accroche = l.id === LIGNE_ACCROCHE;
    if (!accroche && !LIGNES_SOUS_TITREES.includes(l.id)) continue;
    let mots = motsMinutes(l);
    if (accroche) {
      // seulement les mots dits AVANT le premier mot du hook ; si la phrase ne contient plus ce mot : pas d'accroche
      const k = mots.findIndex((m) => m.mot.toLowerCase().includes(ACCROCHE_AVANT));
      if (k < 2) continue;
      mots = mots.slice(0, k);
    }
    const edito = decoupeEditoriale(l, mots);
    DECOUPE_SUIVIE[l.id] = edito !== null;
    for (const rangs of edito ?? decoupeAuto(mots)) {
      const tous = rangs.flat();
      res.push({ ligne: l.id, plan: planDe(Math.round(tous[0].a)).id, rangs, a: tous[0].a, b: tous[tous.length - 1].b, px: pxPaquet(rangs), ...(accroche ? { accroche: true } : {}) });
    }
  }
  // durée d'affichage : jusqu'au paquet suivant (s'il suit de près), sinon fin du dernier mot + TENUE_SOUS images,
  // toujours bornée au plan (jamais à cheval sur une coupe) et à la fin de marque
  return res.map((p, i) => {
    const plan = SHOTS[p.plan];
    const suiv = res[i + 1];
    const debut = Math.max(plan.from, p.a - AVANCE_PAQUET);
    const fin = Math.min(plan.to, FIN_MARQUE.from, p.b + (p.accroche ? TENUE_ACCROCHE : TENUE_SOUS));
    const enchaine = !!suiv && suiv.plan === p.plan && suiv.a - AVANCE_PAQUET <= fin;
    return { ...p, a: debut, b: enchaine ? suiv.a - AVANCE_PAQUET : fin, fondu: !enchaine && fin < plan.to };
  });
}

/** Paquets calculés une fois (VOIX ne change pas pendant un rendu). */
export const PAQUETS: Paquet[] = paquets();

export const SousTitres: React.FC<{ f: number; /** false = sans le paquet d'accroche de L01 (défaut true) */ accroche?: boolean }> = ({ f, accroche = true }) => {
  const p = PAQUETS.find((x) => f >= x.a && f < x.b);
  if (!p || (p.accroche && !accroche)) return null;
  const t0 = p.a;
  const pop = kf(f, [[t0, 0.8], [t0 + 4, 1, E.outBack]]);
  const ecr = wobbleCos(f, t0, 0.12, 3, 8);
  // sortie en plein plan : le paquet reste PLEIN et s'aplatit en 2 images ; à une coupe, il tient jusqu'à la dernière image
  const ferme = p.fondu ? kf(f, [[p.b - 2.5, 0], [p.b, 1, E.in]]) : 0;
  const px = p.px;
  const gabarit = traitImage(px, COULEURS.blanc);
  const surplus = 2 * (gabarit.contour ?? 0) + (gabarit.relief ?? 0); // ce que chaque mot ajoute autour de ses lettres
  const tous = p.rangs.flat();
  let actif = 0;
  tous.forEach((m, i) => {
    if (f >= m.a - AVANCE_MOT) actif = i;
  });
  let idx = 0;
  return (
    <div
      style={{
        position: 'absolute',
        left: CX_UTILE - LARGEUR_SOUS / 2 - 40,
        width: LARGEUR_SOUS + 80,
        top: SOUS_Y,
        transform: `translateY(-50%) scale(${pop * (1 + ecr * 0.5) * (1 + 0.08 * ferme)}, ${pop * (1 - ecr) * (1 - 0.85 * ferme)})`,
        transformOrigin: '50% 60%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        // plaque d'ombre douce : lisible sur le calcaire au soleil comme sur le ciel ou l'ombre
        filter: haloSombre(px),
      }}
    >
      {p.rangs.map((rang, r) => {
        const textes = texteRang(rang);
        // deux rangs : ils se touchent presque (le contour fait l'écart), sauf si le second porte un accent
        const ecartRang = r === 0 ? 0 : textes.some(aUnAccent) ? Math.round(px * 3.2) - surplus + (gabarit.contour ?? 0) * 2 : Math.round(px * 0.6);
        return (
          <div key={r} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', columnGap: ECART_MOTS * px - surplus, marginTop: ecartRang }}>
            {rang.map((m, i) => {
              const k = idx++;
              const estActif = k === actif;
              const txt = textes[i];
              const chiffre = /^\d/.test(txt);
              // le mot actif grossit, mais jamais de plus de ~13 px de chaque côté (pas de mots collés)
              const marge = 26 / Math.max(1, largeurLettres(txt, px));
              const tMot = Math.max(m.a - AVANCE_MOT, t0);
              const saut = estActif ? 1 + Math.min(chiffre ? 0.1 : 0.06, marge * 0.6) + Math.min(0.1, marge * 0.4) * wobbleCos(f, tMot, 1, 4, 9) : 1;
              return (
                <div key={i} style={{ transform: `scale(${saut}) translateY(${estActif ? -4 : 0}px)`, transformOrigin: '50% 80%', flexShrink: 0 }}>
                  {/* le mot dit est TOUJOURS jaune, nombres compris : un karaoké qui saute un mot (« 2 À 3 TONNES » restait
                      blanc 22 images) se lit comme une panne de synchro */}
                  <Lettres texte={txt} {...traitImage(px, estActif ? COULEURS.jaune : COULEURS.blanc)} />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
