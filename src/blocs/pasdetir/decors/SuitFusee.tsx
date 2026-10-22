import React from 'react';
import { EtatFusee, transformFusee } from './fusee';

// Groupe PARTAGÉ : tout ce qui est dessiné dans le repère de la fusée au repos (origine = centre de sa base, y vers le haut)
// et placé à l'intérieur suit exactement la fusée (tremblement, bascule, décollage). Utilisé par la fusée et sa flamme.
export const SuitFusee: React.FC<{ etat: EtatFusee; children?: React.ReactNode }> = ({ etat, children }) => {
  const { position, rotationZ, pivot } = transformFusee(etat);
  return (
    <group position={[position[0] + pivot[0], position[1] + pivot[1], position[2]]} rotation={[0, 0, rotationZ]}>
      <group position={[-pivot[0], -pivot[1], 0]}>{children}</group>
    </group>
  );
};
