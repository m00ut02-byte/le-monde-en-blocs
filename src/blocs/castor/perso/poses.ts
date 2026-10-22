import { random } from 'remotion';
import { blinkAt, bump, E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import type { Bouche, Expr, Paupiere } from './textures';
import { avanceSousEau } from './constantes';
import { dortHutte, grandit, mangeBrindille, montreDents, nageSousEau, perplexe, ronge } from './actions';
import { avanceRetour, avanceSortie, FILE_CYCLE } from './constantesParachute';
import { assisCroise, blase, caisseSerein, caisseVent, fier, file, retourCaisse, sortCaisse, soupir, surchauffe } from './parachute';

// Bibliothèque d'actions du castor : chaque action est une fonction PURE de l'image locale f
// (0 = début de l'action) qui renvoie une pose complète (angles en degrés, longueurs en blocs pour taille 1).

export type ActionCastor =
  | 'poseBuche'
  | 'idle'
  | 'porteBranche'
  | 'nage'
  | 'tasseBoue'
  | 'regardeCamera'
  // ajoutées pour la vidéo complète (perso/actions.ts)
  | 'ronge'
  | 'montreDents'
  | 'dortHutte'
  | 'mangeBrindille'
  | 'nageSousEau'
  | 'perplexe'
  | 'grandit'
  // ajoutées pour la vidéo 3 « les castors parachutés » (perso/parachute.ts)
  | 'caisseVent'
  | 'caisseSerein'
  | 'surchauffe'
  | 'sortCaisse'
  | 'blase'
  | 'soupir'
  | 'retourCaisse'
  | 'assisCroise'
  | 'fier'
  | 'file';

/** Réglages optionnels de certaines actions (passés par les props de <Castor>). */
export type OptionsAction = {
  /** 'ronge' : image locale où l'arbre bascule (défaut RONGE_CHUTE_DEFAUT) */
  chuteA?: number;
  /** 'grandit' : durée de la croissance 0,5 → 1 (défaut GRANDIT_DUREE) */
  duree?: number;
  /** 'nageSousEau' : hauteur de la surface dans le repère local du castor (les bulles s'y arrêtent) */
  surface?: number;
  /** 'ronge' : côté de la chute de l'arbre (+1 = vers +X local, −1 = vers −X) */
  cote?: 1 | -1;
  /** 'sortCaisse', 'blase' : niveau de « blasé » (1 un peu sonné, 2 paupières mi-closes, 3 totalement résigné) */
  niveau?: 1 | 2 | 3;
  /** 'retourCaisse' : distance jusqu'au centre de la caisse, derrière lui (défaut RETOUR_DISTANCE) */
  distance?: number;
  /** actions assises dans une caisse : [hauteur, z] du dessus du bord avant où s'agrippent les pattes (défaut ASSISE_CAISSE.bord) */
  bord?: [number, number];
  /** 'caisseVent' : force du vent, 0 à 1 (défaut 1) */
  vent?: number;
};

// ——— Gabarit (taille 1 ≈ 1,2 bloc de long, queue comprise) ———
export const G = {
  hanche: [0, 0.12, -0.33] as V3, // pivot du corps (arrière-bas du corps)
  corps: [0.56, 0.44, 0.66] as V3,
  cou: [0, 0.34, 0.6] as V3, // dans le repère du corps
  tete: [0.6, 0.45, 0.46] as V3,
  teteC: [0, 0.08, 0.14] as V3, // centre de la tête dans le repère du cou
  museau: [0.3, 0.15, 0.12] as V3,
  epaule: [0.19, 0.1, 0.58] as V3, // repère du corps (x = ±)
  bras: 0.22, // longueur épaule → bout de patte
  hancheArr: [0.21, 0.18, -0.2] as V3, // pattes arrière (repère racine)
  queue: [0, 0.09, 0] as V3,
};
/** Bûche : longueur (axe X) et rayon. */
export const BUCHE = { long: 0.62, r: 0.09 };

/** Image locale où la bûche frappe le barrage. */
export const IMPACT_POSE_BUCHE = 22;
/** Durée utile de l'action poseBuche (après : pose fière stable qui respire). */
export const DUREE_POSE_BUCHE = 60;
/** Position de la bûche posée (centre, repère local du castor, taille 1 ; à multiplier par taille). */
export const BUCHE_POSEE: V3 = [0, BUCHE.r, 0.56];
/** Image locale du clin d'œil dans regardeCamera. */
export const CLIN_OEIL = 24;
/** Durée utile de regardeCamera (après : pose fière qui respire). */
export const DUREE_REGARDE_CAMERA = 60;
/** regardeCamera démarre tourné de ce nombre de degrés (vers sa gauche) puis se tourne vers +Z local. */
export const REGARD_CAMERA_YAW_DEPART = 70;
/** porteBranche : anticipation avant le premier bond, période d'un bond, avance par bond. */
export const PORTE_BRANCHE_DEPART = 5;
export const PORTE_BRANCHE_CYCLE = 9;
export const PORTE_BRANCHE_PAS = 0.3;
/** porteBranche du petit (graine « petit ») : il trottine, ~1,5 bond quand le grand en fait 1. */
export const PORTE_BRANCHE_CYCLE_PETIT = 6;
/** Période d'un bond de porteBranche selon la graine du castor. */
export const cycleBranche = (graine?: string) => (graine === 'petit' ? PORTE_BRANCHE_CYCLE_PETIT : PORTE_BRANCHE_CYCLE);
/** Vitesse moyenne de porteBranche (blocs par image, taille 1). */
export const PORTE_BRANCHE_VITESSE = PORTE_BRANCHE_PAS / PORTE_BRANCHE_CYCLE;
/** Vitesse de nage (blocs par image, taille 1). */
export const NAGE_VITESSE = 0.02;
/** tasseBoue : cycle et images (dans le cycle) des trois coups. */
export const TASSE_BOUE_CYCLE = 24;
export const TASSE_BOUE_COUPS = [6, 12, 20] as const;

/** Déplacement le long de +Z local (blocs, déjà multiplié par la taille). */
export function deplacementCastor(action: ActionCastor, f: number, taille = 1, cycle = PORTE_BRANCHE_CYCLE, distance?: number): number {
  if (action === 'nage') return NAGE_VITESSE * Math.max(0, f) * taille;
  if (action === 'porteBranche') return avanceBonds(f, cycle) * taille;
  if (action === 'nageSousEau') return avanceSousEau(f) * taille;
  // vidéo 3 : 'file' avance par bonds (cycle FILE_CYCLE), 'sortCaisse' saute hors de la caisse,
  // 'retourCaisse' repart en arrière (valeur négative) jusqu'à la caisse située à `distance` derrière lui
  if (action === 'file') return avanceBonds(f, FILE_CYCLE) * taille;
  if (action === 'sortCaisse') return avanceSortie(Math.max(0, f)) * taille;
  if (action === 'retourCaisse') return avanceRetour(Math.max(0, f), distance) * taille;
  return 0;
}

function avanceBonds(f: number, P = PORTE_BRANCHE_CYCLE): number {
  const t = f - PORTE_BRANCHE_DEPART;
  if (t <= 0) return 0;
  const k = Math.floor(t / P), c = t - k * P;
  // phase en l'air : 5/9 du cycle
  const air = (5 * P) / PORTE_BRANCHE_CYCLE;
  const frac = c < air ? E.inOut(c / air) : 1;
  return PORTE_BRANCHE_PAS * (k + frac);
}

// ——— Pose ———
export type Particule = {
  p: V3;
  s: number;
  c: string;
  r?: V3;
  /** rendu spécial : 'bulle' (translucide, brillante), 'feuille' (plaque plate), 'copeau' (lamelle) */
  m?: 'bulle' | 'feuille' | 'copeau';
};
export type Bras = { rot: V3; len: number };
export type Pose = {
  pos: V3;
  yaw: number;
  roll: number;
  /** écrasement global (1 = neutre, < 1 écrasé, > 1 étiré) */
  s: number;
  pitch: number; // corps (négatif = se cabre)
  torse: number; // gonflement du torse (1 = neutre)
  respire: number;
  cou: V3;
  oreilles: [V3, V3];
  bras: [Bras, Bras]; // [+X, −X]
  jambes: [number, number];
  queue: [V3, V3];
  expr: Expr;
  paupiere: Paupiere;
  regard: [number, number];
  bouche: Bouche;
  museau: number;
  buche: { p: V3; r: V3; s: V3 } | null;
  branche: { r: V3 } | null;
  particules: Particule[];
  etincelle: { s: number; r: number; at?: V3 } | null;
  // ——— champs ajoutés (optionnels : absents = rendu identique au test) ———
  /** facteur d'échelle global (multiplie la prop taille) — 'grandit' */
  echelle?: number;
  /** allongement du corps le long de Z (1 = neutre) — 'nageSousEau' */
  allonge?: number;
  /** longueur des incisives (1 = neutre) */
  dents?: number;
  /** incisives « fer » : matériau métallique + position du reflet qui balaie (null = pas de reflet) */
  dentsMetal?: { reflet: number | null };
  /** brindille tenue (repère du corps écrasé, comme les pattes) : centre, rotation (deg), segments déjà rongés */
  brindille?: { p: V3; r: V3; ronge: boolean[] } | null;
  // ——— champs ajoutés pour la vidéo 3 (optionnels : absents = rendu d'origine) ———
  /** langue qui pend : longueur (1 = neutre, elle halète autour de 1) */
  langue?: number;
  /** joues battues par le vent : angle d'ouverture (deg) de la joue −X puis +X */
  joues?: [number, number];
  /** bras croisés sur le poitrail, 0 → 1 (remplacent les pattes avant dès que > 0) */
  brasCroises?: number;
  /** queue attachée dans le repère RACINE (et non au bas du dos) : point d'attache, rotation de l'ensemble, étirement */
  queueRacine?: { at: V3; rot: V3; long: number };
  /** lacet de la tête autour de la VERTICALE (deg), pour les poses au corps redressé (assis) ; cou[1] reste alors à 0 */
  teteYaw?: number;
};

export const base = (): Pose => ({
  pos: [0, 0, 0],
  yaw: 0,
  roll: 0,
  s: 1,
  pitch: 0,
  torse: 1,
  respire: 0,
  cou: [0, 0, 0],
  oreilles: [[0, 0, 0], [0, 0, 0]],
  bras: [{ rot: [0, 0, 0], len: 1 }, { rot: [0, 0, 0], len: 1 }],
  jambes: [0, 0],
  queue: [[-35, 0, 0], [32, 0, 0]],
  expr: 'neutre',
  paupiere: 0,
  regard: [0, 0],
  bouche: 'neutre',
  museau: 1,
  buche: null,
  branche: null,
  particules: [],
  etincelle: null,
});

export const rad = (d: number) => (d * Math.PI) / 180;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const r01 = (seed: string, i: number, k: number) => random(`${seed}:${i}:${k}`);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ——— Couche « vie » : clignements, regards, oreilles (décalés par la graine) ———
export function clignement(f: number, seed: string): number {
  let t = 8 + Math.floor(r01(seed, 0, 1) * 50);
  let o = 1;
  for (let i = 1; i < 400 && t <= f + 1; i++) {
    if (f - t <= 6) o = Math.min(o, blinkAt(f, t));
    if (r01(seed, i, 2) < 0.22 && f - (t + 7) <= 6 && f >= t + 7) o = Math.min(o, blinkAt(f, t + 7)); // double clignement
    t += 45 + Math.floor(r01(seed, i, 3) * 70);
  }
  return o;
}
export const paupiereDe = (o: number): Paupiere => (o > 0.75 ? 0 : o > 0.3 ? 1 : 2);

export function regardVie(f: number, seed: string): [number, number] {
  const keysX: [number, number][] = [[-100, 0]];
  const keysY: [number, number][] = [[-100, 0]];
  let t = Math.floor(r01(seed, 0, 4) * 20);
  for (let i = 1; i < 400 && t <= f; i++) {
    const a = r01(seed, i, 5), b = r01(seed, i, 6);
    keysX.push([t, a < 0.3 ? -1 : a > 0.7 ? 1 : 0]);
    keysY.push([t, b < 0.2 ? -1 : b > 0.85 ? 1 : 0]);
    t += 14 + Math.floor(r01(seed, i, 7) * 34);
  }
  return [keysX[keysX.length - 1][1], keysY[keysY.length - 1][1]];
}

export function oreillesVie(f: number, seed: string): [V3, V3] {
  let g = 0, d = 0;
  let t = 20 + Math.floor(r01(seed, 0, 8) * 60);
  for (let i = 1; i < 300 && t <= f; i++) {
    const cote = r01(seed, i, 9);
    const w = wobble(f, t, 28, 4.5, 7);
    if (cote < 0.45) g += w;
    else if (cote < 0.9) d += w;
    else {
      g += w;
      d += w;
    }
    t += 40 + Math.floor(r01(seed, i, 10) * 80);
  }
  return [[g * 0.3, 0, g], [d * 0.3, 0, -d]];
}

export function vie(p: Pose, f: number, seed: string, opts: { regard?: boolean; clign?: boolean } = {}) {
  if (opts.clign !== false) p.paupiere = Math.max(p.paupiere, paupiereDe(clignement(f, seed))) as Paupiere;
  if (opts.regard !== false) p.regard = regardVie(f, seed);
  const o = oreillesVie(f, seed);
  p.oreilles = [
    [p.oreilles[0][0] + o[0][0], p.oreilles[0][1], p.oreilles[0][2] + o[0][2]],
    [p.oreilles[1][0] + o[1][0], p.oreilles[1][1], p.oreilles[1][2] + o[1][2]],
  ];
}

// ——— Géométrie : épaule dans le repère racine, bras orienté vers une cible (IK à un segment) ———
export function epauleRacine(pitchDeg: number, posY: number): [number, number] {
  const a = rad(pitchDeg);
  const [, ey, ez] = G.epaule;
  return [posY + G.hanche[1] + ey * Math.cos(a) - ez * Math.sin(a), G.hanche[2] + ey * Math.sin(a) + ez * Math.cos(a)];
}
export function brasVers(pitchDeg: number, posY: number, cible: [number, number], roll = 0): Bras {
  const [sy, sz] = epauleRacine(pitchDeg, posY);
  const dy = cible[0] - sy, dz = cible[1] - sz;
  const a = rad(pitchDeg);
  const by = dy * Math.cos(a) + dz * Math.sin(a);
  const bz = -dy * Math.sin(a) + dz * Math.cos(a);
  const b = (Math.atan2(-bz, -by) * 180) / Math.PI;
  const L = Math.hypot(dy, dz);
  return { rot: [b, 0, roll], len: clamp(L / G.bras, 0.75, 1.4) };
}

// ——— Particules (balistique pure, rebond amorti au sol y = 0) ———
export type Gerbe = {
  n: number;
  o: V3;
  etal?: V3; // dispersion de l'origine
  vh: [number, number]; // vitesse horizontale (blocs/s)
  vy: [number, number];
  dir?: [number, number]; // angle de départ (deg) min/max autour de l'axe Y (0 = +Z)
  g?: number;
  taille: [number, number];
  couleurs: string[];
  vie: number; // images
  rebond?: number;
  frein?: number; // frottement de l'air (poussière)
  gonfle?: boolean;
  sol?: number;
};
export function gerbe(f: number, t0: number, seed: string, o: Gerbe): Particule[] {
  const age = f - t0;
  if (age < 0 || age > o.vie) return [];
  const out: Particule[] = [];
  const dt = age / 30;
  const g = o.g ?? 9;
  const sol = o.sol ?? 0;
  for (let i = 0; i < o.n; i++) {
    const R = (k: number) => r01(seed, i, k);
    const ang = rad(lerp(o.dir?.[0] ?? 0, o.dir?.[1] ?? 360, R(1)));
    const vh = lerp(o.vh[0], o.vh[1], R(2));
    const vy = lerp(o.vy[0], o.vy[1], R(3));
    const e = o.etal ?? [0, 0, 0];
    const ox = o.o[0] + (R(4) - 0.5) * 2 * e[0], oy = o.o[1] + (R(5) - 0.5) * 2 * e[1], oz = o.o[2] + (R(6) - 0.5) * 2 * e[2];
    const vx = Math.sin(ang) * vh, vz = Math.cos(ang) * vh;
    let x: number, y: number, z: number;
    if (o.frein) {
      const k = o.frein, d = (1 - Math.exp(-k * dt)) / k;
      x = ox + vx * d;
      z = oz + vz * d;
      y = oy + vy * d - 0.5 * g * dt * dt;
    } else {
      // vol libre puis rebond(s) amorti(s)
      const disc = vy * vy + 2 * g * Math.max(0, oy - sol);
      const tl = (vy + Math.sqrt(disc)) / g;
      if (dt < tl) {
        x = ox + vx * dt;
        z = oz + vz * dt;
        y = oy + vy * dt - 0.5 * g * dt * dt;
      } else {
        const rb = o.rebond ?? 0.3;
        const vy2 = (g * tl - vy) * rb;
        const t2 = dt - tl;
        const tl2 = (2 * vy2) / g;
        const hx = vx * tl + vx * 0.5 * Math.min(t2, tl2), hz = vz * tl + vz * 0.5 * Math.min(t2, tl2);
        x = ox + hx;
        z = oz + hz;
        y = sol + (t2 < tl2 ? vy2 * t2 - 0.5 * g * t2 * t2 : 0);
      }
    }
    const t = age / o.vie;
    const s0 = lerp(o.taille[0], o.taille[1], R(7));
    const s = o.gonfle ? s0 * (0.5 + 1.1 * Math.sin(Math.min(1, t * 1.1) * Math.PI) ** 0.7) * (1 - t) ** 0.4 : s0 * (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3);
    if (s <= 0.004) continue;
    const spin = (R(8) - 0.5) * 900 * Math.min(dt, 0.6);
    out.push({ p: [x, Math.max(sol + s / 2, y), z], s, c: o.couleurs[Math.floor(R(9) * o.couleurs.length)], r: [spin, spin * 0.7, spin * 0.4] });
  }
  return out;
}

export const POUSSIERE = ['#b39a74', '#a48a64', '#c2a985', '#8f7655'];
export const ECLATS = ['#8a6a44', '#c9a46a', '#5a3d22', '#9c7a50', '#3d2e1f'];
export const BOUE = ['#3d2e1f', '#473624', '#2f2418', '#524029'];
export const ECUME = ['#e9f4f8', '#d6e8f0', '#ffffff'];

// ——— Actions ———

export function idle(f: number, seed: string): Pose {
  const p = base();
  const off = Math.floor(random(seed + 'off') * 300);
  const t = f + off;
  const souffle = Math.sin((2 * Math.PI * t) / 75);
  p.respire = souffle;
  p.s = 1 + 0.022 * souffle;
  p.pitch = -2 + 2 * noise(seed + 'p', t / 45);
  p.pos = [0.012 * noise(seed + 'x', t / 50), 0, 0];
  // petite inclinaison de tête curieuse de temps en temps
  let penche = 0;
  let tp = 30 + Math.floor(r01(seed, 0, 11) * 60);
  for (let i = 1; i < 100 && tp <= f + off; i++) {
    const sgn = r01(seed, i, 12) < 0.5 ? -1 : 1;
    penche += sgn * 13 * bump(t, tp, tp + 34) ** 0.6;
    tp += 70 + Math.floor(r01(seed, i, 13) * 90);
  }
  p.cou = [4 * noise(seed + 'np', t / 38) - 3 * souffle, 14 * noise(seed + 'ny', t / 55), 4 * noise(seed + 'nr', t / 60) + penche];
  // reniflement : le museau tressaute
  const ren = (t % 97) - 60;
  p.museau = 1 + (ren > 0 && ren < 12 ? 0.07 * Math.abs(Math.sin(ren * 1.6)) : 0);
  p.queue = [
    [-35 + 3 * Math.sin((2 * Math.PI * t) / 60), 50 + 9 * Math.sin((2 * Math.PI * t) / 64), 0],
    [32 + 6 * Math.sin((2 * Math.PI * (t - 8)) / 60), 42 + 14 * Math.sin((2 * Math.PI * (t - 9)) / 64), 0],
  ];
  p.bras = [{ rot: [3 * souffle, 0, 0], len: 1 }, { rot: [3 * souffle, 0, 0], len: 1 }];
  vie(p, t, seed);
  return p;
}

function poseBuche(f: number, seed: string): Pose {
  const p = base();
  const I = IMPACT_POSE_BUCHE;
  // corps : se cabre en soulevant, se cambre (anticipation), puis fouette vers l'avant
  let pitch: number;
  if (f < I) pitch = kf(f, [[0, -50], [8, -62, E.out], [16, -80], [I, 8, E.in]]);
  else pitch = kf(f, [[I, 6], [34, 4], [46, -12, E.outBack], [DUREE_POSE_BUCHE, -4]]) + wobbleCos(f, I, 5, 3, 6);
  // tremblement d'effort pendant qu'il porte
  const trem = f < I - 4 ? Math.sin(f * 2.7) * 1.2 : 0;
  p.pitch = pitch + trem;
  // écrasement / étirement
  if (f < I) p.s = kf(f, [[0, 1.0], [8, 1.1, E.out], [14, 1.14], [17, 1.04], [20, 1.12], [I, 1.1]]);
  else p.s = 1 + wobbleCos(f, I, -0.24, 2.6, 5.5) + 0.02 * Math.sin((2 * Math.PI * f) / 75) * clamp((f - 40) / 10, 0, 1);
  p.pos = [0, f < I ? 0.03 * bump(f, 2, 16) : 0, f < I ? kf(f, [[0, 0], [16, -0.04], [I, 0.04, E.in]]) : 0.04 - 0.04 * clamp((f - 30) / 20, 0, 1)];
  // tête : regarde la bûche en l'air, fouette en retard, puis regarde la bûche posée, puis devant
  // (v2 : tête moins renversée au sommet de l'effort, l'œil reste visible au-dessus de la bûche)
  const net = f < I ? kf(f, [[0, -14], [8, -22], [16, -26], [19, -22], [I, -4, E.in]]) : kf(f, [[I, -4], [25, 18, E.out], [30, 12], [38, 16], [46, -6, E.outBack], [DUREE_POSE_BUCHE, 0]]) + wobble(f, I + 2, 6, 3.2, 6);
  p.cou = [net - pitch, 6 * Math.sin(f * 0.21) * clamp(1 - f / 14, 0, 1) + (f > 40 ? kf(f, [[40, 0], [50, 8], [DUREE_POSE_BUCHE, 4]]) : 0), f > 28 && f < 44 ? 9 * bump(f, 28, 44) : 0];
  // bûche
  const r = BUCHE.r;
  if (f < I) {
    const y = kf(f, [[0, 0.48], [8, 0.66, E.out], [16, 0.85], [I, r, E.in]]);
    const z = kf(f, [[0, 0.2], [8, 0.12], [16, -0.08], [I, BUCHE_POSEE[2], E.out]]);
    const smear = f > 17 ? 1 + 0.35 * bump(f, 17, I) : 1; // étirement de vitesse
    p.buche = { p: [0, y, z], r: [kf(f, [[0, 0], [16, -25], [I, 10, E.in]]), 0, 6 * Math.sin(f * 0.5) * (f < 16 ? 1 : 0)], s: [1, smear, 1] };
  } else {
    const sq = 1 + wobbleCos(f, I, -0.3, 3.4, 7);
    p.buche = { p: [0, r * sq, BUCHE_POSEE[2]], r: [kf(f, [[I, 10], [I + 4, 0, E.out]]) + wobble(f, I, 4, 4, 8), 0, 0], s: [1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5] };
  }
  // bras : tiennent la bûche jusqu'à l'impact, la tapotent deux fois, puis se reposent
  const by = p.buche.p[1], bz = p.buche.p[2];
  if (f < 40) {
    const tap = f > I ? 0.09 * (bump(f, 30, 35) + bump(f, 35, 40)) : 0;
    const prise: [number, number] = [by + (f >= I ? r * 0.8 : 0.02) + tap, bz - (f >= I ? 0.02 : 0.06)];
    p.bras = [brasVers(p.pitch, p.pos[1], prise, -4), brasVers(p.pitch, p.pos[1], prise, 4)];
  } else {
    const k = E.inOut(clamp((f - 40) / 8, 0, 1));
    const prise: [number, number] = [by + r * 0.8, bz - 0.02];
    const a = brasVers(p.pitch, p.pos[1], prise);
    p.bras = [0, 1].map((i) => ({ rot: [lerp(a.rot[0], i ? -12 : 4, k), 0, 0], len: lerp(a.len, 1, k) })) as [Bras, Bras];
  }
  // pattes arrière sur la pointe en se cabrant, poussée au coup
  p.jambes = [kf(f, [[0, 8], [16, 14], [I, -12], [30, 0]]), kf(f, [[0, 6], [16, 12], [I, -14], [30, 0]])];
  // queue : appui au sol pendant qu'il se cabre, claque au moment de l'impact (suivi décalé)
  const qBase = -35 - pitch * 0.85 + (f < I ? 8 * bump(f, 10, I) : 0) + wobble(f, I + 1, 22, 3, 6);
  const qTip = 32 + (f < I ? -10 * bump(f, 12, I) : 0) + wobble(f, I + 3, 30, 3, 5);
  p.queue = [[qBase, 48, 0], [qTip, 38, 0]];
  // oreilles : plaquées pendant l'effort, ballottent à l'impact
  const ore = (f < I ? -18 : 0) + wobble(f, I, 30, 4, 6);
  p.oreilles = [[ore, 0, wobble(f, I, 20, 3.5, 5)], [ore, 0, -wobble(f, I + 1, 20, 3.5, 5)]];
  // visage
  if (f < 17) p.expr = 'effort';
  else if (f < I) p.expr = 'serre';
  else if (f < I + 5) p.expr = 'serre';
  else if (f < 40) p.expr = 'content';
  else p.expr = 'fier';
  p.bouche = f < I + 5 ? 'serre' : f < 40 ? 'sourire' : 'sourire';
  p.regard = f < I ? [0, 1] : f < 46 ? [0, -1] : [0, 0];
  if (f > 46) p.paupiere = paupiereDe(blinkAt(f, 52));
  vie(p, f, seed, { regard: false, clign: false });
  // effets : poussière, éclats, onde au sol
  const o: V3 = [0, 0.02, BUCHE_POSEE[2]];
  p.particules = [
    ...gerbe(f, I, seed + 'pous', { n: 12, o, etal: [0.3, 0, 0.08], vh: [0.6, 1.5], vy: [0.2, 0.7], g: 0.6, frein: 3.5, taille: [0.04, 0.075], couleurs: POUSSIERE, vie: 20, gonfle: true }),
    ...gerbe(f, I, seed + 'ecl', { n: 10, o: [0, 0.12, BUCHE_POSEE[2]], etal: [0.3, 0.02, 0.06], vh: [0.4, 1.1], vy: [1.4, 2.6], g: 9.8, taille: [0.03, 0.05], couleurs: ECLATS, vie: 34, rebond: 0.35 }),
    ...onde(f, I, o, 0.42, 9),
  ];
  return p;
}

/** Anneau de petits carrés qui s'élargit au sol (onde de choc pixel). */
export function onde(f: number, t0: number, o: V3, rmax: number, vieImg: number, couleur = '#e2cfa6'): Particule[] {
  const age = f - t0;
  if (age < 0 || age > vieImg) return [];
  const t = age / vieImg;
  const r = 0.12 + rmax * E.out(t);
  const s = 0.05 * (1 - t);
  const out: Particule[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    out.push({ p: [o[0] + Math.sin(a) * r * 1.6, o[1] + s / 2, o[2] + Math.cos(a) * r * 0.8], s, c: couleur });
  }
  return out;
}

export function porteBranche(f: number, seed: string, P = cycleBranche(seed)): Pose {
  const p = base();
  const D = PORTE_BRANCHE_DEPART;
  if (f < D) {
    // anticipation : s'accroupit
    p.s = kf(f, [[0, 1], [D, 0.84, E.out]]);
    p.pitch = kf(f, [[0, 0], [D, 6]]);
    p.cou = [kf(f, [[0, 0], [D, -8]]), 0, 0];
    p.jambes = [kf(f, [[0, 0], [D, 25]]), kf(f, [[0, 0], [D, 25]])];
    p.oreilles = [[-10, 0, 0], [-10, 0, 0]];
  } else {
    const t = f - D;
    // c : phase ramenée sur le cycle de référence (9 images), quel que soit le cycle réel P
    const c = ((t % P) * PORTE_BRANCHE_CYCLE) / P;
    const k = Math.floor(t / P);
    const cyc = (keys: [number, number][]) => kf(c, keys.map(([a, b]) => [a, b] as [number, number]));
    p.s = cyc([[0, 1.15], [2, 1.05], [4.5, 1.0], [5, 0.8], [7, 0.9], [9, 1.15]]);
    p.pos = [0, 0.14 * bump(c, 0, 5), 0];
    p.pitch = cyc([[0, -12], [2.5, -2], [5, 9], [7, 4], [9, -12]]);
    const lag = kf((c + PORTE_BRANCHE_CYCLE - 1.5) % PORTE_BRANCHE_CYCLE, [[0, -12], [2.5, -2], [5, 9], [7, 4], [9, -12]]);
    p.cou = [-lag * 0.9 + 4, 3 * Math.sin(k * 1.7), 2 * Math.sin(k * 2.3)];
    const avant = cyc([[0, 25], [2.5, -50], [5, -10], [7, 18], [9, 25]]);
    p.bras = [{ rot: [avant, 0, -4], len: 1 }, { rot: [avant + 6, 0, 4], len: 1 }];
    const arr = cyc([[0, 50], [3, 12], [5, -28], [7, 0], [9, 50]]);
    p.jambes = [arr, arr - 6];
    p.queue = [[-12 + 22 * Math.sin((2 * Math.PI * (c - 2)) / PORTE_BRANCHE_CYCLE), 6 * Math.sin(k * 1.3), 0], [14 + 28 * Math.sin((2 * Math.PI * (c - 3.5)) / PORTE_BRANCHE_CYCLE), 0, 0]];
    const air = bump(c, 0, 5);
    p.oreilles = [[-25 * air + wobble(c, 5, 15, 4, 8), 0, 0], [-25 * air + wobble(c, 5.5, 15, 4, 8), 0, 0]];
    // petite poussière à chaque atterrissage
    const parts: Particule[] = [];
    for (const kk of [k, k - 1]) {
      if (kk < 0) continue;
      const tl = D + kk * P + (5 * P) / PORTE_BRANCHE_CYCLE;
      const z0 = PORTE_BRANCHE_PAS * (kk + 1) - avanceBonds(f, P); // position de l'atterrissage dans le repère qui avance
      parts.push(...gerbe(f, tl, `${seed}b${kk}`, { n: 4, o: [0, 0.02, z0 - 0.15], etal: [0.25, 0, 0.15], vh: [0.3, 0.7], vy: [0.1, 0.4], g: 0.5, frein: 4, taille: [0.05, 0.08], couleurs: POUSSIERE, vie: 14, gonfle: true }));
    }
    p.particules = parts;
  }
  p.expr = 'neutre';
  p.bouche = 'serre';
  p.branche = { r: [wobble(f, PORTE_BRANCHE_DEPART + 5 + Math.max(0, Math.floor((f - PORTE_BRANCHE_DEPART - 5) / P)) * P, 6, 3, 6), 0, 4 * Math.sin(f * 0.7)] };
  vie(p, f, seed, { regard: false });
  p.regard = [0, f % 60 < 40 ? 0 : -1];
  return p;
}

function nage(f: number, seed: string): Pose {
  const p = base();
  const ond = Math.sin((2 * Math.PI * f) / 22);
  p.pos = [0, -0.5 + 0.022 * ond, 0];
  p.pitch = -12 + 2.5 * Math.sin((2 * Math.PI * (f - 3)) / 22);
  p.cou = [10 - 3 * Math.sin((2 * Math.PI * (f - 7)) / 22), 9 * noise(seed + 'ny', f / 40), 3 * Math.sin((2 * Math.PI * f) / 44)];
  const pag = Math.sin((2 * Math.PI * f) / 14);
  p.jambes = [40 * pag, -40 * pag];
  p.bras = [{ rot: [-30 - 25 * pag, 0, 0], len: 1 }, { rot: [-30 + 25 * pag, 0, 0], len: 1 }];
  p.queue = [[8, 22 * Math.sin((2 * Math.PI * f) / 18), 0], [4, 32 * Math.sin((2 * Math.PI * (f - 4)) / 18), 0]];
  p.oreilles = [[-6, 0, 0], [-6, 0, 0]];
  p.expr = 'neutre';
  p.bouche = 'neutre';
  vie(p, f, seed);
  if (p.regard[1] < 0) p.regard = [p.regard[0], 0];
  // sillage : petits carrés d'écume en V derrière la tête, rides autour du cou
  const parts: Particule[] = [];
  const avance = NAGE_VITESSE * f;
  for (let i = Math.max(0, Math.floor((f - 26) / 3)); i * 3 <= f; i++) {
    const t0 = i * 3;
    const age = f - t0;
    const zSpawn = NAGE_VITESSE * t0 + 0.62 - avance; // dans le repère qui avance
    const tt = age / 26;
    const s = 0.065 * (1 - tt) + 0.01;
    const ecart = 0.2 + age * 0.014;
    const j = (r01(seed + 'w', i, 1) - 0.5) * 0.05;
    for (const side of [-1, 1]) {
      parts.push({ p: [side * ecart + j, 0.004, zSpawn - age * 0.006], s, c: ECUME[(i + (side > 0 ? 1 : 0)) % 3] });
    }
    if (i % 2 === 0) parts.push({ p: [j * 2, 0.004, zSpawn - 0.9 - age * 0.004], s: s * 0.8, c: ECUME[1] });
  }
  // ride autour du cou
  const rr = 0.36 + 0.04 * Math.sin(f * 0.5);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i / 8) * Math.PI;
    parts.push({ p: [Math.sin(a) * rr, 0.004, 0.42 + Math.cos(a) * rr * 0.75], s: 0.035, c: ECUME[i % 3] });
  }
  p.particules = parts.map((q) => ({ ...q, p: [q.p[0], q.p[1] + 0.0 * q.s, q.p[2]] }));
  return p;
}

