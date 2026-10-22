import * as THREE from 'three';
import { E, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, Particule, Pose } from './poses';
import { echelleTorse, enregistreActions, _atelier } from './ouvrier';
import type { ActionChaloupe, OptsInternes, OptionsAction } from './ouvrier';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain, Paupiere } from './textures';
import type { ExtraChaloupe, ObjetChaloupe, PoseChaloupe } from './chaloupeTenue';

// Gestes de la vidéo 11 « la chaloupe du William Brown » (1841) et du tribunal (1842), inscrits auprès de
// humain/ouvrier.ts : ils se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain, mainsHumain) avec
// n'importe quelle tenue. Fonctions PURES de l'image locale f. Repère : il regarde +Z, +X = sa main GAUCHE.
//
// Option `posture` : 'assis' (pivot = DESSUS DU BANC sous le bassin ; les pieds sont BANC.y plus bas), 'accroupi'
// (assis au fond, genoux remontés ; pivot = le plancher), 'debout' (pivot = le plancher sous les pieds).
// Les gestes « debout » joués avec posture 'assis' commencent assis sur le banc et se lèvent (`cles.monte`, `cles.debout`) :
// les pieds se posent alors au plancher, LEVE_PIEDS devant le pivot.
// Option `roulis` : amplitude (degrés) du balancement commun qui compense le roulis de la chaloupe (défaut 4 ; 0 = immobile).
// Le décalage d'un temps entre voisins passe par `retard` (FouleChaloupe le règle tout seul).

const { vie, gerbe, sm, clamp, lerp, rad, r01 } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, couVers, pointTeteS, brasVers, jambeVers } = _atelier;
type Opts = OptsInternes;
type Posture = 'assis' | 'accroupi' | 'debout';

// ——— Constantes ———
/** Banc de la chaloupe : hauteur du dessus au-dessus du plancher ; avancée des pieds devant le pivot (assis). */
export const BANC = { y: 0.45, pieds: 0.17 };
/** Assis : où se posent les pieds quand il se lève (repère du pivot = dessus du banc). */
export const LEVE_PIEDS: V3 = [0, -BANC.y, 0.2];
/** Roulis commun : période (images) et amplitude par défaut (degrés). */
export const ROULIS = { periode: 126, amplitude: 4 };
/** Balancement commun (−1…1) à l'image f : la chaloupe penche, les corps compensent. */
export const roulisChaloupe = (f: number, periode = ROULIS.periode) => Math.sin((2 * Math.PI * f) / periode);
export const ECOPE_PERIODE = 32;
export const RAME_PERIODE = 48;
/** rame : phase (0 = attaque, avirons dans l'eau ; 0,45 = dégagé ; retour jusqu'à 1) pour synchroniser les avirons du canot. */
export const phaseRame = (f: number, periode = RAME_PERIODE) => (((f % periode) + periode) % periode) / periode;
export const SE_LEVE_CLES = { monte: 8, debout: 24 };
/** basculeBord : le plat-bord DERRIÈRE lui (repère du pivot = dessus du banc) : y du dessus, z de l'arête. Option `cible` = [0, y, z]. */
export const BASCULE = { bordY: 0.55, bordZ: -0.3 };
export const BASCULE_CLES = { pousse: 20, sorti: 44 };
export const MAIN_EPAULE_CLES = { tend: 4, pose: 12, pousse: 22, lache: 32 };
export const LEVE_DEUX_CLES = { monte: 6, debout: 22, main: 26, regarde: 34 };
/** leveDeux : écart par défaut entre les deux sœurs (option `cible` = [écart, 0, 0]). */
export const LEVE_DEUX_ECART = 0.62;
export const AGITE_CLES = { monte: 4, debout: 20, retire: 24, agite: 30 };
export const MARTEAU_J_CLES = { leve: 6, frappe: 16, fin: 34 };
/** marteauJuge : point frappé par défaut (repère du pivot = dessus du siège), pour cote = −1. */
export const MARTEAU_J_CIBLE: V3 = [-0.22, 0.32, 0.5];
/** designe : point visé par défaut (repère de l'action). */
export const DESIGNE_CIBLE: V3 = [0.5, 1.5, 2.5];
/** serreEnfant : l'enfant (tenue 'enfant', taille ENFANT_TAILLE, action 'blotti') s'assoit au plancher, ENFANT.z devant le pivot de sa mère. */
export const ENFANT = { z: 0.44, taille: 0.6 };
export const ENFANT_TAILLE = ENFANT.taille;

// ——— Couleurs ———
const SOUFFLE = ['#f4f8ff', '#e6eef8', '#dbe6f2'];
const EAU = ['#d8eef8', '#a8cde0', '#ffffff', '#88b4cc'];
const POUSSIERE = ['#c9b08a', '#b89e78', '#d8c29c'];

