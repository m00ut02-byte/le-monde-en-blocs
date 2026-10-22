import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { clamp, lerp, lisse } from './outils';
import type { PropsCaisseParachute } from './CaisseParachute';

// Aides pour les réalisateurs : toute la vie d'un parachute en UNE fonction pure de l'image.
// largage (chute libre, toile en torche) → pop d'ouverture (dépassement, coup de frein, grand balancement)
// → descente (balancement régulier, la caisse suit avec retard) → contact (écrasement, petit rebond)
// → « clac » : la caisse s'ouvre comme une valise (rebond des moitiés) → la toile s'affaisse de côté.

export type OptionsDescente = {
  /** dessous de la caisse à l'image `debut` (en l'air) */
  depart: V3;
  /** point de contact au sol (dessous de la caisse) */
  arrivee: V3;
  /** image du largage (ou du début du plan si le parachute est déjà ouvert) */
  debut: number;
  /** image du contact au sol */
  contact: number;
  /** image du pop d'ouverture de la toile (défaut : avant `debut`, la toile est déjà gonflée) */
  pop?: number;
  /** part de la hauteur perdue en chute libre avant le pop (défaut 0,35 ; sans effet si `pop` est absent) */
  chuteLibre?: number;
  /** amplitude du balancement gauche-droite, en degrés (défaut 8) */
  amplitude?: number;
  /** période du balancement, en images (défaut 62 ≈ 2 s) */
  periode?: number;
  /** décalage du balancement, en images (pour désynchroniser deux parachutes) */
  phase?: number;
  /** retard de la caisse sur la toile, en images (défaut 5) */
  retard?: number;
  /** la caisse s'ouvre-t-elle au sol ? (défaut true) ; false : elle reste fermée */
  ouvre?: boolean;
  /** images entre le contact et le « clac » d'ouverture (défaut 3) */
  delaiOuverture?: number;
  /** images entre le contact et le début de l'affaissement de la toile (défaut 2) */
  delaiAffaissement?: number;
  /** durée de l'affaissement, en images (défaut 40) */
  dureeAffaissement?: number;
  /** ouverture de la caisse pendant le vol (défaut 0 = fermée) */
  ouvertureEnVol?: number;
  /** variante (décale respiration, ondulation et second balancement) */
  graine?: number;
};

export type Instants = {
  /** largage */
  debut: number;
  /** pop de la toile (= debut − 1000 si elle est déjà ouverte) */
  pop: number;
  /** le balancement commence à s'éteindre (la caisse se redresse avant de toucher) */
  redresse: number;
  /** contact au sol : choc, poussière, écrasement maximal 2 images après */
  contact: number;
  /** « clac » : les moitiés partent */
  clac: number;
  /** les moitiés touchent le sol (second bruit, poussière) */
  aPlat: number;
  /** fin des rebonds des moitiés */
  finOuverture: number;
  debutAffaissement: number;
  /** la toile touche le sol */
  toileAuSol: number;
  finAffaissement: number;
};

const DUREE_CHUTE_MOITIE = 7; // images du « clac » au flanc à plat
export function instantsDescente(o: OptionsDescente): Instants {
  const clac = o.contact + (o.delaiOuverture ?? 3);
  const dA = o.contact + (o.delaiAffaissement ?? 2);
  const duree = o.dureeAffaissement ?? 40;
  return {
    debut: o.debut,
    pop: o.pop ?? o.debut - 1000,
    redresse: o.contact - 16,
    contact: o.contact,
    clac,
    aPlat: clac + DUREE_CHUTE_MOITIE,
    finOuverture: clac + DUREE_CHUTE_MOITIE + 22,
    debutAffaissement: dA,
    toileAuSol: dA + Math.round(duree * 0.8),
    finAffaissement: dA + duree,
  };
}

/** Pop d'ouverture de la toile : t = images depuis le pop → gonflement (0 … dépasse à 1,17 vers t = 4 … 1). */
export function gonflementPop(t: number): number {
  if (t < 0) return 0;
  return Math.max(0, 1 - Math.exp(-t / 1.5) + 0.3 * Math.exp(-t / 7) * Math.sin(t * 0.62));
}

/**
 * Ouverture d'une moitié de caisse : t = images depuis le « clac » → 0 … 1.
 * Elle tombe en accélérant (7 images), claque à plat, rebondit deux fois (17 %, puis 6 %).
 */
