import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Joint } from '../kit/rig';
import { Castor } from '../castor/Castor';
import { Filigrane, ancreEcran } from '../marque';
import { CASTOR_CAISSE, cadrer } from './chapitres/c1/commun';
import { CielNuages, REPERES_CIEL as RK } from './decors/Ciel';
import { COULEURS, Lettres, PastilleSerie, SERIE_ANIMAUX, TEXTES, TamponEncre, coinsPixel, largeurLettres } from './habillage/index';
import { Avion, CAISSE, Caisse, Fil, ParachuteLoin, TOILE, Toile, attachesCaisse, attachesToile } from './objets';
import { plus, tourne } from './objets/outils';

// MINIATURE (couverture) de la vidéo 3 « les castors parachutés » : image fixe 1080 × 1920, composition ParachuteMiniature.
// Ce n'est pas une image de la vidéo : c'est une AFFICHE composée avec les briques (Caisse, Toile, Castor, Avion,
// CielNuages) et le lettrage de la chaîne.
//
// Ce qu'elle montre : le castor aux yeux ronds (action `caisseVent`, réglages CASTOR_CAISSE du plan S01) dans sa caisse
// de bois, de face, en gros plan ; au-dessus, le DÔME entier de son parachute blanc sur un ciel bleu soutenu ; à
// l'arrière-plan deux autres parachutes et le bimoteur ; en bas les sommets. Titre « DES CASTORS / EN PARACHUTE »,
// tampon « 1948 », pastille de série et filigrane de la chaîne à leurs places habituelles.
//
// Le parachute du héros est TRICHÉ (c'est une affiche) : la vraie brique CaisseParachute, à cette taille de caisse,
// porte sa toile (4 largeurs de caisse) très au-dessus du cadre. Ici la caisse est à l'origine, et la toile est une
// `Toile` posée loin DERRIÈRE et au-dessus, à l'endroit de l'écran où on la veut ; son diamètre est calculé pour la
// largeur voulue à l'image. Les suspentes rejoignent un anneau placé juste au-dessus de la caisse.
//
// Props d'ENTRÉE (--props) : `variante` ('a' défaut, 'b' : cadrage plus large, le dôme entier dans le carré central),
// `guides` (true = carré central et zones sûres), `nu` (true = sans texte), `essai` (nombres : remplace un réglage de CONFIGS).
//
// Rendre :
//   npx remotion still src/index.ts ParachuteMiniature out/blocs/parachute/publication/miniature.png --frame=0 --gl=angle --log=error
//
// Règles de la couverture : l'essentiel (visage du castor, titre) dans le carré central y 420 → 1500 ; rien d'important
// dans les 350 px du bas ni dans les 140 px de droite ; couleurs franches, lisible à 200 px de large.

const W = 1080;
const H = 1920;

