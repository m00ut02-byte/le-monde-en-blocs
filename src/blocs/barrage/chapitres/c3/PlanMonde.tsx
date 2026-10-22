import React from 'react';
import * as THREE from 'three';
import { Stage, Look } from '../../../kit/Stage';
import { VoxelWorld } from '../../../kit/World';
import { Cam, project, shake, V3 } from '../../../kit/camera';
import { getMonde, TINT } from '../../../castor/monde';
import { LOOK } from '../../../castor/look';
import { ArbreRonge, Castor, deplacementCastor, cycleBranche } from '../../../castor/Castor';
import type { ActionCastor } from '../../../castor/Castor';
import { E, kf, noise, wobbleCos } from '../../../../anim/motion';
import { hash2 } from '../../../kit/noise';
import { TASSE_BOUE_COUPS } from '../../../castor/perso/poses';
import { H, W } from '../../timing';
import {
  BOUE_DEPART,
  BRANCHE_DEPART,
  COUPE_A2,
  COUPE_B,
  COUPE_C,
  COUPE_D,
  DENTS_ETINCELLE_G,
  FONDU_DEBUT,
  RONGE_CHUTE,
  RONGE_IMPACT_G,
  S06_FIN,
  S07_DEBUT,
  S07_FIN,
  tempsDents,
  tempsRonge,
} from './minutage';

// S06 (2e partie) : la vraie forêt boréale (monde du test, castor/monde.ts), de très haut jusqu'au ras
// des cimes — aucune route, aucun sentier. S07 : la construction, sur la rive est du lac (plage de sable
// au pied d'un bosquet de trembles) et sur la crête du barrage, près de son extrémité est.
// Un seul <Stage> pour les deux plans (même monde, la grille est mise en cache) ; chaque coupe change la caméra.

const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Caméra en orbite : regarde `target` depuis la distance d ; az = direction du regard (0 = vers +Z, 90 = vers +X), el = inclinaison. */
function orbit(target: V3, d: number, az: number, el: number, fov: number, extra: Partial<Cam> = {}): Cam {
  const ca = Math.cos(rad(el));
  const dir: V3 = [ca * Math.sin(rad(az)), Math.sin(rad(el)), ca * Math.cos(rad(az))];
  return { pos: [target[0] - dir[0] * d, target[1] - dir[1] * d, target[2] - dir[2] * d], target, fov, ...extra };
}

/** Flottement « caméra à l'épaule » (amplitude en blocs). */
function vit(c: Cam, f: number, a: number, graine: string): Cam {
  const d: V3 = [a * noise(graine + 'x', f / 28), a * 0.7 * noise(graine + 'y', f / 34), a * noise(graine + 'z', f / 31)];
  return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2] + d[2]], target: [c.target[0] + d[0] * 0.5, c.target[1] + d[1] * 0.5, c.target[2] + d[2] * 0.5] };
}

// ————————————————————————————————————————————————————————————————
// S06 : survol de la forêt (bande boisée nord du monde, z ≈ 355), cap à l'ouest (−X) : le soleil bas est
// dans le dos, les cimes sont dorées, les ombres filent vers l'horizon.
// (Remontage : couloir plus au nord essayé (z = 380, cap 272°) pour sortir la grande tremblaie dorée de la bande
//  des sous-titres — rejeté : le bord nord du monde (z = 420) entre dans le cadre en haut à gauche. La lisibilité
//  de « SANS ROUTE » est réglée par l'ombre douce posée derrière la bande, voir C3.tsx.)
// ————————————————————————————————————————————————————————————————
const FORET_Z = 355;
const FORET_X0 = 296;
let profil: Float32Array | null = null;
/** Hauteur des cimes (lissée) le long du couloir de vol, pour x = 0 … SX-1 : la caméra ne traverse jamais un arbre. */
function cimes(): Float32Array {
  if (profil) return profil;
  const g = getMonde().grid;
  const brut = new Float32Array(g.sx);
  for (let x = 0; x < g.sx; x++) {
    let m = 0;
    for (let z = FORET_Z - 8; z <= FORET_Z + 8; z++) m = Math.max(m, g.top(x, z) + 1);
    brut[x] = m;
  }
  // maximum glissant (±8 blocs) puis moyenne glissante : un plafond sûr ET doux
  const mx = new Float32Array(g.sx);
  for (let x = 0; x < g.sx; x++) {
    let m = 0;
    for (let k = -8; k <= 8; k++) m = Math.max(m, brut[Math.max(0, Math.min(g.sx - 1, x + k))]);
    mx[x] = m;
  }
  profil = new Float32Array(g.sx);
  for (let x = 0; x < g.sx; x++) {
    let s = 0;
    for (let k = -6; k <= 6; k++) s += mx[Math.max(0, Math.min(g.sx - 1, x + k))];
    profil[x] = s / 13;
  }
  return profil;
}
const cimeA = (x: number) => {
  const p = cimes();
  const i = Math.max(0, Math.min(p.length - 2, Math.floor(x)));
  return lerp(p[i], p[i + 1], x - i);
};

