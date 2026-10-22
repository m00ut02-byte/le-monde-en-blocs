import * as THREE from 'three';
import { bump, E, kf, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, JambePose, Pose } from './poses';
import { echelleTorse, enregistreActions, mixPose, _atelier } from './ouvrier';
import type { ActionDinos, OptsInternes } from './ouvrier';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import type { PoseTunnel } from './tunnelTenue';

// Gestes du voyageur de la vidéo 16 « et si tu étais téléporté chez les dinosaures ? », inscrits auprès de
// humain/ouvrier.ts (jouables par toute tenue, prévus pour 'voyageur'). Fonctions PURES de l'image locale f.
// Repère : il regarde +Z, +X = sa main GAUCHE. Avec ces gestes : lunettes RELEVÉES sur le casque (visage lisible) et
// SAC porté, sauf si les props `visiere` / `sac` de <Humain> disent autre chose. Notice : notices/voyageur.md (vidéo 16).
//
// AU SOL (pivot = ses pieds) : arrivee, departCourse, accroupiObserve, retientSouffle, tendMainEau, reculChute,
//   frotteBaton, tendMainRetire, croque (debout ; `assis` = assis par terre, pivot = le sol sous ses fesses)
// ASSIS (pivot = la surface sous ses fesses) : assisPlateforme (bord de la plateforme, jambes dans le vide vers +Z),
//   assisFeu (par terre, bras autour des genoux), insouciant (par terre, adossé sur une main, mange et sifflote)

const { vie, gerbe, sm, clamp, lerp, brasRepos, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, brasVers, jambeVers, pieds, couVers, pointTeteS, debout, enP } = _atelier;
type Opts = OptsInternes;

const LITIERE = ['#6f5f42', '#857250', '#5d4f36', '#9a8760'];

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
function mainDe(p: Pose, cote: 0 | 1): V3 {
  const sx = cote === 0 ? 1 : -1;
  const b = p.bras[cote];
  _q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
  const c = rad(b.coude);
  const H = new THREE.Vector3(0, -G.bras1 - G.bras2 * Math.cos(c), -G.bras2 * Math.sin(c)).applyQuaternion(_q).add(new THREE.Vector3(sx * G.epaule[0], G.epaule[1], G.epaule[2]));
  H.applyMatrix4(matPose(p).multiply(matTorse(p)));
  return [H.x, H.y, H.z];
}
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose => brasVers(p, cote, versPose(p, cible), pole, doigt);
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
function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
/** Fin de pose : repères des mains, lunettes relevées, sac porté. */
function fini(p: Pose, reperes: Record<string, V3> = {}): Pose {
  p.reperes = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), bouche: teteA(p, [0, -0.2, G.tete / 2 + 0.005]), ...reperes };
  (p as PoseTunnel).tunnel = { visiere: 0, sac: true };
  return p;
}
const bouche = (p: Pose) => teteA(p, [0, -0.19, G.tete / 2 + 0.06]);

// ——— Postures de base ———
/** Accroupi (squat), mains sur les genoux. */
function accroupi(p: Pose, f: number, seed: string) {
  p.hanche = 0.27 + 0.008 * p.respire;
  p.pos = [0.01 * noise(seed + 'ax', f / 40), 0, 0];
  pieds(p, [0.21, 0, 0.17], [-0.21, 0, 0.13]);
  p.torse = [26 + 1.5 * p.respire, 3 * noise(seed + 'aty', f / 50), 0];
  p.bras = [brasSur(p, 0, [0.25, 0.36, 0.36], [1, 0, -0.3]), brasSur(p, 1, [-0.25, 0.36, 0.34], [-1, 0, -0.3])];
}
/** Un genou à terre (le droit), pied gauche devant. */
function aGenou(p: Pose, avance = 0) {
  p.hanche = 0.39;
  p.jambes = [jambeVers(p, 0, enP(p, [0.17, 0, 0.34 + avance])), jambe(6, -4, 86, 0)];
}
/** Assis par terre (pivot = sol sous les fesses), genoux relevés. */
function assisSol(p: Pose, f: number, seed: string, piedsZ = 0.42) {
  p.hanche = 0.13;
  p.pos = [0, 0, 0];
  p.jambes = [jambeVers(p, 0, [0.15, 0, piedsZ]), jambeVers(p, 1, [-0.15, 0, piedsZ - 0.02])];
  p.torse = [10 + 1.5 * p.respire, 3 * noise(seed + 'sty', f / 45), 0];
}

