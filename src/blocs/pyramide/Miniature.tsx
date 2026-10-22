import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { DESERT_JOUR, soleil } from '../kit/saisons';
import { VoxelWorld } from '../kit/World';
import { B, Grid, melangePlateau, nuanceDesert, tintDesert } from '../kit/voxel';
import { Filigrane, GESTES as G, LUMIERE_MONDO, MondoGuide } from '../marque';
import type { Expression, Geste, LumiereMondo } from '../marque';
import { Humain } from '../persos/Humain';
import { ContourPointille, PlateauLointain, Pyramide } from './decors/Pyramide';
import { BlocPierre, Poussiere } from './objets';
import { COULEURS, Lettres, TEINTES, TEXTES, coinsPixel, largeurLettres } from './habillage/ui';

// MINIATURE (couverture) de la vidéo « la Grande Pyramide » : image fixe 1080 × 1920, composition PyramideMiniature.
// Ce n'est pas une image de la vidéo : c'est une AFFICHE composée avec les briques (Pyramide, BlocPierre, ouvrier,
// Mondo guide, look du désert) et le lettrage de la chaîne.
//
// Trois variantes (prop d'ENTRÉE `variante`, défaut 'a' ; elle se passe par --props, pas par les props du composant) :
//   a : « ENVIRON / 1 BLOC / TOUTES LES 2 MIN »  — le gag du bloc : un ouvrier seul pousse, joues gonflées, il nous
//                                                  regarde ; la pyramide en chantier sous son contour pointillé ; Mondo surpris
//   b : « ENVIRON / 2,3 MILLIONS / DE BLOCS »    — la pyramide achevée (faces lisses), Mondo sidéré, sa lune sur UN bloc
//   c : « QUI L'A / BÂTIE ? »                    — l'ouvrier fier en plan rapproché, mains sur les hanches ; Mondo curieux
// Autres props d'entrée : `guides` (true = dessine le carré central 1080 × 1080 et les zones sûres), `nu` (true = sans
// aucun texte : le décor seul), `essai` (nombres : remplace un réglage de CONFIGS ou d'une scène, pour chercher un cadrage).
//
// Rendre :
//   npx remotion still src/index.ts PyramideMiniature out/blocs/pyramide/publication/miniature.png --frame=0 --gl=angle
//     --log=error --props=out/blocs/pyramide/miniature/props_a.json        (props_b.json, props_c.json, props_a_guides.json…)
//   python out/blocs/pyramide/miniature/planche.py                          (planche de contrôle en taille vignette)
//
// Règles de la couverture (toutes vérifiées sur la planche de contrôle) :
//   - tout l'essentiel (titre, sujet, visages) tient dans le carré central y 420 → 1500 (les grilles de profil
//     recadrent en carré) ; rien d'important dans les 350 px du bas ni dans les 140 px de droite ;
//   - ciel bleu franc, pierre au soleil, une face de la pyramide à l'ombre : pas de beige sur beige ;
//   - justesse historique du contrat : pyramide en chantier à gradins de parement brut, sans rampe ni pointe dorée,
//     rien d'autre sur le plateau ; ouvrier torse nu en pagne de lin, pieds nus ; aucun outil, aucun animal.
//
// Le monde : la pyramide à l'origine (côté 240), le soleil au sud. La caméra est au sud-sud-ouest, très loin (la
// pyramide entière doit tenir dans le cadre), posée sur un ressaut de roche du plateau : le premier plan (bloc,
// ouvrier, Mondo) est à 3,5 ou 5 unités d'elle, la pyramide à 500 ou 560. Une seule zone d'ombres, serrée sur le
// premier plan (13 unités) ; l'ombre de la pyramide sur le plateau est celle, calculée, de PlateauLointain.
// Les briques (BlocPierre, Humain, Pyramide…) sont utilisées telles quelles : si leur aspect change, relancer le rendu.

const W = 1080;
const H = 1920;
const RAD = Math.PI / 180;

export type VarianteMiniature = 'a' | 'b' | 'c';

