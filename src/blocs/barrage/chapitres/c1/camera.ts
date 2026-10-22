import { Cam, dist, shake, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { Color } from 'three';
import { EAU_DEFAUT } from '../../../kit/matieres';
import { E, kf } from '../../../../anim/motion';
import { LOOK } from '../../../castor/look';
import { CREST, CX, damZ } from '../../../castor/monde';
import { IMPACT_POSE_BUCHE } from '../../../castor/perso/poses';
import { motAt, SHOTS } from '../../timing';
import { getMondeC1 } from './monde';

// Caméra du chapitre C1 (S01 → S03), fonction pure de l'image GLOBALE f.
// S01 → S02 → S03 forment UN SEUL mouvement continu (pas de saut de caméra) :
//   S01 gros plan sur le héros qui claque sa bûche ;
//   S02 grand recul en vrille vers le ciel (anticipation, accélération, amorti) ;
//   S03 vue satellite (haut de l'image = +X : le barrage est dans la hauteur), tenue pendant la mesure,
//       puis lente montée qui se pose sur CAM_FIN_C1 (vue de dessus centrée sur le barrage, vitesse nulle
//       à SHOTS.S03.to) : C2 repart de là.
// Repère : « az » = direction horizontale du regard (0 = +Z, 90 = +X), « el » = inclinaison (−90 = vertical).

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rad = (d: number) => (d * Math.PI) / 180;
const prog = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));

/**
 * Caméra en orbite autour de `target` (distance d, direction az / el en degrés).
 * Le « haut » devient la direction horizontale du regard quand on plonge (pas de singularité à −90°).
 */
export function orbit(target: V3, d: number, az: number, el: number, fov: number, extra: Partial<Cam> = {}): Cam {
  const ca = Math.cos(rad(el));
  const dir: V3 = [ca * Math.sin(rad(az)), Math.sin(rad(el)), ca * Math.cos(rad(az))];
  const up: V3 = el < -45 ? [Math.sin(rad(az)), 0, Math.cos(rad(az))] : [0, 1, 0];
  return { pos: [target[0] - dir[0] * d, target[1] - dir[1] * d, target[2] - dir[2] * d], target, fov, up, ...extra };
}

// ——— Repères calés sur la voix (prise ElevenLabs : tout suit motAt / SHOTS, aucun numéro en dur) ———
/**
 * La bûche frappe le barrage : 4 images après le début de « castors » (L01, mot 3), c.-à-d. dans le creux
 * entre « cas- » et « -tors » (le choc ne masque aucune voyelle). À passer à <Habillage impact>.
 */
export const IMPACT_BUCHE_C1 = motAt('L01', 3) + 4;

// Le geste du héros (action poseBuche : impact à l'image locale IMPACT_POSE_BUCHE = 22) doit remplir TOUT le
// temps entre le début du plan et l'impact, quelle que soit la voix. Quand « castors » arrive plus tard que
// 22 images, on n'attend pas immobile (castor figé sur la 1re image) et on ne ralentit pas tout le geste :
// il soulève à vitesse normale, RALENTIT en arrivant en haut (la bûche pèse, il tremble : anticipation tenue),
// puis fouette à vitesse normale. Les images en trop sont absorbées par ce creux de vitesse.
/** Images disponibles entre le début du plan et l'impact. */
const PREPARATION = IMPACT_BUCHE_C1 - SHOTS.S01.from;
/** Images en trop par rapport à l'action d'origine. */
const EN_TROP = Math.max(0, PREPARATION - IMPACT_POSE_BUCHE);
/** Creux de vitesse maximal (0,75 → la vitesse ne descend jamais sous 25 % : jamais figé). */
const CREUX_MAX = 0.75;
/** Image locale au centre du ralenti (un peu avant le sommet du cabré, local 16). */
const CENTRE_RALENTI = 13;
/** Étendue (images locales) de l'action touchée par le ralenti ; le fouet final (local ≥ 19,5) reste en temps réel. */
const ETENDUE = Math.min(IMPACT_POSE_BUCHE, Math.max(13, Math.ceil(EN_TROP * (2 / CREUX_MAX - 1))));
/** Images en trop absorbées par le ralenti ; le reste éventuel (voix très tardive) est une attente au début. */
const ABSORBE = Math.min(EN_TROP, (ETENDUE * (CREUX_MAX / 2)) / (1 - CREUX_MAX / 2));
const ATTENTE = EN_TROP - ABSORBE;
const RALENTI_LOCAL = Math.min(IMPACT_POSE_BUCHE - ETENDUE, Math.max(0, CENTRE_RALENTI - ETENDUE / 2));
const RALENTI_DUREE = ETENDUE + ABSORBE;
/**
 * Image LOCALE de l'action poseBuche à l'image globale f : tempsBuche(IMPACT_BUCHE_C1) = IMPACT_POSE_BUCHE,
 * temps réel après l'impact. Continue et dérivable (vitesse 1 → creux → 1).
 */
