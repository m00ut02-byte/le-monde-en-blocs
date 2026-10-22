import React from 'react';
import { FUSEE } from '../../decors/fusee';
import { Bloc, Blocs, clamp01, h1, lisse, V3 } from './outils';

// VAPEUR (S05, S12) : cumulus de décollage. Des GRAPPES de sphères voxelisées (coquilles de blocs) de tailles variées,
// qui se recouvrent en choux-fleurs ; les petites sphères au bord donnent des bords plus fins. Faux AO : dessus et
// faces tournées vers le haut clairs et chauds (#e2ddd2), dessous et creux (près du centre de la grappe) sombres
// (#9a978f → #b5b0a6). Aucun bleu. Les grappes gonflent avec `quantite` (décalées dans le temps), roulent sur
// elles-mêmes vers l'extérieur (rotation autour de l'axe tangent) et dérivent en se déroulant.
// À `quantite` = 1, 'base' couvre la base de la fusée et monte jusqu'à mi-hauteur (~31 m).
// `sortie` : 'base' (autour de la table), 'tranchee' (panache par le fossé en x = −55, vers −X), 'les2'.

export type SortieVapeur = 'base' | 'tranchee' | 'les2';
export type PropsVapeur = { f: number; quantite?: number; sortie?: SortieVapeur };

export const COULEURS_VAPEUR = { haut: '#e2ddd2', mi: '#cbc6bb', bas: '#b5b0a6', creux: '#9a978f' };
const RAMPE = ['#9a978f', '#a7a39a', '#b5b0a6', '#c2bdb2', '#cbc6bb', '#d6d1c6', '#e2ddd2'];

// gabarit : coquille d'une sphère voxelisée de rayon 3,5 voxels (offsets en voxels + normale)
const GABARIT: { o: V3; n: V3 }[] = [];
for (let i = -4; i <= 4; i++)
  for (let j = -4; j <= 4; j++)
    for (let k = -4; k <= 4; k++) {
      const d = Math.hypot(i, j, k);
      if (d <= 3.5 && d > 2.2) GABARIT.push({ o: [i, j, k], n: [i / d, j / d, k / d] });
    }

type Grappe = { c: V3; R: number; delai: number; graine: number; dir: number };

function grappesBase(n: number): Grappe[] {
  const G: Grappe[] = [];
  for (let g = 0; g < n; g++) {
    const r = (k: number) => h1(g * 7 + k, 401);
    const th = (g / n) * Math.PI * 2 + 0.5 * r(0);
    const anneau = g % 3; // 0 = au pied, 1 = mi, 2 = haut
    const rad = [9, 15, 6][anneau] + 6 * r(1);
    const y = [6, 15, 25][anneau] + 4 * r(2);
    G.push({ c: [FUSEE.x + rad * Math.cos(th), y, FUSEE.z + rad * Math.sin(th) * 0.85], R: [11, 12, 9][anneau] + 3 * r(3), delai: anneau * 0.18 + 0.12 * r(4), graine: g, dir: th });
  }
  return G;
}
function grappesTranchee(n: number): Grappe[] {
  const G: Grappe[] = [];
  for (let g = 0; g < n; g++) {
    const r = (k: number) => h1(g * 7 + k, 503);
    const u = g / Math.max(1, n - 1);
    G.push({ c: [-58 - 26 * u - 6 * r(0), -4 + 18 * u + 4 * r(1), -10 + (r(2) - 0.5) * 16], R: 6 + 5 * u + 2 * r(3), delai: 0.5 * u + 0.1 * r(4), graine: 100 + g, dir: Math.PI });
  }
  return G;
}
const BASE = grappesBase(21);
const TRANCHEE = grappesTranchee(8);

function grappe(f: number, Q: number, G: Grappe, out: Bloc[]) {
  const g = lisse(G.delai, G.delai + 0.4, Q);
  if (g <= 0.01) return;
  const r = (k: number) => h1(G.graine * 11 + k, 77);
  // dérive vers l'extérieur et déroulement (roulis autour de l'axe tangent)
  const ox = Math.cos(G.dir), oz = Math.sin(G.dir);
  const pousse = (2 + 6 * g) * (0.6 + 0.4 * Math.sin(f * 0.012 + r(0) * 6));
  const cx = G.c[0] + ox * pousse, cy = G.c[1] * (0.45 + 0.55 * g), cz = G.c[2] + oz * pousse;
  const roul = f * (0.012 + 0.01 * r(1)) + r(2) * 6.28;
  const cr = Math.cos(roul), sr = Math.sin(roul);
  const nS = 5;
  for (let s = 0; s < nS; s++) {
    const q = (k: number) => h1(s * 13 + k, G.graine + 900);
    // sphère : grosse au centre, petites au bord (bords plus fins)
    const bord = s === 0 ? 0 : 0.55 + 0.45 * q(0);
    const rs = G.R * g * (s === 0 ? 0.62 : 0.5 - 0.22 * bord + 0.1 * q(1));
    if (rs < 0.6) continue;
    const a = q(2) * Math.PI * 2;
    // position locale : radiale (dans le plan de roulis) + latérale
    const lr = Math.cos(a) * G.R * g * bord * 0.75, ly = (Math.sin(a) * 0.6 + 0.15) * G.R * g * bord * 0.75;
    const lt = (q(3) - 0.5) * G.R * g * 0.9;
    const rr = lr * cr - ly * sr, yy = lr * sr + ly * cr;
    const sc: V3 = [cx + ox * rr - oz * lt, cy + yy, cz + oz * rr + ox * lt];
    const v = rs / 3.5;
    const dec = 0.37 * s + 0.11 * G.graine; // décale les grilles de deux sphères : jamais de faces coplanaires
    for (const b of GABARIT) {
      const p: V3 = [sc[0] + (b.o[0] + dec) * v, sc[1] + b.o[1] * v + dec * 0.13, sc[2] + (b.o[2] - dec * 0.7) * v];
      // faux AO : normale vers le haut + hauteur dans la grappe + éloignement du centre de la grappe
      const dc = Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz) / Math.max(1, G.R * g);
      const ao = 0.42 * (0.5 + 0.5 * b.n[1]) + 0.33 * clamp01((p[1] - cy) / (G.R * g) * 0.5 + 0.5) + 0.25 * clamp01(dc);
      const ci = Math.max(0, Math.min(6, Math.round(ao * 7.4 - 0.9 + (h1(b.o[0] * 31 + b.o[1] * 7 + b.o[2], s) - 0.5) * 0.8)));
      out.push({ p, s: v * 1.02, c: RAMPE[ci] });
    }
  }
}

export const Vapeur: React.FC<PropsVapeur> = ({ f, quantite = 1, sortie = 'base' }) => {
  const Q = clamp01(quantite);
  if (Q <= 0.01) return null;
  const blocs: Bloc[] = [];
  if (sortie !== 'tranchee') for (const G of BASE) grappe(f, Q, G, blocs);
  if (sortie !== 'base') for (const G of TRANCHEE) grappe(f, Q, G, blocs);
  return <Blocs blocs={blocs} eclaire max={26000} />;
};
