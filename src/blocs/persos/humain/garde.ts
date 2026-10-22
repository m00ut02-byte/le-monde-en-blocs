import * as THREE from 'three';
import { bump, E, kf, noise, wobble } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { deplacementHumain as deplacementBase, G, HAUTEUR, poseHumain as poseBase, _interne, _outils } from './poses';
import type { BrasPose, Particule, Pose } from './poses';
import { enregistreActions, mixPose, _atelier } from './ouvrier';
import type { ActionGarde, OptionsAction, OptsInternes } from './ouvrier';

// Actions du GARDE de 1948 et de l'HABITANT (vidéo « les castors parachutés »), inscrites auprès de humain/ouvrier.ts :
// elles se jouent comme les autres (<Humain action=… />, `sequence`, repereHumain). Fonctions PURES de l'image locale f.
// Repère : le personnage regarde +Z, +X = sa main GAUCHE, pivot au sol. Les instants clés sont réglables par `cles`.
//
//   'court'         course comique (départ en cartoon, jambes qui patinent, bras qui moulinent) ; il AVANCE le long de +Z
//   'ouvrePorte'    pousse une porte d'une main, entre, lève la tête, se fige en voyant ce qui arrive
//   'enseveli'      se protège, disparaît sous un tas, la tête ressort (étourdi, le chapeau lui retombe dessus), puis l'idée
//   'idee'          debout : réfléchit la main au menton, puis « ding » : petit bond, yeux écarquillés, doigt levé
//   'approche'      s'approche accroupi à pas de loup, mains tendues pour attraper ; il AVANCE le long de +Z
//   'mainsVides'    referme les mains sur le vide, regarde ses mains, cherche, reste penaud les mains tendues
//   'pataugeAffole' la marche dans l'eau de 'patauge', bras levés, catastrophé (l'habitant inondé)

const { vie, gerbe, sm, clamp, lerp, brasRepos } = _outils;
const { brasFK } = _interne;
const { nouvelle, cle, enP, mix3, brasVers, pieds, couVers, pointTeteS, debout } = _atelier;
const T = G.tete;
type Opts = OptsInternes;

const TERRE = ['#c9b48c', '#b59e76', '#d8c7a2', '#a48d68'];
const SUEUR = ['#bfe6ff', '#e8f6ff', '#9fd4f5'];
const TOILE = ['#f1ecdf', '#e4dccb', '#fbf8ef', '#d6ccb6'];

// ——— Constantes exportées ———
/** court : durée d'une foulée (images), longueur d'une foulée (blocs), vitesse de croisière (blocs par image) le long de +Z. */
export const COURT_PAS = 6;
export const COURT_LONGUEUR = 0.5;
export const COURT_VITESSE = COURT_LONGUEUR / COURT_PAS;
/** court : depart = image où il s'élance (avant : élan en arrière, jambes qui patinent). 0 = il court déjà. */
export const COURT_CLES = { depart: 10 };
/** ouvrePorte : main = la main touche la porte, pousse = il pousse (la porte part), leve = il lève la tête. */
export const OUVRE_CLES = { main: 8, pousse: 18, leve: 36 };
export const OUVRE_DUREE = 70;
/** Point (repère du personnage) où sa main touche la porte ; cote = la main qui pousse (−1 : sa droite). */
export const poigneePorte = (cote: 1 | -1 = -1): V3 => [cote * 0.16, 0.98, 0.52];
/** enseveli : choc = le tas lui tombe dessus (il doit être recouvert 5 images plus tard), sort = sa tête ressort, idee = l'idée (absente par défaut). */
export const ENSEVELI_CLES = { choc: 12, sort: 40, idee: 100000 };
/** enseveli : hauteur par défaut du dessus du tas autour de lui (seule la tête dépasse), et image (après `sort`) où le chapeau lui retombe sur la tête. */
export const ENSEVELI_TAS_Y = 0.8;
export const ENSEVELI_CHAPEAU = 13;
/** idee : ding = l'instant de l'idée (bond, doigt levé). */
export const IDEE_CLES = { ding: 18 };
export const IDEE_DUREE = 60;
/** approche : durée d'un pas (images), longueur d'un pas, vitesse (blocs par image) ; arret = image où il s'immobilise (jamais par défaut). */
export const APPROCHE_PAS = 15;
export const APPROCHE_LONGUEUR = 0.24;
export const APPROCHE_VITESSE = APPROCHE_LONGUEUR / APPROCHE_PAS;
export const APPROCHE_CLES = { arret: 100000 };
/** approche, mainsVides : point visé par les mains (repère du personnage) : là où se tient l'animal à attraper. */
export const ATTRAPE_CIBLE: V3 = [0, 0.5, 0.74];
/** mainsVides : saisit = les mains se referment (sur rien), vide = il regarde ses mains, cherche = il lève la tête et cherche, penaud = il reste là. */
export const VIDES_CLES = { saisit: 8, vide: 22, cherche: 36, penaud: 50 };
export const VIDES_DUREE = 100;

const frac = (v: number) => ((v % 1) + 1) % 1;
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
/** Point du repère de la tête → repère de l'action (décalage de la pose compris). */
const pointTeteA = (p: Pose, local: V3): V3 => {
  const v = pointTeteS(p, local);
  return [v[0] + p.pos[0], v[1] + p.pos[1], v[2] + p.pos[2]];
};

