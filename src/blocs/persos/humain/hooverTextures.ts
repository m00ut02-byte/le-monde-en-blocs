import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits et visages des personnages de la vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » (1931-1935), dessinés
// en code et mis en cache. Clés de texture : 'ouvrier1931:0..2', 'acrobate:0..2' (même homme que l'ouvrier de même
// variante, avec le baudrier), 'ingenieur1931'. La tête (peau, cheveux, yeux) est dessinée par textures.ts d'après
// PAL_HOOVER / palHoover ; les détails du visage (moustache, barbe de trois jours, taches de rousseur) par fondHoover.
// Ce fichier n'importe PAS textures.ts.

export type TenueHoover = 'ouvrier1931' | 'acrobate' | 'ingenieur1931';
export const TENUES_HOOVER: TenueHoover[] = ['ouvrier1931', 'acrobate', 'ingenieur1931'];
export const estTenueHoover = (t: string) => (TENUES_HOOVER as string[]).includes(t.split(':')[0]);

type Pal = { peau: string[]; peauOmbre: string; peauClair: string; joues: string; cheveux: string[]; sourcil: string; iris: string; barbe: string[] | null };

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

// ——— Carnations (hâlées : on est dans le désert) ———
const OUV0: Pal = { peau: ['#d99a6e', '#d29368', '#dfa276'], peauOmbre: '#b0734c', peauClair: '#e6b089', joues: '#d4705a', cheveux: ['#4a3020', '#553826', '#3f281a', '#5e402c'], sourcil: '#2e1c12', iris: '#4f6f8f', barbe: null };
const PEAUX_1931: Pal[] = [
  OUV0,
  // 1 : peau foncée, cheveux noirs, barbe de trois jours
  { ...OUV0, peau: ['#8f5e3e', '#88583a', '#986645'], peauOmbre: '#6c4329', peauClair: '#a87653', joues: '#a85a44', cheveux: ['#1b1614', '#221c19', '#161210', '#2a231f'], sourcil: '#100c0a', iris: '#3d2a1a' },
  // 2 : jeune roux, taches de rousseur, coups de soleil
  { ...OUV0, peau: ['#eeb894', '#e8b08c', '#f2c09d'], peauOmbre: '#cc8f6c', peauClair: '#f7cfb0', joues: '#ec7c6c', cheveux: ['#b0532a', '#bc5d31', '#a04824', '#c86a3a'], sourcil: '#7a3518', iris: '#4f86b8' },
];
export const PAL_HOOVER: Record<TenueHoover, Pal> = {
  ouvrier1931: OUV0,
  acrobate: OUV0,
  // ingénieur : pâle (il sort du bureau), cheveux bruns plaqués, fine moustache
  ingenieur1931: { peau: ['#f0c9a8', '#eac1a0', '#f4d0b2'], peauOmbre: '#cfa384', peauClair: '#f8dcc2', joues: '#ec9a8a', cheveux: ['#3a2a20', '#433126', '#33251b', '#4c382b'], sourcil: '#24180f', iris: '#4a6a3a', barbe: null },
};
/** Variante (0…2) d'une clé d'ouvrier ou d'acrobate de 1931 (0 pour l'ingénieur). */
export const varianteHoover = (cle: string) => (cle.startsWith('ingenieur') ? 0 : (Number(cle.split(':')[1] ?? 0) || 0) % 3);
/** Palette d'une clé de texture de la vidéo 10. */
export function palHoover(t: string): Pal {
  const n = t.split(':')[0];
  if (n === 'ingenieur1931') return PAL_HOOVER.ingenieur1931;
  return PEAUX_1931[varianteHoover(t)];
}
/** Clé de texture : ouvrier et acrobate ont 3 variantes (`variante` '0'…'2', sinon tirée de la graine). */
export function cleHoover(tenue: TenueHoover, variante?: string, graine = ''): string {
  if (tenue === 'ingenieur1931') return tenue;
  let h = 0;
  for (const ch of graine) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = variante && /^\d$/.test(variante) ? Number(variante) % 3 : h % 3;
  return `${tenue}:${n}`;
}

