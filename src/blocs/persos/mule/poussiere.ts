import type { V3 } from '../../kit/camera';
import type { Cube } from '../../pyramide/objets/pave';
import { cubesPoussiere } from '../../pyramide/objets/particules';
import type { PropsPoussiere } from '../../pyramide/objets/particules';
import { ActionMule, DETALE_PATINE, GM, MARCHE_CYCLE, MARCHE_DECALAGE, OptionsMule, RUE, deplacementMule, etapesGag } from './poses';

// Poussière de la mule, en petits cubes déterministes (brique « particules » de la vidéo 2) :
// un nuage à chaque poser de sabot (marche), une gerbe à l'impact de la ruade, une traînée au galop.
// Les cubes sont exprimés dans le repère de la mule AVANT son avancée : ils restent sur place quand elle détale.

/** Poussière de sentier : terre sèche claire. */
export const COULEURS_POUSSIERE_MULE = ['#cdb891', '#bda57c', '#d8c7a4', '#ab916a', '#c4ad86'];

type Evenement = { d: number; id: number; local: V3; p: Partial<PropsPoussiere> };
const FENETRE = 44;

function posers(f: number, phase: number, jusqua: number, ev: Evenement[]) {
  const portee = (GM.hancheY - 0.05) * 0.29;
  MARCHE_DECALAGE.forEach((dec, i) => {
    const k0 = Math.floor((f - FENETRE + phase) / MARCHE_CYCLE + dec) - 1;
    for (let k = k0; k <= k0 + 4; k++) {
      const d = Math.round((k - dec) * MARCHE_CYCLE - phase);
      if (d < 0 || d > f || d >= jusqua || d < f - FENETRE) continue;
      ev.push({
        d,
        id: i * 1000 + k,
        local: [(i % 2 ? -1 : 1) * GM.patteX, 0.03, (i < 2 ? GM.avantZ : GM.arriereZ) + portee],
        p: { quantite: 6, force: 0.45, taille: 0.85, vie: 17, direction: [0, 0.6, -0.5], etendue: [0.07, 0.01, 0.07] },
      });
    }
  });
}
function ruade(d0: number, id: number, ev: Evenement[]) {
  ev.push({ d: d0 + RUE.detente - 2, id: id * 10 + 1, local: [0, 0.04, GM.arriereZ], p: { quantite: 14, force: 0.9, taille: 1.0, vie: 18, direction: [0, 0.35, -1], etendue: [0.32, 0.02, 0.1], ouverture: 40 } });
  ev.push({ d: d0 + RUE.impact, id: id * 10 + 2, local: [0, 0.04, GM.arriereZ], p: { quantite: 30, force: 1.3, taille: 1.3, vie: 24, direction: [0, 0.55, -0.6], etendue: [0.38, 0.02, 0.14], ouverture: 65 } });
}
function galop(f: number, d0: number, ev: Evenement[]) {
  const PAS = 3;
  for (let c = Math.max(0, Math.floor((f - d0 - FENETRE) / PAS)); c * PAS <= f - d0; c++) {
    const patine = c * PAS < DETALE_PATINE + 3;
    ev.push({
      d: d0 + c * PAS,
      id: 5000 + c,
      local: [(c % 2 ? -1 : 1) * GM.patteX, 0.05, GM.arriereZ],
      p: { mode: 'trainee', duree: PAS, quantite: patine ? 14 : 9, force: patine ? 1.9 : 1.5, taille: patine ? 1.5 : 1.3, vie: 26, frein: 3, direction: [0, 0.6, -1], etendue: [0.16, 0.03, 0.12], ouverture: 42 },
    });
  }
}

/** Cubes de poussière de la mule à l'image locale f, dans le repère de la mule (avant avancée), à taille 1. */
export function poussiereMule(action: ActionMule, f: number, o: OptionsMule = {}, couleurs: string[] = COULEURS_POUSSIERE_MULE): Cube[] {
  const ev: Evenement[] = [];
  switch (action) {
    case 'marche':
      posers(f, o.phase ?? 0, Infinity, ev);
      break;
    case 'rue':
      for (let n = Math.max(0, Math.floor(f / RUE.duree) - 2); n * RUE.duree <= f; n++) ruade(n * RUE.duree, n, ev);
      break;
    case 'detale':
      galop(f, 0, ev);
      break;
    case 'gag': {
      const avant = o.avant ?? 0;
      const E = etapesGag(o.etapes);
      posers(f, o.phase ?? 0, avant + 6, ev);
      ruade(avant + E.rue, 0, ev);
      galop(f, avant + E.detale, ev);
      break;
    }
    default:
  }
  const out: Cube[] = [];
  for (const e of ev) {
    if (f < e.d) continue;
    const origine = (image: number): V3 => [e.local[0], e.local[1], e.local[2] + deplacementMule(action, image, o)];
    out.push(...cubesPoussiere({ f, depart: e.d, origine, graine: e.id, couleur: couleurs, sol: 0, ...e.p }));
  }
  return out;
}
