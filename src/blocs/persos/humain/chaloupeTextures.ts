import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits et visages des personnages de la vidéo 11 « la chaloupe du William Brown » (1841-1842), dessinés en code et
// mis en cache. Clés de texture : '<tenue>:<variante>' ('emigrant:0..2', 'emigrante:0..1', 'marin1841:0..1',
// 'soeur:0..1', 'jure1842:0..2', les autres ':0'). La tête (peau, cheveux, yeux) est dessinée par textures.ts d'après
// PAL_CHALOUPE / palChaloupe ; les détails du visage (barbes, favoris, mâchoire carrée de Holmes, cheveux longs des
// femmes) par fondChaloupe ; les marques des nouvelles expressions (larmes, nez rougi de froid, rougeur de honte,
// cernes, mâchoire serrée) par traitsChaloupe, pour TOUTES les tenues. Ce fichier n'importe PAS textures.ts.
// L'enfant de la vidéo 11 est l'enfant de la vidéo 8 (tenue 'enfant', `taille` 0,6).

export type TenueChaloupe = 'emigrant' | 'emigrante' | 'marin1841' | 'holmes' | 'second' | 'capitaine' | 'frank' | 'soeur' | 'juge1842' | 'jure1842';
export const TENUES_CHALOUPE: TenueChaloupe[] = ['emigrant', 'emigrante', 'marin1841', 'holmes', 'second', 'capitaine', 'frank', 'soeur', 'juge1842', 'jure1842'];
/** Nombre de variantes de chaque tenue. */
export const VARIANTES_CHALOUPE: Record<TenueChaloupe, number> = { emigrant: 3, emigrante: 2, marin1841: 2, holmes: 1, second: 1, capitaine: 1, frank: 1, soeur: 2, juge1842: 1, jure1842: 3 };
export const estTenueChaloupe = (t: string) => (TENUES_CHALOUPE as string[]).includes(t.split(':')[0]);
/** Tenues portant une jupe longue (dessinée en relief par le Humain). */
export const aJupeChaloupe = (cle: string) => ['emigrante', 'soeur', 'juge1842'].includes(cle.split(':')[0]);

type Pal = { peau: string[]; peauOmbre: string; peauClair: string; joues: string; cheveux: string[]; sourcil: string; iris: string; barbe: string[] | null };

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture): THREE.Texture => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
};
const pick = (list: string[], t: number) => list[Math.min(list.length - 1, Math.floor(t * list.length))];

// ——— Carnations : pâles et rougies par le froid (Irlandais, Anglais, Écossais de 1841) ———
const CLAIR: Pal = { peau: ['#efc6a6', '#e9be9e', '#f3ceb0'], peauOmbre: '#cf9f80', peauClair: '#f8d9bf', joues: '#ea8f86', cheveux: ['#5a3a26', '#65432d', '#4e3220', '#704c34'], sourcil: '#3a2416', iris: '#4a6e96', barbe: null };
const ROUX: Pal = { ...CLAIR, peau: ['#f3cdb1', '#edc5a8', '#f6d4ba'], peauClair: '#fbe0c9', cheveux: ['#a8502a', '#b45a30', '#984624', '#c06838'], sourcil: '#7a3518', iris: '#4f86b8' };
const BRUN: Pal = { ...CLAIR, peau: ['#dcae8a', '#d6a683', '#e2b592'], peauOmbre: '#b98a68', peauClair: '#e9c3a2', cheveux: ['#2a1d16', '#33241b', '#241812', '#3d2b20'], sourcil: '#1a110c', iris: '#5a3e24' };
const BLOND: Pal = { ...CLAIR, cheveux: ['#c79a52', '#d1a65c', '#b98c48', '#dab468'], sourcil: '#8e6a30', iris: '#5684b0' };
const HALE: Pal = { ...BRUN, peau: ['#c99472', '#c28d6c', '#d09c7a'], peauOmbre: '#a2704f', peauClair: '#d8a886', joues: '#c86e5e' };
const GRIS: Pal = { ...CLAIR, peau: ['#ebc0a2', '#e4b89a', '#efc8ab'], cheveux: ['#9c9a96', '#aaa8a3', '#8c8a86', '#b8b6b0'], sourcil: '#6a6864', iris: '#5a6a7a' };

