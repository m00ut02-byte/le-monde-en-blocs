import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { VoxelWorld } from '../../../kit/World';
import { B } from '../../../kit/voxel';
import { Humain } from '../../../persos/Humain';
import { CAROTTE } from '../../../persos/humain/gibraltar';
import { repereHumain } from '../../../persos/humain/ouvrier';
import { baseTuile, Boites, Cube, fusionnerCubes, geoNappe, GrillePeinte, h, hash2, LotCubes, lerp, lisse, matCubes, memo, Nappe, tire, vnoise, clamp } from './commun';
import type { Boite } from './commun';

// COUPE DU FOND MARIN (S08) : bloc-diagramme coupé en face avant (plan z = COUPE.face, caméra vers −z). En surface, un
// bateau-foreuse en blocs (1 unité = 1 m : coque, château, hélipad, grue, derrick en treillis sur un porte-à-faux) ;
// dessous, verticale compressée (schéma vivant) : eau bleue en dégradé (≈ 2 000 m), vase, ÉPAISSE couche de SEL blanc
// cristallin (> 1 km, cristaux cubiques en relief qui scintillent), roche. `forage` : le train de tiges descend jusque
// dans le sel (gerbes de vase puis d'éclats de sel) ; `carotte` : une carotte blanche lumineuse remonte et sort sur le pont.
// `geologue` (image locale) : le géologue (Humain, tenue chercheurTerrain, geste souleveCarotte) soulève la carotte.

export const COUPE = {
  face: 4,
  x0: -45,
  x1: 45,
  arriere: -30,
  surface: 0,
  fondMer: -14,
  vase: -20,
  sel: -54,
  roche: -124,
  /** pont principal du bateau, dessus du plancher de forage */
  pont: 3,
  plancher: 4,
  /** axe du train de tiges (x, z) */
  tige: [0, 4.35] as [number, number],
  /** sommet du derrick */
  derrick: 25,
};
/** Le géologue : place sur le pont (devant la table à carottes), regard vers +z (la caméra). */
export const GEOLOGUE = { at: [-7.2, COUPE.pont, 2.7] as V3, yaw: 0, graine: 'geologue13' };

// ——— Eau en coupe : dégradé bleu par paliers « pixel », rais de lumière, tout dans le shader ———
const matEauCoupe = memo(
  () =>
    new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, haut: { value: COUPE.surface }, bas: { value: COUPE.fondMer } },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float t; uniform float haut; uniform float bas; varying vec3 vW;
        float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec2 q = floor(vec2(vW.x + vW.z, vW.y) * 2.0) / 2.0;            // carreaux de 0,5 m (pixel)
          float k = clamp((haut - q.y) / (haut - bas), 0.0, 1.0);
          float pal = floor(k * 9.0) / 9.0;                              // paliers de couleur
          vec3 c0 = vec3(0.16, 0.62, 0.80), c1 = vec3(0.05, 0.30, 0.56), c2 = vec3(0.015, 0.08, 0.20);
          vec3 c = pal < 0.5 ? mix(c0, c1, pal * 2.0) : mix(c1, c2, (pal - 0.5) * 2.0);
          // rais de lumière obliques qui ondulent, plus forts près de la surface
          float r = sin((q.x + q.y * 0.45) * 0.35 + t * 0.03) * sin((q.x - q.y * 0.2) * 0.13 - t * 0.02);
          c += vec3(0.10, 0.16, 0.16) * smoothstep(0.55, 0.95, r) * (1.0 - k) * (1.0 - k);
          c *= 0.94 + 0.06 * hsh(q);
          // liseré clair sous la surface
          c = mix(c, vec3(0.55, 0.85, 0.92), smoothstep(0.6, 0.0, haut - vW.y) * 0.6);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
);
const geoFaceEau = memo(() => {
  const g = new THREE.PlaneGeometry(COUPE.x1 - COUPE.x0, COUPE.surface - COUPE.fondMer);
  g.translate((COUPE.x0 + COUPE.x1) / 2, (COUPE.surface + COUPE.fondMer) / 2, COUPE.face);
  return g;
});
const geoCoteEau = memo(() => {
  const g = new THREE.PlaneGeometry(COUPE.face - COUPE.arriere, COUPE.surface - COUPE.fondMer);
  g.rotateY(Math.PI / 2);
  g.translate(COUPE.x1, (COUPE.surface + COUPE.fondMer) / 2, (COUPE.face + COUPE.arriere) / 2);
  return g;
});

