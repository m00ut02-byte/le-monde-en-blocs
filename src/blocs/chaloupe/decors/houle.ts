// Houle de la vidéo 11 — fonction PARTAGÉE (propriété de l'agent « mer », signatures figées par le contrat).
// La mer, la chaloupe, le canot, le trois-mâts, les glaçons et les personnages l'utilisent tous pour bouger ensemble.
//
// Version affinée : 5 trains de vagues directionnels (houle longue qui arrive de −Z vers +Z, plus des mers croisées
// plus courtes), crêtes pointues et creux plats (correction de Stokes, plus marquée par gros temps). La MÊME formule
// existe en GLSL (`GLSL_HOULE`, générée à partir du même tableau) : la surface dessinée par <Mer> et les objets posés
// avec poseSurHoule ne se décollent jamais (à moins de 250 m du centre de la mer ; au-delà la mer s'aplatit).

/** Un train de vagues : [part de l'amplitude, direction de propagation (rad, 0 = +X, π/2 = +Z), longueur d'onde (m), phase]. */
type Train = readonly [number, number, number, number];
const TRAINS: readonly Train[] = [
  [0.5, 1.62, 22, 0],
  [0.27, 2.2, 14, 1.3],
  [0.16, 0.95, 8.5, 2.1],
  [0.08, 2.75, 5, 0.7],
  [0.05, 0.3, 3.2, 4.0],
];
const G = 9.8;
const RALENTI = 0.72; // les vagues « blocs » se lisent mieux un peu plus lentes que la physique
const VAGUES = TRAINS.map(([a, dir, L, ph]) => {
  const k = (2 * Math.PI) / L;
  return { a, dx: Math.cos(dir), dz: Math.sin(dir), k, w: Math.sqrt(G * k) * RALENTI, ph };
});

/** Amplitude d'ensemble (m) pour une `force` 0…1 : 0,12 m mer d'huile, ≈ 1,1 m tempête. */
export const amplitudeHoule = (force: number) => 0.12 + 0.95 * Math.max(0, Math.min(1.2, force));
/** Part de la correction de Stokes (crêtes pointues) : nulle par calme, franche par gros temps. */
const stokes = (force: number) => 0.32 * Math.max(0, Math.min(1.2, force));

/** Hauteur de la surface (m) au point (x, z) à l'instant t (secondes). `force` 0 = mer calme, 1 = grosse houle de tempête. */
export function houle(x: number, z: number, t: number, force = 0.6): number {
  const A = amplitudeHoule(force), q = stokes(force);
  let h = 0;
  for (const v of VAGUES) {
    const u = v.k * (v.dx * x + v.dz * z) - v.w * t + v.ph;
    h += v.a * (Math.sin(u) - q * Math.cos(2 * u));
  }
  return A * h;
}

/** Pente de la surface (dh/dx, dh/dz) au point (x, z) : pour orienter un petit objet ou une normale. */
export function penteHoule(x: number, z: number, t: number, force = 0.6): [number, number] {
  const A = amplitudeHoule(force), q = stokes(force);
  let gx = 0, gz = 0;
  for (const v of VAGUES) {
    const u = v.k * (v.dx * x + v.dz * z) - v.w * t + v.ph;
    const d = v.a * v.k * (Math.cos(u) + 2 * q * Math.sin(2 * u));
    gx += d * v.dx;
    gz += d * v.dz;
  }
  return [A * gx, A * gz];
}

/** Pose d'un bateau de longueur `L` (m, axe X) posé en (x, z) : hauteur moyenne, roulis (autour de X) et tangage (autour de Z), en radians. */
export function poseSurHoule(x: number, z: number, t: number, force = 0.6, L = 9, l = 2.6): { y: number; roulis: number; tangage: number } {
  const av = houle(x + L / 2, z, t, force);
  const ar = houle(x - L / 2, z, t, force);
  const ba = houle(x, z + l / 2, t, force);
  const tr = houle(x, z - l / 2, t, force);
  const c = houle(x, z, t, force);
  // la coque intègre la houle : moyenne des quatre bouts et du milieu (le milieu compte double)
  return { y: (av + ar + ba + tr + 2 * c) / 6, roulis: Math.atan2(ba - tr, l) * 0.6, tangage: Math.atan2(av - ar, L) * 0.6 };
}

const f = (n: number) => n.toFixed(6);
/**
 * GLSL de la MÊME houle (pour les shaders de la mer) : `float houleH(vec2 p, float t, float force)` et
 * `vec2 houlePente(vec2 p, float t, float force)`, p = (x, z) monde, t en secondes.
 */
export const GLSL_HOULE = /* glsl */ `
float houleA(float force) { return 0.12 + 0.95 * clamp(force, 0.0, 1.2); }
float houleQ(float force) { return 0.32 * clamp(force, 0.0, 1.2); }
float houleH(vec2 p, float t, float force) {
  float q = houleQ(force), h = 0.0, u;
${VAGUES.map((v) => `  u = ${f(v.k)} * dot(vec2(${f(v.dx)}, ${f(v.dz)}), p) - ${f(v.w)} * t + ${f(v.ph)};\n  h += ${f(v.a)} * (sin(u) - q * cos(2.0 * u));`).join('\n')}
  return houleA(force) * h;
}
vec2 houlePente(vec2 p, float t, float force) {
  float q = houleQ(force), u, d;
  vec2 g = vec2(0.0);
${VAGUES.map((v) => `  u = ${f(v.k)} * dot(vec2(${f(v.dx)}, ${f(v.dz)}), p) - ${f(v.w)} * t + ${f(v.ph)};\n  d = ${f(v.a * v.k)} * (cos(u) + 2.0 * q * sin(2.0 * u));\n  g += d * vec2(${f(v.dx)}, ${f(v.dz)});`).join('\n')}
  return houleA(force) * g;
}
`;
