import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Textures pixel de la mule (dessinées en code, une texture par clé). Densité : 1 pixel ≈ 0,04 bloc.

const cache = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, faire: () => THREE.CanvasTexture): THREE.CanvasTexture => {
  let t = cache.get(cle);
  if (!t) {
    t = faire();
    cache.set(cle, t);
  }
  return t;
};
const pioche = (liste: string[], t: number) => liste[Math.min(liste.length - 1, Math.floor(t * liste.length))];

export const PAL_MULE = {
  robe: ['#7d5536', '#74502f', '#86603d', '#6e4a2c', '#8b6542'],
  robeSombre: ['#5b3d24', '#614229', '#523620'],
  robeClair: '#9a744c',
  ventre: ['#c9a67a', '#d2b187', '#bf9a6e'],
  farine: ['#ead9bb', '#f0e2c8', '#e2cfae'], // « nez de farine » : museau et tour des yeux clairs
  crin: ['#2c1c12', '#35231a', '#24160e'],
  sabot: ['#2a2420', '#332c27', '#221d1a'],
  balzane: ['#4a3220', '#523824', '#42291a'],
  blanc: '#f6f1e6',
  pupille: '#19100c',
  reflet: '#ffffff',
  trait: '#1a0f08',
  naseau: '#6b4634',
  gueule: '#8a2f2a',
  langue: '#d9727a',
  dent: '#f3ead2',
  oreilleDedans: ['#d8a58e', '#cf9a84'],
  bois: ['#c79a5e', '#bd8f54', '#d2a76b', '#b08349'],
  boisTrait: '#7d5a30',
  cuir: ['#4a2e1c', '#523420', '#412818'],
  boucle: '#d8c27a',
  tapis: ['#b5392e', '#a83228', '#c2453a'],
  tapisRaie: ['#ecdcb4', '#e2d0a4'],
};

/** Robe brune : variations pixel + mèches sombres ; `ventre` rangées claires en bas ; `bas` rangées foncées en bas (jambes). */
export function robeTex(cle: string, w: number, h: number, o: { ventre?: number; clair?: boolean; bas?: number; raie?: boolean } = {}) {
  return memo(`robe:${cle}:${w}x${h}:${o.ventre ?? 0}:${o.clair ? 1 : 0}:${o.bas ?? 0}:${o.raie ? 1 : 0}`, () =>
    pixelTexture(w, h, (x, y) => {
      const duBas = h - 1 - y;
      if (o.clair) return pioche(PAL_MULE.ventre, rnd(cle + 'v', x, y));
      if (duBas < (o.bas ?? 0)) return pioche(PAL_MULE.balzane, rnd(cle + 'z', x, y));
      if (duBas < (o.ventre ?? 0) - 0.5 + rnd(cle + 'e', x, 0) * 1.3) return pioche(PAL_MULE.ventre, rnd(cle + 'v', x, y));
      // raie de mulet : bande sombre au milieu du dos
      if (o.raie && Math.abs(x - (w - 1) / 2) < 1) return pioche(PAL_MULE.robeSombre, rnd(cle + 'r', x, y));
      if (rnd(cle + 's', x, Math.floor(y / 3)) > 0.88) return pioche(PAL_MULE.robeSombre, rnd(cle, x, y));
      if (rnd(cle, x, y) > 0.95) return PAL_MULE.robeClair;
      return pioche(PAL_MULE.robe, rnd(cle + 'f', x, y));
    }),
  );
}

