import React from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { Cube, Cubes } from './pave';

// Petits cubes DÉTERMINISTES : poussière (gerbe à un impact, traînée sous un patin qui racle),
// éclats de calcaire (à chaque coup d'outil), gouttes d'eau (cubes bleus qui tombent).
// Tout est une fonction pure de l'image `f` : aucun hasard non reproductible (bruit de kit/noise),
// aucune transparence (les cubes gonflent puis rétrécissent : pas de tri, style blocs).
// Les fonctions cubes…() renvoient la liste des cubes (utile pour un calque 2D ou un test) ; les
// composants <Poussiere>, <Eclats>, <Gouttes> les affichent dans un <Stage>.

/** Origine fixe, ou fonction de l'image (objet qui bouge : patin, outil, main). */
export type Origine = V3 | ((image: number) => V3);

export type PropsEffet = {
  /** image courante (même repère que `depart`) */
  f: number;
  /** point d'émission, en unités monde */
  origine: Origine;
  /** image de départ ; un tableau = une salve par image listée (ex. chaque coup d'outil) */
  depart: number | number[];
  /** nombre de cubes par salve */
  quantite?: number;
  /** direction moyenne d'envol (sera normalisée) */
  direction?: V3;
  /** couleur, ou palette dans laquelle chaque cube pioche */
  couleur?: string | string[];
  /** variante déterministe (changer de graine = autre tirage) */
  graine?: number;
  /** multiplicateur de taille des cubes (défaut 1) */
  taille?: number;
  /** multiplicateur de vitesse (défaut 1) */
  force?: number;
  /** hauteur (y monde) du sol : les cubes ne passent pas dessous (éclats : ils y rebondissent ; gouttes : elles s'y écrasent) */
  sol?: number;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const FPS = 30;
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const lesDeparts = (d: number | number[]) => (Array.isArray(d) ? d : [d]);
const origineA = (o: Origine, image: number): V3 => (typeof o === 'function' ? o(image) : o);
const palette = (c: string | string[] | undefined, defaut: string[]) => (c === undefined ? defaut : Array.isArray(c) ? c : [c]);
/** Tirage stable dans [0, 1) pour le cube i de la salve j (k = numéro du tirage). */
const tirage = (graine: number, j: number, i: number, k: number) => hash2(i * 31 + k * 7 + 1, j * 57 + graine * 13 + k, 4000 + k);
/** Direction tirée dans un cône de demi-angle `ouverture` (degrés) autour de d. */
function dansLeCone(d: V3, ouverture: number, r1: number, r2: number): V3 {
  const a: V3 = Math.abs(d[1]) < 0.95 ? norm([d[2], 0, -d[0]]) : [1, 0, 0];
  const b: V3 = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
  const al = (ouverture * Math.PI) / 180 * Math.sqrt(r1), ph = 2 * Math.PI * r2;
  const ca = Math.cos(al), sa = Math.sin(al);
  return [ca * d[0] + sa * (Math.cos(ph) * a[0] + Math.sin(ph) * b[0]), ca * d[1] + sa * (Math.cos(ph) * a[1] + Math.sin(ph) * b[1]), ca * d[2] + sa * (Math.cos(ph) * a[2] + Math.sin(ph) * b[2])];
}

// ————————————————————————————— POUSSIÈRE —————————————————————————————
// poussière de calcaire : plus pâle que la pierre (elle doit se lire devant un mur beige), avec quelques grains couleur pierre
export const COULEURS_POUSSIERE = ['#dccfb4', '#d3c5a8', '#e4d9c1', '#c9b996', '#c2b08a', '#eae1cd'];

export type PropsPoussiere = PropsEffet & {
  /** 'gerbe' : tout part d'un coup à `depart` (impact) ; 'trainee' : émission continue pendant `duree` (patin qui racle) */
  mode?: 'gerbe' | 'trainee';
  /** traînée : durée d'émission en images (défaut 30) ; `quantite` cubes sont répartis sur cette durée */
  duree?: number;
  /** demi-dimensions (x, y, z) de la zone d'émission autour de l'origine (défaut : un point) */
  etendue?: V3;
  /** demi-angle du cône d'envol, en degrés (défaut 55) */
  ouverture?: number;
  /** durée de vie d'un cube, en images (défaut 22) */
  vie?: number;
  /** dérive due au vent, en unités par seconde (défaut : aucune) */
  vent?: V3;
  /** pesanteur, en unités par seconde² (défaut 0 : la poussière flotte ; 6 à 9 : des grains qui retombent) */
  pesanteur?: number;
  /** freinage de l'air, par seconde (défaut 4,5 : part vite et s'arrête net ; plus petit = va plus loin) */
  frein?: number;
  /** opacité des cubes (défaut 1 : opaques ; 0,25 : gros cubes de voile translucide, sans ombre, pour donner du volume à un nuage) */
  voile?: number;
  /**
   * émission en ANNEAU carré : les cubes naissent sur le pourtour d'un carré de ce demi-côté, centré sur l'origine,
   * et partent vers l'extérieur, au ras du sol (un bloc qui tombe à plat : 0,5). La partie horizontale de `direction`
   * penche la gerbe d'un côté ; `etendue` est ignorée.
   */
  anneau?: number;
};

/** Cubes de poussière à l'image f. */
export function cubesPoussiere(p: PropsPoussiere): Cube[] {
  const n = p.quantite ?? 12;
  const g = p.graine ?? 0;
  const dir = norm(p.direction ?? [0, 1, 0]);
  const cols = palette(p.couleur, COULEURS_POUSSIERE);
  const force = p.force ?? 1, taille = p.taille ?? 1;
  const vie = p.vie ?? 22;
  const trainee = p.mode === 'trainee';
  const duree = p.duree ?? 30;
  const et = p.etendue ?? [0, 0, 0];
  const frein = p.frein ?? 4.5; // par seconde : la poussière part vite et s'arrête net
  const G = p.pesanteur ?? 0;
  const out: Cube[] = [];
  lesDeparts(p.depart).forEach((d0, j) => {
    if (p.f < d0 || p.f > d0 + (trainee ? duree : 2) + vie * 1.4) return;
    for (let i = 0; i < n; i++) {
      const r = (k: number) => tirage(g, j, i, k);
      const naissance = trainee ? d0 + (duree * (i + r(9) * 0.8)) / n : d0 + r(9) * 2;
      const t = (p.f - naissance) / FPS;
      const L = (vie * (0.7 + 0.6 * r(0))) / FPS;
      if (t < 0 || t > L) continue;
      let o = origineA(p.origine, trainee ? naissance : d0);
      let base = dir;
      if (p.anneau !== undefined) {
        const cote = Math.floor(r(5) * 4), u = (r(7) * 2 - 1) * p.anneau;
        const nx = cote === 0 ? 1 : cote === 1 ? -1 : 0, nz = cote === 2 ? 1 : cote === 3 ? -1 : 0;
        o = [o[0] + nx * p.anneau + (nx === 0 ? u : 0), o[1], o[2] + nz * p.anneau + (nz === 0 ? u : 0)];
        base = norm([nx + dir[0] * 0.6, 0.3, nz + dir[2] * 0.6]);
      }
      const v = dansLeCone(base, p.ouverture ?? (p.anneau !== undefined ? 32 : 55), r(1), r(2));
      const v0 = force * (trainee ? 0.5 + 0.7 * r(3) : 1.2 + 1.7 * r(3));
      const parcours = (v0 * (1 - Math.exp(-frein * t))) / frein;
      const x = t / L;
      // bouffée : gonfle vite, s'étale, puis rétrécit jusqu'à disparaître
      const env = Math.sqrt(clamp(x / 0.14)) * (1 + 0.35 * x) * (x > 0.55 ? 1 - Math.pow((x - 0.55) / 0.45, 2) : 1);
      // beaucoup de grains fins, quelques gros : c'est ce qui fait « poussière » et non « gravats »
      const s = taille * (0.024 + 0.028 * r(4) + 0.038 * Math.pow(r(4), 6) + 0.008 * r(13)) * env;
      const vent = p.vent ?? [0, 0, 0];
      const pos: V3 = [
        o[0] + (p.anneau !== undefined ? 0 : (r(5) * 2 - 1) * et[0]) + v[0] * parcours + vent[0] * t,
        o[1] + (r(6) * 2 - 1) * et[1] + v[1] * parcours + vent[1] * t + (G > 0 ? -0.5 * G * t * t : 0.16 * t), // elle flotte et monte un rien (ou retombe)
        o[2] + (p.anneau !== undefined ? 0 : (r(7) * 2 - 1) * et[2]) + v[2] * parcours + vent[2] * t,
      ];
      if (p.sol !== undefined) pos[1] = Math.max(p.sol + s / 2, pos[1]);
      out.push({ p: pos, t: s, r: [r(8) * 90 + t * 70, r(10) * 360 + t * 110, r(11) * 90], couleur: cols[Math.floor(r(12) * cols.length)] });
    }
  });
  return out;
}

/** Poussière : gerbe à un impact (mode 'gerbe', défaut) ou traînée sous un objet qui racle (mode 'trainee'). */
export const Poussiere: React.FC<PropsPoussiere> = (p) => <Cubes cubes={cubesPoussiere(p)} lueur={0.05} opacite={p.voile} ombre={(p.voile ?? 1) >= 1} />;

// ————————————————————————————— ÉCLATS —————————————————————————————
// éclats : la couleur de la pierre (palette de la tuile calcaire), quelques cassures fraîches plus claires
export const COULEURS_ECLATS = ['#cfb790', '#d8c19c', '#c5ac84', '#e4dbc4', '#b9a078', '#e0cba8'];

export type PropsEclats = PropsEffet & {
  /** demi-angle du cône d'envol, en degrés (défaut 42) */
  ouverture?: number;
  /** durée de vie d'un éclat, en images (défaut 26) */
  vie?: number;
  /** pesanteur, en unités par seconde² (défaut 11) */
  pesanteur?: number;
};

/** Éclats de pierre à l'image f : ils jaillissent, tournent, retombent, rebondissent une fois sur `sol`. */
export function cubesEclats(p: PropsEclats): Cube[] {
  const n = p.quantite ?? 7;
  const g = p.graine ?? 0;
  const dir = norm(p.direction ?? [0, 1, 0]);
  const cols = palette(p.couleur, COULEURS_ECLATS);
  const force = p.force ?? 1, taille = p.taille ?? 1;
  const vie = p.vie ?? 26;
  const G = p.pesanteur ?? 11;
  const out: Cube[] = [];
  lesDeparts(p.depart).forEach((d0, j) => {
    if (p.f < d0 || p.f > d0 + vie * 1.3) return;
    const o = origineA(p.origine, d0);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => tirage(g + 101, j, i, k);
      const t = (p.f - d0) / FPS;
      const L = (vie * (0.75 + 0.5 * r(0))) / FPS;
      if (t > L) continue;
      const v = dansLeCone(dir, p.ouverture ?? 42, r(1), r(2));
      const v0 = force * (1.7 + 2.3 * r(3));
      const s = taille * (0.04 + 0.055 * r(4));
      let pos: V3;
      let tourne = t; // temps pendant lequel l'éclat tourne (il s'arrête en se posant)
      const vol = (tt: number, de: V3, vit: V3): V3 => [de[0] + vit[0] * tt, de[1] + vit[1] * tt - 0.5 * G * tt * tt, de[2] + vit[2] * tt];
      const vit: V3 = [v[0] * v0, v[1] * v0, v[2] * v0];
      const ys = p.sol !== undefined ? p.sol + s * 0.3 : undefined;
      if (ys === undefined || o[1] <= ys) pos = vol(t, o, vit);
      else {
        const t1 = (vit[1] + Math.sqrt(vit[1] * vit[1] + 2 * G * (o[1] - ys))) / G;
        if (t <= t1) pos = vol(t, o, vit);
        else {
          // un seul rebond, court et freiné, puis l'éclat reste posé
          const p1 = vol(t1, o, vit);
          const vy2 = 0.32 * (G * t1 - vit[1]);
          const v2: V3 = [vit[0] * 0.45, vy2, vit[2] * 0.45];
          const t2 = (2 * vy2) / G;
          const dt = Math.min(t - t1, t2);
          pos = vol(dt, [p1[0], ys, p1[2]], v2);
          pos[1] = Math.max(ys, pos[1]);
          tourne = t1 + dt * 0.5;
        }
      }
      const x = t / L;
      const fin = x > 0.7 ? 1 - Math.pow((x - 0.7) / 0.3, 2) : 1;
      // éclat = petit pavé plat et anguleux
      out.push({
        p: pos,
        t: [s * fin, s * (0.45 + 0.4 * r(5)) * fin, s * (0.6 + 0.5 * r(6)) * fin],
        r: [r(7) * 360 + tourne * (300 + 500 * r(8)), r(9) * 360 + tourne * 260, r(10) * 360 + tourne * (200 + 400 * r(11))],
        couleur: cols[Math.floor(r(12) * cols.length)],
      });
    }
  });
  return out;
}

