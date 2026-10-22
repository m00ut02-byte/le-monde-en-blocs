import * as THREE from 'three';
import { bump, noise } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { G, _interne, _outils } from './poses';
import type { BrasPose, JambePose, Particule, Pose } from './poses';
import { echelleTorse, enregistreActions, _atelier } from './ouvrier';
import type { ActionPlongeur, OptsInternes } from './ouvrier';
import { BOUCHE_EXPR } from './textures';
import type { BoucheHumain, ExprHumain } from './textures';
import type { ExtraPlongee, PosePlongee } from './plongeurTenue';
import { BULLES_LOCAL, DETENDEUR_LOCAL } from './plongeurTenue';

// Gestes des plongeurs de la vidéo 9 « le poisson-globe qui dessine des cercles », inscrits auprès de humain/ouvrier.ts :
// ils se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain, mainsHumain) et avec n'importe quelle
// tenue (masque, bouteille et palmes viennent de la tenue 'plongeur' / 'photographe'). Fonctions PURES de l'image locale f.
// Repère : il regarde +Z, +X = sa main GAUCHE. Le Humain se pose dans un groupe `scale={10}` (1 unité = 10 cm).
//
// DANS L'EAU (pivot = le CENTRE du corps, CENTRE_PLONGEUR au-dessus de ses pieds ; corps à plat, palmes en ciseaux) :
//   'nage'          nage à plat en palmant, bras le long du corps ; AVANCE de NAGE_VITESSE le long de +Z (option `lampe`)
//   'descend'       tête en bas à 45°, palmage lent (c'est le chapitre qui le fait descendre) ; option `lampe`
//   'eclaire'       en suspension presque à plat, bras tendu, la lampe balaie le sable (`balaye`, défaut 28°)
//   'gratteMasque'  en suspension incliné, se gratte la cagoule au-dessus du masque, perplexe, puis regard caméra (`tourne`)
//   'photographie'  en suspension à plat, l'appareil devant le masque ; flash à `cles.flash`, recul, émerveillé
// SUR LE SABLE (pivot = ses pieds, au ras du sable) :
//   'rateau'        ratisse vite le sable… se fige au mot (`cles.fige`), râteau droit, l'autre main dans le dos, sifflote des bulles
//   'embusque'      à plat ventre (pivot = le sable sous son nombril), l'appareil au ras du sol ; lève l'appareil, flash
//   'decourage'     debout, regarde au loin, bouche bée (`cles.bee`), puis gros soupir de bulles, épaules tombantes (`cles.soupir`)

const { vie, sm, clamp, lerp, rad } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, brasVers, pieds, pointTeteS } = _atelier;
type Opts = OptsInternes;

