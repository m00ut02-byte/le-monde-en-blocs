import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam } from '../kit/camera';
import { Filigrane, GESTES as G, LUMIERE_MONDO, MondoGuide } from '../marque';
import { Humain } from '../persos/Humain';
import { ForetCretace, REPERES_FORET } from './decors/index';
import { Trex } from './persos/index';
import { Brochettes, Feu } from './objets/index';
import { FEU } from './chapitres/c4/commun';
import { S12_AILLEURS, S12_CAMP } from './chapitres/c4/S12';
import { SHOTS } from './timing';
import { HookMaison, PastilleSerie, SERIE_ET_SI, largeursHookMaison } from './habillage/index';
import type { LigneHookMaison } from './habillage/index';

// MINIATURE (couverture) de la vidéo 16 « Et si tu étais téléporté chez les dinosaures ? » : image fixe 1080 × 1920,
// composition DinosMiniature. Image TRICHE composée (pas une image de la vidéo) : le voyageur au premier plan, ébahi,
// face au spectateur ; derrière lui, énorme, le T-rex dressé qui penche la tête vers lui (trois quarts, cadrage reculé) ;
// forêt du Crétacé, feu ; Mondo petit, yeux serrés. Titre « SURVIVRE / CHEZ LES DINOS ? », pastille ET SI… ?
// Props d'ENTRÉE (--props) : `guides` (carré central), `nu` (sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts DinosMiniature out/blocs/dinos/publication/miniature.png --gl=angle --concurrency=1

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

// Base RECOPIÉE de la dernière image du plan S12 (chapitre C4) : caméra CAM_B1, T-rex à TREX / YAW_TREX en fin de seDresse.
const DRESSE = Math.round((S12_AILLEURS + 2 - S12_CAMP) / 0.85);
const BASE = {
  /** caméra (= CAM_B1 de S12) */
  cx: 1.9, cy: 1.4, cz: 10.3, tx: -0.5, ty: 1.8, tz: -2.5, fov: 47,
  /** T-rex (= S12) : pied, lacet, image locale de seDresse (dernière image du plan) */
  rx: 0.8, rz: -6.8, ryaw: -24, rf: SHOTS.S12.to - S12_CAMP,
  /** voyageur : debout, un peu plus près de la caméra que son siège de S12 ([-1, 0, 0,5]) pour être plus grand */
  vx: -0.6, vz: 2.6, vyaw: 16, vf: 70,
  /** Mondo : accroche écran (px), largeur */
  mx: 610, my: 1150, ml: 165,
  /** haut du titre (px) */
  th: 1250,
  expo: 1,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [CFG.cx, CFG.cy, CFG.cz], target: [CFG.tx, CFG.ty, CFG.tz], fov: CFG.fov };
const LOOK_BASE = REPERES_FORET.look('jour', CAM);
const LOOK: Look = { ...LOOK_BASE, exposure: LOOK_BASE.exposure * CFG.expo, contrast: LOOK_BASE.contrast + 0.06, saturation: LOOK_BASE.saturation + 0.08, vignette: 0.4 };
const OMBRES = REPERES_FORET.ombres(CAM);

// ---------------------------------------------------------------------------------------------
// Titre : « SURVIVRE » / « CHEZ LES DINOS ? »
// ---------------------------------------------------------------------------------------------
const LARGEUR_MAX = 930;
const tenir = (l: LigneHookMaison): LigneHookMaison => {
  const w = largeursHookMaison([l])[0];
  if (w <= LARGEUR_MAX) return l;
  const k = LARGEUR_MAX / w;
  return { ...l, px: Math.floor(l.px * k), mots: l.mots.map((m) => (m.px ? { ...m, px: Math.floor(m.px * k) } : m)) };
};
export const TITRE_MINIATURE: LigneHookMaison[] = [
  { mots: [{ texte: 'SURVIVRE', cle: true }], px: 18, rot: -2 },
  { mots: [{ texte: 'CHEZ', px: 12 }, { texte: 'LES', px: 12 }, { texte: 'DINOS', cle: true }, { texte: '?' }], px: 15, rot: 1.5 },
].map(tenir);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
    <div style={{ position: 'absolute', left: 0, top: 1620, width: 1080, height: 300, background: 'rgba(255,43,214,0.25)' }} />
  </AbsoluteFill>
);

export const DinosMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  return (
    <AbsoluteFill style={{ background: LOOK.horizon }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={60} {...OMBRES}>
        <ForetCretace look="jour" f={60} />
        <Trex f={CFG.rf} action="seDresse" duree={DRESSE} at={[CFG.rx, 0, CFG.rz]} yaw={CFG.ryaw} />
        <Feu f={60} at={FEU} flammes={0.6} fumee={0.6} />
        <Brochettes f={60} at={FEU} cuisson={1} />
        <Humain f={CFG.vf} action="arrivee" tenue="voyageur" at={[CFG.vx, 0, CFG.vz]} yaw={CFG.vyaw} graine="zoe" expr="surpris" bouche="O" />
        <MondoGuide
          f={40}
          cam={CAM}
          ecran={{ x: CFG.mx, y: CFG.my, largeur: CFG.ml, distance: 5 }}
          retard={0}
          verve={0}
          ombre={false}
          lumiere={LUMIERE_MONDO.desert}
          expression="choque"
          graine="affiche"
          gestes={[G.exprimer({ debut: 0, fin: 1000, expression: 'choque', paupiere: 2 })]}
        />
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <HookMaison f={40} lignes={TITRE_MINIATURE} sortie={100000} coupe={100000} haut={CFG.th} cx={540} />
          <PastilleSerie f={0} {...SERIE_ET_SI} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