// ——— Géométrie (mêmes outils que humain/hoover.ts) ———
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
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
/** Point du buste (repère du buste) dans le repère de l'action. */
function busteA(p: Pose, local: V3): V3 {
  _v.set(local[0], local[1], local[2]).applyMatrix4(matPose(p).multiply(matTorse(p)));
  return [_v.x, _v.y, _v.z];
}
/** Bras guidé vers une cible dans le repère de l'ACTION. */
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose => brasVers(p, cote, versPose(p, cible), pole, doigt);
const teteA = (p: Pose, local: V3): V3 => horsPose(p, pointTeteS(p, local));
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
function mixBras(a: BrasPose, b: BrasPose, t: number): BrasPose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  _qa.set(...a.q);
  _qb.set(...b.q);
  _qa.slerp(_qb, t);
  return { q: [_qa.x, _qa.y, _qa.z, _qa.w], coude: lerp(a.coude, b.coude, t), doigt: t < 0.5 ? a.doigt : b.doigt };
}
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rotY = (v: V3, deg: number): V3 => {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
const BOUCHE_TETE: V3 = [0, -0.2, G.tete / 2 + 0.005];
/** Milieu réel des deux mains (après la cinématique : là où elles sont vraiment). */
const milieuMains = (p: Pose): V3 => mix3(mainDe(p, 0), mainDe(p, 1), 0.5);
function fini(p: Pose, extra: ExtraChaloupe = {}, reperes: Record<string, V3> = {}): Pose {
  p.reperes = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), bouche: teteA(p, BOUCHE_TETE), ...reperes };
  (p as PoseChaloupe).chal = extra;
  return p;
}
/** Buée de respiration dans le froid : une bouffée toutes les `periode` images (phase tirée de la graine). */
function buee(p: Pose, f: number, seed: string, periode = 66, n = 5): Particule[] {
  const off = Math.floor(r01(seed, 0, 33) * periode);
  const k = Math.floor((f + off) / periode);
  const out: Particule[] = [];
  for (let j = Math.max(0, k - 1); j <= k; j++)
    out.push(...gerbe(f, j * periode - off, `${seed}bu${j}`, { n, o: teteA(p, [0, -0.2, 0.38]), etal: [0.03, 0.02, 0.02], vh: [0.15, 0.35], vy: [0.02, 0.15], dir: [-25, 25], g: -0.25, frein: 2.2, taille: [0.035, 0.065], couleurs: SOUFFLE, vie: 22 }));
  return out;
}
/** Frisson : enveloppe 0…1 de petites bouffées de tremblement, de temps en temps (tirées de la graine). */
function frisson(f: number, seed: string): number {
  const P = 84;
  const k = Math.floor(f / P);
  let e = 0;
  for (let j = Math.max(0, k - 1); j <= k; j++) {
    if (r01(seed, j, 31) < 0.5) continue;
    const t0 = j * P + Math.floor(r01(seed, j, 32) * 50);
    e = Math.max(e, f > t0 && f < t0 + 18 ? Math.sin((Math.PI * (f - t0)) / 18) : 0);
  }
  return e;
}
/** Expression de fond d'un passager : froid, résignation, inquiétude ou peur selon `humeur` (0…1, défaut 0,35), qui change lentement. */
function exprFond(f: number, seed: string, humeur = 0.35): ExprHumain {
  const v = noise(seed + 'ex', f / 150 + r01(seed, 0, 34) * 10) + humeur * 1.3 - 0.4;
  return v > 0.75 ? 'peur' : v > 0.15 ? 'froid' : v > -0.35 ? 'resigne' : 'inquiet';
}

// ═══════════════ CORPS DE BASE ═══════════════
type Corps = { r: number; r2: number; tr: number; A: number };
/** Pose de base dans la posture voulue, avec roulis compensé, frissons, regards. `style` des bras (assis) : 0 mains sur les cuisses, 1 bras serrés autour de soi, 2 mains jointes entre les genoux. */
function corps(p: Pose, f: number, seed: string, o: Opts, post: Posture, style?: number): Corps {
  const A = o.roulis ?? ROULIS.amplitude;
  const r = roulisChaloupe(f), r2 = roulisChaloupe(f - 9);
  const fr = o.effets === false ? 0 : frisson(f, seed);
  const tr = fr * Math.sin(f * 2.7);
  const st = style ?? Math.floor(r01(seed, 0, 35) * 3);
  p.sT = 0.96 + 0.012 * p.respire;
  if (post === 'debout') {
    p.hanche = 0.58 + 0.004 * p.respire;
    p.pos = [0.01 * A * r * 0.25, 0, 0];
    p.rot = [0, 0, -0.5 * A * r];
    p.jambes = [jambeVers(p, 0, [0.21, 0, 0.04]), jambeVers(p, 1, [-0.21, 0, -0.04])];
    p.torse = [5, 3 * noise(seed + 'ty', f / 70), -0.5 * A * r2 + 2 * tr];
    p.bras = [brasFK([8, 0, 14 + 5 * r], -22), brasFK([8, 0, -14 + 5 * r], -22)];
  } else if (post === 'accroupi') {
    p.hanche = 0.14;
    p.rot = [0, 0, -0.35 * A * r];
    p.jambes = [jambeVers(p, 0, [0.15, 0, 0.36]), jambeVers(p, 1, [-0.15, 0, 0.34])];
    p.torse = [20 + 3 * noise(seed + 'tx', f / 60), 4 * noise(seed + 'ty', f / 70), -0.5 * A * r2 + 2 * tr];
    p.bras = [brasVers(p, 0, [0.12, 0.44, 0.36], [1, -0.3, -0.4]), brasVers(p, 1, [-0.12, 0.44, 0.35], [-1, -0.3, -0.4])];
  } else {
    p.hanche = 0.12;
    p.rot = [0, 0, -0.35 * A * r];
    p.jambes = [jambeVers(p, 0, [0.15, -BANC.y, BANC.pieds]), jambeVers(p, 1, [-0.15, -BANC.y, BANC.pieds - 0.02])];
    p.torse = [10 + 3 * noise(seed + 'tx', f / 60), 4 * noise(seed + 'ty', f / 70), -0.55 * A * r2 + 2 * tr];
    const fr2 = 0.02 * Math.sin(f * 0.9);
    if (st === 1) {
      p.bras = [brasVers(p, 0, [-0.2, 0.55 + fr2, 0.2], [1, -0.6, 0.2]), brasVers(p, 1, [0.2, 0.52 - fr2, 0.24], [-1, -0.6, 0.2])];
      p.torse[0] += 6;
    } else if (st === 2) {
      p.bras = [brasVers(p, 0, [0.035, 0.1, 0.3], [1, -0.4, -0.3]), brasVers(p, 1, [-0.035, 0.1, 0.3], [-1, -0.4, -0.3])];
    } else {
      p.bras = [brasVers(p, 0, [0.17, 0.16, 0.24], [1, 0, -1]), brasVers(p, 1, [-0.17, 0.16, 0.23], [-1, 0, -1])];
    }
  }
  // regard vivant : la tête suit le regard (vie), reste à peu près droite malgré le roulis (suivi décalé)
  const lac = (o.tourne ?? 0) + 18 * p.regard[0] + 6 * noise(seed + 'cy', f / 50);
  couVers(p, lac, 4 - 6 * p.regard[1] + 2 * Math.abs(tr), 0.45 * A * r2 + 2 * tr);
  p.chapeau = { dy: 0.004 * Math.abs(tr), rx: 0, rz: 1.5 * tr };
  return { r, r2, tr, A };
}
/** Particules de vie (buée + éventuelles autres), coupées par `effets={false}`. */
const vieParts = (p: Pose, f: number, seed: string, o: Opts, periode = 66): Particule[] => (o.effets === false ? [] : buee(p, f, seed, periode));

