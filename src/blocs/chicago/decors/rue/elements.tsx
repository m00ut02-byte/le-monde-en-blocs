import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2, vnoise } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { cubeUnite, mat, matPure } from '../../../wombat/objets/outils';
import { matBois } from '../../../mccurdy/objets/ouest/bois';
import { boites, entre, lisse } from './commun';
import { matiereBoites } from '../../../tunnel/decors/commun';
import type { Boite } from './commun';

// Petits éléments de la rue de 1860 : réverbère à gaz, brume basse malade, drapeau jaune de quarantaine,
// charrette de ferme (sobre, bois délavé) qui peut pencher et s'enfoncer, planches jetées dans la boue.

const C = cubeUnite();

/** Réverbère à gaz (origine au pied) : fût de fonte vert-noir, lanterne vitrée ; `allume` 0…1 ; `lumiere` = vraie lampe. */
export const Reverbere: React.FC<{ at: V3; allume: number; f: number; graine?: number; lumiere?: boolean }> = ({ at, allume, f, graine = 0, lumiere = true }) => {
  const fonte = mat('#1f2a25', { rugosite: 0.5, metal: 0.6 });
  const vac = 0.9 + 0.06 * Math.sin(f * 0.7 + graine * 1.9) + 0.04 * Math.sin(f * 1.9 + graine);
  const a = Math.max(0, Math.min(1, allume));
  const verre = a > 0.02 ? matPure('#ffd58a', 0.35 + 1.25 * a * vac) : mat('#8a8c80', { rugosite: 0.15, metal: 0.4, env: 1 });
  return (
    <group position={at}>
      <mesh geometry={C} material={fonte} position={[0, 0.2, 0]} scale={[0.32, 0.4, 0.32]} castShadow />
      <mesh geometry={C} material={fonte} position={[0, 0.45, 0]} scale={[0.22, 0.12, 0.22]} />
      <mesh geometry={C} material={fonte} position={[0, 1.8, 0]} scale={[0.11, 2.9, 0.11]} castShadow />
      <mesh geometry={C} material={fonte} position={[0, 2.85, 0]} scale={[0.62, 0.05, 0.05]} />
      <mesh geometry={C} material={fonte} position={[0, 3.24, 0]} scale={[0.3, 0.07, 0.3]} />
      <mesh geometry={C} material={verre} position={[0, 3.5, 0]} scale={[0.27, 0.42, 0.27]} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], k) => (
        <mesh key={k} geometry={C} material={fonte} position={[x * 0.15, 3.5, z * 0.15]} scale={[0.035, 0.46, 0.035]} />
      ))}
      <mesh geometry={C} material={fonte} position={[0, 3.75, 0]} scale={[0.42, 0.06, 0.42]} castShadow />
      <mesh geometry={C} material={fonte} position={[0, 3.83, 0]} scale={[0.26, 0.08, 0.26]} />
      <mesh geometry={C} material={fonte} position={[0, 3.93, 0]} scale={[0.1, 0.12, 0.1]} />
      {lumiere && a > 0.02 ? <pointLight position={[0, 3.45, 0]} color="#ffbc6a" intensity={10 * a * vac} distance={14} decay={1.55} /> : null}
    </group>
  );
};

let texBrume: THREE.CanvasTexture | null = null;
/** voile de brume : bruit doux, bords fondus, plus dense en bas */
function voile(): THREE.CanvasTexture {
  if (!texBrume) {
    texBrume = pixelTexture(96, 48, () => '#ffffff');
    const cv = texBrume.image as HTMLCanvasElement;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(96, 48);
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 96; x++) {
        const n = vnoise(x / 9, y / 7, 991) * 0.65 + vnoise(x / 4, y / 3, 992) * 0.35;
        const bord = Math.min(1, x / 20, (95 - x) / 20) * Math.min(1, (47 - y) / 10) * Math.min(1, y / 18 + 0.25);
        const o = (y * 96 + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
        img.data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, (n - 0.25) * 1.6)) * Math.max(0, bord));
      }
    ctx.putImageData(img, 0, 0);
    texBrume.needsUpdate = true;
    texBrume.magFilter = THREE.LinearFilter;
    texBrume.minFilter = THREE.LinearFilter;
  }
  return texBrume;
}
const matsBrume = new Map<number, THREE.MeshBasicMaterial>();
/**
 * Brume basse jaune-verte (S04) : voiles verticaux en travers de la rue (tous les 5 m le long de X, dérive lente) et
 * nappe au ras de la boue. `force` 0…1.
 */
