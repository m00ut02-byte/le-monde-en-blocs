import * as THREE from 'three';
import { hex, pixelTexture, rnd } from '../../kit/textures';
import type { Peau } from './palette';

// Textures pixel du Cube Curieux (dessinées en code, mises en cache).
// Chaque face du cube fait 16 × 16 pixels. Le visage est la face avant (+Z).
// Repère du visage : x de gauche à droite À L'ÉCRAN (vu de face), y de haut en bas.
// Le cube est fait de 3 pavés (il lui manque un coin de 5 px) → chaque pavé reçoit un MORCEAU de
// la face 16 × 16 (`zone`), pour que la grille de pixels reste continue.
//
// Chaque texture existe en deux versions : la `carte` (couleur) et la `lueur` (lumière propre).
// La lueur donne à la mascotte une matière à elle : son violet reste le même au soleil et à l'ombre,
// le blanc de ses yeux ne s'éteint jamais, et son intérieur doré brille.

export const N = 16;
/** côté du coin détaché, en pixels (5/16 de la face) */
export const COIN = 5;

export type Zone = { x: number; y: number; w: number; h: number };
const PLEIN: Zone = { x: 0, y: 0, w: N, h: N };

/** Part de lumière propre (linéaire, 0 → 1) de chaque matière. */
export const LUEUR = { corps: 0.32, visage: 0.44, oeil: 0.52, creux: 0.7, coupe: 0.85 };

