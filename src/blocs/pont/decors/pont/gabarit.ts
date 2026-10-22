import { hash2 } from '../../../kit/noise';
import type { Cam, V3 } from '../../../kit/camera';

// GABARIT DU PONT DE LONDRES (1831, cinq arches de granit) en style blocs, et LISTE de tous ses blocs.
//
// Repère (contrat de la vidéo 5) : axe long = X, centré sur l'origine, x de −20 à +20 ; tablier de 5 de large
// (z de −2,5 à +2,5) ; dessus de la chaussée à y = 6 ; y = 0 = pied visible des piles ; fondations jusqu'à y = −3.
// Le pont est un empilement de vrais blocs (1 × 0,5 × 0,5), assise par assise, plus les claveaux des voûtes
// (pavés tournés le long de l'ellipse). Chaque bloc a un NUMÉRO (peint en blanc) qui est son rang de pose.
// La liste est calculée une fois par onglet ; rien ici ne dépend du numéro d'image.

/** Bloc de parement : 1 (long, x) × 0,5 (haut, y) × 0,5 (profondeur, z). */
export const BLOC = { l: 1, h: 0.5, p: 0.5 } as const;

const Y_FOND = -3;
const Y_NAISSANCE = 2.5;
const Y_CHAUSSEE = 6;
const H_PARAPET = 0.6;
const E_PARAPET = 0.4;
/** épaisseur de l'anneau des claveaux, et sa moitié (ligne moyenne de l'anneau) */
const ANNEAU = 0.6;
const MI = ANNEAU / 2;
/** les claveaux débordent du parement de 0,08 de chaque côté (relief de la voûte) */
const SAILLIE_CLAVEAU = 0.08;
const SAILLIE_CORNICHE = 0.1;
/** première assise VISIBLE (y = 0) : les assises 0 à 5 sont les fondations */
const ASSISE_PIED = 6;
const ASSISE_NAISSANCE = 11;
const ASSISE_TABLIER = 17;
const ASSISE_PARAPET = 18;
const ASSISE_SOCLE = 19;

export type ArchePont = {
  /** 0 (ouest) à 4 (est) */
  i: number;
  /** x de l'axe de l'arche */
  cx: number;
  /** demi-ouverture */
  demi: number;
  /** flèche (hauteur de la voûte au-dessus des naissances) */
  fleche: number;
  /** clé de voûte : point de l'intrados au sommet, dans l'axe du pont */
  cle: V3;
  /** face visible de la clé, côté sud (z = +2,58) et côté nord */
  cleSud: V3;
  cleNord: V3;
};
export type PilePont = {
  /** 0 (ouest) à 3 (est) */
  i: number;
  cx: number;
  xDe: number;
  xA: number;
  /** pointe du bec au niveau du pied (y = 0), côté sud (z = +3,5) et côté nord */
  becSud: V3;
  becNord: V3;
  /** dessus du chaperon du bec (y = 2,5) */
  chaperonSud: V3;
  chaperonNord: V3;
};

const OUVERTURES = [5, 6, 7, 6, 5];
const FLECHES = [2.0, 2.2, 2.4, 2.2, 2.0];
const CULEE = 1.5;
const PILE = 2;

const ARCHES: ArchePont[] = [];
const PILES: PilePont[] = [];
{
  let x = -20 + CULEE;
  OUVERTURES.forEach((o, i) => {
    const cx = x + o / 2;
    const yCle = Y_NAISSANCE + FLECHES[i];
    ARCHES.push({ i, cx, demi: o / 2, fleche: FLECHES[i], cle: [cx, yCle, 0], cleSud: [cx, yCle + MI, 2.5 + SAILLIE_CLAVEAU], cleNord: [cx, yCle + MI, -2.5 - SAILLIE_CLAVEAU] });
    x += o;
    if (i < 4) {
      const c = x + PILE / 2;
      PILES.push({ i, cx: c, xDe: x, xA: x + PILE, becSud: [c, 0, 3.5], becNord: [c, 0, -3.5], chaperonSud: [c, Y_NAISSANCE, 2.75], chaperonNord: [c, Y_NAISSANCE, -2.75] });
      x += PILE;
    }
  });
}

