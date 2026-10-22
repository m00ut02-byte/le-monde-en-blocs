import * as THREE from 'three';
import { random } from 'remotion';
import type { V3 } from '../../../kit/camera';
import { wobble } from '../../../../anim/motion';
import { avanceCorde, CORDE, CORDE_DEGAGE, DEGAGE_VITESSE, deplacementHumain, LEVIER_APPUI, MAINS_HANCHES_CLES, poseSequence, TIRE_ELAN, TIRE_PAS, TIRE_PERIODE, TIRE_PREMIER } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { _ouvrier } from '../../../persos/humain/ouvrier';
import { ARRIERE_PLATEAU, AVANT_PLATEAU, DEMI_LARGEUR_PLATEAU, HAUTEUR_TRAINEAU, instantsPose, poseBloc, reperesTraineau } from '../index';
import type { InstantsPose, OptionsPose, PoseBloc, VarianteBloc } from '../index';
import { visageSilhouette } from './SilhouetteHaleur';

// LE CONVOI : le plan (qui est où, quand) et les repères. Tout est une fonction PURE du numéro d'image.
//
// Repère du convoi (« local ») : origine = position du traîneau avant le premier à-coup (point AU SOL sous le
// centre du plateau), +Z = sens de la marche le long du segment (pente comprise), +X = la GAUCHE de l'équipe,
// +Y = perpendiculaire à la piste. Tout le convoi est dessiné dans ce repère, puis posé dans le monde par une
// seule rotation (cap, pente) : une pente n'est qu'un repère incliné. Les hommes y sont redressés à la verticale.

/** Un haleur : file ('G' = à gauche de l'équipe qui avance, 'D' = à droite) et rang (0 = tête de file, loin du traîneau). */
export type IdHaleur = `G${number}` | `D${number}`;
export type IdLevier = 'L0' | 'L1';
export type PhaseConvoi = 'tire' | 'arret' | 'pose' | 'degage' | 'lache';

/** La pose intégrée : le convoi décharge son bloc tout seul (PoseDuBloc, leviers, recul et sursaut du traîneau). */
export type PoseConvoi = Omit<OptionsPose, 'depart' | 'lacet'> & {
  /** tirage de la poussière et du mortier (en changer d'un convoi à l'autre) */
  graine?: number;
  /** 0 = aucune poussière, 1 = normale, 2 = double */
  poussiere?: number;
  mortier?: boolean;
  voisins?: { gauche?: boolean; droite?: boolean; fond?: boolean };
};

