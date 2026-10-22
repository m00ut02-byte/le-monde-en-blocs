import * as THREE from 'three';
import { bump, E, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, Particule, Pose } from './poses';
import { echelleTorse, enregistreActions, instantsDe, _atelier } from './ouvrier';
import type { ActionChicago, OptsInternes, OptionsAction } from './ouvrier';
import { rotVers } from './pont';
import type { PosePont, Prise } from './pont';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import type { ExtraChicago, ObjetChicago, PoseChicago } from './chicagoTenue';

// Gestes de la vidéo 8 « Chicago a soulevé ses immeubles » (1860), inscrits auprès de humain/ouvrier.ts : ils se jouent
// comme les autres (<Humain action=… />, `sequence`, repereHumain, priseHumain, mainsHumain) et avec n'importe quelle
// tenue. Fonctions PURES de l'image locale f. Repère : il regarde +Z, +X = sa main GAUCHE.
//
// OUVRIERS : 'pousseBarre' (un cran de vérin), 'glisseVerin' (à genoux), 'porteRondin' (à deux, avance)
// CONTREMAÎTRE : 'siffle' ; CLIENT : 'assisThe', 'sortPerron' (avance), 'gratteTete', 'descendMarche'
// FAMILLE : 'mange', 'leveVerre', 'coucou' ; PASSANT : 'marcheMouchoir' (avance) ; COMMIS : 'balaie'
// (planteur de pancarte : 'plantePancarte' de humain/pont.ts, `cible` = PLANTE_BOUE_CIBLE)

const { vie, gerbe, sm, clamp, lerp, brasRepos, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, jambeVers, pieds, couVers, pointTeteS, debout } = _atelier;
const { brasVers } = _atelier;
type Opts = OptsInternes;
const deg = (r: number) => (r * 180) / Math.PI;

const TERRE = ['#8a7458', '#7a6448', '#9a8466', '#6a5640'];
const SOUFFLE = ['#ffffff', '#eef2f6', '#dfe6ee'];
const SUEUR = ['#bfe3ff', '#9fd3ff'];
const VAPEUR = ['#f6f4ef', '#ebe8e2', '#ffffff'];
const ETINCELLES = ['#fff3a8', '#ffd84a', '#ffffff'];

// ——— Géométrie (mêmes outils que humain/mccurdy.ts) ———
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
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const frac = (v: number) => ((v % 1) + 1) % 1;

function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
const BOUCHE_TETE: V3 = [0, -0.2, G.tete / 2 + 0.005];
/** Dernière mise au point : repères (mains, bouche, accessoires), prises lues par priseHumain, extras de la tenue. */
function fini(p: Pose, prises: Record<string, Prise> = {}, extra: ExtraChicago = {}, reperes: Record<string, V3> = {}): Pose {
  const rep: Record<string, V3> = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), bouche: teteA(p, BOUCHE_TETE), ...reperes };
  for (const k of Object.keys(prises)) rep[k] = prises[k].p;
  p.reperes = rep;
  (p as PosePont).pont = { prises };
  (p as PoseChicago).chi = extra;
  return p;
}
/** Cibles des pieds d'une marche (repère de l'action, sans l'avance) : cycle de deux pas de `pas` images, foulée L. */
function pasMarche(f: number, pas: number, L: number, lever: number, ecart = 0.15, dx = 0): { g: V3; d: V3; appui: number; ph: number } {
  const pied = (i: number): V3 => {
    const u = frac(f / (2 * pas) + i * 0.5);
    if (u < 0.5) return [0, 0, L / 2 - (u / 0.5) * L];
    const s = (u - 0.5) / 0.5;
    return [0, lever * Math.sin(Math.PI * s), -L / 2 + L * E.inOut(s)];
  };
  const g = pied(0), d = pied(1);
  const u = frac(f / pas);
  return { g: [ecart + dx, g[1], g[2]], d: [-ecart + dx, d[1], d[2]], appui: bump(u * pas, 0, pas * 0.45), ph: (2 * Math.PI * f) / (2 * pas) };
}
/** Poussière à chaque pas posé (deux derniers pas). */
function poussierePas(f: number, pas: number, L: number, v: number, seed: string, couleurs = TERRE, dx = 0): Particule[] {
  const parts: Particule[] = [];
  const k = Math.floor(f / pas);
  for (let j = Math.max(0, k - 1); j <= k; j++) parts.push(...gerbe(f, j * pas, `${seed}pp${j}`, { n: 4, o: [(j % 2 ? -0.15 : 0.15) + dx, 0.03, L / 2 - v * (f - j * pas)], etal: [0.05, 0, 0.05], vh: [0.2, 0.5], vy: [0.2, 0.5], g: 2, taille: [0.035, 0.06], couleurs, vie: 12 }));
  return parts;
}
/** Une goutte de sueur qui perle au front puis tombe. */
const sueur = (p: Pose, f: number, t0: number, seed: string, cote = 1): Particule[] =>
  gerbe(f, t0, seed + 'su', { n: 1, o: teteA(p, [cote * 0.3, 0.18, 0.2]), etal: [0, 0, 0], vh: [0.15, 0.25], vy: [0.4, 0.6], dir: [cote * 60, cote * 100], g: 5, taille: [0.045, 0.05], couleurs: SUEUR, vie: 12 });

// ═══════════════ OUVRIERS ═══════════════

// ——— Pousser la barre d'un vérin d'un cran ———
/** Main de l'ouvrier sur la barre : à 0,65 de l'axe du vérin (= PRISE_BARRE du Verin). */
export const PRISE_BARRE_MAIN = 0.65;
/**
 * Barre du vérin dans le repère de l'ouvrier : `y` = hauteur de la barre au-dessus de son sol (option `appuiY`), l'axe du
 * vérin est à `cote × axe` sur le côté et `devant` devant lui ; sa seconde main tient la barre à `prise2` de l'axe.
 */
export const BARRE = { y: 0.85, axe: 0.6, devant: 0.45, prise2: 0.43 };
/** Un cran : la barre tourne de 36° pendant la poussée (de −18° à +18° autour de la perpendiculaire). */
export const BARRE_CRAN = (36 * Math.PI) / 180;
/** pousseBarre : arme = il s'arme (se tasse, inspire) ; pousse = il pousse (la barre part) ; fin = la barre est au bout ; retour = il se redresse, souffle. */
export const POUSSE_B_CLES = { arme: 10, pousse: 20, fin: 32, retour: 44 };
export const POUSSE_B_DUREE = 64;
/** Avancement de la barre pendant la poussée, 0 → 1 (départ sec, fin amortie). */
export function progresBarre(f: number, cles?: Record<string, number>): number {
  const Po = cles?.pousse ?? POUSSE_B_CLES.pousse, Fi = cles?.fin ?? POUSSE_B_CLES.fin;
  const u = clamp((f - Po) / Math.max(1, Fi - Po), 0, 1);
  return 1 - Math.pow(1 - u, 2.2);
}
/**
 * Angle `tour` (radians, autour de +Y comme le Verin) dont la barre a tourné depuis le début de la poussée : à AJOUTER au
 * `tour` du vérin au départ. Mêmes `cles` et `cote` que l'ouvrier.
 */
export const tourBarre = (f: number, cles?: Record<string, number>, cote: 1 | -1 = 1) => cote * BARRE_CRAN * progresBarre(f, cles);
/**
 * Où placer l'ouvrier pour que ses mains tombent sur la barre d'un vérin. `axe` = axe du vérin au niveau du sol de
 * l'ouvrier ; `tour` = angle de la barre au début de la poussée (convention : à tour 0, la barre est le long de X ; elle
 * tourne de `tour` autour de +Y) ; `cote` = côté de l'axe par rapport à lui (+1 = à sa gauche) ; `bout` = extrémité qu'il
 * pousse (+1 = le bout +X à tour 0). Renvoie { at, yaw } (yaw en degrés) à donner à <Humain>.
 */