const PALS: Record<TenueChaloupe, Pal[]> = {
  emigrant: [CLAIR, { ...ROUX, barbe: ['#a8502a', '#984624', '#b45a30'] }, BRUN],
  emigrante: [{ ...BRUN, joues: '#e08a86' }, ROUX],
  marin1841: [HALE, { ...HALE, cheveux: ['#5a3a26', '#65432d', '#4e3220', '#704c34'], sourcil: '#3a2416' }],
  // Holmes : hâlé, cheveux noirs, sourcils épais
  holmes: [{ ...HALE, cheveux: ['#1e1612', '#261c17', '#18110e', '#2e231c'], sourcil: '#120c09', iris: '#3e3a36' }],
  second: [{ ...HALE, cheveux: ['#3a2a20', '#433126', '#33251b', '#4c382b'] }],
  capitaine: [{ ...HALE, cheveux: ['#7a7672', '#86827d', '#6c6864', '#928e88'], sourcil: '#5a5652', barbe: ['#86827d', '#7a7672', '#928e88', '#6c6864'] }],
  frank: [{ ...BLOND, joues: '#ee9488' }],
  soeur: [{ ...BLOND, joues: '#ee9488' }, { ...BLOND, cheveux: ['#b4874a', '#be9254', '#a87c40', '#c89e60'] }],
  juge1842: [GRIS],
  jure1842: [{ ...GRIS, cheveux: ['#6a5a4a', '#746454', '#5e5040', '#807060'], sourcil: '#4a3c30' }, BRUN, { ...ROUX, peau: CLAIR.peau }],
};
export const PAL_CHALOUPE: Record<TenueChaloupe, Pal> = Object.fromEntries(TENUES_CHALOUPE.map((t) => [t, PALS[t][0]])) as Record<TenueChaloupe, Pal>;
/** Variante (0…n−1) d'une clé de texture de la vidéo 11. */
export const varianteChaloupe = (cle: string) => {
  const n = cle.split(':')[0] as TenueChaloupe;
  return (Number(cle.split(':')[1] ?? 0) || 0) % (VARIANTES_CHALOUPE[n] ?? 1);
};
/** Palette d'une clé de texture de la vidéo 11. */
export function palChaloupe(cle: string): Pal {
  const n = cle.split(':')[0] as TenueChaloupe;
  return PALS[n][varianteChaloupe(cle)];
}
/** Clé de texture : `variante` '0'…, sinon tirée de la graine. */
export function cleChaloupe(tenue: TenueChaloupe, variante?: string, graine = ''): string {
  const nb = VARIANTES_CHALOUPE[tenue];
  if (nb <= 1) return `${tenue}:0`;
  let h = 0;
  for (const ch of graine) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = variante && /^\d$/.test(variante) ? Number(variante) % nb : h % nb;
  return `${tenue}:${n}`;
}

