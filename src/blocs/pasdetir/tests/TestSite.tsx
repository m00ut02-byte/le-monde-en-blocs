import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { camKeys, Cam } from '../../kit/camera';
import { SolPasDeTir, LOOKS_SITE, REPERES_SITE as R } from '../decors/Site';
import { FUSEE } from '../decors/fusee';

// Banc d'essai de la brique site (300 images) : plan large ; dalle qui se fend en cratère fumant (S02) puis rembobinage ;
// écorché, tranchée creusée, déflecteur posé (clac), eau au fond ; plage ; orage ; coucher. Fusée bouche-trou (cylindre 6 × 62 m).

const seg = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));

const FuseeBoucheTrou: React.FC = () => (
  <mesh position={[FUSEE.x, FUSEE.hauteur / 2 + 0.02, FUSEE.z]} castShadow receiveShadow>
    <cylinderGeometry args={[FUSEE.rayon, FUSEE.rayon, FUSEE.hauteur, 24]} />
    <meshStandardMaterial color="#c8c4b8" roughness={0.6} />
  </mesh>
);

export const PasDeTirTestSite: React.FC = () => {
  const f = useCurrentFrame();
  const cratere = f < 92 ? seg(f, 34, 86) : 1 - seg(f, 92, 98);
  const ecorche = seg(f, 102, 116);
  const tranchee = seg(f, 116, 158);
  const deflecteur = seg(f, 158, 172);
  const eauTranchee = seg(f, 178, 196);
  const look = f < 232 ? 'jour' : f < 264 ? 'orage' : 'coucher';
  const C = R.cameras;
  const cam: Cam = camKeys(f, [
    [0, C.large],
    [26, C.large],
    [32, C.dalle],
    [98, C.dalle],
    [104, C.coupe],
    [172, C.coupe],
    [178, C.tranchee],
    [200, C.tranchee],
    [204, C.plage],
    [230, C.plage],
    [234, C.large],
    [262, C.large],
    [266, C.final],
  ]);
  const ombres = f < 30 ? R.ombres.large : f < 100 ? R.ombres.dalle : f < 175 ? R.ombres.coupe : f < 202 ? R.ombres.tranchee : f < 232 ? R.ombres.plage : f < 264 ? R.ombres.large : R.ombres.final;
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={cam} look={LOOKS_SITE[look]} frame={f} shadowSize={ombres}>
        <SolPasDeTir f={f} tranchee={tranchee} ecorche={ecorche} deflecteur={deflecteur} cratere={tranchee > 0 ? 0 : cratere} eauTranchee={eauTranchee} look={look} />
        <FuseeBoucheTrou />
      </Stage>
    </AbsoluteFill>
  );
};
