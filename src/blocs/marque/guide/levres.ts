import type { Parole } from '../c/visage';
import enveloppesBrutes from './enveloppes.json';

// Les LÈVRES de Mondo calées sur la voix.
//
// Entrée : une phrase de la voix telle que la donne timing.ts d'une vidéo (VOIX / ligne('L01')) : son image de
// début `from` et ses mots minutés { mot, debut_s, fin_s } (secondes depuis le début de la phrase).
// Sortie : pour chaque image, la bouche de parole de la mascotte : 0 fermée, 1 entrouverte, 2 ouverte, 3 « o »
// (ou `undefined` hors de la phrase et dans les longs silences : la bouche de l'expression revient).
//
// Méthode :
//  1. chaque mot est découpé en SYLLABES estimées (règles simples du français : e muet, voyelles nasales,
//     « ou / o / au / on / u / eu » = bouche ronde, « a / an / oi / è » = bouche ouverte, « i / é / e » =
//     entrouverte) ; une syllabe qui commence par p, b ou m ferme d'abord la bouche une image ;
//  2. les syllabes sont réparties dans la durée du mot (le minutage est précis à ± 0,1 s : on vise le DÉBUT du mot) ;
//  3. si l'enveloppe sonore de la phrase est connue (enveloppes.json, fabriqué par outils/enveloppes.py à partir
//     des fichiers .wav), les syllabes sont recalées sur les images où l'on ENTEND vraiment la voix, et la bouche
//     se ferme dans chaque silence : c'est ce qui rend les lèvres crédibles ;
//  4. la bouche part une image en avance sur le son (on voit une bouche s'ouvrir avant d'entendre la voyelle).

export type MotVoix = { mot: string; debut_s: number; fin_s: number };
/** Une phrase de la voix : compatible avec le type `Ligne` des timing.ts (les champs en trop sont ignorés). */
export type LigneVoix = {
  id?: string;
  /** image (même base de temps que le `f` donné à Mondo) où commence la phrase */
  from: number;
  to?: number;
  /** chemin du fichier son (clé de enveloppes.json) et durée, pour retrouver l'enveloppe */
  fichier?: string;
  duree_s?: number;
  mots: MotVoix[];
  /** posé par extraitVoix : hors de ces bornes (secondes depuis le début de la phrase) Mondo ne parle pas */
  bornes_s?: [number, number];
};

export type Syllabe = {
  /** bouche de la voyelle */
  forme: Parole;
  /** la syllabe commence par p, b ou m : lèvres fermées une image */
  levres: boolean;
  /** dernière syllabe du mot (accent du français) */
  accent: boolean;
};

const VOYELLES = 'aàâäeéèêëiîïoôöuùûüy';
const estVoyelle = (c: string | undefined) => !!c && VOYELLES.includes(c);
const MONO_E = new Set(['le', 'ce', 'de', 'je', 'me', 'ne', 'que', 'se', 'te']);
const MONO_ES = new Set(['les', 'des', 'ces', 'mes', 'tes', 'ses']);

const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix sept', 'dix huit', 'dix neuf'];
const DIZAINES = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre vingt', 'quatre vingt'];

/** Un nombre écrit en chiffres, tel qu'on le prononce (assez pour compter les syllabes). */
export function nombreEnMots(texte: string): string {
  const morceaux = texte.split(/[,.]/);
  if (morceaux.length > 1 && morceaux.every((m) => /^\d+$/.test(m))) return morceaux.map(nombreEnMots).join(' virgule ');
  if (texte === '000') return 'mille';
  const n = parseInt(texte.replace(/\D/g, ''), 10);
  if (!Number.isFinite(n)) return texte;
  const dire = (v: number): string => {
    if (v < 20) return UNITES[v];
    if (v < 100) {
      const d = Math.floor(v / 10), u = v % 10;
      if (d === 7 || d === 9) return `${DIZAINES[d]} ${UNITES[10 + u]}`;
      return u ? `${DIZAINES[d]} ${UNITES[u]}` : DIZAINES[d];
    }
    if (v < 1000) {
      const c = Math.floor(v / 100), r = v % 100;
      return `${c > 1 ? UNITES[c] + ' ' : ''}cent${r ? ' ' + dire(r) : ''}`;
    }
    if (v < 1000000) {
      const m = Math.floor(v / 1000), r = v % 1000;
      return `${m > 1 ? dire(m) + ' ' : ''}mille${r ? ' ' + dire(r) : ''}`;
    }
    const m = Math.floor(v / 1000000), r = v % 1000000;
    return `${dire(m)} million${r ? ' ' + dire(r) : ''}`;
  };
  return dire(n);
}

