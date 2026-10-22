import * as THREE from 'three';
import { bump, E, kf, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, JambePose, Particule, Pose } from './poses';
import { echelleTorse, enregistreActions, mixPose, _atelier } from './ouvrier';
import type { ActionTunnel, OptsInternes } from './ouvrier';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import type { ExtraTunnel, PoseTunnel } from './tunnelTenue';

// Gestes du 'voyageur' de la vidéo 6 « et si on creusait un trou à travers la Terre ? », inscrits auprès de
// humain/ouvrier.ts : ils se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain, mainsHumain) et
// avec n'importe quelle tenue. Fonctions PURES de l'image locale f. Repère : il regarde +Z, +X = sa main GAUCHE.
//
// AU SOL (pivot = ses pieds) :
//   'pencheTrou'      se penche au bord du trou, regarde dedans, pousse un caillou du pied, tend l'oreille
//   'ajusteLunettes'  baisse ses lunettes d'aviateur sur ses yeux (elles claquent), poings serrés, décidé
//   'plonge'          recule d'un temps, deux pas d'élan, appel sur la margelle, plongeon bras en avant (il part tout seul)
// EN L'AIR (pivot = le CENTRE du corps ; c'est le chapitre qui le déplace) :
//   'chute'           tête en bas, bras et jambes qui battent ; `humeur` 0 = terreur … 1 = euphorie
//   'apesanteur'      flotte, se retourne lentement (tête en bas → tête en haut), ses lunettes se décollent et dérivent
//   'remonte'         tête en haut, bras tendus vers le haut ; `frein` 0 = il file … 1 = presque arrêté
// AU BORD (pivot = le centre du corps suspendu ; il regarde le VIDE, le bord est dans son DOS : BORD) :
//   'attrapeBord'     immobile en l'air une demi-seconde, puis une main se pose tranquillement sur le bord
//   'seHisse'         deuxième main sur le bord, il se ramasse, et d'une poussée s'assied dessus (comme sur un comptoir)
//   'assisBord'       assis jambes dans le vide, époussette son casque
//   'regardeMontre'   lève le poignet, hausse les épaules, moue satisfaite (assis par défaut ; `assis: false` = debout)

const { vie, gerbe, sm, clamp, lerp, brasRepos, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, brasVers, jambeVers, pieds, couVers, pointTeteS, debout } = _atelier;
type Opts = OptsInternes;

const POUSSIERE = ['#e3d3b4', '#d2c09c', '#c4b08a', '#efe4cb'];
const CAILLOU = ['#8f949b', '#a7abb1', '#7d8289'];

// ——— Géométrie (mêmes outils que humain/pont.ts) ———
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

/** Hauteur du centre du corps au-dessus de ses pieds : le pivot des gestes en l'air. */
export const CENTRE_VOYAGEUR = 0.95;
/** Tourne tout le corps autour de son CENTRE (et non de ses pieds) et pose ce centre en `c` (repère de l'action). */
function autourCentre(p: Pose, rot: V3, c: V3 = [0, 0, 0]) {
  p.rot = rot;
  _e.set(rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ');
  _v.set(0, CENTRE_VOYAGEUR * p.s, 0).applyEuler(_e);
  p.pos = [c[0] - _v.x, c[1] - _v.y, c[2] - _v.z];
}
function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
/** Col et sangles soulevés par le vent (amplitude 0…1), en battements rapides ; `lent` = flottement d'apesanteur. */
function auVent(f: number, a: number, lent = false): ExtraTunnel {
  const w = lent ? 0.11 : 1.9;
  return {
    col: [a * (58 + 30 * Math.sin(f * w)), a * (58 + 30 * Math.sin(f * w + 2.1))],
    sangles: [a * (30 + 22 * Math.sin(f * w * 0.8 + 1)), a * (30 + 22 * Math.sin(f * w * 0.8 + 3.3))],
  };
}
/** Dernière mise au point : repères des deux mains (mainG, mainD), autres repères, état des lunettes et du col. */
function fini(p: Pose, reperes: Record<string, V3> = {}, extra: ExtraTunnel = {}): Pose {
  p.reperes = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), ...reperes };
  (p as PoseTunnel).tunnel = { visiere: 1, ...extra };
  return p;
}

