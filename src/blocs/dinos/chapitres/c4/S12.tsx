import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { Humain, repereHumain } from '../../../persos/Humain';
import { ForetCretace, REPERES_FORET as RF } from '../../decors/index';
import { Brochettes, Feu, GlobeTrex, LOOK_GLOBE_TREX, Larve, camGlobeTrex } from '../../objets/index';
import { Trex } from '../../persos/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { FEU, LOOK_C4, doux3, lin, lisse, mixCam, rampe, vivante } from './commun';

// S12 — L12 « Et le T-rex ? Il ne vivait que dans l'ouest de l'Amérique du Nord. Avec un peu de chance… tu es ailleurs. »
// A (globe) : le globe recule doucement, la zone rouge pousse et pulse PILE sur « ouest ».
// B (sur « Avec ») : retour au camp, le voyageur assis au feu, insouciant (il mange une larve, sifflote). Plongée sur lui (le T-rex hors champ), puis recul de
//   trois quarts : derrière lui, au bord de la clairière, le T-rex se dresse de derrière les fougères ; sa tête
//   s'incline vers le voyageur sur « ailleurs ». Mondo 4 surgit en bas à droite, ferme les yeux très fort et tremble
//   jusqu'à la fin. Dernière image : le voyageur à gauche, le T-rex entier derrière lui (≥ 70 % de la largeur).

const S = SHOTS.S12;

export const S12_OUEST = motDe('L12', 'ouest');
export const S12_AVEC = motDe('L12', 'Avec');
export const S12_AILLEURS = motDe('L12', 'ailleurs');
/** coupe globe → camp */
export const S12_CAMP = S12_AVEC - 2;
/** le T-rex se dresse : commence à la coupe, la tête s'incline (0,85 × durée) sur « ailleurs » */
const DRESSE = Math.round((S12_AILLEURS + 2 - S12_CAMP) / 0.85);

// ——— A : le globe ———
const camA = (f: number): Cam => vivante(camGlobeTrex(0.85 - 0.3 * doux3(lin(f, S.from, S12_CAMP))), f, 0.4);

// ——— B : le camp ———
const TREX: V3 = [0.8, 0, -6.8];
/** dans le passage dégagé du camp vers la rivière ; 3/4 : caméra à +4° du T-rex, voyageur à −14°, la tête part vers lui (gauche de l'image) */
const YAW_TREX = -24;
/** dans ce plan le voyageur s'est assis à l'ouest du feu, face à nous, le feu à sa gauche */
const SIEGE_S12: V3 = [-1.0, 0.02, 0.5];
const YAW_VOY = 15;
/** début : serré sur le voyageur (T-rex flou derrière) ; fin : le T-rex entier derrière lui, de trois quarts */
/** la caméra finale est dans le couloir dégagé de la caméra `recul` de la forêt */
/** plongée sur le voyageur : le T-rex accroupi est hors champ (en haut à droite) ; il n'entre qu'en se dressant */
const CAM_B0: Cam = { pos: [-0.2, 2.9, 3.3], target: [-1.0, 0.45, 0.5], fov: 42 };
const CAM_B1: Cam = { pos: [1.9, 1.4, 10.3], target: [-0.5, 1.8, -2.5], fov: 47 };
const camB = (f: number): Cam => {
  const k = doux3(lin(f, S12_CAMP + 4, S12_AILLEURS + 6));
  const c = mixCam(CAM_B0, CAM_B1, k);
  const focus = Math.hypot(c.pos[0] - SIEGE_S12[0], c.pos[1] - 0.8, c.pos[2] - SIEGE_S12[2]);
  return vivante({ ...c, focus, bokeh: 1.4 * (1 - k) }, f, 0.02);
};

export const camS12 = (f: number): Cam => (f < S12_CAMP ? camA(f) : camB(f));

// ——— Mondo 4 : en bas à droite, il se cache les yeux derrière sa lune ———
const MONDO = { x: 850, y: 1600, largeur: 230, sol: 0.05, tailleMax: 0.6 };
const SURGIT = S12_CAMP + 10;
const CACHE = S12_AILLEURS + 6;
/** il ferme les yeux très fort (paupières closes, inquiet) et tremble, tassé, jusqu'à la fin */
const tremble: Geste = (c) => {
  if (c.f < CACHE - 4) return null;
  const k = lisse((c.f - CACHE + 4) / 6);
  return { ecrase: -0.09 * k, roulis: 3.2 * k * Math.sin(c.f * 2.3), tangage: 4 * k, dep: [0.012 * k * Math.sin(c.f * 3.1), -0.04 * k, 0] };
};
const propsMondoS12 = (f: number): MondoGuideProps => ({
  f,
  cam: camS12,
  depuis: S12_CAMP,
  ecran: MONDO,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  visible: f >= S12_CAMP,
  gestes: [
    G.surgir({ a: SURGIT, de: [0, -1.3, 0], coucou: false }),
    G.regarder({ debut: SURGIT + 6, fin: CACHE - 4, vers: [TREX[0], 5, TREX[2]], tete: 1 }),
    G.sursauter({ a: S12_AILLEURS - 2, force: 0.6, duree: 8 }),
    G.exprimer({ debut: CACHE, fin: S.to + 40, expression: 'inquiet', paupiere: 2 }),
    tremble,
  ],
});

const qVoy = (f: number) => ({ f: f - S12_CAMP + 20, action: 'insouciant' as const, at: SIEGE_S12, yaw: YAW_VOY, graine: 'zoe' });

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS12(f);
  if (f < S12_CAMP) {
    return (
      <AbsoluteFill style={{ background: '#05070d' }}>
        <Stage width={W} height={H} cam={cam} look={LOOK_GLOBE_TREX} frame={f}>
          <GlobeTrex f={f} zone={rampe(f, S12_OUEST - 3, S12_OUEST + 12)} />
        </Stage>
      </AbsoluteFill>
    );
  }
  const q = qVoy(f);
  const main = repereHumain('brochette', q);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RF.look(LOOK_C4, cam)} {...RF.ombres(cam)} frame={f}>
        <ForetCretace look={LOOK_C4} f={f} />
        <Trex f={f - S12_CAMP} action="seDresse" duree={DRESSE} at={TREX} yaw={YAW_TREX} />
        <Feu f={f} at={FEU} flammes={0.6} fumee={0.6} />
        <Brochettes f={f} at={FEU} cuisson={1} />
        <Humain {...q} tenue="voyageur" />
        {main ? <Larve f={f} at={main as V3} rotation={[0, YAW_VOY + 90, 0]} cuite={1} gigote={0} lueur={0.3} /> : null}
        <MondoGuide {...propsMondoS12(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
