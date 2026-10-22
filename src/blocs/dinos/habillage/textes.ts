// Les textes EXACTS de la vidéo « et si tu étais téléporté chez les dinosaures ? » (contrat + storyboard) : ne jamais
// les retaper. Fichier à part (sans import) pour que les calques y lisent leurs défauts ; réexporté par ./index.

export const TEXTES = {
  /** deux lignes à l'écran : « 68 MILLIONS » (mot-clé jaune géant, claque sur « 68 ») / « D'ANNÉES » */
  hook: [['68', 'MILLIONS'], ["D'ANNÉES"]],
  /** nom de la série (pastille SERIE_ET_SI de la vidéo 6) */
  serie: 'ET SI… ?',
  /** pastille des priorités (S02, S04, S07, S09) */
  priorite: 'PRIORITÉ',
  S05: { dix: '10 M' },
  S09: { tampons: ['HERBE', 'BLÉ', 'FRUITS'] },
  S10: { toxique: 'TOXIQUE' },
} as const;
