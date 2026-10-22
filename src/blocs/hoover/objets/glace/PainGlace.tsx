import React from 'react';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { G, cubeUnite, mat, matPure } from '../../../pont/objets/outils';
import { clamp, texGlace, VapeurFroide } from './outils';

/** Dimensions d'un pain de glace couché (m) : largeur X, hauteur Y, longueur Z (un pain de 150 kg). */
export const DIM_PAIN: V3 = [0.56, 0.28, 1.1];
/** Dimensions d'un pain debout (`debout`) : la grande face regarde ±Z. */
export const DIM_PAIN_DEBOUT: V3 = [0.56, 1.1, 0.28];

export type PropsPainGlace = {
  /** image courante (fumée, gouttes) */
  f: number;
  /** CENTRE du pain */
  position?: V3;
  /** rotation en degrés, ordre YXZ (pivot = centre) */
  rotation?: V3;
  echelle?: number;
  /** debout (1,10 de haut, grande face vers ±Z) au lieu de couché */
  debout?: boolean;
  /** 0…1 : la fumée de froid qui coule de ses bords (défaut 1) */
  fume?: number;
  /** gouttes qui tombent de son arête basse (défaut false) */
  gouttes?: boolean;
  /** y du sol pour les gouttes et la fumée (défaut : bas du pain) */
  sol?: number;
  /** écrasement à volume constant (1 = repos, 0,85 = écrasé à l'impact) */
  hauteur?: number;
  /** 0…1 : force de la lueur bleue (défaut 1) */
  lueur?: number;
  graine?: number;
};

/**
 * Pain de glace translucide : coque bleu lumineux (liseré clair, bulles), cœur blanc laiteux visible au
 * travers, fumée de froid qui coule de ses arêtes, gouttes. Se lit « froid » en plein soleil.
 */
export const PainGlace: React.FC<PropsPainGlace> = ({
  f, position = [0, 0, 0], rotation = [0, 0, 0], echelle = 1, debout = false, fume = 1, gouttes = false, sol, hauteur = 1, lueur = 1, graine = 0,
}) => {
  const d = debout ? DIM_PAIN_DEBOUT : DIM_PAIN;
  const lat = 1 / Math.sqrt(hauteur);
  const sx = d[0] * echelle * lat, sy = d[1] * echelle * hauteur, sz = d[2] * echelle * lat;
  const lu = Math.round(clamp(lueur) * 10) / 10;
  const coque = mat('#ffffff', { map: texGlace(), opacite: 0.86, lueur: 0.38 * lu + 0.05, rugosite: 0.12, env: 1.0 });
  const coeur = mat('#d8f0ff', { lueur: 0.45 * lu + 0.1, rugosite: 0.6 });
  const ySol = sol ?? position[1] - sy / 2;
  const gout: React.ReactNode[] = [];
  if (gouttes) {
    const per = 26;
    for (let j = 0; j < 3; j++) {
      const i = Math.floor(f / per) - j;
      const age = f - i * per;
      if (age < 0) continue;
      const r = (k: number) => hash2(i * 3 + k, graine + 7, 760 + k);
      const t = Math.max(0, age - 8) / 30;
      const y = position[1] - sy / 2 - 0.02 - 4.9 * t * t;
      if (y < ySol) continue;
      const gonfle = Math.min(1, age / 8);
      const x = position[0] + (r(0) - 0.5) * sx * 0.8, z = position[2] + (r(1) - 0.5) * sz * 0.8;
      gout.push(<mesh key={i} geometry={cubeUnite()} material={matPure('#bfeaff', 1.2)} position={[x, y, z]} scale={[0.035 * echelle, 0.035 * echelle * (t > 0 ? 1.5 : gonfle), 0.035 * echelle]} />);
    }
  }
  return (
    <>
      <G at={position} rot={rotation}>
        <mesh geometry={cubeUnite()} material={coeur} scale={[sx * (debout ? 0.42 : 0.42), sy * (debout ? 0.82 : 0.5), sz * (debout ? 0.45 : 0.8)]} />
        <mesh geometry={cubeUnite()} material={coque} scale={[sx, sy, sz]} castShadow renderOrder={3} />
      </G>
      {fume > 0 ? (
        <VapeurFroide
          f={f + graine * 11}
          origine={[position[0], position[1] - sy * 0.25, position[2]]}
          etendue={[sx * 0.55, sy * 0.2, sz * 0.55]}
          vitesse={[0, -0.25, 0]}
          n={10}
          vie={48}
          taille={[0.06 * echelle, 0.32 * echelle]}
          sol={ySol}
          debit={fume}
          opacite={0.36}
          graine={graine}
        />
      ) : null}
      {gout}
    </>
  );
};