// ——— Se pencher au bord du trou ———
/** pencheTrou : penche = il est penché ; caillou = son pied pousse le caillou ; ecoute = il tend l'oreille ; releve = il se redresse. */
export const PENCHE_CLES = { penche: 10, caillou: 30, ecoute: 46, releve: 100000 };
export const PENCHE_DUREE = 90;
/** Distance (le long de son +Z) entre ses pieds et le vide : le caillou part de là. Planter le personnage à cette distance du bord intérieur. */
export const PENCHE_BORD = 0.45;
/** Position du caillou (repère du personnage) : posé au bord, puis en chute libre dans le trou. */
export function caillouTrou(f: number, cles?: Record<string, number>): V3 {
  const t = Math.max(0, f - (cles?.caillou ?? PENCHE_CLES.caillou)) / 30;
  return [-0.13, 0.05 - 4.9 * t * t, PENCHE_BORD - 0.05 + Math.min(0.5, 0.75 * t)];
}
function posePenche(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const P = cle(o, PENCHE_CLES, 'penche'), K = cle(o, PENCHE_CLES, 'caillou'), Ec = cle(o, PENCHE_CLES, 'ecoute'), R = cle(o, PENCHE_CLES, 'releve');
  const fin = 1 - sm(R, R + 10, f);
  const pen = (kf(f, [[0, 0], [P, 1, E.inOut]]) + wobble(f, P, 0.07, 2.2, 5)) * fin;
  const ec = sm(Ec, Ec + 7, f) * fin;
  const coup = bump(f, K - 5, K + 3);
  const w = debout(p, f, seed);
  p.pos = [0.015 * w, 0, -0.12 * pen];
  p.hanche = 0.605 - 0.08 * pen;
  // le pied droit avance et pousse le caillou
  pieds(p, [0.17, 0, 0.06], [-0.15, 0.03 * coup, -0.02 + 0.3 * coup], 0, -18 * coup);
  p.s = 1 - 0.05 * bump(f, 0, P) + 0.03 * bump(f, Ec, Ec + 8);
  p.torse = [36 * pen - 10 * ec + 2 * Math.sin(f / 9), -c * 12 * ec, c * 5 * ec];
  p.sT = 1 + 0.008 * p.respire;
  couVers(p, -c * 34 * ec + (o.tourne ?? 0) * (1 - ec) * 0.3 + 5 * noise(seed + 'cy', f / 20), 30 * pen * (1 - 0.7 * ec), c * 18 * ec);
  // mains sur les genoux ; puis une main en cornet à l'oreille
  const genou = (sx: number): V3 => [sx * 0.2, 0.36, 0.2];
  p.bras[j] = mixBras(brasRepos(j === 0 ? 1 : -1, 0, 8), brasSur(p, j, genou(j === 0 ? 1 : -1), [j === 0 ? 1 : -1, 0.2, -0.6]), pen);
  const oreille = brasSur(p, i, teteA(p, [c * 0.43, 0.02, 0.1]), [c, -0.6, -0.3]);
  p.bras[i] = mixBras(mixBras(brasRepos(c, 0, 8), brasSur(p, i, genou(c), [c, 0.2, -0.6]), pen), oreille, ec);
  if (f < K - 3) visage(p, 'surpris', 'O');
  else if (f < Ec) visage(p, 'surpris', f < K + 8 ? 'ouvert' : 'O');
  else visage(p, 'perplexe', 'moue');
  p.regard = f < Ec ? [0, -1] : [-c, f % 34 < 17 ? 1 : 0];
  if ((f >= K + 10 && f < K + 13) || (f >= Ec + 16 && f < Ec + 19)) p.paupiere = 2;
  p.chapeau = { dy: 0, rx: wobble(f, P, 5, 3, 6), rz: 0 };
  const caillou = caillouTrou(f, o.cles);
  if (o.effets !== false) {
    const parts: Particule[] = [];
    if (caillou[1] > -7) parts.push({ p: caillou, s: 0.085, c: CAILLOU[0], r: [f * 23, f * 17, 0] }, { p: [caillou[0] + 0.07, caillou[1] * 1.15 + 0.02, caillou[2] + 0.04], s: 0.045, c: CAILLOU[1], r: [f * 31, 0, f * 13] });
    parts.push(...gerbe(f, K - 2, seed + 'cai', { n: 6, o: [-0.13, 0.04, PENCHE_BORD - 0.08], etal: [0.06, 0.01, 0.04], vh: [0.3, 0.8], vy: [0.3, 0.8], dir: [-40, 40], g: 3, taille: [0.03, 0.06], couleurs: POUSSIERE, vie: 14 }));
    p.particules = parts;
  }
  return fini(p, { caillou }, { visiere: 0 });
}

// ——— Ajuster ses lunettes ———
/** ajusteLunettes : saisit = ses mains sont sur les lunettes relevées ; baisse = elles claquent sur ses yeux ; pret = poings serrés, il hoche. */
export const AJUSTE_CLES = { saisit: 7, baisse: 15, pret: 26 };
export const AJUSTE_DUREE = 44;
/** Position des lunettes (0 = relevées … 1 = baissées) pendant 'ajusteLunettes'. */
export const visiereAjuste = (f: number, cles?: Record<string, number>) => {
  const S = cles?.saisit ?? AJUSTE_CLES.saisit, B = cles?.baisse ?? AJUSTE_CLES.baisse;
  return kf(f, [[S, 0], [B, 1, E.in]]);
};
function poseAjuste(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const S = cle(o, AJUSTE_CLES, 'saisit'), B = cle(o, AJUSTE_CLES, 'baisse'), Pr = cle(o, AJUSTE_CLES, 'pret');
  const v = visiereAjuste(f, o.cles);
  const haut = sm(0, S, f) * (1 - sm(B + 3, B + 10, f));
  const pret = sm(B + 4, Pr, f);
  debout(p, f, seed);
  p.s = 1 + 0.05 * bump(f, 0, S + 2) - 0.09 * bump(f, B, B + 6) + wobble(f, B + 6, 0.04, 3, 6) + 0.04 * bump(f, Pr, Pr + 8);
  p.hanche = 0.605 - 0.05 * bump(f, B, B + 7);
  pieds(p, [0.17 + 0.03 * pret, 0, 0.05], [-0.17 - 0.03 * pret, 0, -0.05]);
  p.torse = [-5 * haut - 7 * pret + 9 * bump(f, B, B + 6), 3 * noise(seed + 'ty', f / 30), 0];
  p.sT = 1 + 0.04 * pret + 0.008 * p.respire;
  couVers(p, (o.tourne ?? 0) * pret, -8 * haut + 14 * bump(f, B, B + 5) + 12 * bump(f, Pr, Pr + 7), 0);
  const prise = (sx: number): V3 => teteA(p, [sx * 0.31, 0.33 - 0.285 * v, 0.34]);
  const poing = (sx: number) => brasFK([18, 0, sx * 17], -62);
  for (const k of [0, 1] as const) {
    const sx = k === 0 ? 1 : -1;
    p.bras[k] = mixBras(mixBras(brasRepos(sx, 0, 8), brasSur(p, k, prise(sx), [sx, -0.5, -0.4]), haut), poing(sx), pret);
  }
  p.lunettes = { dy: 0, dz: 0.07 * bump(f, S, B) + 0.02 * bump(f, B, B + 4), rx: wobble(f, B, 7, 4, 7), rz: 0 };
  if (f < S) visage(p, 'content', 'sourire');
  else if (f < B + 5) visage(p, 'concentre', 'serre');
  else visage(p, 'carnassier', 'coin');
  p.regard = f < B ? [0, 1] : [0, 0];
  if (f >= B && f < B + 4) p.paupiere = 2;
  p.chapeau = { dy: 0.015 * bump(f, B, B + 5), rx: wobble(f, B, 6, 3.5, 6), rz: 0 };
  return fini(p, {}, { visiere: v, ...auVent(f, 0.12 * bump(f, B, B + 9)) });
}

