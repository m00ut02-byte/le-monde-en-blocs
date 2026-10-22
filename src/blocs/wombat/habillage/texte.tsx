import React from 'react';
import { COULEURS, Lettres as LettresBase, unites as unitesBase } from '../../parachute/habillage/index';
import type { Trait } from '../../parachute/habillage/index';

// Écriture des textes de l'habillage « wombat » : le lettrage de la vidéo 3 (src/blocs/parachute/habillage/texte.tsx,
// importé tel quel), ÉTENDU ici de deux signes que cette vidéo réclame et qu'il ne sait pas écrire (ils y deviennent « ? ») :
//   « Ç » (sous-titres « A REÇU UN PRIX », « ÇA NE ROULE PAS ») : la cédille descend de 2 pixels SOUS la ligne de base ;
//   « → » (étiquette « CONTRACTION → COIN ») : flèche pleine, fût de 2 pixels comme les traits des lettres.
// Même grille (7 pixels de haut), même dessin (contour, extrusion, fentes comblées, reflet). Tout le reste du texte est
// délégué au composant de la vidéo 3. Pour ajouter un signe à une prochaine vidéo : une entrée dans SIGNES.
// Conséquence : les calques de la vidéo 3 (EtiquetteSurtitre, TamponEncre, creerSousTitres().SousTitres) n'écrivent
// NI « Ç » NI « → » ; pour un texte qui en contient, passer par les composants de ce dossier.

/** Signes ajoutés : `lignes` de '#' / '.', dont les `dessous` dernières SOUS la ligne de base. */
const SIGNES: Record<string, { lignes: string[]; dessous: number }> = {
  Ç: { dessous: 2, lignes: ['.#####', '######', '##....', '##....', '##....', '######', '.#####', '...##.', '..##..'] },
  '→': { dessous: 0, lignes: ['.........', '.....##..', '.....###.', '#########', '#########', '.....###.', '.....##..'] },
};
/** true si le texte contient un signe que seul ce lettrage sait écrire. */
export const aUnSigneWombat = (texte: string) => [...texte].some((c) => SIGNES[c] !== undefined);

type Morceau = { genre: 'base'; texte: string } | { genre: 'signe'; signe: string };

/** Découpe un texte en suites écrites par le lettrage de la vidéo 3 et en signes ajoutés ici. */
export function morceaux(texte: string): Morceau[] {
  const out: Morceau[] = [];
  let courant = '';
  for (const ch of texte) {
    if (SIGNES[ch]) {
      if (courant) out.push({ genre: 'base', texte: courant });
      courant = '';
      out.push({ genre: 'signe', signe: ch });
    } else courant += ch;
  }
  if (courant) out.push({ genre: 'base', texte: courant });
  return out;
}

/** Largeur d'un texte en pixels de lettre (zone des lettres, sans contour ni extrusion). */
export function unites(texte: string): number {
  const ms = morceaux(texte);
  return ms.reduce((s, m) => s + (m.genre === 'base' ? unitesBase(m.texte) : SIGNES[m.signe].lignes[0].length), 0) + Math.max(0, ms.length - 1);
}
/** Largeur (px écran) d'un texte écrit avec des pixels de lettre de `px`. */
export const largeurLettres = (texte: string, px: number) => unites(texte) * px;
/** Plus grand pixel de lettre (≤ `px`, ≥ `mini`, par pas de 0,5) auquel `texte` tient dans `largeur` px écran. */
export function pxQuiTient(texte: string, px: number, largeur: number, mini = 3): number {
  const u = unites(texte);
  return u * px <= largeur ? px : Math.max(mini, Math.floor((largeur / u) * 2) / 2);
}

/** Un signe ajouté, dessiné comme le lettrage de la chaîne (contour, extrusion, fentes comblées, reflet). */
const Signe: React.FC<{ signe: string; px: number; couleur: string; contour: number; couleurContour: string; relief: number; couleurRelief: string; reflet: boolean }> = ({ signe, px, couleur, contour: c, couleurContour, relief: d, couleurRelief, reflet }) => {
  const { lignes, dessous } = SIGNES[signe];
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
    // la partie sous la ligne de base (cédille) dépasse vers le bas sans décaler la ligne
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', flexShrink: 0, marginBottom: -dessous * px }}>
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

export type LettresProps = Trait & { texte: string; style?: React.CSSProperties };

/**
 * Un texte sur une ligne. Même boîte que le `Lettres` de la vidéo 3 : `largeurLettres + 2 × contour + relief` de large,
 * `7 × px + 2 × contour + relief` de haut ; les accents dépassent au-dessus (3 × px), la cédille en dessous (2 × px).
 */
export const Lettres: React.FC<LettresProps> = ({ texte, px, couleur = COULEURS.blanc, contour = 0, couleurContour = COULEURS.encre, relief = 0, couleurRelief = COULEURS.relief, reflet = false, style }) => {
  const ms = morceaux(texte);
  const trait = { px, couleur, contour, couleurContour, relief, couleurRelief, reflet };
  if (ms.every((m) => m.genre === 'base')) return <LettresBase texte={texte} {...trait} style={style} />;
  const colle = px - 2 * contour - relief;
  const hauteur = 7 * px + 2 * contour + relief;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', height: hauteur, flexShrink: 0, ...style }}>
      {ms.map((m, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'flex-end', height: hauteur, marginLeft: i === 0 ? 0 : colle, flexShrink: 0 }}>
          {m.genre === 'base' ? <LettresBase texte={m.texte} {...trait} style={{ display: 'flex' }} /> : <Signe signe={m.signe} {...trait} />}
        </span>
      ))}
    </span>
  );
};
