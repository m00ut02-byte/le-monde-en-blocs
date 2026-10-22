import React from 'react';
import * as THREE from 'three';
import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { dist } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { soleil } from '../../../kit/saisons';
import { LOOK_CARTE_POSTALE } from '../../decors/Arizona';
import { Lampadaire } from '../../decors/Pont';
import { Tampon, matiereArizona, pave } from '../../decors/arizona/mailleur';
import { buisson, palmier } from '../../decors/arizona/vegetal';

// Outils communs aux plans S10 et S11 (chapitre C5 du pont) : les lumières du couchant et le BELVÉDÈRE, une terrasse
// de pierre posée sur la rive est, au sud de la rampe d'accès. C'est de là qu'on regarde la carte postale : elle donne
// un premier plan (dalles, garde-corps, lampadaire, palmiers) et assez de hauteur pour voir l'eau turquoise.

export const sat = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rad = (d: number) => (d * Math.PI) / 180;

type Essais = { c5cam?: Cam; c5look?: Partial<Look>; c5soleil?: [number, number]; c5appoint?: number };
const ESSAIS = (typeof window === 'undefined' ? {} : getInputProps()) as Essais;
/** Caméra d'essai : --props='{"c5cam":{"pos":[..],"target":[..],"fov":40}}' remplace la caméra du plan rendu. */
export const CAM_ESSAI = ESSAIS.c5cam;
/** teinte du granit : gris-bleu froid, pour que le pont de Londres reste GRIS dans la lumière orange */
export const TEINTE_PONT = '#dfe6f4';
export const APPOINT_ESSAI = ESSAIS.c5appoint;

// ——— Lumières ———
/** eau turquoise du couchant : plus de scintillement et de vaguelettes que le look de la brique, reflets dorés */
const EAU_COUCHANT = { ...LOOK_CARTE_POSTALE.eau, peu: '#4fe8d2', profond: '#10b4b8', reflet: 0.22, refletTeinte: '#c8f6e6', refletNeutre: 0.82, scintille: 3.2, vagues: 1.0, vitesse: 0.9, ecumeForce: 0.7 };

/**
 * S10 : le couchant de carte postale RÉCHAUFFÉ. Le soleil est bas (9°), doré-orangé, DANS L'AXE de la caméra
 * (ouest-nord-ouest) : halo, ombres longues qui viennent vers nous. Ciel orange à l'horizon, rose-violet au zénith
 * (plus de mauve pâle). La face du pont tournée vers nous est à contre-jour : une lampe d'appoint la réchauffe (Appoint).
 */
export const LOOK_S10: Look = {
  ...LOOK_CARTE_POSTALE,
  sunDir: soleil(ESSAIS.c5soleil?.[0] ?? -109, ESSAIS.c5soleil?.[1] ?? 5.5),
  sunColor: '#ffb45e',
  sunIntensity: 4.4,
  skyLight: '#ffd2b0',
  groundLight: '#e08a5a',
  hemiIntensity: 0.62,
  horizon: '#ffb04e',
  zenith: '#8f66c4',
  fog: '#ffa458',
  fogNear: 40,
  fogFar: 760,
  brumeCiel: 0.26,
  exposure: 0.92,
  bloom: 0.5,
  vignette: 0.46,
  saturation: 0.16,
  contrast: 0.12,
  eau: EAU_COUCHANT,
  ...(ESSAIS.c5look ?? {}),
};

/**
 * S11 : le même couchant, soleil un peu plus au sud (ouest-sud-ouest) : il RASE la face sud du pont (joints et
 * numéros en relief) et éclaire le pont de face pour le grand recul final. Halo réduit (Mondo est à l'image).
 */
export const LOOK_S11: Look = {
  ...LOOK_S10,
  sunDir: soleil(-66, 12),
  sunColor: '#ffc27a',
  sunIntensity: 3.0,
  hemiIntensity: 0.5,
  bloom: 0.28,
  exposure: 0.86,
  contrast: 0.2,
  ...(ESSAIS.c5look ?? {}),
};

/** brume reculée quand la caméra est loin de sa cible (comme REPERES_ARIZONA.look) */
export function lookPour(l: Look, cam: Cam): Look {
  const d = dist(cam.pos, cam.target);
  return d < 45 ? l : { ...l, fogNear: l.fogNear + (d - 45) * 1.2, fogFar: l.fogFar + (d - 45) * 8 };
}

/** Lampe d'appoint sans ombre : réchauffe les faces à contre-jour (elle vient de `depuis`, vise l'origine). */
export const Appoint: React.FC<{ depuis: V3; couleur?: string; force?: number }> = ({ depuis, couleur = '#cfd6ea', force = 1.3 }) => (
  <directionalLight position={depuis} color={couleur} intensity={APPOINT_ESSAI ?? force} />
);