// ——— Prendre son élan et plonger ———
/** plonge : elan = il part (avant : il se ramasse) ; appel = son pied quitte la margelle. */
export const PLONGE_CLES = { elan: 8, appel: 22 };
/** Point d'appel par défaut (repère du personnage : le dessus d'une margelle de 0,25, à 0,55 devant lui ; ou `cible`). */
export const PLONGE_APPEL: V3 = [0, 0.25, 0.55];
/** Distance (le long de son +Z) entre son départ et le point où son centre passe au niveau du sol : le milieu du trou. Réglable par `cles.portee`. */
export const PLONGE_PORTEE = 2.2;
/** Durée du vol entre l'appel et le passage du centre du corps au niveau du sol (images). */
export const PLONGE_VOL = 23;
export const PLONGE_DUREE = 60;
/** Centre du corps pendant le vol (repère du personnage), t = images depuis l'appel. */
function volPlonge(t: number, appel: V3, portee: number): V3 {
  return [appel[0], appel[1] + CENTRE_VOYAGEUR + 0.11 * t - 0.007 * t * t, appel[2] + ((portee - appel[2]) / 23.1) * t];
}
function posePlonge(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const El = cle(o, PLONGE_CLES, 'elan'), A = cle(o, PLONGE_CLES, 'appel');
  const appel = o.cible ?? PLONGE_APPEL;
  const portee = o.cles?.portee ?? PLONGE_PORTEE;
  const t = f - A;
  const parts: Particule[] = [];
  if (t < 0) {
    // il se ramasse (bras en arrière), puis deux foulées : la seconde monte sur la margelle
    const ram = bump(f, -2, El + 3);
    const u = clamp((f - El) / (A - El), 0, 1);
    const z = appel[2] * u ** 1.4;
    const y = appel[1] * sm(El + (A - El) * 0.45, A - 1, f) + 0.07 * Math.abs(Math.sin(2 * Math.PI * u)) * (u > 0 ? 1 : 0);
    p.pos = [0, y, z - 0.1 * ram * (1 - u)];
    p.hanche = 0.6 - 0.15 * ram * (1 - u) - 0.06 * sm(A - 4, A, f);
    const ph = 2 * Math.PI * u;
    const c = u > 0 ? 1 : 0;
    p.jambes = [jambe(-44 * Math.sin(ph) * c - 14 * ram * (1 - c), 3, 22 * ram + c * (22 + 46 * Math.max(0, Math.cos(ph)))), jambe(44 * Math.sin(ph) * c - 6 * ram * (1 - c), -3, 22 * ram + c * (22 + 46 * Math.max(0, -Math.cos(ph))))];
    p.torse = [16 * ram + 20 * u, 8 * Math.sin(ph) * c, 0];
    p.s = 1 - 0.1 * ram * (1 - u) - 0.1 * sm(A - 3, A, f);
    couVers(p, 0, -6 + 8 * u, 0);
    p.bras = [brasFK([50 * ram * (1 - c) + c * 52 * Math.sin(ph), 0, 10], -20 - 50 * c), brasFK([50 * ram * (1 - c) - c * 52 * Math.sin(ph), 0, -10], -20 - 50 * c)];
    visage(p, u > 0 ? 'carnassier' : 'concentre', 'serre');
    p.regard = [0, -1];
    p.chapeau = { dy: 0, rx: -6 * ram, rz: 0 };
    if (o.effets !== false) parts.push(...gerbe(f, El, seed + 'el', { n: 8, o: [0, 0.04, -0.08], etal: [0.16, 0.02, 0.1], vh: [0.5, 1.3], vy: [0.2, 0.8], dir: [140, 220], g: 1.4, frein: 3.5, taille: [0.05, 0.09], couleurs: POUSSIERE, vie: 18 }));
  } else {
    // le vol : il bascule autour de son centre, bras tendus devant, jambes serrées, pointes tendues
    p.s = 1 + 0.17 * bump(f, A - 1, A + 9) + 0.04;
    const pitch = kf(t, [[0, 0], [7, 62, E.out], [15, 140], [24, 168], [40, 176]]);
    autourCentre(p, [pitch, 0, 3 * Math.sin(t * 0.5)], volPlonge(t, appel, portee));
    p.hanche = 0.62;
    p.jambes = [jambe(9 - 5 * Math.sin(t * 0.7), 2, 6 + 8 * bump(t, 0, 8), 50), jambe(4 + 5 * Math.sin(t * 0.7), -2, 5 + 22 * bump(t, 0, 9), 50)];
    p.torse = [20 * (1 - sm(0, 5, t)) - 6, 0, 0];
    p.sT = 1.05;
    const leve = sm(-1, 6, t);
    p.bras = [brasFK([lerp(40, -176, leve), 0, lerp(12, 5, leve) + 2 * Math.sin(t)], -6 - 30 * (1 - leve)), brasFK([lerp(40, -172, leve), 0, -lerp(12, 5, leve) - 2 * Math.sin(t + 1)], -6 - 30 * (1 - leve))];
    p.cou = [-24 * sm(2, 10, t), 0, 0];
    visage(p, t < 12 ? 'idee' : 'panique', 'cri');
    p.joues = 0.5 * sm(8, 16, t);
    p.regard = [0, 0];
    p.chapeau = { dy: 0.015, rx: 0, rz: 3 * Math.sin(t * 1.3) };
  }
  if (o.effets !== false) {
    parts.push(...gerbe(f, A, seed + 'ap', { n: 12, o: [appel[0], appel[1] + 0.04, appel[2]], etal: [0.2, 0.02, 0.1], vh: [0.5, 1.5], vy: [0.4, 1.2], dir: [120, 240], g: 1.6, frein: 3, taille: [0.05, 0.1], couleurs: POUSSIERE, vie: 22 }));
    p.particules = parts;
  }
  return fini(p, { appel }, auVent(f, sm(4, 14, t)));
}

