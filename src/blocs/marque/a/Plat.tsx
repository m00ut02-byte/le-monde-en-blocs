import React from 'react';
import { bump } from '../../../anim/motion';
import { SOURCILS } from './Mascotte';
import { MARQUE, PEAU_PLATE, Peau } from './palette';
import { COIN, Expr, N, matriceVisage } from './textures';
import { GROS, largeurTexte, pixelsTexte } from './lettres';

// Versions PLATES (2D, SVG) de la marque : icône, logotype, filigrane.
// C'est LE MÊME dessin que la mascotte 3D du logo (même matrice de pixels, même regard, même coin
// violet détaché au-dessus de son creux doré), vu de face et en aplats : net en tout petit, posable
// sur n'importe quelle image.

/** Décalage du coin détaché par rapport à son logement, en pixels de la grille (droite, haut), et son côté. */
const COIN_DX = 2;
const COIN_DY = 3;
const COIN_COTE = COIN * 1.1;
/** regard de la pose officielle : il regarde son coin (en haut à droite) */
export const REGARD_LOGO: [number, number] = [1, -1];

/**
 * Icône plate : le cube vu de face (16 × 16), creux doré en haut à droite, coin violet qui flotte, sourcils, pieds.
 * `taille` = largeur du cube en px écran. `contour` = liseré sombre (pour poser l'icône sur une image).
 * `saut` = hauteur supplémentaire du coin, en pixels de grille (il sautille de temps en temps dans le filigrane).
 */
export const IconePlate: React.FC<{ taille: number; expr?: Expr; contour?: boolean; pieds?: boolean; peau?: Peau; couleurContour?: string; saut?: number; silhouette?: string }> = ({
  taille,
  expr = 'curieux',
  contour = false,
  pieds = true,
  peau = PEAU_PLATE,
  couleurContour = MARQUE.nuit,
  saut = 0,
  silhouette,
}) => {
  const u = taille / N;
  const m = matriceVisage(peau, expr, REGARD_LOGO);
  const o = contour ? 1 : 0; // épaisseur du liseré, en pixels de grille
  const gauche = o, haut = COIN_DY + o;
  const largeur = N - COIN + COIN_DX + COIN_COTE + 2 * o;
  const hauteur = N + COIN_DY + (pieds ? 1.5 : 0) + 2 * o;
  const sc = SOURCILS[expr];
  const piedsRects: [number, number, number, number][] = pieds ? [[2.5, N, 4.5, 1.5], [9, N, 4.5, 1.5]] : [];
  const cx = N - COIN + COIN_DX, cy = -COIN_DY - saut;
  const sourcil = (cote: 0 | 1) => {
    const d = cote === 0 ? sc.g : sc.d;
    return <rect key={cote} x={sc.x[cote] - 2.5} y={d.y - 1} width={5} height={2} fill={peau.trait} transform={`rotate(${-d.incl} ${sc.x[cote]} ${d.y})`} />;
  };
  if (silhouette) {
    // test de la silhouette seule : un carré entaillé + un petit carré
    return (
      <svg width={largeur * u} height={hauteur * u} viewBox={`${-gauche} ${-haut} ${largeur} ${hauteur}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible' }}>
        <path d={`M0 0 H${N - COIN} V${COIN} H${N} V${N} H0 Z`} fill={silhouette} />
        {piedsRects.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} fill={silhouette} />
        ))}
        <rect x={cx} y={cy} width={COIN_COTE} height={COIN_COTE} fill={silhouette} />
      </svg>
    );
  }
  return (
    <svg width={largeur * u} height={hauteur * u} viewBox={`${-gauche} ${-haut} ${largeur} ${hauteur}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible' }}>
      {contour ? (
        <g fill={couleurContour}>
          <rect x={-o} y={-o} width={N + 2 * o} height={N + 2 * o} />
          {piedsRects.map(([x, y, w, h], i) => (
            <rect key={i} x={x - o} y={y} width={w + 2 * o} height={h + o} />
          ))}
        </g>
      ) : null}
      {piedsRects.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={peau.pieds} />
      ))}
      {/* le creux : l'intérieur doré du cube (fond un peu plus soutenu, sol éclairé) */}
      <rect x={N - COIN} y={0} width={COIN} height={COIN} fill={MARQUE.jaune} />
      <rect x={N - COIN} y={COIN - 1} width={COIN} height={1} fill={MARQUE.jauneClair} />
      {m.map((ligne, y) => ligne.map((c, x) => (c ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} /> : null)))}
      {sourcil(0)}
      {sourcil(1)}
      {/* le coin détaché : un morceau violet du cube, doré sur ses deux faces de coupe (gauche et dessous) */}
      {contour ? <rect x={cx - o} y={cy - o} width={COIN_COTE + 2 * o} height={COIN_COTE + 2 * o} fill={couleurContour} /> : null}
      <rect x={cx} y={cy} width={COIN_COTE} height={COIN_COTE} fill={MARQUE.jaune} />
      <rect x={cx + 1} y={cy} width={COIN_COTE - 1} height={COIN_COTE - 1} fill={peau.corps[0]} />
      <rect x={cx + 1} y={cy} width={COIN_COTE - 1} height={0.8} fill={peau.clair} />
    </svg>
  );
};

/**
 * Le nom en lettres-blocs maison (voir lettres.ts). `u` = taille d'un pixel de lettre en px écran.
 * Les lettres restent intactes ; un petit carré détaché flotte en haut à droite du mot, comme le coin du cube.
 * `relief` = épaisseur de bloc d'un pixel, vers le bas seulement. `contour` = liseré (filigrane).
 */