/** Vol : très haut et rapide (on tombe du ciel), puis ralentit et rase les cimes en avançant. */
function etatVol(f: number) {
  const D = S06_FIN - FONDU_DEBUT;
  const u = clamp01((f - FONDU_DEBUT) / D);
  const v0 = 5.5, v1 = 0.55; // blocs par image au début / à la fin
  const s = D * (v1 * u + ((v0 - v1) * (1 - (1 - u) ** 3)) / 3);
  const alt = 6.5 + 95 * (1 - u) ** 2.3;
  return { u, x: FORET_X0 - s, alt };
}

export function camForet(f: number): Cam {
  const { u, x, alt } = etatVol(f);
  const z = FORET_Z - 3 * Math.sin(u * 2.2);
  const y = cimeA(x) + alt;
  // l'horizon est dans le cadre dès la sortie du fondu : « à perte de vue », pas une vue du dessus plate
  const el = lerp(-38, -10, E.inOut(clamp01(u * 1.12)));
  const az = 268 - 6 * u;
  const ca = Math.cos(rad(el));
  const dir: V3 = [ca * Math.sin(rad(az)), Math.sin(rad(el)), ca * Math.cos(rad(az))];
  const L = 40;
  return { pos: [x, y, z], target: [x + dir[0] * L, y + dir[1] * L, z + dir[2] * L], fov: 46, roll: 4 * Math.sin(u * 3), bokeh: 0, focus: 60 };
}

/** Brume selon l'altitude (le bout du monde reste caché, la forêt semble infinie). */
function lookForet(f: number): Look {
  const { alt } = etatVol(f);
  return { ...LOOK, fogNear: 60 + 0.8 * alt, fogFar: 280 + 2.3 * alt };
}

// ————————————————————————————————————————————————————————————————
// S07 : la construction
// ————————————————————————————————————————————————————————————————
/** A : le castor ronge un tremble au bord de la plage (il regarde le nord +Z, l'arbre tombe vers le lac, −X). */
export const RONGE_AT: V3 = [320.0, 26, 205.5];
export const RONGE_YAW = 0;
export const RONGE_COTE = -1 as const;
/** B : il porte une branche le long de la plage, vers le barrage (sud, −Z). */
export const BRANCHE_AT: V3 = [318.3, 26, 203.0];
export const BRANCHE_YAW = 180;
/** C et D : sur la crête du barrage, près de son extrémité est. */
export const CRETE_AT: V3 = [313.5, 27, 183.4];
// (revue v4 : 140 → 104 = DENTS_YAW. De face, la queue qui claque la boue était cachée derrière le corps ; de 3/4 on
// voit le flanc, la queue et la boue qui gicle, et il ne pivote plus entre les plans C et D.)
export const BOUE_YAW = 104;
export const DENTS_YAW = 104;

type PlanS07 = 'A1' | 'A2' | 'B' | 'C' | 'D';
export const planS07 = (f: number): PlanS07 => (f < COUPE_A2 ? 'A1' : f < COUPE_B ? 'A2' : f < COUPE_C ? 'B' : f < COUPE_D ? 'C' : 'D');

