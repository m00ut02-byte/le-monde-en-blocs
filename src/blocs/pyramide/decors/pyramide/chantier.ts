import * as THREE from 'three';
import { AO_CURVE, B } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import { Boite, COINS_FACE, FACES_PAVE, F_DESSUS, TamponBlocs, tuileDe, V3n } from './blocs';

// Le dessus du chantier à mi-hauteur (assise de travail), côté EST (le côté ouest est son miroir).
//
// Géographie (cases d'une unité, la case (cx, cz) couvre [cx, cx+1] × [cz, cz+1]) :
//   - la TERRASSE où l'on marche est le dessus de l'assise 74, à y = 75 ;
//   - l'assise 75 (demi-côté 60) est en cours de pose : son pourtour est déjà là sur deux blocs
//     d'épaisseur (le rang de parement blanc cassé, dessiné par <Pyramide>, puis un rang de cœur beige) ;
//   - LA RANGÉE en cours de pose est le rang suivant, le long du bord NORD : cases cz = −58, c'est-à-dire
//     z de −58 à −57. Elle est complète sauf ses LOGEMENTS (9 cases possibles, pilotées une par une) ;
//     un logement est fermé sur trois côtés (deux voisins, le rang de pourtour derrière) et ouvert vers
//     le sud, côté terrasse : au soleil rasant, c'est la zone la plus sombre de l'image ;
//   - au sud de la rangée : le couloir des traîneaux, puis la terrasse libre ; quelques blocs en attente,
//     des éclats de taille et des bourrelets de mortier au pied de la rangée.

/** Nombre d'assises complètes sous la terrasse, et y de la terrasse. */
export const ASSISES_SOUS_TERRASSE = 75;
export const Y_TERRASSE = 75;
/** Demi-côté de l'assise en cours (la 76e, indice 75). */
export const DEMI_COTE_EN_COURS = 60;
/** Case z de la rangée en cours (elle occupe z de −58 à −57). */
export const CZ_RANGEE = -58;
/** Case x du logement central, pas entre deux logements, nombre de logements. */
export const CX_CENTRE = 30;
export const PAS_LOGEMENT = 4;
export const NB_LOGEMENTS = 9;
/** Case x (bord ouest) du logement k (0 à 8, 4 = le central). */
export const cxLogement = (k: number) => CX_CENTRE + PAS_LOGEMENT * (k - (NB_LOGEMENTS - 1) / 2);
const estLogement = (cx: number) => {
  const k = (cx - CX_CENTRE) / PAS_LOGEMENT + (NB_LOGEMENTS - 1) / 2;
  return Number.isInteger(k) && k >= 0 && k < NB_LOGEMENTS;
};

// ——— occupation du chantier ———
const VIDE = 0, COEUR = 1, PAREMENT = 2, LOGEMENT = 3;
const D = DEMI_COTE_EN_COURS;
/** blocs en attente sur la terrasse : [cx, cz, étage] (étage 1 = posé sur la terrasse, 2 = sur un autre bloc) */
const DEPOTS: [number, number, number][] = [
  [4, -49, 1], [5, -49, 1], [4, -48, 1], [4, -49, 2],
  [53, -46, 1], [54, -46, 1], [54, -45, 1], [54, -46, 2],
  [38, -38, 1], [39, -38, 1], [39, -37, 1],
  [22, -36, 1], [23, -36, 1], [22, -35, 1], [22, -36, 2],
  [-14, -47, 1], [-13, -47, 1],
];
const depots = new Map<string, true>(DEPOTS.map(([x, z, e]) => [`${x}:${z}:${e}`, true]));

