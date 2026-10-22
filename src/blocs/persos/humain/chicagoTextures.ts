import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits et visages des personnages de la vidéo 8 « Chicago a soulevé ses immeubles » (1860), dessinés en code et mis
// en cache. Clés de texture : 'ouvrier1860:0..3' (4 variantes), 'contremaitre', 'client', 'pere', 'mere', 'enfant',
// 'passant', 'commis'. La tête (peau, cheveux, yeux) est dessinée par textures.ts d'après PAL_CHICAGO / palChicago ; les
// détails du visage (moustaches, favoris, taches de rousseur) par fondChicago. Ce fichier n'importe PAS textures.ts.

export type TenueChicago = 'ouvrier1860' | 'contremaitre' | 'client' | 'pere' | 'mere' | 'enfant' | 'passant' | 'commis';
export const TENUES_CHICAGO: TenueChicago[] = ['ouvrier1860', 'contremaitre', 'client', 'pere', 'mere', 'enfant', 'passant', 'commis'];
export const estTenueChicago = (t: string) => (TENUES_CHICAGO as string[]).includes(t.split(':')[0]);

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

// ——— Carnations ———
export const PAL_CHICAGO: Record<TenueChicago, Pal> = {
  // ouvrier : variante 0 (les autres dans PEAUX_OUVRIER_1860)
  ouvrier1860: { peau: ['#e0a47c', '#d99d76', '#e5ac85'], peauOmbre: '#b97d5a', peauClair: '#eab993', joues: '#d97e66', cheveux: ['#4e3322', '#573a28', '#452d1e', '#5e412e'], sourcil: '#33201a', iris: '#5b4a2e', barbe: null },
  // contremaître : teint rougeaud, poivre et sel, grosse moustache
  contremaitre: { peau: ['#e39c78', '#dc9572', '#e8a581'], peauOmbre: '#bb7656', peauClair: '#efb492', joues: '#d8705c', cheveux: ['#6d635a', '#7a7067', '#5f564e', '#8a8077'], sourcil: '#3e3630', iris: '#4a5a6a', barbe: null },
  // client de l'hôtel : pâle et digne, châtain grisonnant, favoris
  client: { peau: ['#f0cdb2', '#eac5aa', '#f4d4bb'], peauOmbre: '#cfa78a', peauClair: '#f8dfca', joues: '#ec9f92', cheveux: ['#6e5546', '#7b6152', '#5f493c', '#9a8a80'], sourcil: '#3f2e24', iris: '#4f6f8f', barbe: null },
  // père : barbe courte brune
  pere: { peau: ['#e2ab88', '#dba482', '#e7b390'], peauOmbre: '#bf8a68', peauClair: '#efc2a0', joues: '#de8a74', cheveux: ['#4f3220', '#593a27', '#45291a', '#61412c'], sourcil: '#2e1c12', iris: '#5b4734', barbe: ['#4a2f1e', '#553824', '#3f2818'] },
  // mère : châtain foncé, chignon, joues roses
  mere: { peau: ['#f3caab', '#edc2a3', '#f6d1b5'], peauOmbre: '#d3a586', peauClair: '#fadbc3', joues: '#f0959a', cheveux: ['#5c3622', '#673e28', '#512f1d', '#70452c'], sourcil: '#3d2214', iris: '#4d7a37', barbe: null },
  // enfant : blond paille, taches de rousseur
  enfant: { peau: ['#f5d0b4', '#efc8ac', '#f8d7bd'], peauOmbre: '#d6ab8e', peauClair: '#fde2cc', joues: '#f4908f', cheveux: ['#d9a94f', '#e2b45c', '#cc9b44', '#e9c06a'], sourcil: '#a8782e', iris: '#4f86b8', barbe: null },
  // passant de S04 : teint un peu verdâtre (il a la nausée), fine moustache
  passant: { peau: ['#dcc3a2', '#d5bc9b', '#e1caab'], peauOmbre: '#b39d7e', peauClair: '#e8d6ba', joues: '#c9a48c', cheveux: ['#2b2420', '#342b26', '#241e1a', '#3c322c'], sourcil: '#1c1612', iris: '#56636e', barbe: null },
  // commis : cheveux noirs gominés à raie, petite moustache
  commis: { peau: ['#ecbf9c', '#e6b795', '#f0c7a5'], peauOmbre: '#c99a78', peauClair: '#f5d2b3', joues: '#e98e7c', cheveux: ['#1f1915', '#27201b', '#191411', '#2f2620'], sourcil: '#140f0c', iris: '#3f6b2f', barbe: null },
};
const PEAUX_OUVRIER_1860: Pal[] = [
  PAL_CHICAGO.ouvrier1860,
  // 1 : peau foncée, cheveux noirs, barbe courte
  { ...PAL_CHICAGO.ouvrier1860, peau: ['#9c6a46', '#946442', '#a6724d'], peauOmbre: '#7a4e31', peauClair: '#b5835c', joues: '#b06650', cheveux: ['#1b1614', '#221c19', '#161210', '#2a231f'], sourcil: '#100c0a', iris: '#3d2a1a', barbe: ['#1e1916', '#26201c', '#171311'] },
  // 2 : jeune roux, taches de rousseur
  { ...PAL_CHICAGO.ouvrier1860, peau: ['#f0c3a1', '#eabb99', '#f4caa9'], peauOmbre: '#cf9d7c', peauClair: '#f8d6b9', joues: '#ee8f84', cheveux: ['#b0532a', '#bc5d31', '#a04824', '#c86a3a'], sourcil: '#7a3518', iris: '#4f7fae' },
  // 3 : mat, châtain grisonnant, gros favoris
  { ...PAL_CHICAGO.ouvrier1860, peau: ['#c98e65', '#c2875f', '#d0966c'], peauOmbre: '#a26b47', peauClair: '#d9a57c', joues: '#c87460', cheveux: ['#6b5444', '#77604f', '#5e483a', '#8d7a6c'], sourcil: '#3f2f24', iris: '#5b4a2e' },
];
/** Palette d'une clé de texture de la vidéo 8. */
export function palChicago(t: string): Pal {
  const [n, v] = t.split(':');
  if (n === 'ouvrier1860') return PEAUX_OUVRIER_1860[(Number(v ?? 0) || 0) % 4];
  return PAL_CHICAGO[n as TenueChicago] ?? PAL_CHICAGO.ouvrier1860;
}
/** Clé de texture : l'ouvrier de 1860 a 4 variantes (`variante` '0'…'3', sinon tirée de la graine). */
export function cleChicago(tenue: TenueChicago, variante?: string, graine = ''): string {
  if (tenue !== 'ouvrier1860') return tenue;
  let h = 0;
  for (const ch of graine) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = variante && /^\d$/.test(variante) ? Number(variante) % 4 : h % 4;
  return `ouvrier1860:${n}`;
}
/** Variante (0…3) d'une clé d'ouvrier de 1860 (0 pour les autres). */
export const varianteChicago = (cle: string) => (cle.startsWith('ouvrier1860') ? (Number(cle.split(':')[1] ?? 0) || 0) % 4 : 0);

