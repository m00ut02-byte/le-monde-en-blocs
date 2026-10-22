// La partition de la fable : chemin de la loutre, roulis, expressions, étoile, caméra (pré-calculée).
import { Polyline } from './path';
import { OtterParams, OtterGeo, buildOtter, L } from './otter';
import { Vec, kf, E, monotone, smoothstep, clamp, lerp, wobble, wobbleCos, bump, blinkAt, noise1, hash, mix, norm, sub, len, TAU } from './util';
import { waveY } from './world';

export const FPS = 30, DUR = 300, W = 1080, H = 1920;
export const STAR_REST: Vec = { x: 830, y: 2430 };
export const STAR_R = 44;

// ------------------------------------------------------------ chemin (surface y = 0)
export const PATH = new Polyline([
  { x: 2200, y: 0 }, { x: 1600, y: 0 }, { x: 1000, y: 0 }, { x: 380, y: 0 }, // 0..3 flottaison (cou au point 3)
  { x: 230, y: 110 }, { x: 160, y: 420 }, { x: 260, y: 880 }, { x: 480, y: 1380 }, { x: 680, y: 1880 }, { x: 760, y: 2260 }, { x: 880, y: 2425 }, // 4..10 descente → prise (10)
  { x: 1020, y: 2330 }, { x: 980, y: 2000 }, { x: 790, y: 1480 }, { x: 620, y: 930 }, { x: 540, y: 430 }, { x: 500, y: 60 }, { x: 440, y: -200 }, // 11..17 remontée → apogée (17)
  { x: 320, y: -50 }, { x: 120, y: 10 }, { x: -300, y: 14 }, { x: -900, y: 14 }, { x: -1500, y: 14 }, { x: -2100, y: 14 }, // 18.. retombée, glisse, repos
]);
const Df = PATH.mark(3), Dg = PATH.mark(10), Da = PATH.mark(17), Dr = PATH.mark(19) + 270;

const dFn = monotone([
  [0, Df], [100, Df], [110, Df + 40], [128, Df + 520], [170, Df + 1750], [208, Dg],
  [218, Dg + 100], [234, Dg + 1000], [250, Da], [258, Da + 260], [290, Dr], [300, Dr],
]);
export const dAt = (f: number) => dFn(f);
export const speedAt = (f: number) => dFn(f + 0.5) - dFn(f - 0.5);

// ------------------------------------------------------------ étoile
export type StarState = { x: number; y: number; mode: 'none' | 'sky' | 'sink' | 'rest' | 'held'; u: number };
const SKY_A: Vec = { x: 1250, y: -2750 }, SKY_B: Vec = { x: 60, y: 0 };
export const T_IMPACT = 78;
export function meteorPos(f: number): Vec {
  const u = clamp((f - 14) / (T_IMPACT - 14));
  const uu = u < 0.15 ? u * u / 0.15 : u - 0.075; // léger démarrage
  const k = uu / 0.925;
  return { x: lerp(SKY_A.x, SKY_B.x, k) - 160 * Math.sin(Math.PI * k), y: lerp(SKY_A.y, SKY_B.y, k) };
}
export function starState(f: number, hold: Vec | null): StarState {
  if (f < 14) return { x: 0, y: 0, mode: 'none', u: 0 };
  if (f < T_IMPACT) { const p = meteorPos(f); return { ...p, mode: 'sky', u: (f - 14) / (T_IMPACT - 14) }; }
  if (f < 152) {
    const x = kf(f, [[78, 60], [100, -40, E.inOut], [126, 260, E.inOut], [152, STAR_REST.x, E.out]]);
    const y = kf(f, [[78, 0], [88, 150, E.outQuad], [152, STAR_REST.y, E.inOut]]);
    return { x: x + 18 * Math.sin(f * 0.3), y, mode: 'sink', u: (f - 78) / 74 };
  }
  if (f < 208 || !hold) return { x: STAR_REST.x, y: STAR_REST.y + wobble(f, 152, 14, 3, 6), mode: 'rest', u: 0 };
  const k = E.out(clamp((f - 208) / 6));
  const p = mix(STAR_REST, hold, k);
  return { x: p.x, y: p.y, mode: 'held', u: k };
}

// ------------------------------------------------------------ paramètres de la loutre
export const surfaceBob = (x: number, f: number) => waveY(x, f) + 4 * Math.sin(f * 0.08);

