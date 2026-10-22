import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Textures pixel des décors spéciaux (bureau 2007, coupe de la hutte), dessinées en code.
// Chaque texture est créée une fois (cache), puis « clonée » par répétition (repeat) quand une
// grande surface doit répéter le motif (1 tuile = 1 bloc, comme dans le monde).

type Peintre = (x: number, y: number) => string | null;
const pick = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

const base = new Map<string, THREE.CanvasTexture>();
const clones = new Map<string, THREE.Texture>();

/** Texture pixel nommée (w×h), éventuellement répétée (rx, ry fois). */
export function tex(nom: string, rx = 1, ry = 1): THREE.Texture {
  const def = PEINTRES[nom];
  if (!def) throw new Error(`Texture inconnue : ${nom}`);
  let t = base.get(nom);
  if (!t) {
    t = pixelTexture(def.w, def.h, def.p);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    base.set(nom, t);
  }
  if (rx === 1 && ry === 1) return t;
  const k = `${nom}:${rx.toFixed(3)}:${ry.toFixed(3)}`;
  let c = clones.get(k);
  if (!c) {
    c = t.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    clones.set(k, c);
  }
  return c;
}

const PLANCHER = ['#6b4528', '#744c2c', '#7d5431', '#5f3d23', '#865b35'];
const BUREAU = ['#5a3820', '#63402a', '#6d4627', '#52331d'];

