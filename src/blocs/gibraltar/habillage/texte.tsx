import React from 'react';
import { COULEURS, Lettres as LettresTermites, unites as unitesTermites } from '../../termites/habillage/index';
import type { Trait } from '../../tunnel/habillage/index';

// Écriture des textes de l'habillage « Gibraltar » : le lettrage de la vidéo 12 (src/blocs/termites/habillage/texte.tsx,
// importé tel quel : É È À Ê Î Ô Ç → $ ≈ ° , ³ chiffres, espace fine des milliers, ? ! : ' - . / …), ÉTENDU ici de
// quatre signes (même grille de 7 pixels, traits de 2 pixels) :
//   « − » (moins de « −1 M / AN », « −6 MILLIONS ») : barre de 6 pixels, plus longue que le trait d'union ;
//   « + » (« +10 M / JOUR », « + DE 1 KM ») ; « < » (« < 2 ANS ») ; « × » (« × 1 000 AMAZONE »).
// Seuls les calques neufs de cette vidéo les écrivent (panneaux, tampons, étiquettes) ; hook et sous-titres n'en ont pas.

const SIGNES: Record<string, { lignes: string[] }> = {
  '−': { lignes: ['......', '......', '......', '######', '######', '......', '......'] },
  '+': { lignes: ['......', '..##..', '..##..', '######', '######', '..##..', '..##..'] },
  '<': { lignes: ['.....##', '...####', '.###...', '##.....', '.###...', '...####', '.....##'] },
  '×': { lignes: ['......', '##..##', '.####.', '..##..', '.####.', '##..##', '......'] },
};
/** true si le texte contient un signe que seul ce lettrage sait écrire. */
export const aUnSigneGibraltar = (texte: string) => [...texte].some((c) => SIGNES[c] !== undefined);

type Morceau = { genre: 'base'; texte: string } | { genre: 'signe'; signe: string };
function morceaux(texte: string): Morceau[] {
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

/** Largeur d'un texte en pixels de lettre (zone des lettres, sans contour ni extrusion). Une espace = 3 colonnes. */
export function unites(texte: string): number {
  const ms = morceaux(texte);
  return ms.reduce((s, m) => s + (m.genre === 'base' ? unitesTermites(m.texte) : SIGNES[m.signe].lignes[0].length), 0) + Math.max(0, ms.length - 1);
}
/** Largeur (px écran) d'un texte écrit avec des pixels de lettre de `px`. */
export const largeurLettres = (texte: string, px: number) => unites(texte) * px;
/** Plus grand pixel de lettre (≤ `px`, ≥ `mini`, par pas de 0,5) auquel `texte` tient dans `largeur` px écran. */
export function pxQuiTient(texte: string, px: number, largeur: number, mini = 3): number {
  const u = unites(texte);
  return u * px <= largeur ? px : Math.max(mini, Math.floor((largeur / u) * 2) / 2);
}

const Signe: React.FC<{ signe: string } & Required<Trait>> = ({ signe, px, couleur, contour: c, couleurContour, relief: d, couleurRelief, reflet }) => {
  const { lignes } = SIGNES[signe];
  const cellules: [number, number][] = [];
  lignes.forEach((l, y) => [...l].forEach((v, x) => v === '#' && cellules.push([x, y])));
  const plein = new Set(cellules.map(([x, y]) => `${x},${y}`));
  const W = lignes[0].length * px + 2 * c + d;
  const H = lignes.length * px + 2 * c + d;
  const pas = d > 0 ? Math.max(1, Math.ceil(d / Math.max(1, px * 0.5))) : 0;
  const decalages = Array.from({ length: pas }, (_, k) => (d * (k + 1)) / pas);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      {c > 0 ? [...decalages.slice().reverse(), 0].map((t) => cellules.map(([x, y]) => <rect key={`o${t}:${x},${y}`} x={x * px + t} y={y * px + t} width={px + 2 * c} height={px + 2 * c} fill={couleurContour} />)) : null}
      {decalages
        .slice()
        .reverse()
        .map((t) => cellules.map(([x, y]) => <rect key={`r${t}:${x},${y}`} x={c + x * px + t} y={c + y * px + t} width={px} height={px} fill={couleurRelief} />))}
      {cellules.map(([x, y]) => (
        <rect key={`p${x},${y}`} x={c + x * px} y={c + y * px} width={px + 0.02} height={px + 0.02} fill={couleur} />
      ))}
      {reflet ? cellules.filter(([x, y]) => !plein.has(`${x},${y - 1}`)).map(([x, y]) => <rect key={`h${x},${y}`} x={c + x * px} y={c + y * px} width={px} height={Math.max(1, Math.round(px * 0.2))} fill="rgba(255,255,255,0.5)" />) : null}
    </svg>
  );
};

export type LettresProps = Trait & { texte: string; style?: React.CSSProperties };

/** Un texte sur une ligne. Même boîte que le `Lettres` des vidéos 3 à 12 (7 × px + 2 × contour + relief de haut). */
export const Lettres: React.FC<LettresProps> = ({ texte, px, couleur = COULEURS.blanc, contour = 0, couleurContour = COULEURS.encre, relief = 0, couleurRelief = COULEURS.relief, reflet = false, style }) => {
  const ms = morceaux(texte);
  const trait = { px, couleur, contour, couleurContour, relief, couleurRelief, reflet };
  if (ms.every((m) => m.genre === 'base')) return <LettresTermites texte={texte} {...trait} style={style} />;
  const colle = px - 2 * contour - relief;
  const hauteur = 7 * px + 2 * contour + relief;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', height: hauteur, flexShrink: 0, ...style }}>
      {ms.map((m, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'flex-end', height: hauteur, marginLeft: i === 0 ? 0 : colle, flexShrink: 0 }}>
          {m.genre === 'base' ? <LettresTermites texte={m.texte} {...trait} style={{ display: 'flex' }} /> : <Signe signe={m.signe} {...trait} />}
        </span>
      ))}
    </span>
  );
};
