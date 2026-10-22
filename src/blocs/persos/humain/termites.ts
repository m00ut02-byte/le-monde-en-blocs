import * as THREE from 'three';
import { E, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, Pose } from './poses';
import { echelleTorse, enregistreActions, _atelier } from './ouvrier';
import type { ActionTermites, OptsInternes, OptionsAction } from './ouvrier';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import { METRE } from './termitesTenue';
import type { ExtraTermites, ObjetTermites, PoseTermites } from './termitesTenue';

// Gestes de la vidéo 12 « les termites et leurs 4 000 pyramides » (le chercheur de terrain), inscrits auprès de
// humain/ouvrier.ts : ils se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain, mainsHumain) avec
// n'importe quelle tenue. Fonctions PURES de l'image locale f. Repère : il regarde +Z, +X = sa main GAUCHE, pivot = le sol.
// Les objets (mètre déroulé, carnet, crayon) sont DESSINÉS par le Humain (pose.ter.objets) ; la tenue 'chercheurTerrain'
// cache alors le mètre de sa ceinture et le carnet de sa poche.

const { vie, sm, clamp, lerp, rad, gerbe } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, couVers, pointTeteS, brasVers, debout, pieds } = _atelier;
type Opts = OptsInternes;

// ——— Constantes ———
/** mesure : hauteur (verticale) et longueur (horizontale) mesurées par défaut, en mètres (une butte : 2,5 × 9). Option `cible` = [longueur, hauteur, 0]. */
export const MESURE = { hauteur: 2.5, longueur: 9 };
/**
 * mesure : prend le mètre (sort), le ruban monte (monte → haut), il tient en levant les yeux (tient), le ruban rentre d'un
 * coup (rentre : sursaut, chapeau qui saute), il se penche (baisse), le ruban file à l'horizontale (etale → large), satisfait (fin).
 */
export const MESURE_CLES = { sort: 6, monte: 10, haut: 38, tient: 54, rentre: 60, baisse: 72, etale: 78, large: 112, fin: 124 };
/** noteCarnet : sort le carnet (sort), écrit, lève les yeux vers `tourne` (leve → reprend), écrit, crayon au menton (menton → fin) ; période de la boucle. */
export const NOTE_CLES = { sort: 10, leve: 34, reprend: 48, menton: 74, fin: 88 };
export const NOTE_PERIODE = 96;
/** ebahi : anticipation (yeux qui s'ouvrent), pas en arrière (recul → pose), chapeau rattrapé (chapeau). */
export const EBAHI_CLES = { recul: 4, pose: 14, chapeau: 9 };
/** ebahi : longueur du pas en arrière (m). */
export const EBAHI_PAS = 0.32;

const POUSSIERE = ['#c99a6a', '#b88a5c', '#d8ae80'];

// ——— Géométrie (mêmes outils que humain/chaloupe.ts) ———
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
function busteA(p: Pose, local: V3): V3 {
  _v.set(local[0], local[1], local[2]).applyMatrix4(matPose(p).multiply(matTorse(p)));
  return [_v.x, _v.y, _v.z];
}
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose => brasVers(p, cote, versPose(p, cible), pole, doigt);
const teteA = (p: Pose, local: V3): V3 => horsPose(p, pointTeteS(p, local));
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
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
function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
const BOUCHE_TETE: V3 = [0, -0.2, G.tete / 2 + 0.005];
function fini(p: Pose, extra: ExtraTermites = {}, reperes: Record<string, V3> = {}): Pose {
  p.reperes = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), bouche: teteA(p, BOUCHE_TETE), ...reperes };
  (p as PoseTermites).ter = extra;
  return p;
}
/** Debout de base (poids qui passe d'un pied à l'autre, bras au repos). */
function base(p: Pose, f: number, seed: string) {
  debout(p, f, seed);
  p.torse = [3 + 1.5 * noise(seed + 'tx', f / 60), 3 * noise(seed + 'ty', f / 70), 1.5 * noise(seed + 'tz', f / 65)];
  p.bras = [brasFK([4, 0, 8 + p.respire], -14), brasFK([4, 0, -8 - p.respire], -14)];
}

// ═══════════════ GESTES ═══════════════

// ——— Mesurer au mètre ruban ———
/**
 * mesure : (debout) il décroche le mètre de sa ceinture (main `cote`, défaut −1 = sa droite), le ruban monte à la verticale
 * jusqu'à `cible[1]` m (défaut 2,5) en ondulant, il le suit des yeux ; le ruban rentre d'un coup (sursaut, chapeau qui saute) ;
 * il se penche et le ruban file à l'horizontale vers son côté `cote` sur `cible[0]` m (défaut 9). Repères `metre` (boîtier),
 * `bout` (bout du ruban), `main`. Clés MESURE_CLES (`cles` pour les déplacer).
 */
