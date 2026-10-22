import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { fbm } from '../../kit/noise';
import { LOOK_ESPACE, biomeMonde, distanceCote, soleil } from '../../geo/index';
import { CACHE, GrilleCouleurs, OPAQUE, construireMaillages, materiauxCouleur, melange, nuance, varie } from '../../geo/voxelsCouleur';
import { BlocC, G, Halo, clamp, cubeUnite, matPure, memo, pop } from './outils';

// La Terre en coupe : maquette en blocs de rayon 10, à demi ouverte face à +Z (le plan de coupe est z = 0).
// Croûte 9,5 → 10 (océans et continents du planisphère de `geo/` sur la moitié extérieure), manteau 5 → 9,5,
// noyau liquide 2 → 5, graine 0 → 2. Les couches chaudes sont des matières non éclairées (elles rayonnent :
// jamais de boule sombre) ; la croûte est éclairée par le soleil. Maillages construits UNE fois.

/** Cotes de la maquette (unités du monde). */
export const COUPE = { rayon: 10, croute: 9.5, manteau: 5, noyau: 2, largeurTunnel: 0.5, angleForage: 18 };

const K = 4; // blocs par unité
const RV = COUPE.rayon * K;
const O = RV + 1; // demi-côté de la grille

const C = {
  roche: 0x9a7350,
  manteauHaut: 0xd8401e, manteauBas: 0xff9a30, manteauJoint: 0x9c2814,
  noyauHaut: 0xffa826, noyauBas: 0xffe060, noyauJoint: 0xe8820e,
  graineBord: 0xffeaa0, graineCoeur: 0xffffff,
};

function couleurSurface(lat: number, lon: number): number {
  const b = biomeMonde(lat, lon);
  switch (b) {
    case '~': return melange(0x58c8d6, 0x2068b4, distanceCote(lat, lon) / 5);
    case 'd': case 's': return 0xdcbc70;
    case 'i': case 'n': return 0xf2f6fb;
    case 'm': case 'p': return 0x8f8468;
    case 'u': return 0x9a9c78;
    case 'b': return 0x3f7a38;
    case 't': return 0x34902c;
    default: return 0x62a83c;
  }
}

type Couches = [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
const maillages = memo((): Couches => {
  const S = 2 * O;
  const grilles = [0, 1, 2, 3].map(() => new GrilleCouleurs(S, S, O));
  const rM = COUPE.croute * K, rN = COUPE.manteau * K, rG = COUPE.noyau * K;
  for (let y = 0; y < S; y++) {
    const py = y + 0.5 - O;
    for (let z = 0; z < O; z++) {
      const pz = z + 0.5 - O;
      for (let x = 0; x < S; x++) {
        const px = x + 0.5 - O;
        const r = Math.hypot(px, py, pz);
        if (r > RV) continue;
        const c = r > rM ? 0 : r > rN ? 1 : r > rG ? 2 : 3;
        let col = 0;
        // seules la peau et la tranche se voient : pas de couleur à calculer ailleurs
        if (z === O - 1 || r > RV - 2.6) {
          const tache = 1 + 0.16 * (fbm(px / 7 + 30, py / 7 + 30, 71, 3) - 0.5);
          if (c === 0) {
            if (r > RV - 1) {
              let lon = (Math.atan2(px, pz) * 180) / Math.PI - 80;
              if (lon < -180) lon += 360;
              col = varie(couleurSurface((Math.asin(py / r) * 180) / Math.PI, lon), x, y, z, 0.05, 1);
            } else col = varie(C.roche, x, y, z, 0.08, 2);
          } else if (c === 1) {
            const u = (r - rN) / (rM - rN);
            col = r < rN + 1 ? C.manteauJoint : varie(nuance(melange(C.manteauBas, C.manteauHaut, Math.pow(u, 0.8)), tache), x, y, z, 0.06, 3);
            if (r > rM - 1) col = nuance(col, 0.78);
          } else if (c === 2) {
            const u = (r - rG) / (rN - rG);
            col = r < rG + 1 ? C.noyauJoint : varie(nuance(melange(C.noyauBas, C.noyauHaut, u), tache), x, y, z, 0.045, 4);
          } else col = varie(melange(C.graineCoeur, C.graineBord, r / rG), x, y, z, 0.03, 5);
        }
        for (let k = 0; k < 4; k++) grilles[k].set(x, y, z, k === c ? col : 0, k === c ? OPAQUE : CACHE);
      }
    }
  }
  return grilles.map((g) => construireMaillages(g, { origine: [-O, -O, -O], ao: [0.62, 0.76, 0.9, 1] }).opaque) as Couches;
});

// matières rayonnantes des trois couches chaudes (couleur par sommet × biseau de bloc)
const matsChauds = memo(() =>
  [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ map: materiauxCouleur().opaque.map, vertexColors: true, toneMapped: false, fog: false })),
);

