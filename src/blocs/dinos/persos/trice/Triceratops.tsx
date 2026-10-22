import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { kf, E, noise, blinkAt } from '../../../../anim/motion';
import { Pave, Uni, Peintre, pioche, rnd, clamp01, lisse, RAD, h1, graineNum } from '../croco/peau';

// Tricératops en blocs : 8 m de long, 3 m au garrot, collerette colorée à motifs, trois cornes, bec,
// grands yeux pixel placides (paupières lourdes, regard un peu bête). Fonction pure de `f`.
// Repère : `at` = sol sous le milieu du corps ; il regarde +Z à yaw 0 ; +X local = son flanc gauche.

export type ActionTrice = 'marche' | 'broute' | 'idle';
export type VarianteTrice = 0 | 1 | 2 | 3;
export type TriceratopsProps = {
  f: number;
  at?: V3;
  yaw?: number;
  action?: ActionTrice;
  taille?: number;
  /** 0 ardoise / collerette orange (défaut), 1 terre cuite / jaune-prune, 2 sable rayé / bleu-orange, 3 gris / rouge-or */
  variante?: VarianteTrice;
  graine?: string;
  /** `marche` : distance parcourue (m) qui règle le pas ; défaut f × MARCHE_VITESSE × taille. N'avance PAS le pivot : c'est au plan (ou à Troupeau) de déplacer `at`. */
  avance?: number;
  /** regard imposé −1…1 (tourne aussi un peu la tête) */
  regard?: [number, number];
  /** fougère dans le bec (défaut : pendant `broute`) */
  fougere?: boolean;
};

/** mètres par image à taille 1 (≈ 1,5 m/s, pas lourd) */
export const MARCHE_VITESSE = 0.05;
/** longueur d'un cycle de pas à taille 1 (m) */
export const MARCHE_FOULEE = 2.1;

type Pal = { corps: string[]; sombre: string; ventre: string; fond: string; bord: string; tache: string; centre: string };
export const PAL_TRICE: Pal[] = [
  { corps: ['#6e7a86', '#677380', '#75818c'], sombre: '#4b5560', ventre: '#c2b8a0', fond: '#d8762c', bord: '#8a2f22', tache: '#2f6f8a', centre: '#e8c45a' },
  { corps: ['#9a6448', '#925e42', '#a06a4e'], sombre: '#5e3a2a', ventre: '#d0c09c', fond: '#e0b03a', bord: '#7a2a4a', tache: '#b83a2a', centre: '#f0d890' },
  { corps: ['#a89474', '#9e8a6a', '#b09c7c'], sombre: '#5f4f3a', ventre: '#d6cbb0', fond: '#3a7a8a', bord: '#d8642a', tache: '#e8c040', centre: '#a03a30' },
  { corps: ['#7c7068', '#746860', '#847870'], sombre: '#4a403a', ventre: '#c8bca6', fond: '#c84a3a', bord: '#f0c050', tache: '#3a4a7a', centre: '#d8cfa8' },
];
const CORNE = '#d2c8a8', CORNE_BOUT = '#7c7058', BEC = '#5a4838', ONGLE = '#9a8f78';

