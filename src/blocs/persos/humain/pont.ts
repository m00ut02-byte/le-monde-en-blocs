import * as THREE from 'three';
import { bump, E, kf, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, Particule, Pose } from './poses';
import { deplacementHumain, echelleTorse, enregistreActions, instantsDe, poseHumain, poseSequence, versMonde, _atelier } from './ouvrier';
import type { ActionPont, OptionsAction, OptsInternes, Place, QuiQuand } from './ouvrier';

// Gestes de la vidéo 5 « le pont de Londres » (acheteur, gentleman, ouvrier de chantier), inscrits auprès de
// humain/ouvrier.ts : ils se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain) et avec n'importe
// quelle tenue. Fonctions PURES de l'image locale f. Repère : le personnage regarde +Z, +X = sa main GAUCHE, pivot au sol.
// Les instants clés se règlent par `cles` (ou `instants` pour les sauts).
//
// Les accessoires (pancarte, corde, pinceau, plan, bloc, écriteau, valise) ne sont PAS dessinés ici : chaque geste donne
// leur place, à lire avec priseHumain(nom, …) (position + rotation, monde) ou repereHumain(nom, …) (un point, monde),
// et les deux mains de n'importe quelle action avec mainsHumain(…).
//
//   'plantePancarte'   lève le piquet, le plante d'un coup sec dans le parapet, recule d'un pas, poings sur les hanches
//   'frotteMains'      se frotte les mains, sourire carnassier (en boucle)
//   'serreMain'        tend la main et secoue (deux personnages face à face : placeFaceAFace, secousseMain)
//   'tireCordeVain'    s'arc-boute sur une corde, donne trois coups, patine, lâche, reste plié en deux à souffler
//   'peintNumero'      peint un numéro en trois coups de pinceau sur la face d'un bloc posé à côté de lui
//   'lisPlan'          tient le plan à l'envers, penche la tête, le retourne, « ah ! »
//   'chercheBloc'      cherche des yeux (main en visière) d'un côté, de l'autre, trouve et montre du doigt
//   'porteBloc'        soulève un bloc et le porte à deux mains en se dandinant ; il AVANCE le long de +Z
//   'caleBloc'         pose le bloc, le pousse à sa place (« clic »), s'époussette les mains, content
//   'regardeParapet'   se penche par-dessus un parapet, cherche l'eau main en visière, se redresse, se gratte la tête
//   'sauteJoie'        saute de joie bras en l'air (le chapeau décolle, la cravate vole)
//   'accrocheEcriteau' accroche un écriteau à un clou, le redresse du bout du doigt, recule pour juger

const { vie, gerbe, sm, clamp, lerp, brasRepos, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, add, mix3, unit, brasVers, jambeVers, pieds, couVers, pointTeteS, debout } = _atelier;
const T = G.tete;
type Opts = OptsInternes;

const GRANIT = ['#d5d8dc', '#b9bdc3', '#e8eaec', '#9da2a9'];
const POUSSIERE = ['#e3d3b4', '#d2c09c', '#c4b08a', '#efe4cb'];
const SUEUR = ['#bfe6ff', '#e8f6ff', '#9fd4f5'];
const ETINCELLE = ['#ffffff', '#fff3b0', '#ffe27a'];
const PEINTURE = ['#ffffff', '#f4f4f0', '#e6e6e0'];

// ——— Pose étendue : place des accessoires, parapluie du gentleman ———
/** Place d'un accessoire dans le repère de l'action : position et rotation (degrés, ordre YXZ). */
export type Prise = { p: V3; r: V3 };
export type ExtraPont = { prises?: Record<string, Prise>; /** parapluie du gentleman : tenu comme une canne, pendu au bras, ou rangé */ parapluie?: 'canne' | 'bras' | 'aucun'; parapluieCote?: 1 | -1 };
export type PosePont = Pose & { pont?: ExtraPont };

// ——— Géométrie : du repère de la pose (ce que guide brasVers) au repère de l'action (ce que voit le décor) ———
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const deg = (r: number) => (r * 180) / Math.PI;
const frac = (v: number) => ((v % 1) + 1) % 1;

/** Matrice pose → action : décalage, inclinaison globale, écrasement autour des pieds (ce que fait <Humain>). */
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
/** Épaule, coude et centre de la main d'un bras (0 = gauche, +X ; 1 = droite), dans le repère de l'ACTION. */
export function pointsBras(p: Pose, cote: 0 | 1): { epaule: V3; coude: V3; main: V3 } {
  const sx = cote === 0 ? 1 : -1;
  const b = p.bras[cote];
  const M = matPose(p).multiply(matTorse(p));
  const S = new THREE.Vector3(sx * G.epaule[0], G.epaule[1], G.epaule[2]);
  _q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
  const c = rad(b.coude);
  const C = new THREE.Vector3(0, -G.bras1, 0).applyQuaternion(_q).add(S);
  const H = new THREE.Vector3(0, -G.bras1 - G.bras2 * Math.cos(c), -G.bras2 * Math.sin(c)).applyQuaternion(_q).add(S);
  const out = (v: THREE.Vector3): V3 => {
    v.applyMatrix4(M);
    return [v.x, v.y, v.z];
  };
  return { epaule: out(S), coude: out(C), main: out(H) };
}
/** Bras guidé vers une cible donnée dans le repère de l'ACTION (inclinaison et écrasement globaux compris). */
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3, doigt = false): BrasPose => brasVers(p, cote, versPose(p, cible), pole, doigt);
/** Pieds posés sur des points du repère de l'ACTION, même quand tout le corps est incliné (p.rot). */
function piedsSur(p: Pose, gauche: V3, droit: V3, pg = 0, pd = 0) {
  p.jambes = [jambeVers(p, 0, versPose(p, gauche), pg), jambeVers(p, 1, versPose(p, droit), pd)];
}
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
/** Rotation (degrés, YXZ) qui amène l'axe +Y d'un objet sur la direction `d`. */
export function rotVers(d: V3): V3 {
  const u = unit(d);
  _q.setFromUnitVectors(_v.set(0, 1, 0), new THREE.Vector3(u[0], u[1], u[2]));
  _e.setFromQuaternion(_q, 'YXZ');
  return [deg(_e.x), deg(_e.y), deg(_e.z)];
}
/** Poings sur les hanches (repère de l'action). */
const hancheMain = (p: Pose, sx: number): V3 => [p.pos[0] + sx * 0.31, p.pos[1] + p.hanche * p.s + 0.2, p.pos[2] + 0.02];
const poingHanche = (p: Pose, cote: 0 | 1): BrasPose => brasSur(p, cote, hancheMain(p, cote === 0 ? 1 : -1), [cote === 0 ? 1 : -1, 0.1, -0.5]);
/** Dernière mise au point d'une pose : repères des deux mains, place des accessoires, parapluie. */
function fini(p: Pose, prises: Record<string, Prise> = {}, extra: ExtraPont = {}): Pose {
  const g = pointsBras(p, 0).main, d = pointsBras(p, 1).main;
  const rep: Record<string, V3> = { ...(p.reperes ?? {}), mainG: g, mainD: d };
  for (const k of Object.keys(prises)) rep[k] = prises[k].p;
  p.reperes = rep;
  (p as PosePont).pont = { ...extra, prises };
  return p;
}

// ——— Lecture depuis les chapitres ———
function poseDe(q: QuiQuand): { pose: Pose; avance: number } {
  const fp = q.f - (q.retard ?? 0);
  const pose = q.sequence ? poseSequence(q.sequence, fp, q.graine, q).pose : poseHumain(q.action ?? 'idle', fp, q.graine, q);
  const avance = q.sequence ? poseSequence(q.sequence, q.f, q.graine, q).avance : deplacementHumain(q.action ?? 'idle', q.f, q);
  return { pose, avance };
}
const monde = (v: V3, avance: number, q: QuiQuand): V3 => versMonde([v[0], v[1] + (q.pente ? avance * Math.tan(rad(q.pente)) : 0), v[2] + avance], q);
/**
 * Place MONDE d'un accessoire tenu ou posé par le geste en cours : `at` et `rot` (degrés, YXZ) à donner à un <Joint>.
 * Mêmes arguments que <Humain> (f, action ou sequence, at, yaw, taille, graine, cote, cles, cible…). null si le geste ne
 * fournit pas ce nom. Noms : pancarte ; pinceau, pot ; plan ; bloc ; ecriteau (voir la notice pour l'origine de chacun).
 */
export function priseHumain(nom: string, q: QuiQuand): { at: V3; rot: V3 } | null {
  const { pose, avance } = poseDe(q);
  const pr = (pose as PosePont).pont?.prises?.[nom];
  return pr ? { at: monde(pr.p, avance, q), rot: [pr.r[0], pr.r[1] + (q.yaw ?? 0), pr.r[2]] } : null;
}
/** Centre des deux mains, dans le MONDE, pour N'IMPORTE QUELLE action (anciennes comprises) : y accrocher une valise, un seau… */
export function mainsHumain(q: QuiQuand): { gauche: V3; droite: V3 } {
  const { pose, avance } = poseDe(q);
  return { gauche: monde(pointsBras(pose, 0).main, avance, q), droite: monde(pointsBras(pose, 1).main, avance, q) };
}

// ——— Planter la pancarte ———
/** plantePancarte : leve = il lève le piquet, plante = le coup sec (la pointe entre dans le parapet), recule = il lâche et recule d'un pas. */
export const PLANTE_CLES = { leve: 6, plante: 18, recule: 32 };
export const PLANTE_DUREE = 64;
/** Hauteur de la main sur le piquet, au-dessus de sa pointe ; profondeur dont la pointe s'enfonce. */
export const PANCARTE_PRISE = 0.42;
export const PLANTE_ENFONCE = 0.08;
/** Point (repère du personnage) où le piquet se plante : dessus d'un parapet de 0,6, sur le côté `cote` (−1 : sa droite). */
export const planteCible = (cote: 1 | -1 = -1): V3 => [cote * 0.6, 0.6, 0.5];
/** Vibration du piquet planté (degrés, d'avant en arrière) : déjà comprise dans priseHumain('pancarte'). */
export const vibrationPancarte = (f: number, cles?: Record<string, number>) => wobble(f, cles?.plante ?? PLANTE_CLES.plante, 11, 4.5, 5);

