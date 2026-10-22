import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, shake } from '../../../kit/camera';
import { Joint, squash } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran, poseMondoGuide, versEcran } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { REPERES_TABLE as RT, TableStudio } from '../../../parachute/decors/TableStudio';
import { Wombat } from '../../../persos/Wombat';
import { COULEURS, GrandInterrogation } from '../../habillage/index';
import { Cube, REPERES_TUYAU, TuyauRond, pointTuyau } from '../../objets/index';
import sons from '../../sons.json';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { FondStudio, LOOK_C3, im, lisse, sat } from './commun';
import type { EssaiC3 } from './commun';

// S05 — LA QUESTION (L05 « Mais comment fabriquer des coins avec un tuyau rond ? »)
// Rupture nette : le studio. Sur la table, le tuyau rose ; devant, un cube brun bien net posé pour comparer. Le
// wombat renifle la bouche du tuyau. Mondo surgit par la gauche et pose la question : sa lune trace en l'air un ROND
// (sur « fabriquer ») puis, par-dessus, un CARRÉ dont chaque coin étincelle (sur « coins »). Sur « avec un tuyau
// rond », la pâte sort… ronde : le wombat recule d'un bond, la suit des yeux, regarde le cube, penche la tête.
// Le grand « ? » claque sur « rond ? ».

const S = SHOTS.S05;
const L05 = ligne('L05');
const m = (fragment: string) => motDe('L05', fragment);

// ——— mise en place (unités de la table : dessus de l'établi à y = 0) ———
const TUYAU = { position: [-0.6, 0, -1.2] as V3, lacet: 50 };
const CUBE = { position: [-1.1, 0, -0.1] as V3, cote: 0.58, lacet: 24 };
const WOMBAT = { at: [1.4, 0, -1.5] as V3, yaw: -35, taille: 1.3 };
const BOUCHE = pointTuyau(REPERES_TUYAU.bouche, TUYAU.position, TUYAU.lacet);

// ——— minutage (images GLOBALES) ———
/** le carré commence sur « coins » ; le rond le précède de l'écart qui sépare, dans le son de craie, le rond du premier trait droit */
const T_CARRE = m('coins');
const T_ROND = T_CARRE - im(sons.craie_tableau.repere_s.traits[0] - sons.craie_tableau.repere_s.rond);
const DUREE_ROND = 17;
const DUREE_COTE = 5;
const FIN_CARRE = T_CARRE + 4 * DUREE_COTE;
/** la pâte commence à glisser sur « avec », elle est toute sortie sur « rond ? » (le « plop » du son la cale) */
const T_PATE = m('avec');
const T_PLOP = T_PATE + im(sons.pate_tuyau.repere_s.detache);
const T_QUESTION = m('rond');
/** le wombat s'écarte quand la pâte lui passe sous le nez */
const T_RECUL = T_PATE + 5;
const T_REGARDE_CUBE = T_QUESTION + 2;
const T_SURGIR = S.from + 4;

/** Instants exportés pour les repères sonores (CUES_C3). */
export const T05 = { surgir: T_SURGIR, rond: T_ROND, carre: T_CARRE, pate: T_PATE, plop: T_PLOP, recul: T_RECUL, question: T_QUESTION };

// ——— la caméra : plongée douce sur la table, elle se resserre un peu, tressaille au « ? » ———
const DEBUT: Cam = { pos: [0.85, 9.8, 14.1], target: [0.4, 1.05, -0.3], fov: 30, bokeh: 0.5 };
const FIN: Cam = { pos: [0.6, 9.4, 13.2], target: [0.4, 1.0, -0.3], fov: 30, bokeh: 0.5 };
export function camS05(f: number): Cam {
  return shake(camKeys(f, [[S.from, DEBUT], [S.to, FIN, E.inOut]]), f, T_QUESTION, 0.035, 9, 8);
}

