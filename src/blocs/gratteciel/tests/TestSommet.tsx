import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { mixCam } from '../../kit/camera';
import { BureauSommet, Pendule, REPERES_SOMMET } from '../decors/Sommet';
import { EtatDeformation, SuitTour } from '../decors/deformation';
import { Bx, lisse } from '../decors/sommet/paves';

// Banc d'essai de la brique sommet (300 images) : 0-149 le bureau tangue puis se calme ; 150-299 le pendule descend
// dans l'atrium puis amortit (la boule part à contre-temps de la tour, qui se calme). Murs et dalles bouche-trous :
// la vraie tour est la brique `tour`.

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
  fogNear: 300,
  fogFar: 2000,
  exposure: 0.86,
  bloom: 0.22,
  vignette: 0.38,
  saturation: 0.08,
  contrast: 0.1,
};

const BETON = '#aaa59b';
const VITRE = '#5f8f98';

/** Dalles et murs bouche-trous (moitié arrière z ≤ 0, comme la tour en coupe). */
const TourProvisoire: React.FC<{ etat: EtatDeformation }> = ({ etat }) => (
  <>
    {Array.from({ length: 22 }, (_, i) => 78 + i).map((n) => {
      const y = 4 * n;
      const atrium = n >= 86 && n <= 91;
      return (
        <SuitTour key={n} y={y + 2} etat={etat}>
          {atrium ? (
            <>
              <Bx a={[-20, y, -20]} b={[-6, y + 0.4, 0]} c={BETON} />
              <Bx a={[6, y, -20]} b={[20, y + 0.4, 0]} c={BETON} />
              <Bx a={[-6, y, -20]} b={[6, y + 0.4, -6]} c={BETON} />
            </>
          ) : (
            <Bx a={[-20, y, -20]} b={[20, y + 0.4, 0]} c={BETON} />
          )}
          {/* fond vitré et murs latéraux */}
          <Bx a={[-20, y + 0.4, -20.4]} b={[20, y + 4, -20]} c={VITRE} metal={0.3} rug={0.25} />
          <Bx a={[-20.4, y, -20.4]} b={[-20, y + 4, 0]} c={BETON} />
          <Bx a={[20, y, -20.4]} b={[20.4, y + 4, 0]} c={BETON} />
          {n < 86 ? <Bx a={[-5, y + 0.4, -5]} b={[5, y + 4, -0.02]} c="#9d978c" /> : null}
        </SuitTour>
      );
    })}
  </>
);

export const GratteCielTestSommet: React.FC = () => {
  const f = useCurrentFrame();
  const R = REPERES_SOMMET.cameras;
  const bureau = f < 150;
  // bureau : ça tangue (0-40), on reste, puis tout se calme (100-140)
  const tangue = lisse(0, 40, f);
  const calme = lisse(100, 140, f);
  // pendule : pose 150-205, amortit 210-230, la tour se calme 240-299
  const pose = lisse(152, 205, f);
  const amortit = lisse(208, 228, f);
  const etat: EtatDeformation = bureau
    ? { f, balance: 1 - calme * 0.85 }
    : { f, balance: 1 - 0.8 * lisse(240, 299, f), tremble: 0.15 * (1 - lisse(230, 280, f)) };
  const cam = bureau
    ? mixCam(R.bureau, { ...R.bureau, pos: [R.bureau.pos[0] + 1.5, R.bureau.pos[1] - 0.3, R.bureau.pos[2] - 4] }, lisse(0, 149, f))
    : mixCam(R.atrium, R.pendule, lisse(175, 215, f));
  return (
    <AbsoluteFill style={{ background: '#9fb6cf' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOK} frame={f}>
        <TourProvisoire etat={etat} />
        <BureauSommet f={f} deformation={etat} tangue={bureau ? tangue : 0} calme={calme} />
        <Pendule f={f} deformation={etat} pose={bureau ? 1 : pose} amortit={bureau ? 0 : amortit} />
      </Stage>
    </AbsoluteFill>
  );
};
