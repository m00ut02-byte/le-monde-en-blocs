// Les textes EXACTS de la vidéo « comment quatre murs deviennent une maison » (contrat + storyboard) : ne jamais les
// retaper. Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.
// Signes « → », « ≈ », « / » : lettrage de la vidéo 13 (src/blocs/gibraltar/habillage/texte.tsx), importé tel quel.

export const TEXTES = {
  /** trois lignes à l'écran : « 4 MURS → » / « UNE » / « MAISON » (mot-clé jaune géant, il claque sur « maison ») */
  hook: [['4', 'MURS', '→'], ['UNE'], ['MAISON']],
  /** nom de la série (pastille SERIE_CHANTIERS de la vidéo 5) */
  serie: 'CHANTIERS',
  S03: { gel: 'LIMITE DU GEL' },
  S10: { tiers: '≈ 1/3' },
  S12: { total: 10, apres: 'L / JOUR' },
  S14: { vmc: 'VMC' },
} as const;
