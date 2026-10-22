import * as THREE from 'three';
import { GOLDEN_HOUR, Look } from './Stage';
import { EAU_DEFAUT, EauStyle } from './matieres';
import type { V3 } from './camera';

// Ambiances prêtes à l'emploi (saisons, nuit, espace, sous l'eau) + mélange de deux ambiances.
// Un Look règle la lumière, le ciel, la brume, l'étalonnage ET les matières du monde :
//   neige (dessus des blocs), glace (gel du lac depuis les rives), feuillage des trembles,
//   étoiles, couleurs de l'eau. Le même monde (la même grille) change donc de saison sans
//   reconstruire le maillage : <Stage look={cycleSaisons(u)}> fait défiler l'année.

const rad = (d: number) => (d * Math.PI) / 180;
/** Direction vers le soleil à partir de l'azimut (0 = vers +Z, 90 = vers +X) et de la hauteur (degrés). */
export function soleil(azimut: number, hauteur: number): V3 {
  return [Math.cos(rad(hauteur)) * Math.sin(rad(azimut)), Math.sin(rad(hauteur)), Math.cos(rad(hauteur)) * Math.cos(rad(azimut))];
}

/** Automne boréal, heure dorée (le look du test castor) : trembles dorés, eau sarcelle. */
export const AUTOMNE: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(100, 17),
  sunColor: '#ffc27a',
  sunIntensity: 2.7,
  skyLight: '#8fb4f0',
  groundLight: '#4a3a28',
  hemiIntensity: 0.5,
  horizon: '#ffc884',
  zenith: '#8ea6d6',
  fog: '#e6c38f',
  fogNear: 70,
  fogFar: 520,
  exposure: 0.92,
  bloom: 0.45,
  vignette: 0.42,
  saturation: 0.14,
  contrast: 0.08,
  feuillage: 1,
  neige: 0,
  glace: 0,
  etoiles: 0,
};

/** Hiver : soleil très bas et pâle, neige partout, lac gelé, ciel rose-bleu, ombres bleues. */
export const HIVER: Look = {
  ...AUTOMNE,
  sunDir: soleil(110, 11),
  sunColor: '#ffd9b0',
  sunIntensity: 2.3,
  skyLight: '#a8c2ec',
  groundLight: '#b9c6d6',
  hemiIntensity: 0.62,
  horizon: '#f3d3c4',
  zenith: '#7f9fd0',
  fog: '#dfe4ee',
  fogNear: 60,
  fogFar: 460,
  exposure: 0.86,
  bloom: 0.5,
  vignette: 0.4,
  saturation: -0.06,
  contrast: 0.07,
  feuillage: 2,
  neige: 1,
  glace: 1,
  eau: { peu: '#6fa9b8', profond: '#1a3552', lisiere: '#3c4650' },
};

/** Printemps : soleil plus haut, lumière fraîche, feuillage vert tendre, eau de fonte verte. */
export const PRINTEMPS: Look = {
  ...AUTOMNE,
  sunDir: soleil(120, 32),
  sunColor: '#fff0d6',
  sunIntensity: 2.6,
  skyLight: '#9cc6f5',
  groundLight: '#4a5a32',
  hemiIntensity: 0.6,
  horizon: '#d6ebf5',
  zenith: '#5d9be0',
  fog: '#cfe2ea',
  fogNear: 90,
  fogFar: 640,
  exposure: 0.95,
  bloom: 0.35,
  vignette: 0.38,
  saturation: 0.18,
  contrast: 0.07,
  feuillage: 0,
  neige: 0,
  glace: 0,
  eau: { peu: '#5aab98', profond: '#123a48', lisiere: '#25361f' },
};

