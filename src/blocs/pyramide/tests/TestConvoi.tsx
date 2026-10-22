import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Look, Stage } from '../../kit/Stage';
import { Cam, camKeys, dist, shake, V3 } from '../../kit/camera';
import { DESERT_AUBE, DESERT_SOIR } from '../../kit/saisons';
import { E } from '../../../anim/motion';
import { Humain, placePorteur } from '../../persos/Humain';
import { AssiseTravail, Pyramide, REPERES_ASSISE } from '../decors/Pyramide';
import { Plateau, REPERES_PLATEAU } from '../decors/Plateau';
import { Carriere } from '../decors/Carriere';
import { Convoi, aCoupsConvoi, instantsConvoi, reperesConvoi } from '../objets/Convoi';
import type { OptionsConvoi } from '../objets/Convoi';
import { motDe, SHOTS } from '../timing';
import type { ShotId } from '../timing';

// Banc d'essai du CONVOI (300 images), dans les VRAIS décors :
//   A (0-109)    à plat, de près (répétition de S01, assise de travail, aube) : l'équipe arrive par à-coups, s'arrête,
//                les leviers poussent, le bloc glisse dans son logement (« toc »), l'équipe dégage à vide ; recul final
//   B (110-159)  en pente (répétition de S07, rampe de la fosse, soir) : douze haleurs, notre bloc
//   C (160-219)  trois convois en file (répétition de S02) : trois « toc », chacun dégage à son tour ;
//                C1 (160-191) vue d'ensemble de trois quarts ; C2 (192-219) de profil, de près, sur le troisième convoi
//   D (220-299)  de face à contre-jour (répétition de S09 puis de S11, soir) : la caméra recule le long de la corde
//                depuis les mains du meneur ; puis l'équipe lâche la corde et lève la tête
// Essai libre : --props='{"scene":"A","cam":[px,py,pz, cx,cy,cz, focale],"options":{"leviers":"droite","corde":"interieur"}}'
// (scène imposée sur toute la durée, caméra fixe, options du convoi de la scène A remplacées).
//
// PLANS « COMME UN RÉALISATEUR » (contrôle) : --props='{"plan":"S01"}' (S01, S02, S07, S09, S10, S11). L'image 0 de la
// composition est alors la première image du plan ; tout est calé sur timing.ts (SHOTS, motDe), en images GLOBALES,
// dans les vrais décors, avec les caméras conseillées par les agents décor. Ce sont des modèles pour les chapitres.

const R = REPERES_ASSISE;
const P = REPERES_PLATEAU;
const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mel = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ——— A : à plat, de près ———
const LA = R.logementCentral;
const IMPACT_A = 62;
const CONVOI_A: OptionsConvoi = {
  de: LA.approche,
  vers: LA.arret,
  ancre: 'arrivee',
  aCoups: [-5, 12, 28],
  pas: 0.34,
  haleurs: 8,
  detailles: ['G3', 'D3'],
  celluleBloc: [30, 75, -58],
  pose: { logement: LA.sol, impact: IMPACT_A },
  leviersDetailles: 1,
  degage: IMPACT_A + 15,
  graine: 'equipeA',
  contreJour: 0.25,
};
const INS_A = instantsConvoi(CONVOI_A);
function camA(f: number): Cam {
  const c0: Cam = { pos: [38.3, 77.1, -45.4], target: [31.2, 75.85, -56.1], fov: 41, bokeh: 1.4 };
  const c1: Cam = { pos: [37.7, 77.0, -46.2], target: [31.3, 75.8, -56.4], fov: 41, bokeh: 1.4 };
  const c2: Cam = { pos: [46.5, 80.5, -45.0], target: [34.5, 75.7, -56.0], fov: 42, bokeh: 0.6 };
  const base = camKeys(f, [[0, c0], [IMPACT_A, c1, E.inOut], [IMPACT_A + 10, c1], [109, c2, E.inOut]]);
  return shake(base, f, IMPACT_A, 0.085, 10, 8);
}

