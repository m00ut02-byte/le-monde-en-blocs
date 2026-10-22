import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { ETE, mixLook } from '../../kit/saisons';
import { GOLDEN_HOUR } from '../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { hash2, vnoise } from '../../kit/noise';
import { E } from '../../../anim/motion';
import { Castor } from '../../castor/Castor';
import { Poussiere } from '../../pyramide/objets';
import {
  allumageAmpoule,
  Ampoule,
  Avion,
  Caisse,
  CaisseParachute,
  etatDescente,
  instantsDescente,
  instantsTas,
  OptionsDescente,
  ouvertureClac,
  ParachuteLoin,
  passageAvion,
  pointAvion,
  poseSuspendue,
  propsDescente,
  REPERES_AVION,
  REPERES_TAS,
  TasParachutes,
} from '../objets';

// Démonstration de la brique « objets » (300 images) :
//   A   0-109  plein ciel : gros plan de la caisse sous son parachute, recul, l'avion passe, deux autres toiles s'ouvrent
//   B 110-189  atterrissage : contact, « clac », la caisse s'ouvre comme une valise, la toile s'affaisse de côté
//   C 190-249  le tas de parachutes dégringole
//   D 250-299  la caisse seule (ouverture pilotée) et l'ampoule qui s'allume
// Le castor est le castor existant, calé en bouche-trou (la pose « assis dans la caisse » vient de l'agent castor).

const W = 1080, H = 1920;

/** Bouche-trou : le castor existant, redressé pour que sa tête passe la fenêtre de la caisse. */
const CastorBoucheTrou: React.FC<{ f: number; regard?: [number, number] }> = ({ f, regard }) => (
  <Joint at={[0, 0, -0.08]}>
    <Castor f={f} action="idle" graine="para" regard={regard} />
  </Joint>
);

// ——— décor de test : nuages en blocs à plusieurs profondeurs, crêtes au loin (bouche-trous) ———
const NUAGES: { p: V3; t: V3 }[] = [];
for (let i = 0; i < 20; i++) {
  const r = (k: number) => hash2(i * 3 + k, k * 7 + 1, 40 + k);
  const loin = 45 + r(1) * 170;
  const base: V3 = [(r(2) - 0.5) * (60 + loin * 1.6), 30 + r(3) * 75, -loin];
  const n = 3 + Math.floor(r(4) * 3);
  for (let j = 0; j < n; j++) {
    const q = (k: number) => hash2(i * 11 + j * 5 + k, k, 60 + k);
    const s = (1 + loin / 70) * (1.6 + q(1) * 2.2);
    NUAGES.push({ p: [base[0] + (q(2) - 0.5) * s * 2.4, base[1] + (q(3) - 0.3) * s * 0.5, base[2] + (q(4) - 0.5) * s], t: [s * 2, s * 0.62, s * 1.3] });
  }
}
const Nuages: React.FC<{ f: number }> = ({ f }) => (
  <group position={[f * 0.02, 0, 0]}>
    {NUAGES.map((n, i) => (
      <Box key={i} size={n.t} at={n.p} color={i % 3 ? '#ffffff' : '#eef1f6'} />
    ))}
  </group>
);
const CRETES = new Grid(160, 26, 40);
for (let x = 0; x < 160; x++)
  for (let z = 0; z < 40; z++) {
    const h = Math.floor(3 + 16 * vnoise(x / 17, z / 13, 5) + 5 * vnoise(x / 5, z / 5, 6) + (z < 10 ? -z * 0 : 0));
    for (let y = 0; y < h; y++) CRETES.set(x, y, z, y > 15 ? B.stone : y === h - 1 ? B.grass : y > h - 3 && hash2(x, z, 9) > 0.4 ? B.spruce : B.dirt);
  }
const PRE = new Grid(64, 3, 64);
for (let x = 0; x < 64; x++)
  for (let z = 0; z < 64; z++) {
    PRE.set(x, 0, z, B.grass);
    if (vnoise(x / 9, z / 9, 21) > 0.72) PRE.set(x, 0, z, B.dirt);
    if (z < 10 && hash2(x, z, 22) > 0.55) for (let y = 1; y < 3; y++) PRE.set(x, y, z, B.spruce);
  }

// ——— A : plein ciel ———
const HERO: OptionsDescente = { depart: [0, 66, 0], arrivee: [3, 30, 0], debut: -300, contact: 1100, amplitude: 9, graine: 1 };
const PASSAGE = { de: [-34, 84, -16] as V3, a: [38, 86, -12] as V3, debut: 34, fin: 104, trappe: [40, 96] as [number, number], echelle: 1.25 };
const largage = (im: number): V3 => pointAvion(REPERES_AVION.trappe, passageAvion(im, PASSAGE));
const AUTRES: OptionsDescente[] = [58, 72].map((im, i) => {
  const d = largage(im);
  return { depart: [d[0], d[1] - 1.3, d[2]], arrivee: [d[0] + 3, d[1] - 40, d[2] + 2], debut: im, pop: im + 9, chuteLibre: 0.14, contact: im + 520, amplitude: 9, graine: 5 + i };
});

