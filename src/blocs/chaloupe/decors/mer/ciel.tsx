import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { fbm, hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { houle } from '../houle';

// Le CIEL et l'AIR de la mer : lune voilée (reprise de la lune de l'île de nuit, vidéo 6, avec un halo plus large et
// des nuages qui passent devant), bancs de nuages, brume basse en anneaux (méthode des voiles de la Tamise, vidéo 5),
// pluie en traits et impacts. Coordonnées MONDE. Tout est fonction de l'image `f`.

// ——————————————————————————— LUNE VOILÉE ———————————————————————————
let texLune: THREE.CanvasTexture | null = null;
const MERS_LUNE: [number, number][] = [[2, 2], [3, 2], [2, 3], [5, 4], [5, 5], [6, 5], [3, 6], [1, 5], [4, 1]];
function textureRadiale(cle: string, profil: (r: number) => number): THREE.CanvasTexture {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const o = (y * n + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, profil(r))));
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.name = cle;
  return t;
}
const texs: Record<string, THREE.CanvasTexture> = {};
const radiale = (cle: string, profil: (r: number) => number) => (texs[cle] ??= textureRadiale(cle, profil));

/** Nuages effilochés (canevas 256 × 128, bords transparents, répétable en largeur). */
let texNuage: THREE.CanvasTexture | null = null;
function textureNuage(): THREE.CanvasTexture {
  if (texNuage) return texNuage;
  const w = 256, h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // bruit pixel (blocs de 4 px) : nuages « en blocs »
      const px = Math.floor(x / 4), py = Math.floor(y / 4);
      const n = fbm(px / 9, py / 4, 311, 4);
      const v = 1 - Math.abs(py / (h / 4) - 0.5) * 2; // plus dense au milieu de la bande
      const a = Math.max(0, Math.min(1, (n * 0.9 + v * 0.45 - 0.62) * 3.2));
      const o = (y * w + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * a);
    }
  ctx.putImageData(img, 0, 0);
  texNuage = new THREE.CanvasTexture(c);
  texNuage.colorSpace = THREE.SRGBColorSpace;
  texNuage.magFilter = THREE.NearestFilter;
  texNuage.wrapS = THREE.RepeatWrapping;
  return texNuage;
}

const matsCiel = new Map<string, THREE.Material>();
function matCiel<T extends THREE.Material>(cle: string, cree: () => T): T {
  let m = matsCiel.get(cle) as T | undefined;
  if (!m) {
    m = cree();
    matsCiel.set(cle, m);
  }
  return m;
}
const basique = (cle: string, map: THREE.Texture, additif: boolean) =>
  matCiel(cle, () => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending }));

const orienter = (d: V3, D: number) => {
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const n: V3 = [d[0] / l, d[1] / l, d[2] / l];
  return { p: [n[0] * D, n[1] * D, n[2] * D] as V3, rot: new THREE.Euler(Math.asin(n[1]), Math.atan2(-n[0], -n[2]), 0, 'YXZ') };
};

/**
 * Lune voilée dans la direction `dir` : disque pixel, halo froid, voile nuageux qui glisse devant (`voile` 0…1),
 * bancs de nuages dont le bord accroche la lumière. `f` = image (dérive des nuages).
 */
