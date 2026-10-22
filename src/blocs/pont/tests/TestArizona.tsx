import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, camKeys, V3 } from '../../kit/camera';
import { E, kf } from '../../../anim/motion';
import { Arizona, REPERES_ARIZONA as RA } from '../decors/Arizona';
import { matiereArizona, pave, Tampon } from '../decors/arizona/mailleur';

// Banc d'essai de l'ARIZONA : une visite aux cadrages conseillés (S06 à S11), avec un PONT BOUCHE-TROU gris aux
// cotes du contrat (le vrai pont est construit par un autre agent) et des pavés pour les camions, les piles de blocs
// et les personnages.
// Mode exploration (images fixes) :
//   --props='{"vue":"s09","creuse":1,"eau":0.3,"carte":false,"cam":{"pos":[..],"target":[..],"fov":40},"f":30,"nus":true,"sansPont":true,"remblais":true,"brut":true}'
// `vue` : un nom de REPERES_ARIZONA.cameras.

const W = 1080, H = 1920;

type Essai = { vue?: keyof typeof RA.cameras; cam?: Cam; creuse?: number; eau?: number; carte?: boolean; f?: number; nus?: boolean; sansPont?: boolean; remblais?: boolean; brut?: boolean; lezard?: number };

// ——— pont bouche-trou : 40 × 5, chaussée à y = 6, cinq arches (5, 6, 7, 6, 5), piles de 2 jusqu'à y = −3 ———
let geoPont: THREE.BufferGeometry | null = null;
function fauxPont(): THREE.BufferGeometry {
  if (geoPont) return geoPont;
  const t = new Tampon();
  const o = { px: 16, teinte: (x: number, y: number) => 0.9 + 0.14 * (((Math.floor(x) * 7 + Math.floor(y * 2) * 13) % 5) / 5) };
  const ouvertures = [5, 6, 7, 6, 5], fleches = [2.0, 2.2, 2.4, 2.2, 2.0];
  let x = -18.5;
  pave(t, [-20, -3, -2.5], [-18.5, 5, 2.5], 'granit', o);
  pave(t, [18.5, -3, -2.5], [20, 5, 2.5], 'granit', o);
  ouvertures.forEach((ouv, i) => {
    const cx = x + ouv / 2;
    for (let a = x; a < x + ouv - 1e-6; a += 0.5) {
      const d = (a + 0.25 - cx) / (ouv / 2);
      const y = 2.5 + fleches[i] * Math.sqrt(Math.max(0, 1 - d * d));
      pave(t, [a, Math.round(y * 4) / 4, -2.5], [a + 0.5, 5, 2.5], 'granit', { ...o, sansBas: false });
    }
    x += ouv;
    if (i < 4) {
      pave(t, [x, -3, -2.5], [x + 2, 5, 2.5], 'granit', o);
      pave(t, [x + 0.5, -3, -3.5], [x + 1.5, 2.5, 3.5], 'granit', o);
      x += 2;
    }
  });
  pave(t, [-20, 5, -2.5], [20, 6, 2.5], 'granit', { ...o, sansBas: false });
  for (const s of [-1, 1]) pave(t, [-20, 6, s > 0 ? 2.1 : -2.5], [20, 6.6, s > 0 ? 2.5 : -2.1], 'granit', o);
  for (const lx of [-12.5, -4.5, 4.5, 12.5]) for (const s of [-1, 1]) pave(t, [lx - 0.08, 6.6, s * 2.3 - 0.08], [lx + 0.08, 9, s * 2.3 + 0.08], 'asphalte', {});
  geoPont = t.geometrie();
  return geoPont;
}
const FauxPont: React.FC = () => <mesh geometry={fauxPont()} material={matiereArizona()} castShadow receiveShadow />;

const Pave: React.FC<{ at: V3; s: V3; c: string }> = ({ at, s, c }) => (
  <mesh position={at} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.9} />
  </mesh>
);

/** camion à plateau 8 × 2,4 × 2,6 portant un bloc de 2 × 1 × 1 ; pivot au sol, il roule vers +Z */
const FauxCamion: React.FC<{ at: V3; f: number; n: number }> = ({ at, f, n }) => (
  <group position={[at[0], at[1] + 0.04 * Math.sin(f * 0.9 + n), at[2]]}>
    <Pave at={[0, 0.9, -0.8]} s={[2.4, 0.4, 6.4]} c="#6a5a4a" />
    <Pave at={[0, 1.6, 3.1]} s={[2.3, 2.0, 1.8]} c="#c8482c" />
    <Pave at={[0, 1.6, -0.8]} s={[1, 1, 2]} c="#b0b0ae" />
    {[-2.8, -1.2, 2.8].map((z) => [-1.05, 1.05].map((x) => <Pave key={`${z}${x}`} at={[x, 0.45, z]} s={[0.4, 0.9, 0.9]} c="#222" />))}
  </group>
);

const FauxHumain: React.FC<{ at: V3; c?: string }> = ({ at, c = '#e8d8b0' }) => (
  <group position={at}>
    <Pave at={[0, 0.75, 0]} s={[0.55, 1.5, 0.35]} c={c} />
    <Pave at={[0, 1.7, 0]} s={[0.42, 0.42, 0.42]} c="#e0b090" />
  </group>
);

