import React from 'react';
import * as THREE from 'three';
import { Box, Joint } from '../../../kit/rig';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { CHEMINEES } from './ville';

// CE QUI VIT à Londres (coordonnées INTERNES, z interne = −z du monde, sauf Clapot et Bouee) : les mouettes, le remorqueur et son chaland, les chalands amarrés,
// les bouées, la fumée des usines, le clapot au pied d'une pile. Tout est une fonction pure du numéro d'image f.

// ——————————————————————————— MOUETTES ———————————————————————————
const MOUETTES: { c: V3; r: number; w: number; ph: number }[] = [
  { c: [4, 11.5, 9], r: 5, w: 0.028, ph: 0 },
  { c: [-9, 10.5, 4], r: 4, w: -0.034, ph: 1.7 },
  { c: [10, 14.5, -9], r: 7, w: 0.022, ph: 3.1 },
  { c: [-4, 17, -22], r: 9, w: -0.02, ph: 4.4 },
  { c: [13, 9, 19], r: 5.5, w: 0.03, ph: 5.2 },
  { c: [-14, 13, 15], r: 6, w: 0.025, ph: 2.3 },
  { c: [1, 20, -44], r: 11, w: -0.017, ph: 0.9 },
  { c: [-11, 8.5, -12], r: 4.5, w: 0.031, ph: 3.9 },
];

export const Mouette: React.FC<{ at: V3; lacet: number; battement: number; roulis?: number; taille?: number }> = ({ at, lacet, battement, roulis = 0, taille = 1.5 }) => (
  <Joint at={at} rot={[0, lacet, roulis]} scale={taille}>
    <Box size={[0.2, 0.17, 0.62]} color="#f4f4f0" />
    <Box size={[0.17, 0.17, 0.2]} at={[0, 0.05, 0.4]} color="#ffffff" />
    <Box size={[0.06, 0.05, 0.14]} at={[0, 0.02, 0.56]} color="#e9a13a" />
    <Box size={[0.14, 0.05, 0.2]} at={[0, 0.02, -0.4]} color="#d9dde0" />
    {[1, -1].map((s) => (
      <Joint key={s} at={[s * 0.1, 0.06, 0.02]} rot={[0, 0, s * battement]}>
        <Box size={[0.62, 0.045, 0.3]} at={[s * 0.31, 0, 0]} color="#c9d0d6" />
        <Joint at={[s * 0.62, 0, 0]} rot={[0, 0, s * battement * 0.7]}>
          <Box size={[0.5, 0.04, 0.22]} at={[s * 0.25, 0, -0.02]} color="#b7bfc7" />
          <Box size={[0.16, 0.042, 0.18]} at={[s * 0.52, 0, -0.03]} color="#2d3033" />
        </Joint>
      </Joint>
    ))}
  </Joint>
);

export const Mouettes: React.FC<{ f: number }> = ({ f }) => (
  <>
    {MOUETTES.map((m, i) => {
      const a = m.ph + f * m.w;
      const at: V3 = [m.c[0] + Math.cos(a) * m.r, m.c[1] + Math.sin(a * 1.7 + m.ph) * 0.7, m.c[2] + Math.sin(a) * m.r * 0.6];
      const sens = Math.sign(m.w);
      const dx = -Math.sin(a) * m.r * sens, dz = Math.cos(a) * m.r * 0.6 * sens;
      // elle bat des ailes par bouffées, puis plane
      const bouffee = 0.25 + 0.75 * Math.max(0, Math.sin(f * 0.035 + m.ph * 2));
      return <Mouette key={i} at={at} lacet={(Math.atan2(dx, dz) * 180) / Math.PI} battement={8 + Math.sin(f * 0.6 + m.ph) * 34 * bouffee} roulis={-sens * 14} />;
    })}
  </>
);