export const LuneVoilee: React.FC<{ dir: V3; f: number; voile?: number; couleur?: string; nuages?: string; nuagesBord?: string; force?: number; disque?: boolean }> = ({
  dir, f, voile = 0.55, couleur = '#dfe8ff', nuages = '#1f2f5a', nuagesBord = '#8ea6dc', force = 1, disque = true,
}) => {
  texLune ??= pixelTexture(9, 9, (x, y) => {
    const r = Math.hypot(x - 4, y - 4);
    if (r > 4.4) return null;
    return MERS_LUNE.some(([a, b]) => a === x && b === y) ? '#b9c3da' : hash2(x, y, 1201) > 0.8 ? '#e3e7f2' : '#f7f6ee';
  });
  const { p, rot } = orienter(dir, 2300);
  const c = new THREE.Color(couleur);
  const halo = basique('halo', radiale('halo', (r) => Math.pow(Math.max(0, 1 - r), 2.2)), true) as THREE.MeshBasicMaterial;
  halo.color.setRGB(c.r * 0.3 * force, c.g * 0.34 * force, c.b * 0.45 * force);
  const coeur = basique('coeur', radiale('coeur', (r) => Math.pow(Math.max(0, 1 - r), 4)), true) as THREE.MeshBasicMaterial;
  coeur.color.setRGB(c.r * 0.55 * force, c.g * 0.58 * force, c.b * 0.68 * force);
  const lune = matCiel('lune', () => new THREE.MeshBasicMaterial({ map: texLune!, transparent: true, fog: false, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  lune.color.setRGB(1.5 * force, 1.48 * force, 1.4 * force);
  // voile nuageux devant la lune : deux couches qui glissent en sens contraires
  const tn = textureNuage();
  const v1 = basique('voile1', tn, false) as THREE.MeshBasicMaterial;
  const v2 = basique('voile2', tn, false) as THREE.MeshBasicMaterial;
  v1.color.set(nuagesBord).lerp(new THREE.Color(nuages), 0.35);
  v2.color.set(nuages);
  v1.opacity = Math.min(1, voile * 0.85);
  v2.opacity = Math.min(1, voile * 0.9);
  const g1 = 280 * Math.sin(f * 0.0021) - 60, g2 = -220 * Math.sin(f * 0.0016 + 1);
  return (
    <group position={p} rotation={rot}>
      <mesh renderOrder={-0.9}>
        <planeGeometry args={[950, 950]} />
        <primitive object={halo} attach="material" />
      </mesh>
      <mesh renderOrder={-0.85}>
        <planeGeometry args={[300, 300]} />
        <primitive object={coeur} attach="material" />
      </mesh>
      {disque ? (
        <mesh renderOrder={-0.8} position={[0, 0, 2]}>
          <planeGeometry args={[150, 150]} />
          <primitive object={lune} attach="material" />
        </mesh>
      ) : null}
      {voile > 0 ? (
        <>
          <mesh renderOrder={-0.7} position={[g1, -30, 6]}>
            <planeGeometry args={[1400, 260]} />
            <primitive object={v1} attach="material" />
          </mesh>
          <mesh renderOrder={-0.65} position={[g2, 120, 8]}>
            <planeGeometry args={[1600, 300]} />
            <primitive object={v2} attach="material" />
          </mesh>
        </>
      ) : null}
    </group>
  );
};

/** Bancs de nuages hauts tout autour (dessous sombre, bord éclairé côté astre). */
const BANCS: { az: number; h: number; L: number; e: number; d: number }[] = Array.from({ length: 16 }, (_, i) => ({
  az: (i / 16) * 360 + hash2(i, 1, 77) * 18,
  h: 9 + hash2(i, 2, 77) * 22,
  L: 900 + hash2(i, 3, 77) * 900,
  e: 160 + hash2(i, 4, 77) * 200,
  d: 2000 + hash2(i, 5, 77) * 300,
}));
export const BancsNuages: React.FC<{ f: number; couleur: string; bord: string; astre: V3; opacite?: number }> = ({ f, couleur, bord, astre, opacite = 0.8 }) => {
  const tn = textureNuage();
  const azAstre = Math.atan2(astre[0], astre[2]);
  return (
    <group>
      {BANCS.map((b, i) => {
        const az = (b.az * Math.PI) / 180 + f * 0.00004 * (i % 2 ? 1 : -1);
        const pres = Math.max(0, Math.cos(az - azAstre));
        const m = basique(`banc${i}`, tn, false) as THREE.MeshBasicMaterial;
        m.color.set(couleur).lerp(new THREE.Color(bord), 0.15 + 0.6 * Math.pow(pres, 3));
        m.opacity = opacite;
        const hy = Math.tan((b.h * Math.PI) / 180) * b.d;
        return (
          <mesh key={i} position={[Math.sin(az) * b.d, hy, Math.cos(az) * b.d]} rotation={[0, az + Math.PI, 0]} renderOrder={-0.95}>
            <planeGeometry args={[b.L, b.e]} />
            <primitive object={m} attach="material" />
          </mesh>
        );
      })}
    </group>
  );
};

// ——————————————————————————— BRUME BASSE EN ANNEAUX ———————————————————————————
let texBrume: THREE.CanvasTexture | null = null;
function textureBrume(): THREE.CanvasTexture {
  if (texBrume) return texBrume;
  const w = 256, h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const yy = 1 - (y + 0.5) / h; // 0 en bas (au ras de l'eau), 1 en haut
      const a = (x / w) * Math.PI * 2;
      const n = 0.5 + 0.5 * (0.6 * Math.sin(a * 3 + 1.3) * Math.cos(a * 5 + yy * 3) + 0.4 * Math.sin(a * 11 + yy * 6 + 2));
      const haut = 0.18 + 0.3 * n;
      const al = Math.exp(-yy / haut) * (0.75 + 0.25 * n) * Math.min(1, (1 - yy) * 4);
      const o = (y * w + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, al)));
    }
  ctx.putImageData(img, 0, 0);
  texBrume = new THREE.CanvasTexture(c);
  texBrume.colorSpace = THREE.SRGBColorSpace;
  texBrume.wrapS = THREE.RepeatWrapping;
  return texBrume;
}
const ANNEAUX: [number, number, number][] = [
  // rayon (m), hauteur (m), opacité de base
  [45, 7, 0.22],
  [85, 11, 0.28],
  [150, 18, 0.34],
  [260, 28, 0.42],
  [480, 48, 0.55],
];
const geosAnneaux = ANNEAUX.map(([r, h]) => {
  const g = new THREE.CylinderGeometry(r, r, h, 96, 1, true);
  g.translate(0, h / 2 - 0.6, 0);
  return g;
});
/** Brume basse : anneaux de voiles autour de `centre` (épais au ras de l'eau, ils s'effacent en montant). `force` 0…1,5. */
export const BrumeMer: React.FC<{ f: number; couleur: string; force?: number; centre?: [number, number]; rayonMin?: number }> = ({ f, couleur, force = 1, centre = [0, 0], rayonMin = 0 }) => {
  if (force <= 0) return null;
  const t = textureBrume();
  return (
    <group position={[centre[0], 0, centre[1]]}>
      {ANNEAUX.map(([r, , a], i) => {
        if (r < rayonMin) return null;
        const m = matCiel(`brume${i}`, () => {
          const tx = t.clone();
          tx.needsUpdate = true;
          tx.repeat.set(3 + i, 1);
          return new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
        }) as THREE.MeshBasicMaterial;
        m.color.set(couleur);
        m.opacity = Math.min(1, a * force);
        if (m.map) m.map.offset.x = f * 0.00012 * (i % 2 ? 1 : -1) + i * 0.17;
        return <mesh key={i} geometry={geosAnneaux[i]} material={m} renderOrder={3 + (ANNEAUX.length - i) * 0.01} />;
      })}
    </group>
  );
};