/** Éclats de calcaire : une salve à chaque image de `depart` (chaque coup d'outil). */
export const Eclats: React.FC<PropsEclats> = (p) => <Cubes cubes={cubesEclats(p)} lueur={0.03} />;

// ————————————————————————————— GOUTTES —————————————————————————————
export const COULEURS_GOUTTES = ['#3f9be6', '#6ebcf5', '#2f7fd0'];

export type PropsGouttes = PropsEffet & {
  /** images entre deux gouttes (défaut 4) */
  intervalle?: number;
  /** demi-dimensions (x, y, z) de la zone d'où partent les gouttes (défaut [0.06, 0, 0.06]) */
  etendue?: V3;
  /** pesanteur, en unités par seconde² (défaut 9) */
  pesanteur?: number;
};

type Goutte = { naissance: number; depart: V3; vitesse: V3; taille: number; tChute: number | null; arrivee: V3 | null; couleur: string; i: number; j: number };
function lesGouttes(p: PropsGouttes): Goutte[] {
  const n = p.quantite ?? 4;
  const g = p.graine ?? 0;
  const dir = norm(p.direction ?? [0, -1, 0]);
  const cols = palette(p.couleur, COULEURS_GOUTTES);
  const force = p.force ?? 1, taille = p.taille ?? 1;
  const G = p.pesanteur ?? 9;
  const et = p.etendue ?? [0.06, 0, 0.06];
  const out: Goutte[] = [];
  lesDeparts(p.depart).forEach((d0, j) => {
    for (let i = 0; i < n; i++) {
      const r = (k: number) => tirage(g + 202, j, i, k);
      const naissance = d0 + i * (p.intervalle ?? 4);
      const o = origineA(p.origine, naissance);
      const depart: V3 = [o[0] + (r(1) * 2 - 1) * et[0], o[1] + (r(2) * 2 - 1) * et[1], o[2] + (r(3) * 2 - 1) * et[2]];
      const v0 = 0.6 * force;
      const vitesse: V3 = [dir[0] * v0, dir[1] * v0, dir[2] * v0];
      const s = taille * (0.085 + 0.03 * r(4));
      let tChute: number | null = null;
      let arrivee: V3 | null = null;
      if (p.sol !== undefined && depart[1] > p.sol) {
        tChute = (vitesse[1] + Math.sqrt(vitesse[1] * vitesse[1] + 2 * G * (depart[1] - p.sol))) / G;
        arrivee = [depart[0] + vitesse[0] * tChute, p.sol, depart[2] + vitesse[2] * tChute];
      }
      out.push({ naissance, depart, vitesse, taille: s, tChute, arrivee, couleur: cols[Math.floor(r(5) * cols.length)], i, j });
    }
  });
  return out;
}

