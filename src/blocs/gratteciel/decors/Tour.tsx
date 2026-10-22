import React, { useMemo } from 'react';
import { EtatDeformation } from './deformation';
import { construit, creeLots } from './tour/construction';
import { UNIFORMES } from './tour/matieres';

// Brique « tour » de la vidéo 17 : la tour de 100 étages, en coupe, qui se construit par états.
// Toutes les boîtes sont instanciées (une InstancedMesh par matière) et posées étage par étage avec la même
// transformation rigide que SuitTour : tout ce qui suit la tour reste collé. Notice : src/blocs/notices/tour-gratteciel.md

export type PropsTour = {
  /** image globale */
  f: number;
  deformation?: EtatDeformation;
  /** 0…1 : les étages tombent un par un de bas en haut, avec rebond et poussière (défaut 1) */
  etages?: number;
  /** ≥ 0,5 : tour en béton plein (défaut 0 = ossature d'acier directement) */
  beton?: number;
  /** 0…1 : les 12 étages du bas se fissurent, gonflent et se tassent (béton plein seulement) */
  ecrase?: number;
  /** 0…1 : l'ossature d'acier remplace le béton plein de bas en haut (avec beton ≥ 0,5) */
  acier?: number;
  /** 0…1 : le noyau monte au centre jusqu'à y = 344 (coffrage orange au sommet pendant la montée) */
  noyau?: number;
  /** 0…1 : angles arrondis + gradins dès l'étage 80 + couronne 97-99 */
  forme?: number;
  /** 0…1 : mur-rideau posé étage par étage */
  vitres?: number;
  paratonnerre?: number;
  /** 0…1 : la moitié avant (z > 0) s'envole, du haut vers le bas */
  coupe?: number;
  /** 0…1 : fenêtres allumées (de plus en plus nombreuses) */
  lumieres?: number;
};

export const TourGratteCiel: React.FC<PropsTour> = (p) => {
  const lots = useMemo(creeLots, []);
  const deformation = p.deformation ?? { f: p.f };
  UNIFORMES.uEcrase.value = p.ecrase ?? 0;
  UNIFORMES.uLum.value = p.lumieres ?? 0;
  construit(lots, {
    f: p.f,
    deformation,
    etages: p.etages ?? 1,
    beton: p.beton ?? 0,
    ecrase: p.ecrase ?? 0,
    acier: p.acier ?? 0,
    noyau: p.noyau ?? 0,
    forme: p.forme ?? 0,
    vitres: p.vitres ?? 0,
    paratonnerre: p.paratonnerre ?? 0,
    coupe: p.coupe ?? 0,
    lumieres: p.lumieres ?? 0,
  });
  return (
    <group>
      {Object.values(lots).map((l) => (
        <primitive key={l.cle} object={l.mesh} />
      ))}
    </group>
  );
};

export { REPERES_TOUR } from './tour/vues';
export { COTES_TOUR } from './tour/cotes';
export { hautPile } from './tour/construction';
