import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, wobble } from '../../../../anim/motion';
import { Stage } from '../../../kit/Stage';
import { Cam, V3, mixCam, shake } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { Humain, priseHumain, vibrationPancarte } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { BusRouge, Londres, REPERES_LONDRES as RL } from '../../decors/Londres';
import { Pancarte, Valise } from '../../objets/index';
import { TAMPON_CLAQUE, TamponAnnee } from '../../habillage/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import type { Cue } from '../../timing';
import { Pigeon, PontLondres, cadrer, doux, sat } from './commun';

// S01 — L'ACCROCHE. Sur le pont, à hauteur d'homme : l'acheteur, de trois quarts, tient déjà sa grosse pancarte rouge
// « VENDU » au-dessus du parapet (lisible dès l'image 0, sans le son). Sur « acheté » il la plante d'un coup sec,
// recule d'un pas, l'admire, puis se frotte les mains en nous regardant. Derrière lui le pont file vers la rive et la
// tour d'horloge ; le bus rouge s'éloigne sur la chaussée. Mondo, à gauche sous le hook, dit la phrase et, sur
// « pont de Londres », pointe la pancarte, les yeux écarquillés.

const PLAN = SHOTS.S01;
const L01 = ligne('L01');

// ——— le minutage (tout vient des mots) ———
/** LE coup sec : la pancarte se plante sur « acheté » (c'est aussi le choc du hook) */
export const PLANTE_S01 = motDe('L01', 'acheté');
const T = PLANTE_S01 - PLAN.from;
const CLES = { leve: T - 13, plante: T, recule: T + 8 };
/** il se frotte les mains */
const FROTTE = T + 30;
/** deux petits bonds d'impatience avant de planter (images locales) */
const BONDS = [14, 34];
/** le tampon « 1968 » claque sur le mot */
const TAMPON = Math.max(PLAN.from, motDe('L01', '1968') - TAMPON_CLAQUE);
const POINTE = motDe('L01', 'pont') - 2;

// ——— la scène ———
const Y_PARAPET = RL.parapet.y;
/** où la pointe du piquet se plante : dessus du parapet sud, entre deux lampadaires */
const PIQUET: V3 = [-9, Y_PARAPET, RL.parapet.zSud];
/** l'acheteur : contre le parapet pour planter, de trois quarts vers la caméra (elle est à l'ouest) */
const LACET = -60;
const A0: V3 = [-8.9, RL.yChaussee, 1.85];
/** après le coup il s'écarte (pas de côté + pas en arrière) : son visage et le panneau côte à côte, sans se masquer */
const ECART: V3 = [0.02, 0, -0.34];
const rad = (d: number) => (d * Math.PI) / 180;
const AVANT: V3 = [Math.sin(rad(LACET)), 0, Math.cos(rad(LACET))];
/** point du monde → repère du personnage planté en A0 */
const CIBLE: V3 = (() => {
  const dx = PIQUET[0] - A0[0], dz = PIQUET[2] - A0[2], c = Math.cos(rad(LACET)), s = Math.sin(rad(LACET));
  return [dx * c - dz * s, PIQUET[1] - A0[1], dx * s + dz * c];
})();
const SUITE: Etape[] = [
  { de: 0, action: 'plantePancarte', cote: 1, cible: CIBLE, cles: CLES, tourne: -30 },
  { de: FROTTE, action: 'frotteMains', tourne: -30 },
];
/** déplacement du personnage (monde) à l'image locale l */
function placeAcheteur(l: number): V3 {
  const pas = kf(l, [[CLES.recule, 0], [CLES.recule + 10, 1, E.out]]);
  // le geste recule de 0,26 ; l'action suivante repart de 0 : on garde le recul (sinon il glisserait vers l'avant)
  const garde = -0.26 * E.inOut(sat((l - FROTTE) / 8));
  return [A0[0] + ECART[0] * pas + AVANT[0] * garde, A0[1], A0[2] + ECART[2] * pas + AVANT[2] * garde];
}
/** bond d'impatience : hauteur et étirement (1 = au repos) */
function bond(l: number): { y: number; s: number } {
  let y = 0, s = 1;
  for (const b of BONDS) {
    const t = l - b;
    if (t < -4 || t > 16) continue;
    if (t < 0) s *= 1 - 0.13 * Math.sin((Math.PI * (t + 4)) / 4);
    else if (t < 8) {
      y += 0.13 * Math.sin((Math.PI * t) / 8);
      s *= 1 + 0.12 * Math.sin((Math.PI * t) / 8);
    } else s *= 1 - wobble(l, b + 8, 0.12, 3.2, 7);
  }
  return { y, s };
}