// ——— B : en pente ———
const zB0 = 224, zB1 = 200;
const CONVOI_B: OptionsConvoi = {
  de: [P.piste.axe, P.piste.hauteur(zB0), zB0],
  vers: [P.piste.axe, P.piste.hauteur(zB1), zB1],
  premier: 114,
  periode: 20,
  haleurs: 12,
  detailles: ['G5', 'D5', 'G4', 'D4'],
  meneur: 'D4',
  charge: 'notre',
  arrime: true,
  graine: 'equipeB',
  contreJour: 0.15,
};
function camB(f: number): Cam {
  const r = reperesConvoi(f, CONVOI_B);
  const t0 = ajoute(mel(r.traineau, r.centreLisse, 0.35), [0, 0.9, 0]);
  const t1 = ajoute(mel(r.centreLisse, r.teteDeFile, 0.5), [0, 1.0, 0]);
  const u = E.inOut(Math.min(1, Math.max(0, (f - 116) / 38)));
  const cible = mel(t0, t1, u);
  return { pos: [cible[0] - 9.5, cible[1] + 1.7, cible[2] - 6.5 + 2.5 * u], target: cible, fov: 40, bokeh: 1.2 };
}

// ——— C : trois convois en file, de profil ———
const LOGS_C = [0, 3, 6];
const CONVOIS_C: OptionsConvoi[] = LOGS_C.map((k, i) => {
  const L = R.logements[k];
  const I = 176 + 17 * i;
  return {
    de: L.approche,
    vers: L.arret,
    ancre: 'arrivee',
    aCoups: [I - 84, I - 62, I - 44, I - 26],
    pas: 0.3,
    haleurs: 8,
    // le troisième est filmé de près, de profil : toute la file du côté de la caméra est détaillée
    detailles: i === 2 ? ['D0', 'D1', 'D2', 'D3', 'G0'] : ['G0', 'D0'],
    meneur: i === 1 ? 'D0' : false,
    charge: i === 1 ? 'notre' : 'calcaire',
    celluleBloc: [L.sol[0] - 0.5, 75, -58],
    pose: { logement: L.sol, impact: I, poussees: 1, graine: i + 1 },
    leviersDetailles: i === 2 ? 2 : 0,
    degage: I + 14,
    graine: `equipeC${i}`,
    contreJour: 0.2,
  } as OptionsConvoi;
});
function camC(f: number): Cam {
  let cam: Cam;
  if (f < 192) {
    // C1 : de trois quarts et d'un peu haut, le long de la rangée : les trois convois s'échelonnent en profondeur
    const x = 2 + (f - 160) * 0.12;
    cam = { pos: [x, 80.2, -45.5], target: [x + 21, 75.6, -56.2], fov: 40, bokeh: 0.3 };
  } else {
    // C2 : de profil, à hauteur d'homme, travelling latéral le long du troisième convoi (le cadrage de S02)
    const x = 39.5 + (f - 192) * 0.11;
    cam = { pos: [x + 1.5, 76.6, -44.2], target: [x + 0.4, 76.0, -56.4], fov: 34, bokeh: 0.8 };
  }
  for (const c of CONVOIS_C) cam = shake(cam, f, c.pose!.impact, 0.05, 10, 8);
  return cam;
}

