import React, { useMemo } from 'react';
import * as THREE from 'three';
import { TileName, tileUV } from '../../kit/textures';
import { worldMaterials } from '../../kit/World';
import { hash2 } from '../../kit/noise';
import type { V3 } from '../../kit/camera';

// Pavés d'accessoires taillés dans les TUILES DE L'ATLAS du kit et rendus avec LA matière des blocs
// du monde (worldMaterials().solid) : un traîneau en « écorce » ou un bloc de calcaire mobile ont donc
// exactement le grain, l'éclairage et l'étalonnage du décor. La densité de pixels reste celle du monde
// (16 pixels par unité) : une face plus longue qu'une unité est découpée en cases d'une tuile.

type Face = { n: V3; u: V3; v: V3; kind: 'top' | 'side' | 'bottom' };
// Même convention que kit/voxel.ts (u × v = normale).
const FACES: Face[] = [
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], kind: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], kind: 'bottom' },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], kind: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], kind: 'side' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], kind: 'side' },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], kind: 'side' },
];
const axe = (a: V3) => (a[0] !== 0 ? 0 : a[1] !== 0 ? 1 : 2);

export type TuilesPave = {
  /** tuile des faces qui longent le fil (ou de toutes les faces si rien d'autre n'est précisé) */
  cote: TileName;
  /** tuile du dessus (défaut : `cote`) */
  dessus?: TileName;
  /** tuile du dessous (défaut : `cote`) */
  dessous?: TileName;
  /** tuile des deux bouts (faces perpendiculaires au fil) ; défaut : `cote` */
  bout?: TileName;
};