// ——— Mondo : à gauche, au-dessus du tuyau ; le rond et le carré se tracent à sa droite ———
const MONDO = { x: 232, y: 566, largeur: 228 };
/** centre et rayon (px écran) des deux figures tracées par la lune : le rond est inscrit dans le carré */
const FIGURE = { x: 500, y: 420, r: 84 };
const TAU = Math.PI * 2;
type Pt = { x: number; y: number };
/** point du ROND à l'avancement u (départ en haut, sens horaire) */
const ptRond = (u: number): Pt => ({ x: FIGURE.x + FIGURE.r * Math.sin(TAU * u), y: FIGURE.y - FIGURE.r * Math.cos(TAU * u) });
const COINS: Pt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => ({ x: FIGURE.x + a * FIGURE.r * 1.14, y: FIGURE.y + b * FIGURE.r * 1.14 }));
/** point du CARRÉ à l'avancement u (0 à 4 : un côté par unité ; départ en haut à gauche) */
const ptCarre = (u: number): Pt => {
  const v = sat(u, 0, 4);
  const k = Math.min(3, Math.floor(v));
  const t = v - k;
  const e = t * t * (3 - 2 * t); // il ralentit à chaque coin
  return { x: COINS[k].x + (COINS[k + 1].x - COINS[k].x) * e, y: COINS[k].y + (COINS[k + 1].y - COINS[k].y) * e };
};
const avanceRond = (f: number) => kf(f, [[T_ROND, 0], [T_ROND + DUREE_ROND, 1, E.inOut]]);
const avanceCarre = (f: number) => sat((f - T_CARRE) / DUREE_COTE, 0, 4);
/** où la lune doit être à l'écran pendant qu'elle dessine (null = elle ne dessine pas) */
function plume(f: number): Pt | null {
  if (f < T_ROND - 4 || f > FIN_CARRE + 3) return null;
  if (f < T_CARRE - 2) return ptRond(avanceRond(f));
  return ptCarre(avanceCarre(f));
}
/** Geste maison : la lune va se poser sur la plume et suit le tracé, Mondo regarde ce qu'il dessine. */
const dessiner: Geste = (c) => {
  const p = plume(c.f);
  if (!p) return null;
  const poids = Math.min(lisse(T_ROND - 4, T_ROND, c.f), 1 - lisse(FIN_CARRE, FIN_CARRE + 3, c.f));
  const prof = versEcran(c.cam, c.centre, c.W, c.H).profondeur;
  const u = avanceCarre(c.f) % 1;
  const coin = c.f >= T_CARRE ? bump(u, 0.8, 1.0001) + bump(u, -0.0001, 0.2) : 0;
  return {
    lune: { monde: ancreEcran(c.cam, p.x, p.y, prof - 0.25, c.W, c.H).centre, poids, grossit: 1.35 + 0.25 * coin },
    regard: [1, -1],
    roulis: -4 * poids,
    lacet: 10 * poids,
    expression: 'curieux',
  };
};

export const propsMondoS05 = (f: number, cam: Cam | ((f: number) => Cam) = camS05): MondoGuideProps => ({
  f,
  cam,
  depuis: S.from,
  ecran: { ...MONDO },
  voix: L05,
  verve: 0.6,
  lumiere: LUMIERE_MONDO.studio,
  ombre: false,
  gestes: [
    G.surgir({ a: T_SURGIR, de: [-1.5, 0.1, 0], coucou: false }),
    dessiner,
    G.pointer({ a: m('tuyau') - 2, fin: S.to + 12, cible: BOUCHE, grossit: 1.5 }),
    G.sursauter({ a: T_QUESTION, force: 0.6, duree: 9, expression: null }),
    G.exprimer({ debut: T_QUESTION, fin: S.to + 12, expression: 'inquiet' }),
  ],
});

