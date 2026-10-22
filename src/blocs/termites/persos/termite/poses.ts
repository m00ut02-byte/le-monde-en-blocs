import { random } from 'remotion';
import { noise } from '../../../../anim/motion';
import type { V3 } from '../../../kit/camera';
import type { Cube } from '../../../pyramide/objets/pave';
import { TERRE } from './textures';
import type { BoucheT, FormeOeilT } from './textures';

// Poses du termite ouvrier (vidéo 12, échelle MACRO : 1 unité = 1 cm). Fonctions PURES de l'image locale f.
// Repère : le termite regarde +Z, +X = son flanc GAUCHE, pivot = le sol sous le milieu du corps.

export type ActionTermite = 'repos' | 'marche' | 'creuse' | 'porte' | 'depose' | 'tireFeuille' | 'fier' | 'regardeCamera';
export const ACTIONS_TERMITE: ActionTermite[] = ['repos', 'marche', 'creuse', 'porte', 'depose', 'tireFeuille', 'fier', 'regardeCamera'];

export type OptionsTermite = {
  /** vitesse d'avance (unités par image) de 'marche' (défaut 0,04), 'porte' (0,028), 'tireFeuille' (recul, 0,022) */
  vitesse?: number;
  /** 'regardeCamera' : cap de la caméra vu du termite (degrés, > 0 vers son +X) ; voir capVersTermite */
  cap?: number;
  /** distance déjà parcourue imposée (cycle de pattes) : sert à FileTermites, qui déplace le termite lui-même */
  distance?: number;
  /** effets (grains, poussière) ; false pour les couper */
  effets?: boolean;
};

/** Géométrie (unités = cm). Longueur totale ≈ 1,2 (mandibules comprises). */
export const GT = {
  /** hauteur de l'axe du corps */
  y: 0.21,
  /** cou (charnière de la tête) */
  cou: [0, 0.23, 0.17] as V3,
  /** tête : largeur, hauteur, profondeur ; centre par rapport au cou */
  tete: [0.38, 0.33, 0.34] as V3,
  teteC: [0, 0.03, 0.17] as V3,
  /** entre les pointes des mandibules (repère du cou) : centre de la boulette portée */
  prise: [0, -0.11, 0.44] as V3,
  /** rayon de la boulette */
  boulette: 0.075,
  /** attaches des pattes (z) et hauteur */
  pattesZ: [0.11, 0.02, -0.07],
  pattesY: 0.17,
  /** foulée (distance parcourue par cycle de pattes) */
  foulee: 0.26,
};
export const VITESSE_TERMITE = { marche: 0.04, porte: 0.028, tireFeuille: 0.022 };
/** creuse : période d'un coup de mandibules (images) et image du coup dans la période. */
export const CREUSE = { periode: 16, coup: 8 };
/** depose : approche (0 → arrivee), tête basse, lâcher, deux tassements, fin (regard satisfait). */
export const DEPOSE = { arrivee: 12, baisse: 18, lache: 21, tasse: [30, 40] as const, content: 50 };
/** fier : appel (accroupi), dressé, yeux rouverts. */
export const FIER = { appel: 6, dresse: 14, rouvre: 34 };
/** tireFeuille : période d'un à-coup de traction (images). */
export const TIRE = { periode: 18 };

