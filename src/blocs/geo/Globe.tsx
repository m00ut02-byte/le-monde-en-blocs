import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../kit/camera';
import { fbm, hash2 } from '../kit/noise';
import { biomeMonde, BiomeMonde, distanceCote } from './donneesMonde';
import { LOOK_ESPACE } from './looks';
import { CACHE, construireMaillages, EAU, GrilleCouleurs, materiauxCouleur, melange, nuance, OPAQUE, varie } from './voxelsCouleur';

// La Terre entière en blocs : sphère de voxels dont chaque colonne lit le planisphère dessiné à la main
// (grilleMonde.ts), océans en dégradé de profondeur, reliefs, calottes, nuages en blocs qui dérivent,
// halo d'atmosphère sur le bord.
//
// Repère géographique (local, avant rotation) : lon 0 face à +Z, lon 90° E vers +X, nord vers +Y.
// `rotation` (radians) fait tourner la Terre autour de +Y : la longitude λ se retrouve en λ + rotation.

/** Rayon du globe (blocs) : niveau de la mer. */
export const GLOBE_R = 60;
/** Centre par défaut. */
export const GLOBE_CENTRE: V3 = [0, 0, 0];
/** Barrage de castors du parc Wood Buffalo. */
export const BARRAGE_LAT = 58.27;
export const BARRAGE_LON = -112.25;

const RAD = Math.PI / 180;

/** Position (repère local du globe, non tourné) d'un point à `rayon` du centre. */
export function latLonVersLocal(lat: number, lon: number, rayon = GLOBE_R): V3 {
  const la = lat * RAD, lo = lon * RAD;
  return [Math.cos(la) * Math.sin(lo) * rayon, Math.sin(la) * rayon, Math.cos(la) * Math.cos(lo) * rayon];
}

/**
 * Position dans le monde d'un lieu du globe (pour y poser un <Repere>, une étiquette 2D via project(), la caméra…).
 * @param rotation même valeur que la prop `rotation` du <Globe>
 * @param altitude hauteur au-dessus du niveau de la mer, en blocs (1,5 ≈ juste au-dessus des terres basses)
 */
export function latLonVersMonde(lat: number, lon: number, rotation = 0, altitude = 1.5, centre: V3 = GLOBE_CENTRE, rayon = GLOBE_R): V3 {
  const [x, y, z] = latLonVersLocal(lat, lon, rayon + altitude);
  const c = Math.cos(rotation), s = Math.sin(rotation);
  return [centre[0] + x * c + z * s, centre[1] + y, centre[2] - x * s + z * c];
}

/** Normale (vers l'extérieur) au globe en ce lieu, dans le monde. */
export function normaleGlobe(lat: number, lon: number, rotation = 0): V3 {
  return latLonVersMonde(lat, lon, rotation, 0, [0, 0, 0], 1);
}

/** Rotation qui amène la longitude `lon` face à la caméra placée sur +Z. */
export const rotationPourVoir = (lon: number) => -lon * RAD;

// ——— Couleurs des biomes (sRGB) ———
const C = {
  tempere: 0x5c9a38, tempere2: 0x77a843,
  boreal: 0x2c5a2e, boreal2: 0x3d6b35,
  tropical: 0x2a7a2c, tropical2: 0x1f6626,
  savane: 0xa9a24c, savane2: 0x8f9a45,
  desert: 0xe3c37c, desert2: 0xd2a862,
  toundra: 0x8d9172, toundra2: 0x9c9a7c,
  glace: 0xf2f6fb, glace2: 0xdde8f2,
  roche: 0x857a6d, neige: 0xeef2f6,
  plateau: 0x9c8a6a,
  terre: 0x6e5a40,
  fond: 0x0e2a55,
};
// dégradé de l'océan selon la distance à la côte (cases du planisphère)
const OCEAN: [number, number][] = [
  [0, 0x52c4cf],
  [1, 0x37a6c8],
  [2, 0x2a88bd],
  [3.5, 0x2370ad],
  [6, 0x1c5c9c],
  [10, 0x174d8b],
  [16, 0x12407a],
];
function couleurOcean(d: number, lat: number): number {
  let col = OCEAN[OCEAN.length - 1][1];
  for (let i = 1; i < OCEAN.length; i++) {
    if (d <= OCEAN[i][0]) {
      const [d0, c0] = OCEAN[i - 1], [d1, c1] = OCEAN[i];
      col = melange(c0, c1, (d - d0) / (d1 - d0));
      break;
    }
  }
  // eaux polaires plus froides (gris-bleu)
  const p = Math.max(0, (Math.abs(lat) - 62) / 25);
  return melange(col, 0x5d7f9e, p * 0.5);
}

