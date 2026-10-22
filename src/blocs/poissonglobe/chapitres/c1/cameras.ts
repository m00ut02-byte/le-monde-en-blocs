import { E, noise } from '../../../../anim/motion';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GRATTE_MASQUE_CLES, NAGE_VITESSE } from '../../../persos/Humain';
import { SHOTS, motDe } from '../../timing';

// Caméras et trajets du chapitre C1 (S01, S02, S03), en images GLOBALES. Aucune image en dur : tout suit SHOTS / motDe.
// Fichier sans composant React : le script de contrôle (projections) l'importe tel quel.

export const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;
export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** caméra qui vit : flottement lent de caméra sous-marine (unités = 10 cm) */
export const vit = (c: Cam, f: number, k = 1, g = 'c1'): Cam => {
  const d: V3 = [0.45 * k * noise(g + 'x', f / 46), 0.32 * k * noise(g + 'y', f / 53), 0.4 * k * noise(g + 'z', f / 49)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, [d[0] * 0.5, d[1] * 0.5, d[2] * 0.5]), roll: (c.roll ?? 0) + 0.8 * k * noise(g + 'r', f / 61) };
};

// ———————————————————————————— S01 ————————————————————————————
/** la révélation : le cercle se dévoile sur « cercle » */
export const REVELE = motDe('L01', 'cercle');
/** les lampes s'allument (clic) */
export const LAMPES = [S1.from + 12, S1.from + 22];
/** les plongeurs passent de la descente à l'éclairage en suspension, un peu avant le mot */
export const ECLAIRE = REVELE - 10;
const BASCULE = { de: REVELE - 4, a: REVELE + 34 };
/** hauteur (pivot = centre du corps) des deux plongeurs : descente en palmant, puis suspension qui freine */
export function hauteurPlongeur(i: 0 | 1, f: number): number {
  const y0 = i === 0 ? 40 : 43;
  const l = f - S1.from - (i === 1 ? 9 : 0);
  const t1 = ECLAIRE - S1.from;
  if (l < t1) return y0 - 0.15 * l;
  const m = l - t1;
  return y0 - 0.15 * t1 - 0.11 * m + 0.04 * m * sat(m / 80);
}
/** deux plongeurs sur les côtés du cercle (le cercle reste le héros) : x = ±19, lampe tournée vers le cercle */
export const PLONGEURS_S01 = [
  { x: -19.5, z: -9, yaw: 62 },
  { x: 19.5, z: -15, yaw: -66 },
];
/** en descente ils sont proches l'un de l'autre, puis s'écartent sur les côtés pour éclairer le cercle */
export const xPlongeur = (i: 0 | 1, f: number) => PLONGEURS_S01[i].x * (0.62 + 0.38 * doux((f - ECLAIRE) / 44));
const S01_A = (f: number): Cam => {
  const y = (hauteurPlongeur(0, f) + hauteurPlongeur(1, f)) / 2;
  return { pos: [4, y + 20, 82], target: [0, y - 5, -12], fov: 46 };
};
/** vue plongeante à 44° sur le cercle, centré un peu sous le milieu (entre le hook et les sous-titres) */
const S01_B: Cam = { pos: [0, 38.5, 50], target: [0, 0, 1.4], fov: 50 };
export function camS01(f: number): Cam {
  const u = E.inOut(sat((f - BASCULE.de) / (BASCULE.a - BASCULE.de)));
  const b: Cam = { ...S01_B, pos: add(S01_B.pos, [0, 1.2 * sat((f - BASCULE.a) / 60), -2.4 * sat((f - BASCULE.a) / 60)]) };
  return vit(mixCam(S01_A(f), b, u), f, 1, 's01');
}

// ———————————————————————————— S02 ————————————————————————————
/** la ligne « 2 M » sur « 2 mètres », le labyrinthe qui s'éclaire sur « labyrinthe » */
export const LIGNE = { debut: motDe('L02', '2') - 2, fin: motDe('L02', 'mètres') + 6, sortie: motDe('L02', 'labyrinthe') - 4 };
export const LABYRINTHE = motDe('L02', 'labyrinthe');
/** hauteur de la caméra : lente tant que la ligne est là, puis plongée vers le centre */
function hauteurS02(f: number): number {
  const a = S2.from, b = LIGNE.sortie, c = S2.to;
  if (f < b) return lerp(64, 52, E.inOut(sat((f - a) / (b - a))));
  return lerp(52, 17, E.inOut(sat((f - b) / (c - b))));
}
export function camS02(f: number): Cam {
  const h = hauteurS02(f);
  // centre du cercle à y ≈ 830 : la cible glisse vers +Z (bas de l'écran) en proportion de la hauteur
  const dz = 0.056 * h;
  const a = ((-4 + 9 * sat((f - S2.from) / (S2.to - S2.from))) * Math.PI) / 180; // lente rotation
  const n = 0.3 * noise('s02x', f / 50), m = 0.3 * noise('s02z', f / 57);
  return { pos: [n, h, dz + m + 0.01], target: [n * 0.6, 0, dz + m * 0.6], fov: 45, up: [Math.sin(a), 0, -Math.cos(a)] };
}
/** extrémités du diamètre mesuré (monde), sur les crêtes du bord */
export const DIAMETRE: [V3, V3] = [[-10, 0.45, 0], [10, 0.45, 0]];

