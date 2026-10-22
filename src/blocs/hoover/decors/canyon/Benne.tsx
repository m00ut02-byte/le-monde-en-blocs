import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { Box, Joint } from '../../../kit/rig';
import type { V3 } from '../../../kit/camera';
import { yCable, CABLE } from './terrain';

// LA BENNE À BÉTON (8 t, ≈ 2,5 m de haut) pendue au câble porteur : chariot sur le câble, deux câbles de levage,
// moufle et crochet, anse, cuve tronconique en acier cerclée, trappe en dessous ; `descente` la fait descendre du
// câble au fond, `vidage` ouvre la trappe : filet de béton gris continu, éclaboussures, flaque qui s'étale.
// Sous elle (prop `fond`, défaut true) : un fond de chantier (semelle de béton, coffrages de planches, ferraillage).

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type PropsBenne = {
  /** 0 = sous le chariot (au câble) → 1 = posée au-dessus du fond */
  descente?: number;
  /** 0 = pleine, trappe fermée → 1 = vidée (la flaque de béton reste) */
  vidage?: number;
  /** image (balancement, coulée) */
  f?: number;
  /** x, z du chariot sur le câble (défaut : au-dessus du fond du canyon, au pied du futur barrage) */
  x?: number;
  z?: number;
  /** y du bas de la cuve quand descente = 1 */
  yBas?: number;
  /** y du sol où tombe le béton (dessous de la semelle si `fond`) */
  ySol?: number;
  /** fond de chantier sous la benne : semelle, coffrages, fers (défaut true) */
  fond?: boolean;
};

export const BENNE = { x: 0, z: CABLE.z, yBas: 3.6, ySol: 0, hauteur: 2.6, semelle: 0.5 };

const ACIER = '#59625e', ACIER_SOMBRE = '#363b38', JAUNE = '#c99a2a', BETON = '#7c7a75', BETON_FRAIS = '#5a5853';

/** y du bas de la cuve pour une descente donnée */
export const yBenne = (descente: number, x = BENNE.x, yBas = BENNE.yBas) => lerp(yCable(x) - 8, yBas, clamp(descente, 0, 1));

let mats: Record<string, THREE.MeshStandardMaterial> | null = null;
const M = () =>
  (mats ??= {
    acier: new THREE.MeshStandardMaterial({ color: ACIER, roughness: 0.45, metalness: 0.55, envMapIntensity: 0.6, flatShading: true, side: THREE.DoubleSide }),
    sombre: new THREE.MeshStandardMaterial({ color: ACIER_SOMBRE, roughness: 0.5, metalness: 0.5, flatShading: true }),
    beton: new THREE.MeshStandardMaterial({ color: BETON_FRAIS, roughness: 0.3, metalness: 0, envMapIntensity: 0.7 }),
    sec: new THREE.MeshStandardMaterial({ color: '#77736b', roughness: 0.9, metalness: 0 }),
    bois: new THREE.MeshStandardMaterial({ color: '#8a6440', roughness: 0.9, metalness: 0 }),
    fer: new THREE.MeshStandardMaterial({ color: '#6a3e26', roughness: 0.7, metalness: 0.3 }),
  });

/** fond de chantier : semelle 18 × 18 sèche, coffrage de planches tout autour, fers en attente, sol de boue sombre */
const Fond: React.FC<{ x: number; z: number; y: number }> = ({ x, z, y }) => {
  const m = M();
  const S = 9, h = BENNE.semelle;
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, h / 2, 0]} material={m.sec} castShadow receiveShadow>
        <boxGeometry args={[2 * S, h, 2 * S]} />
      </mesh>
      {/* coffrage : planches de 1,5 m de haut sur trois côtés, montants */}
      {[[0, -S - 0.15, 2 * S + 0.6, 0.3], [-S - 0.15, 0, 0.3, 2 * S], [S + 0.15, 0, 0.3, 2 * S]].map(([cx, cz, lx, lz], i) => (
        <group key={i}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[cx, h + 0.25 + k * 0.5, cz]} material={m.bois} castShadow receiveShadow>
              <boxGeometry args={[lx, 0.44, lz]} />
            </mesh>
          ))}
          {[-1, -0.33, 0.33, 1].map((u, k) => (
            <mesh key={'m' + k} position={[cx + (lx > 1 ? u * (lx / 2 - 0.3) : Math.sign(cx) * 0.3), h + 0.85, cz + (lz > 1 ? u * (lz / 2 - 0.3) : Math.sign(cz) * 0.3)]} material={m.bois} castShadow>
              <boxGeometry args={[0.25, 1.9, 0.25]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* fers en attente (rouille) */}
      {Array.from({ length: 16 }, (_, k) => {
        const px = -S + 1.2 + (k % 4) * ((2 * S - 2.4) / 3), pz = -S + 1.2 + Math.floor(k / 4) * ((2 * S - 2.4) / 3);
        if (Math.abs(px) < 4 && Math.abs(pz) < 4) return null;
        return (
          <mesh key={k} position={[px, h + 0.7, pz]} material={m.fer} castShadow>
            <boxGeometry args={[0.1, 1.4 + 0.4 * hash2(k, 1, 773), 0.1]} />
          </mesh>
        );
      })}
      {/* planches et tas de côté */}
      <mesh position={[S + 3, 0.3, -4]} rotation={[0, 0.3, 0]} material={m.bois} castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.6, 4.5]} />
      </mesh>
      <mesh position={[-S - 3.5, 0.5, 3]} material={m.sec} castShadow receiveShadow>
        <boxGeometry args={[2.5, 1, 2.5]} />
      </mesh>
    </group>
  );
};

