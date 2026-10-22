import * as THREE from 'three';
import { E, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, Pose } from './poses';
import { enregistreActions, _atelier } from './ouvrier';
import type { ActionGibraltar, OptsInternes, OptionsAction } from './ouvrier';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';

// Geste de la vidéo 13 « et si on bouchait le détroit de Gibraltar ? » (le géologue sur le bateau-foreuse), inscrit auprès
// de humain/ouvrier.ts : il se joue avec n'importe quelle tenue (prévu pour 'chercheurTerrain'). Fonction PURE de l'image
// locale f. Repère : il regarde +Z, +X = sa main GAUCHE, pivot = le sol. La carotte n'est PAS dessinée par le Humain :
// la scène la dessine entre les repères `carotte` (centre) et `carotteBout` (bout côté main gauche), voir CAROTTE.

const { vie, sm, lerp, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, couVers, pointTeteS, brasVers, debout, pieds } = _atelier;
type Opts = OptsInternes;

/** Carotte tenue : longueur et rayon (m). Elle est posée en travers, devant lui, à `CAROTTE.posee` (repère du personnage) au départ. */
export const CAROTTE = { longueur: 1.1, rayon: 0.07, posee: [0, 0.82, 0.5] as V3 };
/**
 * souleveCarotte : il se penche et saisit la carotte posée devant lui (prend), anticipation (tasse), la soulève à hauteur de
 * poitrine (leve), la hisse devant son visage en l'inclinant vers `tourne` pour la montrer (montre), puis la tient, fier, en
 * hochant la tête (tient → boucle douce). Clés en images locales (`cles` pour les déplacer).
 */
export const CAROTTE_CLES = { prend: 10, tasse: 16, leve: 28, montre: 44 };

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
const horsPose = (p: Pose, v: V3): V3 => {
  _v.set(v[0], v[1], v[2]).applyMatrix4(matPose(p));
  return [_v.x, _v.y, _v.z];
};
const versPose = (p: Pose, v: V3): V3 => {
  _v.set(v[0], v[1], v[2]).applyMatrix4(_m2.copy(matPose(p)).invert());
  return [_v.x, _v.y, _v.z];
};
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3): BrasPose => brasVers(p, cote, versPose(p, cible), pole, false);
const teteA = (p: Pose, local: V3): V3 => horsPose(p, pointTeteS(p, local));
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}

function poseCarotte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  debout(p, f, seed);
  p.torse = [3 + 1.5 * noise(seed + 'tx', f / 60), 2 * noise(seed + 'ty', f / 70), 1.2 * noise(seed + 'tz', f / 65)];
  p.bras = [brasFK([4, 0, 8 + p.respire], -14), brasFK([4, 0, -8 - p.respire], -14)];
  const K = (n: keyof typeof CAROTTE_CLES) => cle(o, CAROTTE_CLES, n);
  const tourne = o.tourne ?? 0;
  // phases
  const penche = sm(0, K('prend'), f) * (1 - sm(K('tasse'), K('leve'), f));
  const tasse = sm(K('prend'), K('tasse'), f) * (1 - sm(K('tasse'), K('tasse') + 5, f));
  const leve = E.out(sm(K('tasse'), K('leve'), f));
  const montre = E.inOut(sm(K('leve') + 2, K('montre'), f));
  const apres = Math.max(0, f - K('montre'));
  // rebond amorti à l'arrivée en haut, puis petits hochements fiers
  const rebond = f > K('montre') ? Math.exp(-apres / 7) * Math.sin(apres * 0.75) : 0;
  const hoche = sm(K('montre'), K('montre') + 10, f) * Math.sin(apres / 9);
  // corps : penché pour saisir, tassé (anticipation), se redresse en s'étirant, buste bombé quand il montre
  p.hanche -= 0.16 * penche + 0.07 * tasse;
  p.s = 1 - 0.07 * tasse + 0.05 * Math.sin(Math.PI * sm(K('tasse'), K('leve') + 4, f)) - 0.03 * rebond;
  p.torse = [p.torse[0] + 30 * penche + 8 * tasse - 6 * montre + 2 * hoche, p.torse[1] + 10 * montre * Math.sign(tourne || 1) * Math.min(1, Math.abs(tourne) / 30), p.torse[2]];
  pieds(p, [0.19 + 0.04 * penche, 0, 0.05], [-0.19 - 0.04 * penche, 0, -0.05]);
  // la carotte : posée → poitrine → devant le visage, inclinée ; elle suit le corps (pose)
  const pose0 = CAROTTE.posee;
  const poitrine: V3 = [0, 1.2, 0.36];
  const haut: V3 = [0.04 * Math.sign(tourne || 1), 1.3 + 0.03 * rebond, 0.5];
  let centre = mix3(mix3(pose0, poitrine, leve), haut, montre);
  centre = add(centre, [0, -0.02 * tasse + 0.015 * hoche, 0]);
  const incl = rad(18 * montre * Math.sign(tourne || 1) + 4 * rebond);
  const lac = rad(-0.4 * tourne * montre);
  const axe: V3 = [Math.cos(incl) * Math.cos(lac), Math.sin(incl), Math.cos(incl) * Math.sin(lac)];
  const demi = CAROTTE.longueur / 2;
  const prise = 0.3; // mains à 0,3 m du centre
  const saisi = sm(K('prend') - 4, K('prend'), f);
  const repos: V3[] = [[0.24, 0.72, 0.18], [-0.24, 0.72, 0.18]];
  const mG = mix3(repos[0], add(centre, add(mul(axe, prise), [0, -CAROTTE.rayon * 0.6, 0])), saisi);
  const mD = mix3(repos[1], add(centre, add(mul(axe, -prise), [0, -CAROTTE.rayon * 0.6, 0])), saisi);
  if (saisi > 0) {
    p.bras[0] = brasSur(p, 0, mG, [1, -0.8, -0.3]);
    p.bras[1] = brasSur(p, 1, mD, [-1, -0.8, -0.3]);
  }
  // regard : la carotte en bas, puis la carotte en haut, puis la caméra (tourne)
  const versCam = sm(K('montre') + 4, K('montre') + 14, f);
  couVers(p, lerp(0, tourne * 0.3, montre) + (tourne * 0.7) * versCam, 32 * penche + 10 * tasse - 18 * montre * (1 - versCam) + 4 * hoche, 0);
  p.regard = [0, montre > 0.5 && versCam < 0.5 ? 1 : penche > 0.3 ? -1 : 0];
  p.chapeau = { dy: 0.02 * Math.max(0, rebond), rx: -6 * montre, rz: 0 };
  if (f < K('tasse')) visage(p, 'concentre');
  else if (f < K('leve')) visage(p, 'effort', 'serre');
  else if (versCam < 0.5) visage(p, 'emerveille', 'O');
  else visage(p, 'fier', 'grandSourire');
  p.reperes = {
    ...(p.reperes ?? {}),
    mainG: mG,
    mainD: mD,
    bouche: teteA(p, [0, -0.2, G.tete / 2 + 0.005]),
    carotte: centre,
    carotteBout: add(centre, mul(axe, demi)),
  };
  return p;
}

export const ACTIONS_GIBRALTAR: ActionGibraltar[] = ['souleveCarotte'];
enregistreActions(ACTIONS_GIBRALTAR, {
  pose: (_a, f, graine, o) => poseCarotte(f, graine, o as Opts),
  avance: (_a: string, _f: number, _o: OptionsAction) => 0,
});
