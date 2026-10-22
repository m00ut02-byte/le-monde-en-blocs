import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Segment } from './segment';
import { Bloc, Blocs, BlocsFondus, CAMP, clamp01, hh, lisse, memo } from './outils';

// GAMELLE en métal posée sur trois pierres, au-dessus du feu. `bout` 0…1 : frémissement, bulles, gros bouillons,
// vapeur. `microbes` 0…1 : petits microbes pixel verts qui surgissent à la surface (0 → 0,2), nagent, puis sont
// happés un à un par une bulle qui monte et éclate (0,3 → 1) : à 1 il n'en reste aucun.

const R_HAUT = 0.18, R_BAS = 0.155, H = 0.22;
const Y_FOND = 0.25; // dessus des pierres : 0,245
const Y_EAU = Y_FOND + 0.165;
/** Repères (relatifs à `at`) : surface de l'eau, bord de la gamelle. */
export const GAMELLE = { yEau: Y_EAU, yBord: Y_FOND + H, rayon: R_HAUT };

const matMetal = memo(() => new THREE.MeshStandardMaterial({ color: '#9aa2a6', metalness: 0.6, roughness: 0.35, flatShading: true, side: THREE.DoubleSide }));
const matSuie = memo(() => new THREE.MeshStandardMaterial({ color: '#3a3836', metalness: 0.3, roughness: 0.7, flatShading: true }));
const geoParoi = memo(() => new THREE.CylinderGeometry(R_HAUT, R_BAS, H, 12, 1, true));
const geoFond = memo(() => new THREE.CylinderGeometry(R_BAS, R_BAS * 0.97, 0.012, 12));
const geoBord = memo(() => new THREE.CylinderGeometry(R_HAUT + 0.012, R_HAUT + 0.012, 0.018, 12, 1, true));

const N_MICROBES = 5;
const PIERRES_G = [90, 210, 330].map((d, i) => ({ a: (d * Math.PI) / 180, h: 0.225 + 0.004 * i }));