/** Le tracé lumineux laissé par la lune : le rond, puis le carré par-dessus, un éclat à chaque coin. */
const Trace: React.FC<{ f: number; lune: Pt | null }> = ({ f, lune }) => {
  if (f < T_ROND) return null;
  const uR = avanceRond(f), uC = avanceCarre(f);
  const n = Math.max(2, Math.ceil(uR * 48));
  const rond = Array.from({ length: n + 1 }, (_, i) => ptRond((uR * i) / n));
  const carre: Pt[] = [];
  if (f >= T_CARRE) {
    for (let k = 0; k <= Math.min(3, Math.floor(uC)); k++) carre.push(COINS[k]);
    carre.push(uC >= 4 ? COINS[4] : ptCarre(uC));
  }
  // tant qu'elle dessine, le trait rejoint la lune (elle traîne un peu derrière la plume)
  const colle = lune && f <= FIN_CARRE + 1 ? lune : null;
  if (colle && f < T_CARRE - 2 && uR < 1) rond.push(colle);
  if (colle && f >= T_CARRE && uC < 4) carre.push(colle);
  const chemin = (pts: Pt[], ferme: boolean) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + (ferme ? ' Z' : '');
  // les figures tressaillent quand le « ? » claque
  const pulse = 1 + 0.07 * wobble(f, T_QUESTION, 1, 3.2, 6);
  const trait = (d: string, couleur: string, cle: string) => (
    <g key={cle}>
      <path d={d} fill="none" stroke="#141a33" strokeWidth={30} strokeLinejoin="miter" strokeLinecap="square" opacity={0.9} />
      <path d={d} fill="none" stroke={couleur} strokeWidth={15} strokeLinejoin="miter" strokeLinecap="square" />
    </g>
  );
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <g transform={`translate(${FIGURE.x} ${FIGURE.y}) scale(${pulse}) translate(${-FIGURE.x} ${-FIGURE.y})`}>
          {trait(chemin(rond, uR >= 1), '#ffb3c6', 'rond')}
          {carre.length > 1 ? trait(chemin(carre, uC >= 4), COULEURS.jaune, 'carre') : null}
          {/* un éclat à chaque coin du carré, à l'instant où la lune y tourne */}
          {COINS.slice(0, 4).map((p, k) => {
            const t = f - (k === 0 ? FIN_CARRE : T_CARRE + k * DUREE_COTE);
            if (t < 0 || t > 9) return null;
            const a = t / 9, r = 20 + 46 * Math.sqrt(a);
            return (
              <g key={k} opacity={1 - a} transform={`translate(${p.x} ${p.y}) rotate(${45 * a})`}>
                {[0, 1, 2, 3].map((i) => (
                  <rect key={i} x={-7} y={-r - 16} width={14} height={22} fill="#fff7c8" transform={`rotate(${90 * i})`} />
                ))}
              </g>
            );
          })}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

export const PlanS05: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const cam = essai?.cam ?? camS05(f);
  const r = essai?.r ?? {};
  const l = f - S.from;
  // la pâte : elle glisse vite, ralentit, puis finit de sortir d'un petit coup (le « plop »)
  const sortie = kf(f, [[T_PATE, 0], [T_PATE + 24, 0.82, E.out], [T_PLOP - 4, 0.9], [T_PLOP, 1, E.outBack]]);
  // le wombat : il renifle la bouche du tuyau, recule d'un bond quand la pâte sort, la suit des yeux, puis regarde le cube
  const recul = lisse(T_RECUL, T_RECUL + 7, f);
  const bond = 0.2 * bump(f, T_RECUL, T_RECUL + 9) + 0.05 * Math.abs(wobble(f, T_RECUL + 9, 1, 3, 7));
  const etire = 1 - 0.14 * bump(f, T_RECUL - 3, T_RECUL + 1) + 0.17 * bump(f, T_RECUL, T_RECUL + 6) - 0.15 * bump(f, T_RECUL + 8, T_RECUL + 13);
  const yaw0 = r.yaw ?? WOMBAT.yaw;
  const a = (yaw0 * Math.PI) / 180;
  const at: V3 = [(r.wx ?? WOMBAT.at[0]) - Math.sin(a) * 0.22 * recul, bond, (r.wz ?? WOMBAT.at[2]) - Math.cos(a) * 0.22 * recul];
  const regard: [number, number] | undefined =
    f < T_RECUL
      ? undefined
      : f < T_REGARDE_CUBE
        ? [kf(f, [[T_RECUL, 0.1], [T_RECUL + 16, 0.6, E.out]]), kf(f, [[T_RECUL, -0.2], [T_RECUL + 16, -0.5, E.out]])]
        : f < T_REGARDE_CUBE + 9
          ? [kf(f, [[T_REGARDE_CUBE, 0.6], [T_REGARDE_CUBE + 4, -0.6, E.out]]), -0.45]
          : undefined;
  const mondo = propsMondoS05(f, essai?.cam ?? camS05);
  const pose = poseMondoGuide(mondo);
  return (
    <AbsoluteFill style={{ background: '#080a15' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_C3} {...RT.ombres} frame={f}>
        <TableStudio f={f} plan={false} outils={false} />
        <FondStudio centre={[0.4, r.fond ?? 2.9]} />
        <TuyauRond position={TUYAU.position} lacet={r.lacet ?? TUYAU.lacet} sortie={sortie} f={f} />
        <Cube position={CUBE.position} cote={CUBE.cote} lacet={CUBE.lacet + 3 * wobble(f, T_PLOP, 1, 3, 6)} ecrase={1 + 0.06 * wobble(f, T_PLOP, 1, 3.4, 6)} graine={2} />
        <Joint at={at} scale={squash(etire)}>
          <Wombat
            f={l}
            suite={[[0, 'renifle', { hauteur: 0.45 }], [T_RECUL - S.from, 'perplexe', { cote: 1 }]]}
            at={[0, 0, 0]}
            yaw={yaw0 + 14 * recul}
            taille={r.taille ?? WOMBAT.taille}
            regard={regard}
            poussiere={false}
            graine="c3"
          />
        </Joint>
        {/* appoints : une lampe chaude devant à droite (le wombat, le disque de la pâte, le cube), une plus froide à gauche */}
        <pointLight position={[2.4, 3.2, 4.2]} color="#ffe6c8" intensity={r.l1 ?? 26} distance={11} decay={1.8} />
        <pointLight position={[-2.6, 2.2, 3.6]} color="#dfe6ff" intensity={r.l2 ?? 12} distance={9} decay={1.8} />
        <MondoGuide {...mondo} />
      </Stage>
      <Trace f={f} lune={pose.visible ? { x: pose.luneEcran.x, y: pose.luneEcran.y } : null} />
      <GrandInterrogation f={f} x={r.qx ?? 800} y={r.qy ?? 500} debut={T_QUESTION} px={30} />
    </AbsoluteFill>
  );
};