// ——— Sous le fond : vase, sel, roche (grilles de 1 m ; le sel est en bandes : sel blanc, lits gris d'anhydrite, halite rosée) ———
const NX = COUPE.x1 - COUPE.x0, NZ = COUPE.face - COUPE.arriere;
const BASE_ROCHE = baseTuile('rocheStrate');
const BASE_VASE = baseTuile('mud');
/** couleur d'un lit de sel selon sa hauteur (m au-dessus du bas du sel) */
function litSel(y: number, x: number): string | undefined {
  const k = y + 0.6 * Math.sin(x * 0.06);
  if (Math.abs(k - 7.5) < 0.55 || Math.abs(k - 19) < 0.5 || Math.abs(k - 27.5) < 0.45) return '#a9aebb';
  if (k > 11.5 && k < 14) return '#f4e2de';
  if (k > 30) return '#e9eef2';
  return undefined; // blanc de la tuile
}
const grilleSous = memo(() => {
  const ny = COUPE.fondMer + 2 - COUPE.roche;
  const g = new GrillePeinte(NX, ny, NZ);
  const y0 = COUPE.roche;
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const x = COUPE.x0 + i + 0.5;
      // fond de la mer ondulé (vase), toit du sel bombé (dôme de sel sous la foreuse)
      const fondM = COUPE.fondMer + Math.round(1.2 * vnoise(x / 9, k / 9, 3) - 0.4);
      const toitSel = COUPE.vase + Math.round(1.5 * Math.exp(-((x / 22) ** 2)) + 0.8 * vnoise(x / 7, k / 7, 8) - 0.4);
      const basSel = COUPE.sel + Math.round(1.2 * vnoise(x / 11, k / 5, 4) - 0.6);
      for (let y = y0; y < fondM; y++) {
        const j = y - y0;
        if (y >= toitSel) g.pose(i, j, k, hash2(i, j, k) < 0.35 ? B.wetMud : B.mud, y === fondM - 1 ? '#6e6250' : '#5c4e3e', BASE_VASE);
        else if (y >= basSel) g.pose(i, j, k, B.snow, litSel(y - COUPE.sel, x));
        else g.pose(i, j, k, B.roche, tire([['#6a5646', 3], ['#5a4a40', 2], ['#7a6250', 1]], hash2(i >> 2, j >> 1, 5)), BASE_ROCHE);
      }
    }
  return g;
});
const tintSous = (x: number, y: number, z: number, id: number) => (id === B.snow ? 1.05 + 0.08 * hash2(x, y, z) : 0.9 + 0.2 * hash2(x >> 1, y, z >> 1));

