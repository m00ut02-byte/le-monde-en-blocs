import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Boite, Boites, construireBoites, memo } from '../../../parachute/decors/interieurs/outils';
import { CASSEROLE, DOUCHE, FAUTEUIL, PLAFOND, PLAN_TRAVAIL, POELE, SOL, X_COUPE, X_FOND, Z_ARRIERE, Z_AVANT } from './cotes';
import { hh } from './cubes';

// Mobilier fixe des deux pièces (salon-cuisine à l'avant, salle de bain à l'arrière), fusionné une fois par onglet.
// Tout ce qui doit se lire est entre x = 1,2 et x = 3,6 ; le fond (x < 0) reste calme.

type G = 'bois' | 'uni';
function pave(L: Boite[], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string, grain: G = 'uni', extra: Partial<Boite> = {}) {
  L.push({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], c, grain, ...extra });
}

const FONTE = '#2c2c30';
const CHROME = '#c9ced4';

const lotFixe = memo(() => {
  const L: Boite[] = [];
  // ——— Sols : parquet au salon, carrelage à la salle de bain (2 cm sur la dalle) ———
  let k = 0;
  for (let z = 0.05; z < Z_AVANT - 0.01; z += 0.19, k++) {
    let x = X_FOND;
    let j = 0;
    while (x < X_COUPE - 0.01) {
      const lg = Math.min(X_COUPE - x, 1.1 + hh(k * 7 + j, 3) * 1.1);
      pave(L, x + 0.004, SOL, z + 0.004, x + lg - 0.004, SOL + 0.02, Math.min(Z_AVANT, z + 0.19) - 0.004, '#a8764a', 'bois', { fil: 0, ecart: 0.14, pied: 1 });
      x += lg;
      j++;
    }
  }
  pave(L, X_FOND, SOL - 0.001, 0.05, X_COUPE, SOL + 0.012, Z_AVANT, '#4a3322', 'uni', { pied: 1, ecart: 0 }); // joints du parquet
  for (let i = 0; i * 0.3 < X_COUPE - X_FOND; i++)
    for (let j = 0; j * 0.3 < -0.05 - Z_ARRIERE; j++) {
      const x0 = X_FOND + i * 0.3, z0 = Z_ARRIERE + j * 0.3;
      pave(L, x0 + 0.008, SOL, z0 + 0.008, Math.min(X_COUPE, x0 + 0.3) - 0.008, SOL + 0.02, Math.min(-0.05, z0 + 0.3) - 0.008, (i + j) % 2 ? '#d9e1e2' : '#c3cfd3', 'uni', { pied: 1, ecart: 0.03 });
    }
  pave(L, X_FOND, SOL - 0.001, Z_ARRIERE, X_COUPE, SOL + 0.012, -0.05, '#9aa6aa', 'uni', { pied: 1, ecart: 0 });

  // (la cloison z = 0 et sa porte x 0,2 … 1,0 sont dessinées par la brique maison)

  // ——— Cuisine : meubles bas, plan de travail, plaque et casserole, étagère, frigo ———
  const { x0: c0, x1: c1, z0: cz, haut } = PLAN_TRAVAIL;
  pave(L, c0, SOL, cz + 0.03, c1 - 0.02, haut - 0.06, Z_AVANT, '#7f9c88', 'uni', { ecart: 0.04 });
  pave(L, c0, SOL, cz + 0.06, c1 - 0.02, SOL + 0.09, cz + 0.09, '#3d4a40'); // socle en retrait
  for (const x of [1.85, 2.45, 3.05]) pave(L, x - 0.006, SOL + 0.11, cz + 0.02, x + 0.006, haut - 0.08, cz + 0.03, '#56705d', 'uni', { pied: 1 });
  for (const x of [1.55, 2.15, 2.75, 3.36]) pave(L, x - 0.07, haut - 0.16, cz + 0.005, x + 0.07, haut - 0.14, cz + 0.03, CHROME, 'uni', { pied: 1 });
  pave(L, c0 - 0.03, haut - 0.06, cz, c1 + 0.02, haut, Z_AVANT, '#c4925f', 'bois', { fil: 0 });
  pave(L, 2.98, haut, 2.2, 3.5, haut + 0.012, 2.64, '#141416', 'uni', { pied: 1 });
  pave(L, 3.05, haut + 0.012, 2.27, 3.43, haut + 0.016, 2.57, '#5a1e14', 'uni', { pied: 1 }); // foyer de la plaque (rougi)
  const [kx, ky, kz] = CASSEROLE;
  pave(L, kx - 0.14, ky + 0.016, kz - 0.14, kx + 0.14, ky + 0.19, kz + 0.14, '#b7bcc3', 'uni', { ecart: 0.02, pied: 0.7 });
  pave(L, kx - 0.12, ky + 0.185, kz - 0.12, kx + 0.12, ky + 0.195, kz + 0.12, '#9ec3d4', 'uni', { pied: 1 }); // eau
  pave(L, kx + 0.14, ky + 0.15, kz - 0.025, kx + 0.4, ky + 0.18, kz + 0.025, '#232326');
  pave(L, 1.26, 1.62, 2.44, 1.74, 1.66, Z_AVANT, '#a87a4f', 'bois');
  [['#d36b3c', 0.06], ['#e8d9a8', 0.08], ['#6d9a52', 0.07]].forEach(([c, h], i) => pave(L, 1.32 + i * 0.14, 1.66, 2.52, 1.42 + i * 0.14, 1.66 + (h as number) + 0.08, 2.62, c as string));
  pave(L, 0.42, SOL, 2.04, 1.16, 2.0, 2.68, '#e3e7e5', 'uni', { ecart: 0.02 }); // frigo
  pave(L, 0.42, 1.38, 2.025, 1.16, 1.4, 2.04, '#b9bebd', 'uni', { pied: 1 });
  pave(L, 1.06, 1.45, 2.0, 1.1, 1.85, 2.03, CHROME, 'uni', { pied: 1 });

  // ——— Salon : fauteuil, tapis, bibliothèque (au fond) ———
  const [fx, , fz] = FAUTEUIL.at;
  const fau = (lx0: number, ly0: number, lz0: number, lx1: number, ly1: number, lz1: number, c: string, g: G = 'uni') =>
    pave(L, fx + lx0, SOL + ly0, fz + lz0, fx + lx1, SOL + ly1, fz + lz1, c, g, { rot: [0, FAUTEUIL.yaw, 0], pivot: FAUTEUIL.at });
  for (const lx of [-0.32, 0.28]) for (const lz of [-0.28, 0.3]) fau(lx, 0, lz, lx + 0.05, 0.08, lz + 0.05, '#5a3a22', 'bois');
  fau(-0.37, 0.07, -0.33, 0.37, 0.26, 0.37, '#b5802a');
  fau(-0.27, 0.26, -0.2, 0.27, FAUTEUIL.assise, 0.38, '#d79f39');
  fau(-0.39, 0.07, -0.33, -0.27, 0.66, 0.38, '#c28a2e');
  fau(0.27, 0.07, -0.33, 0.39, 0.66, 0.38, '#c28a2e');
  fau(-0.39, 0.07, -0.42, 0.39, 1.04, -0.2, '#c28a2e');
  fau(0.02, 0.45, -0.22, 0.24, 0.7, -0.1, '#3e7d8c'); // coussin
  pave(L, 0.8, SOL + 0.012, 0.12, 2.52, SOL + 0.03, 0.92, '#a44e36', 'uni', { pied: 1, ecart: 0.03 });
  pave(L, 0.9, SOL + 0.03, 0.2, 2.42, SOL + 0.032, 0.84, '#d9b06a', 'uni', { pied: 1, ecart: 0 });
  pave(L, 0.98, SOL + 0.032, 0.28, 2.34, SOL + 0.034, 0.76, '#a44e36', 'uni', { pied: 1, ecart: 0 });
  // lampadaire (l'abat-jour lumineux est à part)
  pave(L, 0.7, SOL, 0.9, 1.0, SOL + 0.04, 1.2, '#2b2b2b');
  pave(L, 0.83, SOL + 0.04, 1.03, 0.87, 1.5, 1.07, '#2b2b2b');
  // bibliothèque contre la cloison, au fond
  pave(L, -2.2, SOL, 0.06, -1.0, 1.9, 0.12, '#7b5537', 'bois');
  for (let i = 0; i < 5; i++) pave(L, -2.2, SOL + i * 0.42, 0.12, -1.0, SOL + i * 0.42 + 0.04, 0.42, '#8b6240', 'bois');
  for (const x of [-2.2, -1.04]) pave(L, x, SOL, 0.12, x + 0.04, 1.9, 0.42, '#8b6240', 'bois');
  const LIVRES = ['#8c2f2a', '#2f5d7c', '#d1a242', '#3f6e46', '#c96b3b', '#e2d6bb', '#5b3d6e'];
  for (let r = 0; r < 4; r++) {
    let x = -2.15;
    for (let i = 0; x < -1.12; i++) {
      const w = 0.04 + hh(r * 13 + i, 5) * 0.05, h = 0.22 + hh(r * 13 + i, 6) * 0.12;
      if (hh(r * 13 + i, 7) > 0.12) pave(L, x, SOL + r * 0.42 + 0.04, 0.15, x + w - 0.004, SOL + r * 0.42 + 0.04 + h, 0.39, LIVRES[Math.floor(hh(r * 13 + i, 8) * LIVRES.length)]);
      x += w;
    }
  }

  // ——— Salle de bain : bac, faïence, barre de douche, pomme, lavabo, serviette, tapis ———
  const { x0: d0, x1: d1, z0: dz0, z1: dz1, rail } = DOUCHE;
  pave(L, d0, SOL, dz0, d1, SOL + 0.1, dz1, '#eef1f1', 'uni', { ecart: 0.02 });
  pave(L, d0 + 0.06, SOL + 0.1, dz0 + 0.06, d1 - 0.06, SOL + 0.104, dz1 - 0.06, '#d4dde0', 'uni', { pied: 1 });
  pave(L, 2.38, SOL + 0.1, Z_ARRIERE, X_COUPE, 2.12, Z_ARRIERE + 0.012, '#aebdc2', 'uni', { pied: 1, ecart: 0 }); // joints
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 8; j++) {
      const xa = 2.38 + i * 0.264, ya = SOL + 0.1 + j * 0.24;
      pave(L, xa + 0.008, ya + 0.008, Z_ARRIERE, Math.min(X_COUPE, xa + 0.264) - 0.008, Math.min(2.12, ya + 0.24) - 0.008, Z_ARRIERE + 0.02, (i + j) % 3 === 0 ? '#d5e7ec' : '#eaf3f5', 'uni', { pied: 1, ecart: 0.02 });
    }
  pave(L, X_COUPE - 0.13, rail - 0.015, dz0, X_COUPE - 0.1, rail + 0.015, dz1 + 0.01, CHROME, 'uni', { pied: 1 });
  pave(L, 2.98, SOL + 0.7, dz0 + 0.02, 3.02, 2.02, dz0 + 0.06, CHROME, 'uni', { pied: 1 });
  pave(L, 3.0, 1.98, dz0 + 0.02, 3.03, 2.02, dz0 + 0.2, CHROME, 'uni', { pied: 1 });
  pave(L, 2.93, 1.93, dz0 + 0.14, 3.1, 1.98, dz0 + 0.3, '#aeb4ba', 'uni', { pied: 1 }); // pomme
  pave(L, 2.6, SOL, -0.34, 2.76, 0.84, -0.2, '#f0f2f2', 'uni', { ecart: 0.02 });
  pave(L, 2.4, 0.84, -0.48, 2.96, 1.0, -0.06, '#f4f6f6', 'uni', { ecart: 0.02 });
  pave(L, 2.46, 0.995, -0.42, 2.9, 1.0, -0.12, '#c9dde3', 'uni', { pied: 1 });
  pave(L, 2.66, 1.0, -0.13, 2.7, 1.12, -0.08, CHROME, 'uni', { pied: 1 });
  pave(L, 2.66, 1.1, -0.2, 2.7, 1.12, -0.08, CHROME, 'uni', { pied: 1 });
  pave(L, 2.38, 1.22, -0.065, 3.0, 1.88, -0.05, '#8a6a4a', 'bois'); // cadre du miroir
  pave(L, 1.98, 1.42, -0.1, 2.3, 1.45, -0.05, CHROME, 'uni', { pied: 1 });
  pave(L, 2.0, 0.98, -0.12, 2.28, 1.45, -0.09, '#e3805d', 'uni', { ecart: 0.04, pied: 0.8 }); // serviette
  pave(L, 2.55, SOL + 0.012, -1.68, 3.45, SOL + 0.03, -1.2, '#4f8fb0', 'uni', { pied: 1 });
  return construireBoites(L);
});