export function tempsBuche(f: number): number {
  const g = f - SHOTS.S01.from;
  if (EN_TROP <= 0 || g >= PREPARATION) return IMPACT_POSE_BUCHE + (g - PREPARATION);
  const t = Math.max(0, g - ATTENTE);
  if (t <= RALENTI_LOCAL) return t;
  if (t >= RALENTI_LOCAL + RALENTI_DUREE) return t - ABSORBE;
  const u = (t - RALENTI_LOCAL) / RALENTI_DUREE;
  const creux = (2 * ABSORBE) / RALENTI_DUREE; // vitesse = 1 − creux·sin²(πu)
  return RALENTI_LOCAL + RALENTI_DUREE * (u - creux * (u / 2 - Math.sin(2 * Math.PI * u) / (4 * Math.PI)));
}
/** Première image globale où l'action poseBuche atteint l'image locale `local`. */
function imageDuGeste(local: number): number {
  let f = SHOTS.S01.from;
  while (f < IMPACT_BUCHE_C1 && tempsBuche(f) < local) f++;
  return f;
}

/** Départ du recul (2 images d'anticipation après la coupe S01 → S02) : la caméra décolle sur « depuis ». */
export const DEPART_RECUL_C1 = SHOTS.S02.from + 3;
/**
 * Ligne de mesure : elle part juste avant « 800 » et le compteur affiche 800 quand « huit cents » finit (revue v4 :
 * il arrivait 6 images après le mot) ; le ding tombe sur l'attaque de « mètres ».
 */
export const MESURE_DEBUT_C1 = Math.max(SHOTS.S03.from + 2, motAt('L02', 0) - 4);
export const MESURE_FIN_C1 = motAt('L02', 1) - 1;
/** BadgeRecord (habillage) : chute de 5 images avant l'impact, sortie de 8 images après `fin`. */
const BADGE_CHUTE = 5;
const BADGE_SORTIE = 8;
/** Temps de lecture minimal du badge posé (entre l'impact et le début de sa sortie). */
const BADGE_TENUE_MIN = 20;
/** Début de la sortie du badge : il a disparu pile à la fin de S03 (C2 reprend une image nette). */
export const BADGE_FIN_C1 = SHOTS.S03.to - BADGE_SORTIE;
/**
 * Impact du badge « record du monde » : sur « plus » (L02, mot 3) — il se plaque pendant « le PLUS long du
 * monde » et reste lisible jusqu'à la fin de la phrase. (Avec l'ancienne voix il tombait sur « monde » ; la
 * prise ElevenLabs enchaîne L03 trop vite : S03 se termine quand « monde » finit.) Toujours après le ding de
 * la mesure, et toujours avec au moins BADGE_TENUE_MIN images de lecture.
 */
export const BADGE_IMPACT_C1 = Math.max(MESURE_FIN_C1 + 8, Math.min(motAt('L02', 3), BADGE_FIN_C1 - BADGE_TENUE_MIN));
export const BADGE_DEBUT_C1 = BADGE_IMPACT_C1 - BADGE_CHUTE;
/** Début de la montée finale de S03 (après le ding). */
const MONTEE_DEBUT = MESURE_FIN_C1 + 6;

/** Pieds du héros (identique à getMonde().hero). */
export const HERO_POS_C1: V3 = [CX + 0.5, CREST + 1, damZ(CX + 0.5)];
/** Orientation du héros (3/4 vers la caméra, tourné vers le soleil) — celle de la pose de bûche du test. */
export const HERO_YAW_C1 = 130;

