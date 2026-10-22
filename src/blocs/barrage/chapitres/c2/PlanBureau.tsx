import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, mixCam, shake, V3 } from '../../../kit/camera';
import { E, kf, noise, wobble } from '../../../../anim/motion';
import { Humain, ActionHumain, POINTE_COUPS, SURPRIS_SAUT } from '../../../persos/Humain';
import { Bureau2007, BUREAU, LOOK_BUREAU, OMBRES_BUREAU } from '../../decors/Bureau2007';
import { ecranDe, ECRAN_H, ECRAN_W } from '../../decors/ecranTerre';
import { tex } from '../../decors/matieres';
import { SAT } from '../../decors/satellite';
import { TamponDate, TAMPON_CHUTE } from '../../habillage/ui';
import { H, W } from '../../timing';
import {
  COUPE_EPAULE,
  COUPE_POINTE,
  COUPE_VISAGE,
  ELLIPSE_DEBUT,
  MOT_2007,
  MOT_EARTH,
  POINTE_DEBUT,
  S05_DEBUT,
  S05_FIN,
  SCRUTE_DEBUT,
  TAMPON_FIN,
  SURPRIS_DEBUT,
  ZOOM_DEBUT,
  ZOOM_FIN,
} from './minutage';

// S05 — « En 2007, un chercheur le repère… sur Google Earth. »
// Une seule <Stage> (le bureau n'est pas remonté entre les plans) ; quatre cadres coupés franchement :
//   large  : la pièce de nuit, il tape (tampon « 2007 » sur le mot) ;
//   écran  : vue subjective, le globe virtuel zoome jusqu'au barrage ;
//   visage : contrechamp, la caméra À LA PLACE de l'écran : son visage plein cadre, éclairé par l'écran ;
//            il plisse les yeux et se penche vers nous (IL SCRUTE)… puis bondit en arrière (IL SURSAUTE, sur « sur ») ;
//   duo    : lui ET l'écran dans le même cadre : il plante son doigt sur l'image satellite (IL MONTRE L'ÉCRAN, sur « Earth »).
//
// Trucages de plateau (comme au cinéma, invisibles d'un plan à l'autre) :
//   – visage : le moniteur est escamoté (la caméra est à sa place), la chaise à roulettes est reculée de
//     RECUL_VISAGE (sinon son visage est à 27 cm de la dalle : aucun objectif ne passe), un fond de pièce
//     (étagère de livres, applique) habille le haut du cadre ;
//   – duo : le moniteur pivote de BETA_DUO vers la caméra et la chaise de PIVOT_DUO (on voit à la fois
//     l'image satellite et son visage), la lampe de bureau, qui bouche ce cadre, est escamotée (sa lumière reste).

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const prog = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const RAD = Math.PI / 180;

// ——— Le chercheur, recalé sur le décor ———
// Humain.tsx a son propre gabarit (mains à 0,86 et 0,4 devant lui, écran conseillé à 0,85) et une tête de 0,64 :
// dans ce décor (moniteur de 0,64 de large) on le réduit à 0,85 et on le place pour que ses mains tombent
// sur le clavier de Bureau2007 (−0,1 ; 0,87 ; −1,07). Son bassin arrive alors à 0,58 (assise du décor : 0,55)
// et la chaise du décor est glissée sous lui (voir BureauTruque).
export const CHERCHEUR_TAILLE = 0.85;
export const CHERCHEUR_AT: V3 = [BUREAU.clavier[0], 0.87 + 0.1 - 0.86 * CHERCHEUR_TAILLE, BUREAU.clavier[2] + 0.4 * CHERCHEUR_TAILLE];
export const CHERCHEUR_YAW = BUREAU.yaw;
/** Hauteur de la chaise du décor sous lui (assise du perso : 0,4 au-dessus de son pivot). */
const CHAISE_DY = CHERCHEUR_AT[1] + 0.4 * CHERCHEUR_TAILLE - BUREAU.assise[1] - 0.02;
/** Tête du chercheur (assis, au repos, à sa place) : repère des cadrages. */
export const TETE: V3 = [CHERCHEUR_AT[0], CHERCHEUR_AT[1] + 1.49 * CHERCHEUR_TAILLE, CHERCHEUR_AT[2] - 0.08];

