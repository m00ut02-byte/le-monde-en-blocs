import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';

// Échelle PAYSAGE : 1 unité = 1 m, sol à y = 0.
// La grille des buttes est UNE fonction pure, écrite deux fois à l'identique : en JS (placement des instances)
// et en GLSL (ombres portées analytiques sur le sol et sur les buttes, sol nu au pied, caatinga lointaine).

export const ESPACEMENT = 20; // m entre deux buttes (grille hexagonale)
export const R_BUTTE = 4.5; // rayon (9 m de large)
export const H_BUTTE = 2.5; // hauteur
export const JITTER = 2.6; // désordre déterministe (m)
const DECALE = 4096; // indices toujours positifs pour le hachage (identique JS / GLSL)
const RAC3_2 = Math.sqrt(3) / 2;

export type ButteGrille = { i: number; j: number; x: number; z: number; sxz: number; sy: number; quart: number; graine: number };

/** Butte du nœud (i, j) de la grille hexagonale. Le nœud (0, 0) est la « butte du premier plan », à l'origine, sans désordre. */
export function butteGrille(i: number, j: number): ButteGrille {
  const a = i + DECALE, b = j + DECALE;
  if (i === 0 && j === 0) return { i, j, x: 0, z: 0, sxz: 1, sy: 1, quart: 0, graine: hash2(a, b, 9) };
  return {
    i,
    j,
    x: (i + 0.5 * j) * ESPACEMENT + (hash2(a, b, 1) - 0.5) * 2 * JITTER,
    z: j * ESPACEMENT * RAC3_2 + (hash2(a, b, 2) - 0.5) * 2 * JITTER,
    sxz: 0.88 + 0.24 * hash2(a, b, 3),
    sy: 0.9 + 0.2 * hash2(a, b, 4),
    quart: Math.floor(hash2(a, b, 5) * 4),
    graine: hash2(a, b, 9),
  };
}

/** Toutes les buttes dont le centre est à moins de `rayon` de (cx, cz). */
export function buttesAutour(cx: number, cz: number, rayon: number): ButteGrille[] {
  const out: ButteGrille[] = [];
  const S = ESPACEMENT, sj = S * RAC3_2;
  const j0 = Math.floor((cz - rayon) / sj) - 1, j1 = Math.ceil((cz + rayon) / sj) + 1;
  for (let j = j0; j <= j1; j++) {
    const i0 = Math.floor((cx - rayon) / S - 0.5 * j) - 1, i1 = Math.ceil((cx + rayon) / S - 0.5 * j) + 1;
    for (let i = i0; i <= i1; i++) {
      const b = butteGrille(i, j);
      if (Math.hypot(b.x - cx, b.z - cz) <= rayon) out.push(b);
    }
  }
  return out;
}

/** Distance (m) du point (x, z) au bord de la butte la plus proche (négatif = dessus). */
export function distanceButte(x: number, z: number): number {
  const sj = ESPACEMENT * RAC3_2;
  const jr = Math.round(z / sj), ir = Math.round(x / ESPACEMENT - 0.5 * jr);
  let d = 1e9;
  for (let dj = -1; dj <= 1; dj++)
    for (let di = -1; di <= 1; di++) {
      const b = butteGrille(ir + di, jr + dj);
      d = Math.min(d, Math.hypot(b.x - x, b.z - z) - R_BUTTE * b.sxz);
    }
  return d;
}

/** Profil de la butte (r normalisé 0…1 → hauteur 0…1) : dôme conique arrondi. Identique à PROFIL_GLSL. */
export const profil = (r: number) => (r >= 1 ? 0 : Math.pow(1 - Math.pow(r, 1.7), 1.2));

/** Hauteur de la surface d'une butte (sans le bruit de surface) à la distance d du centre. */
export const hauteurButte = (d: number, b: { sxz: number; sy: number } = { sxz: 1, sy: 1 }) => H_BUTTE * b.sy * profil(d / (R_BUTTE * b.sxz));

