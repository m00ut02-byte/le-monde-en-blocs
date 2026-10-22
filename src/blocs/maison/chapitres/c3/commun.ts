import type { Cam } from '../../../kit/camera';

// Outils communs du chapitre C3 (fonctions pures de l'image).
export const borne = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => t * t * (3 - 2 * t);
/** 0 → 1 lissé entre les images a et b */
export const entre = (f: number, a: number, b: number) => lisse(borne((f - a) / Math.max(1, b - a)));
/** 0 → 1 linéaire entre les images a et b (remplissages réguliers : laine) */
export const lineaire = (f: number, a: number, b: number) => borne((f - a) / Math.max(1, b - a));

/** Caméra qui respire : petite dérive et roulis lents (amplitude en mètres, très faible : on est près du décor). */
export const vivre = (c: Cam, f: number, amp = 1): Cam => {
  const t = f / 30;
  return {
    ...c,
    pos: [c.pos[0] + amp * 0.05 * Math.sin(t * 0.9), c.pos[1] + amp * 0.04 * Math.sin(t * 1.3 + 1), c.pos[2] + amp * 0.07 * Math.sin(t * 0.7 + 2)],
    roll: (c.roll ?? 0) + amp * 0.3 * Math.sin(t * 0.6 + 0.5),
  };
};
