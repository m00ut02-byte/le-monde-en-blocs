import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { DESERT_AUBE } from '../../kit/saisons';
import { E, kf } from '../../../anim/motion';
import { AssiseTravail, REPERES_ASSISE } from '../decors/Pyramide';
import {
  BlocPierre, Corde, Cubes, Eclats, Gouttes, HAUTEUR_TRAINEAU, instantsPose, OptionsPose, PanierPains, Planche, poseBloc, PoseDuBloc, Poussiere, reperesTraineau, Traineau,
} from '../objets';

// Composition de test de la brique « objets » (300 images), dans le VRAI décor de l'assise de travail :
//   A  (0-124)    LA POSE comme en S01 : le traîneau arrive, le bloc glisse dans le logement central (impact 68)
//   A2 (125-169)  la pose vue de face, de près : « notre bloc », une seule poussée (impact 149)
//   B  (170-239)  un traîneau chargé, tiré par deux cordes tendues entre des points mobiles (à-coups 174, 196, 218)
//   C  (240-299)  les effets : éclats à chaque coup d'outil, gouttes, gerbe de poussière, panier de pains
// Les piquets sombres tiennent la place des mains des haleurs ; le pic est un bouche-trou (les vrais sont à l'agent ouvrier).

const R = REPERES_ASSISE;
const Y = R.yTerrasse;
const VIDES = [4, 6] as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// ——— plan A : la pose de S01 ———
const LOG_A = R.logements[4];
const IMPACT_A = 68;
const POSE_A: OptionsPose = { depart: [LOG_A.arret[0], Y + HAUTEUR_TRAINEAU, LOG_A.arret[2]], logement: LOG_A.sol, impact: IMPACT_A };
const INS_A = instantsPose(POSE_A);
const A_COUPS_A = [-6, 16, 94, 108]; // il glisse déjà à l'image 0 ; second à-coup pour arriver ; deux pour dégager à vide
const CELLULE_A: V3 = [30, 75, -58];
/** x du traîneau : un cube avant le logement à l'image 0 (déjà en mouvement), arrêté en face avant les leviers, puis il dégage. */
function xTraineauA(f: number) {
  const x0 = LOG_A.approche[0], x1 = LOG_A.arret[0];
  return kf(f, [[-6, x0 - 0.28], [6, x0 + 0.5, E.out], [16, x0 + 0.56], [30, x1, E.out], [94, x1], [104, x1 + 0.75, E.out], [108, x1 + 0.78], [120, x1 + 1.7, E.out], [124, x1 + 1.75]]);
}
function camA(f: number): Cam {
  // image 0 : la caméra conseillée par le décor (bloc au centre gauche, logement sombre à droite) ; puis elle
  // accompagne le bloc jusqu'en face du logement et se rapproche pour la pose (le logement au centre du cadre)
  const c0 = R.cameras.s01Image0;
  const vers = (dx: number, k: number): Cam => {
    const t: V3 = [c0.target[0] + dx, c0.target[1] - 0.04, c0.target[2] - 0.3];
    return { ...c0, target: t, pos: [t[0] + (c0.pos[0] + dx * 0.9 - t[0]) * k, t[1] + (c0.pos[1] - t[1]) * k, t[2] + (c0.pos[2] - t[2]) * k] };
  };
  const base = camKeys(f, [[0, c0], [INS_A.leviers, vers(0.9, 0.9), E.inOut], [IMPACT_A, vers(0.95, 0.8), E.linear], [124, vers(1.0, 0.76), E.out]]);
  return shake(shake(base, f, IMPACT_A, 0.085, 10, 8), f, INS_A.debutGlisse, 0.012, 12, 10);
}
/** Les deux cordes d'un traîneau et les piquets qui tiennent la place des mains (points mobiles). */
const Attelage: React.FC<{ f: number; pos: V3; aCoups: number[]; mains: number; effort?: number }> = ({ f, pos, aCoups, mains, effort = 0 }) => {
  const rep = reperesTraineau(pos, 90);
  return (
    <>
      {[1, -1].map((cote) => {
        // les mains : devant le traîneau, à 0,8 du sol, deux files écartées de 0,9 ; elles se baissent à l'à-coup
        const pts: V3[] = Array.from({ length: mains }, (_, i) => [pos[0] + 2.4 + i * 1.25, Y + 0.8 - 0.09 * effort + 0.012 * Math.sin(f * 0.6 + i * 1.7 + cote), pos[2] + cote * 0.45] as V3);
        return (
          <React.Fragment key={cote}>
            <Corde points={[cote > 0 ? rep.attacheDroite : rep.attacheGauche, ...pts]} f={f} aCoups={aCoups} />
            <Cubes cubes={pts.map((p) => ({ p: [p[0], (p[1] + Y) / 2 - 0.05, p[2]] as V3, t: [0.11, p[1] - Y - 0.1, 0.11] as V3, couleur: '#4a3526' }))} />
          </React.Fragment>
        );
      })}
    </>
  );
};
const PlanA: React.FC<{ f: number }> = ({ f }) => {
  const pose = poseBloc(f, POSE_A);
  const charge = f < INS_A.leviers; // avant les leviers, le bloc voyage avec le traîneau
  // le traîneau est chassé d'un rien vers le sud quand le bloc le quitte
  const posT: V3 = [xTraineauA(f), Y + pose.sautTraineau, LOG_A.arret[2] + pose.reculTraineau];
  const talon = (im: number, quel: 'talonGauche' | 'talonDroit') => reperesTraineau([xTraineauA(im), Y, LOG_A.arret[2]], 90)[quel];
  return (
    <>
      <Traineau position={posT} lacet={90} charge={charge ? 'calcaire' : false} celluleBloc={CELLULE_A} />
      {charge ? null : <PoseDuBloc f={f} {...POSE_A} cellule={CELLULE_A} />}
      <Attelage f={f} pos={posT} aCoups={A_COUPS_A} mains={3} />
      {A_COUPS_A.map((a) => (
        <React.Fragment key={a}>
          <Poussiere f={f} mode="trainee" depart={a} duree={10} quantite={12} origine={(im) => talon(im, 'talonGauche')} direction={[-1, 0.5, -0.2]} taille={0.8} sol={Y} graine={a + 20} />
          <Poussiere f={f} mode="trainee" depart={a} duree={10} quantite={12} origine={(im) => talon(im, 'talonDroit')} direction={[-1, 0.5, 0.3]} taille={0.8} sol={Y} graine={a + 21} />
        </React.Fragment>
      ))}
    </>
  );
};

