import * as THREE from 'three';
import { bump, E, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, Particule, Pose } from './poses';
import { echelleTorse, enregistreActions, instantsDe, _atelier } from './ouvrier';
import type { ActionHoover, OptsInternes, OptionsAction } from './ouvrier';
import type { PosePont, Prise } from './pont';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import { MARTEAU, PLAN_ING, SELLE } from './hooverTenue';
import type { ExtraHoover, ObjetHoover, PoseHoover } from './hooverTenue';

// Gestes de la vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » (barrage Hoover, 1931), inscrits auprès de
// humain/ouvrier.ts : ils se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain, priseHumain,
// mainsHumain) avec n'importe quelle tenue. Fonctions PURES de l'image locale f. Repère : il regarde +Z, +X = sa main GAUCHE.
//
// DEBOUT (pivot = ses pieds) : 'epongeFront', 'sauteBottes', 'pietine', 'joueGlace', 'grelotte', 'pouceLeve', 'montrePlan'
// DANS LE BÉTON (pivot = la SURFACE du béton frais) : 'dansBeton' (enfoncé de `enfoncement`, hausse les épaules, enjambe le coffrage)
// SUSPENDUS (pivot = l'ANNEAU où s'accroche la corde, au-dessus de sa tête) : 'suspenduCorde', 'marteauPiqueur', 'allumeMeche'

const { vie, gerbe, sm, clamp, lerp, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, couVers, pointTeteS, debout, brasVers, jambeVers, pieds } = _atelier;
type Opts = OptsInternes & { enfoncement?: number };
const deg = (r: number) => (r * 180) / Math.PI;

const SUEUR = ['#bfe3ff', '#9fd3ff', '#e6f4ff'];
const SOUFFLE = ['#ffffff', '#eef2f6', '#dfe6ee'];
const BETON = ['#5f5c57', '#55524d', '#6a6761', '#4c4a46'];
const VAPEUR = ['#f2f0ea', '#e6e3dc', '#ffffff'];
const ROCHE = ['#6b4a36', '#5a3d2c', '#7a5a42', '#8a6a4e'];
const POUSSIERE = ['#b89878', '#a88a6a', '#c9ab8a'];
const FROID = ['#e8f6ff', '#d6eeff', '#ffffff'];

// ——— Géométrie (mêmes outils que humain/chicago.ts) ———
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
/** Bras guidé vers une cible donnée dans le repère de l'ACTION. */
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

function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
const BOUCHE_TETE: V3 = [0, -0.2, G.tete / 2 + 0.005];
/** Dernière mise au point : repères (mains, bouche, accessoires), prises lues par priseHumain, objets dessinés. */
function fini(p: Pose, prises: Record<string, Prise> = {}, extra: ExtraHoover = {}, reperes: Record<string, V3> = {}): Pose {
  const rep: Record<string, V3> = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), bouche: teteA(p, BOUCHE_TETE), ...reperes };
  for (const k of Object.keys(prises)) rep[k] = prises[k].p;
  p.reperes = rep;
  (p as PosePont).pont = { prises };
  (p as PoseHoover).hoo = extra;
  return p;
}
/** Gouttes de sueur qui perlent au front et tombent, toutes les `periode` images (côté alterné). */
function sueurs(p: Pose, f: number, seed: string, periode = 11, n = 2): Particule[] {
  const out: Particule[] = [];
  const k = Math.floor(f / periode);
  for (let j = Math.max(0, k - 1); j <= k; j++) {
    const c = j % 2 ? 1 : -1;
    out.push(...gerbe(f, j * periode, `${seed}su${j}`, { n, o: teteA(p, [c * 0.26, 0.12, 0.3]), etal: [0.04, 0.03, 0], vh: [0.1, 0.3], vy: [0.2, 0.5], dir: [c * 50, c * 120], g: 6, taille: [0.035, 0.05], couleurs: SUEUR, vie: 14 }));
  }
  return out;
}
/** Souffle (buée ou soupir) devant la bouche. */
const souffle = (p: Pose, f: number, t0: number, seed: string, couleurs = SOUFFLE, n = 6): Particule[] =>
  gerbe(f, t0, seed + 'sf', { n, o: teteA(p, [0, -0.2, 0.38]), etal: [0.03, 0.02, 0.02], vh: [0.2, 0.4], vy: [-0.05, 0.12], dir: [-25, 25], g: -0.2, frein: 2.5, taille: [0.03, 0.06], couleurs, vie: 18 });

// ═══════════════ DEBOUT ═══════════════

// ——— S'éponger le front ———
/** epongeFront : regarde = il plisse les yeux vers le soleil ; souleve = il soulève le casque ; essuie = l'avant-bras passe sur le front ; secoue = il secoue la sueur de sa main ; remet = il remet le casque et souffle. Main qui essuie : `cote` (−1 = sa droite). */
export const EPONGE_CLES = { regarde: 2, souleve: 12, essuie: 20, secoue: 38, remet: 50 };
export const EPONGE_DUREE = 66;
function poseEponge(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Rg = cle(o, EPONGE_CLES, 'regarde'), So = cle(o, EPONGE_CLES, 'souleve'), Es = cle(o, EPONGE_CLES, 'essuie'), Se = cle(o, EPONGE_CLES, 'secoue'), Re = cle(o, EPONGE_CLES, 'remet');
  debout(p, f, seed);
  const leve = sm(So - 4, So + 2, f) * (1 - sm(Re - 2, Re + 4, f));
  const ess = sm(Es - 3, Es + 1, f) * (1 - sm(Se - 3, Se, f));
  const u = clamp((f - Es) / Math.max(1, Se - 3 - Es), 0, 1);
  const sec = bump(f, Se - 1, Se + 9);
  const las = 1 - sm(Re + 4, Re + 14, f) * 0.5;
  // accablé de chaleur : voûté, il se tasse puis s'étire en soufflant
  p.hanche = 0.6 - 0.015 * las + 0.004 * p.respire;
  p.s = 1 - 0.03 * bump(f, Re, Re + 8) + 0.025 * bump(f, Re + 8, Re + 16) + wobble(f, Se, 0.02, 3, 6);
  p.torse = [10 * las - 8 * ess + 3 * Math.sin(f / 12), 6 * c * sec, -4 * c * sec];
  p.sT = 1 - 0.03 * las + 0.03 * bump(f, Re + 4, Re + 18);
  // main j : soulève le casque par le bord ; main i : l'avant-bras balaie le front, puis secoue
  p.chapeau = { dy: 0.11 * leve, rx: -16 * leve, rz: c * 6 * leve };
  const brasJ = brasSur(p, j, teteA(p, [-c * 0.36, 0.38 + 0.1 * leve, 0.12]), [-c, -0.3, -0.4]);
  p.bras[j] = mixBras(brasFK([0, 0, -c * 8], -12), brasJ, sm(So - 6, So, f) * (1 - sm(Re + 2, Re + 8, f)));
  const front = teteA(p, [c * 0.3 - c * 0.62 * E.inOut(u), 0.16, 0.42]);
  const brasI = brasSur(p, i, front, [c, -0.8, 0.2]);
  const brasSec = brasFK([-20 + 30 * Math.sin((f - Se) * 1.4), 0, c * 40], -30 - 40 * Math.abs(Math.sin((f - Se) * 1.4)));
  p.bras[i] = mixBras(mixBras(brasFK([0, 0, c * 8], -12), brasI, ess), brasSec, sec);
  couVers(p, (o.tourne ?? 0) * sm(Re + 6, Re + 14, f) + 4 * noise(seed + 'cy', f / 30), -18 * sm(Rg, Rg + 6, f) * (1 - sm(So, So + 8, f)) - 10 * ess + 6 * las * sm(Re, Re + 10, f), c * 5 * ess);
  if (f < So) visage(p, 'plisse', 'moue');
  else if (f < Se) visage(p, 'aie', u > 0.5 ? 'O' : 'serre');
  else if (f < Re + 4) visage(p, 'agace', 'grimace');
  else visage(p, 'essouffle', 'halete');
  if (ess > 0.5) p.paupiere = 2;
  p.regard = f < So ? [0, 1] : [0, 0];
  if (o.effets !== false) {
    p.particules = [
      ...sueurs(p, f, seed, 9),
      ...gerbe(f, Se + 1, seed + 'sec', { n: 8, o: mainDe(p, i), etal: [0.04, 0.04, 0.04], vh: [0.4, 0.9], vy: [0.2, 0.7], dir: c > 0 ? [40, 140] : [220, 320], g: 7, taille: [0.03, 0.05], couleurs: SUEUR, vie: 14 }),
      ...souffle(p, f, Re + 6, seed),
    ];
  }
  return fini(p);
}

