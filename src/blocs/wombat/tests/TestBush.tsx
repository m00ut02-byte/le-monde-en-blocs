import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, camKeys, V3 } from '../../kit/camera';
import { mixLook } from '../../kit/saisons';
import { E, kf } from '../../../anim/motion';
import { Bush, REPERES_BUSH as RB } from '../decors/Bush';
import type { LumiereBush } from '../decors/bush/lumieres';

// Banc d'essai du BUSH : une visite aux cadrages prévus (S01, S02, S03, S04, S11) sous les trois lumières, avec des
// BOUCHE-TROUS en pavés pour le wombat (1,1 × 0,7 × 0,6) et les cubes (0,15), construits par d'autres agents.
// Mode exploration (images fixes) :
//   --props='{"vue":"s01","lumiere":"nuit","cam":{"pos":[..],"target":[..],"fov":40},"nus":true,"f":30}'
// `vue` : s01, s02Vitrine, s02Recul, s03Souche, s03Pierre, s03Large, s04, s11Recul, s11Premier (une caméra des repères).

const W = 1080, H = 1920;

type Essai = { vue?: keyof typeof RB.cameras; cam?: Cam; lumiere?: LumiereBush; nus?: boolean; f?: number; brut?: boolean };

const Pave: React.FC<{ at: V3; s: V3; c: string }> = ({ at, s, c }) => (
  <mesh position={at} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.9} />
  </mesh>
);

/** wombat de 1,1 × 0,7 × 0,6 (pivot au sol sous le milieu du corps, regarde +Z à lacet 0) ; `pattes` = avant levé sur un piédestal */
const FauxWombat: React.FC<{ at: V3; lacet?: number; pattes?: number; gris?: boolean }> = ({ at, lacet = 0, pattes = 0, gris }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
    <group position={[0, 0, -0.45]} rotation={[-pattes * 0.42, 0, 0]}>
      <Pave at={[0, 0.38, 0.45]} s={[0.6, 0.62, 1.1]} c={gris ? '#7c7670' : '#8a6f58'} />
      <Pave at={[0, 0.5, 0.98]} s={[0.5, 0.42, 0.14]} c={gris ? '#948e88' : '#a3866c'} />
      <Pave at={[0, 0.44, 1.07]} s={[0.2, 0.12, 0.06]} c="#3a2a22" />
    </group>
  </group>
);

const Cubes: React.FC<{ a: V3[]; pile?: number }> = ({ a, pile = 1 }) => (
  <>
    {a.flatMap((p, i) => Array.from({ length: pile }, (_, k) => <Pave key={`${i}-${k}`} at={[p[0] + (k % 2) * 0.02, p[1] + 0.075 + k * 0.15, p[2] + ((k + i) % 2) * 0.015]} s={[0.15, 0.15, 0.15]} c="#6b4226" />))}
  </>
);

/** les piles de cubes sur les piédestaux du sentier (S02, S11) */
const Piles: React.FC = () => (
  <>
    {RB.piedestaux.map((p, i) => (
      <Cubes key={i} a={[p.dessus]} pile={3 + (i % 2)} />
    ))}
  </>
);

const Scene: React.FC<{ f: number; cam: Cam; lumiere: LumiereBush; fondu?: number; brut?: boolean; children?: React.ReactNode }> = ({ f, cam, lumiere, fondu = 0, brut, children }) => {
  const look = fondu > 0 ? mixLook(RB.look(lumiere, cam), RB.look('nuit', cam), fondu) : RB.look(lumiere, cam);
  return (
    <Stage width={W} height={H} cam={cam} look={look} frame={f} raw={brut} {...RB.ombres(cam)}>
      <Bush lumiere={lumiere} lune={lumiere === 'nuit' ? 1 : fondu} />
      {children}
    </Stage>
  );
};

const Etiquette: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ position: 'absolute', left: 30, top: 30, padding: '8px 18px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px sans-serif', borderRadius: 8 }}>{texte}</div>
);

