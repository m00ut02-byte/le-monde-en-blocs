import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { Bulles } from '../../persos/humain/plongeurTenue';

// Objets des plongeurs de la vidéo 9. Lampe, AppareilPhoto, Rateau et Bulles sont ceux que le Humain tient (définis dans
// persos/humain/plongeurTenue.tsx, unités du Humain : à poser dans un groupe scale={10} pour le monde de la vidéo 9, ou
// à utiliser tels quels avec une `taille`). La Soucoupe est en unités du MONDE (1 = 10 cm). Notice : notices/plongeurs.md.
export { Lampe, AppareilPhoto, Rateau, Bulles } from '../../persos/humain/plongeurTenue';
export type { LampeProps, BullesProps } from '../../persos/humain/plongeurTenue';

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Diamètre de la soucoupe à `taille` 1 (unités du monde : 4 = 40 cm). */
export const SOUCOUPE_DIAMETRE = 4;
export type TrajetSoucoupe = { de: V3; a: V3; debut: number; duree: number };
/** Position de la soucoupe à l'image f sur son trajet (départ en douceur, petit zigzag, arrivée en trombe). */
export function posSoucoupe(f: number, t: TrajetSoucoupe): V3 {
  const u = Math.max(0, Math.min(1, (f - t.debut) / t.duree));
  const k = u < 0.25 ? 0.4 * ease(u / 0.25) * 0.25 : 0.1 + 0.9 * Math.pow((u - 0.25) / 0.75, 1.6);
  const p = lerp3(t.de, t.a, k);
  return [p[0], p[1] + 0.35 * Math.sin(f * 0.45) * (1 - u * 0.5), p[2] + 0.25 * Math.sin(f * 0.3)];
}

const NUANCES = ['#ffd000', '#ff1e3c', '#00b4ff', '#ff00c8'];
/**
 * Mini-soucoupe volante en blocs (comique) : coque grise en octogone, dôme à hublot lumineux avec un petit pilote vert,
 * feux du bord qui tournent, lumière sous le ventre ; elle oscille. Avec `trajet`, elle file de `de` à `a` en se penchant
 * dans le sens de la course et laisse une traînée de bulles. Unités du MONDE (1 = 10 cm). Origine = centre de la coque.
 */
