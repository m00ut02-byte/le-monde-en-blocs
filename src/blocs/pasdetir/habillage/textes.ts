// Les textes EXACTS de la vidéo « comment une dalle de béton devient un pas de tir » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques y lisent leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes : « UNE DALLE → » / « UN » / « PAS DE TIR » (mot-clé jaune géant, il claque sur « tir ») */
  hook: [['UNE', 'DALLE', '→'], ['UN'], ['PAS DE TIR']],
  serie: 'CHANTIERS',
  noms: { deflecteur: 'DÉFLECTEUR', tour: 'TOUR OMBILICALE', pinces: 'BRAS DE MAINTIEN' },
  chiffres: { million: '1 000 000 L', vitesse: '1,6 KM/H', elan: '+460 M/S' },
} as const;
