import React, { useMemo } from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Look, Stage } from '../../kit/Stage';
import { DESERT_AUBE, DESERT_SOIR } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import {
  avanceCorde,
  CORDE,
  CORDE_DEGAGE,
  DEGAGE_VITESSE,
  Humain,
  LEVIER,
  LEVIER_APPUI,
  leveeLevier,
  mainsCorde,
  MARCHE_VITESSE,
  PIC_CIBLE,
  cibleTaille,
  placePorteur,
  POUSSE,
  POUSSE_CLES,
} from '../../persos/Humain';
import type { ActionHumain, Etape } from '../../persos/Humain';
import { FileSilhouettes, Silhouette, SILHOUETTE_CORDE, SILHOUETTE_VITESSE } from '../../persos/Silhouettes';
import type { TypeSilhouette } from '../../persos/Silhouettes';
// « Comme un réalisateur » : les vrais objets de la vidéo (lus seulement) et le vrai minutage
import { BlocPierre, Corde, HAUTEUR_TRAINEAU, instantsPose, PoseDuBloc, reperesTraineau, Traineau } from '../objets';
import type { OptionsPose } from '../objets';
import { motDe, SHOTS } from '../timing';
import type { ShotId } from '../timing';

// Banc d'essai de l'OUVRIER ÉGYPTIEN (300 images) : toutes les actions enchaînées de près sur un petit décor de
// calcaire, trois ouvriers côte à côte (graines différentes), puis les silhouettes à distance.
// Le bloc, le traîneau et la corde sont de simples TÉMOINS (les vrais sont faits par l'agent « objets »).
// Essai d'une seule action sur toute la durée (vitesse réelle, instants par défaut) :
//   --props='{"essai":"pousseBloc"}'  (+ "vue":"face"|"profil"|"proche"|"dos", "graine":"…", "soir":true, "cote":-1, "meneur":true)
//   "cam":[px,py,pz, cx,cy,cz, focale] : caméra libre, relative au centre de la scène
//   --props='{"essai":"trio"}' : trois ouvriers immobiles de face (contrôle du dessin) ; "silhouettes" : les six silhouettes en rang.

const SOL = 3; // dessus du sol
const C: V3 = [15.5, SOL, 14.5]; // centre de la scène
const LOIN: V3 = [15.5, SOL, 40]; // aire des silhouettes

let grilleCache: Grid | null = null;
function decor(): Grid {
  if (grilleCache) return grilleCache;
  const g = new Grid(34, 12, 62);
  for (let z = 0; z < 62; z++)
    for (let x = 0; x < 34; x++) {
      g.fill(x, 0, z, x, SOL - 2, z, B.calcaire);
      // sol : roche claire, plaques de sable (jamais une moquette unie)
      const n = hash2(Math.floor(x / 3), Math.floor(z / 3), 5) * 0.6 + hash2(x, z, 6) * 0.4;
      g.set(x, SOL - 1, z, n > 0.62 ? B.sand : n < 0.2 ? B.calcaireClair : B.calcaire);
      // front de taille en gradins au fond (−Z) et à gauche (−X) : une paroi au soleil, une à l'ombre, du ciel au-dessus
      const dz = 8 - z, dxm = 6 - x;
      const marche = Math.max(dz > 0 ? Math.ceil(dz / 2) : 0, dxm > 0 ? Math.ceil(dxm / 2) : 0);
      if (marche > 0 && z < 30) for (let h = 0; h < Math.min(marche + (hash2(x, z, 7) > 0.8 ? 1 : 0), 7); h++) g.set(x, SOL + h, z, hash2(x + h, z, 8) > 0.72 ? B.calcaireClair : B.calcaire);
    }
  // quelques blocs dégagés qui traînent (profondeur, ombres portées)
  for (const [x, z] of [[9, 11], [22, 9], [24, 19], [8, 20]] as [number, number][]) g.set(x, SOL, z, B.calcaireClair);
  grilleCache = g;
  return g;
}

// ——— Témoins (provisoires) ———
const PIERRE = '#ece3cb';
const BOIS = '#7d5632';
const FIBRE = '#c9b07a';
const BlocTemoin: React.FC<{ at: V3; taille?: V3; rot?: V3 }> = ({ at, taille = [1, 1, 1], rot = [0, 0, 0] }) => (
  <Joint at={at} rot={rot}>
    <Box size={taille} at={[0, taille[1] / 2, 0]} color={PIERRE} />
  </Joint>
);
const TraineauTemoin: React.FC<{ at: V3 }> = ({ at }) => (
  <Joint at={at}>
    <Box size={[0.12, 0.14, 1.5]} at={[-0.4, 0.07, 0]} color={BOIS} />
    <Box size={[0.12, 0.14, 1.5]} at={[0.4, 0.07, 0]} color={BOIS} />
    <Box size={[1.0, 0.06, 0.12]} at={[0, 0.17, -0.5]} color={BOIS} />
    <Box size={[1.0, 0.06, 0.12]} at={[0, 0.17, 0.5]} color={BOIS} />
  </Joint>
);
/** Corde témoin : un pavé raide entre deux points. */
const CordeTemoin: React.FC<{ a: V3; b: V3 }> = ({ a, b }) => {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI, pitch = (-Math.asin(d[1] / l) * 180) / Math.PI;
  return (
    <Joint at={a} rot={[pitch, yaw, 0]}>
      <Box size={[0.055, 0.055, l]} at={[0, 0, l / 2]} color={FIBRE} />
    </Joint>
  );
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const GRAINES = ['hemi', 'ouni', 'mer'];

type Scene = { contenu: React.ReactNode; cam: Cam; look: Look; ombre: V3 };
const vit = (l: number): V3 => [0.02 * noise('cx', l / 40), 0.015 * noise('cy', l / 50), 0.02 * noise('cz', l / 45)];
const cam = (l: number, pos: V3, cible: V3, fov: number, bokeh = 2.2): Cam => ({ pos: add(add(C, pos), vit(l)), target: add(add(C, cible), vit(l)), fov, bokeh });

// ——— Les scènes du banc d'essai (l = image locale de la scène) ———
function sceneMarche(l: number): Scene {
  const z = MARCHE_VITESSE * l;
  return {
    contenu: (
      <>
        {GRAINES.map((g, i) => (
          <Humain key={g} f={l + i * 4} action="marche" tenue="ouvrier" graine={g} at={add(C, [(i - 1) * 0.95, 0, -1.2 - Math.abs(i - 1) * 0.35 - MARCHE_VITESSE * i * 4])} />
        ))}
      </>
    ),
    cam: cam(l, [2.6, 1.4, 6.6 + z], [0, 0.95, -1.0 + z], 36),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, z - 1]),
  };
}

