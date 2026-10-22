// Les textes EXACTS de la vidéo « Chicago a soulevé ses immeubles » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes à l'écran : « ILS ONT » / « SOULEVÉ » / « CHICAGO » (mot-clé jaune) */
  hook: ['ILS ONT', 'SOULEVÉ', 'CHICAGO'],
  /** nom de la série (pastille SERIE_CHANTIERS de la vidéo 5) */
  serie: 'CHANTIERS',
  S01: { annee: '1861' },
  S04: { tampon: 'CHOLÉRA' },
  S05: { egout: 'ÉGOUT', ancienne: 'ANCIENNE RUE', nouvelle: 'NOUVELLE RUE' },
  S07: { total: 6000, mention: 'VÉRINS' },
  S08: { total: 600, mention: 'OUVRIERS' },
  /** ligne de mesure : 1,40 m (écrit avec la virgule) ; jours : 1 → 5 */
  S09: { metres: 1.4, unite: 'M', ligne: '1,40 M', jours: 5, jour: 'JOUR' },
} as const;