export type VarianteMiniature = 'a' | 'b';
type Entree = { variante?: VarianteMiniature; guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;
const VARIANTE: VarianteMiniature = ENTREE.variante === 'b' ? 'b' : 'a';

type Config = {
  /** la caisse : pixel où tombe son centre, largeur voulue à l'écran (px) */
  cx: number;
  cy: number;
  largeurCaisse: number;
  /** caméra : cap (degrés, < 0 = elle est à droite de l'axe et voit le flanc droit), plongée (< 0 = contre-plongée), champ */
  cap: number;
  plongee: number;
  fov: number;
  /** la caisse penche (roulis, degrés) et pivote (lacet) */
  roulis: number;
  lacet: number;
  /** l'anneau des suspentes : hauteur au-dessus du couvercle */
  anneau: number;
  /** la toile : pixel du centre de son bord, largeur à l'écran (px), profondeur (unités), bascule vers nous et roulis (degrés) */
  tx: number;
  ty: number;
  largeurToile: number;
  profToile: number;
  bascule: number;
  roulisToile: number;
  /** ciel : hauteur de la caméra au-dessus de la vallée (plus bas = les sommets montent), nuages déjà défilés */
  altitude: number;
  descente: number;
  /** titre : haut du bloc (px), tailles de pixel des deux lignes */
  titreHaut: number;
  px1: number;
  px2: number;
  /** tampon « 1948 » : centre (px), pixel de lettre, inclinaison */
  tamponX: number;
  tamponY: number;
  tamponPx: number;
  tamponRot: number;
  /** image de l'action du castor (boucle de 64 : yeux ronds hors de 30 → 56) */
  fCastor: number;
  /** arrière-plan : les deux autres parachutes (pixel du dessous de la caisse, profondeur) et le bimoteur (pixel, profondeur, échelle) */
  p1x: number;
  p1y: number;
  p1p: number;
  p2x: number;
  p2y: number;
  p2p: number;
  ax: number;
  ay: number;
  ap: number;
  aech: number;
};

const CONFIGS: Record<VarianteMiniature, Config> = {
  a: {
    cx: 530, cy: 1150, largeurCaisse: 640, cap: -12, plongee: -7, fov: 40, roulis: -5, lacet: 0, anneau: 0.36,
    tx: 520, ty: 478, largeurToile: 710, profToile: 11, bascule: 34, roulisToile: -4,
    altitude: 300, descente: 60,
    titreHaut: 1262, px1: 13, px2: 12,
    tamponX: 852, tamponY: 772, tamponPx: 10, tamponRot: 8,
    fCastor: 10,
    p1x: 112, p1y: 830, p1p: 84, p2x: 985, p2y: 1150, p2p: 120, ax: 938, ay: 604, ap: 120, aech: 1.3,
  },
  b: {
    cx: 530, cy: 1185, largeurCaisse: 500, cap: -12, plongee: -7, fov: 40, roulis: -5, lacet: 0, anneau: 0.36,
    tx: 522, ty: 690, largeurToile: 640, profToile: 11, bascule: 34, roulisToile: -4,
    altitude: 300, descente: 60,
    titreHaut: 1272, px1: 13, px2: 12,
    tamponX: 838, tamponY: 905, tamponPx: 9, tamponRot: 8,
    fCastor: 10,
    p1x: 100, p1y: 1010, p1p: 84, p2x: 990, p2y: 1160, p2p: 120, ax: 820, ay: 318, ap: 100, aech: 1.3,
  },
};
const CFG: Config = { ...CONFIGS[VARIANTE], ...((ENTREE.essai ?? {}) as Partial<Config>) };

// ---------------------------------------------------------------------------------------------
// La caméra et le héros
// ---------------------------------------------------------------------------------------------

/** centre du volume de la caisse (elle est posée à l'origine) */
const CENTRE: V3 = [0, CAISSE.hauteur / 2, 0];
/** focale en px (1920 de haut) → distance qui donne à la caisse la largeur voulue */
const FOCALE = 960 / Math.tan((CFG.fov * Math.PI) / 360);
const DISTANCE = (FOCALE * CAISSE.largeur) / CFG.largeurCaisse;
const CAM: Cam = cadrer(CENTRE, [CFG.cx, CFG.cy], CFG.cap, CFG.plongee, DISTANCE, CFG.fov, 0);

const ROT_CAISSE: V3 = [0, CFG.lacet, CFG.roulis];
const ANNEAU: V3 = tourne([0, CAISSE.hauteur + CFG.anneau, 0], ROT_CAISSE);
const ACCROCHES: V3[] = attachesCaisse().map((v) => tourne(v, ROT_CAISSE));

/** la toile : loin derrière, à l'endroit voulu de l'écran ; diamètre = largeur voulue à cette profondeur */
const ANCRE_TOILE = ancreEcran(CAM, CFG.tx, CFG.ty, CFG.profToile, W, H);
const DIAMETRE = CFG.largeurToile / ANCRE_TOILE.pxParBloc;
const FORME = { gonflement: 1, f: 12, respiration: 1, ondulation: 0.8, graine: 1, diametre: DIAMETRE };
/** elle fait face à la caméra (lacet = cap de la caméra), bascule son sommet vers nous : on voit le DESSUS du dôme, au soleil */
const ROT_TOILE: V3 = [CFG.bascule, -CFG.cap, CFG.roulisToile];
const BORD: V3[] = attachesToile(FORME, TOILE.suspentes).map((v) => plus(ANCRE_TOILE.centre, tourne(v, ROT_TOILE)));

// ---------------------------------------------------------------------------------------------
// L'arrière-plan : deux autres parachutes, le bimoteur
// ---------------------------------------------------------------------------------------------

const auLoin = (x: number, y: number, prof: number): V3 => ancreEcran(CAM, x, y, prof, W, H).centre;
/** réglages d'essai hors configuration (cap et roulis de l'avion, lampe d'appoint) */
const E = ENTREE.essai ?? {};
const AUTRES: { at: V3; balancement: number; graine: number }[] = [
  { at: auLoin(CFG.p1x, CFG.p1y, CFG.p1p), balancement: 9, graine: 4 },
  { at: auLoin(CFG.p2x, CFG.p2y, CFG.p2p), balancement: -7, graine: 9 },
];
const AVION_AT: V3 = auLoin(CFG.ax, CFG.ay, CFG.ap);

// ---------------------------------------------------------------------------------------------
// La lumière : l'heure dorée du plein ciel, zénith bleu soutenu
// ---------------------------------------------------------------------------------------------

const LOOK: Look = {
  ...RK.looks.doree,
  zenith: '#0f4fcf',
  horizon: '#8cc3f6',
  fog: '#bcd3ea',
  sunColor: '#ffe2b8',
  sunIntensity: 3.5,
  hemiIntensity: 0.74,
  exposure: 0.97,
  saturation: RK.looks.doree.saturation + 0.1,
  contrast: RK.looks.doree.contrast + 0.04,
  bloom: 0.3,
  vignette: 0.3,
};

// ---------------------------------------------------------------------------------------------
// Le titre (lettrage de la chaîne : contour sombre épais, extrusion « en blocs »)
// ---------------------------------------------------------------------------------------------

const Ecrit: React.FC<{ texte: string; px: number; couleur: string }> = ({ texte, px, couleur }) => {
  const contour = Math.max(4, Math.round(px * 0.5));
  return <Lettres texte={texte} px={px} couleur={couleur} contour={contour} couleurContour={COULEURS.encre} relief={Math.round(px * 0.75)} couleurRelief={COULEURS.relief} reflet />;
};

const LIGNES = [
  { texte: TEXTES.hook[1], px: CFG.px1, couleur: COULEURS.blanc, rot: -2 },
  { texte: TEXTES.hook[2], px: CFG.px2, couleur: COULEURS.jaune, rot: 1 },
];
/** largeur (px écran) de la plus longue ligne du titre, lettres seules */
export const LARGEUR_TITRE = Math.max(...LIGNES.map((l) => largeurLettres(l.texte, l.px)));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: -42, width: W, top: CFG.titreHaut, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 0.7),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(6,10,30,0.55)) drop-shadow(0 0 ${c * 6}px rgba(6,10,30,0.35))`,
          }}
        >
          <Ecrit texte={l.texte} px={l.px} couleur={l.couleur} />
        </div>
      );
    })}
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
// La composition
// ---------------------------------------------------------------------------------------------

/** plaque sombre translucide sous le titre : il reste lisible sur le bois clair comme sur les sommets */
const Assise: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, top: CFG.titreHaut - 150, width: W, height: 520, background: 'linear-gradient(180deg, rgba(8,14,40,0) 0%, rgba(8,14,40,0.5) 38%, rgba(8,14,40,0.5) 70%, rgba(8,14,40,0) 100%)', clipPath: coinsPixel(0) }} />
);

export const ParachuteMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  return (
    <AbsoluteFill style={{ background: '#0f4fcf' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} shadowSize={5} shadowCenter={[0, 1.2, 0]}>
        <CielNuages descente={CFG.descente} altitude={CFG.altitude} lambeaux={false} />
        {/* le bimoteur et les deux autres parachutes, au loin */}
        <Avion position={AVION_AT} cap={E.acap ?? 118} tangage={4} roulis={E.aroulis ?? 22} f={3} trappe={1} echelle={CFG.aech} />
        {AUTRES.map((o, i) => (
          <ParachuteLoin key={i} position={o.at} balancement={o.balancement} f={20 + i * 7} graine={o.graine} epaisseurSuspentes={0.1} />
        ))}
        {/* le parachute du héros : la toile loin derrière, les suspentes jusqu'à l'anneau */}
        <Joint at={ANCRE_TOILE.centre} rot={ROT_TOILE}>
          <Toile {...FORME} ombre={false} />
        </Joint>
        {BORD.map((b, i) => (
          <Fil key={`s${i}`} a={ANNEAU} b={b} ep={0.045} couleur="#f4efe0" ombre={false} />
        ))}
        {ACCROCHES.map((q, i) => (
          <Fil key={`a${i}`} a={ANNEAU} b={q} ep={0.04} couleur="#8a7d52" />
        ))}
        <Caisse rotation={ROT_CAISSE}>
          {/* lampe d'appoint devant la fenêtre : le visage ne tombe pas dans l'ombre de la caisse */}
          <pointLight position={[0.5, 0.75, 1.9]} color="#fff0d8" intensity={E.lampe ?? 3} distance={5} decay={1.4} />
          <Castor f={CFG.fCastor} action="caisseVent" at={CASTOR_CAISSE.at} taille={CASTOR_CAISSE.taille} bord={CASTOR_CAISSE.bord} graine="heros" />
        </Caisse>
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <TamponEncre f={60} debut={0} x={CFG.tamponX} y={CFG.tamponY} texte={TEXTES.S01.annee} px={CFG.tamponPx} rot={CFG.tamponRot} />
          <PastilleSerie f={0} {...SERIE_ANIMAUX} range={100000} />
          {/* image 60 du filigrane : Mondo a les yeux ouverts */}
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