// ——— D : de face à contre-jour, puis la corde lâchée ———
const LACHE_D = 262;
const CONVOI_D: OptionsConvoi = {
  de: [P.piste.axe, 0, 158],
  vers: [P.piste.axe, 0, 126],
  aCoups: [224, 242],
  haleurs: 8,
  detailles: 'tous',
  meneur: 'D0',
  ecartFiles: 1.5, // de face : les files s'écartent, on voit le bloc entre elles
  boutLibre: 0.7,
  epaisseurCorde: 0.1,
  charge: 'notre',
  lache: LACHE_D,
  regardLache: -8,
  graine: 'equipeD',
};
/** une autre équipe, plus loin, réduite à des silhouettes à contre-jour */
const CONVOI_D2: OptionsConvoi = {
  de: [P.piste.axe + 1.3, 0, 177],
  vers: [P.piste.axe + 1.3, 0, 126],
  premier: 222,
  periode: 22,
  haleurs: 8,
  detailles: 'aucun',
  leviers: 'arriere',
  leviersDetailles: 0,
  graine: 'equipeD2',
  contreJour: 0.55,
  loin: true,
};
function camD(f: number): Cam {
  const r = reperesConvoi(f, CONVOI_D);
  const m = r.mainsPremier.milieu;
  const u = E.inOut(Math.min(1, Math.max(0, (f - 226) / 32)));
  // départ : de trois quarts, du côté de sa corde, à 4 unités des mains du meneur ; puis recul le long de la corde, en montant
  const large = ajoute(r.centreLisse, [0.5, -0.95, -2.2]);
  const cible = mel(ajoute(m, [0, 0.12, 0.35]), large, u);
  const pos = mel(ajoute(m, [3.2, 0.55, -2.6]), [large[0] + 3.2, large[1] + 3.8, large[2] - 10], u);
  return { pos, target: cible, fov: 30 + 4 * u, bokeh: 2.2 - 1.3 * u };
}

type Scene = { cam: Cam; look: Look; decor: React.ReactNode; contenu: React.ReactNode; titre: string; ombre: number };
function scene(f: number, forcee?: string, options?: Partial<OptionsConvoi>): Scene {
  const s = forcee ?? (f < 110 ? 'A' : f < 160 ? 'B' : f < 220 ? 'C' : 'D');
  if (s === 'A') {
    const cam = camA(f);
    return { cam, look: DESERT_AUBE, ombre: Math.max(13, dist(cam.pos, cam.target) * 1.05), decor: <AssiseTravail cote="est" vides={[4]} />, contenu: <Convoi f={f} {...CONVOI_A} {...options} />, titre: `A · À PLAT, DE PRÈS (S01) à-coups ${INS_A.aCoups.join('/')}, leviers ${INS_A.pose!.leviers}, impact ${IMPACT_A}, dégage ${INS_A.degage}` };
  }
  if (s === 'B') {
    const cam = camB(f);
    return { cam, look: DESERT_SOIR, ombre: 16, decor: <Plateau />, contenu: <Convoi f={f} {...CONVOI_B} />, titre: `B · EN PENTE (S07) 12 haleurs, à-coups ${instantsConvoi(CONVOI_B).aCoups.slice(0, 3).join('/')}…` };
  }
  if (s === 'C') {
    const cam = camC(f);
    // les logements se remplissent : le bloc posé reste dessiné par son convoi
    return { cam, look: DESERT_AUBE, ombre: 20, decor: <AssiseTravail cote="est" vides={LOGS_C} />, contenu: <>{CONVOIS_C.map((c, i) => <Convoi key={i} f={f} {...c} />)}</>, titre: `C · TROIS CONVOIS DE PROFIL (S02) impacts ${CONVOIS_C.map((c) => c.pose!.impact).join('/')}` };
  }
  const cam = camD(f);
  return {
    cam,
    look: DESERT_SOIR,
    ombre: 18,
    decor: <Plateau />,
    contenu: (
      <>
        <Convoi f={f} {...CONVOI_D} />
        <Convoi f={f} {...CONVOI_D2} />
      </>
    ),
    titre: `D · DE FACE À CONTRE-JOUR (S09), à-coups 224/242 ; corde lâchée à ${LACHE_D} (S11)`,
  };
}


// ————————————————————————————— PLANS « COMME UN RÉALISATEUR » —————————————————————————————
// F = image GLOBALE de la vidéo. Aucune image en dur : tout vient de SHOTS et de motDe.

