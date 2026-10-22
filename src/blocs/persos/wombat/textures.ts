import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';
import { GW } from './poses';
import type { Bouche, FormeOeil } from './poses';

// Textures pixel du wombat (dessinées en code, une texture par clé). Densité : 1 pixel ≈ 0,025 unité.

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

export const PAL_WOMBAT = {
  // pelage brun-gris chaud
  pelage: ['#8f7662', '#866e5b', '#977d69', '#8a725f'],
  sombre: ['#6f5a4a', '#675343', '#77614f'],
  dos: ['#7f6855', '#796350', '#85705c', '#7c6653'],
  clair: '#a88e79',
  ventre: ['#b59c85', '#ad947d', '#bda48d'],
  museau: ['#b59d86', '#ad957e', '#bda58e'],
  truffe: ['#3a2824', '#33231f', '#402d28'],
  truffeReflet: '#8d736c',
  narine: '#1c1210',
  oreilleDedans: ['#cf9f90', '#c59485'],
  patte: ['#6b5747', '#63503f', '#73604e'],
  griffe: '#2f2420',
  paupiere: '#7f6855',
  sourcil: '#4c3b30',
  pupille: '#140d0b',
  iris: '#3a2619',
  blanc: '#f5eee2',
  reflet: '#ffffff',
  trait: '#3b2a22',
  gueule: '#7c2b2e',
  langue: '#e58c94',
  dent: '#f8f0dd',
  rouge: '#ea6f66',
  herbe: ['#c9bf62', '#b3b455', '#d8cc7a', '#96a849'],
  note: '#fff4c2',
};

/** Pelage : aplat calme, quelques mèches sombres et pixels clairs ; `ventre` rangées claires en bas ; `dos` rangées sombres en haut. */
export function pelageTex(cle: string, w: number, h: number, o: { ventre?: number; dos?: number; clair?: boolean; sombre?: boolean } = {}) {
  return memo(`pel:${cle}:${w}x${h}:${o.ventre ?? 0}:${o.dos ?? 0}:${o.clair ? 1 : 0}:${o.sombre ? 1 : 0}`, () =>
    pixelTexture(w, h, (x, y) => {
      const duBas = h - 1 - y;
      if (o.clair) return pioche(PAL_WOMBAT.ventre, rnd(cle + 'v', x, y));
      if (o.sombre) return pioche(PAL_WOMBAT.sombre, rnd(cle + 'd', x, y));
      if (duBas < (o.ventre ?? 0) - 0.6 + rnd(cle + 'e', x, 0) * 1.4) return pioche(PAL_WOMBAT.ventre, rnd(cle + 'v', x, y));
      if (y < (o.dos ?? 0) - 0.6 + rnd(cle + 'h', x, 0) * 1.4) return rnd(cle + 'dm', x, y) > 0.93 ? PAL_WOMBAT.sombre[0] : pioche(PAL_WOMBAT.dos, rnd(cle + 'd', Math.floor(x / 2), Math.floor(y / 2)));
      // mèches : petits traits verticaux de 2 pixels, rares
      if (rnd(cle + 's', x, Math.floor(y / 2)) > 0.93) return pioche(PAL_WOMBAT.sombre, rnd(cle, x, y));
      if (rnd(cle + 'c', x, y) > 0.955) return PAL_WOMBAT.clair;
      return pioche(PAL_WOMBAT.pelage, rnd(cle + 'f', Math.floor(x / 2), Math.floor(y / 2)));
    }),
  );
}

export const FACE_L = 20;
export const FACE_H = 16;
/** Face avant de la tête : pelage calme (les yeux, les sourcils, les joues et le museau sont des pavés posés dessus), bas plus clair. */
export const faceTex = () =>
  memo('face', () =>
    pixelTexture(FACE_L, FACE_H, (x, y) => {
      const cx = Math.abs(x - 9.5);
      if (y === 0 && rnd('front', x, y) > 0.4) return pioche(PAL_WOMBAT.sombre, rnd('fr', x, y));
      // un peu de clair sous le museau seulement : le visage reste un aplat calme où les yeux ressortent
      if (y >= 14 && cx < 6) return pioche(PAL_WOMBAT.ventre, rnd('masque', x, y));
      if (rnd('faces', x, y) > 0.96) return PAL_WOMBAT.clair;
      return pioche(PAL_WOMBAT.pelage, rnd('face', Math.floor(x / 2), Math.floor(y / 2)));
    }),
  );

