import React, { useMemo } from 'react';
import { AbsoluteFill, getInputProps, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { ETE } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { E, noise } from '../../../anim/motion';
import {
  ATTRAPE_CIBLE,
  ChapeauGarde,
  Humain,
  PATAUGE_EAU_Y,
  avanceApproche,
  avanceCourt,
  deplacementHumain,
  ouverturePorte,
} from '../../persos/Humain';
import type { ActionHumain, Etape, ExprHumain, Tenue } from '../../persos/Humain';

// Banc d'essai du GARDE de 1948 et de l'HABITANT (300 images) : portrait serré (le visage et la tenue), course comique
// avec le chapeau qui s'envole, la porte, le tas qui l'ensevelit et l'idée, l'idée debout, l'approche mains tendues
// et les mains vides, puis l'habitant qui patauge bras levés. La porte, le tas de parachutes et le « castor » sont de
// simples TÉMOINS (les vrais sont faits par les agents décors et objets).
// Une action seule sur toute la durée : --props='{"essai":"court"}' (court, ouvrePorte, enseveli, idee, approche,
// mainsVides, pataugeAffole, portrait, tenues) + "vue":"face"|"profil"|"proche"|"dos" + "tenue":"garde"|"habitant".

const SOL = 3; // dessus du sol
const C: V3 = [20.5, SOL, 14.5]; // centre de la scène
const EAU_HAUT = SOL - 0.125;
const MARE: V3 = [9.5, EAU_HAUT - PATAUGE_EAU_Y, 22.5];

let grilleCache: Grid | null = null;
function decor(): Grid {
  if (grilleCache) return grilleCache;
  const g = new Grid(44, 16, 44);
  for (let z = 0; z < 44; z++)
    for (let x = 0; x < 44; x++) {
      g.fill(x, 0, z, x, 1, z, B.dirt);
      // prairie : herbe, plaques d'herbe rase, sentier de terre qui serpente (jamais une moquette unie)
      const n = hash2(Math.floor(x / 3), Math.floor(z / 3), 5) * 0.6 + hash2(x, z, 6) * 0.4;
      const sentier = Math.abs(x - 20.5 - 2.2 * Math.sin(z / 6)) < 1.3;
      g.set(x, 2, z, sentier ? (hash2(x, z, 7) > 0.78 ? B.gravel : B.dirt) : n > 0.66 ? B.coarse : B.grass);
      // mare (l'habitant y patauge)
      const dm = Math.hypot(x - 9.5, (z - 24) * 0.8);
      if (dm < 6.2) {
        g.set(x, 1, z, B.mud);
        g.set(x, 2, z, dm > 5.4 && hash2(x, z, 8) > 0.55 ? B.reeds : B.water);
      }
    }
  // talus au fond et à gauche : une face au soleil, une à l'ombre
  for (let z = 0; z < 44; z++)
    for (let x = 0; x < 44; x++) {
      const h = Math.max(0, Math.round(3.2 - z / 2.2 + 1.5 * hash2(Math.floor(x / 4), 0, 11)), x < 3 ? 2 : 0);
      for (let k = 0; k < h; k++) g.set(x, SOL + k, z, k === h - 1 ? B.grass : k > h - 3 ? B.dirt : B.stone);
    }
  // conifères à plusieurs profondeurs (rien de vide derrière le personnage)
  const arbres: [number, number][] = [[6, 6], [12, 4], [17, 7], [25, 5], [31, 7], [37, 4], [40, 12], [3, 14], [34, 2], [28, 9], [9, 10], [41, 22], [2, 32]];
  for (const [x, z] of arbres) {
    const base = g.top(x, z) + 1;
    const h = 5 + Math.floor(hash2(x, z, 4) * 4);
    g.fill(x, base, z, x, base + h, z, B.log);
    for (let dy = 2; dy <= h + 1; dy++) {
      const r = Math.max(0, Math.floor((h + 2 - dy) / 2));
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || dy > h) && !g.get(x + dx, base + dy, z + dz)) g.set(x + dx, base + dy, z + dz, B.spruce);
    }
  }
  // quelques rochers le long du sentier (repères de vitesse pendant la course)
  for (const [x, z] of [[23, 17], [18, 21], [23, 25], [17, 12], [24, 31]] as [number, number][]) g.set(x, SOL, z, B.stone);
  grilleCache = g;
  return g;
}

