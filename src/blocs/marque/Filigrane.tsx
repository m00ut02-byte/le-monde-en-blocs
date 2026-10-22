import React from 'react';
import { random } from 'remotion';
import { blinkAt } from '../../anim/motion';
import { Lettrage } from './c/lettres';
import { Mini, margeMini } from './c/Mini';
import { MARQUE } from './c/palette';

// Filigrane de la chaîne « Le Monde en Blocs » (anti-repost), calque 2D pour une vidéo 1080 × 1920.
//
// RÈGLE DE PLACEMENT (la même pour toutes les vidéos) :
//   - Le filigrane vit sur la « ligne d'en-tête » : la bande y = 134 → 196, celle de la pastille de série
//     (« ANIMAUX », en haut à gauche). La pastille est calée à gauche, le filigrane à DROITE : son bord droit
//     est à x = 940 (la limite de la colonne d'icônes de TikTok / Shorts), son centre vertical à y = 165
//     (le centre de la pastille). Il occupe x = 714 → 940, y = 135 → 195 (226 × 60 px).
//   - Cette bande est la seule que l'habillage laisse toujours libre : le texte du hook commence à y = 300,
//     le cadre satellite à y = 238, les tampons d'année à y ≈ 245, le compteur à y ≈ 300, les sous-titres
//     à y = 1180. Rien ne doit y être ajouté à droite de x = 660 (25 px d'air autour du filigrane, 38 px sous lui).
//   - Il n'apparaît qu'au début du 2e plan « posé » de la vidéo (dans le barrage : SHOTS.S03.from), jamais
//     pendant le hook : la première seconde appartient au sujet. Il est MASQUÉ pendant la fin de marque
//     (la fin porte déjà le nom de la chaîne en grand). Voir `visibiliteFiligrane`.
//   - Le sujet passe avant la marque : si un visage traverse la zone (dans le barrage, l'explorateur au sommet
//     de son saut du plan S10, 4 images), le filigrane s'éclipse le temps du passage (`eclipses`).
//   - Taille : mascotte de 54 px + « LE MONDE / EN BLOCS » en capitales de 21 px (pixels de 3 px, contour
//     bleu nuit de 2 px) : la même hauteur de capitale que la pastille, lisible sur téléphone, jamais plus
//     grosse que le sujet. Opacité 0,9, aucun fond : le contour suffit sur le clair comme sur le sombre.
//   - Il est vivant, à peine : Mondo cligne des yeux toutes les ~3 s (un filigrane qui bouge ne s'efface
//     pas avec un simple cache fixe).

export const FILIGRANE = {
  /** bord droit, en px depuis la gauche (1080 − 140 px de colonne d'icônes) */
  droite: 940,
  /** centre vertical : le centre de la pastille de série */
  centreY: 165,
  /** hauteur du corps de la mascotte, px */
  mascotte: 54,
  /** taille d'un pixel de lettre (capitale = 7 × px = 21 px) */
  px: 3,
  /** contour bleu nuit des lettres, px (revue barrage v4 : 2 → 3, « LE MONDE » crème tenait mal sur la banquise et le ciel pâle) */
  contour: 3,
  opacite: 0.9,
  /** boîte occupée (pour les autres calques : ne rien poser dedans) */
  zone: { x0: 714, y0: 135, x1: 940, y1: 195 },
} as const;

/**
 * Visibilité du filigrane (0 → 1) à l'image f : il apparaît en 8 images à `debut` (début du plan où on
 * l'autorise) et se coupe net à `fin` (première image de la fin de marque, coupe franche).
 * `eclipses` : intervalles [de, à] (images globales) pendant lesquels un VISAGE traverse sa zone (un saut
 * vers le coin haut-droit, par exemple) : il s'efface en 3 images avant, revient en 5 images après.
 * Usage : <Filigrane f={f} visible={visibiliteFiligrane(f, SHOTS.S03.from, FIN_MARQUE.from, [[saut - 1, saut + 5]])} />
 */
export function visibiliteFiligrane(f: number, debut: number, fin: number, eclipses: [number, number][] = []): number {
  if (f < debut || f >= fin) return 0;
  let v = Math.min(1, (f - debut + 1) / 8);
  for (const [de, a] of eclipses) v = Math.min(v, f < de ? Math.min(1, (de - f) / 3) : f <= a ? 0 : Math.min(1, (f - a) / 5));
  return Math.max(0, v);
}

/** Clignement de la mascotte du filigrane : un toutes les ~3 s, irrégulier. 0 = ouvert, 1 = mi-clos, 2 = fermé. */
function paupiereFiligrane(f: number): 0 | 1 | 2 {
  let o = 1;
  for (let k = Math.max(0, Math.floor(f / 92) - 1); k <= Math.floor(f / 92) + 1; k++) o = Math.min(o, blinkAt(f, 34 + k * 92 + Math.floor(random(`filigrane:${k}`) * 40)));
  return o > 0.75 ? 0 : o > 0.3 ? 1 : 2;
}

export const Filigrane: React.FC<{
  /** image de la vidéo (anime le clignement) */
  f: number;
  /** 0 = masqué, 1 = affiché ; entre les deux il arrive (fondu + la mascotte sort de derrière le nom) */
  visible?: number;
}> = ({ f, visible = 1 }) => {
  const v = Math.max(0, Math.min(1, visible));
  if (v <= 0) return null;
  const { droite, centreY, mascotte, px, contour, opacite } = FILIGRANE;
  const e = 1.3;
  const m = margeMini(mascotte, e);
  // arrivée : le nom glisse de 14 px depuis la droite, la mascotte « pousse » (dépassement amorti)
  const sortie = 1 - Math.pow(1 - v, 3);
  const pousse = v >= 1 ? 1 : 0.6 + 0.4 * sortie + 0.18 * Math.sin(v * Math.PI) * (1 - v * 0.5);
  const hauteur = 62;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          right: 1080 - droite - m + 5,
          top: centreY - hauteur / 2,
          height: hauteur,
          display: 'flex',
          alignItems: 'center',
          gap: 7 - m,
          opacity: opacite * Math.min(1, v * 1.6),
          transform: `translateX(${(1 - sortie) * 14}px)`,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
          <Lettrage texte="LE MONDE" px={px} couleur={MARQUE.creme} contour={contour} />
          <Lettrage texte="EN BLOCS" px={px} couleur={MARQUE.jaune} contour={contour} />
        </div>
        <div style={{ transform: `scale(${pousse})`, transformOrigin: '50% 60%' }}>
          <Mini taille={mascotte} detail="simple" epaisseur={e} expression="joie" etat={{ paupiere: paupiereFiligrane(f) }} />
        </div>
      </div>
    </div>
  );
};
