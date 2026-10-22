import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane } from '../marque';
import { PoissonGlobe } from '../persos/PoissonGlobe';
import { FondMarin, LOOK_MER_JOUR } from './decors/index';
import { COULEURS, Lettres, PastilleSerie, SERIE_ANIMAUX, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 9 « Ce poisson dessine des cercles parfaits sous la mer » : image fixe 1080 × 1920,
// composition PoissonGlobeMiniature. Une seule scène 3D, nette partout (bokeh 0) :
// le grand cercle parfait (rayons, labyrinthe, éclats de coquillages, caustiques) en plongée trois-quarts, et au premier
// plan le petit poisson-globe mâle, tout près de la caméra (≈ 45 % de la largeur), incliné vers elle, qui la regarde
// fièrement (action « camera », sourire), éclairé par une lumière chaude d'appoint. Titre « IL A DESSINÉ / ÇA ? ».
// L'essentiel tient dans le carré central (y 420-1500).
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts PoissonGlobeMiniature out/blocs/poissonglobe/publication/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra (plongée ≈ 34°) sur le cercle centré à l'origine */
  camX: 0, camY: 19, camZ: 29, visX: 0, visY: 0, visZ: 1.5, fov: 50,
  /** poisson : distance à la caméra le long de l'axe, décalages écran (unités, + = droite / bas) */
  pD: 3.9, pDx: 0.25, pDy: 0.42, pYaw: 14, pPitch: 30, pF: 16, joues: 0.25,
  /** lumière */
  expo: 1.0, chaud: 2.8,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [CFG.camX, CFG.camY, CFG.camZ], target: [CFG.visX, CFG.visY, CFG.visZ], fov: CFG.fov, bokeh: 0 };
const LOOK: Look = {
  ...LOOK_MER_JOUR,
  exposure: (LOOK_MER_JOUR.exposure ?? 1) * CFG.expo,
  contrast: (LOOK_MER_JOUR.contrast ?? 0) + 0.08,
  saturation: (LOOK_MER_JOUR.saturation ?? 0) + 0.08,
  vignette: 0.5,
};

// place du poisson : sur l'axe de visée, à pD de la caméra, décalé dans le plan de l'image
function placePoisson(): V3 {
  const [cx, cy, cz] = CAM.pos;
  const [tx, ty, tz] = CAM.target;
  let fx = tx - cx, fy = ty - cy, fz = tz - cz;
  const n = Math.hypot(fx, fy, fz);
  fx /= n; fy /= n; fz /= n;
  // droite = avant × haut monde ; haut = droite × avant
  let rx = -fz, rz = fx;
  const rn = Math.hypot(rx, rz);
  rx /= rn; rz /= rn;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  return [cx + CFG.pD * fx + CFG.pDx * rx - CFG.pDy * ux, cy + CFG.pD * fy - CFG.pDy * uy, cz + CFG.pD * fz + CFG.pDx * rz - CFG.pDy * uz];
}
const AT_P = placePoisson();
const rad = (d: number) => (d * Math.PI) / 180;

const Heros: React.FC = () => (
  <group position={AT_P} rotation={[-rad(CFG.pPitch), rad(CFG.pYaw), 0]}>
    <PoissonGlobe f={CFG.pF} at={[0, 0, 0]} yaw={0} variante="male" action="camera" cap={0} joues={CFG.joues} sable={false} bulles={false} graine="mini9" />
    {/* clé chaude depuis la caméra (un peu à droite, un peu haut) et liseré doré derrière */}
    <pointLight position={[0.9, 1.1, 1.8]} color="#ffc98f" intensity={CFG.chaud} distance={5} decay={1.4} />
    <pointLight position={[-1.0, 0.8, -1.4]} color="#ffe6a8" intensity={1.4} distance={4} decay={1.4} />
  </group>
);

// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['IL A DESSINÉ', 'ÇA ?'];
const TITRE_HAUT = 440;
const LARGEUR_MAX = 960;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 12, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 22, couleur: COULEURS.jaune, rot: 2 },
].map((l) => ({ ...l, px: pxQuiTient(l.texte, l.px, LARGEUR_MAX) }));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 0.9),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(0,20,30,0.7)) drop-shadow(0 0 ${c * 6}px rgba(0,20,30,0.45))`,
          }}
        >
          <Lettres texte={l.texte} px={l.px} couleur={l.couleur} contour={c} couleurContour={COULEURS.encre} relief={Math.round(l.px * 0.75)} couleurRelief={COULEURS.relief} reflet />
        </div>
      );
    })}
  </div>
);

/** voile sombre sous le titre */
const Assise: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 160, width: W, height: 560, background: 'linear-gradient(180deg, rgba(4,24,32,0) 0%, rgba(4,24,32,0.5) 30%, rgba(4,24,32,0.42) 70%, rgba(4,24,32,0) 100%)' }} />
);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
    <div style={{ position: 'absolute', left: 0, top: 1570, width: 1080, height: 350, background: 'rgba(255,43,214,0.18)' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const PoissonGlobeMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  return (
    <AbsoluteFill style={{ background: '#123c48' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} shadowSize={30} shadowCenter={[0, 0, 0]}>
        <FondMarin f={60} cercles={[{ progres: 1, deco: 1, efface: 0, centre: 0.6 }]} />
        <Heros />
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <PastilleSerie f={0} {...SERIE_ANIMAUX} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
