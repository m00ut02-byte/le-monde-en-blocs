import React from 'react';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, versEcran } from '../../../marque/index';
import type { Geste, MondoGuideProps } from '../../../marque/index';
import {
  CAMERAS_MAQUETTE, Detroit, LOOK_MAQUETTE_SOLEIL, MaquetteMediterranee, MurBlocs, REPERES_DETROIT as RD, lookDetroit,
} from '../../decors/index';
import type { PositionsLigne } from '../../Habillage';
import { H, SHOTS, W, motDe } from '../../timing';
import { doux, lerp3, logLerp, rampe, sat, vit } from './outils';

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;

// ———————————————————— S01 : le détroit, le mur se pose bloc par bloc, Mondo pose le dernier ————————————————————
/** impact du dernier bloc (bloc 46 à mi-course = 46,5) sur « mur » */
export const IMPACT_DERNIER = motDe('L01', 'mur');
/** les deux premiers blocs tombent lentement (on lit la chute), puis la rafale jusqu'au 46e */
export const PREMIER_IMPACT = 14;
export const RAFALE_DEBUT = 30;
export const RAFALE_FIN = 76;
/** le dernier bloc part 8 images avant « mur » */
const DERNIER_DEPART = IMPACT_DERNIER - 8;
export function blocsS01(f: number): number {
  if (f < RAFALE_DEBUT) return 2.6 * sat((f - (PREMIER_IMPACT - 6)) / (RAFALE_DEBUT - PREMIER_IMPACT + 6)) ** 0.9;
  if (f < RAFALE_FIN) return 2.6 + (46 - 2.6) * (0.35 * sat((f - RAFALE_DEBUT) / (RAFALE_FIN - RAFALE_DEBUT)) + 0.65 * E.inOut(sat((f - RAFALE_DEBUT) / (RAFALE_FIN - RAFALE_DEBUT))));
  if (f < DERNIER_DEPART) return 46;
  if (f < IMPACT_DERNIER) return 46 + 0.5 * ((f - DERNIER_DEPART) / (IMPACT_DERNIER - DERNIER_DEPART));
  return Math.min(47, 46.5 + 0.5 * ((f - IMPACT_DERNIER) / 14));
}
/** impacts des deux premiers blocs (pour le son) */
export const IMPACTS_LENTS = [0, 1].map((i) => {
  for (let f = 0; f < RAFALE_FIN; f++) if (blocsS01(f) - i >= 0.5) return f;
  return 0;
});

/** caméra : grand 3/4 qui s'approche doucement, puis descend sur la plage marocaine (dernier bloc, Mondo) */
const DESCENTE_DEBUT = 62;
const DESCENTE_FIN = IMPACT_DERNIER - 12;
/** grand 3/4 depuis le Maroc, le long du mur : il file du bas (plage marocaine) vers le haut (Espagne, sous le hook) */
const CA: Cam = { pos: [-300, 380, 1320], target: [10, 0, 60], fov: 44 };
/** rapproché au téléobjectif (vu de haut depuis le Maroc) : Mondo entre y ≈ 760 et 1075, le dernier bloc à sa droite */
const CB: Cam = { pos: [-80, 110, 1010], target: [-12, -4, 700], fov: 24 };
const CA2: Cam = { ...CA, pos: lerp3(CA.pos, CA.target, 0.1) };
export function camS01(f: number): Cam {
  const u = sat((f - DESCENTE_DEBUT) / (DESCENTE_FIN - DESCENTE_DEBUT));
  let c: Cam;
  if (u <= 0) c = mixCam(CA, CA2, E.out(sat(f / DESCENTE_DEBUT)) * 0.9);
  else {
    const a = mixCam(CA, CA2, 0.9);
    const k = E.inOut(u);
    // la cible glisse vite vers le dernier bloc, la position suit (sinon on traverse le relief)
    c = { ...mixCam(a, CB, k), target: lerp3(a.target, CB.target, E.out(u)) };
  }
  // après la pose : léger recul, la caméra respire
  const r = rampe(f, IMPACT_DERNIER, S1.to);
  c = { ...c, pos: lerp3(c.pos, [CB.pos[0] - 10, CB.pos[1] + 5, CB.pos[2] + 10], r * (u >= 1 ? 1 : 0)) };
  return vit(c, f, u > 0.5 ? 1.2 : 3, 's01');
}
const ombresS01 = (f: number) => {
  const u = sat((f - DESCENTE_DEBUT) / (DESCENTE_FIN - DESCENTE_DEBUT));
  return logLerp(RD.ombres.s01, RD.ombres.s01Fin * 1.3, E.inOut(u));
};