export type OptionsConvoi = {
  // ——— le trajet ———
  /** départ du segment : point AU SOL (monde) sous le centre du traîneau */
  de: V3;
  /** arrivée du segment (monde) : donne le cap et la pente ; le convoi ne la dépasse pas en cadence automatique */
  vers: V3;
  /**
   * 'depart' (défaut) : le traîneau est sur `de` avant le premier à-coup.
   * 'arrivee' : il est EXACTEMENT sur `vers` après le dernier à-coup (pour s'arrêter pile devant un logement, un gradin).
   * 'tete' : après le dernier à-coup, c'est l'HOMME DE TÊTE qui s'arrête à `margeTete` de `vers` (l'équipe marche vers un
   *   mur : les haleurs précèdent le traîneau de 7 à 10 blocs, c'est eux qui butent sur l'obstacle, pas le bloc).
   */
  ancre?: 'depart' | 'arrivee' | 'tete';
  /** ancre 'tete' : distance entre le pivot de l'homme de tête et `vers` à l'arrêt (défaut 0,9 : le bout de corde ne touche pas le mur) */
  margeTete?: number;
  // ——— la cadence (images de l'horloge `f` du convoi) ———
  /** à-coups imposés par le réalisateur (calés sur des mots). Absent = cadence automatique */
  aCoups?: number[];
  /** cadence automatique : image du premier à-coup (défaut 12), période (défaut 36), nombre d'à-coups (défaut : jusqu'à `vers`) */
  premier?: number;
  periode?: number;
  nombre?: number;
  /** plus aucun à-coup à partir de cette image (l'équipe reste arc-boutée, à l'arrêt) */
  arret?: number;
  /** avance du traîneau par à-coup, en blocs, le long du segment (défaut 0,22) */
  pas?: number;
  // ——— l'équipe ———
  /** nombre de haleurs, pair (défaut 8 ; 12 dans une pente) : deux files */
  haleurs?: number;
  /** haleurs DÉTAILLÉS (les autres sont des silhouettes) : liste d'identifiants, 'tous' ou 'aucun'. Défaut : ['G0', 'D0', 'G1', 'D1'] */
  detailles?: IdHaleur[] | 'tous' | 'aucun';
  /** celui qui lance le « ho… hisse » (toujours détaillé). Défaut : personne */
  meneur?: IdHaleur | false;
  /** côté de la corde par rapport à sa file : 'exterieur' (défaut : les mains sur la corde se voient de profil) ou 'interieur' */
  corde?: 'exterieur' | 'interieur';
  /** écart entre les deux files (défaut 0,9), entre deux hommes d'une file (1,3), avance de la file D sur la file G (0,65 : en quinconce) */
  ecartFiles?: number;
  espacement?: number;
  quinconce?: number;
  /** distance du centre du traîneau au haleur le plus proche (défaut 2,3) */
  premierHaleur?: number;
  /** décalage de posture entre deux rangs voisins, en images (défaut 2 ; 1,2 au-delà de 4 hommes par file) */
  decalage?: number;
  /** graine de l'équipe (physiques, micro-mouvements) : une graine par convoi */
  graine?: string;
  /**
   * Suite d'actions PROPRE à un haleur (il devient détaillé) : étapes ajoutées après son « tireCorde » de base, sur l'horloge
   * du convoi (`de` = image du convoi ; `cles` et `instants` en images locales de l'étape, comme dans <Humain sequence>).
   * Ex. S10 : { D0: [{ de: tBoit, action: 'boit', cles }, { de: tFier, action: 'fierte', tourne: 56 }, { de: tReprend, action: 'tireCorde' }] }.
   * `cote` vaut par défaut le côté de SA corde ; une étape 'tireCorde' sans `instants` reprend les à-coups du convoi.
   * Il reste à sa place dans la file (la corde passe toujours par sa main) ; `lache` et `degage` s'appliquent ensuite.
   */
  sequences?: { [id: string]: Etape[] };
  /** hommes NON dessinés par le convoi (ex. ['D0'], 'L1') : le chapitre dessine le sien à la place (voir reperesConvoi().haleurs[id]) ; la corde garde sa place */
  caches?: string[];
  /** silhouettes : 0 = couleurs normales → 1 = contre-jour (brun presque noir) */
  contreJour?: number;
  // ——— la charge ———
  /** bloc sur le traîneau : false (vide), 'calcaire' (défaut), 'clair', 'moyen' ou 'notre' (« notre bloc ») */
  charge?: false | VarianteBloc | 'notre';
  arrime?: boolean;
  celluleBloc?: V3;
  teinteBloc?: number | V3;
  /** image à partir de laquelle le traîneau est vide (le bloc est alors dessiné par le chapitre). Inutile avec `pose` */
  dechargeA?: number;
  /** la pose intégrée : logement (monde) et image de l'impact. Le convoi doit s'arrêter le bloc en face du logement */
  pose?: PoseConvoi;
  // ——— les leviers ———
  /**
   * deux hommes au levier : 'arriere' (derrière le traîneau), 'gauche' ou 'droite' (sur le côté, face au traîneau), false (aucun).
   * Ils pèsent sur leur poutre à chaque à-coup, suivent le traîneau, puis donnent les poussées de la `pose`.
   * Défaut : false, ou 'arriere' s'il y a une `pose`.
   */
  leviers?: false | 'arriere' | 'gauche' | 'droite';
  /** nombre d'hommes au levier détaillés : 0, 1 (défaut : L0) ou 2 */
  leviersDetailles?: 0 | 1 | 2;
  // ——— la suite ———
  /** image où l'équipe repart avec le traîneau (vide) : marche continue dans le même sens */
  degage?: number;
  /** image où l'équipe lâche la corde, mains sur les hanches, et lève la tête (S11). Ne se combine pas avec `degage` */
  lache?: number;
  /** lacet (degrés) des têtes levées après `lache` : 0 = droit devant, > 0 = vers leur gauche */
  regardLache?: number;
  /** dispersion (degrés, d'un extrême à l'autre) du lacet des têtes levées autour de `regardLache` ; 26 par défaut */
  eventailRegard?: number;
  // ——— le rendu ———
  /** quantité de poussière : 0 = aucune, 1 = normale (défaut) */
  poussiere?: number;
  /** convoi LOINTAIN : corde simplifiée, pas de poussière sous les pieds ni de voile (à combiner avec detailles: 'aucun') */
  loin?: boolean;
  /** épaisseur des cordes (défaut 0,075 ; 0,1 en `loin`) : la grossir (0,1 à 0,12) pour un gros plan sur les mains ou un plan de face */
  epaisseurCorde?: number;
  /** longueur du bout libre qui dépasse devant les mains de l'homme de tête (défaut 0,24 ; 0,7 pour un gros plan sur ses mains : on lit « une corde ») */
  boutLibre?: number;
};

export type Haleur = {
  id: IdHaleur;
  file: 'G' | 'D';
  rang: number;
  /** côté de la corde pour lui (+1 = à sa gauche) */
  cote: 1 | -1;
  /** pivot dans le repère du traîneau (x en travers, z en avant du centre du plateau) */
  x: number;
  z: number;
  detaille: boolean;
  meneur: boolean;
  /** retard de sa posture sur l'à-coup, en images */
  retard: number;
  graine: string;
  /** lacet de sa tête levée après `lache` */
  regard: number;
  taille: number;
};
export type HommeLevier = { id: IdLevier; x: number; z: number; yaw: number; detaille: boolean; appuis: number[]; tient: number; graine: string };