function tasseBoue(f: number, seed: string): Pose {
  const p = base();
  const P = TASSE_BOUE_CYCLE;
  const c = ((f % P) + P) % P;
  const k = Math.floor(f / P);
  const [c1, c2, c3] = TASSE_BOUE_COUPS;
  p.pitch = kf(c, [[0, -4], [4, -18], [c1, 6, E.in], [9, -14], [c2, 6, E.in], [15, 0], [18, 4], [c3, 8, E.in], [P, -4]]);
  p.s = 1 + wobbleCos(c, c1, -0.12, 3, 8) + wobbleCos(c, c2, -0.12, 3, 8) + wobbleCos(c, c3, -0.15, 3, 8) + 0.06 * bump(c, 0, c1 - 1) + 0.06 * bump(c, c1 + 2, c2 - 1);
  const pg = kf(c, [[0, 0], [4, -95, E.out], [c1, -10, E.in], [9, -5], [P, 0]]);
  const pd = kf(c, [[0, 0], [c1, 0], [10, -95, E.out], [c2, -10, E.in], [15, -5], [P, 0]]);
  p.bras = [{ rot: [pg, 0, -6], len: 1 }, { rot: [pd, 0, 6], len: 1 }];
  p.cou = [kf(c, [[0, 6], [4, 14], [c1, 22], [c2, 22], [18, 4], [c3, 14], [P, 6]]) - p.pitch * 0.6, 8 * Math.sin((2 * Math.PI * c) / P), 0];
  const qb = kf(c, [[0, -35], [14, -30], [18, 25, E.out], [c3, -40, E.in], [P, -35]]) + wobble(c, c3, 10, 4, 7);
  p.queue = [[qb - p.pitch, 0, 0], [kf(c, [[0, 32], [16, 20], [19, 60], [c3 + 1, 20, E.in], [P, 32]]), 0, 0]];
  p.jambes = [p.pitch * 0.5, p.pitch * 0.5];
  p.oreilles = [[wobble(c, c1, 18, 4, 7) + wobble(c, c2, 18, 4, 7), 0, 0], [wobble(c, c1 + 1, 18, 4, 7) + wobble(c, c3, 18, 4, 7), 0, 0]];
  p.expr = c > c3 - 1 && c < c3 + 5 ? 'serre' : 'effort';
  p.bouche = 'serre';
  vie(p, f, seed, { regard: false });
  // après le claquement de queue, elle relève les yeux : elle « vérifie » son travail
  p.regard = [Math.round(Math.sin(k * 1.9)), c > c3 ? 0 : -1];
  const parts: Particule[] = [];
  for (const kk of [k, k - 1]) {
    const t = kk * P;
    parts.push(...gerbe(f, t + c1, `${seed}g${kk}`, { n: 6, o: [0.19, 0.03, 0.48], etal: [0.05, 0, 0.05], vh: [0.3, 0.9], vy: [0.8, 1.8], dir: [-60, 120], taille: [0.035, 0.06], couleurs: BOUE, vie: 22, rebond: 0.15 }));
    parts.push(...gerbe(f, t + c2, `${seed}d${kk}`, { n: 6, o: [-0.19, 0.03, 0.48], etal: [0.05, 0, 0.05], vh: [0.3, 0.9], vy: [0.8, 1.8], dir: [-120, 60], taille: [0.035, 0.06], couleurs: BOUE, vie: 22, rebond: 0.15 }));
    parts.push(...gerbe(f, t + c3, `${seed}q${kk}`, { n: 9, o: [0, 0.03, -0.65], etal: [0.15, 0, 0.08], vh: [0.4, 1.2], vy: [1.0, 2.2], dir: [110, 250], taille: [0.035, 0.07], couleurs: BOUE, vie: 26, rebond: 0.15 }));
  }
  p.particules = parts;
  return p;
}

