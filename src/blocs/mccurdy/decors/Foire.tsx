import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { mat, matPure, cubeUnite, memo } from '../../wombat/objets/outils';
import { Fil, rad } from '../../parachute/objets/outils';
import { boites, matiereBoites, Boite, Guirlande, AmpouleNue, PlaqueTexte, texTexte, ton, h } from './foire/commun';
import { REPERES_FOIRE } from './foire/reperes';
import { Revolver, Cruche } from '../objets/Accessoires';

// Décor « Foire » de la vidéo 7 : quatre lieux reconnaissables en une seconde pour le montage rapide de S09
// (tente rayée, musée du crime, entrée de train fantôme) et l'atelier de peinture de S10.
// Notice : src/blocs/notices/foire-mccurdy.md

export type LieuFoire = 'tente' | 'musee' | 'entree' | 'atelier';
export type PropsFoire = {
  lieu: LieuFoire;
  /** image (scintillement des ampoules, néons, foule) */
  f?: number;
  /** tente : la foule de dos au premier plan */
  foule?: boolean;
  /** lumières locales (ampoules, néons) : 0 = éteintes, 1 = normal */
  lumieres?: number;
};

const M = (g: () => THREE.BufferGeometry) => memo(g);
const Geo: React.FC<{ g: THREE.BufferGeometry }> = ({ g }) => <mesh geometry={g} material={matiereBoites()} castShadow receiveShadow />;
const B: React.FC<{ at: V3; s: V3; c: string; rot?: V3; lueur?: number; rug?: number; metal?: number; ombre?: boolean }> = ({ at, s, c, rot, lueur, rug, metal, ombre = true }) => (
  <mesh geometry={cubeUnite()} material={mat(c, { lueur, rugosite: rug, metal })} position={at} scale={s} rotation={rot ? [rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ'] : undefined} castShadow={ombre} receiveShadow />
);
const Neon: React.FC<{ at: V3; s: V3; c: string; force?: number }> = ({ at, s, c, force = 2.4 }) => <mesh geometry={cubeUnite()} material={matPure(c, force)} position={at} scale={s} />;

/** Sol de dalles (pas `p`) avec variation de teinte. */
function dalles(l: Boite[], x0: number, x1: number, z0: number, z1: number, p: number, cs: string[], s: number, y = 0, damier = false) {
  for (let x = x0; x < x1 - 1e-6; x += p)
    for (let z = z0; z < z1 - 1e-6; z += p) {
      const i = Math.round(x / p), j = Math.round(z / p);
      const c = damier ? cs[(i + j) & 1] : cs[Math.floor(h(i, j, s) * cs.length)];
      l.push({ a: [x, y - 0.1, z], b: [x + p, y + (damier ? 0 : h(i, j, s + 1) * 0.012), z + p], c: damier ? ton(c, 0.96 + 0.08 * h(i, j, s)) : c });
    }
}

// ═══════════════════════ TENTE ═══════════════════════
const ROUGE = '#c8262e', CREME = '#f3e3bf', OR = '#f2b630';
/** Pan de toile rayée (local : x de −w/2 à w/2, face vers +Z, de y 0 à ht) avec lambrequin à pointes. */
function panRaye(w: number, ht: number): Boite[] {
  const l: Boite[] = [];
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * (w / n);
    const c = i % 2 ? CREME : ROUGE;
    l.push({ a: [x, 0, -0.1], b: [x + w / n, ht, 0], c, lum: 0.96 + 0.06 * h(i, 3, 5) });
    // pli de toile : liseré plus sombre au bord de chaque bande
    l.push({ a: [x, 0, 0], b: [x + 0.04, ht - 0.6, 0.015], c: ton(c, 0.8) });
    // lambrequin : pointes en escalier
    const cl = i % 2 ? OR : ROUGE;
    for (let k = 0; k < 3; k++) {
      const r = (w / n) * (0.5 - k * 0.15);
      const xm = x + w / n / 2;
      l.push({ a: [xm - r, ht - 0.35 - k * 0.16, 0.03], b: [xm + r, ht - 0.35 - (k - 1) * 0.16, 0.08], c: cl });
    }
  }
  l.push({ a: [-w / 2, ht - 0.38, 0.02], b: [w / 2, ht - 0.28, 0.09], c: OR });
  return l;
}
const geoPanFond = M(() => boites(panRaye(7, 4.3)));
const geoPanCote = M(() => boites(panRaye(4.65, 4.3)));
const geoTente = M(() => {
  const l: Boite[] = [];
  dalles(l, -7, 7, -3.5, 7, 0.5, ['#b98c55', '#c49a62', '#a97d48', '#b08450'], 11);
  // estrade : plancher, jupe rouge à galon d'or, marches
  for (let i = 0; i < 7; i++) l.push({ a: [-1.75 + i * 0.5, 0.5, -3.0], b: [-1.25 + i * 0.5, 0.6, -0.8], c: ['#8a5a32', '#7c5030', '#946238'][i % 3] });
  l.push({ a: [-1.75, 0, -0.84], b: [1.75, 0.5, -0.78], c: '#a51e28' });
  for (let i = 0; i < 7; i++) l.push({ a: [-1.7 + i * 0.5, 0.06, -0.78], b: [-1.6 + i * 0.5, 0.4, -0.76], c: '#7a141c' });
  l.push({ a: [-1.78, 0.4, -0.8], b: [1.78, 0.5, -0.74], c: OR });
  l.push({ a: [-1.75, 0, -3.0], b: [-1.7, 0.5, -0.8], c: '#8a1820' });
  l.push({ a: [1.7, 0, -3.0], b: [1.75, 0.5, -0.8], c: '#8a1820' });
  l.push({ a: [-0.55, 0, -0.78], b: [0.55, 0.25, -0.42], c: '#7c5030' });
  l.push({ a: [-0.55, 0.25, -0.78], b: [0.55, 0.27, -0.42], c: OR });
  // mâts
  for (const x of [-2.45, 2.45]) {
    l.push({ a: [x - 0.08, 0, -2.75], b: [x + 0.08, 5.6, -2.59], c: '#d8c49a' });
    for (let k = 0; k < 11; k++) l.push({ a: [x - 0.09, 0.3 + k * 0.5, -2.76], b: [x + 0.09, 0.42 + k * 0.5, -2.58], c: ROUGE });
  }
  // bottes de paille de part et d'autre de l'estrade
  for (const [x, z] of [[-2.6, -1.2], [2.55, -1.5], [-3.1, -0.4]] as [number, number][]) {
    l.push({ a: [x - 0.45, 0, z - 0.25], b: [x + 0.45, 0.42, z + 0.25], c: '#d8b45a' });
    l.push({ a: [x - 0.46, 0.14, z - 0.26], b: [x + 0.46, 0.18, z + 0.26], c: '#a0782a' });
  }
  return boites(l);
});
const texToit = memo(() => {
  const t = pixelTexture(32, 4, (x) => (Math.floor(x / 2) % 2 ? CREME : ROUGE));
  return t;
});

/** Spectateur vu de dos (tête, épaules, chapeau), bouge un peu. */
const Spectateur: React.FC<{ at: V3; i: number; f: number; taille: number }> = ({ at, i, f, taille }) => {
  const manteaux = ['#3a3f5a', '#5a3a2a', '#2f4a3a', '#6a2a2a', '#4a4a4a', '#3a2a4a'];
  const cheveux = ['#2a1a10', '#5a3a1a', '#1a1a1a', '#8a6a3a'];
  const c = manteaux[i % manteaux.length];
  const k = taille / 1.75;
  const bob = Math.sin(f * 0.22 + i * 1.9) * 0.02;
  const tourne = Math.sin(f * 0.07 + i * 2.3) * 14;
  const chapeau = i % 3;
  const leve = i === 2 ? Math.max(0, Math.sin(f * 0.12)) : 0;
  return (
    <group position={[at[0], at[1] + bob, at[2]]} scale={k}>
      <B at={[0, 0.42, 0]} s={[0.36, 0.84, 0.22]} c="#2a2624" />
      <B at={[0, 1.15, 0]} s={[0.5, 0.66, 0.3]} c={c} />
      <B at={[0, 1.5, 0]} s={[0.54, 0.1, 0.32]} c={ton(c, 0.85)} />
      <B at={[-0.3, 1.1 + leve * 0.3, 0]} s={[0.12, 0.56, 0.14]} c={c} rot={[0, 0, -leve * 150]} />
      <B at={[0.3, 1.1, 0]} s={[0.12, 0.56, 0.14]} c={c} />
      <group position={[0, 1.7, 0]} rotation={[0, rad(tourne), 0]}>
        <B at={[0, 0, 0]} s={[0.3, 0.32, 0.3]} c={cheveux[i % cheveux.length]} />
        <B at={[0, -0.06, -0.12]} s={[0.26, 0.2, 0.08]} c="#d9a07a" />
        {chapeau === 0 ? (
          <>
            <B at={[0, 0.17, 0]} s={[0.46, 0.04, 0.46]} c="#e2c47a" />
            <B at={[0, 0.25, 0]} s={[0.3, 0.13, 0.3]} c="#e2c47a" />
            <B at={[0, 0.21, 0]} s={[0.31, 0.04, 0.31]} c="#2a2a4a" />
          </>
        ) : chapeau === 1 ? (
          <B at={[0, 0.2, 0]} s={[0.34, 0.12, 0.34]} c="#4a3a5a" />
        ) : (
          <>
            <B at={[0, 0.18, 0]} s={[0.5, 0.05, 0.5]} c="#7a3a4a" />
            <B at={[0.12, 0.26, 0.05]} s={[0.1, 0.1, 0.1]} c="#f2d36a" />
          </>
        )}
      </group>
    </group>
  );
};

const FOULE: [number, number, number][] = [
  [-2.1, 1.4, 1.7], [-1.35, 1.8, 1.64], [-0.8, 1.3, 1.6], [0.85, 1.5, 1.74], [1.55, 1.3, 1.62], [2.25, 1.8, 1.7],
  [-1.85, 2.4, 1.75], [1.85, 2.4, 1.68], [-2.85, 2.1, 1.7], [2.9, 2.0, 1.72],
];

const Tente: React.FC<{ f: number; foule: boolean; L: number }> = ({ f, foule, L }) => {
  const { t, ratio } = texTexte('LE BANDIT', { fond: '#b8161e', encre: '#ffd23a', contour: '#5a1010', marge: 3 });
  const hb = 0.62, wb = hb * ratio, yb = 3.3, zb = -3.0;
  // ampoules du cadre de la bannière (chenillard)
  const cadre: React.ReactNode[] = [];
  const nX = 13, nY = 4;
  const pts: V3[] = [];
  for (let i = 0; i <= nX; i++) pts.push([-wb / 2 - 0.12 + (i / nX) * (wb + 0.24), yb + hb / 2 + 0.12, zb + 0.06]);
  for (let i = 1; i < nY; i++) pts.push([wb / 2 + 0.12, yb + hb / 2 + 0.12 - (i / nY) * (hb + 0.24), zb + 0.06]);
  for (let i = nX; i >= 0; i--) pts.push([-wb / 2 - 0.12 + (i / nX) * (wb + 0.24), yb - hb / 2 - 0.12, zb + 0.06]);
  for (let i = nY - 1; i > 0; i--) pts.push([-wb / 2 - 0.12, yb + hb / 2 + 0.12 - (i / nY) * (hb + 0.24), zb + 0.06]);
  pts.forEach((p, i) => {
    const on = Math.floor(f * 0.35 + i) % 3 !== 0;
    cadre.push(<mesh key={i} geometry={cubeUnite()} material={matPure(on ? '#fff0b8' : '#8a6a3a', on ? 2.6 * L + 0.4 : 0.7)} position={p} scale={0.07} />);
  });
  return (
    <group>
      <Geo g={geoTente()} />
      <group position={[0, 0, -3.2]}>
        <Geo g={geoPanFond()} />
      </group>
      <group position={[-4.5, 0, -1.1]} rotation={[0, rad(64.5), 0]}>
        <Geo g={geoPanCote()} />
      </group>
      <group position={[4.5, 0, -1.1]} rotation={[0, rad(-64.5), 0]}>
        <Geo g={geoPanCote()} />
      </group>
      <mesh position={[0, 4.3 + 1.6, -0.9]} material={mat('#ffffff', { map: texToit(), rugosite: 0.95, dos: true })}>
        <coneGeometry args={[6.4, 3.2, 16, 1, true]} />
      </mesh>
      {/* bannière « LE BANDIT » */}
      <B at={[0, yb, zb - 0.02]} s={[wb + 0.4, hb + 0.4, 0.06]} c="#5a2a14" />
      <mesh position={[0, yb, zb + 0.015]} material={mat('#ffffff', { map: t, rugosite: 0.8, lueur: 0.25 })} scale={[wb, hb, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      {cadre}
      {/* guirlandes */}
      <Guirlande a={[-5.4, 4.0, 0.9]} b={[5.4, 4.0, 0.9]} mou={0.75} n={20} f={f} graine={1} force={2.6 * L} />
      <Guirlande a={[-3.5, 4.15, -2.9]} b={[3.5, 4.15, -2.9]} mou={0.3} n={12} f={f} graine={2} force={2.6 * L} />
      <Guirlande a={[-2.45, 5.4, -2.6]} b={[-5.4, 4.0, 2.8]} mou={0.6} n={12} f={f} graine={3} force={2.6 * L} />
      <Guirlande a={[2.45, 5.4, -2.6]} b={[5.4, 4.0, 2.8]} mou={0.6} n={12} f={f} graine={4} force={2.6 * L} />
      <Guirlande a={[-2.45, 5.4, -2.6]} b={[2.45, 5.4, -2.6]} mou={0.5} n={10} f={f} graine={5} force={2.6 * L} />
      {/* lumière : ampoules (chaud) et douche sur l'estrade */}
      <pointLight position={[0, 3.4, 1.2]} color="#ffc27a" intensity={6 * L} distance={11} decay={1.5} />
      <pointLight position={[0, 2.6, -0.4]} color="#ffd9a0" intensity={4 * L} distance={4.5} decay={1.4} />
      <pointLight position={[-3.2, 3.2, -1.5]} color="#ff9a5a" intensity={3 * L} distance={6} decay={1.6} />
      <pointLight position={[3.2, 3.2, -1.5]} color="#ff9a5a" intensity={3 * L} distance={6} decay={1.6} />
      {foule ? FOULE.map(([x, z, t2], i) => <Spectateur key={i} at={[x, 0, z]} i={i} f={f} taille={t2} />) : null}
    </group>
  );
};

// ═══════════════════════ MUSÉE DU CRIME ═══════════════════════
const geoMusee = M(() => {
  const l: Boite[] = [];
  dalles(l, -3.4, 3.4, -2.8, 4.5, 0.5, ['#24222a', '#ddd2b6'], 21, 0, true);
  const mur = (x0: number, x1: number, z0: number, z1: number, axeX: boolean) => {
    const L = axeX ? x1 - x0 : z1 - z0;
    const n = Math.round(L / 0.25);
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? '#2e4c3c' : '#26412f';
      const a0 = (axeX ? x0 : z0) + i * 0.25, a1 = a0 + 0.25;
      l.push(axeX ? { a: [a0, 1.1, z0], b: [a1, 4.2, z1], c } : { a: [x0, 1.1, a0], b: [x1, 4.2, a1], c });
      // lambris : panneaux
      const cb = i % 4 === 0 ? '#3a2214' : '#4e2e1a';
      l.push(axeX ? { a: [a0, 0, z0], b: [a1, 1.1, z1], c: cb } : { a: [x0, 0, a0], b: [x1, 1.1, a1], c: cb });
    }
    l.push(axeX ? { a: [x0, 1.05, z1], b: [x1, 1.16, z1 + 0.05], c: '#6a4026' } : { a: [x1, 1.05, z0], b: [x1 + 0.05, 1.16, z1], c: '#6a4026' });
    l.push(axeX ? { a: [x0, 4.0, z1], b: [x1, 4.2, z1 + 0.08], c: '#c9a040' } : { a: [x1, 4.0, z0], b: [x1 + 0.08, 4.2, z1], c: '#c9a040' });
  };
  mur(-3.4, 3.4, -2.9, -2.8, true);
  mur(-3.5, -3.4, -2.8, 4.5, false);
  // vitrine centrale : socle, fond de velours, montants, corniche
  l.push({ a: [-0.62, 0, -2.62], b: [0.62, 0.3, -1.58], c: '#4a2a16' });
  l.push({ a: [-0.64, 0.26, -2.64], b: [0.64, 0.32, -1.56], c: '#c9a040' });
  l.push({ a: [-0.56, 0.3, -2.62], b: [0.56, 2.62, -2.56], c: '#7a1622' });
  for (const [x, z] of [[-0.6, -2.6], [0.6, -2.6], [-0.6, -1.6], [0.6, -1.6]] as [number, number][]) l.push({ a: [x - 0.04, 0.3, z - 0.04], b: [x + 0.04, 2.62, z + 0.04], c: '#5a3018' });
  l.push({ a: [-0.68, 2.62, -2.66], b: [0.68, 2.78, -1.54], c: '#4a2a16' });
  l.push({ a: [-0.7, 2.74, -2.68], b: [0.7, 2.8, -1.52], c: '#c9a040' });
  // socles des petites vitrines
  for (const x of [-1.85, 1.85]) {
    l.push({ a: [x - 0.3, 0, -2.3], b: [x + 0.3, 1.0, -1.7], c: '#4a2a16' });
    l.push({ a: [x - 0.33, 0.96, -2.33], b: [x + 0.33, 1.02, -1.67], c: '#c9a040' });
    l.push({ a: [x - 0.3, 1.42, -2.3], b: [x + 0.3, 1.46, -1.7], c: '#4a2a16' });
  }
  // affiches « WANTED » : papier et silhouette
  for (const x of [-1.85, 1.85]) {
    l.push({ a: [x - 0.36, 1.75, -2.8], b: [x + 0.36, 2.75, -2.77], c: '#e8d9b0' });
    l.push({ a: [x - 0.12, 2.02, -2.77], b: [x + 0.12, 2.3, -2.76], c: '#3a2a1a' });
    l.push({ a: [x - 0.22, 1.86, -2.77], b: [x + 0.22, 2.04, -2.76], c: '#3a2a1a' });
    l.push({ a: [x - 0.18, 2.28, -2.77], b: [x + 0.18, 2.33, -2.76], c: '#3a2a1a' });
  }
  return boites(l);
});

const Musee: React.FC<{ f: number; L: number }> = ({ f, L }) => {
  const verre = mat('#cfe8f0', { rugosite: 0.05, metal: 0.1, opacite: 0.14 });
  const { ratio } = texTexte('MUSÉE DU CRIME', { fond: '#7a1218', encre: '#f6e4b2', contour: '#2a0606', cadre: '#c9a040' });
  const hs = 0.6, ws = hs * ratio;
  return (
    <group>
      <Geo g={geoMusee()} />
      <PlaqueTexte texte="MUSÉE DU CRIME" at={[0, 3.42, -2.76]} h={hs} o={{ fond: '#7a1218', encre: '#f6e4b2', contour: '#2a0606', cadre: '#c9a040' }} lueur={0.12} panneau="#c9a040" />
      {/* rampe d'ampoules au-dessus de l'écriteau */}
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} geometry={cubeUnite()} material={matPure('#fff0c0', (Math.floor(f * 0.3 + i) % 4 ? 2.4 : 1.2) * L + 0.3)} position={[-ws / 2 + (i / 10) * ws, 3.42 + hs / 2 + 0.17, -2.7]} scale={0.075} />
      ))}
      <PlaqueTexte texte="HORS-LA-LOI" at={[0, 0.15, -1.575]} h={0.14} o={{ fond: '#c9a040', encre: '#3a2410', marge: 2 }} />
      {/* vitres de la vitrine centrale */}
      <mesh geometry={cubeUnite()} material={verre} position={[0, 1.46, -1.6]} scale={[1.16, 2.3, 0.01]} renderOrder={5} />
      <mesh geometry={cubeUnite()} material={verre} position={[-0.6, 1.46, -2.1]} scale={[0.01, 2.3, 0.96]} renderOrder={5} />
      <mesh geometry={cubeUnite()} material={verre} position={[0.6, 1.46, -2.1]} scale={[0.01, 2.3, 0.96]} renderOrder={5} />
      {/* reflet sur la vitre */}
      <mesh geometry={cubeUnite()} material={mat('#ffffff', { opacite: 0.18, lueur: 0.6 })} position={[0.28, 1.8, -1.59]} scale={[0.08, 1.4, 0.005]} rotation={[0, 0, 0.35]} renderOrder={6} />
      {/* petites vitrines : revolver et cruche */}
      {[-1.85, 1.85].map((x) => (
        <group key={x}>
          <mesh geometry={cubeUnite()} material={verre} position={[x, 1.22, -2.0]} scale={[0.58, 0.4, 0.58]} renderOrder={5} />
          <B at={[x, 1.03, -2.0]} s={[0.5, 0.03, 0.5]} c="#7a1622" />
        </group>
      ))}
      <Revolver position={[-1.85, 1.07, -2.0]} rotation={[0, 30, 90]} echelle={1.2} />
      <Cruche position={[1.85, 1.045, -2.0]} echelle={1.0} />
      <PlaqueTexte texte="WANTED" at={[-1.85, 2.58, -2.765]} h={0.13} o={{ fond: '#e8d9b0', encre: '#3a2a1a', marge: 1 }} />
      <PlaqueTexte texte="WANTED" at={[1.85, 2.58, -2.765]} h={0.13} o={{ fond: '#e8d9b0', encre: '#3a2a1a', marge: 1 }} />
      {/* lampes de tableau */}
      {[-1.85, 1.85].map((x) => (
        <group key={'l' + x}>
          <B at={[x, 2.92, -2.68]} s={[0.4, 0.06, 0.12]} c="#c9a040" metal={0.6} rug={0.4} />
          <mesh geometry={cubeUnite()} material={matPure('#fff0c8', 2 * L + 0.3)} position={[x, 2.88, -2.64]} scale={[0.32, 0.02, 0.04]} />
          <pointLight position={[x, 2.75, -2.4]} color="#ffd8a0" intensity={1.6 * L} distance={2.2} decay={1.5} />
        </group>
      ))}
      {/* poteaux et cordon */}
      {[-0.95, 0.95].map((x) => (
        <group key={'p' + x}>
          <B at={[x, 0.03, -0.95]} s={[0.24, 0.06, 0.24]} c="#c9a040" metal={0.7} rug={0.3} />
          <B at={[x, 0.47, -0.95]} s={[0.06, 0.88, 0.06]} c="#c9a040" metal={0.7} rug={0.3} />
          <B at={[x, 0.93, -0.95]} s={[0.1, 0.1, 0.1]} c="#c9a040" metal={0.7} rug={0.3} />
        </group>
      ))}
      <Fil a={[-0.95, 0.86, -0.95]} b={[0.95, 0.86, -0.95]} mou={0.18 + 0.01 * Math.sin(f * 0.1)} ep={0.05} couleur="#a3141e" troncons={8} />
      <pointLight position={[0, 2.95, -1.3]} color="#ffd29a" intensity={4 * L} distance={4} decay={1.4} />
      <pointLight position={[0, 1.6, 1.8]} color="#ffb070" intensity={2.2 * L} distance={6} decay={1.5} />
      <AmpouleNue at={[0, 3.55, 0.8]} fil={0.6} force={2.6 * L + 0.2} />
    </group>
  );
};

