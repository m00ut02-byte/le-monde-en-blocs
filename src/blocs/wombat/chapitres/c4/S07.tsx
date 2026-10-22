import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, project, shake } from '../../../kit/camera';
import { Box } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import { Boite, Boites, construireBoites, memo } from '../../../parachute/decors/interieurs/outils';
import { Wombat, reperesWombat } from '../../../persos/Wombat';
import type { WombatProps } from '../../../persos/Wombat';
import { LigneMetres } from '../../habillage/index';
import { AUTOBUS, Autobus, ECHELLE_SERPENTIN_WOMBAT, IntestinSerpentin, PileCubes, SERPENTIN, pointSerpentin } from '../../objets/index';
import { Tube, mat } from '../../objets/outils';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_C4, clamp, lisse, mix } from './commun';

// S07 — LA PLANCHE D'ÉCOLE (L07 « Le secret est dans son intestin : 10 mètres de long. »)
// Un grand tableau de classe. En haut, sur une tablette, le wombat de profil : dès la coupe il s'aplatit en planche
// « en coupe » ; le tube rose replié dans son ventre s'allume de la bouche à la queue (dernière note sur « intestin »).
// Puis le tube SORT du ventre, descend, et sur « 10 mètres » il se DÉROULE le long d'un autobus qu'il dépasse
// largement ; la ligne de mesure « 10 MÈTRES » le suit et claque. La caméra recule d'un seul mouvement.
// Le tube déplié est grossi (il resterait un trait de 10 px en format vertical).

const S = SHOTS.S07;
const m = (fragment: string) => motDe('L07', fragment);

// ——— les instants (images GLOBALES) ———
/** le wombat en volume devient planche */
const COUPE_FIN = S.from + 12;
/** le tube s'allume : la lumière part de la bouche… */
const ALLUME = S.from + 14;
/** …et arrive au bout sur « intestin » (dernière note de `tube_allume`) */
const ARRIVEE = m('intestin') + 4;
/** le tube quitte le ventre */
const SORT = ARRIVEE + 3;
/** il se déroule sur « 10 mètres » */
const DEPLIE = m('10');
const DEPLIE_FIN = m('mètres') + 4;
/** la ligne de mesure arrive au bout et l'étiquette claque */
const LIGNE = DEPLIE + 2;
const LIGNE_FIN = m('mètres') + 6;
/** l'autobus surgit */
const BUS = ARRIVEE + 6;
const BUS_POSE = BUS + 11;
/** le bout du tube dépasse le nez de l'autobus : celui-ci sursaute */
const DEPASSE = DEPLIE + 10;

export const T07 = { allume: ALLUME, arrivee: ARRIVEE, sort: SORT, deplie: DEPLIE, ligneFin: LIGNE_FIN, bus: BUS, busPose: BUS + 5, depasse: DEPASSE };

// ——— le monde ———
const TAILLE = 2.6; // le wombat de la planche : 2,9 de long
const Y_TABLETTE = 8.5;
const Z_MUR = -0.5;
const WOMBAT: V3 = [0, Y_TABLETTE, 0.1];
const ECH_VENTRE = ECHELLE_SERPENTIN_WOMBAT * TAILLE;
/** le tube déplié : plus gros que dans le ventre (schéma agrandi), 12,2 de long */
const ECH_FIN = 12.2 / SERPENTIN.longueur;
const LONGUEUR = SERPENTIN.longueur * ECH_FIN;
const EPAISSIT = 4.6; // grossissement de la section une fois déplié
const Z_TUBE = 2.45;
const TUBE_FIN: V3 = [0.4, 4.3, Z_TUBE];
const X_GAUCHE = TUBE_FIN[0] - LONGUEUR / 2;
/** replié, à la sortie du ventre : sous la tablette, au-dessus de l'autobus ; il se déroule ensuite des deux côtés */
const TUBE_SORTI: V3 = [-2.7, 5.0, Z_TUBE];
const ECH_BUS = 0.95;
const L_BUS = AUTOBUS.longueur * ECH_BUS;
const BUS_POS: V3 = [X_GAUCHE + L_BUS / 2, 0, 1.0];

