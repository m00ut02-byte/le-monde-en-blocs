import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, dist, project, V3 } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { E, bump, kf, noise, wobble } from '../../../../anim/motion';
import { Humain, coupsVain, repereHumain } from '../../../persos/Humain';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran, versEcran } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { REPERES_LONDRES as RL } from '../../decors/Londres';
import { REPERES_PONT as RP } from '../../decors/Pont';
import { CordeTendue } from '../../objets/index';
import { GrandInterrogation, LigneMetres } from '../../habillage/index';
import { SHOTS, ligne, motDe } from '../../timing';
import { DecorLondres, H, W, lacetVers, lisse, melange, sat, versMondeLacet } from './commun';

// S04 — « Mais comment emporter un pont de près de 300 mètres ? » (3,7 s), en DEUX TEMPS :
//   1. SERRÉ sur l'acheteur (il occupe un tiers de la largeur) : sur le trottoir, à l'entrée ouest du pont, il a noué une
//      corde au pied du premier lampadaire et tire de toutes ses forces pour emporter le pont vers l'ouest : trois coups
//      (joues gonflées, sueur), ses pieds patinent, la corde lui claque des mains sur « pont », il se plie en deux.
//      Le lampadaire et son nœud sont au premier plan à gauche : on voit la corde aller de ses mains au pont.
//      MONDO (moment 2) surgit en haut à droite et pose la question.
//   2. GRAND RECUL (coupe sur « de près de ») : tout le pont d'une rive à l'autre, le soleil et le dôme derrière ;
//      la ligne de mesure se déroule au-dessus du pont, de l'ouest vers l'est, « 283 M » claque sur « 300 » ;
//      la lune de Mondo mesure avec elle ; l'acheteur, minuscule au bout du pont, souffle, s'essuie le front, lève la
//      tête ; grand « ? » sur « mètres » ; Mondo hausse la lune.

const S = SHOTS.S04;
const L04 = ligne('L04');
const m = (fragment: string, occurrence = 0) => motDe('L04', fragment, occurrence);

// ——— la partition (images GLOBALES) ———
/** premier coup sur la corde (puis un tous les 10) */
const TIRE = S.from + 6;
/** ses pieds patinent */
const GLISSE = TIRE + 26;
/** la corde lui échappe : sur « pont » */
const LACHE = Math.max(GLISSE + 12, m('pont') + 1);
/** coupe vers le grand recul : juste avant « de près de » */
const COUPE = Math.max(LACHE + 5, m('de') - 4);
/** la ligne de mesure se déroule, « 283 M » claque sur « 300 » */
const LIGNE_DEBUT = COUPE + 2;
const LIGNE_FIN = Math.max(LIGNE_DEBUT + 16, m('300') + 4);
/** il s'essuie le front */
const SOUFFLE = COUPE + 10;
/** le grand « ? » : sur « mètres » */
const QUESTION = m('mètres');
/** Mondo est en place */
const SURGIT = S.from + 8;

/** clés du geste, en images LOCALES (0 = début du plan : il tient déjà la corde) */
const CLES = { saisit: -8, tire: TIRE - S.from, glisse: GLISSE - S.from, lache: LACHE - S.from, souffle: SOUFFLE - S.from };
const COUPS = coupsVain(CLES).map((t) => t + S.from);

export const S04_INSTANTS = { surgit: SURGIT, coups: COUPS, glisse: GLISSE, lache: LACHE, coupe: COUPE, ligneDebut: LIGNE_DEBUT, ligneFin: LIGNE_FIN, souffle: SOUFFLE, question: QUESTION };