function camCiel(f: number): Cam {
  const c = poseSuspendue(etatDescente(f, HERO).props).centre;
  const base = poseSuspendue({ position: etatDescente(f, HERO).props.position }).centre;
  // la caméra suit la descente (pas le balancement) : la caisse se balance DANS le cadre
  const pres: Cam = { pos: [base[0] + 2.2, base[1] - 1.6, base[2] + 12.5], target: [base[0] * 0.7 + c[0] * 0.3, base[1] + 0.9, base[2]], fov: 30, bokeh: 1.4, focus: 12.6 };
  const recul: Cam = { pos: [base[0] + 5, base[1] - 7, base[2] + 27], target: [base[0] + 0.5, base[1] + 6.2, base[2]], fov: 40, bokeh: 0.2, focus: 28 };
  const large: Cam = { pos: [base[0] + 6, base[1] - 9, base[2] + 31], target: [base[0] + 2, base[1] + 8.5, base[2]], fov: 44, bokeh: 0.1, focus: 32 };
  return camKeys(f, [[0, pres], [26, { ...pres, pos: [pres.pos[0] - 0.7, pres.pos[1] - 0.2, pres.pos[2] - 0.4] }, E.linear], [52, recul, E.inOut], [109, large, E.out]]);
}

const SceneCiel: React.FC<{ f: number }> = ({ f }) => {
  const av = passageAvion(f, PASSAGE);
  return (
    <>
      <Nuages f={f} />
      <VoxelWorld grid={CRETES} position={[-80, 4, -70]} />
      <CaisseParachute {...propsDescente(f, HERO)} ouverture={0}>
        <CastorBoucheTrou f={f} regard={[0.5 * Math.sin(f * 0.06), -0.3 + 0.5 * Math.sin(f * 0.045)]} />
      </CaisseParachute>
      <Avion {...av} />
      {AUTRES.map((o, i) => (f >= o.debut ? <ParachuteLoin key={i} {...propsDescente(f, o)} epaisseurSuspentes={0.05} /> : null))}
    </>
  );
};

// ——— B : atterrissage ———
const SOL = 1;
const ATTERRIT: OptionsDescente = { depart: [-2.6, SOL + 9.5, 0.4], arrivee: [0, SOL, 0], debut: 108, contact: 136, amplitude: 6, phase: 20, graine: 3 };
const INS = instantsDescente(ATTERRIT);
function camSol(f: number): Cam {
  const a: Cam = { pos: [5.2, SOL + 1.5, 12.5], target: [-0.6, SOL + 3.6, 0], fov: 38, bokeh: 0.8 };
  const b: Cam = { pos: [4.4, SOL + 1.9, 10.2], target: [-0.9, SOL + 1.7, -0.3], fov: 36, bokeh: 1.2 };
  const c: Cam = { pos: [3.3, SOL + 1.7, 7.6], target: [-0.5, SOL + 1.0, -0.2], fov: 34, bokeh: 1.6 };
  return shake(camKeys(f, [[110, a], [INS.contact, b, E.inOut], [INS.finOuverture, c, E.out], [189, { ...c, pos: [2.9, SOL + 1.75, 7.3] }, E.linear]]), f, INS.contact, 0.07, 9, 8);
}
const SceneSol: React.FC<{ f: number }> = ({ f }) => {
  const e = etatDescente(f, ATTERRIT);
  const sorti = f > INS.finOuverture;
  return (
    <>
      <Nuages f={f} />
      <VoxelWorld grid={PRE} position={[-32, 0, -44]} />
      <CaisseParachute {...e.props} f={f}>
        <CastorBoucheTrou f={f} regard={sorti ? [0.6 * Math.sin((f - INS.finOuverture) * 0.12), 0.2] : [0, e.auSol ? 0.1 : -0.5]} />
      </CaisseParachute>
      {/* poussière : au contact (anneau), puis quand chaque moitié claque à plat */}
      <Poussiere f={f} origine={[0, SOL + 0.04, 0]} depart={INS.contact} anneau={0.62} quantite={60} taille={0.9} force={1.5} vie={26} sol={SOL} couleur={['#cdbf95', '#b9ad82', '#d9cda6', '#a59a70']} />
      <Poussiere f={f} origine={[0, SOL + 0.04, 0]} depart={INS.contact} anneau={0.62} quantite={18} taille={2.6} force={0.7} voile={0.14} sol={SOL} couleur="#d9cda6" />
      {[-1, 1].map((sx) => (
        <Poussiere key={sx} f={f} origine={[sx * 1.6, SOL + 0.05, 0]} depart={INS.aPlat + (sx > 0 ? 2 : 0)} direction={[sx, 0.5, 0]} etendue={[0.3, 0, 0.5]} quantite={26} taille={0.8} force={1.2} vie={22} sol={SOL} couleur={['#cdbf95', '#b9ad82', '#d9cda6']} />
      ))}
    </>
  );
};