function poseMesure(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  base(p, f, seed);
  const K = (n: keyof typeof MESURE_CLES) => cle(o, MESURE_CLES, n);
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const H = o.cible?.[1] ?? MESURE.hauteur;
  const Lh = o.cible?.[0] ?? MESURE.longueur;
  const ceinture: V3 = [c * 0.29, 0.66, 0.08];
  const poitrine: V3 = [c * 0.16, 1.02, 0.34];
  const bas: V3 = [c * 0.42, 0.5, 0.28];
  // le boîtier : à la ceinture, puis devant le ventre, puis bas sur le côté
  const prise = sm(0, 3, f);
  const sorti = sm(2, K('sort'), f);
  const penche = sm(K('rentre') + 4, K('baisse'), f);
  let main = mix3(mix3(busteA(p, [c * 0.3, 0.05, 0.12]), ceinture, prise), poitrine, sorti);
  // monte : le ruban grandit (léger dépassement), il se hisse sur la pointe des pieds au plus haut
  const monte = sm(K('monte'), K('haut'), f);
  const rentre = clamp((f - K('rentre')) / 4, 0, 1);
  const etale = sm(K('etale'), K('large'), f);
  const lMonte = (H - poitrine[1] - 0.06) * Math.min(1, E.out(monte) * 1.02) * (1 - E.in(rentre));
  const sursaut = f >= K('rentre') + 3 && f < K('rentre') + 13 ? Math.sin(((f - K('rentre') - 3) / 10) * Math.PI) : 0;
  main = mix3(main, bas, penche);
  main = add(main, [0, -0.03 * sursaut, 0.04 * sursaut]);
  const pointe = sm(K('haut') - 10, K('haut'), f) * (1 - sm(K('tient'), K('rentre'), f));
  p.pos = add(p.pos, [0, 0.035 * pointe, 0]);
  p.hanche += 0.0;
  // penché pour l'horizontale : hanches basses, buste incliné vers le côté du ruban
  p.hanche -= 0.1 * penche;
  p.torse = [p.torse[0] + 28 * penche - 8 * monte * (1 - penche) - 10 * sursaut, p.torse[1] + c * 12 * penche, p.torse[2] - c * 6 * penche];
  pieds(p, [0.2 + 0.06 * penche, 0, 0.06], [-0.2 - 0.06 * penche, 0, -0.06]);
  p.bras[i] = brasSur(p, i, main, [c, -0.4, -0.6]);
  // l'autre main pousse le ruban vers le haut puis le lâche ; pendant l'horizontale, appuyée sur le genou
  const pousse = sm(K('monte'), K('monte') + 8, f) * (1 - sm(K('monte') + 22, K('haut'), f));
  const mainAutre: V3 = add(poitrine, [-c * 0.16, 0.12 + Math.min(0.9, lMonte * 0.55), 0.02]);
  const genou: V3 = [-c * 0.2, 0.55, 0.22];
  p.bras[j] = mixBras(mixBras(brasFK([4, 0, -c * (8 + p.respire)], -14), brasSur(p, j, mainAutre, [-c, -0.6, -0.4]), pousse), brasSur(p, j, genou, [-c, 0, -1]), penche);
  // le regard suit le bout du ruban
  const boite = mainDe(p, i);
  const vertical = f < K('baisse');
  const lHor = (Lh - 0.1) * Math.min(1, E.out(etale) * 1.01);
  const dir: V3 = vertical ? [0, 1, 0] : [c * 0.9996, -0.028, 0];
  const longueur = vertical ? lMonte : lHor;
  const bout = add(boite, [dir[0] * longueur, dir[1] * longueur, dir[2] * longueur]);
  const leve = vertical ? clamp(lMonte / 1.2, 0, 1) : 0;
  const lacet = vertical ? 0 : c * lerp(20, 62, clamp(lHor / 4, 0, 1)) * penche;
  couVers(p, lacet + (o.tourne ?? 0) * (1 - penche), -40 * leve + 18 * penche + 10 * sursaut, 0);
  p.regard = [0, vertical ? (leve > 0.3 ? 1 : 0) : 0];
  p.chapeau = { dy: 0.06 * sursaut, rx: -10 * sursaut - 6 * leve, rz: c * 6 * sursaut };
  if (sursaut > 0.1) visage(p, 'surpris', 'O');
  else if (f >= K('fin')) visage(p, 'content', 'sourire');
  else if (f >= K('haut') - 6 && vertical) visage(p, 'emerveille', 'O');
  else visage(p, 'concentre');
  const objets: ObjetTermites[] = [];
  if (f >= 2) {
    const rBoite: V3 = vertical ? [-90, 0, 0] : [0, c * 90, 0];
    const sortie = vertical ? add(boite, [0, METRE.boitier / 2 + 0.005, 0.02]) : add(boite, [c * 0.06, -0.03, 0]);
    objets.push({ type: 'metre', p: boite, r: rBoite, dir, longueur, onde: vertical ? 3 * monte : 1.2 * etale, f });
    p.reperes = { bout: add(sortie, [dir[0] * longueur, dir[1] * longueur, dir[2] * longueur]) };
  }
  p.particules = o.effets === false ? [] : gerbe(f, K('large') - 2, seed + 'me', { n: 6, o: [bout[0], 0.02, bout[2]], etal: [0.08, 0, 0.05], vh: [0.15, 0.4], vy: [0.2, 0.5], g: 2, frein: 3, taille: [0.02, 0.04], couleurs: POUSSIERE, vie: 18 });
  return fini(p, { objets, metreMain: f >= 2 }, { metre: boite, main: boite });
}