// ——— la pancarte (à l'échelle de l'homme : panneau de 1,18 × 0,48 à hauteur de visage) ———
const ECHELLE = 0.8;
const RALLONGE = 0.3;
/** le panneau regarde la caméra (ouest), pas le nez de l'acheteur */
const TOURNE_PANNEAU = -99 - LACET;
const BOIS = '#8a6a48';
const PancarteVendu: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Box size={[0.11 * ECHELLE, RALLONGE + 0.1, 0.09 * ECHELLE]} at={[0, RALLONGE / 2 - 0.03, -0.02 * ECHELLE]} color={BOIS} />
    <Pancarte position={[0, RALLONGE, 0]} style="vendu" echelle={ECHELLE} f={f} />
  </>
);
/**
 * Avant de planter, il tient la pancarte penchée vers l'extérieur (le panneau se lit à côté de son visage au lieu de
 * passer derrière son chapeau), puis la redresse en la levant. Pivot : sa main sur le piquet.
 */
const PENCHE = 44;
const penchePancarte = (l: number) => PENCHE * (1 - E.inOut(sat((l - CLES.leve + 4) / 10))) + 3 * Math.sin(l * 0.21);
/** les pigeons du premier plan : [x, z, lacet] sur la chaussée, et leur image d'envol après le coup */
const PIGEONS: [number, number, number, number][] = [
  [-10.35, 0.35, 70, 1],
  [-9.85, 0.8, -150, 3],
  [-10.9, 0.95, 20, 5],
];
/** centre du panneau planté (monde) : ce que vise la caméra, ce que pointe Mondo */
const PANNEAU: V3 = [PIQUET[0], PIQUET[1] + RALLONGE + ECHELLE, PIQUET[2]];

// ——— la caméra ———
// Sur la chaussée, un peu sous le visage (le bord du chapeau ne cache pas les yeux), tournée vers l'est : le panneau
// à droite, l'homme au centre gauche, le pont en enfilade et la tour d'horloge au-dessus de la pancarte.
const CAM_0 = cadrer(PANNEAU, [748, 884], 93.6, 2, 5.35, 60, 0.9);
const CAM_1 = cadrer(PANNEAU, [744, 876], 93.2, 2, 4.95, 60, 0.9);
export function camS01(f: number): Cam {
  const u = sat((f - PLAN.from) / (PLAN.to - PLAN.from));
  return shake(mixCam(CAM_0, CAM_1, doux(u)), f, PLANTE_S01, 0.03, 10, 9);
}
const LOOK = RL.look(CAM_0);

// ——— le bus : il vient de nous dépasser et s'éloigne vers la rive est ———
const BUS_VITESSE = 0.13;
const busX = (l: number) => 2.2 + BUS_VITESSE * l;

// ——— Mondo ———
const ECRAN_MONDO = { x: 150, y: 870, largeur: 178 };
const GESTES_MONDO = [
  G.regarder({ debut: motDe('L01', 'Américain'), fin: PLANTE_S01 - 3, vers: [A0[0], 7.6, A0[2]] as V3 }),
  G.sursauter({ a: PLANTE_S01 + 1, force: 0.7, duree: 10 }),
  G.pointer({ a: POINTE, fin: PLAN.to + 12, cible: PANNEAU, portee: 1.3, grossit: 1.5, expression: 'surpris' }),
];
export function mondoS01(f: number): MondoGuideProps {
  return { f, cam: camS01, depuis: PLAN.from, ecran: ECRAN_MONDO, voix: L01, lumiere: LUMIERE_MONDO.studio, gestes: GESTES_MONDO, ombre: false, retard: 0.4 };
}

