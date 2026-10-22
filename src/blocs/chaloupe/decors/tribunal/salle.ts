import { Look } from '../../../kit/Stage';
import { Cam, V3 } from '../../../kit/camera';
import { soleil } from '../../../kit/saisons';
import { hash2 } from '../../../kit/noise';
import { Boite } from '../../../tunnel/decors/commun';

// LA SALLE DU TRIBUNAL DE PHILADELPHIE, 1842 (S11, S12) : géométrie fusionnée (pavés), repères, caméras, look.
// Repère : salle de x −5 (mur ouest, hautes fenêtres) à 5 (mur est, box des jurés), z −7 (mur du fond, estrade du juge)
// à 7 (porte, derrière le public), sol à y = 0, plafond à 6. Le juge regarde +Z, l'accusé et le public regardent −Z.

export const SALLE = { x0: -5, x1: 5, z0: -7, z1: 7, plafond: 6, estrade: 1.2, pupitre: 1.98 } as const;

/** fenêtres du mur ouest : centres en z, ouverture y 2,6 → 5,4, largeur 1,3 */
export const FENETRES = { z: [-5, -2, 1, 4], y0: 2.6, y1: 5.4, demi: 0.65 } as const;

/** soleil de fin d'après-midi : il entre par l'ouest-sud-ouest, haut de 38° */
export const SOLEIL_TRIBUNAL: V3 = soleil(-70, 38);

export const LOOK_TRIBUNAL: Look = {
  sunDir: SOLEIL_TRIBUNAL,
  sunColor: '#ffd29a',
  sunIntensity: 5.4,
  skyLight: '#b0906c',
  groundLight: '#3e2616',
  hemiIntensity: 0.62,
  horizon: '#d8b88a',
  zenith: '#8a6a4a',
  fog: '#4a3222',
  fogNear: 7,
  fogFar: 42,
  exposure: 1.18,
  bloom: 0.6,
  vignette: 0.5,
  saturation: -0.04,
  contrast: 0.14,
};

/** zone d'ombres du Stage pour toute la salle */
export const OMBRES_TRIBUNAL = { shadowSize: 9.5, shadowCenter: [0, 2, 0] as V3 };

type Place = { at: V3; yaw: number; assise?: V3 };
const jures: Place[] = [];
for (let r = 0; r < 2; r++)
  for (let i = 0; i < 6; i++) {
    const z = -4.3 + i * 0.68;
    // rang 0 devant (plancher), rang 1 derrière sur une marche de 0,4
    jures.push(r === 0 ? { at: [3.3, 0, z], yaw: -90, assise: [3.25, 0.45, z] } : { at: [4.2, 0.4, z], yaw: -90, assise: [4.15, 0.85, z] });
  }

export const REPERES_TRIBUNAL = {
  salle: SALLE,
  /** le juge dans son fauteuil haut, derrière le pupitre (pieds sur l'estrade, assise du fauteuil) */
  juge: { at: [0, 1.2, -5.85] as V3, yaw: 0, assise: [0, 1.68, -5.95] as V3 },
  /** le marteau sur le pupitre, à la droite du juge (−X), manche tourné vers son épaule : <MarteauJuge at={m.at} yaw={m.yaw} /> */
  marteau: { at: [-0.55, 1.98, -4.98] as V3, yaw: 72 },
  /** 12 jurés : indices 0-5 rang de devant (du fond vers le public), 6-11 rang de derrière ; tous regardent −X */
  jures,
  /** l'accusé, debout dans le box (plancher du box à 0,25) ; assise = son banc */
  accuse: { at: [0, 0.25, -0.25] as V3, yaw: 180, assise: [0, 0.7, 0.32] as V3 },
  /** 6 rescapés du public, debout devant le premier banc, qui désignent l'accusé ; assise = place sur le banc derrière eux */
  public: [-3.6, -2.5, -1.4, 1.4, 2.5, 3.6].map((x) => ({ at: [x, 0, 2.55] as V3, yaw: 180 + (x > 0 ? -1 : 1) * 12, assise: [x, 0.45, 3.1] as V3 })),
  /** bancs du public (z du devant de l'assise), pour des figurants assis en plus */
  rangsPublic: [2.9, 4.0, 5.1, 6.2],
  greffier: { at: [0, 0, -3.0] as V3, yaw: 180 },
  ombres: OMBRES_TRIBUNAL,
};

