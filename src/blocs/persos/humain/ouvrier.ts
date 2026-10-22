import * as THREE from 'three';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { deplacementHumain as deplacementBase, G, poseHumain as poseBase, _interne, _outils } from './poses';
import type { ActionHumain as ActionBase, BrasPose, JambePose, Particule, Pose } from './poses';
import type { Paupiere } from './textures';
import { CISEAU, JARRE, LEVIER, MAILLET, PIC } from './objets';
import type { ObjetTenu, Quat } from './objets';

// Actions de l'OUVRIER ÉGYPTIEN (vidéo « la Grande Pyramide »). Chaque action est une fonction PURE de l'image
// locale f ; les instants clés sont des options (`instants` pour les gestes répétés, `cles` pour les séquences),
// en images locales, pour que les réalisateurs les calent sur les mots de la voix.
//
// Repères : le personnage regarde +Z, +X = sa main GAUCHE. Les points exportés (CORDE, LEVIER_APPUI, POUSSE,
// TAILLE_CIBLE…) sont dans le repère du personnage (pivot au sol, taille 1) ; versMonde() les place dans le monde.
// Contrairement aux anciennes actions, les mains et les pieds sont GUIDÉS vers des cibles (corde, levier, pierre,
// sol) en tenant compte de l'écrasement du buste et de la carrure : ce qui est tenu reste tenu.

const { base, vie, gerbe, r01, sm, clamp, lerp, rad } = _outils;
const { brasFK } = _interne;
const deg = (r: number) => (r * 180) / Math.PI;
const T = G.tete;

export type ActionOuvrier =
  | 'marche'
  | 'tireCorde'
  | 'levier'
  | 'degage'
  | 'pousseBloc'
  | 'taille'
  | 'pic'
  | 'porteur'
  | 'boit'
  | 'fierte'
  | 'mainsHanches';
/** Actions du garde de 1948 et de l'habitant (vidéo « castors parachutés ») : code dans humain/garde.ts, notice notices/garde.md. */
export type ActionGarde = 'court' | 'ouvrePorte' | 'enseveli' | 'idee' | 'approche' | 'mainsVides' | 'pataugeAffole';
/** Actions de la vidéo 5 « le pont de Londres » (acheteur, gentleman, ouvrier de chantier) : code dans humain/pont.ts, notice notices/humains-pont.md. */
export type ActionPont =
  | 'plantePancarte'
  | 'frotteMains'
  | 'serreMain'
  | 'tireCordeVain'
  | 'peintNumero'
  | 'lisPlan'
  | 'chercheBloc'
  | 'porteBloc'
  | 'caleBloc'
  | 'regardeParapet'
  | 'sauteJoie'
  | 'accrocheEcriteau';
/** Actions de la vidéo 6 « un trou à travers la Terre » (le voyageur) : code dans humain/tunnel.ts, notice notices/voyageur.md. */
export type ActionTunnel = 'pencheTrou' | 'ajusteLunettes' | 'plonge' | 'chute' | 'apesanteur' | 'remonte' | 'attrapeBord' | 'seHisse' | 'assisBord' | 'regardeMontre';
/** Actions de la vidéo 7 « le mannequin du train fantôme » (Elmer McCurdy et les siens) : code dans humain/mccurdy.ts, notice notices/persos-mccurdy.md. */
export type ActionMcCurdy =
  | 'marcheFanfaron' | 'monteWagon' | 'ressortDecu' | 'raide' | 'suspendu' | 'porte'
  | 'attendMontre' | 'soupire' | 'rendCercueil' | 'fauxPleurs' | 'porteCercueil' | 'tapeMain'
  | 'tireMannequin' | 'figeBras' | 'lacheRecule' | 'examinePiece' | 'faitLaQueue' | 'glissePiece' | 'assisCinema' | 'sursaute';
/** Actions de la vidéo 8 « Chicago a soulevé ses immeubles » (ouvriers de 1860, contremaître, client, famille…) : code dans humain/chicago.ts, notice notices/persos-chicago.md. */
export type ActionChicago =
  | 'pousseBarre' | 'glisseVerin' | 'porteRondin' | 'siffle' | 'assisThe' | 'sortPerron' | 'gratteTete' | 'descendMarche'
  | 'mange' | 'leveVerre' | 'coucou' | 'marcheMouchoir' | 'balaie';
/** Actions de la vidéo 9 « le poisson-globe qui dessine des cercles » (plongeurs) : code dans humain/plongeur.ts, notice notices/plongeurs.md. */
export type ActionPlongeur = 'nage' | 'descend' | 'eclaire' | 'gratteMasque' | 'rateau' | 'embusque' | 'photographie' | 'decourage';
/** Actions de la vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » (ouvriers de 1931, acrobates, ingénieur) : code dans humain/hoover.ts, notice notices/persos-hoover.md. */
export type ActionHoover =
  | 'epongeFront' | 'sauteBottes' | 'pietine' | 'joueGlace' | 'grelotte' | 'pouceLeve' | 'montrePlan' | 'dansBeton'
  | 'suspenduCorde' | 'marteauPiqueur' | 'allumeMeche';
/** Actions de la vidéo 11 « la chaloupe du William Brown » (1841) et du tribunal (1842) : code dans humain/chaloupe.ts, notice notices/persos-chaloupe.md. */
export type ActionChaloupe =
  | 'assisRoulis' | 'grelotteAssis' | 'ecopeMains' | 'ecopeChapeau' | 'rame' | 'leveLanterne' | 'seLeve' | 'mainEpaule' | 'basculeBord'
  | 'supplie' | 'leveDeux' | 'detourne' | 'serreEnfant' | 'blotti' | 'agiteChapeau' | 'marteauJuge' | 'designe' | 'teteBasse';
/** Actions de la vidéo 12 « les termites et leurs 4 000 pyramides » (chercheur de terrain) : code dans humain/termites.ts, notice notices/humain.md. */
export type ActionTermites = 'mesure' | 'noteCarnet' | 'ebahi';
/** Action de la vidéo 13 « et si on bouchait le détroit de Gibraltar ? » (géologue) : code dans humain/gibraltar.ts, notice notices/humain.md. */
export type ActionGibraltar = 'souleveCarotte';
/** Actions de la vidéo 16 « et si tu étais téléporté chez les dinosaures ? » (le voyageur) : code dans humain/dinos.ts, notice notices/voyageur.md. */
export type ActionDinos =
  | 'arrivee' | 'departCourse' | 'accroupiObserve' | 'retientSouffle' | 'tendMainEau' | 'reculChute'
  | 'frotteBaton' | 'assisPlateforme' | 'assisFeu' | 'tendMainRetire' | 'croque' | 'insouciant';
export type ActionHumain = ActionBase | ActionOuvrier | ActionGarde | ActionPont | ActionTunnel | ActionMcCurdy | ActionChicago | ActionPlongeur | ActionHoover | ActionChaloupe | ActionTermites | ActionGibraltar | ActionDinos;

/** Options d'une action (toutes facultatives). */
export type OptionsAction = {
  /** rotation (degrés) de la tête vers la caméra ; > 0 = vers sa gauche (+X). 'pointe', 'pousseBloc', 'fierte', 'mainsHanches' */
  tourne?: number;
  /**
   * côté : de la corde ('tireCorde', 'degage', 'fierte', 'mainsHanches'), d'où vient la jarre ('boit'), de l'épaule qui porte le panier ('porteur'),
   * de la main qui frappe ('taille' : le maillet ; 'pic' : l'outil levé — par défaut −1, sa droite ; à mettre du côté de la caméra). +1 = sa gauche (+X)
   */
  cote?: 1 | -1;
  /** 'tireCorde' : c'est lui qui lance le « ho… hisse » (bouche ouverte, tête tournée vers l'équipe) */
  meneur?: boolean;
  /** gestes répétés ('tireCorde' : à-coups ; 'levier' : appuis ; 'taille', 'pic' : coups) : images locales. Absent = série régulière */
  instants?: number[];
  /** période de la série régulière quand `instants` est absent (images) */
  periode?: number;
  /** 'tireCorde' : avance par à-coup (blocs) ; 0 = sur place */
  pas?: number;
  /** séquences ('pousseBloc', 'porteur', 'boit', 'fierte', 'mainsHanches') : instants clés par nom (images locales), voir les constantes *_CLES */
  cles?: Record<string, number>;
  /** 'taille', 'pic' : point frappé (repère du personnage) */
  cible?: V3;
  /** 'levier' : durée pendant laquelle il pèse sur le levier (images) */
  tient?: number;
  /** petites particules intégrées (poussière sous les pieds, éclats) ; false pour les couper */
  effets?: boolean;
  /**
   * retard de la POSTURE (images) : le geste est joué à f − retard, mais le déplacement reste celui de f.
   * Pour une file à la corde : chacun tire « en vague », décalé d'un temps, tout en restant solidaire de la corde.
   */
  retard?: number;
  /**
   * 'levier' : hauteur du point d'appui de la poutre au-dessus du sol (défaut LEVIER_APPUI[1] = 0,14 : une cale au sol).
   * Pour faire glisser un bloc posé sur un traîneau : 0,4 (la poutre porte sur le bord du plateau, le bec mord sous le bloc).
   */
  appuiY?: number;
  /**
   * pente du sol sous ses pas (degrés ; > 0 = ça monte vers son +Z) : l'avance des actions qui se déplacent
   * ('tireCorde', 'marche', 'degage', 'porteur') suit la pente, le corps reste d'aplomb. Les repères (mainsCorde…) aussi.
   */
  pente?: number;
  /** 'court', 'approche' : multiplie la vitesse d'avance (1 par défaut) */
  allure?: number;
  /** 'enseveli' : hauteur du dessus du tas à l'endroit où il se tient (défaut ENSEVELI_TAS_Y) : seule la tête dépasse */
  tasY?: number;
  /** 'chute' : humeur, 0 = terreur … 1 = euphorie (absent : elle bascule toute seule, voir humeurChute) */
  humeur?: number;
  /** 'remonte' : ralentissement, 0 = il file … 1 = presque à l'arrêt (absent : voir freinRemonte) */
  frein?: number;
  /** 'regardeMontre' : false = debout (défaut : assis au bord, comme 'assisBord') */
  assis?: boolean;
  /** vidéo 9, gestes de nage ('nage', 'descend', 'eclaire') : une lampe dans la main `cote` (défaut : oui pour 'eclaire', non sinon) */
  lampe?: boolean;
  /** vidéo 9 : amplitude (degrés) du balayage de la lampe (défaut 28) ; 0 = elle reste fixe */
  balaye?: number;
  /** vidéo 10 : 'dansBeton' (défaut 0,85) et 'pietine' (défaut 0,08) : de combien il est enfoncé sous la surface du béton (pivot = la surface) */
  enfoncement?: number;
  /** vidéo 11 : 'assis' (pivot = dessus du banc), 'accroupi' (assis au fond, pivot = plancher) ou 'debout' (pivot = plancher). Défaut selon le geste */
  posture?: 'assis' | 'accroupi' | 'debout';
  /** vidéo 11 : amplitude (degrés) du balancement commun qui compense le roulis de la chaloupe (défaut 4 ; 0 = immobile) */
  roulis?: number;
};
type Opts = OptionsAction & { largeur?: number; epaisseur?: number; teteTaille?: number };
export type OptsInternes = Opts;

