import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';

// Outils communs aux décors de la vidéo 6 : petites boîtes fusionnées (fleurs, margelle, nuages) et LE TROU carré.

/** Cotes du trou (contrat) : carré de 3 × 3 centré sur l'origine, margelle de 0,25 de haut. */
export const TROU = { demi: 1.5, margelleLargeur: 0.4, margelleHauteur: 0.25 } as const;

export type Boite = { a: V3; b: V3; c: string; lum?: number };

/** Fusionne des pavés (coins a et b) en UNE géométrie : couleur par sommet, grain 16 px par unité. */
export function boites(liste: Boite[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const coul = new THREE.Color();
  let nv = 0;
  for (const { a, b, c, lum = 1 } of liste) {
    coul.set(c);
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3, v = (d + 2) % 3;
      for (const s of [1, -1]) {
        const coins: [number, number][] = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
        const ombre = lum * (d === 1 ? (s > 0 ? 1 : 0.55) : d === 0 ? 0.84 : 0.74);
        for (const [cu, cv] of coins) {
          const p: V3 = [0, 0, 0];
          p[d] = s > 0 ? b[d] : a[d];
          p[u] = cu ? b[u] : a[u];
          p[v] = cv ? b[v] : a[v];
          pos.push(p[0], p[1], p[2]);
          const n: V3 = [0, 0, 0];
          n[d] = s;
          nor.push(n[0], n[1], n[2]);
          uv.push(p[u] * 2, p[v] * 2);
          col.push(coul.r * ombre, coul.g * ombre, coul.b * ombre);
        }
        idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
        nv += 4;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

let grain: THREE.CanvasTexture | null = null;
let matLit: THREE.MeshStandardMaterial | null = null;
let matNu: THREE.MeshBasicMaterial | null = null;
/** Matière éclairée des boîtes fusionnées (grain pixel + couleur par sommet). */
export function matiereBoites(): THREE.MeshStandardMaterial {
  if (!grain) {
    grain = pixelTexture(8, 8, (x, y) => {
      const g = Math.round(214 + 41 * hash2(x, y, 77)).toString(16).padStart(2, '0');
      return `#${g}${g}${g}`;
    });
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  }
  matLit ??= new THREE.MeshStandardMaterial({ map: grain, vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.2 });
  return matLit;
}
/** Matière non éclairée (nuages lointains), hors brume. */
export function matiereNue(): THREE.MeshBasicMaterial {
  matNu ??= new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  return matNu;
}

const PIERRES = {
  gris: ['#a9adb4', '#8f949c', '#b9bcc2', '#9a9ea6'],
  sable: ['#e8dcb8', '#d6c69c', '#f1e7c8', '#cdbb90'],
};

let matNoir: THREE.MeshBasicMaterial | null = null;

/** Sol lointain en couronne AUTOUR d'un carré de demi-côté `demi` (jamais sous la grille : il se verrait dans le trou). */
export const Couronne: React.FC<{ demi: number; y: number; couleur: string; rugosite?: number }> = ({ demi, y, couleur, rugosite = 1 }) => {
  const L = 3000, m = (L + demi) / 2, l = L - demi;
  const pieces: [number, number, number, number][] = [[0, -m, 2 * L, l], [0, m, 2 * L, l], [-m, 0, l, 2 * demi], [m, 0, l, 2 * demi]];
  return (
    <group>
      {pieces.map(([x, z, w, h], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, y, z]} receiveShadow>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial color={couleur} roughness={rugosite} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * LE TROU : margelle de blocs (0,25 de haut, 0,4 de large, de 1,5 à 1,9 du centre) et puits parfaitement noir.
 * La grille du décor doit être vide dans le carré 3 × 3. Un personnage qui descend dans le puits reste visible
 * (silhouette éclairée sur fond noir) : c'est au chapitre de le faire disparaître (échelle, coupe).
 */
export const Trou: React.FC<{ pierre?: keyof typeof PIERRES }> = ({ pierre = 'gris' }) => {
  const geo = useMemo(() => {
    const pal = PIERRES[pierre];
    const l: Boite[] = [];
    const { demi: d, margelleLargeur: w, margelleHauteur: h } = TROU;
    const e = d + w;
    const pas = (2 * e) / 8;
    for (let k = 0; k < 8; k++) {
      for (const s of [1, -1]) {
        const c = pal[Math.floor(hash2(k, s, 31) * 4)];
        const dh = hash2(k, s, 5) * 0.03;
        l.push({ a: [-e + k * pas, 0, s > 0 ? d : -e], b: [-e + (k + 1) * pas, h + dh, s > 0 ? e : -d], c });
      }
    }
    for (let k = 0; k < 6; k++) {
      for (const s of [1, -1]) {
        const c = pal[Math.floor(hash2(k, s, 47) * 4)];
        const dh = hash2(k, s, 9) * 0.03;
        l.push({ a: [s > 0 ? d : -e, 0, -d + k * 0.5], b: [s > 0 ? e : -d, h + dh, -d + (k + 1) * 0.5], c });
      }
    }
    return boites(l);
  }, [pierre]);
  matNoir ??= new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.BackSide, fog: false });
  return (
    <group>
      <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
      <mesh position={[0, -20.3, 0]} material={matNoir}>
        <boxGeometry args={[2.98, 40, 2.98]} />
      </mesh>
    </group>
  );
};
