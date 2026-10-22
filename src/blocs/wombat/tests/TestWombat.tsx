import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { GOLDEN_HOUR, Stage } from '../../kit/Stage';
import type { Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { fbm, hash2 } from '../../kit/noise';
import { Box, Joint } from '../../kit/rig';
import type { Cam, V3 } from '../../kit/camera';
import { NUIT, soleil } from '../../kit/saisons';
import { noise } from '../../../anim/motion';
import { CUBE_DERRIERE, COUPE_WOMBAT, CubeBoucheTrou, PIEDESTAL_DISTANCE, TROT_VITESSE, Wombat, capVers, etapesPiedestal, reperesWombat } from '../../persos/Wombat';
import type { ActionWombat, EtapeWombat, WombatProps } from '../../persos/Wombat';

// Banc d'essai du wombat : un coin de bush, crépuscule doré puis nuit de lune claire.
//   0-102   CRÉPUSCULE, de près : mâchonne → air innocent (un 4e cube « pop » sur la pierre derrière lui) → regard
//           par-dessus l'épaule → regard caméra
//   102-181 NUIT, plan moyen : trottine en se dandinant → pattes avant sur la souche (« pop » derrière) → redescend, satisfait
//   181-300 NUIT, trois quarts : renifle le cube sur la pierre → perplexe → gêné → assis qui applaudit → bâille → rentre au terrier
// Une seule action sur toute la durée : --props='{"essai":"baille","vue":"face","nuit":true}'
//   essai : une action, ou "coupe" (planche en coupe ; "k":0.4 pour voir la transition) ; vue : pres, trois, profil, face, large.

const SOL = 3;
const Z0 = 20;

function bush(): Grid {
  const g = new Grid(64, 20, 48);
  for (let z = 0; z < 48; z++)
    for (let x = 0; x < 64; x++) {
      // le terrain monte doucement vers le sud (fond de l'image)
      const pente = z > 27 ? Math.max(0, Math.floor((z - 27) * 0.3 + 3 * (fbm(x / 9, z / 9, 5) - 0.4))) : 0;
      const h = SOL - 1 + pente;
      g.fill(x, 0, z, x, h - 1, z, B.dirt);
      const sentier = Math.abs(z + 0.5 - Z0 + 0.8 * Math.sin(x / 6)) < 1.6;
      const n = fbm(x / 5, z / 5, 9);
      g.set(x, h, z, sentier ? (hash2(x, z, 3) > 0.7 ? B.coarse : B.dirt) : n > 0.56 ? B.sand : n < 0.36 ? B.coarse : hash2(x, z, 4) > 0.8 ? B.dirt : B.sand);
    }
  // eucalyptus au fond : troncs clairs, houppiers hauts
  for (let i = 0; i < 16; i++) {
    const x = 3 + Math.floor(hash2(i, 1, 21) * 58), z = 26 + Math.floor(hash2(i, 2, 21) * 18);
    const y = g.top(x, z);
    const h = 7 + Math.floor(hash2(i, 3, 21) * 5);
    g.fill(x, y + 1, z, x, y + h, z, B.birch);
    for (let dy = -1; dy <= 1; dy++) {
      const r = dy === 0 ? 2 : 1;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 1 && hash2(x + dx, z + dz, 30 + dy) > 0.15) g.set(x + dx, y + h + dy, z + dz, B.aspen);
    }
  }
  return g;
}
const GRILLE = bush();

