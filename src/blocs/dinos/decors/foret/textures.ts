import * as THREE from 'three';
import { hash2, vnoise } from '../../../kit/noise';

// Tuiles pixel 16 × 16 de la FORÊT DU CRÉTACÉ (mousses, terre humide, litière d'aiguilles, boue luisante, terre
// piétinée, écorce rousse d'araucaria, aiguilles, palmes de cycas, graines orange, fougères, prêles), rangées dans
// un atlas propre au décor (même principe que le bush de la vidéo 4 : une marge répétée autour de chaque tuile).
// AUCUNE herbe : le sol est mousse, terre, litière.

export const TUILE = 16;
const MARGE = 8;
const CASE = TUILE + MARGE * 2;
const COLONNES = 8;
const LIGNES = 4;

type RVB = [number, number, number];
const hx = (h: string): RVB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ch = (l: string[], t: number): RVB => hx(l[Math.min(l.length - 1, Math.max(0, Math.floor(t * l.length)))]);
const h = hash2;

const MOUSSE = ['#3e5a24', '#4a6428', '#36501e', '#56702e', '#425e2a'];
const TERRE = ['#5c4631', '#634c35', '#57422d', '#5f4933'];

const mousse = (x: number, y: number): RVB => {
  const r = h(x, y, 112);
  if (r > 0.975) return hx('#7a9846');
  if (r < 0.02) return hx('#3e5626');
  return ch(MOUSSE, vnoise(x / 2.2, y / 2.2, 111) * 0.75 + r * 0.25);
};
const terre = (x: number, y: number): RVB => {
  const r = h(x, y, 122);
  if (r > 0.975) return hx('#78624a');
  if (r < 0.04) return hx('#463626');
  return ch(TERRE, h(x >> 1, y >> 1, 121) * 0.7 + r * 0.3);
};
const ecorceArau = (x: number, y: number): RVB => {
  // plaques horizontales d'écorce rousse, fentes sombres
  const plaque = (y + Math.floor(h(x >> 2, 0, 131) * 4)) % 5;
  if (plaque === 0) return hx('#3e2a1e');
  return ch(['#73492f', '#7d5236', '#6a432b', '#86593a'], h(x >> 2, (y + 1) / 5, 132) * 0.7 + h(x, y, 133) * 0.3);
};

