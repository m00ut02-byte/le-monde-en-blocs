import { random } from 'remotion';
import { noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';

// Poses du poisson-globe (fonctions pures de l'image locale f). Repère local : il regarde +Z, Y vers le haut,
// +X = SON flanc gauche. Origine = centre du corps (contrat vidéo 9 : 1 unité = 10 cm, 1,2 de long, 0,6 de haut).

/** Cotes du corps (repère local, taille 1). */
export const GP = {
  corps: [0.55, 0.5, 0.62] as V3,
  corpsZ: 0.06,
  /** face avant du corps (z) */
  avant: 0.42,
  oeil: 0.19,
  oeilC: [0.16, 0.12] as [number, number],
  levres: [0.16, 0.1, 0.05] as V3,
  levresC: [0, -0.1, 0.505] as V3,
  pect: [0.285, -0.05, 0.14] as V3,
  pedoncule: -0.28,
};
/** Hauteur du centre du corps au-dessus du sable quand il nage à ras du fond (ventre à 0,15). */
export const Y_NAGE = 0.45;
/** Labourer : une poussée toutes les `periode` images, avance de `pas` par poussée. */
export const LABOUR = { periode: 16, pas: 0.12 };
/** Coquillage : trois coups de museau toutes les `periode` images (avance de `pas` chacun), à partir de `debut`. */
export const COQUILLAGE = { debut: 6, periode: 18, pas: 0.12, coups: 3 };
/** Pirouette : appel jusqu'à `appel`, tour complet de `appel` à `fin`. */
export const PIROUETTE = { appel: 6, fin: 26 };
/** Pondre : posée sur le sable à `pose`, œufs qui sortent de `ponte` à `fin`. */
export const PONTE = { pose: 14, ponte: 22, fin: 50 };
/** Chasser : élan à `elan`, au bout du sprint à `bout` (distance `distance`), revient de `retour` à `fin`. */
export const CHASSE = { elan: 4, bout: 13, distance: 0.9, retour: 36, fin: 62 };

export type ActionPoisson =
  | 'nager'
  | 'stationnaire'
  | 'labourer'
  | 'coquillage'
  | 'juger'
  | 'gene'
  | 'emu'
  | 'pirouette'
  | 'inspecter'
  | 'pondre'
  | 'garde'
  | 'chasser'
  | 'eloigner'
  | 'camera';
export type FormeOeil = 'rond' | 'heureux' | 'plisse' | 'brillant';
export type Bouche = 'neutre' | 'sourire' | 'o' | 'gene' | 'effort' | 'moue' | 'joie';

export type OptionsPoisson = {
  /** 'nager', 'inspecter', 'garde' : vitesse en unités par image */
  vitesse?: number;
  /** 'nager', 'inspecter', 'garde' : rayon du virage (> 0 vers son +X, < 0 vers −X ; absent = tout droit) */
  rayon?: number;
  /** 'gene', 'camera' : cap de la caméra vu du poisson, en degrés (voir capVers) */
  cap?: number;
  /** 'labourer' : avance par poussée */
  pas?: number;
  /** 'eloigner' : regard en arrière (défaut true) */
  regardArriere?: boolean;
};
export type EtapePoisson = [debut: number, action: ActionPoisson, options?: OptionsPoisson];

export type Pose = {
  pos: V3;
  lacet: number;
  pitch: number;
  roll: number;
  s: number;
  queue: number;
  pect: [number, number];
  /** inclinaison des pectorales vers le bas (labourer : elles battent le sable) */
  pectBas: number;
  dors: number;
  yeux: { ouv: number; gx: number; gy: number; forme: FormeOeil; taille: number };
  sourcils: [{ y: number; r: number }, { y: number; r: number }];
  bouche: Bouche;
  joues: number;
  rouge: number;
  /** 0..1 : intensité des gerbes de sable (labourer) — sert aussi aux bulles d'effort */
  sable: number;
};

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const eOut = (t: number) => 1 - (1 - clamp(t)) ** 2;
const ressort = (t: number, amorti = 4.5, freq = 8) => (t <= 0 ? 0 : 1 - Math.exp(-amorti * t) * Math.cos(freq * t));
const rebond = (t: number, duree = 5, freq = 1.1) => (t <= 0 ? 0 : Math.exp(-t / duree) * Math.sin(t * freq));
const bosse = (f: number, a: number, b: number) => (f <= a || f >= b ? 0 : Math.sin((Math.PI * (f - a)) / (b - a)));

function mix<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as unknown as number) - a) * t) as unknown as T;
  if (Array.isArray(a)) return a.map((v, i) => mix(v, (b as unknown as unknown[])[i], t)) as unknown as T;
  if (a && typeof a === 'object') {
    const o: Record<string, unknown> = {};
    for (const k in a) o[k] = mix((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t);
    return o as T;
  }
  return t < 0.5 ? a : b;
}