// ——— Cristaux de sel en relief sur la face (cubes de halite) ———
const lotCristaux = memo(() => {
  const cubes: Cube[] = [];
  for (let i = 0; i < 420; i++) {
    const x = COUPE.x0 + 1 + h(i, 51) * (NX - 2), y = COUPE.sel + 1 + h(i, 52) * (COUPE.vase - COUPE.sel - 2.5);
    const s = 0.35 + Math.pow(h(i, 53), 2.5) * 1.3;
    const c = litSel(y - COUPE.sel, x) ?? tire([['#f6f8fa', 4], ['#e8f0f6', 2], ['#fbf3ee', 1]], h(i, 54));
    cubes.push({ p: [x, y, COUPE.face + s * 0.25], s: [s, s, s], c, rot: [(h(i, 55) - 0.5) * 0.5, (h(i, 56) - 0.5) * 0.4] });
  }
  // côté droit du bloc
  for (let i = 0; i < 120; i++) {
    const z = COUPE.arriere + 1 + h(i, 61) * (NZ - 2), y = COUPE.sel + 1 + h(i, 62) * (COUPE.vase - COUPE.sel - 2.5);
    const s = 0.35 + Math.pow(h(i, 63), 2.5) * 1.1;
    cubes.push({ p: [COUPE.x1 + s * 0.25, y, z], s: [s, s, s], c: '#f2f6f9', rot: [(h(i, 65) - 0.5) * 0.5, (h(i, 66) - 0.5) * 0.4] });
  }
  return fusionnerCubes(cubes);
});
const matSel = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, envMapIntensity: 0.9, emissive: new THREE.Color('#d8e6f0'), emissiveIntensity: 0.12 }));

// ——— Bateau-foreuse (grille peinte de 0,5 m ; repère monde) ———
const CB = 0.5;
const OB: V3 = [-22, -3, -9.5];
const BNX = 88, BNY = 32, BNZ = 32;
const grilleBateau = memo(() => {
  const g = new GrillePeinte(BNX, BNY, BNZ);
  const zc = -2.5;
  for (let k = 0; k < BNZ; k++)
    for (let i = 0; i < BNX; i++) {
      const x = OB[0] + (i + 0.5) * CB, z = OB[2] + (k + 0.5) * CB;
      const demi = x > 13 ? 6.9 * Math.sqrt(Math.max(0, 1 - ((x - 13) / 9) ** 2)) : 6.9;
      const dz = Math.abs(z - zc);
      if (dz > demi) continue;
      const bord = dz > demi - 0.55 || x < -21.4;
      for (let j = 0; j < 12; j++) {
        const y = OB[1] + (j + 0.5) * CB;
        // la coque s'affine vers le fond à la proue
        if (x > 13 && y < 0 && dz > demi * (0.55 + 0.45 * ((y + 3) / 3))) continue;
        const c = y < -0.5 ? '#a8382c' : y < 0 ? '#1e2226' : y < 2.5 ? '#203a58' : bord ? '#e8e8e2' : '#5e6a62';
        g.pose(i, j, k, B.snow, c);
      }
      if (bord) g.pose(i, 12, k, B.snow, '#2c4766'); // pavois
    }
  const P = (x: number, y: number, z: number) => [Math.floor((x - OB[0]) / CB), Math.floor((y - OB[1]) / CB), Math.floor((z - OB[2]) / CB)] as const;
  const boite = (a: V3, b: V3, c: string | ((x: number, y: number, z: number) => string | undefined)) => {
    const [i0, j0, k0] = P(...a), [i1, j1, k1] = P(b[0] - 0.01, b[1] - 0.01, b[2] - 0.01);
    g.boite(i0, j0, k0, i1, j1, k1, B.snow, c);
  };
  // château (logements) à la proue, fenêtres en bandes, passerelle vitrée
  boite([9, 3, -8.5], [17, 11, 2], (x, y, z) => {
    const k = z === P(0, 0, 1.75)[2] || x === P(16.75, 0, 0)[0];
    const yy = OB[1] + (y + 0.5) * CB;
    if (k && (Math.abs(yy - 5.25) < 0.3 || Math.abs(yy - 7.25) < 0.3 || Math.abs(yy - 9.25) < 0.3) && x % 3 !== 0) return '#22344c';
    return '#ecebe4';
  });
  boite([10, 11, -7.5], [16.5, 12.5, 1], (_x, y) => (y === P(0, 11.25, 0)[1] ? '#1b2a40' : '#f2f1ea'));
  // hélipad en porte-à-faux sur la proue, anneau jaune
  boite([16.5, 11.5, -6], [22, 12, 0.5], (x, _y, z) => {
    const xx = OB[0] + (x + 0.5) * CB - 19.25, zz = OB[2] + (z + 0.5) * CB + 2.75;
    const r = Math.hypot(xx, zz);
    return r > 1.7 && r < 2.25 ? '#e8c840' : '#2e5a40';
  });
  // cheminée à la poupe
  boite([-19, 3, -6], [-16, 9, -2], (_x, y) => (y >= P(0, 8, 0)[1] ? '#c8372d' : '#ecebe4'));
  // racks de tiges sur le pont arrière
  boite([-15, 3, -8], [-6, 4.5, -3.5], (x, y) => ((x + y) % 2 ? '#8d939a' : '#6f6a62'));
  // porte-à-faux et plancher de forage, qui dépassent du bord (au-dessus de l'eau devant la coque)
  boite([-3, 3, 0.5], [3.5, 3.5, 6.5], '#c9b04a');
  boite([-2.5, 3.5, 1.5], [3, 4, 6.5], '#7a7f86');
  return g;
});

