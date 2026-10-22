import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import { texTexte, matTexte } from '../../mccurdy/decors/foire/commun';
import { memoTex } from '../../parachute/objets/outils';
import { pixelTexture } from '../../kit/textures';
import { Facade, Ouverture, PIERRE_CLAIRE, SpecFacade } from './immeubles/Facade';
import { DessousLevage, rangeesParDefaut } from './immeubles/Dessous';
import { Boite, boites, cubeUnite, fonce, h, mat, matiereBoites, Mur, texMur, texPlanches } from './immeubles/outils';

export { LOOK_MATIN_DORE } from './immeubles/look';

// ÎLOT DE LAKE STREET (1860) : six boutiques mitoyennes de 8 m, façades de x = −24 à 24 sur z = 0, profondeur 12,
// 4 ou 5 étages de 3,2 m. Tout l'îlot monte d'un bloc de `levee` (0 → 1,42) ; devant chaque porte, un escalier de
// planches provisoire (palier + marches le long de +X) qui s'allonge avec la montée.

export const ILOT = { x0: -24, x1: 24, z1: -12, sol: 0.4, etage: 3.2, largeur: 8, leveeMax: 1.42, trottoir: 0.25 } as const;
const PORTE_X = 4.35, PORTE_W = 1.2;

type Def = { nom: string | null; picto?: 'botte' | 'horloge'; etages: number; mur: Mur; auvent: [string, string] | null; devanture: string; corniche: string; encre: string; volet?: string };
const brique = (palette: string[], graine: number, mortier = '#b3a690'): Mur => ({ genre: 'brique', palette, mortier, graine, suie: 0.5 });
const DEFS: Def[] = [
  { nom: 'CHAPEAUX', etages: 4, mur: brique(['#80392b', '#8b4232', '#743326', '#944c38', '#7e3e30'], 61), auvent: ['#b5302c', '#efe6d2'], devanture: '#2f4a3a', corniche: '#2e3e34', encre: '#f2d27a' },
  { nom: null, picto: 'botte', etages: 5, mur: { genre: 'peinte', palette: ['#8e3c2a', '#9a4632'], mortier: '#b3a690', peinture: '#d8c79c', graine: 63, suie: 0.6 }, auvent: ['#34558a', '#e8e0cc'], devanture: '#5a2a20', corniche: '#6a4a30', encre: '#f2e6c8', volet: '#2f4a5e' },
  { nom: 'ÉPICERIE', etages: 4, mur: brique(['#96563c', '#9e5e42', '#8a4c36', '#a66646', '#93543c'], 65), auvent: ['#3d6a38', '#efe6d2'], devanture: '#6a4626', corniche: '#d6cbb2', encre: '#fff0c8' },
  { nom: 'IMPRIMERIE', etages: 5, mur: brique(['#6e3428', '#7a3a2c', '#643024', '#82422e', '#5e2c22'], 67, '#a99c86'), auvent: ['#7a5a26', '#e8dcc0'], devanture: '#1f2c3c', corniche: '#2a2a30', encre: '#f2f0e6', volet: '#5a2a24' },
  { nom: null, picto: 'horloge', etages: 4, mur: { genre: 'peinte', palette: ['#8e3c2a', '#9a4632'], mortier: '#b3a690', peinture: '#8f9e8a', graine: 69, suie: 0.6 }, auvent: ['#8a2a48', '#efe6d2'], devanture: '#3a3634', corniche: '#e2d8c2', encre: '#f2e6c8' },
  { nom: 'BANQUE', etages: 5, mur: { genre: 'pierre', palette: ['#c9c0ae', '#bfb6a2', '#d2c9b7', '#b8af9c'], mortier: '#e0d8c8', graine: 71, suie: 0.45 }, auvent: null, devanture: '#b8af9c', corniche: '#cfc6b2', encre: '#2a2620' },
];
const HFEN = [0, 2.0, 1.8, 1.6, 1.5];

