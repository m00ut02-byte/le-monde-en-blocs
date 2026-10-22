import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Cam, V3, mixCam, shake } from '../../../kit/camera';
import { MACHONNE, Wombat, capVers, reperesWombat } from '../../../persos/Wombat';
import type { EtapeWombat, WombatProps } from '../../../persos/Wombat';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Bush, REPERES_BUSH as RB } from '../../decors/Bush';
import { COTE_CUBE, Cube, DUREE_POP } from '../../objets/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { Caillou, EclatsPop, Touffe, cadrer, crepusculeCubes, devant, doux, im, sat } from './commun';

// S01 — L'ACCROCHE. Gros plan au ras du sol, crépuscule doré. Dès l'image 0 : le wombat, de trois quarts face, mâchonne
// sa touffe d'herbe ; derrière lui, sur la pierre plate, trois cubes bruns bien alignés. Mondo, à gauche, dit la
// phrase. Sur « fait » le wombat lève le nez et sifflote, l'air de rien ; sur « cubes » : « pop », un quatrième cube
// surgit au bout de la rangée, juste derrière lui (la lune de Mondo le désigne, Mondo sursaute puis rit). Le wombat
// jette un œil par-dessus son épaule… puis nous regarde, l'air innocent.

const PLAN = SHOTS.S01;
const L01 = ligne('L01');

// ——— le minutage (tout vient des mots) ———
/** LE « pop » : le quatrième cube surgit sur « cubes » (c'est aussi le choc du hook) */
export const POP_S01 = motDe('L01', 'cubes');
/** il lâche sa touffe et lève le nez en sifflotant sur « fait » (avant que la mastication ne replonge la tête) */
const SIFFLE = Math.min(motDe('L01', 'fait'), PLAN.from + MACHONNE.reprise - MACHONNE.plonge - 3);
/** les yeux filent vers l'arrière juste après le pop, la tête suit */
const COUP_OEIL = POP_S01 + 2;
/** puis il se retourne vers nous */
const REGARD_CAMERA = POP_S01 + 12;

// ——— la scène ———
const RANGEE = RB.vedette.rangee;
/** le quatrième cube naît au bout OUEST de la rangée : le plus près de sa croupe */
const PLACE_POP = RANGEE[0];
const DEJA_LA = [RANGEE[1], RANGEE[2], RANGEE[3]];
/** petits travers de chaque cube (degrés) : une rangée soignée, mais pas tirée au cordeau */
export const LACETS_RANGEE = [9, -7, 5, -11];
export const GRAINES_RANGEE = [3, 0, 5, 2];

const WOMBAT_AT: V3 = RB.vedette.wombat;
const WOMBAT_LACET = RB.vedette.wombatLacet;

// ——— la caméra ———
// Longue focale au ras de l'herbe : le wombat au centre gauche, la rangée à droite derrière lui, le haut du cadre
// calme (ciel doré, bois lointain) pour le hook. Elle avance très lentement ; un petit choc sur le pop.
const CORPS: V3 = [WOMBAT_AT[0], 0.38, WOMBAT_AT[2]];
const CAM_0 = cadrer(CORPS, [476, 1010], -5, 3.2, 8.4, 34, 0.9);
const CAM_1 = cadrer(CORPS, [484, 1004], -3.6, 3.0, 7.8, 34, 0.9);
export function camS01(f: number): Cam {
  const u = sat((f - PLAN.from) / (PLAN.to - PLAN.from));
  const cam = mixCam(CAM_0, CAM_1, doux(u * 0.92 + 0.04));
  return shake(cam, f, POP_S01, 0.012, 9, 10);
}

/** crépuscule doré du bush, tel quel */
const LOOK: Look = crepusculeCubes(RB.look('crepuscule', CAM_0));

// ——— le wombat ———
const BASE_WOMBAT: WombatProps = { f: 0, at: WOMBAT_AT, yaw: WOMBAT_LACET, graine: 'vedette', cubeSur: RB.vedette.yDessus, cote: 1 };
const CAP_CAMERA = capVers(BASE_WOMBAT, CAM_1.pos);
const SUITE: EtapeWombat[] = [
  [0, 'machonne'],
  [SIFFLE - PLAN.from, 'innocent', { epaule: COUP_OEIL - SIFFLE, cote: 1 }],
  [REGARD_CAMERA - PLAN.from, 'camera', { cap: CAP_CAMERA, cote: 1 }],
];
const propsWombat = (f: number): WombatProps => ({ ...BASE_WOMBAT, f: f - PLAN.from, suite: SUITE });