const sat = (t: number) => Math.min(1, Math.max(0, t));
type Plan = Scene & { lampes?: React.ReactNode };

// ——— S01 : le bloc glisse déjà à l'image 0, à-coup sur « bloc », les leviers poussent sur « posé », « toc », recul ———
const GLISSE_01 = motDe('L01', 'posé'); // le bloc commence à glisser sur le mot ; le « toc » tombe à la fin du mot
const IMPACT_01 = GLISSE_01 + 18;
const BLOC_01 = motDe('L01', 'bloc');
const S01_NOTRE: OptionsConvoi = {
  de: LA.approche,
  vers: LA.arret,
  ancre: 'arrivee',
  aCoups: [-5, Math.round((BLOC_01 - 5) / 2), BLOC_01], // il glisse déjà à l'image 0 ; dernier à-coup sur « bloc »
  pas: 0.34,
  detailles: ['G3', 'D3'], // les deux haleurs les plus proches du bloc
  leviersDetailles: 1, // et un homme au levier
  celluleBloc: [30, 75, -58],
  pose: { logement: LA.sol, impact: IMPACT_01 },
  degage: IMPACT_01 + 15,
  graine: 'equipe1',
  contreJour: 0.25,
};
/** les autres équipes de la terrasse, découvertes par le recul : le débit est celui de tout le chantier */
const S01_AUTRES: OptionsConvoi[] = [
  { de: [10, 75, -47], vers: [40, 75, -47], premier: 6, periode: 30, detailles: 'aucun', loin: true, graine: 'autre1', contreJour: 0.3 },
  { de: [44, 75, -42], vers: [14, 75, -42], premier: 18, periode: 34, detailles: 'aucun', loin: true, charge: false, graine: 'autre2', contreJour: 0.3 },
  // « une autre arrive » : l'équipe suivante entre dans le couloir. ATTENTION à l'encombrement : un convoi fait 9,7 de long
  // (hommes au levier à −2,3, bout de corde à +7,4) ; son homme de tête doit rester derrière NOS hommes au levier
  { de: [0, 75, R.couloir.zAxe], vers: [LA.arret[0] - 4.2, 75, R.couloir.zAxe], ancre: 'tete', aCoups: [IMPACT_01 - 20, IMPACT_01 + 8, IMPACT_01 + 34], pas: 0.3, detailles: 'aucun', graine: 'autre3', contreJour: 0.3 },
];
function planS01(F: number): Plan {
  const C = R.cameras;
  const recul = motDe('L01', 'toutes');
  const base = camKeys(F, [[0, C.s01Image0], [IMPACT_01, C.s01Avant, E.inOut], [recul, C.s01Avant], [SHOTS.S01.to, C.s01Recul, E.inOut]]);
  const cam = shake(base, F, IMPACT_01, 0.085, 10, 8);
  const ins = instantsConvoi(S01_NOTRE);
  return {
    cam,
    look: DESERT_AUBE,
    ombre: Math.max(13, dist(cam.pos, cam.target) * 1.05),
    decor: <AssiseTravail cote="est" vides={[4]} />,
    contenu: (
      <>
        <Convoi f={F} {...S01_NOTRE} />
        {S01_AUTRES.map((c, i) => (
          <Convoi key={i} f={F} {...c} />
        ))}
      </>
    ),
    titre: `S01 · à-coups ${ins.aCoups.join('/')} (« bloc » ${BLOC_01}), leviers ${ins.pose!.leviers}, glisse ${ins.pose!.debutGlisse} (« posé »), toc ${IMPACT_01}, dégage ${ins.degage}`,
  };
}

