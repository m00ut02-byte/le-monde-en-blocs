import * as THREE from 'three';
import { pixelTexture } from '../../../kit/textures';
import { hash2 } from '../../../kit/noise';

// Textures pixel (16 px par bloc de 0,25 m pour la maison, 32 px/m pour le terrain) et matières partagées.
// Tout est créé à la demande puis gardé (une fois par onglet).

const H = hash2;
const rgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const hx = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** couleur `c` éclaircie (k > 1) ou assombrie (k < 1) */
export const ton = (c: string, k: number) => {
  const [r, g, b] = rgb(c);
  return hx(r * k, g * k, b * k);
};
const melange = (a: string, b: string, t: number) => {
  const A = rgb(a), B = rgb(b);
  return hx(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
};
const choix = <T,>(l: readonly T[], r: number) => l[Math.min(l.length - 1, Math.floor(r * l.length))];

function tex(w: number, h: number, paint: (x: number, y: number) => string | null, repeat: [number, number] = [1, 1], mip = false) {
  const t = pixelTexture(w, h, paint);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (mip) {
    t.generateMipmaps = true;
    t.minFilter = THREE.NearestMipmapLinearFilter;
    t.anisotropy = 8;
  }
  t.needsUpdate = true;
  return t;
}

const cache = new Map<string, unknown>();
function une<T>(cle: string, fab: () => T): T {
  if (!cache.has(cle)) cache.set(cle, fab());
  return cache.get(cle) as T;
}

// ————————————————————————————— textures —————————————————————————————

const BRIQUES = ['#a2492f', '#b0553a', '#953f2a', '#ba6042', '#8e3a27', '#a75036', '#c26b4a', '#9a4530', '#ad5a3c'];
/** Briques : 256 × 96 px = 4 m × 1,6 m ; rangs de 4 px (6,7 cm), briques de 16 px (0,25 m) posées en quinconce. */
export const texBrique = () =>
  une('brique', () =>
    tex(
      256,
      96,
      (x, y) => {
        const R = Math.floor((95 - y) / 4), ry = (95 - y) % 4;
        const xo = x + (R % 2) * 8;
        const B = Math.floor(xo / 16) % 16, bx = xo % 16;
        if (ry === 0 || bx === 0) return ton('#c3b8a6', 0.92 + 0.14 * H(x, y, 4));
        const r = H(B, R, 7);
        let base = choix(BRIQUES, H(B, R, 3));
        if (r > 0.94) base = '#6c3123';
        else if (r < 0.05) base = '#c97c58';
        const k = 1 + (ry === 3 ? 0.08 : ry === 1 ? -0.08 : 0) + (H(x, y, 5) - 0.5) * 0.16 + (bx === 15 ? -0.06 : 0) + (bx === 1 ? 0.04 : 0);
        return ton(base, k);
      },
      [1 / 4, 1 / 1.6],
    ),
  );

/** grain doux (plâtre, peinture) : 32 px par mètre */
export const texGrain = () =>
  une('grain', () => tex(32, 32, (x, y) => ton('#f4f4f4', 0.93 + 0.07 * H(x, y, 21)), [1, 1]));

/** béton : 64 px pour 2 m, granulats et lignes de coffrage */
export const texBeton = () =>
  une('beton', () =>
    tex(
      64,
      64,
      (x, y) => {
        const r = H(x, y, 31);
        let k = 0.93 + 0.06 * H(x >> 2, y >> 2, 32) + 0.03 * H(x, y, 33);
        if (r > 0.96) k -= 0.12;
        else if (r < 0.03) k += 0.06;
        if (y % 16 === 0) k -= 0.06;
        return ton('#e2e2e0', k);
      },
      [1 / 2, 1 / 2],
    ),
  );

/** planches : 64 px pour 1 m, lames de 0,125 m dans le sens x */
export const texPlanches = () =>
  une('planches', () =>
    tex(
      64,
      64,
      (x, y) => {
        const lame = Math.floor(y / 8), dy = y % 8;
        if (dy === 7) return '#5a4634';
        const decal = Math.floor(H(lame, 0, 41) * 64);
        const xx = (x + decal) % 64;
        if (xx === 0 && lame % 2 === 0) return '#6a5340';
        const veine = Math.sin((x + decal) * 0.35 + lame * 2) * 0.04;
        return ton('#ffffff', 0.84 + 0.1 * H(lame, 3, 42) + veine + (H(x, y, 43) - 0.5) * 0.06 - (dy === 0 ? 0.05 : 0));
      },
      [1, 1],
    ),
  );

/** carrelage de salle de bain : 32 px pour 1 m (carreaux de 0,25 m) */
export const texCarrelage = () =>
  une('carrelage', () => tex(32, 32, (x, y) => (x % 8 === 0 || y % 8 === 0 ? '#b9c3c6' : ton('#f2f6f7', 0.95 + 0.06 * H(x >> 3, y >> 3, 51))), [1, 1]));

/** tuile canal : profil arrondi (clair au centre, sombre aux bords), arête basse ombrée */
export const texTuile = () =>
  une('tuile', () =>
    tex(16, 16, (x, y) => {
      let k = 0.72 + 0.34 * Math.sin((Math.PI * (x + 0.5)) / 16);
      if (y >= 14) k *= 0.62;
      else if (y <= 1) k *= 0.85;
      k += (H(x, y, 61) - 0.5) * 0.12;
      return ton('#ffffff', Math.min(1, k));
    }),
  );

const HERBES = ['#5f9e3b', '#6aa943', '#558f33', '#77b24c', '#4d8731', '#68a13e'];
/** herbe du dessus du terrain : 64 px pour 2 m (cases de 0,5 m) */
export const texHerbe = (loin = false) =>
  une(loin ? 'herbeLoin' : 'herbe', () =>
    tex(
      64,
      64,
      (x, y) => {
        const r = H(x, y, 71);
        const c = choix(HERBES, H(x, y, 72));
        if (r > 0.985) return choix(['#f2e46a', '#ffffff', '#e8a0c8'], H(x, y, 73));
        return ton(c, 0.9 + 0.14 * H(x >> 4, y >> 4, 74) + (r > 0.9 ? 0.1 : 0));
      },
      [1 / 2, 1 / 2],
      loin,
    ),
  );

const TERRE = ['#7b5636', '#6f4b2e', '#845d3a', '#6a462a', '#765232'];
const HUMIDE = ['#4c3624', '#412e1f', '#553c2a', '#3c2a1c'];
const ROCHES = ['#6f685f', '#5f5a53', '#7d766b', '#57524c', '#6a645c', '#4f4a44', '#77705f', '#625b50', '#837b70'];
const PX_M = 32;
/** profondeur (m, positive vers le bas) de la limite entre deux strates, ondulée colonne par colonne */
const limite = (x: number, base: number, s: number) => base + (Math.round(2 * Math.sin(x * 0.21 + s) + 1.6 * (H(x >> 2, 0, s) - 0.5) * 2) / PX_M);
/** Face coupée du terrain : 512 × 208 px = 16 m × 6,5 m (dessus de l'herbe en haut). UV : (le long / 16, (y + 6,5) / 6,5). */
export const texCoupe = () =>
  une('coupe', () =>
    tex(512, 208, (x, y) => {
      const d = (y + 0.5) / PX_M;
      const grille = x % 16 === 0 || y % 16 === 0 ? 0.95 : 1;
      const brin = Math.floor(H(x, 0, 81) * 4);
      if (d < 0.1 || (y < 3 + brin && H(x, 1, 82) > 0.4 && y < 6)) return ton(choix(HERBES, H(x, y, 83)), 0.86 + 0.1 * H(x, y, 84));
      if (d < limite(x, 1.2, 1)) {
        const r = H(x, y, 85);
        if (r > 0.975) return ton('#8d867a', 0.9 + 0.2 * H(x, y, 86));
        if (y < 18 && H(x, y >> 1, 87) > 0.96) return '#4a3320';
        return ton(choix(TERRE, H(x >> 1, y >> 1, 88)), (0.92 + 0.12 * H(x, y, 89)) * grille);
      }
      if (d < limite(x, 3.0, 2)) {
        const r = H(x, y, 91);
        if (r > 0.982) return '#58a8ec';
        if (r > 0.965) return '#2f6fae';
        return ton(choix(HUMIDE, H(x >> 1, y >> 1, 92)), (0.9 + 0.14 * H(x, y, 93)) * grille);
      }
      // roche : blocs irréguliers (diagramme de puissance) de tailles et de gris variés, de plus en plus sombre vers le bas
      let d1 = 1e9, d2 = 1e9, ix = 0, iy = 0, sy0 = 0;
      const gx = Math.floor(x / 16), gy = Math.floor(y / 12);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const cx = gx + a, cy = gy + b, kx = ((cx % 32) + 32) % 32;
          const sx = cx * 16 + 2 + H(kx, cy, 96) * 12, sy = cy * 12 + 1 + H(kx, cy, 97) * 10;
          const dd = (x - sx) * (x - sx) * 0.55 + (y - sy) * (y - sy) - H(kx, cy, 98) * 55;
          if (dd < d1) { d2 = d1; d1 = dd; ix = kx; iy = cy; sy0 = sy; }
          else if (dd < d2) d2 = dd;
        }
      const bord = d2 - d1 < 14;
      const fond = Math.max(0.16, 1 - (d - 3) * 0.24);
      return ton(choix(ROCHES, H(ix, iy, 99)), (bord ? 0.5 : 0.9 + 0.1 * H(x, y, 95) - 0.012 * (y - sy0)) * fond);
    }),
  );
