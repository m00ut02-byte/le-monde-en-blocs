import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { Box } from '../../../kit/rig';
import { E, noise } from '../../../../anim/motion';
import { CHAISE, Humain, RONDIN_ECART, RONDIN_VITESSE, Rondin, priseHumain } from '../../../persos/Humain';
import type { Etape, QuiQuand } from '../../../persos/Humain';
import { Mule, TIRE_CHARGE } from '../../../persos/Mule';
import { MaisonBois, RueBoueuse, LOOK_APRES_MIDI, REPERES_RUE as RR, reperesMaison } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { W, H, lerp, solLisse } from './commun';

// S06 — « Les maisons en bois, on les fait rouler sur des rondins… habitants compris. »
// Fin d'après-midi chaude. La maison de bois roule vers +X sur ses rondins (avance 0 → 4 sur le plan), tirée par la mule
// (attelée à l'avant, corde au palonnier : la maison la dessine). La caméra, haute (y ≈ 3,1-3,3), part assez large
// (la maison, l'attelage, la mule à droite), puis suit la maison en se rapprochant de la grande fenêtre : derrière, la
// famille dîne (père qui mange, mère qui lève son verre, enfant sur un coussin) ; deux ouvriers pressés portent un rondin
// à l'épaule de l'arrière vers l'avant, le long de la façade, sous les visages. Sur « habitants », l'enfant se tourne
// vers nous et fait coucou.
// Choix : le rondin porté est celui des porteurs (`porteRondin`, à l'épaule, ≈ 1,5 m) et non celui de `porte` de la
// maison (porté à 0,95, il ne tombe pas dans leurs mains) ; `porte` reste à 0 (le rondin arrière sorti reste dans la boue,
// hors cadre à gauche).

const S = SHOTS.S06;
const D = S.to - S.from;
const l = (f: number) => f - S.from;
const AT = RR.s06.maison.at;
const avance = (f: number) => lerp(RR.s06.maison.avance[0], RR.s06.maison.avance[1], l(f) / D);
/** x de la fenêtre (centre de la maison) */
const xw = (f: number) => AT[0] + avance(f);

const HABITANTS = motDe('L06', 'habitants');
/** l'enfant : la main monte sur « habitants » (COUCOU_CLES.leve = 4) */
const COUCOU = HABITANTS - 4;

// ——— caméra (repère relatif à la fenêtre : elle suit la maison) ———
type K = { l: number; pos: V3; target: V3; fov: number };
const KS: K[] = [
  // au ras de la boue, de face, caméra FIXE dans le monde (les clés relatives reculent de l'avance) : les bouts des
  // rondins qui tournent sous l'avant de la maison, l'attelage, la mule entière qui tire (hors de la bande des sous-titres)
  { l: 0, pos: [6.0, 0.8, 21.5], target: [6.0, 1.05, 9], fov: 58 },
  { l: 22, pos: [5.35, 0.82, 21.4], target: [5.35, 1.08, 9], fov: 58 },
  // grue : elle monte et glisse le long de la façade jusqu'à la grande fenêtre (les porteurs passent dessous)
  { l: 62, pos: [0.3, 2.55, 19.0], target: [0.05, 1.6, 8], fov: 44 },
  // la famille, l'enfant qui fait coucou (la traverse de la fenêtre passe au-dessus des têtes)
  { l: 80, pos: [0.12, 2.55, 17.6], target: [0, 1.25, 7.5], fov: 40 },
  { l: D, pos: [0.05, 2.56, 17.2], target: [0, 1.25, 7.5], fov: 40 },
];
export function camS06(f: number): Cam {
  const t = l(f);
  let i = 0;
  while (i + 2 < KS.length && t >= KS[i + 1].l) i++;
  const a = KS[i], b = KS[i + 1];
  const u = E.inOut(Math.min(1, Math.max(0, (t - a.l) / (b.l - a.l))));
  const mix = (p: V3, q: V3): V3 => [lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u)];
  const x = xw(f);
  const pos = mix(a.pos, b.pos), target = mix(a.target, b.target);
  return {
    pos: [x + pos[0] + 0.03 * noise('c6x', f / 21), pos[1] + 0.02 * noise('c6y', f / 25), pos[2]],
    target: [x + target[0], target[1] + 0.012 * noise('c6t', f / 30), target[2]],
    fov: lerp(a.fov, b.fov, u),
    bokeh: 0.8,
  };
}