const Figurants: React.FC<{ vue: string; f: number }> = ({ vue, f }) => {
  if (vue.startsWith('s06'))
    return (
      <>
        {[0, 1, 2, 3, 4].map((n) => (
          <FauxCamion key={n} at={RA.route.point(8 - n * 15 + (f % 300) * 0.25)} f={f} n={n} />
        ))}
      </>
    );
  if (vue.startsWith('s07'))
    return (
      <>
        {RA.chantier.piles.map((p, i) => (
          <Pave key={i} at={[p[0], 0.5 + (i % 2) * 0.25, p[2]]} s={[3, 1 + (i % 2) * 0.5, 2]} c="#a9a9a7" />
        ))}
        {RA.chantier.ouvriers.map((p, i) => (
          <FauxHumain key={i} at={p} c="#d8b050" />
        ))}
        <FauxHumain at={RA.chantier.chef} />
      </>
    );
  if (vue === 's08Large') return <FauxHumain at={[-6, 6, 2.1]} />;
  if (vue.startsWith('s10'))
    return (
      <>
        {RA.rives.touristes.map((p, i) => (
          <FauxHumain key={i} at={p} c="#3a3a44" />
        ))}
      </>
    );
  return null;
};

const Scene: React.FC<{ f: number; cam: Cam; vue: string; creuse?: number; eau?: number; carte?: boolean; nus?: boolean; sansPont?: boolean; remblais?: boolean; brut?: boolean; lezard?: number }> = ({ f, cam, vue, creuse, eau, carte, nus, sansPont, remblais, brut, lezard }) => (
  <Stage width={W} height={H} cam={cam} look={RA.look(carte ? 'cartePostale' : 'jour', cam)} frame={f} raw={brut} {...RA.ombres(cam)}>
    <Arizona creuse={creuse} eau={eau} cartePostale={carte} f={f} remblais={remblais} lezard={lezard} />
    {sansPont || vue.startsWith('s06') ? null : <FauxPont />}
    {nus ? null : <Figurants vue={vue} f={f} />}
  </Stage>
);

const Etiquette: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ position: 'absolute', left: 30, top: 30, padding: '8px 18px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px sans-serif', borderRadius: 8 }}>{texte}</div>
);

export const PontTestArizona: React.FC = () => {
  const f = useCurrentFrame();
  const p = getInputProps() as Essai;
  const t = p.f ?? f;
  const C = RA.cameras;
  // ——— mode exploration ———
  if (p.vue || p.cam) {
    const vue = p.vue ?? 's08Large';
    const carte = p.carte ?? (vue.startsWith('s10') || vue.startsWith('s11'));
    return (
      <AbsoluteFill>
        <Scene f={t} cam={p.cam ?? C[vue]} vue={vue} creuse={p.creuse} eau={p.eau} carte={carte} nus={p.nus} sansPont={p.sansPont} remblais={p.remblais} brut={p.brut} lezard={p.lezard} />
      </AbsoluteFill>
    );
  }
  // ——— visite (300 images) ———
  let scene: React.ReactNode, titre: string;
  if (f < 35) {
    titre = 'S06 — la file de camions';
    scene = <Scene f={f} cam={camKeys(f, [[0, C.s06], [34, C.s06Fin, E.out]])} vue="s06" />;
  } else if (f < 60) {
    titre = 'S07 — remontage, trois quarts';
    scene = <Scene f={f} cam={C.s07} vue="s07" />;
  } else if (f < 75) {
    titre = 'S07 — le chantier';
    scene = <Scene f={f} cam={C.s07Chantier} vue="s07Chantier" />;
  } else if (f < 100) {
    titre = 'S08 — le pont sur le sable';
    scene = <Scene f={f} cam={C.s08Large} vue="s08Large" />;
  } else if (f < 120) {
    titre = "S08 — sous l'arche, le cactus";
    scene = <Scene f={f} cam={C.s08Arche} vue="s08Arche" lezard={kf(f, [[100, 0.3], [119, 0.75, E.linear]])} />;
  } else if (f < 235) {
    const creuse = kf(f, [[122, 0], [162, 1, E.linear]]);
    const eau = kf(f, [[168, 0.08], [206, 0.42, E.linear], [212, 0.6, E.linear], [234, 1, E.out]]);
    titre = f < 168 ? `S09 — on creuse (${creuse.toFixed(2)})` : `S09 — l'eau arrive (${eau.toFixed(2)})`;
    scene = <Scene f={f} cam={camKeys(f, [[120, C.s09Creuse], [156, C.s09Creuse], [170, C.s09, E.inOut], [194, C.s09], [214, C.s09Fin, E.inOut]])} vue="s09" creuse={creuse} eau={f < 168 ? 0 : eau} />;
  } else if (f < 265) {
    titre = 'S10 — carte postale';
    scene = <Scene f={f} cam={C.s10} vue="s10" carte />;
  } else {
    titre = 'S11 — parapet puis recul';
    scene = <Scene f={f} cam={camKeys(f, [[265, C.s11Pres], [272, C.s11Pres], [299, C.s11Recul, E.inOut]])} vue="s11" carte />;
  }
  return (
    <AbsoluteFill>
      {scene}
      <Etiquette texte={titre} />
    </AbsoluteFill>
  );
};
