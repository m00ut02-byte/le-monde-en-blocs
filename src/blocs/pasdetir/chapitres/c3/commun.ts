import type { Cam, V3 } from '../../../kit/camera';

// Outils communs du chapitre C3 (fonctions pures de l'image GLOBALE).
export const borne = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => t * t * (3 - 2 * t);
/** 0 → 1 lissé entre les images a et b */
export const entre = (f: number, a: number, b: number) => lisse(borne((f - a) / Math.max(1, b - a)));
/** 0 → 1 linéaire entre les images a et b */
export const lineaire = (f: number, a: number, b: number) => borne((f - a) / Math.max(1, b - a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** interpolation entre deux caméras */
export const camEntre = (a: Cam, b: Cam, t: number): Cam => ({
  ...a,
  pos: mix3(a.pos, b.pos, t),
  target: mix3(a.target, b.target, t),
  fov: mix(a.fov ?? 50, b.fov ?? 50, t),
});
export const cam = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov, near: 0.3, far: 6000 });

/** État du pas de tir pendant tout C3 (après C2) : tranchée creusée, écorché ouvert, déflecteur posé. */
export const SOL_C3 = { tranchee: 1, ecorche: 1, deflecteur: 1 } as const;
/** Fusée pleine (C2 finit avec les réservoirs remplis et le givre) ; la coupe est refermée dès S07. */
export const FUSEE_C3 = { coupe: 0, remplissage: 1, givre: 1 } as const;

/**
 * Anti-clignotement : le bec des pinces serrées est à r ≈ 3,04 (notice équipements) alors que la jupe de la fusée a un
 * rayon de 3,3 (notice fusée) : bec et jupe se croisent presque à plat et clignotent (hachures jaunes, vues en S09).
 * Sans toucher aux briques, le chapitre écarte les pinces de 10 % autour de l'axe (x, z seulement) : bec à r ≈ 3,34.
 */
export const ECART_PINCES = 1.1;