// ═══════════════════════ ENTRÉE DU TRAIN FANTÔME ═══════════════════════
const VERT = '#46b23c', VERT_F = '#2e8a2a';
/** Tête de monstre : x de −1.2 à 2.2 (centre 0.5), avant à z = −1.3, bouche x −0.5…1.5, y 0.15…2.3. */
const geoEntree = M(() => {
  const l: Boite[] = [];
  dalles(l, -6, 6, -2.4, 8, 0.6, ['#3a3038', '#342a32', '#40343c'], 31);
  // façade violette et tours crénelées
  for (let x = -5.5; x < 5.5; x += 0.5) {
    const c = Math.round(x * 2) % 2 ? '#3d2160' : '#371c58';
    l.push({ a: [x, 0, -2.6], b: [x + 0.5, 5.0, -2.3], c });
  }
  for (const xc of [-4.3, 4.3]) {
    l.push({ a: [xc - 0.9, 0, -2.55], b: [xc + 0.9, 6.0, -2.0], c: '#2b1648' });
    for (let k = 0; k < 4; k++) l.push({ a: [xc - 0.9 + k * 0.5, 6.0, -2.55], b: [xc - 0.65 + k * 0.5, 6.35, -2.0], c: '#2b1648' });
    l.push({ a: [xc - 0.3, 4.0, -2.05], b: [xc + 0.3, 4.8, -1.99], c: '#ffd84a' });
    l.push({ a: [xc - 0.03, 4.0, -1.99], b: [xc + 0.03, 4.8, -1.98], c: '#2b1648' });
  }
  // étoiles et lune peintes
  for (let i = 0; i < 26; i++) {
    const x = -5.2 + h(i, 1, 71) * 10.4, y = 0.6 + h(i, 2, 71) * 4.2;
    if (x > -1.5 && x < 2.6 && y < 4.4) continue;
    l.push({ a: [x, y, -2.3], b: [x + 0.09, y + 0.09, -2.27], c: '#ffe48a' });
  }
  // tête : blocs verts autour de la bouche (jamais de bloc dans la bouche)
  const tete = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    for (let x = x0; x < x1 - 1e-6; x += 0.34)
      for (let y = y0; y < y1 - 1e-6; y += 0.34) {
        const xb = Math.min(x + 0.34, x1), yb = Math.min(y + 0.34, y1);
        const k = h(Math.round(x * 3), Math.round(y * 3), 77);
        l.push({ a: [x, y, z0], b: [xb, yb, z1 + (k > 0.8 ? 0.04 : 0)], c: k > 0.82 ? VERT_F : k < 0.15 ? '#58c44a' : VERT });
      }
  };
  tete(-1.2, -0.5, 0, 2.3, -2.3, -1.3);
  tete(1.5, 2.2, 0, 2.3, -2.3, -1.3);
  tete(-1.2, 2.2, 2.3, 4.1, -2.3, -1.3);
  // lèvres rouges
  l.push({ a: [-0.6, 2.22, -1.3], b: [1.6, 2.36, -1.2], c: '#c02a3a' });
  l.push({ a: [-0.62, 0, -1.3], b: [-0.48, 2.3, -1.2], c: '#c02a3a' });
  l.push({ a: [1.48, 0, -1.3], b: [1.62, 2.3, -1.2], c: '#c02a3a' });
  // dents du haut (pointes) et du bas (sur les côtés, la voie passe au milieu)
  for (let i = 0; i < 5; i++) {
    const x = -0.45 + i * 0.4;
    l.push({ a: [x, 1.98, -1.28], b: [x + 0.3, 2.24, -1.22], c: '#f4f0e0' });
    l.push({ a: [x + 0.08, 1.84, -1.28], b: [x + 0.22, 1.98, -1.22], c: '#f4f0e0' });
  }
  for (const x of [-0.45, 1.15]) {
    l.push({ a: [x, 0.0, -1.28], b: [x + 0.3, 0.32, -1.22], c: '#f4f0e0' });
    l.push({ a: [x + 0.08, 0.32, -1.28], b: [x + 0.22, 0.46, -1.22], c: '#f4f0e0' });
  }
  // cornes
  for (const [x, s] of [[-1.05, -1], [2.05, 1]] as [number, number][]) {
    l.push({ a: [x - 0.18, 4.1, -2.0], b: [x + 0.18, 4.45, -1.6], c: '#f0e2b0' });
    l.push({ a: [x - 0.12 + s * 0.12, 4.45, -1.95], b: [x + 0.12 + s * 0.12, 4.75, -1.65], c: '#f0e2b0' });
    l.push({ a: [x - 0.07 + s * 0.25, 4.75, -1.9], b: [x + 0.07 + s * 0.25, 4.95, -1.7], c: '#f0e2b0' });
  }
  // sourcils violets
  l.push({ a: [-0.85, 3.7, -1.3], b: [0.2, 3.86, -1.18], c: '#6a2a9a' });
  l.push({ a: [0.8, 3.7, -1.3], b: [1.85, 3.86, -1.18], c: '#6a2a9a' });
  // narines
  l.push({ a: [0.25, 2.55, -1.3], b: [0.4, 2.68, -1.26], c: '#1a3a14' });
  l.push({ a: [0.6, 2.55, -1.3], b: [0.75, 2.68, -1.26], c: '#1a3a14' });
  // voie : traverses et rails qui sortent de la bouche
  for (let z = -2.2; z < 8; z += 0.55) l.push({ a: [-0.15, 0, z], b: [1.15, 0.07, z + 0.24], c: '#5a3a24' });
  for (const x of [0.12, 0.88]) l.push({ a: [x - 0.04, 0.07, -2.3], b: [x + 0.04, 0.15, 8], c: '#8a8e96' });
  // caisse-socle d'Elmer
  return boites(l);
});