export function placeBarre(axe: V3, tour = 0, cote: 1 | -1 = 1, bout: 1 | -1 = 1): { at: V3; yaw: number } {
  const phi0 = -BARRE_CRAN / 2;
  const angLocal = Math.atan2(-Math.sin(phi0), -cote * Math.cos(phi0));
  const psi = tour + (bout < 0 ? Math.PI : 0) - angLocal;
  const lx = cote * BARRE.axe, lz = BARRE.devant;
  const wx = lx * Math.cos(psi) + lz * Math.sin(psi), wz = -lx * Math.sin(psi) + lz * Math.cos(psi);
  return { at: [axe[0] - wx, axe[1], axe[2] - wz], yaw: deg(psi) };
}
function poseBarre(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Ar = cle(o, POUSSE_B_CLES, 'arme'), Po = cle(o, POUSSE_B_CLES, 'pousse'), Fi = cle(o, POUSSE_B_CLES, 'fin'), Re = cle(o, POUSSE_B_CLES, 'retour');
  const yB = o.appuiY ?? BARRE.y;
  const prog = progresBarre(f, o.cles);
  const arme = sm(Ar, Po, f) * (1 - sm(Po, Po + 3, f));
  const effort = sm(Po - 2, Po + 1, f) * (1 - sm(Fi, Fi + 6, f));
  const repos = sm(Fi + 2, Re, f);
  const souffle = repos * (1 - sm(Re + 10, Re + 34, f));
  const phi = -BARRE_CRAN / 2 + BARRE_CRAN * prog;
  const axe: V3 = [c * BARRE.axe, yB, BARRE.devant];
  const dir: V3 = [-c * Math.cos(phi), 0, Math.sin(phi)];
  const h1 = add(axe, mul(dir, PRISE_BARRE_MAIN)), h2 = add(axe, mul(dir, BARRE.prise2));
  // il s'arme (tassé, un peu en arrière), se fend vers l'avant avec la barre, puis souffle
  p.pos = [-c * 0.03 * effort, 0, -0.06 * arme + 0.2 * prog];
  p.hanche = 0.6 - 0.08 * arme - 0.06 * effort + 0.004 * p.respire;
  p.s = 1 - 0.1 * arme + 0.08 * bump(f, Po - 1, Po + 9) + wobble(f, Fi, 0.03, 3, 6);
  p.torse = [16 + 10 * arme + 16 * effort - 9 * repos + 2 * Math.sin(f / 9) * (1 - effort), c * 8 * effort, -c * 3 * effort];
  p.sT = 1 - 0.05 * arme + 0.05 * effort + 0.035 * souffle * Math.sin(f * 0.45);
  const pAv = sm(Po + 1, Po + 9, f), pAr = sm(Fi + 2, Fi + 10, f);
  const pv: V3 = [-c * 0.17, 0.06 * bump(f, Po + 1, Po + 9), 0.1 + 0.2 * pAv];
  const pr: V3 = [c * 0.15, 0.05 * bump(f, Fi + 2, Fi + 10), -0.2 + 0.2 * pAr];
  const talon = 22 * effort + 10 * arme;
  if (c > 0) pieds(p, pr, pv, talon, 0);
  else pieds(p, pv, pr, 0, talon);
  p.bras[i] = brasSur(p, i, h2, [c, -0.7, -0.3]);
  p.bras[j] = brasSur(p, j, h1, [-c, -0.7, -0.3]);
  const t = o.tourne ?? 0;
  couVers(p, -c * 8 * effort + t * repos + 8 * noise(seed + 'cy', f / 40) * (1 - effort) * (1 - repos), 16 + 10 * arme + 4 * effort - 20 * repos, c * 4 * effort);
  if (f < Ar) visage(p, noise(seed + 'ex', f / 45) > 0.3 ? 'concentre' : 'neutre', 'neutre');
  else if (f < Po) visage(p, 'concentre');
  else if (f < Fi + 3) visage(p, 'effort');
  else visage(p, souffle > 0.4 ? 'essouffle' : 'content', souffle > 0.4 ? 'O' : 'sourire');
  p.joues = 0.55 * effort + 0.25 * arme;
  p.regard = f < Po ? [0, -1] : repos > 0.5 ? [0, 0] : [0, -1];
  if (f < Ar && noise(seed + 'rg', f / 22) > 0.35) p.regard = [Math.round(noise(seed + 'rx', f / 30) * 1.4), 0];
  p.chapeau = { dy: 0.012 * bump(f, Po, Po + 8), rx: -4 * effort + 3 * wobble(f, Fi, 1, 3, 6), rz: 0 };
  if (o.effets !== false) {
    p.particules = [
      ...gerbe(f, Po + 9, seed + 'pd', { n: 6, o: [pv[0], 0.03, pv[2]], etal: [0.08, 0, 0.06], vh: [0.25, 0.6], vy: [0.2, 0.6], g: 3, taille: [0.035, 0.07], couleurs: TERRE, vie: 14 }),
      ...gerbe(f, Fi + 3, seed + 'sf', { n: 6, o: teteA(p, [0, -0.2, 0.38]), etal: [0.03, 0.02, 0.02], vh: [0.25, 0.45], vy: [-0.1, 0.1], dir: [-25, 25], g: -0.2, frein: 2.5, taille: [0.03, 0.06], couleurs: SOUFFLE, vie: 16 }),
      ...sueur(p, f, Fi, seed, c),
    ];
  }
  return fini(p, { barre: { p: h1, r: [0, deg(Math.atan2(dir[0], dir[2])), 0] } }, {}, { axe, barreG: i === 0 ? h2 : h1, barreD: i === 0 ? h1 : h2 });
}

