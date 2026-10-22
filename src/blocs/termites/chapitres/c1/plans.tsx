import React from 'react';
import { Stage } from '../../../kit/Stage';
import { camKeys, mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, versEcran } from '../../../marque/index';
import type { MondoGuideProps } from '../../../marque/index';
import { Humain, repereHumain } from '../../../persos/Humain';
import {
  Butte, Caatinga, LOOK_MACRO_DORE, MacroSol, Plaine, Poussiere, REPERES_ECHELLE as RE, REPERES_PAYSAGE as RP, REPERES_SOUSSOL,
  VueOrbite, camOrbite, lookOrbite, lookPaysage, ombresOrbite,
} from '../../decors/index';
import { Termite } from '../../persos/index';
import type { PositionsLignesButte } from '../../Habillage';
import { H, SHOTS, W, motDe } from '../../timing';
import { buttesAutour } from '../../decors/paysage/commun';
import { add, doux, lerp3, logLerp, mul, rampe, sat, vit } from './outils';

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03, S4 = SHOTS.S04;
const ORIGINE: V3 = [0, 0, 0];

// ———————————————————— S01 : survol rasant de la plaine aux buttes, puis le termite au sommet ————————————————————
/** coupe en macro sur « termites » */
export const COUPE_MACRO = motDe('L01', 'termites');
/** horizon baissé (vers y ≈ 500) : la caméra plonge de ≈ 12°, les buttes montent jusqu'en haut du cadre */
const S01_A: Cam = { pos: [-16, 18, 78], target: [2, 0, -8], fov: 46 };
const S01_B: Cam = { pos: [-9, 12.5, 40], target: [7, 0, -22], fov: 44 };
export function camS01(f: number): Cam {
  const u = (f - S1.from) / (COUPE_MACRO - S1.from);
  return vit(mixCam(S01_A, S01_B, E.inOut(sat(u)) * 0.85 + 0.15 * sat(u)), f, 1.6, 's01');
}
export const PlanS01Large: React.FC<{ f: number }> = ({ f }) => {
  const c = camS01(f);
  return (
    <Stage width={W} height={H} cam={c} look={lookPaysage('dore')} frame={f} shadowSize={140}>
      <Plaine f={f} look="dore" densite={0.3} centre={[0, 0, -10]} />
      <Poussiere f={f} centre={lerp3(c.pos, c.target, 0.12)} rayon={10} hauteur={6} />
    </Stage>
  );
};

/** macro : le termite arrive au bord du tas, lâche sa boulette et la tasse (image locale de `depose` décalée de 10) */
const DEPOSE_DECALE = 10;
const solS = REPERES_SOUSSOL.macro.solSommet;
const T_AT: V3 = [0.95, solS(0.95, 0.7), 0.7];
const T_YAW = 24;
export const LACHE_S01 = COUPE_MACRO - DEPOSE_DECALE + 21;
export const TASSE_S01 = COUPE_MACRO - DEPOSE_DECALE + 30;
export function camS01Macro(f: number): Cam {
  const u = sat((f - COUPE_MACRO) / (S1.to - COUPE_MACRO));
  return vit(
    mixCam(
      { pos: add(T_AT, [0.75, 1.05, 5.1]), target: add(T_AT, [0.05, 0.02, 0.25]), fov: 30, bokeh: 6.5 },
      { pos: add(T_AT, [0.68, 0.98, 4.7]), target: add(T_AT, [0.05, 0.02, 0.3]), fov: 30, bokeh: 6.5 },
      E.out(u),
    ),
    f, 0.25, 's01m',
  );
}
export const PlanS01Macro: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS01Macro(f)} look={LOOK_MACRO_DORE} frame={f} {...REPERES_SOUSSOL.ombres.macro}>
    <MacroSol vue="sommet" f={f} look="dore" />
    <Termite f={f - COUPE_MACRO + DEPOSE_DECALE} action="depose" at={T_AT} yaw={T_YAW} graine="s01" />
  </Stage>
);