const Chauve: React.FC<{ at: V3; f: number; i: number }> = ({ at, f, i }) => {
  const bat = Math.sin(f * 0.5 + i * 2) * 25;
  const y = Math.sin(f * 0.11 + i) * 0.06;
  return (
    <group position={[at[0], at[1] + y, at[2]]} rotation={[0, 0, Math.sin(f * 0.08 + i) * 0.2]}>
      <B at={[0, 0, 0]} s={[0.14, 0.16, 0.08]} c="#14101a" />
      <B at={[-0.035, 0.1, 0]} s={[0.03, 0.05, 0.03]} c="#14101a" />
      <B at={[0.035, 0.1, 0]} s={[0.03, 0.05, 0.03]} c="#14101a" />
      {[1, -1].map((s) => (
        <group key={s} position={[s * 0.06, 0.03, 0]} rotation={[0, 0, rad(s * bat)]}>
          <B at={[s * 0.14, 0, 0]} s={[0.26, 0.1, 0.02]} c="#1e1826" />
          <B at={[s * 0.2, -0.07, 0]} s={[0.12, 0.06, 0.02]} c="#1e1826" />
        </group>
      ))}
      <mesh geometry={cubeUnite()} material={matPure('#ff3030', 2)} position={[-0.03, 0.02, 0.045]} scale={0.02} />
      <mesh geometry={cubeUnite()} material={matPure('#ff3030', 2)} position={[0.03, 0.02, 0.045]} scale={0.02} />
      <B at={[0, 0.6, 0]} s={[0.006, 1.1, 0.006]} c="#9a9a9a" ombre={false} />
    </group>
  );
};

