import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Segment } from './segment';
import { Bloc, Blocs, CAMP, hh, versMonde } from './outils';

// PLATEFORME de branches dans le grand araucaria : deux longerons enfoncés dans le tronc, deux jambes de force,
// dix rondins liés par des lianes, deux garde-corps latéraux, et une échelle de lianes du bord extérieur jusqu'au sol.
// Repère local : origine = axe du tronc à la hauteur du plancher ; +Z = vers la clairière ; +X = le long du bord.

const LARG = 2.5, PROF = 2.0, Z0 = 0.45; // le plancher mord dans le tronc (rayon 0,6) de 15 cm
const LIANE = '#4f6a2b', LIANE2 = '#5d7a33', ECORCE = '#6a4a30';

export type PropsPlateforme = {
  /** horloge (balancement de l'échelle) */
  f?: number;
  /** pied du tronc (défaut (5 ; 0 ; −3)) */
  tronc?: V3;
  /** rayon du tronc (défaut 0,6) */
  rayonTronc?: number;
  /** hauteur du plancher (défaut 4,5) */
  hauteur?: number;
  /** point vers lequel la plateforme est tournée (défaut : centre de la clairière (0 ; 0 ; 0)) */
  vers?: V3;
  /** false : sans l'échelle */
  echelle?: boolean;
};

function orientation(tronc: V3, vers: V3): number {
  return Math.atan2(vers[0] - tronc[0], vers[2] - tronc[2]); // radians, +Z local → vers
}

/** Repères en coordonnées monde (pour poser le voyageur, cadrer, raccorder). */
export function reperesPlateforme(o: Omit<PropsPlateforme, 'f' | 'echelle'> = {}) {
  const tronc = o.tronc ?? CAMP.tronc, H = o.hauteur ?? CAMP.hauteurPlateforme, vers = o.vers ?? [0, 0, 0];
  const r = o.rayonTronc ?? CAMP.rayonTronc;
  const yawRad = orientation(tronc, vers);
  const yaw = (yawRad * 180) / Math.PI;
  const base: V3 = [tronc[0], H, tronc[2]];
  const dz = r - 0.6;
  return {
    /** dessus du plancher */
    yDessus: H + 0.065,
    centre: versMonde(base, yaw, [0, 0.065, Z0 + dz + PROF / 2]),
    /** assis au bord, jambes pendantes vers la clairière : `at` du voyageur (bassin au bord) et son yaw */
    assisBord: versMonde(base, yaw, [-0.65, 0.065, Z0 + dz + PROF - 0.18]),
    yawVoyageur: yaw,
    echelleHaut: versMonde(base, yaw, [0.35, 0.065, Z0 + dz + PROF]),
    echelleBas: versMonde([tronc[0], 0, tronc[2]], yaw, [0.35, 0.02, Z0 + dz + PROF + 0.05]),
  };
}

const RONDINS = Array.from({ length: 10 }, (_, i) => ({
  z: Z0 + 0.1 + i * 0.2,
  ep: 0.1 + 0.03 * hh(i, 1),
  la: 0.17 + 0.02 * hh(i, 2),
  l: LARG + 0.14 * (hh(i, 3) - 0.5),
  dx: 0.08 * (hh(i, 4) - 0.5),
  c: 0.82 + 0.3 * hh(i, 5),
  y: 0.012 * (hh(i, 6) - 0.5),
}));

