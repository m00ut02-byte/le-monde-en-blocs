import React from 'react';
import * as THREE from 'three';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { memoTex } from '../../parachute/objets/outils';
import { Boite, Boites, construireBoites } from '../../parachute/decors/interieurs/outils';
import { BRUN, clamp, cylindre, mat, matPure, memo, ROSE, texPate, versMonde } from './outils';

// LE TUYAU ROND de studio (S05) : un tronçon de tube rose pâle à brides, couché sur deux berceaux de bois, d'où sort
// lentement une pâte brune RONDE (un boudin net et droit, du même brun que les cubes, à bout plat : on lit un disque).
// Repère : origine sur la table, sous le milieu du tube ; l'axe du tube est Z, la BOUCHE regarde +Z (la caméra).
// Tourner l'objet de 25 à 40° (`lacet`) pour voir à la fois le flanc du tube et le disque de la pâte.

const R = 0.5, R_INT = 0.4, L = 2.4, Y_AXE = 0.74, R_PATE = 0.35, L_PATE = 1.25;

const texTube = memo(() =>
  memoTex('wtuyau', () => {
    // u = tour du tube (64 px), v = longueur (40 px) : anneaux clairs réguliers, grain doux, un reflet le long du dessus
    const t = pixelTexture(64, 40, (x, y) => {
      if (y % 10 === 9) return ROSE.moyen;
      if (y % 10 === 0) return ROSE.clair;
      const k = hash2(x >> 1, y >> 1, 960);
      if (hash2(x, y, 961) > 0.96) return ROSE.clair;
      return k > 0.72 ? '#f1b0bd' : k < 0.2 ? '#f9c6cf' : ROSE.pale;
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }),
);
const texBout = memo(() =>
  memoTex('wtuyau-bout', () =>
    // disque du bout de la pâte : brun un peu plus clair, cerné d'une arête claire (lue comme un ROND net)
    pixelTexture(32, 32, (x, y) => {
      const d = Math.hypot(x - 15.5, y - 15.5);
      if (d > 14.6) return BRUN.clair;
      if (d > 13.2) return BRUN.arete;
      // reflet en ARC (il suit le bord rond, en haut à gauche)
      if (d > 9.2 && d < 11 && x < 13 && y < 13 && x + y > 13) return BRUN.reflet;
      const k = hash2(x >> 1, y >> 1, 962);
      return hash2(x, y, 963) > 0.95 ? BRUN.sombre : BRUN.tons[Math.min(3, Math.floor(k * 4))];
    }),
  ),
);

const lotBerceaux = memo(() => {
  const B: Boite[] = [];
  for (const z of [-0.72, 0.62]) {
    B.push({ at: [0, 0.07, z], size: [1.5, 0.14, 0.34], c: '#8a6238', fil: 0 });
    for (const sx of [-1, 1]) {
      B.push({ at: [sx * 0.56, 0.3, z], size: [0.26, 0.34, 0.3], c: '#a67c4c', fil: 1 });
      B.push({ at: [sx * 0.4, 0.2, z], size: [0.2, 0.14, 0.3], c: '#96703f', fil: 0 });
    }
  }
  return construireBoites(B);
});

export type PropsTuyauRond = {
  /** point de contact sur la table, sous le milieu du tube */
  position?: V3;
  /** rotation autour de Y en degrés (0 = bouche plein face ; 25 à 40 conseillé) */
  lacet?: number;
  /** 0 = rien ne sort … 1 = le boudin de pâte dépasse de 1,25 (borné) */
  sortie?: number;
  /** image courante : le tube frémit à peine quand la pâte avance (0 = immobile) */
  f?: number;
  /** berceaux de bois (défaut true) */
  berceaux?: boolean;
  echelle?: number;
};

export const TuyauRond: React.FC<PropsTuyauRond> = ({ position = [0, 0, 0], lacet = 0, sortie = 0, f = 0, berceaux = true, echelle = 1 }) => {
  const s = clamp(sortie);
  const rose = mat('#ffffff', { map: texTube(), rugosite: 0.55, env: 0.5 });
  const bride = mat(ROSE.moyen, { rugosite: 0.5, env: 0.5 });
  const brideClaire = mat(ROSE.clair, { rugosite: 0.5, env: 0.5 });
  const dedans = mat(ROSE.durSombre, { rugosite: 0.9, dos: true });
  const pate = mat('#ffffff', { map: texPate(), rugosite: 0.5, env: 0.5 });
  const bout = mat('#ffffff', { map: texBout(), rugosite: 0.5, env: 0.5 });
  // la pâte : du fond de la bouche jusqu'à son bout ; elle avance par petites poussées (léger gonflement à la bouche)
  const z0 = L / 2 - 0.5, z1 = L / 2 + 0.02 + s * L_PATE;
  const pousse = s > 0 && s < 1 ? 1 + 0.012 * Math.sin(f * 0.9) : 1;
  const couche = [Math.PI / 2, 0, 0] as const;
  return (
    <Joint at={position} rot={[0, lacet, 0]} scale={echelle}>
      {berceaux ? <Boites lot={lotBerceaux()} /> : null}
      <group position={[0, Y_AXE, 0]} scale={[pousse, pousse, 1]}>
        {/* le tube : flanc, intérieur sombre, lèvre de la bouche, fond fermé */}
        <mesh geometry={cylindre(40, true)} material={rose} rotation={couche} scale={[R, L, R]} castShadow receiveShadow />
        <mesh geometry={cylindre(40, true)} material={dedans} rotation={couche} scale={[R_INT, L, R_INT]} />
        <mesh position={[0, 0, L / 2]} material={brideClaire} receiveShadow>
          <ringGeometry args={[R_INT, R, 40]} />
        </mesh>
        <mesh position={[0, 0, -L / 2 + 0.3]} material={matPure(ROSE.interieur)}>
          <circleGeometry args={[R_INT, 40]} />
        </mesh>
        <mesh position={[0, 0, -L / 2]} rotation={[0, Math.PI, 0]} material={bride}>
          <circleGeometry args={[R, 40]} />
        </mesh>
        {/* brides : deux colliers épais aux bouts, un fin au milieu */}
        {([[L / 2 - 0.13, 0.26, R + 0.09], [-L / 2 + 0.13, 0.26, R + 0.09], [-0.05, 0.12, R + 0.04]] as const).map(([z, l, r], i) => (
          <group key={i} position={[0, 0, z]}>
            <mesh geometry={cylindre(40, true)} material={bride} rotation={couche} scale={[r, l, r]} castShadow receiveShadow />
            {[-1, 1].map((sg) => (
              <mesh key={sg} position={[0, 0, (sg * l) / 2]} rotation={[0, sg < 0 ? Math.PI : 0, 0]} material={i === 0 && sg > 0 ? brideClaire : bride}>
                <ringGeometry args={[i === 0 && sg > 0 ? R_INT : R - 0.01, r, 40]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* la pâte ronde : un boudin droit, à bout plat légèrement chanfreiné */}
        {s > 0.001 ? (
          <group>
            <mesh geometry={cylindre(40, true)} material={pate} rotation={couche} position={[0, 0, (z0 + z1) / 2]} scale={[R_PATE, z1 - z0, R_PATE]} castShadow receiveShadow />
            <mesh position={[0, 0, z1]} material={bout} receiveShadow>
              <circleGeometry args={[R_PATE, 40]} />
            </mesh>
          </group>
        ) : null}
      </group>
    </Joint>
  );
};

/** Repères du tuyau (repère local, échelle 1). */
export const REPERES_TUYAU = {
  rayon: R,
  rayonPate: R_PATE,
  longueur: L,
  /** hauteur de l'axe au-dessus de la table */
  axe: Y_AXE,
  /** centre de la bouche */
  bouche: [0, Y_AXE, L / 2] as V3,
  /** dessus du tube (pour une étiquette, un « ? ») */
  dessus: [0, Y_AXE + R + 0.09, 0] as V3,
  /** longueur de pâte sortie quand `sortie` = 1 */
  longueurPate: L_PATE,
  /** centre du disque au bout de la pâte pour une valeur de `sortie` */
  boutPate: (sortie: number): V3 => [0, Y_AXE, L / 2 + 0.02 + clamp(sortie) * L_PATE],
  /** encombrement : largeur (X), hauteur, profondeur (Z, pâte entièrement sortie) */
  taille: [1.5, Y_AXE + R + 0.09, L + L_PATE] as V3,
};
/** Point du repère du tuyau → monde. */
export const pointTuyau = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);
