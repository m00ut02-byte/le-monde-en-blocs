import * as THREE from 'three';
import { getAtlas, TileName, tileUV, ATLAS_W, ATLAS_H, TILE } from '../../../kit/textures';
import { BLOCKS, B } from '../../../kit/voxel';
import { hash2 } from '../../../kit/noise';

// « Feuilles » de pierre : textures RÉPÉTABLES fabriquées à partir des tuiles de l'atlas du kit
// (B.calcaire, B.calcaireClair : si le kit affine ses tuiles, les feuilles suivent toutes seules).
//
// Pourquoi ne pas utiliser l'atlas directement : la pyramide est générée hors grille, avec de grandes
// faces (une par gradin) dont la texture se répète bloc après bloc ; un atlas ne se répète pas. Chaque
// feuille contient CASES × CASES blocs : chacun reprend la tuile du kit (retournée ou non), avec sa propre
// teinte et un joint dessiné sur ses bords (un pixel clair en haut et à gauche, un pixel sombre en bas et à
// droite) : chaque cube se lit comme un bloc. Les mipmaps complets (jusqu'à 1 × 1) fondent le tout vers la
// couleur moyenne quand la pyramide s'éloigne : aucun moirage, aucune « moquette ».

/** Nombre de blocs par côté dans une feuille. */
export const CASES = 8;

type Pixels = Uint8ClampedArray;
const pixelsTuile = new Map<TileName, Pixels>();
/** Pixels (16 × 16, RGBA) d'une tuile, relus dans l'atlas du kit. */
export function pixelsDeTuile(nom: TileName): Pixels {
  const deja = pixelsTuile.get(nom);
  if (deja) return deja;
  const atlas = getAtlas().image as HTMLCanvasElement;
  const ctx = atlas.getContext('2d')!;
  const [u0, v0] = tileUV(nom);
  const px = ctx.getImageData(Math.round(u0 * ATLAS_W), Math.round(v0 * ATLAS_H), TILE, TILE).data;
  pixelsTuile.set(nom, px);
  return px;
}

const versLineaire = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const versSrgb = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));

