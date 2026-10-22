import { Cam, shake, V3 } from '../kit/camera';
import { E, kf } from '../../anim/motion';
import { BEATS, SHOTS, ShotId } from './timing';
import { CREST, CX, damZ, DAM_BEND, DAM_ZC } from './monde';

// Caméra des 5 plans (fonction pure du numéro d'image). Coupes franches au début de chaque plan,
// sauf A → B : le grand recul part exactement du cadre de fin de A (continuité).
// Repère : le barrage suit X, le lac est en +Z ; « az » = direction du regard (0 = vers +Z, 90 = vers +X),
// « el » = inclinaison du regard (positif = vers le haut, contre-plongée).

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rad = (d: number) => (d * Math.PI) / 180;
/** progression 0..1 de f entre a et b */
const prog = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));

/**
 * Caméra en orbite : regarde `target` depuis la distance d, direction az / el (degrés).
 * Le vecteur « haut » est la direction horizontale du regard quand on regarde vers le bas
 * (même image qu'avec Y en haut, mais sans singularité à la verticale : el = −90 marche).
 */
function orbit(target: V3, d: number, az: number, el: number, fov: number, extra: Partial<Cam> = {}): Cam {
  const ca = Math.cos(rad(el));
  const dir: V3 = [ca * Math.sin(rad(az)), Math.sin(rad(el)), ca * Math.cos(rad(az))];
  const up: V3 = el < -45 ? [Math.sin(rad(az)), 0, Math.cos(rad(az))] : [0, 1, 0];
  return { pos: [target[0] - dir[0] * d, target[1] - dir[1] * d, target[2] - dir[2] * d], target, fov, up, ...extra };
}

/** Pieds du héros (identique à getMonde().hero, sans construire le monde). */
export const HERO_POS: V3 = [CX + 0.5, CREST + 1, damZ(CX + 0.5)];
/** Centre visuel du barrage (milieu de l'arc), cible des plans larges. */
export const DAM_CENTER: V3 = [CX, CREST, DAM_ZC + DAM_BEND * 0.45];

// ——— Plan A : gros plan en légère contre-plongée, lente poussée ———
// (en 9:16 la largeur utile est étroite : à 4 blocs on voit ≈ 1,7 bloc de large, le héros + sa bûche)
// v2 : la hauteur visée suit le geste. Pendant qu'il se cabre, on vise plus haut : le héros descend
// dans l'image et son visage sort de sous le titre ; la caméra redescend avec le coup (renforce l'impact).
const A = { d0: 4.6, d1: 4.0, az0: -12, az1: -7, el: 4, fov: 40, bokeh: 4.5 };
const hauteurA = (f: number) =>
  kf(f, [[0, 0.85], [14, 1.05, E.inOut], [BEATS.impactBuche - 2, 1.05], [BEATS.impactBuche + 2, 0.8, E.out], [SHOTS.A.to, 0.8]]);
function camA(f: number, withShake = true): Cam {
  const t = E.out(prog(f, SHOTS.A.from, SHOTS.A.to));
  const d = lerp(A.d0, A.d1, t);
  const target: V3 = [HERO_POS[0] + 0.15, HERO_POS[1] + hauteurA(f), HERO_POS[2]];
  const cam = orbit(target, d, lerp(A.az0, A.az1, t), A.el, A.fov, { bokeh: A.bokeh, focus: d * 0.98 });
  return withShake ? shake(cam, f, BEATS.impactBuche, 0.035, 8, 8) : cam;
}

// ——— Plan C : vue satellite, haut de l'image = +X (barrage dans la hauteur) ———
// v2 : on tient le cadre pendant le tracé de la mesure (le barrage occupe déjà toute la hauteur),
// puis, après le « ding », poussée accélérée vers l'endroit où travaille la famille : la coupe C → D
// devient un zoom avant motivé.
const C0 = { target: [DAM_CENTER[0] - 2, DAM_CENTER[1], DAM_CENTER[2] - 1] as V3, h: 392 };
const C1 = { target: [DAM_CENTER[0] + 1, DAM_CENTER[1], DAM_CENTER[2]] as V3, h: 384 };
const C_FOV = 40;
/** fin de la tenue (début de la poussée) */
const C_POUSSEE = BEATS.mesureFin + 4;
const C_FIN_H = 230;
function camC(f: number): Cam {
  const t = prog(f, SHOTS.C.from, C_POUSSEE);
  let target = lerp3(C0.target, C1.target, t);
  let h = lerp(C0.h, C1.h, t);
  if (f > C_POUSSEE) {
    const u = E.in(prog(f, C_POUSSEE, SHOTS.C.to));
    target = [lerp(C1.target[0], D_TARGET[0], u), C1.target[1], lerp(C1.target[2], D_TARGET[2], u)];
    h = lerp(C1.h, C_FIN_H, u);
  }
  return orbit(target, h, 90, -90, C_FOV, { bokeh: 0 });
}

