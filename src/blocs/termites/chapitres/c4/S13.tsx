import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Butte, CAMERAS_PAYSAGE, LOOK_MACRO_COUCHER, MacroSol, Plaine, Poussiere, REPERES_PAYSAGE, REPERES_SOUSSOL, lookPaysage } from '../../decors/index';
import { Termite } from '../../persos/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { rampe, vivante } from './commun';

// S13 — L13 « Le plus grand ouvrage jamais bâti par un insecte… est un tas de gravats. »
// A (début → « est ») : plan rasant vers le soleil couchant, la butte du premier plan devant, l'océan de buttes derrière.
// B (« est » → fin du plan) : macro au sommet de cette butte, la plaine floue au coucher derrière : le termite se dresse,
//   fier, sur « gravats ». Mondo (moment 4) arrive d'un bond à sa droite, s'assoit (il se pose et s'écrase), le regarde,
//   puis contemple l'horizon avec lui et reste jusqu'à la fin du plan (la fin de marque suit).

const S = SHOTS.S13;
export const S13_GRAVATS = motDe('L13', 'gravats');
/** coupe A → B, 4 images avant « est » */
export const S13_COUPE = motDe('L13', 'est') - 4;
const RP = REPERES_PAYSAGE;
const solSommet = REPERES_SOUSSOL.macro.solSommet;

// ——— A : l'océan de buttes ———
const CA = CAMERAS_PAYSAGE.S13;
/** horizon baissé vers y ≈ 450 (la cible conseillée laissait 60 % de ciel vide) */
const baisse = (c: Cam): Cam => ({ ...c, target: [c.target[0], c.target[1] - 27, c.target[2]] });
const camA = (f: number): Cam => vivante(mixCam(baisse(CA.debut), baisse(CA.fin), rampe(f, S.from, S13_COUPE + 8)), f, 0.05);

// ——— B : macro (1 u = 1 cm) ———
const TX = -0.35, TZ = 0.75;
/** pieds du termite, sur le tas de boulettes fraîches du sommet */
export const TERMITE_S13: V3 = [TX, solSommet(TX, TZ), TZ];
const TY = TERMITE_S13[1];
// caméra au ras du tas (≈ 4 cm), qui lève un peu le nez : pieds vers y ≈ 1340, tête vers 850-950, antennes dans le cadre,
// sol du sommet ≤ 30 % en bas, l'océan de buttes flou derrière
const B0: Cam = { pos: [TX + 1.52, TY + 0.1, TZ + 3.75], target: [TX + 0.17, TY + 0.38, TZ], fov: 30, bokeh: 6.5 };
const B1: Cam = { pos: [TX + 1.42, TY + 0.1, TZ + 3.5], target: [TX + 0.17, TY + 0.39, TZ], fov: 30, bokeh: 6.5 };
const camB = (f: number): Cam => vivante(mixCam(B0, B1, rampe(f, S13_COUPE, S.to)), f, 0.008);
export const camS13 = (f: number): Cam => (f < S13_COUPE ? camA(f) : camB(f));

// ——— Mondo, à droite du termite ———
const ARRIVEE = S13_COUPE + 10;
const ASSIS = ARRIVEE + 8;
const TETE_TERMITE: V3 = [TX, TY + 0.45, TZ + 0.45];
const HORIZON: V3 = [TX - 40, TY + 14, TZ - 260];
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camB,
  depuis: S13_COUPE,
  ecran: { x: 830, y: 1010, largeur: 270, sol: solSommet(TX + 0.8, TZ) },
  lumiere: LUMIERE_MONDO.soir,
  retard: 0.4,
  faceCamera: 0.3,
  gestes: [
    G.surgir({ a: ARRIVEE, de: [1.4, 0.9, 0], coucou: false }),
    G.rebondir({ a: ASSIS, force: 0.7, surprise: 0, joie: 0 }),
    G.regarder({ debut: ASSIS + 2, fin: S13_GRAVATS + 22, vers: TETE_TERMITE, tete: 1 }),
    G.exprimer({ debut: ASSIS + 2, fin: S13_GRAVATS, expression: 'curieux' }),
    G.exprimer({ debut: S13_GRAVATS + 2, fin: S13_GRAVATS + 22, expression: 'joie' }),
    G.hocher({ a: S13_GRAVATS + 6, fois: 1, amplitude: 9 }),
    G.regarder({ debut: S13_GRAVATS + 24, fin: S.to + 90, vers: HORIZON, tete: 1 }),
    G.exprimer({ debut: S13_GRAVATS + 24, fin: S.to + 90, expression: 'joie' }),
  ],
});

export const PlanS13: React.FC<{ f: number }> = ({ f }) => {
  if (f < S13_COUPE) {
    const cam = camA(f);
    const devant: V3 = [cam.pos[0] + (cam.target[0] - cam.pos[0]) * 0.05, 0, cam.pos[2] + (cam.target[2] - cam.pos[2]) * 0.05];
    return (
      <AbsoluteFill style={{ background: '#e08a4a' }}>
        <Stage width={W} height={H} cam={cam} look={lookPaysage('coucher')} frame={f} shadowSize={CA.ombreTaille}>
          <Plaine f={f} look="coucher" densite={0.3} sauf={[RP.buttePremierPlan]} degager={RP.degager} centre={[0, 0, 0]} />
          <Butte f={f} position={RP.buttePremierPlan} look="coucher" />
          <Poussiere f={f} centre={devant} rayon={9} hauteur={5} />
        </Stage>
      </AbsoluteFill>
    );
  }
  const l = f - S13_COUPE;
  return (
    <AbsoluteFill style={{ background: '#e08a4a' }}>
      <Stage width={W} height={H} cam={camB(f)} look={LOOK_MACRO_COUCHER} frame={f} {...REPERES_SOUSSOL.ombres.macro}>
        <MacroSol vue="sommet" f={f} look="coucher" />
        {/* appoint chaud mais neutre de 3/4 face (corps crème, tête brun-orangé lisibles) + liseré de contre-jour doré */}
        <pointLight position={[TX + 1.1, TY + 1.0, TZ + 1.7]} color="#fff6ec" intensity={7} distance={6} decay={1.5} />
        <pointLight position={[TX - 0.5, TY + 1.0, TZ - 1.3]} color="#ffc070" intensity={3.2} distance={4} decay={1.5} />
        <Termite f={l} suite={[[0, 'repos'], [S13_GRAVATS - S13_COUPE - 8, 'fier']]} at={TERMITE_S13} yaw={16} graine="fierS13" />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