const moyennes = new Map<TileName, [number, number, number]>();
/** Couleur moyenne d'une tuile (r, v, b de 0 à 255, moyenne faite en lumière linéaire). */
export function couleurMoyenne(nom: TileName): [number, number, number] {
  const deja = moyennes.get(nom);
  if (deja) return deja;
  const px = pixelsDeTuile(nom);
  let r = 0, g = 0, b = 0;
  const n = TILE * TILE;
  for (let i = 0; i < n; i++) {
    r += versLineaire(px[i * 4]);
    g += versLineaire(px[i * 4 + 1]);
    b += versLineaire(px[i * 4 + 2]);
  }
  const m: [number, number, number] = [versSrgb(r / n), versSrgb(g / n), versSrgb(b / n)];
  moyennes.set(nom, m);
  return m;
}
/** La même, en '#rrggbb', multipliée par `k` (assombrir ou éclaircir). */
export function hexMoyen(nom: TileName, k = 1): string {
  const [r, g, b] = couleurMoyenne(nom);
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function finir(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  return tex;
}

export type StyleFeuille = 'brut' | 'coeur';
const feuilles = new Map<StyleFeuille, THREE.CanvasTexture>();

/**
 * Feuille de blocs :
 *  - 'brut'  : parement encore brut (tuile B.calcaireClair) : blanc cassé, joints marqués, éclats aux angles ;
 *  - 'coeur' : blocs du cœur et dessus du chantier (tuile B.calcaire) : beige, joints un peu inégaux, deux tons mêlés.
 */
export function feuilleDePierre(style: StyleFeuille): THREE.CanvasTexture {
  const deja = feuilles.get(style);
  if (deja) return deja;
  const def = BLOCKS[style === 'brut' ? B.calcaireClair : B.calcaire];
  const listeTuiles: TileName[] = def.variants?.side?.length ? def.variants.side : [def.side];
  const sel = style === 'brut' ? 0 : 100;
  const W = CASES * TILE;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = W;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(W, W);
  for (let cy = 0; cy < CASES; cy++)
    for (let cx = 0; cx < CASES; cx++) {
      const h = (s: number) => hash2(cx * 7 + 3, cy * 13 + 5, sel + s);
      const src = pixelsDeTuile(listeTuiles[Math.floor(h(1) * listeTuiles.length) % listeTuiles.length]);
      const miroir = h(2) > 0.5;
      // presque pas de teinte propre ici : le ton de chaque bloc est donné par la matière (tirage sans motif répété)
      const tr = 0.985 + 0.03 * h(3);
      const tg = tr, tb = tr;
      // joints : un pixel ; dans le cœur, un joint sur trois fait deux pixels (blocs dégrossis, calés au mortier)
      const jointBas = style === 'coeur' && h(5) > 0.66 ? 2 : 1;
      const jointDroit = style === 'coeur' && h(6) > 0.66 ? 2 : 1;
      // éclat : un angle écorné (2 × 2 pixels sombres)
      const eclat = h(7) > (style === 'brut' ? 0.55 : 0.7) ? Math.floor(h(8) * 4) : -1;
      for (let y = 0; y < TILE; y++)
        for (let x = 0; x < TILE; x++) {
          const sx = miroir ? TILE - 1 - x : x;
          const o = (y * TILE + sx) * 4;
          let k = 1;
          if (y === 0) k *= 1.07;
          if (x === 0) k *= 1.04;
          if (y >= TILE - jointBas) k *= style === 'brut' ? 0.7 : 0.66;
          if (x >= TILE - jointDroit) k *= style === 'brut' ? 0.76 : 0.7;
          if (eclat >= 0) {
            const ex = eclat % 2 === 0 ? x < 2 : x >= TILE - 3;
            const ey = eclat < 2 ? y < 2 : y >= TILE - 3;
            if (ex && ey) k *= 0.72;
          }
          const d = ((cy * TILE + y) * W + cx * TILE + x) * 4;
          img.data[d] = Math.min(255, src[o] * tr * k);
          img.data[d + 1] = Math.min(255, src[o + 1] * tg * k);
          img.data[d + 2] = Math.min(255, src[o + 2] * tb * k);
          img.data[d + 3] = 255;
        }
    }
  ctx.putImageData(img, 0, 0);
  const tex = finir(canvas);
  feuilles.set(style, tex);
  return tex;
}

let lisse: THREE.CanvasTexture | null = null;
/** Largeur d'un bloc de parement ravalé (unités) et nombre d'assises couvertes par la feuille lisse. */
export const LISSE_BLOC = 2;
export const LISSE_ASSISES = 2;
/**
 * Parement RAVALÉ : pierre blanc cassé presque unie, joints fins (un pixel), appareil à joints croisés.
 * La feuille couvre 2 blocs de large (4 unités) sur 2 assises ; elle est plaquée en coordonnées du monde.
 */
export function feuilleLisse(): THREE.CanvasTexture {
  if (lisse) return lisse;
  const [mr, mg, mb] = couleurMoyenne(BLOCKS[B.calcaireClair].side);
  // plus clair et un peu moins jaune que la pierre brute : la face ravalée accroche la lumière
  const base = [mr + (255 - mr) * 0.3, mg + (255 - mg) * 0.3, mb + (255 - mb) * 0.36];
  const W = 64, H = 32;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const rang = Math.floor(y / 16);
      const xb = (x + (rang % 2) * 16) % 32; // joints croisés d'une assise à l'autre
      const bloc = Math.floor((x + (rang % 2) * 16) / 32) % 2;
      let k = 0.975 + 0.035 * hash2(bloc + 3, rang + 7, 301) + 0.02 * (hash2(x, y, 302) - 0.5);
      if (y % 16 === 0) k *= 0.83;
      else if (xb === 0) k *= 0.86;
      else if (y % 16 === 1) k *= 1.03;
      const d = (y * W + x) * 4;
      img.data[d] = Math.min(255, base[0] * k);
      img.data[d + 1] = Math.min(255, base[1] * k);
      img.data[d + 2] = Math.min(255, base[2] * k);
      img.data[d + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  lisse = finir(canvas);
  return lisse;
}
