import type { Look } from '../../../kit/Stage';
import { LOOKS_SOL } from '../../decors/index';

// Outils communs du chapitre C3 (fonctions pures de l'image).
export const borne = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => t * t * (3 - 2 * t);
/** 0 → 1 lissé entre les images a et b */
export const entre = (f: number, a: number, b: number) => lisse(borne((f - a) / Math.max(1, b - a)));
/** 0 → 1 linéaire entre les images a et b */
export const lineaire = (f: number, a: number, b: number) => borne((f - a) / Math.max(1, b - a));

/** Lumière de jour du chapitre (celle de la brique sol-ville) ; un rien moins exposée en coupe haute (béton clair). */
export const LOOK_C3: Look = LOOKS_SOL.jour;
export const LOOK_C3_COUPE: Look = { ...LOOKS_SOL.jour, exposure: 0.84 };

/** État de la tour pendant tout le chapitre (après C2 : ossature, noyau ; vitres et paratonnerre plus tard). */
export const TOUR_C3 = { beton: 0, acier: 1, noyau: 1, vitres: 0, paratonnerre: 0 } as const;