// ——— Détails du visage (16 × 16, x = 0 à gauche de l'écran) : null = laisser textures.ts dessiner ———
export function fondChaloupe(cle: string, pal: Pal, x: number, y: number, _expr: string): string | null {
  if (!estTenueChaloupe(cle)) return null;
  const n = cle.split(':')[0] as TenueChaloupe;
  const v = varianteChaloupe(cle);
  const k = `hc${cle}`;
  const ch = () => pick(pal.cheveux, rnd(k + 'h', x, y));
  const barbeJours = (seuil: number) => y >= 12 && (x + y) % 2 === 0 && rnd(k + 'bj', x, y) > seuil;
  const moustache = (c = pal.cheveux[0]) => (y === 11 && x >= 4 && x <= 11 ? (x === 7 || x === 8 ? pal.peauOmbre : c) : y === 12 && (x === 4 || x === 11) ? c : null);
  const favoris = (bas: number) => ((x <= 1 || x >= 14) && y >= 2 && y <= bas ? ch() : null);
  switch (n) {
    case 'emigrante':
    case 'soeur': {
      // cheveux séparés par une raie au milieu, longs sur les côtés (le reste est sous la coiffe ou le fichu)
      if (y <= 1) return x === 7 || x === 8 ? pal.peauOmbre : ch();
      if (y === 2 && (x <= 3 || x >= 12)) return ch();
      if ((x === 0 || x === 15) && y <= 10) return ch();
      if ((x === 1 || x === 14) && y <= 7) return ch();
      return null;
    }
    case 'holmes': {
      // mâchoire carrée (coins marqués), barbe de trois jours dense, pommettes creusées
      if (y === 15) return x <= 1 || x >= 14 ? pal.peauOmbre : rnd(k + 'm', x, y) > 0.35 ? pal.peauOmbre : null;
      if ((x === 0 || x === 15) && y >= 11) return pal.peauOmbre;
      if ((x === 1 || x === 14) && (y === 13 || y === 14)) return pal.peauOmbre;
      if ((x === 2 || x === 13) && y === 10) return pal.peauOmbre;
      if (barbeJours(0.15)) return '#5a4a40';
      if (y >= 11 && (x <= 1 || x >= 14) && rnd(k + 'f', x, y) > 0.3) return '#5a4a40';
      return null;
    }
    case 'capitaine':
      // barbe pleine grise (dessinée par textures.ts d'après pal.barbe) + moustache
      return moustache(pal.cheveux[2]) ?? null;
    case 'second': {
      const m = moustache(pal.cheveux[0]);
      if (m) return m;
      return favoris(8) ?? (barbeJours(0.5) ? pal.peauOmbre : null);
    }
    case 'marin1841':
      if (v === 1) return moustache(pal.cheveux[3]) ?? favoris(7) ?? null;
      return barbeJours(0.3) ? pal.peauOmbre : null;
    case 'emigrant':
      if (v === 0) return moustache(pal.cheveux[1]) ?? (barbeJours(0.55) ? pal.peauOmbre : null);
      if (v === 2) return barbeJours(0.4) ? pal.peauOmbre : null;
      return null; // v1 : barbe rousse courte (pal.barbe)
    case 'frank':
      // jeune, imberbe, quelques taches de rousseur
      if ((y === 9 || y === 10) && (x === 2 || x === 4 || x === 11 || x === 13)) return '#dda080';
      return null;
    case 'juge1842':
      // cheveux gris dégarnis sur le front, longs favoris gris jusqu'à la mâchoire
      if (y === 0) return ch();
      if (y === 1) return x <= 3 || x >= 12 ? ch() : pal.peauOmbre;
      if ((x <= 1 || x >= 14) && y <= 13) return ch();
      if ((x === 2 || x === 13) && y >= 8 && y <= 13) return ch();
      return null;
    case 'jure1842': {
      const f = favoris(v === 1 ? 12 : 10);
      if (f) return f;
      if ((x === 2 || x === 13) && y >= 7 && y <= (v === 1 ? 12 : 9)) return ch();
      if (v === 2) return moustache(pal.cheveux[0]);
      return null;
    }
  }
  return null;
}

/**
 * Marques des expressions de la vidéo 11, posées par-dessus les traits (toutes tenues) : `get`/`put` lisent et écrivent
 * le visage 16 × 16 ; `levre` = couleur des lèvres.
 */
export function traitsChaloupe(expr: string, pal: Pal, get: (x: number, y: number) => string | undefined, put: (x: number, y: number, c: string) => void, levre: string) {
  const vide = (x: number, y: number) => get(x, y) === undefined;
  const fond = (x: number, y: number, c: string) => {
    if (vide(x, y)) put(x, y, c);
  };
  switch (expr) {
    case 'froid':
      // nez et pommettes rougis, lèvres bleuies
      put(7, 9, '#e0727a');
      put(8, 9, '#f2a0a4');
      put(7, 10, '#c85a64');
      put(8, 10, '#d8646e');
      for (const x of [2, 3, 12, 13]) for (const y of [10, 11]) fond(x, y, '#e8909a');
      for (let y = 10; y <= 14; y++) for (let x = 3; x <= 12; x++) if (get(x, y) === levre) put(x, y, '#5e5482');
      break;
    case 'supplie':
      // larmes au bord des yeux, qui coulent ; second reflet dans l'œil (yeux mouillés)
      put(4, 10, '#a8dcff');
      put(4, 11, '#cdeeff');
      put(11, 10, '#a8dcff');
      put(11, 11, '#cdeeff');
      put(11, 12, '#a8dcff');
      put(5, 8, '#ffffff');
      put(10, 8, '#ffffff');
      break;
    case 'honte':
      for (let y = 9; y <= 11; y++) for (const x of [1, 2, 3, 12, 13, 14]) fond(x, y, '#e57f82');
      break;
    case 'resigne':
      // cernes sous les yeux
      for (const x of [3, 4, 5, 6, 9, 10, 11, 12]) fond(x, 10, pal.peauOmbre);
      break;
    case 'peur':
      // goutte de sueur froide à la tempe, teint plus blanc autour des yeux
      put(14, 3, '#cdeeff');
      put(14, 4, '#a8dcff');
      for (const x of [2, 7, 8, 13]) fond(x, 7, pal.peauClair);
      break;
    case 'determine':
      // mâchoire serrée : muscles aux coins de la mâchoire, sillon sous la lèvre
      fond(2, 13, pal.peauOmbre);
      fond(2, 14, pal.peauOmbre);
      fond(13, 13, pal.peauOmbre);
      fond(13, 14, pal.peauOmbre);
      fond(7, 14, pal.peauOmbre);
      fond(8, 14, pal.peauOmbre);
      break;
  }
}