export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const l = f - PLAN.from;
  const cam = camS01(f);
  const at = placeAcheteur(l);
  const b = bond(l);
  const q = { f: l, sequence: SUITE, yaw: LACET, graine: 'mac' };
  const tenue = l < CLES.plante;
  // tenue en main : dans le repère du personnage (elle bondit avec lui) ; plantée : fixe dans le monde, elle vibre
  const prise = tenue ? priseHumain('pancarte', { ...q, at: [0, 0, 0] }) : null;
  const w = 1 / Math.sqrt(b.s);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} shadowSize={11} shadowCenter={[PIQUET[0] + 1.5, 6, 1]}>
        <Londres f={f} />
        <PontLondres f={f} sansLampadaire={[[-4.5, 1]]} />
        <BusRouge at={[busX(l), RL.bus.y, RL.bus.zVersEst]} lacet={RL.bus.lacetVersEst} avance={BUS_VITESSE * l} f={f} regard={[0.3, 0]} />
        <group position={[at[0], at[1] + b.y, at[2]]} scale={[w, b.s, w]}>
          <Humain {...q} at={[0, 0, 0]} tenue="acheteur" />
          {prise ? (
            <Joint at={prise.at} rot={prise.rot}>
              <Joint at={[0, 0.42, 0]} rot={[0, 0, -penchePancarte(l)]}>
                <Joint at={[0, -0.42, 0]} rot={[0, TOURNE_PANNEAU, 0]}>
                  <PancarteVendu f={f} />
                </Joint>
              </Joint>
            </Joint>
          ) : null}
        </group>
        {tenue ? null : (
          <Joint at={[PIQUET[0], PIQUET[1] - 0.08, PIQUET[2]]} rot={[0, LACET + TOURNE_PANNEAU, 0]}>
            <Joint rot={[vibrationPancarte(l, CLES) * 0.7, 0, vibrationPancarte(l + 2, CLES) * 0.5]}>
              <PancarteVendu f={f} />
            </Joint>
          </Joint>
        )}
        {/* premier plan : sa valise posée sur le trottoir, trois pigeons qui picorent et s'envolent au coup */}
        <Valise position={[CAM_0.pos[0] + 3.15, RL.yChaussee, 1.78]} lacet={-158} echelle={0.95} />
        {PIGEONS.map(([x, z, lacet, retard], i) => (
          <Pigeon key={i} f={f} at={[x, RL.yChaussee, z]} lacet={lacet} graine={i} envol={f - (PLANTE_S01 + retard)} fuite={[-0.9 + 0.25 * i, 0, -0.5 + 0.1 * i]} taille={1.15} />
        ))}
        <MondoGuide {...mondoS01(f)} />
      </Stage>
      <TamponAnnee f={f} debut={TAMPON} fin={motDe('L01', 'Américain') + 4} x={262} y={1088} px={9} />
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
export const CUES_S01: Cue[] = [
  { id: 's01_ambiance', image: PLAN.from, son: 'ambiance_londres', note: 'fond de Londres dans la brume, en boucle jusqu’à la fin de S03' },
  { id: 's01_clapot', image: PLAN.from, son: 'clapot_tamise', gain_db: -4, note: 'clapot de la Tamise, en boucle jusqu’à la fin de S03 (plus fort en S02)' },
  { id: 's01_mondo', image: PLAN.from, son: 'mondo_apparait', note: 'Mondo est en place dès l’image 0 (pop à 0,26 s)' },
  { id: 's01_bus', image: PLAN.from + 2, son: 'bus_ronron', gain_db: -3, note: 'le bus rouge s’éloigne sur le pont' },
  { id: 's01_tampon', image: TAMPON + TAMPON_CLAQUE, son: 'tampon_claque', note: 'tampon « 1968 » sur le mot' },
  { id: 's01_pancarte', image: PLANTE_S01, son: 'pancarte_plantee', note: 'la pancarte « VENDU » se plante sur « acheté » (choc du hook)' },
];