function specs(d: Def, i: number): { haut: SpecFacade; bas: SpecFacade } {
  const n = d.etages;
  const yToit = ILOT.sol + ILOT.etage * n;
  const ouv: Ouverture[] = [];
  const banque = d.mur.genre === 'pierre';
  const cols = banque ? [1.6, 4.0, 6.4] : [1.5, 4.0, 6.5];
  for (let k = 1; k < n; k++) {
    cols.forEach((x, c) => {
      const r = h(k * 7 + c, i, 911), r2 = h(c, k * 3 + i, 912);
      const vitre = r < 0.18 ? 'allumee' : r < 0.5 ? 'rideau' : r < 0.62 ? 'store' : 'sombre';
      ouv.push({ x, y: ILOT.etage * k - 2.6, w: banque ? 1.25 : 1.1, h: HFEN[Math.min(4, k)] + (banque && k === 1 ? 0.3 : 0), vitre, lueur: vitre === 'allumee' ? 0.85 : 0, linteau: k === n - 1 && !banque ? 'arc' : 'pierre', volets: d.volet ? (r2 < 0.55 ? 'ouverts' : r2 < 0.62 ? 'fermes' : undefined) : undefined });
    });
  }
  const pierre = banque ? ['#ddd5c4', '#d4ccba', '#e4dccc'] : PIERRE_CLAIRE;
  const haut: SpecFacade = { cle: `ilot-${i}-haut`, l: 8, h: yToit - 0.5 - 3.6, mur: d.mur, ouvertures: ouv, pierre, volet: d.volet, bandeaux: banque ? [{ y: 0.05, h: 0.2, saillie: 0.12 }] : [] };
  const bas: SpecFacade = {
    cle: `ilot-${i}-bas`,
    l: 8,
    h: 3.2,
    mur: d.mur,
    pierre,
    ouvertures: [
      { x: 2.0, y: 0.5, w: 2.9, h: 2.1, genre: 'vitrine', motif: i, lueur: 0.55, prof: 0.18, linteau: 'aucun', appui: false },
      { x: PORTE_X, y: 0, w: PORTE_W, h: 2.55, genre: 'porte', prof: 0.35, linteau: 'aucun' },
      { x: 6.3, y: 0.5, w: 2.0, h: 2.1, genre: 'vitrine', motif: i + 3, lueur: 0.55, prof: 0.18, linteau: 'aucun', appui: false },
    ],
  };
  return { haut, bas };
}

/** Devanture, socle, corniche, corps : pièces fixes d'une boutique (repère de la boutique, x de 0 à 8). */
function pieces(d: Def, i: number): THREE.BufferGeometry {
  const t: Boite[] = [];
  const n = d.etages, yToit = ILOT.sol + ILOT.etage * n;
  const dv = d.devanture;
  const banque = d.mur.genre === 'pierre';
  // socle (coupé à la porte)
  t.push({ a: [0, 0, -0.5], b: [PORTE_X - PORTE_W / 2, ILOT.sol + 0.02, 0.08], c: '#9a9184' });
  t.push({ a: [PORTE_X + PORTE_W / 2, 0, -0.5], b: [8, ILOT.sol + 0.02, 0.08], c: '#928a7c' });
  t.push({ a: [PORTE_X - PORTE_W / 2, 0, -0.4], b: [PORTE_X + PORTE_W / 2, ILOT.sol, 0.06], c: '#a8a090' });
  t.push({ a: [0, 0, -12], b: [8, ILOT.sol + 0.02, -0.5], c: '#8a8274' });
  // allèges sous les vitrines, pilastres, bandeau d'enseigne et sa moulure
  t.push({ a: [0.5, ILOT.sol, -0.02], b: [3.5, 0.9, 0.07], c: fonce(dv, 0.9) });
  t.push({ a: [5.25, ILOT.sol, -0.02], b: [7.35, 0.9, 0.07], c: fonce(dv, 0.9) });
  for (const [a, b] of [[0, 0.5], [3.5, PORTE_X - PORTE_W / 2], [PORTE_X + PORTE_W / 2, 5.25], [7.35, 8]] as const) t.push({ a: [a, ILOT.sol, -0.02], b: [b, 3.0, banque ? 0.2 : 0.12], c: dv });
  t.push({ a: [0, 3.0, -0.02], b: [8, 3.55, 0.14], c: banque ? '#d8d0be' : dv });
  t.push({ a: [-0.02, 3.55, -0.02], b: [8.02, 3.68, 0.26], c: banque ? '#e0d8c8' : fonce(dv, 1.25) });
  // frise, consoles, corniche, parapet
  const yF = yToit - 0.5;
  t.push({ a: [0, yF, -0.02], b: [8, yToit, 0.06], c: fonce(d.corniche, 0.9) });
  for (let x = 0.4; x < 8; x += 0.8) t.push({ a: [x - 0.08, yF + 0.08, 0.06], b: [x + 0.08, yToit, 0.42], c: d.corniche, lum: 0.92 });
  t.push({ a: [-0.01, yToit, -12], b: [8.01, yToit + 0.3, 0.55], c: d.corniche });
  t.push({ a: [-0.01, yToit + 0.3, -12], b: [8.01, yToit + 0.4, 0.63], c: fonce(d.corniche, 1.15) });
  if (i % 2 === 0) t.push({ a: [3.2, yToit + 0.4, 0.0], b: [4.8, yToit + 0.95, 0.35], c: d.corniche }); // petit fronton
  // corps (toit, fond), cheminée
  t.push({ a: [0.01, ILOT.sol, -12], b: [7.99, yToit, -11.75], c: '#7a3a2a' });
  t.push({ a: [0.01, yToit - 0.3, -11.9], b: [7.99, yToit + 0.32, 0], c: '#3a3634' });
  const cx = 1.5 + 5 * h(i, 1, 913);
  t.push({ a: [cx - 0.45, yToit + 0.3, -6.4], b: [cx + 0.45, yToit + 2.2, -5.8], c: fonce('#8a3a28', 0.9) });
  t.push({ a: [cx - 0.55, yToit + 2.2, -6.5], b: [cx + 0.55, yToit + 2.38, -5.7], c: '#c9bc9f' });
  // chaînes d'angle de la banque
  if (banque) for (const x of [0, 7.6]) for (let y = 3.68; y < yF; y += 0.5) t.push({ a: [x, y, -0.02], b: [x + 0.4, y + 0.48, 0.07], c: h(y * 10, x, 914) > 0.5 ? '#ddd5c4' : '#d0c8b6' });
  return boites(t);
}