// ——— La chute ———
/** chute : sans `humeur`, la peur dure CHUTE_PEUR images puis tourne à l'euphorie en CHUTE_BASCULE images. */
export const CHUTE_PEUR = 34;
export const CHUTE_BASCULE = 30;
/** Humeur par défaut de la chute (0 = terreur … 1 = euphorie) à l'image f. */
export const humeurChute = (f: number) => sm(CHUTE_PEUR, CHUTE_PEUR + CHUTE_BASCULE, f);
function poseChute(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const h = clamp(o.humeur ?? humeurChute(f), 0, 1);
  const peur = 1 - h;
  p.s = 1.04 + 0.04 * Math.sin(f * 0.9);
  autourCentre(p, [-12 + 7 * noise(seed + 'rx', f / 12), (o.tourne ?? 0) + 16 * noise(seed + 'ry', f / 22), 180 + 11 * Math.sin(f * 0.21) + 7 * noise(seed + 'rz', f / 14) * peur], [0.07 * noise(seed + 'px', f / 9) * peur, 0.05 * Math.sin(f * 0.33), 0]);
  p.hanche = 0.62;
  p.torse = [8 * Math.sin(f * 0.5) * peur - 6 * h, 10 * Math.sin(f * 0.37), 5 * Math.sin(f * 0.6) * peur];
  p.sT = 1 + 0.03 * Math.sin(f * 1.1);
  p.largeur = (o.largeur ?? 1) * (1.05 + 0.03 * Math.sin(f * 1.7));
  p.epaisseur = (o.epaisseur ?? 1) * (1.14 + 0.07 * Math.sin(f * 1.7 + 1));
  const bras = (sx: number, ph: number): BrasPose => {
    const moulin = brasFK([-95 + 80 * Math.sin(f * 0.95 + ph), 0, sx * (55 + 28 * Math.sin(f * 0.95 + ph + 1.6))], -18 - 34 * Math.max(0, Math.sin(f * 0.95 + ph)));
    const croix = brasFK([-18 + 12 * Math.sin(f * 0.32 + ph), 0, sx * (104 + 12 * Math.sin(f * 0.5 + ph))], -8 - 6 * Math.sin(f * 0.4 + ph));
    return mixBras(moulin, croix, h);
  };
  p.bras = [bras(1, 0), bras(-1, 2.4)];
  const jb = (sx: number, ph: number): JambePose =>
    jambe(lerp(40 * Math.sin(f * 0.85 + ph), 10 * Math.sin(f * 0.35 + ph), h), sx * lerp(7, 17, h), lerp(38 + 32 * Math.sin(f * 0.85 + ph + 1.2), 14 + 9 * Math.sin(f * 0.4 + ph), h), 25);
  p.jambes = [jb(1, 0), jb(-1, Math.PI)];
  p.cou = [9 + 6 * Math.sin(f * 0.6) * peur, 9 * Math.sin(f * 0.3), 0];
  p.joues = 0.55 + 0.45 * Math.abs(Math.sin(f * 1.3));
  p.teteS = [1, 1 + 0.05 * Math.sin(f * 1.1), 1];
  if (h < 0.42) visage(p, 'panique', 'cri');
  else if (h < 0.62) visage(p, 'surpris', 'O');
  else visage(p, 'joie', Math.floor(f / 6) % 3 === 2 ? 'dents' : 'rire');
  p.regard = h < 0.42 ? [Math.round(Math.sin(f * 0.7)), -1] : [0, 0];
  p.chapeau = { dy: 0.02 * Math.abs(Math.sin(f * 1.5)), rx: 3 * Math.sin(f * 1.2), rz: 3 * Math.sin(f * 0.9) };
  p.lunettes = { dy: 0.008 * Math.sin(f * 1.7), dz: 0.01, rx: 0, rz: 2.5 * Math.sin(f * 1.4) };
  p.sac = -14 - 8 * Math.sin(f * 1.3);
  return fini(p, {}, auVent(f, 1));
}