/** Position courante du porteur de branche (il avance par bonds le long de son +Z local). */
const porteurAt = (f: number): V3 => {
  const a = deplacementCastor('porteBranche', f - BRANCHE_DEPART, 1, cycleBranche('heros'));
  const y = rad(BRANCHE_YAW);
  return [BRANCHE_AT[0] + Math.sin(y) * a, BRANCHE_AT[1], BRANCHE_AT[2] + Math.cos(y) * a];
};

/**
 * Cadrage par le sujet : la caméra regarde le point P depuis la distance d (az, el = direction caméra → P),
 * puis s'incline pour que P tombe à la hauteur yEcran de l'image (visages entre y ≈ 500 et 1150 : la bande
 * des sous-titres reste libre).
 */
function cadre(P: V3, d: number, az: number, el: number, fov: number, yEcran: number, extra: Partial<Cam> = {}): Cam {
  const dir = (e: number): V3 => [Math.cos(rad(e)) * Math.sin(rad(az)), Math.sin(rad(e)), Math.cos(rad(e)) * Math.cos(rad(az))];
  const d0 = dir(el);
  const pos: V3 = [P[0] - d0[0] * d, P[1] - d0[1] * d, P[2] - d0[2] * d];
  const alpha = (Math.atan(((H / 2 - yEcran) / (H / 2)) * Math.tan(rad(fov / 2))) * 180) / Math.PI;
  const d1 = dir(el - alpha);
  return { pos, target: [pos[0] + d1[0] * d, pos[1] + d1[1] * d, pos[2] + d1[2] * d], fov, focus: d, ...extra };
}

/** Tête approximative d'un castor posé en `at`, tourné de `yaw` (hauteur h, avancée av). */
export const tete = (at: V3, yaw: number, h = 0.62, av = 0.45): V3 => [at[0] + Math.sin(rad(yaw)) * av, at[1] + h, at[2] + Math.cos(rad(yaw)) * av];

export function camS07(f: number): Cam {
  const p = planS07(f);
  switch (p) {
    case 'A1': {
      // gros plan 3/4 face : il ronge, les copeaux volent ; au craquement il se fige et lève les yeux
      const t = E.out(clamp01((f - S07_DEBUT) / (COUPE_A2 - S07_DEBUT)));
      const P = tete(RONGE_AT, RONGE_YAW, 0.78, 0.3);
      // (remontage : départ à 3,35 au lieu de 3,7 — à 3,7 la caméra survolait le bloc d'herbe (323, 26, 207) à
      //  10 cm : une masse verte floue bouchait le bas de l'image sur les 2 premières images du plan)
      return vit(cadre(P, lerp(3.35, 3.15, t), lerp(240, 237, t), -5, 38, 800, { bokeh: 3.2 }), f, 0.025, 'a1');
    }
    case 'A2': {
      // plan large : l'arbre craque, bascule en s'éloignant vers la gauche de l'image, tombe ; secousse à l'impact
      const t = clamp01((f - COUPE_A2) / (COUPE_B - COUPE_A2));
      const P: V3 = [RONGE_AT[0] - 0.7, RONGE_AT[1] + lerp(1.5, 0.8, E.inOut(t)), RONGE_AT[2] - 0.6];
      const c = cadre(P, lerp(7.4, 6.9, t), lerp(208, 204, t), lerp(-7, -11, t), 42, 700, { bokeh: 0.8 });
      return shake(vit(c, f, 0.03, 'a2'), f, RONGE_IMPACT_G, 0.11, 9, 7);
    }
    case 'B': {
      // il arrive vers nous en bondissant, la branche en travers de la gueule ; l'arbre couché derrière lui
      const P = tete(porteurAt(f), BRANCHE_YAW, 0.6, 0.5);
      // (cadré plus haut qu'avant, 760 : à l'atterrissage de chaque bond le museau reste au-dessus de la bande des sous-titres)
      // (revue v4 : de 3/4 (azimut 12 → 40) : on voit le flanc, les pattes qui poussent, la longueur de la branche)
      return vit(cadre(P, 4.4, 40, -9, 38, 760, { bokeh: 2.5 }), f, 0.03, 'b');
    }
    case 'C': {
      // plan moyen sur la crête : il tasse la boue (pattes, claque de queue) ; le lac derrière lui
      const t = clamp01((f - COUPE_C) / (COUPE_D - COUPE_C));
      const P = tete(CRETE_AT, BOUE_YAW, 0.5, 0.4);
      return vit(cadre(P, lerp(3.9, 3.6, t), lerp(318, 322, t), -6, 38, 730, { bokeh: 2.5 }), f, 0.025, 'c');
    }
    default: {
      // gros plan : sourire, dents de fer, reflet qui balaie, étincelle sur « fer » (lente poussée)
      // (v3 : poussée continue sur tout le plan, et plus loin, au lieu d'un mouvement fini dès la 1re moitié)
      const t = E.inOut(clamp01((f - COUPE_D) / (S07_FIN - COUPE_D)));
      const P = tete(CRETE_AT, DENTS_YAW, 0.62, 0.4);
      const c = cadre(P, lerp(3.1, 2.55, t), lerp(282, 286, t), -3, 34, 760, { bokeh: 5 });
      return shake(vit(c, f, 0.012, 'd'), f, DENTS_ETINCELLE_G, 0.012, 10, 9);
    }
  }
}

