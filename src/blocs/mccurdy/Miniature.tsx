import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane } from '../marque';
import { BrasElmer, Humain, SUSPENDU, priseHumain } from '../persos/Humain';
import type { QuiQuand } from '../persos/Humain';
import { LOOK_TRAIN, REPERES_TRAIN as RT, TrainFantome } from './decors/index';
import { COULEURS, Lettres, PastilleSerie, SERIE_HISTOIRES_VRAIES, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 7 « le mannequin du train fantôme » : image fixe 1080 × 1920, composition
// McCurdyMiniature. Une AFFICHE composée avec les briques (TrainFantome, Elmer fluo, technicien, BrasElmer).
//
// L'idée en une image : le visage orange fluo du « mannequin » (yeux fermés) en très gros dans les néons, et devant,
// le technicien horrifié qui tient le bras qui vient de se détacher (os blanc net). Titre « LE MANNEQUIN / ÉTAIT VRAI ».
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts McCurdyMiniature out/blocs/mccurdy/publication/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra */
  camX: 2.0, camY: 2.15, camZ: 4.0, visX: 2.0, visY: 2.1, visZ: -3.2, fov: 19,
  /** technicien : place, lacet, image du geste figeBras */
  tX: 1.65, tY: 0.4, tZ: -2.5, tLacet: 40, tF: 12,
  /** lumière */
  expo: 0.95, lueur: 0.25,
  /** le bras détaché : décalage du poignet depuis la prise, angle (degrés, Z) : posé en travers, os blanc vers Elmer */
  bX: 0.2, bY: -0.1, bZ: 0.35, bAngle: 70,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [CFG.camX, CFG.camY, CFG.camZ], target: [CFG.visX, CFG.visY, CFG.visZ], fov: CFG.fov };
const LOOK: Look = { ...LOOK_TRAIN, exposure: (LOOK_TRAIN.exposure ?? 1) * CFG.expo, vignette: 0.4, saturation: (LOOK_TRAIN.saturation ?? 0) + 0.12 };

const E: V3 = [RT.potence.piedsElmer[0], SUSPENDU.pieds, RT.potence.piedsElmer[2]];
const qTech: QuiQuand = { f: CFG.tF, action: 'figeBras', at: [CFG.tX, CFG.tY, CFG.tZ], yaw: CFG.tLacet, graine: 'tech76' };

// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['LE MANNEQUIN', 'ÉTAIT VRAI'];
const TITRE_HAUT = 440;
const LARGEUR_MAX = 980;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 12, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 15, couleur: COULEURS.jaune, rot: 1.5 },
].map((l) => ({ ...l, px: pxQuiTient(l.texte, l.px, LARGEUR_MAX) }));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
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
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(10,4,20,0.7)) drop-shadow(0 0 ${c * 6}px rgba(10,4,20,0.5))`,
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
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 160, width: W, height: 560, background: 'linear-gradient(180deg, rgba(12,4,24,0) 0%, rgba(12,4,24,0.55) 30%, rgba(12,4,24,0.5) 70%, rgba(12,4,24,0) 100%)' }} />
);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const McCurdyMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const bras = priseHumain('brasElmer', qTech);
  return (
    <AbsoluteFill style={{ background: '#120822' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} shadowSize={6}>
        <TrainFantome f={40} projecteurs={1} corde wagonnetZ={null} />
        <Humain f={0} action="suspendu" at={E} tenue="elmer" etat="fluo" sansBrasDroit lueur={CFG.lueur} />
        <Humain {...qTech} tenue="technicien" expr="panique" bouche="cri" />
        {bras ? <BrasElmer at={[bras.at[0] + CFG.bX, bras.at[1] + CFG.bY, bras.at[2] + CFG.bZ]} rot={[12, 0, CFG.bAngle]} etat="fluo" lueur={CFG.lueur} /> : null}
        {/* clé blanche de face sur les deux visages, orange devant Elmer, contre-jour violet */}
        <pointLight position={[CFG.camX - 0.6, 2.4, CFG.camZ + 0.4]} color="#fff3e6" intensity={0.55} decay={0} />
        <pointLight position={[E[0] - 0.6, 1.3, E[2] + 1.4]} color="#ff8a2a" intensity={0.6} distance={3.2} decay={1.6} />
        <pointLight position={[E[0] + 0.8, 2.6, E[2] - 1.2]} color="#b04cff" intensity={1.6} distance={4} decay={1.4} />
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
