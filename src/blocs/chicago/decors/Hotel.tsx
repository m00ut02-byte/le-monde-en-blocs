import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import { texTexte, matTexte } from '../../mccurdy/decors/foire/commun';
import { Segment } from '../../parachute/objets/outils';
import { texGrain } from '../../wombat/objets/outils';
import { Facade, Ouverture, PIERRE_CLAIRE, SpecFacade } from './immeubles/Facade';
import { DessousLevage, rangeesParDefaut } from './immeubles/Dessous';
import { Boite, boites, cubeUnite, fonce, h, mat, matiereBoites, matPure, matVitre, Mur, texMur, texPapierPeint, texPlanches, texSolives } from './immeubles/outils';
import { memoTex } from '../../parachute/objets/outils';
import { pixelTexture } from '../../kit/textures';

export { LOOK_MATIN_DORE } from './immeubles/look';

// HÔTEL TREMONT (Chicago, 1861) : 6 étages de brique, façade de x = −10 à 10 sur z = 0, fond à z = −16.
// Tout l'immeuble est UN groupe qui monte de `levee` (0 → 1,8) ; dessous, la fente avec poutres, vérins, cales et
// jour qui passe. L'escalier de l'entrée (5 marches, 1,8 de long au sol) se raidit avec `levee`.

export const HOTEL = { x0: -10, x1: 10, z1: -16, sol: 0.5, etage: 3.4, etages: 6, hautMur: 20.2, leveeMax: 1.8 } as const;
const ETAGES = [0.5, 3.9, 7.3, 10.7, 14.1, 17.5];
const COLS = [-7.65, -5.1, -2.55, 0, 2.55, 5.1, 7.65];
const HAUT_FEN = [0, 2.2, 2.0, 1.9, 1.8, 1.5];
const ESC = { largeur: 2.5, longueur: 1.8, marches: 5, trottoir: 0.25 } as const;
const CLIENT_X = -5.1;

const BRIQUE: Mur = { genre: 'brique', palette: ['#7c3a2b', '#874230', '#703126', '#904a36', '#7a3e2e', '#82392b', '#965240'], mortier: '#b5a892', graine: 41, suie: 0.7 };
const SOCLE = ['#a0978a', '#958c7e', '#aaa294', '#8e8576'];
const VOLET = '#3d5a3a';

/** Ouvertures d'une face (repère du mur : x depuis le bord gauche, y depuis le haut du socle). */
function ouverturesFace(cols: number[], x0: number, face: 'avant' | 'cote', graine: number): Ouverture[] {
  const out: Ouverture[] = [];
  for (let k = 1; k < 6; k++) {
    cols.forEach((cx, c) => {
      const client = face === 'avant' && k === 1 && cx === CLIENT_X;
      const r = h(k, c, graine), r2 = h(c, k, graine + 1);
      const vitre = r < 0.16 ? 'allumee' : r < 0.46 ? 'rideau' : r < 0.6 ? 'store' : 'sombre';
      out.push({
        x: cx - x0,
        y: ETAGES[k] + 0.5 - HOTEL.sol,
        w: k === 5 ? 1.1 : 1.2,
        h: HAUT_FEN[k],
        genre: client ? 'vide' : 'fenetre',
        vitre,
        lueur: vitre === 'allumee' ? 0.9 : 0,
        linteau: k >= 4 ? 'arc' : 'pierre',
        volets: client ? 'ouverts' : r2 < 0.5 ? 'ouverts' : r2 < 0.58 ? 'fermes' : undefined,
      });
    });
  }
  return out;
}