/** Plan « visage » : la chaise à roulettes est reculée d'autant (la caméra prend la place du moniteur). */
const RECUL_VISAGE = 0.8;
/** Plan « duo » : pivot du moniteur vers la caméra (degrés) et pivot de la chaise (degrés, vers la caméra). */
const BETA_DUO = 38;
const PIVOT_DUO = 40;
/** Plan « duo » : décalage de la chaise (il s'est écarté d'un coup de talon au sursaut). */
const DECAL_DUO: V3 = [-0.04, 0, 0];

type Plan = 'large' | 'ecran' | 'visage' | 'duo';
type Mise = {
  plan: Plan;
  action: ActionHumain;
  /** image locale de l'action */
  t: number;
  at: V3;
  yaw: number;
  /** pivot du moniteur (degrés, > 0 = la dalle se tourne vers +X) */
  beta: number;
  moniteur: boolean;
  lampe: boolean;
  /** fond de pièce derrière lui (plan visage) */
  fond: boolean;
  regard?: [number, number];
  tourne?: number;
};

const planDe = (f: number): Plan => (f < COUPE_EPAULE ? 'large' : f < COUPE_VISAGE ? 'ecran' : f < COUPE_POINTE ? 'visage' : 'duo');

/** Angle (degrés, repère du perso) de la caméra vue du chercheur : > 0 = vers sa gauche. */
function versCamera(cam: Cam, at: V3, yaw: number): number {
  const dx = cam.pos[0] - at[0], dz = cam.pos[2] - at[2];
  const y = yaw * RAD;
  // monde → repère du perso (rotation inverse du yaw)
  const lx = dx * Math.cos(y) - dz * Math.sin(y);
  const lz = dx * Math.sin(y) + dz * Math.cos(y);
  return (Math.atan2(lx, lz) * 180) / Math.PI;
}

/** Mise en place du plateau à l'image f : qui fait quoi, où, et quels trucages. */
function mise(f: number): Mise {
  const plan = planDe(f);
  if (plan === 'duo') {
    const at: V3 = [CHERCHEUR_AT[0] + DECAL_DUO[0], CHERCHEUR_AT[1], CHERCHEUR_AT[2] + DECAL_DUO[2]];
    const yaw = CHERCHEUR_YAW - PIVOT_DUO;
    // il vise l'écran (regard droit devant), plante son doigt, PUIS tourne la tête vers nous (« regardez ! »)
    const versNous = kf(f, [[MOT_EARTH + 1, 0], [MOT_EARTH + 6, 1.15, E.out], [MOT_EARTH + 10, 1, E.inOut]]);
    const cote = Math.sign(versCamera(CAMS.duo0, at, yaw)) || -1;
    // au-delà (si le plan est allongé), la pose « pointe » tourne d'elle-même la tête et le buste vers la caméra
    const reste = versCamera(CAMS.duo0, at, yaw) - cote * 22;
    return { plan, action: 'pointe', t: f - POINTE_DEBUT, at, yaw, beta: BETA_DUO, moniteur: true, lampe: false, fond: false, regard: [cote * versNous, 0], tourne: reste * 0.8 };
  }
  if (plan === 'visage') {
    const at: V3 = [CHERCHEUR_AT[0], CHERCHEUR_AT[1], CHERCHEUR_AT[2] + RECUL_VISAGE];
    const m = { plan, at, yaw: CHERCHEUR_YAW, beta: 0, moniteur: false, lampe: true, fond: true };
    if (f >= SURPRIS_DEBUT) return { ...m, action: 'surpris', t: f - SURPRIS_DEBUT };
    return { ...m, action: 'scrute', t: f - SCRUTE_DEBUT };
  }
  // large, écran : il tape depuis un moment déjà (décalage : on entre dans une rafale)
  return { plan, action: 'assisTape', t: f - S05_DEBUT + 14, at: CHERCHEUR_AT, yaw: CHERCHEUR_YAW, beta: 0, moniteur: true, lampe: true, fond: false };
}

