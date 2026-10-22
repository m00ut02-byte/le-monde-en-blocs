import { blinkAt, bump, E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import { ASSIS, ASSIS_CROISE, ASSISE_CAISSE, avanceRetour, FIER, FILE_CYCLE, imagesRetour, RETOUR_DISTANCE, SORT_CAISSE, SOUPIR } from './constantesParachute';
import { base, clamp, epauleRacine, G, gerbe, lerp, paupiereDe, porteBranche, POUSSIERE, r01, rad, vie } from './poses';
import type { Bras, OptionsAction, Particule, Pose } from './poses';

// Actions ajoutées pour la vidéo 3 « les castors parachutés ».
// Même contrat que poses.ts : fonctions PURES de l'image locale f (0 = début de l'action) → Pose complète.
// ATTENTION (import circulaire avec poses.ts) : aucune valeur importée de poses.ts n'est lue au niveau du
// module, seulement à l'intérieur des fonctions.

const TAU = Math.PI * 2;
const SOUFFLE = ['#f6f6f2', '#e4e8ec', '#ffffff'];
const SUEUR = ['#8fd4ff', '#6fc2f5', '#c4ecff'];
const ETOILES = ['#ffe14d', '#fff3a0', '#ffc933'];

/** Bras tendu vers un point [y, z] du repère du castor (comme brasVers, mais avec le décalage en z du corps et plus d'allonge). */
function brasSur(pitchDeg: number, posY: number, posZ: number, cible: [number, number], roll = 0): Bras {
  const [sy, sz] = epauleRacine(pitchDeg, posY);
  const dy = cible[0] - sy, dz = cible[1] - posZ - sz;
  const a = rad(pitchDeg);
  const by = dy * Math.cos(a) + dz * Math.sin(a);
  const bz = -dy * Math.sin(a) + dz * Math.cos(a);
  return { rot: [(Math.atan2(-bz, -by) * 180) / Math.PI, 0, roll], len: clamp(Math.hypot(dy, dz) / G.bras, 0.6, 1.8) };
}

const v3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** Fondu entre deux poses : les valeurs continues sont interpolées, le visage et les accessoires basculent à mi-chemin. */
function melange(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const d = k < 0.5 ? a : b;
  return {
    ...d,
    pos: v3(a.pos, b.pos, k),
    yaw: lerp(a.yaw, b.yaw, k),
    roll: lerp(a.roll, b.roll, k),
    s: lerp(a.s, b.s, k),
    pitch: lerp(a.pitch, b.pitch, k),
    torse: lerp(a.torse, b.torse, k),
    respire: lerp(a.respire, b.respire, k),
    cou: v3(a.cou, b.cou, k),
    oreilles: [v3(a.oreilles[0], b.oreilles[0], k), v3(a.oreilles[1], b.oreilles[1], k)],
    bras: [
      { rot: v3(a.bras[0].rot, b.bras[0].rot, k), len: lerp(a.bras[0].len, b.bras[0].len, k) },
      { rot: v3(a.bras[1].rot, b.bras[1].rot, k), len: lerp(a.bras[1].len, b.bras[1].len, k) },
    ],
    jambes: [lerp(a.jambes[0], b.jambes[0], k), lerp(a.jambes[1], b.jambes[1], k)],
    queue: [v3(a.queue[0], b.queue[0], k), v3(a.queue[1], b.queue[1], k)],
    museau: lerp(a.museau, b.museau, k),
    teteYaw: a.teteYaw === undefined && b.teteYaw === undefined ? undefined : lerp(a.teteYaw ?? a.cou[1], b.teteYaw ?? b.cou[1], k),
    particules: [...a.particules, ...b.particules],
  };
}

/** Pose assise de base : corps redressé, centré dans la caisse, queue ramenée vers l'avant sous lui. */
function assied(p: Pose, pitch: number = ASSIS.pitch) {
  p.pitch = pitch;
  p.pos = [0, 0, ASSIS.z];
  p.jambes = [-12, -12];
  p.queue = [[-180 - pitch, 0, 0], [-55, 0, 0]];
}

/** Petit nuage d'haleine (soupir) sorti du museau, vers +Z local. */
function haleine(f: number, t0: number, seed: string, y: number, z: number, n = 5): Particule[] {
  return gerbe(f, t0, seed, { n, o: [0, y, z], etal: [0.05, 0.02, 0.02], vh: [0.35, 0.8], vy: [-0.25, 0.1], dir: [-22, 22], g: 0.2, frein: 3.5, taille: [0.04, 0.07], couleurs: SOUFFLE, vie: 17, gonfle: true, sol: -9 });
}

// ————————————————————————————————————————————————————————————————
// caisseVent (L01) : assis dans la caisse qui tombe, pattes agrippées au bord, tête qui dépasse. Le vent de
// la chute lui rabat les oreilles et fait battre ses joues ; yeux ronds affolés, pupilles qui tressautent.
// Toutes les ~2 s il risque un œil vers le bas, puis ferme les yeux très fort.
// ————————————————————————————————————————————————————————————————
export function caisseVent(f: number, seed: string, opts: OptionsAction = {}): Pose {
  const p = base();
  const v = clamp(opts.vent ?? 1, 0, 1);
  const bord = opts.bord ?? ASSISE_CAISSE.bord;
  const tr = (k: string, d = 1.7) => noise(seed + k, f / d);
  assied(p, ASSIS.pitch + 7);
  // cycle de panique : regarde en bas (peek) → ferme les yeux → rouvre
  const C = 64, c = ((f % C) + C) % C;
  const peek = bump(c, 30, 46);
  const ferme = c >= 44 && c < 56;
  p.pitch += 2.2 * tr('p') * v + 3 * Math.sin(f * 0.21) + 5 * peek;
  p.pos = [0.014 * tr('x') * v, 0.016 * tr('y') * v + 0.02 * Math.sin(f * 0.33), ASSIS.z + 0.02 + 0.02 * peek];
  p.s = 1.05 + 0.03 * Math.sin(f * 0.9) * v + 0.02 * tr('s') - (ferme ? 0.07 * bump(c, 44, 50) : 0);
  p.cou = [-p.pitch - 12 + 20 * peek + 4 * Math.sin(f * 0.27) + 3 * tr('c') * v - (ferme ? 8 : 0), 0, 6 * noise(seed + 'nr', f / 9)];
  p.teteYaw = 13 * noise(seed + 'ny', f / 13) * (1 - peek);
  // oreilles rabattues en arrière, qui claquent ; joues qui battent (les deux côtés décalés)
  const bat = (ph: number) => Math.sin(f * 2.3 + ph) * 0.6 + tr('o' + ph, 1.3) * 0.4;
  p.oreilles = [[-42 * v + 24 * bat(0) * v, 0, 14 + 12 * bat(1) * v], [-42 * v + 24 * bat(2) * v, 0, -14 - 12 * bat(3) * v]];
  p.joues = [(26 + 22 * (Math.sin(f * 2.1) * 0.6 + tr('j', 1.2) * 0.4)) * v, (26 + 22 * (Math.sin(f * 2.1 + 1.9) * 0.6 + tr('k', 1.2) * 0.4)) * v];
  const a = brasSur(p.pitch, p.pos[1], p.pos[2], bord, -9), b = brasSur(p.pitch, p.pos[1], p.pos[2], bord, 9);
  p.bras = [{ rot: [a.rot[0] + 2 * tr('a'), 0, a.rot[2]], len: a.len }, { rot: [b.rot[0] + 2 * tr('b'), 0, b.rot[2]], len: b.len }];
  p.expr = ferme ? 'serre' : 'affole';
  p.bouche = ferme ? 'serre' : 'cri';
  p.museau = 1.05 + 0.06 * Math.abs(Math.sin(f * 0.8));
  // pupilles qui tressautent (changent toutes les 3 images), vers le bas pendant qu'il regarde le vide
  const i = Math.floor(f / 3);
  p.regard = [[-1, 0, 1][Math.floor(r01(seed, i, 41) * 3)], peek > 0.3 ? -1 : [0, 0, 1][Math.floor(r01(seed, i, 42) * 3)]];
  // touffes de poils arrachées par le vent, qui filent vers le haut
  const parts: Particule[] = [];
  for (let t0 = Math.max(0, f - 12); t0 <= f; t0++) {
    if (t0 % 4 !== 0 || v < 0.3) continue;
    const age = f - t0, k = t0 / 4;
    const x = (r01(seed + 'pv', k, 1) - 0.5) * 0.7;
    parts.push({ p: [x + 0.03 * Math.sin(age + k), 1.0 + age * 0.085, ASSIS.z - 0.25 + (r01(seed + 'pv', k, 2) - 0.5) * 0.3], s: 0.03 * (1 - age / 13), c: ['#9a6438', '#c39262', '#e6c9a0'][k % 3], r: [age * 40, age * 25, 0] });
  }
  p.particules = parts;
  return p;
}

// ————————————————————————————————————————————————————————————————
// caisseSerein (L11) : même assise, mais calme et fier. Bien droit, menton levé, une patte posée sur le bord
// comme un capitaine, l'autre sur le cœur ; la brise fait frémir oreilles et joues ; il inspire fièrement.
// ————————————————————————————————————————————————————————————————
export function caisseSerein(f: number, seed: string, opts: OptionsAction = {}): Pose {
  const p = base();
  const bord = opts.bord ?? ASSISE_CAISSE.bord;
  const souffle = Math.sin((TAU * f) / 82);
  assied(p, ASSIS.pitch - 5);
  // grande inspiration fière toutes les ~3 s
  const C = 92, c = ((f % C) + C) % C;
  const gonfle = bump(c, 40, 70) ** 0.7;
  p.pitch += 1.4 * souffle - 3 * gonfle;
  p.pos = [0, 0.012 * Math.sin(f * 0.19), ASSIS.z - 0.01];
  p.s = 1.03 + 0.016 * souffle + 0.03 * gonfle;
  p.torse = 1.08 + 0.014 * souffle + 0.06 * gonfle;
  p.respire = souffle + gonfle;
  p.cou = [-p.pitch - 15 - 4 * gonfle + 2 * Math.sin(f * 0.11), 0, 4 * Math.sin(f * 0.07)];
  p.teteYaw = 16 * Math.sin((TAU * f) / 130) + 4 * noise(seed + 'ny', f / 40);
  p.oreilles = [[-14 + 7 * Math.sin(f * 0.9) + 3 * noise(seed + 'o1', f / 3), 0, 5], [-14 + 7 * Math.sin(f * 0.9 + 1.4) + 3 * noise(seed + 'o2', f / 3), 0, -5]];
  const a = brasSur(p.pitch, p.pos[1], p.pos[2], bord, -9);
  p.bras = [a, { rot: [-58 + 3 * souffle - 6 * gonfle, 0, 32], len: 0.9 }];
  p.expr = 'serein';
  p.bouche = 'sourire';
  vie(p, f, seed, { regard: false });
  p.regard = [Math.round(Math.sin((TAU * f) / 130) * 0.8), 0];
  return p;
}

// ————————————————————————————————————————————————————————————————
// surchauffe (L05) : affalé dans sa caisse, il halète (langue pendante), les joues écarlates, la sueur perle
// (petits cubes) ; il s'évente avec sa queue dressée à côté de sa tête et s'essuie le front de temps en temps.
// La queue est trichée (attachée dans son dos et étirée) : à filmer de face ou de trois quarts avant.
// ————————————————————————————————————————————————————————————————
export function surchauffe(f: number, seed: string, opts: OptionsAction = {}): Pose {
  const p = base();
  const bord = opts.bord ?? ASSISE_CAISSE.bord;
  const w = 0.84; // halètement : ~4 par seconde
  const hal = Math.sin(f * w);
  assied(p, ASSIS.pitch + 9);
  // la tête dodeline, de plus en plus lourde, puis il se reprend
  const lourd = 0.5 + 0.5 * Math.sin(f * 0.06 - 1);
  p.pitch += 3 * lourd + 1.2 * hal;
  p.pos = [0.015 * Math.sin(f * 0.07), 0, ASSIS.z];
  p.s = 0.95 + 0.035 * hal - 0.02 * lourd;
  p.torse = 1.03 + 0.05 * Math.sin(f * w + 0.6);
  p.respire = hal;
  // il s'essuie le front de la patte −X toutes les ~2,5 s
  const C = 76, c = ((f % C) + C) % C;
  const essuie = kf(c, [[40, 0], [47, 1, E.outBack], [60, 1], [67, 0]]);
  p.cou = [-p.pitch + 4 + 9 * lourd + 2.5 * hal - 6 * essuie, 0, 11 * Math.sin(f * 0.05) + 6 * essuie];
  p.teteYaw = 10 * Math.sin(f * 0.07) - 8 * essuie;
  p.langue = 1 + 0.22 * Math.sin(f * w + 1.2);
  p.bouche = 'langue';
  p.museau = 1.04 + 0.05 * Math.max(0, hal);
  p.expr = 'chaud';
  p.oreilles = [[-20 - 6 * lourd + 3 * hal, 0, 24], [-20 - 6 * lourd + 3 * hal, 0, -24]];
  const a = brasSur(p.pitch, p.pos[1], p.pos[2], bord, -6);
  const repos = brasSur(p.pitch, p.pos[1], p.pos[2], bord, 6);
  p.bras = [
    { rot: [a.rot[0] + 2 * hal, 0, a.rot[2]], len: a.len },
    { rot: [lerp(repos.rot[0], -158, essuie) + (essuie > 0.9 ? 10 * Math.sin(c * 1.6) : 0), 0, lerp(repos.rot[2], -16, essuie)], len: lerp(repos.len, 1.25, essuie) },
  ];
  // éventail : la queue dressée à côté de la tête (côté +X), agitée vite ; elle faiblit puis repart
  const force = 0.55 + 0.45 * Math.sin(f * 0.085 + 0.5);
  const wf = 0.66;
  p.queueRacine = { at: [0.27, 0.34, ASSIS.z - 0.44], rot: [0, 0, -24 - 15 * force * Math.sin(f * wf)], long: 1.55 };
  p.queue = [[90, 0, 0], [16 * force * Math.sin(f * wf - 1.3) - 6, 0, -10 * force * Math.sin(f * wf - 0.7)]];
  vie(p, f, seed, { regard: false });
  p.regard = [0, lourd > 0.8 ? 1 : 0];
  // sueur : des gouttes perlent aux tempes et tombent ; d'autres giclent quand il s'essuie
  const parts: Particule[] = [];
  for (let t0 = Math.max(0, f - 20); t0 <= f; t0++) {
    if (t0 % 5 !== 0) continue;
    const cote = (t0 / 5) % 2 ? 1 : -1;
    parts.push(
      ...gerbe(f, t0, `${seed}su${t0}`, { n: 1, o: [cote * 0.34, 1.02, ASSIS.z - 0.05], etal: [0.03, 0.06, 0.08], vh: [0.25, 0.6], vy: [0.5, 1.1], dir: cote > 0 ? [50, 110] : [-110, -50], g: 6.5, taille: [0.06, 0.08], couleurs: SUEUR, vie: 19, rebond: 0, sol: -9 }).map((q) => ({ ...q, r: [0, 0, 0] as V3 })),
    );
  }
  const k0 = f - c + 49;
  for (const t0 of [k0, k0 - C]) {
    parts.push(...gerbe(f, t0, `${seed}es${t0}`, { n: 5, o: [-0.2, 1.12, ASSIS.z + 0.05], etal: [0.08, 0.03, 0.05], vh: [0.5, 1.2], vy: [0.6, 1.4], dir: [-150, -30], g: 7, taille: [0.035, 0.05], couleurs: SUEUR, vie: 16, rebond: 0, sol: -9 }));
  }
  p.particules = parts;
  return p;
}

// ————————————————————————————————————————————————————————————————
// blase : pose tenue, debout sur ses quatre pattes, en trois niveaux.
//  1 = un peu sonné (il tangue, pupilles désaccordées, étoiles qui tournent, il secoue la tête) ;
//  2 = paupières mi-closes (immobile, regard en coin, long soupir par le nez) ;
//  3 = totalement résigné (avachi, tête basse, oreilles tombantes, gros soupir).
// ————————————————————————————————————————————————————————————————
export function blase(f: number, seed: string, opts: OptionsAction = {}): Pose {
  const n = opts.niveau ?? 2;
  const p = base();
  const parts: Particule[] = [];
  if (n === 1) {
    const a = f * 0.2;
    const C = 64, c = ((f % C) + C) % C;
    const secoue = c >= 44 && c < 58;
    p.roll = 6 * Math.sin(a);
    p.pos = [0.045 * Math.sin(a - 0.8), 0, 0];
    p.s = 1 + 0.03 * Math.sin(a * 2);
    p.pitch = -3 + 3 * Math.sin(a * 0.7);
    p.cou = [4 + 6 * Math.sin(a * 1.1), 10 * Math.cos(a * 1.1) + (secoue ? 28 * Math.sin((c - 44) * 1.5) * (1 - (c - 44) / 14) : 0), 9 * Math.sin(a * 0.8)];
    p.expr = secoue ? 'serre' : 'sonne';
    p.bouche = secoue ? 'serre' : 'ouvert';
    p.oreilles = [[-8 + (secoue ? 18 * Math.sin((c - 44) * 1.5) : 0), 0, 24 + 6 * Math.sin(a)], [12 + (secoue ? -18 * Math.sin((c - 44) * 1.5) : 0), 0, -6 + 6 * Math.sin(a + 1)]];
    p.bras = [{ rot: [9 * Math.sin(a), 0, 12], len: 1 }, { rot: [-9 * Math.sin(a), 0, -12], len: 1 }];
    p.jambes = [7 * Math.sin(a), -7 * Math.sin(a)];
    p.queue = [[-35, 20 * Math.sin(a - 0.6), 0], [32, 26 * Math.sin(a - 1.2), 0]];
    vie(p, f, seed, { regard: false, clign: !secoue });
    p.regard = [0, 0];
    // trois étoiles tournent au-dessus de la tête
    if (!secoue) {
      for (let i = 0; i < 3; i++) {
        const ang = f * 0.28 + (i * TAU) / 3;
        parts.push({ p: [p.pos[0] + 0.27 * Math.sin(ang), 0.93 + 0.03 * Math.sin(ang * 2 + i), 0.4 + 0.2 * Math.cos(ang)], s: 0.062, c: ETOILES[i], r: [f * 9, f * 13 + i * 40, 45] });
      }
    }
  } else if (n === 2) {
    const lent = Math.sin((TAU * f) / 84);
    const C = 96, c = ((f % C) + C) % C;
    const souf = bump(c, 58, 84);
    p.respire = lent;
    p.pitch = -2 + lent + 2 * souf;
    p.s = 1 + 0.018 * lent - 0.045 * souf;
    p.torse = 1 - 0.03 * souf;
    p.cou = [5 - 2 * lent + 6 * souf, 5 * noise(seed + 'ny', f / 60), 4];
    p.expr = 'blase';
    p.bouche = 'pince';
    p.oreilles = [[-8, 0, 10], [-8, 0, -10]];
    // la queue tapote le sol d'agacement
    const tap = 14 * Math.max(0, Math.sin(f * 0.42)) ** 3;
    p.queue = [[-35 - 2 * lent + tap * 0.4, 30 + 6 * Math.sin(f * 0.05), 0], [32 - tap, 30 + 10 * Math.sin(f * 0.05 - 0.7), 0]];
    p.bras = [{ rot: [2 * lent, 0, 0], len: 1 }, { rot: [2 * lent, 0, 0], len: 1 }];
    vie(p, f, seed, { regard: false });
    p.regard = [Math.floor(f / 44) % 3 === 1 ? 1 : 0, 0];
    parts.push(...haleine(f, f - c + 62, seed + 'h' + (f - c), 0.3, 0.78, 3));
  } else {
    const lent = Math.sin((TAU * f) / 110);
    const C = 104, c = ((f % C) + C) % C;
    const insp = bump(c, 56, 72), exp = bump(c, 72, 96);
    p.respire = lent;
    p.s = 0.9 + 0.014 * lent + 0.07 * insp - 0.03 * exp;
    p.pitch = 5 - 5 * insp + 2 * exp;
    p.torse = 0.97 + 0.07 * insp;
    p.cou = [11 + 2 * lent - 9 * insp + 6 * exp, 3 * noise(seed + 'ny', f / 70), -6];
    p.expr = 'resigne';
    p.bouche = c >= 72 && c < 86 ? 'ouvert' : 'pince';
    p.oreilles = [[-22 + 8 * insp, 0, 22 - 10 * insp], [-22 + 8 * insp, 0, -22 + 10 * insp]];
    p.bras = [{ rot: [6, 0, 6], len: 0.88 }, { rot: [6, 0, -6], len: 0.88 }];
    p.queue = [[-38, 8, 0], [30 + wobble(c, 20, 9, 3, 5), 12, 0]];
    vie(p, f, seed, { regard: false });
    p.regard = [0, -1];
    parts.push(...haleine(f, f - c + 74, seed + 'h' + (f - c), 0.2, 0.74));
  }
  p.particules = parts;
  return p;
}

// ————————————————————————————————————————————————————————————————
// sortCaisse (L08) : assis dans la caisse, il s'accroupit, bondit par-dessus le bord et se pose devant
// (SORT_CAISSE.avance plus loin, géré par deplacementCastor), puis enchaîne sur la pose « blase » du niveau.
// Niveau 1 : grand bond, réception qui titube ; 2 : bond sec, il ne bronche pas ; 3 : petit bond lourd, il s'avachit.
// ————————————————————————————————————————————————————————————————
export function sortCaisse(f: number, seed: string, opts: OptionsAction = {}): Pose {
  const n = opts.niveau ?? 1;
  const { envol: A, sol: S } = SORT_CAISSE;
  const bord = opts.bord ?? ASSISE_CAISSE.bord;
  if (f >= S) {
    const t = f - S;
    const p = blase(t, seed, opts);
    const p0 = p.pitch;
    p.s += wobbleCos(f, S, -[0.24, 0.17, 0.12][n - 1], 3, 6);
    p.pitch += (9 - p0) * (1 - E.out(clamp(t / 8, 0, 1)));
    if (n === 1) {
      // il titube : deux pas de côté en perdant l'équilibre
      p.roll += wobbleCos(f, S, 13, 1.5, 2.2);
      p.pos = [p.pos[0] + wobble(f, S, 0.12, 1.5, 2.2), p.pos[1], p.pos[2]];
    }
    const orl = wobble(f, S, 24, 4, 6);
    p.oreilles = [[p.oreilles[0][0] + orl, 0, p.oreilles[0][2]], [p.oreilles[1][0] + wobble(f, S + 1, 24, 4, 6), 0, p.oreilles[1][2]]];
    p.queue = [[p.queue[0][0] + wobble(f, S + 1, 20, 3, 6), p.queue[0][1], 0], [p.queue[1][0] + wobble(f, S + 3, 28, 3, 5), p.queue[1][1], 0]];
    p.particules = [
      ...p.particules,
      ...gerbe(f, S, seed + 'att', { n: n === 3 ? 5 : 9, o: [0, 0.02, 0.1], etal: [0.3, 0, 0.25], vh: [0.4, 1.1], vy: [0.1, 0.5], g: 0.5, frein: 4, taille: [0.05, 0.085], couleurs: POUSSIERE, vie: 18, gonfle: true }),
    ];
    return p;
  }
  const p = base();
  assied(p);
  const k = clamp((f - A) / (S - A), 0, 1);
  const H = [0.5, 0.44, 0.36][n - 1];
  const assise: V3 = [-180 - ASSIS.pitch, 0, 0];
  if (f < A) {
    // anticipation : il se tasse, pattes sur le bord
    p.pitch = kf(f, [[0, ASSIS.pitch], [A, ASSIS.pitch + 16, E.out]]);
    p.s = kf(f, [[0, 1], [A, n === 3 ? 0.9 : 0.8, E.out]]);
    p.cou = [-p.pitch - 2 + kf(f, [[0, 0], [A, 10]]), 0, 0];
    const a = brasSur(p.pitch, 0, ASSIS.z, bord, -8), b = brasSur(p.pitch, 0, ASSIS.z, bord, 8);
    p.bras = [a, b];
    p.oreilles = [[-12, 0, 4], [-12, 0, -4]];
  } else {
    p.pos = [0, H * Math.sin(Math.PI * k) ** 0.85, ASSIS.z * (1 - E.inOut(k))];
    p.pitch = kf(f, [[A, ASSIS.pitch + 16], [A + 3, -34, E.out], [S - 3, -6], [S, 9, E.in]]);
    p.s = kf(f, [[A, n === 3 ? 0.9 : 0.8], [A + 3, n === 3 ? 1.1 : 1.2, E.out], [S - 1, 1.08], [S, 1]]);
    p.cou = [-p.pitch * 0.7 + (n === 3 ? 14 : 2), 0, n === 1 ? 10 * Math.sin(k * 6) : 0];
    const air = bump(f, A, S);
    p.bras = [{ rot: [-30 - 60 * air, 0, 8 + (n === 1 ? 20 * air : 0)], len: 1 + 0.1 * air }, { rot: [-30 - 60 * air + (n === 1 ? 25 * Math.sin(k * 7) : 0), 0, -8 - (n === 1 ? 20 * air : 0)], len: 1 + 0.1 * air }];
    p.jambes = [kf(f, [[A, -12], [A + 3, -38], [S - 2, 20], [S, 0]]), kf(f, [[A, -12], [A + 3, -34], [S - 2, 24], [S, 0]])];
    const fin: V3 = [-35 + 40 * air, 0, 0];
    p.queue = [v3(assise, fin, E.out(k)), [lerp(-55, 32, E.out(k)) + 30 * air, 0, 0]];
    p.oreilles = [[-30 * air, 0, 6], [-30 * air, 0, -6]];
  }
  p.expr = n === 1 ? (f < A ? 'neutre' : 'surpris') : n === 2 ? 'blase' : 'resigne';
  p.bouche = n === 1 ? (f < A ? 'serre' : 'ouvert') : 'pince';
  p.regard = [0, f < A ? 0 : -1];
  return p;
}

// ————————————————————————————————————————————————————————————————
// soupir (L09) : il se redresse sur son séant en inspirant (épaules hautes, regard levé vers le garde), puis tout
// retombe d'un coup : épaules, tête, oreilles, queue ; un petit nuage sort du museau. Après SOUPIR.fin : résigné.
// ————————————————————————————————————————————————————————————————
function soupirBrut(f: number, seed: string): Pose {
  const { expire: X, fin: F } = SOUPIR;
  const p = base();
  p.pitch = kf(f, [[0, -4], [3, 3], [X, -32, E.out], [X + 3, -34], [F - 5, 7, E.in], [F, 4]]);
  p.s = kf(f, [[0, 1], [3, 0.94], [X, 1.11, E.out], [X + 3, 1.11], [F - 5, 0.84, E.in], [F + 5, 0.91, E.out]]) + wobble(f, F - 5, 0.035, 3, 6);
  p.torse = kf(f, [[0, 1], [X, 1.15, E.out], [X + 3, 1.15], [F - 5, 0.94], [F, 0.97]]);
  const tete = kf(f, [[0, -6], [X, -22, E.out], [X + 3, -22], [F - 3, 30, E.in], [F + 8, 22]]) + wobble(f, F - 3, 5, 3, 6);
  p.cou = [tete - p.pitch, 0, kf(f, [[X + 3, 0], [F, -7]])];
  // épaules : hautes et écartées à l'inspiration, puis les pattes pendent, allongées, avant de retrouver le sol
  const haut = bump(f, 2, X + 8) ** 0.6;
  const pend = bump(f, X + 3, F + 2);
  p.bras = [
    { rot: [-22 * haut + 18 * pend, 0, 16 * haut], len: 1 + 0.16 * pend },
    { rot: [-22 * haut + 18 * pend, 0, -16 * haut], len: 1 + 0.16 * pend },
  ];
  p.jambes = [kf(f, [[0, 0], [X, 10], [F, 0]]), kf(f, [[0, 0], [X, 10], [F, 0]])];
  const tombe = E.in(clamp((f - X - 3) / (F - X - 6), 0, 1));
  const orl = lerp(14 * haut, -24, tombe) + wobble(f, F - 4, 14, 4, 6);
  p.oreilles = [[orl, 0, 22 * tombe], [orl, 0, -22 * tombe]];
  p.queue = [[-35 - p.pitch * 0.85 + 12 * haut + wobble(f, F - 4, 12, 3, 6), 8, 0], [32 - 14 * haut + wobble(f, F - 2, 22, 3, 5), 10, 0]];
  if (f < X + 3) {
    p.expr = 'neutre';
    p.bouche = f > 3 ? 'ouvert' : 'neutre';
    p.regard = [0, 1];
    p.museau = 1 + 0.06 * bump(f, 3, X + 3);
  } else {
    p.expr = 'resigne';
    p.bouche = f < F - 4 ? 'ouvert' : 'pince';
    p.paupiere = f < F + 3 ? 2 : 0;
    p.regard = [0, -1];
  }
  p.particules = haleine(f, X + 4, seed + 'soupir', 0.62, 0.55, 6);
  return p;
}
export function soupir(f: number, seed: string): Pose {
  const F = SOUPIR.fin;
  const p = soupirBrut(f, seed);
  if (f <= F + 4) return p;
  return melange(p, blase(f - F - 4, seed, { niveau: 3 }), E.inOut(clamp((f - F - 4) / 10, 0, 1)));
}

// ————————————————————————————————————————————————————————————————
// assisCroise (L09) : assis dans la caisse, il croise les bras d'un coup sec (« hmpf »), tête détournée, menton
// levé : il boude. À ASSIS_CROISE.regard il tourne lentement la tête et les yeux vers la caméra, par en dessous ;
// à ASSIS_CROISE.sourcil un sourcil se lève (« quoi ? »). Ensuite il tient la pose : clignements lents, oreille
// qui tressaille, petit soufflement par le nez. f < 0 : assis, pattes sur le bord, pas encore croisées.
// ————————————————————————————————————————————————————————————————
export function assisCroise(t: number, seed: string, opts: OptionsAction = {}): Pose {
  const p = base();
  const bord = opts.bord ?? ASSISE_CAISSE.bord;
  const { regard: K, sourcil: B } = ASSIS_CROISE;
  const souffle = Math.sin((TAU * t) / 88);
  // bien droit, juché sur sa queue : le poitrail (et les bras croisés) passe au-dessus du bord de la caisse
  assied(p, ASSIS.pitch - 10);
  p.pos = [0, 0.1, ASSIS.z + 0.04];
  // la queue s'enroule à plat sur le plancher, le long de son flanc (elle ne dépasse ni du bord ni des parois)
  p.queueRacine = { at: [0.08, 0.05, -0.36], rot: [0, 0, 0], long: 1 };
  p.queue = [[0, 110, 0], [0, 70, 0]];
  p.respire = souffle;
  p.s = 1 + 0.018 * souffle + wobble(t, 2, 0.06, 3.5, 6);
  p.torse = 1.05 + 0.012 * souffle;
  // soufflement par le nez (« pff ») toutes les ~3 s une fois installé
  const C = 90, c = t > B ? (t - B) % C : -1;
  const pff = c >= 0 ? bump(c, 52, 66) : 0;
  p.torse += 0.05 * pff;
  p.s += 0.02 * pff;
  if (t > 0) p.brasCroises = clamp(E.outBack(clamp(t / 5, 0, 1)), 0.05, 1.15);
  else {
    const leve = E.inOut(clamp((t + 5) / 5, 0, 1));
    const a = brasSur(p.pitch, 0, ASSIS.z, bord, -8), b = brasSur(p.pitch, 0, ASSIS.z, bord, 8);
    p.bras = [
      { rot: [lerp(a.rot[0], -70, leve), 0, lerp(-8, 30, leve)], len: lerp(a.len, 1, leve) },
      { rot: [lerp(b.rot[0], -70, leve), 0, lerp(8, -30, leve)], len: lerp(b.len, 1, leve) },
    ];
  }
  const boude = 1 - E.inOut(clamp((t - K) / 9, 0, 1));
  const penche = kf(t, [[B - 2, 0], [B + 3, 8, E.outBack], [B + 30, 6]]);
  p.cou = [-p.pitch - 13 * boude + 6 * (1 - boude) + 1.5 * souffle - 3 * pff, 0, -5 * boude + penche + wobble(t, 2, 4, 3, 6)];
  p.teteYaw = 38 * boude + 2.5 * noise(seed + 'ny', t / 50);
  p.expr = t < B ? 'blase' : 'toise';
  p.bouche = 'pince';
  p.regard = t < K ? [1, 0] : [0, 0];
  p.oreilles = [[-6 + wobble(t, K, 16, 4, 6), 0, 6], [-6 + wobble(t, 2, 18, 4, 6), 0, -6 - wobble(t, B + 1, 20, 4, 6)]];
  p.jambes = [-12 + (t > B ? 12 * Math.max(0, Math.sin(t * 0.55)) ** 2 : 0), -12];
  vie(p, t, seed, { regard: false, clign: false });
  // clignements lents et rares : un en se tournant vers la caméra, puis un toutes les ~2,5 s
  let o = Math.min(blinkAt(t, K + 3), blinkAt(t, K + 4));
  if (t > B + 20) o = Math.min(o, blinkAt((t - B) % 74, 30), blinkAt((t - B) % 74, 31));
  p.paupiere = paupiereDe(o);
  if (c >= 0) p.particules = haleine(t, t - c + 54, seed + 'pff' + (t - c), 0.8, ASSIS.z + 0.2, 3);
  return p;
}

// ————————————————————————————————————————————————————————————————
// retourCaisse (L09) : le moment tendre. Il soupire, fait demi-tour, repart d'un pas traînant vers la caisse qui
// est DERRIÈRE lui (à `distance`, −Z local), saute dedans, se retourne, se laisse tomber assis, croise les bras
// et finit par regarder la caméra. Images clés : imagesRetour(distance). L'avance est gérée par deplacementCastor.
// ————————————————————————————————————————————————————————————————
function traine(f: number, seed: string, d: number): Pose {
  const I = imagesRetour(d);
  const { demiTour: T, marche: M, grimpe: GR, dedans: D, retourne: R } = I;
  const p = base();
  const c = f - T;
  const pas = Math.sin((TAU * c) / 10);
  const mv = f < GR - 3 ? 1 : f < D ? 0 : f < R ? 0.7 : 0; // marche, puis piétine dans la caisse
  const saut = bump(f, GR, D);
  p.roll = 5 * pas * mv;
  p.pos = [0, 0.03 * Math.abs(pas) * mv + 0.62 * saut ** 0.85, 0];
  p.pitch = 4 + 2 * pas * mv + kf(f, [[GR - 4, 0], [GR, 9, E.out], [GR + 3, -28, E.out], [D - 2, -4], [D, 8, E.in], [D + 5, 0]]);
  p.s = 0.94 + kf(f, [[GR - 4, 0], [GR, -0.14, E.out], [GR + 3, 0.22, E.out], [D - 1, 0.1], [D, 0.02], [D + 4, 0]]) + wobbleCos(f, D, -0.2, 3, 6);
  // la tête précède chaque demi-tour ; basse pendant qu'il traîne, relevée pour viser la caisse
  const mene = 24 * bump(f, T + 1, M) + 24 * bump(f, D + 1, R);
  p.cou = [18 + 3 * pas * mv - 16 * bump(f, GR - 5, D) - p.pitch * 0.5, mene, 0];
  p.bras = [
    { rot: [22 * pas * mv - 55 * saut, 0, 0], len: 1 },
    { rot: [-22 * pas * mv - 55 * saut, 0, 0], len: 1 },
  ];
  p.jambes = [-18 * pas * mv + kf(f, [[GR - 3, 0], [GR, 22], [GR + 3, -34], [D - 2, 18], [D, 0]]), 18 * pas * mv + kf(f, [[GR - 3, 0], [GR, 22], [GR + 3, -30], [D - 2, 22], [D, 0]])];
  p.queue = [
    // dans la caisse, tant qu'il tourne le dos, la queue reste dressée (elle ne traverse pas la paroi)
    [-38 + 36 * saut + kf(f, [[D - 3, 0], [D, 95, E.out], [R - 3, 95], [R + 2, 0]]) + wobble(f, D + 1, 18, 3, 6), 14 * Math.sin((TAU * (c - 3)) / 10) * mv, 0],
    [30 + 26 * saut + wobble(f, D + 3, 26, 3, 5), 20 * Math.sin((TAU * (c - 5)) / 10) * mv, 0],
  ];
  const orl = -18 - 16 * saut + wobble(f, D, 22, 4, 6);
  p.oreilles = [[orl, 0, 18], [orl, 0, -18]];
  p.expr = 'resigne';
  p.bouche = 'pince';
  p.regard = [0, f > GR - 6 && f < D ? 0 : -1];
  vie(p, f, seed, { regard: false });
  // poussière à l'appel du saut (elle reste sur place pendant qu'il s'éloigne)
  const recul = avanceRetour(GR, d) - avanceRetour(f, d);
  p.particules = gerbe(f, GR + 1, seed + 'appel', { n: 7, o: [0, 0.02, recul], etal: [0.25, 0, 0.2], vh: [0.3, 0.9], vy: [0.1, 0.5], g: 0.5, frein: 4, taille: [0.05, 0.08], couleurs: POUSSIERE, vie: 16, gonfle: true });
  return p;
}
export function retourCaisse(f: number, seed: string, opts: OptionsAction = {}): Pose {
  const d = opts.distance ?? RETOUR_DISTANCE;
  const I = imagesRetour(d);
  const { demiTour: T, marche: M, dedans: D, retourne: R, assis: A, croise: C } = I;
  let p: Pose;
  if (f < T) p = soupirBrut(f, seed);
  else {
    const m = traine(f, seed, d);
    p = f < T + 6 ? melange(soupirBrut(f, seed), m, E.inOut((f - T) / 6)) : m;
    // il se redresse en pivotant (corps presque vertical : il tient dans la caisse), puis se laisse tomber assis
    if (f > D + 2) {
      const a = assisCroise(f - C, seed, opts);
      a.s += wobbleCos(f, A, -0.15, 3, 6);
      a.oreilles = [[a.oreilles[0][0] + wobble(f, A, 20, 4, 6), 0, a.oreilles[0][2]], [a.oreilles[1][0] + wobble(f, A + 1, 20, 4, 6), 0, a.oreilles[1][2]]];
      p = melange(m, a, E.inOut(clamp((f - (D + 2)) / (A - (D + 2)), 0, 1)));
    }
  }
  // demi-tour (anticipation en sens inverse), puis second demi-tour dans la caisse, avec un petit dépassement
  p.yaw = kf(f, [[T, 0], [T + 3, -12, E.out], [M, 180, E.inOut], [D + 1, 180], [R, 360, E.inOut]]) + wobble(f, R, -7, 3, 6);
  // petits sauts pour pivoter
  p.pos = [p.pos[0], p.pos[1] + 0.05 * (bump(f, T + 3, T + 8) + bump(f, T + 8, M) + bump(f, D + 2, D + 7) + bump(f, D + 7, R)), p.pos[2]];
  return p;
}

// ————————————————————————————————————————————————————————————————
// fier : il se dresse sur son séant (anticipation), torse bombé, menton levé, poings sur les hanches ; il
// contemple lentement à gauche puis à droite, et sa queue claque le sol de contentement.
// ————————————————————————————————————————————————————————————————
export function fier(f: number, seed: string): Pose {
  const P = FIER.pose;
  const p = base();
  const souffle = Math.sin((TAU * f) / 80);
  p.respire = souffle;
  p.pitch = kf(f, [[0, -3], [4, 5], [P, -36, E.outBack]]) + 1.2 * souffle;
  p.s = kf(f, [[0, 1], [4, 0.86, E.out], [P - 2, 1.12, E.out], [P + 6, 1.03]]) + 0.016 * souffle;
  p.torse = kf(f, [[0, 1], [5, 0.98], [P + 2, 1.17, E.outBack]]) + 0.015 * souffle;
  const tour = 17 * Math.sin((TAU * (f - P)) / 72) * clamp((f - P) / 10, 0, 1);
  p.cou = [-p.pitch - 13 * clamp(f / P, 0, 1) - 2 * souffle, tour, 3 * Math.sin(f * 0.06)];
  const k = E.outBack(clamp((f - 5) / (P - 4), 0, 1));
  p.bras = [
    { rot: [lerp(0, 26, k), 0, lerp(0, 38, k)], len: lerp(1, 0.92, k) },
    { rot: [lerp(0, 26, k), 0, lerp(0, -38, k)], len: lerp(1, 0.92, k) },
  ];
  p.jambes = [kf(f, [[0, 0], [4, 20], [P, 8]]), kf(f, [[0, 0], [4, 20], [P, 8]])];
  // claque de queue toutes les 40 images
  const C = 40, c = f > P ? (f - P) % C : -1;
  const claque = c >= 0 ? kf(c, [[22, 0], [27, 40, E.out], [29, -8, E.in], [34, 0]]) : 0;
  p.queue = [[-35 - p.pitch * 0.85 + claque, 6 * Math.sin(f * 0.08), 0], [32 - claque * 0.6, 0, 0]];
  p.oreilles = [[6 + wobble(f, P, 20, 4, 6), 0, 4], [6 + wobble(f, P + 1, 20, 4, 6), 0, -4]];
  p.expr = f < P - 2 ? 'neutre' : 'fier';
  p.bouche = f < P - 2 ? 'neutre' : 'sourire';
  vie(p, f, seed, { regard: false });
  p.regard = [Math.round((tour / 17) * 0.8), 0];
  if (c >= 0) p.particules = gerbe(f, f - c + 29, seed + 'cl' + (f - c), { n: 6, o: [0, 0.02, -0.85], etal: [0.2, 0, 0.1], vh: [0.3, 0.9], vy: [0.2, 0.6], g: 0.6, frein: 3.5, taille: [0.045, 0.075], couleurs: POUSSIERE, vie: 16, gonfle: true });
  return p;
}

// ————————————————————————————————————————————————————————————————
// file : il file joyeusement (vers l'eau). C'est la marche par bonds de porteBranche, plus vive (cycle
// FILE_CYCLE), sans branche, sourire aux lèvres et oreilles au vent. L'avance est gérée par deplacementCastor.
// ————————————————————————————————————————————————————————————————
export function file(f: number, seed: string): Pose {
  const p = porteBranche(f, seed, FILE_CYCLE);
  p.branche = null;
  p.expr = Math.floor(f / 20) % 2 ? 'neutre' : 'content';
  p.bouche = 'grandSourire';
  p.oreilles = [[p.oreilles[0][0] * 1.3 - 8, 0, 8], [p.oreilles[1][0] * 1.3 - 8, 0, -8]];
  p.regard = [0, 0];
  return p;
}
