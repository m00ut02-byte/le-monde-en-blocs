import * as THREE from 'three';
import { B, buildMeshes, Grid, melangePlateau, MeshOptions, nuanceDesert, tintDesert } from '../../../kit/voxel';
import { fbm, hash2 } from '../../../kit/noise';
import { getAtlas, tileUV, TileName } from '../../../kit/textures';
import type { V3 } from '../../../kit/camera';
import { geometriePaves, Pave } from './paves';

// LE TERRAIN DU PLATEAU DE GIZEH (vidéo « pyramide »).
// Monde : 1 bloc = 1 unité ≈ 1 m, Y vers le haut, +X = est, +Z = sud. La pyramide (un autre agent) est
// centrée à l'origine, base à y = 0, côté 240 : sa place est laissée libre et plane.
// Tout le terrain est décrit par UNE fonction de la colonne (i, k) — la colonne couvre x ∈ [i, i+1[,
// z ∈ [k, k+1[ — qui sert à la fois à la grille de cubes (zone détaillée, au sud de la pyramide), à la
// texture du sol lointain (un simple plan, 2 unités par pixel) et aux repères exportés (hauteurSol).
//
// Au SUD de la pyramide, tout près : la FOSSE de la carrière (150 × 100, 12 de profondeur, parois en
// gradins de 2), avec dans son angle ouest le FRONT DE TAILLE des plans rapprochés (Carriere.tsx) et,
// à l'est, la CHAUSSÉE DE DÉBLAIS : une rampe en pente douce (1 pour 5, marches de 0,2) qui sort de la
// fosse plein nord et devient la PISTE de sol damé clair jusqu'au pied sud de la pyramide.

/** Demi-côté de la pyramide (contrat : côté 240, centrée à l'origine). */
export const PYR_DEMI = 120;
/** Emprise de la fosse (bord du plateau) et altitude de son fond. */
export const FOSSE = { x0: -170, x1: -14, z0: 180, z1: 280, fond: -12 } as const;
/** Piste : colonnes i de I0 à I1 (9 de large), axe x = −45,5. */
export const PISTE = { i0: -50, i1: -42, axe: -45.5, largeur: 9 } as const;
/** Rampe (chaussée de déblais) : y = 0 à z = zHaut, y = fond à z = zBas ; marches de 0,2 par rangée. */
export const RAMPE = { zHaut: 178, zBas: 238, pente: 0.2 } as const;
/** Zone détaillée (grille de cubes) : coin (x, z) et taille. Le reste du monde est un plan. */
export const ZONE = { x0: -210, z0: 96, sx: 420, sz: 250 } as const;
/** Décalage vertical de la grille : la cellule de grille y = j couvre le monde [j − YOFF, j − YOFF + 1]. */
export const YOFF = 14;
const SY = YOFF + 4;

// ——— « Notre bloc » et le second bloc : cellules laissées vides dans la grille (Carriere.tsx y pose ses pavés) ———
/** Colonne et base du cube « notre bloc » (rangée du haut, sur la banquette B à y = −10). */
export const NOTRE_BLOC = { i: -137, k: 215, y: -10 } as const;
/** Colonne et base du second bloc (rangée du bas, sur le fond de la fosse). */
export const SECOND_BLOC = { i: -134, k: 214, y: -12 } as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const palier = <T,>(t: number, seg: number, graine: number, valeurs: T[]): T => valeurs[Math.floor(hash2(Math.floor(t / seg), graine, 61) * valeurs.length)];

