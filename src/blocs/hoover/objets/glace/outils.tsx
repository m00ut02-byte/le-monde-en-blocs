import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { clamp, cubeUnite, lerp, mat, memoTex, ton } from '../../../pont/objets/outils';

// Outils de la brique « objets » de la vidéo 10 (usine à glace, glace, effets) : textures pixel
// (brique, tôle ondulée, glace, bois), vapeur froide qui coule. Tout est fonction pure de l'image.

export { clamp, lerp };

const H = (a: number, b: number, s: number) => hash2(a, b, s);

/** Mur de briques rouille, joints clairs ; 16 pixels par mètre (`l` × `h` en mètres). */
export function texBrique(l: number, h: number): THREE.Texture {
  const w = Math.max(4, Math.round(l * 16)), hh = Math.max(4, Math.round(h * 16));
  return memoTex(`hv:brique:${w}:${hh}`, () =>
    pixelTexture(w, hh, (x, y) => {
      const rang = Math.floor(y / 3), dec = rang % 2 ? 3 : 0;
      if (y % 3 === 2) return '#b9a48c';
      if ((x + dec) % 6 === 5) return '#a8927a';
      const b = Math.floor((x + dec) / 6);
      const k = H(b, rang, 701);
      const base = k < 0.18 ? '#7a3a28' : k < 0.5 ? '#8e4630' : k < 0.85 ? '#9c5236' : '#a86040';
      return ton(base, 1 + 0.08 * (H(x, y, 702) - 0.5));
    }),
  );
}

/** Tôle ondulée galvanisée (nervures verticales tous les 4 pixels), coulures de rouille ; 16 px/m. */
export function texTole(l: number, h: number, base = '#aeb4b4', rouille = 0.5): THREE.Texture {
  const w = Math.max(4, Math.round(l * 16)), hh = Math.max(4, Math.round(h * 16));
  return memoTex(`hv:tole:${w}:${hh}:${base}:${rouille}`, () =>
    pixelTexture(w, hh, (x, y) => {
      const n = x % 4;
      let c = ton(base, n === 0 ? 1.12 : n === 1 ? 1.03 : n === 2 ? 0.92 : 0.8);
      if (y % 24 === 23) c = ton(base, 0.72);
      // coulures de rouille sous les rivets
      const col = Math.floor(x / 4);
      if (H(col, Math.floor(y / 24), 711) < 0.12 * rouille && (y % 24) < 6 + 14 * H(col, 3, 712)) c = n < 2 ? '#a0703e' : '#7c5432';
      if (H(x, y, 713) > 0.97) c = ton(c, 0.85);
      return c;
    }),
  );
}

/** Planches de bois grisé par le soleil (fil horizontal), 16 px/m. */
export function texBois(l: number, h: number, base = '#9a8466'): THREE.Texture {
  const w = Math.max(4, Math.round(l * 16)), hh = Math.max(2, Math.round(h * 16));
  return memoTex(`hv:bois:${w}:${hh}:${base}`, () =>
    pixelTexture(w, hh, (x, y) => {
      if (y % 4 === 3) return ton(base, 0.66);
      const p = Math.floor(y / 4);
      let v = 0.92 + 0.16 * H(p, 1, 721) + 0.06 * (H(Math.floor(x / 3), y, 722) - 0.5);
      if (H(x, y, 723) > 0.96) v -= 0.12;
      return ton(base, v);
    }),
  );
}

/** Glace : bleu lumineux, liseré clair sur les arêtes, bulles et stries blanches. */
export const texGlace = () =>
  memoTex('hv:glace', () =>
    pixelTexture(16, 16, (x, y) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return '#c4eeff';
      if (x === 1 || y === 1 || x === 14 || y === 14) return '#6cc6f0';
      const k = H(x, y, 731);
      if (k > 0.94) return '#dcf5ff';
      if (Math.abs(x - 8 + (y % 5) * 0.4) < 1 && H(y, 2, 732) > 0.4) return '#9ad8f6';
      return k < 0.3 ? '#2f98d4' : k < 0.7 ? '#3aa4dc' : '#4bb0e2';
    }),
  );