type Entree = { variante?: VarianteMiniature; guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;
/** La variante est lue UNE fois, au chargement : le repère et le ressaut de roche en dépendent (une image fixe par rendu). */
const VARIANTE: VarianteMiniature = ENTREE.variante === 'b' || ENTREE.variante === 'c' ? ENTREE.variante : 'a';
/** Réglages d'essai (prop d'entrée `essai`, des nombres) : pour chercher un cadrage sans toucher au code. */
const ESSAI = ENTREE.essai ?? {};

// ---------------------------------------------------------------------------------------------
// Les trois variantes : titre, caméra, pyramide
// ---------------------------------------------------------------------------------------------

/** `decal` : décalage horizontal (px) ; `sous` : de combien la plaque « ENVIRON » mord sur la ligne suivante (px) */
type LigneTitre = { texte: string; px: number; couleur?: string; rot?: number; plaque?: boolean; decal?: number; sous?: number };
type Config = {
  titre: LigneTitre[];
  /** haut du bloc de titre (px) et son centre (px) */
  titreHaut: number;
  titreX: number;
  /** la caméra voit la pyramide depuis le sud, tournée de `azimut` degrés vers l'ouest : face sud au soleil, face ouest à l'ombre */
  azimut: number;
  /** distance du premier plan au centre de la pyramide : c'est elle qui règle la taille de la pyramide à l'image */
  distance: number;
  /** la caméra vise `visee` degrés à droite de la pyramide (> 0 : la pyramide passe à gauche du cadre) */
  visee: number;
  /** caméra : recul depuis le premier plan, hauteur de l'œil au-dessus du ressaut, champ, tangage (degrés vers le haut), décalage à droite */
  recul: number;
  oeil: number;
  fov: number;
  tangage: number;
  decal: number;
  /** pyramide : assises posées (150 = complète), ravalement (1 = faces lisses), contour pointillé au-dessus du chantier */
  assises: number;
  ravalement: number;
  contour: boolean;
};

const BLANC = COULEURS.blanc;
const JAUNE = COULEURS.jaune;

const CONFIGS: Record<VarianteMiniature, Config> = {
  a: {
    titre: [
      { texte: TEXTES.hook.petit, px: 5.5, plaque: true, rot: -4, decal: -150 },
      { texte: '1 BLOC', px: 21.5, rot: -2 },
      { texte: 'TOUTES LES 2 MIN', px: 8.8, couleur: JAUNE, rot: 1 },
    ],
    titreHaut: 442,
    titreX: 496,
    azimut: 32,
    distance: 560,
    visee: 6.6,
    recul: 5.0,
    oeil: 0.8,
    fov: 55,
    tangage: 5.7,
    decal: 0.1,
    assises: 104,
    ravalement: 0,
    contour: true,
  },
  b: {
    titre: [
      { texte: TEXTES.hook.petit, px: 5.5, plaque: true, rot: -3, decal: 190, sous: 2 },
      { texte: '2,3 MILLIONS', px: 12, couleur: JAUNE, rot: -2 },
      { texte: 'DE BLOCS', px: 13, rot: 1 },
    ],
    titreHaut: 442,
    titreX: 496,
    azimut: 30,
    distance: 500,
    visee: -2.5,
    recul: 5.0,
    oeil: 0.8,
    fov: 55,
    tangage: 7.0,
    decal: 0,
    assises: 150,
    ravalement: 1,
    contour: false,
  },
  c: {
    titre: [
      { texte: "QUI L'A", px: 17, rot: -2 },
      { texte: 'BÂTIE ?', px: 19, couleur: JAUNE, rot: 1.5 },
    ],
    titreHaut: 446,
    titreX: 500,
    azimut: 32,
    distance: 560,
    visee: 7.4,
    recul: 3.5,
    oeil: 1.3,
    fov: 55,
    tangage: 9.5,
    decal: 0,
    assises: 104,
    ravalement: 0,
    contour: true,
  },
};
const CFG: Config = { ...CONFIGS[VARIANTE], ...(ESSAI as Partial<Config>) };

// ---------------------------------------------------------------------------------------------
// Le repère de l'affiche
// ---------------------------------------------------------------------------------------------

/** Hauteur du ressaut de roche qui porte le premier plan. */
const HAUT = 34;

/** vers la caméra (depuis la pyramide), puis les axes de l'image : vers le fond, vers la droite */
const VERS_CAM: V3 = [-Math.sin(CFG.azimut * RAD), 0, Math.cos(CFG.azimut * RAD)];
const AVANT0: V3 = [-VERS_CAM[0], 0, -VERS_CAM[2]];
const DROITE0: V3 = [Math.cos(CFG.azimut * RAD), 0, Math.sin(CFG.azimut * RAD)];
const CV = Math.cos(CFG.visee * RAD);
const SV = Math.sin(CFG.visee * RAD);
const AVANT: V3 = [AVANT0[0] * CV + DROITE0[0] * SV, 0, AVANT0[2] * CV + DROITE0[2] * SV];
const DROITE: V3 = [DROITE0[0] * CV - AVANT0[0] * SV, 0, DROITE0[2] * CV - AVANT0[2] * SV];
/** origine du premier plan : sur le dessus du ressaut */
const P0: V3 = [Math.round(VERS_CAM[0] * CFG.distance), HAUT, Math.round(VERS_CAM[2] * CFG.distance)];
/** Un point du premier plan : `a` vers la droite de l'image, `b` vers la pyramide, `h` au-dessus du ressaut. */
const pt = (a: number, b: number, h = 0): V3 => [P0[0] + DROITE[0] * a + AVANT[0] * b, P0[1] + h, P0[2] + DROITE[2] * a + AVANT[2] * b];
/** Lacet (degrés, 0 = regarde +Z) d'un personnage tourné de `angle` degrés par rapport à « face à la caméra » (> 0 = vers la droite de l'image). */
const lacetFace = (angle = 0) => Math.atan2(-AVANT[0], -AVANT[2]) / RAD + angle;

/** La caméra de l'affiche. */
const CAM: Cam = (() => {
  const pos = pt(CFG.decal, -CFG.recul, CFG.oeil);
  const d = 100;
  return { pos, target: [pos[0] + AVANT[0] * d, pos[1] + Math.tan(CFG.tangage * RAD) * d, pos[2] + AVANT[2] * d], fov: CFG.fov, bokeh: 0, focus: CFG.recul };
})();

// ---------------------------------------------------------------------------------------------
// Le ressaut de roche du premier plan (une seule grille, au niveau du module)
// ---------------------------------------------------------------------------------------------

const N = 112;
const GX = P0[0] - N / 2;
const GZ = P0[2] - N / 2;
/** bord du ressaut (distance vers la pyramide), irrégulier */
const bordRessaut = (a: number) => 15 + 2.6 * Math.sin(a * 0.23 + 0.6) + 1.4 * Math.sin(a * 0.61 + 2.1);
const RESSAUT: Grid = (() => {
  const g = new Grid(N, HAUT + 2, N);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const dx = GX + x + 0.5 - P0[0];
      const dz = GZ + z + 0.5 - P0[2];
      const a = dx * DROITE[0] + dz * DROITE[2];
      const b = dx * AVANT[0] + dz * AVANT[2];
      const bord = bordRessaut(a);
      // au-delà du bord : la falaise descend par gradins de 2
      let h = b <= bord ? HAUT : Math.max(0, HAUT - 2 * Math.ceil((b - bord) / 1.1) - 2);
      // quelques dalles d'un cube de plus, sur les côtés seulement (au bord du cadre) : rien devant la pyramide
      const dalle = Math.sin((GX + x) * 0.37 + 1.3) * Math.sin((GZ + z) * 0.29 + 0.4) + 0.5 * Math.sin((GX + x) * 0.11 - (GZ + z) * 0.17);
      if (h === HAUT && dalle > 0.92 && Math.abs(a) > 0.27 * (b + 5) + 1.2 && b < bord - 1.5) h = HAUT + 1;
      for (let y = 0; y < h; y++) g.set(x, y, z, y === h - 1 ? melangePlateau(GX + x, y, GZ + z) : B.roche);
    }
  return g;
})();