// ——— Détails du visage (16 × 16, x = 0 à gauche de l'écran) : null = laisser textures.ts dessiner ———
export function fondHoover(tenue: string, pal: Pal, x: number, y: number, _expr: string): string | null {
  if (!estTenueHoover(tenue)) return null;
  const n = tenue.split(':')[0];
  const k = `hf${tenue}`;
  if (n === 'ingenieur1931') {
    // cheveux plaqués, raie sur le côté ; fine moustache
    if (y <= 1) return x === 5 ? pal.peauOmbre : pick(pal.cheveux, rnd(k + 'h', x, y));
    if (y === 11 && x >= 5 && x <= 10) return x === 7 || x === 8 ? pal.peauOmbre : pal.cheveux[0];
    return null;
  }
  const v = varianteHoover(tenue);
  if (v === 0) {
    // moustache brune en brosse
    if (y === 11 && x >= 4 && x <= 11) return x === 7 || x === 8 ? pal.cheveux[3] : pal.cheveux[0];
    if (y === 12 && (x === 4 || x === 11)) return pal.cheveux[0];
  }
  if (v === 2) {
    const rousseur = (y === 9 || y === 10) && (x === 2 || x === 4 || x === 11 || x === 13 || (y === 10 && (x === 3 || x === 12)));
    if (rousseur) return '#d9845e';
    if (y === 9 && x >= 6 && x <= 9) return pal.joues; // coup de soleil sur le nez
  }
  // barbe de trois jours (sauf le jeune roux)
  if (v !== 2 && y >= 12 && (x + y) % 2 === 0 && rnd(k + 'bj', x, y) > (v === 1 ? 0.2 : 0.45)) return pal.peauOmbre;
  return null;
}

// ——— Habits ———
type Costume = {
  chemise: string[];
  chemiseOmbre: string;
  /** manches retroussées : avant-bras nus */
  retrousse?: boolean;
  /** salopette : bavette, bretelles, jambes */
  salopette?: string[];
  salopetteOmbre?: string;
  /** coutures surpiquées de la salopette */
  couture?: string;
  /** baudrier de toile (acrobate) */
  baudrier?: string[];
  gilet?: string[];
  giletOmbre?: string;
  cravate?: string;
  pantalon: string[];
  pantalonOmbre: string;
  ceinture?: string;
  bottes?: [string, string];
  chaussure: [string, string];
  bouton?: string;
};
const DENIM = ['#4f6a8c', '#4a6486', '#567293', '#46607f'];
const DENIM_F = ['#344a68', '#304562', '#3a5170', '#2c405b'];
const TOILE = ['#7a5a3a', '#735536', '#81613f', '#6c4f32'];
const SANGLE = ['#c9a868', '#c09f60', '#d2b272'];
const OUVRIERS: Costume[] = [
  { chemise: ['#9fb6cc', '#98afc5', '#a7bdd2'], chemiseOmbre: '#7389a0', retrousse: true, salopette: DENIM, salopetteOmbre: '#34485f', couture: '#c9a04a', pantalon: DENIM, pantalonOmbre: '#34485f', bottes: ['#3e2a1c', '#2a1c12'], chaussure: ['#3e2a1c', '#21160e'], bouton: '#d9b24a' },
  { chemise: ['#b0523c', '#a84d38', '#b85a43'], chemiseOmbre: '#7f3527', retrousse: true, salopette: TOILE, salopetteOmbre: '#4c3622', couture: '#d8c08a', pantalon: TOILE, pantalonOmbre: '#4c3622', bottes: ['#2e2016', '#1c130d'], chaussure: ['#2e2016', '#160f0a'], bouton: '#c9c4b8' },
  { chemise: ['#e6dcc4', '#dfd5bc', '#ece3cd'], chemiseOmbre: '#b8ab8e', retrousse: true, salopette: DENIM_F, salopetteOmbre: '#1f2e42', couture: '#c9a04a', pantalon: DENIM_F, pantalonOmbre: '#1f2e42', bottes: ['#4a321f', '#2f2014'], chaussure: ['#4a321f', '#25190f'], bouton: '#d9b24a' },
];
const INGENIEUR: Costume = { chemise: ['#f4f2ec', '#eeece5', '#f8f6f1'], chemiseOmbre: '#c9c5ba', gilet: ['#6a5e50', '#64584b', '#706456'], giletOmbre: '#463d33', cravate: '#7a2230', pantalon: ['#6a6862', '#64625c', '#706e68'], pantalonOmbre: '#45443f', ceinture: '#2a1c14', chaussure: ['#4a2e1c', '#2a1a0e'], bouton: '#2a2420' };
const costumeDe = (t: string): Costume => {
  const n = t.split(':')[0];
  if (n === 'ingenieur1931') return INGENIEUR;
  const c = OUVRIERS[varianteHoover(t)];
  return n === 'acrobate' ? { ...c, baudrier: SANGLE } : c;
};

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
/** Couleurs des pièces en relief (baudrier, bavette…). */
export type TonsHoover = { chemise: string[]; salopette: string[]; baudrier: string[]; gilet: string[]; cravate: string };
export type HabitsHoover = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces; tons: TonsHoover };
type Peau = { peau: string[]; peauOmbre: string; peauClair: string };

