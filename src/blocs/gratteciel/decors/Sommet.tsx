import React from 'react';
import { EtatDeformation, SuitTour } from './deformation';
import { BureauRepos } from './sommet/bureau';
import { PenduleRepos } from './sommet/pendule';

// Brique « sommet » de la vidéo 17 : le bureau des étages 93-96 et le pendule amortisseur de l'atrium 86-92.
// Tout est modélisé au repos et suit la tour par SuitTour (déformation partagée). Notice : src/blocs/notices/sommet-gratteciel.md.

export { REPERES_SOMMET, PENDULE, ETAGES_BUREAU, solBureau } from './sommet/cotes';
export { decalagePendule } from './sommet/pendule';
export { roulisBureau } from './sommet/bureau';

export type BureauSommetProps = {
  f: number;
  deformation: EtatDeformation;
  /** 0…1 : employés qui titubent, chaise qui roule, café renversé, plantes et lampes qui se balancent */
  tangue?: number;
  /** 0…1 : tout se calme (le café reste renversé) */
  calme?: number;
};

export const BureauSommet: React.FC<BureauSommetProps> = ({ f, deformation, tangue = 0, calme = 0 }) => (
  <SuitTour y={380} etat={deformation}>
    <BureauRepos f={f} tangue={tangue} calme={calme} />
  </SuitTour>
);

export type PenduleSommetProps = {
  f: number;
  deformation: EtatDeformation;
  /** 0…1 : le cadre se pose, la sphère descend dans l'atrium et se fixe (vérins, clac vers 0,9) */
  pose?: number;
  /** 0…1 : la sphère oscille à contre-temps de la tour (sens opposé à dxFlexion) */
  amortit?: number;
};

export const Pendule: React.FC<PenduleSommetProps> = ({ f, deformation, pose = 1, amortit = 0 }) => (
  <SuitTour y={356} etat={deformation}>
    <PenduleRepos f={f} deformation={deformation} pose={pose} amortit={amortit} />
  </SuitTour>
);
