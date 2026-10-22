import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import {
  Chenillard, Crawler, CRAWLER, Fusee, Hangar, LOOK_CRAWLER, LOOKS_SITE, Paratonnerres, Pieton, Pinces, Cierges,
  REPERES_CRAWLER as RC, REPERES_SITE as RS, SolPasDeTir, TourOmbilicale,
} from '../../decors/index';
import type { EtatFusee } from '../../decors/index';
import { camGlobeElan, Deluge, Flamme, GlobeElan, LOOK_GLOBE_ELAN, Vapeur } from '../../objets/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, lin, mixCam, secousse, ss } from './commun';
import { CoupeRouteS11 } from './coupeS11';
import { AutourAxe } from '../c3/S08';

// Plans S10-S12 du chapitre C4 (vidéo 18, pas de tir). f = image GLOBALE ; tout est calé sur SHOTS / motDe.
// S10 plan large : la porte du hangar monte, le crawler sort avec la fusée et la tour (vitesse accélérée en douce) ;
//     sur « Avec », plan bas de 3/4 à vitesse vraie : chenilles, plateforme, fusée, et le piéton qui double le crawler.
// S11 coupe de la route : le goudron se fend sous la chenille, les lits de galets se posent, la chenille repasse.
// S12 pas de tir complet au coucher (vue large), dézoom vers le globe sur « océan », flèche vers l'est sur « élan » ;
//     « Félicitations » : retour au pas de tir, déluge, vapeur, allumage, les pinces lâchent sur « tir », décollage dans
//     la vapeur dorée. Mondo 4 surgit et reste jusqu'à la fin.

const cam = (pos: V3, target: V3, fov: number, near = 0.5): Cam => ({ pos, target, fov, near, far: 6000 });

export const I = {
  avec: motDe('L10', 'Avec'),
  pieton: motDe('L10', 'piéton'),
  poids: motDe('L11', 'poids'),
  goudron: motDe('L11', 'goudron'),
  ecrase: motDe('L11', 'écraserait'),
  alors11: motDe('L11', 'Alors'),
  cailloux: motDe('L11', 'cailloux'),
  encaissent: motDe('L11', 'encaissent'),
  ocean: motDe('L12', 'océan'),
  equateur: motDe('L12', 'équateur'),
  tourne: motDe('L12', 'tourne'),
  elan: motDe('L12', 'élan'),
  felicitations: motDe('L12', 'Félicitations'),
  construit: motDe('L12', 'construit'),
  tir: motDe('L12', 'tir'),
};

/** Fusée posée et tour (bras repliés) sur la plateforme mobile : repère du pas de tir, dessus de la plateforme à y = 0. */
const Chargement: React.FC<{ f: number }> = ({ f }) => {
  const e: EtatFusee = { f };
  return (
    <>
      <Fusee f={f} etat={e} />
      <TourOmbilicale f={f} monte={1} bras={0} retrait={1} etat={e} />
    </>
  );
};

// ════════════════════════ S10 : le hangar s'ouvre, le crawler sort ; le piéton le double ════════════════════════
const P10 = SHOTS.S10;
/** coupe sur le plan bas, juste avant « Avec » */
export const COUPE_PIETON = I.avec - 3;
export const PORTE = [P10.from + 2, P10.from + 44] as const;
const SORTIE0 = P10.from + 26;
/** z du centre du crawler dans le plan large (accéléré : démarrage en 20 images puis 0,62 m/image) */
const zLarge = (f: number) => {
  const g = Math.max(0, f - SORTIE0);
  return -78 + (g < 20 ? (0.62 * g * g) / 40 : 0.62 * (g - 10));
};
/** plan bas : vitesse vraie, crawler en z = 0 à la coupe */
const zVrai = (f: number) => CRAWLER.vitesse * Math.max(0, f - COUPE_PIETON);
/** le piéton marche depuis 10 images avant la coupe ; il passe l'avant du crawler vers « piéton » */
const PIETON_DEBUT = COUPE_PIETON - 10;
const PIETON_AT: V3 = [-24.5, 0.08, 16.1];