const rad = (d: number) => (d * Math.PI) / 180;
const dirCam = (lacet: number, hauteur: number, d: number): V3 => [Math.cos(rad(hauteur)) * Math.sin(rad(lacet)) * d, Math.sin(rad(hauteur)) * d, Math.cos(rad(hauteur)) * Math.cos(rad(lacet)) * d];
const A_F = rad(COUPE.angleForage);
const P_FORAGE: V3 = [Math.sin(A_F) * COUPE.rayon, Math.cos(A_F) * COUPE.rayon, 0];

/** Repères de la maquette (pour une maquette en `position` [0,0,0] et `echelle` 1). */
export const REPERES_COUPE = {
  haut: [0, 10, 0] as V3,
  bas: [0, -10, 0] as V3,
  centre: [0, 0, 0] as V3,
  /** pied de la tour de forage, sur la croûte */
  forage: P_FORAGE,
  /** sommet de la tour (pour l'étiquette « RECORD : 12 KM ») */
  tourForage: [P_FORAGE[0] + Math.sin(A_F) * 1.35, P_FORAGE[1] + Math.cos(A_F) * 1.35, 0] as V3,
  /** place conseillée du petit Soleil et du thermomètre en S04 (devant la tranche) */
  soleil: [4.7, 0.5, 1.6] as V3,
  thermometre: [-4.3, -1.7, 1.6] as V3,
};

/** Position du point du voyageur pour `t` de 0 (haut) à 1 (bas). */
export const pointVoyageur = (t: number): V3 => [0, COUPE.rayon - 2 * COUPE.rayon * clamp(t), 0.3];

/** Look conseillé : l'espace de `geo/`, soleil de face un peu à droite (il éclaire le croissant de croûte visible), étoiles du ciel du kit allumées. */
export const LOOK_COUPE: Look = { ...LOOK_ESPACE, sunDir: soleil(34, 30), hemiIntensity: 0.75, bloom: 0.42, vignette: 0.4, etoiles: 1 };

const cam = (cible: V3, lacet: number, hauteur: number, d: number): Cam => {
  const v = dirCam(lacet, hauteur, d);
  return { pos: [cible[0] + v[0], cible[1] + v[1], cible[2] + v[2]], target: cible, fov: 18.5 };
};
/**
 * Caméras conseillées (format vertical, à fondre avec `mixCam`) : `entiere` (la coupe remplit 85 % de la
 * largeur, centrée vers y ≈ 780 px), `forage` (gros plan du haut pour S03), `centre` (la graine pour S04,
 * avec la place du Soleil à droite et du thermomètre à gauche).
 */
export const CAM_COUPE: { entiere: Cam; forage: Cam; centre: Cam } = {
  entiere: cam([0.5, -3.5, 0], 24, 9, 120),
  forage: cam([P_FORAGE[0] - 0.1, P_FORAGE[1] - 1.5, 0], 13, 9, 30),
  centre: cam([0.3, -1.9, 0], 9, 5, 68),
};

