import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Habits des plongeurs de la vidéo 9 « le poisson-globe qui dessine des cercles » (dessinés en code, mis en cache).
// Clés de texture : 'plongeur:0' (bandes turquoise, bouteille jaune), 'plongeur:1' (bandes jaunes, bouteille argent),
// 'photographe' (bandes orange). Combinaison néoprène sombre, gilet stabilisateur gris à sangles, ceinture de plombs,
// gants noirs, chaussons de palmes. La tête (peau, yeux) est dessinée par textures.ts d'après PAL_PLONGEE ; la cagoule de
// néoprène = les « cheveux » de la palette + le cadre du visage (fondPlongee). Masque, détendeur, bouteille, palmes :
// plongeurTenue.tsx. Ce fichier n'importe PAS textures.ts.

export type TenuePlongee = 'plongeur' | 'photographe';
export const TENUES_PLONGEE: TenuePlongee[] = ['plongeur', 'photographe'];
export const estTenuePlongee = (t: string) => (TENUES_PLONGEE as string[]).includes(t.split(':')[0]);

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

const CAGOULE = ['#1c2530', '#202a36', '#18202a', '#25303d'];
export const PAL_PLONGEE: Record<TenuePlongee, Pal> = {
  plongeur: { peau: ['#efc09c', '#e9b894', '#f3c8a6'], peauOmbre: '#cf9b7a', peauClair: '#f7d4b6', joues: '#ec8f80', cheveux: CAGOULE, sourcil: '#3a2a1e', iris: '#3f6f9a', barbe: null },
  photographe: { peau: ['#b07a55', '#a8734f', '#b8825c'], peauOmbre: '#8a5a3c', peauClair: '#c4916a', joues: '#c06a55', cheveux: CAGOULE, sourcil: '#1e1410', iris: '#3d2a1a', barbe: null },
};
const PEAU_PLONGEUR_1: Pal = { ...PAL_PLONGEE.plongeur, peau: ['#f5d2b8', '#efcab0', '#f8d9c2'], peauOmbre: '#d5a98e', peauClair: '#fde3cf', joues: '#f39a98', iris: '#4d7a37', sourcil: '#6b4a2a' };
/** Palette d'une clé de texture de la vidéo 9. */
export function palPlongee(t: string): Pal {
  const [n, v] = t.split(':');
  if (n === 'plongeur' && v === '1') return PEAU_PLONGEUR_1;
  return PAL_PLONGEE[n as TenuePlongee] ?? PAL_PLONGEE.plongeur;
}
/** Clé de texture : le plongeur a 2 variantes (`variante` '0' ou '1', sinon tirée de la graine). */
export function clePlongee(tenue: TenuePlongee, variante?: string, graine = ''): string {
  if (tenue !== 'plongeur') return tenue;
  let h = 0;
  for (const ch of graine) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = variante && /^\d$/.test(variante) ? Number(variante) % 2 : h % 2;
  return `plongeur:${n}`;
}

/** Couleurs de l'équipement selon la clé : bandes de la combinaison et des palmes, bouteille. */
export function equipementPlongee(cle: string) {
  const [n, v] = cle.split(':');
  if (n === 'photographe') return { bande: ['#ff8a2a', '#ff9a40', '#f47d1c'], bouteille: ['#d8dde3', '#c9cfd6', '#e6eaee'], palme: '#ff8a2a' };
  if (v === '1') return { bande: ['#ffd23a', '#ffdc5a', '#f2c42a'], bouteille: ['#d8dde3', '#c9cfd6', '#e6eaee'], palme: '#ffd23a' };
  return { bande: ['#27d0d0', '#3ee0dc', '#1fbcc0'], bouteille: ['#ffd23a', '#f5c62e', '#ffdc5a'], palme: '#27c8cc' };
}

// ——— Cadre du visage (16 × 16) : la cagoule ; null = laisser textures.ts dessiner ———
export function fondPlongee(tenue: string, pal: Pal, x: number, y: number): string | null {
  if (!estTenuePlongee(tenue)) return null;
  if (x <= 0 || x >= 15 || y >= 15 || y <= 1) return pick(pal.cheveux, rnd('pgc' + tenue, x, y));
  if ((x === 1 || x === 14) && (y <= 3 || y >= 12)) return pick(pal.cheveux, rnd('pgc' + tenue, x, y));
  return null;
}

type Faces = Record<'pz' | 'nz' | 'px' | 'nx' | 'py' | 'ny', THREE.Texture>;
export type HabitsPlongee = { torse: Faces; manche: THREE.Texture; avantBras: THREE.Texture; main: Faces; cuisse: Faces; tibia: THREE.Texture; chaussure: Faces };

const NEO = ['#232d3a', '#26313f', '#202935', '#2a3544'];
const NEO_OMBRE = '#161d26';
const GILET = ['#4a5563', '#525d6b', '#434d5a'];
const SANGLE = '#2b2f36';
const BOUCLE = '#c9ced6';
const PLOMB = ['#3a3d42', '#45484e'];
const GANT = ['#15191f', '#1a1e25', '#11151a'];

