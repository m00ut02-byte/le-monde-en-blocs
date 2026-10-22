import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import type { V3 } from '../../kit/camera';
import { coquillages, geometrieCercle, hauteurBase, NB_SILLONS, reperesCercle } from './fond/cercle';
import { materiauxSable, nouveauxUniforms } from './fond/sable';

export { reperesCercle, versMonde, NB_SILLONS } from './fond/cercle';
export type { ReperesCercle, PlaceCercle } from './fond/cercle';

// Le cercle du poisson-globe, HÉROS de la vidéo 9. Aux cotes du contrat (diamètre 20, 28 sillons, labyrinthe au centre).
// progres / efface / centre : uniforms du shader (aucun maillage reconstruit) ; coquillages : petits pavés posés.

export type PropsCercle = {
  /** image (globale de préférence : les caustiques ne sautent pas d'un plan à l'autre) */
  f?: number;
  at?: V3;
  /** degrés autour de Y */
  yaw?: number;
  /** 0 = sable lisse → 1 = cercle fini (28 sillons l'un après l'autre de 0 à 0,84, puis le labyrinthe) */
  progres?: number;
  /** 0…1 : éclats de coquillages blancs qui apparaissent sur les crêtes */
  deco?: number;
  /** 0…1 : le courant adoucit tout jusqu'au sable lisse, les coquillages roulent (vers +X local) */
  efface?: number;
  /** 1 = 2 m ; 15 = cercle de 30 m (S07) */
  echelle?: number;
  /** 0…1 : le labyrinthe du centre s'éclaire (S02, sur « labyrinthe ») */
  centre?: number;
  /** force des caustiques (0 = aucune, 1 = jour) */
  caustiques?: number;
};

const ELEVE = 0.004; // décalage contre le clignotement avec le sable du fond

const geoCoq = new THREE.BoxGeometry(0.26, 0.08, 0.18);
const matsCoq = new Map<string, THREE.MeshStandardMaterial>();
const matCoq = (c: string) => {
  let m = matsCoq.get(c);
  if (!m) matsCoq.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, emissive: c, emissiveIntensity: 0.18 })));
  return m;
};
const lisse = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export const CercleSable: React.FC<PropsCercle> = ({ f, at = [0, 0, 0], yaw = 0, progres = 1, deco = 0, efface = 0, echelle = 1, centre = 0, caustiques = 1 }) => {
  const cur = useCurrentFrame();
  const fr = f ?? cur;
  const u = useMemo(() => nouveauxUniforms(), []);
  const { mat, ombre } = useMemo(() => materiauxSable(u, 'cercle'), [u]);
  const geo = geometrieCercle();
  u.uProgres.value = progres;
  u.uEfface.value = efface;
  u.uTemps.value = fr / 30;
  u.uCaust.value = caustiques;
  u.uCentre.value = centre;
  const coqs = coquillages();
  const ef = lisse(efface * 1.15);
  return (
    <group position={[at[0], at[1] + ELEVE * echelle, at[2]]} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={echelle}>
      <mesh geometry={geo} material={mat} customDepthMaterial={ombre} castShadow receiveShadow />
      {deco > 0
        ? coqs.map((c, i) => {
            const a = lisse((deco - c.seuil) / 0.06);
            if (a <= 0) return null;
            const pop = a < 1 ? 1 + 0.35 * Math.sin(a * Math.PI) : 1;
            // posé sur la crête, puis roule avec le courant (+X) en descendant au sable
            const dx = ef * (1.5 + 3 * c.roule);
            const x = c.r * Math.cos(c.th) + dx, z = c.r * Math.sin(c.th) + ef * (c.roule - 0.5) * 1.2;
            const y = c.h * (1 - ef) + hauteurBase(x, z) * ef + 0.03;
            const s = c.taille * pop * (1 - lisse((efface - 0.8) / 0.2) * 0.6);
            return (
              <mesh key={i} geometry={geoCoq} material={matCoq(c.teinte)} position={[x, y, z]} rotation={[ef * c.roule * 6, c.rot, ef * 4 * (c.roule + 0.3)]} scale={s} castShadow />
            );
          })
        : null}
    </group>
  );
};

/** Repères du cercle aux props données (centre, œufs, crêtes, bord, sillon en cours) — coordonnées monde. */
export const reperesDuCercle = (p: PropsCercle) => reperesCercle({ at: p.at, yaw: p.yaw, echelle: p.echelle, progres: p.progres });
export const SILLONS = NB_SILLONS;
