import React from 'react';
import { Lettrage } from './lettres';
import { Mini } from './Mini';
import { MARQUE } from './palette';
import type { Expression } from './visage';

// Logotype « LE MONDE EN BLOCS » : la mascotte à plat à gauche, le nom à sa droite dans le lettrage de la
// chaîne (lettres.tsx), sur deux lignes calées à gauche (« LE MONDE » / « EN BLOCS », 8 signes chacune)
// ou sur une seule. `px` = taille d'un pixel de lettre (hauteur de capitale = 7 × px).
// Deux versions de couleur : sur fond sombre (crème + jaune) et sur fond clair (crème + bleu de marque).

export const Logotype: React.FC<{
  px: number;
  /** deux lignes (le logotype de référence) ou une seule (bandeaux) */
  lignes?: 1 | 2;
  fond?: 'sombre' | 'clair';
  /** false = le nom seul */
  mascotte?: boolean;
  expression?: Expression;
  /** extrusion en blocs (à couper sous 3 px de pixel de lettre) */
  relief?: boolean;
}> = ({ px, lignes = 2, fond = 'sombre', mascotte = true, expression = 'joie', relief = true }) => {
  const contour = Math.max(1, Math.round(px * 0.45));
  // extrusion courte (≈ 0,035 × corps) : elle ne bouche ni le C ni le M
  const prof = relief ? Math.max(1, Math.round(px * 0.45)) : 0;
  const accent = fond === 'sombre' ? MARQUE.jaune : MARQUE.bleu;
  const commun = { px, contour, relief: prof, couleurContour: MARQUE.nuit, couleurRelief: fond === 'sombre' ? MARQUE.bleuSombre : MARQUE.nuit, reflet: px >= 5 };
  const interligne = 3 * px;
  const hauteur = lignes === 2 ? 14 * px + interligne : 7 * px;
  // la mascotte fait la hauteur du bloc de texte (deux lignes) ou dépasse d'une demi-capitale (une ligne)
  const corps = lignes === 2 ? hauteur : 10 * px;
  const epaisseur = Math.max(0.8, contour / (corps / 24));
  const mini = mascotte ? (
    <div style={{ width: corps + 2 * contour, height: hauteur, position: 'relative', marginRight: lignes === 2 ? 3 * px : 2.4 * px, flexShrink: 0 }}>
      <div style={{ position: 'absolute', left: -((corps / 24) * 1), top: (hauteur - corps) / 2 - (corps / 24) * (1 + epaisseur) + contour }}>
        <Mini taille={corps} expression={expression} epaisseur={epaisseur} detail={corps < 44 ? 'simple' : 'complet'} />
      </div>
    </div>
  ) : null;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'flex-start' }}>
      {mini}
      {lignes === 2 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: interligne - 2 * contour - prof }}>
          <Lettrage texte="LE MONDE" couleur={MARQUE.creme} {...commun} />
          <Lettrage texte="EN BLOCS" couleur={accent} {...commun} />
        </div>
      ) : (
        <Lettrage texte={[['LE MONDE ', MARQUE.creme], ['EN BLOCS', accent]]} {...commun} />
      )}
    </div>
  );
};