/** position et cap le long d'une ligne brisée, u de 0 à 1 */
function surLigne(pts: V3[], u: number): { at: V3; lacet: number } {
  const L = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[2] - pts[i][2]));
  let d = Math.min(0.9999, Math.max(0, u)) * L.reduce((a, b) => a + b, 0);
  for (let i = 0; i < L.length; i++) {
    if (d <= L[i]) {
      const t = d / L[i], a = pts[i], b = pts[i + 1];
      return { at: [a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t], lacet: (Math.atan2(b[0] - a[0], b[2] - a[2]) * 180) / Math.PI };
    }
    d -= L[i];
  }
  return { at: pts[pts.length - 1], lacet: 0 };
}

const Figurants: React.FC<{ vue: string; f: number }> = ({ vue, f }) => {
  const V = RB.vedette;
  if (vue === 's01') return (<><FauxWombat at={V.wombat} lacet={V.wombatLacet} /><Cubes a={V.rangee.slice(0, f > 20 ? 4 : 3)} /></>);
  if (vue === 's02Vitrine') return <Cubes a={[V.vitrine]} />;
  if (vue === 's02Recul' || vue === 's11Recul') return (<><Cubes a={V.rangee} /><Piles /><FauxWombat at={V.wombat} lacet={V.wombatLacet} /></>);
  if (vue === 's03Souche') return (<><FauxWombat at={RB.souche.arret} lacet={90} pattes={1} /><Cubes a={[RB.souche.cube]} /><Cubes a={[RB.pierre.cube]} pile={3} /></>);
  if (vue === 's03Pierre') return (<><FauxWombat at={RB.pierre.arret} lacet={90} pattes={1} /><Cubes a={[RB.souche.cube]} pile={3} /><Cubes a={[RB.pierre.cube]} /></>);
  if (vue === 's03Large') return (<><FauxWombat at={RB.marche.contourneSouche[1]} lacet={90} /><Cubes a={[RB.souche.cube]} pile={3} /><Cubes a={[RB.pierre.cube]} pile={3} /></>);
  if (vue === 's04')
    return (
      <>
        <Cubes a={[RB.bombee.cube]} />
        <mesh position={[RB.bombee.pente(0.25)[0], RB.bombee.pente(0.25)[1] + 0.08, RB.bombee.pente(0.25)[2]]} castShadow>
          <sphereGeometry args={[0.08, 12, 8]} />
          <meshStandardMaterial color="#9a9a96" roughness={0.9} />
        </mesh>
        <FauxWombat at={RB.bombee.wombat2.renifle} lacet={RB.bombee.wombat2.lacet} gris />
      </>
    );
  return (<><Cubes a={V.rangee} /><Piles /><FauxWombat at={RB.terrier.chemin[2]} lacet={200} /></>);
};