// ——— Le décor truqué ———
type Trucs = { chaise: THREE.Object3D | null; moniteur: THREE.Object3D | null; dalle: THREE.Object3D | null; lueur: THREE.Object3D | null; spot: THREE.SpotLight | null; rebond: THREE.PointLight | null };
const estPave = (o: THREE.Object3D, w: number, h: number, d: number): boolean => {
  const p = ((o as THREE.Mesh).geometry as THREE.BoxGeometry | undefined)?.parameters;
  return !!p && Math.abs(p.width - w) < 1e-3 && Math.abs(p.height - h) < 1e-3 && Math.abs((p.depth ?? -1) - d) < 1e-3;
};
/** Pose un groupe dont les pièces sont en coordonnées absolues : son point `pivot` va en `dest`, tourné de `angle` (rad). */
function placer(o: THREE.Object3D, pivot: [number, number], dest: [number, number], angle: number, dy = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  o.rotation.set(0, angle, 0);
  o.position.set(dest[0] - (pivot[0] * c + pivot[1] * s), dy, dest[1] - (-pivot[0] * s + pivot[1] * c));
}
/** Intensité du faisceau de la lampe de bureau (valeur de Bureau2007). */
const SPOT_LAMPE = 2.4;
/** Rebond chaud de la lampe sur le bureau (position et intensité de Bureau2007). */
const REBOND: V3 = [BUREAU.lampe[0] - 0.3, 1.0, BUREAU.lampe[2] + 0.6];
const REBOND_I = 0.9;
/** Pied du moniteur : axe de son pivot. */
const PIED: [number, number] = [BUREAU.ecran.centre[0], BUREAU.ecran.centre[2] - 0.18];
/** Tourne un point (x, z) autour du pied du moniteur. */
function autourDuPied(x: number, z: number, beta: number): [number, number] {
  const a = beta * RAD, c = Math.cos(a), s = Math.sin(a);
  const dx = x - PIED[0], dz = z - PIED[1];
  return [PIED[0] + dx * c + dz * s, PIED[1] - dx * s + dz * c];
}
/** Centre de la dalle (monde) quand le moniteur a pivoté de `beta`. */
export function centreDalle(beta: number): V3 {
  const [x, z] = autourDuPied(BUREAU.ecran.centre[0], BUREAU.ecran.centre[2], beta);
  return [x, BUREAU.ecran.centre[1], z];
}

/**
 * Bureau2007 dessine sa chaise à BUREAU.assise et son moniteur face à +Z ; on retrouve leurs objets
 * (l'assise : pavé 0,52 × 0,1 × 0,5 ; le caisson du tube : 0,5 × 0,44 × 0,36 ; la dalle : plan 0,5 × 0,375 ;
 * la lueur de la dalle) et on les déplace à chaque image, sans toucher au fichier du décor.
 */
