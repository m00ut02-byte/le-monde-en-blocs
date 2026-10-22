import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { V3, camKeys } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { CAMERAS_TRIBUNAL as CT, LOOK_TRIBUNAL, OMBRES_TRIBUNAL, REPERES_TRIBUNAL as RT, Tribunal } from '../decors/index';
import { CAMERA_TIRAGE, CAMERA_TIRAGE_FIN, ChapeauTirage, LOOK_TIRAGE, OMBRES_TIRAGE } from '../objets/index';

// Banc d'essai du tribunal (agent « tribunal ») : S11 plan d'ensemble 0-59 puis contrechamp sur l'accusé 60-119 ;
// S12 juge 120-164 (le marteau frappe), gros plan du marteau 165-209 ; insert du tirage au sort 210-299.
// Personnages = pavés bouche-trous (juge noir, jurés bruns, accusé bleu au bonnet rouge, public qui désigne).

const W = 1080, H = 1920;

/** personnage bouche-trou : corps + grosse tête ; `assis` l'abaisse ; `pointe` tend un bras vers l'avant */
const Pave: React.FC<{ at: V3; yaw: number; corps: string; tete?: string; assis?: boolean; pointe?: boolean; bonnet?: string; f: number; k: number }> = ({ at, yaw, corps, tete = '#d9a27c', assis, pointe, bonnet, f, k }) => {
  const h = assis ? 0.85 : 1.35;
  const vie = 0.015 * Math.sin(f * 0.09 + k * 1.7);
  return (
    <Joint at={[at[0], at[1] + (assis ? 0.45 : 0), at[2]]} rot={[0, yaw, 0]}>
      <Box size={[0.5, h, 0.3]} at={[0, h / 2, 0]} color={corps} />
      <Box size={[0.44, 0.44, 0.44]} at={[0, h + 0.24 + vie, 0]} color={tete} />
      {bonnet ? <Box size={[0.36, 0.14, 0.3]} at={[0.0, h - 0.2, 0.28]} color={bonnet} /> : null}
      {pointe ? (
        <Joint at={[0.3, h - 0.1, 0]} rot={[-80 + 6 * Math.sin(f * 0.2 + k), 0, 0]}>
          <Box size={[0.13, 0.13, 0.62]} at={[0, 0, 0.3]} color={corps} />
        </Joint>
      ) : null}
    </Joint>
  );
};

const Gens: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Pave at={RT.juge.at} yaw={RT.juge.yaw} corps="#141016" tete="#e0b08a" assis f={f} k={0} />
    {RT.jures.map((j, k) => (
      <Pave key={k} at={j.at} yaw={j.yaw} corps={['#4a3426', '#3a3a44', '#5a4430'][k % 3]} assis f={f} k={k + 1} />
    ))}
    <Pave at={RT.accuse.at} yaw={RT.accuse.yaw} corps="#26324a" bonnet="#7a2a24" f={f} k={20} />
    {RT.public.map((p, k) => (
      <Pave key={k} at={p.at} yaw={p.yaw} corps={['#5a4a3a', '#3e4a5a', '#6a3a30'][k % 3]} pointe={k % 2 === 0} f={f} k={30 + k} />
    ))}
    {RT.rangsPublic.slice(1).flatMap((z, r) =>
      [-3.9, -2.6, -1.4, 1.5, 2.7, 3.9].filter((_, i) => (i + r) % 3 !== 1).map((x, i) => (
        <Pave key={`${r}-${i}`} at={[x, 0, z + 0.2]} yaw={180} corps={['#4a3e34', '#3a4048', '#5a3e30'][(i + r) % 3]} assis f={f} k={40 + r * 6 + i} />
      )),
    )}
  </>
);

export const ChaloupeTestTribunal: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= 210) {
    const u = (f - 210) / 89;
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={camKeys(f, [[210, CAMERA_TIRAGE], [299, CAMERA_TIRAGE_FIN]])} look={LOOK_TIRAGE} frame={f} {...OMBRES_TIRAGE}>
          <ChapeauTirage pioche={Math.min(1, u * 1.15)} f={f} />
        </Stage>
      </AbsoluteFill>
    );
  }
  let cam;
  let coup = 0;
  if (f < 60) cam = camKeys(f, [[0, CT.s11], [59, CT.s11Fin]]);
  else if (f < 120) cam = camKeys(f, [[60, CT.s11Accuse], [119, { ...CT.s11Accuse, fov: 38 }]]);
  else if (f < 165) {
    cam = camKeys(f, [[120, CT.s12Juge], [164, { ...CT.s12Juge, fov: 40 }]]);
    coup = Math.min(1, Math.max(0, (f - 125) / 30));
  } else {
    cam = camKeys(f, [[165, CT.s12Marteau], [209, { ...CT.s12Marteau, fov: 33 }]]);
    coup = Math.min(1, Math.max(0, (f - 170) / 30));
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_TRIBUNAL} frame={f} {...OMBRES_TRIBUNAL}>
        <Tribunal f={f} marteau={coup} mainMarteau />
        <Gens f={f} />
      </Stage>
    </AbsoluteFill>
  );
};