export function otterParams(f: number): OtterParams {
  const d = dFn(f), sp = speedAt(f);
  const swim = smoothstep(5, 20, sp) * (1 - 0.35 * smoothstep(45, 80, sp));
  const ny = PATH.at(d).y;
  const starNow = starState(f, null);
  const lookAt: Vec | null = f < T_IMPACT ? meteorPos(f) : f < 208 ? { x: starNow.x, y: starNow.y } : null;
  return {
    d,
    roll: kf(f, [[0, -1], [102, -1], [124, 1, E.inOut], [250, 1], [266, -1, E.inOut]]),
    headTilt: kf(f, [[0, 34], [30, 30], [60, 42], [76, 48], [80, 56, E.out], [90, 46], [98, 6], [104, -22], [112, -30], [124, 0], [200, 8], [208, 12], [214, -6], [222, 0], [246, 10], [252, 26], [262, 34], [280, 40]]) + 2 * noise1(3, f / 25),
    swim,
    wavePhase: d / 900 + f * 0.004,
    restCurve: 18 + 3 * Math.sin(f * 0.11),
    hump: 55 * bump(f, 99, 123),
    bobY: (x) => surfaceBob(x, f),
    bobMix: (1 - swim) * smoothstep(140, 30, ny),
    blink: Math.min(blinkAt(f, 38), blinkAt(f, 70), blinkAt(f, 88, 4), blinkAt(f, 93, 4), blinkAt(f, 150), blinkAt(f, 198), blinkAt(f, 240), blinkAt(f, 296)),
    happy: Math.max(kf(f, [[209, 0], [213, 1], [228, 1], [234, 0]]), kf(f, [[262, 0], [268, 1]])),
    surprise: kf(f, [[76, 0], [80, 1, E.out], [94, 1], [100, 0]]),
    brow: kf(f, [[0, 0.2], [76, 0.2], [80, 1], [94, 1], [100, -0.6], [110, -0.6], [124, 0], [204, 0.3], [210, 1], [232, 0.2], [262, 0.5], [270, 0.8]]),
    mouthOpen: Math.max(kf(f, [[76, 0], [80, 1], [92, 1], [98, 0]]), kf(f, [[246, 0], [250, 0.8], [262, 0]])),
    squint: Math.max(kf(f, [[96, 0], [101, 0.8], [110, 0.8], [122, 0]]), kf(f, [[222, 0], [230, 0.6], [246, 0.6], [252, 0]])),
    lookAt,
    pawFold: kf(f, [[0, 1], [98, 1], [112, 0]]),
    pawHold: kf(f, [[204, 0], [210, 1]]),
    pawReach: kf(f, [[192, 0], [202, 1], [209, 0]]),
    pawPhase: d / 900 + f * 0.004,
    hindUp: Math.max(kf(f, [[0, 1], [100, 1], [118, 0]]), kf(f, [[256, 0], [268, 1]])),
    earFlick: wobble(f, 80, 1, 3, 5) + 0.3 * noise1(5, f / 15),
    whisker: 0.4 * noise1(6, f / 10) + wobble(f, 82, 1.5, 4, 6),
    headScale: 1 + 0.1 * bump(f, 79, 90),
    frame: f,
  };
}

// ------------------------------------------------------------ tables pré-calculées
export type OtterSnap = { neck: Vec; nose: Vec; chest: Vec; hold: Vec; tail: Vec; speed: number; dir: Vec };
export const OT: OtterSnap[] = [];
const geoCache = new Map<number, OtterGeo>();
export function otterGeo(f: number): OtterGeo {
  let g = geoCache.get(f);
  if (!g) { g = buildOtter(PATH, otterParams(f)); if (geoCache.size > 400) geoCache.clear(); geoCache.set(f, g); }
  return g;
}
for (let f = 0; f <= DUR + 2; f++) {
  const g = otterGeo(f);
  const tail = g.spine[g.spine.length - 1];
  OT.push({ neck: g.neck, nose: g.nose, chest: g.chest, hold: g.holdPos, tail: { x: tail.x, y: tail.y }, speed: speedAt(f), dir: { x: -g.T0.x, y: -g.T0.y } });
}
export const snap = (f: number): OtterSnap => OT[clamp(Math.round(f), 0, DUR + 2)];
export function nosAt(f: number): Vec {
  const i = clamp(Math.floor(f), 0, DUR + 1), u = f - i;
  return mix(OT[i].nose, OT[i + 1].nose, u);
}

// moments clés déduits du mouvement
function firstFrame(from: number, pred: (s: OtterSnap, f: number) => boolean) {
  for (let f = from; f <= DUR; f++) if (pred(OT[f], f)) return f;
  return DUR;
}
export const T_ENTER = firstFrame(100, (s) => s.nose.y > 25); // le museau entre dans l'eau
export const T_TAIL = firstFrame(T_ENTER, (s) => s.tail.y > 30); // la queue quitte la surface
export const T_GRAB = 208;
export const T_OUT = firstFrame(225, (s) => s.nose.y < -10); // la tête jaillit
export const T_LAND = firstFrame(T_OUT + 3, (s) => s.neck.y > -5); // retombée
export const T_TAILOUT = firstFrame(T_OUT, (s) => s.tail.y < 0);