// ——— 1. Le plateau hors fosse : roche claire, léger relief en dalles (jamais de dune) ———
/** Vrai si la colonne doit rester exactement à y = 0 (place de la pyramide, piste, abords de la fosse). */
function zonePlate(i: number, k: number): boolean {
  const dPyr = Math.max(Math.abs(i + 0.5), Math.abs(k + 0.5)) - PYR_DEMI;
  if (dPyr < 16) return true;
  if (i >= PISTE.i0 - 14 && i <= PISTE.i1 + 14 && k < FOSSE.z0 + 4) return true;
  if (i > FOSSE.x0 - 7 && i < FOSSE.x1 + 7 && k > FOSSE.z0 - 7 && k < FOSSE.z1 + 7) return true;
  return false;
}
/** Dalles rocheuses de +1 ou +2 à bords droits (sans les blocs épars). */
function reliefSansBlocs(i: number, k: number): number {
  if (zonePlate(i, k)) return 0;
  // bruit lu sur une maille de 3 (bords rectilignes), qui s'efface près de la pyramide
  const qx = Math.floor(i / 3), qz = Math.floor(k / 3);
  const dPyr = Math.max(Math.abs(i + 0.5), Math.abs(k + 0.5)) - PYR_DEMI;
  const n = fbm(qx / 13, qz / 13, 91, 3) - 0.1 * (1 - clamp((dPyr - 16) / 40, 0, 1));
  if (n > 0.665) return 2;
  if (n > 0.6) return 1;
  return 0;
}
/** Relief du plateau : 0 presque partout, dalles rocheuses de +1 ou +2, quelques blocs épars (ombres longues qui strient le sol). */
export function reliefPlateau(i: number, k: number): number {
  const r = reliefSansBlocs(i, k);
  if (r > 0 || zonePlate(i, k)) return r;
  return hash2(i, k, 707) < 0.003 ? 1 : 0;
}
/** Bloc de surface du plateau (hors piste) : le mélange du kit (roche nue, sable en plaques, éclats, cailloutis). */
function surfacePlateau(i: number, k: number, relief: number): number {
  // bloc épars sur un sol plat : une pierre de taille abandonnée
  if (relief > 0 && reliefSansBlocs(i, k) === 0) return B.calcaire;
  if (relief > 0) return hash2(i, k, 12) < 0.12 ? B.eclats : B.roche;
  // éclats de taille plus denses autour de la fosse et le long de la piste
  const presFosse = i > FOSSE.x0 - 12 && i < FOSSE.x1 + 12 && k > FOSSE.z0 - 12 && k < FOSSE.z1 + 12;
  const presPiste = Math.abs(i + 0.5 - PISTE.axe) < 9 && k < FOSSE.z0 && k >= PYR_DEMI;
  if ((presFosse || presPiste) && hash2(i, k, 12) < 0.16) return hash2(i, k, 14) < 0.7 ? B.eclats : B.cailloutis;
  const [vx, vz] = repereVent(i, k);
  return melangePlateau(vx, 0, vz, true, sableLocal(i, k));
}
/**
 * Étirement des plaques de sable le long du vent dominant. Le mélange du kit donne des plaques 2,4 fois plus longues
 * que larges : vues de haut dans les grands reculs, ces taches trapues à bord net se lisaient comme un motif de
 * camouflage. On lit donc le mélange dans un repère comprimé le long du vent : les plaques deviennent de longues
 * traînées (6 fois plus longues que larges), toutes dans le même sens, comme du sable poussé par le vent.
 */
const ETIRE_VENT = 2.5;
function repereVent(i: number, k: number): [number, number] {
  // (a, b) = repère du vent de melangePlateau : a en travers, b le long du vent (nord-nord-ouest → sud-sud-est)
  const a = i * 0.93 + k * 0.37, b = (k * 0.93 - i * 0.37) / ETIRE_VENT;
  return [a * 0.93 - b * 0.37, a * 0.37 + b * 0.93];
}
/**
 * Quantité de sable du plateau (paramètre `sable` de melangePlateau) : de grandes régions de roche nue (≤ 0) et
 * quelques régions ensablées (jusqu'à 1,1). Partout à 1, les plaques claires couvraient un tiers du sol à intervalles
 * réguliers : dans les grands reculs, le premier plan se lisait comme un motif de camouflage.
 */
function sableLocal(i: number, k: number): number {
  return -0.75 + 2.1 * fbm(i / 170 + 3.1, k / 170 - 1.7, 93, 2);
}

// ——— 2. La piste ———
/** Vrai si la colonne porte la piste de sol damé clair (rampe comprise). */
export function estPiste(i: number, k: number): boolean {
  if (k < PYR_DEMI) return false;
  // parvis d'arrivée au pied sud de la pyramide
  if (k < PYR_DEMI + 7) return i >= PISTE.i0 - 9 && i <= PISTE.i1 + 9 && (k < PYR_DEMI + 5 || hash2(i, k, 21) > 0.4);
  if (k < RAMPE.zBas + 12) {
    if (i >= PISTE.i0 && i <= PISTE.i1) return k < RAMPE.zBas + 9 || hash2(i, k, 22) > 0.5;
    // bords déchiquetés sur le plateau (pas sur la rampe)
    if (k < RAMPE.zHaut && (i === PISTE.i0 - 1 || i === PISTE.i1 + 1)) return hash2(i, Math.floor(k / 2), 23) > 0.5;
  }
  return false;
}
/** Hauteur LISSE de l'axe de la piste à l'abscisse z (ligne des nez de marche sur la rampe) : pour le traîneau. */
export function hauteurPiste(z: number): number {
  if (z <= RAMPE.zHaut) return 0;
  if (z >= RAMPE.zBas) return FOSSE.fond;
  return clamp(FOSSE.fond + (RAMPE.zBas - z) * RAMPE.pente + RAMPE.pente, FOSSE.fond, 0);
}
/** Hauteur du dessus de la rangée k de la rampe (marches de 0,2), ou null hors de la rampe. */
function hRampe(k: number): number | null {
  if (k < RAMPE.zHaut || k >= RAMPE.zBas) return null;
  return Math.round((FOSSE.fond + (RAMPE.zBas - k) * RAMPE.pente) * 5) / 5;
}

