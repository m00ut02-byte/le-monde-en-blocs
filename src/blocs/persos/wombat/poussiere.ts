import type { V3 } from '../../kit/camera';
import type { Cube } from '../../pyramide/objets/pave';
import { cubesPoussiere } from '../../pyramide/objets/particules';
import type { PropsPoussiere } from '../../pyramide/objets/particules';
import { APPLAUDIT, GW, TERRIER, TROT_CYCLE, TROT_DECALAGE, arriveeTerrier, deplacementWombat, etapesPiedestal, segmentsWombat } from './poses';
import type { ActionWombat, EtapeWombat, OptionsWombat } from './poses';

// Poussière du wombat, en petits cubes déterministes (brique « particules » de la vidéo 2) : un petit nuage à chaque
// poser de patte au trot, une bouffée quand il retombe du piédestal, quand il s'assoit, quand il file au terrier.
// Les cubes sont exprimés dans le repère du wombat AVANT son déplacement : ils restent sur place quand il avance.

/** Poussière du bush : terre ocre claire, sèche. */
export const COULEURS_POUSSIERE_WOMBAT = ['#d8bd92', '#c9aa7c', '#e2cba6', '#b99668', '#cdb186'];

type Evenement = { d: number; id: number; local: V3; p: Partial<PropsPoussiere> };
const FENETRE = 40;
const RAD = Math.PI / 180;

function posers(l: number, phase: number, de: number, jusqua: number, base: number, ev: Evenement[], quantite = 4) {
  const portee = GW.patte * 0.4;
  TROT_DECALAGE.forEach((dec, i) => {
    const k0 = Math.floor((l - FENETRE + phase) / TROT_CYCLE + dec) - 1;
    for (let k = k0; k <= k0 + 5; k++) {
      const d = Math.round((k - dec) * TROT_CYCLE - phase);
      if (d < de || d > l || d >= jusqua || d < l - FENETRE) continue;
      ev.push({
        d: base + d,
        id: base * 7 + i * 1000 + k,
        local: [(i % 2 ? -1 : 1) * GW.patteX, 0.02, (i < 2 ? GW.avantZ : GW.arriereZ) + portee],
        p: { quantite, force: 0.3, taille: 0.55, vie: 14, direction: [0, 0.6, -0.5], etendue: [0.05, 0.01, 0.05] },
      });
    }
  });
}

/** Cubes de poussière du wombat à l'image locale f, dans le repère du wombat (avant déplacement), à taille 1. */
export function poussiereWombat(action: ActionWombat | EtapeWombat[], f: number, o: OptionsWombat = {}, couleurs: string[] = COULEURS_POUSSIERE_WOMBAT): Cube[] {
  const ev: Evenement[] = [];
  const segs = segmentsWombat(action, o);
  segs.forEach((s, n) => {
    if (f < s.de) return;
    const fin = n + 1 < segs.length ? segs[n + 1].de - s.de : Infinity;
    switch (s.action) {
      case 'trottine':
        posers(f - s.de, s.o.phase ?? 0, 0, fin, s.de, ev);
        break;
      case 'piedestal': {
        const E = etapesPiedestal(s.o.tenue);
        if (E.appel + 1 < fin) ev.push({ d: s.de + E.appel + 1, id: s.de * 7 + 1, local: [0, 0.03, GW.arriereZ], p: { quantite: 7, force: 0.5, taille: 0.6, vie: 15, direction: [0, 0.5, -1], etendue: [0.2, 0.01, 0.05], ouverture: 40 } });
        if (E.sol < fin) ev.push({ d: s.de + E.sol, id: s.de * 7 + 2, local: [0, 0.03, GW.avantZ + 0.08], p: { quantite: 12, force: 0.6, taille: 0.7, vie: 17, direction: [0, 0.7, 0.3], etendue: [0.24, 0.01, 0.08], ouverture: 65 } });
        break;
      }
      case 'applaudit':
        if (APPLAUDIT.assis - 3 < fin) ev.push({ d: s.de + APPLAUDIT.assis - 3, id: s.de * 7 + 3, local: [0, 0.03, GW.arriereZ - 0.1], p: { quantite: 12, force: 0.6, taille: 0.7, vie: 17, direction: [0, 0.6, -0.4], etendue: [0.28, 0.01, 0.1], ouverture: 70 } });
        break;
      case 'terrier':
        posers(f - s.de - TERRIER.appel, s.o.phase ?? 0, 0, Math.min(fin, arriveeTerrier(s.o)) - TERRIER.appel, s.de + TERRIER.appel, ev, 5);
        break;
      default:
    }
  });
  const out: Cube[] = [];
  for (const e of ev) {
    if (f < e.d || f > e.d + FENETRE) continue;
    // l'émetteur suit le wombat (demi-tour compris) ; les cubes déjà partis restent où ils sont nés
    const origine = (image: number): V3 => {
      const dep = deplacementWombat(action, image, o);
      const c = Math.cos(dep.lacet * RAD), s = Math.sin(dep.lacet * RAD);
      return [dep.pos[0] + c * e.local[0] + s * e.local[2], e.local[1], dep.pos[2] - s * e.local[0] + c * e.local[2]];
    };
    out.push(...cubesPoussiere({ f, depart: e.d, origine, graine: e.id, couleur: couleurs, sol: 0, ...e.p }));
  }
  return out;
}
