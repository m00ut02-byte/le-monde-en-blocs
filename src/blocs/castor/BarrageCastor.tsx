import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from 'remotion';
import { Stage } from '../kit/Stage';
import { VoxelWorld } from '../kit/World';
import { Joint } from '../kit/rig';
import { project, V3 } from '../kit/camera';
import { CREST, damZ, getMonde, TINT } from './monde';
import { camAt, HERO_YAW, shotAt } from './camera';
import { lookAt, reglerEau } from './look';
import { BUCHE_POSEE, BucheCastor, Castor, CLIN_OEIL, IMPACT_POSE_BUCHE } from './Castor';
import { famille } from './famille';
import type { ActionCastor } from './Castor';
import { Habillage, VoixData } from './Habillage';
import { BEATS, H, W } from './timing';
import voixJson from './voix.json';

// Vidéo assemblée du test « barrage de castors » : monde + caméra (camAt) + héros chorégraphié
// plan par plan + famille du plan D + habillage 2D + bande-son mixée (voix comprise).
// Tout est une fonction pure de l'image f ; le minutage vient de timing.ts.

const VOIX_DATA = voixJson as VoixData;

// ——— Héros ———
/** Orientation du héros de A à D : celle de la pose de bûche (la bûche posée reste alignée dessus). */
const YAW_BUCHE = HERO_YAW.A;
/** Début de la pose de bûche : l'impact tombe pile sur BEATS.impactBuche. */
const DEBUT_BUCHE = BEATS.impactBuche - IMPACT_POSE_BUCHE;
/** Début du « regarde la caméra » : le clin d'œil tombe sur BEATS.clinOeil. */
const DEBUT_REGARD = BEATS.clinOeil - CLIN_OEIL;
/**
 * Plan E : on tourne le héros presque face caméra (la caméra est à ≈ 167-171° du héros) ;
 * HERO_YAW.E (155°) le laissait trop de profil, on garde 5° vers la lumière.
 */
const YAW_E = HERO_YAW.E + 8;

type Role = { action: ActionCastor; debut: number; yaw: number };

/** Ce que fait le héros à l'image f (action, image de départ, orientation). */
function roleHeros(f: number): Role {
  // A → D : la pose de bûche, puis il « respire » dans sa pose finale (bûche comprise) — pas de saut de pose
  if (shotAt(f) !== 'E') return { action: 'poseBuche', debut: DEBUT_BUCHE, yaw: YAW_BUCHE };
  return { action: 'regardeCamera', debut: DEBUT_REGARD, yaw: YAW_E };
}

// ——— Famille du plan D : voir famille.ts ———

/** Tracé de la crête du barrage (plan C : la ligne de mesure suit l'arc au lieu de couper par le lac). */
function tracerBarrage(ends: [V3, V3], n = 33): V3[] {
  const x0 = ends[0][0], x1 = ends[1][0];
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    return [x, CREST + 1, damZ(x)] as V3;
  });
}

export const BarrageCastor: React.FC = () => {
  const f = useCurrentFrame();
  const monde = getMonde();
  reglerEau();
  const shot = shotAt(f);
  const cam = camAt(f);
  const heros = roleHeros(f);
  const damPath = useMemo(() => tracerBarrage(monde.damEnds), [monde]);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={lookAt(f)}>
        <VoxelWorld grid={monde.grid} tint={TINT} />
        <Castor f={f - heros.debut} action={heros.action} at={monde.hero} yaw={heros.yaw} graine="heros" />
        {/* la bûche posée en A reste sur le barrage (dans poseBuche, c'est l'action qui la dessine) */}
        {heros.action !== 'poseBuche' ? (
          <Joint at={monde.hero} rot={[0, YAW_BUCHE, 0]}>
            <BucheCastor at={BUCHE_POSEE} />
          </Joint>
        ) : null}
        {shot === 'D'
          ? famille().map((c) => (
              <Castor key={c.graine} f={f - c.debut} action={c.action} at={c.at} yaw={c.yaw} taille={c.taille} graine={c.graine} regard={c.regard} />
            ))
          : null}
      </Stage>
      <Habillage f={f} voix={VOIX_DATA} projeter={(p) => project(cam, p, W, H)} damEnds={monde.damEnds} damPath={damPath} />
      <Audio src={staticFile('blocs/castor/mix.wav')} />
    </AbsoluteFill>
  );
};
