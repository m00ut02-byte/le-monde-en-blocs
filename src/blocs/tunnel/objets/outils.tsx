import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';

// Outils de la brique « terre » (vidéo 6) : on réutilise par import ceux du pont (matières en cache, pavés,
// pop élastique, panache), et on ajoute les halos (lutins additifs) et un ciel d'étoiles dense pour les
// caméras lointaines à champ étroit (les étoiles de `geo/` sont trop clairsemées à 18° de champ).

export { BlocC, G, Panache, clamp, cles, cubeUnite, lerp, lisse, mat, matPure, memo, pop, vibre, ton } from '../../pont/objets/outils';

const textures = new Map<string, THREE.Texture>();
function texHalo(anneau: boolean): THREE.Texture {
  const cle = anneau ? 'anneau' : 'plein';
  let t = textures.get(cle);
  if (!t) {
    const N = 128;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
    if (anneau) {
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.56, 'rgba(255,255,255,0)');
      g.addColorStop(0.66, 'rgba(255,255,255,1)');
      g.addColorStop(0.8, 'rgba(255,255,255,0.3)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.28, 'rgba(255,255,255,0.5)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.14)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, N, N);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    textures.set(cle, t);
  }
  return t;
}

const halos = new Map<string, THREE.SpriteMaterial>();
function matHalo(couleur: string, opacite: number, anneau: boolean, profondeur: boolean, fond: boolean): THREE.SpriteMaterial {
  const cle = `${couleur}/${opacite}/${anneau}/${profondeur}/${fond}`;
  let m = halos.get(cle);
  if (!m) {
    m = new THREE.SpriteMaterial({ map: texHalo(anneau), color: couleur, transparent: !fond, opacity: opacite, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: profondeur && !fond, fog: false, toneMapped: false });
    halos.set(cle, m);
  }
  return m;
}

/**
 * Halo lumineux toujours face à la caméra (additif). `anneau` : couronne (le cercle clair est à 0,66 du rayon
 * du lutin : pour entourer une boule de rayon r, `taille` ≈ 3,1 r). `profondeur` false = passe devant tout ; `fond` = dessiné derrière tous les objets (halo autour d'une boule).
 */
export const Halo: React.FC<{ at: V3; taille: number; couleur?: string; opacite?: number; anneau?: boolean; profondeur?: boolean; ordre?: number; fond?: boolean }> = ({
  at, taille, couleur = '#ffd98a', opacite = 0.6, anneau = false, profondeur = true, ordre = 6, fond = false,
}) => <sprite material={matHalo(couleur, Math.round(opacite * 20) / 20, anneau, profondeur, fond)} position={at} scale={[taille, taille, 1]} renderOrder={fond ? -0.5 : ordre} />;

// ——— matière « rayon X » : non éclairée, dessinée par-dessus tout (tunnels vus à travers le globe) ———
const rayonsX = new Map<string, THREE.MeshBasicMaterial>();
export function matX(couleur: string, force = 1, opacite = 1): THREE.MeshBasicMaterial {
  const cle = `${couleur}/${force}/${opacite}`;
  let m = rayonsX.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(force), toneMapped: false, depthTest: false, depthWrite: false, transparent: true, opacity: opacite, fog: false });
    rayonsX.set(cle, m);
  }
  return m;
}

// ——— ciel d'étoiles dense ———
const ciels = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>();
function geoCiel(n: number, ouverture: number): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const cle = `${n}/${ouverture}`;
  let g = ciels.get(cle);
  if (!g) {
    const cosMin = Math.cos((ouverture * Math.PI) / 180);
    const tas: [number[], number[]][] = [[[], []], [[], []]];
    for (let i = 0; i < n; i++) {
      const c = 1 - hash2(i, 1, 61) * (1 - cosMin), s = Math.sqrt(1 - c * c), a = hash2(i, 2, 62) * Math.PI * 2;
      const b = Math.pow(hash2(i, 3, 63), 2.6), teinte = hash2(i, 4, 64);
      const col = teinte < 0.18 ? [1, 0.82, 0.6] : teinte > 0.8 ? [0.66, 0.8, 1] : [0.95, 0.96, 1];
      const k = 0.3 + b * 1.1;
      const [pos, cols] = tas[b > 0.42 ? 1 : 0];
      pos.push(s * Math.cos(a) * 1500, s * Math.sin(a) * 1500, c * 1500);
      cols.push(col[0] * k, col[1] * k, col[2] * k);
    }
    g = tas.map(([pos, cols]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      return geo;
    }) as [THREE.BufferGeometry, THREE.BufferGeometry];
    ciels.set(cle, g);
  }
  return g;
}
let matsCiel: [THREE.PointsMaterial, THREE.PointsMaterial] | null = null;
const AXE_Z = new THREE.Vector3(0, 0, 1);

/**
 * Ciel d'étoiles dense, à l'infini, dans un cône autour de l'axe de visée (points carrés, façon pixels).
 * À poser dans le Stage avec la caméra du plan. Si la caméra TOURNE pendant le plan, passer un `axe` fixe
 * (direction caméra → sujet) pour que les étoiles ne suivent pas le cadre.
 */
export const CielEtoile: React.FC<{ cam: Cam; axe?: V3; n?: number; ouverture?: number; taille?: number }> = ({ cam, axe, n = 2600, ouverture = 24, taille = 1 }) => {
  const [petites, grosses] = geoCiel(n, ouverture);
  matsCiel ??= [0, 1].map(() => new THREE.PointsMaterial({ vertexColors: true, sizeAttenuation: false, fog: false, depthWrite: false, toneMapped: false })) as [THREE.PointsMaterial, THREE.PointsMaterial];
  matsCiel[0].size = 2.6 * taille;
  matsCiel[1].size = 5 * taille;
  const d = new THREE.Vector3(...(axe ?? [cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]])).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(AXE_Z, d);
  return (
    <group position={cam.pos} quaternion={q}>
      <points geometry={petites} material={matsCiel[0]} renderOrder={-1} frustumCulled={false} />
      <points geometry={grosses} material={matsCiel[1]} renderOrder={-1} frustumCulled={false} />
    </group>
  );
};
