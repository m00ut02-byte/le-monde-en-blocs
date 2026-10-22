import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { project } from '../../kit/camera';
import { TINT } from '../../castor/monde';
import { Castor } from '../../castor/Castor';
import { Cue, H, ligne, motAt, SHOTS, W } from '../timing';
import { Habillage } from '../Habillage';
import { BadgeRecord, HudSatellite, LigneMesure } from '../habillage/ui';
import { getMondeC1 } from './c1/monde';
import {
  BADGE_DEBUT_C1,
  BADGE_FIN_C1,
  BADGE_IMPACT_C1,
  camC1,
  DEPART_RECUL_C1,
  HERO_YAW_C1,
  IMPACT_BUCHE_C1,
  lookC1,
  MESURE_DEBUT_C1,
  MESURE_FIN_C1,
  tempsBuche,
} from './c1/camera';
import { NuagesC1 } from './c1/Nuages';

// Chapitre C1 : S01 (hook, la bûche claque), S02 (grand recul en vrille vers le ciel),
// S03 (vue satellite, mesure 800 m le long de l'arc, badge « record du monde »), qui se pose sur une
// vue de dessus stable centrée sur le barrage (C2 continue de monter depuis camFinC1()).
// f = image GLOBALE. Une seule <Stage> : les trois plans sont un seul mouvement de caméra continu.

export { IMPACT_BUCHE_C1, camC1, camFinC1, MESURE_DEBUT_C1, MESURE_FIN_C1, BADGE_DEBUT_C1, BADGE_IMPACT_C1, BADGE_FIN_C1, tempsBuche } from './c1/camera';
export { getMondeC1 } from './c1/monde';

/** Hauteur du badge « record du monde » : sous le titre du HUD et le bout haut de la mesure. */
const BADGE_Y = 610;

/** Aperçu de contrôle : `--props='{"chap":"C1","habillage":1}'` pose l'habillage global par-dessus. */
const apercuHabillage = (): boolean => {
  try {
    return Boolean((getInputProps() as { habillage?: unknown }).habillage);
  } catch {
    return false;
  }
};

export const C1: React.FC<{ f: number }> = ({ f }) => {
  const monde = getMondeC1();
  const cam = camC1(f);
  const look = lookC1(f);
  const s03 = f >= SHOTS.S03.from;
  const points = s03 ? monde.damPath.map((p) => project(cam, p, W, H)) : [];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f}>
        <VoxelWorld grid={monde.grid} tint={TINT} />
        <Castor f={tempsBuche(f)} action="poseBuche" at={monde.hero} yaw={HERO_YAW_C1} graine="heros" />
        <NuagesC1 f={f} />
      </Stage>
      {s03 ? (
        <>
          <HudSatellite f={f} debut={SHOTS.S03.from} fin={SHOTS.S03.to} />
          <LigneMesure f={f} points={points} debut={MESURE_DEBUT_C1} fin={MESURE_FIN_C1} valeur={800} unite="m" sortie={SHOTS.S03.to} />
          <BadgeRecord f={f} debut={BADGE_DEBUT_C1} fin={BADGE_FIN_C1} y={BADGE_Y} />
        </>
      ) : null}
      {apercuHabillage() ? <Habillage f={f} impact={IMPACT_BUCHE_C1} /> : null}
    </AbsoluteFill>
  );
};

/**
 * Repères sonores du chapitre (images GLOBALES, noms de src/blocs/barrage/sons.json).
 * Tout est calculé depuis la voix (prise ElevenLabs) : impact sur « castors », décollage sur « depuis »,
 * tracé sur « 800 », ding sur « mètres », badge sur « plus ».
 */
export const CUES_C1: Cue[] = [
  // S01 — ambiance du lac sous le hook, le geste, l'impact
  { id: 'c1_ambiance_lac', image: SHOTS.S01.from, son: 'ambiance_marais_boreal', gain_db: -6, note: `ambiance de fond S01-S02 : fondu de sortie de ${SHOTS.S02.from + 10} à ${SHOTS.S03.from}` },
  { id: 'c1_swing', image: IMPACT_BUCHE_C1 - 11, son: 'swing_buche', note: 'le fichier finit pile sur l’impact (0,36 s = 11 images)' },
  { id: 'c1_impact', image: IMPACT_BUCHE_C1, son: 'impact_buche', note: `dans le creux entre « cas- » et « -tors » (L01) ; « se voit » suit ${motAt('L01', 4) - IMPACT_BUCHE_C1} images après : queue courte` },
  { id: 'c1_craque', image: IMPACT_BUCHE_C1, son: 'craquement_branches', gain_db: -4 },
  { id: 'c1_eclats', image: IMPACT_BUCHE_C1 + 1, son: 'eclats', gain_db: -6 },
  { id: 'c1_huard', image: IMPACT_BUCHE_C1 + 8, son: 'huard', gain_db: -8, note: 'cri lointain du lac pendant la fin du hook' },
  // S02 — le grand recul (whoosh calé sur la durée de S02 : sommet à l'arrivée sur la vue satellite) puis le vent d'altitude
  { id: 'c1_whoosh', image: SHOTS.S02.from, son: 'whoosh_envol', note: `départ réel de la caméra à ${DEPART_RECUL_C1}, coup de fouet vers ${motAt('L01', 7)} (« l’espace »), arrivée (sommet du souffle) à ${SHOTS.S03.from} = S02 de ${SHOTS.S02.to - SHOTS.S02.from} images` },
  { id: 'c1_vent', image: SHOTS.S02.from + 14, son: 'vent_altitude', gain_db: -4, note: `boucle : fondu d'entrée 12 images, continue sous S03 (−6 dB de plus pendant la voix L02), à prolonger par C2 (montée vers l'espace)` },
  // S03 — interface satellite, mesure, badge
  { id: 'c1_radio', image: SHOTS.S03.from, son: 'radio_souffle', gain_db: -2, note: `HUD satellite : S03 ne dure plus que ${SHOTS.S03.to - SHOTS.S03.from} images, fondu de sortie de ${SHOTS.S03.to - 12} à ${SHOTS.S03.to}` },
  { id: 'c1_tics', image: MESURE_DEBUT_C1, son: 'tics_mesure', note: `couper à ${MESURE_FIN_C1} (arrivée de la mesure, ${MESURE_FIN_C1 - MESURE_DEBUT_C1} images de tracé)` },
  { id: 'c1_ding', image: MESURE_FIN_C1, son: 'ding', note: '« 800 m » atteint, pendant « mètres »' },
  { id: 'c1_badge', image: BADGE_IMPACT_C1, son: 'repere_carte', note: `impact du badge RECORD DU MONDE sur « plus » (L02) ; le badge sort de ${BADGE_FIN_C1} à ${SHOTS.S03.to}` },
  { id: 'c1_badge_brille', image: BADGE_IMPACT_C1 + 16, son: 'etincelle', gain_db: -8, note: `reflet qui traverse le badge ; fondu de sortie de ${BADGE_FIN_C1} à ${ligne('L03').from} (le badge sort, ne pas déborder sur L03)` },
];