/** Texture rayée d'un auvent (et sa bavette festonnée en bas : v < 0,2). */
const texAuvent = (a: string, b: string) =>
  memoTex(`chiauvent:${a}:${b}`, () =>
    pixelTexture(64, 20, (x, y) => {
      const yb = 19 - y;
      const c = Math.floor(x / 4) % 2 ? a : b;
      if (yb < 4) return (x % 8 < 4 ? yb < 1 : yb < 3) ? null : c; // festons
      const k = 1 - (yb < 6 ? 0.12 : 0) - 0.05 * h(x, yb, 915);
      return fonce(c, k);
    }),
  );
const matAuvent = new Map<string, THREE.MeshStandardMaterial>();
function mAuvent(a: string, b: string) {
  const cle = a + b;
  let m = matAuvent.get(cle);
  if (!m) matAuvent.set(cle, (m = new THREE.MeshStandardMaterial({ map: texAuvent(a, b), roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5 })));
  return m;
}
const plan = new THREE.PlaneGeometry(1, 1);

/** Corps latéral visible (pignons des extrémités et des boutiques plus hautes) : brique unie texturée. */
let mPignon: THREE.MeshStandardMaterial | null = null;
const matPignon = () => (mPignon ??= new THREE.MeshStandardMaterial({ map: texMur('ilot-pignon', 12, 16.4, brique(['#86402e', '#7c3826', '#92462f'], 73)), roughness: 0.95 }));

export type PropsIlot = {
  f: number;
  /** montée de l'îlot, 0 → 1,42 (m) */
  levee: number;
  /** boutiques ouvertes : portes ouvertes, vitrines allumées */
  boutiques?: boolean;
  /** fente et vérins visibles dessous */
  tranchee?: boolean;
};