// ——— S01 : gros plan en légère contre-plongée, lente poussée ———
// Le hook occupe le haut de l'écran (y ≈ 300-750) : on vise au-dessus du héros pour le garder dans
// la moitié basse (visage vers y ≈ 900-1150) ; la caméra suit le geste (cabré → impact).
const A = { d0: 4.7, d1: 4.05, az0: -13, az1: -7, el: 4, fov: 40, bokeh: 4.5 };
/** La caméra finit de monter un peu avant le sommet du cabré (image locale 14 de l'action). */
const CABRE_C1 = imageDuGeste(14);
const hauteurA = (f: number) =>
  kf(f, [[SHOTS.S01.from, 1.0], [CABRE_C1, 1.18, E.inOut], [IMPACT_BUCHE_C1 - 2, 1.18], [IMPACT_BUCHE_C1 + 2, 0.66, E.out], [SHOTS.S01.to, 0.74]]);
function camS01(f: number, secousse = true): Cam {
  const t = E.out(prog(f, SHOTS.S01.from, SHOTS.S01.to));
  const d = lerp(A.d0, A.d1, t);
  const target: V3 = [HERO_POS_C1[0] + 0.15, HERO_POS_C1[1] + hauteurA(f), HERO_POS_C1[2]];
  const cam = orbit(target, d, lerp(A.az0, A.az1, t), A.el, A.fov, { bokeh: A.bokeh, focus: d * 0.98 });
  return secousse ? shake(cam, f, IMPACT_BUCHE_C1, 0.04, 8, 8) : cam;
}

// ——— S03 : cadrages satellite (calculés à partir du monde : la crête réelle) ———
const SAT_FOV = 40;
type Sat = { target: V3; h: number };
let sats: { s0: Sat; s1: Sat; fin: Sat } | null = null;
function satellites() {
  if (sats) return sats;
  const { damMilieu } = getMondeC1();
  // pendant la mesure : la crête entière tient entre le titre du HUD et le bas de la zone sûre ;
  // on la remonte un peu à l'écran (cible décalée vers −X = vers le bas de l'image)
  const s0: Sat = { target: [damMilieu[0] - 4, damMilieu[1], damMilieu[2] - 4], h: 492 };
  const s1: Sat = { target: [damMilieu[0] - 3, damMilieu[1], damMilieu[2] - 3], h: 484 };
  // fin : vue de dessus centrée sur le barrage, un peu plus haut (tout le lac se lit)
  const fin: Sat = { target: [damMilieu[0], damMilieu[1], damMilieu[2] + 2], h: 540 };
  sats = { s0, s1, fin };
  return sats;
}
const camSat = (s: Sat): Cam => orbit(s.target, s.h, 90, -90, SAT_FOV, { bokeh: 0 });

function camS03(f: number): Cam {
  const { s0, s1, fin } = satellites();
  if (f <= MONTEE_DEBUT) {
    const t = E.out(prog(f, SHOTS.S03.from, MONTEE_DEBUT));
    return camSat({ target: lerp3(s0.target, s1.target, t), h: lerp(s0.h, s1.h, t) });
  }
  const u = E.inOut(prog(f, MONTEE_DEBUT, SHOTS.S03.to));
  return camSat({ target: lerp3(s1.target, fin.target, u), h: Math.exp(lerp(Math.log(s1.h), Math.log(fin.h), u)) });
}

// ——— S02 : grand recul en vrille, du gros plan jusqu'au cadre de début de S03 ———
/** démarre en douceur, accélère fort (fouet), puis amortit longuement */
/** inclinaison pendant le « plané » de S02 (début, fin) */
const EL_PLANE: [number, number] = [-13, -28];
/** progression 0..1 du recul (S02) à l'image f */
export const reculC1 = (f: number) => prog(f, DEPART_RECUL_C1, SHOTS.S02.to);
const easeRecul = (t: number) => (t < 0.38 ? 0.5 * Math.pow(t / 0.38, 3) : 1 - 0.5 * Math.pow((1 - t) / 0.62, 2.7));
function camS02(f: number): Cam {
  const start = camS01(SHOTS.S01.to, false);
  const { s0 } = satellites();
  // anticipation : la caméra « prend son élan » vers le héros pendant 3 images, puis part
  const elan = 1 - 0.07 * Math.sin(Math.PI * prog(f, SHOTS.S02.from, DEPART_RECUL_C1 + 2));
  const t = reculC1(f);
  const e = easeRecul(t);
  const d = Math.exp(lerp(Math.log(A.d1), Math.log(s0.h), e)) * elan;
  // vrille : on tourne de ~100° autour du barrage (vers le soleil : l'eau scintille) en basculant à la verticale
  const az = lerp(A.az1, 90, E.inOut(prog(t, 0.03, 0.96)));
  // trois temps : on s'arrache du sol en gardant l'horizon (le lac, la forêt à perte de vue, le soleil),
  // on plane un instant, puis on bascule à la verticale en continuant de monter
  const el =
    t < 0.3
      ? lerp(A.el, EL_PLANE[0], E.inOut(prog(t, 0, 0.3)))
      : t < 0.55
        ? lerp(EL_PLANE[0], EL_PLANE[1], prog(t, 0.3, 0.55))
        : lerp(EL_PLANE[1], -90, E.inOut(prog(t, 0.55, 0.97)));
  // la cible reste longtemps sur le héros (il rapetisse au centre), puis glisse vers le centre du barrage
  const target = lerp3(start.target, s0.target, E.inOut(prog(t, 0.22, 0.9)));
  const fov = lerp(A.fov, SAT_FOV, E.inOut(t));
  // roulis : la vrille se sent (≈ 9° au plus fort), revient à 0 à l'arrivée
  const roll = 9 * Math.sin(Math.PI * E.inOut(prog(t, 0.1, 0.95)));
  const bokeh = A.bokeh * (1 - E.out(prog(t, 0, 0.28)));
  return orbit(target, d, az, el, fov, { bokeh, focus: d * 0.98, roll });
}

