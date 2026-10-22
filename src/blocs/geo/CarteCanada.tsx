import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../kit/camera';
import { fbm, hash2 } from '../kit/noise';
import { E, kf, wobble } from '../../anim/motion';
import { CANADA_BIOMES, CANADA_HAUTEUR, CANADA_LARGEUR, CANADA_PARC, CANADA_PROJ, CANADA_PROVINCES } from './grilleCanada';
import { construireMaillages, desature, EAU, GrilleCouleurs, materiauxCouleur, melange, nuance, OPAQUE, varie } from './voxelsCouleur';

// Le Canada en maquette de blocs, posé sur une table : relief (Rocheuses, Bouclier), baie d'Hudson, Grands Lacs,
// îles arctiques, forêt boréale en petits arbres, toundra, prairies en champs ; les voisins (États-Unis, Alaska,
// Groenland) en ton neutre désaturé. Une province peut « sortir » de la maquette (prop surligne).
//
// Repère du monde : 1 case de la carte (≈ 24 km) = 1 bloc ; la carte est centrée sur l'origine, nord vers −Z,
// est vers +X, la table est en y = 0 et le niveau de la mer en y = CARTE_CANADA.mer.

const NX = CANADA_LARGEUR, NY = CANADA_HAUTEUR;
/** Niveau de la mer (dessus de l'eau). */
const MER = 5;
const SY = MER + 12;

export type Province =
  | 'alberta' | 'colombie-britannique' | 'saskatchewan' | 'manitoba' | 'ontario' | 'quebec' | 'terre-neuve-et-labrador'
  | 'nouveau-brunswick' | 'nouvelle-ecosse' | 'ile-du-prince-edouard' | 'yukon' | 'territoires-du-nord-ouest' | 'nunavut';
export const CODE_PROVINCE: Record<Province, string> = {
  alberta: 'A', 'colombie-britannique': 'B', saskatchewan: 'S', manitoba: 'M', ontario: 'O', quebec: 'Q',
  'terre-neuve-et-labrador': 'L', 'nouveau-brunswick': 'N', 'nouvelle-ecosse': 'E', 'ile-du-prince-edouard': 'P',
  yukon: 'Y', 'territoires-du-nord-ouest': 'T', nunavut: 'U',
};

// ——— Projection (identique à generer_cartes.py) ———
const RAD = Math.PI / 180;
/** Coordonnées fractionnaires de case (i vers l'est, j vers le sud) d'un lieu. */
export function canadaVersCase(lat: number, lon: number): [number, number] {
  const P = CANADA_PROJ;
  const rho = P.F / Math.pow(Math.tan(Math.PI / 4 + (lat * RAD) / 2), P.n);
  const th = P.n * (lon - P.lon0) * RAD;
  const x = rho * Math.sin(th), y = P.rho0 - rho * Math.cos(th);
  return [(x - P.xmin) / P.pas, (P.ymax - y) / P.pas];
}

// ——— Données de la carte (une fois par onglet) ———
type Donnees = {
  biome: (i: number, j: number) => string;
  prov: (i: number, j: number) => string;
  parc: (i: number, j: number) => boolean;
  /** dessus du sol (y du haut du dernier bloc solide) */
  sol: Int16Array;
  /** dessus de l'eau (0 si pas d'eau) */
  eau: Float32Array;
  /** distance à la côte (cases), 0 sur terre */
  dist: Int16Array;
};
let donnees: Donnees | null = null;

const estEau = (b: string) => b === '~' || b === 'l' || b === 'w';

