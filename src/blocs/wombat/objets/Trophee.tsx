import React from 'react';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { Boite, Boites, construireBoites } from '../../parachute/decors/interieurs/outils';
import { Cube } from './Cube';
import { Bloc, BRUN, clamp, mat, matPure, memo, texGrain, versMonde } from './outils';

// LE TROPHÉE (S10) : loufoque et élégant. Un socle de bois sombre à plaque dorée (un petit cube gravé, aucun texte),
// deux gradins d'or, une tige à nœud, une coupelle à deux anses, et dessus LE cube brun, verni, qui brille.
// Repère : origine au sol sous le milieu du socle ; il fait face à +Z. Hauteur 0,62 à l'échelle 1 (cube de 0,19).

const COTE = 0.19, Y_CUBE = 0.43;

/** Le CURSEUR en blocs (S08) : une flèche de souris blanche cernée de noir. Origine : sa POINTE (en haut à gauche). */
const MOTIF = ['#.......', '##......', '#o#.....', '#oo#....', '#ooo#...', '#oooo#..', '#ooooo#.', '#oooooo#', '#ooo####', '#o#o#...', '##.#o#..', '#..#o#..', '....##..'];
const lotCurseur = memo(() => {
  const B: Boite[] = [];
  const p = 0.07;
  MOTIF.forEach((ligne, y) =>
    [...ligne].forEach((ch, x) => {
      if (ch === '.') return;
      B.push({ at: [(x + 0.5) * p, -(y + 0.5) * p, 0], size: [p, p, ch === '#' ? p * 1.2 : p * 1.5], c: ch === '#' ? '#1f2230' : '#ffffff', grain: 'uni', ecart: 0, pied: 1 });
    }),
  );
  return construireBoites(B);
});
export type PropsCurseur = {
  /** position de la POINTE */
  position?: V3;
  /** rotation en degrés dans le plan de l'écran (0 = flèche de souris classique, pointe en haut à gauche) */
  roulis?: number;
  /** 0 … 1 : il appuie (il se tasse un peu et s'incline) */
  appui?: number;
  echelle?: number;
};
export const Curseur: React.FC<PropsCurseur> = ({ position = [0, 0, 0], roulis = 0, appui = 0, echelle = 1 }) => {
  const a = clamp(appui);
  return (
    <Joint at={position} rot={[0, 0, roulis]} scale={[echelle * (1 + 0.08 * a), echelle * (1 - 0.1 * a), echelle]}>
      <Boites lot={lotCurseur()} ombre={false} />
    </Joint>
  );
};
/** Roulis à donner au curseur pour que sa pointe vise le centre depuis la direction `angle` (degrés, 0 = il arrive par la droite). */
export const roulisCurseur = (angle: number) => angle + 45;

const lotSocle = memo(() => {
  const B: Boite[] = [];
  B.push({ at: [0, 0.045, 0], size: [0.32, 0.09, 0.32], c: '#4a2c1c', fil: 0, ecart: 0.03 });
  B.push({ at: [0, 0.1, 0], size: [0.27, 0.03, 0.27], c: '#3a2216', fil: 0, ecart: 0.03 });
  return construireBoites(B);
});

export type PropsTrophee = {
  /** point au sol sous le milieu du socle (ou dans une main : voir `REPERES_TROPHEE.prise`) */
  position?: V3;
  lacet?: number;
  /** rotation complète [tangage, lacet, roulis] en degrés (prioritaire sur `lacet`) : tenu penché, brandi */
  rotation?: V3;
  /** image courante : le cube brille (une étoile d'éclat tourne et clignote) ; 0 = immobile */
  f?: number;
  /** force de l'éclat, 0 … 1 (défaut 1) */
  eclat?: number;
  echelle?: number;
};