export type PropsTerreCoupe = {
  /** image courante (pulsations, petit bonhomme qui gigote) */
  f: number;
  /** 0…1 : le tunnel se dessine de haut en bas (défaut 1) */
  trace?: number;
  /** position du point du voyageur, 0 (haut) … 1 (bas) ; absent = pas de point */
  t?: number;
  /** 0…1 : force de la pulsation de la graine (défaut 0,6) */
  pulse?: number;
  /** 0…1 : le forage record (la tour surgit, puis le trou descend d'une égratignure) ; 0 = absent */
  forage?: number;
  /** grossissement du point du voyageur (1 = 0,8 de haut ; 1,8 conseillé en vue entière) */
  echellePoint?: number;
  /** halo bleuté autour de la maquette (défaut true) */
  halo?: boolean;
  position?: V3;
  echelle?: number;
};

const Tour: React.FC<{ u: number; f: number }> = ({ u, f }) => {
  const [sx, sy] = pop(u / 0.4);
  if (sx <= 0) return null;
  const fond = clamp((u - 0.35) / 0.65);
  const bat = Math.sin(f * 0.9) * 0.02 * (fond > 0 && fond < 1 ? 1 : 0);
  return (
    <group position={P_FORAGE} rotation={[0, 0, -A_F]}>
      {/* le trou : une égratignure dans la croûte, sur la tranche */}
      <mesh geometry={cubeUnite()} material={matPure('#2a120c')} position={[0, -0.22 * fond, 0.04]} scale={[0.13, 0.44 * fond + 0.001, 0.08]} />
      <mesh geometry={cubeUnite()} material={matPure('#ffe9b0', 1.4)} position={[0, -0.44 * fond, 0.06]} scale={[0.19, 0.07, 0.1]} />
      <group position={[0, 0, -0.22]} scale={[sx * 1.5, sy * 1.5, sx * 1.5]}>
        <BlocC at={[0, 0.04, 0]} size={[0.5, 0.08, 0.4]} c="#6b6f78" />
        <BlocC at={[-0.15, 0.3, 0]} size={[0.06, 0.5, 0.06]} c="#e8452c" rot={[0, 0, -12]} />
        <BlocC at={[0.15, 0.3, 0]} size={[0.06, 0.5, 0.06]} c="#e8452c" rot={[0, 0, 12]} />
        <BlocC at={[0, 0.22, 0]} size={[0.3, 0.05, 0.07]} c="#f4f0e4" />
        <BlocC at={[0, 0.4, 0]} size={[0.2, 0.05, 0.07]} c="#f4f0e4" />
        <BlocC at={[0, 0.58, 0]} size={[0.16, 0.1, 0.14]} c="#ffd23f" />
        {/* la tige qui pilonne */}
        <BlocC at={[0, 0.26 + bat, 0.02]} size={[0.04, 0.56, 0.04]} c="#30343c" />
        <BlocC at={[0.03, 0.74, 0]} size={[0.03, 0.22, 0.03]} c="#30343c" />
        <BlocC at={[0.1, 0.8 + 0.01 * Math.sin(f * 0.4), 0]} size={[0.14, 0.09, 0.02]} c="#ff4d2e" />
      </group>
    </group>
  );
};