// ——— Actions ajoutées par d'autres fichiers (humain/garde.ts) : elles s'inscrivent ici, sans import en boucle ———
type Extension = { pose: (action: string, f: number, graine: string, o: Opts) => Pose; avance: (action: string, f: number, o: OptionsAction) => number };
const EXTENSIONS = new Map<string, Extension>();
/** Inscrit des actions supplémentaires : poseHumain, deplacementHumain, poseSequence et repereHumain les connaissent alors. */
export function enregistreActions(noms: string[], ext: Extension) {
  for (const n of noms) EXTENSIONS.set(n, ext);
}

const POUSSIERE = ['#e3d2a8', '#d4bf91', '#c7b081', '#efe2bf'];
const ECLATS = ['#f2e9d2', '#e4d8ba', '#fff8e6', '#d8caa6'];

// ——— Constantes exportées ———
/** marche : durée d'un pas (images), longueur d'un pas (blocs), vitesse (blocs par image) le long de +Z. */
export const MARCHE_PAS = 13;
export const MARCHE_LONGUEUR = 0.42;
export const MARCHE_VITESSE = MARCHE_LONGUEUR / MARCHE_PAS;
/** dégage un traîneau vide : même allure que la marche. */
export const DEGAGE_VITESSE = MARCHE_VITESSE;
/** Corde tenue à deux mains sur le côté : écart latéral (× cote), hauteur, positions des deux mains le long de Z. */
export const CORDE = { x: 0.27, y: 0.8, avant: 0.3, arriere: -0.1 };
/** 'degage' : la corde est tenue d'une main, derrière la hanche. */
export const CORDE_DEGAGE: V3 = [0.33, 0.74, -0.2];
/** tireCorde : période de la série régulière, premier à-coup, avance par à-coup, durée de l'élan (images). */
export const TIRE_PERIODE = 36;
export const TIRE_PREMIER = 12;
export const TIRE_PAS = 0.22;
export const TIRE_ELAN = 7;
/** levier : point d'appui de la poutre (repère du personnage), angles haut et bas (degrés), durée de l'appui, série régulière. */
export const LEVIER_APPUI: V3 = [0, 0.14, 1.5];
export const LEVIER_ANGLES = { haut: 30, bas: 9 };
export const LEVIER_TIENT = 22;
export const LEVIER_PREMIER = 20;
export const LEVIER_PERIODE = 70;
/** pousseBloc : la face du bloc est à z = faceZ devant lui, son dessus à y = haut (un cube d'un bloc posé sur le même sol). */
export const POUSSE = { faceZ: 0.5, haut: 1 };
export const POUSSE_CLES = { recule: 4, pousse: 18, glisse: 52, regard: 76, toise: 104 };
export const POUSSE_DUREE = 132;
/**
 * taille : pointe du ciseau (repère du personnage, pour cote = −1 ; voir cibleTaille), période des coups, premier coup.
 * Le ciseau mord le DESSUS d'une pierre qui lui arrive à la taille (y = 0,78) ; avec une cible plus basse (jusqu'à 0,5) il plie les genoux.
 */
export const TAILLE_CIBLE: V3 = [0.42, 0.78, 0.42];
/** Pointe du ciseau par défaut selon la main qui tient le maillet (cote = −1 : maillet à droite, ciseau à gauche). */
export const cibleTaille = (cote: 1 | -1 = -1): V3 => [-cote * TAILLE_CIBLE[0], TAILLE_CIBLE[1], TAILLE_CIBLE[2]];
export const TAILLE_PERIODE = 20;
export const TAILLE_PREMIER = 10;
/** pic : point entaillé (repère du personnage : le sol devant lui, ou le fond d'une saignée, y de 0 à 0,5), période des coups (secs), premier coup. */
export const PIC_CIBLE: V3 = [0, 0.05, 0.85];
export const PIC_PERIODE = 15;
export const PIC_PREMIER = 8;
/** porteur : `at` est l'endroit où il S'ARRÊTE. arrive = image de l'arrêt (0 = déjà là), tend = bras tendu, lache = la jarre quitte sa main, reprend = elle y revient. */
export const PORTEUR_CLES = { arrive: 0, tend: 14, lache: 26, reprend: 100000 };
/** boit : prend = la jarre arrive dans ses mains, boit = aux lèvres, finBoit = il baisse la jarre, essuie = avant-bras sur la bouche, rend = la jarre quitte ses mains. */
export const BOIT_CLES = { prend: 10, boit: 24, finBoit: 58, essuie: 66, rend: 88 };
export const BOIT_DUREE = 100;
/** fierté : tourne = la tête part vers la caméra, hoche = hochement bref, reprend = il se remet à la corde. */
export const FIERTE_CLES = { tourne: 6, hoche: 24, reprend: 42 };
export const FIERTE_DUREE = 60;
/** mains sur les hanches : lache = il lâche la corde, hanches = les mains se posent, leve = il lève la tête. */
export const MAINS_HANCHES_CLES = { lache: 3, hanches: 14, leve: 26 };
/** Point (repère du porteur) où il tend la jarre ; c = côté de l'épaule qui porte le panier. */
export const jarreTendue = (c: 1 | -1 = 1): V3 => [-c * 0.14, 1.0, 0.82];
/** Point (repère du buveur) où il prend la jarre ; c = côté d'où elle arrive (il se tourne de ce côté pour la prendre). */
export const boitPrise = (c: 1 | -1 = 1): V3 => [c * 0.42, 1.0, 0.48];