// ——— C : le tas dégringole ———
const TAS = instantsTas(204, 242);
function camTas(f: number): Cam {
  const a: Cam = { pos: [6.2, 2.5, 10.5], target: [0, 1.7, 1.2], fov: 36, bokeh: 0.5 };
  const b: Cam = { pos: [6.8, 2.2, 11.5], target: [0.2, 1.1, 2.4], fov: 37, bokeh: 0.5 };
  return shake(camKeys(f, [[190, a], [TAS.premier, a], [TAS.pose, b, E.out]]), f, TAS.grosDuTas, 0.05, 8, 7);
}
const SceneTas: React.FC<{ f: number }> = ({ f }) => (
  <>
    {/* hangar bouche-trou : dalle, mur de planches, poteaux */}
    <Box size={[40, 0.2, 30]} at={[0, -0.1, 2]} color="#8b8880" />
    <Box size={[40, 9, 0.4]} at={[0, 4.5, -2.4]} color="#6e5a43" />
    {[-7, -3.5, 0, 3.5, 7].map((x) => (
      <Box key={x} size={[0.3, 9, 0.3]} at={[x, 4.5, -2.1]} color="#58483a" />
    ))}
    <TasParachutes position={[0, 0, 0]} f={f} degringole={(f - TAS.vacille) / (TAS.pose - TAS.vacille)} />
    <Poussiere f={f} origine={[0, 0.05, REPERES_TAS.enseveli[2]]} depart={[TAS.premier + 8, TAS.grosDuTas, TAS.dernier]} etendue={[2.2, 0, 1.4]} quantite={34} taille={1.1} force={1.1} vie={30} sol={0} couleur={['#b9b3a2', '#a39d8c', '#c9c4b4']} />
  </>
);

// ——— D : la caisse seule et l'ampoule ———
function camFin(f: number): Cam {
  const a: Cam = { pos: [3.4, 1.9, 7.4], target: [0.1, 1.25, 0], fov: 34, bokeh: 1.2 };
  return camKeys(f, [[250, a], [299, { ...a, pos: [2.6, 1.85, 7.1] }, E.linear]]);
}
const SceneFin: React.FC<{ f: number }> = ({ f }) => {
  // ouverture pilotée à la main : clac à 258, la moitié droite deux images plus tard
  const o: [number, number] = [ouvertureClac(f - 258), ouvertureClac(f - 260)];
  const am = allumageAmpoule(f - 272);
  return (
    <>
      <Box size={[40, 0.2, 30]} at={[0, -0.1, 2]} color="#8b8880" />
      <Box size={[40, 9, 0.4]} at={[0, 4.5, -4]} color="#6e5a43" />
      <Caisse position={[0, 0, 0]} lacet={-12} ouverture={o}>
        <CastorBoucheTrou f={f} regard={[0.3, 0.5]} />
      </Caisse>
      <Ampoule position={[0.15, 2.15, 0.2]} allume={am.allume} echelle={am.echelle * 1.1} f={f} />
    </>
  );
};

const LOOK_CIEL = { ...mixLook(ETE, GOLDEN_HOUR, 0.2), fogNear: 200, fogFar: 1400 };
const LOOK_SOL = mixLook(ETE, GOLDEN_HOUR, 0.4);
const LOOK_HANGAR = { ...mixLook(ETE, GOLDEN_HOUR, 0.5), sunDir: [0.5, 0.55, 0.65] as V3, exposure: 0.8 };

export const ParachuteTestObjets: React.FC = () => {
  const f = useCurrentFrame();
  const scene = f < 110 ? 'A' : f < 190 ? 'B' : f < 250 ? 'C' : 'D';
  const cam = scene === 'A' ? camCiel(f) : scene === 'B' ? camSol(f) : scene === 'C' ? camTas(f) : camFin(f);
  const look = scene === 'A' ? LOOK_CIEL : scene === 'B' ? LOOK_SOL : LOOK_HANGAR;
  const titre = { A: 'A · descente, avion, pop', B: 'B · contact, clac, affaissement', C: 'C · le tas dégringole', D: 'D · caisse seule, ampoule' }[scene];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} shadowSize={scene === 'A' ? 14 : 16}>
        {scene === 'A' ? <SceneCiel f={f} /> : scene === 'B' ? <SceneSol f={f} /> : scene === 'C' ? <SceneTas f={f} /> : <SceneFin f={f} />}
      </Stage>
      <div style={{ position: 'absolute', left: 40, top: 130, font: '600 30px Rubik, sans-serif', color: '#fff', textShadow: '0 2px 6px #000a' }}>
        {titre} · image {f}
      </div>
    </AbsoluteFill>
  );
};
