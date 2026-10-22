import React from 'react';
import { EtatDeformation } from './deformation';
import { SolCoupe } from './solville/sol';
import { Ville, LookVille } from './solville/ville';
import { UNIFORMS_FACADE, UNIFORMS_SOL } from './solville/matieres';

// Brique « sol-ville » de la vidéo 17 : sol en bloc-diagramme coupé au plan z = 0 (remblai, argile molle, rocher),
// fosse réservée à la tour, radier, pieux, bourrelet de boue, ville en blocs autour, nuages. Notice : notices/sol-ville-gratteciel.md

export { LOOKS_SOL, REPERES_SOL } from './solville/reperes';
export { COTES_SOL } from './solville/cotes';

export const SolVille: React.FC<{
  /** image globale (voitures, passants, nuages) */
  f: number;
  /** 0…1 : les 5 pieux de la face coupée descendent l'un après l'autre jusqu'au rocher (contact + nuage à 0,55 de chaque fenêtre) */
  pieux?: number;
  /** 0…1 : 0 → 0,25 la boue de la fosse est vidée jusqu'à −3 ; 0,25 → 1 le béton monte de −3 à 0 et prend sa teinte */
  radier?: number;
  /** 0…1 : strates écrasées sous la tour et repoussées autour, bourrelet de boue autour de l'emprise */
  argileEcrasee?: number;
  look?: LookVille;
  /** hors contrat, conseillé : l'état de la tour, pour que la boue, le radier et les pieux s'arrêtent sous elle (enfonce, penche) */
  deformation?: EtatDeformation;
  /** false : sans immeubles ni voitures (plans très serrés sur la coupe, plus rapide) */
  ville?: boolean;
}> = ({ f, pieux = 0, radier = 0, argileEcrasee = 0, look = 'jour', deformation, ville = true }) => {
  UNIFORMS_SOL.uMouille.value = look === 'orage' ? 1 : 0;
  UNIFORMS_FACADE.uSoir.value = look === 'coucher' ? 1 : 0;
  return (
    <group>
      <SolCoupe f={f} pieux={pieux} radier={radier} argileEcrasee={argileEcrasee} deformation={deformation} />
      {ville ? <Ville f={f} look={look} /> : null}
    </group>
  );
};