// ——— arrivee : accroupi après l'éclair, se relève, regarde autour, ébahi ———
/** arrivee : releve = il se relève (avant : accroupi, yeux fermés, une main au sol) ; regarde = tour d'horizon (gauche puis droite) ; ebahi = face à la caméra, bouche bée. */
export const ARRIVEE_CLES = { releve: 14, regarde: 28, ebahi: 58 };
function poseArrivee(f: number, seed: string, o: Opts): Pose {
  const R = cle(o, ARRIVEE_CLES, 'releve'), Rg = cle(o, ARRIVEE_CLES, 'regarde'), Eb = cle(o, ARRIVEE_CLES, 'ebahi');
  const tourne = o.tourne ?? 0;
  // accroupi, une main au sol, tête basse
  const a = nouvelle(o);
  vie(a, f, seed, { regard: false });
  accroupi(a, f, seed);
  a.torse = [36, 0, 0];
  a.bras[1] = brasSur(a, 1, [-0.3, 0.03, 0.42], [-1, 0.2, -0.4]);
  a.bras[0] = brasSur(a, 0, [0.2, 0.42, 0.42], [1, 0, -0.3]);
  couVers(a, 0, 30, 0);
  a.paupiere = f < R - 4 ? 2 : 1;
  visage(a, 'concentre', 'serre');
  // debout : tour d'horizon puis ébahi
  const b = nouvelle(o);
  vie(b, f, seed, { regard: false });
  debout(b, f, seed);
  const leve = sm(R, R + 9, f);
  const eb = sm(Eb, Eb + 8, f);
  const lac = kf(f, [[Rg, 0], [Rg + 8, -55, E.inOut], [Rg + 15, -55], [Rg + 24, 50, E.inOut], [Rg + 30, 50], [Eb, 10, E.inOut]]);
  b.torse = [-4 * eb + 2 * Math.sin(f / 17), 0.35 * lac, 0];
  couVers(b, lac * 0.7 + tourne * eb, -14 * eb + 4 * bump(f, Rg, Rg + 30), 0);
  b.regard = [lac > 20 ? 1 : lac < -20 ? -1 : 0, eb > 0.5 ? 1 : 0];
  b.bras = [mixBras(brasRepos(1, 0, 9), brasFK([-28, 0, 32], -40), eb), mixBras(brasRepos(-1, 0, 9), brasFK([-28, 0, -32], -40), eb)];
  b.s = 1 + wobble(f, R + 8, 0.06, 2.6, 5) + 0.03 * bump(f, Eb, Eb + 8);
  if (f < Eb) visage(b, 'surpris', 'O');
  else visage(b, 'emerveille', 'ouvert');
  b.chapeau = { dy: Math.max(0, wobble(f, Eb, 0.03, 3, 6)), rx: 0, rz: 0 };
  const p = mixPose(a, b, leve);
  // anticipation : il se tasse avant de se relever
  p.s *= 1 - 0.06 * bump(f, R - 5, R + 2);
  if (o.effets !== false) p.particules = gerbe(f, 0, seed + 'arr', { n: 12, o: [0, 0.03, 0.1], etal: [0.35, 0.01, 0.35], vh: [0.4, 1.2], vy: [0.2, 0.7], g: 1.6, frein: 3, taille: [0.04, 0.08], couleurs: LITIERE, vie: 22 });
  return fini(p);
}