// ——————————————————————————— BATEAUX ———————————————————————————
/** chaland de la Tamise : coque sombre, liston rouille, chargement bâché. Origine = centre, à la flottaison ; long de 11 le long de Z. */
export const Chaland: React.FC<{ charge?: 'charbon' | 'bache' | 'caisses' }> = ({ charge = 'bache' }) => (
  <group>
    <Box size={[3.4, 1.0, 11]} at={[0, 0.2, 0]} color="#352c28" />
    <Box size={[3.5, 0.22, 11.1]} at={[0, 0.62, 0]} color="#8a3f2e" />
    <Box size={[2.6, 0.9, 1.0]} at={[0, 0.25, 5.8]} color="#352c28" />
    <Box size={[2.6, 0.9, 1.0]} at={[0, 0.25, -5.8]} color="#352c28" />
    {charge === 'charbon' ? (
      <>
        <Box size={[2.8, 0.5, 8.6]} at={[0, 0.95, 0]} color="#26282b" />
        <Box size={[2.0, 0.45, 6.4]} at={[0.1, 1.4, -0.3]} color="#2d3034" />
        <Box size={[1.1, 0.4, 3.0]} at={[-0.2, 1.8, 0.4]} color="#232528" />
      </>
    ) : charge === 'caisses' ? (
      <>
        {[-3.2, -1.1, 1.0, 3.1].map((z, i) => (
          <Box key={i} size={[1.5 + (i % 2) * 0.5, 1.1 + (i % 3) * 0.3, 1.7]} at={[(i % 2 ? 0.4 : -0.4), 1.25 + (i % 3) * 0.15, z]} color={i % 2 ? '#8a6844' : '#7a5a3a'} />
        ))}
      </>
    ) : (
      <>
        <Box size={[2.9, 0.6, 8.8]} at={[0, 1.0, 0]} color="#4d6257" />
        <Box size={[2.1, 0.4, 8.0]} at={[0, 1.5, 0]} color="#587064" />
        {[-3, 0, 3].map((z) => (
          <Box key={z} size={[2.95, 0.66, 0.1]} at={[0, 1.02, z]} color="#2f3b35" />
        ))}
      </>
    )}
  </group>
);

/** remorqueur : coque noire, timonerie crème, cheminée rouge à bandeau noir. Regarde +Z ; origine à la flottaison. */
export const Remorqueur: React.FC = () => (
  <group>
    <Box size={[2.2, 0.9, 5.2]} at={[0, 0.2, 0]} color="#23292c" />
    <Box size={[1.6, 0.8, 0.9]} at={[0, 0.3, 2.9]} color="#23292c" />
    <Box size={[2.3, 0.16, 5.3]} at={[0, 0.7, 0]} color="#b8322a" />
    <Box size={[1.5, 1.1, 1.8]} at={[0, 1.3, 0.7]} color="#e9e1cc" />
    <Box size={[1.52, 0.4, 1.3]} at={[0, 1.5, 0.98]} color="#2a3640" />
    <Box size={[1.7, 0.14, 2.0]} at={[0, 1.92, 0.7]} color="#6d4a35" />
    <Box size={[0.62, 1.5, 0.62]} at={[0, 1.6, -0.9]} color="#c9281f" />
    <Box size={[0.66, 0.36, 0.66]} at={[0, 2.5, -0.9]} color="#1c1e20" />
    <Box size={[0.1, 1.4, 0.1]} at={[0, 2.6, 1.5]} color="#3a2f2a" />
  </group>
);

const matFumee = new THREE.MeshBasicMaterial({ color: '#c9cdd0', transparent: true, opacity: 0.55, depthWrite: false });
const matFumeeSombre = new THREE.MeshBasicMaterial({ color: '#8f9498', transparent: true, opacity: 0.5, depthWrite: false });
const geoCube = new THREE.BoxGeometry(1, 1, 1);

/** panache de fumée en cubes : part de `at`, monte puis file dans le vent */
export const Fumee: React.FC<{ at: V3; f: number; taille?: number; n?: number; portee?: number; sombre?: boolean; graine?: number }> = ({ at, f, taille = 1, n = 7, portee = 26, sombre, graine = 0 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const u = (((f / 300 + i / n + hash2(graine, 3, 5)) % 1) + 1) % 1;
      const s = taille * (1.2 + u * 4.2) * Math.min(1, u * 8) * Math.min(1, (1 - u) * 3.5);
      const k = hash2(i, graine, 9) - 0.5;
      return (
        <mesh key={i} geometry={geoCube} material={sombre ? matFumeeSombre : matFumee} position={[at[0] + u * u * portee * 0.75 + k * u * 3, at[1] + (u * 0.9 - u * u * 0.35) * portee * 0.5 + s * 0.3, at[2] + u * u * portee * 0.5 + k * 2 * u]} scale={s} rotation={[0, i * 0.7, 0]} renderOrder={4} />
      );
    })}
  </>
);

