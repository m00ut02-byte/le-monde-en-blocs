import React, { useMemo } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { E, kf, wobble } from '../../../anim/motion';
import { Box, Joint } from '../../kit/rig';
import { pixelTexture, rnd } from '../../kit/textures';
import type { V3 } from '../../kit/camera';
import { ARBRE, entailleRonge, imagesRonge, RONGE_CHUTE_DEFAUT, RONGE_ENTAILLE_Y, RONGE_TRONC_Z } from './constantes';

// L'arbre (tremble) que le castor ronge avec l'action 'ronge' : le fût se creuse en sablier au rythme
// de entailleRonge(), craque, bascule (anticipation), tombe en accélérant, rebondit sur sa cime
// (nuage de feuilles + poussière) et reste couché, la souche pointue au sol.
// À placer avec les MÊMES f / at / yaw / taille que le <Castor action="ronge"> : le tronc est dessiné
// devant lui, à RONGE_TRONC_Z sur son axe +Z local. Il tombe vers +X local (cote = 1) ou −X (cote = −1).

const R = ARBRE.r;
const HY = RONGE_ENTAILLE_Y;
/** Angle de chute au moment où la cime touche le sol (le pied reste posé sur la souche). */
export const ARBRE_ANGLE_SOL = 88;

// ——— textures ———
const cache = new Map<string, THREE.CanvasTexture>();
const memo = (k: string, make: () => THREE.CanvasTexture) => {
  let t = cache.get(k);
  if (!t) cache.set(k, (t = make()));
  return t;
};
const pick = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

/** Écorce de tremble : gris-vert pâle, lenticelles sombres horizontales, « yeux » noirs. hpx = hauteur en pixels. */
const ecorceTex = (hpx: number, salt: string) =>
  memo(`trembleEcorce:${hpx}:${salt}`, () =>
    pixelTexture(5, hpx, (x, y) => {
      const r = rnd('tr' + salt, x, y);
      if (rnd('tro' + salt, Math.floor(x / 2), Math.floor(y / 5)) > 0.93 && y % 5 < 2) return '#2a2620';
      if (rnd('trl' + salt, x, y) > 0.86 && x < 4) return '#5c5a48';
      if (r > 0.9) return '#d8d8c2';
      return pick(['#b8b99f', '#c4c5aa', '#aeaf95', '#bfc0a6'], rnd('trc' + salt, x, y));
    }),
  );
/** Bois rongé : fibres verticales claires, traces de dents. */
const boisTex = () =>
  memo('boisRonge', () =>
    pixelTexture(5, 3, (x, y) => (x % 2 === 0 && rnd('br', x, y) > 0.4 ? '#c9a46a' : pick(['#e8cf9a', '#dfc28a', '#f0dcae'], rnd('br2', x, y)))),
  );
/** Feuillage de tremble en automne : vert tendre et or. */
const feuillageTex = (salt: string) =>
  memo(`feuillage:${salt}`, () =>
    pixelTexture(16, 16, (x, y) => {
      const r = rnd('fe' + salt, x, y);
      const zone = rnd('fz' + salt, Math.floor(x / 3), Math.floor(y / 3));
      if (r > 0.92) return '#3e5a1c';
      if (zone > 0.55) return pick(['#d9b23a', '#e3c24c', '#c99e28', '#f0d36a'], r);
      return pick(['#7e9f30', '#93b23e', '#6b8a26', '#a8b640'], r);
    }),
  );

// ——— mouvement ———
export type EtatArbre = {
  /** inclinaison en degrés (0 = debout, ARBRE_ANGLE_SOL = couché sur sa cime) vers le côté de la chute */
  angle: number;
  /** recul du pied (blocs, vers le côté opposé à la chute) au moment de l'impact */
  recul: number;
  /** retard de la cime (deg) : elle traîne pendant la chute, fouette à l'impact */
  cime: number;
  /** écrasement de la cime (1 = neutre) */
  ecrase: number;
};