const BureauTruque: React.FC<React.ComponentProps<typeof Bureau2007> & { m: Mise }> = ({ m, ...props }) => {
  const ref = useRef<THREE.Group>(null);
  const trucs = useRef<Trucs | null>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    if (!trucs.current) {
      const t: Trucs = { chaise: null, moniteur: null, dalle: null, lueur: null, spot: null, rebond: null };
      const [cx, cy, cz] = BUREAU.ecran.centre;
      ref.current.traverse((o) => {
        if (!t.chaise && estPave(o, 0.52, 0.1, 0.5)) t.chaise = o.parent;
        if (!t.moniteur && estPave(o, 0.5, 0.44, 0.36)) t.moniteur = o.parent;
        const pl = ((o as THREE.Mesh).geometry as THREE.PlaneGeometry | undefined)?.parameters;
        if (!t.dalle && (o as THREE.Mesh).geometry?.type === 'PlaneGeometry' && pl && Math.abs(pl.width - BUREAU.ecran.taille[0]) < 1e-3 && Math.abs(pl.height - BUREAU.ecran.taille[1]) < 1e-3 && Math.abs(o.position.z - cz) < 0.2) t.dalle = o;
        if (!t.lueur && (o as THREE.PointLight).isPointLight && Math.abs(o.position.x - cx) < 1e-3 && Math.abs(o.position.y - cy) < 1e-3 && Math.abs(o.position.z - (cz + 0.25)) < 1e-3) t.lueur = o;
        if (!t.spot && (o as THREE.SpotLight).isSpotLight) t.spot = o as THREE.SpotLight;
        // « rebond » de la lampe sur le bureau : une lumière ponctuelle posée… à la place de son coude droit
        if (!t.rebond && (o as THREE.PointLight).isPointLight && Math.abs(o.position.x - REBOND[0]) < 1e-3 && Math.abs(o.position.y - REBOND[1]) < 1e-3 && Math.abs(o.position.z - REBOND[2]) < 1e-3) t.rebond = o as THREE.PointLight;
      });
      if (t.chaise && t.moniteur && t.dalle) trucs.current = t;
    }
    const t = trucs.current;
    if (!t) return;
    // la chaise : sous lui (assise du perso 0,06 devant son pivot), tournée comme lui
    const y = m.yaw * RAD, a = 0.06 * CHERCHEUR_TAILLE;
    placer(t.chaise!, [BUREAU.assise[0], BUREAU.assise[2]], [m.at[0] + a * Math.sin(y), m.at[2] + a * Math.cos(y)], (m.yaw - BUREAU.yaw) * RAD, CHAISE_DY);
    // le moniteur : pivote autour de son pied, ou disparaît (la caméra prend sa place)
    const b = m.beta * RAD;
    placer(t.moniteur!, PIED, PIED, b);
    const [dx, dz] = autourDuPied(BUREAU.ecran.centre[0], BUREAU.ecran.centre[2], m.beta);
    t.dalle!.position.set(dx, BUREAU.ecran.centre[1], dz);
    t.dalle!.rotation.set(0, b, 0);
    t.moniteur!.visible = m.moniteur;
    t.dalle!.visible = m.moniteur;
    if (t.lueur) {
      // plan visage : la lueur de la dalle recule avec la caméra (il se penche vers elle sans se brûler la peau)
      const devant = m.plan === 'visage' ? -0.2 : 0.25;
      const [lx, lz] = autourDuPied(BUREAU.ecran.centre[0], BUREAU.ecran.centre[2] + devant, m.beta);
      t.lueur.position.set(lx, BUREAU.ecran.centre[1], lz);
      // plan duo : éteinte (sa main vient se poser sur la vitre et son visage s'en approche : à quelques centimètres
      // d'une lumière ponctuelle, ils brûlaient) ; une lueur plus lointaine la remplace (voir PlanBureau)
      (t.lueur as THREE.PointLight).intensity = m.plan === 'duo' ? 0 : 0.5 * (1.45 + 0.03 * noise('crt', props.f * 0.9));
    }
    // plan duo : le faisceau de la lampe de bureau (escamotée) est baissé, sinon la main qui pointe passe dessous et brûle
    const kl = 1 + 0.015 * noise('lampe', props.f * 0.4);
    if (t.spot) t.spot.intensity = SPOT_LAMPE * (m.plan === 'duo' ? 0.4 : 1) * kl;
    if (t.rebond) {
      // plan duo : ce rebond, collé à sa manche droite (au premier plan), est écarté et baissé
      t.rebond.intensity = REBOND_I * (m.plan === 'duo' ? 0.45 : 1) * kl;
      t.rebond.position.set(REBOND[0] + (m.plan === 'duo' ? 0.75 : 0), REBOND[1] + (m.plan === 'duo' ? 0.45 : 0), REBOND[2] + (m.plan === 'duo' ? 0.35 : 0));
    }
  });
  return (
    <group ref={ref}>
      <Bureau2007 {...props} />
    </group>
  );
};