// ——— les lieux ———
/** le premier lampadaire du pont, côté nord, à l'entrée ouest */
const LAMPE = RP.lampadaires.reduce((a, b) => (b.pied[0] + b.pied[2] < a.pied[0] + a.pied[2] ? b : a));
/** le nœud : autour du fût, un peu au-dessus du socle */
const NOEUD: V3 = [LAMPE.pied[0], LAMPE.pied[1] + 0.52, LAMPE.pied[2]];
/** l'acheteur : sur le trottoir nord, à l'entrée du pont, face au lampadaire (il tire le pont vers l'ouest) */
const PIED: V3 = [NOEUD[0] - 3.35, RL.yChaussee, -1.62];
const CAP = lacetVers(PIED, NOEUD);
const TETE: V3 = [PIED[0], PIED[1] + 1.66, PIED[2]];
/** le bout de corde qui traîne derrière lui */
const BOUT = versMondeLacet([0.16, 0.045, -0.85], PIED, CAP);
/** où la corde lâchée touche le trottoir, au pied du parapet sous le lampadaire */
const SOL_LAMPE: V3 = [NOEUD[0] - 0.5, RL.yChaussee + 0.045, NOEUD[2] + 0.42];

const acheteur = (f: number) => ({ f: f - S.from, action: 'tireCordeVain' as const, at: PIED, yaw: CAP, graine: 'mac', cles: CLES, tourne: 24 });

/** la corde : du bout qui traîne, par ses deux mains, jusqu'au nœud ; lâchée, elle tombe sur le trottoir */
function corde(f: number): V3[] {
  const q = acheteur(f);
  const av = repereHumain('cordeAvant', q), ar = repereHumain('cordeArriere', q);
  if (!av || !ar) return [BOUT, NOEUD];
  if (f < LACHE) return [BOUT, ar, av, NOEUD];
  const chute = sat((f - LACHE) / 7);
  const droit = melange(av, NOEUD, 0.84);
  return [BOUT, ar, av, melange(droit, SOL_LAMPE, chute * chute), NOEUD];
}

// ——— caméras ———
/** serré : depuis le fleuve, au nord-est ; le lampadaire au premier plan à gauche, l'acheteur de trois quarts face */
const SERRE_A: Cam = { pos: [-14.9, 7.12, -6.5], target: [-20.9, 7.12, -2.3], fov: 40, focus: 8.4, bokeh: 0.7 };
const SERRE_B: Cam = { pos: [-15.35, 7.1, -6.25], target: [-20.95, 7.08, -2.3], fov: 39, focus: 8.0, bokeh: 0.7 };
/** grand recul : tout le pont d'une rive à l'autre, depuis le quai ouest (REPERES_LONDRES.cameras.s04 reculée vers le nord, pour avoir les deux rives) */
const LARGE_A: Cam = { pos: [-32, 9.5, -27], target: [-15.6, 6.6, -1], fov: 56 };
const LARGE_B: Cam = { pos: [-31, 12.5, -37.6], target: [-8.8, 6.7, 0], fov: 78 };
const LARGE_C: Cam = { pos: [-31.2, 13, -38.6], target: [-8.8, 6.7, 0], fov: 78 };

export function camS04(f: number): Cam {
  if (f < COUPE) {
    const c = camKeys(f, [[S.from, SERRE_A], [COUPE, SERRE_B, E.linear]]);
    // la caméra accuse chaque coup sur la corde, et tressaute quand elle claque
    let coup = 0;
    for (const t of COUPS) coup += wobble(f, t + 2, 0.022, 3.2, 9);
    coup += wobble(f, LACHE, 0.05, 3, 8);
    const d: V3 = [0.012 * noise('s04x', f / 19) + coup * 0.6, 0.01 * noise('s04y', f / 23) + coup, 0];
    return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]], target: [c.target[0] + d[0] * 0.5, c.target[1] + d[1] * 0.5, c.target[2]] };
  }
  const c = camKeys(f, [[COUPE, LARGE_A], [COUPE + 15, LARGE_B, E.out], [S.to, LARGE_C, E.linear]]);
  const d: V3 = [0.05 * noise('s04lx', f / 31), 0.04 * noise('s04ly', f / 27), 0];
  return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]] };
}