const Entree: React.FC<{ f: number; L: number }> = ({ f, L }) => {
  // néon qui grésille : deux états seulement (matières en cache)
  const gresille = h(Math.floor(f / 3), 0, 91) > 0.9 ? 0.45 : 1;
  // pupilles : regardent la caméra, puis à gauche, puis à droite
  const px = Math.sin(f * 0.045) * 0.12, py = Math.cos(f * 0.07) * 0.04;
  const oeil = (x: number) => (
    <group key={x} position={[x, 3.25, -1.25]}>
      <mesh geometry={cubeUnite()} material={matPure('#ffe84a', 1.6 * L + 0.4)} scale={[0.62, 0.5, 0.06]} />
      <B at={[px, py, 0.04]} s={[0.22, 0.26, 0.04]} c="#140c0a" />
      <mesh geometry={cubeUnite()} material={matPure('#ffffff', 2)} position={[px + 0.05, py + 0.06, 0.065]} scale={[0.06, 0.06, 0.01]} />
    </group>
  );
  return (
    <group>
      <Geo g={geoEntree()} />
      {/* gorge noire avec lueur verte au loin */}
      <B at={[0.5, 1.15, -2.1]} s={[2.0, 2.3, 0.4]} c="#07060a" ombre={false} />
      <mesh geometry={cubeUnite()} material={matPure('#2aff5a', 0.5 * L + 0.1)} position={[0.5, 1.0, -2.28]} scale={[0.9, 1.0, 0.02]} />
      {oeil(-0.35)}
      {oeil(1.35)}
      {/* enseigne néon « TRAIN FANTÔME » */}
      <PlaqueTexte texte="TRAIN|FANTÔME" at={[0.5, 5.3, -1.15]} h={1.3} o={{ fond: null, encre: '#8aff6a', contour: '#1a5a1a', marge: 2 }} lueur={2.2 * gresille * L + 0.2} panneau="#1a0f26" bordPanneau={0.12} />
      {/* néons violets en cadre */}
      <Neon at={[0.5, 6.1, -1.08]} s={[3.4, 0.06, 0.06]} c="#c860ff" force={2.6 * L + 0.2} />
      <Neon at={[0.5, 4.5, -1.08]} s={[3.4, 0.06, 0.06]} c="#c860ff" force={2.6 * L + 0.2} />
      <Neon at={[-1.2, 5.3, -1.08]} s={[0.06, 1.66, 0.06]} c="#c860ff" force={2.6 * L + 0.2} />
      <Neon at={[2.2, 5.3, -1.08]} s={[0.06, 1.66, 0.06]} c="#c860ff" force={2.6 * L + 0.2} />
      <Neon at={[-1.38, 2.0, -1.2]} s={[0.06, 4.0, 0.06]} c="#c860ff" force={2.4 * L + 0.2} />
      <Neon at={[2.38, 2.0, -1.2]} s={[0.06, 4.0, 0.06]} c="#c860ff" force={2.4 * L + 0.2} />
      {/* éclairs verts sur les tours */}
      {[-4.3, 4.3].map((x) => (
        <group key={x}>
          {[0, 1, 2, 3, 4].map((k) => (
            <Neon key={k} at={[x + (k % 2 ? 0.18 : -0.18), 1.0 + k * 0.55, -1.96]} s={[0.4, 0.06, 0.04]} c="#7aff5a" force={2.2 * L + 0.2} />
          ))}
        </group>
      ))}
      <Chauve at={[-0.9, 3.0 + 1.2, -0.6]} f={f} i={0} />
      <Chauve at={[2.0, 3.3 + 1.2, -0.4]} f={f} i={1} />
      <Guirlande a={[-5.5, 5.0, -2.0]} b={[-1.4, 4.0, -1.0]} mou={0.35} n={9} f={f} graine={7} force={2.4 * L} />
      <Guirlande a={[2.4, 4.0, -1.0]} b={[5.5, 5.0, -2.0]} mou={0.35} n={9} f={f} graine={8} force={2.4 * L} />
      {/* lumières : violet à gauche, vert à droite, chaud sur Elmer */}
      <pointLight position={[-2.6, 2.4, 0.4]} color="#b060ff" intensity={5 * L} distance={7} decay={1.5} />
      <pointLight position={[3.0, 2.2, 0.4]} color="#60ff70" intensity={4 * L} distance={7} decay={1.5} />
      <pointLight position={[0.5, 4.2, 0.4]} color="#9aff8a" intensity={3 * L} distance={5} decay={1.6} />
      <pointLight position={[-1.5, 2.4, 0.6]} color="#ffc890" intensity={2.6 * L} distance={3.2} decay={1.4} />
    </group>
  );
};

