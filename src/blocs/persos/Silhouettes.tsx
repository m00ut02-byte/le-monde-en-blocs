import React from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { Box, Joint } from '../kit/rig';
import type { V3 } from '../kit/camera';
import { pixelTexture, rnd } from '../kit/textures';
import { E, kf, noise, wobble } from '../../anim/motion';
import { angleLevier, avanceCorde, instantsDe, LEVIER_APPUI, LEVIER_PERIODE, LEVIER_PREMIER, LEVIER_TIENT, TIRE_PAS, TIRE_PERIODE, TIRE_PREMIER } from './humain/ouvrier';

// Silhouettes lointaines des ouvriers (plans larges, arrière-plans, foule devinée) : QUATRE pavés par homme
// (jambes brunes, pagne clair, buste brun, tête), plus un ou deux pavés pour les bras et un ou deux pour ce qu'il porte.
// Très peu coûteux, vivants malgré tout : chacun se casse à la taille, s'écrase, rebondit, balance les bras, et dans
// une file chacun est décalé d'un temps. Fonction pure de l'image f. Repère : pivot au sol, regarde +Z, taille 1 = 1,82 bloc.

export type TypeSilhouette = 'haleur' | 'levier' | 'jarre' | 'panier' | 'marcheur' | 'accelere';

/** Durée d'un pas des silhouettes qui marchent (images) et vitesse conseillée (blocs par image) pour les déplacer. */
export const SILHOUETTE_PAS = 12;
export const SILHOUETTE_VITESSE = 0.034;
/** Accéléré : durée d'un sautillement (images) et longueur d'un bond (blocs). */
export const ACCELERE_SAUT = 5;
export const ACCELERE_BOND = 0.5;
/** Hauteur d'une silhouette de taille 1. */
export const SILHOUETTE_HAUTEUR = 1.82;
/**
 * Où passe la corde d'un haleur en silhouette (repère de la silhouette, taille 1) : écart latéral (× cote) et hauteur
 * des mains. À peu près les valeurs de l'ouvrier détaillé (CORDE) : une même corde droite sert aux deux.
 */
export const SILHOUETTE_CORDE = { x: 0.3, y: 0.79 };
/** Levier d'une silhouette : même point d'appui et mêmes angles que l'ouvrier détaillé (LEVIER_APPUI, angleLevier). */
export const SILHOUETTE_LEVIER = { appui: LEVIER_APPUI, arriere: 1.45, bec: 0.3 };

const HANCHE = 0.74; // hauteur de la taille (pivot du buste)
const TORSE = 0.48;
const TETE = 0.6; // grosse tête, comme l'ouvrier détaillé : on lit « un bonhomme », pas un poteau (0,66 : vue d'en haut, la foule n'était plus que des carrés de cheveux noirs)
const BRAS = 0.42;