const propsWombat = (f: number): WombatProps => ({
  f: f - S.from + 30,
  action: 'repos',
  at: [WOMBAT[0], WOMBAT[1] + 0.05 * bump(f, SORT - 1, SORT + 7), WOMBAT[2]],
  yaw: -90,
  // un petit hoquet quand le tube quitte son ventre
  taille: TAILLE * (1 + wobble(f, SORT, 0.05, 3.2, 7) + wobble(f, LIGNE_FIN + 3, 0.06, 3, 6)),
  coupe: clamp((f - S.from) / (COUPE_FIN - S.from)),
  poussiere: false,
});
const R = reperesWombat({ ...propsWombat(S.from), taille: TAILLE, at: WOMBAT }).coupe;
const devant = (p: V3, d: number): V3 => [p[0] + R.normale[0] * d, p[1] + R.normale[1] * d, p[2] + R.normale[2] * d];
/** centre du serpentin replié dans le ventre (un rien devant la planche) */
const VENTRE: V3 = devant(R.ventreCentre, 0.11);
/** la « fenêtre » sombre ouverte dans le ventre : le tube allumé s'y détache (rose clair sur crème, il se perdait) */
const FENETRE: V3 = devant(R.ventreCentre, 0.03);
const L_FENETRE = Math.abs(R.ventreMax[0] - R.ventreMin[0]) + 0.16, H_FENETRE = Math.abs(R.ventreMax[1] - R.ventreMin[1]) + 0.14;

// ——— le tube : où il est, sa taille, son dépliage ———
function etatTube(f: number) {
  const sortie = lisse((f - SORT) / (DEPLIE - SORT));
  const deplie = kf(f, [[DEPLIE, 0], [DEPLIE_FIN, 1, E.inOut]]);
  const d = lisse(deplie);
  // sortie du ventre : il gonfle, saute par-dessus le bord de la tablette et retombe en bas à gauche
  const arc = Math.sin(Math.PI * sortie);
  const a: V3 = [mix(VENTRE[0], TUBE_SORTI[0], sortie), mix(VENTRE[1], TUBE_SORTI[1], sortie * sortie) + 0.9 * arc, mix(VENTRE[2], TUBE_SORTI[2], Math.sqrt(sortie))];
  const position: V3 = [mix(a[0], TUBE_FIN[0], d), mix(a[1], TUBE_FIN[1], d) + wobble(f, DEPLIE_FIN, 0.12, 3, 7), a[2]];
  const echelle = mix(ECH_VENTRE, ECH_FIN, sortie) * (1 + 0.1 * bump(f, SORT - 2, SORT + 4) + wobble(f, DEPLIE - 1, 0.07, 3, 7));
  // la section grossit à mesure que les rangs s'ouvrent (les plis restants sont alors presque plats)
  const gros = 1 + (EPAISSIT - 1) * lisse((deplie - 0.72) / 0.28) * (1 + wobble(f, DEPLIE_FIN, 0.16, 3, 6));
  const roulis = 14 * arc * (1 - sortie) + wobble(f, DEPLIE, 4, 2.6, 6) * (1 - d);
  return { position, echelle, gros, deplie, roulis, sortie };
}

// ——— la caméra : serrée sur la planche, puis un seul grand recul jusqu'à l'autobus ———
const CAM_A0: Cam = { pos: [0.7, Y_TABLETTE + 1.2, 16.4], target: [0, Y_TABLETTE + 0.15, 0], fov: 30, bokeh: 0.9 };
const CAM_A1: Cam = { pos: [0.4, Y_TABLETTE + 1.0, 13.6], target: [0, Y_TABLETTE + 0.22, 0], fov: 30, bokeh: 0.9 };
const CAM_B0: Cam = { pos: [2.1, 7.4, 50.4], target: [0.95, 2.3, 1.0], fov: 30 };
const CAM_B1: Cam = { pos: [1.5, 7.0, 48.6], target: [0.95, 2.36, 1.0], fov: 30 };
export const camS07 = (f: number): Cam =>
  shake(camKeys(f, [[S.from, CAM_A0], [ARRIVEE, CAM_A1, E.out], [SORT - 1, CAM_A1], [DEPLIE + 2, CAM_B0, E.inOut], [S.to + 12, CAM_B1, E.linear]]), f, BUS + 5, 0.05, 8, 9);