// ——— 3. La fosse : gradins génériques + massifs dessinés à la main ———
/** Distance (en colonnes) vers l'intérieur depuis le bord de la fosse ; ≤ 0 = hors fosse. Bords en redans. */
function dFosse(i: number, k: number): number {
  const cx = i + 0.5, cz = k + 0.5;
  const presRampe = cx > PISTE.axe - 22 && cx < PISTE.axe + 22;
  const xo = FOSSE.x0 + palier(cz, 14, 1, [0, 0, 3, 5]);
  const xe = FOSSE.x1 - palier(cz, 12, 2, [0, 2, 4]);
  // bord nord : entre le poste de taille et la rampe, des CONTREFORTS de 8 de saillie tous les 20 (le soleil, toujours
  // au sud, éclaire ce mur de face : sans eux il n'a aucune ombre ; avec eux, une bande d'ombre par renfoncement)
  const contrefort = cx > -118 && cx < -68 ? CONTREFORTS[Math.floor((cx + 118) / 10)] ?? 0 : null;
  const zn = FOSSE.z0 + (presRampe ? 0 : contrefort ?? palier(cx, 16, 3, [0, 0, 2, 4]));
  const zs = FOSSE.z1 - palier(cx, 13, 4, [0, 3, 6]);
  return Math.min(cx - xo, xe - cx, cz - zn, zs - cz);
}
/** Saillie du bord nord par tranche de 10 colonnes, de x = −118 à x = −68. */
const CONTREFORTS = [0, 8, 0, 3, 9];
/** Distances (vers l'intérieur) où commence chaque gradin : banquettes de 2 à 4 de large, 2 de haut. */
const SEUILS = [0, 2, 6, 9, 13, 16];
/** Hauteur des gradins génériques de la fosse (null hors fosse) ; `cran` = un bloc est resté debout au nez de la banquette. */
function hGradins(i: number, k: number, crans: boolean): { h: number; cran: boolean } | null {
  const d = dFosse(i, k);
  if (d <= 0) return null;
  let n = 0;
  while (n < SEUILS.length && d > SEUILS[n]) n++;
  let h = -2 * n;
  let cran = false;
  // crans d'extraction le long du nez des banquettes : un bloc enlevé ici, un bloc resté debout là
  if (crans && n < SEUILS.length && d > SEUILS[n] - 1) {
    const r = hash2(Math.floor(i / 2), Math.floor(k / 2), 77);
    if (r < 0.2) h -= 1;
    else if (r > 0.88) {
      h += 1;
      cran = true;
    }
  }
  return { h: Math.max(FOSSE.fond, h), cran };
}

/**
 * Massifs dessinés à la main, dans l'ouest de la fosse (hauteur imposée, ou null = gradins génériques) :
 *  - bande N (z 204-212) : gradins en retrait, le fond s'avance vers l'ouest (place de la caméra) ;
 *  - bande M (z 212-219) : LE POSTE DE TAILLE. D'est en ouest : rangée du bas (cubes posés sur le fond,
 *    dont le second bloc), tranchée de travail (2 de large), front de 2 de haut, rangée du haut sur la
 *    banquette à −10 (dont NOTRE BLOC), plate-forme (2 de large), un gradin, puis une large terrasse à −8
 *    (elle laisse voir le ciel au-dessus des carriers) qui rejoint les gradins du bord ouest ;
 *  - bande S (z 219-225) : la banquette à −10 et la tranchée continuent, à l'ombre du redan ;
 *  - LE REDAN (z 225-250, x ≤ −128) : deux gradins (−8 à z = 225, −5 à z = 229) dont les faces NORD, toujours à
 *    l'ombre, font la paroi sombre derrière les carriers (S05) et derrière le pousseur (S06) ;
 *  - éperon (z 250-264) : le rocher intact, plus loin (il reste sous la bande de ciel).
 * `pierre` = le cube du dessus est une pierre de taille (bloc dégagé, B.calcaire) et non la roche en place.
 */