/** plan large un peu plus plongeant que la caméra « hangar » de la brique : crawler et fusée au-dessus des sous-titres */
const LARGE_A = cam([95, 30, 175], [-4, 50, -55], 52, 1);
const LARGE_B = cam([78, 24, 140], [-4, 38, -48], 50, 1);
/** plan bas de 3/4 côté −X : la fusée passe DEVANT la tour (vue de +X, la tour la cachait) */
const BAS_A = cam([-37, 1.3, 30], [-7, 24, -3], 64, 0.3);
const BAS_B = cam([-36.2, 1.35, 30.6], [-7, 24.5, -2.5], 64, 0.3);
export const camS10 = (f: number): Cam => {
  if (f < COUPE_PIETON) return derive(mixCam(LARGE_A, LARGE_B, ss(P10.from, COUPE_PIETON, f), true), f, 0.4);
  return derive(mixCam(BAS_A, BAS_B, ss(COUPE_PIETON, P10.to, f)), f, 0.05);
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const large = f < COUPE_PIETON;
  const z = large ? zLarge(f) : zVrai(f);
  const avance = large ? z + 78 : z;
  const roule = large ? ss(SORTIE0 - 4, SORTIE0 + 14, f) : 1;
  return (
    <AbsoluteFill>
      <Stage
        width={W} height={H} cam={camS10(f)} look={LOOK_CRAWLER} frame={f}
        shadowSize={large ? 200 : 60} shadowCenter={large ? [0, 0, -50] : [6, 0, 6]}
      >
        <Chenillard f={f} />
        <Hangar f={f} ouvre={ss(PORTE[0], PORTE[1], f)} at={RC.hangar} />
        <Crawler f={f} roule={roule} avance={avance} at={[0, 0, z]}>
          <Chargement f={f} />
        </Crawler>
        {large ? null : <Pieton f={f} debut={PIETON_DEBUT} at={PIETON_AT} tourne={lerp(0, -35, ss(I.pieton - 8, I.pieton + 4, f))} />}
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S11 : coupe de la route ════════════════════════
const P11 = SHOTS.S11;
export const S11 = {
  goudron: [P11.from, P11.from + 14] as const,
  /** la chenille arrive (0 → 0,3) sur « poids », le goudron se fend sur « goudron » / « écraserait » */
  fend: [I.poids - 4, I.ecrase + 14] as const,
  /** 0 → 0,2 la chenille repart (après « Alors ») ; 0,2 → 1 les lits tombent à partir de « cailloux » */
  galets1: [I.alors11 + 2, I.cailloux - 3] as const,
  galets2: [I.cailloux - 3, I.encaissent - 4] as const,
  passe: [I.encaissent - 4, P11.to - 2] as const,
};
/** la chenille est déjà dans le champ et avance jusqu'au centre sur « poids » ; le goudron se fend sur « goudron » / « écraserait » */
const arriveS11 = (f: number) => ss(P11.from, I.poids + 2, f);
const ecraseS11 = (f: number) => lin(I.goudron - 2, I.ecrase + 12, f);
export const FENTE = I.goudron + 2;
const galetsS11 = (f: number) => (f < S11.galets2[0] ? 0.2 * lin(S11.galets1[0], S11.galets1[1], f) : 0.2 + 0.8 * lin(S11.galets2[0], S11.galets2[1], f));
/** serré, en légère plongée (le dessus du goudron se voit casser) : la coupe remplit ~55 % du cadre, la chenille et la masse du crawler le tiers haut */
const COUPE_A = cam([1.3, 3.2, 10], [0, -1.1, -2.5], 46, 0.2);
const COUPE_B = cam([1.0, 3.1, 9.6], [0, -1.1, -2.5], 46, 0.2);
export const camS11 = (f: number): Cam => secousse(derive(mixCam(COUPE_A, COUPE_B, ss(P11.from, P11.to, f)), f, 0.02), f, FENTE, 0.1);

export const PlanS11: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <Stage width={W} height={H} cam={camS11(f)} look={LOOK_CRAWLER} frame={f} shadowSize={22} shadowCenter={[0, 0, -3]}>
      <CoupeRouteS11
        f={f} goudron={ss(S11.goudron[0], S11.goudron[1], f)} arrive={arriveS11(f)} ecrase={ecraseS11(f)}
        galets={galetsS11(f)} passe={lin(S11.passe[0], S11.passe[1], f)}
      />
    </Stage>
  </AbsoluteFill>
);

// ════════════════════════ S12 : globe, puis décollage au coucher ════════════════════════
const P12 = SHOTS.S12;
/** dézoom : la caméra s'envole du pas de tir sur « océan », fondu vers le globe */
export const DEZOOM = [I.ocean - 2, I.ocean + 16] as const;
export const FONDU_GLOBE = [I.ocean + 9, I.ocean + 16] as const;
export const COUPE_FINALE = I.felicitations - 2;
export const ALLUMAGE = I.felicitations + 14;
export const MONDO_SURGIT = I.felicitations + 8;
/** les pinces lâchent et la fusée décolle sur « tir » */
export const LACHE = I.tir;
const DECOLLE_FIN = 0.42;
const etatS12 = (f: number): EtatFusee => ({
  f,
  tremble: f >= COUPE_FINALE ? 0.25 * ss(ALLUMAGE, ALLUMAGE + 20, f) * (1 - 0.6 * lin(LACHE, LACHE + 40, f)) : 0,
  decolle: f >= LACHE ? DECOLLE_FIN * lin(LACHE, P12.to, f) : 0,
});
/** altitude de la base de la fusée (m) */
const altitude = (f: number) => {
  const d = etatS12(f).decolle ?? 0;
  return 260 * d * d;
};

const OUVERTURE = RS.cameras.large;
const OUVERTURE_B = cam([-34, 34, 86], [12, 25, -22], 50, 1);
const CIEL = cam([-260, 620, 1100], [10, 0, -20], 50, 2);
export const camOuverture = (f: number): Cam => {
  const c = mixCam(OUVERTURE, OUVERTURE_B, ss(P12.from, DEZOOM[0], f));
  return mixCam(c, CIEL, ss(DEZOOM[0], DEZOOM[1], f) ** 1.6, true);
};
const FINAL_A = cam([-58, 36, 112], [6, 40, -22], 54, 1);
export const camFinale = (f: number): Cam => {
  const alt = altitude(f);
  const c = cam(
    [lerp(FINAL_A.pos[0], -64, ss(COUPE_FINALE, P12.to, f)), FINAL_A.pos[1] + 0.1 * alt, lerp(FINAL_A.pos[2], 124, ss(COUPE_FINALE, P12.to, f))],
    [FINAL_A.target[0], FINAL_A.target[1] + 0.55 * alt, FINAL_A.target[2]],
    54,
    1,
  );
  return derive(c, f, 0.25);
};

/** Pas de tir complet (état final du chapitre C3 + S12) */
const PasDeTirComplet: React.FC<{ f: number; feu: boolean }> = ({ f, feu }) => {
  const e = etatS12(f);
  const alt = altitude(f);
  const allume = feu ? ss(ALLUMAGE - 2, ALLUMAGE + 10, f) : 0;
  const cierges = feu ? ss(COUPE_FINALE, COUPE_FINALE + 8, f) * (1 - ss(ALLUMAGE + 8, ALLUMAGE + 26, f)) : 0;
  return (
    <>
      <SolPasDeTir f={f} tranchee={1} ecorche={1} deflecteur={1} eauTranchee={feu ? 1 : 0} look="coucher" />
      <TourOmbilicale f={f} monte={1} bras={1} retrait={1} etat={e} />
      <Paratonnerres f={f} sortie={1} />
      {/* pinces écartées de 10 % autour de l'axe, comme en C3 (anti-clignotement bec / jupe), pour le raccord */}
      <AutourAxe>
        <Pinces f={f} ferme={1} ouvre={feu ? ss(LACHE - 3, LACHE + 4, f) : 0} etat={e} />
      </AutourAxe>
      <Cierges f={f} allume={cierges} />
      <Fusee f={f} etat={e} moteurs={allume} />
      {feu ? (
        <>
          <Deluge f={f} debit={ss(COUPE_FINALE - 6, COUPE_FINALE + 6, f)} />
          <Flamme f={f} etat={e} force={allume * (1 - lin(8, 40, alt))} mode="deflecteur" />
          {f >= LACHE ? <Flamme f={f} etat={e} force={allume} mode="libre" /> : null}
          <Vapeur f={f} quantite={0.25 + 0.75 * ss(ALLUMAGE, LACHE + 40, f)} sortie="les2" />
        </>
      ) : null}
    </>
  );
};

// ——— Mondo 4 : surgit au premier plan à droite sur « Félicitations », regarde la fusée partir, rebondit sur « tir » ———
const MONDO_ECRAN = { x: 800, y: 1610, largeur: 250, distance: 34 };
export const propsMondoS12 = (f: number): MondoGuideProps => ({
  f,
  cam: camFinale,
  depuis: COUPE_FINALE,
  ecran: MONDO_ECRAN,
  retard: 0.5,
  lumiere: LUMIERE_MONDO.soir,
  expression: 'joie',
  faceCamera: 0.3,
  visible: f >= MONDO_SURGIT - 8,
  gestes: [
    G.surgir({ a: MONDO_SURGIT, coucou: false, expression: 'joie' }),
    G.rebondir({ a: I.construit, force: 0.6, surprise: 0, joie: 24 }),
    G.regarder({ debut: LACHE - 4, fin: P12.to + 60, vers: [-1, -1], tete: 0.8 }),
    G.sursauter({ a: LACHE + 2, force: 0.5, duree: 10, expression: 'joie' }),
  ],
});

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  if (f >= COUPE_FINALE) {
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={camFinale(f)} look={LOOKS_SITE.coucher} frame={f} shadowSize={RS.ombres.final} shadowCenter={[-10, 0, -20]}>
          <PasDeTirComplet f={f} feu />
          {f >= MONDO_SURGIT - 8 ? <MondoGuide {...propsMondoS12(f)} /> : null}
        </Stage>
      </AbsoluteFill>
    );
  }
  const globe = f >= FONDU_GLOBE[0];
  const pad = f < FONDU_GLOBE[1];
  const opGlobe = lin(FONDU_GLOBE[0], FONDU_GLOBE[1], f);
  const recul = lerp(-0.55, 1, ss(FONDU_GLOBE[0], I.equateur + 6, f) ** 0.7);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {pad ? (
        <AbsoluteFill>
          <Stage width={W} height={H} cam={camOuverture(f)} look={LOOKS_SITE.coucher} frame={f} shadowSize={RS.ombres.large}>
            <PasDeTirComplet f={f} feu={false} />
          </Stage>
        </AbsoluteFill>
      ) : null}
      {globe ? (
        <AbsoluteFill style={{ opacity: opGlobe }}>
          <Stage width={W} height={H} cam={camGlobeElan(recul)} look={LOOK_GLOBE_ELAN} frame={f}>
            <GlobeElan f={f} rotation={ss(I.tourne - 2, I.felicitations - 4, f)} fleche={lin(I.elan - 4, I.elan + 10, f)} />
          </Stage>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
