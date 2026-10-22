import * as THREE from 'three';
import { bump, E, kf, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, JambePose, Particule, Pose } from './poses';
import { echelleTorse, enregistreActions, _atelier } from './ouvrier';
import type { ActionMcCurdy, OptsInternes, OptionsAction } from './ouvrier';
import { rotVers } from './pont';
import type { PosePont, Prise } from './pont';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import { CORDE_BUSTE } from './mccurdyTenue';
import type { ExtraMcCurdy, ObjetMcCurdy, PoseMcCurdy } from './mccurdyTenue';

// Gestes de la vidéo 7 « le mannequin du train fantôme » (Elmer McCurdy), inscrits auprès de humain/ouvrier.ts : ils se
// jouent comme les autres (<Humain action=… />, `sequence`, repereHumain, priseHumain, mainsHumain) et avec n'importe
// quelle tenue. Fonctions PURES de l'image locale f. Repère : il regarde +Z, +X = sa main GAUCHE.
//
// ELMER VIVANT : 'marcheFanfaron' (avance), 'monteWagon', 'ressortDecu'
// CORPS RAIDE (Elmer embaumé ou fluo) : 'raide', 'suspendu' (balancement sous la poutre), 'porte' (couché sur le dos)
// CROQUE-MORT : 'attendMontre', 'soupire', 'rendCercueil' (+ 'frotteMains' de la vidéo 5)
// FORAINS : 'fauxPleurs', 'porteCercueil' (avance), 'tapeMain' (+ 'court' de la vidéo 3 pour filer)
// TECHNICIEN 1976 : 'tireMannequin', 'figeBras', 'lacheRecule' (recule)
// LÉGISTE : 'examinePiece' ; CURIEUX : 'faitLaQueue', 'glissePiece' ; SPECTATEURS : 'assisCinema', 'sursaute'

const { vie, gerbe, sm, clamp, lerp, brasRepos, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, brasVers, jambeVers, pieds, couVers, pointTeteS, debout } = _atelier;
type Opts = OptsInternes;

const POUSSIERE = ['#e3d3b4', '#d2c09c', '#c4b08a', '#efe4cb'];
const LARMES = ['#9fd3ff', '#c8e7ff', '#7cc0f5'];
const ETINCELLES = ['#fff3a8', '#ffd84a', '#ffffff'];
const POPCORN = ['#fff6dc', '#f7e7b0', '#ffffff', '#f2d27a'];

// ——— Géométrie (mêmes outils que humain/tunnel.ts) ———
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
function matPose(p: Pose): THREE.Matrix4 {
  _e.set(rad(p.rot[0]), rad(p.rot[1]), rad(p.rot[2]), 'YXZ');
  const w = 1 / Math.sqrt(Math.max(0.05, p.s));
  return new THREE.Matrix4().makeRotationFromEuler(_e).setPosition(p.pos[0], p.pos[1], p.pos[2]).multiply(_m.makeScale(w, p.s, w));
}
function matTorse(p: Pose): THREE.Matrix4 {
  _e.set(rad(p.torse[0]), rad(p.torse[1]), rad(p.torse[2]), 'YXZ');
  const s = echelleTorse(p);
  return new THREE.Matrix4().makeRotationFromEuler(_e).setPosition(0, p.hanche, 0).multiply(_m.makeScale(s[0], s[1], s[2]));
}
const horsPose = (p: Pose, v: V3): V3 => {
  _v.set(v[0], v[1], v[2]).applyMatrix4(matPose(p));
  return [_v.x, _v.y, _v.z];
};
const versPose = (p: Pose, v: V3): V3 => {
  _v.set(v[0], v[1], v[2]).applyMatrix4(_m2.copy(matPose(p)).invert());
  return [_v.x, _v.y, _v.z];
};
/** Point du repère du buste (origine à la taille) → repère de l'action. */
const busteA = (p: Pose, v: V3): V3 => {
  _v.set(v[0], v[1], v[2]).applyMatrix4(matPose(p).multiply(matTorse(p)));
  return [_v.x, _v.y, _v.z];
};
function mainDe(p: Pose, cote: 0 | 1): V3 {
  const sx = cote === 0 ? 1 : -1;
  const b = p.bras[cote];
  _q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
  const c = rad(b.coude);
  const H = new THREE.Vector3(0, -G.bras1 - G.bras2 * Math.cos(c), -G.bras2 * Math.sin(c)).applyQuaternion(_q).add(new THREE.Vector3(sx * G.epaule[0], G.epaule[1], G.epaule[2]));
  H.applyMatrix4(matPose(p).multiply(matTorse(p)));
  return [H.x, H.y, H.z];
}
/** Bras guidé vers une cible donnée dans le repère de l'ACTION. */
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose => brasVers(p, cote, versPose(p, cible), pole, doigt);
/** Point du repère de la tête → repère de l'action. */
const teteA = (p: Pose, local: V3): V3 => horsPose(p, pointTeteS(p, local));
function mixBras(a: BrasPose, b: BrasPose, t: number): BrasPose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  _qa.set(...a.q);
  _qb.set(...b.q);
  _qa.slerp(_qb, t);
  return { q: [_qa.x, _qa.y, _qa.z, _qa.w], coude: lerp(a.coude, b.coude, t), doigt: t < 0.5 ? a.doigt : b.doigt };
}
const jambe = (th: number, gam: number, genou: number, pied = 0): JambePose => ({ r: [th, 0, gam], genou, pied });
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const frac = (v: number) => ((v % 1) + 1) % 1;

function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
/** Point de la bouche dans le repère de la tête (centre de la fente : rangées 12-13 du visage). */
export const BOUCHE_TETE: V3 = [0, -0.2, G.tete / 2 + 0.005];
/** Dernière mise au point : repères (mains, bouche, accessoires), prises lues par priseHumain, extras de la tenue. */
function fini(p: Pose, prises: Record<string, Prise> = {}, extra: ExtraMcCurdy = {}, reperes: Record<string, V3> = {}): Pose {
  const rep: Record<string, V3> = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), bouche: teteA(p, BOUCHE_TETE), ...reperes };
  for (const k of Object.keys(prises)) rep[k] = prises[k].p;
  p.reperes = rep;
  (p as PosePont).pont = { prises };
  (p as PoseMcCurdy).mcc = extra;
  return p;
}

/**
 * Pieds qui marchent (repère de l'action, sans l'avance) : un cycle de deux pas de `pas` images, foulée `L`. Vitesse
 * d'avance correspondante : L / pas. Renvoie les images des appuis (écrasement) et la phase du cycle (balancement des bras).
 */
function marchePieds(p: Pose, f: number, pas: number, L: number, lever: number, ecart = 0.15): { appui: number; ph: number } {
  const pied = (i: number): V3 => {
    const u = frac(f / (2 * pas) + i * 0.5);
    if (u < 0.5) return [0, 0, L / 2 - (u / 0.5) * L];
    const s = (u - 0.5) / 0.5;
    return [0, lever * Math.sin(Math.PI * s), -L / 2 + L * E.inOut(s)];
  };
  const g = pied(0), d = pied(1);
  pieds(p, [ecart, g[1], g[2]], [-ecart, d[1], d[2]], 0, 0);
  const u = frac(f / pas);
  return { appui: bump(u * pas, 0, pas * 0.45), ph: (2 * Math.PI * f) / (2 * pas) };
}

// ═══════════════ ELMER VIVANT ═══════════════

// ——— Marche fanfaronne ———
export const FANFARON_PAS = 15;
export const FANFARON_LONGUEUR = 0.44;
export const FANFARON_VITESSE = FANFARON_LONGUEUR / FANFARON_PAS;
function poseFanfaron(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  p.pos = [0, 0, 0];
  p.hanche = 0.6 + 0.025 * Math.abs(Math.cos((Math.PI * f) / FANFARON_PAS));
  const { appui, ph } = marchePieds(p, f, FANFARON_PAS, FANFARON_LONGUEUR, 0.1, 0.17);
  p.s = 1 - 0.06 * appui + 0.03 * Math.abs(Math.cos(ph));
  // poitrine bombée, épaules qui roulent à chaque pas
  p.torse = [-7 + 2 * Math.cos(2 * ph), 11 * Math.sin(ph), 4 * Math.sin(ph)];
  p.sT = 1.05 + 0.02 * Math.cos(2 * ph);
  // pouce dans la ceinture (main droite), l'autre bras balance large
  p.bras[1] = brasSur(p, 1, horsPose(p, [-0.2, p.hanche + 0.16, 0.17]), [-1, 0.1, -0.6]);
  p.bras[0] = brasFK([-34 * Math.sin(ph), 0, 12 + 4 * Math.cos(ph)], -24 - 12 * Math.max(0, -Math.sin(ph)));
  const t = o.tourne ?? 0;
  const regardeCam = noise(seed + 'rc', f / 40) > 0.25;
  couVers(p, (regardeCam ? t : 0) - 8 * Math.sin(ph), -6 + 3 * Math.cos(2 * ph), 6 * Math.sin(ph));
  visage(p, regardeCam ? 'carnassier' : 'fier', regardeCam ? 'coin' : 'coin');
  p.regard = [0, 0];
  p.chapeau = { dy: 0.01 * Math.abs(Math.sin(ph)), rx: 2 * Math.sin(2 * ph), rz: 3 * Math.sin(ph) };
  if (o.effets !== false) {
    const parts: Particule[] = [];
    const k = Math.floor(f / FANFARON_PAS);
    for (let j = Math.max(0, k - 1); j <= k; j++) parts.push(...gerbe(f, j * FANFARON_PAS, `${seed}fp${j}`, { n: 4, o: [j % 2 ? -0.15 : 0.15, 0.03, FANFARON_LONGUEUR / 2 - FANFARON_VITESSE * (f - j * FANFARON_PAS)], etal: [0.05, 0, 0.05], vh: [0.2, 0.5], vy: [0.2, 0.5], g: 2, taille: [0.035, 0.06], couleurs: POUSSIERE, vie: 12 }));
    p.particules = parts;
  }
  return fini(p);
}

