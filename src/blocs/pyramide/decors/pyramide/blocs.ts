import * as THREE from 'three';
import { TileName, tileUV } from '../../../kit/textures';
import { BLOCKS } from '../../../kit/voxel';
import { hash2 } from '../../../kit/noise';

// Petit mailleur de PAVÉS LIBRES compatible avec la matière des blocs du kit (worldMaterials().solid) :
// mêmes attributs que kit/voxel.ts (position, normal, uv dans l'atlas, color = ombrage × teinte, ciel),
// mêmes conventions de faces. Il sert au dessus du chantier : des blocs d'une unité posés avec de vrais
// joints (chaque pierre est un peu plus étroite que sa case, le joint est un pavé sombre en retrait).
// Un BlocPierre (objets/) posé parmi eux a exactement le même grain et le même éclairage.

export type V3n = [number, number, number];
type FaceDef = { n: V3n; u: V3n; v: V3n; o: V3n; kind: 'top' | 'side' | 'bottom' };
/** Mêmes faces que kit/voxel.ts (u × v = normale) : 0 dessus, 1 dessous, 2 +X, 3 −X, 4 +Z, 5 −Z. */
export const FACES_PAVE: FaceDef[] = [
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0], kind: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0], kind: 'bottom' },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], o: [1, 0, 1], kind: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0], kind: 'side' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1], kind: 'side' },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], o: [1, 0, 0], kind: 'side' },
];
export const F_DESSUS = 0, F_DESSOUS = 1, F_EST = 2, F_OUEST = 3, F_SUD = 4, F_NORD = 5;
/** Signes (le long de u, le long de v) des 4 coins d'une face, comme dans le kit. */
export const COINS_FACE: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

export type Boite = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number };

/** Tuile d'une face d'un bloc du kit, variantes comprises (choix déterministe par `graine`). */
export function tuileDe(id: number, kind: 'top' | 'side' | 'bottom', graine: number): TileName {
  const def = BLOCKS[id];
  const liste = def.variants?.[kind];
  if (liste && liste.length) return liste[Math.floor(hash2(graine * 7 + 3, graine * 11 + 5, 501) * liste.length) % liste.length];
  return kind === 'top' ? def.top : kind === 'bottom' ? def.bottom : def.side;
}

export class TamponBlocs {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  n = 0;

  /**
   * Une face d'un pavé. `lum` = luminosité des 4 coins (ordre du kit : origine, +u, +u+v, +v), multipliée par
   * `teinte`. `part` (0 → 1) = fraction de la tuile utilisée (petits éclats : mêmes pixels que les gros blocs).
   */
  face(b: Boite, fi: number, tuile: TileName, lum: [number, number, number, number], teinte: V3n, graine: number, part = 1) {
    const f = FACES_PAVE[fi];
    const t: V3n = [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0];
    const [u0, v0, u1, v1] = tileUV(tuile);
    const h = hash2(graine * 3 + fi * 17, graine * 5 + 29, 777 + (f.kind === 'side' ? fi : 0));
    const miroir = f.kind === 'side' && h > 0.5;
    const rot = f.kind === 'side' ? 0 : Math.floor(h * 4);
    // fenêtre dans la tuile (pour `part` < 1) : décalée selon la graine
    const du = (u1 - u0) * part, dv = (v1 - v0) * part;
    const ou = u0 + (u1 - u0 - du) * hash2(graine, fi, 778);
    const ov = v0 + (v1 - v0 - dv) * hash2(graine, fi, 779);
    const base = this.n;
    for (let c = 0; c < 4; c++) {
      const cu = COINS_FACE[c][0] > 0 ? 1 : 0, cv = COINS_FACE[c][1] > 0 ? 1 : 0;
      const rel = [f.o[0] + f.u[0] * cu + f.v[0] * cv, f.o[1] + f.u[1] * cu + f.v[1] * cv, f.o[2] + f.u[2] * cu + f.v[2] * cv];
      this.pos.push(b.x0 + rel[0] * t[0], b.y0 + rel[1] * t[1], b.z0 + rel[2] * t[2]);
      this.nor.push(f.n[0], f.n[1], f.n[2]);
      let ta = cu, tb = cv;
      if (miroir) ta = 1 - ta;
      for (let r = 0; r < rot; r++) [ta, tb] = [tb, 1 - ta];
      this.uv.push(ou + du * ta, ov + dv * (1 - tb));
      this.col.push(lum[c] * teinte[0], lum[c] * teinte[1], lum[c] * teinte[2]);
      this.n++;
    }
    // même choix de diagonale que le kit (pas d'artefact d'ombrage)
    if (lum[0] + lum[2] > lum[1] + lum[3]) this.idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
    else this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Un pavé entier d'une seule luminosité par face (faces choisies ; défaut : toutes sauf le dessous). */
  pave(b: Boite, tuileCote: TileName, tuileDessus: TileName, lumCote: number, lumDessus: number, teinte: V3n, graine: number, part = 1, faces: number[] = [0, 2, 3, 4, 5]) {
    for (const fi of faces) {
      const l = fi === F_DESSUS ? lumDessus : lumCote;
      // pied un peu plus sombre (ombrage du contact avec le sol)
      const lum: [number, number, number, number] = fi === F_DESSUS || fi === F_DESSOUS ? [l, l, l, l] : [l * 0.72, l * 0.72, l, l];
      this.face(b, fi, fi === F_DESSUS ? tuileDessus : tuileCote, lum, teinte, graine + fi, part);
    }
  }

  geometrie(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('ciel', new THREE.Float32BufferAttribute(new Float32Array(this.n), 1));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
