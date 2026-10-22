import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits des trois tenues de la vidéo 5 « le pont de Londres » (dessinés en code, mis en cache) :
//   'acheteur'        homme d'affaires américain de 1968 : costume bleu ciel ouvert sur une chemise blanche, cravate rouge
//                     (la cravate elle-même est un pavé qui ballotte : voir pontTenue.tsx), santiags, chapeau de cow-boy crème
//   'gentleman'       Londonien : veston noir boutonné, œillet rouge à la boutonnière, pantalon gris rayé, chapeau melon
//   'ouvrierChantier' salopette de jean sur une chemise à carreaux, grosses chaussures, casque de chantier
//                     (3 variantes `ouvrierChantier:<0..2>` tirées de la graine : une équipe n'est pas faite de clones)
// Les têtes (peau, cheveux, visage) restent dessinées par textures.ts, d'après les palettes PAL de ces tenues.

export type TenuePont = 'acheteur' | 'gentleman' | 'ouvrierChantier';
export const TENUES_PONT: TenuePont[] = ['acheteur', 'gentleman', 'ouvrierChantier'];
export const estChantier = (t: string) => t === 'ouvrierChantier' || t.startsWith('ouvrierChantier:');
export const estTenuePont = (t: string) => t === 'acheteur' || t === 'gentleman' || estChantier(t);
/** Variante (0..2) d'une clé d'ouvrier de chantier. */
export const varianteChantier = (t: string): number => (Number(t.split(':')[1] ?? 0) || 0) % 3;
/** Clé de texture d'un ouvrier de chantier d'après sa graine (toujours la même pour une graine). */
export function cleChantier(graine: string): `ouvrierChantier:${number}` {
  if (graine === '0' || graine === '1' || graine === '2') return `ouvrierChantier:${Number(graine)}`; // variante imposée
  let a = 2166136261;
  for (let i = 0; i < graine.length; i++) {
    a ^= graine.charCodeAt(i);
    a = Math.imul(a, 16777619);
  }
  a ^= a >>> 13;
  a = Math.imul(a, 2246822507);
  return `ouvrierChantier:${((a >>> 0) % 3 + 3) % 3}`;
}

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

// ——— Couleurs ———
/** Costume bleu ciel de l'acheteur (il se détache du granit gris comme de la roche rouge). */
export const COSTUME = {
  tons: ['#74b2e2', '#6dabdc', '#7cb9e6'],
  ombre: '#4f8bbd',
  revers: '#98c9ee',
  clair: '#a5d2f2',
  pantalon: ['#6ba8d8', '#64a1d2', '#72afdc'],
  pli: '#4a83b3',
  chemise: ['#fbfaf5', '#f4f2ea', '#ffffff'],
  chemiseOmbre: '#d9d8cf',
  cravate: ['#d5281f', '#c81f18', '#e03327'],
  cravateOmbre: '#96130f',
  ceinture: '#5a3418',
  boucle: '#e6c04c',
  botte: ['#8a4d22', '#7d441d', '#955628'],
  botteOmbre: '#4f2a10',
  pochette: '#ffffff',
};
/** Veston noir et pantalon rayé du gentleman. */
export const VESTON = {
  tons: ['#23252b', '#1e2025', '#282b32'],
  revers: '#3b3f48',
  ombre: '#14151a',
  bouton: '#8a8f99',
  chemise: ['#f7f6f1', '#efede6'],
  cravate: ['#7e858f', '#8b929c'],
  oeillet: ['#e0352b', '#b71f1a'],
  pantalon: ['#5d616b', '#575b65', '#63676f'],
  rayure: '#868b95',
  soulier: ['#17181c', '#1d1f24'],
  reflet: '#5a5e68',
  guetre: '#d9d7cf',
};
/** Ouvrier de chantier : jean de la salopette, carreaux de la chemise (3 variantes), cuir des chaussures. */
export const CHANTIER = {
  jean: ['#35558c', '#3b5d96', '#304f82'],
  jeanPli: '#243f6c',
  couture: '#e0b24a',
  bouton: '#d9b54a',
  chemises: [
    { base: '#c53a2e', fonce: '#2b2124', mi: '#7d2a26' },
    { base: '#5d9a4e', fonce: '#1f3a26', mi: '#3b6a38' },
    { base: '#e3b23c', fonce: '#4a3414', mi: '#a57a26' },
  ],
  cuir: ['#b07a3a', '#a57034', '#ba8442'],
  semelle: '#2c2016',
  casques: [
    { tons: ['#f4c531', '#efbe28', '#f8cd3f'], ombre: '#c9951a', clair: '#fde27a' },
    { tons: ['#f3f0e6', '#ebe8dc', '#faf8f0'], ombre: '#c4c0b0', clair: '#ffffff' },
    { tons: ['#ee8a2a', '#e88122', '#f29436'], ombre: '#b9601a', clair: '#fbb469' },
  ],
};

