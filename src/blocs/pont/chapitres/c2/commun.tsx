import React from 'react';
import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { Clapot, Londres, RefletTamise } from '../../decors/Londres';
import { Pont, REPERES_PONT } from '../../decors/Pont';
import type { PropsPont } from '../../decors/Pont';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';
import sons from '../../sons.json';

// Outils communs aux deux plans du chapitre C2 (S04 la corde et les 283 mètres, S05 le démontage) :
// mode essai, décor de Londres avec le vrai pont et son reflet, petites aides de calcul, gains des repères sonores.

export const W = LARGEUR;
export const H = HAUTEUR;

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const melange = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rad = (d: number) => (d * Math.PI) / 180;
/** Point du repère d'un objet tourné de `lacet` degrés autour de Y (même convention que l'humain : +Z local = devant) → monde. */
export const versMondeLacet = (local: V3, at: V3, lacet: number): V3 => {
  const a = rad(lacet);
  return [at[0] + local[0] * Math.cos(a) + local[2] * Math.sin(a), at[1] + local[1], at[2] - local[0] * Math.sin(a) + local[2] * Math.cos(a)];
};
/** Lacet (degrés) qui fait regarder de `de` vers `vers`. */
export const lacetVers = (de: V3, vers: V3) => (Math.atan2(vers[0] - de[0], vers[2] - de[2]) * 180) / Math.PI;

/**
 * Mode essai (réglage des cadrages sans toucher au code) : une image de la composition = un essai.
 *   --props fichier.json : {"c2":{"essais":[{"f":330,"cam":{"pos":[…],"target":[…],"fov":40}},{"f":420}]}}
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

// ——— le décor : Londres, le vrai pont (les piles restent dans l'eau), son reflet, le clapot au pied des piles ———
export const DecorLondres: React.FC<{ f: number; pont?: Partial<PropsPont>; brume?: number; children?: React.ReactNode }> = ({ f, pont, brume, children }) => (
  <>
    <Londres f={f} brume={brume} />
    <Pont fondations="toujours" {...pont} />
    <RefletTamise>
      <Pont fondations="toujours" {...pont} poussiere={0} />
    </RefletTamise>
    {REPERES_PONT.piles.map((p, i) => (
      <Clapot key={i} centre={[p.cx, 0]} demi={[1, 3.4]} f={f} graine={i} />
    ))}
    {children}
  </>
);
