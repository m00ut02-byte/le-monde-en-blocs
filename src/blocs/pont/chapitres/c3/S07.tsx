import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf } from '../../../../anim/motion';
import { Cam, V3, camKeys, shake } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { Stage } from '../../../kit/Stage';
import { Humain, avancePorte, priseHumain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { Arizona, REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { BlocNumerote, PileBlocs, Pont, REPERES_PONT as RP } from '../../decors/Pont';
import { PlanChantier } from '../../objets/index';
import { SHOTS, W, H, motDe } from '../../timing';
import { devantCam, lacetVers } from './commun';
import type { EssaiC3 } from './commun';

// S07 — LE PUZZLE (L07 « En Arizona, on le remonte bloc par bloc, comme un puzzle géant. »), plein soleil.
//   A) le chantier : l'acheteur, au premier plan, tient le plan À L'ENVERS (le pont dessiné a les arches en l'air),
//      penche la tête, le retourne d'un coup : « ah ! ». Derrière lui le pont se remonte, bloc par bloc, numéros visibles ;
//      deux ouvriers s'affairent autour des piles de blocs numérotés.
//   B) au pied de la deuxième pile, caméra basse : l'ouvrier cherche le bloc n° 7 (main en visière), le trouve à ses
//      pieds (le « 7 » s'allume), l'arrache, fait demi-tour, le pose et le cale d'un coup dans son logement : clic,
//      poussière ; il se retourne vers nous d'un bond, poings sur les hanches.

const S = SHOTS.S07;
const m = (fragment: string, occurrence = 0) => motDe('L07', fragment, occurrence);

// ——— minutage (images GLOBALES) ———
/** coupe A → B : juste avant « bloc par bloc » */
const T_B = m('bloc') - 2;
/** le plan : il penche la tête, retourne la feuille sur « on le », « ah ! » sur « remonte » */
const T_PENCHE = S.from + 9;
const T_RETOURNE = m('on') - 1;
const T_AH = m('remonte') - 1;
/** le clic du bloc 7 : sur l'étincelle de la musique, 0,35 s après « géant » */
const T_CLIC = m('géant') + 11;
/** l'ouvrier : il voit le bloc, le soulève, fait demi-tour, le cale */
const T_VU = T_B + 14;
const T_PORTE = T_B + 17;
const PREND = 9;
const T_CALE = T_CLIC - 16;
const T_FIER = T_CLIC + 6;
/** contrechamp : dès qu'il a fait demi-tour, le bloc dans les bras */
const T_E = T_PORTE + PREND + 12;
/** le pont : part de la progression à chaque instant */
const PROGRES: [number, number][] = [[S.from, 0.15], [T_B, 0.58], [T_CLIC, 0.95], [S.to - 6, 1]];
const progresPont = (f: number) => kf(f, PROGRES.map(([t, v]) => [t, v] as [number, number]));

/** Instants exportés pour les repères sonores (CUES_C3). */
export const T07 = {
  debut: S.from,
  retourne: T_RETOURNE,
  ah: T_AH,
  coupe: T_B,
  contrechamp: T_E,
  vu: T_VU,
  souleve: T_PORTE + PREND,
  pose: T_CALE + 6,
  clic: T_CLIC,
  fier: T_FIER,
  fin: S.to - 6,
};

// ——————————————————————————— A) le plan à l'envers ———————————————————————————
const CAM_A0: Cam = { pos: [16, 1.3, 21], target: [-2, -0.58, 0], fov: 44 };
const CAM_A1: Cam = { pos: [15.6, 1.34, 20.5], target: [-2, -0.5, 0], fov: 44 };

const PlanA: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const r = essai?.r ?? {};
  const l = f - S.from;
  const cam = essai?.cam ?? shake(camKeys(f, [[S.from, CAM_A0], [T_B, CAM_A1, E.inOut]]), f, T_AH, 0.03, 10, 8);
  const ref = CAM_A0;
  // l'acheteur : au premier plan à gauche, de trois quarts face, tourné vers la droite du cadre
  const A = devantCam(ref, r.ad ?? 6.0, r.ax ?? -0.6);
  const yawA = lacetVers(A, ref.pos) + (r.ay ?? 26);
  const qa = {
    f: l,
    action: 'lisPlan' as const,
    cles: { penche: T_PENCHE - S.from, retourne: T_RETOURNE - S.from, ah: T_AH - S.from, incline: r.inc ?? 64 },
    at: A,
    yaw: yawA,
    graine: 'mac',
    tourne: -18,
  };
  const plan = priseHumain('plan', qa);
  // les deux ouvriers du second plan
  const J = devantCam(ref, r.jd ?? 12, r.jx ?? 1.55);
  const P = devantCam(ref, 16, 0.5);
  const qp = { f: l + 40, action: 'porteBloc' as const, at: P, yaw: lacetVers(P, [-3, 0, 3]), graine: 'bob', physique: '1' };
  const bloc = priseHumain('bloc', qp);
  const versCam = lacetVers([0, 0, 0], [ref.pos[0] - ref.target[0], 0, ref.pos[2] - ref.target[2]]);
  return (
    <AbsoluteFill style={{ background: '#bcd8f4' }}>
      <Stage width={W} height={H} cam={cam} look={RA.look('jour', cam)} shadowSize={34} shadowCenter={[4, 0, 9]} frame={f}>
        <Arizona f={f} lezard={false} />
        <Pont progres={progresPont(f)} numeros={1} vides={[7]} maree={0.2} />
        {/* piles de blocs numérotés en attente : une grosse au premier plan à droite, d'autres sur le chantier */}
        <PileBlocs position={devantCam(ref, r.pd ?? 3.9, r.px ?? 0.28)} lacet={versCam} colonnes={2} rangs={2} etages={2} premier={3051} graine={2} />
        <PileBlocs position={devantCam(ref, 11.5, 2.3)} lacet={versCam - 8} colonnes={3} rangs={2} etages={3} premier={2710} graine={5} />
        <PileBlocs position={devantCam(ref, 13, -3.4)} lacet={versCam + 12} colonnes={3} rangs={2} etages={2} premier={1890} graine={7} />
        <PileBlocs position={devantCam(ref, 17, 2.4)} lacet={versCam + 5} colonnes={4} rangs={2} etages={3} premier={2204} graine={9} />
        <Humain {...qa} tenue="acheteur" />
        {plan ? (
          <Joint at={plan.at} rot={plan.rot}>
            <PlanChantier f={f} echelle={1.03} pli={5} />
            {/* le même dessin au dos : on lit le plan (et qu'il est à l'envers) depuis la caméra */}
            <PlanChantier f={f} echelle={1.03} pli={5} position={[0, 0, -0.012]} rotation={[0, 180, 0]} />
          </Joint>
        ) : null}
        {/* Joe cherche déjà son bloc parmi les piles ; Bob en porte un vers le pont */}
        <Humain f={l} action="chercheBloc" cles={{ un: 4, deux: 24, trouve: 100000 }} tenue="ouvrierChantier" at={J} yaw={lacetVers(J, ref.pos) - 12} graine="joe" physique="0" />
        <Humain {...qp} tenue="ouvrierChantier" />
        {bloc ? (
          <Joint at={bloc.at} rot={bloc.rot}>
            <BlocNumerote n={1432} position={[0, -0.25, 0]} />
          </Joint>
        ) : null}
      </Stage>
    </AbsoluteFill>
  );
};

// ——————————————————————————— B) le bloc n° 7 ———————————————————————————
const B7 = RP.bloc7;
// de trois quarts, côté ouest : l'ouvrier pousse le bloc de profil, le logement vide se voit à sa gauche
const CAM_B0: Cam = { pos: [B7.base[0] - 5.6, 0.95, B7.base[2] + 4.6], target: [B7.base[0] + 0.1, 0.72, B7.base[2] + 0.9], fov: 40, bokeh: 0.2 };
const CAM_B1: Cam = { pos: [B7.base[0] - 5.2, 0.95, B7.base[2] + 4.9], target: [B7.base[0] + 0.1, 0.74, B7.base[2] + 1.0], fov: 40, bokeh: 0.2 };
// contrechamp, côté est, dès qu'il a fait demi-tour : il marche vers la pile, cale le bloc de profil, puis se retourne vers nous
const CAM_E0: Cam = { pos: [B7.base[0] + 5.6, 1.05, B7.base[2] + 4.1], target: [B7.base[0], 0.85, B7.base[2] + 1.3], fov: 40 };
const CAM_E1: Cam = { pos: [B7.base[0] + 5.3, 1.0, B7.base[2] + 3.5], target: [B7.base[0], 0.85, B7.base[2] + 0.6], fov: 40 };

const PORTE_CLES = { prend: PREND, arret: 100000 };
/** avance du porteur entre le moment où il soulève le bloc et celui où il le pose */
const AVANCE = avancePorte(T_CALE - T_PORTE, { cles: PORTE_CLES });
/** place de l'ouvrier : à la fin de sa marche (cap au nord), le bloc calé est à 0,85 devant lui */
const JOE: V3 = [B7.base[0], 0, B7.base[2] + 0.85 + AVANCE];
const SUITE: Etape[] = [
  { de: 0, action: 'chercheBloc', cles: { un: 2, deux: 9, trouve: 100000 }, tourne: 50 },
  { de: T_PORTE - T_B, action: 'porteBloc', cles: PORTE_CLES, fondu: 5 },
  { de: T_CALE - T_B, action: 'caleBloc', fondu: 4, cles: { pose: 6, pousse: 12, clic: T_CLIC - T_CALE, fier: T_FIER - T_CALE } },
];

/** Bouffée de poussière et d'éclats au clic : elle jaillit du pied du bloc calé, vers le sud et les côtés. */
const POUSSIERE_CLIC = Array.from({ length: 16 }, (_, i) => {
  const h = (n: number) => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); };
  return { vx: (h(1) - 0.5) * 3.4, vy: 0.9 + h(2) * 2.2, vz: 0.4 + h(3) * 2.4, t: 0.07 + h(4) * 0.09, c: ['#e8c9a0', '#d9a878', '#cfd3d8', '#f1e2c8'][i % 4], x0: (h(5) - 0.5) * 0.9 };
});
const PoussiereClic: React.FC<{ f: number }> = ({ f }) => {
  const t = (f - T_CLIC) / 30;
  if (t < 0 || t > 0.5) return null;
  const fr = (1 - Math.exp(-5 * t)) / 5;
  return (
    <>
      {POUSSIERE_CLIC.map((p, i) => {
        const k = p.t * (1 - t / 0.5) * (1 + 2.5 * Math.min(1, t * 8));
        return <Box key={i} size={[k, k, k]} at={[B7.base[0] + p.x0 + p.vx * fr, Math.max(0.03, 0.08 + p.vy * fr * 1.6 - 4.5 * t * t), B7.base[2] + 0.3 + p.vz * fr]} color={p.c} />;
      })}
    </>
  );
};

