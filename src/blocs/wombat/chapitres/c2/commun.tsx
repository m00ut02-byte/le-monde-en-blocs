import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { hash2 } from '../../../kit/noise';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';
import sons from '../../sons.json';

// Outils communs aux deux plans du chapitre C2 (S03 la souche de nuit, S04 la démonstration sur la pierre bombée) :
// mode essai, herbes qui plient au vent, éclats du « pop », poussière, gains des repères sonores.

export const W = LARGEUR;
export const H = HAUTEUR;

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/**
 * Mode essai (réglage des cadrages sans toucher au code) : une image de la composition = un essai.
 *   --props fichier.json : {"c2":{"essais":[{"f":300,"cam":{"pos":[…],"target":[…],"fov":40}},{"f":420}]}}
 * `f` = image GLOBALE rendue, `cam` = caméra imposée (absente : celle du plan). Sans cette prop (vidéo finale), rien n'est modifié.
 */
export type EssaiC2 = { f: number; cam?: Cam };
export function essaisC2(): EssaiC2[] | null {
  const p = getInputProps() as { c2?: { essais?: EssaiC2[] } } | undefined;
  return p?.c2?.essais ?? null;
}

// ——— sons ———
type Catalogue = Record<string, { gain_db_conseille?: number }>;
/** Gain ABSOLU d'un repère : le gain conseillé du catalogue plus un écart en dB (négatif = plus discret). */
export const gain = (son: string, ecart: number): number => Math.round((((sons as unknown as Catalogue)[son]?.gain_db_conseille ?? 0) + ecart) * 10) / 10;
/** un nombre de secondes du catalogue, en images */
export const im = (s: number) => Math.round(s * 30);

// ——— herbes sèches qui plient au vent ———
/** mêmes pailles que le semis du bush (pied, pointe) */
const PAILLES: [string, string][] = [['#c4ad6c', '#e8dba8'], ['#bca465', '#e0d09a'], ['#cfba7c', '#f0e4b6'], ['#b39a5c', '#d8c68e'], ['#c9b67c', '#ece0b0']];

/** pailles plus sourdes (hautes herbes qui ne doivent pas éblouir sous une lampe d'appoint) */
const PAILLES_SOURDES: [string, string][] = [['#8f8058', '#b7a878'], ['#857650', '#ad9d6e'], ['#96885e', '#bfb082']];

export type Touffe = { x: number; z: number; /** hauteur des plus grands brins */ h: number; graine: number; /** nombre de brins (défaut 6) */ brins?: number; /** brins d'un seul tenant (touffes lointaines) */ simple?: boolean; /** pailles sourdes */ sourde?: boolean; /** épaisseur des brins (défaut 1 ; 0,5 pour le tout premier plan) */ epais?: number };

/**
 * Touffes d'herbe sèche animées. `plie(t)` = angle en degrés dont la touffe se couche vers −X (rafale, frémissement) :
 * le pied plie un peu, la pointe davantage (le brin se courbe).
 */
export const Herbes: React.FC<{ touffes: Touffe[]; plie: (t: Touffe) => number; y?: number }> = ({ touffes, plie, y = 0 }) => {
  const brins = useMemo(
    () =>
      touffes.map((t) => {
        const n = t.brins ?? 6;
        const pal = t.sourde ? PAILLES_SOURDES : PAILLES;
        const [col, haut] = pal[Math.floor(hash2(t.graine, 1, 2041) * pal.length)];
        return Array.from({ length: n }, (_, k) => {
          const a = hash2(t.graine, k, 2042) * Math.PI * 2, d = hash2(t.graine, k, 2043) * 0.13;
          const hh = t.h * (1 - d * 2.6) * (0.55 + 0.45 * hash2(t.graine, k, 2044));
          const e = (0.018 + 0.014 * hash2(t.graine, k, 2045)) * (t.epais ?? 1);
          return { at: [Math.cos(a) * d, 0, Math.sin(a) * d] as V3, ecarte: [Math.sin(a) * d * 90, 0, -Math.cos(a) * d * 90] as V3, hh, e, col, haut, mou: 0.8 + 0.4 * hash2(t.graine, k, 2046) };
        });
      }),
    [touffes],
  );
  return (
    <>
      {touffes.map((t, i) => {
        const p = plie(t);
        return (
          <Joint key={i} at={[t.x, y, t.z]}>
            {brins[i].map((b, k) =>
              t.simple ? (
                <Joint key={k} at={b.at} rot={[b.ecarte[0], 0, b.ecarte[2] + p * b.mou]}>
                  <Box size={[b.e, b.hh, b.e]} at={[0, b.hh / 2, 0]} color={b.haut} />
                </Joint>
              ) : (
                <Joint key={k} at={b.at} rot={[b.ecarte[0], 0, b.ecarte[2] + p * b.mou * 0.55]}>
                  <Box size={[b.e, b.hh * 0.56, b.e]} at={[0, b.hh * 0.28, 0]} color={b.col} />
                  <Joint at={[0, b.hh * 0.56, 0]} rot={[b.ecarte[0] * 0.6, 0, b.ecarte[2] * 0.6 + p * b.mou * 0.6]}>
                    <Box size={[b.e * 0.62, b.hh * 0.46, b.e * 0.62]} at={[0, b.hh * 0.23, 0]} color={b.haut} />
                  </Joint>
                </Joint>
              ),
            )}
          </Joint>
        );
      })}
    </>
  );
};