/** lueur de l'eau du sol (mêmes pixels que texCoupe), pour l'emissiveMap */
export const texCoupeEau = () =>
  une('coupeEau', () =>
    tex(512, 208, (x, y) => {
      const d = (y + 0.5) / PX_M;
      if (d < limite(x, 1.2, 1) || d >= limite(x, 3.0, 2)) return '#000000';
      const r = H(x, y, 91);
      return r > 0.982 ? '#3f8fe0' : r > 0.965 ? '#123a66' : '#000000';
    }),
  );

export const texNeige = () =>
  une('neige', () => tex(32, 32, (x, y) => ton('#f6f9ff', 0.93 + 0.07 * H(x, y, 101) - (H(x >> 2, y >> 2, 102) > 0.8 ? 0.04 : 0)), [1 / 2, 1 / 2], true));

export const texGlace = () =>
  une('glace', () => tex(16, 8, (x, y) => (H(x, y, 111) > 0.86 || (x + y) % 7 === 0 ? '#ffffff' : ton('#e8f4ff', 0.9 + 0.1 * H(x, y, 112)))));

export const texLaine = () =>
  une('laine', () =>
    tex(16, 16, (x, y) => {
      const r = H(x, y, 121);
      return ton('#ffffff', r > 0.8 ? 1 : r < 0.15 ? 0.78 : 0.88 + 0.06 * Math.sin(x * 1.3 + y * 0.7));
    }),
  );