// ———————————————————— S02 : du globe à la caatinga (Mondo se pique aux épines) ————————————————————
/** coupe VueOrbite → Plaine (sous 200 m) sur « Cachées » */
export const COUPE_CAATINGA = motDe('L02', 'Cach') + 4;
const ALT_COUPE = 160;
function altitudeS02(f: number): number {
  const u = sat((f - S2.from) / (COUPE_CAATINGA - S2.from));
  return logLerp(RE.altitudes.s02Debut, ALT_COUPE, E.inOut(u));
}
export const PlanS02Orbite: React.FC<{ f: number }> = ({ f }) => {
  const alt = altitudeS02(f);
  const tour = RE.s02Tour * (1 - E.out(sat((f - S2.from) / ((COUPE_CAATINGA - S2.from) * 0.6))));
  return (
    <Stage width={W} height={H} cam={camOrbite(alt)} look={lookOrbite(alt)} frame={f} {...ombresOrbite(alt)}>
      <VueOrbite f={f} altitude={alt} tour={tour} />
    </Stage>
  );
};

const CP = RP.cameras;
export function camS02(f: number): Cam {
  const u = sat((f - COUPE_CAATINGA) / (S2.to - COUPE_CAATINGA));
  // la plongée continue (raccord de mouvement avec la descente du globe), puis se pose
  return vit(mixCam(CP.S02fin.debut, CP.S02fin.fin, E.out(u)), f, 1.2, 's02');
}
/** Mondo : se faufile entre les épines (de la gauche), se pique sur « épineuse », souffle sur son doigt */
export const PIQURE = motDe('L02', 'épineuse');
const ENTREE = COUPE_CAATINGA + 2;
function propsMondoS02(f: number): MondoGuideProps {
  // trajet à l'écran : il arrive de la gauche en ondulant (passe sous une branche, remonte), recule d'un coup à la piqûre
  const a = sat((f - ENTREE) / (PIQURE - ENTREE));
  const x = 300 + 190 * E.out(a) - 40 * doux((f - PIQURE) / 5) * (1 - doux((f - PIQURE - 10) / 14));
  const y = 1030 + 40 * Math.sin(a * Math.PI * 1.6) * (1 - a * 0.4);
  const butte: V3 = [0, 2.2, 0];
  return {
    f,
    cam: camS02,
    depuis: COUPE_CAATINGA,
    ecran: { x, y, largeur: 210, distance: 14 },
    lumiere: LUMIERE_MONDO.desert,
    expression: 'curieux',
    parole: f >= PIQURE + 10 && f < PIQURE + 26 ? (Math.floor((f - PIQURE - 10) / 4) % 2 ? 3 : 1) : undefined,
    gestes: [
      G.regarder({ debut: ENTREE, fin: PIQURE - 1, vers: [1, 0] }),
      G.sursauter({ a: PIQURE, force: 1, duree: 12, expression: 'surpris' }),
      G.menton({ debut: PIQURE + 8, fin: PIQURE + 28, cote: 1 }),
      G.exprimer({ debut: PIQURE + 8, fin: PIQURE + 28, expression: 'inquiet' }),
      G.regarder({ debut: PIQURE + 30, fin: S2.to + 10, vers: butte }),
      G.exprimer({ debut: motDe('L02', 'millions') - 2, fin: S2.to + 10, expression: 'joie' }),
    ],
    verve: 0,
    graine: 'mondo-s02',
  };
}
export const PlanS02Caatinga: React.FC<{ f: number }> = ({ f }) => {
  const c = camS02(f);
  return (
    <Stage width={W} height={H} cam={c} look={lookPaysage('dore')} frame={f} shadowSize={CP.S02fin.ombreTaille}>
      <Plaine f={f} look="dore" densite={0.85} sauf={[ORIGINE]} degager={RP.degager} />
      <Butte f={f} look="dore" />
      <Caatinga f={f} position={RP.bosquet} look="dore" vent={0.5} />
      <Poussiere f={f} centre={lerp3(c.pos, c.target, 0.3)} rayon={8} hauteur={5} />
      <MondoGuide {...propsMondoS02(f)} />
    </Stage>
  );
};