const PEINTRES: Record<string, { w: number; h: number; p: Peintre }> = {
  // parquet : 4 lames par tuile, joints décalés
  parquet: {
    w: 16,
    h: 16,
    p: (x, y) => {
      const lame = Math.floor(y / 4);
      const joint = (lame * 7 + 3) % 16;
      if (y % 4 === 3 || x === joint) return '#3d2715';
      const c = pick(PLANCHER, rnd('pq', lame, Math.floor((x + 16 - joint) / 16), 1));
      return rnd('pq2', x, y) > 0.86 ? '#5a391f' : c;
    },
  },
  // papier peint : vert-bleu sombre, rayures et petits motifs
  papierPeint: {
    w: 16,
    h: 16,
    p: (x, y) => {
      if (x % 8 === 0) return '#2f4a46';
      if ((x % 8 === 4) && (y % 8 === 2 || y % 8 === 3)) return '#5b7a63';
      return pick(['#3a5a54', '#3d5e57', '#37554f'], rnd('pp', x, y));
    },
  },
  plinthe: { w: 16, h: 16, p: (x, y) => (y < 2 ? '#d9cfb8' : pick(['#c9bea5', '#c4b89e'], rnd('pl', x, y))) },
  plafond: { w: 16, h: 16, p: (x, y) => pick(['#4a4640', '#4e4a43', '#47433d'], rnd('pf', x, y)) },
  // bois du bureau : veinage horizontal
  bois: {
    w: 16,
    h: 16,
    p: (x, y) => (rnd('bv', 0, y) > 0.8 && rnd('bv2', x, y) > 0.3 ? '#43291a' : pick(BUREAU, rnd('bo', Math.floor(x / 5), y))),
  },
  // plastique beige d'ordinateur, très léger grain
  beige: { w: 16, h: 16, p: (x, y) => pick(['#d8d0bb', '#d3cab4', '#dcd5c1', '#cfc6af'], rnd('be', x, y)) },
  beigeSombre: { w: 16, h: 16, p: (x, y) => pick(['#b9b09a', '#b3a993', '#beb5a0'], rnd('bs', x, y)) },
  // grille d'aération à l'arrière du moniteur
  grille: { w: 16, h: 16, p: (x, y) => (y % 3 === 0 ? '#8d846f' : pick(['#c9c0aa', '#c4bba4'], rnd('gr', x, y))) },
  // clavier : touches claires sur fond gris
  clavier: {
    w: 32,
    h: 12,
    p: (x, y) => {
      if (y % 3 === 0 || (x + (Math.floor(y / 3) % 2) * 1) % 2 === 0) return '#9c9583';
      if (y >= 9 && x > 9 && x < 22) return '#cfc7b3'; // barre d'espace
      return pick(['#c9c1ad', '#c2b9a4'], rnd('kb', x, y));
    },
  },
  // tapis : motif losange bordeaux / ocre
  tapis: {
    w: 16,
    h: 16,
    p: (x, y) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return '#b48a3c';
      const d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
      if (d < 2.5) return '#d1a24a';
      if (d > 5 && d < 6.5) return '#c49a44';
      return pick(['#6d2622', '#742a25', '#66231f'], rnd('ta', x, y));
    },
  },
  // liège du tableau d'affichage
  liege: { w: 16, h: 16, p: (x, y) => pick(['#b9864f', '#a8763f', '#c79560', '#9c6b38', '#b37f4a'], rnd('li', x, y)) },
  cadreBois: { w: 16, h: 16, p: (x, y) => pick(['#5b3a1f', '#4f321a', '#664426'], rnd('cb', x, y)) },
  // papier
  papier: { w: 16, h: 16, p: (x, y) => (y % 3 === 1 && x > 2 && x < 13 && rnd('pa', x, y) > 0.25 ? '#8f8a80' : '#efeae0') },
  papierJaune: { w: 16, h: 16, p: (x, y) => (y % 4 === 2 && x > 2 && x < 12 && rnd('pj', x, y) > 0.35 ? '#7a6a30' : '#f2db6a') },
  // reliures de livres (couleurs variées par colonne)
  livres: {
    w: 16,
    h: 16,
    p: (x, y) => {
      const c = pick(['#7a2e2a', '#2f4f7a', '#3d6b3a', '#8a6a2a', '#5a3a6a', '#2a5a5a', '#9a4a2a'], rnd('lv', Math.floor(x / 2), 0));
      if (y === 3 || y === 12) return '#d8c27a';
      return rnd('lv2', x, y) > 0.9 ? '#1a1410' : c;
    },
  },
  metal: { w: 16, h: 16, p: (x, y) => pick(['#3a3c40', '#424448', '#34363a'], rnd('me', x, y)) },
  tasse: {
    w: 16,
    h: 16,
    p: (x, y) => {
      if (y < 2) return '#e9e4da';
      if (y > 5 && y < 10 && x > 3 && x < 12) return y === 7 && x > 4 && x < 11 ? '#e9e4da' : '#c0392b';
      return pick(['#f2eee6', '#e9e4da'], rnd('ts', x, y));
    },
  },
  cafe: { w: 16, h: 16, p: (x, y) => pick(['#3a2216', '#43281a', '#33200f'], rnd('cf', x, y)) },
  // tissu du fauteuil
  tissu: { w: 16, h: 16, p: (x, y) => pick(['#2d3540', '#333c48', '#28303a', '#38414e'], rnd('ti', x, y)) },
  // tranche de la coupe : bois sombre du cadre de maquette
  noyer: {
    w: 16,
    h: 16,
    p: (x, y) => (rnd('ny', 0, y) > 0.78 ? '#1c120b' : pick(['#2e1e13', '#342216', '#29190f', '#3a2719'], rnd('ny2', Math.floor(x / 4), y))),
  },
  // glace : bleu-blanc avec bulles et fêlures
  glace: {
    w: 16,
    h: 16,
    p: (x, y) => {
      const r = rnd('gl', x, y);
      if ((x + y * 2) % 11 === 0 && r > 0.3) return '#ffffff';
      if (r > 0.94) return '#e8f6ff';
      return pick(['#a9d4ec', '#b7dcf0', '#9ccbe6', '#c3e3f4'], rnd('gl2', x, y));
    },
  },
  neige: { w: 16, h: 16, p: (x, y) => pick(['#f4f7fb', '#e9eef5', '#dfe7f0', '#f9fbfd'], rnd('ne', x, y)) },
};