const PlanB: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  const r = essai?.r ?? {};
  const l = f - T_B;
  const camEssai: Cam | undefined = r.cx !== undefined ? { pos: [B7.base[0] + r.cx, r.cy ?? 1, B7.base[2] + (r.cz ?? 3)], target: [B7.base[0] + (r.tx ?? 0), r.ty ?? 0.7, B7.base[2] + (r.tz ?? 0.6)], fov: r.fov ?? 40 } : undefined;
  const cam = essai?.cam ?? camEssai ?? (f < T_E ? camKeys(f, [[T_B, CAM_B0], [T_E, CAM_B1, E.inOut]]) : shake(camKeys(f, [[T_E, CAM_E0], [T_CLIC, CAM_E1, E.inOut]]), f, T_CLIC, 0.06, 11, 8));
  const versCam = lacetVers(JOE, CAM_B0.pos) + (r.jy ?? 8);
  // il nous fait face, pivote vers le pont une fois le bloc dans les bras, puis se retourne d'un bond après le clic
  const versE = lacetVers(B7.base, CAM_E1.pos) - 8;
  const yaw = f < T_CLIC + 3 ? kf(f, [[T_PORTE + PREND - 1, versCam], [T_PORTE + PREND + 11, -180, E.inOut]]) : kf(f, [[T_CLIC + 3, 180], [T_CLIC + 11, versE, E.inOut]]);
  const bond = 0.16 * bump(f, T_CLIC + 3, T_CLIC + 11);
  const q = { f: l, sequence: SUITE, at: [JOE[0], bond, JOE[2]] as V3, yaw, graine: 'joe', physique: '0' };
  const cale = f >= T_CLIC;
  // le bloc : au sol devant lui pendant qu'il cherche (là où il le ramassera), puis dans ses mains
  const auSol = priseHumain('bloc', { f: 0, action: 'porteBloc', cles: PORTE_CLES, at: JOE, yaw: versCam });
  const prise = cale ? null : f < T_PORTE ? auSol : (priseHumain('bloc', q) ?? auSol);
  const brille = 1 + 1.8 * bump(f, T_VU - 1, T_VU + 9);
  const saut = 0.07 * bump(f, T_VU, T_VU + 6);
  const ref = CAM_B0;
  return (
    <AbsoluteFill style={{ background: '#bcd8f4' }}>
      <Stage width={W} height={H} cam={cam} look={RA.look('jour', cam)} shadowSize={r.omb ?? 13} shadowCenter={[-4.5, 0, 5.5]} frame={f}>
        <Arizona f={f} lezard={false} />
        <Pont progres={progresPont(f)} numeros={1} vides={cale ? [] : [7]} maree={0.2} fenetre={0.2} />
        <Humain {...q} tenue="ouvrierChantier" regard={f >= T_VU - 2 && f < T_PORTE ? [0, -1] : undefined} />
        {prise ? (
          <Joint at={[prise.at[0], prise.at[1] + saut, prise.at[2]]} rot={prise.rot}>
            <BlocNumerote n={7} position={[0, -0.25, 0]} numero={brille} />
          </Joint>
        ) : null}
        <PoussiereClic f={f} />
        {/* premier plan : les autres pièces du puzzle attendent sur le sable */}
        <PileBlocs position={devantCam(ref, r.g2 ?? 4.3, r.g2x ?? 1.75)} lacet={lacetVers(JOE, ref.pos) - 16} colonnes={1} rangs={1} etages={1} premier={344} graine={6} />
      </Stage>
    </AbsoluteFill>
  );
};

export const PlanS07: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => (f < T_B ? <PlanA f={f} essai={essai} /> : <PlanB f={f} essai={essai} />);

/** Les blocs qui se posent en rythme sur le pont (images globales) : un « toc » par temps pendant le remontage. */
export const TOCS_S07: number[] = (() => {
  const t: number[] = [];
  for (let f = S.from + 8; f < T_CLIC - 8; f += 11) if (Math.abs(f - T_B) > 3) t.push(f);
  return t;
})();
