import type { Cam, V3 } from '../../kit/camera';
import { LUNE_MAISON, PX, vieMascotte } from '../c/Mascotte';
import type { Cran, Expression, Parole, Paupiere } from '../c/visage';
import { add, ancreEcran, dot, mul, profondeurNette, repereCam, retardEcran, sub, unit, versEcran, DIAMETRE_MONDO, ECRAN_H, ECRAN_L } from './ecran';
import type { Apport, Contexte, Geste } from './gestes';
import { bouchesVoix, energieVoix, LigneVoix } from './levres';
import type { LumiereMondo } from './lumiere';
import { FILIGRANE } from '../Filigrane';

// La POSE de Mondo guide à une image : où est son corps, où est sa lune (dans le monde), quelle tête il fait.
// Fonction pure de l'image : <MondoGuide> la dessine, et un réalisateur peut l'appeler lui-même pour accrocher
// quelque chose à Mondo (une corde à sa lune, une étincelle à son œil).

/** Mondo accroché à l'ÉCRAN : centre du corps au pixel (x, y), diamètre `largeur` px. */
export type PlaceEcran = {
  x: number;
  y: number;
  /** diamètre du corps à l'écran, en px (20 % de la largeur = 216) */
  largeur: number;
  /** profondeur le long de l'axe de la caméra, en blocs. Par défaut : la mise au point de la caméra (Mondo est net comme le sujet) */
  distance?: number;
  /** ou bien sa taille dans le monde (1 = 1,5 bloc) : la profondeur en découle */
  taille?: number;
  /**
   * hauteur (y, monde) du sol ou du décor sous lui : il ne s'y enfonce jamais. Si, à la profondeur demandée, son bas
   * passait sous `sol`, la profondeur est raccourcie jusqu'à ce qu'il flotte juste au-dessus (sans effet avec `taille`)
   */
  sol?: number;
  /**
   * taille MONDE maximale (1 = 1,5 bloc). Pendant un grand recul la mise au point s'éloigne et Mondo, qui garde sa
   * taille à l'ÉCRAN, grossit dans le monde et part au loin avec le sujet (il peut passer derrière un premier plan ou
   * traverser le décor) : au-delà de `tailleMax`, la profondeur est raccourcie, il reste près de la caméra, devant tout
   * (sans effet avec `taille`). Par défaut : pas de limite.
   */
  tailleMax?: number;
};
/** Mondo posé librement dans le MONDE : `at` = centre du corps. */
export type PlaceMonde = { at: V3; taille?: number };

export type MondoGuideProps = {
  /** image courante. Même base de temps que cam(f), que les `from` de la voix et que les instants des gestes : en pratique l'image GLOBALE de la vidéo */
  f: number;
  /** la caméra du plan : une fonction de l'image (nécessaire pour le retard élastique) ou la caméra de l'image courante */
  cam: Cam | ((f: number) => Cam);
  /** accroché à l'écran… */
  ecran?: PlaceEcran;
  /** …ou posé dans le monde (l'un ou l'autre) */
  monde?: PlaceMonde;
  /** retard élastique de l'accroche à l'écran pendant un mouvement de caméra : 0 = collé, 1 = défaut */
  retard?: number;
  /** première image du plan (le retard ignore la caméra d'avant) */
  depuis?: number;
  /** phrase(s) de la voix qu'il dit : ses lèvres suivent les mots (ligne('L01') de timing.ts) */
  voix?: LigneVoix | LigneVoix[];
  /** gestes (voir gestes.ts : G.pointer, G.rebondir, …) */
  gestes?: Geste[];
  /** expression de fond (les gestes la remplacent le temps qu'ils durent) */
  expression?: Expression;
  /** regard de fond ; par défaut il nous regarde quand il parle, et laisse vivre son regard sinon */
  regard?: [Cran, Cran];
  /** bouche imposée (sinon celle de `voix`) */
  parole?: Parole;
  /** lumière propre (LUMIERE_MONDO.desert par défaut) */
  lumiere?: LumiereMondo;
  /** ombre portée sur le décor (true par défaut) */
  ombre?: boolean;
  visible?: boolean;
  /** à quel point il lève le visage vers une caméra en plongée (0 → 1, défaut 0,6) */
  faceCamera?: number;
  /**
   * plafond (doux) du lacet des gestes, en degrés (défaut 52) : Mondo est une planète plate de face, il ne se montre
   * jamais de profil ; un « demi-tour » s'arrête de trois quarts, le visage encore lisible. Infinity = libre.
   */
  tourMax?: number;
  /** à quel point il parle avec tout le corps (sautillement, hochement et balancement sur les syllabes accentuées) : 0 = lèvres seules, 1 = défaut */
  verve?: number;
  /** false = la lune a le droit de passer devant le visage (par défaut elle contourne toujours le corps) */
  luneDegagee?: boolean;
  graine?: string;
  /** taille de l'image (1080 × 1920 par défaut) */
  W?: number;
  H?: number;
};