/** Joue (côté de la tête) : pelage, bas clair vers l'avant. */
export const joueTex = (miroir: boolean) =>
  memo(`joue:${miroir}`, () =>
    pixelTexture(13, 16, (x0, y) => {
      const x = miroir ? 12 - x0 : x0; // x = 12 : vers l'avant
      if (y >= 11 && x >= 7 + (15 - y)) return pioche(PAL_WOMBAT.ventre, rnd('jouev', x, y));
      if (rnd('joues', x, Math.floor(y / 2)) > 0.93) return pioche(PAL_WOMBAT.sombre, rnd('joue', x, y));
      return pioche(PAL_WOMBAT.pelage, rnd('jouef', Math.floor(x / 2), Math.floor(y / 2)));
    }),
  );

/**
 * Œil (pavé posé sur la face), 6 × 6 pixels : grande pupille noire brillante, un liseré de blanc qui donne le regard.
 * gx : −1 vers −X du perso, +1 vers +X ; gy : +1 en haut, −1 en bas. 'joie' : arc ∧ ; 'plisse' : œil serré > <.
 */
export function oeilTex(forme: FormeOeil, gx: number, gy: number, miroir = false) {
  return memo(`oeil:${forme}:${gx}:${gy}:${miroir ? 1 : 0}`, () =>
    pixelTexture(6, 6, (x0, y) => {
      const x = miroir ? 5 - x0 : x0;
      if (forme === 'joie') {
        // arc de contentement : ∧ arrondi
        const arc = (y === 2 && x >= 1 && x <= 4) || (y === 3 && (x === 0 || x === 5)) || (y === 1 && x >= 2 && x <= 3);
        return arc ? PAL_WOMBAT.pupille : y >= 4 && x >= 1 && x <= 4 ? PAL_WOMBAT.clair : PAL_WOMBAT.paupiere;
      }
      if (forme === 'plisse') {
        // œil serré : chevron qui pointe vers le nez
        const d = Math.abs(y - 2.5);
        const trait = Math.abs(x - (4.5 - d * 1.8)) < 0.9;
        return trait ? PAL_WOMBAT.pupille : PAL_WOMBAT.paupiere;
      }
      // pupille 4 × 5 : au centre, un seul liseré de blanc de chaque côté (des yeux noirs, pas des yeux écarquillés)
      const px = 1 + gx, py = gy > 0 ? 0 : 1;
      if (gy < 0 && y <= 1) return y === 0 ? PAL_WOMBAT.trait : PAL_WOMBAT.paupiere; // regard baissé : la paupière suit
      if (x >= px && x < px + 4 && y >= py && y < py + 5) {
        if (x === px + 1 && y === py + 1) return PAL_WOMBAT.reflet;
        if (x === px + 1 && y === py + 2) return '#aebbd0';
        if (x === px + 2 && y === py + 4) return '#5a3f30';
        if (x === px + 3 && y === py + 3) return PAL_WOMBAT.iris;
        return PAL_WOMBAT.pupille;
      }
      if (y === 0 && gy <= 0) return PAL_WOMBAT.trait; // bord de la paupière
      return PAL_WOMBAT.blanc;
    }),
  );
}

/** Côté de l'œil (il fait le coin de la tête) : de profil, le wombat garde un regard. */
export function oeilCoteTex(forme: FormeOeil) {
  return memo(`oeilCote:${forme}`, () =>
    pixelTexture(3, 6, (x, y) => {
      if (forme !== 'rond') return y === 2 || (y === 3 && x === 0) ? PAL_WOMBAT.pupille : PAL_WOMBAT.paupiere;
      if (y === 0) return PAL_WOMBAT.trait;
      if (x === 1 && y === 2) return PAL_WOMBAT.reflet;
      return PAL_WOMBAT.pupille;
    }),
  );
}