function regardeCamera(f: number, seed: string): Pose {
  const p = base();
  const Y0 = REGARD_CAMERA_YAW_DEPART;
  const C = CLIN_OEIL;
  // rotation du corps : anticipation (contre-rotation), demi-tour rapide avec dépassement amorti
  const yawAt = (t: number) => (t < 7 ? kf(t, [[0, Y0], [3, Y0], [7, Y0 + 9, E.out]]) : kf(t, [[7, Y0 + 9], [13, -7, E.out], [17, 0]]) + wobble(t, 13, -4, 3, 6));
  p.yaw = yawAt(f);
  // la tête suit en retard (suivi décalé)
  const lag = yawAt(f - 2.5) - p.yaw;
  // petit bond sur place pendant le demi-tour
  p.pos = [0, 0.07 * bump(f, 7, 13), 0];
  p.s = f < 13 ? kf(f, [[0, 1], [3, 1], [7, 0.86, E.out], [9, 1.12, E.out], [13, 1.04]]) : kf(f, [[13, 0.84], [16, 1.0, E.out], [20, 1.1, E.out], [C, 1.06], [C + 6, 1.08], [DUREE_REGARDE_CAMERA, 1.04]]) + wobble(f, 16, 0.04, 2.4, 5) + 0.02 * Math.sin((2 * Math.PI * f) / 70);
  // v3 (revue du test) : il ne se dresse plus — reste sur ses quatre pattes, juste le poitrail bombé
  p.pitch = kf(f, [[0, -2], [5, 4], [9, -6], [13, 2], [20, -7, E.outBack], [C, -6], [C + 8, -8], [DUREE_REGARDE_CAMERA, -5]]);
  p.torse = kf(f, [[0, 1], [14, 1], [20, 1.1, E.outBack], [DUREE_REGARDE_CAMERA, 1.09]]) + 0.015 * Math.sin((2 * Math.PI * f) / 70);
  // tête : regard qui précède, menton levé, penchée au clin d'œil
  const tilt = kf(f, [[0, 0], [C - 1, 0], [C + 2, 11, E.out], [C + 12, 6], [DUREE_REGARDE_CAMERA, 4]]) + wobble(f, C + 2, 3, 3, 6);
  p.cou = [kf(f, [[0, 2], [5, 8], [9, 0], [20, -8], [C, -10]]) - p.pitch, lag * 0.9 + kf(f, [[0, -12], [4, -22], [9, 0]]), tilt];
  // bras : +X se tape deux fois le poitrail (« c'est moi qui l'ai fait » — remplace le poing sur la hanche,
  // illisible en v2) puis reste posé sur le cœur ; −X lève la patte en salut, calé sur le clin d'œil
  const fier = clamp((f - 14) / 6, 0, 1);
  const salut = kf(f, [[C - 5, 12], [C - 1, -125, E.outBack], [C + 10, -112], [DUREE_REGARDE_CAMERA, -105]]) + wobble(f, C - 1, 10, 3, 6);
  const tape = 14 * (bump(f, 15, 18.5) + bump(f, 18.5, 22));
  p.bras = [
    { rot: [lerp(0, -62, E.outBack(fier)) + tape, 0, lerp(0, -30, E.outBack(fier))], len: lerp(1, 0.9, fier) },
    f < C - 5
      ? { rot: [lerp(0, 12, E.outBack(fier)), 0, lerp(0, -20, E.outBack(fier))], len: 1 }
      : { rot: [salut, 0, kf(f, [[C - 5, -20], [C - 1, -28]])], len: 1 },
  ];
  p.jambes = [kf(f, [[0, 0], [7, 12], [13, -6], [18, 0]]), kf(f, [[0, 0], [7, 12], [13, -6], [18, 0]])];
  p.queue = [[-35 - p.pitch * 0.8 + wobble(f, 13, 14, 3, 6), 52 - lag * 1.2, 0], [32 + wobble(f, 15, 20, 3, 5), 40 - lag * 1.8 + 8 * Math.sin((2 * Math.PI * f) / 40), 0]];
  p.oreilles = [[wobble(f, 13, 22, 4, 6), 0, 0], [wobble(f, 13.5, 22, 4, 6), 0, wobble(f, C + 1, 25, 4, 6)]];
  // visage
  if (f < 7) {
    p.expr = 'neutre';
    p.regard = [f < 2 ? 0 : -1, 0]; // les yeux trouvent la caméra AVANT le corps
  } else if (f < 14) {
    p.expr = 'neutre';
    p.regard = [0, 0];
  } else {
    p.expr = 'fier';
    p.regard = [0, 0];
  }
  if (f >= C && f < C + 8) p.expr = 'clin';
  p.bouche = f < 14 ? 'neutre' : 'sourire';
  vie(p, f, seed, { regard: false, clign: false });
  if (f < 7) p.paupiere = paupiereDe(blinkAt(f, 3));
  if (f > C + 8) p.paupiere = paupiereDe(Math.min(blinkAt(f, C + 26), blinkAt(f, C + 50)));
  // étincelle près de l'œil qui cligne
  const e = f - C;
  if (e >= 0 && e < 12) p.etincelle = { s: Math.sin((Math.PI * e) / 12) ** 0.6 * (1 + 0.25 * Math.sin(e * 1.8)), r: e * 9 };
  return p;
}

