import React from 'react';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { G } from './poses';
import type { Pose } from './poses';
import { grainChicago, palChicago, texChicago, varianteChicago } from './chicagoTextures';
import type { HabitsChicago } from './chicagoTextures';
import { rnd } from '../../kit/textures';

// Pièces en relief des personnages de la vidéo 8 (Chicago, 1860) : coiffes (casquette plate des ouvriers, melon brun du
// contremaître, haut-de-forme du client, chapeau mou du passant, chignon de la mère, épi de l'enfant), grosse moustache
// du contremaître, lavallière et basques de la redingote, pan du tablier du commis, jupe longue de la mère, et les
// accessoires dessinés par les gestes (tasse, soucoupe, journal, sifflet, balai, canne, verre, cuillère, assiette,
// mouchoir). Plus le rondin porté à deux (<Rondin de a />).

const T = G.tete;
const [TW, TH, TD] = G.torse;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Accessoire dessiné par un geste (repère de l'action). `q` = second point (canne : le bout au sol). */
export type ObjetChicago = { type: 'tasse' | 'soucoupe' | 'journal' | 'sifflet' | 'balai' | 'canne' | 'verre' | 'cuillere' | 'assiette' | 'mouchoir'; p: V3; r: V3; q?: V3 };
/** Ce que les gestes de la vidéo 8 ajoutent à la pose (lu par <Humain>). */
export type ExtraChicago = {
  objets?: ObjetChicago[];
  /** balancement des basques de la redingote et du pan du tablier (degrés, > 0 = vers l'arrière) */
  basques?: number;
};
export type PoseChicago = Pose & { chi?: ExtraChicago };

// ——— Coiffes ———
const CASQUETTES: [string[], string][] = [
  [['#6b5640', '#634f3a', '#735d46'], '#4a3a2a'], // tweed brun
  [['#55585e', '#4f5258', '#5b5e64'], '#3a3c40'], // gris
  [['#2f3a52', '#2b354c', '#343f58'], '#1e2536'], // bleu marine
  [['#7a6a4c', '#5a4c34', '#7a6a4c', '#857555'], '#4a3f2a'], // carreaux
];
/** Dimensions utiles (blocs) : largeur hors tout et hauteur des coiffes. */
export const COIFFES_CHICAGO = {
  casquette: { largeur: 0.72, hauteur: 0.16, visiere: 0.24 },
  melon: { largeur: 0.8, hauteur: 0.36 },
  hautDeForme: { largeur: 0.86, hauteur: 0.66 },
  chapeauMou: { largeur: 0.92, hauteur: 0.28 },
};
/** Casquette plate de 1860 (gavroche), 4 teintes. Origine : centre du dessous ; +Z = la visière. */
export const CasquettePlate: React.FC<{ variante?: number }> = ({ variante = 0 }) => {
  const [tons, ombre] = CASQUETTES[variante % 4];
  const t = grainChicago(`casq${variante}`, tons, 8, 8), v = grainChicago(`casqv${variante}`, [ombre, tons[0]], 6, 3);
  return (
    <>
      <Box size={[0.7, 0.1, 0.7]} at={[0, 0.05, -0.01]} skin={t} />
      {/* dessus plat, un peu bouffant vers l'avant */}
      <Box size={[0.74, 0.06, 0.66]} at={[0, 0.12, 0.03]} skin={t} />
      <Box size={[0.08, 0.035, 0.08]} at={[0, 0.165, 0.03]} color={ombre} />
      <Joint at={[0, 0.03, 0.36]} rot={[-6, 0, 0]}>
        <Box size={[0.56, 0.035, 0.24]} at={[0, 0, 0.11]} skin={v} />
      </Joint>
    </>
  );
};
/** Chapeau melon brun du contremaître. Origine : centre du dessous du bord. */
export const MelonBrun: React.FC = () => {
  const b = grainChicago('melon', ['#4a3424', '#45301f', '#503a28'], 8, 8);
  return (
    <>
      <Box size={[0.78, 0.035, 0.76]} at={[0, 0.018, 0]} skin={b} />
      {[1, -1].map((sx) => (
        <Joint key={sx} at={[sx * 0.39, 0.02, 0]} rot={[0, 0, sx * 35]}>
          <Box size={[0.05, 0.035, 0.6]} at={[sx * 0.02, 0, 0]} skin={b} />
        </Joint>
      ))}
      <Box size={[0.61, 0.06, 0.61]} at={[0, 0.065, 0]} color="#2a1c12" />
      <Box size={[0.6, 0.14, 0.6]} at={[0, 0.16, 0]} skin={b} />
      <Box size={[0.54, 0.08, 0.54]} at={[0, 0.27, 0]} skin={b} />
      <Box size={[0.42, 0.05, 0.42]} at={[0, 0.33, 0]} skin={b} />
    </>
  );
};
/** Haut-de-forme noir à ruban bordeaux du client de l'hôtel. Origine : centre du dessous du bord. */
export const HautDeFormeClient: React.FC = () => {
  const n = grainChicago('hdfc', ['#1d1b1f', '#19171b', '#232125'], 8, 10);
  return (
    <>
      <Box size={[0.86, 0.04, 0.82]} at={[0, 0.02, 0]} skin={n} />
      {[1, -1].map((sx) => (
        <Joint key={sx} at={[sx * 0.43, 0.02, 0]} rot={[0, 0, sx * 30]}>
          <Box size={[0.07, 0.04, 0.72]} at={[sx * 0.03, 0, 0]} skin={n} />
        </Joint>
      ))}
      <Box size={[0.6, 0.1, 0.6]} at={[0, 0.09, 0]} color="#7a1f2b" />
      <Box size={[0.58, 0.52, 0.58]} at={[0, 0.36, 0]} skin={n} />
      <Box size={[0.62, 0.05, 0.62]} at={[0, 0.635, 0]} skin={n} />
    </>
  );
};
/** Chapeau mou gris du passant (calotte cabossée). Origine : centre du dessous du bord. */
export const ChapeauMou: React.FC = () => {
  const g = grainChicago('mou', ['#6a6660', '#625e58', '#726e68'], 8, 8);
  return (
    <>
      <Joint rot={[8, 0, 0]}>
        <Box size={[0.92, 0.035, 0.9]} at={[0, 0.018, 0]} skin={g} />
      </Joint>
      <Box size={[0.62, 0.06, 0.62]} at={[0, 0.06, 0]} color="#2c2a28" />
      <Box size={[0.6, 0.16, 0.6]} at={[0, 0.16, 0]} skin={g} />
      <Box size={[0.2, 0.05, 0.5]} at={[0.16, 0.26, 0]} skin={g} />
      <Box size={[0.2, 0.05, 0.5]} at={[-0.16, 0.26, 0]} skin={g} />
    </>
  );
};

/** Coiffe et reliefs de la tête d'une tenue de la vidéo 8 (repère du centre de la tête) ; suit p.chapeau. */
export const CoiffeChicago: React.FC<{ cleTex: string; p: Pose; coiffe: boolean }> = ({ cleTex, p, coiffe }) => {
  const c = p.chapeau;
  const n = cleTex.split(':')[0];
  const sur = (el: React.ReactNode, dy = -0.06, rx = -3, z = 0) => (
    <Joint at={[0, T / 2 + dy + c.dy, z]} rot={[c.rx + rx, c.ry ?? 0, c.rz]}>
      {el}
    </Joint>
  );
  const pal = palChicago(cleTex);
  const cheveux = grainChicago(`chev${n}`, pal.cheveux, 6, 6);
  const moustache =
    n === 'contremaitre' ? (
      <>
        {/* grosse moustache de morse, en relief : elle tremble quand il souffle (joues) */}
        <Box size={[0.42 + 0.06 * (p.joues ?? 0), 0.075, 0.05]} at={[0, -0.14, T / 2 + 0.022]} color="#4a3a30" />
        {[1, -1].map((sx) => (
          <Box key={sx} size={[0.08, 0.1, 0.045]} at={[sx * (0.19 + 0.03 * (p.joues ?? 0)), -0.2, T / 2 + 0.02]} color="#43342b" />
        ))}
      </>
    ) : null;
  const extra =
    n === 'mere' ? (
      <>
        <Box size={[0.34, 0.26, 0.2]} at={[0, 0.16, -0.38]} skin={cheveux} />
        <Box size={[0.66, 0.08, 0.66]} at={[0, T / 2 + 0.03, -0.01]} skin={cheveux} />
      </>
    ) : n === 'enfant' ? (
      <Joint at={[0.06, T / 2 + 0.02, 0.1]} rot={[-20, 0, 14 + 6 * Math.sin((p.respire ?? 0) * 2)]}>
        <Box size={[0.08, 0.12, 0.06]} at={[0, 0.05, 0]} skin={cheveux} />
      </Joint>
    ) : null;
  let chapeau: React.ReactNode = null;
  if (coiffe) {
    if (n === 'ouvrier1860') chapeau = sur(<CasquettePlate variante={varianteChicago(cleTex)} />, -0.03, 3, -0.01);
    else if (n === 'contremaitre') chapeau = sur(<MelonBrun />, -0.07, -4, -0.01);
    else if (n === 'client') chapeau = sur(<HautDeFormeClient />, -0.05, -4, -0.01);
    else if (n === 'passant') chapeau = sur(<ChapeauMou />, -0.05, 6);
  }
  return (
    <>
      {moustache}
      {extra}
      {chapeau}
    </>
  );
};

// ——— Sur le buste (repère du buste : origine à la taille) ———
/** Lavallière et basques (client, père, passant), pan du tablier (commis). */
export const BusteChicago: React.FC<{ cleTex: string; p: Pose; hb: HabitsChicago }> = ({ cleTex, p, hb }) => {
  const ex = (p as PoseChicago).chi;
  const n = cleTex.split(':')[0];
  const bas = ex?.basques ?? 0;
  const L = n === 'client' ? 0.5 : n === 'passant' ? 0.56 : n === 'pere' ? 0.26 : 0;
  const veste = grainChicago(`veste${n}`, hb.tons.veste, 8, 8);
  const tablier = grainChicago('tablier', hb.tons.tablier, 6, 10);
  return (
    <>
      {n === 'client' ? (
        <>
          {/* lavallière noire bouffante sous le col */}
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.1, 0.08, 0.045]} at={[sx * 0.065, TH - 0.06, TD / 2 + 0.02]} color={hb.tons.cravate} />
          ))}
          <Box size={[0.06, 0.07, 0.05]} at={[0, TH - 0.06, TD / 2 + 0.025]} color="#2a2428" />
        </>
      ) : null}
      {L > 0 ? (
        <Joint at={[0, 0.06, 0]} rot={[bas - p.torse[0] * 0.25, 0, 0]}>
          <Box size={[TW + 0.05, L, 0.05]} at={[0, -L / 2, -TD / 2 - 0.012]} skin={veste} />
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.05, L, TD * 0.8]} at={[sx * (TW / 2 + 0.012), -L / 2, -0.03]} skin={veste} />
          ))}
          {/* pans de devant, ouverts (redingote, manteau) */}
          {n !== 'pere'
            ? [1, -1].map((sx) => <Box key={`d${sx}`} size={[0.16, L, 0.04]} at={[sx * (TW / 2 - 0.07), -L / 2, TD / 2 + 0.01]} skin={veste} />)
            : null}
        </Joint>
      ) : null}
      {n === 'commis' ? (
        <Joint at={[0, 0.04, TD / 2 + 0.015]} rot={[-p.torse[0] * 0.45 - bas * 0.4, 0, 0]}>
          <Box size={[TW * 0.8, 0.46, 0.03]} at={[0, -0.23, 0]} skin={tablier} />
        </Joint>
      ) : null}
    </>
  );
};