// ——— Court (L05 : il poursuit la mule) ———
const COURT_TAU = 4;
/** Avance (blocs, le long de son +Z) du coureur : petit recul d'élan, puis accélération jusqu'à COURT_VITESSE × allure. */
export function avanceCourt(f: number, o: OptionsAction = {}): number {
  const v = COURT_VITESSE * (o.allure ?? 1);
  const D = cle(o, COURT_CLES, 'depart');
  if (D <= 0) return v * f;
  if (f <= 0) return 0;
  const t = f - D;
  return -0.1 * E.inOut(clamp(f / D, 0, 1)) + (t > 0 ? v * (t - COURT_TAU * (1 - Math.exp(-t / COURT_TAU))) : 0);
}
/** Distance « courue » par les jambes : elles partent avant le corps et patinent (départ en cartoon). */
function cyclesCourt(f: number, o: OptionsAction): number {
  const a = o.allure ?? 1;
  const D = cle(o, COURT_CLES, 'depart');
  if (D <= 0) return (COURT_VITESSE * f) / (2 * COURT_LONGUEUR);
  const patine = 0.7 * (1 - Math.exp(-Math.max(0, f - (D - 5)) / 5));
  return (Math.max(0, avanceCourt(f, o) + 0.1) / a + patine) / (2 * COURT_LONGUEUR);
}
/** Images (locales) où un pied frappe le sol, jusqu'à f : utiles pour les sons de pas. */
export function fouleesCourt(f: number, o: OptionsAction = {}, depuis = 0): { f: number; cote: 1 | -1 }[] {
  const out: { f: number; cote: 1 | -1 }[] = [];
  for (let k = Math.max(1, depuis); k <= f; k++) {
    const a = cyclesCourt(k - 1, o), b = cyclesCourt(k, o);
    if (Math.floor(b) !== Math.floor(a)) out.push({ f: k, cote: 1 });
    if (Math.floor(b + 0.5) !== Math.floor(a + 0.5)) out.push({ f: k, cote: -1 });
  }
  return out;
}

function poseCourt(f: number, seed: string, o: Opts): Pose {
  const D = cle(o, COURT_CLES, 'depart');
  const a = o.allure ?? 1;
  const L = COURT_LONGUEUR * Math.min(1.25, a);
  // — la course —
  const q = nouvelle(o);
  vie(q, f, seed, { regard: false });
  const ph = frac(cyclesCourt(f, o));
  const pied = (u: number): { z: number; y: number; a: number } => {
    if (u < 0.4) {
      const t = u / 0.4;
      return { z: 0.4 * L * (1 - 2 * t), y: 0, a: lerp(-14, 36, t * t) };
    }
    const t = (u - 0.4) / 0.6;
    // le talon monte haut derrière, puis le genou passe devant
    return { z: -0.4 * L + 0.8 * L * E.inOut(t) - 0.1 * Math.sin(Math.PI * t) * (1 - t), y: 0.02 + 0.2 * Math.sin(Math.PI * t ** 0.8), a: 62 * (1 - t) ** 1.5 - 14 * t };
  };
  const g = pied(ph), d = pied((ph + 0.5) % 1);
  const vol = 0.5 - 0.5 * Math.cos(4 * Math.PI * (ph - 0.2)); // 0 au milieu de l'appui, 1 en l'air
  q.hanche = 0.485 + 0.075 * vol;
  pieds(q, [0.13, g.y, g.z], [-0.13, d.y, d.z], g.a, d.a);
  const s1 = Math.sin(2 * Math.PI * ph), c1 = Math.cos(2 * Math.PI * ph), s2 = Math.sin(4 * Math.PI * ph);
  q.s = 0.965 + 0.09 * vol;
  q.sT = 1 - 0.07 * (1 - vol) ** 2 + 0.04 * vol;
  q.torse = [21 + 5 * s2, -13 * c1, 4 * s1];
  couVers(q, 5 * noise(seed + 'cy', f / 14), -5 + 4 * Math.sin(4 * Math.PI * ph - 1.1), -3 * s1);
  // bras qui moulinent : deux grands cercles opposés, un tour par double foulée
  const tour = -360 * ph;
  q.bras = [brasFK([tour, 0, 24 + 7 * s2], -20 - 16 * Math.max(0, s1)), brasFK([tour + 180, 0, -24 - 7 * s2], -20 - 16 * Math.max(0, -s1))];
  q.expr = 'panique';
  q.bouche = (['cri', 'cri', 'O', 'serre'] as const)[Math.floor(f / 4) % 4];
  q.regard = [0, 0];
  q.joues = 0;
  // chapeau : il retombe un temps après le corps, rabattu en arrière par le vent de la course
  q.chapeau = { dy: 0.04 * Math.max(0, Math.sin(4 * Math.PI * ph - 1.3)), rx: -10 + 6 * Math.sin(4 * Math.PI * ph - 1.0), rz: 5 * Math.sin(2 * Math.PI * ph - 0.7) };
  if (o.effets !== false) {
    const parts: Particule[] = [];
    for (const fo of fouleesCourt(f, o, f - 15)) {
      const patine = D > 0 && fo.f < D + 6;
      parts.push(
        ...gerbe(f, fo.f, `${seed}pas${fo.f}${fo.cote}`, { n: patine ? 9 : 6, o: [fo.cote * 0.13, 0.04, avanceCourt(fo.f, o) + (patine ? -0.1 : 0.12)], etal: [0.07, 0.01, 0.07], vh: patine ? [0.9, 2.2] : [0.3, 1.0], dir: [150, 210], vy: [0.3, 1.0], g: 2.4, frein: 3, taille: [0.05, 0.09], couleurs: TERRE, vie: 15 }),
      );
    }
    // gouttes de sueur qui partent en arrière
    for (let k = Math.floor(f / 7) * 7; k > f - 14 && k >= Math.max(0, D); k -= 7) {
      const sx = (k / 7) % 2 === 0 ? 1 : -1;
      parts.push(...gerbe(f, k, `${seed}sueur${k}`, { n: 2, o: [sx * 0.36, 1.6, avanceCourt(k, o) + 0.3], etal: [0.02, 0.06, 0.02], vh: [0.5, 1.1], dir: [150, 210], vy: [0.5, 1.2], g: 5, taille: [0.04, 0.055], couleurs: SUEUR, vie: 12 }));
    }
    q.particules = parts;
  }
  // détente : il s'étire en jaillissant
  const detente = D > 0 ? 0.13 * bump(f, D - 2, D + 8) : 0;
  q.s += detente;
  if (D <= 0 || f >= D + 3) return q;
  // — l'élan : il se ramasse, part en arrière, un genou levé, les coudes au corps… puis jaillit —
  const e = nouvelle(o);
  vie(e, f, seed, { regard: false });
  const k = E.out(clamp(f / 5, 0, 1));
  const tasse = sm(D - 7, D - 2, f);
  e.hanche = lerp(0.605, 0.5 - 0.03 * tasse, k);
  pieds(e, [0.13, 0.24 * k * (0.6 + 0.4 * Math.abs(Math.sin(f * 1.3))), 0.14 * k], [-0.14, 0, -0.1 * k], 30 * k, 0);
  e.torse = [-15 * k - 4 * tasse, -14 * k, 0];
  e.s = 1 - 0.14 * tasse;
  e.sT = 1 - 0.04 * tasse;
  couVers(e, 0, 2, 0);
  e.bras = [brasFK([42 * k, 0, 12], -78 * k - 10), brasFK([-52 * k, 0, -12], -84 * k - 10)];
  e.expr = 'panique';
  e.bouche = f < 3 ? 'O' : 'cri';
  e.chapeau = { dy: 0.05 * bump(f, 0, 6), rx: -6 * k, rz: 0 };
  e.s += detente;
  return mixPose(e, q, sm(D - 3, D + 3, f));
}