// ——— S02 : trois équipes, trois « toc » (la glisse part sur « 10 », « jour », « jours ») ; chacune dégage et sort ———
const GLISSES_02 = [motDe('L02', '10'), motDe('L02', 'jour'), motDe('L02', 'jour', 1)];
const S02_CONVOIS: OptionsConvoi[] = LOGS_C.map((k, i) => {
  const L = R.logements[k];
  const duree = i === 2 ? 8 : 10; // pose rapide ; le dernier « toc » tombe avant la coupe
  const I = GLISSES_02[i] + duree;
  const dernier = GLISSES_02[i] - 8; // l'élan (7 images) finit quand la glisse commence
  return {
    de: L.approche,
    vers: L.arret,
    ancre: 'arrivee',
    aCoups: [dernier - 54, dernier - 36, dernier - 18, i === 0 ? Math.min(dernier, motDe('L02', 'comptant')) : dernier],
    pas: 0.3,
    detailles: ['D3', 'G3', 'D2'], // les plus proches du bloc : ce sont eux que le cadre attrape au moment du « toc »
    leviersDetailles: 1,
    charge: i === 1 ? 'notre' : 'calcaire',
    celluleBloc: [L.sol[0] - 0.5, 75, -58],
    pose: { logement: L.sol, impact: I, poussees: 1, duree, anticipation: 5, graine: i + 1 },
    degage: I + 12,
    graine: `equipe2${i}`,
    contreJour: 0.2,
  } as OptionsConvoi;
});
function planS02(F: number): Plan {
  const C = R.cameras;
  // De profil (caméras s02Debut / s02Fin de l'assise, reculées à 15 unités), le cadre vertical ne fait que 5 unités de
  // large : il montre UN traîneau (hommes au levier, bloc, les deux premiers haleurs), jamais un convoi entier (9,7 de long).
  // Le travelling n'est donc pas régulier : il est SUR chaque logement à l'instant de son « toc », et file de l'un à l'autre.
  const [t1, t2, t3] = S02_CONVOIS.map((c) => c.pose!.impact);
  const [x1, x2, x3] = LOGS_C.map((k) => R.logements[k].sol[0]);
  const x = camKeys(F, [
    [SHOTS.S02.from, { ...C.s02Debut, pos: [x1 - 0.6, 0, 0] }],
    [t1 + 3, { ...C.s02Debut, pos: [x1 + 0.4, 0, 0] }, E.linear],
    [t2 - 2, { ...C.s02Debut, pos: [x2 - 0.2, 0, 0] }, E.inOut],
    [t2 + 4, { ...C.s02Debut, pos: [x2 + 0.5, 0, 0] }, E.linear],
    [t3 - 3, { ...C.s02Debut, pos: [x3 - 0.2, 0, 0] }, E.inOut],
    [SHOTS.S02.to, { ...C.s02Debut, pos: [x3 + 0.3, 0, 0] }, E.linear],
  ]).pos[0];
  let cam: Cam = { pos: [x + 0.5, C.s02Debut.pos[1], C.s02Debut.pos[2] + 2], target: [x, C.s02Debut.target[1], C.s02Debut.target[2]], fov: 34, bokeh: 1 };
  for (const c of S02_CONVOIS) cam = shake(cam, F, c.pose!.impact, 0.05, 10, 8);
  return {
    cam,
    look: DESERT_AUBE,
    ombre: 22,
    decor: <AssiseTravail cote="est" vides={LOGS_C} />,
    contenu: (
      <>
        {S02_CONVOIS.map((c, i) => (
          <Convoi key={i} f={F} {...c} />
        ))}
      </>
    ),
    titre: `S02 · toc ${S02_CONVOIS.map((c) => c.pose!.impact).join('/')} ; à-coups ${S02_CONVOIS.map((c) => aCoupsConvoi(c).slice(-2).join('+')).join(' / ')}`,
  };
}