/** Lever : avec posture 'assis', il quitte le banc (pieds au plancher LEVE_PIEDS devant le pivot) ; sinon déjà debout. Renvoie le sol sous ses pieds et l'avancement (0 assis … 1 debout). */
function seLever(p: Pose, f: number, seed: string, o: Opts, defauts: { monte: number; debout: number }): { sol: V3; t: number; c: Corps } {
  const post = (o.posture ?? 'assis') as Posture;
  if (post !== 'assis') {
    const c = corps(p, f, seed, o, 'debout');
    return { sol: [0, 0, 0], t: 1, c };
  }
  const Mo = cle(o, defauts, 'monte'), De = cle(o, defauts, 'debout');
  const t = sm(Mo, De, f);
  const c = corps(p, f, seed, o, t < 0.5 ? 'assis' : 'debout', 0);
  const sol = LEVE_PIEDS;
  if (t >= 1) {
    p.pos = add(p.pos, sol);
    p.jambes = [jambeVers(p, 0, [0.2, 0, 0.04]), jambeVers(p, 1, [-0.2, 0, -0.04])];
  } else {
    // pousse sur les cuisses, se penche, déplie les jambes ; les pieds restent plantés
    const pousse = Math.sin(Math.PI * t);
    const hipY = lerp(0.12, sol[1] + 0.58, t) + 0.06 * pousse;
    p.pos = [0, 0, sol[2] * E.inOut(t)];
    p.hanche = hipY;
    p.torse = [lerp(10, 5, t) + 32 * pousse, 0, p.torse[2]];
    const pz = p.pos[2];
    p.jambes = [jambeVers(p, 0, [0.17, sol[1], sol[2] - pz + 0.02]), jambeVers(p, 1, [-0.17, sol[1], sol[2] - pz - 0.02])];
    const genou = (sx: number): V3 => [sx * 0.16, lerp(0.16, 0.25, t), lerp(0.24, 0.3, t)];
    p.bras = [brasSur(p, 0, genou(1), [1, 0, -1]), brasSur(p, 1, genou(-1), [-1, 0, -1])];
  }
  // debout dans une chaloupe qui roule : instable, il cherche l'équilibre (bras écartés, genoux souples)
  const inst = sm(De - 2, De + 6, f) * (1 - 0.6 * sm(De + 20, De + 60, f));
  if (t > 0.5) {
    p.rot = [p.rot[0], p.rot[1], p.rot[2] + inst * 5 * Math.sin((f - De) / 6)];
    p.hanche -= 0.025 * inst;
  }
  return { sol, t, c };
}

// ═══════════════ GESTES ═══════════════

// ——— Assis qui suit le roulis ———
/** assisRoulis : assis (ou accroupi, ou debout selon `posture`), compense le roulis, regarde autour, cligne, frissonne, buée. `humeur` (0…1) : du froid à la peur. */
function poseAssis(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  corps(p, f, seed, o, (o.posture ?? 'assis') as Posture);
  visage(p, exprFond(f, seed, o.humeur));
  p.particules = vieParts(p, f, seed, o);
  return fini(p);
}

// ——— Grelotter assis ———
/** grelotteAssis : bras serrés qui frottent, tremblement continu, dents qui claquent, buée rapprochée. */
function poseGrelotte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const post = (o.posture ?? 'assis') as Posture;
  corps(p, f, seed, o, post, 1);
  const tr = Math.sin(f * 2.6) * (0.7 + 0.3 * noise(seed + 'tr', f / 20));
  p.pos = add(p.pos, [0.01 * tr, 0, 0]);
  p.torse = [p.torse[0] + 8, p.torse[1], p.torse[2] + 2.5 * tr];
  p.sT = 0.92;
  if (post === 'assis') {
    const fr = 0.04 * Math.sin(f * 0.9);
    p.bras = [brasVers(p, 0, [-0.22, 0.56 + fr, 0.2], [1, -0.6, 0.2]), brasVers(p, 1, [0.22, 0.52 - fr, 0.24], [-1, -0.6, 0.2])];
  }
  couVers(p, (o.tourne ?? 0) + 6 * noise(seed + 'cy', f / 35), 14, 3 * tr);
  visage(p, 'froid', Math.floor(f / 2) % 2 ? 'dents' : 'serre');
  p.regard = [Math.round(noise(seed + 'rx', f / 28) * 1.3), 0];
  p.chapeau = { dy: 0.006 * Math.abs(tr), rx: 0, rz: 2 * tr };
  p.particules = vieParts(p, f, seed, o, 30);
  return fini(p);
}

// ——— Écoper ———
type CleEcope = { u: number; tangage: number; lacet: number; main: V3 };
/** Cycle d'écope (repère du pivot = dessus du banc) pour le côté c du plat-bord. */
const cyclesEcope = (c: number): CleEcope[] => [
  { u: 0, tangage: 18, lacet: 0, main: [0, 0.05, 0.42] },
  { u: 0.34, tangage: 44, lacet: 0, main: [0, -0.3, 0.44] },
  { u: 0.42, tangage: 40, lacet: 0, main: [0, -0.26, 0.42] },
  { u: 0.68, tangage: 6, lacet: c * 38, main: [c * 0.44, 0.62, 0.22] },
  { u: 0.76, tangage: 2, lacet: c * 46, main: [c * 0.62, 0.74, 0.12] },
  { u: 1, tangage: 18, lacet: 0, main: [0, 0.05, 0.42] },
];
function interpEcope(u: number, c: number): CleEcope {
  const K = cyclesEcope(c);
  let i = 0;
  while (i < K.length - 2 && u > K[i + 1].u) i++;
  const a = K[i], b = K[i + 1];
  const t = E.inOut(clamp((u - a.u) / (b.u - a.u), 0, 1));
  return { u, tangage: lerp(a.tangage, b.tangage, t), lacet: lerp(a.lacet, b.lacet, t), main: mix3(a.main, b.main, t) };
}
/** Images (locales) où l'eau quitte les mains : u = 0,74 de chaque cycle. */
export const ecopeLance = (k: number, periode = ECOPE_PERIODE) => Math.round((k + 0.74) * periode);
function poseEcope(f: number, seed: string, o: Opts, chapeau: boolean): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  corps(p, f, seed, o, 'assis');
  const c = o.cote ?? 1;
  const P = o.periode ?? ECOPE_PERIODE;
  const k = Math.floor(f / P);
  const u = (f - k * P) / P;
  const e = interpEcope(u, c);
  p.torse = [e.tangage, e.lacet * 0.55, p.torse[2] * 0.4];
  const m = e.main;
  if (chapeau) {
    // le chapeau tenu à deux mains comme un bol, ouverture en haut ; il le renverse au lancer
    p.bras = [brasSur(p, 0, add(m, [0.13, 0.03, 0]), [1, -0.4, -0.4]), brasSur(p, 1, add(m, [-0.13, 0.03, 0]), [-1, -0.4, -0.4])];
    p.chapeau = { ...p.chapeau, cache: true };
  } else {
    p.bras = [brasSur(p, 0, add(m, [0.06, 0, 0]), [1, -0.5, -0.5]), brasSur(p, 1, add(m, [-0.06, 0, 0]), [-1, -0.5, -0.5])];
  }
  couVers(p, e.lacet * 0.6 + (o.tourne ?? 0) * 0.3, 10 + (u < 0.45 ? 22 : 0), 0);
  p.regard = [0, u < 0.45 ? -1 : 0];
  const effort = u > 0.42 && u < 0.78;
  visage(p, effort ? 'effort' : o.humeur !== undefined && o.humeur < 0.3 ? 'froid' : 'peur');
  const objets: ObjetChaloupe[] = [];
  if (chapeau) {
    const ren = sm(0.7, 0.78, u) * (1 - sm(0.86, 1, u));
    objets.push({ type: 'coiffe', p: add(milieuMains(p), [0, -0.06, 0]), r: [180, e.lacet * 0.6, -c * 110 * ren] });
  }
  const parts: Particule[] = [];
  if (o.effets !== false) {
    for (let j = Math.max(0, k - 1); j <= k; j++) {
      const t0 = Math.round((j + 0.74) * P);
      const ej = interpEcope(0.74, c);
      parts.push(...gerbe(f, t0, `${seed}ec${j}`, { n: chapeau ? 14 : 9, o: add(ej.main, [c * 0.05, 0.02, 0]), etal: [0.06, 0.03, 0.06], vh: [0.6, 1.3], vy: [0.6, 1.4], dir: c > 0 ? [60, 120] : [240, 300], g: 9, taille: [0.03, 0.065], couleurs: EAU, vie: 18 }));
      // gouttes qui tombent des mains en remontant
      parts.push(...gerbe(f, Math.round((j + 0.45) * P), `${seed}eg${j}`, { n: 4, o: interpEcope(0.5, c).main, etal: [0.05, 0.02, 0.04], vh: [0, 0.1], vy: [-0.2, 0], g: 8, taille: [0.025, 0.04], couleurs: EAU, vie: 10 }));
    }
    parts.push(...buee(p, f, seed, 40));
  }
  p.particules = parts;
  return fini(p, { objets }, { eau: add(interpEcope(0.74, c).main, [0, 0.02, 0]) });
}