const MONDO_PIEDS = RD.mur.mondo.at;
const MONDO_TAILLE = RD.mur.mondo.echelle;
const MONDO_CENTRE: V3 = [MONDO_PIEDS[0], MONDO_PIEDS[1] + 0.75 * MONDO_TAILLE + 0.3, MONDO_PIEDS[2]];
const DESSUS_DERNIER = RD.mur.dessusDernier;

/** geste local : la lune passe deux fois sur le front, yeux mi-clos, puis s'écarte (« ouf ») */
const essuyerFront = (debut: number, fin: number): Geste => (c) => {
  if (c.f < debut - 7 || c.f > fin + 10) return null;
  const w = c.f < debut ? E.out(sat((c.f - debut + 7) / 7)) : c.f <= fin ? 1 : 1 - E.inOut(sat((c.f - fin) / 10));
  const t = sat((c.f - debut) / (fin - debut));
  const x = 8.5 * Math.cos(Math.PI * 2 * t);
  const k = Math.min(1, w);
  return {
    lune: { local: [x, 7.5 + 0.8 * Math.sin(Math.PI * 4 * t), 10.5], poids: w },
    tangage: 6 * k,
    roulis: -4 * Math.sin(Math.PI * 2 * t) * k,
    ecrase: -0.05 * k + 0.03 * Math.sin(Math.PI * 4 * t) * k,
    paupiere: c.f >= debut && c.f <= fin ? 1 : undefined,
  };
};

export function propsMondoS01(f: number): MondoGuideProps {
  const OUF = IMPACT_DERNIER + 16;
  return {
    f,
    cam: camS01,
    depuis: S1.from,
    monde: { at: MONDO_CENTRE, taille: MONDO_TAILLE },
    lumiere: LUMIERE_MONDO.desert,
    expression: 'curieux',
    gestes: [
      G.regarder({ debut: RAFALE_FIN - 10, fin: DERNIER_DEPART - 2, vers: [DESSUS_DERNIER[0], DESSUS_DERNIER[1] + 120, DESSUS_DERNIER[2]] }),
      G.pointer({ a: DERNIER_DEPART, fin: IMPACT_DERNIER + 2, cible: DESSUS_DERNIER, expression: 'serieux' }),
      G.rebondir({ a: IMPACT_DERNIER, force: 0.9 }),
      essuyerFront(OUF, OUF + 18),
      G.exprimer({ debut: OUF + 20, fin: S1.to + 10, expression: 'joie', joues: true }),
      G.hocher({ a: OUF + 24, fois: 2 }),
      G.regarder({ debut: OUF + 40, fin: S1.to + 10, vers: [DESSUS_DERNIER[0] - 40, DESSUS_DERNIER[1], DESSUS_DERNIER[2] - 400] }),
    ],
    verve: 0,
    graine: 'mondo-s01',
  };
}

export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const c = camS01(f);
  return (
    <Stage width={W} height={H} cam={c} look={lookDetroit('soleil', c)} frame={f} shadowSize={ombresS01(f)}>
      <Detroit f={f} courant={0.75} />
      <MurBlocs f={f} blocs={blocsS01(f)} />
      <MondoGuide {...propsMondoS01(f)} />
    </Stage>
  );
};