// ——— L'apesanteur ———
/** apesanteur : tour = durée du retournement (tête en bas → tête en haut) ; decolle = ses lunettes quittent son nez ; rattrape = il les remet. */
export const APESANTEUR_CLES = { tour: 80, decolle: 12, rattrape: 60 };
/** Roulis du corps (degrés : 180 = tête en bas, 360 = tête en haut) pendant 'apesanteur'. */
export const roulisApesanteur = (f: number, cles?: Record<string, number>) => {
  const T = cles?.tour ?? APESANTEUR_CLES.tour;
  return 180 + 180 * E.inOut(clamp(f / T, 0, 1));
};
function poseApesanteur(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const De = cle(o, APESANTEUR_CLES, 'decolle'), Ra = cle(o, APESANTEUR_CLES, 'rattrape');
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  p.s = 1 + 0.03 * Math.sin(f / 11);
  autourCentre(p, [10 * Math.sin(f / 23), (o.tourne ?? 0) + 20 * Math.sin(f / 31), roulisApesanteur(f, o.cles) + 4 * Math.sin(f / 13)], [0.08 * Math.sin(f / 27), 0.06 * Math.sin(f / 19), 0]);
  p.hanche = 0.62;
  p.torse = [6 * Math.sin(f / 29), 8 * Math.sin(f / 37), 4 * Math.sin(f / 21)];
  p.sT = 1 + 0.02 * Math.sin(f / 15);
  p.jambes = [jambe(-20 + 15 * Math.sin(f / 19), 11, 40 + 17 * Math.sin(f / 23), 18), jambe(-6 + 15 * Math.sin(f / 19 + 2.2), -11, 30 + 17 * Math.sin(f / 23 + 2), 18)];
  const flotte = (sx: number, ph: number) => brasFK([-38 + 20 * Math.sin(f / 17 + ph), 0, sx * (64 + 18 * Math.sin(f / 21 + ph))], -36 + 15 * Math.sin(f / 13 + ph));
  p.bras = [flotte(1, 0), flotte(-1, 1.7)];
  p.cou = [-8 + 6 * Math.sin(f / 25), 8 * Math.sin(f / 33), 5 * Math.sin(f / 17)];
  // les lunettes se décollent, dérivent devant son nez, il les rattrape d'une main
  const dec = sm(De, De + 16, f) * (1 - sm(Ra, Ra + 7, f));
  p.lunettes = { dy: 0.11 * dec + 0.035 * Math.sin(f / 9) * dec, dz: 0.27 * dec + 0.04 * Math.sin(f / 12) * dec, rx: -22 * dec * Math.sin(f / 14), rz: 30 * dec * Math.sin(f / 17 + 1) };
  const lun: V3 = teteA(p, [0, 0.045 + p.lunettes.dy, G.tete / 2 + 0.04 + p.lunettes.dz]);
  const tend = bump(f, Ra - 9, Ra + 11);
  if (tend > 0) p.bras[i] = mixBras(p.bras[i], brasSur(p, i, teteA(p, [c * 0.3, 0.045 + p.lunettes.dy, G.tete / 2 + p.lunettes.dz]), [c, -0.5, -0.3]), tend);
  if (f >= De + 3 && f < De + 16) visage(p, 'surpris', 'O');
  else visage(p, 'content', 'sourire');
  p.regard = dec > 0.3 && f < De + 30 ? [0, 1] : [Math.round(Math.sin(f / 24)), 0];
  if (f % 46 >= 34 && !(f >= De && f < De + 18)) p.paupiere = 2; // longs clignements béats
  p.joues = 0.28 + 0.08 * Math.sin(f / 10);
  p.chapeau = { dy: 0.012 + 0.01 * Math.sin(f / 14), rx: 0, rz: 0 };
  p.sac = -6 * Math.sin(f / 18);
  return fini(p, { lunettes: lun }, auVent(f, 0.5, true));
}

// ——— La remontée ———
/** remonte : sans `frein`, il ralentit tout seul en REMONTE_DUREE images. */
export const REMONTE_DUREE = 70;
export const freinRemonte = (f: number) => sm(0, REMONTE_DUREE, f);
function poseRemonte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const fr = clamp(o.frein ?? freinRemonte(f), 0, 1);
  const v = 1 - fr;
  p.s = 1.1 - 0.1 * fr + 0.03 * Math.sin(f * 0.9) * v;
  autourCentre(p, [4 * Math.sin(f * 0.2) * v + 3 * Math.sin(f / 21) * fr, (o.tourne ?? 0) + 10 * noise(seed + 'ry', f / 25), 5 * Math.sin(f * 0.25) * v + 3 * Math.sin(f / 17) * fr], [0.04 * noise(seed + 'px', f / 8) * v, 0.03 * Math.sin(f * 0.4) * v + 0.02 * Math.sin(f / 9) * fr, 0]);
  p.hanche = 0.62;
  p.torse = [-4 * v, 6 * Math.sin(f * 0.3) * v, 3 * Math.sin(f * 0.45) * v];
  p.sT = 1 + 0.05 * v;
  p.largeur = (o.largeur ?? 1) * (1 + 0.04 * v);
  p.epaisseur = (o.epaisseur ?? 1) * (1 + 0.1 * v + 0.05 * Math.sin(f * 1.7) * v);
  const bras = (sx: number, ph: number) => brasFK([-173 + 6 * Math.sin(f * 0.7 + ph) * v + 5 * fr, 0, sx * (7 + 11 * fr + 4 * Math.sin(f * 0.5 + ph) * v)], -5 - 13 * fr);
  p.bras = [bras(1, 0), bras(-1, 1.9)];
  const jb = (sx: number, ph: number) => jambe(7 + 11 * Math.sin(f * 0.7 + ph) * v + 6 * Math.sin(f / 13 + ph) * fr, sx * (3 + 6 * fr), 8 + 20 * fr + 11 * Math.sin(f * 0.7 + ph + 1) * v + 7 * Math.sin(f / 11 + ph) * fr, 35 - 15 * fr);
  p.jambes = [jb(1, 0), jb(-1, 2.6)];
  p.cou = [-13 + 4 * Math.sin(f / 14), 6 * Math.sin(f / 19), 0];
  if (fr < 0.35) visage(p, 'joie', Math.floor(f / 6) % 3 === 2 ? 'dents' : 'rire');
  else if (fr < 0.75) visage(p, 'emerveille', 'grandSourire');
  else visage(p, 'idee', 'sourire');
  p.regard = [0, 1];
  p.joues = 0.6 * v * (0.6 + 0.4 * Math.abs(Math.sin(f * 1.3)));
  p.chapeau = { dy: 0.012 * v * Math.abs(Math.sin(f * 1.5)), rx: 2 * Math.sin(f * 1.2) * v, rz: 0 };
  p.sac = 10 * v + 5 * Math.sin(f * 1.3) * v;
  return fini(p, {}, auVent(f, 0.15 + 0.85 * v));
}