export type PlanConvoi = {
  options: OptionsConvoi;
  /** origine du repère du convoi (monde), cap et pente (degrés), direction (vecteur unité, monde) */
  origine: V3;
  cap: number;
  pente: number;
  direction: V3;
  q: THREE.Quaternion;
  /** à-coups réellement joués (triés), pas, distance totale parcourue par à-coups */
  aCoups: number[];
  pas: number;
  total: number;
  /** image où le traîneau s'immobilise (dernier à-coup + élan) */
  arrive: number;
  degage?: number;
  lache?: number;
  haleurs: Haleur[];
  parFile: number;
  leviers: HommeLevier[];
  pose: { options: OptionsPose; instants: InstantsPose; cote: 1 | -1 } | null;
  /** image à partir de laquelle le traîneau est vide (Infinity = jamais) */
  decharge: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lisse = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Hauteur des mains sur la corde et point autour duquel un homme est redressé dans une pente (repère de l'homme). */
export const MAINS_Z = 0.1;
/** Durée du fondu d'une posture à l'autre (dégagement), en images. */
const FONDU = 8;
/** Écart minimal entre deux appuis d'un même homme au levier : détaillé (il tient 7 images) et silhouette (22 images). */
const TIENT_LEVIER = 7;
const ECART_APPUIS = { detaille: 12 + 16 + TIENT_LEVIER, silhouette: 52 };
/** Avance de l'appui du levier sur l'à-coup : l'homme est déjà sur sa poutre, pieds en l'air, quand le traîneau part. */
const AVANCE_LEVIER = 5;

function appuisFiltres(prioritaires: number[], autres: number[], ecart: number): number[] {
  const gardes = [...prioritaires];
  for (const t of autres) if (gardes.every((g) => Math.abs(g - t) >= ecart)) gardes.push(t);
  return gardes.sort((a, b) => a - b);
}

/** Le plan d'un convoi : trajet, à-coups, place de chacun. Peu coûteux : recalculé à chaque appel. */
export function planConvoi(o: OptionsConvoi): PlanConvoi {
  const dx = o.vers[0] - o.de[0], dy = o.vers[1] - o.de[1], dz = o.vers[2] - o.de[2];
  const horiz = Math.hypot(dx, dz);
  const longueur = Math.hypot(horiz, dy);
  const cap = horiz < 1e-6 ? 0 : deg(Math.atan2(dx, dz));
  const pente = longueur < 1e-6 ? 0 : deg(Math.atan2(dy, horiz));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(-pente), rad(cap), 0, 'YXZ'));
  const dv = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  const direction: V3 = [dv.x, dv.y, dv.z];
  const pas = o.pas ?? TIRE_PAS;

  // ——— la pose : ses instants ne dépendent que de l'impact ———
  const insPose = o.pose ? instantsPose({ ...o.pose, depart: [0, 1, 0], logement: [1, 0, 0] }) : null;

  // ——— les à-coups ———
  let aCoups: number[];
  if (o.aCoups) aCoups = [...o.aCoups].sort((a, b) => a - b);
  else {
    const premier = o.premier ?? TIRE_PREMIER, periode = Math.max(TIRE_ELAN + 1, o.periode ?? TIRE_PERIODE);
    const n = Math.min(400, o.nombre ?? Math.floor(longueur / Math.max(0.01, pas) + 1e-6));
    aCoups = Array.from({ length: n }, (_, i) => premier + i * periode);
  }
  if (o.arret !== undefined) aCoups = aCoups.filter((t) => t < (o.arret as number));
  // l'équipe est à l'arrêt quand elle dégage ou lâche la corde ; avant une pose, le traîneau doit être immobile quand le bloc
  // commence à glisser (le dernier élan peut finir pendant que les leviers mordent : à-coup sur « bloc », glisse sur « posé »)
  const limite = Math.min(o.degage ?? Infinity, o.lache ?? Infinity, insPose ? insPose.debutGlisse : Infinity);
  aCoups = aCoups.filter((t) => t + TIRE_ELAN <= limite);
  const total = pas * aCoups.length;
  const arrive = aCoups.length ? aCoups[aCoups.length - 1] + TIRE_ELAN : -Infinity;
  const lache = o.lache;
  const degage = lache === undefined ? o.degage : undefined;

  // ——— les haleurs : deux files en quinconce ———
  const parFile = Math.max(1, Math.ceil((o.haleurs ?? 8) / 2));
  const ecart = o.ecartFiles ?? 0.9, esp = o.espacement ?? 1.3, quin = o.quinconce ?? esp / 2, z0 = o.premierHaleur ?? 2.3;
  const dec = o.decalage ?? (parFile <= 4 ? 2 : 1.2);
  const graine = o.graine ?? 'convoi';
  const ext = (o.corde ?? 'exterieur') === 'exterieur' ? 1 : -1;
  const ids: IdHaleur[] = [];
  for (let r = 0; r < parFile; r++) ids.push(`G${r}`, `D${r}`);
  const meneur = o.meneur || null;
  const detailles = new Set<string>(o.detailles === 'tous' ? ids : o.detailles === 'aucun' ? [] : o.detailles ?? ['G0', 'D0', 'G1', 'D1']);
  if (meneur) detailles.add(meneur);
  for (const id of Object.keys(o.sequences ?? {})) detailles.add(id);
  const haleurs: Haleur[] = ids.map((id) => {
    const file = id[0] as 'G' | 'D';
    const rang = Number(id.slice(1));
    const s = file === 'G' ? 1 : -1;
    const g = `${graine}:${id}`;
    return {
      id,
      file,
      rang,
      cote: (s * ext) as 1 | -1,
      x: (s * ecart) / 2 + (random(g + 'x') - 0.5) * 0.05,
      z: z0 + (parFile - 1 - rang) * esp + (file === 'D' ? quin : 0) + (random(g + 'z') - 0.5) * 0.1,
      detaille: detailles.has(id),
      meneur: id === meneur,
      retard: id === meneur ? 0 : Math.round(clamp(rang * dec + (file === 'D' ? dec / 2 : 0) + random(g + 'r') * 0.9, 0, 6)),
      graine: g,
      regard: (o.regardLache ?? 0) + (random(g + 'reg') - 0.5) * (o.eventailRegard ?? 26),
      taille: 0.95 + 0.09 * random(g + 't'),
    };
  });
  // ——— l'origine du repère : le traîneau avant le premier à-coup ———
  const ancre = o.ancre ?? 'depart';
  const zTete = Math.max(...haleurs.map((h) => h.z));
  const recul = ancre === 'arrivee' ? total : ancre === 'tete' ? total + zTete + (o.margeTete ?? 0.9) : 0;
  const origine: V3 = ancre === 'depart' ? o.de : [o.vers[0] - direction[0] * recul, o.vers[1] - direction[1] * recul, o.vers[2] - direction[2] * recul];

  // ——— la pose : le bloc part du traîneau arrêté ———
  const versMonde = (l: V3): V3 => {
    const v = new THREE.Vector3(...l).applyQuaternion(q);
    return [origine[0] + v.x, origine[1] + v.y, origine[2] + v.z];
  };
  let pose: PlanConvoi['pose'] = null;
  if (o.pose && insPose) {
    const depart = versMonde([0, HAUTEUR_TRAINEAU, total]);
    const lg = new THREE.Vector3(o.pose.logement[0] - origine[0], o.pose.logement[1] - origine[1], o.pose.logement[2] - origine[2]).applyQuaternion(q.clone().invert());
    const { graine: _g, poussiere: _p, mortier: _m, voisins: _v, ...opts } = o.pose;
    pose = { options: { ...opts, depart, lacet: cap }, instants: insPose, cote: lg.x >= 0 ? 1 : -1 };
  }

  // ——— les hommes au levier ———
  const mode = o.leviers ?? (pose ? 'arriere' : false);
  const leviers: HommeLevier[] = [];
  if (mode) {
    const nDet = o.leviersDetailles ?? 1;
    const transport = aCoups.map((t) => t - AVANCE_LEVIER);
    for (let k = 0; k < 2; k++) {
      const detaille = k < nDet;
      const id = `L${k}` as IdLevier;
      let x: number, z: number, yaw: number;
      if (mode === 'arriere') {
        // derrière le traîneau, chacun sa poutre glissée sous la traverse arrière, légèrement tournés l'un vers l'autre
        const s = k === 0 ? 1 : -1;
        yaw = -s * 10;
        x = s * 0.24 + LEVIER_APPUI[2] * Math.sin(rad(-yaw)) * 1;
        z = -ARRIERE_PLATEAU - 0.02 - LEVIER_APPUI[2] * Math.cos(rad(yaw)) - (k === 1 ? 0.12 : 0);
      } else {
        // sur le côté, face au traîneau : la poutre mord sous le bord du plateau
        const s = mode === 'gauche' ? 1 : -1;
        yaw = -s * 90;
        x = s * (DEMI_LARGEUR_PLATEAU + 0.08 + LEVIER_APPUI[2]) + (k === 1 ? s * 0.1 : 0);
        z = k === 0 ? 0.4 : -0.42;
      }
      // appuis : à chaque à-coup pendant le transport (un sur deux pour les silhouettes, en alternance), puis les poussées de la pose
      const ecartMin = detaille ? ECART_APPUIS.detaille : ECART_APPUIS.silhouette;
      const posee = pose ? [k === 0 || pose.instants.secondePoussee === pose.instants.debutGlisse ? pose.instants.debutGlisse - 4 + k : pose.instants.secondePoussee - 4] : [];
      const miens = detaille ? transport.map((t) => t + k * 2) : transport.filter((_, i) => i % 2 === k % 2);
      leviers.push({ id, x, z, yaw, detaille, appuis: appuisFiltres(posee, miens, ecartMin), tient: TIENT_LEVIER, graine: `${graine}:${id}` });
    }
  }

  const decharge = pose ? pose.instants.leviers : o.dechargeA ?? Infinity;
  return { options: o, origine, cap, pente, direction, q, aCoups, pas, total, arrive, degage, lache, haleurs, parFile, leviers, pose, decharge };
}