// ——— Monter dans le wagon, revolver levé au ciel ———
/** monteWagon : pas = premier pied sur le marchepied ; monte = debout sur le plancher ; leve = revolver au ciel ; crie = il crie. */
export const MONTE_CLES = { pas: 6, monte: 20, leve: 28, crie: 34 };
export const MONTE_DUREE = 60;
/** Cotes du wagon dans le repère du personnage (départ au sol, face au wagon) : marchepied, plancher (y = 1,2), point d'arrivée. */
export const MONTE_WAGON = { marchepied: [0, 0.6, 0.45] as V3, plancher: 1.2, arrivee: [0, 1.2, 1.0] as V3 };
function poseMonte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Pa = cle(o, MONTE_CLES, 'pas'), Mo = cle(o, MONTE_CLES, 'monte'), Le = cle(o, MONTE_CLES, 'leve'), Cr = cle(o, MONTE_CLES, 'crie');
  const c = o.cote ?? -1; // main du revolver
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const W = MONTE_WAGON;
  const mi = (Pa + Mo) / 2;
  const y = kf(f, [[Pa, 0], [mi, W.marchepied[1], E.inOut], [Mo, W.plancher, E.inOut]]);
  const z = kf(f, [[Pa, 0], [mi, 0.42, E.inOut], [Mo, W.arrivee[2], E.inOut]]);
  const ram = bump(f, -2, Pa + 2) + bump(f, mi - 3, mi + 3) * 0.6;
  p.pos = [0, y, z];
  p.hanche = 0.6 - 0.1 * ram;
  p.s = 1 - 0.08 * ram + 0.07 * bump(f, Mo - 4, Mo + 2) - 0.07 * bump(f, Mo, Mo + 6) + 0.05 * bump(f, Le, Le + 8);
  // pieds : le gauche monte le premier (marchepied puis plancher), le droit suit
  const sol0: V3 = [0.15, 0, 0.02], solD: V3 = [-0.15, 0, -0.02];
  const marche: V3 = [0.15, W.marchepied[1], W.marchepied[2]];
  const plancherG: V3 = [0.15, W.plancher, W.arrivee[2] + 0.05], plancherD: V3 = [-0.15, W.plancher, W.arrivee[2] - 0.05];
  const lg = (a: V3, b: V3, t0: number, t1: number, h: number): V3 => {
    const t = sm(t0, t1, f);
    const m = mix3(a, b, t);
    return [m[0], m[1] + h * Math.sin(Math.PI * t), m[2]];
  };
  const g = f < mi ? lg(sol0, marche, Pa - 2, Pa + 4, 0.15) : lg(marche, plancherG, mi + 2, Mo - 1, 0.12);
  const d = f < mi ? solD : lg(solD, plancherD, mi - 2, Mo, 0.2);
  pieds(p, g, d, 0, f < mi && f > Pa ? 20 : 0);
  p.torse = [12 * sm(Pa - 4, Pa, f) * (1 - sm(Mo - 3, Mo + 3, f)) - 8 * sm(Le - 2, Le + 4, f), c * 8 * sm(Le - 2, Le + 4, f), 0];
  p.sT = 1 + 0.06 * sm(Le, Le + 5, f) + wobble(f, Le + 4, 0.03, 3, 6);
  // main libre : agrippe le montant de la porte pendant la montée
  const montant: V3 = [-c * 0.42, 1.55, 0.72];
  const tient = sm(Pa - 4, Pa + 2, f) * (1 - sm(Mo + 2, Mo + 10, f));
  p.bras[j] = mixBras(brasRepos(-c, 6 * Math.sin(f / 9), 10), brasSur(p, j, montant, [-c, -0.3, -0.5]), tient);
  // main du revolver : à la hanche, puis levé au ciel (le bras court arrive à hauteur de l'oreille)
  const bas: V3 = add(p.pos, [c * 0.3, 0.92, 0.22]);
  const ciel: V3 = add(p.pos, [c * 0.44, 1.7, 0.05]);
  const lv = kf(f, [[Le - 3, 0], [Le + 3, 1.08, E.out], [Le + 7, 1]]);
  p.bras[i] = mixBras(brasSur(p, i, bas, [c, -0.2, -0.6]), brasSur(p, i, ciel, [c, 0.2, -0.4]), clamp(lv, 0, 1));
  couVers(p, c * 10 * sm(Le, Le + 6, f) + (o.tourne ?? 0) * sm(Cr, Cr + 8, f), f < Mo ? 18 - 26 * sm(Pa, Mo, f) : -16 * sm(Le, Le + 6, f), 0);
  if (f < Le) visage(p, 'concentre', 'serre');
  else if (f < Cr) visage(p, 'carnassier', 'dents');
  else visage(p, 'joie', Math.floor(f / 5) % 3 === 2 ? 'dents' : 'cri');
  p.regard = f < Mo ? [0, 1] : [0, 0];
  if (f >= Mo + 1 && f < Mo + 4) p.paupiere = 2;
  p.chapeau = { dy: 0.03 * bump(f, Le, Le + 6), rx: wobble(f, Mo, 8, 3, 6) - 6 * bump(f, Le, Le + 8), rz: c * wobble(f, Le, 6, 3, 6) };
  // le revolver : canon (+Y de l'objet) vers l'avant en bas, puis vers le ciel
  const main = mainDe(p, i);
  const dir: V3 = mix3([c * 0.1, -0.35, 1], [c * 0.15, 1, 0.12], clamp(lv, 0, 1));
  const parts: Particule[] = [];
  if (o.effets !== false) parts.push(...gerbe(f, Mo, seed + 'mo', { n: 8, o: [0, W.plancher + 0.03, W.arrivee[2]], etal: [0.2, 0, 0.1], vh: [0.4, 1], vy: [0.3, 0.8], g: 1.6, frein: 3, taille: [0.04, 0.08], couleurs: POUSSIERE, vie: 18 }));
  p.particules = parts;
  return fini(p, { revolver: { p: main, r: rotVers(dir) } });
}