function posePlante(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const L = cle(o, PLANTE_CLES, 'leve'), P = cle(o, PLANTE_CLES, 'plante'), R = cle(o, PLANTE_CLES, 'recule');
  const cible = o.cible ?? planteCible(c);
  const w = debout(p, f, seed);
  const arme = kf(f, [[L, 0], [P - 3, 1, E.out], [P, 0, E.in]]);
  const penche = kf(f, [[P - 3, 0], [P, 1, E.in], [P + 8, 0.5], [R, 0.3], [R + 6, 0]]);
  const choc = bump(f, P - 1, P + 7);
  const recul = kf(f, [[R, 0], [R + 9, 1, E.out]]);
  const fier = sm(R + 4, R + 12, f);
  p.pos = [p.pos[0], 0.06 * bump(f, R, R + 9), -0.26 * recul];
  p.hanche = 0.605 + 0.02 * arme - 0.075 * choc - 0.03 * bump(f, R - 4, R + 1) + 0.004 * p.respire;
  const pg = kf(f, [[R, 0], [R + 6, 1, E.out]]), pd = kf(f, [[R + 3, 0], [R + 9, 1, E.out]]);
  pieds(p, [0.16, 0.07 * bump(f, R, R + 6), 0.05 - 0.26 * pg], [-0.16, 0.07 * bump(f, R + 3, R + 9), -0.05 - 0.26 * pd], 22 * arme, 22 * arme);
  p.s = 1 + 0.09 * arme - 0.15 * choc + wobble(f, P + 7, 0.03, 3, 6) + wobble(f, R + 9, -0.04, 3, 6);
  p.torse = [-7 * arme + 17 * penche - 7 * fier + noise(seed + 'tx', f / 40), -c * 12 * (1 - recul) + 2 * noise(seed + 'ty', f / 50), 1.5 * w];
  p.sT = 1 + 0.05 * arme - 0.07 * choc + 0.045 * fier + 0.008 * p.respire;
  // la tête : sur le piquet, puis il admire son œuvre, puis la caméra
  const admire = sm(R + 2, R + 10, f) * (1 - sm(R + 20, R + 27, f));
  const camera = sm(R + 20, R + 27, f);
  couVers(p, c * 34 * (1 - recul) * sm(L - 4, L + 2, f) + c * 30 * admire + (o.tourne ?? 0) * camera + 3 * noise(seed + 'cy', f / 40), -14 * arme + 4 * penche - 6 * admire - 3 * camera + 4 * bump(f, R + 27, R + 35), c * 8 * admire + wobble(f, P + 2, 3, 3, 6));
  // le piquet : il suit la main jusqu'au coup, puis reste planté et vibre
  const tipY = kf(f, [[L, cible[1] + 0.2], [P - 3, cible[1] + 0.52, E.out], [P, cible[1] - PLANTE_ENFONCE, E.in]]);
  const tilt = f < P ? -13 * arme : vibrationPancarte(f, o.cles);
  const axe: V3 = [0, Math.cos(rad(tilt)), Math.sin(rad(tilt))];
  const pointe: V3 = [cible[0] - c * 0.05 * arme, tipY, cible[2] - 0.1 * arme];
  const lache = sm(R - 4, R + 1, f);
  const surPiquet = brasSur(p, i, add(f < P ? pointe : [cible[0], cible[1] - PLANTE_ENFONCE, cible[2]], [axe[0] * PANCARTE_PRISE, axe[1] * PANCARTE_PRISE, axe[2] * PANCARTE_PRISE]), [c, -0.5, -0.6]);
  p.bras[i] = surPiquet;
  let pied: V3 = [cible[0], cible[1] - PLANTE_ENFONCE, cible[2]];
  if (f < P) {
    const m = pointsBras(p, i).main;
    pied = [m[0] - axe[0] * PANCARTE_PRISE, m[1] - axe[1] * PANCARTE_PRISE, m[2] - axe[2] * PANCARTE_PRISE];
  }
  p.bras[i] = mixBras(surPiquet, poingHanche(p, i), lache);
  // l'autre bras : balancier, part en arrière à l'élan, puis poing sur la hanche
  p.bras[j] = mixBras(brasFK([8 + 34 * arme - 30 * choc, 0, -c * (12 + 14 * arme)], -18 - 30 * arme), poingHanche(p, j), sm(R - 2, R + 7, f));
  p.expr = f < L ? 'ravi' : f < P - 1 ? 'concentre' : f < P + 6 ? 'effort' : f < R + 2 ? 'carnassier' : 'ravi';
  p.bouche = f < L ? 'dents' : f < P - 1 ? 'langue' : f < P + 6 ? 'serre' : 'dents';
  p.regard = f < R ? [c, f < P ? 0 : -1] : camera > 0.5 ? [0, 0] : [c, 0];
  if ((f >= R + 28 && f < R + 31) || (f >= P + 6 && f < P + 8)) p.paupiere = 2;
  p.chapeau = { dy: 0.07 * bump(f, P + 1, P + 10) + 0.04 * bump(f, R + 3, R + 12), rx: -5 * arme + wobble(f, P + 2, 9, 3, 6), rz: wobble(f, R + 9, c * 5, 2.6, 6) };
  p.pagne = 30 * bump(f, P - 1, P + 8) + wobble(f, P + 8, 12, 2.4, 5) + wobble(f, R + 9, 10, 2.4, 5);
  if (o.effets !== false)
    p.particules = [
      ...gerbe(f, P, seed + 'eclat', { n: 12, o: [cible[0], cible[1] + 0.02, cible[2]], etal: [0.04, 0.01, 0.04], vh: [0.6, 1.6], vy: [1.2, 2.6], g: 9, taille: [0.04, 0.075], couleurs: GRANIT, vie: 16, sol: cible[1] - 0.02 }),
      ...gerbe(f, P + 1, seed + 'pous', { n: 7, o: [cible[0], cible[1] + 0.04, cible[2]], etal: [0.1, 0.02, 0.08], vh: [0.3, 0.8], vy: [0.2, 0.7], g: 1, frein: 4, taille: [0.05, 0.09], couleurs: POUSSIERE, vie: 18 }),
      ...gerbe(f, R + 9, seed + 'pas', { n: 6, o: [0, 0.04, -0.26], etal: [0.2, 0.02, 0.12], vh: [0.3, 0.8], vy: [0.2, 0.6], g: 1.2, frein: 4, taille: [0.04, 0.07], couleurs: POUSSIERE, vie: 15 }),
    ];
  return fini(p, { pancarte: { p: pied, r: [tilt, 0, f < P ? -c * 4 * arme : 0] } }, { parapluie: 'bras', parapluieCote: (-c) as 1 | -1 });
}

// ——— Se frotter les mains ———
function poseFrotte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const w = debout(p, f, seed);
  const ph = f * 0.9;
  const rire = Math.max(0, Math.sin(f * 0.105)) ** 2; // bouffées de « hé hé »
  const bal = Math.sin(f * 0.21);
  p.hanche = 0.585 + 0.012 * bal;
  p.pos = [p.pos[0], 0.018 * Math.max(0, bal), 0];
  pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.05], 16 * Math.max(0, bal), 16 * Math.max(0, bal));
  p.s = 1 + 0.02 * bal;
  p.torse = [10 + 2.5 * bal + noise(seed + 'tx', f / 40), 5 * noise(seed + 'ty', f / 45), 1.5 * w];
  p.sT = 0.97 + 0.035 * Math.sin(f * 1.25) * rire + 0.008 * p.respire;
  const coup = noise(seed + 'oeil', f / 26); // coups d'œil de côté
  couVers(p, (o.tourne ?? 0) + 9 * coup + 3 * noise(seed + 'cy', f / 40), 7 - 3 * rire, 5 * Math.sin(f * 0.105));
  const M: V3 = [p.pos[0], 1.0 + p.pos[1], 0.31];
  p.bras = [
    brasSur(p, 0, [M[0] + 0.055, M[1] + 0.035 * Math.sin(ph), M[2] + 0.05 * Math.cos(ph)], [1, -0.7, -0.2]),
    brasSur(p, 1, [M[0] - 0.055, M[1] - 0.035 * Math.sin(ph), M[2] - 0.05 * Math.cos(ph)], [-1, -0.7, -0.2]),
  ];
  const ravi = f % 58 >= 44;
  p.expr = ravi ? 'ravi' : 'carnassier';
  p.bouche = 'dents';
  p.regard = [coup > 0.35 ? 1 : coup < -0.35 ? -1 : 0, 0];
  p.chapeau = { dy: 0.012 * Math.max(0, Math.sin(f * 0.21 - 0.8)), rx: 2.5 * Math.sin(f * 0.21 - 0.6), rz: 2 * Math.sin(f * 0.105) };
  p.pagne = 2 + 3 * Math.sin(f * 0.21 - 1);
  return fini(p, {}, { parapluie: 'bras' });
}

