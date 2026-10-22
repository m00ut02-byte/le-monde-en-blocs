import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { Cam, camKeys, dist, mixCam, V3 } from '../../kit/camera';
import { DESERT_JOUR, DESERT_SOIR, soleil } from '../../kit/saisons';
import { E, kf } from '../../../anim/motion';
import { BlocNumerote, PileBlocs, Pont, REPERES_PONT as RP } from '../decors/Pont';

// Banc d'essai du PONT : le pont entier (trois quarts, enfilade), le démontage, le gros plan sur un bloc numéroté et
// les piles du quai, le remontage en Arizona avec le logement du bloc n° 7, puis la vague des numéros de S11.
// Le décor (eau, quais, sable) est un BOUCHE-TROU : Londres et l'Arizona sont construits par d'autres agents.
// Mode exploration (images fixes) :
//   --props='{"vue":"troisQuarts","monde":"londres","progres":0.5,"numeros":1,"cam":{"pos":[..],"target":[..],"fov":36},"vides":[7],"noyau":true}'
// `vue` : une caméra de REPERES_PONT.cameras ; `scene` : "bloc" (gros plan d'un bloc isolé et piles).

const W = 1080, H = 1920;

type Monde = 'londres' | 'arizona' | 'soir';
type Essai = { vue?: keyof typeof RP.cameras; cam?: Cam; monde?: Monde; progres?: number; numeros?: number; efface?: number; noyau?: boolean; vides?: number[]; scene?: 'bloc'; brut?: boolean; lampes?: number; fenetre?: number; n?: number; trace?: number };

/** Londres d'essai : soleil pâle et bas qui perce une brume gris-bleu. */
const LOOK_ESSAI_LONDRES: Look = {
  sunDir: soleil(-52, 17),
  sunColor: '#ffe3c0',
  sunIntensity: 3.1,
  skyLight: '#c3d0de',
  groundLight: '#7f8a8c',
  hemiIntensity: 0.62,
  horizon: '#d9d6cc',
  zenith: '#7d98b4',
  fog: '#c9cdd0',
  fogNear: 30,
  fogFar: 260,
  exposure: 0.86,
  bloom: 0.3,
  vignette: 0.4,
  saturation: 0.08,
  contrast: 0.1,
};
const LOOKS: Record<Monde, Look> = { londres: LOOK_ESSAI_LONDRES, arizona: DESERT_JOUR, soir: DESERT_SOIR };

const Pave: React.FC<{ at: V3; s: V3; c: string; r?: number; t?: number }> = ({ at, s, c, r = 0.95, t }) => (
  <mesh position={at} castShadow={t === undefined} receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={r} transparent={t !== undefined} opacity={t ?? 1} />
  </mesh>
);

/** décor bouche-trou aux cotes du contrat */
const Decor: React.FC<{ monde: Monde }> = ({ monde }) =>
  monde === 'londres' ? (
    <>
      <Pave at={[0, -1.6, 0]} s={[400, 0.2, 400]} c="#3d4a4d" />
      <Pave at={[0, -0.02, 0]} s={[400, 0.04, 400]} c="#6f8792" r={0.18} t={0.82} />
      <Pave at={[-70, -0.75, 0]} s={[100, 4.5, 400]} c="#8b8a84" />
      <Pave at={[70, -0.75, 0]} s={[100, 4.5, 400]} c="#8b8a84" />
      <Pave at={[-45, 3.75, -30]} s={[30, 4.5, 30]} c="#7d7f84" />
      <Pave at={[48, 5.5, -40]} s={[30, 8, 30]} c="#74777d" />
    </>
  ) : (
    <>
      <Pave at={[0, -0.1, 0]} s={[600, 0.2, 600]} c={monde === 'soir' ? '#c98e5e' : '#d2a26c'} />
      <Pave at={[-60, 6, -70]} s={[50, 12, 30]} c="#b0603c" />
      <Pave at={[55, 8, -90]} s={[60, 16, 30]} c="#a8563a" />
    </>
  );

const Etiquette: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ position: 'absolute', left: 30, top: 30, padding: '8px 18px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px sans-serif', borderRadius: 8 }}>{texte}</div>
);

const ombresPour = (cam: Cam) => {
  const d = dist(cam.pos, cam.target);
  return d > 16 ? RP.ombres : { shadowSize: Math.max(4, d * 1.3), shadowCenter: cam.target };
};

/** gros plan : un bloc que l'on numérote au pinceau, des piles rangées derrière */
const SceneBloc: React.FC<{ f: number; n?: number; trace?: number }> = ({ f, n, trace }) => {
  const num = n ?? 1 + Math.floor(f / 10);
  const tr = trace ?? Math.min(1, ((f % 10) + 1) / 7);
  const saut = Math.max(0, 1 - (f % 10) / 3);
  return (
    <>
      <Pave at={[0, 0.75, 0]} s={[60, 1.5, 30]} c="#8f8d87" />
      <BlocNumerote n={num} position={[0, 1.5, 3]} rotation={[0, -14, 0]} trace={tr} hauteur={1 - 0.12 * saut} />
      <PileBlocs position={[-4.2, 1.5, -1.5]} colonnes={6} rangs={3} etages={4} premier={12} progres={Math.min(1, 0.35 + f / 40)} />
      <BlocNumerote n={7} taille={[2, 1, 1]} position={[3.2, 1.5, 2.2]} rotation={[0, 20, 0]} />
    </>
  );
};

