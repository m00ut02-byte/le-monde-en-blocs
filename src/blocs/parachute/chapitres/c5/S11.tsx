import React from 'react';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam, shake } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Castor, CLIN_OEIL, SORT_CAISSE } from '../../../castor/Castor';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, extraitVoix } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Poussiere } from '../../../pyramide/objets';
import { CielNuages, REPERES_CIEL as RK } from '../../decors/Ciel';
import { Vallee, REPERES_VALLEE as RV } from '../../decors/Vallee';
import { CaisseParachute, REPERES_CAISSE, etatDescente, instantsDescente, pointCaisse } from '../../objets';
import type { OptionsDescente } from '../../objets';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { CAM_ESSAI, Parterre, capVers, lerp, pivotPour, sat, suspendu, SuspentesMondo, versCap } from './commun';

// S11 — LA CHUTE, en trois temps :
//  (1) LE CIEL (écho de S01) : Geronimo, serein et fier, dans sa caisse sous son parachute, au même cadrage que
//      l'accroche ; Mondo, suspendu à sa lune comme à un parachute, pose la question. Sur « Premier à sauter », la
//      caméra recule : trois autres parachutes autour de lui, trois castors (affolés, eux) qui le regardent.
//  (2) LA PRAIRIE : il touche l'herbe sur « bon », « clac », sort le premier ; sur « avec trois femelles » les trois
//      autres caisses se posent derrière lui.
//  (3) LE BARRAGE NEUF, sur « femelles » (le grand accord) : le barrage finit de monter, Geronimo se retourne, fier,
//      clin d'œil ; une femelle tasse la boue, deux autres arrivent à la nage ; Mondo descend sous sa lune et se pose
//      sur la crête. Il reste en place pour la fin de marque (coupe franche).

const S = SHOTS.S11;
const L11 = ligne('L11');

// ——— les instants ———
const PREMIER = motDe('L11', 'Premier');
const SAUTER = motDe('L11', 'sauter');
const BON = motDe('L11', 'bon');
const AVEC = motDe('L11', 'avec');
const TROIS = motDe('L11', 'trois');
/** contact au sol sur « bon » */
export const CONTACT = BON + 2;
/** coupe ciel → prairie */
export const COUPE_PRAIRIE = CONTACT - 12;
/** coupe prairie → barrage, sur « femelles » (grand accord final de la musique) */
export const COUPE_BARRAGE = motDe('L11', 'femelles');
const RECUL = [PREMIER - 5, SAUTER - 2];
/** contacts des trois autres caisses, sur « avec trois » */
export const CONTACTS_3 = [AVEC + 1, AVEC + 6, TROIS + 1];

// ════════════════════════ (1) LE CIEL ════════════════════════
const TAILLE_G = 0.84; // il tient sous le couvercle de la caisse fermée
const BORD: [number, number] = [0.45, 0.5];
const HT = 4.5; // hauteur de la toile (raccourcie : elle entre dans le cadre large)
const CIEL_SERRE: Cam = { ...RK.cameras.s01, pos: [1.25, 0.15, 7.7], target: [0.05, 0.42, 0], bokeh: 0.9, focus: 7.8 };
const CIEL_LARGE: Cam = { pos: [-2.8, 9, 17.5], target: [0.7, 1.5, 0], fov: 46, bokeh: 0.4, focus: 19 };
const camCiel = (f: number): Cam => {
  const k = E.inOut(sat((f - RECUL[0]) / (RECUL[1] - RECUL[0])));
  const d = (f - S.from) / (COUPE_PRAIRIE - S.from);
  const c = mixCam(CIEL_SERRE, CIEL_LARGE, k);
  // elle vit : lente dérive, puis elle continue de reculer un peu
  return { ...c, pos: [c.pos[0] + 0.25 * Math.sin(f / 19) * (1 - k) - 0.4 * d * k, c.pos[1] + 0.12 * Math.sin(f / 13), c.pos[2] + 0.5 * d] };
};
/** balancement calme de Geronimo (gauche-droite, avant-arrière) */
const bal = (f: number): [number, number] => [4.2 * Math.sin((2 * Math.PI * f) / 66), 1.8 * Math.sin((2 * Math.PI * f) / 87 + 1)];
/** les trois femelles : place (dessous de la caisse), lacet tourné vers lui, phase */
const FEMELLES: { at: V3; lacet: number; graine: number; regard: [number, number] }[] = [
  { at: [-3.6, 4.4, -5], lacet: 24, graine: 4, regard: [0.7, -0.6] },
  { at: [4.5, 0.7, -2.6], lacet: -44, graine: 5, regard: [-0.8, 0.1] },
  { at: [3.8, 6, -13], lacet: -14, graine: 6, regard: [-0.5, -0.6] },
];
const QUESTION = extraitVoix(L11, 'Et', 'Geronimo');
const propsMondoCiel = (f: number): MondoGuideProps => ({
  f,
  cam: camCiel,
  depuis: S.from,
  ecran: { x: 168, y: 905, largeur: 210, distance: 7.2 },
  voix: QUESTION,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  verve: 0.8,
  gestes: [
    suspendu({ fin: S.to + 100 }),
    // la question posée, il se tourne vers Geronimo et le suit des yeux
    G.regarder({ debut: PREMIER - 2, fin: S.to, vers: [0, 1, 0] }),
    G.exprimer({ debut: PREMIER + 2, fin: S.to, expression: 'joie' }),
  ],
});

