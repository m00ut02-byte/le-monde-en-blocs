import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { fbm, hash2 } from '../../kit/noise';
import type { V3 } from '../../kit/camera';
import { CercleSable, PropsCercle } from './CercleSable';
import { R_MAILLE } from './fond/cercle';
import { construireChamp, materiauxSable, nouveauxUniforms } from './fond/sable';
import {
  algues,
  corail,
  geometrieBoites,
  geometrieParticules,
  materiauAlgues,
  materiauBlocs,
  materiauParticules,
  materiauRai,
  materiauSableLoin,
  rocher,
  U_FOND,
} from './fond/elements';

export { LOOK_MER_JOUR, LOOK_MER_NUIT, LOOK_MER_DORE, mixJourNuit } from './fond/looks';

// Fond marin sableux de la vidéo 9 (1 unité = 10 cm) : sable ondulé à grain fin en colonnes (rayon 40), sable lointain,
// rochers et coraux en blocs, algues qui ondulent, particules en suspension, rais de lumière, caustiques.
// Les cercles posés par `cercles` creusent le sable du fond sous eux (uniform) : aucun clignotement.

export type PropsFond = {
  f?: number;
  /** cercles à poser (props de CercleSable) */
  cercles?: PropsCercle[];
  /** 0 = jour → 1 = nuit (caustiques, rais et particules baissent ; le look se règle à part : mixJourNuit) */
  nuit?: number;
  /** force des rais de lumière (défaut 1 − nuit) */
  rais?: number;
  particules?: boolean;
  /** rochers, coraux, algues (défaut oui) */
  decor?: boolean;
};

const R_TERRAIN = 40;
const C_TERRAIN = 0.5;

let geoTerrain: THREE.BufferGeometry | null = null;
function terrain(): THREE.BufferGeometry {
  if (geoTerrain) return geoTerrain;
  const n = Math.ceil((R_TERRAIN * 2) / C_TERRAIN);
  const x0 = -(n * C_TERRAIN) / 2;
  geoTerrain = construireChamp({
    x0,
    z0: x0,
    nx: n,
    nz: n,
    c: C_TERRAIN,
    parTuile: 1,
    tuiles: ['sableFin', 'sableFinB', 'sableFinB'],
    pied: -0.5,
    tousMurs: true,
    graine: 3,
    col: (i, j) => {
      const x = x0 + (i + 0.5) * C_TERRAIN, z = x0 + (j + 0.5) * C_TERRAIN;
      const r = Math.hypot(x, z);
      if (r > R_TERRAIN) return null;
      // rides de sable (≈ 35 cm), un peu tordues, qui s'éteignent au bord du champ
      const w = fbm(x * 0.05, z * 0.05, 5, 3);
      const fade = 1 - Math.min(1, Math.max(0, (r - R_TERRAIN + 6) / 6));
      const h = (0.07 * Math.sin(x * 1.75 + z * 0.35 + w * 7) + 0.03 * (fbm(x * 0.12, z * 0.12, 8, 2) - 0.5)) * fade;
      const hq = Math.round(h / 0.012) * 0.012;
      const t = 0.95 + 0.06 * hash2(i >> 1, j >> 1, 4) + 0.04 * (w - 0.5);
      return { hF: hq, ordre: -1, genre: 0, hB: hq, teinte: t };
    },
  });
  return geoTerrain;
}

type Pose = { geo: THREE.BufferGeometry; at: V3; yaw: number; r: number; algue: boolean };
let poses: Pose[] | null = null;
function elements(): Pose[] {
  if (poses) return poses;
  const l: Pose[] = [];
  const place = (k: number, rmin: number, rmax: number, s: number) => {
    const a = hash2(k, 0, s) * Math.PI * 2, r = rmin + (rmax - rmin) * Math.sqrt(hash2(k, 1, s));
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  };
  for (let k = 0; k < 26; k++) {
    const [x, z] = place(k, 13, 38, 31);
    const t = 1.2 + 3 * hash2(k, 2, 31) ** 2;
    l.push({ geo: geometrieBoites(rocher(k, t), -0.15), at: [x, 0, z], yaw: hash2(k, 3, 31) * 360, r: t, algue: false });
  }
  for (let k = 0; k < 18; k++) {
    const [x, z] = place(k, 12.5, 32, 41);
    const t = 1 + 1.4 * hash2(k, 2, 41);
    l.push({ geo: geometrieBoites(corail(k, t), 0), at: [x, 0, z], yaw: hash2(k, 3, 41) * 360, r: t, algue: false });
  }
  for (let k = 0; k < 28; k++) {
    const [x, z] = place(k, 12.5, 36, 51);
    const t = 1 + 1.2 * hash2(k, 2, 51);
    l.push({ geo: geometrieBoites(algues(k, t), 0, k * 1.7), at: [x, 0, z], yaw: 0, r: t, algue: true });
  }
  // silhouettes lointaines (la brume les dessine en couches)
  for (let k = 0; k < 40; k++) {
    const [x, z] = place(k, 44, 112, 61);
    const t = 8 + 22 * hash2(k, 2, 61);
    l.push({ geo: geometrieBoites(rocher(k + 100, t), -0.15), at: [x, -0.2, z], yaw: hash2(k, 3, 61) * 360, r: t * 0.6, algue: false });
  }
  poses = l;
  return l;
}