// touffes d'herbe sèche blonde (jamais sur le sentier du wombat) : elles meublent le bas du cadre
const BLOND = ['#d9c77e', '#c9b56a', '#e3d491', '#b8a65c'];
type Touffe = { at: V3; h: number; c: number; r: number };
const TOUFFES: Touffe[] = [];
for (let i = 0; i < 260; i++) {
  const x = 6 + hash2(i, 1, 40) * 44, z = 13 + hash2(i, 2, 40) * 12;
  if (Math.abs(z - Z0) < 0.75) continue;
  TOUFFES.push({ at: [x, SOL, z], h: 0.1 + 0.16 * hash2(i, 3, 40), c: Math.floor(hash2(i, 4, 40) * 4), r: hash2(i, 5, 40) * 90 });
}
const Touffes: React.FC<{ f: number }> = ({ f }) => (
  <>
    {TOUFFES.map((t, i) => {
      const vent = 5 * Math.sin(f / 14 + t.at[0] * 0.7);
      return (
        <Joint key={i} at={t.at} rot={[0, t.r, 0]}>
          {[-2, -1, 0, 1, 2].map((k) => (
            <Joint key={k} rot={[k * 11, 0, k * 13 + vent]}>
              <Box size={[0.02, t.h * (1 - 0.15 * Math.abs(k)), 0.02]} at={[k * 0.025, (t.h * (1 - 0.15 * Math.abs(k))) / 2, (k % 2) * 0.02]} color={BLOND[(t.c + k + 4) % 4]} />
            </Joint>
          ))}
        </Joint>
      );
    })}
  </>
);

/** Pierre plate bouche-trou (cotes du contrat : dessus à 0,35, 0,9 × 0,5) ; `long` : son grand axe est le long de X. */
const Pierre: React.FC<{ at: V3; long?: boolean }> = ({ at, long }) => (
  <Joint at={at} rot={[0, long ? 90 : 0, 0]}>
    <Box size={[0.5, 0.31, 0.9]} at={[0, 0.155, 0]} color="#8b8a84" />
    <Box size={[0.44, 0.04, 0.84]} at={[0, 0.33, 0]} color="#a3a29a" />
    <Box size={[0.56, 0.12, 0.7]} at={[0.01, 0.06, 0.02]} color="#77766f" />
  </Joint>
);
/** Souche bouche-trou (dessus à 0,45, diamètre 0,6). */
const Souche: React.FC<{ at: V3 }> = ({ at }) => (
  <Joint at={at}>
    <Box size={[0.6, 0.43, 0.44]} at={[0, 0.215, 0]} color="#6f5238" />
    <Box size={[0.44, 0.43, 0.6]} at={[0, 0.215, 0]} color="#69492f" />
    <Box size={[0.52, 0.02, 0.52]} at={[0, 0.44, 0]} color="#d2b283" />
    <Box size={[0.3, 0.004, 0.3]} at={[0, 0.452, 0]} color="#b99665" />
    <Box size={[0.2, 0.1, 0.72]} at={[0.1, 0.05, 0]} color="#5f432b" />
  </Joint>
);

// crépuscule doré : soleil très bas venu de l'est du cadre (il éclaire la face du wombat tourné vers +X), ombres longues
const CREPUSCULE: Look = { ...GOLDEN_HOUR, sunDir: soleil(112, 13), sunColor: '#ffbf7e', sunIntensity: 3.3, skyLight: '#a9b4e6', groundLight: '#7a5a3e', hemiIntensity: 0.62, horizon: '#ffc591', zenith: '#5a79c8', fog: '#f0c097', fogNear: 14, fogFar: 150, exposure: 0.95, bloom: 0.42, vignette: 0.42, saturation: 0.1, contrast: 0.08 };
// nuit de lune claire : bleutée, lisible, la lune découpe les silhouettes
const NUIT_CLAIRE: Look = { ...NUIT, sunDir: soleil(118, 30), sunColor: '#b7ccff', sunIntensity: 1.9, skyLight: '#6f8ad2', groundLight: '#2c3550', hemiIntensity: 0.95, horizon: '#31466f', zenith: '#0b1530', fog: '#27375a', fogNear: 16, fogFar: 170, exposure: 1.3, bloom: 0.5, vignette: 0.42, saturation: -0.02, contrast: 0.05, etoiles: 0.9 };

type Vue = 'pres' | 'trois' | 'profil' | 'face' | 'large';
type Segment = { de: number; a: number; w: Partial<WombatProps>; x: number; vue: Vue; nuit: boolean; decor: 'pierreDerriere' | 'souche' | 'pierreDevant' | 'rien'; fixe?: boolean };