/** porte : panneaux moulurés et petit jour vitré en haut (gris, teinte par la matière) */
export const texPorte = () =>
  une('porte', () =>
    tex(16, 32, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 31) return '#9a9a9a';
      if (y >= 3 && y <= 9 && x >= 3 && x <= 12) return x === 3 || y === 3 ? '#3a4a55' : '#7f9fb2';
      const pan = (y >= 12 && y <= 19) || (y >= 22 && y <= 29);
      if (pan && x >= 3 && x <= 12) return x === 3 || y === 12 || y === 22 ? '#c8c8c8' : x === 12 || y === 19 || y === 29 ? '#a5a5a5' : '#e2e2e2';
      return ton('#f0f0f0', 0.96 + 0.04 * H(x, y, 131));
    }),
  );

/** volet : lames verticales et écharpe en Z */
export const texVolet = () =>
  une('volet', () =>
    tex(16, 32, (x, y) => {
      const z = Math.abs(y - (8 + x * 0.95)) < 1.2 || Math.abs(y - (17 + x * 0.95)) < 1.2;
      if (y === 4 || y === 5 || y === 26 || y === 27 || z) return '#d0d0d0';
      if (x % 4 === 0) return '#a8a8a8';
      return ton('#f2f2f2', 0.94 + 0.06 * H(x, y, 141));
    }),
  );