function hMassif(i: number, k: number): { h: number; pierre?: boolean } | null {
  const F = FOSSE.fond;
  if (k >= 204 && k < 212) {
    if (i >= -139) return null;
    if (i >= -141) return { h: F + 2 };
    if (i >= -161) return { h: F + 4 };
    return null;
  }
  if (k >= 212 && k < 219) {
    if (i >= -133) return null;
    // rangée du bas : 214 = second bloc et 215 = son voisin entaillé (pavés de Carriere) ; 216-217 = cubes
    if (i === -134) return k === 216 || k === 217 ? { h: F + 1, pierre: true } : { h: F };
    if (i >= -136) return { h: F }; // tranchée de travail
    if (i === -137) {
      // la cellule sous notre bloc (encoches est) et celle de la banquette juste au nord (rainures des leviers nord)
      // sont des pavés de Carriere
      if (k === NOTRE_BLOC.k || k === NOTRE_BLOC.k - 1) return { h: F + 1 };
      return k === 217 || k === 218 ? { h: F + 3, pierre: true } : { h: F + 2 }; // rangée du haut
    }
    if (i >= -139) return { h: F + 2 }; // plate-forme du haut
    if (i >= -141) return { h: F + 3 };
    if (i >= -161) return { h: F + 4 }; // large terrasse basse : le ciel reste visible au-dessus des carriers
    return null;
  }
  if (k >= 219 && k < 225) {
    // au pied du redan : la banquette du haut et la tranchée continuent vers le sud (cette bande est à l'ombre du redan)
    if (i >= -133) return null;
    if (i === -134) return k <= 220 ? { h: F + 1, pierre: true } : { h: F };
    if (i >= -136) return { h: F };
    if (i === -137) return k === 219 || k === 221 ? { h: F + 3, pierre: true } : { h: F + 2 };
    if (i >= -139) return { h: F + 2 };
    if (i >= -141) return { h: F + 3 };
    if (i >= -161) return { h: F + 4 };
    return null;
  }
  // LE REDAN : deux gradins (−8 puis −5) dont les faces NORD, jamais au soleil, barrent tout le fond des plans rapprochés.
  // Leurs ombres (soleil au sud-est, 25°) s'arrêtent à z ≈ 217 sur le fond : les postes de taille restent au soleil.
  if (k >= 225 && k < 229) {
    if (i > -128 + (k === 225 ? 0 : 1)) return null;
    // nez du gradin (k = 225) : un bloc resté debout ici, un bloc enlevé là
    if (k === 225) {
      const r = hash2(Math.floor(i / 2), 5, 78);
      if (r > 0.8) return { h: F + 5, pierre: true };
      if (r < 0.16) return { h: F + 3 };
    }
    return { h: F + 4 };
  }
  if (k >= 229 && k < 250) {
    if (i > -128) return null;
    if (i > -131) return { h: F + 4 };
    if (k === 229) {
      const r = hash2(Math.floor(i / 2), 6, 78);
      if (r > 0.82) return { h: F + 8, pierre: true };
      if (r < 0.16) return { h: F + 6 };
    }
    return { h: F + 7 };
  }
  // éperon : le rocher intact, loin derrière (il reste sous la bande de ciel dans les plans rapprochés)
  if (k >= 250 && k < 264) {
    if (i <= -141) return { h: 0 };
    if (i <= -136) return { h: F + 10 };
    if (i <= -131) return { h: F + 7 };
    if (i <= -128) return { h: F + 4 };
    return null;
  }
  return null;
}
/** Blocs extraits qui attendent près du bas de la rampe (cubes posés sur le fond). */
const BLOCS_EN_ATTENTE: [number, number][] = [
  [-61, 244], [-60, 244], [-58, 244], [-57, 246], [-56, 246], [-54, 245],
  // à l'est de la piste, près de la caméra du départ de S07 : un premier plan qui porte des ombres (sinon le bas du cadre est du rocher nu)
  [-39, 242], [-38, 242], [-38, 243],
];

export type Colonne = {
  /** hauteur du dessus (y monde) ; fractionnaire sur la rampe (marches de 0,2) */
  h: number;
  /** bloc de surface */
  bloc: number;
  /** bloc sous la surface */
  dessous: number;
  zone: 'plateau' | 'piste' | 'talus' | 'fosse';
};

