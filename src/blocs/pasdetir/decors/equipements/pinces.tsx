import React from 'react';
import * as THREE from 'three';
import { EtatFusee, FUSEE, pointFusee } from '../fusee';
import { COTES_EQUIP } from './cotes';
import { clamp01, lisse, matiere, ressort } from './lot';

// Pinces (bras de maintien) : 4 mâchoires massives sur la table, à 4,5 m de l'axe, qui serrent la jupe de la fusée
// puis s'ouvrent en grand avec un rebond. Fermées, elles suivent le tremblement de la fusée (etat).

const SOCLE = matiere('#4a4d50', 0.8, 0.35);
const MACHOIRE = matiere('#5f6a72', 0.6, 0.45);
const DENT = matiere('#d1912f', 0.55, 0.3);
const VERIN = matiere('#9c9a92', 0.35, 0.7);
const NOIR = matiere('#26282a', 0.7, 0.2);

const ANGLE_OUVERT = 42;
const ANGLE_GRAND = 84;
/** rayon de la charnière (le bec fermé touche la jupe à FUSEE.rayon + 4 cm) */
const R_CHARNIERE = COTES_EQUIP.pinces.rayon + 0.9;

const Boite: React.FC<{ p: [number, number, number]; s: [number, number, number]; m: THREE.Material }> = ({ p, s, m }) => (
  <mesh position={p} scale={s} material={m} castShadow receiveShadow>
    <boxGeometry args={[1, 1, 1]} />
  </mesh>
);

export type PropsPinces = {
  f: number;
  /** 0…1 : les mâchoires se referment sur la jupe (clac) */
  ferme?: number;
  /** 0…1 : elles s'ouvrent en grand, avec un rebond */
  ouvre?: number;
  /** état de la fusée : fermées, les mâchoires suivent son tremblement */
  etat?: EtatFusee;
};

export const Pinces: React.FC<PropsPinces> = ({ f, ferme = 0, ouvre = 0, etat }) => {
  const et = etat ?? { f };
  const ref = pointFusee([0, 1.5, 0], et);
  const delta = [ref[0] - FUSEE.x, ref[2] - FUSEE.z];
  const serre = lisse(ferme) * (1 - clamp01(ouvre * 4));
  const base = ANGLE_OUVERT * (1 - lisse(ferme));
  const alpha = ouvre > 0 ? base + (ANGLE_GRAND - base) * ressort(ouvre, 2.4) : base;
  const tasse = ouvre > 0 ? 1 : 1 - 0.07 * Math.sin(Math.PI * clamp01((ferme - 0.8) / 0.2));
  const a = (-alpha * Math.PI) / 180;
  return (
    <group>
      {COTES_EQUIP.pinces.centres.map((c, i) => {
        const ux = (c[0] - FUSEE.x) / COTES_EQUIP.pinces.rayon;
        const uz = (c[2] - FUSEE.z) / COTES_EQUIP.pinces.rayon;
        const psi = Math.atan2(-uz, ux);
        const lx = (delta[0] * Math.cos(psi) - delta[1] * Math.sin(psi)) * serre;
        const lz = (delta[0] * Math.sin(psi) + delta[1] * Math.cos(psi)) * serre;
        // vérin : du socle (côté extérieur) au dos de la mâchoire
        const hx = R_CHARNIERE - COTES_EQUIP.pinces.rayon, hy = 0.85;
        const dos = [hx - 1.3 * Math.sin(a), hy + 1.3 * Math.cos(a)];
        const pied = [1.75, 0.8];
        const vx = dos[0] - pied[0], vy = dos[1] - pied[1];
        const lv = Math.hypot(vx, vy);
        const av = Math.atan2(vy, vx);
        return (
          <group key={i} position={[FUSEE.x + ux * COTES_EQUIP.pinces.rayon, 0, FUSEE.z + uz * COTES_EQUIP.pinces.rayon]} rotation={[0, psi, 0]}>
            {/* socle boulonné sur la table */}
            <Boite p={[0.4, 0.41, 0]} s={[3.0, 0.78, 2.4]} m={SOCLE} />
            {[[-0.85, -0.85], [-0.85, 0.85], [1.65, -0.85], [1.65, 0.85]].map(([x, z], k) => (
              <Boite key={k} p={[x, 0.86, z]} s={[0.22, 0.14, 0.22]} m={NOIR} />
            ))}
            {/* axe de charnière */}
            <Boite p={[hx, hy, 0]} s={[0.46, 0.46, 2.0]} m={NOIR} />
            {/* vérin hydraulique */}
            <group position={[pied[0], pied[1], 0.55]} rotation={[0, 0, av]}>
              <Boite p={[lv * 0.3, 0, 0]} s={[lv * 0.6, 0.34, 0.34]} m={SOCLE} />
              <Boite p={[lv * 0.7, 0, 0]} s={[lv * 0.6, 0.2, 0.2]} m={VERIN} />
            </group>
            {/* mâchoire */}
            <group position={[hx + lx, hy, lz]} rotation={[0, 0, a]} scale={[1, tasse, 1]}>
              <Boite p={[-0.55, 1.05, 0]} s={[1.1, 2.1, 1.6]} m={MACHOIRE} />
              <Boite p={[-1.28, 1.675, 0]} s={[2.16, 0.65, 1.2]} m={MACHOIRE} />
              <Boite p={[-2.115, 1.175, 0]} s={[0.43, 0.45, 1.0]} m={DENT} />
              <Boite p={[-1.45, 2.03, 0]} s={[0.9, 0.08, 1.24]} m={DENT} />
            </group>
          </group>
        );
      })}
    </group>
  );
};
