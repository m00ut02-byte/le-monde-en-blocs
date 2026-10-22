import React from 'react';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { G } from './poses';
import type { Pose } from './poses';
import { aJupeChaloupe, grainChaloupe, texChaloupe, varianteChaloupe } from './chaloupeTextures';
import type { HabitsChaloupe, TenueChaloupe } from './chaloupeTextures';

// Pièces en relief des personnages de la vidéo 11 (chaloupe du William Brown, 1841 ; tribunal de Philadelphie, 1842) :
// coiffes (casquette plate, chapeau mou, bonnet de laine, casquette à visière, coiffe de coton, fichu), châle, jupe
// longue, épaulettes ; et les objets dessinés par les gestes (coiffe tenue à la main, marteau du juge).

const T = G.tete;
const [TW, TH, TD] = G.torse;
const rad = (d: number) => (d * Math.PI) / 180;

/** Accessoire dessiné par un geste (repère de l'action). */
export type ObjetChaloupe = {
  /** 'coiffe' : la coiffe de la tenue, tenue à la main (origine = dessous du bord) ; 'marteau' : marteau du juge (origine = bout du manche, +Y vers la tête) */
  type: 'coiffe' | 'marteau';
  p: V3;
  r: V3;
};
/** Ce que les gestes de la vidéo 11 ajoutent à la pose (lu par <Humain>). */
export type ExtraChaloupe = { objets?: ObjetChaloupe[] };
export type PoseChaloupe = Pose & { chal?: ExtraChaloupe };