// ——— departCourse : élan de course puis se ravise ———
/** departCourse : elan = il part (avant : il se ramasse) ; stop = il freine des deux pieds ; ravise = penaud, main derrière la tête. */
export const DEPART_CLES = { elan: 8, stop: 18, ravise: 28 };
/** Recul maximal du centre pendant 'departCourse' : il avance de 0,35 puis revient à 0,15 de son départ (vers +Z). */
export const DEPART_AVANCE = 0.35;
function poseDepart(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const El = cle(o, DEPART_CLES, 'elan'), St = cle(o, DEPART_CLES, 'stop'), Rv = cle(o, DEPART_CLES, 'ravise');
  const ram = sm(0, El, f) * (1 - sm(El, El + 3, f));
  const court = sm(El - 1, El + 3, f) * (1 - sm(St, St + 3, f));
  const frein = bump(f, St - 1, Rv + 2);
  const rav = sm(Rv - 2, Rv + 6, f);
  const z = DEPART_AVANCE * E.out(sm(El, St + 2, f)) - 0.2 * E.inOut(sm(St + 4, Rv + 10, f));
  p.pos = [0, 0, z];
  p.hanche = 0.6 - 0.1 * ram - 0.05 * court - 0.08 * frein;
  const ph = (f - El) * 0.75;
  if (court > 0.01) {
    p.jambes = [jambe(-40 * Math.sin(ph) * court, 3, 30 + 30 * Math.max(0, Math.cos(ph)), 0), jambe(40 * Math.sin(ph) * court, -3, 30 + 30 * Math.max(0, -Math.cos(ph)), 0)];
    const j0 = jambeVers(p, 0, [0.16, 0, 0.12]), j1 = jambeVers(p, 1, [-0.16, 0, -0.1]);
    p.jambes = [
      { r: mix3(j0.r, p.jambes[0].r, court), genou: lerp(j0.genou, p.jambes[0].genou, court), pied: 0 },
      { r: mix3(j1.r, p.jambes[1].r, court), genou: lerp(j1.genou, p.jambes[1].genou, court), pied: 0 },
    ];
  } else if (frein > 0.05 && f < Rv) pieds(p, [0.17, 0, 0.32], [-0.17, 0, 0.26], -30, -30);
  else pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.04]);
  p.torse = [14 * ram + 24 * court - 20 * frein + 4 * rav, 0, 0];
  const balance = Math.sin(ph) * court;
  p.bras = [
    mixBras(brasRepos(1, 0, 9), brasFK([-60 * balance, 0, 14], -80), court),
    mixBras(brasRepos(-1, 0, 9), brasFK([60 * balance, 0, -14], -80), court),
  ];
  if (frein > 0.05 && f < Rv + 2) {
    // bras en moulinet pour freiner
    p.bras = [brasFK([-120 + 50 * Math.sin(f * 0.9), 0, 40], -20), brasFK([-120 + 50 * Math.sin(f * 0.9 + 2), 0, -40], -20)];
  }
  if (rav > 0) {
    const nuque = teteA(p, [-0.2, 0.05, -0.18]);
    p.bras[1] = mixBras(p.bras[1], brasSur(p, 1, nuque, [-1, 0.6, 0.2]), rav);
    p.bras[0] = mixBras(p.bras[0], brasRepos(1, 0, 8), rav);
  }
  couVers(p, 0, -6 * court + 10 * frein + 8 * rav, -6 * rav);
  p.s = 1 - 0.06 * ram + 0.04 * court + wobble(f, St, 0.05, 3, 6);
  if (f < El) visage(p, 'determine', 'serre');
  else if (f < St) visage(p, 'panique', 'cri');
  else if (f < Rv) visage(p, 'surpris', 'O');
  else visage(p, 'penaud', 'ondule');
  p.regard = f >= Rv ? [Math.sin(f / 9) > 0 ? 1 : -1, 0] : [0, 0];
  if (o.effets !== false) p.particules = gerbe(f, St, seed + 'fr', { n: 10, o: [0, 0.03, z + 0.3], etal: [0.2, 0.01, 0.05], vh: [0.4, 1.2], vy: [0.3, 0.8], dir: [-40, 40], g: 2, frein: 3, taille: [0.04, 0.08], couleurs: LITIERE, vie: 18 });
  return fini(p);
}

// ——— accroupiObserve : accroupi, la tête qui balaie à gauche, à droite (en boucle) ———
/** accroupiObserve : période d'un aller-retour du regard (images). `tourne` = amplitude (défaut 45°). */
export const OBSERVE_PERIODE = 64;
function poseObserve(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  accroupi(p, f, seed);
  const amp = o.tourne ?? 45;
  // regard en paliers : il tourne vite, s'arrête, écoute
  const u = ((f % OBSERVE_PERIODE) + OBSERVE_PERIODE) % OBSERVE_PERIODE / OBSERVE_PERIODE;
  const lac = amp * kf(u, [[0, -1], [0.1, -1], [0.22, 0.05, E.inOut], [0.35, 0.05], [0.48, 1, E.inOut], [0.62, 1], [0.78, -0.2, E.inOut], [0.88, -0.2], [1, -1, E.inOut]]);
  p.torse = [p.torse[0], 0.25 * lac, 0];
  couVers(p, lac, -6 + 3 * Math.sin(f / 13), 0);
  p.regard = [lac > 15 ? 1 : lac < -15 ? -1 : 0, 0];
  visage(p, 'concentre', 'neutre');
  return fini(p);
}

