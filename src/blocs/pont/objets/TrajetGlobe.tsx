import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { Globe, GLOBE_R, LOOK_ESPACE, rotationPourVoir, soleil } from '../../geo/index';
import { BlocC, G, Panache, clamp, cubeUnite, matPure, memo, pop } from './outils';

// Le globe en blocs (src/blocs/geo, non modifié) tourné sur l'Atlantique et l'Amérique centrale, avec le
// voyage des blocs : un pointillé lumineux qui avance de Londres au canal de Panama, puis remonte le Pacifique
// jusqu'à la côte de Californie ; trois épingles (Londres, Panama, Californie) et un petit cargo sur le tracé.

const RAD = Math.PI / 180;
const vers = (lat: number, lon: number): THREE.Vector3 => new THREE.Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));

/** Les trois lieux du voyage (latitude, longitude). */
export const LIEUX_TRAJET = {
  londres: [51.5, -0.1] as [number, number],
  panama: [9.1, -79.7] as [number, number],
  californie: [33.8, -118.3] as [number, number],
};
// Route en mer : Manche, Atlantique, mer des Caraïbes, canal, puis le Pacifique le long du Mexique.
const ROUTE: [number, number][] = [
  LIEUX_TRAJET.londres, [49.3, -6], [43, -22], [33, -42], [23, -60], [16.5, -70], [11.5, -77], LIEUX_TRAJET.panama,
  [6.2, -81.5], [9, -89], [14.5, -99], [20.5, -108.5], [27, -116.5], LIEUX_TRAJET.californie,
];
const I_PANAMA = 7;

type Table = { pts: THREE.Vector3[]; panama: number };
/** Route échantillonnée à pas constant (vecteurs unité), et fraction du trajet où se trouve Panama. */
const table = memo((): Table => {
  const u = ROUTE.map(([la, lo]) => vers(la, lo));
  const angles = u.slice(1).map((p, i) => u[i].angleTo(p));
  const total = angles.reduce((a, b) => a + b, 0);
  const N = 240;
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= N; k++) {
    let s = (k / N) * total, i = 0;
    while (i < angles.length - 1 && s > angles[i]) s -= angles[i++];
    const t = Math.min(1, s / angles[i]);
    // interpolation sur la sphère entre deux points de passage
    const w = angles[i], a = Math.sin((1 - t) * w) / Math.sin(w), b = Math.sin(t * w) / Math.sin(w);
    pts.push(u[i].clone().multiplyScalar(a).addScaledVector(u[i + 1], b).normalize());
  }
  // un passage de lissage : les angles de la route s'arrondissent
  const lisses = pts.map((p, k) => (k < 3 || k > N - 3 ? p : pts[k - 3].clone().add(pts[k + 3]).add(p).add(p).normalize()));
  return { pts: lisses, panama: angles.slice(0, I_PANAMA).reduce((a, b) => a + b, 0) / total };
});

/** Fractions du trajet (0…1) où le pointillé atteint chaque lieu : pour caler étiquettes et sons. */
export const SEUILS_TRAJET = {
  londres: 0,
  get panama() {
    return table().panama;
  },
  californie: 1,
};

function surRoute(u: number): { p: THREE.Vector3; t: THREE.Vector3 } {
  const T = table().pts, N = T.length - 1;
  const x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x));
  const p = T[i].clone().lerp(T[i + 1], x - i).normalize();
  const t = T[i + 1].clone().sub(T[i]).normalize();
  return { p, t };
}
/** Quaternion d'un objet posé sur le globe : +Y = vers le ciel, +X = le long de la route. */
function assiette(p: THREE.Vector3, t: THREE.Vector3): THREE.Quaternion {
  const x = t.clone().sub(p.clone().multiplyScalar(t.dot(p))).normalize();
  const z = new THREE.Vector3().crossVectors(x, p);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, p, z));
}

/** Rotation du globe conseillée : l'Atlantique ouest face à la caméra. */
export const ROTATION_TRAJET = rotationPourVoir(-72);
const ALTITUDE = 4.4;

export type OptionsPointTrajet = { rotation?: number; position?: V3; echelle?: number; altitude?: number };
/**
 * Point du MONDE d'un lieu (`'londres' | 'panama' | 'californie'`) ou d'une fraction du trajet (0…1) :
 * pour y accrocher une étiquette 2D avec `project(cam, pointTrajetGlobe('panama'), W, H)`.
 */