// ————————————————————————————— L'ÉTAT À UNE IMAGE —————————————————————————————

/** Avance des haleurs le long du segment (blocs) : un cran par à-coup, puis la marche continue du dégagement. */
export function avancePlan(plan: PlanConvoi, f: number): number {
  const a = avanceCorde(f, plan.aCoups, plan.pas);
  return plan.degage !== undefined && f > plan.degage ? a + DEGAGE_VITESSE * (f - plan.degage) : a;
}

export type EtatConvoi = {
  /** avance des haleurs et de la corde (blocs le long du segment) */
  avance: number;
  /** traîneau dans le repère du convoi : position (au sol, sous le centre du plateau) et rotation [tangage, lacet, roulis] en degrés */
  traineau: { position: V3; rotation: V3 };
  /** le bloc est encore sur le traîneau */
  charge: boolean;
  /** pose en cours (null si aucune ou pas commencée) */
  pose: PoseBloc | null;
  /** chemin que le traîneau doit encore parcourir pendant que les leviers mordent déjà (blocs) : le bloc de la pose est reculé d'autant */
  restePose: number;
  phase: PhaseConvoi;
};

export function etatConvoi(plan: PlanConvoi, f: number): EtatConvoi {
  const avance = avancePlan(plan, f);
  // le traîneau suit la corde avec une image de retard (elle se tend), pique du nez et se dandine à chaque cran
  let tangage = 0, roulis = 0;
  plan.aCoups.forEach((t, i) => {
    if (f < t || f > t + 50) return;
    tangage += -1.5 * wobble(f, t + 1, 1, 3.1, 7);
    roulis += (i % 2 ? 1 : -1) * 0.7 * wobble(f, t + 2, 1, 2.7, 7);
  });
  if (plan.degage !== undefined && f > plan.degage) roulis += 0.5 * Math.sin((f - plan.degage) * 0.45) * lisse((f - plan.degage) / 10);
  let x = 0, y = 0;
  let pose: PoseBloc | null = null;
  if (plan.pose && f >= plan.pose.instants.leviers) {
    pose = poseBloc(f, plan.pose.options);
    x = -plan.pose.cote * pose.reculTraineau;
    y = pose.sautTraineau;
  }
  const charge = f < plan.decharge && !!(plan.options.charge ?? 'calcaire');
  const phase: PhaseConvoi =
    plan.lache !== undefined && f >= plan.lache ? 'lache' : plan.degage !== undefined && f >= plan.degage ? 'degage' : plan.pose && f >= plan.pose.instants.leviers && f < plan.pose.instants.finRebond ? 'pose' : f >= plan.arrive ? 'arret' : 'tire';
  const zT = avancePlan(plan, f - 1);
  const restePose = pose ? Math.max(0, plan.total - zT) : 0;
  return { avance, traineau: { position: [x, y, zT], rotation: [tangage, 0, roulis] }, charge, pose, restePose, phase };
}