// ——— Sauter d'une botte sur l'autre (sol brûlant) ———
/** sauteBottes : un saut toutes les SAUTE_PERIODE images, d'un pied sur l'autre, en boucle (fumée sous la semelle, sueur). */
export const SAUTE_PERIODE = 14;
function poseSaute(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const P = o.periode ?? SAUTE_PERIODE;
  const k = Math.floor(f / P), t = (f - k * P) / P;
  const s = k % 2 ? 1 : -1; // pied d'appui : +1 = gauche
  const vol = t < 0.42 ? Math.sin((Math.PI * t) / 0.42) : 0;
  const pose = bump(t * P, 0.42 * P, 0.42 * P + 4);
  const w = noise(seed + 'dx', f / 40);
  p.pos = [s * 0.04 + 0.03 * w, 0.13 * vol, 0];
  p.hanche = 0.6 - 0.07 * pose + 0.03 * vol;
  p.s = 1 - 0.14 * pose + 0.1 * vol;
  p.sT = 1 - 0.05 * pose + 0.04 * vol;
  p.torse = [6 + 6 * pose, 8 * s * Math.sin(Math.PI * t), -s * 7];
  // pied d'appui posé (sauf en l'air), l'autre remonté genou haut
  const appui: V3 = [s * 0.15, 0.13 * vol * 0.4, 0.02];
  const leve: V3 = [-s * 0.14, 0.34 - 0.12 * vol, 0.12];
  const g = s > 0 ? appui : leve, d = s > 0 ? leve : appui;
  pieds(p, [g[0] + p.pos[0], g[1] + (s > 0 ? 0 : p.pos[1]), g[2]], [d[0] + p.pos[0], d[1] + (s > 0 ? p.pos[1] : 0), d[2]], s > 0 ? 0 : 25, s > 0 ? 25 : 0);
  // bras qui battent comme des ailes
  const bat = Math.sin(2 * Math.PI * (f / P)) ;
  p.bras = [brasFK([-10 + 20 * bat, 0, 35 + 30 * vol], -40 - 30 * vol), brasFK([-10 - 20 * bat, 0, -35 - 30 * vol], -40 - 30 * vol)];
  couVers(p, 12 * w + (o.tourne ?? 0), 12 + 10 * pose, s * 6);
  visage(p, 'aie', Math.floor(f / 4) % 3 === 0 ? 'O' : 'serre');
  p.regard = [0, -1];
  if (noise(seed + 'rc', f / 25) > 0.45) {
    visage(p, 'panique', 'O');
    p.regard = [0, 0];
  }
  p.chapeau = { dy: 0.03 * vol + 0.01 * pose, rx: -4 * vol, rz: s * 4 * vol };
  if (o.effets !== false) {
    const parts: Particule[] = [...sueurs(p, f, seed, 8)];
    for (let q = Math.max(0, k - 1); q <= k; q++) {
      const sx = q % 2 ? 1 : -1;
      parts.push(...gerbe(f, q * P + 0.42 * P, `${seed}fu${q}`, { n: 5, o: [sx * 0.15 + p.pos[0], 0.05, 0.05], etal: [0.08, 0.02, 0.08], vh: [0.05, 0.2], vy: [0.4, 0.9], g: -0.5, frein: 1.5, taille: [0.04, 0.08], couleurs: VAPEUR, vie: 16 }));
    }
    p.particules = parts;
  }
  return fini(p);
}

// ——— Piétiner le béton frais ———
/** pietine : il tasse le béton en marchant sur place, genoux hauts ; chaque pied s'enfonce de `enfoncement` (défaut 0,08) dans le béton (pivot = la surface), éclaboussures grises. Un pas toutes les PIETINE_PAS images. */
export const PIETINE_PAS = 10;
function posePietine(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const P = o.periode ?? PIETINE_PAS;
  const enf = o.enfoncement ?? 0.08;
  const ph = (Math.PI * f) / P;
  const k = Math.floor(f / P);
  const pied = (sx: number): V3 => {
    const lv = Math.max(0, Math.sin(ph + (sx > 0 ? 0 : Math.PI)));
    return [sx * 0.16, -enf + (0.32 + enf) * Math.pow(lv, 0.8), 0.08 * lv];
  };
  const choc = bump(((f % P) + P) % P, 0, 4);
  p.pos = [0.02 * Math.sin(ph), -enf * 0.6 - 0.03 * choc, 0.02 * noise(seed + 'z', f / 30)];
  p.hanche = 0.6 - 0.04 * choc;
  p.s = 1 - 0.07 * choc;
  p.torse = [16 + 4 * choc, 8 * Math.sin(ph), 4 * Math.sin(ph)];
  pieds(p, pied(1), pied(-1), 0, 0);
  p.bras = [brasFK([25 * Math.sin(ph), 0, 18], -50), brasFK([-25 * Math.sin(ph), 0, -18], -50)];
  const cam = noise(seed + 'cam', f / 40) > 0.35;
  couVers(p, cam ? (o.tourne ?? 15) : 6 * Math.sin(ph * 0.5), cam ? 0 : 30, 3 * Math.sin(ph));
  visage(p, cam ? 'content' : 'concentre', cam ? 'sourire' : 'serre');
  p.regard = cam ? [0, 0] : [0, -1];
  p.chapeau = { dy: 0.012 * choc, rx: 2 * choc, rz: 0 };
  if (o.effets !== false) {
    const parts: Particule[] = [];
    for (let q = Math.max(0, k - 1); q <= k; q++) {
      const sx = q % 2 ? -1 : 1;
      parts.push(...gerbe(f, q * P, `${seed}bt${q}`, { n: 7, o: [sx * 0.16, 0.02, 0.06], etal: [0.08, 0, 0.08], vh: [0.3, 0.7], vy: [0.4, 0.9], g: 6, taille: [0.035, 0.07], couleurs: BETON, vie: 12, sol: 0 }));
    }
    p.particules = [...parts, ...sueurs(p, f, seed, 15, 1)];
  }
  return fini(p);
}