// ——— Le belvédère ———
/** terrasse : x de 33,4 à 49, z de 9 à 27 ; dessus à y = 3 ; garde-corps bas côté pont (ouest) et côté sud */
export const BELVEDERE = { x0: 33.4, x1: 49, z0: 9, z1: 27, y: 3, gardeCorps: 0.62 };

let geoBelvedere: THREE.BufferGeometry | null = null;
function belvedere(): THREE.BufferGeometry {
  if (geoBelvedere) return geoBelvedere;
  const B = BELVEDERE;
  const t = new Tampon();
  // le massif et son dallage
  pave(t, [B.x0, 0, B.z0], [B.x1, B.y, B.z1], { cote: 'granit', haut: 'dalle' }, { lumBas: 0.72, graine: 5, teinte: (x, _y, z) => 0.92 + 0.12 * (((Math.floor(x) + Math.floor(z)) % 2 + 2) % 2) });
  // soubassement en ressaut (il casse le mur uni)
  pave(t, [B.x0 - 0.3, 0, B.z0 - 0.3], [B.x1 + 0.3, 0.6, B.z1 + 0.3], 'granit', { lumBas: 0.7, teinte: 0.86, graine: 9 });
  // garde-corps : murets bas coiffés d'une tablette, piliers tous les 2,6 m (côté pont et côté sud)
  const gc = B.y + B.gardeCorps;
  pave(t, [B.x0, B.y, B.z0], [B.x0 + 0.3, gc - 0.1, B.z1], 'granit', { teinte: 0.96, graine: 3 });
  pave(t, [B.x0 - 0.06, gc - 0.1, B.z0], [B.x0 + 0.36, gc, B.z1], 'dalle', { teinte: 0.9 });
  pave(t, [B.x0, B.y, B.z1 - 0.3], [B.x1, gc - 0.1, B.z1], 'granit', { teinte: 0.96, graine: 4 });
  pave(t, [B.x0, gc - 0.1, B.z1 - 0.36], [B.x1, gc, B.z1 + 0.06], 'dalle', { teinte: 0.9 });
  for (let z = B.z0; z <= B.z1 + 0.01; z += 2.6) pave(t, [B.x0 - 0.1, B.y, z - 0.22], [B.x0 + 0.4, gc + 0.22, z + 0.22], 'dalle', { teinte: 0.84, lumBas: 0.85 });
  for (let x = B.x0 + 2.6; x <= B.x1; x += 2.6) pave(t, [x - 0.22, B.y, B.z1 - 0.4], [x + 0.22, gc + 0.22, B.z1 + 0.1], 'dalle', { teinte: 0.84, lumBas: 0.85 });
  // jardinières de lauriers-roses sur la terrasse
  for (const [x, z] of [[34.6, 25.4], [47.2, 25.2], [34.5, 10.3]] as [number, number][]) {
    pave(t, [x - 0.55, B.y, z - 0.55], [x + 0.55, B.y + 0.42, z + 0.55], 'tuiles', { teinte: 0.95 });
    buisson(t, x, B.y + 0.42, z, Math.round(x * 7 + z), 1.25, 'fleurs');
  }
  // palmiers plantés au pied de la terrasse, côté pont : leurs palmes encadrent le ciel
  palmier(t, 31.6, 0.1, 24.6, 9.6, 931);
  palmier(t, 31.2, 0.1, 10.6, 8.4, 947);
  buisson(t, 30.4, 0.1, 20.4, 71, 1.5, 'fleurs');
  buisson(t, 30.8, 0.1, 13.8, 73, 1.3, 'fleurs');
  geoBelvedere = t.geometrie();
  return geoBelvedere;
}

/** pied du lampadaire de la terrasse (sur un pilier du garde-corps) */
export const LAMPE_BELVEDERE: V3 = [BELVEDERE.x0 + 0.15, BELVEDERE.y + BELVEDERE.gardeCorps + 0.22, BELVEDERE.z0 + 2.6 * 2];

export const Belvedere: React.FC<{ lampes?: number }> = ({ lampes = 1 }) => (
  <group>
    <mesh geometry={belvedere()} material={matiereArizona()} castShadow receiveShadow />
    <Lampadaire pied={LAMPE_BELVEDERE} lampes={lampes} />
    <Lampadaire pied={[BELVEDERE.x0 + 2.6 * 2, LAMPE_BELVEDERE[1], BELVEDERE.z1 - 0.15]} lampes={lampes} />
  </group>
);
