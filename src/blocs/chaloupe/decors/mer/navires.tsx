import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { poseSurHoule } from '../houle';
import { corde, geoPave, matPave, texBandeOcre, texCoqueNoire, texMat, texPont, texToile } from './paves';

// LE TROIS-MÂTS de 1841 (35 m, coque noire à bande ocre et sabords peints, trois mâts de 23 à 30 m, voiles
// gonflées, lanternes allumées, passagers en silhouettes sur le pont) et LE NAVIRE LOINTAIN de l'aube.
// Repère du navire : proue vers +X, flottaison à y = 0, centre de la coque à l'origine.
// Rien n'est reconstruit d'une image à l'autre : les pièces sont décrites une fois (module), seules les
// transformations de groupe bougent (houle, gîte, naufrage, secousse).

type Piece = { size: V3; at: V3; mat: string; tuile?: number; q?: THREE.Quaternion };
const L2 = 17.5; // demi-longueur

/** demi-largeur de la coque à l'abscisse x (m) */
export const demiLargeur = (x: number) => {
  const u = x / L2;
  if (u > 0.15) return Math.max(0.35, 4.5 * (1 - Math.pow((u - 0.15) / 0.85, 1.8)));
  if (u < -0.55) return 4.5 * (1 - 0.42 * Math.pow((-u - 0.55) / 0.45, 2));
  return 4.5;
};
/** hauteur du pont (tonture, gaillard d'arrière surélevé) */
export const hauteurPont = (x: number) => {
  const u = x / L2;
  return 2.6 + 0.9 * u * u + (u < -0.62 ? 1.2 : 0) + (u > 0.75 ? 0.5 : 0);
};

const MATS = [
  { x: 10, h: 26, k: 0.92 },
  { x: 0.5, h: 30, k: 1 },
  { x: -9, h: 23, k: 0.78 },
];
const NIVEAUX = [0.36, 0.6, 0.82];
const VERGUES = [15, 11.5, 8];

const PIECES: Piece[] = (() => {
  const p: Piece[] = [];
  const pas = 1.25;
  for (let x = -L2 + pas / 2; x < L2; x += pas) {
    const w = demiLargeur(x), d = hauteurPont(x);
    const wq = demiLargeur(x + (x > 0 ? pas / 2 : -pas / 2));
    const ww = Math.max(0.3, (w + wq) / 2);
    p.push({ size: [pas, 2.6, ww * 2 * 0.62], at: [x, -1.9, 0], mat: 'noire' });
    p.push({ size: [pas, d + 0.6, ww * 2], at: [x, (d - 0.6) / 2, 0], mat: 'noire' });
    p.push({ size: [pas + 0.01, 0.85, ww * 2 + 0.06], at: [x, d - 1.1, 0], mat: 'ocre', tuile: 0.85 });
    p.push({ size: [pas, 0.12, ww * 2 - 0.5], at: [x, d + 0.06, 0], mat: 'pont' });
    // pavois (garde-corps plein) des deux bords
    for (const s of [-1, 1]) p.push({ size: [pas + 0.02, 1.0, 0.24], at: [x, d + 0.5, s * (ww - 0.12)], mat: 'noire' });
  }
  // tableau arrière et fenêtres de poupe (un bandeau ocre)
  p.push({ size: [0.3, 2.2, demiLargeur(-L2) * 2], at: [-L2 - 0.1, hauteurPont(-L2) - 0.4, 0], mat: 'noire' });
  p.push({ size: [0.32, 0.7, demiLargeur(-L2) * 2 - 0.6], at: [-L2 - 0.12, hauteurPont(-L2) - 0.6, 0], mat: 'ocre', tuile: 0.7 });
  // beaupré
  const db = hauteurPont(L2) + 0.6;
  const bout: V3 = [L2 + 10, db + 3.6, 0];
  const c0 = corde([L2 - 2, db, 0], bout, 0.45);
  p.push({ size: [c0.ep, c0.longueur, c0.ep], at: c0.position, mat: 'mat', q: c0.quaternion, tuile: 2 });
  // mâts, hunes, vergues, cordages
  for (const m of MATS) {
    const d = hauteurPont(m.x);
    p.push({ size: [0.75, m.h * 0.55, 0.75], at: [m.x, d + m.h * 0.275, 0], mat: 'mat', tuile: 2 });
    p.push({ size: [0.45, m.h * 0.5, 0.45], at: [m.x, d + m.h * 0.73, 0], mat: 'mat', tuile: 2 });
    p.push({ size: [2.4, 0.22, 2.6], at: [m.x, d + m.h * 0.5, 0], mat: 'mat' });
    NIVEAUX.forEach((n, i) => p.push({ size: [0.34, 0.34, VERGUES[i] * m.k], at: [m.x, d + m.h * n, 0], mat: 'mat', tuile: 2 }));
    const tete: V3 = [m.x, d + m.h * 0.97, 0];
    // haubans vers les bords, étais vers l'avant et galhaubans vers l'arrière
    for (const s of [-1, 1]) {
      for (const dx of [-1.6, 0, 1.6]) {
        const c = corde([m.x + dx, d + 0.8, s * (demiLargeur(m.x + dx) - 0.1)], [m.x, d + m.h * 0.5, s * 1.1]);
        p.push({ size: [c.ep, c.longueur, c.ep], at: c.position, mat: 'corde', q: c.quaternion });
      }
      const c2 = corde([m.x - 5, hauteurPont(m.x - 5) + 0.8, s * (demiLargeur(m.x - 5) - 0.1)], tete);
      p.push({ size: [c2.ep, c2.longueur, c2.ep], at: c2.position, mat: 'corde', q: c2.quaternion });
    }
  }
  const etais: [V3, V3][] = [
    [[MATS[0].x, hauteurPont(MATS[0].x) + MATS[0].h * 0.97, 0], bout],
    [[MATS[0].x, hauteurPont(MATS[0].x) + MATS[0].h * 0.6, 0], [L2 + 4, db + 1.4, 0]],
    [[MATS[1].x, hauteurPont(MATS[1].x) + MATS[1].h * 0.97, 0], [MATS[0].x, hauteurPont(MATS[0].x) + MATS[0].h * 0.6, 0]],
    [[MATS[2].x, hauteurPont(MATS[2].x) + MATS[2].h * 0.97, 0], [MATS[1].x, hauteurPont(MATS[1].x) + MATS[1].h * 0.6, 0]],
  ];
  for (const [a, b] of etais) {
    const c = corde(a, b);
    p.push({ size: [c.ep, c.longueur, c.ep], at: c.position, mat: 'corde', q: c.quaternion });
  }
  return p;
})();

