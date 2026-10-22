import { E, noise } from '../../../../anim/motion';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { REPERES_CANYON as RC } from '../../decors/Canyon';
import { SHOTS, motDe } from '../../timing';

// Caméras et instants du chapitre C1 (S01, S02, S03, S04) de la vidéo 10, en images GLOBALES.
// Aucune image en dur : tout suit SHOTS / motDe. Fichier sans composant React.

export const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03, S4 = SHOTS.S04;
export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** caméra qui vit : léger flottement (k en mètres) */
export const vit = (c: Cam, f: number, k = 1, g = 'c1'): Cam => {
  const d: V3 = [k * noise(g + 'x', f / 47), 0.7 * k * noise(g + 'y', f / 53), k * noise(g + 'z', f / 49)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, [d[0] * 0.4, d[1] * 0.4, d[2] * 0.4]), roll: (c.roll ?? 0) + 0.5 * noise(g + 'r', f / 61) };
};

// ———————————————————————————— S01 ————————————————————————————
/** le reflet glacé part sur « refroidir » et balaie la façade en ≈ 1 s */
export const REFROIDIR = motDe('L01', 'refroidir');
export const reflet = (f: number) => sat((f - REFROIDIR + 2) / 30);
export function camS01(f: number): Cam {
  const u = E.inOut(sat((f - S1.from) / (S1.to - S1.from)));
  // cible relevée : le barrage descend sous le hook (crête vers y ≈ 780, lac sur les côtés du texte)
  const leve = (c: Cam, dy: number): Cam => ({ ...c, target: add(c.target, [0, dy, 0]) });
  return vit(mixCam(leve(RC.cameras.s01, 62), leve(mixCam(RC.cameras.s01, RC.cameras.s01Fin, 0.6), 66), u), f, 1.5, 's01');
}

// ———————————————————————————— S02 ————————————————————————————
/** l'ouvrier au bord du rebord ouest, dos au vide, tourné vers la caméra (trois quarts) */
export const OUVRIER_S02 = RC.ouvriers.rebordOuest.at;
export const YAW_S02 = 56;
/** il s'essuie le front sur « brûlant » */
export const BRULANT = motDe('L02', 'brûlant');
const o = OUVRIER_S02;
/** fin du plan : caméra dans le vide, à hauteur d'homme, trois quarts face ; il se détache sur le plateau au soleil, la falaise tombe sous lui */
const S02_PRES: Cam = { pos: add(o, [10.5, 2.5, 7]), target: add(o, [0, 0.8, 0]), fov: 33 };
/** début : la caméra conseillée S02 (le canyon vide, le fleuve qui gronde) ; le trajet reste dans le vide du canyon */
const S02_LOIN: Cam = RC.cameras.s02;
/** coupe franche de la vue large (canyon, fleuve) au rapproché de l'ouvrier, avant qu'il soulève le casque */
export const COUPE_S02 = BRULANT - 28;
export function camS02(f: number): Cam {
  if (f < COUPE_S02) {
    const u = E.inOut(sat((f - S2.from) / (COUPE_S02 - S2.from)));
    const l = S02_LOIN;
    return vit({ ...l, pos: add(l.pos, [-6 * u, -14 * u, -22 * u]) }, f, 0.6, 's02a');
  }
  const fin = E.out(sat((f - COUPE_S02) / (S2.to - COUPE_S02)));
  return vit({ ...S02_PRES, pos: add(S02_PRES.pos, [-1.6 * fin, -0.3 * fin, -1.1 * fin]) }, f, 0.08, 's02');
}

