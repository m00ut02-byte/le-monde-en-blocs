import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Look } from '../../kit/Stage';
import { Cam, dist, V3 } from '../../kit/camera';
import { brumeDesert, soleil } from '../../kit/saisons';
import { matiereArizona } from '../../pont/decors/arizona/mailleur';
import {
  BATARDEAU,
  BOUCHES,
  CABLE,
  bordRampe,
  CANYON,
  faceFalaise,
  getBatardeau,
  getBouches,
  getChantierRebords,
  getReliefS04,
  getTerrainCanyon,
  hauteurCanyon,
  SORTIES,
  yCable,
} from './canyon/terrain';
import { EauCanyon, hauteurBatardeau, niveauChantier, niveauLac } from './canyon/eau';
import { BarrageEnsemble, PropsBarrage } from './BarrageEnsemble';
import { BARRAGE, epaisseur, hauteurFinie, zAmont, zAval, hauteurColonne, colonneDe } from './canyon/barrage';
import { Benne, BENNE, crochetBenne, yBenne } from './canyon/Benne';

// LE BLACK CANYON (vidéo 10) : falaises de roche volcanique brun sombre à rouille (250 m), fleuve brun-rouge qui
// gronde, 4 bouches de tunnels, batardeau, câble porteur et ses tours, cabanes sur les rebords, lac en amont.
// Le barrage d'ensemble s'y pose par la prop `barrage` (props de BarrageEnsemble).

export type PropsCanyon = {
  /** image GLOBALE (eau, écume, braises, étincelles) */
  f?: number;
  /** 0 → 1 : le batardeau monte (0 → 0,4), l'eau s'engouffre dans les tunnels, le lit du chantier se vide (0,35 → 0,85), flaques */
  assechement?: number;
  /** 0 → 1 : niveau du lac en amont du barrage (y de 5 à 205) ; le fleuve en amont disparaît dessous */
  lac?: number;
  /** props du barrage d'ensemble, ou false (défaut) : pas de barrage */
  barrage?: PropsBarrage | false;
  /** câble porteur et ses tours (défaut true) */
  cable?: boolean;
  /** cabanes et tas sur les rebords (défaut true) */
  chantier?: boolean;
  /** écume du fleuve (défaut true) */
  ecume?: boolean;
  /** bouches des tunnels et batardeau (défaut true) */
  tunnels?: boolean;
};

let geoCable: THREE.BufferGeometry | null = null;
function getCable(): THREE.BufferGeometry {
  if (geoCable) return geoCable;
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 40; k++) {
    const x = CABLE.xTours[0] + ((CABLE.xTours[1] - CABLE.xTours[0]) * k) / 40;
    pts.push(new THREE.Vector3(x, yCable(x), 0));
  }
  geoCable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.45, 5, false);
  return geoCable;
}

export const Canyon: React.FC<PropsCanyon> = ({ f = 0, assechement = 0, lac = 0, barrage = false, cable = true, chantier = true, ecume = true, tunnels = true }) => {
  const matCable = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2b2826', roughness: 0.5, metalness: 0.3 }), []);
  const matTrou = useMemo(() => new THREE.MeshBasicMaterial({ color: '#070505' }), []);
  const hb = hauteurBatardeau(assechement);
  const B = getBouches();
  return (
    <group>
      <mesh geometry={getTerrainCanyon()} material={matiereArizona()} castShadow receiveShadow />
      <mesh geometry={getReliefS04()} material={matiereArizona()} castShadow receiveShadow />
      {tunnels ? (
        <>
          <mesh geometry={B.cadre} material={matiereArizona()} castShadow receiveShadow />
          <mesh geometry={B.trou} material={matTrou} />
          {hb > 0.3 && lac < 0.05 ? <mesh geometry={getBatardeau()} material={matiereArizona()} position={[0, hb - BATARDEAU.hauteur, 0]} castShadow receiveShadow /> : null}
        </>
      ) : null}
      {chantier ? <mesh geometry={getChantierRebords()} material={matiereArizona()} castShadow receiveShadow /> : null}
      {cable ? (
        <>
          <mesh geometry={getCable()} material={matCable} position={[0, 0, CABLE.z]} castShadow />
          <mesh geometry={getCable()} material={matCable} position={[0, 0, CABLE.z + 9]} castShadow />
        </>
      ) : null}
      <EauCanyon f={f} assechement={assechement} lac={lac} ecume={ecume} />
      {barrage ? <BarrageEnsemble f={f} {...barrage} /> : null}
    </group>
  );
};