/** La colonne (i, k) du terrain FINI (fosse creusée). */
export function colonne(i: number, k: number): Colonne {
  const piste = estPiste(i, k);
  // rampe : sa hauteur prime sur tout le reste
  const hr = hRampe(k);
  if (hr !== null && i >= PISTE.i0 && i <= PISTE.i1) return { h: hr, bloc: B.eclats, dessous: B.roche, zone: 'piste' };
  const dedans = dFosse(i, k) > 0;
  if (!dedans) {
    if (piste) return { h: 0, bloc: B.piste, dessous: B.roche, zone: 'piste' };
    const r = reliefPlateau(i, k);
    return { h: r, bloc: surfacePlateau(i, k, r), dessous: B.roche, zone: 'plateau' };
  }
  const m = hMassif(i, k);
  const gr = hGradins(i, k, m === null);
  let h = Math.max(gr?.h ?? FOSSE.fond, m?.h ?? -99);
  let zone: Colonne['zone'] = 'fosse';
  let bloc: number = B.roche;
  if (m && m.h >= h && m.pierre) bloc = B.calcaire;
  else if (!m && gr?.cran) bloc = B.calcaire;
  // talus de la chaussée de déblais : 2 de haut pour 1 de large de chaque côté de la rampe
  if (hr !== null) {
    const lat = i < PISTE.i0 ? PISTE.i0 - i : i - PISTE.i1;
    const ht = Math.floor(hr + 1e-6) - 2 * lat + (hash2(i, k, 81) > 0.6 ? 1 : 0);
    if (ht > h) {
      h = ht;
      zone = 'talus';
      const r = hash2(i, k, 82);
      bloc = r < 0.4 ? B.cailloutis : r < 0.65 ? B.eclats : r < 0.85 ? B.roche : B.sableDesert;
    }
  }
  if (zone === 'fosse') {
    if (BLOCS_EN_ATTENTE.some(([bi, bk]) => bi === i && bk === k)) return { h: FOSSE.fond + 1, bloc: B.calcaire, dessous: B.roche, zone };
    if (piste && h === FOSSE.fond) return { h, bloc: B.piste, dessous: B.roche, zone: 'piste' };
    if (bloc === B.roche) {
      if (h === FOSSE.fond) {
        // fond de la fosse : roche, plaques de sable, éclats de taille
        const presFront = i > -140 && i < -120 && k > 202 && k < 228;
        bloc = !presFront && hash2(i, k, 13) < 0.08 ? B.eclats : melangePlateau(i, FOSSE.fond, k, true, 1.25);
        // devant le front de taille, que de la roche et du sable (tons chauds) : à l'ombre, les tuiles grises d'éclats et de
        // cailloutis viraient au bleu et se lisaient comme une flaque ; les éclats y sont des pavés en relief (Carriere.tsx)
        const presRampe = i > -78 && i < -18 && k > 230 && k < 264;
        if (presRampe && bloc === B.eclats) bloc = B.roche;
        if (presFront && (bloc === B.eclats || bloc === B.cailloutis)) bloc = hash2(i, k, 17) < 0.5 ? B.roche : B.sableDesert;
        // même chose pour le sable clair dans les zones toujours à l'ombre (tranchée de travail, pied du redan) : il y
        // prend le bleu du ciel et se lit comme de l'eau ; on n'y met que de la roche brune
        if (presFront && bloc === B.sableDesert && (i <= -135 || k >= 216)) bloc = B.roche;
      } else if (hash2(i, k, 15) < 0.14 && !(i > -150 && i < -126 && k > 204 && k < 240)) bloc = hash2(i, k, 16) < 0.7 ? B.eclats : B.cailloutis; // banquettes
    }
  }
  return { h, bloc, dessous: B.roche, zone };
}

/** Hauteur du sol (dessus des cubes, marches de la rampe comprises) au point (x, z) du monde, fosse creusée. */
export function hauteurSol(x: number, z: number): number {
  const i = Math.floor(x), k = Math.floor(z);
  // la case de banquette au nord de notre bloc est refaite en pavés par Carriere (rainures) : son dessus reste à −10
  if (i === NOTRE_BLOC.i && k === NOTRE_BLOC.k - 1) return NOTRE_BLOC.y;
  return colonne(i, k).h;
}

