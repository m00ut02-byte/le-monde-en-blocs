import * as THREE from 'three';
import { pixelTexture, rnd } from '../../../kit/textures';

// Textures pixel des prédateurs (vidéo 16), dessinées en code et mises en cache. Rien au-dessus de #c8c4b8 (pas de
// blanc qui brûle). Ligne 0 = haut de la face.

const cache = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, faire: () => THREE.CanvasTexture) => {
  let t = cache.get(cle);
  if (!t) {
    t = faire();
    cache.set(cle, t);
  }
  return t;
};
const pioche = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

export const PAL_TREX = {
  dos: ['#4f4a2c', '#57512f', '#4a4429', '#5c5532'],
  raie: ['#2f2c1a', '#36321e'],
  flanc: ['#8a6a3a', '#946f3c', '#7e6234', '#9c7842'],
  ventre: ['#c2b28c', '#bcab84', '#c8b994'],
  museau: ['#6a5c36', '#72633a'],
  griffe: '#3a3024',
  dent: '#c8c0a8',
  palais: '#8a4848',
  langue: '#a85a5a',
  narine: '#221c12',
  plume: ['#7a4a26', '#8a5630', '#6a3e20'],
  sourcil: '#2c2818',
};
export const PAL_RAPTOR = {
  corps: ['#b4562a', '#bc5e2e', '#a84e26', '#c46632'],
  chevron: '#6e2c16',
  ventre: ['#d2bf98', '#cbb68e', '#c8b994'],
  aile: ['#8a2e1a', '#7c2816', '#962f1c'],
  bandeAile: '#2e1c14',
  pointe: '#c8b48a',
  peau: ['#8a6a4a', '#7e6044'],
  griffe: '#2a2018',
  bec: ['#6a4a34', '#73513a'],
  sourcil: '#3a1a0e',
};
export const PAL_LEZARD = {
  dos: ['#7a6440', '#86704a', '#6e5a38'],
  raie: '#c8a85a',
  queue: ['#2e8a9a', '#3496a6', '#287e8e'],
  ventre: ['#c2b488', '#b8aa7e'],
};

/** Peau à motifs : `dos` = face du dessus (rayures transversales), `flanc` = dégradé dos → flanc → ventre avec rayures. */
export function peauTex(cle: string, type: 'dos' | 'flanc' | 'ventre' | 'museau' | 'poitrail' | 'dessous', w = 12, h = 12, pal = PAL_TREX) {
  return memo(`trex:${cle}:${type}:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      const r = rnd(cle, Math.floor(x / 2), Math.floor(y / 2));
      if (type === 'dessous') {
        // dessous des sections : crème seulement en bande étroite au milieu, ocre puis rayé vers les flancs
        const bord = Math.abs(x + 0.5 - w / 2) / (w / 2);
        if (bord < 0.3) return pioche(pal.ventre, rnd(cle + 'v', x, y));
        if (bord < 0.55) return pioche(pal.flanc, rnd(cle + 'f', x, y));
        return (x + y) % 4 === 0 ? pioche(pal.raie, r) : pioche(pal.flanc, r);
      }
      if (type === 'poitrail') {
        // face avant : brun-olive rayé, crème seulement en bande étroite au centre (gorge) et en bas
        const bord = Math.abs(x + 0.5 - w / 2) / (w / 2);
        const v = y / h;
        if (bord < 0.26 && v > 0.22) return pioche(pal.ventre, rnd(cle + 'v', x, y));
        if (bord < 0.4 && v > 0.3) return pioche(pal.flanc, rnd(cle + 'f', x, y));
        if ((x + (y >> 1)) % 4 === 0) return pioche(pal.raie, r);
        return v < 0.3 ? pioche(pal.dos, r) : pioche(pal.flanc, rnd(cle + 'g', x, y));
      }
      if (type === 'ventre') return (y + x) % 5 === 0 ? pal.ventre[0] : pioche(pal.ventre, rnd(cle + 'v', x, y));
      if (type === 'museau') {
        if (rnd(cle + 'e', x, y) > 0.9) return pal.dos[0];
        return pioche(pal.museau, r);
      }
      if (type === 'dos') {
        // rayures sombres transversales (le long de x), irrégulières
        const bande = (y + Math.floor(rnd(cle + 'o', x >> 2, 0) * 2)) % 4 === 0;
        if (bande) return pioche(pal.raie, r);
        return pioche(pal.dos, r);
      }
      // flanc : 0..h : dos (35 %), flanc ocre (35 %), ventre (30 %), rayures verticales qui descendent du dos
      const v = y / h;
      const raie = (x + (y >> 2)) % 4 === 0 && v < 0.8 + 0.06 * rnd(cle + 'l', x, 0);
      if (v > 0.87 + 0.06 * (rnd(cle + 'b', x, 1) - 0.5)) return pioche(pal.ventre, rnd(cle + 'v', x, y));
      if (raie) return pioche(pal.raie, r);
      if (v < 0.42 + 0.08 * (rnd(cle + 'd', x, 2) - 0.5)) return pioche(pal.dos, r);
      return pioche(pal.flanc, r);
    }),
  );
}

/** Plumage du raptor : chevrons sombres, ventre crème en bas sur les flancs, pointes claires pour les ailes. */
export function plumeTex(cle: string, type: 'corps' | 'flanc' | 'ventre' | 'aile' | 'peau' | 'bec', w = 8, h = 8) {
  const P = PAL_RAPTOR;
  return memo(`rap:${cle}:${type}:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      const r = rnd(cle, x, y);
      if (type === 'ventre') return pioche(P.ventre, r);
      if (type === 'peau') return (x + y) % 3 === 0 ? P.peau[1] : P.peau[0];
      if (type === 'bec') return pioche(P.bec, r);
      if (type === 'aile') {
        // longues plumes : pointe crème en bas, bande sombre au-dessus, rachis
        if (y >= h - 1) return P.pointe;
        if (y === h - 2) return P.bandeAile;
        if (x % 3 === 0) return '#5e2012';
        return pioche(P.aile, r);
      }
      const v = y / h;
      if (type === 'flanc' && v > 0.66 + 0.1 * (rnd(cle + 'b', x, 0) - 0.5)) return pioche(P.ventre, r);
      // chevrons (petites plumes imbriquées)
      if ((y % 3 === 1 && (x + (y >> 1)) % 4 === 0) || (y % 3 === 2 && (x + (y >> 1)) % 4 === 1)) return P.chevron;
      return pioche(P.corps, r);
    }),
  );
}