const costume = (k: string, x: number, y: number) => (rnd(k, x, y) > 0.94 ? COSTUME.clair : pick(COSTUME.tons, rnd(k + 't', x, y)));
const veston = (k: string, x: number, y: number) => (rnd(k, x, y) > 0.95 ? VESTON.revers : pick(VESTON.tons, rnd(k + 't', x, y)));
const rayures = (k: string, x: number, y: number) => (x % 3 === 1 ? VESTON.rayure : pick(VESTON.pantalon, rnd(k, x, y)));
const jean = (k: string, x: number, y: number) => pick(CHANTIER.jean, rnd(k, x, y));
/** Gros carreaux de bûcheron (2 × 2 pixels). */
const carreaux = (v: number, x: number, y: number) => {
  const c = CHANTIER.chemises[v];
  const a = (x >> 1) % 2, b = (y >> 1) % 2;
  return a && b ? c.fonce : a || b ? c.mi : c.base;
};

export type HabitsPont = {
  torse: Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
  manche: THREE.Texture;
  avantBras: THREE.Texture;
  cuisse: Record<'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz', THREE.Texture>;
  tibia: THREE.Texture;
  chaussure: Record<'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz', THREE.Texture>;
  /** tissu uni de la veste (basques, pans) ou du jean */
  tissu: THREE.Texture;
};

type Peau = { peau: string[]; peauOmbre: string };

function torseAvant(t: string, peau: Peau): THREE.Texture {
  return pixelTexture(14, 16, (x, y) => {
    if (t === 'acheteur') {
      // veste ouverte sur la chemise blanche ; la cravate est un pavé à part (on ne dessine que le nœud) ; ceinture à grosse boucle dorée
      if (x >= 5 && x <= 8) {
        if (y === 0 && (x === 6 || x === 7)) return peau.peauOmbre;
        if (y === 0) return COSTUME.chemise[2]; // pointes du col
        if (y === 1 && (x === 6 || x === 7)) return COSTUME.cravateOmbre; // nœud
        if (y === 13) return x === 6 || x === 7 ? COSTUME.boucle : COSTUME.ceinture;
        if (y >= 14) return x === 6 ? COSTUME.pli : pick(COSTUME.pantalon, rnd('aap', x, y));
        if (x === 7 && y % 3 === 1) return COSTUME.chemiseOmbre; // boutons
        return x === 5 && y > 6 ? COSTUME.chemiseOmbre : pick(COSTUME.chemise, rnd('aac', x, y));
      }
      if (x === 4 || x === 9) return y <= 7 ? COSTUME.revers : COSTUME.ombre; // revers puis bord de la veste
      if ((x === 3 || x === 10) && y <= 4) return y === 4 ? COSTUME.ombre : COSTUME.revers;
      if ((x === 11 || x === 12) && y === 5) return COSTUME.pochette;
      if ((x === 11 || x === 12) && y === 6) return COSTUME.ombre;
      if (y === 11 && (x <= 2 || x >= 11)) return COSTUME.ombre; // rabat de poche
      return costume('aa', x, y);
    }
    if (t === 'gentleman') {
      // veston noir boutonné : petit V de chemise, cravate gris perle, œillet rouge à la boutonnière, deux boutons
      const demi = 2.6 - y * 0.55;
      if (y <= 4 && Math.abs(x - 6.5) < demi) {
        if (y === 0 && (x === 6 || x === 7)) return peau.peauOmbre;
        if (x === 6 || x === 7) return y === 1 ? VESTON.cravate[0] : pick(VESTON.cravate, rnd('gac', x, y));
        return pick(VESTON.chemise, rnd('gach', x, y));
      }
      if (y <= 6 && Math.abs(Math.abs(x - 6.5) - (demi + 0.6)) < 0.6) return VESTON.revers;
      if ((x === 10 || x === 11) && (y === 3 || y === 4)) return y === 4 && x === 11 ? VESTON.oeillet[1] : VESTON.oeillet[0];
      if (x === 7 && (y === 8 || y === 11)) return VESTON.bouton;
      if (x === 6 && y >= 6) return VESTON.ombre; // croisure
      if (y === 12 && (x <= 3 || x >= 10)) return VESTON.revers; // rabat de poche
      return veston('ga', x, y);
    }
    // ouvrier de chantier : bavette de jean, bretelles à boutons de laiton, poche à surpiqûre dorée
    const v = varianteChantier(t);
    if (y <= 4 && (x === 3 || x === 4 || x === 9 || x === 10)) return y === 4 ? CHANTIER.bouton : x === 3 || x === 10 ? CHANTIER.jeanPli : jean('cb', x, y);
    if (y >= 5 && x >= 2 && x <= 11) {
      if (y === 5 || x === 2 || x === 11) return CHANTIER.couture;
      if (y >= 7 && y <= 10 && x >= 5 && x <= 8 && (y === 7 || y === 10 || x === 5 || x === 8)) return CHANTIER.couture;
      if (y >= 14) return x === 6 || x === 7 ? CHANTIER.jeanPli : jean('cj', x, y);
      return jean('cj', x, y);
    }
    if (y >= 13) return jean('cj2', x, y);
    if (y === 0 && (x === 6 || x === 7)) return peau.peauOmbre;
    if (y <= 1 && (x === 5 || x === 8)) return CHANTIER.chemises[v].fonce; // col
    return carreaux(v, x, y);
  });
}
function torseCote(t: string): THREE.Texture {
  return pixelTexture(8, 16, (x, y) => {
    if (t === 'acheteur') return x === 4 && y >= 2 ? COSTUME.ombre : y === 11 && x >= 2 && x <= 6 ? COSTUME.ombre : costume('ac', x, y);
    if (t === 'gentleman') return x === 4 && y >= 2 ? VESTON.ombre : veston('gc', x, y);
    return y >= 10 ? (x === 4 ? CHANTIER.couture : jean('cc', x, y)) : carreaux(varianteChantier(t), x + 1, y);
  });
}
function torseArriere(t: string): THREE.Texture {
  return pixelTexture(14, 16, (x, y) => {
    if (t === 'acheteur') return y <= 1 && x >= 4 && x <= 9 ? COSTUME.revers : (x === 6 || x === 7) && y >= 3 ? (x === 6 ? COSTUME.ombre : costume('ar', x, y)) : y === 4 ? COSTUME.ombre : costume('ar', x, y);
    if (t === 'gentleman') return y <= 1 && x >= 4 && x <= 9 ? VESTON.revers : x === 6 && y >= 9 ? VESTON.ombre : veston('gr', x, y);
    const v = varianteChantier(t);
    // bretelles croisées dans le dos, haut de la salopette
    if (y >= 9) return y === 9 ? CHANTIER.couture : jean('cr', x, y);
    if (x === 3 + Math.floor(y * 0.8) || x === 10 - Math.floor(y * 0.8) || x === 4 + Math.floor(y * 0.8) || x === 9 - Math.floor(y * 0.8)) return jean('crb', x, y);
    return carreaux(v, x, y);
  });
}
function torseDessus(t: string, peau: Peau): THREE.Texture {
  return pixelTexture(14, 8, (x, y) => {
    const cou = x >= 5 && x <= 8 && y >= 2 && y <= 5;
    if (t === 'acheteur') return cou ? COSTUME.chemise[1] : costume('ad', x, y);
    if (t === 'gentleman') return cou ? VESTON.chemise[1] : veston('gd', x, y);
    if (cou) return peau.peauOmbre;
    return x === 3 || x === 4 || x === 9 || x === 10 ? jean('cd', x, y) : carreaux(varianteChantier(t), x, y);
  });
}