export type OptionsPave = {
  /** dimensions (x, y, z) en unités monde */
  taille: V3;
  tuiles: TuilesPave;
  /** axe du fil du bois : les rainures de la tuile courent le long de cet axe (0 = x, 1 = y, 2 = z) */
  fil?: 0 | 1 | 2;
  /** teinte multiplicative (un nombre, ou rouge/vert/bleu) ; peut dépasser 1 pour éclaircir */
  teinte?: number | V3;
  /** variante déterministe (décalage des découpes dans la tuile, rotation des dessus) */
  graine?: number;
  /** assombrit le bas des côtés comme l'ombrage des recoins du monde (0 = rien, 1 = bloc posé au sol) */
  contactSol?: number;
  /** teinte propre aux deux bouts (défaut : `teinte`) */
  teinteBout?: number | V3;
  /**
   * Bloc d'une unité « comme dans le monde » : une tuile ENTIÈRE par face, dans l'ordre du mailleur
   * (dessus, dessous, +x, −x, +z, −z), tournée (dessus, dessous : quarts de tour) ou retournée (côtés).
   * Prioritaire sur `tuiles` et `fil`.
   */
  faces?: FaceEntiere[];
};
export type FaceEntiere = { tuile: TileName; rot: number; miroir: boolean };

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * Géométrie d'un pavé CENTRÉ sur l'origine, avec les attributs attendus par la matière du monde
 * (position, normal, uv dans l'atlas, color, ciel). Mise en cache par jeu d'options.
 */
export function geometriePave(o: OptionsPave): THREE.BufferGeometry {
  const t = o.teinte ?? 1;
  const teinte: V3 = typeof t === 'number' ? [t, t, t] : t;
  const contact = Math.round(Math.max(0, Math.min(1, o.contactSol ?? 0)) * 8) / 8;
  const tb0 = o.teinteBout ?? teinte;
  const teinteBout: V3 = typeof tb0 === 'number' ? [tb0, tb0, tb0] : tb0;
  const cle = JSON.stringify([o.taille, o.tuiles, o.fil ?? -1, teinte, teinteBout, o.graine ?? 0, contact, o.faces ?? 0]);
  const deja = cache.get(cle);
  if (deja) return deja;

  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ciel: number[] = [], idx: number[] = [];
  const g = o.graine ?? 0;
  const demi: V3 = [o.taille[0] / 2, o.taille[1] / 2, o.taille[2] / 2];
  FACES.forEach((f, fi) => {
    const an = axe(f.n), au = axe(f.u), av = axe(f.v);
    const du = o.taille[au], dv = o.taille[av];
    const estBout = o.fil !== undefined && an === o.fil;
    let tuile: TileName = o.tuiles.cote;
    if (estBout && o.tuiles.bout) tuile = o.tuiles.bout;
    else if (f.kind === 'top' && o.tuiles.dessus) tuile = o.tuiles.dessus;
    else if (f.kind === 'bottom' && o.tuiles.dessous) tuile = o.tuiles.dessous;
    const entiere = o.faces?.[fi];
    if (entiere) tuile = entiere.tuile;
    const [u0, v0, u1, v1] = tileUV(tuile);
    // le fil court le long de l'axe u de la face : on échange les deux axes de la tuile
    const tourne = !entiere && o.fil !== undefined && au === o.fil;
    const nu = entiere ? 1 : Math.max(1, Math.ceil(du - 1e-6));
    const nv = entiere ? 1 : Math.max(1, Math.ceil(dv - 1e-6));
    const tf = estBout ? teinteBout : teinte;
    for (let iv = 0; iv < nv; iv++) {
      for (let iu = 0; iu < nu; iu++) {
        const a0 = (du * iu) / nu, a1 = (du * (iu + 1)) / nu;
        const b0 = (dv * iv) / nv, b1 = (dv * (iv + 1)) / nv;
        const wu = Math.min(1, a1 - a0), wv = Math.min(1, b1 - b0);
        // découpe de la tuile : une fenêtre de la bonne taille, placée au hasard (stable) sur la grille des pixels
        const libreA = tourne ? 1 - wv : 1 - wu, libreB = tourne ? 1 - wu : 1 - wv;
        const oa = entiere ? 0 : Math.round(hash2(g * 13 + fi * 7 + iu, iv * 11 + fi, 31) * libreA * 16) / 16;
        const ob = entiere ? 0 : Math.round(hash2(g * 17 + fi * 5 + iv, iu * 3 + fi, 32) * libreB * 16) / 16;
        const base = pos.length / 3;
        const coins: [number, number][] = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
        const coinsUV: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
        for (let c = 0; c < 4; c++) {
          const [a, b] = coins[c];
          const p: V3 = [0, 0, 0];
          for (let k = 0; k < 3; k++) p[k] = f.n[k] * demi[k] + f.u[k] * (a - du / 2) + f.v[k] * (b - dv / 2);
          pos.push(p[0], p[1], p[2]);
          nor.push(f.n[0], f.n[1], f.n[2]);
          let [ta, tb] = coinsUV[c];
          if (entiere) {
            if (entiere.miroir) ta = 1 - ta;
            for (let r = 0; r < entiere.rot; r++) [ta, tb] = [tb, 1 - ta];
          } else if (tourne) {
            [ta, tb] = [oa + tb * wv, ob + ta * wu];
          } else {
            ta = oa + ta * wu;
            tb = ob + tb * wv;
          }
          uv.push(u0 + (u1 - u0) * ta, v1 + (v0 - v1) * tb);
          // ombrage du bas des côtés (bloc posé) : même pente que l'occlusion des recoins du monde (1 → 0,6)
          const bas = f.kind === 'side' && p[1] < 0 ? 1 - 0.4 * contact : 1;
          col.push(tf[0] * bas, tf[1] * bas, tf[2] * bas);
          ciel.push(0);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('ciel', new THREE.Float32BufferAttribute(ciel, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  cache.set(cle, geo);
  return geo;
}

/** Pavé d'accessoire en tuiles de l'atlas (matière du monde), centré sur `at`, rotations en degrés (ordre YXZ). */
export const Pave: React.FC<OptionsPave & { at?: V3; rot?: V3; ombre?: boolean }> = ({ at = [0, 0, 0], rot = [0, 0, 0], ombre = true, ...o }) => {
  const cle = JSON.stringify(o);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(() => geometriePave(o), [cle]);
  const r = rot.map((d) => (d * Math.PI) / 180) as V3;
  return <mesh geometry={geo} material={worldMaterials().solid} position={at} rotation={[r[0], r[1], r[2], 'YXZ']} castShadow={ombre} receiveShadow />;
};

// ——— petits cubes unis (particules, mortier, fibres) ———
const cubeUnite = new THREE.BoxGeometry(1, 1, 1);
const matieresUnies = new Map<string, THREE.MeshStandardMaterial>();
/** Matière unie mate, mise en cache par couleur (`lueur` : part de la couleur émise, pour ne pas s'éteindre à l'ombre). */
export function matiereUnie(couleur: string, lueur = 0, opacite = 1): THREE.MeshStandardMaterial {
  const cle = `${couleur}/${lueur}/${opacite}`;
  let m = matieresUnies.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 });
    if (lueur > 0) {
      m.emissive = new THREE.Color(couleur);
      m.emissiveIntensity = lueur;
    }
    if (opacite < 1) {
      m.transparent = true;
      m.opacity = opacite;
      m.depthWrite = false;
    }
    matieresUnies.set(cle, m);
  }
  return m;
}
export type Cube = {
  /** centre (monde) */
  p: V3;
  /** dimensions (un nombre = cube) */
  t: number | V3;
  /** rotation en degrés (ordre YXZ) */
  r?: V3;
  couleur: string;
};
/** Affiche une liste de petits cubes unis (géométrie partagée, une matière par couleur). */
export const Cubes: React.FC<{ cubes: Cube[]; lueur?: number; ombre?: boolean; opacite?: number }> = ({ cubes, lueur = 0, ombre = true, opacite = 1 }) => (
  <>
    {cubes.map((c, i) => {
      const s: V3 = typeof c.t === 'number' ? [c.t, c.t, c.t] : c.t;
      if (s[0] <= 0.0005 || s[1] <= 0.0005 || s[2] <= 0.0005) return null;
      const r = c.r ?? [0, 0, 0];
      return (
        <mesh
          key={i}
          geometry={cubeUnite}
          material={matiereUnie(c.couleur, lueur, opacite)}
          renderOrder={opacite < 1 ? 4 : 0}
          position={c.p}
          scale={s}
          rotation={[(r[0] * Math.PI) / 180, (r[1] * Math.PI) / 180, (r[2] * Math.PI) / 180, 'YXZ']}
          castShadow={ombre}
          receiveShadow
        />
      );
    })}
  </>
);
