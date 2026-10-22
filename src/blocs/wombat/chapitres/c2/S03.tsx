import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Cam, camKeys, project, V3 } from '../../../kit/camera';
import { E, noise } from '../../../../anim/motion';
import { PIEDESTAL_DISTANCE, TROT_VITESSE, Wombat, capVers, etapesPiedestal, reperesWombat } from '../../../persos/Wombat';
import type { EtapeWombat, WombatProps } from '../../../persos/Wombat';
import * as THREE from 'three';
import { Bush, REPERES_BUSH as RB } from '../../decors/Bush';
import { Lune } from '../../decors/bush/lumieres';
import { COTE_CUBE, DUREE_POP, PileCubes } from '../../objets/index';
import { ETIQUETTE_IMPACT, EtiquetteSurtitre, TEXTES } from '../../habillage/index';
import { motDe, SHOTS } from '../../timing';
import { Eclats, H, Herbes, Touffe, W } from './commun';
import { hash2 } from '../../../kit/noise';

// S03 — LA NUIT, LA SOUCHE (L03 « Il les pose en hauteur, sur des pierres et des souches. »), 2,9 s : il faut aller vite.
//   1. à la coupe : nuit de lune claire ; le wombat arrive en trottinant (il vient de la pierre, déjà coiffée de sa
//      pile, qu'on voit derrière lui), face à nous de trois quarts ;
//   2. « hauteur » : ses pattes avant se posent sur la souche ; il hume l'air, la tête tournée vers nous, l'air dégagé :
//      « pop », un troisième cube coiffe les deux qui attendaient sur la souche ;
//   3. il redescend, satisfait, se trémousse ; « PIERRE » pointe la pile du fond sur « pierres », « SOUCHE » la pile de
//      la souche sur « souches » ; il nous jette un regard complice.
// Il marche d'EST en OUEST (cap −90) : la caméra, à l'ouest-sud-ouest, le voit de trois quarts face, la pierre
// derrière lui à droite. Le cube n'apparaît jamais sous lui : il surgit sur le bord de la souche opposé à ses pattes.

const S = SHOTS.S03;
const SOUCHE = RB.souche;
const PIERRE = RB.pierre;

// ——— la partition (images GLOBALES) ———
const TENUE = 14;
const EP = etapesPiedestal(TENUE);
/** les pattes se posent sur la souche pile sur « hauteur » (clin d'œil de marimba de la musique) */
const POSE = motDe('L03', 'hauteur');
/** début du bond (image locale du plan) : il trottine jusque-là */
const BOND = Math.max(4, POSE - EP.pose - S.from);
/** le « pop » : six images après la pose, il regarde ailleurs */
const POP = S.from + BOND + EP.pose + 6;
const DESCEND = S.from + BOND + EP.descend;
const SOL = S.from + BOND + EP.sol;
const ETIQ_PIERRE = motDe('L03', 'pierres');
const ETIQ_SOUCHE = motDe('L03', 'souches');
/** regard complice vers la caméra, la tête en place sur « souches » */
const REGARD = Math.max(SOL + 12, ETIQ_SOUCHE - 7);

export const S03_INSTANTS = { bond: S.from + BOND, pose: S.from + BOND + EP.pose, pop: POP, descend: DESCEND, sol: SOL, pierre: ETIQ_PIERRE, souche: ETIQ_SOUCHE, regard: REGARD };

// ——— le wombat ———
const CAP = -90;
/** pivot au début du bond : le bord de la souche est à PIEDESTAL_DISTANCE devant lui */
const PIED: V3 = [SOUCHE.dessus[0] + SOUCHE.rayon + PIEDESTAL_DISTANCE + 0.08, 0, SOUCHE.dessus[2]];
const DEPART: V3 = [PIED[0] + TROT_VITESSE * BOND, 0, PIED[2]];
const suite = (cap: number): EtapeWombat[] => [
  [0, 'trottine'],
  [BOND, 'piedestal', { piedestal: SOUCHE.dessus[1], tenue: TENUE }],
  [REGARD - S.from, 'camera', { cap }],
];
const wombat = (f: number, cap = 30): WombatProps => ({ f: f - S.from, at: DEPART, yaw: CAP, cote: 1, graine: 'cubique', suite: suite(cap) });

// ——— les cubes ———
/** pile de la souche : deux cubes attendent sur le bord ouest du dessus (côté caméra), le troisième surgit dessus */
const PILE_SOUCHE: V3 = [SOUCHE.dessus[0] - 0.19, SOUCHE.dessus[1], SOUCHE.dessus[2] - 0.06];
const HAUT_SOUCHE: V3 = [PILE_SOUCHE[0], PILE_SOUCHE[1] + 2 * COTE_CUBE, PILE_SOUCHE[2]];
/** pile de la pierre (déjà faite à la coupe) : trois cubes et un dessus */
const PILE_PIERRE: V3 = [PIERRE.dessus[0] - 0.16, PIERRE.dessus[1], PIERRE.dessus[2] + 0.02];
const HAUT_PIERRE: V3 = [PILE_PIERRE[0], PILE_PIERRE[1] + 2 * COTE_CUBE, PILE_PIERRE[2]];

