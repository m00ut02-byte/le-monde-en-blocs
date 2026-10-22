import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { DESERT_JOUR, mixLook } from '../../../kit/saisons';
import { Atmosphere, Globe, GLOBE_R, LOOK_ESPACE, rotationPourVoir, soleil } from '../../../geo/index';
import { geometrieSol, solButtes, RAYON_SOL } from './sol';
import { champ3D, geometrieArbuste, geometrieButte, matCouleurs } from './buttes';
import { casesGB, CASE_GB } from './contours';

// Dézoom continu de 50 m à 20 000 km au-dessus de la zone des buttes (Nord-Est du Brésil).
//
// Principe : la scène est REMISE À L'ÉCHELLE à chaque image (k = H0 / altitude unités par mètre), la caméra
// reste à H0 = 100 unités au-dessus du sol : aucun problème de profondeur ni de précision, du grain de terre au
// globe entier. Le repère est le plan tangent au centre de la zone : +x = est, +z = sud (nord = −z), sol à y = 0.
// La Terre en blocs de `geo/` (non modifiée) est tournée pour que la zone soit à son sommet.

/** Centre de la zone des buttes (degrés) et sa surface (km²). */
export const ZONE_LAT = -8.6;
export const ZONE_LON = -40.2;
export const ZONE_KM2 = 230_000;
/** Hauteur de la caméra au-dessus du sol, en unités de scène (constante). */
export const H0 = 100;
const RAD = Math.PI / 180;
const M_BLOC = 6_371_000 / GLOBE_R; // mètres par bloc du globe
const R_SOL = (GLOBE_R + 1.08) * M_BLOC; // rayon du sol de la zone (dessus des terres + un rien)
const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lg = Math.log10;
/** Unités de scène par mètre à cette altitude. */
export const echelleOrbite = (altitude: number) => H0 / bornerAlt(altitude);
const bornerAlt = (a: number) => Math.min(2e7, Math.max(20, a));

/** Soleil commun du sol et de l'espace (vient de l'ouest-sud-ouest, 40° de haut). */
export const SOLEIL_ECHELLE: V3 = soleil(-60, 40);

/** Plein jour au-dessus de la caatinga (ciel bleu pâle, brume de chaleur au loin). */
export const LOOK_ORBITE_SOL: Look = {
  ...DESERT_JOUR,
  sunDir: SOLEIL_ECHELLE,
  sunIntensity: 3.6,
  skyLight: '#c9daf2',
  groundLight: '#b08c62',
  hemiIntensity: 0.5,
  horizon: '#d8e2ea',
  zenith: '#3a7fd8',
  fog: '#dcd6c6',
  fogNear: 700,
  fogFar: 3900,
  brumeCiel: 0.12,
  exposure: 0.9,
  saturation: 0.16,
  contrast: 0.12,
};
/** Espace : noir, étoiles, même soleil. */
export const LOOK_ORBITE_ESPACE: Look = { ...LOOK_ESPACE, sunDir: SOLEIL_ECHELLE, etoiles: 1, fogNear: 6000, fogFar: 9000, exposure: 1.0, brumeCiel: 0 };

/** Le look à cette altitude (du jour à l'espace entre 25 et 450 km). */
export function lookOrbite(altitude: number): Look {
  return mixLook(LOOK_ORBITE_SOL, LOOK_ORBITE_ESPACE, lisse(lg(25e3), lg(450e3), lg(bornerAlt(altitude))));
}

