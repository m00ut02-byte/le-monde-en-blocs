import React from 'react';
import type { Cam, V3 } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { Clapot, RefletTamise } from '../../decors/Londres';
import { Lampadaire, Pont, REPERES_PONT } from '../../decors/Pont';

// Chapitre C1 « la vente » : petits outils partagés par S01, S02 et S03 (aucun état, tout est pur).

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
export const mel3 = (a: V3, b: V3, t: number): V3 => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];
/** départ et arrivée doux */
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
/** secondes du catalogue de sons → images */
export const im = (s: number) => Math.round(s * 30);

/**
 * Caméra placée pour qu'un point du monde tombe à un pixel donné de l'écran (1080 × 1920).
 * `cap` : 0 = elle regarde le nord (−Z), 90 = l'est (+X), 180 = le sud ; `plongee` en degrés vers le bas ;
 * `distance` = profondeur du point le long de l'axe (c'est aussi la mise au point : le point est net).
 */
export function cadrer(point: V3, ecran: [number, number], cap: number, plongee: number, distance: number, fov: number, bokeh = 0): Cam {
  const c = (cap * Math.PI) / 180, p = (plongee * Math.PI) / 180;
  const F: V3 = [Math.sin(c) * Math.cos(p), -Math.sin(p), -Math.cos(c) * Math.cos(p)];
  const D: V3 = [Math.cos(c), 0, Math.sin(c)];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((fov * Math.PI) / 360);
  const nx = ((ecran[0] - 540) / 960) * tv, ny = ((960 - ecran[1]) / 960) * tv;
  const pos: V3 = [0, 1, 2].map((i) => point[i] - distance * (F[i] + nx * D[i] + ny * U[i])) as V3;
  return { pos, target: [pos[0] + F[0] * distance, pos[1] + F[1] * distance, pos[2] + F[2] * distance], fov, bokeh, focus: distance };
}

/** Le pont, avec la possibilité d'ôter un lampadaire qui gêne un cadrage (`sans` : x et côté z du pied). */
const LePont: React.FC<{ sans?: [number, 1 | -1][] }> = ({ sans }) =>
  sans && sans.length ? (
    <>
      <Pont fondations="toujours" lampadaires={false} />
      {REPERES_PONT.lampadaires
        .filter((l) => !sans.some(([x, cote]) => Math.abs(l.pied[0] - x) < 0.1 && Math.sign(l.pied[2]) === cote))
        .map((l, i) => (
          <Lampadaire key={i} pied={l.pied} />
        ))}
    </>
  ) : (
    <Pont fondations="toujours" />
  );

/**
 * Le vrai pont de Londres, ses piles toujours dans l'eau, et son reflet dans la Tamise (seconde instance).
 * `dy` l'enfonce (S02). `clapot` : écume au pied des quatre piles ; `bulles` 0 → 1 quand il s'enfonce.
 * `enPlus` : ce qui est fixé au pont et descend avec lui (potence, planche…).
 */
export const PontLondres: React.FC<{ f: number; dy?: number; clapot?: number; bulles?: number; sansLampadaire?: [number, 1 | -1][]; enPlus?: React.ReactNode }> = ({ f, dy = 0, clapot = 1, bulles = 0, sansLampadaire, enPlus }) => (
  <>
    <group position={[0, dy, 0]}>
      <LePont sans={sansLampadaire} />
      {enPlus}
    </group>
    <RefletTamise>
      <group position={[0, dy, 0]}>
        <LePont sans={sansLampadaire} />
      </group>
    </RefletTamise>
    {clapot > 0 ? REPERES_PONT.piles.map((p) => <Clapot key={p.i} centre={[p.cx, 0]} demi={[1, 3.4]} f={f} force={clapot} bulles={bulles} graine={p.i} />) : null}
  </>
);

