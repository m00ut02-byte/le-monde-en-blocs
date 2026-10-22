import React from 'react';
import type { V3 } from '../../kit/camera';
import { mat, matPure, cubeUnite, memo, clamp, lerp } from '../../wombat/objets/outils';
import { Fil, rad } from '../../parachute/objets/outils';
import { Panache } from '../../pont/objets/outils';
import { boites, matiereBoites, Boite, PlaqueTexte, h } from './foire/commun';
import { REPERES_FOIRE } from './foire/reperes';
import { Cercueil } from '../objets/index';
import { Truelle } from '../objets/Accessoires';

// Cimetière de Guthrie (S12, 1977) au jour pâle : fosse de 1,2 × 2,4 (long axe Z), le cercueil qui descend
// (`descente`), la bétonnière qui déverse (`beton`), le béton qui monte, bosselé, puis lissé d'un coup de
// truelle (`truelle`) ; stèle « ELMER McCURDY » au nord de la fosse. Un peu drôle, jamais lugubre.
// Notice : src/blocs/notices/foire-mccurdy.md

export type PropsCimetiere = {
  f?: number;
  /** 0 = cercueil sur les sangles au ras du sol, 1 = au fond de la fosse */
  descente?: number;
  /** 0…1 : la bétonnière bascule et déverse ; le béton monte du fond jusqu'au ras du sol (bosselé) */
  beton?: number;
  /** 0…1 : un coup de truelle lisse le béton du sud au nord (la truelle est montrée pendant le geste) */
  truelle?: number;
  /** montrer la truelle seule pendant le geste (false si un personnage la tient) */
  truelleSeule?: boolean;
  /** montrer le cercueil (false pour le poser soi-même) */
  cercueil?: boolean;
};

const R = REPERES_FOIRE.cimetiere;
const FX = R.fosse.demiX, FZ = R.fosse.demiZ, FOND = R.fosse.fond;
const HERBES = ['#8a9a6a', '#829462', '#93a272', '#7c8e5c'];