/** Été : soleil haut et blanc, ciel bleu profond, couleurs franches. */
export const ETE: Look = {
  ...AUTOMNE,
  sunDir: soleil(135, 52),
  sunColor: '#fff4e2',
  sunIntensity: 3.0,
  skyLight: '#9cc8ff',
  groundLight: '#4f5a35',
  hemiIntensity: 0.55,
  horizon: '#c4e2f6',
  zenith: '#3f86de',
  fog: '#cbe2f0',
  fogNear: 110,
  fogFar: 820,
  exposure: 0.92,
  bloom: 0.3,
  vignette: 0.36,
  saturation: 0.2,
  contrast: 0.1,
  feuillage: 0,
  neige: 0,
  glace: 0,
  eau: { peu: '#45b0a8', profond: '#0b2c4a' },
};

/** Nuit de pleine lune : lumière bleue froide, étoiles, eau noire qui scintille sous la lune. */
export const NUIT: Look = {
  ...AUTOMNE,
  sunDir: soleil(140, 34),
  sunColor: '#9fb8ff',
  sunIntensity: 0.6,
  skyLight: '#3b5182',
  groundLight: '#12161f',
  hemiIntensity: 0.38,
  horizon: '#1f2d4c',
  zenith: '#050a18',
  fog: '#18223b',
  fogNear: 40,
  fogFar: 380,
  exposure: 1.15,
  bloom: 0.6,
  vignette: 0.5,
  saturation: -0.12,
  contrast: 0.06,
  etoiles: 0.85,
  eau: { peu: '#26525a', profond: '#040c18', lisiere: '#05080c', ecumeForce: 0.4, scintille: 0.7 },
};

/** Espace : ciel noir étoilé, soleil blanc et dur, pas de brume. */
export const ESPACE: Look = {
  ...AUTOMNE,
  sunDir: soleil(115, 24),
  sunColor: '#fff6ea',
  sunIntensity: 3.2,
  skyLight: '#2a3550',
  groundLight: '#000000',
  hemiIntensity: 0.16,
  horizon: '#000000',
  zenith: '#000000',
  fog: '#000000',
  fogNear: 6000,
  fogFar: 9000,
  exposure: 1.0,
  bloom: 0.5,
  vignette: 0.5,
  saturation: 0.05,
  contrast: 0.1,
  etoiles: 1,
  eau: { lisiere: '#000000', rive: 0.4 },
};

/** Sous l'eau : brume sarcelle très proche, lumière qui tombe d'en haut. */
export const SOUS_L_EAU: Look = {
  ...AUTOMNE,
  sunDir: soleil(100, 72),
  sunColor: '#c6f0e4',
  sunIntensity: 1.7,
  skyLight: '#79c8c4',
  groundLight: '#173434',
  hemiIntensity: 0.85,
  horizon: '#2c7a82',
  zenith: '#7cc8c4',
  fog: '#235f68',
  fogNear: 1.5,
  fogFar: 42,
  exposure: 1.0,
  bloom: 0.45,
  vignette: 0.55,
  saturation: 0.05,
  contrast: 0.05,
  eau: { peu: '#3d8f8c', profond: '#123c48', alphaPeu: 0.35, alphaProfond: 0.7, reflet: 0.25, rive: 0 },
};