/** Jupe longue de la mère (repère de la pose) : debout, elle tombe jusqu'au sol ; assise, elle couvre les cuisses et tombe des genoux. */
export const JupeChicago: React.FC<{ p: Pose; hb: HabitsChicago }> = ({ p, hb }) => {
  const r = grainChicago('jupe', hb.tons.robe, 8, 12);
  const h = p.hanche;
  const genou = (i: 0 | 1) => {
    const th = rad(p.jambes[i].r[0]);
    return { y: h - G.cuisse * Math.cos(th), z: -G.cuisse * Math.sin(th) };
  };
  const g0 = genou(0), g1 = genou(1);
  const kz = (g0.z + g1.z) / 2, ky = (g0.y + g1.y) / 2;
  const sol = 0.03 - p.pos[1];
  const W = TW + 0.2;
  if (kz > 0.14) {
    // assise : les genoux sont devant
    const haut = ky + 0.15;
    return (
      <>
        <Box size={[TW + 0.1, 0.24, TD + 0.14]} at={[0, h - 0.04, 0]} skin={r} />
        <Box size={[W, 0.24, kz + 0.12]} at={[0, ky + 0.02, (kz - 0.04) / 2]} skin={r} />
        <Box size={[W + 0.04, Math.max(0.05, haut - sol), 0.3]} at={[0, (haut + sol) / 2, kz + 0.02]} skin={r} />
        <Box size={[W + 0.08, 0.05, 0.34]} at={[0, sol + 0.02, kz + 0.03]} color={hb.tons.robe[0]} />
      </>
    );
  }
  const sw = ((p.jambes[0].r[0] + p.jambes[1].r[0]) / 2) * 0.45;
  return (
    <Joint at={[0, h, 0]} rot={[p.torse[0] * 0.25 + sw, p.torse[1] * 0.5, p.torse[2] * 0.4]}>
      <Box size={[TW + 0.1, 0.3, TD + 0.16]} at={[0, -0.12, 0]} skin={r} />
      <Box size={[W, Math.max(0.1, h - 0.3), TD + 0.3]} at={[0, -0.27 - Math.max(0.1, h - 0.3) / 2 + 0.03, 0.01]} skin={r} />
      <Box size={[W + 0.04, 0.05, TD + 0.34]} at={[0, -h + 0.06, 0.01]} color={hb.tons.robe[0]} />
    </Joint>
  );
};

