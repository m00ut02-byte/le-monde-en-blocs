import React from 'react';
import { Lettrage, largeurTexte } from '../../marque';
import { COULEURS } from '../../barrage/habillage/ui';

// Écriture de TOUS les textes de l'habillage « pyramide » : le lettrage de la chaîne (src/blocs/marque : capitales
// dessinées à la main sur 7 pixels de haut, traits de 2 pixels), le même que le filigrane et la fin de marque.
//
// Pourquoi plus Silkscreen (la police de la vidéo 1) : contrôle lettre par lettre en taille téléphone, le « M » et
// le « N » gras de Silkscreen se lisent « H » (« COMPTE » → « COHPTE », « MILLIONS » → « HILLIONS », « ANS » → « AHS »),
// et cette vidéo est pleine de M et de N (MINUTES, MILLIONS, MOYENNE, HOMMES, MOBILISÉS, MONTAIENT…). C'est le même
// défaut que le « C » lu « O » de la première police (Pixelify), que la vidéo 1 avait corrigé en changeant de police.
// Le lettrage de la chaîne a un M à vrai V, un N à diagonale, un C ouvert de 3 pixels ; à hauteur de capitale égale il
// est 30 % plus étroit que Silkscreen : les sous-titres passent de 45 à 56 px de capitale dans la même largeur.
// Aucune police à charger (tout est du SVG) : rien ne peut retomber sur une police système.
//
// Signes ajoutés ici (absents du lettrage, dessinés sur la même grille) : « Ô », « , », « ÷ », « ≈ », « · » et
// l'espace fine des milliers (« 2 300 000 », « 20 000 », « 4 500 » : une espace entre deux chiffres est resserrée).
// Lettre REDESSINÉE ici : le « V ». Celui du lettrage de la chaîne ne diffère du « U » que par sa dernière ligne :
// en taille téléphone « ENVIRON » se lisait « ENUIRON », « PROUVÉ » « PROUUÉ », « ESCLAVES » « ESCLAUES ». Le V de
// l'habillage fait 7 pixels de large, ses deux jambes se rejoignent en pointe (le filigrane et la fin de marque,
// qui n'ont pas de V, ne changent pas).
// Lettres REDESSINÉES au contrôle (même raison, même méthode) :
//   « Q » : celui de la chaîne est un « O » à deux pixels près (« QUELQUES » se lisait « OUELOUES », « QUI » « OUI »).
//           Ici une barre en escalier traverse le coin bas-droit et sort d'un pixel (7 pixels de large) : cran dans
//           la panse, entaille sous la barre, queue RELIÉE à la barre (détachée, elle se lisait « O. ») ;
//   « D » : celui de la chaîne ne diffère du « O » que par ses deux coins gauches (« DE » → « OE » dans les petits
//           surtitres). Ici le côté droit est arrondi sur deux pixels : panse nette, dos bien droit.
// Tout est une fonction pure des props.

/** Hauteur d'une capitale, en pixels de lettre. */
export const HAUT_CAP = 7;
/** Lignes occupées par un accent au-dessus des capitales (2 lignes d'accent + 1 ligne d'air). */
export const HAUT_ACCENT = 3;

/** Caractères que le lettrage de la chaîne sait écrire. */
const CONNUS = new Set([..."ABCDEFGHIJKLMNOPQRSTUVWXYZŒ0123456789!?'-.: ÀÉÈÊ"]);
/** Glyphes ajoutés : `lignes` de '#' / '.', les `dessus` premières au-dessus des capitales. */
const AJOUTS: Record<string, { lignes: string[]; dessus: number }> = {
  V: { dessus: 0, lignes: ['##...##', '##...##', '##...##', '.##.##.', '.##.##.', '..###..', '...#...'] },
  Q: { dessus: 0, lignes: ['.####..', '######.', '##..##.', '##..##.', '##.###.', '#######', '.###.##'] },
  D: { dessus: 0, lignes: ['####..', '#####.', '##..##', '##..##', '##..##', '#####.', '####..'] },
  Ô: { dessus: 3, lignes: ['.####.', '##..##', '......', '.####.', '######', '##..##', '##..##', '##..##', '######', '.####.'] },
  ',': { dessus: 0, lignes: ['...', '...', '...', '...', '.##', '.##', '##.'] },
  '÷': { dessus: 0, lignes: ['......', '..##..', '......', '######', '######', '......', '..##..'] },
  // (tour 2 : deux vagues de 3 pixels d'épaisseur au lieu de 2 : le signe se perdait à côté des chiffres sur un téléphone)
  '≈': { dessus: 0, lignes: ['.###...##', '#########', '##...###.', '.........', '.###...##', '#########', '##...###.'] },
  '·': { dessus: 0, lignes: ['..', '..', '..', '##', '##', '..', '..'] },
  // espace fine des milliers : 1 colonne vide (3 pixels d'écart en comptant l'espacement des lettres)
  ' ': { dessus: 0, lignes: ['.', '.', '.', '.', '.', '.', '.'] },
};
export const aUnAccent = (texte: string) => /[ÀÉÈÊÔ]/.test(texte);