export function ouvertureClac(t: number): number {
  if (t <= 0) return 0;
  const T = DUREE_CHUTE_MOITIE;
  if (t < T) return Math.pow(t / T, 2.1);
  const u = t - T;
  if (u < 9) return 1 - 0.17 * Math.sin((Math.PI * u) / 9);
  if (u < 15) return 1 - 0.06 * Math.sin((Math.PI * (u - 9)) / 6);
  return 1;
}

/** Écrasement de la caisse autour du contact : t = images depuis le contact → 1 … 0,82 … 1,07 … 1. */
export function ecraseContact(t: number): number {
  if (t < 0) return 1 + 0.05 * clamp((t + 6) / 6); // elle s'étire un peu en arrivant
  if (t < 2) return lerp(1.05, 0.82, t / 2);
  return 1 - 0.18 * Math.exp(-(t - 2) / 4.2) * Math.cos((t - 2) * 0.72);
}

export type EtatDescente = {
  /** à passer tel quel : <CaisseParachute {...etat.props} f={f}> */
  props: Required<Pick<PropsCaisseParachute, 'position' | 'ouverture' | 'gonflement' | 'balancement' | 'balancementCaisse' | 'affaissement' | 'ecrase' | 'graine'>>;
  phase: 'attente' | 'chute' | 'pop' | 'descente' | 'contact' | 'ouverture' | 'repos';
  /** vrai dès le contact */
  auSol: boolean;
  /** hauteur du dessous de la caisse au-dessus du point d'arrivée */
  hauteur: number;
  /** vitesse verticale, en unités par image (négative en descente) */
  vitesse: number;
};

function hauteurA(f: number, o: OptionsDescente): number {
  const H = o.depart[1] - o.arrivee[1];
  const n = o.contact - o.debut;
  if (f <= o.debut) return H;
  if (f >= o.contact) return 0;
  const aPop = o.pop !== undefined && o.pop > o.debut ? o.pop : null;
  if (aPop === null) return H * (1 - (f - o.debut) / n);
  const part = o.chuteLibre ?? 0.35;
  const n1 = aPop - o.debut;
  if (f <= aPop) return H - H * part * Math.pow((f - o.debut) / n1, 1.7);
  // après le pop : coup de frein (la caisse remonte un peu sous la toile, puis descend à vitesse constante)
  const t = f - aPop, reste = H * (1 - part);
  const lin = reste * (1 - t / (o.contact - aPop));
  const frein = Math.min(0.9, H * 0.06) * Math.exp(-t / 9) * Math.sin(t * 0.38) * clamp((o.contact - f) / 10);
  return lin + frein;
}