function sceneTire(l: number, instants: number[] | undefined, meneur = true): Scene {
  const av = avanceCorde(l, instants);
  const places: V3[] = [add(C, [0, 0, 1.5]), add(C, [0, 0, 0.15]), add(C, [0, 0, -1.2])];
  const tete = mainsCorde({ f: l, action: 'tireCorde', at: places[0], instants, cote: 1 });
  const traineau = add(C, [0.27, 0, -3.3 + av]);
  return {
    contenu: (
      <>
        {places.map((p, i) => (
          <Humain key={i} f={l} retard={i * 3} action="tireCorde" tenue="ouvrier" graine={GRAINES[i]} at={p} cote={1} meneur={meneur && i === 0} instants={instants} />
        ))}
        <CordeTemoin a={add(traineau, [0, 0.3, 0.7])} b={[tete.avant[0], tete.avant[1], tete.avant[2] + 0.25]} />
        <TraineauTemoin at={traineau} />
        <BlocTemoin at={add(traineau, [0, 0.2, 0])} />
      </>
    ),
    cam: cam(l, [8.2, 1.7, 6.4 + av], [0.1, 0.8, 0.0 + av], 38),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, av]),
  };
}

function sceneLevier(l: number, instants: number[] | undefined, tient?: number): Scene {
  const levee = leveeLevier(l, instants, tient);
  const z0 = LEVIER_APPUI[2] + 0.06;
  return {
    contenu: (
      <>
        <Humain f={l} action="levier" tenue="ouvrier" graine="ouni" at={C} instants={instants} tient={tient} />
        {/* le bloc se soulève d'un cran, posé sur le bec du levier */}
        <BlocTemoin at={add(C, [0, 0.0 + 0.09 * levee, z0 + 0.5])} rot={[-5 * levee, 0, 0]} />
        <Box size={[0.5, LEVIER_APPUI[1], 0.16]} at={add(C, [0, LEVIER_APPUI[1] / 2, LEVIER_APPUI[2] - 0.02])} color={PIERRE} />
      </>
    ),
    cam: cam(l, [9.0, 1.4, 2.2], [0, 0.72, 0.85], 38),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, 0.7]),
  };
}

function sceneDegage(l: number): Scene {
  const z = DEGAGE_VITESSE * l;
  const at = add(C, [0, 0, -1.2]);
  const main = mainsCorde({ f: l, action: 'degage', at, cote: 1 });
  const traineau: V3 = [C[0] + CORDE_DEGAGE[0], C[1], at[2] + z - 1.9];
  return {
    contenu: (
      <>
        <Humain f={l} action="degage" tenue="ouvrier" graine="hemi" at={at} cote={1} />
        <CordeTemoin a={add(traineau, [0, 0.14, 0.75])} b={main.arriere} />
        <TraineauTemoin at={traineau} />
      </>
    ),
    cam: cam(l, [6.8, 1.4, 2.4 + z], [0.15, 0.8, -2.1 + z], 36),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, z - 1.2]),
  };
}

function scenePousse(l: number, cles?: Record<string, number>): Scene {
  const G = cles?.glisse ?? POUSSE_CLES.glisse;
  return {
    contenu: (
      <>
        <Humain f={l} action="pousseBloc" tenue="ouvrier" graine="mer" at={C} tourne={78} cles={cles} />
        <BlocTemoin at={add(C, [0, 0, POUSSE.faceZ + 0.5])} taille={[1.1, POUSSE.haut, 1]} />
      </>
    ),
    cam: shake(
      camKeys(l, [
        [0, cam(l, [7.0, 0.6, 1.2], [0, 0.85, 0.1], 34)],
        [G, cam(l, [6.4, 0.55, 1.1], [0, 0.82, 0.1], 32)],
        [G + 14, cam(l, [4.3, 0.6, 1.2], [0, 0.9, 0.3], 30, 2.8)],
      ]),
      l,
      G + 4,
      0.03,
      10,
      8,
    ),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, 0.2]),
  };
}