// ——— retientSouffle : caché, il inspire, gonfle les joues, mains sur la bouche, puis souffle ———
/** retientSouffle : inspire = grande inspiration ; tient = mains sur la bouche, joues gonflées ; souffle = il relâche (soulagé). */
export const SOUFFLE_CLES = { inspire: 6, tient: 12, souffle: 70 };
function poseSouffle(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  accroupi(p, f, seed);
  const In = cle(o, SOUFFLE_CLES, 'inspire'), Ti = cle(o, SOUFFLE_CLES, 'tient'), So = cle(o, SOUFFLE_CLES, 'souffle');
  const ins = bump(f, 0, Ti + 2);
  const tient = sm(In, Ti, f) * (1 - sm(So, So + 6, f));
  const ouf = bump(f, So, So + 22);
  p.sT = 1 + 0.08 * ins + 0.03 * tient - 0.05 * ouf;
  p.torse = [p.torse[0] - 8 * ins + 6 * tient + 10 * ouf, 0, 0];
  p.hanche -= 0.03 * tient;
  const tremble = tient * 0.8 * Math.sin(f * 2.1);
  const lac = (o.tourne ?? 35) * tient;
  couVers(p, lac + tremble, 4 * tient + 12 * ouf, 0);
  if (tient > 0) {
    p.bras[0] = mixBras(p.bras[0], brasSur(p, 0, teteA(p, [0.05, -0.2, G.tete / 2 + 0.1]), [1, -0.4, -0.2]), tient);
    p.bras[1] = mixBras(p.bras[1], brasSur(p, 1, teteA(p, [-0.07, -0.16, G.tete / 2 + 0.13]), [-1, -0.4, -0.2]), tient);
  }
  p.joues = tient;
  p.teteS = [1 + 0.04 * tient, 1 - 0.02 * tient, 1];
  if (f < In) visage(p, 'surpris', 'O');
  else if (f < So) visage(p, 'gonfle', 'aucune');
  else visage(p, 'essouffle', 'halete');
  p.regard = tient > 0.5 ? [lac > 0 ? 1 : -1, 0] : [0, 0];
  if (f >= So && f < So + 3) p.paupiere = 2;
  return fini(p);
}

// ——— tendMainEau : s'agenouille au bord, tend la main vers l'eau ———
/** tendMainEau : genou = un genou à terre ; tend = la main droite arrive près de l'eau (`cible`, défaut EAU_MAIN). */
export const EAU_CLES = { genou: 12, tend: 28 };
/** Point (repère du personnage) où sa main droite s'arrête : 0,9 devant lui, 0,1 sous ses pieds (la berge descend). */
export const EAU_MAIN: V3 = [-0.1, -0.1, 0.92];
function poseEau(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Ge = cle(o, EAU_CLES, 'genou'), Te = cle(o, EAU_CLES, 'tend');
  const g = E.inOut(sm(0, Ge, f));
  const t = E.inOut(sm(Ge - 2, Te, f));
  const deb = nouvelle(o);
  debout(deb, f, seed);
  aGenou(p);
  const jb = p.jambes;
  p.jambes = [
    { r: mix3(deb.jambes[0].r, jb[0].r, g), genou: lerp(deb.jambes[0].genou, jb[0].genou, g), pied: lerp(deb.jambes[0].pied ?? 0, jb[0].pied ?? 0, g) },
    { r: mix3(deb.jambes[1].r, jb[1].r, g), genou: lerp(deb.jambes[1].genou, jb[1].genou, g), pied: lerp(deb.jambes[1].pied ?? 0, jb[1].pied ?? 0, g) },
  ];
  p.hanche = lerp(0.605, 0.39, g) - 0.03 * t;
  p.torse = [8 * g + 30 * t + 1.5 * p.respire, -8 * t, 0];
  const cible = o.cible ?? EAU_MAIN;
  const avance = 1 + 0.02 * Math.sin(f / 9) * t;
  const main: V3 = [cible[0], cible[1] + 0.02 * Math.sin(f / 11), cible[2] * avance];
  p.bras = [mixBras(brasRepos(1, 0, 9), brasSur(p, 0, [0.22, 0.42, 0.42], [1, 0, -0.3]), g), mixBras(brasRepos(-1, 0, 9), brasSur(p, 1, main, [-1, 0.3, -0.4]), t)];
  couVers(p, -6 * t, 20 * g + 18 * t, 0);
  p.regard = [0, -1];
  visage(p, t > 0.5 ? 'content' : 'concentre', t > 0.5 ? 'sourire' : 'neutre');
  return fini(p, { eau: main });
}

