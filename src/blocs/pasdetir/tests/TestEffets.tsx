import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { Cam } from '../../kit/camera';
import { Stage } from '../../kit/Stage';
import { LOOKS_SITE } from '../decors/site/reperes';
import { EtatFusee, FUSEE } from '../decors/fusee';
import { SuitFusee } from '../decors/SuitFusee';
import { Debris, Deluge, EclairPasDeTir, Flamme, GlobeElan, Hydrogene, OndesSon, Vapeur, camGlobeElan, LOOK_GLOBE_ELAN } from '../objets/Effets';

// Banc d'essai de la brique « effets » (300 images, 6 plans de 50) avec une fusée BOUCHE-TROU (cylindre 6 × 62 m via
// SuitFusee) et une dalle / tranchée BOUCHE-TROU aux cotes du contrat (les vraies sont faites par « fusee » et « site »).
// 0 dalle pleine : flamme 'dalle' + débris · 1 écorché : flamme 'deflecteur' qui s'allonge · 2 flamme 'libre' qui
// toussote + ondes (s'éteignent) · 3 déluge + vapeur 'les2' qui gonfle · 4 hydrogène (fuite puis brûle) puis éclair ·
// 5 globe : rotation + flèche.

const N = 50;
const LOOK = LOOKS_SITE.jour; // look « jour » de la brique site (soleil chaud)
const lis = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const Boite: React.FC<{ x: [number, number]; y: [number, number]; z: [number, number]; c: string }> = ({ x, y, z, c }) => (
  <mesh position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]} castShadow receiveShadow>
    <boxGeometry args={[x[1] - x[0], y[1] - y[0], z[1] - z[0]]} />
    <meshStandardMaterial color={c} roughness={0.95} />
  </mesh>
);

const SABLE = '#c8b48a', BETON = '#b3aea4', TABLE = '#9c978e', ACIER = '#6f6a66';
const Sol: React.FC<{ tranchee: boolean }> = ({ tranchee }) =>
  !tranchee ? (
    <>
      <Boite x={[-90, 70]} y={[-30, -0.05]} z={[-120, 0]} c={SABLE} />
      <Boite x={[-30, 30]} y={[-2, 0]} z={[-40, -0.03]} c={BETON} />
    </>
  ) : (
    <>
      <Boite x={[-90, 70]} y={[-30, -14]} z={[-120, 0]} c={SABLE} />
      <Boite x={[8, 70]} y={[-14, -0.05]} z={[-120, 0]} c={SABLE} />
      <Boite x={[-55, 8]} y={[-14, -0.05]} z={[-120, -17]} c={SABLE} />
      <Boite x={[-90, -55]} y={[-14, -0.05]} z={[-120, -17]} c={SABLE} />
      <Boite x={[-90, -55]} y={[-14, -0.05]} z={[-3, 0]} c={SABLE} />
      {/* fossé en pente au bout de la tranchée */}
      <mesh position={[-72, -9, -10]} rotation={[0, 0, -0.3]} receiveShadow>
        <boxGeometry args={[36, 2, 13.9]} />
        <meshStandardMaterial color={SABLE} roughness={0.95} />
      </mesh>
      <Boite x={[-30, 30]} y={[-2, 0]} z={[-40, -18]} c={BETON} />
      <Boite x={[8, 30]} y={[-2, 0]} z={[-18, -0.03]} c={BETON} />
      <Boite x={[-30, -8]} y={[-2, 0]} z={[-18, -17]} c={BETON} />
      <Boite x={[-8, 8]} y={[-2, 0.02]} z={[-17.98, -14]} c={TABLE} />
      <Boite x={[-8, 8]} y={[-2, 0.02]} z={[-6, -2.53]} c={TABLE} />
      <Boite x={[-8, -4]} y={[-2, 0.02]} z={[-14, -6]} c={TABLE} />
      <Boite x={[4, 8]} y={[-2, 0.02]} z={[-14, -6]} c={TABLE} />
      {[[-7, -15], [7, -15], [-7, -5], [7, -5]].map(([x, z], i) => (
        <Boite key={i} x={[x - 1, x + 1]} y={[-13.98, -2.02]} z={[z - 1, z + 1]} c={TABLE} />
      ))}
      {/* déflecteur : rampe de (4 ; −2,5) à (−10 ; −13,5), dessus de la boîte sur la ligne */}
      <mesh position={[-3 + 0.3 * Math.sin(Math.atan2(11, 14)), -8 - 0.3 * Math.cos(Math.atan2(11, 14)), -10]} rotation={[0, 0, Math.atan2(11, 14)]} castShadow receiveShadow>
        <boxGeometry args={[Math.hypot(14, 11), 0.6, 13.9]} />
        <meshStandardMaterial color={ACIER} roughness={0.6} metalness={0.3} />
      </mesh>
    </>
  );

