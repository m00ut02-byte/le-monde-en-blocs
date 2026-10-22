import React from 'react';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { Box } from '../../kit/rig';
import type { V3 } from '../../kit/camera';

// Plateau « studio » de la marque : un sol pétrole qui se fond dans le fond (cyclorama),
// la lumière dorée des vidéos en lumière principale (vrai rapport lumière / ombre),
// un contre-jour froid qui détache la silhouette, une nappe de lumière au sol derrière le personnage.

/**
 * Couleurs du décor AVANT étalonnage : comme pour les matières (voir TONS), elles sont plus claires
 * et moins saturées que la « nuit pétrole » de marque, pour que le rendu retombe dessus.
 */
export const DECOR = {
  /** fond (ciel du studio) : rendu ≈ #14505F au centre, assombri vers les bords par le vignettage */
  fond: '#21444D',
  /** sol : reçoit l'ombre portée */
  sol: '#174A4C',
};

/** Look studio : même soleil doré que les vidéos, fond uni `fond`. */
export function lookStudio(fond: string = DECOR.fond, o: Partial<Look> = {}): Look {
  return {
    ...GOLDEN_HOUR,
    // soleil bas, de face-gauche : éclaire le visage, ombre portée vers l'arrière-droite
    sunDir: [-0.62, 0.62, 0.78],
    sunColor: '#ffdfb4',
    sunIntensity: 2.8,
    skyLight: '#b9d2ff',
    groundLight: '#7a5a40',
    hemiIntensity: 0.4,
    horizon: fond,
    zenith: fond,
    fog: fond,
    fogNear: 14,
    fogFar: 30,
    exposure: 1.6,
    bloom: 0.25,
    vignette: 0.5,
    saturation: 0,
    contrast: 0.02,
    ...o,
  };
}

/** Sol du studio (reçoit l'ombre) + contre-jour froid qui détache la silhouette du fond. */
export const Plateau: React.FC<{
  couleur?: string;
  contre?: string;
  contreIntensite?: number;
  taille?: number;
  y?: number;
  contreDir?: V3;
  /** nappe de lumière au sol derrière le personnage (0 = aucune) : détache la silhouette du fond */
  halo?: number;
  haloAt?: V3;
  haloCouleur?: string;
}> = ({ couleur = DECOR.sol, contre = '#8fc0ff', contreIntensite = 2.5, taille = 420, y = 0, contreDir = [4, 3.5, -6], halo = 0, haloAt = [0.2, 0.9, -1.6], haloCouleur = '#7fd4e0' }) => (
  <>
    <Box size={[taille, 1, taille]} at={[0, y - 0.5, 0]} color={couleur} />
    <directionalLight color={contre} intensity={contreIntensite} position={contreDir} />
    {halo > 0 ? <pointLight color={haloCouleur} intensity={halo} position={haloAt} distance={9} decay={1.6} /> : null}
  </>
);