const SPEC_AVANT: SpecFacade = {
  cle: 'tremont-avant',
  l: 20,
  h: HOTEL.hautMur - HOTEL.sol,
  mur: BRIQUE,
  volet: VOLET,
  ouvertures: [
    { x: 10, y: 0, w: 2.0, h: 2.7, genre: 'porte', prof: 0.5, linteau: 'aucun' },
    ...[-8.2, -6.0, -3.6, 3.6, 6.0, 8.2].map((x, i): Ouverture => ({ x: x + 10, y: 0.45, w: 1.6, h: 2.0, genre: 'fenetre', vitre: i % 3 === 1 ? 'rideau' : 'allumee', lueur: 0.75, appui: true, prof: 0.28 })),
    ...ouverturesFace(COLS, -10, 'avant', 811),
  ],
  bandeaux: [
    { y: 3.36 - HOTEL.sol, h: 0.16, saillie: 0.16 },
    { y: 10.58 - HOTEL.sol, h: 0.12, saillie: 0.07 },
    { y: 17.38 - HOTEL.sol, h: 0.12, saillie: 0.07 },
  ],
};
const COLS_COTE = [2.6, 6.2, 9.8, 13.4];
const SPEC_EST: SpecFacade = { cle: 'tremont-est', l: 16, h: HOTEL.hautMur - HOTEL.sol, mur: { ...BRIQUE, graine: 43 }, volet: VOLET, ouvertures: ouverturesFace(COLS_COTE, 0, 'cote', 823), bandeaux: SPEC_AVANT.bandeaux };
const SPEC_OUEST: SpecFacade = { cle: 'tremont-ouest', l: 16, h: HOTEL.hautMur - HOTEL.sol, mur: { ...BRIQUE, graine: 47 }, volet: VOLET, ouvertures: ouverturesFace(COLS_COTE, 0, 'cote', 829), bandeaux: SPEC_AVANT.bandeaux };

/** Pierres de l'immeuble qui ne bougent jamais entre elles : socle, chaînes d'angle, frise, consoles, corniche. */
function pierres(): THREE.BufferGeometry {
  const t: Boite[] = [];
  const P = PIERRE_CLAIRE;
  const pi = (a: number, b: number) => P[Math.floor(h(a, b, 851) * P.length)];
  // socle de pierre (0 → 0,52), en blocs, coupé à la porte
  const so = (a: number, b: number) => SOCLE[Math.floor(h(a, b, 852) * SOCLE.length)];
  for (let x = -10.08, i = 0; x < 10.08 - 1e-6; i++) {
    const x1 = Math.min(10.08, x + 1.1 + 0.3 * h(i, 0, 853));
    const a0 = Math.max(x, -10.08), b0 = x1;
    if (b0 <= -1.0 || a0 >= 1.0) t.push({ a: [a0, 0, -0.6], b: [b0 - 0.01, 0.52, 0.1], c: so(i, 1) });
    else {
      if (a0 < -1.0) t.push({ a: [a0, 0, -0.6], b: [-1.0, 0.52, 0.1], c: so(i, 1) });
      if (b0 > 1.0) t.push({ a: [1.0, 0, -0.6], b: [b0 - 0.01, 0.52, 0.1], c: so(i, 2) });
    }
    x = x1;
  }
  for (const s of [-1, 1]) for (let z = -0.6, i = 0; z > -16.08 + 1e-6; i++) {
    const z1 = Math.max(-16.08, z - 1.2 - 0.3 * h(i, s, 854));
    t.push({ a: [s < 0 ? -10.08 : 9.4, 0, z1 + 0.01], b: [s < 0 ? -9.4 : 10.08, 0.52, z], c: so(i, 3 + s) });
    z = z1;
  }
  t.push({ a: [-9.4, 0, -16.08], b: [9.4, 0.52, -15.4], c: SOCLE[0] });
  // chaînes d'angle en harpe (long / court, alternés d'une face à l'autre)
  for (const s of [-1, 1]) {
    for (let y = HOTEL.sol, k = 0; y < HOTEL.hautMur - 0.2; y += 0.34, k++) {
      const lf = k % 2 ? 0.42 : 0.72, lc = k % 2 ? 0.72 : 0.42;
      t.push({ a: [s < 0 ? -10.04 : 10 - lf, y, -lc], b: [s < 0 ? -10 + lf : 10.04, y + 0.32, 0.04], c: pi(k, s + 5) });
    }
  }
  // frise et consoles sous la corniche (trois faces)
  const yF = HOTEL.hautMur, yC = 20.9;
  t.push({ a: [-10.05, yF, -16], b: [10.05, yC, 0.05], c: pi(1, 9) });
  for (let x = -9.55; x <= 9.56; x += 0.955) t.push({ a: [x - 0.1, yF + 0.12, 0.05], b: [x + 0.1, yC, 0.5], c: pi(Math.round(x * 10), 10), lum: 0.95 });
  for (const s of [-1, 1]) for (let z = -0.5; z > -15.6; z -= 1.0) t.push({ a: [s < 0 ? -10.5 : 10.05, yF + 0.12, z - 0.1], b: [s < 0 ? -10.05 : 10.5, yC, z + 0.1], c: pi(Math.round(z * 10), 11 + s), lum: 0.95 });
  // corniche, larmier, parapet
  t.push({ a: [-10.7, yC, -16.4], b: [10.7, 21.3, 0.65], c: '#d2c6ac' });
  t.push({ a: [-10.82, 21.3, -16.5], b: [10.82, 21.44, 0.77], c: '#e1d7c2' });
  t.push({ a: [-10.4, 21.44, -16.1], b: [10.4, 21.62, 0.3], c: '#9a8e78' });
  // encadrement de la porte : pilastres, entablement, petit fronton
  for (const s of [-1, 1]) t.push({ a: [s < 0 ? -1.4 : 1.0, 0.52, -0.02], b: [s < 0 ? -1.0 : 1.4, 3.2, 0.14], c: pi(s, 20) });
  t.push({ a: [-1.55, 3.2, -0.02], b: [1.55, 3.36, 0.2], c: pi(2, 21) });
  // seuil de la porte, dalle du vestibule
  t.push({ a: [-1.0, 0.0, -0.52], b: [1.0, 0.5, 0.1], c: '#b8af9e' });
  // descentes d'eau (fonte peinte), crapaudines, colliers
  for (const s of [-1, 1]) {
    const x = s * 9.2;
    t.push({ a: [x - 0.06, 0.55, 0.04], b: [x + 0.06, yF - 0.1, 0.16], c: '#454b48' });
    t.push({ a: [x - 0.14, yF - 0.35, 0.02], b: [x + 0.14, yF, 0.24], c: '#3c423f' });
    t.push({ a: [x - 0.08, 0.52, 0.04], b: [x + 0.08, 0.62, 0.32], c: '#3c423f' });
    for (let y = 2; y < yF - 1; y += 2.6) t.push({ a: [x - 0.09, y, 0.02], b: [x + 0.09, y + 0.06, 0.18], c: '#2f3432' });
  }
  return boites(t);
}