// ——— pigeon de Londres : il picore sur le pavé, sautille, et s'envole au premier choc ———
const PLUME = ['#7f8a99', '#6b7686', '#8d97a4'];
export const Pigeon: React.FC<{ f: number; at: V3; lacet?: number; graine?: number; envol?: number; fuite?: V3; taille?: number }> = ({ f, at, lacet = 0, graine = 0, envol = -1, fuite = [-1, 0, -0.4], taille = 1 }) => {
  const g = graine * 1.7;
  const vole = envol >= 0;
  // au sol : il picore par salves (la tête plonge), fait un petit pas de temps en temps
  const cycle = (f * 0.085 + g) % 3;
  const picore = !vole && cycle < 1.2 ? Math.abs(Math.sin(cycle * Math.PI * 2.5)) : 0;
  const pas = !vole && cycle > 2.2 ? Math.abs(Math.sin((cycle - 2.2) * Math.PI * 2.5)) : 0;
  const t = Math.max(0, envol);
  const pos: V3 = vole ? [at[0] + fuite[0] * 0.16 * t, at[1] + 0.05 * t + 0.006 * t * t, at[2] + fuite[2] * 0.16 * t] : [at[0], at[1] + 0.03 * pas, at[2]];
  const cap = vole ? (Math.atan2(fuite[0], fuite[2]) * 180) / Math.PI : lacet + 14 * Math.sin(f * 0.05 + g);
  const aile = vole ? 62 * Math.sin(t * 1.9 + g) : 0;
  const c = PLUME[graine % PLUME.length];
  return (
    <Joint at={pos} rot={[vole ? -18 : 14 * picore, cap, 0]} scale={taille * (vole ? 1 : 1 + 0.06 * pas)}>
      <Box size={[0.15, 0.13, 0.26]} at={[0, 0.13, 0]} color={c} />
      <Box size={[0.1, 0.04, 0.12]} at={[0, 0.16, -0.18]} color="#59626f" />
      <Joint at={[0, 0.18, 0.1]} rot={[vole ? 0 : 55 * picore, 0, 0]}>
        <Box size={[0.1, 0.12, 0.1]} at={[0, 0.07, 0.03]} color="#5d6877" />
        <Box size={[0.1, 0.03, 0.105]} at={[0, 0.015, 0.03]} color="#7a9c8b" />
        <Box size={[0.035, 0.03, 0.06]} at={[0, 0.07, 0.11]} color="#d9a441" />
        <Box size={[0.105, 0.03, 0.03]} at={[0, 0.1, 0.05]} color="#f08a3c" />
      </Joint>
      {[1, -1].map((sx) => (
        <Joint key={sx} at={[sx * 0.075, 0.17, 0]} rot={[0, 0, sx * aile]}>
          <Box size={vole ? [0.2, 0.025, 0.17] : [0.03, 0.09, 0.2]} at={vole ? [sx * 0.1, 0, 0] : [sx * 0.012, -0.03, -0.02]} color="#69737f" />
        </Joint>
      ))}
      {vole ? null : (
        <>
          <Box size={[0.02, 0.07, 0.02]} at={[0.035, 0.035, 0]} color="#c8553f" />
          <Box size={[0.02, 0.07, 0.02]} at={[-0.035, 0.035, 0]} color="#c8553f" />
        </>
      )}
    </Joint>
  );
};

// ——— échelle de crue : un poteau gradué planté dans le lit du fleuve (il ne bouge pas : le pont, lui, descend) ———
const BLANC = '#f1ece0', ROUGE = '#c3291f', NOIR = '#22262b';
export const EchelleCrue: React.FC<{ at: V3; haut?: number; lacet?: number }> = ({ at, haut = 3.6, lacet = 0 }) => {
  const n = Math.round(haut / 0.2);
  return (
    <Joint at={at} rot={[0, lacet, 0]}>
      <Box size={[0.14, haut + 1.2, 0.14]} at={[0, haut / 2 - 0.6, -0.1]} color="#5b4630" />
      <Box size={[0.42, haut, 0.06]} at={[0, haut / 2, 0]} color={BLANC} />
      {Array.from({ length: n }, (_, k) => {
        const grand = k % 5 === 0;
        return <Box key={k} size={[grand ? 0.3 : 0.16, 0.05, 0.02]} at={[grand ? -0.05 : -0.12, 0.2 * k + 0.1, 0.035]} color={grand ? ROUGE : NOIR} />;
      })}
      <Box size={[0.5, 0.08, 0.1]} at={[0, haut + 0.04, 0]} color={ROUGE} />
    </Joint>
  );
};