export type PattePose = { lift: number; swing: number; pli: number };
export type PoseTermite = {
  pos: V3;
  /** tangage du corps (degrés, > 0 = nez vers le bas), roulis, lacet */
  pitch: number;
  roll: number;
  lacet: number;
  /** écrasement / étirement (1 neutre) */
  s: number;
  tete: V3;
  /** ouverture des mandibules 0…1 */
  mand: number;
  /** antennes : rotation de base [tangage, lacet] par côté (+X d'abord), amplitude et phase de l'ondulation */
  ant: [[number, number], [number, number]];
  antOnde: number;
  antVit: number;
  /** pattes [G1, G2, G3, D1, D2, D3] (G = +X) */
  pattes: PattePose[];
  /** pronotum bombé (1 normal), respiration de l'abdomen, relevé de l'abdomen (degrés) */
  thorax: number;
  abdo: number;
  abdoLeve: number;
  yeux: { forme: FormeOeilT; ouv: number; gx: number; gy: number };
  /** sourcils (gauche +X, droite) : hauteur et rotation (degrés, > 0 = relève le bout intérieur) */
  sourcils: [{ y: number; r: number }, { y: number; r: number }];
  bouche: BoucheT;
  joues: boolean;
  /** boulette dans les mandibules */
  boulette: boolean;
  /** boulette posée au sol (repère de l'action) et son tassement 0…1 */
  depot: V3 | null;
  depotEcrase: number;
  /** particules (repère de l'action, déplacement compris) */
  grains: Cube[];
  nuage: Cube[];
};

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const sm = (a: number, b: number, f: number) => lisse((f - a) / (b - a));
const r01 = (s: string, i: number, k = 0) => random(`${s}:${i}:${k}`);
/** Ressort amorti : 0 → 1 avec dépassement (rebond de pose). */
const ressort = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-5 * t) * Math.cos(9 * t));
const fract = (v: number) => v - Math.floor(v);

/** Déplacement le long de +Z (unités). */
export function deplacementTermite(action: ActionTermite, f: number, o: OptionsTermite = {}): number {
  if (o.distance !== undefined || f <= 0) return 0;
  switch (action) {
    case 'marche':
      return (o.vitesse ?? VITESSE_TERMITE.marche) * f;
    case 'porte':
      return (o.vitesse ?? VITESSE_TERMITE.porte) * f;
    case 'depose': {
      // approche qui ralentit jusqu'à l'arrêt
      const A = DEPOSE.arrivee, v = 0.03;
      const t = Math.min(f, A);
      return v * (t - (t * t) / (2 * A));
    }
    case 'tireFeuille': {
      // recule par à-coups (toujours vers l'arrière, jamais en avant)
      const v = o.vitesse ?? VITESSE_TERMITE.tireFeuille;
      const w = (2 * Math.PI) / TIRE.periode;
      return -(v * f - ((0.8 * v) / w) * Math.sin(w * f));
    }
    default:
      return 0;
  }
}

function nouvelle(): PoseTermite {
  return {
    pos: [0, 0, 0],
    pitch: 0,
    roll: 0,
    lacet: 0,
    s: 1,
    tete: [0, 0, 0],
    mand: 0.25,
    ant: [
      [-40, 28],
      [-40, -28],
    ],
    antOnde: 10,
    antVit: 0.18,
    pattes: Array.from({ length: 6 }, () => ({ lift: 0, swing: 0, pli: 0 })),
    thorax: 1,
    abdo: 1,
    abdoLeve: 0,
    yeux: { forme: 'rond', ouv: 3, gx: 0, gy: 0 },
    sourcils: [
      { y: 0, r: 0 },
      { y: 0, r: 0 },
    ],
    bouche: 'neutre',
    joues: false,
    boulette: false,
    depot: null,
    depotEcrase: 0,
    grains: [],
    nuage: [],
  };
}

/** Vie permanente : clignements, regards, respiration, petits mouvements de tête. */
function vie(p: PoseTermite, f: number, seed: string, regard = true) {
  // clignement : une fois toutes les 40 à 90 images, 4 images
  const P = 60;
  const k = Math.floor(f / P);
  for (let j = Math.max(0, k - 1); j <= k; j++) {
    const t0 = j * P + Math.floor(r01(seed + 'cl', j) * 40);
    const a = f - t0;
    if (a >= 0 && a < 5) p.yeux.ouv = Math.min(p.yeux.ouv, [1, 0, 0, 1, 2][a]);
  }
  if (regard) {
    const S = 34;
    const n = Math.floor((f + r01(seed, 0, 3) * S) / S);
    p.yeux.gx = Math.round((r01(seed + 'gx', n) - 0.5) * 2.4);
    p.yeux.gy = r01(seed + 'gy', n) > 0.75 ? 1 : 0;
  }
  p.abdo = 1 + 0.025 * Math.sin((2 * Math.PI * f) / 54 + r01(seed, 0, 4) * 6);
  p.tete = [2 * noise(seed + 'tx', f / 40), 6 * noise(seed + 'ty', f / 46), 3 * noise(seed + 'tz', f / 52)];
}

