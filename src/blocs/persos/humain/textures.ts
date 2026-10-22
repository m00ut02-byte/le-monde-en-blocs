import * as THREE from 'three';
import { hex, pixelTexture, rnd } from '../../kit/textures';
import { estTenueMcCurdy, fondMcCurdy, palMcCurdy, PAL_MCCURDY } from './mccurdyTextures';
import type { TenueMcCurdy } from './mccurdyTextures';
import { estTenueChicago, fondChicago, palChicago, PAL_CHICAGO } from './chicagoTextures';
import type { TenueChicago } from './chicagoTextures';
import { estTenuePlongee, fondPlongee, palPlongee, PAL_PLONGEE } from './plongeurTextures';
import type { TenuePlongee } from './plongeurTextures';
import { estTenueHoover, fondHoover, palHoover, PAL_HOOVER } from './hooverTextures';
import type { TenueHoover } from './hooverTextures';
import { estTenueChaloupe, fondChaloupe, palChaloupe, PAL_CHALOUPE, traitsChaloupe } from './chaloupeTextures';
import type { TenueChaloupe } from './chaloupeTextures';
import { PAL_TERMITES } from './termitesTextures';
import type { TenueTermites } from './termitesTextures';

// Textures pixel de l'humain (dessinées en code, mises en cache : une texture par clé).
// Densité commune : 1 pixel ≈ 0,04 bloc (tête cubique de 0,64 = 16 × 16 pixels).

export type Tenue = 'chercheur' | 'explorateur' | 'ouvrier' | 'garde' | 'habitant' | 'acheteur' | 'gentleman' | 'ouvrierChantier' | 'voyageur' | TenueMcCurdy | TenueChicago | TenuePlongee | TenueHoover | TenueChaloupe | TenueTermites;
// Vidéo 7 (Elmer McCurdy) : 'elmer', 'croqueMort', 'forain', 'technicien', 'legiste', 'curieux', 'curieuse', 'spectateur' ;
// habits et visages dans humain/mccurdyTextures.ts, notice : notices/persos-mccurdy.md.
// Vidéo 5 (le pont de Londres) : 'acheteur' (homme d'affaires américain de 1968), 'gentleman' (Londonien au chapeau melon),
// 'ouvrierChantier' (casque, salopette). Leurs habits sont dans humain/pontTextures.ts ; notice : notices/humains-pont.md.
// 'garde' : garde du service de la faune de l'Idaho, 1948 (chemise kaki, cravate sombre, insigne, pantalon vert sombre,
// bottes de cuir, feutre à larges bords). 'habitant' : civil des années 1940 (chemise claire, bretelles, pantalon de
// laine brun, casquette plate, moustache grise). Voir notices/garde.md.
/**
 * Clé de texture : une tenue, ou un ouvrier avec sa variante `ouvrier:<carnation 0..3>:<coupe 0..2>`
 * (voir physiqueOuvrier : une équipe n'est pas faite de clones).
 */
export type TenueTex = Tenue | `ouvrier:${number}:${number}` | `ouvrierChantier:${number}` | `${TenueMcCurdy}:${string}` | `${TenueChicago}:${string}` | `${TenuePlongee}:${string}` | `${TenueHoover}:${string}` | `${TenueChaloupe}:${string}`;
// (comparaison exacte : 'ouvrierChantier' commence aussi par « ouvrier » mais n'est pas l'ouvrier égyptien)
export const estOuvrier = (t: TenueTex) => t === 'ouvrier' || t.startsWith('ouvrier:');
/** [carnation, coupe] d'une clé d'ouvrier. */
export const varianteOuvrier = (t: TenueTex): [number, number] => {
  const m = t.split(':');
  return [(Number(m[1] ?? 0) || 0) % 4, (Number(m[2] ?? 0) || 0) % 3];
};

const cache = new Map<string, THREE.Texture>();
const memo = <T extends THREE.Texture>(key: string, make: () => T): T => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t as T;
};
const pick = (list: string[], t: number) => list[Math.min(list.length - 1, Math.floor(t * list.length))];

type Pal = {
  peau: string[];
  peauOmbre: string;
  peauClair: string;
  joues: string;
  cheveux: string[];
  sourcil: string;
  iris: string;
  barbe: string[] | null;
};
export const PAL: Record<Tenue, Pal> = {
  ...PAL_MCCURDY,
  ...PAL_CHICAGO,
  ...PAL_PLONGEE,
  ...PAL_HOOVER,
  ...PAL_CHALOUPE,
  ...PAL_TERMITES,
  chercheur: {
    peau: ['#ecbc96', '#e6b48d', '#efc39f'],
    peauOmbre: '#cf9574',
    peauClair: '#f4ceaa',
    joues: '#e98a7c',
    cheveux: ['#4a3426', '#55402f', '#3f2c20', '#5e4836'],
    sourcil: '#2e1f16',
    iris: '#3b6ea8',
    barbe: null,
  },
  explorateur: {
    peau: ['#dca47c', '#d69c74', '#e1ad86'],
    peauOmbre: '#bd8361',
    peauClair: '#e9b993',
    joues: '#dc7a68',
    cheveux: ['#a5552b', '#b56330', '#8f4623', '#bf6e38'],
    sourcil: '#6a2e14',
    iris: '#4d7a37',
    barbe: ['#9a4c26', '#a85a2c', '#87411f', '#b2622f'],
  },
  // ouvrier égyptien : carnation n° 0 (les autres sont dans PEAUX_OUVRIER)
  ouvrier: {
    peau: ['#7c5842', '#76533e', '#825d47'],
    peauOmbre: '#5f4030',
    peauClair: '#93694f',
    joues: '#a05540',
    cheveux: ['#1c1714', '#231c18', '#15110f', '#2a221d'],
    sourcil: '#120e0c',
    iris: '#5a371f',
    barbe: null,
  },
  // garde de 1948 : jeune, blond-roux, taches de rousseur, yeux bleus (le faire-valoir sympathique)
  garde: {
    peau: ['#efc09d', '#e9b894', '#f2c7a5'],
    peauOmbre: '#d19b79',
    peauClair: '#f7d3b2',
    joues: '#ee9281',
    cheveux: ['#b8884a', '#c39558', '#a87b42', '#cca162'],
    sourcil: '#7c5528',
    iris: '#4f86b8',
    barbe: null,
  },
  // habitant de McCall : plus âgé, cheveux et moustache gris
  habitant: {
    peau: ['#e4b18d', '#deaa85', '#e8b995'],
    peauOmbre: '#c58f6d',
    peauClair: '#f0c6a2',
    joues: '#e08672',
    cheveux: ['#9c9b96', '#a9a8a2', '#8e8d88', '#b5b4ad'],
    sourcil: '#62615c',
    iris: '#5b4734',
    barbe: null,
  },
  // voyageur (vidéo 6) : jeune casse-cou, peau claire et chaude, mèche châtain, grands yeux noisette
  voyageur: {
    peau: ['#f0be96', '#eab68d', '#f3c6a0'],
    peauOmbre: '#d0977a',
    peauClair: '#f8d2b0',
    joues: '#ee8d7a',
    cheveux: ['#7a4a26', '#85532c', '#6d4020', '#8f5c33'],
    sourcil: '#4a2a14',
    iris: '#4d7a37',
    barbe: null,
  },
  // acheteur (vidéo 5) : Américain hâlé, tempes argentées, gros sourcils, yeux bleus
  acheteur: {
    peau: ['#e5ab80', '#dfa478', '#e9b38a'],
    peauOmbre: '#c28560',
    peauClair: '#f0c097',
    joues: '#e27e68',
    cheveux: ['#8f8676', '#9b9282', '#847b6c', '#a59c8c'],
    sourcil: '#3f3226',
    iris: '#3f7fb5',
    barbe: null,
  },
  // gentleman : Londonien pâle, cheveux et moustache sombres
  gentleman: {
    peau: ['#f2c6a6', '#ecbe9d', '#f5cdb0'],
    peauOmbre: '#d09f80',
    peauClair: '#f9d8be',
    joues: '#ec9a8c',
    cheveux: ['#2b2622', '#332d28', '#241f1c', '#3a332d'],
    sourcil: '#1d1815',
    iris: '#55606b',
    barbe: null,
  },
  // ouvrier de chantier : variante n° 0 (les autres sont dans PEAUX_CHANTIER)
  ouvrierChantier: {
    peau: ['#e0aa82', '#daa27a', '#e5b28c'],
    peauOmbre: '#bd8462',
    peauClair: '#ecbe98',
    joues: '#dc7f69',
    cheveux: ['#5a3f2a', '#644731', '#4f3724', '#6c4e37'],
    sourcil: '#33221a',
    iris: '#5b4734',
    barbe: null,
  },
};
/** Carnations de l'ouvrier de chantier (variantes 0..2 de la clé `ouvrierChantier:<v>`). */
export const PEAUX_CHANTIER: Pal[] = [
  PAL.ouvrierChantier,
  { ...PAL.ouvrierChantier, peau: ['#a5714c', '#9d6a46', '#ad7953'], peauOmbre: '#83573a', peauClair: '#bd8a62', joues: '#c4705a', cheveux: ['#1f1a17', '#27211d', '#191513', '#2d2621'], sourcil: '#15110f', iris: '#4a3120' },
  { ...PAL.ouvrierChantier, peau: ['#f0c3a2', '#eabb99', '#f3cbac'], peauOmbre: '#d09d7b', peauClair: '#f8d6ba', joues: '#ee9281', cheveux: ['#b8632d', '#c56f35', '#a85726', '#cf7b3e'], sourcil: '#7c3d18', iris: '#4d7a37' },
];
const estChantierTex = (t: TenueTex) => t === 'ouvrierChantier' || t.startsWith('ouvrierChantier:');
/** Carnations de l'ouvrier (brun cuivré, du plus doré au plus sombre), tirées de la graine. */
export const PEAUX_OUVRIER: Pal[] = [
  PAL.ouvrier,
  { ...PAL.ouvrier, peau: ['#684633', '#634230', '#6e4b37'], peauOmbre: '#4f3324', peauClair: '#7c5540', joues: '#8a4635' },
  { ...PAL.ouvrier, peau: ['#8e6a50', '#88644b', '#957055'], peauOmbre: '#70513c', peauClair: '#a47c5f', joues: '#b0654c' },
  { ...PAL.ouvrier, peau: ['#77503c', '#714b38', '#7e5641'], peauOmbre: '#5b3a2b', peauClair: '#8c6249', joues: '#994f3c' },
];
/** Palette d'une clé de texture. */
export const palDe = (t: TenueTex): Pal =>
  estTenueChaloupe(t) ? palChaloupe(t) : estTenueHoover(t) ? palHoover(t) : estTenuePlongee(t) ? palPlongee(t) : estTenueChicago(t) ? palChicago(t) : estTenueMcCurdy(t) ? palMcCurdy(t) : estOuvrier(t) ? PEAUX_OUVRIER[varianteOuvrier(t)[0]] : estChantierTex(t) ? PEAUX_CHANTIER[(Number(t.split(':')[1] ?? 0) || 0) % 3] : PAL[t as Tenue];