// ——— les porteurs (pas pressés : l'horloge du geste tourne 3,3 fois plus vite ; ils vont un peu plus vite que leurs pas) ———
const K_PAS = 3.6;
const V_PORT = 0.085;
/** milieu du rondin à l'image 0 du plan (relatif à la fenêtre) : sur « habitants », le porteur de derrière a dépassé l'enfant */
const X_ROND0 = AT[0] - 1.84;
/** à 2,3 m devant la façade (côté caméra) : leurs têtes restent sous les visages de la famille */
const Z_PORT = AT[2] + 5.3;
const qPorteur = (f: number, devant: boolean): QuiQuand => {
  const fh = K_PAS * l(f) + (devant ? 40 : 48);
  const xc = X_ROND0 + V_PORT * l(f) + (devant ? RONDIN_ECART / 2 : -RONDIN_ECART / 2);
  return {
    f: fh,
    action: 'porteRondin',
    at: [xc - RONDIN_VITESSE * fh, solLisse(xc, Z_PORT) - 0.02, Z_PORT],
    yaw: 90,
    cote: 1,
    meneur: devant,
    graine: devant ? 'porteurA' : 'porteurB',
  };
};

// ——— la famille ———
const famille = (f: number) => {
  const R = reperesMaison(avance(f), 0, AT);
  const t = l(f);
  const yA = R.assiseY - CHAISE.y; // sol fictif des adultes : leur assise tombe sur celle des chaises
  const coussin = 0.12;
  const yE = R.assiseY + coussin - CHAISE.y * 0.6;
  const enfant: Etape[] = [
    { de: -200, action: 'mange', periode: 40 },
    { de: COUCOU - S.from - 6, action: 'coucou', cles: { leve: 6 }, cote: 1, tourne: 0, fondu: 5 },
  ];
  return { R, t, yA, yE, coussin, enfant };
};

export const S06_INSTANTS = { coucou: COUCOU, habitants: HABITANTS };

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const c = camS06(f);
  const a = avance(f);
  const R0 = reperesMaison(0, 0, AT);
  // la mule : son horloge suit l'avance de la maison (pas de glisse) ; son `at` reste au départ, le geste avance seul
  const fm = a / TIRE_CHARGE.vitesse;
  const xm = R0.mule.at[0] + a;
  const qa = qPorteur(f, true), qb = qPorteur(f, false);
  const pa = priseHumain('rondin', qa), pb = priseHumain('rondin', qb);
  const F = famille(f);
  const P = F.R.places;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={c} look={LOOK_APRES_MIDI} frame={f} {...RR.ombres(c)}>
        <RueBoueuse f={f} />
        <MaisonBois at={AT} avance={a} porte={0} f={f} />
        <Mule f={fm} geste="tireCharge" at={[R0.mule.at[0], solLisse(xm, R0.mule.at[2], 0.5) - 0.06, R0.mule.at[2]]} yaw={R0.mule.yaw} bat={false} graine="mule" />
        {/* la famille derrière la grande fenêtre */}
        <Humain f={F.t + 30} action="mange" tenue="pere" at={[P.pere.at[0], F.yA, P.pere.at[2]]} yaw={0} appuiY={F.R.tableY - F.yA} periode={46} graine="pere" />
        <Humain
          f={F.t}
          action="leveVerre"
          tenue="mere"
          at={[P.mere.at[0], F.yA, P.mere.at[2]]}
          yaw={0}
          cote={-1}
          appuiY={F.R.tableY - F.yA}
          cles={{ leve: 14, trinque: 28, boit: 44, pose: 66 }}
          graine="mere"
        />
        <Box size={[0.42, F.coussin, 0.4]} at={[P.enfant.at[0], F.R.assiseY + F.coussin / 2, P.enfant.at[2] - 0.2]} color="#a8323a" />
        <Humain f={F.t} sequence={F.enfant} tenue="enfant" taille={0.6} at={[P.enfant.at[0], F.yE, P.enfant.at[2]]} yaw={0} appuiY={(F.R.tableY - F.yE) / 0.6} graine="enfant" />
        {/* les porteurs */}
        <Humain {...qa} tenue="ouvrier1860" variante="1" />
        <Humain {...qb} tenue="ouvrier1860" variante="2" />
        {pa && pb ? <Rondin de={pa.at} a={pb.at} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
