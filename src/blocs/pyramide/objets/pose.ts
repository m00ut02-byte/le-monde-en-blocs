import * as THREE from 'three';
import type { V3 } from '../../kit/camera';

// LA POSE : le bloc glisse de son traîneau et vient se caler dans son logement (le « toc » de la vidéo).
// Fonction PURE du numéro d'image : poseBloc(f, { depart, logement, impact }) donne la transformation du
// bloc à chaque image. Les réalisateurs calent `impact` sur un mot (motDe(...)) ; tout le reste en découle.
//
// Chorégraphie (images comptées à rebours depuis l'impact I ; défauts : duree 18, anticipation 7) :
//   I − 25  leviers        : les leviers mordent, l'arrière du bloc se soulève d'un rien et tremble
//   I − 18  debutGlisse    : « ho… » première poussée : le bloc s'arrache, racle, et s'arrête au bord
//                            du traîneau (il pèse : une poussée ne suffit pas), il salue du nez sur l'arête
//   I − 8   secondePoussee : « …hisse » seconde poussée : il passe le bord, pique du nez et descend de
//                            la hauteur des patins (il ne tombe pas de haut), de plus en plus vite
//   I                      : il claque à plat contre ses voisins : écrasement de 15 %, tenu 2 images
//   I + 2 … I + 19         : rebond amorti (écrasé → étiré → …), léger balancement
// Avec `poussees: 1`, une seule poussée continue de 12 images (pose rapide : les trois « toc » de S02).
//
// Aucune pénétration dans le sol ni dans le voisin du fond : l'inclinaison est bornée par la géométrie.

/** Hauteur du plateau du traîneau (dessus des traverses) : le bloc chargé a sa base à cette hauteur. */
export const HAUTEUR_TRAINEAU = 0.3125;

export type OptionsPose = {
  /** centre de la BASE du bloc au début de la glisse (posé sur le traîneau : y = sol + HAUTEUR_TRAINEAU) */
  depart: V3;
  /** centre de la BASE du bloc une fois calé dans son logement (y = dessus du sol du logement) */
  logement: V3;
  /** image de l'impact (le « toc ») */
  impact: number;
  /** durée de la glisse, en images, avant l'impact (défaut : 18 à deux poussées, 12 à une seule) */
  duree?: number;
  /** durée de la prise des leviers avant la glisse, en images (défaut 7) */
  anticipation?: number;
  /** nombre de poussées : 2 (défaut : « ho… hisse », le bloc marque un arrêt au bord du traîneau) ou 1 (pose rapide) */
  poussees?: 1 | 2;
  /**
   * distance, le long de la glisse, entre le centre du bloc au départ et le bord du traîneau où il perd
   * son appui (défaut 0,5625 = demi-largeur du traîneau : bloc poussé par le CÔTÉ ; par l'arrière : 0,8)
   */
  bord?: number;
  /** inclinaison maximale quand il pique du nez, en degrés (défaut 12) */
  bascule?: number;
  /** écrasement à l'impact (défaut 0,15 = 15 %) */
  ecrasement?: number;
  /** orientation du bloc autour de la verticale, en degrés (défaut 0 : aligné sur la grille) */
  lacet?: number;
  /** côté du bloc (défaut 1) */
  taille?: number;
};

export type PhasePose = 'attente' | 'leviers' | 'glisse' | 'arret' | 'bascule' | 'rebond' | 'repos';

