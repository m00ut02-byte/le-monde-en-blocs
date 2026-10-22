import React from 'react';
import type { V3 } from '../../kit/camera';
import { BancsNuages, BrumeMer, LuneVoilee, Pluie } from './mer/ciel';
import { MER_U, NB_MASQUES, geometrieOcean, materiauOcean } from './mer/ocean';
import { NomLookMer, STYLE_MER } from './mer/looks';
import { SoleilBrume } from '../../pont/decors/londres/brume';

// LA MER de la vidéo 11 : océan jusqu'à l'horizon (eau du kit soulevée par la houle partagée de houle.ts, écume des
// crêtes, chemin de reflets sous la lune), lune voilée et nuages, brume basse, pluie. Trois looks : nuit, tempête, aube.
// À poser dans un <Stage look={LOOK_MER_…} frame={f}> (frame = image GLOBALE, pour que l'eau ne saute pas d'un plan à l'autre).

export { TroisMats, NavireLointain, LANTERNES_TROIS_MATS, demiLargeur as demiLargeurTroisMats, hauteurPont as hauteurPontTroisMats } from './mer/navires';
export type { PropsTroisMats, PropsNavireLointain } from './mer/navires';
export { Iceberg, Glacon, GLACON, poseGlacon, HAUTEUR_ICEBERG } from './mer/glace';
export type { PropsIceberg, PropsGlacon } from './mer/glace';
export { LOOK_MER_NUIT, LOOK_MER_TEMPETE, LOOK_MER_AUBE, LOOKS_MER, STYLE_MER, REPERES_MER, DIR_LUNE, DIR_SOLEIL_AUBE } from './mer/looks';
export type { NomLookMer } from './mer/looks';
export { BrumeMer, LuneVoilee, Pluie, BancsNuages } from './mer/ciel';

/** Zone où l'eau de mer est retirée (intérieur d'une coque). Repère : X vers la proue. */
export type MasqueMer = {
  /** centre de la coque (monde) */
  x: number;
  z: number;
  /** cap en degrés (0 = proue vers +X, 90 = vers −Z), comme le lacet des bateaux */
  lacet?: number;
  /** longueur et largeur INTÉRIEURES (m) ; la forme s'effile aux deux bouts */
  L: number;
  l: number;
};
/** Masque de la chaloupe du contrat (9 × 2,6 m, coque de 0,1 m d'épaisseur) posée en (x, z). */
export const masqueChaloupe = (x = 0, z = 0, lacet = 0): MasqueMer => ({ x, z, lacet, L: 8.8, l: 2.4 });
/** Masque du canot du capitaine (4,5 × 1,6 m). */
export const masqueCanot = (x: number, z: number, lacet = 0): MasqueMer => ({ x, z, lacet, L: 4.3, l: 1.4 });

export type PropsMer = {
  /** image GLOBALE (houle, nuages, pluie) */
  f: number;
  /** 'nuit' (défaut), 'tempete', 'aube' : astre, nuages, couleur de la brume, force par défaut */
  look?: NomLookMer;
  /** houle 0 (mer d'huile) → 1 (tempête) ; défaut selon le look (nuit 0,55, tempête 1, aube 0,12). PASSER LA MÊME aux bateaux. */
  force?: number;
  /** pluie 0…1 (traits + impacts autour de `centre`) ; défaut 0 */
  pluie?: number;
  /** brume basse 0…1,5 ; défaut 1 */
  brume?: number;
  /** centre de la zone détaillée (houle pleine jusqu'à 250 m, puis aplatie) : la cible de la caméra ; défaut [0, 0] */
  centre?: [number, number];
  /** rayon intérieur de la brume (m) : les anneaux plus petits sont omis (gros plan au-dessus d'un sujet lointain) */
  brumeRayonMin?: number;
  /** coques à vider de leur eau (3 au plus) */
  masques?: MasqueMer[];
  /** astre visible : défaut selon le look (lune voilée la nuit, soleil levant à l'aube, rien en tempête) ; false = aucun */
  astre?: boolean;
  /** voile nuageux devant la lune (0…1) ; défaut selon le look */
  voile?: number;
  /** écume des crêtes (multiplicateur, défaut 1) */
  ecume?: number;
  /** hauteur (y) de la pluie : centre du volume ; défaut 0 */
  hauteurPluie?: number;
};

export const Mer: React.FC<PropsMer> = ({ f, look = 'nuit', force, pluie = 0, brume = 1, centre = [0, 0], brumeRayonMin = 0, masques = [], astre = true, voile, ecume = 1, hauteurPluie = 0 }) => {
  const st = STYLE_MER[look];
  const F = force ?? st.force;
  const U = MER_U;
  U.uMerT.value = f / 30;
  U.uMerForce.value = F;
  U.uMerCentre.value.set(centre[0], centre[1]);
  U.uMerAstre.value.set(st.astre[0], st.astre[1], st.astre[2]).normalize();
  U.uMerAstreCol.value.set(st.astreCol);
  U.uMerAstreForce.value = astre ? st.astreForce * (look === 'nuit' ? 1 - 0.5 * (voile ?? st.voile) : 1) : 0;
  U.uMerEcume.value = ecume;
  for (let i = 0; i < NB_MASQUES; i++) {
    const m = masques[i];
    if (!m) {
      U.uMerMasqueB.value[i].set(1, 1, 0, 0);
      continue;
    }
    const a = ((m.lacet ?? 0) * Math.PI) / 180;
    // repère du bateau : rotation de −lacet autour de Y (même convention que <group rotation-y={lacet}>)
    U.uMerMasqueA.value[i].set(m.x, m.z, Math.cos(a), Math.sin(a));
    U.uMerMasqueB.value[i].set(m.L / 2, m.l / 2, 1, 0);
  }
  const mat = materiauOcean();
  const geo = geometrieOcean();
  return (
    <group>
      <mesh geometry={geo} material={mat} position={[centre[0], 0, centre[1]]} receiveShadow renderOrder={1} frustumCulled={false} />
      {astre && st.lune ? (
        <LuneVoilee dir={st.astre} f={f} voile={voile ?? st.voile} couleur={st.astreCol} nuages={st.nuages} nuagesBord={st.nuagesBord} />
      ) : null}
      {astre && look === 'aube' ? <SoleilBrume dir={st.astre} couleur={st.astreCol} force={0.28} /> : null}
      <BancsNuages f={f} couleur={st.nuages} bord={st.nuagesBord} astre={st.astre} opacite={look === 'tempete' ? 0.95 : look === 'aube' ? 0.55 : 0.75} />
      <BrumeMer f={f} couleur={st.brume} force={brume * (look === 'tempete' ? 1.3 : look === 'aube' ? 0.25 : 1)} centre={centre} rayonMin={brumeRayonMin} />
      {pluie > 0 ? <Pluie f={f} pluie={pluie} centre={[centre[0], hauteurPluie, centre[1]] as V3} force={F} /> : null}
    </group>
  );
};
