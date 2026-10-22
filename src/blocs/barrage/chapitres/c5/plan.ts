import { motAt, SHOTS } from '../../timing';
import { CREST, CX, damZ, MARSH } from '../../../castor/monde';
import type { Cam, V3 } from '../../../kit/camera';
import { shake } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { CHASSE_TAPES, deplacementHumain, PATAUGE_EAU_Y, VICTOIRE_ATTERRIT, VICTOIRE_DECOLLE } from '../../../persos/humain/poses';
import { CLIN_OEIL } from '../../../castor/perso/poses';

// Chapitre C5 — données pures (temps, positions, caméras) des plans S10 et S11.
// Aucun numéro d'image en dur : tout se cale sur SHOTS et sur les mots de L10 (motAt).
// Séparé du rendu pour pouvoir être vérifié hors Remotion (dégagement de la caméra, visibilité).
//
// Mise en scène de S10 (une seule caméra continue, pas de coupe interne) :
//  A. au pied du barrage, côté aval : l'explorateur patauge vers nous dans une mare du marais,
//     nuage de moustiques, il se claque la joue (sur « humain »), regarde sa paume, puis lève les yeux
//     vers la crête (« dessus ? ») ;
//  B. la caméra s'envole en grue par-dessus la crête et se retourne côté lac (le talus aval devient
//     invisible derrière la crête : l'humain y « grimpe » hors champ) ;
//  C. plan à deux sur la crête : le castor, perplexe, guette le bord ; l'explorateur jaillit de derrière
//     la crête d'un bond, atterrit sur « 2014 » (tampon, poussière, secousse), bras levés, poings qui pompent ;
//     le castor fait sa double prise (« ? »).
// S11 (42 images, sans voix) : gros plan du castor qui se retourne vers la caméra, se tape le poitrail, salue et
// fait un clin d'œil, puis TIENT la pose ; sur les dernières images il lève le nez vers le haut du cadre (c'est de
// là que tombe la mascotte de la fin de marque, posée par l'assemblage en coupe franche). Plus de boucle sur S01.

export const S10 = SHOTS.S10;
export const S11 = SHOTS.S11;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const rad = (d: number) => (d * Math.PI) / 180;
const prog = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
/** Bézier cubique (chemin de grue courbe). */
const bez = (a: V3, c1: V3, c2: V3, b: V3, t: number): V3 => {
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [0, 1, 2].map((i) => k[0] * a[i] + k[1] * c1[i] + k[2] * c2[i] + k[3] * b[i]) as V3;
};

// ——— Repères de la voix (images globales) ———
export const MOT = {
  humain: motAt('L10', 2),
  marcher: motAt('L10', 4),
  dessus: motAt('L10', 5),
  cetait: motAt('L10', 6),
  an2014: motAt('L10', 8),
};

// ——— Temps des actions (images globales) ———
/** Claque sur la joue : juste après « humain ». */
export const TAPE = MOT.humain + 2;
/** Début de l'action chasseMoustique dont on emprunte le haut du corps (la claque tombe sur TAPE). */
export const CHASSE_0 = TAPE - CHASSE_TAPES[0];
/** Fenêtre du mélange patauge → chasse (images locales de chasseMoustique) : entrée, tenue, sortie. */
export const CHASSE_MIX = { entre: [3, 8], sort: [27, 35] } as const;
/** Il lève les yeux vers la crête (« dessus ? »). */
const LEVE_YEUX_MOT = MOT.dessus - 6;
/** Atterrissage sur la crête : sur « 2014 » (+2 : le pied touche sur la voyelle accentuée). */
export const ATTERRIT = MOT.an2014 + 2;
/** Début de l'action victoire. */
export const VICTOIRE_0 = ATTERRIT - VICTOIRE_ATTERRIT;
/** Décollage du bond (il quitte le talus, caché derrière la crête). */
export const DECOLLE = VICTOIRE_0 + VICTOIRE_DECOLLE;
/** L'humain quitte la mare pour le talus (hors champ / caché par la crête). */
export const TELEPORTE = VICTOIRE_0 + 4;
/** Grue : départ, passage de la crête, arrivée sur le plan à deux. */
// (v3) fouetté court de 14 images au lieu d'une longue grue : l'explorateur reste lisible dans la mare pendant
// « à marcher dessus ? », puis on passe vite la crête (plus d'herbe penchée ni de ciel vide sans sujet)
export const GRUE = { debut: DECOLLE - 12, fin: DECOLLE + 2 };
/** (garde-fou : si la pause de la voix raccourcit, il lève quand même les yeux au plus tard 14 images avant le fouetté) */
export const LEVE_YEUX = Math.min(LEVE_YEUX_MOT, GRUE.debut - 14);
/** Début de patauge (avant le plan : on entre dans le plan en pleine marche). */
export const PATAUGE_0 = S10.from - 30;
/** Castor perplexe : la double prise (image locale 32 de 'perplexe') tombe 2 images après l'atterrissage. */
export const PERPLEXE_0 = ATTERRIT + 2 - 32;
/** Le « ? » du castor apparaît juste après l'atterrissage. */
export const SIGNE = ATTERRIT + 4;
/** Tampon « 2014 » : impact sur l'atterrissage. */
export const TAMPON_IMPACT = ATTERRIT;
/** Poussée de la caméra sur l'atterrissage : cadre large pendant le bond → cadre serré du plan à deux. */
export const POUSSEE = { debut: ATTERRIT - 6, fin: ATTERRIT + 2 };
/**
 * S11 : début de regardeCamera. On coupe au tout début du demi-tour (image locale 8 de l'action) ; le clignement
 * d'après clin d'œil de l'action (CLIN_OEIL + 26) tombe ainsi APRÈS la dernière image : pas d'yeux mi-clos sur la coupe.
 */