// ——— À genoux, glisser un vérin sous une poutre ———
/** glisseVerin : glisse = il pousse le vérin ; cale = il est en place (deux petites tapes dessus) ; regarde = il s'assied sur ses talons et lève les yeux vers la poutre. */
export const GLISSE_V_CLES = { glisse: 12, cale: 26, regarde: 40 };
export const GLISSE_V_DUREE = 64;
/** Vérin glissé : origine = centre du DESSOUS du vérin (repère de l'ouvrier). `cible` = place finale (option `cible`). */
export const VERIN_GLISSE = { depart: [0, 0, 0.42] as V3, cible: [0, 0, 0.8] as V3, hauteur: 0.55, largeur: 0.36 };
function poseGlisseV(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Gl = cle(o, GLISSE_V_CLES, 'glisse'), Ca = cle(o, GLISSE_V_CLES, 'cale'), Rg = cle(o, GLISSE_V_CLES, 'regarde');
  const dep = VERIN_GLISSE.depart, cib = o.cible ?? VERIN_GLISSE.cible;
  const u = sm(Gl, Ca - 2, f);
  const pousse = sm(Gl - 3, Gl + 2, f) * (1 - sm(Ca, Ca + 6, f));
  const assis = sm(Rg, Rg + 10, f);
  const ajuste = (1 - sm(Gl - 4, Gl, f)) * 0.018 * Math.sin(f * 0.55);
  const J: V3 = [lerp(dep[0], cib[0], u) + ajuste, lerp(dep[1], cib[1], u), lerp(dep[2], cib[2], u) + wobble(f, Ca - 2, 0.025, 4, 7)];
  // genoux fixes au sol ; les hanches avancent avec le vérin puis reculent sur les talons
  const K = 0.06;
  const pz = lerp(lerp(-0.04, Math.min(0.2, J[2] - 0.62), u), -0.2, assis);
  const th = deg(Math.asin(clamp((pz - K) / G.cuisse, -0.9, 0.9)));
  p.pos = [0, 0, pz];
  p.hanche = 0.13 + G.cuisse * Math.cos(rad(th));
  p.jambes = [
    { r: [th, 0, 3], genou: 90 - th, pied: -75 },
    { r: [th, 0, -3], genou: 90 - th, pied: -75 },
  ];
  p.s = 1 - 0.04 * pousse * Math.abs(Math.sin(f * 0.6)) + wobble(f, Ca - 2, 0.03, 3, 6);
  p.torse = [40 + 10 * pousse - 34 * assis, 3 * Math.sin(f / 11) * (1 - pousse), 0];
  p.sT = 1 - 0.04 * pousse + 0.01 * p.respire;
  const tape = f >= Ca && f < Ca + 12 ? Math.abs(Math.sin((f - Ca) * 0.55)) : 0;
  const tient = 1 - sm(Rg - 2, Rg + 6, f);
  const cote = (sx: number): V3 => add(J, [sx * 0.24, 0.42, 0.02]);
  p.bras[0] = mixBras(brasFK([-20, 0, 12], -60), brasSur(p, 0, cote(1), [1, -0.2, -0.5]), tient);
  const tapeD = f >= Ca && f < Ca + 14 ? brasSur(p, 1, add(J, [-0.06, 0.62 + 0.07 * tape, 0]), [-1, -0.2, -0.5]) : brasSur(p, 1, cote(-1), [-1, -0.2, -0.5]);
  p.bras[1] = mixBras(brasFK([-24, 0, -10], -50), tapeD, tient);
  // assis sur ses talons : il s'essuie le front du dos de la main gauche
  const essuie = bump(f, Rg + 4, Rg + 22);
  if (essuie > 0) p.bras[0] = mixBras(p.bras[0], brasSur(p, 0, teteA(p, [0.12 - 0.12 * Math.sin((f - Rg) * 0.4), 0.2, 0.38]), [1, -0.6, -0.2]), essuie);
  couVers(p, 6 * Math.sin(f / 13) * (1 - pousse) + (o.tourne ?? 0) * sm(Rg + 20, Rg + 30, f), 34 * tient + 6 * pousse - 32 * assis * (1 - sm(Rg + 24, Rg + 34, f)), 0);
  if (f < Gl) visage(p, 'concentre');
  else if (f < Ca) visage(p, 'effort');
  else if (f < Rg) visage(p, 'concentre', 'coin');
  else visage(p, 'content', f < Rg + 24 ? 'O' : 'sourire');
  p.joues = 0.45 * pousse;
  p.regard = f < Rg ? [0, -1] : [0, f < Rg + 24 ? 1 : 0];
  if (o.effets !== false) {
    const parts: Particule[] = [];
    if (f >= Gl && f < Ca + 2) for (const t of [Math.floor(f / 3) * 3 - 3, Math.floor(f / 3) * 3]) parts.push(...gerbe(f, t, `${seed}gv${t}`, { n: 2, o: add(J, [0, 0.02, -0.15]), etal: [0.16, 0, 0.02], vh: [0.1, 0.3], vy: [0.1, 0.3], dir: [150, 210], g: 2, taille: [0.03, 0.05], couleurs: TERRE, vie: 10 }));
    parts.push(...gerbe(f, Ca - 2, seed + 'cl', { n: 6, o: add(J, [0, 0.3, 0.2]), etal: [0.1, 0.1, 0], vh: [0.3, 0.7], vy: [0.3, 0.8], g: 4, taille: [0.025, 0.04], couleurs: ETINCELLES, vie: 9 }));
    p.particules = parts;
  }
  return fini(p, { verin: { p: J, r: [0, (ajuste / 0.018) * 4, 0] } });
}

// ——— Porter un rondin à deux ———
export const RONDIN_PAS = 17;
export const RONDIN_LONGUEUR = 0.34;
export const RONDIN_VITESSE = RONDIN_LONGUEUR / RONDIN_PAS;
/** Écart conseillé entre le porteur de devant et celui de derrière (le rondin dépasse de RONDIN_PORTE.depasse à chaque bout). */
export const RONDIN_ECART = 2.6;
/** Place du porteur de derrière : même lacet, `ecart` en arrière du porteur de devant. */
export function placeRondin(avant: { at: V3; yaw?: number }, ecart = RONDIN_ECART): { at: V3; yaw: number } {
  const a = rad(avant.yaw ?? 0);
  return { at: [avant.at[0] - ecart * Math.sin(a), avant.at[1], avant.at[2] - ecart * Math.cos(a)], yaw: avant.yaw ?? 0 };
}
/** porteRondin : le rondin sur l'épaule `cote` (+1 = gauche), la main de ce côté posée dessus ; `meneur` = il est devant. Avance de RONDIN_VITESSE. */
function poseRondin(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  p.pos = [0, 0, 0];
  const { g, d, appui, ph } = pasMarche(f, RONDIN_PAS, RONDIN_LONGUEUR, 0.06, 0.16);
  p.hanche = 0.585 + 0.022 * Math.abs(Math.cos((Math.PI * f) / RONDIN_PAS));
  pieds(p, g, d);
  p.s = 1 - 0.075 * appui + 0.02 * Math.abs(Math.cos(ph));
  p.torse = [7 + 2 * Math.cos(2 * ph), 4 * Math.sin(ph), -c * 7 + 2 * Math.sin(ph)];
  p.sT = 0.97 - 0.03 * appui;
  const L = busteA(p, [c * 0.43, G.torse[1] + 0.2, 0]);
  p.bras[i] = brasSur(p, i, add(L, [-c * 0.02, 0.16, 0.22]), [c, -0.3, -0.5]);
  p.bras[j] = brasFK([24 * Math.sin(ph), 0, -c * 14], -34 - 10 * Math.max(0, Math.sin(ph)));
  couVers(p, (o.tourne ?? 0) + 6 * Math.sin(ph), 3 + 3 * Math.cos(2 * ph), -c * 13);
  const souffle = !o.meneur && noise(seed + 'es', f / 40) > 0.35;
  visage(p, souffle ? 'essouffle' : 'effort', souffle ? 'halete' : Math.floor(f / RONDIN_PAS) % 2 ? 'serre' : 'boude');
  p.joues = souffle ? 0 : 0.35 * appui + 0.15;
  p.regard = [0, 0];
  p.chapeau = { dy: 0.01 * Math.abs(Math.sin(ph)), rx: 2 * Math.sin(2 * ph), rz: -c * 4 };
  if (o.effets !== false) p.particules = [...poussierePas(f, RONDIN_PAS, RONDIN_LONGUEUR, RONDIN_VITESSE, seed), ...sueur(p, f, Math.floor(f / 60) * 60 + 20, `${seed}${Math.floor(f / 60)}`, -c)];
  return fini(p, { rondin: { p: L, r: [0, 0, 0] } });
}