const c = (pos: V3, target: V3, fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });
export const CAMERAS_TRIBUNAL = {
  /** plan d'ensemble depuis le fond, au-dessus du public : box de l'accusé au centre, juge en haut, rais de lumière */
  s11: c([-1.3, 3.0, 6.6], [0.3, 1.55, -2.6], 54),
  /** fin du lent travelling avant vers l'accusé */
  s11Fin: c([-0.8, 2.45, 4.4], [0.15, 1.4, -2.0], 48),
  /** contrechamp depuis le côté du juge : l'accusé de face, tête basse, le public derrière qui le désigne */
  s11Accuse: c([-1.45, 1.9, -4.05], [0.05, 1.45, 0.5], 40, { bokeh: 0.35 }),
  /** le juge en contre-plongée sur son estrade (drapeau, draperie, chandeliers) */
  s12Juge: c([0.9, 1.3, -1.7], [0.05, 2.45, -5.7], 44),
  /** gros plan du marteau sur le pupitre */
  s12Marteau: c([0.85, 2.45, -4.5], [-0.42, 2.2, -5.12], 40, { bokeh: 0.6 }),
};

// ——— géométrie ———
const BOIS = { fonce: '#3a2214', moyen: '#6a4026', clair: '#835233', noir: '#24150c', panneau: '#764829' };
const PLATRE = '#cdb48c';

/**
 * Pavé collé à un mur : `axe` 'z' = mur à z = fixe (il s'étend en x), 'x' = mur à x = fixe (il s'étend en z).
 * `sens` = côté de la salle (+1 ou −1) ; d0 → d1 = épaisseur comptée vers la salle (négatif = dans le mur).
 */
function plaque(l: Boite[], axe: 'x' | 'z', fixe: number, sens: number, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c: string, lum = 1) {
  const p = fixe + sens * d0, q = fixe + sens * d1;
  const [m, M] = [Math.min(p, q), Math.max(p, q)];
  if (axe === 'z') l.push({ a: [u0, y0, m], b: [u1, y1, M], c, lum });
  else l.push({ a: [m, y0, u0], b: [M, y1, u1], c, lum });
}

/** un mur complet : lambris à panneaux en relief (0 → 2,2), cimaise, plâtre clair, corniche ; `trous` = fenêtres [u0, u1, y0, y1] */
function mur(l: Boite[], axe: 'x' | 'z', fixe: number, sens: number, de: number, a: number, trous: [number, number, number, number][] = [], hautLambris = 2.2) {
  const H = SALLE.plafond;
  // maçonnerie (derrière tout)
  plaque(l, axe, fixe, sens, de, a, 0, H, -0.35, -0.02, BOIS.fonce);
  // plâtre, troué par les fenêtres
  const yP = hautLambris + 0.12;
  let u = de;
  const tri = [...trous].sort((p, q) => p[0] - q[0]);
  for (const [t0, t1, ty0, ty1] of tri) {
    if (t0 > u) plaque(l, axe, fixe, sens, u, t0, yP, H - 0.4, -0.02, 0, PLATRE);
    plaque(l, axe, fixe, sens, t0, t1, yP, ty0, -0.02, 0, PLATRE);
    plaque(l, axe, fixe, sens, t0, t1, ty1, H - 0.4, -0.02, 0, PLATRE);
    u = t1;
  }
  if (u < a) plaque(l, axe, fixe, sens, u, a, yP, H - 0.4, -0.02, 0, PLATRE);
  // lambris : fond, traverses, montants, panneaux en relief
  plaque(l, axe, fixe, sens, de, a, 0, hautLambris, -0.02, 0.02, BOIS.moyen);
  plaque(l, axe, fixe, sens, de, a, 0, 0.2, 0, 0.07, BOIS.noir); // plinthe
  for (const y of [0.2, 1.0, hautLambris - 0.1]) plaque(l, axe, fixe, sens, de, a, y, y + 0.1, 0.02, 0.05, BOIS.fonce);
  const n = Math.max(1, Math.round((a - de) / 0.9));
  const pas = (a - de) / n;
  for (let k = 0; k <= n; k++) plaque(l, axe, fixe, sens, de + k * pas - 0.05, de + k * pas + 0.05, 0.2, hautLambris, 0.02, 0.05, BOIS.fonce);
  for (let k = 0; k < n; k++) {
    const u0 = de + k * pas + 0.13, u1 = de + (k + 1) * pas - 0.13;
    const t = 0.92 + 0.14 * hash2(Math.round(u0 * 10), Math.round(fixe), 9);
    plaque(l, axe, fixe, sens, u0, u1, 0.38, 0.92, 0.02, 0.045, BOIS.panneau, t);
    plaque(l, axe, fixe, sens, u0, u1, 1.18, hautLambris - 0.18, 0.02, 0.045, BOIS.panneau, t);
  }
  // cimaise et corniche à ressauts
  plaque(l, axe, fixe, sens, de, a, hautLambris, hautLambris + 0.12, 0, 0.09, BOIS.noir);
  plaque(l, axe, fixe, sens, de, a, H - 0.4, H, -0.02, 0.1, BOIS.fonce);
  plaque(l, axe, fixe, sens, de, a, H - 0.46, H - 0.4, 0, 0.16, BOIS.moyen);
  plaque(l, axe, fixe, sens, de, a, H - 0.2, H, 0, 0.24, BOIS.noir);
}

