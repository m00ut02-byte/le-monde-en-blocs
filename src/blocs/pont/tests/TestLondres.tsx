import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Look } from '../../kit/Stage';
import { Cam, camKeys, V3 } from '../../kit/camera';
import { E, kf } from '../../../anim/motion';
import { Cube, geometrieCubes, matiereCubes } from '../../parachute/decors/nature/outils';
import { BusRouge, Clapot, Londres, REPERES_LONDRES as RL, RefletTamise } from '../decors/Londres';
import { Pont, REPERES_PONT } from '../decors/Pont';

// Banc d'essai de LONDRES : une visite aux cadrages conseillés (S01 à S05) puis le bus, avec le VRAI pont (brique
// « pont ») et son reflet, et des personnages en pavés (1,9 de haut). `faux` = le pont bouche-trou gris aux cotes
// du contrat (40 le long de X, 5 de large, chaussée à y = 6, cinq arches, piles jusqu'à y = −3). Mode exploration (images fixes) :
//   --props='{"vue":"s04","cam":{"pos":[..],"target":[..],"fov":50},"f":30,"nus":true,"brut":true,"regle":{"fogFar":300},"grimace":1}'
// `vue` : s01, s01Soleil, s02, s03, s04, s05Pont, s05Bloc, s05Quai, bus.

const W = 1080, H = 1920;
type Vue = keyof typeof RL.cameras | 'bus';
type Essai = { vue?: Vue; cam?: Cam; f?: number; nus?: boolean; brut?: boolean; regle?: Partial<Look>; grimace?: number; brume?: number; reflets?: boolean; faux?: boolean };

// ——— pont bouche-trou ———
/** abscisse du centre des 4 piles et leur demi-largeur (arche centrale un peu plus large) */
const PILES = REPERES_PONT.piles.map((p) => p.cx);
const DEMI_PILE = 1;
let geoPont: THREE.BufferGeometry | null = null;
function pontBoucheTrou(): THREE.BufferGeometry {
  if (geoPont) return geoPont;
  const C: Cube[] = [];
  const G = ['#a9aba8', '#9c9e9b', '#b3b4b0'];
  const pave = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 0) => C.push({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], col: G[k % 3] });
  pave(-20, 20, 5.2, 6, -2.5, 2.5, 0);
  for (const z of [-2.3, 2.3]) pave(-20, 20, 6, 6.6, z - 0.2, z + 0.2, 2);
  for (const x of PILES) pave(x - DEMI_PILE, x + DEMI_PILE, -3, 5.2, -2.9, 2.9, 1);
  const bords = [-20, ...PILES, 20];
  for (let a = 0; a < 5; a++) {
    const x0 = bords[a] + (a === 0 ? 0 : DEMI_PILE), x1 = bords[a + 1] - (a === 4 ? 0 : DEMI_PILE);
    const c = (x0 + x1) / 2, demi = (x1 - x0) / 2;
    for (let x = x0; x < x1 - 0.01; x += 0.25) {
      const u = (x + 0.125 - c) / demi;
      const yArc = 1.2 + 3.6 * Math.sqrt(Math.max(0, 1 - u * u));
      pave(x, x + 0.25, Math.min(5.2, yArc), 5.2, -2.5, 2.5, Math.floor(x * 2 + 80));
    }
  }
  for (const x of [-16.5, -8.5, 0, 8.5, 16.5]) for (const z of [-2.3, 2.3]) {
    pave(x - 0.1, x + 0.1, 6.6, 9.2, z - 0.1, z + 0.1, 1);
    pave(x - 0.25, x + 0.25, 9.2, 9.7, z - 0.25, z + 0.25, 2);
  }
  geoPont = geometrieCubes(C, false);
  return geoPont;
}
const FauxPont: React.FC<{ dy?: number }> = ({ dy = 0 }) => <mesh geometry={pontBoucheTrou()} material={matiereCubes()} position={[0, dy, 0]} castShadow receiveShadow />;
const faux = Boolean((getInputProps() as Essai).faux);
const LePont: React.FC<{ dy?: number }> = ({ dy = 0 }) =>
  faux ? (
    <FauxPont dy={dy} />
  ) : (
    <group position={[0, dy, 0]}>
      <Pont fondations="toujours" />
    </group>
  );