// ---------------------------------------------------------------------------------------------
// La lumière : le look du désert en plein jour, ciel bleu franc
// ---------------------------------------------------------------------------------------------

/** soleil au sud, un peu à l'est : la face sud en pleine lumière, la face ouest à l'ombre, les visages tournés vers nous éclairés */
const LOOK_AFFICHE: Look = {
  ...DESERT_JOUR,
  sunDir: soleil(14, 30),
  zenith: '#1257d2',
  horizon: '#8fc1f4',
  brumeCiel: 0.028,
  fog: '#ead9b6',
  fogNear: 420,
  fogFar: 5200,
  saturation: DESERT_JOUR.saturation + 0.08,
  contrast: DESERT_JOUR.contrast + 0.04,
  vignette: 0.3,
};
const LUMIERE: LumiereMondo = LUMIERE_MONDO.desert;

// ---------------------------------------------------------------------------------------------
// Le lettrage du titre (celui de la chaîne, par l'écriture de l'habillage) + le « Â » qui lui manque
// ---------------------------------------------------------------------------------------------

/** « Â » : le A du lettrage de la chaîne sous l'accent circonflexe du « Ô » de l'habillage (2 lignes + 1 ligne d'air). */
const A_CIRCONFLEXE = ['.####.', '##..##', '......', '.####.', '######', '##..##', '##..##', '######', '##..##', '##..##'];