/** Type de la case (cx, étage, cz) : étage 0 = l'assise 74 (le sol), 1 = l'assise 75 en cours, 2 = au-dessus. */
function typeCase(cx: number, etage: number, cz: number): number {
  if (etage <= 0) return Math.abs(cx + 0.5) < D + 1 && Math.abs(cz + 0.5) < D + 1 ? COEUR : VIDE;
  if (etage >= 3) return VIDE;
  if (depots.has(`${cx}:${cz}:${etage}`)) return COEUR;
  if (etage === 2) return VIDE;
  const rang = Math.min(cx + D, D - 1 - cx, cz + D, D - 1 - cz);
  if (rang < 0) return VIDE;
  if (rang === 0) return PAREMENT;
  if (rang === 1) return COEUR;
  // la rangée en cours, le long du bord nord
  if (cz === CZ_RANGEE) return estLogement(cx) ? LOGEMENT : COEUR;
  // le troisième rang du bord est avance depuis le coin nord-est, bout irrégulier
  if (cx === D - 3 && cz < -30) return cz < -41 || hash2(cx, cz, 61) > 0.45 ? COEUR : VIDE;
  // … et un quatrième rang commence près du coin
  if (cx === D - 4 && cz < -50 && cz > CZ_RANGEE) return hash2(cx, cz, 62) > 0.3 ? COEUR : VIDE;
  return VIDE;
}
/** plein (pour l'ombrage des recoins) ; `logementsPleins` : compter les logements comme des blocs posés */
const plein = (cx: number, etage: number, cz: number, logementsPleins: boolean) => {
  const t = typeCase(cx, etage, cz);
  return t === COEUR || t === PAREMENT || (logementsPleins && t === LOGEMENT);
};

/** Ombrage des 4 coins d'une face (formule du kit), d'après les cases voisines devant la face. */
function ombrage(cx: number, etage: number, cz: number, fi: number, logementsPleins: boolean): [number, number, number, number] {
  const f = FACES_PAVE[fi];
  const nx = cx + f.n[0], ny = etage + f.n[1], nz = cz + f.n[2];
  const out: number[] = [];
  for (const [su, sv] of COINS_FACE) {
    const s1 = plein(nx + f.u[0] * su, ny + f.u[1] * su, nz + f.u[2] * su, logementsPleins) ? 1 : 0;
    const s2 = plein(nx + f.v[0] * sv, ny + f.v[1] * sv, nz + f.v[2] * sv, logementsPleins) ? 1 : 0;
    const cr = plein(nx + f.u[0] * su + f.v[0] * sv, ny + f.u[1] * su + f.v[1] * sv, nz + f.u[2] * su + f.v[2] * sv, logementsPleins) ? 1 : 0;
    out.push(AO_CURVE[s1 && s2 ? 0 : 3 - (s1 + s2 + cr)]);
  }
  return out as [number, number, number, number];
}

// ——— teintes ———
/** Teinte d'une pierre du cœur : variation douce par zone (comme le kit), ton propre à chaque bloc, deux bancs mêlés. */
function teinteCoeur(cx: number, etage: number, cz: number): V3n {
  const zone = 0.9 + 0.16 * vnoise(cx / 7, cz / 7, 3);
  const bloc = 0.95 + 0.1 * hash2(cx * 3 + etage * 7, cz * 5 - etage, 71);
  const k = zone * bloc;
  // un bloc sur cinq, par petites plaques : banc plus sombre et plus chaud (pas d'effet « moquette »)
  const banc = hash2(Math.floor((cx + etage) / 2), Math.floor(cz / 2) + etage * 3, 72) * 0.6 + hash2(cx, cz + etage * 13, 73) * 0.4;
  return banc > 0.72 ? [k * 0.92, k * 0.88, k * 0.82] : banc < 0.12 ? [k * 1.05, k * 1.04, k * 1.02] : [k, k, k];
}
/** largeur du joint sur un bord de case (inégale : blocs dégrossis, calés au mortier) */
const joint = (cx: number, cz: number, cote: number, etage: number) => 0.005 + 0.02 * hash2(cx * 5 + cote, cz * 7 + etage * 3, 81 + cote);
const SOMBRE = 0.36;
const RETRAIT_JOINT = 0.05;

