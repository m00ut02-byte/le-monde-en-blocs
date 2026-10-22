import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, mixCam, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { Cascade, Detroit, DigueRoche, lookDetroit, MurBlocs, REPERES_DETROIT as R } from '../decors/Detroit';

// Banc d'essai de la brique « détroit » (300 images) :
// 0-59 S01 (le mur se pose) · 60-89 S01 fin (dernier bloc) · 90-139 S09 (la digue se fissure et cède)
// 140-179 S10 (cascade vue du bassin) · 180-209 S10 profil + tour de 330 m · 210-234 S10 Mondo · 235-254 S10 plongée
// 255-299 S13 (Mondo retire le dernier bloc, puis large). Un cube bleu marque la place et la taille conseillées de Mondo.

type NomCam = keyof typeof R.cameras;
type Seg = { de: number; a: number; cam: NomCam; fin?: NomCam; ep: 'aujourdhui' | 'ancien' };
const SEGS: Seg[] = [
  { de: 0, a: 60, cam: 's01', ep: 'aujourdhui' },
  { de: 60, a: 90, cam: 's01Fin', ep: 'aujourdhui' },
  { de: 90, a: 140, cam: 's09', fin: 's09Pres', ep: 'ancien' },
  { de: 140, a: 180, cam: 's10', ep: 'ancien' },
  { de: 180, a: 210, cam: 's10Profil', ep: 'ancien' },
  { de: 210, a: 235, cam: 's10Mondo', ep: 'ancien' },
  { de: 235, a: 255, cam: 's10Plongee', ep: 'ancien' },
  { de: 255, a: 300, cam: 's13Pres', fin: 's13', ep: 'aujourdhui' },
];
const rampe = (f: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (f - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const vivre = (c: Cam, f: number): Cam => ({ ...c, pos: [c.pos[0] + Math.sin(f * 0.03) * 4, c.pos[1] + Math.sin(f * 0.041) * 2, c.pos[2]] });

const PlaceMondo: React.FC<{ at: V3; echelle: number }> = ({ at, echelle }) => {
  const d = 1.5 * echelle;
  return <Box size={[d, d, d]} at={[at[0], at[1] + d / 2, at[2]]} color="#3f8fe0" />;
};

export const GibraltarTestDetroit: React.FC<{ frame?: number }> = ({ frame }) => {
  const fc = useCurrentFrame();
  const f = frame ?? fc;
  const { width, height } = useVideoConfig();
  const seg = SEGS.find((s) => f >= s.de && f < s.a) ?? SEGS[0];
  const t = (f - seg.de) / (seg.a - seg.de);
  const c0 = R.cameras[seg.cam];
  const cam = vivre(seg.fin ? mixCam(c0, R.cameras[seg.fin], rampe(t, 0.55, 1)) : c0, f);
  const look = lookDetroit(seg.ep === 'ancien' ? 'ancien' : 'soleil', cam);
  const ombre = R.ombres[seg.cam];
  const blocs = seg.cam === 's01' ? 47 * rampe(f, 4, 56) : R.mur.n;
  const retire = seg.cam === 's13Pres' ? rampe(f, 258, 282) : 0;
  const fissure = seg.cam === 's09' ? rampe(f, 92, 116) : 1;
  const cede = seg.cam === 's09' ? rampe(f, 116, 139) : 1;
  const debit = seg.cam === 's09' ? 0.12 * rampe(f, 126, 139) : seg.cam === 's10' ? 0.15 + 0.85 * rampe(f, 140, 175) : 1;
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={look} shadowSize={ombre} frame={f}>
        <Detroit f={f} epoque={seg.ep} courant={seg.ep === 'ancien' ? debit : 0.7} />
        {seg.ep === 'aujourdhui' ? (
          <>
            <MurBlocs f={f} blocs={blocs} retire={retire} />
            {seg.cam !== 's01' || f > 50 ? <PlaceMondo at={R.mur.mondo.at} echelle={R.mur.mondo.echelle} /> : null}
          </>
        ) : (
          <>
            <DigueRoche f={f} fissure={fissure} cede={cede} />
            {debit > 0 ? <Cascade f={f} debit={debit} tour={seg.cam === 's10Profil'} versCam={cam.pos} /> : null}
            {seg.cam === 's10Mondo' ? <PlaceMondo at={R.rocherMondo.sommet} echelle={R.rocherMondo.echelle} /> : null}
          </>
        )}
      </Stage>
    </AbsoluteFill>
  );
};
