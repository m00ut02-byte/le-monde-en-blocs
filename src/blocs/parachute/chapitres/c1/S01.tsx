import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Cam, V3, mixCam } from '../../../kit/camera';
import { Castor } from '../../../castor/Castor';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { CielNuages, REPERES_CIEL as RK } from '../../decors/Ciel';
import { Avion, CaisseParachute, OptionsDescente, OptionsPassage, REPERES_AVION, etatDescente, passageAvion, pointAvion, poseSuspendue } from '../../objets';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { CASTOR_CAISSE, cadrer, doux, im, mel, pose, sat } from './commun';

// S01 — L'ACCROCHE. Plein ciel, heure dorée. Dès l'image 0 : un castor affolé dans sa caisse, sous son parachute
// gonflé, qui se balance (la voûte blanche de la toile ferme le haut du cadre, les suspentes filent derrière le hook).
// Mondo, à gauche, dit la phrase : sur « parachuté » sa lune pointe le castor ; la caisse, au bout de son balancement,
// lui frôle le nez : il sursaute. Sur « depuis un avion » le castor lève les yeux, la caméra pivote et bascule vers le
// haut : le bimoteur passe dans le bleu, deux autres caisses tombent de sa trappe, leurs toiles s'ouvrent (pop, pop).

const PLAN = SHOTS.S01;
const L01 = ligne('L01');

// ——— le minutage (tout vient des mots) ———
const PARACHUTE = motDe('L01', 'parachuté');
const DEPUIS = motDe('L01', 'depuis');
const AVION = motDe('L01', 'avion');
/** la caisse arrive au bout de son balancement côté Mondo (elle lui frôle le nez) : une demi-seconde après « parachuté » */
const FROLE = PARACHUTE + 14;
/** la caméra part vers le haut : le castor lève les yeux 4 images avant */
const BASCULE = DEPUIS - 1;
const BASCULE_FIN = BASCULE + 13;
/** les deux largages (trappe de l'avion) et les deux « pop » */
const LARGAGES = [BASCULE + 9, AVION - 2];
const CHUTE_AVANT_POP = 6;
export const POPS_S01 = LARGAGES.map((l) => l + CHUTE_AVANT_POP);

/** heure dorée du plein ciel, zénith un peu plus soutenu : la toile blanche et l'avion clair s'y détachent */
const LOOK: Look = { ...RK.looks.doree, zenith: '#2a70dc', horizon: '#d3e1f1' };
/** hauteur déjà descendue à l'image 0 (choisit la disposition des nuages derrière le héros) */
const DESCENTE_0 = 0;
/** hauteur de la caméra au-dessus du fond de vallée (plus bas = les sommets montent dans le bas du cadre) */
const ALTITUDE = 400;

// ——— le héros : la caisse sous son parachute, à l'origine (c'est le ciel qui défile) ———
/** toile un peu raccourcie pour le gros plan : le bord de la voûte entre dans le haut du cadre */
const HAUTEUR_TOILE = 4.5;
const AMPLITUDE = 5.0, PERIODE = 58, RETARD = 5;
/** balancement gauche-droite (degrés, positif = vers +X = la droite de l'écran) : au plus près de Mondo à FROLE */
const gd = (f: number) => -AMPLITUDE * Math.cos((2 * Math.PI * (f - FROLE)) / PERIODE);
const aa = (f: number) => AMPLITUDE * 0.38 * Math.sin((2 * Math.PI * f) / (PERIODE * 1.31) + 1.1);
function heros(f: number) {
  const balancement: [number, number] = [gd(f), aa(f)];
  const balancementCaisse: [number, number] = [gd(f - RETARD) * 1.25, aa(f - RETARD) * 1.25];
  // elle tire sur ses suspentes : léger pompage vertical
  const position: V3 = [0, 0.07 * Math.sin(f * 0.21 + 0.6), 0];
  return { position, balancement, balancementCaisse, hauteurToile: HAUTEUR_TOILE };
}
/** centre de la caisse du héros dans le monde */
const centreHeros = (f: number): V3 => poseSuspendue(heros(f)).centre;

