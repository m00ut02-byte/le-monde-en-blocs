import React, { useMemo } from 'react';
import { worldMaterials } from '../../kit/World';
import { B } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { DESERT_JOUR } from '../../kit/saisons';
import { FOSSE, NOTRE_BLOC, PISTE, RAMPE, SECOND_BLOC, teinteMonde } from './plateau/terrain';
import { geometriePaves, Pave } from './plateau/paves';
import { BlocPierre } from '../objets';
import { LEVIER, LEVIER_APPUI, PIC_CIBLE, POUSSE, TAILLE_CIBLE } from '../../persos/Humain';

// LA CARRIÈRE EN PLAN RAPPROCHÉ (S05, S06, début de S07) : les détails plus fins qu'un cube du poste de
// taille, EMBOÎTÉS dans la fosse du plateau (mêmes coordonnées monde). À poser dans le même <Stage> que
// <Plateau /> — c'est le plateau qui porte les gradins, les parois, le sol et le ciel :
//   <Stage …><Plateau /><Carriere decolle={d} /></Stage>
//
// Le poste de taille (angle ouest de la fosse, fond à y = −12). D'EST en OUEST :
//   fond de la fosse (x > −133)  →  RANGÉE DU BAS, cubes posés sur le fond (x −134…−133), dont le SECOND
//   BLOC en cours de dégagement  →  tranchée de travail (x −136…−134, y = −12)  →  front de 2 de haut  →
//   RANGÉE DU HAUT sur la banquette à y = −10 (x −137…−136), dont NOTRE BLOC  →  plate-forme
//   (x −139…−137, y = −10)  →  un gradin, puis une large terrasse à −8 et les gradins du bord ouest.
//   Au sud, la banquette continue jusqu'à z = 225, puis LE REDAN : deux gradins (−8 à z = 225, −5 à z = 229)
//   en roche plus sombre, dont les faces NORD ne voient jamais le soleil : c'est la paroi du fond, dans
//   l'ombre, derrière les carriers (S05) et derrière le pousseur (S06) ; au-dessus, le ciel (un tiers du cadre).
// Ce composant ajoute : notre bloc (cube clair, faces est et nord dégagées, saignée de 0,3 au sud, deux
// encoches de levier dessous côté est) qui se décolle d'un cran ; son voisin entaillé ; le second bloc
// (face nord dégagée, saignée sud creusée à mi-hauteur) ; les éclats frais au pied des saignées.
//
// Notre bloc est par défaut le <BlocPierre notreBloc /> des objets (le même bloc crème qu'en S06 et S07). Pour le
// décoller avec de vrais ouvriers : cote="nord" et REPERES_CARRIERE.leviersNord (cales et rainures déjà dans le décor).
//
// Lumière : LOOK_CARRIERE (ci-dessous). Caméra tournée vers le SUD-OUEST : les faces est sont au soleil, les
// faces nord à l'ombre, chaque cube a les deux. Les ombres du redan s'arrêtent à z ≈ 217 sur le fond : les
// postes de taille et le bloc de S06 sont au soleil. Avec DESERT_AUBE ou DESERT_SOIR (soleil à 12-14°),
// le fond de la fosse est presque entièrement dans l'ombre des parois.

/**
 * Look des plans rapprochés dans la fosse (S05, S06) : DESERT_JOUR (même soleil au sud-est, 25°) avec moins de
 * lumière d'ambiance et un ciel d'ambiance réchauffé. Au fond d'un trou, les faces à l'ombre reçoivent moins de
 * ciel : elles foncent franchement (contraste paroi à l'ombre / sol au soleil) et le sol à l'ombre ne vire plus
 * au bleu (il se lisait comme une flaque). Pour le départ de S07, rester sur un look DESERT_* du kit.
 */
export const LOOK_CARRIERE: Look = { ...DESERT_JOUR, hemiIntensity: 0.26, skyLight: '#dccfb8' };