// ═══════════════════════ ATELIER ═══════════════════════
const ORANGE = '#ff7a12';
const geoAtelier = M(() => {
  const l: Boite[] = [];
  // plancher et taches de peinture
  for (let x = -3.6; x < 3.6; x += 0.3) {
    const i = Math.round(x / 0.3);
    l.push({ a: [x, -0.1, -2.6], b: [x + 0.3, 0, 4.5], c: ['#8a6a48', '#7e6040', '#94724e'][((i % 3) + 3) % 3] });
  }
  for (let i = 0; i < 26; i++) {
    const x = -2.6 + h(i, 1, 81) * 5.2, z = -2.2 + h(i, 2, 81) * 4.6, s = 0.05 + h(i, 3, 81) * 0.16;
    const c = [ORANGE, '#3ac24a', '#8a3ad0', '#f2d23a', '#e8e0d0'][Math.floor(h(i, 4, 81) * 5)];
    l.push({ a: [x, 0, z], b: [x + s, 0.008, z + s * 0.8], c });
  }
  // bâche sous Elmer
  l.push({ a: [-0.95, 0, -1.95], b: [0.95, 0.012, -0.35], c: '#e6dcc4' });
  for (let i = 0; i < 9; i++) {
    const x = -0.8 + h(i, 5, 82) * 1.6, z = -1.85 + h(i, 6, 82) * 1.4, s = 0.06 + h(i, 7, 82) * 0.12;
    l.push({ a: [x, 0.012, z], b: [x + s, 0.018, z + s], c: ORANGE });
  }
  // murs de planches
  for (let x = -3.6; x < 3.6; x += 0.4) {
    const i = Math.round(x / 0.4);
    l.push({ a: [x, 0, -2.75], b: [x + 0.4, 3.8, -2.6], c: ['#6e5038', '#64482f', '#76563c'][((i % 3) + 3) % 3] });
  }
  for (let z = -2.6; z < 4; z += 0.4) {
    const i = Math.round(z / 0.4);
    l.push({ a: [-3.75, 0, z], b: [-3.6, 3.8, z + 0.4], c: ['#6e5038', '#64482f', '#76563c'][((i % 3) + 3) % 3] });
  }
  l.push({ a: [-3.6, 3.4, -2.6], b: [3.6, 3.6, -2.4], c: '#4a3220' });
  // grand châssis de décor peint (nuit, lune, chauve-souris) appuyé au mur
  l.push({ a: [-3.3, 0.05, -2.58], b: [-1.15, 2.75, -2.45], c: '#3a2266' });
  l.push({ a: [-3.35, 0.0, -2.6], b: [-1.1, 0.1, -2.42], c: '#8a6a48' });
  l.push({ a: [-2.55, 1.7, -2.45], b: [-1.85, 2.4, -2.43], c: '#f6e08a' });
  l.push({ a: [-2.45, 1.6, -2.45], b: [-1.95, 2.5, -2.43], c: '#f6e08a' });
  l.push({ a: [-2.3, 1.95, -2.43], b: [-2.0, 2.25, -2.42], c: '#e2c46a' });
  l.push({ a: [-3.2, 0.05, -2.45], b: [-1.2, 0.6, -2.43], c: '#24143e' });
  for (let i = 0; i < 4; i++) l.push({ a: [-3.1 + i * 0.5, 0.6, -2.45], b: [-2.85 + i * 0.5, 0.95 + (i % 2) * 0.25, -2.43], c: '#24143e' });
  // étagère et pots de peinture (droite)
  for (const y of [1.25, 2.0]) {
    l.push({ a: [1.2, y - 0.05, -2.6], b: [3.3, y, -2.25], c: '#5a3c24' });
    for (let k = 0; k < 6; k++) {
      const c = [ORANGE, '#3ac24a', '#8a3ad0', '#e8e0d0', '#d8302a', '#f2d23a'][(k + (y > 1.5 ? 3 : 0)) % 6];
      const x = 1.32 + k * 0.32;
      l.push({ a: [x, y, -2.52], b: [x + 0.24, y + 0.3, -2.3], c: '#b8bcc2' });
      l.push({ a: [x, y + 0.08, -2.3], b: [x + 0.24, y + 0.22, -2.29], c });
      l.push({ a: [x + 0.04, y + 0.3, -2.48], b: [x + 0.2, y + 0.31, -2.34], c });
    }
  }
  // établi
  l.push({ a: [1.5, 0.86, -1.6], b: [3.2, 0.96, -0.7], c: '#8a5a32' });
  for (const [x, z] of [[1.56, -1.54], [3.08, -1.54], [1.56, -0.82], [3.08, -0.82]] as [number, number][]) l.push({ a: [x, 0, z], b: [x + 0.08, 0.86, z + 0.08], c: '#6a4428' });
  l.push({ a: [1.6, 0.25, -1.5], b: [3.1, 0.3, -0.8], c: '#6a4428' });
  // pinceaux dans un pot sur l'établi, chiffons
  l.push({ a: [2.0, 0.96, -1.3], b: [2.24, 1.22, -1.06], c: '#b8bcc2' });
  for (let k = 0; k < 4; k++) l.push({ a: [2.04 + k * 0.05, 1.22, -1.2], b: [2.07 + k * 0.05, 1.5 + (k % 2) * 0.08, -1.17], c: ['#c08a4a', '#d8b06a'][k % 2] });
  l.push({ a: [2.5, 0.96, -1.2], b: [2.9, 1.0, -0.9], c: '#e85a2a' });
  // échelle (gauche)
  for (const x of [-1.6, -1.15]) l.push({ a: [x, 0, -2.2], b: [x + 0.06, 3.0, -2.12], c: '#a07040' });
  for (let k = 0; k < 9; k++) l.push({ a: [-1.6, 0.3 + k * 0.32, -2.2], b: [-1.09, 0.35 + k * 0.32, -2.12], c: '#a07040' });
  return boites(l);
});