/** Corps : mur du fond, toit, cheminées. */
function corps(): THREE.BufferGeometry {
  const t: Boite[] = [];
  t.push({ a: [-9.98, HOTEL.sol, -16], b: [9.98, 20.9, -15.75], c: '#7a3626' });
  t.push({ a: [-10, 20.6, -15.9], b: [10, 21.45, 0], c: '#3a3634' });
  for (const [x, z, k] of [[-6.5, -3, 0], [-1.5, -9, 1], [3.5, -4.5, 2], [7.5, -12, 3]] as const) {
    t.push({ a: [x - 0.55, 21.4, z - 0.35], b: [x + 0.55, 23.8, z + 0.35], c: fonce('#8a3a28', 0.9 + 0.1 * k / 3) });
    t.push({ a: [x - 0.65, 23.8, z - 0.45], b: [x + 0.65, 24.0, z + 0.45], c: '#c9bc9f' });
    t.push({ a: [x - 0.3, 24.0, z - 0.15], b: [x - 0.05, 24.3, z + 0.15], c: '#6a5e50' });
    t.push({ a: [x + 0.05, 24.0, z - 0.15], b: [x + 0.3, 24.3, z + 0.15], c: '#6a5e50' });
  }
  return boites(t);
}

let geoPierres: THREE.BufferGeometry | null = null;
let geoCorps: THREE.BufferGeometry | null = null;

/** Texture de la porte : bois sombre à panneaux, vitre haute éclairée par le hall. */
const texPorte = () =>
  memoTex('chiporte', () =>
    pixelTexture(16, 36, (x, y) => {
      const yb = 35 - y;
      const cadre = x <= 1 || x >= 14 || yb <= 1 || yb >= 34 || yb === 18 || yb === 19;
      if (cadre) return x === 0 ? '#2a170e' : '#4a2a1a';
      if (yb > 19) return x === 7 || x === 8 || yb === 27 ? '#4a2a1a' : (x + yb) % 7 === 0 ? '#ffe2a0' : '#f2b866';
      const pan = x >= 3 && x <= 12 && ((yb >= 3 && yb <= 8) || (yb >= 10 && yb <= 16));
      return pan ? (x === 3 || yb === 16 || yb === 8 ? '#6a3e26' : '#563220') : '#3e2416';
    }),
  );

