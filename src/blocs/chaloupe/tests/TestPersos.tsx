import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { AUTOMNE } from '../../kit/saisons';
import type { Cam, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import { BANC, Humain, placeDeux, placeEnfant, placeMainEpaule, repereHumain } from '../../persos/Humain';
import type { HumainProps } from '../../persos/Humain';
import { Chaloupe, PLACES_CHALOUPE, PLACES_VIDEES } from '../decors/index';
import { LOOK_MER_NUIT, LOOK_MER_AUBE } from '../decors/mer/looks';
import { Lanterne } from '../objets/index';
import { FouleChaloupe } from '../objets/Foule';

// Banc d'essai des PERSONNAGES de la vidéo 11 (300 images) : galeries des tenues, visages, chaque geste, puis la foule
// complète dans la vraie chaloupe (nuit, lanterne). Banc et plat-bord des gestes = TÉMOINS. Un essai seul sur toute la
// durée : props {"essai":"<nom>"} (noms de SEGS).

type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'tenues', from: 0, to: 5 },
  { nom: 'tenues2', from: 5, to: 10 },
  { nom: 'tenues3', from: 10, to: 15 },
  { nom: 'tenues4', from: 15, to: 20 },
  { nom: 'tenues5', from: 20, to: 25 },
  { nom: 'tenues6', from: 25, to: 30 },
  { nom: 'visages', from: 30, to: 35 },
  { nom: 'visages2', from: 35, to: 40 },
  { nom: 'holmes', from: 40, to: 50 },
  { nom: 'ecope', from: 50, to: 66 },
  { nom: 'rame', from: 66, to: 78 },
  { nom: 'lanterne', from: 78, to: 92 },
  { nom: 'leve', from: 92, to: 110 },
  { nom: 'epaule', from: 110, to: 150 },
  { nom: 'supplie', from: 150, to: 160 },
  { nom: 'soeurs', from: 160, to: 180 },
  { nom: 'detourne', from: 180, to: 192 },
  { nom: 'enfant', from: 192, to: 204 },
  { nom: 'agite', from: 204, to: 222 },
  { nom: 'tribunal', from: 222, to: 246 },
  { nom: 'foule', from: 246, to: 276 },
  { nom: 'fouleAube', from: 276, to: 300 },
];
const COURT: Record<string, Record<string, number>> = {
  leve: { monte: 2, debout: 10 },
  epaule: { tend: 2, pose: 8, pousse: 16, lache: 22, sorti: 34 },
  soeurs: { monte: 2, debout: 10, main: 12, regarde: 16 },
  agite: { monte: 0, debout: 6, retire: 8, agite: 11 },
  tribunal: { leve: 2, frappe: 9, fin: 40 },
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (pos: V3, cible: V3, fov: number, l: number, bokeh = 1.2): Cam => ({ pos: add(pos, vit(l)), target: add(cible, vit(l)), fov, bokeh });

/** Banc témoin (dessus à BANC.y) et plancher. */
const BancTemoin: React.FC<{ x?: number; z?: number; l?: number }> = ({ x = 0, z = 0, l = 1.4 }) => (
  <>
    <Box size={[l, 0.06, 0.3]} at={[x, BANC.y - 0.03, z]} color="#6e5034" />
    <Box size={[0.08, BANC.y - 0.06, 0.08]} at={[x - l / 2 + 0.1, (BANC.y - 0.06) / 2, z]} color="#5a3f28" />
    <Box size={[0.08, BANC.y - 0.06, 0.08]} at={[x + l / 2 - 0.1, (BANC.y - 0.06) / 2, z]} color="#5a3f28" />
  </>
);

type Props = { essai?: string };

export const ChaloupeTestPersos: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const k = props.essai ? undefined : COURT[seg.nom];
  let cam: Cam = c([0, 1.4, 4.6], [0, 1.0, 0], 38, l);
  let scene: React.ReactNode = null;
  let look = AUTOMNE;
  let centre: V3 = [0, 1, 0];
  let sol = '#5a4632';
  const H = (q: Partial<HumainProps> & { tenue: HumainProps['tenue'] }) => <Humain f={l} graine="t" cles={k} {...q} />;
  const assis = (x: number, z = 0): V3 => [x, BANC.y, z];

  switch (seg.nom) {
    case 'tenues':
    case 'tenues2':
    case 'tenues3':
    case 'tenues4':
    case 'tenues5':
    case 'tenues6': {
      cam = c([0, 1.3, 7.4], [0, 0.98, 0], 30, l, 0.6);
      const lots: Record<string, [HumainProps['tenue'], string | undefined, HumainProps['expr']][]> = {
        tenues: [['second', undefined, 'determine'], ['holmes', undefined, 'determine'], ['capitaine', undefined, undefined]],
        tenues2: [['frank', undefined, 'supplie'], ['soeur', '0', 'resigne'], ['soeur', '1', 'peur']],
        tenues3: [['emigrant', '0', 'froid'], ['emigrant', '1', 'peur'], ['emigrant', '2', 'resigne']],
        tenues4: [['emigrante', '0', 'honte'], ['enfant', undefined, 'peur'], ['emigrante', '1', 'froid']],
        tenues5: [['marin1841', '0', undefined], ['juge1842', undefined, 'determine'], ['marin1841', '1', 'determine']],
        tenues6: [['jure1842', '0', undefined], ['jure1842', '1', 'resigne'], ['jure1842', '2', undefined]],
      };
      const lot = lots[seg.nom];
      const pas = 1.15;
      scene = lot.map(([t, v, e], i) => (
        <Humain key={i} f={l + i * 9} tenue={t} variante={v} expr={e} action="assisRoulis" posture="debout" taille={t === 'enfant' ? 0.6 : t === 'holmes' ? 1.06 : 1} at={[(i - (lot.length - 1) / 2) * pas, 0, 0]} yaw={0} graine={`g${i}`} />
      ));
      break;
    }
    case 'visages':
    case 'visages2': {
      // trois expressions en gros plan (têtes à hauteur d'œil, regard caméra)
      cam = c([0, 1.58, 3.9], [0, 1.5, 0], 26, l, 0.4);
      const ex: [HumainProps['tenue'], HumainProps['expr'], string | undefined][] =
        seg.nom === 'visages' ? [['emigrant', 'peur', '2'], ['emigrante', 'froid', '0'], ['frank', 'supplie', undefined]] : [['emigrant', 'honte', '0'], ['soeur', 'resigne', '1'], ['holmes', 'determine', undefined]];
      scene = ex.map(([t, e, v], i) => (
        <Humain key={i} f={l} tenue={t} variante={v} expr={e} regard={[0, 0]} action="idle" at={[(i - 1) * 0.82, 0, 0]} yaw={0} graine={`v${i}`} />
      ));
      break;
    }
    case 'holmes': {
      // S13 : Holmes à l'aube, contre-plongée, moitié du visage dans l'ombre bleue, moitié dans la lumière rose
      look = LOOK_MER_AUBE;
      cam = c([0.45, 1.05, 2.7], [0, 1.5, 0], 30, l, 0.8);
      centre = [0, 1.4, 0];
      scene = (
        <>
          <BancTemoin />
          <directionalLight position={[4, 2.2, 1]} intensity={2.2} color="#ffb48a" />
          <H tenue="holmes" action="assisRoulis" at={assis(0)} expr="determine" regard={[0, 0.2]} roulis={1.5} />
        </>
      );
      break;
    }
    case 'ecope': {
      cam = c([0, 1.5, 3.6], [0, 0.85, 0], 40, l);
      scene = (
        <>
          <BancTemoin l={2} />
          <H tenue="emigrant" variante="0" action="ecopeMains" at={assis(-0.4)} cote={-1} />
          <H tenue="emigrant" variante="1" action="ecopeChapeau" at={assis(0.4)} cote={1} retard={9} />
        </>
      );
      break;
    }
    case 'rame': {
      cam = c([2.6, 1.3, 2.4], [0, 0.8, 0], 38, l);
      scene = (
        <>
          <BancTemoin />
          <H tenue="marin1841" variante="1" action="rame" at={assis(0)} />
        </>
      );
      break;
    }
    case 'lanterne': {
      look = LOOK_MER_NUIT;
      cam = c([3.4, 1.7, 2.6], [0, 1.3, 0.6], 40, l);
      const q = { f: l, action: 'leveLanterne' as const, at: [0, 0, 0] as V3, yaw: 0, graine: 't', balaye: 25 };
      const an = repereHumain('lanterne', q) ?? [0, 2, 0.3];
      scene = (
        <>
          <Humain {...q} tenue="second" />
          <Lanterne f={l} position={an} />
          <H tenue="emigrante" variante="0" action="assisRoulis" at={[-0.6, BANC.y, 1.3]} yaw={180} humeur={0.7} />
          <H tenue="emigrant" variante="2" action="assisRoulis" at={[0.6, BANC.y, 1.3]} yaw={180} humeur={0.7} />
          <BancTemoin z={1.3} l={2} />
        </>
      );
      break;
    }
    case 'leve': {
      cam = c([1.8, 1.3, 3.6], [0, 1.0, 0.2], 38, l);
      scene = (
        <>
          <BancTemoin />
          <H tenue="emigrant" variante="2" action="seLeve" at={assis(0)} />
        </>
      );
      break;
    }
    case 'epaule': {
      // Holmes pose la main sur l'épaule, l'homme bascule par-dessus le plat-bord (témoin) et sort par le bas
      look = LOOK_MER_NUIT;
      const v = { at: [0, BANC.y, 0] as V3, yaw: 0 };
      const pl = placeMainEpaule(v);
      cam = c([0.3, 1.25, 3.6], [0.2, 1.1, 0.2], 40, l);
      scene = (
        <>
          <Box size={[2.4, 0.1, 0.14]} at={[0, 1.0, -0.37]} color="#6e5034" />
          <Box size={[2.4, 1.0, 0.06]} at={[0, 0.5, -0.4]} color="#4e3826" />
          <BancTemoin />
          <pointLight position={[0.8, 2.4, 1.2]} intensity={6} distance={6} color="#ffb060" />
          <H tenue="emigrant" variante="0" action="basculeBord" at={v.at} yaw={0} />
          <H tenue="holmes" action="mainEpaule" at={pl.at} yaw={pl.yaw} cible={pl.cible} />
        </>
      );
      break;
    }
    case 'supplie': {
      look = LOOK_MER_NUIT;
      cam = c([0.3, 1.3, 2.6], [0, 1.25, 0], 32, l, 0.8);
      scene = (
        <>
          <BancTemoin />
          <pointLight position={[0.4, 2.2, 1.0]} intensity={5} distance={5} color="#ffb060" />
          <H tenue="frank" action="supplie" at={assis(0)} />
        </>
      );
      break;
    }
    case 'soeurs': {
      cam = c([0, 1.4, 4.0], [0, 1.05, 0.2], 38, l);
      const [a, b] = placeDeux([0, BANC.y, 0], 0);
      scene = (
        <>
          <BancTemoin />
          <H tenue="soeur" variante="0" action="leveDeux" at={a.at} cote={a.cote} />
          <H tenue="soeur" variante="1" action="leveDeux" at={b.at} cote={b.cote} retard={3} />
        </>
      );
      break;
    }
    case 'detourne': {
      cam = c([0, 1.3, 3.6], [0, 1.0, 0], 38, l);
      scene = (
        <>
          <BancTemoin l={2} />
          <H tenue="emigrante" variante="1" action="detourne" at={assis(-0.4)} humeur={0.3} />
          <H tenue="emigrant" variante="1" action="detourne" at={assis(0.4)} humeur={1} />
        </>
      );
      break;
    }
    case 'enfant': {
      cam = c([1.2, 1.25, 3.0], [0, 0.75, 0.3], 38, l);
      const e = placeEnfant({ at: assis(0), yaw: 0 });
      scene = (
        <>
          <BancTemoin />
          <H tenue="emigrante" variante="0" action="serreEnfant" at={assis(0)} />
          <H tenue="enfant" action="blotti" at={e.at} yaw={e.yaw} taille={0.6} graine="enf" />
        </>
      );
      break;
    }
    case 'agite': {
      look = LOOK_MER_AUBE;
      cam = c([0.8, 1.5, 4.4], [0, 1.4, 0.2], 40, l);
      scene = (
        <>
          <BancTemoin l={2} />
          <H tenue="emigrant" variante="1" action="agiteChapeau" at={assis(-0.35)} />
          <H tenue="emigrante" variante="1" action="grelotteAssis" at={assis(0.4)} />
        </>
      );
      break;
    }
    case 'tribunal': {
      cam = c([0, 1.6, 6.0], [0, 1.0, 0], 40, l);
      scene = (
        <>
          <Box size={[1.2, 0.8, 0.5]} at={[-1.3, 0.4 + 0.0, 0.85]} color="#4a2e1c" />
          <BancTemoin x={-1.3} />
          <H tenue="juge1842" action="marteauJuge" at={[-1.3, BANC.y, 0]} cible={[-0.22, 0.38, 0.5]} />
          <BancTemoin x={0.1} />
          <H tenue="holmes" action="teteBasse" at={[0.1, BANC.y, 0]} />
          <H tenue="emigrante" variante="0" action="designe" at={[1.3, 0, 0]} yaw={-30} cible={[-1.2, 1.2, 1.4]} />
        </>
      );
      break;
    }
    case 'foule':
    case 'fouleAube': {
      const aube = seg.nom === 'fouleAube';
      look = aube ? LOOK_MER_AUBE : LOOK_MER_NUIT;
      sol = aube ? '#5a6878' : '#0e1a2a';
      cam = aube ? c([-9.5, 9.5, 2.5], [0.4, 0.2, 0], 44, l, 0.5) : c([-9.0, 6.0, 1.8], [0.2, 0.6, 0], 46, l, 0.5);
      centre = [0, 1, 0];
      const vides = aube ? PLACES_VIDEES : [];
      const v = PLACES_VIDEES[4];
      const action: React.ComponentProps<typeof FouleChaloupe>['action'] = aube
        ? {}
        : { 0: { action: 'lanterne', balaye: 20 }, 8: 'ecope', 12: 'ecopeChapeau', 20: 'grelotte', [v]: { action: 'basculer' }, 1: { action: 'mainEpaule', vers: v } };
      const second = PLACES_CHALOUPE[0];
      const an = repereHumain('lanterne', { f: l, action: 'leveLanterne', at: [second.x, second.y, second.z], yaw: (second.yaw * 180) / Math.PI, graine: 'fc0', balaye: 20, taille: 1.02 }) ?? [second.x, 2.4, second.z];
      scene = (
        <Chaloupe f={l} force={0.3} charge={aube ? 0.6 : 1} suivi={0} masque={false}>
          <FouleChaloupe places={PLACES_CHALOUPE} f={l} vides={vides} action={action} humeur={aube ? 0.1 : 0.5} roulis={aube ? 1.5 : 4} />
          {!aube ? <Lanterne f={l} position={an} /> : null}
        </Chaloupe>
      );
      break;
    }
  }
  return (
    <AbsoluteFill style={{ background: '#0b1626' }}>
      <Stage width={width} height={height} cam={cam} look={look} shadowSize={seg.nom.startsWith('foule') ? 9 : 4} shadowCenter={centre}>
        {seg.nom.startsWith('foule') ? null : <Box size={[40, 0.1, 40]} at={[0, -0.05, 0]} color={sol} />}
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
