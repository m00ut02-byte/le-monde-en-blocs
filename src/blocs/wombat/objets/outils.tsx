import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { clamp, lerp, memoTex, rad, tourne } from '../../parachute/objets/outils';

// Outils communs aux objets de la vidéo 4 « le wombat et ses cubes » : palettes (brun des cubes, rose du tube),
// matières en cache, textures pixel, petits pavés, cylindres entre deux points, courbes d'animation.
// On réutilise par import les outils de la vidéo 3 (`parachute/objets/outils`, `parachute/decors/interieurs/outils`).

export { clamp, lerp, rad, tourne };

/** Brun chocolat chaud des cubes (et de la « pâte » des schémas : la même matière nette). */
export const BRUN = {
  tons: ['#6e4020', '#683a1c', '#754624', '#62371a'],
  clair: '#8d5a30',
  reflet: '#c08c5a',
  arete: '#83502a',
  sombre: '#4c2a15',
  ombre: '#381f10',
};
/** Rose pâle stylisé du tube (schéma, jamais anatomique). */
export const ROSE = {
  pale: '#f6bcc7',
  clair: '#fbd3da',
  moyen: '#e894a8',
  dur: '#b3657c',
  durSombre: '#8f3856',
  interieur: '#3c1a29',
  allume: '#ff8fae',
};

/** Fondu doux 0 → 1. */
export const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
/** Courbe par clés [u, valeur], fondu doux entre deux clés. */
export function cles(u: number, k: [number, number][]): number {
  if (u <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (u <= k[i][0]) return lerp(k[i - 1][1], k[i][1], lisse((u - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  }
  return k[k.length - 1][1];
}

/** Valeur calculée une seule fois par onglet de rendu. */
export function memo<T>(fabrique: () => T): () => T {
  let v: T | undefined;
  return () => (v === undefined ? (v = fabrique()) : v);
}

// ——— matières ———
type OptionsMat = { rugosite?: number; metal?: number; lueur?: number; couleurLueur?: string; env?: number; map?: THREE.Texture; opacite?: number; dos?: boolean };
const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Matière en cache (couleur unie ou texture pixel teintée). */
export function mat(couleur: string, o: OptionsMat = {}): THREE.MeshStandardMaterial {
  const cle = `${couleur}/${o.rugosite ?? 0.8}/${o.metal ?? 0}/${o.lueur ?? 0}/${o.couleurLueur ?? ''}/${o.env ?? 0.35}/${o.map?.uuid ?? ''}/${o.opacite ?? 1}/${o.dos ? 1 : 0}`;
  let m = mats.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: couleur, map: o.map ?? null, roughness: o.rugosite ?? 0.8, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 0.35 });
    if (o.lueur) {
      m.emissive = new THREE.Color(o.couleurLueur ?? couleur);
      m.emissiveIntensity = o.lueur;
      if (o.map) m.emissiveMap = o.map;
    }
    if ((o.opacite ?? 1) < 1) {
      m.transparent = true;
      m.opacity = o.opacite!;
      m.depthWrite = false;
    }
    if (o.dos) m.side = THREE.BackSide;
    mats.set(cle, m);
  }
  return m;
}
const basiques = new Map<string, THREE.MeshBasicMaterial>();
/** Matière non éclairée (traits de craie, fond sombre d'un tube, éclats). `force` > 1 = elle rayonne dans le halo. */
export function matPure(couleur: string, force = 1): THREE.MeshBasicMaterial {
  const cle = `${couleur}/${force}`;
  let m = basiques.get(cle);
  if (!m) basiques.set(cle, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(force), toneMapped: force <= 1 })));
  return m;
}

/** Mélange deux couleurs '#rrggbb'. */
export function melange(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  return '#' + ca.lerp(cb, clamp(t)).getHexString();
}

// ——— textures pixel ———
/** Grain neutre répétable (gris clair : la couleur vient de la matière), 16 pixels par unité de texture. */
export const texGrain = (graine = 0, force = 0.12) =>
  memoTex(`wgrain:${graine}:${force}`, () => {
    const t = pixelTexture(16, 16, (x, y) => {
      const bloc = hash2(x >> 1, y >> 1, 900 + graine);
      let v = 1 - force * bloc;
      if (hash2(x, y, 901 + graine) > 0.94) v -= force * 0.7;
      if (hash2(x, y, 902 + graine) > 0.96) v = Math.min(1, v + force * 0.5);
      const g = Math.round(clamp(v) * 255).toString(16).padStart(2, '0');
      return `#${g}${g}${g}`;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

/** Texture brune de la pâte (mêmes tons que les cubes), répétable. */
export const texPate = () =>
  memoTex('wpate', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      const k = hash2(x >> 1, y >> 1, 910);
      if (hash2(x, y, 911) > 0.95) return BRUN.sombre;
      if (hash2(x, y, 912) > 0.955) return BRUN.clair;
      return BRUN.tons[Math.min(3, Math.floor(k * 4))];
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

// ——— géométries partagées ———
export const cubeUnite = memo(() => new THREE.BoxGeometry(1, 1, 1));
const cylindres = new Map<string, THREE.BufferGeometry>();
/** Cylindre d'axe Y, rayon 1, hauteur 1 (à mettre à l'échelle), `pans` côtés ; `ouvert` = sans bouchons. */
export function cylindre(pans = 32, ouvert = false): THREE.BufferGeometry {
  const cle = `${pans}/${ouvert}`;
  let g = cylindres.get(cle);
  if (!g) cylindres.set(cle, (g = new THREE.CylinderGeometry(1, 1, 1, pans, 1, ouvert)));
  return g;
}
export const sphere = memo(() => new THREE.SphereGeometry(1, 12, 8));

/** Petit pavé : centre, taille, matière (géométrie partagée). */
export const Bloc: React.FC<{ at: V3; size: V3; m: THREE.Material; rot?: V3; ombre?: boolean }> = ({ at, size, m, rot, ombre = true }) => (
  <mesh geometry={cubeUnite()} material={m} position={at} scale={size} rotation={rot ? [rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ'] : undefined} castShadow={ombre} receiveShadow />
);

const HAUT = new THREE.Vector3(0, 1, 0);
/** Cylindre tendu entre deux points (tube, tige). */
export const Tube: React.FC<{ a: V3; b: V3; rayon: number; m: THREE.Material; pans?: number; ombre?: boolean }> = ({ a, b, rayon, m, pans = 10, ombre = true }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = d.length();
  if (l < 1e-5) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(HAUT, d.multiplyScalar(1 / l));
  return <mesh geometry={cylindre(pans, true)} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q} scale={[rayon, l, rayon]} castShadow={ombre} receiveShadow />;
};

/** Point local d'un objet → point du monde (position, lacet en degrés, échelle). */
export function versMonde(local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 {
  const p = tourne([local[0] * echelle, local[1] * echelle, local[2] * echelle], [0, lacet, 0]);
  return [p[0] + position[0], p[1] + position[1], p[2] + position[2]];
}
