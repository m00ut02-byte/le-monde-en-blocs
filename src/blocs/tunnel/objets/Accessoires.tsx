import React from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { BlocC, G, Halo, clamp, cles, cubeUnite, matPure, pop, vibre } from './outils';

// Accessoires de la vidéo 6 : le petit Soleil en blocs (S04), le thermomètre qui monte et éclate (S04),
// le gros chronomètre en blocs qui court jusqu'à « 42:00 » puis claque (S10, S11).

// ——— petit Soleil ———
export type PropsPetitSoleil = {
  f: number;
  position?: V3;
  /** 1 = cœur de 1,5 de côté, rayons jusqu'à 1,6 du centre */
  echelle?: number;
  /** 0…1 : il surgit (pop élastique) ; défaut 1 */
  apparition?: number;
};
export const PetitSoleil: React.FC<PropsPetitSoleil> = ({ f, position = [0, 0, 0], echelle = 1, apparition = 1 }) => {
  const [sx, sy] = pop(apparition);
  if (sx <= 0) return null;
  const bat = 0.5 + 0.5 * Math.sin(f * 0.26);
  const c = 1.5 * (1 + 0.06 * bat);
  return (
    <group position={position} scale={[echelle * sx, echelle * sy, echelle * sx]}>
      <Halo at={[0, 0, 0.2]} taille={7 + 1.2 * bat} couleur="#ffc860" opacite={0.5} />
      <group rotation={[0, 0, f * 0.012]}>
        <mesh geometry={cubeUnite()} material={matPure('#ffe890', 1.35)} scale={[c, c, c]} />
        <mesh geometry={cubeUnite()} material={matPure('#ffcf50', 1.25)} scale={[c * 0.98, c * 0.98, c * 0.9]} rotation={[0, 0, Math.PI / 4]} />
        <mesh geometry={cubeUnite()} material={matPure('#ffffff', 1.5)} position={[0, 0, 0.1]} scale={[c * 0.62, c * 0.62, c]} />
        {Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2, r = 1.42 + 0.14 * Math.sin(f * 0.3 + k * 2.1), l = k % 2 ? 0.34 : 0.5;
          return <mesh key={k} geometry={cubeUnite()} material={matPure(k % 2 ? '#ffb030' : '#ffd860', 1.3)} position={[Math.cos(a) * r, Math.sin(a) * r, 0]} rotation={[0, 0, a]} scale={[l, 0.3, 0.3]} />;
        })}
      </group>
    </group>
  );
};