export type GenreBloc = 'fondation' | 'pile' | 'bec' | 'tympan' | 'claveau' | 'cle' | 'pilastre' | 'console' | 'corniche' | 'trottoir' | 'chaussee' | 'parapet' | 'socle';

export type BlocPont = {
  /** numéro peint sur le bloc (1…N) : son rang de pose. Les fondations (y < 0) portent les derniers numéros. */
  n: number;
  /** rang d'animation, de 0 à NB_VISIBLES − 1 (une fondation suit le bloc du pied posé au-dessus d'elle) */
  rang: number;
  /** centre du bloc au repos (repère du pont) */
  centre: V3;
  /** dimensions (x, y, z) avant rotation */
  taille: V3;
  /** rotation autour de Z, en radians (claveaux) */
  angle: number;
  genre: GenreBloc;
  /** 0 = granit, 1 = pavés de la chaussée, 2 = dalles du trottoir */
  matiere: 0 | 1 | 2;
  /** bloc de parement (visible une fois le pont fini) ; faux = bloc du cœur */
  peau: boolean;
  /** +1 = façade sud (z > 0), −1 = façade nord, 0 = ni l'une ni l'autre */
  cote: -1 | 0 | 1;
  /** assise : 0 à 5 fondations, 6 = pied (y de 0 à 0,5), 17 = tablier, 18 = parapet, 19 = socles des lampadaires */
  assise: number;
  /** fondation : indice (dans la liste) du bloc du pied qu'elle suit ; −1 sinon */
  ref: number;
  /** graine du grain de la pierre */
  graine: number;
  /** ton propre au bloc (rouge, vert, bleu) */
  ton: V3;
  /** le numéro est aussi peint sur le dessus */
  dessus: boolean;
};

type Brut = Omit<BlocPont, 'n' | 'rang' | 'ref' | 'graine' | 'ton'> & { g0: boolean };

const arr = (v: number) => Math.round(v * 16) / 16;

/** Tronçons pleins d'une rangée à la hauteur ym (les ouvertures des arches sont retirées). */
function pleins(ym: number): [number, number][] {
  let segs: [number, number][] = [[-20, 20]];
  for (const a of ARCHES) {
    let w: number;
    if (ym < Y_NAISSANCE) w = a.demi;
    else {
      const d = (ym - Y_NAISSANCE) / (a.fleche + MI);
      if (d >= 1) continue;
      w = arr((a.demi + MI) * Math.sqrt(1 - d * d));
      if (w < 0.2) continue;
    }
    const x0 = a.cx - w, x1 = a.cx + w;
    const suite: [number, number][] = [];
    for (const [s0, s1] of segs) {
      if (x1 <= s0 || x0 >= s1) suite.push([s0, s1]);
      else {
        if (x0 - s0 > 0.05) suite.push([s0, x0]);
        if (s1 - x1 > 0.05) suite.push([x1, s1]);
      }
    }
    segs = suite;
  }
  return segs;
}

/** Découpe [a, b] en blocs d'une unité, joints décalés de `dec` ; les chutes de moins de 0,3 sont fondues dans le voisin. */
function decoupe(a: number, b: number, dec: number): [number, number][] {
  const c: number[] = [a];
  for (let g = Math.ceil(a - dec - 1e-6) + dec; g < b - 1e-6; g += 1) if (g > a + 1e-6) c.push(g);
  c.push(b);
  if (c.length > 2 && c[1] - c[0] < 0.3) c.splice(1, 1);
  if (c.length > 2 && c[c.length - 1] - c[c.length - 2] < 0.3) c.splice(c.length - 2, 1);
  const r: [number, number][] = [];
  for (let i = 0; i + 1 < c.length; i++) r.push([c[i], c[i + 1]]);
  return r;
}

const dansUnePile = (x: number) => PILES.some((p) => x > p.xDe - 0.01 && x < p.xA + 0.01);