// ——— plan A2 : la pose de face, « notre bloc », une seule poussée ———
const LOG_B = R.logements[6];
const IMPACT_A2 = 149;
const POSE_A2: OptionsPose = { depart: [LOG_B.arret[0], Y + HAUTEUR_TRAINEAU, LOG_B.arret[2]], logement: LOG_B.sol, impact: IMPACT_A2, poussees: 1 };
function camA2(f: number): Cam {
  const x = LOG_B.sol[0];
  const base = camKeys(f, [
    [125, { pos: [x + 2.9, Y + 2.25, R.zRangee + 7.6], target: [x + 0.05, Y + 0.5, R.zRangee + 0.7], fov: 30, bokeh: 1.8 }],
    [169, { pos: [x + 2.6, Y + 2.15, R.zRangee + 6.9], target: [x + 0.05, Y + 0.5, R.zRangee + 0.6], fov: 30, bokeh: 1.8 }, E.linear],
  ]);
  return shake(base, f, IMPACT_A2, 0.085, 10, 8);
}
const PlanA2: React.FC<{ f: number }> = ({ f }) => {
  const pose = poseBloc(f, POSE_A2);
  const ins = instantsPose(POSE_A2);
  const posT: V3 = [LOG_B.arret[0], Y + pose.sautTraineau, LOG_B.arret[2] + pose.reculTraineau];
  return (
    <>
      <Traineau position={posT} lacet={90} charge={f < ins.leviers ? 'notre' : false} />
      {f < ins.leviers ? null : <PoseDuBloc f={f} {...POSE_A2} notreBloc graine={3} />}
      <Attelage f={f} pos={posT} aCoups={[]} mains={2} />
    </>
  );
};