function neutre(): Pose {
  return {
    pos: [0, 0, 0],
    lacet: 0,
    pitch: 0,
    roll: 0,
    s: 1,
    queue: 0,
    pect: [30, 30],
    pectBas: 0,
    dors: 0,
    yeux: { ouv: 1, gx: 0, gy: 0, forme: 'rond', taille: 1 },
    sourcils: [{ y: 0, r: 0 }, { y: 0, r: 0 }],
    bouche: 'neutre',
    joues: 0,
    rouge: 0,
    sable: 0,
  };
}
const sourcils = (p: Pose, y: number, r: number, y2 = y, r2 = r) => {
  p.sourcils = [{ y, r }, { y: y2, r: r2 }];
};

// ————————————————————————————— vie permanente (toutes actions) —————————————————————————————
/** Nageoires qui frétillent, flottement, roulis, clignements, regards : ajoutés par-dessus chaque action. */
function vie(p: Pose, f: number, g: string, o: { flotte?: number; fret?: number; regards?: number; queue?: number }) {
  const fl = o.flotte ?? 1;
  p.pos[1] += 0.022 * fl * Math.sin(f / 13 + random(g) * 6);
  p.roll += 2.6 * fl * noise(g + 'roul', f / 34);
  p.pitch += 2 * fl * noise(g + 'tang', f / 40);
  // pectorales : battement rapide permanent (les poissons-globes « hélicent » avec)
  const fr = o.fret ?? 1;
  p.pect = [p.pect[0] + 22 * fr * Math.sin(f * 1.35), p.pect[1] + 22 * fr * Math.sin(f * 1.35 + 2.1)];
  p.dors += 9 * Math.sin(f * 0.55);
  p.queue += (o.queue ?? 7) * Math.sin(f * 0.32 + 1);
  // clignements : un toutes les 50 à 80 images, parfois double
  const P = 64;
  const i = Math.floor((f + 17) / P);
  const t0 = i * P - 17 + Math.floor(random(`${g}cl${i}`) * 26);
  const cl = (t: number) => (t < 0 || t > 5 ? 1 : t < 2 ? 1 - t / 2 : t < 3 ? 0 : (t - 3) / 2);
  let c = cl(f - t0);
  if (random(`${g}dbl${i}`) > 0.7) c = Math.min(c, cl(f - t0 - 8));
  p.yeux.ouv *= c;
  // regards : sauts tenus (les yeux bougent souvent)
  const R = o.regards ?? 1;
  if (R > 0) {
    const Q = 22;
    const j = Math.floor(f / Q);
    const cible = (k: number): [number, number] => [Math.round(random(`${g}gx${k}`) * 2 - 1), random(`${g}gy${k}`) > 0.75 ? 1 : random(`${g}gy${k}`) < 0.18 ? -1 : 0];
    const a = cible(j - 1), b = cible(j);
    const u = clamp((f - j * Q) / 2);
    p.yeux.gx += R * (a[0] + (b[0] - a[0]) * u);
    p.yeux.gy += R * (a[1] + (b[1] - a[1]) * u);
  }
}