const PlanCiel: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camCiel(f);
  const b = bal(f), bc = bal(f - 5);
  const pm = propsMondoCiel(f);
  return (
    <Stage width={W} height={H} cam={cam} look={RK.looks.matin} frame={f} {...RK.ombres}>
      <CielNuages descente={220 + ((f - S.from) / 30) * 7} altitude={ALTITUDE} />
      <CaisseParachute f={f} balancement={b} balancementCaisse={[bc[0] * 1.2, bc[1] * 1.2]} hauteurToile={HT} graine={1}>
        <Castor f={f - S.from + 30} action="caisseSerein" variante="geronimo" taille={TAILLE_G} graine="geronimo" bord={BORD} />
      </CaisseParachute>
      {FEMELLES.map((q, i) => {
        const t = f + 17 * (i + 1);
        const y = q.at[1] + 0.35 * Math.sin(t / 21) - ((f - S.from) / 30) * 0.25 * (i - 0.5);
        return (
          <CaisseParachute key={i} position={[q.at[0], y, q.at[2]]} lacet={q.lacet} f={t} balancement={[7 * Math.sin(t / 9.5), 3 * Math.sin(t / 13)]} hauteurToile={HT} graine={q.graine}>
            <Castor f={t} action="caisseVent" vent={0.7} taille={TAILLE_G} graine={`femelle${i}`} bord={BORD} regard={q.regard} />
          </CaisseParachute>
        );
      })}
      <MondoGuide {...pm} />
      <SuspentesMondo props={pm} />
    </Stage>
  );
};
const ALTITUDE = 380;

// ════════════════════════ (2) LA PRAIRIE ════════════════════════
const POSE: V3 = [0, 0, 0];
const LACET_G = 16;
const D_G: OptionsDescente = { depart: [0.9, 6.4, 0.2], arrivee: POSE, debut: COUPE_PRAIRIE - 14, contact: CONTACT, amplitude: 5, dureeAffaissement: 34, graine: 1 };
const INS_G = instantsDescente(D_G);
export const CLAC = INS_G.clac;
const SORT_G = CLAC + 1;
const AVANCE_SORTIE = 3; // l'action démarre déjà tassée : il bondit aussitôt
const SOLS_3: { at: V3; lacet: number }[] = [
  { at: [-5.2, 0, -6.5], lacet: 30 },
  { at: [4.6, 0, -9], lacet: -10 },
  { at: [-0.8, 0, -15], lacet: 12 },
];
const D_3: OptionsDescente[] = SOLS_3.map((s, i) => ({ depart: [s.at[0] + 1.2 - i, 11 + 3 * i, s.at[2] - 0.5], arrivee: s.at, debut: COUPE_PRAIRIE - 30, contact: CONTACTS_3[i], amplitude: 9, phase: 20 * i, graine: 4 + i }));
const PRAIRIE_0: Cam = { pos: [3.4, 0.6, 12.6], target: [0.1, 1.5, 0], fov: 50, bokeh: 0.8, focus: 12.6 };
const PRAIRIE_1: Cam = { pos: [2.6, 0.62, 9.7], target: [0.4, 0.95, 0.6], fov: 50, bokeh: 0.9, focus: 9.2 };
const camPrairie = (f: number): Cam => {
  const k = kf(f, [[COUPE_PRAIRIE, 0], [CONTACT, 0.3, E.linear], [COUPE_BARRAGE, 1, E.out]]);
  return shake(mixCam(PRAIRIE_0, PRAIRIE_1, k), f, CONTACT, 0.08, 9, 8);
};