export const Plateforme: React.FC<PropsPlateforme> = ({ f = 0, tronc = CAMP.tronc, rayonTronc = CAMP.rayonTronc, hauteur = CAMP.hauteurPlateforme, vers = [0, 0, 0], echelle = true }) => {
  const H = hauteur;
  const yaw = orientation(tronc, vers);
  const dz = rayonTronc - 0.6;
  const zOut = Z0 + dz + PROF;

  // rondins du plancher (dessus ≈ +0,065)
  const rondins: Bloc[] = RONDINS.map((r) => ({ p: [r.dx, r.y + 0.065 - r.ep / 2, r.z + dz], s: [r.l, r.ep, r.la], r: [0, 0.02 * (r.c - 1), 0], c: r.c }));
  const bouts: Bloc[] = [];
  RONDINS.forEach((r, i) => {
    for (const sg of [-1, 1]) bouts.push({ p: [r.dx + sg * (r.l / 2 + 0.003), r.y + 0.065 - r.ep / 2, r.z + dz], s: [0.01, r.ep * 0.8, r.la * 0.8], c: 0.9 + 0.2 * hh(i, sg + 5) });
  });
  // ligatures de lianes aux croisements rondins × longerons (débordent de 1,5 cm)
  const liens: Bloc[] = [];
  RONDINS.forEach((r, i) => {
    for (const x of [-0.95, 0.95]) liens.push({ p: [x + 0.03 * hh(i, x > 0 ? 8 : 9), r.y + 0.065 - r.ep / 2 - 0.03, r.z + dz], s: [0.045, r.ep + 0.09, r.la + 0.03], r: [0.25, 0, 0], c: 0.85 + 0.3 * hh(i, 10) });
  });
  // garde-corps : poteaux aux coins, main courante
  const cotes = [-1.18, 1.18];

  // échelle de lianes : deux cordes qui ondulent, barreaux tous les 38 cm
  const marches: React.ReactNode[] = [];
  if (echelle) {
    const N = Math.max(4, Math.round(H / 0.38));
    const pt = (sg: number, y: number): V3 => {
      const prof = 1 - y / H;
      return [0.35 + sg * 0.25 + 0.03 * prof * Math.sin(f * 0.05 + sg), y - H, zOut + 0.04 + prof * 0.06 + 0.06 * prof * Math.sin(f * 0.035)];
    };
    for (const sg of [-1, 1]) {
      const S = 8;
      for (let k = 0; k < S; k++) {
        const y0 = H + 0.05 - (k / S) * (H + 0.03), y1 = H + 0.05 - ((k + 1) / S) * (H + 0.03);
        marches.push(<Segment key={`c${sg}${k}`} a={pt(sg, Math.max(0.02, y0))} b={pt(sg, Math.max(0.02, y1))} e={0.035} couleur={k % 2 ? LIANE : LIANE2} roulis={k} deborde={0.03} />);
      }
    }
    for (let k = 1; k < N; k++) {
      const y = H - k * (H / N);
      const a = pt(-1, y), b = pt(1, y);
      marches.push(<Segment key={`b${k}`} a={[a[0] - 0.05, a[1], a[2]]} b={[b[0] + 0.05, b[1], b[2]]} e={0.045} couleur={k % 2 ? '#8a6640' : '#7a5836'} roulis={k * 0.7} />);
      marches.push(
        <mesh key={`n${k}`} position={[a[0], a[1], a[2]]} rotation={[0, 0, 0.5]}>
          <boxGeometry args={[0.06, 0.07, 0.06]} />
          <meshStandardMaterial color={LIANE} roughness={1} />
        </mesh>,
        <mesh key={`m${k}`} position={[b[0], b[1], b[2]]} rotation={[0, 0, -0.5]}>
          <boxGeometry args={[0.06, 0.07, 0.06]} />
          <meshStandardMaterial color={LIANE} roughness={1} />
        </mesh>
      );
    }
  }
  // feuilles sur les lianes (petits carrés verts)
  const feuilles: Bloc[] = Array.from({ length: 22 }, (_, i) => {
    const sur = i % 3;
    if (sur === 0) return { p: [(hh(i, 1) - 0.5) * LARG, 0.085 + 0.01 * hh(i, 7), Z0 + dz + PROF * hh(i, 2)] as V3, s: [0.09, 0.012, 0.06] as V3, r: [0, hh(i, 3) * 3, 0] as V3, c: 0.8 + 0.4 * hh(i, 4) };
    const sg = sur === 1 ? -1 : 1, y = -H * hh(i, 5) * 0.9;
    return { p: [0.35 + sg * 0.25 + 0.04, y, zOut + 0.08] as V3, s: [0.08, 0.06, 0.015] as V3, r: [0, 0, hh(i, 6) * 2] as V3, c: 0.8 + 0.4 * hh(i, 4) };
  });

  return (
    <group position={[tronc[0], H, tronc[2]]} rotation={[0, yaw, 0]}>
      {/* longerons enfoncés dans le tronc, sous le plancher */}
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, -0.075, Z0 + dz + PROF / 2 - 0.2]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 0.15, PROF + 0.5]} />
          <meshStandardMaterial color={ECORCE} roughness={0.95} />
        </mesh>
      ))}
      {/* traverse extérieure, plus basse */}
      <mesh position={[0, -0.11, zOut - 0.1]} castShadow>
        <boxGeometry args={[LARG - 0.1, 0.13, 0.14]} />
        <meshStandardMaterial color="#5e4029" roughness={0.95} />
      </mesh>
      {/* jambes de force : du tronc (1,4 m plus bas) au milieu des longerons */}
      {[-0.95, 0.95].map((x) => (
        <Segment key={`j${x}`} a={[x * 0.55, -1.45, rayonTronc - 0.12]} b={[x, -0.14, Z0 + dz + PROF * 0.75]} e={0.12} couleur="#5a3d27" deborde={0.08} />
      ))}
      <Blocs blocs={rondins} couleur="#8a6440" max={10} rugosite={0.92} ombres />
      <Blocs blocs={bouts} couleur="#c09a68" max={20} rugosite={0.9} />
      <Blocs blocs={liens} couleur={LIANE} max={20} rugosite={1} />
      {/* garde-corps latéraux */}
      {cotes.map((x) => (
        <group key={`g${x}`}>
          <Segment a={[x, 0.03, Z0 + dz + 0.25]} b={[x, 0.72, Z0 + dz + 0.25]} e={0.08} couleur={ECORCE} />
          <Segment a={[x, 0.03, zOut - 0.12]} b={[x * 1.01, 0.7, zOut - 0.12]} e={0.08} couleur={ECORCE} />
          <Segment a={[x, 0.66, Z0 + dz - 0.1]} b={[x, 0.64, zOut + 0.02]} e={0.065} couleur="#7a5634" roulis={0.3} />
          <Segment a={[x, 0.36, Z0 + dz + 0.25]} b={[x, 0.34, zOut - 0.12]} e={0.05} couleur="#6e4c2e" roulis={0.6} />
          {[0.25, zOut - Z0 - dz - 0.12].map((zz) => (
            <mesh key={zz} position={[x, 0.65, Z0 + dz + zz]} rotation={[0, 0.4, 0]}>
              <boxGeometry args={[0.12, 0.1, 0.12]} />
              <meshStandardMaterial color={LIANE} roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
      <Blocs blocs={feuilles} couleur="#4f8a2c" max={22} rugosite={0.8} />
      {marches}
    </group>
  );
};