// ——— Peintres ———
const peauCorps = (v: number, cle: string): Peintre => (face, x, y, w, h) => {
  const P = PAL_TRICE[v];
  const r = rnd(cle + face, x, y);
  const rayure = (x + Math.floor(y / 3)) % 7 < 2; // rayures en travers du dos
  if (face === 'py') return y % 7 < 2 && r > 0.1 ? P.sombre : r > 0.97 ? P.sombre : pioche(P.corps, rnd(cle, Math.floor(x / 3), Math.floor(y / 3)));
  if (face === 'ny') return r > 0.93 ? P.corps[0] : P.ventre;
  const duBas = (h - 1 - y) / Math.max(1, h - 1);
  if (duBas < 0.2) return r > 0.9 && duBas > 0.12 ? P.corps[1] : P.ventre;
  if (duBas > 0.62 && (face === 'px' || face === 'nx') && rayure) return P.sombre;
  if (r > 0.975) return P.sombre;
  if (r < 0.015) return P.ventre;
  return pioche(P.corps, rnd(cle + 'c', Math.floor(x / 3), Math.floor(y / 3)));
};
const peauPatte = (v: number): Peintre => (face, x, y, w, h) => {
  const P = PAL_TRICE[v];
  const r = rnd('patte' + face, x, y);
  return r > 0.96 ? P.sombre : (y % 5 === 0 && r > 0.55 ? P.sombre : pioche(P.corps, rnd('pc', Math.floor(x / 3), Math.floor(y / 3))));
};
const peauTete = (v: number): Peintre => (face, x, y, w, h) => {
  const P = PAL_TRICE[v];
  const r = rnd('ttete' + face, x, y);
  if (face === 'ny') return P.ventre;
  if (r > 0.96) return P.sombre;
  return pioche(P.corps, rnd('tc' + face, Math.floor(x / 3), Math.floor(y / 3)));
};
const peauCollerette = (v: number): Peintre => (face, x, y, w, h) => {
  const P = PAL_TRICE[v];
  if (face === 'nz') return rnd('cdos', x, y) > 0.8 ? P.sombre : P.corps[0];
  if (face !== 'pz') return (x + y) % 4 < 2 ? P.bord : P.centre;
  const bord = Math.min(x, w - 1 - x, y);
  if (bord < 3) return bord === 0 ? P.sombre : P.bord;
  const cx = w / 2, dy = y - h * 0.45;
  // deux grandes taches en œil (motif d'avertissement) et une bande au milieu
  for (const sx of [-1, 1]) {
    const d = Math.hypot(x + 0.5 - (cx + sx * w * 0.24), dy);
    if (d < h * 0.12) return P.centre;
    if (d < h * 0.22) return P.tache;
  }
  if (Math.abs(x + 0.5 - cx) < 1.5 && y > h * 0.15) return P.tache;
  if ((x + y) % 9 === 0) return P.centre;
  return rnd('coll' + v, Math.floor(x / 2), Math.floor(y / 2)) > 0.85 ? P.bord : P.fond;
};
/** Œil rond : blanc cassé, gros iris brun, pupille, reflet ; pupilles un peu divergentes = air placide. */
const peauOeil = (dx: number, dy: number, cote: 1 | -1, v: number): Peintre => (face, x, y, w, h) => {
  const P = PAL_TRICE[v];
  const oeil = face === (cote === 1 ? 'px' : 'nx') || face === 'pz';
  if (!oeil) return P.corps[0];
  const cx = w / 2 + (face === 'pz' ? 0 : dx * cote), cy = h / 2 + dy;
  const d = Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2);
  if (d > w / 2 - 0.4) return P.sombre;
  const di = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
  if (x === Math.floor(cx) - 2 && y === Math.floor(cy) - 2) return '#ece4cc';
  if (di < 1.8) return '#14100c';
  if (di < 3.6) return '#5a3a1e';
  return '#d9d2bc';
};

// ——— Pose ———
type PoseT = {
  y: number; roulis: number; tangage: number; respire: number;
  cou: number; tete: number; lacet: number; gueule: number;
  hanches: number[]; genoux: number[]; queue: number; paupiere: number; pupille: [number, number];
  phase: number;
};
const DECALAGE_PATTES = [0.25, 0.75, 0, 0.5]; // AvG, AvD, ArG, ArD (en cycles)

