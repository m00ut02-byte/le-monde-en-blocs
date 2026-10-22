import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Larve } from './Larve';
import { poseSegment, Segment } from './segment';
import { Bloc, Blocs, BlocsFondus, CAMP, clamp01, hh, lisse, mix } from './outils';

// BROCHETTES plantées derrière le feu (côté −Z) et penchées au-dessus, bâtons écartés de 0,45 m :
// à gauche 4 grosses larves dodues, au milieu un poisson entier (tête, gros œil, nageoires, queue), à droite une
// grappe de 9 pignons d'araucaria. `cuisson` 0…1 : crème / argent / beige → doré, marques de grill, filets de vapeur,
// grésillements. Vivres entre 0,6 et 1,05 m : passer `flammes={0.4}` au `<Feu>`. À regarder depuis +Z (≈ 2 m).

export type PropsBrochettes = {
  f: number;
  /** centre du foyer (défaut : feu du contrat) */
  at?: V3;
  /** degrés autour de Y (0 : plantées côté −Z, au-dessus du feu vers +Z) */
  yaw?: number;
  cuisson?: number;
  /** reflet chaud du feu sur les vivres (défaut 1 ; 0 de jour sans feu) */
  lueur?: number;
};

type Pique = { base: V3; bout: V3 };
const PIQUES: Pique[] = [
  { base: [-0.5, 0.02, -0.6], bout: [-0.45, 1.08, 0.32] },
  { base: [0.0, 0.02, -0.68], bout: [0.0, 1.12, 0.36] },
  { base: [0.5, 0.02, -0.6], bout: [0.45, 1.06, 0.32] },
];
const le = (p: Pique, u: number): V3 => [p.base[0] + (p.bout[0] - p.base[0]) * u, p.base[1] + (p.bout[1] - p.base[1]) * u, p.base[2] + (p.bout[2] - p.base[2]) * u];