/** Point des incisives (monde) en gros plan D, pour l'étiquette « DENTS / FER ». */
export function pointDents(): V3 {
  return tete(CRETE_AT, DENTS_YAW, 0.42, 0.68);
}
export const projeterS07 = (f: number, p: V3) => project(camS07(f), p, W, H);

/** Le castor du plan courant. */
function heros(f: number): { action: ActionCastor; l: number; at: V3; yaw: number } {
  switch (planS07(f)) {
    case 'A1':
    case 'A2':
      return { action: 'ronge', l: tempsRonge(f), at: RONGE_AT, yaw: RONGE_YAW };
    case 'B':
      return { action: 'porteBranche', l: f - BRANCHE_DEPART, at: BRANCHE_AT, yaw: BRANCHE_YAW };
    case 'C':
      return { action: 'tasseBoue', l: f - BOUE_DEPART, at: CRETE_AT, yaw: BOUE_YAW };
    default:
      return { action: 'montreDents', l: tempsDents(f), at: CRETE_AT, yaw: DENTS_YAW };
  }
}

// ——— Plan C : la boue qu'on VOIT (revue v4 : sur « de la boue », aucune boue identifiable à l'image) ———
// Les éclats du castor (perso/poses.ts → tasseBoue) sont brun-noir et font 4 à 7 cm : sur la crête sombre ils ne se
// lisent pas. On ajoute, dans le repère du castor (z = devant lui) : une motte de boue fraîche, claire et luisante,
// devant ses pattes dès la coupe ; le 1er coup de patte l'écrase en galette (elle reste), chaque coup (pattes puis
// queue) fait gicler de gros éclats clairs.
const TEINTES_BOUE = ['#5e4630', '#4f3a27', '#6d5238', '#44311f'];
const matBoue = TEINTES_BOUE.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0 }));
/** blocs de la motte : position (repère castor), taille */
const MOTTE: { p: V3; s: number }[] = [
  { p: [-0.09, 0.09, 0.74], s: 0.19 },
  { p: [0.11, 0.08, 0.72], s: 0.16 },
  { p: [0.01, 0.24, 0.75], s: 0.13 },
  { p: [0.17, 0.06, 0.88], s: 0.12 },
  { p: [-0.2, 0.06, 0.9], s: 0.11 },
];
const BoueFraiche: React.FC<{ f: number }> = ({ f }) => {
  const [c1, c2, c3] = TASSE_BOUE_COUPS;
  const t1 = BOUE_DEPART + c1, t2 = BOUE_DEPART + c2, t3 = BOUE_DEPART + c3;
  // la motte tremble à l'anticipation, s'écrase au 1er coup, s'étale encore au 2e
  const ecrase = kf(f, [[t1 - 1, 0], [t1 + 2, 0.72, E.out], [t2 - 1, 0.72], [t2 + 2, 0.86, E.out]]);
  const sy = (1 - ecrase) * (1 + wobbleCos(f, t1, 0.25, 3, 6) + wobbleCos(f, t2, 0.15, 3, 6));
  const sxz = 1 + 0.6 * ecrase;
  const eclats: { p: V3; s: number; m: number; r: number }[] = [];
  const gerbe = (t0: number, o: V3, n: number, graine: number, dir0: number, ouverture: number) => {
    const k = f - t0;
    if (k < 0 || k > 18) return;
    const t = k / 30;
    for (let i = 0; i < n; i++) {
      const a = rad(dir0 + (hash2(i, graine, 11) - 0.5) * ouverture);
      const vh = 1.1 + 1.5 * hash2(i, graine, 12);
      const vy = 2.4 + 2.2 * hash2(i, graine, 13);
      const y = o[1] + vy * t - 0.5 * 14 * t * t;
      if (y < 0.02) continue; // retombé : il se fond dans la galette
      eclats.push({ p: [o[0] + Math.sin(a) * vh * t, y, o[2] + Math.cos(a) * vh * t], s: (0.04 + 0.035 * hash2(i, graine, 14)) * (1 - 0.4 * (k / 18)), m: i % 4, r: k * 0.5 + i });
    }
  };
  gerbe(t1, [0.1, 0.12, 0.76], 10, 1, 20, 200);
  gerbe(t2, [-0.1, 0.1, 0.76], 9, 2, -20, 200);
  gerbe(t3, [0, 0.08, -0.7], 10, 3, 180, 160);
  return (
    <group position={CRETE_AT} rotation={[0, rad(BOUE_YAW), 0]}>
      {MOTTE.map((b, i) => (
        <mesh key={i} position={[b.p[0] * sxz, Math.max(0.03, b.p[1] * sy), 0.76 + (b.p[2] - 0.76) * sxz]} scale={[b.s * sxz, Math.max(0.05, b.s * sy), b.s * sxz]} material={matBoue[i % 4]} castShadow receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      ))}
      {eclats.map((e, i) => (
        <mesh key={'e' + i} position={e.p} rotation={[e.r, e.r * 0.7, 0]} material={matBoue[e.m]} castShadow>
          <boxGeometry args={[e.s, e.s, e.s]} />
        </mesh>
      ))}
    </group>
  );
};

