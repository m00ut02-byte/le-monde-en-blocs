import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, camKeys, mixCam, V3 } from '../../kit/camera';
import { E, kf } from '../../../anim/motion';
import { Vallee, REPERES_VALLEE as RV } from '../decors/Vallee';
import { ChaletInonde, REPERES_CHALET as RC } from '../decors/Chalet';
import { CielNuages, REPERES_CIEL as RK } from '../decors/Ciel';
import { Sentier, REPERES_SENTIER as RS } from '../decors/Sentier';

// Banc d'essai des décors « nature » de la vidéo 3 : une visite de chaque décor aux cadrages du storyboard
// (1080 × 1920), avec des BOUCHE-TROUS en pavés à la place des personnages, des caisses et des parachutes
// (construits par d'autres agents).
// Mode exploration (images fixes) : --props='{"vue":"vallee","cam":{"pos":[..],"target":[..],"fov":50},"look":"matin","barrage":1}'

const W = 1080, H = 1920;

type Essai = { vue?: 'vallee' | 'chalet' | 'ciel' | 'sentier'; cam?: Cam; look?: 'doree' | 'matin'; barrage?: number; niveau?: number; f?: number; nus?: boolean; altitude?: number };

// ——— bouche-trous ———
const Pave: React.FC<{ at: V3; s: V3; c: string; rot?: V3 }> = ({ at, s, c, rot }) => (
  <mesh position={at} rotation={rot} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.9} />
  </mesh>
);

/** caisse sous son parachute (origine = dessous de la caisse) ; `pose` = 1 : au sol, toile affaissée à côté */
export const FauxParachute: React.FC<{ at: V3; f?: number; pose?: number; ech?: number; phase?: number }> = ({ at, f = 0, pose = 0, ech = 1, phase = 0 }) => {
  const bal = pose ? 0 : Math.sin(f / 14 + phase) * 0.12;
  return (
    <group position={at} scale={ech} rotation={[0, 0, bal]}>
      <Pave at={[0, 0.45, 0]} s={[1.2, 0.9, 0.9]} c="#c9a268" />
      <Pave at={[0, 0.45, 0.46]} s={[1.0, 0.1, 0.04]} c="#8a6a3c" />
      {pose ? (
        <>
          <Pave at={[2.6, 0.18, -0.6]} s={[3.6, 0.36, 2.8]} c="#ece8dc" />
          <Pave at={[3.3, 0.5, -0.9]} s={[1.6, 0.4, 1.4]} c="#f6f3ea" />
        </>
      ) : (
        <>
          <Pave at={[0, 5.3, 0]} s={[4.8, 0.5, 4.8]} c="#ece8dc" />
          <Pave at={[0, 5.8, 0]} s={[3.8, 0.5, 3.8]} c="#f6f3ea" />
          <Pave at={[0, 6.25, 0]} s={[2.2, 0.4, 2.2]} c="#ffffff" />
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => (
            <Pave key={i} at={[a * 1.35, 3.05, b * 1.3]} s={[0.05, 4.4, 0.05]} c="#d8d2c2" rot={[b * 0.36, 0, -a * 0.38]} />
          ))}
        </>
      )}
    </group>
  );
};

/** castor (origine = pieds, regarde +Z à lacet 0) */
export const FauxCastor: React.FC<{ at: V3; lacet?: number; gris?: boolean; ech?: number }> = ({ at, lacet = 0, gris, ech = 1 }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]} scale={ech}>
    <Pave at={[0, 0.42, 0]} s={[0.7, 0.7, 0.95]} c={gris ? '#8a8078' : '#7a4f2c'} />
    <Pave at={[0, 0.85, 0.42]} s={[0.62, 0.55, 0.5]} c={gris ? '#9a9088' : '#8a5c34'} />
    <Pave at={[0, 0.12, -0.72]} s={[0.5, 0.12, 0.6]} c="#3a2a1e" />
  </group>
);