// ═══════════════ CONTREMAÎTRE ═══════════════
/** siffle : porte = le sifflet monte à la bouche ; inspire = il gonfle la poitrine, l'autre bras se lève ; siffle = coup de sifflet (joues gonflées) ; fin = le bras s'abat vers l'avant (« allez ! »), le sifflet redescend. `cote` = main du sifflet (−1 = sa droite). */
export const SIFFLE_CLES = { porte: 4, inspire: 10, siffle: 20, fin: 46 };
export const SIFFLE_DUREE = 66;
function poseSiffle(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Po = cle(o, SIFFLE_CLES, 'porte'), In = cle(o, SIFFLE_CLES, 'inspire'), Si = cle(o, SIFFLE_CLES, 'siffle'), Fi = cle(o, SIFFLE_CLES, 'fin');
  debout(p, f, seed);
  const porte = sm(Po - 4, Po + 2, f) * (1 - sm(Fi + 4, Fi + 10, f));
  const insp = sm(In, Si - 1, f) * (1 - sm(Si, Si + 3, f));
  const coup = sm(Si - 1, Si + 1, f) * (1 - sm(Fi - 4, Fi + 2, f));
  const leve = sm(In - 2, In + 6, f) * (1 - sm(Fi, Fi + 5, f));
  const abat = sm(Fi, Fi + 5, f) * (1 - sm(Fi + 16, Fi + 26, f));
  const tremble = coup * Math.sin(f * 2.6);
  p.s = 1 + 0.05 * insp + 0.06 * bump(f, Si - 1, Si + 6) - 0.02 * coup + 0.012 * tremble + wobble(f, Fi + 2, 0.03, 3, 6);
  p.torse = [-10 * insp - 4 * coup + 12 * abat, 0, 1.5 * tremble];
  p.sT = 1 + 0.1 * insp + 0.03 * coup + 0.01 * p.respire;
  const bouche = teteA(p, [c * 0.07, -0.21, 0.42]);
  p.bras[i] = mixBras(brasRepos(c, 0, 8), brasSur(p, i, add(bouche, [c * 0.13, -0.12, 0.02]), [c, -0.7, -0.2]), porte);
  const enHaut = brasFK([-176, 0, -c * (8 + 5 * Math.sin(f * 1.7) * coup)], -4);
  const enAvant = brasFK([-80, 0, -c * 10], -6, true);
  p.bras[j] = mixBras(mixBras(brasRepos(-c, 0, 8), enHaut, leve), enAvant, abat);
  couVers(p, (o.tourne ?? 0) * (1 - porte * 0.5), -14 * insp - 6 * coup + 6 * abat, 2 * tremble);
  if (f < In) visage(p, 'digne', 'coin');
  else if (f < Si) visage(p, 'fier', 'boude');
  else if (f < Fi) visage(p, 'gonfle');
  else visage(p, 'fier', 'coin');
  if (coup > 0.5) p.paupiere = 1;
  p.joues = 0.3 * insp + 1.0 * coup;
  p.regard = insp > 0.3 ? [0, 1] : [0, 0];
  p.chapeau = { dy: 0.05 * bump(f, Si, Si + 8) + 0.01 * tremble, rx: -6 * insp + 2 * tremble, rz: 0 };
  // le sifflet : dans la main, puis entre les lèvres (il dépasse vers l'avant)
  const rotTete: V3 = [p.torse[0] + p.cou[0], p.torse[1] + p.cou[1], 0];
  const sif: V3 = porte > 0.6 ? teteA(p, [0, -0.215, G.tete / 2 + 0.01]) : add(mainDe(p, i), [0, 0.06, 0.04]);
  const objets: ObjetChicago[] = [{ type: 'sifflet', p: sif, r: porte > 0.6 ? rotTete : [-30, 0, 0] }];
  if (o.effets !== false && coup > 0.3) {
    const parts: Particule[] = [];
    const t0 = Math.floor(f / 3) * 3;
    for (const t of [t0 - 6, t0 - 3, t0]) if (t >= Si) parts.push(...gerbe(f, t, `${seed}sf${t}`, { n: 2, o: add(sif, [0, 0, 0.14]), etal: [0.02, 0.02, 0], vh: [0.9, 1.4], vy: [0.1, 0.5], dir: [-20, 20], g: 0, frein: 3, taille: [0.03, 0.05], couleurs: SOUFFLE, vie: 10 }));
    p.particules = parts;
  }
  return fini(p, { sifflet: { p: sif, r: rotTete } }, { objets });
}

// ═══════════════ CLIENT DE L'HÔTEL ═══════════════

// ——— Assis à une table (commun au client et à la famille) ———
/** Chaise et table : `at` = sol sous le bord avant de l'assise (assise à CHAISE.y, bassin CHAISE.z derrière) ; dessus de la table à TABLE.y (option `appuiY`), bord à TABLE.bord devant `at`. */
export const CHAISE = { y: 0.3, z: -0.22 };
export const TABLE = { y: 0.66, bord: 0.12 };
function assiseTable(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  p.hanche = CHAISE.y + 0.12;
  p.pos = [0, 0, CHAISE.z];
  p.jambes = [jambeVers(p, 0, [0.15, 0, 0.4]), jambeVers(p, 1, [-0.15, 0, 0.42])];
  p.torse = [7 + 2 * Math.sin(f / 23), 3 * noise(seed + 'ty', f / 40), 0];
  p.sT = 1 + 0.012 * p.respire;
  const ty = o.appuiY ?? TABLE.y;
  for (const k of [0, 1] as const) {
    const sx = k === 0 ? 1 : -1;
    p.bras[k] = brasSur(p, k, [sx * 0.24, ty + 0.06, TABLE.bord + 0.1], [sx, -0.3, -0.6]);
  }
  couVers(p, 6 * noise(seed + 'cy', f / 50), 10, 0);
  return p;
}
/** Gorgées du thé : images (locales) où la tasse touche les lèvres (option `instants`, sinon THE_PREMIER puis toutes les THE_PERIODE). */
export const THE_PREMIER = 24;
export const THE_PERIODE = 84;
/** Dans une gorgée : la tasse monte 12 images avant, repart 12 images après, est reposée 22 images après. */
export const THE_GORGEE = { monte: 12, repart: 12, pose: 22 };
/** Dernière gorgée en cours à l'image f : [instant, enveloppe 0 → 1 → 0]. */
function gorgee(f: number, o: Opts): [number, number] {
  const ins = instantsDe(o.instants, THE_PREMIER, o.periode ?? THE_PERIODE, f + THE_GORGEE.monte);
  let best: [number, number] = [-1000, 0];
  for (const t of ins) {
    const e = sm(t - THE_GORGEE.monte, t - 2, f) * (1 - sm(t + THE_GORGEE.repart, t + THE_GORGEE.pose, f));
    if (e > best[1] || (best[1] === 0 && t <= f + THE_GORGEE.monte)) best = [t, e];
  }
  return best;
}
/** Place de la tasse posée sur sa soucoupe (centre du dessous de la tasse), côté `cote` (−1 = sa droite). */
export const tasseRepos = (cote: 1 | -1 = -1, y = TABLE.y): V3 => [cote * 0.2, y + 0.014, 0.3];
/** assisThe : assis, impassible, lit le journal (main opposée à `cote`) et sirote son thé (main `cote`) ; la tasse ne tremble jamais, elle fume. */
function poseThe(f: number, seed: string, o: Opts): Pose {
  const p = assiseTable(f, seed, o);
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const ty = o.appuiY ?? TABLE.y;
  const [t, s] = gorgee(f, o);
  const boit = sm(t - 2, t + 3, f) * (1 - sm(t + 8, t + 13, f));
  p.torse = [8 - 4 * boit + 1.5 * Math.sin(f / 23), 0, 0];
  p.sT = 1 + 0.012 * p.respire;
  const C0 = tasseRepos(c, ty);
  const bouche = teteA(p, [c * 0.02, -0.22, 0.4]);
  // trajet en arc (la tasse monte d'abord, puis vient aux lèvres)
  const Cm = add(bouche, [0, -0.12, 0.07]);
  const C = add(mix3(C0, Cm, E.inOut(s)), [0, 0.06 * Math.sin(Math.PI * s), 0]);
  const tilt = -c * 38 * boit;
  const rotC: V3 = [tilt, c > 0 ? 0 : 180, 0];
  p.bras[i] = brasSur(p, i, add(C, [c * 0.12, 0.05, -0.01]), [c, -0.5, -0.5]);
  // le journal tenu de l'autre main, appuyé au bord de la table, incliné vers lui
  const J: V3 = [-c * 0.12, ty + 0.21, TABLE.bord + 0.17];
  const rotJ: V3 = [-24, -c * 16, -c * 2 * Math.sin(f / 37)];
  p.bras[j] = brasSur(p, j, add(J, [-c * 0.15, -0.13, 0.02]), [-c, -0.4, -0.5]);
  couVers(p, -c * 10 * (1 - s) + 2 * Math.sin(f / 31), 20 * (1 - s) - 6 * boit, 0);
  visage(p, 'flegme', 'boude');
  if (boit > 0.3) {
    p.paupiere = 2;
    p.bouche = 'aucune';
  }
  // il lit : les yeux balaient les lignes de gauche à droite
  const u = frac(f / 34);
  p.regard = s > 0.4 ? [0, 0] : [u < 0.8 ? Math.round(-1 + (2 * u) / 0.8) : -1, -1];
  // vapeur du thé : de petits flocons qui montent en ondulant et fondent
  const vap: Particule[] = [];
  if (o.effets !== false)
    for (let k = 0; k < 6; k++) {
      const a = (f + k * 8) % 48;
      const e = 1 - a / 48;
      vap.push({ p: add(C, [0.03 * Math.sin(a * 0.2 + k * 1.7), 0.1 + a * 0.008, 0.02 * Math.cos(a * 0.15 + k)]), s: 0.05 * e + 0.008, c: VAPEUR[k % 3] });
    }
  p.particules = vap;
  const objets: ObjetChicago[] = [
    { type: 'soucoupe', p: [C0[0], ty, C0[2]], r: [0, 0, 0] },
    { type: 'tasse', p: C, r: rotC },
    { type: 'journal', p: J, r: rotJ },
  ];
  return fini(p, { tasse: { p: C, r: rotC }, soucoupe: { p: [C0[0], ty, C0[2]], r: [0, 0, 0] }, journal: { p: J, r: rotJ } }, { objets });
}