export const IlotLakeStreet: React.FC<PropsIlot> = ({ f, levee, boutiques = true, tranchee = true }) => {
  const L = Math.max(0, Math.min(ILOT.leveeMax + 0.4, levee));
  const data = useMemo(
    () =>
      DEFS.map((d, i) => {
        const s = specs(d, i);
        return { d, i, ...s, geo: pieces(d, i), x0: ILOT.x0 + ILOT.largeur * i, txt: d.nom ? texTexte(d.nom, { fond: null, encre: d.encre, contour: fonce(d.devanture, 0.5), marge: 1 }) : null };
      }),
    [],
  );
  return (
    <group>
      {tranchee ? <DessousLevage x0={ILOT.x0} x1={ILOT.x1} z0={0} z1={ILOT.z1} levee={L} /> : null}
      <group position={[0, L, 0]}>
        {data.map(({ d, i, haut, bas, geo, x0, txt }) => {
          const yToit = ILOT.sol + ILOT.etage * d.etages;
          return (
            <group key={i} position={[x0, 0, 0]}>
              <Facade spec={bas} position={[0, ILOT.sol, 0]} />
              <Facade spec={haut} position={[0, 3.6, 0]} />
              <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
              {/* pignons : à chaque bout et là où la voisine est plus basse */}
              {[-1, 1].map((s) => {
                const voisin = DEFS[i + s];
                const bas0 = voisin ? ILOT.sol + ILOT.etage * voisin.etages : 0;
                if (bas0 >= yToit) return null;
                return <mesh key={s} geometry={plan} material={matPignon()} position={[s < 0 ? 0 : 8, (bas0 + yToit) / 2, -6]} rotation={[0, s * (Math.PI / 2), 0]} scale={[12, yToit - bas0, 1]} castShadow receiveShadow />;
              })}
              {/* enseigne peinte */}
              {txt ? <mesh geometry={plan} material={matTexte(txt.t, 0.12)} position={[4, 3.275, d.mur.genre === 'pierre' ? 0.144 : 0.145]} scale={[Math.min(7.2, 0.5 * txt.ratio), Math.min(7.2, 0.5 * txt.ratio) / txt.ratio, 1]} /> : null}
              {/* auvent */}
              {d.auvent ? (
                <group position={[4, 2.98, 0.02]} rotation={[-1.25, 0, 0]}>
                  <mesh geometry={plan} material={mAuvent(d.auvent[0], d.auvent[1])} position={[0, -0.85, 0]} scale={[7.7, 1.7, 1]} castShadow receiveShadow />
                </group>
              ) : null}
              {d.auvent ? <mesh geometry={plan} material={mAuvent(d.auvent[0], d.auvent[1])} position={[4, 2.38, 1.62]} scale={[7.7, 0.28, 1]} castShadow /> : null}
              {/* bras des auvents */}
              {d.auvent ? [0.3, 7.7].map((x) => <mesh key={x} geometry={cubeUnite()} material={mat('#2a2826', { metal: 0.4 })} position={[x, 2.68, 0.82]} rotation={[-0.42, 0, 0]} scale={[0.04, 0.04, 1.75]} />) : null}
              {/* porte (un battant, ouvert quand la boutique l'est) et boutique éclairée derrière */}
              <group position={[PORTE_X - PORTE_W / 2 + 0.01, ILOT.sol, -0.35]} rotation={[0, boutiques ? 1.15 : 0, 0]}>
                <mesh geometry={cubeUnite()} material={mat(fonce(d.devanture, 0.8))} position={[PORTE_W / 2 - 0.01, 1.2, 0]} scale={[PORTE_W - 0.03, 2.4, 0.06]} castShadow />
                <mesh geometry={cubeUnite()} material={mat('#ffd38a', { lueur: boutiques ? 0.6 : 0.05 })} position={[PORTE_W / 2 - 0.01, 1.75, 0.035]} scale={[PORTE_W - 0.35, 0.9, 0.01]} />
              </group>
              <mesh geometry={cubeUnite()} material={matInterieur(boutiques)} position={[PORTE_X, ILOT.sol + 1.5, -2.4]} scale={[3.2, 3.0, 4.0]} />
              {d.picto === 'botte' ? <Botte f={f} /> : null}
              {d.picto === 'horloge' ? <Horloge f={f} /> : null}
            </group>
          );
        })}
      </group>
      {/* escaliers de planches provisoires (repère monde, ils ne montent pas) */}
      {data.map(({ i, x0 }) => (
        <EscalierPlanches key={'e' + i} xPorte={x0 + PORTE_X} levee={L} />
      ))}
    </group>
  );
};

const mInt = new Map<boolean, THREE.MeshStandardMaterial>();
function matInterieur(ouvert: boolean) {
  let m = mInt.get(ouvert);
  if (!m) mInt.set(ouvert, (m = new THREE.MeshStandardMaterial({ color: '#9a6a40', emissive: new THREE.Color('#ffb060'), emissiveIntensity: ouvert ? 0.5 : 0.05, roughness: 1, side: THREE.BackSide })));
  return m;
}