/** Drapeau de 1861 (rayures et canton étoilé). */
const texDrapeau = () =>
  memoTex('chidrapeau', () =>
    pixelTexture(20, 13, (x, y) => {
      if (x < 9 && y < 7) return (x + y) % 3 === 0 && x > 0 && y > 0 ? '#f2eee6' : '#2a3a7a';
      return y % 2 === 0 ? '#b8282e' : '#f2eee6';
    }),
  );
const segDrapeau = (i: number) =>
  memoTex('chidrapeau' + i, () => {
    const t = texDrapeau().clone();
    t.repeat.set(0.25, 1);
    t.offset.set(i * 0.25, 0);
    t.needsUpdate = true;
    return t;
  });

const plan = new THREE.PlaneGeometry(1, 1);

export type PropsHotel = {
  f: number;
  /** montée de l'immeuble, 0 → 1,8 (m) */
  levee: number;
  /** lampe de la chambre du client, 0 → 1 */
  fenetreAllumee?: number;
  /** fente et vérins visibles dessous (sinon : rien sous l'immeuble) */
  tranchee?: boolean;
  /** ouverture de la porte d'entrée, 0 → 1 */
  porte?: number;
  /** fumée de cheminée */
  fumee?: boolean;
  /** enseigne « TREMONT HOUSE » (false en S01 : elle se mêlait au hook) */
  enseigne?: boolean;
};