const lotPoele = memo(() => {
  const L: Boite[] = [];
  // ——— Poêle à bois (foyer ouvert vers +X : la vitre regarde la coupe) ———
  const [px, , pz] = POELE.at;
  const x0 = px - POELE.l / 2, x1 = px + POELE.l / 2 - 0.04, zA = pz - POELE.p / 2, zB = pz + POELE.p / 2;
  pave(L, px - 0.5, SOL, pz - 0.36, px + 0.62, SOL + 0.025, pz + 0.36, '#4b4e53', 'uni', { ecart: 0.05 }); // plaque d'âtre
  for (const dx of [-0.22, 0.2]) for (const dz of [-0.19, 0.19]) pave(L, px + dx - 0.03, SOL, pz + dz - 0.03, px + dx + 0.03, 0.33, pz + dz + 0.03, FONTE);
  pave(L, x0, 0.32, zA, px - 0.1, 0.94, zB, FONTE, 'uni', { ecart: 0.03 }); // dos
  pave(L, px - 0.1, 0.32, zA, x1, 0.43, zB, FONTE, 'uni', { ecart: 0.03 }); // sole
  pave(L, px - 0.1, 0.83, zA, x1, 0.94, zB, FONTE, 'uni', { ecart: 0.03 }); // voûte
  pave(L, px - 0.1, 0.43, zA, x1, 0.83, zA + 0.08, FONTE, 'uni', { ecart: 0.03 });
  pave(L, px - 0.1, 0.43, zB - 0.08, x1, 0.83, zB, FONTE, 'uni', { ecart: 0.03 });
  pave(L, px - 0.1, 0.43, zA + 0.08, px - 0.08, 0.83, zB - 0.08, '#140f0d'); // fond du foyer (suie)
  // cadre de porte
  pave(L, x1, 0.38, zA + 0.02, x1 + 0.05, 0.43, zB - 0.02, '#1d1d20');
  pave(L, x1, 0.83, zA + 0.02, x1 + 0.05, 0.88, zB - 0.02, '#1d1d20');
  pave(L, x1, 0.43, zA + 0.02, x1 + 0.05, 0.83, zA + 0.08, '#1d1d20');
  pave(L, x1, 0.43, zB - 0.08, x1 + 0.05, 0.83, zB - 0.02, '#1d1d20');
  pave(L, x1 + 0.05, 0.6, zB - 0.07, x1 + 0.08, 0.66, zB - 0.03, '#9b9ea3'); // poignée
  pave(L, x0 - 0.02, 0.94, zA - 0.02, x1 + 0.03, 0.98, zB + 0.02, '#1c1c1f', 'uni', { ecart: 0.02 }); // plaque du dessus
  // tuyau : la colonne et son chapeau sont dans <TuyauPoele> (hauteur selon le toit)
  const [tx, tz] = POELE.tuyau;
  for (const y of [1.6, 2.2]) pave(L, tx - 0.085, y, tz - 0.085, tx + 0.085, y + 0.04, tz + 0.085, '#3a3a3f'); // emboîtures
  pave(L, tx - 0.14, PLAFOND - 0.03, tz - 0.14, tx + 0.14, PLAFOND, tz + 0.14, '#55575c'); // rosace

  return construireBoites(L);
});