// ——— Sortir sur le perron ———
export const PERRON_PAS = 14;
export const PERRON_LONGUEUR = 0.4;
export const PERRON_VITESSE = PERRON_LONGUEUR / PERRON_PAS;
/** sortPerron : il marche (canne dans la main `cote`, +1 par défaut) jusqu'à `arret`, puis baisse les yeux sur l'escalier à `regarde`. Avance de PERRON_VITESSE jusqu'à l'arrêt. */
export const PERRON_CLES = { arret: 28, regarde: 36 };
function poseSort(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Ar = cle(o, PERRON_CLES, 'arret'), Rg = cle(o, PERRON_CLES, 'regarde');
  const stop = sm(Ar, Ar + 7, f);
  const fm = Math.min(f, Ar);
  const m = pasMarche(fm, PERRON_PAS, PERRON_LONGUEUR, 0.07, 0.15);
  const g = mix3(m.g, [0.16, 0, 0.04], stop), d = mix3(m.d, [-0.16, 0, -0.03], stop);
  p.pos = [0, 0, 0];
  p.hanche = lerp(0.59 + 0.02 * Math.abs(Math.cos((Math.PI * fm) / PERRON_PAS)), 0.605, stop);
  pieds(p, g, d);
  const pose = sm(Rg, Rg + 6, f);
  p.s = 1 - 0.04 * m.appui * (1 - stop) + wobble(f, Ar + 2, 0.025, 3, 6);
  p.torse = [-3 + 7 * bump(f, Ar, Ar + 12) + 6 * pose, 6 * Math.sin(m.ph) * (1 - stop), 0];
  p.sT = 1.02 + 0.01 * p.respire;
  const sw = Math.sin(m.ph) * (1 - stop);
  p.bras[j] = brasFK([-24 * sw, 0, -c * 8], -16);
  p.bras[i] = brasFK([12 * sw - 8 * stop, 0, c * 10], -30 - 14 * stop);
  couVers(p, (o.tourne ?? 0) * sm(Rg + 20, Rg + 32, f) + 4 * Math.sin(m.ph) * (1 - stop), -4 + 30 * pose * (1 - sm(Rg + 20, Rg + 32, f)), 0);
  if (f < Rg) visage(p, 'digne', 'coin');
  else if (f < Rg + 12) visage(p, 'surpris');
  else visage(p, 'perplexe');
  p.regard = pose > 0.5 && f < Rg + 22 ? [0, -1] : [0, 0];
  p.chapeau = { dy: 0.008 * Math.abs(sw), rx: 2 * sw, rz: 0 };
  const main = mainDe(p, i);
  const bout: V3 = [main[0] + c * 0.06, 0, main[2] + 0.18 + 0.08 * sw];
  const objets: ObjetChicago[] = [{ type: 'canne', p: main, q: bout, r: [0, 0, 0] }];
  if (o.effets !== false) p.particules = f < Ar + 2 ? poussierePas(fm, PERRON_PAS, PERRON_LONGUEUR, PERRON_VITESSE, seed, ['#d8d0c0', '#c9c0ae']) : [];
  return fini(p, { canne: { p: main, r: rotVers(sub(bout, main)) } }, { objets, basques: 6 * Math.sin(2 * m.ph) * (1 - stop) + 8 * bump(f, Ar, Ar + 10) });
}

// ——— Se gratter la tête sous le chapeau ———
/** gratteTete : leve = la main (côté `cote`, −1 = sa droite) soulève le chapeau ; gratte = il se gratte ; fin = il remet le chapeau. L'autre main sur la canne. */
export const GRATTE_CLES = { leve: 6, gratte: 14, fin: 72 };
export const GRATTE_DUREE = 90;
function poseGratte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Le = cle(o, GRATTE_CLES, 'leve'), Gr = cle(o, GRATTE_CLES, 'gratte'), Fi = cle(o, GRATTE_CLES, 'fin');
  debout(p, f, seed);
  const lift = sm(Le, Gr, f) * (1 - sm(Fi, Fi + 8, f));
  const gr = sm(Gr - 2, Gr + 2, f) * (1 - sm(Fi - 4, Fi, f));
  const osc = Math.sin(f * 1.25) * gr;
  p.torse = [3 + 2 * Math.sin(f / 17), c * 4 * lift, -c * 3 * lift];
  p.sT = 1 + 0.01 * p.respire + 0.02 * gr * Math.sin(f * 0.6);
  p.s = 1 + 0.015 * Math.abs(osc);
  p.chapeau = { dy: 0.13 * lift + 0.012 * osc, rx: -10 * lift + 2 * osc, rz: c * 16 * lift };
  // la main contre le haut du côté de la tête, sous le bord soulevé (bras courts : elle ne monte pas plus haut)
  const sousChapeau = teteA(p, [c * 0.41, 0.1 + 0.03 * Math.sin(f * 2.5) * gr, 0.05 + 0.02 * osc]);
  p.bras[i] = mixBras(brasRepos(c, 0, 8), brasSur(p, i, sousChapeau, [c, 0.4, -0.4]), lift);
  // l'autre main posée sur le pommeau de la canne, plantée à côté de lui
  const pommeau: V3 = [-c * 0.34, 0.86, 0.22];
  p.bras[j] = brasSur(p, j, pommeau, [-c, -0.3, -0.5]);
  const versCam = sm(Gr + 30, Gr + 40, f);
  couVers(p, (o.tourne ?? 0) * versCam - c * 6 * gr, 14 * (1 - versCam) - 2, -c * 10 * lift);
  visage(p, 'perplexe', Math.floor(f / 18) % 2 ? 'moue' : 'ondule');
  p.regard = versCam > 0.5 ? [0, 0] : [0, -1];
  const bout: V3 = [-c * 0.36, 0, 0.3];
  const objets: ObjetChicago[] = [{ type: 'canne', p: pommeau, q: bout, r: [0, 0, 0] }];
  return fini(p, { canne: { p: pommeau, r: rotVers(sub(bout, pommeau)) } }, { objets });
}