const PlanPrairie: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camPrairie(f);
  const e = etatDescente(f, D_G);
  const plancher = pointCaisse(REPERES_CAISSE.plancher, POSE, LACET_G);
  const l = f - SORT_G + AVANCE_SORTIE;
  const dehors = f >= SORT_G;
  const bas = sat((l - SORT_CAISSE.envol) / (SORT_CAISSE.sol - SORT_CAISSE.envol));
  const [sx, sz] = versCap(LACET_G);
  const lFile = l - SORT_CAISSE.sol - 1;
  const posePied: V3 = [plancher[0] + sx * SORT_CAISSE.avance * TAILLE_G, 0, plancher[2] + sz * SORT_CAISSE.avance * TAILLE_G];
  return (
    <Stage width={W} height={H} cam={cam} look={RV.look('matin', cam)} frame={f} {...RV.ombres(cam)}>
      <Vallee />
      <Parterre cle="s11" origine={[PRAIRIE_0.pos[0], PRAIRIE_0.pos[2]]} axe={[-0.22, -0.975]} d0={5.4} d1={10} ouverture={0.36} nombre={80} libre={(x, z) => Math.hypot(x, z - 0.5) > 2.6 && Math.abs(x - (0.3 + 0.24 * z)) > 0.85} />
      <CaisseParachute {...e.props} f={f} lacet={LACET_G} cote={[-0.9, -0.45]}>
        {dehors ? null : <Castor f={f - S.from + 30} action="caisseSerein" variante="geronimo" taille={TAILLE_G} graine="geronimo" bord={BORD} />}
      </CaisseParachute>
      {dehors ? (
        lFile < 0 ? (
          <Castor f={l} action="sortCaisse" niveau={1} variante="geronimo" taille={TAILLE_G} at={[plancher[0], plancher[1] * (1 - bas), plancher[2]]} yaw={LACET_G} graine="geronimo" />
        ) : (
          <Castor f={lFile} action="file" variante="geronimo" taille={TAILLE_G} at={pivotPour(posePied, LACET_G, 'file', 0)} yaw={LACET_G} graine="geronimo" />
        )
      ) : null}
      <Poussiere f={f} origine={[0, 0.04, 0]} depart={CONTACT} anneau={0.62} quantite={60} taille={0.9} force={1.5} vie={26} sol={0} couleur={['#cdbf95', '#b9ad82', '#d9cda6', '#a59a70']} />
      <Poussiere f={f} origine={[0, 0.04, 0]} depart={CONTACT} anneau={0.62} quantite={16} taille={2.4} force={0.7} voile={0.14} sol={0} couleur="#d9cda6" />
      {D_3.map((d, i) => {
        const e3 = etatDescente(f, d);
        const i3 = instantsDescente(d);
        return (
          <React.Fragment key={i}>
            <CaisseParachute {...e3.props} f={f + 9 * i} lacet={SOLS_3[i].lacet}>
              {f < i3.clac + 4 ? <Castor f={f + 13 * i} action="caisseVent" vent={0.5} graine={`femelle${i}`} bord={BORD} taille={TAILLE_G} /> : null}
            </CaisseParachute>
            {f >= i3.clac + 4 ? <Castor f={f - i3.clac - 4} action="sortCaisse" niveau={1} taille={TAILLE_G} at={pointCaisse(REPERES_CAISSE.plancher, SOLS_3[i].at, SOLS_3[i].lacet)} yaw={SOLS_3[i].lacet} graine={`femelle${i}`} /> : null}
            <Poussiere f={f} origine={[d.arrivee[0], 0.04, d.arrivee[2]]} depart={d.contact} anneau={0.62} quantite={44} taille={1.1} force={1.5} vie={24} sol={0} couleur={['#cdbf95', '#b9ad82', '#d9cda6', '#a59a70']} graine={40 + i} />
          </React.Fragment>
        );
      })}
    </Stage>
  );
};

