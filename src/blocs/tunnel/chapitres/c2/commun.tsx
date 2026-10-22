import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';
import sons from '../../sons.json';

// Outils communs aux deux plans du chapitre C2 (S04 le centre aussi chaud que le Soleil, S05 le saut).

export const W = LARGEUR;
export const H = HAUTEUR;

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ——— sons ———
type Catalogue = Record<string, { gain_db_conseille?: number }>;
/** Gain ABSOLU d'un repère : le gain conseillé du catalogue plus un écart en dB (négatif = plus discret). */
export const gain = (son: string, ecart: number): number => Math.round((((sons as unknown as Catalogue)[son]?.gain_db_conseille ?? 0) + ecart) * 10) / 10;
/** un nombre de secondes du catalogue, en images */
export const im = (s: number) => Math.round(s * 30);

// ——— poussière : une bouffée de petits cubes qui jaillit, freine, puis retombe (fonction pure de t) ———
const hasard = (i: number, k: number, graine: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7 + graine * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const POUSSIERE = ['#e2d6b4', '#cdbf9a', '#b9ab88', '#efe6cc', '#9aa58a'];
export type PropsBouffee = {
  /** images écoulées depuis le départ (peut être fractionnaire) */
  t: number;
  at: V3;
  n?: number;
  /** demi-étalement du départ [x, y, z] */
  etal?: V3;
  /** direction moyenne du jet (unitaire à peu près) et ouverture */
  vers?: V3;
  force?: number;
  duree?: number;
  taille?: number;
  /** hauteur du sol : les grains s'y posent ; absent = ils tombent (dans le trou) */
  sol?: number;
  graine?: number;
};
export const Bouffee: React.FC<PropsBouffee> = ({ t, at, n = 12, etal = [0.3, 0.03, 0.1], vers = [0, 1, 0], force = 1, duree = 30, taille = 1, sol, graine = 1 }) => {
  if (t < 0 || t > duree) return null;
  const s = t / 30;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => hasard(i, k, graine);
        const v0 = force * (0.9 + 1.5 * r(1));
        const frein = 3.2;
        const parcours = (v0 * (1 - Math.exp(-frein * s))) / frein;
        const d: V3 = [vers[0] + (r(2) - 0.5) * 1.5, vers[1] + (r(3) - 0.2) * 0.9, vers[2] + (r(4) - 0.5) * 1.5];
        const x = t / duree;
        const env = Math.sqrt(sat(x / 0.12)) * (x > 0.6 ? 1 - Math.pow((x - 0.6) / 0.4, 2) : 1);
        const c = taille * (0.06 + 0.09 * r(5)) * env;
        let y = at[1] + (r(7) * 2 - 1) * etal[1] + d[1] * parcours - 1.5 * s * s;
        if (sol !== undefined) y = Math.max(sol + c / 2, y);
        const p: V3 = [at[0] + (r(6) * 2 - 1) * etal[0] + d[0] * parcours, y, at[2] + (r(8) * 2 - 1) * etal[2] + d[2] * parcours];
        if (c <= 0.005) return null;
        return (
          <Joint key={i} at={p} rot={[r(9) * 90 + t * 9, r(10) * 360 + t * 7, 0]}>
            <Box size={[c, c, c]} color={POUSSIERE[Math.floor(r(11) * POUSSIERE.length)]} />
          </Joint>
        );
      })}
    </>
  );
};