function construire(): BlocPont[] {
  const B: Brut[] = [];
  const yAssise = (k: number) => Y_FOND + 0.5 * k;

  // ——— 1. le corps du pont : piles, culées, tympans, tablier (grille de blocs, 10 rangées dans la largeur) ———
  for (let k = 0; k <= ASSISE_TABLIER; k++) {
    const y0 = yAssise(k);
    const segs = pleins(y0 + 0.25);
    for (let j = 0; j < 10; j++) {
      const zc0 = -2.25 + 0.5 * j;
      const bord = j === 0 || j === 9;
      const cote = j === 9 ? 1 : j === 0 ? -1 : 0;
      for (const [s0, s1] of segs) {
        for (const [x0, x1] of decoupe(s0, s1, ((k + j) % 2) * 0.5)) {
          const xc = (x0 + x1) / 2;
          const flanc = (x0 === s0 && s0 > -20) || (x1 === s1 && s1 < 20);
          let genre: GenreBloc = k < ASSISE_PIED ? 'fondation' : k < ASSISE_NAISSANCE ? 'pile' : 'tympan';
          let matiere: 0 | 1 | 2 = 0;
          let zc = zc0, tz = 0.5;
          if (k === ASSISE_TABLIER) {
            if (bord) {
              genre = 'corniche';
              tz = 0.5 + SAILLIE_CORNICHE;
              zc = zc0 + (cote * SAILLIE_CORNICHE) / 2;
            } else if (j === 1 || j === 8) {
              genre = 'trottoir';
              matiere = 2;
            } else {
              genre = 'chaussee';
              matiere = 1;
            }
          }
          // un bloc de la façade sud caché derrière un bec de pile n'est pas « du parement visible » pour l'ordre de pose
          const masque = k < ASSISE_NAISSANCE && dansUnePile(xc);
          B.push({
            centre: [xc, y0 + 0.25, zc],
            taille: [x1 - x0, 0.5, tz],
            angle: 0,
            genre,
            matiere,
            peau: bord || flanc || k === ASSISE_TABLIER,
            cote,
            assise: k,
            dessus: matiere === 0,
            g0: cote === 1 && !masque,
          });
        }
      }
    }
  }

  // ——— 2. les becs des piles (avant-becs pointus, en gradins), leurs chaperons, les pilastres et les consoles ———
  for (const p of PILES) {
    for (const s of [1, -1] as const) {
      for (let k = 0; k <= 10; k++) {
        const y = yAssise(k) + 0.25;
        const genre: GenreBloc = k < ASSISE_PIED ? 'fondation' : 'bec';
        const rangA: [number, number][] = k % 2 === 0 ? [[-1, 0], [0, 1]] : [[-1, -0.5], [-0.5, 0.5], [0.5, 1]];
        for (const [a, b] of rangA) {
          B.push({ centre: [p.cx + (a + b) / 2, y, s * 2.75], taille: [b - a, 0.5, 0.5], angle: 0, genre, matiere: 0, peau: true, cote: s, assise: k, dessus: true, g0: s === 1 });
        }
        // la pointe : un bloc de moins en haut (chaperon en gradin)
        if (k <= 9) B.push({ centre: [p.cx, y, s * 3.25], taille: [1, 0.5, 0.5], angle: 0, genre, matiere: 0, peau: true, cote: s, assise: k, dessus: true, g0: s === 1 });
      }
      for (let k = ASSISE_NAISSANCE; k < ASSISE_TABLIER; k++) {
        const y = yAssise(k) + 0.25;
        const pieces: [number, number][] = k % 2 === 0 ? [[-0.5, 0.5]] : [[-0.5, 0], [0, 0.5]];
        for (const [a, b] of pieces) {
          B.push({ centre: [p.cx + (a + b) / 2, y, s * 2.625], taille: [b - a, 0.5, 0.25], angle: 0, genre: 'pilastre', matiere: 0, peau: true, cote: s, assise: k, dessus: false, g0: s === 1 });
        }
      }
      B.push({ centre: [p.cx, yAssise(ASSISE_TABLIER) + 0.25, s * 2.725], taille: [1.2, 0.5, 0.25], angle: 0, genre: 'console', matiere: 0, peau: true, cote: s, assise: ASSISE_TABLIER, dessus: true, g0: s === 1 });
    }
  }

  // ——— 3. les claveaux des cinq voûtes (pavés tournés le long de l'ellipse moyenne de l'anneau) ———
  const LZ = 5 + 2 * SAILLIE_CLAVEAU;
  for (const a of ARCHES) {
    const ra = a.demi + MI, rb = a.fleche + MI;
    const P = (t: number): [number, number] => [a.cx + ra * Math.cos(t), Y_NAISSANCE + rb * Math.sin(t)];
    // abscisse curviligne
    const NS = 400;
    const cumul: number[] = [0];
    let prev = P(0);
    for (let i = 1; i <= NS; i++) {
      const q = P((Math.PI * i) / NS);
      cumul.push(cumul[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1]));
      prev = q;
    }
    const L = cumul[NS];
    let nv = Math.round(L / 0.5);
    if (nv % 2 === 0) nv += 1;
    const thetaDe = (s: number) => {
      let i = 1;
      while (i < NS && cumul[i] < s) i++;
      const u = (s - cumul[i - 1]) / Math.max(1e-9, cumul[i] - cumul[i - 1]);
      return (Math.PI * (i - 1 + u)) / NS;
    };
    for (let v = 0; v < nv; v++) {
      const t = thetaDe(((v + 0.5) / nv) * L);
      const cle = v === (nv - 1) / 2;
      const [px, py] = P(t);
      // tangente orientée pour que les numéros restent à l'endroit (angle nul à la clé)
      const angle = Math.atan2(-rb * Math.cos(t), ra * Math.sin(t));
      // la clé est un peu plus haute et dépasse davantage
      const rad = cle ? ANNEAU + 0.12 : ANNEAU;
      const dec = cle ? 0.06 : 0;
      const nx = Math.cos(t) * rb, ny = Math.sin(t) * ra; // normale sortante (non normée)
      const nl = Math.hypot(nx, ny) || 1;
      const cx = px + (nx / nl) * dec, cy = py + (ny / nl) * dec;
      const segs: number[] = v % 2 === 0 ? [1, 1, 1, 1, 1] : [0.5, 1, 1, 1, 1, 0.5];
      const unite = LZ / 5;
      let z = -LZ / 2;
      segs.forEach((sg, si) => {
        const lz = sg * unite;
        const zc = z + lz / 2;
        z += lz;
        const bout = si === 0 || si === segs.length - 1;
        const cote = bout ? (zc > 0 ? 1 : -1) : 0;
        const extra = cle && bout ? 0.05 : 0;
        B.push({
          centre: [cx, cy, zc + cote * extra * 0.5],
          taille: [(L / nv) * 1.02, rad, lz + extra],
          angle,
          genre: cle ? 'cle' : 'claveau',
          matiere: 0,
          peau: true,
          cote,
          assise: Math.max(ASSISE_NAISSANCE, Math.min(ASSISE_TABLIER - 1, Math.floor((cy - Y_FOND) / 0.5))),
          dessus: false,
          g0: cote === 1,
        });
      });
    }
  }

  // ——— 4. les parapets pleins (0,6 de haut, 0,4 d'épaisseur) et les socles des lampadaires ———
  for (const s of [1, -1] as const) {
    const zc = s * (2.5 - E_PARAPET / 2);
    for (const [x0, x1] of decoupe(-20, 20, 0.5)) {
      B.push({ centre: [(x0 + x1) / 2, Y_CHAUSSEE + H_PARAPET / 2, zc], taille: [x1 - x0, H_PARAPET, E_PARAPET], angle: 0, genre: 'parapet', matiere: 0, peau: true, cote: s, assise: ASSISE_PARAPET, dessus: true, g0: s === 1 });
    }
    for (const x of X_LAMPADAIRES) {
      B.push({ centre: [x, Y_CHAUSSEE + H_PARAPET + 0.125, zc], taille: [0.5, 0.25, E_PARAPET], angle: 0, genre: 'socle', matiere: 0, peau: true, cote: s, assise: ASSISE_SOCLE, dessus: false, g0: s === 1 });
    }
  }

  // ——— 5. ordre de pose = numéros ———
  // Dans une assise : d'abord le parement SUD visible, d'ouest en est ; puis le reste, rangée par rangée vers le nord.
  const visibles = B.filter((b) => b.assise >= ASSISE_PIED);
  const fondations = B.filter((b) => b.assise < ASSISE_PIED);
  const ordre = (p: Brut, q: Brut) => {
    if (p.assise !== q.assise) return p.assise - q.assise;
    if (p.g0 !== q.g0) return p.g0 ? -1 : 1;
    if (p.g0) return p.centre[0] - q.centre[0] || q.centre[2] - p.centre[2] || p.centre[1] - q.centre[1];
    const dz = Math.round(q.centre[2] * 50) - Math.round(p.centre[2] * 50);
    return dz || p.centre[0] - q.centre[0] || p.centre[1] - q.centre[1];
  };
  visibles.sort(ordre);
  fondations.sort(ordre);
  const tous = [...visibles, ...fondations];
  const pied = visibles.filter((b) => b.assise === ASSISE_PIED);
  return tous.map((b, i) => {
    let rang = i, ref = -1;
    if (b.assise < ASSISE_PIED) {
      // la fondation suit le bloc du pied qui la recouvre (même rangée, même aplomb)
      let mieux = -1, dMieux = 1e9;
      pied.forEach((q, qi) => {
        if (Math.abs(q.centre[2] - b.centre[2]) > 0.01) return;
        const d = Math.max(0, Math.abs(q.centre[0] - b.centre[0]) - q.taille[0] / 2);
        if (d < dMieux) {
          dMieux = d;
          mieux = qi;
        }
      });
      ref = Math.max(0, mieux);
      rang = ref;
    }
    const n = i + 1;
    const h1 = hash2(n, 17, 601), h2 = hash2(n, 29, 602), h3 = hash2(n, 43, 603);
    let ton = 0.9 + 0.19 * h1;
    let chaud = 0;
    // une pierre sur huit est plus sombre et plus chaude (granit patiné), une sur douze plus claire et plus froide
    if (h2 > 0.875) {
      ton *= 0.86;
      chaud = 0.035;
    } else if (h2 < 0.083) {
      ton *= 1.06;
      chaud = -0.02;
    }
    chaud += (h3 - 0.5) * 0.03;
    const { g0: _g0, ...reste } = b;
    return { ...reste, n, rang, ref, graine: Math.floor(hash2(n, 7, 604) * 4096), ton: [ton * (1 + chaud), ton, ton * (1 - chaud)] as V3 };
  });
}