// ——— Fond de pièce (plan visage) : le mur derrière lui, une étagère de livres, une applique ———
const FOND_Z = 1.75;
const matFond = new Map<string, THREE.Material>();
function matF(cle: string, creer: () => THREE.Material): THREE.Material {
  let m = matFond.get(cle);
  if (!m) matFond.set(cle, (m = creer()));
  return m;
}
const Pave: React.FC<{ at: V3; s: V3; m: THREE.Material }> = ({ at, s, m }) => (
  <mesh position={at} material={m} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);
const FondPiece: React.FC<{ f: number }> = ({ f }) => {
  const mur = matF('mur', () => new THREE.MeshStandardMaterial({ map: tex('papierPeint', 7, 3.2), roughness: 0.95 }));
  const bois = matF('bois', () => new THREE.MeshStandardMaterial({ map: tex('cadreBois', 3, 1), roughness: 0.8 }));
  const livres = matF('livres', () => new THREE.MeshStandardMaterial({ map: tex('livres', 3, 1), roughness: 0.85 }));
  const livres2 = matF('livres2', () => new THREE.MeshStandardMaterial({ map: tex('livres', 2, 1), roughness: 0.85 }));
  const abat = matF('abat', () => new THREE.MeshStandardMaterial({ color: '#ffe2ae', emissive: '#ffb458', emissiveIntensity: 2.6, roughness: 0.6 }));
  const laiton = matF('laiton', () => new THREE.MeshStandardMaterial({ color: '#8a6a34', roughness: 0.4, metalness: 0.3 }));
  const liege = matF('liege', () => new THREE.MeshStandardMaterial({ map: tex('liege', 2, 2), roughness: 0.9 }));
  const papier = matF('papier', () => new THREE.MeshStandardMaterial({ map: tex('papier'), roughness: 0.9 }));
  const jaune = matF('jaune', () => new THREE.MeshStandardMaterial({ map: tex('papierJaune'), roughness: 0.9 }));
  const k = 1 + 0.02 * noise('applique', f * 0.4);
  const z = FOND_Z;
  return (
    <group>
      <Pave at={[0, 1.5, z + 0.1]} s={[6.8, 3.2, 0.2]} m={mur} />
      {/* étagère haute, livres serrés (au-dessus de sa tête : le haut du cadre) */}
      <Pave at={[0.1, 2.28, z - 0.13]} s={[2.3, 0.06, 0.28]} m={bois} />
      <Pave at={[0.42, 2.48, z - 0.13]} s={[1.5, 0.34, 0.22]} m={livres} />
      <Pave at={[-0.72, 2.44, z - 0.13]} s={[0.5, 0.26, 0.2]} m={livres2} />
      <Pave at={[0.1, 2.78, z - 0.13]} s={[2.3, 0.06, 0.28]} m={bois} />
      <Pave at={[-0.2, 2.96, z - 0.13]} s={[1.3, 0.3, 0.22]} m={livres2} />
      {/* tableau de liège et papiers punaisés, de part et d'autre de sa tête */}
      <Pave at={[0.95, 1.55, z - 0.03]} s={[0.8, 0.9, 0.05]} m={liege} />
      <Pave at={[0.82, 1.7, z - 0.065]} s={[0.26, 0.32, 0.01]} m={papier} />
      <Pave at={[1.12, 1.42, z - 0.065]} s={[0.2, 0.2, 0.01]} m={jaune} />
      {/* applique murale : la tache chaude du fond */}
      <Pave at={[-0.95, 1.92, z - 0.06]} s={[0.07, 0.3, 0.07]} m={laiton} />
      <Pave at={[-0.95, 2.1, z - 0.14]} s={[0.26, 0.22, 0.2]} m={abat} />
      <pointLight position={[-0.9, 2.05, z - 0.45]} color="#ffb060" intensity={1.5 * k} distance={3.4} decay={1.7} />
      <pointLight position={[0.7, 2.6, z - 0.7]} color="#ffa860" intensity={0.7} distance={2.6} decay={1.8} />
    </group>
  );
};

