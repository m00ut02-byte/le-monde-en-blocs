import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain } from '../../../maison/decors/index';
import { REPERES_PLOMBERIE } from '../../decors/index';
import { H, W } from '../../timing';
import sonsData from '../../sons.json';

// Outils communs du chapitre C2 (vidéo 15) : S05 odeurs, S06 siphon, S07 glouglou du lavabo, S08 ventilation.

export const R = REPERES_PLOMBERIE;
export const borne = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => t * t * (3 - 2 * t);
/** 0 → 1 lissé entre les images a et b */
export const entre = (f: number, a: number, b: number) => lisse(borne((f - a) / Math.max(1, b - a)));
/** 0 → 1 linéaire entre les images a et b */
export const lin = (f: number, a: number, b: number) => borne((f - a) / Math.max(1, b - a));
/** interpolation linéaire par morceaux : clés [image, valeur] triées */
export const kf = (f: number, cles: [number, number][]) => {
  if (f <= cles[0][0]) return cles[0][1];
  for (let i = 1; i < cles.length; i++) {
    const [a, va] = cles[i - 1], [b, vb] = cles[i];
    if (f <= b) return va + (vb - va) * ((f - a) / Math.max(1e-6, b - a));
  }
  return cles[cles.length - 1][1];
};

/** Caméra qui respire : petite dérive lente (amplitude en mètres, très faible : on est près du décor). */
export const vivre = (c: Cam, f: number, amp = 1): Cam => {
  const t = f / 30;
  return {
    ...c,
    pos: [c.pos[0] + amp * 0.04 * Math.sin(t * 0.9), c.pos[1] + amp * 0.03 * Math.sin(t * 1.3 + 1), c.pos[2] + amp * 0.05 * Math.sin(t * 0.7 + 2)],
    roll: (c.roll ?? 0) + amp * 0.25 * Math.sin(t * 0.6 + 0.5),
  };
};
/** secousse amortie (clac) à l'image t0 */
export const secousse = (c: Cam, f: number, t0: number, amp: number): Cam => {
  const t = f - t0;
  if (t < 0 || t > 14) return c;
  const k = amp * Math.exp(-t / 4) * Math.cos(t * 1.9);
  return { ...c, pos: [c.pos[0], c.pos[1] + k, c.pos[2]], target: [c.target[0], c.target[1] + k * 0.6, c.target[2]] };
};

/** Intérieur resserré dès le premier rendu (la salle de bain blanche se délave sinon). */
export const LOOK_C2: Look = { ...LOOKS_MAISON.printemps, exposure: 0.8, contrast: 0.2, saturation: 0.28, bloom: 0.16, vignette: 0.42 };

/** La maison ouverte de la vidéo 14 (état final), intérieur compris, + ce que le plan y ajoute. */
export const SceneMaison: React.FC<{ f: number; cam: Cam; ombre: number; children?: React.ReactNode }> = ({ f, cam, ombre, children }) => (
  <AbsoluteFill style={{ background: '#cfe1ee' }}>
    <Stage width={W} height={H} cam={cam} look={LOOK_C2} shadowSize={ombre} shadowCenter={R.centreOmbres} frame={f}>
      <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} coupe={1} />
      <InterieurMaison f={f} look="printemps" />
      {children}
    </Stage>
  </AbsoluteFill>
);

// ——— repères sonores ———
type CatSon = Record<string, { repere_s?: Record<string, number | number[]>; gain_db_conseille?: number }>;
const CAT = sonsData as unknown as CatSon;
/** image où DÉBUTE le fichier pour que son repère tombe sur `image` */
export const cale = (son: string, repere: string, image: number) => {
  const r = CAT[son]?.repere_s?.[repere];
  return image - Math.round((typeof r === 'number' ? r : 0) * 30);
};
/** gain conseillé du catalogue + correction */
export const gain = (son: string, plus = 0) => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + plus) * 10) / 10;