// ——— La joue contre un pain de glace ———
/** Pain de glace debout devant lui (repère du personnage) : sa face avant à z = face, de largeur `largeur`, le haut au moins à `haut`. */
export const GLACE_JOUE = { face: 0.36, largeur: 0.56, haut: 1.5 };
/** joueGlace : approche = il ouvre les bras, colle = la joue se pose (soupir de bonheur), decolle = il se redresse. Joue posée du côté `cote` (+1 : il tourne la tête vers sa gauche). */
export const GLACE_CLES = { approche: 4, colle: 14, decolle: 1000 };
function poseGlace(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const Ap = cle(o, GLACE_CLES, 'approche'), Co = cle(o, GLACE_CLES, 'colle'), De = cle(o, GLACE_CLES, 'decolle');
  const face = o.cible?.[2] ?? GLACE_JOUE.face;
  const ouvre = sm(Ap, Co - 4, f) * (1 - sm(Co - 3, Co, f));
  const colle = sm(Co - 4, Co, f) * (1 - sm(De, De + 8, f));
  const soupir = bump(f, Co, Co + 26);
  debout(p, f, seed);
  p.pos = [0, 0, 0];
  p.hanche = 0.6 - 0.04 * ouvre + 0.004 * p.respire;
  p.s = 1 - 0.05 * ouvre + 0.04 * bump(f, Co - 2, Co + 6) - 0.03 * bump(f, Co + 6, Co + 12);
  p.torse = [5 * colle - 4 * ouvre, 0, c * 4 * colle];
  p.sT = 1 + 0.05 * soupir + 0.012 * p.respire;
  // les bras s'ouvrent puis enlacent le pain de glace (mains sur ses flancs)
  const W = GLACE_JOUE.largeur / 2 + 0.03;
  // la main du côté de la joue (côté caméra) enlace plus bas, pour ne pas cacher le visage
  const enlace = (sx: number): V3 => [sx * W, (sx === c ? 0.85 : 1.3) + 0.02 * Math.sin(f / 9 + sx), sx === c ? face + 0.04 : face + 0.14];
  const ouvert = (sx: number): V3 => [sx * 0.7, 1.25, 0.25];
  p.bras[0] = mixBras(brasFK([0, 0, 8], -12), brasSur(p, 0, mix3(ouvert(1), enlace(1), sm(Co - 4, Co, f)), [1, -0.3, -0.5]), sm(Ap - 2, Ap + 6, f) * (1 - sm(De, De + 10, f)));
  p.bras[1] = mixBras(brasFK([0, 0, -8], -12), brasSur(p, 1, mix3(ouvert(-1), enlace(-1), sm(Co - 4, Co, f)), [-1, -0.3, -0.5]), sm(Ap - 2, Ap + 6, f) * (1 - sm(De, De + 10, f)));
  couVers(p, c * 82 * colle + (1 - colle) * 6 * noise(seed + 'cy', f / 30), 6 * colle, c * 8 * colle);
  // joue écrasée (côté de la glace), petit tremblement de froid
  const e = p.teteS ?? [1, 1, 1];
  p.teteS = [e[0] * (1 - 0.07 * colle), e[1] * (1 + 0.03 * colle), e[2]];
  if (colle > 0.3) p.rot = [0, 0, c * 1.2 * Math.sin(f * 2.3) * sm(Co + 30, Co + 40, f)];
  if (f < Ap) visage(p, 'essouffle', 'halete');
  else if (f < Co) visage(p, 'emerveille', 'O');
  else if (f < De) {
    visage(p, 'ravi', soupir > 0.3 ? 'O' : 'sourire');
    p.paupiere = 2;
  } else visage(p, 'content');
  p.regard = [0, 0];
  if (o.effets !== false) {
    p.particules = [
      ...(f < Co + 20 ? sueurs(p, f, seed, 10) : []),
      ...souffle(p, f, Co + 2, seed, FROID, 8),
      ...gerbe(f, Co + 30, seed + 'fr', { n: 5, o: teteA(p, [0, 0.1, 0]), etal: [0.15, 0.1, 0.1], vh: [0.05, 0.15], vy: [0.1, 0.3], g: -0.3, frein: 2, taille: [0.03, 0.05], couleurs: FROID, vie: 20 }),
    ];
  }
  return fini(p, {}, {}, { joue: teteA(p, [c * 0.33, -0.08, 0.05]) });
}

// ——— Grelotter ———
/** grelotte : bras serrés sur la poitrine, tremblement rapide, dents qui claquent, genoux qui s'entrechoquent, buée. En boucle. */
function poseGrelotte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const tr = Math.sin(f * 2.6) * (0.7 + 0.3 * noise(seed + 'tr', f / 20));
  debout(p, f, seed);
  p.pos = [0.012 * tr, 0, 0];
  p.hanche = 0.58;
  p.s = 0.97 + 0.01 * Math.sin(f * 3.1);
  p.sT = 0.93;
  p.torse = [12, 2 * tr, 2 * tr];
  pieds(p, [0.1, 0, 0.04], [-0.1, 0, -0.02]);
  p.jambes[0].r[2] -= 3 + 2 * tr;
  p.jambes[1].r[2] += 3 + 2 * tr;
  // bras croisés : chaque main frotte le haut du bras opposé
  const fr = 0.04 * Math.sin(f * 0.9);
  p.bras[0] = brasSur(p, 0, [-0.3, 1.12 + fr, 0.22], [1, -0.6, 0.2]);
  p.bras[1] = brasSur(p, 1, [0.3, 1.08 - fr, 0.26], [-1, -0.6, 0.2]);
  couVers(p, 6 * noise(seed + 'cy', f / 35) + (o.tourne ?? 0), 14, 3 * tr);
  visage(p, 'inquiet', Math.floor(f / 2) % 2 ? 'dents' : 'serre');
  p.regard = [Math.round(noise(seed + 'rx', f / 28) * 1.3), 0];
  p.chapeau = { dy: 0.006 * Math.abs(tr), rx: 0, rz: 2 * tr };
  if (o.effets !== false) {
    const k = Math.floor(f / 22);
    p.particules = [...souffle(p, f, k * 22, seed + k, FROID, 5), ...(k > 0 ? souffle(p, f, (k - 1) * 22, seed + (k - 1), FROID, 5) : [])];
  }
  return fini(p);
}

