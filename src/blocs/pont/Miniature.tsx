import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Box, Joint } from '../kit/rig';
import { Filigrane } from '../marque';
import { Humain } from '../persos/Humain';
import { cadrer, PontLondres } from './chapitres/c1/commun';
import { Arizona, REPERES_ARIZONA as RA } from './decors/Arizona';
import { Tampon, matiereArizona } from './decors/arizona/mailleur';
import { buisson, caillou, saguaro } from './decors/arizona/vegetal';
import { BusRouge, Londres, REPERES_LONDRES as RL } from './decors/Londres';
import { PileBlocs, Pont } from './decors/Pont';
import { COULEURS, Lettres, PastilleSerie, SERIE_CHANTIERS, coinsPixel, largeurLettres } from './habillage/index';
import { Pancarte } from './objets/index';

// MINIATURE (couverture) de la vidéo 5 « le pont de Londres déménagé dans le désert » : image fixe 1080 × 1920,
// composition PontMiniature. Ce n'est pas une image de la vidéo : c'est une AFFICHE composée avec les briques (Arizona
// ou Londres, Pont, Humain « acheteur », Pancarte, PileBlocs) et le lettrage de la chaîne.
//
// L'idée en une image : le pont de Londres VENDU. L'acheteur en gros plan (chapeau de cow-boy, sourire carnassier, il se
// frotte les mains), filmé d'un peu en dessous pour que le bord du chapeau ne cache pas le visage ; la pancarte rouge
// « VENDU » plantée à côté de lui ; derrière, le pont de granit en enfilade.
// Deux décors (prop d'entrée `decor`) :
//   - 'arizona' (retenu, défaut) : le contraste absurde, le pont posé sur le sable rouge, saguaro, ciel bleu franc ;
//   - 'londres' : sur le pont, dans la brume, bus rouge et tour d'horloge.
//
// Props d'ENTRÉE (--props) : `decor`, `guides` (true = carré central et zones sûres), `nu` (true = sans texte), `essai`
// (nombres : remplace un réglage du décor).
//
// Rendre :
//   npx remotion still src/index.ts PontMiniature out/blocs/pont/miniature/miniature.png --frame=0 --gl=angle --log=error
//
// Règles de la couverture : l'essentiel (visage, pancarte, titre) dans le carré central y 420 → 1500 ; rien d'important
// dans les 120 px du haut ni dans les 350 px du bas ; couleurs franches, lisible à 200 px de large.

const W = 1080;
const H = 1920;