// ——— Mondo ———
// En place dès l'image 0, à gauche sous le hook. Il dit la phrase ; sur « cubes » sa lune désigne la rangée,
// il écarquille les yeux (le pop), puis rit.
/** la lune vise au-dessus de la rangée : elle passe par-dessus la tête du wombat, sans la masquer */
const CIBLE_MONDO: V3 = [PLACE_POP[0] + 0.25, PLACE_POP[1] + 0.75, PLACE_POP[2]];
const ECRAN_MONDO = { x: 150, y: 836, largeur: 186 };
const GESTES_MONDO = [
  G.regarder({ debut: motDe('L01', 'animal'), fin: motDe('L01', 'monde') + 6, vers: [WOMBAT_AT[0], 0.5, WOMBAT_AT[2]] as V3 }),
  G.pointer({ a: POP_S01 - 2, fin: PLAN.to + 12, cible: CIBLE_MONDO, portee: 1.35, grossit: 1.7 }),
  G.rebondir({ a: POP_S01 + 1, surprise: 8, joie: 30 }),
];
export function mondoS01(f: number): MondoGuideProps {
  return { f, cam: camS01, depuis: PLAN.from, ecran: ECRAN_MONDO, voix: L01, lumiere: LUMIERE_MONDO.soir, gestes: GESTES_MONDO, ombre: false, retard: 0.4 };
}

// ——— le premier plan : herbe sèche et caillou au ras de l'objectif, sous la bande des sous-titres ———
type Meuble = { type: 'touffe' | 'caillou'; at: V3; h?: number; n?: number; graine: number; lacet?: number };
const PREMIER_PLAN: Meuble[] = [
  { type: 'touffe', at: devant(CAM_1, 4.3, -0.62), h: 0.24, n: 14, graine: 1 },
  { type: 'touffe', at: devant(CAM_1, 3.9, -0.36), h: 0.15, n: 10, graine: 2 },
  { type: 'caillou', at: devant(CAM_1, 4.05, 0.3), graine: 31, lacet: 18 },
  { type: 'touffe', at: devant(CAM_1, 4.4, 0.62), h: 0.2, n: 12, graine: 4 },
  { type: 'touffe', at: devant(CAM_1, 3.7, 0.05), h: 0.11, n: 9, graine: 5 },
  { type: 'touffe', at: devant(CAM_1, 3.5, -0.62), h: 0.16, n: 10, graine: 6 },
  { type: 'touffe', at: devant(CAM_1, 3.45, 0.55), h: 0.14, n: 9, graine: 7 },
  { type: 'touffe', at: devant(CAM_1, 3.1, -0.2), h: 0.1, n: 8, graine: 8 },
];

export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS01(f);
  const w = propsWombat(f);
  // la touffe qu'il broute, devant son museau : elle frémit quand il mâche, se redresse quand il la lâche
  const touffe = RB.vedette.touffe;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} {...RB.ombres(CAM_0)}>
        <Bush lumiere="crepuscule" />
        {DEJA_LA.map((p, i) => (
          <Cube key={i} position={p} lacet={LACETS_RANGEE[i + 1]} graine={GRAINES_RANGEE[i + 1]} />
        ))}
        <Cube position={PLACE_POP} lacet={LACETS_RANGEE[0]} graine={GRAINES_RANGEE[0]} apparition={(f - POP_S01) / DUREE_POP} />
        <EclatsPop f={f} depart={POP_S01 + 1} at={[PLACE_POP[0], PLACE_POP[1] + COTE_CUBE * 0.6, PLACE_POP[2] + 0.05]} />
        <Wombat {...w} />
        <Touffe f={f} at={touffe} h={0.26} n={12} graine={11} rayon={0.08} vent={f < SIFFLE ? 1.5 : 1} />
        {PREMIER_PLAN.map((m, i) => (m.type === 'touffe' ? <Touffe key={i} f={f} at={m.at} h={m.h} n={m.n} graine={m.graine} /> : <Caillou key={i} at={m.at} graine={m.graine} lacet={m.lacet} />))}
        <MondoGuide {...mondoS01(f)} />
      </Stage>
    </AbsoluteFill>
  );
};

/** où est la truffe du wombat à l'image f (pour un éventuel calque) */
export const museauS01 = (f: number): V3 => reperesWombat(propsWombat(f)).museau;

// ——— les repères sonores ———
export const CUES_S01: Cue[] = [
  { id: 's01_ambiance', image: PLAN.from, son: 'ambiance_crepuscule', note: 'fond du bush au crépuscule, en boucle jusqu’à la fin de S02' },
  { id: 's01_machonne', image: PLAN.from + 1, son: 'machonne_herbe', note: 'premier son de la vidéo : il mâchonne sa touffe (2,55 s)' },
  { id: 's01_pop', image: POP_S01 - im(sons.pop_a.repere_s.pop), son: 'pop_a', note: 'LEITMOTIV : le 4e cube surgit sur « cubes » (choc du hook)' },
  { id: 's01_grognement', image: REGARD_CAMERA + 5, son: 'grognement_content', note: 'il nous regarde, l’air de rien' },
];