const vapeurs = new Map<string, THREE.MeshStandardMaterial>();
function matVapeur(c: string, op: number): THREE.MeshStandardMaterial {
  const cle = `${c}/${op}`;
  let m = vapeurs.get(cle);
  if (!m) {
    m = mat(c, { rugosite: 1, lueur: 0.3, opacite: op, env: 0.2 }).clone();
    m.fog = true;
    vapeurs.set(cle, m);
  }
  return m;
}

export type PropsVapeurFroide = {
  /** image courante */
  f: number;
  /** centre de la zone d'émission */
  origine: V3;
  /** demi-dimensions de la zone d'émission (défaut [0.5, 0.2, 0.1]) */
  etendue?: V3;
  /** vitesse moyenne de sortie, m/s (défaut [0, -0.2, 0.8] : elle sort par +Z et retombe) */
  vitesse?: V3;
  /** cubes vivants en même temps (défaut 18) */
  n?: number;
  /** durée de vie d'un cube, en images (défaut 70) */
  vie?: number;
  /** côté d'un cube à la naissance et en fin de vie (défaut [0.15, 0.9]) */
  taille?: [number, number];
  /** y du sol : arrivée au sol, la vapeur s'étale au lieu de descendre (défaut 0) */
  sol?: number;
  /** 0…1 : part des cubes émis (défaut 1) */
  debit?: number;
  /** opacité de départ (défaut 0,42) */
  opacite?: number;
  couleur?: string;
  graine?: number;
};

/**
 * Vapeur froide : de gros cubes blancs translucides qui sortent, RETOMBENT (l'air froid est lourd),
 * roulent au ras du sol en s'étalant, gonflent et s'effacent. Fonction pure de l'image.
 */
export const VapeurFroide: React.FC<PropsVapeurFroide> = ({
  f, origine, etendue = [0.5, 0.2, 0.1], vitesse = [0, -0.2, 0.8], n = 18, vie = 70, taille = [0.15, 0.9], sol = 0, debit = 1, opacite = 0.42, couleur = '#eef8ff', graine = 0,
}) => {
  if (debit <= 0) return null;
  const pas = vie / n;
  const i0 = Math.floor(f / pas);
  const cubes: React.ReactNode[] = [];
  for (let j = 0; j < n; j++) {
    const i = i0 - j;
    const age = f - i * pas;
    if (age < 0 || age >= vie) continue;
    const r = (k: number) => H(i * 5 + k * 13, graine * 29 + k, 740 + k);
    if (r(9) > debit) continue;
    const u = age / vie, t = age / 30;
    const fr = (1 - Math.exp(-0.9 * t)) / 0.9; // la vitesse s'éteint doucement
    const ec = 1 + 0.6 * u; // la nappe s'élargit
    let y = origine[1] + (r(2) - 0.5) * 2 * etendue[1] + (vitesse[1] - 0.15) * fr - 0.18 * t * t;
    const s = lerp(taille[0], taille[1], Math.sqrt(u)) * (0.7 + 0.6 * r(6));
    y = Math.max(y, sol + s * 0.42);
    const p: V3 = [
      origine[0] + (r(0) - 0.5) * 2 * etendue[0] * ec + (vitesse[0] + (r(1) - 0.5) * 0.5) * fr,
      y,
      origine[2] + (r(4) - 0.5) * 2 * etendue[2] + (vitesse[2] + (r(5) - 0.5) * 0.3) * fr,
    ];
    const vis = Math.min(1, age / 6) * (1 - clamp((u - 0.55) / 0.45));
    const op = Math.round(opacite * vis * 10) / 10;
    if (op <= 0) continue;
    cubes.push(<mesh key={i} geometry={cubeUnite()} material={matVapeur(couleur, op)} position={p} scale={[s * 1.25, s * 0.75, s]} rotation={[0, r(7) * 3 + t * 0.25, 0]} renderOrder={5} />);
  }
  return <>{cubes}</>;
};