// ——— le décor : un tableau de classe, sa tablette, le plancher ———
const X0 = -12, X1 = 13, Y1 = 19;
const PX = 16; // pixels de craie par unité
/** Le tableau : vert sombre quadrillé, quelques cubes à la craie (aucun texte). */
const texTableau = memo(() => {
  const c = document.createElement('canvas');
  c.width = (X1 - X0) * PX;
  c.height = Y1 * PX;
  const g = c.getContext('2d')!;
  const h = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const n = h(x, y), nuage = h(Math.floor(x / 9), Math.floor(y / 7));
      const k = 0.9 + 0.1 * n + 0.08 * nuage;
      g.fillStyle = `rgb(${Math.round(30 * k)},${Math.round(66 * k)},${Math.round(72 * k)})`;
      g.fillRect(x, y, 1, 1);
    }
  // quadrillage : une ligne par unité, plus marquée toutes les quatre
  for (let x = 0; x <= X1 - X0; x++) {
    g.fillStyle = x % 4 === 0 ? 'rgba(214,236,226,0.2)' : 'rgba(214,236,226,0.08)';
    g.fillRect(x * PX, 0, 1, c.height);
  }
  for (let y = 0; y <= Y1; y++) {
    g.fillStyle = y % 4 === 3 ? 'rgba(214,236,226,0.2)' : 'rgba(214,236,226,0.08)';
    g.fillRect(0, y * PX, c.width, 1);
  }
  // cubes à la craie (monde → pixels), hors de la place du wombat, du tube et de l'autobus
  const px = (x: number) => Math.round((x - X0) * PX), py = (y: number) => Math.round((Y1 - y) * PX);
  const trait = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(Math.abs(px(x1) - px(x0)), Math.abs(py(y1) - py(y0)));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(px(x0) + ((px(x1) - px(x0)) * i) / Math.max(1, n)), y = Math.round(py(y0) + ((py(y1) - py(y0)) * i) / Math.max(1, n));
      g.fillStyle = h(x, y + 3) > 0.16 ? 'rgba(232,244,236,0.62)' : 'rgba(232,244,236,0.2)';
      g.fillRect(x, y, 1, 1);
    }
  };
  const cubeCraie = (x: number, y: number, s: number) => {
    const d = s * 0.42;
    trait(x, y, x + s, y); trait(x + s, y, x + s, y + s); trait(x + s, y + s, x, y + s); trait(x, y + s, x, y);
    trait(x, y + s, x + d, y + s + d); trait(x + s, y + s, x + s + d, y + s + d); trait(x + d, y + s + d, x + s + d, y + s + d);
    trait(x + s, y, x + s + d, y + d); trait(x + s + d, y + d, x + s + d, y + s + d);
  };
  const cubes: [number, number, number][] = [[-3.4, 5.55, 0.9], [-2.0, 6.3, 0.55], [1.9, 5.9, 0.75], [3.0, 6.85, 0.5], [-3.2, 10.9, 0.6], [2.5, 11.3, 0.8], [1.4, 12.6, 0.5], [-1.6, 12.2, 0.45], [7.6, 9.2, 1.4], [-8.3, 9.6, 1.2], [9.2, 6.4, 0.9], [-9.4, 13.4, 1.5], [6.2, 13.8, 1.1], [0.2, 15.4, 1.3]];
  cubes.forEach(([x, y, s]) => cubeCraie(x, y, s));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
});
const matTableau = memo(() => new THREE.MeshStandardMaterial({ map: texTableau(), roughness: 0.95, metalness: 0, emissive: '#16343a', emissiveIntensity: 0.3 }));
const geoTableau = memo(() => new THREE.PlaneGeometry(X1 - X0, Y1));