/** Repère du convoi → monde. */
export function versMondeConvoi(plan: PlanConvoi, local: V3): V3 {
  const v = new THREE.Vector3(...local).applyQuaternion(plan.q);
  return [plan.origine[0] + v.x, plan.origine[1] + v.y, plan.origine[2] + v.z];
}

// ————————————————————————————— LES HOMMES —————————————————————————————

/** Enchaînement d'actions d'un haleur détaillé (horloge du convoi). */
export function sequenceHaleur(plan: PlanConvoi, h: Haleur): Etape[] {
  const seq: Etape[] = [{ de: 0, action: 'tireCorde', cote: h.cote, instants: plan.aCoups, pas: plan.pas, meneur: h.meneur }];
  // ses étapes à lui (S10 : il boit, se tourne vers la caméra, reprend la corde), jusqu'au lâcher ou au dégagement
  const fin = plan.lache ?? plan.degage ?? Infinity;
  const propres = [...(plan.options.sequences?.[h.id] ?? [])].sort((a, b) => a.de - b.de);
  for (const e of propres) {
    if (e.de >= fin) continue;
    if (e.action === 'tireCorde') seq.push({ cote: h.cote, pas: plan.pas, meneur: h.meneur, instants: plan.aCoups.map((t) => t - e.de), ...e });
    else seq.push({ cote: h.cote, ...e });
  }
  if (plan.lache !== undefined) seq.push({ de: plan.lache, action: 'mainsHanches', cote: h.cote, tourne: h.regard });
  else if (plan.degage !== undefined) seq.push({ de: plan.degage, action: 'degage', cote: h.cote, fondu: FONDU });
  return seq;
}
/** Avance que <Humain sequence> applique tout seul le long de son +Z (même calcul que poseSequence). */
export function avanceSequence(seq: Etape[], f: number): number {
  let i = 0;
  while (i + 1 < seq.length && f >= seq[i + 1].de) i++;
  let av = 0;
  for (let j = 0; j < i; j++) av += deplacementHumain(seq[j].action, seq[j + 1].de - seq[j].de, seq[j]);
  return av + deplacementHumain(seq[i].action, f - seq[i].de, seq[i]);
}

