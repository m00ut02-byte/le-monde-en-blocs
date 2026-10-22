// Piste B — le visage de Mémo, dessiné pixel par pixel (16 × 14) au stylo bleu sur sa première page.
// La même fonction sert à la texture 3D (face avant du bloc) et à l'icône 2D (filigrane, logotype).
//
// Registre léger : neutre, curieux, clin, surpris, content.
// Registre grave (séries catastrophes, histoire, géopolitique) : inquiet, serieux, sidere — sans joues ni langue.

export type Expression = 'neutre' | 'curieux' | 'clin' | 'surpris' | 'content' | 'inquiet' | 'serieux' | 'sidere';
export type Bouche = 'sourire' | 'plate' | 'o' | 'ouverte' | 'grande' | 'coin' | 'droite' | 'bee';
/** Tons du visage : e = encre, b = reflet blanc, j = joue, l = langue. */
export type Ton = 'e' | 'b' | 'j' | 'l';

export type EtatVisage = {
  expr: Expression;
  /** 1 = yeux ouverts, 0 = fermés (clignement) */
  clign?: number;
  /** direction du regard, chaque axe dans −1..1 (x > 0 = vers la droite de l'écran, y > 0 = vers le haut) */
  regard?: [number, number];
  /** force une forme de bouche (pour la parole plus tard) ; sinon celle de l'expression */
  bouche?: Bouche;
  /** joues de 2 × 2 px au lieu de 2 × 1 : pour le logo et la photo de profil (elles survivent à 40 px) */
  jouesFortes?: boolean;
};

export const VW = 16;
export const VH = 14;
/** colonnes de gauche des deux yeux (3 px de large chacun), et rangée du haut */
const OG = 3, OD = 10, OY = 5;
/** colonne de la marge d'écolier (trait rose vertical de la page) */
export const MARGE_X = 1;
/**
 * Le visage est décalé d'un pixel vers la droite : il est centré dans la partie de la page où l'on écrit
 * (à droite de la marge), et la joue gauche ne touche pas le trait de marge.
 */
const DX = 1;

export const cleVisage = (e: EtatVisage) => {
  const c = e.clign ?? 1;
  const n = c > 0.66 ? 0 : c > 0.33 ? 1 : 2;
  const r = e.regard ?? [0, 0];
  return `${e.expr}:${n}:${Math.round(r[0])},${Math.round(r[1])}:${e.bouche ?? ''}:${e.jouesFortes ? 'J' : ''}`;
};

