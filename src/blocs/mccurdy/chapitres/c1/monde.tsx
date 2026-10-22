import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { BrasElmer, Humain, SUSPENDU, TIRE_CIBLE, priseHumain, repereHumain } from '../../../persos/Humain';
import type { Etape, QuiQuand } from '../../../persos/Humain';
import { REPERES_TRAIN as RT, TrainFantome } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';

// Chapitre C1 (vidéo 7) : le monde du train fantôme en 1976, commun aux trois plans. Tout est fonction de l'image GLOBALE f.
// Elmer fluo pend à la potence (pieds à 0,5) ; le technicien est à sa droite (côté −X), tourné vers lui (lacet 90),
// sa main droite sur le poignet droit d'Elmer ; un caméraman derrière la caméra de télé.

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
export const im = (s: number) => Math.round(s * 30);

// ——— le minutage (images globales) ———
/** le technicien commence à tirer : « déplace » */
export const TIRE = motDe('L02', 'déplace');
/** le bras se détache : « détache » */
export const DETACHE = motDe('L02', 'détache');
/** « homme » : coup sourd, il lâche le bras et recule */
export const HOMME = motDe('L03', 'homme');
/** les projecteurs claquent : « tourne » */
export const PROJ_ON = motDe('L01', 'tourne');

// ——— Elmer ———
export const E: V3 = [RT.potence.piedsElmer[0], SUSPENDU.pieds, RT.potence.piedsElmer[2]];
export const CLES_ELMER = { tire: TIRE, detache: DETACHE };
const qElmer = (f: number): QuiQuand => ({ f, action: 'suspendu', at: E, cles: CLES_ELMER });

// ——— le technicien : placé pour que ses mains tombent sur le poignet droit d'Elmer ———
const LACET_T = 90;
const md = repereHumain('mainD', qElmer(TIRE)) ?? [E[0] - 0.4, 1.4, E[2]];
// cible locale du technicien = TIRE_CIBLE à la hauteur du poignet ; lacet 90 : local (x, z) → monde (z, −x)
export const T: V3 = [md[0] - TIRE_CIBLE[2], 0, md[2] + TIRE_CIBLE[0]];
const cibleT: V3 = [TIRE_CIBLE[0], md[1], TIRE_CIBLE[2]];
const SUITE: Etape[] = [
  { de: 0, action: 'idle' },
  { de: SHOTS.S02.from, action: 'tireMannequin', cible: cibleT, cles: { saisit: TIRE - 9 - SHOTS.S02.from, tire: TIRE - SHOTS.S02.from } },
  { de: DETACHE, action: 'figeBras', fondu: 2 },
  { de: HOMME + 2, action: 'lacheRecule', fondu: 2, cles: { lache: 3, recule: 9 } },
];
export const qTech = (f: number): QuiQuand => ({ f, sequence: SUITE, at: T, yaw: LACET_T, graine: 'tech76' });

/** position monde du poignet tenu (le bras détaché), ou null avant le détachement */
export const brasAt = (f: number) => (f >= DETACHE ? priseHumain('brasElmer', qTech(f)) : null);
/** bouche d'Elmer (pour viser son visage) */
export const boucheElmer = (f: number): V3 => repereHumain('bouche', qElmer(f)) ?? [E[0], 2.05, E[2] + 0.2];

/** une corde tendue entre deux points */
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const Corde: React.FC<{ a: V3; b: V3 }> = ({ a, b }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length();
  _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  _e.setFromQuaternion(_q);
  return (
    <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} rotation={[_e.x, _e.y, _e.z]} castShadow>
      <boxGeometry args={[0.045, L, 0.045]} />
      <meshStandardMaterial color="#b89a64" roughness={0.9} />
    </mesh>
  );
};

/** projecteurs : à moitié avant « tourne », claquent et vacillent, puis plein feu */
export function projecteurs(f: number): number {
  if (f < PROJ_ON) return 0.42;
  const k = f - PROJ_ON;
  const flick = k < 8 ? [1, 0.3, 1, 0.55, 1, 0.8, 1, 1][k] : 1;
  return flick;
}

/** le wagonnet monstre recule doucement sur la voie (il grince) */
export const wagonnetZ = (f: number) => -0.6 - 0.4 * doux(f / SHOTS.S01.to);

export const MondeC1: React.FC<{ f: number; cameraman?: boolean; proche?: boolean }> = ({ f, cameraman = true, proche = false }) => {
  const lueur = proche ? 0.24 : 0.42;
  const sans = f >= DETACHE;
  const corde = repereHumain('corde', qElmer(f));
  const bras = brasAt(f);
  return (
    <>
      <TrainFantome f={f} projecteurs={projecteurs(f)} corde={false} wagonnetZ={wagonnetZ(f)} />
      {corde ? <Corde a={corde} b={RT.potence.attache} /> : null}
      <Humain {...qElmer(f)} tenue="elmer" etat="fluo" sansBrasDroit={sans} lueur={lueur} />
      <Humain {...qTech(f)} tenue="technicien" />
      {bras ? <BrasElmer at={bras.at} rot={bras.rot} lueur={lueur} /> : null}
      {cameraman ? <Humain f={f} action="idle" tenue="spectateur" variante="2" at={[-1.75, 0, 0.3]} yaw={126} graine="cadreur" /> : null}
      {/* la lueur fluo n'éclaire pas ses voisins : une petite lumière orange devant Elmer */}
      <pointLight position={[E[0] - 0.7, 1.15, E[2] + 1.3]} color="#ff8a2a" intensity={proche ? 0.7 : 1.4} distance={3.2} decay={1.6} />
    </>
  );
};
