import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';

// (Tour 2) LAMPE DE VISAGE : un projecteur chaud, étroit, SANS ombre, posé près de la caméra et braqué sur un visage
// (ou sur une équipe). Aux moments d'émotion les visages étaient les plus sombres de la vidéo (contre-jour, fond de
// fosse) ; une lampe ponctuelle assez forte pour les atteindre à 9 ou 11 blocs brûlait le sol devant la caméra, une
// lumière directionnelle éclaircissait aussi les parois du fond. Le cône ne touche que le sujet ; presque horizontal,
// il n'éclaire pas le sol. Fonction pure de ses props (aucune animation interne).

const rad = (d: number) => (d * Math.PI) / 180;

export type PropsLampeVisage = {
  /** position de la lampe (monde) : en général la caméra, un peu au-dessus */
  de: V3;
  /** point visé (monde) : le visage */
  vers: V3;
  /** intensité (candelas) : l'éclairement reçu vaut à peu près intensité / distance */
  intensite?: number;
  /** demi-angle du cône, en degrés */
  angle?: number;
  /** portée : au-delà, plus aucune lumière (les parois du fond ne sont pas touchées) */
  portee?: number;
  couleur?: string;
};

export const LampeVisage: React.FC<PropsLampeVisage> = ({ de, vers, intensite = 9, angle = 14, portee = 16, couleur = '#ffe6cc' }) => {
  const lampe = useMemo(() => {
    const l = new THREE.SpotLight();
    l.castShadow = false;
    l.penumbra = 0.7;
    l.decay = 1;
    return l;
  }, []);
  lampe.position.set(de[0], de[1], de[2]);
  lampe.target.position.set(vers[0], vers[1], vers[2]);
  lampe.target.updateMatrixWorld();
  lampe.color.set(couleur);
  lampe.intensity = intensite;
  lampe.angle = rad(angle);
  lampe.distance = portee;
  return <primitive object={lampe} />;
};