/** Tous les habits d'une clé de texture de la vidéo 10. */
export function habitsHoover(cleTex: string, peau: Peau): HabitsHoover {
  const C = costumeDe(cleTex);
  const T = (nom: string, w: number, h: number, paint: (x: number, y: number) => string) => memo(`hoo:${cleTex}:${nom}`, () => pixelTexture(w, h, paint));
  const k = cleTex;
  const ton = (l: string[], s: string, x: number, y: number) => pick(l, rnd(k + s, x, y));
  const chemise = (x: number, y: number) => ton(C.chemise, 'ch', x, y);
  const pant = (x: number, y: number) => ton(C.pantalon, 'pa', x, y);
  const salo = (x: number, y: number) => ton(C.salopette ?? C.pantalon, 'sa', x, y);
  const B = C.baudrier;
  // ——— devant du buste (14 × 16) ———
  const avant = T('ta', 14, 16, (x, y) => {
    if (B && (y === 12 || y === 13)) return x === 6 || x === 7 ? (y === 12 ? '#8a8a8a' : '#5a5a5a') : ton(B, 'bd', x, y); // ceinture du baudrier, boucle d'acier
    if (C.salopette) {
      if (y >= 12) return salo(x, y);
      // bavette (y 4…11, x 3…10) avec sa poche et ses coutures, bretelles jusqu'aux épaules
      const bav = y >= 4 && x >= 3 && x <= 10;
      if (bav) {
        if (y === 4 && (x === 3 || x === 10)) return C.bouton!;
        if (x === 3 || x === 10) return C.couture!;
        if (y >= 6 && y <= 8 && x >= 5 && x <= 8) return y === 6 ? C.couture! : ton(C.salopette, 'po', x, y); // poche
        return salo(x, y);
      }
      if (y < 4 && (x === 3 || x === 4 || x === 9 || x === 10)) return ton(C.salopette, 'br', x, y);
      if (y <= 1 && x >= 5 && x <= 8) return y === 0 ? C.chemiseOmbre : peau.peauOmbre; // col ouvert : un peu de peau
      return chemise(x, y);
    }
    // ingénieur : col blanc, cravate, gilet boutonné, ceinture
    if (y >= 14) return pant(x, y);
    if (y === 13) return x === 6 || x === 7 ? '#c9b07a' : C.ceinture!;
    if (y <= 1 && x >= 4 && x <= 9) return x === 6 || x === 7 ? C.cravate! : y === 0 ? C.chemiseOmbre : C.chemise[0];
    const gi = y >= 2 && !(y < 6 && x >= 5 && x <= 8);
    if (gi && C.gilet) {
      if ((x === 6 || x === 7) && y >= 6 && y % 2 === 0) return C.bouton!;
      if (y === 12) return C.giletOmbre!;
      if (y === 9 && (x === 2 || x === 3 || x === 10 || x === 11)) return C.giletOmbre!; // poches
      return ton(C.gilet, 'gi', x, y);
    }
    if ((x === 6 || x === 7) && y >= 2) return C.cravate!;
    return chemise(x, y);
  });
  const cote = T('tc', 8, 16, (x, y) => {
    if (B && (y === 12 || y === 13)) return ton(B, 'bc', x, y);
    if (C.salopette) {
      if (y >= 10) return salo(x, y);
      if (y === 9 && x >= 2 && x <= 5) return C.bouton!; // boutons de côté
      return chemise(x, y);
    }
    if (y >= 14) return pant(x, y);
    if (y === 13) return C.ceinture!;
    if (C.gilet && y >= 2) return x >= 2 && x <= 5 ? ton(C.gilet, 'gc', x, y) : chemise(x, y);
    return chemise(x, y);
  });
  const arriere = T('tr', 14, 16, (x, y) => {
    if (B && (y === 12 || y === 13)) return ton(B, 'br', x, y);
    if (C.salopette) {
      if (y >= 11) return salo(x, y);
      // bretelles croisées dans le dos
      const xb = Math.round(3 + (y * 7) / 11);
      if (x === xb || x === xb - 1 || x === 13 - xb || x === 14 - xb) return ton(C.salopette, 'bx', x, y);
      return chemise(x, y);
    }
    if (y >= 14) return pant(x, y);
    if (y === 13) return C.ceinture!;
    if (C.gilet && y >= 2) return y === 7 && x >= 4 && x <= 9 ? C.giletOmbre! : ton(C.gilet, 'gr', x, y);
    return chemise(x, y);
  });
  const dessus = T('td', 14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? peau.peauOmbre : C.salopette && (x === 3 || x === 4 || x === 9 || x === 10) ? ton(C.salopette, 'bd2', x, y) : chemise(x, y)));
  const bassin = T('bas', 14, 8, (x, y) => (C.salopette ? salo(x, y) : pant(x, y)));
  const manche = T('man', 5, 8, (x, y) => {
    if (C.retrousse && y >= 6) return y === 6 ? C.chemise[0] : C.chemiseOmbre; // manche roulée au-dessus du coude
    return y === 7 ? C.chemiseOmbre : chemise(x, y);
  });
  const avantBras = T('avb', 5, 5, (x, y) => {
    if (C.retrousse) return y === 0 ? C.chemise[1 % C.chemise.length] : y === 1 ? peau.peauOmbre : pick(peau.peau, rnd(k + 'pb', x, y));
    return y === 4 ? C.chemiseOmbre : chemise(x, y); // manches longues (ingénieur)
  });
  const cuisse = T('cui', 6, 8, (x, y) => {
    if (B && (y === 1 || y === 2)) return ton(B, 'bq', x, y); // tour de cuisse du baudrier
    if (C.salopette) return x === 0 || x === 5 ? C.salopetteOmbre! : salo(x, y);
    return x === 0 || x === 5 ? C.pantalonOmbre : pant(x, y);
  });
  const tibia = T('tib', 6, 6, (x, y) => {
    if (C.bottes) return y === 0 ? C.bottes[1] : (x === 0 || x === 5) && y > 1 ? C.bottes[1] : C.bottes[0];
    return y >= 5 ? C.pantalonOmbre : pant(x, y);
  });
  const chausDessus = T('chd', 6, 8, (x, y) => (y >= 6 ? C.chaussure[1] : (x === 2 || x === 3) && y >= 2 && y <= 4 && y % 2 === 0 ? C.chaussure[1] : C.chaussure[0]));
  const chausCote = T('chc', 6, 2, (_x, y) => (y === 1 ? C.chaussure[1] : C.chaussure[0]));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche,
    avantBras,
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    tons: { chemise: C.chemise, salopette: C.salopette ?? C.pantalon, baudrier: C.baudrier ?? SANGLE, gilet: C.gilet ?? C.chemise, cravate: C.cravate ?? '#7a2230' },
  };
}

/** Petit grain de pixels uni (coiffes, objets) : une texture par jeu de tons. */
export function grainHoover(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`hoograin:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('hg' + cle, x, y))));
}
/** Texture dessinée à la main (plan, étiquette…), mise en cache par clé. */
export function texHoover(cle: string, w: number, h: number, paint: (x: number, y: number) => string): THREE.Texture {
  return memo(`hootex:${cle}`, () => pixelTexture(w, h, paint));
}