// ——— Ramer ———
type CleRame = { u: number; tangage: number; main: V3 };
const RAME: CleRame[] = [
  { u: 0, tangage: 30, main: [0, 0.18, 0.64] },
  { u: 0.45, tangage: -16, main: [0, 0.38, 0.16] },
  { u: 0.55, tangage: -12, main: [0, 0.26, 0.2] },
  { u: 1, tangage: 30, main: [0, 0.18, 0.64] },
];
/** rame : assis, les deux mains sur la poignée de l'aviron (côté `cote`), il tire en se renversant, revient penché. Repère `manche` (milieu des mains). */
function poseRame(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  corps(p, f, seed, o, 'assis', 0);
  const c = o.cote ?? 1;
  const u = phaseRame(f, o.periode ?? RAME_PERIODE);
  let i = 0;
  while (i < RAME.length - 2 && u > RAME[i + 1].u) i++;
  const a = RAME[i], b = RAME[i + 1];
  const t = E.inOut(clamp((u - a.u) / (b.u - a.u), 0, 1));
  const m = add(mix3(a.main, b.main, t), [c * 0.08, 0, 0]);
  p.jambes = [jambeVers(p, 0, [0.16, -BANC.y, 0.3]), jambeVers(p, 1, [-0.16, -BANC.y, 0.28])];
  p.torse = [lerp(a.tangage, b.tangage, t), c * 4, p.torse[2] * 0.3];
  p.bras = [brasSur(p, 0, add(m, [0.12, 0, 0]), [1, -0.6, -0.3]), brasSur(p, 1, add(m, [-0.12, 0, 0]), [-1, -0.6, -0.3])];
  couVers(p, (o.tourne ?? 0) + 8 * noise(seed + 'ry', f / 60), -4, 0);
  visage(p, u < 0.45 ? 'effort' : 'resigne');
  p.particules = vieParts(p, f, seed, o, 48);
  return fini(p, {}, { manche: milieuMains(p) });
}

// ——— Lanterne levée ———
/** leveLanterne : la lanterne au bout du bras `cote` (défaut +1, sa gauche) levé au-dessus de la tête ; `balaye` (degrés, défaut 0) : il la promène lentement sur les visages (période 150) ; l'autre bras écarté pour l'équilibre. Repère `lanterne` (anneau de la lanterne, sous le poing). Posture défaut 'debout'. */
export const LANTERNE_BALAYE_PERIODE = 150;
function poseLanterne(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const post = (o.posture ?? 'debout') as Posture;
  corps(p, f, seed, o, post, 0);
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const bal = (o.balaye ?? 0) * Math.sin((2 * Math.PI * f) / LANTERNE_BALAYE_PERIODE);
  const yH = post === 'debout' ? 1.62 : 1.12;
  const main = add(rotY([c * 0.2, yH, 0.3], bal), [0.01 * Math.sin(f / 9), 0.012 * Math.sin(f / 7), 0]);
  p.torse = [p.torse[0] - 4, bal * 0.5, p.torse[2] - c * 4];
  p.bras[i] = brasSur(p, i, main, [c, 0.2, -0.6]);
  const autre: V3 = post === 'debout' ? [-c * 0.5, 1.05, 0.08] : [-c * 0.2, 0.16, 0.24];
  p.bras[j] = brasSur(p, j, autre, [-c, -0.3, -0.5]);
  couVers(p, bal * 0.9 + (o.tourne ?? 0), -6, 0);
  p.regard = [0, 0];
  visage(p, 'determine');
  p.particules = vieParts(p, f, seed, o);
  return fini(p, {}, { lanterne: add(mainDe(p, i), [0, -0.06, 0]) });
}

// ——— Se lever, instable ———
/** seLeve : assis sur le banc (pivot = dessus du banc), il pousse sur ses cuisses et se lève (pieds au plancher, LEVE_PIEDS), puis cherche l'équilibre bras écartés. */
function poseSeLeve(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  seLever(p, f, seed, { ...o, posture: 'assis' }, SE_LEVE_CLES);
  visage(p, 'peur');
  p.particules = vieParts(p, f, seed, o);
  return fini(p);
}

