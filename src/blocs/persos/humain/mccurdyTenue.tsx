import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { G } from './poses';
import type { Pose } from './poses';
import { grainMcCurdy, habitsMcCurdy, palMcCurdy } from './mccurdyTextures';
import type { EtatElmer, HabitsMcCurdy } from './mccurdyTextures';
import { mainTex } from './textures';
import type { TenueTex } from './textures';

// Pièces en relief des personnages de la vidéo 7 (Elmer McCurdy) : coiffes (chapeau cabossé d'Elmer, haut-de-forme,
// canotiers, casquette de 1976, chapeau à fleurs), foulard, nœud papillon, basques de redingote et de blouse, jupe longue,
// corde passée sous les bras (Elmer suspendu), épaule sans bras, BRAS D'ELMER détaché (os blanc), montre de gousset,
// mouchoir, et la lueur de l'orange fluo.

const T = G.tete;
const [TW, TH, TD] = G.torse;

/** Accessoire dessiné par un geste (repère de l'action). */
export type ObjetMcCurdy = { type: 'montre' | 'mouchoir'; p: V3; r: V3 };
/** Ce que les gestes de la vidéo 7 ajoutent à la pose (lu par <Humain>). */
export type ExtraMcCurdy = {
  objets?: ObjetMcCurdy[];
  /** corde passée sous les bras (suspendu) */
  corde?: boolean;
  /** balancement des basques (degrés, > 0 = vers l'arrière) */
  basques?: number;
  /** corps sans vie : yeux fermés, plus de respiration (posé par <Humain> pour Elmer embaumé ou fluo) */
  inerte?: boolean;
};
export type PoseMcCurdy = Pose & { mcc?: ExtraMcCurdy };

/** Hauteur (repère du buste : origine à la taille) et recul du haut de la corde d'Elmer suspendu. */
export const CORDE_BUSTE: V3 = [0, 1.42, -0.42];

// ——— Lueur de l'orange fluo ———
/**
 * Rend légèrement émissifs les matériaux TEXTURÉS de ses enfants (les textures d'Elmer fluo lui sont propres :
 * aucun matériau partagé n'est touché). `intensite` 0…1 (défaut 0,32).
 */
export const LueurFluo: React.FC<{ intensite?: number; children?: React.ReactNode }> = ({ intensite = 0.32, children }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        const s = mat as THREE.MeshStandardMaterial;
        if (!s.map || !s.emissive) continue;
        if (s.emissiveMap !== s.map || s.emissiveIntensity !== intensite) {
          s.emissive.set('#ffffff');
          s.emissiveMap = s.map;
          s.emissiveIntensity = intensite;
          s.needsUpdate = true;
        }
      }
    });
  });
  return <group ref={ref}>{children}</group>;
};

// ——— Coiffes ———
const TONS = {
  elmer: ['#6b4a2e', '#634429', '#73502f'],
  elmerRuban: ['#3a2416'],
  noir: ['#1b1a1d', '#18171a', '#211f23'],
  noirRuban: ['#4a474f'],
  paille: ['#e6cd78', '#ddc36d', '#eed784', '#d7bb62'],
  dame: ['#3d3654', '#38314e', '#433b5b'],
  fleur: ['#e8738f', '#f08aa0'],
  casquette: ['#2b3f6b', '#283b65', '#2f4471'],
  casquetteAvant: ['#f1ede4', '#e9e5db'],
};
/** Dimensions utiles (blocs) : largeur hors tout et hauteur des coiffes. */
export const COIFFES_MCCURDY = {
  elmer: { largeur: 0.94, hauteur: 0.34 },
  hautDeForme: { largeur: 0.84, hauteur: 0.62 },
  canotier: { largeur: 0.98, hauteur: 0.2 },
  casquette: { largeur: 0.7, hauteur: 0.15 },
  dame: { largeur: 1.06, hauteur: 0.3 },
};