/** Tous les habits d'une tenue du pont (clé : 'acheteur', 'gentleman', 'ouvrierChantier' ou 'ouvrierChantier:<v>'). */
export function habitsPont(t: string, peau: Peau): HabitsPont {
  const T = (nom: string, make: () => THREE.Texture) => memo(`${nom}:${t}`, make);
  const v = varianteChantier(t);
  const a = t === 'acheteur', g = t === 'gentleman';
  const cote = T('tc', () => torseCote(t));
  const bassin = T('bas', () => pixelTexture(14, 8, (x, y) => (a ? pick(COSTUME.pantalon, rnd('ab', x, y)) : g ? rayures('gb', x, y) : jean('cbs', x, y))));
  const cuisse = T('cui', () =>
    pixelTexture(6, 8, (x, y) => {
      if (a) return x === 2 ? COSTUME.pli : pick(COSTUME.pantalon, rnd('acu', x, y));
      if (g) return rayures('gcu', x, y);
      return x === 0 ? CHANTIER.couture : y === 6 && x >= 2 ? CHANTIER.jeanPli : jean('ccu', x, y); // surpiqûre, genou usé
    }),
  );
  const tibia = T('tib', () =>
    pixelTexture(6, 6, (x, y) => {
      if (a) return y >= 4 ? (y === 4 ? COSTUME.botteOmbre : pick(COSTUME.botte, rnd('ati', x, y))) : x === 2 ? COSTUME.pli : pick(COSTUME.pantalon, rnd('atp', x, y));
      if (g) return y >= 4 ? VESTON.guetre : rayures('gti', x, y); // guêtres claires sur les souliers
      return y >= 4 ? (y === 4 ? CHANTIER.jeanPli : pick(CHANTIER.cuir, rnd('cti', x, y))) : x === 0 ? CHANTIER.couture : jean('ctj', x, y); // revers du jean sur la chaussure
    }),
  );
  const chausDessus = T('chd', () =>
    pixelTexture(6, 8, (x, y) => {
      if (a) return y >= 6 ? ((x === 2 || x === 3) && y === 7 ? COSTUME.boucle : COSTUME.botteOmbre) : (x === 1 || x === 4) && y >= 2 ? COSTUME.botteOmbre : pick(COSTUME.botte, rnd('ach', x, y)); // santiag : bout ferré, piqûres
      if (g) return y <= 2 ? VESTON.guetre : (x === 2 || x === 3) && y === 5 ? VESTON.reflet : pick(VESTON.soulier, rnd('gch', x, y));
      return y >= 6 ? CHANTIER.semelle : (x === 2 || x === 3) && y % 2 === 1 && y < 5 ? '#e9dfc4' : pick(CHANTIER.cuir, rnd('cch', x, y));
    }),
  );
  const chausCote = T('chc', () => pixelTexture(6, 2, (x, y) => (a ? (y === 1 ? COSTUME.botteOmbre : COSTUME.botte[0]) : g ? (y === 1 ? '#0c0d10' : VESTON.soulier[0]) : y === 1 ? CHANTIER.semelle : CHANTIER.cuir[0])));
  return {
    torse: { pz: T('ta', () => torseAvant(t, peau)), nz: T('tr', () => torseArriere(t)), px: cote, nx: cote, py: T('td', () => torseDessus(t, peau)), ny: bassin },
    manche: T('man', () => pixelTexture(5, 8, (x, y) => (a ? (y === 7 ? COSTUME.ombre : costume('am', x, y)) : g ? (y === 7 ? VESTON.ombre : veston('gm', x, y)) : carreaux(v, x + 1, y)))),
    avantBras: T('avb', () =>
      pixelTexture(5, 5, (x, y) => {
        if (a) return y === 4 ? COSTUME.chemise[2] : y === 3 ? COSTUME.ombre : costume('aab', x, y); // manchette blanche qui dépasse
        if (g) return y === 4 ? VESTON.chemise[0] : y === 3 ? VESTON.ombre : veston('gab', x, y);
        return y <= 1 ? (y === 1 ? CHANTIER.chemises[v].fonce : CHANTIER.chemises[v].mi) : pick(peau.peau, rnd('cab' + t, x, y)); // manche roulée au coude
      }),
    ),
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    tissu: T('tis', () => pixelTexture(8, 8, (x, y) => (a ? costume('ati2', x, y) : g ? veston('gti2', x, y) : jean('cti2', x, y)))),
  };
}