/** Avant du museau (11 × 5) : pelage clair ; sous la truffe (pavé posé dessus), le petit trait de la bouche. */
export const museauTex = (bouche: Bouche) =>
  memo(`museau:${bouche}`, () =>
    pixelTexture(11, 5, (x, y) => {
      const T = PAL_WOMBAT.trait;
      if (bouche === 'o') {
        if (y >= 3 && x >= 4 && x <= 6) return x === 5 && y === 4 ? PAL_WOMBAT.gueule : T;
      } else {
        if (y === 3 && x === 5) return T;
        if (bouche === 'neutre' && y === 4 && x >= 4 && x <= 6) return T;
        if (bouche === 'sourire' && ((y === 4 && x >= 3 && x <= 7) || (y === 3 && (x === 2 || x === 8)))) return T;
        if (bouche === 'gene' && ((y === 4 && (x === 3 || x === 5 || x === 7)) || (y === 3 && (x === 4 || x === 6)))) return T;
      }
      return pioche(PAL_WOMBAT.museau, rnd('mz', x, y));
    }),
  );
export const museauCoteTex = () => memo('museauCote', () => pixelTexture(4, 5, (x, y) => pioche(PAL_WOMBAT.museau, rnd('mzc', x, y))));
/** Dessous de la lèvre du haut (palais sombre) et dessus de la mâchoire (langue rose, petites dents devant). */
export const palaisTex = () => memo('palais', () => pixelTexture(8, 4, () => PAL_WOMBAT.gueule));
export const langueTex = () =>
  memo('langue', () =>
    pixelTexture(9, 4, (x, y) => {
      // rangée 0 = vers le fond de la gueule ; rangée 3 = devant
      if (y === 3) return x >= 3 && x <= 5 ? PAL_WOMBAT.dent : PAL_WOMBAT.gueule;
      if (x >= 2 && x <= 6) return x === 4 && y < 2 ? '#d47b85' : PAL_WOMBAT.langue;
      return PAL_WOMBAT.gueule;
    }),
  );
export const machoireTex = () => memo('machoire', () => pixelTexture(10, 2, (x, y) => (y === 0 ? '#b09a84' : pioche(PAL_WOMBAT.museau, rnd('mch', x, y)))));

/** Truffe carrée : sombre, deux narines, un reflet en haut. */
export const truffeTex = () =>
  memo('truffe', () =>
    pixelTexture(6, 4, (x, y) => {
      if (y === 0 && (x === 1 || x === 2)) return PAL_WOMBAT.truffeReflet;
      if (y === 2 && (x === 1 || x === 4)) return PAL_WOMBAT.narine;
      return pioche(PAL_WOMBAT.truffe, rnd('tr', x, y));
    }),
  );
export const truffeDessusTex = () => memo('truffeDessus', () => pixelTexture(6, 2, (x, y) => (y === 0 && x >= 1 && x <= 3 ? PAL_WOMBAT.truffeReflet : pioche(PAL_WOMBAT.truffe, rnd('trd', x, y)))));

/** Petite oreille ronde : dedans rose bordé de pelage (face avant), dos brun. */
export const oreilleTex = (dedans: boolean) =>
  memo(`oreille:${dedans}`, () =>
    pixelTexture(5, 5, (x, y) => {
      if (dedans && x >= 1 && x <= 3 && y >= 1 && y <= 4) return pioche(PAL_WOMBAT.oreilleDedans, rnd('ord', x, y));
      if (y === 0) return pioche(PAL_WOMBAT.sombre, rnd('orp', x, y));
      return pioche(PAL_WOMBAT.pelage, rnd('or', x, y));
    }),
  );

/** Patte courte : pelage qui fonce vers le bas. */
export const patteTex = () =>
  memo('patte', () => pixelTexture(7, 8, (x, y) => (y >= 5 - rnd('pte', x, 0) * 1.5 ? pioche(PAL_WOMBAT.patte, rnd('pt', x, y)) : pioche(PAL_WOMBAT.pelage, rnd('ptf', x, y)))));
