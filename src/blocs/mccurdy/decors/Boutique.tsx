import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { Boite, boites, matiereBoites } from '../../tunnel/decors/commun';
import { Cercueil } from '../objets/Cercueil';
import { matLumiere, matUni } from '../objets/ouest/bois';
import { Lanterne, Poussiere } from './ouest/elements';

// LA BOUTIQUE DU CROQUE-MORT à Pawhuska (S06, S07) : pièce de bois sombre (lambris, papier peint rayé), plancher,
// plafond à poutres ; fenêtre-vitrine à l'ouest par où entre un rai de soleil couchant plein de poussière ; trois
// cercueils fermés debout contre le mur du fond, grande horloge à balancier, comptoir sous la fenêtre (lampe à
// pétrole, caisse, registre), vitrine d'urnes à l'est ; dans le coin nord-est, LE COIN D'ELMER : cercueil ouvert
// dressé (posé par le décor, sans couvercle), pancarte vierge au-dessus, bougeoir.
// Repère : pièce de x −4,5 à 4,5, z −3,5 (mur du fond) à 5 (ouvert vers la caméra), sol à y = 0, plafond à 3,6.

export const LOOK_BOUTIQUE: Look = {
  sunDir: soleil(-90, 15),
  sunColor: '#ffbb74',
  sunIntensity: 5.2,
  skyLight: '#c49870',
  groundLight: '#5a3a24',
  hemiIntensity: 0.95,
  horizon: '#d8a874',
  zenith: '#7a5a40',
  fog: '#3c2a1e',
  fogNear: 18,
  fogFar: 90,
  exposure: 1.3,
  bloom: 0.6,
  vignette: 0.55,
  saturation: -0.12,
  contrast: 0.1,
};

export const BOUTIQUE = {
  murFond: -3.5,
  murOuest: -4.5,
  murEst: 4.5,
  plafond: 3.6,
  /** cercueil d'Elmer, dressé dans le coin nord-est (pivot au sol, lacet) : poser Elmer en CERCUEIL.piedsDebout */
  coinElmer: { at: [3.35, 0, -2.45] as V3, yaw: -35 },
  /** pieds d'Elmer debout dans son cercueil, MONDE (lacet −35, regarde vers la pièce) */
  piedsElmer: [3.35 + Math.sin((-35 * Math.PI) / 180) * 0.03, 0.075, -2.45 + Math.cos((-35 * Math.PI) / 180) * 0.03] as V3,
  elmerYaw: -35,
  /** bouche d'Elmer (approx., pour la pièce de S07) */
  boucheElmer: [3.35 + Math.sin((-35 * Math.PI) / 180) * 0.25, 1.66, -2.45 + Math.cos((-35 * Math.PI) / 180) * 0.25] as V3,
  /** pancarte vierge au-dessus du coin (centre de la face), pour y poser un texte 2D */
  pancarte: [3.05, 2.85, -2.75] as V3,
  /** croque-mort qui attend devant l'horloge (S06), regard vers +Z */
  croqueMort: { at: [-0.5, 0, -1.6] as V3, yaw: 10 },
  /** croque-mort près du coin, qui se frotte les mains (S07) */
  croqueMortS07: { at: [1.4, 0, -2.4] as V3, yaw: 30 },
  horloge: [-0.5, 0, -3.25] as V3,
  /** cadran de l'horloge (centre) */
  cadran: [-0.5, 2.15, -3.0] as V3,
  comptoir: [-3.8, 1.0, 1.4] as V3,
  /** file de curieux (S07), du premier devant le cercueil jusqu'à l'entrée ; tous regardent le coin */
  file: [[2.5, 0, -1.2], [1.75, 0, -0.2], [1.1, 0, 0.8], [0.5, 0, 1.8], [-0.1, 0, 2.8]] as V3[],
  fileYaw: 145,
} as const;