// ——— Rideau et paroi de la douche (translucides) ———
const lotRideau = memo(() => {
  const L: Boite[] = [];
  const { z0, z1, rail } = DOUCHE;
  const n = 9, w = (z1 - 0.04 - (z0 + 0.02)) / n;
  for (let i = 0; i < n; i++) {
    const za = z0 + 0.02 + i * w;
    const x = X_COUPE - 0.12 + (i % 2 ? 0.035 : -0.01);
    pave(L, x - 0.006, SOL + 0.18, za, x + 0.006, rail - 0.02, za + w + 0.01, i % 2 ? '#d7e9f2' : '#f3f8fb', 'uni', { pied: 1, ecart: 0 });
    pave(L, x - 0.01, SOL + 0.18 + 0.1, za, x + 0.01, SOL + 0.18 + 0.16, za + w + 0.01, '#7fb3cf', 'uni', { pied: 1, ecart: 0 }); // liseré
  }
  return construireBoites(L);
});
const lotParoi = memo(() => {
  const L: Boite[] = [];
  pave(L, DOUCHE.x0, SOL + 0.1, DOUCHE.z1 - 0.012, X_COUPE - 0.12, DOUCHE.rail + 0.01, DOUCHE.z1, '#dfeef3', 'uni', { pied: 1, ecart: 0 });
  return construireBoites(L);
});
const matRideau = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.9, side: THREE.FrontSide, depthWrite: false }));
const matParoi = memo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.25, depthWrite: false }));
const matMiroir = memo(() => new THREE.MeshStandardMaterial({ color: '#b9d2dc', metalness: 0.85, roughness: 0.12, envMapIntensity: 1.2 }));
const matOmbre = memo(() => new THREE.MeshBasicMaterial({ color: '#2a2f3a' }));