const geoSol = memo(() => {
  const l: Boite[] = [];
  // près de la fosse : dalles de 0,3 (la fosse est alignée sur ce pas)
  for (let x = -3; x < 3 - 1e-6; x += 0.3)
    for (let z = -3; z < 3 - 1e-6; z += 0.3) {
      if (x > -FX - 1e-6 && x < FX - 1e-6 && z > -FZ - 1e-6 && z < FZ - 1e-6) continue;
      const i = Math.round(x / 0.3), j = Math.round(z / 0.3);
      l.push({ a: [x, -0.2, z], b: [x + 0.3, h(i, j, 3) * 0.015, z + 0.3], c: HERBES[Math.floor(h(i, j, 4) * 4)] });
    }
  // au loin : dalles de 1
  for (let x = -16; x < 16; x++)
    for (let z = -18; z < 9; z++) {
      if (x >= -3 && x < 3 && z >= -3 && z < 3) continue;
      l.push({ a: [x, -0.2, z], b: [x + 1, h(x, z, 5) * 0.03, z + 1], c: HERBES[Math.floor(h(x, z, 6) * 4)] });
    }
  // touffes
  for (let i = 0; i < 70; i++) {
    const x = -7 + h(i, 1, 7) * 14, z = -9 + h(i, 2, 7) * 13;
    if (Math.abs(x) < 1.1 && Math.abs(z) < 1.7) continue;
    l.push({ a: [x, 0, z], b: [x + 0.06, 0.1 + h(i, 3, 7) * 0.08, z + 0.06], c: '#6f8452' });
  }
  // parois de la fosse : strates de terre
  const strates: [number, number, string][] = [[-0.3, 0.02, '#6b4d34'], [-1.0, -0.3, '#5a3f2a'], [FOND - 0.1, -1.0, '#4a3322']];
  for (const [y0, y1, c] of strates) {
    l.push({ a: [-FX - 0.3, y0, -FZ - 0.3], b: [-FX, y1, FZ + 0.3], c });
    l.push({ a: [FX, y0, -FZ - 0.3], b: [FX + 0.3, y1, FZ + 0.3], c });
    l.push({ a: [-FX, y0, -FZ - 0.3], b: [FX, y1, -FZ], c });
    l.push({ a: [-FX, y0, FZ], b: [FX, y1, FZ + 0.3], c });
  }
  l.push({ a: [-FX, FOND - 0.1, -FZ], b: [FX, FOND, FZ], c: '#3e2a1c' });
  // tas de terre à l'ouest
  const tas: [number, number, number, number, number][] = [[-2.5, -1.0, -0.95, 1.1, 0.25], [-2.3, -0.75, -1.15, 0.85, 0.5], [-2.05, -0.45, -1.4, 0.5, 0.7]];
  for (const [x0, z0, x1, z1, y] of tas) l.push({ a: [x0, 0, z0], b: [x1, y, z1], c: y > 0.6 ? '#7a5a3c' : '#6b4d34' });
  for (let i = 0; i < 8; i++) {
    const x = -2.4 + h(i, 1, 9) * 1.3, z = -0.9 + h(i, 2, 9) * 1.9;
    l.push({ a: [x, 0.2, z], b: [x + 0.14, 0.32 + h(i, 3, 9) * 0.3, z + 0.14], c: '#5e4430' });
  }
  // rails du descendeur (de part et d'autre de la fosse)
  for (const s of [-1, 1]) {
    l.push({ a: [s * 0.78 - 0.07, 0, -1.45], b: [s * 0.78 + 0.07, 0.12, 1.45], c: '#3a6a4a' });
    for (const z of [-1.4, 1.35]) l.push({ a: [s * 0.78 - 0.1, 0, z], b: [s * 0.78 + 0.1, 0.16, z + 0.05], c: '#b8bcc0' });
  }
  // stèle d'Elmer : socle, pierre, haut arrondi en gradins
  const [sx, , sz] = R.stele;
  l.push({ a: [sx - 0.55, 0, sz - 0.22], b: [sx + 0.55, 0.16, sz + 0.2], c: '#9a9a94' });
  l.push({ a: [sx - 0.43, 0.16, sz - 0.1], b: [sx + 0.43, 1.05, sz + 0.06], c: '#b2b2ac' });
  l.push({ a: [sx - 0.33, 1.05, sz - 0.1], b: [sx + 0.33, 1.15, sz + 0.06], c: '#b2b2ac' });
  l.push({ a: [sx - 0.18, 1.15, sz - 0.1], b: [sx + 0.18, 1.21, sz + 0.06], c: '#b2b2ac' });
  // petite croix gravée au-dessus du nom
  l.push({ a: [sx - 0.015, 0.84, sz + 0.06], b: [sx + 0.015, 1.0, sz + 0.064], c: '#5a5a56' });
  l.push({ a: [sx - 0.06, 0.93, sz + 0.06], b: [sx + 0.06, 0.96, sz + 0.064], c: '#5a5a56' });
  // pot de fleurs au pied
  l.push({ a: [sx - 0.8, 0, sz - 0.05], b: [sx - 0.62, 0.16, sz + 0.12], c: '#a85a3a' });
  for (let k = 0; k < 5; k++) l.push({ a: [sx - 0.79 + (k % 3) * 0.05, 0.16, sz - 0.03 + (k >> 1) * 0.04], b: [sx - 0.74 + (k % 3) * 0.05, 0.3 + (k % 2) * 0.06, sz + 0.01 + (k >> 1) * 0.04], c: k % 2 ? '#e8c03a' : '#d8423a' });
  // autres tombes (rondes, croix, obélisques), un peu penchées par le temps
  const tombes: [number, number, number][] = [
    [-2.4, -3.4, 0], [1.6, -3.0, 1], [3.6, -3.8, 0], [-4.4, -2.0, 1], [-0.6, -4.8, 2], [2.8, -5.8, 0], [-3.0, -6.2, 1], [5.0, -2.2, 2], [0.9, -7.4, 1], [-5.6, -4.6, 0], [4.4, -7.8, 0], [-1.6, -8.6, 2],
  ];
  tombes.forEach(([x, z, t], i) => {
    const c = ['#9a9a94', '#8a8c88', '#a6a49c'][i % 3];
    const dy = h(i, 1, 13) * 0.08;
    if (t === 0) {
      l.push({ a: [x - 0.35, 0, z - 0.1], b: [x + 0.35, 0.75 - dy, z + 0.1], c });
      l.push({ a: [x - 0.25, 0.75 - dy, z - 0.1], b: [x + 0.25, 0.85 - dy, z + 0.1], c });
      l.push({ a: [x - 0.3, 0, z + 0.1], b: [x + 0.3, 0.08, z + 1.3], c: '#7e7e78' });
      l.push({ a: [x - 0.36, 0.0, z - 0.11], b: [x - 0.1, 0.18, z + 0.11], c: '#6a7a50' });
    } else if (t === 1) {
      l.push({ a: [x - 0.06, 0, z - 0.06], b: [x + 0.06, 1.0 - dy, z + 0.06], c });
      l.push({ a: [x - 0.26, 0.62 - dy, z - 0.06], b: [x + 0.26, 0.74 - dy, z + 0.06], c });
      l.push({ a: [x - 0.2, 0, z - 0.2], b: [x + 0.2, 0.1, z + 0.2], c: '#7e7e78' });
    } else {
      l.push({ a: [x - 0.25, 0, z - 0.25], b: [x + 0.25, 0.3, z + 0.25], c: '#7e7e78' });
      l.push({ a: [x - 0.14, 0.3, z - 0.14], b: [x + 0.14, 1.4, z + 0.14], c });
      l.push({ a: [x - 0.08, 1.4, z - 0.08], b: [x + 0.08, 1.55, z + 0.08], c });
    }
  });
  // arbre nu (au nord-ouest)
  const [tx, tz] = [-3.4, -4.4];
  l.push({ a: [tx - 0.2, 0, tz - 0.2], b: [tx + 0.2, 2.4, tz + 0.2], c: '#4a3e36' });
  l.push({ a: [tx - 0.3, 0, tz - 0.3], b: [tx + 0.3, 0.3, tz + 0.3], c: '#40362e' });
  const branche = (x: number, y: number, dx: number, dy: number, n: number, ep: number) => {
    for (let k = 0; k < n; k++) {
      const px = x + dx * k, py = y + dy * k;
      l.push({ a: [px - ep, py, tz - ep], b: [px + ep, py + Math.abs(dy) + ep, tz + ep], c: '#4a3e36' });
    }
  };
  branche(tx, 2.2, 0.16, 0.16, 7, 0.08);
  branche(tx, 2.0, -0.17, 0.14, 7, 0.08);
  branche(tx + 0.5, 2.6, -0.08, 0.2, 4, 0.05);
  branche(tx - 0.6, 2.5, 0.06, 0.2, 4, 0.05);
  branche(tx, 2.3, 0.02, 0.22, 6, 0.09);
  branche(tx + 1.1, 3.2, 0.14, 0.06, 4, 0.04);
  branche(tx - 1.1, 3.0, -0.14, 0.08, 4, 0.04);
  // grille de fer au fond
  for (let x = -12; x <= 12; x += 0.5) {
    l.push({ a: [x - 0.03, 0, -10.03], b: [x + 0.03, 1.05, -9.97], c: '#2a2a30' });
    l.push({ a: [x - 0.05, 1.05, -10.05], b: [x + 0.05, 1.13, -9.95], c: '#2a2a30' });
  }
  for (const y of [0.25, 0.9]) l.push({ a: [-12, y, -10.04], b: [12, y + 0.05, -9.96], c: '#2a2a30' });
  return boites(l);
});