// ——— Outils : pose neuve, repères, matrices avec écrasement ———
function nouvelle(o: Opts): Pose {
  const p = base();
  p.largeur = o.largeur ?? 1;
  p.epaisseur = o.epaisseur ?? 1;
  p.teteTaille = o.teteTaille ?? 1;
  p.joues = 0;
  p.teteS = [1, 1, 1];
  p.pagne = 0;
  p.objets = [];
  p.reperes = {};
  return p;
}
const cle = (o: Opts, defauts: Record<string, number>, nom: string) => o.cles?.[nom] ?? defauts[nom];
const enP = (p: Pose, v: V3): V3 => [v[0] - p.pos[0], v[1] - p.pos[1], v[2] - p.pos[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Échelle du buste : écrasement (volume constant) × carrure. Sert au rendu ET au guidage des mains. */
export function echelleTorse(p: Pose): V3 {
  const w = 1 / Math.sqrt(Math.max(0.05, p.sT));
  return [w * (p.largeur ?? 1), p.sT, w * (p.epaisseur ?? 1)];
}
/** Échelle de la tête : elle ne subit qu'une partie de l'écrasement, annule la carrure, puis sa taille et son écrasement propres. */
export function echelleTete(p: Pose): V3 {
  const a = 1 / Math.sqrt(Math.max(0.05, p.s)), b = 1 / Math.sqrt(Math.max(0.05, p.sT));
  const k = p.teteTaille ?? 1;
  const e = p.teteS ?? [1, 1, 1];
  return [((a * b) ** -0.6 / (p.largeur ?? 1)) * k * e[0], (p.s * p.sT) ** -0.6 * k * e[1], ((a * b) ** -0.6 / (p.epaisseur ?? 1)) * k * e[2]];
}

const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _mi = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();

function matTorseS(p: Pose): THREE.Matrix4 {
  _e.set(rad(p.torse[0]), rad(p.torse[1]), rad(p.torse[2]), 'YXZ');
  const m = new THREE.Matrix4().makeRotationFromEuler(_e).setPosition(0, p.hanche, 0);
  const s = echelleTorse(p);
  return m.multiply(_m.makeScale(s[0], s[1], s[2]));
}
function matTeteS(p: Pose): THREE.Matrix4 {
  const m = matTorseS(p);
  m.multiply(_m.makeTranslation(G.cou[0], G.cou[1], G.cou[2] + p.couAvance));
  _e.set(rad(p.cou[0]), rad(p.cou[1]), rad(p.cou[2]), 'YXZ');
  m.multiply(_m.makeRotationFromEuler(_e));
  const s = echelleTete(p);
  m.multiply(_m.makeScale(s[0], s[1], s[2]));
  m.multiply(_m.makeTranslation(0, T / 2, 0));
  return m;
}
/** Point du repère de la tête (centre de la tête) → repère de la pose. */
function pointTeteS(p: Pose, local: V3): V3 {
  _v.set(...local).applyMatrix4(matTeteS(p));
  return [_v.x, _v.y, _v.z];
}
/** Oriente la tête dans le repère de la pose (lacet, tangage > 0 = vers le bas, roulis), quel que soit le buste. */
function couVers(p: Pose, lacet: number, tangage: number, roulis = 0) {
  _e.set(rad(p.torse[0]), rad(p.torse[1]), rad(p.torse[2]), 'YXZ');
  _q.setFromEuler(_e).invert();
  _e.set(rad(tangage), rad(lacet), rad(roulis), 'YXZ');
  _q2.setFromEuler(_e);
  _q.multiply(_q2);
  _e.setFromQuaternion(_q, 'YXZ');
  p.cou = [deg(_e.x), deg(_e.y), deg(_e.z)];
}

/** Bras guidé vers une cible (repère de la pose), écrasement et carrure du buste compris. */
function brasVers(p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose {
  const sx = cote === 0 ? 1 : -1;
  _mi.copy(matTorseS(p)).invert();
  const Tg = new THREE.Vector3(...cible).applyMatrix4(_mi);
  const P = new THREE.Vector3(...pole).transformDirection(_mi);
  const S = new THREE.Vector3(sx * G.epaule[0], G.epaule[1], G.epaule[2]);
  const L1 = G.bras1, L2 = G.bras2;
  const dir = Tg.clone().sub(S);
  const d = clamp(dir.length(), 0.08, L1 + L2 - 0.002);
  const t = dir.normalize();
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const n = P.clone().sub(t.clone().multiplyScalar(P.dot(t)));
  if (n.lengthSq() < 1e-6) n.set(0, -1, 0).sub(t.clone().multiplyScalar(-t.y));
  n.normalize();
  const u = t.clone().multiplyScalar(Math.cos(a)).add(n.clone().multiplyScalar(Math.sin(a)));
  const Tc = S.clone().add(t.clone().multiplyScalar(d));
  const El = S.clone().add(u.clone().multiplyScalar(L1));
  const w = Tc.clone().sub(El).normalize();
  const phi = Math.acos(clamp(u.dot(w), -1, 1));
  const yL = u.clone().negate();
  let zL = w.clone().sub(u.clone().multiplyScalar(w.dot(u)));
  if (zL.lengthSq() < 1e-6) zL = n.clone().negate();
  zL.normalize();
  const xL = new THREE.Vector3().crossVectors(yL, zL).normalize();
  _m.makeBasis(xL, yL, zL);
  _q.setFromRotationMatrix(_m);
  return { q: [_q.x, _q.y, _q.z, _q.w], coude: -deg(phi), doigt };
}

const CHEVILLE = 0.26; // genou → cheville (la semelle est 0,04 plus bas)
/**
 * Jambe guidée : la semelle se pose sur `sol` (repère de la pose). `piedAbs` = inclinaison du pied par rapport au sol
 * (0 = à plat, > 0 = talon levé, il pousse sur les orteils).
 */
function jambeVers(p: Pose, cote: 0 | 1, sol: V3, piedAbs = 0): JambePose {
  const sx = cote === 0 ? 1 : -1;
  const L1 = G.cuisse, L2 = CHEVILLE;
  const dx = sol[0] - sx * G.hancheX, dy = sol[1] + 0.04 - p.hanche, dz = sol[2];
  const d = clamp(Math.hypot(dx, dy, dz), 0.14, L1 + L2 - 0.003);
  const gam = Math.asin(clamp(dx / d, -0.85, 0.85));
  const alpha = Math.atan2(-dz, -dy); // > 0 : la cheville est derrière la hanche
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const c = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  const th = deg(alpha - a), genou = 180 - deg(c);
  return { r: [th, 0, deg(gam)], genou, pied: piedAbs - (th + genou) };
}
function pieds(p: Pose, gauche: V3, droit: V3, pg = 0, pd = 0) {
  p.jambes = [jambeVers(p, 0, enP(p, gauche), pg), jambeVers(p, 1, enP(p, droit), pd)];
}

/** Direction intermédiaire entre deux directions unitaires, le long du grand arc (t de 0 à 1). */
function arc3(a: V3, b: V3, t: number): V3 {
  const th = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  if (th < 1e-4) return a;
  const k = 1 / Math.sin(th);
  return unit(add(mul(a, Math.sin((1 - t) * th) * k), mul(b, Math.sin(t * th) * k)));
}
/** Quaternion qui amène l'axe +Y d'un objet sur `dir`. */
function qAxe(dir: V3): Quat {
  _q.setFromUnitVectors(_v.set(0, 1, 0), new THREE.Vector3(...unit(dir)));
  return [_q.x, _q.y, _q.z, _q.w];
}
/** Quaternion d'un repère donné par son axe +Y et son axe +Z approché. */
function qBase(y: V3, zApprox: V3): Quat {
  const Y = new THREE.Vector3(...unit(y));
  const X = new THREE.Vector3().crossVectors(Y, new THREE.Vector3(...zApprox)).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  _m.makeBasis(X, Y, Z);
  _q.setFromRotationMatrix(_m);
  return [_q.x, _q.y, _q.z, _q.w];
}
const qX = (angle: number): Quat => {
  _e.set(rad(angle), 0, 0, 'YXZ');
  _q.setFromEuler(_e);
  return [_q.x, _q.y, _q.z, _q.w];
};

/** Pose symétrique (gauche ↔ droite) : sert aux gestes qu'on veut voir du côté de la caméra. */
function miroir(p: Pose): Pose {
  const mv = (v: V3): V3 => [-v[0], v[1], v[2]];
  const mr = (r: V3): V3 => [r[0], -r[1], -r[2]];
  const mq = (q: Quat): Quat => [q[0], -q[1], -q[2], q[3]];
  const bras = (b: BrasPose): BrasPose => ({ ...b, q: mq(b.q) });
  const jambe = (j: JambePose): JambePose => ({ ...j, r: mr(j.r) });
  const reperes: Record<string, V3> = {};
  for (const k of Object.keys(p.reperes ?? {})) reperes[k] = mv((p.reperes as Record<string, V3>)[k]);
  return {
    ...p,
    pos: mv(p.pos),
    rot: mr(p.rot),
    torse: mr(p.torse),
    cou: mr(p.cou),
    bras: [bras(p.bras[1]), bras(p.bras[0])],
    jambes: [jambe(p.jambes[1]), jambe(p.jambes[0])],
    regard: [-p.regard[0], p.regard[1]],
    particules: p.particules.map((q) => ({ ...q, p: mv(q.p) })),
    objets: (p.objets ?? []).map((ob) => ({ ...ob, p: mv(ob.p), q: mq(ob.q) })),
    reperes,
  };
}

// ——— Instants des gestes répétés ———
/** Instants (images locales) d'un geste répété : la liste donnée, sinon premier, premier + période, … jusqu'un peu après f. */
export function instantsDe(instants: number[] | undefined, premier: number, periode: number, f: number): number[] {
  if (instants) return instants;
  const out: number[] = [];
  for (let t = premier; t <= f + 2 * periode; t += periode) out.push(t);
  return out;
}
/** Instants des à-coups d'un haleur (série régulière si `instants` est absent). */
export const aCoupsTire = (f: number, instants?: number[], periode = TIRE_PERIODE) => instantsDe(instants, TIRE_PREMIER, periode, f);
/** Instants des coups de maillet. */
export const coupsTaille = (f: number, instants?: number[], periode = TAILLE_PERIODE) => instantsDe(instants, TAILLE_PREMIER, periode, f);
/** Instants des coups de pic. */
export const coupsPic = (f: number, instants?: number[], periode = PIC_PERIODE) => instantsDe(instants, PIC_PREMIER, periode, f);
/** Instants des appuis sur le levier. */
export const appuisLevier = (f: number, instants?: number[], periode = LEVIER_PERIODE) => instantsDe(instants, LEVIER_PREMIER, periode, f);

/**
 * Avance (blocs, le long de +Z du personnage) d'un haleur, de sa corde et donc du traîneau : `pas` par à-coup,
 * gagné en TIRE_ELAN images à partir de chaque instant. La même loi sert au convoi.
 */
export function avanceCorde(f: number, instants?: number[], pas = TIRE_PAS, periode = TIRE_PERIODE): number {
  let s = 0;
  for (const t of aCoupsTire(f, instants, periode)) s += E.out(clamp((f - t) / TIRE_ELAN, 0, 1));
  return pas * s;
}

// ——— Marche ———
/** Jambes d'un marcheur d'après la distance parcourue : le pied d'appui recule exactement à la vitesse du corps (il ne patine pas). */
function jambesMarche(p: Pose, dist: number, ampl = 1, ecartZ = 0) {
  const L = MARCHE_LONGUEUR * ampl;
  const ph = (((dist / (2 * MARCHE_LONGUEUR)) % 1) + 1) % 1;
  const pied = (u: number): { z: number; y: number; a: number } => {
    if (u < 0.5) {
      const t = u / 0.5;
      return { z: L / 2 - L * t, y: 0, a: t > 0.75 ? (30 * (t - 0.75)) / 0.25 : 0 };
    }
    const t = (u - 0.5) / 0.5;
    return { z: -L / 2 + L * t - (L * Math.sin(2 * Math.PI * t)) / Math.PI, y: 0.085 * ampl * Math.sin(Math.PI * t), a: t < 0.3 ? 30 * (1 - t / 0.3) : t > 0.7 ? (-14 * (t - 0.7)) / 0.3 : 0 };
  };
  const g = pied(ph), d = pied((ph + 0.5) % 1);
  p.hanche = lerp(0.6, 0.571 + 0.028 * Math.abs(Math.sin(2 * Math.PI * ph)), ampl);
  pieds(p, [0.13, g.y, g.z + ecartZ * (1 - ampl)], [-0.13, d.y, d.z - ecartZ * (1 - ampl)], g.a * ampl, d.a * ampl);
  return ph;
}

function poseMarche(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const ph = jambesMarche(p, MARCHE_VITESSE * f);
  const c = Math.cos(2 * Math.PI * ph), s2 = Math.sin(4 * Math.PI * ph);
  p.torse = [5 + 1.5 * s2, -7 * c, 2.5 * Math.sin(2 * Math.PI * ph)];
  p.sT = 1 + 0.025 * s2;
  couVers(p, p.regard[0] * 14 + 4 * noise(seed + 'cy', f / 40), 2 - 6 * p.regard[1] + 2.5 * Math.sin(4 * Math.PI * ph - 0.9), 2 * noise(seed + 'cz', f / 33));
  // bras en balancier, opposés aux jambes, coude qui se plie vers l'avant
  p.bras = [brasFK([26 * c, 0, 7], -16 - 14 * Math.max(0, -c)), brasFK([-26 * c, 0, -7], -16 - 14 * Math.max(0, c))];
  p.pagne = 11 * Math.sin(4 * Math.PI * ph - 1.1);
  p.expr = 'neutre';
  p.bouche = noise(seed + 'b', f / 50) > 0.3 ? 'sourire' : 'neutre';
  return p;
}

// ——— Tire une corde par à-coups ———
function poseTire(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const c = o.cote ?? 1;
  const pas = o.pas ?? TIRE_PAS;
  const ts = aCoupsTire(f, o.instants, o.periode);
  const av = avanceCorde(f, o.instants, pas, o.periode);
  let antic = 0, effort = 0, ecrase = 0, choc = 0, ho = false, cri = false;
  for (const t of ts) {
    const u = f - t;
    if (u < -14 || u > 44) continue;
    ecrase = Math.max(ecrase, u < 0 ? 0 : kf(u, [[0, 0], [3, 1, E.out], [11, 0]]));
    antic = Math.max(antic, u < 0 ? kf(u, [[-12, 0], [-4, 1], [0, 0.5, E.in]]) : kf(u, [[0, 0.5], [2, 0, E.out]]));
    effort = Math.max(effort, u < 0 ? 0 : kf(u, [[0, 0], [3, 1, E.out], [9, 1], [22, 0]]));
    choc += wobble(f, t + 3, 1, 2.6, 5.5);
    if (u >= -11 && u < -1) ho = true;
    if (u >= -1 && u <= 9) cri = true;
  }
  // pieds : plantés pendant l'élan (les jambes poussent et se tendent), puis un petit pas chacun pour se replacer
  const pasPied = (retard: number) => {
    let z = 0, y = 0;
    for (const t of ts) {
      const k = clamp((f - t - retard) / 6, 0, 1);
      z += pas * E.inOut(k);
      if (k > 0 && k < 1) y = Math.max(y, 0.07 * Math.sin(Math.PI * k));
    }
    return { z: z - av, y };
  };
  const ar = pasPied(8), avt = pasPied(14);
  const pres: 0 | 1 = c > 0 ? 0 : 1, loin: 0 | 1 = c > 0 ? 1 : 0;
  // arc-bouté : les hanches assez hautes pour qu'on voie ses jambes sous le pagne, le poids porté vers l'avant pendant l'élan,
  // la jambe arrière qui se tend loin derrière (une diagonale du pied arrière à la tête, pas un homme accroupi)
  p.pos = [c * 0.04, 0, 0.03 + 0.05 * effort - 0.02 * antic];
  p.hanche = 0.53 + 0.03 * antic - 0.045 * effort + 0.012 * choc + 0.004 * p.respire;
  const penche = 28 - 9 * antic + 15 * effort + 3 * choc + 1.5 * noise(seed + 'tx', f / 30);
  p.torse = [penche, c * (20 + 5 * effort) + 2 * noise(seed + 'ty', f / 44), -c * 3];
  p.sT = 1 + 0.07 * antic - 0.14 * ecrase + 0.035 * choc + 0.008 * p.respire;
  const jp: [JambePose, JambePose] = [p.jambes[0], p.jambes[1]];
  jp[pres] = jambeVers(p, pres, enP(p, [c * 0.15, ar.y, -0.24 + ar.z]), 12 + 22 * effort);
  jp[loin] = jambeVers(p, loin, enP(p, [-c * 0.15, avt.y, 0.17 + avt.z]), 0);
  p.jambes = jp;
  // mains sur la corde : fixes dans le repère qui avance (la corde est droite)
  const mAv: V3 = [c * CORDE.x, CORDE.y, CORDE.avant], mAr: V3 = [c * CORDE.x, CORDE.y, CORDE.arriere];
  const bras: [BrasPose, BrasPose] = [p.bras[0], p.bras[1]];
  bras[pres] = brasVers(p, pres, enP(p, mAr), [c * 0.7, -0.2, -1]);
  bras[loin] = brasVers(p, loin, enP(p, mAv), [-c * 0.3, -1, 0.3]);
  p.bras = bras;
  p.reperes = { cordeAvant: mAv, cordeArriere: mAr };
  // tête : relevée sur le « ho… », plongée dans l'effort ; le meneur se retourne vers l'équipe
  const lacet = o.meneur ? c * 58 * antic : p.regard[0] * 10;
  couVers(p, lacet + 3 * noise(seed + 'cy', f / 36), 4 - 12 * antic + 7 * effort - (o.meneur && cri ? 12 : 0) + 3 * choc, -c * 2 + 2 * noise(seed + 'cz', f / 41));
  p.couAvance = 0.02 + 0.03 * effort;
  if (effort > 0.35) {
    p.expr = 'effort';
    p.bouche = 'serre';
    p.regard = [0, 0];
  } else {
    p.expr = 'digne';
    p.bouche = antic > 0.4 ? 'ouvert' : 'neutre';
  }
  if (o.meneur) {
    if (ho) p.bouche = 'O';
    if (cri) {
      p.expr = 'effort';
      p.bouche = 'cri';
    }
  }
  p.pagne = 14 * choc - 6 * antic;
  if (o.effets !== false)
    for (const t of ts) {
      const z0 = avanceCorde(t, o.instants, pas, o.periode);
      p.particules.push(...gerbe(f, t + 1, `${seed}tire${t}`, { n: 5, o: [c * 0.15, 0.03, z0 - 0.22], etal: [0.08, 0.01, 0.06], vh: [0.3, 0.9], vy: [0.3, 0.9], dir: [140, 220], g: 2.2, frein: 3, taille: [0.035, 0.07], couleurs: POUSSIERE, vie: 16 }));
    }
  return p;
}

// ——— Pèse de tout son poids sur un levier ———
/** Angle du levier (degrés au-dessus de l'horizontale, côté mains) : haut au repos, il s'abat à chaque appui. */
export function angleLevier(f: number, instants?: number[], tient = LEVIER_TIENT, periode = LEVIER_PERIODE): number {
  const { haut, bas } = LEVIER_ANGLES;
  // chaque appui apporte sa part (anticipation, poids) et on garde la plus forte : deux appuis rapprochés (« ho… hisse »)
  // s'enchaînent sans que la poutre saute d'une courbe à l'autre
  let antic = 0, poids = 0, vib = 0;
  for (const t of appuisLevier(f, instants, periode)) {
    const u = f - t;
    if (u < -12 || u > tient + 40) continue;
    antic = Math.max(antic, kf(u, [[-12, 0], [-4, 1, E.out], [0, 0.6], [3, 0]]));
    poids = Math.max(poids, kf(u, [[0, 0], [4, 1, E.in], [4 + tient, 1], [16 + tient, 0]]));
    if (u >= 4 && u < 4 + tient) vib += wobble(f, t + 4, 4, 3, 6);
    if (u >= 16 + tient) vib += wobble(f, t + 16 + tient, -2, 3, 7);
    // tant qu'il pèse dessus, il donne de petits coups de reins : la poutre plie et se redresse (jamais figée)
    if (u >= 8 && u < 4 + tient) vib += 1.1 * coupsDeReins(u, tient);
  }
  return haut + 0.8 * Math.sin(f / 9) * (1 - poids) + 5 * antic * (1 - poids) - (haut - bas) * poids + vib;
}
/** Petits coups de reins de l'homme couché sur la poutre (−1..1), u = images depuis l'appui ; s'éteint avant qu'il relâche. */
const coupsDeReins = (u: number, tient: number) => (u >= 8 && u < 4 + tient ? Math.sin(((u - 8) * Math.PI) / 4.5) * Math.min(1, (4 + tient - u) / 4) : 0);
/** Levée du bec du levier, 0 (au repos) → 1 (poutre abaissée) : le bloc se soulève d'autant. */
export function leveeLevier(f: number, instants?: number[], tient = LEVIER_TIENT, periode = LEVIER_PERIODE): number {
  return clamp((LEVIER_ANGLES.haut - angleLevier(f, instants, tient, periode)) / (LEVIER_ANGLES.haut - LEVIER_ANGLES.bas), 0, 1.2);
}
/** Point de la poutre à la distance r du point d'appui, côté mains (dessus de la poutre si `dessus`). */
function pointLevier(r: number, angle: number, dessus = false, ap: V3 = LEVIER_APPUI): V3 {
  const a = rad(angle), s = dessus ? LEVIER.section : 0;
  return [ap[0], ap[1] + r * Math.sin(a) + s * Math.cos(a), ap[2] - r * Math.cos(a) + s * Math.sin(a)];
}
/** Point d'appui du levier (repère du personnage) pour une hauteur d'appui donnée (option `appuiY`). */
export const appuiLevier = (appuiY: number = LEVIER_APPUI[1]): V3 => [LEVIER_APPUI[0], appuiY, LEVIER_APPUI[2]];
function poseLevier(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const tient = o.tient ?? LEVIER_TIENT;
  const angle = angleLevier(f, o.instants, tient, o.periode);
  const ap = appuiLevier(o.appuiY);
  const dy = ap[1] - LEVIER_APPUI[1]; // appui surélevé : quand il pèse sur la poutre, tout son corps est plus haut d'autant
  let antic = 0, poids = 0, choc = 0, retombe = 0, reins = 0;
  for (const t of appuisLevier(f, o.instants, o.periode)) {
    const u = f - t;
    if (u < -14 || u > tient + 40) continue;
    antic = Math.max(antic, kf(u, [[-12, 0], [-4, 1, E.out], [0, 0.8], [3, 0]]));
    poids = Math.max(poids, kf(u, [[0, 0], [4, 1, E.in], [4 + tient, 1], [15 + tient, 0]]));
    if (u >= 4) choc += wobbleCos(f, t + 4, 1, 3, 6);
    retombe += wobble(f, t + 15 + tient, 1, 2.6, 6);
    reins += coupsDeReins(u, tient);
  }
  // il saute, retombe de tout son poids sur le bout de la poutre : les bras tendus, le corps à l'horizontale, les pieds décollent
  p.hanche = 0.58 + 0.07 * antic + (0.1 + 0.8 * dy) * poids + 0.03 * choc - 0.04 * retombe + 0.03 * reins + 0.004 * p.respire;
  p.pos = [0, 0, -0.25 * poids - 0.03 * antic];
  p.torse = [24 - 8 * antic + 48 * poids + 4 * choc - 4 * reins + noise(seed + 'tx', f / 28), 3 * noise(seed + 'ty', f / 40), 2 * choc];
  p.sT = 1 + 0.09 * antic - 0.16 * Math.max(0, choc) * poids - 0.06 * retombe - 0.05 * Math.max(0, -reins) + 0.008 * p.respire;
  const bat = Math.sin(f * 0.55); // les jambes battent l'air
  const sol = (sx: number, z0: number): V3 => [sx * (0.15 + 0.05 * poids), poids * (0.2 + 0.8 * dy + 0.07 * bat * sx) + 0.02 * antic, lerp(z0, -0.5 - 0.06 * bat * sx, poids)];
  pieds(p, sol(1, 0.1), sol(-1, -0.12), 24 * antic + 35 * poids, 24 * antic + 35 * poids);
  const mg = pointLevier(1.36, angle, true, ap), md = pointLevier(1.18, angle, true, ap);
  p.bras = [brasVers(p, 0, enP(p, [mg[0] + 0.03, mg[1] + 0.05, mg[2]]), [1, 0.2, -0.6]), brasVers(p, 1, enP(p, [md[0] - 0.03, md[1] + 0.05, md[2]]), [-1, 0.2, -0.6])];
  couVers(p, p.regard[0] * 8 * (1 - poids), 8 - 10 * antic - 2 * poids + 4 * choc, 3 * choc);
  p.couAvance = 0.03 * poids;
  if (poids > 0.3) {
    p.expr = 'effort';
    p.bouche = Math.floor(f / 5) % 3 === 0 ? 'grimace' : 'serre';
    p.regard = [0, 0];
  } else if (antic > 0.3) {
    p.expr = 'surpris';
    p.bouche = 'O';
  } else {
    p.expr = 'digne';
    p.bouche = retombe !== 0 && Math.abs(retombe) > 0.05 ? 'ouvert' : 'neutre';
  }
  p.pagne = -18 * poids + 12 * choc * poids + 10 * retombe;
  p.objets = [{ type: 'levier', p: ap, q: qX(angle) }];
  const a = rad(angle);
  p.reperes = { levierAppui: ap, levierBec: [ap[0], ap[1] - LEVIER.bec * Math.sin(a), ap[2] + LEVIER.bec * Math.cos(a)], levierBout: pointLevier(LEVIER.arriere, angle, false, ap) };
  if (o.effets !== false)
    for (const t of appuisLevier(f, o.instants, o.periode))
      p.particules.push(...gerbe(f, t + 15 + tient, `${seed}lev${t}`, { n: 6, o: [0, 0.03, 0], etal: [0.18, 0.01, 0.12], vh: [0.3, 0.9], vy: [0.3, 0.8], g: 2.2, frein: 3, taille: [0.035, 0.07], couleurs: POUSSIERE, vie: 16 }));
  return p;
}

// ——— Dégage un traîneau vide : repart en tirant léger, d'une main ———
function poseDegage(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const c = o.cote ?? 1;
  const ph = jambesMarche(p, DEGAGE_VITESSE * f);
  const co = Math.cos(2 * Math.PI * ph), s2 = Math.sin(4 * Math.PI * ph);
  // il jette un coup d'œil derrière lui de temps en temps
  const arriere = clamp((noise(seed + 'arr', f / 34) - 0.25) / 0.18, 0, 1);
  const tourne = c * 55 * arriere;
  p.torse = [10 + 1.5 * s2, c * 14 - 4 * co, 2 * Math.sin(2 * Math.PI * ph)];
  p.sT = 1 + 0.025 * s2;
  couVers(p, tourne * 0.9 + p.regard[0] * 8, 3 + 2.5 * Math.sin(4 * Math.PI * ph - 0.9), 2 * noise(seed + 'cz', f / 33));
  const main: V3 = [c * CORDE_DEGAGE[0], CORDE_DEGAGE[1] + 0.012 * s2, CORDE_DEGAGE[2]];
  const pres: 0 | 1 = c > 0 ? 0 : 1, loin: 0 | 1 = c > 0 ? 1 : 0;
  const bras: [BrasPose, BrasPose] = [p.bras[0], p.bras[1]];
  bras[pres] = brasVers(p, pres, main, [c, -0.3, -0.8]);
  const sw = (pres === 0 ? -1 : 1) * 24 * co;
  bras[loin] = brasFK([sw, 0, -c * 8], -18 - 12 * Math.max(0, -sw / 24));
  p.bras = bras;
  p.reperes = { cordeAvant: main, cordeArriere: main };
  p.pagne = 11 * Math.sin(4 * Math.PI * ph - 1.1);
  p.expr = 'content';
  p.bouche = arriere > 0.5 ? 'ouvert' : 'sourire';
  return p;
}

// ——— Pousse un bloc seul (gag) ———
function posePousse(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const R = cle(o, POUSSE_CLES, 'recule'), P = cle(o, POUSSE_CLES, 'pousse'), Gl = cle(o, POUSSE_CLES, 'glisse'), K = cle(o, POUSSE_CLES, 'regard'), To = cle(o, POUSSE_CLES, 'toise');
  const tourne = o.tourne ?? 80;
  const cam = tourne >= 0 ? 1 : -1; // côté de la caméra
  const FZ = POUSSE.faceZ;
  const fx = o.effets !== false;
  // poids des phases
  const elan = sm(R, Math.max(R + 1, P - 5), f) * (1 - sm(P - 5, P, f)); // recul : il se ramasse
  const contact = sm(P - 4, P, f); // les mains sur la pierre
  const use = clamp((f - P) / Math.max(1, Gl - P), 0, 1) * contact; // la poussée l'aplatit peu à peu
  const chute = sm(Gl, Gl + 5, f); // il glisse
  const decolle = sm(K, K + 6, f); // il se décolle de la pierre, joues gonflées
  const toise = sm(To, To + 6, f);
  const pousse = contact * (1 - chute);
  const tremble = pousse * Math.sin(f * 2.3) * (0.6 + 0.4 * use);
  // hanches : debout → recul → arc-bouté → à plat ventre contre la pierre → redressé sur les bras
  let hz = lerp(-0.2, -0.64, sm(R, Math.max(R + 1, P - 5), f));
  hz = lerp(hz, lerp(-0.57, -0.5, use), contact);
  hz = lerp(hz, -0.35, chute) + 0.03 * decolle;
  let hy = 0.6 - 0.1 * elan;
  hy = lerp(hy, lerp(0.5, 0.44, use), contact);
  // pendant la joue écrasée il DÉGOULINE le long de la pierre (jamais une pose tenue une seconde sans bouger)
  hy = lerp(hy, 0.26, chute) - 0.09 * sm(Gl + 8, K, f) * (1 - decolle) + wobble(f, Gl + 5, -0.03, 3, 7) + 0.03 * decolle;
  let penche = 4 - 10 * elan;
  penche = lerp(penche, lerp(42, 52, use), contact);
  penche = lerp(penche, 50, chute) - 7 * decolle;
  p.hanche = hy + 0.004 * tremble;
  p.pos = [0, 0, hz];
  p.torse = [penche + 1.2 * tremble + wobble(f, P, 7, 3, 6) + wobble(f, Gl + 4, 5, 3, 6), cam * (4 + 24 * pousse + 10 * chute), 1.5 * tremble];
  p.sT = 1 + 0.07 * elan - 0.1 * contact * (1 - sm(P, P + 5, f)) - 0.06 * pousse * use + wobble(f, Gl + 4, -0.12, 3, 6) + wobble(f, K + 2, 0.09, 3, 6);
  // pieds : ils patinent (glissent en arrière, se replantent devant), puis filent d'un coup
  const patine = (dec: number): { z: number; y: number; a: number } => {
    const per = 8;
    const u = (((f - P + dec) % per) + per) % per;
    const z0 = -0.64 - 0.02 * use, z1 = -0.88 - 0.04 * use;
    if (u < 5) return { z: lerp(z0, z1, E.in(u / 5)), y: 0, a: 22 };
    const t = (u - 5) / 3;
    return { z: lerp(z1, z0, E.inOut(t)), y: 0.06 * Math.sin(Math.PI * t), a: 10 };
  };
  const pied = (sx: number, dec: number): { v: V3; a: number } => {
    const debout: V3 = [sx * 0.14, 0, lerp(-0.2, -0.66, sm(R + (sx > 0 ? 0 : 3), Math.max(R + 4, P - 5), f)) + sx * 0.05];
    const yPas = 0.05 * (sx > 0 ? Math.sin(Math.PI * sm(R, R + 5, f)) : Math.sin(Math.PI * sm(R + 3, R + 8, f)));
    const g = patine(dec);
    let v: V3 = mix3([debout[0], yPas, debout[2]], [sx * 0.16, g.y, g.z], sm(P - 3, P + 2, f));
    let a = lerp(0, g.a, sm(P - 3, P + 2, f));
    // couché : ses pieds grattent encore le sol, l'un après l'autre
    const couche: V3 = [sx * 0.2, 0.05, -0.86 + 0.07 * Math.max(0, Math.sin((f - Gl) * 0.8 + sx)) * (1 - decolle)];
    v = mix3(v, couche, chute);
    a = lerp(a, 62, chute);
    return { v, a };
  };
  const pg = pied(1, 0), pd = pied(-1, 4);
  pieds(p, pg.v, pd.v, pg.a, pd.a);
  // tête : face au bloc → joue écrasée contre la pierre (tête tournée vers la caméra) → regard caméra → toise le bloc
  const lacet = lerp(lerp(lerp(cam * 24 * pousse, cam * 90, chute), tourne, decolle), cam * 12, toise);
  const tang = lerp(lerp(lerp(10 - 2 * pousse - 14 * elan, 0, chute), -3, decolle), kf(f, [[To, 0], [To + 7, -22, E.out], [To + 16, -22], [To + 26, 14], [To + 40, 4]]), toise);
  couVers(p, lacet + wobble(f, K + 3, 6, 2.6, 6), tang, lerp(0, cam * -4, chute) * (1 - decolle));
  p.couAvance = lerp(0.02 - 0.03 * pousse, 0.1, chute) - 0.08 * decolle;
  const ecr = chute * (1 - decolle);
  const plat = 1 - ecr * (0.17 - wobbleCos(f, Gl + 5, 0.1, 3.2, 7));
  p.teteS = [plat + wobble(f, K + 1, 0.1, 3, 7), 1 / Math.sqrt(plat), 1 / Math.sqrt(plat)];
  // bras : mains à plat sur la pierre (elles tremblent), puis bras en croix contre la face, puis il se repousse
  const mainZ = FZ - 0.065;
  const main = (sx: number): V3 => {
    const repos: V3 = [sx * 0.33, 0.72 - 0.08 * elan, hz + 0.1 - 0.2 * elan];
    const sur: V3 = [sx * 0.19, 0.84 - 0.1 * use + 0.006 * tremble * sx, mainZ];
    const croix: V3 = [sx * 0.42, 0.74 - 0.08 * sm(Gl + 5, K, f), mainZ];
    const appuye: V3 = [sx * 0.3, 0.66, mainZ];
    return mix3(mix3(mix3(repos, sur, contact), croix, chute), appuye, decolle);
  };
  p.bras = [brasVers(p, 0, enP(p, main(1)), [1, -0.2 - 0.6 * chute, -0.7]), brasVers(p, 1, enP(p, main(-1)), [-1, -0.2 - 0.6 * chute, -0.7])];
  // visage
  if (f < R) {
    p.expr = 'digne';
    p.bouche = 'coin';
  } else if (f < P - 3) {
    p.expr = 'concentre';
    p.bouche = 'langue';
  } else if (f < Gl) {
    p.expr = 'effort';
    p.bouche = Math.floor((f - P) / 6) % 3 === 2 ? 'grimace' : 'serre';
  } else if (f < Gl + 3) {
    p.expr = 'surpris';
    p.bouche = 'O';
  } else if (f < K + 2) {
    p.expr = cam > 0 ? 'ecraseG' : 'ecraseD';
    p.bouche = cam > 0 ? 'traversG' : 'traversD';
    // un œil qui cligne tout seul : il n'est pas figé
    if ((f - Gl) % 22 > 18) p.paupiere = 2;
  } else if (f < To) {
    p.expr = 'gonfle';
    p.bouche = 'boude';
    p.joues = clamp(kf(f, [[K + 1, 0], [K + 6, 1.15, E.out], [K + 10, 1]]) + wobble(f, K + 16, 0.14, 2.2, 5), 0, 1.3);
    // deux clignements bien visibles
    const c1 = K + 12, c2 = K + 19;
    p.paupiere = ((f >= c1 && f < c1 + 3) || (f >= c2 && f < c2 + 3) ? 2 : 0) as Paupiere;
  } else {
    p.expr = 'plisse';
    p.bouche = 'moue';
    p.joues = clamp(1 - (f - To) / 5, 0, 1);
    p.regard = [0, f < To + 18 ? 1 : f < To + 30 ? -1 : 0];
  }
  if (f < To) p.regard = [0, 0];
  p.pagne = 12 * wobble(f, Gl + 3, 1, 2.4, 5) - 10 * pousse;
  p.reperes = { joue: [0, 0.9, FZ], mains: [0, 0.8, FZ] };
  if (fx) {
    // poussière : chaque pied qui dérape, puis la grande glissade
    const k0 = Math.floor((f - P) / 4);
    for (let k = Math.max(0, k0 - 4); k <= k0; k++) {
      const t = P + 4 * k + 3;
      if (t >= Gl) break;
      const sx = k % 2 === 0 ? 1 : -1;
      p.particules.push(...gerbe(f, t, `${seed}pat${k}`, { n: 4, o: [sx * 0.16, 0.03, -0.9], etal: [0.05, 0.01, 0.05], vh: [0.5, 1.3], vy: [0.3, 0.9], dir: [150, 210], g: 2.4, frein: 3, taille: [0.035, 0.065], couleurs: POUSSIERE, vie: 14 }));
    }
    p.particules.push(...gerbe(f, Gl + 2, `${seed}glisse`, { n: 16, o: [0, 0.04, -0.8], etal: [0.25, 0.02, 0.12], vh: [0.6, 1.8], vy: [0.3, 1.1], dir: [130, 230], g: 2, frein: 3, taille: [0.045, 0.09], couleurs: POUSSIERE, vie: 24 }));
  }
  return p;
}

// ——— Coups répétés : 0 à l'impact, 1 outil levé ———
function levee(f: number, ts: number[], rebond: number, monte: number, descend: number): { s: number; impact: number; dernier: number; arme: number } {
  let prev = -1e9, next = 1e9;
  for (const t of ts) {
    if (t <= f) prev = Math.max(prev, t);
    else next = Math.min(next, t);
  }
  const u = f - prev, v = next - f;
  // l'outil reste une image de plus au contact (le coup se lit), puis rebondit et remonte
  const haut = u > 1e8 ? 1 : kf(u, [[0, 0], [1, 0.025], [3, rebond, E.out], [monte, 1]]);
  const bas = v >= descend ? 1 : (v / descend) ** 2;
  // arme : juste avant de frapper, l'outil monte encore un peu (anticipation), 0 → 1 → 0 sur les 6 images qui précèdent la descente
  const arme = v >= descend && v < descend + 6 && haut >= 1 ? Math.sin((Math.PI * (v - descend)) / 6) : 0;
  return { s: Math.min(haut, bas), impact: u > 1e8 ? 0 : Math.exp(-u / 3), dernier: prev, arme };
}

// ——— Taille au ciseau de cuivre et au maillet de bois ———
function poseTaille(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const cote = o.cote ?? -1;
  // la pose est écrite pour un droitier (maillet à droite, ciseau à gauche) ; cote = +1 la retourne
  const cible: V3 = o.cible ? [-cote * o.cible[0], o.cible[1], o.cible[2]] : TAILLE_CIBLE;
  const ts = coupsTaille(f, o.instants, o.periode);
  const lv = levee(f, ts, 0.28, 9, 3);
  const { impact, dernier } = lv;
  const s = lv.s + 0.14 * lv.arme;
  // tout le geste se joue dans un plan DEVANT la poitrine, sous le menton : il se lit de face comme de trois quarts
  const d = unit([0.84, -0.5, 0.1]); // axe du ciseau, de la tête vers la pointe
  const recul = 0.02 * wobbleCos(f, dernier, 1, 4, 9);
  const pointe = add(cible, mul(d, recul - 0.004));
  const teteCiseau = add(pointe, mul(d, -CISEAU.longueur));
  // corps : debout devant la pierre (genoux pliés si elle est basse), il encaisse chaque coup
  const h0 = clamp(cible[1] - 0.17, 0.32, 0.61);
  p.hanche = h0 - 0.035 * impact + 0.02 * s + 0.004 * p.respire;
  p.pos = [cible[0] - TAILLE_CIBLE[0], 0, cible[2] - TAILLE_CIBLE[2] - 0.2 * (0.61 - h0)];
  p.torse = [5 + 3 * impact - 4 * s + noise(seed + 'tx', f / 30), 9 - 13 * s + 6 * impact, -2 + 3 * s];
  p.sT = 1 + 0.06 * s + 0.05 * lv.arme - 0.13 * impact;
  pieds(p, add(p.pos, [0.2, 0, 0.1]), add(p.pos, [-0.2, 0, -0.08]));
  // maillet : s'abat de côté sur la tête du ciseau, remonte bien haut à côté de la tête (silhouette lisible)
  const mBas = unit([0.6, 0.78, 0.15]), mHaut = unit([-0.25, 1, 0]);
  const centre = add(teteCiseau, mul(d, -MAILLET.rayon));
  const hBas = add(centre, mul(mBas, -MAILLET.tete));
  const hHaut: V3 = [p.pos[0] - 0.62, h0 + 0.9, p.pos[2] + 0.2];
  const arc = Math.sin(Math.PI * s) * 0.08;
  const main = add(mix3(hBas, hHaut, s), [-arc, 0, arc * 0.5]);
  const axe = unit(mix3(mBas, mHaut, E.out(s)));
  const mainCiseau = add(pointe, mul(d, -0.31));
  p.bras = [brasVers(p, 0, enP(p, [mainCiseau[0], mainCiseau[1] + 0.02, mainCiseau[2] + 0.03]), [1, -0.6, -0.4]), brasVers(p, 1, enP(p, main), [-1, -0.2, -0.6])];
  // tête : tournée vers l'ouvrage, elle hoche à l'impact ; la langue sort entre deux coups
  couVers(p, 16 - 10 * s, 5 + 4 * impact - 5 * s, -3 + 4 * s);
  p.couAvance = -0.04;
  p.regard = [1, -1];
  if (impact > 0.5) {
    p.expr = 'effort';
    p.bouche = 'serre';
    p.paupiere = 2;
  } else {
    p.expr = 'concentre';
    p.bouche = 'langue';
  }
  p.pagne = 10 * wobble(f, dernier, 1, 3, 6);
  p.objets = [
    { type: 'ciseau', p: pointe, q: qAxe(mul(d, -1)) },
    { type: 'maillet', p: main, q: qAxe(axe) },
  ];
  p.reperes = { ciseauPointe: cible, ciseauTete: teteCiseau, maillet: add(main, mul(axe, MAILLET.tete)) };
  if (o.effets !== false)
    for (const t of ts)
      p.particules.push(...gerbe(f, t, `${seed}ecl${t}`, { n: 6, o: cible, etal: [0.02, 0.02, 0.02], vh: [0.5, 1.5], vy: [0.6, 1.8], dir: [20, 160], g: 7, taille: [0.025, 0.05], couleurs: ECLATS, vie: 15, sol: cible[1] - 0.5 }));
  return cote > 0 ? miroir(p) : p;
}

// ——— Entaille au pic à tête de pierre, à coups secs ———
function posePic(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const cote = o.cote ?? -1;
  const cible: V3 = o.cible ? [-cote * o.cible[0], o.cible[1], o.cible[2]] : PIC_CIBLE;
  const ts = coupsPic(f, o.instants, o.periode);
  const lv = levee(f, ts, 0.2, 7, 2);
  const { impact, dernier } = lv;
  const s = lv.s + 0.16 * lv.arme;
  const bas0 = unit([0, -1, 0]), av0 = unit([0, 0, 1]);
  const perp = (h: V3, v: V3): V3 => {
    const k = h[0] * v[0] + h[1] * v[1] + h[2] * v[2];
    return unit([v[0] - h[0] * k, v[1] - h[1] * k, v[2] - h[2] * k]);
  };
  // abattu : manche presque à l'horizontale, pointe plantée dans la saignée ; levé : par-dessus l'épaule, le buste tourné,
  // la tête de pierre à côté de la sienne (le manche ne passe jamais devant le visage)
  const hB = unit([0, -0.42, 0.91]), hH = unit([-0.4, 0.75, -0.52]);
  // le manche tourne sur un ARC régulier (et non en ligne droite entre les deux directions, ce qui le faisait basculer d'un
  // coup devant le visage au rebond) : à mi-course la tête de pierre passe au-dessus de l'épaule, du côté de l'outil
  const h = arc3(hB, hH, s); // le long du manche
  const k = unit(mix3(perp(h, bas0), perp(h, av0), s)); // vers la pointe
  const prof = clamp(cible[1], 0, 0.5); // plus la cible est basse, plus il se casse en deux
  const hancheBas = 0.46 + 0.2 * prof, hancheHaut = 0.57;
  p.pos = [cible[0] - PIC_CIBLE[0], 0, cible[2] - PIC_CIBLE[2] - 0.1];
  p.hanche = lerp(hancheBas, hancheHaut, s) - 0.03 * impact + 0.004 * p.respire;
  const gBas = add(add(cible, mul(hB, -PIC.manche)), mul(perp(hB, bas0), -PIC.pointe));
  const gHaut: V3 = [p.pos[0] - 0.22, hancheHaut + 0.68, p.pos[2] + 0.32];
  const bas = add(mix3(gBas, gHaut, s), [0, 0.014 * wobbleCos(f, dernier, 1, 4, 9), 0]);
  const haute = add(bas, mul(h, PIC.mains));
  p.torse = [lerp(50 - 30 * prof, 6, s) + 5 * impact + noise(seed + 'tx', f / 30), -40 * s + 2 * noise(seed + 'ty', f / 40), 3 * s];
  p.sT = 1 + 0.08 * s + 0.06 * lv.arme - 0.14 * impact;
  pieds(p, add(p.pos, [0.2, 0, 0.16]), add(p.pos, [-0.2, 0, -0.1]));
  p.bras = [brasVers(p, 0, enP(p, [bas[0] + 0.04, bas[1], bas[2]]), [1, -0.3, -0.6]), brasVers(p, 1, enP(p, [haute[0] - 0.04, haute[1], haute[2]]), [-1, -0.3, -0.6])];
  couVers(p, 8 * s + 3 * noise(seed + 'cy', f / 30), 12 + 6 * impact - 10 * s, 3 * s);
  p.couAvance = -0.02;
  p.regard = [0, -1];
  if (impact > 0.45) {
    p.expr = 'effort';
    p.bouche = 'serre';
  } else {
    p.expr = 'concentre';
    p.bouche = s > 0.7 ? 'ouvert' : 'neutre';
  }
  p.pagne = 12 * wobble(f, dernier, 1, 3, 6) + 10 * (1 - s);
  p.objets = [{ type: 'pic', p: bas, q: qBase(h, mul(k, -1)) }];
  p.reperes = { picPointe: add(add(bas, mul(h, PIC.manche)), mul(k, PIC.pointe)), picCible: cible };
  if (o.effets !== false)
    for (const t of ts)
      p.particules.push(...gerbe(f, t, `${seed}pic${t}`, { n: 7, o: [cible[0], cible[1] + 0.03, cible[2]], etal: [0.03, 0.01, 0.03], vh: [0.5, 1.4], vy: [0.8, 2], dir: [100, 260], g: 7, taille: [0.03, 0.055], couleurs: ECLATS, vie: 15, sol: cible[1] }));
  return cote > 0 ? miroir(p) : p;
}

// ——— Porteur : panier de pains sur l'épaule, il tend une jarre ———
/** Distance restant à parcourir avant l'arrêt (il ralentit sur les 10 dernières images). */
function resteAMarcher(tau: number): number {
  if (tau <= 0) return 0;
  return tau < 10 ? (MARCHE_VITESSE * tau * tau) / 20 : MARCHE_VITESSE * (tau - 5);
}
function posePorteur(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const c = o.cote ?? 1;
  const A = cle(o, PORTEUR_CLES, 'arrive'), Te = cle(o, PORTEUR_CLES, 'tend'), La = cle(o, PORTEUR_CLES, 'lache'), Re = cle(o, PORTEUR_CLES, 'reprend');
  const reste = resteAMarcher(A - f);
  const ampl = clamp(reste / 0.22, 0, 1);
  const ph = jambesMarche(p, -reste, ampl, 0.06);
  const s2 = Math.sin(4 * Math.PI * ph) * ampl;
  const arret = wobble(f, A, 1, 2.4, 5) * (A > 0 ? 1 : 0);
  const tend = sm(Te - 8, Te, f) * (1 - sm(La + 6, La + 16, f)) + sm(Re - 7, Re - 1, f) * (1 - sm(Re + 2, Re + 12, f));
  const tient = f < La || f >= Re;
  const w = noise(seed + 'poids', f / 50) * (1 - ampl);
  // il tend la jarre à bout de bras, sans se pencher sur l'autre (les deux grosses têtes ne doivent pas se toucher)
  p.pos = [0.015 * w, 0, 0.2 * tend];
  p.hanche += 0.004 * p.respire - 0.015 * Math.abs(arret) - 0.02 * tend;
  p.torse = [3 + 1.5 * s2 + 6 * tend + 4 * arret, -c * 8 * tend + 2 * noise(seed + 'ty', f / 44), -c * 4 + 1.2 * w];
  p.sT = 1 + 0.02 * s2 - 0.05 * arret + 0.008 * p.respire;
  // panier calé sur l'épaule, tenu d'une main levée ; la tête s'incline de l'autre côté
  const yEp = p.hanche + 0.645 + 0.012 * s2;
  const panier: V3 = [c * 0.57, yEp, 0.02 + 0.1 * tend];
  const pres: 0 | 1 = c > 0 ? 0 : 1, loin: 0 | 1 = c > 0 ? 1 : 0;
  const bras: [BrasPose, BrasPose] = [p.bras[0], p.bras[1]];
  bras[pres] = brasVers(p, pres, enP(p, [c * 0.79, yEp + 0.14, 0.06 + 0.1 * tend]), [c, -0.4, -0.3]);
  // jarre : portée contre la hanche, puis tendue
  const porte: V3 = [-c * 0.36, 0.84 + 0.012 * s2, 0.2];
  const but = jarreTendue(c);
  const jarre = add(mix3(porte, but, tend), [0, 0.04 * wobble(f, Te, 1, 2.6, 6) * (f < La ? 1 : 0), 0]);
  const mainJ: V3 = tient ? [jarre[0] - c * 0.12, jarre[1] - 0.1, jarre[2] - 0.08] : mix3([-c * 0.36, 0.7, 0.05], [but[0] - c * 0.12, but[1] - 0.1, but[2] - 0.08], tend);
  bras[loin] = brasVers(p, loin, enP(p, mainJ), [-c, -0.5, -0.4]);
  p.bras = bras;
  couVers(p, -c * 22 * tend + p.regard[0] * 10 * (1 - tend), 4 + 5 * tend + 2 * s2, -c * 7 + 3 * arret);
  p.expr = tend > 0.3 ? 'content' : 'neutre';
  p.bouche = tend > 0.3 ? (Math.floor(f / 7) % 2 ? 'sourire' : 'ouvert') : 'sourire';
  p.pagne = 11 * Math.sin(4 * Math.PI * ph - 1.1) * ampl + 12 * arret;
  const secoue = 5 * s2 + 9 * arret + 1.5 * noise(seed + 'pn', f / 12);
  p.objets = [{ type: 'panier', p: panier, q: qBase([-c * 0.12 + 0.02 * s2, 1, 0], [0, 0, 1]), secoue }];
  if (tient) p.objets.push({ type: 'jarre', p: jarre, q: qBase([0.06 * s2, 1, 0.12 * tend], [0, 0, 1]) });
  p.reperes = { jarre, panier };
  return p;
}

// ——— Boit à la jarre, à deux mains, tête en arrière ; s'essuie la bouche de l'avant-bras ———
function poseBoit(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const Pr = cle(o, BOIT_CLES, 'prend'), Bo = cle(o, BOIT_CLES, 'boit'), Fi = cle(o, BOIT_CLES, 'finBoit'), Es = cle(o, BOIT_CLES, 'essuie'), Re = cle(o, BOIT_CLES, 'rend');
  const prise = boitPrise(c);
  const vers = sm(Math.max(0, Pr - 8), Pr, f) * (1 - sm(Pr, Bo, f)); // tendu vers la jarre
  const leve = sm(Pr, Bo, f) * (1 - sm(Fi, Fi + 7, f)); // jarre aux lèvres
  const bu = clamp((f - Bo) / Math.max(1, Fi - Bo), 0, 1);
  const gorgee = leve > 0.9 ? Math.max(0, Math.sin(((f - Bo) * Math.PI) / 4)) : 0; // il avale
  const rend = sm(Re - 8, Re, f) * (1 - sm(Re + 3, Re + 12, f));
  const essuie = f >= Es ? clamp((f - Es) / 12, 0, 1) : 0;
  const frotte = f >= Es && f < Es + 14 ? 1 : 0;
  const soupir = wobble(f, Fi + 4, 1, 2.2, 5);
  const w = noise(seed + 'poids', f / 55);
  p.pos = [c * 0.04 * Math.max(vers, rend) + 0.012 * w, 0, 0.08 * Math.max(vers, rend)];
  p.hanche = 0.6 + 0.004 * p.respire + 0.012 * leve - 0.015 * soupir;
  pieds(p, add(p.pos, [0.15 - p.pos[0], 0, 0.05]), add(p.pos, [-0.15 - p.pos[0], 0, -0.06]));
  p.torse = [7 * Math.max(vers, rend) - 9 * leve - 4 * bu * leve + 2 * soupir, c * 32 * Math.max(vers, rend) + 2 * noise(seed + 'ty', f / 40), 1.2 * w];
  p.sT = 1 + 0.05 * leve - 0.05 * soupir + 0.012 * gorgee + 0.008 * p.respire;
  // tête : en arrière pour boire (de plus en plus), revient, se tourne un peu quand il s'essuie
  couVers(p, c * 48 * Math.max(vers, rend) - c * 10 * frotte * Math.sin(essuie * Math.PI), 4 - 30 * leve - 12 * bu * leve - 2 * gorgee + 5 * soupir, 2 * w);
  p.couAvance = 0.01;
  const bouche = pointTeteS(p, [0, -0.17, T / 2 + 0.03]);
  // jarre : prise → lèvres (col contre la bouche, fond en l'air) → poitrine → rendue
  const fondDir = unit([0, lerp(0.55, 0.9, bu), lerp(0.83, 0.44, bu)]);
  const auxLevres = add(add(bouche, p.pos), mul(fondDir, JARRE.haut + 0.005));
  const poitrine: V3 = [c * 0.18, 0.93, 0.36];
  let jarre = mix3(prise, auxLevres, sm(Pr, Bo, f));
  jarre = mix3(jarre, poitrine, sm(Fi, Fi + 7, f));
  jarre = mix3(jarre, prise, sm(Re - 8, Re, f));
  const axe = unit(mix3([0, 1, 0], mul(fondDir, -1), sm(Pr + 2, Bo, f) * (1 - sm(Fi, Fi + 7, f))));
  const tenue = f >= Pr && f < Re;
  // mains : les deux sur la panse ; puis la main du côté de la jarre la garde et l'autre avant-bras passe sur la bouche
  const pres: 0 | 1 = c > 0 ? 0 : 1, loin: 0 | 1 = c > 0 ? 1 : 0;
  const cibleJ = f < Pr ? mix3([c * 0.3, 0.75, 0.1], prise, sm(Math.max(0, Pr - 8), Pr, f)) : f < Re ? jarre : mix3(prise, [c * 0.33, 0.72, 0.05], sm(Re + 3, Re + 12, f));
  const cote1: V3 = [cibleJ[0] + c * 0.13, cibleJ[1] - 0.03, cibleJ[2]];
  const cote2: V3 = [cibleJ[0] - c * 0.13, cibleJ[1] - 0.03, cibleJ[2]];
  const repos2: V3 = [-c * 0.33, 0.72, 0.05];
  const b0 = add(bouche, p.pos);
  const passe: V3 = [b0[0] + c * lerp(0.2, -0.24, E.inOut(essuie)), b0[1] + 0.03, b0[2] + 0.1];
  const deuxMains = sm(Math.max(0, Pr - 6), Pr, f) * (1 - sm(Fi + 2, Fi + 8, f));
  let autre = mix3(repos2, cote2, deuxMains);
  autre = mix3(autre, passe, sm(Es - 5, Es, f) * (1 - sm(Es + 12, Es + 20, f)));
  const bras: [BrasPose, BrasPose] = [p.bras[0], p.bras[1]];
  bras[pres] = brasVers(p, pres, enP(p, cote1), [c, -0.6, -0.3]);
  bras[loin] = brasVers(p, loin, enP(p, autre), frotte ? [-c * 0.7, 0.7, 0.2] : [-c, -0.6, -0.3]);
  p.bras = bras;
  // visage
  if (f < Pr) {
    p.expr = 'emerveille';
    p.bouche = 'ouvert';
    p.regard = [c > 0 ? 1 : -1, 0];
  } else if (f < Fi + 3) {
    p.expr = 'content';
    p.bouche = 'aucune';
  } else if (f < Es) {
    p.expr = 'content';
    p.bouche = 'ouvert';
  } else if (frotte) {
    p.expr = 'content';
    p.bouche = 'aucune';
  } else {
    p.expr = 'content';
    p.bouche = 'sourire';
  }
  p.pagne = 8 * soupir;
  p.objets = tenue ? [{ type: 'jarre', p: jarre, q: qAxe(axe) }] : [];
  p.reperes = { jarre, prise };
  return p;
}

// ——— Debout près de la corde (base de « fierté » et de « mains sur les hanches ») ———
function debout(p: Pose, f: number, seed: string) {
  const w = noise(seed + 'poids', f / 55);
  p.pos = [0.015 * w, 0, 0];
  p.hanche = 0.605 + 0.004 * p.respire;
  pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.05]);
  return w;
}

// ——— Fierté : tête vers la caméra, regard droit, hochement bref, puis il reprend la corde ———
function poseFierte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const To = cle(o, FIERTE_CLES, 'tourne'), Ho = cle(o, FIERTE_CLES, 'hoche'), Re = cle(o, FIERTE_CLES, 'reprend');
  const tourne = o.tourne ?? 60;
  const c = o.cote ?? 1;
  const w = debout(p, f, seed);
  p.pos = [p.pos[0] - c * 0.03, 0, 0]; // un peu à l'écart de la corde : elle ne lui traverse ni le bras ni la hanche
  const tour = kf(f, [[To - 4, 0], [To, -0.14, E.out], [To + 7, 1.07, E.inOut], [To + 12, 1], [Re - 2, 1], [Re + 5, 0]]);
  const hoche = kf(f, [[Ho, 0], [Ho + 3, 1, E.out], [Ho + 6, -0.25], [Ho + 10, 0]]);
  const bombe = sm(To, To + 8, f) * (1 - sm(Re - 2, Re + 4, f));
  p.torse = [-2 - 8 * bombe + 3 * hoche, tourne * 0.22 * tour + 2 * noise(seed + 'ty', f / 44), 1.2 * w];
  p.sT = 1 + 0.09 * bombe + wobble(f, To + 6, 0.03, 2.6, 6) - 0.03 * Math.max(0, hoche) + 0.008 * p.respire;
  couVers(p, tourne * tour + wobble(f, To + 7, 4, 2.4, 6), -8 * bombe + 15 * hoche, 2 * tour);
  p.bras = [brasFK([8 + 3 * bombe, 0, 9 + 3 * bombe + p.respire], -14), brasFK([8 + 3 * bombe, 0, -9 - 3 * bombe - p.respire], -14)];
  // la main du côté de la corde ne la lâche pas (poing fermé dessus, à la hanche) : c'est SA corde, il la reprend d'un geste
  const mainCorde: V3 = [c * CORDE.x, CORDE.y + 0.01 * p.respire, 0.08];
  p.bras[c > 0 ? 0 : 1] = brasVers(p, c > 0 ? 0 : 1, enP(p, mainCorde), [c, -0.2, -0.9]);
  p.reperes = { cordeAvant: mainCorde, cordeArriere: mainCorde };
  // une fois tourné vers nous : yeux mi-clos, sourcil levé (« fier »), puis un sourire FERMÉ à partir du hochement.
  // (Tour 2, justesse : plus de grand sourire à dents ni de joues rouges sur « pas des esclaves » : c'était l'image rose que
  // le storyboard écarte — « mobilisés » reste une contrainte débattue. Les bouches fermées de l'ouvrier ont maintenant un
  // liseré clair sous la lèvre : elles se lisent sur une peau sombre.)
  const fier = f >= To + 7 && f < Re + 4;
  p.expr = fier ? 'fier' : 'digne';
  p.bouche = !fier ? 'neutre' : f >= Ho + 4 ? 'sourire' : 'coin';
  p.regard = [0, 0];
  // il ferme les yeux le temps du hochement
  if (f >= Ho + 1 && f < Ho + 5) p.paupiere = 2;
  p.pagne = 6 * wobble(f, To + 5, 1, 2.4, 5);
  if (f < Re) return p;
  // reprend la corde : un petit pas, les mains retrouvent leur place
  const t = E.inOut(clamp((f - Re) / 12, 0, 1));
  const q = poseTire(f - Re - 12, seed, { ...o, instants: [], effets: false });
  const m = mixPose(p, q, t);
  m.hanche += 0.03 * Math.sin(Math.PI * t);
  return m;
}