/** Cycle de pattes en trépied, piloté par la distance parcourue d (unités ; d qui diminue = marche arrière). */
function pattesMarche(p: PoseTermite, d: number, amp = 22, levee = 26) {
  const phi = d / GT.foulee;
  // trépied : G1, D2, G3 ensemble ; D1, G2, D3 en opposition
  const dec = [0, 0.5, 0, 0.5, 0, 0.5];
  for (let i = 0; i < 6; i++) {
    const u = fract(phi + dec[i] + (i === 1 || i === 4 ? 0.02 : 0));
    let fw: number, lift: number;
    if (u < 0.5) {
      // appui : le pied recule sous le corps
      fw = 1 - 4 * u;
      lift = 0;
    } else {
      // retour en l'air
      const v = (u - 0.5) * 2;
      fw = -1 + 2 * lisse(v);
      lift = Math.sin(Math.PI * v);
    }
    p.pattes[i] = { swing: amp * fw, lift: levee * lift, pli: 8 * lift };
  }
  // rebond du corps à chaque pas, roulis, écrasement (suivi décalé de la tête)
  const pas = Math.abs(Math.sin(2 * Math.PI * phi));
  p.pos[1] += 0.012 * pas;
  p.roll += 2.2 * Math.sin(2 * Math.PI * phi);
  p.s *= 1 + 0.05 * Math.sin(4 * Math.PI * phi - 0.6);
  p.tete = [p.tete[0] + 3 * Math.sin(4 * Math.PI * phi - 1.1), p.tete[1] + 4 * Math.sin(2 * Math.PI * phi - 0.7), p.tete[2]];
  p.abdoLeve += 2 * Math.sin(4 * Math.PI * phi - 1.6);
}

/** Petits cubes de terre lancés (balistique) à partir de l'image t0. o = origine, dir = cap moyen (degrés, 0 = +Z). */
function giclee(f: number, t0: number, seed: string, o: V3, n: number, dir: number, etal: number, vh: number, vie = 18): Cube[] {
  const a = f - t0;
  if (a < 0 || a > vie) return [];
  const out: Cube[] = [];
  const t = a / 30;
  for (let i = 0; i < n; i++) {
    const R = (k: number) => r01(seed, i, k);
    const ang = ((dir + (R(1) - 0.5) * etal) * Math.PI) / 180;
    const v = vh * (0.6 + 0.6 * R(2));
    const vy = 0.9 + 1.1 * R(3);
    let y = o[1] + vy * t - 0.5 * 9 * t * t;
    let x = o[0] + Math.sin(ang) * v * t, z = o[2] + Math.cos(ang) * v * t;
    if (y < 0.03) {
      // posé au sol : il ne bouge plus (temps d'arrivée)
      const tSol = (vy + Math.sqrt(vy * vy + 2 * 9 * (o[1] - 0.03))) / 9;
      x = o[0] + Math.sin(ang) * v * tSol;
      z = o[2] + Math.cos(ang) * v * tSol;
      y = 0.03;
    }
    const fond = a > vie - 5 ? (vie - a) / 5 : 1;
    const tl = (0.035 + 0.035 * R(4)) * fond;
    out.push({ p: [x, y, z], t: tl, r: [a * 25 * R(5), a * 30, 0], couleur: TERRE[Math.floor(R(6) * TERRE.length)] });
  }
  return out;
}
/** Petit nuage de poussière qui s'étale et s'efface. */
function bouffee(f: number, t0: number, seed: string, o: V3, n = 6, vie = 20): Cube[] {
  const a = f - t0;
  if (a < 0 || a > vie) return [];
  const u = a / vie;
  const out: Cube[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + r01(seed, i) * 0.8;
    const r = 0.06 + 0.22 * Math.sqrt(u) * (0.7 + 0.5 * r01(seed, i, 1));
    out.push({ p: [o[0] + Math.cos(ang) * r, o[1] + 0.03 + 0.08 * u * r01(seed, i, 2), o[2] + Math.sin(ang) * r], t: (0.05 + 0.07 * u) * (1 - u * u), couleur: ['#e6c49a', '#d9b48a', '#f0d4ae'][i % 3] });
  }
  return out;
}

