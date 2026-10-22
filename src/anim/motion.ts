import { Easing, random } from 'remotion';

// Outils d'animation réutilisables : images clés avec easing, ressorts amortis, bruit doux.

export type EaseFn = (t: number) => number;
export type Key = [frame: number, value: number, ease?: EaseFn];

export const E = {
  linear: (t: number) => t,
  inOut: Easing.inOut(Easing.cubic),
  out: Easing.out(Easing.cubic),
  in: Easing.in(Easing.cubic),
  outBack: Easing.out(Easing.back(2.2)),
  inQuad: Easing.in(Easing.quad),
  outQuad: Easing.out(Easing.quad),
};

/** Images clés : chaque segment utilise l'easing de sa clé d'arrivée (inOut par défaut). */
export function kf(f: number, keys: Key[]): number {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, ease] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (f <= t1) {
      const u = t1 === t0 ? 1 : (f - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (ease ?? E.inOut)(u);
    }
  }
  return keys[keys.length - 1][1];
}

/** Rebond amorti déclenché à t0 : monte vite, oscille, s'éteint (freq en Hz, decay par seconde). */
export function wobble(f: number, t0: number, amp: number, freq = 2.4, decay = 5.5, fps = 30): number {
  const dt = (f - t0) / fps;
  if (dt < 0) return 0;
  return amp * Math.exp(-decay * dt) * Math.sin(2 * Math.PI * freq * dt);
}

/** Variante qui démarre au maximum (choc immédiat). */
export function wobbleCos(f: number, t0: number, amp: number, freq = 2.4, decay = 5.5, fps = 30): number {
  const dt = (f - t0) / fps;
  if (dt < 0) return 0;
  return amp * Math.exp(-decay * dt) * Math.cos(2 * Math.PI * freq * dt);
}

/** Bruit 1D doux (-1..1), pour les micro-mouvements au repos. */
export function noise(seed: string, t: number): number {
  const i = Math.floor(t), u = t - i;
  const a = random(`${seed}${i}`) * 2 - 1, b = random(`${seed}${i + 1}`) * 2 - 1;
  const s = u * u * (3 - 2 * u);
  return a + (b - a) * s;
}

/** Bosse 0 → 1 → 0 entre a et b (sinus). */
export const bump = (f: number, a: number, b: number) => (f <= a || f >= b ? 0 : Math.sin((Math.PI * (f - a)) / (b - a)));

/** Clignement : 1 ouvert, 0 fermé, sur 5 images. */
export const blinkAt = (f: number, t: number) => (f < t || f > t + 5 ? 1 : f < t + 2 ? 1 - (f - t) / 2 : f < t + 3 ? 0 : (f - t - 3) / 2);

/** Sauts de regard : valeurs tenues, transitions rapides (2 images). */
export function saccade(f: number, keys: [number, number][]): number {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t, val] = keys[i];
    if (f >= t + 2) v = val;
    else if (f >= t) { const u = (f - t) / 2; return v + (val - v) * u; }
  }
  return v;
}

export const deg = (d: number) => (d * Math.PI) / 180;