type Colonne = { h: number; dessus: number; flanc: number };
function colonne(b: BiomeMonde, lat: number, lon: number): Colonne {
  const n = fbm(lon / 9 + 40, lat / 9 + 40, 5, 3);
  const n2 = fbm(lon / 4, lat / 4, 9, 2);
  const mix = (a: number, c: number) => melange(a, c, n2);
  switch (b) {
    case '#': return { h: 1, dessus: mix(C.tempere, C.tempere2), flanc: C.terre };
    case 'b': return { h: 1, dessus: mix(C.boreal, C.boreal2), flanc: C.terre };
    case 't': return { h: 1, dessus: mix(C.tropical, C.tropical2), flanc: C.terre };
    case 's': return { h: 1, dessus: mix(C.savane, C.savane2), flanc: 0x7a6440 };
    case 'd': return { h: 1, dessus: mix(C.desert, C.desert2), flanc: 0xb88f55 };
    case 'u': return { h: 1, dessus: mix(C.toundra, C.toundra2), flanc: 0x6b6352 };
    case 'p': return { h: 2, dessus: mix(C.plateau, 0x8d7f63), flanc: 0x7a6a52 };
    case 'm': {
      const h = 2 + (n > 0.5 ? 1 : 0);
      const enneige = Math.abs(lat) > 55 || (h >= 3 && n2 > 0.72);
      return { h, dessus: enneige ? C.neige : mix(C.roche, 0x6f665c), flanc: C.roche };
    }
    case 'n': return { h: 3 + (n > 0.45 ? 1 : 0), dessus: C.neige, flanc: C.roche };
    case 'i': {
      // calottes : dôme au centre du Groenland et de l'Antarctique
      const dome = Math.abs(lat) > 70 ? 2 + (n > 0.5 ? 1 : 0) : 1;
      return { h: dome, dessus: mix(C.glace, C.glace2), flanc: 0xc9d8e6 };
    }
    default: return { h: 0, dessus: C.fond, flanc: C.fond };
  }
}

// ——— Construction (une fois par onglet de rendu) ———
type MaillagesGlobe = { opaque: THREE.BufferGeometry; eau: THREE.BufferGeometry; nuages: THREE.BufferGeometry };
let cache: MaillagesGlobe | null = null;

/** Bruit 3D de valeur (pour les nuages, sans couture en longitude). */
function bruit3(x: number, y: number, z: number, s: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a: number, b: number, c: number) => hash2(a * 73 + c * 191, b * 37 - c * 113, s);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c00 = l(h(xi, yi, zi), h(xi + 1, yi, zi), u), c10 = l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u);
  const c01 = l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), c11 = l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u);
  return l(l(c00, c10, v), l(c01, c11, v), w);
}

/** Zones gardées sans nuages (lat, lon, rayon en degrés) : le Canada de l'Ouest, pour voir le repère du barrage. */
const CIEL_CLAIR: [number, number, number][] = [[BARRAGE_LAT, BARRAGE_LON, 20]];

export const NUAGES_R = GLOBE_R + 5;