// ═══════════════ ACTIONS ═══════════════
function poseRepos(f: number, seed: string): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed);
  // poids qui passe d'une patte à l'autre, une patte qui se repose de temps en temps
  const w = noise(seed + 'w', f / 50);
  p.roll = 2.5 * w;
  p.pos = [0.01 * w, 0, 0];
  const k = Math.floor(f / 70);
  const leve = Math.floor(r01(seed + 'pl', k) * 6);
  const u = (f % 70) / 70;
  const e = u > 0.3 && u < 0.5 ? Math.sin(((u - 0.3) / 0.2) * Math.PI) : 0;
  p.pattes[leve] = { lift: 22 * e, swing: 6 * e, pli: 10 * e };
  p.sourcils = [
    { y: 0, r: 2 * noise(seed + 's', f / 60) },
    { y: 0, r: 2 * noise(seed + 's', f / 60) },
  ];
  p.mand = 0.25 + 0.1 * Math.max(0, noise(seed + 'm', f / 20));
  return p;
}

function poseMarche(f: number, seed: string, o: OptionsTermite, porte: boolean): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed);
  const v = o.vitesse ?? (porte ? VITESSE_TERMITE.porte : VITESSE_TERMITE.marche);
  const d = o.distance ?? v * f;
  pattesMarche(p, d, porte ? 18 : 22, porte ? 22 : 26);
  if (porte) {
    // chargé : tête un peu basse, mandibules serrées sur la boulette, air appliqué (pas malheureux)
    p.tete = [p.tete[0] + 10, p.tete[1] * 0.6, p.tete[2]];
    p.pitch = 2;
    p.mand = 0.42;
    p.boulette = true;
    p.yeux.forme = 'plisse';
    p.yeux.gy = 0;
    p.bouche = r01(seed + 'b', Math.floor(f / 40)) > 0.5 ? 'serre' : 'souffle';
    p.sourcils = [
      { y: -0.01, r: -8 },
      { y: -0.01, r: -8 },
    ];
    p.pos[1] -= 0.008;
    p.antOnde = 7;
  } else {
    p.bouche = 'sourire';
    p.antOnde = 14;
    p.antVit = 0.24;
    p.mand = 0.25 + 0.12 * Math.sin(f / 5);
  }
  return p;
}

function poseCreuse(f: number, seed: string, o: OptionsTermite): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed, false);
  const P = CREUSE.periode, C = CREUSE.coup;
  const k = Math.floor(f / P);
  const u = f - k * P;
  // anticipation (tête qui se relève), coup (plonge), arrache (recule et se relève avec la terre)
  const leve = u < C - 3 ? sm(0, C - 3, u) : 1 - sm(C - 3, C, u);
  const coup = u >= C - 3 && u < C + 4 ? Math.sin(((u - (C - 3)) / 7) * Math.PI) : 0;
  p.tete = [lerp(18, 6, leve) + 22 * coup, 4 * Math.sin(k * 1.7), 3 * Math.sin(k * 2.3)];
  p.pitch = 8 + 6 * coup - 4 * leve;
  p.pos = [0, -0.015 * coup, 0.03 * coup - 0.02 * leve];
  p.s = 1 - 0.12 * coup + 0.07 * leve;
  p.mand = u < C ? lerp(0.35, 1, leve) : 0.15 + 0.2 * sm(C, P, u);
  p.abdoLeve = 4 * leve - 3 * coup;
  // pattes plantées, celles de devant poussent
  p.pattes = p.pattes.map((q, i) => ({ lift: 0, swing: (i === 0 || i === 3 ? 8 : -6) * coup, pli: (i === 0 || i === 3 ? 10 : 4) * coup }));
  p.yeux = { forme: coup > 0.3 ? 'plisse' : 'rond', ouv: coup > 0.3 ? 2 : 3, gx: 0, gy: -1 };
  p.sourcils = [
    { y: -0.012, r: -12 },
    { y: -0.012, r: -12 },
  ];
  p.bouche = coup > 0.3 ? 'serre' : 'souffle';
  p.antOnde = 6;
  p.ant = [
    [-30, 34],
    [-30, -34],
  ];
  if (o.effets !== false) {
    const bout: V3 = [0, 0.05, 0.62];
    for (let j = Math.max(0, k - 1); j <= k; j++) {
      const t0 = j * P + C;
      p.grains.push(...giclee(f, t0, `${seed}g${j}`, bout, 5, j % 2 ? 140 : -140, 70, 0.9));
      p.nuage.push(...bouffee(f, t0, `${seed}n${j}`, [0, 0, 0.6], 4, 16));
    }
  }
  return p;
}