export const PontTestPont: React.FC = () => {
  const image = useCurrentFrame();
  const e = getInputProps() as Essai;
  const C = RP.cameras;

  // ——— mode exploration ———
  if (e.vue || e.cam || e.scene || e.progres !== undefined || e.numeros !== undefined) {
    const monde = e.monde ?? 'londres';
    const cam = e.cam ?? (e.scene === 'bloc' ? { pos: [1.2, 2.5, 6.2] as V3, target: [0, 1.75, 3] as V3, fov: 30, bokeh: 1.5 } : C[e.vue ?? 'troisQuarts']);
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={cam} look={LOOKS[monde]} raw={e.brut} {...ombresPour(cam)}>
          <Decor monde={monde} />
          {e.scene === 'bloc' ? (
            <SceneBloc f={image} n={e.n} trace={e.trace} />
          ) : (
            <Pont progres={e.progres ?? 1} numeros={e.numeros ?? 0} numerosEfface={e.efface ?? 0} noyau={e.noyau} vides={e.vides} lampes={e.lampes ?? 0} fenetre={e.fenetre} maree={monde === 'londres' ? 0.6 : 0.25} />
          )}
        </Stage>
      </AbsoluteFill>
    );
  }

  // ——— visite ———
  const f = image;
  let cam: Cam, monde: Monde = 'londres', titre: string;
  let contenu: React.ReactNode;
  if (f < 50) {
    titre = 'A. pont entier de trois quarts (Londres)';
    cam = camKeys(f, [[0, C.troisQuarts], [50, C.troisQuartsHaut, E.inOut]]);
    contenu = <Pont />;
  } else if (f < 80) {
    titre = 'B. enfilades';
    cam = f < 65 ? mixCam(C.enfilade, { ...C.enfilade, pos: [-17, 7.7, 0.3] }, (f - 50) / 15) : C.enfiladeArches;
    contenu = <Pont lampes={f < 65 ? 0.6 : 0} />;
  } else if (f < 160) {
    titre = 'C. démontage (progres 1 → 0)';
    cam = camKeys(f, [[80, C.chantier], [160, { ...C.chantier, pos: [-24, 9, 27] }, E.inOut]]);
    const p = kf(f, [[82, 1], [154, 0, E.inOut]]);
    contenu = (
      <>
        <Pont progres={p} numeros={1} fondations="toujours" />
        <PileBlocs position={[-27, 1.5, 6]} lacet={25} colonnes={5} rangs={3} etages={4} premier={3000} pas={-7} progres={1 - p} />
      </>
    );
  } else if (f < 190) {
    titre = 'D. bloc numéroté au pinceau, piles';
    cam = camKeys(f, [[160, { pos: [1.2, 2.5, 6.2], target: [0, 1.75, 3], fov: 30, bokeh: 1.5 }], [176, { pos: [1.2, 2.5, 6.2], target: [0, 1.75, 3], fov: 30, bokeh: 1.5 }], [190, { pos: [3, 5, 12], target: [-0.5, 2, 0.5], fov: 36 }, E.inOut]]);
    contenu = <SceneBloc f={f - 160} />;
  } else if (f < 250) {
    titre = 'E. remontage en Arizona (noyau, logement du bloc 7)';
    monde = 'arizona';
    const p = kf(f, [[190, 0], [232, 1, E.inOut]]);
    cam = camKeys(f, [[190, C.chantier], [230, C.chantier], [238, C.s07Bloc7, E.inOut]]);
    const g = kf(f, [[238, 0], [246, 1, E.out]]);
    const B7 = RP.bloc7;
    contenu = (
      <>
        <Pont progres={p} numeros={1} vides={g < 1 ? [7] : []} maree={0.25} noyau={f < 215} />
        {g < 1 ? <BlocNumerote n={7} position={[B7.depart[0], B7.depart[1], B7.depart[2] + (B7.base[2] - B7.depart[2]) * g]} /> : null}
      </>
    );
  } else {
    titre = 'F. S11 : le bloc vedette, puis la vague des numéros';
    monde = 'soir';
    cam = camKeys(f, [[250, C.s11Gros], [262, C.s11Gros], [296, C.s11Recul, E.inOut]]);
    contenu = <Pont numeros={kf(f, [[250, 0.02], [262, 0.02], [296, 1]])} maree={0.2} lampes={1} />;
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={LOOKS[monde]} {...ombresPour(cam)}>
        <Decor monde={f >= 160 && f < 190 ? 'londres' : monde} />
        {contenu}
      </Stage>
      <Etiquette texte={titre} />
    </AbsoluteFill>
  );
};