// ———————————————————— S02 : du goulet à toute la maquette ————————————————————
/** début recadré : on regarde le goulet depuis l'Atlantique (la largeur du goulet est en travers de l'écran, la ligne 14 KM se lit) */
const CM2 = { ...CAMERAS_MAQUETTE.S02, debut: { pos: [-16, 20, 26], target: [1, -2.5, 20], fov: 40 } as Cam };
/** on tient le goulet jusqu'à la claque du 14 KM, puis grand dézoom jusqu'à « relie » */
const DEZOOM_DEBUT = motDe('L02', 'kilomètres') + 6;
const DEZOOM_FIN = motDe('L02', 'relie') + 8;
/** progression « à vitesse de zoom constante » (exponentielle) */
const zoomExp = (t: number, k = 3.2) => (Math.exp(k * t) - 1) / (Math.exp(k) - 1);
export function camS02(f: number): Cam {
  const tenue = sat((f - S2.from) / (DEZOOM_DEBUT - S2.from));
  const t = sat((f - DEZOOM_DEBUT) / (DEZOOM_FIN - DEZOOM_DEBUT));
  const u = 0.03 * E.out(tenue) + 0.97 * zoomExp(E.inOut(t) * 0.75 + 0.25 * t);
  const c = mixCam(CM2.debut, CM2.fin, u);
  // pendant le dézoom, la cible quitte le goulet plus tôt que la position (on découvre la mer vers l'est)
  return vit({ ...c, target: lerp3(CM2.debut.target, CM2.fin.target, Math.min(1, u * 1.15)) }, f, 0.15 + 2 * u, 's02');
}
const ombresS02 = (f: number) => {
  const c = camS02(f);
  const d = Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]);
  return Math.max(14, Math.min(CM2.ombreTaille, d * 0.8));
};
export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const c = camS02(f);
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_MAQUETTE_SOLEIL} frame={f} shadowSize={ombresS02(f)}>
      <MaquetteMediterranee f={f} look="soleil" mur={1} villes />
    </Stage>
  );
};

/** ligne 14 KM : d'une rive à l'autre du goulet, juste à l'ouest du petit mur (px écran, suit la caméra) */
const RIVE_NORD: V3 = [-1.1, 0.4, 18.5];
const RIVE_SUD: V3 = [-1.1, 0.4, 21.5];
export function ligne14KmC1(f: number): PositionsLigne {
  const c = camS02(f);
  const P = (p: V3) => {
    const e = versEcran(c, p, W, H);
    return { x: Math.round(e.x), y: Math.round(e.y) };
  };
  const a = P(RIVE_NORD), b = P(RIVE_SUD);
  return { points: [a, b] };
}

// ———————————————————— S03 : plein soleil, la vapeur monte, les fleuves coulent ————————————————————
const CM3 = CAMERAS_MAQUETTE.S03;
export const VAPEUR_DEBUT = motDe('L03', 'évapore') - 4;
export const FLEUVES_DEBUT = motDe('L03', 'fleuves') - 4;
export function camS03(f: number): Cam {
  const u = sat((f - S3.from) / (S3.to - S3.from));
  return vit(mixCam(CM3.debut, CM3.fin, E.inOut(u)), f, 1.4, 's03');
}
/** soleil qui « tape » : un peu plus fort et plus blanc à mesure que la vapeur monte */
const lookS03 = (f: number) => {
  const k = doux((f - S3.from) / (VAPEUR_DEBUT + 20 - S3.from));
  return { ...LOOK_MAQUETTE_SOLEIL, sunIntensity: LOOK_MAQUETTE_SOLEIL.sunIntensity * (1 + 0.12 * k), bloom: LOOK_MAQUETTE_SOLEIL.bloom + 0.08 * k };
};
export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const c = camS03(f);
  const vapeur = 0.15 * rampe(f, S3.from, VAPEUR_DEBUT) + 0.85 * rampe(f, VAPEUR_DEBUT, VAPEUR_DEBUT + 30);
  const fleuves = rampe(f, FLEUVES_DEBUT, FLEUVES_DEBUT + 26);
  return (
    <Stage width={W} height={H} cam={c} look={lookS03(f)} frame={f} shadowSize={CM3.ombreTaille}>
      <MaquetteMediterranee f={f} look="soleil" mur={1} villes vapeur={vapeur} fleuves={fleuves} />
    </Stage>
  );
};
