import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits et visages des personnages de la vidéo 7 « le mannequin du train fantôme » (Elmer McCurdy), dessinés en code et
// mis en cache. Clés de texture : 'elmer' (vivant, 1911), 'elmer:embaume', 'elmer:fluo', 'croqueMort', 'forain',
// 'forain:b', 'technicien', 'legiste', 'curieux', 'curieuse', 'spectateur', 'spectateur:1..3'.
// La tête (peau, cheveux, yeux) est dessinée par textures.ts d'après PAL_MCCURDY / palMcCurdy ; les détails du visage
// (moustaches, bouche entrouverte d'Elmer…) par fondMcCurdy. Ce fichier n'importe PAS textures.ts (pas de boucle).

export type TenueMcCurdy = 'elmer' | 'croqueMort' | 'forain' | 'technicien' | 'legiste' | 'curieux' | 'curieuse' | 'spectateur';
export const TENUES_MCCURDY: TenueMcCurdy[] = ['elmer', 'croqueMort', 'forain', 'technicien', 'legiste', 'curieux', 'curieuse', 'spectateur'];
export type EtatElmer = 'vivant' | 'embaume' | 'fluo';
export const estTenueMcCurdy = (t: string) => (TENUES_MCCURDY as string[]).includes(t.split(':')[0]);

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

// ——— Orange fluo : chaque couleur est remplacée par un orange de même clarté (les contrastes restent lisibles) ———
const FLUO_RAMPE = ['#8a2a00', '#c24400', '#ec5f00', '#ff7a12', '#ff9a34', '#ffbe68', '#ffd998'];
export function fluo(c: string): string {
  if (!c.startsWith('#') || c.length < 7) return c;
  const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
  const L = (0.3 * r + 0.55 * g + 0.15 * b) / 255;
  const t = Math.min(1, Math.max(0, (L - 0.08) / 0.84)) * (FLUO_RAMPE.length - 1);
  return FLUO_RAMPE[Math.round(t)];
}
const fluoL = (l: string[]) => l.map(fluo);