function sceneTaille(l: number, instants: number[] | undefined): Scene {
  const c = cibleTaille(1);
  return {
    contenu: (
      <>
        <Humain f={l} action="taille" tenue="ouvrier" graine="ouni" at={C} instants={instants} cote={1} />
        {/* la pierre taillée : son dessus arrive à la taille de l'ouvrier, il en creuse le bord */}
        <BlocTemoin at={add(C, [-0.3, 0, c[2] + 0.42])} taille={[1.5, c[1] - 0.01, 1]} />
      </>
    ),
    cam: cam(l, [3.6, 1.5, 5.6], [-0.15, 1.05, 0.2], 34, 2.6),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, 0.3]),
  };
}

function scenePic(l: number, instants: number[] | undefined): Scene {
  const c = PIC_CIBLE;
  return {
    contenu: (
      <>
        <Humain f={l} action="pic" tenue="ouvrier" graine="hemi" at={C} instants={instants} cote={1} />
        {/* le bloc qu'il dégage : il creuse la saignée qui longe son flanc */}
        <BlocTemoin at={add(C, [-0.78, 0, c[2] + 0.1])} taille={[1, 1, 1.6]} />
      </>
    ),
    cam: cam(l, [6.0, 1.4, 3.6], [0.05, 1.0, 0.4], 36, 2.6),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, 0.3]),
  };
}

/** Le buveur et le porteur : tire (au repos) → boit → fierté → reprend la corde. */
function sceneBoit(l: number, court: boolean): Scene {
  const debutBoit = court ? 8 : 16;
  const k = court ? { prend: 10, boit: 18, finBoit: 30, essuie: 34, rend: 42 } : { prend: 12, boit: 26, finBoit: 60, essuie: 68, rend: 90 };
  const debutFierte = debutBoit + k.rend + (court ? 4 : 8);
  const seq: Etape[] = [
    { de: 0, action: 'tireCorde', instants: [], cote: 1 },
    { de: debutBoit, action: 'boit', cote: -1, cles: k },
    { de: debutFierte, action: 'fierte', cote: 1, tourne: 52, cles: court ? { tourne: 3, hoche: 12, reprend: 26 } : undefined },
  ];
  const porteur = placePorteur({ at: C }, -1, -1);
  const main = mainsCorde({ f: 0, action: 'tireCorde', at: C, cote: 1, instants: [] });
  return {
    contenu: (
      <>
        <Humain f={l} sequence={seq} tenue="ouvrier" graine="hemi" at={C} />
        <Humain f={l} action="porteur" tenue="ouvrier" graine="mer" at={porteur.at} yaw={porteur.yaw} cote={-1} cles={{ arrive: debutBoit + k.prend - 8, tend: debutBoit + k.prend - 1, lache: debutBoit + k.prend, reprend: debutBoit + k.rend }} />
        <CordeTemoin a={[main.arriere[0], main.arriere[1], main.arriere[2] - 3]} b={[main.avant[0], main.avant[1], main.avant[2] + 1.2]} />
      </>
    ),
    cam: camKeys(l, [
      [0, cam(l, [4.2, 1.5, 6.6], [-0.3, 1.0, 0.5], 34, 2.6)],
      [debutFierte, cam(l, [4.0, 1.5, 6.4], [-0.25, 1.05, 0.45], 33, 2.8)],
      [debutFierte + 16, cam(l, [2.9, 1.55, 4.3], [0.0, 1.25, 0.1], 30, 3)],
    ]),
    look: DESERT_AUBE,
    ombre: add(C, [0.3, 1, 0.3]),
  };
}

function sceneHanches(l: number): Scene {
  const places: V3[] = [add(C, [0, 0, 1.5]), add(C, [0.1, 0, 0.1]), add(C, [-0.05, 0, -1.3])];
  return {
    contenu: (
      <>
        {places.map((p, i) => (
          <Humain key={i} f={l - i * 4} action="mainsHanches" tenue="ouvrier" graine={GRAINES[i]} at={p} cote={1} tourne={-25} />
        ))}
        <CordeTemoin a={add(C, [CORDE.x, 0.03, -2.5])} b={add(C, [CORDE.x, 0.03, 2])} />
      </>
    ),
    cam: cam(l, [-7.4, 0.9, 5.2], [0, 1.05, 0.0], 36),
    look: DESERT_SOIR,
    ombre: add(C, [0, 1, 0]),
  };
}