/** Ajoute un bloc du cœur posé dans la case (cx, étage, cz), avec ses joints. */
function poserBloc(t: TamponBlocs, cx: number, etage: number, cz: number, y0: number, logementsPleins: boolean) {
  const voisin = (dx: number, dz: number) => typeCase(cx + dx, etage, cz + dz);
  // une face tournée vers un logement tombe pile sur la grille (le bloc qui s'y cale touche ses voisins)
  const ins = (dx: number, dz: number, cote: number) => {
    const v = voisin(dx, dz);
    if (v === LOGEMENT) return logementsPleins ? 0.014 : 0;
    return joint(cx, cz, cote, etage);
  };
  const b: Boite = {
    x0: cx + ins(-1, 0, 0), x1: cx + 1 - ins(1, 0, 1),
    z0: cz + ins(0, -1, 2), z1: cz + 1 - ins(0, 1, 3),
    y0, y1: y0 + 1,
  };
  const graine = cx * 131 + cz * 17 + etage * 7;
  const teinte = teinteCoeur(cx, etage, cz);
  const cote = tuileDe(B.calcaire, 'side', graine);
  const haut = tuileDe(B.calcaire, 'top', graine + 1);
  t.face(b, F_DESSUS, haut, ombrage(cx, etage, cz, F_DESSUS, logementsPleins), teinte, graine);
  const cotes: [number, number, number][] = [[2, 1, 0], [3, -1, 0], [4, 0, 1], [5, 0, -1]];
  for (const [fi, dx, dz] of cotes) {
    const v = voisin(dx, dz);
    const cache = v === COEUR || v === PAREMENT || (logementsPleins && v === LOGEMENT);
    if (cache) {
      // face prise dans un joint : sombre
      t.face(b, fi, cote, [SOMBRE, SOMBRE, SOMBRE, SOMBRE], teinte, graine + fi);
    } else {
      const lum = ombrage(cx, etage, cz, fi, logementsPleins);
      // les parois d'un logement sont un peu plus sombres encore : c'est LE trou de l'image
      const k = v === LOGEMENT ? 0.3 : 1;
      t.face(b, fi, cote, [lum[0] * k, lum[1] * k, lum[2] * k, lum[3] * k], teinte, graine + fi);
    }
  }
  // le joint : un pavé sombre qui remplit la case, en retrait des faces visibles
  const libre = (dx: number, dz: number) => {
    const v = voisin(dx, dz);
    return !(v === COEUR || v === PAREMENT);
  };
  const jb: Boite = {
    x0: cx + (libre(-1, 0) ? RETRAIT_JOINT : 0), x1: cx + 1 - (libre(1, 0) ? RETRAIT_JOINT : 0),
    z0: cz + (libre(0, -1) ? RETRAIT_JOINT : 0), z1: cz + 1 - (libre(0, 1) ? RETRAIT_JOINT : 0),
    y0, y1: y0 + 1 - RETRAIT_JOINT,
  };
  t.pave(jb, cote, haut, SOMBRE / 0.72, SOMBRE, [1, 0.94, 0.86], graine + 9);
}

let geoChantier: THREE.BufferGeometry | null = null;
/**
 * Le dessus du chantier côté est : terrasse (une dalle par case, joints inégaux), rang de cœur du pourtour,
 * rangée en cours (sans ses logements), blocs en attente, éclats et mortier. Construit une fois par onglet.
 */