const Pave: React.FC<{ at: V3; s: V3; c: string }> = ({ at, s, c }) => (
  <mesh position={at} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.9} />
  </mesh>
);
/** personnage en pavés de 1,9 de haut, pied en `at` */
const FauxHumain: React.FC<{ at: V3; lacet?: number; c?: string; chapeau?: string }> = ({ at, lacet = 0, c = '#d9cdb4', chapeau = '#efe6d2' }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
    <Pave at={[0, 0.42, 0]} s={[0.5, 0.84, 0.3]} c="#4a4f58" />
    <Pave at={[0, 1.14, 0]} s={[0.62, 0.62, 0.34]} c={c} />
    <Pave at={[0, 1.66, 0]} s={[0.46, 0.44, 0.44]} c="#e7b894" />
    <Pave at={[0, 1.9, 0]} s={[0.62, 0.1, 0.62]} c={chapeau} />
    <Pave at={[0, 1.99, 0]} s={[0.42, 0.14, 0.42]} c={chapeau} />
    <Pave at={[0.1, 1.68, 0.225]} s={[0.07, 0.09, 0.02]} c="#222" />
    <Pave at={[-0.1, 1.68, 0.225]} s={[0.07, 0.09, 0.02]} c="#222" />
  </group>
);
const FaussePancarte: React.FC<{ at: V3 }> = ({ at }) => (
  <group position={at}>
    <Pave at={[0, 0.5, 0]} s={[0.1, 1.0, 0.1]} c="#7a5a3a" />
    <Pave at={[0, 1.2, 0]} s={[1.5, 0.75, 0.08]} c="#f3ead2" />
    <Pave at={[0, 1.2, 0.045]} s={[1.2, 0.34, 0.02]} c="#c4241c" />
  </group>
);
/** piles de blocs de granit sur le quai (1 × 0,5 × 0,5) */
const FaussesPiles: React.FC = () => {
  const Z = RL.quaiPiles;
  const items: React.ReactNode[] = [];
  for (let px = 0; px < 4; px++)
    for (let pz = 0; pz < 3; pz++) {
      const n = 2 + ((px * 3 + pz * 5) % 4);
      for (let k = 0; k < n; k++)
        for (let j = 0; j < 2; j++)
          items.push(<Pave key={`${px}${pz}${k}${j}`} at={[Z.x0 + 1.6 + px * 2.9, Z.y + 0.25 + k * 0.5, Z.z0 + 1.2 + pz * 2.6 + j * 0.55]} s={[1, 0.5, 0.5]} c={(k + j + px) % 2 ? '#a9aba8' : '#b6b7b2'} />);
    }
  return <>{items}</>;
};

const Bus: React.FC<{ f: number; u: number; sens?: 1 | -1; grimace?: number; dy?: number; lacetPlus?: number }> = ({ f, u, sens = 1, grimace = 0, dy = 0, lacetPlus = 0 }) => {
  const p = RL.bus.voie(u, sens);
  return <BusRouge at={[p[0], p[1] + dy, p[2]]} lacet={(sens > 0 ? 90 : -90) + lacetPlus} avance={u * RL.bus.longueurTrajet} f={f} grimace={grimace} regard={[grimace ? Math.sin(f * 0.5) * 0.4 : 0.3, grimace ? -0.6 : 0]} rebond={1 + grimace * 0.6} />;
};

const Figurants: React.FC<{ vue: Vue; f: number; grimace?: number }> = ({ vue, f, grimace }) => {
  const P = RL.parapet;
  const cran = vue === 's02' ? -0.5 * Math.min(2, Math.floor(f / 18)) - Math.max(0, Math.sin((f % 18) * 0.5)) * 0.06 * Math.exp(-(f % 18) / 5) : 0;
  const pont = (
    <>
      <LePont dy={cran} />
      <RefletTamise>
        <LePont dy={cran} />
      </RefletTamise>
    </>
  );
  if (vue === 's01' || vue === 's01Soleil')
    return (
      <>
        {pont}
        <FauxHumain at={P.acheteur} lacet={P.acheteurLacet} />
        <FaussePancarte at={P.pancarte} />
        <Bus f={f} u={0.47 + f * 0.0022} />
      </>
    );
  if (vue === 's02')
    return (
      <>
        {pont}
        {PILES.map((x, i) => (
          <Clapot key={i} centre={[x, 0]} demi={[DEMI_PILE, 3.4]} f={f} force={1.4} bulles={1} graine={i} />
        ))}
        <Bus f={f} u={0.5 + f * 0.0008} sens={-1} grimace={grimace ?? 1} dy={cran} lacetPlus={-30} />
      </>
    );
  if (vue === 's03')
    return (
      <>
        {pont}
        <FauxHumain at={P.poigneeGauche} lacet={90} />
        <FauxHumain at={P.poigneeDroite} lacet={-90} c="#2c2e33" chapeau="#1d1e21" />
      </>
    );
  if (vue === 's05Quai' || vue === 's05Bloc')
    return (
      <>
        {pont}
        <FaussesPiles />
        <Pave at={[RL.quaiPiles.blocPeint[0], RL.quaiPiles.blocPeint[1] + 0.25, RL.quaiPiles.blocPeint[2]]} s={[1, 0.5, 0.5]} c="#b6b7b2" />
        <FauxHumain at={RL.quaiPiles.peintre} lacet={RL.quaiPiles.peintreLacet} c="#7f8fa0" chapeau="#e3c34a" />
      </>
    );
  if (vue === 'bus')
    return (
      <>
        {pont}
        <Bus f={f} u={0.47 + f * 0.001} sens={-1} grimace={grimace ?? kf(f, [[0, 0], [8, 0], [14, 1, E.out], [34, 1], [42, 0]])} lacetPlus={-6} />
      </>
    );
  return (
    <>
      {pont}
      {PILES.map((x, i) => (
        <Clapot key={i} centre={[x, 0]} demi={[DEMI_PILE, 3.4]} f={f} graine={i} />
      ))}
      <FauxHumain at={[-21.5, 6, 0.4]} lacet={90} />
      <Bus f={f} u={0.3 + f * 0.002} />
    </>
  );
};