// ——— Coiffes ———
type Coiffe = { type: 'casquette' | 'mou' | 'bonnet' | 'visiere' | 'coiffe' | 'fichu'; tons: string[]; galon?: string };
const LAINE_GRIS = ['#8a857c', '#827d74', '#928d84', '#7a756c'];
/** Coiffe d'une clé de texture (null = tête nue : juge, jurés). */
export function coiffeChaloupe(cle: string): Coiffe | null {
  const n = cle.split(':')[0] as TenueChaloupe;
  const v = varianteChaloupe(cle);
  switch (n) {
    case 'emigrant':
      return v === 1 ? { type: 'mou', tons: ['#4a3e34', '#52453a', '#42372e'] } : { type: 'casquette', tons: v === 0 ? ['#7e7262', '#76695a', '#867a6a'] : ['#56607a', '#4e5872', '#5e6882'] };
    case 'frank':
      return { type: 'casquette', tons: ['#6a5038', '#634a34', '#71563d'] };
    case 'marin1841':
      return { type: 'bonnet', tons: v === 0 ? LAINE_GRIS : ['#3a4868', '#344262', '#40506e', '#2e3c5a'] };
    case 'holmes':
      return { type: 'bonnet', tons: ['#7a2622', '#72231f', '#822a26', '#6a1f1c'] };
    case 'second':
      return { type: 'visiere', tons: ['#1a2030', '#181d2c', '#1d2435'] };
    case 'capitaine':
      return { type: 'visiere', tons: ['#162038', '#141d33', '#19243e'], galon: '#d9b04a' };
    case 'emigrante':
      return v === 0 ? { type: 'coiffe', tons: ['#ece6d6', '#e4dece', '#f2ecdd'] } : { type: 'fichu', tons: ['#5a3a4a', '#623f50', '#523444'] };
    case 'soeur':
      return v === 0 ? { type: 'coiffe', tons: ['#ece6d6', '#e4dece', '#f2ecdd'] } : { type: 'fichu', tons: ['#5a4434', '#544030', '#604838'] };
    default:
      return null;
  }
}
/** La coiffe seule. Origine : centre du dessous (le bord qui touche le front), +Z = devant. */
export const CoiffeSeule: React.FC<{ c: Coiffe }> = ({ c }) => {
  const g = grainChaloupe(`co${c.tons.join('')}`, c.tons, 8, 8);
  switch (c.type) {
    case 'casquette':
      return (
        <>
          <Box size={[0.67, 0.1, 0.67]} at={[0, 0.05, -0.01]} skin={g} />
          <Box size={[0.62, 0.05, 0.5]} at={[0, 0.12, 0.05]} skin={g} />
          <Joint at={[0, 0.02, 0.33]} rot={[14, 0, 0]}>
            <Box size={[0.5, 0.03, 0.17]} at={[0, 0, 0.07]} skin={g} />
          </Joint>
        </>
      );
    case 'mou':
      return (
        <>
          <Joint rot={[7, 0, 0]}>
            <Box size={[0.84, 0.035, 0.82]} at={[0, 0.018, 0.02]} skin={g} />
          </Joint>
          <Box size={[0.62, 0.05, 0.62]} at={[0, 0.06, 0]} color="#161414" />
          <Box size={[0.6, 0.18, 0.6]} at={[0, 0.16, 0]} skin={g} />
          <Box size={[0.5, 0.05, 0.36]} at={[0, 0.27, 0]} skin={g} />
        </>
      );
    case 'bonnet':
      return (
        <>
          {/* bord roulé (côtes), corps, sommet arrondi */}
          <Box size={[0.71, 0.11, 0.71]} at={[0, 0.055, 0]} skin={grainChaloupe(`cob${c.tons.join('')}`, c.tons, 8, 3)} />
          <Box size={[0.66, 0.17, 0.66]} at={[0, 0.19, -0.01]} skin={g} />
          <Box size={[0.5, 0.07, 0.5]} at={[0, 0.3, -0.02]} skin={g} />
        </>
      );
    case 'visiere':
      return (
        <>
          <Box size={[0.68, 0.1, 0.68]} at={[0, 0.05, 0]} skin={g} />
          {c.galon ? <Box size={[0.69, 0.035, 0.69]} at={[0, 0.05, 0]} color={c.galon} /> : <Box size={[0.69, 0.03, 0.69]} at={[0, 0.03, 0]} color="#0e0e10" />}
          <Box size={[0.76, 0.07, 0.8]} at={[0, 0.13, 0.03]} skin={g} />
          <Joint at={[0, 0.01, 0.33]} rot={[14, 0, 0]}>
            <Box size={[0.58, 0.03, 0.22]} at={[0, 0, 0.1]} color="#0c0c0e" />
          </Joint>
          {c.galon ? <Box size={[0.1, 0.08, 0.02]} at={[0, 0.1, 0.35]} color={c.galon} /> : null}
        </>
      );
    case 'coiffe':
      return (
        <>
          {/* bonnet de coton : couvre le haut et l'arrière de la tête, ruché devant, brides sous le menton */}
          <Box size={[0.72, 0.34, 0.6]} at={[0, 0.06, -0.08]} skin={g} />
          <Box size={[0.76, 0.08, 0.07]} at={[0, 0.03, 0.25]} skin={g} />
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.025, 0.42, 0.04]} at={[sx * 0.335, -0.28, 0.16]} color={c.tons[0]} />
          ))}
        </>
      );
    case 'fichu':
      return (
        <>
          <Box size={[0.72, 0.24, 0.7]} at={[0, 0.08, -0.03]} skin={g} />
          <Box size={[0.74, 0.06, 0.06]} at={[0, 0.0, 0.31]} skin={g} />
          <Box size={[0.36, 0.26, 0.05]} at={[0, -0.12, -0.38]} skin={g} />
          {[1, -1].map((sx) => (
            <Box key={sx} size={[0.04, 0.4, 0.12]} at={[sx * 0.345, -0.2, 0.06]} skin={g} />
          ))}
        </>
      );
  }
};
/** Hauteur de l'origine de chaque coiffe sous le haut de la tête (le bonnet descend jusqu'aux sourcils). */
const ENFONCE: Record<Coiffe['type'], number> = { casquette: 0.04, mou: 0.06, bonnet: 0.11, visiere: 0.05, coiffe: 0.06, fichu: 0.07 };
/** Coiffe d'une tenue de la vidéo 11 sur la tête (repère du centre de la tête) ; suit p.chapeau. */
export const CoiffeChaloupe: React.FC<{ cleTex: string; p: Pose; coiffe: boolean }> = ({ cleTex, p, coiffe }) => {
  const c = coiffeChaloupe(cleTex);
  if (!coiffe || !c) return null;
  const h = p.chapeau;
  return (
    <Joint at={[0, T / 2 - ENFONCE[c.type] + h.dy, -0.01]} rot={[h.rx - 2, h.ry ?? 0, h.rz]}>
      <CoiffeSeule c={c} />
    </Joint>
  );
};

// ——— Sur le buste (repère du buste : origine à la taille) ———
/** Châle croisé sur les épaules (femmes), épaulettes dorées (capitaine). */
export const BusteChaloupe: React.FC<{ cleTex: string; hb: HabitsChaloupe }> = ({ cleTex, hb }) => {
  const t = hb.tons;
  if (t.chale) {
    const ch = grainChaloupe(`chale${t.chale.join('')}`, t.chale, 8, 4);
    const robe = t.haut;
    // devant : ouverture en V qui laisse voir le corsage
    const devant = texChaloupe(`chaleV${t.chale.join('')}${robe[0]}`, 10, 6, (x, y) => (Math.abs(x - 4.5) < 2.6 - y * 0.55 ? robe[(x + y) % robe.length] : y === 5 ? t.chale![3] :t.chale![(x * 3 + y) % t.chale!.length]));
    return (
      <>
        <Box size={[TW + 0.09, 0.27, TD + 0.08]} at={[0, TH - 0.12, 0]} skin={{ pz: devant, nz: ch, px: ch, nx: ch, py: ch, ny: ch }} />
        {/* pointe dans le dos, pans croisés devant */}
        <Box size={[0.38, 0.2, 0.035]} at={[0, TH - 0.34, -TD / 2 - 0.055]} skin={ch} />
        <Box size={[0.2, 0.06, 0.035]} at={[0, TH - 0.47, -TD / 2 - 0.055]} skin={ch} />
        {[1, -1].map((sx) => (
          <Joint key={sx} at={[sx * 0.12, TH - 0.27, TD / 2 + 0.055]} rot={[0, 0, sx * 18]}>
            <Box size={[0.13, 0.26, 0.035]} at={[0, -0.1, 0]} skin={ch} />
          </Joint>
        ))}
      </>
    );
  }
  if (t.galon) {
    return (
      <>
        {[1, -1].map((sx) => (
          <Box key={sx} size={[0.17, 0.045, 0.22]} at={[sx * 0.29, TH + 0.015, 0]} color={t.galon!} />
        ))}
      </>
    );
  }
  return null;
};