/** x des lampadaires (un sur chaque pile et un à chaque bout), des deux côtés du tablier */
const X_LAMPADAIRES = [-19.25, -12.5, -4.5, 4.5, 12.5, 19.25];

let cacheBlocs: BlocPont[] | null = null;
/** Tous les blocs du pont, dans l'ordre des numéros (blocs[n − 1] porte le numéro n). Calculé une fois. */
export function blocsPont(): BlocPont[] {
  cacheBlocs ??= construire();
  return cacheBlocs;
}
/** Nombre de blocs visibles (au-dessus de y = 0) : ce sont eux que `progres` pose ou enlève. */
export function nbVisibles(): number {
  return blocsPont().filter((b) => b.assise >= ASSISE_PIED).length;
}

export type RepereBloc = {
  n: number;
  /** centre du bloc (repère du pont) */
  centre: V3;
  /** centre de sa base */
  base: V3;
  taille: V3;
  /** rotation autour de Z en degrés (claveaux) */
  angle: number;
  genre: GenreBloc;
  cote: -1 | 0 | 1;
  assise: number;
};
/** Où se trouve le bloc numéro n (1…N) une fois posé. */
export function positionBloc(n: number): RepereBloc {
  const L = blocsPont();
  const b = L[Math.max(1, Math.min(L.length, Math.round(n))) - 1];
  return { n: b.n, centre: b.centre, base: [b.centre[0], b.centre[1] - b.taille[1] / 2, b.centre[2]], taille: b.taille, angle: (b.angle * 180) / Math.PI, genre: b.genre, cote: b.cote, assise: b.assise };
}

