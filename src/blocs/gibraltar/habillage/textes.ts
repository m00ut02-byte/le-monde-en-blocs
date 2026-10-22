// Les textes EXACTS de la vidéo « et si on bouchait le détroit de Gibraltar ? » (contrat + storyboard) : ne jamais les
// retaper. Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.
// Signes : « − » (moins typographique), « + », « < », « × » sont dessinés par le lettrage de ./texte.tsx.

export const TEXTES = {
  /** trois lignes à l'écran : « ET SI ON » / « VIDAIT » (mot-clé jaune) / « LA MÉDITERRANÉE ? » */
  hook: [['ET', 'SI', 'ON'], ['VIDAIT'], ['LA', 'MÉDITERRANÉE', '?']],
  /** nom de la série (pastille SERIE_ET_SI de la vidéo 6) */
  serie: 'ET SI… ?',
  S02: { km: 14, unite: 'KM' },
  S03: { vapeur: 'VAPEUR', fleuves: 'FLEUVES' },
  S04: { avant: '−', total: 1, apres: ' M / AN' },
  S06: { avant: '≈ ', total: 1000, apres: ' ANS' },
  S07: { rangs: ['−6 MILLIONS', "D'ANNÉES"] },
  S08: { sel: '+ DE 1 KM' },
  S10: { fois: '× 1 000', mention: 'AMAZONE' },
  S11: { avant: '+', total: 10, apres: ' M / JOUR' },
  S12: { ans: '< 2 ANS' },
} as const;