// ——— Serrer la main ———
/** serreMain : tend = il tend la main, serre = les mains se prennent et secouent, lache = il lâche (jamais par défaut). */
export const SERRE_CLES = { tend: 6, serre: 14, lache: 100000 };
/** Point (repère du personnage) où les deux mains se rejoignent, et distance entre les deux personnages face à face. */
export const SERRE_MAIN: V3 = [0, 0.98, 0.7];
export const SERRE_DISTANCE = 1.4;
/** Hauteur ajoutée à la poignée de main (blocs) : la MÊME pour les deux personnages s'ils partagent `f` et `cles`. */
export function secousseMain(f: number, cles?: Record<string, number>): number {
  const S = cles?.serre ?? SERRE_CLES.serre, Lc = cles?.lache ?? SERRE_CLES.lache;
  if (f < S || f > Lc + 4) return 0;
  const n = f - S;
  return 0.075 * (n < 27 ? 1 : 0.6) * clamp((Lc + 4 - f) / 4, 0, 1) * clamp(n / 2, 0, 1) * Math.sin((2 * Math.PI * n) / 9);
}
/** Images (locales) des secousses vers le bas, jusqu'à f (sons). */
export function secoussesMain(f: number, cles?: Record<string, number>): number[] {
  const S = cles?.serre ?? SERRE_CLES.serre, Lc = cles?.lache ?? SERRE_CLES.lache;
  const out: number[] = [];
  for (let t = S + 7; t <= Math.min(f, Lc); t += 9) out.push(t);
  return out;
}
/** Où placer le second personnage pour une poignée de main : face au premier, à `distance`. */
export function placeFaceAFace(a: Place, distance = SERRE_DISTANCE): { at: V3; yaw: number } {
  return { at: versMonde([0, 0, distance * (a.taille ?? 1)], { ...a, taille: 1 }), yaw: (a.yaw ?? 0) + 180 };
}
function poseSerre(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const Td = cle(o, SERRE_CLES, 'tend'), S = cle(o, SERRE_CLES, 'serre'), Lc = cle(o, SERRE_CLES, 'lache');
  const a = o.allure ?? 1; // enthousiasme : 1 = l'acheteur ravi ; 0,3 = le gentleman raide, qui se fait secouer
  const w = debout(p, f, seed);
  const tend = kf(f, [[Td, 0], [S - 3, 0.72, E.out], [S, 1, E.in]]) * (1 - sm(Lc + 2, Lc + 10, f));
  const sec = secousseMain(f, o.cles) / 0.075; // −1..1
  const elan = bump(f, Td - 2, S); // il s'avance vers l'autre
  p.hanche = 0.6 + 0.018 * sec * a + 0.004 * p.respire;
  p.pos = [p.pos[0], 0.012 * Math.max(0, sec) * a, 0.09 * tend];
  pieds(p, [0.16, 0, 0.05 + (c < 0 ? 0 : 0.2 * tend)], [-0.16, 0, -0.05 + (c < 0 ? 0.24 * tend : 0)]);
  p.s = 1 + 0.025 * sec * a;
  p.torse = [6 * tend + 2.5 * sec * a + 4 * elan + noise(seed + 'tx', f / 40), -c * 33 * tend + 2 * noise(seed + 'ty', f / 50), 1.5 * w + c * 2 * sec * a];
  p.sT = 1 + 0.035 * sec * a + 0.008 * p.respire;
  couVers(p, (o.tourne ?? 0) + 3 * noise(seed + 'cy', f / 40), -4 + 4 * sec * (0.4 + 0.6 * a), 2 * noise(seed + 'cz', f / 44) + 2.5 * sec * (1.2 - a));
  const repos: V3 = [c * 0.42, 0.7, 0.05];
  const M: V3 = [SERRE_MAIN[0], SERRE_MAIN[1] + 0.075 * sec, SERRE_MAIN[2]];
  p.bras[i] = brasSur(p, i, mix3(repos, M, clamp(tend, 0, 1)), [c, -0.9, -0.3]);
  p.bras[j] = brasRepos(-c, -6 * tend + 5 * sec * a, 8, -12);
  p.expr = 'ravi';
  p.bouche = f >= S && Math.floor((f - S) / 5) % 3 === 1 ? 'ouvert' : 'dents';
  p.regard = [0, 0];
  p.chapeau = { dy: 0.03 * Math.max(0, -Math.sin((2 * Math.PI * (f - S - 2)) / 9)) * (f > S && f < Lc ? 1 : 0), rx: 4.5 * sec * (0.5 + 0.5 * a), rz: 2 * sec };
  p.pagne = 3 + 9 * Math.max(0, sec) * a;
  const m = pointsBras(p, i).main;
  p.reperes = { poignee: m };
  return fini(p, {}, { parapluie: 'canne', parapluieCote: (-c) as 1 | -1 });
}

// ——— Tirer la corde de toutes ses forces, sans succès ———
/** tireCordeVain : saisit = il empoigne la corde, tire = premier coup (puis un tous les 10), glisse = ses pieds patinent, lache = la corde lui échappe, souffle = il s'essuie le front. */
export const VAIN_CLES = { saisit: 6, tire: 16, glisse: 46, lache: 68, souffle: 96 };
export const VAIN_DUREE = 150;
export const VAIN_COUP = 10;
/** Images (locales) des coups donnés sur la corde. */
export function coupsVain(cles?: Record<string, number>): number[] {
  const Ti = cles?.tire ?? VAIN_CLES.tire, Gl = cles?.glisse ?? VAIN_CLES.glisse;
  const out: number[] = [];
  for (let t = Ti; t < Gl - 3; t += VAIN_COUP) out.push(t);
  return out;
}
/** Tension de la corde (0 molle → 1 tendue à bloc) : pour la faire vibrer. Retombe à 0 quand il lâche. */
export function tensionCorde(f: number, cles?: Record<string, number>): number {
  const Sa = cles?.saisit ?? VAIN_CLES.saisit, La = cles?.lache ?? VAIN_CLES.lache;
  if (f < Sa || f >= La) return 0;
  let pulse = 0;
  for (const t of coupsVain(cles)) pulse = Math.max(pulse, bump(f, t, t + 7));
  return clamp(0.25 + 0.5 * sm(Sa, (cles?.tire ?? VAIN_CLES.tire) + 2, f) + 0.25 * pulse, 0, 1);
}
function poseVain(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Sa = cle(o, VAIN_CLES, 'saisit'), Ti = cle(o, VAIN_CLES, 'tire'), Gl = cle(o, VAIN_CLES, 'glisse'), La = cle(o, VAIN_CLES, 'lache'), So = cle(o, VAIN_CLES, 'souffle');
  let pulse = 0;
  for (const t of coupsVain(o.cles)) pulse = Math.max(pulse, bump(f, t, t + 7));
  let antic = 0;
  for (const t of coupsVain(o.cles)) antic = Math.max(antic, bump(f, t - 4, t));
  const tire = sm(Ti - 5, Ti + 1, f) * (1 - sm(La, La + 4, f));
  const glisse = f >= Gl && f < La ? 1 : 0;
  const gl = clamp((f - Gl) / Math.max(1, La - Gl), 0, 1);
  const plie = kf(f, [[La, 0], [La + 9, 1.1, E.out], [La + 14, 1]]); // plié en deux, mains sur les genoux
  const n = f - La;
  const souffle = Math.sin((2 * Math.PI * n) / 13);
  const essuie = bump(f, So, So + 20);
  const leve = sm(So + 22, So + 32, f); // il relève la tête vers le pont
  const lean = tire * (21 + 8 * pulse - 5 * antic + (glisse ? 5 * Math.sin(f * 1.3) : 0));
  p.rot = [-lean, 0, 0];
  p.pos = [0, 0, 0.32 * E.inOut(gl) + 0.1 * sm(La, La + 8, f)];
  p.hanche = lerp(0.6, 0.5, Math.max(tire, sm(Sa - 4, Sa, f) * 0.5)) - 0.03 * pulse - 0.06 * plie * (1 - 0.3 * leve) + (plie ? 0.012 * souffle : 0);
  // les pieds : talons plantés devant lui ; ils patinent ; puis il se campe, jambes écartées
  const pz = p.pos[2];
  if (glisse) {
    const k = (f - Gl) / 5;
    const pas = (u: number): V3 => [0, 0.09 * Math.max(0, Math.sin(2 * Math.PI * u)), 0.12 + 0.17 * Math.cos(2 * Math.PI * u)];
    const g = pas(frac(k)), d = pas(frac(k + 0.5));
    piedsSur(p, [0.15, g[1], pz + g[2]], [-0.15, d[1], pz + d[2]], lean - 16, lean - 16);
  } else {
    const camp = sm(La, La + 8, f);
    piedsSur(p, [lerp(0.15, 0.21, camp), 0, pz + lerp(0.05, 0.26, tire) + 0.03 * camp], [-lerp(0.15, 0.21, camp), 0, pz + lerp(-0.05, 0.08, tire) - 0.03 * camp], lean - 16 * tire, lean - 9 * tire);
  }
  p.s = 1 - 0.05 * antic + 0.06 * pulse + (plie ? 0.02 * souffle : 0);
  p.torse = [lerp(8 * sm(Sa - 4, Sa, f) * (1 - tire), -6, tire) + 35 * plie * (1 - 0.35 * leve) - 12 * essuie * plie + noise(seed + 'tx', f / 30), 3 * noise(seed + 'ty', f / 40) + (glisse ? 7 * Math.sin(f * 1.3) : 0), 2 * noise(seed + 'tz', f / 36)];
  p.sT = 1 - 0.05 * pulse + (plie ? 0.065 * souffle : 0) + 0.008 * p.respire;
  couVers(p, (o.tourne ?? 0) * plie + 3 * noise(seed + 'cy', f / 30) + (glisse ? 10 * Math.sin(f * 0.9) : 0), lerp(4, -10 + 8 * pulse, tire) + 5 * plie * (1 - leve) - 8 * leve - 10 * essuie * plie + (plie ? 4 * souffle : 0), plie ? 5 * Math.sin(n / 9) : 0);
  // les mains sur la corde, bras tendus devant lui ; puis sur les genoux
  const prise = sm(Sa - 5, Sa, f) * (1 - sm(La, La + 3, f));
  const mA = horsPose(p, [0.03, 0.97 + 0.02 * pulse, 0.39 - 0.05 * pulse]), mR = horsPose(p, [-0.03, 0.95 + 0.02 * pulse, 0.22 - 0.05 * pulse]);
  const genou = (sx: number): V3 => [sx * 0.2, 0.44, pz + 0.16];
  const rep = (sx: number): V3 => [sx * 0.42, 0.7, pz + 0.05];
  const hors = (sx: number): V3 => (f < La ? rep(sx) : mix3(rep(sx), genou(sx), clamp(plie, 0, 1)));
  p.bras = [brasSur(p, 0, mix3(hors(1), mA, prise), [1, -0.8, -0.3]), brasSur(p, 1, mix3(hors(-1), mR, prise), [-1, -0.8, -0.3])];
  if (essuie > 0) p.bras[1] = mixBras(p.bras[1], brasSur(p, 1, teteA(p, [-0.05 + 0.1 * Math.sin((f - So) * 0.5), 0.14, T / 2 + 0.1]), [-1, 0.2, 0.2]), clamp(essuie * 1.6, 0, 1));
  p.joues = glisse ? 0 : 0.9 * pulse;
  p.expr = f < Ti - 4 ? 'ravi' : f < Gl ? (pulse > 0.25 ? 'gonfle' : 'effort') : f < La ? 'panique' : leve > 0.5 ? 'perplexe' : 'essouffle';
  p.bouche = f < Ti - 4 ? 'dents' : f < Gl ? (pulse > 0.25 ? 'boude' : 'serre') : f < La ? 'cri' : leve > 0.5 ? 'halete' : souffle > 0 ? 'halete' : 'O';
  p.regard = f >= La && leve < 0.5 ? [0, -1] : [0, 0];
  if (f >= La + 4 && f < So + 22 && Math.floor(n / 13) % 3 === 2 && frac(n / 13) < 0.3) p.paupiere = 2;
  p.chapeau = { dy: 0.03 * pulse + 0.05 * bump(f, La + 1, La + 10), rx: -5 * tire + 5 * pulse + 9 * plie - 10 * essuie * plie + wobble(f, La + 6, 8, 3, 6), rz: (glisse ? 5 * Math.sin(f * 1.3) : 0) + 8 * plie };
  p.pagne = glisse ? 12 + 10 * Math.sin(f * 1.3) : plie ? 6 * souffle : 0;
  // la corde : par les deux mains tant qu'il tient ; puis elle retombe par terre
  const gA = pointsBras(p, 0).main, gR = pointsBras(p, 1).main;
  const chute = E.in(clamp(n / 7, 0, 1));
  const rebond = n > 7 ? 0.05 * Math.exp(-(n - 7) / 4) * Math.abs(Math.sin((n - 7) * 0.7)) : 0;
  const cA: V3 = f < La ? gA : [0.02, lerp(0.95, 0.04, chute) + rebond, 0.95 + 0.25 * clamp(n / 7, 0, 1)];
  const cR: V3 = f < La ? gR : [0.05, lerp(0.92, 0.04, chute) + rebond, 0.72 + 0.2 * clamp(n / 7, 0, 1)];
  p.reperes = { cordeAvant: f < Sa - 5 ? [0.02, 0.9, 0.5] : cA, cordeArriere: f < Sa - 5 ? [0, 0.88, 0.3] : cR };
  if (o.effets !== false) {
    const parts: Particule[] = [];
    if (f >= Gl - 2 && f < La + 12) for (let k = Math.max(Gl, f - 12); k <= Math.min(f, La); k++) if ((k - Gl) % 3 === 0) parts.push(...gerbe(f, k, `${seed}pat${k}`, { n: 3, o: [((k - Gl) / 3) % 2 ? 0.15 : -0.15, 0.04, 0.32 * E.inOut(clamp((k - Gl) / Math.max(1, La - Gl), 0, 1)) + 0.25], etal: [0.05, 0.01, 0.05], vh: [0.8, 1.8], dir: [-25, 25], vy: [0.3, 1.0], g: 2.4, frein: 3, taille: [0.05, 0.085], couleurs: POUSSIERE, vie: 13 }));
    // sueur : à chaque coup, puis à chaque souffle
    for (const t of coupsVain(o.cles)) parts.push(...gerbe(f, t + 3, `${seed}su${t}`, { n: 3, o: horsPose(p, [0.3, 1.62, 0.1]), etal: [0.3, 0.06, 0.05], vh: [0.4, 1.0], vy: [0.6, 1.4], g: 5, taille: [0.04, 0.055], couleurs: SUEUR, vie: 12 }));
    if (plie > 0.5) for (let k = La + 10; k <= f; k += 13) if (f - k < 14) parts.push(...gerbe(f, k, `${seed}sf${k}`, { n: 2, o: teteA(p, [0, 0.1, 0.2]), etal: [0.3, 0.05, 0.05], vh: [0.2, 0.6], vy: [0.2, 0.8], g: 6, taille: [0.04, 0.055], couleurs: SUEUR, vie: 13 }));
    p.particules = parts;
  }
  return fini(p, {}, { parapluie: 'bras' });
}