// ——— Ressortir déçu (petit sac à la main, deux cruches sous les bras) ———
/** ressortDecu : regarde = il soupèse le sac ; soupir = les épaules tombent ; marche = il repart en traînant les pieds (absent : sur place). */
export const DECU_CLES = { regarde: 8, soupir: 30, marche: 100000 };
export const DECU_PAS = 18;
export const DECU_LONGUEUR = 0.3;
export const DECU_VITESSE = DECU_LONGUEUR / DECU_PAS;
function poseDecu(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Re = cle(o, DECU_CLES, 'regarde'), So = cle(o, DECU_CLES, 'soupir'), Ma = cle(o, DECU_CLES, 'marche');
  const c = o.cote ?? -1; // main du sac
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const marche = f >= Ma;
  let ph = 0;
  if (marche) {
    p.hanche = 0.58;
    ph = marchePieds(p, f - Ma, DECU_PAS, DECU_LONGUEUR, 0.04, 0.16).ph;
  } else debout(p, f, seed);
  const soupir = kf(f, [[So - 6, 0], [So, -0.6, E.out], [So + 10, 1, E.inOut]]);
  const affaisse = clamp(soupir, 0, 1);
  p.s = 1 + 0.04 * Math.min(0, soupir) - 0.04 * affaisse;
  p.torse = [8 + 10 * affaisse + 3 * Math.sin(ph), 4 * Math.sin(ph), 3 * Math.sin(ph)];
  p.sT = 1 - 0.07 * affaisse + 0.05 * Math.max(0, -soupir);
  // les cruches serrées sous les bras : les coudes collés, avant-bras en travers
  const regarde = sm(Re, Re + 6, f) * (1 - sm(So - 4, So + 2, f));
  const sacBas: V3 = horsPose(p, [c * 0.32, 0.72, 0.16]);
  const sacVu: V3 = horsPose(p, [c * 0.1, 1.32, 0.44 + 0.03 * Math.sin(f * 0.9) * regarde]);
  p.bras[j] = brasFK([-26, 0, -c * 20], -78);
  p.bras[i] = mixBras(brasFK([-8, 0, c * 18], -22), brasSur(p, i, sacVu, [c, -0.4, -0.5]), regarde);
  couVers(p, c * 18 * regarde + (o.tourne ?? 0) * (1 - regarde) * 0.5, 22 * regarde + 18 * affaisse, -c * 10 * regarde);
  if (f < Re + 6) visage(p, 'neutre', 'neutre');
  else if (f < So) visage(p, 'perplexe', 'moue');
  else visage(p, 'penaud', f < So + 14 ? 'O' : 'boude');
  p.regard = regarde > 0.5 ? [c, -1] : [0, -1];
  if (f >= So + 2 && f < So + 12) p.paupiere = 1;
  p.chapeau = { dy: 0, rx: 4 * affaisse, rz: 0 };
  const sac = regarde > 0.01 ? mainDe(p, i) : mainDe(p, i);
  void sacBas;
  // les cruches : sous les aisselles, contre les côtes
  const crG = busteA(p, [TWX + 0.07, 0.3, 0.04]);
  const crD = busteA(p, [-TWX - 0.07, 0.3, 0.04]);
  const r: V3 = [p.torse[0], p.torse[1], 0];
  const parts: Particule[] = [];
  if (o.effets !== false) parts.push(...gerbe(f, So + 4, seed + 'so', { n: 5, o: teteA(p, [0, -0.2, 0.36]), etal: [0.03, 0.02, 0.02], vh: [0.15, 0.3], vy: [-0.1, 0.1], dir: [-30, 30], g: -0.2, frein: 3, taille: [0.03, 0.05], couleurs: ['#ffffff', '#eef2f6'], vie: 14 }));
  p.particules = parts;
  return fini(p, { sac: { p: [sac[0], sac[1] - 0.1, sac[2]], r: [0, 0, 0] }, crucheG: { p: crG, r: [r[0], r[1], 14] }, crucheD: { p: crD, r: [r[0], r[1], -14] } });
}
const TWX = G.torse[0] / 2;

// ═══════════════ CORPS RAIDE (Elmer embaumé, fluo) ═══════════════

/** Posture raide commune : jambes serrées et tendues, bras le long du corps, tête droite, pas de respiration. */
function raideBase(o: Opts, ecart = 3): Pose {
  const p = nouvelle(o);
  p.respire = 0;
  p.hanche = 0.62;
  p.jambes = [jambe(0, 2, 0), jambe(0, -2, 0)];
  p.bras = [brasFK([0, 0, ecart], -4), brasFK([0, 0, -ecart], -4)];
  p.torse = [0, 0, 0];
  p.cou = [3, 0, 0];
  visage(p, 'neutre', 'neutre');
  p.regard = [0, 0];
  return p;
}
// ——— Debout, raide ———
/** raide : cles.incline = bascule d'un bloc autour des pieds (degrés, > 0 = vers l'avant) ; cles.balance = amplitude d'un léger tangage (degrés, défaut 0 : immobile). */
export const RAIDE_CLES = { incline: 0, balance: 0 };
function poseRaide(f: number, _seed: string, o: Opts): Pose {
  const p = raideBase(o);
  const inc = cle(o, RAIDE_CLES, 'incline'), bal = cle(o, RAIDE_CLES, 'balance');
  p.rot = [inc + bal * Math.sin(f / 11), 0, bal * 0.6 * Math.sin(f / 14 + 1)];
  return fini(p);
}
// ——— Suspendu sous les bras ———
/**
 * suspendu : pivot `at` = sous ses PIEDS (à y = 0,5 pour la potence du contrat) ; il se balance autour du point
 * SUSPENDU.pivot (la poutre, 2,4 au-dessus de ses pieds). cles : tire = le technicien le tire vers +Z ; detache = le bras
 * part, il repart en arrière ; amplitude = balancement de repos (degrés).
 */