// ——— Pouce levé ———
/** pouceLeve : arme = petit plongeon d'élan ; leve = le pouce monte (main `cote`, défaut +1), clin d'œil vers la caméra ; fin = il baisse le bras. */
export const POUCE_CLES = { arme: 4, leve: 10, fin: 48 };
function posePouce(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Ar = cle(o, POUCE_CLES, 'arme'), Le = cle(o, POUCE_CLES, 'leve'), Fi = cle(o, POUCE_CLES, 'fin');
  debout(p, f, seed);
  const arme = bump(f, Ar - 2, Le);
  const haut = sm(Le - 2, Le + 3, f) * (1 - sm(Fi, Fi + 8, f));
  p.hanche = 0.6 - 0.05 * arme + 0.004 * p.respire;
  p.s = 1 - 0.08 * arme + 0.08 * bump(f, Le, Le + 6) + wobble(f, Le + 4, 0.03, 3, 6);
  p.torse = [6 * arme - 4 * haut, c * 10 * haut, -c * 4 * haut];
  const pouce: V3 = [c * 0.55, 1.3 + 0.02 * Math.sin(f / 5) * haut, 0.3];
  p.bras[i] = mixBras(brasFK([0, 0, c * 8], -12), brasSur(p, i, pouce, [c, -1, 0.1], true), haut);
  p.bras[j] = mixBras(brasFK([0, 0, -c * 8], -12), brasSur(p, j, [-c * 0.3, 0.86, 0.06], [-c, 0, -0.5]), haut);
  couVers(p, (o.tourne ?? 0) * haut + c * 6 * haut, -4 * haut, -c * 10 * haut);
  if (f < Le) visage(p, 'content');
  else if (f < Fi) visage(p, (f - Le) % 30 < 14 ? 'clin' : 'ravi', 'grandSourire');
  else visage(p, 'content');
  p.regard = [0, 0];
  p.chapeau = { dy: 0.015 * bump(f, Le, Le + 6), rx: -3 * bump(f, Le, Le + 8), rz: 0 };
  if (o.effets !== false) p.particules = gerbe(f, Le + 2, seed + 'et', { n: 6, o: add(pouce, [0, 0.18, 0]), etal: [0.06, 0.06, 0.02], vh: [0.3, 0.6], vy: [0.2, 0.6], g: 1, frein: 3, taille: [0.03, 0.05], couleurs: ['#fff3a8', '#ffffff', '#ffd84a'], vie: 12 });
  return fini(p, {}, {}, { pouce: mainDe(p, i) });
}

// ——— L'ingénieur montre son plan ———
/** montrePlan : idee = doigt levé (yeux écarquillés) ; deroule = il déroule le plan devant lui ; montre = il le tend vers la caméra ; tape = deux tapes du doigt dessus. Le plan est DESSINÉ (roulé dans la main `cote`, défaut −1, puis déroulé). */
export const MONTRE_PLAN_CLES = { idee: 6, deroule: 22, montre: 34, tape: 48 };
export const MONTRE_PLAN_DUREE = 72;
function posePlan(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const Id = cle(o, MONTRE_PLAN_CLES, 'idee'), De = cle(o, MONTRE_PLAN_CLES, 'deroule'), Mo = cle(o, MONTRE_PLAN_CLES, 'montre'), Ta = cle(o, MONTRE_PLAN_CLES, 'tape');
  debout(p, f, seed);
  const idee = sm(Id - 2, Id + 3, f) * (1 - sm(De - 6, De - 1, f));
  const ouv = sm(De, De + 10, f);
  const tend = sm(Mo - 2, Mo + 6, f);
  const tape = f >= Ta && f < Ta + 16 ? Math.abs(Math.sin(((f - Ta) * Math.PI) / 8)) : 0;
  p.hanche = 0.6 - 0.04 * bump(f, Id - 4, Id) + 0.004 * p.respire;
  p.s = 1 - 0.06 * bump(f, Id - 4, Id) + 0.07 * bump(f, Id, Id + 6) + wobble(f, Id + 4, 0.025, 3, 6);
  p.torse = [-4 * idee + 6 * tend, 0, 0];
  // centre du plan déroulé devant la poitrine (repère de l'action), face vers +Z
  const centre: V3 = [0, 1.12 + 0.08 * tend, 0.42 + 0.1 * tend];
  const w = 0.08 + (PLAN_ING.largeur - 0.08) * ouv;
  const roule: V3 = [c * 0.3, 0.86, 0.12];
  const prep = sm(De - 8, De, f);
  const bord = (sx: number): V3 => [sx * (w / 2 + 0.02), centre[1] - 0.05, centre[2] - 0.02];
  // main du plan (c) : plan roulé le long du corps, puis bord du plan ; l'autre main : doigt levé, puis l'autre bord, puis tape
  p.bras[i] = mixBras(brasSur(p, i, roule, [c, 0, -0.5]), brasSur(p, i, bord(c), [c, -0.5, -0.3]), prep);
  const doigt = brasSur(p, j, [-c * 0.5, 1.62, 0.3], [-c, -1, 0], true);
  const bordJ = brasSur(p, j, bord(-c), [-c, -0.5, -0.3]);
  const tapeJ = brasSur(p, j, [-c * 0.08, centre[1] + 0.06, centre[2] - 0.04 - 0.08 * tape], [-c, -0.7, -0.2], true);
  p.bras[j] = mixBras(mixBras(mixBras(brasFK([0, 0, -c * 8], -12), doigt, idee), bordJ, prep), tapeJ, sm(Ta - 4, Ta, f) * (1 - sm(Ta + 16, Ta + 22, f)));
  const planP: V3 = f < De - 2 ? add(mainDe(p, i), [0, 0.02, 0]) : mix3(add(mainDe(p, i), [0, 0.02, 0]), centre, prep);
  const planR: V3 = f < De - 2 ? [0, 0, 90] : [0, 0, 0];
  couVers(p, (o.tourne ?? 0) * (1 - ouv * (1 - tend)) + 6 * noise(seed + 'cy', f / 30), 22 * ouv * (1 - tend) + 8 * tape - 6 * idee, 0);
  if (f < Id) visage(p, 'concentre', 'neutre');
  else if (f < De) visage(p, 'idee', 'O');
  else if (f < Mo) visage(p, 'concentre', 'coin');
  else visage(p, f >= Ta ? 'fier' : 'content', f >= Ta ? 'grandSourire' : 'sourire');
  p.regard = ouv > 0.5 && tend < 0.5 ? [0, -1] : [0, 0];
  p.chapeau = { dy: 0.02 * bump(f, Id, Id + 6), rx: -4 * bump(f, Id, Id + 8), rz: 0 };
  const objets: ObjetHoover[] = [{ type: 'plan', p: planP, r: f < De - 2 ? planR : [0, 0, 0], v: f < De - 2 ? 0 : ouv }];
  if (o.effets !== false) p.particules = gerbe(f, Id + 1, seed + 'id', { n: 6, o: teteA(p, [0, 0.45, 0]), etal: [0.1, 0.03, 0.05], vh: [0.3, 0.6], vy: [0.3, 0.6], g: 1, frein: 3, taille: [0.03, 0.05], couleurs: ['#fff3a8', '#ffffff', '#ffd84a'], vie: 12 });
  return fini(p, { plan: { p: planP, r: [0, 0, 0] } }, { objets });
}