export type PropsCarriere = {
  /** notre bloc se décolle d'un cran : 0 = en place, 1 = soulevé (8°, une fente sombre s'ouvre dessous) */
  decolle?: number;
  /**
   * Côté qui se soulève : 'est' (défaut : la face au soleil, au-dessus des encoches), 'ouest' (côté plate-forme) ou
   * 'nord' (CONSEILLÉ avec de vrais ouvriers : les leviers de `REPERES_CARRIERE.leviersNord` sont posés au sol sur
   * la banquette, exactement à la géométrie de l'action « levier » de l'ouvrier, et se voient de profil).
   */
  cote?: CoteDecolle;
  /**
   * Notre bloc : true (défaut) = <BlocPierre notreBloc /> (le même bloc crème que dans les autres plans : raccord
   * parfait avec S06 et S07) ; false = rien (le chapitre le dessine lui-même) ; ou un élément React rendu à sa
   * place, dans un repère dont l'ORIGINE est le centre de la BASE du bloc (y = 0 dessous, cube de −0,5 à 0,5 en x et z).
   */
  notreBloc?: boolean | React.ReactNode;
  /** éclats et gravats fixes au pied des saignées (défaut true) */
  eclats?: boolean;
  /** les deux cales de pierre (points d'appui des leviers) posées au nord de notre bloc (défaut true) */
  cales?: boolean;
};
export type CoteDecolle = 'est' | 'ouest' | 'nord';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const NB = NOTRE_BLOC, SB = SECOND_BLOC;
/** Angle du décollement complet (degrés). */
const ANGLE_DECOLLE = 8;

/**
 * Pose de notre bloc pour un décollement donné : centre de la base, centre du cube, inclinaison en degrés
 * (`rotZ` pour 'est' et 'ouest', `rotX` pour 'nord' ; l'autre vaut 0) et arête qui sert de charnière (`pivot`).
 */
