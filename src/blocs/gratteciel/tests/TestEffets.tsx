import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { Cam } from '../../kit/camera';
import { Stage } from '../../kit/Stage';
import { ETE } from '../../kit/saisons';
import { deformePoint, EtatDeformation, HAUTEUR_ETAGE, NB_ETAGES, SuitTour } from '../decors/deformation';
import { Eclair, EtoilesMalDeMer, Fissures, Poussiere, Tourbillons, Vent } from '../objets/Effets';

// Banc d'essai de la brique « effets » (300 images, 6 plans de 50) autour d'un PAVÉ BOUCHE-TROU de 40 × 400 × 40 m
// qui plie et tremble avec decors/deformation.ts (la vraie tour est faite par la brique « tour »).
// 0 Vent (la tour plie) · 1 Tourbillons vus de côté (elle tremble) · 2 Tourbillons en plongée qui se brisent ·
// 3 Éclair sur le paratonnerre · 4 Fissures + poussière au pied · 5 Mal de mer au-dessus d'une tête (au sommet).

const N = 50;
const LOOK = { ...ETE, fogNear: 1500, fogFar: 4000 };
const lis = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const Pave: React.FC<{ etat: EtatDeformation }> = ({ etat }) => (
  <>
    {Array.from({ length: NB_ETAGES }, (_, n) => {
      const y = n * HAUTEUR_ETAGE + HAUTEUR_ETAGE / 2;
      return (
        <SuitTour key={n} y={y} etat={etat}>
          <mesh position={[0, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[40, HAUTEUR_ETAGE, 40]} />
            <meshStandardMaterial color={n % 2 ? '#b4afa4' : '#a59f95'} roughness={0.9} />
          </mesh>
        </SuitTour>
      );
    })}
    <SuitTour y={412} etat={etat}>
      <mesh position={[0, 412, 0]}>
        <boxGeometry args={[0.8, 24, 0.8]} />
        <meshStandardMaterial color="#6d6a66" roughness={0.6} />
      </mesh>
    </SuitTour>
    <mesh position={[0, -0.5, 0]} receiveShadow>
      <boxGeometry args={[1200, 1, 1200]} />
      <meshStandardMaterial color="#7d8f5e" roughness={1} />
    </mesh>
  </>
);

export const GratteCielTestEffets: React.FC = () => {
  const f = useCurrentFrame();
  const k = Math.min(5, Math.floor(f / N));
  const l = f - k * N;
  let etat: EtatDeformation = { f };
  let cam: Cam = { pos: [0, 220, 760], target: [0, 205, 0], fov: 42 };
  let effets: React.ReactNode = null;
  let extra: React.ReactNode = null;
  if (k === 0) {
    etat = { f, plie: 0.8 * lis(5, 40, l) };
    effets = <Vent f={f} force={lis(0, 12, l)} etat={etat} />;
  } else if (k === 1) {
    etat = { f, plie: 0.25, tremble: 1 };
    cam = { pos: [70, 220, 760], target: [70, 205, 0], fov: 42 };
    effets = (
      <>
        <Vent f={f} force={0.5} etat={etat} />
        <Tourbillons f={f} force={1} etat={etat} />
      </>
    );
  } else if (k === 2) {
    const brise = lis(14, 38, l);
    etat = { f, tremble: 1 - brise };
    cam = { pos: [90, 760, 230], target: [95, 380, -10], fov: 50 };
    effets = <Tourbillons f={f} force={1} brise={brise} vue="dessus" etat={etat} />;
  } else if (k === 3) {
    etat = { f, plie: 0.1 };
    cam = { pos: [10, 395, 300], target: [0, 455, 0], fov: 50 };
    effets = <Eclair t={(l - 4) / 40} etat={etat} />;
  } else if (k === 4) {
    cam = { pos: [6, 26, 80], target: [0, 22, 0], fov: 45 };
    effets = (
      <>
        <Fissures t={l / 34} face="avant" etat={etat} />
        <Poussiere f={l} depart={[8, 22]} origine={[0, 8, 21]} etendue={[16, 3, 1]} direction={[0, 0.3, 1]} pesanteur={4} etat={etat} />
      </>
    );
  } else {
    etat = { f, balance: 1 };
    const tete = deformePoint([0, 401.95, 10], etat);
    cam = { pos: [tete[0] + 0.6, tete[1] + 0.5, 16.5], target: [tete[0], tete[1] - 0.3, 10], fov: 40 };
    extra = (
      <SuitTour y={400} etat={etat}>
        <mesh position={[0, 400.75, 10]}>
          <boxGeometry args={[0.5, 1.5, 0.3]} />
          <meshStandardMaterial color="#3d6fb0" roughness={0.8} />
        </mesh>
        <mesh position={[0, 401.7, 10]}>
          <boxGeometry args={[0.45, 0.45, 0.45]} />
          <meshStandardMaterial color="#9fcf8a" roughness={0.8} />
        </mesh>
      </SuitTour>
    );
    effets = <EtoilesMalDeMer f={f} at={tete} intensite={lis(0, 14, l)} />;
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOK} shadowSize={260} shadowCenter={[0, 150, 0]} frame={f}>
        <Pave etat={etat} />
        {extra}
        {effets}
      </Stage>
    </AbsoluteFill>
  );
};