// ——— L'habitant inondé : la marche dans l'eau de 'patauge', bras levés, catastrophé ———
function posePataugeAffole(f: number, seed: string, o: Opts): Pose {
  const p = poseBase('patauge', f, seed);
  if (o.effets === false) {
    p.particules = [];
    p.anneaux = [];
  }
  // bras au ciel, qui s'agitent en décalé ; les mains retombent un peu puis repartent
  const ag = (ph: number) => Math.sin(f * 0.62 + ph);
  p.bras = [
    brasFK([-158 + 13 * ag(0), 0, 26 + 12 * ag(1.4)], -16 - 20 * Math.max(0, ag(2.2))),
    brasFK([-158 + 13 * ag(2.1), 0, -26 - 12 * ag(3.3)], -16 - 20 * Math.max(0, ag(4.4))),
  ];
  // il regarde partout l'eau qui monte, tête qui va d'un côté à l'autre
  const lacet = 30 * noise(seed + 'la', f / 15);
  p.torse = [3 + 2 * Math.sin(f * 0.31), p.torse[1], p.torse[2]];
  p.sT = 1 + 0.05 * Math.sin(f * 0.62 + 0.8);
  p.cou = [-6 + 5 * Math.sin(f * 0.31 + 1), lacet - p.torse[1] * 0.8, p.cou[2]];
  p.regard = [Math.round(clamp(lacet / 14, -1, 1)), noise(seed + 'ry', f / 22) > 0.4 ? -1 : 0];
  p.expr = 'panique';
  p.bouche = (['cri', 'O', 'cri', 'ondule'] as const)[Math.floor(f / 5) % 4];
  p.chapeau = { dy: 0.012 + 0.01 * Math.sin(f * 0.62), rx: p.chapeau.rx - 3, rz: p.chapeau.rz };
  return p;
}

// ——— Ouvre la porte et lève la tête (L06, début) ———
/** Ouverture de la porte (0 fermée → 1 ouverte, avec un petit rebond) pour la porte du décor. */
export function ouverturePorte(f: number, cles?: Record<string, number>): number {
  const P = cles?.pousse ?? OUVRE_CLES.pousse;
  return kf(f, [[P, 0], [P + 10, 1.07, E.out], [P + 15, 0.96], [P + 21, 1]]);
}
function poseOuvrePorte(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const M = cle(o, OUVRE_CLES, 'main'), P = cle(o, OUVRE_CLES, 'pousse'), L = cle(o, OUVRE_CLES, 'leve');
  const w = debout(p, f, seed);
  const poignee = o.cible ?? poigneePorte(c);
  const tend = sm(M - 7, M, f) * (1 - sm(P + 8, P + 18, f));
  const elan = bump(f, P - 6, P);
  const pousse = kf(f, [[P - 1, 0], [P + 4, 1, E.out], [P + 12, 0.55], [P + 20, 0]]);
  const leve = kf(f, [[L - 3, 0], [L, -0.12, E.out], [L + 7, 1.08], [L + 13, 1]]);
  const fige = sm(L + 14, L + 18, f); // il a vu ce qui lui arrive dessus
  p.hanche += 0.012 * leve - 0.02 * elan - 0.02 * fige;
  pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.05]);
  p.torse = [2 - 6 * elan + 13 * pousse - 9 * leve + noise(seed + 'tx', f / 40), -c * 9 * pousse + 2 * noise(seed + 'ty', f / 50), 1.5 * w];
  p.sT = 1 - 0.06 * elan + 0.08 * bump(f, P, P + 8) + 0.05 * leve - 0.07 * fige + wobble(f, L + 16, 0.03, 4, 6) + 0.008 * p.respire;
  const repos: V3 = [c * 0.42, 0.68, 0.05];
  const main = mix3(repos, [poignee[0], poignee[1], poignee[2] + 0.2 * pousse - 0.06 * elan], tend);
  p.bras[i] = brasVers(p, i, enP(p, main), [c, -0.6, -0.5]);
  // l'autre bras pend, puis se soulève de surprise
  p.bras[1 - i] = brasFK([6 - 12 * leve - 30 * fige, 0, -c * (8 + 10 * leve + 14 * fige)], -12 - 24 * leve - 30 * fige);
  if (fige > 0) p.bras[i] = mixBras(p.bras[i], brasFK([-36, 0, c * 22], -54), fige);
  const tremble = fige * 1.4 * Math.sin(f * 2.7);
  couVers(p, -c * 7 * tend * (1 - leve) + 3 * noise(seed + 'cy', f / 40) + tremble, 9 * tend * (1 - sm(P + 3, P + 10, f)) - 37 * leve, 2 * noise(seed + 'cz', f / 35));
  p.regard = leve > 0.4 ? [0, 1] : tend > 0.5 && f < P + 5 ? [c, -1] : [0, 0];
  p.expr = fige > 0.5 ? 'panique' : f >= L + 6 ? 'surpris' : f >= P - 6 && f < P + 4 ? 'neutre' : 'content';
  p.bouche = fige > 0.5 ? 'cri' : f >= L + 6 ? 'O' : f >= P - 6 && f < P + 4 ? 'neutre' : 'sourire';
  p.chapeau = { dy: 0.02 * bump(f, P + 2, P + 9), rx: -13 * leve + wobble(f, L + 7, 7, 3, 6) + wobble(f, P + 4, 5, 3, 6), rz: wobble(f, P + 4, -4, 2.5, 6) };
  p.reperes = { poignee: main, tete: pointTeteA(p, [0, 0, 0]) };
  return p;
}

