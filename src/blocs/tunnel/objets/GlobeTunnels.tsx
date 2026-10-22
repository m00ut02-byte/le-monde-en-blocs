import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { Globe, GLOBE_R, LOOK_ESPACE, rotationPourVoir, soleil } from '../../geo/index';
import { Halo, clamp, cubeUnite, lerp, matPure, matX, pop } from './outils';

// Le globe en blocs de `geo/` (non modifié, rayon 60) transpercé de tunnels rectilignes : des barres lumineuses
// dessinées « aux rayons X » (par-dessus le globe : on les voit à travers), une margelle carrée à chaque bout,
// un point qui glisse dans chacun. Même méthode et même caméra lointaine que `pont/objets/TrajetGlobe`.

const RAD = Math.PI / 180;
const vers = (lat: number, lon: number): THREE.Vector3 => new THREE.Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));

/** Lieux connus (latitude, longitude). */
export const LIEUX_TUNNELS = {
  paris: [48.85, 2.35], tokyo: [35.68, 139.69], leCap: [-33.9, 18.4], pekin: [39.9, 116.4], moscou: [55.75, 37.6],
  singapour: [1.35, 103.8], delhi: [28.6, 77.2], sydney: [-33.9, 151.2], newYork: [40.7, -74], rio: [-22.9, -43.2],
} satisfies Record<string, [number, number]>;
export type Lieu = keyof typeof LIEUX_TUNNELS | [number, number];
export type TunnelGlobe = {
  de: Lieu;
  /** arrivée ; absent = l'antipode (tunnel par le centre) */
  a?: Lieu;
  /** 0…1 : la barre se trace du départ vers l'arrivée (défaut 1) */
  trace?: number;
  /** 0…1 : position du point qui glisse (linéaire le long du tunnel) ; absent = pas de point */
  point?: number;
  /** longueur de barre qui dépasse du globe à chaque bout (défaut 0 ; 18 pour le « trait qui transperce ») */
  depasse?: number;
  couleur?: string;
  /** épaisseur de CETTE barre (défaut : la prop `epaisseur` du globe) */
  epaisseur?: number;
};

/** S01 : le trait qui transperce le globe de la France à son antipode (à voir avec `camGlobeTunnels({ lat: -22 })`). */
export const TRAIT_S01: TunnelGlobe = { de: [47, 2], depasse: 18, couleur: '#ffe27a', epaisseur: 3 };
/** S11 : Paris → Tokyo d'abord, puis trois autres tunnels dans tous les sens. */
export const TUNNELS_S11: TunnelGlobe[] = [
  { de: 'paris', a: 'tokyo', couleur: '#fff3c9' },
  { de: 'leCap', a: 'pekin', couleur: '#8ff0ff' },
  { de: 'moscou', a: 'singapour', couleur: '#ffb0e0' },
  { de: 'delhi', a: 'sydney', couleur: '#b8ff9a' },
];
/** Mouvement réel d'une chute dans un tunnel (part lentement, fonce au milieu, arrive à l'arrêt) : u 0…1 → position 0…1. */
export const glisse = (u: number) => (1 - Math.cos(Math.PI * clamp(u))) / 2;

/** Rotation du globe conseillée : S11 (l'Asie de face, Paris à gauche, Tokyo à droite) et S01 (l'Europe et l'Afrique de face). */
export const ROTATION_TUNNELS = rotationPourVoir(72);
export const ROTATION_TRAIT = rotationPourVoir(4);
const ALT = 2.6;

const coord = (l: Lieu): [number, number] => (typeof l === 'string' ? (LIEUX_TUNNELS[l] as [number, number]) : l);
function bouts(tu: TunnelGlobe): [THREE.Vector3, THREE.Vector3] {
  const a = vers(...coord(tu.de)).multiplyScalar(GLOBE_R + ALT);
  return [a, tu.a ? vers(...coord(tu.a)).multiplyScalar(GLOBE_R + ALT) : a.clone().negate()];
}

export type OptionsPointGlobe = { rotation?: number; position?: V3; echelle?: number; altitude?: number };
function versMonde(u: THREE.Vector3, o: OptionsPointGlobe): V3 {
  const e = o.echelle ?? 1, rot = o.rotation ?? ROTATION_TUNNELS, c = Math.cos(rot), s = Math.sin(rot);
  const [px, py, pz] = o.position ?? [0, 0, 0];
  return [px + (u.x * c + u.z * s) * e, py + u.y * e, pz + (-u.x * s + u.z * c) * e];
}
/** Point du MONDE au-dessus d'un lieu (`altitude` 9 par défaut) : pour une étiquette avec `project(cam, pointLieuGlobe('paris'), W, H)`. */
export function pointLieuGlobe(lieu: Lieu, o: OptionsPointGlobe = {}): V3 {
  return versMonde(vers(...coord(lieu)).multiplyScalar(GLOBE_R + (o.altitude ?? 9)), o);
}
/** Point du MONDE à la fraction `u` (0 = départ, 1 = arrivée) d'un tunnel : pour y accrocher une pastille « 42 ». */
export function pointTunnelGlobe(tu: TunnelGlobe, u: number, o: OptionsPointGlobe = {}): V3 {
  const [a, b] = bouts(tu);
  return versMonde(a.clone().lerp(b, u), o);
}

/** Look conseillé (celui du trajet de la vidéo 5 : tout le disque au jour), étoiles du kit allumées. */
export const LOOK_GLOBE_TUNNELS: Look = { ...LOOK_ESPACE, sunDir: soleil(-28, 30), hemiIntensity: 0.55, bloom: 0.5, etoiles: 1 };