/** humain de 1,9 (origine = pieds) */
export const FauxHumain: React.FC<{ at: V3; lacet?: number; chemise?: string; bras?: boolean }> = ({ at, lacet = 0, chemise = '#b8a36a', bras }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
    <Pave at={[0, 0.45, 0]} s={[0.5, 0.9, 0.3]} c="#4a4338" />
    <Pave at={[0, 1.2, 0]} s={[0.6, 0.65, 0.34]} c={chemise} />
    <Pave at={[0, 1.7, 0]} s={[0.42, 0.4, 0.4]} c="#e0b48c" />
    <Pave at={[0, 1.93, 0]} s={[0.7, 0.07, 0.7]} c="#6b5a3a" />
    {bras ? (
      <>
        <Pave at={[-0.42, 1.75, 0]} s={[0.16, 0.7, 0.16]} c={chemise} />
        <Pave at={[0.42, 1.75, 0]} s={[0.16, 0.7, 0.16]} c={chemise} />
      </>
    ) : null}
  </group>
);

/** mule chargée de deux caisses (origine = sol, regarde +Z à lacet 0) */
export const FauxMule: React.FC<{ at: V3; lacet?: number }> = ({ at, lacet = 0 }) => (
  <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
    <Pave at={[0, 1.15, 0]} s={[0.7, 0.75, 1.7]} c="#6e5a48" />
    <Pave at={[0, 1.65, 1.05]} s={[0.42, 0.75, 0.5]} c="#74604e" />
    <Pave at={[0, 2.15, 1.05]} s={[0.1, 0.4, 0.12]} c="#5c4a3a" />
    {[[-0.24, 0.6], [0.24, 0.6], [-0.24, -0.6], [0.24, -0.6]].map(([x, z], i) => (
      <Pave key={i} at={[x, 0.4, z]} s={[0.2, 0.8, 0.2]} c="#5c4a3a" />
    ))}
    <Pave at={[0.62, 1.2, -0.1]} s={[0.5, 0.6, 0.8]} c="#c9a268" />
    <Pave at={[-0.62, 1.2, -0.1]} s={[0.5, 0.6, 0.8]} c="#c9a268" />
  </group>
);

// ——— scènes ———
const SceneVallee: React.FC<{ f: number; cam: Cam; look: 'doree' | 'matin'; barrage?: number; children?: React.ReactNode }> = ({ f, cam, look, barrage = 0, children }) => (
  <Stage width={W} height={H} cam={cam} look={RV.look(look, cam)} frame={f} {...RV.ombres(cam)}>
    <Vallee barrage={barrage} />
    {children}
  </Stage>
);

const SceneCiel: React.FC<{ f: number; cam: Cam; look: 'doree' | 'matin'; altitude?: number; nus?: boolean }> = ({ f, cam, look, altitude, nus }) => (
  <Stage width={W} height={H} cam={cam} look={RK.looks[look]} frame={f} {...RK.ombres}>
    <CielNuages f={f} altitude={altitude} />
    {nus ? null : (
      <>
        <FauxParachute at={[0, 0, 0]} f={f} />
        <FauxCastor at={[0, 0.5, 0.1]} ech={0.85} gris={look === 'matin'} />
        {RK.parachutes.map((q, i) => (
          <FauxParachute key={i} at={q} f={f} phase={i + 1} />
        ))}
        {/* l'avion : un simple fuseau qui traverse */}
        <group position={[RK.avion.de[0] + ((RK.avion.a[0] - RK.avion.de[0]) * (f % 90)) / 90, 33, -66]}>
          <mesh>
            <boxGeometry args={[9, 1.6, 1.8]} />
            <meshStandardMaterial color="#b9c0c4" />
          </mesh>
          <mesh position={[0.5, 0, 0]}>
            <boxGeometry args={[2.2, 0.3, 14]} />
            <meshStandardMaterial color="#aab2b6" />
          </mesh>
        </group>
      </>
    )}
  </Stage>
);

