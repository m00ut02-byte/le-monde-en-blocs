import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane } from '../marque';
import { Chaloupe, Mer, LOOK_MER_NUIT, PLACES_CHALOUPE, masqueChaloupe, poseChaloupe, pointMonde } from './decors/index';
import type { Place } from './decors/index';
import { FouleChaloupe, Lanterne } from './objets/index';
import { repereHumain } from '../persos/Humain';
import { COULEURS, Lettres, PastilleSerie, SERIE_HISTOIRES_VRAIES, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 11 « la chaloupe du William Brown » : image fixe 1080 × 1920, composition
// ChaloupeMiniature. La chaloupe surchargée de nuit, eau à ras du bord, en plongée 3/4 depuis l'avant : les visages
// inquiets tournés vers nous ; à la poupe, le second lève la lanterne et Holmes (bonnet rouge) se tient debout à côté.
// Titre « QUI DOIT / SAUTER ? ». L'essentiel tient dans le carré central (y 420-1500). Rien de macabre.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts ChaloupeMiniature out/blocs/chaloupe/miniature/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra, dans le REPÈRE DE LA CHALOUPE (x vers la proue) */
  camX: 18.9, camY: 7.3, camZ: 4.1, visX: 0.3, visY: 2.85, visZ: 0.2, fov: 26,
  /** cap de la chaloupe : −90 = poupe vers la lune (−Z) */
  lacet: -90, f: 60, force: 0.45, vague: 0.3,
  /** Holmes debout à la poupe */
  hX: -3.65, hZ: 0.62,
  /** lanterne (repère chaloupe) */
  lInt: 1.4, lPortee: 6, holmesLum: 0.9,
  /** lumière */
  expo: 0.95, rim: 2.5,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const POSE = poseChaloupe({ f: CFG.f, force: CFG.force, charge: 1, lacet: CFG.lacet, suivi: 0.4 });
const CAM: Cam = { pos: pointMonde([CFG.camX, CFG.camY, CFG.camZ], POSE), target: pointMonde([CFG.visX, CFG.visY, CFG.visZ], POSE), fov: CFG.fov, bokeh: 0.5 };
const LOOK: Look = { ...LOOK_MER_NUIT, exposure: (LOOK_MER_NUIT.exposure ?? 1) * CFG.expo, contrast: (LOOK_MER_NUIT.contrast ?? 0) + 0.12, saturation: (LOOK_MER_NUIT.saturation ?? 0) + 0.12, vignette: 0.45 };

// Places : Holmes (1) debout à la poupe face à nous, le second (0) retiré ; les passagers tournés vers la proue (vers
// nous), avec un petit écart de regard chacun.
const VERS_PROUE = Math.PI / 2;
const PLACES: Place[] = PLACES_CHALOUPE.map((p, i) => {
  if (i === 1) return { x: CFG.hX, z: CFG.hZ, y: p.y, yaw: VERS_PROUE, pose: 'debout' };
  if (i === 0) return p;
  return { ...p, yaw: VERS_PROUE + 0.18 * Math.sin(i * 2.1) };
});

// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['QUI DOIT', 'SAUTER ?'];
const TITRE_HAUT = 440;
const LARGEUR_MAX = 980;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 14, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 18, couleur: COULEURS.jaune, rot: 1.5 },
].map((l) => ({ ...l, px: pxQuiTient(l.texte, l.px, LARGEUR_MAX) }));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 0.8),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(4,8,20,0.75)) drop-shadow(0 0 ${c * 6}px rgba(4,8,20,0.55))`,
          }}
        >
          <Lettres texte={l.texte} px={l.px} couleur={l.couleur} contour={c} couleurContour={COULEURS.encre} relief={Math.round(l.px * 0.75)} couleurRelief={COULEURS.relief} reflet />
        </div>
      );
    })}
  </div>
);

/** voile sombre sous le titre */
const Assise: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 160, width: W, height: 600, background: 'linear-gradient(180deg, rgba(4,10,24,0) 0%, rgba(4,10,24,0.5) 30%, rgba(4,10,24,0.45) 70%, rgba(4,10,24,0) 100%)' }} />
);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const ChaloupeMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const centre = pointMonde([0, 0.8, 0], POSE);
  const holmesTete: V3 = [CFG.hX, 2.7, CFG.hZ];
  const s = PLACES_CHALOUPE[0];
  const LANTERNE_POS: V3 = repereHumain('lanterne', { f: CFG.f, action: 'leveLanterne', at: [s.x, s.y, s.z], yaw: (s.yaw * 180) / Math.PI, graine: 'fc0', balaye: 0, taille: 1.02 }) ?? [s.x + 0.3, 2.5, s.z];
  return (
    <AbsoluteFill style={{ background: '#0b1626' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={CFG.f} shadowSize={9} shadowCenter={centre}>
        <Mer f={CFG.f} look="nuit" force={CFG.force} centre={[centre[0], centre[2]]} masques={[masqueChaloupe(0, 0, CFG.lacet)]} />
        <Chaloupe f={CFG.f} force={CFG.force} charge={1} lacet={CFG.lacet} suivi={0.4} lisere={1} vague={CFG.vague}>
          <FouleChaloupe places={PLACES} f={CFG.f} humeur={0.8} roulis={2} action={{ 0: { action: 'lanterne', balaye: 0 }, 8: 'grelotte', 20: 'grelotte', 14: 'serreEnfant' }} />
          <Lanterne f={CFG.f} position={LANTERNE_POS} intensite={CFG.lInt} portee={CFG.lPortee} balance={0.3} />
          {/* la lanterne chauffe aussi Holmes (bonnet rouge lisible) */}
          <pointLight position={[CFG.hX + 0.7, 2.6, CFG.hZ - 0.1]} color="#ffb070" intensity={CFG.holmesLum} distance={2.2} decay={1.5} />
          {/* débouché chaud et doux sur les visages tournés vers nous (lumière de lanterne rebondie) */}
          <pointLight position={[CFG.camX * 0.45, 3.2, CFG.camZ * 0.45]} color="#ffc890" intensity={0.8} distance={14} decay={1.2} />
          {/* contre-jour lunaire derrière Holmes (liseré froid sur la tête et les épaules) */}
          <pointLight position={[holmesTete[0] - 1.6, holmesTete[1] + 0.8, holmesTete[2] - 0.2]} color="#cfdcff" intensity={CFG.rim} distance={5} decay={1.2} />
        </Chaloupe>
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <PastilleSerie f={0} {...SERIE_HISTOIRES_VRAIES} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
