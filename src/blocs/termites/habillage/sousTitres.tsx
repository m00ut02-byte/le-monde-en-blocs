import React from 'react';
import { E, kf, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, aUnAccent, haloSombre, textePaquet, traitImage } from '../../tunnel/habillage/index';
import type { RenduSousTitres, SousTitresCrees } from '../../tunnel/habillage/index';
import { Lettres, largeurLettres } from './texte';

// Rendu des sous-titres de la vidéo « termites ». Découpage et minutage : `creerSousTitres` (vidéo 3) tel quel ; le
// DESSIN est celui de la vidéo 4 (src/blocs/wombat/habillage/sousTitres.tsx) à l'identique, refait ici pour une seule
// raison : écrire avec le lettrage termites, qui connaît « ³ » (« 10 KM³ » de L08 ; ailleurs il deviendrait « ? »).

/** Écart entre deux mots, en pixels de lettre (celui de la vidéo 3). */
const ECART_MOTS = 5;

/** Fabrique le composant des sous-titres à partir des paquets de `creerSousTitres` (à appeler UNE fois, au niveau du module). */
export function creerRenduSousTitresTermites(sous: SousTitresCrees, r: RenduSousTitres): React.FC<{ f: number; accroche?: boolean }> {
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
