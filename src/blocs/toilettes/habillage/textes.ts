// Les textes EXACTS de la vidéo « comment un trou devient des toilettes » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques y lisent leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes à l'écran : « UN TROU → » / « DES » / « TOILETTES » (mot-clé jaune géant, il claque sur « toilettes ») */
  hook: [['UN', 'TROU', '→'], ['DES'], ['TOILETTES']],
  /** nom de la série (pastille SERIE_CHANTIERS de la vidéo 5) */
  serie: 'CHANTIERS',
  S06: { siphon: 'SIPHON' },
  S10: { pente: '1 À 3 CM / M' },
  S11: { fosse: ['FOSSE', 'SEPTIQUE'] },
} as const;
