import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';

// Outils de la brique « jardin » (vidéo 15) : cotes, petits blocs instanciés (tout ce qui bouge), couleurs.
// Tout ce qui est sous terre se dessine EN INCRUSTATION sur les faces coupées du terrain de la vidéo 14
// (x = +4 et z = +9), à quelques millimètres devant, comme le tuyau de gouttière de la maison.

export const H = hash2;
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sortie = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const douce = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};

/** Cotes de la brique (1 u = 1 m, mêmes repères que la vidéo 14). */
export const CJ = {
  /** faces coupées du terrain */
  xf: 4,
  zf: 9,
  /** tuyau enterré : dessiné dans la face x = +4 de la charnière (sortie de la semelle) à son bout ; pente réglable */
  tuyau: { x: 3.4, yCharniere: -0.7, zDepart: -0.3, zCharniere: 3.12, zFin: 6.3, r: 0.1, chutes: { plat: 0, douce: 0.22, raide: 0.82 } },
  trou: { x: 2.85, z: 6.8, l: 1.0, prof: 1.5 },
  cabane: { x: 2.85, z: 6.8, l: 1.2, hAvant: 2.2, hArriere: 1.95 },
  /** cuve vue en coupe dans la face x = +4 (dessus abaissé à −0,6 pour passer sous le tuyau de gouttière, y −0,5…−0,3) */
  fosse: { x0: 1.5, x1: 3.95, z0: 6.1, z1: 7.5, haut: -0.6, bas: -2.15, ep: 0.12, depot: -1.75, eau: -1.15, croute: -1.03 },
  /** tranchées d'épandage parallèles à X, coupées par la face x = +4 ; la dernière est coupée en long par la face z = +9 */
  drains: { z: [7.78, 8.3, 8.82] as const, demi: 0.16, haut: -0.6, bas: -1.05, yTuyau: -0.8, rTuyau: 0.06, x0: -8, x1: 3.95, xCollecteur: 0.8 },
  nappe: { haut: -2.55, bas: -3.0 },
} as const;

/** Chute du tuyau sur sa partie visible selon la pente (−1 trop plat, 0 bonne pente douce, 1 trop penché). */
export const chuteTuyau = (pente: number) => {
  const c = CJ.tuyau.chutes;
  return pente < 0 ? lerp(c.douce, c.plat, -pente) : lerp(c.douce, c.raide, pente);
};

/** Point sur l'axe du tuyau (s = 0 à la charnière, 1 au bout), décalé de h perpendiculairement (vers le haut), sur la face x = +4. */
export function pointTuyau(pente: number, s: number, h = 0, dx = 0): V3 {
  const T = CJ.tuyau;
  const L = T.zFin - T.zCharniere, ch = chuteTuyau(pente);
  const n = Math.hypot(L, ch), cz = L / n, sy = ch / n;
  return [CJ.xf + dx, T.yCharniere - s * ch + h * cz, T.zCharniere + s * L + h * sy];
}
export const angleTuyau = (pente: number) => Math.atan2(chuteTuyau(pente), CJ.tuyau.zFin - CJ.tuyau.zCharniere);
export const longueurTuyau = (pente: number) => Math.hypot(CJ.tuyau.zFin - CJ.tuyau.zCharniere, chuteTuyau(pente));

// ————————————————— petits blocs instanciés —————————————————
/** p = centre, s = tailles ; rx / ry = rotations (rad) autour de X / Y. */
export type Bloc = { p: V3; s: V3; c: string; rx?: number; ry?: number };
export type Genre = 'mat' | 'lum' | 'eau' | 'voile';

const unite = new THREE.BoxGeometry(1, 1, 1);
const mats: Partial<Record<Genre, THREE.Material>> = {};
export function matGenre(g: Genre): THREE.Material {
  return (mats[g] ??=
    g === 'mat'
      ? new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.3 })
      : g === 'lum'
        ? new THREE.MeshBasicMaterial({})
        : g === 'eau'
          ? new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0, transparent: true, opacity: 0.88, depthWrite: false, envMapIntensity: 0.25 })
          : new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false }));
}