export function poseNotreBloc(decolle = 0, cote: CoteDecolle = 'est'): { base: V3; centre: V3; rotZ: number; rotX: number; pivot: V3 } {
  const e = clamp(decolle, 0, 1.3); // un léger dépassement (rebond) est permis
  if (cote === 'nord') {
    // le bord NORD se soulève : charnière sur l'arête basse SUD (la saignée de 0,3 laisse la place au basculement)
    const a = (ANGLE_DECOLLE * e * Math.PI) / 180;
    const pivot: V3 = [NB.i + 0.5, NB.y + 0.02 * e, NB.k + 1];
    const tourne = (y: number, z: number): [number, number] => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    const [by, bz] = tourne(0, -0.5);
    const [cy, cz] = tourne(0.5, -0.5);
    return { base: [pivot[0], pivot[1] + by, pivot[2] + bz], centre: [pivot[0], pivot[1] + cy, pivot[2] + cz], rotZ: 0, rotX: ANGLE_DECOLLE * e, pivot };
  }
  const s = cote === 'est' ? 1 : -1; // est : pivot sur l'arête basse OUEST, rotation positive
  const a = (s * ANGLE_DECOLLE * e * Math.PI) / 180;
  const pivot: V3 = [NB.i + 0.5 - s * 0.5, NB.y + 0.02 * e, NB.k + 0.5];
  const tourne = (x: number, y: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const [bx, by] = tourne(s * 0.5, 0);
  const [cx, cy] = tourne(s * 0.5, 0.5);
  return { base: [pivot[0] + bx, pivot[1] + by, pivot[2]], centre: [pivot[0] + cx, pivot[1] + cy, pivot[2]], rotZ: s * ANGLE_DECOLLE * e, rotX: 0, pivot };
}

// ——— Leviers du côté nord : à la géométrie de l'action « levier » de l'ouvrier (persos/Humain) ———
// L'ouvrier est debout sur la banquette (y = −10), face au sud ; sa poutre repose sur une CALE de pierre haute de
// LEVIER_APPUI[1], à LEVIER_APPUI[2] devant ses pieds ; le bec (LEVIER.bec) plonge dans une rainure au pied du bloc.
/** x des deux leviers (le premier, côté tranchée, est celui du carrier détaillé ; le second celui du compagnon). */
const X_LEVIERS = [NB.i + 0.72, NB.i + 0.27];
/** z du point d'appui : le bec, incliné de 30° au repos, arrive juste sous l'arête nord du bloc. */
const Z_APPUI = NB.k - (LEVIER.bec * Math.cos(Math.PI / 6) - 0.03);
/** Lacets des deux leveurs : le second est tourné de 14° vers l'est pour ne pas chevaucher le premier. */
const LACETS_LEVIERS = [0, 14];
const leviersNord = X_LEVIERS.map((x, n) => {
  const lacet = LACETS_LEVIERS[n], a = (lacet * Math.PI) / 180;
  const appui: V3 = [x, NB.y + LEVIER_APPUI[1], Z_APPUI];
  return {
    /** point d'appui de la poutre (dessus de la cale) */
    appui,
    /** où poser l'ouvrier : <Humain action="levier" at={pieds} yaw={lacet} /> */
    pieds: [x - Math.sin(a) * LEVIER_APPUI[2], NB.y, Z_APPUI - Math.cos(a) * LEVIER_APPUI[2]] as V3,
    lacet,
    /** bout du bec, sous l'arête nord du bloc (origine de la poussière au décollement) */
    bec: [x + Math.sin(a) * 0.28, NB.y, NB.k + 0.03] as V3,
  };
});

/** Dalle [x0, x1] × [z0, z1] de y0 à y1, privée de rectangles [x0, z0, x1, z1] : découpée en pavés le long des bords des vides. */
function dalleEvidee(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, vides: [number, number, number, number][], extra: Partial<Pave>): Pave[] {
  const coupes = (a: number, b: number, vs: number[]) => [...new Set([a, b, ...vs.filter((v) => v > a && v < b)])].sort((p, q) => p - q);
  const xs = coupes(x0, x1, vides.flatMap((v) => [v[0], v[2]]));
  const zs = coupes(z0, z1, vides.flatMap((v) => [v[1], v[3]]));
  const out: Pave[] = [];
  for (let a = 0; a + 1 < xs.length; a++)
    for (let b = 0; b + 1 < zs.length; b++) {
      const cx = (xs[a] + xs[a + 1]) / 2, cz = (zs[b] + zs[b + 1]) / 2;
      if (vides.some((v) => cx > v[0] && cx < v[2] && cz > v[1] && cz < v[3])) continue;
      out.push({ min: [xs[a], y0, zs[b]], max: [xs[a + 1], y1, zs[b + 1]], tuile: { dessus: 'roche', cote: 'rocheStrate' }, ...extra });
    }
  return out;
}

/** Pavés fixes du poste de taille. */
function pavesFixes(eclats: boolean, cales: boolean): Pave[] {
  const out: Pave[] = [];
  const ROCHE = { dessus: 'roche', cote: 'rocheStrate' } as const;
  const roche = (i: number, y: number, k: number) => teinteMonde(i, y, k, B.roche);
  const pierre = (i: number, y: number, k: number) => teinteMonde(i, y, k, B.calcaire);
  // ——— sous notre bloc : la cellule du front (roche en place), avec deux encoches de levier ouvertes vers l'est et
  //     les deux rainures des leviers nord ; au nord, la case de banquette où ces rainures commencent ———
  {
    const t = roche(NB.i, NB.y - 1, NB.k);
    const x0 = NB.i, x1 = NB.i + 1, z0 = NB.k, y0 = NB.y - 1, yE = NB.y - 0.22, y1 = NB.y;
    const xE = x1 - 0.45; // fond des encoches est
    const rainures: [number, number, number, number][] = X_LEVIERS.map((x) => [x - 0.13, z0 - 0.2, x + 0.13, z0 + 0.3]);
    const encoches: [number, number, number, number][] = [[xE, z0 + 0.14, x1 + 1, z0 + 0.38], [xE, z0 + 0.62, x1 + 1, z0 + 0.86]];
    out.push({ min: [x0, y0, z0], max: [x1, yE, z0 + 1], tuile: ROCHE, teinte: t, sans: ['bas'], pied: 1 });
    out.push(...dalleEvidee(x0, x1, z0, z0 + 1, yE, y1, [...encoches, ...rainures], { teinte: t, pied: 1, sans: ['bas'] }));
    // la case de banquette au nord (dessus à −10, comme ses voisines)
    const tn = roche(NB.i, NB.y - 1, NB.k - 1);
    out.push({ min: [x0, y0, z0 - 1], max: [x1, yE, z0], tuile: ROCHE, teinte: tn, sans: ['bas'], pied: 1 });
    out.push(...dalleEvidee(x0, x1, z0 - 1, z0, yE, y1, rainures, { teinte: tn, pied: 1, sans: ['bas'] }));
    // les cales : deux pierres plates qui servent de point d'appui aux leviers
    if (cales)
      for (const l of leviersNord)
        out.push({ min: [l.appui[0] - 0.17, NB.y, l.appui[2] - 0.1], max: [l.appui[0] + 0.17, l.appui[1], l.appui[2] + 0.08], tuile: 'calcaire', teinte: 0.92, pied: 0.75, sans: ['bas'] });
  }
  // ——— rangée du haut : le voisin sud, entaillé par la saignée (0,3) ———
  out.push({ min: [NB.i, NB.y, NB.k + 1.3], max: [NB.i + 1, NB.y + 1, NB.k + 2], tuile: 'calcaire', teinte: pierre(NB.i, NB.y, NB.k + 1), sans: ['bas'] });
  // ——— rangée du bas : le second bloc (face nord déjà dégagée) et son voisin sud ———
  out.push({ min: [SB.i, SB.y, SB.k], max: [SB.i + 1, SB.y + 1, SB.k + 1], tuile: 'calcaireB', teinte: pierre(SB.i, SB.y, SB.k) * 1.03, sans: ['bas'] });
  // saignée sud en cours : 0,3 de large, creusée à mi-hauteur seulement (le fond de la fente est de la roche)
  out.push({ min: [SB.i, SB.y, SB.k + 1.3], max: [SB.i + 1, SB.y + 1, SB.k + 2], tuile: 'calcaire', teinte: pierre(SB.i, SB.y, SB.k + 1), sans: ['bas'] });
  out.push({ min: [SB.i, SB.y, SB.k + 1], max: [SB.i + 1, SB.y + 0.5, SB.k + 1.3], tuile: ROCHE, teinte: roche(SB.i, SB.y, SB.k + 1) * 0.9, sans: ['bas', 'nord', 'sud'], pied: 1 });
  if (!eclats) return out;
  // ——— éclats frais (clairs) et gravats ———
  const semer = (n: number, x0: number, x1: number, z0: number, z1: number, y: number, graine: number, gros = 0, interdit?: (x: number, z: number) => boolean) => {
    for (let j = 0; j < n; j++) {
      const x = x0 + hash2(j, graine, 1) * (x1 - x0), z = z0 + hash2(j, graine, 2) * (z1 - z0);
      if (interdit?.(x, z)) continue;
      const g = j < gros;
      const l = g ? 0.3 + 0.22 * hash2(j, graine, 3) : 0.1 + 0.16 * hash2(j, graine, 3);
      const p = g ? 0.3 + 0.2 * hash2(j, graine, 4) : 0.1 + 0.14 * hash2(j, graine, 4);
      const h = g ? 0.22 + 0.2 * hash2(j, graine, 5) : 0.06 + 0.1 * hash2(j, graine, 5);
      out.push({
        min: [x, y, z], max: [x + l, y + h, z + p],
        tuile: g ? ROCHE : hash2(j, graine, 6) < 0.3 ? 'calcaireMoyen' : 'calcaireClair',
        teinte: g ? 0.96 + 0.1 * hash2(j, graine, 7) : 0.98 + 0.08 * hash2(j, graine, 7), pied: 0.7, sans: ['bas'],
      });
    }
  };
  // plate-forme du haut (derrière notre bloc) et place de ses voisins déjà enlevés
  semer(8, NB.i - 1.9, NB.i - 0.15, NB.k - 1.8, NB.k + 0.9, NB.y, 11);
  // (au nord du bloc : la place des leveurs ; rien de gros, rien sur les cales ni sur les rainures)
  semer(9, NB.i + 0.05, NB.i + 0.8, NB.k - 2.9, NB.k - 0.75, NB.y, 12);
  // tranchée de travail : pied de la saignée sud de notre bloc, pied du second bloc
  semer(8, NB.i + 1.05, NB.i + 1.9, NB.k + 0.7, NB.k + 1.9, FOSSE.fond, 13, 1);
  semer(8, SB.i - 1.9, SB.i - 0.1, SB.k - 1.8, SB.k + 0.8, FOSSE.fond, 14);
  semer(6, SB.i + 0.05, SB.i + 0.95, SB.k - 1.9, SB.k - 0.1, FOSSE.fond, 16, 1);
  // fond de la fosse devant la rangée du bas (la place du bloc de S06 et de son pousseur reste nette)
  const placeS06 = (x: number, z: number) => x > SB.i + 1.4 && z > SB.k - 1.6 && z < SB.k + 0.6;
  semer(20, SB.i + 1.05, SB.i + 4.6, SB.k - 2.4, SB.k + 4.5, FOSSE.fond, 15, 3, placeS06);
  // bas de la rampe (départ de S07) : le sol entre la piste et la caméra, jonché d'éclats et de gravats qui portent
  // chacun une petite ombre (sans eux, le tiers bas du cadre est du rocher nu)
  semer(46, PISTE.i1 + 1.3, PISTE.i1 + 9.5, RAMPE.zBas + 1.5, RAMPE.zBas + 10.5, FOSSE.fond, 17, 7);
  semer(14, PISTE.i0 - 6, PISTE.i0 - 0.6, RAMPE.zBas + 1, RAMPE.zBas + 8, FOSSE.fond, 18, 2);
  return out;
}

export const Carriere: React.FC<PropsCarriere> = ({ decolle = 0, cote = 'est', notreBloc = true, eclats = true, cales = true }) => {
  const mat = worldMaterials().solid;
  const fixes = useMemo(() => geometriePaves(pavesFixes(eclats, cales)), [eclats, cales]);
  const pose = poseNotreBloc(decolle, cote);
  // du pivot (une arête basse) au centre de la base
  const versBase: V3 = cote === 'nord' ? [0, 0, -0.5] : [cote === 'est' ? 0.5 : -0.5, 0, 0];
  return (
    <group>
      <mesh geometry={fixes} material={mat} castShadow receiveShadow />
      {notreBloc === false ? null : (
        <group position={pose.pivot} rotation={[(pose.rotX * Math.PI) / 180, 0, (pose.rotZ * Math.PI) / 180]}>
          <group position={versBase}>{notreBloc === true ? <BlocPierre notreBloc ombreContact={false} /> : notreBloc}</group>
        </group>
      )}
    </group>
  );
};

/**
 * Convertit un point du MONDE dans le repère d'un personnage posé en `at` avec le lacet donné (degrés, 0 = +Z) :
 * c'est ce qu'attend la prop `cible` des actions « taille » et « pic » de l'ouvrier.
 */
export function versLocal(point: V3, at: V3, lacet: number): V3 {
  const a = (lacet * Math.PI) / 180;
  const dx = point[0] - at[0], dz = point[2] - at[2];
  return [dx * Math.cos(a) - dz * Math.sin(a), point[1] - at[1], dx * Math.sin(a) + dz * Math.cos(a)];
}

// ——— Repères (coordonnées monde ; lacet en degrés : 0 = regarde +Z/sud, 90 = +X/est, 180 = nord, −90 = ouest) ———
const nbBase: V3 = [NB.i + 0.5, NB.y, NB.k + 0.5];
const sbBase: V3 = [SB.i + 0.5, SB.y, SB.k + 0.5];
/** Emplacement du bloc au sol pour le gag de S06 (centre de sa base, sur le fond de la fosse, au soleil). */
const BLOC_SOL: V3 = [SB.i + 3.5, FOSSE.fond, SB.k - 0.5];

/**
 * Un carrier placé pour que son outil tombe pile sur `outil` (point du monde) : l'action de l'ouvrier vise `cible`
 * (dans SON repère, convention de la prop `cible` : écrite pour cote = −1), l'outil levé du côté `cote` = +1 (sa
 * gauche, ici le côté de la caméra).
 */
function carrier(outil: V3, lacet: number, cible: V3) {
  const a = (lacet * Math.PI) / 180;
  // repère du personnage : avant = (sin a, cos a), gauche (+X local) = (cos a, −sin a) ; avec cote = +1, x est retourné
  const lx = -cible[0], lz = cible[2];
  const at: V3 = [outil[0] - (lx * Math.cos(a) + lz * Math.sin(a)), outil[1] - cible[1], outil[2] - (-lx * Math.sin(a) + lz * Math.cos(a))];
  return { at, lacet, outil, cible, cote: 1 as const };
}

export const REPERES_CARRIERE = {
  /** altitudes : fond de la fosse / tranchée, banquette du haut (plate-forme), dessus de notre bloc */
  niveaux: { fond: FOSSE.fond, plateforme: NB.y, dessusNotreBloc: NB.y + 1, dessusRangeeBas: SB.y + 1 },
  notreBloc: {
    taille: 1,
    /** en place (decolle = 0) : centre de la base et centre du cube */
    avant: { base: nbBase, centre: [nbBase[0], nbBase[1] + 0.5, nbBase[2]] as V3 },
    /** décollé (decolle = 1, côté est) */
    apres: poseNotreBloc(1, 'est'),
    /** pose pour n'importe quel décollement (pour accrocher le viseur) */
    pose: poseNotreBloc,
    /** faces libres : est (au soleil), nord (à l'ombre), dessus ; à l'ouest la plate-forme ; au sud la saignée */
    facesLibres: ['est', 'nord', 'haut'] as const,
  },
  secondBloc: { taille: 1, base: sbBase, centre: [sbBase[0], sbBase[1] + 0.5, sbBase[2]] as V3 },
  /**
   * Les deux carriers. Ils sont DERRIÈRE leur bloc, face à l'est, donc face au soleil et de trois quarts face à la
   * caméra. Chacun donne tout ce qu'attend l'ouvrier : <Humain action="taille" (ou "pic") tenue="ouvrier" at={c.at}
   * yaw={c.lacet} cible={c.cible} cote={c.cote} /> : l'outil tombe alors pile sur `outil` (point du monde, origine des éclats).
   */
  carriers: {
    /** niveau du haut : debout sur la plate-forme, au sud-ouest de notre bloc ; il creuse la saignée sud au ciseau, par le dessus */
    haut: carrier([NB.i + 0.1, NB.y + 1, NB.k + 1.15], 75, [TAILLE_CIBLE[0], 1, TAILLE_CIBLE[2]]),
    /** niveau du bas : debout dans la tranchée, au sud-ouest du second bloc ; il entaille la saignée sud (à mi-profondeur) au pic */
    bas: carrier([SB.i + 0.3, SB.y + 0.5, SB.k + 1.15], 75, [PIC_CIBLE[0], 0.5, PIC_CIBLE[2]]),
    /** compagnon (silhouette) : sur la plate-forme, au nord-ouest de notre bloc */
    compagnon: { at: [NB.i - 0.8, NB.y, NB.k - 0.9] as V3, lacet: 100 },
  },
  /** Saignées : centre de l'ouverture en haut (d'où partent les éclats), axe de la fente, profondeur déjà creusée. */
  saignees: [
    { nom: 'notre bloc, sud', at: [NB.i + 0.5, NB.y + 1, NB.k + 1.15] as V3, axe: 'x' as const, largeur: 0.3, profondeur: 1 },
    { nom: 'second bloc, sud (en cours)', at: [SB.i + 0.5, SB.y + 1, SB.k + 1.15] as V3, axe: 'x' as const, largeur: 0.3, profondeur: 0.5 },
  ],
  /**
   * Leviers du côté EST (cote="est") : `encoche` = bout du levier sous notre bloc, `poignee` = où pèse l'ouvrier,
   * `pieds` = où il se tient (debout SUR la rangée du bas, y = −11), lacet conseillé. ATTENTION : cette géométrie
   * (poutre longue de 2,6, tenue à hauteur de poitrine par-dessus la tranchée) n'est PAS celle de l'action « levier » de
   * l'ouvrier : elle ne sert qu'à un levier dessiné à la main. Avec de vrais ouvriers, prendre `leviersNord`.
   */
  leviers: [
    { encoche: [NB.i + 0.72, NB.y - 0.1, NB.k + 0.26] as V3, poignee: [SB.i + 0.3, NB.y + 0.35, NB.k + 0.26] as V3, pieds: [SB.i + 0.5, SB.y + 1, NB.k + 0.75] as V3, lacet: -110 },
    { encoche: [NB.i + 0.72, NB.y - 0.1, NB.k + 0.74] as V3, poignee: [SB.i + 0.3, NB.y + 0.35, NB.k + 0.74] as V3, pieds: [SB.i + 0.5, SB.y + 1, NB.k + 1.65] as V3, lacet: -110 },
  ],
  /**
   * Leviers du côté NORD (cote="nord"), à la géométrie de l'action « levier » de l'ouvrier : pour chacun,
   * <Humain action="levier" tenue="ouvrier" at={pieds} yaw={lacet} /> pose la poutre sur sa cale (`appui`) et glisse
   * le bec dans la rainure au pied du bloc (`bec`). Le premier (côté tranchée, au premier plan) est le carrier
   * détaillé ; le second, 0,8 plus à l'ouest, le compagnon. Piloter `decolle` avec leveeLevier(f, instants).
   */
  leviersNord,
  /** variante cote="ouest" : points d'appui des leviers sous l'arête basse ouest de notre bloc (depuis la plate-forme) */
  appuisOuest: [[NB.i, NB.y, NB.k + 0.26], [NB.i, NB.y, NB.k + 0.74]] as V3[],
  /** S06 : le bloc posé sur le fond de la fosse, et l'ouvrier qui le pousse vers l'est (vers la rampe), face au soleil */
  blocSol: {
    base: BLOC_SOL,
    centre: [BLOC_SOL[0], BLOC_SOL[1] + 0.5, BLOC_SOL[2]] as V3,
    /** pieds de l'ouvrier au départ (à l'ouest du bloc), lacet, sens de la poussée */
    pousseur: { at: [BLOC_SOL[0] - 0.5 - POUSSE.faceZ, FOSSE.fond, BLOC_SOL[2]] as V3, lacet: 90, sens: [1, 0, 0] as V3 },
  },
  /** S07 : le traîneau chargé au bas de la piste (point au sol sous le plateau du traîneau), cap vers la pyramide */
  departTraineau: { at: [PISTE.axe, FOSSE.fond, RAMPE.zBas + 3] as V3, lacet: 180 },
  /** ombres du Stage pour les plans de carrière : assez large pour que les redans et l'éperon portent leur ombre */
  ombres: { shadowSize: 60 },
  /** Caméras conseillées (vérifiées dans PyramideTestPlateau, avec LOOK_CARRIERE). */
  cameras: {
    /** S05, plan moyen : les deux niveaux, le second bloc en bas à gauche, notre bloc en haut à droite, ciel en haut */
    s05Large: { pos: [-127.2, -9.5, 207.6], target: [-135.4, -9.2, 215.2], fov: 44 } as Cam,
    /** S05, niveau du bas : le carrier du bas et le second bloc */
    s05Bas: { pos: [-129.6, -10.3, 211.9], target: [-134.2, -11.0, 215.0], fov: 36, bokeh: 1.2 } as Cam,
    /** S05, niveau du haut : le carrier du haut et notre bloc (la caméra est montée) */
    s05Haut: { pos: [-131.4, -8.1, 211.0], target: [-136.8, -9.0, 215.9], fov: 32, bokeh: 1.5 } as Cam,
    /** S05, gros plan : notre bloc se décolle (la fente s'ouvre sur les encoches) */
    s05Bloc: { pos: [-132.3, -9.55, 211.7], target: [-136.4, -9.6, 215.45], fov: 30, bokeh: 2 } as Cam,
    /** S05, « bois » : notre bloc de profil, les deux leviers et leurs hommes au nord (à droite), la fente qui s'ouvre (cote="nord") */
    s05Levier: { pos: [-130.0, -9.3, 213.9], target: [-136.4, -9.55, 214.4], fov: 42, bokeh: 1.2 } as Cam,
    /** S06 : au ras du sol, le bloc au centre, le front de taille flou et le ciel derrière */
    s06: { pos: [-123.6, -11.35, 204.1], target: [-131.0, -10.55, 213.6], fov: 34, bokeh: 3 } as Cam,
    /** S07, départ : le traîneau au bas de la piste (identique à REPERES_PLATEAU.cameras.s07Fond) */
    s07Depart: { pos: [-33.5, -9.3, 248.5], target: [-45.8, -10.3, 237.2], fov: 52 } as Cam,
  },
};