// ——— Main sur l'épaule (Holmes) ———
/**
 * mainEpaule : debout (pivot = le plancher), il tend le bras `cote` (défaut −1, sa droite), pose la main sur l'épaule
 * `cible` (repère de l'action ; voir placeMainEpaule), pousse d'un geste ferme sans brutalité, lâche, baisse les yeux.
 */
function poseMainEpaule(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  corps(p, f, seed, o, 'debout');
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Te = cle(o, MAIN_EPAULE_CLES, 'tend'), Po = cle(o, MAIN_EPAULE_CLES, 'pose'), Pu = cle(o, MAIN_EPAULE_CLES, 'pousse'), La = cle(o, MAIN_EPAULE_CLES, 'lache');
  const cible = o.cible ?? ([c * 0.1, 1.15, 0.6] as V3);
  const tend = sm(Te, Po, f) * (1 - sm(La, La + 10, f));
  const pousse = sm(Pu - 2, Pu + 5, f) * (1 - sm(La - 4, La + 4, f));
  const lean = 9 * tend + 7 * pousse;
  p.torse = [p.torse[0] + lean, c * 8 * tend, p.torse[2]];
  p.pos = add(p.pos, [0, 0, 0.06 * pousse]);
  const d = Math.hypot(cible[0], cible[2]) || 1;
  const main = add(cible, [(cible[0] / d) * 0.14 * pousse, -0.04 * pousse, (cible[2] / d) * 0.14 * pousse]);
  const repos = brasFK([6, 0, c * -8], -15);
  p.bras[i] = mixBras(repos, brasSur(p, i, main, [c, -0.4, -0.6]), tend);
  p.bras[j] = brasFK([8, 0, -c * 16], -24);
  // regard sur l'épaule visée, mâchoire serrée ; après : yeux baissés
  const baisse = sm(La, La + 12, f);
  couVers(p, c * 10 * tend + (o.tourne ?? 0), 8 + 14 * baisse, 0);
  p.regard = [0, baisse > 0.5 ? -1 : 0];
  visage(p, 'determine');
  if (f > Pu && f < Pu + 6) p.paupiere = 1 as Paupiere;
  p.particules = vieParts(p, f, seed, o, 50);
  return fini(p, {}, { main: main });
}

// ——— Basculer par-dessus le plat-bord ———
/**
 * basculeBord : assis dos au plat-bord (pivot = dessus du banc ; plat-bord derrière lui, `cible` = [0, BASCULE.bordY,
 * BASCULE.bordZ]). Il lève les yeux vers celui qui est debout (peur, puis résignation), les mains à demi levées, sans
 * se débattre ; à `pousse` il bascule en arrière autour de l'arête du plat-bord, yeux fermés, sans cri, et sort par le
 * bas ; à `sorti` il n'est plus dessiné (rendu très bas). Aucune violence, aucun personnage dans l'eau.
 */
function poseBascule(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Pu = cle(o, BASCULE_CLES, 'pousse'), So = cle(o, BASCULE_CLES, 'sorti');
  corps(p, f, seed, o, 'assis', 0);
  const by = o.cible?.[1] ?? BASCULE.bordY, bz = o.cible?.[2] ?? BASCULE.bordZ;
  const avant = 1 - sm(Pu - 10, Pu - 2, f);
  // mains qui se lèvent à demi, paumes ouvertes (aucune prise, aucun coup)
  const leve = sm(Pu - 14, Pu - 4, f);
  for (const k of [0, 1] as const) {
    const sx = k === 0 ? 1 : -1;
    p.bras[k] = mixBras(p.bras[k], brasVers(p, k, [sx * 0.24, 0.62, 0.3], [sx, -0.6, -0.3]), leve);
  }
  if (f >= Pu) {
    const u = clamp((f - Pu) / 16, 0, 1);
    const a = -150 * E.in(u);
    const th = rad(a), cs = Math.cos(th), sn = Math.sin(th);
    const chute = sm(Pu + 10, So, f);
    p.rot = [a, 0, p.rot[2]];
    p.pos = [0, by - (by * cs - bz * sn) - 2.6 * chute * chute, bz - (by * sn + bz * cs) - 0.5 * chute];
    p.jambes = [jambeVers(p, 0, [0.15, -0.36, 0.26]), jambeVers(p, 1, [-0.15, -0.36, 0.24])];
    for (const k of [0, 1] as const) {
      const sx = k === 0 ? 1 : -1;
      p.bras[k] = brasVers(p, k, [sx * 0.32, 0.95, 0.3], [sx, -0.3, -0.6]);
    }
    p.torse = [-6, 0, 0];
  }
  if (f >= So) p.pos = [0, -60, 0];
  couVers(p, (o.tourne ?? 0) * avant, -16 * avant + 6, 0);
  p.regard = [0, avant > 0.5 ? 1 : 0];
  if (f < Pu - 8) visage(p, 'peur');
  else visage(p, 'resigne', f < Pu ? 'triste' : 'serre');
  if (f >= Pu) p.paupiere = 2 as Paupiere;
  p.particules = f < Pu ? vieParts(p, f, seed, o, 40) : [];
  return fini(p, {}, { epauleG: busteA(p, [0.27, 0.58, 0.02]), epauleD: busteA(p, [-0.27, 0.58, 0.02]) });
}

// ——— Supplier ———
/** supplie : assis, penché, mains jointes sous le menton qui tremblent, yeux levés vers celui qui est debout (`tourne`), larmes, il parle. */
function poseSupplie(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  corps(p, f, seed, o, (o.posture ?? 'assis') as Posture, 0);
  const hY = (o.posture ?? 'assis') === 'assis' ? 0.5 : (o.posture === 'accroupi' ? 0.52 : 1.02);
  const bob = 0.03 * Math.sin(f * 0.45) + 0.008 * Math.sin(f * 2.3);
  p.torse = [p.torse[0] + 8, p.torse[1], p.torse[2] * 0.5];
  p.bras = [brasSur(p, 0, [0.04, hY + bob, 0.4], [1, -1, 0]), brasSur(p, 1, [-0.04, hY + bob, 0.4], [-1, -1, 0])];
  couVers(p, (o.tourne ?? 0), -20 + 3 * Math.sin(f * 0.45), 4 * Math.sin(f / 23));
  p.regard = [0, 1];
  const v = noise(seed + 'pa', f / 3);
  visage(p, 'supplie', v > 0.2 ? 'ouvert' : v > -0.3 ? 'ondule' : 'triste');
  p.particules = vieParts(p, f, seed, o, 34);
  return fini(p, {}, { mains: milieuMains(p) });
}

