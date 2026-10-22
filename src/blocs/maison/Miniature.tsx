import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { V3 } from '../kit/camera';
import { Filigrane, LUMIERE_MONDO, MondoGuide } from '../marque';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, orbiteMaison } from './decors/index';
import { HookMaison, PastilleSerie, SERIE_CHANTIERS, largeursHookMaison } from './habillage/index';
import type { LigneHookMaison } from './habillage/index';

// MINIATURE (couverture) de la vidéo 14 « Comment quatre murs deviennent une maison » : image fixe 1080 × 1920,
// composition MaisonMiniature. Image TRICHE composée : la maison complète, ouverte en coupe, au soleil de printemps, sur
// son terrain en bloc-diagramme, vue de 3/4 avant-droite pour montrer d'un coup d'œil toutes les « pièces cachées » :
// fondations sous la limite du gel (pointillés bleus), bande étanche, tuiles, gouttière + descente + tuyau enterré,
// laine du grenier, VMC (caisson, bouches, rejet qui fume), poêle allumé. Mondo, grandi, content sur le paillasson.
// Titre « 4 MURS → / UNE MAISON » (flèche et MAISON en jaune), pastille CHANTIERS. L'essentiel dans y 420-1500.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts MaisonMiniature out/blocs/maison/miniature/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra en orbite (1 u = 1 m) : cible, azimut (0 = de face, 90 = depuis la coupe x = +4), élévation, distance, fov */
  tx: 0.9, ty: 2.85, tz: 1.0, az: 54, el: 15, d: 30.5, fov: 38,
  /** Mondo : x, z (sur le paillasson, un peu en avant pour ne pas entrer dans la façade), taille (1 = 1,5 m) */
  mx: 0.4, mz: 3.95, mt: 1.15,
  /** image de l'horloge (flammes, ventilateur, cubes) */
  f: 140,
  /** haut du titre (px) */
  th: 420,
  expo: 1,
  /** intérieur : chaleur piégée sous la laine, aspiration de la VMC */
  chaleur: 0.35, aspiration: 0.7,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM = orbiteMaison([CFG.tx, CFG.ty, CFG.tz], CFG.az, CFG.el, CFG.d, CFG.fov);
const LOOK_BASE = LOOKS_MAISON.printemps;
const LOOK: Look = { ...LOOK_BASE, exposure: LOOK_BASE.exposure * CFG.expo, contrast: LOOK_BASE.contrast + 0.08, saturation: LOOK_BASE.saturation + 0.12, vignette: 0.4 };
const MONDO_AT: V3 = [CFG.mx, 0.035 + CFG.mt * 0.75, CFG.mz];

// ---------------------------------------------------------------------------------------------
// Titre : « 4 MURS → » / « UNE MAISON » (le hook de la vidéo, en deux lignes, figé)
// ---------------------------------------------------------------------------------------------

const LARGEUR_MAX = 930;
/** réduit les pixels de lettre d'une ligne jusqu'à ce qu'elle tienne */
const tenir = (l: LigneHookMaison): LigneHookMaison => {
  const w = largeursHookMaison([l])[0];
  if (w <= LARGEUR_MAX) return l;
  const k = LARGEUR_MAX / w;
  return { ...l, px: Math.floor(l.px * k), mots: l.mots.map((m) => (m.px ? { ...m, px: Math.floor(m.px * k) } : m)) };
};
export const TITRE_MINIATURE: LigneHookMaison[] = [
  { mots: [{ texte: '4' }, { texte: 'MURS' }, { texte: '→', cle: true }], px: 16, rot: -2 },
  { mots: [{ texte: 'UNE', px: 12 }, { texte: 'MAISON', cle: true }], px: 19, rot: 1.5 },
].map(tenir);

const Guides: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, top: 420, width: 1080, height: 1080, boxSizing: 'border-box', border: '4px dashed #ff2bd6' }} />
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// La composition
// ---------------------------------------------------------------------------------------------

export const MaisonMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  const f = CFG.f;
  return (
    <AbsoluteFill style={{ background: LOOK.horizon }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={f} shadowSize={16} shadowCenter={[0, 1, 1]}>
        <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} limiteGel={1} coupe={1} lumiereFenetres={0.6} />
        <InterieurMaison f={f} look="printemps" toit="pente" poele={1} chaleur={CFG.chaleur} isolant={1} vmc={1} aspiration={CFG.aspiration} />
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
