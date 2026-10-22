import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { Cubes, Cube } from './pave';
import { BOIS_PATIN, BOIS_TRAVERSE, Planche } from './bois';
import { BlocPierre, VarianteBloc } from './BlocPierre';
import { COULEURS_CORDE } from './Corde';
import { HAUTEUR_TRAINEAU } from './pose';

// Traîneau de bois à deux patins (nez relevés) et quatre traverses, chargé d'un bloc ou vide. Bois équarri
// dessiné en pixels (objets/bois.tsx : fil dans la longueur, cernes aux bouts). Ni roue ni essieu : il glisse.
// Repère local : l'origine est AU SOL, sous le centre du plateau (là où se pose le bloc) ;
// l'avant (nez relevé des patins, traverse d'attelage) regarde +Z quand le lacet vaut 0.

/** Longueur hors tout (nez compris), largeur hors tout, en unités. */
export const LONGUEUR_TRAINEAU = 2.3;
export const LARGEUR_TRAINEAU = 1.125;
/** Demi-largeur du plateau : un bloc poussé par le côté perd son appui à cette distance du centre. */
export const DEMI_LARGEUR_PLATEAU = 0.5625;
/** Le plateau dépasse le centre de 1,0 vers l'avant et de 0,8 vers l'arrière. */
export const AVANT_PLATEAU = 1.0;
export const ARRIERE_PLATEAU = 0.8;

const PX = 0.0625; // un pixel de texture
const X_PATIN = 0.40625; // axe d'un patin
const L_PATIN = 3 * PX, H_PATIN = 3 * PX; // section d'un patin : 3 × 3 pixels
const H_TRAVERSE = 2 * PX; // HAUTEUR_TRAINEAU = H_PATIN + H_TRAVERSE = 0,3125
const Z_TRAVERSES = [-0.66, -0.22, 0.22, 0.72];
/** Points d'attache de la corde sur la traverse avant (repère local). */
const ATTACHES: Record<'gauche' | 'droite' | 'centre', V3> = { gauche: [0.3, 0.27, 0.84], droite: [-0.3, 0.27, 0.84], centre: [0, 0.27, 0.84] };

export type PropsTraineau = {
  /** point AU SOL sous le centre du plateau, en unités monde (défaut [0, 0, 0]) */
  position?: V3;
  /** cap en degrés : 0 = l'avant vers +Z, 90 = vers +X (défaut 0) */
  lacet?: number;
  /** rotation complète en degrés, ordre YXZ : [tangage, lacet, roulis] ; prioritaire sur `lacet` (piste en pente) */
  rotation?: V3;
  /** bloc posé sur le plateau : false (vide, défaut), 'calcaire', 'clair', 'moyen' (voir BlocPierre) ou 'notre' (« notre bloc ») */
  charge?: false | VarianteBloc | 'notre';
  /** deux cordes d'arrimage par-dessus le bloc (défaut false ; à couper avant la pose) */
  arrime?: boolean;
  /** cellule et teinte du bloc chargé (voir BlocPierre : donner la même cellule au bloc une fois déchargé) */
  celluleBloc?: V3;
  teinteBloc?: number | V3;
  /** colliers de corde sur la traverse avant (défaut true) */
  colliers?: boolean;
  /** le traîneau projette une ombre (défaut true) */
  ombre?: boolean;
};

const rotationDe = (p: Pick<PropsTraineau, 'lacet' | 'rotation'>): V3 => p.rotation ?? [0, p.lacet ?? 0, 0];

/** Convertit un point du repère local du traîneau en point du monde. */
export function pointTraineau(local: V3, position: V3 = [0, 0, 0], lacetOuRotation: number | V3 = 0): V3 {
  const r: V3 = typeof lacetOuRotation === 'number' ? [0, lacetOuRotation, 0] : lacetOuRotation;
  const e = new THREE.Euler((r[0] * Math.PI) / 180, (r[1] * Math.PI) / 180, (r[2] * Math.PI) / 180, 'YXZ');
  const v = new THREE.Vector3(...local).applyEuler(e);
  return [position[0] + v.x, position[1] + v.y, position[2] + v.z];
}

/**
 * Repères du traîneau en unités monde, pour y accrocher la corde, le bloc, les leviers, la poussière.
 * `lacetOuRotation` : le lacet en degrés, ou la rotation complète [tangage, lacet, roulis].
 */