// ————————————————————————————— actions —————————————————————————————
function nager(f: number, vit: number): Pose {
  const p = neutre();
  const w = f * (0.3 + vit * 8);
  p.queue = (14 + vit * 500) * Math.sin(w);
  p.lacet = -0.18 * p.queue;
  p.roll = 2 * Math.sin(w + 1);
  p.pect = [42, 42];
  p.s = 1 + 0.02 * Math.sin(w * 2);
  sourcils(p, 0.006, 0);
  if (Math.floor(f / 50) % 3 === 2 && (f % 50) < 10) p.bouche = 'o';
  return p;
}

function stationnaire(f: number): Pose {
  const p = neutre();
  p.pect = [36, 36];
  p.queue = 4 * Math.sin(f * 0.2);
  sourcils(p, 0.012 + 0.006 * Math.sin(f / 23), 4, 0.012 + 0.006 * Math.sin(f / 19 + 1), -2);
  p.bouche = (f % 70) < 14 ? 'o' : 'neutre';
  return p;
}

function labourer(f: number): Pose {
  const p = neutre();
  const P = LABOUR.periode;
  const u = (f % P) / P;
  const pousse = bosse(u, 0, 0.45);
  // il plonge le nez, bat fort des pectorales vers le sable, se tasse puis s'étire à chaque poussée
  p.pitch = 9 + 5 * pousse;
  p.pos[1] = -0.05 * pousse;
  p.pect = [58 + 34 * Math.sin(f * 0.8), 58 + 34 * Math.sin(f * 0.8 + 0.5)];
  p.pectBas = 35 + 20 * Math.sin(f * 0.8);
  p.queue = 24 * Math.sin(f * 0.75);
  p.lacet = 5 * Math.sin(f * 0.4);
  p.s = u < 0.12 ? 1 - 0.14 * Math.sin((u / 0.12) * Math.PI * 0.5) : 0.86 + 0.14 * ressort((u - 0.12) * 3, 3, 9) + 0.05 * bosse(u, 0.12, 0.5);
  p.yeux.forme = 'plisse';
  p.yeux.gy = -0.5;
  sourcils(p, -0.01, -16, -0.01, -16);
  p.bouche = 'effort';
  p.sable = 1;
  return p;
}

function coquillage(f: number): Pose {
  const p = neutre();
  const C = COQUILLAGE;
  const k = Math.floor((f - C.debut) / C.periode);
  const u = ((f - C.debut) % C.periode) / C.periode;
  const actif = f >= C.debut && k < C.coups;
  const coup = actif ? bosse(u, 0, 0.5) : 0;
  p.pitch = 6 + 10 * coup;
  p.s = actif ? 1 + 0.12 * coup - 0.1 * bosse(u, 0.5, 0.75) : 1;
  p.pect = [40 + 12 * coup, 40 + 12 * coup];
  p.queue = 18 * coup * Math.sin(f * 0.9);
  // il louche sur l'éclat : regard bas et vers le centre, langue de concentration (bouche « moue »)
  p.yeux.gy = -1.2;
  p.yeux.gx = 0;
  sourcils(p, -0.004, -10, -0.004, -10);
  p.bouche = 'moue';
  p.yeux.forme = coup > 0.4 ? 'plisse' : 'rond';
  return p;
}