export const HotelTremont: React.FC<PropsHotel> = ({ f, levee, fenetreAllumee = 1, tranchee = true, porte = 0, fumee = true, enseigne: avecEnseigne = true }) => {
  const L = Math.max(0, Math.min(HOTEL.leveeMax + 0.4, levee));
  geoPierres ??= pierres();
  geoCorps ??= corps();
  const enseigne = useMemo(() => texTexte('TREMONT HOUSE', { fond: null, encre: '#f4cd62', contour: '#2a1c08', marge: 1 }), []);
  const hT = 0.5, wT = hT * enseigne.ratio;
  const cadreE: Boite[] = useMemo(() => {
    const w = wT / 2 + 0.22;
    return [
      { a: [-w, 3.56, 0], b: [w, 4.3, 0.1], c: '#1f3a2c' },
      { a: [-w - 0.06, 3.52, 0], b: [w + 0.06, 3.58, 0.14], c: '#c99a3a' },
      { a: [-w - 0.06, 4.28, 0], b: [w + 0.06, 4.34, 0.14], c: '#c99a3a' },
      { a: [-w - 0.06, 3.52, 0], b: [-w, 4.34, 0.14], c: '#b88a32' },
      { a: [w, 3.52, 0], b: [w + 0.06, 4.34, 0.14], c: '#b88a32' },
    ];
  }, [wT]);
  const geoEnseigne = useMemo(() => boites(cadreE), [cadreE]);
  const fen = Math.max(0, Math.min(1, fenetreAllumee));
  const pierreMarche = mat('#b3aa98', { map: texGrain(3, 0.16), rugosite: 0.9 });
  const pierreNez = mat('#c4bba9', { map: texGrain(4, 0.12), rugosite: 0.9 });
  const fer = '#26282a';
  const R = ESC.trottoir + L; // hauteur totale de l'escalier
  const rh = R / ESC.marches, prof = ESC.longueur / ESC.marches;
  const ang = porte * 1.35;
  return (
    <group>
      {tranchee ? <DessousLevage x0={HOTEL.x0} x1={HOTEL.x1} z0={0} z1={HOTEL.z1} levee={L} /> : null}
      <group position={[0, L, 0]}>
        <Facade spec={SPEC_AVANT} position={[-10, HOTEL.sol, 0]} />
        <Facade spec={SPEC_EST} position={[10, HOTEL.sol, 0]} lacet={Math.PI / 2} />
        <Facade spec={SPEC_OUEST} position={[-10, HOTEL.sol, -16]} lacet={-Math.PI / 2} />
        <mesh geometry={geoPierres} material={matiereBoites()} castShadow receiveShadow />
        <mesh geometry={geoCorps} material={matiereBoites()} castShadow receiveShadow />
        {/* dessous de l'immeuble : solives (vues par la fente) */}
        <mesh geometry={plan} material={matSolives()} position={[0, 0.02, -8]} rotation={[Math.PI / 2, 0, 0]} scale={[20, 16, 1]} />
        {/* enseigne */}
        {avecEnseigne ? <mesh geometry={geoEnseigne} material={matiereBoites()} castShadow receiveShadow /> : null}
        {avecEnseigne ? <mesh geometry={plan} material={matTexte(enseigne.t, 0.25)} position={[0, 3.93, 0.106]} scale={[wT, hT, 1]} /> : null}
        {/* porte à deux battants, imposte, hall éclairé */}
        <mesh geometry={plan} material={matVitre('imposte', 1)} position={[0, 2.97, -0.49]} scale={[2.0, 0.46, 1]} />
        <mesh geometry={cubeUnite()} material={mat('#3e2416')} position={[0, 2.72, -0.5]} scale={[2.0, 0.06, 0.08]} />
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.99, 0.5, -0.5]} rotation={[0, -s * ang, 0]}>
            <mesh geometry={cubeUnite()} material={mat('#ffffff', { map: texPorte(), rugosite: 0.6 })} position={[-s * 0.49, 1.1, 0]} scale={[0.97, 2.2, 0.06]} castShadow receiveShadow />
            <mesh geometry={cubeUnite()} material={mat('#c9a24a', { metal: 0.7, rugosite: 0.35 })} position={[-s * 0.86, 1.05, 0.05]} scale={[0.05, 0.12, 0.04]} />
          </group>
        ))}
        <mesh geometry={cubeUnite()} material={matHall()} position={[0, 2.05, -2.5]} scale={[3.6, 3.1, 3.9]} />
        {/* chambre du client derrière la fenêtre du 2e étage */}
        <Chambre fen={fen} f={f} />
        {/* lanternes de part et d'autre de la porte */}
        {[-1, 1].map((s) => (
          <group key={'l' + s} position={[s * 1.8, 2.55, 0]}>
            <mesh geometry={cubeUnite()} material={mat(fer)} position={[0, 0.3, 0.12]} scale={[0.05, 0.05, 0.24]} />
            <mesh geometry={cubeUnite()} material={mat(fer)} position={[0, 0.02, 0.26]} scale={[0.24, 0.05, 0.24]} />
            <mesh geometry={cubeUnite()} material={matPure('#ffd896', 1.3 + 0.08 * Math.sin(f * 0.37 + s))} position={[0, 0.2, 0.26]} scale={[0.17, 0.3, 0.17]} />
            <mesh geometry={cubeUnite()} material={mat(fer)} position={[0, 0.4, 0.26]} scale={[0.28, 0.07, 0.28]} />
          </group>
        ))}
        {/* drapeau sur le toit */}
        <mesh geometry={cubeUnite()} material={mat('#d8d0c0')} position={[0, 23.8, -1.5]} scale={[0.08, 4.8, 0.08]} castShadow />
        <Drapeau f={f} />
        {fumee ? <Fumee f={f} at={[-1.5, 24.3, -9]} /> : null}
      </group>
      {/* escalier de l'entrée : longueur au sol fixe, il se raidit */}
      {Array.from({ length: ESC.marches }, (_, i) => {
        const zf = ESC.longueur - prof * i, top = ESC.trottoir + rh * (i + 1);
        return (
          <group key={'m' + i}>
            <mesh geometry={cubeUnite()} material={pierreMarche} position={[0, (0.2 + top) / 2, zf - prof / 2]} scale={[ESC.largeur, top - 0.2, prof]} castShadow receiveShadow />
            <mesh geometry={cubeUnite()} material={pierreNez} position={[0, top - 0.025, zf + 0.012]} scale={[ESC.largeur + 0.04, 0.05, 0.06]} castShadow receiveShadow />
          </group>
        );
      })}
      {[-1, 1].map((s) => {
        const x = s * (ESC.largeur / 2 - 0.08);
        const bas: V3 = [x, ESC.trottoir + rh + 0.9, ESC.longueur - 0.1], haut: V3 = [x, 0.5 + L + 0.9, 0.12];
        return (
          <group key={'r' + s}>
            <Segment a={bas} b={haut} ep={0.05} couleur={fer} />
            <Segment a={[x, ESC.trottoir + rh, ESC.longueur - 0.1]} b={bas} ep={0.06} couleur={fer} />
            <Segment a={[x, 0.5 + L, 0.12]} b={haut} ep={0.06} couleur={fer} />
            {[1, 2, 3].map((k) => {
              const zk = ESC.longueur - prof * (k + 0.5);
              const yk = ESC.trottoir + rh * (k + 1);
              const t = (ESC.longueur - 0.1 - zk) / (ESC.longueur - 0.22);
              return <Segment key={k} a={[x, yk, zk]} b={[x, bas[1] + (haut[1] - bas[1]) * t, zk]} ep={0.025} couleur={fer} />;
            })}
          </group>
        );
      })}
    </group>
  );
};

