import { random } from 'remotion';
import { bump, kf, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';

// Poses du wombat : tout est une fonction pure de l'image locale f.
// Repère local : il regarde +Z, Y vers le haut ; +X = SON flanc gauche (à droite de l'écran quand on le voit de face).
// Indices de côté : 0 = +X, 1 = −X. Pattes : [avant +X, avant −X, arrière +X, arrière −X].

export type ActionWombat =
  | 'repos'
  | 'machonne'
  | 'trottine'
  | 'piedestal'
  | 'innocent'
  | 'camera'
  | 'renifle'
  | 'perplexe'
  | 'gene'
  | 'applaudit'
  | 'baille'
  | 'terrier';

/** Géométrie (unités monde à taille 1) : 1,1 du nez à la croupe, 0,7 au garrot, 0,6 de large. */
export const GW = {
  long: 1.1,
  haut: 0.7,
  large: 0.6,
  thorax: [0.56, 0.5, 0.4] as V3,
  thoraxC: [0, 0.39, 0] as V3,
  croupe: [0.6, 0.52, 0.38] as V3,
  croupeC: [0, 0.4, -0.33] as V3,
  /** jonction thorax / croupe (pivot du roulis de la croupe) */
  taille: [0, 0.4, -0.14] as V3,
  /** hauteur des épaules et des hanches (pivot des pattes) */
  hancheY: 0.17,
  avantZ: 0.08,
  arriereZ: -0.36,
  patteX: 0.2,
  patte: 0.17,
  /** base de la tête (repère du corps) */
  cou: [0, 0.42, 0.15] as V3,
  tete: [0.5, 0.4, 0.28] as V3,
  /** centre de la tête dans le repère du cou */
  teteC: [0, 0.03, 0.16] as V3,
  museau: [0.28, 0.19, 0.1] as V3,
  /** nez (avant du museau) et arrière de la croupe, au repos */
  nezZ: 0.55,
  arriereMaxZ: -0.55,
};
const EMPATTEMENT = GW.avantZ - GW.arriereZ;

export type Patte = {
  /** angle MONDE vers l'avant (degrés) */
  a: number;
  /** écart vers l'extérieur (degrés ; < 0 : vers le milieu) */
  e: number;
  /** patte rentrée dans le corps (levée du pied) */
  y: number;
  /** tangage MONDE du pied (0 = à plat ; > 0 : doigts en l'air) */
  pied: number;
};
export type Oreille = { /** bascule vers l'avant (degrés ; < 0 : couchée en arrière) */ p: number; /** ouverture vers l'extérieur (degrés) */ o: number };
export type Bouche = 'neutre' | 'sourire' | 'o' | 'gene';
export type FormeOeil = 'rond' | 'joie' | 'plisse';
export type Pose = {
  /** décalage du corps */
  pos: V3;
  /** tangage du corps (degrés ; < 0 : l'avant se lève), autour du point (hancheY, pivotZ) */
  pitch: number;
  roll: number;
  lacet: number;
  pivotZ: number;
  /** écrasement (< 1) / étirement (> 1) à volume constant */
  s: number;
  /** la croupe, qui roule à part : décalage latéral, roulis, lacet */
  croupe: { x: number; roll: number; lacet: number };
  pattes: [Patte, Patte, Patte, Patte];
  /** tête : tangage MONDE (> 0 : nez vers le bas), lacet (> 0 : vers +X), roulis */
  tete: V3;
  /** tête avancée (cou tendu) et décalée sur le côté */
  teteZ: number;
  teteX: number;
  /** gonflement du museau (1 = normal) */
  museau: number;
  /** truffe qui palpite, 0 → 1 */
  truffe: number;
  /** ouverture de la mâchoire (degrés) et décalage latéral (mastication) */
  machoire: number;
  machoireX: number;
  bouche: Bouche;
  oreilles: [Oreille, Oreille];
  yeux: { ouv: number; gx: number; gy: number; forme: FormeOeil; taille: number };
  /** sourcils [+X, −X] : hauteur (0 = repos) et inclinaison (degrés, > 0 = froncé) */
  sourcils: [{ y: number; r: number }, { y: number; r: number }];
  /** joues rouges, 0 → 1 */
  rouge: number;
  /** sifflote : âge (images) du sifflement, ou −1 */
  notes: number;
  /** touffe d'herbe dans la bouche, 0 (rien) → 1 (longue) */
  herbe: number;
  /** éclat du claquement de pattes, 0 → 1 */
  etincelle: number;
  respire: number;
};

export type OptionsWombat = {
  /** côté des gestes asymétriques (regard par-dessus l'épaule, tête penchée, demi-tour…) : +1 = +X local (défaut), −1 = −X */
  cote?: 1 | -1;
  /** décalage de phase du trot (images) */
  phase?: number;
  /** 'piedestal' : hauteur du dessus de la pierre ou de la souche (0,35 à 0,45 ; défaut 0,4) */
  piedestal?: number;
  /** 'piedestal' : images passées les pattes posées (défaut 24) */
  tenue?: number;
  /** 'piedestal' : false = il ne recule pas en redescendant (il reste au pied du piédestal) */
  recule?: boolean;
  /** 'innocent' : image locale où il arrête de siffloter et regarde par-dessus son épaule (défaut 40 ; Infinity = jamais) */
  epaule?: number;
  /** 'camera' : cap de la caméra par rapport à son axe, en degrés (> 0 : vers +X). Voir capVers(). Défaut 30 × cote */
  cap?: number;
  /** 'renifle' : hauteur de l'objet reniflé (0 = au sol, jusqu'à 0,45 = sur une pierre). Défaut 0 */
  hauteur?: number;
  /** 'terrier' : angle du demi-tour en degrés (défaut 180 × cote) */
  tourne?: number;
  /** 'terrier' : distance parcourue après le demi-tour (défaut 2) */
  distance?: number;
  /** 'terrier' : enfoncement dans le trou sur la fin du trajet (défaut 0,4) */
  enfonce?: number;
};

/** Une étape d'un enchaînement : [image locale de début, action, options propres à l'étape]. */
export type EtapeWombat = [number, ActionWombat, OptionsWombat?];

// ————————————————————————————— repères de temps exportés —————————————————————————————
/** Trot dandiné : durée d'un cycle (deux foulées) et vitesse en unités par image (sans glissement des pattes). */
export const TROT_CYCLE = 12;
const TROT_AMPLI = 30;
const APPUI = 0.55;
export const TROT_VITESSE = (2 * GW.patte * Math.sin((TROT_AMPLI * Math.PI) / 180)) / (APPUI * TROT_CYCLE);
/** 'machonne' : un coup de mâchoire toutes les `cycle` images ; il reprend une bouchée toutes les `reprise` images. */
export const MACHONNE = { cycle: 10, reprise: 96, plonge: 12 };
/** 'piedestal' : distance entre son pivot (au début de l'action) et le bord du piédestal, et avancée pendant la montée. */
export const PIEDESTAL_DISTANCE = 0.62;
export const PIEDESTAL_AVANCE = 0.56;
const PIEDESTAL_PHI = 62;
export type EtapesPiedestal = { appel: number; pose: number; descend: number; sol: number; duree: number };
/** 'piedestal' : il se tasse jusqu'à `appel`, pattes posées à `pose`, redescend à `descend`, au sol à `sol`, air satisfait jusqu'à `duree`. */
export const etapesPiedestal = (tenue = 24): EtapesPiedestal => ({ appel: 5, pose: 13, descend: 13 + tenue, sol: 21 + tenue, duree: 41 + tenue });
export const PIEDESTAL = etapesPiedestal();
/** 'innocent' : à `epaule` il se tait, tête tournée vers l'arrière à epaule + `tourne`, tenue `tenue` images, retour en `retour`. */
export const INNOCENT = { epaule: 40, tourne: 8, tenue: 18, retour: 9 };
export const RENIFLE_CYCLE = 8;
/** 'applaudit' : assis à `assis`, puis les pattes se touchent toutes les `cycle` images (à assis + cycle × n). */
export const APPLAUDIT = { assis: 9, cycle: 7 };
/** 'baille' : il inspire jusqu'à `appel`, gueule grande ouverte à `sommet`, refermée à `ferme`, fin à `duree`. */
export const BAILLE = { appel: 6, sommet: 15, ferme: 27, duree: 40 };
/** 'terrier' : il se tasse jusqu'à `appel`, demi-tour fini à `tourne`, puis s'éloigne en se dandinant. */
export const TERRIER = { appel: 4, tourne: 22 };
const FONDU = 5;

// ————————————————————————————— outils —————————————————————————————
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const frac = (v: number) => v - Math.floor(v);
const eOut = (t: number) => 1 - (1 - clamp(t)) * (1 - clamp(t));
const eIn = (t: number) => clamp(t) * clamp(t);
/** 0 → 1 avec dépassement amorti (t = 1 : presque posé). */
const ressort = (t: number, amorti = 4.5, freq = 8) => (t <= 0 ? 0 : 1 - Math.exp(-amorti * t) * Math.cos(freq * t));
/** Secousse amortie qui part de 0 à t = 0. */
const rebond = (t: number, duree = 5, freq = 1.1) => (t <= 0 ? 0 : Math.exp(-t / duree) * Math.sin(t * freq));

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

const patte = (a = 0, e = 0, y = 0, pied = 0): Patte => ({ a, e, y, pied });

function debout(): Pose {
  return {
    pos: [0, 0, 0],
    pitch: 0,
    roll: 0,
    lacet: 0,
    pivotZ: 0,
    s: 1,
    croupe: { x: 0, roll: 0, lacet: 0 },
    pattes: [patte(), patte(), patte(), patte()],
    tete: [0, 0, 0],
    teteZ: 0,
    teteX: 0,
    museau: 1,
    truffe: 0,
    machoire: 0,
    machoireX: 0,
    bouche: 'neutre',
    oreilles: [{ p: 0, o: 12 }, { p: 0, o: 12 }],
    yeux: { ouv: 1, gx: 0, gy: 0, forme: 'rond', taille: 1 },
    sourcils: [{ y: 0, r: 0 }, { y: 0, r: 0 }],
    rouge: 0,
    notes: -1,
    herbe: 0,
    etincelle: 0,
    respire: 0,
  };
}

// ————————————————————————————— repos vivant —————————————————————————————
function repos(f: number, graine: string): Pose {
  const p = debout();
  // le poids passe d'un côté à l'autre, la croupe suit avec du retard
  const poids = noise(graine + 'poids', f / 46);
  p.roll = 1.6 * poids;
  p.croupe.roll = 2.4 * noise(graine + 'poids', (f - 9) / 46);
  p.croupe.x = 0.008 * poids;
  // de temps en temps il se secoue : frisson de la croupe à la tête, oreilles qui claquent
  const P = 104;
  const t = ((f + 70) % P) - 52;
  if (t > 0 && t < 16) {
    const k = bump(t, 0, 16);
    p.croupe.roll += 9 * k * Math.sin(t * 1.6);
    p.roll += 4 * k * Math.sin(t * 1.6 - 0.8);
    p.tete[2] += 12 * k * Math.sin(t * 1.6 - 1.6);
    p.oreilles[0].o += 26 * k * Math.sin(t * 1.6 - 2);
    p.oreilles[1].o -= 26 * k * Math.sin(t * 1.6 - 2);
    p.yeux.ouv = 1 - 0.75 * k;
    p.s = 1 + 0.05 * k;
  }
  // un petit coup de truffe en l'air
  const tn = ((f + 20) % 62) - 40;
  if (tn > 0 && tn < 14) {
    const k = bump(tn, 0, 14);
    p.tete[0] -= 7 * k;
    p.truffe = Math.abs(Math.sin(tn * 1.1)) * k;
    p.teteZ = 0.012 * k;
  }
  return p;
}

// ————————————————————————————— mâchonne une touffe d'herbe —————————————————————————————
function machonne(f: number): Pose {
  const p = debout();
  const l = ((f % MACHONNE.reprise) + MACHONNE.reprise) % MACHONNE.reprise;
  const w = (TAU * f) / MACHONNE.cycle;
  // la mâchoire tourne en rond (mastication de ruminant miniature), les joues suivent, la tête dodeline
  const coup = 0.5 - 0.5 * Math.cos(w);
  p.machoire = 3 + 13 * coup;
  p.machoireX = 0.016 * Math.sin(w / 2);
  p.museau = 1 + 0.05 * coup;
  p.tete = [5 + 2.2 * Math.sin(w), 3 * Math.sin(w / 2), 3.5 * Math.sin(w / 2 + 0.6)];
  p.s = 1 + 0.018 * Math.sin(w + 1);
  p.oreilles = [{ p: -4 + 7 * coup, o: 14 }, { p: -4 + 7 * Math.max(0, Math.sin(w - 0.9)), o: 14 }];
  p.sourcils = [{ y: 0.006, r: -6 }, { y: 0.006, r: -6 }];
  // l'herbe raccourcit bouchée après bouchée…
  p.herbe = 1 - 0.6 * ss(l / (MACHONNE.reprise - MACHONNE.plonge));
  // … puis il replonge en chercher une : anticipation, plongeon de la tête, retour avec une touffe neuve
  const t = l - (MACHONNE.reprise - MACHONNE.plonge);
  if (t > 0) {
    const k = kf(t, [[0, 0], [2, -0.18, eOut], [6, 1, eOut], [8, 1], [MACHONNE.plonge, 0, eOut]]);
    p.tete[0] += 34 * k;
    p.teteZ = 0.03 * Math.max(0, k);
    p.pitch = 7 * Math.max(0, k);
    p.pivotZ = GW.arriereZ;
    p.pattes[0].a = p.pattes[1].a = 9 * Math.max(0, k);
    p.yeux.gy = k > 0.4 ? -1 : 0;
    p.oreilles[0].p = p.oreilles[1].p = 22 * k;
    p.machoire = 3 + 16 * Math.max(0, k);
    p.herbe = t < 6 ? p.herbe * (1 - t / 6) : 1;
    p.s = 1 - 0.05 * Math.max(0, k);
  }
  return p;
}

// ————————————————————————————— trot dandiné —————————————————————————————
/** Une patte sur un cycle : appui (elle recule sous le corps), puis levée (elle repasse devant, pied décollé). */
function pas(u: number): Patte {
  if (u < APPUI) return patte(TROT_AMPLI * (1 - (2 * u) / APPUI));
  const v = (u - APPUI) / (1 - APPUI);
  return patte(-TROT_AMPLI + 2 * TROT_AMPLI * ss(v), 0, 0.055 * Math.sin(Math.PI * v), -18 * Math.sin(Math.PI * v));
}
/** Décalage des pattes dans le cycle (trot : les diagonales ensemble). */
export const TROT_DECALAGE = [0, 0.5, 0.5, 0];

/** k : ampleur du dandinement (1 = trot normal ; plus fort de dos, pour le lire de loin). */
function trottine(f: number, o: OptionsWombat, k = 1): Pose {
  const p = debout();
  const ph = (f + (o.phase ?? 0)) / TROT_CYCLE;
  const w = TAU * ph;
  p.pattes = TROT_DECALAGE.map((d) => pas(frac(ph + d))) as Pose['pattes'];
  // le corps rebondit à chaque foulée ; les épaules roulent d'un côté, la croupe de l'autre, en retard : il se dandine
  p.pos = [0.014 * k * Math.sin(w), 0.012 + 0.018 * Math.cos(2 * w + 0.4), 0];
  p.s = 1 + 0.055 * Math.sin(2 * w + 1.5);
  p.roll = 4.5 * k * Math.sin(w);
  p.lacet = 4 * k * Math.sin(w + 1.3);
  p.pitch = 1.6 * Math.sin(2 * w + 0.5);
  p.croupe = { x: 0.03 * k * Math.sin(w - 0.9), roll: -10 * k * Math.sin(w - 0.7), lacet: -7 * k * Math.sin(w + 0.9) };
  // la tête reste braquée devant (elle compense le lacet), dodeline un peu, les oreilles ballottent
  p.tete = [3 + 3 * Math.sin(2 * w - 1.1), -3 * k * Math.sin(w + 1.3), 3.5 * Math.sin(w - 1)];
  p.oreilles = [
    { p: -10 + 12 * Math.sin(2 * w - 2.2), o: 14 + 8 * Math.sin(w - 1.2) },
    { p: -10 + 12 * Math.sin(2 * w - 2.8), o: 14 - 8 * Math.sin(w - 1.2) },
  ];
  p.sourcils = [{ y: 0.006, r: -4 }, { y: 0.006, r: -4 }];
  p.truffe = 0.3 + 0.3 * Math.sin(2 * w);
  return p;
}

// ————————————————————————————— pattes avant sur un piédestal —————————————————————————————
const hauteurPiedestal = (o: OptionsWombat) => clamp(o.piedestal ?? 0.4, 0.15, 0.55);
/** Angle (degrés) dont le corps se cabre pour poser les pattes avant à la hauteur h. */
/** Il se hausse aussi sur ses postérieurs (les hanches montent de PIEDESTAL_HAUSSE). */
const PIEDESTAL_HAUSSE = 0.05;
export const cabrePiedestal = (h: number) => Math.asin(clamp((h + GW.patte * Math.cos(PIEDESTAL_PHI * RAD) - GW.hancheY - PIEDESTAL_HAUSSE) / EMPATTEMENT, 0, 0.95)) / RAD;

function piedestal(f: number, o: OptionsWombat, graine: string): Pose {
  const cote = o.cote ?? 1;
  const E = etapesPiedestal(o.tenue);
  const theta = cabrePiedestal(hauteurPiedestal(o));
  if (f >= E.duree) {
    // il reste là, content de lui : sourire qui s'éteint doucement
    const p = repos(f - E.duree, graine);
    if (f < E.duree + 24) p.bouche = 'sourire';
    return p;
  }
  const p = debout();
  p.pivotZ = GW.arriereZ;
  // m : 0 au sol → 1 pattes posées (dépassement : les pattes passent au-dessus du bord avant de se poser)
  const m = f < E.appel ? 0 : f < E.descend ? ressort((f - E.appel - 2) / (E.pose - E.appel - 2), 5.5, 4.6) : 1 - eIn((f - E.descend) / (E.sol - E.descend));
  const mc = clamp(m);
  p.pitch = -theta * m;
  p.pos = [0, PIEDESTAL_HAUSSE * mc, 0];
  p.pattes[0] = patte(PIEDESTAL_PHI * mc, 0, 0.03 * bump(f, E.appel, E.pose));
  p.pattes[1] = patte(PIEDESTAL_PHI * mc, 0, 0.03 * bump(f - 1, E.appel, E.pose));
  // les postérieurs poussent par petits pas pendant qu'il avance (et qu'il recule)
  const pousse = bump(f, E.appel, E.pose + 1) + (o.recule === false ? 0 : bump(f, E.descend, E.sol + 2));
  p.pattes[2] = patte(-16 * pousse * Math.sin(f * 1.5), 0, 0.03 * pousse * Math.max(0, Math.sin(f * 1.5 + 1)) - PIEDESTAL_HAUSSE * mc);
  p.pattes[3] = patte(16 * pousse * Math.sin(f * 1.5), 0, 0.03 * pousse * Math.max(0, -Math.sin(f * 1.5 + 1)) - PIEDESTAL_HAUSSE * mc);
  // écrasement d'appel, étirement du bond, tassement à la pose puis à l'atterrissage
  p.s = kf(f, [[0, 1], [E.appel, 0.85, eOut], [E.appel + 3, 1.14, eOut], [E.pose, 0.94], [E.pose + 4, 1.02], [E.pose + 8, 1], [E.descend, 1], [E.descend + 3, 1.06], [E.sol, 0.86, eIn], [E.sol + 4, 1.05], [E.sol + 8, 1]]);
  p.croupe.roll = 5 * rebond(f - E.pose, 6, 1.2) + 4 * rebond(f - E.sol, 5, 1.3);
  if (f < E.appel) {
    // il vise le dessus : nez levé, oreilles couchées
    const q = eOut(f / E.appel);
    p.tete = [-10 * q, 0, 0];
    p.yeux.gy = 1;
    p.oreilles = [{ p: -30 * q, o: 12 }, { p: -30 * q, o: 12 }];
    p.sourcils = [{ y: 0.012 * q, r: 6 * q }, { y: 0.012 * q, r: 6 * q }];
  } else if (f < E.descend) {
    // posé : il se tient là un instant, hume l'air, regarde ailleurs (c'est le moment du « pop » derrière lui)
    const t = f - E.pose;
    const tour = ss(t / 8) - 1.6 * ss((t - (E.descend - E.pose) * 0.55) / 8);
    p.tete = [-8 - 4 * Math.sin(t / 5), cote * 26 * tour, cote * 5 * tour];
    p.yeux.gx = Math.round(cote * tour);
    p.yeux.gy = 1;
    p.truffe = Math.abs(Math.sin(t * 0.8)) * ss(t / 4);
    p.oreilles = [{ p: 8 + 6 * rebond(t, 5, 1.4), o: 8 }, { p: 8 + 6 * rebond(t - 2, 5, 1.4), o: 8 }];
    p.sourcils = [{ y: 0.014, r: -6 }, { y: 0.014, r: -6 }];
    p.roll = 1.5 * Math.sin(t / 6);
  } else if (f < E.sol) {
    p.tete = [6, 0, 0];
    p.oreilles = [{ p: -18, o: 16 }, { p: -18, o: 16 }];
  } else {
    // petit air satisfait : yeux plissés de contentement, sourire, il se trémousse
    const t = f - E.sol;
    const k = bump(t, 0, E.duree - E.sol + 6);
    p.yeux.forme = t > 2 && t < E.duree - E.sol - 4 ? 'joie' : 'rond';
    p.bouche = 'sourire';
    p.roll = 4 * Math.exp(-t / 9) * Math.sin(t * 1.25);
    p.croupe.roll += -11 * Math.exp(-t / 10) * Math.sin(t * 1.25 - 0.7);
    p.croupe.x = 0.02 * Math.exp(-t / 10) * Math.sin(t * 1.25 - 0.4);
    p.tete = [-7 * k, cote * 5 * k, cote * 7 * k + 3 * Math.exp(-t / 9) * Math.sin(t * 1.25 - 1.4)];
    p.oreilles = [{ p: 6 + 14 * rebond(t - 3, 4, 1.6), o: 16 }, { p: 6 + 14 * rebond(t - 6, 4, 1.6), o: 16 }];
    p.sourcils = [{ y: 0.012 * k, r: -8 * k }, { y: 0.012 * k, r: -8 * k }];
  }
  return p;
}

// ————————————————————————————— air innocent, puis regard par-dessus l'épaule —————————————————————————————
function innocent(f: number, o: OptionsWombat): Pose {
  const cote = o.cote ?? 1;
  const ep = o.epaule ?? INNOCENT.epaule;
  const p = debout();
  // il regarde en l'air en sifflotant, se balance d'une patte sur l'autre
  const entre = ressort(f / 8, 4, 6);
  const w = (TAU * f) / 22;
  p.tete = [-20 * entre + 2.5 * Math.sin(2 * w), -cote * 16 * entre + 5 * Math.sin(w), -cote * 6 * entre + 4 * Math.sin(w - 0.6)];
  p.roll = 2.6 * Math.sin(w) * clamp(f / 10);
  p.croupe = { x: 0.012 * Math.sin(w - 0.8), roll: -4 * Math.sin(w - 0.8) * clamp(f / 10), lacet: 0 };
  p.pattes[0] = patte(0, 0, 0.022 * Math.max(0, Math.sin(w)) * clamp(f / 10));
  p.pattes[1] = patte(0, 0, 0.022 * Math.max(0, -Math.sin(w)) * clamp(f / 10));
  p.yeux.gy = 1;
  p.yeux.gx = Math.round(-cote * 0.6 * entre + 0.5 * Math.sin(w / 2));
  p.sourcils = [{ y: 0.02 * entre, r: -9 * entre }, { y: 0.02 * entre, r: -9 * entre }];
  p.bouche = 'o';
  p.museau = 0.92 + 0.04 * Math.sin(2 * w);
  p.notes = f;
  p.oreilles = [{ p: 4 + 5 * Math.sin(2 * w), o: 18 }, { p: 4 + 5 * Math.sin(2 * w - 1), o: 18 }];
  p.s = 1 + 0.02 * Math.sin(2 * w);
  const t = f - ep;
  if (t < 0) return p;
  // il se tait : les yeux filent d'abord sur le côté, puis la tête pivote d'un coup vers l'arrière (avec dépassement)
  const fin = INNOCENT.tourne + INNOCENT.tenue;
  const k = t < fin ? ressort((t - 2) / (INNOCENT.tourne - 2), 4.4, 6.5) : 1 - ss((t - fin) / INNOCENT.retour);
  const q = debout();
  // (la tête d'un wombat ne fait pas demi-tour : les épaules pivotent, la croupe reste, la tête et les yeux font le reste)
  q.tete = [4, cote * 74, cote * -8];
  q.teteX = cote * 0.08;
  q.teteZ = 0.04;
  q.lacet = cote * 38;
  q.croupe = { x: 0, roll: cote * 3, lacet: -cote * 20 };
  q.roll = -cote * 3;
  q.yeux = { ouv: 1, gx: cote, gy: -1, forme: 'rond', taille: 1.12 };
  q.sourcils = [{ y: 0.03, r: -4 }, { y: 0.03, r: -4 }];
  q.oreilles = [{ p: 14, o: 4 }, { p: 14, o: 4 }];
  q.s = 1.03;
  const r = mix(p, q, k);
  r.notes = -1;
  r.bouche = 'neutre';
  r.museau = 1;
  r.yeux.gx = t < 2 || k > 0.3 ? cote : 0;
  r.yeux.gy = k > 0.5 ? -1 : 0;
  r.yeux.taille = 1 + 0.12 * clamp(k);
  if (t >= fin + INNOCENT.retour) {
    // retour face à nous, l'air de rien : un petit sourire, les yeux droit devant
    const a = t - fin - INNOCENT.retour;
    r.tete = [-3, 0, 2 * Math.sin(a / 9)];
    r.yeux = { ouv: 1, gx: 0, gy: 0, forme: 'rond', taille: 1 };
    r.bouche = a > 3 ? 'sourire' : 'neutre';
    r.sourcils = [{ y: 0.012, r: -6 }, { y: 0.012, r: -6 }];
    r.roll = 0;
    r.croupe = { x: 0, roll: 0, lacet: 0 };
    r.pattes[0].y = r.pattes[1].y = 0;
  }
  return r;
}

// ————————————————————————————— regard caméra —————————————————————————————
function camera(f: number, o: OptionsWombat): Pose {
  const cote = o.cote ?? 1;
  const cap = o.cap ?? 30 * cote;
  const p = debout();
  // la tête pivote vers la caméra (au plus 70°, les yeux font le reste), dépassement, oreilles qui se dressent
  const k = ressort((f - 1) / 7, 4.2, 6.5);
  const lacet = clamp(cap, -70, 70);
  p.tete = [-6 * k, lacet * k, Math.sign(cap || 1) * 6 * ss((f - 9) / 8)];
  p.lacet = clamp(cap - lacet, -30, 30) * 0.4 * k;
  const reste = clamp((cap - lacet) / 40, -1, 1);
  p.yeux.gx = Math.round(reste * 1.4 + (f < 2 ? Math.sign(cap || 1) : 0));
  p.yeux.taille = 1 + 0.1 * bump(f, 2, 14);
  p.oreilles = [{ p: 12 * k + 8 * rebond(f - 6, 4, 1.5), o: 6 }, { p: 12 * k + 8 * rebond(f - 9, 4, 1.5), o: 6 }];
  p.sourcils = [{ y: 0.018 * k, r: -5 * k }, { y: 0.018 * k, r: -5 * k }];
  p.s = 1 + 0.04 * rebond(f - 2, 5, 1.2);
  p.bouche = f > 14 ? 'sourire' : 'neutre';
  // clignement « l'air de rien »
  for (const t0 of [10, 30]) {
    const d = f - t0;
    if (d >= 0 && d <= 5) p.yeux.ouv = d < 2 ? 1 - d / 2 : d < 3 ? 0 : (d - 3) / 2;
  }
  return p;
}

// ————————————————————————————— renifle —————————————————————————————
function renifle(f: number, o: OptionsWombat): Pose {
  const cote = o.cote ?? 1;
  const h = clamp(o.hauteur ?? 0, 0, 0.5);
  const bas = 1 - clamp(h / 0.45); // 1 = objet au sol
  const p = debout();
  const pres = ressort(f / 9, 4.6, 5);
  // il s'allonge vers l'objet : la tête plonge (au sol) ou se tend (sur une pierre), l'avant-main s'abaisse
  p.pivotZ = GW.arriereZ;
  p.pitch = 6 * bas * pres;
  p.pos = [0, -0.012 * bas * pres, 0];
  p.pattes[0].a = p.pattes[1].a = 8 * bas * pres;
  p.tete = [(44 * bas - 8) * pres, 0, cote * 5 * pres];
  p.teteZ = (0.035 + 0.02 * (1 - bas)) * pres;
  // reniflements : la truffe palpite, le museau gonfle, petits coups de nez
  const u = frac(f / RENIFLE_CYCLE);
  const n = u < 0.5 ? Math.sin((Math.PI * u) / 0.5) ** 0.7 : 0;
  p.truffe = n;
  p.museau = 1 + 0.1 * n;
  p.tete[0] += 5 * n;
  p.teteZ += 0.016 * n;
  p.tete[2] += cote * 4 * Math.sin((TAU * f) / (RENIFLE_CYCLE * 3));
  p.s = 1 + 0.03 * n;
  p.yeux.gy = bas > 0.4 ? -1 : 0;
  p.oreilles = [{ p: 18 + 8 * n, o: 6 }, { p: 18 + 8 * Math.max(0, Math.sin(Math.PI * (u - 0.2) * 2)), o: 6 }];
  p.sourcils = [{ y: 0.014, r: -3 }, { y: 0.014 + 0.012 * Math.sin(f / 7), r: -3 }];
  p.croupe.roll = 3 * Math.sin(f / 5);
  p.croupe.x = 0.006 * Math.sin(f / 5 - 0.5);
  return p;
}

// ————————————————————————————— perplexe —————————————————————————————
function perplexe(f: number, o: OptionsWombat): Pose {
  const cote = o.cote ?? 1;
  const p = debout();
  const i = cote > 0 ? 0 : 1;
  // anticipation dans l'autre sens, puis la tête penche (dépassement), un sourcil monte, l'autre se fronce
  const k = kf(f, [[0, 0], [3, -0.25, eOut], [9, 1.12, eOut], [13, 1]]) + 0.06 * Math.sin(f / 8) * clamp((f - 13) / 6);
  p.tete = [-5 * k, cote * 8 * k, -cote * 19 * k];
  p.roll = -cote * 3 * k;
  p.croupe.roll = cote * 4 * k;
  p.sourcils[i] = { y: 0.045 * clamp(k), r: -14 * clamp(k) };
  p.sourcils[1 - i] = { y: -0.008 * clamp(k), r: 6 * clamp(k) };
  // l'oreille du côté penché retombe, l'autre se dresse et frémit
  p.oreilles[i] = { p: -6 * k, o: 12 + 26 * clamp(k) };
  p.oreilles[1 - i] = { p: 14 * k + 6 * rebond(f - 11, 4, 1.7), o: 2 };
  // le regard va de l'objet (devant, en bas) à nous, et recommence
  const tour = Math.floor(Math.max(0, f - 14) / 24) % 2;
  p.yeux.gx = f < 14 ? 0 : tour ? cote : -cote;
  p.yeux.gy = f < 14 ? 0 : tour ? 1 : -1;
  p.bouche = 'gene';
  p.museau = 1 + 0.03 * Math.sin(f / 4);
  p.truffe = 0.4 * Math.abs(Math.sin(f / 5));
  p.s = 1 - 0.03 * clamp(k);
  return p;
}

// ————————————————————————————— gêné —————————————————————————————
function gene(f: number, o: OptionsWombat): Pose {
  const cote = o.cote ?? 1;
  const p = debout();
  // il se tasse d'un coup (rebond), rentre la tête dans les épaules et la détourne, les joues s'empourprent
  const k = ressort(f / 8, 4.5, 6);
  p.s = 1 - 0.16 * k + 0.012 * Math.sin(f * 1.7) * clamp(f / 10);
  p.rouge = ss((f - 2) / 9);
  p.tete = [13 * k, -cote * 22 * k + 3 * Math.sin(f / 9), cote * 6 * k];
  p.teteZ = -0.025 * k;
  p.pos = [0, 0, -0.012 * k];
  p.roll = cote * 2 * k;
  // regard fuyant : les yeux filent d'un côté, reviennent vers nous une image, repartent, puis se baissent
  const tour = Math.floor(f / 13) % 3;
  p.yeux.gx = tour === 0 ? -cote : tour === 1 ? cote : -cote;
  p.yeux.gy = tour === 2 ? -1 : 0;
  p.yeux.ouv = 0.8;
  p.sourcils = [{ y: 0.022 * k, r: -17 * k }, { y: 0.022 * k, r: -17 * k }];
  p.oreilles = [{ p: -34 * k, o: 30 * k + 12 }, { p: -34 * k + 5 * Math.sin(f / 3), o: 30 * k + 12 }];
  p.bouche = 'gene';
  // les pattes avant se resserrent, l'une gratte le sol
  p.pattes[0] = patte(0, -9 * k);
  p.pattes[1] = patte(10 * Math.max(0, Math.sin(f / 4)) * clamp((f - 12) / 6), -9 * k, 0.02 * Math.max(0, Math.sin(f / 4)) * clamp((f - 12) / 6));
  p.croupe.roll = 3 * Math.sin(f / 6);
  return p;
}

// ————————————————————————————— assis, applaudit des pattes avant —————————————————————————————
function applaudit(f: number): Pose {
  const p = debout();
  p.pivotZ = GW.arriereZ;
  // il s'assoit : l'avant se lève, la croupe se pose (rebond), les postérieurs partent devant, doigts en l'air
  const k = ressort(f / APPLAUDIT.assis, 4, 5.5);
  const kc = clamp(k);
  const t = f - APPLAUDIT.assis;
  const u = frac(t / APPLAUDIT.cycle); // 0 = les pattes se touchent
  const actif = t >= -2 ? 1 : 0;
  // claquement : les pattes s'écartent puis se referment vite (anticipation large, frappe sèche)
  const ouvert = actif ? Math.sin(Math.PI * Math.min(1, u / 0.82)) ** 0.8 : 1;
  const choc = actif ? Math.exp(-u * APPLAUDIT.cycle * 0.9) : 0;
  p.pitch = -56 * k - 2.5 * choc;
  p.pos = [0, -0.1 * kc + 0.012 * choc, -0.03 * kc];
  p.s = 1 + 0.07 * rebond(f - 3, 4, 1.2) - 0.05 * choc * kc + 0.03 * ouvert * kc * actif;
  p.pattes[2] = patte(82 * kc, 12 * kc, 0, 62 * kc + 8 * choc);
  p.pattes[3] = patte(82 * kc, 12 * kc, 0, 62 * kc + 8 * Math.exp(-frac((t - 2) / APPLAUDIT.cycle) * APPLAUDIT.cycle * 0.9));
  const bras = 66 * kc + 6 * ouvert;
  const ecart = mix(20, -30 + 44 * ouvert, kc);
  p.pattes[0] = patte(bras, ecart, 0, bras);
  p.pattes[1] = patte(bras, ecart, 0, bras);
  p.etincelle = t >= 0 && u * APPLAUDIT.cycle < 2.2 ? 1 - (u * APPLAUDIT.cycle) / 2.2 : 0;
  // la tête dodeline en mesure, ravie ; les yeux se plissent de joie à chaque frappe
  const mesure = Math.floor(Math.max(0, t) / APPLAUDIT.cycle);
  p.tete = [-4 + 5 * choc, 5 * Math.sin((mesure * Math.PI) / 2) * kc, 9 * (mesure % 2 ? 1 : -1) * kc * (1 - 0.5 * choc)];
  p.yeux.forme = t >= 0 && (mesure % 4 !== 3 || u < 0.5) ? 'joie' : 'rond';
  p.bouche = 'sourire';
  p.machoire = 14 * kc - 6 * choc;
  p.sourcils = [{ y: 0.02 * kc, r: -9 * kc }, { y: 0.02 * kc, r: -9 * kc }];
  p.oreilles = [{ p: 6 - 16 * choc, o: 14 + 10 * choc }, { p: 6 - 16 * Math.exp(-frac((t - 1.5) / APPLAUDIT.cycle) * APPLAUDIT.cycle * 0.9), o: 14 + 10 * choc }];
  return p;
}

// ————————————————————————————— bâille —————————————————————————————
function baille(f: number, graine: string): Pose {
  if (f >= BAILLE.duree) {
    const p = repos(f - BAILLE.duree, graine);
    p.yeux.ouv = Math.min(p.yeux.ouv, 0.62 + 0.38 * ss((f - BAILLE.duree) / 30));
    return p;
  }
  const p = debout();
  const A = BAILLE.appel, S = BAILLE.sommet, F = BAILLE.ferme;
  // inspiration (il se tasse, paupières lourdes), puis la gueule s'ouvre en grand, tête renversée, tout le corps s'étire
  const ouv = kf(f, [[0, 0], [A, 0.08], [S, 1, eOut], [F - 5, 0.92], [F, 0, eIn], [BAILLE.duree, 0]]);
  const tremble = Math.sin(f * 2.3) * bump(f, S - 2, F - 3);
  p.machoire = 50 * ouv + 2.5 * tremble;
  p.tete = [kf(f, [[0, 0], [A, 9, eOut], [S, -30, eOut], [F - 4, -33], [F + 3, 6, eOut], [BAILLE.duree, 0]]) + 1.5 * tremble, 0, 5 * Math.sin(f / 6) * ouv];
  p.teteZ = 0.02 * ouv;
  p.pivotZ = GW.arriereZ;
  p.pitch = -5 * ouv;
  p.s = kf(f, [[0, 1], [A, 0.9, eOut], [S, 1.13, eOut], [F - 4, 1.1], [F + 2, 0.93, eIn], [F + 6, 1.03], [BAILLE.duree, 1]]);
  p.pattes[0].a = p.pattes[1].a = 10 * ouv;
  p.yeux.forme = f > A + 2 && f < F + 1 ? 'plisse' : 'rond';
  p.yeux.ouv = f <= A + 2 ? 1 - 0.55 * eOut(f / (A + 2)) : 0.55 + 0.1 * ss((f - F) / 10);
  p.sourcils = [{ y: 0.03 * ouv - 0.008, r: -12 * ouv - 4 }, { y: 0.03 * ouv - 0.008, r: -12 * ouv - 4 }];
  p.oreilles = [{ p: -36 * ouv + 5 * tremble, o: 12 + 14 * ouv }, { p: -36 * ouv - 5 * tremble, o: 12 + 14 * ouv }];
  p.museau = 1 + 0.06 * ouv;
  // il referme, claque deux fois de la langue, s'ébroue à peine
  const apres = f - F;
  if (apres > 0) {
    p.machoire += 9 * Math.max(0, Math.sin((apres - 2) * 0.9)) * clamp(1 - apres / 12);
    p.tete[2] += 6 * rebond(apres, 5, 1.2);
    p.croupe.roll = 5 * rebond(apres - 1, 5, 1.2);
  }
  return p;
}

// ————————————————————————————— rentre au terrier —————————————————————————————
function terrier(f: number, o: OptionsWombat): Pose {
  const cote = o.cote ?? 1;
  const sens = Math.sign(o.tourne ?? cote) || 1;
  const T = TERRIER;
  // le trot prend pendant le demi-tour ; de dos (et de loin) le dandinement est forcé pour se lire
  const lance = ss((f - T.appel) / 6);
  const arrive = arriveeTerrier(o);
  const stop = 1 - ss((f - arrive) / 6);
  const p = mix(debout(), trottine(Math.max(0, f - T.appel), o, 1.5), lance * stop);
  if (f < T.tourne + 2) {
    // il jette un œil du côté où il va tourner, se tasse, puis pivote : la tête mène, la croupe suit
    const q = bump(f, 0, T.tourne + 2);
    p.tete[1] += sens * 34 * q;
    p.tete[2] -= sens * 6 * q;
    p.yeux.gx = sens;
    p.roll += -sens * 5 * q;
    p.croupe.lacet += -sens * 12 * q;
    p.s *= kf(f, [[0, 1], [T.appel, 0.88, eOut], [T.appel + 4, 1.06], [T.tourne, 1]]);
  }
  // au bout du trajet il plonge dans le trou, le nez d'abord
  const plonge = ss((f - (arrive - 14)) / 12);
  p.pivotZ = 0;
  p.pitch += 16 * plonge;
  p.oreilles[0].p -= 20 * plonge;
  p.oreilles[1].p -= 20 * plonge;
  return p;
}
/** Image locale où il arrive au bout de son trajet vers le terrier (il est alors enfoncé de `enfonce`). */
export function arriveeTerrier(o: OptionsWombat = {}): number {
  return Math.round(TERRIER.tourne + (o.distance ?? 2) / TROT_VITESSE);
}

// ————————————————————————————— la vie par-dessus (clignements, oreilles, truffe, souffle) —————————————————————————————
const VIE: Record<ActionWombat, number> = { repos: 1, machonne: 0.8, trottine: 0.5, piedestal: 0.6, innocent: 0.5, camera: 0.5, renifle: 0.4, perplexe: 0.6, gene: 0.5, applaudit: 0.3, baille: 0.3, terrier: 0.4 };

function vie(p: Pose, f: number, graine: string, k: number) {
  p.respire = Math.sin(f / 11);
  if (k <= 0) return;
  // clignements (parfois doubles)
  if (p.yeux.forme === 'rond') {
    // (jamais dans la première seconde : un plan qui s'ouvre sur lui le montre les yeux grands ouverts)
    const P = 58;
    const n = Math.floor(f / P);
    const t0 = n * P + 32 + Math.floor(random(`${graine}cl${n}`) * 18);
    for (const t of random(`${graine}dbl${n}`) > 0.55 ? [t0, t0 + 8] : [t0]) {
      const d = f - t;
      if (d >= 0 && d <= 5) p.yeux.ouv = Math.min(p.yeux.ouv, d < 2 ? 1 - d / 2 : d < 3 ? 0 : (d - 3) / 2);
    }
  }
  // une oreille qui frémit, chacune à son rythme
  for (const i of [0, 1] as const) {
    const Po = 33 + i * 11;
    const m = Math.floor(f / Po);
    const d = f - (m * Po + Math.floor(random(`${graine}or${i}${m}`) * (Po - 9)));
    const c = bump(d, 0, 7) * k;
    p.oreilles[i] = { p: p.oreilles[i].p + 22 * c * Math.sin(d * 1.5) + 3 * k * noise(`${graine}orn${i}`, f / 19), o: p.oreilles[i].o + 14 * c };
  }
  // la truffe remue toute seule, la tête n'est jamais tout à fait immobile, petits regards
  p.truffe = Math.max(p.truffe, 0.5 * k * Math.max(0, noise(graine + 'tr', f / 9)));
  p.tete = [p.tete[0] + 2 * k * noise(graine + 'tp', f / 31), p.tete[1] + 4 * k * noise(graine + 'ty', f / 43), p.tete[2] + 2.5 * k * noise(graine + 'tz', f / 37)];
  if (k >= 0.8 && p.yeux.gx === 0 && p.yeux.gy === 0) p.yeux.gx = Math.round(noise(graine + 'gx', Math.floor(f / 24)) * 1.25);
}

function poseAction(action: ActionWombat, f: number, graine: string, o: OptionsWombat): Pose {
  let p: Pose;
  switch (action) {
    case 'machonne':
      p = machonne(f);
      break;
    case 'trottine':
      p = trottine(f, o);
      break;
    case 'piedestal':
      p = piedestal(f, o, graine);
      break;
    case 'innocent':
      p = innocent(f, o);
      break;
    case 'camera':
      p = camera(f, o);
      break;
    case 'renifle':
      p = renifle(f, o);
      break;
    case 'perplexe':
      p = perplexe(f, o);
      break;
    case 'gene':
      p = gene(f, o);
      break;
    case 'applaudit':
      p = applaudit(f);
      break;
    case 'baille':
      p = baille(f, graine);
      break;
    case 'terrier':
      p = terrier(f, o);
      break;
    default:
      p = repos(f, graine);
  }
  return p;
}

// ————————————————————————————— enchaînements —————————————————————————————
export type Segment = { de: number; action: ActionWombat; o: OptionsWombat };
/** Met à plat une action seule ou un enchaînement : la liste des segments (options générales + options de l'étape). */
export function segmentsWombat(action: ActionWombat | EtapeWombat[], o: OptionsWombat = {}): Segment[] {
  if (!Array.isArray(action)) return [{ de: 0, action, o }];
  const s = action.map(([de, a, oo]) => ({ de, action: a, o: { ...o, ...oo } })).sort((a, b) => a.de - b.de);
  return s.length ? s : [{ de: 0, action: 'repos', o }];
}
/** Indice du segment en cours à l'image f. */
export function segmentA(segs: Segment[], f: number): number {
  let i = 0;
  while (i + 1 < segs.length && f >= segs[i + 1].de) i++;
  return i;
}

/**
 * Pose complète du wombat à l'image locale f. `action` : une action, ou un enchaînement
 * [[0, 'trottine'], [40, 'piedestal', { piedestal: 0.45 }], …] (fondu de 5 images entre deux étapes).
 */
export function poseWombat(action: ActionWombat | EtapeWombat[], f: number, graine = 'wombat', o: OptionsWombat = {}): Pose {
  const segs = segmentsWombat(action, o);
  const i = segmentA(segs, f);
  const l = f - segs[i].de;
  let p = poseAction(segs[i].action, l, graine, segs[i].o);
  if (i > 0 && l < FONDU) p = mix(poseAction(segs[i - 1].action, f - segs[i - 1].de, graine, segs[i - 1].o), p, ss((l + 1) / (FONDU + 1)));
  vie(p, f, graine, VIE[segs[i].action]);
  return p;
}

// ————————————————————————————— déplacement —————————————————————————————
/** Déplacement dans le repère du wombat (avant `yaw` et `taille`) : décalage du pivot et cap supplémentaire (degrés). */
export type Deplacement = { pos: V3; lacet: number };

function deplacementAction(action: ActionWombat, f: number, o: OptionsWombat): Deplacement {
  switch (action) {
    case 'trottine':
      return { pos: [0, 0, TROT_VITESSE * Math.max(0, f)], lacet: 0 };
    case 'piedestal': {
      const E = etapesPiedestal(o.tenue);
      const va = eOut((f - E.appel) / (E.pose - 2 - E.appel));
      const revient = o.recule === false ? 0 : ss((f - E.descend) / (E.sol + 2 - E.descend));
      return { pos: [0, 0, PIEDESTAL_AVANCE * (va - revient)], lacet: 0 };
    }
    case 'terrier': {
      const cote = o.cote ?? 1;
      const angle = o.tourne ?? 180 * cote;
      const lacet = angle * ss((f - TERRIER.appel) / (TERRIER.tourne - TERRIER.appel));
      const dist = o.distance ?? 2;
      // il part dès la fin du demi-tour (un peu avant, en arc), ralentit en arrivant
      const x = Math.max(0, f - (TERRIER.tourne - 5));
      const lance = x - 5 * (1 - Math.exp(-x / 5));
      const d = Math.min(dist, TROT_VITESSE * lance);
      const a = angle * RAD;
      const creux = (o.enfonce ?? 0.4) * ss((d - (dist - 0.7)) / 0.7);
      // petit arc pendant le demi-tour : il ne pivote pas sur place comme une toupie
      const arc = 0.1 * Math.sign(angle || 1) * bump(f, TERRIER.appel, TERRIER.tourne + 6);
      return { pos: [Math.sin(a) * d + arc, -creux, Math.cos(a) * d], lacet };
    }
    default:
      return { pos: [0, 0, 0], lacet: 0 };
  }
}
const compose = (a: Deplacement, b: Deplacement): Deplacement => {
  const c = Math.cos(a.lacet * RAD), s = Math.sin(a.lacet * RAD);
  return { pos: [a.pos[0] + c * b.pos[0] + s * b.pos[2], a.pos[1] + b.pos[1], a.pos[2] - s * b.pos[0] + c * b.pos[2]], lacet: a.lacet + b.lacet };
};

/**
 * Déplacement du wombat à l'image locale f, dans SON repère (à tourner de `yaw`, multiplier par `taille`, ajouter à `at`).
 * Le composant <Wombat> l'applique déjà ; reperesWombat().sol donne le résultat en repère monde.
 * Dans un enchaînement, les déplacements des étapes passées s'additionnent.
 */
export function deplacementWombat(action: ActionWombat | EtapeWombat[], f: number, o: OptionsWombat = {}): Deplacement {
  const segs = segmentsWombat(action, o);
  const i = segmentA(segs, f);
  let d: Deplacement = { pos: [0, 0, 0], lacet: 0 };
  for (let k = 0; k < i; k++) d = compose(d, deplacementAction(segs[k].action, segs[k + 1].de - segs[k].de, segs[k].o));
  return compose(d, deplacementAction(segs[i].action, f - segs[i].de, segs[i].o));
}