// ——— Peindre un numéro au pinceau (trois coups) ———
/** peintNumero : c1, c2, c3 = début des trois coups de pinceau (chacun dure PEINT_TRAIT), fini = il se retourne, content. */
export const PEINT_CLES = { c1: 12, c2: 26, c3: 40, fini: 54 };
export const PEINT_TRAIT = 8;
export const PEINT_DUREE = 80;
/** Les trois traits, dans le plan de la face peinte autour de `cible` : [début, fin] en (x vers +X, y vers le haut). */
export const PEINT_TRAITS: [[number, number], [number, number]][] = [
  [[-0.1, 0.13], [0.1, 0.13]],
  [[0.1, 0.13], [-0.02, -0.14]],
  [[-0.07, 0], [0.07, 0]],
];
/** Centre du numéro (repère du personnage) : face du bloc tournée vers +Z (comme lui), bloc posé à côté de lui, du côté `cote`. */
export const peintCible = (cote: 1 | -1 = 1): V3 => [cote * 0.8, 0.95, 0.25];
export const PINCEAU = { longueur: 0.3 };
/** Nombre de traits peints à l'image f (0 → 3, fractionnaire pendant un trait) : pour faire apparaître le numéro. */
export function progresPeinture(f: number, cles?: Record<string, number>): number {
  let n = 0;
  for (const k of ['c1', 'c2', 'c3'] as const) n += clamp((f - (cles?.[k] ?? PEINT_CLES[k])) / PEINT_TRAIT, 0, 1);
  return n;
}
function posePeint(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const ts = [cle(o, PEINT_CLES, 'c1'), cle(o, PEINT_CLES, 'c2'), cle(o, PEINT_CLES, 'c3')];
  const F = cle(o, PEINT_CLES, 'fini');
  const cible = o.cible ?? peintCible(c);
  const w = debout(p, f, seed);
  const lean = sm(ts[0] - 10, ts[0] - 2, f) * (1 - sm(F, F + 8, f));
  const fin = sm(F, F + 8, f);
  // la pointe du pinceau : sur la face pendant un trait, levée entre deux
  const pt = (k: number, u: number): V3 => {
    const [a, b] = PEINT_TRAITS[k];
    return [cible[0] + lerp(a[0], b[0], u), cible[1] + lerp(a[1], b[1], u), cible[2] + 0.012];
  };
  const repos: V3 = [c * 0.5, 1.08, cible[2] + 0.3];
  const leve: V3 = [c * 0.5, 1.42, 0.25];
  let pointe: V3 = repos;
  let pose = 0; // 1 = le pinceau touche
  if (f < ts[0]) {
    const u = sm(ts[0] - 8, ts[0], f);
    pointe = mix3(repos, pt(0, 0), u);
    pointe[2] += 0.07 * Math.sin(Math.PI * u);
  } else if (f >= F) {
    pointe = mix3(pt(2, 1), leve, E.out(clamp((f - F) / 7, 0, 1)));
    pointe[1] += 0.03 * Math.sin((f - F) * 0.5) * fin;
  } else
    for (let k = 0; k < 3; k++) {
      const fin2 = k < 2 ? ts[k + 1] : F;
      if (f >= ts[k] && f < fin2) {
        if (f <= ts[k] + PEINT_TRAIT) {
          pointe = pt(k, E.inOut((f - ts[k]) / PEINT_TRAIT));
          pose = 1;
        } else {
          const u = E.inOut((f - ts[k] - PEINT_TRAIT) / Math.max(1, fin2 - ts[k] - PEINT_TRAIT));
          pointe = mix3(pt(k, 1), k < 2 ? pt(k + 1, 0) : pt(2, 1), u);
          pointe[2] += 0.09 * Math.sin(Math.PI * u) + (k === 2 ? 0.05 * u : 0);
        }
      }
    }
  const axe = unit(mix3([c * 0.55, 0.5, -0.62], [c * 0.15, 1, 0.1], fin)); // de la main vers les poils
  const main: V3 = [pointe[0] - axe[0] * PINCEAU.longueur, pointe[1] - axe[1] * PINCEAU.longueur, pointe[2] - axe[2] * PINCEAU.longueur];
  p.pos = [p.pos[0] + c * 0.1 * lean, 0, 0.05 * lean];
  p.hanche = 0.6 - 0.02 * lean + 0.004 * p.respire;
  pieds(p, [0.17 + (c > 0 ? 0.05 * lean : 0), 0, 0.05], [-0.17 + (c < 0 ? -0.05 * lean : 0), 0, -0.05]);
  p.torse = [13 * lean + 2 * pose + noise(seed + 'tx', f / 40), c * 7 * lean - c * 10 * fin + 2 * noise(seed + 'ty', f / 50), 1.5 * w - c * 12 * lean];
  p.sT = 1 + 0.02 * pose + 0.04 * bump(f, F, F + 8) + 0.008 * p.respire;
  couVers(p, c * 40 * lean + (o.tourne ?? 0) * fin + 3 * noise(seed + 'cy', f / 40), 9 * lean - 4 * fin + 5 * bump(f, F + 10, F + 18), -c * 7 * lean + 2 * noise(seed + 'cz', f / 44));
  p.bras[i] = brasSur(p, i, main, [c, -0.4, -0.6]);
  const pot: V3 = [p.pos[0] - c * 0.3, 0.93 + 0.01 * Math.sin(f * 0.3), 0.26];
  p.bras[j] = brasSur(p, j, pot, [-c, -0.8, -0.2]);
  p.expr = f >= F + 2 ? 'ravi' : 'concentre';
  p.bouche = f >= F + 2 ? 'dents' : pose ? 'langue' : 'neutre';
  p.regard = f >= F + 2 ? [0, 0] : [c, -1];
  for (const t of ts) if (f >= t + PEINT_TRAIT + 1 && f < t + PEINT_TRAIT + 3) p.paupiere = 2;
  p.chapeau = { dy: 0.02 * bump(f, F + 1, F + 9), rx: 3 * lean + wobble(f, F + 4, 6, 3, 6), rz: -c * 3 * lean };
  if (o.effets !== false) p.particules = ts.flatMap((t, k) => gerbe(f, t + PEINT_TRAIT, `${seed}goutte${k}`, { n: 4, o: pt(k, 1), etal: [0.02, 0.02, 0.01], vh: [0.2, 0.6], dir: [-40, 40], vy: [0.1, 0.9], g: 6, taille: [0.025, 0.045], couleurs: PEINTURE, vie: 10 }));
  const mP = pointsBras(p, i).main, mJ = pointsBras(p, j).main;
  p.reperes = { pinceauPointe: add(mP, [axe[0] * PINCEAU.longueur, axe[1] * PINCEAU.longueur, axe[2] * PINCEAU.longueur]), numero: cible };
  return fini(p, { pinceau: { p: mP, r: rotVers(axe) }, pot: { p: [mJ[0], mJ[1] - 0.1, mJ[2]], r: [0, 0, 0] } }, { parapluie: 'aucun' });
}

