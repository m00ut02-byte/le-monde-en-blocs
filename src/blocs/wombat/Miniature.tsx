import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane, GESTES as G, LUMIERE_MONDO, MondoGuide } from '../marque';
import { Wombat, capVers } from '../persos/Wombat';
import type { WombatProps } from '../persos/Wombat';
import { Touffe, cadrer, crepusculeCubes } from './chapitres/c1/commun';
import { Bush, REPERES_BUSH as RB } from './decors/Bush';
import { COULEURS, Fleche, Lettres, PastilleSerie, SERIE_ANIMAUX, coinsPixel, largeurLettres } from './habillage/index';
import { Cube, PileCubes } from './objets/index';

// MINIATURE (couverture) de la vidéo 4 « le wombat et ses cubes » : image fixe 1080 × 1920, composition WombatMiniature.
// Ce n'est pas une image de la vidéo : c'est une AFFICHE composée avec les briques (Bush, Wombat, Cube, PileCubes,
// Mondo guide) et le lettrage de la chaîne.
//
// Ce qu'elle montre : le wombat de trois quarts face, en gros plan, la tête tournée vers nous (action `camera` : grands
// yeux noirs, oreilles dressées, l'air de rien ; image 9 de l'action : tête de face, yeux grands ouverts) ; au premier plan à droite, une PILE de trois cubes bruns
// bien nets, TRICHÉS en taille (0,31 de côté au lieu de 0,15 : on doit lire « des cubes » en vignette) ; la caméra regarde
// l'OUEST, vers le couchant : ciel doré, cubes à contre-jour donc chocolat (pas orange), lampes d'appoint côté caméra. Titre « IL FAIT / DES CUBES ? »,
// une flèche jaune vers la pile, Mondo étonné dans le carré central, pastille de série et filigrane à leurs places.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central et zones sûres), `nu` (true = sans texte), `mondo` (false =
// sans Mondo), `essai` (nombres : remplace un réglage de CFG).
//
// Rendre :
//   npx remotion still src/index.ts WombatMiniature out/blocs/wombat/publication/miniature.png --frame=0 --gl=angle --log=error
//
// Règles de la couverture : l'essentiel (visage du wombat, cubes, titre) dans le carré central y 420 → 1500 ; rien
// d'important dans les 350 px du bas ni dans les 140 px de droite ; couleurs franches, lisible à 200 px de large.

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; mondo?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** le wombat : pixel où tombe le milieu de son corps, lacet (0 = face au sud), image de l'action `camera` */
  ax: 1.5, az: 2.2,
  wx: 395, wy: 1190, lacet: 46, fWombat: 9,
  /** caméra : cap (degrés, > 0 = elle regarde vers l'est), plongée, distance au wombat, champ, flou */
  cap: -80, plongee: 0.5, distance: 5.15, fov: 30, flou: 0.5,
  /** la pile du premier plan : pixel (x) de son pied, profondeur (unités : elle fixe sa taille), côté d'un cube, lacet, nombre de cubes */
  px: 800, pprof: 5.0, cote: 0.31, placet: 58, n: 3,
  /** titre : haut du bloc (px), centre (px), tailles de pixel des deux lignes */
  titreHaut: 446, titreX: 520, px1: 16, px2: 12.5,
  /** flèche : départ et arrivée (px) */
  fx0: 915, fy0: 845, fx1: 842, fy1: 1052,
  /** Mondo : place à l'écran et largeur (px) */
  mx: 150, my: 822, ml: 185,
  /** lumière : exposition, lampe d'appoint sur le visage et sur la pile */
  expo: 1.0, lampe: 0.7, lampeCubes: 0.6,
};
const CFG: typeof BASE = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<typeof BASE>) };

// ---------------------------------------------------------------------------------------------
// La caméra et le héros
// ---------------------------------------------------------------------------------------------