// ═══════════════ DANS LE BÉTON ═══════════════
/**
 * Debout dans une couche fraîche : le pivot `at` est à la SURFACE du béton ; il est enfoncé de `enfoncement` (défaut
 * BETON_ENFONCE.poitrine = 0,85 : le béton lui arrive à la poitrine). Ses pieds sont alors à `at.y − enfoncement` : le
 * chapitre pose une couche OPAQUE dont le dessus est à `at.y` et le fond plus bas que ses pieds (une levée de 1,50 m
 * convient pour tout enfoncement ≤ 1,45). Le coffrage est devant lui (+Z) : bord intérieur à `bord`, son dessus à `bordY`.
 * Il finit DEBOUT au-delà du coffrage, à `cible` (défaut [0, bordY, finZ]) : pour enchaîner, déplacer `at` de `cible`.
 */
export const BETON_ENFONCE = { poitrine: 0.85, bord: 0.5, bordY: 0.06, finZ: 0.95 };
/** dansBeton : regarde = il regarde autour (perplexe) ; hausse = haussement d'épaules, paumes au ciel ; sort = mains sur le bord, il se hisse ; enjambe = un genou sur le bord ; debout = il est debout dehors et secoue une jambe. */
export const BETON_CLES = { regarde: 0, hausse: 20, sort: 44, enjambe: 58, debout: 72 };
export const BETON_DUREE = 100;
function poseBeton(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const enf = o.enfoncement ?? BETON_ENFONCE.poitrine;
  const bordZ = BETON_ENFONCE.bord, bordY = o.cible?.[1] ?? BETON_ENFONCE.bordY;
  const fin: V3 = o.cible ?? [0, bordY, BETON_ENFONCE.finZ];
  const Ha = cle(o, BETON_CLES, 'hausse'), So = cle(o, BETON_CLES, 'sort'), En = cle(o, BETON_CLES, 'enjambe'), Db = cle(o, BETON_CLES, 'debout');
  const hausse = sm(Ha, Ha + 5, f) * (1 - sm(Ha + 16, Ha + 22, f));
  const hisse = sm(So, En, f);
  const enj = sm(En - 2, Db - 4, f);
  const sorti = sm(Db - 6, Db + 2, f);
  // trajet du bassin : enfoncé → hissé sur les bras → à genou sur le bord → debout dehors
  const yA = -enf, yB = -enf + Math.min(0.75, enf - 0.1), yC = bordY - 0.3;
  const y = lerp(lerp(lerp(yA, yB, E.out(hisse)), yC, E.inOut(enj)), fin[1], E.out(sorti));
  const z = lerp(lerp(lerp(0, 0.15, hisse), bordZ + 0.05, E.inOut(enj)), fin[2], E.inOut(sorti));
  const arme = bump(f, So - 4, So + 2);
  p.pos = [fin[0] * sorti, y - 0.05 * arme, z];
  p.hanche = 0.6;
  p.s = 1 - 0.06 * arme + 0.05 * bump(f, So + 2, So + 10) + wobble(f, Db, 0.03, 3, 6);
  p.sT = 1 - 0.07 * hausse + 0.012 * p.respire;
  p.torse = [lerp(4, 30, hisse) * (1 - sorti) + 4 * sorti - 4 * hausse, 0, 0];
  // jambes : dans le béton (droites), puis le genou gauche monte sur le bord, puis debout
  const surBord = (sx: number): V3 => [sx * 0.15, bordY, bordZ + 0.12];
  if (sorti > 0.5) pieds(p, [fin[0] + 0.16 + (f > Db + 8 ? 0 : 0), fin[1] + 0.12 * bump(f, Db + 8, Db + 20), fin[2] + 0.02], [fin[0] - 0.16, fin[1], fin[2] - 0.04], f > Db + 8 && f < Db + 20 ? 30 : 0, 0);
  else if (enj > 0) pieds(p, mix3([0.15, y - 0.6, z], surBord(1), sm(En - 2, En + 6, f)), mix3([-0.15, y - 0.62, z - 0.05], surBord(-1), sm(En + 6, Db - 4, f)), 0, 0);
  else pieds(p, [0.15, y - 0.62, z + 0.02], [-0.15, y - 0.62, z - 0.03], 0, 0);
  // bras : posés sur le béton, puis paumes au ciel (haussement), puis mains sur le bord (il se hisse)
  const surface: V3[] = [[0.42, 0.06, 0.2], [-0.42, 0.06, 0.2]];
  const paume = (sx: number): V3 => [sx * 0.6, Math.max(y + 1.1, 0.42), z + 0.24];
  const bord = (sx: number): V3 => [sx * 0.32, bordY + 0.04, bordZ + 0.06];
  for (const k of [0, 1] as const) {
    const sx = k === 0 ? 1 : -1;
    const repos = brasSur(p, k, add(surface[k], [0, 0, 0.02 * Math.sin(f / 13 + k)]), [sx, 0.4, -0.4]);
    const hau = brasSur(p, k, paume(sx), [sx, -1, 0]);
    const bo = brasSur(p, k, bord(sx), [sx, 0.6, -0.4]);
    const deb = brasFK([0, 0, sx * 10], -14);
    p.bras[k] = mixBras(mixBras(mixBras(repos, hau, hausse), bo, sm(So - 6, So, f) * (1 - sorti)), deb, sorti);
  }
  if (sorti > 0.5 && f > Db + 22) {
    // il s'essuie les mains l'une contre l'autre
    const fr = 0.05 * Math.sin(f * 0.9);
    p.bras[0] = brasSur(p, 0, [0.04 + fr + fin[0], fin[1] + 0.95, fin[2] + 0.28], [1, -0.4, -0.3]);
    p.bras[1] = brasSur(p, 1, [-0.04 - fr + fin[0], fin[1] + 0.92, fin[2] + 0.3], [-1, -0.4, -0.3]);
  }
  const look = f < Ha ? 30 * noise(seed + 'lk', f / 14) : 0;
  couVers(p, look + (o.tourne ?? 0) * (hausse + sorti * sm(Db + 4, Db + 12, f)), -6 * hausse + 20 * hisse * (1 - sorti), 12 * hausse);
  if (f < Ha) visage(p, 'perplexe', 'moue');
  else if (f < So) visage(p, 'flegme', 'coin');
  else if (f < Db) visage(p, 'effort', 'serre');
  else visage(p, 'content', 'sourire');
  p.joues = 0.3 * hisse * (1 - sorti);
  p.regard = f < Ha ? [Math.round(noise(seed + 'rx', f / 14) * 1.5), 0] : f < So ? [0, 0] : f < Db ? [0, -1] : [0, 0];
  p.chapeau = { dy: 0.04 * hausse, rx: -5 * hausse, rz: 6 * hausse };
  if (o.effets !== false) {
    const parts: Particule[] = [];
    // gouttes de béton qui retombent des jambes en sortant, et en secouant la jambe
    for (let q = 0; q < 4; q++) parts.push(...gerbe(f, En + q * 5, `${seed}gb${q}`, { n: 3, o: [p.pos[0], p.pos[1] + 0.3, p.pos[2]], etal: [0.15, 0.15, 0.08], vh: [0, 0.1], vy: [-0.1, 0], g: 8, taille: [0.03, 0.05], couleurs: BETON, vie: 10 }));
    parts.push(...gerbe(f, Db + 12, seed + 'sec', { n: 7, o: [fin[0] + 0.16, fin[1] + 0.15, fin[2]], etal: [0.05, 0.05, 0.05], vh: [0.3, 0.6], vy: [0.2, 0.5], g: 7, taille: [0.03, 0.05], couleurs: BETON, vie: 12 }));
    parts.push(...gerbe(f, So + 2, seed + 'cl', { n: 6, o: [0, 0.03, bordZ - 0.1], etal: [0.3, 0, 0.1], vh: [0.2, 0.4], vy: [0.2, 0.5], g: 6, taille: [0.03, 0.06], couleurs: BETON, vie: 12 }));
    p.particules = parts;
  }
  return fini(p, {}, {}, { surface: [0, 0, 0] });
}