// ——— Lâche la corde, mains sur les hanches, lève la tête vers le haut de la pyramide ———
function poseMainsHanches(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const La = cle(o, MAINS_HANCHES_CLES, 'lache'), Ha = cle(o, MAINS_HANCHES_CLES, 'hanches'), Le = cle(o, MAINS_HANCHES_CLES, 'leve');
  const w = debout(p, f, seed);
  const leve = kf(f, [[Le - 3, 0], [Le, -0.12, E.out], [Le + 8, 1.08], [Le + 14, 1]]);
  const pose = wobble(f, Ha, 1, 2.6, 6);
  p.torse = [-3 - 5 * leve + 3 * pose + noise(seed + 'tx', f / 40), (o.tourne ?? 0) * 0.2 * leve + 3 * noise(seed + 'ty', f / 50), 1.6 * w];
  p.sT = 1 + wobble(f, La + 5, 0.07, 2.4, 5) + 0.03 * leve + 0.01 * p.respire;
  p.hanche += 0.012 * leve;
  const mains = sm(La + 2, Ha, f);
  const hanche = (sx: number): V3 => mix3([sx * 0.36, 0.72, 0.05], [sx * 0.3, 0.8 + 0.012 * pose, 0.0], mains);
  p.bras = [brasVers(p, 0, enP(p, hanche(1)), [1, 0.1, -0.5]), brasVers(p, 1, enP(p, hanche(-1)), [-1, 0.1, -0.5])];
  couVers(p, (o.tourne ?? 0) * leve + 5 * noise(seed + 'cy', f / 38) * leve, -30 * leve + 2 * noise(seed + 'cx', f / 30), 3 * noise(seed + 'cz', f / 45) + 2 * w);
  p.expr = leve > 0.5 ? 'neutre' : 'digne';
  p.bouche = f >= Le + 4 && f < Le + 30 ? 'ouvert' : 'neutre';
  p.regard = [0, leve > 0.4 ? 1 : 0];
  p.pagne = 8 * wobble(f, La + 4, 1, 2.4, 5);
  if (f >= Ha) return p;
  // il vient de la corde : il se redresse en s'étirant
  const q = poseTire(f, seed, { ...o, instants: [], effets: false });
  return mixPose(q, p, sm(La, Math.max(La + 1, Ha - 2), f));
}