function construire(): MaillagesGlobe {
  if (cache) return cache;
  const R = GLOBE_R;
  const S = 2 * (R + 6) + 2;
  const o = S / 2;
  const g = new GrilleCouleurs(S, S, S);
  for (let y = 0; y < S; y++) {
    const py = y + 0.5 - o;
    for (let z = 0; z < S; z++) {
      const pz = z + 0.5 - o;
      for (let x = 0; x < S; x++) {
        const px = x + 0.5 - o;
        const r = Math.hypot(px, py, pz);
        if (r > R + 4.6 || r < R - 4) continue;
        if (r < R - 2.5) {
          g.set(x, y, z, 0, CACHE);
          continue;
        }
        const lat = Math.asin(py / r) / RAD;
        const lon = Math.atan2(px, pz) / RAD;
        const b = biomeMonde(lat, lon);
        if (b === '~') {
          if (r <= R - 1) g.set(x, y, z, nuance(C.fond, 0.9), OPAQUE);
          else if (r <= R) g.set(x, y, z, varie(couleurOcean(distanceCote(lat, lon), lat), x, y, z, 0.035, 2), EAU);
          continue;
        }
        const col = colonne(b, lat, lon);
        const sommet = R + col.h;
        if (r > sommet) continue;
        const dessus = r > sommet - 1;
        g.set(x, y, z, varie(dessus ? col.dessus : nuance(col.flanc, 0.85), x, y, z, 0.07, 1), OPAQUE);
      }
    }
  }
  const m = construireMaillages(g, { origine: [-o, -o, -o], centreNormalesEau: [0, 0, 0], ao: [0.62, 0.76, 0.9, 1] });

  // Nuages : des pavés blancs posés à plat sur une sphère (alignés sur les méridiens et les parallèles,
  // donc sans « escaliers » vus de profil), plus fournis à l'équateur et aux latitudes moyennes.
  cache = { opaque: m.opaque, eau: m.eau, nuages: geometrieNuages() };
  return cache;
}