export function lezardTex(type: 'dos' | 'flanc' | 'queue' | 'ventre') {
  const P = PAL_LEZARD;
  return memo(`lez:${type}`, () =>
    pixelTexture(8, 8, (x, y) => {
      const r = rnd('lz' + type, x, y);
      if (type === 'ventre') return pioche(P.ventre, r);
      if (type === 'queue') return y % 3 === 0 ? '#1e6a78' : pioche(P.queue, r);
      if (type === 'dos') return x === 3 || x === 4 ? P.raie : pioche(P.dos, r);
      return y === 2 ? P.raie : y >= 6 ? pioche(P.ventre, r) : pioche(P.dos, r);
    }),
  );
}

export type FormeOeil = 'rond' | 'grand' | 'plisse' | 'ferme' | 'feroce';

/**
 * Œil pixel 8 × 8 : sclère chaude, iris, pupille (fente verticale si `fente`), reflet, paupière couleur peau
 * (`ouv` 0…3). `gx` −1…1 = vers la GAUCHE de la texture… la caméra voit l'œil de face : gx > 0 = vers la droite de la face.
 */
export function oeilTex(forme: FormeOeil, ouv: number, gx: number, gy: number, iris: string, paupiere: string, fente = false) {
  const o = Math.max(0, Math.min(3, Math.round(ouv)));
  const ix = Math.max(-1, Math.min(1, Math.round(gx * 1.4)));
  const iy = Math.max(-1, Math.min(1, Math.round(gy * 1.4)));
  return memo(`oeil:${forme}:${o}:${ix}:${iy}:${iris}:${paupiere}:${fente ? 1 : 0}`, () =>
    pixelTexture(8, 8, (x, y) => {
      const coin = (x === 0 || x === 7) && (y === 0 || y === 7);
      if (coin) return paupiere;
      if (forme === 'ferme' || o === 0) return y === 4 ? '#1a140e' : paupiere;
      // paupière haute (plissé : couvre davantage ; féroce : en biais, plus basse côté intérieur)
      let couvert = 3 - o;
      if (forme === 'plisse') couvert = Math.max(couvert, 3);
      if (forme === 'feroce') couvert = Math.max(couvert, 2 + (x >= 4 ? 1 : 0));
      const bas = forme === 'plisse' ? 6 : 7;
      if (y < couvert || y > bas) return paupiere;
      if (y === couvert && couvert > 0) return '#1a140e';
      // iris 4 × 4 (grand : 5 × 5) qui suit le regard
      const n = forme === 'grand' ? 5 : 4;
      const x0 = Math.round((8 - n) / 2 + ix);
      const y0 = Math.max(couvert, Math.round((8 - n) / 2 - iy));
      if (x >= x0 && x < x0 + n && y >= y0 && y < y0 + n) {
        const lx = x - x0, ly = y - y0;
        if (lx === 0 && ly === 0) return '#c8c4b8';
        const pup = fente ? lx === Math.floor(n / 2) || (n === 5 && lx === 2) : lx >= 1 && lx <= n - 2 && ly >= 1 && ly <= n - 2;
        return pup ? '#120c08' : iris;
      }
      return '#c8c2ae';
    }),
  );
}