/** L'état complet d'un parachute à l'image f. */
export function etatDescente(f: number, o: OptionsDescente): EtatDescente {
  const ins = instantsDescente(o);
  const g = o.graine ?? 0;
  const n = Math.max(1, o.contact - o.debut);
  const u = clamp((f - o.debut) / n);
  const h = hauteurA(f, o);
  const tc = f - o.contact;
  // petit rebond de la caisse après le contact
  const rebond = tc > 0 && tc < 9 ? 0.16 * Math.sin((Math.PI * tc) / 9) : tc >= 9 && tc < 14 ? 0.045 * Math.sin((Math.PI * (tc - 9)) / 5) : 0;
  const position: V3 = [lerp(o.depart[0], o.arrivee[0], u), o.arrivee[1] + h + rebond, lerp(o.depart[2], o.arrivee[2], u)];

  // balancement : régulier, plus ample juste après le pop, éteint avant le contact
  const A = o.amplitude ?? 8, T = o.periode ?? 62, retard = o.retard ?? 5;
  const tPop = f - ins.pop;
  const ouvert = tPop >= 0;
  const env = (im: number) => clamp((o.contact - im) / 16) * (1 + 1.6 * Math.exp(-Math.max(0, im - ins.pop) / 28)) * (im - ins.pop >= 0 ? 1 : 0.25);
  const ph = (o.phase ?? 0) + hash2(g, 3, 901) * T;
  const gd = (im: number) => A * env(im) * Math.sin((2 * Math.PI * (im + ph)) / T);
  const aa = (im: number) => A * 0.45 * env(im) * Math.sin((2 * Math.PI * (im + ph * 1.7)) / (T * 1.31) + 1.1);
  const balancement: [number, number] = [gd(f), aa(f)];
  // la caisse suit avec retard et dépasse un peu ; au contact elle tangue une dernière fois
  const choc = tc >= 0 ? 5 * Math.exp(-tc / 6) * Math.sin(tc * 0.8) : 0;
  const balancementCaisse: [number, number] = [gd(f - retard) * 1.25 + choc, aa(f - retard) * 1.25];

  const gonflement = ouvert ? gonflementPop(tPop) : 0;
  const ouvre = o.ouvre ?? true;
  const vol = o.ouvertureEnVol ?? 0;
  const tClac = f - ins.clac;
  const og = ouvre ? Math.max(vol * (tc < 0 ? 1 : 0), ouvertureClac(tClac)) : vol;
  const od = ouvre ? Math.max(vol * (tc < 0 ? 1 : 0), ouvertureClac(tClac - 2)) : vol;
  const affaissement = lisseLent(clamp((f - ins.debutAffaissement) / (ins.finAffaissement - ins.debutAffaissement)));
  const ecrase = ecraseContact(tc);

  const phase: EtatDescente['phase'] =
    f < o.debut ? 'attente' : tc >= 0 ? (tc < 3 ? 'contact' : f < Math.max(ins.finOuverture, ins.finAffaissement) ? 'ouverture' : 'repos') : !ouvert ? 'chute' : tPop < 14 ? 'pop' : 'descente';
  return {
    props: { position, ouverture: [og, od], gonflement, balancement, balancementCaisse, affaissement, ecrase, graine: g },
    phase,
    auSol: tc >= 0,
    hauteur: h + rebond,
    vitesse: hauteurA(f + 0.5, o) - hauteurA(f - 0.5, o),
  };
}
/** départ doux, arrivée franche : la toile hésite, bascule, puis se couche */
const lisseLent = (t: number) => lisse(Math.pow(t, 1.25));

/** Raccourci : les props d'un <CaisseParachute> à l'image f (ajoute `f` pour la respiration de la toile). */
export function propsDescente(f: number, o: OptionsDescente): EtatDescente['props'] & { f: number } {
  return { ...etatDescente(f, o).props, f };
}

/**
 * Une ribambelle de parachutes largués l'un après l'autre le long d'une ligne (le passage de l'avion) :
 * renvoie une `OptionsDescente` par parachute, décalées et un peu dispersées (déterministe).
 */
export function ribambelle(o: {
  nombre: number;
  /** points de largage du premier et du dernier (dessous de la caisse, en l'air) */
  de: V3;
  a: V3;
  /** points de contact du premier et du dernier */
  solDe: V3;
  solA: V3;
  /** image du premier largage et écart entre deux largages */
  debut: number;
  intervalle: number;
  /** durée d'une descente, en images */
  duree: number;
  /** images de chute libre avant le pop (défaut 8) */
  chute?: number;
  /** dispersion des points de contact (défaut 1,2) */
  dispersion?: number;
  graine?: number;
}): OptionsDescente[] {
  const out: OptionsDescente[] = [];
  const g = o.graine ?? 0, disp = o.dispersion ?? 1.2;
  for (let i = 0; i < o.nombre; i++) {
    const t = o.nombre > 1 ? i / (o.nombre - 1) : 0;
    const r = (k: number) => hash2(i * 7 + k, g * 13 + k, 930 + k) * 2 - 1;
    const debut = Math.round(o.debut + i * o.intervalle + r(1) * o.intervalle * 0.3);
    out.push({
      depart: [lerp(o.de[0], o.a[0], t), lerp(o.de[1], o.a[1], t), lerp(o.de[2], o.a[2], t)],
      arrivee: [lerp(o.solDe[0], o.solA[0], t) + r(2) * disp, lerp(o.solDe[1], o.solA[1], t), lerp(o.solDe[2], o.solA[2], t) + r(3) * disp],
      debut,
      pop: debut + (o.chute ?? 8),
      chuteLibre: 0.16,
      contact: debut + Math.round(o.duree * (1 + 0.12 * r(4))),
      amplitude: 7 + 3 * r(5),
      periode: 58 + Math.round(10 * r(6)),
      phase: Math.round(31 * r(7)),
      graine: g * 100 + i,
    });
  }
  return out;
}