// ——— Accessoires ———
const journalTex = () =>
  texChicago('journal', 18, 24, (x, y) => {
    if (x === 0 || x === 17 || y === 0 || y === 23) return '#d9d1bd';
    if (y >= 2 && y <= 4 && x >= 2 && x <= 15) return y === 3 && x % 2 === 0 ? '#ece6d6' : '#2c2a28'; // grand titre
    if (y === 6) return x >= 2 && x <= 15 ? '#6a665e' : '#ece6d6';
    if (y >= 8 && y <= 13 && x >= 2 && x <= 7) return (x + y) % 3 === 0 ? '#7a766e' : '#a8a296'; // gravure
    if (x === 9 && y >= 8) return '#bdb6a6'; // filet de colonne
    if (y >= 8 && y % 2 === 0 && x >= 2 && x <= 15 && !(x <= 7 && y <= 13) && x !== 9) return rnd('jn', x, y) > 0.25 ? '#5c5850' : '#ece6d6';
    return '#ece6d6';
  });
const BOIS = ['#7a5434', '#71502f', '#84603d'];
const PAILLE = ['#d7b863', '#ccad58', '#e2c46e', '#c09f4d'];
/** Accessoires dessinés par les gestes de la vidéo 8 (repère de l'action). */
export const ObjetsChicago: React.FC<{ objets: ObjetChicago[] }> = ({ objets }) => (
  <>
    {objets.map((o, i) => {
      if (o.type === 'canne' && o.q) {
        const d: V3 = [o.q[0] - o.p[0], o.q[1] - o.p[1], o.q[2] - o.p[2]];
        const L = Math.hypot(d[0], d[1], d[2]) || 1;
        const yaw = deg(Math.atan2(d[0], d[2]));
        const pitch = -deg(Math.acos(Math.max(-1, Math.min(1, -d[1] / L))));
        return (
          <Joint key={i} at={o.p} rot={[0, yaw, 0]}>
            <Joint rot={[pitch, 0, 0]}>
              <Box size={[0.035, L, 0.035]} at={[0, -L / 2, 0]} color="#2a1a14" />
              <Box size={[0.06, 0.05, 0.06]} at={[0, 0.02, 0]} color="#d9d2c0" />
              <Box size={[0.04, 0.03, 0.04]} at={[0, -L + 0.015, 0]} color="#b8b2a2" />
            </Joint>
          </Joint>
        );
      }
      return (
        <Joint key={i} at={o.p} rot={o.r}>
          {o.type === 'tasse' ? (
            <>
              <Box size={[0.1, 0.085, 0.1]} at={[0, 0.0425, 0]} color="#f7f4ee" />
              <Box size={[0.104, 0.012, 0.104]} at={[0, 0.08, 0]} color="#3f6db0" />
              <Box size={[0.082, 0.01, 0.082]} at={[0, 0.082, 0]} color="#8a4e22" />
              <Box size={[0.03, 0.05, 0.022]} at={[0.064, 0.045, 0]} color="#f7f4ee" />
            </>
          ) : o.type === 'soucoupe' ? (
            <>
              <Box size={[0.17, 0.014, 0.17]} at={[0, 0.007, 0]} color="#f3f0e8" />
              <Box size={[0.176, 0.006, 0.176]} at={[0, 0.011, 0]} color="#3f6db0" />
            </>
          ) : o.type === 'journal' ? (
            <Box size={[0.36, 0.46, 0.012]} skin={journalTex()} />
          ) : o.type === 'sifflet' ? (
            <>
              <Box size={[0.06, 0.055, 0.13]} at={[0, 0, 0.065]} color="#d9ae3e" />
              <Box size={[0.07, 0.07, 0.05]} at={[0, -0.006, 0.12]} color="#c99a2e" />
              <Box size={[0.03, 0.02, 0.03]} at={[0, 0.035, 0.1]} color="#2a2420" />
            </>
          ) : o.type === 'balai' ? (
            <>
              <Box size={[0.04, 1.25, 0.04]} at={[0, 0.72, 0]} color={BOIS[1]} />
              <Box size={[0.46, 0.06, 0.12]} at={[0, 0.12, 0]} color={BOIS[0]} />
              <Box size={[0.48, 0.1, 0.11]} at={[0, 0.05, 0]} skin={grainChicago('paille', PAILLE, 10, 3)} />
            </>
          ) : o.type === 'verre' ? (
            <>
              <Box size={[0.075, 0.13, 0.075]} at={[0, 0.065, 0]} color="#cfe3ea" />
              <Box size={[0.068, 0.07, 0.068]} at={[0, 0.045, 0]} color="#8a1f2e" />
            </>
          ) : o.type === 'cuillere' ? (
            <>
              <Box size={[0.022, 0.17, 0.022]} at={[0, 0.06, 0]} color="#c9ccd2" />
              <Box size={[0.06, 0.07, 0.025]} at={[0, 0.16, 0]} color="#dfe2e8" />
            </>
          ) : o.type === 'assiette' ? (
            <>
              <Box size={[0.28, 0.024, 0.28]} at={[0, 0.012, 0]} color="#f3f0e8" />
              <Box size={[0.286, 0.008, 0.286]} at={[0, 0.02, 0]} color="#3f6db0" />
              <Box size={[0.2, 0.012, 0.2]} at={[0, 0.026, 0]} color="#c9823c" />
            </>
          ) : (
            <>
              <Box size={[0.22, 0.17, 0.025]} color="#f6f4ee" />
              <Joint at={[0, -0.085, 0]} rot={[18, 0, 6]}>
                <Box size={[0.19, 0.13, 0.02]} at={[0, -0.06, 0]} color="#ebe8df" />
              </Joint>
              <Box size={[0.22, 0.014, 0.027]} at={[0, 0.08, 0]} color="#7aa0d8" />
            </>
          )}
        </Joint>
      );
    })}
  </>
);