const PEAUX = ['#7c5842', '#684633', '#8e6a50', '#77503c'];
const CHEVEUX = '#1c1714';
const LIN = '#e9e2cf';
const NOIR: [number, number, number] = [42, 28, 20];

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const versHex = (c: [number, number, number]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** Assombrit une couleur vers un brun presque noir (contre-jour), par paliers (peu de matières créées). */
function teinte(c: string, contreJour: number): string {
  const k = Math.round(Math.max(0, Math.min(1, contreJour)) * 5) / 5;
  if (k === 0) return c;
  const a = hex(c);
  return versHex([a[0] + (NOIR[0] - a[0]) * k, a[1] + (NOIR[1] - a[1]) * k, a[2] + (NOIR[2] - a[2]) * k]);
}

/** Nuance d'une couleur : k < 1 plus sombre, k > 1 plus claire. */
const nuance = (c: string, k: number) => versHex(hex(c).map((v) => Math.max(0, Math.min(255, v * k))) as [number, number, number]);
/** Grain de pixels (trois tons) : le même « pixel art » que l'ouvrier détaillé, pour que les deux se mêlent dans une même file. */
const grain = (c: string, cle: string, x: number, y: number) => nuance(c, [0.92, 1, 1, 1.07][Math.floor(rnd(cle, x, y) * 4) % 4]);

export type TeteTex = { face: THREE.Texture; cote: THREE.Texture; dessus: THREE.Texture; peau: THREE.Texture; torse: THREE.Texture; lin: THREE.Texture };
const teteCache = new Map<string, TeteTex>();
/**
 * Textures d'une silhouette (8 × 8, mises en cache par teinte) : tête d'un seul pavé (peau, cheveux noirs courts, deux yeux
 * blancs à pupille, un trait de bouche), peau et lin à grain de pixels, buste à pectoraux esquissés.
 */
function teteTex(peau: string, cheveux: string, lin: string, blanc: string): TeteTex {
  const k = peau + cheveux + lin + blanc;
  let t = teteCache.get(k);
  if (!t) {
    const ombre = nuance(peau, 0.8);
    t = {
      face: pixelTexture(8, 8, (x, y) => {
        if (y <= 1 || (y === 2 && (x === 0 || x === 7 || x === 3))) return grain(cheveux, 'sh', x, y);
        if ((y === 3 || y === 4) && (x === 1 || x === 2 || x === 5 || x === 6)) return y === 4 && (x === 2 || x === 5) ? cheveux : blanc;
        if (y === 6 && (x === 3 || x === 4)) return nuance(peau, 0.62);
        if (y === 2) return ombre;
        return grain(peau, 'sf' + peau, x, y);
      }),
      cote: pixelTexture(8, 8, (x, y) => (y <= 1 || (y <= 3 && x >= 6) ? grain(cheveux, 'sh', x, y) : grain(peau, 'sc' + peau, x, y))),
      dessus: pixelTexture(4, 4, (x, y) => grain(cheveux, 'sd', x, y)),
      peau: pixelTexture(4, 4, (x, y) => grain(peau, 'sp' + peau, x, y)),
      torse: pixelTexture(8, 8, (x, y) => ((y === 3 && x !== 0 && x !== 7 && x !== 3 && x !== 4) || (y >= 1 && y <= 5 && (x === 3 || x === 4) && y % 2 === 1) ? ombre : grain(peau, 'st' + peau, x, y))),
      lin: pixelTexture(4, 4, (x, y) => (y === 0 ? nuance(lin, 1.05) : y === 3 ? nuance(lin, 0.88) : grain(lin, 'sl', x, y))),
    };
    teteCache.set(k, t);
  }
  return t;
}

/** Côté de la tête cubique d'une silhouette (taille 1). */
export const SILHOUETTE_TETE = TETE;
/**
 * Couleurs et textures d'une silhouette, pour qui dessine ses propres pavés dans le même style (ex. une silhouette à deux
 * jambes) : `peau` et `lin` (couleurs unies, déjà assombries par le contre-jour) et `tex` = { face, cote, dessus } pour la tête
 * (face sur +Z), `peau` (membres), `torse` (face avant du buste), `lin` (pagne). Même tirage que <Silhouette graine contreJour>.
 */
export function texturesSilhouette(graine: string, contreJour = 0): { peau: string; lin: string; tex: TeteTex } {
  const peau = teinte(PEAUX[Math.floor(random(`${graine}:1`) * PEAUX.length)], contreJour);
  const lin = teinte(LIN, contreJour * 0.85);
  return { peau, lin, tex: teteTex(peau, teinte(CHEVEUX, contreJour), lin, teinte('#f1ece0', contreJour * 0.7)) };
}

export type SilhouetteProps = {
  /** image locale */
  f: number;
  type: TypeSilhouette;
  /** pivot au sol */
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  /** échelle (1 = 1,82 bloc de haut, à peu près un ouvrier détaillé) */
  taille?: number;
  /** teint, carrure et rythme propres */
  graine?: string;
  /** 'haleur' : à-coups ; 'levier' : appuis (images locales). Absent = série régulière (les mêmes que l'ouvrier détaillé) */
  instants?: number[];
  periode?: number;
  /** 0 = couleurs normales → 1 = contre-jour (silhouette presque noire, brun chaud) */
  contreJour?: number;
  /** 'haleur' : côté de la corde (+1 = sa gauche, +X) : les deux mains du même côté ; 0 (défaut) = un bras de chaque côté */
  cote?: 1 | -1 | 0;
  /** false : sans les pavés des bras (foule très lointaine) */
  bras?: boolean;
  /**
   * 'haleur' : image locale où il LÂCHE la corde : il se redresse en s'étirant, pose les mains sur les hanches et lève la tête
   * (S11 : « On le sait »). Même geste que l'action 'mainsHanches' de l'ouvrier détaillé.
   */
  lache?: number;
  /** 'haleur' après `lache` : lacet de la tête levée (degrés, > 0 = vers sa gauche) */
  tourne?: number;
  /** 'levier' : hauteur du point d'appui de la poutre (défaut 0,14 ; 0,4 pour un bloc sur un traîneau), comme l'option `appuiY` de l'ouvrier détaillé */
  appuiY?: number;
};

const radS = (d: number) => (d * Math.PI) / 180;
const mixS = (a: number, b: number, t: number) => a + (b - a) * t;

/** Une silhouette de quelques pavés. Elle ne se déplace pas toute seule : c'est `at` (ou FileSilhouettes) qui la déplace. */
export const Silhouette: React.FC<SilhouetteProps> = ({ f, type, at = [0, 0, 0], yaw = 0, taille = 1, graine = 's', instants, periode, contreJour = 0, cote = 0, bras = true, lache, tourne = 0, appuiY }) => {
  const R = (k: number) => random(`${graine}:${k}`);
  const peau = teinte(PEAUX[Math.floor(R(1) * PEAUX.length)], contreJour);
  const lin = teinte(LIN, contreJour * 0.85);
  const tex = teteTex(peau, teinte(CHEVEUX, contreJour), lin, teinte('#f1ece0', contreJour * 0.7));
  const large = 0.92 + 0.18 * R(2);
  const dephase = R(3) * 6.28;
  // penche = inclinaison du buste (degrés, vers l'avant) ; penBas = celle des jambes ; brasG / brasD = angle des bras
  // dans le monde (0 = pendants, > 0 = vers l'avant, 180 = levés)
  let penche = 0, penBas = 0, roulis = 0, ecrase = 1, saut = 0, recul = 0, teteX = 0, teteY = 0, brasG = 0, brasD = 0;
  let ecart = 0; // bras écartés du corps (degrés) : mains sur les hanches
  let debout = 0; // haleur qui a lâché la corde : 0 → 1
  let objet: React.ReactNode = null;
  if (type === 'haleur') {
    // arc-bouté, il donne l'à-coup : anticipation (il se redresse, les mains remontent la corde), élan (il plonge et s'écrase), rebond
    penche = 34;
    let antic = 0, effort = 0;
    for (const t of instantsDe(instants, TIRE_PREMIER, periode ?? TIRE_PERIODE, f)) {
      const u = f - t;
      if (u < -13 || u > 40) continue;
      const a = u < 0 ? kf(u, [[-12, 0], [-4, 1], [0, 0.5, E.in]]) : kf(u, [[0, 0.5], [2, 0, E.out]]);
      const e = u < 0 ? 0 : kf(u, [[0, 0], [3, 1, E.out], [9, 1], [22, 0]]);
      antic = Math.max(antic, a);
      effort = Math.max(effort, e);
      penche += -11 * a + 18 * e + 4 * wobble(f, t + 3, 1, 2.6, 5.5);
      ecrase += 0.07 * a - 0.14 * (u < 0 ? 0 : kf(u, [[0, 0], [3, 1, E.out], [11, 0]])) + 0.04 * wobble(f, t + 3, 1, 2.6, 5.5);
    }
    penBas = penche * 0.5;
    teteX = -penche * 0.62;
    roulis = 2 * Math.sin(f / 11 + dephase);
    brasG = brasD = -14 + 26 * antic - 16 * effort;
    if (lache !== undefined && f >= lache) {
      // il lâche la corde : se redresse en s'étirant (un peu trop, puis il se pose), mains sur les hanches, tête levée
      const u = f - lache;
      debout = kf(u, [[0, 0], [9, 1.1, E.out], [15, 1]]);
      const leve = kf(u, [[10, 0], [13, -0.12, E.out], [21, 1.08], [27, 1]]);
      const k = Math.min(1, debout);
      penche = mixS(penche, -3 - 5 * leve + 1.2 * Math.sin(f / 13 + dephase), debout);
      penBas = mixS(penBas, 0, k);
      ecrase = mixS(ecrase, 1 + 0.02 * Math.sin(f / 17 + dephase), k) + wobble(f, lache + 4, 0.08, 2.4, 5);
      teteX = mixS(teteX, -26 * leve + 2 * noise(graine + 'tx', f / 30), k);
      teteY = tourne * Math.max(0, leve) + 5 * noise(graine + 'ty', f / 38) * k;
      roulis = mixS(roulis, 1.5 * noise(graine + 'rz', f / 45), k);
      brasG = brasD = mixS(brasG, -10, k);
      ecart = 30 * k;
    }
  } else if (type === 'levier') {
    // il saute et retombe de tout son poids sur le bout de la poutre : le buste à l'horizontale, les jambes en l'air
    let antic = 0, poids = 0, choc = 0;
    for (const t of instantsDe(instants, LEVIER_PREMIER, periode ?? LEVIER_PERIODE, f)) {
      const u = f - t;
      if (u < -13 || u > LEVIER_TIENT + 30) continue;
      antic = Math.max(antic, kf(u, [[-12, 0], [-4, 1, E.out], [0, 0.8], [3, 0]]));
      poids = Math.max(poids, kf(u, [[0, 0], [4, 1, E.in], [4 + LEVIER_TIENT, 1], [15 + LEVIER_TIENT, 0]]));
      if (u >= 4) choc += wobble(f, t + 4, 1, 3, 6);
    }
    const angle = angleLevier(f, instants, LEVIER_TIENT, periode);
    penBas = 4 - 6 * antic + 31 * poids + 6 * poids * Math.sin(f * 0.55);
    penche = 14 - 8 * antic + 58 * poids + 5 * choc;
    ecrase = 1 + 0.1 * antic - 0.14 * Math.max(0, choc) * poids;
    const hz = 0.05 - 0.3 * poids, hy = 0.7 + 0.1 * antic - 0.02 * poids + 0.03 * choc;
    saut = Math.max(0, hy - HANCHE * Math.cos(radS(penBas))) + (appuiY !== undefined ? (appuiY - LEVIER_APPUI[1]) * 0.8 * poids : 0);
    recul = hz - HANCHE * Math.sin(radS(penBas));
    teteX = -penche * 0.55;
    brasG = brasD = mixS(30 + 8 * antic, 0, poids);
    const { arriere, bec } = SILHOUETTE_LEVIER;
    const appui: V3 = [LEVIER_APPUI[0], appuiY ?? LEVIER_APPUI[1], LEVIER_APPUI[2]];
    // (appui surélevé : couché sur la poutre, il est plus haut d'autant : voir `saut`)
    // la poutre ne suit ni le saut ni le recul de l'homme : elle reste sur son point d'appui
    objet = (
      <Joint at={[appui[0], appui[1] - saut, appui[2] - recul]} rot={[angle, 0, 0]}>
        <Box size={[0.13, 0.13, arriere + bec]} at={[0, 0.065, (bec - arriere) / 2]} color={teinte('#94673a', contreJour)} />
      </Joint>
    );
  } else if (type === 'accelere') {
    // rendu d'accéléré : il sautille par à-coups secs, penché, la tête qui ballotte, les bras qui moulinent
    const fa = f + Math.floor(R(4) * ACCELERE_SAUT);
    const u = ((fa % ACCELERE_SAUT) + ACCELERE_SAUT) % ACCELERE_SAUT;
    const k = u / ACCELERE_SAUT;
    const pair = Math.floor(fa / ACCELERE_SAUT) % 2 ? 1 : -1;
    saut = 0.3 * Math.sin(Math.PI * k);
    ecrase = 1 + 0.2 * Math.sin(Math.PI * k) - 0.18 * (k < 0.2 ? 1 - k / 0.2 : 0);
    penche = 16 + 10 * Math.sin(Math.PI * k);
    penBas = penche * 0.4;
    roulis = pair * 7;
    teteX = -8 + 14 * k;
    brasG = pair * 50 * Math.cos(Math.PI * k);
    brasD = -brasG;
  } else {
    // marcheur et porteurs : dandinement, petit rebond à chaque pas, tête stabilisée, bras en balancier
    const ph = (2 * Math.PI * f) / (2 * SILHOUETTE_PAS) + dephase;
    saut = 0.05 * Math.abs(Math.sin(ph));
    roulis = 5 * Math.sin(ph);
    penche = type === 'marcheur' ? 8 : 5;
    penBas = penche * 0.4 + 5 * Math.sin(ph);
    ecrase = 1 + 0.04 * Math.sin(2 * ph);
    teteY = 8 * noise(graine + 'ty', f / 30);
    teteX = -3 + 3 * Math.sin(2 * ph - 0.8);
    brasG = 30 * Math.sin(ph);
    brasD = -brasG;
    if (type === 'jarre') {
      // jarre de terre cuite calée sur l'épaule gauche, tenue d'une main levée : elle suit avec un temps de retard
      brasG = 168;
      objet = (
        <Joint at={[0.4, HANCHE + TORSE + 0.02 * Math.sin(2 * ph - 1), 0.04]} rot={[0, 0, -8 + 5 * Math.sin(ph - 0.9)]}>
          <Box size={[0.24, 0.3, 0.24]} at={[0, 0.15, 0]} color={teinte('#84493a', contreJour)} />
          <Box size={[0.13, 0.07, 0.13]} at={[0, 0.335, 0]} color={teinte('#6c382b', contreJour)} />
        </Joint>
      );
    } else if (type === 'panier') {
      // panier de pains sur l'épaule droite
      brasD = 168;
      objet = (
        <Joint at={[-0.46, HANCHE + TORSE + 0.02 * Math.sin(2 * ph - 1), 0.02]} rot={[0, 0, 8 + 5 * Math.sin(ph - 0.9)]}>
          <Box size={[0.44, 0.17, 0.34]} at={[0, 0.085, 0]} color={teinte('#b99658', contreJour)} />
          <Box size={[0.3, 0.15, 0.2]} at={[0, 0.235, 0]} color={teinte('#c08a42', contreJour)} />
        </Joint>
      );
    }
  }
  const w = 1 / Math.sqrt(Math.max(0.3, ecrase));
  const lt = 0.5 * large; // largeur du buste
  const haut = penche - penBas;
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      <group position={[0, saut, recul]}>
        <Joint rot={[penBas, 0, roulis]} scale={[w, ecrase, w]}>
          <Box size={[0.4 * large, 0.42, 0.27]} at={[0, 0.21, 0]} skin={tex.peau} />
          <Box size={[0.6 * large, 0.38, 0.4]} at={[0, 0.57, 0]} skin={tex.lin} />
          <Joint at={[0, HANCHE, 0]} rot={[haut, 0, 0]}>
            <Box size={[lt, TORSE, 0.3]} at={[0, TORSE / 2, 0]} skin={{ pz: tex.torse }} fallback={tex.peau} />
            {bras ? (
              cote !== 0 && type === 'haleur' && debout < 0.5 ? (
                <Joint at={[cote * (lt / 2 + 0.07), TORSE - 0.06, 0]} rot={[-brasG - penche, 0, 0]}>
                  <Box size={[0.15, BRAS, 0.3]} at={[0, -BRAS / 2, 0]} skin={tex.peau} />
                </Joint>
              ) : (
                <>
                  <Joint at={[lt / 2 + 0.06, TORSE - 0.06, 0]} rot={[-brasG - penche, 0, ecart]}>
                    <Box size={[0.13, BRAS, 0.15]} at={[0, -BRAS / 2, 0]} skin={tex.peau} />
                  </Joint>
                  <Joint at={[-lt / 2 - 0.06, TORSE - 0.06, 0]} rot={[-brasD - penche, 0, -ecart]}>
                    <Box size={[0.13, BRAS, 0.15]} at={[0, -BRAS / 2, 0]} skin={tex.peau} />
                  </Joint>
                </>
              )
            ) : null}
            <Joint at={[0, TORSE, 0.02]} rot={[teteX, teteY, -roulis * 0.6]} scale={[1 / w, 1 / ecrase, 1 / w]}>
              <Box size={[TETE, TETE, TETE]} at={[0, TETE / 2, 0]} skin={{ px: tex.cote, nx: tex.cote, pz: tex.face, nz: tex.cote, py: tex.dessus, ny: tex.cote }} />
            </Joint>
          </Joint>
        </Joint>
        {objet}
      </group>
    </Joint>
  );
};

