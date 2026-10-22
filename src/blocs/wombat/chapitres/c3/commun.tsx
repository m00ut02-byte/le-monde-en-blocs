import React from 'react';
import * as THREE from 'three';
import { getInputProps } from 'remotion';
import type { Look } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { LOOK_TABLE } from '../../../parachute/decors/TableStudio';

// Outils communs aux deux plans du chapitre C3 (S05 le tuyau rond, S06 le tableau du schéma) : le studio de la
// table d'atelier SANS le plan bleu de la vidéo 3 (un fond en dégradé masque la planche à dessin), les appoints
// de lumière pour les bruns, le mode essai.

export const sat = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
/** un nombre de secondes du catalogue des sons, en images */
export const im = (s: number) => Math.round(s * 30);

/** Look du chapitre : la table de studio, un peu plus claire (les bruns du wombat, des cubes et de la pâte s'y lisent). */
export const LOOK_C3: Look = { ...LOOK_TABLE, hemiIntensity: 0.95, sunIntensity: 2.6, exposure: 1.06, vignette: 0.44 };

let texFond: THREE.CanvasTexture | null = null;
let matFond: THREE.MeshBasicMaterial | null = null;
/** Dégradé du fond : bleu nuit ardoise, avec un halo plus clair derrière le sujet (au centre du panneau). */
function fond(): THREE.MeshBasicMaterial {
  if (!matFond) {
    const n = 256;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    const v = g.createLinearGradient(0, 0, 0, n);
    v.addColorStop(0, '#080b18');
    v.addColorStop(0.5, '#161c36');
    v.addColorStop(1, '#0a0d1c');
    g.fillStyle = v;
    g.fillRect(0, 0, n, n);
    const h = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.36);
    h.addColorStop(0, 'rgba(92,108,160,0.95)');
    h.addColorStop(0.45, 'rgba(58,72,120,0.55)');
    h.addColorStop(1, 'rgba(22,28,54,0)');
    g.fillStyle = h;
    g.fillRect(0, 0, n, n);
    texFond = new THREE.CanvasTexture(c);
    texFond.colorSpace = THREE.SRGBColorSpace;
    matFond = new THREE.MeshBasicMaterial({ map: texFond, fog: false, toneMapped: false });
  }
  return matFond;
}

/**
 * Fond de studio : un grand panneau en dégradé posé DEVANT la planche à dessin de la `TableStudio` (z = −3,5), juste
 * derrière l'établi. Il cache la planche vide et son chevalet ; `centre` = [x, y] (monde) du milieu du halo clair.
 */
export const FondStudio: React.FC<{ centre?: [number, number]; z?: number }> = ({ centre = [0, 2.6], z = -2.62 }) => (
  <mesh position={[centre[0], centre[1], z]} material={fond()} renderOrder={-1}>
    <planeGeometry args={[22, 22]} />
  </mesh>
);

/**
 * Mode essai (réglage des cadrages sans toucher au code) : une image de la composition = un essai.
 *   node out/blocs/wombat/c3/stills.mjs <dossier> <liste.json>
 *   liste.json : [{"nom":"a","f":470,"cam":{"pos":[…],"target":[…],"fov":30},"r":{"lacet":32}}]
 * `f` = image GLOBALE rendue, `cam` = caméra imposée, `r` = réglages numériques du plan. Sans la prop d'entrée
 * `c3.essais` (vidéo finale), rien n'est modifié.
 */
export type EssaiC3 = { f: number; nom?: string; cam?: Cam; r?: Record<string, number> };
export function essaisC3(): EssaiC3[] | null {
  if (typeof window === 'undefined') return null;
  const p = getInputProps() as { c3?: { essais?: EssaiC3[] } } | undefined;
  return p?.c3?.essais ?? null;
}