export const BrumeBasse: React.FC<{ force: number; f: number; x0: number; x1: number; couleur?: string; zs?: [number, number] }> = ({ force, f, x0, x1, couleur = '#c6cf7a', zs = [1.5, 14.5] }) => {
  if (force <= 0.01) return null;
  const voiles: { x: number; k: number }[] = [];
  for (let x = x0, k = 0; x <= x1; x += 5, k++) voiles.push({ x, k });
  const m = (k: number) => {
    let q = matsBrume.get(k % 4);
    if (!q) matsBrume.set(k % 4, (q = new THREE.MeshBasicMaterial({ map: voile(), color: couleur, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: true })));
    q.color.set(couleur);
    q.opacity = force * (0.34 + 0.12 * Math.sin(f * 0.04 + k));
    return q;
  };
  const L = zs[1] - zs[0];
  return (
    <group>
      {voiles.map(({ x, k }) => (
        <mesh key={k} material={m(k)} position={[x + 1.2 * Math.sin(f * 0.012 + k * 1.7), 1.1 + 0.25 * hash2(k, 1, 993), (zs[0] + zs[1]) / 2 + 0.6 * Math.sin(f * 0.01 + k)]} rotation={[0, Math.PI / 2 + 0.25 * (hash2(k, 2, 993) - 0.5), 0]} scale={[L * 1.15, 2.4, 1]} renderOrder={3}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
      {[0.18, 0.42].map((y, i) => (
        <mesh key={'n' + i} material={m(i + 7)} position={[(x0 + x1) / 2 + Math.sin(f * 0.008 + i) * 2, y, (zs[0] + zs[1]) / 2]} rotation={[-Math.PI / 2, 0, i * 0.4]} scale={[x1 - x0 + 10, L * 1.2, 1]} renderOrder={3}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  );
};

/** Drapeau jaune de quarantaine sur sa hampe (origine = pied de la hampe contre le mur, hampe vers +Z local, 35° vers le haut). */
export const DrapeauJaune: React.FC<{ at: V3; f: number; lacet?: number }> = ({ at, f, lacet = 0 }) => {
  const hampe = mat('#3a2e24', { rugosite: 0.8 });
  const jaune = mat('#e2b822', { rugosite: 0.85 });
  const L = 2.0, a = (30 * Math.PI) / 180;
  const bout: V3 = [0, Math.sin(a) * L, Math.cos(a) * L];
  const h = entre([0, 0, 0], bout, 0.05);
  return (
    <group position={at} rotation={[0, lacet, 0]}>
      <mesh geometry={C} material={hampe} position={h.position} quaternion={h.quaternion} scale={h.scale} castShadow />
      <mesh geometry={C} material={mat('#c8a040', { metal: 0.5, rugosite: 0.4 })} position={bout} scale={0.09} />
      {/* étoffe : 7 bandes qui ondulent, pendue sous le bout de la hampe */}
      {Array.from({ length: 7 }, (_, i) => {
        const t = (i + 0.5) / 7;
        const z = bout[2] - 0.08 - t * 1.15;
        const onde = Math.sin(f * 0.16 - i * 0.9) * 0.08 * t;
        const tombe = 0.12 * t;
        return <mesh key={i} geometry={C} material={jaune} position={[onde, bout[1] - 0.45 - tombe, z]} rotation={[0, Math.sin(f * 0.16 - i * 0.9 + 0.8) * 0.5 * t, 0]} scale={[0.025, 0.8, 0.18]} castShadow />;
      })}
    </group>
  );
};

/** Charrette de ferme à deux roues (pivot au sol sous l'essieu, brancards vers +X) : bois délavé, tonneaux, sacs. */
export const CHARRETTE_BOUE = { rRoue: 0.66, plateauY: 1.0, longueur: 2.6, largeur: 1.5, brancards: 2.5, avant: [3.0, 0.75, 0] as V3 };
function corpsCharrette(): Boite[] {
  const l: Boite[] = [];
  const { longueur: Lg, largeur: Wd, plateauY: y } = CHARRETTE_BOUE;
  const L = Lg / 2, W = Wd / 2;
  const B = ['#7a6a56', '#6e5e4c', '#857462', '#685846'];
  for (let i = 0; i < 6; i++) l.push({ a: [-L, y - 0.08, -W + (i * Wd) / 6], b: [L, y, -W + ((i + 1) * Wd) / 6 - 0.015], c: B[i % 4] });
  for (const s of [1, -1]) {
    l.push({ a: [-L, y - 0.24, s * W - (s > 0 ? 0.1 : 0)], b: [L + CHARRETTE_BOUE.brancards, y - 0.1, s * W + (s > 0 ? 0 : 0.1)], c: '#5a4a3a' });
    for (let k = 0; k < 3; k++) l.push({ a: [-L, y + k * 0.16, s * W - (s > 0 ? 0.05 : 0)], b: [L, y + k * 0.16 + 0.13, s * W + (s > 0 ? 0 : 0.05)], c: B[(k + 2) % 4] });
    for (const x of [-L, 0, L - 0.07]) l.push({ a: [x, y, s * W - (s > 0 ? 0.07 : 0)], b: [x + 0.07, y + 0.52, s * W + (s > 0 ? 0 : 0.07)], c: '#4e4032' });
  }
  for (const x of [-L, L - 0.05]) l.push({ a: [x, y, -W], b: [x + 0.05, y + 0.42, W], c: B[1] });
  l.push({ a: [-0.08, CHARRETTE_BOUE.rRoue - 0.06, -W - 0.2], b: [0.08, CHARRETTE_BOUE.rRoue + 0.06, W + 0.2], c: '#2e2620' });
  l.push({ a: [-0.12, CHARRETTE_BOUE.rRoue + 0.06, -0.6], b: [0.12, y - 0.24, 0.6], c: '#3a3028' });
  // chargement : sacs de grain
  for (let i = 0; i < 4; i++) {
    const x = -0.8 + i * 0.42, z = (i % 2 ? 0.3 : -0.25);
    l.push({ a: [x - 0.22, y, z - 0.3], b: [x + 0.22, y + 0.34, z + 0.3], c: i % 2 ? '#c8b48a' : '#b8a27a' });
  }
  return l;
}
const RoueBoue: React.FC<{ at: V3; angle: number }> = ({ at, angle }) => {
  const r = CHARRETTE_BOUE.rRoue;
  const bois = mat('#6a5644', { rugosite: 0.85 }), fer = mat('#2a2624', { rugosite: 0.5, metal: 0.5 });
  return (
    <group position={at} rotation={[0, 0, angle]}>
      {Array.from({ length: 12 }, (_, k) => (
        <group key={k} rotation={[0, 0, (k * Math.PI) / 6]}>
          <mesh geometry={C} material={bois} position={[0, r - 0.06, 0]} scale={[0.36, 0.11, 0.09]} castShadow />
          <mesh geometry={C} material={fer} position={[0, r - 0.005, 0]} scale={[0.36, 0.03, 0.1]} />
        </group>
      ))}
      {Array.from({ length: 6 }, (_, k) => (
        <mesh key={'r' + k} geometry={C} material={bois} rotation={[0, 0, (k * Math.PI) / 6]} scale={[2 * r - 0.16, 0.05, 0.045]} castShadow />
      ))}
      <mesh geometry={C} material={bois} scale={[0.22, 0.22, 0.2]} />
    </group>
  );
};
export const CharretteBoue: React.FC<{ at?: V3; yaw?: number; penche?: number; enfonce?: number; tonneaux?: boolean }> = ({ at = [0, 0, 0], yaw = 0, penche = 0, enfonce = 0, tonneaux = true }) => {
  const geo = useMemo(() => boites(corpsCharrette()), []);
  const { rRoue: r, largeur, plateauY: y } = CHARRETTE_BOUE;
  const tonneau = matBois('#7a5a3a');
  return (
    <group position={[at[0], at[1] - enfonce, at[2]]} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      <group rotation={[(penche * Math.PI) / 180, 0, 0]}>
        <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
        {[1, -1].map((s) => (
          <RoueBoue key={s} at={[0, r, s * (largeur / 2 + 0.13)]} angle={0.3} />
        ))}
        {tonneaux
          ? [[-0.75, 0.35], [0.55, -0.3]].map(([x, z], i) => (
              <group key={i} position={[x, y + 0.34 + 0.02, z]}>
                <mesh geometry={C} material={tonneau} scale={[0.5, 0.68, 0.5]} castShadow />
                {[-0.22, 0.22].map((dy) => (
                  <mesh key={dy} geometry={C} material={mat('#2e2a26', { metal: 0.5, rugosite: 0.5 })} position={[0, dy, 0]} scale={[0.53, 0.05, 0.53]} />
                ))}
              </group>
            ))
          : null}
      </group>
    </group>
  );
};

/** Planches jetées dans la boue pour traverser (à demi enfoncées, de travers). */
export const PLANCHES_BOUE: { at: V3; lacet: number; roulis: number; tangage: number; l: number }[] = [
  { at: [41.6, 0.02, 2.55], lacet: 6, roulis: 2, tangage: -2, l: 2.4 },
  { at: [49.2, 0.02, 13.35], lacet: -5, roulis: -3, tangage: 2, l: 2.2 },
  { at: [-6.4, 0.03, 2.6], lacet: 4, roulis: -2, tangage: 3, l: 2.6 },
  { at: [12.5, 0.02, 2.5], lacet: -7, roulis: 2, tangage: -2, l: 2.2 },
];
export const PlanchesBoue: React.FC = () => (
  <group>
    {PLANCHES_BOUE.map((p, i) => (
      <mesh key={i} geometry={C} material={matBois(i % 2 ? '#7c6a52' : '#8a765a')} position={p.at} rotation={[(p.tangage * Math.PI) / 180, (p.lacet * Math.PI) / 180, (p.roulis * Math.PI) / 180, 'YXZ']} scale={[p.l, 0.06, 0.3]} castShadow receiveShadow />
    ))}
  </group>
);

export { lisse };