/**
 * Où et quand chaque goutte touche le sol (il faut `sol`) : pour foncer le sable ou caler un son.
 * `image` est fractionnaire (arrondir pour un repère sonore).
 */
export function impactsGouttes(p: Omit<PropsGouttes, 'f'>): { image: number; position: V3 }[] {
  return lesGouttes({ ...p, f: 0 })
    .filter((g) => g.tChute !== null && g.arrivee)
    .map((g) => ({ image: g.naissance + g.tChute! * FPS, position: g.arrivee! }));
}

/** Gouttes à l'image f : cubes bleus étirés qui tombent, s'aplatissent au sol et lancent 3 éclaboussures. */
export function cubesGouttes(p: PropsGouttes): Cube[] {
  const G = p.pesanteur ?? 9;
  const gr = p.graine ?? 0;
  const out: Cube[] = [];
  for (const g of lesGouttes(p)) {
    const t = (p.f - g.naissance) / FPS;
    if (t < 0) continue;
    const s = g.taille;
    if (g.tChute === null || t <= g.tChute) {
      if (g.tChute === null && t > 2) continue;
      // en l'air : la goutte naît en gonflant, puis s'étire avec la vitesse
      const naitre = clamp(t / 0.07);
      const vy = Math.abs(g.vitesse[1] - G * t);
      const etire = 1.1 + Math.min(0.35, vy * 0.08);
      out.push({ p: [g.depart[0] + g.vitesse[0] * t, g.depart[1] + g.vitesse[1] * t - 0.5 * G * t * t, g.depart[2] + g.vitesse[2] * t], t: [s * naitre * 0.9, s * etire * naitre, s * naitre * 0.9], couleur: g.couleur });
      continue;
    }
    // au sol : flaque qui s'aplatit et disparaît (bue par le sable), plus trois éclaboussures
    const ts = t - g.tChute;
    const a = g.arrivee!;
    const boire = clamp(ts / 0.26);
    if (boire < 1) out.push({ p: [a[0], a[1] + s * 0.12, a[2]], t: [s * (1.2 + 1.2 * Math.sqrt(boire)) * (1 - boire * boire), s * 0.24 * (1 - boire), s * (1.2 + 1.2 * Math.sqrt(boire)) * (1 - boire * boire)], couleur: g.couleur });
    for (let k = 0; k < 3; k++) {
      const r = (q: number) => tirage(gr + 303, g.j, g.i * 3 + k, q);
      const Ls = 0.2 + 0.12 * r(0);
      if (ts > Ls) continue;
      const ang = 2 * Math.PI * (k / 3 + r(1) * 0.3);
      const vh = 0.5 + 0.5 * r(2), vy = 1.0 + 0.8 * r(3);
      const y = a[1] + vy * ts - 0.5 * G * ts * ts;
      if (y < a[1]) continue;
      const e = s * 0.45 * (1 - 0.6 * (ts / Ls));
      out.push({ p: [a[0] + Math.cos(ang) * vh * ts, y + e / 2, a[2] + Math.sin(ang) * vh * ts], t: e, couleur: COULEURS_GOUTTES[1] });
    }
  }
  return out;
}

/** Gouttes d'eau : `quantite` cubes bleus qui tombent l'un après l'autre depuis `origine`. */
export const Gouttes: React.FC<PropsGouttes> = (p) => <Cubes cubes={cubesGouttes(p)} lueur={0.3} />;