/** derrick en treillis, grue, garde-corps, table à carottes (cubes fusionnés) */
const lotDerrick = memo(() => {
  const cubes: Cube[] = [];
  const [tx, tz] = COUPE.tige;
  const y0 = COUPE.plancher, y1 = COUPE.derrick;
  const demi = (y: number) => lerp(2.3, 0.75, (y - y0) / (y1 - y0));
  const coul = (y: number) => (y > y1 - 4 ? '#c8372d' : '#e2ded2');
  for (let y = y0; y < y1; y += 0.5) {
    const d = demi(y + 0.25);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cubes.push({ p: [tx + sx * d, y + 0.25, tz + sz * d], s: [0.22, 0.52, 0.22], c: coul(y) });
  }
  for (let y = y0 + 2; y < y1; y += 2.6) {
    const d = demi(y);
    cubes.push({ p: [tx, y, tz - d], s: [2 * d, 0.14, 0.14], c: coul(y) });
    cubes.push({ p: [tx, y, tz + d], s: [2 * d, 0.14, 0.14], c: coul(y) });
    cubes.push({ p: [tx - d, y, tz], s: [0.14, 0.14, 2 * d], c: coul(y) });
    cubes.push({ p: [tx + d, y, tz], s: [0.14, 0.14, 2 * d], c: coul(y) });
    // croisillons (face avant et côté)
    const dy = 2.6, ang = Math.atan2(dy, 2 * d);
    if (y + dy < y1) {
      const lg = Math.hypot(dy, 2 * d);
      // diagonale dans le plan x-y : boîte allongée en y basculée par tangage après un lacet de 90°
      cubes.push({ p: [tx, y + dy / 2, tz + d], s: [0.1, lg, 0.1], c: coul(y), rot: [Math.PI / 2, Math.PI / 2 - ang] });
      cubes.push({ p: [tx + d, y + dy / 2, tz], s: [0.1, lg, 0.1], c: coul(y), rot: [0, Math.PI / 2 - ang] });
    }
  }
  cubes.push({ p: [tx, y1 + 0.4, tz], s: [1.9, 0.8, 1.9], c: '#c8372d' }); // moufle fixe
  cubes.push({ p: [tx, y1 + 1.1, tz], s: [0.3, 0.6, 0.3], c: '#ffe2a0' }); // feu
  // grue sur le pont arrière (fût jaune, flèche inclinée)
  for (let y = 3; y < 8; y += 0.5) cubes.push({ p: [-8, y + 0.25, -6], s: [1.2, 0.52, 1.2], c: '#e2b53a' });
  cubes.push({ p: [-8, 8.4, -6], s: [2, 1, 2], c: '#e8e2d2' });
  for (let s = 0; s < 22; s++) cubes.push({ p: [-8 - s * 0.45, 8.8 + s * 0.42, -6 + s * 0.12], s: [0.5, 0.5, 0.5], c: s % 4 ? '#e2b53a' : '#2b2b2b' });
  // garde-corps le long du bord avant du pont, mâts du château
  // (ouverture de 4 m devant le géologue : rien ne coupe son buste à l'image)
  const libre = (x: number) => Math.abs(x - GEOLOGUE.at[0]) < 2;
  for (let x = -21; x < 9; x += 0.5) if (!libre(x)) cubes.push({ p: [x, 3.95, 4.3], s: [0.06, 0.5, 0.06], c: '#e8e8e2' });
  for (let x = -21; x < 9; x += 1) if (!libre(x + 0.5)) cubes.push({ p: [x + 0.5, 4.2, 4.3], s: [1.0, 0.06, 0.06], c: '#e8e8e2' });
  for (let y = 12.5; y < 17; y += 0.5) cubes.push({ p: [13, y + 0.25, -3], s: [0.2, 0.52, 0.2], c: '#ecebe4' });
  cubes.push({ p: [13, 16.2, -3], s: [2.4, 0.2, 0.3], c: '#3a3a3a' });
  // table à carottes sur tréteaux devant le géologue + caisses de carottes déjà rangées
  const g = GEOLOGUE.at;
  const top = g[1] + CAROTTE.posee[1] - CAROTTE.rayon - 0.02;
  for (const s of [-1, 1]) {
    cubes.push({ p: [g[0] + s * 0.6, g[1] + top / 2 - g[1] / 2, g[2] + 0.5], s: [0.08, top - g[1], 0.5], c: '#5a4430' });
  }
  cubes.push({ p: [g[0], top - 0.03, g[2] + 0.5], s: [1.5, 0.06, 0.42], c: '#8a6a44' });
  for (let r = 0; r < 3; r++) {
    cubes.push({ p: [g[0] - 2.3, g[1] + 0.12 + r * 0.24, g[2] + 0.3], s: [1.3, 0.22, 0.5], c: '#8a6a44' });
    for (let c = 0; c < 3; c++) cubes.push({ p: [g[0] - 2.3, g[1] + 0.25 + r * 0.24, g[2] + 0.15 + c * 0.15], s: [1.2, 0.09, 0.09], c: r === 2 ? '#eef2f5' : c % 2 ? '#7a6a58' : '#b8b4aa' });
  }
  // gilet de sauvetage orange sur la rambarde, bouée
  cubes.push({ p: [-9, 4.0, 4.38], s: [0.8, 0.8, 0.12], c: '#e8642a' });
  return fusionnerCubes(cubes);
});

