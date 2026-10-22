import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { fbm, hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { AUTOMNE, ETE, mixLook, soleil } from '../../kit/saisons';
import { noise } from '../../../anim/motion';
import { CaisseBoucheTrou, GAG, Mule, RUE, reperesMule } from '../../persos/Mule';
import type { ActionMule, MuleProps } from '../../persos/Mule';

// Banc d'essai de la mule : un sentier de montagne en été, soleil bas.
//   0-50    repos vivant, de près (le visage)
//   50-120  marche chargée, suivie de trois quarts
//   120-250 LE GAG complet de trois quarts : marche, arrêt, tête vers la caisse, renifle, stupeur, ruade, détale
//   250-300 ruade en boucle, de profil
// Une seule action sur toute la durée : --props='{"essai":"detale","vue":"profil"}' (vue : trois, profil, face, pres).

const SOL = 4;
const SENTIER_Z = 19.5;

function sentier(): Grid {
  const g = new Grid(80, 30, 60);
  for (let z = 0; z < 60; z++)
    for (let x = 0; x < 80; x++) {
      // prairie plate autour du sentier, puis le terrain monte doucement vers le sud (fond de l'image)
      const pente = z > 30 ? Math.max(0, Math.floor((z - 30) * 0.42 + 5 * (fbm(x / 11, z / 11, 7) - 0.35))) : 0;
      const h = SOL - 1 + pente;
      g.fill(x, 0, z, x, h - 1, z, pente > 7 && hash2(x, z, 2) > 0.5 ? B.stone : B.dirt);
      const dz = Math.abs(z + 0.5 - SENTIER_Z + 1.2 * Math.sin(x / 7));
      const surSentier = dz < 1.7;
      const dessus = surSentier ? (hash2(x, z, 3) > 0.72 ? B.coarse : hash2(x, z, 4) > 0.9 ? B.gravel : B.dirt) : pente > 8 && hash2(x, z, 5) > 0.4 ? B.stone : hash2(x, z, 6) > 0.9 && dz < 3 ? B.coarse : B.grass;
      g.set(x, h, z, dessus);
    }
  // épinettes : quelques-unes au bord de la prairie, la forêt sur le versant
  for (let i = 0; i < 44; i++) {
    const x = 2 + Math.floor(hash2(i, 1, 11) * 76), z = i < 9 ? 25 + Math.floor(hash2(i, 2, 11) * 5) : 31 + Math.floor(hash2(i, 2, 11) * 27);
    const y = g.top(x, z);
    const h = 6 + Math.floor(hash2(i, 3, 11) * 6);
    g.fill(x, y + 1, z, x, y + h, z, B.log);
    for (let k = 2; k <= h + 1; k++) {
      const r = Math.max(0, Math.floor((h + 2 - k) / 2.4));
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > h)) g.set(x + dx, y + k, z + dz, B.spruce);
    }
  }
  // rochers posés dans la prairie, derrière le sentier (repères d'échelle, jamais devant la mule)
  g.fill(41, SOL, 24, 43, SOL + 1, 25, B.stone);
  g.set(42, SOL + 2, 24, B.stone);
  g.fill(27, SOL, 23, 28, SOL, 24, B.stone);
  g.set(34, SOL, 26, B.stone);
  return g;
}
const GRILLE = sentier();

// été, fin d'après-midi : soleil bas venu de l'est du cadre (il éclaire la face de la mule qui marche vers +X)
const LOOK = { ...mixLook(ETE, AUTOMNE, 0.4), sunDir: soleil(104, 21), sunColor: '#ffe2b4', sunIntensity: 3.1, hemiIntensity: 0.6, fogNear: 30, fogFar: 260, bloom: 0.36 };