/** Voile carrée gonflée vers +X : trapèze (largeurs haut / bas), creux `creux` (m). Géométrie en cache. */
const geosVoile = new Map<string, THREE.BufferGeometry>();
function geoVoile(lh: number, lb: number, h: number, creux: number): THREE.BufferGeometry {
  const cle = `${lh}|${lb}|${h}|${creux}`;
  let g = geosVoile.get(cle);
  if (g) return g;
  g = new THREE.PlaneGeometry(1, 1, 8, 6);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getY(i) + 0.5; // u −0,5…0,5 ; v 0 (bas) … 1 (haut)
    const larg = lb + (lh - lb) * v;
    const bombe = creux * (1 - 4 * u * u) * (0.35 + 0.65 * Math.pow(1 - v, 0.7)) * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, v * 1.1 + 0.05)));
    pos.setXYZ(i, bombe, (v - 1) * h, u * larg);
    uv.setXY(i, (u * larg) / 3, (v * h) / 3);
  }
  g.computeVertexNormals();
  geosVoile.set(cle, g);
  return g;
}
/** Foc triangulaire dans le plan XY (de la tête au bout du beaupré). */
function geoFoc(a: V3, b: V3, c: V3): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, a[1] / 3, (b[0] - a[0]) / 3, b[1] / 3, (c[0] - a[0]) / 3, c[1] / 3], 2));
  g.computeVertexNormals();
  return g;
}
const FOCS = [
  geoFoc([MATS[0].x + 0.5, hauteurPont(MATS[0].x) + MATS[0].h * 0.93, 0], [L2 + 9.5, hauteurPont(L2) + 4, 0], [L2 + 0.5, hauteurPont(L2) + 1.6, 0]),
  geoFoc([MATS[0].x + 0.5, hauteurPont(MATS[0].x) + MATS[0].h * 0.58, 0], [L2 + 4, hauteurPont(L2) + 2, 0], [MATS[0].x + 2.5, hauteurPont(MATS[0].x) + 1.4, 0]),
];

function materiaux() {
  return {
    noire: matPave('noire', { map: texCoqueNoire(), roughness: 0.8 }),
    ocre: matPave('ocre', { map: texBandeOcre() }),
    pont: matPave('pont', { map: texPont() }),
    mat: matPave('mat', { map: texMat() }),
    corde: matPave('corde', { color: '#2a2018', roughness: 1 }),
    // toile translucide : en contre-jour, la lune la traverse (lueur froide)
    toile: matPave('toile', { map: texToile(), side: THREE.DoubleSide, roughness: 0.95, emissive: new THREE.Color('#5d6d96'), emissiveIntensity: 0.4 }),
    lanterne: matPave('lanterne', { color: '#2a1a08', emissive: new THREE.Color('#ffb257'), emissiveIntensity: 3.2 }),
  };
}

