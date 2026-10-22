import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import type { FaceKey } from '../../kit/rig';

// Piste B — pavé de papier : même géométrie et mêmes ombres que le `Box` du kit, mais une matière MATE
// (papier, carton, encre) : presque pas de reflet du ciel. Avec la matière du kit, les couleurs sombres
// prenaient le reflet chaud du ciel : l'encre bleue virait au brun et la reliure au prune.
// Une face peut aussi porter une « lueur » (texture émissive) : c'est l'encre du visage, qui garde sa
// couleur et reste lisible à l'ombre comme en plein soleil.

export type Face = THREE.Texture | { map: THREE.Texture; lueur?: THREE.Texture; force?: number };
export type Peau = Face | Partial<Record<FaceKey, Face>>;
const ORDRE: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

/** Reflet du ciel gardé sur le papier (0 = aucun, 0,35 = matière du kit). */
const REFLET = 0.07;

const cache = new Map<string, THREE.MeshStandardMaterial>();
function matiere(face: Face | undefined, couleur: string, reflet: number): THREE.MeshStandardMaterial {
  const map = face instanceof THREE.Texture ? face : face?.map;
  const lueur = face instanceof THREE.Texture ? undefined : face?.lueur;
  const force = face instanceof THREE.Texture ? 0 : (face?.force ?? 1);
  const cle = `${map ? map.uuid : couleur}:${lueur ? lueur.uuid : ''}:${force}:${reflet}`;
  let m = cache.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: map ?? null, color: map ? '#ffffff' : couleur, roughness: 1, metalness: 0, envMapIntensity: reflet });
    if (lueur) {
      m.emissive = new THREE.Color('#ffffff');
      m.emissiveMap = lueur;
      m.emissiveIntensity = force;
    }
    cache.set(cle, m);
  }
  return m;
}

const estFace = (p: Peau | undefined): p is Face => !!p && (p instanceof THREE.Texture || 'map' in (p as object));

export const Pave: React.FC<{
  size: V3;
  /** centre du pavé par rapport au pivot du parent */
  at?: V3;
  peau?: Peau;
  /** couleur unie si pas de texture */
  couleur?: string;
  /** reflet du ciel (défaut : papier mat) */
  reflet?: number;
  /** false = ne projette pas d'ombre (petits détails posés sur une face) */
  ombre?: boolean;
}> = ({ size, at = [0, 0, 0], peau, couleur = '#ffffff', reflet = REFLET, ombre = true }) => {
  const materiaux = useMemo(() => {
    if (estFace(peau)) return matiere(peau, couleur, reflet);
    return ORDRE.map((k) => matiere((peau as Partial<Record<FaceKey, Face>> | undefined)?.[k], couleur, reflet));
  }, [peau, couleur, reflet]);
  return (
    <mesh position={at} material={materiaux} castShadow={ombre} receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
};