/** État de l'arbre à l'image locale f (fonction pure, mêmes images que l'action 'ronge'). */
export function etatArbre(f: number, chuteA = RONGE_CHUTE_DEFAUT): EtatArbre {
  const { crac, chute, impact } = imagesRonge(chuteA);
  const A = ARBRE_ANGLE_SOL;
  if (f < crac) {
    // chaque morsure fait frémir le tronc
    const prog = entailleRonge(f, chuteA);
    return { angle: 0.5 * prog * Math.sin(f * 2.1), recul: 0, cime: 1.2 * prog * Math.sin(f * 0.9), ecrase: 1 };
  }
  if (f < chute) {
    // craquement : à-coups, il penche… puis se redresse un peu (anticipation)
    const a = kf(f, [[crac, 0], [crac + 2, 2.6, E.out], [crac + 4, 1.4], [crac + 7, 3.4, E.out], [chute, 1.2]]) + 0.6 * Math.sin(f * 3.1);
    return { angle: a, recul: 0, cime: -1.5 * Math.sin(f * 1.7), ecrase: 1 };
  }
  if (f < impact) {
    // chute qui accélère (comme une vraie bascule : lente au départ, très rapide à la fin)
    const u = (f - chute) / (impact - chute);
    const a = 1.2 + (A - 1.2) * u ** 2.3;
    return { angle: a, recul: 0, cime: -10 * u ** 1.5, ecrase: 1 };
  }
  // impact : rebond amorti sur la cime, recul du pied, la cime fouette puis se tasse
  const t = f - impact;
  const reb = 9 * Math.exp(-t / 4.5) * Math.abs(Math.sin(t * 0.55));
  return {
    angle: A - reb,
    recul: 0.12 * E.out(Math.min(1, t / 4)),
    cime: wobble(f, impact, 14, 2.6, 5),
    ecrase: 1 - wobble(f, impact, 0.18, 2.4, 5),
  };
}

// ——— particules de l'arbre (repère local du tronc, non tournant) ———
type Part = { p: V3; s: V3; c: string; r: V3 };
const FEUILLES = ['#d9b23a', '#e3c24c', '#93b23e', '#7e9f30', '#c99e28', '#a8b640'];
const POUSSIERE = ['#b39a74', '#a48a64', '#c2a985', '#8f7655'];
const COPEAUX = ['#e8cf9a', '#d9b47a', '#f0dcae', '#c9a46a'];

function feuilles(f: number, t0: number, seed: string, n: number, o: V3, etal: V3, v: [number, number], vy: [number, number], vieImg: number): Part[] {
  const age = f - t0;
  if (age < 0 || age > vieImg) return [];
  const out: Part[] = [];
  const dt = age / 30;
  for (let i = 0; i < n; i++) {
    const R0 = (k: number) => random(`${seed}:${i}:${k}`);
    const ang = R0(1) * Math.PI * 2;
    const vh = v[0] + (v[1] - v[0]) * R0(2);
    const v0 = vy[0] + (vy[1] - vy[0]) * R0(3);
    const k = 3.2;
    const d = (1 - Math.exp(-k * dt)) / k;
    const chute = 0.55 * dt; // vitesse limite d'une feuille qui virevolte
    const flot = 0.07 * Math.sin(dt * 7 + i);
    const x = o[0] + (R0(4) - 0.5) * 2 * etal[0] + Math.sin(ang) * vh * d + flot;
    const z = o[2] + (R0(5) - 0.5) * 2 * etal[2] + Math.cos(ang) * vh * d + 0.6 * flot;
    const y = Math.max(0.01, o[1] + (R0(6) - 0.5) * 2 * etal[1] + v0 * d - chute);
    const s = 0.05 + 0.04 * R0(7);
    const fin = age / vieImg > 0.8 ? 1 - (age / vieImg - 0.8) / 0.2 : 1;
    const spin = 400 * dt * (R0(8) - 0.5);
    out.push({ p: [x, y, z], s: [s * fin, 0.012, s * 0.75 * fin], c: FEUILLES[Math.floor(R0(9) * FEUILLES.length)], r: [spin + 30 * Math.sin(dt * 6 + i), spin * 1.3, 25 * Math.sin(dt * 5 + i * 2)] });
  }
  return out;
}

function poussiere(f: number, t0: number, seed: string, n: number, o: V3, etal: V3, vieImg: number): Part[] {
  const age = f - t0;
  if (age < 0 || age > vieImg) return [];
  const out: Part[] = [];
  const dt = age / 30;
  for (let i = 0; i < n; i++) {
    const R0 = (k: number) => random(`${seed}:${i}:${k}`);
    const ang = R0(1) * Math.PI * 2;
    const vh = 0.6 + 1.2 * R0(2);
    const k = 3.5;
    const d = (1 - Math.exp(-k * dt)) / k;
    const t = age / vieImg;
    const s = (0.07 + 0.06 * R0(3)) * (0.5 + 1.1 * Math.sin(Math.min(1, t * 1.1) * Math.PI) ** 0.7) * (1 - t) ** 0.4;
    out.push({
      p: [o[0] + (R0(4) - 0.5) * 2 * etal[0] + Math.sin(ang) * vh * d, o[1] + 0.3 * R0(5) + 0.35 * d, o[2] + (R0(6) - 0.5) * 2 * etal[2] + Math.cos(ang) * vh * d],
      s: [s, s, s],
      c: POUSSIERE[Math.floor(R0(7) * POUSSIERE.length)],
      r: [0, 360 * R0(8), 0],
    });
  }
  return out;
}