function lireDonnees(): Donnees {
  if (donnees) return donnees;
  const biome = (i: number, j: number) => (i < 0 || j < 0 || i >= NX || j >= NY ? '~' : CANADA_BIOMES[j][i]);
  const prov = (i: number, j: number) => (i < 0 || j < 0 || i >= NX || j >= NY ? '.' : CANADA_PROVINCES[j][i]);
  const parc = (i: number, j: number) => (i < 0 || j < 0 || i >= NX || j >= NY ? false : CANADA_PARC[j][i] === '#');
  // distance à la côte (océan) pour la profondeur
  const dist = new Int16Array(NX * NY).fill(-1);
  const file: number[] = [];
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++)
      if (biome(i, j) !== '~') {
        dist[j * NX + i] = 0;
        file.push(j * NX + i);
      }
  for (let t = 0; t < file.length; t++) {
    const k = file[t], i = k % NX, j = Math.floor(k / NX);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= NX || b >= NY || dist[b * NX + a] >= 0) continue;
      dist[b * NX + a] = dist[k] + 1;
      file.push(b * NX + a);
    }
  }
  // distance (cases) au bord des montagnes : les contreforts montent progressivement (pas de mur)
  const estMont = (b: string) => b === 'm' || b === 'n';
  const dm = new Int16Array(NX * NY).fill(-1);
  const fm: number[] = [];
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++)
      if (!estMont(biome(i, j))) {
        dm[j * NX + i] = 0;
        fm.push(j * NX + i);
      }
  for (let t = 0; t < fm.length; t++) {
    const k = fm[t], i = k % NX, j = Math.floor(k / NX);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= NX || b >= NY || dm[b * NX + a] >= 0) continue;
      dm[b * NX + a] = dm[k] + 1;
      fm.push(b * NX + a);
    }
  }
  const sol = new Int16Array(NX * NY);
  const eau = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const b = biome(i, j), k = j * NX + i;
      const n = fbm(i / 9, j / 9, 3, 4), n2 = fbm(i / 3.5, j / 3.5, 8, 2);
      if (b === '~') {
        const d = dist[k];
        sol[k] = MER - 1 - Math.min(3, Math.ceil(d / 3));
        eau[k] = MER;
        continue;
      }
      if (b === 'l' || b === 'w') {
        sol[k] = MER - 1;
        eau[k] = MER + 1;
        continue;
      }
      let r = 0;
      if (b === 'm') r = Math.max(1, Math.min(6, Math.floor(n * 6 + n2 * 1.6 - 1.2)));
      else if (b === 'n') r = Math.max(4, Math.min(9, Math.floor(4 + n * 5 + n2 * 2 - 1.5)));
      else if (b === 'i') r = 2 + (n > 0.5 ? 1 : 0);
      else if (b === 'p') r = 0;
      else r = n2 > 0.7 ? 1 : 0;
      if (estMont(b)) r = Math.min(r, Math.max(1, Math.floor((dm[k] + 1) / 1.6)));
      sol[k] = MER + r;
    }
  }
  donnees = { biome, prov, parc, sol, eau, dist };
  return donnees;
}

// ——— Couleurs ———
const CHAMPS = [0xdcb95a, 0xc9a548, 0xa4ae4c, 0xe6d23e, 0xb08f5c, 0xd4c06c, 0x8fa346];
function couleurDessus(b: string, i: number, j: number, y: number): number {
  const n2 = fbm(i / 3, j / 3, 21, 2);
  switch (b) {
    case 'b': return melange(0x34572f, 0x41663a, n2);
    case 'f': return melange(0x4e8238, 0x5f9142, n2);
    case 'a': return melange(0x8c9a48, 0x9fa652, n2);
    case 'p': {
      // patchwork de champs (parcelles de 2 × 3 cases)
      const c = CHAMPS[Math.floor(hash2(Math.floor(i / 2), Math.floor(j / 3), 61) * CHAMPS.length)];
      return c;
    }
    case 'u': return melange(0x878559, 0x9c9472, n2);
    case 'r': return melange(0xb2a690, 0xa29683, n2);
    case 'i': return melange(0xf2f7fb, 0xdfeaf4, n2);
    case 'm': return y >= MER + 5 ? 0xf1f4f7 : melange(0x7d746a, 0x6b645c, n2);
    case 'n': return y >= MER + 6 || n2 > 0.5 ? 0xf3f6f9 : 0x85796c;
    default: return 0x777777;
  }
}
const OCEAN: [number, number][] = [[1, 0x5cc5d0], [2, 0x3aa6c8], [4, 0x2b88bb], [7, 0x226ea6], [12, 0x1b5a92], [20, 0x154a7e]];
function couleurEau(b: string, d: number): number {
  if (b === 'l') return 0x3f8fc2;
  if (b === 'w') return 0x4c9fcf;
  if (d <= OCEAN[0][0]) return OCEAN[0][1];
  for (let k = 1; k < OCEAN.length; k++)
    if (d <= OCEAN[k][0]) return melange(OCEAN[k - 1][1], OCEAN[k][1], (d - OCEAN[k - 1][0]) / (OCEAN[k][0] - OCEAN[k - 1][0]));
  return OCEAN[OCEAN.length - 1][1];
}