/** pilastre de bois sombre du sol à la corniche */
function pilastre(l: Boite[], axe: 'x' | 'z', fixe: number, sens: number, u: number) {
  plaque(l, axe, fixe, sens, u - 0.22, u + 0.22, 0, SALLE.plafond - 0.46, 0, 0.12, BOIS.fonce);
  plaque(l, axe, fixe, sens, u - 0.15, u + 0.15, 0.3, SALLE.plafond - 0.7, 0.12, 0.15, BOIS.moyen);
  plaque(l, axe, fixe, sens, u - 0.28, u + 0.28, SALLE.plafond - 0.7, SALLE.plafond - 0.46, 0, 0.2, BOIS.noir);
}

/** balustrade : main courante sur balustres, de (x0, z0) à (x1, z1) (alignée sur un axe) */
function balustrade(l: Boite[], x0: number, z0: number, x1: number, z1: number, y: number, h: number, pas = 0.2) {
  const long = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(long / pas));
  const enX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const box = (u0: number, u1: number, ya: number, yb: number, e: number, c: string) =>
    enX ? l.push({ a: [u0, ya, z0 - e], b: [u1, yb, z0 + e], c }) : l.push({ a: [x0 - e, ya, u0], b: [x0 + e, yb, u1], c });
  const [a, b] = enX ? [Math.min(x0, x1), Math.max(x0, x1)] : [Math.min(z0, z1), Math.max(z0, z1)];
  box(a, b, y, y + 0.1, 0.06, BOIS.noir);
  box(a - 0.03, b + 0.03, y + h - 0.08, y + h, 0.07, BOIS.clair);
  for (let k = 0; k <= n; k++) {
    const u = a + (k * (b - a)) / n;
    const fort = k === 0 || k === n;
    box(u - (fort ? 0.07 : 0.03), u + (fort ? 0.07 : 0.03), y + 0.1, y + h - 0.08, fort ? 0.07 : 0.03, fort ? BOIS.fonce : BOIS.moyen);
  }
}

