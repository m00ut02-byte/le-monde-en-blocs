import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { LumiereMondo, MondoGuideProps } from '../../../marque';
import { Pelleteuse } from '../../../pont/objets/index';
import { LOOK_PRAIRIE, Prairie } from '../../decors/index';
import { CielEtoile, GlobeTunnels, LOOK_GLOBE_TUNNELS, ROTATION_TRAIT, TRAIT_S01, camGlobeTunnels } from '../../objets/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { PELLE, cadrer, doux, freine, im, mel, rapprocher, sat, viser } from './commun';

// S01 — L'ACCROCHE. La prairie vue du nord-est : le trou carré tout noir en bas du cadre, le voyageur planté sur la
// margelle sud, penché, qui pousse un caillou du pied sur « trou » (il tombe sans jamais toucher le fond), puis tend
// l'oreille ; derrière lui la pelleteuse jaune vide son dernier godet. Sur « à travers la Terre », coupe et plongée
// arrière dans l'espace : le globe, qu'un trait lumineux transperce de part en part. Mondo (moment 1) pose la
// question à gauche, sous le hook ; devant le globe transpercé il sursaute, puis regarde son corps de planète, inquiet.

const PLAN = SHOTS.S01;
const L01 = ligne('L01');

// ——— le minutage ———
/** le pied pousse le caillou (départ du son) : juste avant « trou » */
export const CAILLOU_S01 = motDe('L01', 'trou') - 2;
/** la coupe vers l'espace, sur « à travers » */
export const COUPE_GLOBE_S01 = motDe('L01', 'à') - 3;
/** le trait entre dans le globe, puis en ressort */
export const TRAIT_S01_DEBUT = motDe('L01', 'travers') + 2;
export const TRAIT_S01_SORTIE = TRAIT_S01_DEBUT + im(sons.zip_globe.repere_s.sortie);
const RECUL = 15;

// ——— la prairie ———
/** le voyageur sur la margelle sud (dessus à 0,25), face au nord */
const VOYAGEUR: V3 = [0, 0.25, 1.8];
const CLES_PENCHE = { penche: 5, caillou: CAILLOU_S01, ecoute: CAILLOU_S01 + 18, releve: 100000 };
const TETE: V3 = [0, 1.72, 1.55];
// Caméra au nord-est (sa tête se tourne vers l'est pour tendre l'oreille), en légère plongée : le trou noir en bas.
const CAM_P0 = cadrer(TETE, [520, 830], 201, 14, 5.9, 44, 0.6);
const CAM_P1 = cadrer(TETE, [530, 800], 199, 17, 5.5, 44, 0.6);
function camPrairie(f: number): Cam {
  return mixCam(CAM_P0, CAM_P1, doux((f - 8) / (COUPE_GLOBE_S01 - 8)));
}
/** la pelleteuse finit son coup : godet plein en l'air, elle le vide devant elle, le bras revient */
const cyclePelle = (f: number) => 0.46 + 0.54 * sat(f / 72);

// ——— le globe ———
const CAM_G1 = viser(camGlobeTunnels({ lat: -22, recul: 1.27, monte: 0 }), [0, 0, 0], [592, 1030]);
const CAM_G0 = rapprocher(CAM_G1, 0.5);
const CAM_G2 = rapprocher(CAM_G1, 1.05);
function camGlobe(f: number): Cam {
  const l = f - COUPE_GLOBE_S01;
  return l < RECUL ? mixCam(CAM_G0, CAM_G1, freine(l / RECUL)) : mixCam(CAM_G1, CAM_G2, doux((l - RECUL) / (PLAN.to - COUPE_GLOBE_S01 - RECUL)));
}
export function camS01(f: number): Cam {
  return f < COUPE_GLOBE_S01 ? camPrairie(f) : camGlobe(f);
}

