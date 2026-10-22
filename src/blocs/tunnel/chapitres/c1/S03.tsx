import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam, project, shake } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { Pelleteuse } from '../../../pont/objets/index';
import { LOOK_PRAIRIE, Prairie } from '../../decors/index';
import { ETIQUETTE_IMPACT, EtiquetteRecord } from '../../habillage/index';
import { CAM_COUPE, CielEtoile, LOOK_COUPE, REPERES_COUPE, TerreCoupe } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { CAM_ENTIERE } from './S02';
import { PELLE, cadrer, doux, freine, im, mel, rapprocher, sat, viser } from './commun';

// S03 — LE RECORD. Zoom vif sur le haut de la coupe : une petite tour de forage surgit sur la croûte et son trou
// minuscule descend en hoquetant ; « RECORD : 12 KM » claque sur « 12 ». Sur « À peine », recul rapide : la coupe
// entière revient, on ne voit presque plus le forage. Sur « égratignure », insert dans la prairie : la pelleteuse
// laisse retomber son bras, découragée.

const PLAN = SHOTS.S03;

// ——— le minutage ———
const ZOOM = 12;
/** la tour surgit (début du son du petit moteur) */
export const FORAGE_S03 = PLAN.from + 7;
/** l'étiquette « RECORD : 12 KM » */
export const RECORD_S03 = motDe('L03', '12');
/** le recul, sur « À peine » */
export const RECUL_S03 = motDe('L03', 'À') - 2;
const RECUL = 11;
/** l'insert de la pelleteuse, sur « égratignure » */
export const INSERT_S03 = motDe('L03', 'égratignure');

/** la tour (0 → 0,4) puis le trou qui descend, avec un hoquet (le son hoquette à 1,4 s) */
export function forageS03(f: number): number {
  const l = f - FORAGE_S03, hoquet = im(sons.forage_minuscule.repere_s.hoquet);
  if (l < 12) return 0.4 * freine(l / 12);
  if (l < hoquet) return mel(0.4, 0.84, (l - 12) / (hoquet - 12));
  return mel(0.84, 1, doux((l - hoquet - 5) / 12));
}

// ——— les caméras ———
/** gros plan du forage : le pied de la tour vers le milieu de l'image, l'étiquette au-dessus */
const CAM_FORAGE_0 = viser(rapprocher(CAM_COUPE.forage, 0.54), REPERES_COUPE.forage, [450, 1000]);
const CAM_FORAGE_1 = viser(rapprocher(CAM_COUPE.forage, 0.5), REPERES_COUPE.forage, [450, 1010]);
const CAM_LOIN = viser(rapprocher(CAM_COUPE.entiere, 0.96), REPERES_COUPE.centre, [545, 1035]);
// l'insert : la pelleteuse vue de l'est, de trois quarts, le bras vers la droite
const CABINE: V3 = [PELLE.position[0], 1.5, PELLE.position[2]];
const CAM_PELLE_0 = cadrer(CABINE, [340, 885], 270, 6, 15.2, 40, 0.5);
const CAM_PELLE_1 = cadrer(CABINE, [340, 875], 270, 6, 14.4, 40, 0.5);
export function camS03(f: number): Cam {
  if (f >= INSERT_S03) return mixCam(CAM_PELLE_0, CAM_PELLE_1, doux((f - INSERT_S03) / (PLAN.to - INSERT_S03)));
  if (f >= RECUL_S03) return mixCam(mixCam(CAM_FORAGE_1, CAM_ENTIERE, freine((f - RECUL_S03) / RECUL)), CAM_LOIN, sat((f - RECUL_S03) / (INSERT_S03 - RECUL_S03)));
  const l = f - PLAN.from;
  const zoom = l < ZOOM ? mixCam(CAM_ENTIERE, CAM_FORAGE_0, doux(l / ZOOM)) : mixCam(CAM_FORAGE_0, CAM_FORAGE_1, doux((l - ZOOM) / (RECUL_S03 - PLAN.from - ZOOM)));
  return shake(zoom, f, RECORD_S03 + ETIQUETTE_IMPACT, 0.05, 10, 9);
}
/** le bras retombe (pose de repos → godet au sol), rebondit un peu */
const cyclePelle = (f: number) => {
  const l = f - INSERT_S03 - 3;
  return l <= 0 ? 0 : 0.19 * freine(l / 11) - 0.02 * Math.exp(-Math.max(0, l - 11) / 4) * Math.sin(Math.max(0, l - 11) * 0.9);
};

export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS03(f);
  if (f >= INSERT_S03)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={cam} look={LOOK_PRAIRIE} frame={f} shadowSize={13} shadowCenter={[-4, 0, 8]}>
          <Prairie f={f} />
          <Pelleteuse {...PELLE} f={f} cycle={cyclePelle(f)} sable={0} />
        </Stage>
      </AbsoluteFill>
    );
  const tour = project(cam, REPERES_COUPE.tourForage, W, H);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_COUPE} shadowSize={14} frame={f}>
        <CielEtoile cam={cam} axe={[0, 0, -1]} ouverture={36} n={5200} />
        <TerreCoupe f={f} trace={1} pulse={0.7} forage={forageS03(f)} />
      </Stage>
      <EtiquetteRecord f={f} x={Math.min(600, Math.max(480, tour.x))} y={tour.y - 14} debut={RECORD_S03} fin={RECUL_S03 - 4} />
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
export const CUES_S03: Cue[] = [
  { id: 's03_zoom', image: PLAN.from + ZOOM - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'zoom vif sur le haut de la coupe (arrivée à la fin du zoom)' },
  { id: 's03_forage', image: FORAGE_S03, son: 'forage_minuscule', note: 'la petite tour surgit, son moteur ridicule ; hoquet à 1,4 s (le trou s’arrête), « pff » à 2,18 s' },
  { id: 's03_record', image: RECORD_S03 + ETIQUETTE_IMPACT, son: 'tampon_claque', note: '« RECORD : 12 KM » claque sur « 12 »' },
  { id: 's03_recul', image: RECUL_S03 + RECUL - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'recul rapide sur « À peine » : on ne voit presque plus le forage' },
  { id: 's03_pelleteuse', image: INSERT_S03 + 3 - im(sons.pelleteuse_creuse.repere_s.vide), son: 'pelleteuse_creuse', gain_db: -9, note: 'insert : le bras de la pelleteuse retombe (le « vide » du son à 2,95 s tombe sur la chute du bras) ; très bas, à n’ouvrir qu’à partir de l’insert' },
];