// ——— plan B : traîneau chargé, cordes tendues entre des points mobiles ———
const A_COUPS_B = [174, 196, 218];
const X0_B = 21.5, Z_B = -47.5;
function avanceB(f: number) {
  let d = 0;
  for (const a of A_COUPS_B) d += 0.6 * E.out(clamp01((f - a) / 13));
  return d;
}
function camB(f: number): Cam {
  // dans l'axe de la corde, devant l'équipe, tournée vers le traîneau (le cadrage de S09) : face est du bloc au soleil, face nord à l'ombre
  const x = X0_B + avanceB(f) * 0.85 + (f - 170) * 0.004;
  return { pos: [x + 9.2, Y + 1.75, Z_B - 2.3], target: [x + 1.2, Y + 0.62, Z_B - 0.05], fov: 31, bokeh: 1.2 };
}
const PlanB: React.FC<{ f: number }> = ({ f }) => {
  const posT: V3 = [X0_B + avanceB(f), Y, Z_B];
  const effort = A_COUPS_B.reduce((s, a) => s + (f >= a ? Math.exp(-(f - a) / 5) : 0), 0);
  const rep = (im: number) => reperesTraineau([X0_B + avanceB(im), Y, Z_B], 90);
  return (
    <>
      <Traineau position={posT} lacet={90} charge="notre" arrime />
      <Attelage f={f} pos={posT} aCoups={A_COUPS_B} mains={3} effort={effort} />
      {A_COUPS_B.map((a) => (
        <React.Fragment key={a}>
          <Poussiere f={f} mode="trainee" depart={a} duree={12} quantite={14} origine={(im) => rep(im).talonGauche} direction={[-1, 0.55, -0.2]} sol={Y} graine={a} />
          <Poussiere f={f} mode="trainee" depart={a} duree={12} quantite={14} origine={(im) => rep(im).talonDroit} direction={[-1, 0.55, 0.2]} sol={Y} graine={a + 3} />
          <Poussiere f={f} depart={a + 1} quantite={10} origine={(im) => rep(im).pointeGauche} direction={[1, 0.5, -0.6]} taille={0.8} force={0.6} sol={Y} graine={a + 5} />
        </React.Fragment>
      ))}
    </>
  );
};