/** Géométrie des escaliers de planches pour une montée donnée (repère monde). */
export function escalierPlanches(levee: number) {
  const R = ILOT.sol - ILOT.trottoir + levee; // du trottoir au seuil
  const n = Math.max(1, Math.round(R / 0.19));
  return { R, n, giron: 0.3, palier: { largeur: 1.5, profondeur: 1.0 }, hauteur: R / n };
}

const EscalierPlanches: React.FC<{ xPorte: number; levee: number }> = ({ xPorte, levee }) => {
  const { R, n, giron, palier } = escalierPlanches(levee);
  const yS = ILOT.sol + levee; // seuil
  const mb = mat('#7d5f42', { map: texPlanches(), rugosite: 0.95 });
  const els: React.ReactNode[] = [];
  const P = (k: string, c: V3, s: V3, rot: V3 = [0, 0, 0]) => els.push(<mesh key={k} geometry={cubeUnite()} material={mb} position={c} scale={s} rotation={rot} castShadow receiveShadow />);
  const xa = xPorte - palier.largeur / 2, xb = xPorte + palier.largeur / 2;
  // palier de planches devant la porte, sur poteaux
  for (let j = 0; j < 5; j++) P('p' + j, [xPorte, yS - 0.03, 0.1 + j * 0.2 + 0.1], [palier.largeur, 0.05, 0.19], [0, 0, (h(j, n, 921) - 0.5) * 0.02]);
  for (const [x, z] of [[xa + 0.06, 0.12], [xb - 0.06, 0.12], [xa + 0.06, 1.05], [xb - 0.06, 1.05]] as const) P(`pt${x}${z}`, [x, (ILOT.trottoir + yS - 0.05) / 2, z], [0.1, yS - 0.05 - ILOT.trottoir, 0.1]);
  // marches le long de +X, du palier au trottoir
  for (let j = 1; j < n; j++) {
    const y = ILOT.trottoir + (R * (n - j)) / n;
    const x = xb + giron * (j - 0.5);
    P('m' + j, [x, y - 0.025, 0.58], [giron - 0.02, 0.05, 0.86], [0, (h(j, 3, 922) - 0.5) * 0.04, 0]);
  }
  // limons (planches en biais) et main courante
  if (n > 1) {
    const lx = giron * (n - 1), dy = R - R / n;
    const ang = Math.atan2(dy, lx), lon = Math.hypot(lx, dy) + 0.3;
    for (const z of [0.16, 1.0]) P('l' + z, [xb + lx / 2, ILOT.trottoir + R / n / 2 + dy / 2 - 0.06, z], [lon, 0.18, 0.05], [0, 0, -ang]);
    P('mc', [xb + lx / 2, ILOT.trottoir + R / n + dy / 2 + 0.9, 1.0], [lon, 0.06, 0.06], [0, 0, -ang]);
    P('mc0', [xb + 0.02, yS + 0.45, 1.0], [0.07, 0.95, 0.07]);
    P('mc1', [xb + lx, ILOT.trottoir + R / n + 0.45, 1.0], [0.07, 0.95, 0.07]);
  }
  return <group>{els}</group>;
};

/** Enseigne en drapeau du cordonnier : une grosse botte noire pendue à une potence. */
const Botte: React.FC<{ f: number }> = ({ f }) => {
  const a = 0.06 * Math.sin(f * 0.11);
  return (
    <group position={[0.9, 4.6, 0.05]}>
      <mesh geometry={cubeUnite()} material={mat('#26221e', { metal: 0.4 })} position={[0, 0.5, 0.55]} scale={[0.05, 0.05, 1.1]} />
      <mesh geometry={cubeUnite()} material={mat('#26221e', { metal: 0.4 })} position={[0, 0.25, 0.3]} rotation={[0.8, 0, 0]} scale={[0.04, 0.04, 0.7]} />
      <group position={[0, 0.48, 0.95]} rotation={[a, 0, 0]}>
        <mesh geometry={cubeUnite()} material={mat('#1a1716', { rugosite: 0.4 })} position={[0, -0.55, 0]} scale={[0.12, 0.7, 0.3]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#1a1716', { rugosite: 0.4 })} position={[0, -0.95, 0.14]} scale={[0.13, 0.18, 0.55]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#c9a24a', { metal: 0.6, rugosite: 0.35 })} position={[0, -0.24, 0]} scale={[0.14, 0.06, 0.32]} />
      </group>
    </group>
  );
};

const texCadran = () =>
  memoTex('chicadran', () =>
    pixelTexture(16, 16, (x, y) => {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 7.6) return null;
      if (d > 6.6) return '#c9a24a';
      if (d > 5.6 && (Math.round(Math.atan2(y - 7.5, x - 7.5) / (Math.PI / 6)) * (Math.PI / 6) - Math.atan2(y - 7.5, x - 7.5)) ** 2 < 0.01) return '#2a2620';
      if ((x === 7 || x === 8) && y >= 3 && y <= 8) return '#1a1816';
      if ((y === 7 || y === 8) && x >= 7 && x <= 11) return '#1a1816';
      return '#f2ecdc';
    }),
  );