export const REGARD_0 = S11.from - 8;
export const CLIN = REGARD_0 + CLIN_OEIL;
/** S11 : il lève le nez vers le haut du cadre (prépare la coupe vers la fin de marque) — début, nez en l'air. */
export const LEVE_NEZ = { debut: S11.to - 10, haut: S11.to - 5 };

// ——— Positions (monde du test : castor/monde.ts) ———
/** Surface de l'eau des mares du marais aval. */
export const EAU_MARAIS = MARSH + 1 - 0.125;
/** Pieds de l'explorateur dans la mare au pied du barrage (début de patauge). */
export const HUMAIN_MARE: V3 = [222.6, EAU_MARAIS - PATAUGE_EAU_Y, 150.2];
export const HUMAIN_MARE_YAW = 18;
/** Pied du bond, sur le talus aval (caché par la crête depuis la caméra côté lac). */
export const HUMAIN_TALUS: V3 = [212.0, 24, 163.5];
/** Atterrissage sur la crête. */
export const HUMAIN_CRETE: V3 = [212.0, CREST + 1, 168.3];
/** Castor sur la crête, côté aval (il guette le bord) — le héros du test, à 0,6 bloc de son poste. */
export const CASTOR_S10: V3 = [210.9, CREST + 1, 167.2];
/** Héros (pieds) : même point que getMonde().hero. */
export const HEROS: V3 = [CX + 0.5, CREST + 1, damZ(CX + 0.5)];
/** Orientation du castor en S11 (face caméra, un peu vers le soleil) — celle du plan E du test. */
export const YAW_S11 = 163;
/** Orientation de la bûche posée en S01 (HERO_YAW.A du test). */
export const YAW_BUCHE = 130;

/** Hauteur du bond au-dessus de la droite talus → crête. */
const BOND_H = 1.2;

export type EtatHumain = { action: 'patauge' | 'victoire'; f: number; at: V3; yaw: number; regardHaut: number };
/** Où est l'explorateur, et que fait-il (image globale). */
export function etatHumain(f: number): EtatHumain {
  if (f < TELEPORTE) {
    // lève les yeux vers la crête à « dessus ? » (le regard monte, la tête suit)
    const haut = kf(f, [[LEVE_YEUX, 0], [LEVE_YEUX + 6, 1, E.outBack]]);
    return { action: 'patauge', f: f - PATAUGE_0, at: HUMAIN_MARE, yaw: HUMAIN_MARE_YAW, regardHaut: haut };
  }
  const v = f - VICTOIRE_0;
  const u = E.inOut(prog(f, DECOLLE, ATTERRIT));
  const base = lerp3(HUMAIN_TALUS, HUMAIN_CRETE, u);
  const arc = BOND_H * 4 * u * (1 - u);
  const yaw = kf(f, [[ATTERRIT, 0], [ATTERRIT + 10, 14, E.out]]);
  return { action: 'victoire', f: v, at: [base[0], base[1] + arc, base[2]], yaw, regardHaut: 0 };
}

