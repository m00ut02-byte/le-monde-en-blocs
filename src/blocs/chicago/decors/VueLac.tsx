import React from 'react';
import * as THREE from 'three';
import { Cam, mixCam, V3 } from '../../kit/camera';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { B } from '../../kit/voxel';
import { E } from '../../../anim/motion';
import { memo } from '../../parachute/decors/interieurs/outils';
import { BRUME_BASSE, matierePave, Matiere } from '../../pont/decors/londres/paves';
import { Bancs } from '../../pont/decors/londres/brume';
import { Fumee, Mouette } from '../../pont/decors/londres/vivant';
import { GX0, GZ0, HOTEL_VUE, matBoisBrume, matLueur, matUniBrume, PONTON, POS_GRILLE, rive, RIVIERE, RUE_TRAVERS, SOL, texVoile, VILLE } from './lac/ville';
import { DrapeauHotel, Roseaux, Touffe, Voilier } from './lac/vivant';
import { REPERES_COUPE } from './CoupeRue';

// S02 « La ville est bâtie sur un marais, au ras du lac. » — Chicago 1860 vue du lac Michigan.
// Ville basse de bois et de brique, l'hôtel (6 étages) au centre ; la rue en travers file droit dans l'eau,
// flaques dans les rues, frange de marais et roseaux, rivière avec une goélette, brume sur le lac.
// Usage :
//   const cam = REPERES_LAC.cameras.s02(u);              // u de 0 à 1 sur la durée du plan (grue lente)
//   <Stage width={1080} height={1920} cam={cam} look={LOOK_LAC} frame={f} {...REPERES_LAC.ombresS02}>
//     <VueLac f={f} />
//   </Stage>

/** ciel gris-bleu, soleil voilé venu de l'ouest-sud-ouest, lac gris-vert qui reflète le ciel */
export const LOOK_LAC: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(-58, 26),
  sunColor: '#f2e8d6',
  sunIntensity: 2.1,
  skyLight: '#b4c4d8',
  groundLight: '#6e6757',
  hemiIntensity: 0.95,
  horizon: '#cfd6dc',
  zenith: '#6a87aa',
  fog: '#c3ccd3',
  fogNear: 40,
  fogFar: 360,
  brumeCiel: 0.08,
  exposure: 0.95,
  bloom: 0.24,
  vignette: 0.4,
  saturation: 0.04,
  contrast: 0.1,
  neige: 0,
  glace: 0,
  etoiles: 0,
  feuillage: 0,
  eau: {
    peu: '#71877f',
    profond: '#3d5866',
    profondeur: 1.6,
    alphaPeu: 0.8,
    alphaProfond: 0.93,
    reflet: 0.44,
    refletTeinte: '#cdd6de',
    refletNeutre: 0.55,
    lisiere: '#4a4a3c',
    rive: 0.55,
    ecume: '#e6ebe6',
    ecumeForce: 0.55,
    ecumeLargeur: 0.6,
    vagues: 0.75,
    scintille: 0.35,
    vitesse: 0.8,
    pixel: 16,
  },
};

// ——— Caméras ———
const S02_DEBUT: Cam = { pos: [58, 3.2, 26], target: [-12, 3.6, -14], fov: 50 };
const S02_FIN: Cam = { pos: [56, 11.5, 30], target: [-12, -1.2, -14], fov: 50 };
/** grue lente (3,6 s conseillées) : u de 0 (au ras de l'eau, roseaux devant) à 1 (on découvre la ville à plat sur l'eau) */
const cameraS02 = (u: number): Cam => mixCam(S02_DEBUT, S02_FIN, E.inOut(Math.max(0, Math.min(1, u))));