/** Lin blanc du pagne. */
export const LIN = { base: ['#ece5d2', '#e6dec9', '#f1ebdb'], pli: '#d2c9ae', ceinture: '#f7f3e7', ombre: '#b9af92' };

const C = {
  sclera: '#f8f4ec',
  pupil: '#1d1613',
  glint: '#ffffff',
  line: '#2a1a14',
  lip: '#6e2c24',
  mouthIn: '#8c2c2a',
  teeth: '#fbf7ef',
  tongue: '#e6727d',
};

export type ExprHumain =
  | 'neutre' | 'concentre' | 'plisse' | 'surpris' | 'emerveille' | 'content' | 'fier' | 'agace' | 'aie' | 'clin'
  // ajouts (ouvrier) : effort (dents serrées), joues gonflées, joue écrasée (côté gauche ou droit de l'image), regard droit et digne
  | 'effort' | 'gonfle' | 'ecraseG' | 'ecraseD' | 'digne'
  // ajouts (garde) : inquiet (sourcils en accent circonflexe), panique (yeux énormes), penaud (yeux mi-clos, rougit), idée (yeux écarquillés ravis)
  | 'inquiet' | 'panique' | 'penaud' | 'idee'
  // ajouts (vidéo 5) : ravi (yeux rieurs, toutes ses dents), sourire carnassier, essoufflé (langue pendante), perplexe (un sourcil
  // en l'air, l'autre froncé), flegme (paupières lourdes, un sourcil levé), joie débordante (yeux rieurs, grand rire)
  | 'ravi' | 'carnassier' | 'essouffle' | 'perplexe' | 'flegme' | 'joie'
  // ajouts (vidéo 11) : peur (yeux énormes, sueur froide), froid (nez rougi, lèvres bleues), supplication (yeux mouillés,
  // larmes), honte (rougeur, yeux mi-clos), résignation (cernes, bouche triste), détermination fermée (paupières lourdes,
  // sourcils bas, mâchoire serrée)
  | 'peur' | 'froid' | 'supplie' | 'honte' | 'resigne' | 'determine';
export type BoucheHumain =
  | 'neutre' | 'sourire' | 'grandSourire' | 'O' | 'ouvert' | 'serre' | 'langue' | 'moue' | 'coin' | 'grimace'
  // ajouts (ouvrier) : cri (« hisse ! »), petite bouche pincée, bouche repoussée de côté, bouche cachée (il boit)
  | 'cri' | 'boude' | 'traversG' | 'traversD' | 'aucune'
  // ajout (garde) : petite bouche en vague (gêné, dépassé)
  | 'ondule'
  // ajouts (vidéo 5) : large sourire à deux rangées de dents, bouche qui halète langue pendante, grand rire
  | 'dents' | 'halete' | 'rire'
  // ajouts (vidéo 11) : bouche entrouverte qui tremble, bouche triste (coins tombants)
  | 'tremble' | 'triste';
/** Paupières : 0 ouvertes, 1 mi-closes, 2 fermées. */
export type Paupiere = 0 | 1 | 2;

/** Bouche par défaut de chaque expression. */
export const BOUCHE_EXPR: Record<ExprHumain, BoucheHumain> = {
  neutre: 'neutre',
  concentre: 'langue',
  plisse: 'moue',
  surpris: 'O',
  emerveille: 'grandSourire',
  content: 'sourire',
  fier: 'coin',
  agace: 'grimace',
  aie: 'serre',
  clin: 'sourire',
  effort: 'serre',
  gonfle: 'boude',
  ecraseG: 'traversG',
  ecraseD: 'traversD',
  digne: 'coin',
  inquiet: 'ondule',
  panique: 'cri',
  penaud: 'boude',
  idee: 'grandSourire',
  ravi: 'dents',
  carnassier: 'dents',
  essouffle: 'halete',
  perplexe: 'moue',
  flegme: 'boude',
  joie: 'rire',
  peur: 'tremble',
  froid: 'serre',
  supplie: 'ouvert',
  honte: 'boude',
  resigne: 'triste',
  determine: 'grimace',
};

// ——— Visage : 16 × 16, x = 0 à gauche de l'écran (côté −X du perso, sa main droite) ———
export const FACE = 16;
const EY = 5; // première rangée des yeux (yeux 4 × 5 : rangées 5..9)
const EYE_G = 3; // œil de gauche à l'écran : x 3..6
const EYE_D = 9; // œil de droite à l'écran : x 9..12

type Px = Map<number, string>;
const put = (m: Px, x: number, y: number, c: string) => {
  if (x >= 0 && y >= 0 && x < FACE && y < FACE) m.set(y * FACE + x, c);
};

type Oeil = 'ouvert' | 'mi' | 'plisse' | 'grand' | 'etoile' | 'heureux' | 'ferme' | 'serre' | 'fier';

function oeil(m: Px, ex: number, kind: Oeil, gx: number, gy: number, droite: boolean, pal: Pal) {
  const zone = (r0: number, r1: number, x0 = ex, x1 = ex + 3) => {
    for (let y = r0; y <= r1; y++) for (let x = x0; x <= x1; x++) put(m, x, y, C.sclera);
  };
  const paupiere = (rows: number) => {
    for (let y = EY; y < EY + rows; y++) for (let x = ex; x <= ex + 3; x++) put(m, x, y, pal.peauOmbre);
    for (let x = ex; x <= ex + 3; x++) put(m, x, EY + rows, C.line); // ligne de cils
  };
  // pupille 2 × h, reflet blanc en haut à gauche (côté extérieur), bas teinté de l'iris
  const pupille = (top: number, h: number) => {
    const px = ex + 1 + gx; // gx ∈ {-1, 0, 1}
    for (let y = top; y < top + h && y <= EY + 4; y++)
      for (let x = px; x < px + 2; x++) put(m, x, y, y === top + h - 1 && h >= 3 ? pal.iris : C.pupil);
    put(m, px, top, C.glint); // reflet du même côté pour les deux yeux (lumière en haut à gauche)
  };
  switch (kind) {
    case 'ouvert': {
      // œil 4 × 4 (rangées 5..8), pupille 2 × 3
      zone(EY, EY + 3);
      const top = gy > 0 ? EY : EY + 1;
      if (gy < 0) for (let x = ex; x <= ex + 3; x++) put(m, x, EY, pal.peauOmbre);
      pupille(top, 3);
      break;
    }
    case 'mi':
      zone(EY + 1, EY + 3);
      for (let x = ex; x <= ex + 3; x++) put(m, x, EY, C.line);
      pupille(EY + 1, 3);
      break;
    case 'plisse':
    case 'fier':
      zone(EY + 2, EY + 3);
      paupiere(1);
      pupille(EY + 2, 2);
      if (kind === 'plisse') for (let x = ex; x <= ex + 3; x++) put(m, x, EY + 4, pal.peauOmbre); // joue qui remonte
      break;
    case 'grand': {
      // yeux énormes (5 × 6), petite pupille 2 × 2 tournée vers le nez
      zone(EY - 1, EY + 4, ex - (droite ? 0 : 1), ex + 3 + (droite ? 1 : 0));
      const cx = ex + 1 + gx;
      for (let y = EY + 1; y <= EY + 2; y++) for (let x = cx; x < cx + 2; x++) put(m, x, y, C.pupil);
      put(m, cx, EY + 1, C.glint);
      break;
    }
    case 'etoile': {
      zone(EY - 1, EY + 3);
      const px = ex + (gx > 0 ? 1 : 0);
      for (let y = EY - 1; y <= EY + 3; y++) for (let x = px; x < px + 3; x++) put(m, x, y, y >= EY + 2 ? pal.iris : C.pupil);
      put(m, px, EY - 1, C.glint);
      put(m, px + 1, EY, C.glint);
      put(m, px + 2, EY + 2, C.glint);
      break;
    }
    case 'heureux':
      put(m, ex + 1, EY + 1, C.line);
      put(m, ex + 2, EY + 1, C.line);
      put(m, ex, EY + 2, C.line);
      put(m, ex + 3, EY + 2, C.line);
      put(m, ex, EY + 3, C.line);
      put(m, ex + 3, EY + 3, C.line);
      break;
    case 'ferme':
      for (let x = ex; x <= ex + 3; x++) put(m, x, EY + 2, C.line);
      put(m, droite ? ex + 3 : ex, EY + 1, C.line);
      break;
    case 'serre': {
      // « > <  » : yeux serrés très fort
      const s = droite ? -1 : 1;
      const x0 = droite ? ex + 3 : ex;
      put(m, x0, EY, C.line);
      put(m, x0 + s, EY + 1, C.line);
      put(m, x0 + 2 * s, EY + 1, C.line);
      put(m, x0 + 3 * s, EY + 2, C.line);
      put(m, x0 + s, EY + 2, C.line);
      put(m, x0, EY + 3, C.line);
      break;
    }
  }
}

