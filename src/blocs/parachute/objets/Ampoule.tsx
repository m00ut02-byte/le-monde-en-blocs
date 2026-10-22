import React from 'react';
import * as THREE from 'three';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { clamp, lerp } from './outils';

// L'ampoule de l'idée, en blocs : un verre en cinq étages de pavés, un culot gris strié, un plot.
// Prop `allume` 0 → 1 : le verre passe du gris bleuté au jaune chaud, il rayonne (halo du look), huit rayons
// jaillissent autour et une lampe éclaire ce qui est dessous (le visage du garde).
// Origine : le CENTRE du verre. Hauteur totale 0,7 à l'échelle 1 ; elle fait face à +Z.

const U = 0.07;
const cube = new THREE.BoxGeometry(1, 1, 1);
const verres = new Map<number, THREE.MeshStandardMaterial>();
const VERRE_ETEINT = new THREE.Color('#cfd8de'), VERRE_ALLUME = new THREE.Color('#fff3b0'), LUEUR = new THREE.Color('#ffc21f');
function matVerre(a: number, ton: number): THREE.MeshStandardMaterial {
  const n = Math.round(clamp(a) * 24) * 10 + ton;
  let m = verres.get(n);
  if (!m) {
    const k = Math.round(clamp(a) * 24) / 24;
    m = new THREE.MeshStandardMaterial({ color: VERRE_ETEINT.clone().lerp(VERRE_ALLUME, k).multiplyScalar(1 - ton * 0.06), roughness: 0.25, metalness: 0, envMapIntensity: 0.9 });
    m.emissive = LUEUR.clone();
    m.emissiveIntensity = k * (2.6 - ton * 0.5);
    verres.set(n, m);
  }
  return m;
}
const unis = new Map<string, THREE.MeshStandardMaterial>();
const uni = (c: string, metal = 0) => {
  let m = unis.get(c + metal);
  if (!m) unis.set(c + metal, (m = new THREE.MeshStandardMaterial({ color: c, roughness: metal ? 0.4 : 0.8, metalness: metal, envMapIntensity: 0.8 })));
  return m;
};
let matRayon: THREE.MeshBasicMaterial | null = null;

export type PropsAmpoule = {
  /** centre du verre */
  position?: V3;
  /** 0 = éteinte … 1 = allumée (les valeurs intermédiaires servent au clignotement de l'allumage) */
  allume?: number;
  /** image courante : elle flotte, penche un peu, ses rayons palpitent */
  f?: number;
  /** échelle (1 = 0,7 de haut) ; s'en servir pour le « pop » d'apparition */
  echelle?: number;
  /** rotation en degrés [tangage, lacet, roulis] */
  rotation?: V3;
  /** les huit rayons (défaut true) */
  rayons?: boolean;
  /** force de la lampe qui éclaire les alentours quand elle est allumée (défaut 1 ; 0 = aucune lampe) */
  lumiere?: number;
};

// étages du verre, de bas en haut : [largeur en U, hauteur en U]
const ETAGES: [number, number][] = [[3, 1], [5, 1], [7, 3], [5, 1], [3, 1]];
const H_VERRE = ETAGES.reduce((s, e) => s + e[1], 0) * U;

export const Ampoule: React.FC<PropsAmpoule> = ({ position = [0, 0, 0], allume = 0, f = 0, echelle = 1, rotation = [0, 0, 0], rayons = true, lumiere = 1 }) => {
  const a = clamp(allume);
  matRayon ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.55), toneMapped: false });
  // elle flotte et dodeline
  const flotte = 0.035 * Math.sin(f * 0.13), penche = 5 * Math.sin(f * 0.09 + 0.6);
  let y = -H_VERRE / 2;
  const blocs = ETAGES.map(([w, h], i) => {
    const c = y + (h * U) / 2;
    y += h * U;
    return <mesh key={i} geometry={cube} material={matVerre(a, i % 2)} position={[0, c, 0]} scale={[w * U, h * U + 0.001, w * U]} castShadow={a < 0.5} />;
  });
  const k = clamp((a - 0.45) / 0.55);
  return (
    <Joint at={[position[0], position[1] + flotte, position[2]]} rot={[rotation[0], rotation[1], rotation[2] + penche]} scale={echelle}>
      {blocs}
      {/* reflet : un pixel blanc sur le verre */}
      <mesh geometry={cube} material={uni('#ffffff')} position={[-2 * U, 1.2 * U, 3.52 * U]} scale={[U, 2 * U, 0.02]} />
      {/* filament */}
      <mesh geometry={cube} material={a > 0.3 ? matRayon : uni('#5a5148')} position={[0, -0.3 * U, 3.52 * U]} scale={[3 * U, U * 0.6, 0.02]} />
      {/* culot strié et plot */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={cube} material={uni(i % 2 ? '#7d8188' : '#a9adb3', 0.6)} position={[0, -H_VERRE / 2 - (i + 0.5) * U * 0.8, 0]} scale={[(i % 2 ? 2.6 : 3) * U, U * 0.8, (i % 2 ? 2.6 : 3) * U]} castShadow />
      ))}
      <mesh geometry={cube} material={uni('#3d3f44', 0.4)} position={[0, -H_VERRE / 2 - 2.9 * U, 0]} scale={[1.4 * U, U, 1.4 * U]} />
      {/* rayons : ils jaillissent quand elle s'allume, palpitent un sur deux et tournent lentement */}
      {rayons && k > 0.01
        ? Array.from({ length: 8 }, (_, i) => {
            const ang = i * 45 + f * 0.9;
            const long = (i % 2 ? 2.2 : 3.2) * U * (1 + 0.28 * Math.sin(f * 0.42 + i * 2.1)) * lerp(0.2, 1, k);
            const r0 = 5.6 * U;
            return (
              <Joint key={i} at={[0, 0.2 * U, 0]} rot={[0, 0, ang]}>
                <mesh geometry={cube} material={matRayon!} position={[0, r0 + long / 2, 0]} scale={[U * 0.85, long, U * 0.85]} />
              </Joint>
            );
          })
        : null}
      {lumiere > 0 && a > 0.02 ? <pointLight color="#ffd27a" intensity={a * 9 * lumiere} distance={7} decay={1.6} position={[0, 0, 0.6]} /> : null}
    </Joint>
  );
};

/**
 * Allumage : t = images depuis le « ding » → { allume, echelle }. Elle surgit (pop avec dépassement),
 * clignote deux fois comme un néon qui hésite, puis reste allumée en palpitant à peine.
 */
export function allumageAmpoule(t: number): { allume: number; echelle: number } {
  if (t < 0) return { allume: 0, echelle: 0.0001 };
  const echelle = 1 - Math.exp(-t / 1.8) * Math.cos(t * 0.75) + 0.0001;
  const allume = t < 4 ? 0 : t < 6 ? 0.75 : t < 8 ? 0.12 : t < 10 ? 0.9 : t < 11 ? 0.4 : 1 - 0.05 * (0.5 + 0.5 * Math.sin(t * 0.5));
  return { allume, echelle };
}