// ——— Construction des maillages, par groupe (province mise en valeur / reste) ———
type Groupe = {
  opaque: THREE.BufferGeometry;
  eau: THREE.BufferGeometry;
  arbres: { mat: THREE.Matrix4[]; col: THREE.Color[] };
  frontieres: THREE.BufferGeometry;
  parc: THREE.BufferGeometry;
  contour: THREE.BufferGeometry;
};
const cache = new Map<string, { base: Groupe; relief: Groupe | null }>();

function grilleCouleurs(): GrilleCouleurs {
  const D = lireDonnees();
  const g = new GrilleCouleurs(NX, SY, NY);
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i, b = D.biome(i, j), etranger = D.prov(i, j) === '.' && b !== '~';
      const top = D.sol[k];
      for (let y = 0; y <= top; y++) {
        let c: number;
        if (y === top) {
          if (estEau(b)) {
            const p = MER - 1 - top;
            c = b === '~' ? (p <= 1 ? 0xcdbb88 : p === 2 ? 0x8b8a78 : 0x55606a) : 0x6d6650;
          } else c = couleurDessus(b, i, j, y);
        } else if (y === 0) c = 0x3a3633;
        else if (y >= top - 1 && !estEau(b)) c = b === 'i' ? 0xd5e2ee : b === 'r' || b === 'u' ? 0x7c6f5c : 0x6a5038;
        else c = 0x6f6a63;
        if (etranger) c = desature(c, 0.72);
        g.set(i, y, j, varie(c, i, y, j, y === top ? 0.06 : 0.1, 3), OPAQUE);
      }
      if (D.eau[k] > 0) {
        const c = couleurEau(b, D.dist[k] + (fbm(i / 6, j / 6, 41, 2) - 0.5) * 2);
        for (let y = top + 1; y < D.eau[k]; y++) g.set(i, y, j, varie(c, i, y, j, 0.03, 4), EAU);
      }
    }
  }
  return g;
}
let grille: GrilleCouleurs | null = null;