// inclinaison de la caméra (degrés sous l'horizontale) selon log10(altitude)
// de 1 500 à 12 000 km la caméra se relève juste assez pour garder le limbe de la Terre en haut du cadre
const INCL: [number, number][] = [[1.7, 24], [2.6, 38], [3.5, 66], [4.5, 85], [5.5, 85], [5.9, 74], [6.18, 53], [6.3, 55], [6.54, 64], [6.7, 70], [7.0, 82], [7.08, 84], [7.3, 88]];
/** Inclinaison conseillée (degrés sous l'horizontale) à cette altitude. */
export function inclinaisonOrbite(altitude: number): number {
  const l = lg(bornerAlt(altitude));
  if (l <= INCL[0][0]) return INCL[0][1];
  for (let i = 1; i < INCL.length; i++) {
    if (l <= INCL[i][0]) {
      const [l0, a0] = INCL[i - 1], [l1, a1] = INCL[i];
      const t = (l - l0) / (l1 - l0);
      return a0 + (a1 - a0) * (t * t * (3 - 2 * t));
    }
  }
  return INCL[INCL.length - 1][1];
}

/**
 * Caméra de VueOrbite : à H0 au-dessus du sol, regarde le centre de la zone, vers le nord.
 * @param o.inclinaison degrés sous l'horizontale (défaut : inclinaisonOrbite) ; o.cap degrés (0 = vers le nord,
 *   90 = vers l'est) ; o.fov (défaut 45) ; o.decale : la cible glisse de (x, z) × H0 dans le plan (cadrage).
 */
export function camOrbite(altitude: number, o: { inclinaison?: number; cap?: number; fov?: number; decale?: [number, number] } = {}): Cam {
  const inc = Math.min(89, Math.max(5, o.inclinaison ?? inclinaisonOrbite(altitude))) * RAD;
  const cap = (o.cap ?? 0) * RAD;
  const recul = H0 / Math.tan(inc);
  const [dx, dz] = o.decale ?? [0, 0];
  const t: V3 = [dx * H0, 0, dz * H0];
  return { pos: [t[0] - Math.sin(cap) * recul, H0, t[2] + Math.cos(cap) * recul], target: t, fov: o.fov ?? 45 };
}

/** Props d'ombres du Stage pour VueOrbite (couvre les buttes en 3D). */
export function ombresOrbite(altitude: number): { shadowSize: number; shadowCenter: V3 } {
  const a = bornerAlt(altitude);
  const k = H0 / a;
  // en altitude : aucune ombre (le globe en blocs se strie sous la carte d'ombres) — le cadre d'ombre est envoyé dans le vide
  if (a > 2e5) return { shadowSize: 10, shadowCenter: [0, 6000, 0] };
  return { shadowSize: Math.min(700, Math.max(60, rayon3D(a) * k * 1.05)), shadowCenter: [0, 0, 0] };
}

/** Rayon (m) des buttes en 3D autour du centre (0 au-dessus de 2,4 km d'altitude). */
const rayon3D = (a: number) => Math.min(700, Math.max(160, a * 8)) * (1 - lisse(1200, 2400, a));

