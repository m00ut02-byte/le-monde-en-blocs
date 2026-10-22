import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Cam, dist, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { Lune } from '../../wombat/decors/bush/lumieres';
import { matiereBoue, matiereCubesForet, matiereForet, TEMPS_VENT } from './foret/mailleur';
import { araucaria, cycas, fougereArbo, geometrieCubes, grainesCycas, OptionsAraucaria } from './foret/plantes';
import { CAMP, CAP_PLATEFORME, getTerrainForet, hauteurSol, TREX, Y_EAU, ZONE, zSentier } from './foret/terrain';
import { LOOKS_FORET, LookForet, TEINTE_LOINTAIN, TEINTE_RAIS, VIE } from './foret/lumieres';
import { BrumeBasse, Libellules, Lucioles, Poussiere, Rais } from './foret/vie';
export { Fronde } from './foret/fronde';
export type { PropsFronde } from './foret/fronde';
export type { LookForet } from './foret/lumieres';

// LA FORÊT DU CRÉTACÉ (vidéo 16) : UN seul décor pour toute la vidéo. À poser tel quel dans un <Stage> :
//   const cam = REPERES_FORET.cameras.camp;
//   <Stage cam={cam} look={REPERES_FORET.look('jour', cam)} {...REPERES_FORET.ombres(cam)}><ForetCretace look="jour" /></Stage>
// 1 unité = 1 m, +Y en haut, +X = est, +Z = sud. Le sol de la clairière est à y = 0 (les autres briques posent
// leurs objets 2 cm au-dessus). Clairière du camp en (0, 0, 0) ; rivière au nord (rive à z = −14, eau à y = −0,4) ;
// sentier des troupeaux au sud (z ≈ 14) ; forêt dense jusqu'à l'horizon, volcans bleutés au loin.

const teinteEau = () => 1;

/** met à jour le temps du vent (frondes, palmes, rameaux qui ondulent) */
function useVent(f?: number): number {
  const fr = useCurrentFrame();
  const t = (f ?? fr) / 30;
  TEMPS_VENT.value = t;
  return t;
}

let matVolcans: THREE.MeshBasicMaterial | null = null;
const matiereVolcans = () => (matVolcans ??= new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));

// ——— Pièces exportées seules ———
export type PropsCycas = {
  at: V3;
  /** lacet en degrés */
  yaw?: number;
  /** hauteur totale (défaut 1,8) */
  taille?: number;
  /** 0 → 1 : les graines orange gonflent, sortent du cône et luisent (objet vedette de S10) */
  graines?: number;
  graine?: number;
  f?: number;
};

/** Cycas trapu : tronc écailleux, couronne de palmes rigides, gros cône de graines orange au centre. */
export const Cycas: React.FC<PropsCycas> = ({ at, yaw = 0, taille = 1.8, graines = 0, graine = 1, f }) => {
  const t = useVent(f);
  const geo = cycas(graine, taille);
  const g = useMemo(() => grainesCycas(taille), [taille]);
  const geoG = useMemo(() => geometrieCubes(g.cubes), [g]);
  const matG = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, emissive: new THREE.Color('#c04008') }), []);
  const k = Math.max(0, Math.min(1, graines));
  matG.emissiveIntensity = 0.02 + 0.22 * k * (0.85 + 0.15 * Math.sin(t * 5));
  const s = 1 + 0.32 * k;
  const c = g.centre;
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      <mesh geometry={geo} material={matiereForet()} castShadow receiveShadow />
      <group position={[c[0], c[1] + 0.05 * k * (taille / 1.8), c[2]]} scale={s} rotation={[0, k * 0.3, 0]}>
        <mesh geometry={geoG} material={matG} position={[-c[0], -c[1], -c[2]]} castShadow />
      </group>
    </group>
  );
};

export type PropsAraucaria = { at: V3; yaw?: number; hauteur?: number; graine?: number; detail?: OptionsAraucaria['detail']; f?: number };
/** Araucaria géant : fût droit, branches en étages, rameaux en cordes, cime en dôme. */
export const Araucaria: React.FC<PropsAraucaria> = ({ at, yaw = 0, hauteur = 25, graine = 2, detail = 'pres', f }) => {
  useVent(f);
  return <mesh geometry={araucaria(graine, hauteur, { detail })} material={matiereForet()} position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} castShadow receiveShadow />;
};

export type PropsFougereArbo = { at: V3; yaw?: number; stipe?: number; envergure?: number; graine?: number; f?: number };
/** Fougère arborescente (stipe > 0) ou basse (stipe = 0). */
export const FougereArbo: React.FC<PropsFougereArbo> = ({ at, yaw = 0, stipe = 3.5, envergure = 2.8, graine = 5, f }) => {
  useVent(f);
  return <mesh geometry={fougereArbo(graine, stipe, envergure)} material={matiereForet()} position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} castShadow receiveShadow />;
};

