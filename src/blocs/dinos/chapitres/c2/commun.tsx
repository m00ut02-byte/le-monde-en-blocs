import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { ForetCretace, REPERES_FORET } from '../../decors/index';
import { H, W } from '../../timing';
import sonsData from '../../sons.json';

// Outils communs du chapitre C2 (vidéo 16) : S04 la berge, S05 le Deinosuchus, S06 le feu et la gamelle.

export const RF = REPERES_FORET;
export const borne = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => t * t * (3 - 2 * t);
/** 0 → 1 lissé entre les images a et b */
export const entre = (f: number, a: number, b: number) => lisse(borne((f - a) / Math.max(1, b - a)));
/** interpolation linéaire par morceaux : clés [image, valeur] triées */
export const kf = (f: number, cles: [number, number][]) => {
  if (f <= cles[0][0]) return cles[0][1];
  for (let i = 1; i < cles.length; i++) {
    const [a, va] = cles[i - 1], [b, vb] = cles[i];
    if (f <= b) return va + (vb - va) * ((f - a) / Math.max(1e-6, b - a));
  }
  return cles[cles.length - 1][1];
};
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** point local (repère d'un objet tourné de `yaw` degrés autour de Y) → monde */
export const versMonde = (at: V3, yaw: number, p: V3): V3 => {
  const t = (yaw * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  return [at[0] + p[0] * c + p[2] * s, at[1] + p[1], at[2] - p[0] * s + p[2] * c];
};
/** sol de la forêt + 2 cm (rien n'est posé dans le plan du sol) */
export const surSol = (x: number, z: number): V3 => [x, RF.hauteurSol(x, z) + 0.02, z];

/** Caméra qui respire : petite dérive lente. */
export const vivre = (c: Cam, f: number, amp = 1): Cam => {
  const t = f / 30;
  return {
    ...c,
    pos: [c.pos[0] + amp * 0.04 * Math.sin(t * 0.9), c.pos[1] + amp * 0.03 * Math.sin(t * 1.3 + 1), c.pos[2] + amp * 0.05 * Math.sin(t * 0.7 + 2)],
    roll: (c.roll ?? 0) + amp * 0.25 * Math.sin(t * 0.6 + 0.5),
  };
};
/** secousse amortie à l'image t0 */
export const secousse = (c: Cam, f: number, t0: number, amp: number): Cam => {
  const t = f - t0;
  if (t < 0 || t > 16) return c;
  const k = amp * Math.exp(-t / 4) * Math.cos(t * 1.9);
  return { ...c, pos: [c.pos[0] + k * 0.4, c.pos[1] + k, c.pos[2]], target: [c.target[0], c.target[1] + k * 0.6, c.target[2]] };
};

/** La forêt du Crétacé (look jour) + ce que le plan y ajoute. */
export const SceneForet: React.FC<{ f: number; cam: Cam; children?: React.ReactNode }> = ({ f, cam, children }) => (
  <AbsoluteFill style={{ background: '#9fb7a0' }}>
    <Stage width={W} height={H} cam={cam} look={RF.look('jour', cam)} frame={f} {...RF.ombres(cam)}>
      <ForetCretace look="jour" f={f} />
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