// ═══════════════ SUSPENDUS ═══════════════
/**
 * Acrobate assis sur la selle de corde (SelleCorde). Pivot `at` = l'ANNEAU où s'accroche la corde, au repos ; la
 * planche est ACROBATE.planche plus bas ; la paroi (falaise) est un plan vertical à `ACROBATE.mur` devant lui (+Z).
 * Le balancement le déplace : le repère 'anneau' donne où accrocher la corde (`<Corde de={haut} a={anneau} />`).
 */
export const ACROBATE = { planche: -SELLE.anneau, mur: 0.66 };
const HANCHE_S = 0.6;
const Y_HANCHE = ACROBATE.planche + 0.13; // le dessous des cuisses repose sur la planche
/** Balancement après des poussées de pied aux `instants` : z (< 0 = il s'écarte de la paroi) et vitesse. */
function balance(f: number, pousses: number[], amp = 0.85, per = 46): { z: number; v: number } {
  let z = 0, v = 0;
  const w = (2 * Math.PI) / per;
  for (const t0 of pousses) {
    const t = f - t0;
    if (t <= 0) continue;
    const a = amp * Math.exp(-t / 55);
    z += -a * Math.sin(w * t);
    v += -a * w * Math.cos(w * t);
  }
  // contre la paroi, les jambes amortissent
  return { z: z > 0 ? 0.04 * Math.tanh(z / 0.04) : z, v };
}
/** Pose de base d'un suspendu : corps assis, jambes vers la paroi, mains sur les sangles ; renvoie la position du corps. */
function suspendu(p: Pose, f: number, seed: string, bz: number, bx: number, appuiMur = 1) {
  p.hanche = HANCHE_S;
  p.pos = [bx, Y_HANCHE - HANCHE_S, bz];
  p.rot = [-6 * Math.tanh(bz * 2), 0, -8 * Math.tanh(bx * 1.5)];
  p.torse = [-4 + 3 * Math.sin(f / 17), 0, 0];
  p.sT = 1 + 0.012 * p.respire;
  // pieds : contre la paroi quand elle est à portée, sinon jambes qui pendent devant
  const mur = ACROBATE.mur - bz;
  const portee = 0.5;
  const z = Math.min(mur - 0.06, portee);
  const contre = appuiMur * clamp((portee + 0.02 - (mur - 0.06)) / 0.1, 0, 1);
  const balancent = (sx: number) => 0.04 * Math.sin(f / 9 + sx);
  const sol = (sx: number): V3 => [sx * 0.17, lerp(HANCHE_S - 0.42 + balancent(sx), HANCHE_S - 0.22, contre), lerp(0.36, z, contre)];
  p.jambes = [jambeVers(p, 0, sol(1), lerp(20, -75, contre)), jambeVers(p, 1, sol(-1), lerp(20, -75, contre))];
  return { mur, contre };
}
const sangle = (sx: number, h = 0.55): V3 => [sx * (SELLE.largeur / 2 - 0.03), HANCHE_S - 0.13 + h, 0.06];
/** Objets du suspendu : la selle (et son repère 'anneau'). */
function selleDe(p: Pose): { objet: ObjetHoover; anneau: V3 } {
  const pl = horsPose(p, [0, HANCHE_S - 0.13, 0.04]);
  return { objet: { type: 'selle', p: pl, r: p.rot }, anneau: horsPose(p, [0, HANCHE_S - 0.13 + SELLE.anneau, 0.06]) };
}

// ——— Suspendu à la corde ———
/** suspenduCorde : assis sur la selle, mains sur les sangles ; poussées de pied contre la paroi aux `instants` (sinon toutes les `periode` images, défaut SUSP_PERIODE, la première à SUSP_PREMIER) : il s'écarte et revient. Coups d'œil, un regard vers le vide. */
export const SUSP_PERIODE = 80;
export const SUSP_PREMIER = 10;
function poseSuspendu(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const pousses = instantsDe(o.instants, SUSP_PREMIER, o.periode ?? SUSP_PERIODE, f);
  const b = balance(f, pousses, o.cible?.[2] ?? 0.85);
  const derniere = pousses.filter((t) => t <= f + 6).pop() ?? -100;
  const arme = bump(f, derniere - 6, derniere + 1);
  const bx = 0.12 * Math.sin((2 * Math.PI * f) / 95 + 1) + 0.04 * noise(seed + 'bx', f / 30);
  suspendu(p, f, seed, b.z + 0.05 * arme, bx);
  p.s = 1 - 0.06 * arme + 0.05 * bump(f, derniere + 1, derniere + 8);
  p.bras[0] = brasVers(p, 0, sangle(1, 0.6 + 0.03 * Math.sin(f / 11)), [1, -0.4, -0.6]);
  p.bras[1] = brasVers(p, 1, sangle(-1, 0.58), [-1, -0.4, -0.6]);
  const vide = noise(seed + 'vd', f / 50) > 0.4;
  couVers(p, (o.tourne ?? 0) + 25 * noise(seed + 'cy', f / 26), vide ? 38 : -4, 0);
  visage(p, vide ? 'surpris' : arme > 0.3 ? 'effort' : 'content', vide ? 'O' : undefined);
  p.regard = vide ? [0, -1] : [0, 0];
  const s = selleDe(p);
  if (o.effets !== false) {
    p.particules = pousses
      .filter((t) => f >= t && f - t < 16)
      .flatMap((t) => gerbe(f, t, `${seed}pm${t}`, { n: 7, o: [bx, Y_HANCHE - 0.1, ACROBATE.mur - 0.02], etal: [0.2, 0.08, 0], vh: [0.1, 0.3], vy: [0, 0.3], dir: [150, 210], g: 6, taille: [0.03, 0.06], couleurs: POUSSIERE, vie: 16 }));
  }
  return fini(p, { anneau: { p: s.anneau, r: [0, 0, 0] } }, { objets: [s.objet] }, { anneau: s.anneau });
}