// ——— Habits ———
type Costume = {
  /** veste, caban, redingote, manteau ou robe (le haut) */
  haut: string[];
  hautOmbre: string;
  /** devant : 'ouvert' (veste ouverte sur gilet/chemise), 'croise' (caban croisé à deux rangs), 'droit' (une rangée), 'robe', 'toge' */
  coupe: 'ouvert' | 'croise' | 'droit' | 'robe' | 'toge';
  chemise: string[];
  gilet?: string[];
  /** foulard, cravate haute ou rabat au col */
  col?: string;
  /** tablier (émigrante) */
  tablier?: string[];
  pieces?: string;
  bouton: string;
  /** galons dorés (capitaine) */
  galon?: string;
  /** jupe ou toge : la couleur des jambes ; sinon le pantalon */
  bas: string[];
  basOmbre: string;
  /** manteau long : les cuisses sont du manteau */
  long?: boolean;
  chaussure: [string, string];
  /** châle (relief) */
  chale?: string[];
};
const BRUN_V = ['#6a4c34', '#634730', '#715238', '#5c422c'];
const OLIVE = ['#5a5a3a', '#545436', '#60603f', '#4e4e33'];
const BLEU_GRIS = ['#4e5a66', '#48545f', '#54606c', '#43505a'];
const MARINE = ['#232c40', '#202839', '#273148', '#1c2434'];
const NOIR = ['#1c1a1c', '#201e20', '#181618', '#252225'];
const ECRU = ['#d9cfb6', '#d2c8ae', '#e0d6be'];
const TOILE = ['#b8ab88', '#b0a380', '#c0b390'];
const COSTUMES: Record<TenueChaloupe, Costume[]> = {
  emigrant: [
    { haut: BRUN_V, hautOmbre: '#432f20', coupe: 'ouvert', chemise: ECRU, gilet: ['#5e5a54', '#58544e', '#646059'], pieces: '#7a6a4a', bouton: '#3a2a1c', bas: ['#5e5446', '#585040', '#64594b'], basOmbre: '#3e372d', chaussure: ['#3a2a1e', '#22180f'] },
    { haut: OLIVE, hautOmbre: '#3a3a24', coupe: 'ouvert', chemise: ['#c9c2ae', '#c2bba7', '#d0c9b5'], gilet: ['#6a4a30', '#64462d', '#704f34'], pieces: '#4a4a30', bouton: '#2a2018', bas: ['#4a4038', '#443a33', '#50463d'], basOmbre: '#2e2823', chaussure: ['#2e2016', '#1a120c'] },
    { haut: BLEU_GRIS, hautOmbre: '#323b44', coupe: 'ouvert', chemise: ECRU, col: '#a8382c', pieces: '#6a7480', bouton: '#2a2420', bas: ['#6a5a44', '#645540', '#705f48'], basOmbre: '#463b2c', chaussure: ['#3a2a1e', '#22180f'] },
  ],
  emigrante: [
    { haut: ['#5a3e30', '#55392c', '#604334'], hautOmbre: '#3a271e', coupe: 'robe', chemise: ECRU, tablier: ['#cfc4a8', '#c8bda1', '#d6cbb0'], bouton: '#2a1c14', bas: ['#5a3e30', '#55392c', '#604334'], basOmbre: '#3a271e', chaussure: ['#2a1c14', '#150e0a'], chale: ['#8e3a2c', '#863628', '#963f30', '#7c3226'] },
    { haut: ['#4c5468', '#475063', '#525a6e'], hautOmbre: '#30364a', coupe: 'robe', chemise: ECRU, bouton: '#1e1e24', bas: ['#4c5468', '#475063', '#525a6e'], basOmbre: '#30364a', chaussure: ['#2a1c14', '#150e0a'], chale: ['#8a6a3a', '#826236', '#927240', '#6e5430'] },
  ],
  marin1841: [
    { haut: MARINE, hautOmbre: '#141a28', coupe: 'croise', chemise: ['#3a4a6a', '#364564', '#3e4f70'], bouton: '#1a1a1a', bas: TOILE, basOmbre: '#8a7f62', chaussure: ['#241a12', '#140e0a'] },
    { haut: ['#4a3a2c', '#453628', '#503f30'], hautOmbre: '#2e241a', coupe: 'croise', chemise: ['#e6e0d0', '#2a3a5a', '#e6e0d0'], bouton: '#c9b070', bas: ['#2a3040', '#262c3b', '#2e3445'], basOmbre: '#1a1e28', chaussure: ['#241a12', '#140e0a'] },
  ],
  holmes: [{ haut: ['#1e2638', '#1b2233', '#222a3e', '#192030'], hautOmbre: '#10141e', coupe: 'croise', chemise: ['#5a5650', '#545049', '#605c55'], bouton: '#2a2a2a', bas: ['#3a3a40', '#36363b', '#3e3e45'], basOmbre: '#24242a', chaussure: ['#241a12', '#140e0a'] }],
  second: [{ haut: ['#1a2030', '#181d2c', '#1d2435'], hautOmbre: '#0e121c', coupe: 'droit', chemise: ['#e6e0d0'], col: '#1a1a1a', bouton: '#c9a24a', long: true, bas: ['#2a2e38', '#262a34', '#2e323c'], basOmbre: '#1a1d24', chaussure: ['#1e1610', '#100c08'] }],
  capitaine: [{ haut: ['#162038', '#141d33', '#19243e'], hautOmbre: '#0c1222', coupe: 'croise', chemise: ['#f2eee4'], col: '#f2eee4', bouton: '#e0b84a', galon: '#d9b04a', long: true, bas: ['#1c2234', '#1a2030', '#1f2638'], basOmbre: '#10141e', chaussure: ['#1a1410', '#0c0a08'] }],
  frank: [{ haut: ['#8a6a44', '#836440', '#917049', '#7c5e3c'], hautOmbre: '#5e4630', coupe: 'ouvert', chemise: ['#e6dfcc', '#dfd8c4', '#ece6d4'], gilet: ['#4a4a52', '#45454d', '#505058'], pieces: '#6e5236', bouton: '#2a2018', bas: ['#5a5048', '#544a42', '#605650'], basOmbre: '#3a332e', chaussure: ['#3a2a1e', '#22180f'] }],
  soeur: [
    { haut: ['#6a6a6e', '#646468', '#707074'], hautOmbre: '#46464a', coupe: 'robe', chemise: ECRU, tablier: ['#d8d0bc', '#d0c8b4', '#e0d8c4'], bouton: '#2a2a2e', bas: ['#6a6a6e', '#646468', '#707074'], basOmbre: '#46464a', chaussure: ['#2a1c14', '#150e0a'], chale: ['#3a5a8e', '#365486', '#3e6096', '#304e7c'] },
    { haut: ['#6a4a36', '#644532', '#704f3a'], hautOmbre: '#463022', coupe: 'robe', chemise: ECRU, bouton: '#2a1c14', bas: ['#6a4a36', '#644532', '#704f3a'], basOmbre: '#463022', chaussure: ['#2a1c14', '#150e0a'], chale: ['#3e6e44', '#3a6840', '#427448', '#34603a'] },
  ],
  juge1842: [{ haut: NOIR, hautOmbre: '#0c0b0c', coupe: 'toge', chemise: ['#f4f0e6'], col: '#f4f0e6', bouton: '#0c0b0c', bas: NOIR, basOmbre: '#0c0b0c', chaussure: ['#141012', '#0a0809'] }],
  jure1842: [
    { haut: ['#24222a', '#211f27', '#27252e'], hautOmbre: '#141318', coupe: 'ouvert', chemise: ['#f2eee4'], gilet: ['#6a5a3a', '#645536', '#705f3e'], col: '#f2eee4', bouton: '#c9b070', long: true, bas: ['#4a4a4e', '#45454a', '#505054'], basOmbre: '#2e2e32', chaussure: ['#1a1410', '#0c0a08'] },
    { haut: ['#4e3a2a', '#493627', '#533e2d'], hautOmbre: '#30241a', coupe: 'ouvert', chemise: ['#f2eee4'], gilet: ['#8a7a5a', '#837354', '#918160'], col: '#f2eee4', bouton: '#2a2018', long: true, bas: ['#5a5446', '#554f42', '#60594b'], basOmbre: '#3a362d', chaussure: ['#1a1410', '#0c0a08'] },
    { haut: ['#24402e', '#213c2b', '#284532'], hautOmbre: '#14261b', coupe: 'ouvert', chemise: ['#f2eee4'], gilet: ['#7a2a2a', '#732727', '#812e2e'], col: '#1a1a1a', bouton: '#c9b070', long: true, bas: ['#3e3a34', '#3a3630', '#423e38'], basOmbre: '#26231f', chaussure: ['#1a1410', '#0c0a08'] },
  ],
};
const costumeDe = (cle: string): Costume => COSTUMES[cle.split(':')[0] as TenueChaloupe][varianteChaloupe(cle)];

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
/** Couleurs des pièces en relief (châle, jupe, col, galons…). */
export type TonsChaloupe = { haut: string[]; hautOmbre: string; bas: string[]; chale: string[] | null; col: string | null; galon: string | null; bouton: string; coupe: Costume['coupe'] };
export type HabitsChaloupe = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces; tons: TonsChaloupe };
type Peau = { peau: string[]; peauOmbre: string; peauClair: string };