// ——— L'écran ———
function zoomEcran(f: number): number {
  // avant : dérive lente (la carte « charge ») ; puis grand zoom (deux paliers : « bloup », « bloup »)
  if (f < ZOOM_DEBUT) return kf(f, [[S05_DEBUT, 0.04], [ZOOM_DEBUT, 0.1, E.linear]]);
  const mi = Math.round((ZOOM_DEBUT + ZOOM_FIN) / 2);
  return kf(f, [[ZOOM_DEBUT, 0.1], [mi - 2, 0.58, E.inOut], [mi, 0.6], [ZOOM_FIN, 1, E.inOut]]);
}
function curseur(f: number, zoom: number): [number, number] {
  const [bx, by] = ecranDe(zoom, SAT.barrage[0], SAT.barrage[1] + 22);
  const t = E.inOut(prog(f, S05_DEBUT + 10, ZOOM_FIN));
  const x = lerp(ECRAN_W * 0.78, bx, t) + 4 * noise('curx', f / 9);
  const y = lerp(ECRAN_H * 0.7, by, t) + 3 * noise('cury', f / 11);
  return [x, y];
}

// ——— Caméras (une par plan, qui vit doucement) ———
const CAMS = {
  /** large : la pièce de nuit vue de l'arrière droit (fenêtre étoilée, écran, lampe, lui de 3/4 dos) */
  large0: { pos: [2.85, 2.2, 0.95], target: [-0.45, 1.2, -1.15], fov: 40, bokeh: 0.6 } as Cam,
  large1: { pos: [2.55, 2.08, 0.7], target: [-0.45, 1.2, -1.15], fov: 39, bokeh: 0.6 } as Cam,
  /** écran : vue subjective, la carte remplit le cadre (le globe virtuel zoome jusqu'au barrage) */
  // (revue v4 : cadre resserré de 11 % et descendu de 1,2 cm : la barre d'outils du navigateur sort par le haut au lieu
  //  de passer sous la pastille et le filigrane)
  epaule0: { pos: [-0.08, 1.153, -1.08], target: [-0.08, 1.158, -1.352], fov: 70, bokeh: 0 } as Cam,
  epaule1: { pos: [-0.09, 1.153, -1.13], target: [-0.09, 1.158, -1.352], fov: 68, bokeh: 0 } as Cam,
  /**
   * visage : contrechamp pur, la caméra à la place de la dalle (moniteur escamoté), à hauteur de ses yeux ;
   * rien entre elle et lui : tout le visage, les lunettes, les mains quand elles jaillissent
   */
  visage0: { pos: [-0.13, 1.46, -1.76], target: [-0.1, 1.24, -0.2], fov: 57, bokeh: 0 } as Cam,
  visage1: { pos: [-0.12, 1.46, -1.7], target: [-0.1, 1.2, -0.2], fov: 55, bokeh: 0 } as Cam,
  /** visage, après le sursaut : le cadre s'ouvre d'un coup (les mains et les lunettes en l'air restent dedans) */
  visageSaut: { pos: [-0.13, 1.44, -1.8], target: [-0.1, 1.62, -0.2], fov: 56, bokeh: 0 } as Cam,
  /**
   * duo : de côté (son côté droit, celui du bras qui pointe), à hauteur d'écran : la dalle pivotée à droite du cadre,
   * lui à gauche, le bras tendu entre les deux ; la fenêtre étoilée et l'étagère du fond habillent le haut
   */
  duo0: { pos: [2.85, 1.42, -0.22], target: [-0.07, 1.17, -0.95], fov: 46, bokeh: 0 } as Cam,
  duo1: { pos: [2.7, 1.41, -0.26], target: [-0.07, 1.17, -0.95], fov: 45, bokeh: 0 } as Cam,
};

