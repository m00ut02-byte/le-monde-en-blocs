import React from 'react';
import { E, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { Humain, BANC, BASCULE_CLES, ENFANT, LEVE_DEUX_ECART, placeEnfant, placeMainEpaule } from '../../persos/Humain';
import type { ActionHumain, ExprHumain, HumainProps, TenueChaloupe } from '../../persos/Humain';
import { PLACES_VIDEES } from '../decors/index';
import type { Place } from '../decors/index';
import { demiLargeur, GABARIT_CHALOUPE, hautPlatBord } from '../decors/chaloupe/coque';

// La foule de la chaloupe (vidéo 11) : 41 personnages (+ les enfants serrés par leur mère), dans le REPÈRE DE LA
// CHALOUPE (à poser comme enfant de <Chaloupe>). Tenue fixe par indice (0 le second, 1 Holmes, 2 Frank, 3-4 ses sœurs,
// 5-6 marins, les places de PLACES_VIDEES toujours des hommes), chacun décalé d'un temps (roulis en vague de la poupe à
// la proue, clignements, regards, frissons, buée propres à chacun). Textures et matériaux partagés (cache par tenue et
// par expression) : seules les poses changent d'une image à l'autre.

export type ActionFoule =
  | 'assis' | 'grelotte' | 'ecope' | 'ecopeChapeau' | 'serreEnfant' | 'detourne' | 'cache' | 'supplie' | 'basculer'
  | 'leve' | 'leveDeux' | 'agiteChapeau' | 'lanterne' | 'rame' | 'teteBasse' | 'mainEpaule' | 'designe';
/** Consigne d'une place : un nom d'action, ou l'action et ses réglages. */
export type ConsignePlace =
  | ActionFoule
  | {
      action: ActionFoule;
      /** image (de l'horloge `f`) où l'action commence (défaut 0 : f local = f − de) */
      de?: number;
      cles?: Record<string, number>;
      cote?: 1 | -1;
      cible?: V3;
      expr?: ExprHumain;
      regard?: [number, number];
      tourne?: number;
      humeur?: number;
      balaye?: number;
      parle?: boolean;
      /** 'mainEpaule' : indice de la place poussée (il se place devant elle) ; 'leveDeux' : indice de la partenaire */
      vers?: number;
    };

const ACTIONS: Record<ActionFoule, ActionHumain> = {
  assis: 'assisRoulis',
  grelotte: 'grelotteAssis',
  ecope: 'ecopeMains',
  ecopeChapeau: 'ecopeChapeau',
  serreEnfant: 'serreEnfant',
  detourne: 'detourne',
  cache: 'detourne',
  supplie: 'supplie',
  basculer: 'basculeBord',
  leve: 'seLeve',
  leveDeux: 'leveDeux',
  agiteChapeau: 'agiteChapeau',
  lanterne: 'leveLanterne',
  rame: 'rame',
  teteBasse: 'teteBasse',
  mainEpaule: 'mainEpaule',
  designe: 'designe',
};

type Habit = { tenue: TenueChaloupe | 'enfant'; variante?: string; taille: number };
const NB = 41;
/** Habit fixe de chaque place (indice du contrat). `hommes` : places toujours habillées en hommes (défaut PLACES_VIDEES). */
export function habitsFoule(hommes: number[] = PLACES_VIDEES): Habit[] {
  const h: Habit[] = [
    { tenue: 'second', taille: 1.02 },
    { tenue: 'holmes', taille: 1.06 },
    { tenue: 'frank', taille: 0.98 },
    { tenue: 'soeur', variante: '0', taille: 0.94 },
    { tenue: 'soeur', variante: '1', taille: 0.93 },
    { tenue: 'marin1841', variante: '0', taille: 1.0 },
    { tenue: 'marin1841', variante: '1', taille: 1.0 },
  ];
  let k = 0;
  for (let i = 7; i < NB; i++) {
    const t = 0.97 + 0.06 * ((i * 37) % 10) / 10;
    if (hommes.includes(i)) {
      h.push({ tenue: 'emigrant', variante: String(i % 3), taille: t });
      continue;
    }
    // les autres : une femme sur deux, deux marins de plus (9 marins en tout à bord en 1841, on en montre 5)
    if (k === 3 || k === 12) h.push({ tenue: 'marin1841', variante: String(k % 2), taille: t });
    else if (k % 2 === 0) h.push({ tenue: 'emigrante', variante: String((k / 2) % 2), taille: t - 0.04 });
    else h.push({ tenue: 'emigrant', variante: String((i + 1) % 3), taille: t });
    k++;
  }
  return h;
}
const yawDeg = (q: Place) => (q.yaw * 180) / Math.PI;
const rotY = (v: V3, deg: number): V3 => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};
/** Mères qui serrent un enfant (défaut) : des femmes assises dont la place de l'enfant ne gêne personne. */
export function meresFoule(places: Place[], habits: Habit[], max = 3): number[] {
  const out: number[] = [];
  places.forEach((q, i) => {
    if (out.length >= max || habits[i]?.tenue !== 'emigrante' || q.pose !== 'assis') return;
    const e = placeEnfant({ at: [q.x, q.y, q.z], yaw: yawDeg(q) }).at;
    const libre = places.every((o, j) => j === i || Math.hypot(o.x - e[0], o.z - e[2]) > 0.5);
    if (libre) out.push(i);
  });
  return out;
}
const ss = (a: number, b: number, f: number) => E.inOut(Math.max(0, Math.min(1, (f - a) / (b - a))));