type Trait = { px: number; couleur: string; contour: number; relief: number };

/** Un glyphe dessiné exactement comme le lettrage de la chaîne (contour, extrusion, fentes comblées, reflet). */
const Glyphe: React.FC<Trait & { lignes: string[] }> = ({ lignes, px, couleur, contour: c, relief: d }) => {
  const cellules: [number, number][] = [];
  lignes.forEach((l, y) => [...l].forEach((v, x) => v === '#' && cellules.push([x, y])));
  const plein = new Set(cellules.map(([x, y]) => `${x},${y}`));
  const a = (x: number, y: number) => plein.has(`${x},${y}`);
  const larg = lignes[0].length;
  const fentes: [number, number][] = [];
  for (let y = 3; y < lignes.length; y++) for (let x = 0; x < larg; x++) if (!a(x, y) && ((a(x, y - 1) && a(x, y + 1)) || (a(x - 1, y) && a(x + 1, y)))) fentes.push([x, y]);
  const LW = larg * px + 2 * c + d;
  const LH = lignes.length * px + 2 * c + d;
  const X = (x: number) => c + x * px;
  const Y = (y: number) => c + y * px;
  const pas = d > 0 ? Math.max(1, Math.ceil(d / Math.max(1, px * 0.5))) : 0;
  const decalages = Array.from({ length: pas }, (_, k) => (d * (k + 1)) / pas);
  return (
    <svg width={LW} height={LH} viewBox={`0 0 ${LW} ${LH}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      {[...decalages.slice().reverse(), 0].map((t) => cellules.map(([x, y]) => <rect key={`o${t}:${x},${y}`} x={X(x) + t - c} y={Y(y) + t - c} width={px + 2 * c} height={px + 2 * c} fill={COULEURS.encre} />))}
      {decalages
        .slice()
        .reverse()
        .map((t) => cellules.map(([x, y]) => <rect key={`r${t}:${x},${y}`} x={X(x) + t} y={Y(y) + t} width={px} height={px} fill={COULEURS.relief} />))}
      {fentes.map(([x, y]) => (
        <rect key={`f${x},${y}`} x={X(x)} y={Y(y)} width={px} height={px} fill={COULEURS.encre} />
      ))}
      {cellules.map(([x, y]) => (
        <rect key={`p${x},${y}`} x={X(x)} y={Y(y)} width={px + 0.02} height={px + 0.02} fill={couleur} />
      ))}
      {cellules
        .filter(([x, y]) => !a(x, y - 1))
        .map(([x, y]) => (
          <rect key={`h${x},${y}`} x={X(x)} y={Y(y)} width={px} height={Math.max(1, Math.round(px * 0.2))} fill="rgba(255,255,255,0.5)" />
        ))}
    </svg>
  );
};

/** Une ligne du titre : lettrage de la chaîne, contour sombre épais, extrusion « en blocs ». */
const Ecrit: React.FC<{ texte: string; px: number; couleur: string }> = ({ texte, px, couleur }) => {
  const contour = Math.max(4, Math.round(px * 0.5));
  const relief = Math.round(px * 0.75);
  const colle = px - 2 * contour - relief;
  const morceaux = texte.split(/(Â)/).filter((m) => m !== '');
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', height: 7 * px + 2 * contour + relief, flexShrink: 0 }}>
      {morceaux.map((m, i) => (
        <span key={i} style={{ display: 'block', marginLeft: i === 0 ? 0 : colle, flexShrink: 0 }}>
          {m === 'Â' ? (
            <Glyphe lignes={A_CIRCONFLEXE} px={px} couleur={couleur} contour={contour} relief={relief} />
          ) : (
            <Lettres texte={m} px={px} couleur={couleur} contour={contour} couleurContour={COULEURS.encre} relief={relief} couleurRelief={COULEURS.relief} reflet />
          )}
        </span>
      ))}
    </span>
  );
};

/** Largeur (px écran) d'une ligne de titre, lettres seules. */
export const largeurLigneTitre = (texte: string, px: number) => largeurLettres(texte.replace(/Â/g, 'A'), px);

const Titre: React.FC<{ lignes: LigneTitre[]; haut: number; x: number }> = ({ lignes, haut, x }) => (
  <div style={{ position: 'absolute', left: x - 540, width: 1080, top: haut, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {lignes.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      const accent = /[ÂÀÉÈÊÔ]/.test(l.texte);
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : (lignes[i - 1].plaque ? -(lignes[i - 1].sous ?? 22) : Math.round(l.px * 0.7)) + (accent ? Math.round(l.px * 2.2) : 0),
            marginLeft: (l.decal ?? 0) * 2,
            zIndex: l.plaque ? 2 : 1,
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot ?? 0}deg)`,
            transformOrigin: '50% 90%',
            // plaque d'ombre douce : le blanc et le jaune se détachent du ciel comme de la pierre au soleil
            filter: l.plaque ? undefined : `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(8,5,3,0.5)) drop-shadow(0 0 ${c * 6}px rgba(8,5,3,0.28))`,
          }}
        >
          {l.plaque ? (
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
              <div style={{ position: 'relative', background: COULEURS.encre, padding: `${Math.round(l.px * 1.6)}px ${Math.round(l.px * 3)}px`, clipPath: coinsPixel(6) }}>
                <Lettres texte={l.texte} px={l.px} couleur={TEINTES.creme} />
              </div>
            </div>
          ) : (
            <Ecrit texte={l.texte} px={l.px} couleur={l.couleur ?? BLANC} />
          )}
        </div>
      );
    })}
  </div>
);