// ——— Le plan tenu à l'envers ———
/** lisPlan : penche = il penche la tête, retourne = il retourne le plan, ah = « ah ! » ; incline = inclinaison de la feuille (degrés au-dessus de l'horizontale). */
export const PLAN_CLES = { penche: 16, retourne: 38, ah: 47, incline: 60 };
export const PLAN_DUREE = 80;
/** Feuille du plan : largeur, hauteur, centre (repère du personnage). */
export const PLAN = { l: 0.62, h: 0.44, centre: [0, 1.02, 0.4] as V3 };
/** Angle du plan dans sa feuille (degrés) : 180 = à l'envers, 0 = à l'endroit. Déjà compris dans priseHumain('plan'). */
export function tourPlan(f: number, cles?: Record<string, number>): number {
  const Pn = cles?.penche ?? PLAN_CLES.penche, R = cles?.retourne ?? PLAN_CLES.retourne;
  const hesite = sm(Pn, Pn + 6, f) * (1 - sm(R - 4, R, f)) * 13 * Math.sin((f - Pn) * 0.42);
  return kf(f, [[R, 180], [R + 7, -16, E.inOut], [R + 11, 6], [R + 14, 0]]) + hesite;
}
function posePlan(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Pn = cle(o, PLAN_CLES, 'penche'), R = cle(o, PLAN_CLES, 'retourne'), A = cle(o, PLAN_CLES, 'ah');
  const inc = rad(cle(o, PLAN_CLES, 'incline'));
  const w = debout(p, f, seed);
  const tilt = kf(f, [[Pn - 8, 0], [Pn, 20, E.out], [R - 5, 30], [R + 5, -4, E.inOut], [R + 9, 0]]);
  const ah = sm(A - 1, A + 3, f);
  const hop = bump(f, A, A + 9);
  const coupOeil = bump(f, Pn - 12, Pn - 2); // il lève les yeux vers le chantier, puis revient au plan
  p.pos = [p.pos[0], 0.1 * hop, 0];
  p.hanche = 0.605 - 0.05 * bump(f, A - 5, A) - 0.04 * bump(f, A + 9, A + 14) + 0.004 * p.respire;
  pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.05]);
  p.s = 1 - 0.1 * bump(f, A - 5, A) + 0.13 * bump(f, A, A + 6) - 0.1 * bump(f, A + 9, A + 14);
  p.torse = [5 - 4 * ah + noise(seed + 'tx', f / 40), 2 * noise(seed + 'ty', f / 50), 1.5 * w + 0.35 * tilt];
  p.sT = 1 + 0.05 * ah * bump(f, A, A + 10) + 0.008 * p.respire;
  couVers(p, (o.tourne ?? 0) * ah + 3 * noise(seed + 'cy', f / 40), 19 - 22 * coupOeil - 25 * ah + 6 * bump(f, A + 12, A + 20), tilt);
  // la feuille : elle saute et tourne dans ses mains
  const spin = tourPlan(f, o.cles);
  const vol = bump(f, R, R + 8);
  const C: V3 = [PLAN.centre[0] + p.pos[0], PLAN.centre[1] + p.pos[1] + 0.11 * vol + 0.004 * p.respire, PLAN.centre[2]];
  const eu: V3 = [0, Math.sin(inc), Math.cos(inc)];
  const wg = rad(f < R ? spin - 180 : f > R + 7 ? spin : 0);
  const a = PLAN.l / 2 - 0.03 + 0.09 * vol;
  const mG: V3 = [C[0] + a * Math.cos(wg), C[1] - a * Math.sin(wg) * eu[1] - 0.06 * vol, C[2] - a * Math.sin(wg) * eu[2]];
  const mD: V3 = [C[0] - a * Math.cos(wg), C[1] + a * Math.sin(wg) * eu[1] - 0.06 * vol, C[2] + a * Math.sin(wg) * eu[2]];
  p.bras = [brasSur(p, 0, mG, [1, -0.8, -0.3]), brasSur(p, 1, mD, [-1, -0.8, -0.3])];
  p.expr = f < A ? 'perplexe' : f < A + 7 ? 'idee' : 'ravi';
  p.bouche = f < Pn ? 'neutre' : f < A ? 'moue' : f < A + 7 ? 'O' : 'dents';
  const lit = Math.floor(f / 7) % 3 - 1;
  p.regard = coupOeil > 0.5 ? [0, 1] : f < A ? [lit, -1] : [0, f < A + 16 ? 1 : 0];
  if ((f >= R - 3 && f < R) || (f >= A + 16 && f < A + 19)) p.paupiere = 2;
  p.chapeau = { dy: 0.09 * bump(f, A + 2, A + 13), rx: -8 * bump(f, A + 2, A + 13) + wobble(f, A + 13, 8, 3, 6), rz: -0.25 * tilt };
  p.pagne = 4 + 22 * bump(f, A + 5, A + 13);
  if (o.effets !== false) p.particules = gerbe(f, A + 9, seed + 'pose', { n: 7, o: [0, 0.04, 0.02], etal: [0.2, 0.02, 0.14], vh: [0.4, 1.0], vy: [0.2, 0.7], g: 1.4, frein: 3.5, taille: [0.04, 0.075], couleurs: POUSSIERE, vie: 16 });
  p.reperes = { planG: mG, planD: mD };
  return fini(p, { plan: { p: C, r: [-(90 - deg(inc)), 180, spin] } }, { parapluie: 'bras' });
}

// ——— Chercher un bloc ———
/** chercheBloc : un = il regarde du côté opposé, deux = il regarde du côté `cote`, trouve = il l'a vu (doigt tendu). */
export const CHERCHE_CLES = { un: 6, deux: 26, trouve: 46 };
export const CHERCHE_DUREE = 70;
function poseCherche(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const U = cle(o, CHERCHE_CLES, 'un'), D = cle(o, CHERCHE_CLES, 'deux'), Tr = cle(o, CHERCHE_CLES, 'trouve');
  const amp = o.tourne ?? 62;
  const w = debout(p, f, seed);
  const lacet = kf(f, [[U - 5, 0], [U - 1, c * 9, E.out], [U + 6, -c * amp, E.out], [D - 5, -c * amp], [D - 1, -c * (amp + 8), E.out], [D + 7, c * amp, E.inOut], [Tr - 2, c * amp], [Tr + 4, c * (amp - 12)]]);
  const trouve = sm(Tr - 1, Tr + 3, f);
  const hop = bump(f, Tr, Tr + 8);
  const pointes = sm(U - 2, U + 4, f) * (1 - trouve); // sur la pointe des pieds pour mieux voir
  p.pos = [p.pos[0], 0.08 * hop + 0.045 * pointes, 0];
  p.hanche = 0.605 - 0.05 * bump(f, Tr - 4, Tr) - 0.04 * bump(f, Tr + 8, Tr + 13) + 0.004 * p.respire;
  pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.05], 26 * pointes, 26 * pointes);
  p.s = 1 + 0.04 * pointes - 0.09 * bump(f, Tr - 4, Tr) + 0.12 * bump(f, Tr, Tr + 6) - 0.09 * bump(f, Tr + 8, Tr + 13);
  p.torse = [3 + noise(seed + 'tx', f / 40) - 4 * trouve, 0.38 * lacet, 1.5 * w + 0.05 * lacet];
  p.sT = 1 + 0.03 * pointes + 0.008 * p.respire;
  couVers(p, lacet + 4 * Math.sin(f * 0.5) * (1 - trouve), 2 + 3 * Math.sin(f * 0.33) * (1 - trouve) - 4 * trouve, 0.06 * lacet);
  // main en visière du côté où il regarde ; l'autre poing sur la hanche ; puis le doigt tendu
  const visiere = (k: 0 | 1) => brasSur(p, k, teteA(p, [(k === 0 ? 1 : -1) * 0.13, 0.12, T / 2 + 0.11]), [k === 0 ? 1 : -1, 0.5, 0.1]);
  const repos = (k: 0 | 1) => poingHanche(p, k);
  const enVis = sm(U - 3, U + 3, f);
  const change = sm(D - 3, D + 4, f);
  p.bras[j] = mixBras(brasRepos(-c, 0, 7), mixBras(visiere(j), repos(j), change), enVis);
  p.bras[i] = mixBras(brasRepos(c, 0, 7), mixBras(repos(i), visiere(i), change), enVis);
  if (trouve > 0) p.bras[i] = mixBras(p.bras[i], brasSur(p, i, [c * 1.3, 1.12 + 0.03 * Math.sin(f * 0.7), 0.35], [c, -0.6, -0.5], true), clamp(kf(f, [[Tr - 1, 0], [Tr + 4, 1.1, E.out], [Tr + 7, 1]]), 0, 1));
  p.expr = f < Tr ? 'perplexe' : f < Tr + 6 ? 'idee' : 'ravi';
  p.bouche = f < Tr ? 'moue' : f < Tr + 6 ? 'O' : 'dents';
  p.regard = f < Tr ? [Math.sign(lacet) || 0, 0] : [c, 0];
  if ((f >= D - 2 && f < D + 1) || (f >= Tr - 3 && f < Tr)) p.paupiere = 2;
  p.chapeau = { dy: 0.06 * bump(f, Tr + 2, Tr + 12), rx: wobble(f, Tr + 12, 7, 3, 6), rz: -0.04 * lacet + wobble(f, D + 7, -c * 5, 2.6, 6) };
  p.pagne = 3 + 0.25 * Math.abs(kf(f, [[D - 1, 0], [D + 3, 40], [D + 9, 0]])) + 18 * bump(f, Tr + 4, Tr + 12);
  if (o.effets !== false) p.particules = gerbe(f, Tr + 8, seed + 'pose', { n: 6, o: [0, 0.04, 0.02], etal: [0.2, 0.02, 0.14], vh: [0.4, 1.0], vy: [0.2, 0.7], g: 1.4, frein: 3.5, taille: [0.04, 0.075], couleurs: POUSSIERE, vie: 16 });
  return fini(p, {}, { parapluie: 'bras' });
}