function poseDepose(f: number, seed: string, o: OptionsTermite): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed, false);
  const D = DEPOSE;
  if (f < D.arrivee) {
    // fin de marche chargée qui ralentit
    const d = deplacementTermite('depose', f, o);
    pattesMarche(p, d, 18 * (1 - f / D.arrivee) + 6, 22);
  }
  const baisse = sm(D.arrivee - 2, D.baisse, f) * (1 - sm(D.lache + 1, D.lache + 6, f));
  const pat = (t: number) => (f >= t - 4 && f < t + 4 ? Math.sin(((f - (t - 4)) / 8) * Math.PI) : 0);
  const tasse = Math.max(pat(D.tasse[0]), pat(D.tasse[1]));
  const content = sm(D.content - 4, D.content + 4, f);
  p.tete = [p.tete[0] + 32 * baisse + 26 * tasse - 12 * content, p.tete[1] * (1 - baisse), p.tete[2]];
  p.pitch = 10 * baisse + 6 * tasse - 3 * content;
  // petit bond de joie à « content » : écrasé avant, étiré en l'air, rebond amorti
  const bj = f - D.content;
  const saut = bj > 0 && bj < 10 ? Math.sin((bj / 10) * Math.PI) : 0;
  p.s = 1 - 0.1 * tasse - 0.12 * (bj > -4 && bj <= 0 ? (bj + 4) / 4 : 0) + 0.1 * saut - (bj >= 10 && bj < 16 ? 0.08 * Math.sin(((bj - 10) / 6) * Math.PI) : 0);
  p.pos[1] += 0.06 * saut;
  p.boulette = f < D.lache;
  p.mand = f < D.lache ? 0.42 : f < D.lache + 4 ? 0.9 : 0.3 + 0.2 * tasse;
  // la boulette posée devant lui, au sol (elle est dessinée par le Termite)
  const dep = deplacementTermite('depose', D.arrivee, o);
  if (f >= D.lache) {
    p.depot = [0, GT.boulette * 0.9, dep + 0.55];
    p.depotEcrase = Math.max(sm(D.tasse[0] - 1, D.tasse[0] + 1, f) * 0.5, sm(D.tasse[1] - 1, D.tasse[1] + 1, f)) * 0.35 - 0.12 * tasse;
  }
  if (f < D.content) {
    p.yeux = { forme: tasse > 0.2 ? 'plisse' : 'rond', ouv: 3, gx: 0, gy: -1 };
    p.sourcils = [
      { y: -0.01, r: -6 },
      { y: -0.01, r: -6 },
    ];
    p.bouche = 'serre';
  } else {
    p.yeux = { forme: f < D.content + 18 ? 'heureux' : 'rond', ouv: 3, gx: 0, gy: 1 };
    p.sourcils = [
      { y: 0.015, r: 8 },
      { y: 0.015, r: 8 },
    ];
    p.bouche = 'grand';
    p.joues = true;
    p.antOnde = 18;
    p.antVit = 0.3;
    vie(p, f, seed + 'v', f > D.content + 24);
  }
  if (o.effets !== false) {
    const lieu: V3 = [0, 0, dep + 0.55];
    p.nuage.push(...bouffee(f, D.lache, seed + 'l', lieu, 6), ...bouffee(f, D.tasse[0], seed + 't0', lieu, 5), ...bouffee(f, D.tasse[1], seed + 't1', lieu, 7));
    p.grains.push(...giclee(f, D.tasse[1], seed + 'gt', [0, 0.06, dep + 0.55], 4, 0, 360, 0.5, 14));
  }
  return p;
}

