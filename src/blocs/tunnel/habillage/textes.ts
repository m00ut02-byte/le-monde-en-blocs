// Les textes EXACTS de la vidéo « et si on creusait un trou à travers la Terre ? » (storyboard) : ne jamais les retaper.
// Fichier à part (sans import) pour que les calques puissent y lire leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** trois lignes à l'écran : « ET SI ON » / « TRAVERSAIT » / « LA TERRE ? » (mot-clé jaune, très large) */
  hook: ['ET SI ON', 'TRAVERSAIT', 'LA TERRE ?'],
  /** nom de la série ; `serie` est écrit avec trois points (la pastille des vidéos 3-5 ne connaît pas « … ») */
  serie: 'ET SI... ?',
  serieExact: 'ET SI… ?',
  S02: { ligne: '12 742 KM', km: 12_742 },
  S03: { texte: 'RECORD : 12 KM' },
  S04: { texte: '≈ 5 500 °C' },
  S06: { max: 28_000, unite: 'KM/H', affiche: '28 000 KM/H' },
  S07: { texte: '0 KG', surtitre: 'POIDS' },
  S10: { chrono: '42:00' },
  S11: { paris: 'PARIS', tokyo: 'TOKYO', duree: '42 MIN', court: '42' },
  interrogation: '?',
} as const;