const matTuyau = memo(() => new THREE.MeshStandardMaterial({ color: '#27272b', roughness: 0.55, metalness: 0.3 }));
/** Colonne du tuyau du poêle, du dessus du poêle à `haut`, coiffée d'un petit chapeau. */
const TuyauPoele: React.FC<{ haut: number }> = ({ haut }) => {
  const [tx, tz] = POELE.tuyau;
  const m = matTuyau();
  const h = haut - POELE.haut;
  return (
    <group>
      <mesh material={m} position={[tx, POELE.haut + h / 2, tz]} castShadow>
        <boxGeometry args={[0.14, h, 0.14]} />
      </mesh>
      <mesh material={m} position={[tx, haut - 0.04, tz]}>
        <boxGeometry args={[0.1, 0.08, 0.1]} />
      </mesh>
      <mesh material={m} position={[tx, haut + 0.025, tz]} castShadow>
        <boxGeometry args={[0.32, 0.05, 0.32]} />
      </mesh>
    </group>
  );
};

export const Mobilier: React.FC<{ poele?: boolean; tuyauHaut?: number }> = ({ poele = true, tuyauHaut = POELE.tuyauHaut }) => (
  <group>
    <Boites lot={lotFixe()} />
    {poele ? <Boites lot={lotPoele()} /> : null}
    {poele ? <TuyauPoele haut={tuyauHaut} /> : null}
    <mesh position={[2.69, 1.55, -0.07]} material={matMiroir()}>
      <boxGeometry args={[0.54, 0.6, 0.01]} />
    </mesh>
    <mesh geometry={lotRideau().uni} material={matRideau()} renderOrder={4} />
    <mesh geometry={lotParoi().uni} material={matParoi()} renderOrder={4} />
  </group>
);

