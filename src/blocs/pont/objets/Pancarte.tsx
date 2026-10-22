import React from 'react';
import * as THREE from 'three';
import { Box } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { BlocC, G, Segment, clamp, cles, memoTex, ton, vibre } from './outils';
import { ligne57 } from './pixels';

// Pancarte de bois : « VENDU » (panneau rouge, lettres blanches, plantée sur son piquet d'un coup sec : elle
// tombe, s'écrase, vibre) ou « À VENDRE » (écriteau crème à lettres rouges, pendu par deux ficelles à un clou :
// il tombe, se balance, s'amortit). Texte en pixels, 5 × 7, vérifié lettre par lettre.

export type StylePancarte = 'vendu' | 'aVendre';
const STYLES = {
  vendu: { fond: '#c3291f', encre: '#f3eee0', bord: '#f3eee0', lignes: ['VENDU'] },
  aVendre: { fond: '#eadfc2', encre: '#a8261c', bord: '#a8261c', lignes: ['À', 'VENDRE'] },
};
const PIXEL = 0.04; // taille d'un pixel du panneau, en unités
const BOIS = '#8a6a48', BOIS_SOMBRE = '#6b5036';

type Mise = { w: number; h: number; tex: THREE.Texture; dos: THREE.Texture };
function panneau(style: StylePancarte, texte?: string): Mise {
  const S = STYLES[style];
  const lignes = (texte ? texte.split('|') : S.lignes).map(ligne57);
  const marge = 4, inter = 2;
  const w = Math.max(...lignes.map((l) => l.w)) + 2 * marge;
  const h = lignes.reduce((a, l) => a + l.h, 0) + inter * (lignes.length - 1) + 2 * marge;
  const cle = `pancarte:${style}:${texte ?? ''}`;
  const tex = memoTex(cle, () =>
    pixelTexture(w, h, (x, y) => {
      if (x === 1 || y === 1 || x === w - 2 || y === h - 2) return x === 0 || y === 0 || x === w - 1 || y === h - 1 ? S.fond : S.bord;
      let y0 = marge;
      for (const l of lignes) {
        const x0 = Math.floor((w - l.w) / 2);
        if (y >= y0 && y < y0 + l.h && l.plein(x - x0, y - y0)) return S.encre;
        y0 += l.h + inter;
      }
      // peinture sur planches : un joint discret toutes les 6 rangées, grain léger
      const k = 1 + 0.05 * (hash2(x >> 1, y >> 1, 960) - 0.5) - (y % 6 === 5 ? 0.07 : 0);
      return ton(S.fond, k);
    }),
  );
  const dos = memoTex(`${cle}:dos`, () => pixelTexture(w, h, (x, y) => (y % 6 === 5 ? BOIS_SOMBRE : ton(BOIS, 1 + 0.1 * (hash2(x >> 2, y, 961) - 0.5)))));
  return { w: w * PIXEL, h: h * PIXEL, tex, dos };
}

/** Dimensions du panneau (unités, à l'échelle 1) : `taillePancarte('vendu')` → [1,48 ; 0,6]. */
export function taillePancarte(style: StylePancarte = 'vendu', texte?: string): [number, number] {
  const p = panneau(style, texte);
  return [p.w, p.h];
}

export const PANCARTE = {
  /** hauteur du piquet de la pancarte plantée (du pied au milieu du panneau) */
  hauteurPiquet: 1.0,
  /** longueur des ficelles de l'écriteau accroché (du clou au haut du panneau) */
  ficelle: 0.32,
  epaisseur: 0.06,
};

export type PropsPancarte = {
  /** plantée : pied du piquet ; accrochée : le clou */
  position?: V3;
  /** 0 = le texte regarde +Z */
  lacet?: number;
  /** `'vendu'` (rouge) ou `'aVendre'` (écriteau crème) */
  style?: StylePancarte;
  /** `'plantee'` (sur piquet, défaut de « vendu ») ou `'accrochee'` (pendue à un clou, défaut de « aVendre ») */
  mode?: 'plantee' | 'accrochee';
  /** 0…1 : 0 = absente ; plantée d'un coup sec vers 0,3 puis elle vibre ; 1 = au repos */
  apparition?: number;
  /** image courante : léger frémissement au repos */
  f?: number;
  /** de combien le piquet s'enfonce sous `position` (défaut 0 : posé sur un parapet de pierre) */
  enfonce?: number;
  echelle?: number;
  /** autre texte, lignes séparées par « | » (caractères : chiffres, A D E N R U V À) */
  texte?: string;
};