// ——— Le bord : attraper, se hisser, s'asseoir ———
/**
 * Le bord, dans le repère de ces gestes (origine = le centre du corps suspendu) : son arête est la droite y = BORD[1],
 * z = BORD[2] (elle court le long de X), DANS SON DOS ; le sol est derrière lui, il regarde le vide (+Z). Autre place : `cible`.
 * Mise en place : placeAuBord(pointDeLArete, yaw) → `at`.
 */
export const BORD: V3 = [0, 0.22, -0.3];
/** attrapeBord : pose = la main se pose sur le bord (avant : il est immobile en l'air). */
export const ATTRAPE_CLES = { pose: 15 };
export const ATTRAPE_DUREE = 40;
/** seHisse : deux = la deuxième main est posée ; pousse = il pousse sur ses bras (avant : il se ramasse) ; assis = assis. */
export const HISSE_CLES = { deux: 5, pousse: 13, assis: 26 };
export const HISSE_DUREE = 40;
/** assisBord : epoussette = début des tapes sur le casque ; fin = il repose la main. */
export const ASSIS_CLES = { epoussette: 12, fin: 44 };
/** regardeMontre : leve = il lève le poignet ; regarde = il lit l'heure ; hausse = il hausse les épaules ; fin = il repose les bras. */
export const MONTRE_CLES = { leve: 5, regarde: 13, hausse: 32, fin: 52 };
export const MONTRE_DUREE = 66;
/** Images des tapes sur le casque ('assisBord'), pour les sons. */
export const tapesCasque = (cles?: Record<string, number>): number[] => {
  const a = cles?.epoussette ?? ASSIS_CLES.epoussette, b = cles?.fin ?? ASSIS_CLES.fin;
  const out: number[] = [];
  for (let t = a + 6; t < b - 4; t += 7) out.push(t);
  return out;
};
/** Pivot (`at`) d'un personnage accroché à un bord dont l'arête passe par `arete` (monde) ; `yaw` = où il regarde (le vide ; le sol est dans son dos). */
export function placeAuBord(arete: V3, yaw = 0, taille = 1, cible: V3 = BORD): V3 {
  const a = rad(yaw);
  return [arete[0] - Math.sin(a) * cible[2] * taille, arete[1] - cible[1] * taille, arete[2] - Math.cos(a) * cible[2] * taille];
}

function poseAttrape(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const B = o.cible ?? BORD;
  const Po = cle(o, ATTRAPE_CLES, 'pose');
  const pose = sm(Po - 8, Po, f);
  p.s = 1 + wobble(f, 0, 0.06, 2, 5);
  p.pos = [0, -CENTRE_VOYAGEUR * p.s + 0.012 * Math.sin(f / 6) * (1 - pose) - 0.035 * sm(Po, Po + 6, f) + wobble(f, Po, 0.02, 2, 5), 0];
  p.hanche = 0.62;
  // les jambes, qui traînaient, retombent et se balancent
  const sw = wobble(f, 0, 16, 1.1, 2.6) + 5 * Math.sin(f / 9) * pose;
  p.jambes = [jambe(sw, 4, 10 + Math.abs(wobble(f, 0, 20, 1.2, 3)) + 5 * pose, 20), jambe(sw * 0.7 - 3, -4, 8 + Math.abs(wobble(f, 2, 20, 1.2, 3)) + 9 * pose, 20)];
  p.torse = [wobble(f, 0, 5, 1.6, 4) - 5 * pose, c * 12 * pose, -c * 4 * pose];
  const main: V3 = [c * 0.43, B[1] + 0.06, B[2] - 0.07];
  const haut = (sx: number) => brasFK([-168, 0, sx * 10], -8);
  const tombe = sm(1, 11, f);
  p.bras[j] = mixBras(haut(-c), brasRepos(-c, wobble(f, 9, 12, 1.3, 3), 9), tombe);
  p.bras[i] = mixBras(mixBras(haut(c), brasRepos(c, 0, 9), tombe), brasSur(p, i, main, [c * 0.7, -0.5, -0.7]), pose);
  couVers(p, (o.tourne ?? 0) * sm(Po, Po + 8, f) + c * 40 * bump(f, Po - 10, Po + 3), f < 9 ? 22 * sm(1, 6, f) : 22 * (1 - sm(9, 14, f)), 0);
  if (f < 9) visage(p, 'surpris', 'O');
  else if (f < Po) visage(p, 'perplexe', 'moue');
  else visage(p, 'flegme', 'coin');
  p.regard = f < 9 ? [0, -1] : f < Po ? [c, 0] : [0, 0];
  if ((f >= 10 && f < 13) || (f >= Po + 4 && f < Po + 7)) p.paupiere = 2;
  p.chapeau = { dy: Math.abs(wobble(f, 0, 0.02, 2.5, 6)), rx: wobble(f, 0, 5, 2.5, 6), rz: 0 };
  return fini(p, { bord: [c * 0.43, B[1], B[2]] }, auVent(f, 0.3 * (1 - sm(0, 8, f))));
}