function sceneSilhouettes(l: number, rang = false): Scene {
  const L = LOIN;
  if (rang) {
    const types: TypeSilhouette[] = ['haleur', 'levier', 'jarre', 'panier', 'marcheur', 'accelere'];
    return {
      contenu: (
        <>
          {types.map((t, i) => (
            <Silhouette key={t} f={l} type={t} at={add(L, [((i % 3) - 1) * 1.9 + (i < 3 ? 0 : 0.5), 0, i < 3 ? 2.6 : -0.4])} yaw={i < 2 ? 55 : 25} graine={t} cote={t === 'haleur' ? 1 : 0} />
          ))}
        </>
      ),
      cam: { pos: add(L, [5, 3, 19]), target: add(L, [0.2, 1.4, 1]), fov: 30 },
      look: DESERT_AUBE,
      ombre: add(L, [0, 1, 0]),
    };
  }
  const instants = [6, 30, 54, 78, 102, 126, 150, 174, 198, 222, 246, 270];
  const av = avanceCorde(l, instants);
  return {
    contenu: (
      <>
        {/* deux files de haleurs à la corde, le bloc sur son traîneau, deux hommes au levier derrière */}
        <FileSilhouettes f={l} type="haleur" n={4} de={add(L, [-0.75, 0, -0.8])} vers={add(L, [-0.75, 0, 3.7])} instants={instants} graine="fa" contreJour={0.1} cote={1} />
        <FileSilhouettes f={l} type="haleur" n={4} de={add(L, [0.75, 0, -0.8])} vers={add(L, [0.75, 0, 3.7])} instants={instants} graine="fb" decalage={3} contreJour={0.1} cote={-1} />
        <CordeTemoin a={add(L, [-0.4, 0.75, -3 + av])} b={add(L, [-0.4, 0.8, 4.0 + av])} />
        <CordeTemoin a={add(L, [0.4, 0.75, -3 + av])} b={add(L, [0.4, 0.8, 4.0 + av])} />
        <TraineauTemoin at={add(L, [0, 0, -3.6 + av])} />
        <BlocTemoin at={add(L, [0, 0.2, -3.6 + av])} />
        <Silhouette f={l} type="levier" at={add(L, [-0.45, 0, -6.1 + av])} instants={instants.map((t) => t - 2)} graine="la" contreJour={0.1} />
        <Silhouette f={l} type="levier" at={add(L, [0.45, 0, -6.2 + av])} instants={instants.map((t) => t + 2)} graine="lb" contreJour={0.1} />
        {/* autres métiers : porteurs de jarres et de paniers qui croisent, plus loin */}
        <FileSilhouettes f={l} type={['jarre', 'panier', 'marcheur']} n={5} de={add(L, [3.5, 0, -11])} vers={add(L, [-3.5, 0, -9.5])} glisse={0.034 * l} graine="po" contreJour={0.45} />
        {/* rendu d'accéléré : ils sautillent */}
        <FileSilhouettes f={l} type="accelere" n={4} de={add(L, [3.2, 0, -4])} vers={add(L, [3.6, 0, 1])} glisse={0.1 * l} graine="ac" contreJour={0.15} />
      </>
    ),
    cam: { pos: add(L, [11 + 0.01 * l, 7, 22]), target: add(L, [0.2, 0.2, -3.2 + 0.01 * l]), fov: 26 },
    look: DESERT_SOIR,
    ombre: add(L, [-2, 1, 0]),
  };
}

// ═══════════ « Comme un réalisateur » : les plans du storyboard, au VRAI minutage, avec les vrais objets ═══════════
// --props='{"plan":"S09"}' (S01, S06, S09, S10, S11, pente). Rien n'est en dur : les instants viennent de motDe().
// Ces fonctions servent de modèle aux chapitres : elles n'utilisent que l'API publique de la brique.

/** Image LOCALE (au plan) du mot qui contient `fragment`. */
const mot = (plan: ShotId, fragment: string, occurrence = 0) => motDe(`L${plan.slice(1)}`, fragment, occurrence) - SHOTS[plan].from;
const duree = (plan: ShotId) => SHOTS[plan].to - SHOTS[plan].from;

const ECART = 1.3; // entre deux haleurs d'une même file
const X_FILE = 0.3 + CORDE.x; // un haleur détaillé se tient à 0,27 de SA corde ; les cordes partent à ±0,3 de l'axe du traîneau
const X_SIL = 0.3 + SILHOUETTE_CORDE.x;

type EquipeProps = {
  l: number;
  /** z du traîneau au repos ; tout avance ensuite de avanceCorde(l, aCoups) */
  zT: number;
  x?: number;
  aCoups: number[];
  /** haleurs par file */
  n?: number;
  /** ouvriers détaillés en tête de la file G (côté +X) et de la file D (côté −X) ; les autres sont des silhouettes */
  detG?: number;
  detD?: number;
  charge?: false | 'notre' | 'calcaire';
  contreJour?: number;
  meneur?: boolean;
  /** enchaînement joué par l'homme de tête de la file G à la place de 'tireCorde' */
  suite?: Etape[];
  /** image où toute l'équipe lâche la corde (S11) */
  lache?: number;
  /** la file D commence `decaleD` places plus loin de la tête (S10 : le porteur passe par là) */
  decaleD?: number;
  tourne?: number;
  /** les détaillés sont en QUEUE de file (près du traîneau : S11, S01), les silhouettes en tête */
  queue?: boolean;
};

/**
 * Une équipe à la corde : deux files de `n` haleurs devant un traîneau qui regarde +Z, deux cordes.
 * File G = côté +X (corde à sa droite, cote −1), file D = côté −X (corde à sa gauche, cote +1).
 */
