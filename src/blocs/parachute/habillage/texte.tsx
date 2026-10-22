import React from 'react';
import { COULEURS } from '../../barrage/habillage/ui';
import { HAUT_CAP, Lettres as LettresBase, unites as unitesBase } from '../../pyramide/habillage/texte';
import type { Trait } from '../../pyramide/habillage/texte';

// Écriture des textes de l'habillage « castors parachutés » : le lettrage de la chaîne tel que la vidéo 2 l'a corrigé
// (src/blocs/pyramide/habillage/texte.tsx, importé tel quel : V, Q, D redessinés, « Ô , ÷ ≈ · », espace fine des
// milliers), ÉTENDU ici de cinq signes que cette vidéo réclame et que ni la chaîne ni la vidéo 2 ne savent écrire
// (un caractère inconnu y devient « ? ») :
//   « Â » (LÂCHÉS), « Ù » (LÀ OÙ), « Û » (réserve), « ° » (ESSAI N° 1) et le petit « c » de « McCALL ».
// Même grille (7 pixels de haut, traits de 2 pixels, accents sur 2 lignes + 1 ligne d'air), même dessin (contour,
// extrusion, fentes comblées, reflet). Le reste du texte est délégué au composant de la vidéo 2.
//
// Convention : les textes sont en CAPITALES ; la seule minuscule admise est « c » (petite capitale surélevée).
// Pour ajouter un signe à une prochaine vidéo : une entrée dans EXTRAS, rien d'autre.

export { HAUT_CAP, HAUT_ACCENT, traitImage, traitPanneau, traitEncre, haloSombre, h01 } from '../../pyramide/habillage/texte';
export type { Trait } from '../../pyramide/habillage/texte';

/** Glyphes ajoutés : `lignes` de '#' / '.', les `dessus` premières au-dessus des capitales. */
const EXTRAS: Record<string, { lignes: string[]; dessus: number }> = {
  Â: { dessus: 3, lignes: ['..##..', '.#..#.', '......', '.####.', '######', '##..##', '##..##', '######', '##..##', '##..##'] },
  Ù: { dessus: 3, lignes: ['.##...', '..##..', '......', '##..##', '##..##', '##..##', '##..##', '##..##', '######', '.####.'] },
  Û: { dessus: 3, lignes: ['..##..', '.#..#.', '......', '##..##', '##..##', '##..##', '##..##', '##..##', '######', '.####.'] },
  // « N° » : petit anneau en haut de ligne
  '°': { dessus: 0, lignes: ['.##.', '#..#', '#..#', '.##.', '....', '....', '....'] },
  // petit « c » de « McCALL » : petite capitale de 5 pixels de haut, posée sur la ligne de base, ouverte de 3 pixels
  c: { dessus: 0, lignes: ['.....', '.....', '.####', '##...', '##...', '##...', '.####'] },
  // ajouts de la vidéo 9 (poisson-globe : « PLAÎT ») : « Î », « Ï », « Ë », « Ü » (le « I » est élargi à 4 colonnes sous l'accent)
  Î: { dessus: 3, lignes: ['.##.', '#..#', '....', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.'] },
  Ï: { dessus: 3, lignes: ['#..#', '#..#', '....', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.'] },
  Ë: { dessus: 3, lignes: ['##.##', '##.##', '.....', '#####', '#####', '##...', '####.', '##...', '#####', '#####'] },
  Ü: { dessus: 3, lignes: ['##..##', '##..##', '......', '##..##', '##..##', '##..##', '##..##', '##..##', '######', '.####.'] },
};
export const aUnAccent = (texte: string) => /[ÀÉÈÊÔÂÙÛÎÏËÜ]/.test(texte);

type Morceau = { genre: 'base'; texte: string } | { genre: 'extra'; signe: string };

/** Découpe un texte en suites écrites par le lettrage de la vidéo 2 et en signes ajoutés ici. */
export function morceaux(texte: string): Morceau[] {
  const out: Morceau[] = [];
  let courant = '';
  for (const ch of texte.replace(/[’‘]/g, "'")) {
    if (EXTRAS[ch]) {
      if (courant) out.push({ genre: 'base', texte: courant });
      courant = '';
      out.push({ genre: 'extra', signe: ch });
    } else courant += ch;
  }
  if (courant) out.push({ genre: 'base', texte: courant });
  return out;
}

/** Largeur d'un texte en pixels de lettre (zone des lettres, sans contour ni extrusion). */
export function unites(texte: string): number {
  const ms = morceaux(texte);
  return ms.reduce((s, m) => s + (m.genre === 'base' ? unitesBase(m.texte) : EXTRAS[m.signe].lignes[0].length), 0) + Math.max(0, ms.length - 1);
}
/** Largeur (px écran) d'un texte écrit avec des pixels de lettre de `px`. */
export const largeurLettres = (texte: string, px: number) => unites(texte) * px;
/** Plus grand pixel de lettre (≤ `px`, ≥ `mini`, par pas de 0,5) auquel `texte` tient dans `largeur` px écran. */
export function pxQuiTient(texte: string, px: number, largeur: number, mini = 3): number {
  const u = unites(texte);
  return u * px <= largeur ? px : Math.max(mini, Math.floor((largeur / u) * 2) / 2);
}

/** Un signe ajouté, dessiné comme le lettrage de la chaîne (contour, extrusion, fentes comblées, reflet). */
const Extra: React.FC<{ signe: string; px: number; couleur: string; contour: number; couleurContour: string; relief: number; couleurRelief: string; reflet: boolean }> = ({ signe, px, couleur, contour: c, couleurContour, relief: d, couleurRelief, reflet }) => {
  const { lignes } = EXTRAS[signe];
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

export type LettresProps = Trait & { texte: string; style?: React.CSSProperties };

/**
 * Un texte sur une ligne. Même boîte que le `Lettres` de la vidéo 2 : `largeurLettres + 2 × contour + relief` de
 * large, `7 × px + 2 × contour + relief` de haut ; les accents dépassent au-dessus (3 × px) sans décaler la ligne de base.
 */
export const Lettres: React.FC<LettresProps> = ({ texte, px, couleur = COULEURS.blanc, contour = 0, couleurContour = COULEURS.encre, relief = 0, couleurRelief = COULEURS.relief, reflet = false, style }) => {
  const ms = morceaux(texte);
  const trait = { px, couleur, contour, couleurContour, relief, couleurRelief, reflet };
  if (ms.length === 1 && ms[0].genre === 'base') return <LettresBase texte={texte} {...trait} style={style} />;
  const colle = px - 2 * contour - relief;
  const hauteur = HAUT_CAP * px + 2 * contour + relief;
  // chaque morceau est une boîte flex de la hauteur d'une capitale, alignée en bas : un signe accentué (plus haut)
  // dépasse au-dessus sans décaler la ligne de base (une boîte « block » ajoutait l'interligne et décalait les morceaux)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', height: hauteur, flexShrink: 0, ...style }}>
      {ms.map((m, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'flex-end', height: hauteur, marginLeft: i === 0 ? 0 : colle, flexShrink: 0 }}>
          {m.genre === 'base' ? <LettresBase texte={m.texte} {...trait} style={{ display: 'flex' }} /> : <Extra signe={m.signe} {...trait} />}
        </span>
      ))}
    </span>
  );
};