// ——— plan C : les effets (C1 : éclats à chaque coup ; C2 : gouttes, gerbe de poussière, panier) ———
const C0: V3 = [27.5, Y, -44.5]; // le bloc qu'on entaille (posé sur la terrasse)
const COUPS = [247, 257, 267];
const POINTE: V3 = [C0[0] + 0.5, Y + 1.0, C0[2] + 0.15]; // l'arête entaillée (arête est du dessus)
const DEBUT_C2 = 272;
const Q: V3 = [36.5, Y, -46.5]; // C2 : le bloc lâché ; devant lui les gouttes, puis le panier
const CHUTE_C = 281;
const GOUTTES_C = [270, 284];
function camC(f: number): Cam {
  if (f < DEBUT_C2) {
    const base = camKeys(f, [
      [240, { pos: [C0[0] + 3.9, Y + 1.95, C0[2] + 5.6], target: [C0[0] + 0.55, Y + 0.8, C0[2] + 0.2], fov: 30, bokeh: 1.4 }],
      [DEBUT_C2, { pos: [C0[0] + 3.7, Y + 1.9, C0[2] + 5.2], target: [C0[0] + 0.55, Y + 0.8, C0[2] + 0.2], fov: 30, bokeh: 1.4 }, E.linear],
    ]);
    return shake(base, f, COUPS.reduce((m, c) => (c <= f ? c : m), -99), 0.014, 12, 14);
  }
  const base = camKeys(f, [
    [DEBUT_C2, { pos: [Q[0] + 2.7, Y + 2.2, Q[2] + 7.6], target: [Q[0] - 0.1, Y + 0.42, Q[2] + 1.0], fov: 30, bokeh: 1.2 }],
    [299, { pos: [Q[0] + 2.5, Y + 2.1, Q[2] + 7.2], target: [Q[0] - 0.1, Y + 0.42, Q[2] + 1.0], fov: 30, bokeh: 1.2 }, E.linear],
  ]);
  return shake(base, f, CHUTE_C, 0.035, 10, 10);
}
const PlanC: React.FC<{ f: number }> = ({ f }) => {
  if (f < DEBUT_C2) {
    // bouche-trou d'outil : un pic à tête de pierre sombre qui s'arme puis frappe
    const prochain = COUPS.find((c) => c >= f);
    const dernier = [...COUPS].reverse().find((c) => c <= f);
    const arme = prochain === undefined ? 0.5 * clamp01((f - (dernier ?? f)) / 6) : E.inOut(clamp01((prochain - f) / 7)) * Math.min(1, dernier === undefined ? 1 : (f - dernier) / 3);
    return (
      <>
        <BlocPierre position={C0} cellule={[9, 1, 4]} />
        <group position={[POINTE[0] + 0.03, POINTE[1] + 0.03, POINTE[2]]} rotation={[0, -0.5, ((8 + 46 * arme) * Math.PI) / 180]}>
          <Planche taille={[0.9, 0.1, 0.1]} at={[0.52, 0.1, 0]} fil={0} graine={41} />
          <Cubes cubes={[{ p: [0.06, 0.06, 0], t: [0.17, 0.26, 0.17], couleur: '#4a4744' }]} />
        </group>
        {/* éclats de calcaire à chaque coup, avec une bouffée de poussière */}
        <Eclats f={f} origine={POINTE} depart={COUPS} direction={[0.7, 1, 0.6]} quantite={9} sol={Y} graine={3} />
        <Poussiere f={f} origine={POINTE} depart={COUPS} direction={[0.5, 0.7, 0.5]} quantite={12} taille={0.75} force={0.6} vie={15} graine={9} />
      </>
    );
  }
  const tc = f - CHUTE_C;
  return (
    <>
      {/* gerbe de poussière : un bloc lâché de 0,5, écrasement et rebond */}
      <BlocPierre position={[Q[0], Y + (tc < 0 ? 0.5 * (1 - Math.pow(clamp01((tc + 7) / 7), 2)) : 0), Q[2]]} hauteur={tc >= 0 ? 1 - 0.15 * Math.exp(-0.2 * tc) * Math.cos(((2 * Math.PI) / 9) * tc) : 1} sol={Y} cellule={[7, 1, 3]} />
      <Poussiere f={f} origine={[Q[0], Y + 0.04, Q[2]]} depart={CHUTE_C} anneau={0.5} quantite={70} taille={0.9} force={1.5} vie={26} sol={Y} graine={5} />
      <Poussiere f={f} origine={[Q[0], Y + 0.08, Q[2]]} depart={CHUTE_C} anneau={0.5} quantite={22} taille={2.6} force={0.7} vie={32} voile={0.14} sol={Y} graine={6} />
      {/* gouttes : quatre cubes bleus tombent, deux fois */}
      <Gouttes f={f} origine={[Q[0] + 0.45, Y + 2.2, Q[2] + 1.7]} depart={GOUTTES_C} quantite={4} intervalle={4} sol={Y} graine={1} />
      <PanierPains position={[Q[0] - 0.75, Y, Q[2] + 2.2]} rotation={[0, 25, 0]} echelle={1.2} />
    </>
  );
};

const titre = (f: number) =>
  f < 125 ? `A · LA POSE (S01) leviers ${INS_A.leviers}, glisse ${INS_A.debutGlisse}, 2e poussée ${INS_A.secondePoussee}, impact ${IMPACT_A}` : f < 170 ? `A2 · POSE DE FACE, notre bloc, 1 poussée, impact ${IMPACT_A2}` : f < 240 ? 'B · TRAÎNEAU + CORDES, à-coups 174/196/218' : f < DEBUT_C2 ? 'C1 · ÉCLATS, coups 247/257/267' : 'C2 · GOUTTES 270/284 · GERBE 281 · PANIER';

export const PyramideTestObjets: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cam = f < 125 ? camA(f) : f < 170 ? camA2(f) : f < 240 ? camB(f) : camC(f);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={width} height={height} cam={cam} look={DESERT_AUBE} shadowSize={13}>
        <AssiseTravail cote="est" vides={VIDES} />
        {f < 125 ? <PlanA f={f} /> : f < 170 ? <PlanA2 f={f} /> : f < 240 ? <PlanB f={f} /> : <PlanC f={f} />}
      </Stage>
      <div style={{ position: 'absolute', left: 40, top: 1800, color: '#fff', fontFamily: 'monospace', fontSize: 24, textShadow: '0 2px 6px #000' }}>
        {titre(f)} · image {f}
      </div>
    </AbsoluteFill>
  );
};