type Decor = 'arizona' | 'londres';
type Entree = { decor?: Decor; guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;
const DECOR: Decor = ENTREE.decor ?? 'arizona';

const rad = (d: number) => (d * Math.PI) / 180;

const BASE_ARIZONA = {
  /** l'acheteur : place au sol, lacet du corps, rotation de la tête vers la caméra, image de l'action */
  ax: 31, az: 25.1, lacet: 53, tourne: 10, fAction: 22,
  /** caméra : pixel du milieu du visage, cap (0 = nord, 90 = est), plongée (< 0 = contre-plongée), distance, champ, flou */
  vx: 360, vy: 1160, cap: -65, plongee: -13.9, distance: 4.2, fov: 50, flou: 0.2,
  /** pancarte : pixel (x) du pied, profondeur, échelle, rallonge du piquet, lacet ajouté (0 = face caméra), penchée */
  px: 872, pprof: 6.5, pech: 1.05, prall: 1.27, placet: -8, ppenche: 4,
  /** saguaro : pixel (x), profondeur, hauteur */
  cx: 95, cprof: 11, ch: 4.2,
  /** pile de blocs numérotés du premier plan : pixel (x), profondeur, lacet */
  bx: 905, bprof: 6.2, blacet: 45,
  /** lumière : exposition (× celle du look), lampe d'appoint sur le visage */
  expo: 0.94, lampe: 0.2,
};
const BASE_LONDRES = {
  ax: -8.88, az: 1.51, lacet: -60, tourne: -28, fAction: 22,
  vx: 380, vy: 1085, cap: 93, plongee: -7, distance: 3.5, fov: 56, flou: 0.6,
  px: 0, pprof: 0, pech: 0.72, prall: 0.3, placet: 0, ppenche: -4,
  cx: 0, cprof: 0, ch: 0,
  bx: 0, bprof: 0, blacet: 0,
  expo: 1.12, lampe: 1.0,
};
type Reglages = typeof BASE_ARIZONA;
const CFG: Reglages = { ...(DECOR === 'arizona' ? BASE_ARIZONA : BASE_LONDRES), ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

// ---------------------------------------------------------------------------------------------
// La caméra et le héros
// ---------------------------------------------------------------------------------------------

const Y_SOL = DECOR === 'arizona' ? RA.hauteurSol(CFG.ax, CFG.az) : RL.yChaussee;
const ACHETEUR: V3 = [CFG.ax, Y_SOL, CFG.az];
/** milieu du visage (l'humain mesure 1,9) */
const VISAGE: V3 = [ACHETEUR[0], Y_SOL + 1.55, ACHETEUR[2]];
const CAM: Cam = cadrer(VISAGE, [CFG.vx, CFG.vy], CFG.cap, CFG.plongee, CFG.distance, CFG.fov, CFG.flou);

/** Point du plan horizontal y = `ySol` vu au pixel x de l'écran, à la profondeur `prof` (le long de l'axe de la caméra). */
function solEcran(cam: Cam, x: number, prof: number, ySol = Y_SOL): V3 {
  const f: V3 = [cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]];
  const lf = Math.hypot(...f);
  const F: V3 = [f[0] / lf, f[1] / lf, f[2] / lf];
  const ld = Math.hypot(F[0], F[2]);
  const D: V3 = [-F[2] / ld, 0, F[0] / ld];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((cam.fov * Math.PI) / 360);
  const nx = ((x - W / 2) / (H / 2)) * tv;
  const ny = ((ySol - cam.pos[1]) / prof - F[1]) / U[1];
  return [cam.pos[0] + prof * (F[0] + nx * D[0] + ny * U[0]), ySol, cam.pos[2] + prof * (F[2] + nx * D[2] + ny * U[2])];
}

/** Point à `d` unités de `p` en direction de la caméra (à plat), remonté de `h` : la place d'une lampe d'appoint. */
function versCamera(p: V3, d: number, h: number): V3 {
  const dx = CAM.pos[0] - p[0], dz = CAM.pos[2] - p[2];
  const l = Math.hypot(dx, dz) || 1;
  return [p[0] + (dx / l) * d, p[1] + h, p[2] + (dz / l) * d];
}
/** lacet (degrés) d'un objet posé en `p` dont la face +Z regarde la caméra */
const faceCamera = (p: V3) => (Math.atan2(CAM.pos[0] - p[0], CAM.pos[2] - p[2]) * 180) / Math.PI;

// ---------------------------------------------------------------------------------------------
// La pancarte « VENDU » (celle de S01 : un piquet rallongé sous la Pancarte de la brique « objets »)
// ---------------------------------------------------------------------------------------------

const BOIS = '#8a6a48';
const PancarteVendu: React.FC<{ at: V3; lacet: number; echelle: number; rallonge: number; penche: number }> = ({ at, lacet, echelle, rallonge, penche }) => (
  <Joint at={at} rot={[0, lacet, 0]}>
    <Joint rot={[0, 0, penche]}>
      <Box size={[0.11 * echelle, rallonge + 0.2, 0.09 * echelle]} at={[0, rallonge / 2 - 0.08, -0.02 * echelle]} color={BOIS} />
      <Pancarte position={[0, rallonge, 0]} style="vendu" echelle={echelle} f={0} />
    </Joint>
  </Joint>
);

// ---------------------------------------------------------------------------------------------
// Décor « arizona » : le pont posé sur le sable rouge
// ---------------------------------------------------------------------------------------------

const PIED_PANCARTE: V3 = DECOR === 'arizona' ? solEcran(CAM, CFG.px, CFG.pprof) : [-9, RL.parapet.y - 0.08, RL.parapet.zSud];
const PIED_CACTUS: V3 = solEcran(CAM, CFG.cx, CFG.cprof);
const PIED_BLOCS: V3 = solEcran(CAM, CFG.bx, CFG.bprof);

let geoPremierPlan: THREE.BufferGeometry | null = null;
/** le saguaro de droite, des cailloux et des touffes sèches au pied du cadre (un seul maillage, construit une fois) */
function premierPlan(): THREE.BufferGeometry {
  if (geoPremierPlan) return geoPremierPlan;
  const t = new Tampon();
  saguaro(t, PIED_CACTUS[0], Y_SOL, PIED_CACTUS[2], CFG.ch, 41);
  const semis: [number, number, number, number, 'b' | 'c'][] = [
    [640, 4.6, 29, 0.6, 'b'],
    [1010, 7.5, 35, 0.7, 'b'],
    [760, 5.2, 23, 0.55, 'c'],
    [1040, 4.4, 27, 0.6, 'c'],
    [70, 6.0, 31, 0.7, 'b'],
  ];
  for (const [x, prof, g, ech, sorte] of semis) {
    const p = solEcran(CAM, x, prof);
    if (sorte === 'b') buisson(t, p[0], Y_SOL, p[2], g, ech);
    else caillou(t, p[0], Y_SOL, p[2], g, ech);
  }
  geoPremierPlan = t.geometrie();
  return geoPremierPlan;
}

const SceneArizona: React.FC = () => (
  <>
    <Arizona f={0} lezard={false} />
    <Pont progres={1} maree={0.2} />
    <mesh geometry={premierPlan()} material={matiereArizona()} castShadow receiveShadow />
    <PileBlocs position={PIED_BLOCS} colonnes={2} rangs={1} etages={2} premier={4200} inegal={0.8} lacet={CFG.blacet} graine={3} />
  </>
);

// ---------------------------------------------------------------------------------------------
// Décor « londres » : sur le pont, dans la brume, le bus rouge et la tour d'horloge
// ---------------------------------------------------------------------------------------------

const SceneLondres: React.FC = () => (
  <>
    <Londres f={60} />
    <PontLondres f={60} sansLampadaire={[[-4.5, 1]]} />
    <BusRouge at={[-1.6, RL.bus.y, RL.bus.zVersEst]} lacet={RL.bus.lacetVersEst} avance={3} f={20} regard={[0.3, 0]} />
  </>
);

// ---------------------------------------------------------------------------------------------
// La lumière
// ---------------------------------------------------------------------------------------------

const LOOK0: Look = DECOR === 'arizona' ? RA.look('jour', CAM) : RL.look(CAM);
const LOOK: Look = { ...LOOK0, exposure: LOOK0.exposure * CFG.expo, vignette: 0.25, saturation: LOOK0.saturation + 0.08 };
const OMBRES: { shadowSize: number; shadowCenter: V3 } =
  DECOR === 'arizona' ? { shadowSize: 30, shadowCenter: [ACHETEUR[0] - 5, 0, ACHETEUR[2] - 4] } : { shadowSize: 11, shadowCenter: [-7.5, 6, 1] };

// ---------------------------------------------------------------------------------------------
// Le titre (lettrage de la chaîne, celui du hook : « LE PONT » en jaune)
// ---------------------------------------------------------------------------------------------

const Ecrit: React.FC<{ texte: string; px: number; couleur: string }> = ({ texte, px, couleur }) => {
  const contour = Math.max(4, Math.round(px * 0.5));
  return <Lettres texte={texte} px={px} couleur={couleur} contour={contour} couleurContour={COULEURS.encre} relief={Math.round(px * 0.75)} couleurRelief={COULEURS.relief} reflet />;
};

/** Le titre exact de la couverture. */
export const TITRE_MINIATURE = ['IL A ACHETÉ', 'LE PONT', 'DE LONDRES'] as const;
const TITRE_HAUT = 458;
const TITRE_X = 540;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 11, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 20, couleur: COULEURS.jaune, rot: 1 },
  { texte: TITRE_MINIATURE[2], px: 12.5, couleur: COULEURS.blanc, rot: -1.5 },
];
/** largeur (px écran) de la plus longue ligne du titre, lettres seules */
export const LARGEUR_TITRE = Math.max(...LIGNES.map((l) => largeurLettres(l.texte, l.px)));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: TITRE_X - W / 2, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 0.75),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(8,18,40,0.55)) drop-shadow(0 0 ${c * 6}px rgba(8,18,40,0.35))`,
          }}
        >
          <Ecrit texte={l.texte} px={l.px} couleur={l.couleur} />
        </div>
      );
    })}
  </div>
);

/** voile sombre sous le titre : il reste lisible sur le ciel clair comme sur le granit */
const Assise: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 170, width: W, height: 640, background: 'linear-gradient(180deg, rgba(10,24,60,0) 0%, rgba(10,24,60,0.34) 34%, rgba(10,24,60,0.34) 66%, rgba(10,24,60,0) 100%)', clipPath: coinsPixel(0) }} />
);

/** Repères de contrôle : carré central (ce que garde une grille de profil), 120 px du haut, 350 px du bas. */
const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 120, background: 'rgba(255,0,0,0.22)' }} />
    <div style={{ position: 'absolute', left: 0, top: H - 350, width: 1080, height: 350, background: 'rgba(255,0,0,0.22)' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const PontMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const lacetPancarte = DECOR === 'arizona' ? faceCamera(PIED_PANCARTE) + CFG.placet : -99;
  return (
    <AbsoluteFill style={{ background: DECOR === 'arizona' ? '#bcd8f4' : '#aab4cc' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} {...OMBRES}>
        {DECOR === 'arizona' ? <SceneArizona /> : <SceneLondres />}
        <Humain f={CFG.fAction} action="frotteMains" tenue="acheteur" at={ACHETEUR} yaw={CFG.lacet} tourne={CFG.tourne} expr="carnassier" graine="mac" />
        <PancarteVendu at={PIED_PANCARTE} lacet={lacetPancarte} echelle={CFG.pech} rallonge={CFG.prall} penche={CFG.ppenche} />
        {/* lampe d'appoint côté caméra : le visage sous le chapeau ne tombe pas dans l'ombre */}
        <pointLight position={versCamera(VISAGE, 2.4, -0.5)} color="#fff4e4" intensity={CFG.lampe} distance={7} decay={1.4} />
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <PastilleSerie f={0} {...SERIE_CHANTIERS} range={100000} />
          {/* image 60 du filigrane : Mondo a les yeux ouverts */}
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
