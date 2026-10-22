import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, V3 } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { E, kf, noise, wobble } from '../../../../anim/motion';
import { Humain, PEINT_TRAIT, priseHumain, progresPeinture } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { REPERES_LONDRES as RL } from '../../decors/Londres';
import { BlocNumerote, PileBlocs } from '../../decors/Pont';
import { Pinceau } from '../../objets/index';
import { CompteurBlocs } from '../../habillage/index';
import { SHOTS, motDe } from '../../timing';
import { DecorLondres, H, W, sat, versMondeLacet } from './commun';

// S05 — LE moment « blocs » : « En pièces détachées : dix mille blocs de granit, chacun numéroté. » (4 s), TROIS TEMPS :
//   1. « En pièces détachées : » — le pont se DÉMONTE de haut en bas, les blocs se soulèvent et s'envolent, numéros visibles ;
//   2. « dix mille blocs de granit, » — très gros plan sur le quai : un ouvrier peint « 127 » sur un bloc, trois coups de
//      pinceau (langue tirée) ; le compteur grimpe et claque « 10 000 » sur « mille », « BLOCS » se plaque ;
//   3. « chacun numéroté. » — recul sur le quai : les piles numérotées s'accumulent (les blocs se posent un à un), l'ouvrier
//      brandit son pinceau, l'acheteur se frotte les mains, et derrière eux ce qui reste du pont continue de s'effeuiller.

const S = SHOTS.S05;
const m = (fragment: string, occurrence = 0) => motDe('L05', fragment, occurrence);

// ——— la partition (images GLOBALES) ———
/** coupe 1 → 2 : sur « dix » */
const COUPE1 = m('dix') - 2;
/** coupe 2 → 3 : sur « chacun » */
const COUPE2 = m('chacun') - 1;
/** les trois coups de pinceau (début de chaque trait) : 0 / 0,48 / 0,98 s, comme le son pinceau_x3 */
const TRAITS = [COUPE1 + 4, COUPE1 + 18, COUPE1 + 33];
const FINI = TRAITS[2] + PEINT_TRAIT + 2;
/** le compteur claque « 10 000 » sur « mille », « BLOCS » sur « blocs » */
const DING = m('mille') + 4;
const MENTION = Math.max(DING + 2, m('blocs'));

/** progression du pont : entier à la coupe, il s'effeuille de haut en bas */
const progresPont = (f: number) => kf(f, [[S.from + 1, 1], [COUPE1, 0.5, E.inOut], [COUPE2, 0.37, E.linear], [S.to, 0.27, E.linear]]);
/** les piles du quai se remplissent pendant qu'on regarde le pinceau, puis à vue */
const progresPiles = (f: number) => kf(f, [[COUPE1, 0.45], [COUPE2, 0.62, E.linear], [S.to - 4, 1, E.linear]]);

export const S05_INSTANTS = { coupe1: COUPE1, coupe2: COUPE2, traits: TRAITS, fini: FINI, ding: DING, mention: MENTION, compteur: COUPE1 };

// ——— le chantier du quai (repère local : origine = les pieds du peintre, +Z local = vers la caméra, au nord-nord-ouest) ———
const LACET = -150;
const O: V3 = [-25.8, RL.yQuai, -13.0];
const loc = (p: V3): V3 => versMondeLacet(p, O, LACET);
/** hauteur des madriers sous les piles */
const MADRIER = 0.2;
/** le bloc qu'on peint : à la gauche du peintre (à droite à l'image), posé sur un bloc déjà numéroté */
const N_PEINT = 127;
const BLOC_PEINT = loc([0.8, MADRIER + 0.5, 0]);
const BLOC_DESSOUS = loc([0.78, MADRIER, 0.02]);