/** façade pleine à panneaux (estrade, pupitre, box des jurés), dans un plan z = zf (face vers +Z) ou x = xf (face vers −X) */
function facade(l: Boite[], axe: 'x' | 'z', fixe: number, sens: number, u0: number, u1: number, y0: number, y1: number, pasP = 0.8) {
  plaque(l, axe, fixe, sens, u0, u1, y0, y1, -0.1, 0, BOIS.moyen);
  plaque(l, axe, fixe, sens, u0, u1, y0, y0 + 0.12, 0, 0.04, BOIS.noir);
  plaque(l, axe, fixe, sens, u0 - 0.03, u1 + 0.03, y1 - 0.08, y1, 0, 0.06, BOIS.fonce);
  const n = Math.max(1, Math.round((u1 - u0) / pasP)), p = (u1 - u0) / n;
  for (let k = 0; k < n; k++) {
    plaque(l, axe, fixe, sens, u0 + k * p + 0.09, u0 + (k + 1) * p - 0.09, y0 + 0.22, y1 - 0.18, 0, 0.03, BOIS.panneau, 1.08);
    plaque(l, axe, fixe, sens, u0 + k * p - 0.035, u0 + k * p + 0.035, y0, y1, 0, 0.05, BOIS.fonce);
  }
}

function chaise(l: Boite[], x: number, y: number, z: number, dosVers: 'x+' | 'z-' | 'z+') {
  l.push({ a: [x - 0.22, y + 0.42, z - 0.22], b: [x + 0.22, y + 0.47, z + 0.22], c: BOIS.moyen });
  for (const [dx, dz] of [[-0.19, -0.19], [0.17, -0.19], [-0.19, 0.17], [0.17, 0.17]]) l.push({ a: [x + dx, y, z + dz], b: [x + dx + 0.04, y + 0.42, z + dz + 0.04], c: BOIS.noir });
  if (dosVers === 'x+') l.push({ a: [x + 0.18, y + 0.47, z - 0.22], b: [x + 0.23, y + 1.0, z + 0.22], c: BOIS.fonce });
  else if (dosVers === 'z-') l.push({ a: [x - 0.22, y + 0.47, z - 0.23], b: [x + 0.22, y + 1.0, z - 0.18], c: BOIS.fonce });
  else l.push({ a: [x - 0.22, y + 0.47, z + 0.18], b: [x + 0.22, y + 1.0, z + 0.23], c: BOIS.fonce });
}