// ——— Enseveli sous le tas, puis la tête ressort (L06) ———
function poseEnseveli(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const C = cle(o, ENSEVELI_CLES, 'choc'), S = cle(o, ENSEVELI_CLES, 'sort'), I = cle(o, ENSEVELI_CLES, 'idee');
  const H = S + ENSEVELI_CHAPEAU; // le chapeau lui retombe sur la tête
  const tasY = o.tasY ?? ENSEVELI_TAS_Y;
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const hBas = clamp(tasY - 0.66, 0.14, 0.6);
  const tasse = kf(f, [[C - 7, 0], [C - 1, 0.22, E.out], [C + 4, 1, E.in]]);
  const enfoui = kf(f, [[C, 0], [C + 5, 1, E.in], [S - 2, 1], [S + 3, -0.14, E.out], [S + 7, 0.05], [S + 11, 0]]);
  const dehors = f >= S - 2;
  p.hanche = lerp(0.605, hBas, tasse);
  p.pos = [0, -0.78 * enfoui + Math.max(0, tasY - 1.26) * tasse, 0];
  pieds(p, [0.15, 0, 0.1], [-0.15, 0, 0.02]);
  const protege = sm(C - 8, C - 2, f) * (dehors ? 0 : 1);
  const idee = f >= I;
  const nI = f - I;
  if (!dehors) {
    // il a levé la tête, voit le tas arriver : rentre la tête, bras au-dessus, se tasse (anticipation), puis disparaît
    const droit = 1 - clamp(enfoui, 0, 1); // sous le tas il se tient droit, ramassé : rien ne dépasse devant
    p.torse = [(-9 + 16 * protege) * droit, 0, 0];
    p.s = 1 - 0.15 * sm(C - 6, C - 1, f) - 0.15 * sm(C, C + 3, f);
    p.sT = 1 - 0.08 * protege;
    couVers(p, 1.4 * Math.sin(f * 2.7), (-36 + 50 * protege) * droit, 0);
    p.bras = [brasFK([-36 - 118 * protege, 0, 22 - 6 * protege], -54 - 30 * protege), brasFK([-36 - 118 * protege, 0, -22 + 6 * protege], -54 - 30 * protege)];
    p.expr = 'panique';
    p.bouche = 'cri';
    p.regard = [0, protege > 0.6 ? 0 : 1];
    if (protege > 0.7) p.paupiere = 2;
    p.chapeau = { dy: 0, rx: -13 + 16 * protege, rz: 0, cache: f >= C + 2 };
  } else {
    // la tête jaillit du tas (étirée), oscille, étourdie ; le chapeau retombe dessus ; il cherche où il est
    const n = f - S;
    p.s = kf(f, [[S - 2, 0.82], [S + 3, 1.17, E.out], [S + 7, 0.95], [S + 11, 1.02], [S + 15, 1]]) - 0.1 * bump(f, H, H + 6);
    p.teteS = [1, 1 + 0.1 * bump(f, S - 1, S + 5) - 0.14 * bump(f, H, H + 6) + 0.07 * bump(nI, 1, 8), 1];
    p.torse = [4 + 2 * noise(seed + 'tx', f / 30), 0, 3 * wobble(f, S + 3, 1, 2.2, 4)];
    p.bras = [brasRepos(1, 0, 4), brasRepos(-1, 0, 4)];
    const sonne = 1 - sm(H + 4, H + 12, f); // étourdi tant que le chapeau n'est pas retombé
    const cherche = sm(H + 6, H + 10, f) * (idee ? 1 - sm(I - 4, I, f) : 1);
    const tourG = cherche * Math.sin(((f - H - 6) * Math.PI) / 13);
    const leveI = idee ? kf(nI, [[-4, 0], [0, -0.3, E.out], [5, 1.1, E.out], [10, 1]]) : sm(I - 4, I, f) * -0.3;
    couVers(
      p,
      12 * sonne * Math.sin(n * 0.55) + 26 * tourG + (idee ? (o.tourne ?? 0) * clamp(leveI, 0, 1) : 0) + wobble(f, H, 6, 2.6, 5),
      6 * sonne * Math.cos(n * 0.55) + 14 * bump(f, H, H + 7) - 12 * leveI + (idee ? 4 * Math.sin(nI * 0.5) * Math.exp(-nI / 14) : 0),
      9 * sonne * Math.sin(n * 0.4 + 1) + 5 * tourG,
    );
    p.regard = idee ? [0, nI < 12 ? 1 : 0] : sonne > 0.5 ? [Math.round(Math.sin(n * 0.9)), Math.round(Math.cos(n * 0.9))] : [Math.round(clamp(tourG * 1.6, -1, 1)), 0];
    p.expr = idee ? (nI < 14 ? 'idee' : 'emerveille') : sonne > 0.5 || cherche > 0.5 ? 'inquiet' : 'penaud';
    if (!idee && sonne > 0.5) p.paupiere = Math.max(p.paupiere, 1) as 0 | 1 | 2; // sonné : les yeux à demi fermés qui roulent
    p.bouche = idee ? (nI < 5 ? 'O' : Math.floor(nI / 5) % 3 === 1 ? 'ouvert' : 'grandSourire') : sonne > 0.5 ? 'ondule' : f % 46 < 6 ? 'O' : 'ondule';
    if ((f >= H && f < H + 3) || (f >= H + 6 && f < H + 8) || (nI >= -3 && nI < 0)) p.paupiere = 2;
    // le chapeau : absent, puis il tombe du ciel en tournoyant, se pose de travers, rebondit ; il saute à l'idée
    const tombe = clamp((f - (H - 10)) / 10, 0, 1);
    p.chapeau =
      f < H - 10
        ? { dy: 0, rx: 0, rz: 0, cache: true }
        : f < H
          ? { dy: 1.5 * (1 - E.in(tombe)), rx: 8 + 360 * (1 - tombe), rz: 34 * (1 - tombe), ry: 200 * (1 - tombe) }
          : {
              dy: Math.abs(wobble(f, H, 0.07, 3.2, 6)) + (idee ? 0.15 * bump(nI, 2, 13) + Math.abs(wobble(nI, 13, 0.03, 3, 7)) : 0),
              rx: 8 + wobble(f, H, 14, 3, 5) + (idee ? -14 * bump(nI, 2, 13) + wobble(nI, 13, 9, 3, 6) : 0),
              rz: 13 * (idee ? 1 - 0.6 * sm(2, 12, nI) : 1) + wobble(f, H, 12, 2.6, 5),
              ry: 16,
            };
    if (idee) {
      // le bras jaillit du tas, doigt levé, puis s'agite pendant qu'il parle
      const sort = kf(nI, [[0, 0], [5, 1.12, E.out], [9, 0.97], [13, 1]]);
      p.bras[i] = mixBras(p.bras[i], brasFK([-168 + 5 * Math.sin(nI * 0.6), 0, c * (24 + 5 * Math.sin(nI * 0.6 + 1))], -6 - 8 * Math.max(0, Math.sin(nI * 0.6)), true), clamp(sort, 0, 1));
      p.s += 0.06 * bump(nI, 0, 7);
      // il se hisse hors du tas : le buste sort à moitié, le doigt passe au-dessus du chapeau
      p.pos = [0, p.pos[1] + 0.2 * clamp(sort, 0, 1.12), 0];
    }
  }
  if (o.effets !== false) {
    const sol = Math.max(0, tasY - 0.02);
    p.particules = [
      ...gerbe(f, C + 1, seed + 'choc', { n: 16, o: [0, 0.3, 0], etal: [0.5, 0.25, 0.4], vh: [0.8, 2.0], vy: [0.5, 1.6], g: 3, frein: 2.5, taille: [0.06, 0.12], couleurs: TERRE, vie: 22 }),
      ...gerbe(f, S, seed + 'sort', { n: 9, o: [0, sol + 0.05, 0], etal: [0.22, 0.02, 0.22], vh: [0.5, 1.3], vy: [1.6, 3.0], g: 9, taille: [0.06, 0.1], couleurs: TOILE, vie: 18, sol }),
      ...(idee ? gerbe(f, I + 1, seed + 'bras', { n: 6, o: [c * 0.4, sol + 0.05, 0.05], etal: [0.08, 0.02, 0.08], vh: [0.4, 1.0], vy: [1.4, 2.4], g: 9, taille: [0.05, 0.085], couleurs: TOILE, vie: 15, sol }) : []),
    ];
  }
  p.reperes = { tete: pointTeteA(p, [0, 0, 0]), ampoule: pointTeteA(p, [0, T / 2 + 0.7, 0]) };
  return p;
}

