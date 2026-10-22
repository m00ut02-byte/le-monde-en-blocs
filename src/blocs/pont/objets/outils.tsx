import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { Bloc, cles, cubeUnite, lisse, mat, matPure, memo } from '../../wombat/objets/outils';
import { clamp, lerp, memoTex, plus, rad, Segment, tourne } from '../../parachute/objets/outils';

// Outils communs aux objets de la vidéo 5 « le pont de Londres » : on réutilise par import les outils des
// vidéos 3 et 4 (matières en cache, petits pavés, courbes par clés), et on ajoute : teintes, tôle peinte en
// pixels, pop élastique, panache de petits cubes (fumée, poussière, écume) fonction pure de l'image.

export { Bloc, cles, cubeUnite, lisse, mat, matPure, memo, clamp, lerp, memoTex, plus, rad, Segment, tourne };

/** Éclaircit (k > 1) ou fonce (k < 1) une couleur '#rrggbb'. */
export function ton(c: string, k: number): string {
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
}

/** Partie fractionnaire positive. */
export const frac = (v: number) => v - Math.floor(v);

/**
 * Pop élastique : 0 → rien, puis dépasse (1,18), se tasse (0,94), se pose à 1.
 * @returns [échelle horizontale, échelle verticale]
 */
export function pop(u: number): [number, number] {
  const t = clamp(u);
  if (t <= 0) return [0, 0];
  const s = cles(t, [[0, 0], [0.38, 1.18], [0.62, 0.94], [0.82, 1.03], [1, 1]]);
  const e = cles(t, [[0, 1.25], [0.38, 1.12], [0.62, 0.9], [0.82, 1.04], [1, 1]]);
  return [s / Math.sqrt(e), s * e];
}

/** Oscillation amortie (u de 0 à 1 après un choc) : `tours` allers-retours, s'éteint à 1. */
export const vibre = (u: number, tours = 4, amorti = 4.5) => (u <= 0 ? 0 : Math.exp(-amorti * u) * Math.sin(2 * Math.PI * tours * u) * (1 - clamp((u - 0.85) / 0.15)));

export type OptionsPlaque = {
  /** écart de luminosité du grain (défaut 0,06) */
  bruit?: number;
  /** taille des taches de grain en pixels (défaut 2) */
  grain?: number;
  /** joints de tôle ou de planches : tous les `pasX` / `pasY` pixels (0 = aucun) */
  pasX?: number;
  pasY?: number;
  /** couleur des joints (défaut : la base foncée de 22 %) */
  joint?: string;
  /** liseré d'un pixel sur le pourtour */
  bord?: string;
  /** dessin par-dessus : renvoie une couleur, ou null pour laisser le fond */
  dessin?: (x: number, y: number) => string | null;
};

/**
 * Surface peinte à grain pixel (tôle, bois peint, cuir) : la couleur est dans la texture, à poser avec `matT`.
 * `cle` doit être unique par dessin. y = 0 est le HAUT de la face.
 */
export function texPlaque(cle: string, w: number, h: number, base: string, o: OptionsPlaque = {}): THREE.Texture {
  return memoTex(`pont:${cle}:${w}:${h}:${base}`, () => {
    const b = o.bruit ?? 0.06, gr = o.grain ?? 2, joint = o.joint ?? ton(base, 0.78);
    const s = (cle.length * 7 + w * 3 + h) % 97;
    return pixelTexture(w, h, (x, y) => {
      const d = o.dessin?.(x, y);
      if (d) return d;
      if (o.bord && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) return o.bord;
      if (o.pasX && x % o.pasX === o.pasX - 1) return joint;
      if (o.pasY && y % o.pasY === o.pasY - 1) return joint;
      const k = hash2(Math.floor(x / gr) + s, Math.floor(y / gr), 930);
      let v = 1 + b * (k - 0.5) * 2;
      if (hash2(x + s, y, 931) > 0.95) v -= b * 1.2;
      return ton(base, v);
    });
  });
}

/** Matière mate portant une texture (couleur blanche : la teinte vient de la texture). */
export const matT = (t: THREE.Texture, o: { rugosite?: number; metal?: number; lueur?: number } = {}) => mat('#ffffff', { map: t, rugosite: o.rugosite ?? 0.88, metal: o.metal, lueur: o.lueur });

/** Pavé à texture (une seule pour toutes les faces). */
export const BlocT: React.FC<{ at: V3; size: V3; t: THREE.Texture; rot?: V3; ombre?: boolean }> = ({ at, size, t, rot, ombre }) => <Bloc at={at} size={size} m={matT(t)} rot={rot} ombre={ombre} />;