/** Pied : sombre, trois griffes devant ; dessous = coussinets roses (visibles quand il est assis). */
export const piedTex = (face: 'avant' | 'cote' | 'dessous') =>
  memo(`pied:${face}`, () =>
    pixelTexture(7, face === 'dessous' ? 8 : 2, (x, y) => {
      if (face === 'avant' && y === 1 && x % 2 === 1) return PAL_WOMBAT.griffe;
      if (face === 'dessous') {
        if (y >= 3 && y <= 6 && x >= 2 && x <= 4) return pioche(PAL_WOMBAT.oreilleDedans, rnd('cous', x, y));
        if (y === 1 && x % 2 === 1) return pioche(PAL_WOMBAT.oreilleDedans, rnd('cous', x, y));
      }
      return pioche(PAL_WOMBAT.patte, rnd('pd', x, y));
    }),
  );

// ————————————————————————————— planche en coupe (profil) —————————————————————————————
/** Résolution de la planche : pixels par unité, et cadre couvert (repère local : z du nez vers la croupe, y vers le haut). */
export const COUPE_PX = 80;
export const COUPE_CADRE = { zMax: 0.6, zMin: -0.6, yMax: 0.8, yMin: 0 };
export const COUPE_L = Math.round((COUPE_CADRE.zMax - COUPE_CADRE.zMin) * COUPE_PX);
export const COUPE_H = Math.round((COUPE_CADRE.yMax - COUPE_CADRE.yMin) * COUPE_PX);
export const PAL_COUPE = { contour: '#4a382d', lisere: '#a58a74', dedans: '#f6ead8', patteLoin: '#e2d2bb', oeil: '#17100d', truffe: '#3a2824', rose: '#d9a596' };

/** Silhouette de profil rasterisée depuis la géométrie du rig (mêmes cotes : la planche se superpose au wombat en volume). */
function masqueCoupe(oreilleLevee: boolean): { dedans: Uint8Array; loin: Uint8Array } {
  const W = COUPE_L, H = COUPE_H;
  const dedans = new Uint8Array(W * H), loin = new Uint8Array(W * H);
  // rectangles [zMin, zMax, yMin, yMax]
  const [, , TD] = GW.tete;
  const cz = GW.cou[2] + GW.teteC[2], cy = GW.cou[1] + GW.teteC[1];
  const corps: number[][] = [
    [-0.52, -0.14, 0.14, 0.66], // croupe
    [-0.55, -0.52, 0.2, 0.6], // arrondi de la croupe
    [-0.48, -0.18, 0.66, 0.705],
    [-0.2, 0.2, 0.14, 0.64], // thorax
    [-0.18, 0.16, 0.64, 0.68],
    [cz - TD / 2, cz + TD / 2, cy - 0.2, cy + 0.2], // tête
    [cz - TD / 2 + 0.04, cz + TD / 2 - 0.04, cy + 0.2, cy + 0.235],
    [cz + TD / 2, GW.nezZ, cy - 0.2, cy - 0.01], // museau
    [GW.nezZ - 0.02, GW.nezZ + 0.012, cy - 0.085, cy - 0.01], // truffe
    [cz - 0.07, cz - 0.01, cy + 0.18, cy + (oreilleLevee ? 0.31 : 0.29)], // oreille
    [GW.avantZ - 0.085, GW.avantZ + 0.085, 0.03, 0.19], // pattes proches
    [GW.avantZ - 0.09, GW.avantZ + 0.12, 0, 0.055],
    [GW.arriereZ - 0.085, GW.arriereZ + 0.085, 0.03, 0.19],
    [GW.arriereZ - 0.09, GW.arriereZ + 0.12, 0, 0.055],
  ];
  const pattesLoin: number[][] = [
    [GW.avantZ - 0.085 + 0.1, GW.avantZ + 0.085 + 0.1, 0.03, 0.19],
    [GW.avantZ - 0.09 + 0.1, GW.avantZ + 0.12 + 0.1, 0, 0.055],
    [GW.arriereZ - 0.085 + 0.1, GW.arriereZ + 0.085 + 0.1, 0.03, 0.19],
    [GW.arriereZ - 0.09 + 0.1, GW.arriereZ + 0.12 + 0.1, 0, 0.055],
  ];
  const peint = (m: Uint8Array, r: number[]) => {
    const x0 = Math.round((COUPE_CADRE.zMax - r[1]) * COUPE_PX), x1 = Math.round((COUPE_CADRE.zMax - r[0]) * COUPE_PX);
    const y0 = Math.round((COUPE_CADRE.yMax - r[3]) * COUPE_PX), y1 = Math.round((COUPE_CADRE.yMax - r[2]) * COUPE_PX);
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) m[y * W + x] = 1;
  };
  corps.forEach((r) => peint(dedans, r));
  pattesLoin.forEach((r) => peint(loin, r));
  // coins rabotés (deux passes) : une silhouette de planche, pas un empilement de rectangles
  for (const m of [dedans, loin])
    for (let passe = 0; passe < 3; passe++) {
      const src = m.slice();
      for (let y = 0; y < H - 1; y++)
        for (let x = 0; x < W; x++) {
          if (!src[y * W + x]) continue;
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < W && y + dy >= 0 && src[(y + dy) * W + x + dx]) n++;
          if (n <= 3) m[y * W + x] = 0;
        }
    }
  return { dedans, loin };
}

