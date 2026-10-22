// Les textes EXACTS de la vidéo « le poisson-globe qui dessine des cercles » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** quatre lignes à l'écran : « LE MYSTÈRE » / « DES » (plaque) / « CERCLES » (mot-clé jaune) / « SOUS LA MER » */
  hook: ['LE MYSTÈRE', 'DES', 'CERCLES', 'SOUS LA MER'],
  /** nom de la série (pastille SERIE_ANIMAUX de la vidéo 3) */
  serie: 'ANIMAUX',
  S02: { ligne: '2 M' },
  /** les années qui défilent pendant les 15 ans de mystère */
  S03: { annees: ['1995', '2000', '2005', '2010'] },
  S04: { hypotheses: ['COURANTS ?', 'FARCEURS ?', 'EXTRATERRESTRES ?'] },
  S05: { annee: '2011' },
  S06: { regle: '12 CM', cm: 12 },
  S07: { etiquette: '30 M' },
  S09: { jours: 8, jour: 'JOUR' },
} as const;