const Bonhomme: React.FC<{ t: number; f: number; e: number }> = ({ t, f, e }) => {
  const p = pointVoyageur(t);
  const onde = (f % 26) / 26, r = 0.5 + onde * 0.9, ep = 0.09 * (1 - onde);
  const bras = 28 * Math.sin(f * 0.5);
  return (
    <group position={p} scale={e}>
      {[[0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b], k) => (
        <mesh key={k} geometry={cubeUnite()} material={matPure('#3a1408')} position={[a * r, b * r, -0.12]} scale={a ? [ep, 2 * r + ep, 0.04] : [2 * r + ep, ep, 0.04]} />
      ))}
      {/* liseré sombre derrière, pour se détacher des couches claires */}
      <mesh geometry={cubeUnite()} material={matPure('#3a1408')} position={[0, 0, -0.06]} scale={[0.66, 1.06, 0.06]} />
      <mesh geometry={cubeUnite()} material={matPure('#ff7a1a', 1.15)} position={[0, -0.02, 0]} scale={[0.34, 0.36, 0.2]} />
      <mesh geometry={cubeUnite()} material={matPure('#ffffff', 1.2)} position={[0, 0.28, 0]} scale={[0.3, 0.26, 0.24]} />
      <mesh geometry={cubeUnite()} material={matPure('#2a3a5c')} position={[0, 0.26, 0.1]} scale={[0.22, 0.09, 0.08]} />
      <G at={[-0.2, 0.12, 0]} rot={[0, 0, -40 + bras]}><mesh geometry={cubeUnite()} material={matPure('#ff7a1a', 1.15)} position={[0, -0.12, 0]} scale={[0.1, 0.26, 0.14]} /></G>
      <G at={[0.2, 0.12, 0]} rot={[0, 0, 40 + bras]}><mesh geometry={cubeUnite()} material={matPure('#ff7a1a', 1.15)} position={[0, -0.12, 0]} scale={[0.1, 0.26, 0.14]} /></G>
      <mesh geometry={cubeUnite()} material={matPure('#d95a10')} position={[-0.09, -0.31, 0]} scale={[0.13, 0.22, 0.16]} />
      <mesh geometry={cubeUnite()} material={matPure('#d95a10')} position={[0.09, -0.31, 0]} scale={[0.13, 0.22, 0.16]} />
    </group>
  );
};

export const TerreCoupe: React.FC<PropsTerreCoupe> = ({ f, trace = 1, t, pulse = 0.6, forage = 0, echellePoint = 1, halo = true, position = [0, 0, 0], echelle = 1 }) => {
  const [croute, manteau, noyau, graine] = maillages();
  const chauds = matsChauds();
  const bat = 0.5 + 0.5 * Math.sin(f * 0.21), k = clamp(pulse) * bat;
  chauds[0].color.setScalar(0.98 + 0.03 * k);
  chauds[1].color.setScalar(1.06 + 0.1 * k);
  chauds[2].color.setScalar(1.12 + 0.5 * k);
  const tr = clamp(trace), L = 2 * COUPE.rayon * tr, w = COUPE.largeurTunnel;
  const s = 1 / K;
  return (
    <group position={position} scale={echelle}>
      {halo ? <Halo at={[0, 0, 0]} taille={31.5} couleur="#4f8fff" opacite={0.6} anneau fond /> : null}
      <group scale={s}>
        <mesh geometry={croute} material={materiauxCouleur().opaque} receiveShadow />
        <mesh geometry={manteau} material={chauds[0]} />
        <mesh geometry={noyau} material={chauds[1]} />
        <mesh geometry={graine} material={chauds[2]} />
      </group>
      {/* la graine rayonne */}
      <Halo at={[0, 0, 0.5]} taille={8.5 + 2.6 * k} couleur="#ffe2a0" opacite={0.4} />
      <Halo at={[0, 0, 0.45]} taille={15 + 3 * k} couleur="#ffb040" opacite={0.15} />
      {/* le tunnel : un conduit sombre bordé de clair, qui descend */}
      {tr > 0 ? (
        <>
          <mesh geometry={cubeUnite()} material={matPure('#2a120c')} position={[0, COUPE.rayon - L / 2, 0.05]} scale={[w, L, 0.1]} />
          {[-1, 1].map((c) => (
            <mesh key={c} geometry={cubeUnite()} material={matPure('#fff3cc', 1.25)} position={[c * (w / 2 + 0.05), COUPE.rayon - L / 2, 0.07]} scale={[0.1, L, 0.14]} />
          ))}
          {tr < 1 ? (
            <>
              <mesh geometry={cubeUnite()} material={matPure('#fff8dc', 1.7)} position={[0, COUPE.rayon - L, 0.12]} scale={[0.85, 0.3, 0.24]} rotation={[0, 0, f * 0.3]} />
              <Halo at={[0, COUPE.rayon - L, 0.6]} taille={3.4} couleur="#fff0c0" opacite={0.7} />
            </>
          ) : null}
        </>
      ) : null}
      {forage > 0 ? <Tour u={clamp(forage)} f={f} /> : null}
      {t !== undefined ? <Bonhomme t={t} f={f} e={echellePoint} /> : null}
    </group>
  );
};