// passagers en silhouettes sur le pont : [x, côté (−1/1), couleur du vêtement, coiffe]
const SILHOUETTES: [number, number, string, 'chapeau' | 'chale' | 'casquette'][] = [
  [6, 1, '#3b3a44', 'chapeau'], [5.2, 1, '#5a3b34', 'chale'], [4.4, 1, '#2f3a33', 'casquette'], [-2.5, 1, '#4a4038', 'chale'],
  [-3.4, 1, '#33384a', 'chapeau'], [-5.5, 1, '#5b4a3a', 'casquette'], [3.5, -1, '#4b3530', 'chale'], [2.6, -1, '#38404c', 'chapeau'],
  [-1.5, -1, '#47423a', 'casquette'], [-2.4, -1, '#5e3f3a', 'chale'], [-6.2, -1, '#363a40', 'chapeau'], [7.4, -1, '#4a4436', 'casquette'],
];
const Silhouette: React.FC<{ at: V3; vet: string; coiffe: string; f: number; i: number; agite: number }> = ({ at, vet, coiffe, f, i, agite }) => {
  const b = Math.sin(f * 0.08 + i * 1.7) * 0.04 + agite * Math.sin(f * 0.6 + i) * 0.12;
  const peau = matPave('peauSil', { color: '#b88f74', roughness: 0.9 });
  const v = matPave(`vet${vet}`, { color: vet, roughness: 0.95 });
  const c = matPave(`coiffe${coiffe}`, { color: coiffe === 'chale' ? '#7a5a4a' : '#24201c', roughness: 0.95 });
  return (
    <group position={at} rotation={[b, i * 0.9, b * 0.5]}>
      <mesh geometry={geoPave([0.55, 1.2, 0.36])} material={v} position={[0, 0.6, 0]} castShadow />
      <mesh geometry={geoPave([0.44, 0.44, 0.44])} material={peau} position={[0, 1.42, 0]} castShadow />
      {coiffe === 'chapeau' ? <mesh geometry={geoPave([0.6, 0.12, 0.6])} material={c} position={[0, 1.68, 0]} /> : null}
      {coiffe === 'chapeau' ? <mesh geometry={geoPave([0.38, 0.22, 0.38])} material={c} position={[0, 1.8, 0]} /> : null}
      {coiffe === 'casquette' ? <mesh geometry={geoPave([0.5, 0.14, 0.48])} material={c} position={[0.04, 1.69, 0]} /> : null}
      {coiffe === 'chale' ? <mesh geometry={geoPave([0.62, 0.62, 0.5])} material={c} position={[0, 1.38, -0.04]} /> : null}
    </group>
  );
};

/** lanternes du trois-mâts (repère navire) */
export const LANTERNES_TROIS_MATS: V3[] = [
  [-L2 + 0.4, hauteurPont(-L2) + 1.7, 2.6],
  [-L2 + 0.4, hauteurPont(-L2) + 1.7, -2.6],
  [L2 - 1, hauteurPont(L2) + 1.5, 0],
  [MATS[1].x + 0.6, hauteurPont(MATS[1].x) + 3.2, 0.6],
];

const lisse = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type PropsTroisMats = {
  /** image GLOBALE (houle, balancement, éclats) */
  f: number;
  /** position du centre de la coque (y ignoré : la houle le donne) ; défaut REPERES_MER.troisMats.at */
  at?: V3;
  /** cap en degrés (0 = proue vers +X, 90 = vers −Z) */
  lacet?: number;
  /** force de la mer (même valeur que <Mer>) */
  force?: number;
  /** 0 → 1 : gîte (0-0,3), proue qui plonge et poupe levée (0,25-0,85), enfoncement jusqu'à disparaître (1) */
  coule?: number;
  /** 0 → 1 : progression du choc contre la glace (secousse amortie, éclats de bois et de glace à l'étrave) */
  choc?: number;
  /** lanternes allumées (défaut true) ; `lumieres` = vraies lumières ponctuelles (défaut true) */
  lanternes?: boolean;
  lumieres?: boolean;
  /** passagers en silhouettes (défaut true) ; `agitation` 0…1 après le choc */
  passagers?: boolean;
  agitation?: number;
};

