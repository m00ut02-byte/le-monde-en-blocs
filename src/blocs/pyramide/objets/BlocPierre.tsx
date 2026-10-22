import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { worldMaterials } from '../../kit/World';
import { BLOCKS, B, nuanceDesert, tintDesert } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { FaceEntiere, geometriePave } from './pave';
import type { PoseBloc } from './pose';

// Le bloc de calcaire MOBILE : un cube d'une unité, taillé dans les mêmes tuiles (B.calcaire,
// B.calcaireClair, B.calcaireMoyen) et rendu avec la même matière que les blocs du décor. Il reprend
// le tirage du mailleur du kit pour une cellule donnée (variante de tuile, rotation du dessus, miroir
// des côtés, teinte et nuance « désert ») : posé dans une rangée, on ne le distingue pas de ses voisins
// (même grain, même ombrage du bas des côtés, même ombre de contact au pied).

/** 'calcaire' : bloc ordinaire (beige) ; 'clair' : blanc cassé du parement brut ; 'moyen' : beige un ton plus clair. */
export type VarianteBloc = 'calcaire' | 'clair' | 'moyen';
/** La variante de « notre bloc » dans toute la vidéo (le contrat : la tuile claire). À changer ICI seulement. */
export const VARIANTE_NOTRE_BLOC: VarianteBloc = 'clair';
/**
 * Teinte de « notre bloc » (prop `notreBloc`), par canal [rouge, vert, bleu] : la tuile claire RÉCHAUFFÉE. Il reste un ton
 * plus clair que ses voisins beiges, mais ce n'est PAS le blanc du parement (la pierre blanche venait de Tourah, pas de
 * la carrière du plateau d'où il sort) : saturation visée 0,30, entre le parement (0,2) et un bloc de cœur (0,43).
 * (Tour 1 : c'était un simple assombrissement 0,86 qui gardait la teinte du parement.)
 */
// (tour 2 : [0,92 ; 0,84 ; 0,70] → [0,93 ; 0,81 ; 0,60] : il avait encore la couleur du parement, saturation 0,28 pour 0,26)
export const TEINTE_NOTRE_BLOC: V3 = [0.93, 0.81, 0.6];
/** Cellule par défaut d'un bloc mobile (un tirage de tuiles agréable : ni fissure ni coin ébréché en façade). */
export const CELLULE_DEFAUT: V3 = [2, 0, 5];

export type PropsBlocPierre = {
  /** centre de la BASE du bloc, en unités monde (défaut [0, 0, 0]) */
  position?: V3;
  /** rotation en degrés, ordre YXZ, pivot = centre de la base */
  rotation?: V3;
  /** échelle (x, y, z), pivot = centre de la base ; prioritaire sur `hauteur` */
  echelle?: V3;
  /** écrasement à volume constant : 1 = repos, 0,85 = écrasé de 15 %, 1,05 = étiré */
  hauteur?: number;
  /** raccourci : applique position, rotation, échelle, contact et sol d'une pose (poseBloc) */
  pose?: PoseBloc;
  /** 'calcaire' (défaut), 'clair' ou 'moyen' */
  variante?: VarianteBloc;
  /** « notre bloc » : raccourci de variante={VARIANTE_NOTRE_BLOC} */
  notreBloc?: boolean;
  /**
   * cellule entière (x, y, z) dont le bloc prend l'aspect : mêmes tuiles, même rotation, même teinte que le
   * bloc que le décor afficherait là avec tintDesert / nuanceDesert. Garder la MÊME cellule tant que c'est le même bloc.
   */
  cellule?: V3;
  /** multiplicateur de luminosité en plus (défaut 1), ou [rouge, vert, bleu] pour nuancer la pierre */
  teinte?: number | V3;
  /** côté du cube en unités (défaut 1) */
  taille?: number;
  /** appui au sol, 0 → 1 : ombrage du bas des côtés et ombre de contact autour du pied (défaut 1) */
  contact?: number;
  /** dessine l'ombre de contact au sol autour du pied (défaut true ; inutile sur un traîneau) */
  ombreContact?: boolean;
  /** hauteur (y monde) du sol sous le bloc, pour l'ombre de contact (défaut : celle de la pose, sinon position[1]) */
  sol?: number;
  /** le bloc projette une ombre (défaut true) */
  ombre?: boolean;
};

const ID: Record<VarianteBloc, number> = { calcaire: B.calcaire, clair: B.calcaireClair, moyen: B.calcaireMoyen };

/** Les six faces du bloc que le mailleur du kit dessinerait dans la cellule (x, y, z) : même tirage que kit/voxel.ts. */
function facesDuMonde(variante: VarianteBloc, [x, y, z]: V3): FaceEntiere[] {
  const def = BLOCKS[ID[variante]];
  const KINDS = ['top', 'bottom', 'side', 'side', 'side', 'side'] as const;
  return KINDS.map((kind, fi) => {
    let tuile = kind === 'top' ? def.top : kind === 'bottom' ? def.bottom : def.side;
    const liste = def.variants?.[kind];
    if (liste && liste.length) tuile = liste[Math.floor(hash2(x * 7 + y * 131, z * 11 - y * 3, 501 + fi) * liste.length)];
    const h = hash2(x * 3 + y * 17, z * 5 + y * 29, 777 + (kind === 'side' ? fi : 0));
    return { tuile, rot: kind === 'side' ? 0 : Math.floor(h * 4), miroir: kind === 'side' ? h > 0.5 : false };
  });
}