// ——— reculChute : sursaute, recule, tombe sur les fesses ———
/** reculChute : sursaut = il bondit (avant : à genou, main tendue comme tendMainEau) ; recule = pas en arrière ; chute = fesses au sol. */
export const RECUL_CLES = { sursaut: 2, recule: 8, chute: 18 };
/** Où tombent ses fesses (repère du personnage, depuis la place de tendMainEau) : 1,1 derrière. */
export const RECUL_DISTANCE = 1.1;
function poseRecul(f: number, seed: string, o: Opts): Pose {
  const Su = cle(o, RECUL_CLES, 'sursaut'), Re = cle(o, RECUL_CLES, 'recule'), Ch = cle(o, RECUL_CLES, 'chute');
  // 1) à genou, main tendue
  const a = poseEau(1000, seed, { ...o, cles: undefined });
  // 2) debout, il recule en battant des bras
  const b = nouvelle(o);
  vie(b, f, seed, { regard: false });
  const zr = -(RECUL_DISTANCE - 0.25) * E.out(sm(Su, Ch, f));
  b.pos = [0, 0.12 * bump(f, Su, Re + 2), zr];
  b.hanche = 0.6;
  const ph = (f - Re) * 0.9;
  pieds(b, [0.16, 0, 0.05 + 0.12 * Math.sin(ph)], [-0.16, 0, -0.05 - 0.12 * Math.sin(ph)]);
  b.torse = [-16, 0, 6 * Math.sin(ph)];
  b.bras = [brasFK([-150 + 40 * Math.sin(f * 0.8), 0, 35], -25), brasFK([-150 + 40 * Math.sin(f * 0.8 + 2), 0, -35], -25)];
  b.s = 1 + 0.08 * bump(f, Su, Re);
  couVers(b, 0, -10, 0);
  visage(b, 'panique', 'cri');
  b.chapeau = { dy: 0.05 * bump(f, Su, Re + 2), rx: -8 * bump(f, Su, Re + 2), rz: 0 };
  // 3) assis par terre, en arrière sur les mains, tremblant
  const c = nouvelle(o);
  vie(c, f, seed, { regard: false });
  assisSol(c, f, seed, 0.5);
  c.pos = [0, 0, -RECUL_DISTANCE];
  c.torse = [-14, 0, 0];
  const imp = f - Ch;
  c.s = 1 - 0.16 * bump(f, Ch - 1, Ch + 5) + wobble(f, Ch + 5, 0.04, 3, 6);
  const tr = 0.9 * Math.sin(f * 2.4);
  c.bras = [brasSur(c, 0, [0.3, 0.03, -RECUL_DISTANCE - 0.28], [1, 0.4, 0.4]), brasSur(c, 1, [-0.3, 0.03, -RECUL_DISTANCE - 0.28], [-1, 0.4, 0.4])];
  // jambes en l'air à l'impact, puis elles retombent
  const air = imp >= 0 ? Math.exp(-imp / 6) : 1;
  c.jambes = [{ ...c.jambes[0], r: [c.jambes[0].r[0] - 35 * air, 0, c.jambes[0].r[2]], genou: c.jambes[0].genou * (1 - 0.6 * air) }, { ...c.jambes[1], r: [c.jambes[1].r[0] - 40 * air, 0, c.jambes[1].r[2]], genou: c.jambes[1].genou * (1 - 0.6 * air) }];
  couVers(c, tr, -8, 0);
  visage(c, 'peur', 'tremble');
  c.chapeau = { dy: Math.max(0, wobble(f, Ch, 0.06, 3, 5)), rx: wobble(f, Ch, 10, 3, 5), rz: 0 };
  const t1 = sm(Su - 1, Su + 3, f);
  const t2 = sm(Ch - 4, Ch, f);
  const p = t2 > 0 ? mixPose(mixPose(a, b, t1), c, t2) : mixPose(a, b, t1);
  if (t2 >= 1) p.chapeau = c.chapeau;
  p.regard = [0, 0];
  if (o.effets !== false) p.particules = gerbe(f, Ch, seed + 'ch', { n: 16, o: [0, 0.04, -RECUL_DISTANCE], etal: [0.3, 0.02, 0.2], vh: [0.5, 1.4], vy: [0.3, 1], g: 1.8, frein: 3, taille: [0.05, 0.09], couleurs: LITIERE, vie: 24 });
  return fini(p, { assise: [0, 0, -RECUL_DISTANCE] });
}

// ——— frotteBaton : allume le feu à l'archet, un genou à terre ———
/**
 * Archet (repère du personnage) : `pointe` = bas du bâton (posé sur la planchette au sol), `haut` = haut du bâton (main
 * gauche qui appuie), la main droite va et vient le long de X sur `course` m autour de `x`, à la hauteur `y`, en `periode` images.
 */