/** Chapeau d'Elmer vivant : feutre marron cabossé, bord tombant devant. Origine : centre du dessous du bord. */
export const ChapeauElmer: React.FC = () => {
  const t = grainMcCurdy('elmer', TONS.elmer), r = grainMcCurdy('elmerRuban', TONS.elmerRuban);
  return (
    <>
      <Joint rot={[7, 0, -3]}>
        <Box size={[0.94, 0.04, 0.9]} at={[0, 0.02, 0]} skin={t} />
      </Joint>
      <Joint rot={[0, 0, 6]}>
        <Box size={[0.62, 0.06, 0.64]} at={[0, 0.07, 0]} skin={r} />
        <Box size={[0.6, 0.2, 0.62]} at={[0, 0.19, 0]} skin={t} />
        {/* le creux du dessus, cabossé de travers */}
        <Box size={[0.22, 0.06, 0.5]} at={[0.15, 0.31, -0.02]} skin={t} />
        <Joint at={[-0.14, 0.29, 0]} rot={[0, 0, 14]}>
          <Box size={[0.24, 0.06, 0.48]} skin={t} />
        </Joint>
      </Joint>
    </>
  );
};
/** Haut-de-forme noir du croque-mort. */
export const HautDeForme: React.FC = () => {
  const n = grainMcCurdy('hdf', TONS.noir), r = grainMcCurdy('hdfRuban', TONS.noirRuban);
  return (
    <>
      <Box size={[0.84, 0.04, 0.8]} at={[0, 0.02, 0]} skin={n} />
      {[1, -1].map((sx) => (
        <Joint key={sx} at={[sx * 0.42, 0.02, 0]} rot={[0, 0, sx * 30]}>
          <Box size={[0.07, 0.04, 0.72]} at={[sx * 0.03, 0, 0]} skin={n} />
        </Joint>
      ))}
      <Box size={[0.58, 0.08, 0.58]} at={[0, 0.08, 0]} skin={r} />
      <Box size={[0.56, 0.5, 0.56]} at={[0, 0.33, 0]} skin={n} />
      <Box size={[0.6, 0.04, 0.6]} at={[0, 0.6, 0]} skin={n} />
    </>
  );
};
/** Canotier de paille (ruban de la couleur donnée). */
export const Canotier: React.FC<{ ruban?: string }> = ({ ruban = '#c8312b' }) => {
  const p = grainMcCurdy('paille', TONS.paille, 12, 12);
  return (
    <>
      <Box size={[0.98, 0.035, 0.98]} at={[0, 0.018, 0]} skin={p} />
      <Box size={[0.63, 0.06, 0.63]} at={[0, 0.065, 0]} color={ruban} />
      <Box size={[0.62, 0.13, 0.62]} at={[0, 0.135, 0]} skin={p} />
    </>
  );
};
/** Casquette de 1976 (devant blanc, petit écusson rouge). */
export const Casquette76: React.FC = () => {
  const b = grainMcCurdy('casq76', TONS.casquette), a = grainMcCurdy('casq76av', TONS.casquetteAvant);
  return (
    <>
      <Box size={[0.7, 0.13, 0.72]} at={[0, 0.065, -0.01]} skin={{ px: b, nx: b, nz: b, py: b, ny: b, pz: a }} />
      <Box size={[0.6, 0.06, 0.6]} at={[0, 0.15, -0.02]} skin={b} />
      <Box size={[0.14, 0.07, 0.01]} at={[0, 0.08, 0.351]} color="#c8312b" />
      <Joint at={[0, 0.03, 0.36]} rot={[-8, 0, 0]}>
        <Box size={[0.56, 0.035, 0.26]} at={[0, 0, 0.12]} skin={b} />
      </Joint>
    </>
  );
};
/** Chapeau de dame de 1910 : larges bords, fleurs roses et plume. */
export const ChapeauDame: React.FC = () => {
  const d = grainMcCurdy('dame', TONS.dame);
  return (
    <>
      <Joint rot={[-6, 0, 4]}>
        <Box size={[1.06, 0.035, 1.0]} at={[0, 0.018, 0]} skin={d} />
        <Box size={[0.58, 0.16, 0.58]} at={[0, 0.115, 0]} skin={d} />
        <Box size={[0.6, 0.05, 0.6]} at={[0, 0.06, 0]} color="#e8e2d0" />
        {[[0.2, 0.33], [0.3, 0.2], [0.08, 0.34]].map(([x, z], i) => (
          <Box key={i} size={[0.11, 0.1, 0.11]} at={[x, 0.11, z]} color={TONS.fleur[i % 2]} />
        ))}
        <Joint at={[-0.2, 0.18, 0.1]} rot={[-25, 0, 35]}>
          <Box size={[0.05, 0.36, 0.08]} at={[0, 0.17, 0]} color="#f3efe6" />
        </Joint>
      </Joint>
    </>
  );
};

/** Coiffe d'une tenue de la vidéo 7, posée sur la tête (repère du centre de la tête) ; suit p.chapeau. */
export const CoiffeMcCurdy: React.FC<{ cleTex: string; p: Pose; coiffe: boolean }> = ({ cleTex, p, coiffe }) => {
  const c = p.chapeau;
  const n = cleTex.split(':')[0];
  const sur = (el: React.ReactNode, dy = -0.06, rx = -3) => (
    <Joint at={[0, T / 2 + dy + c.dy, 0]} rot={[c.rx + rx, c.ry ?? 0, c.rz]}>
      {el}
    </Joint>
  );
  const chignon = n === 'curieuse' ? <Box size={[0.34, 0.26, 0.2]} at={[0, 0.14, -0.38]} skin={grainMcCurdy('chignon', palMcCurdy('curieuse').cheveux)} /> : null;
  if (!coiffe) return chignon;
  if (cleTex === 'elmer') return sur(<ChapeauElmer />, -0.07, 4);
  if (n === 'croqueMort') return sur(<HautDeForme />, -0.04, -4);
  if (n === 'forain') return sur(<Canotier ruban={cleTex === 'forain:b' ? '#2d7a3a' : '#1f2f78'} />, -0.03, -7);
  if (n === 'curieux') return sur(<Canotier ruban="#1c1a1a" />, -0.03, -4);
  if (n === 'technicien') return sur(<Casquette76 />, -0.03, 4);
  if (n === 'curieuse')
    return (
      <>
        {chignon}
        {sur(<ChapeauDame />, -0.02, -8)}
      </>
    );
  return null;
};