export const FACE_L = 14;
export const FACE_H = 13;
/** Face avant de la tête : robe calme, tour des yeux clair (les yeux sont des pavés posés dessus), bas clair sous le chanfrein. */
export const faceTex = () =>
  memo('face', () =>
    pixelTexture(FACE_L, FACE_H, (x, y) => {
      const cx = Math.abs(x - 6.5);
      // lunettes claires autour des yeux (yeux : colonnes 1..5 et 8..12, rangées 4..8)
      if (y >= 3 && y <= 9 && cx >= 1 && cx <= 6.5) return pioche(PAL_MULE.farine, rnd('lun', x, y));
      if (y >= 10) return pioche(PAL_MULE.farine, rnd('bas', x, y));
      if (y === 0 && rnd('front', x, y) > 0.5) return PAL_MULE.robeSombre[0];
      return pioche(['#86603d', '#7d5536', '#8b6542'], rnd('face', x, y));
    }),
  );

/** Joue (côté de la tête) : robe, avec un œil rond dessiné (la mule vue de profil garde un regard). */
export const joueTex = (miroir: boolean) =>
  memo(`joue:${miroir}`, () =>
    pixelTexture(12, 13, (x0, y) => {
      const x = miroir ? 11 - x0 : x0; // x = 11 : vers l'avant
      if (rnd('joues', x, Math.floor(y / 3)) > 0.9) return pioche(PAL_MULE.robeSombre, rnd('joue', x, y));
      return pioche(PAL_MULE.robe, rnd('jouef', x, y));
    }),
  );

/**
 * Œil (pavé posé sur la face) : 6 × 6 pixels. `petite` : pupille minuscule (yeux exorbités) ;
 * gx : −1 regarde vers −X du perso, +1 vers +X ; gy : +1 en haut, −1 en bas.
 */
export function oeilTex(petite: boolean, gx: number, gy: number) {
  return memo(`oeil:${petite ? 1 : 0}:${gx}:${gy}`, () =>
    pixelTexture(6, 6, (x, y) => {
      if (petite) {
        const px = 2 + gx, py = 2 - gy;
        if (x >= px && x < px + 2 && y >= py && y < py + 2) return PAL_MULE.pupille;
        // liseré : l'œil exorbité se découpe sur la robe claire
        if (x === 0 || x === 5 || y === 0 || y === 5) return (x === 0 || x === 5) && (y === 0 || y === 5) ? PAL_MULE.trait : '#d9d2c4';
        return PAL_MULE.blanc;
      }
      const px = (gx > 0 ? 3 : gx < 0 ? 0 : 1.5) , py = 1 - gy;
      if (x >= px && x < px + 3 && y >= py && y < py + 4) {
        if (x === Math.ceil(px) && y === py + 1) return PAL_MULE.reflet;
        if (x === Math.ceil(px) + 1 && y === py + 3) return '#4a3226';
        return PAL_MULE.pupille;
      }
      if (y === 0) return PAL_MULE.trait; // cils
      return PAL_MULE.blanc;
    }),
  );
}

/** Avant du museau (10 × 9) : farine claire, lèvre sombre en bas ; les naseaux sont des pavés posés dessus. */
export const museauTex = () =>
  memo('museau', () =>
    pixelTexture(10, 9, (x, y) => {
      if (y === 8 && x >= 2 && x <= 7) return '#8a6a4c';
      if (y >= 6 && rnd('mzg', x, y) > 0.75) return '#cdb898';
      return pioche(PAL_MULE.farine, rnd('mz', x, y));
    }),
  );
export const museauCoteTex = () =>
  memo('museauCote', () =>
    pixelTexture(9, 9, (x, y) => {
      return pioche(PAL_MULE.farine, rnd('mzc', x, y));
    }),
  );
/** Intérieur de la gueule (dessus de la mâchoire) : langue rose sur fond rouge sombre, dents devant. */
export const gueuleTex = () =>
  memo('gueule', () =>
    pixelTexture(8, 8, (x, y) => {
      if (y >= 6) return x % 2 ? PAL_MULE.dent : '#e2d6b8';
      if (x >= 2 && x <= 5 && y >= 1) return PAL_MULE.langue;
      return PAL_MULE.gueule;
    }),
  );
