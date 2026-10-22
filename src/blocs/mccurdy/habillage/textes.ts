// Les textes EXACTS de la vidéo « le mannequin du train fantôme » (Elmer McCurdy, storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes à l'écran : « LE MANNEQUIN » / « DU » (petite plaque) / « TRAIN FANTÔME » (mot-clé jaune) */
  hook: ['LE MANNEQUIN', 'DU', 'TRAIN FANTÔME'],
  /** nom de la série */
  serie: 'HISTOIRES VRAIES',
  /** tampons dateurs : S01, S04, S12, et la suite de S09 */
  annees: { S01: '1976', S04: '1911', S12: '1977', S09: ['1916', '1933', '1967', '1976'] },
  S05: { total: 46, affiche: '46 $' },
  S10: { etiquette: 'MANNEQUIN' },
  S11: { piece: '1924' },
  S13: { titre: ['SHE', 'FREAK'], annee: '1967' },
} as const;