// ——— L'idée, debout ———
function poseIdee(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const D = cle(o, IDEE_CLES, 'ding');
  const c = o.cote ?? -1;
  const i: 0 | 1 = c > 0 ? 0 : 1;
  const j = (1 - i) as 0 | 1;
  const n = f - D;
  const w = debout(p, f, seed);
  const pre = bump(f, D - 6, D + 1); // il se ramasse
  const saut = n > 0 && n < 9 ? Math.sin((Math.PI * n) / 9) : 0;
  const pose = n >= 9 ? Math.exp(-(n - 9) / 4) * Math.max(0, Math.cos((n - 9) * 0.5)) : 0;
  const eu = kf(n, [[-1, 0], [4, 1, E.out]]); // 0 il réfléchit → 1 eurêka
  p.hanche = 0.605 - 0.08 * pre - 0.06 * pose + 0.004 * p.respire;
  pieds(p, [0.16, 0, 0.05], [-0.16, 0, -0.05], 0, n < -6 ? 16 * Math.max(0, Math.sin(f * 0.8)) : 0); // il tape du pied en réfléchissant
  p.pos = [p.pos[0], 0.15 * saut ** 0.8, 0];
  p.s = 1 - 0.13 * pre + 0.17 * bump(n, 0, 6) - 0.15 * pose + wobble(n, 11, 0.03, 3, 6);
  p.torse = [lerp(7, -7, eu) + 10 * pre + noise(seed + 'tx', f / 40), lerp(-c * 9, (o.tourne ?? 0) * 0.25, eu) + 2 * noise(seed + 'ty', f / 50), 1.6 * w + lerp(c * 3, 0, eu)];
  p.sT = 1 + 0.06 * eu + wobble(n, 4, 0.04, 3, 6) + 0.008 * p.respire;
  couVers(p, lerp(-c * 16, o.tourne ?? 0, eu) + 4 * noise(seed + 'cy', f / 38), lerp(-12, -14, eu) + 12 * pre + 5 * Math.sin(n * 0.5) * Math.exp(-Math.max(0, n) / 12) * (n > 6 ? 1 : 0), lerp(c * 9, 0, eu) + 2 * noise(seed + 'cz', f / 44));
  // il réfléchit : la main au menton (elle tapote), l'autre bras replié sous le coude ; eurêka : le doigt jaillit, l'autre poing sur la hanche
  const menton = pointTeteA(p, [c * 0.12, -T / 2 - 0.02 + 0.015 * Math.sin(f * 0.9), T / 2 + 0.1]);
  const pense: [BrasPose, BrasPose] = [p.bras[0], p.bras[1]];
  pense[i] = brasVers(p, i, enP(p, menton), [c, -0.7, -0.3], true);
  pense[j] = brasVers(p, j, enP(p, [c * 0.14, 0.93, 0.27]), [-c, -0.6, -0.4]);
  const haut: [BrasPose, BrasPose] = [p.bras[0], p.bras[1]];
  haut[i] = brasFK([-166 + wobble(n, 4, 16, 3, 6) + 4 * Math.sin(n * 0.55), 0, c * (30 + 4 * Math.sin(n * 0.55 + 1))], -5 - 9 * Math.max(0, Math.sin(n * 0.55)), true);
  haut[j] = brasVers(p, j, enP(p, [-c * 0.3, 0.81, 0.01]), [-c, 0.1, -0.5]);
  p.bras = [mixBras(pense[0], haut[0], eu), mixBras(pense[1], haut[1], eu)];
  p.regard = n < -4 ? [noise(seed + 'rg', f / 16) > 0 ? -c : 0, 1] : [0, n < 10 ? 1 : 0];
  p.expr = n < -4 ? 'plisse' : n < 0 ? 'neutre' : n < 16 ? 'idee' : 'emerveille';
  p.bouche = n < -4 ? 'moue' : n < 0 ? 'neutre' : n < 5 ? 'O' : Math.floor(n / 5) % 3 === 1 ? 'ouvert' : 'grandSourire';
  if (n >= -3 && n < 0) p.paupiere = 2;
  // le chapeau décolle un temps après lui et retombe en rebondissant
  p.chapeau = { dy: 0.17 * bump(n, 2, 14) + Math.abs(wobble(n, 14, 0.035, 3, 7)), rx: -13 * bump(n, 2, 14) + wobble(n, 14, 10, 3, 6) + 3 * pre, rz: wobble(n, 14, -7, 2.5, 6) + lerp(c * 4, 0, eu) };
  if (o.effets !== false) p.particules = gerbe(f, D + 9, seed + 'pose', { n: 9, o: [0, 0.04, 0.02], etal: [0.22, 0.02, 0.16], vh: [0.5, 1.2], vy: [0.3, 0.8], g: 1.4, frein: 3.5, taille: [0.045, 0.085], couleurs: TERRE, vie: 18 });
  p.reperes = { tete: pointTeteA(p, [0, 0, 0]), ampoule: [0, HAUTEUR + 0.55 + p.pos[1], 0] };
  return p;
}