/** Part de la progression que dure le mouvement d'un bloc (défaut de la prop `fenetre`). */
export const FENETRE_DEFAUT = 0.12;
/**
 * Temps local du bloc n pour une progression donnée : 0 = absent, 1 = posé ; entre les deux il est en vol
 * (il touche sa place à 0,8, puis s'écrase et se détend). Pour caler un son ou de la poussière sur un bloc précis.
 */
export function tempsBloc(n: number, progres: number, fenetre = FENETRE_DEFAUT): number {
  const L = blocsPont();
  const b = L[Math.max(1, Math.min(L.length, Math.round(n))) - 1];
  return tempsRang(b.rang, nbVisibles(), progres, fenetre);
}
export function tempsRang(rang: number, nv: number, progres: number, fenetre: number): number {
  const w = Math.max(0.0005, fenetre);
  const p = Math.max(0, Math.min(1, progres));
  if (p >= 1) return 1;
  if (p <= 0) return 0;
  return Math.max(0, Math.min(1, (p * (1 + w) - rang / nv) / w));
}
/** Progression à donner pour que le bloc n soit tout juste posé (temps local = 1). */
export function progresPourBloc(n: number, fenetre = FENETRE_DEFAUT): number {
  const L = blocsPont();
  const b = L[Math.max(1, Math.min(L.length, Math.round(n))) - 1];
  return Math.min(1, (b.rang / nbVisibles() + fenetre) / (1 + fenetre));
}