export type PoseMondo = {
  visible: boolean;
  /** centre du corps (monde), flottement compris */
  centre: V3;
  /** taille (1 = 1,5 bloc) et diamètre en blocs */
  taille: number;
  diametre: number;
  /** centre de la LUNE dans le monde : c'est là qu'on attache une corde */
  lune: V3;
  /** orientation de la lune (degrés, ordre YXZ) et son échelle (étirement compris) */
  luneRot: V3;
  luneEchelle: V3;
  /** côté de la lune, en blocs */
  luneCote: number;
  /** où il est vraiment à l'écran (centre du corps, diamètre) : pour vérifier les zones interdites */
  ecran: { x: number; y: number; largeur: number };
  /** où est sa lune à l'écran (centre, côté en px) */
  luneEcran: { x: number; y: number; cote: number };
  /** repère de Mondo : X = droite de l'écran (à plat), Y = haut, Z = vers la caméra (à plat) */
  X: V3;
  Y: V3;
  Z: V3;
  // ——— ce que reçoit la mascotte ———
  at: V3;
  rot: V3;
  ecrase: number;
  expression: Expression;
  regard?: [Cran, Cran];
  paupiere?: Paupiere;
  joues?: boolean;
  parole?: Parole;
  /** vrai pendant qu'il prononce une phrase */
  parle: boolean;
  /**
   * plan de coupe (monde) posé par un geste (G.surgir avec `bord`) : seuls les points où normale · p + constante ≥ 0
   * sont dessinés ; null = pas de coupe
   */
  coupe: { normale: V3; constante: number } | null;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
/** Écart d'angle ramené entre −180 et 180. */
const ecartAngle = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

type Somme = {
  dep: V3;
  ecrase: number;
  tangage: number;
  lacet: number;
  roulis: number;
  expression?: Expression;
  regard?: [Cran, Cran];
  paupiere?: Paupiere;
  joues?: boolean;
  parole?: Parole;
  luneDecal: V3;
  cache: boolean;
  coupe?: V3 | [V3, V3];
  lunes: NonNullable<Apport['lune']>[];
};

function sommer(gestes: Geste[], c: Contexte): Somme {
  const s: Somme = { dep: [0, 0, 0], ecrase: 0, tangage: 0, lacet: 0, roulis: 0, luneDecal: [0, 0, 0], cache: false, lunes: [] };
  for (const g of gestes) {
    const a = g(c);
    if (!a) continue;
    if (a.dep) s.dep = add(s.dep, a.dep);
    s.ecrase += a.ecrase ?? 0;
    s.tangage += a.tangage ?? 0;
    s.lacet += a.lacet ?? 0;
    s.roulis += a.roulis ?? 0;
    if (a.expression !== undefined) s.expression = a.expression;
    if (a.regard !== undefined) s.regard = a.regard;
    if (a.paupiere !== undefined) s.paupiere = a.paupiere;
    if (a.joues !== undefined) s.joues = a.joues;
    if (a.parole !== undefined) s.parole = a.parole;
    if (a.luneDecal) s.luneDecal = add(s.luneDecal, a.luneDecal);
    if (a.cache) s.cache = true;
    if (a.coupe) s.coupe = a.coupe;
    if (a.lune && a.lune.poids !== 0) s.lunes.push(a.lune);
  }
  return s;
}

/** Vecteur du repère de Mondo → monde. */
const versMonde = (v: V3, X: V3, Y: V3, Z: V3): V3 => [X[0] * v[0] + Y[0] * v[1] + Z[0] * v[2], X[1] * v[0] + Y[1] * v[1] + Z[1] * v[2], X[2] * v[0] + Y[2] * v[1] + Z[2] * v[2]];

/** Orientation (degrés, ordre YXZ) qui tourne l'axe +Z d'un pavé vers la direction d. */
function viser(d: V3): V3 {
  const u = unit(d);
  return [-deg(Math.asin(clamp(u[1], -1, 1))), deg(Math.atan2(u[0], u[2])), 0];
}

/**
 * La pose complète de Mondo guide à l'image `p.f` (mêmes props que <MondoGuide>).
 *   const pose = poseMondoGuide(props);
 *   <Corde de={TRAINEAU} a={pose.lune} />     // la corde suit la lune
 */
export function poseMondoGuide(p: MondoGuideProps): PoseMondo {
  const W = p.W ?? ECRAN_L, H = p.H ?? ECRAN_H;
  const graine = p.graine ?? 'mondo';
  const camDe = typeof p.cam === 'function' ? p.cam : null;
  const cam = camDe ? camDe(p.f) : (p.cam as Cam);
  const rc = repereCam(cam, W, H);

  // ——— 1. où est-il ? ———
  let centre0: V3, taille: number, pxParBloc: number;
  let glisse = { dx: 0, dy: 0, dz: 0 };
  if (p.ecran) {
    const e = p.ecran;
    // profondeur retenue pour une caméra donnée : celle demandée (ou la mise au point), raccourcie pour rester au-dessus du sol
    const profondeur = (c: Cam): number => {
      if (e.distance === undefined && e.taille !== undefined) return ancreEcran(c, e.x, e.y, { largeur: e.largeur, taille: e.taille }, W, H).distance;
      let d = e.distance ?? profondeurNette(c);
      if (e.sol !== undefined && c.pos[1] > e.sol) {
        const r = c === cam ? rc : repereCam(c, W, H);
        // le long du rayon du pixel : y(d) = pos.y + uy·d ; rayon de Mondo = largeur·d / (2·focale), plus 12 % d'air
        const uy = r.avant[1] + (r.droite[1] * (e.x - W / 2) + r.haut[1] * (H / 2 - e.y)) / r.focale;
        const pente = uy - (0.62 * e.largeur) / r.focale;
        if (pente < 0) d = Math.min(d, (c.pos[1] - e.sol) / -pente);
      }
      if (e.tailleMax !== undefined) d = Math.min(d, (DIAMETRE_MONDO * e.tailleMax * (H / 2 / Math.tan((c.fov * Math.PI) / 360))) / e.largeur);
      return d;
    };
    const net = ancreEcran(cam, e.x, e.y, { largeur: e.largeur, distance: profondeur(cam) }, W, H);
    if (camDe && (p.retard ?? 1) > 0) glisse = retardEcran(p.f, camDe, e.x, e.y, profondeur, p.retard ?? 1, 0.3 * e.largeur, p.depuis, W, H);
    const a = ancreEcran(cam, e.x + glisse.dx, e.y + glisse.dy, net.distance * (1 + glisse.dz), W, H);
    centre0 = a.centre;
    taille = net.taille;
    pxParBloc = a.pxParBloc;
  } else {
    centre0 = p.monde?.at ?? [0, 1, 0];
    taille = p.monde?.taille ?? 1;
    pxParBloc = rc.focale / Math.max(0.2, dot(sub(centre0, cam.pos), rc.avant));
  }
  const diametre = DIAMETRE_MONDO * taille;

  // ——— 2. son repère : tourné vers la caméra, à plat ———
  const vers = sub(cam.pos, centre0);
  const l = Math.hypot(vers[0], vers[2]) || 1;
  const Z: V3 = [vers[0] / l, 0, vers[2] / l];
  const X: V3 = [Z[2], 0, -Z[0]];
  const Y: V3 = [0, 1, 0];
  const lacetFace = deg(Math.atan2(vers[0], vers[2]));
  const elevation = deg(Math.atan2(vers[1], l));

  // ——— 3. les gestes ———
  const gestes = p.gestes ?? [];
  const ctx: Contexte = { f: p.f, centre: centre0, diametre, X, Y, Z, cam, W, H };
  const s = sommer(gestes, ctx);
  // la lune suit le corps avec 3 images de retard (les déplacements des gestes seulement)
  const sAvant = gestes.length ? sommer(gestes, { ...ctx, f: p.f - 3 }) : s;

  // ——— 4. la parole : les lèvres, et tout le corps qui accompagne ———
  const voix = p.voix;
  const bouche = p.parole ?? s.parole ?? (voix ? bouchesVoix(voix)(p.f) : undefined);
  const en = voix ? energieVoix(voix, p.f) : { niveau: 0, accent: 0, parle: false, battue: 0, rang: 0 };
  const ouverture = bouche === undefined ? 0 : bouche === 0 ? 0 : bouche === 1 ? 0.5 : 1;
  // il parle avec tout le corps : à chaque syllabe accentuée il se tasse un rien (2 images avant), s'étire et
  // sautille, hoche, et penche d'un côté puis de l'autre
  const verve = p.verve ?? 1;
  const cote = en.rang % 2 ? 1 : -1;
  const ecrase = 1 + s.ecrase + 0.025 * ouverture + verve * (0.065 * en.battue - 0.03 * en.accent * (1 - en.battue));
  const hoche = verve * 5 * en.battue;
  const balance = verve * 5.5 * cote * en.battue;
  const saut = verve * 0.055 * en.battue;

  // ——— 5. le corps ———
  const vie = vieMascotte(p.f, graine);
  const dep = versMonde(mul(s.dep, diametre), X, Y, Z);
  const centre = add(add(centre0, dep), [0, vie.flotte * taille + saut * diametre, 0]);
  // inertie de l'accroche : il penche du côté où il traîne
  const largeurPx = diametre * pxParBloc;
  const inertieRoulis = p.ecran ? clamp((-glisse.dx / Math.max(1, largeurPx)) * 55, -14, 14) : 0;
  const inertieTangage = p.ecran ? clamp((glisse.dy / Math.max(1, largeurPx)) * 30, -8, 8) : 0;
  const tangage = -elevation * (p.faceCamera ?? 0.6) + s.tangage + hoche + inertieTangage;
  const tourMax = p.tourMax ?? 52;
  const lacet = lacetFace + (Number.isFinite(tourMax) ? tourMax * Math.tanh(s.lacet / tourMax) : s.lacet) - 0.6 * balance;
  const roulis = s.roulis + inertieRoulis + balance;

  // ——— 6. la lune ———
  const vieLune = vieMascotte(p.f - 5, graine);
  const derive: V3 = [0.5 * Math.sin((2 * Math.PI * (p.f + 20)) / 110), 0.8 * Math.sin((2 * Math.PI * (p.f + 47)) / 76), 0];
  // sa place au repos tourne avec la tête (roulis et tangage des gestes)
  const m: V3 = [LUNE_MAISON[0] + derive[0], LUNE_MAISON[1] + derive[1], LUNE_MAISON[2]];
  const cr = Math.cos(rad(roulis)), sr = Math.sin(rad(roulis));
  const ct = Math.cos(rad(s.tangage)), st = Math.sin(rad(s.tangage));
  const m1: V3 = [m[0] * cr - m[1] * sr, m[0] * sr + m[1] * cr, m[2]];
  const m2: V3 = [m1[0], m1[1] * ct - m1[2] * st, m1[1] * st + m1[2] * ct];
  const depAvant = versMonde(mul(sAvant.dep, diametre), X, Y, Z);
  // elle traîne aussi un peu plus que lui derrière la caméra
  const traine = p.ecran ? add(mul(rc.droite, (glisse.dx * 0.55) / pxParBloc), mul(rc.haut, (-glisse.dy * 0.55) / pxParBloc)) : ([0, 0, 0] as V3);
  const centreLune = add(add(add(centre0, depAvant), [0, vieLune.flotte * taille, 0]), traine);
  let lune = add(centreLune, versMonde(mul(m2, PX * taille), X, Y, Z));
  // orientation au repos : elle se dandine
  let luneRot: V3 = [-10 + 4 * Math.sin((2 * Math.PI * p.f) / 90), lacetFace - 22 + 8 * Math.sin((2 * Math.PI * (p.f + 15)) / 130), 9 + roulis * 0.6];
  let etire = 1, grossit = 1;
  for (const cible of s.lunes) {
    const but = cible.monde ?? add(centre, versMonde(mul(cible.local ?? LUNE_MAISON, PX * taille), X, Y, Z));
    lune = [lune[0] + (but[0] - lune[0]) * cible.poids, lune[1] + (but[1] - lune[1]) * cible.poids, lune[2] + (but[2] - lune[2]) * cible.poids];
    const k = clamp(cible.poids, 0, 1);
    const rot: V3 | null = cible.rot ? [cible.rot[0], lacetFace + cible.rot[1], cible.rot[2]] : cible.vise ? viser(cible.vise) : null;
    if (rot) luneRot = [luneRot[0] + (rot[0] - luneRot[0]) * k, luneRot[1] + ecartAngle(luneRot[1], rot[1]) * k, luneRot[2] + (rot[2] - luneRot[2]) * k];
    if (cible.etire !== undefined) etire += (cible.etire - 1) * (cible.vise ? 1 : k);
    if (cible.grossit !== undefined) grossit *= cible.grossit;
  }
  lune = add(lune, versMonde(mul(s.luneDecal, diametre), X, Y, Z));
  // la lune ne passe JAMAIS devant le visage : quand son trajet d'un geste au suivant (du menton à la flèche, de la
  // corde aux « deux avis ») coupe le disque du corps vu de la caméra, elle le contourne par le bord
  if (p.luneDegagee !== false) {
    const R = diametre / 2, mini = R * 1.02;
    const rel = sub(lune, centre);
    const lx = dot(rel, rc.droite), ly = dot(rel, rc.haut), lz = -dot(rel, rc.avant); // lz > 0 : du côté de la caméra
    const r = Math.hypot(lx, ly);
    if (r < mini && lz > -0.3 * R) {
      const pousse = (mini - r) * clamp(1 + lz / (0.3 * R), 0, 1);
      const ux = r > 1e-4 ? lx / r : Math.SQRT1_2, uy = r > 1e-4 ? ly / r : Math.SQRT1_2;
      lune = add(lune, add(mul(rc.droite, ux * pousse), mul(rc.haut, uy * pousse)));
    }
  }
  const fin = 1 / Math.sqrt(Math.max(0.3, etire));
  const luneEchelle: V3 = [taille * fin * grossit, taille * fin * grossit, taille * etire * grossit];

  // ——— 7. la ligne de coupe : le plan qui passe par la caméra et par l'arête, on garde le dessus ———
  let coupe: PoseMondo['coupe'] = null;
  if (s.coupe) {
    const deux = Array.isArray(s.coupe[0]);
    const p1 = (deux ? s.coupe[0] : s.coupe) as V3;
    const le = deux ? sub((s.coupe as [V3, V3])[1], p1) : rc.droite;
    const r = sub(p1, cam.pos);
    let n = unit([le[1] * r[2] - le[2] * r[1], le[2] * r[0] - le[0] * r[2], le[0] * r[1] - le[1] * r[0]]);
    if (dot(n, rc.haut) < 0) n = mul(n, -1);
    coupe = { normale: n, constante: -dot(n, cam.pos) };
  }

  // ——— 8. le visage ———
  const regard = s.regard ?? p.regard ?? (en.parle ? ([0, 0] as [Cran, Cran]) : undefined);
  const ec = versEcran(cam, centre, W, H, rc);
  const el = versEcran(cam, lune, W, H, rc);
  return {
    visible: p.visible !== false && !s.cache,
    centre,
    taille,
    diametre,
    lune,
    luneRot,
    luneEchelle,
    luneCote: 6 * PX * taille * grossit,
    ecran: { x: ec.x, y: ec.y, largeur: (diametre * rc.focale) / Math.max(0.2, ec.profondeur) },
    luneEcran: { x: el.x, y: el.y, cote: (6 * PX * taille * grossit * Math.max(1, etire) * rc.focale) / Math.max(0.2, el.profondeur) },
    X,
    Y,
    Z,
    at: [centre[0], centre[1] - (0.75 + vie.flotte) * taille, centre[2]],
    rot: [tangage, lacet, roulis],
    ecrase,
    expression: s.expression ?? p.expression ?? 'neutre',
    regard,
    paupiere: s.paupiere,
    joues: s.joues,
    parole: bouche,
    parle: en.parle,
    coupe,
  };
}

// ---------------------------------------------------------------------------------------------
// Les zones où Mondo ne doit jamais entrer (contrat de mise en scène)
// ---------------------------------------------------------------------------------------------

/** Bande des sous-titres (px) : ni le corps ni la lune de Mondo n'y entrent pendant que la voix parle. */
export const BANDE_SOUS_TITRES = { y0: 1180, y1: 1420 };
/** Coin du filigrane (px), avec ses 25 px d'air (voir ../Filigrane.tsx). */
export const COIN_FILIGRANE = { x0: FILIGRANE.zone.x0 - 25, y0: FILIGRANE.zone.y0 - 25, x1: FILIGRANE.zone.x1 + 25, y1: FILIGRANE.zone.y1 + 25 };

export type ZoneInterdite = 'sousTitres' | 'filigrane' | 'horsCadre' | 'enterre';

/**
 * Les zones interdites que Mondo touche à cette image (tableau vide = tout va bien) : la bande des sous-titres,
 * le coin du filigrane, ou le bord de l'image (corps coupé de plus d'un quart). La lune compte comme le corps.
 *   const fautes = zonesTouchees(poseMondoGuide(props));   // à passer sur toutes les images d'un plan
 * `sousTitres: false` pour un moment sans voix (la bande est alors libre).
 * `sol` (y monde du décor sous lui) : ajoute la faute 'enterre' quand le bas de son corps passe sous cette hauteur
 * (à ne pas donner pendant un G.surgir, où il est en bas exprès).
 */
export function zonesTouchees(pose: PoseMondo, opts: { sousTitres?: boolean; sol?: number; W?: number; H?: number } = {}): ZoneInterdite[] {
  if (!pose.visible) return [];
  const W = opts.W ?? ECRAN_L, H = opts.H ?? ECRAN_H;
  const r = pose.ecran.largeur / 2, c = pose.luneEcran.cote * 0.6;
  const boites = [
    { x0: pose.ecran.x - r, y0: pose.ecran.y - r, x1: pose.ecran.x + r, y1: pose.ecran.y + r },
    { x0: pose.luneEcran.x - c, y0: pose.luneEcran.y - c, x1: pose.luneEcran.x + c, y1: pose.luneEcran.y + c },
  ];
  const fautes = new Set<ZoneInterdite>();
  // pendant un G.surgir avec `bord`, ce qui est sous la ligne de coupe n'est pas dessiné : on ne le compte pas
  const coupe = pose.coupe;
  const sousLaCoupe = (p: V3) => !!coupe && dot(coupe.normale, p) + coupe.constante < 0;
  const centres = [pose.centre, pose.lune];
  for (const [i, b] of boites.entries()) {
    if (sousLaCoupe(centres[i])) continue;
    if (opts.sousTitres !== false && b.y1 > BANDE_SOUS_TITRES.y0 && b.y0 < BANDE_SOUS_TITRES.y1 && b.x1 > 0 && b.x0 < W) fautes.add('sousTitres');
    if (b.x1 > COIN_FILIGRANE.x0 && b.x0 < COIN_FILIGRANE.x1 && b.y1 > COIN_FILIGRANE.y0 && b.y0 < COIN_FILIGRANE.y1) fautes.add('filigrane');
  }
  if (opts.sol !== undefined && pose.centre[1] - 0.46 * pose.diametre < opts.sol) fautes.add('enterre');
  const k = 0.25 * pose.ecran.largeur;
  if (boites[0].x0 < -k || boites[0].x1 > W + k || boites[0].y0 < -k || boites[0].y1 > H + k) fautes.add('horsCadre');
  return [...fautes];
}