// ——— petits effets ———
const matEclat = new Map<string, THREE.MeshBasicMaterial>();
const eclat = (couleur: string, force: number) => {
  const cle = `${couleur}/${force}`;
  let m = matEclat.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(force), toneMapped: false, fog: false });
    matEclat.set(cle, m);
  }
  return m;
};
let geoCube: THREE.BoxGeometry | null = null;
const cube = () => (geoCube ??= new THREE.BoxGeometry(1, 1, 1));

/** Éclats clairs qui jaillissent d'un point (le « pop » du cube, un sursaut) : t = images depuis l'instant. */
export const Eclats: React.FC<{ at: V3; t: number; n?: number; rayon?: number; duree?: number; taille?: number; couleur?: string; graine?: number; plat?: boolean }> = ({ at, t, n = 8, rayon = 0.3, duree = 12, taille = 0.04, couleur = '#ffe9a8', graine = 1, plat = false }) => {
  if (t < 0 || t > duree) return null;
  const u = t / duree;
  const sortie = 1 - Math.pow(1 - sat(u * 1.25), 3);
  return (
    <group position={at}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + (hash2(i, graine, 2051) - 0.5) * 0.7;
        const el = plat ? 0.25 + 0.5 * hash2(i, graine, 2052) : (hash2(i, graine, 2052) - 0.15) * 1.3;
        const r = rayon * (0.45 + 0.55 * hash2(i, graine, 2053)) * sortie;
        const s = taille * (0.7 + 0.6 * hash2(i, graine, 2054)) * (1 - u);
        return <mesh key={i} geometry={cube()} material={eclat(couleur, 1.7)} position={[Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r - 0.5 * rayon * u * u, Math.sin(a) * Math.cos(el) * r]} rotation={[t * 0.5 + i, t * 0.4, i]} scale={s} />;
      })}
    </group>
  );
};

/** Petite bouffée de poussière au sol (la boulette tombe dans l'herbe) : t = images depuis le choc. */
export const Bouffee: React.FC<{ at: V3; t: number; n?: number; duree?: number; couleurs?: string[] }> = ({ at, t, n = 7, duree = 16, couleurs = ['#d9cfae', '#c9bd98', '#e6dcbc'] }) => {
  if (t < 0 || t > duree) return null;
  const u = t / duree;
  const sortie = 1 - Math.pow(1 - u, 2.4);
  return (
    <group position={at}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + hash2(i, 3, 2061);
        const r = (0.1 + 0.2 * hash2(i, 4, 2061)) * sortie;
        const s = (0.035 + 0.035 * hash2(i, 5, 2061)) * (1 - u * u);
        return (
          <Joint key={i} at={[Math.cos(a) * r, 0.03 + 0.16 * hash2(i, 6, 2061) * Math.sin(Math.PI * Math.min(1, u * 1.2)), Math.sin(a) * r * 0.6]} rot={[t * 9 + i * 40, i * 50, t * 7]} scale={s}>
            <Box size={[1, 1, 1]} color={couleurs[i % couleurs.length]} />
          </Joint>
        );
      })}
    </group>
  );
};