export const TroisMats: React.FC<PropsTroisMats> = ({ f, at = [0, 0, -60], lacet = 70, force = 0.55, coule = 0, choc = 0, lanternes = true, lumieres = true, passagers = true, agitation }) => {
  if (coule >= 1) return null;
  const t = f / 30;
  const M = materiaux();
  const pose = poseSurHoule(at[0], at[2], t, force, 35, 9);
  // naufrage
  const gite = 0.34 * lisse(0, 0.3, coule) + 0.08 * lisse(0.5, 1, coule);
  const pique = -0.5 * lisse(0.25, 0.85, coule);
  const enfonce = -2.2 * lisse(0, 0.35, coule) - 62 * Math.pow(lisse(0.35, 1, coule), 1.5);
  // choc : secousse amortie, la mâture fouette vers l'avant
  const sec = choc > 0 && choc < 1 ? Math.sin(choc * 38) * Math.exp(-choc * 4.5) : 0;
  const recul = choc > 0 ? 0.6 * lisse(0, 0.15, choc) : 0;
  const agite = agitation ?? (choc > 0 ? Math.min(1, choc * 3) : 0);
  const rot = (lacet * Math.PI) / 180;
  return (
    <group position={[at[0], pose.y * 0.5 + enfonce, at[2]]} rotation={[0, rot, 0]}>
      <group position={[-recul + sec * 0.15, sec * 0.12, 0]} rotation={[pose.roulis * 0.5 + gite + sec * 0.05, 0, pose.tangage * 0.7 + pique - sec * 0.02]}>
        {PIECES.map((p, i) => (
          <mesh key={i} geometry={geoPave(p.size, p.tuile ?? 2)} material={M[p.mat as keyof typeof M]} position={p.at} quaternion={p.q} castShadow receiveShadow />
        ))}
        {/* voiles (gonflées, la mâture fouette au choc) */}
        {MATS.map((m, im) => {
          const d = hauteurPont(m.x);
          return NIVEAUX.map((n, i) => {
            const haut = d + m.h * n;
            const bas = i === 0 ? d + 3.4 : d + m.h * NIVEAUX[i - 1] + 0.4;
            const lh = VERGUES[i] * m.k * 0.94, lb = (i === 0 ? VERGUES[0] * 1.02 : VERGUES[i - 1]) * m.k * 0.9;
            const creux = (1.3 + 0.25 * Math.sin(f * 0.05 + im + i)) * (1 - 0.6 * lisse(0.3, 0.7, coule));
            return <mesh key={`${im}${i}`} geometry={geoVoile(lh, lb, haut - bas, Math.round(creux * 10) / 10)} material={M.toile} position={[m.x + 0.4, haut - 0.2, 0]} castShadow />;
          });
        })}
        {FOCS.map((g, i) => (
          <mesh key={`foc${i}`} geometry={g} material={M.toile} position={[0, 0, 0.05]} />
        ))}
        {lanternes
          ? LANTERNES_TROIS_MATS.map((l, i) => (
              <group key={`l${i}`} position={l}>
                <mesh geometry={geoPave([0.4, 0.5, 0.4])} material={M.lanterne} />
                {lumieres && i !== 1 ? <pointLight color="#ffb05a" intensity={60 * (0.9 + 0.1 * Math.sin(f * 0.7 + i * 2))} distance={34} decay={2} /> : null}
              </group>
            ))
          : null}
        {passagers
          ? SILHOUETTES.map(([x, s, vet, coiffe], i) => (
              <Silhouette key={`p${i}`} at={[x, hauteurPont(x) + 0.12, s * (demiLargeur(x) - 1.1 - (i % 3) * 0.5)]} vet={vet} coiffe={coiffe} f={f} i={i} agite={agite} />
            ))
          : null}
      </group>
      {choc > 0 && choc < 1 ? <Eclats choc={choc} /> : null}
    </group>
  );
};

/** éclats de bois et de glace jetés depuis l'étrave (repère navire) */
const Eclats: React.FC<{ choc: number }> = ({ choc }) => {
  const bois = matPave('eclatBois', { color: '#6b4a2c' });
  const glace = matPave('eclatGlace', { color: '#dceefa', roughness: 0.4 });
  const tt = choc * 1.6; // secondes simulées
  return (
    <group position={[L2 + 0.5, hauteurPont(L2) - 0.5, 0]}>
      {Array.from({ length: 34 }, (_, i) => {
        const vx = -1 + hash2(i, 1, 901) * 5, vy = 3 + hash2(i, 2, 901) * 7, vz = (hash2(i, 3, 901) - 0.5) * 9;
        const y = vy * tt - 4.9 * tt * tt;
        const s = 0.12 + hash2(i, 4, 901) * 0.3;
        if (y < -4) return null;
        return (
          <mesh key={i} geometry={geoPave([s, s * 0.6, s * 1.6])} material={i % 3 === 0 ? glace : bois} position={[vx * tt, y, vz * tt]} rotation={[tt * 7 * hash2(i, 5, 901), tt * 5, tt * 9 * hash2(i, 6, 901)]} />
        );
      })}
    </group>
  );
};