/** Silhouette sous la douche, derrière le rideau : se frotte les cheveux, se balance. */
export const Silhouette: React.FC<{ f: number }> = ({ f }) => {
  const m = matOmbre();
  const sw = Math.sin(f * 0.11) * 0.04;
  const bras = Math.sin(f * 0.42) * 0.35;
  const c: V3 = [3.32, SOL + 0.1, -2.22];
  return (
    <group position={c} rotation={[0, 0, sw]}>
      <mesh material={m} position={[0, 0.45, 0]} scale={[0.2, 0.9, 0.3]} geometry={GEO} />
      <mesh material={m} position={[0, 1.2, 0]} scale={[0.22, 0.62, 0.4]} geometry={GEO} />
      <mesh material={m} position={[0, 1.66 + Math.sin(f * 0.21) * 0.015, 0]} scale={[0.22, 0.24, 0.22]} geometry={GEO} />
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 1.46, s * 0.2]} rotation={[s * (0.55 + bras * 0.45 * s), 0, 0]}>
          <mesh material={m} position={[0, 0.2, 0]} scale={[0.1, 0.42, 0.1]} geometry={GEO} />
        </group>
      ))}
    </group>
  );
};
const GEO = new THREE.BoxGeometry(1, 1, 1);

/** Lumières d'appoint (lampadaire, suspension, plafonnier de la salle de bain, débouché de la coupe) et leurs abat-jour. */
export const Lumieres: React.FC<{ f: number; nuit: boolean; jour: boolean }> = ({ f, nuit, jour }) => {
  const k = nuit ? 1.15 : 0.9;
  const fr = 1 + 0.02 * Math.sin(f * 0.9);
  return (
    <group>
      <mesh position={[0.85, 1.62, 1.05]}>
        <boxGeometry args={[0.36, 0.26, 0.36]} />
        <meshStandardMaterial color="#f6dfae" emissive="#ffc770" emissiveIntensity={0.9} roughness={0.9} />
      </mesh>
      <pointLight position={[1.05, 1.5, 1.1]} color="#ffbe78" intensity={3.5 * k * fr} distance={4.5} decay={1.8} />
      <mesh position={[2.49, 2.62, 2.0]}>
        <boxGeometry args={[0.02, 0.36, 0.02]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[2.49, 2.38, 2.0]}>
        <boxGeometry args={[0.3, 0.16, 0.3]} />
        <meshStandardMaterial color="#e9c27a" emissive="#ffcf86" emissiveIntensity={0.8} roughness={0.7} />
      </mesh>
      <pointLight position={[2.6, 2.15, 1.85]} color="#ffd29a" intensity={2.2 * k} distance={3.5} decay={1.8} />
      <mesh position={[2.85, PLAFOND - 0.025, -0.95]}>
        <boxGeometry args={[0.32, 0.04, 0.32]} />
        <meshStandardMaterial color="#fffaf0" emissive="#fff3dc" emissiveIntensity={0.9} />
      </mesh>
      <pointLight position={[2.9, 2.5, -1.0]} color="#f2f5ff" intensity={1.8 * k} distance={3.5} decay={1.8} />
      {/* lumière de remplissage devant la coupe : l'intérieur ne tombe jamais dans le noir */}
      <pointLight position={[5.6, 2.2, 0.3]} color={nuit ? '#ffcf9e' : '#fff0dc'} intensity={nuit ? 2.5 : 3} distance={8} decay={1.6} />
      {jour ? <pointLight position={[2.4, 1.6, 2.35]} color="#cfdcef" intensity={1.5} distance={3} decay={1.8} /> : null}
    </group>
  );
};
