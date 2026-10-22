import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { Box, Joint } from '../../kit/rig';

// Panier de vannerie rempli de gros pains CONIQUES (cuits dans des moules en cloche : ni miches ni
// baguettes). Accessoire posé au sol ou accroché à l'épaule d'un porteur (c'est un groupe ordinaire :
// on le place et on l'oriente). L'origine est au centre du FOND du panier.

let vannerie: THREE.Texture | null = null;
let croute: THREE.Texture | null = null;
function textures() {
  // tressage : brins clairs et sombres en damier décalé
  vannerie ??= pixelTexture(8, 6, (x, y) => {
    const brin = (x + (y % 2) * 2) % 4;
    if (y === 0) return '#8d7648';
    return brin < 2 ? (hash2(x, y, 61) > 0.8 ? '#b9a57a' : '#a8925f') : '#75603a';
  });
  // croûte brun doré, un peu farinée
  croute ??= pixelTexture(4, 4, (x, y) => (hash2(x, y, 62) > 0.8 ? '#c9a878' : hash2(x, y, 63) > 0.72 ? '#8f6a40' : '#ab8455'));
  return { vannerie, croute };
}

export type PropsPanierPains = {
  /** centre du FOND du panier, en unités monde (défaut [0, 0, 0]) */
  position?: V3;
  /** rotation en degrés, ordre YXZ (défaut [0, 0, 0]) */
  rotation?: V3;
  /** échelle (défaut 1 : panier de 0,56 × 0,3 × 0,42, pains de 0,3 de haut) */
  echelle?: number;
  /** nombre de pains, 0 à 6 (défaut 5) */
  pains?: number;
};

const PLACES: [number, number, number][] = [[-0.17, -0.08, 8], [0.01, -0.1, -12], [0.18, -0.06, 20], [-0.08, 0.09, -25], [0.1, 0.1, 14], [-0.2, 0.1, -6]];

export const PanierPains: React.FC<PropsPanierPains> = ({ position = [0, 0, 0], rotation = [0, 0, 0], echelle = 1, pains = 5 }) => {
  const t = textures();
  return (
    <Joint at={position} rot={rotation} scale={echelle}>
      {/* corps évasé : deux pavés tressés, un bord plus sombre */}
      <Box size={[0.48, 0.16, 0.36]} at={[0, 0.08, 0]} skin={t.vannerie} />
      <Box size={[0.56, 0.12, 0.42]} at={[0, 0.2, 0]} skin={t.vannerie} />
      <Box size={[0.6, 0.04, 0.46]} at={[0, 0.27, 0]} color="#75603a" />
      <Box size={[0.5, 0.02, 0.36]} at={[0, 0.275, 0]} color="#4a3a22" />
      {/* pains coniques : trois pavés empilés qui s'effilent, couchés de travers les uns sur les autres */}
      {PLACES.slice(0, Math.max(0, Math.min(6, pains))).map(([x, z, lacet], i) => (
        <Joint key={i} at={[x, 0.2 + (i % 2) * 0.02, z]} rot={[(i % 3) * 7 - 7, lacet, (i % 2 ? -1 : 1) * (5 + i * 2)]}>
          <Box size={[0.16, 0.1, 0.16]} at={[0, 0.05, 0]} skin={t.croute} />
          <Box size={[0.125, 0.09, 0.125]} at={[0, 0.145, 0]} skin={t.croute} />
          <Box size={[0.09, 0.08, 0.09]} at={[0, 0.23, 0]} skin={t.croute} />
          <Box size={[0.055, 0.06, 0.055]} at={[0, 0.3, 0]} skin={t.croute} />
        </Joint>
      ))}
    </Joint>
  );
};