// ———————————————————— S03 : le chercheur mesure la butte ————————————————————
/** direction de visée horizontale (de la caméra vers la butte) et vecteur « droite de l'écran » */
const VISEE: V3 = (() => {
  const v: V3 = [-0.263, 0, -0.965];
  const n = Math.hypot(v[0], v[2]);
  return [v[0] / n, 0, v[2] / n];
})();
const DROITE: V3 = [-VISEE[2], 0, VISEE[0]];
const VERS_CAM: V3 = mul(VISEE, -1);
/** le chercheur au pied avant-droit de la butte, face à nous : son ruban horizontal (vers sa droite = gauche de l'écran)
 *  passe juste devant le pied de la butte sur 9 m */
export const CHERCHEUR_S03: V3 = add(mul(DROITE, 4.7), mul(VERS_CAM, 4.7));
const YAW_S03 = (Math.atan2(VERS_CAM[0], VERS_CAM[2]) * 180) / Math.PI;
const debutS03 = S3.from;
const kHaut = motDe('L03', 'haut') - debutS03;
const kLarge = motDe('L03', 'large') - debutS03;
const k25 = motDe('L03', '2,5') - debutS03;
const k9 = motDe('L03', '9') - debutS03;
/** clés du geste `mesure` recalées sur la voix : le ruban monte sur « 2,5 … haut », s'étale sur « 9 … large » */
const CLES_S03 = {
  sort: Math.max(4, k25 - 8), monte: k25, haut: kHaut, tient: kHaut + 2, rentre: kHaut + 4, baisse: k9 - 1, etale: k9 + 1, large: kLarge, fin: kLarge + 12,
};
const camA = (h: number, d: number, cible: V3, fov = 40): Cam => ({ pos: add(add(cible, mul(VISEE, -d)), [0, h - cible[1], 0]), target: cible, fov });
const S03_A = camA(4.2, 15.5, add(mul(DROITE, 3.7), [0.4, 1.0, 2.2]));
const S03_A2 = camA(4.0, 14.2, add(mul(DROITE, 3.6), [0.4, 1.0, 2.2]));
const S03_B = camA(5.2, 28, add(mul(DROITE, 1.6), [0, 0.6, 2.2]));
const S03_BAISSE = 1.3;
export function camS03(f: number): Cam {
  const l = f - debutS03;
  const k = vit(camKeys(l, [[0, S03_A], [kHaut + 2, S03_A2], [k9 + 8, S03_B, E.inOut], [S3.to - debutS03, { ...S03_B, pos: add(S03_B.pos, mul(VISEE, 1.2)) }]]), f, 0.8, 's03');
  // visée abaissée (retouche de l'assemblage) : la scène remonte au-dessus de la bande des sous-titres
  return { ...k, target: [k.target[0], k.target[1] - S03_BAISSE, k.target[2]] };
}
const propsChercheurS03 = (f: number) => ({
  f: f - debutS03, tenue: 'chercheurTerrain', action: 'mesure', at: CHERCHEUR_S03, yaw: YAW_S03, graine: 'chercheur', cles: CLES_S03,
});
export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const c = camS03(f);
  return (
    <Stage width={W} height={H} cam={c} look={lookPaysage('dore')} frame={f} shadowSize={26} shadowCenter={[2, 0, 3]}>
      <Plaine f={f} look="dore" densite={0.3} sauf={SAUF_S03} degager={DEGAGER_S03} />
      <Butte f={f} look="dore" />
      <Humain {...(propsChercheurS03(f) as React.ComponentProps<typeof Humain>)} />
      <Poussiere f={f} centre={lerp3(c.pos, c.target, 0.35)} rayon={7} hauteur={4} />
    </Stage>
  );
};
/** buttes voisines retirées entre la caméra et la butte (sinon l'une d'elles bouche le bas du cadre au recul) */
const SAUF_S03: V3[] = [ORIGINE, ...buttesAutour(0, 0, 45)
  .filter((b) => b.i !== 0 || b.j !== 0)
  .map((b) => ({ b, prof: -(b.x * VISEE[0] + b.z * VISEE[2]), lat: b.x * DROITE[0] + b.z * DROITE[2] }))
  .filter((o) => o.prof > 2 && o.prof < 34 && Math.abs(o.lat) < 4 + o.prof * 0.35)
  .sort((a, b) => a.prof - b.prof)
  .slice(0, 3)
  .map((o) => [o.b.x, 0, o.b.z] as V3)];