const E_SOUCHE = etapesPiedestal(14);
const A_SUITE: EtapeWombat[] = [[0, 'machonne'], [30, 'innocent', { epaule: 22 }], [87, 'camera']];
const B_SUITE: EtapeWombat[] = [[0, 'trottine'], [24, 'piedestal', { piedestal: 0.45, tenue: 14 }]];
const C_SUITE: EtapeWombat[] = [[0, 'renifle', { hauteur: 0.43 }], [18, 'perplexe'], [36, 'gene'], [52, 'applaudit'], [70, 'baille'], [98, 'terrier', { distance: 3 }]];
const SEGMENTS: Segment[] = [
  { de: 0, a: 102, w: { suite: A_SUITE, cubeSur: 0.35 }, x: 14, vue: 'pres', nuit: false, decor: 'pierreDerriere' },
  { de: 102, a: 181, w: { suite: B_SUITE }, x: 20, vue: 'trois', nuit: true, decor: 'souche' },
  { de: 181, a: 300, w: { suite: C_SUITE }, x: 30, vue: 'trois', nuit: true, decor: 'pierreDevant', fixe: true },
];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function camera(f: number, vue: Vue, c: V3): Cam {
  const [cx, , cz] = c;
  const vit: V3 = [0.03 * noise('wcx', f / 40), 0.02 * noise('wcy', f / 50), 0];
  let cam: Cam;
  switch (vue) {
    case 'pres':
      cam = { pos: [cx + 4.3 - 0.004 * f, SOL + 1.05, cz - 4.2], target: [cx - 0.05, SOL + 0.2, cz], fov: 27, bokeh: 1.6 };
      break;
    case 'profil':
      cam = { pos: [cx, SOL + 0.7, cz - 8], target: [cx, SOL + 0.2, cz], fov: 27, bokeh: 1 };
      break;
    case 'face':
      cam = { pos: [cx + 6.5, SOL + 0.8, cz - 0.8], target: [cx, SOL + 0.22, cz], fov: 26, bokeh: 1.4 };
      break;
    case 'large':
      cam = { pos: [cx + 9, SOL + 2.4, cz - 10], target: [cx, SOL + 0.1, cz], fov: 34, bokeh: 0.6 };
      break;
    default:
      cam = { pos: [cx + 5.6, SOL + 1.5, cz - 6.4], target: [cx + 0.1, SOL + 0.05, cz], fov: 30, bokeh: 1.2 };
  }
  return { ...cam, pos: add(cam.pos, vit), target: add(cam.target, vit) };
}