// ——— Se lever à deux, main dans la main ———
/** leveDeux : (posture défaut 'assis') elle se lève, prend la main de sa voisine du côté `cote` (+1 = à sa gauche), se tourne vers elle, puis regarde droit, digne et résignée. Écart entre les deux : `cible[0]` (défaut LEVE_DEUX_ECART). Repère `mainJointe`. */
function poseLeveDeux(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const { sol, t } = seLever(p, f, seed, o, LEVE_DEUX_CLES);
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const ecart = o.cible?.[0] ?? LEVE_DEUX_ECART;
  const Ma = cle(o, LEVE_DEUX_CLES, 'main'), Re = cle(o, LEVE_DEUX_CLES, 'regarde');
  const main = sm(Ma - 6, Ma, f) * (t >= 1 ? 1 : 0);
  const jointe: V3 = add(sol, [c * ecart / 2, 0.86, 0.14]);
  if (t >= 1) {
    p.bras[i] = mixBras(p.bras[i], brasSur(p, i, jointe, [c, -1, -0.2]), main);
    p.bras[j] = mixBras(p.bras[j], brasSur(p, j, add(sol, [-c * 0.06, 1.12, 0.22]), [-c, -0.8, -0.2]), sm(Ma, Ma + 8, f));
  }
  const vers = sm(Ma - 4, Ma + 4, f) * (1 - sm(Re, Re + 10, f));
  couVers(p, c * 40 * vers + (o.tourne ?? 0) * sm(Re, Re + 10, f), 2 - 6 * sm(Re, Re + 10, f), 0);
  p.regard = [c * vers > 0.5 ? c : 0, 0];
  visage(p, f < Re ? 'peur' : 'resigne', f < Re ? 'ondule' : 'neutre');
  p.particules = vieParts(p, f, seed, o, 56);
  return fini(p, {}, { mainJointe: jointe });
}

// ——— Détourner les yeux / se cacher le visage ———
/** detourne : assis ; `humeur` < 0,5 (défaut 0,3) : il détourne la tête et les yeux du côté opposé à `cote` (l'événement est du côté `cote`) ; ≥ 0,5 : il se cache le visage dans les mains, épaules qui tremblent. `cles.tourne` = début (défaut 0). */
function poseDetourne(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const { tr } = corps(p, f, seed, o, (o.posture ?? 'assis') as Posture, 0);
  const c = o.cote ?? 1;
  const To = cle(o, { tourne: 0 }, 'tourne');
  const t = sm(To, To + 7, f);
  const h = o.humeur ?? 0.3;
  if (h >= 0.5) {
    const sec = Math.sin(f * 1.9) * 0.6;
    p.torse = [p.torse[0] + 22 * t, p.torse[1], p.torse[2] + 2 * sec * t];
    couVers(p, 0, 4 + 22 * t, 0);
    for (const k of [0, 1] as const) {
      const sx = k === 0 ? 1 : -1;
      p.bras[k] = mixBras(p.bras[k], brasSur(p, k, teteA(p, [sx * 0.12, -0.02 + 0.01 * sec, 0.38]), [sx, -0.8, -0.2]), t);
    }
    visage(p, 'honte');
    if (t > 0.5) p.paupiere = 2 as Paupiere;
  } else {
    p.torse = [p.torse[0] + 4 * t, p.torse[1] - c * 14 * t, p.torse[2]];
    couVers(p, -c * 62 * t + (o.tourne ?? 0) * (1 - t), 14 * t, 2 * tr);
    p.regard = [t > 0.5 ? -c : 0, t > 0.5 ? -1 : 0];
    visage(p, t > 0.5 ? 'honte' : 'peur');
    if (t > 0.5 && noise(seed + 'yf', f / 25) > 0.3) p.paupiere = 2 as Paupiere;
  }
  p.particules = vieParts(p, f, seed, o, 44);
  return fini(p);
}

// ——— Serrer un enfant ———
/** serreEnfant : assise, penchée, les bras autour de l'enfant assis au plancher devant elle (placeEnfant), la joue au-dessus de sa tête ; elle le berce un peu. */
function poseSerreEnfant(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  corps(p, f, seed, o, 'assis', 0);
  const berce = Math.sin(f / 14);
  p.jambes = [jambeVers(p, 0, [0.3, -BANC.y, BANC.pieds]), jambeVers(p, 1, [-0.3, -BANC.y, BANC.pieds])];
  p.torse = [34 + 2 * berce, 3 * berce, p.torse[2] * 0.5];
  for (const k of [0, 1] as const) {
    const sx = k === 0 ? 1 : -1;
    p.bras[k] = brasSur(p, k, [-sx * 0.05, 0.14 + 0.01 * berce, ENFANT.z - 0.02], [sx, 0.1, 0.5]);
  }
  couVers(p, (o.tourne ?? 0) + 10 * Math.sin(f / 40), 26, 4 * berce);
  p.regard = [Math.round(noise(seed + 'rx', f / 50)), -1];
  visage(p, (o.humeur ?? 0.35) > 0.6 ? 'peur' : 'resigne', 'triste');
  p.particules = vieParts(p, f, seed, o);
  return fini(p);
}
/** blotti : l'enfant assis au plancher (pivot = le plancher), genoux remontés, adossé à sa mère, les mains sur son bras ; il lève les yeux vers elle de temps en temps. */
function poseBlotti(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  corps(p, f, seed, o, 'accroupi');
  p.torse = [4 + 2 * Math.sin(f / 14), 0, p.torse[2] * 0.5];
  p.bras = [brasVers(p, 0, [0.06, 0.46, 0.22], [1, -0.4, -0.4]), brasVers(p, 1, [-0.06, 0.46, 0.22], [-1, -0.4, -0.4])];
  const leve = noise(seed + 'lv', f / 45) > 0.35;
  couVers(p, (o.tourne ?? 0) + 14 * p.regard[0], leve ? -18 : 4, 0);
  if (leve) p.regard = [p.regard[0], 1];
  visage(p, (o.humeur ?? 0.35) > 0.6 ? 'peur' : 'inquiet', 'boude');
  p.particules = vieParts(p, f, seed, o, 50);
  return fini(p);
}