export const texPaillasson = () =>
  une('paillasson', () =>
    tex(32, 16, (x, y) => {
      if (x < 2 || x > 29 || y < 2 || y > 13) return '#4a3524';
      return ton('#a77a46', 0.82 + 0.25 * H(x, y, 151) - ((x + y) % 4 === 0 ? 0.08 : 0));
    }),
  );

/** fond de tranchée vu par la face coupée : ombre en haut, terre remuée en bas */
export const texTrou = () =>
  une('trou', () =>
    tex(8, 32, (x, y) => {
      const t = y / 31;
      const base = melange('#120c08', '#3b291b', Math.pow(t, 1.6));
      return ton(base, 0.9 + 0.2 * H(x, y, 161));
    }),
  );

/** tuyau enterré vu coupé en long : parois grises, intérieur sombre */
export const texTuyau = () =>
  une('tuyau', () => tex(8, 16, (x, y) => (y < 3 || y > 12 ? ton('#a9b4bb', y === 0 || y === 15 ? 0.8 : 1) : ton('#1b2226', 0.9 + 0.2 * H(x, y, 171)))));

/** rideau d'eau : filets verticaux (transparent ailleurs) */
export const texRideau = () =>
  une('rideau', () =>
    tex(32, 64, (x, y) => {
      if (H(x, 0, 181) < 0.35) return null;
      const per = 10 + Math.floor(H(x, 1, 182) * 20);
      return (y + Math.floor(H(x, 2, 183) * 64)) % per < per * 0.7 ? (H(x, y, 184) > 0.8 ? '#ffffff' : '#bfe0ff') : null;
    }),
  );

// ————————————————————————————— matières —————————————————————————————

/** Uniformes des briques : front d'humidité (y monde) et moisissure 0…1 */
export const U_BRIQUE = { uHum: { value: 0 }, uMoi: { value: 0 } };

export const matBrique = () =>
  une('mBrique', () => {
    const m = new THREE.MeshStandardMaterial({ map: texBrique(), roughness: 0.88, metalness: 0, envMapIntensity: 0.35 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHum = U_BRIQUE.uHum;
      sh.uniforms.uMoi = U_BRIQUE.uMoi;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPL;\nvarying vec3 vNL;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPL = position;\nvNL = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vPL;
varying vec3 vNL;
uniform float uHum;
uniform float uMoi;
float hb(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hb(i), hb(i + vec2(1.0, 0.0)), f.x), mix(hb(i + vec2(0.0, 1.0)), hb(i + vec2(1.0, 1.0)), f.x), f.y); }`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
float mouille = 0.0;
{
  float le = abs(vNL.x) > 0.5 ? vPL.z : vPL.x;
  float rang = floor(vPL.y / 0.0666667 + 0.001);
  float bri = floor((le + mod(rang, 2.0) * 0.125) / 0.25);
  float j = hb(vec2(rang, bri));
  float bas = rang * 0.0666667;
  // front d'humidité ondulé et net, brique par brique
  float lc = (bri + 0.5) * 0.25 - mod(rang, 2.0) * 0.125;
  float fr = uHum - 0.05 + 0.07 * sin(lc * 1.7 + 0.6) + 0.045 * sin(lc * 4.3 + 2.0) + (j - 0.5) * 0.03;
  mouille = step(bas, fr) * step(0.19, vPL.y) * step(0.001, uHum) * (1.0 - step(0.5, vNL.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.3, 0.29, 0.34), mouille);
  // liseré fin et continu au haut des briques trempées les plus hautes
  float lis = mouille * (1.0 - step(bas + 0.0666667, fr)) * step(bas + 0.0666667 - 0.013, vPL.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.26, 0.21), lis);
  float hm = uMoi * 0.55;
  float yb = vPL.y - 0.2;
  vec2 px = floor(vec2(le * 64.0, vPL.y * 60.0));
  // moisissure duveteuse : bruit doux seuillé, dense au pied, bord tramé
  float nm = vn(vec2(le * 2.2, vPL.y * 3.0)) * 0.65 + vn(vec2(le * 6.0, vPL.y * 7.0) + 9.0) * 0.35;
  float seuilM = 1.05 - uMoi * (1.25 - yb / max(hm, 0.001));
  float moisi = step(seuilM, nm + (hb(px) - 0.5) * 0.14) * step(0.0, yb) * step(0.001, uMoi) * (1.0 - step(0.5, vNL.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.005, 0.01, 0.004), vec3(0.03, 0.055, 0.018), hb(px + 3.0) * hb(px + 8.0)), moisi);
}`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, mouille);');
    };
    m.customProgramCacheKey = () => 'briqueMaison';
    return m;
  });