type Sourcil = 'plat' | 'haut' | 'bas' | 'fache' | 'arc' | 'inquiet' | 'ferme';
function sourcil(m: Px, ex: number, kind: Sourcil, droite: boolean, pal: Pal) {
  // 5 pixels : de ex − 1 (côté extérieur gauche) à ex + 3, ou ex à ex + 4 pour l'œil de droite
  const x0 = droite ? ex : ex - 1;
  const inner = (i: number) => (droite ? x0 + i : x0 + 4 - i); // i = 0 → pixel le plus près du nez
  const c = pal.sourcil;
  switch (kind) {
    case 'plat':
      for (let i = 0; i < 5; i++) put(m, x0 + i, 3, c);
      break;
    case 'haut':
      for (let i = 0; i < 5; i++) put(m, x0 + i, 2, c);
      break;
    case 'bas':
      for (let i = 0; i < 5; i++) put(m, x0 + i, 4, c);
      break;
    case 'fache':
      put(m, inner(0), 4, c);
      put(m, inner(1), 4, c);
      put(m, inner(2), 3, c);
      put(m, inner(3), 3, c);
      put(m, inner(4), 2, c);
      break;
    case 'inquiet':
      put(m, inner(0), 2, c);
      put(m, inner(1), 2, c);
      put(m, inner(2), 3, c);
      put(m, inner(3), 3, c);
      put(m, inner(4), 3, c);
      break;
    case 'ferme': // froncement léger : décidé, sans colère
      put(m, inner(0), 4, c);
      put(m, inner(1), 4, c);
      for (let i = 2; i < 5; i++) put(m, inner(i), 3, c);
      break;
    case 'arc':
      put(m, x0, 3, c);
      for (let i = 1; i < 4; i++) put(m, x0 + i, 2, c);
      put(m, x0 + 4, 3, c);
      break;
  }
}

function bouche(m: Px, kind: BoucheHumain, levre = C.lip, clair?: string) {
  const L = levre;
  switch (kind) {
    case 'neutre':
      for (let x = 6; x <= 9; x++) put(m, x, 12, L);
      break;
    case 'sourire':
      put(m, 5, 11, L);
      put(m, 10, 11, L);
      for (let x = 6; x <= 9; x++) put(m, x, 12, L);
      // (ouvrier) liseré clair sous la lèvre : un sourire fermé, brun sur brun, ne se voyait pas
      if (clair) for (let x = 6; x <= 9; x++) put(m, x, 13, clair);
      break;
    case 'coin': // sourire en coin (fier)
      for (let x = 6; x <= 8; x++) put(m, x, 12, L);
      put(m, 9, 11, L);
      put(m, 10, 10, L);
      if (clair) for (let x = 6; x <= 9; x++) put(m, x, 13, clair);
      break;
    case 'grandSourire':
      put(m, 5, 11, L);
      put(m, 10, 11, L);
      for (let x = 6; x <= 9; x++) put(m, x, 11, C.teeth);
      put(m, 5, 12, L);
      put(m, 10, 12, L);
      for (let x = 6; x <= 9; x++) put(m, x, 12, C.mouthIn);
      put(m, 7, 12, C.tongue);
      put(m, 8, 12, C.tongue);
      for (let x = 6; x <= 9; x++) put(m, x, 13, L);
      break;
    case 'O':
      for (let x = 6; x <= 9; x++) put(m, x, 11, L);
      for (let y = 12; y <= 13; y++) {
        put(m, 6, y, L);
        put(m, 7, y, C.mouthIn);
        put(m, 8, y, C.mouthIn);
        put(m, 9, y, L);
      }
      for (let x = 6; x <= 9; x++) put(m, x, 14, L);
      break;
    case 'ouvert':
      for (let x = 6; x <= 9; x++) put(m, x, 11, L);
      put(m, 6, 12, L);
      put(m, 7, 12, C.mouthIn);
      put(m, 8, 12, C.mouthIn);
      put(m, 9, 12, L);
      put(m, 7, 13, L);
      put(m, 8, 13, L);
      break;
    case 'serre':
      for (let x = 5; x <= 10; x++) put(m, x, 12, L);
      for (let x = 6; x <= 9; x++) put(m, x, 11, x % 2 ? C.teeth : L);
      break;
    case 'langue':
      for (let x = 6; x <= 9; x++) put(m, x, 12, L);
      put(m, 9, 13, C.tongue);
      put(m, 10, 13, C.tongue);
      break;
    case 'moue':
      for (let x = 7; x <= 9; x++) put(m, x, 12, L);
      put(m, 6, 13, L);
      break;
    case 'grimace':
      for (let x = 6; x <= 9; x++) put(m, x, 12, L);
      put(m, 5, 13, L);
      put(m, 10, 13, L);
      break;
    case 'cri': // grande bouche ouverte : dents en haut, langue au fond
      for (let x = 5; x <= 10; x++) put(m, x, 10, L);
      for (let y = 11; y <= 13; y++) {
        put(m, 5, y, L);
        put(m, 10, y, L);
        for (let x = 6; x <= 9; x++) put(m, x, y, y === 11 ? C.teeth : C.mouthIn);
      }
      put(m, 7, 13, C.tongue);
      put(m, 8, 13, C.tongue);
      for (let x = 6; x <= 9; x++) put(m, x, 14, L);
      break;
    case 'boude': // petite bouche pincée (joues gonflées)
      put(m, 7, 12, L);
      put(m, 8, 12, L);
      break;
    case 'traversG':
    case 'traversD': {
      // bouche en cul-de-poule repoussée vers la joue écrasée
      const x0 = kind === 'traversG' ? 3 : 10;
      for (let x = x0; x <= x0 + 2; x++) {
        put(m, x, 11, L);
        put(m, x, 13, L);
      }
      put(m, x0, 12, L);
      put(m, x0 + 1, 12, C.mouthIn);
      put(m, x0 + 2, 12, L);
      break;
    }
    case 'ondule': // petite vague : gêné, pas rassuré
      // une marche : un coin de bouche plus haut que l'autre (sourire de travers, mal assuré)
      for (let x = 5; x <= 7; x++) put(m, x, 12, L);
      for (let x = 7; x <= 10; x++) put(m, x, 11, L);
      break;
    case 'dents': // large sourire satisfait : deux rangées de dents bien blanches, coins relevés
      put(m, 4, 10, L);
      put(m, 11, 10, L);
      for (let y = 11; y <= 12; y++) {
        put(m, 4, y, L);
        put(m, 11, y, L);
        for (let x = 5; x <= 10; x++) put(m, x, y, C.teeth);
      }
      put(m, 7, 12, '#d9d4c8');
      put(m, 8, 12, '#d9d4c8');
      for (let x = 5; x <= 10; x++) put(m, x, 13, L);
      break;
    case 'rire': // grand rire : dents en haut, bouche grande ouverte, langue
      put(m, 4, 10, L);
      put(m, 11, 10, L);
      for (let x = 5; x <= 10; x++) put(m, x, 10, C.teeth);
      for (let y = 11; y <= 12; y++) {
        put(m, 4, y, L);
        put(m, 11, y, L);
        for (let x = 5; x <= 10; x++) put(m, x, y, y === 11 ? C.teeth : C.mouthIn);
      }
      put(m, 5, 13, L);
      put(m, 10, 13, L);
      for (let x = 6; x <= 9; x++) put(m, x, 13, C.tongue);
      for (let x = 6; x <= 9; x++) put(m, x, 14, L);
      break;
    case 'halete': // bouche ouverte, langue qui pend
      for (let x = 6; x <= 9; x++) put(m, x, 11, L);
      put(m, 6, 12, L);
      put(m, 7, 12, C.mouthIn);
      put(m, 8, 12, C.mouthIn);
      put(m, 9, 12, L);
      put(m, 6, 13, L);
      put(m, 9, 13, L);
      for (let y = 13; y <= 14; y++) {
        put(m, 7, y, C.tongue);
        put(m, 8, y, C.tongue);
      }
      break;
    case 'tremble': // entrouverte, lèvre du bas en zigzag
      for (let x = 6; x <= 9; x++) put(m, x, 11, L);
      put(m, 6, 12, L);
      put(m, 7, 12, C.mouthIn);
      put(m, 8, 12, C.mouthIn);
      put(m, 9, 12, L);
      put(m, 5, 13, L);
      put(m, 7, 13, L);
      put(m, 8, 12, C.teeth);
      put(m, 10, 13, L);
      put(m, 8, 13, L);
      break;
    case 'triste': // coins tombants
      put(m, 7, 11, L);
      put(m, 8, 11, L);
      put(m, 6, 12, L);
      put(m, 9, 12, L);
      put(m, 5, 13, L);
      put(m, 10, 13, L);
      break;
    case 'aucune':
      break;
  }
}