/** Direction du soleil (vers le soleil) à partir de l'azimut (0 = sud +Z, 90 = est +X) et de la hauteur, en degrés. */
export function dirSoleil(azimut: number, hauteur: number): V3 {
  const a = (azimut * Math.PI) / 180, h = (hauteur * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)];
}

// ——— GLSL commun ———

export const COMMUN_GLSL = /* glsl */ `
#define ESPACEMENT ${ESPACEMENT.toFixed(1)}
#define R_BUTTE ${R_BUTTE.toFixed(2)}
#define H_BUTTE ${H_BUTTE.toFixed(2)}
#define JITTER ${JITTER.toFixed(2)}
float hashP(int x, int y, int s) {
  uint h = uint(x) * 374761393u ^ uint(y) * 668265263u ^ uint(s + 1013) * 982451653u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= h >> 16u;
  return float(h) * (1.0 / 4294967296.0);
}
float hashV(vec2 p, int s) { return hashP(int(floor(p.x)) + 65536, int(floor(p.y)) + 65536, s); }
float bruitV(vec2 p, int s) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hashV(i, s), b = hashV(i + vec2(1.0, 0.0), s), c = hashV(i + vec2(0.0, 1.0), s), d = hashV(i + vec2(1.0, 1.0), s);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
float profilButte(float r) { return r >= 1.0 ? 0.0 : pow(1.0 - pow(r, 1.7), 1.2); }
// butte du nœud (i, j) : xy = centre, z = échelle horizontale, w = échelle verticale
vec4 butteGrille(int i, int j) {
  if (i == 0 && j == 0) return vec4(0.0, 0.0, 1.0, 1.0);
  int a = i + ${DECALE}, b = j + ${DECALE};
  float x = (float(i) + 0.5 * float(j)) * ESPACEMENT + (hashP(a, b, 1) - 0.5) * 2.0 * JITTER;
  float z = float(j) * ESPACEMENT * 0.8660254 + (hashP(a, b, 2) - 0.5) * 2.0 * JITTER;
  return vec4(x, z, 0.88 + 0.24 * hashP(a, b, 3), 0.9 + 0.2 * hashP(a, b, 4));
}
uniform vec3 uSoleil;
uniform vec4 uSauf[4];
bool estSauf(vec2 c) {
  for (int k = 0; k < 4; k++) if (uSauf[k].w > 0.5 && distance(c, uSauf[k].xy) < 1.5) return true;
  return false;
}
// ombre portée analytique des buttes sur le point pw (monde), en ignorant la butte de centre « propre »
// (et celles de uSauf, qui portent une vraie ombre). 0 = au soleil, 1 = à l'ombre.
float ombreButtes(vec3 pw, vec2 propre) {
  vec3 sd = normalize(uSoleil);
  float lh = length(sd.xz);
  if (sd.y <= 0.01 || lh < 1e-3) return 0.0;
  vec2 s2 = sd.xz / lh;
  float tanH = sd.y / lh;
  float L = min((H_BUTTE * 1.15 - pw.y) / tanH + R_BUTTE * 1.2, 70.0);
  int n = int(ceil(max(L, 0.0) / 14.0)) + 1;
  float om = 0.0;
  for (int k = 0; k < 7; k++) {
    if (k >= n) break;
    vec2 q = pw.xz + s2 * (float(k) * 14.0);
    int jr = int(floor(q.y / (ESPACEMENT * 0.8660254) + 0.5));
    int ir = int(floor(q.x / ESPACEMENT - 0.5 * float(jr) + 0.5));
    for (int m = 0; m < 7; m++) {
      ivec2 d = m == 0 ? ivec2(0, 0) : m == 1 ? ivec2(1, 0) : m == 2 ? ivec2(-1, 0) : m == 3 ? ivec2(0, 1) : m == 4 ? ivec2(0, -1) : m == 5 ? ivec2(1, -1) : ivec2(-1, 1);
      vec4 b = butteGrille(ir + d.x, jr + d.y);
      if (distance(b.xy, propre) < 1.0 || estSauf(b.xy)) continue;
      vec2 v = b.xy - pw.xz;
      float le = dot(v, s2);
      if (le < -R_BUTTE * b.z) continue;
      float perp = length(v - le * s2);
      float hd = H_BUTTE * b.w * profilButte(perp / (R_BUTTE * b.z));
      float y = pw.y + max(le, 0.0) * tanH;
      om = max(om, smoothstep(0.0, 0.35, hd - y));
    }
  }
  return om;
}
// distance au bord de la butte la plus proche (négatif = dessous) et xy = centre
vec3 butteProche(vec2 p) {
  int jr = int(floor(p.y / (ESPACEMENT * 0.8660254) + 0.5));
  int ir = int(floor(p.x / ESPACEMENT - 0.5 * float(jr) + 0.5));
  vec3 best = vec3(1e9, 0.0, 0.0);
  for (int m = 0; m < 7; m++) {
    ivec2 d = m == 0 ? ivec2(0, 0) : m == 1 ? ivec2(1, 0) : m == 2 ? ivec2(-1, 0) : m == 3 ? ivec2(0, 1) : m == 4 ? ivec2(0, -1) : m == 5 ? ivec2(1, -1) : ivec2(-1, 1);
    vec4 b = butteGrille(ir + d.x, jr + d.y);
    float dd = distance(b.xy, p) - R_BUTTE * b.z;
    if (dd < best.x) best = vec3(dd, b.xy);
  }
  return best;
}
// défrichage par bandes parallèles (bandes de 34 m le long de X, haies de 6 m conservées) : 0 = forêt, 1 = défriché
uniform float uDefriche;
float etatDefriche(vec2 p) {
  if (uDefriche <= 0.0) return 0.0;
  float W = 34.0;
  float bande = floor(p.y / W);
  float v = p.y - bande * W;
  if (v < 6.0) return 0.0;
  float hb = hashP(int(bande) + 65536, 7, 31);
  float front = clamp((p.x + 260.0) / 520.0, 0.0, 1.0);
  float t0 = 0.22 * hb + 0.74 * front;
  return smoothstep(t0, t0 + 0.035, uDefriche * 1.04);
}
`;