export const Trophee: React.FC<PropsTrophee> = ({ position = [0, 0, 0], lacet = 0, rotation, f = 0, eclat = 1, echelle = 1 }) => {
  const or = mat('#ffd04a', { map: texGrain(5, 0.08), rugosite: 0.3, metal: 0.35, env: 1.2, lueur: 0.3, couleurLueur: '#e0a020' });
  const orFonce = mat('#eeb030', { map: texGrain(5, 0.08), rugosite: 0.34, metal: 0.35, env: 1.1, lueur: 0.24, couleurLueur: '#c98a1a' });
  // l'étoile d'éclat : deux clignotements par seconde et demie, elle tourne lentement
  const cycle = f ? (f % 44) / 44 : 0.12;
  const e = clamp(eclat) * Math.max(0, Math.sin(Math.PI * clamp(cycle / 0.55))) ** 2;
  const blanc = matPure('#fff6d8', 2.4);
  return (
    <Joint at={position} rot={rotation ?? [0, lacet, 0]} scale={echelle}>
      <Boites lot={lotSocle()} />
      {/* plaque dorée et son petit cube gravé */}
      <Bloc at={[0, 0.05, 0.162]} size={[0.2, 0.055, 0.012]} m={or} />
      <Bloc at={[0, 0.05, 0.17]} size={[0.03, 0.03, 0.006]} m={mat(BRUN.tons[0], { rugosite: 0.5 })} ombre={false} />
      {/* gradins, tige à nœud */}
      <Bloc at={[0, 0.132, 0]} size={[0.22, 0.034, 0.22]} m={or} />
      <Bloc at={[0, 0.163, 0]} size={[0.15, 0.03, 0.15]} m={orFonce} />
      <Bloc at={[0, 0.26, 0]} size={[0.05, 0.17, 0.05]} m={or} />
      <Bloc at={[0, 0.262, 0]} size={[0.085, 0.05, 0.085]} m={orFonce} rot={[0, 45, 0]} />
      {/* coupelle et ses deux anses carrées */}
      <Bloc at={[0, 0.36, 0]} size={[0.13, 0.036, 0.13]} m={orFonce} />
      <Bloc at={[0, 0.405, 0]} size={[0.25, 0.05, 0.25]} m={or} />
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <Bloc at={[s * 0.155, 0.4, 0]} size={[0.07, 0.028, 0.04]} m={or} />
          <Bloc at={[s * 0.19, 0.335, 0]} size={[0.028, 0.16, 0.04]} m={or} />
          <Bloc at={[s * 0.14, 0.27, 0]} size={[0.1, 0.028, 0.04]} m={or} />
        </React.Fragment>
      ))}
      {/* le cube verni, un peu de travers, comme une pierre précieuse */}
      <Cube position={[0, Y_CUBE, 0]} lacet={24} cote={COTE} brillant graine={1} />
      {e > 0.02 ? (
        <Joint at={[-0.06, Y_CUBE + COTE + 0.012, 0.1]} rot={[0, 0, f * 2.4]} scale={0.4 + 0.6 * e}>
          <Bloc at={[0, 0, 0]} size={[0.13, 0.018, 0.018]} m={blanc} ombre={false} />
          <Bloc at={[0, 0, 0]} size={[0.018, 0.13, 0.018]} m={blanc} ombre={false} />
          <Bloc at={[0, 0, 0]} size={[0.045, 0.045, 0.02]} m={blanc} rot={[0, 0, 45]} ombre={false} />
        </Joint>
      ) : null}
    </Joint>
  );
};

/** Repères du trophée (repère local, échelle 1). */
export const REPERES_TROPHEE = {
  hauteur: Y_CUBE + COTE,
  largeur: 0.41,
  /** où une main le tient : la tige */
  prise: [0, 0.26, 0] as V3,
  /** centre du cube */
  cube: [0, Y_CUBE + COTE / 2, 0] as V3,
  /** centre de la plaque (face avant) */
  plaque: [0, 0.05, 0.17] as V3,
  coteCube: COTE,
};
/** Point du repère du trophée → monde. */
export const pointTrophee = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);
