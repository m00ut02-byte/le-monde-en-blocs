import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Segment } from './segment';
import { Bloc, Blocs, BlocsFondus, clamp01, hh, versMonde } from './outils';

// ARCHET À FEU : planchette au sol, foret vertical (qui tourne), appui en bois pour l'autre main, arc courbé dont la
// corde fait un tour du foret. `t` = va-et-vient (1 = un aller-retour complet). Fumée et braise au pied du foret.
// Repère local : planchette le long de X, foret en (0,1 ; ·; 0), l'arc va et vient le long de Z.

const AMPL = 0.17; // demi-course de l'arc (m)
const X_FORET = 0.1;
const Y_ARC = 0.22;
const DX_ARC = 0.15; // l'arc passe à côté du foret, côté +X
const DEMI_ARC = 0.3;

/** Repères locaux (avant `at` / `yaw`) : poignée de l'arc et appui (main posée sur le foret). */
export function reperesArchet(t: number, at: V3 = [0, 0, 0], yaw = 0): { poignee: V3; appui: V3; foret: V3 } {
  const dz = AMPL * Math.sin(t * Math.PI * 2);
  return {
    poignee: versMonde(at, yaw, [X_FORET + DX_ARC, Y_ARC, dz + DEMI_ARC + 0.05]),
    appui: versMonde(at, yaw, [X_FORET, 0.47, 0]),
    foret: versMonde(at, yaw, [X_FORET, 0.05, 0]),
  };
}

export type PropsArchet = {
  /** va-et-vient : 1 = un aller-retour (ex. `f / 9`) */
  t: number;
  /** horloge pour la fumée (image globale) ; défaut : t × 9 */
  f?: number;
  /** pied de la planchette, au sol (défaut [0, 0, 0] : à placer à côté du feu) */
  at?: V3;
  /** degrés autour de Y */
  yaw?: number;
  /** fumée au pied du foret 0…1 */
  fumee?: number;
  /** braise rougeoyante dans l'encoche 0…1 */
  braise?: number;
  /** false : sans la planchette (si l'arc est tenu en l'air) */
  planchette?: boolean;
};

export const Archet: React.FC<PropsArchet> = ({ t, f, at = [0, 0, 0], yaw = 0, fumee = 0, braise = 0, planchette = true }) => {
  const ff = f ?? t * 9;
  const dz = AMPL * Math.sin(t * Math.PI * 2);
  const rot = (dz / 0.016) % (Math.PI * 2); // le foret roule sous la corde
  // arc : 6 tronçons sur une courbe (bois souple), corde tendue entre ses bouts qui fait le tour du foret
  const pts: V3[] = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6 - 0.5;
    pts.push([X_FORET + DX_ARC + 0.07 * (1 - 4 * u * u), Y_ARC + 0.01 * Math.sin(u * 3), dz + u * 2 * DEMI_ARC]);
  }
  const corde = '#d2c09a';
  const fum: Bloc[] = [];
  const fz = clamp01(fumee);
  if (fz > 0.01)
    for (let i = 0; i < 12; i++) {
      const per = 40 + 20 * hh(i, 1);
      const u = ((ff + hh(i, 2) * per) % per) / per;
      fum.push({ p: [X_FORET + 0.03 * Math.sin(i + ff * 0.1) + 0.15 * u * u, 0.07 + u * 0.55, 0.04 * Math.cos(i * 2.3) + 0.05 * u], s: 0.03 + 0.11 * u, r: [u + i, u * 2, 0], o: (u < 0.15 ? u / 0.15 : 1 - u) * fz, c: 0.9 + 0.2 * hh(i, 3) });
    }
  const br = clamp01(braise);
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      {planchette ? (
        <>
          <mesh position={[0, 0.038, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.52, 0.036, 0.11]} />
            <meshStandardMaterial color="#9a744a" roughness={0.9} />
          </mesh>
          {/* encoche noircie, posée 3 mm au-dessus */}
          <mesh position={[X_FORET, 0.059, 0]}>
            <boxGeometry args={[0.05, 0.004, 0.05]} />
            <meshStandardMaterial color="#2a1c14" emissive="#ff4a10" emissiveIntensity={1.8 * br} roughness={1} />
          </mesh>
          {br > 0.01 ? <Blocs blocs={[{ p: [X_FORET + 0.03, 0.065, 0.045], s: 0.022 * (0.5 + br) }]} couleur="#ff5a1a" emissif="#ff3c08" force={2.4 * br} max={1} /> : null}
        </>
      ) : null}
      {/* foret : bâton vertical qui tourne, une bande sombre pour lire la rotation */}
      <group position={[X_FORET, 0.055, 0]} rotation={[0, rot, 0]}>
        <mesh position={[0, 0.19, 0]} castShadow>
          <boxGeometry args={[0.032, 0.38, 0.032]} />
          <meshStandardMaterial color="#c49a64" roughness={0.85} />
        </mesh>
        <mesh position={[0.012, 0.19, 0]}>
          <boxGeometry args={[0.012, 0.3, 0.036]} />
          <meshStandardMaterial color="#7a5634" roughness={0.9} />
        </mesh>
      </group>
      {/* appui (bloc de bois pour la main) */}
      <mesh position={[X_FORET, 0.455, 0]} castShadow>
        <boxGeometry args={[0.09, 0.05, 0.08]} />
        <meshStandardMaterial color="#6e4c2c" roughness={0.9} />
      </mesh>
      {/* arc */}
      {pts.slice(0, -1).map((p, i) => (
        <Segment key={i} a={p} b={pts[i + 1]} e={0.03} couleur="#7b5330" deborde={0.02} />
      ))}
      {/* corde : bout avant → devant du foret → derrière du foret → bout arrière (un tour) */}
      <Segment a={pts[6]} b={[X_FORET + 0.022, Y_ARC, 0.012]} e={0.008} couleur={corde} ombre={false} />
      <Segment a={[X_FORET + 0.022, Y_ARC, 0.012]} b={[X_FORET - 0.022, Y_ARC + 0.006, 0]} e={0.008} couleur={corde} ombre={false} />
      <Segment a={[X_FORET - 0.022, Y_ARC + 0.006, 0]} b={[X_FORET + 0.022, Y_ARC + 0.012, -0.012]} e={0.008} couleur={corde} ombre={false} />
      <Segment a={[X_FORET + 0.022, Y_ARC + 0.012, -0.012]} b={pts[0]} e={0.008} couleur={corde} ombre={false} />
      <BlocsFondus blocs={fum} couleur="#a39b90" opacite={0.6} max={14} />
    </group>
  );
};