export function pointTrajetGlobe(ou: keyof typeof LIEUX_TRAJET | number, o: OptionsPointTrajet = {}): V3 {
  const u = typeof ou === 'number' ? surRoute(ou).p : vers(...LIEUX_TRAJET[ou]);
  const r = (GLOBE_R + (o.altitude ?? ALTITUDE + 4)) * (o.echelle ?? 1);
  const rot = o.rotation ?? ROTATION_TRAJET, c = Math.cos(rot), s = Math.sin(rot);
  const [px, py, pz] = o.position ?? [0, 0, 0];
  return [px + (u.x * c + u.z * s) * r, py + u.y * r, pz + (-u.x * s + u.z * c) * r];
}

/** Look conseillé : l'espace du globe, soleil un peu plus de face pour que tout le trajet soit au jour. */
export const LOOK_TRAJET: Look = { ...LOOK_ESPACE, sunDir: soleil(-28, 30), hemiIntensity: 0.5, bloom: 0.5 };

/**
 * Caméra conseillée (format vertical) : le globe déborde un peu du cadre, Londres en haut à droite,
 * Panama en bas au centre, la Californie à gauche. `recul` > 1 éloigne (vignette).
 */
export function camTrajetGlobe(o: { position?: V3; echelle?: number; recul?: number } = {}): Cam {
  const e = o.echelle ?? 1, [px, py, pz] = o.position ?? [0, 0, 0];
  const d = vers(27, 0).multiplyScalar(600 * e * (o.recul ?? 1));
  return { pos: [px + d.x, py + d.y, pz + d.z], target: [px, py - 7 * e, pz], fov: 18.5 };
}

export type PropsTrajetGlobe = {
  /** image courante : nuages, pulsations, cargo qui danse */
  f: number;
  /** 0…1 : le pointillé avance de Londres (0) à Panama (≈ 0,62) puis à la Californie (1) */
  progres?: number;
  /** centre du globe */
  position?: V3;
  echelle?: number;
  /** rotation du globe (radians) ; défaut ROTATION_TRAJET */
  rotation?: number;
  /** opacité des nuages du globe (défaut 0 : ils cacheraient le tracé) */
  nuages?: number;
  /** petit cargo en tête du pointillé (défaut true) */
  cargo?: boolean;
  /** épingles des trois lieux (défaut true) ; elles surgissent quand le pointillé les atteint */
  epingles?: boolean;
  /** nombre de tirets (défaut 34) */
  tirets?: number;
  couleur?: string;
  atmosphere?: boolean;
  soleilDir?: V3;
};

const COULEURS_EPINGLES = { londres: '#ff4d2e', panama: '#ffd23f', californie: '#ff8a1e' };

const Epingle: React.FC<{ lieu: keyof typeof LIEUX_TRAJET; u: number; f: number }> = ({ lieu, u, f }) => {
  if (u <= 0) return null;
  const p = vers(...LIEUX_TRAJET[lieu]);
  const q = assiette(p, new THREE.Vector3(0, 1, 0).cross(p).normalize());
  const [sx, sy] = pop(u);
  const c = COULEURS_EPINGLES[lieu];
  const bat = 0.5 + 0.5 * Math.sin(f * 0.25 + lieu.length);
  const onde = ((f + lieu.length * 9) % 34) / 34;
  return (
    <group position={p.clone().multiplyScalar(GLOBE_R + 1.2)} quaternion={q} scale={[sx, sy, sx]}>
      <mesh geometry={cubeUnite()} material={matPure('#fff3d6', 1.3)} position={[0, 2.6, 0]} scale={[0.7, 5.2, 0.7]} />
      <mesh geometry={cubeUnite()} material={matPure(c, Math.round((1.15 + 0.35 * bat) * 10) / 10)} position={[0, 6.8 + 0.35 * bat, 0]} scale={[3.8, 3.8, 3.8]} />
      <mesh geometry={cubeUnite()} material={matPure('#fff6dc', 1.5)} position={[-0.9, 7.9 + 0.35 * bat, 1.6]} scale={[1.1, 1.0, 1.0]} />
      {/* onde carrée au sol */}
      {u >= 1
        ? [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b], k) => {
            const r = 1.4 + onde * 4.2, e = 0.5 * (1 - onde);
            return <mesh key={k} geometry={cubeUnite()} material={matPure(c, 1.2)} position={[a * r, 0.5, b * r]} scale={a ? [e, 0.3, 2 * r + e] : [2 * r + e, 0.3, e]} />;
          })
        : null}
    </group>
  );
};