const Equipe: React.FC<EquipeProps> = ({ l, zT, x = C[0], aCoups, n = 6, detG = 3, detD = 2, charge = 'notre', contreJour = 0.15, meneur = true, suite, lache, decaleD = 0, tourne = 0, queue = false }) => {
  const av = avanceCorde(l, aCoups);
  const posT: V3 = [x, SOL, zT + av];
  const rep = reperesTraineau(posT, 0);
  const z = (i: number) => zT + 0.84 + 1.25 + (n - 1 - i) * ECART; // i = 0 : l'homme de tête
  const file = (sx: 1 | -1, det: number, dec: number) => {
    const cote = (sx > 0 ? -1 : 1) as 1 | -1; // la corde est du côté du traîneau
    const hommes = Array.from({ length: det }, (_, k) => (queue ? n - det + k : k + dec));
    const silDe = queue ? n - det - 1 : n - 1; // la silhouette la plus proche du traîneau
    const silVers = queue ? dec : dec + det; // la silhouette la plus proche de la tête
    const tete: V3 = [x + sx * X_FILE, SOL, z(dec)];
    const retardDe = (i: number) => i * 3 + (sx > 0 ? 0 : 2);
    const seqDe = (i: number): Etape[] | undefined =>
      lache !== undefined
        ? [
            { de: 0, action: 'tireCorde', cote, instants: aCoups },
            { de: lache + retardDe(i), action: 'mainsHanches', cote, tourne, fondu: 1 },
          ]
        : undefined;
    const nSil = n - dec - det;
    // corde : de l'attache du traîneau à la main du dernier, puis droit jusqu'aux mains de l'homme de tête, plus un bout libre
    const mTete = det > 0 && !queue ? mainsCorde({ f: l, at: tete, cote, instants: aCoups, ...(sx > 0 && suite ? { sequence: suite } : { action: 'tireCorde' as const }) }).avant : ([x + sx * 0.3, SOL + CORDE.y, z(dec) + 0.3 + av] as V3);
    const attache = sx > 0 ? rep.attacheGauche : rep.attacheDroite;
    const tenue = lache === undefined || l < lache + 4;
    const yCorde = SOL + CORDE.y;
    const pts: V3[] = tenue
      ? [attache, [attache[0], yCorde, z(n - 1) - 0.1 + av], [attache[0], yCorde, mTete[2]], [attache[0], yCorde - 0.3, mTete[2] + 0.55]]
      : [attache, [attache[0], SOL + 0.04, attache[2] + 0.9], [attache[0], SOL + 0.04, z(dec) + 0.8 + av]]; // lâchée : elle tombe au sol
    return (
      <React.Fragment key={sx}>
        {hommes.map((i) => {
          const at: V3 = [x + sx * X_FILE, SOL, z(i)];
          const g = `${sx > 0 ? 'g' : 'd'}${i}`;
          if (sx > 0 && i === 0 && suite) return <Humain key={i} f={l} tenue="ouvrier" graine={g} physique="hemi" at={at} sequence={suite} />;
          const seq = seqDe(i);
          if (seq) return <Humain key={i} f={l} tenue="ouvrier" graine={g} physique={sx > 0 && i === 0 ? 'hemi' : undefined} at={at} sequence={seq} />;
          return (
            <Humain key={i} f={l} retard={retardDe(i)} action="tireCorde" tenue="ouvrier" graine={g} physique={sx > 0 && i === 0 ? 'hemi' : undefined} at={at} cote={cote} instants={aCoups} meneur={meneur && sx > 0 && i === 0} />
          );
        })}
        {nSil > 0 ? (
          <FileSilhouettes
            f={l}
            type="haleur"
            n={nSil}
            de={[x + sx * X_SIL, SOL, z(silDe)]}
            vers={[x + sx * X_SIL, SOL, z(silVers)]}
            instants={aCoups}
            decalage={-3}
            retard={silVers * 3}
            cote={cote}
            contreJour={contreJour}
            graine={`eq${sx}`}
            lache={lache}
            tourne={tourne}
          />
        ) : null}
        <Corde points={pts} f={l} aCoups={aCoups} />
      </React.Fragment>
    );
  };
  return (
    <>
      <Traineau position={posT} charge={charge} />
      {file(1, detG, 0)}
      {file(-1, detD, decaleD)}
    </>
  );
};

/** S09 « Et des bras » : départ serré sur les mains du meneur, recul le long de la corde ; la foule en silhouettes. */
function planS09(l: number): Scene {
  const aCoups = [mot('S09', 'bras'), mot('S09', 'milliers') - 3, mot('S09', '20') + 2];
  const av = avanceCorde(l, aCoups);
  const zT = 21;
  const zTete = zT + 0.84 + 1.25 + 5 * ECART;
  const mains: V3 = [C[0] + 0.3, SOL + CORDE.y, zTete + 0.1 + av];
  const D = duree('S09');
  return {
    contenu: (
      <>
        <Equipe l={l} zT={zT} aCoups={aCoups} contreJour={0.3} />
        {/* la foule devinée : une autre équipe plus loin, des porteurs qui croisent */}
        <Equipe l={l + 11} zT={11} x={C[0] - 6.5} aCoups={[9, 38, 66, 95]} detG={0} detD={0} charge="calcaire" contreJour={0.5} n={5} />
        <FileSilhouettes f={l} type={['jarre', 'panier', 'marcheur']} n={5} de={[C[0] - 9, SOL, 30]} vers={[C[0] - 3.2, SOL, 17]} glisse={SILHOUETTE_VITESSE * l} contreJour={0.5} graine="por" />
      </>
    ),
    cam: camKeys(l, [
      // serré sur les mains du meneur (la caméra est DEVANT lui, du côté de sa corde), puis recul et montée le long de la file
      [0, { pos: [mains[0] - 0.75, SOL + 1.12, mains[2] + 1.75], target: [mains[0] + 0.02, SOL + 0.9, mains[2]], fov: 30, bokeh: 3 }],
      [aCoups[0] + 6, { pos: [mains[0] - 0.8, SOL + 1.16, mains[2] + 1.95], target: [mains[0] + 0.02, SOL + 0.92, mains[2] - 0.1], fov: 30, bokeh: 3 }],
      [D - 14, { pos: [mains[0] + 3.4, SOL + 2.6, mains[2] + 7.2], target: [C[0], SOL + 1.1, zTete - 2.4 + av], fov: 34, bokeh: 2.2 }],
      [D, { pos: [mains[0] + 3.7, SOL + 2.7, mains[2] + 7.6], target: [C[0], SOL + 1.1, zTete - 2.5 + av], fov: 34, bokeh: 2.2 }],
    ]),
    look: DESERT_AUBE,
    ombre: [C[0], SOL + 1, zTete - 3 + av],
  };
}