// ——— S07 : douze haleurs sortent notre bloc par la rampe (premier à-coup sur « rythme »), trois convois sur la piste ———
const RYTHME_07 = motDe('L07', 'rythme');
const zDep07 = 236.5;
const S07_NOTRE: OptionsConvoi = {
  de: [P.piste.axe, P.piste.hauteur(zDep07), zDep07],
  vers: [P.piste.axe, P.piste.hauteur(200), 200],
  aCoups: [RYTHME_07, RYTHME_07 + 22, RYTHME_07 + 44, RYTHME_07 + 66],
  haleurs: 12,
  detailles: ['G5', 'D5', 'G4', 'D4'], // les quatre du premier plan, près du traîneau
  charge: 'notre',
  arrime: true,
  graine: 'notre',
};
const S07_PISTE: OptionsConvoi[] = [150, 163, 176].map((z, i) => ({ de: [P.piste.axe, 0, z] as V3, vers: P.piste.pied, premier: SHOTS.S07.from + 7 * i, periode: 24, detailles: 'aucun', loin: true, contreJour: 0.4, graine: `piste${i}` }));
function planS07(F: number): Plan {
  const C = P.cameras;
  const une = motDe('L07', 'Une');
  const cam = camKeys(F, [[SHOTS.S07.from, C.s07Fond], [une, C.s07Fond2, E.linear], [une + 18, C.s07Sortie, E.in], [SHOTS.S07.to, C.s07Fin, E.out]]);
  const loin = F > une + 6;
  return {
    cam,
    look: P.lookRecul(DESERT_SOIR, cam),
    ombre: P.ombres(cam).shadowSize,
    decor: (
      <>
        <Plateau />
        <Carriere />
        {loin ? <Pyramide assises={75} /> : null}
      </>
    ),
    contenu: (
      <>
        <Convoi f={F} {...S07_NOTRE} />
        {loin ? S07_PISTE.map((c, i) => <Convoi key={i} f={F} {...c} />) : null}
      </>
    ),
    titre: `S07 · 12 haleurs en pente, à-coups ${aCoupsConvoi(S07_NOTRE).join('/')} (« rythme » ${RYTHME_07})`,
  };
}

// ——— S09 : des mains sur la corde (« bras »), recul le long de la file, le meneur lance le « ho… hisse » ———
const BRAS_09 = motDe('L09', 'bras');
const S09_NOTRE: OptionsConvoi = {
  de: [P.piste.axe, 0, 156],
  vers: [P.piste.axe, 0, 126],
  aCoups: [BRAS_09 + 2, motDe('L09', 'milliers') - 3, motDe('L09', '20') + 1],
  haleurs: 8,
  detailles: 'tous', // huit visages
  meneur: 'D0',
  ecartFiles: 1.5, // de face : les deux files s'écartent, on voit notre bloc entre elles
  boutLibre: 0.7, // le bout de corde dépasse devant ses mains : on lit « une corde »
  epaisseurCorde: 0.1,
  charge: 'notre',
  graine: 'notre',
};
/** une autre équipe, derrière, réduite à des silhouettes à contre-jour */
const S09_FOND: OptionsConvoi = { de: [P.piste.axe + 2.2, 0, 178], vers: [P.piste.axe + 2.2, 0, 126], premier: SHOTS.S09.from + 6, periode: 24, detailles: 'aucun', leviers: 'arriere', leviersDetailles: 0, graine: 'fond9', contreJour: 0.55, loin: true };
function planS09(F: number, essai?: Partial<OptionsConvoi>): Plan {
  const NOTRE = { ...S09_NOTRE, ...essai };
  const r = reperesConvoi(F, NOTRE);
  const m = r.mainsPremier.milieu;
  // départ : de trois quarts, du côté de SA corde, sur les mains du meneur (pas plus près que 4 unités : en blocs, un très
  // gros plan sur des mains n'est qu'un tas de pavés) ; puis la caméra recule le long de la corde en montant
  const u = E.inOut(sat((F - BRAS_09 - 8) / 34));
  const large = ajoute(r.centreLisse, [0.5, -0.95, -2.2]);
  const cible = mel(ajoute(m, [0, 0.12, 0.35]), large, u);
  const pos = mel(ajoute(m, [3.2, 0.55, -2.6]), [large[0] + 3.2, large[1] + 3.8, large[2] - 10], u);
  return {
    cam: { pos, target: cible, fov: 30 + 4 * u, bokeh: 2.2 - 1.3 * u },
    look: DESERT_SOIR,
    ombre: 18,
    decor: <Plateau />,
    contenu: (
      <>
        <Convoi f={F} {...NOTRE} />
        <Convoi f={F} {...S09_FOND} />
      </>
    ),
    // contre-jour : une lampe chaude près de la caméra rattrape les visages (conseil de l'agent ouvrier)
    lampes: <pointLight position={[pos[0], pos[1] + 0.6, pos[2]]} color="#ffcf9a" intensity={6} distance={16} decay={1.2} />,
    titre: `S09 · mains du meneur ${r.premier} sur « bras » ${BRAS_09}, à-coups ${aCoupsConvoi(S09_NOTRE).join('/')}`,
  };
}