// ——— Détails du visage (16 × 16, x = 0 à gauche de l'écran) : null = laisser textures.ts dessiner ———
export function fondChicago(tenue: string, pal: Pal, x: number, y: number, expr: string): string | null {
  const [n] = tenue.split(':');
  if (!estTenueChicago(tenue)) return null;
  const k = `cf${tenue}`;
  const cheveu = () => pick(pal.cheveux, rnd(k + 'h', x, y));
  const rousseur = (y === 9 || y === 10) && (x === 2 || x === 4 || x === 11 || x === 13 || (y === 10 && (x === 3 || x === 12)));
  if (n === 'ouvrier1860') {
    const v = varianteChicago(tenue);
    if (v === 0) {
      // moustache brune en brosse
      if (y === 11 && x >= 4 && x <= 11) return x === 7 || x === 8 ? pal.cheveux[3] : pal.cheveux[0];
      if (y === 12 && (x === 4 || x === 11)) return pal.cheveux[0];
    }
    if (v === 2 && rousseur) return '#d9906a';
    if (v === 3) {
      // gros favoris qui descendent jusqu'à la mâchoire
      if ((x <= 1 || x >= 14) && y <= 12) return cheveu();
      if ((x === 2 || x === 13) && y >= 6 && y <= 11) return cheveu();
    }
    // barbe de deux jours (sauf le jeune roux)
    if (v !== 2 && y >= 13 && (x + y) % 2 === 0 && rnd(k + 'bj', x, y) > 0.4) return pal.peauOmbre;
    return null;
  }
  if (n === 'contremaitre') {
    // GROSSE moustache de morse (le relief est ajouté par chicagoTenue), sourcils broussailleux
    const m = '#4a3a30';
    if (y === 11 && x >= 2 && x <= 13) return x === 7 || x === 8 ? '#5c4a3e' : m;
    if (y === 12 && (x <= 4 || x >= 11) && x >= 2 && x <= 13) return m;
    if (y === 13 && (x === 2 || x === 3 || x === 12 || x === 13)) return m;
    if (y === 10 && (x === 3 || x === 12)) return pal.joues;
    return null;
  }
  if (n === 'client') {
    // favoris « côtelettes » le long des joues, grisonnants au bout
    if ((x <= 1 || x >= 14) && y <= 12) return y >= 10 ? pal.cheveux[3] : cheveu();
    if ((x === 2 || x === 13) && y >= 7 && y <= 12) return y >= 11 ? pal.cheveux[3] : cheveu();
    if ((x === 3 || x === 12) && y >= 10 && y <= 12) return pal.cheveux[3];
    if (y <= 1) return x === 4 ? pal.peauOmbre : cheveu(); // raie de côté
    return null;
  }
  if (n === 'pere') return null; // barbe courte : pal.barbe (dessin commun)
  if (n === 'mere') {
    if (y <= 2) return cheveu();
    if (y === 3 && (x <= 2 || x >= 13)) return cheveu();
    if ((x === 0 || x === 15) && y <= 8) return cheveu();
    if (y === 10 && (x === 2 || x === 3 || x === 12 || x === 13)) return pal.joues;
    return null;
  }
  if (n === 'enfant') {
    // mèches en bataille, taches de rousseur, joues toujours roses
    if (y <= 1) return cheveu();
    if (y === 2 && (x <= 2 || x >= 13 || x === 6 || x === 9 || x === 10)) return cheveu();
    if (y === 3 && (x === 9 || x === 0 || x === 15)) return cheveu();
    if (rousseur) return '#e3a07a';
    if (y === 11 && (x === 2 || x === 3 || x === 12 || x === 13)) return pal.joues;
    return null;
  }
  if (n === 'passant') {
    if (y === 11 && x >= 5 && x <= 10) return x === 7 || x === 8 ? pal.peauOmbre : pal.cheveux[0];
    if (y === 8 && ((x >= 3 && x <= 6) || (x >= 9 && x <= 12))) return '#c2ab8c'; // cernes
    return null;
  }
  if (n === 'commis') {
    // cheveux gominés, raie au milieu ; petite moustache
    if (y <= 1) return x === 7 || x === 8 ? pal.peauOmbre : cheveu();
    if (y === 11 && x >= 5 && x <= 10) return x === 7 || x === 8 ? pal.peauOmbre : pal.cheveux[0];
    return null;
  }
  return null;
}