/** S10 « mobilisés et nourris, pas des esclaves » : à-coup, le porteur tend la jarre, il boit, s'essuie, regard fier. */
function planS10(l: number): Scene {
  const aCoup = mot('S10', 'mobilis');
  const tBoit = mot('S10', 'nourris') - 10; // la jarre arrive dans ses mains sur « nourris »
  const kBoit = { prend: 10, boit: 16, finBoit: 29, essuie: 30, rend: 40 }; // trois gorgées, puis il rend la jarre en s'essuyant
  const tFier = mot('S10', 'esclaves') - 4;
  const zT = 21;
  const zTete = zT + 0.84 + 1.25 + 5 * ECART;
  const A: V3 = [C[0] + X_FILE, SOL, zTete];
  const suite: Etape[] = [
    { de: 0, action: 'tireCorde', cote: -1, instants: [aCoup], meneur: true },
    { de: tBoit, action: 'boit', cote: -1, cles: kBoit },
    { de: tFier, action: 'fierte', cote: -1, tourne: 56, cles: { tourne: 2, hoche: 12, reprend: 60 } },
  ];
  const av = avanceCorde(l, [aCoup]);
  // le porteur vise l'endroit où le buveur sera arrêté (après son à-coup)
  const por = placePorteur({ at: [A[0], A[1], A[2] + avanceCorde(1000, [aCoup])] }, -1, 1);
  return {
    contenu: (
      <>
        <Equipe l={l} zT={zT} aCoups={[aCoup]} suite={suite} decaleD={1} contreJour={0.3} />
        <Humain f={l} action="porteur" tenue="ouvrier" graine="mer" at={por.at} yaw={por.yaw} cote={1} cles={{ arrive: tBoit + 6, tend: tBoit + 9, lache: tBoit + kBoit.prend, reprend: tBoit + kBoit.rend }} />
      </>
    ),
    cam: camKeys(l, [
      [0, { pos: [A[0] + 2.5, SOL + 1.5, A[2] + 3.3 + av], target: [A[0] - 0.35, SOL + 1.22, A[2] + 0.1 + av], fov: 30, bokeh: 3 }],
      [duree('S10'), { pos: [A[0] + 2.9, SOL + 1.5, A[2] + 3.0 + av], target: [A[0] - 0.3, SOL + 1.25, A[2] + 0.1 + av], fov: 30, bokeh: 3 }],
    ]),
    look: DESERT_AUBE,
    ombre: [A[0], SOL + 1, A[2] + av],
  };
}

/** S06 « 2 à 3 tonnes » : le gag du bloc, calé sur les mots. */
function planS06(l: number): Scene {
  const cles = { recule: 4, pousse: mot('S06', '2') - 2, glisse: mot('S06', 'tonnes'), regard: mot('S06', 'en'), toise: mot('S06', 'moyenne') + 15 };
  const D = duree('S06');
  return {
    contenu: (
      <>
        <Humain f={l} action="pousseBloc" tenue="ouvrier" graine="mer" at={C} tourne={74} cles={cles} />
        <BlocPierre position={add(C, [0, 0, POUSSE.faceZ + 0.5])} notreBloc />
      </>
    ),
    cam: shake(
      camKeys(l, [
        [0, cam(l, [5.2, 0.45, 2.3], [0.05, 0.9, 0.35], 32)],
        [D, cam(l, [4.5, 0.42, 2.0], [0.05, 0.92, 0.35], 32)],
      ]),
      l,
      cles.glisse + 4,
      0.03,
      10,
      8,
    ),
    look: DESERT_AUBE,
    ombre: add(C, [0, 1, 0.2]),
  };
}

