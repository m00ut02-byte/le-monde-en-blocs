import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { V3 } from '../kit/camera';
import { Filigrane, LUMIERE_MONDO, MondoGuide } from '../marque';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, orbiteMaison } from '../maison/decors/index';
import { PlomberieMaison, SousJardin } from './decors/index';
import { HookMaison, PastilleSerie, SERIE_CHANTIERS, largeursHookMaison } from './habillage/index';
import type { LigneHookMaison } from './habillage/index';

// MINIATURE (couverture) de la vidéo 15 « Comment un trou devient des toilettes » : image fixe 1080 × 1920,
// composition ToilettesMiniature. Même maison que la vidéo 14 mais vue PLUS BAS et PLUS DE CÔTÉ (depuis la coupe x = +4),
// pour que le circuit saute aux yeux et que les deux vignettes se distinguent dans la grille : WC dans la salle de bain
// ouverte, colonne qui sort du toit, tuyau qui file sous le jardin, fosse septique en coupe (dépôt, eau, croûte,
// bactéries), drains de gravier, eau qui s'éclaircit jusqu'à la nappe bleue. Mondo content sur la pelouse.
// Titre « UN TROU → / DES TOILETTES » (flèche et TOILETTES en jaune), pastille CHANTIERS. L'essentiel dans y 420-1500.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts ToilettesMiniature out/blocs/toilettes/miniature/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra en orbite (1 u = 1 m) : cible, azimut (0 = de face, 90 = depuis la coupe x = +4), élévation, distance, fov */
  tx: 3.0, ty: 1.5, tz: 3.0, az: 56, el: 7, d: 20.5, fov: 40,
  /** Mondo : x, z (sur la pelouse, entre la maison et la fosse), taille (1 = 1,5 m) */
  mx: 3.4, mz: 4.4, mt: 0.72,
  /** image de l'horloge */
  f: 140,
  /** haut du titre (px) */
  th: 420,
  expo: 1,
  bact: 0.6,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM = orbiteMaison([CFG.tx, CFG.ty, CFG.tz], CFG.az, CFG.el, CFG.d, CFG.fov);
const LOOK_BASE = LOOKS_MAISON.printemps;
const LOOK: Look = { ...LOOK_BASE, exposure: LOOK_BASE.exposure * CFG.expo, contrast: LOOK_BASE.contrast + 0.08, saturation: LOOK_BASE.saturation + 0.12, vignette: 0.4 };
const MONDO_AT: V3 = [CFG.mx, 0.035 + CFG.mt * 0.75, CFG.mz];

// ---------------------------------------------------------------------------------------------
// Titre : « UN TROU → » / « DES TOILETTES »
// ---------------------------------------------------------------------------------------------

const LARGEUR_MAX = 930;
const tenir = (l: LigneHookMaison): LigneHookMaison => {
  const w = largeursHookMaison([l])[0];
  if (w <= LARGEUR_MAX) return l;
  const k = LARGEUR_MAX / w;
  return { ...l, px: Math.floor(l.px * k), mots: l.mots.map((m) => (m.px ? { ...m, px: Math.floor(m.px * k) } : m)) };
};
export const TITRE_MINIATURE: LigneHookMaison[] = [
  { mots: [{ texte: 'UN' }, { texte: 'TROU' }, { texte: '→', cle: true }], px: 16, rot: -2 },
  { mots: [{ texte: 'DES', px: 11 }, { texte: 'TOILETTES', cle: true }], px: 17, rot: 1.5 },
].map(tenir);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
  </AbsoluteFill>
);

export const ToilettesMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const f = CFG.f;
  return (
    <AbsoluteFill style={{ background: LOOK.horizon }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={f} shadowSize={18} shadowCenter={[2, 0, 3]}>
        <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} coupe={1} lumiereFenetres={0.6} />
        <InterieurMaison f={f} look="printemps" />
        <PlomberieMaison f={f} cuvette={1} siphon={1} ventilation={1} rouleau={1} />
        <SousJardin f={f} tuyau={1} fosse={1} couches={1} bacteries={CFG.bact} drains={1} suintement={1} filtration={1} />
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
          <HookMaison f={40} lignes={TITRE_MINIATURE} sortie={100000} coupe={100000} haut={CFG.th} cx={540} />
          <PastilleSerie f={0} {...SERIE_CHANTIERS} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