const PEINTRES = {
  /** mousse épaisse (sol de la clairière) */
  mousse,
  /** mousse percée de terre */
  mousseB: (x: number, y: number): RVB => (vnoise(x / 3, y / 3, 113) > 0.76 ? terre(x, y) : mousse(x, y)),
  /** terre humide sombre */
  terre,
  /** litière : terre jonchée d'aiguilles rousses et de brindilles */
  litiere: (x: number, y: number): RVB => {
    const r = h(x, y, 141);
    if (h(x >> 1, y, 142) > 0.84) return ch(['#7a5430', '#845c34', '#704c2c'], r);
    if (h(x, y >> 1, 143) > 0.9) return ch(['#86683e', '#7a5e38'], r);
    if (r > 0.95) return hx('#56702e');
    return terre(x, y);
  },
  /** boue de la berge, luisante */
  boue: (x: number, y: number): RVB => {
    const r = h(x, y, 151);
    if (r > 0.97) return hx('#6e5a42');
    if (h(x >> 2, y >> 1, 153) > 0.88) return hx('#33281c');
    return ch(['#4a3a28', '#52412d', '#463626', '#57452f'], vnoise(x / 3, y / 3, 152) * 0.7 + r * 0.3);
  },
  /** boue noyée (sous l'eau) */
  boueNoyee: (x: number, y: number): RVB => ch(['#3e3424', '#463a28', '#3a3022'], h(x >> 1, y >> 1, 155)),
  /** terre piétinée du sentier des troupeaux : plus claire, empreintes */
  sentier: (x: number, y: number): RVB => {
    const r = h(x, y, 161);
    const e = (x - 5) * (x - 5) + (y - 6) * (y - 6) < 6 || (x - 12) * (x - 12) + (y - 12) * (y - 12) < 5;
    if (e) return ch(['#5a4530', '#614a33'], r);
    if (r > 0.96) return hx('#9a8264');
    return ch(['#7a6145', '#82684a', '#745b40', '#86704f'], h(x >> 1, y >> 1, 162) * 0.7 + r * 0.3);
  },
  /** écorce rousse d'araucaria en plaques */
  ecorceArau,
  /** bois coupé (dessus d'un tronc) */
  bois: (x: number, y: number): RVB => ch(['#a07a52', '#946e48', '#aa845a'], h(x, y, 171)),
  /** rameaux d'araucaria : écailles vert sombre serrées */
  aiguilles: (x: number, y: number): RVB => {
    const r = h(x, y, 181);
    if (r < 0.08) return hx('#1e3220');
    if (r > 0.95) return hx('#5a7a44');
    return (x + (y >> 1)) % 3 === 0 ? ch(['#2c4628', '#30502c'], r) : ch(['#38582f', '#3e6034', '#345430'], h(x >> 1, y, 182));
  },
  /** pousses claires du bout des rameaux */
  aiguillesClair: (x: number, y: number): RVB => {
    const r = h(x, y, 184);
    if (r < 0.06) return hx('#30502c');
    return ch(['#4c6e36', '#56783c', '#4a6a34', '#608242'], h(x >> 1, y, 185) * 0.8 + r * 0.2);
  },
  /** feuillage des conifères (podocarpes) : vert bleuté */
  conifere: (x: number, y: number): RVB => {
    const r = h(x, y, 191);
    if (r < 0.08) return hx('#1c2e26');
    if (r > 0.96) return hx('#4e6e5a');
    return ch(['#2c4636', '#304c3a', '#284232', '#365240'], h(x >> 1, y >> 1, 192) * 0.7 + r * 0.3);
  },
  /** tronc de cycas : écailles en losanges (bases des vieilles palmes) */
  cycasTronc: (x: number, y: number): RVB => {
    const u = (x + y) & 7, v = (x - y + 64) & 7;
    if (u === 0 || v === 0) return hx('#3a2e22');
    return ch(['#6a5a40', '#74644a', '#5f503a', '#7a6a4c'], h((x + y) >> 3, (x - y + 64) >> 3, 201) * 0.8 + h(x, y, 202) * 0.2);
  },
  /** palme de cycas : folioles vert sombre luisant, nervure claire */
  palme: (x: number, y: number): RVB => {
    if (x === 7 || x === 8) return ch(['#7a8a3e', '#6e7e38'], h(x, y, 211));
    const r = h(x, y, 212);
    if ((y + (x < 8 ? x : 15 - x)) % 4 === 0) return hx('#244a22');
    return r > 0.94 ? hx('#5a8a40') : ch(['#2e5a2a', '#346430', '#2a5426'], h(x >> 2, y >> 1, 213));
  },
  /** graines du cycas : orange vif */
  graine: (x: number, y: number): RVB => {
    const r = h(x, y, 221);
    if ((x * 3 + y * 5) % 11 === 0) return hx('#ffb54e');
    return ch(['#e0761c', '#ea8424', '#d66c18', '#f29032'], h(x >> 1, y >> 1, 222) * 0.7 + r * 0.3);
  },
  /** cône (écailles laineuses brun orangé autour des graines) */
  cone: (x: number, y: number): RVB => ch(['#8a5a2e', '#9a6836', '#7e5028', '#a87440'], h(x >> 1, y >> 1, 225) * 0.7 + h(x, y, 226) * 0.3),
  /** fronde de fougère : chevrons vert franc */
  fougere: (x: number, y: number): RVB => {
    const r = h(x, y, 231);
    if (r > 0.94) return hx('#78b04e');
    return (x + y) % 4 < 2 ? ch(['#4e8a38', '#488234'], r) : ch(['#3a6c2c', '#346428'], r);
  },
  /** fronde morte qui pend (jupe de la fougère arborescente) */
  fougereMorte: (x: number, y: number): RVB => ch(['#7a5a2e', '#8a6634', '#6a4e28', '#94703a'], h(x >> 1, y, 235) * 0.7 + h(x, y, 236) * 0.3),
  /** stipe de fougère arborescente : brun fibreux à bosses */
  troncFougere: (x: number, y: number): RVB => {
    if (((x >> 2) + (y >> 2)) % 3 === 0 && h(x >> 2, y >> 2, 241) > 0.4) return ch(['#5a4028', '#664830'], h(x, y, 242));
    return ch(['#3e2c1e', '#463222', '#382818', '#4c3624'], h(x, y >> 1, 243) * 0.6 + h(x, y, 244) * 0.4);
  },
  /** bois mort couché, gris-brun */
  boisMort: (x: number, y: number): RVB => (h(x >> 3, y, 251) > 0.86 ? hx('#3a3228') : ch(['#6a5c4a', '#5e5040', '#76685a', '#55483a'], h(x >> 2, y, 252) * 0.7 + h(x, y, 253) * 0.3)),
  /** bois mort couvert de mousse (dessus du tronc couché) */
  mousseBois: (x: number, y: number): RVB => (vnoise(x / 2.5, y / 2.5, 255) > 0.42 ? mousse(x, y) : ch(['#6a5c4a', '#5e5040'], h(x, y, 256))),
  /** roche grise moussue */
  roche: (x: number, y: number): RVB => (vnoise(x / 2.6, y / 2.6, 261) > 0.6 ? mousse(x, y) : ch(['#6c6a60', '#76746a', '#62605a', '#7e7c70'], vnoise(x / 3, y / 3, 262) * 0.7 + h(x, y, 263) * 0.3)),
  /** prêle : tige verte segmentée, nœuds sombres */
  prele: (x: number, y: number): RVB => (y % 6 === 0 ? hx('#22301a') : y % 6 === 1 ? hx('#8a9a50') : ch(['#5a8a3a', '#64943e', '#52803a'], h(x >> 1, y, 271))),
};