/**
 * Où poser un homme dans le repère du convoi. Dans une pente, il est redressé à la verticale en tournant autour du
 * point `tenu` (ses mains sur la corde, ou le point d'appui de son levier), qui ne bouge donc pas.
 * Renvoie la base (pivot au sol), le point tenu (repère de l'homme) et la correction de hauteur des pieds.
 */
export function redressement(plan: PlanConvoi, tenu: V3, lacet = 0): { angle: number; dy: number; pivot: V3 } {
  const t = rad(plan.pente), a = rad(lacet);
  // le point tenu, tourné du lacet de l'homme (axes du convoi)
  const pivot: V3 = [tenu[0] * Math.cos(a) + tenu[2] * Math.sin(a), tenu[1], -tenu[0] * Math.sin(a) + tenu[2] * Math.cos(a)];
  return { angle: plan.pente, dy: pivot[1] - (pivot[1] + pivot[2] * Math.sin(t)) / Math.cos(t), pivot };
}
/** Point du repère d'un homme (pivot au sol, +Z devant lui) → repère du convoi. */
export function hommeVersConvoi(plan: PlanConvoi, base: V3, lacet: number, tenu: V3, p: V3): V3 {
  const { angle, dy, pivot } = redressement(plan, tenu, lacet);
  const v = new THREE.Vector3(...p).applyEuler(new THREE.Euler(0, rad(lacet), 0));
  v.set(v.x - pivot[0], v.y + dy - pivot[1], v.z - pivot[2]).applyEuler(new THREE.Euler(rad(angle), 0, 0));
  return [base[0] + pivot[0] + v.x, base[1] + pivot[1] + v.y, base[2] + pivot[2] + v.z];
}
/** Point tenu par un haleur (repère de l'homme) : le milieu de ses mains sur la corde. */
export const tenuHaleur = (h: Haleur): V3 => [h.cote * CORDE.x, CORDE.y, MAINS_Z];
/** Pivot au sol d'un haleur dans le repère du convoi. */
export const baseHaleur = (h: Haleur, avance: number): V3 => [h.x, 0, h.z + avance];

/** Poids du dégagement (0 = il tire, 1 = il marche) et de la station debout (après `lache`) pour un homme, à l'image f. */
export function fondus(plan: PlanConvoi, h: Haleur, f: number): { marche: number; debout: number } {
  const fp = f - h.retard;
  return {
    marche: plan.degage !== undefined ? lisse((fp - plan.degage) / FONDU) : 0,
    debout: plan.lache !== undefined ? lisse((fp - plan.lache - MAINS_HANCHES_CLES.lache) / (MAINS_HANCHES_CLES.hanches - MAINS_HANCHES_CLES.lache)) : 0,
  };
}

/** Centre du visage d'un haleur dans le repère du convoi. */
export function visageHaleur(plan: PlanConvoi, h: Haleur, f: number, avance: number): V3 {
  let p: V3;
  if (h.detaille) {
    const pose = poseSequence(sequenceHaleur(plan, h), f - h.retard, h.graine, {}).pose;
    const t = _ouvrier.pointTeteS(pose, [0, 0, 0.2]);
    p = [pose.pos[0] + t[0], pose.pos[1] + t[1] * pose.s, pose.pos[2] + t[2]];
  } else {
    const { marche, debout } = fondus(plan, h, f);
    p = visageSilhouette({ f: f - h.retard, graine: h.graine, aCoups: plan.aCoups, marche, debout, distance: avance }).map((v) => v * h.taille) as V3;
  }
  return hommeVersConvoi(plan, baseHaleur(h, avance), 0, tenuHaleur(h), p);
}

// ————————————————————————————— LA CORDE —————————————————————————————

/** Polyligne d'une corde dans le repère du convoi : attache du traîneau, mains de chaque haleur de la file, bout libre. */
export function pointsCorde(plan: PlanConvoi, file: 'G' | 'D', f: number, etat: EtatConvoi): V3[] {
  const rep = reperesTraineau(etat.traineau.position, etat.traineau.rotation);
  const pts: V3[] = [file === 'G' ? rep.attacheGauche : rep.attacheDroite];
  const hommes = plan.haleurs.filter((h) => h.file === file).sort((a, b) => a.z - b.z);
  const SOL = 0.045;
  let chuteTete = 0;
  hommes.forEach((h, i) => {
    const z = h.z + etat.avance;
    const xr = h.x + h.cote * CORDE.x;
    let arriere: V3 = [xr, CORDE.y, z + CORDE.arriere], avant: V3 = [xr, CORDE.y, z + CORDE.avant];
    const { marche } = fondus(plan, h, f);
    if (marche > 0) {
      // dégagement : la corde est tenue d'une main, derrière la hanche
      const main: V3 = [h.x + h.cote * CORDE_DEGAGE[0], CORDE_DEGAGE[1], z + CORDE_DEGAGE[2]];
      arriere = mix3(arriere, main, marche);
      avant = mix3(avant, [main[0], main[1], main[2] + 0.03], marche);
    }
    if (plan.lache !== undefined) {
      // elle tombe des mains l'une après l'autre : chute, petit rebond, puis elle reste au sol
      const u = f - (plan.lache + h.retard + MAINS_HANCHES_CLES.lache);
      const chute = u <= 0 ? 0 : Math.min(1, (u / 6) * (u / 6)) - (u > 6 ? 0.1 * Math.abs(wobble(f, plan.lache + h.retard + MAINS_HANCHES_CLES.lache + 6, 1, 3, 9)) : 0);
      arriere[1] = lerp(arriere[1], SOL, chute);
      avant[1] = lerp(avant[1], SOL, chute);
      if (i === hommes.length - 1) chuteTete = chute;
    }
    pts.push(arriere, avant);
  });
  // bout libre : il dépasse devant les mains de l'homme de tête
  if (!plan.options.loin && hommes.length) {
    const t = pts[pts.length - 1];
    const c = hommes[hommes.length - 1].cote;
    // court, à peine tombant : il ne doit pas pendre devant le pagne de l'homme de tête (plus long à la demande : il s'affaisse un peu plus)
    const bout = Math.max(0.05, plan.options.boutLibre ?? 0.24);
    pts.push([t[0] + c * 0.02 * (bout / 0.24), Math.max(SOL, t[1] - 0.3 * bout * (1 - chuteTete)), t[2] + bout]);
  }
  return pts;
}