/** sur le sentier, à l'est de la pierre plate : la caméra regarde l'ouest (le couchant), la pierre et sa rangée restent au fond */
const WOMBAT_AT: V3 = [CFG.ax, 0, CFG.az];
const CORPS: V3 = [WOMBAT_AT[0], 0.38, WOMBAT_AT[2]];
const CAM: Cam = cadrer(CORPS, [CFG.wx, CFG.wy], CFG.cap, CFG.plongee, CFG.distance, CFG.fov, CFG.flou);

const BASE_WOMBAT: WombatProps = { f: CFG.fWombat, at: WOMBAT_AT, yaw: CFG.lacet, graine: 'vedette', cubeSur: RB.vedette.yDessus, cote: 1 };
const WOMBAT: WombatProps = { ...BASE_WOMBAT, action: 'camera', cap: capVers(BASE_WOMBAT, CAM.pos) };

/** Point du SOL (y = 0) vu au pixel (x, y) de l'écran ; si `prof` est donné, y est ignoré : le point du sol à cette profondeur. */
function solEcran(cam: Cam, x: number, y: number, prof?: number): V3 {
  const f: V3 = [cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]];
  const lf = Math.hypot(...f);
  const F: V3 = [f[0] / lf, f[1] / lf, f[2] / lf];
  const ld = Math.hypot(F[0], F[2]);
  const D: V3 = [-F[2] / ld, 0, F[0] / ld];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((cam.fov * Math.PI) / 360);
  const nx = ((x - W / 2) / (H / 2)) * tv;
  const ny = prof === undefined ? ((H / 2 - y) / (H / 2)) * tv : (-cam.pos[1] / prof - F[1]) / U[1];
  const r: V3 = [F[0] + nx * D[0] + ny * U[0], F[1] + nx * D[1] + ny * U[1], F[2] + nx * D[2] + ny * U[2]];
  const t = -cam.pos[1] / r[1];
  return [cam.pos[0] + r[0] * t, 0, cam.pos[2] + r[2] * t];
}

/** Point à `d` unités de `p` en direction de la caméra (à plat), remonté de `h` : la place d'une lampe d'appoint. */
function versCamera(p: V3, d: number, h: number): V3 {
  const dx = CAM.pos[0] - p[0], dz = CAM.pos[2] - p[2];
  const l = Math.hypot(dx, dz) || 1;
  return [p[0] + (dx / l) * d, p[1] + h, p[2] + (dz / l) * d];
}

/** Le pied de la pile : sur le sol, à la profondeur voulue. */
const PILE_AT: V3 = solEcran(CAM, CFG.px, 0, CFG.pprof);
/** les petits vrais cubes de la rangée, sur la pierre plate derrière lui */
const RANGEE = RB.vedette.rangee;
const LACETS_RANGEE = [9, -7, 5, -11];
const GRAINES_RANGEE = [3, 0, 5, 2];
/** centre de la pile (pour la lampe et le regard de Mondo) */
const PILE_CENTRE: V3 = [PILE_AT[0], CFG.cote, PILE_AT[2]];

// ---------------------------------------------------------------------------------------------
// La lumière : le crépuscule doré du bush, cubes chocolat, un peu plus lumineux pour une vignette
// ---------------------------------------------------------------------------------------------

const LOOK0 = crepusculeCubes(RB.look('crepuscule', CAM));
const LOOK: Look = { ...LOOK0, zenith: '#eba24c', horizon: '#ffdc8c', fog: '#f7c880', exposure: LOOK0.exposure * CFG.expo, bloom: 0.32, vignette: 0.28 };

// ---------------------------------------------------------------------------------------------
// Le titre (lettrage de la chaîne : contour sombre épais, extrusion « en blocs »)
// ---------------------------------------------------------------------------------------------

const Ecrit: React.FC<{ texte: string; px: number; couleur: string }> = ({ texte, px, couleur }) => {
  const contour = Math.max(4, Math.round(px * 0.5));
  return <Lettres texte={texte} px={px} couleur={couleur} contour={contour} couleurContour={COULEURS.encre} relief={Math.round(px * 0.75)} couleurRelief={COULEURS.relief} reflet />;
};