// ——— Descendre une marche trop haute ———
/** descendMarche : tate = il tâte le vide du pied ; hesite = il bat des bras, recule le pied ; saute = petit saut ; atterrit = il touche la marche du dessous (`cible` = [0, −hauteur, profondeur], défaut DESCEND_CIBLE). `at` = bord de la marche du haut ; il finit à `at + cible` (repère du perso). */
export const DESCEND_CLES = { tate: 6, hesite: 22, saute: 38, atterrit: 46 };
export const DESCEND_CIBLE: V3 = [0, -0.41, 0.42];
export const DESCEND_DUREE = 84;
function poseDescend(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Ta = cle(o, DESCEND_CLES, 'tate'), He = cle(o, DESCEND_CLES, 'hesite'), Sa = cle(o, DESCEND_CLES, 'saute'), At = cle(o, DESCEND_CLES, 'atterrit');
  const cb = o.cible ?? DESCEND_CIBLE;
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const tate = sm(Ta, Ta + 6, f) * (1 - sm(He, He + 5, f));
  const moulin = sm(He - 2, He + 2, f) * (1 - sm(Sa - 6, Sa - 2, f));
  const accroupi = bump(f, Sa - 7, Sa + 1);
  const tau = clamp((f - Sa) / Math.max(1, At - Sa), 0, 1);
  const vol = f >= Sa && f < At ? 1 : 0;
  const pose = f >= At ? 1 : 0;
  const imp = bump(f, At - 1, At + 8);
  const pos: V3 = f < Sa ? [0, 0, 0] : [cb[0] * tau, cb[1] * tau * tau + 0.16 * Math.sin(Math.PI * tau), cb[2] * E.inOut(tau)];
  p.pos = pos;
  p.hanche = 0.6 - 0.04 * tate - 0.1 * accroupi - 0.12 * imp + 0.05 * vol;
  p.s = 1 - 0.08 * accroupi + 0.1 * vol * Math.sin(Math.PI * tau) - 0.16 * imp + wobble(f, At + 7, 0.04, 3, 6);
  const sway = moulin * Math.sin((f - He) * 0.5) * 7;
  p.rot = [0, 0, sway];
  p.torse = [-10 * tate - 4 * moulin + 14 * accroupi + 18 * imp, 0, 0];
  // pieds : il tâte du pied droit au-dessus du vide ; en l'air, les pieds sont repliés
  const sonde: V3 = [-0.15, -0.16 + 0.06 * Math.sin((f - Ta) * 0.5), 0.34];
  if (f < Sa) {
    const pd = mix3([-0.16, 0, -0.02], sonde, tate);
    pieds(p, [0.16, 0, 0.02], pd, 0, 30 * tate);
  } else if (f < At) {
    pieds(p, add(pos, [0.15, 0.1 * Math.sin(Math.PI * tau), 0.04]), add(pos, [-0.15, 0.12 * Math.sin(Math.PI * tau), -0.02]));
  } else pieds(p, add(cb, [0.16, 0, 0.03]), add(cb, [-0.16, 0, -0.03]));
  const w = (f - He) * 0.62;
  const balance = (k: 0 | 1): BrasPose => {
    const sx = k === 0 ? 1 : -1;
    return brasFK([-50 + 75 * Math.sin(w + k * 1.4) * moulin - 30 * tate, 0, sx * (60 + 15 * Math.cos(w + k))], -20);
  };
  const bras = (k: 0 | 1): BrasPose => mixBras(brasRepos(k === 0 ? 1 : -1, 0, 8), balance(k), Math.max(tate, moulin, vol * 0.7, imp));
  p.bras = [bras(0), bras(1)];
  const regardeHaut = pose * sm(At + 12, At + 22, f);
  couVers(p, (o.tourne ?? 0) * sm(At + 40, At + 50, f), 26 * tate + 10 * moulin - 28 * regardeHaut * (1 - sm(At + 40, At + 50, f)), sway * 0.6);
  if (f < He) visage(p, 'inquiet');
  else if (f < Sa - 6) visage(p, 'panique', 'ondule');
  else if (f < At + 10) visage(p, 'surpris', vol ? 'O' : 'cri');
  else visage(p, 'perplexe');
  p.regard = f < Sa ? [0, -1] : regardeHaut > 0.5 && f < At + 40 ? [0, 1] : [0, 0];
  p.chapeau = { dy: 0.2 * bump(f, At - 2, At + 12) + 0.02 * vol, rx: -10 * bump(f, At - 2, At + 12), rz: c * 6 * bump(f, At, At + 14) };
  const main = mainDe(p, i);
  const bout: V3 = add(main, [c * 0.08, -0.8, 0.22]);
  const objets: ObjetChicago[] = [{ type: 'canne', p: main, q: bout, r: [0, 0, 0] }];
  if (o.effets !== false) p.particules = gerbe(f, At, seed + 'at', { n: 10, o: add(cb, [0, 0.03, 0]), etal: [0.22, 0, 0.12], vh: [0.3, 0.8], vy: [0.2, 0.7], g: 3, taille: [0.035, 0.07], couleurs: ['#d8d0c0', '#c9c0ae', '#b8ad98'], vie: 16 });
  return fini(p, { canne: { p: main, r: rotVers(sub(bout, main)) } }, { objets, basques: 18 * vol - 10 * imp });
}