export type FileSilhouettesProps = {
  f: number;
  /** premier homme (pivot au sol) */
  de: V3;
  /** dernier homme */
  vers: V3;
  /** nombre d'hommes, répartis régulièrement de `de` à `vers` */
  n: number;
  /** type commun, ou liste de types répétée le long de la file (ex. ['jarre', 'panier', 'marcheur']) */
  type: TypeSilhouette | TypeSilhouette[];
  /** décalage entre voisins, en images (défaut 4 : un temps) ; le premier (`de`) est à l'heure, le dernier (`vers`) le plus en retard. Négatif : l'inverse */
  decalage?: number;
  /**
   * retard de la POSTURE de toute la file (images), sans décaler son avance : pour prolonger la « vague » d'une file dont la tête
   * est faite d'ouvriers détaillés (leur option `retard`). Avec un `decalage` négatif, donner ici le retard du DERNIER (`vers`).
   */
  retard?: number;
  /** orientation des hommes (degrés) ; par défaut ils regardent de `de` vers `vers` */
  yaw?: number;
  /** 'haleur' : à-coups de la file (images locales) ; la file AVANCE alors de `pas` par à-coup, comme la corde (avanceCorde) */
  instants?: number[];
  periode?: number;
  /** avance par à-coup des haleurs (blocs) ; 0 = sur place */
  pas?: number;
  /** glissement de toute la file le long de sa direction de marche (blocs) : pour la faire avancer soi-même */
  glisse?: number;
  taille?: number;
  graine?: string;
  /** écart latéral aléatoire (blocs) pour casser l'alignement parfait */
  desordre?: number;
  contreJour?: number;
  /** 'haleur' : côté de la corde (voir Silhouette) */
  cote?: 1 | -1 | 0;
  /** false : sans les pavés des bras */
  bras?: boolean;
  /** 'haleur' : image où la file lâche la corde, se redresse, mains sur les hanches, tête levée (chacun un temps après son voisin) */
  lache?: number;
  /** après `lache` : lacet des têtes levées (degrés) */
  tourne?: number;
  /** 'levier' : hauteur du point d'appui des poutres */
  appuiY?: number;
};