function juger(f: number): Pose {
  const p = neutre();
  const t = clamp(f / 24);
  // il recule (nageoires en marche arrière), s'arrête, penche la tête, plisse un œil, hoche
  p.pitch = -6 * bosse(f, 0, 24) - 4;
  p.pect = [50, 50];
  p.roll = 12 * ss((f - 18) / 10) + 3 * rebond(f - 18, 6);
  p.yeux.gy = -0.8;
  p.yeux.forme = f > 22 ? 'plisse' : 'rond';
  sourcils(p, 0.03 * ss((f - 20) / 6), 10, -0.006, -14);
  p.bouche = f > 40 && f < 60 ? 'sourire' : 'moue';
  p.pitch += 8 * bosse(f, 44, 52) + 8 * bosse(f, 52, 60);
  p.s = 1 + 0.04 * rebond(f - 24, 4) - 0.02 * t;
  return p;
}

function gene(f: number): Pose {
  const p = neutre();
  // surpris (étiré, yeux ronds), il se retourne, puis gêné : yeux qui fuient, joues rouges, petite moue tremblée
  const surpris = bosse(f, 0, 14);
  p.s = 1 + 0.16 * surpris - 0.06 * ss((f - 16) / 8) + 0.04 * rebond(f - 14, 4, 1.3);
  p.yeux.taille = 1 + 0.15 * surpris;
  p.bouche = f < 14 ? 'o' : 'gene';
  sourcils(p, 0.04 * surpris + 0.016 * ss((f - 14) / 6), 16 * ss((f - 14) / 6), 0.04 * surpris + 0.016 * ss((f - 14) / 6), 16 * ss((f - 14) / 6));
  p.rouge = ss((f - 16) / 10);
  p.pect = [24 + 8 * Math.sin(f * 0.9), 24 + 8 * Math.sin(f * 0.9 + 1)];
  p.pitch = 6 * ss((f - 16) / 8);
  if (f > 18) {
    // regard qui se dérobe, de côté puis bref coup d'œil vers la caméra
    const k = Math.floor((f - 18) / 12) % 3;
    p.yeux.gx = k === 1 ? 0 : k === 0 ? 1.3 : -1.3;
    p.yeux.gy = k === 1 ? 0 : -1;
  }
  return p;
}

function emu(f: number): Pose {
  const p = neutre();
  const k = ss(f / 10);
  p.yeux.forme = 'brillant';
  p.yeux.taille = 1 + 0.12 * k;
  p.joues = ss((f - 4) / 14);
  p.rouge = ss((f - 6) / 12);
  sourcils(p, 0.03 * k, 18 * k, 0.03 * k, 18 * k);
  p.bouche = f < 16 ? 'o' : 'sourire';
  p.s = 1 + 0.08 * rebond(f, 5, 1.2);
  // figé, mais frémissant
  p.roll = 1.2 * Math.sin(f * 2.1);
  p.pect = [26, 26];
  return p;
}

function pirouette(f: number): Pose {
  const p = neutre();
  const A = PIROUETTE;
  const appel = bosse(f, 0, A.appel + 2);
  const tour = ss((f - A.appel) / (A.fin - A.appel));
  p.s = 1 - 0.16 * appel + 0.18 * bosse(f, A.appel, A.appel + 8) - 0.1 * bosse(f, A.fin - 2, A.fin + 6) + 0.04 * rebond(f - A.fin - 4, 5);
  p.roll = 360 * tour;
  p.pos[1] = 0.32 * bosse(f, A.appel - 1, A.fin + 4) - 0.05 * appel;
  p.pitch = -14 * bosse(f, A.appel, A.fin);
  p.queue = 30 * Math.sin(f * 0.9) * bosse(f, A.appel - 2, A.fin + 6);
  p.yeux.forme = 'heureux';
  p.bouche = 'joie';
  sourcils(p, 0.03, 10, 0.03, 10);
  p.pect = [60, 60];
  return p;
}

function inspecter(f: number): Pose {
  const p = nager(f, 0.012);
  // l'air critique : un sourcil levé, œil plissé, moue ; regard vers le sable, hochements de tête de jugement
  p.yeux.forme = 'plisse';
  p.yeux.gy = -1;
  p.yeux.gx = Math.sin(f / 21) > 0 ? 1 : 0;
  sourcils(p, 0.035, 14, -0.008, -12);
  p.bouche = 'moue';
  p.pitch = 7 + 5 * Math.sin(f / 15);
  p.roll += 6 * Math.sin(f / 31);
  return p;
}