// ——————————————————————————— NAVIRE LOINTAIN ———————————————————————————
export type PropsNavireLointain = {
  f: number;
  /** 0 → 1 : de la ligne d'horizon (loin) à quelques centaines de mètres (pres) */
  approche?: number;
  /** azimut en degrés (0 = sud, 90 = est, 180 = nord) ; défaut REPERES_MER.navire.azimut */
  azimut?: number;
  loin?: number;
  pres?: number;
  /** couleur de la lumière qui frappe les voiles (défaut : rose de l'aube) */
  lumiere?: string;
  /** couleur de la brume dans laquelle il se fond au loin (défaut : brume de l'aube) */
  brume?: string;
  force?: number;
};
/** Un trois-mâts blanc de voiles, vu de loin (matières sans brume du Stage : il ne se noie pas à l'horizon). */
export const NavireLointain: React.FC<PropsNavireLointain> = ({ f, approche = 0, azimut = 175, loin = 900, pres = 230, lumiere = '#ffe2cc', brume = '#e2b8b0', force = 0.12 }) => {
  const d = loin + (pres - loin) * lisse(0, 1, approche);
  const a = (azimut * Math.PI) / 180;
  const x = Math.sin(a) * d, z = Math.cos(a) * d;
  const pose = poseSurHoule(x, z, f / 30, force, 30, 8);
  const voile = Math.max(0, Math.min(0.6, (d - 150) / 1500)); // part de brume
  const cv = new THREE.Color(lumiere).lerp(new THREE.Color(brume), voile * 0.8);
  const cc = new THREE.Color('#231a16').lerp(new THREE.Color(brume), voile * 0.7);
  const mv = matPave('navLoinVoile', { color: '#ffffff', fog: false, roughness: 1 });
  const mc = matPave('navLoinCoque', { color: '#ffffff', fog: false, roughness: 1 });
  mv.color.copy(cv);
  mv.emissive.copy(cv).multiplyScalar(0.45);
  mc.color.copy(cc);
  mc.emissive.copy(cc).multiplyScalar(0.15);
  // presque par le flanc : les trois mâts et leurs voiles se séparent bien
  return (
    <group position={[x, pose.y * 0.4, z]} rotation={[pose.roulis * 0.4, a + 0.35, pose.tangage * 0.4]}>
      <mesh geometry={geoPave([28, 3.6, 7])} material={mc} position={[0, 1.0, 0]} />
      <mesh geometry={geoPave([7, 1.6, 6.4])} material={mc} position={[-10.5, 3.6, 0]} />
      <mesh geometry={geoPave([3, 1.2, 5])} material={mc} position={[12, 3.3, 0]} />
      <mesh geometry={geoPave([10, 0.6, 0.6])} material={mc} position={[18, 4.6, 0]} rotation={[0, 0, 0.3]} />
      <mesh geometry={geoPave([7, 9, 0.3])} material={mv} position={[16.5, 10, 0]} rotation={[0, 0, -0.62]} />
      {[9, 0, -8.5].map((mx, i) => {
        const h = 27 - i * 3, kk = 1 - i * 0.12;
        return (
          <group key={i} position={[mx, 2.8, 0]}>
            <mesh geometry={geoPave([0.9, h, 0.9])} material={mc} position={[0, h / 2, 0]} />
            {[0, 1, 2].map((k) => {
              const hv = (5.6 - k * 0.9) * kk;
              const y = (4 + k * 7.4) * kk + hv / 2;
              return (
                <group key={k}>
                  <mesh geometry={geoPave([0.6, 0.6, (13.5 - k * 3.2) * kk + 1])} material={mc} position={[0, y + hv / 2 + 0.3, 0]} />
                  <mesh geometry={geoPave([0.5 + 0.2 * Math.sin(f * 0.04 + k + i), hv, (13 - k * 3.2) * kk])} material={mv} position={[0.4, y, 0]} />
                </group>
              );
            })}
          </group>
        );
      })}
    </group>
  );
};
