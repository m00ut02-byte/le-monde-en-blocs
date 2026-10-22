import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane, LUMIERE_MONDO, MondoGuide } from '../marque';
import { Detroit, MurBlocs, REPERES_DETROIT as RD, lookDetroit } from './decors/index';
import { COULEURS, Lettres, PastilleSerie, SERIE_ET_SI, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 13 « Et si on bouchait le détroit de Gibraltar ? » : image fixe 1080 × 1920,
// composition GibraltarMiniature. Le détroit à l'époque « ancien » (océan à l'ouest, bassin vide à l'est) vu d'au-dessus
// de l'Atlantique : le GRAND mur de blocs (MurBlocs, 47 posés) en diagonale au centre, l'Atlantique bleu qui bute dessous,
// au-dessus le trou sec (pente ocre, sel blanc, petit lac turquoise triché). Mondo debout sur le mur, joyeux.
// Titre « ET SI ON VIDAIT / LA MÉDITERRANÉE ? », pastille ET SI… ?. L'essentiel dans le carré central (y 420-1500).
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts GibraltarMiniature out/blocs/gibraltar/miniature/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra (détroit : 1 u = 10 m), au-dessus de l'Atlantique, regard vers le bassin vide à l'est */
  cx: -620, cy: 430, cz: 420, tx: 330, ty: -110, tz: -170, fov: 42,
  /** Mondo debout sur le mur : z du bloc, taille (1 = 1,5 u) */
  mz: 60, mt: 52,
  /** lac turquoise au fond : x, z, rayon */
  lx: 820, lz: -60, lr: 120,
  expo: 1,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [CFG.cx, CFG.cy, CFG.cz], target: [CFG.tx, CFG.ty, CFG.tz], fov: CFG.fov };
const LOOK_BASE = lookDetroit('soleil', CAM);
const LOOK: Look = { ...LOOK_BASE, exposure: LOOK_BASE.exposure * CFG.expo, contrast: LOOK_BASE.contrast + 0.1, saturation: LOOK_BASE.saturation + 0.15, vignette: 0.4 };
const MONDO_AT: V3 = [0, RD.mur.haut + CFG.mt * 0.75, CFG.mz];
const LAC_Y = RD.hauteurSol(CFG.lx, CFG.lz, 'ancien') + 1.5;


// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['ET SI ON VIDAIT', 'LA MÉDITERRANÉE ?'];
const TITRE_HAUT = 440;
const LARGEUR_MAX = 990;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 16, couleur: COULEURS.jaune, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 13, couleur: COULEURS.blanc, rot: 1.2 },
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
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(6,20,40,0.7)) drop-shadow(0 0 ${c * 5}px rgba(6,20,40,0.45))`,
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

export const GibraltarMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const f = 60;
  return (
    <AbsoluteFill style={{ background: LOOK.horizon }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={f} shadowSize={900} shadowCenter={[150, 0, 0]}>
        <Detroit f={f} epoque="ancien" courant={1} cargos={false} />
        <MurBlocs f={f} blocs={47} />
        {/* petit lac salé turquoise tout au fond du trou (triche) */}
        <mesh position={[CFG.lx, LAC_Y, CFG.lz]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[CFG.lr, 10]} />
          <meshStandardMaterial color="#3fd6d0" emissive="#1a8f9a" emissiveIntensity={0.35} roughness={0.15} metalness={0.1} />
        </mesh>
        <MondoGuide
          f={f}
          cam={CAM}
          monde={{ at: MONDO_AT, taille: CFG.mt }}
          retard={0}
          verve={0}
          lumiere={LUMIERE_MONDO.desert}
          expression="joie"
          graine="affiche"
        />
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Titre />
          <PastilleSerie f={0} {...SERIE_ET_SI} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