// ———————————————————————————— S03 ————————————————————————————
// L03 « D'abord, on perce 4 tunnels géants dans les falaises : le fleuve passe dans la montagne, contourne le chantier,
// et ressort plus d'un kilomètre plus loin. » Maquette en écorché vue de haut (le fleuve de gauche à droite) : les
// 4 tunnels se creusent dans la roche, l'eau les parcourt, le lit du chantier s'assèche, « 1,2 KM » le long d'un tunnel.
export const PERCE = motDe('L03', 'perce');
export const TUNNELS = motDe('L03', 'tunnels');
export const FALAISES = motDe('L03', 'falaises');
export const FLEUVE = motDe('L03', 'fleuve');
export const PASSE = motDe('L03', 'passe');
export const CONTOURNE = motDe('L03', 'contourne');
export const CHANTIER = motDe('L03', 'chantier');
export const RESSORT = motDe('L03', 'ressort');
export const KILOMETRE = motDe('L03', 'kilom');
export const LOIN = motDe('L03', 'loin');
/** la roche s'ouvre en écorché du début du plan à « perce » */
export const ecorche = (f: number) => doux((f - S3.from) / Math.max(1, PERCE - S3.from));
/** les tunnels se creusent de « perce » à « falaises » (+ 8) : avancée 0…1 de l'entrée vers la sortie */
export const creuse = (f: number, i = 0) => doux((f - PERCE - 3 * i) / (FALAISES + 8 - PERCE));
/** le lit du chantier s'assèche de « passe » à « chantier » (+ 8) */
export const assechement = (f: number) => doux((f - PASSE + 4) / (CHANTIER + 8 - PASSE + 4));
/** front de l'eau : entre dans le lit d'amont sur « fleuve », dans les bouches sur « passe », ressort sur « ressort » */
export const EAU = { depart: FLEUVE - 6, bouche: PASSE + 2, sortie: RESSORT, fin: RESSORT + 16 };
/** étiquette « 4 TUNNELS » de « tunnels » à « contourne » ; ligne « 1,2 KM » de « ressort » + 6 à « kilomètre » + 8 */
export const ETIQUETTE = { debut: TUNNELS - 2, fin: CONTOURNE + 4 };
export const LIGNE_KM = { debut: RESSORT + 6, fin: KILOMETRE + 8, etiquette: KILOMETRE - 2 };
/** les engins du chantier sortent sur « chantier » */
export const ENGINS = CHANTIER - 4;
/**
 * S03 se joue dans une MAQUETTE raccourcie dans le sens du fleuve (z × ECHELLE_Z_S03, canyon et tunnels dans le même
 * groupe) : en vertical, tout le trajet (bouches amont → sorties aval) tient de y ≈ 430 à 1150 et le canyon prend la
 * largeur. Caméra presque à la verticale, l'amont en HAUT, l'aval en BAS.
 */
export const ECHELLE_Z_S03 = 0.4;
/** point du monde réel → point de la maquette raccourcie (pour projeter l'habillage) */
export const maquette = (p: V3): V3 => [p[0], p[1], p[2] * ECHELLE_Z_S03];
export function camS03(f: number): Cam {
  const u = E.inOut(sat((f - S3.from) / (S3.to - S3.from)));
  const d = 770 - 30 * u;
  return vit({ pos: [0, d, 85 + d * 0.2], target: [0, 0, 85], fov: 40 }, f, 1.5, 's03');
}

// ———————————————————————————— S04 ————————————————————————————
/**
 * Les trois acrobates contre la falaise de S04, serrés (z 203 → 217) pour tenir dans un cadre de côté :
 * 0 = celui qui allume la mèche (milieu), 1 = marteau-piqueur (premier plan), 2 = suspendu (fond).
 * Places sur la même paroi que `REPERES_CANYON.ouvriers.s04` (x lu par faceFalaise, anneau à 0,5 m), resserrées.
 */
const place = (y: number, z: number): V3 => [RC.faceFalaise(y, z, -1) + 0.5, y, z];
export const ACROBATES_S04: V3[] = [place(158, 210), place(156.5, 217), place(154, 203)];
export const CRETES_S04: V3[] = ACROBATES_S04.map(([x, , z]) => [x - 0.8, RC.canyon.yRebord, z] as V3);
export const DYNAMITE = motDe('L04', 'dynamite');
/** clés de la mèche en images LOCALES du plan (l = f − S4.from) : le « boum » tombe sur « dynamite » */
const t = DYNAMITE - S4.from;
export const CLES_ALLUME = { sort: t - 50, gratte: t - 42, allume: t - 32, pousse: t - 20, loin: t - 6, boum: t };
/** caméra sur le côté, le long de la paroi (vers le nord), un peu écartée : profil des acrobates */
/** caméra de côté, presque contre la paroi (vers le nord) : profils, têtes tournées vers elle = trois quarts face */
const S04_A: Cam = { pos: [-103.0, 156.5, 229], target: [-104.8, 154, 205], fov: 42 };
const S04_B: Cam = { pos: [-103.1, 156.3, 230.5], target: [-104.8, 154, 205], fov: 42 };
export function camS04(f: number): Cam {
  const u = E.inOut(sat((f - S4.from) / (S4.to - S4.from)));
  const c = vit(mixCam(S04_A, S04_B, u), f, 0.12, 's04');
  // secousse au « boum »
  const k = f >= DYNAMITE ? Math.exp(-(f - DYNAMITE) / 7) * 0.22 : 0;
  return k > 0 ? { ...c, pos: add(c.pos, [k * noise('bx', f / 1.3), k * noise('by', f / 1.1), 0]) } : c;
}