// ——— thermomètre ———
export type PropsThermometre = {
  f: number;
  /** 0…1 : le rouge monte (0 → 0,7), le tube tremble et gonfle (0,55 → 0,8), il éclate à 0,8, les éclats retombent (→ 1) */
  u: number;
  /** pied du thermomètre (il mesure 3,3 de haut à l'échelle 1) */
  position?: V3;
  echelle?: number;
};
/** Fraction de `u` où le thermomètre éclate (pour caler le son). */
export const SEUIL_ECLAT = 0.8;
export const Thermometre: React.FC<PropsThermometre> = ({ f, u, position = [0, 0, 0], echelle = 1 }) => {
  const v = clamp(u);
  if (v <= 0) return null;
  const [sx, sy] = pop(v / 0.1);
  const niveau = clamp((v - 0.06) / 0.64);
  const fievre = clamp((v - 0.5) / 0.3), casse = v >= SEUIL_ECLAT;
  const tau = (v - SEUIL_ECLAT) / (1 - SEUIL_ECLAT); // 0…1 après l'éclat
  const tremble = casse ? 6 * vibre(tau * 1.4, 3) : fievre * 5 * Math.sin(f * 2.3);
  const gonfle = casse ? 1 : 1 + 0.28 * fievre * (0.7 + 0.3 * Math.sin(f * 1.7));
  const H = 2.5; // hauteur du tube
  const hTube = casse ? 1.05 : H;
  const rouge = fievre > 0.5 ? '#ff3a1e' : '#f0402a';
  const eclats: React.ReactNode[] = [];
  if (casse) {
    const t = tau * 1.1;
    for (let k = 0; k < 18; k++) {
      const r = (n: number) => hash2(k * 7 + n, n * 3, 950 + n);
      const a = r(0) * Math.PI * 2, vit = 2.2 + 3.4 * r(1);
      const p: V3 = [Math.cos(a) * vit * t * 0.9, 1.9 + (1.2 + 3.6 * r(2)) * t - 6.5 * t * t, 0.3 + Math.sin(a) * vit * t * 0.35];
      const s = (0.12 + 0.2 * r(3)) * (1 - clamp((tau - 0.75) / 0.25));
      if (s < 0.01) continue;
      eclats.push(<mesh key={k} geometry={cubeUnite()} material={matPure(k % 3 === 0 ? '#ff3a1e' : k % 3 === 1 ? '#f6f2e6' : '#bfe4f0', k % 3 === 0 ? 1.4 : 1.1)} position={p} scale={s} rotation={[r(4) * 3 + t * 7, r(5) * 3 + t * 5, 0]} />);
    }
  }
  return (
    <group position={position} scale={[echelle * sx, echelle * sy, echelle * sx]}>
      <G rot={[0, 0, tremble]}>
        {/* tube : dos blanc, joues de verre, graduations */}
        <BlocC at={[0, 0.7 + hTube / 2, -0.06]} size={[0.5, hTube, 0.2]} c="#f6f2e6" lueur={0.25} />
        {[-1, 1].map((c) => <BlocC key={c} at={[c * 0.29, 0.7 + hTube / 2, 0]} size={[0.09, hTube, 0.3]} c="#9fc8dc" lueur={0.2} />)}
        {!casse ? <BlocC at={[0, 0.7 + H + 0.07, 0]} size={[0.68, 0.14, 0.32]} c="#9fc8dc" lueur={0.2} /> : null}
        {Array.from({ length: casse ? 3 : 8 }, (_, k) => <mesh key={k} geometry={cubeUnite()} material={matPure('#3a3f52')} position={[0.16, 0.95 + k * 0.29, 0.06]} scale={[k % 2 ? 0.1 : 0.17, 0.045, 0.04]} />)}
        {casse ? [-0.2, 0, 0.2].map((x, k) => <BlocC key={k} at={[x, 0.7 + hTube + 0.08 + (k === 1 ? 0.07 : 0), -0.06]} size={[0.14, 0.2 + 0.1 * k, 0.2]} c="#f6f2e6" rot={[0, 0, (k - 1) * 14]} lueur={0.25} />) : null}
        {/* le rouge qui monte */}
        <mesh geometry={cubeUnite()} material={matPure(rouge, 1.15 + 0.3 * fievre)} position={[-0.05, 0.7 + (Math.min(niveau * (H - 0.1), hTube - 0.05)) / 2, 0.08]} scale={[0.2, Math.min(niveau * (H - 0.1), hTube - 0.05) + 0.001, 0.1]} />
        {/* le réservoir */}
        <G at={[0, 0.42, 0]} scale={gonfle}>
          <mesh geometry={cubeUnite()} material={matPure(rouge, 1.15 + 0.35 * fievre)} scale={[0.84, 0.84, 0.5]} />
          <mesh geometry={cubeUnite()} material={matPure('#ffb8a0', 1.2)} position={[-0.2, 0.2, 0.26]} scale={[0.2, 0.2, 0.04]} />
        </G>
      </G>
      {fievre > 0.3 && !casse ? <Halo at={[0, 0.5, 0.5]} taille={2.2 + 1.6 * fievre} couleur="#ff5030" opacite={0.5} /> : null}
      {casse && tau < 0.3 ? <Halo at={[0, 2, 0.6]} taille={3 + 16 * tau} couleur="#fff0d0" opacite={Math.round((1 - tau / 0.3) * 10) / 10} /> : null}
      {eclats}
    </group>
  );
};

// ——— chronomètre ———
const CHIFFRES: Record<string, string[]> = {
  '0': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['0', '1', '1', '0', '1', '1', '0'],
};