/** Tons de peau du visage (cheveux, favoris, barbe, joues) : fond derrière les traits. */
function fondVisage(pal: Pal, tenue: TenueTex, x: number, y: number, rouge: boolean, expr: ExprHumain = 'neutre'): string {
  const k = `v${tenue}`;
  if (estOuvrier(tenue)) {
    const coupe = varianteOuvrier(tenue)[1];
    const ch = () => pick(pal.cheveux, rnd(k + 'h', x, y));
    // cheveux noirs courts : 0 = coupe nette, 1 = petite frange irrégulière, 2 = crâne presque ras
    if (coupe === 2) {
      if (y === 0) return ch();
      if (y === 1) return rnd(k + 'r', x, y) > 0.3 || x <= 1 || x >= 14 ? ch() : pal.peauOmbre;
    } else {
      if (y <= 1) return ch();
      if (y === 2 && (x <= 1 || x >= 14)) return ch();
      if (coupe === 1 && y === 2 && (x === 4 || x === 5 || x === 9 || x === 11)) return ch();
      if ((x === 0 || x === 15) && y <= (coupe === 1 ? 5 : 4)) return ch();
    }
    // joues gonflées : deux gros ronds roses, un reflet
    if (expr === 'gonfle' && y >= 9 && y <= 12 && ((x >= 1 && x <= 3) || (x >= 12 && x <= 14))) return y === 9 && (x === 2 || x === 13) ? pal.peauClair : pal.joues;
    // joue écrasée : un pli sombre contre la pierre, la pommette qui remonte
    if (expr === 'ecraseG' || expr === 'ecraseD') {
      const xb = expr === 'ecraseG' ? x : 15 - x; // 0 = côté de la pierre
      if (xb === 0 && y >= 4) return pal.peauOmbre;
      if (xb === 1 && y >= 8 && y <= 13) return pal.joues;
      if (xb === 2 && (y === 9 || y === 10)) return pal.joues;
      if (xb === 2 && y >= 11 && y <= 13) return pal.peauOmbre;
    }
    if (rouge && y >= 10 && y <= 11 && (x === 2 || x === 3 || x === 12 || x === 13)) return pal.joues;
    if (y === 10 && (x === 7 || x === 8)) return pal.peauOmbre;
    if (y === 9 && x === 8) return pal.peauClair;
    if (y === 2) return pal.peauOmbre;
    // menton : une ombre douce en bas
    if (y === 15 && x >= 4 && x <= 11) return pal.peauOmbre;
    return pick(pal.peau, rnd(k + 'p', x, y));
  }
  // vidéo 7 : moustaches, bouche entrouverte d'Elmer embaumé… (null = dessin commun)
  if (estTenueMcCurdy(tenue)) {
    const mc = fondMcCurdy(tenue, pal, x, y, expr);
    if (mc) return mc;
  }
  // vidéo 9 (plongeurs) : cagoule de néoprène autour du visage
  if (estTenuePlongee(tenue)) {
    const pg = fondPlongee(tenue, pal, x, y);
    if (pg) return pg;
  }
  // vidéo 11 (chaloupe, 1841 ; tribunal, 1842) : barbes, favoris, mâchoire de Holmes, cheveux des femmes (null = dessin commun)
  if (estTenueChaloupe(tenue)) {
    const cl = fondChaloupe(tenue, pal, x, y, expr);
    if (cl) return cl;
  }
  // vidéo 10 (barrage, 1931) : moustache, barbe de trois jours, taches de rousseur (null = dessin commun)
  if (estTenueHoover(tenue)) {
    const ho = fondHoover(tenue, pal, x, y, expr);
    if (ho) return ho;
  }
  // vidéo 8 (Chicago 1860) : moustaches, favoris, taches de rousseur (null = dessin commun)
  if (estTenueChicago(tenue)) {
    const ch = fondChicago(tenue, pal, x, y, expr);
    if (ch) return ch;
  }
  // cheveux : rangées 0-1 + mèches de la frange
  if (y <= 1) return pick(pal.cheveux, rnd(k + 'h', x, y));
  if (y === 2 && (x <= 1 || x >= 14 || x === 7 || (tenue === 'chercheur' && x === 8))) return pick(pal.cheveux, rnd(k + 'h', x, y));
  // favoris
  if ((x === 0 || x === 15) && y <= 6) return pick(pal.cheveux, rnd(k + 'f', x, y));
  // barbe courte (explorateur)
  if (pal.barbe) {
    const bord = x <= 1 || x >= 14;
    if ((bord && y >= 8) || y >= 13 || (y === 12 && (x <= 4 || x >= 11)) || (y === 11 && (x <= 2 || x >= 13))) return pick(pal.barbe, rnd(k + 'b', x, y));
  }
  // joues roses
  if (rouge && y >= 10 && y <= 11 && (x === 2 || x === 3 || x === 12 || x === 13)) return pal.joues;
  // garde : taches de rousseur sous les yeux ; penaud, il rougit jusqu'aux pommettes
  if (tenue === 'garde') {
    if (expr === 'penaud' && y === 10 && (x === 4 || x === 11)) return pal.joues;
    if (expr === 'penaud' && y === 9 && (x === 2 || x === 13)) return pal.joues;
    if (y === 10 && (x === 2 || x === 4 || x === 11 || x === 13)) return '#dca27f';
  }
  // habitant : grosse moustache grise qui retombe aux coins (la bouche se dessine par-dessus)
  if (tenue === 'habitant') {
    if (y === 11 && x >= 4 && x <= 11) return x === 7 || x === 8 ? '#8e8d88' : pick(pal.cheveux, rnd(k + 'm', x, y));
    if (y === 12 && (x === 4 || x === 11)) return '#8e8d88';
  }
  // gentleman : moustache sombre tombante aux coins (la bouche se dessine par-dessous)
  if (tenue === 'gentleman') {
    if (y === 11 && x >= 4 && x <= 11) return x === 7 || x === 8 ? pal.cheveux[3] : pick(pal.cheveux, rnd(k + 'm', x, y));
    if (y === 12 && (x === 4 || x === 11)) return pal.cheveux[0];
  }
  // acheteur : mâchoire carrée, fossette au menton ; essoufflé, il est écarlate
  if (tenue === 'acheteur') {
    if (expr === 'essouffle' && y >= 9 && y <= 11 && ((x >= 1 && x <= 4) || (x >= 11 && x <= 14))) return pal.joues;
    if (y === 15 && x >= 3 && x <= 12) return x === 7 || x === 8 ? pal.peau[0] : pal.peauOmbre;
    if (y === 14 && (x === 7 || x === 8)) return pal.peauOmbre;
  }
  // ouvrier de chantier : barbe de trois jours
  if (estChantierTex(tenue) && y >= 12 && (x + y) % 2 === 0 && rnd(k + 'bj', x, y) > 0.25) return pal.peauOmbre;
  // nez : petite ombre
  if (y === 10 && (x === 7 || x === 8)) return pal.peauOmbre;
  if (y === 9 && x === 8) return pal.peauClair;
  // ombre douce sous la frange
  if (y === 2) return pal.peauOmbre;
  return pick(pal.peau, rnd(k + 'p', x, y));
}

export function faceTex(tenue: TenueTex, expr: ExprHumain, paup: Paupiere, gx: number, gy: number, b: BoucheHumain) {
  return memo(`face:${tenue}:${expr}:${paup}:${gx}:${gy}:${b}`, () => {
    const pal = palDe(tenue);
    const m: Px = new Map();
    const kindOeil = (droite: boolean): Oeil => {
      if (expr === 'clin') return droite ? (paup === 2 ? 'ferme' : 'ouvert') : 'heureux';
      // joue écrasée : l'œil du côté de la pierre est serré, l'autre reste rond de surprise
      if (expr === 'ecraseG' || expr === 'ecraseD') return droite === (expr === 'ecraseD') ? 'serre' : paup === 2 ? 'ferme' : 'grand';
      if (paup === 2) return 'ferme';
      switch (expr) {
        case 'effort':
          return 'plisse';
        case 'concentre':
          return 'mi';
        case 'plisse':
          return 'plisse';
        case 'surpris':
          return 'grand';
        case 'emerveille':
          return paup === 1 ? 'mi' : 'etoile';
        case 'content':
          return 'heureux';
        case 'fier':
          return 'fier';
        case 'agace':
          return paup === 1 ? 'plisse' : 'mi';
        case 'aie':
          return 'serre';
        case 'panique':
        case 'idee':
          return paup === 1 ? 'ouvert' : 'grand';
        case 'ravi':
        case 'joie':
          return 'heureux';
        case 'carnassier':
        case 'flegme':
          return 'fier';
        case 'essouffle':
          return 'mi';
        case 'perplexe':
          return droite ? (paup === 1 ? 'mi' : 'ouvert') : 'plisse';
        case 'peur':
          return paup === 1 ? 'ouvert' : 'grand';
        case 'froid':
        case 'honte':
        case 'resigne':
          return 'mi';
        case 'supplie':
          return 'ouvert';
        case 'determine':
          return 'fier';
        default:
          return paup === 1 ? 'mi' : 'ouvert';
      }
    };
    const kindSourcil = (droite: boolean): Sourcil => {
      switch (expr) {
        case 'concentre':
          return 'fache';
        case 'plisse':
          return 'bas';
        case 'surpris':
        case 'emerveille':
          return 'haut';
        case 'content':
          return 'arc';
        case 'fier':
          return droite ? 'haut' : 'plat';
        case 'agace':
        case 'aie':
        case 'effort':
          return 'fache';
        case 'gonfle':
          return 'bas';
        case 'digne':
          return 'ferme';
        case 'ecraseG':
        case 'ecraseD':
          return 'inquiet';
        case 'clin':
          return droite ? 'haut' : 'bas';
        case 'inquiet':
        case 'panique':
        case 'penaud':
          return 'inquiet';
        case 'idee':
        case 'joie':
          return 'haut';
        case 'ravi':
          return 'arc';
        case 'carnassier':
          return 'fache';
        case 'essouffle':
          return 'inquiet';
        case 'perplexe':
          return droite ? 'haut' : 'bas';
        case 'flegme':
          return droite ? 'haut' : 'plat';
        case 'peur':
        case 'froid':
        case 'supplie':
        case 'honte':
          return 'inquiet';
        case 'resigne':
          return 'plat';
        case 'determine':
          return 'ferme';
        default:
          return 'plat';
      }
    };
    oeil(m, EYE_G, kindOeil(false), gx, gy, false, pal);
    oeil(m, EYE_D, kindOeil(true), gx, gy, true, pal);
    sourcil(m, EYE_G, kindSourcil(false), false, pal);
    sourcil(m, EYE_D, kindSourcil(true), true, pal);
    bouche(m, b, estOuvrier(tenue) ? '#4f1d17' : C.lip, estOuvrier(tenue) ? pal.peauClair : undefined);
    // vidéo 11 : larmes, nez rougi de froid, rougeur, cernes, mâchoire serrée (toutes tenues)
    traitsChaloupe(expr, pal, (x, y) => m.get(y * FACE + x), (x, y, c) => put(m, x, y, c), estOuvrier(tenue) ? '#4f1d17' : C.lip);
    // (tour 2 : l'ouvrier « fier » n'a pas les joues rouges ; les autres tenues ne changent pas)
    const rouge = expr === 'content' || (expr === 'fier' && !estOuvrier(tenue)) || expr === 'emerveille' || expr === 'clin' || expr === 'effort' || expr === 'penaud' || expr === 'idee' || expr === 'ravi' || expr === 'carnassier' || expr === 'joie' || expr === 'essouffle';
    return pixelTexture(FACE, FACE, (x, y) => m.get(y * FACE + x) ?? fondVisage(pal, tenue, x, y, rouge, expr));
  });
}

