import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { LOOK_USINE, REPERES_USINE as RU, UsineGlace, chutesPains, pointUsine } from '../../objets/index';
import { H, SHOTS, W } from '../../timing';
import { lerp3, lisse, respire } from './commun';

// S11 — L11 « En plein désert, une usine fabrique 1 000 tonnes de glace par jour. »
// L'usine frigorifique en plein soleil, recadrée plus haut et de face (usine et ouvrier entre y ≈ 500 et 1150, le sol
// devant est la piste où roulent la vapeur froide et les pains) ; l'ouvrier en sueur enlace le pain debout et y colle
// la joue (tête tournée vers nous, cote −1). Mondo (moment 3) grelotte en haut à gauche, sous le compteur, un glaçon sur sa lune, dents
// qui claquent. « 1 000 T / JOUR » = calque global (haut, centre-gauche).

const S = SHOTS.S11;
export const S11_DEBIT = 0.8;
/** Mondo entre par la droite peu après la coupe */
export const S11_MONDO = S.from + 8;
/** l'ouvrier s'approche du pain dès la coupe, la joue colle vers l'image l + 14 */
const OUVRIER_DEBUT = S.from - 2;

// serré de trois quarts arrière gauche, bas : l'ouvrier (≈ 580 px, y 520-1100), le pain, la rampe juste derrière, l'usine en fond
const CAM_A: Cam = { pos: [-0.9, 0.8, 14.0], target: [1.1, 0.78, 8.4], fov: 60, bokeh: 0.5 };
const CAM_B: Cam = { pos: [-0.7, 0.82, 13.5], target: [1.1, 0.8, 8.4], fov: 60, bokeh: 0.5 };
export function camS11(f: number): Cam {
  const t = lisse((f - S.from) / (S.to - S.from));
  return respire({ ...CAM_A, pos: lerp3(CAM_A.pos, CAM_B.pos, t), target: lerp3(CAM_A.target, CAM_B.target, t) }, f, 's11', 0.05);
}

/** images GLOBALES où un pain tombe dans la charrette pendant le plan (sons) */
export const S11_CHUTES = chutesPains(S.from, S.to, S11_DEBIT);

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS11,
  depuis: S.from,
  // il grelotte : tout le corps tremble vite, à petits coups
  ecran: { x: 230 + 4 * Math.sin(f * 2.9), y: 720 + 3 * Math.sin(f * 3.7 + 1), largeur: 220 },
  retard: 0.4,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: 'inquiet',
  parole: f >= S11_MONDO + 8 ? ((f % 4 < 2 ? 0 : 1) as 0 | 1) : undefined, // dents qui claquent
  gestes: [
    G.surgir({ a: S11_MONDO, de: [-1.6, 0, 0], coucou: false, expression: 'surpris' }),
    G.exprimer({ debut: S11_MONDO + 8, fin: S.to + 10, expression: 'inquiet' }),
    G.sursauter({ a: S11_MONDO + 40, force: 0.5, duree: 8, expression: null }),
  ],
});

/** petit glaçon posé sur la lune : coque bleue translucide, cœur laiteux, liseré clair */
const Glacon: React.FC<{ at: V3; cote: number; f: number }> = ({ at, cote, f }) => {
  const s = cote * 0.78;
  const tremble = 0.03 * s * Math.sin(f * 3.1);
  return (
    <group position={[at[0] + tremble, at[1] + cote * 0.5 + s * 0.48, at[2]]} rotation={[0.1, 0.5, 0.18]}>
      <mesh>
        <boxGeometry args={[s, s, s]} />
        <meshStandardMaterial color="#bfe8ff" emissive="#7fc8ff" emissiveIntensity={0.55} transparent opacity={0.72} roughness={0.08} depthWrite={false} />
      </mesh>
      <mesh>
        <boxGeometry args={[s * 0.55, s * 0.55, s * 0.55]} />
        <meshStandardMaterial color="#f4fbff" emissive="#e6f6ff" emissiveIntensity={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[-s * 0.2, s * 0.51, -s * 0.2]}>
        <boxGeometry args={[s * 0.45, s * 0.03, s * 0.12]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS11(f);
  const pm = propsMondo(f);
  const pose = poseMondoGuide(pm);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_USINE} frame={f} shadowSize={24} shadowCenter={[1, 0, 7]}>
        <UsineGlace f={f} debit={S11_DEBIT} vapeur={0.35} />
        <Humain f={f - OUVRIER_DEBUT} action="joueGlace" cote={-1} tenue="ouvrier1931" variante="2" at={pointUsine(RU.ouvrier.pied)} yaw={RU.ouvrier.lacet} graine="c3e" />
        <MondoGuide {...pm} />
        {pose.visible ? <Glacon at={pose.lune} cote={pose.luneCote} f={f} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
