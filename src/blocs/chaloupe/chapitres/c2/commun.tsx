import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { E } from '../../../../anim/motion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { Chaloupe, Mer, PLACES_CHALOUPE, poseChaloupe, pointMonde } from '../../decors/index';
import type { NomLookMer, PoseBateau } from '../../decors/index';
import { Lanterne, habitsFoule, meresFoule } from '../../objets/index';
import { Humain, repereHumain } from '../../../persos/Humain';
import type { ActionHumain } from '../../../persos/Humain';
import sonsData from '../../sons.json';

// Outils communs du chapitre C2 (S04-S07 : tempête, ordre du second, Holmes, Frank et ses sœurs).
// La chaloupe est au centre du monde, PROUE AU NORD (lacet 90) : les passagers regardent la poupe (sud), donc une
// caméra qui les filme de face regarde vers le nord, la lune en contre-jour derrière eux (liseré sur les têtes),
// et la lanterne du second (à la poupe) leur éclaire le visage.

export const W = 1080;
export const H = 1920;
export const LACET = 90;
export const CHARGE = 1;

export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** progression adoucie de a à b */
export const ss = (a: number, b: number, f: number) => E.inOut(cl((f - a) / (b - a)));

/** Pose de la chaloupe (même réglage partout dans le chapitre). */
export const pose = (f: number, force: number): PoseBateau => poseChaloupe({ f, force, charge: CHARGE, lacet: LACET });

/**
 * Caméra définie dans le REPÈRE DE LA CHALOUPE (elle tangue avec elle : caméra « à bord »), plus une petite
 * dérive de caméra à l'épaule. `u` 0…1 interpole de (pos, cible) vers (pos2, cible2).
 */
export function camBord(p: PoseBateau, f: number, a: { pos: V3; cible: V3; fov: number; pos2?: V3; cible2?: V3; fov2?: number; focus?: number; bokeh?: number }, u = 0): Cam {
  const k = E.inOut(cl(u));
  const pl = lerp3(a.pos, a.pos2 ?? a.pos, k);
  const cb = lerp3(a.cible, a.cible2 ?? a.cible, k);
  const d: V3 = [0.025 * Math.sin(f * 0.071), 0.02 * Math.sin(f * 0.053 + 1), 0.025 * Math.sin(f * 0.061 + 2)];
  const pos = pointMonde([pl[0] + d[0], pl[1] + d[1], pl[2] + d[2]], p);
  const target = pointMonde(cb, p);
  return { pos, target, fov: lerp(a.fov, a.fov2 ?? a.fov, k), focus: a.focus, bokeh: a.bokeh };
}

/** Une scène de nuit en mer autour de la chaloupe (Stage + Mer + Chaloupe ; enfants dans le repère de la chaloupe). */
export const SceneChaloupe: React.FC<{
  f: number;
  cam: Cam;
  look: Look;
  lookMer: NomLookMer;
  force: number;
  pluie?: number;
  eauDedans?: number;
  fuite?: number;
  vague?: number;
  ombres?: number;
  monde?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ f, cam, look, lookMer, force, pluie = 0, eauDedans = 0, fuite = 0, vague = 0, ombres = 8, monde, children }) => (
  <AbsoluteFill>
    <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={ombres} shadowCenter={[0, 1, 0]}>
      <Mer f={f} look={lookMer} force={force} pluie={pluie} centre={[cam.pos[0], cam.pos[2]]} voile={0.45} />
      <Chaloupe f={f} force={force} charge={CHARGE} lacet={LACET} eauDedans={eauDedans} fuite={fuite} vague={vague} lisere={1}>
        {children}
      </Chaloupe>
      {monde}
    </Stage>
  </AbsoluteFill>
);

/** Lueur chaude d'appoint (la lanterne hors champ sur un visage en gros plan), qui vacille avec la flamme. */
export const LueurLanterne: React.FC<{ f: number; position: V3; intensite?: number; portee?: number; tremble?: number }> = ({ f, position, intensite = 3, portee = 4, tremble = 0 }) => {
  const k = 0.82 + 0.1 * Math.sin(f * 0.9) + 0.06 * Math.sin(f * 2.3 + 1) + tremble * 0.12 * Math.sin(f * 3.7);
  return <pointLight position={position} color="#ffa654" intensity={intensite * k} distance={portee} decay={1.6} />;
};

/** Faisceau de lanterne qui balaie les visages un par un (cône chaud, bord doux). */
export const Faisceau: React.FC<{ f: number; de: V3; vers: V3; intensite?: number; angle?: number }> = ({ f, de, vers, intensite = 26, angle = 0.2 }) => {
  const cible = useMemo(() => new THREE.Object3D(), []);
  const k = 0.88 + 0.08 * Math.sin(f * 0.9) + 0.04 * Math.sin(f * 2.3 + 1);
  return (
    <>
      <primitive object={cible} position={vers} />
      <spotLight position={de} target={cible} color="#ffb066" intensity={intensite * k} distance={9} angle={angle} penumbra={0.75} decay={1.4} />
    </>
  );
};

/** mères qui serrent leur enfant (choix par défaut de FouleChaloupe) : ne pas leur donner d'autre consigne */
export const MERES: number[] = meresFoule(PLACES_CHALOUPE, habitsFoule());

// ——— le second (place 0), dessiné à part : assis (S04), se lève lanterne en main (S05), lanterne levée ensuite ———
const P0 = PLACES_CHALOUPE[0];
/** assise de poupe (le second y est assis en S04) */
export const SIEGE_SECOND: V3 = [-3.88, 0.45, 0];
/** où il se tient debout après s'être levé (pieds au plancher, devant l'assise) */
export const DEBOUT_SECOND: V3 = [-3.66, 0, 0];
const TAILLE_SECOND = 1.02;
export type EtatSecond = { mode: 'assis' | 'leve' | 'lanterne'; de: number; balaye?: number; tremble?: number };