// ——— Plan B : grand recul continu en arc, accéléré puis amorti ———
// Part exactement du cadre de fin de A et arrive exactement sur le cadre de début de C
// (la « coupe » vers la vue satellite est donc invisible ; c'est l'habillage qui la signale).
/** accélère puis amortit longuement */
const easeRecul = (t: number) => (t < 0.4 ? 0.5 * Math.pow(t / 0.4, 3) : 1 - 0.5 * Math.pow((1 - t) / 0.6, 2.6));
function camB(f: number): Cam {
  const start = camA(SHOTS.A.to, false);
  const t = prog(f, BEATS.departRecul, SHOTS.B.to);
  const e = easeRecul(t);
  const d = Math.exp(lerp(Math.log(A.d1), Math.log(C0.h), e));
  // l'arc : on tourne autour du barrage (vers le soleil, l'eau scintille) et on bascule vers la verticale
  const az = lerp(A.az1, 90, E.inOut(prog(t, 0.04, 0.97)));
  // d'abord une plongée modérée (on découvre le lac et la forêt autour), puis bascule à la verticale
  // v2 : plongée plus franche et bascule plus tôt (moins de lac vide vu en rasant), et la cible reste
  // plus longtemps sur le héros (on le voit rapetisser au centre, effet « zoom Google Earth »)
  const EL_MID = -40;
  const el = t < 0.36 ? lerp(A.el, EL_MID, E.inOut(prog(t, 0, 0.36))) : lerp(EL_MID, -90, E.inOut(prog(t, 0.36, 0.97)));
  const target = lerp3(start.target, C0.target, E.inOut(prog(t, 0.2, 0.88)));
  const fov = lerp(A.fov, C_FOV, t);
  const bokeh = A.bokeh * (1 - E.out(prog(t, 0, 0.3)));
  return orbit(target, d, az, el, fov, { bokeh, focus: d * 0.98 });
}

// ——— Plan D : plan moyen sur le barrage, la famille au travail, translation latérale ———
// v2 : caméra ≈ 1,6 fois plus proche ; la famille (famille.ts) dans la moitié droite, la hutte au fond à gauche.
// Cadrage vérifié par projection (tests/.check_assemblage.ts).
const D_TARGET: V3 = [CX + 6.2, CREST, damZ(CX + 6.2) + 3.4];
const DP = { d0: 14.5, d1: 14, az0: 8, az1: 10, el: -22, fov: 36, slide: 0.35, bokeh: 1.6 };
function camD(f: number): Cam {
  const t = prog(f, SHOTS.D.from, SHOTS.D.to);
  const slide = lerp(-DP.slide, DP.slide, E.inOut(t) * 0.6 + t * 0.4);
  const target: V3 = [D_TARGET[0] - slide, D_TARGET[1], D_TARGET[2]];
  return orbit(target, lerp(DP.d0, DP.d1, t), lerp(DP.az0, DP.az1, t), DP.el, DP.fov, { bokeh: DP.bokeh });
}

// ——— Plan E : gros plan face au héros, fort bokeh ———
// v2 : cadre desserré (la tête sortait à droite pendant le demi-tour, l'étincelle touchait le bord haut)
const E_TARGET: V3 = [HERO_POS[0], HERO_POS[1] + 0.6, HERO_POS[2]];
const EP = { d0: 3.6, d1: 3.15, az0: -13, az1: -9, el: 4, fov: 36, bokeh: 6 };
function camE(f: number): Cam {
  const t = E.out(prog(f, SHOTS.E.from, SHOTS.E.to));
  const d = lerp(EP.d0, EP.d1, t);
  // pendant le demi-tour, la tête part vers la droite de l'image : on la garde dans le cadre
  const decale = kf(f, [[SHOTS.E.from, -0.35], [SHOTS.E.from + 5, -0.3], [SHOTS.E.from + 9, 0, E.inOut]]);
  const target: V3 = [E_TARGET[0] + decale, E_TARGET[1], E_TARGET[2]];
  return orbit(target, d, lerp(EP.az0, EP.az1, t), EP.el, EP.fov, { bokeh: EP.bokeh, focus: d * 0.95 });
}

/** Plan en cours à l'image f. */
export function shotAt(f: number): ShotId {
  if (f < SHOTS.B.from) return 'A';
  if (f < SHOTS.C.from) return 'B';
  if (f < SHOTS.D.from) return 'C';
  if (f < SHOTS.E.from) return 'D';
  return 'E';
}

/** Caméra de toute la vidéo. */
export function camAt(f: number): Cam {
  switch (shotAt(f)) {
    case 'A':
      return camA(f);
    case 'B':
      return camB(f);
    case 'C':
      return camC(f);
    case 'D':
      return camD(f);
    default:
      return camE(f);
  }
}

/**
 * Orientation du héros par plan (rotation Y en degrés, 0 = regarde vers +Z).
 * A/B : de 3/4 vers la caméra, tourné vers le soleil (visage éclairé de côté) ; la bûche est devant lui.
 * E : face caméra, légèrement tourné vers la lumière (la caméra est à ≈ 170° du héros ; le regard va à la caméra).
 */
export const HERO_YAW: Record<ShotId, number> = { A: 130, B: 130, C: 130, D: 130, E: 155 };

/** Orientation des castors de la famille (même ordre que getMonde().family). */
export const FAMILY_YAW: number[] = [-115, 110, 70, 95, 41, 200];