export const WombatTestWombat: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as { essai?: ActionWombat | 'coupe'; vue?: Vue; nuit?: boolean; raw?: boolean; k?: number; cote?: 1 | -1; hauteur?: number };
  let seg: Segment;
  if (props.essai === 'coupe') seg = { de: 0, a: 300, w: { coupe: props.k ?? true }, x: 36, vue: props.vue ?? 'profil', nuit: Boolean(props.nuit), decor: 'rien' };
  else if (props.essai) {
    const decor = props.essai === 'piedestal' ? 'souche' : props.essai === 'renifle' && (props.hauteur ?? 0.43) > 0 ? 'pierreDevant' : props.essai === 'innocent' || props.essai === 'machonne' ? 'pierreDerriere' : 'rien';
    seg = { de: 0, a: 300, w: { action: props.essai, piedestal: 0.45, hauteur: props.hauteur ?? 0.43, cote: props.cote, cubeSur: decor === 'pierreDerriere' ? 0.35 : 0 }, x: 36, vue: props.vue ?? 'trois', nuit: Boolean(props.nuit), decor, fixe: props.essai === 'terrier' };
  } else seg = SEGMENTS.find((s) => f >= s.de && f < s.a) ?? SEGMENTS[SEGMENTS.length - 1];
  const l = f - seg.de;
  const at: V3 = [seg.x, SOL, Z0];
  const base: WombatProps = { f: l, at, yaw: 90, graine: 'cubique', ...seg.w };
  const vue = props.vue ?? seg.vue;
  const r0 = reperesWombat(base);
  // la caméra suit le wombat (sauf quand il s'en va vers son terrier : on le regarde partir)
  const depart = reperesWombat({ ...base, f: seg === SEGMENTS[2] ? 98 : 0 }).sol;
  const centre: V3 = seg.fixe ? depart : [r0.sol[0], SOL, Z0];
  const cam = camera(f, vue, centre);
  // regard caméra : le cap est calculé depuis la position de la caméra
  const w: WombatProps = { ...base, cap: capVers(base, cam.pos) };
  const r = reperesWombat(w);

  // décor bouche-trou autour de lui
  let decor: React.ReactNode = null;
  if (seg.decor === 'pierreDerriere') {
    // la pierre plate derrière lui, trois cubes alignés, le quatrième surgit à l'endroit du repère `cube`
    const pop = seg.w.suite ? l - (30 + 22 - 8) : l - 30;
    const cube = reperesWombat({ ...w, f: 0 }).cube;
    decor = (
      <>
        <Pierre at={[at[0] - CUBE_DERRIERE - 0.03, SOL, Z0]} />
        {[-0.34, -0.17, 0.2].map((dz, i) => (
          <CubeBoucheTrou key={i} at={[cube[0] + 0.02 * (i - 1), cube[1], Z0 + dz]} yaw={[8, -6, 12][i]} />
        ))}
        <CubeBoucheTrou at={[cube[0], cube[1], cube[2] + 0.02]} pop={pop / 12} yaw={-4} />
      </>
    );
  } else if (seg.decor === 'souche') {
    const debut = seg.w.suite ? 24 : 0;
    const E = seg.w.suite ? E_SOUCHE : etapesPiedestal();
    const xs = at[0] + (seg.w.suite ? TROT_VITESSE * 24 : 0) + PIEDESTAL_DISTANCE + 0.3;
    const cube = reperesWombat({ ...w, f: debut + E.pose + 6 }).cube;
    decor = (
      <>
        <Souche at={[xs, SOL, Z0]} />
        <CubeBoucheTrou at={cube} pop={(l - (debut + E.pose + 6)) / 12} yaw={10} />
      </>
    );
  } else if (seg.decor === 'pierreDevant') {
    decor = (
      <>
        <Pierre at={[at[0] + 0.72 + 0.25, SOL, Z0]} />
        <CubeBoucheTrou at={[at[0] + 0.72 + 0.14, SOL + 0.35, Z0 + 0.03]} yaw={14} />
      </>
    );
  }
  // planche en coupe : on montre la boîte intérieure exportée (bouche → ventre → arrière)
  const k = typeof w.coupe === 'number' ? w.coupe : w.coupe ? 1 : 0;
  const boite =
    k >= 1 ? (
      <>
        {([r.coupe.bouche, r.coupe.gorge, r.coupe.arriere] as V3[]).map((p, i) => (
          <Box key={i} size={[0.012, 0.035, 0.035]} at={add(p, [0, 0, -0.02])} color="#e58c94" />
        ))}
        <Box size={[COUPE_WOMBAT.ventre.zMax - COUPE_WOMBAT.ventre.zMin, 0.012, 0.012]} at={add(r.coupe.ventreCentre, [0, (COUPE_WOMBAT.ventre.yMax - COUPE_WOMBAT.ventre.yMin) / 2, -0.02])} color="#e58c94" />
        <Box size={[COUPE_WOMBAT.ventre.zMax - COUPE_WOMBAT.ventre.zMin, 0.012, 0.012]} at={add(r.coupe.ventreCentre, [0, -(COUPE_WOMBAT.ventre.yMax - COUPE_WOMBAT.ventre.yMin) / 2, -0.02])} color="#e58c94" />
      </>
    ) : null;
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={seg.nuit ? NUIT_CLAIRE : CREPUSCULE} shadowSize={7} shadowCenter={[r.sol[0], SOL, Z0]} raw={Boolean(props.raw)}>
        <VoxelWorld grid={GRILLE} />
        <Touffes f={f} />
        {decor}
        <Wombat {...w} />
        {boite}
      </Stage>
    </AbsoluteFill>
  );
};