/** Tous les habits d'un plongeur (clé 'plongeur:0', 'plongeur:1' ou 'photographe'). */
export function habitsPlongee(cle: string): HabitsPlongee {
  const eq = equipementPlongee(cle);
  const T = (nom: string, make: () => THREE.Texture) => memo(`plg:${cle}:${nom}`, make);
  const neo = (k: string, x: number, y: number) => (rnd(k, x, y) > 0.93 ? NEO[3] : pick(NEO, rnd(k + 't', x, y)));
  const bande = (k: string, x: number, y: number) => pick(eq.bande, rnd(k, x, y));
  const avant = T('ta', () =>
    pixelTexture(14, 16, (x, y) => {
      if (y <= 1 && x >= 4 && x <= 9) return NEO_OMBRE; // col
      if (y === 12 || y === 13) return (x === 6 || x === 7) && y === 12 ? BOUCLE : pick(PLOMB, rnd('plb', x, y)); // ceinture de plombs
      if (x === 3 || x === 10) return y < 12 ? SANGLE : neo('pa', x, y); // sangles du gilet
      if ((x <= 2 || x >= 11) && y >= 2 && y <= 11) return y === 7 && (x === 1 || x === 12) ? BOUCLE : pick(GILET, rnd('pgi', x, y)); // gilet
      if (y === 5 || y === 6) return bande('pba', x, y); // bande de poitrine
      if (y >= 14) return neo('pab', x, y);
      return neo('pa', x, y);
    }),
  );
  const cote = T('tc', () => pixelTexture(8, 16, (x, y) => (y === 12 || y === 13 ? pick(PLOMB, rnd('plc', x, y)) : x >= 3 && x <= 4 && y >= 2 ? bande('pbc', x, y) : y >= 2 && y <= 11 ? pick(GILET, rnd('pgc', x, y)) : neo('pc', x, y))));
  const arriere = T('tr', () =>
    pixelTexture(14, 16, (x, y) => {
      if (y === 12 || y === 13) return pick(PLOMB, rnd('plr', x, y));
      if ((x === 6 || x === 7) && y < 12) return x === 6 ? '#8a929c' : NEO_OMBRE; // fermeture dorsale
      if (y >= 2 && y <= 11 && (x <= 2 || x >= 11)) return pick(GILET, rnd('pgr', x, y));
      return neo('pr', x, y);
    }),
  );
  const dessus = T('td', () => pixelTexture(14, 8, (x, y) => (x >= 5 && x <= 8 && y >= 2 && y <= 5 ? NEO_OMBRE : x <= 2 || x >= 11 ? pick(GILET, rnd('pgd', x, y)) : neo('pd', x, y))));
  const bassin = T('bas', () => pixelTexture(14, 8, (x, y) => neo('pb', x, y)));
  const cuisse = T('cui', () => pixelTexture(6, 8, (x, y) => (x === 0 || x === 5 ? bande('pbcu', x, y) : neo('pcu', x, y))));
  const tibia = T('tib', () => pixelTexture(6, 6, (x, y) => (y >= 4 ? GANT[rnd('ptc', x, y) > 0.5 ? 0 : 1] : x === 0 || x === 5 ? bande('pbt', x, y) : neo('pti', x, y))));
  const chausDessus = T('chd', () => pixelTexture(6, 8, (x, y) => (y === 2 && x >= 1 && x <= 4 ? '#3a4048' : pick(GANT, rnd('pch', x, y)))));
  const chausCote = T('chc', () => pixelTexture(6, 2, (x, y) => (y === 1 ? '#0c0f13' : GANT[0])));
  const gant = T('gant', () => pixelTexture(4, 3, (x, y) => (y === 0 ? '#2b3038' : pick(GANT, rnd('pgt', x, y)))));
  return {
    torse: { pz: avant, nz: arriere, px: cote, nx: cote, py: dessus, ny: bassin },
    manche: T('man', () => pixelTexture(5, 8, (x, y) => (y === 3 || y === 4 ? bande('pbm', x, y) : y === 7 ? NEO_OMBRE : neo('pm', x, y)))),
    avantBras: T('avb', () => pixelTexture(5, 5, (x, y) => (y === 4 ? GANT[0] : x === 0 ? bande('pbab', x, y) : neo('pab2', x, y)))),
    main: { px: gant, nx: gant, pz: gant, nz: gant, py: gant, ny: gant },
    cuisse: { py: bassin, px: cuisse, nx: cuisse, pz: cuisse, nz: cuisse, ny: cuisse },
    tibia,
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
  };
}

/** Petit grain de pixels uni (une texture par jeu de tons). */
export function grainPlongee(cle: string, tons: string[], w = 8, h = 8): THREE.Texture {
  return memo(`plggrain:${cle}:${w}:${h}`, () => pixelTexture(w, h, (x, y) => pick(tons, rnd('pgr' + cle, x, y))));
}
