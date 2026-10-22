import * as THREE from 'three';
import { random } from 'remotion';
import { blinkAt, bump, E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import type { BoucheHumain, ExprHumain, Paupiere } from './textures';
import { BOUCHE_EXPR } from './textures';
import type { ObjetTenu } from './objets';

// Bibliothèque d'actions de l'humain : chaque action est une fonction PURE de l'image locale f
// (0 = début de l'action) qui renvoie une pose complète (angles en degrés, longueurs en blocs).
// Repère du perso : pivot au sol, regarde +Z ; +X = sa main GAUCHE (à droite de l'écran vu de face).

export type ActionHumain = 'idle' | 'assisTape' | 'scrute' | 'surpris' | 'pointe' | 'patauge' | 'chasseMoustique' | 'victoire';

// ——— Gabarit (hauteur ≈ 1,9 bloc) ———
export const G = {
  hancheX: 0.13,
  hancheY: 0.62, // debout, jambes tendues
  cuisse: 0.32, // hanche → genou
  tibia: 0.3, // genou → semelle
  jambe: [0.24, 0.26] as [number, number], // largeur, profondeur
  torse: [0.54, 0.64, 0.3] as V3,
  epaule: [0.37, 0.58, 0] as V3, // repère du torse (x = ±)
  bras1: 0.27, // épaule → coude
  bras2: 0.25, // coude → centre de la main
  cou: [0, 0.64, 0] as V3, // repère du torse
  tete: 0.64,
};
export const HAUTEUR = G.hancheY + G.torse[1] + G.tete; // 1,90

// ——— Repères exportés pour les décors ———
/** Hauteur du dessus de l'assise de la chaise (le bassin du perso repose dessus). */
export const ASSISE_Y = 0.4;
/** Centre de l'assise en Z (repère du perso) : les cuisses partent vers +Z. Assise conseillée : 0,6 × 0,6. */
export const ASSISE_Z = 0.06;
/** Centre des mains posées sur le clavier (repère du perso, assis) : [gauche (+X), droite (−X)]. */
export const MAINS_CLAVIER: [V3, V3] = [
  [0.16, 0.86, 0.4],
  [-0.16, 0.86, 0.4],
];
/** Dessus des touches du clavier (y) et profondeur de son centre (z) : les mains se posent dessus. */
export const CLAVIER = { y: 0.76, z: 0.4, largeur: 0.56 };
/** Bord avant du bureau conseillé (z) et hauteur du plateau : les genoux (y ≈ 0,66, z ≤ 0,45) passent dessous. */
export const BUREAU = { bordZ: 0.26, y: 0.74 };
/** Centre conseillé de l'écran plat (≈ 0,6 × 0,4, haut ≈ 1,38 : sous les yeux, à 1,55, pour que le visage reste visible de face) ; il le pointe dans 'pointe'. */
export const ECRAN: V3 = [0, 1.18, 0.85];

// ——— Durées et instants clés (images locales) ———
export const SCRUTE_DUREE = 56;
/** scrute : image où le doigt touche les lunettes (il les remonte). */
export const SCRUTE_LUNETTES = 32;
export const SURPRIS_DUREE = 46;
/** surpris : image du sursaut (début du bond en arrière). */
export const SURPRIS_SAUT = 6;
/** surpris : image où il retombe sur la chaise. */
export const SURPRIS_RETOMBE = 15;
export const POINTE_DUREE = 52;
/** pointe : images des deux coups de doigt vers l'écran. */
export const POINTE_COUPS = [10, 19] as const;
/** pointe : image où il fait face à la caméra (tête + buste tournés de `tourne` degrés). */
export const POINTE_FACE = 34;
/** pointe : rotation par défaut vers la caméra (degrés, > 0 = vers sa gauche, +X). */
export const POINTE_TOURNE_DEFAUT = 55;
/** patauge : durée d'un pas, longueur moyenne d'un pas et vitesse moyenne (blocs par image) le long de +Z. */
export const PATAUGE_PAS = 20;
export const PATAUGE_LONGUEUR = 0.34;
export const PATAUGE_VITESSE = PATAUGE_LONGUEUR / PATAUGE_PAS;
/** patauge : hauteur de la surface de l'eau au-dessus du pivot (eau aux genoux). */
export const PATAUGE_EAU_Y = 0.45; // v3 : l'eau à mi-tibia (à 0,3 il semblait marcher sur l'eau)
/** patauge : images (dans un cycle de 2 pas) où un pied replonge dans l'eau (gerbe + rond dans l'eau). */
export const PATAUGE_PLOUFS = [PATAUGE_PAS - 2, 2 * PATAUGE_PAS - 2] as const;
export const CHASSE_DUREE = 62;
/** chasseMoustique : images des deux claques (joue puis cou). */
export const CHASSE_TAPES = [15, 43] as const;
export const VICTOIRE_DUREE = 60;
/** victoire : décollage, atterrissage (poussière) et petit 2e bond. */
export const VICTOIRE_DECOLLE = 9;
export const VICTOIRE_ATTERRIT = 24;
export const VICTOIRE_REBOND = [40, 50] as const;

/** Déplacement le long de +Z local (blocs). Seule 'patauge' avance. */
export function deplacementHumain(action: ActionHumain, f: number): number {
  if (action !== 'patauge' || f <= 0) return 0;
  // avance un peu par à-coups : plus vite quand le pied pousse, plus lent quand il se lève
  return PATAUGE_VITESSE * f - (PATAUGE_LONGUEUR / (2 * Math.PI)) * 0.35 * Math.sin((2 * Math.PI * f) / PATAUGE_PAS);
}

// ——— Pose ———
export type Particule = { p: V3; s: number; c: string; r?: V3 };
export type Anneau = { p: V3; r: number; a: number };
export type BrasPose = { q: [number, number, number, number]; coude: number; doigt?: boolean };
export type JambePose = { r: V3; genou: number; /** rotation de la cheville (degrés, > 0 = pointe vers le bas) ; absent = 0 */ pied?: number };
export type Pose = {
  /** décalage du pivot (bonds) */
  pos: V3;
  /** inclinaison globale [x, y, z] (degrés) */
  rot: V3;
  /** écrasement global autour des pieds (1 neutre) */
  s: number;
  /** hauteur du pivot des hanches */
  hanche: number;
  torse: V3;
  /** écrasement du buste autour de la taille */
  sT: number;
  respire: number;
  couAvance: number;
  cou: V3;
  bras: [BrasPose, BrasPose]; // [+X (gauche du perso), −X (droite)]
  jambes: [JambePose, JambePose];
  expr: ExprHumain;
  paupiere: Paupiere;
  regard: [number, number];
  bouche: BoucheHumain;
  lunettes: { dy: number; dz: number; rx: number; rz: number };
  /** coiffe : décalage vers le haut, bascule avant/arrière et de côté (degrés) ; ajouts facultatifs : lacet, et `cache` = pas de coiffe sur la tête */
  chapeau: { dy: number; rx: number; rz: number; ry?: number; cache?: boolean };
  sac: number;
  /** particules, dans le repère de l'action (avance comprise) */
  particules: Particule[];
  anneaux: Anneau[];
  // ——— ajouts (ouvrier ; tous facultatifs : absents = comportement d'origine) ———
  /** joues gonflées, 0 → 1 */
  joues?: number;
  /** écrasement propre à la tête (axes de la tête) */
  teteS?: V3;
  /** balancement du pan avant du pagne (degrés) */
  pagne?: number;
  /** carrure : largeur et épaisseur du buste, grosseur de la tête (1 = normal) */
  largeur?: number;
  epaisseur?: number;
  teteTaille?: number;
  /** objets tenus, dans le repère de l'action qui avance (sans pos, rot ni écrasement) */
  objets?: ObjetTenu[];
  /** points utiles aux réalisateurs (même repère que les objets) : mains sur la corde, bec du levier… */
  reperes?: Record<string, V3>;
};

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const r01 = (seed: string, i: number, k: number) => random(`${seed}:${i}:${k}`);
const sm = (a: number, b: number, f: number) => E.inOut(clamp((f - a) / (b - a), 0, 1));

const QID: [number, number, number, number] = [0, 0, 0, 1];
const base = (): Pose => ({
  pos: [0, 0, 0],
  rot: [0, 0, 0],
  s: 1,
  hanche: G.hancheY,
  torse: [0, 0, 0],
  sT: 1,
  respire: 0,
  couAvance: 0,
  cou: [0, 0, 0],
  bras: [{ q: QID, coude: 0 }, { q: QID, coude: 0 }],
  jambes: [{ r: [0, 0, 0], genou: 0 }, { r: [0, 0, 0], genou: 0 }],
  expr: 'neutre',
  paupiere: 0,
  regard: [0, 0],
  bouche: 'neutre',
  lunettes: { dy: 0, dz: 0, rx: 0, rz: 0 },
  chapeau: { dy: 0, rx: 0, rz: 0 },
  sac: 0,
  particules: [],
  anneaux: [],
});

// ——— Couche « vie » : clignements, regards ———
function clignement(f: number, seed: string): number {
  let t = 6 + Math.floor(r01(seed, 0, 1) * 40);
  let o = 1;
  for (let i = 1; i < 400 && t <= f + 1; i++) {
    if (f - t <= 6) o = Math.min(o, blinkAt(f, t));
    if (r01(seed, i, 2) < 0.25 && f >= t + 7 && f - (t + 7) <= 6) o = Math.min(o, blinkAt(f, t + 7)); // double clignement
    t += 40 + Math.floor(r01(seed, i, 3) * 60);
  }
  return o;
}
const paupiereDe = (o: number): Paupiere => (o > 0.75 ? 0 : o > 0.3 ? 1 : 2);

function regardVie(f: number, seed: string, ampX = 1): [number, number] {
  let x = 0, y = 0;
  let t = Math.floor(r01(seed, 0, 4) * 18);
  for (let i = 1; i < 400 && t <= f; i++) {
    const a = r01(seed, i, 5), b = r01(seed, i, 6);
    x = a < 0.3 ? -ampX : a > 0.7 ? ampX : 0;
    y = b < 0.2 ? -1 : b > 0.88 ? 1 : 0;
    t += 12 + Math.floor(r01(seed, i, 7) * 30);
  }
  return [x, y];
}

function vie(p: Pose, f: number, seed: string, opts: { regard?: boolean } = {}) {
  p.paupiere = Math.max(p.paupiere, paupiereDe(clignement(f, seed))) as Paupiere;
  if (opts.regard !== false) p.regard = regardVie(f, seed);
  p.respire = Math.sin((2 * Math.PI * f) / 78 + r01(seed, 0, 9) * 6);
}

// ——— Cinématique : jambes, bras (IK à deux segments) ———
/** Hauteur des hanches quand le pied est posé (cuisse à `th`°, genou plié de `kn`°). */
export const hautHanche = (th: number, kn: number) => G.cuisse * Math.cos(rad(th)) + G.tibia * Math.cos(rad(th + kn));

const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _mi = new THREE.Matrix4();
const _q = new THREE.Quaternion();

function matTorse(p: Pose): THREE.Matrix4 {
  _e.set(rad(p.torse[0]), rad(p.torse[1]), rad(p.torse[2]), 'YXZ');
  return new THREE.Matrix4().makeRotationFromEuler(_e).setPosition(0, p.hanche, 0);
}
/** Matrice du centre de la tête dans le repère de la pose. */
function matTete(p: Pose): THREE.Matrix4 {
  const m = matTorse(p);
  m.multiply(_m.makeTranslation(G.cou[0], G.cou[1], G.cou[2] + p.couAvance));
  _e.set(rad(p.cou[0]), rad(p.cou[1]), rad(p.cou[2]), 'YXZ');
  m.multiply(_m.makeRotationFromEuler(_e));
  m.multiply(_m.makeTranslation(0, G.tete / 2, 0));
  return m;
}
/** Point exprimé dans le repère du centre de la tête → repère de la pose. */
export function pointTete(p: Pose, local: V3): V3 {
  const v = new THREE.Vector3(...local).applyMatrix4(matTete(p));
  return [v.x, v.y, v.z];
}

/** Bras orienté vers une cible (repère de la pose) ; `pole` = direction vers laquelle pointe le coude. */
function brasIK(p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose {
  const sx = cote === 0 ? 1 : -1;
  const M = matTorse(p);
  _mi.copy(M).invert();
  const T = new THREE.Vector3(...cible).applyMatrix4(_mi);
  const P = new THREE.Vector3(...pole).transformDirection(_mi);
  const S = new THREE.Vector3(sx * G.epaule[0], G.epaule[1], G.epaule[2]);
  const L1 = G.bras1, L2 = G.bras2;
  const dir = T.clone().sub(S);
  const d = clamp(dir.length(), 0.08, L1 + L2 - 0.002);
  const t = dir.normalize();
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const a = Math.acos(cosA);
  const n = P.clone().sub(t.clone().multiplyScalar(P.dot(t)));
  if (n.lengthSq() < 1e-6) n.set(0, -1, 0).sub(t.clone().multiplyScalar(-t.y));
  n.normalize();
  const u = t.clone().multiplyScalar(Math.cos(a)).add(n.clone().multiplyScalar(Math.sin(a)));
  const Tc = S.clone().add(t.clone().multiplyScalar(d));
  const El = S.clone().add(u.clone().multiplyScalar(L1));
  const w = Tc.clone().sub(El).normalize();
  const phi = Math.acos(clamp(u.dot(w), -1, 1));
  const yL = u.clone().negate();
  let zL = w.clone().sub(u.clone().multiplyScalar(w.dot(u)));
  if (zL.lengthSq() < 1e-6) zL = n.clone().negate();
  zL.normalize();
  const xL = new THREE.Vector3().crossVectors(yL, zL).normalize();
  _m.makeBasis(xL, yL, zL);
  _q.setFromRotationMatrix(_m);
  return { q: [_q.x, _q.y, _q.z, _q.w], coude: -(phi * 180) / Math.PI, doigt };
}

/** Bras en cinématique directe : rotation de l'épaule (degrés, ordre YXZ) + pli du coude (négatif = vers l'avant). */
function brasFK(rot: V3, coude: number, doigt = false): BrasPose {
  _e.set(rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ');
  _q.setFromEuler(_e);
  return { q: [_q.x, _q.y, _q.z, _q.w], coude, doigt };
}
/** Bras le long du corps, légèrement écartés, avec balancement. */
const brasRepos = (sx: number, swing = 0, ecart = 7, coude = -10) => brasFK([swing, 0, sx * ecart], coude);

// ——— Particules (balistique pure, rebond amorti au sol) ———
type Gerbe = {
  n: number;
  o: V3;
  etal?: V3;
  vh: [number, number];
  vy: [number, number];
  dir?: [number, number];
  g?: number;
  taille: [number, number];
  couleurs: string[];
  vie: number;
  frein?: number;
  sol?: number;
};
function gerbe(f: number, t0: number, seed: string, o: Gerbe): Particule[] {
  const age = f - t0;
  if (age < 0 || age > o.vie) return [];
  const out: Particule[] = [];
  const dt = age / 30;
  const g = o.g ?? 9;
  for (let i = 0; i < o.n; i++) {
    const R = (k: number) => r01(seed, i, k);
    const ang = rad(lerp(o.dir?.[0] ?? 0, o.dir?.[1] ?? 360, R(1)));
    const vh = lerp(o.vh[0], o.vh[1], R(2));
    const vy = lerp(o.vy[0], o.vy[1], R(3));
    const e = o.etal ?? [0, 0, 0];
    const ox = o.o[0] + (R(4) - 0.5) * 2 * e[0], oy = o.o[1] + (R(5) - 0.5) * 2 * e[1], oz = o.o[2] + (R(6) - 0.5) * 2 * e[2];
    const k = o.frein ?? 0;
    const dd = k ? (1 - Math.exp(-k * dt)) / k : dt;
    const x = ox + Math.sin(ang) * vh * dd, z = oz + Math.cos(ang) * vh * dd;
    const y = oy + vy * dd - 0.5 * g * dt * dt;
    if (o.sol !== undefined && y < o.sol) continue; // retombée dans l'eau / au sol : disparaît
    const t = age / o.vie;
    const s = lerp(o.taille[0], o.taille[1], R(7)) * (t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4);
    if (s <= 0.004) continue;
    out.push({ p: [x, Math.max(o.sol ?? -10, y), z], s, c: o.couleurs[Math.floor(R(8) * o.couleurs.length)], r: [R(9) * 90, R(10) * 90, 0] });
  }
  return out;
}

// ——— Actions ———
type Opts = { tourne?: number };

/** Debout, vivant : respiration, transfert de poids, regards. */
function poseIdle(f: number, seed: string): Pose {
  const p = base();
  vie(p, f, seed);
  const w = noise(seed + 'poids', f / 55); // transfert de poids lent
  const kn = 4 + 4 * Math.max(0, w);
  p.jambes = [
    { r: [-kn / 2, 0, 2], genou: kn * (w > 0 ? 1 : 0.3) },
    { r: [-kn / 2, 0, -2], genou: kn * (w > 0 ? 0.3 : 1) },
  ];
  p.hanche = hautHanche(-kn / 2, kn * 0.65) + 0.005 * p.respire;
  p.pos = [0.02 * w, 0, 0];
  p.rot = [0, 0, -1.6 * w];
  p.torse = [1.5 + 1.2 * noise(seed + 'tx', f / 40), 3 * noise(seed + 'ty', f / 60), 1.4 * w];
  p.cou = [-2 * p.regard[1] * 4 + 2 * noise(seed + 'cx', f / 35), p.regard[0] * 12 + 3 * noise(seed + 'cy', f / 45), 3 * noise(seed + 'cz', f / 50) - 1.2 * w];
  const sw = 3 * Math.sin((2 * Math.PI * f) / 78);
  p.bras = [brasRepos(1, sw, 7 + p.respire), brasRepos(-1, -sw * 0.8, 7 + p.respire)];
  p.chapeau.rx = 0.6 * p.respire;
  p.sac = 1.5 * p.respire;
  return p;
}

/** Assis : jambes qui pendent et se balancent. */
function assis(p: Pose, f: number, seed: string, ampli = 1) {
  p.hanche = ASSISE_Y + G.jambe[1] / 2;
  const ph = r01(seed, 0, 11) * 6;
  p.jambes = [
    { r: [-86, 0, 3], genou: 86 + ampli * 13 * Math.sin((2 * Math.PI * f) / 36 + ph) },
    { r: [-86, 0, -3], genou: 86 + ampli * 13 * Math.sin((2 * Math.PI * f) / 36 + ph + Math.PI * 0.9) },
  ];
}

/**
 * Frappes au clavier d'une main. Les rafales (≈ 30-50 images) et les pauses (≈ 10-20 images) viennent de `seedRafale`
 * (communes aux deux mains), les frappes de `seedMain`. Renvoie le soulèvement de la main (0..1), son décalage en x,
 * `pause` et `entree` (coup final sur « Entrée » : > 0 la main monte, < 0 elle frappe).
 */
function frappes(f: number, seedRafale: string, seedMain: string): { lev: number; dx: number; pause: boolean; entree: number } {
  let t = 0;
  for (let i = 0; i < 300 && t <= f; i++) {
    const rafale = 30 + Math.floor(r01(seedRafale, i, 20) * 22);
    const pause = 10 + Math.floor(r01(seedRafale, i, 21) * 12);
    if (f < t + rafale) {
      let lev = 0, dx = 0;
      let k = t + Math.floor(r01(seedMain, i, 22) * 3);
      for (let j = 0; j < 60 && k <= f; j++) {
        const age = f - k;
        const env = age < 1.5 ? age / 1.5 : age < 3.5 ? 1 - (age - 1.5) / 2 : 0;
        lev = Math.max(lev, env);
        dx = (r01(seedMain, i * 100 + j, 23) - 0.5) * 0.09;
        k += 3 + Math.floor(r01(seedMain, i * 100 + j, 24) * 4);
      }
      return { lev, dx, pause: false, entree: 0 };
    }
    const ae = f - (t + rafale);
    if (ae < pause) {
      const entree = ae < 5 ? Math.sin((Math.PI * ae) / 5) : ae < 7 ? -1 + (ae - 5) / 2 : 0;
      return { lev: 0, dx: 0.02, pause: true, entree };
    }
    t += rafale + pause;
  }
  return { lev: 0, dx: 0, pause: true, entree: 0 };
}

function poseAssisTape(f: number, seed: string): Pose {
  const p = base();
  vie(p, f, seed, { regard: false });
  assis(p, f, seed);
  const g = frappes(f, seed + 'r', seed + 'g');
  const d = frappes(f, seed + 'r', seed + 'd');
  const ent = d.entree;
  const frappe = Math.max(0, -ent); // impact du coup sur « Entrée »
  p.torse = [8 + 3 * frappe + 1.2 * noise(seed + 'tx', f / 30), 2 * noise(seed + 'ty', f / 50), 1.5 * noise(seed + 'tz', f / 40)];
  p.sT = 1 - 0.04 * frappe + 0.01 * p.respire;
  // lecture : les yeux balaient l'écran (de sa gauche +X vers sa droite −X), retour à la ligne
  const ligne = 24;
  const u = (f % ligne) / ligne;
  const lx = u < 0.85 ? lerp(1, -1, u / 0.85) : 1;
  p.regard = d.pause ? [0, noise(seed + 'pg', f / 20) > 0.3 ? -1 : 0] : [Math.round(lx), 0];
  const nod = 2.2 * Math.max(g.lev, d.lev);
  p.cou = [-6 + nod + 3 * frappe + 2.5 * noise(seed + 'cx', f / 26), p.regard[0] * 5 + 4 * noise(seed + 'cy', f / 40), 3 * noise(seed + 'cz', f / 33)];
  const [mg, md] = MAINS_CLAVIER;
  const leve = 0.04;
  const monte = Math.max(0, ent);
  p.bras = [
    brasIK(p, 0, [mg[0] + g.dx, mg[1] + leve * g.lev + (g.pause ? 0.02 : 0), mg[2] + 0.02 * noise(seed + 'mz', f / 20)], [1, -1, -0.6]),
    brasIK(p, 1, [md[0] + d.dx * 0.8 - 0.07 * monte, md[1] + leve * d.lev + 0.12 * monte, md[2] + 0.03 * monte], [-1, -1, -0.6]),
  ];
  // expression : concentré (langue) pendant la frappe, content au coup d'« Entrée »
  p.expr = d.pause && ent !== 0 ? 'content' : d.pause ? 'neutre' : 'concentre';
  p.bouche = p.expr === 'content' ? 'sourire' : p.expr === 'neutre' ? 'neutre' : noise(seed + 'langue', f / 30) > 0.1 ? 'langue' : 'neutre';
  return p;
}

function poseScrute(f: number, seed: string): Pose {
  const p = base();
  vie(p, f, seed, { regard: false });
  assis(p, f, seed, 0.5);
  // anticipation (petit recul) puis il se penche vers l'écran
  const lean = kf(f, [[0, 8], [6, 4, E.out], [22, 24, E.outBack], [SCRUTE_DUREE, 22]]);
  const tilt = 5 * Math.sin((2 * Math.PI * Math.max(0, f - 20)) / 46) * sm(18, 30, f);
  p.torse = [lean + 0.8 * noise(seed + 'tx', f / 20), 2 * noise(seed + 'ty', f / 50), 0];
  p.couAvance = kf(f, [[0, 0], [8, -0.01], [24, 0.07, E.outBack]]);
  p.cou = [-lean * 0.75 - 4 + 2 * noise(seed + 'cx', f / 25), 3 * noise(seed + 'cy', f / 40), tilt];
  p.sT = 1 + wobble(f, 8, 0.05, 3, 6);
  p.expr = f < 12 ? 'neutre' : 'plisse';
  p.regard = [f < 40 ? 0 : Math.round(noise(seed + 'rg', f / 12)), f < 12 ? 0 : 0];
  // main droite : remonte les lunettes (montée, contact, repousse, retour au clavier)
  const [mg, md] = MAINS_CLAVIER;
  p.bras[0] = brasIK(p, 0, mg, [1, -1, -0.6]);
  const nez = pointTete(p, [0, 0.0, G.tete / 2 + 0.1]);
  const kc = SCRUTE_LUNETTES;
  const a = sm(kc - 10, kc - 2, f) * (1 - sm(kc + 6, kc + 14, f));
  const pousse = kf(f, [[kc - 1, 0], [kc + 3, 0.035, E.out]]);
  const cible: V3 = [lerp(md[0], nez[0] - 0.02, a), lerp(md[1], nez[1] - 0.08 + pousse, a), lerp(md[2], nez[2], a)];
  p.bras[1] = brasIK(p, 1, cible, [-1, -0.6, -0.4], a > 0.5);
  // lunettes : remontées d'un coup, puis glissent doucement
  p.lunettes.dy = kf(f, [[kc, 0], [kc + 3, 0.035, E.out], [SCRUTE_DUREE, 0.012]]);
  return p;
}

function poseSurpris(f: number, seed: string): Pose {
  const p = base();
  vie(p, f, seed, { regard: false });
  const S = SURPRIS_SAUT, R = SURPRIS_RETOMBE;
  assis(p, f, seed, 0.3 + bump(f, S, R + 10) * 2);
  // anticipation : se tasse vers l'écran ; sursaut : bond en arrière, bras en l'air ; retombe, rebondit
  const lean = kf(f, [[0, 22], [S, 26, E.in], [S + 4, -20, E.out], [R + 4, -10], [30, -6], [SURPRIS_DUREE, -4]]);
  p.torse = [lean + wobble(f, R, 4, 3, 5), 0, wobble(f, R, 3, 2.5, 5)];
  p.pos = [0, 0.16 * bump(f, S, R) ** 0.8, -0.05 * bump(f, S, R + 6)];
  p.sT = f < S ? 1 - 0.08 * sm(0, S, f) : f < R ? 1.14 : 1 - 0.16 * Math.exp(-(f - R) / 4) * Math.cos((f - R) * 0.9);
  p.couAvance = kf(f, [[0, 0.07], [S, 0.08], [S + 3, -0.02, E.out], [24, 0]]);
  p.cou = [kf(f, [[0, -20], [S, -22], [S + 3, -8, E.out], [R, -2], [30, 2]]) + wobble(f, S + 3, 6, 3, 6), 0, 2 * noise(seed + 'cz', f / 15)];
  // tremblement de stupeur (pas figé), double clignement « double take »
  const tremble = f > R && f < 32 ? 1.2 * Math.sin(f * 2.7) : 0;
  p.cou[1] += tremble;
  p.expr = f < S - 1 ? 'plisse' : f < 34 ? 'surpris' : 'emerveille';
  p.bouche = f < S - 1 ? 'moue' : f < 34 ? 'O' : 'grandSourire';
  if ((f >= 24 && f <= 25) || (f >= 28 && f <= 29)) p.paupiere = 2;
  // bras : mains qui jaillissent vers le haut (paumes vers l'avant), puis retombent vers les cuisses
  const [mg, md] = MAINS_CLAVIER;
  const haut = sm(S, S + 4, f) * (1 - sm(R + 6, 36, f));
  const bas = sm(R + 6, 36, f);
  const cibleM = (cote: 0 | 1): V3 => {
    const sx = cote === 0 ? 1 : -1;
    const c0 = cote === 0 ? mg : md;
    const leve: V3 = [sx * 0.42, 1.35 + p.pos[1], 0.18];
    const repos: V3 = [sx * 0.2, ASSISE_Y + 0.4, 0.42];
    const v = f < S ? c0 : haut > 0.001 && bas < 0.999 ? ([lerp(c0[0], leve[0], haut), lerp(c0[1], leve[1], haut), lerp(c0[2], leve[2], haut)] as V3) : c0;
    return bas > 0 ? [lerp(v[0], repos[0], bas), lerp(v[1], repos[1], bas), lerp(v[2], repos[2], bas)] : v;
  };
  const wob = wobble(f, S + 4, 0.05, 3.5, 5);
  p.bras = [
    brasIK(p, 0, [cibleM(0)[0] + wob, cibleM(0)[1], cibleM(0)[2]], [1, -0.6, -0.4]),
    brasIK(p, 1, [cibleM(1)[0] - wob, cibleM(1)[1], cibleM(1)[2]], [-1, -0.6, -0.4]),
  ];
  // lunettes : sautent du nez, tournoient un peu, retombent avec un rebond
  const tL = f - S - 1;
  if (tL > 0) {
    const vol = 9; // durée du vol
    p.lunettes.dy = tL < vol ? 0.2 * Math.sin((Math.PI * tL) / vol) : Math.abs(wobbleCos(f, S + 1 + vol, 0.035, 3, 7)) * (f < S + vol + 12 ? 1 : 0);
    p.lunettes.rx = tL < vol ? -30 * Math.sin((Math.PI * tL) / vol) : wobble(f, S + 1 + vol, 10, 3, 6);
    p.lunettes.rz = tL < vol ? 12 * Math.sin((Math.PI * tL) / vol) : wobble(f, S + 1 + vol, 6, 2.5, 5);
    p.lunettes.dz = tL < vol ? 0.06 * Math.sin((Math.PI * tL) / vol) : 0;
  }
  p.regard = [0, f < S ? 0 : 0];
  return p;
}

function posePointe(f: number, seed: string, opts: Opts): Pose {
  const p = base();
  vie(p, f, seed, { regard: false });
  assis(p, f, seed, 0.8);
  const tourne = opts.tourne ?? POINTE_TOURNE_DEFAUT;
  const [c1, c2] = POINTE_COUPS;
  const F = POINTE_FACE;
  // buste : se penche vers l'écran pour pointer, puis se tourne vers la caméra (anticipation à l'opposé)
  const tour = kf(f, [[0, 0], [F - 10, 0], [F - 7, -0.12, E.out], [F, 1.08, E.inOut], [F + 6, 0.97], [F + 12, 1]]);
  p.torse = [kf(f, [[0, -4], [c1 - 3, 2], [c1, 12, E.outBack], [F - 6, 10], [F + 4, 3]]) + wobble(f, c2, 2, 3, 6), tour * tourne * 0.35, -3 * Math.sin(Math.PI * clamp(tour, 0, 1))];
  p.cou = [kf(f, [[0, -4], [c1, -10], [F - 6, -8], [F + 4, -2]]) + wobble(f, F, 4, 2.5, 5), tour * tourne * 0.65 + wobble(f, F, 3, 2, 5), wobble(f, F + 2, 5, 2, 4) + 4 * clamp(tour, 0, 1)];
  p.sT = 1 + wobble(f, c1, 0.05, 3.5, 6) + wobble(f, F, 0.05, 2.5, 5);
  // bras droit : recule (anticipation), puis deux coups de doigt vers l'écran ; reste tendu vers l'écran
  const [mg, md] = MAINS_CLAVIER;
  // (revue barrage v4 : le doigt s'arrêtait 25 cm devant la vitre, sur le bord du moniteur, et l'avant-bras cachait la
  //  bouche ; il touche maintenant la vitre, 10 cm plus bas)
  const ecr: V3 = [ECRAN[0] - 0.05, ECRAN[1] - 0.12, ECRAN[2] - 0.08];
  const recul: V3 = [md[0] - 0.1, md[1] + 0.12, 0.05];
  const tend = kf(f, [[0, 0], [c1 - 6, -1, E.inOut], [c1, 1, E.out], [c2 - 4, 0.72, E.inOut], [c2, 1, E.out], [POINTE_DUREE, 0.96]]);
  const t01 = clamp(tend, 0, 1);
  const from = tend < 0 ? md : md;
  const cible: V3 =
    tend < 0
      ? [lerp(md[0], recul[0], -tend), lerp(md[1], recul[1], -tend), lerp(md[2], recul[2], -tend)]
      : [lerp(from[0], ecr[0], t01), lerp(from[1], ecr[1], t01), lerp(from[2], ecr[2], t01)];
  p.bras[1] = brasIK(p, 1, cible, [-1, -0.8, -0.2], f >= c1 - 3);
  // bras gauche : reste sur le clavier, puis se lève un peu (geste « regarde ! »)
  const g = sm(F - 4, F + 4, f);
  p.bras[0] = brasIK(p, 0, [lerp(mg[0], 0.34, g), lerp(mg[1], 1.05, g) + 0.03 * Math.sin(f * 0.6) * g, lerp(mg[2], 0.3, g)], [1, -1, -0.5]);
  // visage : émerveillé ; bouche ouverte qui « parle » quand il se tourne vers la caméra
  p.expr = 'emerveille';
  const parle = f >= F - 2 ? (Math.floor((f - F) / 3) % 3 === 1 ? 'grandSourire' : 'ouvert') : f >= c1 - 2 ? 'O' : 'grandSourire';
  p.bouche = parle as BoucheHumain;
  p.regard = f < F - 4 ? [0, 0] : [0, 0];
  return p;
}

function posePatauge(f: number, seed: string): Pose {
  const p = base();
  vie(p, f, seed, { regard: false });
  const P = PATAUGE_PAS;
  const C2 = 2 * P;
  const jambe = (ph: number): JambePose => {
    // ph ∈ [0, 1) : 0..0.5 jambe en l'air (lève haut le genou pour sortir de l'eau), 0.5..1 appui
    if (ph < 0.5) {
      const u = ph / 0.5;
      return { r: [lerp(14, -30, u) - 26 * Math.sin(Math.PI * u), 0, 0], genou: 78 * Math.sin(Math.PI * u) ** 0.8 + 4 };
    }
    const u = (ph - 0.5) / 0.5;
    return { r: [lerp(-30, 14, u), 0, 0], genou: 4 + 5 * Math.sin(Math.PI * u) };
  };
  const phase = (f % C2) / C2;
  const j0 = jambe(phase), j1 = jambe((phase + 0.5) % 1);
  j0.r[2] = 3;
  j1.r[2] = -3;
  p.jambes = [j0, j1];
  const appui = phase >= 0.5 ? j0 : j1;
  p.hanche = hautHanche(appui.r[0], appui.genou);
  // balancier du corps : penché en avant, roule vers la jambe d'appui, petit écrasement à chaque pas
  const sw = Math.sin(2 * Math.PI * phase);
  const pasPhase = (f % P) / P;
  p.torse = [9 + 2 * Math.cos(4 * Math.PI * phase), 6 * sw, -4.5 * sw];
  p.rot = [0, 0, -1.5 * sw];
  p.pos = [0.03 * sw, 0, 0];
  p.s = 1 - 0.035 * Math.max(0, Math.cos(2 * Math.PI * pasPhase)) ** 6 + 0.02 * Math.sin(2 * Math.PI * pasPhase);
  // tête stabilisée (compense le roulis), regarde où il met les pieds de temps en temps
  const baisse = noise(seed + 'bas', f / 30) > 0.25;
  p.cou = [(baisse ? 16 : -2) - 0.6 * p.torse[0] + 2 * Math.sin(4 * Math.PI * phase), -p.torse[1] * 0.8 + 6 * noise(seed + 'cy', f / 40), 4.5 * sw * 0.8 + 2 * noise(seed + 'cz', f / 25)];
  p.regard = [Math.round(noise(seed + 'rx', f / 18)), baisse ? -1 : 0];
  // bras en balancier, écartés pour l'équilibre, mains qui flottent
  const b = (sx: number, ph: number) =>
    brasFK([-14 + 16 * Math.sin(2 * Math.PI * ph), 0, sx * (38 + 9 * Math.sin(2 * Math.PI * ph + 1.3) + 6 * noise(seed + sx, f / 22))], -34 + 12 * Math.sin(2 * Math.PI * ph + 0.8));
  p.bras = [b(1, phase + 0.5), b(-1, phase)];
  p.expr = noise(seed + 'ex', f / 45) > 0.35 ? 'agace' : 'concentre';
  p.bouche = p.expr === 'agace' ? 'grimace' : 'langue';
  p.chapeau = { dy: 0.008 * Math.max(0, Math.sin(4 * Math.PI * phase - 1.2)), rx: 2 * Math.sin(4 * Math.PI * phase - 0.8), rz: 2.5 * Math.sin(2 * Math.PI * phase - 0.9) };
  p.sac = 5 * Math.sin(4 * Math.PI * phase - 1.1);
  // éclaboussures : chaque pied qui sort puis replonge dans l'eau ; rond dans l'eau à la pose
  const parts: Particule[] = [];
  const anneaux: Anneau[] = [];
  const kMax = Math.floor(f / P);
  for (let k = Math.max(0, kMax - 2); k <= kMax; k++) {
    const sx = k % 2 === 0 ? -1 : 1; // jambe qui se pose à la fin du pas k
    const tPlouf = (k + 1) * P - 2;
    const tSort = k * P + 3;
    const zP = deplacementHumain('patauge', tPlouf) + 0.18;
    const zS = deplacementHumain('patauge', tSort) - 0.06;
    const xP = sx * G.hancheX;
    parts.push(
      ...gerbe(f, tPlouf, `${seed}plouf${k}`, { n: 9, o: [xP, PATAUGE_EAU_Y, zP], etal: [0.1, 0, 0.1], vh: [0.4, 1.1], vy: [1.2, 2.3], taille: [0.035, 0.06], couleurs: ['#dcecf5', '#bcd7ea', '#ffffff', '#9ec4de'], vie: 14, sol: PATAUGE_EAU_Y - 0.02 }),
      ...gerbe(f, tSort, `${seed}sort${k}`, { n: 6, o: [-xP, PATAUGE_EAU_Y + 0.05, zS], etal: [0.08, 0.04, 0.06], vh: [0.2, 0.6], vy: [0.6, 1.4], dir: [120, 240], taille: [0.03, 0.05], couleurs: ['#dcecf5', '#bcd7ea', '#9ec4de'], vie: 12, sol: PATAUGE_EAU_Y - 0.02 }),
    );
    const age = f - tPlouf;
    if (age >= 0 && age < 26) anneaux.push({ p: [xP, PATAUGE_EAU_Y + 0.004, zP], r: 0.12 + 0.55 * E.out(age / 26), a: 0.55 * (1 - age / 26) });
    if (age >= 6 && age < 30) anneaux.push({ p: [xP, PATAUGE_EAU_Y + 0.004, zP], r: 0.08 + 0.35 * E.out((age - 6) / 24), a: 0.35 * (1 - (age - 6) / 24) });
  }
  // sillage : un rond doux autour de chaque jambe d'appui
  const av = deplacementHumain('patauge', f);
  for (const sx of [1, -1]) anneaux.push({ p: [sx * G.hancheX, PATAUGE_EAU_Y + 0.003, av + 0.02], r: 0.2 + 0.02 * Math.sin(f * 0.5 + sx), a: 0.22 });
  p.particules = parts;
  p.anneaux = anneaux;
  return p;
}

function poseChasse(f: number, seed: string): Pose {
  const p = poseIdle(f, seed);
  p.paupiere = Math.max(p.paupiere, paupiereDe(clignement(f, seed + 'c'))) as Paupiere;
  const [t1, t2] = CHASSE_TAPES;
  // les yeux suivent le moustique (saccades rapides)
  const traque: [number, number][] = [[-1, 1], [1, 1], [0, 1], [-1, 0], [1, 0], [-1, 1]];
  const idx = Math.floor(f / 4) % traque.length;
  p.regard = f < t1 - 3 || (f > 30 && f < t2 - 3) ? traque[idx] : [0, 0];
  p.expr = f < t1 - 4 ? 'agace' : f < t1 ? 'plisse' : f < t1 + 6 ? 'aie' : f < 30 ? 'plisse' : f < t2 - 3 ? 'agace' : f < t2 + 6 ? 'aie' : 'agace';
  p.bouche = BOUCHE_EXPR[p.expr];
  if (f >= t2 + 6 && Math.floor(f / 5) % 3 === 0) p.bouche = 'serre';
  // la tête suit un peu le moustique, encaisse les claques, puis secoue « non »
  const suivi = f < t1 - 3 || (f > 30 && f < t2 - 3) ? 1 : 0;
  p.cou = [
    p.cou[0] - 8 * p.regard[1] * suivi + kf(f, [[t1 + 6, 0], [t1 + 10, 14], [28, 14], [32, 0]]) + wobble(f, t2, 10, 3, 6),
    p.cou[1] + 10 * p.regard[0] * suivi + (f > t2 + 6 ? 9 * Math.sin((f - t2 - 6) * 0.9) * Math.exp(-(f - t2 - 6) / 12) : 0),
    p.cou[2] + wobble(f, t1, -14, 3, 6),
  ];
  p.sT = 1 + wobble(f, t1, -0.06, 4, 7) + wobble(f, t2, -0.05, 4, 7);
  p.torse = [p.torse[0] + wobble(f, t2, 5, 3, 6), p.torse[1], p.torse[2] - 4 * sm(t1 - 6, t1, f) * (1 - sm(t1 + 2, t1 + 10, f)) + wobble(f, t1, -4, 3, 6)];
  // main droite : élan, claque sur la joue, regarde sa paume, élan, claque sur le cou, secoue la main
  const joue = pointTete(p, [-G.tete / 2 - 0.08, -0.12, 0.08]);
  const elan1 = pointTete(p, [-G.tete / 2 - 0.4, 0.05, 0.3]);
  const paume = pointTete(p, [-0.05, -0.22, G.tete / 2 + 0.3]);
  const cou = pointTete(p, [-G.tete / 2 - 0.06, -G.tete / 2 - 0.08, -0.04]);
  const elan2 = pointTete(p, [-G.tete / 2 - 0.42, -0.15, -0.2]);
  const repos: V3 = [-0.42, 0.68, 0.06];
  type K = [number, V3, ((t: number) => number)?];
  const ks: K[] = [
    [0, repos],
    [t1 - 9, repos],
    [t1 - 3, elan1, E.out],
    [t1, joue, E.in],
    [t1 + 5, joue],
    [t1 + 12, paume, E.inOut],
    [29, paume],
    [t2 - 9, repos, E.inOut],
    [t2 - 3, elan2, E.out],
    [t2, cou, E.in],
    [t2 + 4, cou],
    [t2 + 10, [-0.44, 0.9, 0.25]],
    [CHASSE_DUREE, repos],
  ];
  let cible: V3 = repos;
  for (let i = 1; i < ks.length; i++) {
    const [ta, a] = ks[i - 1];
    const [tb, b, e] = ks[i];
    if (f <= tb || i === ks.length - 1) {
      const u = (e ?? E.inOut)(clamp((f - ta) / (tb - ta), 0, 1));
      cible = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
      break;
    }
  }
  const secoue = f > t2 + 4 ? 0.05 * Math.sin((f - t2) * 2.2) * Math.exp(-(f - t2 - 4) / 10) : 0;
  p.bras[1] = brasIK(p, 1, [cible[0] + secoue, cible[1] + secoue * 0.5, cible[2]], [-1, -0.7, -0.3]);
  // la main gauche se lève un peu avec l'agacement
  p.bras[0] = brasFK([-8 + wobble(f, t1, 8, 3, 6), 0, 12 + wobble(f, t2, 6, 3, 6)], -20 - 25 * sm(t2 + 4, t2 + 10, f));
  // petites étincelles de la claque
  const zap = (t: number, o: V3, k: string) => gerbe(f, t, seed + k, { n: 7, o, etal: [0.02, 0.02, 0.02], vh: [1.0, 1.8], vy: [-0.6, 1.4], g: 0, frein: 7, taille: [0.03, 0.045], couleurs: ['#ffffff', '#fff3b0', '#ffe27a'], vie: 9 });
  p.particules = [...zap(t1, [joue[0] - 0.05, joue[1] + 0.06, joue[2] + 0.1], 'z1'), ...zap(t2, [cou[0] - 0.05, cou[1], cou[2] + 0.05], 'z2')];
  p.chapeau.rx += wobble(f, t1, 6, 3, 6) + wobble(f, t2, -6, 3, 6);
  p.chapeau.rz += wobble(f, t1, -8, 3, 6);
  return p;
}

function poseVictoire(f: number, seed: string): Pose {
  const p = base();
  vie(p, f, seed);
  const D = VICTOIRE_DECOLLE, A = VICTOIRE_ATTERRIT;
  const [r0, r1] = VICTOIRE_REBOND;
  // accroupi (anticipation), bond, atterrissage amorti, 2e petit bond, puis pose fière
  const crouch = f < D ? sm(0, D - 1, f) : f < D + 2 ? 1 - (f - D) / 2 : 0;
  const land = f >= A ? Math.exp(-(f - A) / 5) * Math.max(0, Math.cos((f - A) * 0.35)) : 0;
  const land2 = f >= r1 ? 0.5 * Math.exp(-(f - r1) / 4) * Math.max(0, Math.cos((f - r1) * 0.45)) : 0;
  const pre2 = bump(f, r0 - 4, r0 + 1) * 0.5;
  const pli = Math.max(crouch, land, land2, pre2);
  const enLair = (f > D && f < A) || (f > r0 && f < r1);
  const th = enLair ? -32 : -38 * pli;
  const kn = enLair ? 58 : 76 * pli;
  p.jambes = [
    { r: [th, 0, 4], genou: kn },
    { r: [th + (enLair ? 8 : 0), 0, -4], genou: kn + (enLair ? -12 : 0) },
  ];
  p.hanche = hautHanche(th, kn);
  const saut = f > D && f < A ? 0.5 * Math.sin((Math.PI * (f - D)) / (A - D)) : f > r0 && f < r1 ? 0.18 * Math.sin((Math.PI * (f - r0)) / (r1 - r0)) : 0;
  p.pos = [0, saut, 0];
  p.s = f < D ? 1 - 0.14 * crouch : f < D + 5 ? 1.2 - 0.04 * (f - D) : f >= A ? 1 - 0.2 * land - 0.1 * land2 + wobble(f, A + 3, 0.04, 3, 6) : 1.04;
  p.torse = [22 * pli + (enLair ? -8 : 0) + 1.5 * noise(seed + 'tx', f / 30), 4 * noise(seed + 'ty', f / 40), 2 * noise(seed + 'tz', f / 35)];
  p.cou = [-14 * pli + (enLair ? -10 : -6) + 3 * noise(seed + 'cx', f / 28), p.regard[0] * 14 + 8 * noise(seed + 'cy', f / 30), 4 * noise(seed + 'cz', f / 24)];
  // bras : élan vers l'arrière, puis en V au-dessus de la tête ; poings qui pompent
  const leve = sm(D - 2, D + 4, f);
  const pompe = f > A + 4 ? 26 * Math.max(0, Math.sin((f - A - 4) * 0.42)) : 0;
  const bras = (sx: number, ph: number): BrasPose => {
    const elan = 45 * crouch * (1 - leve);
    const x = lerp(elan, -168, leve) + wobble(f, A, 10, 2.5, 5) * leve;
    const z = sx * lerp(10, 26 + 6 * Math.sin(f * 0.21 + ph), leve);
    return brasFK([x, 0, z], -10 - lerp(0, 12 + pompe * (sx > 0 ? 1 : 0.8), leve));
  };
  p.bras = [bras(1, 0), bras(-1, 1.7)];
  // visage : fier pendant l'élan, émerveillé en l'air, content (cris de joie) ensuite
  p.expr = f < D ? 'fier' : f < A + 4 ? 'emerveille' : f > 52 && Math.floor(f / 20) % 2 === 1 ? 'fier' : 'content';
  p.bouche = f < D ? 'coin' : f < A + 4 ? 'grandSourire' : Math.floor(f / 6) % 2 ? 'grandSourire' : 'ouvert';
  if (p.expr === 'fier') p.bouche = 'coin';
  // chapeau et sac : suivi décalé (le chapeau décolle un peu en retombant)
  const flotte = f > D + 4 && f < A + 2 ? Math.sin((Math.PI * (f - D - 4)) / (A - D - 2)) : 0;
  p.chapeau = { dy: 0.1 * Math.max(0, flotte) + Math.abs(wobble(f, A + 2, 0.03, 3, 7)), rx: -10 * flotte + wobble(f, A + 2, 8, 3, 6), rz: 6 * flotte + wobble(f, A + 2, -5, 2.5, 6) };
  p.sac = -14 * flotte + wobble(f, A, 12, 3, 5) + wobble(f, r1, 6, 3, 5);
  // poussière à l'atterrissage
  const pous = (t: number, k: string, n: number) =>
    gerbe(f, t, seed + k, { n, o: [0, 0.04, 0.02], etal: [0.25, 0.02, 0.18], vh: [0.6, 1.4], vy: [0.3, 0.9], g: 1.2, frein: 3.5, taille: [0.05, 0.1], couleurs: ['#8d7454', '#a08766', '#6f5a40', '#b49a74'], vie: 22 });
  p.particules = [...pous(A, 'p1', 14), ...pous(r1, 'p2', 7)];
  return p;
}

/** Pose complète d'une action à l'image locale f. */
export function poseHumain(action: ActionHumain, f: number, graine = 'humain', opts: Opts = {}): Pose {
  switch (action) {
    case 'assisTape':
      return poseAssisTape(f, graine);
    case 'scrute':
      return poseScrute(f, graine);
    case 'surpris':
      return poseSurpris(f, graine);
    case 'pointe':
      return posePointe(f, graine, opts);
    case 'patauge':
      return posePatauge(f, graine);
    case 'chasseMoustique':
      return poseChasse(f, graine);
    case 'victoire':
      return poseVictoire(f, graine);
    default:
      return poseIdle(f, graine);
  }
}

/** Ré-oriente un bras quand le buste a été modifié après coup (ex. regard imposé) — non utilisé par défaut. */
export const _interne = { brasIK, brasFK, matTorse };
/** Outils partagés avec les actions de l'ouvrier (humain/ouvrier.ts). */
export const _outils = { base, vie, clignement, paupiereDe, regardVie, gerbe, brasRepos, r01, sm, clamp, lerp, rad };