/** couloir sans arbuste entre la caméra et la butte */
const DEGAGER_S03: [number, number, number][] = [0.35, 0.55, 0.75, 0.95].map((k) => {
  const p = lerp3(CHERCHEUR_S03, S03_B.pos, k);
  return [p[0], p[2], 5] as [number, number, number];
});

/** positions écran des lignes 2,5 M / 9 M qui suivent la caméra (à passer à <Habillage lignesButte>) */
export function lignesButteC1(f: number): PositionsLignesButte {
  const c = camS03(f);
  const P = (p: V3) => {
    const e = versEcran(c, p, W, H);
    return { x: Math.round(e.x), y: Math.round(e.y) };
  };
  // verticale : à côté du ruban (à la droite de l'écran du chercheur), du sol à 2,5 m
  const bout = repereHumain('bout', { ...(propsChercheurS03(motDe('L03', 'haut') + 1) as Parameters<typeof repereHumain>[1]) });
  const v0: V3 = bout ? [bout[0], 0, bout[2]] : add(CHERCHEUR_S03, mul(DROITE, -0.4));
  // horizontale : au sol, juste devant le ruban (de la main du chercheur jusqu'à 9 m vers la gauche de l'écran)
  const h0 = add(add(CHERCHEUR_S03, mul(DROITE, -0.4)), mul(VERS_CAM, 0.5));
  const h1 = add(h0, mul(DROITE, -9));
  const g = P(h1), d = P(h0);
  return {
    vertical: { bas: P(v0), haut: P(add(v0, [0, 2.5, 0])) },
    horizontal: { gauche: g, droite: d, etiquette: { x: Math.round((g.x + d.x) / 2), y: Math.round((g.y + d.y) / 2) + 95 } },
    cote: 'droite',
  };
}

// ———————————————————— S04 : la butte s'ouvre en écorché ————————————————————
export const OUVRE_S04 = motDe('L04', 'pourtant');
const FIN_OUVRE = motDe('L04', 'aucune') + 14;

// (chercheur retiré de S04 : il masquait la coupe)
export function camS04(f: number): Cam {
  const u = sat((f - S4.from) / (S4.to - S4.from));
  return vit(mixCam(CP.S04.debut, CP.S04.fin, E.inOut(u)), f, 0.7, 's04');
}
export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const c = camS04(f);
  const ecorche = rampe(f, OUVRE_S04, FIN_OUVRE);
  return (
    <Stage width={W} height={H} cam={c} look={lookPaysage('jour')} frame={f} shadowSize={CP.S04.ombreTaille}>
      <Plaine f={f} look="jour" densite={0.3} sauf={[ORIGINE]} degager={RP.degager} />
      <Butte f={f} look="jour" ecorche={ecorche} />
      {ecorche > 0 && ecorche < 1 ? <Poussiere f={f} centre={[2.2, 1.2, 2.2]} rayon={3.5} hauteur={3} nombre={180} /> : null}
    </Stage>
  );
};
