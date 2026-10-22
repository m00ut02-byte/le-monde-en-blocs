import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { ForetCretace, Fronde, REPERES_FORET as RF } from '../../decors/index';
import { Lezard, Raptor, Trex } from '../../persos/index';
import { Teleport, TELEPORT_PIC, eclatTeleport } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { lin, vit } from '../../../toilettes/chapitres/c1/outils';

// Les trois plans du chapitre C1 (vidéo 16, dinosaures). f = image GLOBALE ; aucun numéro d'image en dur (SHOTS, motDe).
// Le voyageur arrive à la cachette (pied de la grande fougère arborescente) et y reste tout le chapitre (raccords).

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;
const P = RF.cachette as V3; // (−5, 0, 3,6)
const YAW = 70; // il regarde vers la clairière (+X), de trois quarts pour nos caméras
const look = (c: Cam) => RF.look('jour', c);
const ombres = (c: Cam) => RF.ombres(c);

// ———————————————————— S01 : l'éclair, l'arrivée, la silhouette du T-rex, Mondo 1 ————————————————————
/** pic de l'éclair : quelques images de forêt calme sous le hook, puis la charge */
export const PIC = S1.from + 16;
const T0 = PIC - Math.round(TELEPORT_PIC * 30);
export const TREX_MOT = motDe('L01', 'T-rex');
export const MONDO_S01 = motDe('L01', 'Et');
/** silhouette du T-rex : apparaît dans la brume un peu avant « T-rex », marche vers la droite de l'image */
const TREX_DEBUT = TREX_MOT - 26;
const TREX_AT: V3 = [-4.8, 0, -31.5];
const TREX_YAW = 90;
/** S01 : il arrive au bord de la clairière, la haie de fougères arborescentes (sombre) derrière lui ; à sa droite,
 *  le passage dégagé vers la rivière laisse voir la rive d'en face où passe la silhouette */
const P1: V3 = [-0.25, 0, -1.2];

const CAM_S01_A: Cam = { pos: [0.97, 0.95, 2.3], target: [-0.1, 1.55, -3.6], fov: 52 };
const CAM_S01_B: Cam = { pos: [1.05, 1.0, 2.6], target: [0.0, 1.65, -3.6], fov: 52 };
export function camS01(f: number): Cam {
  const c = mixCam(CAM_S01_A, CAM_S01_B, E.inOut(lin(f, PIC + 20, TREX_MOT + 10)));
  return vit(c, f, 1, 'd1');
}
export function propsMondoS01(f: number): MondoGuideProps {
  return {
    f,
    cam: camS01,
    depuis: S1.from,
    ecran: { x: 620, y: 640, largeur: 170, distance: 3.0 },
    lumiere: LUMIERE_MONDO.desert,
    expression: 'curieux',
    retard: 0.6,
    gestes: [
      G.surgir({ a: MONDO_S01, de: [0, -1.3, 0] }),
      G.pointer({ a: TREX_MOT, fin: S1.to + 4, cible: [TREX_AT[0] + 3, 4.5, TREX_AT[2]] as V3, expression: 'inquiet' }),
    ],
  };
}
/** Éclair bleu saturé, cœur bleu clair, jamais blanc : on teinte les matières de CETTE instance (la brique reste intacte). */
const TEINTE_ECLAIR = new THREE.Color(0.32, 0.6, 1);
const EclairBleu: React.FC<{ t: number; at: V3 }> = ({ t, at }) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (!m || !m.color || m.blending !== THREE.AdditiveBlending) return;
      const base = (m.userData.base as THREE.Color | undefined) ?? (m.userData.base = m.color.clone());
      m.color.copy(base).multiply(TEINTE_ECLAIR);
      m.opacity = Math.min(m.opacity, 0.75);
    });
  });
  const e = eclatTeleport(t);
  return (
    <group ref={ref}>
      <Teleport t={t} at={at} lumiere={false} />
      {e > 0.01 ? <pointLight position={[at[0], 1.4, at[2]]} color="#4f9dff" intensity={3 * e} distance={8} decay={1.6} /> : null}
    </group>
  );
};
export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS01(f);
  const t = (f - T0) / 30;
  return (
    <Stage width={W} height={H} cam={cam} look={look(cam)} frame={f} {...ombres(cam)}>
      <ForetCretace look="jour" sansLibellules f={f} />
      {t > 0 && t < 1.05 ? <EclairBleu t={t} at={P1} /> : null}
      {/* fougères au premier plan : moins de sol vide en bas */}
      <Fronde at={[1.5, 0.03, 0.9]} yaw={260} longueur={2.3} inclinaison={22} courbure={0.13} f={f} graine={5} />
      <Fronde at={[-1.6, 0.03, 0.9]} yaw={95} longueur={2.0} inclinaison={26} courbure={0.13} f={f} graine={6} />
      <Fronde at={[0.4, 0.03, 1.9]} yaw={210} longueur={1.6} inclinaison={30} courbure={0.15} f={f} graine={7} />
      {f >= PIC ? <Humain f={f - PIC} action="arrivee" tenue="voyageur" at={P1} yaw={40} graine="zoe" /> : null}
      {f >= TREX_DEBUT ? <Trex f={f - TREX_DEBUT} action="silhouette" at={TREX_AT} yaw={TREX_YAW} teinte="#5e6a74" /> : null}
      <MondoGuide {...propsMondoS01(f)} />
    </Stage>
  );
};