const MiniCargo: React.FC<{ u: number; f: number }> = ({ u, f }) => {
  const { p, t } = surRoute(u);
  const q = assiette(p, t);
  const houle = 5 * Math.sin(f * 0.19), saut = 0.25 * Math.sin(f * 0.23);
  return (
    <group position={p.clone().multiplyScalar(GLOBE_R + ALTITUDE + 1.5 + saut)} quaternion={q}>
      <G rot={[houle * 0.6, 0, houle]} scale={1.7}>
        <BlocC at={[0, 0.2, 0]} size={[5.2, 1.3, 2.0]} c="#1f2833" />
        <BlocC at={[2.9, 0.3, 0]} size={[0.9, 1.1, 1.3]} c="#1f2833" />
        <BlocC at={[0.2, -0.55, 0]} size={[5.6, 0.4, 2.04]} c="#b03a2b" />
        <BlocC at={[-1.6, 1.5, 0]} size={[1.5, 1.4, 1.7]} c="#f0ece0" />
        <BlocC at={[-1.7, 2.7, 0]} size={[0.7, 1.1, 0.7]} c="#c3402c" />
        <BlocC at={[-1.7, 3.3, 0]} size={[0.74, 0.3, 0.74]} c="#22252a" />
        {/* les blocs de granit sur le pont */}
        <BlocC at={[0.6, 1.25, 0]} size={[1.5, 0.8, 1.5]} c="#b4b8be" />
        <BlocC at={[2.0, 1.15, 0]} size={[1.1, 0.6, 1.3]} c="#a6aab1" />
        <BlocC at={[0.7, 1.95, 0]} size={[0.9, 0.6, 0.9]} c="#bfc3c8" />
        <Panache f={f} origine={[-1.7, 3.6, 0]} n={5} vie={30} vitesse={[-2.2, 1.6, 0]} disperse={0.4} taille={[0.5, 1.3]} couleurs={['#e6e6e6', '#cfcfcf']} />
        {/* sillage blanc */}
        <Panache f={f} origine={[-3.0, -0.4, 0]} etendue={[0, 0, 0.7]} n={6} vie={26} vitesse={[-3.0, 0, 0]} disperse={[0.4, 0, 0.5]} taille={[0.9, 0.2]} couleurs={['#ffffff', '#dff0f4']} graine={4} lueur={0.4} />
      </G>
    </group>
  );
};

export const TrajetGlobe: React.FC<PropsTrajetGlobe> = ({
  f, progres = 1, position = [0, 0, 0], echelle = 1, rotation = ROTATION_TRAJET, nuages = 0, cargo = true, epingles = true, tirets = 34, couleur = '#fff3c9', atmosphere = true, soleilDir = LOOK_TRAJET.sunDir,
}) => {
  const u = clamp(progres);
  const tete = u * tirets;
  const seuilPanama = table().panama;
  const traits: React.ReactNode[] = [];
  for (let k = 0; k < tirets && k < tete; k++) {
    const { p, t } = surRoute((k + 0.5) / tirets);
    const [sx, sy] = pop((tete - k) / 2.2);
    // le tiret le plus récent brille plus fort ; les autres palpitent doucement, en vague
    const frais = Math.max(0, 1 - (tete - k) / 5);
    const force = 1.15 + 0.7 * frais + 0.12 * Math.sin(f * 0.3 - k * 0.7);
    traits.push(
      <mesh key={k} geometry={cubeUnite()} material={matPure(couleur, Math.round(force * 12) / 12)} position={p.clone().multiplyScalar(GLOBE_R + ALTITUDE)} quaternion={assiette(p, t)} scale={[2.5 * sx, 0.7 * sy, 1.25 * sx]} />,
    );
  }
  return (
    <group position={position} scale={echelle}>
      <Globe f={f} rotation={rotation} nuages={nuages} atmosphere={atmosphere} soleil={soleilDir} />
      <group rotation={[0, rotation, 0]}>
        {traits}
        {epingles ? (
          <>
            <Epingle lieu="londres" u={u / 0.04} f={f} />
            <Epingle lieu="panama" u={(u - seuilPanama + 0.02) / 0.05} f={f} />
            <Epingle lieu="californie" u={(u - 0.965) / 0.035} f={f} />
          </>
        ) : null}
        {cargo && u > 0.005 && u < 0.985 ? <MiniCargo u={u} f={f} /> : null}
      </group>
    </group>
  );
};