/** Posture assise au bord (jambes dans le vide, face au vide) : base de 'assisBord', de 'regardeMontre' et fin de 'seHisse'. */
function assise(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const B = o.cible ?? BORD;
  p.hanche = 0.14;
  p.pos = [0, B[1], B[2] - 0.2];
  const bal = (ph: number) => 12 * Math.sin(f / 7 + ph);
  p.jambes = [jambeVers(p, 0, [0.14, p.hanche - 0.34, 0.33]), jambeVers(p, 1, [-0.14, p.hanche - 0.34, 0.33])];
  p.jambes[0].genou += bal(0);
  p.jambes[1].genou += bal(2.6);
  p.jambes[0].pied = p.jambes[1].pied = 12;
  p.torse = [-7 + 2 * Math.sin(f / 16), 4 * noise(seed + 'ty', f / 30), 2 * Math.sin(f / 23)];
  p.sT = 1 + 0.01 * p.respire;
  const appui = (sx: number) => brasVers(p, sx > 0 ? 0 : 1, [sx * 0.4, 0.07, -0.12], [sx, 0.1, -0.8]);
  p.bras = [appui(1), appui(-1)];
  couVers(p, (o.tourne ?? 0) + 8 * noise(seed + 'cy', f / 26), -3 + 3 * Math.sin(f / 19), 0);
  visage(p, 'content', 'sourire');
  return p;
}
function poseHisse(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const B = o.cible ?? BORD;
  const D = cle(o, HISSE_CLES, 'deux'), Pu = cle(o, HISSE_CLES, 'pousse'), As = cle(o, HISSE_CLES, 'assis');
  const deux = sm(D - 5, D, f);
  const creux = bump(f, D, Pu + 3);
  p.s = 1 - 0.07 * creux;
  p.pos = [0, -CENTRE_VOYAGEUR - 0.035 - 0.1 * creux, 0];
  p.hanche = 0.62;
  p.torse = [9 * creux, 0, 0];
  p.sT = 1 - 0.05 * creux;
  // il se ramasse : les genoux remontent, puis une ruade l'aide à monter
  p.jambes = [jambe(-30 * creux + 6 * Math.sin(f * 0.8), 5, 12 + 55 * creux, 20), jambe(-22 * creux - 6 * Math.sin(f * 0.8), -5, 10 + 48 * creux, 20)];
  const main = (sx: number): V3 => [sx * 0.42, B[1] + 0.06, B[2] - 0.08];
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  p.bras[i] = brasSur(p, i, main(c), [c * 0.7, -0.5, -0.7]);
  p.bras[j] = mixBras(brasRepos(-c, 0, 9), brasSur(p, j, main(-c), [-c * 0.7, -0.5, -0.7]), deux);
  couVers(p, 0, 10 * creux, 0);
  visage(p, f < D ? 'flegme' : 'gonfle', f < D ? 'coin' : 'boude');
  p.joues = 0.8 * creux;
  p.regard = [0, 0];
  // la poussée : un bond en cloche jusqu'à la posture assise, écrasement à la réception
  const tw = kf(f, [[Pu, 0], [As, 1, E.inOut]]);
  const a = assise(f, seed, o);
  a.s = 1 - 0.14 * bump(f, As - 1, As + 6) + wobble(f, As + 6, 0.035, 3, 6);
  const m = tw > 0 ? mixPose(p, a, tw) : p;
  if (tw > 0 && tw < 1) {
    m.pos = [m.pos[0], m.pos[1] + 0.2 * Math.sin(Math.PI * tw), m.pos[2]];
    m.torse = [m.torse[0] + 16 * Math.sin(Math.PI * tw), m.torse[1], m.torse[2]];
    m.s = m.s + 0.1 * Math.sin(Math.PI * tw);
  }
  if (tw > 0) visage(m, f < As + 4 ? 'effort' : 'ravi', f < As + 4 ? 'serre' : 'sourire');
  m.joues = tw > 0 && f < As + 4 ? 0.5 : m.joues;
  m.chapeau = { dy: Math.abs(wobble(f, As, 0.03, 3, 6)), rx: wobble(f, As, 7, 3, 6), rz: 0 };
  if (o.effets !== false) m.particules = gerbe(f, As, seed + 'as', { n: 10, o: [0, B[1] + 0.04, B[2] - 0.25], etal: [0.3, 0.02, 0.12], vh: [0.5, 1.3], vy: [0.3, 0.9], g: 1.4, frein: 3.5, taille: [0.05, 0.09], couleurs: POUSSIERE, vie: 20 });
  return fini(m, { bord: [0, B[1], B[2]] });
}
function poseAssis(f: number, seed: string, o: Opts): Pose {
  const p = assise(f, seed, o);
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const Ep = cle(o, ASSIS_CLES, 'epoussette'), Fi = cle(o, ASSIS_CLES, 'fin');
  const B = o.cible ?? BORD;
  const ep = sm(Ep, Ep + 6, f) * (1 - sm(Fi, Fi + 7, f));
  const tapes = tapesCasque(o.cles);
  let coup = 0;
  for (const t of tapes) coup = Math.max(coup, bump(f, t - 3, t + 3));
  if (ep > 0) {
    const casque = teteA(p, [c * 0.33, 0.38 - 0.1 * coup, 0.06 + 0.12 * Math.sin(f * 0.45)]);
    p.bras[i] = mixBras(p.bras[i], brasSur(p, i, casque, [c, -0.3, -0.6]), ep);
    couVers(p, (o.tourne ?? 0) * (1 - ep), 9 * ep + 5 * coup, -c * 9 * ep);
    visage(p, 'perplexe', 'moue');
    p.regard = [c, 1];
    p.chapeau = { dy: 0, rx: 0, rz: -c * 4 * coup };
  } else if (f >= Fi) visage(p, 'ravi', 'sourire');
  if (f >= Fi + 6 && f < Fi + 10) p.paupiere = 2;
  p.s = 1 - 0.03 * coup;
  if (o.effets !== false) {
    const parts: Particule[] = [];
    const o0 = horsPose(p, pointTeteS(p, [c * 0.25, 0.46, 0.05]));
    for (const t of tapes) parts.push(...gerbe(f, t, `${seed}tp${t}`, { n: 6, o: o0, etal: [0.1, 0.02, 0.1], vh: [0.3, 0.9], vy: [0.2, 0.8], g: 1.2, frein: 3, taille: [0.04, 0.075], couleurs: POUSSIERE, vie: 16 }));
    p.particules = parts;
  }
  return fini(p, { bord: [0, B[1], B[2]] });
}
function poseMontre(f: number, seed: string, o: Opts): Pose {
  const assis = o.assis !== false;
  let p: Pose;
  if (assis) p = assise(f, seed, o);
  else {
    p = nouvelle(o);
    vie(p, f, seed);
    debout(p, f, seed);
    p.bras = [brasRepos(1, 0, 8), brasRepos(-1, 0, 8)];
  }
  const L = cle(o, MONTRE_CLES, 'leve'), Re = cle(o, MONTRE_CLES, 'regarde'), Ha = cle(o, MONTRE_CLES, 'hausse'), Fi = cle(o, MONTRE_CLES, 'fin');
  const leve = sm(L, Re, f) * (1 - sm(Ha - 3, Ha + 4, f));
  const hausse = sm(Ha, Ha + 5, f) * (1 - sm(Fi, Fi + 8, f));
  // la montre est au poignet GAUCHE : avant-bras en travers de la poitrine, cadran vers ses yeux
  const poignet = brasVers(p, 0, [0.06, p.hanche + 0.47, 0.3], [1, 0.1, 0.2]);
  const paume = (sx: number) => brasFK([-24, 0, sx * 30], -98);
  p.bras[0] = mixBras(mixBras(p.bras[0], poignet, leve), paume(1), hausse);
  p.bras[1] = mixBras(p.bras[1], paume(-1), hausse);
  p.sT = 1 + 0.085 * hausse + wobble(f, Fi, 0.03, 3, 6);
  p.s = (assis ? 1 : 1 + 0.04 * hausse) + wobble(f, Ha, 0.03, 3, 6);
  p.torse = [p.torse[0] + 5 * leve - 4 * hausse, p.torse[1] + 6 * leve, p.torse[2] - 5 * hausse];
  couVers(p, 12 * leve + (o.tourne ?? 0) * (1 - leve), 26 * leve - 6 * hausse, 11 * hausse);
  if (f < L) visage(p, 'content', 'sourire');
  else if (f < Ha - 4) visage(p, f < Re + 9 ? 'concentre' : 'surpris', f < Re + 9 ? 'moue' : 'O');
  else if (f < Fi) visage(p, 'flegme', 'moue');
  else visage(p, 'flegme', 'coin');
  p.regard = leve > 0.5 ? [1, -1] : [0, 0];
  if ((f >= Re + 9 && f < Re + 12) || (f >= Ha + 8 && f < Ha + 11)) p.paupiere = 2;
  p.chapeau = { dy: 0.012 * hausse, rx: 0, rz: -4 * hausse };
  const B = o.cible ?? BORD;
  return fini(p, { montre: mainDe(p, 0), ...(assis ? { bord: [0, B[1], B[2]] as V3 } : {}) });
}