export const ARCHET = { pointe: [0.06, 0.03, 0.46] as V3, haut: [0.06, 0.42, 0.46] as V3, x: -0.27, y: 0.36, z: 0.46, course: 0.36, periode: 10 };
/** frotteBaton : debut = les frottements commencent ; flamme = la flamme prend : il se redresse, poings levés. */
export const FROTTE_CLES = { debut: 8, flamme: 60 };
/** Va-et-vient de l'archet (0 … 1), synchrone de la main droite : à passer au `t` de l'Archet de la brique camp. */
export function archetVaEtVient(f: number, cles?: Record<string, number>): number {
  const D = cles?.debut ?? FROTTE_CLES.debut, Fl = cles?.flamme ?? FROTTE_CLES.flamme;
  const vit = sm(D, D + 6, f) * (1 - sm(Fl, Fl + 4, f));
  const ph = (2 * Math.PI * Math.max(0, f - D)) / ARCHET.periode;
  return 0.5 + 0.5 * Math.sin(ph) * vit;
}
function poseFrotte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const D = cle(o, FROTTE_CLES, 'debut'), Fl = cle(o, FROTTE_CLES, 'flamme');
  const vit = sm(D, D + 6, f) * (1 - sm(Fl, Fl + 4, f));
  const joie = sm(Fl, Fl + 6, f);
  aGenou(p);
  p.hanche = 0.37 + 0.04 * joie;
  const t = archetVaEtVient(f, o.cles);
  const scie = (t - 0.5) * 2;
  p.torse = [34 - 22 * joie + 2 * scie * vit, -6 * scie * vit, 3 * scie * vit];
  p.pos = [0.015 * scie * vit, 0, 0];
  const mainD: V3 = [ARCHET.x + 0.5 * ARCHET.course * scie, ARCHET.y, ARCHET.z];
  const mainG: V3 = add(ARCHET.haut, [0, 0.03, 0]);
  const rep = [brasSur(p, 0, mainG, [1, 0.4, -0.3]), brasSur(p, 1, mainD, [-1, 0.2, -0.6])] as [BrasPose, BrasPose];
  const poing = (sx: number) => brasFK([-150, 0, sx * 30], -60);
  p.bras = [mixBras(rep[0], poing(1), joie), mixBras(rep[1], poing(-1), joie)];
  couVers(p, -4 * scie * vit, 34 * (1 - joie) - 10 * joie, 0);
  p.s = 1 + wobble(f, Fl, 0.07, 2.6, 5);
  p.regard = joie > 0.5 ? [0, 0] : [0, -1];
  if (f < D) visage(p, 'concentre', 'neutre');
  else if (f < Fl) visage(p, 'effort', 'serre');
  else visage(p, 'joie', 'rire');
  p.joues = 0.3 * vit;
  return fini(p, { archet: mainD, baton: ARCHET.pointe, poignee: mainG });
}

// ——— assisPlateforme : assis au bord, jambes dans le vide, regarde en bas ———
/** Assis au bord : ses fesses sont à 0,18 derrière l'arête (pivot = l'arête, sur le dessus du plancher) ; il regarde vers +Z et en bas. */
export const PLATEFORME_RECUL = 0.18;
function posePlateforme(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  p.hanche = 0.13;
  p.pos = [0, 0, -PLATEFORME_RECUL];
  const bal = (ph: number) => 16 * Math.sin(f / 9 + ph);
  p.jambes = [jambe(-86, 5, 84 + bal(0), 12), jambe(-86, -5, 84 + bal(2.4), 12)];
  p.torse = [16 + 2 * Math.sin(f / 21) + 1.5 * p.respire, 3 * noise(seed + 'pty', f / 40), 0];
  p.bras = [brasSur(p, 0, [0.34, 0.02, -0.1], [1, 0.2, -0.6]), brasSur(p, 1, [-0.34, 0.02, -0.1], [-1, 0.2, -0.6])];
  const lac = (o.tourne ?? 0) + 30 * Math.sin(f / 37) * (0.6 + 0.4 * noise(seed + 'pl', f / 60));
  couVers(p, lac, 34 + 6 * Math.sin(f / 23), 0);
  p.regard = [lac > 12 ? 1 : lac < -12 ? -1 : 0, -1];
  visage(p, 'content', 'sourire');
  return fini(p, { assise: [0, 0, -PLATEFORME_RECUL] });
}

// ——— assisFeu : la nuit, assis par terre, bras autour des genoux ———
function poseFeu(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  assisSol(p, f, seed, 0.4);
  const berce = Math.sin(f / 22);
  p.torse = [20 + 4 * berce + 1.5 * p.respire, 0, 1.5 * berce];
  p.bras = [brasSur(p, 0, [-0.05, 0.3, 0.42], [1, -0.3, -0.2]), brasSur(p, 1, [0.05, 0.32, 0.44], [-1, -0.3, -0.2])];
  // coups d'œil inquiets sur les côtés (bruits de la nuit)
  const n = noise(seed + 'nuit', f / 28);
  const lac = (o.tourne ?? 0) + (n > 0.45 ? 50 : n < -0.45 ? -50 : 0) * sm(0, 6, f);
  couVers(p, lac * 0.8, 8 - 4 * berce, 0);
  p.regard = [lac > 20 ? 1 : lac < -20 ? -1 : 0, 0];
  visage(p, 'inquiet', 'ondule');
  return fini(p, { assise: [0, 0, 0] });
}