export function reperesTraineau(position: V3 = [0, 0, 0], lacetOuRotation: number | V3 = 0) {
  const P = (l: V3) => pointTraineau(l, position, lacetOuRotation);
  return {
    /** attaches de la corde sur la traverse avant (gauche = côté +X local) */
    attacheGauche: P(ATTACHES.gauche),
    attacheDroite: P(ATTACHES.droite),
    attacheCentre: P(ATTACHES.centre),
    /** centre de la BASE du bloc chargé (à passer en `depart` de la pose, ou en `position` d'un BlocPierre) */
    baseBloc: P([0, HAUTEUR_TRAINEAU, 0]),
    /** milieu du bord arrière du plateau (là où mordent les leviers) */
    arriere: P([0, HAUTEUR_TRAINEAU, -ARRIERE_PLATEAU]),
    /** talons des patins au sol (origine d'une traînée de poussière) */
    talonGauche: P([X_PATIN, 0.02, -ARRIERE_PLATEAU]),
    talonDroit: P([-X_PATIN, 0.02, -ARRIERE_PLATEAU]),
    /** pointes des patins au sol, à l'avant (bourrelet de sable, poussière chassée) */
    pointeGauche: P([X_PATIN, 0.02, AVANT_PLATEAU]),
    pointeDroite: P([-X_PATIN, 0.02, AVANT_PLATEAU]),
    /** vecteur unité vers l'avant du traîneau */
    avant: pointTraineau([0, 0, 1], [0, 0, 0], lacetOuRotation),
  };
}

export const Traineau: React.FC<PropsTraineau> = (p) => {
  const position = p.position ?? [0, 0, 0];
  const r = rotationDe(p).map((d) => (d * Math.PI) / 180) as V3;
  const ombre = p.ombre ?? true;
  const longPatin = AVANT_PLATEAU + ARRIERE_PLATEAU;
  const zPatin = (AVANT_PLATEAU - ARRIERE_PLATEAU) / 2;
  const cordes: Cube[] = [];
  if (p.colliers ?? true) {
    // colliers : trois tours de corde autour de la traverse avant, de chaque côté
    for (const sx of [1, -1])
      for (let k = 0; k < 3; k++)
        cordes.push({ p: [sx * (0.24 + k * 0.06), H_PATIN + H_TRAVERSE / 2, 0.72], t: [0.05, H_TRAVERSE + 0.05, 3 * PX + 0.05], couleur: COULEURS_CORDE[k === 1 ? 1 : 0] });
  }
  if (p.charge && p.arrime) {
    // arrimage : deux cordes fines passent par-dessus le bloc et descendent se nouer aux traverses
    const e = 0.042, n = 7;
    for (const z of [-0.22, 0.22]) {
      for (let k = 0; k < n; k++) cordes.push({ p: [-0.5 + (k + 0.5) / n, HAUTEUR_TRAINEAU + 1 + e * 0.3, z], t: [1 / n + 0.003, e * 0.6, e], couleur: COULEURS_CORDE[k % 2] });
      const h = 1 + H_TRAVERSE;
      for (const sx of [1, -1])
        for (let k = 0; k < n; k++) cordes.push({ p: [sx * (0.5 + e * 0.3), H_PATIN + (k + 0.5) * (h / n), z], t: [e * 0.6, h / n + 0.003, e], couleur: COULEURS_CORDE[(k + 1) % 2] });
    }
  }
  return (
    <group position={position} rotation={[r[0], r[1], r[2], 'YXZ']}>
      {[1, -1].map((sx) => (
        <React.Fragment key={sx}>
          {/* patin : longue pièce de bois, le fil dans la longueur */}
          <Planche taille={[L_PATIN, H_PATIN, longPatin]} at={[sx * X_PATIN, H_PATIN / 2, zPatin]} fil={2} essence={BOIS_PATIN} graine={sx > 0 ? 3 : 8} ombre={ombre} />
          {/* nez relevé (deux pièces : il se redresse pour passer les bosses) */}
          <Planche taille={[L_PATIN, H_PATIN, 0.25]} at={[sx * X_PATIN, H_PATIN / 2 + 0.036, AVANT_PLATEAU + 0.095]} rot={[-20, 0, 0]} fil={2} essence={BOIS_PATIN} graine={sx > 0 ? 5 : 11} ombre={ombre} />
          <Planche taille={[L_PATIN - 0.0125, H_PATIN - 0.03, 0.1875]} at={[sx * X_PATIN, H_PATIN / 2 + 0.135, AVANT_PLATEAU + 0.245]} rot={[-44, 0, 0]} fil={2} essence={BOIS_PATIN} graine={sx > 0 ? 6 : 12} ombre={ombre} />
        </React.Fragment>
      ))}
      {Z_TRAVERSES.map((z, i) => (
        <Planche key={z} taille={[LARGEUR_TRAINEAU, H_TRAVERSE, 3 * PX]} at={[0, H_PATIN + H_TRAVERSE / 2, z]} fil={0} essence={BOIS_TRAVERSE} graine={20 + i} ombre={ombre} />
      ))}
      <Cubes cubes={cordes} lueur={0.04} ombre={ombre} />
      {p.charge ? <BlocPierre position={[0, HAUTEUR_TRAINEAU, 0]} variante={p.charge === 'notre' ? undefined : p.charge} notreBloc={p.charge === 'notre'} cellule={p.celluleBloc} teinte={p.teinteBloc} contact={0.3} ombreContact={false} ombre={ombre} /> : null}
    </group>
  );
};
