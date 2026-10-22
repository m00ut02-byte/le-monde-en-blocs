import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { pixelTexture } from '../../../kit/textures';
import { hash2 } from '../../../kit/noise';

// Pavés texturés pour les navires et la glace : la texture pixel se RÉPÈTE (1 tuile de 16 px = `metresParTuile` m)
// au lieu de s'étirer sur les grandes faces. Géométries en cache par taille.

const geos = new Map<string, THREE.BoxGeometry>();
export function geoPave(size: V3, metresParTuile = 2): THREE.BoxGeometry {
  const cle = `${size.join(',')}|${metresParTuile}`;
  let g = geos.get(cle);
  if (g) return g;
  g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // faces de BoxGeometry : +x, −x, +y, −y, +z, −z (4 sommets chacune) ; dimensions (u, v) de chaque face
  const dims: [number, number][] = [
    [size[2], size[1]], [size[2], size[1]], [size[0], size[2]], [size[0], size[2]], [size[0], size[1]], [size[0], size[1]],
  ];
  for (let f = 0; f < 6; f++)
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / metresParTuile, (uv.getY(i) * dims[f][1]) / metresParTuile);
    }
  uv.needsUpdate = true;
  geos.set(cle, g);
  return g;
}

const texs = new Map<string, THREE.CanvasTexture>();
export function texRepetee(cle: string, w: number, h: number, paint: (x: number, y: number) => string | null): THREE.CanvasTexture {
  let t = texs.get(cle);
  if (!t) {
    t = pixelTexture(w, h, paint);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texs.set(cle, t);
  }
  return t;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function matPave(cle: string, opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  let m = mats.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 0.35, ...opts });
    mats.set(cle, m);
  }
  return m;
}

// ——— Textures du trois-mâts ———
const nuanceBois = (base: [number, number, number], x: number, y: number, s: number) => {
  const k = 0.86 + 0.22 * hash2(Math.floor(x / 8), y, s) + 0.06 * hash2(x, y, s + 1);
  return `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * k)})`;
};
/** Bordé noir goudronné (planches horizontales de 4 px). */
export const texCoqueNoire = () => texRepetee('coqueNoire', 16, 16, (x, y) => (y % 4 === 3 ? '#0d0b0a' : nuanceBois([44, 38, 33], x + (Math.floor(y / 4) % 2) * 5, Math.floor(y / 4), 11)));
/** Bande ocre avec sabords peints en noir (la livrée des trois-mâts marchands de 1840). */
export const texBandeOcre = () =>
  texRepetee('bandeOcre', 16, 16, (x, y) => {
    if (y < 2 || y > 13) return '#14110e';
    if (x >= 5 && x <= 10 && y >= 5 && y <= 10) return x === 5 || y === 5 ? '#3a2a12' : '#0b0a09';
    return nuanceBois([196, 146, 62], x, Math.floor(y / 4), 12);
  });
/** Pont en planches claires usées. */
export const texPont = () => texRepetee('pont', 16, 16, (x, y) => (x % 4 === 3 ? '#4b3a28' : nuanceBois([138, 110, 78], y + (Math.floor(x / 4) % 2) * 7, Math.floor(x / 4), 13)));
/** Bois des mâts et vergues. */
export const texMat = () => texRepetee('mat', 8, 16, (x, y) => nuanceBois(x < 2 ? [86, 62, 40] : [112, 82, 52], x, y >> 2, 14));
/** Toile des voiles : crème, laizes verticales, ralingue. */
export const texToile = () =>
  texRepetee('toile', 16, 16, (x, y) => {
    if (y === 0 || y === 15) return '#b9ab8c';
    const k = 0.94 + 0.06 * hash2(x, y, 15);
    return x % 4 === 0 ? `rgb(${Math.round(206 * k)},${Math.round(196 * k)},${Math.round(170 * k)})` : `rgb(${Math.round(232 * k)},${Math.round(224 * k)},${Math.round(200 * k)})`;
  });
/** Glace : blanc bleuté en strates. */
export const texGlace = () =>
  texRepetee('glace', 16, 16, (x, y) => {
    const s = hash2(x >> 1, y, 21);
    if (y % 5 === 4) return s > 0.5 ? '#a9cbe6' : '#bcd8ee';
    return s > 0.85 ? '#f4fbff' : s > 0.3 ? '#dcecf8' : '#cfe4f4';
  });
/** Neige du dessus. */
export const texNeige = () => texRepetee('neige', 16, 16, (x, y) => (hash2(x, y, 22) > 0.9 ? '#dfeaf4' : '#f3f7fb'));

/** Une corde (pavé fin) tendue de a à b. */
export function corde(a: V3, b: V3, ep = 0.07): { position: V3; quaternion: THREE.Quaternion; longueur: number; ep: number } {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = va.add(vb).multiplyScalar(0.5);
  return { position: [m.x, m.y, m.z], quaternion: q, longueur: L, ep };
}