/** Devant de la mâchoire : une rangée de grosses dents sur la lèvre claire. */
export const machoireTex = () =>
  memo('machoire', () => pixelTexture(8, 3, (x, y) => (y === 0 ? (x % 2 ? PAL_MULE.dent : '#e2d6b8') : pioche(PAL_MULE.farine, rnd('mch', x, y)))));

/** Oreille : dedans rose bordé de robe (face avant), dos brun à pointe sombre. */
export const oreilleTex = (dedans: boolean) =>
  memo(`oreille:${dedans}`, () =>
    pixelTexture(4, 12, (x, y) => {
      if (y <= 1) return pioche(PAL_MULE.crin, rnd('orp', x, y));
      if (dedans && x >= 1 && x <= 2 && y >= 3 && y <= 10) return pioche(PAL_MULE.oreilleDedans, rnd('ord', x, y));
      return pioche(PAL_MULE.robe, rnd('or', x, y));
    }),
  );

export const crinTex = () => memo('crin', () => pixelTexture(4, 8, (x, y) => (rnd('crh', x, y) > 0.85 ? '#4a3323' : pioche(PAL_MULE.crin, rnd('cr', x, y)))));
export const sabotTex = () => memo('sabot', () => pixelTexture(5, 3, (x, y) => (y === 0 ? '#4a4038' : pioche(PAL_MULE.sabot, rnd('sb', x, y)))));

/** Bois du bât : planches claires avec fil et quelques nœuds. `fil` : 0 = rainures horizontales, 1 = verticales. */
export const boisTex = (cle: string, w: number, h: number, fil: 0 | 1 = 0) =>
  memo(`bois:${cle}:${w}x${h}:${fil}`, () =>
    pixelTexture(w, h, (x, y) => {
      const a = fil ? x : y, b = fil ? y : x;
      if (rnd(cle + 'n', x, y) > 0.965) return PAL_MULE.boisTrait;
      return pioche(PAL_MULE.bois, rnd(cle, 0, a) * 0.7 + rnd(cle + 'b', Math.floor(b / 4), a) * 0.3);
    }),
  );
export const cuirTex = () => memo('cuir', () => pixelTexture(4, 4, (x, y) => pioche(PAL_MULE.cuir, rnd('cuir', x, y))));

/** Tapis de bât : rouge passé à raies crème (la tache de couleur du personnage). */
export const tapisTex = (w: number, h: number, vertical = false) =>
  memo(`tapis:${w}x${h}:${vertical}`, () =>
    pixelTexture(w, h, (x, y) => {
      const k = vertical ? y : x;
      const bord = vertical ? h - 1 - y : Math.min(x, w - 1 - x);
      if (vertical && bord === 0) return x % 2 ? PAL_MULE.tapisRaie[0] : PAL_MULE.tapis[1]; // franges
      if (k % 6 === 2 || k % 6 === 3) return pioche(PAL_MULE.tapisRaie, rnd('tpr', x, y));
      return pioche(PAL_MULE.tapis, rnd('tp', x, y));
    }),
  );

/** Caisse de bois bouche-trou (tests) : planches, cadre plus sombre, trous d'aération. */
export const caisseTex = (w: number, h: number, dessus = false) =>
  memo(`caisse:${w}x${h}:${dessus}`, () =>
    pixelTexture(w, h, (x, y) => {
      const bord = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (bord === 0) return '#8f6a3a';
      if (bord === 1) return '#a67d47';
      if (!dessus && y === 3 && x % 2 === 1 && x > 3 && x < w - 4) return '#4a321c'; // rangée de trous d'aération
      if (!dessus && (x === Math.floor(w / 3) || x === Math.floor((2 * w) / 3))) return '#b0864c'; // joints des planches
      if (y % 5 === 2) return '#b98e55';
      return pioche(['#d9b47a', '#cfa96e', '#e0bd85'], rnd('cs', Math.floor(x / 3), y));
    }),
  );