export const matPlatre = () =>
  une('mPlatre', () => new THREE.MeshStandardMaterial({ map: texGrain(), vertexColors: true, roughness: 0.92, envMapIntensity: 0.25 }));
export const matBeton = () => une('mBeton', () => new THREE.MeshStandardMaterial({ map: texBeton(), color: '#b4b7b8', roughness: 0.9, envMapIntensity: 0.3 }));
export const matMembrane = () => une('mMembrane', () => new THREE.MeshStandardMaterial({ map: texBeton(), color: '#6b6f73', roughness: 0.8, envMapIntensity: 0.4 }));
export const matBois = () => une('mBois', () => new THREE.MeshStandardMaterial({ map: texPlanches(), color: '#c9a26b', roughness: 0.85, envMapIntensity: 0.3 }));
export const matBoisSombre = () => une('mBoisS', () => new THREE.MeshStandardMaterial({ map: texPlanches(), color: '#8a6644', roughness: 0.9, envMapIntensity: 0.2 }));
export const matPan = () => une('mPan', () => new THREE.MeshStandardMaterial({ map: texPlanches(), color: '#c9a26b', roughness: 0.85, envMapIntensity: 0.3 }));
export const matParquet = () => une('mParquet', () => new THREE.MeshStandardMaterial({ map: texPlanches(), color: '#c08852', roughness: 0.55, envMapIntensity: 0.5 }));
export const matCarrelage = () => une('mCarrelage', () => new THREE.MeshStandardMaterial({ map: texCarrelage(), color: '#c4cccb', roughness: 0.3, envMapIntensity: 0.6 }));
export const matTuile = () => une('mTuile', () => new THREE.MeshStandardMaterial({ map: texTuile(), roughness: 0.72, envMapIntensity: 0.45 }));
export const matHerbe = () => une('mHerbe', () => new THREE.MeshStandardMaterial({ map: texHerbe(), vertexColors: true, roughness: 0.95, envMapIntensity: 0.3 }));
export const matHerbeLoin = () => une('mHerbeLoin', () => new THREE.MeshStandardMaterial({ map: texHerbe(true), color: '#d6e2c8', roughness: 0.95, envMapIntensity: 0.3 }));
export const matCoupe = () =>
  une('mCoupe', () => new THREE.MeshStandardMaterial({ map: texCoupe(), emissiveMap: texCoupeEau(), emissive: '#ffffff', emissiveIntensity: 1, roughness: 0.95, envMapIntensity: 0.2 }));
export const matNeige = () => une('mNeige', () => new THREE.MeshStandardMaterial({ map: texNeige(), color: '#ffffff', roughness: 0.78, envMapIntensity: 0.5 }));
export const matGlace = () =>
  une('mGlace', () => new THREE.MeshStandardMaterial({ map: texGlace(), roughness: 0.12, metalness: 0, emissive: '#2f8cff', emissiveIntensity: 0.45, envMapIntensity: 0.6 }));