const mT = new THREE.Matrix4(), qT = new THREE.Quaternion(), eT = new THREE.Euler(), vP = new THREE.Vector3(), vS = new THREE.Vector3(), cT = new THREE.Color();

export const Blocs: React.FC<{ liste: Bloc[]; genre: Genre; max?: number; ombre?: boolean; ordre?: number }> = ({ liste, genre, max = 4000, ombre = false, ordre = 0 }) => {
  const im = useMemo(() => {
    const m = new THREE.InstancedMesh(unite, matGenre(genre), max);
    m.setColorAt(0, new THREE.Color('#ffffff'));
    m.frustumCulled = false;
    return m;
  }, [genre, max]);
  let n = 0;
  for (const b of liste) {
    if (n >= max) break;
    if (b.s[0] <= 1e-4 || b.s[1] <= 1e-4 || b.s[2] <= 1e-4) continue;
    eT.set(b.rx ?? 0, b.ry ?? 0, 0, 'YXZ');
    qT.setFromEuler(eT);
    mT.compose(vP.set(b.p[0], b.p[1], b.p[2]), qT, vS.set(b.s[0], b.s[1], b.s[2]));
    im.setMatrixAt(n, mT);
    im.setColorAt(n, cT.set(b.c));
    n++;
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = ombre;
  im.receiveShadow = genre === 'mat';
  im.renderOrder = ordre;
  return <primitive object={im} />;
};

/** Collecteur : une liste par genre. */
export function collecteur() {
  const l: Record<Genre, Bloc[]> = { mat: [], lum: [], eau: [], voile: [] };
  const add = (g: Genre, p: V3, s: V3, c: string, rx?: number, ry?: number) => l[g].push({ p, s, c, rx, ry });
  return { l, add };
}
export type Add = ReturnType<typeof collecteur>['add'];

/** Incrustation sur la face x = +4 : (z, y) du centre, (lz, ly) tailles, relief d (épaisseur devant la face), décalage k. */
export const surX = (add: Add, g: Genre, z: number, y: number, lz: number, ly: number, c: string, k = 0.004, d = 0.006, rx?: number) =>
  add(g, [CJ.xf + k + d / 2, y, z], [d, ly, lz], c, rx);
/** Incrustation sur la face z = +9 : (x, y) du centre. */
export const surZ = (add: Add, g: Genre, x: number, y: number, lx: number, ly: number, c: string, k = 0.004, d = 0.006) =>
  add(g, [x, y, CJ.zf + k + d / 2], [lx, ly, d], c);

// ————————————————— couleurs —————————————————
export const COUL = {
  grisBrun: '#8d7b5d',
  grisBrunClair: '#a39373',
  cube: '#5e4a36',
  pvc: '#d8d3c6',
  pvcOmbre: '#a9a397',
  interieurTuyau: '#3a322a',
  beton: '#a9aaa4',
  betonSombre: '#8f918c',
  fondCuve: '#4e4a44',
  depot: ['#6b5641', '#5d4a37', '#7a634a'],
  croute: ['#cdb77a', '#bea768', '#d9c48c'],
  gravier: ['#9a958c', '#b3ada2', '#85807a', '#c4beb2', '#77736d'],
  gravierMouille: ['#6f6a62', '#7f796f', '#5f5b55', '#8a8378', '#57534e'],
  bleu: '#56b8ff',
  bleuLimpide: '#8fd8ff',
  nappe: '#2a7fd6',
  nappeHaut: '#8fd0ff',
  odeur: '#b9e8a0',
} as const;

const cMix = new THREE.Color(), cMix2 = new THREE.Color();
/** mélange de deux couleurs '#rrggbb' */
export const melange = (a: string, b: string, t: number) => '#' + cMix.set(a).lerp(cMix2.set(b), clamp01(t)).getHexString();