function geometrieNuages(): THREE.BufferGeometry {
  const RN = NUAGES_R;
  const pas = 1.15;
  const clair = CIEL_CLAIR.map(([la, lo, rr]) => [latLonVersLocal(la, lo, 1), Math.cos(rr * RAD)] as const);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [];
  const dLat = pas / RN;
  const nAnneaux = Math.floor(Math.PI / dLat);
  const face = (c: number[], u: number[], v: number[], n: number[], k: number) => {
    // quad c ± u ± v, normale n
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    const uvs = [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]];
    pts.forEach(([a, b], q) => {
      pos.push(c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b);
      nor.push(n[0], n[1], n[2]);
      col.push(k, k, k);
      uv.push(uvs[q][0], uvs[q][1]);
    });
  };
  for (let a = 0; a < nAnneaux; a++) {
    const lat = -Math.PI / 2 + (a + 0.5) * dLat;
    const circ = 2 * Math.PI * RN * Math.cos(lat);
    const nLon = Math.max(1, Math.floor(circ / pas));
    const largeur = circ / nLon;
    for (let b = 0; b < nLon; b++) {
      const lon = (b + 0.5) * ((2 * Math.PI) / nLon);
      const up = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
      const latD = lat / RAD;
      const bande = 0.5 + 0.2 * Math.exp(-((latD - 6) ** 2) / 60) + 0.12 * Math.exp(-((Math.abs(latD) - 52) ** 2) / 150) - 0.12 * Math.exp(-((Math.abs(latD) - 25) ** 2) / 80);
      const n = bruit3(up[0] * 7 + 11, up[1] * 7 + 3, up[2] * 7, 31) * 0.6 + bruit3(up[0] * 17, up[1] * 17, up[2] * 17 + 7, 37) * 0.4;
      let seuil = 1.3 - bande;
      for (const [c, cosR] of clair) {
        const dot = up[0] * c[0] + up[1] * c[1] + up[2] * c[2];
        if (dot > cosR) seuil += 0.35 * Math.min(1, ((dot - cosR) / (1 - cosR)) * 3);
      }
      if (n <= seuil) continue;
      const h = n > seuil + 0.09 ? 1.5 : 0.8; // les cœurs de nuages sont plus épais
      const est = [Math.cos(lon), 0, -Math.sin(lon)];
      const nord = [up[1] * est[2] - up[2] * est[1], up[2] * est[0] - up[0] * est[2], up[0] * est[1] - up[1] * est[0]];
      const r = RN + h / 2;
      const c = [up[0] * r, up[1] * r, up[2] * r];
      const we = (largeur + 0.04) / 2, wn = (pas + 0.04) / 2, wh = h / 2;
      const E3 = est.map((x) => x * we), N3 = nord.map((x) => x * wn), U3 = up.map((x) => x * wh);
      const k = 0.94 + hash2(a, b, 44) * 0.06;
      const add = (o: number[], s: number) => c.map((x, i) => x + o[i] * s);
      face(add(U3, 1), E3, N3, up, k);
      face(add(U3, -1), N3, E3, up.map((x) => -x), k * 0.8);
      face(add(E3, 1), N3, U3, est, k);
      face(add(E3, -1), U3, N3, est.map((x) => -x), k);
      face(add(N3, 1), U3, E3, nord, k);
      face(add(N3, -1), E3, U3, nord.map((x) => -x), k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

let matNuages: THREE.MeshStandardMaterial | null = null;
function materiauNuages() {
  matNuages ??= new THREE.MeshStandardMaterial({
    map: materiauxCouleur().opaque.map,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    emissive: new THREE.Color('#56647c'),
    side: THREE.DoubleSide,
    envMapIntensity: 0.4,
  });
  return matNuages;
}

// ——— Atmosphère : halo extérieur + voile bleuté sur le bord du disque ———
function materiauAtmosphere(exterieur: boolean, soleil: V3, couleur: string, force: number) {
  return new THREE.ShaderMaterial({
    side: exterieur ? THREE.BackSide : THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      couleur: { value: new THREE.Color(couleur) },
      soleil: { value: new THREE.Vector3(...soleil).normalize() },
      force: { value: force },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vNw; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vNw = normalize(mat3(modelMatrix) * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: exterieur
      ? /* glsl */ `
      uniform vec3 couleur; uniform vec3 soleil; uniform float force;
      varying vec3 vN; varying vec3 vNw; varying vec3 vV;
      void main() {
        float nz = abs(dot(vN, vV));
        float halo = pow(clamp(nz * 2.1, 0.0, 1.0), 2.2) * (1.0 - smoothstep(0.55, 0.9, nz));
        float jour = 0.25 + 0.75 * smoothstep(-0.35, 0.6, dot(vNw, soleil));
        gl_FragColor = vec4(couleur * halo * jour * force, 1.0);
      }`
      : /* glsl */ `
      uniform vec3 couleur; uniform vec3 soleil; uniform float force;
      varying vec3 vN; varying vec3 vNw; varying vec3 vV;
      void main() {
        float rim = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 2.6);
        float jour = 0.2 + 0.8 * smoothstep(-0.25, 0.5, dot(vNw, soleil));
        gl_FragColor = vec4(couleur * (rim * 0.95 + 0.05) * jour * force, 1.0);
      }`,
  });
}

export const Atmosphere: React.FC<{ rayon?: number; soleil?: V3; couleur?: string; force?: number }> = ({
  rayon = GLOBE_R,
  soleil = LOOK_ESPACE.sunDir,
  couleur = '#6fb2ff',
  force = 1,
}) => {
  const key = soleil.join(',');
  const ext = useMemo(() => materiauAtmosphere(true, soleil, couleur, 1.25 * force), [key, couleur, force]); // eslint-disable-line react-hooks/exhaustive-deps
  const int = useMemo(() => materiauAtmosphere(false, soleil, couleur, 0.7 * force), [key, couleur, force]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <mesh material={int} renderOrder={3}>
        <sphereGeometry args={[rayon + 7.5, 96, 48]} />
      </mesh>
      <mesh material={ext} renderOrder={2}>
        <sphereGeometry args={[rayon * 1.17, 96, 48]} />
      </mesh>
    </>
  );
};

/**
 * La Terre en blocs.
 * @param f numéro d'image (dérive des nuages)
 * @param rotation rotation autour de l'axe des pôles (radians) ; `rotationPourVoir(lon)` pour centrer une longitude
 * @param nuages opacité de la couche de nuages (0 = aucun)
 */
export const Globe: React.FC<{
  f: number;
  rotation?: number;
  position?: V3;
  echelle?: number;
  nuages?: number;
  atmosphere?: boolean;
  soleil?: V3;
}> = ({ f, rotation = 0, position = GLOBE_CENTRE, echelle = 1, nuages = 1, atmosphere = true, soleil = LOOK_ESPACE.sunDir }) => {
  const m = useMemo(() => construire(), []);
  const mats = materiauxCouleur();
  const mn = materiauNuages();
  mn.transparent = nuages < 1;
  mn.opacity = nuages;
  mn.depthWrite = nuages >= 1;
  return (
    <group position={position} scale={echelle}>
      <group rotation={[0, rotation, 0]}>
        {/* pas d'ombre portée des marches du relief sur elles-mêmes (rayures) : seuls les nuages font de l'ombre */}
        <mesh geometry={m.opaque} material={mats.opaque} receiveShadow />
        <mesh geometry={m.eau} material={mats.eau} receiveShadow renderOrder={1} />
      </group>
      {nuages > 0 ? (
        <group rotation={[0, rotation + f * 0.0009, 0]}>
          <mesh geometry={m.nuages} material={mn} castShadow renderOrder={4} />
        </group>
      ) : null}
      {atmosphere ? <Atmosphere soleil={soleil} /> : null}
    </group>
  );
};

// ——— Étoiles (points carrés, façon pixels) ———
let geoEtoiles: THREE.BufferGeometry | null = null;
function geometrieEtoiles(): THREE.BufferGeometry {
  if (geoEtoiles) return geoEtoiles;
  const N = 2600;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const taille = new Float32Array(N);
  const phase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = hash2(i, 1, 51) * 2 - 1, t = hash2(i, 2, 52) * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos.set([s * Math.cos(t) * 1800, u * 1800, s * Math.sin(t) * 1800], i * 3);
    const b = Math.pow(hash2(i, 3, 53), 3.2);
    const teinte = hash2(i, 4, 54);
    const c = teinte < 0.15 ? [1.0, 0.82, 0.62] : teinte > 0.85 ? [0.7, 0.8, 1.0] : [0.95, 0.96, 1.0];
    const k = 0.25 + b * 1.6;
    col.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
    taille[i] = b > 0.6 ? 3 : b > 0.25 ? 2 : 1.4;
    phase[i] = hash2(i, 5, 55) * 6.283;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('taille', new THREE.BufferAttribute(taille, 1));
  g.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  geoEtoiles = g;
  return g;
}

let matEtoiles: THREE.ShaderMaterial | null = null;
function materiauEtoiles() {
  matEtoiles ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexColors: true,
    uniforms: { temps: { value: 0 }, echelle: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float taille; attribute float phase;
      uniform float temps; uniform float echelle;
      varying vec3 vC;
      void main() {
        float sc = 0.75 + 0.25 * sin(temps * (1.3 + phase * 0.4) + phase * 3.0);
        vC = color * sc;
        gl_PointSize = taille * echelle;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      void main() { gl_FragColor = vec4(vC, 1.0); }`,
  });
  return matEtoiles;
}

/**
 * Champ d'étoiles « à l'infini » : le placer sur la position de la caméra (`centre = cam.pos`).
 * @param echelle taille des points (1 = 1 à 3 px ; 1,5 conseillé en 1080×1920)
 */
export const Etoiles: React.FC<{ f: number; centre: V3; echelle?: number }> = ({ f, centre, echelle = 1.6 }) => {
  const geo = geometrieEtoiles();
  const mat = materiauEtoiles();
  mat.uniforms.temps.value = f / 30;
  mat.uniforms.echelle.value = echelle;
  return <points geometry={geo} material={mat} position={centre} renderOrder={-1} frustumCulled={false} />;
};
