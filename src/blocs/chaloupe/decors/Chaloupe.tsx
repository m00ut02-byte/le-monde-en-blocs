import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { GABARIT_CANOT, GABARIT_CHALOUPE, GabaritCoque, Pave, demiLargeur, demiLargeurPlan, EP, hautPlatBord, pavesCoque, texturesBois } from './chaloupe/coque';
import { MASQUE_CHALOUPE, ORDRE_MASQUE_CHALOUPE, ReglagePose, poseBateau } from './chaloupe/pose';
import { Cube, Cubes, h1 } from './chaloupe/cubes';

// La chaloupe du William Brown (9 × 2,6 m, plat-bord à 1 m, 7 bancs) et le canot du capitaine (4,5 × 1,6 m).
// Coque clinquée en pavés de bois instanciés ; elle suit la houle (poseSurHoule) et s'enfonce avec `charge`.
// Les enfants sont posés dans le REPÈRE DE LA CHALOUPE (plancher y = 0, proue +X) : personnages, lanterne…

export { GABARIT_CHALOUPE, GABARIT_CANOT } from './chaloupe/coque';
export { PLACES_CHALOUPE, PLACES_VIDEES, PLACES_CANOT } from './chaloupe/places';
export type { Place } from './chaloupe/places';
export { poseChaloupe, poseBateau, placeMonde, pointMonde, francBord, brancherMasqueChaloupe, MASQUE_CHALOUPE, ORDRE_MASQUE_CHALOUPE } from './chaloupe/pose';
export type { PoseBateau, ReglagePose } from './chaloupe/pose';

/** Repères utiles dans le repère de la chaloupe. */
export const REPERES_CHALOUPE = {
  /** point d'entrée de la fuite (entre deux bordages, bâbord) */
  fuite: [0.62, 0.22, -1.045] as V3,
  /** milieu du plat-bord tribord, où passe la vague */
  vague: [0.4, 1.0, 1.3] as V3,
  /** milieu de la chaloupe, hauteur des têtes assises (cible de caméra) */
  centre: [0, 1.3, 0] as V3,
  poupe: [-4.5, 1.0, 0] as V3,
  proue: [4.5, 1.16, 0] as V3,
};

// ——— coque instanciée ———
const geoBoite = new THREE.BoxGeometry(1, 1, 1);
type Matieres = { bordage: THREE.MeshStandardMaterial; plancher: THREE.MeshStandardMaterial; lisse: THREE.MeshStandardMaterial; sombre: THREE.MeshStandardMaterial };
let matieres: Matieres | null = null;
function matieresBois(): Matieres {
  if (matieres) return matieres;
  const t = texturesBois();
  const std = (map: THREE.Texture, rough = 0.9) => new THREE.MeshStandardMaterial({ map, color: '#ffffff', roughness: rough, metalness: 0, envMapIntensity: 0.35 });
  const lisse = std(t.lisse, 0.7);
  // liseré de lune : la lisse garde une lueur froide (réglée par la prop `lisere`)
  lisse.emissive = new THREE.Color('#a9b8d8');
  lisse.emissiveMap = t.lisse;
  lisse.emissiveIntensity = 0.25;
  // ton de bois propre (lisible hors de la lanterne) : le bois « renvoie » un peu de sa couleur
  const tonBois = (m: THREE.MeshStandardMaterial, map: THREE.Texture, k: number) => {
    m.emissive = new THREE.Color('#ffd8a8');
    m.emissiveMap = map;
    m.emissiveIntensity = k;
    return m;
  };
  matieres = {
    bordage: tonBois(std(t.bordage, 0.8), t.bordage, 0.16),
    plancher: tonBois(std(t.plancher), t.plancher, 0.12),
    lisse,
    sombre: tonBois(std(t.bordage, 0.95), t.bordage, 0.08),
  };
  return matieres;
}

function instancier(paves: Pave[], mat: THREE.Material, teinte = 1) {
  const m = new THREE.InstancedMesh(geoBoite, mat, paves.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  paves.forEach((p, i) => {
    o.position.set(...p.p);
    o.rotation.set(0, p.ry, 0);
    o.scale.set(...p.s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setScalar(p.c * teinte));
  });
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Couvercle de profondeur (invisible) sur l'ouverture de la coque : l'eau transparente n'y passe pas. */
function couvercle(g: GabaritCoque) {
  const s = new THREE.Shape();
  const n = 48;
  const y = g.H * 0.97;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = -g.L / 2 + 0.07 + ((g.L - 0.14) * i) / n;
    pts.push([x, Math.max(0, demiLargeur(g, x, y) - EP)]);
  }
  s.moveTo(pts[0][0], -pts[0][1]);
  pts.forEach(([x, w]) => s.lineTo(x, -w));
  [...pts].reverse().forEach(([x, w]) => s.lineTo(x, w));
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, y, 0);
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = ORDRE_MASQUE_CHALOUPE;
  return m;
}