// ——— 4. Teinte : celle du kit (tintDesert), plus des lits plus ou moins clairs dans les parois de la fosse ———
const STRATES = [0.99, 0.9, 1.04, 0.93, 1.0, 0.87, 0.96, 1.03, 0.89, 0.99, 0.92, 1.01, 0.95];
/** Vrai dans le REDAN (les deux gradins au sud du poste de taille) : un banc de roche plus sombre, patiné. */
function dansRedan(wx: number, wy: number, wz: number): boolean {
  return wx <= -127 && wz >= 225 && wz < 250 && wy >= -10 && wy < -4;
}
const dessusRedan = (wy: number, wz: number) => wy === -6 || (wy === -9 && wz < 229);
/** Teinte d'un bloc aux coordonnées monde (wx, wy, wz) = coin bas de sa cellule. */
export function teinteMonde(wx: number, wy: number, wz: number, id: number): number {
  let t = tintDesert(wx, wy, wz, id);
  // moins d'écart entre la roche et le sable (de loin, le sol doit rester un fond calme derrière la fosse et la pyramide)
  if (id === B.sableDesert) t *= TEINTE_SABLE;
  else if (wy >= -1 && (id === B.roche || id === B.eclats || id === B.cailloutis)) t *= TEINTE_ROCHE_PLATEAU;
  if (wy < -1) {
    if (id === B.roche || id === B.eclats || id === B.cailloutis) t *= STRATES[((Math.floor(wy) % STRATES.length) + STRATES.length) % STRATES.length];
    // la fosse fonce avec la profondeur (−26 % au fond) : de loin elle se lit comme un creux, de près la pierre claire s'en détache
    t *= 1 + 0.02 * Math.max(-13, wy);
    // le redan : la paroi du fond des plans rapprochés. Ses faces nord ne voient jamais le soleil, mais la lumière
    // d'ambiance du désert les laisse dorées : on fonce la roche elle-même pour que les carriers s'en détachent
    // (le rang du dessus de chaque gradin, vu d'en haut dans les grands reculs, reste presque normal)
    if (dansRedan(wx, wy, wz) && id === B.roche) t *= dessusRedan(wy, wz) ? 0.86 : 0.62;
  }
  return t;
}
const TEINTE_SABLE = 0.88;
const TEINTE_ROCHE_PLATEAU = 1.06;
const BLEUTE: [number, number, number] = [0.9, 0.95, 1.08];
/** Teinte et nuance passées à VoxelWorld pour la grille de la zone détaillée (mêmes instances à chaque image : cache). */
export const TEINTE_ZONE: MeshOptions['tint'] = (x, y, z, id) => teinteMonde(x + ZONE.x0, y - YOFF, z + ZONE.z0, id);
/**
 * Sols du poste de taille qui restent à l'ombre le matin (fond de la tranchée de travail, plate-forme du haut) : le
 * dessus d'un bloc à l'ombre n'est éclairé que par le bleu du ciel et se lisait comme une flaque ; une nuance chaude
 * sur ces blocs-là ramène leur ombre vers le brun des parois.
 */
const CHAUD: [number, number, number] = [1.12, 0.98, 0.74];
function solOmbrePoste(wx: number, wy: number, wz: number): boolean {
  if (wz < 210 || wz >= 225) return false;
  return (wy === -13 && wx >= -136 && wx <= -134) || (wy === -11 && wx >= -139 && wx <= -138);
}
export const NUANCE_ZONE: MeshOptions['nuance'] = (x, y, z, id) => {
  const wx = x + ZONE.x0, wy = y - YOFF, wz = z + ZONE.z0;
  if (id === B.roche && dansRedan(wx, wy, wz) && !dessusRedan(wy, wz)) return BLEUTE;
  if (solOmbrePoste(wx, wy, wz)) return CHAUD;
  return nuanceDesert(wx, wy, wz, id);
};

// ——— 5. La grille de la zone détaillée ———
/** Grille à plancher : sous elle et autour d'elle (sous le niveau du plateau), de la roche virtuelle (aucune face perdue). */
class GrilleSol extends Grid {
  get(x: number, y: number, z: number): number {
    if (y < 0) return B.roche;
    if (x < 0 || z < 0 || x >= this.sx || z >= this.sz) return y < YOFF ? B.roche : 0;
    return super.get(x, y, z);
  }
}

export type Morceau = { geo: THREE.BufferGeometry; pos: V3; rang: number };
type Terrain = {
  grille: Grid;
  /** dalles de 0,2 de la rampe (pavés hors grille) */
  dalles: THREE.BufferGeometry;
  /** morceaux de roche qui remplissent la fosse quand elle n'est pas encore creusée (du premier enlevé au dernier) */
  morceaux: () => Morceau[];
};
let terrain: Terrain | null = null;