// ——— Sur le buste (repère du buste : origine à la taille) ———
/** Foulard, nœud papillon, basques (redingote, blouse), corde sous les bras. */
export const BusteMcCurdy: React.FC<{ cleTex: string; p: Pose; hb: HabitsMcCurdy }> = ({ cleTex, p, hb }) => {
  const ex = (p as PoseMcCurdy).mcc;
  const n = cleTex.split(':')[0];
  const fl = cleTex === 'elmer:fluo';
  const bas = ex?.basques ?? 0;
  const L = n === 'croqueMort' ? 0.44 : n === 'legiste' ? 0.36 : 0;
  const veste = grainMcCurdy(`veste${cleTex}`, hb.tons.veste, 8, 8, fl);
  const corde = grainMcCurdy('corde', ['#b89a64', '#a88a56', '#c6a870'], 4, 8, false);
  return (
    <>
      {cleTex === 'elmer' ? (
        <>
          <Box size={[0.17, 0.1, 0.08]} at={[0, TH - 0.07, TD / 2 + 0.03]} color={hb.tons.foulard} />
          <Joint at={[0, TH - 0.16, TD / 2 + 0.02]} rot={[0, 0, 45]}>
            <Box size={[0.15, 0.15, 0.035]} color={hb.tons.foulard} />
          </Joint>
        </>
      ) : null}
      {n === 'forain' ? (
        <>
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.09, 0.08, 0.04]} at={[sx * 0.055, TH - 0.06, TD / 2 + 0.02]} color={hb.tons.noeud} />
          ))}
          <Box size={[0.04, 0.05, 0.05]} at={[0, TH - 0.06, TD / 2 + 0.025]} color="#141414" />
        </>
      ) : null}
      {L > 0 ? (
        <Joint at={[0, 0.06, 0]} rot={[bas, 0, 0]}>
          <Box size={[TW + 0.05, L, 0.05]} at={[0, -L / 2, -TD / 2 - 0.012]} skin={veste} />
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.05, L, TD * 0.75]} at={[sx * (TW / 2 + 0.012), -L / 2, -0.04]} skin={veste} />
          ))}
        </Joint>
      ) : null}
      {ex?.corde ? (
        <>
          {/* la corde fait le tour du buste sous les bras, puis monte dans le dos, loin de la tête */}
          <Box size={[TW + 0.04, 0.05, 0.03]} at={[0, 0.5, TD / 2 + 0.012]} skin={corde} />
          <Box size={[TW + 0.04, 0.05, 0.03]} at={[0, 0.5, -TD / 2 - 0.012]} skin={corde} />
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.03, 0.05, TD + 0.05]} at={[sx * (TW / 2 + 0.012), 0.5, 0]} skin={corde} />
          ))}
          <Joint at={[0, 0.5, -TD / 2 - 0.02]} rot={[-44, 0, 0]}>
            <Box size={[0.05, 0.36, 0.05]} at={[0, 0.18, 0]} skin={corde} />
          </Joint>
          <Box size={[0.05, 0.68, 0.05]} at={[0, 1.08, CORDE_BUSTE[2]]} skin={corde} />
        </>
      ) : null}
    </>
  );
};

/** Jupe longue de la curieuse (repère de la pose) : elle suit un peu le buste et les cuisses. */
export const JupeMcCurdy: React.FC<{ p: Pose; hb: HabitsMcCurdy }> = ({ p, hb }) => {
  const r = grainMcCurdy('jupe', hb.tons.robe, 8, 12);
  const h = p.hanche;
  const sw = ((p.jambes[0].r[0] + p.jambes[1].r[0]) / 2) * 0.45;
  return (
    <Joint at={[0, h, 0]} rot={[p.torse[0] * 0.25 + sw, p.torse[1] * 0.5, p.torse[2] * 0.4]}>
      <Box size={[TW + 0.1, 0.3, TD + 0.16]} at={[0, -0.12, 0]} skin={r} />
      <Box size={[TW + 0.2, Math.max(0.1, h - 0.3), TD + 0.3]} at={[0, -0.27 - Math.max(0.1, h - 0.3) / 2 + 0.03, 0.01]} skin={r} />
      <Box size={[TW + 0.24, 0.05, TD + 0.34]} at={[0, -h + 0.06, 0.01]} color={hb.tons.robe[0]} />
    </Joint>
  );
};

