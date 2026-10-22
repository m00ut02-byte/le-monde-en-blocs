import React from 'react';
import { deformePoint, EtatDeformation } from '../../decors/deformation';
import { cubesPoussiere, PropsPoussiere as PropsPoussiereBase } from '../../../pyramide/objets/particules';
import { Cubes } from '../../../pyramide/objets/pave';
import { V3 } from './commun';

// POUSSIÈRE DE BÉTON : reprend la poussière de la brique « objets » (pyramide/objets/particules, notice objets.md) à
// l'échelle d'une tour (`echelle` multiplie la taille des grains, leur vitesse et l'étendue), en gris béton chaud, avec
// un voile translucide de gros cubes (depthWrite faux) pour le volume. L'origine suit la tour déformée si `etat` est donné.

export type PropsPoussiere = Omit<PropsPoussiereBase, 'origine' | 'voile'> & {
  origine: V3;
  /** facteur d'échelle (défaut 10 : poussière d'étages qui s'écrasent, vue en coupe à ~60 m) */
  echelle?: number;
  /** voile translucide en plus des grains (défaut vrai) */
  voile?: boolean;
  etat?: EtatDeformation;
};

export const COULEURS_BETON = ['#b9b3a7', '#aaa49a', '#c4beb2', '#9e988e', '#b2ab9f', '#c8c4b8'];

export const Poussiere: React.FC<PropsPoussiere> = ({ echelle = 10, voile = true, etat, origine, ...p }) => {
  const o: V3 = etat ? deformePoint(origine, etat) : origine;
  const et = p.etendue ?? [0, 0, 0];
  const base = {
    ...p,
    origine: o,
    couleur: p.couleur ?? COULEURS_BETON,
    taille: (p.taille ?? 1) * echelle,
    force: (p.force ?? 1) * echelle,
    etendue: et,
    quantite: p.quantite ?? 60,
  };
  const grains = cubesPoussiere(base);
  const nuage = voile ? cubesPoussiere({ ...base, quantite: Math.round((base.quantite ?? 60) / 3), taille: base.taille * 3.2, graine: (p.graine ?? 0) + 7, vie: (p.vie ?? 22) * 1.5 }) : [];
  return (
    <>
      <Cubes cubes={grains} lueur={0.05} />
      {nuage.length ? <Cubes cubes={nuage} lueur={0.05} opacite={0.28} ombre={false} /> : null}
    </>
  );
};
