import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits du chercheur de terrain de la vidéo 12 « les termites et leurs 4 000 pyramides » (caatinga brésilienne) :
// chapeau de brousse, chemise kaki manches retroussées, gilet sable à poches, pantalon de toile, chaussures de marche.
// Clé de texture : 'chercheurTerrain'. La tête est dessinée par textures.ts d'après PAL_TERMITES. Ce fichier n'importe PAS textures.ts.

export type TenueTermites = 'chercheurTerrain';
export const TENUES_TERMITES: TenueTermites[] = ['chercheurTerrain'];
export const estTenueTermites = (t: string) => t.split(':')[0] === 'chercheurTerrain';

type Pal = { peau: string[]; peauOmbre: string; peauClair: string; joues: string; cheveux: string[]; sourcil: string; iris: string; barbe: string[] | null };
/** Carnation hâlée par le terrain, cheveux bruns, yeux noisette. */
export const PAL_TERMITES: Record<TenueTermites, Pal> = {
  chercheurTerrain: {
    peau: ['#d6a07a', '#cf9873', '#dca984'],
    peauOmbre: '#b27d5a',
    peauClair: '#e6b993',
    joues: '#df8a74',
    cheveux: ['#3e2a1c', '#4a3324', '#352318', '#55392a'],
    sourcil: '#2a1a10',
    iris: '#6a4a26',
    barbe: null,
  },
};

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

export const TONS_TERRAIN = {
  chemise: ['#c4b07c', '#bca874', '#cbb884'],
  chemiseOmbre: '#9c8a5a',
  gilet: ['#a08a5c', '#988256', '#a89262'],
  giletOmbre: '#6e5c3a',
  poche: '#8a7448',
  pantalon: ['#7c6a4c', '#766447', '#837152'],
  pantalonOmbre: '#54462f',
  ceinture: '#3e2c1c',
  boucle: '#c9b070',
  bouton: '#5a4a30',
  chaussure: ['#5a3e26', '#2e2016'] as [string, string],
  chapeau: ['#9c7c50', '#94754b', '#a48455', '#8c6e45'],
  ruban: '#4a3626',
  metre: '#f2c230',
  metreOmbre: '#b88a18',
  carnet: '#2f5a3e',
  page: '#f2ead6',
};

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
export type HabitsTermites = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces };
type Peau = { peau: string[]; peauOmbre: string; peauClair: string };

/** Tous les habits du chercheur de terrain. */
export function habitsTermites(cleTex: string, peau: Peau): HabitsTermites {
  const C = TONS_TERRAIN;
  const T = (nom: string, w: number, h: number, paint: (x: number, y: number) => string) => memo(`ter:${cleTex}:${nom}`, () => pixelTexture(w, h, paint));
  const ton = (l: string[], s: string, x: number, y: number) => pick(l, rnd('ter' + s, x, y));
  const chemise = (x: number, y: number) => ton(C.chemise, 'ch', x, y);
  const gilet = (x: number, y: number) => ton(C.gilet, 'gi', Math.floor(x / 2), y);
  const pantalon = (x: number, y: number) => ton(C.pantalon, 'pa', x, y);
  // devant du buste (14 × 16, y = 0 aux épaules) : gilet ouvert sur la chemise, 4 poches à rabat, ceinture
  const avant = T('ta', 14, 16, (x, y) => {
    if (y === 14) return x === 6 || x === 7 ? C.boucle : C.ceinture;
    if (y === 15) return pantalon(x, y);
    const ouvert = x >= 5 && x <= 8;
    if (ouvert) {
      if (y <= 1) return x === 5 || x === 8 ? C.chemiseOmbre : peau.peauOmbre; // col ouvert
      if ((x === 6 || x === 7) && y % 3 === 1) return C.bouton;
      return chemise(x, y);
    }
    if (x === 4 || x === 9) return C.giletOmbre; // bords du gilet
    // poches : rabat (ligne sombre) puis corps de poche
    const pocheX = (x >= 1 && x <= 3) || (x >= 10 && x <= 12);
    if (pocheX && (y === 3 || y === 9)) return C.giletOmbre;
    if (pocheX && ((y >= 4 && y <= 6) || (y >= 10 && y <= 12))) return C.poche;
    return gilet(x, y);
  });
  const cote = T('tc', 8, 16, (x, y) => (y === 14 ? C.ceinture : y === 15 ? pantalon(x, y) : x <= 1 || x >= 6 ? gilet(x, y) : chemise(x, y)));
  const arriere = T('tr', 14, 16, (x, y) => (y === 14 ? C.ceinture : y === 15 ? pantalon(x, y) : y <= 1 ? C.chemiseOmbre : y === 8 ? C.giletOmbre : gilet(x, y)));
  const dessus = T('td', 14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? peau.peauOmbre : x <= 3 || x >= 10 ? gilet(x, y) : chemise(x, y)));
  const bassin = T('bas', 14, 8, (x, y) => pantalon(x, y));
  const manche = T('man', 5, 8, (x, y) => (y === 7 ? C.chemiseOmbre : chemise(x, y)));
  // manche retroussée : bourrelet de toile puis peau
  const avantBras = T('avb', 5, 5, (x, y) => (y === 0 ? C.chemiseOmbre : y === 1 ? chemise(x, y) : pick(peau.peau, rnd('terab', x, y))));
  // pantalon de toile à poche cargo sur la cuisse
  const cuisse = T('cui', 6, 8, (x, y) => (x === 0 || x === 5 ? C.pantalonOmbre : (y === 3 || y === 6) && x >= 1 && x <= 4 ? C.pantalonOmbre : pantalon(x, y)));
  const tibia = T('tib', 6, 6, (x, y) => (y >= 5 ? C.pantalonOmbre : (x === 0 || x === 5) && y > 1 ? C.pantalonOmbre : pantalon(x, y)));
  const chausDessus = T('chd', 6, 8, (x, y) => (y >= 6 ? C.chaussure[1] : (x === 2 || x === 3) && y >= 1 && y <= 4 ? (y % 2 === 0 ? '#c9a06a' : C.chaussure[1]) : C.chaussure[0]));
  const chausCote = T('chc', 6, 2, (_x, y) => (y === 1 ? '#2a1c12' : C.chaussure[0]));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche,
    avantBras,
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
  };
}

/** Petit grain de pixels (chapeau, objets). */
export function grainTerrain(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`tergrain:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('tg' + cle, x, y))));
}
/** Texture dessinée à la main, mise en cache par clé. */
export function texTerrain(cle: string, w: number, h: number, paint: (x: number, y: number) => string): THREE.Texture {
  return memo(`tertex:${cle}`, () => pixelTexture(w, h, paint));
}