const FuseeBoucheTrou: React.FC<{ etat: EtatFusee }> = ({ etat }) => (
  <SuitFusee etat={etat}>
    <mesh position={[0, 32.5, 0]} castShadow>
      <cylinderGeometry args={[FUSEE.rayon, FUSEE.rayon, 59, 16]} />
      <meshStandardMaterial color="#c4c0b4" roughness={0.8} />
    </mesh>
    <mesh position={[0, 30, 0]}>
      <cylinderGeometry args={[FUSEE.rayon + 0.04, FUSEE.rayon + 0.04, 3, 16]} />
      <meshStandardMaterial color="#d0732e" roughness={0.8} />
    </mesh>
    <mesh position={[0, 1.6, 0]} castShadow>
      <cylinderGeometry args={[FUSEE.rayon, FUSEE.rayon * 0.85, 2.8, 16]} />
      <meshStandardMaterial color="#4a4644" roughness={0.7} />
    </mesh>
    {FUSEE.tuyeres.map((t, i) => (
      <mesh key={i} position={[t[0], 0.6, t[2]]}>
        <cylinderGeometry args={[0.45, 0.8, 1.2, 8]} />
        <meshStandardMaterial color="#3a3634" roughness={0.6} />
      </mesh>
    ))}
  </SuitFusee>
);

export const PasDeTirTestEffets: React.FC = () => {
  const f = useCurrentFrame();
  const k = Math.min(5, Math.floor(f / N));
  const l = f - k * N;
  let etat: EtatFusee = { f };
  let cam: Cam = { pos: [34, 22, 70], target: [0, 14, -10], fov: 50 };
  let tranchee = false;
  let effets: React.ReactNode = null;
  if (k === 0) {
    etat = { f, tremble: 0.5 };
    effets = (
      <>
        <Flamme f={f} etat={etat} force={lis(0, 8, l)} mode="dalle" />
        <Debris f={f} t={(l - 4) / 40} etat={etat} />
      </>
    );
  } else if (k === 1) {
    tranchee = true;
    cam = { pos: [-38, -4, 250], target: [-38, -5, -10], fov: 40 }; // profil par l'écorché : rampe ET sortie
    effets = <Flamme f={f} etat={etat} force={lis(0, 30, l)} mode="deflecteur" />;
  } else if (k === 2) {
    etat = { f, tremble: 1, decolle: 0.3 };
    cam = { pos: [30, 26, 85], target: [0, 18, -10], fov: 50 };
    effets = (
      <>
        <Flamme f={f} etat={etat} force={0.8} mode="libre" toussote={1} />
        <OndesSon f={f} force={1} eteint={lis(28, 46, l)} etat={etat} />
      </>
    );
  } else if (k === 3) {
    // 0-24 : déluge seul (plan moyen puis plan large, bras compris) ; 25-49 : la vapeur gonfle (look jour)
    tranchee = true;
    const vap = l >= 25;
    cam = !vap && l < 12 ? { pos: [14, 9, 46], target: [-1, 0, -10], fov: 50 } : !vap ? { pos: [-8, 30, 120], target: [-10, 2, -10], fov: 50 } : { pos: [-20, 28, 150], target: [-24, 14, -10], fov: 55 };
    effets = (
      <>
        <Deluge f={f} debit={vap ? 1 : lis(0, 6, l)} bras={[[7, 20, -10], [7, 38, -10]]} />
        <Vapeur f={f} quantite={vap ? lis(25, 47, l) : 0} sortie="les2" />
      </>
    );
  } else if (k === 4) {
    tranchee = true;
    if (l < 30) {
      cam = { pos: [10, 3, 26], target: [0, 0, -10], fov: 50 };
      effets = <Hydrogene f={f} fuite={lis(0, 8, l)} brule={lis(12, 29, l)} etat={etat} />;
    } else {
      cam = { pos: [20, 40, 120], target: [0, 50, -10], fov: 55 };
      effets = <EclairPasDeTir t={(l - 31) / 20} />;
    }
  } else {
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={1080} height={1920} cam={camGlobeElan(1)} look={LOOK_GLOBE_ELAN} frame={f}>
          <GlobeElan f={f} rotation={lis(0, 49, l)} fleche={lis(8, 40, l)} />
        </Stage>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOK} shadowSize={140} shadowCenter={[-10, 0, -10]} frame={f}>
        <Sol tranchee={tranchee} />
        <FuseeBoucheTrou etat={etat} />
        {effets}
      </Stage>
    </AbsoluteFill>
  );
};