/** Planche de profil (nez à GAUCHE de la texture) : intérieur clair, liseré de pelage, contour net ; œil, truffe, oreille. */
export function coupeTex(clin: boolean, oreilleLevee: boolean) {
  return memo(`coupe:${clin ? 1 : 0}:${oreilleLevee ? 1 : 0}`, () => {
    const W = COUPE_L, H = COUPE_H;
    const { dedans, loin } = masqueCoupe(oreilleLevee);
    const dans = (m: Uint8Array, x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x] === 1;
    // distance au bord (jusqu'à 6 pixels) : contour, liseré, intérieur
    const bord = (m: Uint8Array, x: number, y: number, r: number) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1 && !dans(m, x + dx, y + dy)) return true;
      return false;
    };
    const cz = GW.cou[2] + GW.teteC[2], cy = GW.cou[1] + GW.teteC[1];
    const X = (z: number) => Math.round((COUPE_CADRE.zMax - z) * COUPE_PX), Y = (y: number) => Math.round((COUPE_CADRE.yMax - y) * COUPE_PX);
    const oeilX = X(cz + 0.07), oeilY = Y(cy + 0.07);
    return pixelTexture(W, H, (x, y) => {
      if (dans(dedans, x, y)) {
        if (bord(dedans, x, y, 2)) return PAL_COUPE.contour;
        // œil (5 × 5, reflet) ou paupière fermée
        const ex = x - oeilX, ey = y - oeilY;
        if (ex >= 0 && ex < 5 && ey >= 0 && ey < 5) {
          if (clin) return ey === 3 ? PAL_COUPE.contour : PAL_COUPE.dedans;
          if ((ex === 0 || ex === 4) && (ey === 0 || ey === 4)) return PAL_COUPE.dedans;
          return ex === 1 && ey === 1 ? '#ffffff' : PAL_COUPE.oeil;
        }
        // truffe pleine
        if (x < X(GW.nezZ - 0.045) && y >= Y(cy - 0.01) - 1 && y < Y(cy - 0.095)) return PAL_COUPE.truffe;
        // creux de l'oreille
        if (y < Y(cy + 0.24) - 1 && !bord(dedans, x, y, 4)) return PAL_COUPE.rose;
        if (bord(dedans, x, y, 5)) return PAL_COUPE.lisere;
        return PAL_COUPE.dedans;
      }
      if (dans(loin, x, y)) return bord(loin, x, y, 2) ? PAL_COUPE.contour : PAL_COUPE.patteLoin;
      return null;
    });
  });
}