const Parts: React.FC<{ parts: Part[] }> = ({ parts }) => (
  <>
    {parts.map((q, i) => (
      <Joint key={i} at={q.p} rot={q.r}>
        <Box size={q.s} color={q.c} />
      </Joint>
    ))}
  </>
);

export type ArbreRongeProps = {
  /** image LOCALE (la même que celle du <Castor action="ronge">) */
  f: number;
  /** image locale où l'arbre bascule (même valeur que la prop chuteA du castor) */
  chuteA?: number;
  /** pivot du castor (au sol) — l'arbre est dessiné devant lui */
  at?: V3;
  /** orientation du castor (deg) */
  yaw?: number;
  taille?: number;
  /** côté de la chute : +1 vers +X local du castor, −1 vers −X */
  cote?: 1 | -1;
  /** variante de l'écorce */
  graine?: string;
};

export const ArbreRonge: React.FC<ArbreRongeProps> = ({ f, chuteA = RONGE_CHUTE_DEFAUT, at = [0, 0, 0], yaw = 0, taille = 1, cote = 1, graine = 'arbre' }) => {
  const prog = entailleRonge(f, chuteA);
  const st = etatArbre(f, chuteA);
  const { crac, chute, impact } = imagesRonge(chuteA);
  const bark = useMemo(() => ({ bas: ecorceTex(Math.round((HY - 0.06) * 16), graine), haut: ecorceTex(Math.round(ARBRE.fut * 16), graine + 'h'), tranche: ecorceTex(2, graine + 't') }), [graine]);
  const bois = boisTex();
  const feuil = useMemo(() => [feuillageTex(graine + 'a'), feuillageTex(graine + 'b')], [graine]);

  // ——— sablier : tranches de l'entaille ———
  const creux = prog * R * 0.6;
  const hN = 0.05 + 0.11 * prog;
  const N = 8;
  const tranches = Array.from({ length: N }, (_, i) => {
    const y0 = HY - hN + ((i + 0.5) * 2 * hN) / N;
    const u = (y0 - HY) / hN;
    const w = Math.max(R * 0.18, R - creux * (1 - u * u));
    return { y: y0, h: (2 * hN) / N, w, ronge: w < R - 0.004 };
  });
  const sk = (w: number, ronge: boolean) => (ronge ? { px: bois, nx: bois, pz: bois, nz: bois, py: bois, ny: bois } : { px: bark.tranche, nx: bark.tranche, pz: bark.tranche, nz: bark.tranche, py: bois, ny: bois });
  const basH = HY - hN;
  const hautH = ARBRE.fut - (HY + hN);

  // ——— particules ———
  const parts: Part[] = [];
  // feuilles qui se détachent au craquement et pendant la chute
  parts.push(...feuilles(f, crac, `${graine}fc`, 10, [0, ARBRE.fut + 0.6, 0], [0.6, 0.4, 0.6], [0.1, 0.4], [0, 0.3], 60));
  parts.push(...feuilles(f, chute + 6, `${graine}fch`, 8, [cote * 1.6, ARBRE.fut, 0], [0.6, 0.5, 0.5], [0.2, 0.5], [0.2, 0.6], 50));
  // impact : nuage de feuilles + poussière au point de chute de la cime
  const a = (ARBRE_ANGLE_SOL * Math.PI) / 180;
  const dCime = ARBRE.fut + 0.5 - HY;
  const cimeSol: V3 = [cote * dCime * Math.sin(a), 0.35, 0];
  parts.push(...feuilles(f, impact, `${graine}fi`, 34, cimeSol, [0.9, 0.3, 0.6], [0.6, 1.8], [1.2, 2.6], 70));
  parts.push(...poussiere(f, impact, `${graine}pi`, 14, [cote * (dCime - 0.6) * Math.sin(a), 0, 0], [1.2, 0, 0.5], 26));
  // éclats de bois au craquement
  if (f >= crac && f < crac + 24) {
    for (let i = 0; i < 6; i++) {
      const R0 = (k: number) => random(`${graine}ecl:${i}:${k}`);
      const dt = (f - crac) / 30;
      const vx = (R0(1) - 0.5) * 2.4, vz = (R0(2) - 0.5) * 2.4, vy = 1 + 1.5 * R0(3);
      const y = HY + vy * dt - 4.9 * dt * dt;
      if (y < 0.02) continue;
      parts.push({ p: [vx * dt, y, vz * dt], s: [0.05, 0.015, 0.025], c: COPEAUX[i % 4], r: [700 * dt, 400 * dt * R0(4), 0] });
    }
  }
  // tas de copeaux au pied (grandit avec l'entaille)
  const NC = 28;
  for (let i = 0; i < NC; i++) {
    if (prog * NC < i + 0.5) break;
    const R0 = (k: number) => random(`${graine}tas:${i}:${k}`);
    const side = R0(1) < 0.5 ? -1 : 1;
    const ang = side * (0.5 + 1.6 * R0(2));
    const rr = R + 0.06 + 0.4 * R0(3) ** 1.5;
    const s = 0.04 + 0.035 * R0(4);
    parts.push({ p: [Math.sin(ang) * rr, 0.009 + 0.012 * (i % 3), Math.cos(ang) * rr * 0.9], s: [s, 0.016, s * 0.55], c: COPEAUX[Math.floor(R0(5) * 4)], r: [0, 360 * R0(6), 8 * (R0(7) - 0.5)] });
  }

  // ——— partie qui tombe : pivote autour du cœur de l'entaille ———
  const rotChute: V3 = [0, 0, -cote * st.angle];
  const L = ARBRE.fut - HY; // du pivot au sommet du fût
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      <Joint at={[0, 0, RONGE_TRONC_Z]}>
        {/* souche : pied évasé + racines */}
        <Box size={[2 * R, basH, 2 * R]} at={[0, basH / 2, 0]} skin={bark.bas} />
        {([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([dx, dz], i) => (
          <Box key={i} size={[dx ? 0.16 : 0.12, 0.07, dz ? 0.16 : 0.12]} at={[dx * (R + 0.05), 0.035, dz * (R + 0.05)]} skin={bark.tranche} />
        ))}
        {tranches
          .filter((t) => t.y < HY)
          .map((t, i) => (
            <Box key={i} size={[2 * t.w, t.h + 0.002, 2 * t.w]} at={[0, t.y, 0]} skin={sk(t.w, t.ronge)} />
          ))}
        <Joint at={[-cote * st.recul, HY, 0]} rot={rotChute}>
          {tranches
            .filter((t) => t.y >= HY)
            .map((t, i) => (
              <Box key={i} size={[2 * t.w, t.h + 0.002, 2 * t.w]} at={[0, t.y - HY, 0]} skin={sk(t.w, t.ronge)} />
            ))}
          <Box size={[2 * R, hautH, 2 * R]} at={[0, hN + hautH / 2, 0]} skin={bark.haut} />
          {/* branches maîtresses */}
          <Joint at={[0, L - 0.7, 0]} rot={[0, 20, 38]}>
            <Box size={[0.07, 0.75, 0.07]} at={[0, 0.37, 0]} skin={bark.tranche} />
          </Joint>
          <Joint at={[0, L - 0.5, 0]} rot={[0, -50, -34]}>
            <Box size={[0.07, 0.7, 0.07]} at={[0, 0.35, 0]} skin={bark.tranche} />
          </Joint>
          {/* cime : traîne pendant la chute, fouette et se tasse à l'impact */}
          <Joint at={[0, L, 0]} rot={[0, 0, -cote * st.cime]} scale={[1 + (1 - st.ecrase) * 0.5, st.ecrase, 1 + (1 - st.ecrase) * 0.5]}>
            <Box size={[1.3, 1.05, 1.3]} at={[0, 0.45, 0]} skin={feuil[0]} />
            <Box size={[0.85, 0.6, 0.85]} at={[0.05, 1.22, -0.05]} skin={feuil[1]} />
            {/* touffes latérales le long de Z (hors du plan de chute : rien ne s'enfonce dans le sol) */}
            <Box size={[0.6, 0.55, 0.6]} at={[0.12, 0.05, 0.72]} skin={feuil[1]} />
            <Box size={[0.56, 0.5, 0.56]} at={[-0.1, 0.2, -0.7]} skin={feuil[0]} />
            <Box size={[0.5, 0.45, 0.5]} at={[0.2, 0.85, 0.5]} skin={feuil[1]} />
            <Box size={[0.46, 0.42, 0.46]} at={[-0.18, 0.8, -0.45]} skin={feuil[0]} />
          </Joint>
        </Joint>
        <Parts parts={parts} />
      </Joint>
    </Joint>
  );
};