function pondre(f: number): Pose {
  const p = neutre();
  const P = PONTE;
  const pose = ss(f / P.pose);
  p.pos[1] = -0.13 * pose;
  p.pitch = 4 * pose;
  const pousse = f > P.ponte && f < P.fin ? 1 : 0;
  p.s = 1 - 0.06 * pose + pousse * (0.035 * Math.sin(f * 1.3));
  p.roll = pousse * 1.5 * Math.sin(f * 2.4);
  p.yeux.forme = pousse ? 'heureux' : 'rond';
  p.bouche = pousse ? 'effort' : f > P.fin ? 'sourire' : 'neutre';
  sourcils(p, 0.01, pousse ? -8 : 6, 0.01, pousse ? -8 : 6);
  p.pect = [48, 48];
  p.queue = 6 * Math.sin(f * 0.4);
  p.sable = pousse * 0.25;
  return p;
}

function garde(f: number, vit: number): Pose {
  const p = nager(f, vit);
  // vigilant : sourcils bas, regard qui balaie de côté
  sourcils(p, -0.004, -8, -0.004, -8);
  p.yeux.gx = Math.round(Math.sin(f / 13) * 1.4);
  p.bouche = 'neutre';
  return p;
}

function chasser(f: number): Pose {
  const p = neutre();
  const C = CHASSE;
  const appel = bosse(f, 0, C.elan + 2);
  const sprint = bosse(f, C.elan, C.bout + 4);
  p.s = 1 - 0.14 * appel + 0.2 * sprint - 0.08 * bosse(f, C.bout, C.bout + 6);
  p.queue = 40 * Math.sin(f * 1.1) * (sprint + 0.4 * bosse(f, C.retour, C.fin));
  // au bout : « ouste ! » sourcils froncés, joues un peu gonflées, nageoires qui fouettent
  const ouste = bosse(f, C.bout - 2, C.retour);
  p.joues = 0.55 * ouste;
  p.pect = [40 + 40 * ouste * Math.sin(f * 1.8), 40 + 40 * ouste * Math.sin(f * 1.8 + 1.5)];
  p.pitch = -6 * sprint;
  p.roll = 6 * ouste * Math.sin(f * 0.7);
  sourcils(p, -0.016, -24, -0.016, -24);
  p.bouche = f < C.bout ? 'effort' : 'o';
  p.yeux.gy = -0.4;
  return p;
}

function eloigner(f: number, o: OptionsPoisson): Pose {
  const p = nager(f, Math.min(0.05, 0.0008 * f + 0.01));
  if (o.regardArriere !== false) {
    // un dernier regard par-dessus l'« épaule »
    const r = bosse(f, 6, 30);
    p.lacet += 22 * r;
    p.yeux.gx = 1.6 * r;
    p.bouche = r > 0.3 ? 'sourire' : 'neutre';
  }
  return p;
}

function camera(f: number): Pose {
  const p = neutre();
  // il fixe la caméra : regard droit, lent clignement, petit sourire, puis air décidé
  p.yeux.gx = 0;
  p.yeux.gy = 0;
  const lent = f > 20 && f < 30 ? Math.abs(f - 25) / 5 : 1;
  p.yeux.ouv = lent;
  p.bouche = 'sourire';
  const decide = ss((f - 34) / 8);
  sourcils(p, 0.006 - 0.016 * decide, -14 * decide, 0.006 - 0.016 * decide, -14 * decide);
  p.s = 1 + 0.06 * rebond(f - 34, 4);
  p.pect = [32, 32];
  return p;
}

