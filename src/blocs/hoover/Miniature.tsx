import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam } from '../kit/camera';
import { Filigrane } from '../marque';
import { Canyon, REPERES_CANYON as RC } from './decors/index';
import { COULEURS, Lettres, PastilleSerie, SERIE_CHANTIERS, pxQuiTient, ROUGE_CHALEUR, BLEU_GLACE } from './habillage/index';

// MINIATURE (couverture) de la vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » : image fixe 1080 × 1920,
// composition HooverMiniature. Le barrage en gros plan, en contre-plongée oblique : le béton rougeoie de chaleur et, à
// travers un verre fumé léger, les serpentins de tuyaux bleu glacé (les deux couleurs du fil rouge).
// Titre « 125 ANS » / « POUR REFROIDIR ? ». L'essentiel tient dans le carré central (y 420-1500).
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts HooverMiniature out/blocs/hoover/publication/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  camX: 10, camY: 230, camZ: 640, visX: 0, visY: 165, visZ: 60, fov: 50,
  chaleur: 0.8, transparence: 0.6, tuyaux: 1, fissures: 0.15, f: 60,
  expo: 0.85, rx: 540, ry: 1240, rl: 380, rh: 400,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [CFG.camX, CFG.camY, CFG.camZ], target: [CFG.visX, CFG.visY, CFG.visZ], fov: CFG.fov };
const LOOK0 = RC.look('chaleur', CAM);
const LOOK: Look = {
  ...LOOK0,
  exposure: (LOOK0.exposure ?? 1) * CFG.expo,
  contrast: (LOOK0.contrast ?? 0) + 0.18,
  saturation: (LOOK0.saturation ?? 0) + 0.1,
  vignette: 0.5,
};

// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['125 ANS', 'POUR REFROIDIR ?'];
const TITRE_HAUT = 450;
const LARGEUR_MAX = 980;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 26, couleur: COULEURS.jaune, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 11, couleur: COULEURS.blanc, rot: 1.5 },
].map((l) => ({ ...l, px: pxQuiTient(l.texte, l.px, LARGEUR_MAX) }));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 1.2),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(20,8,0,0.7)) drop-shadow(0 0 ${c * 6}px ${i === 0 ? 'rgba(255,74,38,0.55)' : 'rgba(20,8,0,0.45)'})`,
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
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 160, width: W, height: 560, background: 'linear-gradient(180deg, rgba(26,12,4,0) 0%, rgba(26,12,4,0.55) 30%, rgba(26,12,4,0.5) 70%, rgba(26,12,4,0) 100%)' }} />
);

/** halos des deux couleurs du fil rouge : chaud en bas, glacé sur un bord */
const Halos: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: -200, top: 1050, width: 1480, height: 900, background: `radial-gradient(ellipse at 50% 60%, ${ROUGE_CHALEUR}2a 0%, rgba(0,0,0,0) 65%)`, mixBlendMode: 'screen' }} />
    <div style={{ position: 'absolute', left: 620, top: 700, width: 700, height: 900, background: `radial-gradient(ellipse at 60% 50%, ${BLEU_GLACE}1a 0%, rgba(0,0,0,0) 65%)`, mixBlendMode: 'screen' }} />
  </AbsoluteFill>
);

/** vue « rayons X » : serpentins de tuyaux bleu glacé lumineux posés en 2D sur le milieu de la façade */
const RayonsX: React.FC = () => {
  const { rx, ry, rl, rh } = CFG;
  const x0 = rx - rl / 2, x1 = rx + rl / 2, pas = 46;
  const n = Math.floor(rh / pas);
  let d = `M ${x0} ${ry - rh / 2}`;
  for (let i = 0; i <= n; i++) {
    const y = ry - rh / 2 + i * pas;
    const xa = i % 2 === 0 ? x0 : x1;
    const xb = i % 2 === 0 ? x1 : x0;
    d += ` L ${xa} ${y} L ${xb} ${y}`;
    if (i < n) d += ` L ${xb} ${y + pas}`;
  }
  return (
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
      <defs>
        <radialGradient id="rxFondu" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="rxMasque">
          <ellipse cx={rx} cy={ry} rx={rl * 0.62} ry={rh * 0.62} fill="url(#rxFondu)" />
        </mask>
        <filter id="rxLueur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g mask="url(#rxMasque)">
        <ellipse cx={rx} cy={ry} rx={rl * 0.62} ry={rh * 0.62} fill="rgba(8,20,40,0.45)" />
        <g filter="url(#rxLueur)">
          <path d={d} fill="none" stroke="#0b2a44" strokeWidth={18} strokeLinejoin="miter" strokeLinecap="square" />
          <path d={d} fill="none" stroke={BLEU_GLACE} strokeWidth={11} strokeLinejoin="miter" strokeLinecap="square" />
          <path d={d} fill="none" stroke="#eafcff" strokeWidth={3} strokeLinejoin="miter" strokeLinecap="square" />
        </g>
      </g>
    </svg>
  );
};

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
    <div style={{ position: 'absolute', left: 0, top: 1570, width: 1080, height: 350, background: 'rgba(255,43,214,0.18)' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const HooverMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  return (
    <AbsoluteFill style={{ background: '#2a1408' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={CFG.f} {...RC.ombres(CAM)}>
        <Canyon
          f={CFG.f}
          lac={1}
          cable={false}
          chantier={false}
          barrage={{ progres: 1, monolithe: 1, chaleur: CFG.chaleur, transparence: CFG.transparence, tuyauxAllumes: CFG.tuyaux, fissures: CFG.fissures }}
        />
      </Stage>
      <Halos />
      <RayonsX />
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <PastilleSerie f={0} {...SERIE_CHANTIERS} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