/** Enseigne en drapeau de l'horloger : une pendule ronde à deux faces. */
const Horloge: React.FC<{ f: number }> = ({ f }) => (
  <group position={[0.9, 4.7, 0.05]}>
    <mesh geometry={cubeUnite()} material={mat('#26221e', { metal: 0.4 })} position={[0, 0.55, 0.5]} scale={[0.05, 0.05, 1.0]} />
    <group position={[0, 0.05, 0.85 + 0.01 * Math.sin(f * 0.1)]} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={cubeUnite()} material={mat('#2a2826', { metal: 0.5 })} scale={[0.86, 0.86, 0.1]} castShadow />
      <mesh geometry={plan} material={matCadran()} position={[0, 0, 0.052]} scale={[0.8, 0.8, 1]} />
      <mesh geometry={plan} material={matCadran()} position={[0, 0, -0.052]} rotation={[0, Math.PI, 0]} scale={[0.8, 0.8, 1]} />
    </group>
  </group>
);
let mCad: THREE.MeshStandardMaterial | null = null;
const matCadran = () => (mCad ??= new THREE.MeshStandardMaterial({ map: texCadran(), alphaTest: 0.5, roughness: 0.6 }));

// ——— repères ———
const cam = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov });
export const REPERES_ILOT = {
  facade: { x0: ILOT.x0, x1: ILOT.x1, z: 0, fond: ILOT.z1 },
  leveeMax: ILOT.leveeMax,
  seuil: (levee: number) => ILOT.sol + levee,
  boutiques: DEFS.map((d, i) => ({ nom: d.nom ?? d.picto!, x0: ILOT.x0 + 8 * i, x1: ILOT.x0 + 8 * (i + 1), etages: d.etages })),
  /** seuil de chaque porte (centre, dans le plan de la façade) */
  portes: (levee: number): V3[] => DEFS.map((_, i) => [ILOT.x0 + 8 * i + PORTE_X, ILOT.sol + levee, 0]),
  /** escaliers de planches : palier (centre du dessus), marches (centre du dessus, de haut en bas), pied sur le trottoir */
  escaliers: (levee: number) => {
    const { R, n, giron, palier } = escalierPlanches(levee);
    return DEFS.map((_, i) => {
      const xp = ILOT.x0 + 8 * i + PORTE_X, xb = xp + palier.largeur / 2;
      return {
        palier: [xp, ILOT.sol + levee, 0.6] as V3,
        marches: Array.from({ length: n - 1 }, (_, j) => [xb + giron * (j + 0.5), ILOT.trottoir + (R * (n - j - 1)) / n, 0.58] as V3),
        pied: [xb + giron * (n - 1) + 0.35, ILOT.trottoir, 0.58] as V3,
        hauteurMarche: R / n,
      };
    });
  },
  verins: rangeesParDefaut(ILOT.x0, ILOT.x1, 0, ILOT.z1),
  ombres: { shadowSize: 40, shadowCenter: [0, 6, -4] as V3 },
  cameras: {
    /** enfilade de la rue : trois boutiques bien lisibles, la fente dessous, les escaliers de planches */
    s09: cam([12, 2.2, 12.5], [-6, 2.9, -1], 50),
    /** plus large, en légère plongée */
    s09Large: cam([8, 6.5, 26], [-2, 6, -2], 50),
  },
};