// ——— looks ———
/** Midi brûlant : soleil haut et blanc au sud-sud-est, ciel bleu profond, brume de chaleur ocre, fleuve brun-rouge. */
export const LOOK_CANYON_CHALEUR: Look = {
  sunDir: soleil(32, 56),
  sunColor: '#fff3e2',
  sunIntensity: 4.3,
  skyLight: '#cdd8ec',
  groundLight: '#b88a64',
  hemiIntensity: 0.4,
  horizon: '#c9d6e6',
  zenith: '#1b4fbf',
  fog: '#e6cfa8',
  fogNear: 200,
  fogFar: 2600,
  brumeCiel: 0.07,
  exposure: 0.74,
  bloom: 0.24,
  vignette: 0.36,
  saturation: 0.12,
  contrast: 0.17,
  eau: {
    peu: '#6e4632',
    profond: '#3a1f14',
    profondeur: 2.2,
    alphaPeu: 0.92,
    alphaProfond: 0.98,
    reflet: 0.42,
    refletTeinte: '#9fb4ca',
    refletNeutre: 0.35,
    lisiere: '#2a1810',
    rive: 0.55,
    ecume: '#e2d3bc',
    ecumeForce: 1,
    ecumeLargeur: 3.5,
    vagues: 1.6,
    scintille: 0.9,
    vitesse: 1.8,
    pixel: 3,
  },
};

/** Couchant doré : soleil bas à l'ouest-sud-ouest (façade aval rasée, falaise est dorée), ciel bleu profond, lac bleu. */
export const LOOK_CANYON_COUCHANT: Look = {
  sunDir: soleil(-58, 13),
  sunColor: '#ffc68c',
  sunIntensity: 4.1,
  skyLight: '#bcc6e6',
  groundLight: '#a8805e',
  hemiIntensity: 0.4,
  horizon: '#dccbb2',
  zenith: '#2559c2',
  fog: '#e8b88a',
  fogNear: 200,
  fogFar: 2400,
  brumeCiel: 0.1,
  exposure: 0.84,
  bloom: 0.34,
  vignette: 0.4,
  saturation: 0.12,
  contrast: 0.15,
  eau: {
    peu: '#3f8fa6',
    profond: '#0f3d68',
    profondeur: 6,
    alphaPeu: 0.85,
    alphaProfond: 0.97,
    reflet: 0.45,
    refletTeinte: '#a8c4e2',
    refletNeutre: 0.5,
    lisiere: '#2a2024',
    rive: 0.4,
    ecume: '#f4efe6',
    ecumeForce: 0.6,
    ecumeLargeur: 2.5,
    vagues: 1,
    scintille: 1.2,
    pixel: 2,
  },
};

// ——— repères ———
const rebordOuestS02 = faceFalaise(249, 300, -1);
const S04 = CANYON.zoneS04;
/** baudriers des 3 acrobates de S04, à 0,5 m de la paroi (la paroi a des contreforts : x lu sur le relief) */
const ACROBATES: V3[] = ([[150, 204], [140, 192], [157, 217]] as const).map(([y, z]) => [faceFalaise(y, z, -1) + 0.5, y, z] as V3);

// (toutes les caméras basses restent dans le vide du canyon : |x| < demi-largeur à leur hauteur)
const cameras = {
  /** S01 : la vue « carte postale » de l'aval, au-dessus de la crête : arc, canyon, lac derrière (poussée vers s01Fin) */
  s01: { pos: [40, 375, 610], target: [-5, 112, 40], fov: 50 } as Cam,
  s01Fin: { pos: [34, 350, 530], target: [-5, 116, 40], fov: 50 } as Cam,
  /** S02 : au-dessus du milieu du canyon, vers l'amont ; l'ouvrier (minuscule) au bord de la rampe de la falaise ouest, à gauche : le canyon vide et le fleuve qui gronde ; l'ouvrier au bord en bas à gauche */
  s02: { pos: [-20, 300, 420], target: [-12, 0, 120], fov: 50 } as Cam,
  /** S03 : plongée vers l'amont sur les 4 bouches */
  s03: { pos: [0, 210, -20], target: [0, 0, -150], fov: 52 } as Cam,
  /** S04 : contre la falaise ouest à pic, les acrobates au milieu */
  s04: { pos: [S04.x + 26, 172, 252], target: [S04.x, 145, 198], fov: 44 } as Cam,
  /** S05 : au fond, la benne descend et déverse le béton */
  s05: { pos: [13, 8.5, BENNE.z + 22], target: [0, 6.5, BENNE.z], fov: 46 } as Cam,
  /** S05 début : on voit la benne arriver d'en haut */
  s05Haut: { pos: [16, 12, BENNE.z + 26], target: [0, 30, BENNE.z], fov: 50 } as Cam,
  /** S07 : face aval, de face, le barrage entier (monolithe, fissures) */
  s07: { pos: [10, 150, 640], target: [0, 108, 70], fov: 50 } as Cam,
  /** S08 : plus haut, pour lire les hauteurs du damier */
  s08: { pos: [-30, 245, 560], target: [0, 95, 80], fov: 50 } as Cam,
  /** S12 : barrage en verre fumé, tuyaux */
  s12: { pos: [40, 200, 450], target: [0, 100, 90], fov: 50 } as Cam,
  /** S14 : grand recul au-dessus des rebords, lac qui monte derrière */
  s14: { pos: [-40, 390, 640], target: [0, 90, -10], fov: 50 } as Cam,
  /** S16 : le barrage aujourd'hui, contre-plongée depuis le fleuve (poussée vers s16Fin) */
  s16: { pos: [40, 32, 650], target: [-10, 122, 60], fov: 46 } as Cam,
  s16Fin: { pos: [36, 36, 580], target: [-10, 124, 60], fov: 46 } as Cam,
};