/** Une file de N silhouettes le long d'un segment, chacune décalée d'un temps par rapport à sa voisine. */
export const FileSilhouettes: React.FC<FileSilhouettesProps> = ({ f, de, vers, n, type, decalage = 4, retard = 0, yaw, instants, periode, pas = TIRE_PAS, glisse = 0, taille = 1, graine = 'file', desordre = 0.08, contreJour = 0, cote = 0, bras = true, lache, tourne, appuiY }) => {
  const dx = vers[0] - de[0], dz = vers[2] - de[2];
  // file posée sur une pente (`de` et `vers` à des hauteurs différentes) : en avançant, elle monte avec la pente
  const longueur = Math.hypot(dx, dz);
  const pente = longueur > 1e-3 && yaw === undefined ? (vers[1] - de[1]) / longueur : 0;
  const cap = yaw ?? (Math.atan2(dx, dz) * 180) / Math.PI;
  const a = (cap * Math.PI) / 180;
  const types = Array.isArray(type) ? type : [type];
  const tire = types.every((t) => t === 'haleur');
  // toute la file avance ensemble (la corde est raide) ; seule la posture de chacun est décalée
  const av = glisse + (tire ? avanceCorde(f, instants, pas, periode) * taille : 0);
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const u = n > 1 ? i / (n - 1) : 0;
        const lat = (random(`${graine}:${i}:lat`) - 0.5) * 2 * desordre;
        const p: V3 = [de[0] + dx * u + Math.sin(a) * av + Math.cos(a) * lat, de[1] + (vers[1] - de[1]) * u + pente * av, de[2] + dz * u + Math.cos(a) * av - Math.sin(a) * lat];
        const dec = retard + (decalage >= 0 ? i : i - (n - 1)) * decalage;
        const ty = types[i % types.length];
        return (
          <Silhouette
            key={i}
            f={f - dec}
            type={ty}
            at={p}
            yaw={cap}
            taille={taille * (0.95 + 0.1 * random(`${graine}:${i}:t`))}
            graine={`${graine}:${i}`}
            instants={instants}
            periode={periode}
            contreJour={contreJour}
            cote={cote}
            bras={bras}
            lache={lache}
            tourne={tourne}
            appuiY={appuiY}
          />
        );
      })}
    </>
  );
};
