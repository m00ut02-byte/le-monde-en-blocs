import { random } from 'remotion';
import { bump, kf, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';

// Poses de la mule : tout est une fonction pure de l'image locale f.
// Repère local : la mule regarde +Z, Y vers le haut ; +X = SON flanc gauche (à droite de l'écran quand on la voit de face).
// Indices de côté : 0 = +X, 1 = −X. Pattes : [avant +X, avant −X, arrière +X, arrière −X].

export type ActionMule = 'repos' | 'marche' | 'arret' | 'renifle' | 'stupeur' | 'rue' | 'detale' | 'gag';

/** Géométrie (unités monde à taille 1). */
export const GM = {
  corps: [0.8, 0.75, 1.8] as V3, // largeur, hauteur, longueur
  ventreY: 0.85, // dessous du corps
  hancheY: 0.9, // hauteur des épaules et des hanches (pivot des pattes)
  avantZ: 0.65,
  arriereZ: -0.68,
  patteX: 0.26,
  cuisse: 0.46,
  canon: 0.34,
  sabot: 0.1,
  cou: [0, 1.42, 0.8] as V3, // base de l'encolure (repère du corps)
  couLong: 0.62,
  tete: [0.56, 0.52, 0.5] as V3,
  teteC: [0, 0.14, 0.1] as V3, // centre de la tête dans le repère de la nuque
  museau: [0.42, 0.36, 0.38] as V3,
  queue: [0, 1.5, -0.9] as V3,
};
const DOS_Y = GM.ventreY + GM.corps[1]; // 1,6

export type Patte = { /** angle MONDE vers l'avant (degrés) */ a: number; /** pli du genou (degrés) */ g: number };
export type Pose = {
  /** décalage du corps */
  pos: V3;
  /** tangage du corps (degrés, > 0 = arrière-train en l'air), autour des épaules (pivotZ = GM.avantZ) ou d'un autre point */
  pitch: number;
  roll: number;
  lacet: number;
  pivotZ: number;
  /** écrasement (< 1) / étirement (> 1) à volume constant */
  s: number;
  pattes: [Patte, Patte, Patte, Patte];
  cou: V3;
  tete: V3;
  /** gonflement du museau (1 = normal) */
  museau: number;
  /** dilatation des naseaux, 0 → 1 */
  naseaux: number;
  /** ouverture de la mâchoire (degrés) */
  machoire: number;
  oreilles: [V3, V3];
  queue: [V3, V3];
  yeux: { ouv: number; exorb: number; petite: number; gx: number; gy: number };
  /** sourcils : hauteur (0 = repos) et inclinaison (degrés, > 0 = froncés) */
  sourcilY: number;
  sourcilR: number;
  respire: number;
  /** roulis du bât (suivi décalé) */
  bat: number;
  /** les deux caisses : décollement vertical et roulis (suivi décalé) */
  caisses: [{ y: number; r: number }, { y: number; r: number }];
  /** traits de surprise au-dessus de la tête, 0 → 1 */
  surprise: number;
};

export type OptionsMule = {
  /** flanc dont la mule renifle la caisse : +1 = +X local (défaut), −1 = −X */
  cote?: 1 | -1;
  /** décalage de phase de la marche (images) : 'arret' enchaîné après N images de 'marche' → phase = N */
  phase?: number;
  /** 'gag' : nombre d'images de marche avant l'arrêt (défaut 0) */
  avant?: number;
  /** 'gag' : images de début des étapes, comptées depuis l'arrêt (défaut : GAG) */
  etapes?: Partial<EtapesGag>;
};

// ————————————————————————————— repères de temps exportés —————————————————————————————
/** Marche chargée : durée d'un cycle (4 posers) et vitesse en unités par image (sans glissement des sabots). */
export const MARCHE_CYCLE = 34;
const MARCHE_AMPLI = 17;
const APPUI = 0.62;
export const MARCHE_VITESSE = (2 * (GM.hancheY - 0.05) * Math.sin((MARCHE_AMPLI * Math.PI) / 180)) / (APPUI * MARCHE_CYCLE);
/** 'arret' : la marche s'éteint en ARRET.pose images, la tête est tournée vers la caisse à ARRET.tourne. */
export const ARRET = { pose: 10, tourne: 19, duree: 20 };
/** 'renifle' : un reniflement toutes les RENIFLE_CYCLE images (naseau dilaté au milieu). */
export const RENIFLE_CYCLE = 9;
/** 'stupeur' : anticipation jusqu'à `sursaut` (yeux plissés, oreilles couchées), puis les yeux jaillissent. */
export const STUPEUR = { sursaut: 5, duree: 18 };
/** 'rue' : tassement jusqu'à `appel`, arrière-train au plus haut à `sommet` (double détente), sabots au sol à `impact`. */
export const RUE = { appel: 5, detente: 10, sommet: 14, impact: 20, duree: 27 };
/** 'detale' : pattes qui moulinent sur place pendant DETALE_PATINE images, puis galop (cycle GALOP_CYCLE). */
export const DETALE_PATINE = 5;
export const GALOP_CYCLE = 8;
export const DETALE_VITESSE = 0.24;
export type EtapesGag = { renifle: number; stupeur: number; rue: number; detale: number };
/** 'gag' : début de chaque étape, en images depuis le début de l'arrêt (l'arrêt commence après `avant` images de marche). */
export const GAG: EtapesGag = { renifle: 18, stupeur: 42, rue: 60, detale: 60 + RUE.impact + 2 };
const FONDU = 3;

// ————————————————————————————— outils —————————————————————————————
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const frac = (v: number) => v - Math.floor(v);
const eOut = (t: number) => 1 - (1 - t) * (1 - t);
const eIn = (t: number) => t * t;
/** 0 → 1 avec dépassement amorti (t = 1 : presque posé). */
const ressort = (t: number, amorti = 4.5, freq = 8) => (t <= 0 ? 0 : 1 - Math.exp(-amorti * t) * Math.cos(freq * t));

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

function debout(): Pose {
  return {
    pos: [0, 0, 0],
    pitch: 0,
    roll: 0,
    lacet: 0,
    pivotZ: GM.avantZ,
    s: 1,
    pattes: [{ a: 0, g: 0 }, { a: 0, g: 0 }, { a: 0, g: 0 }, { a: 0, g: 0 }],
    cou: [40, 0, 0],
    tete: [-28, 0, 0],
    museau: 1,
    naseaux: 0,
    machoire: 0,
    oreilles: [[-8, 0, -16], [-8, 0, 16]],
    queue: [[10, 0, 0], [5, 0, 0]],
    yeux: { ouv: 1, exorb: 0, petite: 0, gx: 0, gy: 0 },
    sourcilY: 0,
    sourcilR: 0,
    respire: 0,
    bat: 0,
    caisses: [{ y: 0, r: 0 }, { y: 0, r: 0 }],
    surprise: 0,
  };
}

// ————————————————————————————— marche chargée —————————————————————————————
/** Une patte sur un cycle : appui (elle recule sous le corps), puis levée (genou plié, elle repasse devant). */
function pas(u: number): Patte {
  if (u < APPUI) return { a: MARCHE_AMPLI * (1 - (2 * u) / APPUI), g: 0 };
  const v = (u - APPUI) / (1 - APPUI);
  return { a: -MARCHE_AMPLI + 2 * MARCHE_AMPLI * ss(v), g: 58 * Math.sin(Math.PI * v) ** 0.8 };
}
/** Décalage des pattes dans le cycle (marche à quatre temps : arrière +X, avant +X, arrière −X, avant −X). */
export const MARCHE_DECALAGE = [0.25, 0.75, 0, 0.5];

function marche(f: number, o: OptionsMule): Pose {
  const p = debout();
  const ph = (f + (o.phase ?? 0)) / MARCHE_CYCLE;
  const w = TAU * ph;
  p.pattes = MARCHE_DECALAGE.map((d) => pas(frac(ph + d))) as Pose['pattes'];
  // pas lourd : le corps s'enfonce à chaque poser, roule d'un flanc sur l'autre
  p.pos = [0.012 * Math.sin(w), -0.03 + 0.026 * Math.cos(2 * w), 0];
  p.roll = 2.4 * Math.sin(w);
  p.pitch = 1.3 * Math.sin(2 * w + 0.6);
  p.pivotZ = 0;
  p.lacet = 1.6 * Math.sin(w + 1);
  // tête basse qui balance (en retard sur le corps), oreilles molles qui ballottent chacune à son tour
  p.cou = [50 + 7 * Math.sin(2 * w - 0.9), 3 * Math.sin(w - 0.4), 0];
  p.tete = [-31 - 5 * Math.sin(2 * w - 1.7), 0, 2.5 * Math.sin(w - 0.9)];
  p.oreilles = [
    [-20 + 11 * Math.sin(2 * w - 2.3), 0, -30 - 7 * Math.sin(2 * w - 2.6)],
    [-20 + 11 * Math.sin(2 * w - 2.9), 0, 30 + 7 * Math.sin(2 * w - 3.2)],
  ];
  p.queue = [[14, 0, 24 * Math.sin(w - 0.5)], [8 + 6 * Math.sin(2 * w), 0, 26 * Math.sin(w - 1.5)]];
  p.yeux.ouv = 0.7; // l'œil las de la bête chargée
  p.sourcilY = -0.012;
  p.sourcilR = -6;
  p.bat = -2 * Math.sin(w - 0.7);
  p.caisses = [
    { y: 0.012 * (1 + Math.sin(2 * w - 1.3)), r: 2.2 * Math.sin(w - 1.1) },
    { y: 0.012 * (1 + Math.sin(2 * w - 1.9)), r: 2.2 * Math.sin(w - 1.4) },
  ];
  return p;
}

// ————————————————————————————— arrêt, tête vers la caisse —————————————————————————————
/** Tourne la tête (et le regard) vers la caisse du flanc `cote` ; k : 0 → 1 (peut dépasser 1 : élan). */
function versCaisse(p: Pose, cote: number, k: number) {
  p.cou = [p.cou[0] + (34 - 40) * k, p.cou[1] + cote * 52 * k, p.cou[2]];
  p.tete = [p.tete[0] + 8 * k, p.tete[1] + cote * 40 * k, p.tete[2] - cote * 10 * k];
  p.yeux.gx = k > 0.25 ? cote : 0;
}

function arret(f: number, o: OptionsMule): Pose {
  const cote = o.cote ?? 1;
  const k = 1 - ss(f / ARRET.pose);
  const p = k > 0 ? mix(debout(), marche(f, o), k) : debout();
  p.pivotZ = GM.avantZ;
  // le poids part en avant puis revient (la charge pousse)
  if (f > ARRET.pose - 3) {
    const t = f - (ARRET.pose - 3);
    p.pitch += 4.5 * Math.exp(-t / 6) * Math.sin(t * 0.55);
    p.caisses[0].r += 5 * Math.exp(-t / 7) * Math.sin(t * 0.6 - 0.5);
    p.caisses[1].r -= 5 * Math.exp(-t / 7) * Math.sin(t * 0.6 - 0.9);
  }
  // l'oreille du côté de la caisse pivote d'abord (elle a entendu quelque chose), la tête suit
  const ko = ressort((f - 4) / 7);
  const i = cote > 0 ? 0 : 1;
  p.oreilles[i] = [p.oreilles[i][0] + 16 * ko, cote * 40 * ko, p.oreilles[i][2] - cote * 22 * ko];
  versCaisse(p, cote, ressort((f - 8) / (ARRET.tourne - 8), 4.2, 6.5));
  p.yeux.ouv = mix(p.yeux.ouv, 1, ss((f - 5) / 4));
  p.sourcilY += 0.03 * ss((f - 8) / 5);
  p.sourcilR += 6 * ss((f - 8) / 5);
  return p;
}

// ————————————————————————————— renifle —————————————————————————————
function renifle(f: number, o: OptionsMule): Pose {
  const cote = o.cote ?? 1;
  const p = arret(ARRET.duree + 30, o);
  // elle s'allonge vers la caisse, de plus en plus près
  const pres = ss(f / 14);
  p.cou = [p.cou[0] + 9 * pres, p.cou[1] + cote * 7 * pres, 0];
  p.tete = [p.tete[0] + 6 * pres, p.tete[1] + cote * 5 * pres, p.tete[2]];
  p.roll = -cote * 2.5 * pres;
  // reniflements : naseaux qui se dilatent d'un coup, museau qui gonfle, petit coup de nez
  const u = frac(f / RENIFLE_CYCLE);
  const n = u < 0.45 ? Math.sin((Math.PI * u) / 0.45) ** 0.7 : 0;
  p.naseaux = n;
  p.museau = 1 + 0.2 * n;
  p.tete[0] -= 13 * n;
  p.cou[0] += 5 * n;
  p.cou[1] += cote * 4 * n;
  p.s = 1 + 0.035 * n;
  // les deux oreilles braquées sur la caisse, l'œil qui se plisse de méfiance au fil des reniflements
  const j = cote > 0 ? 1 : 0;
  p.oreilles[j] = [8, cote * 30 * pres, cote * 4];
  p.oreilles[1 - j][0] += 16 * n;
  p.oreilles[j][2] += cote * 12 * n;
  const mefiance = ss((f - RENIFLE_CYCLE) / 10);
  p.yeux.ouv = 1 - 0.38 * mefiance;
  p.sourcilY = 0.03 - 0.045 * mefiance;
  p.sourcilR = 6 + 16 * mefiance;
  p.queue[0] = [10 + 8 * n, 0, 16 * Math.sin(f / 3.5)];
  p.queue[1] = [5, 0, 22 * Math.sin(f / 3.5 - 1)];
  return p;
}

// ————————————————————————————— stupeur : yeux exorbités, oreilles dressées —————————————————————————————
function stupeur(f: number, o: OptionsMule): Pose {
  const cote = o.cote ?? 1;
  const base = renifle(RENIFLE_CYCLE * 3, o);
  base.naseaux = 0;
  base.museau = 1;
  const S = STUPEUR.sursaut;
  if (f < S) {
    // anticipation : elle se tasse, plisse les yeux, couche les oreilles, rentre le nez
    const q = eOut(clamp(f / S));
    const p = base;
    p.s = 1 - 0.15 * q;
    p.yeux.ouv = mix(p.yeux.ouv, 0.12, q);
    p.oreilles = [mix(p.oreilles[0], [-62, 0, -12] as V3, q), mix(p.oreilles[1], [-62, 0, 12] as V3, q)];
    p.cou[0] += 8 * q;
    p.tete[0] += 6 * q;
    p.sourcilY = -0.03 * q;
    p.sourcilR = 22;
    p.queue[0] = [mix(10, -8, q), 0, 0];
    p.pattes[2].g = p.pattes[3].g = 14 * q;
    return p;
  }
  const t = f - S;
  const e = ressort(t / 6, 3.6, 7.5); // jaillit avec dépassement
  const p = debout();
  p.pivotZ = GM.avantZ;
  // étirement d'un coup, petit saut sur place, pattes raides écartées
  p.s = 1.04 + 0.2 * Math.exp(-t / 4.5) * Math.cos(t * 0.85);
  p.pos = [0.014 * Math.sin(f * 2.7) * clamp(t / 5), 0.15 * bump(t, 0, 7), 0];
  p.pattes = [{ a: 10 * e, g: 0 }, { a: 10 * e, g: 0 }, { a: -10 * e, g: 0 }, { a: -10 * e, g: 0 }];
  // la tête se redresse d'un bloc et recule de la caisse, mais l'œil reste braqué dessus
  p.cou = mix(base.cou, [10, cote * 34, 0] as V3, e);
  p.tete = mix(base.tete, [-12, cote * 30, cote * 4] as V3, e);
  p.yeux = { ouv: 1, exorb: e, petite: 1, gx: t > 9 && Math.floor(t / 5) % 2 ? 0 : cote, gy: 0 };
  // oreilles au garde-à-vous, qui vibrent
  const vib = 4 * Math.sin(f * 2.4) * clamp(t / 4);
  p.oreilles = [mix([-62, 0, -12] as V3, [4, 0, -3 + vib] as V3, e), mix([-62, 0, 12] as V3, [4, 0, 3 + vib] as V3, e)];
  p.queue = [[mix(-8, 150, e), 0, 3 * Math.sin(f * 2.1)], [mix(0, 24, ressort((t - 2) / 6)), 0, 0]];
  p.machoire = 30 * e;
  p.naseaux = 1;
  p.sourcilY = 0.1 * e;
  p.sourcilR = -8;
  p.surprise = bump(t, 0, 10);
  p.caisses = [{ y: 0.05 * bump(t, 1, 8), r: 4 * Math.exp(-t / 5) * Math.sin(t) }, { y: 0.05 * bump(t, 2, 9), r: -4 * Math.exp(-t / 5) * Math.sin(t - 0.6) }];
  return p;
}

// ————————————————————————————— rue —————————————————————————————
function rueUne(l: number): Pose {
  const p = debout();
  p.pivotZ = GM.avantZ; // elle bascule sur ses épaules : les antérieurs restent plantés
  const apres = l - RUE.impact;
  p.pitch = kf(l, [[0, 0], [RUE.appel, -7, eOut], [RUE.detente, 38, eOut], [12, 33], [RUE.sommet, 41, eOut], [RUE.impact, 0, eIn]]) + (apres > 0 ? -5 * Math.exp(-apres / 3) * Math.sin(apres * 1.1) : 0);
  p.s = kf(l, [[0, 1], [RUE.appel, 0.84, eOut], [9, 1.18, eOut], [RUE.sommet, 1.1], [RUE.impact - 1, 1.03], [RUE.impact + 1, 0.82, eOut], [RUE.impact + 4, 1.07], [RUE.duree, 1]]);
  // postérieurs : repliés sous elle, détente vers l'arrière, on replie, deuxième détente, retour au sol
  const arr = (t: number): Patte => ({
    a: kf(t, [[0, 0], [RUE.appel, 34], [RUE.detente, -80, eOut], [12, -52], [RUE.sommet, -84, eOut], [RUE.impact, 0, eIn]]),
    g: kf(t, [[0, 0], [RUE.appel, 68], [RUE.detente, 0, eOut], [12, 70], [RUE.sommet, 0, eOut], [RUE.impact - 2, 30], [RUE.impact, 0], [RUE.impact + 2, 26], [RUE.duree - 1, 0]]),
  });
  p.pattes = [{ a: 0, g: 0 }, { a: 0, g: 0 }, arr(l), arr(l - 1.2)];
  // tête : rentrée à l'appel, puis tendue en avant, gueule ouverte ; oreilles plaquées
  p.cou = [kf(l, [[0, 40], [RUE.appel, 28], [RUE.detente, 24], [RUE.sommet, 20], [RUE.impact, 50], [RUE.impact + 4, 34], [RUE.duree, 40]]), 0, 0];
  p.tete = [kf(l, [[0, -28], [RUE.appel, -18], [RUE.detente, -54], [RUE.sommet, -58], [RUE.impact, -24], [RUE.duree, -28]]), 0, 6 * Math.sin(l * 1.3) * bump(l, RUE.detente, RUE.impact)];
  const plaque = kf(l, [[0, 0], [RUE.appel, 1], [RUE.impact, 1], [RUE.duree, 0.3]]);
  p.oreilles = [[-8 - 62 * plaque + 8 * Math.sin(l * 1.9) * plaque, 0, -16 + 6 * plaque], [-8 - 62 * plaque + 8 * Math.sin(l * 1.9 + 1) * plaque, 0, 16 - 6 * plaque]];
  p.queue = [
    [kf(l, [[0, 10], [RUE.appel, -12], [RUE.detente, 115, eOut], [RUE.sommet, 150], [RUE.impact, 70], [RUE.impact + 4, 0], [RUE.duree, 10]]), 0, 0],
    [kf(l, [[0, 5], [RUE.appel + 2, -14], [RUE.detente + 2, 50], [RUE.sommet + 2, 20], [RUE.impact + 2, 40], [RUE.duree, 5]]), 0, 0],
  ];
  p.yeux = { ouv: kf(l, [[0, 1], [RUE.appel - 1, 0.3], [RUE.appel + 2, 1]]), exorb: 1, petite: 1, gx: 0, gy: l > RUE.appel && l < RUE.impact ? 1 : 0 };
  p.sourcilY = kf(l, [[0, 0.08], [RUE.appel - 1, -0.03], [RUE.appel + 2, 0.1]]);
  p.sourcilR = l < RUE.appel ? 20 : -8;
  p.machoire = kf(l, [[0, 8], [RUE.appel, 0], [RUE.detente, 34], [RUE.impact, 24], [RUE.duree, 10]]);
  p.naseaux = 1;
  // les caisses décollent du bât au sommet et retombent en claquant
  const saut = (t: number) => 0.17 * bump(t, RUE.detente - 1, RUE.impact + 1) ** 0.8;
  const choc = apres > 0 ? 7 * Math.exp(-apres / 3.5) * Math.sin(apres * 1.2) : 0;
  p.caisses = [{ y: saut(l), r: -9 * bump(l, RUE.detente, RUE.impact) + choc }, { y: saut(l - 1), r: 9 * bump(l - 1, RUE.detente, RUE.impact) - choc }];
  p.bat = choc * 0.4;
  return p;
}
const rue = (f: number): Pose => rueUne(((f % RUE.duree) + RUE.duree) % RUE.duree);

// ————————————————————————————— détale —————————————————————————————
function detale(f: number): Pose {
  const p = debout();
  const w = (TAU * f) / GALOP_CYCLE;
  const lance = ss((f - 1) / DETALE_PATINE); // d'abord les pattes moulinent sur place, puis elle part
  p.pivotZ = 0;
  p.pitch = 4 + 7 * Math.sin(w + 1.2) + 5 * (1 - lance);
  p.pos = [0.02 * Math.sin(w * 0.5 + 1), 0.05 + 0.1 * Math.sin(w + 0.4) * lance, 0];
  p.s = 1 + 0.1 * Math.sin(w + 2.2);
  p.roll = 3 * Math.sin(w * 0.5);
  const jambe = (ph: number): Patte => ({ a: 46 * Math.sin(w + ph), g: 50 * Math.max(0, Math.cos(w + ph)) });
  p.pattes = [jambe(2.5), jambe(3.1), jambe(0), jambe(0.6)];
  // encolure tendue, tête relevée (la face reste lisible), gueule ouverte, oreilles plaquées qui battent
  p.cou = [32 + 7 * Math.sin(w + 2), 0, 0];
  p.tete = [-44 + 6 * Math.sin(w + 1), 0, 5 * Math.sin(w * 0.5)];
  p.oreilles = [[-64 + 10 * Math.sin(w * 2), 0, -8], [-64 + 10 * Math.sin(w * 2 + 1.3), 0, 8]];
  p.queue = [[104 + 12 * Math.sin(w + 1), 0, 12 * Math.sin(w * 2)], [-12 + 18 * Math.sin(w + 2.5), 0, 0]];
  p.yeux = { ouv: 1, exorb: 1, petite: 1, gx: 0, gy: 0 };
  p.sourcilY = 0.09;
  p.sourcilR = -10;
  p.machoire = 26 + 9 * Math.sin(w);
  p.naseaux = 1;
  p.caisses = [{ y: 0.07 * Math.max(0, Math.sin(w - 1.2)), r: 7 * Math.sin(w - 0.8) }, { y: 0.07 * Math.max(0, Math.sin(w - 1.8)), r: 7 * Math.sin(w - 1.4) }];
  p.bat = 3 * Math.sin(w - 0.5);
  return p;
}

// ————————————————————————————— repos vivant —————————————————————————————
function repos(f: number, graine: string): Pose {
  const p = debout();
  // un postérieur au repos sur la pince, le poids qui passe lentement d'un côté à l'autre
  p.pattes[3] = { a: 6, g: 16 };
  p.roll = 1.2 + 0.8 * noise(graine + 'poids', f / 70);
  // de temps en temps, elle s'ébroue : tête secouée, oreilles qui claquent, naseaux
  const P = 96;
  const t = ((f + 60) % P) - 40;
  if (t > 0 && t < 16) {
    const k = bump(t, 0, 16);
    p.tete[2] += 16 * k * Math.sin(t * 1.5);
    p.cou[0] += 6 * k;
    p.oreilles[0][2] -= 26 * k * Math.sin(t * 1.5 - 0.8);
    p.oreilles[1][2] -= 26 * k * Math.sin(t * 1.5 - 1.2);
    p.naseaux = k;
    p.museau = 1 + 0.08 * k;
    p.yeux.ouv = 1 - 0.8 * k;
  }
  return p;
}

// ————————————————————————————— le gag complet —————————————————————————————
export const etapesGag = (e?: Partial<EtapesGag>): EtapesGag => ({ ...GAG, ...e });

function gag(f: number, o: OptionsMule): Pose {
  const avant = o.avant ?? 0;
  const E = etapesGag(o.etapes);
  const t = f - avant;
  if (t < 0) return marche(f, o);
  const segs: [number, (l: number) => Pose][] = [
    [0, (l) => arret(l, { ...o, phase: (o.phase ?? 0) + avant })],
    [E.renifle, (l) => renifle(l, o)],
    [E.stupeur, (l) => stupeur(l, o)],
    [E.rue, (l) => rueUne(Math.min(l, RUE.duree))],
    [E.detale, (l) => detale(l)],
  ];
  let i = 0;
  while (i + 1 < segs.length && t >= segs[i + 1][0]) i++;
  const l = t - segs[i][0];
  const p = segs[i][1](l);
  if (i > 0 && l < FONDU) return mix(segs[i - 1][1](t - segs[i - 1][0]), p, ss((l + 1) / (FONDU + 1)));
  return p;
}

// ————————————————————————————— la vie par-dessus (clignements, oreilles, queue, souffle) —————————————————————————————
const VIE: Record<ActionMule, number> = { repos: 1, marche: 0.6, arret: 0.7, renifle: 0.4, stupeur: 0, rue: 0, detale: 0, gag: 0.6 };

function vie(p: Pose, f: number, graine: string, k: number) {
  p.respire = Math.sin(f / 13);
  if (k <= 0 || p.yeux.exorb > 0.3) return;
  // clignements (parfois doubles)
  const P = 58;
  const n = Math.floor(f / P);
  const t0 = n * P + 8 + Math.floor(random(`${graine}cl${n}`) * 30);
  for (const t of random(`${graine}dbl${n}`) > 0.6 ? [t0, t0 + 8] : [t0]) {
    const d = f - t;
    if (d >= 0 && d <= 5) p.yeux.ouv = Math.min(p.yeux.ouv, d < 2 ? 1 - d / 2 : d < 3 ? 0 : (d - 3) / 2);
  }
  // une oreille qui chasse une mouche, chacune à son rythme
  for (const i of [0, 1] as const) {
    const Po = 41 + i * 13;
    const m = Math.floor(f / Po);
    const d = f - (m * Po + Math.floor(random(`${graine}or${i}${m}`) * (Po - 9)));
    const c = bump(d, 0, 8) * k;
    const signe = i === 0 ? -1 : 1;
    p.oreilles[i] = [p.oreilles[i][0] - 30 * c + 4 * k * noise(`${graine}orn${i}`, f / 23), p.oreilles[i][1], p.oreilles[i][2] + signe * 20 * c * Math.sin(d * 1.4)];
  }
  // queue : balancement lent + un coup de fouet de temps en temps
  const Pq = 67;
  const dq = f - (Math.floor(f / Pq) * Pq + 20);
  const fouet = dq > 0 ? 38 * Math.exp(-dq / 6) * Math.sin(dq * 0.9) : 0;
  p.queue[0] = [p.queue[0][0], p.queue[0][1], p.queue[0][2] + k * (10 * Math.sin(f / 11) + fouet)];
  p.queue[1] = [p.queue[1][0], p.queue[1][1], p.queue[1][2] + k * (14 * Math.sin(f / 11 - 0.9) + (dq > 2 ? 44 * Math.exp(-(dq - 2) / 6) * Math.sin((dq - 2) * 0.9) : 0))];
  // tête jamais tout à fait immobile, petits regards
  p.cou = [p.cou[0] + 2.5 * k * noise(graine + 'cp', f / 37), p.cou[1] + 5 * k * noise(graine + 'cy', f / 49), p.cou[2]];
  p.tete = [p.tete[0] + 2 * k * noise(graine + 'tp', f / 29), p.tete[1], p.tete[2] + 3 * k * noise(graine + 'tr', f / 43)];
  if (p.yeux.gx === 0 && k >= 0.6) p.yeux.gx = Math.round(noise(graine + 'gx', Math.floor(f / 27)) * 1.3);
}

/** Pose complète de la mule à l'image locale f. */
export function poseMule(action: ActionMule, f: number, graine = 'mule', o: OptionsMule = {}): Pose {
  let p: Pose;
  switch (action) {
    case 'marche':
      p = marche(f, o);
      break;
    case 'arret':
      p = arret(f, o);
      break;
    case 'renifle':
      p = renifle(f, o);
      break;
    case 'stupeur':
      p = stupeur(f, o);
      break;
    case 'rue':
      p = rue(f);
      break;
    case 'detale':
      p = detale(f);
      break;
    case 'gag':
      p = gag(f, o);
      break;
    default:
      p = repos(f, graine);
  }
  vie(p, f, graine, VIE[action]);
  return p;
}

// ————————————————————————————— déplacement —————————————————————————————
/** Distance parcourue pendant l'arrêt (la marche s'éteint). */
const avanceArret = (f: number) => {
  const x = clamp(f / ARRET.pose);
  return MARCHE_VITESSE * ARRET.pose * (x - x * x * x + (x * x * x * x) / 2);
};
const avanceDetale = (f: number) => {
  const x = Math.max(0, f - DETALE_PATINE);
  const tau = 4;
  return DETALE_VITESSE * (x - tau * (1 - Math.exp(-x / tau)));
};
/**
 * Avancée le long de +Z local (unités à taille 1) à l'image locale f : à ajouter à la position pour suivre la mule
 * avec la caméra. Le composant <Mule> l'applique déjà lui-même.
 */
export function deplacementMule(action: ActionMule, f: number, o: OptionsMule = {}): number {
  switch (action) {
    case 'marche':
      return MARCHE_VITESSE * f;
    case 'arret':
      return avanceArret(f);
    case 'detale':
      return avanceDetale(f);
    case 'gag': {
      const avant = o.avant ?? 0;
      if (f < avant) return MARCHE_VITESSE * f;
      const t = f - avant;
      return MARCHE_VITESSE * avant + avanceArret(t) + avanceDetale(t - etapesGag(o.etapes).detale);
    }
    default:
      return 0;
  }
}

export { DOS_Y };
