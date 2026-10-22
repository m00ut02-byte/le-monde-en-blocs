import { Fill, PAL, Stroke, darken, ell, lighten, rrect, useStyle, washColor } from './style';

// « Capi » — la mascotte capybara, vue de profil (tournée vers la droite par défaut).
// Origine (0, 0) = au sol, sous le milieu du corps. Taille ≈ 580 × 370 (à l'échelle 1).

export type CapiFace = {
  lid?: number; // paupière : 0 ouverte … 1 fermée. Défaut 0.45 = l'air blasé/zen
  happy?: number; // > 0.5 : yeux fermés en arc (content)
  surprise?: number; // 0 … 1 : œil rond agrandi avec blanc
  look?: number; // -1 regarde vers l'arrière … 0 vers la caméra … 1 vers l'avant
  chew?: number; // 0 … 1 : mâchoire ouverte (alterner pour mâcher)
  puff?: number; // 0 … 1 : joues pleines
  belly?: number; // 0 … 1 : ventre gonflé
  xray?: number; // 0 … 1 : corps transparent (vue radiographie)
};

export type CapiPose = {
  x: number; y: number; scale?: number; flip?: boolean;
  squash?: number; // + = tassé, - = étiré (pivot au sol)
  rot?: number; // inclinaison du corps (degrés)
  headTilt?: number; // inclinaison de la tête (degrés, pivot au cou)
  hop?: number; // décollage (px, échelle 1)
};

export const Capi: React.FC<{ pose: CapiPose; face?: CapiFace; children?: React.ReactNode }> = ({ pose, face = {}, children }) => {
  const s = useStyle();
  const { x, y, scale = 1, flip = false, squash = 0, rot = 0, headTilt = 0, hop = 0 } = pose;
  const lid = face.lid ?? 0.45;
  const happy = face.happy ?? 0;
  const surprise = face.surprise ?? 0;
  const look = face.look ?? 0.6;
  const chew = face.chew ?? 0;
  const puff = face.puff ?? 0;
  const belly = face.belly ?? 0;
  const xray = face.xray ?? 0;
  const bodyOp = 1 - 0.75 * xray;

  const legC = darken(PAL.capi, 0.18);
  const bw = 420 + belly * 40, bh = 230 + belly * 40;
  const body = rrect(-240 - belly * 20, -70 - bh, bw, bh, 110 + belly * 20);
  const head = rrect(110, -360, 232, 190, 82);
  const ex = 236, ey = -300; // œil
  const er = 14 * (1 + 0.45 * surprise);

  return (
    <g transform={`translate(${x} ${y - hop * scale}) scale(${(flip ? -1 : 1) * scale * (1 + squash * 0.6)} ${scale * (1 - squash)}) rotate(${rot})`}>
      {/* pattes du fond */}
      <g opacity={bodyOp}>
        <Fill d={rrect(-205, -112, 40, 112, 18)} color={darken(legC, 0.12)} shade={null} />
        <Fill d={rrect(60, -112, 40, 112, 18)} color={darken(legC, 0.12)} shade={null} />
      </g>
      {/* corps */}
      <g opacity={bodyOp}>
        <Fill d={body} color={PAL.capi} />
        <Fill d={ell(-30, -112 - belly * 10, 165 + belly * 20, 46 + belly * 12)} color={PAL.capiBelly} shade={null} outline={false} />
        {/* poils */}
        {[[-150, -250], [-60, -275], [30, -262], [-110, -190]].map(([px, py], i) => (
          <Stroke key={i} d={`M ${px} ${py} q 10 -8 22 -2`} color={darken(PAL.capi, 0.35)} width={4} opacity={0.55} />
        ))}
      </g>
      {/* pattes de devant */}
      <g opacity={bodyOp}>
        <Fill d={rrect(-150, -110, 42, 110, 18)} color={legC} shade={null} />
        <Fill d={rrect(120, -110, 42, 110, 18)} color={legC} shade={null} />
      </g>
      {/* contenu interne (ex. intestin en vue radio) */}
      {children}
      {/* tête */}
      <g transform={`rotate(${headTilt} 140 -230)`} opacity={bodyOp}>
        <Fill d={ell(160, -362, 25, 21)} color={darken(PAL.capi, 0.25)} shade={null} />
        <Fill d={head} color={PAL.capi} />
        <Fill d={ell(300, -262, 50, 74)} color={darken(PAL.capi, 0.12)} shade={null} outline={false} />
        {puff > 0.02 && <Fill d={ell(255, -212, 42 + 26 * puff, 30 + 22 * puff)} color={lighten(PAL.capi, 0.05)} shade={[-10, -10]} />}
        {/* narine (sur le dessus du museau) */}
        <Fill d={ell(318, -330, 15, 8)} color={PAL.nose} shade={null} outline={false} detail />
        {/* bouche + mâchoire */}
        <Stroke d={`M 330 -206 Q 305 ${-196 + chew * 6} 282 -201`} width={5} />
        {chew > 0.05 && <Fill d={`M 288 -199 Q 308 ${-199 + chew * 22} 328 -203 Z`} color="#7A2E2A" shade={null} detail />}
        {/* œil */}
        {happy > 0.5 ? (
          <Stroke d={`M ${ex - 15} ${ey + 4} Q ${ex} ${ey - 12} ${ex + 15} ${ey + 4}`} width={6} />
        ) : (
          <g>
            {surprise > 0.05 && <Fill d={ell(ex, ey, er + 8, er + 9)} color={PAL.white} shade={null} detail />}
            <Fill d={ell(ex + look * 3, ey, er, er * 1.1)} color="#1E1410" shade={null} outline={false} detail />
            <Fill d={ell(ex + look * 3 - er * 0.35, ey - er * 0.4, er * 0.3, er * 0.3)} color={PAL.white} shade={null} outline={false} detail />
            {lid > 0.02 && surprise < 0.5 && (
              <g>
                <Fill d={rrect(ex - er - 6, ey - er * 1.1 - 8, er * 2 + 12, (er * 2.2 + 8) * Math.min(1, lid) + 2, 4)} color={s === 'aquarelle' ? washColor(PAL.capi) : PAL.capi} shade={null} outline={false} detail={s !== 'crayon'} />
                <Stroke d={`M ${ex - er - 4} ${ey - er * 1.1 + (er * 2.2) * Math.min(1, lid) - 2} L ${ex + er + 4} ${ey - er * 1.1 + (er * 2.2) * Math.min(1, lid) - 2}`} width={5} />
              </g>
            )}
          </g>
        )}
      </g>
      {/* contour en vue radio */}
      {xray > 0.05 && s !== 'papier' && (
        <g opacity={xray}>
          <Stroke d={body} width={5} />
          <Stroke d={head} width={5} />
        </g>
      )}
    </g>
  );
};