/** Construit (une fois par onglet) la grille de la zone détaillée, les dalles de la rampe et, à la demande, le remplissage. */
export function getTerrain(): Terrain {
  if (terrain) return terrain;
  const g = new GrilleSol(ZONE.sx, SY, ZONE.sz);
  const dalles: Pave[] = [];
  for (let z = 0; z < ZONE.sz; z++) {
    for (let x = 0; x < ZONE.sx; x++) {
      const c = colonne(x + ZONE.x0, z + ZONE.z0);
      const top = Math.floor(c.h + 1e-6) - 1 + YOFF;
      g.fill(x, 0, z, x, top - 1, z, c.dessous);
      g.set(x, top, z, c.bloc);
    }
  }
  // dalles de la rampe : la partie fractionnaire de chaque rangée (une dalle de la largeur de la piste)
  for (let k = RAMPE.zHaut; k < RAMPE.zBas; k++) {
    const h = hRampe(k)!;
    const hEnt = Math.floor(h + 1e-6);
    if (h - hEnt < 0.05) continue;
    // (tour 1 : tuiles de déblais assombries au lieu des dalles de piste crème : la rampe se lisait comme un escalier blanc
    // monumental, l'objet le plus clair du plateau, aligné sur la pyramide pendant le panoramique de S07)
    // (tour 2 : plus de tuile claire une rangée sur trois — de près, des traverses de bois en travers de la piste, interdites ;
    // de haut, un escalier rayé pointé sur la pyramide : deux tuiles de déblais tirées au hasard, teinte à peine modulée, et
    // une contremarche de la même valeur que la marche : une pente de déblais continue)
    dalles.push({ min: [PISTE.i0, hEnt, k], max: [PISTE.i1 + 1, h, k + 1], tuile: hash2(k, 0, 91) > 0.5 ? 'eclats' : 'eclatsB', teinte: teinteMonde(PISTE.i0 + 4, 0, 200, B.eclats) * (0.86 + 0.08 * hash2(k, 1, 92)), pied: 1, sans: ['bas'] });
  }
  let morceaux: Morceau[] | null = null;
  terrain = {
    grille: g,
    dalles: geometriePaves(dalles),
    morceaux: () => (morceaux ??= construireMorceaux()),
  };
  return terrain;
}

// ——— 6. La fosse qui se creuse (S03) : le volume enlevé, découpé en morceaux qu'on retire un par un ———
/** Largeur d'une tranche (colonnes). */
const TRANCHE = 16;
const R = { i0: FOSSE.x0 - 1, i1: FOSSE.x1 + 1, k0: RAMPE.zHaut - 1, k1: FOSSE.z1 + 1 };
const NB_TRANCHES = Math.ceil((R.i1 - R.i0 + 1) / TRANCHE);

function construireMorceaux(): Morceau[] {
  const out: Morceau[] = [];
  const sz = R.k1 - R.k0 + 1;
  for (let couche = 0; couche < -FOSSE.fond; couche++) {
    const c = -1 - couche; // cellule monde [c, c + 1]
    for (let t = 0; t < NB_TRANCHES; t++) {
      const i0 = R.i0 + t * TRANCHE;
      const g = new Grid(TRANCHE, 1, sz);
      let plein = false;
      for (let dz = 0; dz < sz; dz++)
        for (let dx = 0; dx < TRANCHE; dx++) {
          const i = i0 + dx, k = R.k0 + dz;
          if (i > R.i1) continue;
          // cellule vide dans le terrain fini, mais pleine avant le creusement
          if (Math.floor(colonne(i, k).h + 1e-6) <= c) {
            g.set(dx, 0, dz, couche === 0 ? melangePlateau(i, 0, k) : hash2(i, k, 300 + couche) < 0.1 ? B.eclats : B.roche);
            plein = true;
          }
        }
      if (!plein) continue;
      const geo = buildMeshes(g, {
        tint: (x, _y, z, id) => teinteMonde(x + i0, couche === 0 ? 0 : c, z + R.k0, id),
        nuance: (x, _y, z, id) => nuanceDesert(x + i0, c, z + R.k0, id),
      }).solid;
      // ordre : couche par couche, en serpentin d'ouest en est puis d'est en ouest
      const rang = couche * NB_TRANCHES + (couche % 2 ? NB_TRANCHES - 1 - t : t);
      out.push({ geo, pos: [i0, c, R.k0], rang });
    }
  }
  return out.sort((a, b) => a.rang - b.rang);
}

// ——— 7. Le sol lointain : un plan, peint avec les mêmes règles que la grille ———
/** Couleur moyenne d'une tuile de l'atlas (lue dans le canevas de l'atlas). */
function moyenneTuile(nom: TileName): [number, number, number] {
  const img = getAtlas().image as HTMLCanvasElement;
  const [u0, v0] = tileUV(nom);
  const d = img.getContext('2d')!.getImageData(Math.round(u0 * img.width), Math.round(v0 * img.height), 16, 16).data;
  let r = 0, g = 0, b = 0;
  for (let p = 0; p < d.length; p += 4) { r += d[p]; g += d[p + 1]; b += d[p + 2]; }
  const n = d.length / 4;
  return [r / n, g / n, b / n];
}
/** Étendue (unités) couverte par la texture du sol lointain, et son centre (x, z). */
export const LOINTAIN = { etendue: 2048, cx: 0, cz: 100, pixels: 1024 } as const;

