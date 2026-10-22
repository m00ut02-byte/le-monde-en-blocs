import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane } from '../marque';
import { Plaine, Butte, REPERES_PAYSAGE, lookPaysage } from './decors/index';
import { Termite } from './persos/index';
import { RangeesPyramides } from './miniature/Pyramides';
import { COULEURS, Lettres, PastilleSerie, SERIE_ANIMAUX, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 12 « les termites et leurs 4 000 pyramides » : image fixe 1080 × 1920,
// composition TermitesMiniature. Le termite en gros plan, fier (action `fier`), au sommet de la butte du premier
// plan, visage de 3/4 éclairé par le soleil bas (soleil derrière la caméra) ; derrière lui l'océan de buttes dorées
// qui se prolonge à l'horizon par des rangées de pyramides à gradins. Titre « 4 000 PYRAMIDES / FAITES PAR DES
// TERMITES », pastille ANIMAUX. L'essentiel dans le carré central (y 420-1500).
// Le termite (échelle macro, 1 u = 1 cm) est posé grossi (`ECH`) dans la plaine (1 u = 1 m) : héros de l'image.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts TermitesMiniature out/blocs/termites/miniature/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** taille du termite dans la plaine (1 = 1 cm réel ; 25 = 30 cm) */
  ech: 0.25,
  /** recul horizontal de la caméra (m), hauteur au-dessus du sommet, écart au soleil (degrés) */
  recul: 1.15, haut: 0.2, ecart: 38,
  /** inclinaison du regard (degrés, < 0 = vers le bas), fov */
  tangage: -2.2, fov: 30,
  /** le termite tourne la tête de `tete` degrés hors de l'axe caméra (3/4) */
  tete: 28, l: 44,
  /** pyramides : hauteur (m), distance de la 1re rangée (m) */
  pyrH: 80, pyrD: 1000,
  expo: 1, fill: 0.5,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const LOOK_BASE = lookPaysage('dore');
const LOOK: Look = { ...LOOK_BASE, exposure: LOOK_BASE.exposure * CFG.expo, contrast: LOOK_BASE.contrast + 0.08, saturation: LOOK_BASE.saturation + 0.1, vignette: 0.42 };

// Géométrie de la prise de vue
const T: V3 = REPERES_PAYSAGE.sommet;
const sx = LOOK.sunDir[0];
const sz = LOOK.sunDir[2];
const sn = Math.hypot(sx, sz) || 1;
const a = (CFG.ecart * Math.PI) / 180;
// direction horizontale vers la caméra : vers le soleil, décalée de `ecart`
const dir: [number, number] = [(sx / sn) * Math.cos(a) - (sz / sn) * Math.sin(a), (sx / sn) * Math.sin(a) + (sz / sn) * Math.cos(a)];
const POS: V3 = [T[0] + dir[0] * CFG.recul, T[1] + CFG.haut, T[2] + dir[1] * CFG.recul];
const tg = Math.tan((CFG.tangage * Math.PI) / 180);
const CIBLE: V3 = [POS[0] - dir[0] * 100, POS[1] + tg * 100, POS[2] - dir[1] * 100];
const CAM: Cam = { pos: POS, target: CIBLE, fov: CFG.fov, focus: CFG.recul, bokeh: 3.5 };
// le termite regarde vers la caméra, tourné de `tete` degrés (3/4)
const YAW = (Math.atan2(dir[0], dir[1]) * 180) / Math.PI + CFG.tete;

// rangées de pyramides au loin, dans l'axe du regard (éventail)
const PYRAMIDES: [number, number][] = (() => {
  const out: [number, number][] = [];
  const rangs = [CFG.pyrD, CFG.pyrD * 1.35, CFG.pyrD * 1.75];
  rangs.forEach((d, r) => {
    const nb = 7 + r * 2;
    for (let i = 0; i < nb; i++) {
      const lat = (i - (nb - 1) / 2) * CFG.pyrH * 3.4 + (r % 2) * CFG.pyrH * 1.7;
      // perpendiculaire à dir : (-dir.z, dir.x)
      out.push([T[0] - dir[0] * d - dir[1] * lat, T[2] - dir[1] * d + dir[0] * lat]);
    }
  });
  return out;
})();

// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['4 000 PYRAMIDES', 'FAITES PAR DES TERMITES'];
const TITRE_HAUT = 440;
const LARGEUR_MAX = 990;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 16, couleur: COULEURS.jaune, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 10, couleur: COULEURS.blanc, rot: 1.2 },
].map((l) => ({ ...l, px: pxQuiTient(l.texte, l.px, LARGEUR_MAX) }));

const Titre: React.FC = () => (
  <div style={{ position: 'absolute', left: 0, width: W, top: TITRE_HAUT, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    {LIGNES.map((l, i) => {
      const c = Math.max(4, Math.round(l.px * 0.5));
      return (
        <div
          key={i}
          style={{
            marginTop: i === 0 ? 0 : Math.round(l.px * 1.2),
            display: 'flex',
            justifyContent: 'center',
            transform: `rotate(${l.rot}deg)`,
            transformOrigin: '50% 90%',
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(40,16,4,0.7)) drop-shadow(0 0 ${c * 5}px rgba(40,16,4,0.45))`,
          }}
        >
          <Lettres texte={l.texte} px={l.px} couleur={l.couleur} contour={c} couleurContour={COULEURS.encre} relief={Math.round(l.px * 0.75)} couleurRelief={COULEURS.relief} reflet />
        </div>
      );
    })}
  </div>
);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const TermitesMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const f = 60;
  return (
    <AbsoluteFill style={{ background: LOOK.horizon }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={f} shadowSize={3} shadowCenter={T}>
        <Plaine f={f} look="dore" densite={0.12} sauf={[REPERES_PAYSAGE.buttePremierPlan]} degager={REPERES_PAYSAGE.degager} centre={[T[0] - dir[0] * 20, 0, T[2] - dir[1] * 20]} />
        <Butte f={f} look="dore" croissance={1} />
        <RangeesPyramides centres={PYRAMIDES} hauteur={CFG.pyrH} />
        <group position={T} scale={CFG.ech}>
          <Termite f={CFG.l} action="fier" at={[0, 0, 0]} yaw={YAW} graine="mini" />
        </group>
        {/* débouché chaud sur le visage */}
        <pointLight position={[POS[0], POS[1] + 0.3, POS[2]]} color="#ffd6a8" intensity={CFG.fill} distance={4} decay={1.5} />
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Titre />
          <PastilleSerie f={0} {...SERIE_ANIMAUX} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