// ——— la caméra ———
// Gros plan en légère contre-plongée, de trois quarts : la façade de la caisse au soleil, son flanc à l'ombre. Elle
// avance très lentement et suit un tiers du balancement (la caisse se balance DANS le cadre). Sur « depuis » : elle
// pivote vers le nord-est et bascule vers le haut (le héros sort par le bas, à gauche).
const CENTRE_REPOS: V3 = [0, 0.72, 0];
const CAM_0 = cadrer(CENTRE_REPOS, [632, 935], -13, -13, 9.0, 44, 1);
const CAM_1 = cadrer(CENTRE_REPOS, [626, 925], -8, -14, 8.45, 44, 1);
/** caméra tournée vers un cap et une élévation (degrés) depuis un point */
function viser(pos: V3, cap: number, elevation: number, fov: number, focus: number): Cam {
  const c = (cap * Math.PI) / 180, e = (elevation * Math.PI) / 180;
  return { pos, target: [pos[0] + Math.sin(c) * Math.cos(e) * focus, pos[1] + Math.sin(e) * focus, pos[2] - Math.cos(c) * Math.cos(e) * focus], fov, focus, bokeh: 0 };
}
const CAM_HAUT_0 = viser([CAM_1.pos[0] + 0.6, CAM_1.pos[1] - 0.5, CAM_1.pos[2] + 0.8], 30, 18.5, 46, 60);
const CAM_HAUT_1 = viser([CAM_1.pos[0] + 0.9, CAM_1.pos[1] - 0.8, CAM_1.pos[2] + 1.2], 33, 19.5, 45, 60);
export function camS01(f: number): Cam {
  const u = sat((f - PLAN.from) / (BASCULE - PLAN.from));
  const gros = mixCam(CAM_0, CAM_1, u);
  const dx = (centreHeros(f)[0] - CENTRE_REPOS[0]) * 0.32;
  const suivi: Cam = { ...gros, pos: [gros.pos[0] + dx, gros.pos[1], gros.pos[2]], target: [gros.target[0] + dx, gros.target[1], gros.target[2]] };
  if (f <= BASCULE) return suivi;
  const haut = mixCam(CAM_HAUT_0, CAM_HAUT_1, sat((f - BASCULE_FIN) / (PLAN.to - BASCULE_FIN)));
  // la bascule : un coup de tête franc (13 images), qui se pose en douceur
  const k = pose((f - BASCULE) / (BASCULE_FIN - BASCULE), 2.6) * doux((f - BASCULE) / 5 + 0.25);
  const cam = mixCam(suivi, haut, k);
  return { ...cam, bokeh: mel(suivi.bokeh ?? 0, 0, sat(k * 2)) };
}

// ——— l'avion et les deux autres parachutes ———
// Il surgit en haut à droite, tout près, et s'éloigne vers le nord-est en lâchant deux caisses dans son sillage : sa
// route est donnée À L'ÉCRAN (dans le cadre d'arrivée de la bascule), sous le hook et au-dessus des sous-titres.
const ROUTE_DE = ancreEcran(CAM_HAUT_0, 1200, 735, 46).centre;
const ROUTE_A = ancreEcran(CAM_HAUT_1, 500, 900, 88).centre;
const PASSAGE: OptionsPassage = { de: ROUTE_DE, a: ROUTE_A, debut: BASCULE - 3, fin: PLAN.to - 1, trappe: [BASCULE - 10, PLAN.to + 30], echelle: 1.1, graine: 2 };
/** image où l'avion est au plus près de nous (il entre dans le cadre) : le « passage » du son */
const PASSAGE_PRES = BASCULE + 8;
const ECHELLE_AUTRES = 1.35;
const AUTRES: OptionsDescente[] = LARGAGES.map((l, i) => {
  const d = pointAvion(REPERES_AVION.trappe, passageAvion(l, PASSAGE));
  return { depart: [d[0], d[1] - 1.2, d[2]], arrivee: [d[0] + (i ? -30 : 26), d[1] - 40, d[2] + 3], debut: l, pop: l + CHUTE_AVANT_POP, chuteLibre: 0.09, contact: l + 520, amplitude: 9, phase: i * 17, graine: 7 + i };
});