// ——— Agiter son chapeau ———
/** agiteChapeau : (posture défaut 'assis') il se lève, retire son chapeau (main `cote`, défaut +1) et l'agite au-dessus de sa tête, l'autre main en porte-voix ; il crie de joie. Chapeau dessiné. */
function poseAgite(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const { sol, t } = seLever(p, f, seed, o, AGITE_CLES);
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Re = cle(o, AGITE_CLES, 'retire'), Ag = cle(o, AGITE_CLES, 'agite');
  const objets: ObjetChaloupe[] = [];
  if (t >= 1) {
    const vague = Math.sin((2 * Math.PI * (f - Ag)) / 14);
    const enHaut = sm(Ag - 4, Ag + 2, f);
    const tete = teteA(p, [c * 0.12, 0.36, 0.05]);
    const haut = add(sol, [c * (0.3 + 0.14 * vague), 1.62 + 0.04 * Math.abs(vague), 0.12]);
    const main = mix3(tete, haut, enHaut);
    const retire = sm(Re - 6, Re, f);
    p.bras[i] = brasSur(p, i, retire < 1 ? mix3(add(sol, [c * 0.4, 1.05, 0.1]), tete, retire) : main, [c, -0.2, -0.6]);
    if (f >= Re) {
      p.chapeau = { ...p.chapeau, cache: true };
      objets.push({ type: 'coiffe', p: add(mainDe(p, i), [0, 0.05, 0]), r: [0, 0, c * 30 * vague * enHaut] });
    }
    const porteVoix = sm(Ag, Ag + 6, f);
    p.bras[j] = mixBras(p.bras[j], brasSur(p, j, teteA(p, [-c * 0.1, -0.18, 0.4]), [-c, -0.8, 0]), porteVoix);
    p.torse = [p.torse[0] - 6 * enHaut, c * 6 * enHaut, p.torse[2]];
    p.pos = add(p.pos, [0, 0.02 * Math.abs(vague) * enHaut, 0]);
    couVers(p, (o.tourne ?? 0) - c * 10, -14 * enHaut, 0);
    p.regard = [0, 1];
    const v = noise(seed + 'cr', f / 4);
    visage(p, 'joie', enHaut > 0.5 ? (v > 0 ? 'cri' : 'ouvert') : 'O');
  } else {
    visage(p, 'surpris');
    couVers(p, (o.tourne ?? 0), -10, 0);
  }
  p.particules = vieParts(p, f, seed, o, 40);
  return fini(p, { objets });
}

// ——— Marteau du juge ———
/** marteauJuge : assis (pivot = dessus du siège), il lève le marteau (main `cote`, défaut −1) et frappe `cible` (défaut MARTEAU_J_CIBLE, le pupitre) à `frappe` : rebond, petite poussière. Marteau dessiné ; repère `coup`. */
function poseMarteau(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  corps(p, f, seed, { ...o, roulis: 0 }, 'assis', 0);
  p.rot = [0, 0, 0];
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Le = cle(o, MARTEAU_J_CLES, 'leve'), Fr = cle(o, MARTEAU_J_CLES, 'frappe'), Fi = cle(o, MARTEAU_J_CLES, 'fin');
  const cb: V3 = o.cible ?? [c * Math.abs(MARTEAU_J_CIBLE[0]), MARTEAU_J_CIBLE[1], MARTEAU_J_CIBLE[2]];
  const haut: V3 = [c * 0.26, 0.98, 0.26];
  const bas: V3 = add(cb, [0, 0.03, -0.27]);
  const repos: V3 = [c * 0.22, 0.34, 0.32];
  const monte = sm(Le, Fr - 4, f);
  const tombe = clamp((f - (Fr - 3)) / 3, 0, 1);
  const rebond = Math.sin(Math.min(1, Math.max(0, (f - Fr) / 6)) * Math.PI) * (f > Fr ? 1 : 0);
  const fin = sm(Fi - 6, Fi, f);
  let main = mix3(repos, haut, monte);
  if (f >= Fr - 3) main = mix3(haut, bas, E.in(tombe));
  if (f > Fr) main = add(bas, [0, 0.05 * rebond, 0]);
  main = mix3(main, repos, fin);
  const angle = lerp(lerp(70, 10, monte), 92, f >= Fr - 3 ? E.in(tombe) : 0) * (1 - fin) + 70 * fin;
  p.torse = [p.torse[0] + 4 * (f >= Fr - 3 && f < Fr + 6 ? 1 : 0), c * 6 * monte, 0];
  p.bras[i] = brasSur(p, i, main, [c, -0.3, -0.7]);
  p.bras[j] = brasSur(p, j, [-c * 0.2, 0.34, 0.34], [-c, 0, -1]);
  couVers(p, (o.tourne ?? 0), 8 + 6 * (f >= Fr ? 1 - fin : 0), 0);
  p.regard = [0, f >= Fr - 3 && f < Fi ? -1 : 0];
  visage(p, 'determine');
  const objets: ObjetChaloupe[] = [{ type: 'marteau', p: mainDe(p, i), r: [angle, 0, 0] }];
  const coup = add(cb, [0, 0.04, 0]);
  p.particules = o.effets === false ? [] : gerbe(f, Fr, seed + 'mj', { n: 7, o: coup, etal: [0.06, 0, 0.04], vh: [0.15, 0.4], vy: [0.2, 0.5], g: 2, frein: 3, taille: [0.02, 0.04], couleurs: POUSSIERE, vie: 16 });
  return fini(p, { objets }, { coup });
}

// ——— Désigner du doigt ———
/** designe : (posture défaut 'debout') le bras `cote` (défaut +1) tendu vers `cible` (repère de l'action, défaut DESIGNE_CIBLE), index pointé, petits coups d'accusation ; il parle. `cles.leve` (défaut 4). */
function poseDesigne(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const post = (o.posture ?? 'debout') as Posture;
  corps(p, f, seed, o, post, 0);
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const Le = cle(o, { leve: 4 }, 'leve');
  const cible = o.cible ?? ([c * DESIGNE_CIBLE[0], DESIGNE_CIBLE[1], DESIGNE_CIBLE[2]] as V3);
  const leve = sm(Le, Le + 6, f);
  const ep = busteA(p, [c * G.epaule[0], G.epaule[1], 0]);
  const d = [cible[0] - ep[0], cible[1] - ep[1], cible[2] - ep[2]];
  const n = Math.hypot(d[0], d[1], d[2]) || 1;
  const jab = 0.04 * Math.max(0, Math.sin(f * 0.7));
  const main: V3 = [ep[0] + (d[0] / n) * (0.48 + jab), ep[1] + (d[1] / n) * (0.48 + jab), ep[2] + (d[2] / n) * (0.48 + jab)];
  const lac = (Math.atan2(cible[0], cible[2]) * 180) / Math.PI;
  p.torse = [p.torse[0], lac * 0.3 * leve, p.torse[2]];
  p.bras[i] = mixBras(p.bras[i], brasSur(p, i, main, [c, -0.5, -0.3], true), leve);
  couVers(p, lac * 0.8 * leve + (o.tourne ?? 0) * (1 - leve), -4, 0);
  p.regard = [0, 0];
  const v = noise(seed + 'ac', f / 3.5);
  visage(p, 'agace', leve > 0.5 ? (v > 0 ? 'ouvert' : 'grimace') : 'grimace');
  p.particules = vieParts(p, f, seed, o);
  return fini(p, {}, { doigt: mainDe(p, i) });
}