let texLointain: { carte: THREE.CanvasTexture; grain: THREE.CanvasTexture } | null = null;
/** Textures du sol lointain : la carte (2 unités par pixel, mêmes plaques de sable et dalles que la grille) et le grain d'une tuile. */
export function texturesLointain() {
  if (texLointain) return texLointain;
  const N = LOINTAIN.pixels;
  const pas = LOINTAIN.etendue / N;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const moy: Record<number, [number, number, number]> = {
    [B.roche]: moyenneTuile('roche'),
    [B.sableDesert]: moyenneTuile('sableFin'),
    [B.eclats]: moyenneTuile('eclats'),
    [B.cailloutis]: moyenneTuile('cailloutis'),
    [B.calcaire]: moyenneTuile('calcaire'),
    [B.piste]: moyenneTuile('piste'),
  };
  const roche = moy[B.roche];
  for (let py = 0; py < N; py++)
    for (let px = 0; px < N; px++) {
      const i = Math.floor(LOINTAIN.cx - LOINTAIN.etendue / 2 + px * pas);
      const k = Math.floor(LOINTAIN.cz - LOINTAIN.etendue / 2 + py * pas);
      const r = reliefSansBlocs(i, k);
      const id = surfacePlateau(i, k, r);
      // les dalles en relief prennent un peu plus le soleil
      const t = teinteMonde(i, 0, k, id) * (r > 0 ? 1.05 : 1);
      // de loin, un pixel = 4 colonnes : les matières rares (éclats, cailloutis) sont fondues à moitié dans la roche
      const m0 = moy[id] ?? roche;
      const f = id === B.eclats || id === B.cailloutis ? 0.5 : 1;
      const o = (py * N + px) * 4;
      for (let ch = 0; ch < 3; ch++) img.data[o + ch] = Math.min(255, (roche[ch] + (m0[ch] - roche[ch]) * f) * t);
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const carte = new THREE.CanvasTexture(c);
  carte.colorSpace = THREE.SRGBColorSpace;
  carte.magFilter = THREE.NearestFilter;
  carte.minFilter = THREE.LinearMipmapLinearFilter;
  carte.generateMipmaps = true;
  carte.anisotropy = 8;
  carte.wrapS = carte.wrapT = THREE.MirroredRepeatWrapping;
  carte.flipY = false;

  // grain : 8 × 8 tuiles de roche tournées au hasard, en gris (0,5 = neutre), pour moduler la carte de près
  const G = 128;
  const cg = document.createElement('canvas');
  cg.width = cg.height = G;
  const cgx = cg.getContext('2d')!;
  const atlas = getAtlas().image as HTMLCanvasElement;
  const actx = atlas.getContext('2d')!;
  const lire = (nom: TileName) => {
    const [u0, v0] = tileUV(nom);
    return actx.getImageData(Math.round(u0 * atlas.width), Math.round(v0 * atlas.height), 16, 16).data;
  };
  const sources = [lire('roche'), lire('rocheB')];
  const lum = (src: Uint8ClampedArray, x: number, y: number) => {
    const o = (y * 16 + x) * 4;
    return 0.3 * src[o] + 0.59 * src[o + 1] + 0.11 * src[o + 2];
  };
  let moyL = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) moyL += lum(sources[0], x, y) / 256;
  const gi = cgx.createImageData(G, G);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      const tx = x >> 4, ty = y >> 4;
      let a = x & 15, b = y & 15;
      const rot = Math.floor(hash2(tx, ty, 55) * 4);
      for (let r = 0; r < rot; r++) [a, b] = [b, 15 - a];
      const v = clamp((127.5 * lum(sources[hash2(tx, ty, 56) < 0.5 ? 0 : 1], a, b)) / moyL, 0, 255);
      const o = (y * G + x) * 4;
      gi.data[o] = gi.data[o + 1] = gi.data[o + 2] = v;
      gi.data[o + 3] = 255;
    }
  cgx.putImageData(gi, 0, 0);
  const grain = new THREE.CanvasTexture(cg);
  grain.magFilter = THREE.NearestFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  texLointain = { carte, grain };
  return texLointain;
}
