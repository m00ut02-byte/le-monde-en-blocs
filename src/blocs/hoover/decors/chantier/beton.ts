import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { clamp, memo } from '../../../parachute/decors/interieurs/outils';

// Matières communes du chantier rapproché et de la coupe (vidéo 10) :
//  - béton en BLOCS de 0,5 m (grain en pixels, joints très légers : 16 pixels par mètre, comme les tuiles du kit) ;
//  - béton frais gris foncé luisant ;
//  - couleur de la chaleur : gris → orange → rouge (fil rouge visuel de la vidéo).
// Les UV viennent de `construireBoites` (1 unité d'UV = 2 m) : la texture du béton sec (64 px, repeat 0,5) couvre 4 m.

/** grain du béton sec : blocs de 8 pixels (0,5 m) */
export const texBeton = memo(() => {
  // 64 pixels sur 4 m (repeat 0,5) : blocs de 8 pixels, taches de laitance de 2 m, joints à peine marqués
  const t = pixelTexture(64, 64, (x, y) => {
    const bx = x >> 3, by = y >> 3;
    let v = 0.9 + 0.05 * (hash2(bx, by, 1031) - 0.5) + 0.05 * (hash2(x, y, 1032) - 0.5);
    v += 0.08 * (hash2(x >> 5, y >> 5, 1034) - 0.5) + 0.05 * (hash2((x + 3) >> 4, (y + 5) >> 4, 1035) - 0.5);
    if ((x & 7) === 0 || (y & 7) === 0) v -= 0.04;
    if (hash2(x, y, 1033) > 0.975) v -= 0.1;
    const g = Math.round(clamp(v) * 255).toString(16).padStart(2, '0');
    return `#${g}${g}${g}`;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.5, 0.5);
  return t;
});

/** grain du béton frais : marbré, sans joints (il n'a pas encore pris) */
export const texFrais = memo(() => {
  const t = pixelTexture(32, 32, (x, y) => {
    const v = 0.86 + 0.1 * hash2(x >> 2, y >> 2, 1041) + 0.05 * hash2(x, y, 1042);
    const g = Math.round(clamp(v) * 255).toString(16).padStart(2, '0');
    return `#${g}${g}${g}`;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

/** lueur du béton chaud : orange dans les creux (fines fissures) et quelques points en surface, noir ailleurs */
export const texLueur = memo(() => {
  const t = pixelTexture(32, 32, (x, y) => {
    const a = Math.abs(hash2(x >> 2, y >> 2, 1051) - 0.5);
    const creux = (x + 2 * y) % 11 === 0 && hash2(x >> 3, y >> 3, 1052) > 0.45 ? 1 : 0;
    const point = hash2(x, y, 1053) > 0.985 && a < 0.25 ? 0.7 : 0;
    const v = Math.max(creux, point);
    if (v <= 0) return '#000000';
    const r = Math.round(255 * v).toString(16).padStart(2, '0'), g = Math.round(110 * v).toString(16).padStart(2, '0'), b = Math.round(25 * v).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

/** béton sec (couleur portée par les sommets) */
export const matBetonSec = memo(
  () => new THREE.MeshStandardMaterial({ map: texBeton(), vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.25 }),
);
/** béton frais : gris foncé, luisant ; `emissive` réglé par la chaleur */
export const matBetonFrais = memo(
  () => new THREE.MeshStandardMaterial({ map: texFrais(), color: '#625f5a', roughness: 0.32, metalness: 0.05, envMapIntensity: 0.3 }),
);

const GRIS = new THREE.Color('#a4a29c');
const ORANGE = new THREE.Color('#f08a32');
const ROUGE = new THREE.Color('#ff3c14');
const tmp = new THREE.Color();
/** couleur du béton selon sa chaleur h (0 froid gris, 0,5 orange, 1 rouge) */
export function couleurChaleur(h: number, out: THREE.Color = tmp): THREE.Color {
  const t = clamp(h);
  if (t < 0.5) return out.copy(GRIS).lerp(ORANGE, t / 0.5);
  return out.copy(ORANGE).lerp(ROUGE, (t - 0.5) / 0.5);
}
/** lueur propre (émissive) du béton chaud : nulle sous 0,25 */
export const lueurChaleur = (h: number) => Math.pow(clamp((h - 0.2) / 0.8), 1.4) * 0.6;