/** Côtés de la tête (16 × 16). avantGauche = l'avant de la tête est à gauche de l'image (face +X). */
export function teteCoteTex(tenue: TenueTex, avantGauche: boolean) {
  return memo(`teteCote:${tenue}:${avantGauche}`, () => {
    const pal = palDe(tenue);
    return pixelTexture(FACE, FACE, (xi, y) => {
      const x = avantGauche ? xi : FACE - 1 - xi; // x = 0 → avant
      const k = `c${tenue}${avantGauche}`;
      if (estOuvrier(tenue)) {
        const coupe = varianteOuvrier(tenue)[1];
        // cheveux courts : le dessus, un peu plus bas vers la nuque ; crâne presque ras pour la coupe 2
        const lim = coupe === 2 ? (x < 4 ? 1 : 2) : x < 2 ? 1 : x < 6 ? (coupe === 1 ? 3 : 2) : x < 10 ? 3 : 5 + (rnd(k, x, 0) > 0.5 ? 1 : 0);
        if (y <= lim) return coupe === 2 && y === lim && rnd(k + 'r', x, y) < 0.35 ? pal.peauOmbre : pick(pal.cheveux, rnd(k + 'h', x, y));
        if (x >= 7 && x <= 9 && y >= 6 && y <= 10) {
          if (x === 8 && (y === 7 || y === 8)) return pal.peauOmbre;
          if (x === 9 || y === 10) return pal.peauOmbre;
          return pal.peauClair;
        }
        if (y === lim + 1) return pal.peauOmbre;
        return pick(pal.peau, rnd(k + 'p', x, y));
      }
      // cheveux : haut + arrière, favori près de l'avant
      const limite = x < 3 ? 2 : x < 6 ? (x === 4 || x === 5 ? 6 : 3) : x < 9 ? 4 : 10 + (rnd(k, x, 0) > 0.5 ? 1 : 0);
      if (y <= limite) return pick(pal.cheveux, rnd(k + 'h', x, y));
      // oreille
      // oreille : contour ombré, creux plus sombre
      if (x >= 7 && x <= 9 && y >= 6 && y <= 10) {
        if (x === 8 && (y === 7 || y === 8)) return '#b07458';
        if (x === 9 || y === 10) return pal.peauOmbre;
        return pal.peauClair;
      }
      if (pal.barbe && x <= 6 && y >= 9 - (x > 4 ? 0 : 0) && (y >= 10 || x <= 5)) return pick(pal.barbe, rnd(k + 'b', x, y));
      if (y === limite + 1) return pal.peauOmbre;
      return pick(pal.peau, rnd(k + 'p', x, y));
    });
  });
}
export function teteDessusTex(tenue: TenueTex) {
  return memo(`teteDessus:${tenue}`, () => {
    const pal = palDe(tenue);
    if (estOuvrier(tenue) && varianteOuvrier(tenue)[1] === 2)
      return pixelTexture(FACE, FACE, (x, y) => (rnd('tdr' + tenue, x, y) < 0.12 ? pal.peauOmbre : pick(pal.cheveux, rnd('td2' + tenue, x, y))));
    return pixelTexture(FACE, FACE, (x, y) => (rnd('td' + tenue, x, y) > 0.9 ? pal.sourcil : pick(pal.cheveux, rnd('td2' + tenue, x, y))));
  });
}
export function teteArriereTex(tenue: TenueTex) {
  return memo(`teteArr:${tenue}`, () => {
    const pal = palDe(tenue);
    const coupe = estOuvrier(tenue) ? varianteOuvrier(tenue)[1] : -1;
    return pixelTexture(FACE, FACE, (x, y) => {
      if (coupe >= 0) {
        // nuque dégagée : cheveux courts jusqu'à mi-hauteur
        const l = (coupe === 2 ? 3 : 6) + (rnd('ta' + tenue, x, 0) > 0.6 ? 1 : 0);
        if (y <= l) return coupe === 2 && y === l && rnd('tar' + tenue, x, y) < 0.35 ? pal.peauOmbre : pick(pal.cheveux, rnd('ta2' + tenue, x, y));
        if (y === l + 1) return pal.peauOmbre;
        return pick(pal.peau, rnd('ta4' + tenue, x, y));
      }
      const lim = 11 + (rnd('ta' + tenue, x, 0) > 0.6 ? 1 : 0);
      if (y <= lim) return rnd('ta3' + tenue, x, y) > 0.92 ? pal.sourcil : pick(pal.cheveux, rnd('ta2' + tenue, x, y));
      return pick(pal.peau, rnd('ta4' + tenue, x, y));
    });
  });
}
export function teteDessousTex(tenue: TenueTex) {
  return memo(`teteDessous:${tenue}`, () => {
    const pal = palDe(tenue);
    return pixelTexture(FACE, FACE, (x, y) => (pal.barbe && y < 7 ? pick(pal.barbe, rnd('tb' + tenue, x, y)) : pal.peauOmbre));
  });
}

// ——— Vêtements ———
const CARREAUX = { base: '#b23c34', fonce: '#3d2c46', croise: '#28192c', clair: '#d36a5c', bouton: '#ece3cf', col: '#8f2c27', tshirt: '#e9e5dc' };
const VESTE = { base: ['#6f7b3c', '#67733a', '#76823f', '#6a7438'], fonce: '#3f4721', clair: '#8a964f', poche: '#5d6731', ceinture: '#4a3520', boucle: '#d0ad4a' };
const SAC = { base: ['#cc6a2c', '#c4622a', '#d47434'], fonce: '#8a3e18', sangle: '#5a2c14', boucle: '#d9c08a', duvet: ['#4e6a3a', '#56744a'] };
const JEAN = ['#3e5b86', '#46658f', '#3a5580', '#4a6994'];
const KAKI = ['#9a8458', '#a38c5e', '#917c52'];
const CAOUTCHOUC = ['#3c4a2e', '#425134', '#36432a'];
const CHAUSSURE = { dessus: ['#5a3d28', '#634430'], semelle: '#2a1d16' };
// garde 1948 : chemise kaki (plus claire et plus chaude que la veste olive de l'explorateur), cravate et pantalon vert sombre, cuir fauve
const GARDE = {
  kaki: ['#b59a5c', '#b19558', '#b99e61'],
  pli: '#937a45',
  clair: '#c6ad70',
  cravate: ['#2f3d2c', '#364632'],
  insigne: '#e2b93f',
  insigneOmbre: '#a8801f',
  bouton: '#8a744a',
  pantalon: ['#3d4a39', '#42503d', '#384434'],
  pantalonPli: '#2c362a',
  cuir: ['#7a4e2a', '#83562f', '#704625'],
  cuirOmbre: '#4c2e17',
  boucle: '#d9b54a',
};
// habitant années 1940 : chemise écrue aux manches roulées, bretelles lie-de-vin, pantalon de laine brun
const CIVIL = {
  chemise: ['#e6dfcd', '#dfd7c3', '#ece6d6'],
  pli: '#c6bda6',
  bretelle: '#7c2f2b',
  bretelleOmbre: '#5c201d',
  bouton: '#a59c86',
  laine: ['#6b5540', '#735c46', '#634e3a'],
  lainePli: '#4d3c2c',
  tweed: ['#7d7460', '#70685a', '#8a816c', '#665e50'],
};
const kaki = (key: string, x: number, y: number) => (rnd(key, x, y) > 0.97 ? GARDE.clair : pick(GARDE.kaki, rnd(key + 'k', x, y)));
const ecru = (key: string, x: number, y: number) => pick(CIVIL.chemise, rnd(key, x, y));

