import React from 'react';
import { AbsoluteFill, getInputProps } from 'remotion';
import { Stage } from '../kit/Stage';
import type { Look } from '../kit/Stage';
import type { Cam, V3 } from '../kit/camera';
import { Filigrane } from '../marque';
import { Humain } from '../persos/Humain';
import { placeBarre, tourBarre } from '../persos/humain/chicago';
import { HotelTremont, LOOK_MATIN_DORE, REPERES_HOTEL as RH, RueBoueuse, etatVerin } from './decors/index';
import { Calage, PRISE_BARRE, Verin } from './objets/index';
import { COULEURS, Lettres, PastilleSerie, SERIE_CHANTIERS, pxQuiTient } from './habillage/index';

// MINIATURE (couverture) de la vidéo 8 « Chicago a soulevé ses immeubles » : image fixe 1080 × 1920, composition
// ChicagoMiniature. Une AFFICHE composée avec les briques (HotelTremont, RueBoueuse, Verin, ouvrier, client).
//
// L'idée en une image : l'hôtel Tremont en contre-plongée, SOULEVÉ de 1,8 m au-dessus de la rue boueuse (la fente
// éclairée, les vérins et les cales en croix), un ouvrier qui pousse sa barre de vérin au premier plan, et en médaillon
// (gros plan de la fenêtre éclairée) le client à haut-de-forme qui sirote son thé, impassible.
// Titre « ILS ONT SOULEVÉ / CHICAGO ». L'essentiel tient dans le carré central (y 420-1500) : grille des profils.
//
// Props d'ENTRÉE (--props) : `guides` (true = carré central), `nu` (true = sans texte), `essai` (nombres : remplace CFG).
//
// Rendre :
//   npx remotion still src/index.ts ChicagoMiniature out/blocs/chicago/publication/miniature.png --gl=angle --log=error

const W = 1080;
const H = 1920;
const L = RH.leveeMax; // 1,8 m

type Entree = { guides?: boolean; nu?: boolean; essai?: Record<string, number> };
const ENTREE = getInputProps() as Entree;

const BASE = {
  /** caméra principale (contre-plongée au ras du trottoir) */
  camX: -2.2, camY: 1.0, camZ: 7.0, visX: -4.0, visY: 2.42, visZ: 0, fov: 60,
  /** vérin vedette (dans un creux de la rangée de façade, z = −0,35) et son ouvrier */
  vX: -3.325, tour0: -77, oCote: -1, oF: 26,
  /** second ouvrier, plus loin dans la fente (0 = absent) */
  o2: 0, o2X: -6.175,
  /** lumière */
  expo: 1.0, fente: 2.2, expoMed: 0.8,
  /** médaillon du client : centre, diamètre (px) ; caméra du gros plan */
  insX: 285, insY: 910, insD: 420,
  icX: 0.4, icY: 5.6, icZ: 3.4, icVisY: 7.2, icFov: 25, theF: 21, cote: 1, lampe: 0.25,
};
type Reglages = typeof BASE;
const CFG: Reglages = { ...BASE, ...((ENTREE.essai ?? {}) as Partial<Reglages>) };

const CAM: Cam = { pos: [CFG.camX, CFG.camY, CFG.camZ], target: [CFG.visX, CFG.visY, CFG.visZ], fov: CFG.fov };
const LOOK: Look = {
  ...LOOK_MATIN_DORE,
  exposure: (LOOK_MATIN_DORE.exposure ?? 1) * CFG.expo,
  contrast: (LOOK_MATIN_DORE.contrast ?? 0) + 0.08,
  saturation: (LOOK_MATIN_DORE.saturation ?? 0) + 0.06,
  vignette: 0.45,
};

/** look du médaillon : un cran plus sombre (le visage du client ne brûle pas sous la lampe) */
const LOOK_MED: Look = { ...LOOK, exposure: (LOOK.exposure ?? 1) * CFG.expoMed, bloom: 0.2 };