/** Le titre exact de la couverture. */
export const TITRE_MINIATURE = ['IL FAIT', 'DES CUBES ?'] as const;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: CFG.px1, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: CFG.px2, couleur: COULEURS.jaune, rot: 1 },
];
/** largeur (px écran) de la plus longue ligne du titre, lettres seules */
export const LARGEUR_TITRE = Math.max(...LIGNES.map((l) => largeurLettres(l.texte, l.px)));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: CFG.titreX - W / 2, width: W, top: CFG.titreHaut, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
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
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(30,12,4,0.55)) drop-shadow(0 0 ${c * 6}px rgba(30,12,4,0.35))`,
          }}
        >
          <Ecrit texte={l.texte} px={l.px} couleur={l.couleur} />
        </div>
      );
    })}
  </div>
);

/** plaque sombre translucide sous le titre : il reste lisible sur le ciel doré comme sur les arbres */
const Assise: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, top: CFG.titreHaut - 150, width: W, height: 560, background: 'linear-gradient(180deg, rgba(40,16,6,0) 0%, rgba(60,24,6,0.3) 36%, rgba(60,24,6,0.3) 68%, rgba(40,16,6,0) 100%)', clipPath: coinsPixel(0) }} />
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

export const WombatMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const avecMondo = ENTREE.mondo ?? true;
  const tete: V3 = [WOMBAT_AT[0], 0.6, WOMBAT_AT[2]];
  return (
    <AbsoluteFill style={{ background: '#f2b45c' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} {...RB.ombres(CAM)}>
        <Bush lumiere="crepuscule" />
        {/* la vraie petite rangée, sur la pierre plate derrière lui */}
        {RANGEE.map((p, i) => (
          <Cube key={i} position={p} lacet={LACETS_RANGEE[i]} graine={GRAINES_RANGEE[i]} />
        ))}
        <Wombat {...WOMBAT} />
        {/* lampe d'appoint chaude côté caméra : le visage et la pile ne tombent pas dans l'ombre du soleil rasant */}
        <pointLight position={versCamera(tete, 2.2, 0.5)} color="#fff0dc" intensity={CFG.lampe} distance={6} decay={1.4} />
        <pointLight position={versCamera(PILE_CENTRE, 1.4, 0.6)} color="#ffffff" intensity={CFG.lampeCubes} distance={4} decay={1.4} />
        {/* LA pile : trichée en taille, au premier plan à droite */}
        <PileCubes position={PILE_AT} lacet={CFG.placet} n={CFG.n} disposition="pile" cote={CFG.cote} graine={2} />
        {/* un peu d'herbe sèche au pied, sur les bords */}
        <Touffe f={12} at={solEcran(CAM, 90, 1560)} h={0.2} n={12} graine={1} />
        <Touffe f={12} at={solEcran(CAM, 1010, 1640)} h={0.16} n={10} graine={4} />
        <Touffe f={12} at={solEcran(CAM, 470, 1640)} h={0.13} n={9} graine={6} />
        {avecMondo ? (
          <MondoGuide
            f={60}
            cam={CAM}
            ecran={{ x: CFG.mx, y: CFG.my, largeur: CFG.ml }}
            retard={0}
            verve={0}
            lumiere={LUMIERE_MONDO.soir}
            expression="surpris"
            gestes={[G.regarder({ debut: 0, fin: 9999, vers: PILE_CENTRE })]}
            graine="affiche"
            ombre={false}
          />
        ) : null}
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <Fleche f={60} de={{ x: CFG.fx0, y: CFG.fy0 }} vers={{ x: CFG.fx1, y: CFG.fy1 }} debut={0} epaisseur={22} />
          <PastilleSerie f={0} {...SERIE_ANIMAUX} range={100000} />
          {/* image 60 du filigrane : Mondo a les yeux ouverts */}
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
