import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, V3 } from '../../../kit/camera';
import { journeeDesert } from '../../../kit/saisons';
import { E, kf, wobble } from '../../../../anim/motion';
import { ContourPointille, GABARIT, Pyramide, assisesAuTemps } from '../../decors/Pyramide';
import { Plateau, REPERES_PLATEAU as RP } from '../../decors/Plateau';
import { FileSilhouettes } from '../../../persos/Silhouettes';
import { Traineau } from '../../objets';
import { CompteurAns } from '../../habillage/ui';
import { H, W } from '../../timing';
import { RocherAvantPlan } from './avantPlan';
import { T3 } from './reperes';

// S03 — L'ACCÉLÉRÉ. Grand recul de trois quarts depuis le sud-ouest (la fosse de la carrière au premier plan).
// Dès la coupe : une seule assise sur le rocher, le contour pointillé de la future pyramide se trace dans le ciel.
// Les assises montent à cadence constante (loiMontee : la base lentement, le haut file), PAR PAQUETS : chaque
// « toc » du son `toc_accelere` pose un paquet, de plus en plus serré jusqu'au roulement. Une seule journée du
// matin au soir, l'ombre tourne comme sur un cadran solaire. Sur « tradition » : la dernière assise ferme le
// contour, « 20 ANS » claque, puis le ravalement descend du sommet à la base.

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Les « vingt ans » : 0 sur « Pendant », 1 sur « tradition ». */
export const tempsS03 = (f: number) => clamp01((f - T3.pendant) / (T3.ding - T3.pendant));

/** Nombre d'assises de la loi lisse (cadence constante), à une image quelconque. */
const lisse = (f: number) => assisesAuTemps(tempsS03(f), 1);

// Paliers : après le coup k, la pyramide a le nombre d'assises que la loi lisse donne au MILIEU de l'intervalle
// jusqu'au coup suivant (la courbe en marches croise la courbe lisse) ; le dernier paquet finit au sommet, pile au ding.
const COUPS = T3.coups;
const PALIERS: number[] = COUPS.map((c, k) => (k === COUPS.length - 1 ? GABARIT.assises : Math.round(lisse((c + COUPS[k + 1]) / 2))));

/** Nombre d'assises posées à l'image f (fractionnaire pendant qu'un paquet jaillit). */
export function assisesS03(f: number): number {
  // la première assise se pose sur la coupe (le premier « toc »)
  if (f < COUPS[1]) return kf(f, [[T3.from, 0.6], [T3.from + 3, 1, E.out]]);
  let k = 0;
  for (let i = 1; i < COUPS.length; i++) if (f >= COUPS[i]) k = i;
  const avant = k === 1 ? 1 : PALIERS[k - 1];
  const suivant = k === COUPS.length - 1 ? T3.ding : COUPS[k + 1];
  // un paquet jaillit en 4 images au plus (moins quand les coups se resserrent) ; le dernier file jusqu'au ding
  const duree = k === COUPS.length - 1 ? T3.ding - COUPS[k] : Math.min(4, (suivant - COUPS[k]) * 0.85);
  const u = clamp01((f - COUPS[k]) / Math.max(0.5, duree));
  return avant + (PALIERS[k] - avant) * E.out(u);
}

// Caméra : un arc de cercle autour de la pyramide, du SUD-OUEST (la fosse de la carrière au premier plan, la face
// ouest à l'ombre du matin) au SUD-EST (la face est à l'ombre du soir, l'ombre portée qui s'allonge à droite) :
// la caméra tourne dans un sens, le soleil dans l'autre, il y a toujours une face au soleil et une face à l'ombre.
// Elle recule et bascule vers le haut à mesure que le sommet grimpe, et ne s'arrête jamais.
const DEPART = { az: -30.2, r: 428, y: 62, cible: [-20, 40, 40] as V3, fov: 72 }; // = REPERES_PLATEAU.cameras.s03Debut
// (tour 1 : focale resserrée de 68 à 63, la pyramide achevée occupe les trois quarts de la largeur)
const ARRIVEE = { az: 28, r: 540, y: 78, cible: [0, 56, 25] as V3, fov: 63 };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function camS03(f: number): Cam {
  // départ doux, l'essentiel de l'arc avant le ding (la face est doit être à l'ombre quand la pyramide est haute),
  // puis une longue fin amortie ; une dérive linéaire s'y ajoute pour que la caméra ne s'arrête jamais
  const v = clamp01((f - T3.from) / (T3.to - T3.from));
  const p = v ** 2 / (v ** 2 + (1 - v) ** 3.2);
  const az = ((mix(DEPART.az, ARRIVEE.az, p) + 3 * v) * Math.PI) / 180;
  const r = mix(DEPART.r, ARRIVEE.r, p);
  const cible: V3 = [mix(DEPART.cible[0], ARRIVEE.cible[0], p), mix(DEPART.cible[1], ARRIVEE.cible[1], p), mix(DEPART.cible[2], ARRIVEE.cible[2], p)];
  // petit tassement à chaque « toc » (de moins en moins fort : à la fin c'est un roulement), plus net au ding
  let secousse = wobble(f, T3.ding, 2.2, 7, 9);
  for (let k = 0; k < 7; k++) secousse += wobble(f, COUPS[k], 1.2 - 0.15 * k, 9, 14);
  return {
    pos: [cible[0] + r * Math.sin(az), mix(DEPART.y, ARRIVEE.y, p) - secousse, cible[2] + r * Math.cos(az)],
    target: [cible[0], cible[1] - secousse, cible[2]],
    fov: mix(DEPART.fov, ARRIVEE.fov, p),
  };
}