const RAIS: { at: V3; w: number; a: number; incl: number }[] = Array.from({ length: 9 }, (_, k) => ({
  at: [(hash2(k, 0, 71) - 0.5) * 80, 0, (hash2(k, 1, 71) - 0.5) * 80 - 10] as V3,
  w: 3 + 6 * hash2(k, 2, 71),
  a: hash2(k, 3, 71) * Math.PI,
  incl: 0.25 + 0.1 * hash2(k, 4, 71),
}));
const geoRai = (() => {
  const g = new THREE.PlaneGeometry(1, 80);
  g.translate(0, 40, 0);
  return g;
})();

let geoLoin: THREE.BufferGeometry | null = null;
const anneauLoin = () => (geoLoin ??= new THREE.RingGeometry(R_TERRAIN - 0.6, 900, 64, 1).rotateX(-Math.PI / 2));

export const FondMarin: React.FC<PropsFond> = ({ f, cercles = [], nuit = 0, rais, particules = true, decor = true }) => {
  const cur = useCurrentFrame();
  const fr = f ?? cur;
  const u = useMemo(() => nouveauxUniforms(), []);
  const { mat, ombre } = useMemo(() => {
    const m = materiauxSable(u, 'fond');
    m.mat.color.set('#fff2d8');
    return m;
  }, [u]);
  // sable lointain : percé sous les cercles
  const matLoin = useMemo(() => {
    const m = materiauSableLoin().clone();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTrous = u.uTrous;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vXZ;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform vec4 uTrous[4];\nvarying vec2 vXZ;\nvoid main() {\n for (int i = 0; i < 4; i++) { if (uTrous[i].w > 0.5 && distance(vXZ, uTrous[i].xy) < uTrous[i].z) discard; }');
    };
    m.customProgramCacheKey = () => 'pg-sable-loin';
    return m;
  }, [u]);
  const caust = 1 - nuit * 0.8;
  u.uTemps.value = fr / 30;
  u.uCaust.value = caust;
  u.uProgres.value = 1;
  u.uEfface.value = 0;
  cercles.slice(0, 4).forEach((c, i) => {
    const at = c.at ?? [0, 0, 0];
    u.uTrous.value[i].set(at[0], at[2], (R_MAILLE + 0.1) * (c.echelle ?? 1), 1);
  });
  for (let i = cercles.length; i < 4; i++) u.uTrous.value[i].set(0, 0, 0, 0);
  U_FOND.uTemps.value = fr / 30;
  U_FOND.uLueur.value = rais ?? 1 - nuit * 0.85;
  const mp = materiauParticules();
  mp.opacity = 0.55 - nuit * 0.25;
  const els = decor
    ? elements().filter((e) =>
        cercles.every((c) => {
          const at = c.at ?? [0, 0, 0];
          return Math.hypot(e.at[0] - at[0], e.at[2] - at[2]) > (R_MAILLE + 0.5) * (c.echelle ?? 1) + e.r;
        }),
      )
    : [];
  return (
    <group>
      <mesh geometry={terrain()} material={mat} customDepthMaterial={ombre} receiveShadow castShadow />
      <mesh geometry={anneauLoin()} material={matLoin} position={[0, -0.01, 0]} receiveShadow />
      {cercles.map((c, i) => (
        <CercleSable key={i} caustiques={caust} {...c} f={fr} />
      ))}
      {els.map((e, i) => (
        <mesh key={i} geometry={e.geo} material={e.algue ? materiauAlgues() : materiauBlocs()} position={e.at} rotation={[0, (e.yaw * Math.PI) / 180, 0]} castShadow={!e.algue} receiveShadow />
      ))}
      {particules ? <mesh geometry={geometrieParticules()} material={mp} frustumCulled={false} /> : null}
      {(rais ?? 1 - nuit) > 0.01
        ? RAIS.map((r, i) => (
            <group key={i} position={r.at} rotation={[0, r.a, r.incl]}>
              <mesh geometry={geoRai} material={materiauRai()} scale={[r.w, 1, 1]} />
              <mesh geometry={geoRai} material={materiauRai()} scale={[r.w * 0.7, 1, 1]} rotation={[0, Math.PI / 2, 0]} />
            </group>
          ))
        : null}
    </group>
  );
};