// ——— Mélange ———
const ca = new THREE.Color();
const cb = new THREE.Color();
/** Mélange de deux couleurs '#rrggbb' (en lumière linéaire : pas de passage par le gris). */
export function mixCouleur(a: string, b: string, t: number): string {
  ca.set(a);
  cb.set(b);
  return '#' + ca.lerp(cb, t).getHexString();
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function mixEau(a: Partial<EauStyle> | undefined, b: Partial<EauStyle> | undefined, t: number): Partial<EauStyle> | undefined {
  if (!a && !b) return undefined;
  const A: EauStyle = { ...EAU_DEFAUT, ...(a ?? {}) };
  const Bv: EauStyle = { ...EAU_DEFAUT, ...(b ?? {}) };
  const out = {} as Record<keyof EauStyle, string | number>;
  for (const k of Object.keys(EAU_DEFAUT) as (keyof EauStyle)[]) {
    const va = A[k], vb = Bv[k];
    out[k] = typeof va === 'string' ? mixCouleur(va, vb as string, t) : lerp(va, vb as number, t);
  }
  return out as EauStyle;
}

/**
 * Ambiance intermédiaire entre a (t = 0) et b (t = 1) : couleurs mélangées en linéaire, direction du
 * soleil interpolée puis normalisée, nombres (dont neige, glace, feuillage, étoiles) interpolés.
 * Renvoie exactement a ou b aux extrémités (même référence : l'éclairage d'ambiance n'est pas recalculé).
 */
export function mixLook(a: Look, b: Look, t: number): Look {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const sd: V3 = [lerp(a.sunDir[0], b.sunDir[0], t), lerp(a.sunDir[1], b.sunDir[1], t), lerp(a.sunDir[2], b.sunDir[2], t)];
  return {
    sunDir: sd,
    sunColor: mixCouleur(a.sunColor, b.sunColor, t),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    skyLight: mixCouleur(a.skyLight, b.skyLight, t),
    groundLight: mixCouleur(a.groundLight, b.groundLight, t),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    horizon: mixCouleur(a.horizon, b.horizon, t),
    zenith: mixCouleur(a.zenith, b.zenith, t),
    fog: mixCouleur(a.fog, b.fog, t),
    fogNear: lerp(a.fogNear, b.fogNear, t),
    fogFar: lerp(a.fogFar, b.fogFar, t),
    exposure: lerp(a.exposure, b.exposure, t),
    bloom: lerp(a.bloom, b.bloom, t),
    vignette: lerp(a.vignette, b.vignette, t),
    saturation: lerp(a.saturation, b.saturation, t),
    contrast: lerp(a.contrast, b.contrast, t),
    etoiles: lerp(a.etoiles ?? 0, b.etoiles ?? 0, t),
    neige: lerp(a.neige ?? 0, b.neige ?? 0, t),
    glace: lerp(a.glace ?? 0, b.glace ?? 0, t),
    feuillage: lerp(a.feuillage ?? 1, b.feuillage ?? 1, t),
    eau: mixEau(a.eau, b.eau, t),
    // la clé n'existe que si l'un des deux looks a une bande de brume (les autres looks restent inchangés)
    ...(a.brumeCiel || b.brumeCiel ? { brumeCiel: lerp(a.brumeCiel ?? 0, b.brumeCiel ?? 0, t) } : {}),
  };
}

/** L'année dans l'ordre : hiver → printemps → été → automne → (hiver). */
export const ANNEE: Look[] = [HIVER, PRINTEMPS, ETE, AUTOMNE];

/**
 * Ambiance au moment u de l'année (u = 0 : plein hiver, 0,25 : printemps, 0,5 : été, 0,75 : automne,
 * 1 : de nouveau l'hiver ; u peut dépasser 1 pour enchaîner les années).
 * Chaque saison est tenue un moment (`tenue`, fraction de son quart d'année), puis glisse vers la suivante :
 * la neige fond, la glace recule vers le large, les trembles verdissent, puis dorent, puis se dénudent.
 */
export function cycleSaisons(u: number, tenue = 0.35): Look {
  const x = (((u % 1) + 1) % 1) * ANNEE.length;
  const i = Math.floor(x);
  const f = x - i;
  const t = f <= tenue ? 0 : (f - tenue) / (1 - tenue);
  const s = t * t * (3 - 2 * t);
  return mixLook(ANNEE[i], ANNEE[(i + 1) % ANNEE.length], s);
}

// ——— Désert (plateau de Gizeh) : soleil toujours bas, brume de sable dorée, roche claire ———
// Convention de la vidéo « pyramide » : +X = est, +Z = sud (le nord est vers −Z). Le soleil passe au SUD :
// azimut 0 = plein sud (+Z), 90 = est (+X), −90 = ouest. Le matin il est à l'est, le soir à l'ouest ; les ombres
// tombent donc vers le nord (derrière la pyramide vue du sud) et tournent de l'ouest (matin) vers l'est (soir).
//
// Les quatre looks sont quatre instants d'UNE MÊME course du soleil (soleilDesert) : l'accéléré journeeDesert(u)
// passe exactement par chacun d'eux, sans à-coup. Réglages pensés pour la pierre claire, mesurés sur le banc d'essai
// (pyramide/tests/TestKit.tsx) :
//  - beaucoup de soleil, peu de lumière d'ambiance (hemiIntensity 0,36 à 0,5) et une exposition basse (0,76 à 0,82) :
//    une face au soleil et une face à l'ombre se détachent franchement, le parement blanc cassé en plein soleil
//    plafonne vers 230 / 255 et garde son grain, les faces à l'ombre restent vers 130-150 (jamais bouchées) ;
//  - le soleil est doré mais peu saturé : après les tons « film », la pierre claire reste crème et le calcaire beige
//    reste beige (un soleil blanc donne du gris, un soleil orange donne du moutarde) ;
//  - le ciel est franc (horizon bleu pâle → zénith bleu) et la brume de sable est une BANDE dorée collée à l'horizon
//    (brumeCiel), de la couleur de la brume de distance (fog) : le lointain se fond dans le doré, sans voile laiteux ;
//  - le sol clair renvoie du chaud vers les faces à l'ombre (reflets d'ambiance) : elles ne virent pas au bleu acier ;
//    seules les ombres portées au sol sont légèrement bleutées (lumière du ciel).
// La brume de distance (fogNear / fogFar) convient à un sujet situé entre 5 et 150 blocs ; pour un grand recul,
// la recaler avec brumeDesert(look, distance du sujet).
const DESERT_BASE: Look = { ...GOLDEN_HOUR, feuillage: 1, neige: 0, glace: 0, etoiles: 0 };

/** Instants (u) des quatre looks sur la course du soleil : aube, matinée, soir, crépuscule. */
export const U_DESERT = { aube: 0, jour: 0.192, soir: 0.89, crepuscule: 1 } as const;

/**
 * Direction du soleil du désert à l'instant u de la journée (0 = aube à l'est-sud-est, 1 = crépuscule à l'ouest).
 * L'azimut tourne à vitesse constante (64° → −82°, en passant par le sud) ; la hauteur suit une arche basse
 * (12° à l'aube, 31° au plus haut vers le sud, 5° au crépuscule) : le soleil n'est jamais haut.
 */
export function soleilDesert(u: number): V3 {
  const t = Math.min(1, Math.max(0, u));
  return soleil(64 - 146 * t, 12 + 82.45 * t - 89.45 * t * t);
}

/** Aube sur le plateau : soleil rasant à l'est-sud-est (azimut 64°, hauteur 12°), brume dorée, ombres longues et bleutées. */
export const DESERT_AUBE: Look = {
  ...DESERT_BASE,
  sunDir: soleilDesert(U_DESERT.aube),
  sunColor: '#ffd6a6',
  sunIntensity: 4.0,
  skyLight: '#ccd6ea',
  groundLight: '#d6b384',
  hemiIntensity: 0.38,
  horizon: '#d3dbea',
  zenith: '#4f86d8',
  fog: '#f1cf9b',
  fogNear: 25,
  fogFar: 650,
  brumeCiel: 0.085,
  exposure: 0.82,
  bloom: 0.3,
  vignette: 0.36,
  saturation: 0.12,
  contrast: 0.13,
};

/** Matinée dorée : soleil encore bas au sud-est (azimut 36°, hauteur 25°), ciel bleu franc, roche lumineuse. */
export const DESERT_JOUR: Look = {
  ...DESERT_BASE,
  sunDir: soleilDesert(U_DESERT.jour),
  sunColor: '#ffe8c6',
  sunIntensity: 3.9,
  skyLight: '#d0d8e8',
  groundLight: '#d9b888',
  hemiIntensity: 0.36,
  horizon: '#c6d9ee',
  zenith: '#2f74d6',
  fog: '#ecd9b4',
  fogNear: 40,
  fogFar: 900,
  brumeCiel: 0.05,
  exposure: 0.76,
  bloom: 0.26,
  vignette: 0.36,
  saturation: 0.14,
  contrast: 0.14,
};

/** Soir doré : soleil bas à l'ouest-sud-ouest (azimut −66°, hauteur 14°), lumière ambrée, ombres très longues. */
export const DESERT_SOIR: Look = {
  ...DESERT_BASE,
  sunDir: soleilDesert(U_DESERT.soir),
  sunColor: '#ffd3a6',
  sunIntensity: 3.9,
  skyLight: '#c6cce6',
  groundLight: '#cba274',
  hemiIntensity: 0.38,
  horizon: '#cfd3e8',
  zenith: '#4169c6',
  fog: '#efbf8a',
  fogNear: 25,
  fogFar: 650,
  brumeCiel: 0.09,
  exposure: 0.82,
  bloom: 0.34,
  vignette: 0.4,
  saturation: 0.1,
  contrast: 0.13,
};

/** Crépuscule rosé (un seul passage dans l'accéléré) : soleil sur l'horizon ouest (azimut −82°, hauteur 5°), ciel mauve. */
export const DESERT_CREPUSCULE: Look = {
  ...DESERT_BASE,
  sunDir: soleilDesert(U_DESERT.crepuscule),
  sunColor: '#ffb296',
  sunIntensity: 2.7,
  skyLight: '#b8b0da',
  groundLight: '#a88474',
  hemiIntensity: 0.5,
  horizon: '#e4b8b4',
  zenith: '#434c9a',
  fog: '#dea69a',
  fogNear: 20,
  fogFar: 550,
  brumeCiel: 0.11,
  exposure: 0.98,
  bloom: 0.42,
  vignette: 0.44,
  saturation: 0.06,
  contrast: 0.1,
  etoiles: 0.1,
};

const CLES_DESERT: [number, Look][] = [
  [U_DESERT.aube, DESERT_AUBE],
  [U_DESERT.jour, DESERT_JOUR],
  [U_DESERT.soir, DESERT_SOIR],
  [U_DESERT.crepuscule, DESERT_CREPUSCULE],
];

/**
 * Une journée du désert en accéléré : u = 0 (DESERT_AUBE) → 0,192 (DESERT_JOUR) → 0,89 (DESERT_SOIR) → 1
 * (DESERT_CREPUSCULE). Les couleurs sont fondues par mixLook entre les deux looks voisins, et le soleil suit
 * soleilDesert(u) : sa course est régulière (pas de ralenti ni d'à-coup au passage d'un look), les ombres tournent
 * comme l'aiguille d'un cadran solaire. Aux quatre instants ci-dessus, renvoie exactement le look (même référence).
 * u est borné à [0, 1] : un seul passage, pas de nuit (à l'appelant de ne pas boucler : pas de stroboscope).
 */
export function journeeDesert(u: number): Look {
  const t = Math.min(1, Math.max(0, u));
  for (let i = 1; i < CLES_DESERT.length; i++) {
    const [u1, b] = CLES_DESERT[i];
    if (t > u1) continue;
    const [u0, a] = CLES_DESERT[i - 1];
    const k = (t - u0) / (u1 - u0);
    if (k <= 0) return a;
    if (k >= 1) return b;
    return { ...mixLook(a, b, k), sunDir: soleilDesert(t) };
  }
  return DESERT_CREPUSCULE;
}

/**
 * Recale la brume d'un look sur la distance du sujet (les valeurs par défaut des looks conviennent à un sujet situé
 * entre 5 et 150 blocs ; au-delà, la pyramide se noierait). `voile` = part de brume posée SUR le sujet (0,15 = à peine,
 * 0,3 = lointain doré) ; la brume commence à `debut` × distance : tout ce qui est plus près reste net et contrasté.
 * Renvoie un nouveau look : pour un look fixe, l'appeler une fois au niveau du module ; avec journeeDesert(u),
 * écrire brumeDesert(journeeDesert(u), distance) à chaque image (c'est sans coût).
 */
export function brumeDesert(look: Look, distance: number, voile = 0.2, debut = 0.3): Look {
  const near = distance * debut;
  return { ...look, fogNear: near, fogFar: near + (distance - near) / Math.max(0.02, voile) };
}