// ——— Carnations ———
export const PAL_MCCURDY: Record<TenueMcCurdy, Pal> = {
  // Elmer vivant : hors-la-loi hâlé, cheveux bruns, grosse moustache, yeux noisette
  elmer: { peau: ['#d79f78', '#d19872', '#dca880'], peauOmbre: '#b27a57', peauClair: '#e6b58f', joues: '#d57a63', cheveux: ['#4b3122', '#553829', '#41291c', '#5c3f2d'], sourcil: '#2f1d13', iris: '#6b4a24', barbe: null },
  // croque-mort : long visage pâle, cheveux noirs plaqués
  croqueMort: { peau: ['#e6d6c6', '#dfcebe', '#ecdccc'], peauOmbre: '#bba897', peauClair: '#f3e7da', joues: '#d9b2a6', cheveux: ['#1d1a19', '#252120', '#171514', '#2c2826'], sourcil: '#141211', iris: '#3d4a52', barbe: null },
  // forains jumeaux : teint rose, cheveux noirs gominés, fine moustache
  forain: { peau: ['#efbf9a', '#e9b792', '#f2c6a3'], peauOmbre: '#cf9a77', peauClair: '#f7d0b0', joues: '#ee8f7d', cheveux: ['#231b16', '#2b211b', '#1c1612', '#33281f'], sourcil: '#18110d', iris: '#3f6b2f', barbe: null },
  // technicien de 1976 : cheveux châtains en casque, gros favoris
  technicien: { peau: ['#eab792', '#e4af8a', '#efbf9b'], peauOmbre: '#c89371', peauClair: '#f3caa8', joues: '#e8897a', cheveux: ['#7a5130', '#845936', '#6d472a', '#8e623d'], sourcil: '#4b2f1a', iris: '#4f7fae', barbe: null },
  // légiste : cheveux gris, lunettes (prop `lunettes`, mise par défaut)
  legiste: { peau: ['#ebc3a3', '#e5bb9b', '#efcaab'], peauOmbre: '#c99f80', peauClair: '#f4d3b6', joues: '#e59a88', cheveux: ['#a8a7a2', '#b5b4ae', '#9a9994', '#c2c1bb'], sourcil: '#6f6e69', iris: '#56636e', barbe: null },
  // curieux de 1910 : moustache brune
  curieux: { peau: ['#e8b48e', '#e2ac87', '#ecbc97'], peauOmbre: '#c58f6c', peauClair: '#f1c6a2', joues: '#e48a76', cheveux: ['#5d3c24', '#67442a', '#52341f', '#704b30'], sourcil: '#3a2415', iris: '#5b4734', barbe: null },
  // curieuse de 1910 : cheveux auburn relevés en chignon
  curieuse: { peau: ['#f2c9aa', '#ecc1a1', '#f5d0b3'], peauOmbre: '#d2a586', peauClair: '#f9dbc3', joues: '#f0959a', cheveux: ['#8a3f22', '#964828', '#7c371d', '#a1512f'], sourcil: '#5a2814', iris: '#4d7a37', barbe: null },
  // spectateur : variante 0 (les autres dans PEAUX_SPECTATEUR)
  spectateur: { peau: ['#e9b590', '#e3ad88', '#edbd99'], peauOmbre: '#c69170', peauClair: '#f1c7a5', joues: '#e78a77', cheveux: ['#3b2a1f', '#443126', '#33241a', '#4d382b'], sourcil: '#251810', iris: '#4f6f8f', barbe: null },
};
/** Elmer embaumé : peau de cire pâle (beige grisé, parchemin), mêmes cheveux qu'à l'état vivant (rien de décomposé). */
const PAL_EMBAUME: Pal = { ...PAL_MCCURDY.elmer, peau: ['#c9b79a', '#c2b093', '#cdbc9f'], peauOmbre: '#9c8b70', peauClair: '#d6c6aa', joues: '#b8a487', iris: '#000000' };
const PAL_FLUO: Pal = {
  peau: ['#ff8a22', '#ff8418', '#ff922c'],
  peauOmbre: '#e0600a',
  peauClair: '#ffab52',
  joues: '#ff7a12',
  cheveux: ['#d25200', '#c94c00', '#da5a06', '#cf5000'],
  sourcil: '#a83a00',
  iris: '#7a2600',
  barbe: null,
};
const PEAUX_SPECTATEUR: Pal[] = [
  PAL_MCCURDY.spectateur,
  { ...PAL_MCCURDY.spectateur, peau: ['#a8724d', '#a06b48', '#b07a54'], peauOmbre: '#845639', peauClair: '#bd8961', joues: '#c06c56', cheveux: ['#1a1513', '#221b18', '#15110f', '#2a221e'], sourcil: '#110d0b', iris: '#3d2a1a' },
  { ...PAL_MCCURDY.spectateur, peau: ['#f3cdb1', '#edc5a8', '#f6d4ba'], peauOmbre: '#d3a98b', peauClair: '#fadfc8', joues: '#f2959a', cheveux: ['#d8a24e', '#e0ad5c', '#c9933f', '#e8b866'], sourcil: '#9c6e2c', iris: '#4f86b8' },
  { ...PAL_MCCURDY.spectateur, peau: ['#d9a37c', '#d39c76', '#dfab85'], peauOmbre: '#b5805d', peauClair: '#e7b993', joues: '#d77d68', cheveux: ['#8f3a24', '#9b442b', '#7f311d', '#a64e33'], sourcil: '#5c2214', iris: '#5b4734' },
];
/** Palette d'une clé de texture de la vidéo 7. */
export function palMcCurdy(t: string): Pal {
  const [n, v] = t.split(':');
  if (n === 'elmer') return v === 'embaume' ? PAL_EMBAUME : v === 'fluo' ? PAL_FLUO : PAL_MCCURDY.elmer;
  if (n === 'spectateur') return PEAUX_SPECTATEUR[(Number(v ?? 0) || 0) % 4];
  return PAL_MCCURDY[n as TenueMcCurdy] ?? PAL_MCCURDY.spectateur;
}
/** Clé de texture d'un personnage de la vidéo 7 (état d'Elmer, variante des forains, spectateur tiré de la graine). */
export function cleMcCurdy(tenue: TenueMcCurdy, etat: EtatElmer = 'vivant', variante?: string, graine = ''): string {
  if (tenue === 'elmer') return etat === 'vivant' ? 'elmer' : `elmer:${etat}`;
  if (tenue === 'forain') return variante === 'b' ? 'forain:b' : 'forain';
  if (tenue === 'spectateur') {
    let h = 0;
    for (const ch of variante ?? graine) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const n = variante && /^\d$/.test(variante) ? Number(variante) : h % 4;
    return n === 0 ? 'spectateur' : `spectateur:${n}`;
  }
  return tenue;
}