// ——— Nappe d'eau en surface (derrière la face) ———
const nappeCoupe = memo(() => geoNappe(-1600, -1800, 1600, COUPE.face, 40, () => [12, 20]));

export type CoupeFondMarinProps = {
  f: number;
  /** 0 → 1 : le train de tiges descend du plancher jusque dans le sel */
  forage: number;
  /** 0 → 1 : la carotte blanche remonte (0 → 0,8) et sort sur le pont (0,8 → 1) */
  carotte: number;
  /** image LOCALE du geste « souleveCarotte » du géologue ; absent = pas de géologue (la carotte reste sur la table) */
  geologue?: number;
  /** clés du geste (CAROTTE_CLES), à décaler sur la voix */
  clesGeologue?: Record<string, number>;
};

/** fond du trou : du fond de la mer jusqu'à 80 % de l'épaisseur du sel */
export const fondForage = (forage: number) => lerp(COUPE.plancher - 1, COUPE.sel + 0.2 * (COUPE.vase - COUPE.sel), clamp(forage, 0, 1));

export const CoupeFondMarin: React.FC<CoupeFondMarinProps> = ({ f, forage, carotte, geologue, clesGeologue }) => {
  const mat = matEauCoupe();
  mat.uniforms.t.value = f;
  const sous = grilleSous(), bateau = grilleBateau();
  const [tx, tz] = COUPE.tige;
  const fo = clamp(forage, 0, 1);
  const bas = fondForage(fo);
  // le trou (fente sombre sur la face) apparaît derrière l'outil
  const trouH = Math.max(0, COUPE.fondMer - bas);
  // train de tiges : tubes de 9 m, raccords clairs
  const tiges: Boite[] = [];
  const haut = COUPE.derrick - 2;
  const remonte = lisse(0, 0.8, carotte);
  const yTete = lerp(lerp(haut, COUPE.plancher + 2, fo), haut, remonte);
  for (let y = bas + 0.6; y < yTete; y += 1) tiges.push({ p: [tx, y + 0.5, tz], s: [0.8, 1.02, 0.8], c: Math.floor(y - bas) % 9 === 0 ? '#d8dce0' : '#8d939a' });
  tiges.push({ p: [tx, yTete + 0.6, tz], s: [1.1, 1.4, 1.1], c: '#e2b53a' }); // tête d'injection
  // outil de forage : couronne qui tourne
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + f * 0.5;
    tiges.push({ p: [tx + Math.cos(a) * 0.45, bas + 0.25, tz + Math.sin(a) * 0.45], s: [0.3, 0.45, 0.3], c: '#3a3d42' });
  }
  // gerbes : vase brune puis éclats de sel blancs qui jaillissent devant la face
  const gerbes: Boite[] = [];
  const actif = fo > 0.02 && fo < 0.995 && remonte < 0.05;
  if (actif && bas < COUPE.fondMer) {
    const dansSel = bas < COUPE.vase;
    for (let i = 0; i < 26; i++) {
      const P = 14 + Math.floor(h(i, 71) * 10);
      const t = ((f + i * 5) % P) / P;
      const a = h(i, 72) * Math.PI - Math.PI / 2;
      const v = 1.2 + h(i, 73) * 1.6;
      gerbes.push({ p: [tx + Math.sin(a) * v * t * 2.2, bas + 0.4 + v * t * 1.6 - 2.2 * t * t, COUPE.face + 0.6 + t * 0.8], s: 0.22 * (1 - t) + 0.06, c: dansSel ? (i % 3 ? '#f4f8fb' : '#cfd8e0') : i % 2 ? '#6e5e48' : '#8a7860' });
    }
  }
  // scintillement des cristaux de sel
  const eclats: Boite[] = [];
  for (let i = 0; i < 40; i++) {
    const P = 40 + Math.floor(h(i, 81) * 50);
    const ph = ((f + i * 17) % P) / P;
    const b = Math.max(0, Math.sin(ph * Math.PI * 2)) ** 6;
    if (b < 0.05) continue;
    const x = COUPE.x0 + 2 + h(i, 82) * (NX - 4), y = COUPE.sel + 1 + h(i, 83) * (COUPE.vase - COUPE.sel - 2);
    eclats.push({ p: [x, y, COUPE.face + 0.9], s: [0.18 * b + 0.02, 0.5 * b + 0.02, 0.05], c: '#ffffff', r: [0, 0, 45] });
    eclats.push({ p: [x, y, COUPE.face + 0.9], s: [0.5 * b + 0.02, 0.18 * b + 0.02, 0.05], c: '#ffffff', r: [0, 0, 45] });
  }
  // carotte qui remonte (lumineuse), puis posée ou tenue sur le pont
  const montee = clamp(carotte / 0.8, 0, 1);
  const enRoute = carotte > 0 && carotte < 0.8;
  const yC = lerp(bas + 2, COUPE.plancher + 2.2, montee * montee * (3 - 2 * montee));
  const surLePont = carotte >= 0.8;
  let tenue: { c: V3; b: V3 } | null = null;
  if (surLePont) {
    const q = { f: geologue ?? 0, action: 'souleveCarotte' as const, at: GEOLOGUE.at, yaw: GEOLOGUE.yaw, graine: GEOLOGUE.graine, tenue: 'chercheurTerrain' as const, cles: clesGeologue };
    const c = repereHumain('carotte', q), b = repereHumain('carotteBout', q);
    if (c && b) tenue = { c, b };
  }
  const apparait = lisse(0.8, 0.88, carotte);
  return (
    <group>
      {/* eau en coupe (face et côté droit), fond, sel, roche */}
      <mesh geometry={geoFaceEau()} material={mat} />
      <mesh geometry={geoCoteEau()} material={mat} />
      <group position={[COUPE.x0, COUPE.roche, COUPE.arriere]}>
        <VoxelWorld grid={sous.grid} tint={tintSous} nuance={sous.nuance} />
      </group>
      <LotCubes geo={lotCristaux()} mat={matSel()} />
      {trouH > 0 ? (
        <mesh position={[tx, COUPE.fondMer - trouH / 2, COUPE.face + 0.06]}>
          <boxGeometry args={[1.8, trouH, 0.12]} />
          <meshStandardMaterial color="#1a1612" roughness={1} />
        </mesh>
      ) : null}
      {/* bateau-foreuse */}
      <group position={OB} scale={CB}>
        <VoxelWorld grid={bateau.grid} nuance={bateau.nuance} />
      </group>
      <LotCubes geo={lotDerrick()} />
      <Boites boites={tiges} max={160} rugosite={0.35} ombres />
      <Boites boites={gerbes} max={64} rugosite={0.6} />
      <Boites boites={eclats} max={96} emissif={1.6} />
      {enRoute ? (
        <group position={[tx, yC, tz + 0.5]}>
          <mesh>
            <boxGeometry args={[0.7, 3.2, 0.7]} />
            <meshStandardMaterial color="#ffffff" emissive="#eaf4ff" emissiveIntensity={1.4} roughness={0.3} />
          </mesh>
          <pointLight color="#eaf4ff" intensity={60} distance={14} decay={2} />
        </group>
      ) : null}
      {tenue && apparait > 0 ? <Carotte centre={tenue.c} bout={tenue.b} echelle={apparait} /> : null}
      {geologue !== undefined ? (
        <Humain f={geologue} tenue="chercheurTerrain" action="souleveCarotte" at={GEOLOGUE.at} yaw={GEOLOGUE.yaw} graine={GEOLOGUE.graine} cles={clesGeologue} />
      ) : null}
      <Nappe geo={nappeCoupe()} y={COUPE.surface} />
    </group>
  );
};