// ——— Inscription ———
export const ACTIONS_TUNNEL: ActionTunnel[] = ['pencheTrou', 'ajusteLunettes', 'plonge', 'chute', 'apesanteur', 'remonte', 'attrapeBord', 'seHisse', 'assisBord', 'regardeMontre'];
enregistreActions(ACTIONS_TUNNEL, {
  pose: (action, f, graine, o) => {
    switch (action as ActionTunnel) {
      case 'pencheTrou':
        return posePenche(f, graine, o);
      case 'ajusteLunettes':
        return poseAjuste(f, graine, o);
      case 'plonge':
        return posePlonge(f, graine, o);
      case 'chute':
        return poseChute(f, graine, o);
      case 'apesanteur':
        return poseApesanteur(f, graine, o);
      case 'remonte':
        return poseRemonte(f, graine, o);
      case 'attrapeBord':
        return poseAttrape(f, graine, o);
      case 'seHisse':
        return poseHisse(f, graine, o);
      case 'assisBord':
        return poseAssis(f, graine, o);
      default:
        return poseMontre(f, graine, o);
    }
  },
  avance: () => 0,
});
/** Centre du corps pendant 'plonge' (repère du personnage), utile pour cadrer ou couper : null avant l'appel. */
export function centrePlonge(f: number, o: { cles?: Record<string, number>; cible?: V3 } = {}): V3 | null {
  const A = o.cles?.appel ?? PLONGE_CLES.appel;
  return f < A ? null : volPlonge(f - A, o.cible ?? PLONGE_APPEL, o.cles?.portee ?? PLONGE_PORTEE);
}