const peintre: Etape[] = [{ de: 0, action: 'peintNumero', cles: { c1: TRAITS[0] - COUPE1, c2: TRAITS[1] - COUPE1, c3: TRAITS[2] - COUPE1, fini: FINI - COUPE1 }, tourne: 12 }];
const qPeintre = (f: number) => ({ f: f - COUPE1, sequence: peintre, at: O, yaw: LACET, graine: 'joe', physique: '0' });
/** l'acheteur, ravi, se frotte les mains à côté des piles (temps 3) */
const ACHETEUR = loc([-1.15, 0, 0.5]);

/** madriers : deux par rangée de piles, le long de X local */
const Madriers: React.FC<{ x0: number; x1: number; z: number }> = ({ x0, x1, z }) => (
  <>
    {[-0.15, 0.15].map((dz) => (
      <Joint key={dz} at={loc([(x0 + x1) / 2, 0, z + dz])} rot={[0, LACET, 0]}>
        <Box size={[x1 - x0, MADRIER, 0.14]} at={[0, MADRIER / 2, 0]} color={dz < 0 ? '#7a5a3c' : '#8a6845'} />
      </Joint>
    ))}
  </>
);

/** les piles : rangées derrière le peintre, une pile à côté du bloc peint, deux groupes au premier plan */
const RANG = 0.5 + 0.28 * 1.4;
const Chantier: React.FC<{ f: number }> = ({ f }) => {
  const p = progresPiles(f);
  return (
    <>
      <Madriers x0={0.15} x1={5.5} z={0} />
      {[0, 1, 2].map((r) => (
        <Madriers key={r} x0={-2.6} x1={6.5} z={-3.95 + r * RANG} />
      ))}
      <Madriers x0={-2.2} x1={3.2} z={3.35} />
      <Madriers x0={-2.2} x1={3.2} z={3.35 + RANG} />
      {/* à côté du bloc peint : déjà numérotés */}
      <PileBlocs position={loc([1.42, MADRIER, -0.25])} lacet={LACET} colonnes={3} rangs={1} etages={3} inegal={0.4} premier={118} graine={3} progres={sat(p * 2.4)} />
      {/* les rangées du fond */}
      <PileBlocs position={loc([-2.5, MADRIER, -4.2])} lacet={LACET} colonnes={7} rangs={3} etages={4} inegal={0.7} premier={31} graine={1} progres={sat(p * 1.25)} />
      {/* premier plan : deux rangées basses en travers du bas du cadre, les blocs s'y posent à vue (numéros sur le dessus) */}
      <PileBlocs position={loc([-2.1, MADRIER, 3.1])} lacet={LACET} colonnes={4} rangs={2} etages={1} inegal={0} premier={128} graine={5} progres={sat((p - 0.5) * 2.1)} />
    </>
  );
};

// ——— caméras ———
/** 1. le démontage : trois quarts sur le pont (REPERES_LONDRES.cameras.s05Pont), la caméra recule et monte un peu */
const PONT_A: Cam = RL.cameras.s05Pont;
const PONT_B: Cam = { pos: [-20.4, 9.6, -18.8], target: [-2.4, 4.9, 1.5], fov: 50 };
/** 2. le pinceau : face au peintre et à son bloc, à hauteur de poitrine (le soleil derrière eux) */
const BLOC_A: Cam = { pos: loc([0.78, 1.2, 6.3]), target: loc([0.6, 1.07, 0]), fov: 39, bokeh: 1.2 };
const BLOC_B: Cam = { pos: loc([0.9, 1.18, 5.7]), target: loc([0.62, 1.06, 0]), fov: 39, bokeh: 1.2 };
/** 3. le quai : les piles au premier plan, le pont effeuillé et le soleil derrière */
const QUAI_A: Cam = { pos: loc([0.2, 2.1, 8.0]), target: loc([0.38, 1.35, 0]), fov: 46, bokeh: 0.4 };
const QUAI_B: Cam = { pos: loc([0.0, 2.5, 9.2]), target: loc([0.38, 1.45, 0]), fov: 46, bokeh: 0.4 };