// ——— caméras ———
// (au sud-ouest, dans l'herbe : la souche à gauche, le wombat au centre de trois quarts face, la pierre et sa pile
// derrière lui à droite ; assez haute pour que la souche ne cache pas son visage quand il est redescendu)
const C_DEBUT: Cam = { pos: [1.7, 0.82, 3.62], target: [6.42, 0.6, 1.2], fov: 40, bokeh: 0.5 };
const C_POSE: Cam = { pos: [1.9, 0.85, 3.5], target: [6.3, 0.62, 1.22], fov: 39, bokeh: 0.5 };
const C_FIN: Cam = { pos: [2.02, 0.87, 3.44], target: [6.28, 0.6, 1.22], fov: 38.4, bokeh: 0.5 };

export function camS03(f: number): Cam {
  const c = camKeys(f, [[S.from, C_DEBUT], [POSE, C_POSE, E.out], [S.to, C_FIN, E.linear]]);
  // la caméra vit : léger flottement à la main
  const d: V3 = [0.012 * noise('s03x', f / 23), 0.009 * noise('s03y', f / 19), 0];
  return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]], target: [c.target[0] + d[0], c.target[1] + d[1], c.target[2]] };
}

// ——— la lune : la vraie est au nord, hors du cadre de cette caméra ; on la triche dans la trouée de ciel, en haut à droite ———
const versLune = (azimut: number, hauteur: number) => {
  const a = (azimut * Math.PI) / 180, h = (hauteur * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h));
};
const Q_LUNE = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...RB.lune).normalize(), versLune(109, 9.5));

// ——— quelques touffes au premier plan, qui frémissent (le bas du cadre n'est jamais vide ni figé) ———
const TOUFFES: Touffe[] = Array.from({ length: 16 }, (_, k) => {
  const u = (k + 0.5) / 16, r = 1.5 + 1.5 * hash2(k, 1, 2201);
  // en éventail devant la caméra, plus hautes sur les bords
  const lat = (u - 0.5) * 2;
  const dir = 26.3 + lat * 9.5;
  return { x: C_POSE.pos[0] + r * Math.cos((dir * Math.PI) / 180), z: C_POSE.pos[2] - r * Math.sin((dir * Math.PI) / 180), h: 0.14 + 0.1 * Math.abs(lat) + 0.08 * hash2(k, 2, 2201), graine: 300 + k, brins: 7 };
});
const fremit = (f: number) => (t: Touffe) => 5 * Math.sin(f / 9 + t.x * 1.3 + t.z) + 3 * Math.sin(f / 4.1 + t.graine);

/** nuit de lune claire : celle du bush, un peu plus de contraste entre la lune (qui découpe) et l'ombre bleue */
const LOOK: Look = { ...RB.looks.nuit, sunIntensity: 2.9, hemiIntensity: 1.12, vignette: 0.42 };

export const PlanS03: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS03(f);
  const w0 = wombat(f);
  const w = wombat(f, capVers(w0, cam.pos));
  const r = reperesWombat(w);
  const hautSouche = project(cam, [HAUT_SOUCHE[0], HAUT_SOUCHE[1] + COTE_CUBE + 0.02, HAUT_SOUCHE[2]], W, H);
  const hautPierre = project(cam, [HAUT_PIERRE[0], HAUT_PIERRE[1] + COTE_CUBE + 0.02, HAUT_PIERRE[2]], W, H);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} shadowSize={9} shadowCenter={[6.2, 0, 0.8]}>
        <Bush lumiere="nuit" lune={0} />
        <group quaternion={Q_LUNE}>
          <Lune />
        </group>
        <Herbes touffes={TOUFFES} plie={fremit(f)} />
        <Wombat {...w} />
        <PileCubes position={PILE_SOUCHE} lacet={96} n={3} disposition="pile" graine={2} apparition={Math.max(2, 2 + (f - POP) / DUREE_POP)} />
        <Eclats at={[HAUT_SOUCHE[0], HAUT_SOUCHE[1] + COTE_CUBE / 2, HAUT_SOUCHE[2]]} t={f - POP - 1} rayon={0.34} taille={0.045} graine={5} />
        <PileCubes position={PILE_PIERRE} lacet={84} n={4} disposition="pile" graine={4} />
        {/* appoints : une lueur froide de face pour son visage, une touche chaude sur chaque pile de cubes */}
        <pointLight position={[r.tete[0] - 1.5, 1.25, r.tete[2] + 1.5]} color="#cfdcff" intensity={1.5} distance={5} decay={1.5} />
        <pointLight position={[HAUT_SOUCHE[0] - 0.5, 1.05, HAUT_SOUCHE[2] + 0.55]} color="#ffdcae" intensity={0.8} distance={1.9} decay={1.6} />
        <pointLight position={[HAUT_PIERRE[0] - 0.7, 1.0, HAUT_PIERRE[2] + 0.7]} color="#ffdcae" intensity={1.1} distance={2.4} decay={1.6} />
      </Stage>
      <EtiquetteSurtitre f={f} x={hautPierre.x} y={hautPierre.y} lignes={TEXTES.S03.pierre} px={6} entree="pop" pointe debut={ETIQ_PIERRE - ETIQUETTE_IMPACT} />
      <EtiquetteSurtitre f={f} x={hautSouche.x} y={hautSouche.y} lignes={TEXTES.S03.souche} px={6} entree="pop" pointe debut={ETIQ_SOUCHE - ETIQUETTE_IMPACT} />
    </AbsoluteFill>
  );
};