/** Retourne les pixels du visage : clé = y * VW + x. */
export function pixelsVisage(etat: EtatVisage): Map<number, Ton> {
  const px = new Map<number, Ton>();
  const set = (x: number, y: number, t: Ton) => {
    const xx = x + DX;
    if (xx >= 0 && xx < VW && y >= 0 && y < VH) px.set(y * VW + xx, t);
  };
  const rect = (x: number, y: number, w: number, h: number, t: Ton) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, t);
  };
  const c = etat.clign ?? 1;
  const paup = c > 0.66 ? 0 : c > 0.33 ? 1 : 2; // 0 ouvert, 1 mi-clos, 2 fermé
  const rx = Math.round(etat.regard?.[0] ?? 0), ry = Math.round(etat.regard?.[1] ?? 0);
  const dx = rx, dy = -ry;

  /** œil plein à l'encre, avec un reflet du côté où il regarde */
  const oeil = (x0: number, haut: number, h: number) => {
    const x = x0 + dx, y = haut + dy;
    if (paup === 2) return rect(x, y + h - 1, 3, 1, 'e');
    if (paup === 1) return rect(x, y + h - 2, 3, 2, 'e');
    rect(x, y, 3, h, 'e');
    set(x + (rx > 0 ? 2 : 0), y + (ry < 0 ? h - 2 : 0), 'b');
  };
  /** œil rieur : petit arc « ^ » */
  const arc = (x0: number, y0: number) => {
    rect(x0, y0 + 1, 3, 1, 'e');
    set(x0, y0 + 2, 'e');
    set(x0 + 2, y0 + 2, 'e');
  };
  // joues : juste à l'intérieur de la marge, symétriques autour du centre de la page
  const joues = (fort = false) => {
    const h = fort || etat.jouesFortes ? 2 : 1;
    rect(2, 10, 2, h, 'j');
    rect(12, 10, 2, h, 'j');
  };

  let bouche: Bouche = 'sourire';
  switch (etat.expr) {
    case 'neutre':
      oeil(OG, OY, 4);
      oeil(OD, OY, 4);
      joues();
      break;
    case 'curieux':
      // un œil plissé sous un sourcil bas, l'autre grand ouvert sous un sourcil levé
      if (paup === 0) rect(OG + dx, OY + 2 + dy, 3, 2, 'e');
      else rect(OG + dx, OY + 3 + dy, 3, 1, 'e');
      if (paup === 0) set(OG + dx + (rx > 0 ? 2 : 0), OY + 2 + dy, 'b');
      rect(OG - 1, OY, 5, 1, 'e');
      oeil(OD, OY - 1, 5);
      rect(OD, 2, 3, 1, 'e');
      set(OD + 3, 3, 'e');
      joues();
      bouche = 'coin';
      break;
    case 'clin':
      oeil(OG, OY, 4);
      arc(OD, OY);
      joues(true);
      bouche = 'grande';
      break;
    case 'surpris':
      oeil(OG, OY - 1, 5);
      oeil(OD, OY - 1, 5);
      rect(OG, 2, 3, 1, 'e');
      rect(OD, 2, 3, 1, 'e');
      bouche = 'o';
      break;
    case 'content':
      arc(OG, OY);
      arc(OD, OY);
      joues(true);
      bouche = 'grande';
      break;
    case 'inquiet':
      // sourcils en accent circonflexe (le bout intérieur relevé), petite bouche de 2 px
      oeil(OG, OY, 4);
      oeil(OD, OY, 4);
      rect(OG, 3, 2, 1, 'e');
      set(OG + 2, 2, 'e');
      rect(OD + 1, 3, 2, 1, 'e');
      set(OD, 2, 'e');
      bouche = 'plate';
      break;
    case 'serieux':
      // yeux plus petits sous de longs sourcils droits et bas, bouche droite de 4 px, pas de joues
      if (paup === 2) {
        rect(OG + dx, OY + 3 + dy, 3, 1, 'e');
        rect(OD + dx, OY + 3 + dy, 3, 1, 'e');
      } else {
        rect(OG + dx, OY + 1 + dy, 3, 3, 'e');
        rect(OD + dx, OY + 1 + dy, 3, 3, 'e');
        set(OG + dx + (rx > 0 ? 2 : 0), OY + 1 + dy, 'b');
        set(OD + dx + (rx > 0 ? 2 : 0), OY + 1 + dy, 'b');
      }
      rect(OG - 1, OY - 1, 5, 1, 'e');
      rect(OD - 1, OY - 1, 5, 1, 'e');
      bouche = 'droite';
      break;
    case 'sidere':
      // yeux ronds et vides (le blanc de la page au milieu), mâchoire tombée
      for (const x0 of [OG, OD]) {
        rect(x0, OY - 1, 3, 5, 'e');
        rect(x0 + 1, OY, 1, 3, 'b');
      }
      bouche = 'bee';
      break;
  }
  bouche = etat.bouche ?? bouche;
  const bx = Math.round(dx * 0.5);
  switch (bouche) {
    case 'sourire':
      // sourire courbe : coins relevés d'un pixel
      set(5 + bx, 10, 'e');
      set(10 + bx, 10, 'e');
      rect(6 + bx, 11, 4, 1, 'e');
      break;
    case 'plate':
      rect(7 + bx, 11, 2, 1, 'e');
      break;
    case 'coin':
      // petit sourire en coin, décalé du côté du sourcil levé
      rect(7 + bx, 11, 3, 1, 'e');
      set(10 + bx, 10, 'e');
      break;
    case 'droite':
      rect(6 + bx, 11, 4, 1, 'e');
      break;
    case 'bee':
      rect(6 + bx, 10, 4, 3, 'e');
      break;
    case 'o':
      rect(7 + bx, 10, 2, 3, 'e');
      break;
    case 'ouverte':
      rect(6 + bx, 10, 4, 2, 'e');
      rect(7 + bx, 11, 2, 1, 'l');
      break;
    case 'grande':
      rect(5 + bx, 10, 6, 1, 'e');
      rect(6 + bx, 11, 4, 1, 'e');
      rect(7 + bx, 11, 2, 1, 'l');
      rect(7 + bx, 12, 2, 1, 'e');
      break;
  }
  return px;
}