/** Quad plat (bande) le long d'un bord de case. */
function bande(out: number[], x0: number, z0: number, x1: number, z1: number, y: number, l: number) {
  // segment de (x0, z0) à (x1, z1), largeur l
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * (l / 2), nz = (dx / L) * (l / 2);
  out.push(x0 - nx, y, z0 - nz, x1 - nx, y, z1 - nz, x1 + nx, y, z1 + nz, x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x0 + nx, y, z0 + nz);
}
function geoBandes(pos: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function construireGroupe(dans: (i: number, j: number) => boolean, code: string | null): Groupe {
  const D = lireDonnees();
  grille ??= grilleCouleurs();
  const m = construireMaillages(grille, { origine: [-NX / 2, 0, -NY / 2], filtre: (x, _y, z) => dans(x, z), baisseEau: 0.25 });
  // arbres
  const mat: THREE.Matrix4[] = [];
  const col: THREE.Color[] = [];
  const q = new THREE.Quaternion();
  const ajouter = (x: number, y: number, z: number, sx: number, sy: number, c: number) => {
    mat.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sx)));
    col.push(new THREE.Color(`#${c.toString(16).padStart(6, '0')}`));
  };
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      if (!dans(i, j)) continue;
      const b = D.biome(i, j), k = j * NX + i, top = D.sol[k] + 1;
      const etranger = D.prov(i, j) === '.';
      if (etranger) continue; // voisins lisses et neutres : l'œil reste sur le Canada
      let essais = 0, p = 0;
      if (b === 'b') { essais = 2; p = 0.8; }
      else if (b === 'f') { essais = 2; p = 0.6; }
      else if (b === 'a') { essais = 1; p = 0.45; }
      else if (b === 'm' && top <= MER + 3) { essais = 1; p = 0.55; }
      else if (b === 'u') { essais = 1; p = 0.05; }
      for (let e = 0; e < essais; e++) {
        if (hash2(i, j, 70 + e) > p) continue;
        const x = i - NX / 2 + 0.22 + hash2(i, j, 80 + e) * 0.56;
        const z = j - NY / 2 + 0.22 + hash2(i, j, 90 + e) * 0.56;
        const h = 0.75 + hash2(i, j, 100 + e) * 0.5;
        let c: number;
        if (b === 'f') {
          const t = hash2(i, j, 110 + e);
          c = t < 0.18 ? 0xc0462b : t < 0.3 ? 0xd97a2c : t < 0.38 ? 0xd8b43a : melange(0x3c7333, 0x4a8238, hash2(i, j, 120 + e));
        } else if (b === 'a') c = hash2(i, j, 110 + e) < 0.6 ? melange(0xd6b03a, 0xc49a2a, hash2(i, j, 121)) : 0x7f9a3c;
        else c = melange(0x1e3b24, 0x2c5232, hash2(i, j, 120 + e));
        // sapin en deux étages : base large + pointe
        ajouter(x, top + 0.28 * h, z, 0.5, 0.56 * h, varie(c, i, e, j, 0.06, 5));
        ajouter(x, top + 0.72 * h, z, 0.28, 0.42 * h, varie(nuance(c, 1.08), i, e + 3, j, 0.06, 6));
      }
    }
  }
  // frontières de provinces (et Canada / États-Unis), contour du parc, contour de la province mise en valeur
  const fr: number[] = [], pa: number[] = [], co: number[] = [];
  const foret = (b: string) => b === 'b' || b === 'f' || b === 'a';
  // dessus du sol / de l'eau, ou de la canopée en forêt (les lignes passent au-dessus des arbres)
  const dessus = (i: number, j: number) => Math.max(D.sol[j * NX + i] + 1, D.eau[j * NX + i] - 0.25) + (foret(D.biome(i, j)) && D.prov(i, j) !== '.' ? 1.2 : 0);
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      if (!dans(i, j)) continue;
      const pr = D.prov(i, j), b = D.biome(i, j);
      for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
        const a = i + di, c = j + dj;
        if (a < 0 || c < 0 || a >= NX || c >= NY) continue;
        const pv = D.prov(a, c), bv = D.biome(a, c);
        // segment du bord commun
        const x0 = i - NX / 2 + (di === 1 ? 1 : 0), z0 = j - NY / 2 + (dj === 1 ? 1 : 0);
        const [sx, sz, ex, ez] = di !== 0 ? [x0, z0, x0, z0 + 1] : [x0, z0, x0 + 1, z0];
        const y = Math.max(dessus(i, j), dessus(a, c)) + 0.06;
        // chaque bord une seule fois (côté i+1 / j+1), sauf le contour qui appartient au groupe intérieur
        if ((di === 1 || dj === 1) && pr !== pv && b !== '~' && bv !== '~' && (pr !== '.' || pv !== '.')) {
          if (dans(a, c) || !code) bande(fr, sx, sz, ex, ez, y, pr === '.' || pv === '.' ? 0.26 : 0.17);
        }
        if (code && pr === code && pv !== code) bande(co, sx, sz, ex, ez, y + 0.04, 0.34);
        if (D.parc(i, j) && !D.parc(a, c)) bande(pa, sx, sz, ex, ez, y + 0.2, 0.32);
      }
    }
  }
  return { opaque: m.opaque, eau: m.eau, arbres: { mat, col }, frontieres: geoBandes(fr), parc: geoBandes(pa), contour: geoBandes(co) };
}

function construire(code: string | null) {
  const cle = code ?? '-';
  let c = cache.get(cle);
  if (c) return c;
  const D = lireDonnees();
  if (!code) c = { base: construireGroupe(() => true, null), relief: null };
  else c = { base: construireGroupe((i, j) => D.prov(i, j) !== code, null), relief: construireGroupe((i, j) => D.prov(i, j) === code, code) };
  cache.set(cle, c);
  return c;
}