function poseTire(f: number, seed: string, o: OptionsTermite): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed, false);
  const d = o.distance ?? deplacementTermite('tireFeuille', f, o);
  pattesMarche(p, d, 20, 20);
  const w = (2 * Math.PI) / TIRE.periode;
  const effort = 0.5 + 0.5 * Math.cos(w * f); // max quand il recule le plus vite
  p.pitch = -6 - 5 * effort; // se cabre en arrière
  p.pos = [p.pos[0], p.pos[1] - 0.01 * effort, -0.03 * effort];
  p.s = 1 - 0.07 * effort;
  p.tete = [14 + 6 * effort, p.tete[1] * 0.5, 4 * Math.sin(w * f * 0.5)];
  p.mand = 0.35;
  p.abdoLeve = -6 * effort;
  p.yeux = { forme: effort > 0.6 ? 'plisse' : 'rond', ouv: 3, gx: 0, gy: 0 };
  p.sourcils = [
    { y: -0.012, r: -14 },
    { y: -0.012, r: -14 },
  ];
  p.bouche = effort > 0.5 ? 'serre' : 'souffle';
  p.antOnde = 12;
  p.ant = [
    [-25, 40],
    [-25, -40],
  ];
  if (o.effets !== false) {
    // petits grains arrachés par les pattes arrière à chaque à-coup
    const k = Math.floor((f * w) / (2 * Math.PI));
    for (let j = Math.max(0, k - 1); j <= k; j++) p.grains.push(...giclee(f, j * TIRE.periode + 2, `${seed}t${j}`, [0, 0.03, d - 0.2], 3, 180, 90, 0.4, 14));
  }
  return p;
}

function poseFier(f: number, seed: string): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed, false);
  const F = FIER;
  const appel = sm(0, F.appel, f) * (1 - sm(F.appel, F.appel + 3, f));
  const r = ressort((f - F.appel) / 14);
  p.s = 1 - 0.14 * appel + 0.08 * Math.max(0, r - 1) + 0.03 * Math.sin(f / 9) * sm(F.dresse, F.dresse + 10, f);
  p.pitch = 4 * appel - 24 * r;
  p.pos = [0, -0.02 * appel + 0.03 * r, -0.08 * r];
  p.thorax = 1 + 0.16 * r + 0.02 * Math.sin(f / 7);
  p.abdoLeve = -6 * r;
  p.tete = [lerp(0, -14, r) + 2 * Math.sin(f / 13), 5 * noise(seed + 'f', f / 40), 0];
  // pattes avant levées, poings sur les hanches ; les autres bien plantées (compensent le cabré)
  p.pattes = p.pattes.map((q, i) => (i === 0 || i === 3 ? { lift: 55 * r, swing: 25 * r, pli: 40 * r } : i === 1 || i === 4 ? { lift: -10 * r, swing: 0, pli: -8 * r } : { lift: -20 * r, swing: -8 * r, pli: -16 * r }));
  p.ant = [
    [lerp(-40, -82, r), lerp(28, 18, r)],
    [lerp(-40, -82, r), lerp(-28, -18, r)],
  ];
  p.antOnde = 6;
  p.antVit = 0.14;
  const ouvre = f >= F.rouvre;
  p.yeux = { forme: f < F.dresse ? 'plisse' : ouvre ? 'rond' : 'heureux', ouv: 3, gx: 0, gy: ouvre ? 1 : 0 };
  if (ouvre) vie(p, f, seed + 'y', false);
  p.sourcils = [
    { y: 0.02 * r, r: 10 * r },
    { y: 0.02 * r, r: 10 * r },
  ];
  p.bouche = f < F.appel ? 'serre' : 'grand';
  p.joues = f >= F.dresse;
  p.mand = 0.15;
  return p;
}