// ——— Mélange de deux poses (enchaînements sans saut) ———
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
/** Pose intermédiaire entre a (t = 0) et b (t = 1) : angles et longueurs fondus, visage et objets pris du plus proche. */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const d = t < 0.5 ? a : b;
  const bras = (i: 0 | 1): BrasPose => {
    _qa.set(...a.bras[i].q);
    _qb.set(...b.bras[i].q);
    _qa.slerp(_qb, t);
    return { q: [_qa.x, _qa.y, _qa.z, _qa.w], coude: lerp(a.bras[i].coude, b.bras[i].coude, t), doigt: d.bras[i].doigt };
  };
  const jambe = (i: 0 | 1): JambePose => ({ r: mix3(a.jambes[i].r, b.jambes[i].r, t), genou: lerp(a.jambes[i].genou, b.jambes[i].genou, t), pied: lerp(a.jambes[i].pied ?? 0, b.jambes[i].pied ?? 0, t) });
  return {
    ...d,
    pos: mix3(a.pos, b.pos, t),
    rot: mix3(a.rot, b.rot, t),
    s: lerp(a.s, b.s, t),
    hanche: lerp(a.hanche, b.hanche, t),
    torse: mix3(a.torse, b.torse, t),
    sT: lerp(a.sT, b.sT, t),
    respire: lerp(a.respire, b.respire, t),
    couAvance: lerp(a.couAvance, b.couAvance, t),
    cou: mix3(a.cou, b.cou, t),
    bras: [bras(0), bras(1)],
    jambes: [jambe(0), jambe(1)],
    sac: lerp(a.sac, b.sac, t),
    joues: lerp(a.joues ?? 0, b.joues ?? 0, t),
    teteS: mix3(a.teteS ?? [1, 1, 1], b.teteS ?? [1, 1, 1], t),
    pagne: lerp(a.pagne ?? 0, b.pagne ?? 0, t),
    particules: [...a.particules, ...b.particules],
    anneaux: [...a.anneaux, ...b.anneaux],
  };
}

