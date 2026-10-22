// Les textes EXACTS de la vidéo « la chaloupe du William Brown » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes à l'écran : « TROP DE MONDE » (mot-clé jaune) / « DANS LA » (petite plaque) / « CHALOUPE » */
  hook: ['TROP DE MONDE', 'DANS LA', 'CHALOUPE'],
  /** nom de la série (pastille SERIE_HISTOIRES_VRAIES de la vidéo 7) */
  serie: 'HISTOIRES VRAIES',
  annees: { S02: '1841', S11: '1842' },
  S03: { total: 41, mention: 'PERSONNES' },
  S08: { total: 14, mention: 'PASSAGERS' },
  S12: { mois: '6 MOIS' },
  S13: { heros: 'HÉROS ?', meurtrier: 'MEURTRIER ?' },
} as const;