/** Corbeau perché sur l'arbre : tourne la tête, sautille. */
const Corbeau: React.FC<{ at: V3; f: number }> = ({ at, f }) => {
  const saut = Math.max(0, Math.sin(f * 0.09)) ** 8 * 0.08;
  const tete = Math.round(Math.sin(f * 0.05) * 2) * 25;
  return (
    <group position={[at[0], at[1] + saut, at[2]]}>
      <mesh geometry={cubeUnite()} material={mat('#1a1a22', { rugosite: 0.5 })} position={[0, 0.1, 0]} scale={[0.14, 0.14, 0.26]} castShadow />
      <mesh geometry={cubeUnite()} material={mat('#1a1a22', { rugosite: 0.5 })} position={[0, 0.1, -0.17]} scale={[0.08, 0.04, 0.12]} castShadow />
      <group position={[0, 0.22, 0.1]} rotation={[0, rad(tete), 0]}>
        <mesh geometry={cubeUnite()} material={mat('#1a1a22', { rugosite: 0.5 })} scale={[0.11, 0.11, 0.11]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#3a3a32')} position={[0, -0.01, 0.08]} scale={[0.04, 0.035, 0.07]} />
        <mesh geometry={cubeUnite()} material={matPure('#ffffff', 1)} position={[0.056, 0.02, 0.02]} scale={[0.01, 0.025, 0.025]} />
        <mesh geometry={cubeUnite()} material={matPure('#ffffff', 1)} position={[-0.056, 0.02, 0.02]} scale={[0.01, 0.025, 0.025]} />
      </group>
      <mesh geometry={cubeUnite()} material={mat('#3a3a32')} position={[0.03, 0.01, 0]} scale={[0.015, 0.05, 0.015]} />
      <mesh geometry={cubeUnite()} material={mat('#3a3a32')} position={[-0.03, 0.01, 0]} scale={[0.015, 0.05, 0.015]} />
    </group>
  );
};

/** Bétonnière à tambour : origine au sol, le tambour bascule vers −X (la fosse) de `bascule` degrés. */
const Betonniere: React.FC<{ at: V3; f: number; bascule: number; tourne: boolean }> = ({ at, f, bascule, tourne }) => {
  const orange = '#e8721e', vert = '#3a7a4a', acier = '#7a8088';
  const rot = tourne ? f * 0.18 : 0;
  const tremble = tourne ? Math.sin(f * 2.1) * 0.006 : 0;
  const B: React.FC<{ p: V3; s: V3; c: string; r?: V3; m?: number }> = ({ p, s, c, r, m }) => (
    <mesh geometry={cubeUnite()} material={mat(c, { rugosite: 0.55, metal: m })} position={p} scale={s} rotation={r ? [rad(r[0]), rad(r[1]), rad(r[2])] : undefined} castShadow receiveShadow />
  );
  const sections: [number, number, number][] = [[0.0, 0.17, 0.21], [0.17, 0.17, 0.29], [0.34, 0.14, 0.24], [0.48, 0.1, 0.16]];
  return (
    <group position={[at[0], at[1] + tremble, at[2]]}>
      {/* châssis, roues, moteur, timon */}
      <B p={[0.05, 0.35, 0]} s={[0.12, 0.7, 0.62]} c={vert} />
      <B p={[0.05, 0.2, -0.36]} s={[0.36, 0.36, 0.08]} c="#2a2a2a" />
      <B p={[0.05, 0.2, 0.36]} s={[0.36, 0.36, 0.08]} c="#2a2a2a" />
      <B p={[0.05, 0.2, -0.4]} s={[0.12, 0.12, 0.02]} c={acier} m={0.6} />
      <B p={[0.05, 0.2, 0.4]} s={[0.12, 0.12, 0.02]} c={acier} m={0.6} />
      <B p={[0.42, 0.42, 0]} s={[0.36, 0.3, 0.36]} c={vert} />
      <B p={[0.42, 0.6, 0]} s={[0.12, 0.08, 0.12]} c="#2a2a2a" />
      <B p={[0.75, 0.55, 0]} s={[0.5, 0.05, 0.05]} c={acier} r={[0, 0, -25]} m={0.6} />
      <B p={[0.42, 0.42, 0.185]} s={[0.2, 0.12, 0.01]} c="#f2d23a" />
      {/* tambour (pivot à y = 0,78) */}
      <group position={[0, 0.78, 0]} rotation={[0, 0, rad(bascule)]}>
        <group rotation={[0, rot, 0]}>
          {sections.map(([y, hh, r], i) => (
            <group key={i}>
              <B p={[0, y + hh / 2, 0]} s={[r * 2, hh, r * 1.2]} c={i === 1 ? '#c85a14' : orange} />
              <B p={[0, y + hh / 2, 0]} s={[r * 1.2, hh, r * 2]} c={i === 1 ? '#c85a14' : orange} />
            </group>
          ))}
          <B p={[0.25, 0.26, 0]} s={[0.06, 0.15, 0.1]} c="#f4f0e0" />
          <B p={[-0.25, 0.26, 0]} s={[0.06, 0.15, 0.1]} c="#f4f0e0" />
          <B p={[0, 0.585, 0]} s={[0.2, 0.03, 0.2]} c="#4a4a48" />
        </group>
      </group>
    </group>
  );
};

export const Cimetiere: React.FC<PropsCimetiere> = ({ f = 0, descente = 0, beton = 0, truelle = 0, truelleSeule = true, cercueil = true }) => {
  const d = clamp(descente);
  const e = d * d * (3 - 2 * d);
  const yb = lerp(R.cercueil.haut[1], R.cercueil.bas[1], e);
  const b = clamp(beton);
  const verse = b > 0.001 && b < 0.999;
  const niveau = lerp(FOND, -0.03, 1 - (1 - b) * (1 - b));
  const bascule = verse ? 25 + 55 * clamp(b * 8) * clamp((1 - b) * 12) : 25;
  const tr = clamp(truelle);
  // le coup de truelle part du sud (z = +1,1) et remonte au nord (z = −1,1)
  const zTr = lerp(FZ - 0.1, -FZ + 0.1, tr);
  const lisseA = (z: number) => (tr <= 0 ? 0 : z > zTr ? 1 : 0);
  const bosses: React.ReactNode[] = [];
  if (b > 0.02) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 8; j++) {
        const x = -FX + 0.15 + i * 0.3, z = -FZ + 0.15 + j * 0.3;
        const lis = tr >= 1 ? 1 : lisseA(z);
        const hb = (0.03 + h(i, j, 17) * 0.07) * (1 - lis);
        if (hb < 0.004) continue;
        bosses.push(<mesh key={i + '-' + j} geometry={cubeUnite()} material={mat(h(i, j, 18) > 0.5 ? '#9c9c97' : '#8e8e8a', { rugosite: 0.9 })} position={[x + (h(i, j, 19) - 0.5) * 0.06, niveau + hb / 2, z]} scale={[0.3, hb, 0.3]} castShadow receiveShadow />);
      }
  }
  const surfaceLisse = tr > 0;
  const zBrillant = tr >= 1 ? -FZ : zTr;
  return (
    <group>
      <mesh geometry={geoSol()} material={matiereBoites()} castShadow receiveShadow />
      <PlaqueTexte texte="ELMER|McCURDY" at={[R.stele[0], 0.56, R.stele[2] + 0.065]} h={0.27} o={{ fond: null, encre: '#3e3e3a', marge: 1 }} />
      <Corbeau at={[-2.35, 3.08, -4.4]} f={f} />
      {/* pelle plantée dans la terre */}
      <group position={[-1.7, 0.6, 0.15]} rotation={[0, 0, rad(-18)]}>
        <mesh geometry={cubeUnite()} material={mat('#9a6a3a')} position={[0, 0.45, 0]} scale={[0.04, 0.9, 0.04]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#9a6a3a')} position={[0, 0.92, 0]} scale={[0.14, 0.04, 0.04]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#7a8088', { metal: 0.6, rugosite: 0.4 })} position={[0, -0.1, 0]} scale={[0.2, 0.26, 0.03]} castShadow />
      </group>
      {/* cercueil et sangles du descendeur */}
      {cercueil ? <Cercueil at={[0, yb, 0]} f={f} /> : null}
      {b < 0.35
        ? [-0.62, 0.62].map((z) => (
            <group key={z}>
              <Fil a={[-0.72, 0.12, z]} b={[-0.39, yb + 0.02, z]} ep={0.04} couleur="#2f6a3a" />
              <Fil a={[-0.39, yb - 0.005, z]} b={[0.39, yb - 0.005, z]} ep={0.04} couleur="#2f6a3a" />
              <Fil a={[0.39, yb + 0.02, z]} b={[0.72, 0.12, z]} ep={0.04} couleur="#2f6a3a" />
            </group>
          ))
        : null}
      {/* béton : bloc qui monte, bosses tant qu'il n'est pas lissé */}
      {b > 0.001 ? (
        <>
          <mesh geometry={cubeUnite()} material={mat('#94948f', { rugosite: 0.9 })} position={[0, (FOND + niveau) / 2, 0]} scale={[2 * FX - 0.004, niveau - FOND, 2 * FZ - 0.004]} receiveShadow />
          {surfaceLisse ? (
            <mesh geometry={cubeUnite()} material={mat('#8c8c88', { rugosite: 0.5, env: 0.3 })} position={[0, niveau + 0.004, (FZ + zBrillant) / 2]} scale={[2 * FX - 0.01, 0.008, FZ - zBrillant]} receiveShadow />
          ) : null}
          {bosses}
        </>
      ) : null}
      {/* coulée : la goulotte, le ruban de béton et les éclaboussures */}
      {verse ? (
        <>
          <mesh geometry={cubeUnite()} material={mat('#8e8e8a', { rugosite: 0.8 })} position={[0.45, (0.8 + niveau) / 2, -0.45]} scale={[0.13, Math.max(0.01, 0.8 - niveau), 0.15]} castShadow />
          <Panache f={f} origine={[0.45, niveau + 0.04, -0.45]} n={14} vie={14} vitesse={[0, 1.4, 0]} disperse={[0.9, 0.5, 0.9]} pesanteur={8} taille={[0.06, 0.03]} couleurs={['#9a9a96', '#86867f']} sol={niveau} graine={3} />
          <Panache f={f} origine={[0.85, 0.85, -0.45]} n={8} vie={10} vitesse={[-0.6, -0.4, 0]} disperse={[0.12, 0.12, 0.1]} pesanteur={5} taille={[0.08, 0.05]} couleurs={['#9a9a96', '#86867f']} graine={5} />
        </>
      ) : null}
      <Betonniere at={R.betonniere} f={f} bascule={bascule} tourne={b < 0.999 || tr < 1} />
      {truelleSeule && tr > 0 && tr < 1 ? (
        <Truelle position={[Math.sin(tr * Math.PI * 3) * 0.25, niveau + 0.29 + Math.sin(tr * Math.PI) * 0.03, zTr + 0.37]} rotation={[0, 180 + Math.sin(tr * Math.PI * 3) * 25, 0]} echelle={2.2} beton={0.6} />
      ) : null}
    </group>
  );
};