// ———————————————————————————— S03 ————————————————————————————
export const AUTRE = [motDe('L03', 'autre'), motDe('L03', 'autre', 1)];
export const PENDANT = motDe('L03', 'pendant');
export const PERSONNE = motDe('L03', 'personne');
/** tampons 1995 → 2010 pendant « Pendant 15 ans » (image du CLAQUEMENT) */
export const TAMPONS = [PENDANT, PENDANT + 8, PENDANT + 16, PENDANT + 24];
/** le plongeur A s'arrête et se gratte le masque : la main gratte sur « personne » */
export const GRATTE = PERSONNE - GRATTE_MASQUE_CLES.gratte;
export const ARRET = GRATTE - 2;
/** vitesse de nage dans le monde (unités/image) */
export const V_NAGE = NAGE_VITESSE * 10;
/** les nageurs : départ (centre du corps) à S3.from, cap −Z */
export const NAGEURS = [
  { x: 9, y: 10, z: 8 },
  { x: -7, y: 12.5, z: 2 },
];
/** position monde du nageur i (A s'arrête à ARRET, avec un freinage) */
export function posNageur(i: 0 | 1, f: number): V3 {
  const n = NAGEURS[i];
  const l = f - S3.from;
  let d = V_NAGE * l;
  if (i === 0) {
    const la = ARRET - S3.from;
    d = l < la ? V_NAGE * l : V_NAGE * la + V_NAGE * 10 * (1 - Math.exp(-(l - la) / 10));
  }
  const houle = 0.5 * Math.sin((f - S3.from) / 13 + i * 2);
  return [n.x + 0.4 * Math.sin(l / 31 + i) - (i === 1 ? 0.29 * d : 0), n.y + houle, n.z - d];
}
/** cap du plongeur A : il se retourne vers la caméra (3/4) en s'arrêtant */
export const CAP_A = (f: number) => lerp(180, 380, E.inOut(sat((f - ARRET + 2) / 18)));
const A_STOP = posNageur(0, ARRET + 40);
/** milieu de la cordée (la caméra la suit, en arrière et au-dessus) */
const cordee = (f: number): V3 => [1, 11, 5 - V_NAGE * (f - S3.from)];
type Cle = { f: number; o: V3; t: V3; fov: number };
const SUIVI: Cle[] = [
  { f: S3.from, o: [12, 44, 92], t: [3, 0, -6], fov: 50 },
  { f: AUTRE[0] + 4, o: [10, 46, 92], t: [9, 0, -22], fov: 50 },
  { f: AUTRE[1] + 4, o: [5, 50, 94], t: [-4, 0, -46], fov: 50 },
  { f: PENDANT + 4, o: [4, 51, 95], t: [-5, 0, -48], fov: 50 },
];
const GROS: Cam = { pos: [A_STOP[0] + 17, A_STOP[1] + 2, A_STOP[2] + 90], target: [A_STOP[0], A_STOP[1] - 3.5, A_STOP[2]], fov: 36 };
const GROS_FIN: Cam = { ...GROS, pos: [A_STOP[0] + 15, A_STOP[1] + 1.5, A_STOP[2] + 82] };
export function camS03(f: number): Cam {
  let c: Cam;
  const k3 = SUIVI[SUIVI.length - 1];
  if (f < k3.f) {
    let i = 0;
    while (i + 2 < SUIVI.length && f >= SUIVI[i + 1].f) i++;
    const a = SUIVI[i], b = SUIVI[i + 1];
    const u = E.inOut(sat((f - a.f) / (b.f - a.f)));
    const m = cordee(f);
    const o: V3 = [lerp(a.o[0], b.o[0], u), lerp(a.o[1], b.o[1], u), lerp(a.o[2], b.o[2], u)];
    c = { pos: add(m, o), target: [lerp(a.t[0], b.t[0], u), lerp(a.t[1], b.t[1], u), lerp(a.t[2], b.t[2], u)], fov: 50 };
  } else if (f < ARRET + 8) {
    const m = cordee(k3.f);
    c = mixCam({ pos: add(m, k3.o), target: k3.t, fov: k3.fov }, GROS, E.inOut(sat((f - k3.f) / (ARRET + 8 - k3.f))));
  } else c = mixCam(GROS, GROS_FIN, sat((f - ARRET - 8) / (S3.to - ARRET - 8)));
  return vit(c, f, 1, 's03');
}