// ——— S'approche accroupi, mains tendues (L09) ———
/** Avance (blocs, le long de son +Z) de l'approche : vitesse constante, puis il s'immobilise à `cles.arret` (sur un nombre entier de pas). */
export function avanceApproche(f: number, o: OptionsAction = {}): number {
  const a = o.allure ?? 1;
  const v = APPROCHE_VITESSE * a;
  const A = cle(o, APPROCHE_CLES, 'arret');
  if (f <= 0) return 0;
  if (A >= 50000) return v * f;
  const L = APPROCHE_LONGUEUR * a;
  const total = Math.max(1, Math.round((v * A) / L)) * L;
  const u = clamp(f / Math.max(1, A), 0, 1);
  // linéaire, puis freinage doux sur le dernier cinquième
  return total * (u < 0.8 ? u / 0.9 : 1 - ((1 - u) * (1 - u)) / 0.36);
}
/** Position des mains tendues (repère du personnage) autour du point visé. */
const mainsTendues = (cible: V3, ecart: number, dy = 0, dz = 0): [V3, V3] => [
  [cible[0] + ecart, cible[1] + 0.06 + dy, cible[2] - 0.02 + dz],
  [cible[0] - ecart, cible[1] + 0.06 + dy, cible[2] - 0.02 + dz],
];
function poseApproche(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const a = o.allure ?? 1;
  const L = APPROCHE_LONGUEUR * a;
  const A = cle(o, APPROCHE_CLES, 'arret');
  const marche = A >= 50000 ? 1 : 1 - sm(A - 3, A + 5, f);
  const ph = frac(avanceApproche(f, o) / (2 * L));
  // à pas de loup : sur la pointe des pieds, le genou monte haut, le pied se repose tout doucement
  const pied = (u: number): { z: number; y: number; a: number } => {
    if (u < 0.5) return { z: L / 2 - L * (u / 0.5), y: 0, a: 22 * marche };
    const t = (u - 0.5) / 0.5;
    return { z: -L / 2 + L * E.inOut(t), y: 0.21 * Math.sin(Math.PI * t) ** 0.9, a: 22 * marche + 34 * Math.sin(Math.PI * t) };
  };
  const g = pied(ph), d = pied((ph + 0.5) % 1);
  const s2 = Math.sin(4 * Math.PI * ph), s1 = Math.sin(2 * Math.PI * ph);
  p.hanche = 0.455 + 0.045 * Math.sin(2 * Math.PI * ph) ** 2 * marche + 0.004 * p.respire;
  pieds(p, [0.13, g.y, g.z], [-0.13, d.y, d.z], g.a, d.a);
  p.s = 1 + 0.035 * s2 * marche;
  p.sT = 1 + 0.03 * Math.sin(4 * Math.PI * ph + 1) * marche + 0.012 * p.respire;
  p.torse = [29 + 3.5 * s2 * marche + noise(seed + 'tx', f / 30), 6 * Math.cos(2 * Math.PI * ph) * marche, 2.5 * s1 * marche];
  const cible = o.cible ?? ATTRAPE_CIBLE;
  couVers(p, 3 * noise(seed + 'cy', f / 30), 13 + 3 * Math.sin(4 * Math.PI * ph - 0.8) * marche, 3 * s1 * marche + 2 * noise(seed + 'cz', f / 40));
  // mains tendues, qui remuent en décalé (« viens là… »)
  const [mg, md] = mainsTendues(cible, 0.2);
  mg[1] += 0.035 * Math.sin(f * 0.42);
  md[1] += 0.035 * Math.sin(f * 0.42 + 2.2);
  mg[2] += 0.02 * Math.sin(f * 0.42 + 1);
  md[2] += 0.02 * Math.sin(f * 0.42 + 3.2);
  p.bras = [brasVers(p, 0, enP(p, mg), [1, -0.5, -0.4]), brasVers(p, 1, enP(p, md), [-1, -0.5, -0.4])];
  p.regard = [0, -1];
  p.expr = 'neutre';
  p.bouche = noise(seed + 'b', f / 24) > 0.1 ? 'langue' : 'sourire';
  p.chapeau = { dy: 0.012 * Math.max(0, Math.sin(4 * Math.PI * ph - 1.2)) * marche, rx: 3 + 4 * Math.sin(4 * Math.PI * ph - 0.9) * marche, rz: 3 * Math.sin(2 * Math.PI * ph - 0.8) * marche };
  p.reperes = { mains: [cible[0], cible[1] + 0.1, cible[2] - 0.1], cible };
  return p;
}