// ═══════════════ FAMILLE ═══════════════
/** Bouchées de 'mange' : images (locales) où la cuillère entre dans la bouche (`instants`, sinon MANGE_PREMIER puis toutes les MANGE_PERIODE). */
export const MANGE_PREMIER = 14;
export const MANGE_PERIODE = 44;
/** Assiette (centre, posée sur la table) devant une place assise. */
export const assietteDevant = (y = TABLE.y): V3 => [0, y, 0.34];
/** mange : assis, la cuillère (main `cote`, −1 = sa droite) va de l'assiette à la bouche ; il mâche, content. */
function poseMange(f: number, seed: string, o: Opts): Pose {
  const p = assiseTable(f, seed, o);
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const ty = o.appuiY ?? TABLE.y;
  const ins = instantsDe(o.instants, MANGE_PREMIER, o.periode ?? MANGE_PERIODE, f + 16);
  let t = -1000;
  for (const x of ins) if (x - 16 <= f) t = x;
  const leve = sm(t - 10, t - 1, f) * (1 - sm(t + 4, t + 12, f));
  const plonge = bump(f, t - 18, t - 9);
  const P = assietteDevant(ty);
  const bouche = teteA(p, [0, -0.22, 0.42]);
  const basM: V3 = add(P, [c * 0.06, 0.13 - 0.05 * plonge, -0.06]);
  const hautM: V3 = add(bouche, [c * 0.04, -0.07, 0.12]);
  const M = mix3(basM, hautM, E.inOut(leve));
  p.bras[i] = brasSur(p, i, M, [c, -0.5, -0.5]);
  const pointe: V3 = mix3(add(P, [c * 0.02, 0.035, 0.03]), add(bouche, [0, 0, 0.02]), E.inOut(leve));
  p.torse = [9 + 6 * plonge - 3 * leve + 1.5 * Math.sin(f / 23), 0, 0];
  couVers(p, 4 * noise(seed + 'cy', f / 40), 24 * (1 - leve) + 4, 0);
  const mache = f > t + 3 && f < t + 26;
  visage(p, 'content', leve > 0.8 ? 'O' : mache ? (Math.floor(f / 4) % 2 ? 'serre' : 'sourire') : 'sourire');
  p.joues = mache ? 0.2 + 0.12 * Math.sin(f * 1.6) : 0;
  p.regard = [0, leve > 0.5 ? 0 : -1];
  const objets: ObjetChicago[] = [
    { type: 'assiette', p: P, r: [0, 0, 0] },
    { type: 'cuillere', p: M, r: rotVers(sub(pointe, M)) },
  ];
  return fini(p, { cuillere: { p: M, r: rotVers(sub(pointe, M)) }, assiette: { p: P, r: [0, 0, 0] } }, { objets });
}
/** leveVerre : leve = le verre monte (« santé ! ») ; trinque = petit toast ; boit = il boit ; pose = il le repose. Verre dans la main `cote` (+1 = sa gauche). */
export const VERRE_CLES = { leve: 8, trinque: 18, boit: 32, pose: 52 };
export const VERRE_DUREE = 70;
export const verreRepos = (cote: 1 | -1 = 1, y = TABLE.y): V3 => [cote * 0.26, y, 0.3];
function poseVerre(f: number, seed: string, o: Opts): Pose {
  const p = assiseTable(f, seed, o);
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const ty = o.appuiY ?? TABLE.y;
  const Le = cle(o, VERRE_CLES, 'leve'), Tr = cle(o, VERRE_CLES, 'trinque'), Bo = cle(o, VERRE_CLES, 'boit'), Pz = cle(o, VERRE_CLES, 'pose');
  const G0 = verreRepos(c, ty);
  const haut = sm(Le, Tr, f) * (1 - sm(Bo - 6, Bo, f));
  const toast = f >= Tr && f < Bo - 4 ? Math.sin((f - Tr) * 0.8) * (1 - sm(Bo - 8, Bo - 4, f)) : 0;
  const boit = sm(Bo - 6, Bo, f) * (1 - sm(Pz - 10, Pz - 4, f));
  const repose = sm(Pz - 4, Pz + 4, f);
  const bouche = teteA(p, [0, -0.22, 0.4]);
  const Gh: V3 = [c * 0.34, 1.32 + 0.03 * toast, 0.38];
  const Gb: V3 = add(bouche, [0, -0.13, 0.08]);
  let Gv = mix3(G0, Gh, E.inOut(haut));
  Gv = mix3(Gv, Gb, E.inOut(boit));
  if (repose > 0) Gv = mix3(Gv, G0, E.inOut(repose));
  if (f >= Pz + 4) Gv = G0;
  const tilt = -48 * boit;
  p.bras[i] = brasSur(p, i, add(Gv, [c * 0.1, 0.07, -0.01]), [c, -0.4, -0.5]);
  p.torse = [7 - 6 * haut - 4 * boit, -c * 6 * haut, 0];
  p.s = 1 + 0.03 * haut + 0.02 * Math.abs(toast);
  couVers(p, (o.tourne ?? 0) * haut + c * 8 * haut, 6 - 14 * haut - 8 * boit, 0);
  if (haut > 0.4) visage(p, 'ravi');
  else if (boit > 0.3) visage(p, 'content', 'aucune');
  else visage(p, 'content');
  if (boit > 0.4) p.paupiere = 2;
  p.regard = haut > 0.4 ? [0, 0] : [0, -1];
  const objets: ObjetChicago[] = [
    { type: 'assiette', p: assietteDevant(ty), r: [0, 0, 0] },
    { type: 'verre', p: Gv, r: [tilt, 0, 0] },
  ];
  return fini(p, { verre: { p: Gv, r: [tilt, 0, 0] }, assiette: { p: assietteDevant(ty), r: [0, 0, 0] } }, { objets });
}
/** coucou : l'enfant se tourne vers la caméra (`tourne`, défaut 30) et fait coucou de la main `cote` (+1 = sa gauche), en sautillant sur sa chaise ; `assis={false}` : debout. leve = la main monte. */
export const COUCOU_CLES = { leve: 4 };
function poseCoucou(f: number, seed: string, o: Opts): Pose {
  const assis = o.assis !== false;
  let p: Pose;
  if (assis) p = assiseTable(f, seed, o);
  else {
    p = nouvelle(o);
    vie(p, f, seed, { regard: false });
    debout(p, f, seed);
  }
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const Le = cle(o, COUCOU_CLES, 'leve');
  const leve = sm(Le, Le + 6, f);
  const w = Math.sin((f - Le) * 0.7) * leve;
  const saut = Math.abs(Math.sin((f - Le) * 0.35)) * leve;
  p.pos = [p.pos[0], p.pos[1] + 0.03 * saut, p.pos[2]];
  p.s = 1 + 0.05 * saut - 0.03 * (1 - saut) * leve;
  p.torse = [p.torse[0] - 4 * leve, -c * 10 * leve, c * 5 * w];
  p.bras[i] = mixBras(p.bras[i], brasFK([-160, 0, c * (18 + 20 * w)], -34 + 16 * Math.sin((f - Le) * 0.7 + 1)), leve);
  const t = o.tourne ?? 30;
  couVers(p, t * leve + 5 * w, 8 * (1 - leve) - 4 * leve, -c * 8 * w);
  if (leve > 0.4) visage(p, Math.floor((f - Le) / 16) % 2 ? 'ravi' : 'joie');
  else visage(p, 'content');
  p.regard = leve > 0.4 ? [0, 0] : [0, -1];
  return fini(p);
}