const IMPACT = 0.3;

export const Pancarte: React.FC<PropsPancarte> = ({ position = [0, 0, 0], lacet = 0, style = 'vendu', mode, apparition = 1, f = 0, enfonce = 0, echelle = 1, texte }) => {
  const u = clamp(apparition);
  if (u <= 0) return null;
  const p = panneau(style, texte);
  const m = mode ?? (style === 'vendu' ? 'plantee' : 'accrochee');
  const apres = (u - IMPACT) / (1 - IMPACT);
  const visage = <Box size={[p.w, p.h, PANCARTE.epaisseur]} skin={{ pz: p.tex, nz: p.dos }} color={ton(BOIS, 0.9)} />;

  if (m === 'plantee') {
    const H = PANCARTE.hauteurPiquet;
    // elle arrive de haut, penchée, et se plante : écrasement à l'impact, puis vibration amortie
    const chute = u < IMPACT ? cles(u / IMPACT, [[0, 1.5], [0.25, 1.7], [1, 0]]) : 0;
    const penche = u < IMPACT ? cles(u / IMPACT, [[0, -16], [0.3, -20], [1, 0]]) : 0;
    const ecrase = u < IMPACT ? 1.12 : 1 - 0.2 * Math.exp(-9 * apres) * Math.cos(apres * 22);
    const v = vibre(apres, 5, 4.2);
    const repos = 0.5 * Math.sin(f * 0.11);
    const taille = Math.min(1, u / 0.08);
    return (
      <G at={[position[0], position[1] + chute * echelle, position[2]]} rot={[0, lacet, 0]} scale={echelle * taille}>
        <G rot={[penche * 0.4, 0, penche + v * 13 + repos]} scale={[1 / Math.sqrt(ecrase), ecrase, 1 / Math.sqrt(ecrase)]}>
          <BlocC at={[0, (H + 0.26 - enfonce) / 2, -0.02]} size={[0.11, H + 0.26 + enfonce, 0.09]} c={BOIS} />
          <BlocC at={[0, -enfonce - 0.02, -0.02]} size={[0.07, 0.12, 0.06]} c={BOIS_SOMBRE} />
          {/* le panneau suit avec un temps de retard (il fouette) */}
          <G at={[0, H, 0]} rot={[v * -6, 0, vibre(apres - 0.04, 5, 4.2) * 7]}>
            <group position={[0, 0, PANCARTE.epaisseur / 2 + 0.03]}>{visage}</group>
            <BlocC at={[0, 0, 0.065]} size={[0.05, 0.05, 0.03]} c="#d8d2c4" metal={0.4} />
          </G>
        </G>
      </G>
    );
  }
  // accrochée : elle tombe au bout de ses ficelles, se balance (pendule amorti) et tourne un peu sur elle-même
  const L = PANCARTE.ficelle;
  const chute = u < IMPACT ? cles(u / IMPACT, [[0, 0.7], [1, 0]]) : 0;
  const balance = u < IMPACT ? -10 : 17 * Math.exp(-3.6 * apres) * Math.cos(apres * 17) * (1 - clamp((apres - 0.88) / 0.12)) + 1.2 * Math.sin(f * 0.09);
  const vrille = u < IMPACT ? 0 : 9 * Math.exp(-4 * apres) * Math.sin(apres * 13);
  const rebond = u < IMPACT ? 1 : 1 + 0.12 * Math.exp(-8 * apres) * Math.cos(apres * 20);
  const dx = p.w * 0.36;
  return (
    <G at={[position[0], position[1] + chute * echelle, position[2]]} rot={[0, lacet, 0]} scale={echelle * Math.min(1, u / 0.08)}>
      <BlocC at={[0, 0, 0.02]} size={[0.07, 0.07, 0.1]} c="#4a4d52" metal={0.5} />
      <G rot={[0, vrille, balance]} scale={[1, rebond, 1]}>
        <Segment a={[0, 0, 0.06]} b={[-dx, -L, 0.06]} ep={0.025} couleur="#cdbb92" />
        <Segment a={[0, 0, 0.06]} b={[dx, -L, 0.06]} ep={0.025} couleur="#cdbb92" />
        <group position={[0, -L - p.h / 2 + 0.03, 0.06]}>{visage}</group>
      </G>
    </G>
  );
};