export type Tuile = keyof typeof PEINTRES;
const ORDRE = Object.keys(PEINTRES) as Tuile[];

let atlas: THREE.CanvasTexture | null = null;
/** Atlas de la forêt (créé une fois par onglet de rendu). */
export function atlasForet(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const W = CASE * COLONNES, H = CASE * LIGNES;
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const ctx = toile.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  ORDRE.forEach((nom, idx) => {
    const cx = (idx % COLONNES) * CASE, cy = Math.floor(idx / COLONNES) * CASE;
    const peint = PEINTRES[nom];
    for (let y = 0; y < CASE; y++)
      for (let x = 0; x < CASE; x++) {
        const c = peint((((x - MARGE) % TUILE) + TUILE) % TUILE, (((y - MARGE) % TUILE) + TUILE) % TUILE);
        const o = ((cy + y) * W + cx + x) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
  });
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(toile);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  atlas = tex;
  return tex;
}

/** UV (u0, v0, u1, v1) de la zone utile d'une tuile. */
export function uvTuile(nom: Tuile): [number, number, number, number] {
  const idx = ORDRE.indexOf(nom);
  const cx = (idx % COLONNES) * CASE + MARGE, cy = Math.floor(idx / COLONNES) * CASE + MARGE;
  const W = CASE * COLONNES, H = CASE * LIGNES;
  return [cx / W, cy / H, (cx + TUILE) / W, (cy + TUILE) / H];
}

// ——— Matières (blocs du décor) ———
export const M = {
  vide: 0, mousse: 1, terre: 2, litiere: 3, boue: 4, boueNoyee: 5, sentier: 6,
  ecorceArau: 7, aiguilles: 8, aiguillesClair: 9, conifere: 10, cycasTronc: 11, palme: 12, graine: 13, cone: 14,
  fougere: 15, fougereMorte: 16, troncFougere: 17, boisMort: 18, roche: 19, prele: 20, mousseRase: 21,
} as const;

export type DefBloc = { haut: Tuile[]; cote: Tuile[]; bas: Tuile[] };
const un = (t: Tuile): DefBloc => ({ haut: [t], cote: [t], bas: [t] });
export const BLOCS: Record<number, DefBloc> = {
  [M.mousse]: { haut: ['mousse', 'mousse', 'mousse', 'mousseB'], cote: ['terre'], bas: ['terre'] },
  [M.mousseRase]: { haut: ['mousseB', 'litiere'], cote: ['terre'], bas: ['terre'] },
  [M.terre]: { haut: ['terre', 'terre', 'litiere'], cote: ['terre'], bas: ['terre'] },
  [M.litiere]: { haut: ['litiere', 'litiere', 'terre'], cote: ['terre'], bas: ['terre'] },
  [M.boue]: { haut: ['boue'], cote: ['boue'], bas: ['boue'] },
  [M.boueNoyee]: un('boueNoyee'),
  [M.sentier]: { haut: ['sentier'], cote: ['terre'], bas: ['terre'] },
  [M.ecorceArau]: { haut: ['bois'], cote: ['ecorceArau'], bas: ['bois'] },
  [M.aiguilles]: un('aiguilles'),
  [M.aiguillesClair]: un('aiguillesClair'),
  [M.conifere]: un('conifere'),
  [M.cycasTronc]: { haut: ['cycasTronc'], cote: ['cycasTronc'], bas: ['cycasTronc'] },
  [M.palme]: un('palme'),
  [M.graine]: un('graine'),
  [M.cone]: un('cone'),
  [M.fougere]: un('fougere'),
  [M.fougereMorte]: un('fougereMorte'),
  [M.troncFougere]: un('troncFougere'),
  [M.boisMort]: { haut: ['mousseBois'], cote: ['boisMort'], bas: ['boisMort'] },
  [M.roche]: { haut: ['roche'], cote: ['roche'], bas: ['roche'] },
  [M.prele]: un('prele'),
};