// ————————————————————————————— API : À-COUPS ET REPÈRES —————————————————————————————

/**
 * Les à-coups RÉELLEMENT joués par le convoi (images de son horloge), triés : pour le son, la secousse de caméra,
 * la corde. En cadence automatique : premier, premier + période… jusqu'à l'arrivée sur `vers`, `nombre` ou `arret`.
 * Sont retirés ceux dont l'élan (7 images) finirait après `degage`, après `lache` ou après le début de la glisse de la pose
 * (`impact − duree` : impact − 18 à deux poussées, impact − 12 à une seule).
 */
export function aCoupsConvoi(o: OptionsConvoi): number[] {
  return planConvoi(o).aCoups;
}

export type InstantsConvoi = {
  aCoups: number[];
  /** le traîneau s'immobilise (dernier à-coup + 7) ; −Infinity s'il n'y a aucun à-coup */
  arrive: number;
  /** instants de la pose intégrée (leviers, debutGlisse, arretAuBord, secondePoussee, bascule, impact, finRebond), ou null */
  pose: InstantsPose | null;
  /** appuis de chaque homme au levier (l'homme s'abat sur sa poutre 4 images après chacun) */
  appuisLeviers: number[][];
  degage?: number;
  lache?: number;
};
/** Tous les instants utiles au son et à la caméra. */
export function instantsConvoi(o: OptionsConvoi): InstantsConvoi {
  const p = planConvoi(o);
  return { aCoups: p.aCoups, arrive: p.arrive, pose: p.pose ? p.pose.instants : null, appuisLeviers: p.leviers.map((l) => l.appuis), degage: p.degage, lache: p.lache };
}

export type ReperesConvoi = {
  phase: PhaseConvoi;
  /** avance le long du segment (blocs) et la même, LISSÉE (vitesse moyenne : pour une caméra qui accompagne sans saccade) */
  avance: number;
  avanceLisse: number;
  /** direction de marche (vecteur unité), cap et pente en degrés */
  direction: V3;
  cap: number;
  pente: number;
  /** traîneau : point au sol sous le centre du plateau et rotation [tangage, lacet, roulis] (pour reperesTraineau) */
  traineau: V3;
  rotationTraineau: V3;
  /** le bloc : centre, centre de la base, centre du dessus (il suit la pose quand elle est intégrée) */
  bloc: V3;
  baseBloc: V3;
  dessusBloc: V3;
  /** pointe des patins (milieu) et milieu du bord arrière du plateau */
  avantTraineau: V3;
  arriereTraineau: V3;
  /** point au sol entre les deux hommes de tête, et point au sol au bout de la corde */
  teteDeFile: V3;
  /** milieu de l'équipe (à hauteur de buste), longueur du convoi de l'arrière du traîneau à la tête de file */
  centre: V3;
  /** le même, sur l'avance lissée */
  centreLisse: V3;
  longueur: number;
  /** le premier haleur (le meneur s'il y en a un, sinon l'homme le plus en avant) : ses mains sur la corde et son visage */
  premier: IdHaleur;
  mainsPremier: { avant: V3; arriere: V3; milieu: V3 };
  visageMeneur: V3;
  /**
   * chaque haleur : pieds (pivot au sol), mains (milieu, sur la corde), visage ; et de quoi dessiner soi-même le même homme
   * (option `caches`) : `cote` de sa corde (+1 = sa gauche), `retard` de posture, `graine` (physique), `depart` = son pivot
   * AVANT tout à-coup (le `at` d'un <Humain action="tireCorde" instants={aCoups}>, qui avance tout seul), lacet = `cap`.
   */
  haleurs: Record<string, { pieds: V3; mains: V3; visage: V3; detaille: boolean; cote: 1 | -1; retard: number; graine: string; depart: V3 }>;
  /** hommes au levier : pieds et point d'appui de la poutre */
  leviers: { pieds: V3; appui: V3 }[];
  /** attaches des deux cordes sur le traîneau */
  attaches: { G: V3; D: V3 };
};