// ——— tendMainRetire : la main vers le cycas, puis retirée vivement ———
/** tendMainRetire : tend = la main droite arrive près de la plante (`cible`, défaut CYCAS_MAIN) ; retire = il la retire d'un coup. */
export const RETIRE_CLES = { tend: 14, retire: 30 };
export const CYCAS_MAIN: V3 = [-0.12, 0.95, 0.78];
function poseRetire(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  debout(p, f, seed);
  const Te = cle(o, RETIRE_CLES, 'tend'), Rt = cle(o, RETIRE_CLES, 'retire');
  const t = E.inOut(sm(2, Te, f)) * (1 - sm(Rt, Rt + 3, f));
  const r = sm(Rt, Rt + 3, f);
  const cible = o.cible ?? CYCAS_MAIN;
  p.pos = [0, 0, 0.06 * t - 0.14 * r * E.out(sm(Rt, Rt + 5, f))];
  p.torse = [16 * t - 10 * r + wobble(f, Rt + 3, 6, 3, 5), -10 * t, 0];
  if (t > 0.2) pieds(p, [0.16, 0, 0.12], [-0.16, 0, -0.04], 0, 20 * t);
  const poitrine: V3 = [-0.1, 1.12, 0.32];
  const secoue = r * (1 - sm(Rt + 18, Rt + 26, f)) * 0.05 * Math.sin(f * 2.3);
  p.bras = [
    mixBras(brasRepos(1, 0, 9), brasSur(p, 0, [0.12, 1.08, 0.3], [1, -0.6, -0.2]), r),
    r > 0 ? brasSur(p, 1, add(poitrine, [secoue, 0, 0]), [-1, -0.6, -0.2]) : mixBras(brasRepos(-1, 0, 9), brasSur(p, 1, cible, [-1, 0.2, -0.5], true), t),
  ];
  couVers(p, -10 * t, 14 * t + 6 * r, 0);
  p.s = 1 + wobble(f, Rt, 0.06, 3, 6);
  p.regard = [0, t > 0.3 ? -1 : 0];
  if (f < Rt) visage(p, 'content', 'sourire');
  else if (f < Rt + 8) visage(p, 'peur', 'cri');
  else visage(p, 'inquiet', 'ondule');
  p.chapeau = { dy: Math.max(0, wobble(f, Rt, 0.04, 3, 6)), rx: 0, rz: 0 };
  return fini(p, { cycas: cible });
}

// ——— croque : croque une larve, grimace, mâche, puis pouce levé ———
/** croque : porte = la larve arrive à la bouche ; croque = il mord ; grimace = beurk ; gout = il mâche, surpris ; pouce = pouce levé, ravi. */
export const CROQUE_CLES = { porte: 10, croque: 18, grimace: 22, gout: 44, pouce: 58 };
function poseCroque(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const assis = o.assis === true;
  if (assis) {
    assisSol(p, f, seed, 0.46);
    p.torse = [6, 0, 0];
  } else debout(p, f, seed);
  const Po = cle(o, CROQUE_CLES, 'porte'), Cr = cle(o, CROQUE_CLES, 'croque'), Gr = cle(o, CROQUE_CLES, 'grimace'), Go = cle(o, CROQUE_CLES, 'gout'), Pc = cle(o, CROQUE_CLES, 'pouce');
  const porte = E.inOut(sm(2, Po, f)) * (1 - sm(Gr + 2, Gr + 10, f));
  const grim = sm(Gr, Gr + 3, f) * (1 - sm(Go, Go + 4, f));
  const pouce = sm(Pc, Pc + 5, f);
  const mache = sm(Gr + 6, Gr + 10, f) * (1 - pouce * 0.7);
  const croc = bump(f, Cr - 2, Cr + 4);
  const frisson = grim * 0.9 * Math.sin(f * 2.2);
  const y0 = assis ? p.hanche - 0.13 + 0.62 : 1.0;
  const tenue: V3 = [-0.18, y0, 0.36];
  const larve = mix3(tenue, add(bouche(p), [0, -0.02, 0.06]), porte);
  p.torse = [p.torse[0] + 6 * croc - 6 * grim, p.torse[1] + frisson * 4, frisson * 3];
  p.s = 1 - 0.05 * croc + wobble(f, Pc, 0.05, 3, 6);
  p.sT = 1 + 0.06 * pouce;
  couVers(p, frisson * 6, 10 - 10 * porte + 10 * croc + 4 * mache * Math.sin(f * 0.9) - 8 * pouce, frisson * 5);
  p.bras = [
    mixBras(brasRepos(1, 0, 9), brasSur(p, 0, [0.36, y0 + 0.36, 0.28], [1, -1, 0.1], true), pouce),
    brasSur(p, 1, larve, [-1, -0.6, -0.2]),
  ];
  if (f < Po) visage(p, 'perplexe', 'moue');
  else if (f < Cr - 2) visage(p, 'concentre', 'ouvert');
  else if (f < Gr) visage(p, 'ecraseG', 'serre');
  else if (f < Go) visage(p, 'aie', 'grimace');
  else if (f < Pc) visage(p, 'surpris', Math.sin(f * 0.9) > 0 ? 'serre' : 'moue');
  else visage(p, 'ravi', 'grandSourire');
  p.regard = f < Cr ? [-1, -1] : f >= Go && f < Pc ? [1, 1] : [0, 0];
  if (f >= Pc + 4 && f < Pc + 9) p.paupiere = 2; // clin d'œil appuyé
  p.chapeau = { dy: Math.max(0, wobble(f, Gr, 0.04, 4, 6)), rx: 0, rz: wobble(f, Gr, 6, 4, 6) };
  if (o.effets !== false) p.particules = gerbe(f, Pc + 2, seed + 'pc', { n: 6, o: add(mainDe(p, 0), [0, 0.18, 0]), etal: [0.06, 0.06, 0.02], vh: [0.3, 0.6], vy: [0.2, 0.6], g: 1, frein: 3, taille: [0.03, 0.05], couleurs: ['#fff3a8', '#ffe27a', '#ffd84a'], vie: 12 });
  return fini(p, { larve: mainDe(p, 1), pouce: mainDe(p, 0), ...(assis ? { assise: [0, 0, 0] as V3 } : {}) });
}

