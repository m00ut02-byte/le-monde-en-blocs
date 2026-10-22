// Outils mathématiques / animation pour la fable (tout est déterministe : aucun Math.random).

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const deg = (d: number) => (d * Math.PI) / 180;

export type EaseFn = (t: number) => number;
export const E = {
  linear: (t: number) => t,
  in: (t: number) => t * t * t,
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t: number) => {
    const c = 1.9;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

export type Key = [frame: number, value: number, ease?: EaseFn];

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

/** Interpolation cubique monotone (Fritsch–Carlson) : vitesse continue, pas de dépassement. */
export function monotone(keys: [number, number][]): (t: number) => number {
  const n = keys.length;
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]);
  const d: number[] = [], m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const tau = 3 / Math.sqrt(s); m[i] = tau * a * d[i]; m[i + 1] = tau * b * d[i]; }
  }
  return (t: number) => {
    if (t <= xs[0]) return ys[0];
    if (t >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = (t - xs[i]) / h;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash entier → [0,1[ déterministe. */
export function hash(i: number, j = 0): number {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Bruit 1D lisse (-1..1). */
export function noise1(seed: number, t: number): number {
  const i = Math.floor(t), u = t - i;
  const a = hash(i, seed) * 2 - 1, b = hash(i + 1, seed) * 2 - 1;
  const s = u * u * (3 - 2 * u);
  return a + (b - a) * s;
}

/** Rebond amorti déclenché à t0 (freq Hz, decay /s), 30 fps. */
export function wobble(f: number, t0: number, amp: number, freq = 2.4, decay = 5.5): number {
  const dt = (f - t0) / 30;
  if (dt < 0) return 0;
  return amp * Math.exp(-decay * dt) * Math.sin(TAU * freq * dt);
}
export function wobbleCos(f: number, t0: number, amp: number, freq = 2.4, decay = 5.5): number {
  const dt = (f - t0) / 30;
  if (dt < 0) return 0;
  return amp * Math.exp(-decay * dt) * Math.cos(TAU * freq * dt);
}

/** Bosse 0 → 1 → 0 entre a et b. */
export const bump = (f: number, a: number, b: number) => (f <= a || f >= b ? 0 : Math.sin((Math.PI * (f - a)) / (b - a)));
/** Clignement : 1 ouvert, 0 fermé. */
export const blinkAt = (f: number, t: number, d = 5) => {
  if (f < t || f > t + d) return 1;
  const u = (f - t) / d;
  return u < 0.4 ? 1 - u / 0.4 : u < 0.55 ? 0 : (u - 0.55) / 0.45;
};
/** Impulsion exponentielle décroissante à partir de t0 (1 à t0). */
export const decay = (f: number, t0: number, k: number) => (f < t0 ? 0 : Math.exp(-(f - t0) / k));

export type Vec = { x: number; y: number };
export const v = (x: number, y: number): Vec => ({ x, y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const len = (a: Vec) => Math.hypot(a.x, a.y);
export const norm = (a: Vec): Vec => {
  const l = Math.hypot(a.x, a.y) || 1;
  return { x: a.x / l, y: a.y / l };
};
export const rot = (a: Vec, ang: number): Vec => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
};
export const perp = (a: Vec): Vec => ({ x: -a.y, y: a.x });
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
export const mix = (a: Vec, b: Vec, t: number): Vec => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