/** Pavé de couleur unie (matière en cache). */
export const BlocC: React.FC<{ at: V3; size: V3; c: string; rot?: V3; ombre?: boolean; rugosite?: number; metal?: number; lueur?: number }> = ({ at, size, c, rot, ombre, rugosite, metal, lueur }) => (
  <Bloc at={at} size={size} m={mat(c, { rugosite, metal, lueur })} rot={rot} ombre={ombre} />
);

/** Groupe articulé : pivot, rotation en degrés (ordre YXZ), échelle. */
export const G: React.FC<{ at?: V3; rot?: V3; scale?: V3 | number; children?: React.ReactNode }> = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1, children }) => (
  <group position={at} rotation={[rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ']} scale={scale}>
    {children}
  </group>
);

export type PropsPanache = {
  /** image courante (le panache est une fonction pure de f) */
  f: number;
  /** point d'émission */
  origine: V3;
  /** nombre de cubes vivants en même temps */
  n?: number;
  /** durée de vie d'un cube, en images */
  vie?: number;
  /** vitesse moyenne, unités par seconde */
  vitesse?: V3;
  /** écart de vitesse tiré au hasard (stable), unités par seconde */
  disperse?: V3 | number;
  /** zone d'émission (demi-dimensions) */
  etendue?: V3;
  /** pesanteur (positive = retombe), unités par seconde² */
  pesanteur?: number;
  /** frein de l'air (par seconde) */
  frein?: number;
  /** côté d'un cube à la naissance et en fin de vie */
  taille?: [number, number];
  couleurs?: string[];
  graine?: number;
  /** 0…1 : part des cubes émis (permet de couper ou de doser le panache sans à-coup) */
  debit?: number;
  /** rien ne passe sous cette hauteur */
  sol?: number;
  opacite?: number;
  lueur?: number;
  ombre?: boolean;
};

/**
 * Panache continu de petits cubes (fumée de cheminée, poussière de roues, écume, jets d'eau).
 * Chaque cube naît, grossit d'un coup (pop), dérive, tourne et rétrécit ; aucun hasard : tout sort de `hash2`.
 */
export const Panache: React.FC<PropsPanache> = ({
  f, origine, n = 10, vie = 30, vitesse = [0, 1, 0], disperse = 0.3, etendue = [0, 0, 0], pesanteur = 0, frein = 0, taille = [0.1, 0.3],
  couleurs = ['#e8e8e8'], graine = 0, debit = 1, sol, opacite = 1, lueur = 0, ombre = false,
}) => {
  if (debit <= 0) return null;
  const pas = vie / n;
  const i0 = Math.floor(f / pas);
  const dv: V3 = typeof disperse === 'number' ? [disperse, disperse, disperse] : disperse;
  const cubes: React.ReactNode[] = [];
  for (let j = 0; j < n; j++) {
    const i = i0 - j;
    const age = f - i * pas;
    if (age < 0 || age >= vie) continue;
    const r = (k: number) => hash2(i * 3 + k * 17, graine * 31 + k, 940 + k);
    if (r(9) > debit) continue;
    const t = age / 30, u = age / vie;
    // frein : la vitesse s'éteint (intégrale fermée)
    const k = frein > 0 ? (1 - Math.exp(-frein * t)) / frein : t;
    const p: V3 = [
      origine[0] + (r(0) - 0.5) * 2 * etendue[0] + (vitesse[0] + (r(1) - 0.5) * 2 * dv[0]) * k,
      origine[1] + (r(2) - 0.5) * 2 * etendue[1] + (vitesse[1] + (r(3) - 0.5) * 2 * dv[1]) * k - 0.5 * pesanteur * t * t,
      origine[2] + (r(4) - 0.5) * 2 * etendue[2] + (vitesse[2] + (r(5) - 0.5) * 2 * dv[2]) * k,
    ];
    if (sol !== undefined && p[1] < sol) continue;
    const s = lerp(taille[0], taille[1], u) * Math.min(1, age / 2.5) * (1 - clamp((u - 0.7) / 0.3)) * (0.75 + 0.5 * r(6));
    if (s < 0.004) continue;
    const c = couleurs[Math.min(couleurs.length - 1, Math.floor(r(7) * couleurs.length))];
    cubes.push(
      <mesh key={i} geometry={cubeUnite()} material={mat(c, { rugosite: 1, opacite, lueur, env: 0.2 })} position={p} scale={s} rotation={[r(8) * 3 + t * 1.3, r(6) * 3 + t * 0.9, 0]} castShadow={ombre} renderOrder={opacite < 1 ? 4 : 0} />,
    );
  }
  return <>{cubes}</>;
};

/** Point local d'un objet → point du monde (position, lacet en degrés, échelle). */
export function versMonde(local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 {
  return plus(position, tourne([local[0] * echelle, local[1] * echelle, local[2] * echelle], [0, lacet, 0]));
}
