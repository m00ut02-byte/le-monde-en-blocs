import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { E, bump } from '../../../anim/motion';
import { LOOK_TABLE, REPERES_TABLE, TableStudio } from '../../parachute/decors/TableStudio';
import {
  ANCRES_COUPE,
  Autobus,
  AUTOBUS,
  Boulette,
  COTE_CUBE,
  CoupeIntestin,
  Cube,
  Curseur,
  DUREE_POP,
  DUREE_SORTIE_COUPE,
  instantsBoulette,
  IntestinSerpentin,
  OptionsBoulette,
  PileCubes,
  REPERES_TABLEAU,
  REPERES_TROPHEE,
  REPERES_TUYAU,
  roulisCurseur,
  SECTEURS_COUPE,
  SERPENTIN,
  surfaceSecteur,
  TableauSchema,
  trajectoireBoulette,
  Trophee,
  TuyauRond,
} from '../objets/index';

// Démonstration de la brique « objets » de la vidéo 4 (300 images) :
//   A   0-69   le cube (pop, vitrine), la rangée et la pile (un par un), la boulette qui roule et tombe
//   B  70-104  le tuyau rond et sa pâte ronde (table de studio)
//   C 105-139  le tableau du schéma : le carré pointillé devient rond
//   D 140-189  l'intestin en serpentin s'allume, se déplie, dépasse l'autobus
//   E 190-269  la coupe : dur / souple sous le curseur, contractions, rond → coussin → carré, le cube sort
//   F 270-299  le trophée
// Les décors du bush et les personnages sont des bouche-trous (pavés gris).

const W = 1080, H = 1920;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

const LOOK_BUSH: Look = { ...GOLDEN_HOUR, sunDir: [-0.5, 0.42, 0.5] };
const LOOK_STUDIO: Look = { ...LOOK_TABLE };

// ——— A : cubes et boulette ———
const Y_PIERRE = 0.35;
const BOULE: OptionsBoulette = { sommet: [-0.12, 0.4, 0], rayonDome: 0.45, direction: [1, 0], sol: 0, debut: 50 };
const SceneCubes: React.FC<{ f: number }> = ({ f }) => {
  const part = f < 28 ? 1 : f < 50 ? 2 : 3;
  return (
    <>
      <Box size={[30, 0.4, 30]} at={[0, -0.2, 0]} color="#b98a52" />
      {part < 3 ? (
        <>
          <Box size={[1.5, Y_PIERRE, 0.7]} at={[0, Y_PIERRE / 2, 0]} color="#8f8f8c" />
          <Box size={[0.6, 0.72, 0.5]} at={[0.05, 0.36, -0.62]} color="#8a6a48" />
        </>
      ) : null}
      {part === 1 ? <Cube position={[0, Y_PIERRE, 0.12]} lacet={20 + f * 5} apparition={(f - 3) / DUREE_POP} /> : null}
      {part === 2 ? (
        <>
          <PileCubes position={[0, Y_PIERRE, 0.12]} n={4} disposition="rangee" apparition={(f - 29) / 5} chevauche={DUREE_POP / 5} />
          <PileCubes position={[0.05, 0.72, -0.6]} n={4} disposition="pile" graine={3} apparition={(f - 31) / 5} chevauche={DUREE_POP / 5} />
        </>
      ) : null}
      {part === 3 ? (
        <>
          {/* pierre bombée bouche-trou : un dôme */}
          <mesh position={[BOULE.sommet[0], BOULE.sommet[1] - 0.45, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.45, 24, 16]} />
            <meshStandardMaterial color="#8f8f8c" roughness={0.9} />
          </mesh>
          <Box size={[0.4, 0.4, 0.4]} at={[-0.75, 0.2, 0.1]} color="#8f8f8c" />
          <Cube position={[-0.75, 0.4, 0.1]} lacet={15} />
          <Boulette {...trajectoireBoulette(f, BOULE).props} />
        </>
      ) : null}
    </>
  );
};
function camCubes(f: number): Cam {
  if (f < 28) return camKeys(f, [[0, { pos: [0.22, 0.62, 1.15], target: [0, 0.43, 0.12], fov: 26, bokeh: 2 }], [27, { pos: [0.1, 0.6, 1.05], target: [0, 0.43, 0.12], fov: 26, bokeh: 2 }, E.linear]]);
  if (f < 50) return { pos: [0.5, 1.15, 3.3], target: [0.02, 0.56, -0.2], fov: 26, bokeh: 0.6 };
  return { pos: [0.4, 0.75, 4.2], target: [0.15, 0.3, 0], fov: 24 };
}

