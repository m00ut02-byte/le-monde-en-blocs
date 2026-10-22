import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { AUTOMNE } from '../../kit/saisons';
import type { Cam, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import {
  BARRE,
  CHAISE,
  DESCEND_CIBLE,
  Humain,
  PLANTE_BOUE_CIBLE,
  RONDIN_ECART,
  Rondin,
  TABLE,
  placeBarre,
  placeRondin,
  priseHumain,
  tourBarre,
} from '../../persos/Humain';
import type { HumainProps, QuiQuand } from '../../persos/Humain';
import { Mule, reperesMule } from '../../persos/Mule';

// Banc d'essai des PERSONNAGES de la vidéo 8 (300 images) : les tenues, puis chaque geste. Vérin, poutre, table, chaise,
// escalier, pancarte et flaque sont des TÉMOINS aux cotes du contrat (les vrais sont chez les agents des décors et des
// objets). Un essai seul sur toute la durée : props {"essai":"<nom>"} (noms de SEGS).

type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'tenues', from: 0, to: 8 },
  { nom: 'tenues2', from: 8, to: 16 },
  { nom: 'tenues3', from: 16, to: 24 },
  { nom: 'tenues4', from: 24, to: 32 },
  { nom: 'barre', from: 32, to: 62 },
  { nom: 'rangee', from: 62, to: 96 },
  { nom: 'glisse', from: 96, to: 120 },
  { nom: 'rondin', from: 120, to: 138 },
  { nom: 'siffle', from: 138, to: 160 },
  { nom: 'the', from: 160, to: 180 },
  { nom: 'perron', from: 180, to: 196 },
  { nom: 'gratte', from: 196, to: 210 },
  { nom: 'descend', from: 210, to: 232 },
  { nom: 'famille', from: 232, to: 250 },
  { nom: 'mouchoir', from: 250, to: 264 },
  { nom: 'planteur', from: 264, to: 276 },
  { nom: 'balaie', from: 276, to: 284 },
  { nom: 'mule', from: 284, to: 294 },
  { nom: 'muletire', from: 294, to: 300 },
];
const COURT: Record<string, Record<string, number>> = {
  barre: { arme: 4, pousse: 10, fin: 18, retour: 26 },
  rangee: { arme: 6, pousse: 14, fin: 22, retour: 30 },
  glisse: { glisse: 4, cale: 12, regarde: 18 },
  siffle: { porte: 2, inspire: 5, siffle: 10, fin: 18 },
  perron: { arret: 8, regarde: 11 },
  gratte: { leve: 2, gratte: 5, fin: 100 },
  descend: { tate: 2, hesite: 7, saute: 12, atterrit: 15 },
  verre: { leve: 3, trinque: 7, boit: 12, pose: 17 },
  mouchoir: { evite: 6 },
  planteur: { leve: 2, plante: 6, recule: 10 },
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (pos: V3, cible: V3, fov: number, l: number, bokeh = 1.5): Cam => ({ pos: add(pos, vit(l)), target: add(cible, vit(l)), fov, bokeh });

// ——— Témoins ———
const FONTE = '#2e2c2e', FONTE2 = '#45423f', BOIS = '#7a5434', BOIS2 = '#5e3f26';
/** Vérin témoin aux cotes du contrat : fût 0,36 × 0,55, vis qui sort de 0,6 × sortie, tête percée, barre de 1,4 le long de X tournée de `tour`. Origine = centre du dessous. */
const VerinTemoin: React.FC<{ at: V3; tour?: number; sortie?: number; poteau?: number }> = ({ at, tour = 0, sortie = 0.2, poteau = 0 }) => {
  const hv = 0.55 + 0.6 * sortie;
  return (
    <Joint at={at}>
      <Box size={[0.42, 0.06, 0.42]} at={[0, 0.03, 0]} color={FONTE2} />
      <Box size={[0.36, 0.49, 0.36]} at={[0, 0.305, 0]} color={FONTE} />
      <Box size={[0.14, hv - 0.55 + 0.02, 0.14]} at={[0, 0.55 + (hv - 0.55) / 2, 0]} color="#77736c" />
      <group position={[0, hv + 0.08, 0]} rotation={[0, tour, 0]}>
        <Box size={[0.24, 0.16, 0.24]} color={FONTE2} />
        <Box size={[1.4, 0.05, 0.05]} color="#5c5852" />
      </group>
      {poteau > 0 ? <Box size={[0.24, poteau, 0.24]} at={[0, hv + 0.16 + poteau / 2, 0]} color={BOIS2} /> : null}
    </Joint>
  );
};
const hauteurBarre = (sortie = 0.2) => 0.55 + 0.6 * sortie + 0.08;
const Table: React.FC<{ at: V3; l?: number; y?: number }> = ({ at, l = 1.2, y = TABLE.y }) => (
  <Joint at={at}>
    <Box size={[l, 0.05, 0.7]} at={[0, y - 0.025, 0.35]} color="#8a5a34" />
    <Box size={[l + 0.02, 0.02, 0.72]} at={[0, y + 0.002, 0.35]} color="#efe9da" />
    {[-1, 1].map((sx) => (
      <Box key={sx} size={[0.06, y - 0.05, 0.06]} at={[sx * (l / 2 - 0.06), (y - 0.05) / 2, 0.62]} color={BOIS2} />
    ))}
  </Joint>
);
const Chaise: React.FC<{ at: V3; yaw?: number; h?: number }> = ({ at, yaw = 0, h = CHAISE.y }) => (
  <Joint at={at} rot={[0, yaw, 0]}>
    <Box size={[0.46, 0.05, 0.42]} at={[0, h - 0.025, -0.2]} color={BOIS} />
    <Box size={[0.46, 0.7, 0.05]} at={[0, h + 0.33, -0.42]} color={BOIS} />
    {[-1, 1].map((sx) => (
      <Box key={sx} size={[0.05, h - 0.05, 0.05]} at={[sx * 0.2, (h - 0.05) / 2, -0.02]} color={BOIS2} />
    ))}
  </Joint>
);
const Pancarte: React.FC<{ at: V3; rot: V3 }> = ({ at, rot }) => (
  <Joint at={at} rot={rot}>
    <Box size={[0.06, 1.1, 0.06]} at={[0, 0.55, 0]} color={BOIS2} />
    <Box size={[0.66, 0.34, 0.05]} at={[0, 0.98, 0.04]} color="#c9a46e" />
    <Box size={[0.5, 0.06, 0.01]} at={[0, 1.03, 0.07]} color="#2a1c12" />
    <Box size={[0.4, 0.06, 0.01]} at={[0, 0.93, 0.07]} color="#2a1c12" />
  </Joint>
);

type Props = { essai?: string };

export const ChicagoTestPersos: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const k = props.essai ? undefined : COURT[seg.nom];
  let cam: Cam = c([0, 1.3, 5], [0, 1.0, 0], 38, l);
  let scene: React.ReactNode = null;
  let centre: V3 = [0, 1, 0];
  let sol = '#5a4632';
  const H = (q: Partial<HumainProps> & { tenue: HumainProps['tenue'] }) => <Humain f={l} graine="t" {...q} />;

  switch (seg.nom) {
    case 'tenues':
    case 'tenues2':
    case 'tenues3':
    case 'tenues4': {
      cam = c([0, 1.3, 6.4], [0, 1.0, 0], 34, l, 1);
      const lots: Record<string, [HumainProps['tenue'], string | undefined, number, HumainProps['expr']][]> = {
        tenues: [['ouvrier1860', '0', 1, undefined], ['ouvrier1860', '1', 1, undefined], ['ouvrier1860', '2', 1, undefined]],
        tenues2: [['ouvrier1860', '3', 1, undefined], ['contremaitre', undefined, 1, 'fier'], ['client', undefined, 1, 'flegme']],
        tenues3: [['pere', undefined, 1, 'content'], ['mere', undefined, 1, 'content'], ['enfant', undefined, 0.6, 'ravi']],
        tenues4: [['passant', undefined, 1, 'plisse'], ['commis', undefined, 1, 'content'], ['client', undefined, 1, 'perplexe']],
      };
      scene = (
        <>
          {lots[seg.nom].map(([t, v, ta, e], i) => (
            <Humain key={i} f={f + i * 9} tenue={t} variante={v} taille={ta} expr={e} at={[-0.95 + i * 0.95, 0, (i % 2) * -0.25]} yaw={i === 1 ? 0 : i === 0 ? 12 : -12} graine={`${seg.nom}${i}`} />
          ))}
        </>
      );
      break;
    }
    case 'barre': {
      const s = 0.2, tour0 = (192 * Math.PI) / 180;
      const pl = placeBarre([0, 0, 0], tour0, 1);
      const q = { f: l, action: 'pousseBarre' as const, at: pl.at, yaw: pl.yaw, cles: k, appuiY: hauteurBarre(s), graine: 'b1', variante: '0' };
      cam = c([1.9, 1.25, 3.4], [-0.4, 0.95, 0.2], 36, l);
      centre = [-0.4, 0.8, 0];
      scene = (
        <>
          <VerinTemoin at={[0, 0, 0]} tour={tour0 + tourBarre(l, k, 1)} sortie={s} />
          <Humain {...q} tenue="ouvrier1860" />
        </>
      );
      break;
    }
    case 'rangee': {
      const s = 0.25, tour0 = (192 * Math.PI) / 180;
      cam = c([2.6, 1.6, 5.4], [-1.6, 0.95, -0.4], 40, l, 1);
      centre = [0, 1, -1];
      scene = (
        <>
          <Box size={[13, 0.3, 0.3]} at={[0, 2.3, 0]} color={BOIS2} />
          {Array.from({ length: 6 }, (_, i) => {
            const ax: V3 = [-5 + i * 2.0, 0, 0];
            const pl = placeBarre(ax, tour0, 1);
            const ret = [0, 1, 0, 2, 1, 0][i];
            return (
              <React.Fragment key={i}>
                <VerinTemoin at={ax} tour={tour0 + tourBarre(l - ret, k, 1)} sortie={s} poteau={2.15 - hauteurBarre(s) - 0.08} />
                <Humain f={l} action="pousseBarre" tenue="ouvrier1860" variante={String(i % 4)} at={pl.at} yaw={pl.yaw} cles={k} retard={ret} appuiY={hauteurBarre(s)} graine={`r${i}`} tourne={20} />
              </React.Fragment>
            );
          })}
        </>
      );
      break;
    }
    case 'glisse': {
      const q = { f: l, action: 'glisseVerin' as const, at: [0, 0, 0] as V3, yaw: 25, cles: k, graine: 'g1', variante: '2' };
      const v = priseHumain('verin', q);
      cam = c([2.75, 0.8, -0.73], [0, 0.55, 0.45], 36, l);
      centre = [0, 0.5, 0.4];
      scene = (
        <>
          <Joint at={[0, 0, 0]} rot={[0, 25, 0]}>
            <Box size={[2.4, 0.3, 0.3]} at={[0, 1.0, 1.0]} color={BOIS2} />
          </Joint>
          {v ? (
            <Joint at={v.at} rot={v.rot}>
              <VerinTemoin at={[0, 0, 0]} tour={0.4} sortie={0} />
            </Joint>
          ) : null}
          <Humain {...q} tenue="ouvrier1860" />
        </>
      );
      break;
    }
    case 'rondin': {
      const av = { at: [1.2, 0, -1.2] as V3, yaw: 90 };
      const ar = placeRondin(av, RONDIN_ECART);
      const qa: QuiQuand = { f: l, action: 'porteRondin', at: av.at, yaw: av.yaw, cote: 1, meneur: true, graine: 'ra' };
      const qb: QuiQuand = { f: l, action: 'porteRondin', at: ar.at, yaw: ar.yaw, cote: 1, graine: 'rb', retard: 5 };
      const pa = priseHumain('rondin', qa), pb = priseHumain('rondin', qb);
      const x = -0.1 + 0.02 * l;
      cam = c([x + 0.8, 1.7, 7.6], [x, 1.1, -1.2], 40, l, 1);
      centre = [x, 1, -1.2];
      scene = (
        <>
          <Humain {...qa} tenue="ouvrier1860" variante="1" />
          <Humain {...qb} tenue="ouvrier1860" variante="3" />
          {pa && pb ? <Rondin de={pa.at} a={pb.at} /> : null}
        </>
      );
      break;
    }
    case 'siffle': {
      cam = c([0.9, 1.4, 3.8], [0, 1.3, 0], 36, l);
      scene = H({ tenue: 'contremaitre', action: 'siffle', cles: k, tourne: 10, graine: 'cm' });
      break;
    }
    case 'the': {
      const ty = TABLE.y;
      cam = c([0.9, 1.35, 3.4], [0, 1.0, 0.15], 32, l, 2);
      centre = [0, 0.9, 0.2];
      scene = (
        <>
          <Chaise at={[0, 0, 0]} />
          <Table at={[0, 0, TABLE.bord - 0.02]} y={ty} />
          {H({ tenue: 'client', action: 'assisThe', graine: 'cl', instants: props.essai ? undefined : [4, 16] })}
        </>
      );
      break;
    }
    case 'perron': {
      cam = c([1.7, 1.3, 4.2], [0, 1.0, 0.6], 38, l);
      centre = [0, 1, 0.6];
      scene = (
        <>
          <Box size={[1.4, 2.4, 0.2]} at={[0, 1.2, -1.35]} color="#3a2418" />
          {H({ tenue: 'client', action: 'sortPerron', at: [0, 0, -1.2], cles: k, graine: 'cl', tourne: 25 })}
        </>
      );
      break;
    }
    case 'gratte': {
      cam = c([0.9, 1.4, 4.2], [0, 1.2, 0], 34, l);
      scene = H({ tenue: 'client', action: 'gratteTete', cles: k, tourne: 22, graine: 'cl' });
      break;
    }
    case 'descend': {
      const h = -DESCEND_CIBLE[1];
      cam = c([2.6, 1.0, 3.2], [0, 0.8, 0.4], 38, l);
      centre = [0, 0.6, 0.4];
      scene = (
        <>
          <Box size={[1.6, h, 1.2]} at={[0, h / 2, -0.44]} color="#a89c88" />
          <Box size={[1.6, 0.04, 1.2]} at={[0, h + 0.02, -0.44]} color="#c9bfae" />
          {H({ tenue: 'client', action: 'descendMarche', at: [0, h, 0], cles: k, graine: 'cl', tourne: 30 })}
        </>
      );
      break;
    }
    case 'famille': {
      const ty = TABLE.y;
      const hy = 0.3;
      cam = c([0.3, 1.45, 5.2], [0, 0.95, 0.3], 34, l, 1);
      centre = [0, 0.9, 0.3];
      scene = (
        <>
          <Table at={[0, 0, TABLE.bord - 0.02]} l={2.4} y={ty} />
          <Chaise at={[-0.75, 0, 0]} />
          <Chaise at={[0.75, 0, 0]} />
          <Chaise at={[0, 0, 0]} h={CHAISE.y + hy} />
          {H({ tenue: 'pere', action: 'mange', at: [-0.75, 0, 0], graine: 'pe' })}
          {H({ tenue: 'mere', action: 'leveVerre', at: [0.75, 0, 0], cote: -1, cles: k ?? { leve: 30, trinque: 44, boit: 60, pose: 84 }, graine: 'me' })}
          {H({ tenue: 'enfant', action: 'coucou', at: [0, hy, 0], taille: 0.6, appuiY: (ty - hy) / 0.6, cles: { leve: props.essai ? 20 : 3 }, tourne: 0, graine: 'en' })}
        </>
      );
      break;
    }
    case 'mouchoir': {
      const z = -1.6 + 0.0283 * l;
      sol = '#4a3e2a';
      cam = c([2.2, 1.35, 3.6 + z], [0.2, 1.0, z], 38, l);
      centre = [0, 1, z];
      const ev = k?.evite ?? 24;
      const zFl = -1.6 + 0.0283 * ev + 0.25;
      scene = (
        <>
          <Box size={[0.8, 0.02, 1.0]} at={[0, 0.011, zFl]} color="#5f7a3a" />
          {H({ tenue: 'passant', action: 'marcheMouchoir', at: [0, 0, -1.6], cles: k, graine: 'pa' })}
        </>
      );
      break;
    }
    case 'planteur': {
      const q = { f: l, action: 'plantePancarte' as const, at: [0, 0, 0] as V3, yaw: 20, cles: k, cible: PLANTE_BOUE_CIBLE(-1), graine: 'pl', variante: '3' };
      const pr = priseHumain('pancarte', q);
      cam = c([1.2, 1.3, 3.6], [-0.2, 1.0, 0.2], 38, l);
      scene = (
        <>
          <Humain {...q} tenue="ouvrier1860" />
          {pr ? <Pancarte at={pr.at} rot={pr.rot} /> : null}
        </>
      );
      break;
    }
    case 'balaie': {
      cam = c([1.0, 1.3, 3.4], [0, 0.9, 0.3], 38, l);
      sol = '#7a6a54';
      scene = H({ tenue: 'commis', action: 'balaie', graine: 'co' });
      break;
    }
    case 'mule': {
      cam = c([3.2, 1.25, 5.0], [0, 0.7, 0], 36, l);
      centre = [0, 0.5, 0];
      sol = '#3e2e1e';
      scene = <Mule f={l} geste="embourbee" yaw={-35} cote={1} bat={false} avant={props.essai ? 45 : 4} />;
      break;
    }
    case 'muletire': {
      const r = reperesMule({ f: l, geste: 'tireCharge', at: [0, 0, -1], yaw: 90 });
      const x = r.sol[0];
      cam = c([x - 0.4, 1.6, 6.4], [x - 1.4, 0.9, -1], 40, l);
      centre = [x, 1, -1];
      const fin: V3 = [r.palonnier[0] - 2.2, 0.9, -1];
      const d: V3 = [fin[0] - r.palonnier[0], fin[1] - r.palonnier[1], fin[2] - r.palonnier[2]];
      const L = Math.hypot(d[0], d[1], d[2]);
      scene = (
        <>
          <Mule f={l} geste="tireCharge" at={[0, 0, -1]} yaw={90} bat={false} />
          <Joint at={[(r.palonnier[0] + fin[0]) / 2, (r.palonnier[1] + fin[1]) / 2, -1]} rot={[0, 0, (Math.atan2(d[1], d[0]) * 180) / Math.PI]}>
            <Box size={[L, 0.04, 0.04]} color="#b89a64" />
          </Joint>
          <Box size={[1.2, 1.2, 1.2]} at={[fin[0] - 0.6, 0.6, -1]} color="#8a6a44" />
        </>
      );
      break;
    }
    default:
      break;
  }
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={AUTOMNE} shadowSize={8} shadowCenter={centre}>
        <Box size={[40, 2, 40]} at={[0, -1, 0]} color={sol} />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