// ——— Détails du visage (16 × 16, x = 0 à gauche de l'écran) : null = laisser textures.ts dessiner ———
const MOUSTACHE = { elmer: '#3b2518', curieux: '#4a2f1c' };
/** Bouche entrouverte d'Elmer embaumé (rangées 12-13, x 6..9) : une pièce peut y être glissée (repère 'bouche'). */
export const BOUCHE_ELMER = { x0: 6, x1: 9, y0: 12, y1: 13 };
export function fondMcCurdy(tenue: string, pal: Pal, x: number, y: number, expr: string): string | null {
  const [n, v] = tenue.split(':');
  if (!estTenueMcCurdy(tenue)) return null;
  const k = `mf${tenue}`;
  const cheveu = () => pick(pal.cheveux, rnd(k + 'h', x, y));
  if (n === 'elmer') {
    const f = v === 'fluo' ? fluo : (c: string) => c;
    // grosse moustache de bandit qui retombe en crocs
    const m = v === 'fluo' ? '#b84300' : MOUSTACHE.elmer;
    if (y === 11 && x >= 3 && x <= 12) return x === 7 || x === 8 ? f('#5a3a26') : m;
    if (y === 12 && (x === 3 || x === 4 || x === 11 || x === 12)) return m;
    if (y === 13 && (x === 3 || x === 12)) return m;
    if (v === 'embaume' || v === 'fluo') {
      // bouche légèrement entrouverte : une fente sombre, lèvre du bas éclairée
      const B = BOUCHE_ELMER;
      if (y >= B.y0 && y <= B.y1 && x >= B.x0 && x <= B.x1) return y === B.y0 ? f('#2a120c') : x === B.x0 || x === B.x1 ? f('#3d1c12') : f('#4a2216');
      if (y === B.y1 + 1 && x >= B.x0 && x <= B.x1) return pal.peauClair;
      // cernes discrets gris-mauve sous les yeux fermés, pommettes ombrées, sans rien de macabre
      if (v === 'embaume' && y === 8 && ((x >= 3 && x <= 6) || (x >= 9 && x <= 12))) return '#a99ca2';
      if (y === 10 && (x === 3 || x === 12)) return pal.peauOmbre;
    }
    // barbe de trois jours (vivant)
    if (!v && y >= 13 && (x + y) % 2 === 0 && rnd(k + 'bj', x, y) > 0.35) return pal.peauOmbre;
    return null;
  }
  if (n === 'croqueMort') {
    // cheveux plaqués avec raie, joues creuses, cernes
    if (y <= 1) return x === 5 ? pal.peauOmbre : cheveu();
    if (y === 2 && (x <= 1 || x >= 14)) return cheveu();
    if (y === 10 && (x >= 3 && x <= 5 || x >= 10 && x <= 12)) return '#cbb3b0';
    if (y >= 11 && y <= 13 && (x === 2 || x === 13)) return pal.peauOmbre;
    return null;
  }
  if (n === 'forain') {
    // fine moustache cirée, pointes relevées (b : relevées plus haut) ; cheveux gominés à raie au milieu
    if (y <= 1) return x === 7 || x === 8 ? pal.peauOmbre : cheveu();
    if (y === 11 && x >= 4 && x <= 11) return x === 7 || x === 8 ? pal.peauOmbre : pal.cheveux[0];
    if (y === 10 && (x === 3 || x === 12)) return pal.cheveux[0];
    if (v === 'b' && y === 9 && (x === 3 || x === 12)) return pal.cheveux[0];
    return null;
  }
  if (n === 'technicien') {
    // cheveux en casque (frange épaisse), longs favoris des années 1970
    if (y <= 2) return cheveu();
    if (y === 3 && x !== 7 && x !== 8 && rnd(k + 'fr', x, y) > 0.45) return cheveu();
    if ((x <= 1 || x >= 14) && y <= 10) return cheveu();
    return null;
  }
  if (n === 'legiste') {
    if (y === 2 && (x <= 3 || x >= 12)) return cheveu();
    return null;
  }
  if (n === 'curieux') {
    if (y === 11 && x >= 4 && x <= 11) return x === 7 || x === 8 ? pal.peauOmbre : MOUSTACHE.curieux;
    if (y === 12 && (x === 4 || x === 11)) return MOUSTACHE.curieux;
    return null;
  }
  if (n === 'curieuse') {
    // cheveux bouffants relevés, mèches qui encadrent le visage, joues roses, bouche rouge
    if (y <= 2) return cheveu();
    if (y === 3 && (x <= 2 || x >= 13)) return cheveu();
    if ((x === 0 || x === 15) && y <= 9) return cheveu();
    if (y === 10 && (x === 2 || x === 3 || x === 12 || x === 13)) return pal.joues;
    return null;
  }
  return null;
}