/** le convoi qui descend le fleuve au nord du pont (il n'atteint jamais le pont pendant la vidéo) */
export const Convoi: React.FC<{ f: number }> = ({ f }) => {
  const z = -74 + f * 0.016, x = 7.5 + Math.sin(f * 0.004) * 0.6;
  const tangage = Math.sin(f * 0.05) * 1.2;
  return (
    <group>
      <Joint at={[x, Math.sin(f * 0.06) * 0.05, z]} rot={[tangage, 0, Math.sin(f * 0.043) * 1.5]}>
        <Remorqueur />
      </Joint>
      <Fumee at={[x, 3.0, z - 0.9]} f={f * 2.2} taille={0.34} n={6} portee={9} sombre graine={3} />
      <Box size={[0.06, 0.06, 4.2]} at={[x, 0.75, z - 4.7]} color="#3a2f2a" />
      <Joint at={[x + Math.sin(f * 0.004 - 0.6) * 0.5, Math.sin(f * 0.05 + 1) * 0.05, z - 12.6]} rot={[Math.sin(f * 0.04 + 2) * 0.6, 0, Math.sin(f * 0.035) * 1.0]}>
        <Chaland charge="charbon" />
      </Joint>
    </group>
  );
};

/** chalands amarrés le long des quais (ils bougent à peine) */
export const Amarres: React.FC<{ f: number }> = ({ f }) => (
  <>
    {([[17.6, 13, 'bache'], [17.6, 26.5, 'caisses'], [-17.6, -22, 'charbon'], [17.5, -34, 'bache'], [-17.6, 52, 'caisses']] as [number, number, 'bache' | 'caisses' | 'charbon'][]).map(([x, z, ch], i) => (
      <Joint key={i} at={[x, Math.sin(f * 0.045 + i * 1.9) * 0.04 - 0.05, z]} rot={[Math.sin(f * 0.035 + i) * 0.5, 0, Math.sin(f * 0.04 + i * 2.3) * 0.9]}>
        <Chaland charge={ch} />
      </Joint>
    ))}
  </>
);

/** bouée conique (rouge par défaut) qui danse sur l'eau */
export const Bouee: React.FC<{ at: V3; f: number; couleur?: string; graine?: number; taille?: number }> = ({ at, f, couleur = '#c9281f', graine = 0, taille = 1 }) => (
  <Joint at={[at[0], at[1] + Math.sin(f * 0.09 + graine) * 0.07, at[2]]} rot={[Math.sin(f * 0.07 + graine * 2) * 9, 0, Math.sin(f * 0.083 + graine) * 11]} scale={taille}>
    <Box size={[1.0, 0.5, 1.0]} at={[0, 0.12, 0]} color={couleur} />
    <Box size={[0.72, 0.5, 0.72]} at={[0, 0.6, 0]} color={couleur} />
    <Box size={[0.44, 0.5, 0.44]} at={[0, 1.1, 0]} color="#efe9da" />
    <Box size={[0.2, 0.4, 0.2]} at={[0, 1.55, 0]} color={couleur} />
    <Box size={[0.08, 0.5, 0.08]} at={[0, 2.0, 0]} color="#23292c" />
  </Joint>
);