/** caméra du gros plan sur le bus (il roule vers l'ouest, de trois quarts) */
const CAM_BUS: Cam = { pos: [-9.2, 7.2, -1.3], target: [-2.2, 7.9, 0.5], fov: 46 };
const camDe = (vue: Vue): Cam => (vue === 'bus' ? CAM_BUS : RL.cameras[vue]);

const Scene: React.FC<{ f: number; t?: number; cam: Cam; vue: Vue; nus?: boolean; brut?: boolean; regle?: Partial<Look>; grimace?: number; brume?: number; reflets?: boolean }> = ({ f, t, cam, vue, nus, brut, regle, grimace, brume, reflets }) => {
  const look = { ...RL.look(cam), ...(regle ?? {}), eau: { ...RL.look(cam).eau, ...(regle?.eau ?? {}) } };
  return (
    <Stage width={W} height={H} cam={cam} look={regle ? look : RL.look(cam)} frame={f} raw={brut} {...RL.ombres(cam)}>
      <Londres f={f} brume={brume} reflets={reflets} teinteBrume={regle?.fog} />
      {nus ? null : <Figurants vue={vue} f={t ?? f} grimace={grimace} />}
    </Stage>
  );
};

const Etiquette: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ position: 'absolute', left: 30, top: 30, padding: '8px 18px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px sans-serif', borderRadius: 8 }}>{texte}</div>
);

const VISITE: { vue: Vue; titre: string }[] = [
  { vue: 's01', titre: 'S01 — gros plan trois quarts sur le parapet' },
  { vue: 's02', titre: 'S02 — profil au ras de l’eau, le pont descend d’un cran' },
  { vue: 's03', titre: 'S03 — rapproché sur le parapet' },
  { vue: 's04', titre: 'S04 — grand recul sur tout le pont' },
  { vue: 's05Quai', titre: 'S05 — le quai et la zone des piles' },
  { vue: 'bus', titre: 'Le bus rouge et sa grimace' },
];

export const PontTestLondres: React.FC = () => {
  const f = useCurrentFrame();
  const p = getInputProps() as Essai;
  if (p.vue || p.cam) {
    const vue = p.vue ?? 's04';
    return (
      <AbsoluteFill>
        <Scene f={p.f ?? f} cam={p.cam ?? camDe(vue)} vue={vue} nus={p.nus} brut={p.brut} regle={p.regle} grimace={p.grimace} brume={p.brume} reflets={p.reflets} />
      </AbsoluteFill>
    );
  }
  const i = Math.min(VISITE.length - 1, Math.floor(f / 50));
  const { vue, titre } = VISITE[i];
  const t = f - i * 50;
  const c = camDe(vue);
  // la caméra vit : léger travelling avant sur chaque plan
  const recul: Cam = { ...c, pos: [c.pos[0] + (c.pos[0] - c.target[0]) * 0.08, c.pos[1] + 0.15, c.pos[2] + (c.pos[2] - c.target[2]) * 0.08] };
  const cam = camKeys(t, [[0, recul], [49, c, E.out]]);
  return (
    <AbsoluteFill>
      <Scene f={f} t={t} cam={cam} vue={vue} />
      <Etiquette texte={titre} />
    </AbsoluteFill>
  );
};