/** Pose complète d'une action à l'image locale f (fonction pure). */
export function poseCastor(action: ActionCastor, f: number, graine = 'castor', opts: OptionsAction = {}): Pose {
  const ff = Math.max(0, f);
  switch (action) {
    case 'ronge':
      return ronge(ff, graine, opts);
    case 'montreDents':
      return montreDents(ff, graine);
    case 'dortHutte':
      return dortHutte(ff, graine);
    case 'mangeBrindille':
      return mangeBrindille(ff, graine);
    case 'nageSousEau':
      return nageSousEau(ff, graine, opts);
    case 'perplexe':
      return perplexe(ff, graine);
    case 'grandit':
      return grandit(ff, graine, opts);
    case 'caisseVent':
      return caisseVent(ff, graine, opts);
    case 'caisseSerein':
      return caisseSerein(ff, graine, opts);
    case 'surchauffe':
      return surchauffe(ff, graine, opts);
    case 'sortCaisse':
      return sortCaisse(ff, graine, opts);
    case 'blase':
      return blase(ff, graine, opts);
    case 'soupir':
      return soupir(ff, graine);
    case 'retourCaisse':
      return retourCaisse(ff, graine, opts);
    case 'assisCroise':
      return assisCroise(ff, graine, opts);
    case 'fier':
      return fier(ff, graine);
    case 'file':
      return file(ff, graine);
    case 'poseBuche':
      return poseBuche(ff, graine);
    case 'porteBranche':
      return porteBranche(ff, graine);
    case 'nage':
      return nage(ff, graine);
    case 'tasseBoue':
      return tasseBoue(ff, graine);
    case 'regardeCamera':
      return regardeCamera(ff, graine);
    default:
      return idle(ff, graine);
  }
}
