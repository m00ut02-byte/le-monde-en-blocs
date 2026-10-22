// Les textes EXACTS de la vidéo « les termites et leurs 4 000 pyramides » (contrat + storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.
// NB : le hook écrit « ... » (trois points du lettrage de base, identiques au « … » du lettrage tunnel) parce que
// HookKaraoke (vidéo 3) ne connaît pas le signe « … ».

export const TEXTES = {
  /** quatre lignes à l'écran : « 4 000 » / « PYRAMIDES… » / « FAITES PAR DES » (plaque) / « TERMITES » (mot-clé jaune) */
  hook: ['4 000', 'PYRAMIDES...', 'FAITES PAR DES', 'TERMITES'],
  /** nom de la série (pastille SERIE_ANIMAUX de la vidéo 3) */
  serie: 'ANIMAUX',
  S02: { total: 200_000_000, mention: 'BUTTES' },
  S03: { haut: 2.5, large: 9, unite: 'M', texteLarge: '9 M' },
  S04: { nid: 'NID', reine: 'REINE' },
  S08: { km3: '10 KM³', total: 4000, mention: 'PYRAMIDES', surtitre: 'DE TERRE' },
  S09: { pays: 'GRANDE-BRETAGNE' },
  S10: { ans: '≈ 4 000 ANS' },
  S11: { annee: '2018' },
} as const;