export type PropsFoule = {
  places: Place[];
  /** image (horloge du plan ou globale : tout est fonction de f) */
  f: number;
  /** places vidées (personne n'y est dessiné) */
  vides?: number[];
  /** consigne par place (indice → action) ; absent : assis qui suit le roulis (accroupi ou debout selon la place), les mères serrent leur enfant */
  action?: Partial<Record<number, ConsignePlace>>;
  /** humeur générale 0 (froid, résigné) … 1 (terreur) ; défaut 0,4 */
  humeur?: number;
  /** amplitude du roulis compensé (degrés, défaut 4 ; 0 = immobiles, ex. mer calme de l'aube : 1,5) */
  roulis?: number;
  /** places à ne pas dessiner ici (dessinées à part par le chapitre, ex. Holmes en gros plan) */
  masque?: number[];
  /** mères (indices) qui serrent un enfant ; false = aucun enfant ; défaut meresFoule() */
  enfants?: number[] | false;
  /** places toujours habillées en hommes (défaut PLACES_VIDEES) */
  hommes?: number[];
  /** buée, frissons, gouttes : false pour les couper (vue très large) */
  effets?: boolean;
};

/** La foule serrée de la chaloupe (repère de la chaloupe). */
export const FouleChaloupe: React.FC<PropsFoule> = ({ places, f, vides = [], action = {}, humeur = 0.4, roulis, masque = [], enfants, hommes, effets }) => {
  const habits = React.useMemo(() => habitsFoule(hommes), [hommes]);
  const meres = React.useMemo(() => (enfants === false ? [] : enfants ?? meresFoule(places, habits)), [enfants, places, habits]);
  const items: React.ReactNode[] = [];
  places.forEach((q, i) => {
    if (vides.includes(i) || masque.includes(i)) return;
    const h = habits[i] ?? { tenue: 'emigrant' as const, taille: 1 };
    const c0 = action[i] ?? (meres.includes(i) ? 'serreEnfant' : 'assis');
    const c = typeof c0 === 'string' ? { action: c0 } : c0;
    const consigne = action[i] !== undefined;
    const graine = `fc${i}`;
    const posture: HumainProps['posture'] = q.pose === 'accroupi' ? 'accroupi' : q.pose === 'debout' ? 'debout' : 'assis';
    let at: V3 = [q.x, q.y < 0.2 && q.pose === 'assis' ? q.y + BANC.y : q.y, q.z];
    let yaw = yawDeg(q);
    const lf = f - (c.de ?? 0);
    // décalé d'un temps : vague de la poupe vers la proue + un peu de hasard (seulement sans consigne minutée)
    const retard = consigne ? 0 : Math.round(((q.x + 4.5) / 9) * 10 + 4 * (noise(graine + 'rt', 0.5) + 1));
    let cote = c.cote;
    let cible = c.cible;
    let humeurP = c.humeur ?? humeur;
    if (c.action === 'cache') humeurP = Math.max(0.6, c.humeur ?? 1);
    if (c.action === 'detourne') humeurP = Math.min(0.45, c.humeur ?? 0.3);
    if (c.action === 'basculer') {
      // il se tourne dos au plat-bord le plus proche avant d'être poussé ; l'arête du plat-bord est derrière lui
      const versExt = q.z >= 0 ? 1 : -1;
      const yawDos = versExt > 0 ? 180 : 0;
      const pousse = c.cles?.pousse ?? BASCULE_CLES.pousse;
      let d = yawDos - yaw;
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      yaw += d * ss(pousse - 34, pousse - 18, lf);
      const bord = demiLargeur(GABARIT_CHALOUPE, q.x, GABARIT_CHALOUPE.H) - 0.05;
      cible = cible ?? [0, hautPlatBord(GABARIT_CHALOUPE, q.x) - at[1], -(bord - Math.abs(q.z))];
    }
    if (c.action === 'mainEpaule' && c.vers !== undefined && places[c.vers]) {
      const v = places[c.vers];
      const ca = action[c.vers];
      const vc = typeof ca === 'object' ? ca : undefined;
      // la victime est tournée dos au bord au moment où il pose la main
      const vyaw = v.z >= 0 ? 180 : 0;
      const pl = placeMainEpaule({ at: [v.x, v.y, v.z], yaw: vc?.action === 'basculer' ? vyaw : yawDeg(v) }, { cote: cote ?? -1 });
      at = pl.at;
      yaw = pl.yaw;
      cible = cible ?? pl.cible;
    }
    if (c.action === 'leveDeux' && c.vers !== undefined && places[c.vers]) {
      const v = places[c.vers];
      const loc = rotY([v.x - q.x, 0, v.z - q.z], -yaw);
      cote = cote ?? (loc[0] >= 0 ? 1 : -1);
      cible = cible ?? [Math.hypot(loc[0], loc[2]) || LEVE_DEUX_ECART, 0, 0];
    }
    // après la bascule : plus personne à cette place
    if (c.action === 'basculer' && lf >= (c.cles?.sorti ?? BASCULE_CLES.sorti)) return;
    items.push(
      <Humain
        key={i}
        f={Math.max(0, lf)}
        tenue={h.tenue}
        variante={h.variante}
        taille={h.taille}
        action={ACTIONS[c.action]}
        posture={c.action === 'lanterne' && posture === 'assis' ? 'assis' : posture}
        at={at}
        yaw={yaw}
        graine={graine}
        retard={retard}
        roulis={roulis}
        humeur={humeurP}
        cles={c.cles}
        cote={cote}
        cible={cible}
        tourne={c.tourne ?? (c.action === 'basculer' ? 35 : undefined)}
        balaye={c.balaye}
        expr={c.expr}
        regard={c.regard}
        parle={c.parle}
        effets={effets}
      />,
    );
    if (meres.includes(i) && c.action === 'serreEnfant') {
      const e = placeEnfant({ at, yaw });
      items.push(<Humain key={`e${i}`} f={Math.max(0, lf)} tenue="enfant" taille={ENFANT.taille} action="blotti" at={e.at} yaw={e.yaw} graine={`enf${i}`} retard={retard} roulis={roulis} humeur={humeurP} effets={effets} />);
    }
  });
  return <>{items}</>;
};