/** Avance lissée : moyenne de l'avance sur une fenêtre d'une période (la caméra accompagne sans à-coups). */
function avanceLisse(plan: PlanConvoi, f: number): number {
  const demi = Math.round((plan.options.periode ?? TIRE_PERIODE) / 2);
  let s = 0, n = 0;
  for (let k = -demi; k <= demi; k += 3) {
    s += avancePlan(plan, f + k);
    n++;
  }
  return s / n;
}

/**
 * Positions MONDE utiles à l'image f (horloge du convoi) : pour les cadrages, le cadre de visée, les étiquettes.
 * Mêmes options que <Convoi>.
 */
export function reperesConvoi(f: number, o: OptionsConvoi): ReperesConvoi {
  const plan = planConvoi(o);
  const e = etatConvoi(plan, f);
  const M = (l: V3) => versMondeConvoi(plan, l);
  const T = e.traineau.position;
  const rep = reperesTraineau(T, e.traineau.rotation);
  // le bloc : sur le traîneau, puis emporté par la pose
  let base = M(rep.baseBloc), centre = M([rep.baseBloc[0], rep.baseBloc[1] + 0.5, rep.baseBloc[2]]), dessus = M([rep.baseBloc[0], rep.baseBloc[1] + 1, rep.baseBloc[2]]);
  if (e.pose) {
    const d = plan.direction, r = e.restePose;
    const p: V3 = [e.pose.position[0] - d[0] * r, e.pose.position[1] - d[1] * r, e.pose.position[2] - d[2] * r];
    const h = e.pose.hauteur;
    base = p;
    centre = [p[0], p[1] + 0.5 * h, p[2]];
    dessus = [p[0], p[1] + h, p[2]];
  }
  const haleurs: ReperesConvoi['haleurs'] = {};
  let zTete = -Infinity;
  let tete: Haleur = plan.haleurs[0];
  for (const h of plan.haleurs) {
    const b = baseHaleur(h, e.avance);
    if (h.z > zTete) {
      zTete = h.z;
      tete = h;
    }
    const { marche } = fondus(plan, h, f);
    const mains = mix3([h.x + h.cote * CORDE.x, CORDE.y, b[2] + MAINS_Z], [h.x + h.cote * CORDE_DEGAGE[0], CORDE_DEGAGE[1], b[2] + CORDE_DEGAGE[2]], marche);
    haleurs[h.id] = { pieds: M(b), mains: M(mains), visage: M(visageHaleur(plan, h, f, e.avance)), detaille: h.detaille, cote: h.cote, retard: h.retard, graine: h.graine, depart: M(baseHaleur(h, 0)) };
  }
  const premier = plan.haleurs.find((h) => h.meneur) ?? tete;
  const bp = baseHaleur(premier, e.avance);
  const xr = premier.x + premier.cote * CORDE.x;
  const lisseA = avanceLisse(plan, f);
  const milieu = (a: number): V3 => M([0, 0.95, a + (zTete - ARRIERE_PLATEAU) / 2]);
  return {
    phase: e.phase,
    avance: e.avance,
    avanceLisse: lisseA,
    direction: plan.direction,
    cap: plan.cap,
    pente: plan.pente,
    traineau: M(T),
    rotationTraineau: [e.traineau.rotation[0] - plan.pente, plan.cap, e.traineau.rotation[2]],
    bloc: centre,
    baseBloc: base,
    dessusBloc: dessus,
    avantTraineau: M([T[0], 0.2, T[2] + AVANT_PLATEAU + 0.3]),
    arriereTraineau: M(rep.arriere),
    teteDeFile: M([0, 0, e.avance + zTete]),
    centre: milieu(e.avance),
    centreLisse: milieu(lisseA),
    longueur: zTete + ARRIERE_PLATEAU + 0.5,
    premier: premier.id,
    mainsPremier: { avant: M([xr, CORDE.y, bp[2] + CORDE.avant]), arriere: M([xr, CORDE.y, bp[2] + CORDE.arriere]), milieu: M([xr, CORDE.y, bp[2] + MAINS_Z]) },
    visageMeneur: haleurs[premier.id].visage,
    haleurs,
    leviers: plan.leviers.map((l) => {
      const b = baseLevier(plan, l, f);
      return { pieds: M(b), appui: M(hommeVersConvoi(plan, b, l.yaw, LEVIER_APPUI, LEVIER_APPUI)) };
    }),
    attaches: { G: M(rep.attacheGauche), D: M(rep.attacheDroite) },
  };
}

/** Pivot au sol d'un homme au levier : il suit le traîneau pendant le transport, puis reste où le traîneau s'est arrêté. */
export function baseLevier(plan: PlanConvoi, l: HommeLevier, f: number): V3 {
  const fin = Math.min(f, plan.degage ?? Infinity);
  return [l.x, 0, l.z + avanceCorde(fin, plan.aCoups, plan.pas)];
}