function poseCamera(f: number, seed: string, o: OptionsTermite): PoseTermite {
  const p = nouvelle();
  vie(p, f, seed, false);
  const cap = clamp(o.cap ?? 0, -120, 120);
  const r = ressort(f / 12);
  p.lacet = cap * 0.35 * sm(0, 14, f);
  const tete = clamp(cap * 0.65, -55, 55) * r;
  p.tete = [-6 * r + 2 * Math.sin(f / 11), tete, 6 * Math.sin(f / 17) * sm(14, 24, f)];
  // petits pas sur place pendant qu'il pivote
  if (f < 16) pattesMarche(p, (Math.abs(cap) / 90) * 0.3 * sm(0, 16, f), 10, 18);
  p.yeux = { forme: f < 6 ? 'grand' : 'rond', ouv: 3, gx: 0, gy: 0 };
  // clignement lent volontaire
  if (f >= 16 && f < 22) p.yeux.ouv = [2, 1, 0, 0, 1, 2][f - 16];
  p.sourcils = [
    { y: f < 6 ? 0.025 : 0.01, r: 6 },
    { y: f < 6 ? 0.025 : 0.01, r: 6 },
  ];
  p.bouche = f < 6 ? 'O' : 'sourire';
  p.joues = f > 20;
  // une antenne fait coucou
  const coucou = sm(24, 30, f) * (1 - sm(54, 62, f));
  p.ant = [
    [-40 - 40 * coucou + 18 * coucou * Math.sin(f / 2.2), 28 + 10 * coucou],
    [-40, -28],
  ];
  p.antOnde = 9;
  return p;
}

const POSES: Record<ActionTermite, (f: number, seed: string, o: OptionsTermite) => PoseTermite> = {
  repos: (f, s) => poseRepos(f, s),
  marche: (f, s, o) => poseMarche(f, s, o, false),
  porte: (f, s, o) => poseMarche(f, s, o, true),
  creuse: poseCreuse,
  depose: poseDepose,
  tireFeuille: poseTire,
  fier: (f, s) => poseFier(f, s),
  regardeCamera: poseCamera,
};

export function poseTermite(action: ActionTermite, f: number, seed: string, o: OptionsTermite = {}): PoseTermite {
  return POSES[action](Math.max(0, f), seed, o);
}

// ——— Enchaînement ———
export type EtapeTermite = [number, ActionTermite, OptionsTermite?];
/** Mélange deux poses (nombres et tableaux interpolés, le reste pris dans b au-delà de la moitié). */
function mixPose(a: PoseTermite, b: PoseTermite, t: number): PoseTermite {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const m = (x: unknown, y: unknown): unknown => {
    if (typeof x === 'number' && typeof y === 'number') return lerp(x, y, t);
    if (Array.isArray(x) && Array.isArray(y) && x.length === y.length && (x.length === 0 || typeof x[0] !== 'object' || Array.isArray(x[0]) || 'lift' in (x[0] as object) || 'y' in (x[0] as object))) return x.map((v, i) => m(v, y[i]));
    if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(y as object)) out[k] = m((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k]);
      return out;
    }
    return t < 0.5 ? x : y;
  };
  const r = m(a, b) as PoseTermite;
  r.grains = [...a.grains, ...b.grains];
  r.nuage = [...a.nuage, ...b.nuage];
  r.yeux.ouv = Math.round(r.yeux.ouv);
  r.yeux.gx = Math.round(r.yeux.gx);
  r.yeux.gy = Math.round(r.yeux.gy);
  r.depot = b.depot ?? a.depot;
  return r;
}
const FONDU = 6;
/** Pose et déplacement d'un enchaînement (déplacements cumulés, fondu de 6 images entre deux actions). */
export function suiteTermite(suite: EtapeTermite[], f: number, seed: string, o: OptionsTermite = {}): { pose: PoseTermite; avance: number; base: number } {
  let i = 0;
  while (i + 1 < suite.length && f >= suite[i + 1][0]) i++;
  let avance = 0;
  for (let j = 0; j < i; j++) avance += deplacementTermite(suite[j][1], suite[j + 1][0] - suite[j][0], { ...o, ...suite[j][2] });
  const [t0, act, oe] = suite[i];
  const oi = { ...o, ...oe };
  const base = avance;
  avance += deplacementTermite(act, f - t0, oi);
  let pose = poseTermite(act, f - t0, seed, oi);
  if (i > 0 && f - t0 < FONDU) {
    const [tp, ap, op] = suite[i - 1];
    const prev = poseTermite(ap, f - tp, seed, { ...o, ...op });
    pose = mixPose(prev, pose, lisse((f - t0) / FONDU));
  }
  return { pose, avance, base };
}