/** Carotte de sel (cylindre blanc à reflets) entre son centre et un bout ; `echelle` 0…1 pour la faire apparaître. */
export const Carotte: React.FC<{ centre: V3; bout: V3; echelle?: number }> = ({ centre, bout, echelle = 1 }) => {
  const q = useMemo(() => new THREE.Quaternion(), []);
  const d = new THREE.Vector3(bout[0] - centre[0], bout[1] - centre[1], bout[2] - centre[2]);
  const L = d.length() * 2;
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return (
    <group position={centre} quaternion={q} scale={echelle}>
      <mesh castShadow>
        <cylinderGeometry args={[CAROTTE.rayon, CAROTTE.rayon, L, 8, 1]} />
        <meshStandardMaterial color="#f3f6f9" roughness={0.22} emissive="#dfeaf4" emissiveIntensity={0.25} envMapIntensity={1} />
      </mesh>
      {[-0.3, 0.12, 0.38].map((y, i) => (
        <mesh key={i} position={[0, y * L * 0.9, 0]}>
          <cylinderGeometry args={[CAROTTE.rayon * 1.02, CAROTTE.rayon * 1.02, 0.04, 8, 1]} />
          <meshStandardMaterial color={i === 1 ? '#c9ced8' : '#e8d8d4'} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
};