/** S11 (premier temps) : le bloc s'arrête au pied du premier gradin ; sur « On le sait », l'équipe lâche la corde et lève la tête. */
function planS11(l: number): Scene {
  const aCoups = [4, mot('S11', 'blocs') - 2];
  const lache = mot('S11', 'On');
  const zT = 21;
  const zTete = zT + 0.84 + 1.25 + 5 * ECART;
  const av = avanceCorde(l, aCoups);
  return {
    contenu: (
      <>
        <Equipe l={l} zT={zT} aCoups={aCoups} detG={2} detD={2} queue lache={lache} tourne={-20} contreJour={0.1} meneur={false} />
        {/* contre-jour du soir : sans lampe d'appoint, la peau brune tombe dans le noir. Une lampe chaude du côté de la caméra suffit */}
        <pointLight position={[C[0] + 3.4, SOL + 2.2, zT + 0.6]} color="#ffcf9a" intensity={7} distance={12} decay={1.3} />
        {/* le premier gradin de la pyramide (témoin) */}
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => (
          <React.Fragment key={i}>
            <BlocPierre position={[C[0] + i, SOL, zTete + 2.6]} variante="clair" cellule={[i, 0, 3]} />
            <BlocPierre position={[C[0] + i, SOL + 1, zTete + 3.6]} variante="clair" cellule={[i, 1, 4]} />
            <BlocPierre position={[C[0] + i, SOL, zTete + 3.6]} variante="calcaire" cellule={[i, 0, 4]} />
          </React.Fragment>
        ))}
      </>
    ),
    cam: camKeys(l, [
      [0, { pos: [C[0] + 5.4, SOL + 0.9, zT - 1.6], target: [C[0] - 0.1, SOL + 1.5, zT + 4.2 + av], fov: 42, bokeh: 1.6 }],
      [duree('S11') * 0.45, { pos: [C[0] + 5.0, SOL + 0.8, zT - 1.2], target: [C[0] - 0.1, SOL + 1.8, zT + 4.2 + av], fov: 42, bokeh: 1.6 }],
    ]),
    look: DESERT_SOIR,
    ombre: [C[0], SOL + 1, zTete - 3],
  };
}

/** S01 : la fin du trajet, puis deux hommes au levier font glisser le bloc du traîneau dans son logement (« ho… hisse », toc). */
function planS01(l: number): Scene {
  const I = mot('S01', 'pos');
  const aCoups = [4, 26];
  const zT = 21;
  const zArret = zT + avanceCorde(1000, aCoups);
  const POSE: OptionsPose = { depart: [C[0], SOL + HAUTEUR_TRAINEAU, zArret], logement: [C[0] - 1.45, SOL, zArret], impact: I };
  const ins = instantsPose(POSE);
  const charge = l < ins.leviers;
  const appuis = [ins.debutGlisse - 4, ins.secondePoussee - 4]; // le poids tombe sur la poutre 4 images après l'instant
  // les deux hommes au levier : côté +X du traîneau, tournés vers le logement (−X) ; la poutre porte sur le bord du plateau
  const xLev = C[0] + 0.5625 + LEVIER_APPUI[2] - 0.2;
  return {
    contenu: (
      <>
        <Equipe l={l} zT={zT} aCoups={aCoups} n={4} detG={1} detD={1} queue charge={charge ? 'calcaire' : false} meneur={false} contreJour={0.2} />
        {charge ? null : <PoseDuBloc f={l} {...POSE} voisins={{ gauche: false, droite: false, fond: false }} />}
        <Humain f={l} action="levier" tenue="ouvrier" graine="ouni" at={[xLev, SOL, zArret + 0.28]} yaw={-90} instants={appuis} tient={5} appuiY={0.4} />
        <Silhouette f={l} type="levier" at={[xLev, SOL, zArret - 0.3]} yaw={-90} instants={appuis.map((t) => t + 1)} appuiY={0.4} graine="lev2" />
      </>
    ),
    cam: shake({ pos: [C[0] - 2.6, SOL + 2.5, zArret - 6.4], target: [C[0] + 0.9, SOL + 0.8, zArret + 0.5], fov: 38, bokeh: 2 }, l, I, 0.06, 10, 8),
    look: DESERT_AUBE,
    ombre: [C[0], SOL + 1, zArret + 1.5],
  };
}

/** S07 : une équipe sort de la fosse par une pente douce (10°) : option `pente` des ouvriers, file de silhouettes posée sur la pente. */
function planPente(l: number): Scene {
  const pente = 10, t = Math.tan((pente * Math.PI) / 180);
  const aCoups = [8, 36, 64, 92];
  const av = avanceCorde(l, aCoups);
  const z0 = 18; // pied de la pente
  const y = (z: number) => SOL + Math.max(0, z - z0) * t;
  const x = C[0];
  const zH = [27.2, 25.9]; // deux détaillés en tête, sur la pente
  const tete = mainsCorde({ f: l, at: [x, y(zH[0]), zH[0]], cote: 1, instants: aCoups, pente });
  const zTr = 20.5 + av;
  const posT: V3 = [x + 0.27, y(zTr), zTr];
  return {
    contenu: (
      <>
        {/* la piste en pente (témoin) */}
        <Joint at={[x, SOL, z0]} rot={[-pente, 0, 0]}>
          <Box size={[4, 0.3, 16]} at={[0, -0.15, 8]} color="#d9c9a3" />
        </Joint>
        {zH.map((z, i) => (
          <Humain key={i} f={l} retard={i * 3} action="tireCorde" tenue="ouvrier" graine={GRAINES[i]} at={[x, y(z), z]} cote={1} instants={aCoups} pente={pente} meneur={i === 0} />
        ))}
        <FileSilhouettes f={l} type="haleur" n={4} de={[x - 0.03, y(21.9), 21.9]} vers={[x - 0.03, y(24.6), 24.6]} instants={aCoups} decalage={-3} retard={15} cote={1} graine="pente" />
        <Traineau position={posT} rotation={[-pente, 0, 0]} charge="notre" />
        <Corde points={[reperesTraineau(posT, [-pente, 0, 0]).attacheCentre, [tete.arriere[0], y(21.8 + av) + CORDE.y, 21.8 + av], tete.avant]} f={l} aCoups={aCoups} />
      </>
    ),
    cam: { pos: [x + 11, SOL + 2.8, 27.5 + av], target: [x, SOL + 2.1, 24.4 + av], fov: 42 },
    look: DESERT_AUBE,
    ombre: [x, SOL + 2, 24],
  };
}

