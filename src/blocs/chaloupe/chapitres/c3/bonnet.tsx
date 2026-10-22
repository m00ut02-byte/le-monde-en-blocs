import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import type { PoseMondo } from '../../../marque';

// Bonnet de laine de Mondo (S10) : posé sur sa tête, puis sa lune le saisit par le pompon et le retire ; il pend
// ensuite sous la lune, à côté de lui, et se balance doucement. Pavés de laine (côtes en relief sur le revers).

const LAINE = '#7d2b28';
const REVERS = '#622220';
const POMPON = '#c9b9a6';

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(c: string): THREE.MeshStandardMaterial {
  let m = mats.get(c);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0 });
    mats.set(c, m);
  }
  return m;
}

/** Les pavés du bonnet, en fractions du diamètre de Mondo, origine au centre de son corps (bonnet sur la tête). */
const PAVES: { c: V3; s: V3; m: string }[] = [
  { c: [0, 0.335, 0], s: [0.9, 0.12, 0.9], m: REVERS }, // revers
  { c: [0, 0.455, -0.02], s: [0.8, 0.13, 0.8], m: LAINE },
  { c: [0, 0.555, -0.03], s: [0.6, 0.09, 0.6], m: LAINE },
  { c: [0, 0.625, -0.03], s: [0.34, 0.06, 0.34], m: LAINE },
  { c: [0, 0.69, -0.03], s: [0.2, 0.17, 0.2], m: POMPON }, // pompon
  // côtes du revers (petites saillies verticales)
  ...[-0.3, -0.1, 0.1, 0.3].map((x): { c: V3; s: V3; m: string } => ({ c: [x, 0.335, 0.455], s: [0.07, 0.11, 0.02], m: LAINE })),
];
/** hauteur du pompon (fraction du diamètre) : point de prise de la lune */
const PRISE = 0.69;

const deg = (d: number) => (d * Math.PI) / 180;

export const BonnetMondo: React.FC<{
  pose: PoseMondo;
  /** 0 = sur la tête, 1 = tenu par la lune (passage en quelques images) */
  tenu: number;
  /** balancement quand il pend (degrés) */
  balance?: number;
}> = ({ pose, tenu, balance = 0 }) => {
  if (!pose.visible) return null;
  const D = pose.diametre;
  // sur la tête : même repère que le corps (lacet puis tangage / roulis, ordre YXZ)
  const surTete = { p: pose.centre, r: [deg(pose.rot[0]), deg(pose.rot[1]), deg(pose.rot[2])] as V3 };
  // tenu : le pompon sous la lune, le bonnet pend à la verticale (il garde le lacet du corps)
  // (décalé vers l'extérieur, du côté de la lune, pour ne jamais passer devant son visage)
  const ext = 0.28 * D;
  const sousLune: V3 = [pose.lune[0] + pose.X[0] * ext, pose.lune[1] - pose.luneCote * 0.35 - PRISE * D, pose.lune[2] + pose.X[2] * ext];
  const t = Math.max(0, Math.min(1, tenu));
  const p: V3 = [
    surTete.p[0] + (sousLune[0] - surTete.p[0]) * t,
    surTete.p[1] + (sousLune[1] - surTete.p[1]) * t,
    surTete.p[2] + (sousLune[2] - surTete.p[2]) * t,
  ];
  const r: V3 = [surTete.r[0] * (1 - t), surTete.r[1], surTete.r[2] * (1 - t) + deg(balance) * t];
  // quand il pend, le pivot est le pompon (il se balance autour de la prise)
  const pivot = PRISE * D * t;
  return (
    <group position={[p[0], p[1] + pivot, p[2]]} rotation={[r[0], r[1], r[2], 'YXZ']}>
      <group position={[0, -pivot, 0]}>
        {PAVES.map((b, i) => (
          <mesh key={i} position={[b.c[0] * D, b.c[1] * D, b.c[2] * D]} material={mat(b.m)} castShadow receiveShadow>
            <boxGeometry args={[b.s[0] * D, b.s[1] * D, b.s[2] * D]} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