export const REPERES_LAC = {
  /** niveaux de la vue du lac : rues à y = 0, eau à −0,125 */
  vue: {
    yRue: 0,
    yEau: -0.125,
    rive,
    riviere: RIVIERE,
    rueTravers: RUE_TRAVERS,
    hotel: { ...HOTEL_VUE, sommet: [-19, 19, -24] as V3, drapeau: [-19, 25.1, -24.42] as V3 },
    /** là où la rue en travers entre dans l'eau (ce que Mondo regarde) */
    rueDansLEau: [17.5, 0, 1.5] as V3,
    /** la goélette à l'image globale 0 : elle dérive vers le lac de 0,5 m/s (z borné à [−10, 10]) */
    voilier: [-2, 0, -4] as V3,
    ponton: PONTON,
  },
  cameras: {
    s02Debut: S02_DEBUT,
    s02Fin: S02_FIN,
    s02: cameraS02,
    s05: REPERES_COUPE.cameras.s05,
    s05Serre: REPERES_COUPE.cameras.s05Serre,
  },
  /** S02 : Mondo surgit du bas du cadre (`G.surgir({ bord: 'bas' })`), à gauche, hors de la bande des sous-titres, et regarde l'eau au ras de la rue */
  mondoS02: { ecran: { x: 290, y: 1030, largeur: 230 }, bord: 'bas' as const, regard: [17.5, 0, 1.5] as V3 },
  /** S05 : voir REPERES_COUPE.mondo */
  mondoS05: REPERES_COUPE.mondo,
  ombresS02: { shadowSize: 110, shadowCenter: [0, 0, -12] as V3 },
  ombresS05: REPERES_COUPE.ombres,
  coupe: REPERES_COUPE,
};

// ——— Voiles de brume ———
// plans tournés vers la caméra de S02 (axe de visée ≈ (−0,862 ; −0,507)), posés à la distance d
const AXE = { x: -0.862, z: -0.507, lacet: Math.atan2(0.862, 0.507) };
const VOILES = ([
  { d: 44, h: 2.2, a: 0.26, v: 0.00035 },
  { d: 72, h: 6, a: 0.32, v: -0.0003 },
  { d: 105, h: 10, a: 0.4, v: 0.00025 },
  { d: 150, h: 17, a: 0.48, v: -0.0002 },
  { d: 220, h: 26, a: 0.55, v: 0.00018 },
] as { d: number; h: number; a: number; v: number }[]).map((w) => ({ ...w, l: w.d * 0.75 + 40, x: 57 + AXE.x * w.d, z: 28 + AXE.z * w.d }));
const matsVoiles = memo(() =>
  VOILES.map((v) => {
    const t = texVoile().clone();
    t.needsUpdate = true;
    t.repeat.set(v.l / 70, 1);
    return new THREE.MeshBasicMaterial({ map: t, color: '#dfe5ea', transparent: true, depthWrite: false, fog: false, opacity: v.a });
  }),
);
const geoPlan = new THREE.PlaneGeometry(1, 1);
geoPlan.translate(0, 0.5, 0);

// ——— Prairie au-delà de la grille ———
const matPrairie = new THREE.MeshStandardMaterial({ color: '#77735a', roughness: 1 });
const geoPrairie = new THREE.PlaneGeometry(3200, 1400);
const geoPrairieOuest = new THREE.PlaneGeometry(1500, 120);

// ——— Touffes de roseaux posées sur les îlots du marais (devant la caméra) ———
const ROSEAUX = memo((): Touffe[] => {
  const g = SOL();
  const out: Touffe[] = [];
  for (let gz = 0; gz < g.sz; gz++)
    for (let gx = 0; gx < g.sx; gx++) {
      const x = gx + GX0, z = gz + GZ0;
      if (z < -2 || z > 44 || x < 10 || x > 64) continue;
      const h = hash2(gx, gz, 711);
      const ilot = g.get(gx, 4, gz) === B.grass || g.get(gx, 4, gz) === B.wetMud;
      const roseauBloc = g.get(gx, 4, gz) === B.reeds || g.get(gx, 5, gz) === B.reeds;
      const enRue = x >= RUE_TRAVERS.x0 - 1 && x < RUE_TRAVERS.x1 + 1 && z < 9;
      if (enRue || Math.hypot(x - 57, z - 28) < 13) continue;
      if ((ilot && h > 0.55 && z > rive(x + 0.5) + 0.5) || (roseauBloc && h > 0.82))
        out.push({ at: [x + 0.5 + (hash2(gx, gz, 712) - 0.5) * 0.6, roseauBloc && g.get(gx, 5, gz) === B.reeds ? 1 : 0, z + 0.5], v: Math.floor(hash2(gx, gz, 713) * 3), taille: 0.9 + h * 0.6, ph: hash2(gx, gz, 714) * 6.28 });
    }
  return out;
});