/** Jupe longue (émigrantes, sœurs) ou toge (juge), qui suit les jambes : assise (genoux devant) ou debout. Repère de la pose. */
export const JupeChaloupe: React.FC<{ p: Pose; hb: HabitsChaloupe; cleTex: string }> = ({ p, hb, cleTex }) => {
  if (!aJupeChaloupe(cleTex)) return null;
  const r = grainChaloupe(`jupe${hb.tons.bas.join('')}`, hb.tons.bas, 8, 12);
  const h = p.hanche;
  const pt = (i: 0 | 1) => {
    const j = p.jambes[i];
    const th = rad(j.r[0]), kn = rad(j.genou);
    const ky = h - G.cuisse * Math.cos(th), kz = -G.cuisse * Math.sin(th);
    return { ky, kz, ay: ky - 0.26 * Math.cos(th + kn), az: kz - 0.26 * Math.sin(th + kn) };
  };
  const a = pt(0), b = pt(1);
  const kz = (a.kz + b.kz) / 2, ky = (a.ky + b.ky) / 2;
  const sol = Math.min(a.ay, b.ay) - 0.02;
  const W = TW + 0.2;
  if (kz > 0.14) {
    const haut = ky + 0.15;
    const az = Math.max(kz, (a.az + b.az) / 2);
    return (
      <>
        <Box size={[TW + 0.1, 0.24, TD + 0.14]} at={[0, h - 0.04, 0]} skin={r} />
        <Box size={[W, 0.24, kz + 0.12]} at={[0, ky + 0.02, (kz - 0.04) / 2]} skin={r} />
        <Box size={[W + 0.04, Math.max(0.05, haut - sol), 0.3]} at={[0, (haut + sol) / 2, (kz + az) / 2 + 0.02]} skin={r} />
        <Box size={[W + 0.08, 0.05, 0.34]} at={[0, sol + 0.025, (kz + az) / 2 + 0.03]} color={hb.tons.hautOmbre} />
      </>
    );
  }
  const L = Math.max(0.1, h - sol - 0.3);
  const sw = ((p.jambes[0].r[0] + p.jambes[1].r[0]) / 2) * 0.45;
  return (
    <Joint at={[0, h, 0]} rot={[p.torse[0] * 0.25 + sw, p.torse[1] * 0.5, p.torse[2] * 0.4]}>
      <Box size={[TW + 0.1, 0.3, TD + 0.16]} at={[0, -0.12, 0]} skin={r} />
      <Box size={[W, L, TD + 0.3]} at={[0, -0.27 - L / 2 + 0.03, 0.01]} skin={r} />
      <Box size={[W + 0.04, 0.05, TD + 0.34]} at={[0, -(h - sol) + 0.06, 0.01]} color={hb.tons.hautOmbre} />
    </Joint>
  );
};

// ——— Objets ———
/** Marteau du juge (bois sombre). Origine = bout du manche, +Y vers la tête du marteau. */
export const MARTEAU_JUGE = { manche: 0.3, tete: 0.17 };
export const MarteauJugeMain: React.FC = () => (
  <>
    <Box size={[0.035, MARTEAU_JUGE.manche, 0.035]} at={[0, MARTEAU_JUGE.manche / 2, 0]} color="#4a2e1c" />
    <Box size={[0.08, 0.08, MARTEAU_JUGE.tete]} at={[0, MARTEAU_JUGE.manche, 0]} color="#3a2214" />
    {[1, -1].map((s) => (
      <Box key={s} size={[0.09, 0.09, 0.02]} at={[0, MARTEAU_JUGE.manche, (s * MARTEAU_JUGE.tete) / 2]} color="#c9a04a" />
    ))}
  </>
);
/** Objets dessinés par les gestes de la vidéo 11 (repère de l'action). `cleTex` : pour dessiner la bonne coiffe. */
export const ObjetsChaloupe: React.FC<{ objets: ObjetChaloupe[]; cleTex: string }> = ({ objets, cleTex }) => (
  <>
    {objets.map((o, i) => {
      const c = coiffeChaloupe(cleTex) ?? { type: 'mou' as const, tons: ['#3a3430', '#423b36', '#332d2a'] };
      return (
        <Joint key={i} at={o.p} rot={o.r}>
          {o.type === 'marteau' ? <MarteauJugeMain /> : <CoiffeSeule c={c} />}
        </Joint>
      );
    })}
  </>
);
