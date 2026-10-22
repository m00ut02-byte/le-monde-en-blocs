import { blinkAt, bump, E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import {
  avanceSousEau,
  ARBRE,
  BRINDILLE,
  echelleGrandit,
  entailleRonge,
  GRANDIT_DUREE,
  imagesRonge,
  MANGE_BRINDILLE_PASSE,
  MONTRE_DENTS,
  NAGE_SOUS_EAU_CYCLE,
  pauseRonge,
  RONGE_CHUTE_DEFAUT,
  RONGE_DEBUT,
  RONGE_ENTAILLE_Y,
  RONGE_TRONC_Z,
} from './constantes';
import { base, brasVers, clamp, G, gerbe, idle, lerp, onde, paupiereDe, POUSSIERE, r01, rad, vie } from './poses';
import type { Bras, OptionsAction, Particule, Pose } from './poses';

// Actions ajoutées pour la vidéo complète « le plus grand barrage de castors ».
// Même contrat que poses.ts : fonctions PURES de l'image locale f (0 = début de l'action) → Pose complète.
// ATTENTION (import circulaire avec poses.ts) : aucune valeur importée de poses.ts n'est lue au niveau du
// module, seulement à l'intérieur des fonctions.

// Points de la tête (repère de la tête, [y, z]) : bouche (devant les dents), bout du nez.
const BOUCHE_TETE: [number, number] = [-0.24, 0.37];
const NEZ_TETE: [number, number] = [-0.1, 0.36];
const DENTS_TETE: [number, number] = [-0.3, 0.34];

/**
 * Position [y, z] d'un point de la tête dans le repère du corps écrasé (celui des pattes, sans p.pos),
 * pour un tangage du corps et un angle de cou (X) donnés. Ignore le lacet du cou et la respiration.
 */
export function pointTete(pitch: number, couX: number, pt: [number, number], allonge = 1): [number, number] {
  const ty = pt[0] + G.teteC[1], tz = pt[1] + G.teteC[2];
  const a = rad(couX);
  const cy = ty * Math.cos(a) - tz * Math.sin(a) + G.cou[1];
  const cz = ty * Math.sin(a) + tz * Math.cos(a) + G.cou[2] * allonge;
  const b = rad(pitch);
  return [G.hanche[1] + cy * Math.cos(b) - cz * Math.sin(b), G.hanche[2] + cy * Math.sin(b) + cz * Math.cos(b)];
}

const BOIS = ['#e8cf9a', '#d9b47a', '#f0dcae', '#c9a46a'];
const ECORCE_TREMBLE = ['#b9b9a0', '#8f9078', '#5a5446'];
const ECORCE_BRINDILLE = ['#5e6b3a', '#6f5a36', '#4d5a2e', '#7b6a44'];

// ————————————————————————————————————————————————————————————————
// ronge : se dresse contre un tronc et le ronge (copeaux), le tronc se creuse en sablier ;
// craquement → il s'arrête et lève les yeux → bond en arrière → l'arbre tombe (voir <ArbreRonge>) →
// sursaut à l'impact → fierté (petit bond de joie, claque de queue).
// ————————————————————————————————————————————————————————————————
export function ronge(f: number, seed: string, opts: OptionsAction): Pose {
  const C = opts.chuteA ?? RONGE_CHUTE_DEFAUT;
  const cote = opts.cote ?? 1;
  const { crac, impact } = imagesRonge(C);
  const D = RONGE_DEBUT;
  const R = ARBRE.r;
  const p = base();
  const PITCH = -40;
  const COU = 42; // le cou compense le tangage : tête presque horizontale contre le tronc
  // avancée pour que la bouche touche l'écorce, puis suit le creux de l'entaille
  const bouche0 = pointTete(PITCH, COU, BOUCHE_TETE);
  const contact = RONGE_TRONC_Z - R - bouche0[1] + 0.015;
  const creux = (t: number) => entailleRonge(t, C) * R * 0.6;
  const zRonge = (t: number) => contact * clamp(t / D, 0, 1) + creux(t);
  const souffle = Math.sin((2 * Math.PI * f) / 60);
  const zArriere = -0.78;
  const parts: Particule[] = [];

  const pz = pauseRonge(C);
  const enPause = pz !== null && f >= pz.a && f < pz.b;
  if (f < crac) {
    // — se dresse (anticipation : s'accroupit), puis ronge : petit coup de tête toutes les 3 images —
    // (pause au milieu : il recule la tête, mâche, vérifie la cime d'un coup d'œil, puis reprend)
    const pause = pz ? bump(f, pz.a, pz.b) : 0;
    const bite = f >= D && !enPause ? Math.floor(f - D) % 3 : -1;
    p.pitch = kf(f, [[0, -2], [4, 5], [D, PITCH, E.outBack]]) + (bite === 0 ? 2.5 : bite === 1 ? -1 : 0);
    p.s = kf(f, [[0, 1], [4, 0.86, E.out], [8, 1.12, E.out], [D + 3, 1]]) + (bite === 0 ? -0.03 : 0);
    p.pos = [0, 0, zRonge(f) - 0.07 * pause];
    const balaye = f >= D ? Math.sin((2 * Math.PI * (f - D)) / 26) * (1 - pause) : 0;
    const mache = enPause ? 3 * Math.sin(f * 2.4) : 0;
    p.cou = [kf(f, [[0, 0], [4, 8], [D, COU, E.outBack]]) + (bite === 0 ? 8 : bite === 1 ? 3 : 0) - 24 * pause + mache, 17 * balaye, 6 * balaye + 8 * pause];
    const prise: [number, number] = [RONGE_ENTAILLE_Y - 0.16, RONGE_TRONC_Z - 0.07 - p.pos[2]];
    const montee = E.out(clamp(f / D, 0, 1));
    const a = brasVers(p.pitch, 0, prise, -6), b = brasVers(p.pitch, 0, prise, 6);
    p.bras = [
      { rot: [lerp(0, a.rot[0], montee), 0, -6], len: lerp(1, a.len, montee) },
      { rot: [lerp(0, b.rot[0], montee), 0, 6], len: lerp(1, b.len, montee) },
    ];
    p.jambes = [kf(f, [[0, 0], [4, 22], [D, 8]]), kf(f, [[0, 0], [4, 22], [D, 10]])];
    // queue : appuyée au sol comme une béquille, petits tapotements d'effort
    p.queue = [[-p.pitch * 0.9 - 9 + 3 * bump((f % 13), 0, 4), 4 * Math.sin(f * 0.3), 0], [6 + 4 * Math.sin(f * 0.5), 0, 0]];
    p.oreilles = [[-14 + 4 * balaye + 26 * pause + (pz ? wobble(f, pz.a + 3, 10, 4, 6) : 0), 0, 0], [-14 - 4 * balaye + 26 * pause + (pz ? wobble(f, pz.a + 4, 10, 4, 6) : 0), 0, 0]];
    p.expr = f < D ? 'neutre' : enPause ? 'neutre' : Math.floor(f / 17) % 3 === 2 ? 'serre' : 'effort';
    p.bouche = bite === 0 ? 'ouvert' : enPause && Math.floor(f / 2) % 2 ? 'ouvert' : 'serre';
    p.museau = 1 + (bite === 0 ? 0.08 : 0) + (enPause ? 0.05 * Math.abs(Math.sin(f * 1.2)) : 0);
    vie(p, f, seed, { regard: false });
    p.regard = enPause && pz ? (f < pz.a + 6 ? [0, 1] : [1, 0]) : [0, 0];
    // copeaux : deux par morsure, éjectés sur le côté où travaille la tête
    for (let t0 = Math.max(D, f - 30); t0 <= Math.min(f, crac - 1); t0++) {
      if ((t0 - D) % 3 !== 0 || (pz && t0 >= pz.a && t0 < pz.b)) continue;
      const bx = 0.17 * Math.sin((2 * Math.PI * (t0 - D)) / 26);
      const side = bx >= 0 ? 1 : -1;
      parts.push(
        ...gerbe(f, t0, `${seed}cop${t0}`, {
          n: 2,
          o: [bx, RONGE_ENTAILLE_Y, RONGE_TRONC_Z - R * 0.7],
          etal: [0.03, 0.04, 0.02],
          vh: [0.8, 1.7],
          vy: [0.8, 2.2],
          dir: side > 0 ? [30, 150] : [-150, -30],
          g: 9.8,
          taille: [0.035, 0.06],
          couleurs: t0 % 9 === 0 ? ECORCE_TREMBLE : BOIS,
          vie: 30,
          rebond: 0.3,
        }).map((q) => ({ ...q, m: 'copeau' as const })),
      );
    }
  } else if (f < C - 4) {
    // — CRAC : il se fige, oreilles dressées, lève les yeux vers la cime —
    const z0 = zRonge(crac);
    p.pitch = PITCH + 3 + wobble(f, crac, 2, 4, 8);
    p.s = 1 + wobbleCos(f, crac, 0.06, 4, 8);
    p.pos = [0, 0, z0 - 0.02 * clamp(f - crac, 0, 3)];
    p.cou = [COU - 26 + wobble(f, crac, -4, 4, 7), 0, 0];
    const prise: [number, number] = [RONGE_ENTAILLE_Y - 0.16, RONGE_TRONC_Z - 0.07 - p.pos[2]];
    p.bras = [brasVers(p.pitch, 0, prise, -6), brasVers(p.pitch, 0, prise, 6)];
    p.jambes = [8, 10];
    p.queue = [[-p.pitch * 0.9 - 9, 0, 0], [6, 0, 0]];
    p.oreilles = [[22 + wobble(f, crac, 12, 5, 6), 0, 6], [22 + wobble(f, crac + 1, 12, 5, 6), 0, -6]];
    p.expr = 'surpris';
    p.bouche = 'ouvert';
    p.regard = [0, 1];
  } else if (f < impact) {
    // — bond en arrière (anticipation, étirement en l'air, écrasement à l'atterrissage), puis il regarde tomber —
    const t = f - (C - 4);
    const z0 = zRonge(crac) - 0.06;
    p.pos = [0, 0.34 * bump(t, 3, 11), kf(t, [[0, z0], [3, z0 + 0.03], [11, zArriere, E.out]])];
    p.pitch = kf(t, [[0, PITCH + 3], [3, PITCH + 6], [8, -14], [11, -2], [16, -6]]) + wobble(f, C + 7, -4, 3, 6);
    p.s = kf(t, [[0, 1], [3, 0.82, E.out], [5, 1.18, E.out], [10, 1.05], [11, 0.82], [16, 1.0, E.out]]) + wobble(f, C + 11, 0.04, 3, 6);
    const enLair = bump(t, 3, 12);
    p.bras = [
      { rot: [-40 - 70 * enLair + 12 * Math.sin(t * 1.3), 0, -10 - 20 * enLair], len: 1 },
      { rot: [-40 - 70 * enLair + 12 * Math.sin(t * 1.3 + 1), 0, 10 + 20 * enLair], len: 1 },
    ];
    if (t > 12) p.bras = p.bras.map((b) => ({ rot: [lerp(b.rot[0], 0, E.out(clamp((t - 12) / 5, 0, 1))), 0, b.rot[2] * 0.4], len: 1 })) as [Bras, Bras];
    p.jambes = [kf(t, [[0, 8], [3, 24], [6, -30], [11, 10], [14, 0]]), kf(t, [[0, 10], [3, 26], [6, -28], [11, 12], [14, 0]])];
    // il suit la chute des yeux et de la tête : d'abord la cime (en haut), puis le point d'impact (en bas, sur le côté)
    const suit = clamp((f - C) / (impact - C), 0, 1);
    p.cou = [kf(t, [[0, COU - 26], [6, -10], [12, -18]]) + 26 * E.in(suit) - p.pitch * 0.4, cote * kf(t, [[0, 0], [10, 22], [16, 34]]), cote * 6 * suit];
    p.queue = [[kf(t, [[0, -PITCH * 0.9 - 9], [6, 20], [11, -30]]) + wobble(f, C + 7, 18, 3, 6), 0, 0], [kf(t, [[0, 6], [8, 40], [12, 20]]), 0, 0]];
    p.oreilles = [[kf(t, [[0, 22], [4, -35], [12, -10]]) + wobble(f, C + 7, 15, 4, 6), 0, 0], [kf(t, [[0, 22], [4, -35], [12, -10]]) + wobble(f, C + 8, 15, 4, 6), 0, 0]];
    p.expr = 'surpris';
    p.bouche = 'ouvert';
    p.regard = [t > 8 ? cote : 0, suit < 0.4 ? 1 : suit < 0.8 ? 0 : -1];
    // poussière à l'atterrissage
    parts.push(...gerbe(f, C + 7, `${seed}att`, { n: 8, o: [0, 0.02, zArriere], etal: [0.3, 0, 0.2], vh: [0.4, 1.0], vy: [0.1, 0.5], g: 0.5, frein: 4, taille: [0.05, 0.09], couleurs: POUSSIERE, vie: 18, gonfle: true }));
  } else {
    // — impact : sursaut (yeux plissés), puis fierté : petit bond de joie et claque de queue —
    const t = f - impact;
    const joie = impact + 14;
    const claque = impact + 26;
    p.pos = [0, 0.16 * bump(f, joie, joie + 8), zArriere];
    p.pitch = kf(t, [[0, -6], [3, 2], [10, -6], [14, -2], [18, -10], [26, -6]]) + 1.5 * souffle;
    p.s =
      1 +
      wobbleCos(f, impact, -0.15, 3, 7) +
      kf(f, [[joie - 3, 0], [joie, -0.12, E.out], [joie + 2, 0.12, E.out], [joie + 7, 0.04], [joie + 8, -0.14], [joie + 12, 0, E.out]]) +
      0.02 * souffle;
    const regardeArbre = 1 - E.inOut(clamp((t - 10) / 8, 0, 1));
    p.cou = [kf(t, [[0, 4], [4, 10], [14, -4]]) - p.pitch * 0.5 + 3 * Math.sin(f * 0.07), cote * 32 * regardeArbre + 8 * noise(seed + 'ny', f / 40), kf(t, [[10, 0], [22, 8], [40, 4]])];
    p.bras = [
      { rot: [-16 * bump(f, joie, joie + 8) + 3 * souffle, 0, -18 * bump(f, joie, joie + 8)], len: 1 },
      { rot: [-16 * bump(f, joie, joie + 8) + 3 * souffle, 0, 18 * bump(f, joie, joie + 8)], len: 1 },
    ];
    p.jambes = [kf(f, [[joie - 3, 0], [joie, 20], [joie + 3, -20], [joie + 8, 8], [joie + 11, 0]]), kf(f, [[joie - 3, 0], [joie, 20], [joie + 3, -20], [joie + 8, 8], [joie + 11, 0]])];
    // claque de queue : elle se lève (anticipation) puis frappe le sol
    const qb = kf(f, [[claque - 7, -35], [claque - 2, 38, E.out], [claque, -42, E.in], [claque + 6, -35]]) + wobble(f, claque, 10, 4, 7);
    p.queue = [[qb, 6 * Math.sin(f * 0.1), 0], [kf(f, [[claque - 7, 32], [claque - 2, 10], [claque, 60, E.in], [claque + 6, 32]]), 0, 0]];
    p.oreilles = [[kf(t, [[0, -30], [6, -5]]) + wobble(f, impact, 14, 4, 6) + wobble(f, joie + 8, 14, 4, 6), 0, 0], [kf(t, [[0, -30], [6, -5]]) + wobble(f, impact + 1, 14, 4, 6) + wobble(f, joie + 8, 14, 4, 6), 0, 0]];
    p.expr = t < 6 ? 'serre' : t < 10 ? 'surpris' : t < 22 ? 'content' : 'fier';
    p.bouche = t < 6 ? 'serre' : t < 10 ? 'ouvert' : 'sourire';
    p.respire = souffle;
    vie(p, f, seed, { regard: false, clign: t > 22 });
    p.regard = t < 10 ? [cote, -1] : [0, 0];
    parts.push(
      ...gerbe(f, claque, `${seed}claq`, { n: 9, o: [0, 0.02, zArriere - 0.75], etal: [0.2, 0, 0.1], vh: [0.4, 1.1], vy: [0.2, 0.7], g: 0.6, frein: 3.5, taille: [0.05, 0.08], couleurs: POUSSIERE, vie: 20, gonfle: true }),
      ...onde(f, claque, [0, 0.02, zArriere - 0.75], 0.35, 8),
    );
  }
  p.particules = parts;
  return p;
}

// ————————————————————————————————————————————————————————————————
// montreDents : sourire fier qui découvre les incisives orange ; un reflet métallique balaie les dents
// puis une étincelle jaillit (« dents durcies au fer »). Pensé pour un gros plan face caméra (+Z local).
// ————————————————————————————————————————————————————————————————
export function montreDents(f: number, seed: string): Pose {
  const p = base();
  const M = MONTRE_DENTS;
  const souffle = Math.sin((2 * Math.PI * f) / 70);
  p.pitch = kf(f, [[0, -2], [5, 3], [M.sourire + 3, -9, E.outBack], [M.duree, -7]]) + souffle;
  p.torse = kf(f, [[0, 1], [M.sourire, 1], [M.sourire + 4, 1.1, E.outBack], [M.duree, 1.08]]) + 0.012 * souffle;
  p.s = kf(f, [[0, 1], [5, 0.92, E.out], [M.sourire + 3, 1.08, E.out], [M.sourire + 9, 1.03]]) + wobble(f, M.etincelle, 0.03, 4, 7) + 0.015 * souffle;
  // v3 : deux claquements de dents (petit rebond du corps) pendant que le reflet balaie : il ne reste jamais figé
  const claque = bump(f, 15, 18) + bump(f, 19, 22);
  p.s += 0.03 * claque;
  p.respire = souffle;
  // menton levé, tête penchée quand l'étincelle part
  const tilt = kf(f, [[0, 0], [M.etincelle - 2, 0], [M.etincelle + 3, 9, E.outBack], [M.duree, 5]]);
  p.cou = [kf(f, [[0, 3], [5, 12], [M.sourire + 3, -10, E.outBack], [M.duree, -8]]) - p.pitch + 2 * Math.sin(f * 0.09), 5 * noise(seed + 'ny', f / 50), tilt];
  // les dents « sortent » (lèvres retroussées) avec un dépassement amorti
  p.dents = kf(f, [[0, 1], [M.sourire, 1], [M.sourire + 4, 1.42, E.outBack], [M.duree, 1.36]]) + wobble(f, M.etincelle, 0.05, 4, 7);
  p.dents += 0.12 * claque;
  // petit hochement (sourcils / tête) sur les claquements
  p.cou[2] += wobble(f, 16, 4, 3, 6);
  const k = f >= M.refletDebut && f <= M.refletFin ? Math.round(lerp(-4, 12, E.inOut((f - M.refletDebut) / (M.refletFin - M.refletDebut)))) : null;
  p.dentsMetal = { reflet: k };
  // bras : pattes avant serrées contre le poitrail, petit « tadaa » quand l'étincelle part
  const ta = bump(f, M.etincelle - 2, M.etincelle + 14);
  p.bras = [
    { rot: [-20 - 25 * ta + 2 * souffle, 0, -10 + 22 * ta], len: 1 },
    { rot: [-20 - 25 * ta + 2 * souffle, 0, 10 - 22 * ta], len: 1 },
  ];
  p.jambes = [0, 0];
  p.queue = [[-35 - p.pitch * 0.8 + wobble(f, M.sourire + 3, 10, 3, 6), 50 + 8 * Math.sin(f * 0.1), 0], [32 + wobble(f, M.etincelle, 18, 3, 5), 40 + 10 * Math.sin(f * 0.1 - 0.6), 0]];
  p.oreilles = [[wobble(f, M.sourire + 3, 20, 4, 6) + 6, 0, 4], [wobble(f, M.sourire + 4, 20, 4, 6) + 6, 0, -4]];
  p.expr = f < 5 ? 'neutre' : f < M.sourire + 3 ? 'content' : 'fier';
  p.bouche = f < M.sourire ? 'neutre' : 'grandSourire';
  p.regard = [0, 0];
  vie(p, f, seed, { regard: false, clign: false });
  // un clignement pendant le balayage du reflet (avant l'étincelle)
  if (f >= 16 && f <= 28) p.paupiere = paupiereDe(blinkAt(f, 20));
  if (f > M.etincelle + 10) p.paupiere = paupiereDe(Math.min(blinkAt(f, M.etincelle + 16), blinkAt(f, M.etincelle + 40)));
  // étincelle sur la dent de droite à la fin du balayage
  const e = f - M.etincelle;
  if (e >= 0 && e < 13) {
    const HH = G.tete[1], HD = G.tete[2], MD = G.museau[2];
    const L = p.dents;
    p.etincelle = { s: Math.sin((Math.PI * e) / 13) ** 0.6 * (1.1 + 0.25 * Math.sin(e * 1.8)), r: e * 10, at: [0.075, -HH / 2 - 0.09 * L, HD / 2 + MD + 0.02] };
  }
  return p;
}

// ————————————————————————————————————————————————————————————————
// dortHutte : roulé en boule, respiration lente, oreilles qui frémissent, gros soupir de temps en temps.
// ————————————————————————————————————————————————————————————————
export function dortHutte(f: number, seed: string): Pose {
  const p = base();
  const off = Math.floor(r01(seed, 0, 31) * 200);
  const t = f + off;
  const souffle = Math.sin((2 * Math.PI * t) / 84);
  // gros soupir toutes les ~5 s
  const soupir = bump(t % 150, 0, 34);
  p.s = 0.8 + 0.028 * souffle + 0.05 * soupir;
  p.torse = 1.12 + 0.025 * souffle + 0.03 * soupir;
  p.respire = souffle + soupir;
  p.pitch = 4 - 2 * soupir;
  p.roll = 4;
  p.pos = [0, -0.02, 0];
  // tête ramenée sur le côté (+X), joue posée sur la queue enroulée, visage vers l'extérieur
  p.cou = [16 - 4 * soupir + 1.5 * souffle, 64, 16 + 2 * soupir];
  p.bras = [{ rot: [55, 0, -12], len: 0.8 }, { rot: [55, 0, 12], len: 0.8 }];
  p.jambes = [62, 58];
  // queue enroulée autour du flanc +X jusque sous le menton ; le bout frémit parfois
  const fremQ = wobble(t % 113, 60, 6, 3, 5);
  p.queue = [[-14, -92, 2], [-2 + fremQ, -70, 0]];
  // oreilles : petits frémissements rapides et aléatoires
  let g = 0, d = 0;
  let tt = 10 + Math.floor(r01(seed, 0, 32) * 30);
  for (let i = 1; i < 200 && tt <= f; i++) {
    const w = wobble(f, tt, 16, 6, 9);
    if (r01(seed, i, 33) < 0.5) g += w;
    else d += w;
    tt += 22 + Math.floor(r01(seed, i, 34) * 45);
  }
  p.oreilles = [[-12 + g * 0.4, 0, g], [-12 + d * 0.4, 0, -d]];
  p.expr = 'dort';
  p.bouche = 'neutre';
  p.paupiere = 0;
  // le museau frétille en rêvant
  const reve = (t % 131) - 90;
  p.museau = 1 + (reve > 0 && reve < 14 ? 0.06 * Math.abs(Math.sin(reve * 1.4)) : 0) + 0.01 * souffle;
  return p;
}

// ————————————————————————————————————————————————————————————————
// mangeBrindille : assis, la brindille tenue dans les pattes avant, grignotée comme un épi de maïs
// (elle défile devant les dents, tourne sur elle-même à chaque bout, l'écorce tombe en miettes).
// ————————————————————————————————————————————————————————————————
const BRINDILLE_SEGMENTS = 12;
function brindilleAt(t: number) {
  const P = MANGE_BRINDILLE_PASSE;
  const ph = (2 * Math.PI * t) / P;
  const sx = 0.075 * Math.sin(ph); // la brindille glisse
  const couY = -11 * Math.sin(ph); // la tête va en sens inverse
  const hx = 0.37 * Math.sin(rad(couY));
  return { sx, couY, bouche: hx - sx };
}
export function mangeBrindille(f: number, seed: string): Pose {
  const p = base();
  const PITCH = -50;
  const souffle = Math.sin((2 * Math.PI * f) / 66);
  const m = brindilleAt(f);
  const croc = Math.floor(f) % 4; // 0 : bouche ouverte, 1 : croque
  p.pitch = PITCH + 2 * souffle + (croc === 1 ? 1.5 : 0);
  p.s = 1 + 0.02 * souffle + (croc === 1 ? -0.015 : 0);
  p.respire = souffle;
  const couX = -PITCH + 10 + (croc === 0 ? -2 : 2.5);
  p.cou = [couX, m.couY, 4 * Math.sin((2 * Math.PI * f) / MANGE_BRINDILLE_PASSE + 1)];
  // brindille : devant les dents, tournée d'un sixième de tour à chaque bout de course
  const [by, bz] = pointTete(PITCH, -PITCH + 10, BOUCHE_TETE);
  const demi = MANGE_BRINDILLE_PASSE / 2;
  const k = (f + demi / 2) / demi;
  const tour = 60 * (Math.floor(k) + E.inOut(clamp((k - Math.floor(k)) * 4 - 3, 0, 1)));
  const L = BRINDILLE.long;
  const ronge: boolean[] = [];
  for (let i = 0; i < BRINDILLE_SEGMENTS; i++) {
    const xi = -L / 2 + ((i + 0.5) * L) / BRINDILLE_SEGMENTS;
    let mange = false;
    for (let t = 6; t <= f && !mange; t += 1) if (Math.abs(brindilleAt(t).bouche - xi) < L / BRINDILLE_SEGMENTS / 1.6) mange = true;
    ronge.push(mange);
  }
  p.brindille = { p: [m.sx, by - 0.01, bz + 0.01], r: [tour, 0, 3 * Math.sin(f * 0.11)], ronge };
  // pattes avant sous la brindille, qui suivent son glissement
  const roll = (Math.asin(clamp(m.sx / 0.2, -0.9, 0.9)) * 180) / Math.PI;
  const prise: [number, number] = [by - 0.04, bz - 0.02];
  const a = brasVers(p.pitch, 0, prise, roll), b = brasVers(p.pitch, 0, prise, roll);
  p.bras = [
    { rot: [a.rot[0], 0, roll - 4], len: a.len },
    { rot: [b.rot[0], 0, roll + 4], len: b.len },
  ];
  p.jambes = [-10, -10];
  p.queue = [[-p.pitch * 0.9 - 10, 22 + 6 * Math.sin(f * 0.05), 0], [8, 18 + 8 * Math.sin(f * 0.05 - 0.7), 0]];
  p.expr = Math.floor(f / 50) % 3 === 1 ? 'content' : 'neutre';
  p.bouche = croc === 0 ? 'ouvert' : 'serre';
  p.museau = 1 + (croc === 0 ? 0.06 : 0);
  vie(p, f, seed, { regard: false });
  // il regarde sa brindille, et de temps en temps lève les yeux
  p.regard = Math.floor(f / 37) % 3 === 2 ? [0, 0] : [0, -1];
  p.oreilles = [[p.oreilles[0][0] + (croc === 1 ? 3 : 0), 0, p.oreilles[0][2]], [p.oreilles[1][0] + (croc === 1 ? 3 : 0), 0, p.oreilles[1][2]]];
  // miettes d'écorce qui tombent de la bouche
  const parts: Particule[] = [];
  for (let t0 = Math.max(4, f - 26); t0 <= f; t0++) {
    if (t0 % 4 !== 1) continue;
    const mm = brindilleAt(t0);
    parts.push(
      ...gerbe(f, t0, `${seed}mie${t0}`, {
        n: 2,
        o: [mm.sx + mm.bouche, by - 0.02, bz + 0.03],
        etal: [0.02, 0.01, 0.01],
        vh: [0.15, 0.5],
        vy: [0.2, 0.7],
        dir: [-70, 70],
        g: 7,
        taille: [0.02, 0.035],
        couleurs: ECORCE_BRINDILLE,
        vie: 26,
        rebond: 0.2,
      }),
    );
  }
  p.particules = parts;
  return p;
}

// ————————————————————————————————————————————————————————————————
// nageSousEau : entièrement sous l'eau. Corps allongé, pattes avant plaquées contre le poitrail,
// poussée des deux pattes arrière ensemble, queue qui godille, bulles qui remontent (nez, fourrure).
// Le pivot (prop at) est sous le ventre ; l'avance le long de +Z est gérée par deplacementCastor.
// ————————————————————————————————————————————————————————————————
const BULLE = '#dff3ff';
export function nageSousEau(f: number, seed: string, opts: OptionsAction): Pose {
  const p = base();
  const P = NAGE_SOUS_EAU_CYCLE;
  const c = (((f % P) + P) % P) / P;
  const kick = (cc: number) => (cc < 0.28 ? E.out(cc / 0.28) : 1 - E.inOut((cc - 0.28) / 0.72));
  const k1 = kick(c), k2 = kick((((f - 1) % P) + P) % P / P);
  const ph = (2 * Math.PI * f) / P;
  p.allonge = 1.12 + 0.05 * k1;
  p.s = 0.95 - 0.02 * k1;
  p.torse = 0.96;
  p.pitch = 2.5 * Math.sin(ph - 0.8);
  p.pos = [0, 0.035 * Math.sin(ph - 1.6), 0];
  p.cou = [-6 + 3 * Math.sin(ph - 1.4), 7 * noise(seed + 'ny', f / 45), 2 * Math.sin(ph * 0.5)];
  p.jambes = [22 + 92 * k1, 22 + 92 * k2];
  p.bras = [{ rot: [72 + 4 * Math.sin(ph), 0, -8], len: 0.85 }, { rot: [72 + 4 * Math.sin(ph + 0.3), 0, 8], len: 0.85 }];
  p.queue = [[4 * Math.sin(ph - 1), 16 * Math.sin(ph - 0.6), 0], [8 * Math.sin(ph - 1.8), 26 * Math.sin(ph - 1.5), 0]];
  p.oreilles = [[-38, 0, 0], [-38, 0, 0]];
  p.expr = 'neutre';
  p.bouche = 'serre';
  vie(p, f, seed);
  if (p.regard[1] < 0) p.regard = [p.regard[0], 0];
  // bulles : un chapelet par le nez toutes les ~9 images, une poignée sur le dos à chaque poussée.
  // Les particules vivent dans le repère qui avance : on retranche l'avance faite depuis leur naissance.
  const surf = opts.surface ?? Infinity;
  const parts: Particule[] = [];
  const [ny, nz] = pointTete(p.pitch, p.cou[0], NEZ_TETE, p.allonge);
  const bulle = (t0: number, i: number, o: V3, taille: number) => {
    const age = f - t0;
    if (age < 0 || age > 60) return;
    const s = age / 30;
    const y = o[1] + 0.45 * s + 0.25 * s * s;
    if (y + taille / 2 > surf - 0.02) return;
    const x = o[0] + 0.04 * Math.sin(age * 0.45 + i * 1.7) * Math.min(1, s * 2);
    const z = o[2] - (avanceSousEau(f) - avanceSousEau(t0)) + 0.03 * Math.cos(age * 0.37 + i);
    parts.push({ p: [x, y, z], s: taille * (1 + 0.35 * s), c: BULLE, m: 'bulle' });
  };
  for (let t0 = Math.max(0, f - 60); t0 <= f; t0++) {
    if (t0 % 9 === 0) {
      for (let i = 0; i < 3; i++) {
        bulle(t0 + i * 2, i, [0.02 * (i - 1), ny + 0.02, nz + 0.04], 0.03 + 0.012 * ((i * 7 + t0) % 3));
      }
    }
    if (t0 % P === Math.floor(P * 0.28)) {
      for (let i = 0; i < 4; i++) {
        const rx = (r01(seed + 'bd', t0, i) - 0.5) * 0.4, rz = -0.25 + r01(seed + 'bz', t0, i) * 0.5;
        bulle(t0, i + 3, [rx, 0.45, rz], 0.02 + 0.012 * r01(seed + 'bt', t0, i));
      }
    }
  }
  p.particules = parts;
  return p;
}

// ————————————————————————————————————————————————————————————————
// perplexe : regarde quelqu'un, tête penchée, un sourcil levé, moue ; double prise (la tête repart de
// l'autre côté), se gratte la tête. Le « ? » est dessiné par <Castor signe="?"> (apparaît à PERPLEXE_SIGNE).
// ————————————————————————————————————————————————————————————————
export function perplexe(f: number, seed: string): Pose {
  const p = base();
  const souffle = Math.sin((2 * Math.PI * f) / 72);
  p.pitch = kf(f, [[0, -2], [4, 3], [10, -10, E.outBack], [60, -8]]) + souffle;
  p.s = kf(f, [[0, 1], [4, 0.92, E.out], [10, 1.05, E.out], [16, 1.0]]) + 0.018 * souffle + wobble(f, 32, 0.03, 4, 7);
  p.respire = souffle;
  const tilt = kf(f, [[0, 0], [4, -5], [10, 20, E.outBack], [26, 17], [32, -15, E.inOut], [46, -13], [54, 16, E.inOut], [80, 14]]) + wobble(f, 10, 4, 3, 6) + wobble(f, 32, -4, 3, 6);
  p.cou = [-p.pitch * 0.5 - 4 + 3 * noise(seed + 'np', f / 30), 8 * noise(seed + 'ny', f / 40), tilt];
  // il se gratte la tête avec la patte −X
  const gratte = kf(f, [[26, 0], [33, 1, E.outBack], [46, 1], [52, 0]]);
  p.bras = [
    { rot: [2 * souffle, 0, 0], len: 1 },
    { rot: [lerp(2 * souffle, -150, gratte) + (f > 33 && f < 46 ? 9 * Math.sin(f * 2.3) : 0), 0, lerp(0, -18, gratte)], len: lerp(1, 1.12, gratte) },
  ];
  p.jambes = [0, 0];
  p.queue = [[-35 - p.pitch * 0.8, 46 + 14 * Math.sin(f * 0.08), 0], [32, 40 + 20 * Math.sin(f * 0.08 - 0.8), 0]];
  p.oreilles = [[-6 + wobble(f, 10, 14, 4, 6), 0, 22], [14 + wobble(f, 32, 14, 4, 6), 0, -4]];
  p.expr = f < 6 ? 'neutre' : 'perplexe';
  p.bouche = f < 6 ? 'neutre' : 'moue';
  const ren = (f % 53) - 36;
  p.museau = 1 + (ren > 0 && ren < 10 ? 0.07 * Math.abs(Math.sin(ren * 1.6)) : 0);
  vie(p, f, seed, { regard: false, clign: false });
  p.regard = [0.35, 0.25];
  p.paupiere = paupiereDe(Math.min(blinkAt(f, 16), blinkAt(f, 22), blinkAt(f, 60)));
  return p;
}

// ————————————————————————————————————————————————————————————————
// grandit : le castor vit (idle) pendant que sa taille passe de 0,5 à 1 (accéléré des générations) ;
// trois petites poussées visibles (étirement, oreilles qui ballottent, il se regarde, content).
// ————————————————————————————————————————————————————————————————
export function grandit(f: number, seed: string, opts: OptionsAction): Pose {
  const duree = opts.duree ?? GRANDIT_DUREE;
  const p = idle(f, seed);
  p.echelle = echelleGrandit(f, duree);
  let poussee = 0;
  for (const c of [0.25, 0.55, 0.85]) {
    const t0 = c * duree;
    p.s += 0.1 * bump(f, t0, t0 + 6) + wobble(f, t0 + 6, -0.05, 3.5, 7);
    poussee = Math.max(poussee, bump(f, t0 - 2, t0 + 14));
    p.oreilles = [
      [p.oreilles[0][0] + wobble(f, t0 + 4, 16, 4, 6), 0, p.oreilles[0][2]],
      [p.oreilles[1][0] + wobble(f, t0 + 5, 16, 4, 6), 0, p.oreilles[1][2]],
    ];
  }
  if (poussee > 0.2) {
    p.expr = 'surpris';
    p.regard = [0, -1];
    p.cou = [p.cou[0] + 12 * poussee, p.cou[1], p.cou[2]];
  } else if (f > duree * 0.3) {
    p.expr = 'content';
  }
  return p;
}