// ——— Mondo ———
// En place dès l'image 0, à gauche sous le hook. Il dit la phrase ; sur « parachuté » sa lune pointe le castor ; quand
// la caisse lui frôle le nez il sursaute ; sur « depuis un avion » il lève les yeux, sa lune montre l'avion.
/** là où Mondo regarde l'avion (milieu de sa route) */
const ROUTE_VUE: V3 = [(ROUTE_DE[0] + ROUTE_A[0]) / 2, (ROUTE_DE[1] + ROUTE_A[1]) / 2, (ROUTE_DE[2] + ROUTE_A[2]) / 2];
const ECRAN_MONDO = { x: 172, y: 872, largeur: 200, distance: 7.3 };
const GESTES_MONDO = [
  G.pointer({ a: PARACHUTE - 2, fin: DEPUIS - 6, cible: [0.1, 0.8, 0.6], portee: 2.1, grossit: 1.6 }),
  G.sursauter({ a: FROLE - 4, force: 1.15, duree: 13 }),
  G.regarder({ debut: BASCULE - 3, fin: PLAN.to + 10, vers: ROUTE_VUE }),
  G.pointer({ a: AVION - 4, fin: PLAN.to + 10, cible: ROUTE_VUE, portee: 2.4, grossit: 1.5, expression: 'joie' }),
];
export function mondoS01(f: number, cam: (f: number) => Cam): MondoGuideProps {
  return { f, cam, depuis: PLAN.from, ecran: ECRAN_MONDO, voix: L01, lumiere: LUMIERE_MONDO.soir, gestes: GESTES_MONDO, ombre: false, retard: 0.45 };
}

export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS01(f);
  const h = heros(f);
  // le castor : affolé (boucle de 64 images : yeux ronds, coup d'œil vers le bas, yeux serrés) ; sur « depuis » il lève les yeux vers l'avion
  const leve = sat((f - (BASCULE - 5)) / 5);
  const regard: [number, number] | undefined = leve > 0 ? [0.55 * leve, 0.95 * leve] : undefined;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} {...RK.ombres}>
        <CielNuages descente={DESCENTE_0 + ((f - PLAN.from) / 30) * RK.vitesse} altitude={ALTITUDE} />
        <CaisseParachute {...h} f={f} graine={1} respiration={1.2} ondulation={1.2}>
          <Castor f={f - PLAN.from + 4} action="caisseVent" at={CASTOR_CAISSE.at} taille={CASTOR_CAISSE.taille} bord={CASTOR_CAISSE.bord} graine="heros" regard={regard} />
        </CaisseParachute>
        {f >= PASSAGE.debut - 30 ? <Avion {...passageAvion(f, PASSAGE)} roulis={mel(34, 14, doux((f - BASCULE) / 34)) + 3 * Math.sin(f * 0.3)} /> : null}
        {AUTRES.map((o, i) => (f >= o.debut ? <CaisseParachute key={i} {...etatDescente(f, o).props} f={f} echelle={ECHELLE_AUTRES} epaisseurSuspentes={0.06} /> : null))}
        <MondoGuide {...mondoS01(f, camS01)} />
      </Stage>
    </AbsoluteFill>
  );
};
// ——— les repères sonores ———
export const CUES_S01: Cue[] = [
  { id: 's01_vent', image: PLAN.from, son: 'vent_chute', note: 'fond du plein ciel, en boucle jusqu’à la coupe' },
  { id: 's01_cri', image: PLAN.from + 2, son: 'cri_castor', note: 'premier son de la vidéo : le castor affolé' },
  { id: 's01_toile0', image: PLAN.from + 5, son: 'toile_claque', gain_db: -11, note: 'la toile du héros claque au vent' },
  { id: 's01_toile1', image: FROLE - 12, son: 'toile_claque', gain_db: -12, note: 'la caisse repart vers Mondo' },
  { id: 's01_cri2', image: FROLE - 3, son: 'cri_castor', gain_db: -19, note: 'la caisse frôle Mondo, il sursaute' },
  { id: 's01_avion', image: PASSAGE_PRES - im(sons.avion_passage.repere_s.passage), son: 'avion_passage', note: `le passage du fichier (2,3 s) tombe sur l’image ${PASSAGE_PRES} : l’avion surgit dans le cadre, puis s’éloigne` },
  { id: 's01_bascule', image: BASCULE_FIN - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'la caméra bascule vers le haut : le « tup » du fichier tombe sur la fin du mouvement' },
  ...POPS_S01.map((p, i): Cue => ({ id: `s01_pop${i}`, image: p, son: 'toile_pop', note: `parachute ${i + 1} qui s’ouvre derrière l’avion` })),
];
