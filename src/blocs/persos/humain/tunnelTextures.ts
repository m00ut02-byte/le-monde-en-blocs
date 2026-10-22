import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits du 'voyageur' de la vidéo 6 « et si on creusait un trou à travers la Terre ? » (dessinés en code, mis en cache) :
// combinaison orange vif à fermeture éclair, écusson bleu, ceinture grise, gants clairs, bottes sombres.
// La tête (peau, visage) reste dessinée par textures.ts d'après PAL.voyageur ; casque, lunettes, col, sac : tunnelTenue.tsx.

const cache = new Map<string, THREE.Texture>();
const memo = (key: string, make: () => THREE.Texture): THREE.Texture => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
};
const pick = (list: string[], t: number) => list[Math.min(list.length - 1, Math.floor(t * list.length))];

/** Couleurs du voyageur. */
export const VOYAGEUR = {
  orange: ['#ff7a1a', '#fa7011', '#ff8528'],
  ombre: '#c9520b',
  clair: '#ffa552',
  zip: '#e4e6ea',
  gris: ['#3c4049', '#353942', '#444852'],
  grisClair: '#7c828e',
  boucle: '#d9dce2',
  ecusson: ['#2f6fd0', '#ffffff'],
  bande: '#f6f3e8',
  gant: ['#f3ecd9', '#ebe3cd', '#f8f3e4'],
  gantOmbre: '#c7bda2',
  semelle: '#1e2025',
  casque: ['#f6f4ec', '#efede4', '#fbfaf5'],
  casqueOmbre: '#c9c6b8',
  casqueBande: ['#e23b2e', '#d5342a', '#ea463a'],
  monture: ['#4a2f1e', '#3e2718', '#573824'],
  laiton: '#e9b23c',
  sac: ['#4a5263', '#434b5b', '#525a6c'],
  sacClair: '#6c7588',
  montre: ['#23252b', '#bfe9ff'],
};

const orange = (k: string, x: number, y: number) => (rnd(k, x, y) > 0.94 ? VOYAGEUR.clair : pick(VOYAGEUR.orange, rnd(k + 't', x, y)));
const gris = (k: string, x: number, y: number) => pick(VOYAGEUR.gris, rnd(k, x, y));

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
export type HabitsVoyageur = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; main: Faces; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces; tissu: THREE.Texture };

type Peau = { peau: string[]; peauOmbre: string };

/** Tous les habits du voyageur. */
export function habitsVoyageur(peau: Peau): HabitsVoyageur {
  const T = (nom: string, make: () => THREE.Texture) => memo(`voy:${nom}`, make);
  const avant = T('ta', () =>
    pixelTexture(14, 16, (x, y) => {
      if (y === 0 && (x === 6 || x === 7)) return peau.peauOmbre;
      if (y <= 1 && x >= 4 && x <= 9) return x === 6 || x === 7 ? VOYAGEUR.zip : VOYAGEUR.clair; // col
      if (y === 12 || y === 13) return (x === 6 || x === 7) && y === 12 ? VOYAGEUR.boucle : y === 13 && (x === 6 || x === 7) ? VOYAGEUR.grisClair : gris('vce', x, y); // ceinture
      if ((x === 6 || x === 7) && y < 12) return x === 6 ? VOYAGEUR.zip : VOYAGEUR.ombre; // fermeture éclair
      if (x >= 9 && x <= 11 && y >= 4 && y <= 5) return y === 4 && x === 10 ? VOYAGEUR.ecusson[1] : VOYAGEUR.ecusson[0]; // écusson
      if (x >= 2 && x <= 4 && y >= 4 && y <= 7 && (y === 4 || x === 2 || x === 4 || y === 7)) return VOYAGEUR.ombre; // poche de poitrine
      if (y === 9) return VOYAGEUR.bande; // bande claire
      if (y >= 14) return x === 6 || x === 7 ? VOYAGEUR.ombre : orange('vap', x, y);
      return orange('va', x, y);
    }),
  );
  const cote = T('tc', () => pixelTexture(8, 16, (x, y) => (y === 12 || y === 13 ? gris('vcc', x, y) : y === 9 ? VOYAGEUR.bande : x === 4 ? VOYAGEUR.ombre : orange('vc', x, y))));
  const arriere = T('tr', () =>
    pixelTexture(14, 16, (x, y) => {
      if (y <= 1 && x >= 4 && x <= 9) return VOYAGEUR.clair;
      if (y === 12 || y === 13) return gris('vcr', x, y);
      if (y === 9) return VOYAGEUR.bande;
      if (y === 4 && x >= 2 && x <= 11) return VOYAGEUR.ombre; // empiècement
      return orange('vr', x, y);
    }),
  );
  const dessus = T('td', () => pixelTexture(14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? peau.peauOmbre : orange('vd', x, y))));
  const bassin = T('bas', () => pixelTexture(14, 8, (x, y) => orange('vb', x, y)));
  const cuisse = T('cui', () => pixelTexture(6, 8, (x, y) => (x >= 1 && x <= 4 && y >= 2 && y <= 5 && (y === 2 || x === 1 || x === 4 || y === 5) ? VOYAGEUR.ombre : orange('vcu', x, y))));
  const tibia = T('tib', () => pixelTexture(6, 6, (x, y) => (y >= 3 ? (y === 3 ? VOYAGEUR.grisClair : gris('vti', x, y)) : y === 2 ? VOYAGEUR.ombre : orange('vtp', x, y))));
  const chausDessus = T('chd', () => pixelTexture(6, 8, (x, y) => (y >= 6 ? VOYAGEUR.grisClair : (x === 2 || x === 3) && y % 2 === 1 ? VOYAGEUR.zip : gris('vch', x, y))));
  const chausCote = T('chc', () => pixelTexture(6, 2, (x, y) => (y === 1 ? VOYAGEUR.semelle : VOYAGEUR.gris[0])));
  const gant = T('gant', () => pixelTexture(4, 3, (x, y) => (y === 0 ? VOYAGEUR.gantOmbre : y === 2 && x % 2 === 0 ? VOYAGEUR.gantOmbre : pick(VOYAGEUR.gant, rnd('vg', x, y)))));
  const paume = T('paume', () => pixelTexture(4, 3, (x, y) => pick(VOYAGEUR.gant, rnd('vgp', x, y))));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche: T('man', () => pixelTexture(5, 8, (x, y) => (y === 2 ? VOYAGEUR.bande : y === 7 ? VOYAGEUR.ombre : orange('vm', x, y)))),
    avantBras: T('avb', () => pixelTexture(5, 5, (x, y) => (y === 4 ? VOYAGEUR.gris[0] : y === 3 ? VOYAGEUR.ombre : orange('vab', x, y)))),
    main: { px: gant, nx: gant, pz: gant, nz: gant, py: gant, ny: paume },
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    tissu: T('tis', () => pixelTexture(8, 8, (x, y) => orange('vt2', x, y))),
  };
}

/** Petit grain de pixels uni : une texture par jeu de tons. */
export function grainVoyageur(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`voygrain:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('vgr' + cle, x, y))));
}
/** Coque du casque (16 × h) : blanc, liseré d'ombre en bas. */
export function coqueTex(h: number): THREE.Texture {
  return memo(`voycoque:${h}`, () => pixelTexture(16, h, (x, y) => (y === h - 1 ? VOYAGEUR.casqueOmbre : y === 0 ? VOYAGEUR.casque[2] : pick(VOYAGEUR.casque, rnd('vcq', x, y)))));
}