// ——— Porter un bloc ———
/** porteBloc : durée d'un pas (images), longueur d'un pas, vitesse (blocs par image) le long de +Z. */
export const PORTE_PAS = 14;
export const PORTE_LONGUEUR = 0.3;
export const PORTE_VITESSE = PORTE_LONGUEUR / PORTE_PAS;
/** porteBloc : prend = image où le bloc est soulevé (0 = il le porte déjà ; avant, il s'accroupit et l'empoigne au sol), arret = il s'immobilise. */
export const PORTE_CLES = { prend: 0, arret: 100000 };
/** Bloc porté : cotes, centre quand il est porté et quand il attend au sol (repère du personnage). */
export const BLOC_PORTE = { l: 1, h: 0.5, p: 0.5, centre: [0, 0.95, 0.34] as V3, sol: [0, 0.25, 0.6] as V3 };
const PORTE_TAU = 5;
/** Avance (blocs, le long de son +Z) du porteur. */
export function avancePorte(f: number, o: OptionsAction = {}): number {
  const v = PORTE_VITESSE * (o.allure ?? 1);
  const Pr = cle(o, PORTE_CLES, 'prend'), A = cle(o, PORTE_CLES, 'arret');
  const t = Math.min(f, A) - Pr;
  return t <= 0 ? 0 : v * (t - PORTE_TAU * (1 - Math.exp(-t / PORTE_TAU)));
}
/** Mains serrées sur les deux bouts du bloc. */
const mainsBloc = (B: V3): [V3, V3] => [
  [B[0] + BLOC_PORTE.l / 2 + 0.055, B[1] + 0.03, B[2]],
  [B[0] - BLOC_PORTE.l / 2 - 0.055, B[1] + 0.03, B[2]],
];
function posePorte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Pr = cle(o, PORTE_CLES, 'prend'), A = cle(o, PORTE_CLES, 'arret');
  const a = o.allure ?? 1;
  const L = PORTE_LONGUEUR * Math.min(1.3, a);
  const dist = avancePorte(f, o);
  const marche = f >= Pr ? sm(Pr, Pr + 6, f) * (1 - sm(A - 2, A + 5, f)) : 0;
  const ph = frac(dist / (2 * PORTE_LONGUEUR * a));
  // soulever : il s'accroupit, empoigne, pousse sur les jambes
  const lev = Pr > 0 ? kf(f, [[Pr * 0.5, 0], [Pr, 1, E.inOut]]) : 1;
  const accroupi = Pr > 0 ? kf(f, [[0, 0], [Pr * 0.38, 1, E.inOut], [Pr * 0.55, 1], [Pr, 0, E.inOut]]) : 0;
  const arrache = Pr > 0 ? bump(f, Pr * 0.5, Pr + 3) : 0;
  const pied = (u: number): { z: number; y: number; a: number } => {
    if (u < 0.55) return { z: L / 2 - L * (u / 0.55), y: 0, a: 0 };
    const t = (u - 0.55) / 0.45;
    return { z: -L / 2 + L * E.inOut(t), y: 0.07 * Math.sin(Math.PI * t), a: 18 * Math.sin(Math.PI * t) };
  };
  const g = pied(ph), d = pied((ph + 0.5) % 1);
  const s1 = Math.sin(2 * Math.PI * ph), s2 = Math.sin(4 * Math.PI * ph);
  p.pos = [0.04 * s1 * marche, 0, 0];
  p.hanche = lerp(0.555, 0.36, accroupi) + 0.02 * Math.abs(s1) * marche + 0.004 * p.respire;
  pieds(p, [0.17, g.y * marche, g.z * marche + 0.04 * (1 - marche)], [-0.17, d.y * marche, d.z * marche - 0.04 * (1 - marche)], g.a * marche, d.a * marche);
  p.s = 1 + 0.03 * s2 * marche - 0.05 * arrache;
  p.torse = [lerp(-3, 44, accroupi) + 2.5 * s2 * marche + noise(seed + 'tx', f / 30), -6 * Math.cos(2 * Math.PI * ph) * marche, 5.5 * s1 * marche];
  p.sT = 1 - 0.05 * arrache + 0.03 * Math.sin(4 * Math.PI * ph + 1) * marche + 0.01 * p.respire;
  couVers(p, (o.tourne ?? 0) + 4 * noise(seed + 'cy', f / 30), lerp(-6, 16, accroupi) + 3 * Math.sin(4 * Math.PI * ph - 0.8) * marche, -4 * s1 * marche);
  // le bloc : du sol aux bras ; il ballotte un temps après le corps
  const B = mix3(BLOC_PORTE.sol, BLOC_PORTE.centre, lev);
  B[0] += 0.03 * Math.sin(2 * Math.PI * ph - 0.6) * marche;
  B[1] += 0.022 * Math.sin(4 * Math.PI * ph - 1.1) * marche + 0.05 * Math.sin(Math.PI * lev) * (Pr > 0 ? 1 : 0);
  const [mg, md] = mainsBloc(B);
  const tient = Pr > 0 ? sm(Pr * 0.2, Pr * 0.42, f) : 1;
  p.bras = [mixBras(brasRepos(1, 0, 9), brasSur(p, 0, mg, [1, -0.5, -0.5]), tient), mixBras(brasRepos(-1, 0, 9), brasSur(p, 1, md, [-1, -0.5, -0.5]), tient)];
  const souffle = Math.floor(f / 11) % 2 === 1;
  p.joues = lev < 1 ? arrache : souffle ? 0.8 : 0;
  p.expr = lev < 1 ? (arrache > 0.2 ? 'gonfle' : 'effort') : souffle ? 'gonfle' : 'effort';
  p.bouche = p.expr === 'gonfle' ? 'boude' : 'serre';
  p.regard = lev < 0.5 ? [0, -1] : [0, 0];
  p.chapeau = { dy: 0.012 * Math.max(0, Math.sin(4 * Math.PI * ph - 1.3)) * marche, rx: 3 * Math.sin(4 * Math.PI * ph - 1) * marche + 5 * accroupi, rz: 3 * Math.sin(2 * Math.PI * ph - 0.7) * marche };
  if (o.effets !== false && marche > 0.3) {
    const parts: Particule[] = [];
    for (let k = Math.max(1, Math.floor(f) - 12); k <= f; k++) {
      const u0 = frac(avancePorte(k - 1, o) / (2 * PORTE_LONGUEUR * a)), u1 = frac(avancePorte(k, o) / (2 * PORTE_LONGUEUR * a));
      const pose1 = u1 < u0, pose2 = u0 < 0.5 && u1 >= 0.5;
      if (pose1 || pose2) parts.push(...gerbe(f, k, `${seed}pp${k}`, { n: 4, o: [pose1 ? 0.17 : -0.17, 0.03, avancePorte(k, o) + 0.12], etal: [0.06, 0.01, 0.06], vh: [0.2, 0.6], vy: [0.15, 0.5], g: 1.2, frein: 4, taille: [0.04, 0.07], couleurs: POUSSIERE, vie: 12 }));
    }
    p.particules = parts;
  }
  return fini(p, { bloc: { p: B, r: [lerp(0, -3, lev) + 2 * s2 * marche, 0, 3.5 * Math.sin(2 * Math.PI * ph - 0.6) * marche] } }, { parapluie: 'bras' });
}

// ——— Caler le bloc ———
/** caleBloc : pose = il pose le bloc devant sa place, pousse = il prend son élan et pousse, clic = le bloc est calé, fier = il s'est épousseté les mains, content. */
export const CALE_CLES = { pose: 10, pousse: 22, clic: 27, fier: 42 };
export const CALE_DUREE = 76;
/** Centre final du bloc calé (repère du personnage) et course de la poussée finale (le long de +Z). */
export const CALE_CIBLE: V3 = [0, 0.25, 0.85];
export const CALE_COURSE = 0.2;
function poseCale(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Po = cle(o, CALE_CLES, 'pose'), Pu = cle(o, CALE_CLES, 'pousse'), C = cle(o, CALE_CLES, 'clic'), Fi = cle(o, CALE_CLES, 'fier');
  const cible = o.cible ?? CALE_CIBLE;
  const w = debout(p, f, seed);
  const bas = clamp((1.05 - cible[1]) / 0.8, 0, 1); // 1 = bloc au sol (il se plie en deux), 0 = à hauteur de poitrine
  const avant: V3 = [cible[0], cible[1], cible[2] - CALE_COURSE];
  const descend = kf(f, [[0, 0], [Po, 1, E.inOut]]);
  const pousse = kf(f, [[Pu, 0], [C, 1.07, E.in], [C + 3, 1]]);
  const elan = bump(f, Pu - 6, Pu);
  const plie = Math.max(descend * (1 - sm(Po + 2, Pu - 3, f) * 0.45), sm(Pu - 2, Pu + 2, f)) * (1 - sm(C + 2, C + 9, f));
  const fier = sm(Fi - 4, Fi + 4, f);
  p.pos = [p.pos[0], 0.05 * bump(f, C + 2, C + 9), 0.12 * sm(Pu, C, f) * (1 - sm(C + 3, C + 10, f)) - 0.05 * elan];
  p.hanche = lerp(0.605, lerp(0.56, 0.35, bas), plie) + 0.004 * p.respire;
  pieds(p, [0.17, 0, 0.1], [-0.17, 0, -0.08]);
  p.s = 1 - 0.07 * bump(f, Po - 1, Po + 5) + 0.07 * bump(f, C, C + 6) + wobble(f, C + 8, 0.025, 3, 6);
  p.torse = [lerp(-3, lerp(10, 40, bas), plie) - 8 * elan + 9 * bump(f, Pu, C + 2) - 6 * fier + noise(seed + 'tx', f / 40), 2 * noise(seed + 'ty', f / 50), 1.5 * w];
  p.sT = 1 - 0.06 * elan + 0.06 * bump(f, Pu, C + 3) + 0.04 * fier + 0.008 * p.respire;
  couVers(p, (o.tourne ?? 0) * fier + 3 * noise(seed + 'cy', f / 40), lerp(-4, lerp(8, 24, bas), plie) - 4 * fier + 6 * bump(f, Fi + 6, Fi + 14), 2 * noise(seed + 'cz', f / 44));
  // le bloc : des bras à sa place ; posé, puis poussé d'un coup
  const B = f < Pu ? mix3(BLOC_PORTE.centre, avant, descend) : ([avant[0], avant[1], avant[2] + CALE_COURSE * pousse] as V3);
  if (f < Po) B[1] += 0.1 * Math.sin(Math.PI * descend) * bas;
  B[1] += Math.abs(wobble(f, Po, 0.018, 4, 9));
  const [mg, md] = mainsBloc(B);
  const paume = (sx: number): V3 => [B[0] + sx * 0.2, B[1] + 0.06, B[2] - BLOC_PORTE.p / 2 - 0.05 - 0.14 * elan];
  const surBouts = 1 - sm(Po + 1, Po + 6, f);
  const lache = sm(C + 2, C + 8, f);
  // après le clic : il se frotte les mains (deux claques), puis poings sur les hanches
  const nC = f - (C + 8);
  const clap: V3 = [p.pos[0], 1.02 + p.pos[1], 0.3];
  const ecart = 0.06 + 0.1 * Math.abs(Math.sin((nC * Math.PI) / 6));
  const mainFin = (k: 0 | 1): BrasPose => mixBras(brasSur(p, k, [clap[0] + (k === 0 ? 1 : -1) * ecart, clap[1] + (k === 0 ? 0.02 : -0.02) * Math.sin(nC), clap[2]], [k === 0 ? 1 : -1, -0.7, -0.2]), poingHanche(p, k), fier);
  p.bras = ([0, 1] as const).map((k) => {
    const sx = k === 0 ? 1 : -1;
    const surBloc = mixBras(brasSur(p, k, paume(sx), [sx, -0.6, -0.5]), brasSur(p, k, k === 0 ? mg : md, [sx, -0.5, -0.5]), surBouts);
    return mixBras(surBloc, mainFin(k), lache);
  }) as [BrasPose, BrasPose];
  p.expr = f < Po ? 'effort' : f < Pu - 4 ? 'concentre' : f < C + 2 ? 'effort' : 'ravi';
  p.bouche = f < Po ? 'serre' : f < Pu - 4 ? 'langue' : f < C + 2 ? 'serre' : 'dents';
  p.regard = fier > 0.5 ? [0, 0] : [0, -1];
  if (f >= C && f < C + 3) p.paupiere = 2;
  p.chapeau = { dy: 0.05 * bump(f, C + 2, C + 11), rx: 5 * plie + wobble(f, C + 2, 8, 3, 6), rz: 0 };
  p.pagne = 4 + 20 * bump(f, Pu + 1, C + 6);
  if (o.effets !== false)
    p.particules = [
      ...gerbe(f, Po, seed + 'pose', { n: 8, o: [B[0], avant[1] - BLOC_PORTE.h / 2 + 0.03, avant[2]], etal: [0.45, 0.01, 0.2], vh: [0.3, 0.9], vy: [0.2, 0.6], g: 1.2, frein: 4, taille: [0.045, 0.08], couleurs: POUSSIERE, vie: 15 }),
      ...gerbe(f, C, seed + 'clic', { n: 10, o: [cible[0], cible[1] + BLOC_PORTE.h / 2, cible[2] + BLOC_PORTE.p / 2], etal: [0.45, 0.03, 0.02], vh: [0.5, 1.4], vy: [0.8, 2.0], g: 8, taille: [0.03, 0.055], couleurs: ETINCELLE, vie: 10 }),
      ...gerbe(f, C, seed + 'clicp', { n: 8, o: [cible[0], cible[1] - BLOC_PORTE.h / 2 + 0.03, cible[2]], etal: [0.5, 0.01, 0.25], vh: [0.4, 1.0], vy: [0.2, 0.7], g: 1.2, frein: 4, taille: [0.045, 0.08], couleurs: GRANIT, vie: 16 }),
    ];
  return fini(p, { bloc: { p: B, r: [f < Po ? -3 * (1 - descend) : wobble(f, C, 2.5, 5, 9), 0, 0] } }, { parapluie: 'bras' });
}