const SceneChalet: React.FC<{ f: number; cam: Cam; niveau: number; nus?: boolean }> = ({ f, cam, niveau, nus }) => (
  <Stage width={W} height={H} cam={cam} look={RC.look} frame={f} {...RC.ombres}>
    <ChaletInonde niveau={niveau} f={f} />
    {nus ? null : (
      <>
        <FauxCastor at={RC.castor} lacet={RC.castorLacet} />
        <FauxHumain at={RC.habitant} lacet={20} chemise="#a8433a" bras />
      </>
    )}
  </Stage>
);

const SceneSentier: React.FC<{ f: number; cam: Cam; x?: number; nus?: boolean }> = ({ f, cam, x = 0, nus }) => (
  <Stage width={W} height={H} cam={cam} look={RS.look} frame={f} {...RS.ombres}>
    <Sentier />
    {nus ? null : (
      <>
        <FauxMule at={RS.ligne.point(x)} lacet={RS.ligne.cap(x)} />
        <FauxHumain at={RS.ligne.point(Math.min(x, 0) - 3.2)} lacet={RS.ligne.cap(x - 3.2)} />
      </>
    )}
  </Stage>
);

const Etiquette: React.FC<{ texte: string }> = ({ texte }) => (
  <div style={{ position: 'absolute', left: 30, top: 30, padding: '8px 18px', background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 30px sans-serif', borderRadius: 8 }}>{texte}</div>
);

/** ribambelle de parachutes qui descend en diagonale vers la prairie (S02) */
const Ribambelle: React.FC<{ f: number }> = ({ f }) => (
  <>
    {Array.from({ length: 11 }, (_, i) => {
      const q = RV.prairie.poses[i % RV.prairie.poses.length];
      const haut = Math.max(0, 6 + i * 11 - f * 0.22);
      return <FauxParachute key={i} at={[q[0] + haut * 0.55 + i * 3, haut, q[2] - haut * 0.9 - i * 6]} f={f} phase={i} pose={haut <= 0 ? 1 : 0} ech={1.5} />;
    })}
  </>
);

/** caisses posées, toiles affaissées, castors qui filent vers le ruisseau (S10) */
const Bilan: React.FC<{ f: number }> = ({ f }) => (
  <>
    {RV.prairie.poses.slice(0, 9).map((q, i) => (
      <FauxParachute key={i} at={q} pose={1} />
    ))}
    {/* une caisse au premier plan (le tiers bas du cadre ne reste pas vide) */}
    <FauxParachute at={[-11.5, 0, 22.5]} pose={1} />
    {[0, 1, 2, 3].map((i) => {
      const de = RV.prairie.poses[i], a = RV.ruisseau.miseALEau;
      const u = Math.min(1, (f * 0.012 + i * 0.22) % 1.2);
      return <FauxCastor key={i} at={[de[0] + (a[0] - de[0]) * u, 0, de[2] + (a[2] - de[2]) * u]} lacet={(Math.atan2(a[0] - de[0], a[2] - de[2]) * 180) / Math.PI} />;
    })}
  </>
);

export const ParachuteTestDecorsNature: React.FC = () => {
  const f = useCurrentFrame();
  const p = getInputProps() as Essai;
  const t = p.f ?? f;
  // ——— mode exploration ———
  if (p.vue === 'vallee')
    return (
      <AbsoluteFill>
        <SceneVallee f={t} cam={p.cam ?? RV.cameras.s02Debut} look={p.look ?? 'doree'} barrage={p.barrage}>
          {p.nus ? null : p.look === 'matin' ? (
            <>
              <Bilan f={t} />
              <FauxCastor at={RV.barrage.castor} lacet={RV.barrage.capAmont} gris />
            </>
          ) : (
            <Ribambelle f={t + 40} />
          )}
        </SceneVallee>
      </AbsoluteFill>
    );
  if (p.vue === 'ciel')
    return (
      <AbsoluteFill>
        <SceneCiel f={t} cam={p.cam ?? RK.cameras.s01} look={p.look ?? 'doree'} altitude={p.altitude} nus={p.nus} />
      </AbsoluteFill>
    );
  if (p.vue === 'chalet')
    return (
      <AbsoluteFill>
        <SceneChalet f={t} cam={p.cam ?? RC.cameras.s03} niveau={p.niveau ?? 0} nus={p.nus} />
      </AbsoluteFill>
    );
  if (p.vue === 'sentier')
    return (
      <AbsoluteFill>
        <SceneSentier f={t} cam={p.cam ?? RS.cameras.large} nus={p.nus} />
      </AbsoluteFill>
    );

  // ——— visite (300 images) ———
  let scene: React.ReactNode;
  let titre: string;
  if (f < 55) {
    titre = 'S01 — CielNuages, heure dorée';
    scene = <SceneCiel f={f} cam={camKeys(f, [[0, RK.cameras.s01], [32, RK.cameras.s01], [50, RK.cameras.s01Haut, E.inOut]])} look="doree" />;
  } else if (f < 105) {
    titre = 'S02 — Vallee, heure dorée, grand recul';
    scene = (
      <SceneVallee f={f} cam={mixCam(RV.cameras.s02Debut, RV.cameras.s02Fin, E.inOut((f - 55) / 49))} look="doree">
        <Ribambelle f={f - 55 + 20} />
      </SceneVallee>
    );
  } else if (f < 150) {
    titre = 'S03 — ChaletInonde, niveau 0 → 1';
    scene = <SceneChalet f={f} cam={mixCam(RC.cameras.s03, RC.cameras.s03Fin, E.inOut((f - 105) / 44))} niveau={kf(f, [[112, 0], [140, 1, E.inOut]])} />;
  } else if (f < 190) {
    titre = 'S05 — Sentier, plein soleil';
    const x = kf(f, [[150, -9], [166, 0, E.out], [174, 0], [189, 16, E.in]]);
    scene = <SceneSentier f={f} cam={f < 166 ? RS.cameras.large : f < 174 ? RS.cameras.caisse : RS.cameras.fuite} x={x} />;
  } else if (f < 235) {
    titre = 'S10 — Vallee, matin';
    scene = (
      <SceneVallee f={f} cam={f < 215 ? RV.cameras.s10 : RV.cameras.s10Large} look="matin">
        <Bilan f={f - 190} />
      </SceneVallee>
    );
  } else if (f < 260) {
    titre = 'S11 — CielNuages, matin';
    scene = <SceneCiel f={f} cam={mixCam(RK.cameras.s11, RK.cameras.s11Plongee, E.inOut(Math.max(0, (f - 245) / 14)))} look="matin" altitude={kf(f, [[235, 520], [259, 300]])} />;
  } else {
    titre = 'S11 — Vallee, matin : atterrissage puis barrage neuf';
    scene =
      f < 274 ? (
        <SceneVallee f={f} cam={RV.cameras.s11Pose} look="matin">
          <FauxParachute at={[0, Math.max(0, (270 - f) * 0.5), 0]} f={f} pose={f >= 270 ? 1 : 0} />
          <FauxCastor at={[0.2, 0, 1.4]} gris />
        </SceneVallee>
      ) : (
        <SceneVallee f={f} cam={RV.cameras.s11Barrage} look="matin" barrage={kf(f, [[274, 0], [294, 1]])}>
          <FauxCastor at={RV.barrage.castor} lacet={RV.barrage.capAmont + 150} gris />
          <FauxCastor at={RV.barrage.castor2} lacet={RV.barrage.capAmont} />
        </SceneVallee>
      );
  }
  return (
    <AbsoluteFill>
      {scene}
      <Etiquette texte={titre} />
    </AbsoluteFill>
  );
};
