import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf } from '../../../../anim/motion';
import type { Cam, V3 } from '../../../kit/camera';
import { Box } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Humain, placeTape } from '../../../persos/Humain';
import { LOOK_SEPIA_COUCHANT, Ouest, REPERES_OUEST as RO } from '../../decors/index';
import { Cercueil, Charrette } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { camMix, punch } from './commun';

// S08 — « Puis deux forains se font passer pour ses frères, et l'emportent. »
//   A : devant la boutique, les deux jumeaux pleurent à gros sanglots (mouchoirs), le croque-mort leur rend le cercueil
//       posé sur deux tréteaux ; sur « frères » : coup d'œil sournois entre eux ;
//   B : le cercueil est sur la charrette ; sur « l'emportent » ils se tapent dans la main, la mule part, ils filent derrière.
// Encore 1916 : sépia plus léger que le flash-back de 1911.

const S8 = SHOTS.S08;
export const FILTRE_SEPIA_LEGER = 'sepia(0.24) saturate(1.1) contrast(1.05)';

const F = RO.facade.at;
const CM = RO.facade.croqueMort;
/** le cercueil couché sur ses tréteaux, sur le trottoir (dessous à 0,6) : la main du croque-mort tombe dessus */
const CERC: V3 = [F[0] - 0.7, 0.6, CM[2] + 0.55];
/** la charrette garée à l'est de la porte (hors du cadre A) */
const CHAR_AT: V3 = [F[0] + 2.5, 0, F[2] + 4.6];

// ——— instants (images GLOBALES) ———
const FRERES = motDe('L08', 'frères');
const EMPORTENT = motDe('L08', "l'emportent");
/** coupe A → B */
export const COUPE_B = EMPORTENT - 11;
const TAPE_DEBUT = COUPE_B;
/** clac : sur « l'emportent » */
export const CLAC = EMPORTENT + 1;
const TAPE_K = { arme: 4, tape: CLAC - TAPE_DEBUT };
/** la mule tire, la charrette part */
export const DEPART = CLAC + 3;
/** les forains filent */
const FILENT = CLAC + 4;
export const T8 = { freres: FRERES, coupeB: COUPE_B, clac: CLAC, depart: DEPART, rend: S8.from + 8 };

const camA0: Cam = { pos: [CERC[0] - 0.1, 1.5, F[2] + 7.0], target: [CERC[0] - 0.1, 1.25, F[2] + 1.0], fov: 50 };
const camA1: Cam = { pos: [CERC[0] - 0.1, 1.45, F[2] + 6.4], target: [CERC[0] - 0.1, 1.25, F[2] + 1.0], fov: 50 };
const camB0: Cam = { pos: [F[0] + 1.9, 2.7, F[2] + 12.4], target: [F[0] + 2.0, 1.0, F[2] + 5.4], fov: 46 };
const camB1: Cam = { pos: [F[0] + 4.2, 2.7, F[2] + 12.2], target: [F[0] + 4.4, 1.0, F[2] + 5.2], fov: 46 };

function camS08(f: number): Cam {
  if (f < COUPE_B) {
    const c = camMix(camA0, camA1, kf(f, [[S8.from, 0], [COUPE_B, 1, E.inOut]]));
    return { ...c, fov: c.fov - 3 * punch(f, FRERES + 2) };
  }
  const c = camMix(camB0, camB1, kf(f, [[DEPART - 2, 0], [S8.to + 4, 1, E.in]]));
  return { ...c, fov: c.fov - 2.5 * punch(f, CLAC) };
}

const look: Look = { ...LOOK_SEPIA_COUCHANT, vignette: 0.42 };