// ——— Tête basse, le bonnet entre les mains (accusé) ———
/** teteBasse : assis, voûté, tête basse, il tourne son bonnet (dessiné, retiré de sa tête) entre ses mains ; `cles.leve` (facultatif) : il relève la tête vers `tourne`. */
function poseTeteBasse(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  corps(p, f, seed, { ...o, roulis: o.roulis ?? 0 }, 'assis', 0);
  const Le = o.cles?.leve;
  const leve = Le !== undefined ? sm(Le, Le + 10, f) : 0;
  p.torse = [lerp(26, 12, leve), 0, p.torse[2]];
  const m: V3 = [0, 0.1 + 0.08 * leve, 0.32];
  const tourne = 14 * Math.sin(f / 22);
  p.bras = [brasSur(p, 0, add(m, [0.11, 0.01 * Math.sin(f / 11), 0]), [1, -0.3, -0.5]), brasSur(p, 1, add(m, [-0.11, -0.01 * Math.sin(f / 11), 0]), [-1, -0.3, -0.5])];
  p.chapeau = { ...p.chapeau, cache: true };
  couVers(p, (o.tourne ?? 0) * leve, lerp(32, 2, leve), 0);
  p.regard = [0, leve > 0.5 ? 0 : -1];
  visage(p, leve > 0.5 ? 'determine' : 'resigne');
  p.particules = vieParts(p, f, seed, o, 70);
  return fini(p, { objets: [{ type: 'coiffe', p: add(milieuMains(p), [0, -0.08, 0.04]), r: [-75, tourne, 0] }] });
}

// ——— Inscription ———
export const ACTIONS_CHALOUPE: ActionChaloupe[] = [
  'assisRoulis', 'grelotteAssis', 'ecopeMains', 'ecopeChapeau', 'rame', 'leveLanterne', 'seLeve', 'mainEpaule', 'basculeBord',
  'supplie', 'leveDeux', 'detourne', 'serreEnfant', 'blotti', 'agiteChapeau', 'marteauJuge', 'designe', 'teteBasse',
];
const POSES: Record<ActionChaloupe, (f: number, s: string, o: Opts) => Pose> = {
  assisRoulis: poseAssis,
  grelotteAssis: poseGrelotte,
  ecopeMains: (f, s, o) => poseEcope(f, s, o, false),
  ecopeChapeau: (f, s, o) => poseEcope(f, s, o, true),
  rame: poseRame,
  leveLanterne: poseLanterne,
  seLeve: poseSeLeve,
  mainEpaule: poseMainEpaule,
  basculeBord: poseBascule,
  supplie: poseSupplie,
  leveDeux: poseLeveDeux,
  detourne: poseDetourne,
  serreEnfant: poseSerreEnfant,
  blotti: poseBlotti,
  agiteChapeau: poseAgite,
  marteauJuge: poseMarteau,
  designe: poseDesigne,
  teteBasse: poseTeteBasse,
};
/** Aucun geste de la vidéo 11 n'avance (seLeve, leveDeux, agiteChapeau finissent debout à LEVE_PIEDS : le repère suit). */
export function avanceChaloupe(_action: ActionChaloupe, _f: number, _o: OptionsAction = {}): number {
  return 0;
}
enregistreActions(ACTIONS_CHALOUPE, {
  pose: (action, f, graine, o) => POSES[action as ActionChaloupe](f, graine, o as Opts),
  avance: (action, f, o) => avanceChaloupe(action as ActionChaloupe, f, o),
});

// ——— Placements à deux ———
type Place2 = { at: V3; yaw: number };
const versLocal = (de: Place2, w: V3): V3 => rotY([w[0] - de.at[0], w[1] - de.at[1], w[2] - de.at[2]], -de.yaw);
/**
 * Holmes et la personne qu'il pousse : `victime` assise (pivot = dessus du banc, yaw en degrés), dos au plat-bord.
 * Renvoie la place de celui qui pousse (debout au plancher, face à elle, à `distance` devant) et la `cible` (épaule de la
 * victime, repère de celui qui pousse) à donner à mainEpaule. `cote` = main de celui qui pousse (défaut −1).
 */
export function placeMainEpaule(victime: Place2, o: { cote?: 1 | -1; cote2?: 1 | -1 } = {}): { at: V3; yaw: number; cible: V3 } {
  const c = o.cote ?? -1;
  // il se tient DEBOUT à côté d'elle, en avant (côté `cote2` de la victime, +1 = sa gauche), tourné vers son épaule :
  // de face, deux grosses têtes se toucheraient
  const s = o.cote2 ?? 1;
  const yawL = s > 0 ? -125 : 125;
  const ep: V3 = [s * 0.27, 0.12 + 0.56, 0.02];
  const pied = add([ep[0], -BANC.y, ep[2]], rotY([-c * 0.3, 0, -0.5], yawL));
  const at = add(victime.at, rotY(pied, victime.yaw));
  const yaw = victime.yaw + yawL;
  const epaule = add(victime.at, rotY(ep, victime.yaw));
  return { at, yaw, cible: versLocal({ at, yaw }, epaule) };
}
/** Deux sœurs côte à côte (leveDeux) : places et côtés, autour de `centre` (yaw en degrés). */
export function placeDeux(centre: V3, yaw: number, ecart = LEVE_DEUX_ECART): [Place2 & { cote: 1 | -1 }, Place2 & { cote: 1 | -1 }] {
  return [
    { at: add(centre, rotY([-ecart / 2, 0, 0], yaw)), yaw, cote: 1 },
    { at: add(centre, rotY([ecart / 2, 0, 0], yaw)), yaw, cote: -1 },
  ];
}
/** L'enfant serré par sa mère assise (`mere` : pivot = dessus du banc) : pivot au plancher devant elle, même orientation. */
export function placeEnfant(mere: Place2): Place2 {
  return { at: add(mere.at, rotY([0, -BANC.y, ENFANT.z], mere.yaw)), yaw: mere.yaw };
}
