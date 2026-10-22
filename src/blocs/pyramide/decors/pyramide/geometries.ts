import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { CASES } from './feuilles';
import { blocsParCote, demiCoteAssise, DIR_FACE, Face, GABARIT } from './gabarit';

// Géométries de la pyramide, générées HORS GRILLE et gardées en cache au niveau du module
// (une fois par onglet de rendu ; jamais de maillage refait à chaque image).
//
//  - geometrieAssises(a, b, …) : les gradins des assises a à b − 1. Chaque assise = 4 contremarches
//    (une grande face par côté, la texture se répète bloc par bloc), 4 dessus du pourtour (un bloc de
//    large, dont 0,8 reste visible sous l'assise suivante) et, pour la dernière du paquet seulement,
//    le dessus du cœur. Attribut `aPyr` par sommet : (indice de l'assise, ombrage du recoin, type).
//  - geometrieLisse() : les quatre faces lisses de la pyramide achevée (4 triangles), sommet à l'origine.

const FACES: Face[] = ['S', 'E', 'N', 'O'];

class Tampon {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  pyr: number[] = [];
  idx: number[] = [];
  n = 0;
  sommet(p: [number, number, number], nrm: [number, number, number], u: number, v: number, assise: number, ao: number, type: number) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(nrm[0], nrm[1], nrm[2]);
    this.uv.push(u / CASES, v / CASES);
    this.pyr.push(assise, ao, type);
    return this.n++;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, a, c, d);
  }
  geometrie(groupes: [number, number, number][]): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aPyr', new THREE.Float32BufferAttribute(this.pyr, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    for (const [debut, nombre, mat] of groupes) g.addGroup(debut, nombre, mat);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Type de surface rangé dans aPyr.z. */
export const TYPE_CONTREMARCHE = 0;
export const TYPE_POURTOUR = 1;
export const TYPE_DESSUS = 2;

const cacheAssises = new Map<string, THREE.BufferGeometry>();

/**
 * Gradins des assises a (comprise) à b (exclue).
 *  - `retrait` : 0 = la pyramide en chantier (pourtour = parement brut) ; 1 = le CŒUR seul, un bloc en
 *    retrait (ce qu'on voit sous le parement dans la vue écorchée) ;
 *  - `dessus` : ajoute le dessus du cœur de la dernière assise du paquet (la terrasse).
 * Groupes de matières : 0 = contremarches et pourtour, 1 = dessus du cœur.
 */
