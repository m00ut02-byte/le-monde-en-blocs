import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../../anim/motion';
import { Cam, V3, camKeys, shake } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { Humain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import * as THREE from 'three';
import { REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { Tampon, matiereArizona } from '../../decors/arizona/mailleur';
import { buisson, caillou } from '../../decors/arizona/vegetal';
import { Bateau, INSTANTS_PELLE, Panache, Pelleteuse } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { ACHETEUR, GRAINE_ACHETEUR, Monde, SABLE_ROUGE, clamp } from './commun';

// S09 — « LE MOMENT À REVOIR » (L09 « Alors on a creusé un canal, et fait venir l'eau sous le pont. »)
//   1. « on a creusé un canal » : deux pelleteuses dans la tranchée, le sable saute, les bouchons s'enfoncent cran par
//      cran du pont vers nous (creuse 0 → 1), le saguaro part avec ; légère plongée depuis le sud ;
//   2. la caméra descend DANS le canal ; « et fait venir l'eau » : la vanne se lève au loin, la vague bleue file vers
//      nous, passe sous l'arche centrale pile sur « pont » (grand accord de la musique), la caméra remonte au-dessus
//      de la crête ; l'acheteur saute de joie sur le pont, le niveau monte, un petit bateau passe sous l'arche.

const S = SHOTS.S09;
const m = (fragment: string) => motDe('L09', fragment);

// ——— les instants (images GLOBALES) ———
const CREUSE0 = m('on') - 3;
const CREUSE1 = m('et') - 1;
/** la caméra descend dans la tranchée */
const DESC0 = m('canal') - 2;
const DESC1 = m('et') + 1;
/** la vanne se lève ; ses vantaux butent en haut */
const VANNE0 = m('et') - 2;
const BUTEE = m('fait') + 3;
/** le front de la vague passe sous le pont */
const PONT = m('pont');
/** vitesse de la vague : 0,34 de `eau` en 40 images (≈ 3 m par image) */
const V_EAU = 0.34 / 40;
const EAU0 = PONT - (RA.eau.sousLePont - 0.08) / V_EAU;
const EAU42 = EAU0 + 40;
/** le front atteint la caméra (z = 24) */
const FRONT_CAM = PONT + (RA.eau.auFront(24) - RA.eau.sousLePont) / V_EAU;
/** le niveau monte */
const MONTE = EAU42 + 5;
/** le bateau sort de sous l'arche */
const BATEAU0 = PONT + 5;
/** l'acheteur décolle */
const SAUT = PONT - 2;
/** les pelleteuses ont quitté le champ : on ne les dessine plus (l'eau arrive) */
const PELLES_FIN = PONT - 12;

const eauA = (f: number) => (f < EAU0 - 5 ? 0 : kf(f, [[EAU0 - 5, 0], [EAU0, 0.08, E.linear], [EAU42, 0.42, E.linear], [MONTE, 0.6, E.linear], [MONTE + 24, 1, E.out]]));
const creuseA = (f: number) => kf(f, [[CREUSE0, 0], [CREUSE1, 1, E.linear]]);

// ——— les pelleteuses : dans la tranchée, elles descendent avec leur bouchon ———
const D_CYCLE = 36;
/** le premier raclage de la pelleteuse A tombe 0,8 s après la coupe (le premier raclage du son `pelleteuse_creuse`) */
const RACLE_A = S.from + 24;
const cycleA = (f: number) => (f - (RACLE_A - INSTANTS_PELLE.racle * D_CYCLE)) / D_CYCLE + 3;
const cycleB = (f: number) => cycleA(f) + 0.55;
const PELLE_A = { x: -5.8, z: 9.2, lacet: 16 };
const PELLE_B = { x: 8.2, z: 20.6, lacet: 160 };
const cran = (k: number) => Math.round(k * 5) / 5;
/** hauteur du dessus du bouchon sous (x, z) pour une valeur de `creuse` */
const ySol = (c: number, x: number, z: number) => RA.canal.yFond * cran(RA.creuse.enfoncement(c, RA.creuse.rang(z), x < -5 ? 0 : x > 5 ? 2 : 1));

/** images (globales) où une pelleteuse vide son godet, tant qu'on creuse */
const deversements = (cycle: (f: number) => number): number[] => {
  const out: number[] = [];
  for (let f = S.from; f < DESC0 + 8; f++) {
    if (cycle(f + 1) > Math.ceil(cycle(DESC0 - 2)) - 0.01) break;
    const a = cycle(f) - INSTANTS_PELLE.deverse, b = cycle(f + 1) - INSTANTS_PELLE.deverse;
    if (Math.floor(a) !== Math.floor(b)) out.push(f + 1);
  }
  return out;
};

export const T09 = {
  creuse0: CREUSE0, creuse1: CREUSE1, racleA: RACLE_A, deverseA: deversements(cycleA), deverseB: deversements(cycleB),
  vanne0: VANNE0, butee: BUTEE, pont: PONT, frontCam: Math.round(FRONT_CAM), monte: Math.round(MONTE), bateau: BATEAU0, saut: SAUT,
};

// ——— les caméras ———
const HAUT0: Cam = { pos: [11, 6.6, 31], target: [-1.6, 0.8, 4], fov: 52 };
const HAUT1: Cam = { pos: [9.4, 6.0, 29.4], target: [-1.2, 0.7, 3.4], fov: 52 };
// dans la tranchée : l'arche (et la vague qui arrive dessous) cadrée AU-DESSUS de la bande des sous-titres
const CANAL0: Cam = { pos: [1.5, -1.0, 24], target: [0, 0.3, 0], fov: 52 };
const CANAL1: Cam = { pos: [1.4, -0.9, 23.4], target: [0, 0.5, 0], fov: 52 };
const CRETE: Cam = { pos: [2.5, 3.0, 27], target: [0.1, 2.6, 0], fov: 52 };
const FIN: Cam = { pos: [2.4, 2.2, 20], target: [0.4, 4.2, 0], fov: 50 };

export const camS09 = (f: number): Cam =>
  shake(
    camKeys(f, [[S.from, HAUT0], [DESC0, HAUT1, E.linear], [DESC1, CANAL0, E.inOut], [PONT, CANAL1, E.linear], [FRONT_CAM - 1, CRETE, E.inOut], [S.to + 8, FIN, E.inOut]]),
    f, PONT, 0.1, 8, 8,
  );

// ——— l'acheteur : il se frotte les mains devant le chantier, puis saute de joie quand l'eau passe ———
const TAILLE = 1.25;
const SUITE: Etape[] = [
  { de: 0, action: 'frotteMains' },
  { de: SAUT - 10 - S.from, action: 'sauteJoie', instants: [10, 36, 62, 88], fondu: 6 },
];

// ——— cailloux et buissons posés sur le sable de la tranchée : ils descendent avec leur bouchon et meublent le fond ———
const POSES: [x: number, z: number, graine: number, ech: number, genre: 0 | 1][] = [
  [-1.6, 20.4, 3, 1.5, 0], [3.6, 19.6, 8, 1.3, 0], [-3.6, 17.2, 5, 0.9, 1], [0.9, 16.2, 12, 0.9, 0], [4.2, 14.6, 7, 0.9, 1], [-2.2, 13.0, 21, 1.4, 0],
  [2.4, 15.2, 15, 0.7, 1], [-0.4, 10.4, 9, 1.2, 0], [3.6, 9.0, 4, 0.8, 1], [-3.6, 19.8, 17, 1.1, 0], [6.4, 17.4, 2, 1.6, 0], [-6.6, 15.4, 11, 1.5, 0],
  // près de la caméra de la tranchée (z = 24) : des cailloux de roche rouge pour le bas du cadre (pas de buisson : trop gros, il bouche tout)
  [1.2, 20.9, 33, 1.3, 0], [-2.9, 18.4, 37, 1.5, 0], [0.4, 18.2, 41, 1.1, 0], [5.0, 20.6, 45, 1.2, 0], [2.6, 18.0, 47, 0.7, 1],
];
let geosFond: THREE.BufferGeometry[] | null = null;
const fond = () => (geosFond ??= POSES.map(([x, z, g, ech, genre]) => (genre ? buisson(new Tampon(), x, 0, z, g, ech * 1.3) : caillou(new Tampon(), x, 0, z, g, ech)).geometrie()));
const FondTranchee: React.FC<{ c: number }> = ({ c }) => (
  <>
    {fond().map((g, i) => (
      <mesh key={i} geometry={g} material={matiereArizona()} position={[0, ySol(c, POSES[i][0], POSES[i][1]), 0]} castShadow receiveShadow />
    ))}
  </>
);

/** le sable saute au-dessus des bouchons qui s'enfoncent (côté sud, celui qu'on voit) */
const SableQuiSaute: React.FC<{ f: number; c: number }> = ({ f, c }) => {
  const out: React.ReactNode[] = [];
  for (let d = 0; d <= 4; d++)
    for (let j = 0; j < 3; j++) {
      const k = RA.creuse.enfoncement(c, d, j);
      if (k <= 0 || k >= 1) continue;
      const y = RA.canal.yFond * cran(k);
      out.push(
        <Panache key={`${d}${j}`} f={f} origine={[(j - 1) * 10, y + 0.2, d * 8]} etendue={[4.4, 0.1, 3.4]} n={18} vie={20} vitesse={[0, 5.2, 0]} disperse={[2.2, 2.4, 2.2]}
          pesanteur={15} taille={[0.3, 0.44]} couleurs={SABLE_ROUGE} graine={d * 3 + j} sol={y} ombre />,
      );
    }
  return <>{out}</>;
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  const c = creuseA(f), eau = eauA(f);
  const vanne = kf(f, [[VANNE0, 0], [BUTEE, 1, E.out]]);
  const l = f - S.from;
  // les pelleteuses
  const pelles = f < PELLES_FIN;
  const yA = ySol(c, PELLE_A.x, PELLE_A.z), yB = ySol(c, PELLE_B.x, PELLE_B.z);
  // le canal est creusé : elles reculent chacune vers sa berge et sortent du champ avant l'eau
  const part = clamp((f - (DESC0 - 2)) / 16);
  const recul = 9 * part * part;
  // le bateau : il sort de sous l'arche centrale, dans le sillage de la vague
  const zB = kf(f, [[BATEAU0, -11], [S.to + 6, 15, E.linear]]);
  const surface = f >= BATEAU0 ? RA.eau.surface(eau, zB + 2) : null;
  const sortie = clamp((f - BATEAU0) / 5);
  const bateau: V3 | null = surface === null ? null : [0.5 + 0.4 * Math.sin(f / 7), surface, zB];
  return (
    <AbsoluteFill style={{ background: '#bcd8f4' }}>
      <Stage width={W} height={H} cam={cam} look={RA.look('jour', cam)} frame={f} {...RA.ombres(cam)}>
        <Monde f={f} creuse={c} eau={eau} vanne={vanne} />
        <Humain f={l} sequence={SUITE} at={ACHETEUR} yaw={0} taille={TAILLE} graine={GRAINE_ACHETEUR} tenue="acheteur" />
        <FondTranchee c={c} />
        {pelles ? (
          <>
            <Pelleteuse position={[PELLE_A.x - recul, yA, PELLE_A.z + recul * 0.15]} avance={-recul} lacet={PELLE_A.lacet} cycle={Math.min(cycleA(f), Math.ceil(cycleA(DESC0 - 2)) - 0.01)} dureeCycle={D_CYCLE} f={f} coteDeverse={-1} couleursSable={SABLE_ROUGE} sable={1.5} graine={1} />
            <Pelleteuse position={[PELLE_B.x + recul, yB, PELLE_B.z + recul * 0.3]} avance={-recul} lacet={PELLE_B.lacet} cycle={Math.min(cycleB(f), Math.ceil(cycleB(DESC0 - 2)) - 0.01)} dureeCycle={D_CYCLE} f={f} coteDeverse={1} couleursSable={SABLE_ROUGE} sable={1.5} graine={2} />
            <SableQuiSaute f={f} c={c} />
          </>
        ) : null}
        {bateau ? <Bateau position={bateau} lacet={-90} f={f} allure={1} echelle={1.5 * (0.6 + 0.4 * sortie)} graine={3} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
