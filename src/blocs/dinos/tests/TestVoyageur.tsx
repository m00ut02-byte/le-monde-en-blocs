import React, { useMemo } from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { ETE } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import type { Cam, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import { ARCHET, Humain, repereHumain } from '../../persos/Humain';
import type { ActionHumain } from '../../persos/Humain';
import { Teleport, TELEPORT_PIC } from '../objets/Teleport';

// Banc d'essai du VOYAGEUR de la vidéo 16 (300 images) : l'éclair de téléportation puis les 12 gestes, sur un sol neutre.
// Pot-pourri aux clés resserrées ; un essai seul sur toute la durée, aux réglages par défaut : props {"essai":"croque"}
// (teleport, arrivee, departCourse, accroupiObserve, retientSouffle, tendMainEau, reculChute, frotteBaton,
// assisPlateforme, assisFeu, tendMainRetire, croque, insouciant). Archet, larve, feu et plateforme sont des TÉMOINS
// (les vrais sont dans la brique camp) posés sur les points d'attache.

const SOL = 2;
let grilleCache: Grid | null = null;
function decor(): Grid {
  if (grilleCache) return grilleCache;
  const g = new Grid(30, 4, 30);
  for (let z = 0; z < 30; z++)
    for (let x = 0; x < 30; x++) {
      g.fill(x, 0, z, x, SOL - 2, z, B.dirt);
      g.set(x, SOL - 1, z, hash2(Math.floor(x / 2), Math.floor(z / 2), 7) > 0.7 ? B.coarse : B.dirt);
    }
  grilleCache = g;
  return g;
}

type Seg = { nom: string; from: number; to: number; cles?: Record<string, number> };
const SEGS: Seg[] = [
  { nom: 'teleport', from: 0, to: 46, cles: { releve: 10, regarde: 16, ebahi: 34 } },
  { nom: 'departCourse', from: 46, to: 74 },
  { nom: 'accroupiObserve', from: 74, to: 96 },
  { nom: 'retientSouffle', from: 96, to: 118, cles: { inspire: 3, tient: 6, souffle: 16 } },
  { nom: 'tendMainEau', from: 118, to: 136, cles: { genou: 7, tend: 14 } },
  { nom: 'reculChute', from: 136, to: 160 },
  { nom: 'frotteBaton', from: 160, to: 186, cles: { debut: 2, flamme: 17 } },
  { nom: 'assisPlateforme', from: 186, to: 204 },
  { nom: 'assisFeu', from: 204, to: 222 },
  { nom: 'tendMainRetire', from: 222, to: 240, cles: { tend: 6, retire: 11 } },
  { nom: 'croque', from: 240, to: 276, cles: { porte: 5, croque: 9, grimace: 11, gout: 20, pouce: 27 } },
  { nom: 'insouciant', from: 276, to: 300 },
];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (P: V3, l: number, pos: V3, cible: V3, fov: number, bokeh = 2): Cam => ({ pos: add(add(P, pos), vit(l)), target: add(add(P, cible), vit(l)), fov, bokeh });

/** Témoins : larve (segments beige-orangé), archet (bâton + arc), feu, plateforme. */
const Larve: React.FC<{ at: V3 }> = ({ at }) => (
  <>
    {[0, 1, 2, 3].map((i) => (
      <Box key={i} size={[0.05 - 0.006 * i, 0.05 - 0.006 * i, 0.04]} at={add(at, [0, 0.01 * Math.sin(i), 0.035 * i])} color={i % 2 ? '#d9b27a' : '#e2bd86'} />
    ))}
  </>
);
const Archet: React.FC<{ P: V3; main: V3 }> = ({ P, main }) => {
  const bas = add(P, ARCHET.pointe), haut = add(P, ARCHET.haut);
  const mid: V3 = [(bas[0] + haut[0]) / 2, (bas[1] + haut[1]) / 2, (bas[2] + haut[2]) / 2];
  const bx = (main[0] + haut[0]) / 2;
  return (
    <>
      <Box size={[0.03, haut[1] - bas[1], 0.03]} at={mid} color="#9a7a4c" />
      <Box size={[0.5, 0.03, 0.04]} at={[bx - 0.05, main[1], main[2]]} color="#6e5232" />
      <Box size={[0.3, 0.02, 0.18]} at={add(P, [0.06, 0.03, 0.46])} color="#a88a5c" />
    </>
  );
};

type Props = { essai?: string; cam?: number[] };

export const DinosTestVoyageur: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as Props;
  const seg: Seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const cles = props.essai ? undefined : seg.cles;
  const P: V3 = [15, SOL, 15];
  const G = 'zoe';
  let cam: Cam = c(P, l, [1.8, 1.5, 5.6], [0, 0.85, 0], 30);
  let centre: V3 = add(P, [0, 0.9, 0]);
  let scene: React.ReactNode = null;
  const q = { f: l, action: seg.nom as ActionHumain, at: P, graine: G, cles };
  const hum = (extra: Record<string, unknown> = {}) => <Humain {...q} tenue="voyageur" {...extra} />;

  switch (seg.nom) {
    case 'teleport': {
      const tp = Math.min(1, l / 30);
      const fa = l - Math.round(TELEPORT_PIC * 30);
      cam = c(P, l, [0.8, 1.6, 6.4], [0, 1.4, 0], 42);
      scene = (
        <>
          <Teleport t={tp} at={add(P, [0, 0, 0])} />
          {fa >= 0 ? <Humain f={fa} action="arrivee" at={P} graine={G} tenue="voyageur" cles={cles} /> : null}
        </>
      );
      break;
    }
    case 'arrivee':
      scene = hum();
      break;
    case 'accroupiObserve':
    case 'retientSouffle':
      cam = c(P, l, [1.4, 1.2, 4.6], [0, 0.6, 0], 28);
      scene = hum();
      break;
    case 'tendMainEau':
    case 'reculChute':
      cam = c(P, l, [4.2, 1.5, 2.4], [0, 0.6, -0.3], 32);
      scene = hum();
      break;
    case 'frotteBaton': {
      cam = c(P, l, [2.4, 1.3, 4.2], [0, 0.55, 0.2], 30);
      const m = repereHumain('archet', q) ?? add(P, [0, 0.4, 0.4]);
      scene = (
        <>
          {hum()}
          <Archet P={P} main={m} />
        </>
      );
      break;
    }
    case 'assisPlateforme': {
      const H = 1.5;
      const at = add(P, [0, H, 0]);
      centre = add(at, [0, 0.3, 0]);
      cam = c(at, l, [1.6, -0.5, 4.8], [0, 0.0, 0], 32);
      scene = (
        <>
          <Box size={[2.5, 0.2, 2]} at={add(at, [0, -0.1, -1])} color="#7b5a36" />
          <Box size={[0.2, H - 0.2, 0.2]} at={add(P, [1, (H - 0.2) / 2, -1.8])} color="#5e4428" />
          <Humain f={l} action="assisPlateforme" at={at} graine={G} tenue="voyageur" />
        </>
      );
      break;
    }
    case 'assisFeu':
    case 'insouciant': {
      cam = c(P, l, [2.0, 1.1, 4.4], [0, 0.5, 0.2], 30);
      const feu = add(P, [0, 0, 1.1]);
      scene = (
        <>
          {hum()}
          <Box size={[0.5, 0.08, 0.1]} at={add(feu, [0, 0.06, 0])} color="#5a3f24" />
          <Box size={[0.1, 0.08, 0.5]} at={add(feu, [0, 0.15, 0])} color="#6a4a2a" />
          <Box size={[0.16, 0.24, 0.16]} at={add(feu, [0, 0.33, 0])} color="#ff8a2a" />
          {seg.nom === 'insouciant' ? <Larve at={repereHumain('brochette', q) ?? feu} /> : null}
        </>
      );
      break;
    }
    case 'tendMainRetire':
      cam = c(P, l, [2.8, 1.5, 4.4], [0, 0.95, 0.3], 30);
      scene = (
        <>
          {hum()}
          <Box size={[0.3, 0.9, 0.3]} at={add(P, [-0.1, 0.45, 1.1])} color="#6f5a3a" />
          <Box size={[0.24, 0.2, 0.24]} at={add(P, [-0.1, 0.98, 1.1])} color="#e07a2a" />
        </>
      );
      break;
    case 'croque': {
      cam = c(P, l, [1.1, 1.5, 4.2], [0, 1.0, 0], 30);
      const lv = repereHumain('larve', q);
      scene = (
        <>
          {hum()}
          {lv ? <Larve at={add(lv, [0, 0.02, 0.03])} /> : null}
        </>
      );
      break;
    }
    default:
      scene = hum();
  }
  if (props.cam && props.cam.length >= 7) cam = { pos: add(centre, [props.cam[0], props.cam[1], props.cam[2]]), target: add(centre, [props.cam[3], props.cam[4], props.cam[5]]), fov: props.cam[6] };

  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={ETE} shadowSize={6} shadowCenter={centre}>
        <VoxelWorld grid={grid} />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