// ——— Aiguillage ———
const NOUVELLES: ActionOuvrier[] = ['marche', 'tireCorde', 'levier', 'degage', 'pousseBloc', 'taille', 'pic', 'porteur', 'boit', 'fierte', 'mainsHanches'];
const estNouvelle = (a: ActionHumain): a is ActionOuvrier => (NOUVELLES as string[]).includes(a);

/** Pose complète d'une action (anciennes et nouvelles) à l'image locale f. */
export function poseHumain(action: ActionHumain, f: number, graine = 'humain', opts: Opts = {}): Pose {
  const ext = EXTENSIONS.get(action);
  if (ext) return ext.pose(action, f, graine, opts);
  if (!estNouvelle(action)) {
    const p = poseBase(action as ActionBase, f, graine, opts);
    if (opts.largeur !== undefined) {
      p.largeur = opts.largeur;
      p.epaisseur = opts.epaisseur;
      p.teteTaille = opts.teteTaille;
    }
    return p;
  }
  switch (action) {
    case 'marche':
      return poseMarche(f, graine, opts);
    case 'tireCorde':
      return poseTire(f, graine, opts);
    case 'levier':
      return poseLevier(f, graine, opts);
    case 'degage':
      return poseDegage(f, graine, opts);
    case 'pousseBloc':
      return posePousse(f, graine, opts);
    case 'taille':
      return poseTaille(f, graine, opts);
    case 'pic':
      return posePic(f, graine, opts);
    case 'porteur':
      return posePorteur(f, graine, opts);
    case 'boit':
      return poseBoit(f, graine, opts);
    case 'fierte':
      return poseFierte(f, graine, opts);
    default:
      return poseMainsHanches(f, graine, opts);
  }
}