/** eau « lumineuse » (flaques claires, filets) */
export const matEau = () =>
  une('mEau', () =>
    new THREE.MeshStandardMaterial({ color: '#2f7fd6', emissive: '#1a5fc0', emissiveIntensity: 0.8, roughness: 0.12, metalness: 0.1, envMapIntensity: 0.7, transparent: true, opacity: 0.92 }),
  );
export const matGoutte = () => une('mGoutte', () => new THREE.MeshStandardMaterial({ color: '#8cc8ff', emissive: '#3a8de0', emissiveIntensity: 0.9, roughness: 0.1, transparent: true, opacity: 0.85 }));
export const matBoue = () => une('mBoue', () => new THREE.MeshStandardMaterial({ color: '#5a3f25', roughness: 0.06, metalness: 0, envMapIntensity: 1.1 }));
export const matTerreMouillee = () => une('mTerreM', () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, envMapIntensity: 0.6 }));
export const matZinc = () => une('mZinc', () => new THREE.MeshStandardMaterial({ color: '#a3acb2', roughness: 0.38, metalness: 0.55, envMapIntensity: 0.9 }));
export const matPvc = () => une('mPvc', () => new THREE.MeshStandardMaterial({ map: texTuyau(), roughness: 0.6, envMapIntensity: 0.3 }));
export const matVerre = () =>
  une('mVerre', () => new THREE.MeshStandardMaterial({ color: '#3a5466', roughness: 0.06, metalness: 0.5, envMapIntensity: 1.5, emissive: '#ffb35c', emissiveIntensity: 0 }));
export const matCadre = () => une('mCadre', () => new THREE.MeshStandardMaterial({ map: texGrain(), color: '#ece6da', roughness: 0.6, envMapIntensity: 0.4 }));
export const matPierre = () => une('mPierre', () => new THREE.MeshStandardMaterial({ map: texBeton(), color: '#b5ada0', roughness: 0.85, vertexColors: true }));
export const matPorte = () => une('mPorte', () => new THREE.MeshStandardMaterial({ map: texPorte(), color: '#2f6a6e', roughness: 0.5, envMapIntensity: 0.6 }));
export const matVolet = () => une('mVolet', () => new THREE.MeshStandardMaterial({ map: texVolet(), color: '#6f9a72', roughness: 0.6, envMapIntensity: 0.4 }));
export const matPaillasson = () => une('mPaill', () => new THREE.MeshStandardMaterial({ map: texPaillasson(), roughness: 1 }));
export const matBande = () => une('mBande', () => new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.32, metalness: 0.1, envMapIntensity: 0.9 }));
export const matTrou = () => une('mTrou', () => new THREE.MeshStandardMaterial({ map: texTrou(), roughness: 1, envMapIntensity: 0 }));
export const matLaine = () => une('mLaine', () => new THREE.MeshStandardMaterial({ map: texLaine(), roughness: 1, envMapIntensity: 0.2 }));
export const matFissure = () => une('mFissure', () => new THREE.MeshStandardMaterial({ color: '#140c08', roughness: 1 }));
export const matCouleurs = () => une('mCouleurs', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.3 }));
export const matPoussiere = () => une('mPous', () => new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.2 }));
export const matFleche = () => une('mFleche', () => new THREE.MeshBasicMaterial({ color: '#1f6fe8' }));
export const matLimite = () => une('mLimite', () => new THREE.MeshBasicMaterial({ color: '#5cc2ff', fog: false }));
export const matPluie = () => une('mPluie', () => new THREE.MeshBasicMaterial({ color: '#d4e6f7', transparent: true, opacity: 0.3, depthWrite: false }));
export const matRideau = () =>
  une('mRideau', () => {
    const t = texRideau();
    t.repeat.set(2, 1);
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  });
export const matNuage = () => une('mNuage', () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));