// ——— S10 : même équipe ; le meneur donne l'à-coup, boit à la jarre, regard fier, reprend la corde (option `sequences`) ———
const MOBILISES_10 = motDe('L10', 'mobilis');
const T_BOIT = motDe('L10', 'nourris') - 10, T_FIER = motDe('L10', 'esclaves') - 4;
const CLES_BOIT = { prend: 10, boit: 16, finBoit: 29, essuie: 30, rend: 40 };
const S10_NOTRE: OptionsConvoi = {
  ...S09_NOTRE,
  de: [P.piste.axe, 0, 150],
  aCoups: [MOBILISES_10, T_FIER + 34],
  detailles: ['D0', 'G0', 'D1', 'G1'],
  sequences: {
    D0: [
      { de: T_BOIT, action: 'boit', cles: CLES_BOIT },
      { de: T_FIER, action: 'fierte', tourne: -50, cles: { tourne: 2, hoche: 12, reprend: 22 } },
      { de: T_FIER + 26, action: 'tireCorde' }, // il reprend la corde : les à-coups du convoi continuent
    ],
  },
};
function planS10(F: number): Plan {
  const r = reperesConvoi(F, S10_NOTRE);
  const moi = r.haleurs.D0;
  // le porteur se place d'après les repères du convoi : où le buveur sera arrêté, de quel côté est sa corde
  const arret = reperesConvoi(T_BOIT + 20, S10_NOTRE).haleurs.D0.pieds;
  const por = placePorteur({ at: arret, yaw: r.cap }, moi.cote, 1);
  // caméra accrochée à ses PIEDS (son visage bouge trop : il boit, il se tourne), lent travelling latéral
  const v = moi.pieds;
  const d = (F - SHOTS.S10.from) * 0.006;
  const cam: Cam = { pos: [v[0] + 2.3 - d, v[1] + 1.75, v[2] - 3.6], target: [v[0] + 0.15, v[1] + 1.2, v[2]], fov: 34, bokeh: 2.2 };
  return {
    cam,
    look: DESERT_SOIR,
    ombre: 14,
    decor: <Plateau />,
    contenu: (
      <>
        <Convoi f={F} {...S10_NOTRE} />
        <Humain f={F} action="porteur" tenue="ouvrier" graine="porteur" at={por.at} yaw={por.yaw} cote={1} cles={{ arrive: T_BOIT + 4, tend: T_BOIT + 8, lache: T_BOIT + CLES_BOIT.prend, reprend: T_BOIT + CLES_BOIT.rend }} />
      </>
    ),
    lampes: <pointLight position={[cam.pos[0], cam.pos[1] + 0.5, cam.pos[2]]} color="#ffcf9a" intensity={6} distance={12} decay={1.3} />,
    titre: `S10 · à-coup ${MOBILISES_10} (« mobilisés »), boit ${T_BOIT}, fierté ${T_FIER}, reprise ${T_FIER + 26}, à-coup ${T_FIER + 34}`,
  };
}