export const WombatTestBush: React.FC = () => {
  const f = useCurrentFrame();
  const p = getInputProps() as Essai;
  const t = p.f ?? f;
  // ——— mode exploration ———
  if (p.vue || p.cam) {
    const vue = p.vue ?? 's01';
    const lumiere: LumiereBush = p.lumiere ?? (vue.startsWith('s03') || vue === 's04' ? 'nuit' : vue.startsWith('s11') ? 'aube' : 'crepuscule');
    return (
      <AbsoluteFill>
        <Scene f={t} cam={p.cam ?? RB.cameras[vue]} lumiere={lumiere} brut={p.brut}>
          {p.nus ? null : <Figurants vue={vue} f={t} />}
        </Scene>
      </AbsoluteFill>
    );
  }

  // ——— visite (300 images) ———
  const C = RB.cameras, V = RB.vedette;
  let scene: React.ReactNode;
  let titre: string;
  if (f < 40) {
    titre = 'S01 — crépuscule, gros plan';
    const cam = camKeys(f, [[0, { ...C.s01, pos: [C.s01.pos[0] + 0.15, C.s01.pos[1], C.s01.pos[2] + 0.5] }], [39, C.s01, E.out]]);
    scene = (
      <Scene f={f} cam={cam} lumiere="crepuscule">
        <FauxWombat at={V.wombat} lacet={V.wombatLacet} />
        <Cubes a={V.rangee.slice(0, f > 24 ? 4 : 3)} />
      </Scene>
    );
  } else if (f < 90) {
    titre = 'S02 — crépuscule, vitrine puis recul';
    const cam = camKeys(f, [[40, C.s02Vitrine], [58, C.s02Vitrine], [84, C.s02Recul, E.inOut]]);
    scene = (
      <Scene f={f} cam={cam} lumiere="crepuscule">
        <Cubes a={V.rangee} />
        <Piles />
      </Scene>
    );
  } else if (f < 150) {
    titre = 'S03 — nuit de lune, souche puis pierre';
    const u = kf(f, [[90, 0], [104, 0.37, E.out], [112, 0.37], [128, 0.75, E.inOut], [136, 0.75], [149, 1, E.in]]);
    const w = surLigne(RB.marche.points, u);
    const pattes = kf(f, [[104, 0], [107, 1], [110, 1], [112, 0]]) + kf(f, [[128, 0], [131, 1], [134, 1], [136, 0]]);
    const cam = camKeys(f, [[90, C.s03Souche], [112, C.s03Souche], [130, C.s03Pierre, E.inOut], [138, C.s03Pierre], [149, C.s03Large, E.inOut]]);
    scene = (
      <Scene f={f} cam={cam} lumiere="nuit">
        <FauxWombat at={w.at} lacet={pattes > 0 ? 90 : w.lacet} pattes={pattes} />
        <Cubes a={[RB.souche.cube]} pile={f > 108 ? 3 : 2} />
        <Cubes a={[RB.pierre.cube]} pile={f > 132 ? 3 : 2} />
      </Scene>
    );
  } else if (f < 195) {
    titre = 'S04 — nuit de lune, pierre bombée';
    const u = kf(f, [[156, 0], [176, 1, E.in]]);
    const q = RB.bombee.pente(u);
    const tombe = kf(f, [[176, 0], [184, 1, E.out]]);
    const b: V3 = u < 1 ? [q[0], q[1] + 0.08, q[2]] : [RB.bombee.chute[0] + (RB.bombee.herbe[0] - RB.bombee.chute[0]) * tombe, 0.08, RB.bombee.chute[2] + (RB.bombee.herbe[2] - RB.bombee.chute[2]) * tombe];
    const a = RB.bombee.wombat2;
    const k = kf(f, [[160, 0], [178, 1, E.out], [186, 1], [194, 0.3, E.in]]);
    scene = (
      <Scene f={f} cam={C.s04} lumiere="nuit">
        <Cubes a={[RB.bombee.cube]} />
        <mesh position={b} castShadow>
          <sphereGeometry args={[0.08, 12, 8]} />
          <meshStandardMaterial color="#9a9a96" roughness={0.9} />
        </mesh>
        <FauxWombat at={[a.arrivee[0] + (a.renifle[0] - a.arrivee[0]) * k, 0, a.arrivee[2] + (a.renifle[2] - a.arrivee[2]) * k]} lacet={f > 186 ? 90 : a.lacet} gris />
      </Scene>
    );
  } else if (f < 250) {
    titre = 'S11 — aube, grand recul';
    const cam = camKeys(f, [[195, { ...C.s11Recul, pos: [C.s11Recul.pos[0] - 1.5, C.s11Recul.pos[1] + 0.6, C.s11Recul.pos[2] + 0.4] }], [249, C.s11Recul, E.out]]);
    scene = (
      <Scene f={f} cam={cam} lumiere="aube">
        <Cubes a={V.rangee} />
        <Piles />
        <FauxWombat at={V.wombat} lacet={V.wombatLacet} />
      </Scene>
    );
  } else {
    titre = 'S11 — aube, premier plan puis terrier';
    const u = kf(f, [[262, 0], [296, 1, E.inOut]]);
    const w = surLigne(RB.terrier.chemin, u);
    scene = (
      <Scene f={f} cam={C.s11Premier} lumiere="aube">
        <Cubes a={V.rangee} />
        <Piles />
        <FauxWombat at={w.at} lacet={u > 0 ? w.lacet : V.wombatLacet} />
      </Scene>
    );
  }
  return (
    <AbsoluteFill>
      {scene}
      <Etiquette texte={titre} />
    </AbsoluteFill>
  );
};