const SABLE = ['#e9dcb6', '#dccd9f', '#f2e8c8', '#cdbd8f'];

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
const torseA = (p: Pose, v: V3): V3 => {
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
const brasSur = (p: Pose, cote: 0 | 1, cible: V3, pole: V3): BrasPose => brasVers(p, cote, versPose(p, cible), pole);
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
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const unit = (a: V3): V3 => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Direction (repère de l'action) : lacet (degrés, > 0 vers +X), tangage (degrés, < 0 vers le bas). */
const dirDe = (lacet: number, tangage: number): V3 => [Math.sin(rad(lacet)) * Math.cos(rad(tangage)), Math.sin(rad(tangage)), Math.cos(rad(lacet)) * Math.cos(rad(tangage))];

/** Hauteur du centre du corps au-dessus de ses pieds : le pivot des gestes dans l'eau. */
export const CENTRE_PLONGEUR = 0.95;
/** Vitesse de 'nage' (unités du Humain par image, le long de son +Z ; ×10 dans le monde de la vidéo 9). */
export const NAGE_VITESSE = 0.028;
/** Période d'un battement de palmes (images) pour chaque geste dans l'eau. */
export const PALMAGE = { nage: 22, descend: 28, eclaire: 36, gratteMasque: 42, photographie: 40 };
function autourCentre(p: Pose, rot: V3, c: V3 = [0, 0, 0]) {
  p.rot = rot;
  _e.set(rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ');
  _v.set(0, CENTRE_PLONGEUR * p.s, 0).applyEuler(_e);
  p.pos = [c[0] - _v.x, c[1] - _v.y, c[2] - _v.z];
}
function visage(p: Pose, expr: ExprHumain, bouche?: BoucheHumain) {
  p.expr = expr;
  p.bouche = bouche ?? BOUCHE_EXPR[expr];
}
function fini(p: Pose, f: number, extra: Omit<ExtraPlongee, 'f'>, reperes: Record<string, V3> = {}): Pose {
  const det = teteA(p, DETENDEUR_LOCAL);
  p.reperes = { ...(p.reperes ?? {}), mainG: mainDe(p, 0), mainD: mainDe(p, 1), detendeur: det, ...reperes };
  (p as PosePlongee).plo = { f, ...extra, bulles: extra.bulles ? { ...extra.bulles, de: extra.bulles.de ?? teteA(p, BULLES_LOCAL) } : undefined };
  return p;
}

// ——— Le palmage commun (corps à plat ou incliné, palmes en ciseaux) ———
type Mode = 'nage' | 'descend' | 'eclaire' | 'gratteMasque' | 'photographie';
const INCLINAISON: Record<Mode, number> = { nage: 82, descend: 132, eclaire: 74, gratteMasque: 62, photographie: 80 };
const AMPLITUDE: Record<Mode, number> = { nage: 24, descend: 16, eclaire: 11, gratteMasque: 9, photographie: 8 };
function palme(p: Pose, f: number, seed: string, mode: Mode, o: Opts) {
  const per = PALMAGE[mode];
  const ph = (2 * Math.PI * f) / per + noise(seed + 'ph', 0.3) * 3;
  const a = AMPLITUDE[mode];
  p.s = 1 + 0.025 * Math.sin(ph * 2);
  autourCentre(
    p,
    [INCLINAISON[mode] + 3 * Math.sin(f / 19) + 2 * Math.sin(ph), 5 * Math.sin(f / 29), 4 * Math.sin(f / 23) + 2 * Math.sin(ph)],
    [0.02 * Math.sin(f / 27), 0.03 * Math.sin(ph) + 0.03 * Math.sin(f / 31), 0],
  );
  p.hanche = G.hancheY;
  p.torse = [-7 + 2 * Math.sin(f / 17), 3 * Math.sin(f / 21), 2 * Math.sin(ph)];
  p.sT = 1 + 0.015 * Math.sin(f / 13);
  const k = (d: number) => jambe(6 + a * Math.sin(ph + d), (d ? -1 : 1) * 4, 16 + a * 0.55 * (0.5 + 0.5 * Math.sin(ph + d + 1.1)), 72);
  p.jambes = [k(0), k(Math.PI)];
  const flex = 1.3 * a * Math.cos(ph);
  const repos = (sx: number, d: number) => brasFK([6 + 3 * Math.sin(f / 15 + d), 0, sx * (12 + 3 * Math.sin(f / 18 + d))], -14);
  p.bras = [repos(1, 0), repos(-1, 1.7)];
  // tête relevée pour regarder devant soi (plus le corps est à plat, plus il la relève)
  const lev = clamp((INCLINAISON[mode] - 20) * 0.62, 0, 70);
  p.cou = [-lev + 4 * Math.sin(f / 31), 10 * Math.sin(f / 37) + (o.tourne ?? 0) * 0.6, 3 * Math.sin(f / 26)];
  return { flex: [flex, -flex] as [number, number], ph };
}
/** La lampe dans la main `cote` : la main va le long de la direction, la lampe pointe dans cette direction. */
function tientLampe(p: Pose, cote: 1 | -1, dir: V3) {
  const i: 0 | 1 = cote > 0 ? 0 : 1;
  const epaule = torseA(p, [cote * G.epaule[0], G.epaule[1], G.epaule[2]]);
  const d = unit(add(dir, [0, 0, 0]));
  const main = add(epaule, mul(d, 0.46));
  p.bras[i] = brasSur(p, i, main, [cote, -0.6, -0.4]);
  const m = mainDe(p, i);
  return { de: add(m, mul(d, 0.05)), dir: d };
}

// ——— Nager, descendre, éclairer ———
function poseNage(f: number, seed: string, o: Opts, mode: 'nage' | 'descend' | 'eclaire'): Pose {
  const p = nouvelle(o);
  vie(p, f, seed);
  const { flex } = palme(p, f, seed, mode, o);
  const c = (o.cote ?? -1) as 1 | -1;
  const avecLampe = o.lampe ?? mode === 'eclaire';
  const amp = o.balaye ?? 28;
  let lampe: ExtraPlongee['lampe'];
  if (avecLampe) {
    const tangage = mode === 'descend' ? -62 : mode === 'eclaire' ? -48 : -22;
    const sw = amp * Math.sin(f / 22 + noise(seed + 'bl', 0.1) * 2) * (mode === 'nage' ? 0.4 : 1);
    lampe = { ...tientLampe(p, c, dirDe(c * 12 + sw, tangage + 6 * Math.sin(f / 17))), allume: 1 };
    p.regard = [clamp((c * 12 + sw) / 40, -1, 1), -0.6];
  }
  visage(p, mode === 'descend' ? 'concentre' : 'content', mode === 'descend' ? 'neutre' : 'sourire');
  if (mode === 'eclaire' && Math.sin(f / 22) > 0.85) visage(p, 'surpris', 'O');
  return fini(p, f, { palmes: flex, lampe, bulles: { periode: 62, vit: mode === 'nage' ? NAGE_VITESSE : 0 } }, lampe ? { lampe: lampe.de } : {});
}

// ——— Se gratter la cagoule (perplexe) ———
/** gratteMasque : leve = la main monte ; gratte = elle gratte ; fin = elle redescend ; camera = il se tourne vers la caméra (`tourne`). */
export const GRATTE_MASQUE_CLES = { leve: 6, gratte: 14, camera: 40, fin: 72 };
function poseGratte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const { flex } = palme(p, f, seed, 'gratteMasque', { ...o, tourne: 0 });
  const L = cle(o, GRATTE_MASQUE_CLES, 'leve'), Gr = cle(o, GRATTE_MASQUE_CLES, 'gratte'), Ca = cle(o, GRATTE_MASQUE_CLES, 'camera'), Fi = cle(o, GRATTE_MASQUE_CLES, 'fin');
  const c = (o.cote ?? -1) as 1 | -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const t = sm(L - 2, Gr, f) * (1 - sm(Fi, Fi + 10, f));
  const g = f >= Gr && f < Fi ? 1 : 0;
  const cible = teteA(p, [c * 0.26, 0.37 + 0.03 * Math.sin(f * 1.3) * g, -0.04 + 0.07 * Math.sin(f * 0.9) * g]);
  p.bras[i] = mixBras(p.bras[i], brasSur(p, i, cible, [c, 0.2, -0.6]), t);
  const vc = sm(Ca, Ca + 9, f);
  p.cou = [p.cou[0] + 6 * t, p.cou[1] - c * 14 * t * (1 - vc) + (o.tourne ?? 25) * vc, p.cou[2] - c * 10 * t];
  visage(p, 'perplexe', 'moue');
  p.regard = vc > 0.5 ? [0, 0] : [Math.round(Math.sin(f / 14)), 1];
  return fini(p, f, { palmes: flex, bulles: { periode: 58, vit: 0 } });
}

// ——— Photographier (en suspension) ———
/** photographie / embusque : leve = l'appareil monte au masque (embusque) ; flash = le flash part ; fin = il savoure. */
export const PHOTO_CLES = { leve: 16, flash: 30, fin: 60 };
/** Éclat du flash (0…1) à l'image f pour l'instant `flash`. */
export const eclatFlash = (f: number, F: number) => (f < F ? 0 : f < F + 1 ? 1 : Math.exp(-(f - F - 1) / 2.2));
function tientAppareil(p: Pose, at: V3, dir: V3) {
  const d = unit(dir);
  const droite = unit([d[2], 0, -d[0]]);
  // poignées de part et d'autre du caisson (à ±0,2 le long de sa largeur)
  p.bras[0] = brasSur(p, 0, add(at, mul(droite, -0.2)), [1, -0.7, 0.3]);
  p.bras[1] = brasSur(p, 1, add(at, mul(droite, 0.2)), [-1, -0.7, 0.3]);
  return { at, dir: d };
}
function posePhoto(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const { flex } = palme(p, f, seed, 'photographie', o);
  const F = cle(o, PHOTO_CLES, 'flash');
  const fl = eclatFlash(f, F);
  const recul = bump(f, F, F + 12);
  p.s *= 1 - 0.06 * recul;
  p.pos = [p.pos[0], p.pos[1], p.pos[2] - 0.06 * recul];
  const yeux = teteA(p, [0, 0.04, 0]);
  const devant = teteA(p, [0, 0.04, 0.6]);
  const dir = sub(devant, yeux);
  const ap = tientAppareil(p, add(yeux, mul(unit(dir), 0.5)), dir);
  if (f >= F && f < F + 5) visage(p, 'plisse', 'serre');
  else if (f >= F + 5) visage(p, 'emerveille', 'grandSourire');
  else visage(p, 'concentre', 'neutre');
  p.regard = [0, 0];
  return fini(p, f, { palmes: flex, appareil: { ...ap, flash: fl }, bulles: { periode: 60, vit: 0, bouffees: [{ f: F + 6, n: 7 }] } }, { appareil: ap.at });
}

// ——— Embusqué à plat ventre derrière un rocher ———
function poseEmbusque(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Le = cle(o, PHOTO_CLES, 'leve'), F = cle(o, PHOTO_CLES, 'flash');
  const lv = sm(Le, Le + 10, f);
  const fl = eclatFlash(f, F);
  const recul = bump(f, F, F + 10);
  p.s = 1 + 0.015 * Math.sin(f / 9) - 0.04 * recul;
  // couché sur le sable, le buste se relève un peu pour viser
  autourCentre(p, [90 - 4 * lv + 1.5 * Math.sin(f / 23), 3 * Math.sin(f / 37), 2 * Math.sin(f / 29)], [0, 0.17, -0.03 * recul]);
  p.hanche = G.hancheY;
  p.torse = [-10 - 22 * lv + 2 * Math.sin(f / 19), 2 * Math.sin(f / 27), 0];
  const kk = (d: number) => jambe(-2 + 5 * Math.sin(f / 16 + d), (d ? -1 : 1) * 5, 10 + 6 * Math.sin(f / 16 + d + 1), 78);
  p.jambes = [kk(0), kk(2.4)];
  p.cou = [-58 + 22 * lv + 5 * Math.sin(f / 21), 14 * Math.sin(f / 13) * (1 - lv), 0];
  // l'appareil : au ras du sable devant lui, puis levé devant le masque
  const yeux = teteA(p, [0, 0.04, 0]);
  const bas: V3 = [yeux[0], 0.13, yeux[2] + 0.45];
  const haut = add(yeux, [0, 0.02, 0.48]);
  const at: V3 = [lerp(bas[0], haut[0], lv), lerp(bas[1], haut[1], lv), lerp(bas[2], haut[2], lv)];
  const ap = tientAppareil(p, at, [0, 0.04 + 0.1 * (1 - lv), 1]);
  // il guette (yeux qui filent à gauche, à droite), vise, flash, puis savoure
  if (f >= F && f < F + 5) visage(p, 'plisse', 'serre');
  else if (f >= F + 5) visage(p, 'emerveille', 'grandSourire');
  else if (lv > 0.5) visage(p, 'concentre', 'serre');
  else visage(p, 'plisse', 'neutre');
  p.regard = lv > 0.5 ? [0, 0] : [Math.round(Math.sin(f / 11)), 0];
  // sable soulevé par les palmes
  const parts: Particule[] = [];
  for (let n = 0; n < 4; n++) {
    const a = (f + n * 7) % 28;
    if (a < 14) parts.push({ p: [(n - 1.5) * 0.18, 0.04 + a * 0.012, -1.45 - a * 0.01], s: 0.035 + 0.01 * (n % 2), c: SABLE[n % 4] });
  }
  p.particules = parts;
  return fini(p, f, { palmes: [6 * Math.sin(f / 16), -6 * Math.sin(f / 16)], appareil: { ...ap, flash: fl }, bulles: { periode: 66, vit: 0, bouffees: [{ f: F + 6, n: 8 }] } }, { appareil: ap.at });
}

// ——— Le râteau, l'air innocent ———
/** rateau : avant `fige` il ratisse vite ; à `fige` il se fige, râteau droit, l'autre main dans le dos, et sifflote des bulles. */
export const RATEAU_CLES = { fige: 22 };
/** Longueur du râteau (unités du Humain) : `<Rateau />` est dessiné à cette taille. */
export const RATEAU_LONG = 1.5;
function poseRateau(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Fg = cle(o, RATEAU_CLES, 'fige');
  const c = (o.cote ?? -1) as 1 | -1;
  const i: 0 | 1 = c > 0 ? 0 : 1, j = (1 - i) as 0 | 1;
  const fige = f >= Fg;
  const choc = bump(f, Fg, Fg + 8);
  const va = fige ? 0 : Math.sin(f * 0.55);
  p.s = 1 - 0.07 * choc + 0.08 * bump(f, Fg + 2, Fg + 10) + (fige ? 0.012 * Math.sin(f / 8) : 0.02 * Math.sin(f * 1.1));
  p.pos = [0, 0, 0];
  p.hanche = fige ? G.hancheY - 0.015 : G.hancheY - 0.12;
  p.torse = fige ? [-3 + 2 * Math.sin(f / 23), 4 * Math.sin(f / 31), 2 * Math.sin(f / 19)] : [24 + 4 * va, -c * 8 * va, 0];
  pieds(p, [0.2, 0, 0.0], [-0.2, 0, 0.0]);
  // le râteau : tête sur le sable, manche vers ses mains
  let H: V3, d: V3;
  if (fige) {
    H = [c * 0.42, 0.02, 0.2];
    d = unit([-c * 0.06, 1, -0.02]);
  } else {
    H = [c * 0.05, 0.02, 0.62 + 0.22 * va];
    d = unit(sub([c * 0.1, 1.15, 0.12], H));
  }
  const g1 = add(H, mul(d, fige ? 1.05 : 0.75)), g2 = add(H, mul(d, 1.08));
  p.bras[i] = brasSur(p, i, g1, [c, -0.4, -0.5]);
  p.bras[j] = fige ? brasFK([42, 0, -c * 14], -78) : brasSur(p, j, g2, [-c, -0.4, -0.5]);
  p.cou = fige ? [-4 + 3 * Math.sin(f / 20), 22 * Math.sin(f / 16) + (o.tourne ?? 0) * 0.5, 6 * Math.sin(f / 16)] : [18, 0, 0];
  if (!fige) visage(p, 'effort', 'serre');
  else if (f < Fg + 7) visage(p, 'surpris', 'O');
  else visage(p, 'content', 'O');
  p.regard = fige ? [Math.round(Math.sin(f / 16) * 1.2), f < Fg + 7 ? 0 : 0.5] : [0, -1];
  // gerbes de sable sous les dents du râteau
  const parts: Particule[] = [];
  if (!fige || f < Fg + 6) {
    for (let n = 0; n < 6; n++) {
      const a = (f + n * 3) % 12;
      const k = fige ? 1 - (f - Fg) / 6 : 1;
      parts.push({ p: [H[0] + (n - 2.5) * 0.08, 0.03 + a * 0.03 * k, H[2] + 0.06 * Math.cos(n + f)], s: 0.04, c: SABLE[n % 4] });
    }
  }
  p.particules = parts;
  const sifflote = fige ? Array.from({ length: 8 }, (_, n) => ({ f: Fg + 10 + n * 14, n: 2 })) : [];
  return fini(p, f, { palmes: [0, 0], rateau: { de: H, vers: add(H, mul(d, RATEAU_LONG)) }, bulles: { periode: fige ? 0 : 50, vit: 0, bouffees: sifflote } }, { rateau: H });
}

// ——— Découragé devant le cercle géant ———
/** decourage : bee = bouche bée ; soupir = gros soupir de bulles, épaules et tête qui tombent. */
export const DECOURAGE_CLES = { bee: 10, soupir: 40 };
function poseDecourage(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const B = cle(o, DECOURAGE_CLES, 'bee'), S = cle(o, DECOURAGE_CLES, 'soupir');
  const be = sm(B, B + 5, f) * (1 - sm(S, S + 8, f));
  const so = sm(S, S + 14, f);
  p.s = 1 + 0.06 * bump(f, B, B + 8) - 0.07 * bump(f, S, S + 16) + 0.01 * Math.sin(f / 9);
  p.pos = [0, 0, -0.04 * be];
  p.hanche = G.hancheY - 0.01 - 0.07 * so;
  p.torse = [-8 * be + 16 * so + 2 * Math.sin(f / 21), 0, 0];
  pieds(p, [0.2, 0, 0.04], [-0.2, 0, -0.02]);
  const bras = (sx: number, ph: number) => brasFK([lerp(-6, -22, so) + 4 * Math.sin(f / 15 + ph) * (1 - so), 0, sx * (lerp(7, 24, be) - 4 * so)], lerp(-12, -6, so));
  p.bras = [bras(1, 0), bras(-1, 1.3)];
  const non = so * 14 * Math.sin(f / 7) * (1 - sm(S + 40, S + 60, f));
  p.cou = [-10 * be + 26 * so, non + (o.tourne ?? 0) * (1 - so), 0];
  if (f < B) visage(p, 'neutre', 'neutre');
  else if (f < S) visage(p, 'surpris', 'ouvert');
  else visage(p, 'penaud', 'moue');
  p.regard = so > 0.5 ? [0, -1] : [0, 0.4];
  if (f >= B && f < S) p.paupiere = 0;
  return fini(p, f, { palmes: [0, 0], bulles: { periode: 70, vit: 0, bouffees: [{ f: B + 2, n: 4 }, { f: S, n: 16 }] } });
}

// ——— Inscription ———
export const ACTIONS_PLONGEUR: ActionPlongeur[] = ['nage', 'descend', 'eclaire', 'gratteMasque', 'rateau', 'embusque', 'photographie', 'decourage'];
enregistreActions(ACTIONS_PLONGEUR, {
  pose: (action, f, graine, o) => {
    switch (action as ActionPlongeur) {
      case 'nage':
        return poseNage(f, graine, o, 'nage');
      case 'descend':
        return poseNage(f, graine, o, 'descend');
      case 'eclaire':
        return poseNage(f, graine, o, 'eclaire');
      case 'gratteMasque':
        return poseGratte(f, graine, o);
      case 'photographie':
        return posePhoto(f, graine, o);
      case 'embusque':
        return poseEmbusque(f, graine, o);
      case 'rateau':
        return poseRateau(f, graine, o);
      default:
        return poseDecourage(f, graine, o);
    }
  },
  avance: (action, f) => (action === 'nage' ? NAGE_VITESSE * f : 0),
});