// ---------------------------------------------------------------------------------------------
// La marque, discrète : pastille de série en haut à gauche, filigrane de la chaîne en haut à droite
// (les mêmes qu'à l'image, aux mêmes places : la couverture et la vidéo se reconnaissent)
// ---------------------------------------------------------------------------------------------

/** Trois gradins en pixels (11 × 6) : l'icône de la série CHANTIERS (la même que dans Habillage.tsx). */
const GRADINS = ['....##o....', '....##o....', '..#####oo..', '..#####oo..', '########ooo', '########ooo'];

const Pastille: React.FC = () => (
  <div style={{ position: 'absolute', left: 56, top: 134 }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 6px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: COULEURS.encre, padding: 4, clipPath: coinsPixel(6) }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          height: 54,
          boxSizing: 'border-box',
          padding: '0 18px 0 14px',
          background: TEINTES.serie,
          boxShadow: `inset 0 5px 0 ${TEINTES.serieClair}, inset 0 -6px 0 ${TEINTES.serieSombre}`,
          clipPath: coinsPixel(4),
        }}
      >
        <div style={{ position: 'relative', width: 55, height: 30, flexShrink: 0 }}>
          {GRADINS.flatMap((rang, y) =>
            rang.split('').map((v, x) => (v === '.' ? null : <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * 5, top: y * 5, width: 5.3, height: 5.3, background: v === '#' ? BLANC : '#FFD9B0' }} />)),
          )}
        </div>
        <Lettres texte={TEXTES.serie} px={4} couleur={BLANC} relief={3} couleurRelief={TEINTES.serieSombre} />
      </div>
    </div>
  </div>
);