// ——— S11 : notre bloc s'arrête contre le premier gradin, « On le sait » : corde lâchée, têtes levées vers la pyramide ———
// Les haleurs précèdent le traîneau de 7 blocs : pour que LE BLOC s'arrête contre le gradin, le convoi LONGE le pied sud
// (cap à l'ouest, la pyramide à sa droite). S'il arrivait face au mur par la piste, c'est l'homme de tête qui buterait dessus
// (ancre: 'tete', vers: P.piste.pied) et le bloc resterait 8 blocs en arrière, hors du cadre de la caméra s11Pied.
const SAIT_11 = motDe('L11', 'sait');
const Z_PIED = P.pyramide.piedSud[2] + 1.4;
const S11_NOTRE: OptionsConvoi = {
  de: [P.piste.axe + 12, 0, Z_PIED],
  vers: [P.piste.axe, 0, Z_PIED],
  ancre: 'arrivee',
  aCoups: [SHOTS.S11.from - 14, motDe('L11', 'tirait') - 2, motDe('L11', 'blocs') + 2],
  pas: 0.3,
  haleurs: 8,
  detailles: ['G3', 'D3', 'G2', 'D2'], // les quatre plus proches du bloc, vus de trois quarts dos
  charge: 'notre',
  lache: SAIT_11 - 6, // les têtes sont levées sur « sait »
  regardLache: -70, // vers leur droite : la pyramide
  graine: 'notre',
};
function planS11(F: number): Plan {
  // contre-plongée de trois quarts dos, à 6 unités du bloc (la caméra s11Pied du plateau, rapprochée), lente poussée
  const k = sat((F - SHOTS.S11.from) / 80);
  const cam: Cam = { pos: [-38.9 - 0.5 * k, 1.2, 127.4 - 0.25 * k], target: [-50.5, 2.9, 119.8], fov: 50 };
  return {
    cam,
    look: DESERT_SOIR,
    ombre: 20,
    decor: (
      <>
        <Plateau />
        <Pyramide assises={75} />
      </>
    ),
    contenu: <Convoi f={F} {...S11_NOTRE} />,
    titre: `S11 · à-coups ${aCoupsConvoi(S11_NOTRE).join('/')}, corde lâchée ${S11_NOTRE.lache} (« sait » ${SAIT_11})`,
  };
}

const PLANS: Partial<Record<ShotId, (F: number, essai?: Partial<OptionsConvoi>) => Plan>> = { S01: planS01, S02: planS02, S07: planS07, S09: planS09, S10: planS10, S11: planS11 };

export const PyramideTestConvoi: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as { scene?: string; plan?: ShotId; cam?: number[]; brut?: boolean; options?: Partial<OptionsConvoi> };
  const plan = props.plan ? PLANS[props.plan] : undefined;
  const F = props.plan ? SHOTS[props.plan].from + f : f;
  const s: Plan = plan ? plan(F, props.options) : scene(f, props.scene, props.options);
  const cam: Cam = props.cam ? { pos: [props.cam[0], props.cam[1], props.cam[2]], target: [props.cam[3], props.cam[4], props.cam[5]], fov: props.cam[6] ?? 40 } : s.cam;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={width} height={height} cam={cam} look={s.look} shadowSize={s.ombre} raw={props.brut}>
        {s.decor}
        {s.contenu}
        {s.lampes}
      </Stage>
      <div style={{ position: 'absolute', left: 40, top: 1800, right: 40, color: '#fff', fontFamily: 'monospace', fontSize: 24, textShadow: '0 2px 6px #000' }}>
        {s.titre} · image {F}
      </div>
    </AbsoluteFill>
  );
};