// ——— ombre de contact : anneau sombre autour du pied, qui imite l'ombrage des recoins du décor ———
let anneau: THREE.BufferGeometry | null = null;
function geometrieAnneau(): THREE.BufferGeometry {
  if (anneau) return anneau;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const R = 0.5, L = 0.85; // pied du bloc, largeur du dégradé
  // 4 trapèzes : bord intérieur (opaque) collé au pied, bord extérieur transparent
  const coins: [number, number][] = [[-R, -R], [R, -R], [R, R], [-R, R]];
  const loin = (v: number) => Math.sign(v) * (Math.abs(v) + L);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = coins[i], [bx, bz] = coins[(i + 1) % 4];
    const base = pos.length / 3;
    pos.push(ax, 0, az, bx, 0, bz, loin(bx), 0, loin(bz), loin(ax), 0, loin(az));
    col.push(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0);
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  anneau = g;
  return g;
}
const matieresAnneau = new Map<number, THREE.MeshBasicMaterial>();
function matiereAnneau(force: number) {
  const k = Math.round(force * 20) / 20;
  let m = matieresAnneau.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: '#2a1d10', vertexColors: true, transparent: true, opacity: 0.4 * k, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    matieresAnneau.set(k, m);
  }
  return m;
}

export const BlocPierre: React.FC<PropsBlocPierre> = (props) => {
  const pose = props.pose;
  const position = props.position ?? pose?.position ?? [0, 0, 0];
  const rotation = props.rotation ?? pose?.rotation ?? [0, 0, 0];
  const taille = props.taille ?? 1;
  const h = props.hauteur ?? 1;
  const large = 1 / Math.sqrt(Math.max(0.05, h));
  const echelle: V3 = props.echelle ?? pose?.echelle ?? [large, h, large];
  const variante: VarianteBloc = props.variante ?? (props.notreBloc ? VARIANTE_NOTRE_BLOC : 'calcaire');
  const notre = !!props.notreBloc && props.variante === undefined;
  const cellule = props.cellule ?? CELLULE_DEFAUT;
  const [cx, cy, cz] = cellule;
  const tp = props.teinte ?? 1;
  const [pr, pv, pb] = typeof tp === 'number' ? [tp, tp, tp] : tp;
  const contact = Math.max(0, Math.min(1, props.contact ?? pose?.contact ?? 1));
  const contactQ = Math.round(contact * 8) / 8;
  const geo = useMemo(() => {
    const c: V3 = [cx, cy, cz];
    // « notre bloc » : luminosité fixe (la même dans tous les plans, quelle que soit la cellule)
    const t = tintDesert(cx, cy, cz, ID[variante]);
    const lum: V3 = notre ? TEINTE_NOTRE_BLOC : [t, t, t];
    const nu = nuanceDesert(cx, cy, cz, ID[variante]);
    return geometriePave({ taille: [1, 1, 1], tuiles: { cote: 'calcaire' }, faces: facesDuMonde(variante, c), teinte: [lum[0] * nu[0] * pr, lum[1] * nu[1] * pv, lum[2] * nu[2] * pb], contactSol: contactQ });
  }, [variante, notre, cx, cy, cz, pr, pv, pb, contactQ]);
  const r = rotation.map((d) => (d * Math.PI) / 180) as V3;
  const sol = props.sol ?? pose?.sol ?? position[1];
  // l'ombre de contact s'éteint dès que la base quitte le sol (bloc encore sur son traîneau, rebond)
  const forceAnneau = contact * Math.max(0, 1 - Math.abs(position[1] - sol) / (0.12 * taille));
  const ombreContact = (props.ombreContact ?? true) && forceAnneau > 0.05;
  return (
    <>
      <group position={position} rotation={[r[0], r[1], r[2], 'YXZ']} scale={[echelle[0] * taille, echelle[1] * taille, echelle[2] * taille]}>
        <mesh geometry={geo} material={worldMaterials().solid} position={[0, 0.5, 0]} castShadow={props.ombre ?? true} receiveShadow />
      </group>
      {ombreContact ? (
        // l'anneau reste à plat sur le sol (il ne suit ni la bascule ni le rebond), il s'élargit avec l'écrasement
        <mesh geometry={geometrieAnneau()} material={matiereAnneau(forceAnneau)} position={[position[0], sol + 0.004, position[2]]} rotation={[0, r[1], 0]} scale={[echelle[0] * taille, 1, echelle[2] * taille]} renderOrder={3} />
      ) : null}
    </>
  );
};