// ——— Les mains se referment sur le vide ; il reste là, penaud (L09, fin) ———
function poseMainsVides(f: number, seed: string, o: Opts): Pose {
  const p = nouvelle(o);
  vie(p, f, seed, { regard: false });
  const Sa = cle(o, VIDES_CLES, 'saisit'), V = cle(o, VIDES_CLES, 'vide'), Ch = cle(o, VIDES_CLES, 'cherche'), Pn = cle(o, VIDES_CLES, 'penaud');
  const tourne = o.tourne ?? 35;
  const L = APPROCHE_LONGUEUR * (o.allure ?? 1);
  const cible = o.cible ?? ATTRAPE_CIBLE;
  const ouvre = bump(f, Sa - 7, Sa); // anticipation : il écarte les bras et se grandit
  const plonge = bump(f, Sa - 1, Sa + 7);
  const ferme = kf(f, [[Sa - 1, 0], [Sa + 2, 1, E.in], [V + 3, 1], [V + 11, 0.3], [Pn, 0.3], [Pn + 14, 0.12]]);
  const realise = sm(V, V + 8, f);
  const cherche = kf(f, [[Ch - 3, 0], [Ch, -0.14, E.out], [Ch + 7, 1.06], [Ch + 12, 1]]);
  const penaud = sm(Pn, Pn + 14, f);
  const soupir = bump(f, Pn + 2, Pn + 24);
  p.hanche = 0.455 + 0.035 * ouvre - 0.055 * plonge + 0.035 * realise + 0.02 * penaud - 0.02 * soupir + 0.004 * p.respire;
  pieds(p, [0.13, 0, L / 2], [-0.13, 0, -L / 2], 22 * (1 - sm(Sa, Sa + 4, f)), 22 * (1 - sm(Sa, Sa + 4, f)));
  p.s = 1 + 0.06 * ouvre - 0.12 * bump(f, Sa, Sa + 6) + wobble(f, Sa + 6, 0.03, 3, 6);
  p.sT = 1 + 0.04 * ouvre - 0.07 * soupir + 0.012 * p.respire;
  p.torse = [29 - 9 * ouvre + 15 * plonge - 9 * realise - 5 * penaud + 4 * soupir + noise(seed + 'tx', f / 34), tourne * 0.12 * clamp(cherche, 0, 1), 1.5 * noise(seed + 'tz', f / 40)];
  // les mains : elles s'écartent, claquent l'une vers l'autre, se rouvrent lentement, restent tendues et retombent un peu
  const espoir = bump(f, Pn + 28, Pn + 37); // un dernier petit geste, pour rien
  const [mg, md] = mainsTendues(cible, lerp(0.2 + 0.15 * ouvre, 0.085, clamp(ferme + 0.25 * espoir, 0, 1)), 0.09 * ouvre - 0.05 * plonge - 0.07 * penaud + 0.012 * Math.sin(f * 0.21), 0.09 * plonge - 0.03 * penaud);
  md[1] += 0.01 * Math.sin(f * 0.21 + 2);
  p.bras = [brasVers(p, 0, enP(p, mg), [1, -0.5, -0.4]), brasVers(p, 1, enP(p, md), [-1, -0.5, -0.4])];
  // la tête : sur l'animal, fière (yeux fermés de plaisir), puis sur ses mains vides, puis elle cherche, puis s'incline
  const fier = sm(Sa + 2, Sa + 6, f) * (1 - realise);
  couVers(
    p,
    tourne * cherche * (1 - 0.25 * penaud) + wobble(f, Ch + 7, 5, 2.4, 5) + (penaud > 0.9 ? 3 * Math.sin(f * 0.16) : 0),
    13 - 15 * fier + 13 * realise * (1 - clamp(cherche, 0, 1)) - 6 * clamp(cherche, 0, 1) + 9 * penaud + 3 * noise(seed + 'cx', f / 30),
    7 * penaud * Math.sign(tourne || 1) + 2 * noise(seed + 'cz', f / 44),
  );
  const g = Math.sign(tourne) || 0;
  p.regard = cherche > 0.5 ? [g, penaud > 0.5 ? -1 : 0] : realise > 0.3 ? [0, -1] : [0, fier > 0.5 ? 0 : -1];
  p.expr = f < Sa + 2 ? 'neutre' : !realise ? 'content' : f < Ch + 5 ? 'inquiet' : f < Pn ? 'surpris' : 'penaud';
  p.bouche = f < Sa + 2 ? 'langue' : !realise ? 'grandSourire' : f < Ch + 5 ? 'neutre' : f < Pn ? 'O' : f > Pn + 2 && f < Pn + 22 ? 'boude' : 'ondule';
  // double clignement devant ses mains vides, clignement lent une fois penaud
  if ((f >= V + 5 && f < V + 7) || (f >= V + 10 && f < V + 12) || (f >= Pn + 16 && f < Pn + 20)) p.paupiere = 2;
  // le chapeau glisse sur le front quand il plonge, se remet mal, s'affaisse avec lui
  p.chapeau = { dy: 0.03 * bump(f, Sa, Sa + 8), rx: 3 + 12 * plonge + wobble(f, Sa + 7, 9, 3, 6) + 6 * penaud, rz: wobble(f, Sa + 7, -6, 2.6, 6) + 4 * penaud * (g || 1) };
  if (o.effets !== false) {
    const m: V3 = [cible[0], cible[1] + 0.05, cible[2]];
    p.particules = gerbe(f, Sa + 2, seed + 'pof', { n: 7, o: m, etal: [0.05, 0.04, 0.05], vh: [0.5, 1.1], vy: [-0.2, 0.9], g: 1, frein: 5, taille: [0.035, 0.06], couleurs: ['#ffffff', '#f4f1e6', '#e3ecd0'], vie: 11 });
  }
  p.reperes = { mains: [cible[0], mg[1], mg[2]], cible };
  return p;
}