const lotDecor = memo(() => {
  const B: Boite[] = [];
  // plancher : lames dans la profondeur (elles fuient vers le tableau), de deux largeurs
  let x = X0 - 6, i = 0;
  while (x < X1 + 6) {
    const l = i % 3 === 1 ? 1.5 : 1.1;
    B.push({ at: [x + l / 2, -0.2, 24], size: [l - 0.04, 0.4, 56], c: ['#8a5f38', '#7c5430', '#946a40', '#805833'][i % 4], fil: 2, ecart: 0.1 });
    x += l;
    i++;
  }
  // plinthe et bord bas du tableau
  B.push({ at: [(X0 + X1) / 2, 0.3, Z_MUR + 0.1], size: [X1 - X0 + 2, 0.6, 0.3], c: '#6b4526', fil: 0 });
  B.push({ at: [(X0 + X1) / 2, 0.68, Z_MUR + 0.2], size: [X1 - X0 + 2, 0.16, 0.5], c: '#a67c4c', fil: 0 });
  // la tablette du wombat et ses deux consoles
  B.push({ at: [WOMBAT[0], Y_TABLETTE - 0.12, Z_MUR + 0.62], size: [4.3, 0.24, 1.24], c: '#a67c4c', fil: 0 });
  B.push({ at: [WOMBAT[0], Y_TABLETTE - 0.3, Z_MUR + 1.2], size: [4.4, 0.14, 0.1], c: '#7c5430', fil: 0 });
  for (const sx of [-1, 1]) {
    B.push({ at: [WOMBAT[0] + sx * 1.6, Y_TABLETTE - 0.62, Z_MUR + 0.3], size: [0.22, 0.8, 0.5], c: '#8a6238', fil: 1 });
    B.push({ at: [WOMBAT[0] + sx * 1.6, Y_TABLETTE - 0.42, Z_MUR + 0.72], size: [0.2, 0.36, 0.5], c: '#8a6238', fil: 2 });
  }
  // craies et brosse sur le bord bas
  B.push({ at: [8.6, 0.82, Z_MUR + 0.26], size: [0.7, 0.12, 0.14], c: '#f1ece0', grain: 'uni' });
  B.push({ at: [9.6, 0.82, Z_MUR + 0.3], size: [0.5, 0.12, 0.14], c: '#f2b7c4', grain: 'uni', rot: [0, 14, 0] });
  B.push({ at: [-8.4, 0.9, Z_MUR + 0.26], size: [1.3, 0.3, 0.34], c: '#5d3c22', fil: 0 });
  return construireBoites(B);
});