// ——— Le décor complet ———
export type PropsForet = {
  /** lumière du plan (le look se passe aussi au Stage : REPERES_FORET.look(nom, cam)) ; défaut 'jour' */
  look?: LookForet;
  /** 0 → 1 : les fougères des bords du sentier s'écrasent, des frondes couchées apparaissent (passage du troupeau) */
  fougeresEcrasees?: number;
  /** retire les deux grosses branches basses de l'araucaria qui portent la plateforme (la plateforme elle-même est posée par la brique camp) */
  sansPlateforme?: boolean;
  /** 0 → 1 : les graines du cycas vedette ressortent (S10) */
  grainesCycas?: number;
  /** retire le cycas vedette (si le chapitre pose son propre <Cycas>) */
  sansCycas?: boolean;
  /** rais de lumière, poussière, libellules, lucioles, brume basse (défaut true) */
  vie?: boolean;
  /** Retire les libellules (elles peuvent frôler une caméra proche et se lire comme un carré noir). */
  sansLibellules?: boolean;
  /** image (défaut : image courante) */
  f?: number;
};

export const ForetCretace: React.FC<PropsForet> = ({ look = 'jour', fougeresEcrasees = 0, sansPlateforme = false, grainesCycas: gc = 0, sansCycas = false, vie = true, sansLibellules = false, f }) => {
  const t = useVent(f);
  const T = getTerrainForet();
  const mat = matiereForet();
  const cubes = matiereCubesForet();
  const vol = matiereVolcans();
  vol.color.set(TEINTE_LOINTAIN[look]);
  const L = LOOKS_FORET[look];
  const V = VIE[look];
  const e = Math.max(0, Math.min(1, fougeresEcrasees));
  const dirRais: V3 = look === 'nuit' ? [-0.15, 0.95, -0.28] : (L.sunDir as V3);
  return (
    <group>
      <mesh geometry={T.sol} material={mat} receiveShadow />
      <mesh geometry={T.boue} material={matiereBoue()} receiveShadow />
      <mesh geometry={T.vegetation} material={mat} castShadow receiveShadow />
      <mesh geometry={T.couvert} material={cubes} castShadow receiveShadow />
      <mesh geometry={T.bordSentier} material={mat} castShadow receiveShadow scale={[1, 1 - 0.78 * e, 1]} />
      {e > 0.02 ? <mesh geometry={T.ecrasees} material={cubes} receiveShadow scale={[1, Math.min(1, e * 2), 1]} /> : null}
      <mesh geometry={T.lointain} material={cubes} receiveShadow />
      <mesh geometry={T.volcans} material={vol} />
      <VoxelWorld grid={T.eau} position={T.eauPos} tint={teinteEau} />
      <mesh geometry={araucaria(7, 25, { detail: 'vedette', fourche: sansPlateforme ? undefined : { y: 4.3, cap: CAP_PLATEFORME } })} material={mat} position={[CAMP.araucaria[0], -0.06, CAMP.araucaria[2]]} castShadow receiveShadow />
      {sansCycas ? null : <Cycas at={CAMP.cycas} yaw={20} taille={1.8} graines={gc} f={f} />}
      {look === 'nuit' ? <Lune force={0.9} /> : null}
      {vie ? (
        <>
          <Rais dir={dirRais} couleur={TEINTE_RAIS[look]} force={V.rais} t={t} />
          <Poussiere dir={dirRais} couleur={TEINTE_RAIS[look]} force={V.poussiere} t={t} />
          {look !== 'nuit' && !sansLibellules ? <Libellules t={t} /> : null}
          <Lucioles t={t} force={V.lucioles} />
          <BrumeBasse couleur={L.fog} force={V.brume} t={t} />
        </>
      ) : null}
    </group>
  );
};

// ——— Repères ———
const v = (x: number, y: number, z: number): V3 => [x, y, z];
const ux = Math.sin(CAP_PLATEFORME), uz = Math.cos(CAP_PLATEFORME);
const PLATEFORME = v(CAMP.araucaria[0] + ux * 1.5, 4.5, CAMP.araucaria[2] + uz * 1.5);