// ——— Matériaux ———
let matArbres: THREE.MeshStandardMaterial | null = null;
let geoBoite: THREE.BoxGeometry | null = null;
const matsLignes = new Map<string, THREE.MeshBasicMaterial>();
function matLigne(couleur: string, k: number, op: number) {
  const cle = `${couleur}|${k.toFixed(2)}|${op.toFixed(3)}`;
  let m = matsLignes.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(k), toneMapped: false, transparent: op < 1, opacity: op, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    matsLignes.set(cle, m);
  }
  return m;
}

const ArbresInstances: React.FC<{ data: Groupe['arbres'] }> = ({ data }) => {
  const mesh = useMemo(() => {
    matArbres ??= new THREE.MeshStandardMaterial({ map: materiauxCouleur().opaque.map, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 });
    geoBoite ??= new THREE.BoxGeometry(1, 1, 1);
    const im = new THREE.InstancedMesh(geoBoite, matArbres, Math.max(1, data.mat.length));
    data.mat.forEach((m, k) => {
      im.setMatrixAt(k, m);
      im.setColorAt(k, data.col[k]);
    });
    im.count = data.mat.length;
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  }, [data]);
  return <primitive object={mesh} />;
};

const VueGroupe: React.FC<{ g: Groupe; frontieres: number; parc: number; contour: number; f: number }> = ({ g, frontieres, parc, contour, f }) => {
  const mats = materiauxCouleur();
  const pulse = 0.5 + 0.5 * Math.sin(f / 5);
  return (
    <>
      <mesh geometry={g.opaque} material={mats.opaque} castShadow receiveShadow />
      <mesh geometry={g.eau} material={mats.eau} receiveShadow renderOrder={1} />
      <ArbresInstances data={g.arbres} />
      {frontieres > 0 ? <mesh geometry={g.frontieres} material={matLigne('#fff6e6', 1.05, Math.round(frontieres * 0.7 * 40) / 40)} renderOrder={5} /> : null}
      {parc > 0 ? <mesh geometry={g.parc} material={matLigne('#c6ff7a', 1.8 + pulse * 1.0, Math.round(parc * 40) / 40)} renderOrder={6} /> : null}
      {contour > 0 ? <mesh geometry={g.contour} material={matLigne('#ffb03a', 1.6 + pulse * 1.2, Math.round(contour * 40) / 40)} renderOrder={6} /> : null}
    </>
  );
};

// ——— Table sous la maquette ———
let matTable: THREE.MeshStandardMaterial | null = null;
function materiauTable() {
  if (matTable) return matTable;
  // longues planches de noyer (128 × 32 px = 4 planches), joints décalés
  const NXp = 128, NYp = 32;
  const canvas = document.createElement('canvas');
  canvas.width = NXp;
  canvas.height = NYp;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(NXp, NYp);
  const bois = [0x4c3627, 0x523a2a, 0x463224, 0x563d2c];
  for (let y = 0; y < NYp; y++) {
    for (let x = 0; x < NXp; x++) {
      const planche = Math.floor(y / 8);
      const dec = (planche * 47) % NXp;
      const tronc = Math.floor(((x + dec) % NXp) / 64);
      let c = bois[Math.floor(hash2(planche, tronc, 201) * bois.length)];
      // fil du bois : traînées horizontales
      c = nuance(c, 0.95 + hash2(Math.floor(x / 9), y, 202) * 0.08 + (hash2(planche, y, 203) - 0.5) * 0.06);
      if (y % 8 === 0) c = nuance(c, 0.8);
      if ((x + dec) % 64 === 0) c = nuance(c, 0.85);
      const o = (y * NXp + x) * 4;
      img.data[o] = (c >> 16) & 255;
      img.data[o + 1] = (c >> 8) & 255;
      img.data[o + 2] = c & 255;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1600 / 64, 1600 / 16);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  matTable = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0, envMapIntensity: 0.5 });
  return matTable;
}