/** Centre de la tête de l'explorateur (approx., monde) : pour les moustiques et le regard du castor. */
export function teteHumain(f: number): V3 {
  const h = etatHumain(f);
  if (h.action === 'patauge') {
    const av = deplacementHumain('patauge', h.f);
    const y = rad(h.yaw);
    return [h.at[0] + av * Math.sin(y), h.at[1] + 1.72, h.at[2] + av * Math.cos(y)];
  }
  return add(h.at, [0, 1.65, 0.05]);
}

// ——— Look ———
// (repris du test : castor/look.ts → LOOK ; la brume suit la distance de la caméra comme dans lookAt)

// ——— Caméras ———
function orbit(target: V3, d: number, az: number, el: number, fov: number, extra: Partial<Cam> = {}): Cam {
  const ca = Math.cos(rad(el));
  const dir: V3 = [ca * Math.sin(rad(az)), Math.sin(rad(el)), ca * Math.cos(rad(az))];
  return { pos: [target[0] - dir[0] * d, target[1] - dir[1] * d, target[2] - dir[2] * d], target, fov, ...extra };
}
/** petit mouvement « à l'épaule » (caméra qui vit) */
const vit = (f: number, a: number): V3 => [a * noise('c5cx', f / 38), a * 0.8 * noise('c5cy', f / 45), a * 0.6 * noise('c5cz', f / 41)];

/** A : à hauteur d'homme, 3/4 face, l'explorateur dans la mare (le soleil vient de la droite de l'image) ; fond : marais, forêt, ciel. */
function camMare(f: number): Cam {
  const t = teteHumain(Math.min(f, GRUE.debut));
  const target: V3 = [t[0] - 0.1, t[1] - 0.5, t[2]];
  const push = E.inOut(prog(f, S10.from, GRUE.debut));
  // (v5 : le tronc sombre du bord droit était le chicot (223, 147) du marais, 3 blocs derrière lui : il est retiré du monde
  //  (castor/monde.ts) ; on garde le cadre validé de la v4. Décaler la caméra ne faisait que le promener dans le cadre.)
  const off: V3 = [lerp(1.55, 1.3, push), lerp(0.42, 0.36, push), lerp(5.3, 4.7, push)];
  const v = vit(f, 0.05);
  const cam: Cam = { pos: add(add(target, off), v), target: add(target, v), fov: 34, bokeh: 1.8 };
  return shake(cam, f, TAPE, 0.025, 9, 9);
}

/**
 * C : plan à deux sur la crête, vu du lac.
 * (remontage) Deux cadres au lieu d'un cadre bas qui s'élevait pendant le bond :
 *  - LARGE pendant le bond : tout le saut tient dans l'image (le chapeau ne touche plus le haut du cadre, il reste
 *    sous la ligne d'en-tête pastille / filigrane) ; la crête cache toujours le talus d'où il jaillit ;
 *  - SERRÉ après une poussée de 8 images qui se termine sur l'atterrissage (POUSSEE) : le cadre validé du plan à
 *    deux (visages au-dessus de la bande des sous-titres), un peu moins en plongée (moins de crête dans le bas).
 */
// (remontage) visée 0,04 bloc plus à droite et caméra 0,2 bloc plus loin : la main levée de l'explorateur ne sort plus du cadre
const C_TARGET: V3 = [211.68, 27.9, 167.7];
const C_LARGE = { d: 8.1, az: 182.5, el: -8, dy: 0.2 };
const C_SERRE = { d0: 6.95, d1: 6.7, az0: 181, az1: 179, el: -8 };
const FOV_CRETE = 34;
/** flou du cadre large : le parement du barrage, tout près de la caméra en bas du cadre, devient un avant-plan doux */
const BOKEH_LARGE = 2.2;
function camCrete(f: number): Cam {
  const large = orbit([C_TARGET[0] - 0.08, C_TARGET[1] + C_LARGE.dy, C_TARGET[2]], C_LARGE.d, C_LARGE.az, C_LARGE.el, FOV_CRETE, { bokeh: BOKEH_LARGE });
  // après l'atterrissage : lente poussée + léger travelling circulaire (la caméra vit)
  const t = E.out(prog(f, POUSSEE.fin, S10.to));
  const tg: V3 = [C_TARGET[0] - 0.05 * t, C_TARGET[1], C_TARGET[2] + 0.1 * t];
  const serre = orbit(tg, lerp(C_SERRE.d0, C_SERRE.d1, t), lerp(C_SERRE.az0, C_SERRE.az1, t), C_SERRE.el, FOV_CRETE, { bokeh: 1.4 });
  const u = E.inOut(prog(f, POUSSEE.debut, POUSSEE.fin));
  const cam: Cam = { pos: lerp3(large.pos, serre.pos, u), target: lerp3(large.target, serre.target, u), fov: FOV_CRETE, bokeh: lerp(BOKEH_LARGE, 1.4, u) };
  const v = vit(f, 0.04);
  return shake({ ...cam, pos: add(cam.pos, v), target: add(cam.target, v) }, f, ATTERRIT, 0.05, 9, 8);
}