// ——— Marteau-piqueur contre la paroi ———
/** marteauPiqueur : suspendu, le marteau tenu à deux mains contre la paroi ; il fore MARTEAU_FORE images sur `periode` (défaut MARTEAU_PERIODE) : vibrations, éclats, poussière ; dans les pauses, il souffle sur le trou et regarde autour. */
export const MARTEAU_PERIODE = 64;
export const MARTEAU_FORE = 44;
/** Recul du corps (z) pendant le forage : la paroi est à ACROBATE.mur, la pointe du fleuret y entre de 0,06. */
const RECUL_MP = -0.22;
function poseMarteau(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const P = o.periode ?? MARTEAU_PERIODE;
  const ph = ((f % P) + P) % P;
  const fore = sm(2, 5, ph) * (1 - sm(MARTEAU_FORE, MARTEAU_FORE + 3, ph));
  const vib = fore * Math.sin(f * 2.9);
  const vib2 = fore * Math.sin(f * 3.7 + 1);
  const bx = 0.05 * Math.sin((2 * Math.PI * f) / 110) ;
  suspendu(p, f, seed, RECUL_MP + 0.012 * vib, bx + 0.01 * vib2, 0);
  p.pos[1] += 0.01 * vib2;
  p.s = 1 + 0.02 * vib;
  p.torse = [10 + 2 * vib, 0, 1.5 * vib2];
  // marteau : pointe dans la paroi à hauteur de ventre, poignées devant la poitrine
  const pointe: V3 = [bx, Y_HANCHE + 0.42, ACROBATE.mur + 0.06];
  const axe: V3 = [0, 0.18, -1];
  const n = Math.hypot(axe[0], axe[1], axe[2]);
  const u: V3 = [axe[0] / n, axe[1] / n, axe[2] / n];
  const poign = add(pointe, [u[0] * MARTEAU.poignees, u[1] * MARTEAU.poignees + 0.01 * vib, u[2] * MARTEAU.poignees]);
  const pitch = deg(Math.atan2(Math.hypot(u[0], u[2]), u[1]));
  const yaw = deg(Math.atan2(u[0], u[2]));
  p.bras[0] = brasSur(p, 0, add(poign, [MARTEAU.largeur / 2 - 0.05, 0.02, 0]), [1, -0.6, -0.3]);
  p.bras[1] = brasSur(p, 1, add(poign, [-(MARTEAU.largeur / 2 - 0.05), 0.02, 0]), [-1, -0.6, -0.3]);
  const pause = 1 - fore;
  couVers(p, pause * ((o.tourne ?? 0) * sm(MARTEAU_FORE + 14, MARTEAU_FORE + 18, ph) + 15 * noise(seed + 'cy', f / 20)), 20 * fore + 3 * vib, 2 * vib2);
  if (fore > 0.5) visage(p, 'effort', Math.floor(f / 2) % 2 ? 'serre' : 'dents');
  else visage(p, ph < MARTEAU_FORE + 12 ? 'gonfle' : 'content', ph < MARTEAU_FORE + 12 ? 'boude' : 'sourire');
  p.joues = fore * (0.2 + 0.15 * Math.abs(vib)) + (ph >= MARTEAU_FORE + 3 && ph < MARTEAU_FORE + 12 ? 0.7 : 0);
  if (fore > 0.5) p.paupiere = 1;
  p.regard = fore > 0.5 ? [0, -1] : [0, 0];
  p.chapeau = { dy: 0.008 * Math.abs(vib), rx: 2 * vib, rz: 2 * vib2 };
  const s = selleDe(p);
  const objets: ObjetHoover[] = [s.objet, { type: 'marteau', p: pointe, r: [pitch, yaw, 0] }];
  // tuyau d'air : de l'arrière du corps du marteau, il pend vers le bas
  const queue = add(pointe, [u[0] * (MARTEAU.corps - 0.02), u[1] * (MARTEAU.corps - 0.02), u[2] * (MARTEAU.corps - 0.02)]);
  objets.push({ type: 'brin', r: [0, 0, 0], p: add(queue, [0, -0.02, -0.12]), q: add(queue, [0.15, -1.6, -0.1]), v: 0.05, couleur: '#2a2a2a' });
  if (o.effets !== false && fore > 0.2) {
    const k = Math.floor(f / 3);
    const parts: Particule[] = [];
    for (let q = k - 4; q <= k; q++) parts.push(...gerbe(f, q * 3, `${seed}ec${q}`, { n: 3, o: [pointe[0], pointe[1], ACROBATE.mur - 0.02], etal: [0.04, 0.04, 0], vh: [0.5, 1.1], vy: [0.2, 0.9], dir: [120, 240], g: 9, taille: [0.03, 0.06], couleurs: ROCHE, vie: 12 }));
    for (let q = Math.floor(f / 6) - 3; q <= Math.floor(f / 6); q++) parts.push(...gerbe(f, q * 6, `${seed}po${q}`, { n: 2, o: [pointe[0], pointe[1] + 0.05, ACROBATE.mur - 0.05], etal: [0.05, 0.05, 0.02], vh: [0.05, 0.2], vy: [0.1, 0.3], dir: [150, 210], g: -0.3, frein: 2, taille: [0.06, 0.12], couleurs: POUSSIERE, vie: 22 }));
    p.particules = parts;
  }
  return fini(p, { anneau: { p: s.anneau, r: [0, 0, 0] }, marteau: { p: pointe, r: [pitch, yaw, 0] } }, { objets }, { anneau: s.anneau, pointe });
}

// ——— Allumer une mèche et s'écarter ———
/**
 * allumeMeche : sort = il prend une allumette (main `cote`, défaut −1) ; gratte = il la frotte sur son casque (flamme) ;
 * allume = il l'approche de la mèche, qui prend et grésille ; pousse = poussée des deux pieds sur le côté (vers −cote) ;
 * loin = il est au bout du balancement, regarde le bâton ; boum = le bâton disparaît (l'Explosion du chapitre prend le
 * relais au repère 'dynamite') : il rentre la tête, puis rit. Bâton planté dans la paroi à DYNAMITE (× cote en x).
 */