export type PropsChronometre = {
  f: number;
  /** 0…1 : l'affichage court de « 00:00 » à « 42:00 » (linéaire : adoucir côté plan si besoin) */
  temps: number;
  /** 0…1 : le claquement une fois « 42:00 » atteint (bouton enfoncé, rebond, éclats, chiffres verts) ; 0 = pas encore */
  claque?: number;
  /** minutes affichées à la fin (défaut 42) */
  minutes?: number;
  /** centre du boîtier (4,4 de large et 5,3 de haut avec le bouton, à l'échelle 1) */
  position?: V3;
  echelle?: number;
  /** 0…1 : il surgit ; défaut 1 */
  apparition?: number;
};
export const Chronometre: React.FC<PropsChronometre> = ({ f, temps, claque = 0, minutes = 42, position = [0, 0, 0], echelle = 1, apparition = 1 }) => {
  const [ax, ay] = pop(apparition);
  if (ax <= 0) return null;
  const c = clamp(claque), fini = c > 0;
  const total = fini ? minutes * 60 : Math.min(minutes * 60, Math.floor(clamp(temps) * minutes * 60));
  const mm = Math.floor(total / 60), ss = total % 60;
  const texte = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  const rebond = fini ? cles(c, [[0, 1], [0.12, 1.24], [0.32, 0.92], [0.55, 1.05], [0.8, 0.99], [1, 1]]) : 1;
  const tic = fini ? 7 * vibre(c, 3) : 1.6 * Math.sin(f * 1.3) * (temps > 0 && temps < 1 ? 1 : 0);
  const couleur = fini ? '#7dff9a' : '#fff6dc';
  const p = 0.125; // côté d'un pixel de chiffre
  const pix: React.ReactNode[] = [];
  let x = -(4 * 5 + 1 + 4) * p / 2;
  for (let i = 0; i < texte.length; i++) {
    const g = CHIFFRES[texte[i]];
    g.forEach((ligne, r) => {
      for (let q = 0; q < ligne.length; q++) {
        if (ligne[q] === '1') pix.push(<mesh key={`${i}/${r}/${q}`} geometry={cubeUnite()} material={matPure(couleur, fini ? 1.5 : 1.3)} position={[x + (q + 0.5) * p, (3 - r) * p, 0.5]} scale={[p * 0.94, p * 0.94, 0.12]} />);
      }
    });
    x += (g[0].length + 1) * p;
  }
  const eclats: React.ReactNode[] = [];
  if (fini && c < 0.7) {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.3, r = 2.6 + 3.2 * Math.sqrt(c / 0.7), s = 0.3 * (1 - c / 0.7);
      eclats.push(<mesh key={k} geometry={cubeUnite()} material={matPure(k % 2 ? '#ffd23f' : '#ffffff', 1.5)} position={[Math.cos(a) * r, Math.sin(a) * r * 1.1, 0.3]} rotation={[0, 0, a + c * 6]} scale={s} />);
    }
  }
  const enfonce = fini ? 0.16 * (1 - clamp((c - 0.25) / 0.3)) : 0;
  return (
    <group position={position} scale={[echelle * ax * rebond, echelle * ay * rebond, echelle * ax * rebond]}>
      <G rot={[0, 0, tic]}>
        {/* boîtier à pans coupés */}
        <BlocC at={[0, 0, 0]} size={[4.4, 3.2, 0.8]} c="#7a3fd0" />
        <BlocC at={[0, 0, 0]} size={[3.2, 4.4, 0.8]} c="#7a3fd0" />
        <BlocC at={[0, 0, 0]} size={[3.9, 3.9, 0.82]} c="#8a4fe0" />
        <BlocC at={[0, 0, 0.08]} size={[3.7, 2.9, 0.8]} c="#f4efe2" />
        <BlocC at={[0, 0, 0.08]} size={[2.9, 3.7, 0.8]} c="#f4efe2" />
        {/* écran */}
        <BlocC at={[0, 0, 0.12]} size={[3.5, 1.5, 0.8]} c="#141a30" />
        <BlocC at={[0, 0, 0.1]} size={[3.66, 1.66, 0.8]} c="#ffd23f" />
        {pix}
        {/* petites marques des secondes */}
        {Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2;
          if (Math.abs(Math.cos(a)) < 0.8) return null; // l'écran occupe les côtés
          const allume = !fini && Math.floor(f / 3) % 12 === k;
          return <mesh key={k} geometry={cubeUnite()} material={matPure(allume ? '#ff7a1a' : '#b9aecf', allume ? 1.4 : 1)} position={[Math.sin(a) * 1.55, Math.cos(a) * 1.55, 0.5]} scale={[0.16, 0.16, 0.06]} />;
        })}
        {/* bouton, anneau, poussoirs */}
        <BlocC at={[0, 2.38 - enfonce, 0]} size={[0.7, 0.36, 0.5]} c="#5a2ea8" />
        <BlocC at={[0, 2.72 - enfonce, 0]} size={[1.0, 0.36, 0.6]} c="#ff4d2e" />
        <G at={[-1.75, 1.75, 0]} rot={[0, 0, 45]}><BlocC at={[0, 0.16, 0]} size={[0.5, 0.42, 0.4]} c="#ffd23f" /></G>
        <G at={[1.75, 1.75, 0]} rot={[0, 0, -45]}><BlocC at={[0, 0.16, 0]} size={[0.5, 0.42, 0.4]} c="#ffd23f" /></G>
      </G>
      {fini && c < 0.35 ? <Halo at={[0, 0, 1]} taille={7 + 12 * c} couleur="#b8ffc8" opacite={Math.round((1 - c / 0.35) * 0.6 * 10) / 10} /> : null}
      {eclats}
    </group>
  );
};