/** Forme du fond intérieur (pour l'eau embarquée), à évasement 1 ; mise à l'échelle en z selon le niveau. */
const formesFond = new Map<GabaritCoque, THREE.ShapeGeometry>();
function formeFond(g: GabaritCoque) {
  let geo = formesFond.get(g);
  if (geo) return geo;
  const s = new THREE.Shape();
  const n = 40;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = -g.L / 2 + 0.1 + ((g.L - 0.2) * i) / n;
    pts.push([x, demiLargeurPlan(g, x)]);
  }
  s.moveTo(pts[0][0], -pts[0][1]);
  pts.forEach(([x, w]) => s.lineTo(x, -w));
  [...pts].reverse().forEach(([x, w]) => s.lineTo(x, w));
  geo = new THREE.ShapeGeometry(s, 4);
  geo.rotateX(-Math.PI / 2);
  formesFond.set(g, geo);
  return geo;
}

const matEauDedans = new THREE.MeshStandardMaterial({ color: '#1d3a52', roughness: 0.12, metalness: 0.25, envMapIntensity: 1.3, emissive: '#0d1e2e', emissiveIntensity: 0.6 });

const Coque: React.FC<{ g: GabaritCoque; lisere: number; masque: boolean }> = ({ g, lisere, masque }) => {
  const mats = matieresBois();
  const objets = useMemo(() => {
    const p = pavesCoque(g);
    return [
      instancier(p.bordages, mats.bordage),
      instancier(p.plancher, mats.plancher),
      instancier(p.membrures, mats.sombre, 0.75),
      instancier(p.bancs, mats.bordage, 1.05),
      instancier(p.quille, mats.sombre, 0.7),
      instancier(p.platBord, mats.lisse),
    ];
  }, [g, mats]);
  const lid = useMemo(() => couvercle(g), [g]);
  mats.lisse.emissiveIntensity = 0.75 * lisere;
  mats.bordage.emissiveIntensity = 0.06 + 0.12 * lisere;
  mats.plancher.emissiveIntensity = 0.05 + 0.08 * lisere;
  return (
    <>
      {objets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      {masque ? <primitive object={lid} /> : null}
    </>
  );
};

/** Eau embarquée : nappe sombre et brillante qui reste à peu près horizontale dans le monde. */
const EauDedans: React.FC<{ g: GabaritCoque; niveau: number; rotation: V3; f: number }> = ({ g, niveau, rotation, f }) => {
  const y = 0.015 + niveau * 0.42 * g.H;
  const geo = formeFond(g);
  const ech = Math.max(0.2, (0.78 + 0.22 * Math.pow(y / g.H, 0.7)) * 0.9 - 0.06);
  // la nappe compense 45 % du roulis et du tangage (elle « clapote » d'un bord à l'autre)
  const k = 0.45;
  // éclats de lumière à la surface
  const eclats: Cube[] = [];
  for (let i = 0; i < 26; i++) {
    const x = (h1(i, 1) - 0.5) * g.L * 0.75;
    const z = (h1(i, 2) - 0.5) * demiLargeurPlan(g, x) * 1.4;
    const vie = Math.sin(f * 0.21 + i * 1.7);
    if (vie < 0.35) continue;
    eclats.push({ p: [x, y + 0.012, z], s: 0.035 * vie, c: 1 });
  }
  return (
    <group position={[0, y, 0]} rotation={[-rotation[0] * k, 0, -rotation[2] * k]}>
      <mesh geometry={geo} material={matEauDedans} scale={[1, 1, ech]} receiveShadow />
      <group position={[0, -y, 0]}>
        <Cubes cubes={eclats} couleur="#cfe2f2" emissif="#8fb6d8" emissifForce={0.7} max={32} />
      </group>
    </group>
  );
};

/** Jet d'eau clair qui entre entre deux bordages (bâbord), tombe au fond et s'étale en flaque brillante. */
const matFlaque = new THREE.MeshStandardMaterial({ color: '#3d6a8c', roughness: 0.05, metalness: 0.35, envMapIntensity: 1.6, emissive: '#5d8fba', emissiveIntensity: 0.35 });
const Fuite: React.FC<{ force: number; f: number; niveau: number }> = ({ force, f, niveau }) => {
  const [x0, y0, z0] = REPERES_CHALOUPE.fuite;
  const sol = 0.015 + niveau * 0.42;
  const jet: Cube[] = [];
  const eclats: Cube[] = [];
  const N = 80;
  const portee = 0.3 + 0.25 * force;
  for (let i = 0; i < N; i++) {
    const p = (f * 0.05 + i / N) % 1;
    const z = z0 + p * portee + (h1(i, 3) - 0.5) * 0.02;
    const y = y0 + 0.08 * p - (y0 + 0.08) * p * p * 1.05;
    if (y < sol) continue;
    // cœur du jet : ruban continu de cubes serrés qui s'élargit en tombant
    jet.push({ p: [x0 + (h1(i, 4) - 0.5) * 0.08 * (0.5 + p), y, z], s: (0.05 + 0.03 * h1(i, 5)) * (0.7 + 0.5 * force), c: 0.9 + 0.25 * h1(i, 6) });
  }
  // éclaboussures au point de chute
  const zc = z0 + portee;
  for (let i = 0; i < 18; i++) {
    const u = (f * 0.09 + i / 18) % 1;
    const a = h1(i, 7) * Math.PI * 2;
    eclats.push({ p: [x0 + Math.cos(a) * 0.2 * u, sol + 0.12 * Math.sin(u * Math.PI) * force, zc + Math.sin(a) * 0.2 * u], s: 0.035 * (1 - u) * force, c: 1.2 });
  }
  // reflets qui scintillent sur la flaque
  const rf = 0.25 + 0.4 * force;
  for (let i = 0; i < 14; i++) {
    const vie = Math.sin(f * 0.27 + i * 2.1);
    if (vie < 0.3) continue;
    const a = h1(i, 8) * Math.PI * 2;
    const r = Math.sqrt(h1(i, 9)) * rf;
    eclats.push({ p: [x0 + Math.cos(a) * r * 1.4, sol + 0.02, zc + Math.sin(a) * r * 0.8], s: 0.03 * vie, c: 1.3 });
  }
  return (
    <>
      {/* trace mouillée et brillante sous la fente */}
      <mesh position={[x0, (y0 + sol) / 2, z0 + 0.012]}>
        <boxGeometry args={[0.16, Math.max(0.02, y0 - sol), 0.01]} />
        <meshStandardMaterial color="#2c3e4c" roughness={0.08} metalness={0.3} />
      </mesh>
      {/* fente entre deux bordages : lueur de l'eau qui force */}
      <mesh position={[x0, y0, z0 + 0.01]}>
        <boxGeometry args={[0.3, 0.03, 0.012]} />
        <meshStandardMaterial color="#cfe6f6" emissive="#8cc0ea" emissiveIntensity={1.2 * force} />
      </mesh>
      {/* flaque qui s'étale au fond (tant que l'eau embarquée est basse) */}
      {niveau < 0.15 ? (
        <mesh position={[x0, sol + 0.006, zc]} scale={[rf * 1.5, 1, rf * 0.85]} material={matFlaque} receiveShadow>
          <cylinderGeometry args={[1, 1, 0.012, 10]} />
        </mesh>
      ) : null}
      <Cubes cubes={jet} couleur="#d4ecfa" emissif="#8cbde6" emissifForce={0.9} max={96} rugosite={0.08} />
      <Cubes cubes={eclats} couleur="#ffffff" emissif="#b8d4ee" emissifForce={1} max={40} />
    </>
  );
};

/** Une vague passe par-dessus le plat-bord tribord : crête d'écume, nappe qui retombe dans la chaloupe, embruns. */
const Vague: React.FC<{ g: GabaritCoque; v: number }> = ({ g, v }) => {
  const eau: Cube[] = [];
  const ecume: Cube[] = [];
  const embruns: Cube[] = [];
  const xv = REPERES_CHALOUPE.vague[0];
  const LONG = 5.2;
  // 1. la crête : un mur d'écume qui monte dehors, enjambe le plat-bord et s'écroule dedans
  const monte = Math.min(1, v / 0.35);
  for (let i = 0; i < 90; i++) {
    const a = h1(i, 21);
    const x = xv + (a - 0.5) * LONG;
    const w = demiLargeur(g, x, g.H) + 0.05;
    const bord = 1 - Math.pow(Math.abs(a - 0.5) * 2, 2);
    const p = Math.max(0, Math.min(1, (v - 0.1 - 0.2 * Math.abs(a - 0.5)) / 0.55));
    const crete = Math.sin(monte * Math.PI * 0.5) * (1 - p) * bord;
    if (crete < 0.02) continue;
    for (let k = 0; k < 3; k++) {
      const y = hautPlatBord(g, x) - 0.25 + crete * (0.55 + 0.35 * h1(i, 22 + k)) + k * 0.13;
      const z = w + 0.35 - p * 0.9 - k * 0.08 + (h1(i, 25 + k) - 0.5) * 0.15;
      (k === 0 ? eau : ecume).push({ p: [x, y, z], s: (0.16 + 0.12 * h1(i, 28 + k)) * (0.5 + 0.5 * crete), c: 0.9 + 0.2 * h1(i, 31) });
    }
  }
  // 2. la gerbe qui retombe dans la chaloupe
  for (let i = 0; i < 220; i++) {
    const d = 0.15 + h1(i, 11) * 0.35;
    const p = (v - d) / 0.5;
    if (p <= 0 || p >= 1) continue;
    const x = xv + (h1(i, 12) - 0.5) * LONG * (0.7 + 0.4 * p);
    const w = demiLargeur(g, x, g.H);
    const z = w + 0.1 - p * (1.0 + 1.1 * h1(i, 13));
    const y = hautPlatBord(g, x) + 0.2 + 0.9 * p * (1 - p) * (0.6 + 0.8 * h1(i, 14)) - p * p * 0.95;
    const s = (0.09 + 0.1 * h1(i, 15)) * (1 - 0.5 * p);
    (h1(i, 16) > 0.4 ? ecume : eau).push({ p: [x, Math.max(0.04, y), z], s, c: 0.85 + 0.3 * h1(i, 17) });
  }
  // 3. embruns : fines gouttes projetées haut, qui retombent
  for (let i = 0; i < 160; i++) {
    const d = h1(i, 41) * 0.4;
    const p = (v - d) / 0.6;
    if (p <= 0 || p >= 1) continue;
    const x = xv + (h1(i, 42) - 0.5) * LONG * 1.1;
    const w = demiLargeur(g, x, g.H);
    const y = hautPlatBord(g, x) + (2.2 + 1.4 * h1(i, 43)) * p - 2.6 * p * p;
    embruns.push({ p: [x + (h1(i, 44) - 0.5) * 0.6 * p, y, w + 0.3 - p * (0.6 + 1.6 * h1(i, 45))], s: 0.035 + 0.03 * h1(i, 46), c: 1 });
  }
  return (
    <>
      <Cubes cubes={eau} couleur="#a6c6de" emissif="#6c90b4" emissifForce={0.8} max={360} rugosite={0.12} />
      <Cubes cubes={ecume} couleur="#ffffff" emissif="#c8d8ea" emissifForce={0.9} max={480} />
      <Cubes cubes={embruns} couleur="#e8f2fa" emissif="#b8cce0" emissifForce={1.0} max={180} />
    </>
  );
};

export type PropsChaloupe = ReglagePose & {
  /** niveau d'eau embarquée au fond 0…1 (1 ≈ 0,42 m, à hauteur des bancs) */
  eauDedans?: number;
  /** filet d'eau entre deux bordages 0…1 */
  fuite?: number;
  /** progression d'une vague qui passe par-dessus le plat-bord tribord 0…1 (0 et 1 = rien) */
  vague?: number;
  /** lueur froide du plat-bord (liseré de lune), 0…1 (défaut 1 ; 0,3 à l'aube) */
  lisere?: number;
  /** couvercle de profondeur contre l'eau transparente (défaut true) et découpe de la mer (brancherMasqueChaloupe) */
  masque?: boolean;
  children?: React.ReactNode;
};

export const Chaloupe: React.FC<PropsChaloupe> = ({ eauDedans = 0, fuite = 0, vague = 0, lisere = 1, masque = true, children, ...pose }) => {
  const g = GABARIT_CHALOUPE;
  const p = poseBateau(pose, g);
  const f = pose.f ?? 0;
  // masque partagé pour la mer (monde → chaloupe)
  if (masque) {
    MASQUE_CHALOUPE.uMasqueCh.value.copy(p.matrice).invert();
    MASQUE_CHALOUPE.uMasqueOn.value = 1;
  }
  useEffect(() => () => {
    MASQUE_CHALOUPE.uMasqueOn.value = 0;
  }, []);
  return (
    <group position={p.position} rotation={[p.rotation[0], p.rotation[1], p.rotation[2], 'YZX']}>
      <Coque g={g} lisere={lisere} masque={masque} />
      {eauDedans > 0.001 ? <EauDedans g={g} niveau={eauDedans} rotation={p.rotation} f={f} /> : null}
      {fuite > 0.001 ? <Fuite force={fuite} f={f} niveau={eauDedans} /> : null}
      {vague > 0.001 && vague < 0.999 ? <Vague g={g} v={vague} /> : null}
      {children}
    </group>
  );
};

// ——— le canot du capitaine ———
const matAviron = new THREE.MeshStandardMaterial({ color: '#a88a64', roughness: 0.8 });
const matPelle = new THREE.MeshStandardMaterial({ color: '#8a6e4e', roughness: 0.8 });

/** Phase de nage du canot (0…1, 0 = pelles qui entrent dans l'eau), pour synchroniser les rameurs. */
export const phaseRame = (f: number) => (((f / 30) * 0.55) % 1 + 1) % 1;

const Aviron: React.FC<{ x: number; cote: 1 | -1; rame: number; f: number; g: GabaritCoque }> = ({ x, cote, rame, f, g }) => {
  const ph = phaseRame(f) * Math.PI * 2;
  // balayage (autour de Y) et plongée (pelle dans l'eau pendant la passée)
  const balaye = rame * 0.55 * Math.cos(ph);
  const plonge = rame > 0 ? -0.1 - rame * 0.16 * Math.sin(ph) : 0;
  const repos = 1 - Math.min(1, rame * 4);
  const z = demiLargeur(g, x, g.H) - 0.02;
  return (
    <group position={[x, hautPlatBord(g, x) + 0.06, cote * z]} scale={[1, 1, cote]} rotation={[0, 0, 0]}>
      <group rotation={[plonge * (1 - repos) + 0.12 * repos, balaye * (1 - repos) + 1.35 * repos, 0, 'YXZ']}>
        <mesh position={[0, 0, 0.6]} material={matAviron} castShadow>
          <boxGeometry args={[0.05, 0.05, 2.2]} />
        </mesh>
        <mesh position={[0, 0, 1.75]} material={matPelle} castShadow>
          <boxGeometry args={[0.16, 0.025, 0.55]} />
        </mesh>
      </group>
    </group>
  );
};

export type PropsCanot = ReglagePose & {
  /** nage : 0 = avirons rentrés le long du bord, 1 = on rame à pleine force */
  rame?: number;
  lisere?: number;
  children?: React.ReactNode;
};

export const Canot: React.FC<PropsCanot> = ({ rame = 1, lisere = 1, children, ...pose }) => {
  const g = GABARIT_CANOT;
  const p = poseBateau({ charge: 0.55, ...pose }, g);
  const f = pose.f ?? 0;
  const ph = phaseRame(f);
  // gerbes des pelles quand elles attaquent l'eau
  const gerbes: Cube[] = [];
  if (rame > 0.2)
    for (const xb of [g.bancs[0], g.bancs[1]])
      for (const cote of [-1, 1])
        for (let i = 0; i < 8; i++) {
          const u = (ph + 0.92 + h1(i, 31) * 0.08) % 1;
          if (u > 0.3) continue;
          const k = u / 0.3;
          gerbes.push({ p: [xb + 0.3 + 0.55 * rame + (h1(i, 32) - 0.5) * 0.3, g.H - p.francBord + 0.25 * Math.sin(k * Math.PI), cote * (g.l / 2 + 1.55 + (h1(i, 33) - 0.5) * 0.3)], s: 0.06 * (1 - k) * rame, c: 1 });
        }
  return (
    <group position={p.position} rotation={[p.rotation[0], p.rotation[1], p.rotation[2], 'YZX']}>
      <Coque g={g} lisere={lisere} masque={false} />
      {[g.bancs[0], g.bancs[1]].flatMap((xb) => [1, -1].map((c) => <Aviron key={`${xb}${c}`} x={xb + 0.32} cote={c as 1 | -1} rame={rame} f={f} g={g} />))}
      <Cubes cubes={gerbes} couleur="#e8f0f6" emissif="#7f97b0" emissifForce={0.5} max={40} />
      {children}
    </group>
  );
};