function poseTrice(p: TriceratopsProps): PoseT {
  const { f, action = 'idle', graine = 'trice', taille = 1 } = p;
  const s = graineNum(graine) % 113;
  const cl = Math.min(blinkAt(f, 20 + (s % 30)), blinkAt(f, 20 + (s % 30) + 83), blinkAt(f, 20 + (s % 30) + 171), blinkAt(f, 20 + (s % 30) + 250));
  const respire = Math.sin(((f + s) / 30) * Math.PI * 0.5);
  const rx = p.regard ? p.regard[0] : noise(graine + 'rx', (f + s) / 45) * 0.8;
  const base: PoseT = {
    y: 0, roulis: noise(graine + 'ro', (f + s) / 70) * 1.2, tangage: 0, respire,
    cou: 0, tete: noise(graine + 'te', (f + s) / 50) * 4, lacet: rx * 14, gueule: 0,
    hanches: [0, 0, 0, 0], genoux: [0, 0, 0, 0], queue: Math.sin((f + s) / 30 * Math.PI * 0.4) * 6,
    paupiere: 0.38 + (1 - cl) * 0.62, pupille: [Math.round(rx * 1.5), 1], phase: 0,
  };
  if (action === 'marche') {
    const d = p.avance ?? f * MARCHE_VITESSE * taille;
    const cyc = d / (MARCHE_FOULEE * taille);
    const ph = cyc * Math.PI * 2;
    const hanches = DECALAGE_PATTES.map((o) => -22 * Math.cos(ph + o * Math.PI * 2));
    const genoux = DECALAGE_PATTES.map((o) => 38 * Math.max(0, -Math.sin(ph + o * Math.PI * 2)));
    return {
      ...base,
      y: -0.07 * Math.abs(Math.cos(ph * 2)) + 0.03,
      roulis: 2.4 * Math.sin(ph),
      tangage: 1.2 * Math.sin(ph * 2),
      tete: 3.5 * Math.sin(ph * 2 - 0.7) + base.tete * 0.5,
      lacet: base.lacet * 0.5 + 3 * Math.sin(ph),
      hanches, genoux,
      queue: 7 * Math.sin(ph - 0.6),
      phase: ph,
    };
  }
  if (action === 'broute') {
    // tête au sol qui mâche ; toutes les 120 images, il relève la tête à mi-hauteur et fixe le vide en mâchant
    const c = (f + s) % 120;
    const leve = kf(c, [[0, 0], [70, 0], [80, 1, E.out], [102, 1], [114, 0, E.inOut]]);
    const mache = Math.max(0, Math.sin(((f + s) / 11) * Math.PI * 2));
    return {
      ...base,
      cou: 44 * (1 - leve) + 6 * leve,
      tete: 22 * (1 - leve) + base.tete * 0.3 - 9 * mache * (1 - leve),
      lacet: leve * base.lacet + (1 - leve) * 4 * Math.sin(f / 23),
      gueule: 1 + mache * 3,
      paupiere: leve > 0.5 ? Math.max(base.paupiere, 0.45) : base.paupiere,
      pupille: leve > 0.5 ? [Math.round(rx * 1.5), 0] : base.pupille,
    };
  }
  // idle : mâchonne de temps en temps, déplace son poids
  const mache = (f + s) % 150 < 50 ? Math.max(0, Math.sin(((f + s) / 12) * Math.PI * 2)) * 8 : 0;
  return { ...base, gueule: mache, y: 0.012 * respire, hanches: [0, 0, 0, 0].map((_, i) => noise(graine + 'h' + i, (f + s) / 80) * 2) };
}

// ——— Pièces ———
const Patte: React.FC<{ at: V3; hanche: number; genou: number; v: number; avant: boolean }> = ({ at, hanche, genou, v, avant }) => (
  <group position={at} rotation={[hanche * RAD, 0, 0]}>
    <Pave taille={avant ? [0.55, 0.85, 0.6] : [0.62, 0.85, 0.7]} at={[0, -0.38, 0]} cle={`trice-cuisse-${v}-${avant}`} peintre={peauPatte(v)} />
    <group position={[0, -0.78, 0]} rotation={[genou * (avant ? -0.6 : 1) * RAD, 0, 0]}>
      <Pave taille={avant ? [0.5, 0.75, 0.54] : [0.56, 0.75, 0.6]} at={[0, -0.36, 0]} cle={`trice-jambe-${v}-${avant}`} peintre={peauPatte(v)} />
      <Pave taille={[0.64, 0.14, 0.72]} at={[0, -0.71, 0.06]} cle={`trice-pied-${v}`} peintre={peauPatte(v)} />
      {[-0.2, 0, 0.2].map((dx) => (
        <Uni key={dx} taille={[0.13, 0.1, 0.1]} at={[dx, -0.73, 0.44]} couleur={ONGLE} />
      ))}
    </group>
  </group>
);