/** Tous les habits d'une clé de texture de la vidéo 11. */
export function habitsChaloupe(cleTex: string, peau: Peau): HabitsChaloupe {
  const C = costumeDe(cleTex);
  const T = (nom: string, w: number, h: number, paint: (x: number, y: number) => string) => memo(`cha:${cleTex}:${nom}`, () => pixelTexture(w, h, paint));
  const k = cleTex;
  const ton = (l: string[], s: string, x: number, y: number) => pick(l, rnd(k + s, x, y));
  const haut = (x: number, y: number) => {
    // tissu usé : une pièce rapiécée par-ci par-là
    if (C.pieces && rnd(k + 'pc', Math.floor(x / 3), Math.floor(y / 3)) > 0.93) return C.pieces;
    return ton(C.haut, 'ha', x, y);
  };
  const chemise = (x: number, y: number) => ton(C.chemise, 'ch', x, y);
  const bas = (x: number, y: number) => ton(C.bas, 'ba', x, y);
  // ——— devant du buste (14 × 16, y = 0 aux épaules) ———
  const avant = T('ta', 14, 16, (x, y) => {
    switch (C.coupe) {
      case 'ouvert': {
        if (y >= 14) return C.long ? haut(x, y) : bas(x, y);
        const bordV = 4 + Math.floor(y / 6); // revers qui s'écartent
        if (x < bordV - 1 || x > 13 - bordV + 1) return x === bordV - 2 || x === 13 - bordV + 2 ? C.hautOmbre : haut(x, y);
        if (y <= 1) return C.col && x >= 5 && x <= 8 ? C.col : chemise(x, y);
        if (C.gilet && y >= 3) return (x === 6 || x === 7) && y % 3 === 0 ? C.bouton : ton(C.gilet, 'gi', x, y);
        if (C.col && y === 2 && x >= 6 && x <= 7) return C.col;
        return chemise(x, y);
      }
      case 'croise': {
        if (y >= 14) return C.long ? haut(x, y) : bas(x, y);
        // col en V (tricot ou chemise), revers, deux rangées de boutons
        if (y <= 2 && x >= 6 - (2 - y) && x <= 7 + (2 - y)) return C.col && y === 0 ? C.col : chemise(x, y);
        if (y <= 4 && (x === 5 - Math.max(0, 2 - y) || x === 8 + Math.max(0, 2 - y))) return C.hautOmbre;
        if ((x === 4 || x === 9) && y >= 5 && y <= 12 && (y - 5) % 3 === 0) return C.bouton;
        if (C.galon && (y === 13 || ((x === 0 || x === 13) && y >= 10))) return C.galon;
        return haut(x, y);
      }
      case 'droit': {
        if (y <= 1 && x >= 5 && x <= 8) return x === 6 || x === 7 ? C.col ?? chemise(x, y) : chemise(x, y);
        if ((x === 6 || x === 7) && y >= 3 && y % 3 === 0) return C.bouton;
        if (x === 6 && y >= 2) return C.hautOmbre;
        if (y === 13) return C.hautOmbre; // ceinture du manteau
        return haut(x, y);
      }
      case 'robe': {
        // corsage à petit col, rangée de boutons, tablier
        if (y === 0 && x >= 5 && x <= 8) return chemise(x, y);
        if (C.tablier && y >= 11 && x >= 3 && x <= 10) return y === 11 ? ton(C.tablier, 'tb', x, y) : ton(C.tablier, 'tb', x, y);
        if (y === 11) return C.hautOmbre; // taille
        if ((x === 6 || x === 7) && y >= 1 && y <= 10 && y % 2 === 1) return C.bouton;
        return haut(x, y);
      }
      case 'toge': {
        // toge noire à plis, rabat blanc
        if (y <= 3 && (x === 6 || x === 7)) return C.col!;
        if (y <= 1 && x >= 5 && x <= 8) return C.col!;
        if ((x === 3 || x === 10) && y >= 2) return C.hautOmbre;
        if ((x === 5 || x === 8) && y >= 5 && rnd(k + 'pl', x, y) > 0.4) return '#2c2a2c';
        return haut(x, y);
      }
    }
  });
  const cote = T('tc', 8, 16, (x, y) => {
    if (C.coupe === 'robe') return y === 11 ? C.hautOmbre : haut(x, y);
    if (y >= 14 && !C.long && C.coupe !== 'toge') return bas(x, y);
    if (y === 9 && x >= 2 && x <= 5 && C.coupe !== 'toge') return C.hautOmbre; // poche
    return haut(x, y);
  });
  const arriere = T('tr', 14, 16, (x, y) => {
    if (C.coupe === 'robe') return y === 11 ? C.hautOmbre : haut(x, y);
    if (y >= 14 && !C.long && C.coupe !== 'toge') return bas(x, y);
    if (y <= 1) return C.hautOmbre; // col relevé dans la nuque
    if ((x === 6 || x === 7) && y >= 12 && C.long) return C.hautOmbre; // fente du manteau
    return haut(x, y);
  });
  const dessus = T('td', 14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? peau.peauOmbre : C.col && x >= 4 && x <= 9 && (y === 1 || y === 6) ? C.col : haut(x, y)));
  const bassin = T('bas', 14, 8, (x, y) => (C.long ? haut(x, y) : bas(x, y)));
  const manche = T('man', 5, 8, (x, y) => (C.galon && y === 0 ? C.galon : y === 7 ? C.hautOmbre : haut(x, y)));
  const avantBras = T('avb', 5, 5, (x, y) => (y === 4 ? (C.galon ? C.galon : C.hautOmbre) : haut(x, y)));
  const cuisse = T('cui', 6, 8, (x, y) => {
    if (C.long && y <= 5) return x === 0 || x === 5 ? C.hautOmbre : haut(x, y);
    return x === 0 || x === 5 ? C.basOmbre : bas(x, y);
  });
  const tibia = T('tib', 6, 6, (x, y) => (y >= 5 ? C.basOmbre : (x === 0 || x === 5) && y > 1 ? C.basOmbre : bas(x, y)));
  const chausDessus = T('chd', 6, 8, (x, y) => (y >= 6 ? C.chaussure[1] : (x === 2 || x === 3) && y >= 2 && y <= 4 && y % 2 === 0 ? C.chaussure[1] : C.chaussure[0]));
  const chausCote = T('chc', 6, 2, (_x, y) => (y === 1 ? C.chaussure[1] : C.chaussure[0]));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche,
    avantBras,
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    tons: { haut: C.haut, hautOmbre: C.hautOmbre, bas: C.bas, chale: C.chale ?? null, col: C.col ?? null, galon: C.galon ?? null, bouton: C.bouton, coupe: C.coupe },
  };
}

/** Petit grain de pixels uni (coiffes, châle, objets) : une texture par jeu de tons. */
export function grainChaloupe(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`chagrain:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('cg' + cle, x, y))));
}
/** Texture dessinée à la main, mise en cache par clé. */
export function texChaloupe(cle: string, w: number, h: number, paint: (x: number, y: number) => string): THREE.Texture {
  return memo(`chatex:${cle}`, () => pixelTexture(w, h, paint));
}