export type PoseBloc = {
  /** centre de la BASE du bloc (monde) */
  position: V3;
  /** rotation en degrés, ordre YXZ, pivot = centre de la base (à passer tel quel à <BlocPierre rotation>) */
  rotation: V3;
  /** échelle (x, y, z), pivot = centre de la base (à passer tel quel à <BlocPierre echelle>) */
  echelle: V3;
  /** hauteur relative du bloc : 1 = repos, 0,85 = écrasé de 15 %, > 1 = étiré */
  hauteur: number;
  /** avancement de la glisse, 0 (sur le traîneau) → 1 (calé) */
  avance: number;
  /** inclinaison du nez vers le bas, en degrés */
  inclinaison: number;
  /** appui au sol, 0 (sur le traîneau) → 1 (posé) : à passer à <BlocPierre contact> */
  contact: number;
  /** recul conseillé du traîneau, en unités, dans le sens opposé à la glisse (il est chassé quand le bloc le quitte) */
  reculTraineau: number;
  /** sursaut conseillé du traîneau, en unités vers le haut (délesté, il tressaute puis retombe) */
  sautTraineau: number;
  /** direction horizontale de la glisse (vecteur unité) */
  direction: V3;
  /** hauteur (y monde) du sol du logement */
  sol: number;
  phase: PhasePose;
};