export const Second: React.FC<{ f: number; etat: EtatSecond; intensite?: number; at?: V3; yaw?: number }> = ({ f, etat, intensite = 1, at: atLanterne, yaw: yawImpose }) => {
  const yaw = yawImpose ?? (P0.yaw * 180) / Math.PI; // regarde la proue
  const lf = Math.max(0, f - etat.de);
  if (etat.mode === 'assis') {
    return (
      <>
        <Humain f={lf} tenue="second" taille={TAILLE_SECOND} action="assisRoulis" posture="assis" at={SIEGE_SECOND} yaw={yaw} graine="fc0" humeur={0.5} />
        <PoteauLanterne f={f} intensite={intensite} />
      </>
    );
  }
  const action: ActionHumain = etat.mode === 'leve' ? 'seLeve' : 'leveLanterne';
  const at = etat.mode === 'leve' ? SIEGE_SECOND : atLanterne ?? DEBOUT_SECOND;
  const posture = etat.mode === 'leve' ? 'assis' : 'debout';
  const q = { f: lf, action, at, yaw, taille: TAILLE_SECOND, graine: 'fc0', posture, cote: 1 as const, balaye: etat.balaye } as const;
  const main = repereHumain(etat.mode === 'leve' ? 'mainG' : 'lanterne', q as never) ?? [at[0], at[1] + 1.2, at[2] - 0.3];
  return (
    <>
      <Humain {...q} tenue="second" humeur={0.6} expr="determine" parle={etat.mode === 'lanterne'} />
      <Lanterne f={f} position={main} tremble={etat.tremble ?? 0.15} intensite={intensite} balance={etat.mode === 'leve' ? 1.4 : 0.8} />
    </>
  );
};

/** Lanterne accrochée à un petit mât de poupe (S04, avant que le second ne la prenne). */
export const PoteauLanterne: React.FC<{ f: number; intensite?: number }> = ({ f, intensite = 1 }) => (
  <>
    <mesh position={[-4.18, 1.3, -0.32]} castShadow>
      <boxGeometry args={[0.08, 1.7, 0.08]} />
      <meshStandardMaterial color="#4a3524" roughness={0.9} />
    </mesh>
    <mesh position={[-4.05, 2.12, -0.32]} castShadow>
      <boxGeometry args={[0.34, 0.06, 0.06]} />
      <meshStandardMaterial color="#4a3524" roughness={0.9} />
    </mesh>
    <Lanterne f={f} position={[-3.92, 2.08, -0.32]} tremble={0.5} intensite={intensite} balance={1.6} />
  </>
);

/** places à ne pas dessiner parce qu'elles sont trop près de la caméra (repère chaloupe) */
export function pres(cam: V3, rayon: number, sauf: number[] = []): number[] {
  const out: number[] = [];
  PLACES_CHALOUPE.forEach((q, i) => {
    if (!sauf.includes(i) && Math.hypot(q.x - cam[0], q.z - cam[2]) < rayon) out.push(i);
  });
  return out;
}

// ——— repères sonores ———
type CatSon = Record<string, { repere_s?: Record<string, number>; gain_db_conseille?: number }>;
const CAT = sonsData as unknown as CatSon;
/** image où DÉBUTE le fichier pour que son repère tombe sur `image` */
export const cale = (son: string, repere: string, image: number) => image - Math.round((CAT[son]?.repere_s?.[repere] ?? 0) * 30);
/** gain conseillé du catalogue + correction */
export const gain = (son: string, plus = 0) => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + plus) * 10) / 10;

/**
 * Places à ne PAS dessiner pour dégager la vue : toute tête à moins de `proche` m de la caméra (plan horizontal) et
 * tout passager dans le couloir caméra → sujet (`largeur` m de part et d'autre du segment), sauf `sauf`.
 */
export function degage(cam: V3, cibles: V3[], largeur = 0.5, sauf: number[] = [], proche = 2.0): number[] {
  const out: number[] = [];
  PLACES_CHALOUPE.forEach((q, i) => {
    if (sauf.includes(i)) return;
    if (Math.hypot(q.x - cam[0], q.z - cam[2]) < proche) {
      out.push(i);
      return;
    }
    for (const c of cibles) {
      const dx = c[0] - cam[0], dz = c[2] - cam[2];
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((q.x - cam[0]) * dx + (q.z - cam[2]) * dz) / l2));
      const px = cam[0] + t * dx, pz = cam[2] + t * dz;
      // on ne retire que ce qui est DEVANT le sujet (t < 0,92)
      if (t < 0.92 && Math.hypot(q.x - px, q.z - pz) < largeur) {
        out.push(i);
        return;
      }
    }
  });
  return out;
}

/** Lanterne tenue par une main hors champ (l'anneau sort par le haut du cadre) qui entre par un bord et glisse. */
export const LanterneBord: React.FC<{ f: number; position: V3; tremble?: number; intensite?: number }> = ({ f, position, tremble = 0.2, intensite = 1.6 }) => (
  <>
    <mesh position={[position[0], position[1] + 0.35, position[2]]}>
      <boxGeometry args={[0.03, 0.7, 0.03]} />
      <meshStandardMaterial color="#2b2622" roughness={0.8} />
    </mesh>
    <Lanterne f={f} position={position} tremble={tremble} intensite={intensite} balance={0.6} />
  </>
);