/** Caméra du chapitre C1 à l'image GLOBALE f. */
export function camC1(f: number): Cam {
  if (f < SHOTS.S02.from) return camS01(f);
  if (f < SHOTS.S03.from) return camS02(f);
  return camS03(Math.min(f, SHOTS.S03.to));
}

/**
 * Caméra exacte de la dernière image du chapitre (et cadre de départ de C2) : vue de dessus,
 * regard vertical, haut de l'image = +X, cible = centre du barrage. Vitesse nulle à SHOTS.S03.to.
 */
export function camFinC1(): Cam {
  return camSat(satellites().fin);
}

/**
 * Lumière de C1 : celle du test (heure dorée d'automne, soleil bas venant de +X), brume adaptée
 * à la distance de la caméra (proche : douce sur le lointain ; satellite : voile léger, bords du monde cachés).
 */
export function lookC1(f: number): Look {
  const cam = camC1(f);
  const d = dist(cam.pos, cam.target);
  const alt = Math.max(0, cam.pos[1] - 30);
  let fogNear = 70 + 0.9 * d + 0.5 * alt;
  let fogFar = 380 + 2.4 * d + 0.6 * alt;
  // pendant le plané de S02 on voit loin vers l'horizon : une brume dorée cache le bord du monde
  if (f >= SHOTS.S02.from && f < SHOTS.S03.from) {
    const w = Math.sin(Math.PI * prog(reculC1(f), 0.12, 0.9));
    fogNear = lerp(fogNear, d + 60, w);
    fogFar = lerp(fogFar, d + 330, w);
  }
  // l'eau vue du ciel : plus jamais l'aplat bleu marine par défaut (#0c2440, centre du lac quasi noir) ;
  // on passe en douceur (pendant le recul de S02) à une eau sarcelle à dégradé berge claire → centre sombre,
  // proche du lac de S09 (cohérence entre plans)
  const w = E.inOut(prog(f, SHOTS.S02.from, SHOTS.S02.from + 40));
  if (w <= 0) return { ...LOOK, fogNear, fogFar };
  return {
    ...LOOK,
    fogNear,
    fogFar,
    eau: {
      peu: melangeHex(EAU_DEFAUT.peu, EAU_CIEL.peu, w),
      profond: melangeHex(EAU_DEFAUT.profond, EAU_CIEL.profond, w),
      profondeur: lerp(EAU_DEFAUT.profondeur, EAU_CIEL.profondeur, w),
      scintille: lerp(EAU_DEFAUT.scintille, EAU_CIEL.scintille, w),
      ecumeForce: lerp(EAU_DEFAUT.ecumeForce, EAU_CIEL.ecumeForce, w),
    },
  };
}

/** Eau de C1 vue du ciel (S02-S03). */
export const EAU_CIEL = { peu: '#5fb0a6', profond: '#1f4f66', profondeur: 5.5, scintille: 1.6, ecumeForce: 1 };
const ca = new Color(), cb = new Color();
function melangeHex(a: string, b: string, t: number): string {
  return '#' + ca.set(a).lerp(cb.set(b), t).getHexString();
}
