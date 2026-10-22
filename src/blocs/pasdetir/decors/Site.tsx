import React from 'react';
import { SolCoupe } from './site/sol';
import { Environs, LookSite, Ocean } from './site/environs';
import { UNIFORMS_SITE } from './site/matieres';
import { LOOKS_SITE, MER_SITE } from './site/reperes';

// Brique « site » de la vidéo 18 : terrain du pas de tir en bloc-diagramme coupé au plan z = 0 (sable, calcaire coquillier,
// argile verte, nappe), dalle de béton, tranchée couverte + fossé, table percée sur 4 piliers, déflecteur, écorché, cratère
// de S02, eau au fond de la tranchée, plage et océan à l'est, broussailles, palmiers nains, nuages. Notice : notices/site-pasdetir.md

export { LOOKS_SITE, REPERES_SITE, MER_SITE } from './site/reperes';
export { COTES_SITE } from './site/cotes';
export type { LookSite } from './site/environs';

export const SolPasDeTir: React.FC<{
  /** image GLOBALE (houle, nuages, fumée) */
  f: number;
  /** 0…1 : la tranchée et le fossé se creusent (de x = −85 vers x = 8), piliers dégagés, table teintée (0,62-0,78), trou percé (0,82-0,97) */
  tranchee?: number;
  /** 0…1 : la bande z ∈ [−3, 0] devant la tranchée bascule vers la caméra et tombe, colonne par colonne de x = 8 vers x = −55 */
  ecorche?: number;
  /** 0…1 : le coin d'acier glisse depuis le fossé (0 → 0,75) puis clac (0,75 → 1 : dépassement de 0,6 m et retour) */
  deflecteur?: number;
  /** 0…1 (ignoré si tranchee > 0) : fissures (0,04-0,16), blocs qui sautent du centre vers le bord (0,16-0,5), cratère, fumée (≥ 0,38) */
  cratere?: number;
  /** 0…1 : nappe d'eau au fond de la tranchée (jusqu'à 1,6 m) */
  eauTranchee?: number;
  look?: LookSite;
  sansOcean?: boolean;
}> = ({ f, tranchee = 0, ecorche = 0, deflecteur = 0, cratere = 0, eauTranchee = 0, look = 'jour', sansOcean = false }) => {
  UNIFORMS_SITE.uMouille.value = look === 'orage' ? 1 : 0;
  const L = LOOKS_SITE[look];
  return (
    <group>
      <SolCoupe f={f} tranchee={tranchee} ecorche={ecorche} deflecteur={deflecteur} cratere={cratere} eauTranchee={eauTranchee} />
      <Environs f={f} look={look} />
      {sansOcean ? null : <Ocean f={f} soleil={L.sunDir} couleurSoleil={L.sunColor} reflet={MER_SITE[look].reflet} force={MER_SITE[look].force} />}
    </group>
  );
};