/** Repères de contrôle : carré central (ce que garde une grille de profil), 350 px du bas, 140 px de droite. */
const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
    <div style={{ position: 'absolute', left: 0, top: H - 350, width: 1080, height: 350, background: 'rgba(255,0,0,0.22)' }} />
    <div style={{ position: 'absolute', left: W - 140, top: 0, width: 140, height: H, background: 'rgba(255,0,0,0.22)' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// Les scènes
// ---------------------------------------------------------------------------------------------

/** image de l'horloge de Mondo (gestes posés, yeux ouverts) */
const F_MONDO = 60;

/** Le fond commun : le plateau en contrebas, la pyramide en chantier sous son contour pointillé, le ressaut. */
const Fond: React.FC = () => (
  <>
    <PlateauLointain ombrePyramide={CFG.assises} />
    <Pyramide assises={CFG.assises} ravalement={CFG.ravalement} teinte="#f6e6c6" />
    {CFG.contour ? <ContourPointille depuis={CFG.assises} largeur={2.4} pxMin={9} pxMax={16} bord={3} /> : null}
    <VoxelWorld grid={RESSAUT} position={[GX, 0, GZ]} tint={tintDesert} nuance={nuanceDesert} />
  </>
);

/** Petits blocs en attente et éclats : des ombres qui strient le sol du premier plan (pas de tiers bas uni). */
const Attente: React.FC<{ blocs: { a: number; b: number; lacet: number; taille?: number; variante?: 'calcaire' | 'moyen'; cellule: V3 }[] }> = ({ blocs }) => (
  <>
    {blocs.map((k, i) => (
      <BlocPierre key={i} position={pt(k.a, k.b)} rotation={[0, k.lacet, 0]} variante={k.variante ?? 'calcaire'} cellule={k.cellule} taille={k.taille} />
    ))}
  </>
);

const mondo = (ecran: { x: number; y: number; largeur: number; distance: number }, expression: Expression, gestes: Geste[]) => (
  <MondoGuide f={F_MONDO} cam={CAM} ecran={ecran} retard={0} verve={0} lumiere={LUMIERE} expression={expression} gestes={gestes} graine="affiche" ombre={false} />
);

/** Hachage déterministe 0..1. */
const h01 = (n: number, k: number) => {
  const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Éclats de taille au sol, devant le sujet : de petits cubes de calcaire et leurs ombres, pour que le tiers bas de
 * l'image ne soit pas une plage de sable unie.
 */
const EclatsAuSol: React.FC<{ graine?: number; n?: number }> = ({ graine = 1, n = 16 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const a = -2.1 + 4.2 * h01(i, graine);
      const b = -2.3 + 1.9 * h01(i, graine + 7);
      const taille = 0.04 + 0.08 * h01(i, graine + 3) * h01(i, graine + 4);
      const v = h01(i, graine + 5);
      return (
        <BlocPierre
          key={i}
          position={pt(a, b)}
          rotation={[0, 360 * h01(i, graine + 2), 0]}
          taille={taille}
          variante={v < 0.4 ? 'clair' : v < 0.75 ? 'moyen' : 'calcaire'}
          cellule={[i, 0, graine]}
          ombreContact={false}
        />
      );
    })}
  </>
);

/**
 * Le gag « pousseBloc » : instants fixés ICI (ils ne suivent pas un éventuel recalage de la brique) et image choisie :
 * il vient de tourner la tête vers nous, joues gonflées, les yeux grands ouverts (il cligne à regard + 12).
 */
const CLES_POUSSE = { recule: 4, pousse: 18, glisse: 52, regard: 76, toise: 104 };
const F_OUVRIER = ESSAI.fo ?? 80;

/** a : le gag du bloc. L'ouvrier, à droite, pousse vers la gauche de l'image ; il nous regarde, joues gonflées. */
const SceneA: React.FC = () => {
  // l'ensemble bloc + ouvrier est tourné de 16° : on voit deux faces du bloc
  const tourne = 16;
  const lacet = lacetFace(-90 + tourne); // il regarde vers la gauche de l'image
  const dir: V3 = [Math.sin(lacet * RAD), 0, Math.cos(lacet * RAD)];
  const base = pt(ESSAI.ba ?? -0.62, 0.1);
  const pousseur: V3 = [base[0] - dir[0], base[1], base[2] - dir[2]];
  const pied: V3 = [pousseur[0] - dir[0] * 0.9, P0[1] + 0.04, pousseur[2] - dir[2] * 0.9];
  return (
    <>
      <BlocPierre notreBloc position={base} rotation={[0, lacet, 0]} />
      <Humain f={F_OUVRIER} action="pousseBloc" cles={CLES_POUSSE} tenue="ouvrier" graine="mer" at={pousseur} yaw={lacet} tourne={72} />
      {/* ses pieds patinent : la poussière vole derrière lui */}
      <Poussiere f={F_OUVRIER} origine={pied} depart={F_OUVRIER - 9} direction={[-dir[0], 0.7, -dir[2]]} quantite={16} taille={0.9} force={1.1} vie={30} sol={P0[1]} graine={5} />
      <Attente
        blocs={[
          { a: 3.4, b: 9.5, lacet: lacet + 14, cellule: [3, 0, 1] },
          { a: 4.9, b: 10.6, lacet: lacet - 9, variante: 'moyen', cellule: [5, 0, 2] },
          { a: -3.6, b: 7.5, lacet: lacet + 31, cellule: [1, 0, 4] },
        ]}
      />
      <EclatsAuSol graine={3} />
      {mondo({ x: ESSAI.mx ?? 834, y: ESSAI.my ?? 892, largeur: ESSAI.ml ?? 220, distance: 4.4 }, 'surpris', [G.regarder({ debut: 0, fin: 9999, vers: [pousseur[0], pousseur[1] + 1.2, pousseur[2]] })])}
    </>
  );
};

/** b : la pyramide achevée, immense ; un seul bloc au premier plan, Mondo sidéré nous le montre : « celui-là, 2,3 millions de fois ». */
const SceneB: React.FC = () => {
  const lacet = lacetFace(-22);
  const base = pt(ESSAI.ba ?? -0.62, ESSAI.bb ?? 0.45);
  return (
    <>
      <BlocPierre notreBloc position={base} rotation={[0, lacet, 0]} />
      <Attente
        blocs={[
          { a: 3.9, b: 10.5, lacet: lacet + 14, cellule: [3, 0, 1] },
          { a: -4.4, b: 9.4, lacet: lacet - 9, variante: 'moyen', cellule: [5, 0, 2] },
        ]}
      />
      <EclatsAuSol graine={11} />
      {mondo({ x: ESSAI.mx ?? 700, y: ESSAI.my ?? 1120, largeur: ESSAI.ml ?? 330, distance: 4.2 }, 'choque', [
        G.pointer({ a: 20, fin: 9999, cible: [base[0], base[1] + 0.8, base[2]], expression: 'choque', grossit: 1.5 }),
        G.regarder({ debut: 0, fin: 9999, vers: [0, 0] }),
      ])}
    </>
  );
};

/** c : l'ouvrier fier, mains sur les hanches, en plan rapproché ; Mondo curieux, la lune au menton. */
const SceneC: React.FC = () => {
  const lacet = lacetFace(ESSAI.ol ?? -20);
  const at = pt(ESSAI.oa ?? 0.36, 0.2);
  return (
    <>
      {/* « leve » repoussé : il garde la tête droite et nous regarde, au lieu de lever les yeux vers le chantier */}
      <Humain
        f={ESSAI.fo ?? 40}
        action="mainsHanches"
        cles={{ lache: 3, hanches: 14, leve: 100000 }}
        tenue="ouvrier"
        graine="hemi"
        physique={['mer', 'ouni', 'hemi', 'ka', 'sen'][ESSAI.op ?? 0]}
        at={at}
        yaw={lacet}
        expr="fier"
        bouche="sourire"
        regard={[ESSAI.rx ?? 0.22, 0]}
      />
      {/* lampe d'appoint chaude près de la caméra : la peau brune ne tombe pas au noir (conseil de la notice ouvrier) */}
      <pointLight position={pt(0.9, -2.2, 1.7)} color="#ffe0b4" intensity={ESSAI.lampe ?? 6} distance={9} decay={1.3} />
      <Attente
        blocs={[
          { a: 3.4, b: 9.5, lacet: lacet + 14, cellule: [3, 0, 1] },
          { a: 4.9, b: 10.6, lacet: lacet - 9, variante: 'moyen', cellule: [5, 0, 2] },
        ]}
      />
      <EclatsAuSol graine={17} n={10} />
      {mondo({ x: ESSAI.mx ?? 240, y: ESSAI.my ?? 1150, largeur: ESSAI.ml ?? 270, distance: 3.2 }, 'curieux', [G.menton({ debut: 20, fin: 9999 })])}
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const PyramideMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  return (
    <AbsoluteFill style={{ background: '#1257d2' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK_AFFICHE} shadowSize={13} shadowCenter={pt(0, 2.5)} frame={0}>
        <Fond />
        {VARIANTE === 'a' ? <SceneA /> : VARIANTE === 'b' ? <SceneB /> : <SceneC />}
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Titre lignes={CFG.titre} haut={CFG.titreHaut} x={CFG.titreX} />
          <Pastille />
          {/* image 60 du filigrane : Mondo a les yeux ouverts */}
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