export const SUSPENDU = { pivot: 2.4, pieds: 0.5 };
export const SUSPENDU_CLES = { tire: 100000, detache: 100000, amplitude: 2.5 };
/** Bascule (degrés, autour de X et de Z) du corps suspendu à l'image f. */
export function penduleSuspendu(f: number, cles?: Record<string, number>): [number, number] {
  const Ti = cles?.tire ?? SUSPENDU_CLES.tire, De = cles?.detache ?? SUSPENDU_CLES.detache, A = cles?.amplitude ?? SUSPENDU_CLES.amplitude;
  const tire = f >= Ti && f < De ? -10 * sm(Ti, Ti + 12, f) - 2.5 * Math.abs(Math.sin((f - Ti) * 0.5)) * sm(Ti + 8, Ti + 14, f) : 0;
  const lache = f >= De ? wobble(f, De, -12 - 0, 1.1, 1.6) : 0;
  return [A * Math.sin(f / 13) + tire + lache, A * 0.5 * Math.sin(f / 17 + 2) + (f >= De ? wobble(f, De, 4, 1.3, 2) : 0)];
}
function poseSuspendu(f: number, _seed: string, o: Opts): Pose {
  const p = raideBase(o, 16); // la corde écarte un peu les bras
  const [ax, az] = penduleSuspendu(f, o.cles);
  p.rot = [ax, 0, az];
  // le pivot du balancement reste fixe : pos = P − R·P
  _e.set(rad(ax), 0, rad(az), 'YXZ');
  _v.set(0, SUSPENDU.pivot, 0).applyEuler(_e);
  p.pos = [-_v.x, SUSPENDU.pivot - _v.y, -_v.z];
  p.jambes = [jambe(0, 1.5, 2, 28), jambe(0, -1.5, 3, 28)];
  p.sT = 1.03;
  p.cou = [12, 0, 4];
  const corde = busteA(p, CORDE_BUSTE);
  return fini(p, {}, { corde: true }, { corde, epauleD: busteA(p, [-G.epaule[0], G.epaule[1], 0]) });
}
// ——— Porté, couché sur le dos ———
/** porte : `at` = le milieu du fond (cercueil, charrette) sous son dos ; tête vers −Z, pieds vers +Z, visage vers le ciel. `periode` = cahots (images, défaut 0 : aucun). */
export const PORTE_AXE = 0.17;
function posePorte(f: number, _seed: string, o: Opts): Pose {
  const p = raideBase(o, 2);
  const per = o.periode ?? 0;
  const cahot = per > 0 ? bump(frac(f / per) * per, 0, Math.min(per, 8)) : 0;
  const rot: V3 = [-90 - 2 * cahot, 0, per > 0 ? 1.2 * Math.sin(f / 9) : 0];
  p.rot = rot;
  _e.set(rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ');
  _v.set(0, 0.95 * p.s, 0).applyEuler(_e);
  p.pos = [-_v.x, PORTE_AXE + 0.03 * cahot - _v.y, -_v.z];
  p.cou = [30, 0, 0]; // le menton sur la poitrine : la nuque repose sur le fond
  return fini(p);
}

// ═══════════════ CROQUE-MORT ═══════════════

// ——— Attendre en regardant sa montre ———
/** attendMontre : sort = il sort la montre de son gilet ; lit = il la lit ; tape = le pied tape ; range = il la range. */
export const MONTRE_GOUSSET_CLES = { sort: 6, lit: 14, tape: 22, range: 64 };
export const ATTEND_DUREE = 80;
function poseAttend(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const So = cle(o, MONTRE_GOUSSET_CLES, 'sort'), Li = cle(o, MONTRE_GOUSSET_CLES, 'lit'), Ta = cle(o, MONTRE_GOUSSET_CLES, 'tape'), Ra = cle(o, MONTRE_GOUSSET_CLES, 'range');
  debout(p, f, seed);
  const tape = f >= Ta && f < Ra ? Math.max(0, Math.sin((f - Ta) * 0.75)) : 0;
  pieds(p, [0.16, 0, 0.04], [-0.16, 0.05 * tape, 0.1], 0, 22 * tape);
  const tient = sm(So, Li, f) * (1 - sm(Ra, Ra + 8, f));
  const poche: V3 = horsPose(p, [0.12, 0.98, 0.18]);
  const yeux: V3 = horsPose(p, [0.06, 1.3, 0.42]);
  p.bras[0] = mixBras(brasRepos(1, 0, 8), brasSur(p, 0, mix3(poche, yeux, sm(So + 2, Li, f)), [1, -0.4, -0.5]), Math.max(tient, sm(So - 4, So, f) * (1 - sm(Ra + 4, Ra + 10, f))));
  // l'autre main dans le dos
  p.bras[1] = brasSur(p, 1, horsPose(p, [-0.1, 0.84, -0.26]), [-1, 0, 0.5]);
  p.torse = [4 * tient + 2 * Math.sin(f / 13), 3 * noise(seed + 'ty', f / 30), 0];
  p.sT = 1 + 0.008 * p.respire - 0.02 * tape;
  couVers(p, 10 * tient + (o.tourne ?? 0) * (1 - tient), 26 * tient - 4, 3 * Math.sin(f / 21));
  if (f < Li) visage(p, 'neutre', 'neutre');
  else if (f < Ra) visage(p, 'agace', f % 40 < 26 ? 'moue' : 'grimace');
  else visage(p, 'flegme', 'boude');
  p.regard = tient > 0.5 ? [1, -1] : [Math.round(noise(seed + 'rg', f / 25)), 0];
  if (f >= Li + 18 && f < Li + 21) p.paupiere = 2;
  p.chapeau = { dy: 0, rx: 0, rz: 0 };
  const montre = mainDe(p, 0);
  const objets: ObjetMcCurdy[] = tient > 0.02 ? [{ type: 'montre', p: [montre[0] - 0.03, montre[1] + 0.07, montre[2] + 0.02], r: [-20, 180 + 20, 0] }] : [];
  return fini(p, { montre: { p: montre, r: [0, 0, 0] } }, { objets, basques: 2 * tape });
}

// ——— Soupirer ———
/** soupire : inspire = il gonfle la poitrine ; expire = il souffle et s'affaisse ; fin = il se redresse. */
export const SOUPIRE_CLES = { inspire: 4, expire: 16, fin: 40 };
function poseSoupire(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const In = cle(o, SOUPIRE_CLES, 'inspire'), Ex = cle(o, SOUPIRE_CLES, 'expire'), Fi = cle(o, SOUPIRE_CLES, 'fin');
  debout(p, f, seed);
  const gonfle = sm(In, Ex - 2, f) * (1 - sm(Ex, Ex + 4, f));
  const tombe = sm(Ex, Ex + 6, f) * (1 - sm(Fi, Fi + 10, f));
  p.s = 1 + 0.06 * gonfle - 0.05 * tombe + wobble(f, Ex + 6, 0.02, 3, 6);
  p.sT = 1 + 0.12 * gonfle - 0.1 * tombe;
  p.torse = [-8 * gonfle + 14 * tombe, 0, 0];
  p.bras = [brasFK([4 * tombe, 0, 7 + 10 * gonfle], -8 + 4 * Math.sin(f / 5) * tombe), brasFK([4 * tombe, 0, -7 - 10 * gonfle], -8)];
  couVers(p, (o.tourne ?? 0), -18 * gonfle + 24 * tombe, 4 * tombe);
  if (f < In) visage(p, 'neutre', 'neutre');
  else if (f < Ex) visage(p, 'flegme', 'boude');
  else visage(p, 'penaud', f < Ex + 12 ? 'O' : 'boude');
  p.regard = gonfle > 0.3 ? [0, 1] : [0, -1];
  if (tombe > 0.4 && f < Fi) p.paupiere = 1;
  p.joues = 0.5 * gonfle;
  p.chapeau = { dy: 0.015 * gonfle, rx: 3 * tombe, rz: 0 };
  if (o.effets !== false) p.particules = gerbe(f, Ex, seed + 'sf', { n: 7, o: teteA(p, [0, -0.2, 0.38]), etal: [0.03, 0.02, 0.02], vh: [0.2, 0.45], vy: [-0.2, 0.05], dir: [-25, 25], g: -0.3, frein: 2.5, taille: [0.03, 0.06], couleurs: ['#ffffff', '#eef2f6', '#dfe6ee'], vie: 18 });
  return fini(p, {}, { basques: 4 * tombe });
}

// ——— Rendre un cercueil ———
/** rendCercueil : pose = sa main se pose sur le cercueil ; presente = paume ouverte « il est à vous » ; salue = courbette, main sur le cœur. `cible` = point du cercueil touché. */
export const REND_CLES = { pose: 6, presente: 20, salue: 36 };
export const REND_DUREE = 60;
export const REND_CIBLE = (cote: 1 | -1 = -1): V3 => [cote * 0.55, 1.0, 0.3];
function poseRend(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Po = cle(o, REND_CLES, 'pose'), Pr = cle(o, REND_CLES, 'presente'), Sa = cle(o, REND_CLES, 'salue');
  const cible = o.cible ?? REND_CIBLE(c);
  debout(p, f, seed);
  const pose = sm(Po - 6, Po, f) * (1 - sm(Pr - 4, Pr + 2, f));
  const pres = sm(Pr - 2, Pr + 6, f) * (1 - sm(Sa - 2, Sa + 4, f));
  const salut = sm(Sa, Sa + 7, f) * (1 - sm(Sa + 18, Sa + 26, f));
  p.torse = [6 * pose + 26 * salut, c * 8 * pres, 0];
  p.s = 1 - 0.04 * salut + wobble(f, Pr, 0.03, 3, 6);
  p.bras[i] = mixBras(mixBras(brasRepos(c, 0, 8), brasSur(p, i, cible, [c, 0.3, -0.6]), pose), brasFK([-62, c * 28, c * 40], -22), pres);
  const coeur: V3 = horsPose(p, [0.06, 1.12, 0.2]);
  p.bras[j] = mixBras(brasRepos(-c, 0, 8), brasSur(p, j, coeur, [-c, -0.3, -0.5]), salut);
  couVers(p, c * 14 * pose + (o.tourne ?? 0) * pres, 8 * pose + 12 * salut, -c * 6 * pres);
  if (f < Pr) visage(p, 'digne', 'coin');
  else if (f < Sa) visage(p, 'content', 'sourire');
  else visage(p, 'flegme', 'coin');
  p.regard = pose > 0.5 ? [c, -1] : [0, 0];
  if (f >= Sa + 2 && f < Sa + 14) p.paupiere = 2;
  p.chapeau = { dy: 0, rx: -6 * salut, rz: 0 };
  return fini(p, {}, { basques: -6 * salut });
}

// ═══════════════ FORAINS ═══════════════

// ——— Faux pleurs au mouchoir ———
/** fauxPleurs : pleure = le mouchoir monte aux yeux ; coupDoeil = il jette un coup d'œil en coin (côté `cote`) ; reprend = il repleure. En boucle après. */
export const PLEURS_CLES = { pleure: 4, coupDoeil: 34, reprend: 46 };
function posePleurs(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Pl = cle(o, PLEURS_CLES, 'pleure'), Co = cle(o, PLEURS_CLES, 'coupDoeil'), Rp = cle(o, PLEURS_CLES, 'reprend');
  const c = o.cote ?? 1;
  debout(p, f, seed);
  const pleure = sm(Pl - 4, Pl + 2, f);
  const oeil = sm(Co, Co + 3, f) * (1 - sm(Rp - 2, Rp + 2, f));
  const sanglot = pleure * (1 - oeil) * Math.sin(f * 1.3);
  p.s = 1 + 0.035 * sanglot;
  p.sT = 1 + 0.045 * sanglot;
  p.torse = [10 * pleure + 4 * sanglot, 0, 4 * Math.sin(f * 0.45) * pleure * (1 - oeil)];
  // le mouchoir (main gauche) sur les yeux, la main droite sur le cœur
  const yeux: V3 = teteA(p, [0.04 - 0.12 * oeil, 0.04 - 0.1 * oeil, 0.43]);
  p.bras[0] = mixBras(brasRepos(1, 0, 8), brasSur(p, 0, yeux, [1, -0.5, -0.4]), pleure);
  p.bras[1] = mixBras(brasRepos(-1, 0, 8), brasSur(p, 1, horsPose(p, [0.04, 1.1, 0.19]), [-1, -0.3, -0.5]), pleure);
  couVers(p, c * 34 * oeil + 6 * Math.sin(f * 0.6) * pleure * (1 - oeil), 14 * pleure * (1 - oeil) - 4 * oeil, 0);
  if (oeil > 0.5) visage(p, 'fier', 'coin');
  else if (pleure > 0.5) visage(p, 'aie', Math.floor(f / 7) % 2 ? 'cri' : 'ondule');
  else visage(p, 'inquiet', 'ondule');
  p.regard = oeil > 0.5 ? [c, 0] : [0, -1];
  p.chapeau = { dy: 0.01 * Math.abs(sanglot), rx: 3 * sanglot, rz: 0 };
  const m = mainDe(p, 0);
  const objets: ObjetMcCurdy[] = pleure > 0.05 ? [{ type: 'mouchoir', p: [m[0] - 0.02, m[1] + 0.02, m[2] + 0.09], r: [0, 0, 8 * Math.sin(f * 0.9)] }] : [];
  if (o.effets !== false && pleure > 0.5 && oeil < 0.5) {
    const parts: Particule[] = [];
    const t0 = Math.floor(f / 9) * 9;
    for (const t of [t0 - 9, t0]) parts.push(...gerbe(f, t, `${seed}lr${t}`, { n: 2, o: teteA(p, [0, 0.0, 0.36]), etal: [0.18, 0.02, 0], vh: [0.5, 0.9], vy: [0.6, 1.0], dir: [60, 300], g: 6, taille: [0.03, 0.05], couleurs: LARMES, vie: 9 }));
    p.particules = parts;
  }
  return fini(p, { mouchoir: { p: m, r: [0, 0, 0] } }, { objets });
}

// ——— Porter un cercueil à deux ———
/** porteCercueil : charge = ils s'arrêtent et le hissent à hauteur de plateau (absent : ils marchent). `cote` = où est le cercueil (défaut +1 : à sa gauche). */
export const PORTE_C_CLES = { charge: 100000 };
export const PORTE_C_PAS = 14;
export const PORTE_C_LONGUEUR = 0.36;
export const PORTE_C_VITESSE = PORTE_C_LONGUEUR / PORTE_C_PAS;
/** Poignée tenue (repère du porteur, `cote` = +1) : en marche, puis hissée (dessous du cercueil à 1,0 : plateau de la charrette). */
export const PORTE_C_MAINS = { marche: [0.42, 0.8, 0.06] as V3, hisse: [0.42, 1.28, 0.24] as V3 };
/** Distance entre le porteur et l'axe du cercueil (0,75 de large : poignée à 0,04 du flanc). */
export const PORTE_C_ECART = 0.84;
function porteMains(f: number, o: Opts): { y: number; z: number; charge: number } {
  const Ch = cle(o, PORTE_C_CLES, 'charge');
  const ch = kf(f, [[Ch, 0], [Ch + 5, -0.12, E.out], [Ch + 16, 1, E.inOut]]);
  return { y: lerp(PORTE_C_MAINS.marche[1], PORTE_C_MAINS.hisse[1], ch), z: lerp(PORTE_C_MAINS.marche[2], PORTE_C_MAINS.hisse[2], clamp(ch, 0, 1)), charge: ch };
}
function posePorteCercueil(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const Ch = cle(o, PORTE_C_CLES, 'charge');
  const { y, z, charge } = porteMains(f, o);
  const marche = f < Ch;
  let appui = 0;
  if (marche) {
    p.hanche = 0.57;
    const m = marchePieds(p, f, PORTE_C_PAS, PORTE_C_LONGUEUR, 0.05, 0.16);
    appui = m.appui;
  } else {
    debout(p, f, seed);
    p.hanche = 0.6 - 0.1 * bump(f, Ch, Ch + 8);
    pieds(p, [0.17, 0, 0.08], [-0.17, 0, -0.08]);
  }
  p.s = 1 - 0.05 * appui - 0.08 * bump(f, Ch, Ch + 7) + 0.06 * bump(f, Ch + 7, Ch + 16);
  p.torse = [6 - 4 * clamp(charge, 0, 1), c * 10, -c * (7 + 2 * appui)];
  const mains: V3[] = [[c * PORTE_C_MAINS.marche[0], y, z + 0.13], [c * PORTE_C_MAINS.marche[0], y, z - 0.13]];
  for (const k of [0, 1] as const) p.bras[k] = brasSur(p, k, mains[c > 0 ? k : 1 - k], [k === 0 ? 1 : -1, -0.4, -0.5]);
  couVers(p, -c * 10 + (o.tourne ?? 0), -2, c * 4);
  visage(p, charge > 0.2 ? 'effort' : 'gonfle', charge > 0.2 ? 'serre' : 'boude');
  p.joues = 0.5 + 0.2 * appui;
  p.regard = [0, 0];
  p.chapeau = { dy: 0.01 * appui, rx: 2 * appui, rz: 0 };
  const poignee: V3 = [c * PORTE_C_MAINS.marche[0] + c * 0.04, y, z];
  return fini(p, { poignee: { p: poignee, r: [0, 0, 0] } });
}

// ——— Se taper dans la main ———
/** tapeMain : arme = la main droite se lève ; tape = les paumes claquent. Deux forains face à face à TAPE_DISTANCE : placeTape. */
export const TAPE_CLES = { arme: 6, tape: 13 };
export const TAPE_DUREE = 36;
export const TAPE_DISTANCE = 0.9;
/** Places de deux personnages qui se tapent dans la main autour de `centre` ; `yaw` = où regarde le premier. */
export function placeTape(centre: V3, yaw = 90): [{ at: V3; yaw: number }, { at: V3; yaw: number }] {
  const a = rad(yaw), d = TAPE_DISTANCE / 2;
  return [
    { at: [centre[0] - Math.sin(a) * d, centre[1], centre[2] - Math.cos(a) * d], yaw },
    { at: [centre[0] + Math.sin(a) * d, centre[1], centre[2] + Math.cos(a) * d], yaw: yaw + 180 },
  ];
}
function poseTape(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Ar = cle(o, TAPE_CLES, 'arme'), Ta = cle(o, TAPE_CLES, 'tape');
  debout(p, f, seed);
  const arme = sm(Ar - 5, Ar, f);
  const va = sm(Ar, Ta, f) * (1 - sm(Ta + 8, Ta + 18, f));
  const choc = bump(f, Ta - 1, Ta + 6);
  p.pos = [0, 0.1 * bump(f, Ta - 4, Ta + 6), 0.06 * va];
  p.s = 1 - 0.07 * bump(f, Ar - 4, Ar + 2) + 0.1 * bump(f, Ta - 4, Ta + 3) - 0.08 * bump(f, Ta + 3, Ta + 9);
  p.torse = [16 * va - 6 * arme * (1 - va), -6 * va, 0];
  const haut: V3 = [-0.22, 1.75, 0.0];
  const claque: V3 = [-0.05, 1.56, TAPE_DISTANCE / 2 - 0.02];
  p.bras[1] = mixBras(brasRepos(-1, 0, 8), mixBras(brasSur(p, 1, haut, [-1, 0.3, -0.5]), brasSur(p, 1, claque, [-1, 0.2, -0.6]), va), arme);
  p.bras[0] = brasFK([-30 * arme, 0, 30 * arme + 8], -40 * arme - 10);
  couVers(p, 0, -10 * arme, 0);
  visage(p, f < Ta ? 'carnassier' : 'joie', f < Ta ? 'dents' : 'rire');
  p.regard = [0, 1];
  if (f >= Ta && f < Ta + 3) p.paupiere = 2;
  p.chapeau = { dy: 0.04 * choc, rx: -8 * choc, rz: 0 };
  if (o.effets !== false) p.particules = gerbe(f, Ta, seed + 'tp', { n: 10, o: claque, etal: [0.04, 0.04, 0.04], vh: [0.6, 1.2], vy: [0.3, 1.0], g: 1, frein: 4, taille: [0.035, 0.06], couleurs: ETINCELLES, vie: 14 });
  return fini(p, {}, {}, { claque });
}

// ═══════════════ TECHNICIEN DE 1976 ═══════════════

/** Prise du technicien sur le bras du « mannequin » (repère du technicien) : poignet d'Elmer suspendu devant lui. */
export const TIRE_CIBLE: V3 = [-0.08, 1.2, 0.62];
// ——— Tirer le mannequin ———
/** tireMannequin : saisit = ses mains se ferment sur le bras ; tire = premier coup (trois coups espacés de 10 images). `cible` = point saisi. */
export const TIRE_M_CLES = { saisit: 7, tire: 16 };
function poseTireM(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Sa = cle(o, TIRE_M_CLES, 'saisit'), Ti = cle(o, TIRE_M_CLES, 'tire');
  const cible = o.cible ?? TIRE_CIBLE;
  let coup = 0;
  for (const t of [Ti, Ti + 10, Ti + 20]) coup = Math.max(coup, bump(f, t - 2, t + 6));
  const tire = sm(Ti - 4, Ti, f);
  p.pos = [0, 0, -0.05 * tire - 0.04 * coup];
  p.hanche = 0.6 - 0.08 * tire;
  pieds(p, [0.17, 0, 0.18 * tire + 0.05], [-0.17, 0, -0.2 * tire]);
  p.s = 1 - 0.06 * coup;
  p.torse = [10 * sm(0, Sa, f) * (1 - tire) - 18 * tire - 6 * coup, -6 * tire, 0];
  p.sT = 1 - 0.04 * coup;
  const tenue: V3 = [cible[0], cible[1] - 0.02 * coup, cible[2] - 0.06 * coup];
  const atteint = sm(0, Sa, f);
  p.bras[1] = mixBras(brasRepos(-1, 0, 8), brasSur(p, 1, tenue, [-1, -0.3, -0.5]), atteint);
  p.bras[0] = mixBras(brasRepos(1, 0, 8), brasSur(p, 0, [tenue[0] + 0.12, tenue[1] - 0.12, tenue[2] - 0.04], [1, -0.3, -0.5]), atteint);
  couVers(p, (o.tourne ?? 0) * (1 - atteint), 8 - 4 * coup, 0);
  visage(p, tire > 0.5 ? 'effort' : 'concentre', tire > 0.5 ? 'serre' : 'moue');
  p.joues = 0.6 * coup;
  p.regard = [0, 0];
  p.chapeau = { dy: 0.01 * coup, rx: -4 * coup, rz: 0 };
  return fini(p, { prise: { p: mainDe(p, 1), r: [0, 0, 0] } });
}

// ——— Se figer, bras tendu, le bras détaché dans la main ———
/** figeBras : f = 0 à l'instant où le bras se détache. fige = il ne bouge plus ; regarde = ses yeux descendent vers le bras. */
export const FIGE_CLES = { fige: 9, regarde: 28 };
/** Recul de la titubade (le long de son Z) ; 'lacheRecule' part de là. */
export const FIGE_RECUL = -0.28;
/** Le bras détaché tenu par le poignet : au bout de sa main droite (repère du technicien), bras tendu devant lui. */
const BRAS_TENU: V3 = [-0.24, 1.32, 0.44];
function poseFige(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Fg = cle(o, FIGE_CLES, 'fige'), Rg = cle(o, FIGE_CLES, 'regarde');
  const tit = kf(f, [[0, 0], [5, 1, E.out], [Fg, 1]]);
  const fige = sm(Fg - 2, Fg, f);
  const tremble = fige * 0.012 * Math.sin(f * 2.7);
  p.pos = [tremble, 0.05 * bump(f, 0, 6), -0.05 + FIGE_RECUL * tit + 0.05];
  p.hanche = 0.6;
  pieds(p, [0.17, 0.08 * bump(f, 0, 7), p.pos[2] + 0.05], [-0.17, 0, p.pos[2] - 0.1]);
  p.s = 1 + 0.12 * bump(f, 0, 6) - 0.06 * bump(f, 6, 11) + 0.04 * fige;
  p.torse = [-14 * (1 - fige) - 4, 0, 0];
  p.sT = 1 + 0.06 * fige;
  const moulin = brasFK([-60 + 50 * Math.sin(f * 0.9), 0, 40], -30);
  p.bras[1] = mixBras(moulin, brasSur(p, 1, add(p.pos, BRAS_TENU), [-1, -0.2, -0.6]), sm(3, Fg, f));
  p.bras[0] = mixBras(brasFK([-50 - 40 * Math.sin(f * 0.8), 0, 60], -40), brasFK([-14, 0, 22], -40), fige);
  couVers(p, -8 * sm(Rg, Rg + 10, f), -6 + 14 * sm(Rg, Rg + 10, f), 0);
  visage(p, 'surpris', f < Rg ? 'O' : 'ondule');
  if (f >= Rg) visage(p, 'panique', 'ondule');
  p.regard = f < Rg ? [0, 0] : [-1, -1];
  p.teteS = [1, 1 + 0.06 * fige, 1];
  p.chapeau = { dy: 0.08 * bump(f, 0, 10) + 0.02 * fige, rx: -10 * bump(f, 0, 10), rz: 0 };
  const main = mainDe(p, 1);
  const balance = f < Fg + 15 ? wobble(f, 2, 18, 1.2, 2.2) : 0.6 * Math.sin(f * 2.7);
  return fini(p, { brasElmer: { p: [main[0], main[1] - 0.09, main[2]], r: [balance, 0, 0] } });
}

// ——— Lâcher le bras et reculer, horrifié ———
/** lacheRecule : lache = la main s'ouvre (le bras tombe et reste au sol) ; recule = il recule à petits pas, mains levées. */
export const LACHE_CLES = { lache: 8, recule: 14 };
export const RECULE_PAS = 9;
export const RECULE_LONGUEUR = 0.24;
export const RECULE_DISTANCE = 1.3;
/** Recul (le long de −Z) à l'image f : il s'arrête à RECULE_DISTANCE. */
export function avanceRecule(f: number, cles?: Record<string, number>): number {
  const R = cles?.recule ?? LACHE_CLES.recule;
  return -Math.min(RECULE_DISTANCE, Math.max(0, f - R) * (RECULE_LONGUEUR / RECULE_PAS));
}
/** Où est le bras détaché (repère du technicien, SANS son recul) après qu'il l'a lâché : chute, rebond, il reste couché. */
function brasTombe(f: number, L: number, depart: V3): Prise {
  const t = Math.max(0, f - L) / 30;
  const yh = depart[1] - 4.9 * t * t;
  const sol = 0.11; // le bras couché fait 0,2 d'épaisseur
  if (yh > sol) return { p: [depart[0], yh, depart[2] + 0.3 * t], r: [Math.min(90, 220 * t), 0, 0] };
  const tc = Math.sqrt((depart[1] - sol) / 4.9);
  const ap = Math.max(0, t - tc) * 30;
  return { p: [depart[0], sol + 0.12 * bump(ap, 0, 7), depart[2] + 0.3 * tc + 0.06 * Math.min(1, ap / 7)], r: [90, 0, wobble(ap, 0, 8, 3, 6)] };
}
function poseLache(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const La = cle(o, LACHE_CLES, 'lache'), Re = cle(o, LACHE_CLES, 'recule');
  const recule = f >= Re;
  const av = avanceRecule(f, o.cles);
  p.pos = [0.012 * Math.sin(f * 2.7), 0, FIGE_RECUL];
  if (recule && av > -RECULE_DISTANCE + 0.001) {
    p.hanche = 0.58;
    // petits pas en arrière (la marche jouée à l'envers)
    const u = frac((f - Re) / (2 * RECULE_PAS));
    const pied = (k: number): V3 => {
      const v = frac(u + k * 0.5);
      if (v < 0.5) return [0, 0, -RECULE_LONGUEUR / 2 + (v / 0.5) * RECULE_LONGUEUR];
      const s = (v - 0.5) / 0.5;
      return [0, 0.05 * Math.sin(Math.PI * s), RECULE_LONGUEUR / 2 - RECULE_LONGUEUR * E.inOut(s)];
    };
    const g = pied(0), d = pied(1);
    pieds(p, add([0.17, 0, FIGE_RECUL], g), add([-0.17, 0, FIGE_RECUL], d));
  } else {
    p.hanche = 0.6;
    pieds(p, [0.17, 0, FIGE_RECUL], [-0.17, 0, FIGE_RECUL - 0.1]);
  }
  const lache = sm(La - 2, La + 3, f);
  p.s = 1 + 0.04 * (1 - lache) - 0.08 * bump(f, La, La + 6) + 0.03 * Math.sin(f * 0.8) * (recule ? 1 : 0);
  p.torse = [-12 * lache - 4, 0, 0];
  p.sT = 1 + 0.06 * (1 - lache);
  const tenu = brasSur(p, 1, add([0, 0, FIGE_RECUL], BRAS_TENU), [-1, -0.2, -0.6]);
  const parade = (k: 0 | 1, sx: number) => brasSur(p, k, add(p.pos, [sx * 0.3, 1.45 + 0.03 * Math.sin(f * 1.9 + sx), 0.36]), [sx, -0.3, -0.5]);
  p.bras[1] = mixBras(tenu, parade(1, -1), sm(La, La + 6, f));
  p.bras[0] = mixBras(brasFK([-14, 0, 22], -40), parade(0, 1), sm(La, La + 6, f));
  couVers(p, 0, 16 * (1 - sm(La + 4, La + 12, f)) - 4, 4 * Math.sin(f * 0.9) * lache);
  visage(p, 'panique', f < La + 6 ? 'ondule' : 'cri');
  p.regard = f < La + 10 ? [-1, -1] : [0, -1];
  p.teteS = [1, 1.06, 1];
  p.chapeau = { dy: 0.02 + 0.015 * Math.abs(Math.sin(f * 1.5)), rx: -3, rz: 0 };
  // le bras tombe là où il était tenu, et y reste (indépendant de son recul : on retire l'avance)
  const depart = add([0, 0, FIGE_RECUL], add(BRAS_TENU, [0, -0.09, 0]));
  const b = f < La ? { p: depart, r: [0.6 * Math.sin(f * 2.7), 0, 0] as V3 } : brasTombe(f, La, depart);
  const bras: Prise = { p: [b.p[0], b.p[1], b.p[2] - av], r: b.r };
  const parts: Particule[] = [];
  if (o.effets !== false) {
    const tc = La + 30 * Math.sqrt((depart[1] - 0.11) / 4.9);
    parts.push(...gerbe(f, Math.round(tc), seed + 'bt', { n: 8, o: [bras.p[0], 0.04, bras.p[2] - av * 0], etal: [0.15, 0, 0.1], vh: [0.3, 0.8], vy: [0.2, 0.6], g: 2, taille: [0.03, 0.06], couleurs: POUSSIERE, vie: 14 }).map((q) => ({ ...q, p: [q.p[0], q.p[1], q.p[2]] as V3 })));
  }
  p.particules = parts;
  return fini(p, { brasElmer: bras });
}

// ═══════════════ LÉGISTE ═══════════════

/** examinePiece : penche = il se penche ; saisit = la pince attrape la pièce ; leve = il la lève à hauteur d'yeux ; lit = il lit l'année (sourcils levés). `cible` = la pièce au départ. */
export const EXAMINE_CLES = { penche: 8, saisit: 22, leve: 34, lit: 48 };
export const EXAMINE_DUREE = 80;
export const EXAMINE_CIBLE: V3 = [-0.05, 0.98, 0.62];
/** Longueur de la pince, de la main au bout des mors. */
export const PINCE_LONGUEUR = 0.22;
function poseExamine(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Pn = cle(o, EXAMINE_CLES, 'penche'), Sa = cle(o, EXAMINE_CLES, 'saisit'), Le = cle(o, EXAMINE_CLES, 'leve'), Li = cle(o, EXAMINE_CLES, 'lit');
  const cible = o.cible ?? EXAMINE_CIBLE;
  debout(p, f, seed);
  const pen = sm(0, Pn, f) * (1 - sm(Le, Le + 10, f));
  const leve = sm(Le, Le + 10, f);
  p.hanche = 0.605 - 0.05 * pen;
  p.torse = [30 * pen - 4 * leve, 0, 0];
  p.s = 1 - 0.04 * bump(f, Sa - 2, Sa + 4) + wobble(f, Li, 0.04, 3, 6);
  // le bout de la pince : au-dessus de la pièce, puis dessus, puis devant ses yeux
  const yeux: V3 = [-0.02, 1.48 + 0.02 * Math.sin(f / 7), 0.46];
  const audessus: V3 = add(cible, [0, 0.1, 0]);
  const bout: V3 = f < Sa ? mix3(audessus, cible, sm(Sa - 8, Sa, f)) : mix3(add(cible, [0, 0.03 * sm(Sa, Sa + 6, f), 0]), yeux, leve);
  // main : derrière le bout de la pince, pince inclinée vers le bas puis vers l'avant
  const dir: V3 = leve > 0.5 ? [0.35, 0.25, 1] : [0.1, -1, 0.35];
  const n = Math.hypot(dir[0], dir[1], dir[2]);
  const main: V3 = [bout[0] - (dir[0] / n) * PINCE_LONGUEUR, bout[1] - (dir[1] / n) * PINCE_LONGUEUR, bout[2] - (dir[2] / n) * PINCE_LONGUEUR];
  p.bras[1] = brasSur(p, 1, main, [-1, -0.4, -0.5]);
  // l'autre main s'appuie au bord de la table, puis se pose sur la hanche
  p.bras[0] = mixBras(brasRepos(1, 0, 8), brasSur(p, 0, [0.38, 0.92, 0.42], [1, 0, -0.5]), pen);
  couVers(p, -6 * leve + (o.tourne ?? 0) * sm(Li, Li + 8, f), 34 * pen - 8 * leve, 10 * leve * Math.sin(f / 9));
  if (f < Sa) visage(p, 'concentre', 'moue');
  else if (f < Li) visage(p, 'plisse', 'moue');
  else visage(p, 'surpris', f < Li + 14 ? 'O' : 'coin');
  p.regard = f < Le ? [0, -1] : [0, 0];
  if (f >= Li - 3 && f < Li) p.paupiere = 2;
  p.teteS = [1, 1 + 0.04 * bump(f, Li, Li + 8), 1];
  const piece: Prise = { p: f < Sa ? cible : bout, r: [0, leve * 15 * Math.sin(f / 6), 0] };
  return fini(p, { pince: { p: mainDe(p, 1), r: rotVers(dir) }, piece });
}

// ═══════════════ CURIEUX DE 1910 ═══════════════

/** faitLaQueue : en boucle. Piétine, se hausse sur la pointe des pieds pour voir devant (côté `cote`, défaut +1), soupire d'impatience. */
export const QUEUE_PERIODE = 96;
function poseQueue(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const c = o.cote ?? 1;
  const ph = frac((f + 97 * Math.floor(noise(seed + 'q', 0.5) * 7)) / QUEUE_PERIODE) * QUEUE_PERIODE;
  const w = debout(p, f, seed);
  const pointe = bump(ph, 30, 62);
  const pietine = ph > 70 ? Math.max(0, Math.sin((ph - 70) * 0.8)) : 0;
  p.pos = [0.03 * w + c * 0.06 * pointe, 0.07 * pointe, 0];
  pieds(p, [0.16 + c * 0.06 * pointe, 0.07 * pointe * 0 + 0.04 * pietine, 0.05], [-0.16 + c * 0.06 * pointe, 0, -0.05], 30 * pointe, 30 * pointe);
  p.s = 1 + 0.05 * pointe - 0.02 * pietine;
  p.torse = [3 + 5 * pointe, 0, -c * 7 * pointe + 2 * w];
  p.sT = 1 + 0.008 * p.respire + 0.03 * pointe;
  // mains jointes devant
  const devant = (sx: number): V3 => horsPose(p, [sx * 0.05, 0.78, 0.22]);
  p.bras = [brasSur(p, 0, devant(1), [1, -0.2, -0.5]), brasSur(p, 1, devant(-1), [-1, -0.2, -0.5])];
  couVers(p, c * 16 * pointe + (o.tourne ?? 0) * bump(ph, 66, 92), -6 * pointe, -c * 6 * pointe);
  if (pointe > 0.4) visage(p, 'surpris', 'O');
  else if (ph > 70) visage(p, 'agace', 'moue');
  else visage(p, 'content', 'sourire');
  if (pointe > 0.4) p.regard = [c, 0];
  p.chapeau = { dy: 0, rx: wobble(ph, 62, 5, 3, 6), rz: 0 };
  return fini(p);
}

/** glissePiece : avance = il fait un pas ; tend = la main part vers la bouche ; glisse = la pièce entre ; recule = il revient, frissonnant. `cible` = la bouche d'Elmer. */
export const GLISSE_CLES = { avance: 0, tend: 12, glisse: 22, recule: 32 };
export const GLISSE_DUREE = 60;
export const GLISSE_PAS = 0.35;
export const GLISSE_CIBLE: V3 = [-0.06, 1.43, 0.95];
function poseGlisse(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Av = cle(o, GLISSE_CLES, 'avance'), Te = cle(o, GLISSE_CLES, 'tend'), Gl = cle(o, GLISSE_CLES, 'glisse'), Rc = cle(o, GLISSE_CLES, 'recule');
  const cible = o.cible ?? GLISSE_CIBLE;
  const z = GLISSE_PAS * sm(Av, Av + 10, f) * (1 - sm(Rc, Rc + 12, f));
  p.pos = [0, 0.04 * bump(f, Av, Av + 10) + 0.04 * bump(f, Rc, Rc + 12), z];
  p.hanche = 0.6;
  const zg = GLISSE_PAS * sm(Av, Av + 6, f) * (1 - sm(Rc + 4, Rc + 10, f)), zd = GLISSE_PAS * sm(Av + 4, Av + 10, f) * (1 - sm(Rc, Rc + 8, f));
  pieds(p, [0.16, 0.05 * bump(f, Av, Av + 6), 0.06 + zg], [-0.16, 0.05 * bump(f, Av + 4, Av + 10), -0.04 + zd]);
  const tend = sm(Te - 4, Te + 4, f) * (1 - sm(Gl + 2, Gl + 8, f));
  const frisson = f >= Gl ? Math.exp(-(f - Gl) / 10) * Math.sin((f - Gl) * 2.6) : 0;
  p.s = 1 - 0.06 * bump(f, Gl, Gl + 6) + 0.03 * frisson;
  p.torse = [16 * tend + 4 * frisson, 0, 3 * frisson];
  p.sT = 1 - 0.08 * bump(f, Gl, Gl + 8);
  const glisse = sm(Gl - 3, Gl, f);
  const doigts: V3 = [cible[0], cible[1] + 0.02, cible[2] - 0.1 + 0.08 * glisse];
  p.bras[1] = mixBras(brasRepos(-1, 0, 8), brasSur(p, 1, doigts, [-1, -0.3, -0.5], true), tend);
  p.bras[0] = mixBras(brasRepos(1, 0, 8), brasSur(p, 0, horsPose(p, [0.06, 1.14, 0.2]), [1, -0.3, -0.5]), sm(Gl, Gl + 5, f) * (1 - sm(Rc + 6, Rc + 14, f)));
  couVers(p, (o.tourne ?? 0) * sm(Rc + 4, Rc + 12, f), 4 * tend - 6 * bump(f, Gl, Gl + 10), 0);
  if (f < Te) visage(p, 'surpris', 'O');
  else if (f < Gl) visage(p, 'concentre', 'moue');
  else if (f < Rc + 6) visage(p, 'aie', 'grimace');
  else visage(p, 'ravi', 'rire');
  p.regard = [0, 0];
  if (f >= Gl && f < Gl + 4) p.paupiere = 2;
  p.chapeau = { dy: 0.03 * bump(f, Gl, Gl + 8), rx: wobble(f, Gl, 7, 3, 6), rz: 0 };
  const main = mainDe(p, 1);
  const piece: Prise = f < Gl ? { p: [main[0] + 0.02, main[1] + 0.02, main[2] + 0.1], r: [0, 0, 90] } : { p: [cible[0], cible[1], cible[2]], r: [0, 0, 90] };
  if (o.effets !== false) p.particules = gerbe(f, Gl, seed + 'gl', { n: 8, o: cible, etal: [0.02, 0.02, 0.02], vh: [0.4, 0.9], vy: [0.3, 0.9], g: 1, frein: 4, taille: [0.025, 0.045], couleurs: ETINCELLES, vie: 12 });
  return fini(p, { piece });
}

// ═══════════════ SPECTATEURS DE CINÉMA ═══════════════

/** Fauteuil : `at` = le sol sous le bord avant de l'assise ; assise à y = SIEGE.y ; accoudoirs à SIEGE.accoudoir (x = ±0,42). */
export const SIEGE = { y: 0.3, z: -0.22, accoudoir: 0.6 };
function assise(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  p.hanche = SIEGE.y + 0.12;
  p.pos = [0, 0, SIEGE.z];
  p.jambes = [jambeVers(p, 0, [0.15, 0, 0.4]), jambeVers(p, 1, [-0.15, 0, 0.4])];
  p.torse = [-8 + 2 * Math.sin(f / 23), 3 * noise(seed + 'ty', f / 40), 0];
  p.sT = 1 + 0.01 * p.respire;
  const acc = (sx: number) => brasVers(p, sx > 0 ? 0 : 1, [sx * 0.4, SIEGE.accoudoir - 0.0 + 0.04, 0.12], [sx, 0.1, -0.6]);
  p.bras = [acc(1), acc(-1)];
  couVers(p, (o.tourne ?? 0) + 6 * noise(seed + 'cy', f / 50), -6 + 2 * Math.sin(f / 30), 0);
  visage(p, 'concentre', 'neutre');
  p.regard = [Math.round(noise(seed + 'rx', f / 60) * 0.7), 1];
  return p;
}
/** assisCinema : assis, regarde l'écran (un peu en haut) ; `humeur` 0 = tranquille … 1 = cramponné aux accoudoirs, inquiet. */
function poseCinema(f: number, seed: string, o: Opts): Pose {
  const p = assise(f, seed, o);
  const h = clamp(o.humeur ?? 0, 0, 1);
  p.torse = [p.torse[0] + 10 * h, p.torse[1], 0];
  p.sT = 1 - 0.04 * h + 0.01 * p.respire;
  if (h > 0.5) visage(p, 'inquiet', f % 30 < 15 ? 'ondule' : 'serre');
  else if (noise(seed + 'ex', f / 70) > 0.3) visage(p, 'emerveille', 'O');
  return fini(p);
}
/** sursaute : saut = il bondit dans son fauteuil (bras en l'air, pop-corn qui vole) ; cache = il se cache les yeux et regarde entre ses doigts. */
export const SURSAUTE_CLES = { saut: 6, cache: 22 };
export const SURSAUTE_DUREE = 60;
function poseSursaute(f: number, seed: string, o: Opts): Pose {
  const p = assise(f, seed, o);
  const Sa = cle(o, SURSAUTE_CLES, 'saut'), Ca = cle(o, SURSAUTE_CLES, 'cache');
  const saut = bump(f, Sa - 1, Sa + 9);
  const cache = sm(Ca - 4, Ca + 2, f);
  p.pos = [p.pos[0], 0.17 * saut, p.pos[2] - 0.03 * saut];
  p.s = 1 - 0.06 * bump(f, Sa - 4, Sa) + 0.14 * saut - 0.08 * bump(f, Sa + 8, Sa + 14);
  p.torse = [-14 * saut + 14 * cache, 0, 0];
  const tremble = cache * Math.sin(f * 2.4);
  for (const k of [0, 1] as const) {
    const sx = k === 0 ? 1 : -1;
    const enlair = brasFK([-150, 0, sx * 30], -30);
    const yeux = brasSur(p, k, teteA(p, [sx * 0.12, 0.05 + 0.006 * tremble, 0.4]), [sx, -0.5, -0.4]);
    p.bras[k] = mixBras(mixBras(p.bras[k], enlair, sm(Sa - 1, Sa + 3, f) * (1 - sm(Sa + 10, Sa + 16, f))), yeux, cache);
  }
  couVers(p, 0, -8 * saut + 12 * cache + 2 * tremble, 0);
  if (f < Sa) visage(p, 'concentre', 'neutre');
  else if (f < Ca) visage(p, 'panique', 'cri');
  else visage(p, 'panique', 'ondule');
  p.regard = [0, 1];
  p.teteS = [1, 1 + 0.08 * saut, 1];
  p.chapeau = { dy: 0.06 * saut, rx: -10 * saut, rz: 0 };
  if (o.effets !== false) p.particules = gerbe(f, Sa, seed + 'pc', { n: 12, o: [0, SIEGE.y + 0.32, 0.05], etal: [0.12, 0.04, 0.08], vh: [0.3, 0.9], vy: [1.4, 2.4], g: 6, taille: [0.04, 0.07], couleurs: POPCORN, vie: 26, sol: 0 });
  return fini(p);
}

// ——— Inscription ———
export const ACTIONS_MCCURDY: ActionMcCurdy[] = [
  'marcheFanfaron', 'monteWagon', 'ressortDecu', 'raide', 'suspendu', 'porte', 'attendMontre', 'soupire', 'rendCercueil', 'fauxPleurs',
  'porteCercueil', 'tapeMain', 'tireMannequin', 'figeBras', 'lacheRecule', 'examinePiece', 'faitLaQueue', 'glissePiece', 'assisCinema', 'sursaute',
];
const POSES: Record<ActionMcCurdy, (f: number, s: string, o: Opts) => Pose> = {
  marcheFanfaron: poseFanfaron,
  monteWagon: poseMonte,
  ressortDecu: poseDecu,
  raide: poseRaide,
  suspendu: poseSuspendu,
  porte: posePorte,
  attendMontre: poseAttend,
  soupire: poseSoupire,
  rendCercueil: poseRend,
  fauxPleurs: posePleurs,
  porteCercueil: posePorteCercueil,
  tapeMain: poseTape,
  tireMannequin: poseTireM,
  figeBras: poseFige,
  lacheRecule: poseLache,
  examinePiece: poseExamine,
  faitLaQueue: poseQueue,
  glissePiece: poseGlisse,
  assisCinema: poseCinema,
  sursaute: poseSursaute,
};
/** Avance (le long de +Z) des gestes qui se déplacent. */
export function avanceMcCurdy(action: ActionMcCurdy, f: number, o: OptionsAction = {}): number {
  switch (action) {
    case 'marcheFanfaron':
      return FANFARON_VITESSE * f;
    case 'ressortDecu': {
      const Ma = o.cles?.marche ?? DECU_CLES.marche;
      return Math.max(0, f - Ma) * DECU_VITESSE;
    }
    case 'porteCercueil': {
      const Ch = o.cles?.charge ?? PORTE_C_CLES.charge;
      return Math.min(f, Ch) * PORTE_C_VITESSE;
    }
    case 'lacheRecule':
      return avanceRecule(f, o.cles);
    default:
      return 0;
  }
}
enregistreActions(ACTIONS_MCCURDY, {
  pose: (action, f, graine, o) => POSES[action as ActionMcCurdy](f, graine, o),
  avance: (action, f, o) => avanceMcCurdy(action as ActionMcCurdy, f, o),
});