// ——— Habits ———
type Costume = {
  /** veste ouverte (redingote, costume) */
  veste?: string[];
  vesteOmbre?: string;
  chemise: string[];
  chemiseOmbre: string;
  gilet?: string[];
  /** gilet à rayures verticales [fond, rayure] */
  rayures?: [string, string];
  cravate?: string;
  /** nœud papillon */
  noeud?: string;
  foulard?: string;
  carreaux?: [string, string, string];
  /** robe (curieuse) : buste de la robe, col montant clair */
  robe?: string[];
  pantalon: string[];
  pantalonOmbre: string;
  /** fines rayures du pantalon */
  rayePantalon?: string;
  ceinture?: string;
  boucle?: string;
  /** cartouchière (Elmer vivant) */
  cartouches?: boolean;
  chaussure: [string, string];
  /** jarretières de manche (forains) */
  jarretiere?: string;
  bouton?: string;
  /** poche avec stylo (légiste) */
  stylo?: boolean;
};

const COSTUMES: Record<string, Costume> = {
  elmer: { chemise: ['#e6dcc4', '#ded3ba', '#ece3cd'], chemiseOmbre: '#bdb197', gilet: ['#5b3a24', '#553620', '#634029'], foulard: '#c42a24', pantalon: ['#6d6455', '#665d4f', '#73695a'], pantalonOmbre: '#4f483c', ceinture: '#4a2e1a', boucle: '#d7b04a', cartouches: true, chaussure: ['#5a3a22', '#2a1a10'], bouton: '#c9a24a' },
  'elmer:embaume': { veste: ['#2e2a2c', '#29262a', '#343033'], vesteOmbre: '#1c1a1c', chemise: ['#e9e5dc', '#e2ddd3', '#efebe3'], chemiseOmbre: '#bfb9ad', cravate: '#141213', pantalon: ['#2b282a', '#262426', '#302d2f'], pantalonOmbre: '#1a1819', chaussure: ['#1c1a1b', '#0e0d0e'], bouton: '#5a5658' },
  croqueMort: { veste: ['#1d1b1f', '#19171b', '#222024'], vesteOmbre: '#0f0e10', chemise: ['#f0ede6', '#e9e5dd', '#f5f2ec'], chemiseOmbre: '#c4beb2', gilet: ['#57555c', '#514f56', '#5e5c63'], cravate: '#0c0b0d', pantalon: ['#4c4a50', '#47454b', '#524f56'], pantalonOmbre: '#323035', rayePantalon: '#6f6c74', chaussure: ['#141315', '#08080a'], bouton: '#b9b6bf' },
  forain: { chemise: ['#f4f1ea', '#eeebe3', '#f8f6f1'], chemiseOmbre: '#c9c4b8', rayures: ['#f3ede0', '#c8312b'], noeud: '#1f2f78', pantalon: ['#c9b58c', '#c2ae86', '#d0bc93'], pantalonOmbre: '#9e8b66', ceinture: '#3a2618', boucle: '#d7b04a', chaussure: ['#2a1c14', '#120c08'], jarretiere: '#c8312b', bouton: '#e7c35a' },
  'forain:b': { chemise: ['#f4f1ea', '#eeebe3', '#f8f6f1'], chemiseOmbre: '#c9c4b8', rayures: ['#f3ede0', '#c8312b'], noeud: '#2d7a3a', pantalon: ['#c9b58c', '#c2ae86', '#d0bc93'], pantalonOmbre: '#9e8b66', ceinture: '#3a2618', boucle: '#d7b04a', chaussure: ['#2a1c14', '#120c08'], jarretiere: '#c8312b', bouton: '#e7c35a' },
  technicien: { chemise: ['#e8e0cf'], chemiseOmbre: '#bdb39e', carreaux: ['#c8692a', '#5a3218', '#f0c46a'], pantalon: ['#3e5b86', '#46658f', '#3a5580'], pantalonOmbre: '#2c4366', ceinture: '#5a3a22', boucle: '#cfd3d8', chaussure: ['#efece4', '#b23a2e'], bouton: '#efe6d2' },
  legiste: { veste: ['#f4f4f0', '#edede8', '#fafaf7'], vesteOmbre: '#c9cbc6', chemise: ['#b9cfe3', '#b1c8dd', '#c1d6e9'], chemiseOmbre: '#8ea6bd', cravate: '#3b4c6b', pantalon: ['#5b5e66', '#555860', '#61646c'], pantalonOmbre: '#3e4047', chaussure: ['#1e1c1c', '#0c0b0b'], bouton: '#d8dad6', stylo: true },
  curieux: { veste: ['#8a6a46', '#836342', '#91714c'], vesteOmbre: '#5f4830', chemise: ['#f1ede4', '#ebe6dc', '#f5f2eb'], chemiseOmbre: '#c7c0b2', gilet: ['#7a5c3c', '#735637', '#806241'], cravate: '#2f4a32', pantalon: ['#7d6343', '#765d3f', '#846948'], pantalonOmbre: '#5a4630', chaussure: ['#3a2416', '#1a100a'], bouton: '#3a2a1c' },
  curieuse: { chemise: ['#f6f1e6', '#f0ebdf', '#faf6ee'], chemiseOmbre: '#cfc6b4', robe: ['#5a6aa8', '#5464a1', '#6170af'], pantalon: ['#5a6aa8', '#5464a1', '#6170af'], pantalonOmbre: '#3e4a7c', ceinture: '#2e3866', boucle: '#e3c66a', chaussure: ['#2a1c18', '#120c0a'], bouton: '#f3e7c8' },
  spectateur: { chemise: ['#b8382e', '#b03229', '#c04034'], chemiseOmbre: '#7f2219', pantalon: ['#3a3f4c', '#353a46', '#404553'], pantalonOmbre: '#252933', chaussure: ['#2a2220', '#120e0d'] },
  'spectateur:1': { chemise: ['#2f8a86', '#2b827e', '#349290'], chemiseOmbre: '#1d5c59', pantalon: ['#4d4236', '#473d32', '#53473a'], pantalonOmbre: '#30281f', chaussure: ['#2a2220', '#120e0d'] },
  'spectateur:2': { chemise: ['#d6a93a', '#cfa235', '#ddb040'], chemiseOmbre: '#9a7520', pantalon: ['#3e5b86', '#46658f', '#3a5580'], pantalonOmbre: '#2c4366', chaussure: ['#efece4', '#7a7066'] },
  'spectateur:3': { chemise: ['#6b4a8f', '#654588', '#724f96'], chemiseOmbre: '#45305d', pantalon: ['#2c2a2e', '#272529', '#312f33'], pantalonOmbre: '#18171a', chaussure: ['#2a2220', '#120e0d'] },
};
const costumeDe = (t: string): Costume => COSTUMES[t] ?? COSTUMES[t === 'elmer:fluo' ? 'elmer:embaume' : t.split(':')[0]] ?? COSTUMES.spectateur;

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
export type HabitsMcCurdy = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces; tons: TonsMcCurdy };
/** Couleurs des pièces en relief (coiffes, foulard, basques, jupe), déjà passées au fluo si besoin. */
export type TonsMcCurdy = { veste: string[]; chemise: string[]; robe: string[]; foulard: string; noeud: string; pantalon: string[] };