export const ALLUME_CLES = { sort: 4, gratte: 12, allume: 22, pousse: 34, loin: 50, boum: 70 };
export const ALLUME_DUREE = 96;
/** Bâton de dynamite (repère du suspendu, pour cote = −1 : à sa droite) : le pied est DANS la paroi, il dépasse vers lui. */
export const DYNAMITE: V3 = [-0.28, Y_HANCHE + 0.62, ACROBATE.mur + 0.1];
/** Écart latéral du balancement après la poussée (vers −cote). */
export const ALLUME_ECART = 1.6;
function poseAllume(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const So = cle(o, ALLUME_CLES, 'sort'), Gr = cle(o, ALLUME_CLES, 'gratte'), Al = cle(o, ALLUME_CLES, 'allume'), Po = cle(o, ALLUME_CLES, 'pousse'), Lo = cle(o, ALLUME_CLES, 'loin'), Bo = cle(o, ALLUME_CLES, 'boum');
  const dyn: V3 = [c * Math.abs(DYNAMITE[0]), DYNAMITE[1], DYNAMITE[2]];
  // balancement latéral : poussée sur le côté, dépassement amorti
  const t = Math.max(0, f - Po);
  const x = -c * ALLUME_ECART * (f < Po ? 0 : 1 - Math.exp(-t / 9) * Math.cos(t / 7.5)) * (1 - 0.15 * sm(Lo + 20, Bo + 30, f));
  const arme = bump(f, Po - 6, Po + 1);
  const z = -0.35 * bump(f, Po, Lo + 10) + 0.05 * arme;
  const bx = x + 0.03 * Math.sin(f / 15);
  suspendu(p, f, seed, z, bx, f < Po + 4 ? 1 : 0.3);
  const boum = bump(f, Bo - 1, Bo + 10);
  p.s = 1 - 0.06 * arme + 0.04 * bump(f, Po, Po + 6) - 0.1 * boum;
  p.rot = [p.rot[0], p.rot[1] + c * 20 * sm(Po, Lo, f), p.rot[2] + c * 12 * Math.tanh((x / ALLUME_ECART) * 1.5) * (1 - sm(Lo, Lo + 30, f))];
  // allumette : sort (main près de la poche), gratte sur le casque, s'approche de la mèche
  const meche = add(dyn, [0.02, 0.02, -0.26 - 0.16]);
  const poche: V3 = [c * 0.2 + bx, Y_HANCHE + 0.3, z + 0.2];
  const casque = teteA(p, [c * 0.2, 0.42, 0.1]);
  const tendu = sm(Gr + 3, Al - 2, f);
  const gr = bump(f, Gr - 4, Gr + 3);
  const cibleM = mix3(mix3(poche, casque, gr), meche, tendu);
  const prend = sm(So - 3, So, f) * (1 - sm(Al + 4, Al + 9, f));
  p.bras[i] = mixBras(brasVers(p, i, sangle(c, 0.6), [c, -0.4, -0.6]), brasSur(p, i, cibleM, [c, -0.6, -0.4]), prend);
  p.bras[j] = brasVers(p, j, sangle(-c, 0.6), [-c, -0.4, -0.6]);
  if (f >= Po - 8 && f < Po + 4) p.bras[i] = mixBras(p.bras[i], brasVers(p, i, sangle(c, 0.62), [c, -0.4, -0.6]), sm(Po - 8, Po - 2, f));
  // regards : la mèche, puis par-dessus l'épaule vers le bâton
  const versDyn = sm(Po + 4, Lo, f);
  couVers(p, -c * 12 * tendu + c * 70 * versDyn * (1 - 0.6 * sm(Bo + 14, Bo + 24, f)), 18 * tendu * (1 - versDyn) - 18 * boum, 0);
  if (f < Gr) visage(p, 'concentre', 'langue');
  else if (f < Al + 6) visage(p, 'concentre', 'serre');
  else if (f < Po) visage(p, 'surpris', 'O');
  else if (f < Bo) visage(p, 'inquiet', 'ondule');
  else if (f < Bo + 12) {
    visage(p, 'aie', 'serre');
    p.paupiere = 2;
  } else visage(p, 'joie', 'rire');
  p.regard = f >= Po + 4 && f < Bo ? [c, 0] : [0, 0];
  p.chapeau = { dy: 0.03 * boum, rx: -8 * boum, rz: 0 };
  const s = selleDe(p);
  const flamme = sm(Gr, Gr + 2, f) * (1 - sm(Al + 4, Al + 8, f));
  const brule = clamp((f - Al) / Math.max(1, Bo - Al), 0, 1) * 0.92;
  const objets: ObjetHoover[] = [s.objet];
  if (f < Bo) objets.push({ type: 'dynamite', p: dyn, r: [-90, 0, 0], v: f < Al ? 0 : brule, allume: f >= Al, f });
  if (prend > 0.1 && flamme > 0.02) objets.push({ type: 'allumette', p: mainDe(p, i), r: [-30, 0, 0], v: flamme, f });
  if (o.effets !== false) {
    p.particules = [
      ...gerbe(f, Gr, seed + 'gr', { n: 6, o: casque, etal: [0.03, 0.03, 0.03], vh: [0.3, 0.7], vy: [0.2, 0.6], g: 4, taille: [0.02, 0.035], couleurs: ['#fff3a8', '#ffd84a', '#ffffff'], vie: 8 }),
      ...gerbe(f, Po, seed + 'pp', { n: 8, o: [0, Y_HANCHE - 0.1, ACROBATE.mur - 0.02], etal: [0.2, 0.06, 0], vh: [0.1, 0.4], vy: [0, 0.3], dir: [150, 210], g: 6, taille: [0.03, 0.06], couleurs: POUSSIERE, vie: 16 }),
      ...(f >= Lo && f < Bo ? sueurs(p, f, seed, 7, 1) : []),
    ];
  }
  return fini(p, { anneau: { p: s.anneau, r: [0, 0, 0] }, dynamite: { p: dyn, r: [-90, 0, 0] } }, { objets }, { anneau: s.anneau, dynamite: dyn, meche });
}

// ——— Inscription ———
export const ACTIONS_HOOVER: ActionHoover[] = ['epongeFront', 'sauteBottes', 'pietine', 'joueGlace', 'grelotte', 'pouceLeve', 'montrePlan', 'dansBeton', 'suspenduCorde', 'marteauPiqueur', 'allumeMeche'];
const POSES: Record<ActionHoover, (f: number, s: string, o: Opts) => Pose> = {
  epongeFront: poseEponge,
  sauteBottes: poseSaute,
  pietine: posePietine,
  joueGlace: poseGlace,
  grelotte: poseGrelotte,
  pouceLeve: posePouce,
  montrePlan: posePlan,
  dansBeton: poseBeton,
  suspenduCorde: poseSuspendu,
  marteauPiqueur: poseMarteau,
  allumeMeche: poseAllume,
};
/** Aucun geste de la vidéo 10 n'avance (dansBeton finit à `cible` : le repère suit). */
export function avanceHoover(_action: ActionHoover, _f: number, _o: OptionsAction = {}): number {
  return 0;
}
enregistreActions(ACTIONS_HOOVER, {
  pose: (action, f, graine, o) => POSES[action as ActionHoover](f, graine, o as Opts),
  avance: (action, f, o) => avanceHoover(action as ActionHoover, f, o),
});