// ———————————————————— S02 : départ en courant, il se ravise, s'accroupit sous la fronde et observe ————————————————————
export const COURS = motDe('L02', 'cours');
export const ACCROUPIS = motDe('L02', 'Accroupis');
export const OBSERVE = motDe('L02', 'observe');
/** horloge du voyageur en S02 : on reprend « arrivee » sur sa pose finale (ébahi) */
const A0 = S2.from - 90;
const SEQ_S02 = [
  { de: 0, action: 'arrivee' as const },
  { de: COURS - 8 - A0, action: 'departCourse' as const, fondu: 5 },
  { de: ACCROUPIS - 2 - A0, action: 'accroupiObserve' as const, fondu: 6, tourne: 0 },
];
const CAM_S02_A: Cam = { pos: [-2.6, 1.05, 7.6], target: [-4.9, 1.05, 3.4], fov: 50 };
const CAM_S02_B: Cam = { pos: [-3.2, 0.72, 6.6], target: [-4.9, 0.7, 3.5], fov: 48 };
export function camS02(f: number): Cam {
  const c = mixCam(CAM_S02_A, CAM_S02_B, E.inOut(lin(f, ACCROUPIS - 4, ACCROUPIS + 26)));
  return vit(c, f, 0.8, 'd2');
}
/** la grande fronde du premier plan, au-dessus de lui (S02, début de S03) */
const FrondePremierPlan: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Fronde at={[-6.3, 1.9, 4.6]} yaw={115} longueur={2.8} inclinaison={10} courbure={0.12} f={f} graine={1} />
    <Fronde at={[-6.1, 1.5, 5.6]} yaw={95} longueur={2.4} inclinaison={4} courbure={0.1} f={f} graine={3} />
  </>
);
export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS02(f);
  // regards gauche / droite seulement sur « observe » (avant : tête presque fixe, attentif)
  const balaye = lin(f, OBSERVE - 4, OBSERVE + 6);
  return (
    <Stage width={W} height={H} cam={cam} look={look(cam)} frame={f} {...ombres(cam)}>
      <ForetCretace look="jour" sansLibellules f={f} />
      <Humain f={f - A0} sequence={SEQ_S02.map((e) => (e.action === 'accroupiObserve' ? { ...e, tourne: 8 + 40 * balaye } : e))} tenue="voyageur" at={P} yaw={YAW} graine="zoe" />
      <FrondePremierPlan f={f} />
    </Stage>
  );
};