// ——— Le rondin porté à deux ———
const ecorce = () =>
  texChicago('ecorce', 6, 24, (x, y) => (rnd('ec', x, Math.floor(y / 3)) > 0.78 ? '#4a3524' : (x + Math.floor(y / 5)) % 4 === 0 ? '#5e4430' : ['#6f5238', '#684c33', '#77593d'][Math.floor(rnd('ec2', x, y) * 3)]));
const cernes = () =>
  texChicago('cernes', 8, 8, (x, y) => {
    const r = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
    return r > 3 ? '#5e4430' : r > 2 ? '#d9b884' : r > 1 ? '#c9a46e' : '#a8814e';
  });
/** Diamètre du rondin (le même que ceux de la MaisonBois) et dépassement conseillé au-delà des épaules. */
export const RONDIN_PORTE = { diametre: 0.4, depasse: 0.55 };
/**
 * Rondin en blocs entre deux points (ex. les prises 'rondin' du porteur de devant et de celui de derrière), dépassant de
 * `depasse` à chaque bout. Écorce sur les côtés, cernes aux deux bouts.
 */
export const Rondin: React.FC<{ de: V3; a: V3; diametre?: number; depasse?: number }> = ({ de, a, diametre = RONDIN_PORTE.diametre, depasse = RONDIN_PORTE.depasse }) => {
  const d: V3 = [a[0] - de[0], a[1] - de[1], a[2] - de[2]];
  const L = Math.hypot(d[0], d[1], d[2]) || 1;
  const yaw = deg(Math.atan2(d[0], d[2]));
  const pitch = -deg(Math.asin(Math.max(-1, Math.min(1, d[1] / L))));
  const e = ecorce(), c = cernes();
  return (
    <Joint at={[(de[0] + a[0]) / 2, (de[1] + a[1]) / 2, (de[2] + a[2]) / 2]} rot={[0, yaw, 0]}>
      <Joint rot={[pitch, 0, 0]}>
        <Box size={[diametre, diametre, L + 2 * depasse]} skin={{ px: e, nx: e, py: e, ny: e, pz: c, nz: c }} />
      </Joint>
    </Joint>
  );
};
