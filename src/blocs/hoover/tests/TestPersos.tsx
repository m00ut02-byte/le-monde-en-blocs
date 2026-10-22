import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { DESERT_JOUR } from '../../kit/saisons';
import type { Cam, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import { ACROBATE, BETON_ENFONCE, GLACE_JOUE, Humain, repereHumain } from '../../persos/Humain';
import type { HumainProps, QuiQuand } from '../../persos/Humain';
import { Corde } from '../objets/Outils';
import { PainGlace } from '../objets/index';

// Banc d'essai des PERSONNAGES de la vidéo 10 (300 images) : les tenues de 1931, puis chaque geste. Paroi, couche de
// béton, coffrage et sol sont des TÉMOINS (les vrais sont chez les agents des décors) ; le pain de glace est celui de
// l'agent « objets ». Un essai seul sur toute la durée : props {"essai":"<nom>"} (noms de SEGS).

type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'tenues', from: 0, to: 10 },
  { nom: 'tenues2', from: 10, to: 20 },
  { nom: 'eponge', from: 20, to: 50 },
  { nom: 'saute', from: 50, to: 66 },
  { nom: 'pietine', from: 66, to: 82 },
  { nom: 'glace', from: 82, to: 106 },
  { nom: 'grelotte', from: 106, to: 120 },
  { nom: 'pouce', from: 120, to: 140 },
  { nom: 'plan', from: 140, to: 170 },
  { nom: 'beton', from: 170, to: 216 },
  { nom: 'suspendu', from: 216, to: 240 },
  { nom: 'marteau', from: 240, to: 258 },
  { nom: 'allume', from: 258, to: 300 },
];
/** Clés resserrées pour la planche d'ensemble (avec un essai seul, les clés par défaut). */
const COURT: Record<string, Record<string, number>> = {
  eponge: { regarde: 0, souleve: 5, essuie: 9, secoue: 19, remet: 24 },
  glace: { approche: 2, colle: 8, decolle: 1000 },
  pouce: { arme: 2, leve: 6, fin: 100 },
  plan: { idee: 3, deroule: 10, montre: 17, tape: 23 },
  beton: { regarde: 0, hausse: 6, sort: 18, enjambe: 26, debout: 34 },
  allume: { sort: 2, gratte: 6, allume: 11, pousse: 17, loin: 26, boum: 38 },
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (pos: V3, cible: V3, fov: number, l: number, bokeh = 1.5): Cam => ({ pos: add(pos, vit(l)), target: add(cible, vit(l)), fov, bokeh });

const ROCHE = '#5e3e2c', BETON_FRAIS = '#4f4d49', BETON_SEC = '#a8a294', PLANCHE = '#8a6a44';
/** Paroi témoin (falaise) : plan vertical à z = zMur, face vers −Z. */
const Paroi: React.FC<{ zMur: number; y?: number }> = ({ zMur, y = -1 }) => (
  <>
    <Box size={[8, 8, 1]} at={[0, y, zMur + 0.5]} color={ROCHE} />
    {[-2.2, -0.9, 0.6, 1.9].map((x, i) => (
      <Box key={i} size={[0.6 + 0.2 * i, 0.4, 0.12]} at={[x, y - 1.5 + i * 0.9, zMur - 0.04]} color="#6e4a34" />
    ))}
  </>
);

type Props = { essai?: string };

export const HooverTestPersos: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const k = props.essai ? undefined : COURT[seg.nom];
  let cam: Cam = c([0, 1.3, 5], [0, 1.0, 0], 38, l);
  let scene: React.ReactNode = null;
  let centre: V3 = [0, 1, 0];
  let sol = '#b88a5a';
  let solY = 0;
  const H = (q: Partial<HumainProps> & { tenue: HumainProps['tenue'] }) => <Humain f={l} graine="t" cles={k} {...q} />;

  switch (seg.nom) {
    case 'tenues':
    case 'tenues2': {
      cam = c([0, 1.3, 6.4], [0, 1.0, 0], 34, l, 1);
      const lots: Record<string, [HumainProps['tenue'], string | undefined, HumainProps['expr']][]> = {
        tenues: [['ouvrier1931', '0', undefined], ['ouvrier1931', '1', 'content'], ['ouvrier1931', '2', undefined]],
        tenues2: [['acrobate', '1', 'fier'], ['ingenieur1931', undefined, 'content'], ['acrobate', '2', undefined]],
      };
      scene = (
        <>
          {lots[seg.nom].map(([t, v, e], i) => (
            <Humain key={i} f={f + i * 9} tenue={t} variante={v} expr={e} at={[-0.95 + i * 0.95, 0, (i % 2) * -0.25]} yaw={i === 1 ? 0 : i === 0 ? 12 : -12} graine={`${seg.nom}${i}`} />
          ))}
        </>
      );
      break;
    }
    case 'eponge':
      cam = c([0.9, 1.45, 3.6], [0, 1.3, 0], 34, l);
      scene = H({ tenue: 'ouvrier1931', variante: '0', action: 'epongeFront', tourne: 20 });
      break;
    case 'saute':
      cam = c([0.6, 1.2, 4.0], [0, 0.95, 0], 36, l);
      scene = H({ tenue: 'ouvrier1931', variante: '2', action: 'sauteBottes' });
      break;
    case 'pietine':
      cam = c([1.2, 1.6, 4.6], [0, 0.85, 0], 36, l);
      sol = BETON_FRAIS;
      scene = H({ tenue: 'ouvrier1931', variante: '1', action: 'pietine', tourne: 15 });
      break;
    case 'glace': {
      // pain de glace debout sur un quai à 0,4 ; il y colle la joue gauche (tête tournée vers +X) : caméra de ce côté
      cam = c([2.8, 1.65, -0.4], [0, 1.35, 0.25], 34, l);
      centre = [0, 1, 0.3];
      const D = 0.28;
      scene = (
        <>
          <Box size={[1.2, 0.4, 0.8]} at={[0, 0.2, GLACE_JOUE.face + 0.4]} color="#7a5a3a" />
          <PainGlace f={l} debout position={[0, 0.95, GLACE_JOUE.face + D / 2]} fume={1} />
          {H({ tenue: 'ouvrier1931', variante: '2', action: 'joueGlace', cote: 1 })}
        </>
      );
      break;
    }
    case 'grelotte':
      cam = c([0.6, 1.4, 3.4], [0, 1.15, 0], 34, l);
      sol = '#9fb4c4';
      scene = H({ tenue: 'ouvrier1931', variante: '0', action: 'grelotte' });
      break;
    case 'pouce':
      cam = c([0.5, 1.4, 3.6], [0, 1.2, 0], 34, l);
      scene = H({ tenue: 'ouvrier1931', variante: '1', action: 'pouceLeve', tourne: 0 });
      break;
    case 'plan':
      cam = c([0.6, 1.45, 3.8], [0, 1.2, 0.2], 34, l);
      scene = H({ tenue: 'ingenieur1931', action: 'montrePlan', tourne: 0 });
      break;
    case 'beton': {
      // couche fraîche de 1,50 m dans un coffrage ; pivot = la surface (y = 1,5 au-dessus du sol témoin)
      const S = 1.5;
      cam = c([2.2, S + 1.5, 4.8], [0, S + 0.6, 0.5], 38, l);
      centre = [0, S, 0.4];
      sol = BETON_SEC;
      const Z = BETON_ENFONCE.bord;
      scene = (
        <>
          <Box size={[3, S, Z + 1.5]} at={[0, S / 2, Z - (Z + 1.5) / 2]} color={BETON_FRAIS} />
          <Box size={[3.2, S + 0.06, 0.06]} at={[0, (S + 0.06) / 2, Z + 0.03]} color={PLANCHE} />
          <Box size={[3.2, S + 0.06, 1.2]} at={[0, (S + 0.06) / 2 - 0.0, Z + 0.06 + 0.6]} color={BETON_SEC} />
          {H({ tenue: 'ouvrier1931', variante: '0', action: 'dansBeton', at: [0, S, 0], tourne: 25 })}
        </>
      );
      break;
    }
    case 'suspendu':
    case 'marteau':
    case 'allume': {
      // acrobates contre une paroi : l'anneau à 3 m au-dessus du sol témoin, la corde monte à 12 m
      const A: V3 = [0, 3.0, 0];
      sol = '#6a4a34';
      solY = -2;
      const action = seg.nom === 'suspendu' ? 'suspenduCorde' : seg.nom === 'marteau' ? 'marteauPiqueur' : 'allumeMeche';
      const q: QuiQuand = { f: l, action, at: A, yaw: 0, graine: `a${seg.nom}`, cles: k, instants: seg.nom === 'suspendu' && !props.essai ? [3] : undefined };
      const an = repereHumain('anneau', q) ?? A;
      const cx = seg.nom === 'allume' ? -1 : 1;
      cam = c([an[0] + cx * 4.2, 2.4, -1.6], [an[0], 1.9, 0.25], 38, l);
      centre = [0, 2, 0.3];
      scene = (
        <>
          <Paroi zMur={A[2] + ACROBATE.mur} y={2} />
          <Corde de={[an[0] * 0.2, 12, an[2] * 0.2 + 0.1]} a={an} />
          <Humain {...q} tenue="acrobate" variante={seg.nom === 'marteau' ? '1' : seg.nom === 'allume' ? '0' : '2'} tourne={seg.nom === 'allume' ? -35 : 35} />
        </>
      );
      break;
    }
    default:
      break;
  }
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={DESERT_JOUR} shadowSize={8} shadowCenter={centre}>
        <Box size={[40, 2, 40]} at={[0, solY - 1, 0]} color={sol} />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