const Corne: React.FC<{ at: V3; rot: V3; l: number }> = ({ at, rot, l }) => (
  <group position={at} rotation={[rot[0] * RAD, rot[1] * RAD, rot[2] * RAD, 'YXZ']}>
    <Uni taille={[0.2, 0.42 * l, 0.2]} at={[0, 0.2 * l, 0]} couleur={CORNE} />
    <Uni taille={[0.15, 0.4 * l, 0.15]} at={[0, 0.58 * l, 0]} couleur={CORNE} />
    <Uni taille={[0.1, 0.3 * l, 0.1]} at={[0, 0.9 * l, 0]} couleur={CORNE_BOUT} />
  </group>
);

const Fronde: React.FC<{ f: number }> = ({ f }) => (
  <group position={[0, -0.42, 2.12]}>
    {[-1, 0, 1].map((k) => (
      <group key={k} rotation={[(20 + Math.sin(f / 5 + k) * 8) * RAD, k * 35 * RAD, 0]}>
        <Uni taille={[0.1, 0.03, 0.55]} at={[0, 0, 0.25]} couleur={k === 0 ? '#5a8a34' : '#4f7f2c'} />
      </group>
    ))}
  </group>
);

export const Triceratops: React.FC<TriceratopsProps> = (props) => {
  const { f, at = [0, 0, 14], yaw = 0, action = 'idle', taille = 1, variante = 0, graine = 'trice' } = props;
  const v = variante;
  const P = poseTrice(props);
  const P2 = PAL_TRICE[v];
  const oeil = (cote: 1 | -1) => {
    const hL = 0.32 * P.paupiere + 0.012;
    return (
      <group position={[0.53 * cote, 0.1, 0.98]}>
        <Pave taille={[0.1, 0.3, 0.3]} at={[0.015 * cote, 0, 0]} cle={`trice-oeil-${v}-${cote}-${P.pupille[0]}-${P.pupille[1]}`} peintre={peauOeil(P.pupille[0] + cote * 0.5, P.pupille[1], cote, v)} densite={48} />
        <Uni taille={[0.13, hL, 0.33]} at={[0.015 * cote, 0.165 - hL / 2, 0]} couleur={P2.corps[1]} />
        {/* bourrelet au-dessus de l'œil */}
        <Uni taille={[0.14, 0.07, 0.36]} at={[0.0, 0.2, 0]} couleur={P2.sombre} />
      </group>
    );
  };
  const souffle = 1 + 0.012 * P.respire;
  return (
    <group position={at} rotation={[0, yaw * RAD, 0]} scale={taille}>
      <group position={[0, P.y, 0]} rotation={[P.tangage * RAD, 0, P.roulis * RAD]}>
        {/* corps */}
        <group scale={[souffle, 1, 1]}>
          <Pave taille={[2.1, 1.85, 1.6]} at={[0, 2.15, -1.35]} cle={`trice-hanches-${v}`} peintre={peauCorps(v, 'h')} />
          <Pave taille={[2.35, 1.75, 2.0]} at={[0, 2.0, 0]} cle={`trice-ventre-${v}`} peintre={peauCorps(v, 'v')} />
          <Pave taille={[2.2, 1.65, 1.2]} at={[0, 2.1, 1.3]} cle={`trice-epaules-${v}`} peintre={peauCorps(v, 'e')} />
        </group>
        <Patte at={[0.82, 1.65, 1.3]} hanche={P.hanches[0]} genou={P.genoux[0]} v={v} avant />
        <Patte at={[-0.82, 1.65, 1.3]} hanche={P.hanches[1]} genou={P.genoux[1]} v={v} avant />
        <Patte at={[0.78, 1.65, -1.45]} hanche={P.hanches[2]} genou={P.genoux[2]} v={v} avant={false} />
        <Patte at={[-0.78, 1.65, -1.45]} hanche={P.hanches[3]} genou={P.genoux[3]} v={v} avant={false} />
        {/* queue */}
        <group position={[0, 2.35, -2.05]} rotation={[12 * RAD, P.queue * RAD, 0]}>
          <Pave taille={[1.1, 1.0, 1.25]} at={[0, 0, -0.55]} cle={`trice-q0-${v}`} peintre={peauCorps(v, 'q0')} />
          <group position={[0, -0.05, -1.1]} rotation={[10 * RAD, P.queue * 0.8 * RAD, 0]}>
            <Pave taille={[0.76, 0.7, 1.15]} at={[0, 0, -0.5]} cle={`trice-q1-${v}`} peintre={peauCorps(v, 'q1')} />
            <group position={[0, -0.05, -1.0]} rotation={[10 * RAD, P.queue * 0.8 * RAD, 0]}>
              <Pave taille={[0.46, 0.44, 1.1]} at={[0, 0, -0.5]} cle={`trice-q2-${v}`} peintre={peauCorps(v, 'q2')} />
            </group>
          </group>
        </group>
        {/* cou + tête */}
        <group position={[0, 2.2, 1.85]} rotation={[P.cou * RAD, P.lacet * 0.4 * RAD, 0]}>
          <Pave taille={[1.2, 1.1, 0.6]} at={[0, 0, 0.1]} cle={`trice-cou-${v}`} peintre={peauTete(v)} />
          <group rotation={[P.tete * RAD, P.lacet * 0.6 * RAD, 0]} scale={1.3}>
            <Pave taille={[1.05, 0.95, 1.25]} at={[0, -0.05, 0.85]} cle={`trice-crane-${v}`} peintre={peauTete(v)} />
            <Pave taille={[0.66, 0.7, 0.6]} at={[0, -0.18, 1.75]} cle={`trice-museau-${v}`} peintre={peauTete(v)} />
            <Uni taille={[0.48, 0.52, 0.3]} at={[0, -0.3, 2.14]} couleur={BEC} />
            <Uni taille={[0.3, 0.24, 0.18]} at={[0, -0.56, 2.3]} couleur={BEC} />
            <Corne at={[0, 0.12, 1.8]} rot={[22, 0, 0]} l={0.6} />
            <Corne at={[0.3, 0.36, 0.95]} rot={[60, 0, -8]} l={1.4} />
            <Corne at={[-0.3, 0.36, 0.95]} rot={[60, 0, 8]} l={1.4} />
            <Uni taille={[0.16, 0.22, 0.16]} at={[0.56, -0.4, 0.62]} rot={[0, 0, -40 * RAD]} couleur={CORNE} />
            <Uni taille={[0.16, 0.22, 0.16]} at={[-0.56, -0.4, 0.62]} rot={[0, 0, 40 * RAD]} couleur={CORNE} />
            {oeil(1)}
            {oeil(-1)}
            {/* mâchoire */}
            <group position={[0, -0.45, 0.9]} rotation={[P.gueule * RAD, 0, 0]}>
              <Pave taille={[0.7, 0.22, 1.05]} at={[0, -0.1, 0.62]} cle={`trice-mach-${v}`} peintre={peauTete(v)} />
              <Uni taille={[0.34, 0.2, 0.2]} at={[0, -0.08, 1.22]} couleur={BEC} />
            </group>
            {(props.fougere ?? action === 'broute') ? <Fronde f={f} /> : null}
            {/* collerette : bouclier relevé vers l'arrière, ailes recourbées vers l'avant (lisibles de profil), bord festonné */}
            <group position={[0, 0.2, 0.3]} rotation={[-52 * RAD, 0, 0]}>
              <Pave taille={[1.0, 1.75, 0.2]} at={[0, 0.8, -0.05]} cle={`trice-coll-c-${v}`} peintre={peauCollerette(v)} densite={20} />
              {[0, 1, 2, 3].map((k) => (
                <Uni key={k} taille={[0.22, 0.22, 0.14]} at={[-0.36 + k * 0.24, 1.69, -0.05]} rot={[0, 0, 45 * RAD]} couleur={k % 2 ? P2.centre : P2.bord} />
              ))}
              {([1, -1] as const).map((c) => (
                <group key={c} position={[0.48 * c, 0, -0.04]} rotation={[0, -34 * c * RAD, 0]}>
                  <Pave taille={[0.86, 1.55, 0.18]} at={[0.42 * c, 0.74, 0]} cle={`trice-coll-a${c}-${v}`} peintre={peauCollerette(v)} densite={20} />
                  {[0, 1, 2].map((k) => (
                    <Uni key={'h' + k} taille={[0.22, 0.22, 0.13]} at={[(0.15 + k * 0.26) * c, 1.55, 0]} rot={[0, 0, 45 * RAD]} couleur={k % 2 ? P2.bord : P2.centre} />
                  ))}
                  {[0, 1, 2, 3].map((k) => (
                    <Uni key={'s' + k} taille={[0.22, 0.22, 0.13]} at={[0.86 * c, 0.2 + k * 0.38, 0]} rot={[0, 0, 45 * RAD]} couleur={k % 2 ? P2.centre : P2.bord} />
                  ))}
                </group>
              ))}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

/** Pied (monde, au sol) d'une patte au moment où il se pose : sert à la poussière. */
const PIEDS: [number, number][] = [[0.82, 1.3], [-0.82, 1.3], [0.78, -1.45], [-0.78, -1.45]];

// ——— Troupeau ———
export type TroupeauProps = {
  f: number;
  /** 0…1 : de `de` à `a` (la tête du troupeau) ; absent = avance à MARCHE_VITESSE depuis `de` */
  progres?: number;
  /** milieu du sentier (z) ; défaut 14 */
  z?: number;
  de?: number;
  a?: number;
  /** nombre de bêtes, 5 à 7 (défaut 6) */
  nombre?: number;
  /** sol (y) ; défaut 0 */
  sol?: number;
  graine?: string;
  poussiere?: boolean;
  /** fougères qui s'écrasent sous leurs pas : [x min, x max] de la bande plantée, ou false */
  fougeres?: [number, number] | false;
};
const TAILLES = [1.05, 0.9, 1, 0.68, 0.95, 0.74, 1];
const DECAL_Z = [0, -1.7, 1.5, -0.6, 1.8, 0.4, -1.6];
const ECART = 10.5;

export function positionsTroupeau(p: TroupeauProps): { x: number; z: number; taille: number; variante: VarianteTrice; avance: number }[] {
  const { f, z = 14, de = -60, a = 60, nombre = 6 } = p;
  const tete = p.progres !== undefined ? de + clamp01(p.progres) * (a - de) : de + f * MARCHE_VITESSE;
  const n = Math.max(1, Math.min(7, nombre));
  return Array.from({ length: n }, (_, i) => ({
    x: tete - i * ECART - h1(i, 3) * 2.5,
    z: z + DECAL_Z[i],
    taille: TAILLES[i],
    variante: ((i * 3 + 1) % 4) as VarianteTrice,
    avance: tete - de,
  }));
}

const matPoussiere = new Map<string, THREE.MeshStandardMaterial>();
function materiauPoussiere(op: number) {
  const k = op.toFixed(2);
  let m = matPoussiere.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: '#b9a37c', transparent: true, opacity: op, depthWrite: false, roughness: 1 });
    matPoussiere.set(k, m);
  }
  return m;
}
const geoCube = new THREE.BoxGeometry(1, 1, 1);