export function camS05(f: number): Cam {
  if (f < COUPE1) {
    const c = camKeys(f, [[S.from, PONT_A], [COUPE1, PONT_B, E.out]]);
    // le chantier gronde : la caméra tremble un peu
    const d: V3 = [0.035 * noise('s05x', f / 5), 0.03 * noise('s05y', f / 4), 0];
    return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]] };
  }
  if (f < COUPE2) {
    const c = camKeys(f, [[COUPE1, BLOC_A], [COUPE2, BLOC_B, E.linear]]);
    // elle accuse chaque coup de pinceau et le « ding »
    let a = wobble(f, DING, 0.02, 3, 9);
    for (const t of TRAITS) a += wobble(f, t, 0.008, 3, 10);
    return { ...c, pos: [c.pos[0], c.pos[1] + a, c.pos[2]], target: [c.target[0], c.target[1] + a * 0.4, c.target[2]] };
  }
  return camKeys(f, [[COUPE2, QUAI_A], [S.to, QUAI_B, E.out]]);
}

export const PlanS05: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS05(f);
  const temps = f < COUPE1 ? 1 : f < COUPE2 ? 2 : 3;
  const q = qPeintre(f);
  const pin = priseHumain('pinceau', q), pot = priseHumain('pot', q);
  const trace = sat(progresPeinture(f - COUPE1, peintre[0].cles) / 3);
  const ombres = temps === 1 ? RL.ombres(cam) : temps === 2 ? { shadowSize: 7, shadowCenter: loc([0.5, 0, 0]) } : { shadowSize: 15, shadowCenter: loc([1, 0, 0]) };
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RL.look(cam)} frame={f} {...ombres}>
        <DecorLondres f={f} pont={{ progres: progresPont(f), numeros: 1, fenetre: 0.22, envol: 3.2 }} />
        <Chantier f={f} />
        <BlocNumerote n={N_PEINT - 1} position={BLOC_DESSOUS} rotation={[0, LACET + 3, 0]} graine={2} />
        <BlocNumerote n={N_PEINT} position={BLOC_PEINT} rotation={[0, LACET, 0]} trace={f < COUPE1 ? 0 : trace} graine={4} hauteur={1 - 0.04 * Math.max(0, ...TRAITS.map((t) => wobble(f, t, 1, 4, 12)))} />
        {temps >= 2 ? (
          <>
            <Humain {...q} tenue="ouvrierChantier" />
            {pin ? <Pinceau position={pin.at} rotation={pin.rot} peinture={1} echelle={1.15} /> : null}
            {pot ? (
              <Joint at={pot.at} rot={pot.rot}>
                <Box size={[0.19, 0.19, 0.19]} at={[0, -0.095, 0]} color="#7d858e" />
                <Box size={[0.15, 0.02, 0.15]} at={[0, 0.005, 0]} color="#f6f3ea" />
                <Box size={[0.03, 0.09, 0.05]} at={[0.1, -0.05, 0.04]} color="#f6f3ea" />
              </Joint>
            ) : null}
          </>
        ) : null}
        {temps === 3 ? <Humain f={f - COUPE2 + 20} action="frotteMains" tenue="acheteur" at={ACHETEUR} yaw={LACET + 22} graine="mac" /> : null}
        {/* contre-jour : un appoint chaud sur les visages et la face peinte (le soleil est derrière eux) */}
        {temps === 2 ? <pointLight position={loc([1.4, 2.1, 3.2])} color="#ffe9cf" intensity={9} distance={8} decay={1.5} /> : null}
        {temps === 3 ? <pointLight position={loc([-0.5, 3.2, 4.5])} color="#ffe9cf" intensity={22} distance={13} decay={1.4} /> : null}
      </Stage>
      <CompteurBlocs f={f} debut={COUPE1} fin={DING} mentionDebut={MENTION} y={312} px={11} />
    </AbsoluteFill>
  );
};