type Peau = { peau: string[]; peauOmbre: string };

/** Tous les habits d'une clé de texture de la vidéo 7. */
export function habitsMcCurdy(cleTex: string, peau: Peau): HabitsMcCurdy {
  const estFluo = cleTex === 'elmer:fluo';
  const F = (c: string) => (estFluo ? fluo(c) : c);
  const C = costumeDe(cleTex);
  const T = (nom: string, w: number, h: number, paint: (x: number, y: number) => string) =>
    memo(`mcc:${cleTex}:${nom}`, () => {
      const t = pixelTexture(w, h, (x, y) => F(paint(x, y)));
      if (estFluo) t.userData.fluo = true;
      return t;
    });
  const k = cleTex;
  const ton = (l: string[], s: string, x: number, y: number) => pick(l, rnd(k + s, x, y));
  const chemise = (x: number, y: number) => ton(C.chemise, 'ch', x, y);
  const plaid = (x: number, y: number) => {
    const [b, l, c] = C.carreaux!;
    if (x % 5 === 2 && y % 5 === 2) return c;
    if (x % 5 === 2 || y % 5 === 2) return l;
    return rnd(k + 'pl', x, y) > 0.9 ? c : b;
  };
  const gilet = (x: number, y: number) => (C.rayures ? (x % 2 === 0 ? C.rayures[1] : C.rayures[0]) : C.gilet ? ton(C.gilet, 'gi', x, y) : chemise(x, y));
  const haut = (x: number, y: number) => (C.robe ? ton(C.robe, 'ro', x, y) : C.carreaux ? plaid(x, y) : chemise(x, y));
  const pant = (x: number, y: number) => (C.rayePantalon && x % 3 === 1 ? C.rayePantalon : ton(C.pantalon, 'pa', x, y));
  const avant = T('ta', 14, 16, (x, y) => {
    const mil = x >= 4 && x <= 9;
    // col
    if (C.robe) {
      if (y <= 1 && x >= 4 && x <= 9) return y === 0 ? C.chemise[0] : C.chemiseOmbre; // col montant de dentelle
      if ((x === 6 || x === 7) && y >= 3 && y <= 11 && y % 2 === 1) return C.bouton ?? C.chemise[0];
      if (y === 12) return x === 6 || x === 7 ? C.boucle ?? C.ceinture! : C.ceinture!;
      return haut(x, y);
    }
    if (C.foulard && y <= 2 && x >= 3 && x <= 10) return y === 2 && (x === 3 || x === 10) ? haut(x, y) : C.foulard;
    if (C.foulard && y === 3 && x >= 5 && x <= 8) return C.foulard;
    if (y <= 1 && x >= 4 && x <= 9) return x === 6 || x === 7 ? (C.noeud ?? C.cravate ?? C.chemiseOmbre) : y === 0 ? C.chemiseOmbre : C.chemise[0];
    if (C.noeud && y === 2 && x >= 5 && x <= 8) return x === 5 || x === 8 ? C.noeud : '#1a1a1a';
    // veste ouverte : pans sur les côtés, revers en diagonale
    if (C.veste) {
      const revers = y < 9 && (x === 4 - Math.floor((9 - y) / 4) + 1 || x === 9 + Math.floor((9 - y) / 4) - 1);
      if (!mil || revers) {
        if (C.stylo && x === 11 && y >= 3 && y <= 5) return y === 3 ? '#2b5bb8' : C.vesteOmbre!;
        if (C.stylo && x >= 10 && x <= 12 && y === 5) return C.vesteOmbre!;
        if (y === 15) return C.vesteOmbre!;
        return revers ? C.vesteOmbre! : ton(C.veste, 've', x, y);
      }
    } else if (C.gilet || C.rayures) {
      if (x <= 3 || x >= 10) {
        if (C.cartouches && y >= 12 && y <= 13) return (x + y) % 2 ? '#c9a24a' : C.ceinture!;
        return y >= 12 ? (y <= 13 ? C.ceinture! : pant(x, y)) : haut(x, y);
      }
    }
    // milieu : gilet / chemise, cravate, boutons
    if (C.cravate && (x === 6 || x === 7) && y >= 2 && y <= 9) return y === 9 ? (x === 6 ? C.cravate : C.chemiseOmbre) : C.cravate;
    if (y === 12 || y === 13) {
      if (C.cartouches && x !== 6 && x !== 7) return (x + y) % 2 ? '#c9a24a' : C.ceinture!;
      if (C.ceinture) return (x === 6 || x === 7) && y === 12 ? C.boucle ?? C.ceinture : C.ceinture;
    }
    if (y >= 14) return pant(x, y);
    if (C.gilet || C.rayures) {
      const g = C.veste ? y >= 3 : y >= 1;
      if (g && !(C.veste ? false : x >= 5 && x <= 8 && y < 5)) {
        if ((x === 6 || x === 7) && y >= 4 && y % 2 === 0 && y < 12) return C.bouton ?? '#333';
        if (!C.veste && (x === 5 || x === 8) && y < 12 && y >= 5) return gilet(x, y);
        return gilet(x, y);
      }
    }
    if (x === 7 && y % 3 === 1 && y > 2) return C.bouton ?? C.chemiseOmbre;
    return haut(x, y);
  });
  const cote = T('tc', 8, 16, (x, y) => {
    if (C.robe) return y === 12 ? C.ceinture! : haut(x, y);
    if (C.veste) return y === 15 ? C.vesteOmbre! : x === 4 ? C.vesteOmbre! : ton(C.veste, 'vc', x, y);
    if (y === 12 || y === 13) return C.cartouches ? ((x + y) % 2 ? '#c9a24a' : C.ceinture!) : (C.ceinture ?? haut(x, y));
    if (y >= 14) return pant(x, y);
    if (C.gilet || C.rayures) return x >= 2 && x <= 5 ? gilet(x, y) : haut(x, y);
    return haut(x, y);
  });
  const arriere = T('tr', 14, 16, (x, y) => {
    if (C.robe) return y === 12 ? C.ceinture! : y <= 1 && x >= 4 && x <= 9 ? C.chemise[0] : haut(x, y);
    if (C.veste) return y <= 1 && x >= 4 && x <= 9 ? C.vesteOmbre! : (x === 6 || x === 7) && y >= 11 ? C.vesteOmbre! : ton(C.veste, 'vr', x, y);
    if (C.foulard && y <= 4 && x >= 4 && x <= 9 && y <= 4 - Math.abs(x - 6.5) / 1.5) return C.foulard;
    if (y === 12 || y === 13) return C.ceinture ?? haut(x, y);
    if (y >= 14) return pant(x, y);
    if (C.gilet || C.rayures) return y >= 2 ? gilet(x, y) : haut(x, y);
    return haut(x, y);
  });
  const dessus = T('td', 14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? peau.peauOmbre : C.foulard && y >= 1 && y <= 6 && x >= 3 && x <= 10 ? C.foulard : C.veste ? ton(C.veste, 'vd', x, y) : haut(x, y)));
  const bassin = T('bas', 14, 8, (x, y) => pant(x, y));
  const manche = T('man', 5, 8, (x, y) => {
    if (C.veste) return y === 7 ? C.vesteOmbre! : ton(C.veste, 'vm', x, y);
    if (C.jarretiere && y === 4) return C.jarretiere;
    return y === 7 ? (C.robe ? C.chemiseOmbre : C.carreaux ? C.carreaux[1] : C.chemiseOmbre) : haut(x, y);
  });
  const avantBras = T('avb', 5, 5, (x, y) => {
    if (C.veste) return y === 4 ? C.chemise[0] : y === 3 ? C.vesteOmbre! : ton(C.veste, 'va', x, y);
    if (C.robe) return y === 4 ? C.chemise[0] : haut(x, y);
    return y === 4 ? C.chemiseOmbre : haut(x, y);
  });
  const cuisse = T('cui', 6, 8, (x, y) => (x === 0 || x === 5 ? C.pantalonOmbre : pant(x, y)));
  const tibia = T('tib', 6, 6, (x, y) => (y >= 5 ? C.pantalonOmbre : pant(x, y)));
  const chausDessus = T('chd', 6, 8, (x, y) => (y >= 6 ? C.chaussure[1] : (x === 2 || x === 3) && y >= 2 && y <= 4 && y % 2 === 0 ? C.chaussure[1] : C.chaussure[0]));
  const chausCote = T('chc', 6, 2, (_x, y) => (y === 1 ? C.chaussure[1] : C.chaussure[0]));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche,
    avantBras,
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    tons: {
      veste: (C.veste ?? C.chemise).map(F),
      chemise: C.chemise.map(F),
      robe: (C.robe ?? C.chemise).map(F),
      foulard: F(C.foulard ?? '#c42a24'),
      noeud: F(C.noeud ?? '#1a1a1a'),
      pantalon: C.pantalon.map(F),
    },
  };
}

/** Petit grain de pixels uni (coiffes, basques, jupe…) : une texture par jeu de tons. `fl` = marquée fluo (lueur). */
export function grainMcCurdy(cle: string, tons: string[], w = 8, h = 8, fl = false): THREE.Texture {
  return memo(`mccgrain:${cle}:${w}:${h}:${fl}`, () => {
    const t = pixelTexture(w, h, (x, y) => pick(fl ? fluoL(tons) : tons, rnd('mg' + cle, x, y)));
    if (fl) t.userData.fluo = true;
    return t;
  });
}
