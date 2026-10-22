import React from 'react';
import * as THREE from 'three';
import { Box } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { G, clamp, memoTex } from './outils';
import { numeroPourFace } from './pixels';

// Bloc de granit numéroté (le fil rouge de la vidéo) : granit gris clair à grain pixel, joint d'un pixel,
// numéro BLANC peint en gros chiffres pixel sur les quatre flancs et sur le dessus.
// Version « objets », indépendante de `BlocNumerote` de la brique « pont » (même esprit).

export const GRANIT = {
  tons: ['#8d9299', '#899096', '#92979e', '#868b93', '#8f949b'],
  grainSombre: '#787d85',
  grainClair: '#a2a6ac',
  joint: '#62676f',
  jointClair: '#a5a9af',
  peinture: '#f6f3ea',
  ombrePeinture: '#5d626a',
};

const PX = 24; // pixels sur la hauteur d'un bloc

function texFace(w: number, h: number, graine: number, n: number | string | undefined, peint: number, face: number): THREE.Texture {
  const pq = Math.round(clamp(peint) * 12);
  return memoTex(`granit:${w}:${h}:${graine}:${n ?? '-'}:${pq}:${face}`, () => {
    const num = n === undefined || pq === 0 ? null : numeroPourFace(n, w, h, 3);
    const x0 = num ? Math.floor((w - num.w) / 2) : 0, y0 = num ? Math.floor((h - num.h) / 2) : 0;
    const limite = num ? x0 + (num.w * pq) / 12 : 0;
    const blanc = (x: number, y: number) => !!num && x < limite && num.plein(x - x0, y - y0);
    const s = graine * 13 + face * 5;
    return pixelTexture(w, h, (x, y) => {
      if (blanc(x, y)) return GRANIT.peinture;
      // ombre d'un pixel en bas à droite : le chiffre se détache en plein soleil comme à l'ombre
      if (blanc(x - 1, y - 1) || blanc(x, y - 1) || blanc(x - 1, y)) return GRANIT.ombrePeinture;
      if (y === h - 1 || x === w - 1) return GRANIT.joint;
      if (y === 0 || x === 0) return GRANIT.jointClair;
      if (hash2(x + s, y * 3, 951) > 0.955) return GRANIT.grainSombre;
      if (hash2(x * 3, y + s, 952) > 0.965) return GRANIT.grainClair;
      return GRANIT.tons[Math.floor(hash2(Math.floor(x / 3) + s, Math.floor(y / 3), 950) * GRANIT.tons.length)];
    });
  });
}

export type PropsBlocGranit = {
  /** centre de la BASE du bloc */
  position?: V3;
  /** [tangage, lacet, roulis] en degrés, pivot = centre de la base */
  rotation?: V3;
  /** [long, haut, profond] ; défaut 2 × 1 × 1 (le gros bloc des camions). Le bloc de parement du pont : [1, 0.5, 0.5] */
  taille?: V3;
  /** numéro peint (absent = granit nu) */
  n?: number | string;
  /** 0…1 : le numéro se peint de gauche à droite (défaut 1) */
  peint?: number;
  /** variante du grain */
  graine?: number;
  /** écrasement vertical à volume constant (0,85 = tassé) */
  ecrase?: number;
};

/** Bloc de granit numéroté. Le numéro se lit sur +Z, −Z, +X, −X et sur le dessus. */
export const BlocGranit: React.FC<PropsBlocGranit> = ({ position = [0, 0, 0], rotation = [0, 0, 0], taille = [2, 1, 1], n, peint = 1, graine = 0, ecrase = 1 }) => {
  const [l, h, p] = taille;
  const ppu = PX / h;
  const wl = Math.max(8, Math.round(l * ppu)), wp = Math.max(8, Math.round(p * ppu));
  const g = graine + (typeof n === 'number' ? n : 0) * 7;
  const long = texFace(wl, PX, g, n, peint, 0), long2 = texFace(wl, PX, g, n, peint, 1);
  const bout = texFace(wp, PX, g, n, peint, 2);
  const dessus = texFace(wl, wp, g, n, peint, 3);
  const nu = texFace(wl, wp, g, undefined, 0, 4);
  const k = 1 / Math.sqrt(Math.max(0.2, ecrase));
  return (
    <G at={position} rot={rotation} scale={[k, ecrase, k]}>
      <Box size={[l, h, p]} at={[0, h / 2, 0]} skin={{ pz: long, nz: long2, px: bout, nx: bout, py: dessus, ny: nu }} />
    </G>
  );
};