// ——— Témoins (provisoires) ———
const BOIS = '#8a6a44';
const BOIS_F = '#5f4529';
/** Porte témoin : cadre planté à z = 0,78 devant lui, battant qui pivote sur sa droite (−X) et s'ouvre vers +Z. */
const PorteTemoin: React.FC<{ at: V3; ouverture: number }> = ({ at, ouverture }) => (
  <Joint at={[at[0], at[1], at[2] + 0.78]}>
    <Box size={[0.14, 2.3, 0.14]} at={[0.62, 1.15, 0]} color={BOIS_F} />
    <Box size={[0.14, 2.3, 0.14]} at={[-0.62, 1.15, 0]} color={BOIS_F} />
    <Box size={[1.38, 0.14, 0.14]} at={[0, 2.3, 0]} color={BOIS_F} />
    <Joint at={[-0.55, 0, 0]} rot={[0, -104 * ouverture, 0]}>
      <Box size={[1.1, 2.2, 0.07]} at={[0.55, 1.1, 0]} color={BOIS} />
      <Box size={[1.1, 0.1, 0.09]} at={[0.55, 0.5, 0]} color={BOIS_F} />
      <Box size={[1.1, 0.1, 0.09]} at={[0.55, 1.7, 0]} color={BOIS_F} />
      <Box size={[0.08, 0.12, 0.14]} at={[0.98, 1.0, 0]} color="#3a3a3a" />
    </Joint>
  </Joint>
);
/** Tas de parachutes témoin : des ballots empilés à côté de lui qui lui dégringolent dessus autour de l'image `choc`. */
const TasTemoin: React.FC<{ at: V3; l: number; choc: number }> = ({ at, l, choc }) => (
  <Joint at={at}>
    {Array.from({ length: 27 }, (_, i) => {
      const R = (k: number) => random(`ballot:${i}:${k}`);
      const col = i % 3, etage = Math.floor(i / 9), rang = Math.floor(i / 3) % 3;
      const fin: V3 = [(col - 1) * 0.52 + (R(1) - 0.5) * 0.08, 0.135 + etage * 0.27, (rang - 1) * 0.44 + (R(2) - 0.5) * 0.06];
      const debut: V3 = [1.55 + (i % 3) * 0.52, 0.135 + Math.floor(i / 3) * 0.27, -0.3 + (R(3) - 0.5) * 0.1];
      const t0 = choc - 9 + (2 - etage) * 1.5 + (8 - Math.floor(i / 3)) * 0.5 + R(4) * 2;
      const e = Math.max(0, Math.min(1, (l - t0) / 11));
      const u = E.in(e);
      const rebond = l > t0 + 11 ? 0.05 * Math.exp(-(l - t0 - 11) / 4) * Math.abs(Math.sin((l - t0 - 11) * 0.7)) : 0;
      const p: V3 = [debut[0] + (fin[0] - debut[0]) * e, debut[1] + (fin[1] - debut[1]) * u + 0.5 * Math.sin(Math.PI * e) * (1 - e) + rebond, debut[2] + (fin[2] - debut[2]) * e];
      const tourne = (1 - e) * e * 4;
      return (
        <Joint key={i} at={p} rot={[tourne * 70 * (R(5) - 0.5), (R(6) - 0.5) * 16, tourne * -120 + (R(7) - 0.5) * 6 * e]}>
          <Box size={[0.5, 0.26, 0.42]} color={R(8) > 0.5 ? '#ebe5d3' : '#e2dbc6'} />
          <Box size={[0.07, 0.275, 0.435]} at={[0.1, 0, 0]} color="#77724a" />
        </Joint>
      );
    })}
  </Joint>
);
/** « Castor » témoin : un pavé brun là où les mains se tendent ; il file sur le côté juste avant qu'elles se referment. */
const CastorTemoin: React.FC<{ at: V3; fuite: number }> = ({ at, fuite }) => {
  const k = E.inOut(Math.max(0, Math.min(1, fuite / 9)));
  return (
    <Joint at={[at[0] + 1.1 * k, at[1] + 0.12 * Math.sin(Math.PI * k), at[2] + 0.5 * k]} rot={[0, 90 * k, 0]}>
      <Box size={[0.34, 0.3, 0.46]} at={[0, 0.15, 0]} color="#6f4a2c" />
      <Box size={[0.26, 0.22, 0.2]} at={[0, 0.3, 0.26]} color="#7d5634" />
      <Box size={[0.2, 0.05, 0.3]} at={[0, 0.03, -0.36]} color="#3d2a1b" />
    </Joint>
  );
};