function carreaux(key: string, x: number, y: number): string {
  const v = x % 5 === 1, h = y % 5 === 2;
  if (v && h) return CARREAUX.croise;
  if (v || h) return rnd(key, x, y) > 0.85 ? CARREAUX.croise : CARREAUX.fonce;
  if (x % 5 === 3 || y % 5 === 4) return CARREAUX.clair;
  return rnd(key + 'b', x, y) > 0.9 ? '#a8362f' : CARREAUX.base;
}
const veste = (key: string, x: number, y: number) => (rnd(key, x, y) > 0.93 ? VESTE.clair : pick(VESTE.base, rnd(key + 'v', x, y)));

/** Devant du torse (14 × 16). */
export function torseAvantTex(tenue: TenueTex) {
  return memo(`torseAv:${tenue}`, () =>
    pixelTexture(14, 16, (x, y) => {
      if (estOuvrier(tenue)) {
        // torse nu : clavicules, pectoraux (reflet dessus, ombre dessous), sillon, nombril ; ceinture de lin en bas
        const pal = palDe(tenue);
        if (y >= 14) return y === 14 ? LIN.ceinture : pick(LIN.base, rnd('ol', x, y));
        if (y === 0 && (x === 6 || x === 7)) return pal.peauOmbre;
        if (y === 1 && ((x >= 2 && x <= 5) || (x >= 8 && x <= 11))) return pal.peauOmbre;
        if (y === 3 && ((x >= 2 && x <= 4) || (x >= 9 && x <= 11))) return pal.peauClair;
        if (y === 6 && ((x >= 1 && x <= 5) || (x >= 8 && x <= 12))) return pal.peauOmbre;
        if (x === 6 && y >= 3 && y <= 5) return pal.peauOmbre;
        if (y === 11 && x === 6) return pal.peauOmbre;
        return pick(pal.peau, rnd('ot' + tenue, x, y));
      }
      if (tenue === 'garde') {
        // ceinturon de cuir à boucle dorée ; col ; cravate sombre ; deux poches à rabat ; insigne doré sur le cœur (à droite de l'image)
        if (y >= 14) return x === 6 || x === 7 ? GARDE.boucle : y === 14 ? GARDE.cuir[0] : GARDE.cuirOmbre;
        if ((x === 6 || x === 7) && y >= 1 && y <= 9) return y === 9 && x === 6 ? kaki('ga', x, y) : pick(GARDE.cravate, rnd('gcr', x, y));
        if (y <= 1 && (x === 4 || x === 5 || x === 8 || x === 9)) return y === 0 ? GARDE.clair : GARDE.pli;
        if (y === 0 && (x === 6 || x === 7)) return PAL.garde.peauOmbre;
        if (y === 2 && (x === 5 || x === 8)) return GARDE.pli;
        if ((x === 10 || x === 11) && (y === 2 || y === 3)) return y === 3 && x === 11 ? GARDE.insigneOmbre : GARDE.insigne;
        if ((x >= 2 && x <= 4) || (x >= 9 && x <= 11)) {
          if (y === 5) return GARDE.pli; // rabat de poche
          if (y === 6 && (x === 3 || x === 10)) return GARDE.bouton;
          if (y === 9) return GARDE.pli;
        }
        if (x === 7 && y >= 10 && y % 2 === 0) return GARDE.bouton;
        return kaki('ga', x, y);
      }
      if (tenue === 'habitant') {
        // pantalon de laine à taille haute ; chemise écrue ; bretelles ; col ouvert
        if (y >= 13) return (x === 3 || x === 10) && y === 13 ? CIVIL.bouton : x === 6 && y > 13 ? CIVIL.lainePli : pick(CIVIL.laine, rnd('hl', x, y));
        if (x === 3 || x === 10) return y % 4 === 3 ? CIVIL.bretelleOmbre : CIVIL.bretelle;
        if (y <= 1 && (x === 6 || x === 7)) return PAL.habitant.peauOmbre;
        if (y <= 1 && (x === 5 || x === 8)) return CIVIL.pli;
        if (x === 7 && y >= 2) return y % 3 === 0 ? CIVIL.bouton : CIVIL.pli;
        return ecru('ha', x, y);
      }
      if (tenue === 'chercheur') {
        // col ouvert sur un t-shirt clair, patte de boutonnage
        if (y <= 2 && (x === 6 || x === 7) && y <= 2 - Math.abs(x - 6.5) + 0.5) return CARREAUX.tshirt;
        if (y <= 1 && (x === 6 || x === 7)) return CARREAUX.tshirt;
        if (y <= 1 && (x === 4 || x === 5 || x === 8 || x === 9)) return CARREAUX.col;
        if (y === 2 && (x === 5 || x === 8)) return CARREAUX.col;
        if (x === 7 && y >= 3) return y % 4 === 1 ? CARREAUX.bouton : '#962f29';
        if (y === 15) return '#8e2f29';
        return carreaux('ta', x, y);
      }
      // explorateur : bretelles du sac, poches, fermeture, ceinture
      if ((x === 1 || x === 12) && y <= 10) return y === 8 ? SAC.boucle : SAC.sangle;
      if (y >= 14) return x === 6 || x === 7 ? SAC.boucle : VESTE.ceinture;
      if (x === 6 || x === 7) return y === 1 ? '#c8c2a8' : x === 6 ? VESTE.fonce : veste('vz', x, y);
      if (y === 0 && (x === 5 || x === 8)) return VESTE.fonce;
      if ((x >= 2 && x <= 4) || (x >= 9 && x <= 11)) {
        if (y === 3) return VESTE.fonce;
        if (y >= 4 && y <= 6) return y === 4 ? VESTE.poche : x === 3 || x === 10 ? (y === 4 ? VESTE.fonce : VESTE.poche) : VESTE.poche;
      }
      return veste('va', x, y);
    }),
  );
}
export function torseCoteTex(tenue: TenueTex) {
  return memo(`torseCote:${tenue}`, () =>
    pixelTexture(8, 16, (x, y) => {
      if (estOuvrier(tenue)) {
        const pal = palDe(tenue);
        if (y >= 14) return y === 14 ? LIN.ceinture : pick(LIN.base, rnd('olc', x, y));
        return pick(pal.peau, rnd('oc' + tenue, x, y));
      }
      if (tenue === 'garde') return y >= 14 ? (y === 14 ? GARDE.cuir[0] : GARDE.cuirOmbre) : x === 3 && y >= 3 ? GARDE.pli : kaki('gc', x, y);
      if (tenue === 'habitant') return y >= 13 ? pick(CIVIL.laine, rnd('hlc', x, y)) : ecru('hc', x, y);
      if (tenue === 'chercheur') return y === 15 ? '#8e2f29' : carreaux('tc', x + 2, y);
      if (y >= 14) return VESTE.ceinture;
      return veste('vc', x, y);
    }),
  );
}
export function torseArriereTex(tenue: TenueTex) {
  return memo(`torseArr:${tenue}`, () =>
    pixelTexture(14, 16, (x, y) => {
      if (estOuvrier(tenue)) {
        // dos nu : colonne, omoplates
        const pal = palDe(tenue);
        if (y >= 14) return y === 14 ? LIN.ceinture : pick(LIN.base, rnd('ola', x, y));
        if (x === 6 && y >= 2 && y <= 12) return pal.peauOmbre;
        if (y === 5 && ((x >= 2 && x <= 4) || (x >= 9 && x <= 11))) return pal.peauOmbre;
        if (y === 3 && ((x >= 2 && x <= 4) || (x >= 9 && x <= 11))) return pal.peauClair;
        return pick(pal.peau, rnd('oa' + tenue, x, y));
      }
      if (tenue === 'garde') {
        // dos : col, empiècement des épaules, pli d'aisance au milieu, ceinturon
        if (y >= 14) return y === 14 ? GARDE.cuir[0] : GARDE.cuirOmbre;
        if (y <= 1 && x >= 4 && x <= 9) return GARDE.clair;
        if (y === 4) return GARDE.pli;
        if (x === 6 && y > 4) return GARDE.pli;
        return kaki('gr', x, y);
      }
      if (tenue === 'habitant') {
        // bretelles qui se rejoignent en Y dans le dos
        if (y >= 13) return pick(CIVIL.laine, rnd('hlr', x, y));
        const b = y <= 6 ? x === 3 + Math.floor(y / 2) || x === 10 - Math.floor(y / 2) : x === 6 || x === 7;
        if (b) return y % 4 === 3 ? CIVIL.bretelleOmbre : CIVIL.bretelle;
        return ecru('hr', x, y);
      }
      if (tenue === 'chercheur') return y <= 1 && x >= 4 && x <= 9 ? CARREAUX.col : y === 15 ? '#8e2f29' : carreaux('tr', x, y);
      if (y >= 14) return VESTE.ceinture;
      return veste('vr', x, y);
    }),
  );
}
export function torseDessusTex(tenue: TenueTex) {
  return memo(`torseDessus:${tenue}`, () =>
    pixelTexture(14, 8, (x, y) => {
      if (estOuvrier(tenue)) {
        const pal = palDe(tenue);
        return x >= 5 && x <= 8 && y >= 2 && y <= 5 ? pal.peauOmbre : pick(pal.peau, rnd('od' + tenue, x, y));
      }
      if (tenue === 'garde') return x >= 5 && x <= 8 && y >= 2 && y <= 5 ? GARDE.pli : kaki('gd', x, y);
      if (tenue === 'habitant') return x >= 5 && x <= 8 && y >= 2 && y <= 5 ? CIVIL.pli : x === 3 || x === 10 ? CIVIL.bretelle : ecru('hd', x, y);
      if (tenue === 'chercheur') return x >= 5 && x <= 8 && y >= 2 && y <= 5 ? CARREAUX.tshirt : carreaux('td', x, y);
      if ((x === 1 || x === 12) && true) return SAC.sangle;
      return x >= 5 && x <= 8 && y >= 2 && y <= 5 ? VESTE.fonce : veste('vd', x, y);
    }),
  );
}
export function bassinTex(tenue: TenueTex) {
  return memo(`bassin:${tenue}`, () => pixelTexture(14, 8, (x, y) => (estOuvrier(tenue) ? pick(LIN.base, rnd('obl', x, y)) : tenue === 'garde' ? pick(GARDE.pantalon, rnd('gb', x, y)) : tenue === 'habitant' ? pick(CIVIL.laine, rnd('hb', x, y)) : tenue === 'chercheur' ? pick(JEAN, rnd('bj', x, y)) : pick(KAKI, rnd('bk', x, y)))));
}

