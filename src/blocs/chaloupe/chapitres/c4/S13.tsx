import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';

import { E } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { Chaloupe, LOOK_MER_AUBE, Mer, PLACES_CHALOUPE, PLACES_VIDEES, pointMonde, poseChaloupe } from '../../decors/index';
import { FouleChaloupe } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { vivante } from './commun';

// S13 — L13 « Alors, Alexander Holmes : il a sauvé la chaloupe… ou c'est un meurtrier ? »
// Retour dans la chaloupe à l'aube. Holmes, assis à la poupe, face caméra, en légère contre-plongée : la moitié droite
// du visage (à l'image) dans la lumière rose du soleil bas, la gauche dans l'ombre bleue. Les étiquettes « HÉROS ? » et
// « MEURTRIER ? » sont posées par l'habillage en haut (y ≈ 450-850) : le visage reste entre y ≈ 850 et 1150.
// Mondo, assis à côté de lui à l'image (à droite), regarde une étiquette, puis l'autre, hausse les épaules et reste.

const S = SHOTS.S13;
const FORCE = 0.12;
/** proue vers le sud-sud-ouest : la caméra regarde vers le nord, le soleil de l'aube est derrière Holmes, à droite */
const LACET = -103;
const REGLAGE = { lacet: LACET, force: FORCE, charge: 0.6, suivi: 0.6 };
const HOLMES = PLACES_CHALOUPE[1];

/** caméra dans le repère de la chaloupe (elle tangue avec elle) : basse, face à Holmes */
const CAM_LOC = { pos: [0.05, 1.2, 0.56] as V3, target: [HOLMES.x, 1.44, HOLMES.z - 0.12] as V3 };
const CAM_LOC_FIN = { pos: [-0.08, 1.2, 0.56] as V3, target: [HOLMES.x, 1.45, HOLMES.z - 0.12] as V3 };

const camLocale = (f: number) => {
  const k = E.inOut(Math.min(1, Math.max(0, (f - S.from) / (S.to - S.from))));
  const m = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  return { pos: m(CAM_LOC.pos, CAM_LOC_FIN.pos), target: m(CAM_LOC.target, CAM_LOC_FIN.target), fov: 44 - 1.5 * k };
};
export const camS13 = (f: number): Cam => {
  const pose = poseChaloupe({ ...REGLAGE, f });
  const c = camLocale(f);
  return vivante({ pos: pointMonde(c.pos, pose), target: pointMonde(c.target, pose), fov: c.fov, bokeh: 1.1 }, f, 0.01);
};

/** places cachées : celles qui passeraient entre la caméra et Holmes (cône de vue), l'équipage debout, le marin voisin */
const CACHEES: number[] = (() => {
  const cx = CAM_LOC.pos[0];
  return PLACES_CHALOUPE.map((p, i) => ({ p, i }))
    .filter(({ p, i }) => i === 0 || i === 1 || i === 5 || (p.x < cx + 0.9 && Math.abs(p.z - HOLMES.z) < 0.28 * Math.max(0, cx - p.x) + 1.05))
    .map(({ i }) => i);
})();
const VIDES = Array.from(new Set([...PLACES_VIDEES, ...CACHEES]));

/** l'aube, avec moins de lumière d'ambiance : les deux moitiés du visage se séparent */
const LOOK_S13 = { ...LOOK_MER_AUBE, hemiIntensity: 0.45 };

// ——— Mondo, à droite de Holmes ———
const ECRAN_MONDO = { x: 872, y: 1085, largeur: 128 };
export const S13_HEROS = motDe('L13', 'sauvé');
export const S13_MEURTRIER = motDe('L13', 'meurtrier');
export const S13_HAUSSE = S13_MEURTRIER + 22;
/** points du monde derrière les étiquettes (pour diriger le regard de Mondo) */
const vise = (x: number, y: number, f: number): V3 => ancreEcran(camS13(f), x, y, 3).centre;
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS13,
  depuis: S.from,
  ecran: ECRAN_MONDO,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  retard: 0.5,
  faceCamera: 0.3,
  gestes: [
    G.surgir({ a: S.from + 14, de: [1.6, 0.1, 0], coucou: false }),
    G.exprimer({ debut: S.from + 14, fin: S13_HEROS - 2, expression: 'inquiet' }),
    G.regarder({ debut: S13_HEROS + 2, fin: S13_MEURTRIER - 1, vers: vise(330, 500, S13_HEROS), tete: 1 }),
    G.exprimer({ debut: S13_HEROS + 2, fin: S13_MEURTRIER - 1, expression: 'curieux' }),
    G.regarder({ debut: S13_MEURTRIER + 2, fin: S13_HAUSSE - 2, vers: vise(610, 720, S13_MEURTRIER), tete: 1 }),
    G.exprimer({ debut: S13_MEURTRIER + 2, fin: S13_HAUSSE - 2, expression: 'inquiet' }),
    G.hausser({ a: S13_HAUSSE, fin: S13_HAUSSE + 22 }),
    G.exprimer({ debut: S13_HAUSSE + 32, fin: S.to + 60, expression: 'inquiet' }),
  ],
});

/** coupure ombre / lumière (% de la largeur) : le milieu du visage de Holmes */
const SPLIT = 46;

export const PlanS13: React.FC<{ f: number }> = ({ f }) => {
  const pose = poseChaloupe({ ...REGLAGE, f });
  // lumières du visage, dans le repère de la chaloupe : rose à droite de l'image (côté soleil), bleue à gauche
  const rose = pointMonde([HOLMES.x + 0.9, 1.95, HOLMES.z - 0.9], pose);
  const bleue = pointMonde([HOLMES.x + 0.9, 1.7, HOLMES.z + 0.9], pose);
  return (
    <AbsoluteFill style={{ background: '#2a2a3c' }}>
      <Stage width={W} height={H} cam={camS13(f)} look={LOOK_S13} frame={f} shadowSize={5} shadowCenter={pointMonde([HOLMES.x, 1, HOLMES.z], pose)}>
        <Mer f={f} look="aube" force={FORCE} centre={[pose.position[0], pose.position[2]]} />
        <Chaloupe f={f} {...REGLAGE} lisere={0.3}>
          <FouleChaloupe places={PLACES_CHALOUPE} f={f} vides={VIDES} humeur={0.15} roulis={1.5} />
          <Humain f={S.from + (f - S.from) * 0.4} tenue="holmes" taille={1.06} action="assisRoulis" posture="assis" roulis={0.4} at={[HOLMES.x, HOLMES.y, HOLMES.z]} yaw={90} expr="determine" regard={[0, 0.2]} graine="holmesS13" />
        </Chaloupe>
        <pointLight position={rose} color="#ff9a86" intensity={20} distance={3} decay={1.5} />
        <pointLight position={bleue} color="#3a5cc8" intensity={9} distance={3} decay={1.5} />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      {/* moitié nuit, moitié aube : étalonnage partagé, coupure douce au milieu du visage (fixe à l'écran : jamais de violet) */}
      <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(34,62,150,0.62) 0%, rgba(34,62,150,0.5) ${SPLIT - 9}%, rgba(34,62,150,0) ${SPLIT + 1}%)`, mixBlendMode: 'multiply' }} />
      <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(255,150,110,0) ${SPLIT - 1}%, rgba(255,150,110,0.34) ${SPLIT + 8}%, rgba(255,170,120,0.22) 100%)`, mixBlendMode: 'screen' }} />
    </AbsoluteFill>
  );
};