let mSol: THREE.MeshStandardMaterial | null = null;
function matSolives() {
  if (!mSol) {
    const t = texSolives().clone();
    t.repeat.set(20, 16);
    t.needsUpdate = true;
    mSol = new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide });
  }
  return mSol;
}
let mHall: THREE.MeshStandardMaterial | null = null;
function matHall() {
  mHall ??= new THREE.MeshStandardMaterial({ color: '#b07a48', emissive: new THREE.Color('#ffb060'), emissiveIntensity: 0.55, roughness: 1, side: THREE.BackSide });
  return mHall;
}

/** Chambre du client : papier peint, lambris, plancher, table nappée, théière, chaise, rideaux, lampe à huile. */
const Chambre: React.FC<{ fen: number; f: number }> = ({ fen, f }) => {
  const y0 = ETAGES[1], x = CLIENT_X;
  const murs = useMemo(() => {
    const p = texPapierPeint().clone();
    p.repeat.set(2.6, 3.2);
    p.needsUpdate = true;
    const pl = texPlanches().clone();
    pl.repeat.set(2.6, 3.2);
    pl.needsUpdate = true;
    const m = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.BackSide, ...o });
    return [m({ map: p }), m({ map: p }), m({ color: '#d8ccb0' }), m({ map: pl, color: '#7a4e30' }), new THREE.MeshBasicMaterial({ visible: false }), m({ map: p })];
  }, []);
  for (const m of murs) if (m instanceof THREE.MeshStandardMaterial) {
    m.emissive.set('#ff9a50');
    m.emissiveIntensity = 0.1 * fen;
  }
  const t = y0 + 0.75;
  return (
    <group>
      <mesh geometry={cubeUnite()} material={murs} position={[x, y0 + 1.62, -1.8]} scale={[2.6, 3.24, 3.2]} receiveShadow />
      {/* table nappée */}
      <mesh geometry={cubeUnite()} material={mat('#d6cdbb', { rugosite: 0.95 })} position={[x, t - 0.15, -1.05]} scale={[0.96, 0.3, 0.84]} castShadow receiveShadow />
      <mesh geometry={cubeUnite()} material={mat('#5a3420')} position={[x, y0 + 0.3, -1.05]} scale={[0.14, 0.6, 0.14]} />
      {/* théière et sucrier */}
      <mesh geometry={cubeUnite()} material={mat('#f2f0ea', { rugosite: 0.3 })} position={[x + 0.25, t + 0.07, -0.9]} scale={[0.16, 0.14, 0.14]} castShadow />
      <mesh geometry={cubeUnite()} material={mat('#3c5a9a', { rugosite: 0.3 })} position={[x + 0.25, t + 0.075, -0.9]} scale={[0.165, 0.03, 0.145]} />
      <mesh geometry={cubeUnite()} material={mat('#f2f0ea', { rugosite: 0.3 })} position={[x + 0.36, t + 0.1, -0.9]} rotation={[0, 0, -0.7]} scale={[0.1, 0.03, 0.03]} />
      <mesh geometry={cubeUnite()} material={mat('#f2f0ea', { rugosite: 0.3 })} position={[x + 0.25, t + 0.16, -0.9]} scale={[0.08, 0.03, 0.08]} />
      <mesh geometry={cubeUnite()} material={mat('#f2f0ea', { rugosite: 0.3 })} position={[x - 0.3, t + 0.04, -0.85]} scale={[0.09, 0.08, 0.09]} />
      {/* lampe à huile : pied, verre qui brille */}
      <mesh geometry={cubeUnite()} material={mat('#b08a3a', { metal: 0.6, rugosite: 0.4 })} position={[x - 0.33, t + 0.08, -1.3]} scale={[0.1, 0.16, 0.1]} />
      <mesh geometry={cubeUnite()} material={matPure('#ffd690', 0.4 + 1.4 * fen * (1 + 0.04 * Math.sin(f * 0.5)))} position={[x - 0.33, t + 0.26, -1.3]} scale={[0.08, 0.2, 0.08]} />
      {fen > 0 ? <pointLight position={[x - 0.3, t + 0.5, -1.2]} intensity={5 * fen} distance={6} decay={1.6} color="#ffb870" /> : null}
      {/* chaise (le client s'assoit dessus, face à la fenêtre) */}
      <mesh geometry={cubeUnite()} material={mat('#4a2a1a')} position={[x, y0 + 0.45, -1.9]} scale={[0.46, 0.05, 0.44]} castShadow />
      <mesh geometry={cubeUnite()} material={mat('#4a2a1a')} position={[x, y0 + 0.82, -2.13]} scale={[0.46, 0.7, 0.05]} castShadow />
      <mesh geometry={cubeUnite()} material={mat('#7a2a2a')} position={[x, y0 + 0.97, -2.1]} scale={[0.36, 0.36, 0.03]} />
      {/* rideaux de velours de part et d'autre de la fenêtre */}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={cubeUnite()} material={mat('#6e1f26', { rugosite: 0.95 })} position={[x + s * 0.8, y0 + 1.7, -0.32]} scale={[0.32, 3.0, 0.08]} castShadow />
      ))}
      <mesh geometry={cubeUnite()} material={mat('#b08a3a', { metal: 0.6, rugosite: 0.4 })} position={[x, y0 + 3.15, -0.3]} scale={[2.1, 0.05, 0.05]} />
      {/* tableau sur le mur du fond */}
      <mesh geometry={cubeUnite()} material={mat('#a8822e', { metal: 0.5, rugosite: 0.5 })} position={[x + 0.6, y0 + 1.75, -3.38]} scale={[0.7, 0.52, 0.04]} />
      <mesh geometry={cubeUnite()} material={mat('#4a5a4a')} position={[x + 0.6, y0 + 1.75, -3.355]} scale={[0.58, 0.4, 0.02]} />
      {/* vitre : une guillotine relevée, verre léger sur le haut */}
      <mesh geometry={plan} material={mat('#9fb8c8', { opacite: 0.18, rugosite: 0.1, env: 1 })} position={[x, y0 + 0.5 + 1.65, -0.19]} scale={[1.18, 1.08, 1]} />
    </group>
  );
};

