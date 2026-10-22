import { random } from 'remotion';
import { bump } from '../../../anim/motion';
import type { V3 } from '../../kit/camera';
import type { Cube } from '../../pyramide/objets/pave';
import { GM, MARCHE_CYCLE, MARCHE_VITESSE, poseMule } from './poses';
import type { OptionsMule, Pose } from './poses';
import { poussiereMule } from './poussiere';

// Gestes de la mule pour la vidéo 8 « Chicago a soulevé ses immeubles » (rues-bourbiers de 1860), sans rien changer aux
// siens : 'embourbee' (S03 : enfoncée de 0,9 dans la boue, elle se débat, puis regarde la caméra, blasée) et
// 'tireCharge' (S06 : elle tire la maison à la corde, pas lourd et lent). Fonctions pures de l'image locale f.
// <Mule action="embourbee" /> et <Mule action="tireCharge" /> passent par ici (voir Mule.tsx).

export type ActionMuleChicago = 'embourbee' | 'tireCharge';
export const ACTIONS_MULE_CHICAGO: ActionMuleChicago[] = ['embourbee', 'tireCharge'];
export const estActionMuleChicago = (a: string): a is ActionMuleChicago => (ACTIONS_MULE_CHICAGO as string[]).includes(a);

/** embourbee : enfoncement (le pivot `at` est à la surface de la boue), durée du débat (option `avant`), période d'un effort. */
export const EMBOURBEE = { enfonce: 0.9, debat: 45, periode: 14 };
/** tireCharge : cycle de marche ralenti (images) et vitesse d'avance (unités par image). */
export const TIRE_CHARGE = { cycle: 50, vitesse: (MARCHE_VITESSE * MARCHE_CYCLE) / 50 };
/** Couleurs des éclaboussures de boue. */
export const COULEURS_BOUE = ['#4a3826', '#5a4430', '#3c2c1e', '#6a5038', '#544030'];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** embourbee : se débat pendant `avant` images (défaut EMBOURBEE.debat), puis tourne la tête vers son flanc `cote` (vers la caméra) et la regarde, blasée. */
function embourbee(f: number, graine: string, o: OptionsMule): Pose {
  const p = poseMule('repos', f, graine);
  const cligne = p.yeux.ouv;
  const D = o.avant ?? EMBOURBEE.debat;
  const cote = o.cote ?? 1;
  const deb = 1 - ss((f - D) / 10);
  const bl = 1 - deb;
  const w = (2 * Math.PI * f) / EMBOURBEE.periode;
  const effort = Math.max(0, Math.sin(w));
  p.pos = [0.02 * Math.sin(w * 0.5) * deb, -EMBOURBEE.enfonce + 0.07 * effort * deb + 0.01 * Math.sin(f / 13) * bl, 0.03 * effort * deb];
  p.pivotZ = 0;
  p.pitch = deb * (-7 * Math.sin(w) + 2) + bl * 1.5;
  p.roll = deb * 4 * Math.sin(w * 0.5 + 0.7) + bl * (2 + 0.6 * Math.sin(f / 31));
  p.lacet = deb * 3 * Math.sin(w * 0.5);
  p.s = 1 + deb * (0.05 * effort - 0.03 * Math.max(0, -Math.sin(w)));
  // pattes enfouies : elles moulinent sous la boue
  p.pattes = [0, 1, 2, 3].map((k) => ({ a: deb * 22 * Math.sin(w + k * 1.6), g: 30 + deb * 30 * Math.max(0, Math.sin(w + k * 1.6 + 1)) })) as Pose['pattes'];
  // la tête : elle tire vers le haut à chaque effort ; puis se tourne, blasée
  const yawC = bl * cote * 46;
  p.cou = [lerp(10 + 14 * Math.sin(w + 0.8), 16, bl), yawC, 0];
  p.tete = [lerp(-18 + 10 * Math.sin(w + 1.6), -14, bl), bl * cote * 34, -bl * cote * 6];
  // oreilles : elles battent dans tous les sens, puis tombent sur les côtés (oreilles d'avion), une qui frémit parfois
  const fr = bl * bump(f % 70, 40, 48);
  p.oreilles = [
    [lerp(-20 + 45 * Math.sin(f * 1.15), -6, bl), 0, lerp(-30 - 30 * Math.sin(f * 1.15 + 0.6), -78 + 12 * fr * Math.sin(f * 1.8), bl)],
    [lerp(-20 + 45 * Math.sin(f * 1.05 + 1.3), -6, bl), 0, lerp(30 + 30 * Math.sin(f * 1.05 + 2), 78, bl)],
  ];
  p.queue = [[lerp(30, 12, bl), 0, deb * 40 * Math.sin(f * 0.9) + bl * 8 * Math.sin(f / 11)], [lerp(20, 6, bl), 0, deb * 50 * Math.sin(f * 0.9 - 1) + bl * 10 * Math.sin(f / 11 - 0.9)]];
  p.naseaux = deb * (0.5 + 0.5 * effort) + bl * 0.6 * bump((f - D) % 90, 30, 42);
  p.museau = 1 + 0.06 * p.naseaux;
  p.machoire = deb * 16 * Math.max(0, Math.sin(w + 0.5));
  // les yeux : écarquillés puis serrés à l'effort ; blasée = demi-paupières, sourcils bas et plats, regard vers la caméra
  const ouvDeb = effort > 0.6 ? 0.35 : 1;
  p.yeux = { ouv: lerp(ouvDeb, 0.42, bl) * cligne, exorb: 0, petite: deb > 0.5 && effort < 0.3 ? 1 : 0, gx: bl > 0.5 ? cote : Math.round(Math.sin(f * 0.3)), gy: 0 };
  p.sourcilY = lerp(0.02 * effort, -0.03, bl);
  p.sourcilR = lerp(14 * effort, -10, bl);
  p.bat = -p.roll * 0.4;
  p.caisses = [{ y: 0.02 * effort * deb, r: 3 * deb * Math.sin(w) }, { y: 0.02 * effort * deb, r: 3 * deb * Math.sin(w + 0.4) }];
  p.surprise = 0;
  return p;
}