export function salle(): Boite[] {
  const l: Boite[] = [];
  const { x0, x1, z0, z1, plafond: H, estrade: E, pupitre: P } = SALLE;
  // plancher en lames le long de Z, tapis rouge sombre dans l'allée du public
  for (let x = x0; x < x1 - 0.001; x += 0.25) {
    const i = Math.round(x * 8);
    const c = hash2(i, 3, 7) < 0.33 ? '#5c3a24' : hash2(i, 3, 7) < 0.66 ? '#664128' : '#583520';
    l.push({ a: [x, -0.12, z0], b: [x + 0.245, 0, z1], c });
  }
  l.push({ a: [-0.65, 0, 1.9], b: [0.65, 0.015, z1], c: '#5a1c18' });
  l.push({ a: [-0.55, 0.015, 1.9], b: [0.55, 0.02, z1], c: '#6e2620' });
  // murs
  const trous = FENETRES.z.map((z) => [z - FENETRES.demi, z + FENETRES.demi, FENETRES.y0, FENETRES.y1] as [number, number, number, number]);
  mur(l, 'x', x0, 1, z0, z1, trous);
  mur(l, 'x', x1, -1, z0, z1);
  mur(l, 'z', z0, 1, x0, x1, [], 1.2 + 2.2);
  mur(l, 'z', z1, -1, x0, x1);
  for (const z of [-6.5, -3.5, -0.5, 2.5, 5.5]) {
    pilastre(l, 'x', x0, 1, z);
    pilastre(l, 'x', x1, -1, z);
  }
  // fenêtres : ébrasement, appui, meneau et croisillons (la vitre lumineuse est posée à part)
  for (const zc of FENETRES.z) {
    const { y0, y1, demi } = FENETRES;
    plaque(l, 'x', x0, 1, zc - demi - 0.1, zc - demi, y0, y1, -0.35, 0.06, BOIS.noir);
    plaque(l, 'x', x0, 1, zc + demi, zc + demi + 0.1, y0, y1, -0.35, 0.06, BOIS.noir);
    plaque(l, 'x', x0, 1, zc - demi - 0.15, zc + demi + 0.15, y0 - 0.12, y0, -0.35, 0.16, BOIS.fonce); // appui
    plaque(l, 'x', x0, 1, zc - demi - 0.12, zc + demi + 0.12, y1, y1 + 0.18, -0.35, 0.08, BOIS.noir); // linteau
    plaque(l, 'x', x0, 1, zc - 0.035, zc + 0.035, y0, y1, -0.24, -0.14, BOIS.noir);
    for (const y of [3.3, 4.0, 4.7]) plaque(l, 'x', x0, 1, zc - demi, zc + demi, y - 0.03, y + 0.03, -0.24, -0.14, BOIS.noir);
  }
  // plafond à caissons
  l.push({ a: [x0 - 0.4, H, z0 - 0.4], b: [x1 + 0.4, H + 0.3, z1 + 0.4], c: '#7a5a3c' });
  for (let z = z0 + 1; z < z1; z += 2) l.push({ a: [x0, H - 0.32, z - 0.14], b: [x1, H, z + 0.14], c: BOIS.fonce });
  for (const x of [-2.5, 0, 2.5]) l.push({ a: [x - 0.12, H - 0.26, z0], b: [x + 0.12, H, z1], c: BOIS.fonce });
  // ——— estrade du juge ———
  l.push({ a: [-3.2, 0, z0], b: [3.2, E, -4.5], c: BOIS.fonce });
  facade(l, 'z', -4.5, 1, -3.2, 3.2, 0, E);
  l.push({ a: [-3.25, E - 0.03, z0], b: [3.25, E, -4.45], c: '#4e2e1a' });
  for (let k = 0; k < 3; k++) l.push({ a: [3.2, 0, -5.9 + 0], b: [3.2 + 0.32 * (3 - k), (k + 1) * 0.3, -5.0], c: k % 2 ? BOIS.moyen : BOIS.fonce }); // marches côté est
  // pupitre
  l.push({ a: [-2.4, E, -5.25], b: [2.4, P - 0.06, -4.6], c: BOIS.fonce });
  facade(l, 'z', -4.6, 1, -2.4, 2.4, E, P - 0.06, 0.8);
  l.push({ a: [-2.5, P - 0.06, -5.32], b: [2.5, P, -4.46], c: BOIS.clair });
  l.push({ a: [1.6, P, -5.3], b: [2.3, P + 0.012, -4.75], c: '#2c4a32' }); // sous-main de cuir vert
  l.push({ a: [0.75, P, -5.2], b: [1.2, P + 0.03, -4.85], c: '#e8dcbc' }); // papiers
  l.push({ a: [0.78, P + 0.03, -5.15], b: [1.17, P + 0.035, -4.9], c: '#f2e8cc' });
  l.push({ a: [0.42, P, -5.1], b: [0.55, P + 0.08, -4.97], c: '#1c1612' }); // encrier
  l.push({ a: [0.48, P + 0.08, -5.05], b: [0.5, P + 0.3, -5.03], c: '#efe6d4' }); // plume
  // fauteuil du juge : haut dossier de cuir rouge sombre
  l.push({ a: [-0.42, E, -6.2], b: [0.42, 1.62, -5.7], c: BOIS.fonce });
  l.push({ a: [-0.42, 1.62, -6.2], b: [0.42, 1.7, -5.68], c: '#5a1a16' });
  l.push({ a: [-0.5, E, -6.42], b: [0.5, 3.35, -6.2], c: BOIS.noir });
  l.push({ a: [-0.38, 1.85, -6.2], b: [0.38, 3.1, -6.16], c: '#6a201a' });
  l.push({ a: [-0.58, 3.35, -6.45], b: [0.58, 3.5, -6.18], c: BOIS.clair });
  for (const s of [-1, 1]) l.push({ a: [s * 0.42 - 0.06, 1.7, -6.2], b: [s * 0.42 + 0.06, 1.98, -5.7], c: BOIS.fonce });
  // draperie rouge derrière le juge (plis), dais de bois
  for (let k = 0; k < 20; k++) {
    const x = -1.5 + k * 0.15, pli = k % 2;
    l.push({ a: [x, E + 0.2, z0 + 0.06], b: [x + 0.15, 4.85, z0 + 0.12 + pli * 0.07], c: pli ? '#7a221c' : '#5e1814' });
  }
  l.push({ a: [-1.85, 4.85, z0], b: [1.85, 5.25, z0 + 0.4], c: BOIS.fonce });
  l.push({ a: [-1.95, 5.25, z0], b: [1.95, 5.35, z0 + 0.48], c: BOIS.clair });
  l.push({ a: [-1.5, 4.7, z0 + 0.1], b: [1.5, 4.85, z0 + 0.3], c: '#c8a04a' }); // galon doré
  // drapeau à étoiles (sans marque) sur sa hampe, côté ouest de l'estrade, tendu en plis
  l.push({ a: [-2.85, E, -6.65], b: [-2.75, 4.6, -6.55], c: BOIS.noir });
  l.push({ a: [-2.88, 4.6, -6.68], b: [-2.72, 4.78, -6.52], c: '#d8b050' });
  for (let k = 0; k < 11; k++) {
    const x = -3.95 + k * 0.1, dz = 0.06 * Math.sin(k * 1.3);
    for (let s = 0; s < 13; s++) {
      const y = 4.45 - s * 0.1;
      const canton = k < 5 && s < 7;
      const c = canton ? '#2a3a6e' : s % 2 ? '#e6dcc8' : '#9a2a24';
      l.push({ a: [x, y - 0.1, -6.62 + dz], b: [x + 0.1, y, -6.58 + dz], c, lum: canton ? 1 : 0.95 });
      if (canton && (k + s) % 2 === 0) l.push({ a: [x + 0.03, y - 0.07, -6.58 + dz], b: [x + 0.07, y - 0.03, -6.565 + dz], c: '#f2ecdc' });
    }
  }
  // horloge ronde du mur du fond (reprise de l'horloge du croque-mort, en médaillon)
  l.push({ a: [-3.95, 3.25, z0], b: [-3.25, 3.95, z0 + 0.12], c: BOIS.noir });
  l.push({ a: [-3.88, 3.32, z0 + 0.12], b: [-3.32, 3.88, z0 + 0.14], c: '#efe3c4', lum: 1.05 });
  for (let k = 0; k < 12; k++) {
    const an = (k / 12) * Math.PI * 2, r = 0.22;
    l.push({ a: [-3.6 + Math.sin(an) * r - 0.015, 3.6 + Math.cos(an) * r - 0.015, z0 + 0.14], b: [-3.6 + Math.sin(an) * r + 0.015, 3.6 + Math.cos(an) * r + 0.015, z0 + 0.15], c: '#2a1a10' });
  }
  // table du greffier
  l.push({ a: [-1.3, 0.72, -3.95], b: [1.3, 0.8, -3.25], c: BOIS.clair });
  facade(l, 'z', -3.3, 1, -1.25, 1.25, 0, 0.72, 0.85);
  l.push({ a: [-0.9, 0.8, -3.8], b: [-0.3, 0.83, -3.4], c: '#e6d8b6' });
  l.push({ a: [0.2, 0.8, -3.85], b: [0.75, 0.95, -3.45], c: '#4a2a1e' }); // registres
  l.push({ a: [0.25, 0.95, -3.8], b: [0.7, 1.05, -3.5], c: '#2e3a4a' });
  // table des avocats, côté ouest, et ses chaises
  l.push({ a: [-4.2, 0.72, -2.5], b: [-2.0, 0.8, -1.5], c: BOIS.clair });
  for (const [x, z] of [[-4.05, -2.35], [-2.15, -2.35], [-4.05, -1.65], [-2.15, -1.65]]) l.push({ a: [x, 0, z], b: [x + 0.08, 0.72, z + 0.08], c: BOIS.noir });
  l.push({ a: [-3.8, 0.8, -2.3], b: [-3.2, 0.82, -1.9], c: '#e6d8b6' });
  l.push({ a: [-2.8, 0.8, -2.2], b: [-2.4, 0.92, -1.8], c: '#3a2418' });
  for (const x of [-3.7, -2.6]) chaise(l, x, 0, -1.05, 'z+');
  // ——— box des jurés (est) ———
  l.push({ a: [3.75, 0, -4.75], b: [x1, 0.4, -0.45], c: BOIS.fonce }); // marche du 2e rang
  facade(l, 'x', 2.55, -1, -4.75, -0.45, 0, 0.88, 0.72);
  facade(l, 'z', -4.75, 1, 2.55, x1, 0, 0.88, 0.8);
  facade(l, 'z', -0.45, 1, 2.55, x1, 0, 0.88, 0.8);
  l.push({ a: [3.65, 0.4, -4.75], b: [3.8, 1.2, -0.45], c: BOIS.moyen }); // dossier commun du 1er rang
  for (const j of REPERES_TRIBUNAL.jures) chaise(l, j.assise![0] + 0.05, j.at[1], j.at[2], 'x+');
  // ——— box de l'accusé (centre) ———
  l.push({ a: [-1.1, 0, -0.75], b: [1.1, 0.25, 0.65], c: BOIS.fonce });
  facade(l, 'z', -0.75, -1, -1.1, 1.1, 0, 0.25, 2.2);
  balustrade(l, -1.1, -0.75, 1.1, -0.75, 0.25, 0.82, 0.16);
  balustrade(l, -1.1, -0.75, -1.1, 0.65, 0.25, 0.82, 0.16);
  balustrade(l, 1.1, -0.75, 1.1, 0.65, 0.25, 0.82, 0.16);
  l.push({ a: [-0.9, 0.25, 0.2], b: [0.9, 0.7, 0.5], c: BOIS.moyen }); // banc de l'accusé
  l.push({ a: [-0.92, 0.66, 0.18], b: [0.92, 0.72, 0.52], c: BOIS.clair });
  // barre qui sépare le public
  balustrade(l, x0, 1.95, -0.75, 1.95, 0, 1.0);
  balustrade(l, 0.75, 1.95, x1, 1.95, 0, 1.0);
  // bancs du public (assise, dossier, joues)
  for (const z of REPERES_TRIBUNAL.rangsPublic)
    for (const [a, b] of [[-4.7, -0.75], [0.75, 4.7]]) {
      l.push({ a: [a, 0.4, z], b: [b, 0.47, z + 0.42], c: BOIS.clair });
      l.push({ a: [a, 0, z + 0.1], b: [b, 0.4, z + 0.36], c: BOIS.fonce });
      l.push({ a: [a, 0.47, z + 0.42], b: [b, 1.0, z + 0.48], c: BOIS.moyen });
      l.push({ a: [a, 0.95, z + 0.38], b: [b, 1.02, z + 0.5], c: BOIS.fonce });
      for (const x of [a, b - 0.08]) l.push({ a: [x, 0, z - 0.02], b: [x + 0.08, 1.05, z + 0.52], c: BOIS.noir });
    }
  // portraits encadrés au-dessus des jurés
  for (const z of [-2.0, 1.0]) {
    plaque(l, 'x', x1, -1, z - 0.5, z + 0.5, 3.0, 4.25, 0, 0.08, '#a8823a');
    plaque(l, 'x', x1, -1, z - 0.4, z + 0.4, 3.1, 4.15, 0.08, 0.09, '#2e2a22');
    plaque(l, 'x', x1, -1, z - 0.18, z + 0.18, 3.55, 3.95, 0.09, 0.095, '#8a6a4e');
    plaque(l, 'x', x1, -1, z - 0.3, z + 0.3, 3.1, 3.5, 0.09, 0.095, '#1c1a16');
  }
  // porte double du fond
  plaque(l, 'z', z1, -1, -1.0, 1.0, 0, 3.0, 0, 0.1, BOIS.fonce);
  plaque(l, 'z', z1, -1, -0.9, -0.03, 0.1, 2.9, 0.1, 0.13, BOIS.panneau);
  plaque(l, 'z', z1, -1, 0.03, 0.9, 0.1, 2.9, 0.1, 0.13, BOIS.panneau);
  return l;
}