export const Benne: React.FC<PropsBenne> = ({ descente = 1, vidage = 0, f = 0, x = BENNE.x, z = BENNE.z, yBas = BENNE.yBas, ySol = BENNE.ySol, fond = true }) => {
  const m = M();
  const cuve = useMemo(() => new THREE.CylinderGeometry(1.3, 0.85, 2.2, 10, 1, true), []);
  const cerclage = useMemo(() => new THREE.CylinderGeometry(1.36, 1.36, 0.22, 10), []);
  const cerclageBas = useMemo(() => new THREE.CylinderGeometry(1.0, 1.0, 0.2, 10), []);
  const dessus = useMemo(() => new THREE.CylinderGeometry(1.22, 1.22, 0.1, 10), []);
  const d = clamp(descente, 0, 1), v = clamp(vidage, 0, 1);
  // léger rebond quand la cuve s'arrête, puis elle remonte un peu en se vidant
  const arret = d > 0.97 ? Math.sin((d - 0.97) * 210) * (1 - d) * 18 : 0;
  const y = yBenne(d, x, yBas) + arret + 0.35 * v;
  // balancement de pendule (plus fort pendant la descente)
  const amp = 2.2 * (1 - d * 0.6) + 1.2 * Math.sin(Math.PI * v);
  const rx = amp * Math.sin(f * 0.11), rz = amp * 0.6 * Math.sin(f * 0.083 + 1);
  const yc = yCable(x);
  const L = yc - 1.2 - (y + 3.6);
  const ouvre = clamp(v * 6, 0, 1) * (1 - clamp((v - 0.9) * 10, 0, 1) * 0.8);
  const debit = clamp(v * 5, 0, 1) * (1 - clamp((v - 0.8) * 5, 0, 1));
  const ySurface = ySol + (fond ? BENNE.semelle : 0);
  const chute = Math.max(0.1, y - ySurface);
  return (
    <group>
      {fond ? <Fond x={x} z={z} y={ySol} /> : null}
      {/* chariot sur le câble */}
      <Box at={[x, yc - 0.4, z]} size={[3.2, 1.2, 1.6]} color={ACIER_SOMBRE} />
      <Box at={[x - 1, yc + 0.2, z]} size={[0.9, 0.9, 0.5]} color={ACIER} />
      <Box at={[x + 1, yc + 0.2, z]} size={[0.9, 0.9, 0.5]} color={ACIER} />
      {/* tout ce qui pend, pivot au crochet */}
      <group position={[x, y + 3.6, z]} rotation={[(rx * Math.PI) / 180, 0, (rz * Math.PI) / 180]}>
        {/* câbles de levage */}
        <Box at={[-0.3, L / 2 + 0.6, 0]} size={[0.07, L, 0.07]} color="#2a2a28" />
        <Box at={[0.3, L / 2 + 0.6, 0]} size={[0.07, L, 0.07]} color="#2a2a28" />
        {/* moufle jaune et crochet */}
        <Box at={[0, 0.35, 0]} size={[1.0, 0.7, 0.55]} color={JAUNE} />
        <Box at={[0, -0.15, 0]} size={[0.2, 0.35, 0.2]} color={ACIER_SOMBRE} />
        <Box at={[0.12, -0.38, 0]} size={[0.42, 0.14, 0.2]} color={ACIER_SOMBRE} />
        {/* anse : arceau accroché au crochet, fixé aux deux tourillons */}
        <Box at={[0, -0.5, 0]} size={[3.0, 0.16, 0.16]} color={ACIER_SOMBRE} />
        <Box at={[-1.45, -1.0, 0]} size={[0.16, 1.0, 0.16]} color={ACIER_SOMBRE} />
        <Box at={[1.45, -1.0, 0]} size={[0.16, 1.0, 0.16]} color={ACIER_SOMBRE} />
        <Box at={[-1.4, -1.5, 0]} size={[0.3, 0.3, 0.3]} color={ACIER} />
        <Box at={[1.4, -1.5, 0]} size={[0.3, 0.3, 0.3]} color={ACIER} />
        {/* cuve tronconique cerclée */}
        <mesh geometry={cuve} material={m.acier} position={[0, -1.4 - 1.1, 0]} castShadow receiveShadow />
        <mesh geometry={cerclage} material={m.sombre} position={[0, -1.45, 0]} castShadow />
        <mesh geometry={cerclage} material={m.sombre} position={[0, -2.2, 0]} scale={[0.9, 1, 0.9]} castShadow />
        <mesh geometry={cerclageBas} material={m.sombre} position={[0, -3.45, 0]} castShadow />
        {/* béton dans la cuve (il baisse en se vidant) */}
        {v < 0.9 ? <mesh geometry={dessus} material={m.beton} position={[0, -1.6 - 1.6 * v, 0]} scale={1 - 0.3 * v} /> : null}
        {/* trappe du fond (deux volets) */}
        <Joint at={[-0.75, -3.6, 0]} rot={[0, 0, -75 * ouvre]}>
          <Box at={[0.38, -0.06, 0]} size={[0.76, 0.12, 1.5]} color={ACIER_SOMBRE} />
        </Joint>
        <Joint at={[0.75, -3.6, 0]} rot={[0, 0, 75 * ouvre]}>
          <Box at={[-0.38, -0.06, 0]} size={[0.76, 0.12, 1.5]} color={ACIER_SOMBRE} />
        </Joint>
      </group>
      {/* coulée : filet continu qui se resserre en tombant, avec des paquets qui glissent dessus */}
      {debit > 0.02 ? (
        <>
          <mesh position={[x, y - chute / 2, z]} material={m.beton} castShadow>
            <cylinderGeometry args={[0.32 * debit + 0.05, 0.55 * debit + 0.1, chute, 8]} />
          </mesh>
          {Array.from({ length: 10 }, (_, k) => {
            const u = (k / 10 + f * 0.06) % 1;
            const s = (0.5 + 0.3 * hash2(k, 1, 771)) * debit;
            return <Box key={k} at={[x + (hash2(k, 2, 771) - 0.5) * 0.4, y - u * u * chute, z + (hash2(k, 3, 771) - 0.5) * 0.4]} size={[s, s * 1.3, s]} color={k % 2 ? BETON_FRAIS : BETON} />;
          })}
        </>
      ) : null}
      {/* éclaboussures au point d'impact */}
      {debit > 0.02
        ? Array.from({ length: 12 }, (_, k) => {
            const u = (hash2(k, 4, 772) + f * 0.07) % 1;
            const a = k * 2.4;
            const r = 0.6 + 2.4 * u;
            const s = 0.3 * (1 - u) * debit + 0.05;
            return <Box key={k} at={[x + Math.cos(a) * r, ySurface + 0.3 + 3 * u * (1 - u) * 1.6, z + Math.sin(a) * r]} size={[s, s, s]} color={BETON_FRAIS} />;
          })
        : null}
      {/* flaque de béton frais, luisante, qui s'étale en marches */}
      {v > 0.02
        ? [0, 1, 2].map((k) => {
            const r = (0.8 + 4.4 * Math.sqrt(v)) * (1 - k * 0.28);
            const h = 0.16 + 0.2 * v;
            return (
              <mesh key={k} position={[x, ySurface + h * (k + 0.5), z]} material={m.beton} castShadow receiveShadow>
                <cylinderGeometry args={[r, r, h, 12]} />
              </mesh>
            );
          })
        : null}
    </group>
  );
};

/** point du crochet (pour accrocher un regard ou Mondo) */
export const crochetBenne = (descente: number, x = BENNE.x, z = BENNE.z): V3 => [x, yBenne(descente, x) + 3.6, z];
