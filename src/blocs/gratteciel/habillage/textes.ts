// Les textes EXACTS de la vidéo « comment 100 étages deviennent un gratte-ciel » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques y lisent leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes : « 100 ÉTAGES → » / « UN » / « GRATTE-CIEL » (mot-clé jaune géant, il claque sur « gratte ») */
  hook: [['100', 'ÉTAGES', '→'], ['UN'], ['GRATTE-CIEL']],
  serie: 'CHANTIERS',
  S09: { masse: '660 T' },
  noms: { pieux: 'PIEUX', ossature: 'OSSATURE', noyau: 'NOYAU', amortisseur: 'AMORTISSEUR', skyLobby: 'SKY LOBBY' },
} as const;