/** Bouche d'un groupe de voyelles (nasal = suivi d'un n ou d'un m qui ne se prononce pas). */
function formeVoyelle(groupe: string, nasal: boolean, ferme: boolean, accent: boolean): Parole {
  const fin = groupe[groupe.length - 1];
  if (nasal) return 'oô'.includes(fin) ? 3 : 2; // on / om : ronde ; an, en, in, ain, un : ouverte
  if (/oi$|oî$|oy$/.test(groupe)) return 2; // « oi » = « wa »
  if (/(ou|où|oû|au|eau|eu|eû|œu)$/.test(groupe)) return 3;
  if ('oôö'.includes(fin)) return 3;
  if ('uùûü'.includes(fin)) return 3; // « u » : lèvres en avant
  if ('aàâä'.includes(fin)) return 2;
  if (/(ai|aî|ei)$/.test(groupe) || 'èêë'.includes(fin)) return accent ? 2 : 1;
  if (fin === 'e') return ferme ? (accent ? 2 : 1) : 1; // « è » en syllabe fermée, sinon e muet
  return 1; // i, é, y
}

/** Syllabes estimées d'un mot français (un mot, sans espace). */
export function syllabesMot(brut: string): Syllabe[] {
  let m = brut.toLowerCase().replace(/œ/g, 'eu').replace(/æ/g, 'é').replace(/[^a-zàâäéèêëîïôöùûüç]/g, '');
  if (!m) return [];
  const entier = m;
  // « qu » et « gu » devant e, i : le u ne se prononce pas ; « ouill », « ail », « eil » : le i est une glissante
  m = m.replace(/qu/g, 'q').replace(/gu([eéèêiy])/g, 'g$1').replace(/([aeou])ill/g, '$1j').replace(/([aeu])il$/g, '$1j');
  const complet = m;
  // terminaisons muettes
  if (/aient$/.test(m)) m = m.slice(0, -3);
  else if (/[^aàâeéèêiîoôuùûy]es$/.test(m) && !MONO_ES.has(entier)) m = m.slice(0, -2);
  else if (/[^eéè]e$/.test(m) && !MONO_E.has(entier) && [...m.slice(0, -1)].some(estVoyelle)) m = m.slice(0, -1);
  const brutes: { groupe: string; nasal: boolean; ferme: boolean; levres: boolean }[] = [];
  let i = 0;
  let attaque = '';
  while (i < m.length) {
    if (!estVoyelle(m[i])) {
      attaque += m[i];
      i++;
      continue;
    }
    let j = i;
    while (j < m.length && estVoyelle(m[j])) j++;
    const suit = m[j], apres = m[j + 1];
    // nasale : n ou m suivi d'une consonne (autre que n, m, h) ou de la fin du mot ENTIER (« une » n'est pas nasale)
    const nasal = (suit === 'n' || suit === 'm') && (apres === undefined ? j + 1 >= complet.length : !estVoyelle(apres) && apres !== 'n' && apres !== 'm' && apres !== 'h');
    // syllabe fermée : suivie de deux consonnes ou d'une consonne finale
    const ferme = suit !== undefined && !estVoyelle(suit) && (apres === undefined || !estVoyelle(apres));
    brutes.push({ groupe: m.slice(i, j), nasal, ferme, levres: /[pbm]/.test(attaque.replace(/ph/g, 'f')) });
    attaque = '';
    i = nasal ? j + 1 : j; // le n / m d'une nasale est avalé par la voyelle
  }
  if (!brutes.length) return [{ forme: 1, levres: /[pbm]/.test(m), accent: true }];
  return brutes.map((s, k) => {
    const accent = k === brutes.length - 1 && (brutes.length > 1 || entier.length >= 4);
    return { forme: formeVoyelle(s.groupe, s.nasal, s.ferme, accent), levres: s.levres, accent };
  });
}