/** Manche (haut du bras), 5 × 8. */
export function mancheTex(tenue: TenueTex) {
  return memo(`manche:${tenue}`, () => pixelTexture(5, 8, (x, y) => (estOuvrier(tenue) ? (y === 0 ? palDe(tenue).peauClair : pick(palDe(tenue).peau, rnd('om' + tenue, x, y))) : tenue === 'garde' ? (y === 7 ? GARDE.pli : kaki('gm', x, y)) : tenue === 'habitant' ? (y === 7 ? CIVIL.pli : ecru('hm', x, y)) : tenue === 'chercheur' ? carreaux('mh', x + 1, y) : veste('mv', x, y))));
}
/** Avant-bras, 5 × 5 : manche avec poignet (chercheur) ou manche retroussée + peau (explorateur). */
export function avantBrasTex(tenue: TenueTex) {
  return memo(`avantBras:${tenue}`, () =>
    pixelTexture(5, 5, (x, y) => {
      if (estOuvrier(tenue)) return pick(palDe(tenue).peau, rnd('oab' + tenue, x, y));
      if (tenue === 'garde') return y === 4 ? GARDE.clair : y === 3 ? GARDE.pli : kaki('gab', x, y); // manche longue, poignet boutonné
      if (tenue === 'habitant') return y <= 1 ? (y === 0 ? CIVIL.pli : CIVIL.chemise[2]) : pick(PAL.habitant.peau, rnd('hab', x, y)); // manche roulée au coude
      if (tenue === 'chercheur') return y === 4 ? CARREAUX.col : carreaux('ab', x + 1, y + 3);
      if (y <= 1) return y === 0 ? VESTE.fonce : VESTE.clair;
      return pick(PAL.explorateur.peau, rnd('abp', x, y));
    }),
  );
}
export function mainTex(tenue: TenueTex, dessous = false) {
  return memo(`main:${tenue}:${dessous}`, () => {
    const pal = palDe(tenue);
    return pixelTexture(4, 3, (x, y) => (dessous ? pal.peauClair : y === 2 && x % 2 === 0 ? pal.peauOmbre : pick(pal.peau, rnd('mn' + tenue, x, y))));
  });
}

/** Cuisse 6 × 8 : jean (chercheur) ou pantalon kaki + haut des cuissardes (explorateur). */
export function cuisseTex(tenue: TenueTex) {
  return memo(`cuisse:${tenue}`, () =>
    pixelTexture(6, 8, (x, y) => {
      if (estOuvrier(tenue)) {
        // haut de la cuisse sous le pagne (lin), puis la peau ; ombre du pagne juste dessous
        const pal = palDe(tenue);
        if (y <= 5) return x % 3 === 1 ? LIN.pli : pick(LIN.base, rnd('ocl', x, y));
        return y === 6 ? pal.peauOmbre : pick(pal.peau, rnd('ocp' + tenue, x, y));
      }
      if (tenue === 'garde') return x === 2 ? GARDE.pantalonPli : pick(GARDE.pantalon, rnd('gcu', x, y)); // pli du pantalon
      if (tenue === 'habitant') return x === 2 ? CIVIL.lainePli : pick(CIVIL.laine, rnd('hcu', x, y));
      if (tenue === 'chercheur') return x === 0 && y % 3 === 0 ? '#34507a' : pick(JEAN, rnd('cj', x, y));
      if (y <= 2) return pick(KAKI, rnd('ck', x, y));
      if (y === 3) return '#262e1c';
      return x === 1 && y > 4 ? '#5a6a44' : pick(CAOUTCHOUC, rnd('cc', x, y));
    }),
  );
}
export function tibiaTex(tenue: TenueTex) {
  return memo(`tibia:${tenue}`, () =>
    pixelTexture(6, 6, (x, y) => {
      if (estOuvrier(tenue)) return y === 0 && x >= 1 && x <= 4 ? palDe(tenue).peauClair : pick(palDe(tenue).peau, rnd('oti' + tenue, x, y));
      // garde : le pantalon rentre dans des bottes de cuir fauve lacées (revers en haut)
      if (tenue === 'garde') return y === 0 ? pick(GARDE.pantalon, rnd('gti', x, y)) : y === 1 ? GARDE.cuirOmbre : (x === 2 || x === 3) && y % 2 === 0 ? '#d8c49a' : pick(GARDE.cuir, rnd('gtc', x, y));
      if (tenue === 'habitant') return y === 5 ? CIVIL.lainePli : x === 2 ? CIVIL.lainePli : pick(CIVIL.laine, rnd('hti', x, y));
      if (tenue === 'chercheur') return y === 5 ? '#33507a' : pick(JEAN, rnd('tj', x, y));
      return x === 1 ? '#5a6a44' : pick(CAOUTCHOUC, rnd('tc', x, y));
    }),
  );
}
export function chaussureTex(tenue: TenueTex, dessus: boolean) {
  return memo(`chaussure:${tenue}:${dessus}`, () =>
    pixelTexture(6, dessus ? 8 : 2, (x, y) => {
      if (estOuvrier(tenue)) {
        // pied nu : orteils séparés à l'avant (bas de l'image), plante poussiéreuse
        const pal = palDe(tenue);
        if (!dessus) return pick(pal.peau, rnd('opc' + tenue, x, y));
        if (y === 7) return x % 2 === 1 ? pal.peauOmbre : pal.peauClair; // orteils
        return pick(pal.peau, rnd('opd' + tenue, x, y));
      }
      if (tenue === 'explorateur') return dessus ? pick(CAOUTCHOUC, rnd('bo', x, y)) : y === 1 ? '#1c2214' : CAOUTCHOUC[2];
      if (tenue === 'garde') return !dessus ? (y === 1 ? '#2a1a10' : GARDE.cuir[2]) : y >= 6 ? GARDE.cuirOmbre : (x === 2 || x === 3) && y % 2 === 1 && y < 5 ? '#d8c49a' : pick(GARDE.cuir, rnd('gch', x, y));
      if (!dessus && y === 1) return CHAUSSURE.semelle;
      if (dessus && y >= 5 && (x === 2 || x === 3) && y % 2 === 1) return '#e0d6c0'; // lacets
      return pick(CHAUSSURE.dessus, rnd('ch', x, y));
    }),
  );
}

// ——— Accessoires ———
/** Chapeau de brousse : côtés de la calotte (16 × 5) avec bandeau. */
export const calotteCoteTex = () =>
  memo('calotteCote', () =>
    pixelTexture(16, 7, (x, y) => (y >= 5 ? (y === 5 ? '#4a3826' : '#5a4430') : y === 0 ? '#a88c58' : rnd('cc', x, y) > 0.85 ? '#a88c58' : pick(['#bca068', '#b4985f', '#c4a970'], rnd('cc2', x, y)))),
  );
export const calotteDessusTex = () =>
  memo('calotteDessus', () => pixelTexture(16, 16, (x, y) => (y >= 6 && y <= 9 && x >= 3 && x <= 12 && Math.abs(x - 7.5) < 4 - Math.abs(y - 7.5) * 0.5 ? '#9e8452' : pick(['#bca068', '#b4985f', '#c4a970'], rnd('cd', x, y)))));
export const bordChapeauTex = () =>
  memo('bordChapeau', () =>
    pixelTexture(24, 24, (x, y) => {
      const e = Math.min(x, y, 23 - x, 23 - y);
      if (e === 0) return '#8c7446';
      return pick(['#b4985f', '#ab8f58', '#bca068'], rnd('bc', x, y));
    }),
  );
export const bordChapeauDessousTex = () => memo('bordChapeauDessous', () => pixelTexture(24, 24, (x, y) => pick(['#8c7446', '#846c40'], rnd('bcd', x, y))));
export const filetRouleTex = () => memo('filetRoule', () => pixelTexture(16, 2, (x, y) => ((x + y) % 2 ? '#3a3a36' : '#262624')));