// ————————————————— retouches : textures lisses (dégradés, nappes) —————————————————
function texLisse(w: number, h: number, paint: (x: number, y: number) => [number, number, number, number], repeat: [number, number] = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = paint(x, y);
      const o = (y * w + x) * 4;
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = Math.round(255 * Math.max(0, Math.min(1, a)));
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** givre de la couche gelée : mosaïque de glace bleu pâle, aiguilles blanches, trous sur la terre (64 × 24 px = 2 m × 0,74 m) */
export const texGivre = () =>
  une('givre', () =>
    tex(
      64,
      24,
      (x, y) => {
        const r = H(x, y, 191);
        if ((x + y * 2) % 9 === 0 && H(x >> 2, y >> 2, 192) > 0.35) return '#ffffff';
        if ((x * 2 - y + 64) % 11 === 0 && H(x >> 2, y >> 2, 193) > 0.45) return '#e8f6ff';
        if (r > 0.42) return choix(['#a8d8ff', '#9ccff8', '#b9e2ff', '#8fc6f2'], H(x >> 1, y >> 1, 194));
        return null;
      },
      [8.5, 1],
    ),
  );
export const matGivre = () =>
  une('mGivre', () => new THREE.MeshStandardMaterial({ map: texGivre(), transparent: true, depthWrite: false, roughness: 0.2, emissive: '#3d8fe6', emissiveIntensity: 0.25, envMapIntensity: 0.5 }));

/** terre remuée des parois et du fond de la tranchée */
export const texTerreRemuee = () =>
  une('terreRemuee', () => tex(32, 32, (x, y) => (H(x, y, 201) > 0.95 ? '#8d867a' : ton(choix(TERRE, H(x >> 1, y >> 1, 202)), 0.85 + 0.25 * H(x, y, 203))), [1, 1]));
export const matParoi = () => une('mParoi', () => new THREE.MeshStandardMaterial({ map: texTerreRemuee(), color: '#8a7462', roughness: 1, envMapIntensity: 0.2 }));
export const matFondTranchee = () =>
  une('mFondT', () => new THREE.MeshStandardMaterial({ map: texTerreRemuee(), color: '#e2c8a8', roughness: 1, emissive: '#3a2616', emissiveIntensity: 0.6, envMapIntensity: 0.2 }));

/** tache d'eau dans la terre (dégradé doux à bord ondulé) */
export const matTacheHumide = () =>
  une('mTache', () =>
    new THREE.MeshStandardMaterial({
      map: texLisse(64, 64, (x, y) => {
        const dx = (x - 31.5) / 32, dy = (y - 31.5) / 32, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
        const rb = 0.82 + 0.1 * Math.sin(3 * th + 1) + 0.06 * Math.sin(7 * th);
        const a = Math.max(0, Math.min(1, (rb - d) / 0.3)) * 0.85;
        const glint = H(x, y, 211) > 0.985 && d < rb - 0.1 ? 1 : 0;
        return glint ? [90, 150, 220, a] : [42, 27, 16, a];
      }),
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      envMapIntensity: 0.5,
    }),
  );

/** nappe du rideau d'eau : filets translucides qui défilent (texture lisse) + masque (haut net, bas qui s'efface) */
export const matNappe = () =>
  une('mNappe', () => {
    const TAU = Math.PI * 2;
    const map = texLisse(
      128,
      256,
      (x, y) => {
        const base = 0.24 + 0.1 * Math.sin((TAU * 3 * x) / 128 + 1) + 0.07 * Math.sin((TAU * 7 * x) / 128 + 2) + 0.05 * Math.sin((TAU * 13 * x) / 128);
        const strie = H(x >> 1, 0, 221) > 0.78 ? 0.32 : 0;
        const k = 2 + Math.floor(H(x >> 2, 1, 222) * 3);
        const mod = 0.7 + 0.3 * Math.sin((TAU * k * y) / 256 + x * 0.7);
        return [222, 240, 255, (base + strie) * mod];
      },
      [3, 1],
    );
    const alphaMap = texLisse(4, 64, (_x, y) => {
      const v = 1 - (y + 0.5) / 64;
      const a = v > 0.965 ? (1 - v) / 0.035 : v < 0.18 ? 0.25 + (0.75 * v) / 0.18 : 1;
      const g = Math.round(255 * a);
      return [g, g, g, 1];
    });
    alphaMap.wrapS = alphaMap.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshBasicMaterial({ map, alphaMap, color: '#d8ecff', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  });