const Poussiere: React.FC<{ b: ReturnType<typeof positionsTroupeau>[number]; i: number; sol: number }> = ({ b, i, sol }) => {
  const out: React.ReactNode[] = [];
  const foulee = MARCHE_FOULEE * b.taille;
  const vie = 3.2 * b.taille;
  PIEDS.forEach(([lx, lz], j) => {
    const off = DECALAGE_PATTES[j];
    const c1 = Math.floor(b.avance / foulee + off), c0 = Math.ceil((b.avance - vie) / foulee + off);
    for (let c = c0; c <= c1; c++) {
      const dc = (c - off) * foulee;
      const age = (b.avance - dc) / vie;
      if (age < 0 || age > 1 || dc < 0) continue;
      const px = b.x - (b.avance - dc) + lz * b.taille;
      const pz = b.z - lx * b.taille;
      for (let k = 0; k < 4; k++) {
        const s = (0.25 + age * 0.7 + h1(k + c * 7, i + j) * 0.2) * b.taille;
        const op = Math.round((1 - age) * (1 - age) * 0.5 * 20) / 20;
        if (op <= 0) continue;
        out.push(
          <mesh
            key={`${j}-${c}-${k}`}
            geometry={geoCube}
            material={materiauPoussiere(op)}
            position={[px + (h1(k, c + j) - 0.5) * 0.9 - age * 0.4, sol + 0.1 + s / 2 + age * 0.5 + k * 0.03, pz + (h1(k + 3, c + j) - 0.5) * 0.9]}
            scale={[s, s * 0.7, s]}
            renderOrder={5}
          />,
        );
      }
    }
  });
  return <>{out}</>;
};