export function geometrieChantier(): THREE.BufferGeometry {
  if (geoChantier) return geoChantier;
  const t = new TamponBlocs();
  const Y = Y_TERRASSE;
  const tuileSol = (g: number) => tuileDe(B.calcaire, 'top', g);
  // fond des joints de la terrasse : une grande dalle sombre juste sous les dalles
  t.face({ x0: -D + 1, x1: D - 1, z0: -D + 1, z1: D - 1, y0: Y - 1, y1: Y - 0.03 }, F_DESSUS, tuileSol(1), [SOMBRE, SOMBRE, SOMBRE, SOMBRE], [1, 0.94, 0.86], 1);
  for (let cz = -D; cz < D; cz++)
    for (let cx = -D; cx < D; cx++) {
      const t1 = typeCase(cx, 1, cz);
      if (t1 === PAREMENT) continue;
      if (t1 === COEUR) {
        poserBloc(t, cx, 1, cz, Y, false);
        if (typeCase(cx, 2, cz) === COEUR) poserBloc(t, cx, 2, cz, Y + 1, false);
        continue;
      }
      // dalle de la terrasse (dessus d'un bloc de l'assise 74)
      const b: Boite = {
        x0: cx + joint(cx, cz, 0, 0), x1: cx + 1 - joint(cx, cz, 1, 0),
        z0: cz + joint(cx, cz, 2, 0), z1: cz + 1 - joint(cx, cz, 3, 0),
        y0: Y - 1, y1: Y,
      };
      // au pied de la rangée, l'ombrage du recoin court tout du long (logements comptés pleins)
      const lum = ombrage(cx, 0, cz, F_DESSUS, t1 !== LOGEMENT);
      // le fond d'un logement est plus sombre que le reste de la terrasse (c'est LE trou de l'image)
      const kl = t1 === LOGEMENT ? 0.17 : 1;
      const tc = teinteCoeur(cx, 0, cz);
      // … et plus chaud : sans cela, éclairé par le seul ciel, il vire au bleu
      const teinteSol: V3n = t1 === LOGEMENT ? [tc[0], tc[1] * 0.86, tc[2] * 0.7] : tc;
      t.face(b, F_DESSUS, tuileSol(cx * 31 + cz * 7), [lum[0] * kl, lum[1] * kl, lum[2] * kl, lum[3] * kl], teinteSol, cx * 37 + cz * 11);
    }

  // ——— mortier clair au pied de la rangée (gris-rosé) : petits bourrelets qui débordent des joints ———
  const tuileMortier = tuileDe(B.calcaireClair, 'side', 3);
  const rose: V3n = [0.86, 0.76, 0.73];
  for (let cx = -D + 2; cx < D - 2; cx++) {
    const h = hash2(cx, 5, 91);
    if (h < 0.42 || estLogement(cx)) continue;
    const nb = h > 0.8 ? 3 : h > 0.6 ? 2 : 1;
    for (let k = 0; k < nb; k++) {
      const s = 0.07 + 0.09 * hash2(cx, k, 92);
      const x = cx + (hash2(cx, k, 93) - 0.5) * 0.36;
      const z = CZ_RANGEE + 1 - 0.02 + hash2(cx, k, 94) * 0.05;
      t.pave({ x0: x - s / 2, x1: x + s / 2, z0: z, z1: z + s * 0.9, y0: Y, y1: Y + s * 0.8 }, tuileMortier, tuileMortier, 0.92, 1, rose, cx * 7 + k, 0.2);
    }
  }
  // ——— éclats de taille : petits cubes de calcaire semés par plaques (plus denses près du travail) ———
  const tuileEclat = tuileDe(B.calcaire, 'side', 5);
  const tuileEclatClair = tuileDe(B.calcaireClair, 'side', 6);
  for (let cz = -D + 3; cz < -24; cz++)
    for (let cx = -30; cx < D - 3; cx++) {
      if (typeCase(cx, 1, cz) !== VIDE) continue;
      const pres = cz < CZ_RANGEE + 5 ? 0.3 : 0.12;
      const dens = pres * (0.35 + vnoise(cx / 5, cz / 4, 95));
      const h = hash2(cx, cz, 96);
      if (h > dens) continue;
      const nb = 1 + Math.floor(hash2(cx, cz, 97) * 2.4);
      for (let k = 0; k < nb; k++) {
        const s = 0.06 + 0.12 * hash2(cx * 3 + k, cz, 98);
        const x = cx + 0.12 + 0.76 * hash2(cx, cz * 3 + k, 99);
        const z = cz + 0.12 + 0.76 * hash2(cx + k * 5, cz, 100);
        // pas dans le couloir immédiat des traîneaux devant les logements (rien sous les patins)
        if (z < CZ_RANGEE + 2.4 && z > CZ_RANGEE + 1.25 && cx > CX_CENTRE - 20 && cx < CX_CENTRE + 20) continue;
        const clair = hash2(cx, cz + k, 101) > 0.7;
        const lum = 0.9 + 0.2 * hash2(cx + k, cz, 102);
        t.pave({ x0: x - s / 2, x1: x + s / 2, z0: z - s / 2, z1: z + s / 2, y0: Y, y1: Y + s * (0.5 + 0.5 * hash2(cx, cz + k, 103)) }, clair ? tuileEclatClair : tuileEclat, clair ? tuileEclatClair : tuileEclat, lum * 0.92, lum, [1, 1, 1], cx * 13 + cz * 3 + k, 0.19);
      }
    }
  geoChantier = t.geometrie();
  return geoChantier;
}

const geoPoses = new Map<number, THREE.BufferGeometry>();
/** Le bloc déjà posé dans le logement k (quand le logement n'est pas vide) : identique à ses voisins de rangée. */
export function geometrieBlocPose(k: number): THREE.BufferGeometry {
  const deja = geoPoses.get(k);
  if (deja) return deja;
  const t = new TamponBlocs();
  poserBloc(t, cxLogement(k), 1, CZ_RANGEE, Y_TERRASSE, true);
  const g = t.geometrie();
  geoPoses.set(k, g);
  return g;
}