export const NomPixel: React.FC<{ u: number; couleur: string; relief?: string; contour?: string; point?: string; contourPoint?: string; lignes?: 1 | 2; saut?: number }> = ({
  u,
  couleur,
  relief,
  contour,
  point = MARQUE.jaune,
  contourPoint,
  lignes = 2,
  saut = 0,
}) => {
  const blocs: { px: [number, number][]; y: number }[] =
    lignes === 2 ? [{ px: pixelsTexte(GROS, 'CUBE'), y: 0 }, { px: pixelsTexte(GROS, 'CURIEUX'), y: 10 }] : [{ px: pixelsTexte(GROS, 'CUBE CURIEUX'), y: 0 }];
  const tous = blocs.flatMap((b) => b.px.map(([x, y]) => [x, y + b.y] as [number, number]));
  const L = lignes === 2 ? largeurTexte(GROS, 'CURIEUX') : largeurTexte(GROS, 'CUBE CURIEUX');
  const H = lignes === 2 ? 18 : 8;
  // le carré détaché (3 × 3) : à droite de « CUBE » (2 lignes) ou au bout du nom (1 ligne), un cran au-dessus
  const D = 3;
  const ptx = (lignes === 2 ? largeurTexte(GROS, 'CUBE') : L) + 1.5, pty = -2 - saut;
  const e = contour ? 1 : 0;
  const marge = 3 + e;
  const large = (lignes === 2 ? L : L + 5.5) + 2 * e;
  return (
    <svg width={large * u} height={(H + marge + 1 + e) * u} viewBox={`${-e} ${-marge} ${large} ${H + marge + 1 + e}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible' }}>
      {contour ? tous.map(([x, y], i) => <rect key={`c${i}`} x={x - e} y={y - e} width={1 + 2 * e} height={1 + 2 * e} fill={contour} />) : null}
      {relief ? tous.map(([x, y], i) => <rect key={`r${i}`} x={x} y={y + 1} width={1.03} height={1.03} fill={relief} />) : null}
      {tous.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={1.03} height={1.03} fill={couleur} />
      ))}
      <g transform={`rotate(10 ${ptx + D / 2} ${pty + D / 2})`}>
        {contour || contourPoint ? <rect x={ptx - (e || 0.5)} y={pty - (e || 0.5)} width={D + 2 * (e || 0.5)} height={D + 2 * (e || 0.5)} fill={contour ?? contourPoint} /> : null}
        {relief && !contour && !contourPoint ? <rect x={ptx} y={pty + 1} width={D} height={D} fill={relief} /> : null}
        <rect x={ptx} y={pty} width={D} height={D} fill={point} />
      </g>
    </svg>
  );
};

export type FondLogotype = 'clair' | 'sombre' | 'jaune' | 'violet';
const TEINTES: Record<FondLogotype, { texte: string; relief?: string; point: string; contourPoint?: string }> = {
  clair: { texte: MARQUE.violet, relief: MARQUE.nuit, point: MARQUE.jaune, contourPoint: MARQUE.nuit },
  // sur fond jaune : texte nuit, sans relief ; le carré détaché passe en violet
  jaune: { texte: MARQUE.nuit, point: MARQUE.violet },
  sombre: { texte: MARQUE.creme, relief: MARQUE.violet, point: MARQUE.jaune },
  violet: { texte: MARQUE.creme, relief: MARQUE.nuit, point: MARQUE.jaune },
};

/**
 * Logotype : icône plate + nom. La version sur 2 lignes est le logotype principal ; celle sur 1 ligne
 * est réservée aux bandeaux. `hauteur` = hauteur du cube de l'icône.
 */
export const Logotype: React.FC<{ hauteur: number; fond?: FondLogotype; lignes?: 1 | 2 }> = ({ hauteur, fond = 'clair', lignes = 2 }) => {
  const t = TEINTES[fond];
  const u = lignes === 2 ? hauteur / 18 : (hauteur * 0.62) / 8;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: hauteur * (lignes === 2 ? 0.34 : 0.42) }}>
      <IconePlate taille={hauteur} contour pieds={lignes === 2} couleurContour={MARQUE.nuit} />
      <div style={{ paddingBottom: lignes === 2 ? (hauteur / N) * 2.5 - u : hauteur * 0.19 - u }}>
        <NomPixel u={u} lignes={lignes} couleur={t.texte} relief={t.relief} point={t.point} contourPoint={t.contourPoint} />
      </div>
    </div>
  );
};

/** période du petit saut du coin dans le filigrane (images) : vivant, et plus difficile à masquer */
export const FILIGRANE_PERIODE = 180;
/**
 * Filigrane anti-repost : icône plate avec liseré (72 px) + nom sur une ligne (capitales de 24 px), crème à
 * contour nuit de 3 px, sans relief ; ≈ 370 px de large. À poser sous la pastille de série, à gauche (x = 56, y ≈ 216 sur
 * une image de 1080 × 1920) : hors de la zone des boutons de recherche et de menu des applications.
 * `f` = image courante : le coin sautille une fois toutes les 6 s.
 */
export const Filigrane: React.FC<{ taille?: number; opacite?: number; nom?: boolean; f?: number }> = ({ taille = 72, opacite = 0.9, nom = true, f }) => {
  const saut = f === undefined ? 0 : 2.2 * bump(((f % FILIGRANE_PERIODE) + FILIGRANE_PERIODE) % FILIGRANE_PERIODE, 0, 14);
  const u = Math.max(1, Math.round((taille / 72) * 3));
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: taille * 0.3, opacity: opacite }}>
      <IconePlate taille={taille} contour pieds={false} saut={saut} />
      {nom ? (
        <div style={{ paddingBottom: (taille / N) * 2 - u }}>
          <NomPixel u={u} lignes={1} couleur={MARQUE.creme} contour={MARQUE.nuit} point={MARQUE.jaune} />
        </div>
      ) : null}
    </div>
  );
};