/** Petit grain de pixels uni (coiffes, parapluie) : une texture par jeu de tons. */
export function grainTex(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`grain:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('gr' + cle, x, y))));
}
/** Calotte d'une coiffe (16 × h) : tons, liseré clair en haut, ruban (2 rangées) en bas si `ruban`. */
export function calotteTex(cle: string, tons: string[], clair: string, h: number, ruban?: [string, string]): THREE.Texture {
  return memo(`calotte:${cle}:${h}`, () =>
    pixelTexture(16, h, (x, y) => {
      if (ruban && y >= h - 2) return y === h - 2 ? ruban[0] : ruban[1];
      if (y === 0) return clair;
      return pick(tons, rnd('ca' + cle, x, y));
    }),
  );
}
/** Bord d'une coiffe vu de dessus (liseré foncé au bord). */
export function bordTex(cle: string, tons: string[], ombre: string, clair: string, n = 24): THREE.Texture {
  return memo(`bord:${cle}:${n}`, () =>
    pixelTexture(n, n, (x, y) => {
      const e = Math.min(x, y, n - 1 - x, n - 1 - y);
      return e === 0 ? ombre : e === 1 ? clair : pick(tons, rnd('bo' + cle, x, y));
    }),
  );
}

/** Chapeau de cow-boy crème de l'acheteur, melon noir du gentleman, parapluie. */
export const STETSON = { tons: ['#f1e8cf', '#ebe1c5', '#f6eeda'], ombre: '#cfc19a', clair: '#fffaf0', dessous: ['#d9cca6', '#d2c49c'], ruban: ['#9c3a22', '#7a2a17'] as [string, string], boucle: '#e6c04c' };
export const MELON = { tons: ['#202227', '#1b1d21', '#25282e'], ombre: '#101114', clair: '#3d414a', ruban: ['#30333a', '#0d0e10'] as [string, string] };
export const PARAPLUIE_TONS = { toile: ['#1c1d22', '#23252b', '#17181c'], pli: '#34373f', bois: ['#8a5a2c', '#7c4f25', '#966435'], metal: '#c9ccd2' };