type Segment = { genre: 'marque'; texte: string } | { genre: 'ajout'; signe: string };

/** Découpe un texte en suites écrites par le lettrage de la chaîne et en glyphes ajoutés. */
export function segments(texte: string): Segment[] {
  const chars = [...texte.replace(/[’‘]/g, "'").replace(/[  ]/g, ' ')];
  const out: Segment[] = [];
  let courant = '';
  const vide = () => {
    if (courant) out.push({ genre: 'marque', texte: courant });
    courant = '';
  };
  chars.forEach((c, i) => {
    // une espace entre deux chiffres = espace fine des milliers
    const signe = c === ' ' && /\d/.test(chars[i - 1] ?? '') && /\d/.test(chars[i + 1] ?? '') ? ' ' : c;
    if (AJOUTS[signe]) {
      vide();
      out.push({ genre: 'ajout', signe });
    } else courant += CONNUS.has(signe) ? signe : '?';
  });
  vide();
  return out;
}

/** Largeur d'un texte en pixels de lettre (zone des lettres, sans contour ni extrusion). */
export function unites(texte: string): number {
  const segs = segments(texte);
  return segs.reduce((s, g) => s + (g.genre === 'marque' ? largeurTexte(g.texte) : AJOUTS[g.signe].lignes[0].length), 0) + Math.max(0, segs.length - 1);
}
/** Largeur (px écran) d'un texte écrit avec des pixels de lettre de `px`. */
export const largeurLettres = (texte: string, px: number) => unites(texte) * px;
/** Plus grand pixel de lettre (≤ `px`, ≥ `mini`, par pas de 0,5) auquel `texte` tient dans `largeur` px écran. */
export function pxQuiTient(texte: string, px: number, largeur: number, mini = 3): number {
  const u = unites(texte);
  return u * px <= largeur ? px : Math.max(mini, Math.floor((largeur / u) * 2) / 2);
}

export type Trait = {
  /** taille d'un pixel de lettre, en px écran (hauteur de capitale = 7 × px) */
  px: number;
  couleur?: string;
  /** épaisseur du contour, px écran (0 = sans) */
  contour?: number;
  couleurContour?: string;
  /** profondeur de l'extrusion vers le bas-droite, px écran (0 = sans) */
  relief?: number;
  couleurRelief?: string;
  /** liseré clair sur le dessus des blocs */
  reflet?: boolean;
};

/** Un glyphe ajouté, dessiné exactement comme le lettrage de la chaîne (contour, extrusion, fentes comblées, reflet). */
const Ajout: React.FC<{ signe: string; px: number; couleur: string; contour: number; couleurContour: string; relief: number; couleurRelief: string; reflet: boolean }> = ({
  signe,
  px,
  couleur,
  contour: c,
  couleurContour,
  relief: d,
  couleurRelief,
  reflet,
}) => {
  const { lignes } = AJOUTS[signe];
  const cellules: [number, number][] = [];
  lignes.forEach((l, y) => [...l].forEach((v, x) => v === '#' && cellules.push([x, y])));
  const plein = new Set(cellules.map(([x, y]) => `${x},${y}`));
  const a = (x: number, y: number) => plein.has(`${x},${y}`);
  const larg = lignes[0].length;
  const fentes: [number, number][] = [];
  if (c > 0) for (let y = 0; y < lignes.length; y++) for (let x = 0; x < larg; x++) if (!a(x, y) && ((a(x, y - 1) && a(x, y + 1)) || (a(x - 1, y) && a(x + 1, y)))) fentes.push([x, y]);
  const W = larg * px + 2 * c + d;
  const H = lignes.length * px + 2 * c + d;
  const X = (x: number) => c + x * px;
  const Y = (y: number) => c + y * px;
  const pas = d > 0 ? Math.max(1, Math.ceil(d / Math.max(1, px * 0.5))) : 0;
  const decalages = Array.from({ length: pas }, (_, k) => (d * (k + 1)) / pas);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      {c > 0 ? [...decalages.slice().reverse(), 0].map((t) => cellules.map(([x, y]) => <rect key={`o${t}:${x},${y}`} x={X(x) + t - c} y={Y(y) + t - c} width={px + 2 * c} height={px + 2 * c} fill={couleurContour} />)) : null}
      {decalages
        .slice()
        .reverse()
        .map((t) => cellules.map(([x, y]) => <rect key={`r${t}:${x},${y}`} x={X(x) + t} y={Y(y) + t} width={px} height={px} fill={couleurRelief} />))}
      {fentes.map(([x, y]) => (
        <rect key={`f${x},${y}`} x={X(x)} y={Y(y)} width={px} height={px} fill={couleurContour} />
      ))}
      {cellules.map(([x, y]) => (
        <rect key={`p${x},${y}`} x={X(x)} y={Y(y)} width={px + 0.02} height={px + 0.02} fill={couleur} />
      ))}
      {reflet ? cellules.filter(([x, y]) => !a(x, y - 1)).map(([x, y]) => <rect key={`h${x},${y}`} x={X(x)} y={Y(y)} width={px} height={Math.max(1, Math.round(px * 0.2))} fill="rgba(255,255,255,0.5)" />) : null}
    </svg>
  );
};