const LOOKS = { chaleur: LOOK_CANYON_CHALEUR, couchant: LOOK_CANYON_COUCHANT };

export const REPERES_CANYON = {
  canyon: CANYON,
  barrage: BARRAGE,
  cable: CABLE,
  benne: BENNE,
  bouches: BOUCHES,
  sorties: SORTIES,
  batardeau: BATARDEAU,
  /** fonctions de cotes */
  hauteurCanyon,
  faceFalaise,
  yCable,
  zAmont,
  zAval,
  epaisseur,
  hauteurFinie,
  hauteurColonne,
  colonneDe,
  niveauChantier,
  niveauLac,
  yBenne,
  crochetBenne,
  /** places des ouvriers (pieds au sol, monde) */
  ouvriers: {
    /** S02 : au bord de la rampe de la falaise ouest (le vide à sa droite, vers +X) ; yaw 90° = il regarde le canyon */
    s02: { at: bordRampe(30) as V3, yaw: 90 },
    /** au bord du rebord ouest, face au canyon (autre place possible pour S02, vue de près) */
    rebordOuest: { at: [rebordOuestS02 - 2.5, hauteurCanyon(rebordOuestS02 - 3, 300), 300] as V3, yaw: 90 },
    /** rebords près des tours du câble (silhouettes) */
    rebords: [
      [CABLE.xTours[0] + 14, hauteurCanyon(CABLE.xTours[0] + 14, CABLE.z - 14), CABLE.z - 14],
      [CABLE.xTours[0] + 18, hauteurCanyon(CABLE.xTours[0] + 18, CABLE.z + 20), CABLE.z + 20],
      [CABLE.xTours[1] - 14, hauteurCanyon(CABLE.xTours[1] - 14, CABLE.z - 10), CABLE.z - 10],
      [CABLE.xTours[1] - 20, hauteurCanyon(CABLE.xTours[1] - 20, CABLE.z + 16), CABLE.z + 16],
    ] as V3[],
    /**
     * S04 : falaise ouest à pic (mur vertical x = −105, y 60 → 250, z 150 → 270). `acrobates` = point d'assise du
     * baudrier, à 0,5 m de la paroi ; `crete` = haut de la corde de chacun (rebord) ; ils font face à la paroi : yaw −90°.
     */
    s04: {
      normale: [1, 0, 0] as V3,
      yaw: -90,
      acrobates: ACROBATES,
      cretes: ACROBATES.map(([x, , z]) => [x - 0.8, CANYON.yRebord, z] as V3),
    },
  },
  cameras,
  looks: LOOKS,
  /** look recalé sur la distance du sujet (brume de chaleur dorée sur le lointain) */
  look: (nom: keyof typeof LOOKS, cam: Cam): Look => {
    const d = dist(cam.pos, cam.target);
    return d > 200 ? brumeDesert(LOOKS[nom], d, 0.16, 0.45) : brumeDesert(LOOKS[nom], Math.max(d, 60) * 6, 0.25, 0.4);
  },
  /** ombres conseillées pour une caméra */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter: V3 } => {
    const d = dist(cam.pos, cam.target);
    if (d < 80) return { shadowSize: Math.max(25, d * 1.2), shadowCenter: cam.target };
    return { shadowSize: 300, shadowCenter: [0, 110, 90] };
  },
};

export { BarrageEnsemble, Benne };
export type { PropsBarrage };