// ———————————————————— S03 : il retient son souffle ; le lézard détale, le raptor jaillit (coupe avant la prise) ————————————————————
export const ENFUIT = motDe('L03', 'enfuit');
export const PROIE = motDe('L03', 'proie');
/** coupe interne : du voyageur caché au plan rasant de la clairière */
export const COUPE_S03 = ENFUIT - 11;
/** le raptor décolle (RAPTOR.bond.decolle = 9) juste après « proie » ; la coupe S03 → S04 tombe en plein vol */
export const BOND = PROIE - 2;
// le lézard file selon h (cap LEZ_YAW, vers la droite de l'image) ; la caméra rasante est sur le côté (n) et le suit
const LEZ_YAW = 52;
const h: V3 = [Math.sin((LEZ_YAW * Math.PI) / 180), 0, Math.cos((LEZ_YAW * Math.PI) / 180)];
const n: V3 = [-h[2], 0, h[0]];
const sur = (o: V3, a: number, b: number): V3 => [o[0] + h[0] * a + n[0] * b, o[1], o[2] + h[2] * a + n[2] * b];
const LEZ: V3 = [-0.8, 0.02, -1.6];
/** le raptor guette 1,2 m derrière le lézard, un peu plus loin de la caméra, caché dans un massif de fougères */
const RAP: V3 = sur([LEZ[0], 0, LEZ[2]], -0.9, -3.0);
const CAM_S03_V: Cam = { pos: [-1.6, 1.05, 7.3], target: [-5.25, 0.8, 3.5], fov: 42 };
const D_S03 = 2.4;
export function camS03(f: number): Cam {
  if (f < COUPE_S03) return vit(CAM_S03_V, f, 0.7, 'd3v');
  const s = 0.25 + 0.6 * E.inOut(lin(f, ENFUIT, S3.to));
  const t = sur(LEZ, s, 0);
  const c: Cam = { pos: [t[0] + n[0] * D_S03, 0.14, t[2] + n[2] * D_S03], target: [t[0], 0.05, t[2]], fov: 58 };
  return vit(c, f, 0.4, 'd3');
}
export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS03(f);
  const voyageur = f < COUPE_S03;
  return (
    <Stage width={W} height={H} cam={cam} look={look(cam)} frame={f} {...ombres(cam)}>
      <ForetCretace look="jour" sansLibellules f={f} />
      {voyageur ? (
        <>
          <Humain f={f - S3.from + 2} action="retientSouffle" tenue="voyageur" at={P} yaw={YAW} tourne={30} graine="zoe" />
          <FrondePremierPlan f={f} />
        </>
      ) : (
        <>
          <Lezard f={Math.max(0, f - ENFUIT)} action={f < ENFUIT ? 'idle' : 'detale'} at={LEZ} yaw={LEZ_YAW} taille={2.2} />
          {/* massif qui cache le raptor avant le bond */}
          <Fronde at={[sur(RAP, 0.5, 0.9)[0], 0.03, sur(RAP, 0.5, 0.9)[2]]} yaw={150} longueur={1.7} inclinaison={55} courbure={0.16} f={f} graine={11} />
          <Fronde at={[sur(RAP, 0.9, 0.8)[0], 0.03, sur(RAP, 0.9, 0.8)[2]]} yaw={200} longueur={1.6} inclinaison={60} courbure={0.15} f={f} graine={12} />
          <Fronde at={[sur(RAP, 1.3, 0.7)[0], 0.03, sur(RAP, 1.3, 0.7)[2]]} yaw={100} longueur={1.5} inclinaison={50} courbure={0.17} f={f} graine={13} />
          <Fronde at={[sur(RAP, 0.1, 0.6)[0], 0.03, sur(RAP, 0.1, 0.6)[2]]} yaw={170} longueur={1.4} inclinaison={65} courbure={0.14} f={f} graine={14} />
          {f >= BOND ? <Raptor f={f - BOND} action="bond" at={RAP} yaw={LEZ_YAW} graine="r1" distance={4.5} /> : null}
        </>
      )}
    </Stage>
  );
};