/** Seau de peinture orange fluo, « FLUO » sur le flanc. */
const Seau: React.FC<{ at: V3; f: number }> = ({ at }) => (
  <group position={at}>
    <B at={[0, 0.22, 0]} s={[0.42, 0.44, 0.42]} c="#c8ccd2" metal={0.5} rug={0.4} />
    <mesh geometry={cubeUnite()} material={matPure(ORANGE, 1.25)} position={[0, 0.445, 0]} scale={[0.38, 0.01, 0.38]} />
    <B at={[0.1, 0.3, 0.212]} s={[0.07, 0.28, 0.01]} c={ORANGE} lueur={0.4} />
    <B at={[-0.14, 0.36, 0.212]} s={[0.05, 0.16, 0.01]} c={ORANGE} lueur={0.4} />
    <PlaqueTexte texte="FLUO" at={[0, 0.2, 0.215]} h={0.11} o={{ fond: '#1a1a1a', encre: ORANGE, marge: 2 }} lueur={0.6} />
  </group>
);

const Atelier: React.FC<{ f: number; L: number }> = ({ f, L }) => {
  const bal = Math.sin(f * 0.06) * 0.05;
  return (
    <group>
      <Geo g={geoAtelier()} />
      <Seau at={REPERES_FOIRE.atelier.seau} f={f} />
      {/* lampe d'atelier : abat-jour émaillé et ampoule */}
      <group position={[bal, 0, 0]}>
        <B at={[0, 3.25, -1.0]} s={[0.02, 0.7, 0.02]} c="#2a2420" ombre={false} />
        <B at={[0, 2.88, -1.0]} s={[0.22, 0.08, 0.22]} c="#2f5a48" metal={0.3} rug={0.4} />
        <B at={[0, 2.8, -1.0]} s={[0.42, 0.08, 0.42]} c="#2f5a48" metal={0.3} rug={0.4} ombre={false} />
        <mesh geometry={cubeUnite()} material={matPure('#fff2c8', 3 * L + 0.2)} position={[0, 2.72, -1.0]} scale={0.12} />
        <pointLight position={[0, 2.6, -1.0]} color="#ffd29a" intensity={5 * L} distance={6} decay={1.4} />
      </group>
      <pointLight position={[-2.5, 2.2, 1.5]} color="#8aa8ff" intensity={2 * L} distance={7} decay={1.5} />
      <pointLight position={[0.85, 0.7, -0.2]} color="#ff8a2a" intensity={1.2 * L} distance={1.8} decay={1.6} />
    </group>
  );
};

/** La foire : un seul lieu à la fois (`lieu`), centré sur l'origine. Places et caméras : `REPERES_FOIRE`. */
export const Foire: React.FC<PropsFoire> = ({ lieu, f = 0, foule = true, lumieres = 1 }) => {
  const L = Math.max(0, lumieres);
  if (lieu === 'tente') return <Tente f={f} foule={foule} L={L} />;
  if (lieu === 'musee') return <Musee f={f} L={L} />;
  if (lieu === 'entree') return <Entree f={f} L={L} />;
  return <Atelier f={f} L={L} />;
};