export type Peint = { carte: THREE.CanvasTexture; lueur: THREE.CanvasTexture };
/** un pixel = sa couleur + sa part de lumière propre */
type Pixel = [couleur: string, lueur: number];

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const srgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
/** assombrit une couleur d'un facteur k en lumière linéaire */
export function attenuer(couleur: string, k: number): string {
  return `#${hex(couleur)
    .map((c) => Math.round(Math.max(0, Math.min(1, srgb(lin(c / 255) * k))) * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

const cache = new Map<string, Peint>();
function peindre(cle: string, w: number, h: number, pixel: (x: number, y: number) => Pixel): Peint {
  let t = cache.get(cle);
  if (!t) {
    t = {
      carte: pixelTexture(w, h, (x, y) => pixel(x, y)[0]),
      lueur: pixelTexture(w, h, (x, y) => {
        const [c, k] = pixel(x, y);
        return attenuer(c, k);
      }),
    };
    cache.set(cle, t);
  }
  return t;
}
const pick = (liste: string[], t: number) => liste[Math.min(liste.length - 1, Math.floor(t * liste.length))];
const cleZone = (z: Zone) => `${z.x},${z.y},${z.w},${z.h}`;

export type Face = 'visage' | 'cote' | 'dos' | 'dessus' | 'dessous';

/**
 * Matière du corps : carreaux 2 × 2 de tons presque identiques (aucun bruit : lisible en tout petit)
 * + un biseau d'un texel, discret (clair en haut/à gauche, sombre en bas/à droite).
 */
function pixelCorps(p: Peau, face: Face, x: number, y: number): string {
  if (y === 0 || x === 0) return x === N - 1 || y === N - 1 ? p.corps[0] : p.clair;
  if (y === N - 1 || x === N - 1) return p.sombre;
  return pick(p.corps, rnd(`cc:${p.nom}:${face}:t`, x >> 1, y >> 1));
}

export function texCorps(p: Peau, face: Exclude<Face, 'visage'>, zone: Zone = PLEIN): Peint {
  return peindre(`corps:${p.nom}:${face}:${cleZone(zone)}`, zone.w, zone.h, (x, y) => [pixelCorps(p, face, x + zone.x, y + zone.y), LUEUR.corps]);
}

/** aplat (pieds, sourcils) : `k` = part de lumière propre */
export function texUni(cle: string, w: number, h: number, tons: string[], k = 0): Peint {
  return peindre(`uni:${cle}:${w}x${h}:${tons.join()}:${k}`, w, h, (x, y) => [pick(tons, rnd(cle, x, y)), k]);
}

/** L'intérieur doré (parois du creux, faces de coupe du coin). `k` = part de lumière propre. */
export function texOr(p: Peau, w: number, h: number, k: number, cle = 'or'): Peint {
  return peindre(`or:${p.nom}:${cle}:${w}x${h}:${k}`, w, h, (x, y) => [pick(p.or, rnd(`or:${cle}`, x >> 1, y >> 1)), k]);
}

// ---------------------------------------------------------------------------------------------
// Visage
// ---------------------------------------------------------------------------------------------

export type Expr = 'neutre' | 'curieux' | 'clin' | 'surpris' | 'joie';
/** Paupières : 0 ouvert, 1 mi-clos, 2 fermé. */
export type Paupiere = 0 | 1 | 2;
/** Bouche qui parle : 0 = bouche de l'expression ; 1 fermée, 2 mi-ouverte, 3 ouverte (à piloter par le minutage des mots). */
export type Parole = 0 | 1 | 2 | 3;
type Bouche = 'sourire' | 'grand' | 'o' | 'fermee' | 'mi' | 'ouverte';
type Oeil = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** taille de la pupille */
  pw: number;
  ph: number;
  /** œil fermé « en arc » (rire, clin d'œil) */
  arc?: boolean;
};
type Visage = { g: Oeil; d: Oeil; bouche: Bouche; joues: boolean };

/**
 * Les 5 visages. « g » = œil à gauche de l'écran (le GRAND œil curieux), « d » = à droite (sous le coin manquant).
 * Rangées : 0-4 = front (et creux à droite), 2-7 = sourcils, 6-11 = yeux, 12-14 = bouche.
 * Signature : les deux yeux ne sont JAMAIS symétriques (l'œil droit, sous le creux, est plus petit et son
 * sourcil plus bas) ; en « curieux », l'œil gauche s'agrandit et son sourcil s'envole.
 */
export const VISAGES: Record<Expr, Visage> = {
  neutre: {
    g: { x: 2, y: 7, w: 4, h: 5, pw: 2, ph: 3 },
    d: { x: 10, y: 8, w: 4, h: 4, pw: 2, ph: 3 },
    bouche: 'sourire',
    joues: true,
  },
  curieux: {
    g: { x: 2, y: 6, w: 5, h: 6, pw: 3, ph: 4 },
    d: { x: 10, y: 8, w: 4, h: 4, pw: 2, ph: 3 },
    bouche: 'sourire',
    joues: true,
  },
  clin: {
    g: { x: 2, y: 7, w: 4, h: 5, pw: 2, ph: 3 },
    d: { x: 10, y: 7, w: 5, h: 5, pw: 2, ph: 3, arc: true },
    bouche: 'grand',
    joues: true,
  },
  surpris: {
    g: { x: 1, y: 6, w: 5, h: 6, pw: 2, ph: 2 },
    d: { x: 10, y: 8, w: 5, h: 4, pw: 2, ph: 2 },
    bouche: 'o',
    joues: false,
  },
  joie: {
    g: { x: 1, y: 7, w: 5, h: 5, pw: 2, ph: 3, arc: true },
    d: { x: 10, y: 7, w: 5, h: 5, pw: 2, ph: 3, arc: true },
    bouche: 'grand',
    joues: true,
  },
};

type Px = Map<number, Pixel>;
const pose = (m: Px, x: number, y: number, c: string, k: number = LUEUR.visage) => {
  if (x >= 0 && x < N && y >= 0 && y < N) m.set(y * N + x, [c, k]);
};

function dessineOeil(m: Px, p: Peau, o: Oeil, paup: Paupiere, dx: number, dy: number) {
  if (o.arc) {
    // arc « ^ » épais, CRÈME (comme le blanc de l'œil) : l'œil qui rit reste lisible en tout petit
    const ya = o.y + 1;
    for (let i = 1; i < o.w - 1; i++) pose(m, o.x + i, ya, p.oeil, LUEUR.oeil);
    for (let i = 0; i < o.w; i++) pose(m, o.x + i, ya + 1, p.oeil, LUEUR.oeil);
    pose(m, o.x, ya + 2, p.oeil, LUEUR.oeil);
    pose(m, o.x + o.w - 1, ya + 2, p.oeil, LUEUR.oeil);
    return;
  }
  if (paup === 2) {
    // fermé : paupière + trait en bas
    for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) pose(m, o.x + i, o.y + j, p.paupiere);
    for (let i = 0; i < o.w; i++) pose(m, o.x + i, o.y + o.h - 2, p.trait);
    return;
  }
  for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) pose(m, o.x + i, o.y + j, p.oeil, LUEUR.oeil);
  // pupille (se déplace par pixels entiers : sauts de regard)
  const px0 = o.x + Math.max(0, Math.min(o.w - o.pw, Math.floor((o.w - o.pw) / 2) + dx));
  const py0 = o.y + Math.max(0, Math.min(o.h - o.ph, Math.ceil((o.h - o.ph) / 2) + dy));
  for (let j = 0; j < o.ph; j++) for (let i = 0; i < o.pw; i++) pose(m, px0 + i, py0 + j, p.pupille);
  if (o.pw * o.ph > 4) pose(m, px0, py0, p.reflet, LUEUR.oeil);
  if (paup === 1) {
    const n = Math.ceil(o.h / 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < o.w; i++) pose(m, o.x + i, o.y + j, p.paupiere);
    for (let i = 0; i < o.w; i++) pose(m, o.x + i, o.y + n - 1, p.trait);
  }
}

/** Bouches : traits de 2 texels d'épaisseur, coins relevés (sourire chaleureux, jamais un trait plat). */
function dessineBouche(m: Px, p: Peau, b: Bouche) {
  const t = p.trait;
  const ligne = (y: number, x0: number, x1: number, c = t) => {
    for (let x = x0; x <= x1; x++) pose(m, x, y, c);
  };
  if (b === 'sourire') {
    pose(m, 5, 12, t);
    pose(m, 10, 12, t);
    ligne(13, 5, 10);
    ligne(14, 6, 9);
  } else if (b === 'grand') {
    ligne(12, 5, 10);
    ligne(13, 5, 10);
    ligne(14, 6, 9);
    ligne(13, 7, 8, p.langue);
    ligne(14, 7, 8, p.langue);
  } else if (b === 'o') {
    // bouche bée : un petit rectangle ouvert, la langue au fond
    ligne(12, 6, 9);
    ligne(13, 6, 9);
    ligne(14, 6, 9);
    ligne(14, 7, 8, p.langue);
  } else if (b === 'fermee') {
    pose(m, 5, 12, t);
    pose(m, 10, 12, t);
    ligne(13, 6, 9);
  } else if (b === 'mi') {
    ligne(12, 5, 10);
    ligne(13, 6, 9);
  } else {
    ligne(12, 6, 9);
    ligne(13, 6, 9);
    ligne(14, 6, 9);
    ligne(14, 7, 8, p.langue);
  }
}

const PAROLES: Bouche[] = ['fermee', 'fermee', 'mi', 'ouverte'];

function pixelsVisage(p: Peau, expr: Expr, paup: Paupiere, dx: number, dy: number, parole: Parole = 0, joues = true): Px {
  const v = VISAGES[expr];
  const m: Px = new Map();
  if (v.joues && joues) {
    pose(m, 1, 12, p.joue);
    pose(m, 2, 12, p.joue);
    pose(m, 13, 12, p.joue);
    pose(m, 14, 12, p.joue);
  }
  dessineOeil(m, p, v.g, paup, dx, dy);
  dessineOeil(m, p, v.d, paup, dx, dy);
  dessineBouche(m, p, parole ? PAROLES[parole] : v.bouche);
  return m;
}

/**
 * Texture de la face avant (ou d'un morceau) : corps + yeux + bouche + joues.
 * Les sourcils sont des pavés en relief (voir Mascotte.tsx), pas des pixels.
 */
export function texVisage(p: Peau, expr: Expr, paup: Paupiere = 0, dx = 0, dy = 0, zone: Zone = PLEIN, parole: Parole = 0): Peint {
  const m = pixelsVisage(p, expr, paup, dx, dy, parole);
  return peindre(`visage:${p.nom}:${expr}:${paup}:${dx}:${dy}:${parole}:${cleZone(zone)}`, zone.w, zone.h, (x, y) => m.get((y + zone.y) * N + x + zone.x) ?? [pixelCorps(p, 'visage', x + zone.x, y + zone.y), LUEUR.visage]);
}

/**
 * Le visage en matrice 16 × 16 de couleurs (null = coin manquant), pour les versions plates en SVG
 * (icône, logotype, filigrane) : une seule teinte de corps, sans biseau ni joues.
 */
export function matriceVisage(p: Peau, expr: Expr, regard: [number, number] = [0, 0]): (string | null)[][] {
  const m = pixelsVisage(p, expr, 0, regard[0], regard[1], 0, false);
  return Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x >= N - COIN && y < COIN ? null : m.get(y * N + x)?.[0] ?? p.corps[0])));
}