// ---------------------------------------------------------------------------------------------
// Le vérin vedette et ses ouvriers (repère monde)
// ---------------------------------------------------------------------------------------------

const Z_RANG = -0.35; // rangée de façade de DessousLevage
const Y_TROTTOIR = 0.25;
const CLES = { arme: 10, pousse: 20, fin: 32, retour: 44 };

/** Un vérin sur sa pile de cales sous la poutre de façade, et l'ouvrier qui pousse sa barre (image locale `f`). */
const VerinPousse: React.FC<{ x: number; tour0: number; cote: 1 | -1; f: number; graine: string; variante: string; retard?: number }> = ({ x, tour0, cote, f, graine, variante, retard = 0 }) => {
  const etat = etatVerin(L, 0.17);
  const t0 = (tour0 * Math.PI) / 180;
  const tour = t0 + tourBarre(f, CLES, cote);
  const pl = placeBarre([x, Y_TROTTOIR, Z_RANG], t0, cote);
  // hauteur de la barre au-dessus du trottoir (centre de la tête du vérin)
  const yBarre = etat.base + PRISE_BARRE.y0 + PRISE_BARRE.course * etat.sortie;
  return (
    <>
      {etat.base > 0.01 ? <Calage position={[x, 0, Z_RANG]} hauteur={etat.base} lacet={20} graine={7} /> : null}
      <Verin position={[x, etat.base, Z_RANG]} tour={tour} sortie={etat.sortie} />
      <Humain f={f} action="pousseBarre" tenue="ouvrier1860" variante={variante} at={pl.at} yaw={pl.yaw} cles={CLES} cote={cote} appuiY={yBarre - Y_TROTTOIR} retard={retard} expr="effort" graine={graine} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// Médaillon : le client derrière sa fenêtre
// ---------------------------------------------------------------------------------------------

const CLIENT = RH.client(L);
const FEN = RH.fenetreClient(L);
const CAM_CLIENT: Cam = {
  pos: [FEN.x + CFG.icX, CFG.icY, CFG.icZ],
  target: [FEN.x, CFG.icVisY, CLIENT.sol[2] + 0.4],
  fov: CFG.icFov,
  bokeh: 0,
};
// le siège du décor est à 0,475 au-dessus du plancher, celui du geste assis à 0,3 : on hausse le client de la différence
const HAUSSE = 0.475 - 0.3;
const AT_CLIENT: V3 = [CLIENT.sol[0], CLIENT.sol[1] + HAUSSE, CLIENT.sol[2] + 0.17];

const Medaillon: React.FC = () => {
  const d = CFG.insD;
  const anneau = Math.round(d * 0.035);
  return (
    <div
      style={{
        position: 'absolute',
        left: CFG.insX - d / 2,
        top: CFG.insY - d / 2,
        width: d,
        height: d,
        borderRadius: '50%',
        overflow: 'hidden',
        boxSizing: 'border-box',
        border: `${anneau}px solid ${COULEURS.jaune}`,
        boxShadow: `0 0 0 ${Math.round(anneau * 0.6)}px ${COULEURS.encre}, 0 ${anneau}px ${anneau * 3}px rgba(20,8,0,0.65)`,
        background: '#2a1a10',
      }}
    >
      {/* rendu à 2× puis réduit de moitié (suréchantillonnage : net, jamais agrandi) */}
      <div style={{ position: 'absolute', left: -anneau, top: -anneau, width: 2 * d, height: 2 * d, transform: 'scale(0.5)', transformOrigin: '0 0' }}>
        <Stage width={2 * d} height={2 * d} cam={CAM_CLIENT} look={LOOK_MED} frame={0} shadowSize={4} shadowCenter={[FEN.x, FEN.bas, -1]}>
          <HotelTremont f={40} levee={L} fenetreAllumee={CFG.lampe} tranchee={false} fumee={false} />
          <Humain f={CFG.theF} action="assisThe" tenue="client" at={AT_CLIENT} yaw={0} cote={CFG.cote > 0 ? 1 : -1} appuiY={0.75 - HAUSSE} expr="flegme" graine="client8" />
          {/* lampe chaude de la chambre sur son visage, et un peu de soleil doré sur la façade */}
          <pointLight position={[FEN.x + 0.5, FEN.bas + 0.9, -0.4]} color="#ffd6a0" intensity={0.3} distance={3} decay={1.5} />
        </Stage>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Titre
// ---------------------------------------------------------------------------------------------

export const TITRE_MINIATURE = ['ILS ONT SOULEVÉ', 'CHICAGO'];
const TITRE_HAUT = 440;
const LARGEUR_MAX = 980;
const LIGNES = [
  { texte: TITRE_MINIATURE[0], px: 11, couleur: COULEURS.blanc, rot: -2 },
  { texte: TITRE_MINIATURE[1], px: 20, couleur: COULEURS.jaune, rot: 1.5 },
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
            filter: `drop-shadow(0 ${c}px ${Math.round(c * 2.2)}px rgba(20,8,0,0.7)) drop-shadow(0 0 ${c * 6}px rgba(20,8,0,0.45))`,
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
  <div style={{ position: 'absolute', left: 0, top: TITRE_HAUT - 150, width: W, height: 480, background: 'linear-gradient(180deg, rgba(26,12,4,0) 0%, rgba(26,12,4,0.5) 32%, rgba(26,12,4,0.45) 68%, rgba(26,12,4,0) 100%)' }} />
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

export const ChicagoMiniature: React.FC = () => {
  const guides = ENTREE.guides ?? false;
  const nu = ENTREE.nu ?? false;
  return (
    <AbsoluteFill style={{ background: '#2a1a10' }}>
      <Stage width={W} height={H} cam={CAM} look={LOOK} frame={0} shadowSize={9} shadowCenter={[CFG.vX - 1.5, 1, -1]}>
        <RueBoueuse f={40} emplacement={[-10, 10]} />
        <HotelTremont f={40} levee={L} fenetreAllumee={1} />
        <VerinPousse x={CFG.vX} tour0={CFG.tour0} cote={CFG.oCote > 0 ? 1 : -1} f={CFG.oF} graine="mini1" variante="0" />
        {CFG.o2 ? <VerinPousse x={CFG.o2X} tour0={CFG.tour0 + 10} cote={CFG.oCote > 0 ? 1 : -1} f={CFG.oF - 3} graine="mini2" variante="1" retard={2} /> : null}
        {/* la fente : jour chaud qui passe dessous, et un rehaut sur l'ouvrier vedette */}
        {[-2.6, -0.6, 1.4].map((dx, i) => (
          <pointLight key={i} position={[CFG.vX + dx, 0.95, -1.6 - i * 0.6]} color="#ffb45e" intensity={1.3 * CFG.fente} distance={6} decay={1.4} />
        ))}
        {/* jour du fond (contre-jour) réparti sur la largeur : les vérins se découpent sur une bande claire */}
        {[-4, -1.5, 1].map((dx, i) => (
          <pointLight key={`fond${i}`} position={[CFG.vX + dx, 0.9, -11]} color="#ffe2b0" intensity={1.8 * CFG.fente} distance={16} decay={1.1} />
        ))}
        {/* clé chaude sur l'ouvrier vedette, depuis la droite de la caméra */}
        <pointLight position={[CFG.vX + 2.2, 2.4, 2.2]} color="#fff0dc" intensity={0.7} distance={6} decay={1.4} />
      </Stage>
      {nu ? null : (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <Assise />
          <Titre />
          <Medaillon />
          <PastilleSerie f={0} {...SERIE_CHANTIERS} range={100000} />
          <Filigrane f={60} visible={1} />
        </AbsoluteFill>
      )}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
