import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';

// Outils partagés des plans S11-S13 : lumière chaude d'appoint (notice du poisson), petits cœurs pixel en 2D.

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Lumière chaude venue de la caméra, visée sur le sujet (sinon le brun vire à l'olive et le crème au bleu). */
export const LumiereChaude: React.FC<{ depuis: V3; vers: V3; intensite?: number; couleur?: string }> = ({ depuis, vers, intensite = 0.9, couleur = '#ffc98f' }) => {
  const cible = React.useMemo(() => new THREE.Object3D(), []);
  cible.position.set(vers[0], vers[1], vers[2]);
  cible.updateMatrixWorld();
  return (
    <>
      <primitive object={cible} />
      <directionalLight position={depuis} color={couleur} intensity={intensite} target={cible} />
    </>
  );
};

// cœur pixel 7 × 6
const COEUR = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const Coeur: React.FC<{ x: number; y: number; px: number; alpha: number; rot: number; s: number }> = ({ x, y, px, alpha, rot, s }) => (
  <svg
    width={7 * px}
    height={6 * px}
    viewBox="0 0 7 6"
    shapeRendering="crispEdges"
    style={{ position: 'absolute', left: x - 3.5 * px, top: y - 3 * px, opacity: alpha, transform: `rotate(${rot}deg) scale(${s})`, filter: 'drop-shadow(0 3px 0 rgba(90,20,40,0.45))' }}
  >
    {COEUR.flatMap((l, j) => l.split('').map((c, i) => (c === 'X' ? <rect key={`${i}-${j}`} x={i} y={j} width={1} height={1} fill={j === 1 && i === 1 ? '#ffd2dc' : '#ff4f7b'} /> : null)))}
    <rect x={1} y={1} width={1} height={1} fill="#ffe3ea" />
  </svg>
);

/**
 * Petits cœurs qui sortent d'un point de l'écran (x, y) aux images `departs`, montent en se balançant, grossissent
 * d'un coup (pop), puis s'effacent. `f` = image globale.
 */
export const Coeurs: React.FC<{ f: number; x: number; y: number; departs: number[]; px?: number; vie?: number; ecart?: number }> = ({ f, x, y, departs, px = 9, vie = 34, ecart = 70 }) => (
  <>
    {departs.map((d, k) => {
      const t = f - d;
      if (t < 0 || t > vie) return null;
      const u = t / vie;
      const cote = k % 2 ? 1 : -1;
      const pop = t < 5 ? 0.4 + 0.75 * (t / 5) : 1.15 - 0.15 * clamp01((t - 5) / 6);
      return (
        <Coeur
          key={k}
          x={x + cote * (18 + ecart * 0.4 * u) + 14 * Math.sin(t * 0.32 + k)}
          y={y - 30 - 150 * (1 - (1 - u) * (1 - u))}
          px={px * (k === 1 ? 1.2 : 1)}
          alpha={1 - lisse(0.65, 1, u)}
          rot={cote * 8 * Math.sin(t * 0.25)}
          s={pop}
        />
      );
    })}
  </>
);