// ——— Mondo ———
const MONDO = { x: 806, y: 468, largeur: 214, tailleMax: 0.9 };
/** Geste maison : la lune glisse sous lui, de droite à gauche, en même temps que la ligne de mesure (elle « mesure » le pont). */
const mesurer: Geste = (c) => {
  if (c.f < LIGNE_DEBUT - 6 || c.f > LIGNE_FIN + 10) return null;
  const u = kf(c.f, [[LIGNE_DEBUT, 0], [LIGNE_FIN, 1, E.inOut]]);
  const poids = Math.min(lisse(LIGNE_DEBUT - 6, LIGNE_DEBUT, c.f), 1 - lisse(LIGNE_FIN + 3, LIGNE_FIN + 10, c.f));
  const e = versEcran(c.cam, c.centre, c.W, c.H);
  const k = MONDO.largeur / 214;
  const x = e.x + (168 - 372 * u) * k, y = e.y + (118 + 26 * u - 30 * Math.sin(Math.PI * u)) * k;
  const claque = bump(c.f, LIGNE_FIN, LIGNE_FIN + 7);
  return {
    lune: { monde: ancreEcran(c.cam, x, y, e.profondeur - 0.08, c.W, c.H).centre, poids, grossit: 1.45 + 0.35 * claque },
    regard: [u < 0.45 ? 1 : u > 0.6 ? -1 : 0, -1],
    lacet: (16 - 34 * u) * poids,
    roulis: (5 - 10 * u) * poids,
    tangage: 6 * poids,
    ecrase: 0.06 * claque,
    expression: 'curieux',
  };
};
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS04,
  depuis: f < COUPE ? S.from : COUPE,
  ecran: MONDO,
  voix: L04,
  verve: 0.8,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  gestes: [
    G.surgir({ a: SURGIT, de: [1.5, 0.25, 0], coucou: false }),
    // il regarde l'acheteur patiner, puis la corde claquer
    G.regarder({ debut: GLISSE + 2, fin: COUPE - 1, vers: TETE, tete: 0.7 }),
    G.sursauter({ a: LACHE + 1, force: 0.6, duree: 8, expression: null }),
    mesurer,
    G.hausser({ a: QUESTION, fin: S.to + 12, cote: -1 }),
  ],
});

export const PlanS04: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS04(f);
  const large = f >= COUPE;
  const q = acheteur(f);
  // la ligne de mesure : au-dessus des lampadaires, d'une rive à l'autre (de l'ouest vers l'est)
  const yLigne = RP.lampadaires[0].sommet[1] + 0.9;
  const pts = [-20, -10, 0, 10, 17].map((x) => project(cam, [x, yLigne, -2.3], W, H)).map((p) => ({ x: p.x, y: p.y }));
  const tete = project(cam, [TETE[0], TETE[1] + 0.5, TETE[2]], W, H);
  const mondo = propsMondo(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RL.look(cam)} frame={f} shadowSize={large ? Math.min(70, dist(cam.pos, cam.target) * 1.15) : 9} shadowCenter={large ? [-8, 0, -6] : [PIED[0] + 1.4, 6, PIED[2]]}>
        <DecorLondres f={f} />
        <Humain {...q} tenue="acheteur" />
        <CordeTendue points={corde(f)} f={f} aCoups={[...COUPS, LACHE]} epaisseur={large ? 0.1 : 0.075} fremissement={f < LACHE ? 0.02 : 0.008} />
        {/* le nœud autour du fût du lampadaire */}
        <Joint at={NOEUD} rot={[0, 20, 0]}>
          <Box size={[0.3, 0.1, 0.3]} color="#a39274" />
          <Box size={[0.26, 0.08, 0.26]} at={[0, 0.09, 0]} color="#786950" />
          <Box size={[0.1, 0.1, 0.16]} at={[-0.16, 0.02, 0.12]} color="#b8a98b" />
        </Joint>
        {/* appoint doux sur son visage (le soleil est derrière la caméra, bas) : serré seulement */}
        {large ? null : <pointLight position={[TETE[0] + 2.2, TETE[1] + 0.5, TETE[2] - 2.4]} color="#ffe6c8" intensity={5} distance={7} decay={1.6} />}
        <MondoGuide {...mondo} />
      </Stage>
      {large ? <LigneMetres f={f} points={pts} debut={LIGNE_DEBUT} fin={LIGNE_FIN} px={11} epaisseur={12} /> : null}
      {large ? <GrandInterrogation f={f} x={Math.min(872, tete.x + 6)} y={tete.y - 215} debut={QUESTION} px={24} /> : null}
    </AbsoluteFill>
  );
};