const PLANS: Record<string, (l: number) => Scene> = { S01: planS01, S06: planS06, S09: planS09, S10: planS10, S11: planS11, pente: planPente };

type Seg = { from: number; to: number; scene: (l: number) => Scene };
const SEGS: Seg[] = [
  { from: 0, to: 20, scene: sceneMarche },
  { from: 20, to: 56, scene: (l) => sceneTire(l, [9, 27]) },
  { from: 56, to: 86, scene: (l) => sceneLevier(l, [10], 10) },
  { from: 86, to: 104, scene: sceneDegage },
  { from: 104, to: 152, scene: (l) => scenePousse(l, { recule: 2, pousse: 9, glisse: 24, regard: 33, toise: 43 }) },
  { from: 152, to: 174, scene: (l) => sceneTaille(l, [6, 17]) },
  { from: 174, to: 192, scene: (l) => scenePic(l, [5, 14]) },
  { from: 192, to: 262, scene: (l) => sceneBoit(l, true) },
  { from: 262, to: 280, scene: sceneHanches },
  { from: 280, to: 300, scene: (l) => sceneSilhouettes(l + 20) },
];

type Essai = ActionHumain | 'trio' | 'silhouettes' | 'foule' | 'boitFierte';
function sceneEssai(essai: Essai, l: number, graine: string, opts: { cote?: 1 | -1; meneur?: boolean }): Scene {
  switch (essai) {
    case 'marche':
      return sceneMarche(l);
    case 'tireCorde':
      return sceneTire(l, undefined, opts.meneur ?? true);
    case 'levier':
      return sceneLevier(l, undefined);
    case 'degage':
      return sceneDegage(l);
    case 'pousseBloc':
      return scenePousse(l);
    case 'taille':
      return sceneTaille(l, undefined);
    case 'pic':
      return scenePic(l, undefined);
    case 'porteur':
    case 'boit':
    case 'fierte':
    case 'boitFierte':
      return sceneBoit(l, false);
    case 'mainsHanches':
      return sceneHanches(l);
    case 'silhouettes':
      return sceneSilhouettes(l, true);
    case 'foule':
      return sceneSilhouettes(l);
    case 'trio':
      return {
        contenu: (
          <>
            {GRAINES.map((g, i) => (
              <Humain key={g} f={l + i * 9} action="idle" tenue="ouvrier" graine={g} at={add(C, [(i - 1) * 1.05, 0, (i - 1) * 0.5])} />
            ))}
          </>
        ),
        cam: { pos: add(C, [1.2, 1.3, 8.2]), target: add(C, [0, 0.95, 0]), fov: 34 },
        look: DESERT_AUBE,
        ombre: add(C, [0, 1, 0]),
      };
    default:
      return {
        contenu: <Humain f={l} action={essai} tenue="ouvrier" graine={graine} at={C} />,
        cam: cam(l, [1.6, 1.3, 3.4], [0, 1.0, 0], 36),
        look: DESERT_AUBE,
        ombre: add(C, [0, 1, 0]),
      };
  }
}

export const PyramideTestOuvrier: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as { plan?: string; essai?: Essai; vue?: 'face' | 'profil' | 'proche' | 'dos' | 'haut'; graine?: string; soir?: boolean; raw?: boolean; cote?: 1 | -1; meneur?: boolean; cam?: number[] };
  const seg = SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const sc = props.plan && PLANS[props.plan] ? PLANS[props.plan](f) : props.essai ? sceneEssai(props.essai, f, props.graine ?? 'hemi', props) : seg.scene(f - seg.from);
  const P = sc.ombre;
  const vues: Record<string, Cam> = {
    face: { pos: [P[0], P[1] + 0.3, P[2] + 4.4], target: [P[0], P[1], P[2]], fov: 36 },
    profil: { pos: [P[0] + 4.4, P[1] + 0.3, P[2] + 0.2], target: [P[0], P[1], P[2]], fov: 36 },
    dos: { pos: [P[0] - 1.5, P[1] + 0.5, P[2] - 4.2], target: [P[0], P[1], P[2]], fov: 36 },
    proche: { pos: [P[0] + 1.1, P[1] + 0.65, P[2] + 1.9], target: [P[0], P[1] + 0.5, P[2]], fov: 34 },
    haut: { pos: [P[0] + 2.5, P[1] + 4.5, P[2] + 3.5], target: [P[0], P[1] - 0.3, P[2]], fov: 36 },
  };
  const k = props.cam;
  const libre: Cam | null = k && k.length >= 7 ? { pos: add(C, [k[0], k[1], k[2]]), target: add(C, [k[3], k[4], k[5]]), fov: k[6] } : null;
  const camera = libre ?? (props.vue ? vues[props.vue] : sc.cam);
  const large = Boolean(props.plan) || (sc.cam.fov <= 30 && !props.vue && (props.essai === 'foule' || (!props.essai && f >= 280)));
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={camera} look={props.soir ? DESERT_SOIR : sc.look} shadowSize={large ? 14 : 5} shadowCenter={sc.ombre} raw={Boolean(props.raw)}>
        <VoxelWorld grid={grid} />
        {sc.contenu}
      </Stage>
    </AbsoluteFill>
  );
};