/** tireCharge : pas lourd et ralenti, penchée dans le collier, tête basse, oreilles couchées, naseaux qui soufflent. Avance de TIRE_CHARGE.vitesse. */
function tireCharge(f: number, graine: string, o: OptionsMule): Pose {
  const fs = ((f + (o.phase ?? 0)) * MARCHE_CYCLE) / TIRE_CHARGE.cycle;
  const p = poseMule('marche', fs, graine, { ...o, phase: 0 });
  const w = (2 * Math.PI * fs) / MARCHE_CYCLE;
  const pulse = Math.max(0, Math.sin(2 * w - 0.4));
  p.pos = [p.pos[0], p.pos[1] - 0.05 - 0.02 * pulse, p.pos[2] + 0.02];
  p.pitch = p.pitch + 4 + 1.5 * pulse;
  p.pivotZ = GM.avantZ;
  p.s = 1 - 0.03 * pulse;
  p.cou = [p.cou[0] + 14 + 4 * pulse, p.cou[1], p.cou[2]];
  p.tete = [p.tete[0] + 8, p.tete[1], p.tete[2]];
  p.oreilles = [
    [-48 + 6 * Math.sin(2 * w - 2.3), 0, -24],
    [-48 + 6 * Math.sin(2 * w - 2.9), 0, 24],
  ];
  p.naseaux = 0.35 + 0.65 * pulse;
  p.museau = 1 + 0.05 * pulse;
  p.yeux = { ...p.yeux, ouv: Math.min(p.yeux.ouv, 0.62) };
  p.sourcilY = -0.015;
  p.sourcilR = 9;
  return p;
}

/** Pose d'un geste de la vidéo 8. */
export function poseMuleChicago(action: ActionMuleChicago, f: number, graine = 'mule', o: OptionsMule = {}): Pose {
  return action === 'embourbee' ? embourbee(f, graine, o) : tireCharge(f, graine, o);
}
/** Avance le long de +Z local (unités à taille 1). */
export function deplacementMuleChicago(action: ActionMuleChicago, f: number): number {
  return action === 'tireCharge' ? TIRE_CHARGE.vitesse * f : 0;
}

/** Éclaboussures de boue (embourbee : à chaque effort ; tireCharge : mottes à chaque pas), repère de la mule avant avancée. */
export function boueMuleChicago(action: ActionMuleChicago, f: number, o: OptionsMule = {}, couleurs: string[] = COULEURS_BOUE): Cube[] {
  if (action === 'tireCharge') {
    const fs = ((f + (o.phase ?? 0)) * MARCHE_CYCLE) / TIRE_CHARGE.cycle;
    return poussiereMule('marche', fs, { phase: 0 }, couleurs);
  }
  const D = o.avant ?? EMBOURBEE.debat;
  const P = EMBOURBEE.periode;
  const out: Cube[] = [];
  const k1 = Math.floor((f - P / 4) / P);
  for (let k = Math.max(0, k1 - 1); k <= k1; k++) {
    const t0 = k * P + P / 4;
    if (t0 > D + 2) continue;
    const age = (f - t0) / 30;
    if (age < 0 || age > 0.75) continue;
    for (let i = 0; i < 10; i++) {
      const R = (s: number) => random(`boue${k}:${i}:${s}`);
      const ang = R(1) * Math.PI * 2;
      const r0 = 0.5 + 0.15 * R(2);
      const x0 = Math.cos(ang) * r0, z0 = Math.sin(ang) * (0.9 + 0.2 * R(3));
      const vh = 0.6 + 0.9 * R(4), vy = 1.2 + 1.4 * R(5);
      const y = 0.02 + vy * age - 0.5 * 9 * age * age;
      if (y < 0) continue;
      const t = (0.05 + 0.05 * R(6)) * (1 - age * 0.6);
      out.push({ p: [x0 + Math.cos(ang) * vh * age, y, z0 + Math.sin(ang) * vh * age], t, r: [R(7) * 90, R(8) * 90, 0], couleur: couleurs[Math.floor(R(9) * couleurs.length) % couleurs.length] });
    }
  }
  return out;
}