export type LettresProps = Trait & {
  texte: string;
  style?: React.CSSProperties;
};

/**
 * Un texte sur une ligne, dans le lettrage de la chaîne, avec les signes ajoutés (« Ô , ÷ ≈ · », espace fine des
 * milliers). La boîte fait TOUJOURS `largeurLettres + 2 × contour + relief` de large et `7 × px + 2 × contour + relief`
 * de haut : les accents dépassent au-dessus (3 × px), sans décaler la ligne de base.
 */
export const Lettres: React.FC<LettresProps> = ({ texte, px, couleur = COULEURS.blanc, contour = 0, couleurContour = COULEURS.encre, relief = 0, couleurRelief = COULEURS.relief, reflet = false, style }) => {
  const segs = segments(texte);
  // chaque morceau est un SVG qui porte son contour (à gauche et à droite) et son extrusion (à droite) : on les
  // rapproche pour retrouver exactement 1 pixel de lettre entre deux lettres
  const colle = px - 2 * contour - relief;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', height: HAUT_CAP * px + 2 * contour + relief, flexShrink: 0, ...style }}>
      {segs.map((g, i) => (
        <span key={i} style={{ display: 'block', marginLeft: i === 0 ? 0 : colle, flexShrink: 0 }}>
          {g.genre === 'marque' ? (
            <Lettrage texte={g.texte} px={px} couleur={couleur} contour={contour} couleurContour={couleurContour} relief={relief} couleurRelief={couleurRelief} reflet={reflet} />
          ) : (
            <Ajout signe={g.signe} px={px} couleur={couleur} contour={contour} couleurContour={couleurContour} relief={relief} couleurRelief={couleurRelief} reflet={reflet} />
          )}
        </span>
      ))}
    </span>
  );
};

// ——— styles de trait ———

const ENCRE_SOUS = '#0C0805';
const RELIEF_SOUS = '#3A2412';
/** Texte posé sur l'image (hook, sous-titres) : contour presque noir épais, extrusion sombre. */
export const traitImage = (px: number, couleur: string): Trait => ({ px, couleur, contour: Math.max(4, Math.round(px * 0.75)), couleurContour: ENCRE_SOUS, relief: Math.max(3, Math.round(px * 0.6)), couleurRelief: RELIEF_SOUS });
/** Texte clair sur un panneau sombre : une ombre nette vers le bas-droite. */
export const traitPanneau = (px: number, couleur: string): Trait => ({ px, couleur, contour: 0, relief: Math.max(2, Math.round(px * 0.5)), couleurRelief: COULEURS.encre });
/** Texte encre sur un bandeau clair : à plat. */
export const traitEncre = (px: number): Trait => ({ px, couleur: COULEURS.encre });

/**
 * Plaque d'ombre douce sous un texte posé sur l'image (à mettre en `filter`) : le blanc et le jaune se détachent
 * d'un fond aussi clair qu'eux (calcaire au soleil, ciel pâle) ; sur un fond sombre elle ne se voit pas.
 */
export const haloSombre = (px: number) => {
  const c = Math.max(4, Math.round(px * 0.75));
  return `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(8,5,3,0.6)) drop-shadow(0 0 ${c * 6}px rgba(8,5,3,0.32))`;
};

/** Hachage déterministe 0..1 (éclats, grain). */
export const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
