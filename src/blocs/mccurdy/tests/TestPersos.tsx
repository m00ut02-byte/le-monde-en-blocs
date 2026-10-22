import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { ETE } from '../../kit/saisons';
import type { Cam, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import {
  BrasElmer,
  GABARIT_CERCUEIL,
  Humain,
  PORTE_AXE,
  PORTE_C_ECART,
  PORTE_C_MAINS,
  SUSPENDU,
  TIRE_CIBLE,
  placeTape,
  priseHumain,
  repereHumain,
} from '../../persos/Humain';
import type { Etape, HumainProps, QuiQuand } from '../../persos/Humain';

// Banc d'essai des PERSONNAGES de la vidéo 7 (300 images) : Elmer (vivant, embaumé, fluo, sans bras, bras détaché), puis
// chaque personnage et ses gestes. Cercueil, wagon, poutre, table et pièce sont des TÉMOINS (les vrais sont chez les
// agents des décors et des objets). Un essai seul sur toute la durée : props {"essai":"<nom>"} (noms de SEGS).

type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'elmer', from: 0, to: 20 },
  { nom: 'gens', from: 20, to: 40 },
  { nom: 'fanfaron', from: 40, to: 58 },
  { nom: 'wagon', from: 58, to: 90 },
  { nom: 'decu', from: 90, to: 112 },
  { nom: 'suspendu', from: 112, to: 160 },
  { nom: 'montre', from: 160, to: 184 },
  { nom: 'rend', from: 184, to: 204 },
  { nom: 'pleurs', from: 204, to: 222 },
  { nom: 'porte', from: 222, to: 240 },
  { nom: 'tape', from: 240, to: 254 },
  { nom: 'legiste', from: 254, to: 272 },
  { nom: 'curieux', from: 272, to: 288 },
  { nom: 'cinema', from: 288, to: 300 },
];
const COURT: Record<string, Record<string, number>> = {
  wagon: { pas: 3, monte: 13, leve: 18, crie: 22 },
  decu: { regarde: 2, soupir: 12, marche: 100000 },
  montre: { sort: 2, lit: 7, tape: 10, range: 100 },
  rend: { pose: 3, presente: 9, salue: 15 },
  pleurs: { pleure: 2, coupDoeil: 11, reprend: 100 },
  tape: { arme: 3, tape: 7 },
  legiste: { penche: 3, saisit: 7, leve: 10, lit: 13 },
  glisse: { avance: 0, tend: 5, glisse: 9, recule: 100 },
  sursaute: { saut: 2, cache: 8 },
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (P: V3, l: number, pos: V3, cible: V3, fov: number, bokeh = 2): Cam => ({ pos: add(add(P, pos), vit(l)), target: add(add(P, cible), vit(l)), fov, bokeh });

/** Cercueil témoin (0,75 × 2,15 × 0,55), couché (axe Z) ou debout (ouvert vers +Z). Origine : centre du fond. */
const CercueilTemoin: React.FC<{ at: V3; debout?: boolean; yaw?: number }> = ({ at, debout, yaw = 0 }) => {
  const b = '#4a2e1e', d = '#3a2216';
  const corps = (
    <>
      <Box size={[0.75, 0.05, 2.15]} at={[0, -0.025, 0]} color={d} />
      {[1, -1].map((s) => (
        <Box key={s} size={[0.06, 0.5, 2.15]} at={[s * 0.345, 0.25, 0]} color={b} />
      ))}
      {[1, -1].map((s) => (
        <Box key={`e${s}`} size={[0.75, 0.5, 0.06]} at={[0, 0.25, s * 1.045]} color={b} />
      ))}
    </>
  );
  return (
    <Joint at={at} rot={[0, yaw, 0]}>
      <Joint at={debout ? [0, 1.075, 0] : [0, 0, 0]} rot={debout ? [90, 0, 0] : [0, 0, 0]}>
        {corps}
      </Joint>
    </Joint>
  );
};

type Props = { essai?: string };

export const McCurdyTestPersos: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const k = props.essai ? undefined : COURT[seg.nom];
  const P: V3 = [0, 0, 0];
  let cam: Cam = c(P, l, [0, 1.3, 5], [0, 1.0, 0], 38);
  let scene: React.ReactNode = null;
  let centre: V3 = [0, 1, 0];
  const H = (q: Partial<HumainProps> & { tenue: HumainProps['tenue'] }) => <Humain f={l} graine="t" {...q} />;

  switch (seg.nom) {
    case 'elmer': {
      const a = l < 10 || props.essai ? 0 : 1;
      cam = a === 0 ? c(P, l, [-0.8, 1.3, 8.6], [-0.8, 1.0, 0], 34, 1) : c(P, l, [2.3, 1.4, 3.6], [2.3, 1.15, 0], 34, 1.5);
      scene = (
        <>
          {H({ tenue: 'elmer', at: [-1.8, 0, 0], expr: 'carnassier', graine: 'el' })}
          {H({ tenue: 'elmer', etat: 'embaume', action: 'raide', at: [-0.8, 0, 0] })}
          {H({ tenue: 'elmer', etat: 'fluo', action: 'raide', at: [0.2, 0, 0] })}
          {H({ tenue: 'elmer', etat: 'fluo', action: 'raide', sansBrasDroit: true, at: [1.9, 0, 0], yaw: -25 })}
          <BrasElmer at={[2.75, 1.0, 0.3]} rot={[0, 0, 8 * Math.sin(l / 6)]} />
        </>
      );
      break;
    }
    case 'gens': {
      const a = props.essai ? 1 : Math.min(2, Math.floor(l / 7));
      const x0 = -2.7 + a * 2.7;
      cam = c(P, l, [x0, 1.3, 7.6], [x0, 1.0, 0], 34, 1);
      const tenues: [HumainProps['tenue'], string?][] = [['croqueMort'], ['forain'], ['forain', 'b'], ['technicien'], ['legiste'], ['curieux'], ['curieuse'], ['spectateur', '1'], ['spectateur', '2']];
      scene = (
        <>
          {tenues.map(([t, v], i) => (
            <Humain key={i} f={f + i * 7} tenue={t} variante={v} at={[-3.6 + i * 0.9, 0, (i % 2) * -0.4]} graine={`g${i}`} />
          ))}
        </>
      );
      break;
    }
    case 'fanfaron': {
      const z = -1 + 0.0293 * l;
      cam = c(P, l, [2.2, 1.3, 4.0 + z], [0, 1.0, z], 36);
      scene = H({ tenue: 'elmer', action: 'marcheFanfaron', at: [0, 0, -1], tourne: 30, graine: 'el' });
      break;
    }
    case 'wagon': {
      cam = c(P, l, [4.6, 2.2, 5.0], [0, 1.4, 0.6], 40);
      scene = (
        <>
          <Box size={[3, 1.2, 2]} at={[0, 0.6, 1.7]} color="#5a2a22" />
          <Box size={[0.6, 0.06, 0.3]} at={[0, 0.57, 0.5]} color="#2a2a2a" />
          {H({ tenue: 'elmer', action: 'monteWagon', cles: k, tourne: 20, graine: 'el' })}
        </>
      );
      const r = priseHumain('revolver', { f: l, action: 'monteWagon', cles: k, graine: 'el' });
      if (r)
        scene = (
          <>
            {scene}
            <Joint at={r.at} rot={r.rot}>
              <Box size={[0.05, 0.22, 0.06]} at={[0, 0.1, 0]} color="#30302e" />
            </Joint>
          </>
        );
      break;
    }
    case 'decu': {
      cam = c(P, l, [1.2, 1.4, 3.6], [0, 1.1, 0], 36);
      const q = { f: l, action: 'ressortDecu' as const, cles: k, graine: 'el' };
      const sac = priseHumain('sac', q), cg = priseHumain('crucheG', q), cd = priseHumain('crucheD', q);
      scene = (
        <>
          {H({ tenue: 'elmer', action: 'ressortDecu', cles: k, graine: 'el' })}
          {sac ? <Box size={[0.14, 0.16, 0.12]} at={sac.at} color="#c9b48a" /> : null}
          {[cg, cd].map((x, i) => (x ? <Joint key={i} at={x.at} rot={x.rot}><Box size={[0.2, 0.3, 0.2]} color="#b9875a" /></Joint> : null))}
        </>
      );
      break;
    }
    case 'suspendu': {
      // S02 : Elmer fluo pendu sous les bras (pieds à 0,5), le technicien le tire, le bras se détache, il se fige, lâche, recule
      const Ti = 4, De = 18, Lc = 34;
      const E: V3 = [0, SUSPENDU.pieds, 0];
      const cl = { tire: Ti, detache: De };
      // le technicien (face à Elmer, yaw 180) se place pour que sa main droite tombe sur le poignet droit d'Elmer
      const md = repereHumain('mainD', { f: 0, action: 'suspendu', at: E, cles: cl }) ?? [-0.4, 1.7, 0.05];
      const T: V3 = [md[0] + TIRE_CIBLE[0], 0, md[2] + TIRE_CIBLE[2]];
      const cible: V3 = [-(md[0] - T[0]), md[1], -(md[2] - T[2])];
      const suite: Etape[] = [
        { de: 0, action: 'tireMannequin', cles: { saisit: 3, tire: Ti }, cible },
        { de: De, action: 'figeBras', fondu: 2, cles: { fige: 7, regarde: 12 } },
        { de: Lc, action: 'lacheRecule', fondu: 2, cles: { lache: 2, recule: 6 } },
      ];
      const q = { f: l, sequence: suite, at: T, yaw: 180, graine: 'tech' };
      const bras = l >= De ? priseHumain('brasElmer', q) : null;
      const corde = repereHumain('corde', { f: l, action: 'suspendu', at: E, cles: cl });
      centre = [0, 1.4, 0.6];
      cam = c(P, l, [3.0, 1.7, 2.6], [0, 1.4, 0.6], 40);
      scene = (
        <>
          <Box size={[2.6, 0.12, 0.12]} at={[0, 2.9, 0]} color="#3a2a20" />
          {corde ? <Box size={[0.05, 2.9 - corde[1], 0.05]} at={[corde[0], (2.9 + corde[1]) / 2, corde[2]]} color="#b89a64" /> : null}
          {H({ tenue: 'elmer', etat: 'fluo', action: 'suspendu', at: E, cles: cl, sansBrasDroit: l >= De })}
          <Humain {...q} tenue="technicien" />
          {bras ? <BrasElmer at={bras.at} rot={bras.rot} /> : null}
        </>
      );
      break;
    }
    case 'montre': {
      cam = c(P, l, [0.2, 1.5, 6.0], [-0.5, 1.15, 0], 36);
      scene = (
        <>
          <CercueilTemoin at={[-1.3, 0, -0.3]} debout />
          {H({ tenue: 'elmer', etat: 'embaume', action: 'raide', at: [-1.3, 0.06, 0.03], cercueil: true })}
          {H({ tenue: 'croqueMort', action: 'attendMontre', cles: k, at: [0.3, 0, 0], yaw: -15, graine: 'cm' })}
        </>
      );
      break;
    }
    case 'rend': {
      cam = c(P, l, [0.4, 1.5, 3.6], [-0.3, 1.1, 0], 38);
      scene = (
        <>
          <CercueilTemoin at={[-0.9, 0.5, 0.3]} />
          {H({ tenue: 'croqueMort', action: l < 10 && !props.essai ? 'rendCercueil' : 'soupire', cles: l < 10 ? k : { inspire: 0, expire: 5, fin: 100 }, at: [0.3, 0, 0], graine: 'cm' })}
        </>
      );
      if (l >= 10 && !props.essai) scene = (
        <>
          <CercueilTemoin at={[-0.9, 0.5, 0.3]} />
          <Humain f={l - 10} tenue="croqueMort" action="soupire" cles={{ inspire: 0, expire: 5, fin: 100 }} at={[0.3, 0, 0]} graine="cm" />
        </>
      );
      break;
    }
    case 'pleurs': {
      cam = c(P, l, [0, 1.5, 3.6], [0, 1.25, 0], 36);
      scene = (
        <>
          {H({ tenue: 'forain', action: 'fauxPleurs', cles: k, at: [-0.5, 0, 0], cote: 1, graine: 'fa' })}
          <Humain f={l - 3} tenue="forain" variante="b" action="fauxPleurs" cles={k} at={[0.5, 0, 0]} cote={-1} graine="fb" />
        </>
      );
      break;
    }
    case 'porte': {
      // deux forains portent le cercueil (Elmer couché dedans), en marchant vers +Z
      const av = l * (0.36 / 14);
      const C: V3 = [0, PORTE_C_MAINS.marche[1] - 0.3, av];
      cam = c(P, l, [2.6, 3.4, 3.0 + av], [0, 0.8, av], 40);
      scene = (
        <>
          {H({ tenue: 'forain', action: 'porteCercueil', at: [-PORTE_C_ECART, 0, 0], cote: 1, graine: 'fa' })}
          <Humain f={l + 7} tenue="forain" variante="b" action="porteCercueil" at={[PORTE_C_ECART, 0, 7 * -0.36 / 14]} cote={-1} graine="fb" />
          <CercueilTemoin at={C} />
          {H({ tenue: 'elmer', etat: 'embaume', action: 'porte', at: [C[0], C[1] + 0.0, C[2]], periode: 14 })}
        </>
      );
      void PORTE_AXE;
      break;
    }
    case 'tape': {
      const [a, b] = placeTape([0, 0, 0], 90);
      cam = c(P, l, [0.3, 1.5, 5.0], [0, 1.25, 0], 36);
      scene = (
        <>
          <Humain f={l} tenue="forain" action="tapeMain" cles={k} at={a.at} yaw={a.yaw} graine="fa" />
          <Humain f={l} tenue="forain" variante="b" action="tapeMain" cles={k} at={b.at} yaw={b.yaw} graine="fb" />
        </>
      );
      break;
    }
    case 'legiste': {
      cam = c(P, l, [2.6, 1.8, 3.6], [0, 1.15, 0.4], 36);
      const q = { f: l, action: 'examinePiece' as const, cles: k, graine: 'lg' };
      const pc = priseHumain('piece', q), pi = priseHumain('pince', q);
      scene = (
        <>
          <Box size={[1.0, 0.9, 2.0]} at={[0, 0.45, 1.0]} color="#9aa3a8" />
          {H({ tenue: 'legiste', action: 'examinePiece', cles: k, graine: 'lg' })}
          {pc ? <Joint at={pc.at} rot={pc.rot}><Box size={[0.07, 0.07, 0.012]} color="#d9ae3e" /></Joint> : null}
          {pi ? <Joint at={pi.at} rot={pi.rot}><Box size={[0.025, 0.22, 0.025]} at={[0, 0.11, 0]} color="#c9ced4" /></Joint> : null}
        </>
      );
      break;
    }
    case 'curieux': {
      const glisse = l >= 6 || Boolean(props.essai);
      cam = c(P, l, [2.4, 1.7, -1.8], [0, 1.25, 0.6], 38);
      const EL: V3 = [0.06, 0.06, 1.6 - 0.33];
      const bouche = repereHumain('bouche', { f: 0, action: 'raide', at: EL, yaw: 180, ...GABARIT_CERCUEIL } as QuiQuand) ?? undefined;
      const q = { f: l - 6, action: 'glissePiece' as const, cles: k ? COURT.glisse : undefined, graine: 'cu', at: [0, 0, 0] as V3, cible: bouche };
      const pc = glisse ? priseHumain('piece', q) : null;
      scene = (
        <>
          <CercueilTemoin at={[0.06, 0, 1.6]} yaw={180} debout />
          <Humain f={0} tenue="elmer" etat="embaume" action="raide" at={EL} yaw={180} cercueil />
          {glisse ? <Humain {...q} tenue="curieux" /> : H({ tenue: 'curieux', action: 'faitLaQueue', graine: 'cu' })}
          {H({ tenue: 'curieuse', action: 'faitLaQueue', at: [-0.3, 0, -1.1], graine: 'cue', cote: 1 })}
          {pc ? <Joint at={pc.at} rot={pc.rot}><Box size={[0.07, 0.07, 0.012]} color="#d9ae3e" /></Joint> : null}
        </>
      );
      break;
    }
    default: {
      cam = c(P, l, [0, 1.3, 3.4], [0, 0.9, 0], 38);
      scene = (
        <>
          {[-1, 0, 1].map((i) => (
            <React.Fragment key={i}>
              <Box size={[0.8, 0.3, 0.6]} at={[i * 0.9, 0.15, -0.5]} color="#8a1f24" />
              <Box size={[0.8, 0.8, 0.12]} at={[i * 0.9, 0.55, -0.82]} color="#8a1f24" />
            </React.Fragment>
          ))}
          <Humain f={l} tenue="spectateur" action="assisCinema" at={[-0.9, 0, -0.22]} graine="s1" />
          <Humain f={l} tenue="spectateur" action="sursaute" cles={k} at={[0, 0, -0.22]} graine="s2" />
          <Humain f={l} tenue="spectateur" action="assisCinema" humeur={1} at={[0.9, 0, -0.22]} graine="s3" />
        </>
      );
    }
  }
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={ETE} shadowSize={8} shadowCenter={centre}>
        <Box size={[40, 0.1, 40]} at={[0, -0.05, 0]} color="#7a6650" />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
