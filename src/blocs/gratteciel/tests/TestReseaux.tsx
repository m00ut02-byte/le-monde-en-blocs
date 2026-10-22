import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { Ascenseurs, camSuitTour, ReseauEau, REPERES_RESEAUX } from '../decors/Reseaux';
import { EtatDeformation } from '../decors/deformation';
import { pave, Piece, Pieces, lin } from '../decors/reseaux/pieces';

// Banc d'essai de la brique réseaux (300 images, 6 plans de 50) : 0 `eau` (les 4 pompes, l'eau monte par paliers) ;
// 50 `pompe` (gros plan du palier de l'étage 40) ; 100 `robinet` (crachote puis coule) ; 150 `cable` (gaine unique :
// le câble s'étire et lâche une fibre) ; 200 `ascenseurs` (bascule vers le relais) ; 250 `palier` (l'employé change de
// cabine). Dalles, murs et noyau bouche-trous (la vraie tour est la brique `tour`) ; la tour balance un peu.

const LOOK: Look = {
  sunDir: [0.45, 0.55, 1],
  sunColor: '#fff0dc',
  sunIntensity: 2.3,
  skyLight: '#b3cdf0',
  groundLight: '#7a7466',
  hemiIntensity: 0.7,
  horizon: '#cfdcea',
  zenith: '#5f8fd0',
  fog: '#cfdcea',
  fogNear: 600,
  fogFar: 3000,
  exposure: 0.86,
  bloom: 0.22,
  vignette: 0.38,
  saturation: 0.08,
  contrast: 0.1,
};

// tour bouche-trous : dalles (sauf au droit des gaines), fond, façades latérales, noyau
const BOUCHE: Piece[] = (() => {
  const o: Piece[] = [];
  for (let n = 0; n <= 100; n++) {
    const y = 4 * n;
    o.push(pave(-20, -17, y, y + 0.4, -20, 0, '#bdb8ae'));
    o.push(pave(-13, 6, y, y + 0.4, -20, 0, '#bdb8ae'));
    o.push(pave(14, 20, y, y + 0.4, -20, 0, '#bdb8ae'));
    o.push(pave(-17, -13, y, y + 0.4, -20, -12.3, '#bdb8ae'));
    o.push(pave(-17, -13, y, y + 0.4, -7.7, 0, '#bdb8ae'));
    o.push(pave(6, 14, y, y + 0.4, -20, -10.2, '#bdb8ae'));
    o.push(pave(6, 14, y, y + 0.4, -5.8, 0, '#bdb8ae'));
  }
  o.push(pave(-20, 20, 0, 400, -20.5, -20.1, '#a7a298'));
  o.push(pave(-20.5, -20.1, 0, 400, -20.5, 0, '#b3aea4'));
  o.push(pave(20.1, 20.5, 0, 400, -20.5, 0, '#b3aea4'));
  o.push(pave(-5, 5, 0, 344, -5, -0.06, '#9e998f'));
  return o;
})();

const SOL: Piece[] = [pave(-120, 120, -6, -0.03, -120, 0, '#6e5a45'), pave(-120, 120, -0.6, -0.03, 0.03, 120, '#7d8a5a')];

export const GratteCielTestReseaux: React.FC = () => {
  const f = useCurrentFrame();
  const plan = Math.min(5, Math.floor(f / 50));
  const l = f - plan * 50;
  const etat: EtatDeformation = { f, balance: 1, plie: 0.12 * Math.sin((2 * Math.PI * f) / 120) };
  const cams = REPERES_RESEAUX.cameras;
  const cam = camSuitTour([cams.eau, cams.pompe, cams.robinet, cams.cable, cams.ascenseurs, cams.palier][plan], etat);
  const pompes = plan === 0 ? lin(0, 45, l) : plan === 1 ? 0.25 + 0.25 * lin(0, 45, l) : plan === 2 ? 1 : 0;
  const robinet = plan === 2 ? lin(0, 48, l) : 0;
  const unique = plan === 3;
  const cableEtire = unique ? lin(0, 45, l) : 0;
  const relais = plan === 4 ? lin(0, 32, l) : 1;
  const cabine = plan === 3 ? 0.3 : plan === 4 ? 0.12 * lin(36, 49, l) : plan === 5 ? 0.32 + 0.36 * lin(0, 49, l) : 0;
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={cam} look={LOOK} frame={f}>
        <Pieces pieces={BOUCHE} etat={etat} />
        <Pieces pieces={SOL} etat={{ f: 0 }} />
        <ReseauEau f={f} deformation={etat} pompes={pompes} robinet={robinet} />
        <Ascenseurs f={f} deformation={etat} etat={unique ? 'unique' : 'relais'} cableEtire={cableEtire} cabine={cabine} relais={relais} />
      </Stage>
    </AbsoluteFill>
  );
};