/**
 * Tache de soleil rasant sur la crête (c5/TacheSoleil.tsx) : elle n'éclaire QUE le sol du barrage autour des
 * personnages — le tiers bas de l'image était une masse brun sombre. Éteinte dans la mare, elle monte pendant
 * le fouetté ; un peu plus discrète en S11 (gros plan : la crête floue du bas du cadre n'est plus un aplat noir).
 */
export const TACHE = { zone: { x0: 203, x1: 221, z0: 161, z1: 174, bord: 3 }, couleur: '#ffcb8a', s10: 2.1, s11: 1.3, yMin: 25 };
export function tacheGain(f: number): number {
  if (f >= S11.from) return TACHE.s11;
  return TACHE.s10 * E.inOut(prog(f, GRUE.debut + 6, GRUE.fin));
}

/** B : grue par-dessus la crête (chemin courbe ; la cible quitte vite la mare pour la crête et le castor). */
/** Poignées de la grue : on monte d'abord presque à la verticale (le talus est raide), puis on passe la crête de haut. */
const GRUE_P1: V3 = [2.4, 11.5, 0.6];
// passe ~7 blocs au-dessus de la crête (plus d'images remplies d'herbe et de terre sans personnage)
const GRUE_P2: V3 = [217.0, 35.0, 174.5];
function camGrue(f: number): Cam {
  const a = camMare(GRUE.debut), b = camCrete(GRUE.fin);
  // accélère, passe la crête vite, puis se pose en douceur
  const t = prog(f, GRUE.debut, GRUE.fin);
  const u = t < 0.55 ? 0.6 * E.in(t / 0.55) : 0.6 + 0.4 * E.out((t - 0.55) / 0.45);
  const pos = bez(a.pos, add(a.pos, GRUE_P1), GRUE_P2, b.pos, u);
  // l'explorateur reste à l'écran plus longtemps, puis la cible passe vite au castor
  const tc = prog(u, 0.45, 0.9);
  const target = lerp3(a.target, b.target, tc);
  return { pos, target, fov: lerp(a.fov, b.fov, u), bokeh: lerp(a.bokeh ?? 1.8, b.bokeh ?? 1.2, u) * (1 - 0.8 * Math.sin(Math.PI * u)) };
}

/** S11 : gros plan face au castor (comme le plan E du test) : poussée lente sur tout le plan, puis la caméra suit son nez vers le haut. */
const HEROS_E: V3 = [HEROS[0], HEROS[1] + 0.6, HEROS[2]];
function camGros(f: number): Cam {
  const t = E.out(prog(f, S11.from, S11.to));
  const d = lerp(3.55, 3.15, t);
  const e = orbit(HEROS_E, d, lerp(-13, -10, t), 4, 36, { bokeh: 6, focus: d * 0.95 });
  // amorce de panoramique vers le haut sur les dernières images (la fin de marque arrive par le haut du cadre)
  const haut = 0.2 * E.in(prog(f, LEVE_NEZ.debut + 2, S11.to - 1));
  const v = vit(f, 0.02);
  return { ...e, pos: add(e.pos, v), target: add(add(e.target, v), [0, haut, 0]) };
}

/** S11 : regard / tête vers le haut (0 → 1) sur les dernières images, et étirement du corps (anticipation puis il se grandit). */
export function leveNezS11(f: number): { regard: number; s: number } {
  const regard = kf(f, [[LEVE_NEZ.debut, 0], [LEVE_NEZ.haut, 1, E.outBack]]);
  const s = kf(f, [[LEVE_NEZ.debut - 3, 1], [LEVE_NEZ.debut, 0.95, E.out], [LEVE_NEZ.haut, 1.07, E.out], [S11.to - 1, 1.04, E.inOut]]);
  return { regard, s };
}

export type Plan = 'S10' | 'S11';
export const planAt = (f: number): Plan => (f < S11.from ? 'S10' : 'S11');

/** Caméra du chapitre (image globale). */
export function camC5(f: number): Cam {
  if (f >= S11.from) return camGros(f);
  if (f < GRUE.debut) return camMare(f);
  if (f < GRUE.fin) return camGrue(f);
  return camCrete(f);
}