/** Filet anti-moustique : maille sombre avec des trous transparents (alpha). */
export const filetTex = () =>
  memo('filet', () => {
    const t = pixelTexture(16, 16, (x, y) => (x % 2 === 0 || y % 2 === 0 ? '#20201c' : null));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

/** Lunettes : monture fine en double résolution (24 × 12 = 0,48 × 0,24 bloc), verres transparents, coins arrondis. */
export const montureTex = () =>
  memo('monture', () =>
    pixelTexture(24, 12, (x, y) => {
      const verre = (x0: number) => {
        const x1 = x0 + 10;
        if (x < x0 || x > x1) return false;
        if ((x === x0 || x === x1) && (y === 0 || y === 11)) return false; // coins arrondis
        if ((x === x0 + 1 || x === x1 - 1) && (y === 0 || y === 11)) return true;
        if ((x === x0 + 1 || x === x1 - 1) && (y === 1 || y === 10)) return true;
        return x === x0 || x === x1 || y === 0 || y === 11;
      };
      if (verre(0) || verre(13)) return y === 0 ? '#5a4236' : '#2a1c16';
      if ((x === 11 || x === 12) && (y === 2 || y === 3)) return '#2a1c16'; // pont
      return null;
    }),
  );
/** Petit reflet du verre (24 × 12), transparent ailleurs. */
export const refletVerreTex = () =>
  memo('refletVerre', () =>
    pixelTexture(24, 12, (x, y) => {
      if ((x === 9 && y === 1) || (x === 8 && y === 2) || (x === 22 && y === 1) || (x === 21 && y === 2)) return '#ffffff'; // reflet discret dans le coin du verre
      return null;
    }),
  );

/** Sac à dos (dos du sac, 12 × 14) : rabat, poche, boucles. */
export function sacTex(face: 'dos' | 'cote' | 'dessus') {
  return memo(`sac:${face}`, () => {
    if (face === 'dessus') return pixelTexture(12, 6, (x, y) => (y <= 1 ? SAC.fonce : pick(SAC.base, rnd('sd', x, y))));
    if (face === 'cote') return pixelTexture(6, 14, (x, y) => (y === 6 ? SAC.sangle : y >= 9 && x >= 1 && x <= 4 ? (y === 9 ? SAC.fonce : '#b85e26') : pick(SAC.base, rnd('sc', x, y))));
    return pixelTexture(12, 14, (x, y) => {
      if (y <= 4) return y === 4 ? SAC.fonce : (x === 3 || x === 8) && y >= 2 ? SAC.sangle : '#b85e26'; // rabat
      if ((x === 3 || x === 8) && y === 5) return SAC.boucle;
      if (y >= 8 && y <= 12 && x >= 2 && x <= 9) return y === 8 ? SAC.fonce : x === 2 || x === 9 ? SAC.fonce : '#c06428';
      return pick(SAC.base, rnd('sb', x, y));
    });
  });
}
export const duvetTex = () => memo('duvet', () => pixelTexture(12, 4, (x, y) => (x === 2 || x === 9 ? SAC.sangle : pick(SAC.duvet, rnd('dv', x, y)))));
export const duvetBoutTex = () =>
  memo('duvetBout', () => pixelTexture(4, 4, (x, y) => (Math.max(Math.abs(x - 1.5), Math.abs(y - 1.5)) < 1 ? '#3e5530' : SAC.duvet[(x + y) % 2])));

/** Moustique : point sombre. */
export const MOUSTIQUE = { corps: '#15110e', aile: '#cfd6dc' };

export const couleurHex = hex;

/** Petit nez en relief (2 × 2) : peau avec une ombre en bas. */
export function nezTex(tenue: TenueTex) {
  return memo(`nez:${tenue}`, () => {
    const pal = palDe(tenue);
    return pixelTexture(2, 2, (x, y) => (y === 1 ? pal.peauOmbre : x === 0 ? pal.peauClair : pal.peau[0]));
  });
}

// ——— Ouvrier égyptien : pagne de lin, joues, physique tiré de la graine ———
/** Pagne court de lin blanc (pavé autour des hanches) : ceinture, plis verticaux, ourlet. */
export function pagneTex(face: 'avant' | 'cote' | 'dessus') {
  return memo(`pagne:${face}`, () => {
    if (face === 'dessus') return pixelTexture(8, 8, (x, y) => pick(LIN.base, rnd('pgd', x, y)));
    const w = face === 'avant' ? 16 : 10;
    return pixelTexture(w, 8, (x, y) => {
      if (y === 7) return LIN.ombre;
      // le pagne est une pièce de lin enroulée : son bord rabattu descend en biais sur le devant
      if (face === 'avant' && x === 11 - Math.floor(y / 2)) return LIN.ombre;
      if (face === 'avant' && x === 12 - Math.floor(y / 2)) return LIN.ceinture;
      return x % 4 === 1 ? LIN.pli : pick(LIN.base, rnd('pg' + face, x, y));
    });
  });
}
/** Pan avant du pagne (il pend devant et ballotte) : lin plus clair, pli central, nœud en haut. */
export const panPagneTex = () =>
  memo('panPagne', () =>
    pixelTexture(5, 8, (x, y) => {
      if (y <= 1) return x >= 1 && x <= 3 ? LIN.ombre : LIN.ceinture; // nœud de la ceinture
      if (x === 0 || x === 4) return LIN.pli;
      if (y === 7) return LIN.ombre;
      return x === 2 ? LIN.base[1] : LIN.ceinture;
    }),
  );
/** Joue gonflée (petit pavé qui sort sur le côté de la tête). */
export function joueTex(tenue: TenueTex) {
  return memo(`joue:${tenue}`, () => {
    const pal = palDe(tenue);
    return pixelTexture(4, 4, (x, y) => (x === 1 && y === 0 ? pal.peauClair : (x + y) % 3 === 0 ? pal.peau[0] : pal.joues));
  });
}

export type Physique = {
  /** clé de texture (carnation et coupe) */
  tex: TenueTex;
  carnation: number;
  coupe: number;
  /** carrure : largeur des épaules et du buste (1 = normal) */
  largeur: number;
  /** grosseur de la tête (1 = normal) */
  tete: number;
};
/** Hachage déterministe d'un texte → [0, 1[. */
function hacheTexte(t: string): number {
  let a = 2166136261;
  for (let i = 0; i < t.length; i++) {
    a ^= t.charCodeAt(i);
    a = Math.imul(a, 16777619);
  }
  a ^= a >>> 15;
  a = Math.imul(a, 2246822507);
  a ^= a >>> 13;
  return ((a >>> 0) % 100000) / 100000;
}
/** Physique d'un ouvrier, tiré de sa graine : 4 carnations × 3 coupes × une carrure (0,93 à 1,09). Toujours le même pour une graine. */
export function physiqueOuvrier(graine: string): Physique {
  const h = (k: string) => hacheTexte(`${graine}|${k}`);
  const carnation = Math.floor(h('peau') * 4) % 4;
  const coupe = Math.floor(h('coupe') * 3) % 3;
  return { tex: `ouvrier:${carnation}:${coupe}`, carnation, coupe, largeur: 0.93 + 0.16 * h('carrure'), tete: 0.96 + 0.07 * h('tete') };
}
/** Ceinture du pagne : bande de lin serrée, liseré d'ombre dessous. */
export const ceinturePagneTex = () => memo('ceinturePagne', () => pixelTexture(8, 2, (_x, y) => (y === 0 ? LIN.ceinture : LIN.pli)));
/** Devant du pied nu (6 × 3) : les orteils, séparés par une ombre, un ongle clair. */
export function piedAvantTex(tenue: TenueTex) {
  return memo(`piedAvant:${tenue}`, () => {
    const pal = palDe(tenue);
    return pixelTexture(6, 3, (x, y) => (y === 0 ? pal.peau[0] : x % 2 === 1 ? pal.peauOmbre : y === 1 ? pal.peauClair : pal.peau[1]));
  });
}

// ——— Garde (1948) : feutre à larges bords ; habitant : casquette plate ———
const FEUTRE = { tons: ['#7d6a4c', '#79664a', '#816e50'], ombre: '#6a5940', clair: '#8f7c5c', ruban: '#33271b', rubanClair: '#4a3a29', dessous: ['#5f4f36', '#584930'] };
/** Feutre du garde : côtés de la calotte (16 × 7), ruban sombre en bas. `haut` = étage supérieur (pincé, sans ruban). */
export const feutreCoteTex = (haut = false) =>
  memo(`feutreCote:${haut}`, () =>
    pixelTexture(16, haut ? 4 : 7, (x, y) => {
      if (!haut && y >= 5) return y === 5 ? FEUTRE.rubanClair : FEUTRE.ruban;
      if (y === 0) return FEUTRE.clair;
      return rnd('fc' + haut, x, y) > 0.95 ? FEUTRE.ombre : pick(FEUTRE.tons, rnd('fc2' + haut, x, y));
    }),
  );
/** Dessus de la calotte : les quatre creux du « pic du Montana ». */
export const feutreDessusTex = () =>
  memo('feutreDessus', () =>
    pixelTexture(12, 12, (x, y) => {
      const dx = Math.abs(x - 5.5), dy = Math.abs(y - 5.5);
      if (dx < 1 && dy < 1) return FEUTRE.clair; // la pointe
      if ((dx > 1.2 && dx < 3.6 && dy < 1) || (dy > 1.2 && dy < 3.6 && dx < 1)) return FEUTRE.ombre; // les creux
      return pick(FEUTRE.tons, rnd('fd', x, y));
    }),
  );
export const feutreBordTex = (dessous = false) =>
  memo(`feutreBord:${dessous}`, () =>
    pixelTexture(26, 26, (x, y) => {
      if (dessous) return pick(FEUTRE.dessous, rnd('fbd', x, y));
      const e = Math.min(x, y, 25 - x, 25 - y);
      if (e === 0) return FEUTRE.ombre; // liseré du bord
      if (e === 1) return FEUTRE.clair;
      return rnd('fb', x, y) > 0.96 ? FEUTRE.ombre : pick(FEUTRE.tons, rnd('fb2', x, y));
    }),
  );
export const FEUTRE_INSIGNE = '#e2b93f';
/** Casquette plate de l'habitant : tweed gris-brun à chevrons. */
export const casquetteTex = (visiere = false) =>
  memo(`casquette:${visiere}`, () =>
    pixelTexture(12, 12, (x, y) => (visiere ? ((x + y) % 5 === 0 ? CIVIL.tweed[3] : CIVIL.tweed[1]) : (x + (y % 4 < 2 ? y : -y) + 12) % 4 === 0 ? CIVIL.tweed[3] : pick(CIVIL.tweed, rnd('cq', x, y)))),
  );