// ═══════════════ PASSANT, COMMIS ═══════════════
export const MOUCHOIR_PAS = 12;
export const MOUCHOIR_LONGUEUR = 0.34;
export const MOUCHOIR_VITESSE = MOUCHOIR_LONGUEUR / MOUCHOIR_PAS;
/** marcheMouchoir : evite = il fait un écart (avec un petit saut) pour contourner une flaque, puis revient ; `cible[0]` = largeur de l'écart (défaut EVITE_ECART, > 0 vers sa gauche). Mouchoir dans la main `cote` (−1 = sa droite). Avance de MOUCHOIR_VITESSE. */
export const EVITE_CLES = { evite: 24 };
export const EVITE_ECART = 0.55;
function poseMouchoir(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Ev = cle(o, EVITE_CLES, 'evite');
  const ecart = o.cible?.[0] ?? EVITE_ECART;
  const dx = ecart * (sm(Ev - 8, Ev + 2, f) - sm(Ev + 20, Ev + 30, f));
  const hop = bump(f, Ev - 4, Ev + 6) + bump(f, Ev + 20, Ev + 28) * 0.6;
  const m = pasMarche(f, MOUCHOIR_PAS, MOUCHOIR_LONGUEUR, 0.06 + 0.06 * hop, 0.14, dx);
  p.pos = [dx, 0.06 * hop, 0];
  p.hanche = 0.59 + 0.018 * Math.abs(Math.cos((Math.PI * f) / MOUCHOIR_PAS));
  pieds(p, m.g, m.d);
  p.s = 1 - 0.045 * m.appui + 0.05 * hop;
  const penche = Math.sign(ecart) * (bump(f, Ev - 8, Ev + 4) - bump(f, Ev + 20, Ev + 30));
  p.torse = [13 + 2 * Math.cos(2 * m.ph), 4 * Math.sin(m.ph), -8 * penche];
  p.sT = 0.97;
  p.bras[i] = brasSur(p, i, teteA(p, [0, -0.13, 0.43]), [c, -0.6, -0.3]);
  p.bras[j] = mixBras(brasFK([-20 * Math.sin(m.ph), 0, -c * 10], -60), brasFK([-30, 0, -c * 55], -30), hop);
  const flaque = bump(f, Ev - 16, Ev + 26);
  couVers(p, (o.tourne ?? 0) + Math.sign(ecart) * 18 * flaque * (1 - hop), 8 + 18 * flaque, 3 * Math.sin(m.ph));
  visage(p, flaque > 0.5 ? 'agace' : 'plisse', 'aucune');
  p.regard = flaque > 0.4 ? [Math.sign(ecart), -1] : [Math.round(noise(seed + 'rg', f / 30) * 1.3), 0];
  p.chapeau = { dy: 0.012 * hop, rx: 2 * Math.sin(2 * m.ph), rz: 0 };
  const mm = mainDe(p, i);
  const objets: ObjetChicago[] = [{ type: 'mouchoir', p: add(teteA(p, [-c * 0.02, -0.15, 0.36]), [0, 0, 0.02]), r: [p.torse[0] + p.cou[0] - 10, p.torse[1] + p.cou[1], 0] }];
  if (o.effets !== false) p.particules = poussierePas(f, MOUCHOIR_PAS, MOUCHOIR_LONGUEUR, MOUCHOIR_VITESSE, seed, ['#5a6a3a', '#6e7a44', '#4a5630'], dx);
  return fini(p, { mouchoir: { p: mm, r: [0, 0, 0] } }, { objets, basques: 8 * Math.sin(2 * m.ph) + 10 * hop });
}
/** balaie : il balaie devant lui en sifflotant (aller-retour toutes les BALAI_PERIODE images), coups d'œil à la caméra. Main du haut côté `cote` (−1 = sa droite). */
export const BALAI_PERIODE = 28;
export const BALAI = { course: 0.34, devant: 0.62, haut: 1.22 };
function poseBalai(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const ph = (2 * Math.PI * f) / BALAI_PERIODE;
  const w = noise(seed + 'poids', f / 55);
  p.pos = [0.02 * Math.sin(ph) + 0.01 * w, 0, 0];
  p.hanche = 0.6 - 0.012 * Math.abs(Math.cos(ph));
  pieds(p, [0.22, 0, 0.02], [-0.2, 0, -0.1]);
  const H: V3 = [BALAI.course * Math.sin(ph), 0, BALAI.devant + 0.04 * Math.cos(ph)];
  const Top: V3 = [c * 0.1 + 0.06 * Math.sin(ph), BALAI.haut, 0.08];
  const u = sub(Top, H);
  const n = Math.hypot(u[0], u[1], u[2]);
  const ud: V3 = [u[0] / n, u[1] / n, u[2] / n];
  p.bras[i] = brasSur(p, i, add(H, mul(ud, 1.02)), [c, -0.3, -0.6]);
  p.bras[j] = brasSur(p, j, add(H, mul(ud, 0.66)), [-c, -0.5, -0.4]);
  p.torse = [12 + 3 * Math.abs(Math.cos(ph)), -16 * Math.sin(ph), 2 * Math.sin(ph)];
  p.s = 1 - 0.02 * Math.abs(Math.cos(ph));
  p.sT = 1 + 0.01 * p.respire;
  const cam = noise(seed + 'cam', f / 45) > 0.2;
  couVers(p, cam ? (o.tourne ?? 25) : -8 * Math.sin(ph), cam ? -2 : 18, 4 * Math.sin(ph * 0.5));
  visage(p, cam ? 'content' : 'neutre', Math.floor(f / 10) % 3 ? 'O' : 'coin');
  if (!cam && f % 50 > 30) p.paupiere = 1;
  p.regard = cam ? [0, 0] : [0, -1];
  const rotB = rotVers(ud);
  const objets: ObjetChicago[] = [{ type: 'balai', p: H, r: rotB }];
  if (o.effets !== false) {
    const parts: Particule[] = [];
    const k = Math.floor((f - BALAI_PERIODE / 4) / (BALAI_PERIODE / 2));
    for (let q = k - 1; q <= k; q++) {
      const t = Math.round(BALAI_PERIODE / 4 + q * (BALAI_PERIODE / 2));
      const sx = q % 2 === 0 ? 1 : -1;
      parts.push(...gerbe(f, t - 3, `${seed}bp${q}`, { n: 6, o: [sx * BALAI.course, 0.04, BALAI.devant], etal: [0.08, 0.01, 0.06], vh: [0.3, 0.7], vy: [0.15, 0.45], dir: sx > 0 ? [60, 120] : [240, 300], g: 2, taille: [0.03, 0.06], couleurs: ['#b8a888', '#a89878', '#c9b998'], vie: 16 }));
    }
    p.particules = parts;
  }
  return fini(p, { balai: { p: H, r: rotB } }, { objets, basques: 6 * Math.sin(ph) });
}

// ——— Planteur ———
/** Planter la pancarte dans la BOUE (geste 'plantePancarte' de humain/pont.ts) : `cible` à donner, sur le côté `cote`. */
export const PLANTE_BOUE_CIBLE = (cote: 1 | -1 = -1): V3 => [cote * 0.55, 0, 0.55];

// ——— Inscription ———
export const ACTIONS_CHICAGO: ActionChicago[] = ['pousseBarre', 'glisseVerin', 'porteRondin', 'siffle', 'assisThe', 'sortPerron', 'gratteTete', 'descendMarche', 'mange', 'leveVerre', 'coucou', 'marcheMouchoir', 'balaie'];
const POSES: Record<ActionChicago, (f: number, s: string, o: Opts) => Pose> = {
  pousseBarre: poseBarre,
  glisseVerin: poseGlisseV,
  porteRondin: poseRondin,
  siffle: poseSiffle,
  assisThe: poseThe,
  sortPerron: poseSort,
  gratteTete: poseGratte,
  descendMarche: poseDescend,
  mange: poseMange,
  leveVerre: poseVerre,
  coucou: poseCoucou,
  marcheMouchoir: poseMouchoir,
  balaie: poseBalai,
};
/** Avance (le long de +Z) des gestes qui se déplacent. */
export function avanceChicago(action: ActionChicago, f: number, o: OptionsAction = {}): number {
  switch (action) {
    case 'porteRondin':
      return RONDIN_VITESSE * f;
    case 'sortPerron':
      return PERRON_VITESSE * Math.min(f, o.cles?.arret ?? PERRON_CLES.arret);
    case 'marcheMouchoir':
      return MOUCHOIR_VITESSE * f;
    default:
      return 0;
  }
}
enregistreActions(ACTIONS_CHICAGO, {
  pose: (action, f, graine, o) => POSES[action as ActionChicago](f, graine, o),
  avance: (action, f, o) => avanceChicago(action as ActionChicago, f, o),
});