export const Brochettes: React.FC<PropsBrochettes> = ({ f, at = CAMP.feu, yaw = 0, cuisson = 0, lueur = 1 }) => {
  const c = clamp01(cuisson);
  const cc = lisse(0.05, 0.95, c);
  const dir0 = poseSegment(PIQUES[0].base, PIQUES[0].bout);
  const s1 = poseSegment(le(PIQUES[1], 0.62), le(PIQUES[1], 0.95));
  const peau = mix('#a2b0a4', '#c4823c', cc);
  const dos = mix('#5f7a72', '#8a5222', cc);
  const ventre = mix('#d4ceb8', '#e0a85c', cc);
  const em = { emissive: '#ff9a50', emissiveIntensity: 0.12 * lueur };
  // ——— pignons : grappe de 9 autour du bâton ———
  const pignons: Bloc[] = [], bouts: Bloc[] = [];
  for (let i = 0; i < 9; i++) {
    const g = Math.floor(i / 3), k = i % 3;
    const p = le(PIQUES[2], 0.68 + g * 0.1);
    const a = (k / 3) * Math.PI * 2 + g;
    const q: V3 = [p[0] + 0.03 * Math.cos(a), p[1] + 0.025 * Math.sin(a), p[2] + 0.02 * Math.sin(a)];
    pignons.push({ p: q, s: [0.075, 0.034, 0.034], r: [0.2, a, 0.5 + 0.3 * hh(i, 1)], c: 0.9 + 0.2 * hh(i, 3) });
    bouts.push({ p: [q[0] + 0.032 * Math.cos(0.5), q[1] + 0.032 * Math.sin(0.5), q[2]], s: 0.024, r: [0.2, a, 0.5], c: 1 });
  }
  // ——— vapeur légère et grésillements ———
  const filets: Bloc[] = [], gresil: Bloc[] = [];
  const v = lisse(0.15, 0.4, c) * (1 - 0.5 * lisse(0.9, 1, c));
  if (v > 0.01)
    for (let i = 0; i < 12; i++) {
      const per = 45 + 20 * hh(i, 5);
      const u = ((f + hh(i, 6) * per) % per) / per;
      const src = le(PIQUES[i % 3], 0.75 + 0.1 * hh(i, 7));
      filets.push({ p: [src[0] + 0.05 * Math.sin(f * 0.07 + i) * u, src[1] + 0.06 + u * 0.45, src[2] + 0.03 * u], s: 0.02 + 0.05 * u, r: [u + i, u * 2, 0], o: (u < 0.2 ? u / 0.2 : 1 - u) * v, c: 1 });
      const g = ((f * 1.3 + i * 17) % 23) / 23;
      if (g < 0.3) gresil.push({ p: [src[0] + 0.03 * (hh(i, 8) - 0.5), src[1] - 0.04 - g * 0.15, src[2]], s: 0.012 * (1 - g / 0.3) });
    }
  const grill: Bloc[] = [];
  if (c > 0.35) for (let k = 0; k < 4; k++) grill.push({ p: [0.0, -0.06 + k * 0.04, 0.0245], s: [0.06, 0.008, 0.004], r: [0, 0, 0.6] });

  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      {PIQUES.map((p, i) => (
        <Segment key={i} a={p.base} b={p.bout} e={0.024} couleur={mix('#9a7650', '#5a3a22', 0.4 * c)} roulis={i} />
      ))}
      {/* 4 grosses larves enfilées */}
      {[0.64, 0.73, 0.82, 0.91].map((u, i) => (
        <group key={i} position={le(PIQUES[0], u)} quaternion={dir0.quaternion}>
          <Larve f={f} taille={1.45} gigote={0} cuite={cc} yeux={false} lueur={0.4 * lueur} rotation={[0, i * 25, 90]} graine={i} />
        </group>
      ))}
      {/* poisson entier : longueur le long du bâton, profil (hauteur selon X local) face à +Z, bouche en bas */}
      <group position={s1.position} quaternion={s1.quaternion}>
        <mesh castShadow>
          <boxGeometry args={[0.1, 0.22, 0.044]} />
          <meshStandardMaterial color={peau} roughness={0.45} metalness={0.15 * (1 - c)} {...em} />
        </mesh>
        <mesh position={[-0.042, 0.01, 0]}>
          <boxGeometry args={[0.03, 0.2, 0.048]} />
          <meshStandardMaterial color={dos} roughness={0.55} {...em} />
        </mesh>
        <mesh position={[0.04, -0.01, 0]}>
          <boxGeometry args={[0.028, 0.17, 0.047]} />
          <meshStandardMaterial color={ventre} roughness={0.5} {...em} />
        </mesh>
        {/* tête plus étroite, bouche */}
        <mesh position={[0, -0.135, 0]}>
          <boxGeometry args={[0.08, 0.06, 0.04]} />
          <meshStandardMaterial color={dos} roughness={0.5} {...em} />
        </mesh>
        <mesh position={[0.012, -0.172, 0]}>
          <boxGeometry args={[0.04, 0.02, 0.034]} />
          <meshStandardMaterial color={mix('#c48a7a', '#6a3a1a', cc)} roughness={0.5} />
        </mesh>
        {/* œil sur chaque flanc : blanc + pupille */}
        {[-1, 1].map((sg) => (
          <group key={sg}>
            <mesh position={[-0.008, -0.13, sg * 0.022]}>
              <boxGeometry args={[0.03, 0.03, 0.006]} />
              <meshStandardMaterial color={mix('#ddd6c2', '#e8d8b8', cc)} roughness={0.4} />
            </mesh>
            <mesh position={[-0.008, -0.13, sg * 0.0255]}>
              <boxGeometry args={[0.015, 0.016, 0.004]} />
              <meshStandardMaterial color="#161210" roughness={0.3} />
            </mesh>
          </group>
        ))}
        {/* nageoires dorsale, ventrale, et queue en V */}
        <mesh position={[-0.07, 0.02, 0]}>
          <boxGeometry args={[0.04, 0.09, 0.01]} />
          <meshStandardMaterial color={dos} roughness={0.6} />
        </mesh>
        <mesh position={[0.066, 0.03, 0]}>
          <boxGeometry args={[0.03, 0.05, 0.01]} />
          <meshStandardMaterial color={dos} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.125, 0]}>
          <boxGeometry args={[0.05, 0.04, 0.012]} />
          <meshStandardMaterial color={dos} roughness={0.6} />
        </mesh>
        {[-1, 1].map((sg) => (
          <mesh key={sg} position={[sg * 0.045, 0.165, 0]} rotation={[0, 0, sg * 0.5]}>
            <boxGeometry args={[0.05, 0.06, 0.01]} />
            <meshStandardMaterial color={dos} roughness={0.6} />
          </mesh>
        ))}
        <Blocs blocs={grill} couleur="#3a2312" max={4} />
        <group scale={[1, 1, -1]}>
          <Blocs blocs={grill} couleur="#3a2312" max={4} />
        </group>
      </group>
      <Blocs blocs={pignons} couleur={mix('#d8b888', '#9a6232', cc)} emissif="#ff9a50" force={0.12 * lueur} max={9} rugosite={0.6} ombres />
      <Blocs blocs={bouts} couleur={mix('#7a5232', '#4a2c16', c)} max={9} rugosite={0.7} />
      <Blocs blocs={gresil} couleur="#ffc070" emissif="#ff8a20" force={1.2} max={12} />
      <BlocsFondus blocs={filets} couleur="#8e867c" opacite={0.4} max={14} ordre={9} />
    </group>
  );
};