/** Drapeau en 4 tronçons qui ondulent. */
const Drapeau: React.FC<{ f: number }> = ({ f }) => {
  let el: React.ReactNode = null;
  for (let i = 3; i >= 0; i--) {
    const a = 0.32 * Math.sin(f * 0.16 - i * 0.9) + (i === 0 ? 0.3 : 0);
    el = (
      <group position={[i === 0 ? 0 : 0.4, 0, 0]} rotation={[0, a, 0]}>
        <mesh geometry={plan} material={matDrapeau(i)} position={[0.2, 0, 0]} scale={[0.4, 0.95, 1]} />
        {el}
      </group>
    );
  }
  return <group position={[0.04, 25.6, -1.5]}>{el}</group>;
};
const mDrap = new Map<number, THREE.MeshStandardMaterial>();
function matDrapeau(i: number) {
  let m = mDrap.get(i);
  if (!m) mDrap.set(i, (m = new THREE.MeshStandardMaterial({ map: segDrapeau(i), roughness: 0.9, side: THREE.DoubleSide })));
  return m;
}

/** Fumée de cheminée : cubes qui montent, grossissent et s'effacent. */
const Fumee: React.FC<{ f: number; at: V3 }> = ({ f, at }) => (
  <group position={at}>
    {Array.from({ length: 7 }, (_, i) => {
      const t = ((f + i * 13) % 90) / 90;
      const s = 0.35 + 1.3 * t;
      const o = Math.round((1 - t) * 0.42 * 20) / 20;
      if (o <= 0) return null;
      return <mesh key={i} geometry={cubeUnite()} material={mat('#d6d0c8', { opacite: o, rugosite: 1 })} position={[t * 2.2 + 0.3 * Math.sin(t * 5 + i), t * 4.5, -t * 0.6]} rotation={[t, t * 2 + i, 0]} scale={s} />;
    })}
  </group>
);

