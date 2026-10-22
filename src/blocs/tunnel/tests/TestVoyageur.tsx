import React, { useMemo } from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { ETE } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import type { Cam, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import { Humain, PENCHE_BORD, PLONGE_APPEL, placeAuBord, repereHumain } from '../../persos/Humain';
import type { ActionHumain, Etape, ExprHumain } from '../../persos/Humain';

// Banc d'essai du VOYAGEUR (vidéo 6, 300 images) : la tenue, puis chaque geste. Le trou (3 × 3) et sa margelle sont des
// TÉMOINS (les vrais sont dans src/blocs/tunnel/decors/).
// Un essai seul sur toute la durée, aux réglages par défaut : props {"essai":"chute"} (tenues, portrait, penche, ajuste,
// plonge, chute, apesanteur, remonte, bord, montre) + "cam":[px,py,pz,cx,cy,cz,focale], "expr", "sac":true.

const SOL = 8;
// le trou : x de 15 à 18, z de 17 à 20 (centre [16.5, SOL, 18.5])
let grilleCache: Grid | null = null;
function decor(): Grid {
  if (grilleCache) return grilleCache;
  const g = new Grid(34, 12, 34);
  for (let z = 0; z < 34; z++)
    for (let x = 0; x < 34; x++) {
      const trou = x >= 15 && x <= 17 && z >= 17 && z <= 19;
      g.fill(x, 0, z, x, 0, z, B.stone);
      if (trou) continue;
      g.fill(x, 1, z, x, SOL - 2, z, hash2(x, z, 3) > 0.5 ? B.stone : B.dirt);
      g.set(x, SOL - 1, z, hash2(Math.floor(x / 2), Math.floor(z / 2), 5) > 0.82 ? B.dirt : B.grass);
    }
  grilleCache = g;
  return g;
}

type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'tenues', from: 0, to: 20 },
  { nom: 'penche', from: 20, to: 64 },
  { nom: 'ajuste', from: 64, to: 94 },
  { nom: 'plonge', from: 94, to: 134 },
  { nom: 'chute', from: 134, to: 170 },
  { nom: 'apesanteur', from: 170, to: 206 },
  { nom: 'remonte', from: 206, to: 230 },
  { nom: 'bord', from: 230, to: 276 },
  { nom: 'montre', from: 276, to: 300 },
];
// versions serrées pour le pot-pourri de 300 images
const COURT: Record<string, Record<string, number>> = {
  penche: { penche: 6, caillou: 18, ecoute: 28, releve: 100000 },
  ajuste: { saisit: 5, baisse: 11, pret: 18 },
  plonge: { elan: 6, appel: 16 },
  apesanteur: { tour: 36, decolle: 5, rattrape: 27 },
  montre: { leve: 2, regarde: 6, hausse: 13, fin: 100 },
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (P: V3, l: number, pos: V3, cible: V3, fov: number, bokeh = 2.5): Cam => ({ pos: add(add(P, pos), vit(l)), target: add(add(P, cible), vit(l)), fov, bokeh });

/** Margelle témoin autour du trou (0,25 de haut, 0,5 de large). */
const Margelle: React.FC = () => (
  <>
    {([[16.5, 16.75, 4, 0.5], [16.5, 20.25, 4, 0.5], [14.75, 18.5, 0.5, 3], [18.25, 18.5, 0.5, 3]] as [number, number, number, number][]).map(([x, z, lx, lz], i) => (
      <Box key={i} size={[lx, 0.25, lz]} at={[x, SOL + 0.125, z]} color={i % 2 ? '#b9bdc3' : '#a9adb4'} />
    ))}
  </>
);

type Props = { essai?: string; cam?: number[]; expr?: ExprHumain; sac?: boolean };

export const TunnelTestVoyageur: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const court = props.essai ? undefined : COURT[seg.nom];
  const serre = !props.essai;
  const P: V3 = [16.5, SOL, 12.5]; // sur l'herbe, loin du trou
  const AIR: V3 = [16.5, SOL + 3.2, 12.5]; // en l'air (gestes au pivot central)
  const G = 'zoe';
  const sac = Boolean(props.sac);
  let cam: Cam = c(P, l, [1.6, 1.4, 4.6], [0, 1.0, 0], 38);
  let scene: React.ReactNode = null;
  let centre: V3 = add(P, [0, 1, 0]);

  switch (seg.nom) {
    case 'tenues': {
      const a = props.essai ? (l < 150 ? 0 : 1) : l < 10 ? 0 : 1;
      cam = a === 0 ? c(P, l, [0, 1.25, 8.6], [0, 1.02, 0], 34, 1.5) : c(P, l, [4.8, 1.7, 7.0], [0, 1.02, 0], 34, 1.5);
      scene = (
        <>
          <Humain f={f} action="idle" tenue="voyageur" at={add(P, [-1.2, 0, 0])} graine={G} expr={props.expr ?? 'content'} />
          <Humain f={f + 9} action="idle" tenue="voyageur" at={P} graine="b" expr={props.expr ?? 'idee'} visiere={0} />
          <Humain f={f + 17} action="idle" tenue="voyageur" at={add(P, [1.2, 0, 0])} graine="c" expr={props.expr ?? 'carnassier'} sac yaw={a === 0 ? 0 : 150} />
        </>
      );
      break;
    }
    case 'portrait': {
      const exprs: [ExprHumain, number][] = [['surpris', 0], ['carnassier', 1], ['panique', 1], ['joie', 1], ['content', 1], ['concentre', 1], ['ravi', 0], ['flegme', 0]];
      const e = exprs[Math.floor(l / 20) % exprs.length];
      cam = c(P, l, [0.6, 1.7, 3.0], [0, 1.5, 0], 30, 3);
      scene = <Humain f={f} action="idle" tenue="voyageur" at={P} graine={G} expr={props.expr ?? e[0]} bouche={e[0] === 'panique' ? 'cri' : undefined} visiere={e[1]} />;
      break;
    }
    case 'penche': {
      const at: V3 = [16.5, SOL + 0.25, 17 - PENCHE_BORD];
      centre = add(at, [0, 1, 0]);
      cam = c(at, l, [1.5, 0.9, 4.4], [0, 0.8, 0.1], 36);
      scene = <Humain f={l} action="pencheTrou" tenue="voyageur" at={at} graine={G} cles={court} sac={sac} cote={-1} />;
      break;
    }
    case 'ajuste': {
      cam = c(P, l, [0.9, 1.5, 3.9], [0, 1.25, 0], 34, 3);
      scene = <Humain f={l} action="ajusteLunettes" tenue="voyageur" at={P} graine={G} cles={court} sac={sac} tourne={12} />;
      break;
    }
    case 'plonge': {
      const at: V3 = [16.5, SOL, 17 - 0.8];
      centre = add(at, [0, 1, 1]);
      cam = c(at, l, [4.6, 2.1, 3.4], [0, 0.7, 1.1], 40, 1.5);
      scene = <Humain f={l} action="plonge" tenue="voyageur" at={at} graine={G} cles={court} sac={sac} />;
      void PLONGE_APPEL;
      break;
    }
    case 'chute': {
      centre = AIR;
      cam = c(AIR, l, [0.5, 0.1, 5.0], [0, 0, 0], 34, 1.5);
      scene = <Humain f={l} action="chute" tenue="voyageur" at={AIR} graine={G} humeur={serre ? l / 34 : undefined} sac={sac} />;
      break;
    }
    case 'apesanteur': {
      centre = AIR;
      cam = c(AIR, l, [0.5, 0.1, 5.0], [0, 0, 0], 34, 1.5);
      scene = <Humain f={l} action="apesanteur" tenue="voyageur" at={AIR} graine={G} cles={court} sac={sac} />;
      break;
    }
    case 'remonte': {
      centre = AIR;
      cam = c(AIR, l, [0.5, 0.1, 5.0], [0, 0.1, 0], 34, 1.5);
      scene = <Humain f={l} action="remonte" tenue="voyageur" at={AIR} graine={G} frein={serre ? l / 23 : undefined} sac={sac} />;
      break;
    }
    case 'bord':
    case 'montre': {
      // il sort du trou dos au bord nord (z = 17), face au vide ; la caméra est de l'autre côté du trou
      const at = placeAuBord([16.5, SOL, 17], 0);
      const suite: Etape[] =
        seg.nom === 'montre'
          ? [{ de: 0, action: 'regardeMontre', cles: court }]
          : serre
            ? [
                { de: 0, action: 'attrapeBord', cles: { pose: 8 } },
                { de: 14, action: 'seHisse', fondu: 3, cles: { deux: 3, pousse: 8, assis: 17 } },
                { de: 34, action: 'assisBord', fondu: 3, cles: { epoussette: 1, fin: 100 } },
              ]
            : [
                { de: 0, action: 'attrapeBord' },
                { de: 40, action: 'seHisse', fondu: 4 },
                { de: 80, action: 'assisBord', fondu: 4 },
                { de: 150, action: 'regardeMontre' },
              ];
      const q = { f: l, sequence: suite, at, graine: G };
      centre = add(at, [0, 0.4, 0]);
      cam = c(at, l, [1.3, 1.0, 4.7], [0, 0.35, -0.1], 36);
      const m = repereHumain('bord', q);
      scene = (
        <>
          <Humain {...q} tenue="voyageur" sac={sac} />
          {m ? <Box size={[0.06, 0.06, 0.06]} at={[m[0], m[1] + 0.4, m[2] - 0.6]} color="#ff2d55" /> : null}
        </>
      );
      break;
    }
    default: {
      cam = c(P, l, [2.6, 1.3, 4.2 + 0.0323 * l], [0, 1.0, 0.0323 * l], 38);
      scene = <Humain f={l} action={'marche' as ActionHumain} tenue="voyageur" at={P} graine={G} sac={sac} />;
    }
  }
  if (props.cam && props.cam.length >= 7) cam = { pos: add(centre, [props.cam[0], props.cam[1], props.cam[2]]), target: add(centre, [props.cam[3], props.cam[4], props.cam[5]]), fov: props.cam[6] };

  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={ETE} shadowSize={6} shadowCenter={centre}>
        <VoxelWorld grid={grid} />
        <Joint>
          <Margelle />
        </Joint>
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