/** Caméra du plan S05 à l'image f (coupes franches aux images COUPE_*). */
export function camS05(f: number): Cam {
  const respire = (c: Cam, s: string, a = 0.006): Cam => ({
    ...c,
    pos: [c.pos[0] + a * noise(s + 'x', f / 40), c.pos[1] + a * noise(s + 'y', f / 47), c.pos[2]],
  });
  if (f < COUPE_EPAULE) return respire(mixCam(CAMS.large0, CAMS.large1, E.out(prog(f, S05_DEBUT, COUPE_EPAULE))), 'l', 0.012);
  if (f < COUPE_VISAGE) return respire(mixCam(CAMS.epaule0, CAMS.epaule1, E.inOut(prog(f, COUPE_EPAULE, COUPE_VISAGE))), 'e');
  if (f >= COUPE_POINTE) {
    // lent travelling avant, petit coup de zoom quand le doigt touche la vitre
    const c = camKeys(f, [[COUPE_POINTE, CAMS.duo0], [Math.max(COUPE_POINTE + 30, S05_FIN), CAMS.duo1, E.out]]);
    const coup = wobble(f, MOT_EARTH, 0.6, 3, 6);
    return shake(respire({ ...c, fov: c.fov - coup }, 'p'), f, MOT_EARTH, 0.008, 9, 7);
  }
  const SAUT = SURPRIS_DEBUT + SURPRIS_SAUT;
  const c0 = respire(mixCam(CAMS.visage0, CAMS.visage1, E.out(prog(f, COUPE_VISAGE, SAUT))), 'v', 0.004);
  // au sursaut la tête jaillit vers le haut et l'arrière : le cadre s'ouvre d'un coup (cadreur surpris, léger retard)
  const ouvre = kf(f, [[SAUT - 1, 0], [SAUT + 4, 1, E.out]]);
  const c = mixCam(c0, CAMS.visageSaut, ouvre);
  return shake(c, f, SAUT, 0.014, 8, 9);
}

// ——— Débogage ———
/** `--props='{"camC2":{"pos":[…],"target":[…],"fov":40}}'` impose la caméra du bureau. */
function camDebug(): Cam | null {
  try {
    return ((getInputProps() as { camC2?: Cam }).camC2 ?? null) as Cam | null;
  } catch {
    return null;
  }
}
/** Essai de cadrage : image du film + réglages imposés (voir C2.tsx, prop `essaisC2`). */
export type EssaiC2 = { f: number; cam?: Cam; beta?: number; pivot?: number; decal?: V3; recul?: number; regard?: [number, number]; tourne?: number; lampe?: boolean };