type Vue = 'trois' | 'profil' | 'face' | 'pres';
type Segment = { de: number; a: number; action: ActionMule; x: number; vue: Vue; avant?: number };
const SEGMENTS: Segment[] = [
  { de: 0, a: 50, action: 'repos', x: 34, vue: 'pres' },
  { de: 50, a: 120, action: 'marche', x: 31, vue: 'trois' },
  { de: 120, a: 250, action: 'gag', x: 32.2, vue: 'trois', avant: 20 },
  { de: 250, a: 300, action: 'rue', x: 34, vue: 'profil' },
];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function camera(f: number, s: Segment, m: MuleProps): Cam {
  const l = f - s.de;
  const r = reperesMule(m);
  // point suivi : le milieu de la mule au sol (lissé : la caméra ne saute pas avec les ruades)
  const cx = r.sol[0];
  const vit: V3 = [0.04 * noise('mcx', f / 40), 0.03 * noise('mcy', f / 50), 0];
  let c: Cam;
  switch (s.vue) {
    case 'pres':
      c = camKeys(l, [
        [0, { pos: [cx + 4.6, SOL + 1.75, SENTIER_Z - 3.6], target: [cx + 1.3, SOL + 1.5, SENTIER_Z - 0.1], fov: 36, bokeh: 2 }],
        [50, { pos: [cx + 4.3, SOL + 1.8, SENTIER_Z - 4.0], target: [cx + 1.25, SOL + 1.45, SENTIER_Z - 0.1], fov: 36, bokeh: 2 }],
      ]);
      break;
    case 'profil':
      c = { pos: [cx + 1.2, SOL + 1.2, SENTIER_Z - 13], target: [cx + 0.5, SOL + 1.3, SENTIER_Z], fov: 38, bokeh: 1 };
      c = shake(c, l % RUE.duree, RUE.impact, 0.05, 10, 9);
      break;
    case 'face':
      c = { pos: [cx + 8.5, SOL + 1.3, SENTIER_Z - 1.2], target: [cx, SOL + 1.25, SENTIER_Z], fov: 34, bokeh: 1.2 };
      break;
    default:
      if (s.action === 'gag') {
        // la caméra attend la mule à l'endroit de l'arrêt, se resserre pendant qu'elle renifle, encaisse la ruade, la laisse filer
        const x0 = s.x + 0.9;
        const A = s.avant ?? 0;
        c = camKeys(l, [
          [0, { pos: [x0 + 6.4, SOL + 1.25, SENTIER_Z - 6.6], target: [x0 - 0.25, SOL + 1.2, SENTIER_Z], fov: 37, bokeh: 1.4 }],
          [A + GAG.stupeur - 4, { pos: [x0 + 5.7, SOL + 1.3, SENTIER_Z - 5.9], target: [x0 - 0.1, SOL + 1.25, SENTIER_Z], fov: 35, bokeh: 1.6 }],
          [A + GAG.detale, { pos: [x0 + 6.1, SOL + 1.25, SENTIER_Z - 6.3], target: [x0, SOL + 1.2, SENTIER_Z], fov: 37, bokeh: 1.4 }],
          [A + GAG.detale + 26, { pos: [x0 + 6.6, SOL + 1.25, SENTIER_Z - 6.5], target: [x0 + 1.8, SOL + 1.2, SENTIER_Z], fov: 38, bokeh: 1.2 }],
        ]);
        c = shake(c, l, A + GAG.stupeur + 5, 0.03, 12, 10);
        c = shake(c, l, A + GAG.rue + RUE.impact, 0.07, 10, 8);
      } else {
        c = { pos: [cx + 6.4, SOL + 1.25, SENTIER_Z - 6.6], target: [cx - 0.2, SOL + 1.2, SENTIER_Z], fov: 37, bokeh: 1.4 };
      }
  }
  return { ...c, pos: add(c.pos, vit), target: add(c.target, vit) };
}

export const ParachuteTestMule: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as { essai?: ActionMule; vue?: Vue; raw?: boolean; nue?: boolean };
  const seg: Segment = props.essai ? { de: 0, a: 300, action: props.essai, x: 33, vue: props.vue ?? 'trois', avant: 20 } : (SEGMENTS.find((s) => f >= s.de && f < s.a) ?? SEGMENTS[SEGMENTS.length - 1]);
  const vue = props.vue ?? seg.vue;
  const mule: MuleProps = { f: f - seg.de, action: seg.action, at: [seg.x, SOL, SENTIER_Z], yaw: 90, cote: 1, avant: seg.avant, graine: 'bourrique' };
  const cam = camera(f, { ...seg, vue }, mule);
  const r = reperesMule(mule);
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={LOOK} shadowSize={9} shadowCenter={[r.sol[0], SOL, SENTIER_Z]} raw={Boolean(props.raw)}>
        <VoxelWorld grid={GRILLE} />
        <Mule {...mule} bat={!props.nue} caisseGauche={<CaisseBoucheTrou />} caisseDroite={<CaisseBoucheTrou />} />
      </Stage>
    </AbsoluteFill>
  );
};