/** Déplacement le long de +Z local (blocs). Avancent : 'patauge', 'marche', 'degage', 'tireCorde' (par à-coups), 'porteur' (jusqu'à son arrêt). */
export function deplacementHumain(action: ActionHumain, f: number, opts: OptionsAction = {}): number {
  const ext = EXTENSIONS.get(action);
  if (ext) return ext.avance(action, f, opts);
  switch (action) {
    case 'marche':
      return MARCHE_VITESSE * f;
    case 'degage':
      return DEGAGE_VITESSE * f;
    case 'tireCorde':
      return avanceCorde(f, opts.instants, opts.pas ?? TIRE_PAS, opts.periode);
    case 'porteur':
      return -resteAMarcher((opts.cles?.arrive ?? PORTEUR_CLES.arrive) - f);
    default:
      return estNouvelle(action) ? 0 : deplacementBase(action as ActionBase, f);
  }
}

// ——— Enchaînement de plusieurs actions ———
/** Une étape d'un enchaînement : l'action commence à l'image `de` (de l'horloge passée à Humain) ; `fondu` = images de transition depuis l'étape d'avant (8 par défaut). */
export type Etape = { de: number; action: ActionHumain; fondu?: number } & OptionsAction;
/** Pose et avance d'un enchaînement d'actions à l'image f (les avances des étapes passées s'ajoutent). */
export function poseSequence(seq: Etape[], f: number, graine = 'humain', commun: Opts = {}): { pose: Pose; avance: number } {
  let i = 0;
  while (i + 1 < seq.length && f >= seq[i + 1].de) i++;
  let avance = 0;
  for (let j = 0; j < i; j++) avance += deplacementHumain(seq[j].action, seq[j + 1].de - seq[j].de, seq[j]);
  const e = seq[i];
  const l = f - e.de;
  let pose = poseHumain(e.action, l, graine, { ...commun, ...e });
  const fondu = e.fondu ?? 8;
  if (i > 0 && l < fondu) {
    const av = seq[i - 1];
    pose = mixPose(poseHumain(av.action, f - av.de, graine, { ...commun, ...av }), pose, E.inOut(clamp(l / fondu, 0, 1)));
  }
  return { pose, avance: avance + deplacementHumain(e.action, l, e) };
}

