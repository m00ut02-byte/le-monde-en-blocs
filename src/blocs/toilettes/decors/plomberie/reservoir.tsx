import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Bloc, Blocs, hh, lisse } from '../../../maison/decors/interieur/cubes';
import { RES } from './cotes';

// Gros plan AUTONOME du réservoir en coupe (S04) : faïence derrière, réservoir ouvert par l'avant (coupe à x = 0),
// robinet à flotteur à gauche de l'écran (+Z), clapet de chasse et trop-plein à droite, eau bleue translucide.

export type PropsReservoirCoupe = {
  /** horloge globale (ondulations, jet) */
  f: number;
  /** cycle complet : appui (0,02), l'eau part par le clapet, le flotteur descend et ouvre le robinet (≈ 0,1),
   * clapet refermé (0,44), remplissage, le flotteur remonte et coupe l'eau (0,92). */
  chasse?: number;
  /** position du repère local (la caméra `reservoir` suppose [0, 0, 0]) */
  at?: V3;
};

/** Repères temporels du cycle (pour caler les sons : appui, chasse, clapet, sifflement du robinet, « plic » du flotteur). */
export const CYCLE_CHASSE = { appui: 0.02, vide: 0.36, clapetFerme: 0.44, robinetOuvre: 0.1, coupe: 0.92 };

/** niveau d'eau (y local) au cours du cycle */
export function niveauChasse(c: number) {
  const vide = lisse(0.05, 0.36, c);
  const t = Math.min(1, Math.max(0, (c - 0.44) / (0.92 - 0.44)));
  const remplit = t * (1.15 - 0.15 * t); // presque régulier, ralentit à la fin
  return RES.plein - (RES.plein - RES.bas) * vide + (RES.plein - RES.bas) * remplit;
}

const geo = new THREE.BoxGeometry(1, 1, 1);
const cache = new Map<string, THREE.Material>();
const mat = (c: string, rough = 0.4, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const k = c + rough + JSON.stringify(opts);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...opts }));
  return cache.get(k)!;
};
const P: React.FC<{ a: V3; b: V3; c: string; rough?: number; o?: Partial<THREE.MeshStandardMaterialParameters>; ombre?: boolean }> = ({ a, b, c, rough, o, ombre = true }) => (
  <mesh geometry={geo} material={mat(c, rough, o)} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} scale={[Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])]} castShadow={ombre} receiveShadow />
);

const PORC = '#e2dfd6', SECTION = '#cfc8ba', GRIS = '#b9c1c6', ROUGE = '#d2452e', FLOTTEUR = '#f08a24', EAU = '#4aa6f2';