// ——————————————————————————— PLUIE ———————————————————————————
const N_GOUTTES = 1400;
const N_IMPACTS = 260;
const geoGoutte = new THREE.BoxGeometry(0.009, 0.7, 0.009);
const geoImpact = (() => {
  const g = new THREE.RingGeometry(0.06, 0.11, 10);
  g.rotateX(-Math.PI / 2);
  return g;
})();
const matGoutte = new THREE.MeshBasicMaterial({ color: '#c8d4e6', transparent: true, opacity: 0.45, depthWrite: false, fog: true });
const matImpact = new THREE.MeshBasicMaterial({ color: '#dfe7f2', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const PENTE_PLUIE = new THREE.Euler(0.34, 0, 0.42); // le vent couche la pluie (même pente que la dérive)
/**
 * Pluie en traits dans un volume de ±`rayon` m autour de `centre` (mettre la cible de la caméra), et impacts
 * (petits anneaux) sur la houle. `pluie` 0…1 règle la densité. `force` = celle de la mer (impacts posés sur la houle).
 */
export const Pluie: React.FC<{ f: number; pluie: number; centre?: V3; rayon?: number; force?: number }> = ({ f, pluie, centre = [0, 0, 0], rayon = 18, force = 1 }) => {
  const gouttes = useMemo(() => new THREE.InstancedMesh(geoGoutte, matGoutte, N_GOUTTES), []);
  const impacts = useMemo(() => new THREE.InstancedMesh(geoImpact, matImpact, N_IMPACTS), []);
  if (pluie <= 0) return null;
  const t = f / 30;
  const nG = Math.round(N_GOUTTES * Math.min(1, pluie));
  const H = 16;
  tmpQ.setFromEuler(PENTE_PLUIE);
  for (let i = 0; i < N_GOUTTES; i++) {
    if (i >= nG) {
      tmpM.makeScale(0, 0, 0);
      gouttes.setMatrixAt(i, tmpM);
      continue;
    }
    const x = centre[0] + (hash2(i, 1, 501) * 2 - 1) * rayon;
    const z = centre[2] + (hash2(i, 2, 501) * 2 - 1) * rayon;
    const vit = 11 + hash2(i, 3, 501) * 4;
    const y = H - ((t * vit + hash2(i, 4, 501) * H) % H) - 1;
    tmpP.set(x + (H - y) * 0.45, centre[1] + y, z - (H - y) * 0.35);
    tmpS.set(1, 0.45 + hash2(i, 7, 501) * 1.1, 1);
    tmpM.compose(tmpP, tmpQ, tmpS);
    gouttes.setMatrixAt(i, tmpM);
  }
  gouttes.instanceMatrix.needsUpdate = true;
  const nI = Math.round(N_IMPACTS * 0.3 * Math.min(1, pluie));
  const ident = new THREE.Quaternion();
  for (let i = 0; i < N_IMPACTS; i++) {
    const per = 0.45 + hash2(i, 5, 502) * 0.3;
    const cycle = Math.floor((t + hash2(i, 6, 502) * per) / per);
    const u = ((t + hash2(i, 6, 502) * per) % per) / per;
    if (i >= nI) {
      tmpM.makeScale(0, 0, 0);
      impacts.setMatrixAt(i, tmpM);
      continue;
    }
    const x = centre[0] + (hash2(i, cycle, 503) * 2 - 1) * rayon * 0.8;
    const z = centre[2] + (hash2(i, cycle, 504) * 2 - 1) * rayon * 0.8;
    const s = (0.2 + u * 0.8) * (0.6 + hash2(i, cycle, 505) * 0.8);
    tmpP.set(x, houle(x, z, t, force) + 0.03, z);
    tmpS.set(s * (1 - u * 0.5), 1, s * (1 - u * 0.5));
    tmpM.compose(tmpP, ident, tmpS);
    impacts.setMatrixAt(i, tmpM);
  }
  impacts.instanceMatrix.needsUpdate = true;
  matImpact.opacity = 0.32 * Math.min(1, pluie) * (1 - 0.5);
  matGoutte.opacity = 0.2 * Math.min(1, pluie * 1.4);
  return (
    <group>
      <primitive object={gouttes} frustumCulled={false} renderOrder={5} />
      <primitive object={impacts} frustumCulled={false} renderOrder={4} />
    </group>
  );
};