// ——— repères ———
const cam = (pos: V3, target: V3, fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });

export const REPERES_HOTEL = {
  facade: { x0: HOTEL.x0, x1: HOTEL.x1, z: 0, fond: HOTEL.z1 },
  leveeMax: HOTEL.leveeMax,
  /** hauteur du seuil de la porte */
  seuil: (levee: number) => HOTEL.sol + levee,
  porte: (levee: number) => ({ centre: [0, HOTEL.sol + levee, 0] as V3, dedans: [0, HOTEL.sol + levee, -0.6] as V3, largeur: 2.0, hauteur: 2.7 }),
  /** où se tient le client « sur le perron » : dalle du vestibule, devant la porte */
  perron: (levee: number): V3 => [0, HOTEL.sol + levee, -0.15],
  /** les 5 marches : `nez` = milieu de l'arête avant du dessus ; `centre` = milieu du dessus ; `hauteur` d'une marche */
  marches: (levee: number) => {
    const R = ESC.trottoir + levee, rh = R / ESC.marches, p = ESC.longueur / ESC.marches;
    return Array.from({ length: ESC.marches }, (_, i) => ({
      nez: [0, ESC.trottoir + rh * (i + 1), ESC.longueur - p * i] as V3,
      centre: [0, ESC.trottoir + rh * (i + 1), ESC.longueur - p * (i + 0.5)] as V3,
      hauteur: rh,
      profondeur: p,
    }));
  },
  escalier: { largeur: ESC.largeur, longueur: ESC.longueur, pied: [0, ESC.trottoir, ESC.longueur] as V3 },
  /** client assis derrière la fenêtre : `sol` sous la chaise, `siege` (dessus de l'assise), regarde +Z (yaw 0) */
  client: (levee: number) => ({
    sol: [CLIENT_X, ETAGES[1] + levee, -1.9] as V3,
    siege: [CLIENT_X, ETAGES[1] + levee + 0.475, -1.9] as V3,
    table: [CLIENT_X, ETAGES[1] + levee + 0.75, -1.05] as V3,
    theiere: [CLIENT_X + 0.25, ETAGES[1] + levee + 0.75, -0.9] as V3,
    yaw: 0,
  }),
  fenetreClient: (levee: number) => ({ x: CLIENT_X, bas: ETAGES[1] + 0.5 + levee, hauteur: 2.2, largeur: 1.2, centre: [CLIENT_X, ETAGES[1] + 1.6 + levee, 0] as V3 }),
  /** rangées de vérins (repère monde) : `axe` 'x' = rangée le long de X à z = at */
  verins: rangeesParDefaut(HOTEL.x0, HOTEL.x1, 0, HOTEL.z1),
  ombres: { shadowSize: 34, shadowCenter: [0, 8, -6] as V3 },
  cameras: {
    /** contre-plongée large depuis la rue (suivre `levee` : la caméra monte avec l'immeuble) */
    s01Large: (levee: number) => cam([8, 0.6 + 0.45 * levee, 24], [-1, 1.5 + 0.9 * levee, 0], 54),
    /** coupe rapprochée sur la fenêtre éclairée du client */
    s01Fenetre: (levee: number) => cam([CLIENT_X + 0.25, ETAGES[1] + 1.85 + levee, 3.9], [CLIENT_X, ETAGES[1] + 1.2 + levee, -1.4], 40, { bokeh: 1 }),
    /** perron et escalier de profil (l'escalier qui se raidit se lit de côté) */
    s10Perron: (levee: number) => cam([4.6, 1.5 + 0.35 * levee, 4.4], [0.1, 1.15 + 0.6 * levee, 0.6], 44),
  },
};