// ——— Noter dans le carnet ———
/**
 * noteCarnet : (debout) sort le carnet de sa poche, le tient ouvert main gauche, écrit main droite (petits traits), lève les
 * yeux vers `tourne` (degrés) puis reprend, tapote le crayon contre son menton ; boucle de NOTE_PERIODE images. Repères `carnet`, `crayon`.
 */
function poseNote(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  base(p, f, seed);
  const K = (n: keyof typeof NOTE_CLES) => cle(o, NOTE_CLES, n);
  const sort = sm(2, K('sort'), f);
  const g = f < K('fin') ? f : K('sort') + ((f - K('sort')) % (NOTE_PERIODE - K('sort')));
  const leve = sm(K('leve'), K('leve') + 5, g) * (1 - sm(K('reprend') - 4, K('reprend'), g));
  const menton = sm(K('menton') - 4, K('menton'), g) * (1 - sm(K('fin') - 4, K('fin'), g));
  const ecrit = (1 - leve) * (1 - menton) * sm(K('sort') - 2, K('sort') + 4, f);
  p.torse = [p.torse[0] + 6 - 3 * leve, p.torse[1], p.torse[2]];
  const tenue: V3 = [0.1, 1.08 + 0.05 * leve, 0.36];
  const poche: V3 = busteA(p, [0.18, G.torse[1] - 0.12, 0.2]);
  const carnetP = mix3(poche, tenue, sort);
  p.bras[0] = brasSur(p, 0, add(carnetP, [0.03, -0.04, -0.02]), [1, -0.6, -0.4]);
  const carnet = add(mainDe(p, 0), [-0.05, 0.04, 0.02]);
  // crayon : petits traits rapides sur la page, au menton, ou en suspens quand il regarde
  const trait = Math.sin(g * 1.3) * 0.035, ligne = ((g * 0.06) % 1) * 0.08;
  const surPage: V3 = add(carnet, [-0.04 + trait, 0.06 + 0.012 * Math.abs(Math.sin(g * 2.6)), 0.04 - ligne]);
  const auMenton: V3 = teteA(p, [-0.06, -0.3, 0.3]);
  const enSuspens: V3 = add(carnet, [-0.08, 0.14, 0.04]);
  let crayon = mix3(mix3(enSuspens, surPage, ecrit), auMenton, menton);
  crayon = add(crayon, [0, 0.02 * menton * Math.max(0, Math.sin(g * 1.4)), 0]);
  crayon = mix3(busteA(p, [-0.2, 0.4, 0.2]), crayon, sort);
  p.bras[1] = brasSur(p, 1, crayon, [-1, -0.6, -0.3]);
  const mainD = mainDe(p, 1);
  couVers(p, (o.tourne ?? 0) * leve + 8 * menton, lerp(34, -2, leve) * sort + 10 * menton, 4 * menton);
  p.regard = [0, leve > 0.5 ? 0 : -1];
  if (menton > 0.5) visage(p, 'perplexe');
  else if (leve > 0.5) visage(p, 'concentre');
  else visage(p, ecrit > 0.5 ? 'concentre' : 'neutre', ecrit > 0.5 ? 'coin' : undefined);
  const objets: ObjetTermites[] = [];
  if (f >= 3) {
    objets.push({ type: 'carnet', p: carnet, r: [-40, -10, 0] });
    objets.push({ type: 'crayon', p: add(mainD, [0.02, 0.0, 0.02]), r: [menton > 0.5 ? -30 : 62, 20, 0] });
  }
  return fini(p, { objets, carnetMain: f >= 3 }, { carnet, crayon: mainD });
}