// ——— Habits ———
type Costume = {
  chemise: string[];
  chemiseOmbre: string;
  /** fines rayures verticales de la chemise */
  rayure?: string;
  /** manches retroussées : avant-bras nus */
  retrousse?: boolean;
  bretelles?: string;
  gilet?: string[];
  giletOmbre?: string;
  /** veste ouverte ou redingote */
  veste?: string[];
  vesteOmbre?: string;
  cravate?: string;
  /** chaîne de montre dorée en travers du gilet */
  chaine?: boolean;
  /** bavette blanche du tablier (le pan est en relief) */
  tablier?: string[];
  jarretiere?: string;
  /** robe : buste de la robe, col de dentelle */
  robe?: string[];
  pantalon: string[];
  pantalonOmbre: string;
  raye?: string;
  ceinture?: string;
  /** bottes (le tibia est en cuir) : [cuir, ombre] */
  bottes?: [string, string];
  /** culottes courtes : chaussettes sur le tibia */
  chaussette?: string;
  chaussure: [string, string];
  bouton?: string;
  /** pièce rapiécée sur le pantalon (ouvriers) */
  piece?: string;
};

const OUVRIERS: Costume[] = [
  { chemise: ['#e9e1cc', '#e3dac4', '#eee7d4'], chemiseOmbre: '#c2b89e', retrousse: true, bretelles: '#5c2a22', pantalon: ['#6e4f37', '#674a33', '#75553c'], pantalonOmbre: '#4c3524', bottes: ['#3e2a1c', '#2a1c12'], chaussure: ['#3e2a1c', '#21160e'], bouton: '#d8cfb8', piece: '#7d6548' },
  { chemise: ['#b8c7d6', '#b1c0cf', '#c0cedc'], chemiseOmbre: '#8c9cad', retrousse: true, bretelles: '#2a2420', pantalon: ['#5d4a37', '#574533', '#64503c'], pantalonOmbre: '#3e3124', bottes: ['#33241a', '#1f150e'], chaussure: ['#33241a', '#1a120c'], bouton: '#e3e6ea' },
  { chemise: ['#e2d2ae', '#dccba7', '#e8d9b6'], chemiseOmbre: '#b9a782', rayure: '#b9a37a', retrousse: true, bretelles: '#6b4426', pantalon: ['#77593d', '#705339', '#7e6042'], pantalonOmbre: '#523c28', bottes: ['#4a321f', '#2f2014'], chaussure: ['#4a321f', '#25190f'], bouton: '#f0e6cc', piece: '#5c5a4a' },
  { chemise: ['#c9c6bd', '#c2bfb6', '#cfccc4'], chemiseOmbre: '#9f9b91', retrousse: true, bretelles: '#3a4a2e', pantalon: ['#614a35', '#5b4532', '#684f39'], pantalonOmbre: '#423223', bottes: ['#3a2a1e', '#251a12'], chaussure: ['#3a2a1e', '#1e150e'], bouton: '#e4e1d8' },
];
const COSTUMES: Record<string, Costume> = {
  contremaitre: { chemise: ['#f1ede4', '#ebe6dc', '#f5f2eb'], chemiseOmbre: '#c7c0b2', retrousse: true, gilet: ['#3f5a3e', '#3a5439', '#456144'], giletOmbre: '#2b3e2a', cravate: '#2a2226', chaine: true, pantalon: ['#5c5852', '#56524c', '#625e58'], pantalonOmbre: '#3e3b37', bottes: ['#2e2016', '#1c130d'], chaussure: ['#2e2016', '#160f0a'], bouton: '#d9b85a' },
  client: { chemise: ['#f6f3ec', '#f0ece4', '#faf8f3'], chemiseOmbre: '#cdc6b8', veste: ['#7a1f2b', '#721c28', '#84252f'], vesteOmbre: '#4e121a', gilet: ['#e3d5b2', '#ddcfab', '#e9dbba'], giletOmbre: '#bba985', cravate: '#151214', chaine: true, pantalon: ['#4a4650', '#45414b', '#504c56'], pantalonOmbre: '#2f2c34', raye: '#615d69', chaussure: ['#161416', '#09080a'], bouton: '#d8b04a' },
  pere: { chemise: ['#f2eee5', '#ece8de', '#f6f3ec'], chemiseOmbre: '#c8c1b3', veste: ['#5d5348', '#574d43', '#64594e'], vesteOmbre: '#3c352e', gilet: ['#7d6a48', '#766443', '#84704d'], giletOmbre: '#574a32', cravate: '#2a3a5a', pantalon: ['#4b4137', '#463d34', '#51463b'], pantalonOmbre: '#30291f', chaussure: ['#2a1d14', '#140e0a'], bouton: '#3a2a1c' },
  mere: { chemise: ['#f6f1e6', '#f0ebdf', '#faf6ee'], chemiseOmbre: '#cfc6b4', robe: ['#6b3b5f', '#643758', '#734066'], pantalon: ['#6b3b5f', '#643758', '#734066'], pantalonOmbre: '#47263f', ceinture: '#4a2540', chaussure: ['#2a1c18', '#120c0a'], bouton: '#f3e7c8' },
  enfant: { chemise: ['#f4f1ea', '#eeebe3', '#f8f6f1'], chemiseOmbre: '#c9c4b8', bretelles: '#b8392a', pantalon: ['#6a5038', '#634a34', '#71563d'], pantalonOmbre: '#4a3726', chaussette: '#ece8de', chaussure: ['#3a2618', '#1e140c'], bouton: '#e9d9b0' },
  passant: { chemise: ['#e6e2d8'], chemiseOmbre: '#bdb7aa', veste: ['#5b6153', '#555b4d', '#62685a'], vesteOmbre: '#3a3f33', cravate: '#3a2a2a', pantalon: ['#3e3c38', '#393733', '#43413d'], pantalonOmbre: '#282624', chaussure: ['#1e1a18', '#0e0c0b'], bouton: '#2a2622' },
  commis: { chemise: ['#f1f0ea', '#ebeae4', '#f5f4ef'], chemiseOmbre: '#c4c3bb', rayure: '#6f8fc0', gilet: ['#262426', '#222022', '#2b292b'], giletOmbre: '#141314', tablier: ['#f4f3ee', '#eeede7', '#f8f7f3'], jarretiere: '#b8392a', pantalon: ['#2e2c2a', '#2a2826', '#33312f'], pantalonOmbre: '#1a1918', chaussure: ['#1c1816', '#0c0a09'], bouton: '#c9b98a' },
};
const costumeDe = (t: string): Costume => (t.startsWith('ouvrier1860') ? OUVRIERS[varianteChicago(t)] : COSTUMES[t.split(':')[0]] ?? OUVRIERS[0]);

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
/** Couleurs des pièces en relief (coiffes, basques, tablier, jupe). */
export type TonsChicago = { veste: string[]; chemise: string[]; robe: string[]; tablier: string[]; pantalon: string[]; cravate: string };
export type HabitsChicago = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces; tons: TonsChicago };
type Peau = { peau: string[]; peauOmbre: string; peauClair: string };