// ——— Du repère du personnage au monde ———
export type Place = { at?: V3; yaw?: number; taille?: number };
/** Point du repère du personnage (pivot au sol) → monde, comme le fait <Humain at yaw taille>. */
export function versMonde(local: V3, { at = [0, 0, 0], yaw = 0, taille = 1 }: Place = {}): V3 {
  const a = rad(yaw), x = local[0] * taille, z = local[2] * taille;
  return [at[0] + x * Math.cos(a) + z * Math.sin(a), at[1] + local[1] * taille, at[2] - x * Math.sin(a) + z * Math.cos(a)];
}
export type QuiQuand = Place & OptionsAction & { f: number; action?: ActionHumain; sequence?: Etape[]; graine?: string };
/**
 * Repère nommé d'une action, dans le MONDE (null si l'action ne le fournit pas à cette image). Noms :
 * cordeAvant, cordeArriere (tireCorde, degage) ; levierAppui, levierBec, levierBout ; ciseauPointe, ciseauTete, maillet ;
 * picPointe, picCible ; jarre, panier (porteur) ; jarre, prise (boit) ; joue, mains (pousseBloc).
 */
export function repereHumain(nom: string, q: QuiQuand): V3 | null {
  const fp = q.f - (q.retard ?? 0); // image de la posture (voir l'option `retard`)
  const pose = q.sequence ? poseSequence(q.sequence, fp, q.graine, q).pose : poseHumain(q.action ?? 'idle', fp, q.graine, q);
  const avance = q.sequence ? poseSequence(q.sequence, q.f, q.graine, q).avance : deplacementHumain(q.action ?? 'idle', q.f, q);
  const r = pose.reperes?.[nom];
  const monte = q.pente ? avance * Math.tan(rad(q.pente)) : 0; // sol en pente : voir l'option `pente`
  return r ? versMonde([r[0], r[1] + monte, r[2] + avance], q) : null;
}
/**
 * Position MONDE des mains d'un haleur sur la corde ('tireCorde' : deux mains ; 'degage' : une seule, avant = arriere).
 * La corde passe par `arriere` puis `avant` ; `milieu` est entre les deux. Mêmes arguments que <Humain> (f, action ou sequence, at, yaw, taille, cote, instants, pas…).
 */
export function mainsCorde(q: QuiQuand): { avant: V3; arriere: V3; milieu: V3 } {
  const qq = { ...q, action: q.action ?? (q.sequence ? undefined : 'tireCorde') } as QuiQuand;
  const c = q.cote ?? 1;
  const secours = (z: number) => versMonde([c * CORDE.x, CORDE.y, z], q);
  const avant = repereHumain('cordeAvant', qq) ?? secours(CORDE.avant);
  const arriere = repereHumain('cordeArriere', qq) ?? secours(CORDE.arriere);
  return { avant, arriere, milieu: [(avant[0] + arriere[0]) / 2, (avant[1] + arriere[1]) / 2, (avant[2] + arriere[2]) / 2] };
}
/**
 * Où placer le porteur pour que la jarre qu'il tend arrive pile dans les mains du buveur.
 * `buveur` = place du buveur ; `coteBuveur` = côté d'où arrive la jarre (son option `cote` de 'boit') ; `cotePorteur` = épaule du panier.
 * Renvoie { at, yaw } à donner au porteur (son `at` est l'endroit où il s'arrête ; il arrive en marchant le long de son +Z).
 */
export function placePorteur(buveur: Place, coteBuveur: 1 | -1 = 1, cotePorteur: 1 | -1 = 1, angle = 95): { at: V3; yaw: number } {
  const t = buveur.taille ?? 1;
  const psi = 180 + coteBuveur * angle; // lacet du porteur dans le repère du buveur : il lui fait face, décalé du côté d'où il vient
  const j = jarreTendue(cotePorteur), pr = boitPrise(coteBuveur);
  const a = rad(psi);
  const local: V3 = [pr[0] - (j[0] * Math.cos(a) + j[2] * Math.sin(a)), 0, pr[2] - (-j[0] * Math.sin(a) + j[2] * Math.cos(a))];
  return { at: versMonde([local[0], 0, local[2]], { ...buveur, taille: t }), yaw: (buveur.yaw ?? 0) + psi };
}

export const _ouvrier = { matTeteS, pointTeteS, r01 };
/** Outils de pose partagés avec humain/garde.ts (mains et pieds guidés, tête orientée, pose neuve). */
export const _atelier = { nouvelle, cle, enP, add, mul, mix3, unit, brasVers, jambeVers, pieds, couVers, pointTeteS, debout };
export type { Particule };