// ——— Chapeau qui s'envole : trajectoire pure (il monte, dérive, redescend en feuille morte, se pose) ———
export type VolChapeau = { /** base de la calotte, dans le repère où `depart` est donné */ p: V3; /** rotation en degrés (ordre YXZ) */ r: V3; pose: boolean; /** âge auquel il touche le sol */ atterrit: number };
/**
 * Vol du chapeau, `age` images après qu'il a quitté la tête. `depart` = point de départ (base de la calotte) ;
 * `sol` = hauteur où il se pose (défaut 0) ; `derive` = déplacement horizontal total (défaut : en arrière et sur sa gauche).
 */
export function volChapeau(age: number, depart: V3, opts: { sol?: number; derive?: V3 } = {}): VolChapeau {
  const sol = opts.sol ?? 0;
  const dv = opts.derive ?? [0.35, 0, -0.6];
  const ys: number[] = [depart[1]];
  let y = depart[1], vy = 0.1, Tm = 240;
  for (let k = 1; k <= 240; k++) {
    vy = Math.max(vy - 0.011, -0.042 * (1 + 0.35 * Math.sin(k * 0.5)));
    y += vy;
    if (y <= sol) {
      Tm = k;
      break;
    }
    ys.push(y);
  }
  if (age <= 0) return { p: depart, r: [0, 0, 0], pose: false, atterrit: Tm };
  const t = Math.min(age, Tm);
  const i0 = Math.min(ys.length - 1, Math.floor(t)), i1 = Math.min(ys.length - 1, i0 + 1);
  const yy = age >= Tm ? sol : lerp(ys[i0], ys[i1], t - Math.floor(t));
  const k = (1 - Math.exp(-t / 10)) / (1 - Math.exp(-Tm / 10));
  const balance = Math.sin(t * 0.5) * Math.min(1, t / 8);
  const fin = clamp((Tm - t) / 6, 0, 1); // il se remet à plat en arrivant au sol
  const ap = age - Tm;
  const culbute = 360 * E.out(clamp(t / Math.max(6, Math.min(16, Tm - 3)), 0, 1));
  return {
    p: [depart[0] + dv[0] * k + 0.17 * balance * fin, yy + (ap > 0 ? 0.07 * bump(ap, 0, 7) : 0), depart[2] + dv[2] * k + 0.06 * Math.cos(t * 0.5) * fin],
    r: [culbute + 20 * Math.sin(t * 0.5 + 0.6) * fin + wobble(ap, 0, 9, 2.6, 6), 22 * t, -24 * Math.cos(t * 0.5) * fin * Math.min(1, t / 6) + wobble(ap, 0, -11, 2.2, 5)],
    pose: age >= Tm,
    atterrit: Tm,
  };
}

// ——— Inscription ———
export const ACTIONS_GARDE: ActionGarde[] = ['court', 'ouvrePorte', 'enseveli', 'idee', 'approche', 'mainsVides', 'pataugeAffole'];
enregistreActions(ACTIONS_GARDE, {
  pose: (action, f, graine, o) => {
    switch (action as ActionGarde) {
      case 'court':
        return poseCourt(f, graine, o);
      case 'ouvrePorte':
        return poseOuvrePorte(f, graine, o);
      case 'enseveli':
        return poseEnseveli(f, graine, o);
      case 'idee':
        return poseIdee(f, graine, o);
      case 'approche':
        return poseApproche(f, graine, o);
      case 'mainsVides':
        return poseMainsVides(f, graine, o);
      default:
        return posePataugeAffole(f, graine, o);
    }
  },
  avance: (action, f, o) => (action === 'court' ? avanceCourt(f, o) : action === 'approche' ? avanceApproche(f, o) : action === 'pataugeAffole' ? deplacementBase('patauge', f) : 0),
});