// ——— Se pencher par-dessus le parapet ———
/** Parapet supposé par regardeParapet : sa face intérieure à `z` devant le pivot, sa hauteur, son épaisseur (cotes du contrat). */
export const PARAPET = { z: 0.3, h: 0.6, e: 0.4 };
/** regardeParapet : penche = il se penche, cherche = main en visière, il cherche l'eau, releve = il se redresse, gratte = il se gratte la tête. */
export const PARAPET_CLES = { penche: 8, cherche: 22, releve: 72, gratte: 84 };
export const PARAPET_DUREE = 130;
function poseParapet(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const Pe = cle(o, PARAPET_CLES, 'penche'), Ch = cle(o, PARAPET_CLES, 'cherche'), Re = cle(o, PARAPET_CLES, 'releve'), Gr = cle(o, PARAPET_CLES, 'gratte');
  const w = debout(p, f, seed);
  const pen = kf(f, [[Pe - 6, 0], [Pe - 1, -0.1, E.out], [Pe + 9, 1.08, E.out], [Pe + 14, 1], [Re, 1], [Re + 9, 0, E.inOut]]) + 0.3 * bump(f, Gr + 26, Gr + 40);
  const cherche = sm(Ch - 3, Ch + 3, f) * (1 - sm(Re - 4, Re + 2, f));
  const scan = Math.sin(((f - Ch) * 2 * Math.PI) / 30);
  const gratte = sm(Gr - 4, Gr + 3, f);
  const patte = sm(Ch, Ch + 8, f) * (1 - sm(Re - 3, Re + 5, f)); // une jambe se lève derrière lui
  const pk = clamp(pen, 0, 1.1);
  p.pos = [p.pos[0], 0, 0.11 * pk];
  p.hanche = 0.605 - 0.02 * pk + 0.004 * p.respire;
  pieds(p, [0.16, c > 0 ? 0 : 0.2 * patte, 0.05 + 0.11 * pk - (c > 0 ? 0 : 0.3 * patte)], [-0.16, c > 0 ? 0.2 * patte : 0, -0.05 + 0.11 * pk - (c > 0 ? 0.3 * patte : 0)], c > 0 ? 24 * pk : 50 * patte, c > 0 ? 50 * patte : 24 * pk);
  p.s = 1 + 0.04 * bump(f, Pe - 5, Pe + 2) + wobble(f, Re + 9, 0.03, 3, 6);
  p.torse = [5 + 55 * pk + 2 * scan * cherche + noise(seed + 'tx', f / 40), 10 * scan * cherche + 2 * noise(seed + 'ty', f / 50), 1.5 * w + 3 * scan * cherche];
  p.sT = 1 + 0.045 * gratte * Math.sin(f * 0.21) + 0.008 * p.respire;
  couVers(p, 32 * scan * cherche + (o.tourne ?? 0) * gratte * (1 - bump(f, Gr + 26, Gr + 40)) + 3 * noise(seed + 'cy', f / 40), 42 * pk - 4 * gratte + 3 * Math.sin(f * 0.4) * cherche, 5 * scan * cherche + c * 7 * gratte);
  // une main sur le parapet, l'autre en visière ; puis il se gratte la tête, l'autre main ouverte (« ben alors ? »)
  const appui = (sx: number): V3 => [sx * 0.3, PARAPET.h + 0.06, PARAPET.z + 0.2];
  const surParapet = (k: 0 | 1) => mixBras(brasRepos(k === 0 ? 1 : -1, 0, 7), brasSur(p, k, appui(k === 0 ? 1 : -1), [k === 0 ? 1 : -1, -0.2, -0.8]), clamp(pk, 0, 1));
  const visiere = brasSur(p, i, teteA(p, [c * 0.12, 0.12, T / 2 + 0.11]), [c, 0.5, 0.1]);
  const gr = brasSur(p, i, teteA(p, [c * (0.38 + 0.03 * Math.sin(f * 1.3)), 0.27 + 0.035 * Math.cos(f * 1.3), 0.04]), [c, 0.3, -0.5]);
  p.bras[i] = mixBras(mixBras(surParapet(i), visiere, cherche), gr, gratte);
  p.bras[j] = mixBras(surParapet(j), brasFK([-14 + 5 * Math.sin(f * 0.21), 0, -c * 24], -74), gratte * (1 - bump(f, Gr + 26, Gr + 40)));
  p.expr = f < Ch ? 'ravi' : f < Ch + 14 ? 'neutre' : f < Re ? 'inquiet' : 'perplexe';
  p.bouche = f < Ch ? 'dents' : f < Ch + 14 ? 'neutre' : f < Re ? (Math.floor(f / 9) % 2 ? 'O' : 'ondule') : 'moue';
  p.regard = cherche > 0.5 ? [Math.round(scan), -1] : gratte > 0.5 ? [0, bump(f, Gr + 26, Gr + 40) > 0.3 ? -1 : 0] : [0, -1];
  if ((f >= Re + 2 && f < Re + 5) || (f >= Gr + 14 && f < Gr + 17) || (f >= Gr + 20 && f < Gr + 23)) p.paupiere = 2;
  p.chapeau = { dy: 0.03 * gratte + 0.012 * gratte * Math.sin(f * 1.3), rx: 7 * gratte + 2 * gratte * Math.sin(f * 1.3) - 3 * pk, rz: c * (10 + 2.5 * Math.sin(f * 1.3)) * gratte };
  p.pagne = 6 * pk * Math.sin(f * 0.3) + 4;
  return fini(p, {}, { parapluie: 'bras', parapluieCote: (-c) as 1 | -1 });
}

// ——— Sauter de joie ———
/** sauteJoie : premier décollage, période, durée en l'air (images). `instants` = images des décollages. */
export const SAUT_PREMIER = 10;
export const SAUT_PERIODE = 25;
export const SAUT_AIR = 13;
/** Images (locales) des décollages ; il retombe SAUT_AIR images plus tard. */
export const sautsJoie = (f: number, instants?: number[], periode = SAUT_PERIODE) => instantsDe(instants, SAUT_PREMIER, periode, f);
function poseSaut(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const ts = sautsJoie(f, o.instants, o.periode);
  let k = -1;
  for (let n = 0; n < ts.length; n++) if (f >= ts[n] - 6) k = n;
  const t = k >= 0 ? ts[k] : 100000;
  const u = clamp((f - t) / SAUT_AIR, 0, 1);
  const enLair = f > t && f < t + SAUT_AIR;
  const crouch = Math.max(bump(f, t - 7, t + 1), 0);
  const tPrec = k > 0 ? ts[k - 1] : -100000;
  const tDernier = f >= t + SAUT_AIR ? t : tPrec; // dernier atterrissage
  const nA = f - (tDernier + SAUT_AIR);
  const amorti = nA >= 0 ? Math.exp(-nA / 4) * Math.max(0, Math.cos(nA * 0.5)) : 0;
  const haut = [0.5, 0.4, 0.56][((k % 3) + 3) % 3];
  const saut = enLair ? haut * Math.sin(Math.PI * u) ** 0.85 : 0;
  const vrille = k % 3 === 1 && enLair ? 360 * E.inOut(u) : 0; // le deuxième saut : un tour complet
  const ciseau = k % 3 === 2; // le troisième : jambes écartées
  p.pos = [0, saut, 0];
  p.rot = [0, vrille + 9 * Math.sin(f * 0.27) * (enLair ? 0 : 1), enLair ? 5 * Math.sin(Math.PI * u * 2) : 0];
  const pli = Math.max(crouch, amorti);
  p.hanche = enLair ? 0.5 : 0.605 - 0.17 * pli;
  if (enLair) {
    const tuck = Math.sin(Math.PI * u);
    pieds(p, [0.16 + (ciseau ? 0.22 * tuck : 0), saut + 0.2 * tuck * (ciseau ? 0.4 : 1), 0.04 + (ciseau ? 0 : 0.1 * tuck)], [-0.16 - (ciseau ? 0.22 * tuck : 0), saut + 0.13 * tuck * (ciseau ? 0.6 : 1), -0.04 - (ciseau ? 0 : 0.16 * tuck)], 30 * tuck, 40 * tuck);
  } else pieds(p, [0.17, 0, 0.05], [-0.17, 0, -0.05]);
  p.s = 1 - 0.16 * crouch + 0.19 * bump(f, t, t + 6) - 0.19 * amorti + wobble(f, tDernier + SAUT_AIR + 4, 0.03, 3, 6);
  p.torse = [16 * pli - (enLair ? 9 : 4) + noise(seed + 'tx', f / 30), 4 * noise(seed + 'ty', f / 40), 5 * Math.sin(f * 0.27)];
  p.sT = 1 - 0.05 * crouch + 0.06 * (enLair ? 1 : 0) + 0.008 * p.respire;
  couVers(p, (enLair ? 0 : (o.tourne ?? 0)) + 6 * noise(seed + 'cy', f / 30), -4 + 12 * pli, -4 * Math.sin(f * 0.27));
  // bras au ciel, poings qui s'agitent ; ils partent en arrière à chaque élan
  const leve = 1 - crouch;
  const bras = (sx: number, ph: number): BrasPose => {
    const x = lerp(46, -166 + 13 * Math.sin(f * 0.85 + ph), leve);
    return brasFK([x, 0, sx * lerp(12, 27 + 8 * Math.sin(f * 0.43 + ph), leve)], -8 - lerp(12, 22 * Math.max(0, Math.sin(f * 0.85 + ph + 1)), leve));
  };
  p.bras = [bras(1, 0), bras(-1, 1.9)];
  p.expr = crouch > 0.5 ? 'ravi' : 'joie';
  p.bouche = crouch > 0.5 ? 'dents' : Math.floor(f / 5) % 3 === 2 ? 'dents' : 'rire';
  p.regard = [0, enLair ? 1 : 0];
  // le chapeau décolle un temps après lui, se dandine en l'air (le dessus vers l'avant) et retombe sur la tête ; la cravate vole
  const tc = f - (t + 2);
  const vol = clamp(tc / (SAUT_AIR + 5), 0, 1);
  const enVol = tc > 0 && vol < 1;
  p.chapeau = { dy: (enVol ? 0.34 * Math.sin(Math.PI * vol) : 0) + Math.abs(wobble(f, tDernier + SAUT_AIR + 7, 0.035, 3, 7)), rx: (enVol ? 10 + 24 * Math.sin(Math.PI * vol) : 0) + wobble(f, tDernier + SAUT_AIR + 7, 9, 3, 6), rz: enVol ? 16 * Math.sin(2 * Math.PI * vol) : 0, ry: enVol ? 24 * Math.sin(2 * Math.PI * vol) : 0 };
  p.pagne = 8 + 95 * bump(f, t + SAUT_AIR * 0.35, t + SAUT_AIR + 5) + wobble(f, tDernier + SAUT_AIR + 5, 18, 2.4, 5);
  if (o.effets !== false) {
    const parts: Particule[] = [];
    for (const tt of ts) {
      parts.push(...gerbe(f, tt + SAUT_AIR, `${seed}at${tt}`, { n: 12, o: [0, 0.04, 0.02], etal: [0.25, 0.02, 0.18], vh: [0.6, 1.4], vy: [0.3, 0.9], g: 1.2, frein: 3.5, taille: [0.05, 0.095], couleurs: POUSSIERE, vie: 20 }));
      parts.push(...gerbe(f, tt, `${seed}dec${tt}`, { n: 5, o: [0, 0.04, 0], etal: [0.2, 0.02, 0.14], vh: [0.3, 0.8], vy: [0.2, 0.6], g: 1.2, frein: 4, taille: [0.04, 0.07], couleurs: POUSSIERE, vie: 12 }));
    }
    p.particules = parts;
  }
  return fini(p, {}, { parapluie: 'canne' });
}