const c = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov });
export const CAMERAS_BOUTIQUE = {
  /** le croque-mort attend devant l'horloge, rai de soleil à gauche */
  s06: c([0.6, 1.55, 3.6], [-0.6, 1.5, -2.2], 44),
  /** le coin d'Elmer : cercueil dressé, pancarte, bougeoir */
  s06Coin: c([1.2, 1.45, 1.7], [3.25, 1.35, -2.3], 40),
  /** la file des curieux devant le cercueil, profil */
  s07: c([-1.4, 1.6, 1.9], [2.6, 1.35, -1.8], 46),
  /** gros plan sur la bouche (la pièce) */
  s07Bouche: c([2.55, 1.68, -1.25], [3.25, 1.62, -2.25], 30),
};

const BRUN = ['#5e3a22', '#54331e', '#684228'];
function piece(): Boite[] {
  const l: Boite[] = [];
  const { murFond: zf, murOuest: xo, murEst: xe, plafond: yp } = BOUTIQUE;
  const zs = 5;
  // plancher en lames le long de Z
  for (let x = xo; x < xe; x += 0.3) {
    const i = Math.round(x * 10);
    l.push({ a: [x, -0.1, zf], b: [x + 0.29, 0, zs], c: hash2(i, 1, 5) < 0.5 ? '#6a4630' : '#5e3e2a' });
  }
  // murs : lambris bas (0 → 1,1), cimaise, papier peint rayé (1,15 → 3,6)
  const mur = (axe: 'x' | 'z', fixe: number, de: number, a: number, sens: number, trou?: [number, number, number, number]) => {
    for (let u = de; u < a - 0.001; u += 0.3) {
      const v = Math.min(a, u + 0.3);
      for (const [y0, y1, col] of [[0, 1.1, BRUN[Math.floor(hash2(Math.round(u * 10), 2, 5) * 3)]], [1.15, yp, Math.round(u / 0.3) % 2 ? '#6e5038' : '#7c5c42']] as [number, number, string][]) {
        const segs: [number, number][] = [];
        if (trou && u + 0.15 > trou[0] && u + 0.15 < trou[1]) {
          if (y0 < trou[2]) segs.push([y0, Math.min(y1, trou[2])]);
          if (y1 > trou[3]) segs.push([Math.max(y0, trou[3]), y1]);
        } else segs.push([y0, y1]);
        for (const [ya, yb] of segs) {
          if (yb <= ya) continue;
          if (axe === 'z') l.push({ a: [u, ya, fixe - (sens > 0 ? 0 : 0.15)], b: [v, yb, fixe + (sens > 0 ? 0.15 : 0)], c: col });
          else l.push({ a: [fixe - (sens > 0 ? 0 : 0.15), ya, u], b: [fixe + (sens > 0 ? 0.15 : 0), yb, v], c: col });
        }
      }
    }
    // cimaise et plinthe
    if (axe === 'z') {
      l.push({ a: [de, 1.08, fixe - 0.05], b: [a, 1.18, fixe + 0.05], c: '#2e1c12' });
      l.push({ a: [de, 0, fixe - 0.04], b: [a, 0.16, fixe + 0.04], c: '#2a1a10' });
    } else {
      if (!trou) l.push({ a: [fixe - 0.05, 1.08, de], b: [fixe + 0.05, 1.18, a], c: '#2e1c12' });
      l.push({ a: [fixe - 0.04, 0, de], b: [fixe + 0.04, 0.16, a], c: '#2a1a10' });
    }
  };
  mur('z', zf - 0.15, xo, xe, 1);
  mur('x', xo - 0.15, zf, zs, 1, [-1.7, 1.7, 0.95, 2.85]); // fenêtre-vitrine à l'ouest
  mur('x', xe, zf, zs, 1);
  // fenêtre : cadre, croisillons
  const xw = xo - 0.08;
  for (const z of [-1.75, -0.03, 1.7]) l.push({ a: [xw - 0.06, 0.95, z], b: [xw + 0.06, 2.85, z + 0.06], c: '#2a1a10' });
  for (const y of [0.92, 1.88, 2.84]) l.push({ a: [xw - 0.07, y, -1.75], b: [xw + 0.07, y + 0.06, 1.76], c: '#2a1a10' });
  // plafond à poutres
  l.push({ a: [xo - 0.2, yp, zf - 0.2], b: [xe + 0.2, yp + 0.15, zs], c: '#3a2618' });
  for (let z = zf + 0.6; z < zs; z += 1.4) l.push({ a: [xo, yp - 0.22, z], b: [xe, yp, z + 0.22], c: '#2e1d12' });
  // comptoir sous la fenêtre
  const [cx, , cz] = BOUTIQUE.comptoir;
  l.push({ a: [cx - 0.45, 0, cz - 1.5], b: [cx + 0.45, 0.95, cz + 1.5], c: '#4a2c1a' });
  l.push({ a: [cx - 0.55, 0.95, cz - 1.6], b: [cx + 0.55, 1.02, cz + 1.6], c: '#6e4a2e' });
  for (let k = 0; k < 4; k++) l.push({ a: [cx + 0.45, 0.15, cz - 1.4 + k * 0.75], b: [cx + 0.47, 0.8, cz - 0.8 + k * 0.75], c: '#3a2214' });
  l.push({ a: [cx - 0.2, 1.02, cz - 1.2], b: [cx + 0.2, 1.32, cz - 0.7], c: '#b08a3a', lum: 1.1 }); // caisse enregistreuse
  l.push({ a: [cx - 0.15, 1.32, cz - 1.12], b: [cx + 0.1, 1.45, cz - 0.78], c: '#c8a04a', lum: 1.1 });
  l.push({ a: [cx - 0.2, 1.02, cz + 0.2], b: [cx + 0.15, 1.07, cz + 0.65], c: '#e8dcc0' }); // registre ouvert
  l.push({ a: [cx - 0.21, 1.02, cz + 0.42], b: [cx + 0.16, 1.075, cz + 0.44], c: '#5a3a24' });
  // horloge de parquet
  const [hx, , hz] = BOUTIQUE.horloge;
  l.push({ a: [hx - 0.35, 0, hz - 0.2], b: [hx + 0.35, 0.5, hz + 0.25], c: '#3e2416' });
  l.push({ a: [hx - 0.28, 0.5, hz - 0.18], b: [hx + 0.28, 1.75, hz + 0.2], c: '#4a2c1a' });
  l.push({ a: [hx - 0.36, 1.75, hz - 0.2], b: [hx + 0.36, 2.55, hz + 0.25], c: '#3e2416' });
  l.push({ a: [hx - 0.4, 2.55, hz - 0.22], b: [hx + 0.4, 2.7, hz + 0.28], c: '#2e1a10' });
  l.push({ a: [hx - 0.12, 2.7, hz - 0.1], b: [hx + 0.12, 2.85, hz + 0.2], c: '#2e1a10' });
  l.push({ a: [hx - 0.27, 1.85, hz + 0.25], b: [hx + 0.27, 2.45, hz + 0.27], c: '#efe3c4', lum: 1.1 }); // cadran
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, r = 0.22;
    l.push({ a: [hx + Math.sin(a) * r - 0.012, 2.15 + Math.cos(a) * r - 0.012, hz + 0.27], b: [hx + Math.sin(a) * r + 0.012, 2.15 + Math.cos(a) * r + 0.012, hz + 0.28], c: '#2a1a10' });
  }
  l.push({ a: [hx - 0.2, 0.6, hz + 0.2], b: [hx + 0.2, 1.65, hz + 0.205], c: '#1e140c' }); // fond du balancier
  // vitrine d'urnes à l'est
  l.push({ a: [xe - 0.6, 0, 0.4], b: [xe, 0.9, 2.4], c: '#3e2416' });
  l.push({ a: [xe - 0.62, 0.9, 0.38], b: [xe, 0.95, 2.42], c: '#6e4a2e' });
  l.push({ a: [xe - 0.55, 0.95, 0.45], b: [xe - 0.05, 1.9, 0.5], c: '#2e1a10' });
  l.push({ a: [xe - 0.55, 0.95, 2.3], b: [xe - 0.05, 1.9, 2.35], c: '#2e1a10' });
  l.push({ a: [xe - 0.6, 1.9, 0.4], b: [xe, 1.98, 2.4], c: '#3e2416' });
  for (let k = 0; k < 3; k++) {
    const z = 0.8 + k * 0.6, col = ['#7a8a8a', '#a07a4a', '#5a6a7a'][k];
    l.push({ a: [xe - 0.42, 0.95, z - 0.1], b: [xe - 0.18, 1.3, z + 0.1], c: col, lum: 1.05 });
    l.push({ a: [xe - 0.36, 1.3, z - 0.06], b: [xe - 0.24, 1.42, z + 0.06], c: col });
  }
  // pancarte vierge au-dessus du coin d'Elmer (cadre sombre, fond crème), suspendue à deux chaînettes
  const [px, py, pz] = BOUTIQUE.pancarte;
  l.push({ a: [px - 0.62, py - 0.3, pz - 0.03], b: [px + 0.62, py + 0.3, pz + 0.03], c: '#2a1a10' });
  l.push({ a: [px - 0.55, py - 0.24, pz + 0.03], b: [px + 0.55, py + 0.24, pz + 0.05], c: '#e9dab4', lum: 1.05 });
  for (const dx of [-0.5, 0.5]) l.push({ a: [px + dx - 0.01, py + 0.3, pz - 0.01], b: [px + dx + 0.01, BOUTIQUE.plafond - 0.2, pz + 0.01], c: '#6a5a4a' });
  // tapis élimé, chaise, porte-manteau avec haut-de-forme
  l.push({ a: [-1.6, 0, -0.6], b: [1.4, 0.015, 1.6], c: '#5a2a24' });
  l.push({ a: [-1.5, 0.015, -0.5], b: [1.3, 0.02, 1.5], c: '#6e3a2e' });
  l.push({ a: [-2.6, 0.45, -2.6], b: [-2.1, 0.5, -2.1], c: '#4a2c1a' });
  for (const [dx, dz] of [[0, 0], [0.42, 0], [0, 0.42], [0.42, 0.42]]) l.push({ a: [-2.6 + dx, 0, -2.6 + dz], b: [-2.52 + dx, 0.45, -2.52 + dz], c: '#3a2214' });
  l.push({ a: [-2.6, 0.5, -2.62], b: [-2.1, 1.1, -2.54], c: '#4a2c1a' });
  return l;
}