/** Table en bois (planches) sous la maquette. */
export const Table: React.FC<{ taille?: number }> = ({ taille = 1600 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={materiauTable()} receiveShadow>
    <planeGeometry args={[taille, taille]} />
  </mesh>
);

// ——— API publique ———
/** Dimensions et repères de la maquette (monde). */
export const CARTE_CANADA = {
  /** largeur (est-ouest) et profondeur (nord-sud) en blocs */
  largeur: NX,
  profondeur: NY,
  /** dessus de l'eau de mer */
  mer: MER,
  kmParBloc: CANADA_PROJ.kmParCase,
};

/** Hauteur du dessus (sol ou eau) de la case qui contient (x, z) du monde. */
export function hauteurCarte(x: number, z: number): number {
  const D = lireDonnees();
  const i = Math.max(0, Math.min(NX - 1, Math.floor(x + NX / 2))), j = Math.max(0, Math.min(NY - 1, Math.floor(z + NY / 2)));
  return Math.max(D.sol[j * NX + i] + 1, D.eau[j * NX + i] - 0.25);
}

/**
 * Position dans le monde d'un lieu (degrés) posé sur la maquette (dessus du sol ou de l'eau + altitude).
 * Ex. barrage : canadaVersMonde(58.27, -112.25).
 */
export function canadaVersMonde(lat: number, lon: number, altitude = 0): V3 {
  const [fi, fj] = canadaVersCase(lat, lon);
  const x = fi - NX / 2, z = fj - NY / 2;
  return [x, hauteurCarte(x, z) + altitude, z];
}

/** Centre (monde) et demi-étendue de la zone du parc Wood Buffalo, pour cadrer la caméra. */
export const PARC_WOOD_BUFFALO: { centre: V3; demiLargeur: number; demiProfondeur: number } = (() => {
  let n = 0, sx = 0, sz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++)
      if (CANADA_PARC[j][i] === '#') {
        n++;
        sx += i; sz += j;
        x0 = Math.min(x0, i); x1 = Math.max(x1, i); z0 = Math.min(z0, j); z1 = Math.max(z1, j);
      }
  const cx = sx / Math.max(1, n) + 0.5 - NX / 2, cz = sz / Math.max(1, n) + 0.5 - NY / 2;
  return { centre: [cx, MER + 1, cz], demiLargeur: (x1 - x0 + 1) / 2, demiProfondeur: (z1 - z0 + 1) / 2 };
})();

/**
 * Maquette du Canada.
 * @param surligne province qui sort de la maquette (monte, contour lumineux)
 * @param surligneDebut image où elle monte (anticipation + rebond) ; @param surligneFin image où elle redescend (optionnel)
 * @param frontieres opacité des frontières de provinces (0-1, défaut 1)
 * @param parc opacité du contour pointillé du parc Wood Buffalo (0-1, défaut 0)
 * @param table affiche la table en bois sous la maquette (défaut oui)
 */
export const CarteCanada: React.FC<{
  f: number;
  surligne?: Province;
  surligneDebut?: number;
  surligneFin?: number;
  frontieres?: number;
  parc?: number;
  table?: boolean;
  position?: V3;
}> = ({ f, surligne, surligneDebut = -1000, surligneFin = 1e9, frontieres = 1, parc = 0, table = true, position = [0, 0, 0] }) => {
  const code = surligne ? CODE_PROVINCE[surligne] : null;
  const c = useMemo(() => construire(code), [code]);
  const t = f - surligneDebut;
  const descente = kf(f - surligneFin, [[0, 1], [14, 0, E.inOut]]);
  const monte = c.relief ? (t < 0 ? 0 : (kf(t, [[0, 0], [5, -0.6, E.out], [16, 4.5, E.outBack]]) + wobble(t, 16, 0.4, 2.2, 5)) * descente) : 0;
  const contour = c.relief ? kf(t, [[0, 0], [8, 1]]) * descente : 0;
  return (
    <group position={position}>
      {table ? <Table /> : null}
      <VueGroupe g={c.base} frontieres={frontieres} parc={parc} contour={0} f={f} />
      {c.relief ? (
        <group position={[0, monte, 0]}>
          <VueGroupe g={c.relief} frontieres={frontieres} parc={parc} contour={contour} f={f} />
        </group>
      ) : null}
    </group>
  );
};