const tmp = new THREE.Object3D();
const HAUT = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** Buttes et arbustes en 3D (mètres), aplatis vers le bord de leur disque, absents en altitude. */
const Buttes3D: React.FC<{ r3: number; degonfle?: number; centre?: [number, number]; rayon?: number; fin?: [number, number, number] }> = ({
  r3, degonfle = 1, centre = [0, 0], rayon = 720, fin = [0, 60, 170],
}) => {
  const ch = useMemo(() => champ3D(centre[0], centre[1], rayon, fin[0], fin[1], fin[2]), [centre[0], centre[1], rayon, fin[0], fin[1], fin[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  const rf = useRef<THREE.InstancedMesh>(null), rg = useRef<THREE.InstancedMesh>(null), ra = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const poser = (m: THREE.InstancedMesh | null, liste: typeof ch.fines) => {
      if (!m) return;
      liste.forEach((b, i) => {
        const d = Math.hypot(b.x - centre[0], b.z - centre[1]);
        const s = 1 - lisse(r3 * 0.72, r3, d);
        if (s <= 0.001) return m.setMatrixAt(i, ZERO);
        tmp.position.set(b.x, 0, b.z);
        tmp.quaternion.identity();
        const k = b.rayon / 4.5;
        tmp.scale.set(k, (b.hauteur / 2.5) * s * degonfle + 0.001, k);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    };
    poser(rf.current, ch.fines);
    poser(rg.current, ch.grosses);
    const m = ra.current;
    if (m) {
      ch.arbustes.forEach((a, i) => {
        const d = Math.hypot(a.x - centre[0], a.z - centre[1]);
        const s = 1 - lisse(r3 * 0.72, r3, d);
        if (s <= 0.001) return m.setMatrixAt(i, ZERO);
        tmp.position.set(a.x, 0, a.z);
        tmp.rotation.set(0, a.rot, 0);
        tmp.scale.set(a.s, a.s * s, a.s);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  }, [ch, r3, degonfle, centre[0], centre[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const mat = matCouleurs();
  return (
    <>
      <instancedMesh ref={rf} args={[geometrieButte(0.25), mat, ch.fines.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={rg} args={[geometrieButte(0.75), mat, ch.grosses.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={ra} args={[geometrieArbuste(), mat, ch.arbustes.length]} castShadow receiveShadow frustumCulled={false} />
    </>
  );
};
export { Buttes3D };

/** Silhouette de la Grande-Bretagne en blocs blancs (mètres, plan tangent, suit la courbure). */
const ContourGB: React.FC<{ contour: number; f: number; altitude: number }> = ({ contour, f, altitude }) => {
  const cases = casesGB();
  const bords = useMemo(() => cases.filter((c) => c.bord), [cases]);
  const dedans = useMemo(() => cases.filter((c) => !c.bord), [cases]);
  const rb = useRef<THREE.InstancedMesh>(null), ri = useRef<THREE.InstancedMesh>(null);
  const matB = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#dfe8ff'), emissiveIntensity: 0.55, roughness: 0.8 }), []);
  const matI = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.35, transparent: true, opacity: 0.32, depthWrite: false, roughness: 1 }), []);
  const boite = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), []);
  useLayoutEffect(() => {
    const poser = (m: THREE.InstancedMesh | null, liste: typeof cases, haut: number) => {
      if (!m) return;
      liste.forEach((c, i) => {
        const q = Math.min(1, Math.max(0, (contour * 1.35 - c.ordre) / 0.35));
        if (q <= 0) return m.setMatrixAt(i, ZERO);
        // pose avec rebond : tombe de haut, s'écrase, se redresse
        const chute = (1 - Math.min(1, q / 0.45)) ** 2;
        const rebond = q > 0.45 ? Math.sin(((q - 0.45) / 0.55) * Math.PI) * Math.exp(-((q - 0.45) / 0.55) * 2.2) : 0;
        const sy = 1 - rebond * 0.35, sxz = 1 + rebond * 0.15;
        // posée exactement sur la sphère (même enroulement que le sol), un rien au-dessus
        const d = Math.hypot(c.x, c.z), th = d / R_SOL;
        const ux = d > 0 ? c.x / d : 0, uz = d > 0 ? c.z / d : 0;
        const nrm = new THREE.Vector3(ux * Math.sin(th), Math.cos(th), uz * Math.sin(th));
        const lev = 1500 + Math.min(altitude * 0.0015, 25000) + chute * 90000;
        tmp.position.set(ux * R_SOL * Math.sin(th) + nrm.x * lev, -2 * R_SOL * Math.sin(th / 2) ** 2 + nrm.y * lev, uz * R_SOL * Math.sin(th) + nrm.z * lev);
        tmp.quaternion.setFromUnitVectors(HAUT, nrm);
        tmp.scale.set(CASE_GB * sxz * 0.96, haut * sy, CASE_GB * sxz * 0.96);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    };
    poser(rb.current, bords, 9000 + 2500 * Math.sin(f * 0.15));
    poser(ri.current, dedans, 2500);
  }, [contour, f, altitude, bords, dedans]); // eslint-disable-line react-hooks/exhaustive-deps
  if (contour <= 0) return null;
  return (
    <>
      <instancedMesh ref={rb} args={[boite, matB, bords.length]} frustumCulled={false} renderOrder={6} />
      <instancedMesh ref={ri} args={[boite, matI, dedans.length]} frustumCulled={false} renderOrder={7} />
    </>
  );
};

export type PropsVueOrbite = {
  /** numéro d'image (nuages, respiration du contour) */
  f: number;
  /** altitude de la caméra en mètres, de 50 à 20 000 000 (la caméra : camOrbite(altitude)) */
  altitude: number;
  /** 0…1 : la silhouette de la Grande-Bretagne se pose, du nord au sud, en blocs blancs (même échelle) */
  contour?: number;
  /** degrés : la Terre a tourné de tant vers l'ouest (S02 : de −70 à 0, le Brésil arrive face à la caméra) */
  tour?: number;
  /** force de la teinte roux franc de la zone vue de haut (défaut : automatique selon l'altitude) */
  tache?: number;
  /** nuages du globe en blocs (défaut 0 : leurs gros blocs isolés faisaient taches) */
  nuages?: number;
};

/** Le dézoom : sol aux buttes (3D près, motif de points plus haut), zone en tache sur le globe en blocs. */
export const VueOrbite: React.FC<PropsVueOrbite> = ({ f, altitude, contour = 0, tour = 0, tache, nuages }) => {
  const a = bornerAlt(altitude);
  const k = H0 / a;
  const sol = solButtes('orbite');
  const r3 = rayon3D(a);
  const U = sol.u;
  U.uCourbure.value = 1 / (2 * R_SOL);
  U.uRayonT.value = R_SOL;
  U.uDetail.value = 1;
  U.uZoneOn.value = 1;
  U.uTache.value = tache ?? 0.8 * lisse(lg(400e3), lg(3e6), lg(a));
  U.uMer.value = 1 - lisse(1.3e7, 1.8e7, a);
  U.uTerre.value = 1 - lisse(1.3e7, 1.8e7, a);
  U.uBordDebut.value = 1e9;
  U.uBordFin.value = 2e9;
  U.uR3D.value = r3;
  U.uLat0.value = ZONE_LAT;
  U.uLon0.value = ZONE_LON;
  U.uMasqueOn.value = 1;
  U.uOmbre.value = 1;
  U.uSoleil.value.set(...SOLEIL_ECHELLE).normalize();
  // sous 12 500 km : la Terre lisse (le sol enroulé) ; au-dessus, le globe en blocs de geo/ prend le relais
  const globe = a > 1.25e7;
  const nu = nuages ?? 0;
  // la Terre tournée : zone au sommet, nord vers −z ; `tour` la fait tourner autour de son axe
  const inclin = (ZONE_LAT - 90) * RAD;
  const axe = useMemo(() => new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), inclin), [inclin]);
  const qTour = useMemo(() => new THREE.Quaternion().setFromAxisAngle(axe, -tour * RAD), [axe, tour]);
  const centreM = -R_SOL;
  return (
    <group scale={k}>
      {globe ? (
        <group position={[0, centreM, 0]} scale={M_BLOC}>
          <group rotation={[inclin, 0, 0]}>
            <Globe f={f} rotation={rotationPourVoir(ZONE_LON) - tour * RAD} nuages={nu} atmosphere={false} soleil={SOLEIL_ECHELLE} />
          </group>
        </group>
      ) : null}
      {a > 1.3e6 ? (
        <group position={[0, centreM, 0]} scale={M_BLOC}>
          <Atmosphere rayon={R_SOL / M_BLOC} soleil={SOLEIL_ECHELLE} force={lisse(1.3e6, 3e6, a)} />
        </group>
      ) : null}
      <group position={[0, centreM, 0]}>
        <group quaternion={qTour}>
          <group position={[0, -centreM, 0]}>
            <mesh geometry={geometrieSol()} material={sol.materiau} receiveShadow renderOrder={1} frustumCulled={false} />
            {r3 > 1 ? <Buttes3D r3={r3} /> : null}
            <ContourGB contour={contour} f={f} altitude={a} />
          </group>
        </group>
      </group>
    </group>
  );
};