export type InstantsPose = {
  /** les leviers mordent (son : bois qui craque) */
  leviers: number;
  /** le bloc commence à glisser : première poussée (son : pierre qui racle sur le bois) */
  debutGlisse: number;
  /** fin de la première poussée : le bloc s'arrête au bord du traîneau (= debutGlisse s'il n'y a qu'une poussée) */
  arretAuBord: number;
  /** seconde poussée : le bloc repart pour de bon (= debutGlisse s'il n'y a qu'une poussée) */
  secondePoussee: number;
  /** son centre passe le bord du traîneau : il pique du nez */
  bascule: number;
  /** il claque à plat dans son logement (le « toc », la gerbe de poussière, la secousse de caméra) */
  impact: number;
  /** le rebond est éteint : le bloc ne bouge plus */
  finRebond: number;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lisse = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const DEG = Math.PI / 180;
/** Durée du rebond après l'impact, en images (écrasement tenu 2 images, puis oscillation amortie). */
export const DUREE_REBOND = 19;
/** Demi-largeur du traîneau : un bloc poussé par le côté perd son appui quand son centre passe ce bord. */
const DEMI_TRAINEAU = 0.5625;
/** Parts de la durée de la glisse : première poussée, arrêt au bord (le reste : seconde poussée). */
const PART_1 = 0.4, PART_ARRET = 0.16;

function reglages(o: OptionsPose) {
  const poussees = o.poussees ?? 2;
  const duree = Math.max(4, o.duree ?? (poussees === 2 ? 18 : 12));
  const anticipation = Math.max(0, o.anticipation ?? 7);
  const c = o.taille ?? 1;
  const dx = o.logement[0] - o.depart[0], dz = o.logement[2] - o.depart[2];
  const D = Math.hypot(dx, dz);
  const dir: V3 = D > 1e-6 ? [dx / D, 0, dz / D] : [0, 0, 1];
  const H = Math.max(0, o.depart[1] - o.logement[1]);
  const bord = clamp(o.bord ?? DEMI_TRAINEAU * c, 0.02 * c, Math.max(0.02 * c, D - 0.1 * c));
  // première poussée : le bloc s'arrête juste avant de perdre son appui (son centre arrive au bord du traîneau)
  const s1 = poussees === 2 ? Math.min(bord - 0.035 * c, 0.5 * D) : 0;
  const G = o.impact - duree;
  const A1 = poussees === 2 ? G + PART_1 * duree : G; // fin de la première poussée
  const G2 = poussees === 2 ? G + (PART_1 + PART_ARRET) * duree : G; // seconde poussée
  return { poussees, duree, anticipation, c, D, dir, H, bord, s1, G, A1, G2, T0: G - anticipation };
}
type Reglages = ReturnType<typeof reglages>;

/** Loi de la dernière poussée : départ franc, accélération continue, arrêt net contre le voisin (v de 0 à 1). */
const lancer = (v: number) => 0.22 * v + 0.78 * v * v;
const lancerInv = (e: number) => (-0.22 + Math.sqrt(0.22 * 0.22 + 4 * 0.78 * clamp(e))) / (2 * 0.78);

/** Chemin parcouru le long de la glisse à l'image f (avant l'impact), de 0 à D. */
function chemin(f: number, r: Reglages): number {
  if (f <= r.G) return 0;
  if (r.poussees === 2) {
    if (f < r.A1) {
      // première poussée : arraché d'un coup, vite freiné par le frottement (sortie cubique)
      const x = (f - r.G) / (r.A1 - r.G);
      return r.s1 * (1 - Math.pow(1 - x, 3));
    }
    if (f < r.G2) return r.s1; // arrêt au bord
  }
  const v = clamp((f - r.G2) / (r.G + r.duree - r.G2));
  return r.s1 + (r.D - r.s1) * lancer(v);
}

/** Les instants utiles de la pose (images, dans le même repère que `impact`). */
export function instantsPose(o: OptionsPose): InstantsPose {
  const r = reglages(o);
  const reste = r.D - r.s1;
  const vBord = reste > 1e-6 ? lancerInv((r.bord - r.s1) / reste) : 1;
  return {
    leviers: Math.round(r.T0),
    debutGlisse: Math.round(r.G),
    arretAuBord: Math.round(r.A1),
    secondePoussee: Math.round(r.G2),
    bascule: Math.round(r.G2 + (r.G + r.duree - r.G2) * vBord),
    impact: o.impact,
    finRebond: o.impact + DUREE_REBOND,
  };
}

/** Transformation du bloc à l'image f (f peut être fractionnaire). */
export function poseBloc(f: number, o: OptionsPose): PoseBloc {
  const r = reglages(o);
  const { anticipation, c, D, dir, H, bord, G, A1, G2, T0 } = r;
  const I = o.impact;
  const A = o.ecrasement ?? 0.15;
  const thetaMax = (o.bascule ?? 12) * DEG;
  const t = f - I; // images depuis l'impact

  // ——— avancement le long de la glisse ———
  let s = chemin(f, r);
  // prise des leviers : le bloc recule d'un rien (les leviers se calent dessous), puis part
  let prise = 0;
  if (f >= T0 && f < G && anticipation > 0) {
    const x = clamp((f - T0) / anticipation);
    prise = 1 - Math.pow(1 - x, 3) + 0.25 * Math.sin(Math.PI * x) * (1 - x);
  } else if (f >= G && t < 0) prise = 1;
  if (f < G) s -= 0.03 * c * prise;
  else if (f < G + 3) s -= 0.03 * c * (1 - lisse((f - G) / 3));
  // après l'arrêt net : minuscule recul amorti contre le voisin du fond
  if (t > 0) s = D - 0.018 * c * Math.exp(-0.4 * t) * Math.sin(1.0 * t);
  const q = D - bord > 1e-6 ? clamp((s - bord) / (D - bord)) : 1; // 0 = centre au bord du traîneau, 1 = calé

  // ——— inclinaison (nez vers le bas, positive) ———
  let theta = 0;
  if (t < 0) {
    // leviers : l'arrière se soulève d'un rien (dépassement élastique) et tremble sous l'effort
    let levier = prise * (3.2 + 0.45 * Math.sin(f * 2.3));
    if (r.poussees === 2 && f >= A1) {
      // arrêt au bord : en porte-à-faux, le bloc salue du nez puis revient (il hésite) ; les leviers reprennent appui
      const x = clamp((f - A1) / Math.max(1, G2 - A1));
      levier += f < G2 ? 2.6 * Math.sin(Math.PI * Math.min(1, x * 1.15)) : 1.2 * lisse((f - G2) / 2);
    }
    // bascule : monte quand le centre passe le bord…
    const pique = thetaMax * lisse(q / 0.4);
    // … et se referme contre le voisin du fond (l'arête haute du nez ne le traverse jamais)
    const mur = Math.asin(clamp(((D - s) / c) * 0.96));
    theta = Math.min(levier * DEG * (1 - lisse(q / 0.4)) + pique, mur);
  } else {
    // après l'impact : léger balancement amorti
    theta = -1.4 * DEG * Math.exp(-0.26 * t) * Math.sin(0.8 * t);
  }

  // ——— hauteur de la base (au-dessus du logement) ———
  let y: number;
  if (t < 0) {
    // appui : l'arête avant sur le plateau, puis le bord du traîneau sous le ventre du bloc
    const p = clamp(bord - s, -0.5 * c, 0.5 * c);
    const appui = H + p * Math.tan(theta);
    // l'arrière quitte le bord et tombe (chute accélérée, finie pile à l'impact)
    const chute = Math.pow(clamp((q - 0.12) / 0.88), 1.8);
    y = Math.max(0.5 * c * Math.sin(Math.abs(theta)), appui * (1 - chute));
  } else {
    y = 0.5 * c * Math.sin(Math.abs(theta));
  }

  // ——— écrasement / étirement ———
  const avantImpact = (q2: number) => 1 + 0.05 * lisse((q2 - 0.45) / 0.55); // il s'étire un rien en tombant
  const T_TENU = 2; // l'écrasement maximal tient de I + 1 à I + 2 (lisible à 30 images par seconde)
  let h: number;
  if (t <= -1) h = avantImpact(q);
  else if (t < 0) h = avantImpact(q) + (1 - 0.55 * A - avantImpact(q)) * (t + 1);
  else if (t < 1) h = 1 - 0.55 * A - 0.45 * A * t; // contact à I, écrasement maximal à I + 1
  else if (t < T_TENU) h = 1 - A;
  else if (t < DUREE_REBOND) h = 1 - A * Math.exp(-0.2 * (t - T_TENU)) * Math.cos(((2 * Math.PI) / 9) * (t - T_TENU)) * (1 - lisse((t - DUREE_REBOND + 3) / 3));
  else h = 1;
  const large = 1 / Math.sqrt(Math.max(0.05, h));
  // à l'étirement, la base décolle d'un rien (le rebond se lit)
  if (t > 0) y += Math.max(0, h - 1) * 0.6 * c;

  // ——— rotation : bascule autour de l'axe horizontal perpendiculaire à la glisse, puis lacet du bloc ———
  const axe = new THREE.Vector3(dir[2], 0, -dir[0]);
  const qr = new THREE.Quaternion().setFromAxisAngle(axe, theta).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (o.lacet ?? 0) * DEG));
  const e = new THREE.Euler().setFromQuaternion(qr, 'YXZ');

  let phase: PhasePose = 'repos';
  if (f < T0) phase = 'attente';
  else if (f < G) phase = 'leviers';
  else if (t < 0) phase = s >= bord ? 'bascule' : r.poussees === 2 && f >= A1 && f < G2 ? 'arret' : 'glisse';
  else if (t < DUREE_REBOND) phase = 'rebond';

  // le traîneau, délesté, est chassé dans le sens opposé : un rien à la première poussée, franchement à la bascule
  const recul1 = r.poussees === 2 ? 0.03 * lisse((f - G) / Math.max(1, A1 - G)) : 0;
  const recul2 = t < 0 ? 0.13 * lisse((q - 0.1) / 0.9) : 0.13 + 0.03 * Math.exp(-0.3 * t) * Math.sin(0.9 * t);

  return {
    position: [o.depart[0] + dir[0] * s, o.logement[1] + y, o.depart[2] + dir[2] * s],
    rotation: [e.x / DEG, e.y / DEG, e.z / DEG],
    echelle: [large, h, large],
    hauteur: h,
    avance: D > 0 ? clamp(s / D) : 1,
    inclinaison: theta / DEG,
    contact: t >= 0 ? 1 : 0.3 + 0.7 * Math.pow(q, 3),
    reculTraineau: (f < G ? 0 : recul1 + recul2) * c,
    sautTraineau: t < -2 ? 0 : t < 0 ? 0.02 * c * (t + 2) : 0.045 * c * Math.exp(-0.3 * t) * Math.abs(Math.cos(0.75 * t)),
    direction: dir,
    sol: o.logement[1],
    phase,
  };
}