export const PlanMonde: React.FC<{ f: number }> = ({ f }) => {
  const monde = getMonde();
  const foret = f < S07_DEBUT;
  const cam = foret ? camForet(f) : camS07(f);
  const look = foret ? lookForet(f) : LOOK;
  const h = foret ? null : heros(f);
  const p = foret ? null : planS07(f);
  const ombre = p === 'A2' ? { size: 9, centre: [RONGE_AT[0] - 1.8, RONGE_AT[1], RONGE_AT[2]] as V3 } : h ? { size: 5, centre: h.at } : { size: undefined, centre: undefined };
  return (
    <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={ombre.size} shadowCenter={ombre.centre}>
      <VoxelWorld grid={monde.grid} tint={TINT} />
      {foret ? null : (
        <>
          {/* l'arbre reste couché sur la plage après sa chute */}
          <ArbreRonge f={tempsRonge(f)} chuteA={RONGE_CHUTE} at={RONGE_AT} yaw={RONGE_YAW} cote={RONGE_COTE} graine="c3" />
          {h ? <Castor f={h.l} action={h.action} at={h.at} yaw={h.yaw} graine="heros" chuteA={RONGE_CHUTE} cote={RONGE_COTE} /> : null}
          {p === 'C' ? <BoueFraiche f={f} /> : null}
        </>
      )}
    </Stage>
  );
};