// ——— Ébahi ———
/**
 * ebahi : (debout) yeux qui s'écarquillent, il recule d'un pas (EBAHI_PAS), lève la tête, son chapeau bascule en arrière et
 * il le retient de la main `cote` (défaut +1, sa gauche) ; l'autre bras s'écarte pour l'équilibre, puis bouche bée qui reste
 * (léger balancement, clignements). `tourne` : vers où il regarde (degrés). Le pivot ne bouge pas : il finit EBAHI_PAS plus loin vers −Z.
 */
function poseEbahi(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  base(p, f, seed);
  const K = (n: keyof typeof EBAHI_CLES) => cle(o, EBAHI_CLES, n);
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const anticipe = sm(0, K('recul'), f) * (1 - sm(K('recul'), K('recul') + 3, f));
  const recul = sm(K('recul'), K('pose'), f);
  const amorti = f > K('pose') ? Math.exp(-(f - K('pose')) / 6) * Math.sin((f - K('pose')) * 0.9) : 0;
  p.pos = [p.pos[0], -0.03 * anticipe + 0.015 * Math.sin(Math.PI * recul), -EBAHI_PAS * E.out(recul)];
  p.s = 1 - 0.05 * anticipe + 0.03 * Math.sin(Math.PI * recul) - 0.03 * amorti;
  // pied droit recule le premier (levé), le gauche glisse ensuite
  const r1 = sm(K('recul'), K('recul') + 6, f), r2 = sm(K('recul') + 5, K('pose'), f);
  const zD = lerp(-0.05, -0.05 - EBAHI_PAS - 0.08, r1), zG = lerp(0.06, 0.06 - EBAHI_PAS + 0.04, r2);
  pieds(p, [0.17, 0.06 * Math.sin(Math.PI * r2), zG], [-0.17, 0.08 * Math.sin(Math.PI * r1), zD]);
  const sway = Math.sin(f / 22) * sm(K('pose'), K('pose') + 12, f);
  p.torse = [p.torse[0] + 6 * anticipe - 14 * recul + 3 * amorti, p.torse[1] + 3 * sway, p.torse[2] + 2 * sway];
  // le chapeau part en arrière ; la main le rattrape au bord et le tient
  const glisse = sm(K('recul'), K('chapeau'), f);
  const tient = sm(K('chapeau') - 3, K('chapeau') + 2, f);
  p.chapeau = { dy: 0.04 * glisse * (1 - 0.6 * tient), rx: -16 * glisse * (1 - 0.4 * tient) + 3 * amorti, rz: c * 8 * glisse };
  const bord = teteA(p, [c * 0.4, 0.34, 0.12]);
  p.bras[i] = mixBras(p.bras[i], brasSur(p, i, bord, [c, 0.2, -0.6]), tient);
  const ecart: V3 = [-c * 0.62, 1.0 + 0.05 * sway, 0.08];
  p.bras[j] = mixBras(p.bras[j], brasSur(p, j, add(p.pos, ecart), [-c, -0.5, -0.5]), sm(K('recul'), K('recul') + 6, f) * (1 - 0.5 * sm(K('pose') + 10, K('pose') + 30, f)));
  couVers(p, (o.tourne ?? 0), -10 * anticipe - 30 * recul + 4 * amorti, 0);
  p.regard = [0, 1];
  visage(p, f < K('recul') ? 'surpris' : 'emerveille', 'O');
  p.particules = o.effets === false ? [] : gerbe(f, K('pose') - 2, seed + 'eb', { n: 6, o: [-0.17, 0.02, zD], etal: [0.06, 0, 0.05], vh: [0.15, 0.35], vy: [0.15, 0.4], g: 2, frein: 3, taille: [0.02, 0.04], couleurs: POUSSIERE, vie: 18 });
  return fini(p, {}, { chapeau: bord });
}

// ——— Inscription ———
export const ACTIONS_TERMITES: ActionTermites[] = ['mesure', 'noteCarnet', 'ebahi'];
const POSES: Record<ActionTermites, (f: number, s: string, o: Opts) => Pose> = {
  mesure: poseMesure,
  noteCarnet: poseNote,
  ebahi: poseEbahi,
};
/** Aucun geste de la vidéo 12 n'avance (ebahi recule par la pose : le repère reste au pivot de départ). */
export function avanceTermites(_action: ActionTermites, _f: number, _o: OptionsAction = {}): number {
  return 0;
}
enregistreActions(ACTIONS_TERMITES, {
  pose: (action, f, graine, o) => POSES[action as ActionTermites](f, graine, o as Opts),
  avance: (action, f, o) => avanceTermites(action as ActionTermites, f, o),
});