const Decor: React.FC = () => (
  <>
    <mesh geometry={geoTableau()} material={matTableau()} position={[(X0 + X1) / 2, Y1 / 2, Z_MUR]} receiveShadow />
    <Boites lot={lotDecor()} />
    {/* au premier plan, sur le plancher : des cubes (ils meublent le bas du cadre, sous les sous-titres) */}
    <PileCubes position={[4.6, 0, 22.5]} lacet={-16} n={3} disposition="pile" cote={1.25} graine={4} />
    <PileCubes position={[-3.4, 0, 27]} lacet={24} n={2} disposition="rangee" cote={1.1} graine={2} />
    {/* appoints : la planche et son tube, puis l'autobus */}
    <pointLight position={[2.5, Y_TABLETTE + 2.6, 6]} color="#fff0dc" intensity={40} distance={16} decay={2} />
    <pointLight position={[0, 6.5, 14]} color="#ffe9cf" intensity={150} distance={34} decay={2} />
  </>
);

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS07(f);
  const w = propsWombat(f);
  const k = typeof w.coupe === 'number' ? w.coupe : 1;
  const t = etatTube(f);
  const allume = (f - ALLUME) / (ARRIVEE - ALLUME);
  // dans le ventre : le tube n'existe qu'une fois la planche en place ; il s'y pose avec un petit rebond
  const present = clamp((f - (COUPE_FIN - 3)) / 5);
  const pop = present < 1 ? 0.7 + 0.3 * present : 1 + wobble(f, COUPE_FIN + 2, 0.08, 3.4, 8);
  const dedans = f < SORT;
  const fenetre = (present < 1 ? 0.6 + 0.4 * present : 1 + wobble(f, COUPE_FIN + 2, 0.05, 3.4, 8)) * (1 - 0.25 * lisse((f - SORT - 6) / 10));
  const chute = 9 * Math.max(0, (f - (SORT - 4)) / 5) ** 2;
  // l'œsophage : de la bouche à l'entrée du serpentin (il s'allume en premier, puis file avec le tube)
  const debutTube = pointSerpentin(0);
  const entree: V3 = [VENTRE[0] + debutTube[0] * ECH_VENTRE, VENTRE[1] + debutTube[1] * ECH_VENTRE, VENTRE[2]];
  const gorge = devant(R.gorge, 0.07), bouche = devant(R.bouche, 0.07);
  const gosier = clamp((f - (ALLUME - 7)) / 7);
  const rG = (SERPENTIN.epaisseur / 2) * ECH_VENTRE * 0.82;
  const mG = gosier >= 1 ? mat('#ffd3dc', { rugosite: 0.5, lueur: 1.6, couleurLueur: '#ff5f8c' }) : mat('#c88d9b', { rugosite: 0.85, env: 0.2 });
  // l'autobus : il surgit, ronronne, sursaute quand le tube le dépasse
  const saut = Math.abs(wobble(f, DEPASSE, 0.5, 2.6, 6)) + Math.abs(wobble(f, LIGNE_FIN + 9, 0.3, 2.8, 7));
  // la ligne de mesure, au-dessus du tube déplié
  const yLigne = TUBE_FIN[1] + 0.82;
  const pA = project(cam, [X_GAUCHE, yLigne, Z_TUBE], W, H), pB = project(cam, [X_GAUCHE + LONGUEUR, yLigne, Z_TUBE], W, H);
  return (
    <AbsoluteFill style={{ background: '#0c0916' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_C4} shadowSize={15} shadowCenter={[0.5, 4, 3]} frame={f}>
        <Decor />
        <Wombat {...w} />
        {k > 0.6 ? (
          <group position={FENETRE} scale={[fenetre, fenetre, 1]}>
            <Box size={[L_FENETRE, H_FENETRE - 0.2, 0.02]} at={[0, 0, 0]} color="#3d2242" />
            <Box size={[L_FENETRE - 0.2, H_FENETRE, 0.02]} at={[0, 0, 0]} color="#3d2242" />
          </group>
        ) : null}
        {/* premier plan de la planche (bas du cadre) : une rangée de cubes sur un rebord ; elle file vers le bas dès que la caméra recule */}
        {f < SORT + 1 ? (
          <group position={[0, -chute, 0]}>
            <Box size={[3, 0.3, 0.7]} at={[0.3, Y_TABLETTE - 1.0, 8.4]} color="#7c5430" />
            <PileCubes position={[0.05, Y_TABLETTE - 0.85, 8.4]} lacet={-8} n={4} disposition="rangee" cote={0.4} graine={5} />
            <PileCubes position={[0.72, Y_TABLETTE - 0.45, 8.45]} lacet={12} n={2} disposition="rangee" cote={0.36} graine={1} ecart={0.2} />
          </group>
        ) : null}
        {k > 0.6 && dedans && present > 0 ? (
          <>
            <Tube a={bouche} b={gorge} rayon={rG} m={mG} ombre={false} />
            <Tube a={gorge} b={entree} rayon={rG} m={mG} ombre={false} />
          </>
        ) : null}
        {present > 0 ? (
          <group position={t.position} scale={[1, t.gros, t.gros]}>
            <IntestinSerpentin position={[0, 0, 0]} echelle={t.echelle * (dedans ? pop : 1)} allume={allume} deplie={t.deplie} roulis={t.roulis} f={f} ombre={!dedans} />
          </group>
        ) : null}
        <Autobus position={[BUS_POS[0], saut, BUS_POS[2]]} echelle={ECH_BUS} apparition={(f - BUS) / (BUS_POSE - BUS)} f={f} />
      </Stage>
      <LigneMetres f={f} points={[pA, pB]} debut={LIGNE} fin={LIGNE_FIN} />
    </AbsoluteFill>
  );
};
