import React from 'react';
import { Lettrage } from './lettres';
import { Mini, margeMini } from './Mini';
import { MARQUE } from './palette';

// Filigrane anti-repost, dans le coin HAUT-DROIT d'une vidéo 1080 × 1920 : la mascotte à plat (version
// simplifiée, contour bleu nuit) — c'est elle qui signe — et le nom sur deux lignes dans le lettrage de la
// chaîne, en pixels de 4 px (capitales de 28 px : nettes, lisibles sur téléphone après recompression).
// Position : 250 px sous le haut de l'image, pour rester sous la loupe et le menu de Shorts / TikTok
// (zones d'interface estimées : à vérifier sur un téléphone ; la pastille de série devra suivre cette ligne).

export const FILIGRANE = { droite: 56, haut: 250, taille: 72, px: 4 };

export const Filigrane: React.FC<{
  taille?: number;
  opacite?: number;
  /** false = la mascotte seule (alors à 84 px) */
  nom?: boolean;
}> = ({ taille, opacite = 0.92, nom = true }) => {
  const t = taille ?? (nom ? FILIGRANE.taille : 84);
  const e = 1.4;
  const m = margeMini(t, e);
  return (
    <div style={{ position: 'absolute', right: FILIGRANE.droite - m, top: FILIGRANE.haut - m, display: 'flex', alignItems: 'center', gap: 6, opacity: opacite, pointerEvents: 'none' }}>
      {nom ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          <Lettrage texte="LE MONDE" px={FILIGRANE.px} couleur={MARQUE.creme} contour={3} />
          <Lettrage texte="EN BLOCS" px={FILIGRANE.px} couleur={MARQUE.jaune} contour={3} />
        </div>
      ) : null}
      <Mini taille={t} detail="simple" epaisseur={e} />
    </div>
  );
};
