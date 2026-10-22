import React, { useMemo } from 'react';
import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { MARQUE, TONS } from './palette';
import { grilleMot } from './glyphes';
import { boite, matiere } from './textures';

// Gros bouton en blocs « ABONNE-TOI » : un poussoir ROUGE (la couleur de marque) à lettres crème,
// haut comme un vrai bouton d'arcade, sur un socle sombre à liseré or.
// `enfonce` 0 → 1 l'écrase de 60 % (il se claque). Rien à voir avec un bouton de plateforme.

/** Taille d'un pixel du bouton, en blocs. */
export const UB = 0.04;
const MARGE_X = 3, MARGE_Y = 3;
/** Lettres hautes : chaque rangée du lettrage est doublée (14 px de haut pour 6 de large). */
const ETIRE = 2;
const GRILLE = grilleMot('ABONNE-TOI');
/** Mesures en pixels du bouton : poussoir (l × h × p) et socle. */
export const BOUTON = {
  l: GRILLE[0].length + 2 * MARGE_X,
  h: GRILLE.length * ETIRE + 2 * MARGE_Y,
  p: 18,
  socleH: 4,
  socleDebord: 3,
  /** course maximale du poussoir (part de sa hauteur) */
  course: 0.6,
};
/** Largeur du bouton en blocs (socle compris). */
export const BOUTON_LARGEUR = (BOUTON.l + 2 * BOUTON.socleDebord) * UB;

let face: THREE.CanvasTexture | null = null;
function faceTexte(): THREE.CanvasTexture {
  if (face) return face;
  const { l, h } = BOUTON;
  const t = TONS.rouge;
  face = pixelTexture(l, h, (x, y) => {
    const gx = x - MARGE_X, gy = Math.floor((y - MARGE_Y) / ETIRE);
    if (y >= MARGE_Y && gy < GRILLE.length && gx >= 0 && gx < GRILLE[0].length && GRILLE[gy][gx]) return TONS.creme.clair;
    if (y === 0) return t.clair;
    if (y >= h - 2) return t.sombre;
    return t.base[Math.floor(rnd('bouton', x, y) * t.base.length)];
  });
  return face;
}

/** Hauteur du dessus du poussoir (en blocs, depuis la base du socle) pour un enfoncement donné. */
export const dessusBouton = (enfonce: number) => (BOUTON.socleH + BOUTON.h * (1 - BOUTON.course * Math.max(0, Math.min(1, enfonce)))) * UB;

export const BoutonAbonne: React.FC<{ enfonce?: number; /** éclair crème à l'impact, 0 → 1 */ flash?: number; at?: V3; rot?: V3; scale?: number }> = ({ enfonce = 0, flash = 0, at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }) => {
  const { l, h, p, socleH, socleDebord } = BOUTON;
  const skins = useMemo(() => {
    const dessus = { ...TONS.rouge, base: [TONS.rouge.clair, TONS.rouge.base[0]] };
    const L = l + 2 * socleDebord, P = p + 2 * socleDebord;
    // socle : flancs encre, arête du haut et dessus en or (le liseré)
    const flanc = (cle: string, w: number) => pixelTexture(w, socleH, (x, y) => (y === 0 ? TONS.or.base[0] : TONS.encre.base[Math.floor(rnd(cle, x, y) * TONS.encre.base.length)]));
    return {
      poussoir: { ...boite('poussoir', l, h, p, TONS.rouge, true, true), pz: faceTexte(), py: matiere('poussoirH', l, p, dessus, false) },
      socle: { px: flanc('sc', P), nx: flanc('sc2', P), pz: flanc('sf', L), nz: flanc('sd', L), py: matiere('socleH', L, P, TONS.or, false), ny: matiere('socleB', L, P, TONS.encre, false) },
    };
  }, [l, h, p, socleH, socleDebord]);
  const e = Math.max(-0.15, Math.min(1, enfonce));
  const u = (v: V3): V3 => [v[0] * UB, v[1] * UB, v[2] * UB];
  return (
    <Joint at={at} rot={rot} scale={scale}>
      <Box size={u([l + 2 * socleDebord, socleH, p + 2 * socleDebord])} at={u([0, socleH / 2, 0])} skin={skins.socle} />
      {/* poussoir : pivot à sa base → il s'écrase vers le socle et s'élargit un peu */}
      <Joint at={u([0, socleH, 0])} scale={[1 + 0.03 * e, 1 - BOUTON.course * e, 1 + 0.05 * e]}>
        <Box size={u([l, h, p])} at={u([0, h / 2, 0])} skin={skins.poussoir} />
        {flash > 0.01 ? (
          <mesh position={u([0, h / 2, 0])}>
            <boxGeometry args={u([l + 0.6, h + 0.6, p + 0.6])} />
            <meshBasicMaterial color={MARQUE.creme} transparent opacity={Math.min(1, flash)} depthWrite={false} fog={false} toneMapped={false} />
          </mesh>
        ) : null}
      </Joint>
    </Joint>
  );
};