// ——— B : tuyau rond ———
const TUYAU_POS: V3 = [-0.25, 0, -0.1], TUYAU_LACET = 34;
const camTuyau: Cam = { pos: [0.6, 2.6, 10.6], target: [0.15, 0.75, 0.2], fov: 28, bokeh: 0.8 };

// ——— C : tableau ———
const camTableau: Cam = { pos: [0.4, 3.3, 13.5], target: [0, 1.85, -1.2], fov: 30 };

// ——— D : serpentin et autobus ———
const Y_SERP = 5.4;
function camSerpentin(f: number): Cam {
  const pres: Cam = { pos: [0, Y_SERP, 9.4], target: [0, Y_SERP, 0], fov: 30 };
  const loin: Cam = { pos: [0, 4.2, 37], target: [0, 3.4, 0], fov: 40 };
  return camKeys(f, [[140, pres], [160, pres], [180, loin, E.inOut]]);
}

// ——— E : la coupe ———
const camCoupe = (f: number): Cam => {
  const a: Cam = { pos: [0.25, 2.3, 10.4], target: [0, 1.3, 0.3], fov: 30, bokeh: 0.6 };
  const b: Cam = { pos: [0.6, 2.9, 11.6], target: [0, 1.05, 0.9], fov: 30, bokeh: 0.6 };
  return shake(camKeys(f, [[190, a], [250, a], [262, b, E.inOut]]), f, 252 + Math.round(0.72 * DUREE_SORTIE_COUPE * 0.6), 0.03, 9, 8);
};
const PULSES = [227, 235, 243];
const SceneCoupe: React.FC<{ f: number }> = ({ f }) => {
  const couleurs = clamp((f - 191) / 6);
  const e0 = bump(f, 198, 207), e1 = bump(f, 208, 218);
  const pate = clamp((f - 216) / 8);
  let contraction = 0, forme = 0;
  PULSES.forEach((p, i) => {
    contraction = Math.max(contraction, bump(f, p, p + 8));
    // la forme change PENDANT que la paroi serre, et reste quand elle relâche
    forme = Math.max(forme, [0.4, 0.72, 1][i] * clamp((f - p) / 4));
  });
  const sortie = (f - 252) / (DUREE_SORTIE_COUPE * 0.6);
  const i = f < 208 ? 0 : 1;
  const e = i === 0 ? e0 : e1;
  const s = surfaceSecteur(i, e);
  const angle = SECTEURS_COUPE[i].angle;
  const recul = 0.5 * (1 - e) + 0.02;
  const tip: V3 = [s[0] + recul * Math.cos((angle * Math.PI) / 180), s[1] + recul * Math.sin((angle * Math.PI) / 180), s[2] + 0.12];
  return (
    <>
      <TableStudio f={f} outils={false} />
      <CoupeIntestin f={f} couleurs={couleurs} enfonce={[e0, e1, 0, 0]} pate={pate} contraction={contraction} forme={forme} sortie={sortie} />
      {f >= 196 && f < 219 ? <Curseur position={tip} roulis={roulisCurseur(angle)} appui={e} echelle={1.3} /> : null}
      {/* témoins des ancres d'étiquettes */}
      {f >= 200 && f < 250
        ? [...ANCRES_COUPE.dur, ...ANCRES_COUPE.souple].map((a, k) => <Box key={k} size={[0.08, 0.08, 0.08]} at={a.etiquette} color={k < 2 ? '#ffd23f' : '#7fe0ff'} />)
        : null}
    </>
  );
};

