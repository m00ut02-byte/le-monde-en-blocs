// Les textes EXACTS de la vidéo « le pont de Londres déménagé dans le désert » (storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes à l'écran : « IL A ACHETÉ » / « LE PONT » (mot-clé jaune, très gros) / « DE LONDRES » */
  hook: ['IL A ACHETÉ', 'LE PONT', 'DE LONDRES'],
  serie: 'CHANTIERS',
  /** `pancarte` : texte de l'objet 3D (brique « objets »), rappelé ici pour mémoire */
  S01: { annee: '1968', pancarte: 'VENDU' },
  S02: { pancarte: 'À VENDRE' },
  S03: { total: 2_460_000, devise: '$', affiche: '2 460 000 $' },
  S04: { ligne: '283 M', metres: 283, interrogation: '?' },
  S05: { total: 10_000, mention: 'BLOCS', affiche: '10 000 BLOCS' },
  S06: { londres: 'LONDRES', panama: 'PANAMA', californie: 'CALIFORNIE' },
  S08: { texte: '0 GOUTTE' },
  /** `texte` n'est écrit que par EtiquetteTrajet (la flèche n'existe pas dans le lettrage de la vidéo 3) */
  S10: { annee: '1971', gauche: 'LONDRES', droite: 'ARIZONA', texte: 'LONDRES → ARIZONA' },
} as const;