/** Tous les habits d'une clé de texture de la vidéo 8. */
export function habitsChicago(cleTex: string, peau: Peau): HabitsChicago {
  const C = costumeDe(cleTex);
  const T = (nom: string, w: number, h: number, paint: (x: number, y: number) => string) => memo(`chi:${cleTex}:${nom}`, () => pixelTexture(w, h, paint));
  const k = cleTex;
  const ton = (l: string[], s: string, x: number, y: number) => pick(l, rnd(k + s, x, y));
  const chemise = (x: number, y: number) => (C.rayure && x % 3 === 0 ? C.rayure : ton(C.chemise, 'ch', x, y));
  const haut = (x: number, y: number) => (C.robe ? ton(C.robe, 'ro', x, y) : chemise(x, y));
  const pant = (x: number, y: number) => (C.raye && x % 3 === 1 ? C.raye : ton(C.pantalon, 'pa', x, y));
  const bretG = (x: number) => C.bretelles && (x === 3 || x === 4);
  const bretD = (x: number) => C.bretelles && (x === 9 || x === 10);
  const avant = T('ta', 14, 16, (x, y) => {
    const mil = x >= 4 && x <= 9;
    if (C.robe) {
      if (y <= 1 && x >= 3 && x <= 10) return y === 0 ? C.chemise[0] : (x + y) % 2 ? C.chemise[0] : C.chemiseOmbre; // col de dentelle
      if ((x === 6 || x === 7) && y >= 3 && y <= 11 && y % 2 === 1) return C.bouton ?? C.chemise[0];
      if (y === 12) return C.ceinture!;
      if (y >= 2 && y <= 6 && (x === 4 || x === 9)) return C.pantalonOmbre; // pinces du corsage
      return haut(x, y);
    }
    if (y >= 14) return C.piece && x >= 9 && x <= 11 && y === 15 ? C.piece : pant(x, y);
    // col et cravate
    if (y <= 1 && x >= 4 && x <= 9) return (x === 6 || x === 7) && C.cravate ? C.cravate : y === 0 ? C.chemiseOmbre : C.chemise[0];
    if (C.tablier) {
      if (y >= 3 && y <= 13 && x >= 3 && x <= 10) return y === 3 ? ton(C.tablier, 'tb', x, y) : x === 3 || x === 10 ? '#d9d8d0' : ton(C.tablier, 'tb', x, y);
      if (y <= 2 && (x === 3 || x === 10)) return C.tablier[0]; // cordons de la bavette
    }
    if (C.veste) {
      const revers = y < 10 && (x === 4 - Math.floor((10 - y) / 4) + 1 || x === 9 + Math.floor((10 - y) / 4) - 1);
      if (!mil || revers) {
        if (y === 15) return C.vesteOmbre!;
        if (!revers && (x === 3 || x === 10) && y === 11) return C.bouton ?? C.vesteOmbre!;
        return revers ? C.vesteOmbre! : ton(C.veste, 've', x, y);
      }
    }
    if (C.gilet && !C.tablier) {
      const g = y >= (C.veste ? 3 : 2) && (C.veste || (x >= 2 && x <= 11)) && !(y < 5 && x >= 5 && x <= 8);
      if (g && y <= 13) {
        if (C.chaine && y === 9 && x >= 7 && x <= 10) return '#d9b24a';
        if (C.chaine && y === 8 && x === 10) return '#d9b24a';
        if ((x === 6 || x === 7) && y >= 5 && y % 2 === 1) return C.bouton ?? '#333';
        if (y === 13) return C.giletOmbre ?? C.gilet[0];
        return ton(C.gilet, 'gi', x, y);
      }
      if (C.cravate && (x === 6 || x === 7) && y >= 2 && y <= 4) return C.cravate;
    }
    if (bretG(x) || bretD(x)) return y === 12 ? C.bouton ?? C.bretelles! : C.bretelles!;
    if (y === 12 || y === 13) return C.ceinture ? C.ceinture : y === 12 ? C.pantalonOmbre : pant(x, y);
    if (x === 7 && y % 3 === 1 && y > 1) return C.bouton ?? C.chemiseOmbre;
    return haut(x, y);
  });
  const cote = T('tc', 8, 16, (x, y) => {
    if (C.robe) return y === 12 ? C.ceinture! : haut(x, y);
    if (C.veste) return y === 15 ? C.vesteOmbre! : x === 4 ? C.vesteOmbre! : ton(C.veste, 'vc', x, y);
    if (y >= 14) return pant(x, y);
    if (y === 12 || y === 13) return C.ceinture ?? (y === 12 ? C.pantalonOmbre : pant(x, y));
    if (C.tablier && y >= 9 && (x === 3 || x === 4) && y <= 11) return C.tablier[0]; // le cordon noué
    if (C.gilet && y >= 2) return x >= 2 && x <= 5 ? ton(C.gilet, 'gc', x, y) : chemise(x, y);
    return haut(x, y);
  });
  const arriere = T('tr', 14, 16, (x, y) => {
    if (C.robe) return y === 12 ? C.ceinture! : y <= 1 && x >= 4 && x <= 9 ? C.chemise[0] : haut(x, y);
    if (C.veste) return y <= 1 && x >= 4 && x <= 9 ? C.vesteOmbre! : (x === 6 || x === 7) && y >= 10 ? C.vesteOmbre! : ton(C.veste, 'vr', x, y);
    if (y >= 14) return pant(x, y);
    if (y === 12 || y === 13) return C.ceinture ?? (y === 12 ? C.pantalonOmbre : pant(x, y));
    if (C.tablier && y === 10) return C.tablier[0];
    if (C.bretelles) {
      // bretelles en Y dans le dos
      const xb = y <= 6 ? Math.round(3 + (y * 3) / 6) : 6;
      if (x === xb || x === 13 - xb || (y > 6 && (x === 6 || x === 7))) return C.bretelles;
    }
    if (C.gilet && y >= 2) return C.giletOmbre ?? C.gilet[0];
    return haut(x, y);
  });
  const dessus = T('td', 14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? peau.peauOmbre : C.veste ? ton(C.veste, 'vd', x, y) : (bretG(x) || bretD(x)) && C.bretelles ? C.bretelles : haut(x, y)));
  const bassin = T('bas', 14, 8, (x, y) => (C.robe ? ton(C.robe, 'rb', x, y) : pant(x, y)));
  const manche = T('man', 5, 8, (x, y) => {
    if (C.veste) return y === 7 ? C.vesteOmbre! : ton(C.veste, 'vm', x, y);
    if (C.jarretiere && y === 3) return C.jarretiere;
    if (C.robe) return y === 7 ? C.chemiseOmbre : haut(x, y);
    // manche roulée au-dessus du coude : un bourrelet plus clair
    if (C.retrousse && y >= 6) return y === 6 ? C.chemise[0] : C.chemiseOmbre;
    return y === 7 ? C.chemiseOmbre : chemise(x, y);
  });
  const avantBras = T('avb', 5, 5, (x, y) => {
    if (C.veste) return y === 4 ? C.chemise[0] : y === 3 ? C.vesteOmbre! : ton(C.veste, 'va', x, y);
    if (C.robe) return y === 4 ? C.chemise[0] : haut(x, y);
    if (C.retrousse) return y === 0 ? C.chemise[1 % C.chemise.length] : y === 1 ? peau.peauOmbre : pick(peau.peau, rnd(k + 'pb', x, y));
    return y === 4 ? C.chemiseOmbre : chemise(x, y);
  });
  const cuisse = T('cui', 6, 8, (x, y) => (C.robe ? ton(C.robe, 'rc', x, y) : x === 0 || x === 5 ? C.pantalonOmbre : C.piece && x >= 2 && x <= 3 && y >= 5 && y <= 6 ? C.piece : pant(x, y)));
  const tibia = T('tib', 6, 6, (x, y) => {
    if (C.bottes) return y === 0 ? C.bottes[1] : (x === 0 || x === 5) && y > 1 ? C.bottes[1] : C.bottes[0];
    if (C.chaussette) return y <= 1 ? (y === 0 ? peau.peauOmbre : pick(peau.peau, rnd(k + 'gt', x, y))) : y === 2 ? '#d6d1c4' : C.chaussette;
    return y >= 5 ? C.pantalonOmbre : pant(x, y);
  });
  const chausDessus = T('chd', 6, 8, (x, y) => (y >= 6 ? C.chaussure[1] : (x === 2 || x === 3) && y >= 2 && y <= 4 && y % 2 === 0 ? C.chaussure[1] : C.chaussure[0]));
  const chausCote = T('chc', 6, 2, (_x, y) => (y === 1 ? C.chaussure[1] : C.chaussure[0]));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche,
    avantBras,
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    tons: { veste: C.veste ?? C.chemise, chemise: C.chemise, robe: C.robe ?? C.chemise, tablier: C.tablier ?? C.chemise, pantalon: C.pantalon, cravate: C.cravate ?? '#151214' },
  };
}

/** Petit grain de pixels uni (coiffes, basques, tablier, jupe, objets) : une texture par jeu de tons. */
export function grainChicago(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`chigrain:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('cg' + cle, x, y))));
}
/** Texture dessinée à la main (journal, écorce, cernes du rondin…), mise en cache par clé. */
export function texChicago(cle: string, w: number, h: number, paint: (x: number, y: number) => string): THREE.Texture {
  return memo(`chitex:${cle}`, () => pixelTexture(w, h, paint));
}