/** Grille des arbustes (pas 4,2 m, désordre ±1,5 m). Identique en GLSL (caatinga lointaine dessinée sur le sol). */
export const PAS_ARBUSTE = 4.2;
export function arbusteCellule(a: number, b: number) {
  const A = a + DECALE, Bb = b + DECALE;
  return {
    x: (a + 0.5) * PAS_ARBUSTE + (hash2(A, Bb, 11) - 0.5) * 3,
    z: (b + 0.5) * PAS_ARBUSTE + (hash2(A, Bb, 12) - 0.5) * 3,
    rang: hash2(A, Bb, 13), // visible si rang < densite
    genre: hash2(A, Bb, 14),
    taille: 0.72 + 0.55 * hash2(A, Bb, 15),
    rot: hash2(A, Bb, 16) * Math.PI * 2,
  };
}
export const ARBUSTE_GLSL = /* glsl */ `
#define PAS_ARBUSTE ${PAS_ARBUSTE.toFixed(2)}
vec4 arbusteCellule(int a, int b) {
  int A = a + ${DECALE}, B = b + ${DECALE};
  return vec4((float(a) + 0.5) * PAS_ARBUSTE + (hashP(A, B, 11) - 0.5) * 3.0, (float(b) + 0.5) * PAS_ARBUSTE + (hashP(A, B, 12) - 0.5) * 3.0, hashP(A, B, 13), 0.72 + 0.55 * hashP(A, B, 15));
}
`;