/** L'épaule droite d'Elmer quand son bras s'est détaché : la manche vide, propre (repère du buste). */
export const EpauleVide: React.FC<{ hb: HabitsMcCurdy; fl: boolean }> = ({ hb, fl }) => (
  <group position={[-G.epaule[0], G.epaule[1], G.epaule[2]]}>
    <Box size={[0.2, 0.12, 0.22]} at={[0, -0.02, 0]} fallback={hb.manche} />
    <Box size={[0.15, 0.02, 0.17]} at={[0, -0.085, 0]} color={fl ? '#b84300' : '#2a2224'} />
  </group>
);

// ——— Le bras d'Elmer, détaché ———
/** Dimensions : origine = le POIGNET ; la main est au-dessus (+Y), le bras pend vers −Y ; l'os sort au bout de l'épaule. */
export const BRAS_ELMER = { longueur: 0.68, main: [0, 0.07, 0] as V3, coude: [0, -0.19, 0] as V3, epaule: [0, -0.46, 0] as V3, os: [0, -0.6, 0] as V3 };
/**
 * Le bras droit d'Elmer seul, tenu par le poignet (origine). `etat` : 'fluo' (défaut) ou 'embaume'. L'os est un simple
 * bloc blanc net (avec sa tête arrondie en deux pavés) : rien de répugnant. `rot` en degrés (YXZ) ; +Z = le dos de la main.
 */
export const BrasElmer: React.FC<{ at?: V3; rot?: V3; taille?: number; etat?: Exclude<EtatElmer, 'vivant'>; lueur?: number }> = ({ at = [0, 0, 0], rot = [0, 0, 0], taille = 1, etat = 'fluo', lueur }) => {
  const cle = etat === 'fluo' ? 'elmer:fluo' : 'elmer:embaume';
  const hb = habitsMcCurdy(cle, palMcCurdy(cle));
  const m = mainTex(cle as TenueTex), paume = mainTex(cle as TenueTex, true);
  const corps = (
    <Joint at={at} rot={rot} scale={taille}>
      <Box size={[0.17, 0.12, 0.19]} at={BRAS_ELMER.main} skin={{ px: m, nx: m, pz: m, nz: m, ny: m, py: paume }} />
      <Box size={[0.19, 0.2, 0.21]} at={[0, -0.09, 0]} fallback={hb.avantBras} />
      <Box size={[0.2, 0.33, 0.22]} at={[0, -0.19 - 0.15, 0]} fallback={hb.manche} />
      <Box size={[0.16, 0.015, 0.18]} at={[0, -0.508, 0]} color={etat === 'fluo' ? '#b84300' : '#2a2224'} />
      <Box size={[0.08, 0.1, 0.08]} at={[0, -0.56, 0]} color="#f4f1e6" />
      <Box size={[0.13, 0.06, 0.1]} at={[0, -0.625, 0]} color="#fbf9f2" />
      <Box size={[0.06, 0.04, 0.06]} at={[0.03, -0.66, 0.01]} color="#ebe6d6" />
    </Joint>
  );
  return etat === 'fluo' ? <LueurFluo intensite={lueur}>{corps}</LueurFluo> : corps;
};

// ——— Accessoires dessinés par les gestes ———
/** Montre de gousset (origine = centre du boîtier, +Z = le cadran) et mouchoir (origine = son centre). */
export const ObjetsMcCurdy: React.FC<{ objets: ObjetMcCurdy[] }> = ({ objets }) => (
  <>
    {objets.map((o, i) => (
      <Joint key={i} at={o.p} rot={o.r}>
        {o.type === 'montre' ? (
          <>
            <Box size={[0.11, 0.11, 0.035]} color="#d9ae3e" />
            <Box size={[0.08, 0.08, 0.008]} at={[0, 0, 0.019]} color="#f7f2e2" />
            <Box size={[0.008, 0.035, 0.004]} at={[0, 0.015, 0.025]} color="#222" />
            <Box size={[0.03, 0.03, 0.03]} at={[0, 0.07, 0]} color="#d9ae3e" />
          </>
        ) : (
          <>
            <Box size={[0.2, 0.18, 0.025]} color="#f6f4ee" />
            <Joint at={[0, -0.09, 0]} rot={[20, 0, 8]}>
              <Box size={[0.17, 0.12, 0.02]} at={[0, -0.06, 0]} color="#ebe8df" />
            </Joint>
            <Box size={[0.2, 0.012, 0.027]} at={[0, 0.084, 0]} color="#7aa0d8" />
          </>
        )}
      </Joint>
    ))}
  </>
);