// ——— Accrocher un écriteau ———
/** accrocheEcriteau : leve = il lève l'écriteau, accroche = il le pend au clou, redresse = il le remet droit du bout du doigt, recule = il recule pour juger. */
export const ACCROCHE_CLES = { leve: 6, accroche: 20, redresse: 34, recule: 48 };
export const ACCROCHE_DUREE = 84;
/** Gabarit supposé de l'écriteau (il pend SOUS son point d'accroche) et clou par défaut (repère du personnage ; mur à z ≈ 0,55). */
export const ECRITEAU = { l: 0.7, h: 0.42 };
export const accrocheCible = (cote: 1 | -1 = 1): V3 => [cote * 0.32, 1.3, 0.52];
/** Angle de l'écriteau pendu (degrés, autour de l'axe du mur ; > 0 = sens trigonométrique vu de face +Z) : balancement, puis de travers, puis redressé. */
export function penduleEcriteau(f: number, cles?: Record<string, number>, cote: 1 | -1 = 1): number {
  const A = cles?.accroche ?? ACCROCHE_CLES.accroche, Rd = cles?.redresse ?? ACCROCHE_CLES.redresse;
  if (f < A) return 0;
  return -cote * (kf(f, [[A, 0], [A + 4, 9, E.out], [Rd + 1, 9], [Rd + 5, -3, E.out], [Rd + 9, 1], [Rd + 12, 0]]) + wobble(f, A, 13, 2.2, 4.5) * (f < Rd ? 1 : 0));
}
function poseAccroche(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? 1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const L = cle(o, ACCROCHE_CLES, 'leve'), A = cle(o, ACCROCHE_CLES, 'accroche'), Rd = cle(o, ACCROCHE_CLES, 'redresse'), Rc = cle(o, ACCROCHE_CLES, 'recule');
  const clou = o.cible ?? accrocheCible(c);
  const w = debout(p, f, seed);
  const pres = sm(L - 2, L + 8, f) * (1 - sm(Rc, Rc + 9, f));
  const recul = kf(f, [[Rc, 0], [Rc + 9, 1, E.out]]);
  const monte = kf(f, [[L, 0], [A - 4, 1, E.out]]);
  const pend = kf(f, [[A - 4, 0], [A, 1, E.in]]);
  p.pos = [p.pos[0], 0.035 * monte * (1 - pend) + 0.03 * bump(f, Rc, Rc + 9), 0.1 * pres - 0.2 * recul];
  p.hanche = 0.605 - 0.03 * bump(f, A - 1, A + 5) + 0.004 * p.respire;
  const pg = kf(f, [[Rc, 0], [Rc + 6, 1, E.out]]), pd = kf(f, [[Rc + 3, 0], [Rc + 9, 1, E.out]]);
  pieds(p, [0.16, 0.05 * bump(f, Rc, Rc + 6), 0.05 + 0.1 * pres - 0.2 * pg], [-0.16, 0.05 * bump(f, Rc + 3, Rc + 9), -0.05 + 0.1 * pres - 0.2 * pd], 18 * monte * (1 - pend), 18 * monte * (1 - pend));
  p.s = 1 + 0.05 * monte * (1 - pend) - 0.05 * bump(f, A, A + 5);
  p.torse = [7 * pres - 5 * recul + noise(seed + 'tx', f / 40), c * 9 * pres + 2 * noise(seed + 'ty', f / 50), 1.5 * w - c * 4 * pres];
  p.sT = 1 + 0.04 * monte * (1 - pend) + 0.008 * p.respire;
  const juge = sm(Rc + 4, Rc + 12, f);
  const camera = sm(Rc + 22, Rc + 30, f);
  couVers(p, c * 14 * pres * (1 - camera) + c * 10 * juge * (1 - camera) + (o.tourne ?? 0) * camera + 2 * noise(seed + 'cy', f / 40), -9 * pres - 5 * juge * (1 - camera) + 7 * bump(f, Rc + 14, Rc + 21), c * 11 * juge * (1 - camera));
  // l'écriteau : pendu à sa main, levé au-dessus du clou, lâché dessus
  const porte: V3 = [c * 0.42, 0.8 + 0.012 * Math.sin(f * 0.3), 0.18];
  const haut: V3 = [clou[0], clou[1] + 0.1, clou[2] - 0.07];
  const K = f < A ? mix3(mix3(porte, haut, monte), clou, pend) : clou;
  if (f < A) K[1] += 0.05 * Math.sin(Math.PI * monte) * (1 - pend);
  const psi = penduleEcriteau(f, o.cles, c);
  const balance = f < A ? 7 * Math.sin(f * 0.3) * (1 - monte) + 12 * Math.sin(Math.PI * monte) : 0; // il se balance sous la main
  // la main : tient le haut de l'écriteau, lâche, puis pousse le coin du bas du bout du doigt
  const tient = brasSur(p, i, [K[0], K[1] + 0.04, K[2] - 0.05], [c, -0.5, -0.6]);
  const coin: V3 = [clou[0] + c * (ECRITEAU.l / 2 - 0.02), clou[1] - ECRITEAU.h - 0.02 + 0.06 * sm(Rd, Rd + 5, f), clou[2] - 0.1];
  const doigt = brasSur(p, i, coin, [c, -0.7, -0.3], true);
  const versCoin = sm(A + 3, Rd - 1, f) * (1 - sm(Rd + 8, Rd + 14, f));
  p.bras[i] = mixBras(mixBras(tient, doigt, versCoin), brasRepos(c, 0, 8), sm(Rd + 8, Rd + 15, f) * (f > Rd ? 1 : 0));
  p.bras[j] = brasRepos(-c, -4 * pres, 8, -12);
  p.expr = 'flegme';
  p.bouche = f >= A + 2 && f < Rd ? 'moue' : 'neutre';
  p.regard = camera > 0.5 ? [0, 0] : [c, pres > 0.5 ? 1 : 0];
  if ((f >= Rd + 8 && f < Rd + 11) || (f >= Rc + 15 && f < Rc + 19)) p.paupiere = 2;
  p.chapeau = { dy: 0.02 * bump(f, A + 1, A + 8), rx: -3 * pres + wobble(f, A + 1, 4, 3, 6), rz: -c * 3 * juge };
  p.pagne = 3;
  if (o.effets !== false) p.particules = gerbe(f, A, seed + 'clou', { n: 5, o: [clou[0], clou[1], clou[2]], etal: [0.03, 0.02, 0.01], vh: [0.3, 0.8], dir: [140, 220], vy: [0.2, 0.9], g: 5, taille: [0.03, 0.05], couleurs: GRANIT, vie: 10 });
  return fini(p, { ecriteau: { p: K, r: [0, 180, -(psi + c * balance)] } }, { parapluie: 'canne', parapluieCote: (-c) as 1 | -1 });
}

// ——— Inscription ———
export const ACTIONS_PONT: ActionPont[] = ['plantePancarte', 'frotteMains', 'serreMain', 'tireCordeVain', 'peintNumero', 'lisPlan', 'chercheBloc', 'porteBloc', 'caleBloc', 'regardeParapet', 'sauteJoie', 'accrocheEcriteau'];
enregistreActions(ACTIONS_PONT, {
  pose: (action, f, graine, o) => {
    switch (action as ActionPont) {
      case 'plantePancarte':
        return posePlante(f, graine, o);
      case 'frotteMains':
        return poseFrotte(f, graine, o);
      case 'serreMain':
        return poseSerre(f, graine, o);
      case 'tireCordeVain':
        return poseVain(f, graine, o);
      case 'peintNumero':
        return posePeint(f, graine, o);
      case 'lisPlan':
        return posePlan(f, graine, o);
      case 'chercheBloc':
        return poseCherche(f, graine, o);
      case 'porteBloc':
        return posePorte(f, graine, o);
      case 'caleBloc':
        return poseCale(f, graine, o);
      case 'regardeParapet':
        return poseParapet(f, graine, o);
      case 'sauteJoie':
        return poseSaut(f, graine, o);
      default:
        return poseAccroche(f, graine, o);
    }
  },
  avance: (action, f, o) => (action === 'porteBloc' ? avancePorte(f, o) : 0),
});