/** Syllabes d'un mot AFFICHÉ (« Peut-être », « c'est », « 2 », « 2,3 », « rythme ? ») : nombres et traits d'union compris. */
export function syllabes(mot: string): Syllabe[] {
  const propre = mot.replace(/[’']/g, '').replace(/\d[\d\s]*([.,]\d+)?/g, (n) => ` ${nombreEnMots(n.replace(/\s/g, ''))} `);
  return propre.split(/[\s\-–—]+/).flatMap((m) => syllabesMot(m));
}

type Enveloppe = { duree_s: number; fps: number; niveau: number[] };
const ENVELOPPES = enveloppesBrutes as Record<string, Enveloppe>;

/** Niveau sonore (0 → 1) de la phrase par image, ou null si l'enveloppe est absente ou ne correspond plus à la voix. */
export function enveloppeDe(ligne: LigneVoix): number[] | null {
  const e = ligne.fichier ? ENVELOPPES[ligne.fichier] : undefined;
  if (!e || e.fps !== 30) return null;
  if (ligne.duree_s !== undefined && Math.abs(e.duree_s - ligne.duree_s) > 0.04) return null;
  return e.niveau;
}

export type OptionsBouches = {
  fps?: number;
  /** enveloppe sonore par image (0 → 1) pour une phrase seule ; `false` = ne pas utiliser enveloppes.json */
  enveloppe?: number[] | false;
  /** avance de la bouche sur le son, en images (1 par défaut) */
  avance?: number;
};

type Piste = {
  from: number;
  /** bouche par image locale (0 → 3), −1 = hors parole (bouche de l'expression) */
  bouche: Int8Array;
  /** énergie de parole par image locale, 0 → 1 (pour les accents du corps) */
  energie: Float32Array;
  /** image locale du début de chaque syllabe accentuée */
  accents: number[];
};

const SEUIL_VOIX = 0.1;
/** Durée maximale d'une syllabe, en images : au-delà, c'est du silence compté dans le mot. */
const SYLLABE_MAX = 7.5;

function pisteLigne(ligne: LigneVoix, opts: OptionsBouches): Piste {
  const fps = opts.fps ?? 30;
  const env = opts.enveloppe === false ? null : opts.enveloppe ?? enveloppeDe(ligne);
  const fin = Math.max(...ligne.mots.map((m) => m.fin_s), ligne.duree_s ?? 0);
  const n = Math.ceil(fin * fps) + 8;
  const bouche = new Int8Array(n).fill(-1);
  const energie = new Float32Array(n);
  const accents: number[] = [];
  /** images où les lèvres se ferment pour un p, un b ou un m : jamais rouvertes par le recalage sur le son */
  const scelle = new Uint8Array(n);
  const voise = (i: number) => (env ? (env[i] ?? 0) >= SEUIL_VOIX : false);

  // 1. chaque syllabe reçoit un intervalle d'images [a, b)
  type Tranche = { a: number; b: number; s: Syllabe; dernier: boolean };
  const tranches: Tranche[] = [];
  ligne.mots.forEach((mot, k) => {
    const syl = syllabes(mot.mot);
    if (!syl.length) return;
    let a = mot.debut_s * fps, b = mot.fin_s * fps;
    if (env) {
      // recalage sur le son : on rogne les images muettes du début et de la fin du mot (± 3 images de jeu)
      const borneA = k > 0 ? (ligne.mots[k - 1].fin_s * fps + a) / 2 : a - 3;
      const borneB = k < ligne.mots.length - 1 ? (b + ligne.mots[k + 1].debut_s * fps) / 2 : b + 3;
      let i0 = Math.max(0, Math.round(borneA)), i1 = Math.min(n - 1, Math.round(borneB) - 1);
      while (i0 < i1 && !voise(i0)) i0++;
      while (i1 > i0 && !voise(i1)) i1--;
      if (voise(i0)) {
        a = i0;
        b = i1 + 1;
      }
    }
    b = Math.min(b, a + syl.length * SYLLABE_MAX + 1);
    // la dernière syllabe (accentuée) est un peu plus longue
    const poids = syl.map((s, i) => (i === syl.length - 1 && syl.length > 1 ? 1.3 : 1));
    const total = poids.reduce((x, y) => x + y, 0);
    let t = a;
    syl.forEach((s, i) => {
      const d = ((b - a) * poids[i]) / total;
      tranches.push({ a: t, b: t + d, s, dernier: i === syl.length - 1 });
      t += d;
    });
  });

  // 2. la bouche image par image
  for (const tr of tranches) {
    const i0 = Math.max(0, Math.round(tr.a)), i1 = Math.min(n, Math.max(Math.round(tr.b), Math.round(tr.a) + 1));
    const duree = i1 - i0;
    if (tr.s.accent) accents.push(i0);
    for (let i = i0; i < i1; i++) {
      const u = (i - i0) / duree;
      let b: Parole = tr.s.forme;
      if (tr.s.levres && i === i0 && duree >= 3) {
        b = 0;
        scelle[i] = 1;
      } else if (u >= 0.62 && duree >= 3) b = tr.s.forme === 2 ? 1 : tr.s.forme === 3 && tr.dernier ? 1 : tr.s.forme;
      if (env && b > 0) {
        const e = env[i] ?? 0;
        // creux de son au milieu d'un mot : la bouche se referme presque
        if (e < SEUIL_VOIX) b = (env[i - 1] ?? 0) < SEUIL_VOIX || (env[i + 1] ?? 0) < SEUIL_VOIX ? 0 : 1;
        else if (b === 2 && e < 0.2) b = 1;
        // (tour 2 : dès que la voix est forte — niveau > 0,5 — la bouche entrouverte, un trait de 2 px identique à la bouche
        // fermée sur un téléphone, devient une bouche ouverte : sur « Pyramide », Mondo paraissait muet)
        else if (b === 1 && (e > 0.5 || (e > 0.72 && tr.s.accent))) b = 2;
      }
      bouche[i] = b;
      energie[i] = env ? Math.min(1, env[i] ?? 0) : b === 0 ? 0.1 : b === 1 ? 0.45 : 0.9;
    }
  }
  // 3. la voix s'entend mais aucune syllabe n'est là (minutage décalé) : la bouche suit quand même le son
  if (env) {
    for (let i = 0; i < n; i++) {
      if (bouche[i] > 0 || scelle[i] || !voise(i)) continue;
      if (ligne.bornes_s && (i < ligne.bornes_s[0] * fps || i >= ligne.bornes_s[1] * fps)) continue; // hors du morceau dit par Mondo
      let proche: Tranche | null = null, ecart = 6;
      for (const tr of tranches) {
        const d = i < tr.a ? tr.a - i : i >= tr.b ? i - tr.b + 1 : 0;
        if (d < ecart) {
          ecart = d;
          proche = tr;
        }
      }
      if (!proche) continue;
      const e = env[i] ?? 0;
      bouche[i] = e < 0.22 ? 1 : proche.s.forme;
      energie[i] = Math.min(1, e);
    }
  }
  // 4. les silences : bouche fermée au bord des mots, bouche de l'expression au milieu d'un long silence
  const premier = tranches.length ? Math.max(0, Math.round(tranches[0].a)) : 0;
  const dernier = tranches.length ? Math.min(n - 1, Math.round(tranches[tranches.length - 1].b)) : 0;
  let i = Math.max(0, premier - 2);
  while (i <= Math.min(n - 1, dernier + 2)) {
    if (bouche[i] > 0) {
      i++;
      continue;
    }
    let j = i;
    while (j <= Math.min(n - 1, dernier + 2) && bouche[j] <= 0) j++;
    const trou = j - i;
    for (let k = i; k < j; k++) bouche[k] = trou >= 9 && k - i >= 3 && j - k > 3 ? -1 : 0;
    i = j;
  }
  // 5. pas de bouche d'une seule image (sauf la fermeture des p, b, m) : on la fond dans sa voisine
  for (let k = 1; k < n - 1; k++) {
    if (bouche[k] > 0 && bouche[k - 1] === bouche[k + 1] && bouche[k - 1] > 0 && bouche[k] !== bouche[k - 1] && bouche[k - 1] !== 0) {
      if (bouche[k] === 3 || bouche[k - 1] === 3) continue; // un « o » bref reste lisible
      bouche[k] = bouche[k - 1];
    }
  }
  return { from: ligne.from, bouche, energie, accents };
}

const cachePistes = new WeakMap<LigneVoix, Map<string, Piste>>();
function piste(ligne: LigneVoix, opts: OptionsBouches): Piste {
  let m = cachePistes.get(ligne);
  if (!m) cachePistes.set(ligne, (m = new Map()));
  const cle = `${ligne.from}:${opts.fps ?? 30}:${opts.enveloppe === false ? 'x' : Array.isArray(opts.enveloppe) ? 'e' : 'a'}`;
  let p = Array.isArray(opts.enveloppe) ? undefined : m.get(cle);
  if (!p) {
    p = pisteLigne(ligne, opts);
    if (!Array.isArray(opts.enveloppe)) m.set(cle, p);
  }
  return p;
}

const enListe = (l: LigneVoix | LigneVoix[]) => (Array.isArray(l) ? l : [l]);

const nu = (t: string) => t.toLowerCase().replace(/[^a-zàâäéèêëîïôöùûüçœ0-9]/g, '');
/**
 * Rang, dans `ligne.mots`, du mot désigné par `q` : un rang (rendu tel quel), un fragment de texte, ou
 * `[fragment, occurrence]`. Le mot ENTIER est cherché d'abord (« On » ne s'arrête pas sur « montaient »), puis,
 * s'il n'existe pas, le premier mot qui contient le fragment. `depuis` : rang où commence la recherche.
 */
export function rangMot(ligne: LigneVoix, q: number | string | [string, number], depuis = 0): number {
  if (typeof q === 'number') return q;
  const [fragment, occurrence] = typeof q === 'string' ? [q, 0] : q;
  for (const exact of [true, false]) {
    let vu = 0;
    for (let i = depuis; i < ligne.mots.length; i++) {
      const m = ligne.mots[i].mot;
      if ((exact ? nu(m) === nu(fragment) : m.toLowerCase().includes(fragment.toLowerCase())) && vu++ === occurrence) return i;
    }
  }
  throw new Error(`Mondo guide : mot « ${fragment} » (occurrence ${occurrence}) introuvable dans « ${ligne.mots.map((x) => x.mot).join(' ')} »`);
}
/**
 * Image (même base de temps que `ligne.from`) où commence un mot de la phrase : pour caler un geste sur un mot.
 *   G.balancer({ debut: imageMot(L11, ['On', 1]), milieu: imageMot(L11, 'débat'), fin: imageMot(L11, 'encore') })
 * `fin: true` : l'image où le mot finit.
 */
export function imageMot(ligne: LigneVoix, q: number | string | [string, number], fin = false, fps = 30): number {
  const m = ligne.mots[rangMot(ligne, q)];
  if (!m) throw new Error(`Mondo guide : la phrase n'a pas de mot de rang ${q}`);
  return ligne.from + Math.round((fin ? m.fin_s : m.debut_s) * fps);
}

const cacheExtraits = new WeakMap<LigneVoix, Map<string, LigneVoix>>();
/**
 * Un MORCEAU d'une phrase : Mondo ne dit que les mots `de` → `a` (compris), le reste est dit hors champ (lèvres
 * closes, pas de balancement). `de` / `a` : le rang du mot dans `ligne.mots`, ou un fragment de texte (premier mot
 * qui le contient ; `[fragment, occurrence]` pour le deuxième « On »). Sans `a` : jusqu'à la fin de la phrase.
 *   voix={extraitVoix(ligne('L11'), ['On', 1])}          // « On en débat encore. » (le second « On »)
 *   voix={extraitVoix(ligne('L07'), 'Alors', 'rythme')}  // « Alors, comment tenir ce rythme ? »
 * Le minutage (from) et le son restent ceux de la phrase entière ; le résultat est mis en cache (même objet à
 * chaque image : on peut l'appeler dans le rendu).
 */
export function extraitVoix(ligne: LigneVoix, de: number | string | [string, number], a?: number | string | [string, number]): LigneVoix {
  const cle = JSON.stringify([de, a ?? null]);
  let m = cacheExtraits.get(ligne);
  if (!m) cacheExtraits.set(ligne, (m = new Map()));
  let e = m.get(cle);
  if (!e) {
    const i0 = rangMot(ligne, de);
    const i1 = a === undefined ? ligne.mots.length - 1 : rangMot(ligne, a, typeof a === 'number' ? 0 : i0);
    // les mots hors du morceau sont gardés à part : leurs images sont rendues à la bouche de l'expression
    e = { ...ligne, mots: ligne.mots.slice(i0, i1 + 1), bornes_s: [i0 > 0 ? (ligne.mots[i0 - 1].fin_s + ligne.mots[i0].debut_s) / 2 : -1, i1 < ligne.mots.length - 1 ? (ligne.mots[i1].fin_s + ligne.mots[i1 + 1].debut_s) / 2 : Infinity] };
    m.set(cle, e);
  }
  return e;
}

/**
 * Les bouches de parole de Mondo pour une ou plusieurs phrases de la voix.
 *   const bouche = bouchesVoix(ligne('L01'));      // ligne() / VOIX de timing.ts
 *   <Mondo parole={bouche(f)} … />                 // f = image globale
 * Renvoie une fonction image → 0 (fermée), 1 (entrouverte), 2 (ouverte), 3 (« o »), ou `undefined` hors de la
 * phrase et au milieu d'un long silence (la bouche de l'expression revient). MondoGuide le fait tout seul
 * avec sa prop `voix`.
 */
export function bouchesVoix(lignes: LigneVoix | LigneVoix[], opts: OptionsBouches = {}): (f: number) => Parole | undefined {
  const liste = enListe(lignes);
  const avance = opts.avance ?? 1;
  return (f: number) => {
    for (const l of liste) {
      const p = piste(l, opts);
      const i = Math.round(f + avance) - l.from;
      if (i < 0 || i >= p.bouche.length) continue;
      const b = p.bouche[i];
      if (b >= 0) return b as Parole;
    }
    return undefined;
  };
}

/**
 * Énergie de la parole (0 → 1) à l'image f : sert aux accents du corps (Mondo parle avec tout le corps).
 * `accent` = 1 sur la première image d'une syllabe accentuée, puis retombe en 5 images ;
 * `battue` = la même chose en geste : elle monte 2 images AVANT la syllabe accentuée (anticipation), culmine une image
 * après, retombe en 6 images ; `rang` = numéro de la syllabe accentuée en cours (pour alterner gauche / droite).
 */
export function energieVoix(lignes: LigneVoix | LigneVoix[], f: number, opts: OptionsBouches = {}): { niveau: number; accent: number; parle: boolean; battue: number; rang: number } {
  let niveau = 0, accent = 0, parle = false, battue = 0, rang = 0;
  let base = 0;
  for (const l of enListe(lignes)) {
    const p = piste(l, opts);
    const i = Math.round(f) - l.from;
    if (i >= -2 && i < p.bouche.length + 2) {
      for (let k = -2; k <= 2; k++) niveau = Math.max(niveau, (p.energie[i + k] ?? 0) * (1 - Math.abs(k) * 0.3));
      if (i >= 0 && i < p.bouche.length && p.bouche[i] >= 0) parle = true;
      p.accents.forEach((a, n) => {
        const d = i - a;
        if (d >= 0 && d < 6) accent = Math.max(accent, 1 - d / 6);
        if (d > -3 && d < 7) {
          const b = d < 1 ? Math.sin((Math.PI / 2) * ((d + 3) / 4)) : Math.cos((Math.PI / 2) * ((d - 1) / 6));
          if (b > battue) {
            battue = b;
            rang = base + n;
          }
        }
      });
    }
    base += p.accents.length;
  }
  return { niveau, accent, parle, battue, rang };
}

/** Vue de contrôle : une ligne de texte, un caractère par image (« _ » fermée, « - » entrouverte, « O » ouverte, « o » ronde, « . » hors parole). */
export function tracerBouches(ligne: LigneVoix, opts: OptionsBouches = {}): string {
  const p = piste(ligne, opts);
  return Array.from(p.bouche, (b) => (b < 0 ? '.' : '_-Oo'[b])).join('');
}
