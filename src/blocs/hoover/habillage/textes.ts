// Les textes EXACTS de la vidéo « le barrage qui aurait mis 125 ans à refroidir » (contrat + storyboard) : ne jamais
// les retaper. Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** quatre lignes à l'écran : « CE BARRAGE » / « AURAIT MIS » / « 125 ANS » (mot-clé jaune) / « À REFROIDIR » */
  hook: ['CE BARRAGE', 'AURAIT MIS', '125 ANS', 'À REFROIDIR'],
  /** nom de la série (pastille SERIE_CHANTIERS de la vidéo 5) */
  serie: 'CHANTIERS',
  S02: { annee: '1931' },
  S03: { tunnels: '4 TUNNELS' },
  /** compteur d'années qui chauffe : 1 → 125 ANS */
  S07: { de: 1, total: 125, unite: 'ANS' },
  S09: { colonnes: 200, mention: 'COLONNES', metres: 1.5, unite: 'M', ligne: '1,50 M' },
  /** « 1 000 » (espace des milliers) puis « T / JOUR » sur la plaque */
  S11: { tonnes: 1000, mention: 'T / JOUR', ligne: '1 000 T / JOUR' },
  S12: { km: 900, unite: 'KM', ligne: '900 KM' },
  S14: { annee: '1935', avance: ['2 ANS', "D'AVANCE"] },
  S15: { metres: 1.5, ligne: '1,50 M', faux: 'FAUX' },
  /** le même compteur d'années, calme (sans chaleur) : 1 → 90 ANS */
  S16: { de: 2, total: 90, unite: 'ANS' },
} as const;