type Etat = { p: V3; s: number; bulle: number; regard: number; eclat: number };
function etatMicrobe(i: number, f: number, m: number): Etat | null {
  const apparait = 0.02 + i * 0.035;
  const capture = 0.3 + i * 0.13;
  if (m < apparait) return null;
  const pop = clamp01((m - apparait) / 0.06);
  const s = pop < 1 ? 1.25 * Math.sin(pop * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1; // petit rebond en sortant
  const ang = (i / N_MICROBES) * Math.PI * 2 + 0.5 * Math.sin(f * 0.03 + i);
  const r = 0.06 + 0.05 * hh(i, 7) + 0.015 * Math.sin(f * 0.08 + i * 2);
  const base: V3 = [r * Math.cos(ang), Y_EAU + 0.012 + 0.006 * Math.abs(Math.sin(f * 0.25 + i)), r * Math.sin(ang)];
  const k = (m - capture) / 0.14;
  if (k <= 0) return { p: base, s: Math.max(0.001, s * Math.min(1, pop * 2)), bulle: 0, regard: Math.sin(f * 0.07 + i * 3), eclat: 0 };
  if (k >= 1.25) return null;
  const monte = clamp01(k);
  return {
    p: [base[0] + 0.02 * Math.sin(k * 9 + i), base[1] + 0.05 + monte * monte * 0.42, base[2]],
    s: k < 1 ? 1 - 0.3 * monte : 0,
    bulle: k < 1 ? lisse(0, 0.15, k) : 0,
    regard: 1,
    eclat: k >= 1 ? (k - 1) / 0.25 : 0,
  };
}

export type PropsGamelle = {
  f: number;
  /** centre du foyer, au sol (défaut : feu du contrat) ; poser `<Feu flammes={0.5}>` au même endroit */
  at?: V3;
  bout?: number;
  microbes?: number;
  /** false : sans les trois pierres */
  pierres?: boolean;
};

export const Gamelle: React.FC<PropsGamelle> = ({ f, at = CAMP.feu, bout = 0, microbes = 0, pierres = true }) => {
  const b = clamp01(bout);
  const m = clamp01(microbes);
  // ——— bulles et bouillons ———
  const bulles: Bloc[] = [], bouillons: Bloc[] = [];
  const nb = Math.round(22 * lisse(0.1, 0.8, b));
  for (let i = 0; i < nb; i++) {
    const per = 14 + 16 * hh(i, 1) * (1.3 - b);
    const u = ((f + hh(i, 2) * per) % per) / per;
    const ang = hh(i, 3) * Math.PI * 2, r = 0.135 * Math.sqrt(hh(i, 4));
    const s = (0.012 + 0.02 * hh(i, 5)) * (u < 0.8 ? 0.4 + u : (1 - u) * 5 * 1.2) * (0.6 + 0.6 * b);
    bulles.push({ p: [r * Math.cos(ang), Y_EAU + 0.004 + s * 0.3, r * Math.sin(ang)], s, c: 0.95 + 0.1 * hh(i, 6) });
  }
  if (b > 0.55)
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + f * 0.05, r = 0.07 + 0.04 * hh(i, 9);
      const h = 0.025 * lisse(0.55, 1, b) * (0.5 + 0.5 * Math.sin(f * 0.6 + i * 2.1));
      bouillons.push({ p: [r * Math.cos(ang), Y_EAU + h / 2, r * Math.sin(ang)], s: [0.05, Math.max(0.002, h), 0.05], r: [0, ang, 0] });
    }
  // ——— vapeur (gris chaud translucide) ———
  const vapeur: Bloc[] = [];
  const v = lisse(0.2, 0.9, b);
  if (v > 0.01)
    for (let i = 0; i < 18; i++) {
      const per = 50 + 25 * hh(i, 11);
      const u = ((f + hh(i, 12) * per) % per) / per;
      const ang = hh(i, 13) * Math.PI * 2;
      vapeur.push({
        p: [0.1 * Math.cos(ang) + 0.08 * Math.sin(f * 0.05 + i) * u, Y_EAU + 0.1 + u * 0.9, 0.1 * Math.sin(ang) + 0.05 * u],
        s: 0.05 + 0.2 * u,
        r: [u + i, u * 2 + i, 0],
        o: (u < 0.15 ? u / 0.15 : 1 - u) * v,
        c: 0.92 + 0.12 * hh(i, 14),
      });
    }
  // ——— microbes ———
  const corps: Bloc[] = [], taches: Bloc[] = [], blancs: Bloc[] = [], pupilles: Bloc[] = [], cils: Bloc[] = [], enveloppes: Bloc[] = [], eclats: Bloc[] = [];
  if (m > 0)
    for (let i = 0; i < N_MICROBES; i++) {
      const e = etatMicrobe(i, f, m);
      if (!e) continue;
      const [x, y, z] = e.p;
      const S = 0.05 * e.s;
      if (S > 0.002) {
        const tourne = Math.sin(f * 0.15 + i) * 0.3;
        corps.push({ p: [x, y + S * 0.4, z], s: [S, S * 0.85, S], r: [0, tourne, 0.15 * Math.sin(f * 0.3 + i)], c: 0.9 + 0.2 * hh(i, 21) });
        taches.push({ p: [x - S * 0.25, y + S * 0.62, z - S * 0.3], s: S * 0.3 }, { p: [x + S * 0.3, y + S * 0.25, z - S * 0.35], s: S * 0.22 });
        // deux gros yeux vers la caméra (+Z), pupilles qui regardent à gauche, à droite
        for (const sg of [-1, 1]) {
          blancs.push({ p: [x + sg * S * 0.24, y + S * 0.55, z + S * 0.47], s: [S * 0.34, S * 0.38, S * 0.1] });
          pupilles.push({ p: [x + sg * S * 0.24 + e.regard * S * 0.07, y + S * 0.52, z + S * 0.535], s: [S * 0.15, S * 0.2, S * 0.05] });
        }
        for (let c = 0; c < 4; c++) {
          const ac = (c / 4) * Math.PI * 2 + 0.6 * Math.sin(f * 0.5 + c + i);
          cils.push({ p: [x + Math.cos(ac) * S * 0.62, y + S * (0.2 + 0.4 * (c % 2)), z + Math.sin(ac) * S * 0.62], s: [S * 0.3, S * 0.1, S * 0.1], r: [0, -ac, 0.4 * Math.sin(f * 0.7 + c)] });
        }
      }
      if (e.bulle > 0) enveloppes.push({ p: [x, y + 0.02, z], s: 0.08 * e.bulle * (1 + 0.06 * Math.sin(f * 0.9 + i)), r: [f * 0.05, f * 0.07 + i, 0], o: 0.9 });
      if (e.eclat > 0 && e.eclat < 1)
        for (let k = 0; k < 6; k++) {
          const ak = (k / 6) * Math.PI * 2;
          eclats.push({ p: [x + Math.cos(ak) * 0.07 * e.eclat, y + 0.03 + 0.04 * e.eclat * Math.sin(ak * 2), z + Math.sin(ak) * 0.07 * e.eclat], s: 0.018 * (1 - e.eclat), o: 1 - e.eclat });
        }
    }

  return (
    <group position={at}>
      {pierres
        ? PIERRES_G.map((p, i) => (
            <mesh key={i} position={[0.205 * Math.cos(p.a), 0.02 + p.h / 2, 0.205 * Math.sin(p.a)]} rotation={[0, p.a + 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.14, p.h, 0.12]} />
              <meshStandardMaterial color={['#7c766c', '#8a8378', '#6f6a62'][i]} roughness={0.95} />
            </mesh>
          ))
        : null}
      <mesh geometry={geoFond()} material={matSuie()} position={[0, Y_FOND + 0.006, 0]} castShadow />
      <mesh geometry={geoParoi()} material={matMetal()} position={[0, Y_FOND + H / 2, 0]} castShadow />
      <mesh geometry={geoBord()} material={matMetal()} position={[0, Y_FOND + H - 0.004, 0]} />
      {/* anse en fil de fer */}
      {[0, 1, 2, 3].map((k) => {
        const a0 = (k / 4) * Math.PI, a1 = ((k + 1) / 4) * Math.PI;
        const pt = (a: number): V3 => [Math.cos(a) * (R_HAUT + 0.02), Y_FOND + H - 0.02 + Math.sin(a) * 0.17, 0];
        return <Segment key={k} a={pt(a0)} b={pt(a1)} e={0.008} couleur="#6c7378" ombre={false} deborde={0.006} />;
      })}
      {/* eau (brune-verte de la rivière) */}
      <mesh position={[0, Y_EAU - 0.006, 0]}>
        <cylinderGeometry args={[R_BAS + (R_HAUT - R_BAS) * (0.165 / H) - 0.004, R_BAS - 0.004, 0.012, 12]} />
        <meshStandardMaterial color="#6b7556" roughness={0.15} metalness={0.05} emissive="#3a3020" emissiveIntensity={0.15 * b} />
      </mesh>
      <Blocs blocs={bouillons} couleur="#7c876a" max={8} rugosite={0.2} />
      <BlocsFondus blocs={bulles} couleur="#b6bea6" opacite={0.85} max={24} ordre={7} />
      <Blocs blocs={corps} couleur="#5fcf3c" emissif="#1f6a10" force={0.35} max={N_MICROBES} />
      <Blocs blocs={taches} couleur="#3d9a2a" max={N_MICROBES * 2} />
      <Blocs blocs={cils} couleur="#7fe05a" max={N_MICROBES * 4} />
      <Blocs blocs={blancs} couleur="#e4e0d2" max={N_MICROBES * 2} />
      <Blocs blocs={pupilles} couleur="#141414" max={N_MICROBES * 2} />
      <BlocsFondus blocs={enveloppes} couleur="#b4d2c2" opacite={0.4} max={N_MICROBES} ordre={8} />
      <BlocsFondus blocs={eclats} couleur="#c2cdb8" opacite={0.8} max={36} ordre={8} />
      <BlocsFondus blocs={vapeur} couleur="#b2aa9e" opacite={0.5} max={20} ordre={9} />
    </group>
  );
};