/**
 * Caméra lointaine conseillée (format vertical). `recul` 1,3 : le globe remplit 85 % de la largeur ; `lat` :
 * latitude d'où l'on regarde (27 pour S11 ; −22 pour S01, le trait est alors presque vertical à l'image) ;
 * `monte` : décalage du globe vers le haut de l'image, en unités (défaut 20).
 */
export function camGlobeTunnels(o: { position?: V3; echelle?: number; recul?: number; lat?: number; monte?: number } = {}): Cam {
  const e = o.echelle ?? 1, [px, py, pz] = o.position ?? [0, 0, 0];
  const d = vers(o.lat ?? 27, 0).multiplyScalar(600 * e * (o.recul ?? 1.3));
  return { pos: [px + d.x, py + d.y, pz + d.z], target: [px, py - (o.monte ?? 20) * e, pz], fov: 18.5 };
}

const HAUT = new THREE.Vector3(0, 1, 0);
const Barre: React.FC<{ o: THREE.Vector3; dir: THREE.Vector3; q: THREE.Quaternion; s0: number; s1: number; ep: number; m: THREE.Material }> = ({ o, dir, q, s0, s1, ep, m }) =>
  s1 - s0 < 0.01 ? null : <mesh geometry={cubeUnite()} material={m} position={o.clone().addScaledVector(dir, (s0 + s1) / 2)} quaternion={q} scale={[ep, s1 - s0, ep]} renderOrder={10} />;

const Margelle: React.FC<{ p: THREE.Vector3; u: number; f: number; couleur: string; k: number }> = ({ p, u, f, couleur, k }) => {
  const [sx, sy] = pop(u);
  if (sx <= 0) return null;
  const n = p.clone().normalize();
  const bat = 0.5 + 0.5 * Math.sin(f * 0.27 + k * 1.9);
  return (
    <group position={p} quaternion={new THREE.Quaternion().setFromUnitVectors(HAUT, n)} scale={[sx, sy, sx]}>
      <mesh geometry={cubeUnite()} material={matPure(couleur, Math.round((1.15 + 0.3 * bat) * 10) / 10)} scale={[6, 1.2, 6]} />
      <mesh geometry={cubeUnite()} material={matPure('#0c0606')} position={[0, 0.1, 0]} scale={[3.6, 1.2, 3.6]} />
    </group>
  );
};

export type PropsGlobeTunnels = {
  /** image courante (pulsations, points qui tournent) */
  f: number;
  /** les tunnels à dessiner (voir TRAIT_S01, TUNNELS_S11) */
  tunnels: TunnelGlobe[];
  /** rotation du globe (radians) ; défaut ROTATION_TUNNELS */
  rotation?: number;
  position?: V3;
  echelle?: number;
  /** opacité des nuages (défaut 0 : ils cacheraient les margelles) */
  nuages?: number;
  atmosphere?: boolean;
  soleilDir?: V3;
  /** épaisseur des barres (défaut 2) */
  epaisseur?: number;
};

export const GlobeTunnels: React.FC<PropsGlobeTunnels> = ({ f, tunnels, rotation = ROTATION_TUNNELS, position = [0, 0, 0], echelle = 1, nuages = 0, atmosphere = true, soleilDir = LOOK_GLOBE_TUNNELS.sunDir, epaisseur = 2 }) => (
  <group position={position} scale={echelle}>
    <Globe f={f} rotation={rotation} nuages={nuages} atmosphere={atmosphere} soleil={soleilDir} />
    <group rotation={[0, rotation, 0]}>
      {tunnels.map((tu, k) => {
        const tr = clamp(tu.trace ?? 1);
        if (tr <= 0) return null;
        const [a, b] = bouts(tu);
        const dir = b.clone().sub(a), L = dir.length();
        dir.multiplyScalar(1 / L);
        const q = new THREE.Quaternion().setFromUnitVectors(HAUT, dir);
        const ep = tu.epaisseur ?? epaisseur, dep = tu.depasse ?? 0, c = tu.couleur ?? '#fff3c9';
        const s1 = lerp(-dep, L + dep, tr);
        const vif = matX(c, 1.5), dedans = matX(c, Math.round((1.02 + 0.1 * Math.sin(f * 0.25 + k)) * 20) / 20, 0.9);
        const P = tu.point === undefined ? null : a.clone().addScaledVector(dir, L * clamp(tu.point));
        return (
          <React.Fragment key={k}>
            <Barre o={a} dir={dir} q={q} s0={-dep} s1={Math.min(0, s1)} ep={ep} m={vif} />
            <Barre o={a} dir={dir} q={q} s0={0} s1={Math.min(L, s1)} ep={ep} m={dedans} />
            <Barre o={a} dir={dir} q={q} s0={L} s1={s1} ep={ep} m={vif} />
            <Margelle p={a} u={(s1 + 2) / 6} f={f} couleur={c} k={k} />
            <Margelle p={b} u={(s1 - L + 4) / 6} f={f} couleur={c} k={k + 5} />
            {P ? (
              <>
                <mesh geometry={cubeUnite()} material={matX('#3a1408')} position={P} quaternion={q} scale={4.6} renderOrder={11} />
                <mesh geometry={cubeUnite()} material={matX('#ff7a1a', 1.5)} position={P} quaternion={q} scale={3.6} renderOrder={12} />
                <Halo at={[P.x, P.y, P.z]} taille={15} couleur="#ffb060" opacite={0.6} profondeur={false} ordre={13} />
              </>
            ) : null}
          </React.Fragment>
        );
      })}
    </group>
  </group>
);
