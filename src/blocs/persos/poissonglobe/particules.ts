import { random } from 'remotion';
import type { V3 } from '../../kit/camera';
import type { Cube } from '../../pyramide/objets/pave';
import { GP, LABOUR, PONTE, deplacementPoisson } from './poses';
import type { ActionPoisson, EtapePoisson, OptionsPoisson } from './poses';

// Gerbes de grains de sable (labourer, pondre) et bulles discrètes : petits cubes déterministes, calculés dans le
// repère « racine » du poisson (après at / yaw / taille, AVANT son déplacement) : un grain lancé reste où il est.

export const COULEURS_SABLE = ['#e6d6ab', '#d8c596', '#cdb886', '#efe3bf', '#c2ab78'];
const RAD = Math.PI / 180;
const VIE_GRAIN = 34;
const VIE_BULLE = 50;

type Seg = { de: number; action: ActionPoisson };
const segs = (a: ActionPoisson | EtapePoisson[]): Seg[] => (typeof a === 'string' ? [{ de: 0, action: a }] : a.map(([de, action]) => ({ de, action })));
function actionA(s: Seg[], t: number): { action: ActionPoisson; l: number } {
  let i = 0;
  while (i + 1 < s.length && t >= s[i + 1].de) i++;
  return { action: s[i].action, l: t - s[i].de };
}
/** Point local (repère du poisson à l'image e) → repère racine. */
function versRacine(action: ActionPoisson | EtapePoisson[], e: number, o: OptionsPoisson, p: V3): V3 {
  const d = deplacementPoisson(action, e, o);
  const c = Math.cos(d.lacet * RAD), s = Math.sin(d.lacet * RAD);
  return [d.pos[0] + c * p[0] + s * p[2], d.pos[1] + p[1], d.pos[2] - s * p[0] + c * p[2]];
}
const dirRacine = (action: ActionPoisson | EtapePoisson[], e: number, o: OptionsPoisson, v: V3): V3 => {
  const d = deplacementPoisson(action, e, o);
  const c = Math.cos(d.lacet * RAD), s = Math.sin(d.lacet * RAD);
  return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
};

/**
 * Grains de sable : à chaque poussée de 'labourer' (et au début de la ponte), une gerbe part de sous les pectorales et
 * de derrière lui, monte, freine dans l'eau et retombe sur le sable (`sol` = hauteur du sable dans le repère racine).
 * Renvoie [grains opaques, nuage fin translucide].
 */
export function sablePoisson(action: ActionPoisson | EtapePoisson[], f: number, o: OptionsPoisson, sol: number, couleurs = COULEURS_SABLE): [Cube[], Cube[]] {
  const s = segs(action);
  const grains: Cube[] = [];
  const nuage: Cube[] = [];
  for (let e = Math.floor(f) - VIE_GRAIN; e <= f; e++) {
    if (e < 0) continue;
    const { action: a, l } = actionA(s, e);
    const lab = a === 'labourer' && l % LABOUR.periode === 1;
    const pon = a === 'pondre' && l === PONTE.pose;
    if (!lab && !pon) continue;
    const dt = f - e;
    const n = lab ? 26 : 10;
    for (let i = 0; i < n; i++) {
      const r = (k: number) => random(`sg${e}:${i}:${k}`);
      // départ : sous une pectorale (gauche ou droite) ou derrière la queue
      const cote = i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : -1;
      const depart: V3 = pon ? [(r(1) - 0.5) * 0.4, sol + 0.02, (r(2) - 0.5) * 0.4] : cote === 0 ? [(r(1) - 0.5) * 0.2, sol + 0.03, -0.55] : [cote * 0.32, sol + 0.03, 0.02 + r(2) * 0.1];
      const p0 = versRacine(action, e, o, [depart[0], 0, depart[2]]);
      p0[1] = depart[1];
      const vl: V3 = pon
        ? [(r(3) - 0.5) * 0.04, 0.02 + r(4) * 0.02, (r(5) - 0.5) * 0.04]
        : cote === 0
          ? [(r(3) - 0.5) * 0.05, 0.025 + r(4) * 0.03, -0.035 - r(5) * 0.03]
          : [cote * (0.02 + r(3) * 0.03), 0.028 + r(4) * 0.03, -0.02 - r(5) * 0.03];
      const v = dirRacine(action, e, o, vl);
      const tau = 7;
      const k = tau * (1 - Math.exp(-dt / tau));
      const t = r(6) * 0.03 + 0.026;
      let y = p0[1] + v[1] * k - 0.00012 * dt * dt;
      y = Math.max(sol + t / 2, y);
      const fin = dt > VIE_GRAIN - 8 ? (VIE_GRAIN - dt) / 8 : 1;
      grains.push({ p: [p0[0] + v[0] * k, y, p0[2] + v[2] * k], t: t * fin, r: [r(7) * 90, r(8) * 90, 0], couleur: couleurs[Math.floor(r(9) * couleurs.length)] });
    }
    // nuage fin : trois plaques translucides qui gonflent et s'effacent
    for (let i = 0; i < 3; i++) {
      const r = (k: number) => random(`sn${e}:${i}:${k}`);
      const p0 = versRacine(action, e, o, [(i - 1) * 0.25, 0, -0.35 - r(1) * 0.2]);
      const g = Math.min(1, dt / 14);
      const vis = dt < 20 ? 1 : (VIE_GRAIN - dt) / (VIE_GRAIN - 20);
      if (vis <= 0) continue;
      nuage.push({ p: [p0[0], sol + 0.06 + 0.12 * g, p0[2]], t: (0.1 + 0.18 * g) * vis, r: [0, r(2) * 90, 0], couleur: couleurs[3] });
    }
  }
  return [grains, nuage];
}

/** Bulles : un chapelet de 2 ou 3 bulles part de la bouche de temps en temps (plus souvent dans l'effort). */
export function bullesPoisson(action: ActionPoisson | EtapePoisson[], f: number, o: OptionsPoisson, graine: string): Cube[] {
  const s = segs(action);
  const out: Cube[] = [];
  for (let e = Math.floor(f) - VIE_BULLE; e <= f; e++) {
    if (e < 0) continue;
    const { action: a, l } = actionA(s, e);
    const periode = a === 'labourer' || a === 'chasser' ? 24 : a === 'pirouette' ? 6 : 46;
    const decal = Math.floor(random(graine + 'bu') * periode);
    if ((l + decal) % periode !== 0 || (a === 'pirouette' && (l < 8 || l > 30))) continue;
    const dt = f - e;
    const n = 2 + (random(`bn${e}`) > 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const t = dt - i * 4;
      if (t < 0) continue;
      const r = (k: number) => random(`bu${graine}${e}:${i}:${k}`);
      const p0 = versRacine(action, e, o, [0, GP.levresC[1] + 0.03, GP.levresC[2] + 0.04]);
      const taille = 0.026 + r(1) * 0.024;
      const vis = t > VIE_BULLE - 10 ? (VIE_BULLE - t) / 10 : 1;
      if (vis <= 0) continue;
      out.push({ p: [p0[0] + 0.025 * Math.sin(t / 4 + r(2) * 6), p0[1] + 0.013 * t + 0.00008 * t * t, p0[2] + 0.004 * t], t: taille * Math.min(1, t / 3) * vis, couleur: '#e9fbff' });
    }
  }
  return out;
}