// ——— F : trophée ———
const camTrophee = (f: number): Cam => camKeys(f, [[270, { pos: [0.35, 0.62, 2.0], target: [0, 0.42, 0], fov: 28, bokeh: 1.5 }], [299, { pos: [-0.2, 0.6, 1.9], target: [0, 0.42, 0], fov: 28, bokeh: 1.5 }, E.linear]]);

export const WombatTestObjets: React.FC = () => {
  const f = useCurrentFrame();
  const scene = f < 70 ? 'A' : f < 105 ? 'B' : f < 140 ? 'C' : f < 190 ? 'D' : f < 270 ? 'E' : 'F';
  const cam = scene === 'A' ? camCubes(f) : scene === 'B' ? camTuyau : scene === 'C' ? camTableau : scene === 'D' ? camSerpentin(f) : scene === 'E' ? camCoupe(f) : camTrophee(f);
  const look = scene === 'A' ? LOOK_BUSH : scene === 'F' ? { ...LOOK_STUDIO, horizon: '#3a2a4a', zenith: '#151226' } : LOOK_STUDIO;
  const titre = { A: 'A · cube, rangée, pile, boulette', B: 'B · tuyau rond', C: 'C · tableau du schéma', D: 'D · serpentin, autobus', E: 'E · coupe : dur / souple, rond → carré', F: 'F · trophée' }[scene];
  const ombres = scene === 'A' ? { shadowSize: 3 } : scene === 'D' ? { shadowSize: 22 } : scene === 'F' ? { shadowSize: 2 } : REPERES_TABLE.ombres;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} {...ombres}>
        {scene === 'A' ? <SceneCubes f={f} /> : null}
        {scene === 'B' ? (
          <>
            <TableStudio f={f} outils={false} />
            <TuyauRond position={TUYAU_POS} lacet={TUYAU_LACET} sortie={(f - 74) / 24} f={f} />
          </>
        ) : null}
        {scene === 'C' ? (
          <>
            <TableStudio f={f} outils={false} plan={false} />
            <TableauSchema position={[0, 0, -1.2]} trace={(f - 106) / 8} rond={(f - 120) / 12} f={f} />
          </>
        ) : null}
        {scene === 'D' ? (
          <>
            <Box size={[80, 0.4, 40]} at={[0, -0.2, 0]} color="#3a4160" />
            <Box size={[80, 40, 0.4]} at={[0, 20, -6]} color="#2a3050" />
            <IntestinSerpentin position={[0, Y_SERP, 0]} allume={(f - 142) / 18} deplie={(f - 162) / 16} f={f} />
            <Autobus position={[-(SERPENTIN.longueur - AUTOBUS.longueur) / 2, 0, 0]} apparition={(f - 168) / 10} f={f} />
          </>
        ) : null}
        {scene === 'E' ? <SceneCoupe f={f} /> : null}
        {scene === 'F' ? (
          <>
            <Box size={[3, 0.3, 2]} at={[0, -0.15, 0]} color="#6a3540" />
            <Box size={[8, 6, 0.3]} at={[0, 2, -2.5]} color="#3b2f5a" />
            <Trophee position={[0, 0, 0]} lacet={-12 + 10 * Math.sin((f - 270) * 0.1)} f={f} />
          </>
        ) : null}
      </Stage>
      <div style={{ position: 'absolute', left: 40, top: 130, font: '600 30px Rubik, sans-serif', color: '#fff', textShadow: '0 2px 6px #000a' }}>
        {titre} · image {f}
      </div>
    </AbsoluteFill>
  );
};

// (repères importés pour vérifier qu'ils existent ; utiles aux chapitres)
export const _REPERES_TEST = { REPERES_TABLEAU, REPERES_TROPHEE, REPERES_TUYAU, COTE_CUBE, instantsBoulette };