/** bois flottés : planches et caissettes qui dérivent lentement au fil de l'eau (premiers plans au ras de l'eau) */
const EPAVES: [number, number, number][] = [[-12.4, 7.4, 0], [-9.2, 9.6, 1], [-6.0, 6.2, 2], [-15.5, 11.5, 3], [2.5, 9.0, 4], [9.0, 12.5, 5], [-3.0, 15.0, 6], [6.5, -9.0, 7], [-8.0, -14.0, 8], [13.0, 22.0, 9], [-14.0, 24.0, 10], [0.5, 30.0, 11]];
export const Epaves: React.FC<{ f: number }> = ({ f }) => (
  <>
    {EPAVES.map(([x, z, k]) => {
      const r = hash2(k, 3, 55), caisse = k % 4 === 1;
      return (
        <Joint key={k} at={[x + Math.sin(f * 0.006 + k) * 0.5, 0.02 + Math.sin(f * 0.08 + k * 1.7) * 0.035, z - f * 0.004]} rot={[Math.sin(f * 0.07 + k) * 5, k * 47 + f * 0.05, Math.sin(f * 0.06 + k * 2) * 6]}>
          {caisse ? <Box size={[0.5, 0.34, 0.5]} at={[0, 0.02, 0]} color="#8a6844" /> : <Box size={[1.1 + r * 0.8, 0.08, 0.22]} color={k % 2 ? '#7a5a3a' : '#96744c'} />}
          {caisse ? null : <Box size={[0.5 + r * 0.4, 0.07, 0.18]} at={[0.2, 0.01, 0.26]} color="#6b4d30" />}
        </Joint>
      );
    })}
  </>
);

export const Fumees: React.FC<{ f: number }> = ({ f }) => (
  <>
    {CHEMINEES.map((c, i) => (
      <Fumee key={i} at={c} f={f + i * 37} taille={1.1} n={7} portee={30} graine={i} />
    ))}
  </>
);

// ——————————————————————————— CLAPOT ———————————————————————————
const matEcume = new THREE.MeshBasicMaterial({ color: '#eef3f1', transparent: true, opacity: 0.9 });

/**
 * Clapot au pied d'une pile (ou de tout rectangle posé dans l'eau) : un liseré de pixels d'écume qui respire,
 * et, avec `bulles` > 0, des bulles qui montent et crèvent (le pont qui s'enfonce d'un cran en S02).
 * `centre` = [x, z] du rectangle, `demi` = ses demi-côtés ; `niveau` = hauteur de l'eau (0 à Londres).
 */
export const Clapot: React.FC<{ centre: [number, number]; demi: [number, number]; f: number; force?: number; bulles?: number; niveau?: number; graine?: number }> = ({ centre, demi, f, force = 1, bulles = 0, niveau = 0, graine = 0 }) => {
  const [cx, cz] = centre, [dx, dz] = demi;
  const peri = 4 * (dx + dz);
  const n = Math.round(peri * 2.2);
  const items: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const r = hash2(i, graine, 61), r2 = hash2(i, graine, 62);
    let p = ((i + r * 0.6) / n) * peri;
    const e = 0.1 + r2 * 0.22 * force;
    let x: number, z: number;
    if (p < 2 * dx) [x, z] = [cx - dx + p, cz + dz + e];
    else if ((p -= 2 * dx) < 2 * dz) [x, z] = [cx + dx + e, cz + dz - p];
    else if ((p -= 2 * dz) < 2 * dx) [x, z] = [cx + dx - p, cz - dz - e];
    else [x, z] = [cx - dx - e, cz - dz + (p - 2 * dx)];
    const vie = Math.sin(f * (0.11 + r * 0.07) + r2 * 40);
    const s = Math.max(0, 0.35 + 0.65 * vie) * (0.1 + 0.12 * r) * Math.min(1.6, force);
    if (s < 0.03) continue;
    items.push(<mesh key={i} geometry={geoCube} material={matEcume} position={[x, niveau + 0.02 + 0.03 * vie, z]} scale={[s * 1.6, 0.05, s * 1.6]} />);
  }
  const nb = Math.round(14 * bulles);
  for (let i = 0; i < nb; i++) {
    const r = hash2(i, graine, 71), r2 = hash2(i, graine, 72), r3 = hash2(i, graine, 73);
    const u = (((f / (16 + r * 14) + r2) % 1) + 1) % 1;
    const cote = r3 > 0.5 ? 1 : -1;
    const x = cx + (r - 0.5) * 2 * (dx + 0.5), z = cz + cote * (dz + 0.25 + r2 * 0.5);
    const s = (0.1 + 0.12 * r3) * (u < 0.8 ? 1 : 1 + (u - 0.8) * 4) * (u > 0.96 ? 0 : 1);
    items.push(<mesh key={`b${i}`} geometry={geoCube} material={matEcume} position={[x, niveau + 0.04 + Math.sin(u * Math.PI) * 0.22 * bulles, z]} scale={s} />);
  }
  return <>{items}</>;
};