// ════════════════════════ (3) LE BARRAGE NEUF ════════════════════════
const B = RV.barrage;
/** point repéré le long de la crête (travers), le long du courant (+ = vers l'aval), à la hauteur y */
const sb = (travers: number, courant = 0, y: number = B.yCrete): V3 => [B.centre[0] + B.travers[0] * travers + B.courant[0] * courant, y, B.centre[2] + B.travers[1] * travers + B.courant[1] * courant];
const T_G = -1.45, T_MONDO = -4.3, T_FEMELLE = 0.2;
const Y_MONDO = 2; // le bout ouest du barrage est un bloc plus haut : il se pose dessus
const TAILLE_MONDO = 0.72;
const R_MONDO = (1.5 * TAILLE_MONDO) / 2;
const GERONIMO_AT = sb(T_G);
const BARRAGE_0: Cam = { pos: sb(-5.5, 18, 5.6), target: sb(-1.2, -3, 1.9), fov: 46 };
const BARRAGE_1: Cam = { pos: sb(-2.9, 8.6, 3.3), target: sb(-1.15, 0, 1.9), fov: 41, bokeh: 0.6, focus: 8.8 };
/** la caméra a fini d'avancer ici ; Mondo est posé juste avant */
const CADRE = Math.min(COUPE_BARRAGE + 17, S.to - 14);
export const POSE_MONDO = Math.min(COUPE_BARRAGE + 15, S.to - 15);
/** clin d'œil de Geronimo */
const DEBUT_REGARD = COUPE_BARRAGE - 3;
export const CLIN = DEBUT_REGARD + CLIN_OEIL;
const camBarrage = (f: number): Cam => {
  const k = kf(f, [[COUPE_BARRAGE, 0], [CADRE, 1, E.out]]);
  const c = mixCam(BARRAGE_0, BARRAGE_1, k);
  // elle ne s'arrête jamais tout à fait
  const d = sat((f - CADRE) / 60);
  return shake({ ...c, pos: [c.pos[0] - B.courant[0] * 0.5 * d, c.pos[1], c.pos[2] - B.courant[1] * 0.5 * d] }, f, POSE_MONDO, 0.025, 9, 9);
};
/** Mondo : accroché à l'écran, DEVANT le gros bloc ouest du barrage, sur lequel il vient se poser */
const MONDO_ECRAN = { x: 236, y: 836, largeur: 232 };
const propsMondoBarrage = (f: number): MondoGuideProps => {
  // il descend sous sa lune : vite puis freiné, comme un parachute
  const haut = kf(f, [[COUPE_BARRAGE - 2, 1150], [POSE_MONDO, 0, E.outQuad]]);
  return {
    f,
    cam: camBarrage,
    depuis: COUPE_BARRAGE,
    retard: 0,
    ecran: { x: MONDO_ECRAN.x, y: MONDO_ECRAN.y - haut, largeur: MONDO_ECRAN.largeur, distance: 5.2 },
    lumiere: LUMIERE_MONDO.desert,
    ombre: false,
    gestes: [
      suspendu({ fin: POSE_MONDO + 1, amplitude: 7, periode: 30 }),
      G.rebondir({ a: POSE_MONDO, surprise: 3, joie: 200, force: 0.9 }),
      G.regarder({ debut: POSE_MONDO + 4, fin: CLIN + 4, vers: [GERONIMO_AT[0], GERONIMO_AT[1] + 0.8, GERONIMO_AT[2]] }),
      // les yeux ouverts sur la dernière image (la fin de marque s'enchaîne en coupe franche)
      G.exprimer({ debut: CLIN + 4, fin: S.to + 60, expression: 'joie', paupiere: 0 }),
    ],
  };
};

const PlanBarrage: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camBarrage(f);
  const barrage = kf(f, [[COUPE_BARRAGE - 6, 0.34], [COUPE_BARRAGE + 12, 0.74, E.linear], [COUPE_BARRAGE + 24, 1]]);
  const eau = B.ySurface(barrage);
  const capAval = (Math.atan2(B.courant[0], B.courant[1]) * 180) / Math.PI;
  const capCam = capVers(GERONIMO_AT, BARRAGE_1.pos);
  const pm = propsMondoBarrage(f);
  const tNage = f - COUPE_BARRAGE + 60;
  return (
    <Stage width={W} height={H} cam={cam} look={RV.look('matin', cam)} frame={f} {...RV.ombres(cam)}>
      <Vallee barrage={barrage} />
      {/* Geronimo : il se retourne vers nous, fier, clin d'œil */}
      <Castor f={f - DEBUT_REGARD} action="regardeCamera" variante="geronimo" at={GERONIMO_AT} yaw={capCam} graine="geronimo" />
      {/* une femelle tasse la boue du barrage tout neuf */}
      <Castor f={f - COUPE_BARRAGE + 9} action="tasseBoue" at={sb(T_FEMELLE, -0.1)} yaw={capCam - 62} graine="femelle0" taille={0.92} />
      {/* les deux autres arrivent à la nage dans la retenue */}
      {[
        { t: -3.2, c: -7.2, g: 'femelle1', d: 0 },
        { t: 1.6, c: -9.6, g: 'femelle2', d: 23 },
      ].map((n) => {
        const cap = capAval + (n.t < 0 ? 8 : -10);
        return <Castor key={n.g} f={tNage + n.d} action="nage" at={pivotPour(sb(n.t, n.c + (f - COUPE_BARRAGE) * 0.02, eau), cap, 'nage', tNage + n.d)} yaw={cap} graine={n.g} />;
      })}
      <MondoGuide {...pm} />
      <SuspentesMondo props={pm} force={kf(f, [[POSE_MONDO + 1, 1], [POSE_MONDO + 7, 0]])} />
    </Stage>
  );
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => (f < COUPE_PRAIRIE ? <PlanCiel f={f} /> : f < COUPE_BARRAGE ? <PlanPrairie f={f} /> : <PlanBarrage f={f} />);

// (H, lerp : gardés pour les calques à venir)
void H;
void lerp;
void T_MONDO;
void Y_MONDO;
void R_MONDO;
