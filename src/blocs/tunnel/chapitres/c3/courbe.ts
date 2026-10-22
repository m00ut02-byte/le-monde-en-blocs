import { SHOTS, motDe } from '../../timing';

// LA GRANDE COURBE du chapitre C3 : une seule traversée continue sur S06, S07 et S08.
// Fonction pure de l'image GLOBALE : profondeur (0 = bord de départ, 0,5 = centre, 1 = bord d'arrivée), vitesse
// affichée au compteur, allure des parois (unités par image, + = descente, − = remontée) et `defile` cumulé
// (il CROÎT à la descente, DÉCROÎT à la remontée).

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** secondes → images */
export const im = (s: number) => Math.round(s * 30);

const S6 = SHOTS.S06, S7 = SHOTS.S07, S8 = SHOTS.S08;

/** le compteur claque à « 28 000 KM/H » sur « mille » */
export const CLAQUE = motDe('L06', 'mille') + 4;
/** entrée dans le centre : tout se suspend */
export const CENTRE = S7.from;
/** « Mais tu fonces » : tout repart d'un coup */
export const RELANCE = motDe('L07', 'Mais');
/** « freine, » */
export const FREINE = motDe('L08', 'freine');
/** le compteur est revenu à zéro (il sort juste après) */
export const ARRET = S8.to - 12;

export const VITESSE_MAX = 28000;
/** allure de croisière des parois (unités par image) : 1,25 = 2,5 blocs, le quadrillage ne « rampe » pas à l'envers */
const A_MAX = 1.25;
const A_SUSPENDU = 0.03;

/** allure signée des parois à l'image f */
function allure(f: number): number {
  if (f < CENTRE) return 0.14 + (A_MAX - 0.14) * clamp((f - S6.from) / (CLAQUE - S6.from)) ** 1.5;
  if (f < RELANCE - 3) return A_SUSPENDU + (A_MAX - A_SUSPENDU) * Math.exp(-(f - CENTRE) / 3.5);
  if (f < RELANCE) return (A_SUSPENDU * (RELANCE - f)) / 3;
  if (f < S8.from) return -A_MAX * (1 - Math.exp(-(f - RELANCE + 1) / 1.5));
  return -(0.05 + (A_MAX - 0.05) * (1 - clamp((f - S8.from) / (S8.to - S8.from))) ** 1.4);
}

const outQuad = (t: number) => 1 - (1 - t) * (1 - t);
/** profondeur : terre, roche grise, roche brune, manteau, noyau pendant S06 ; la graine en S07 ; l'ordre inverse en S08 */
function profondeur(f: number): number {
  if (f < CENTRE) return 0.012 + 0.418 * clamp((f - S6.from) / (S6.to - S6.from)) ** 1.8;
  if (f < CENTRE + 14) return mix(0.43, 0.492, outQuad((f - CENTRE) / 14));
  if (f < RELANCE) return mix(0.492, 0.506, (f - CENTRE - 14) / Math.max(1, RELANCE - CENTRE - 14));
  if (f < S8.from) return mix(0.506, 0.6, ((f - RELANCE) / (S8.from - RELANCE)) ** 1.6);
  return 0.6 + 0.386 * (1 - (1 - clamp((f - S8.from) / (S8.to - S8.from))) ** 1.8);
}

/** vitesse affichée (km/h) : grimpe jusqu'au claquement, RESTE à 28 000 au centre, redescend pendant S08 */
function vitesse(f: number): number {
  if (f < CLAQUE) return VITESSE_MAX * 0.985 * clamp((f - S6.from - 3) / (CLAQUE - S6.from - 3)) ** 1.25;
  if (f < S8.from + 4) return VITESSE_MAX;
  return VITESSE_MAX * (1 - clamp((f - S8.from - 4) / (ARRET - S8.from - 4))) ** 1.15;
}

export type EtatChute = {
  /** 0 = bord de départ, 0,5 = centre, 1 = bord d'arrivée */
  profondeur: number;
  /** km/h, pour le compteur */
  vitesse: number;
  /** décalage cumulé des parois (unités) */
  defile: number;
  /** unités par image, signée (+ = il descend) */
  allure: number;
  /** 0 … 1 : force des traits de vitesse et de la secousse */
  elan: number;
};

const TABLE: EtatChute[] = (() => {
  const out: EtatChute[] = [];
  let defile = 0;
  for (let f = S6.from; f <= S8.to + 30; f++) {
    const a = allure(Math.min(f, S8.to));
    defile += a;
    out.push({ profondeur: profondeur(Math.min(f, S8.to)), vitesse: vitesse(f), defile, allure: a, elan: clamp(Math.abs(a) / A_MAX) });
  }
  return out;
})();

/** L'état de la chute à l'image GLOBALE f (bornée au chapitre). */
export const etatChute = (f: number): EtatChute => TABLE[clamp(Math.round(f) - S6.from, 0, TABLE.length - 1)];