// ——— repères ———
const trouve = (f: (b: BlocPont) => boolean) => blocsPont().find(f) as BlocPont;

export type Lampadaire = {
  /** dessus du socle : pied du fût */
  pied: V3;
  /** centre de la lanterne */
  lanterne: V3;
  /** sommet (pour y accrocher un drapeau) */
  sommet: V3;
  cote: 1 | -1;
  /** numéro du bloc du socle (le lampadaire apparaît quand il est posé) */
  socle: number;
};

function reperes() {
  const vedette = trouve((b) => b.genre === 'parapet' && b.cote === 1 && Math.abs(b.centre[0]) < 0.01);
  const sept = blocsPont()[6];
  const lampadaires: Lampadaire[] = [];
  for (const s of [1, -1] as const) {
    for (const x of X_LAMPADAIRES) {
      const socle = trouve((b) => b.genre === 'socle' && b.cote === s && Math.abs(b.centre[0] - x) < 0.01);
      const y = Y_CHAUSSEE + H_PARAPET + 0.25;
      lampadaires.push({ pied: [x, y, s * 2.3], lanterne: [x, y + 1.78, s * 2.3], sommet: [x, y + 2.2, s * 2.3], cote: s, socle: socle.n });
    }
  }
  const cam = (pos: V3, target: V3, fov: number, bokeh?: number): Cam => (bokeh ? { pos, target, fov, bokeh } : { pos, target, fov });
  return {
    longueur: 40,
    largeur: 5,
    xOuest: -20,
    xEst: 20,
    /** dessus de la chaussée */
    yChaussee: Y_CHAUSSEE,
    /** pied visible des piles (eau à Londres, sable en Arizona) */
    yPied: 0,
    yFondations: Y_FOND,
    /** naissance des voûtes = dessus des chaperons des becs */
    yNaissances: Y_NAISSANCE,
    /** centre du tablier, sur la chaussée */
    centreTablier: [0, Y_CHAUSSEE, 0] as V3,
    /** les deux bouts de la chaussée (là où le pont rejoint les rives) */
    entreeOuest: [-20, Y_CHAUSSEE, 0] as V3,
    entreeEst: [20, Y_CHAUSSEE, 0] as V3,
    /** chaussée roulable (pavés sombres) : z de −1,5 à +1,5 ; trottoirs clairs de 0,6 jusqu'aux parapets */
    chaussee: { zMin: -1.5, zMax: 1.5, y: Y_CHAUSSEE },
    trottoirs: { sud: { zMin: 1.5, zMax: 2.1 }, nord: { zMin: -2.1, zMax: -1.5 }, y: Y_CHAUSSEE },
    /** parapets pleins : faces intérieure et extérieure, dessus */
    parapets: {
      hauteur: H_PARAPET,
      epaisseur: E_PARAPET,
      yDessus: Y_CHAUSSEE + H_PARAPET,
      sud: { zInterieur: 2.1, zExterieur: 2.5, zAxe: 2.3 },
      nord: { zInterieur: -2.1, zExterieur: -2.5, zAxe: -2.3 },
    },
    /** saillies hors du gabarit de 5 de large : corniche, claveaux, pilastres, becs des piles */
    saillies: { corniche: 2.6, claveaux: 2.58, pilastres: 2.75, consoles: 2.85, becs: 3.5 },
    piles: PILES,
    arches: ARCHES,
    /** culées : massifs pleins des deux bouts */
    culees: { ouest: { xDe: -20, xA: -18.5 }, est: { xDe: 18.5, xA: 20 } },
    lampadaires,
    /** le bloc vedette de S11 : bloc du parapet sud, juste au-dessus de la clé de l'arche centrale */
    blocVedette: {
      n: vedette.n,
      centre: vedette.centre,
      taille: vedette.taille,
      /** centre de sa face extérieure (vue de la rive sud) et de sa face intérieure (vue de la chaussée) */
      faceSud: [vedette.centre[0], vedette.centre[1], 2.5] as V3,
      faceNord: [vedette.centre[0], vedette.centre[1], 2.1] as V3,
    },
    /** le bloc n° 7 (S07) : la pointe du bec sud de la deuxième pile, posée sur le sol (y = 0). Il se glisse du sud vers le nord. */
    bloc7: {
      n: 7,
      centre: sept.centre,
      base: [sept.centre[0], sept.centre[1] - sept.taille[1] / 2, sept.centre[2]] as V3,
      taille: sept.taille,
      /** sens du calage (vers le nord) et point de départ conseillé, 1,6 au sud du logement */
      glisse: [0, 0, -1] as V3,
      depart: [sept.centre[0], sept.centre[1] - sept.taille[1] / 2, sept.centre[2] + 1.6] as V3,
      face: [sept.centre[0], sept.centre[1], sept.centre[2] + sept.taille[2] / 2] as V3,
    },
    nombreBlocs: blocsPont().length,
    nombreVisibles: nbVisibles(),
    /** demi-largeur de la zone d'ombres du Stage pour le pont entier, et son centre */
    ombres: { shadowSize: 30, shadowCenter: [0, 3, 0] as V3 },
    /** caméras conseillées (pont à l'origine, cadre vertical 1080 × 1920) */
    cameras: {
      /** pont entier de trois quarts, depuis la rive sud-ouest, à hauteur d'homme sur le quai */
      troisQuarts: cam([-36, 3.2, 17], [-4, 4.2, 0], 42),
      /** trois quarts en plongée (le tablier et la chaussée se voient) */
      troisQuartsHaut: cam([-34, 17, 23], [-3, 3.6, 0], 34),
      /** enfilade sur le tablier, entre les parapets et les lampadaires */
      enfilade: cam([-21.5, 7.9, 0.5], [6, 6.3, -0.2], 38),
      /** enfilade extérieure : la file des arches et des becs, au ras de l'eau */
      enfiladeArches: cam([-31, 1.4, 9.5], [-1, 3.6, 2], 34),
      /** profil d'une moitié du pont (S02 : règle sur une pile) */
      profil: cam([-8.5, 2.6, 30], [-8.5, 3.1, 0], 30),
      /** très gros plan sur le bloc vedette (face sud) puis recul de S11 */
      s11Gros: cam([0.7, 6.5, 7.4], [0, 6.25, 2.5], 26, 1.6),
      s11Recul: cam([-24, 9.5, 27], [-2, 4.0, 0], 36),
      /** le logement du bloc n° 7, vu du sol côté sud-ouest */
      s07Bloc7: cam([-8.6, 1.9, 9.4], [-4.4, 1.0, 3.1], 34, 1.0),
      /** démontage ou remontage : trois quarts un peu plongeant, les assises se lisent */
      chantier: cam([-27, 13, 25], [-2, 3.2, 0], 36),
    },
  };
}
let cacheReperes: ReturnType<typeof reperes> | null = null;
export type ReperesPont = ReturnType<typeof reperes>;
/** Repères du pont (calculés au premier accès). */
export function reperesPont(): ReperesPont {
  cacheReperes ??= reperes();
  return cacheReperes;
}
