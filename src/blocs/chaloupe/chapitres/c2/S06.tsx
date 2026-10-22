import React from 'react';
import { SHOTS, motDe } from '../../timing';
import { LOOK_MER_NUIT, PLACES_CHALOUPE, pointMonde } from '../../decors/index';
import { FouleChaloupe, Plouf } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { BASCULE_CLES, MAIN_EPAULE_CLES } from '../../../persos/Humain';
import { LanterneBord, LueurLanterne, SceneChaloupe, camBord, cl, degage, pose } from './commun';
import { EAU_NUIT, FORCE_NUIT, MERE_S05 } from './S05';

// S06 — « Un marin, Alexander Holmes, obéit. Un par un, il pousse des passagers dans l'eau glacée. »
// A : Holmes en contre-plongée, il se lève à la poupe, mâchoire serrée, la lanterne du second sur le visage.
// B : plan serré DANS la chaloupe, sous la ligne du plat-bord : la main de Holmes sur l'épaule d'un homme (place 14),
//     l'homme bascule en arrière derrière le plat-bord et sort du cadre (rien de la mer près de la coque n'est visible).
// C : face aux passagers : ils détournent les yeux, se cachent le visage ; derrière eux, la gerbe du plouf et les remous.
// Aucune personne dans l'eau, aucun coup : la caméra reste sur les visages (règles TikTok du contrat).

export const VICTIME = 14;
export const S06_INSTANTS = {
  leve: motDe('L06', 'Holmes') - 10,
  epaule: motDe('L06', 'Un', 1) - 4,
  /** l'homme bascule (geste « pousse » de Holmes) */
  pousse: motDe('L06', 'Un', 1) + 8,
};
const I = S06_INSTANTS;
const DE_EPAULE = I.pousse - MAIN_EPAULE_CLES.pousse;
const DE_BASCULE = I.pousse - BASCULE_CLES.pousse;
/** la silhouette a quitté le cadre : coupe sur les visages */
export const SORTI = DE_BASCULE + BASCULE_CLES.sorti;
/** l'eau gicle derrière le plat-bord */
export const PLOUF = SORTI - 6;

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const p = pose(f, FORCE_NUIT);
  if (f < I.epaule) {
    // A : Holmes seul en contre-plongée à 2,8 m (personne devant), il se lève ; la lanterne (main hors champ) éclaire son visage
    const camP: [number, number, number] = [-1.2, 1.15, 1.35];
    const cam = camBord(p, f, { pos: camP, cible: [-3.8, 1.35, 0.58], fov: 44, cible2: [-3.75, 1.5, 0.6], pos2: [-1.4, 1.12, 1.3], focus: 2.8, bokeh: 2 }, cl((f - I.leve) / 30));
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={5}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.6} enfants={false} masque={[0, ...degage(camP, [[-3.86, 0, 0.58]], 0.65, [1])]}
          action={{ 1: { action: 'leve', de: I.leve, expr: 'determine' }, 5: { action: 'assis', expr: 'peur', regard: [-0.6, 0.5] } }} />
        <LanterneBord f={f} position={[-3.25, 2.2, 0.1]} intensite={1.4} tremble={0.25} />
        <LueurLanterne f={f} position={[-3.1, 1.95, 0.4]} intensite={2.5} portee={2.2} />
      </SceneChaloupe>
    );
  }
  if (f < SORTI) {
    // B : plan moyen depuis bâbord (hors de la coque) : Holmes, l'homme et le plat-bord tribord nets, la mer derrière ;
    // la bascule passe derrière le plat-bord et sort du cadre par le bas (la mer près de la coque reste cachée)
    const camP: [number, number, number] = [-1.7, 1.5, -3.3];
    const cam = camBord(p, f, { pos: camP, cible: [-2.2, 1.25, 0.84], fov: 40, pos2: [-1.75, 1.47, -3.2], cible2: [-2.2, 1.22, 0.88], focus: 4.1, bokeh: 2 }, cl((f - I.epaule) / (SORTI - I.epaule)));
    const action: Partial<Record<number, ConsignePlace>> = {
      [VICTIME]: { action: 'basculer', de: DE_BASCULE, expr: 'peur' },
      1: { action: 'mainEpaule', vers: VICTIME, de: DE_EPAULE, expr: 'determine' },
    };
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={4}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.7} action={action} enfants={false} masque={[0, ...degage(camP, [[-2.2, 0, 0.84]], 0.75, [VICTIME, 1])]} />
        <LanterneBord f={f} position={[-2.75, 2.25, 0.25]} intensite={1.4} tremble={0.3} />
        <LueurLanterne f={f} position={[-2.3, 1.95, -0.1]} intensite={4.5} portee={2.6} tremble={0.3} />
      </SceneChaloupe>
    );
  }
  // C : face au premier rang, les visages se détournent ou se cachent, éclairés ; la gerbe derrière eux, à tribord
  const camP: [number, number, number] = [-7.2, 1.95, 0.9];
  const cam = camBord(p, f, { pos: camP, cible: [-3.0, 0.82, 0.6], fov: 48, pos2: [-6.9, 1.92, 0.88], cible2: [-3.0, 0.84, 0.62], fov2: 44 }, cl((f - SORTI) / (SHOTS.S06.to - SORTI)));
  const action: Partial<Record<number, ConsignePlace>> = {};
  const reactions: [number, 'detourne' | 'cache', number][] = [[10, 'detourne', -1], [9, 'cache', 1], [7, 'detourne', -1], [13, 'detourne', -1], [11, 'cache', 1]];
  reactions.forEach(([i, a, c], k) => (action[i] = { action: a, de: SORTI - 14 + 3 * k, cote: c as 1 | -1 }));
  const plouf = pointMonde([-2.4, 0, 1.6], p);
  return (
    <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={7}
      monde={<Plouf t={cl((f - PLOUF) / 45)} position={[plouf[0], 0, plouf[2]]} f={f} force={FORCE_NUIT} taille={1.2} />}>
      <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.7} action={action} vides={[VICTIME]} enfants={MERE_S05} masque={[0, 1, 5, 32]} />
      <LanterneBord f={f} position={[-5.0, 2.32, 0.35]} intensite={0.9} tremble={0.4} />
      <LueurLanterne f={f} position={[-4.4, 2.1, 0.4]} intensite={3.5} portee={3.5} tremble={0.4} />
    </SceneChaloupe>
  );
};