const VIE: Record<ActionPoisson, { flotte?: number; fret?: number; regards?: number; queue?: number }> = {
  nager: { flotte: 0.6, fret: 0.6, regards: 0.7, queue: 0 },
  stationnaire: { flotte: 1, fret: 1, regards: 1 },
  labourer: { flotte: 0.15, fret: 0, regards: 0, queue: 0 },
  coquillage: { flotte: 0.3, fret: 0.6, regards: 0 },
  juger: { flotte: 0.8, fret: 0.8, regards: 0 },
  gene: { flotte: 0.6, fret: 0.4, regards: 0 },
  emu: { flotte: 0.4, fret: 0.35, regards: 0 },
  pirouette: { flotte: 0.2, fret: 0.5, regards: 0 },
  inspecter: { flotte: 0.6, fret: 0.5, regards: 0, queue: 0 },
  pondre: { flotte: 0.1, fret: 0.5, regards: 0 },
  garde: { flotte: 0.6, fret: 0.6, regards: 0, queue: 0 },
  chasser: { flotte: 0.3, fret: 0.3, regards: 0, queue: 0 },
  eloigner: { flotte: 0.5, fret: 0.5, regards: 0, queue: 0 },
  camera: { flotte: 1, fret: 0.8, regards: 0 },
};

const vitesseDe = (a: ActionPoisson, o: OptionsPoisson) => o.vitesse ?? (a === 'inspecter' ? 0.012 : a === 'garde' ? 0.018 : 0.025);

function poseAction(a: ActionPoisson, f: number, g: string, o: OptionsPoisson): Pose {
  switch (a) {
    case 'nager':
      return nager(f, vitesseDe(a, o));
    case 'stationnaire':
      return stationnaire(f);
    case 'labourer':
      return labourer(f);
    case 'coquillage':
      return coquillage(f);
    case 'juger':
      return juger(f);
    case 'gene':
      return gene(f);
    case 'emu':
      return emu(f);
    case 'pirouette':
      return pirouette(f);
    case 'inspecter':
      return inspecter(f);
    case 'pondre':
      return pondre(f);
    case 'garde':
      return garde(f, vitesseDe(a, o));
    case 'chasser':
      return chasser(f);
    case 'eloigner':
      return eloigner(f, o);
    case 'camera':
      return camera(f);
  }
  void g;
  return neutre();
}

// ————————————————————————————— enchaînements —————————————————————————————
type Seg = { de: number; action: ActionPoisson; o: OptionsPoisson };
const FONDU = 6;
function segments(action: ActionPoisson | EtapePoisson[], o: OptionsPoisson): Seg[] {
  if (typeof action === 'string') return [{ de: 0, action, o }];
  return action.map(([de, a, oo]) => ({ de, action: a, o: { ...o, ...(oo ?? {}) } }));
}
const segmentA = (s: Seg[], f: number) => {
  let i = 0;
  while (i + 1 < s.length && f >= s[i + 1].de) i++;
  return i;
};

export function posePoisson(action: ActionPoisson | EtapePoisson[], f: number, graine = 'poisson', o: OptionsPoisson = {}): Pose {
  const segs = segments(action, o);
  const i = segmentA(segs, f);
  const l = f - segs[i].de;
  let p = poseAction(segs[i].action, l, graine, segs[i].o);
  if (i > 0 && l < FONDU) p = mix(poseAction(segs[i - 1].action, f - segs[i - 1].de, graine, segs[i - 1].o), p, ss((l + 1) / (FONDU + 1)));
  vie(p, f, graine, VIE[segs[i].action]);
  return p;
}

// ————————————————————————————— déplacement —————————————————————————————
/** Déplacement dans le repère du poisson (avant `yaw` et `taille`) : décalage du pivot et cap supplémentaire (degrés). */
export type Deplacement = { pos: V3; lacet: number };