/** Deux tréteaux sous le cercueil. */
const Treteaux: React.FC = () => (
  <>
    {[-0.7, 0.7].map((dx) => (
      <group key={dx} position={[CERC[0] + dx, 0.3, CERC[2]]}>
        <Box size={[0.1, 0.3, 0.62]} at={[0, 0.15, 0]} color="#4a3322" />
        <Box size={[0.16, 0.05, 0.7]} at={[0, 0.275, 0]} color="#5a3e28" />
      </group>
    ))}
  </>
);

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const ombres = RO.ombres(cam);
  if (f < COUPE_B) {
    const l = f - S8.from;
    // pleurs très exagérés : coup d'œil sournois sur « frères », puis ils reprennent leurs sanglots
    const kPleurs = { pleure: 3, coupDoeil: FRERES - S8.from - 2, reprend: FRERES - S8.from + 10 };
    return (
      <AbsoluteFill style={{ filter: FILTRE_SEPIA_LEGER }}>
        <Stage width={W} height={H} cam={cam} look={look} frame={f} {...ombres}>
          <Ouest f={f} />
          <pointLight position={[CERC[0] + 1.5, 2.6, F[2] + 6.5]} color="#ffe2b8" intensity={1.2} decay={0} />
          <Treteaux />
          <Cercueil at={CERC} yaw={90} f={f} balance={0.4 * bump(f, T8.rend + 6, T8.rend + 22)} />
          <Humain f={l - 8} tenue="croqueMort" action="rendCercueil" cote={1} at={[CERC[0] + 0.85, 0.3, CERC[2] - 0.61]} yaw={-50} graine="cm" />
          <Humain f={l} tenue="forain" action="fauxPleurs" cles={kPleurs} at={[CERC[0] - 1.15, 0.3, F[2] + 0.78]} yaw={10} cote={1} graine="fa" />
          <Humain f={l - 3} tenue="forain" variante="b" action="fauxPleurs" cles={kPleurs} at={[CERC[0] - 0.1, 0.3, F[2] + 0.72]} yaw={-12} cote={-1} graine="fb" />
          <Charrette at={CHAR_AT} f={f} mule={{ action: 'repos', f }} charge={<Cercueil yaw={90} />} />
        </Stage>
      </AbsoluteFill>
    );
  }
  // B : la tape dans la main, puis la fuite
  const roule = kf(f, [[DEPART, 0], [DEPART + 8, 0.35, E.in], [S8.to + 4, 3.4, E.linear]]);
  const centre: V3 = [F[0] + 1.75, 0, F[2] + 6.55];
  const [a, b] = placeTape(centre, 90);
  const lt = f - TAPE_DEBUT;
  const lc = f - FILENT;
  return (
    <AbsoluteFill style={{ filter: FILTRE_SEPIA_LEGER }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} {...ombres}>
        <Ouest f={f} />
        <pointLight position={[F[0] + 3, 2.8, F[2] + 9]} color="#ffe2b8" intensity={1.1} decay={0} />
        <Charrette
          at={CHAR_AT}
          f={f}
          roule={roule}
          mule={f >= DEPART ? { action: 'marche', f: f - DEPART } : { action: 'repos', f }}
          charge={<Cercueil yaw={90} f={f} balance={f >= DEPART ? 1 : 0.2} />}
        />
        {f < FILENT ? (
          <>
            <Humain f={lt} tenue="forain" action="tapeMain" cles={TAPE_K} at={a.at} yaw={a.yaw} graine="fa" />
            <Humain f={lt} tenue="forain" variante="b" action="tapeMain" cles={TAPE_K} at={b.at} yaw={b.yaw} graine="fb" />
          </>
        ) : (
          <>
            <Humain f={lc} tenue="forain" action="court" cles={{ depart: 3 }} at={a.at} yaw={90} graine="fa" />
            <Humain f={lc - 2} tenue="forain" variante="b" action="court" cles={{ depart: 3 }} at={[b.at[0] - 0.2, 0, b.at[2] + 0.25]} yaw={90} graine="fb" />
          </>
        )}
      </Stage>
    </AbsoluteFill>
  );
};