// ——— Le programme du banc d'essai ———
type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'portrait', from: 0, to: 30 },
  { nom: 'court', from: 30, to: 78 },
  { nom: 'porte', from: 78, to: 176 },
  { nom: 'idee', from: 176, to: 206 },
  { nom: 'attrape', from: 206, to: 264 },
  { nom: 'habitant', from: 264, to: 300 },
];
const CHOC = 38 + 8, SORT = 38 + 26, IDEE = 38 + 46;
const SUITE_PORTE: Etape[] = [
  { de: 0, action: 'ouvrePorte', cote: 1, cles: { main: 6, pousse: 14, leve: 26 } },
  { de: 38, action: 'enseveli', cles: { choc: 8, sort: 26, idee: 46 }, fondu: 4, tourne: 20 },
];
const ARRET = 14;
const SUITE_ATTRAPE: Etape[] = [
  { de: 0, action: 'approche', cles: { arret: ARRET } },
  { de: ARRET, action: 'mainsVides', cles: { saisit: 6, vide: 15, cherche: 25, penaud: 33 }, fondu: 4, tourne: 40 },
];
const ENVOL = 26;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (P: V3, l: number, pos: V3, cible: V3, fov: number, bokeh = 2.5): Cam => ({ pos: add(add(P, pos), vit(l)), target: add(add(P, cible), vit(l)), fov, bokeh });

type Props = { essai?: string; vue?: 'face' | 'profil' | 'proche' | 'dos'; tenue?: Tenue; expr?: ExprHumain; cam?: number[]; raw?: boolean };