export const REPERES_FORET = {
  /** clairière du camp : centre au sol (arrivée du voyageur), rayon ≈ 7 m de mousses, litière, prêles, petites fougères */
  centre: v(0, 0, 0),
  rayonClairiere: 7,
  /** feu du camp (posé par la brique camp), au sol */
  feu: CAMP.feu,
  /** cycas vedette (pied) ; cône de graines à ≈ 0,78 m de haut */
  cycas: CAMP.cycas,
  cycasCone: v(CAMP.cycas[0], 0.78, CAMP.cycas[2]),
  /** grand araucaria (pied), 25 m */
  araucaria: CAMP.araucaria,
  /** plateforme (brique camp) : centre du plancher à y = 4,5, côté clairière ; `cap` = lacet (degrés) de l'arbre vers la clairière ; les deux branches porteuses ont leur dessus à ≈ 4,42 */
  plateforme: { centre: PLATEFORME, y: 4.5, cap: (CAP_PLATEFORME * 180) / Math.PI, taille: [2.5, 2] as [number, number], piedEchelle: v(CAMP.araucaria[0] + ux * 2.6, 0, CAMP.araucaria[2] + uz * 2.6) },
  /** cachette de S02 : pied du voyageur accroupi sous la grande fougère arborescente (frondes au-dessus de lui) */
  cachette: CAMP.cachette,
  /** rivière : eau à y = −0,4 ; boue haute (y = 0) de z = −11 à −12,4, boue à y = −0,25 jusqu'au bord (z = −14) */
  riviere: { yEau: Y_EAU, rive: -14, riveFace: -30, genoux: v(0.3, -0.25, -13.4), main: v(0.3, -0.4, -14.3), crocodile: v(0.3, Y_EAU, -15.2) },
  /** sentier des troupeaux : axe z(x) ≈ 14 (ondule de ±0,45), sol à y = 0, de x = −60 à 60, sens de marche +X */
  sentier: { z: zSentier, y: 0, x0: -60, x1: 60, largeur: 2.9 },
  /** place conseillée du T-rex de S12 : derrière la haie de fougères arborescentes entre le camp et la rivière */
  trex: TREX,
  hauteurSol: (x: number, z: number) => hauteurSol(x, z),
  zoneDetail: ZONE,
  looks: LOOKS_FORET,
  /** look d'un plan ; brume reculée pour les grands reculs */
  look: (nom: LookForet, cam?: Cam): Look => {
    const l = LOOKS_FORET[nom];
    if (!cam) return l;
    const d = dist(cam.pos, cam.target);
    return d < 12 ? l : { ...l, fogNear: l.fogNear + (d - 12) * 0.5, fogFar: l.fogFar + (d - 12) * 4 };
  },
  /** props d'ombres du Stage adaptées à la caméra */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter: V3 } => {
    const d = dist(cam.pos, cam.target);
    if (d < 4) return { shadowSize: 7, shadowCenter: cam.target };
    if (d < 14) return { shadowSize: Math.max(12, d * 1.6), shadowCenter: [cam.target[0], 0, cam.target[2]] };
    return { shadowSize: Math.min(60, d * 1.8), shadowCenter: [cam.target[0], 0, cam.target[2]] };
  },
  cameras: {
    /** plan large de la clairière vers le nord : araucaria à droite, fougères arborescentes en cadre, cimes en haut */
    clairiere: { pos: [-1.6, 1.7, 9.6], target: [2.6, 3.2, -4], fov: 54 } as Cam,
    /** S02 : sous la grande fronde de la cachette, à hauteur d'homme accroupi */
    sousFronde: { pos: [-3.2, 0.85, 7.4], target: [-5.1, 1.0, 3.4], fov: 50 } as Cam,
    /** S04-S05 : la berge et la rivière, le voyageur agenouillé au bord (genoux), le crocodile sort à z ≈ −15 */
    berge: { pos: [3.3, 1.45, -9.6], target: [0.3, 0.1, -15.6], fov: 48 } as Cam,
    /** S06, S08, S11 : le camp (feu, cycas à gauche, pied de l'araucaria) */
    camp: { pos: [4.6, 1.6, 6.4], target: [-0.4, 0.75, 0.6], fov: 46 } as Cam,
    /** S07 : l'araucaria vu d'en bas, la plateforme à 4,5 m */
    arbre: { pos: [-0.6, 1.5, 6.5], target: [4.2, 6.2, -2.4], fov: 56 } as Cam,
    /** S07 : depuis la plateforme, le sentier des troupeaux en contrebas */
    sentier: { pos: [3.1, 6.4, -3.5], target: [0.8, 0.4, 13.6], fov: 50 } as Cam,
    /** S09 (matin) : au ras du sol, mousses, prêles, fougères basses, aucune herbe */
    solRasant: { pos: [-1.0, 0.32, 5.4], target: [-2.0, 0.42, 1.2], fov: 44, focus: 3, bokeh: 1.5 } as Cam,
    /** S10 : le cœur du cycas vedette, graines orange */
    cycas: { pos: [-2.05, 2.05, 3.35], target: [-3, 0.78, 2.0], fov: 44 } as Cam,
    /** S12 : grand recul, le voyageur petit au camp, la haie de fougères derrière lui (le T-rex s'y dresse) */
    recul: { pos: [2.4, 2.3, 11.8], target: [-1.2, 3.4, -6.5], fov: 52 } as Cam,
  },
};

export type NomCameraForet = keyof typeof REPERES_FORET.cameras;
