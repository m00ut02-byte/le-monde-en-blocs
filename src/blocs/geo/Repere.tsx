import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../kit/camera';
import { E, kf, wobble } from '../../anim/motion';

// Repère « épingle de carte » en pixels : une tête carrée lumineuse qui flotte et rebondit au-dessus du lieu,
// une pointe en escalier, un fil de lumière jusqu'au sol, et des anneaux carrés qui s'élargissent au sol.
// Couleurs non soumises à l'étalonnage → elles accrochent le halo (bloom) et se lisent de loin.

const mats = new Map<string, THREE.MeshBasicMaterial>();
function matLumineux(couleur: string, intensite: number, opacite: number) {
  const k = `${couleur}|${intensite.toFixed(2)}|${opacite.toFixed(3)}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(couleur).multiplyScalar(intensite),
      toneMapped: false,
      transparent: opacite < 1,
      opacity: opacite,
      depthWrite: opacite >= 1,
      fog: false,
    });
    mats.set(k, m);
  }
  return m;
}
let boite: THREE.BoxGeometry | null = null;
const geo = () => (boite ??= new THREE.BoxGeometry(1, 1, 1));

const Pave: React.FC<{ p: V3; s: V3; m: THREE.Material }> = ({ p, s, m }) => <mesh geometry={geo()} material={m} position={p} scale={s} />;

/** Anneau carré (4 pavés) de demi-côté a, épaisseur e. */
const Anneau: React.FC<{ a: number; e: number; mat: THREE.Material }> = ({ a, e, mat }) => (
  <>
    <Pave p={[0, 0, a]} s={[2 * a + e, e * 0.5, e]} m={mat} />
    <Pave p={[0, 0, -a]} s={[2 * a + e, e * 0.5, e]} m={mat} />
    <Pave p={[a, 0, 0]} s={[e, e * 0.5, 2 * a - e]} m={mat} />
    <Pave p={[-a, 0, 0]} s={[e, e * 0.5, 2 * a - e]} m={mat} />
  </>
);

/**
 * Épingle pixel qui pulse, posée en `at` (coordonnées du monde).
 * @param normale direction « vers le haut » (globe : normaleGlobe(lat, lon, rotation) ; maquette : [0, 1, 0], défaut)
 * @param taille échelle (1 : tête de 1,1 bloc à 3,2 blocs du sol, anneaux jusqu'à 3,6 blocs)
 * @param debut image d'apparition (l'épingle tombe, s'écrase et rebondit) ; avant : rien
 * @param hauteurAnneaux hauteur des anneaux au-dessus de `at` (ex. 1,3 au-dessus d'une forêt de la maquette)
 * @param fil affiche le fil de lumière entre la pointe et le sol
 */
export const Repere: React.FC<{
  at: V3;
  f: number;
  normale?: V3;
  taille?: number;
  couleur?: string;
  debut?: number;
  hauteurAnneaux?: number;
  fil?: boolean;
}> = ({ at, f, normale = [0, 1, 0], taille = 1, couleur = '#ff4d2e', debut = -1000, hauteurAnneaux = 0.15, fil = true }) => {
  const quat = useMemo(() => {
    const n = new THREE.Vector3(...normale).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  }, [normale[0], normale[1], normale[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = f - debut;
  if (t < 0) return null;
  // apparition : chute (anticipation en haut), écrasement à l'impact, rebond amorti
  const impact = 9;
  const chute = kf(t, [[0, 10], [3, 10.6, E.out], [impact, 0, E.inQuad]]);
  const ecrase = t >= impact ? wobble(t, impact, 0.3, 2.4, 6) : 0;
  const sy = 1 - ecrase, sxz = 1 + ecrase * 0.55;
  const flotte = t > impact ? 0.22 * Math.sin((t - impact) / 8) : 0;
  const pulse = 0.5 + 0.5 * Math.sin(t / 4);
  const apparition = kf(t, [[0, 0.3], [5, 1]]);
  const tete = matLumineux(couleur, 1.05 + Math.round(pulse * 8) / 20, 1);
  const pointe = matLumineux(couleur, 0.85, 1);
  const reflet = matLumineux('#fff6dc', 1.5, 1);
  const H = 3.2; // hauteur du centre de la tête
  const anneaux = [0, 15].map((dec) => {
    const ph = ((((t - impact - dec) % 30) + 30) % 30) / 30;
    return t < impact + dec ? null : { a: 0.5 + ph * 3.1, op: Math.round((1 - ph) * (1 - ph) * 0.95 * 40) / 40 };
  });
  return (
    <group position={at} quaternion={quat} scale={taille}>
      <group position={[0, chute + flotte, 0]} scale={[sxz * apparition, sy * apparition, sxz * apparition]} rotation={[0, Math.sin(t / 30) * 0.5, 0]}>
        {/* tête carrée avec un reflet */}
        <Pave p={[0, H, 0]} s={[1.15, 1.15, 1.15]} m={tete} />
        <Pave p={[-0.25, H + 0.3, 0.45]} s={[0.36, 0.3, 0.3]} m={reflet} />
        {/* pointe en escalier */}
        <Pave p={[0, H - 0.85, 0]} s={[0.7, 0.55, 0.7]} m={pointe} />
        <Pave p={[0, H - 1.35, 0]} s={[0.42, 0.45, 0.42]} m={pointe} />
        <Pave p={[0, H - 1.75, 0]} s={[0.2, 0.35, 0.2]} m={pointe} />
      </group>
      {fil ? <Pave p={[0, (H - 1.9) / 2, 0]} s={[0.1, Math.max(0.01, H - 1.9) * apparition, 0.1]} m={matLumineux('#fff0d0', 1.6, 0.55)} /> : null}
      <group position={[0, hauteurAnneaux, 0]}>
        {anneaux.map((r, i) => (r && r.op > 0 ? <Anneau key={i} a={r.a} e={0.24} mat={matLumineux(couleur, 1.5, r.op)} /> : null))}
        {t >= impact ? <Pave p={[0, 0, 0]} s={[0.5, 0.12, 0.5]} m={matLumineux(couleur, 1.3 + Math.round(pulse * 8) / 10, 0.9)} /> : null}
      </group>
    </group>
  );
};