/** Le long d'un arc : distance parcourue s, rayon R (absent = tout droit). */
function arc(s: number, R?: number): Deplacement {
  if (!R || !isFinite(R)) return { pos: [0, 0, s], lacet: 0 };
  const th = s / R;
  return { pos: [R * (1 - Math.cos(th)), 0, R * Math.sin(th)], lacet: th / RAD };
}
const lance = (t: number, v: number, tau = 6) => (t <= 0 ? 0 : v * (t - tau * (1 - Math.exp(-t / tau))));

function deplacementAction(a: ActionPoisson, f: number, o: OptionsPoisson): Deplacement {
  switch (a) {
    case 'nager':
    case 'inspecter':
    case 'garde':
      return arc(lance(f, vitesseDe(a, o)), o.rayon);
    case 'labourer': {
      const P = LABOUR.periode;
      const k = Math.floor(Math.max(0, f) / P);
      const u = (Math.max(0, f) % P) / P;
      return { pos: [0, 0, (o.pas ?? LABOUR.pas) * (k + eOut(u / 0.45))], lacet: 0 };
    }
    case 'coquillage': {
      const C = COQUILLAGE;
      const t = f - C.debut;
      const k = Math.max(0, Math.min(C.coups, Math.floor(t / C.periode)));
      const u = k >= C.coups || t < 0 ? 0 : (t % C.periode) / C.periode;
      return { pos: [0, 0, C.pas * (k + eOut(u / 0.5))], lacet: 0 };
    }
    case 'juger':
      return { pos: [0, 0, -0.45 * ss(f / 24)], lacet: 0 };
    case 'gene':
    case 'camera': {
      const cap = o.cap ?? 0;
      const t0 = a === 'gene' ? 6 : 0;
      return { pos: [0, 0, 0], lacet: cap * ressort((f - t0) / 14, 4, 7) };
    }
    case 'chasser': {
      const C = CHASSE;
      const d = f < C.elan ? -0.05 * bosse(f, 0, C.elan + 2) : f < C.retour ? C.distance * eOut((f - C.elan) / (C.bout - C.elan)) : C.distance - (C.distance - 0.15) * ss((f - C.retour) / (C.fin - C.retour));
      return { pos: [0, 0, d], lacet: 0 };
    }
    case 'eloigner': {
      const v = (t: number) => Math.min(0.05, 0.0008 * t + 0.01);
      // intégrale de v : accélère jusqu'à 0,05 par image
      const t1 = (0.05 - 0.01) / 0.0008;
      const s = f <= 0 ? 0 : f < t1 ? 0.01 * f + 0.0004 * f * f : 0.01 * t1 + 0.0004 * t1 * t1 + 0.05 * (f - t1);
      void v;
      return arc(s, o.rayon);
    }
    default:
      return { pos: [0, 0, 0], lacet: 0 };
  }
}

const compose = (a: Deplacement, b: Deplacement): Deplacement => {
  const c = Math.cos(a.lacet * RAD), s = Math.sin(a.lacet * RAD);
  return { pos: [a.pos[0] + c * b.pos[0] + s * b.pos[2], a.pos[1] + b.pos[1], a.pos[2] - s * b.pos[0] + c * b.pos[2]], lacet: a.lacet + b.lacet };
};

/** Déplacement cumulé des étapes jusqu'à l'image f. */
export function deplacementPoisson(action: ActionPoisson | EtapePoisson[], f: number, o: OptionsPoisson = {}): Deplacement {
  const segs = segments(action, o);
  let d: Deplacement = { pos: [0, 0, 0], lacet: 0 };
  for (let i = 0; i < segs.length; i++) {
    const fin = i + 1 < segs.length ? segs[i + 1].de : Infinity;
    if (f < segs[i].de && i > 0) break;
    const l = Math.min(f, fin) - segs[i].de;
    d = compose(d, deplacementAction(segs[i].action, l, segs[i].o));
    if (f < fin) break;
  }
  return d;
}

export { TAU, clamp, ss };