export type PropsBoutique = {
  f?: number;
  /** cercueil d'Elmer dans le coin (défaut true) ; false pour le poser soi-même */
  cercueilElmer?: boolean;
  /** heure affichée par l'horloge en minutes depuis midi (défaut 6 h 40 qui avance doucement avec f) */
  heure?: number;
  /** rai de poussière dans la lumière de la fenêtre (défaut true) */
  poussiere?: boolean;
};

export const Boutique: React.FC<PropsBoutique> = ({ f, cercueilElmer = true, heure, poussiere = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geo = useMemo(() => boites(piece()), []);
  const [hx, , hz] = BOUTIQUE.horloge;
  const min = heure ?? 400 + t / 30;
  const aM = ((min % 60) / 60) * Math.PI * 2, aH = ((min / 60) % 12) / 12 * Math.PI * 2;
  const bal = Math.sin((t / 30) * Math.PI) * 0.22; // balancier : une seconde par battement
  const noir = matUni('#1a120c', 0.6);
  const laiton = matUni('#d0a248', 0.35, 0.7);
  return (
    <group>
      <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
      {/* aiguilles et balancier */}
      <group position={[hx, 2.15, hz + 0.29]}>
        <mesh rotation={[0, 0, -aH]} material={noir}>
          <boxGeometry args={[0.03, 0.26, 0.01]} />
        </mesh>
        <mesh rotation={[0, 0, -aM]} position={[0, 0, 0.005]} material={noir}>
          <boxGeometry args={[0.02, 0.38, 0.01]} />
        </mesh>
      </group>
      <group position={[hx, 1.7, hz + 0.22]} rotation={[0, 0, bal]}>
        <mesh position={[0, -0.45, 0]} material={laiton}>
          <boxGeometry args={[0.025, 0.9, 0.015]} />
        </mesh>
        <mesh position={[0, -0.92, 0]} material={laiton}>
          <boxGeometry args={[0.16, 0.16, 0.03]} />
        </mesh>
      </group>
      {/* trois cercueils fermés debout le long du mur du fond, un couché sur tréteaux */}
      <Cercueil debout at={[-3.7, 0, -3.05]} penche={4} f={t} />
      <Cercueil debout at={[-2.85, 0, -3.05]} penche={4} f={t} bois="#5a3a26" />
      <Cercueil debout at={[1.15, 0, -3.05]} penche={4} f={t} bois="#3a2416" />
      <Cercueil at={[4.0, 0.62, 2.4]} yaw={0} f={t} bois="#6a4630" />
      {[[3.75, 1.9], [3.75, 2.9], [4.25, 1.9], [4.25, 2.9]].map(([x, z], k) => (
        <mesh key={k} position={[x, 0.31, z]} material={noir}>
          <boxGeometry args={[0.06, 0.62, 0.06]} />
        </mesh>
      ))}
      {cercueilElmer ? <Cercueil debout sansCouvercle at={BOUTIQUE.coinElmer.at} yaw={BOUTIQUE.coinElmer.yaw} penche={5} f={t} /> : null}
      {/* lumières : lampe à pétrole du comptoir, suspension, bougeoir du coin */}
      <Lanterne at={[BOUTIQUE.comptoir[0], 1.02, BOUTIQUE.comptoir[2] + 1.15]} piquet={0} f={t} graine={2} force={0.7} portee={6} />
      <group position={[0.2, 3.0, 0.4]}>
        <mesh position={[0, 0.3, 0]} material={noir}>
          <boxGeometry args={[0.02, 0.6, 0.02]} />
        </mesh>
        <mesh material={matLumiere('#ffcf86')}>
          <boxGeometry args={[0.22, 0.18, 0.22]} />
        </mesh>
        <mesh position={[0, 0.12, 0]} material={matUni('#2a4a3a', 0.5)}>
          <boxGeometry args={[0.5, 0.06, 0.5]} />
        </mesh>
        <pointLight position={[0, -0.15, 0]} color="#ffb868" intensity={7 * (0.94 + 0.06 * Math.sin(t * 0.5))} distance={9} decay={1.6} />
      </group>
      <group position={[2.35, 1.55, -3.3]}>
        <mesh material={laiton}>
          <boxGeometry args={[0.1, 0.05, 0.22]} />
        </mesh>
        <mesh position={[0, 0.12, 0.06]} material={matUni('#f2e8d0', 0.7)}>
          <boxGeometry args={[0.05, 0.2, 0.05]} />
        </mesh>
        <mesh position={[0, 0.25 + 0.01 * Math.sin(t * 1.7), 0.06]} scale={[1, 1 + 0.15 * Math.sin(t * 2.3), 1]} material={matLumiere('#ffd890')}>
          <boxGeometry args={[0.04, 0.07, 0.04]} />
        </mesh>
        <pointLight position={[0.3, 0.3, 0.4]} color="#ffb060" intensity={3.2 * (0.9 + 0.1 * Math.sin(t * 1.9))} distance={4} decay={1.6} />
      </group>
      {/* vitre qui rayonne, lumière d'appoint du rai de soleil */}
      <mesh position={[BOUTIQUE.murOuest - 0.1, 1.9, 0]} material={matLumiere('#ffd9a0')}>
        <boxGeometry args={[0.02, 1.88, 3.42]} />
      </mesh>
      <pointLight position={[-2.6, 1.6, 0]} color="#ffb070" intensity={5} distance={8} decay={1.5} />
      {poussiere ? <Poussiere centre={[-2.4, 1.3, 0]} etendue={[2.0, 1.1, 1.6]} f={t} n={90} taille={0.022} /> : null}
    </group>
  );
};