// ——— Mondo ———
const ECRAN_MONDO = { x: 132, y: 775, largeur: 196 };
/** dans l'espace : plus de lumière propre, pour qu'il reste bien bleu sur le fond noir */
const LUMIERE_ESPACE: LumiereMondo = { ...LUMIERE_MONDO.studio, propre: 1.05 };
const GESTES_PRAIRIE = [G.regarder({ debut: CAILLOU_S01 - 3, fin: CAILLOU_S01 + 22, vers: [0, -1.5, 0.8] as V3 })];
const GESTES_GLOBE = [
  G.regarder({ debut: COUPE_GLOBE_S01, fin: TRAIT_S01_SORTIE, vers: [0, 0, 0] as V3 }),
  G.sursauter({ a: TRAIT_S01_SORTIE, force: 0.8, duree: 10 }),
  G.pencher({ debut: TRAIT_S01_SORTIE + 7, fin: PLAN.to + 12, expression: 'inquiet' }),
];
export function mondoS01(f: number): MondoGuideProps {
  return f < COUPE_GLOBE_S01
    ? { f, cam: camPrairie, depuis: PLAN.from, ecran: ECRAN_MONDO, voix: L01, lumiere: LUMIERE_MONDO.desert, gestes: GESTES_PRAIRIE, ombre: false, retard: 0.4 }
    : { f, cam: camGlobe, depuis: COUPE_GLOBE_S01, ecran: { ...ECRAN_MONDO, distance: 120 }, voix: L01, lumiere: LUMIERE_ESPACE, gestes: GESTES_GLOBE, ombre: false, retard: 0 };
}

export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS01(f);
  if (f < COUPE_GLOBE_S01)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={cam} look={LOOK_PRAIRIE} frame={f} shadowSize={13} shadowCenter={[-1, 0, 3]}>
          <Prairie f={f} />
          <Humain f={f} action="pencheTrou" cles={CLES_PENCHE} tenue="voyageur" at={VOYAGEUR} yaw={180} graine="zoe" />
          <Pelleteuse {...PELLE} f={f} cycle={cyclePelle(f)} dureeCycle={134} angleDeverse={14} />
          <MondoGuide {...mondoS01(f)} />
        </Stage>
      </AbsoluteFill>
    );
  const trace = mel(0, 1, sat((f - TRAIT_S01_DEBUT) / (TRAIT_S01_SORTIE - TRAIT_S01_DEBUT)));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_GLOBE_TUNNELS} frame={f} shadowSize={120}>
        <CielEtoile cam={cam} axe={[CAM_G1.target[0] - CAM_G1.pos[0], CAM_G1.target[1] - CAM_G1.pos[1], CAM_G1.target[2] - CAM_G1.pos[2]]} ouverture={40} n={5200} />
        <GlobeTunnels f={f} rotation={ROTATION_TRAIT + (f - COUPE_GLOBE_S01) * 0.0012} tunnels={[{ ...TRAIT_S01, trace }]} />
        <MondoGuide {...mondoS01(f)} />
      </Stage>
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
export const CUES_S01: Cue[] = [
  { id: 's01_oiseaux', image: PLAN.from, son: 'oiseaux_prairie', note: 'fond de la prairie, en boucle jusqu’à la coupe vers l’espace (image COUPE_GLOBE_S01), à couper net' },
  { id: 's01_mondo', image: PLAN.from, son: 'mondo_apparait', note: 'Mondo est en place dès l’image 0 (pop à 0,26 s)' },
  { id: 's01_pelleteuse', image: PLAN.from, son: 'pelleteuse_creuse', gain_db: -8, note: 'la pelleteuse vide son godet derrière le voyageur (bas, à couper à la coupe vers l’espace)' },
  { id: 's01_caillou', image: CAILLOU_S01, son: 'caillou_puits', note: 'le pied pousse le caillou : il tombe sans jamais toucher le fond' },
  { id: 's01_recul', image: COUPE_GLOBE_S01 + 6 - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', note: 'plongée arrière dans l’espace : le sommet du souffle tombe 6 images après la coupe' },
  { id: 's01_zip', image: TRAIT_S01_DEBUT, son: 'zip_globe', note: 'le trait transperce le globe (sortie à 0,52 s)' },
];