export function geometrieAssises(a: number, b: number, retrait = 0, dessus = true): THREE.BufferGeometry {
  const cle = `${a}:${b}:${retrait}:${dessus ? 1 : 0}`;
  const deja = cacheAssises.get(cle);
  if (deja) return deja;
  const t = new Tampon();
  const tDessus = new Tampon();
  for (let i = a; i < b; i++) {
    const h = demiCoteAssise(i) - retrait;
    if (h <= 0.05) continue;
    const n = Math.max(1, blocsParCote(i) - 2 * retrait);
    const y0 = i * GABARIT.hauteurAssise, y1 = y0 + GABARIT.hauteurAssise;
    const w = Math.min(1, h); // largeur du pourtour (un bloc)
    FACES.forEach((face, fi) => {
      const [dx, dz] = DIR_FACE[face];
      // repère de la face vue de l'extérieur : `le` vers la droite, `d` vers l'extérieur
      const P = (le: number, y: number, d: number): [number, number, number] => [dz * le + dx * d, y, -dx * le + dz * d];
      // ligne et décalage dans la feuille : chaque assise et chaque face piochent ailleurs (pas de motif répété)
      const ligne = Math.floor(hash2(i * 5 + fi, 31 + fi * 7, 211) * CASES);
      const dec = Math.floor(hash2(i * 3 + fi * 11, 17, 212) * CASES);
      // contremarche : sombre au pied (le recoin avec le gradin du dessous), claire en haut
      const nrm: [number, number, number] = [dx, 0, dz];
      const aoPied = i === 0 ? 0.72 : 0.6;
      const c0 = t.sommet(P(-h, y0, h), nrm, dec, ligne + 1, i, aoPied, TYPE_CONTREMARCHE);
      const c1 = t.sommet(P(h, y0, h), nrm, dec + n, ligne + 1, i, aoPied, TYPE_CONTREMARCHE);
      const c2 = t.sommet(P(h, y1, h), nrm, dec + n, ligne, i, 1, TYPE_CONTREMARCHE);
      const c3 = t.sommet(P(-h, y1, h), nrm, dec, ligne, i, 1, TYPE_CONTREMARCHE);
      t.quad(c0, c1, c2, c3);
      // dessus du pourtour (coins en onglet) : s'assombrit vers le pied de la contremarche suivante
      const haut: [number, number, number] = [0, 1, 0];
      const ligne2 = (ligne + 3) % CASES;
      const dec2 = (dec + 5) % CASES;
      const aoFond = 1 - 0.5 * w;
      const p0 = t.sommet(P(-h, y1, h), haut, dec2, ligne2 + 1, i, 1, TYPE_POURTOUR);
      const p1 = t.sommet(P(h, y1, h), haut, dec2 + n, ligne2 + 1, i, 1, TYPE_POURTOUR);
      const p2 = t.sommet(P(h - w, y1, h - w), haut, dec2 + n - w, ligne2 + 1 - w, i, aoFond, TYPE_POURTOUR);
      const p3 = t.sommet(P(-(h - w), y1, h - w), haut, dec2 + w, ligne2 + 1 - w, i, aoFond, TYPE_POURTOUR);
      t.quad(p0, p1, p2, p3);
    });
    if (dessus && i === b - 1 && h - w > 0.01) {
      const e = h - w;
      const haut: [number, number, number] = [0, 1, 0];
      const q0 = tDessus.sommet([-e, y1, e], haut, -e, e, i, 1, TYPE_DESSUS);
      const q1 = tDessus.sommet([e, y1, e], haut, e, e, i, 1, TYPE_DESSUS);
      const q2 = tDessus.sommet([e, y1, -e], haut, e, -e, i, 1, TYPE_DESSUS);
      const q3 = tDessus.sommet([-e, y1, -e], haut, -e, -e, i, 1, TYPE_DESSUS);
      tDessus.quad(q0, q1, q2, q3);
    }
  }
  // fusion : d'abord les gradins (matière 0), puis le dessus (matière 1)
  const n0 = t.idx.length;
  const base = t.n;
  for (let k = 0; k < tDessus.n; k++) {
    t.pos.push(tDessus.pos[k * 3], tDessus.pos[k * 3 + 1], tDessus.pos[k * 3 + 2]);
    t.nor.push(tDessus.nor[k * 3], tDessus.nor[k * 3 + 1], tDessus.nor[k * 3 + 2]);
    t.uv.push(tDessus.uv[k * 2], tDessus.uv[k * 2 + 1]);
    t.pyr.push(tDessus.pyr[k * 3], tDessus.pyr[k * 3 + 1], tDessus.pyr[k * 3 + 2]);
    t.n++;
  }
  for (const k of tDessus.idx) t.idx.push(k + base);
  const groupes: [number, number, number][] = [[0, n0, 0]];
  if (tDessus.idx.length) groupes.push([n0, tDessus.idx.length, 1]);
  const g = t.geometrie(groupes);
  cacheAssises.set(cle, g);
  return g;
}

let lisse: THREE.BufferGeometry | null = null;
/**
 * Les quatre faces LISSES de la pyramide achevée (4 triangles), SOMMET À L'ORIGINE (la base est à
 * y = −150) : mise à l'échelle autour du sommet, la même géométrie donne le haut de la pyramide
 * au-dessus de n'importe quelle hauteur (le parement ravalé qui descend). Texture plaquée par la matière
 * en coordonnées du monde (les joints ne glissent pas quand le front descend).
 */
export function geometrieLisse(): THREE.BufferGeometry {
  if (lisse) return lisse;
  const D = GABARIT.demiCote, H = GABARIT.hauteur;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const l = Math.hypot(GABARIT.pente, 1);
  FACES.forEach((face) => {
    const [dx, dz] = DIR_FACE[face];
    const P = (le: number, y: number, d: number) => [dz * le + dx * d, y, -dx * le + dz * d];
    pos.push(...P(-D, -H, D), ...P(D, -H, D), 0, 0, 0);
    for (let k = 0; k < 3; k++) nor.push((dx * GABARIT.pente) / l, 1 / l, (dz * GABARIT.pente) / l);
    uv.push(0, 1, 1, 1, 0.5, 0);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  lisse = g;
  return g;
}