// ------------------------------------------------------------ caméra
export type Cam = { x: number; y: number; zoom: number };
export const CAM: Cam[] = [];
{
  let cx = 560, cy = -1700;
  for (let f = 0; f <= DUR; f++) {
    const scripted = { x: kf(f, [[0, 560], [60, 560], [90, 520], [104, 470]]), y: kf(f, [[0, -1750], [22, -1450], [60, -560], [90, -210], [104, -130]]) };
    const s = OT[f];
    const follow = { x: s.neck.x + s.dir.x * 150, y: s.neck.y + s.dir.y * 150 + 50 };
    const fin = { x: 100, y: -100 };
    const wFin = smoothstep(258, 282, f);
    const wF = smoothstep(104, 126, f) * (1 - wFin);
    const wS = 1 - wF - wFin;
    const tx = wS * scripted.x + wF * follow.x + wFin * fin.x, ty = wS * scripted.y + wF * follow.y + wFin * fin.y;
    if (f < 104) { cx = tx; cy = ty; } else { cx += (tx - cx) * 0.14; cy += (ty - cy) * 0.14; }
    const zoom = kf(f, [[0, 0.72], [22, 0.74], [60, 0.9], [90, 1.22], [104, 1.3], [134, 1.0], [200, 0.98], [210, 1.12], [226, 0.95], [250, 1.08], [262, 1.16], [300, 1.24]]);
    CAM.push({ x: cx, y: cy, zoom });
  }
}
export function camAt(f: number): Cam {
  const c = CAM[clamp(f, 0, DUR)];
  const sx = wobbleCos(f, T_IMPACT, 9, 7, 9) + wobbleCos(f, T_ENTER, 5, 7, 9) + wobbleCos(f, T_GRAB, 4, 6, 8) + wobbleCos(f, T_OUT, 11, 7, 8) + wobbleCos(f, T_LAND, 6, 7, 9);
  const sy = wobbleCos(f, T_IMPACT, 6, 9, 9) + wobbleCos(f, T_ENTER, 4, 9, 9) + wobbleCos(f, T_GRAB, 3, 8, 8) + wobbleCos(f, T_OUT, 8, 9, 8) + wobbleCos(f, T_LAND, 5, 9, 9);
  return { x: c.x + sx / c.zoom, y: c.y + sy / c.zoom, zoom: c.zoom };
}
// moments où la caméra traverse la surface
export const T_CAM_DOWN = (() => { for (let f = 100; f <= DUR; f++) if (CAM[f].y > 0) return f; return 130; })();
export const T_CAM_UP = (() => { for (let f = 230; f <= DUR; f++) if (CAM[f].y < 0) return f; return 255; })();

// ------------------------------------------------------------ bulles (déterministes)
export type Bubble = { x: number; y: number; r: number; a: number };
export function bubblesAt(f: number): Bubble[] {
  const out: Bubble[] = [];
  // traînée du museau
  for (let k = 0; k < 320; k++) {
    const tk = 100 + k * 0.7;
    const dt = f - tk;
    if (dt < 0 || dt > 75) continue;
    const o = nosAt(tk);
    if (o.y < 12) continue;
    const h = hash(k, 21);
    const rise = 1.8 + h * 2.6;
    const x = o.x + 10 * Math.sin(dt * 0.22 + k) + (hash(k, 22) - 0.5) * 16;
    const y = o.y - rise * dt - 0.012 * dt * dt;
    if (y < waveY(x, f) + 4) continue;
    out.push({ x, y, r: 2.2 + hash(k, 23) * 5 + dt * 0.05, a: 0.85 * (1 - dt / 75) });
  }
  // jets d'air : entrée dans l'eau, prise de l'étoile, demi-tour
  const burst = (t0: number, n: number, seed: number, ox: number, oy: number, spread: number, life = 60) => {
    const dt = f - t0;
    if (dt < 0 || dt > life) return;
    for (let i = 0; i < n; i++) {
      const a = hash(i, seed) * TAU, r0 = hash(i, seed + 1) * spread;
      const rise = 2.5 + hash(i, seed + 2) * 3.5;
      const x = ox + Math.cos(a) * r0 * Math.min(1, dt / 8) + 8 * Math.sin(dt * 0.2 + i);
      const y = oy + Math.sin(a) * r0 * 0.6 * Math.min(1, dt / 8) - rise * dt - 0.01 * dt * dt;
      if (y < waveY(x, f) + 4) continue;
      out.push({ x, y, r: 3 + hash(i, seed + 3) * 9, a: 0.9 * (1 - dt / life) });
    }
  };
  const e = snap(T_ENTER + 2).nose;
  burst(T_ENTER + 1, 42, 300, e.x, e.y + 20, 120, 50);
  const t = snap(T_TAIL).tail;
  burst(T_TAIL, 24, 400, t.x, t.y + 10, 90, 45);
  const gnose = snap(T_GRAB).nose;
  burst(T_GRAB + 1, 18, 500, gnose.x, gnose.y, 50, 70);
  burst(T_GRAB + 12, 10, 600, snap(T_GRAB + 12).nose.x, snap(T_GRAB + 12).nose.y, 40, 60);
  return out;
}

export const otterLength = L;
export { norm, sub, len };
