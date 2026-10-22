import React from 'react';
import { E, kf, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, aUnAccent, afficheMot, haloSombre, traitImage } from '../../parachute/habillage/index';
import type { Paquet, SousTitresCrees } from '../../parachute/habillage/index';
import { Lettres, largeurLettres } from './texte';

// Rendu des sous-titres de la vidéo « wombat ». Le DÉCOUPAGE et le minutage viennent tels quels de la vidéo 3
// (`creerSousTitres` : paquets, bornes aux coupes, secours automatique) ; seul le DESSIN est refait ici, à l'identique,
// parce que celui de la vidéo 3 écrit avec un lettrage qui ne connaît pas « Ç » (« A REÇU » → « A RE?U »).
// Mêmes règles : mot dit en jaune qui saute, paquet plein jusqu'à la coupe, rien à partir de `fin`.

/** Écart entre deux mots, en pixels de lettre (celui de la vidéo 3). */
const ECART_MOTS = 5;

export type RenduSousTitres = {
  /** première image SANS sous-titre (FIN_MARQUE.from) */
  fin: number;
  /** centre vertical (défaut : celui de `sous`, 1300) et horizontal (défaut CX_UTILE = 498) */
  y?: number;
  cx?: number;
  /** largeur utile d'un rang, px (défaut 840 : la même que celle donnée à creerSousTitres) */
  largeur?: number;
};

/** Texte affiché d'un paquet, rang par rang (capitales, ponctuation finale retirée). */
export const textePaquet = (p: Paquet): string[][] => p.rangs.map((rang) => rang.map((m, i) => afficheMot(m.mot, i === rang.length - 1)));

/** Fabrique le composant des sous-titres à partir des paquets de `creerSousTitres` (à appeler UNE fois, au niveau du module). */
export function creerRenduSousTitres(sous: SousTitresCrees, r: RenduSousTitres): React.FC<{ f: number; accroche?: boolean }> {
  const Y = r.y ?? sous.Y;
  const CX = r.cx ?? CX_UTILE;
  const LARGEUR = r.largeur ?? 840;
  const AVANCE_MOT = sous.AVANCE_MOT;
  return ({ f, accroche = true }) => {
    if (f >= r.fin) return null;
    const p = sous.PAQUETS.find((x) => f >= x.a && f < x.b);
    if (!p || (p.accroche && !accroche)) return null;
    const t0 = p.a;
    const pop = kf(f, [[t0, 0.8], [t0 + 4, 1, E.outBack]]);
    const ecr = wobbleCos(f, t0, 0.12, 3, 8);
    const ferme = p.fondu ? kf(f, [[p.b - 2.5, 0], [p.b, 1, E.in]]) : 0;
    const px = p.px;
    const gabarit = traitImage(px, COULEURS.blanc);
    const surplus = 2 * (gabarit.contour ?? 0) + (gabarit.relief ?? 0);
    const tous = p.rangs.flat();
    let actif = 0;
    tous.forEach((x, i) => {
      if (f >= x.a - AVANCE_MOT) actif = i;
    });
    const textes = textePaquet(p);
    let idx = 0;
    return (
      <div
        style={{
          position: 'absolute',
          left: CX - LARGEUR / 2 - 40,
          width: LARGEUR + 80,
          top: Y,
          transform: `translateY(-50%) scale(${pop * (1 + ecr * 0.5) * (1 + 0.08 * ferme)}, ${pop * (1 - ecr) * (1 - 0.85 * ferme)})`,
          transformOrigin: '50% 60%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          filter: haloSombre(px),
        }}
      >
        {p.rangs.map((rang, ri) => {
          // deux rangs : ils se touchent presque (le contour fait l'écart), sauf si le second porte un accent
          // ou si le premier porte une cédille (elle descend de 2 pixels)
          const cedille = ri > 0 && textes[ri - 1].some((t) => t.includes('Ç'));
          const ecartRang = ri === 0 ? 0 : textes[ri].some(aUnAccent) ? Math.round(px * 3.2) - surplus + (gabarit.contour ?? 0) * 2 : Math.round(px * (cedille ? 2.2 : 0.6));
          return (
            <div key={ri} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', columnGap: ECART_MOTS * px - surplus, marginTop: ecartRang }}>
              {rang.map((x, i) => {
                const k = idx++;
                const estActif = k === actif;
                const txt = textes[ri][i];
                const chiffre = /^\d/.test(txt);
                const marge = 26 / Math.max(1, largeurLettres(txt, px));
                const tMot = Math.max(x.a - AVANCE_MOT, t0);
                const saut = estActif ? 1 + Math.min(chiffre ? 0.1 : 0.06, marge * 0.6) + Math.min(0.1, marge * 0.4) * wobbleCos(f, tMot, 1, 4, 9) : 1;
                return (
                  <div key={i} style={{ transform: `scale(${saut}) translateY(${estActif ? -4 : 0}px)`, transformOrigin: '50% 80%', flexShrink: 0 }}>
                    <Lettres texte={txt} {...traitImage(px, estActif ? COULEURS.jaune : COULEURS.blanc)} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };
}