export const ReservoirCoupe: React.FC<PropsReservoirCoupe> = ({ f, chasse = 0, at = [0, 0, 0] }) => {
  const { zi, yi, ep, prof } = RES;
  const c = chasse;
  const niveau = niveauChasse(c);
  // bouton, levier, chaîne, clapet
  const appui = lisse(0.0, 0.03, c) * (1 - lisse(0.1, 0.16, c));
  const ouvert = lisse(0.015, 0.06, c) * (1 - lisse(0.38, 0.44, c));
  const rebondClapet = c > 0.44 && c < 0.5 ? Math.sin(((c - 0.44) / 0.06) * Math.PI) * 0.12 : 0;
  const angClapet = (ouvert * 70 + rebondClapet * 20) * (Math.PI / 180);
  // flotteur : il flotte (centre à la surface) tant que le bras le permet ; sinon il pend
  const [pz, py] = RES.pivot;
  const L = RES.bras;
  const yF = Math.max(py - L * Math.sin((55 * Math.PI) / 180), Math.min(py + 0.01, niveau + 0.012));
  const th = Math.asin(Math.max(-1, Math.min(1, (yF - py) / L)));
  const zF = pz + L * Math.cos(th);
  const ouvre = lisse(0.0, 0.06, (py + 0.004 - yF)); // ouverture du robinet selon la descente du flotteur
  const jet = ouvre * (c > 0.03 && c < 0.95 ? 1 : 0);

  const eau: Bloc[] = [], gouttes: Bloc[] = [];
  // nappe d'eau (translucide) : un seul pavé + surface plus claire qui ondule
  const onde = (0.004 + 0.006 * jet) * Math.sin(f * 0.7);
  // jet du robinet : filet bleu du bec jusqu'à la surface, gerbe de gouttes
  if (jet > 0.05) {
    const yb = py - 0.02, h = Math.max(0.01, yb - niveau);
    gouttes.push({ p: [-0.07, niveau + h / 2, pz + 0.035], s: [0.02, h, 0.016 * jet + 0.006] });
    for (let i = 0; i < 10; i++) {
      const t = (f * 0.09 + hh(i, 2)) % 1;
      const a = hh(i, 3) * Math.PI * 2;
      gouttes.push({ p: [-0.07 + Math.cos(a) * 0.02, niveau + 0.005 + Math.sin(t * Math.PI) * 0.04, pz + 0.035 + Math.sin(a) * 0.06 * t], s: 0.012 * jet * (1 - t) });
    }
  }
  // chasse : l'eau file par l'ouverture du clapet et descend vers la cuvette (filet rayé qui défile)
  const sortie = ouvert * (niveau > RES.bas + 0.005 ? 1 : 0.4);
  if (sortie > 0.05) {
    for (let k = 0; k < 14; k++) {
      const y = -0.02 - k * 0.025;
      eau.push({ p: [-0.06, y, 0.07], s: [0.05, 0.026, 0.06 * sortie], c: 0.85 + 0.25 * Math.sin(k * 1.9 + f * 1.4) });
    }
  }
  // remous au-dessus du clapet
  if (sortie > 0.2 && niveau > RES.bas + 0.02) {
    for (let i = 0; i < 8; i++) {
      const a = f * 0.5 + (i / 8) * Math.PI * 2;
      gouttes.push({ p: [-0.07, Math.min(niveau - 0.01, 0.04 + 0.03 * hh(i, 4)), 0.07 + Math.cos(a) * 0.05], s: 0.012, r: [a, 0, 0] });
    }
  }

  const lev = -appui * 0.35; // levier qui bascule
  const levBout: [number, number] = [0.075 * Math.cos(lev), 0.33 - 0.075 * Math.sin(lev)]; // bout du levier au-dessus du clapet
  const clapZ = 0.115, clapY = 0.012;
  const bout: [number, number] = [clapZ - Math.cos(angClapet) * 0.085, clapY + Math.sin(angClapet) * 0.085];
  const chaine: Bloc[] = [];
  const nC = 9;
  for (let k = 0; k <= nC; k++) {
    const t = k / nC;
    const mou = (1 - ouvert) * 0.02 * Math.sin(t * Math.PI);
    chaine.push({ p: [-0.06, bout[1] + (levBout[1] - bout[1]) * t, bout[0] + (levBout[0] - bout[0]) * t + mou], s: [0.012, 0.018, 0.01], r: [k % 2 ? 0.5 : 0, 0, 0] });
  }

  return (
    <group position={at}>
      {/* faïence du mur (derrière) et cuvette en bas */}
      {Array.from({ length: 12 }, (_, i) =>
        Array.from({ length: 10 }, (_, j) => {
          const z0 = -1.2 + i * 0.2, y0 = -0.9 + j * 0.2;
          return <P key={`${i}-${j}`} a={[-0.32, y0 + 0.004, z0 + 0.004]} b={[-0.3, y0 + 0.196, z0 + 0.196]} c={(i + j) % 4 === 0 ? '#d3e6ec' : '#e8f1f3'} rough={0.25} ombre={false} />;
        }),
      )}
      <P a={[-0.325, -0.9, -1.2]} b={[-0.322, 1.1, 1.2]} c={'#a9bcc2'} ombre={false} />
      <P a={[-0.3, -0.62, -0.32]} b={[0.16, -0.36, 0.36]} c={PORC} rough={0.3} />
      <P a={[-0.3, -0.36, -0.28]} b={[0.12, -0.33, 0.32]} c={'#ebe8e0'} rough={0.3} />
      {/* réservoir : fond, parois tranchées (section beige), couvercle */}
      <P a={[-prof - ep, -ep, -zi - ep]} b={[-prof, yi + 0.02, zi + ep]} c={PORC} rough={0.3} />
      <P a={[-prof, -ep, -zi - ep]} b={[0, yi + 0.02, -zi]} c={SECTION} rough={0.6} />
      <P a={[-prof, -ep, zi]} b={[0, yi + 0.02, zi + ep]} c={SECTION} rough={0.6} />
      <P a={[-prof, -ep, -zi]} b={[0, 0, 0.03]} c={SECTION} rough={0.6} />
      <P a={[-prof, -ep, 0.11]} b={[0, 0, zi]} c={SECTION} rough={0.6} />
      <P a={[-prof - ep - 0.01, yi + 0.02, -zi - ep - 0.012]} b={[0.008, yi + 0.055, zi + ep + 0.012]} c={'#ebe8e0'} rough={0.3} />
      <P a={[-0.11, yi + 0.055 - 0.014 * appui, -0.03]} b={[-0.03, yi + 0.075 - 0.014 * appui, 0.03]} c={'#cfd6db'} rough={0.15} />
      {/* tuyau de sortie vers la cuvette (coupé) */}
      <P a={[-0.11, -0.36, 0.03]} b={[-0.1, 0, 0.11]} c={'#68727a'} rough={0.8} />
      <P a={[-0.11, -0.36, 0.022]} b={[0, -ep, 0.032]} c={SECTION} />
      <P a={[-0.11, -0.36, 0.108]} b={[0, -ep, 0.118]} c={SECTION} />
      {/* trop-plein */}
      <P a={[-0.1, 0, 0.138]} b={[-0.04, 0.315, 0.168]} c={GRIS} rough={0.4} />
      <P a={[-0.1, 0.3, 0.134]} b={[-0.04, 0.318, 0.172]} c={'#9aa4ab'} />
      {/* clapet de chasse (charnière côté trop-plein) */}
      <group position={[-0.07, clapY, clapZ]} rotation={[angClapet, 0, 0]}>
        <P a={[-0.035, -0.008, -0.092]} b={[0.035, 0.012, 0]} c={ROUGE} rough={0.7} />
        <P a={[-0.02, 0.012, -0.06]} b={[0.02, 0.026, -0.025]} c={'#a8331f'} rough={0.7} />
      </group>
      {/* levier sous le bouton */}
      <group position={[-0.06, 0.33, 0.0]} rotation={[lev, 0, 0]}>
        <P a={[-0.008, -0.006, -0.01]} b={[0.008, 0.006, 0.075]} c={'#8d969d'} rough={0.3} />
      </group>
      <P a={[-0.07, 0.33, -0.005]} b={[-0.05, yi + 0.02, 0.005]} c={'#8d969d'} rough={0.3} />
      <Blocs blocs={chaine} couleur="#59616a" max={12} rugosite={0.4} />
      {/* robinet à flotteur : arrivée par le bas, colonne, tête, bec */}
      <P a={[-0.1, -0.36, pz - 0.02]} b={[-0.06, 0.27, pz + 0.02]} c={GRIS} rough={0.45} />
      <P a={[-0.11, -0.3, pz - 0.035]} b={[-0.05, -0.26, pz + 0.035]} c={'#8a9399'} />
      <P a={[-0.115, 0.265, pz - 0.035]} b={[-0.045, py + 0.025, pz + 0.03]} c={'#e9ecee'} rough={0.35} />
      <P a={[-0.085, py - 0.035, pz + 0.025]} b={[-0.055, py - 0.005, pz + 0.045]} c={'#d5dade'} />
      {/* bras et flotteur */}
      <group position={[-0.07, py, pz]} rotation={[-th, 0, 0]}>
        <P a={[-0.006, -0.006, 0]} b={[0.006, 0.006, L]} c={'#c9a24a'} rough={0.3} o={{ metalness: 0.5 }} />
      </group>
      <group position={[-0.07, yF, zF]}>
        <P a={[-0.04, -0.03, -0.04]} b={[0.04, 0.03, 0.04]} c={FLOTTEUR} rough={0.5} />
        <P a={[-0.03, 0.03, -0.03]} b={[0.03, 0.04, 0.03]} c={'#f6a24a'} rough={0.5} />
        <P a={[-0.03, -0.04, -0.03]} b={[0.03, -0.03, 0.03]} c={'#d9741a'} rough={0.5} />
      </group>
      {/* eau : volume translucide, surface claire */}
      {niveau > 0.004 ? (
        <>
          <mesh position={[-prof / 2 - 0.002, niveau / 2, 0]} scale={[prof - 0.006, niveau, 2 * zi - 0.004]} geometry={geo} renderOrder={4}>
            <meshStandardMaterial color={EAU} roughness={0.1} transparent opacity={0.4} depthWrite={false} emissive={'#1f6fd0'} emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[-prof / 2 - 0.002, niveau - 0.002 + onde, 0]} scale={[prof - 0.006, 0.006, 2 * zi - 0.004]} geometry={geo} renderOrder={5}>
            <meshStandardMaterial color={'#9fd4ff'} roughness={0.05} transparent opacity={0.85} emissive={'#5fb4ff'} emissiveIntensity={0.4} depthWrite={false} />
          </mesh>
        </>
      ) : null}
      <Blocs blocs={eau} couleur={EAU} emissif="#1f6fd0" force={0.35} max={20} rugosite={0.1} />
      <Blocs blocs={gouttes} couleur="#8ccaff" emissif="#4aa0ff" force={0.6} max={24} rugosite={0.1} />
    </group>
  );
};