export const Soucoupe: React.FC<{ f: number; at?: V3; yaw?: number; taille?: number; hublot?: number; trajet?: TrajetSoucoupe; bulles?: boolean; lumiere?: boolean }> = ({
  f,
  at = [0, 0, 0],
  yaw = 0,
  taille = 1,
  hublot = 1,
  trajet,
  bulles = true,
  lumiere = true,
}) => {
  const mats = useMemo(
    () => ({
      dome: new THREE.MeshStandardMaterial({ color: '#0fb8e8', emissive: '#0aa8e0', emissiveIntensity: 0.5, transparent: true, opacity: 0.4, roughness: 0.05, depthWrite: false }),
      ventre: new THREE.MeshBasicMaterial({ color: new THREE.Color('#7dff5a').multiplyScalar(2.4), toneMapped: false }),
      bord: new THREE.MeshBasicMaterial({ color: new THREE.Color('#e6f6ff').multiplyScalar(1.15), toneMapped: false }),
      pilote: new THREE.MeshBasicMaterial({ color: new THREE.Color('#38d020').multiplyScalar(0.85), toneMapped: false }),
      feux: NUANCES.map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), toneMapped: false })),
      eteint: new THREE.MeshStandardMaterial({ color: '#1c2028', roughness: 0.4 }),
    }),
    [],
  );
  mats.dome.emissiveIntensity = (0.25 + 0.35 * hublot) * (0.85 + 0.15 * Math.sin(f * 0.7));
  const pos = trajet ? posSoucoupe(f, trajet) : at;
  // penchée dans le sens de la course
  let lacet = yaw, tangage = 4 * Math.sin(f * 0.2), roulis = 5 * Math.sin(f * 0.27);
  if (trajet) {
    const a = posSoucoupe(f - 1, trajet), b = posSoucoupe(f + 1, trajet);
    const v: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const vh = Math.hypot(v[0], v[2]);
    if (vh > 0.01) {
      lacet = (Math.atan2(v[0], v[2]) * 180) / Math.PI;
      tangage += Math.min(22, vh * 18);
    }
  }
  const s = SOUCOUPE_DIAMETRE / 3;
  const N = 12;
  const tour = Math.floor(f / 3);
  // métal gris foncé à bandes plus sombres, bord clair net (contour lisible sur le bleu)
  const coque = '#3d4655', bande = '#232832', coque3 = '#4c5666';
  const oct = (w: number, h: number, y: number, c: string | THREE.Material) => {
    const b = (size: V3) =>
      typeof c === 'string' ? <Box size={size} at={[0, y, 0]} color={c} /> : <mesh position={[0, y, 0]} material={c}><boxGeometry args={size} /></mesh>;
    return (
      <>
        {b([w, h, w * 0.42])}
        {b([w * 0.42, h, w])}
        <group rotation={[0, Math.PI / 4, 0]}>{b([w * 0.72, h, w * 0.72])}</group>
      </>
    );
  };
  return (
    <>
      <group position={pos} scale={taille * s}>
        <Joint rot={[tangage, lacet, roulis]}>
          {oct(3.08, 0.06, 0, mats.bord)}
          {oct(2.96, 0.24, 0, coque)}
          {oct(2.5, 0.08, -0.15, bande)}
          {oct(2.2, 0.18, -0.24, coque)}
          {oct(2.15, 0.07, 0.15, bande)}
          {oct(2.0, 0.16, 0.24, coque3)}
          <mesh position={[0, -0.34, 0]} material={mats.ventre}>
            <boxGeometry args={[0.7, 0.04, 0.7]} />
          </mesh>
          {/* petit pilote vert sous le dôme */}
          <mesh position={[0, 0.52, 0]} material={mats.pilote} renderOrder={4}>
            <boxGeometry args={[0.38, 0.36, 0.36]} />
          </mesh>
          <Box size={[0.1, 0.1, 0.02]} at={[0.09, 0.56, 0.185]} color="#050505" />
          <Box size={[0.1, 0.1, 0.02]} at={[-0.09, 0.56, 0.185]} color="#050505" />
          <mesh position={[0.1, 0.76, 0]} material={mats.pilote}><boxGeometry args={[0.035, 0.18, 0.035]} /></mesh>
          <mesh position={[-0.1, 0.76, 0]} material={mats.pilote}><boxGeometry args={[0.035, 0.18, 0.035]} /></mesh>
          <mesh position={[0, 0.58, 0]} material={mats.dome} renderOrder={5}>
            <boxGeometry args={[1.05, 0.6, 1.05]} />
          </mesh>
          {/* anneau de feux saturés qui clignotent en tournant */}
          {Array.from({ length: N }, (_, i) => {
            const a = (i / N) * Math.PI * 2;
            const allume = (i + tour) % 3 !== 0;
            return (
              <mesh key={i} position={[Math.sin(a) * 1.52, 0.04, Math.cos(a) * 1.52]} material={allume ? mats.feux[(i + tour) % 4] : mats.eteint}>
                <boxGeometry args={[0.24, 0.2, 0.24]} />
              </mesh>
            );
          })}
          {lumiere ? (
            <>
              {/* lumière propre : elle reste lisible dans la brume */}
              <pointLight position={[0, 1.6, 1.4]} intensity={2.5} distance={6} decay={1} color="#d8f4ff" />
              <pointLight position={[0, -0.8, 0]} intensity={6 * hublot} distance={0} decay={0} color="#9dfff0" />
            </>
          ) : null}
        </Joint>
      </group>
      {trajet && bulles ? (
        <Bulles f={f} continu={2} vie={40} montee={0.06} taille={0.22 * taille} graine="soucoupe" source={(e) => { const p = posSoucoupe(e, trajet); return [p[0], p[1] - 0.2 * taille, p[2]]; }} />
      ) : null}
    </>
  );
};