const geoFronde = new THREE.BoxGeometry(0.13, 0.02, 0.56);
geoFronde.translate(0, 0, 0.28);
const matFronde = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
const VERTS = ['#4f7f2c', '#5a8a34', '#3f6e26', '#62903a'].map((c) => new THREE.Color(c));
const ECRASE = new THREE.Color('#5b6630');

const Fougeres: React.FC<{ zone: [number, number]; z: number; sol: number; betes: ReturnType<typeof positionsTroupeau> }> = ({ zone, z, sol, betes }) => {
  const plants = useMemo(() => {
    const out: { x: number; z: number; a: number; n: number }[] = [];
    let k = 0;
    for (let x = zone[0]; x <= zone[1]; x += 0.95)
      for (let dz = -3.4; dz <= 3.4; dz += 0.95) {
        k++;
        if (h1(k, 77) < 0.25) continue;
        out.push({ x: x + (h1(k, 1) - 0.5) * 0.7, z: z + dz + (h1(k, 2) - 0.5) * 0.7, a: h1(k, 3) * Math.PI * 2, n: 5 + Math.floor(h1(k, 4) * 3) });
      }
    return out;
  }, [zone[0], zone[1], z]);
  const total = plants.reduce((s, p) => s + p.n, 0);
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geoFronde, matFronde, total);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }, [total]);
  useLayoutEffect(() => {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
    const col = new THREE.Color();
    let idx = 0;
    plants.forEach((p, pi) => {
      let ec = 0;
      for (const b of betes) {
        if (Math.abs(p.z - b.z) > 1.35 * b.taille) continue;
        const avant = b.x + 2.4 * b.taille;
        ec = Math.max(ec, clamp01((avant - p.x) / 0.9));
      }
      for (let i = 0; i < p.n; i++) {
        const elev = (48 + h1(i, pi) * 18) * (1 - ec) + (5 + i * 1.3) * ec;
        e.set(-elev * RAD, p.a + (i / p.n) * Math.PI * 2 + ec * 0.3, 0, 'YXZ');
        q.setFromEuler(e);
        pos.set(p.x, sol + 0.03 + i * 0.004, p.z);
        s.set(1, 1, 1 - ec * 0.12);
        M.compose(pos, q, s);
        mesh.setMatrixAt(idx, M);
        col.copy(VERTS[(pi + i) % 4]).lerp(ECRASE, ec * 0.85);
        mesh.setColorAt(idx, col);
        idx++;
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return <primitive object={mesh} />;
};

export const Troupeau: React.FC<TroupeauProps> = (p) => {
  const { f, z = 14, sol = 0, graine = 'troupeau', poussiere = true, fougeres = [-25, 25] } = p;
  const betes = positionsTroupeau(p);
  return (
    <group>
      {betes.map((b, i) => (
        <Triceratops key={i} f={f} at={[b.x, sol, b.z]} yaw={90} action="marche" avance={b.avance + i * 0.7} taille={b.taille} variante={b.variante} graine={`${graine}${i}`} />
      ))}
      {poussiere ? betes.map((b, i) => <Poussiere key={'p' + i} b={{ ...b, avance: b.avance + i * 0.7 }} i={i} sol={sol} />) : null}
      {fougeres ? <Fougeres zone={fougeres} z={z} sol={sol} betes={betes} /> : null}
    </group>
  );
};