export const PlanBureau: React.FC<{ f: number; essai?: EssaiC2 }> = ({ f, essai }) => {
  const cam = essai?.cam ?? camDebug() ?? camS05(f);
  let m = mise(f);
  if (essai) {
    const at: V3 = [...CHERCHEUR_AT];
    if (m.plan === 'visage') at[2] += essai.recul ?? RECUL_VISAGE;
    if (m.plan === 'duo') {
      const d = essai.decal ?? DECAL_DUO;
      at[0] += d[0];
      at[2] += d[2];
    }
    m = {
      ...m,
      at,
      beta: essai.beta ?? m.beta,
      yaw: m.plan === 'duo' ? CHERCHEUR_YAW - (essai.pivot ?? PIVOT_DUO) : m.yaw,
      regard: essai.regard ?? m.regard,
      tourne: essai.tourne ?? m.tourne,
      lampe: essai.lampe ?? m.lampe,
    };
  }
  const zoom = zoomEcran(f);
  const ellipse = E.out(prog(f, ELLIPSE_DEBUT, ELLIPSE_DEBUT + 8));
  const visage = m.plan === 'visage';
  const duo = m.plan === 'duo';
  // gros plans : les lumières froides proches du visage sont dosées plan par plan (peau jamais brûlée)
  const kv = visage ? 0 : 1;
  const dalle = centreDalle(m.beta);
  // plan duo : la lueur de la dalle, reculée à 1,1 bloc devant elle (dans son axe)
  const lueurDuo = autourDuPied(BUREAU.ecran.centre[0], BUREAU.ecran.centre[2] + 1.1, m.beta);
  return (
    <AbsoluteFill style={{ background: '#05070d' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_BUREAU} {...OMBRES_BUREAU} frame={f}>
        {/* plan duo : pas de vapeur (la tasse est au premier plan : ses cubes translucides flottaient devant le barrage à l'écran) */}
        <BureauTruque m={m} f={f} zoomEcran={zoom} repere={ellipse} curseur={curseur(f, zoom)} lampeCachee={!m.lampe} vapeur={!duo} />
        {m.fond ? <FondPiece f={f} /> : null}
        {/* lueur de l'écran juste devant la dalle : éclaire son visage même quand il se penche (celle du décor est 0,25 devant) */}
        <pointLight position={[dalle[0], dalle[1] + 0.08, dalle[2] + 0.06]} color="#b4ccff" intensity={0.45 * kv * (duo ? 0 : 1)} distance={1.6} decay={2} />
        {/* douce lumière de face (rebond de l'écran sur le papier peint) */}
        <pointLight position={[-0.55, 1.62, -1.62]} color="#bcd0ff" intensity={0.35 * kv} distance={1.3} decay={2} />
        <pointLight position={[0.2, 1.8, -1.5]} color="#cfdcff" intensity={0.3 * kv} distance={1.6} decay={2} />
        <pointLight position={[0.65, 1.55, -0.85]} color="#ffb070" intensity={duo ? 0.2 : 0.45} distance={2.2} decay={2} />
        <pointLight position={[1.2, 2.3, 0.9]} color="#7f9cff" intensity={m.plan === 'large' ? 1.5 : 0.55} distance={5} decay={1.6} />
        {m.plan === 'large' ? (
          <>
            {/* ouverture de dos (revue v4) : contre bleu nuit sur la nuque et l'épaule, mur de gauche sorti du noir */}
            <pointLight position={[0.9, 1.75, 0.15]} color="#8fa8ff" intensity={1.1} distance={2.2} decay={1.6} />
            <pointLight position={[-2.55, 1.9, -0.6]} color="#ffb070" intensity={1.6} distance={3.2} decay={1.6} />
          </>
        ) : null}
        {/* ambiance chaude sur le mur du fond : le haut du cadre devient du papier peint, plus du noir pur */}
        <pointLight position={[0.9, 2.1, -1.7]} color="#ffb070" intensity={0.5} distance={2.5} decay={2} />
        {visage ? (
          <>
            {/* l'écran (hors champ, à la place de la caméra) : grande lueur bleutée de face, qui scintille */}
            <pointLight position={[-0.1, 1.25, -1.75]} color="#b9d0ff" intensity={0.9 + 0.04 * noise('crtv', f * 0.9)} distance={4} decay={1.2} />
            {/* contre-jour chaud sur sa nuque et ses épaules (l'applique du fond) */}
            <pointLight position={[-0.75, 1.95, 0.5]} color="#ffb070" intensity={0.9} distance={2.4} decay={1.8} />
          </>
        ) : null}
        {duo ? (
          <>
            {/* la dalle éclaire son visage et son bras ; le mur de livres et la fenêtre sortent du noir */}
            <pointLight position={[lueurDuo[0], dalle[1] + 0.3, lueurDuo[1]]} color="#b4ccff" intensity={1.0 + 0.04 * noise('crt', f * 0.9)} distance={4} decay={1.3} />
            <pointLight position={[-2.55, 1.9, -0.6]} color="#ffb070" intensity={2.4} distance={3.2} decay={1.6} />
            {/* débouchage chaud du bas du cadre (tiroirs, jean, tapis) : plus de masse noire sous les sous-titres */}
            <pointLight position={[1.5, 0.75, 0.05]} color="#ff9c5a" intensity={0.8} distance={3} decay={1.5} />
          </>
        ) : null}
        <Humain
          f={m.t}
          action={m.action}
          tenue="chercheur"
          at={m.at}
          yaw={m.yaw}
          graine="chercheur2007"
          taille={CHERCHEUR_TAILLE}
          regard={m.regard}
          tourne={m.tourne}
        />
      </Stage>
      <TamponDate f={f} annee={2007} debut={MOT_2007 - TAMPON_CHUTE} fin={TAMPON_FIN} />
    </AbsoluteFill>
  );
};

/** Repères du plan (pour les sons) : images des deux coups de doigt sur la vitre. */
export const DOIGT_COUPS = [POINTE_DEBUT + POINTE_COUPS[0], POINTE_DEBUT + POINTE_COUPS[1]] as const;