export const ParachuteTestGarde: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const tenue: Tenue = props.tenue ?? 'garde';
  let P: V3 = C;
  let cam: Cam;
  let scene: React.ReactNode = null;
  let suivi = 0; // avance du personnage (pour les vues de contrôle et les ombres)

  switch (seg.nom) {
    case 'portrait': {
      // le visage de près : il passe du sourire à l'inquiétude, cligne, regarde autour de lui
      const expr: ExprHumain | undefined = props.expr ?? (l < 9 ? 'content' : l < 19 ? 'inquiet' : l < 25 ? 'penaud' : undefined);
      cam = camKeys(l, [
        [0, c(P, l, [1.2, 1.85, 3.9], [0, 1.5, 0], 30, 3)],
        [30, c(P, l, [1.5, 1.7, 5.0], [0, 1.25, 0], 32, 3)],
      ]);
      scene = <Humain f={f} action="idle" tenue={tenue} at={P} graine="elmo" expr={expr} regard={l > 18 && l < 25 ? [0.6, -0.3] : undefined} />;
      break;
    }
    case 'tenues': {
      cam = c(P, l, [0.6, 1.35, 4.6], [0.55, 1.0, 0], 34, 2);
      scene = (
        <>
          <Humain f={f} action="idle" tenue="garde" at={P} graine="elmo" yaw={8} />
          <Humain f={f + 11} action="idle" tenue="habitant" at={add(P, [1.2, 0, 0])} graine="voisin" yaw={-14} />
        </>
      );
      break;
    }
    case 'court': {
      P = add(C, [0, 0, -2.5]);
      suivi = avanceCourt(l);
      cam = camKeys(l, [
        [0, c(P, l, [1.9, 1.3, 4.2], [0, 1.0, 0.2], 40)],
        [12, c(P, l, [1.9, 1.3, 4.2], [0, 1.0, 0.3], 40)],
        [48, c(P, l, [2.3, 1.25, suivi + 4.4], [0, 1.0, suivi * 0.8], 40)],
        [300, c(P, l, [2.3, 1.25, suivi + 4.4], [0, 1.0, suivi + 0.2], 40)],
      ]);
      scene = <Humain f={l} action="court" tenue={tenue} at={P} graine="elmo" chapeauEnvol={ENVOL} />;
      break;
    }
    case 'porte':
    case 'ouvrePorte':
    case 'enseveli': {
      const suite: Etape[] = seg.nom === 'porte' ? SUITE_PORTE : seg.nom === 'ouvrePorte' ? [{ de: 0, action: 'ouvrePorte', cote: 1 }] : [{ de: 0, action: 'enseveli', cles: { choc: 12, sort: 40, idee: 70 }, tourne: 20 }];
      const choc = seg.nom === 'porte' ? CHOC : seg.nom === 'enseveli' ? 12 : 100000;
      const ouv = seg.nom === 'enseveli' ? 1 : ouverturePorte(l, suite[0].cles);
      cam = shake(
        camKeys(l, [
          [0, c(P, l, [0.35, 1.5, 5.0], [0, 1.1, 0.2], 38)],
          [choc + 4, c(P, l, [0.35, 1.5, 5.0], [0, 1.1, 0.2], 38)],
          [choc + 20, c(P, l, [0.3, 1.5, 4.3], [0, 1.0, 0.1], 36, 3)],
        ]),
        l,
        choc + 2,
        0.035,
        10,
        8,
      );
      scene = (
        <>
          <PorteTemoin at={P} ouverture={ouv} />
          <TasTemoin at={P} l={l} choc={choc} />
          <Humain f={l} sequence={suite} tenue={tenue} at={P} graine="elmo" />
        </>
      );
      break;
    }
    case 'idee': {
      cam = shake(c(P, l, [1.3, 1.45, 4.3], [0, 1.3, 0], 38), l, 12 + 9, 0.02, 10, 8);
      scene = <Humain f={l} action="idee" tenue={tenue} at={P} graine="elmo" cles={props.essai ? undefined : { ding: 12 }} tourne={18} cote={1} />;
      break;
    }
    case 'attrape':
    case 'approche':
    case 'mainsVides': {
      const suite: Etape[] = seg.nom === 'attrape' ? SUITE_ATTRAPE : seg.nom === 'approche' ? [{ de: 0, action: 'approche' }] : [{ de: 0, action: 'mainsVides', tourne: 40 }];
      const arret = seg.nom === 'attrape' ? ARRET : 0;
      suivi = seg.nom === 'approche' ? avanceApproche(l) : seg.nom === 'attrape' ? avanceApproche(Math.min(l, ARRET), { cles: { arret: ARRET } }) : 0;
      const fin = seg.nom === 'attrape' ? avanceApproche(ARRET, { cles: { arret: ARRET } }) : 0;
      const saisit = seg.nom === 'attrape' ? ARRET + 6 : seg.nom === 'mainsVides' ? 8 : 100000;
      // caméra au ras de l'herbe, comme en L09
      cam = c(P, l, [2.6, 0.5, (seg.nom === 'approche' ? suivi : fin) + 4.3], [0.1, 0.85, (seg.nom === 'approche' ? suivi : fin) + 0.3], 38, 3);
      scene = (
        <>
          {seg.nom === 'approche' ? null : <CastorTemoin at={add(P, [ATTRAPE_CIBLE[0], 0, fin + ATTRAPE_CIBLE[2]])} fuite={l - (saisit - 7)} />}
          <Humain f={l} sequence={suite} tenue={tenue} at={P} graine="elmo" />
        </>
      );
      void arret;
      break;
    }
    default: {
      // l'habitant inondé (L03)
      P = MARE;
      const action: ActionHumain = 'pataugeAffole';
      suivi = deplacementHumain(action, l);
      cam = c(P, l, [2.0, 1.55, suivi + 4.4], [0, 1.05, suivi + 0.3], 40);
      scene = <Humain f={l} action={action} tenue={props.tenue ?? 'habitant'} at={P} graine="voisin" />;
    }
  }

  // vues de contrôle du dessin
  const Q = add(P, [0, 0, suivi]);
  const vues: Record<string, Cam> = {
    face: { pos: add(Q, [0, 1.35, 4.4]), target: add(Q, [0, 1.05, 0]), fov: 36 },
    profil: { pos: add(Q, [4.4, 1.35, 0.3]), target: add(Q, [0, 1.05, 0]), fov: 36 },
    proche: { pos: add(Q, [0.8, 1.8, 3.6]), target: add(Q, [0, 1.5, 0]), fov: 30 },
    dos: { pos: add(Q, [-1.2, 1.5, -4.2]), target: add(Q, [0, 1.05, 0]), fov: 36 },
  };
  if (props.vue) cam = vues[props.vue];
  if (props.cam && props.cam.length >= 7) cam = { pos: add(Q, [props.cam[0], props.cam[1], props.cam[2]]), target: add(Q, [props.cam[3], props.cam[4], props.cam[5]]), fov: props.cam[6] };

  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={ETE} shadowSize={5} shadowCenter={add(Q, [0, 1, 0])} raw={Boolean(props.raw)}>
        <VoxelWorld grid={grid} />
        {scene}
        {/* un second feutre posé sur un rocher : le chapeau seul (ChapeauGarde) */}
        <ChapeauGarde at={[23.5, SOL + 1, 17.5]} rot={[0, 30, 0]} />
      </Stage>
    </AbsoluteFill>
  );
};