const MATIERES: Matiere[] = ['brique', 'briqueFen', 'rouge', 'rougeFen', 'pierre', 'ardoise', 'uni'];
const teinteSol = (x: number, _y: number, z: number) => 0.86 + 0.18 * hash2(Math.floor(x / 3), Math.floor(z / 3), 721);

export type PropsVueLac = {
  /** image GLOBALE (eau, voilier, roseaux, fumées, mouettes, dérive de la brume) */
  f: number;
  /** 0 → 1,5 : voiles de brume et brume basse sur la ville (défaut 1) */
  brume?: number;
  voilier?: boolean;
  mouettes?: boolean;
  fumees?: boolean;
  roseaux?: boolean;
  nuages?: boolean;
};

export const VueLac: React.FC<PropsVueLac> = ({ f, brume = 1, voilier = true, mouettes = true, fumees = true, roseaux = true, nuages = true }) => {
  const v = VILLE();
  // brume basse de Londres réglée pour un lac : nappe basse, qui commence à 30 m
  BRUME_BASSE.uBrumeD.value = 0.006 * brume;
  BRUME_BASSE.uBrumeH.value = 7;
  BRUME_BASSE.uBrumeN.value = 30;
  matsVoiles().forEach((m, i) => {
    m.opacity = Math.min(1, VOILES[i].a * brume);
    if (m.map) m.map.offset.x = (((f * VOILES[i].v) % 1) + 1) % 1;
  });
  const xVoilier = REPERES_LAC.vue.voilier;
  return (
    <group>
      <VoxelWorld grid={SOL()} position={POS_GRILLE} tint={teinteSol} />
      <mesh geometry={geoPrairie} material={matPrairie} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, GZ0 - 700]} receiveShadow />
      <mesh geometry={geoPrairieOuest} material={matPrairie} rotation={[-Math.PI / 2, 0, 0]} position={[GX0 - 750, -0.02, GZ0 + 60]} receiveShadow />
      {MATIERES.map((m) => (v.paves[m] ? <mesh key={m} geometry={v.paves[m]} material={matierePave(m)} castShadow receiveShadow /> : null))}
      {v.bois.bois.getAttribute('position').count > 0 ? <mesh geometry={v.bois.bois} material={matBoisBrume()} castShadow receiveShadow /> : null}
      {v.bois.uni.getAttribute('position').count > 0 ? <mesh geometry={v.bois.uni} material={matUniBrume()} castShadow receiveShadow /> : null}
      <mesh geometry={v.lum.uni} material={matLueur()} />
      <DrapeauHotel at={REPERES_LAC.vue.hotel.drapeau} f={f} />
      {voilier ? <Voilier at={[xVoilier[0], -0.05, Math.max(-10, Math.min(10, xVoilier[2] + (f / 30) * 0.5))]} lacet={-4} f={f} /> : null}
      {roseaux ? <Roseaux liste={ROSEAUX()} f={f} /> : null}
      {fumees ? v.fumees.filter((p) => p[2] > -70 && p[0] > -60).slice(0, 8).map((p, i) => <Fumee key={i} at={p} f={f + i * 37} taille={0.28} n={6} portee={12} graine={i} />) : null}
      {mouettes
        ? [0, 1, 2].map((i) => {
            const a = i * 2.1 + f * (0.012 + i * 0.003) * (i % 2 ? -1 : 1);
            const r = 8 + i * 3;
            const at: V3 = [18 + Math.cos(a) * r, 8 + i * 1.6 + Math.sin(f * 0.05 + i) * 0.6, 4 + Math.sin(a) * r * 0.5];
            const sens = i % 2 ? -1 : 1;
            const lacet = (Math.atan2(-Math.sin(a) * sens, Math.cos(a) * 0.5 * sens) * 180) / Math.PI;
            return <Mouette key={i} at={at} lacet={lacet} battement={10 + Math.sin(f * 0.55 + i * 2) * 30 * (0.3 + 0.7 * Math.max(0, Math.sin(f * 0.03 + i)))} roulis={-sens * 12} taille={1.3} />;
          })
        : null}
      {VOILES.map((w, i) => (
        <mesh key={i} geometry={geoPlan} material={matsVoiles()[i]} position={[w.x, -0.2, w.z]} rotation={[0, AXE.lacet, 0]} scale={[w.l, w.h, 1]} renderOrder={5} />
      ))}
      {nuages ? <Bancs azimut={-120} opacite={0.6} /> : null}
    </group>
  );
};