// ——— les convois en accéléré : des silhouettes de quelques pavés qui sautillent sur la piste, devant leur bloc ———
const PISTE_X = RP.piste.axe;
const Z_DEPART = RP.piste.haut[2]; // haut de la chaussée (bord nord de la fosse)
const Z_PIED = RP.piste.pied[2] + 3; // pied sud de la pyramide
const CONVOIS = 3;
/** Taille des silhouettes : à ce recul un homme de 1,9 ferait 9 pixels ; on triche d'un facteur 2 pour qu'il se lise sur téléphone. */
const TAILLE = 2.1;

const Convois: React.FC<{ f: number }> = ({ f }) => {
  const l = f - T3.from;
  // plus aucun convoi vers une pyramide achevée : ils sortent (échelle) sur les 8 images qui précèdent le ravalement
  const chantier = clamp01((T3.ravDebut - f) / 8);
  if (chantier <= 0.01) return null;
  const groupes: React.ReactNode[] = [];
  for (let g = 0; g < CONVOIS; g++) {
    // un aller en 44 images, les convois se suivent à intervalles réguliers
    const u = (((l / 44 + g / CONVOIS) % 1) + 1) % 1;
    // avance par à-coups (rendu d'accéléré) : la position saute toutes les 3 images
    const cran = Math.floor(u * 15) / 15 + (1 / 15) * E.out(clamp01((u * 15 - Math.floor(u * 15)) * 2));
    const z = Z_DEPART + (Z_PIED - Z_DEPART) * cran;
    // ils apparaissent en haut de la chaussée et disparaissent au pied (échelle, jamais de saut d'opacité)
    const s = Math.min(clamp01(u / 0.08), clamp01((1 - u) / 0.08)) * chantier;
    if (s <= 0.01) continue;
    const dx = (g % 2 ? 1 : -1) * 1.6;
    groupes.push(
      <group key={g} position={[PISTE_X + dx, 0, z]} scale={[s, s, s]}>
        {/* huit haleurs par bloc (deux files de quatre), jamais moins */}
        <FileSilhouettes f={l + g * 7} type="accelere" n={4} de={[-0.9, 0, -4.4]} vers={[-0.9, 0, -13]} taille={TAILLE} graine={`s03a${g}`} desordre={0.2} decalage={2} />
        <FileSilhouettes f={l + g * 7 + 2} type="accelere" n={4} de={[0.9, 0, -5]} vers={[0.9, 0, -13.6]} taille={TAILLE} graine={`s03b${g}`} desordre={0.2} decalage={2} />
        <group scale={[TAILLE, TAILLE, TAILLE]}>
          <Traineau lacet={180} charge="calcaire" celluleBloc={[2 + g, 0, 5]} />
        </group>
      </group>,
    );
  }
  return <>{groupes}</>;
};

export const S03: React.FC<{ f: number; essai?: { cam?: Cam; u?: number } }> = ({ f, essai }) => {
  const t = tempsS03(f);
  const n = assisesS03(f);
  const cam = essai?.cam ?? camS03(f);
  // UN seul passage du matin (raccord avec l'aube de S02) au soir doré, à vitesse constante (cadran solaire)
  const u = essai?.u ?? kf(f, [[T3.from, 0.03], [T3.to, 0.9, E.linear]]);
  // un peu moins exposé et un peu plus contrasté que le look du kit : la pierre claire garde son grain devant l'horizon pâle
  const jour = journeeDesert(u);
  const look = RP.lookRecul({ ...jour, exposure: jour.exposure * 0.9, contrast: jour.contrast + 0.05 }, cam);
  // le front descend à vitesse constante (il se voit dès la première image), la pyramide blanche tient jusqu'à la coupe
  const ravalement = kf(f, [[T3.ravDebut, 0], [T3.ravFin, 1, E.linear]]);
  // la fosse se creuse pendant que la pyramide monte : le volume passe du trou au monument
  const creuse = 0.12 + 0.88 * clamp01((f - T3.from) / (T3.ding - T3.from));
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={look} shadowSize={RP.ombresRecul} shadowCenter={[0, 0, 60]} frame={f}>
        <Plateau creuse={creuse} />
        <RocherAvantPlan />
        <Pyramide assises={n} ravalement={ravalement} brumeBasse={0.0004} />
        <ContourPointille depuis={n} trace={kf(f, [[T3.from, 0.66], [T3.from + 7, 1, E.out]])} opacite={kf(f, [[T3.ding - 1, 1], [T3.ding + 4, 0]])} />
        <Convois f={f} />
      </Stage>
      <CompteurAns f={f} debut={T3.compteur} fin={T3.ding} valeur={20 * t} surtitreDebut={T3.ding} />
    </AbsoluteFill>
  );
};
