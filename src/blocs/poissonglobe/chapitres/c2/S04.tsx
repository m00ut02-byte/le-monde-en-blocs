import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, extraitVoix, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { FondMarin, LOOK_MER_JOUR } from '../../decors/index';
import { Soucoupe, posSoucoupe } from '../../objets/index';
import type { TrajetSoucoupe } from '../../objets/index';
import { RATEAU_CLES } from '../../../persos/Humain';
import { EtiquettesHypotheses } from '../../habillage/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { FeuxLune, Plongeur, add, lisse, mix3 } from './commun';

// S04 — L04 « Les courants ? Des plongeurs farceurs ? Ou… des extraterrestres ? »
// Trois gags calés sur les mots autour du cercle (vu de trois quarts haut) : (1) « courants » : flèches de courant qui
// tournent autour du cercle ; (2) panoramique vers la droite : un plongeur ratisse le bord du cercle et se fige sur
// « farceurs », l'air innocent ; (3) recul : la soucoupe hésite puis file au-dessus du cercle sur « extraterrestres ».
// Mondo (moment 1) surgit en bas à gauche, sourcil levé, sa lune clignote comme une petite soucoupe.

const S = SHOTS.S04;
const L04 = ligne('L04');
export const S04_INSTANTS = {
  courants: motDe('L04', 'courants'),
  farceurs: motDe('L04', 'farceurs'),
  ou: motDe('L04', 'ou…'),
  extra: motDe('L04', 'extraterrestres'),
  /** panoramique vers le plongeur */
  pan0: motDe('L04', 'plongeurs') - 9,
  pan1: motDe('L04', 'plongeurs') + 3,
  /** recul vers la vue large */
  recul0: motDe('L04', 'ou…') - 6,
  recul1: motDe('L04', 'ou…') + 12,
  /** Mondo surgit */
  mondo: motDe('L04', 'extraterrestres') - 8,
};
const I = S04_INSTANTS;
/** le râteau : il ratisse puis se fige sur « farceurs » */
const RATEAU_BASE = I.farceurs - RATEAU_CLES.fige;
const PLONGEUR: V3 = [16, 0, 9];
export const TRAJET_S04: TrajetSoucoupe = { de: [-6, 14, 10], a: [40, 12, 14], debut: I.extra - 20, duree: 40 };

// (le `fov` du kit est VERTICAL : largeur vue = 2·d·tan(fov/2) × 9/16)
const CAM_A: Cam = { pos: [-1, 40, 44], target: [-1, -1, 1], fov: 40 };
const CAM_B: Cam = { pos: [9, 16, 64], target: [12, 9, 8], fov: 40 };
const CAM_C: Cam = { pos: [5, 44, 58], target: [4, 4, 4], fov: 40 };
const mixCam = (a: Cam, b: Cam, t: number): Cam => ({ pos: mix3(a.pos, b.pos, t), target: mix3(a.target, b.target, t), fov: a.fov + (b.fov - a.fov) * t });

export const camS04 = (f: number): Cam => {
  const u1 = kf(f, [[I.pan0, 0], [I.pan1, 1, E.inOut]]);
  const u2 = kf(f, [[I.recul0, 0], [I.recul1, 1, E.inOut]]);
  const derive = kf(f, [[S.from, 0], [I.pan0, 1]]);
  let c = mixCam(CAM_A, CAM_B, u1);
  c = mixCam(c, CAM_C, u2);
  const vie: V3 = [0.25 * noise('s4x', f / 40) + 0.8 * derive * (1 - u1), 0.2 * noise('s4y', f / 47), 0.25 * noise('s4z', f / 43) - 1.2 * derive * (1 - u1)];
  return { pos: add(c.pos, vie), target: add(c.target, [vie[0] * 0.5, vie[1] * 0.5, 0]), fov: c.fov, bokeh: 0.6 };
};

/** flèches de courant qui tournent autour du cercle (gag 1) */
const Courants: React.FC<{ f: number }> = ({ f }) => {
  const k = lisse(S.from, S.from + 8, f) * (1 - lisse(I.farceurs - 6, I.farceurs + 2, f));
  if (k <= 0.01) return null;
  const rot = (f - S.from) * 0.07;
  return (
    <group rotation={[0, rot, 0]}>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r = 11 + 0.6 * Math.sin(i * 1.7);
        const y = 1.4 + 0.4 * Math.sin(i * 2.3 + f * 0.15);
        const pulse = 0.85 + 0.15 * Math.sin(f * 0.4 + i);
        return (
          // tangente : la flèche pointe dans le sens de rotation
          <group key={i} position={[Math.cos(a) * r, y, -Math.sin(a) * r]} rotation={[0, a + Math.PI / 2, 0]} scale={2.2 * k * pulse}>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[2.6, 0.32, 0.32]} />
              <meshStandardMaterial color="#c4f7ff" emissive="#5fe6ff" emissiveIntensity={0.9} />
            </mesh>
            <mesh position={[-1.55, 0, 0]}>
              <boxGeometry args={[0.6, 0.32, 1.2]} />
              <meshStandardMaterial color="#c4f7ff" emissive="#5fe6ff" emissiveIntensity={0.9} />
            </mesh>
            <mesh position={[-2.0, 0, 0]}>
              <boxGeometry args={[0.4, 0.32, 0.6]} />
              <meshStandardMaterial color="#c4f7ff" emissive="#5fe6ff" emissiveIntensity={0.9} />
            </mesh>
            {/* traînée de grains soulevés */}
            {[1, 2, 3].map((j) => (
              <mesh key={j} position={[1.3 + j * 0.9, -0.3 * j, 0.3 * Math.sin(j + i)]} scale={0.22 - j * 0.04}>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color="#efe2bf" transparent opacity={0.8} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS04,
  depuis: S.from,
  ecran: { x: 215, y: 1010, largeur: 230 },
  voix: extraitVoix(L04, 'extraterrestres'),
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: 'curieux',
  gestes: [
    G.surgir({ a: I.mondo, de: [0, -1.4, 0] }),
    G.regarder({ debut: I.mondo + 8, fin: S.to + 10, vers: posSoucoupe(I.extra + 6, TRAJET_S04) }),
  ],
});

export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS04(f);
  const lr = Math.max(0, f - RATEAU_BASE);
  const pm = propsMondo(f);
  const pose = poseMondoGuide(pm);
  const feux = lisse(I.extra - 2, I.extra + 4, f);
  const P = (p: V3) => project(cam, p, W, H);
  const ps = posSoucoupe(Math.min(f, I.extra + 2), TRAJET_S04);
  const points = [P([-2, 3.5, -10]), P(add(PLONGEUR, [0, 21, 0])), P(add(ps, [0, 2.6, 0]))];
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_JOUR} shadowSize={40} shadowCenter={[3, 0, 2]} frame={f}>
        <FondMarin f={f} cercles={[{ progres: 1, deco: 0, efface: 0 }]} />
        <Courants f={f} />
        <Plongeur at={PLONGEUR} yaw={-30} f={lr} action="rateau" tenue="plongeur" variante="1" graine="farceur" regard={f > I.extra - 4 ? [-0.3, 0.9] : undefined} />
        {f >= I.recul0 ? <Soucoupe f={f} trajet={TRAJET_S04} taille={2} /> : null}
        <MondoGuide {...pm} />
        <FeuxLune f={f} at={pose.lune} cote={pose.luneCote} force={feux} />
      </Stage>
      <EtiquettesHypotheses f={f} points={points} debuts={[I.courants - 2, I.farceurs - 2, I.extra - 2]} fin={S.to} />
    </AbsoluteFill>
  );
};