// ——— insouciant : assis au feu, mange, sifflote, béat (en boucle) ———
/** insouciant : période d'une bouchée (images) ; la bouchée est à 40 % de la période. */
export const INSOUCIANT_PERIODE = 72;
function poseInsouciant(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  p.hanche = 0.13;
  p.jambes = [jambeVers(p, 0, [0.06, 0, 0.5]), jambeVers(p, 1, [-0.04, 0.09, 0.52])];
  p.jambes[1].r = [p.jambes[1].r[0], 0, p.jambes[1].r[2] + 6];
  const u = (((f % INSOUCIANT_PERIODE) + INSOUCIANT_PERIODE) % INSOUCIANT_PERIODE) / INSOUCIANT_PERIODE;
  const mord = bump(u, 0.28, 0.52);
  const tempo = Math.sin((2 * Math.PI * f) / 16);
  p.torse = [-12 + 2 * tempo * (1 - mord) + 1.5 * p.respire, 6, -4 + 3 * tempo * (1 - mord)];
  const repos: V3 = [-0.28, 0.5, 0.3];
  const main = mix3(repos, add(bouche(p), [0, -0.03, 0.05]), mord);
  p.bras = [brasSur(p, 0, [0.32, 0.02, -0.3], [1, 0.3, 0.6]), brasSur(p, 1, main, [-1, -0.6, -0.2])];
  couVers(p, (o.tourne ?? 0) + 8 * tempo * (1 - mord), -10 + 4 * Math.abs(tempo) * (1 - mord) + 6 * mord, 7 * tempo * (1 - mord));
  p.paupiere = Math.max(p.paupiere, mord > 0.3 ? 0 : u > 0.62 && u < 0.92 ? 2 : 1) as 0 | 1 | 2; // yeux mi-clos, fermés de béatitude
  if (mord > 0.2) visage(p, 'content', u < 0.45 ? 'ouvert' : 'serre');
  else visage(p, 'content', 'boude'); // petite bouche pincée = il sifflote
  p.regard = [0, 1];
  return fini(p, { brochette: mainDe(p, 1), assise: [0, 0, 0] });
}

// ——— Inscription ———
export const ACTIONS_DINOS: ActionDinos[] = ['arrivee', 'departCourse', 'accroupiObserve', 'retientSouffle', 'tendMainEau', 'reculChute', 'frotteBaton', 'assisPlateforme', 'assisFeu', 'tendMainRetire', 'croque', 'insouciant'];
enregistreActions(ACTIONS_DINOS, {
  pose: (action, f, graine, o) => {
    switch (action as ActionDinos) {
      case 'arrivee':
        return poseArrivee(f, graine, o);
      case 'departCourse':
        return poseDepart(f, graine, o);
      case 'accroupiObserve':
        return poseObserve(f, graine, o);
      case 'retientSouffle':
        return poseSouffle(f, graine, o);
      case 'tendMainEau':
        return poseEau(f, graine, o);
      case 'reculChute':
        return poseRecul(f, graine, o);
      case 'frotteBaton':
        return poseFrotte(f, graine, o);
      case 'assisPlateforme':
        return posePlateforme(f, graine, o);
      case 'assisFeu':
        return poseFeu(f, graine, o);
      case 'tendMainRetire':
        return poseRetire(f, graine, o);
      case 'croque':
        return poseCroque(f, graine, o);
      default:
        return poseInsouciant(f, graine, o);
    }
  },
  avance: () => 0,
});
void clamp;
