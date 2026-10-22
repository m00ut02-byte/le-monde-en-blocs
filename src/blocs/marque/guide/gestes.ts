import type { Cam, V3 } from '../../kit/camera';
import { E, bump, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { PX } from '../c/Mascotte';
import type { Cran, Expression, Parole, Paupiere } from '../c/visage';
import { add, dot, long, mul, repereCam, sub, unit, versEcran, ECRAN_H, ECRAN_L, DIAMETRE_MONDO } from './ecran';

// Les GESTES de Mondo guide : des fonctions pures de l'image, à empiler dans la prop `gestes` de <MondoGuide>.
//
//   gestes={[
//     G.pointer({ a: motDe('L01', 'bloc'), fin: motDe('L01', 'toutes'), cible: LOGEMENT }),
//     G.rebondir({ a: IMPACT }),
//   ]}
//
// Chaque geste a ses INSTANTS CLÉS en images (la même base de temps que le `f` donné à MondoGuide : en
// pratique l'image globale de la vidéo, donc directement motDe() / motAt()). Par convention :
//   `a`           = l'instant qui se cale sur le mot ou sur l'événement (le départ de la lune, l'impact, le sursaut) ;
//                   l'anticipation se joue AVANT `a`, le dépassement et l'amorti après ;
//   `debut`/`fin` = pour un geste tenu (pencher, tirer, balancer) : il s'installe à `debut`, se défait à `fin`.
// Les gestes s'additionnent (écrasement, rotations, déplacement) ; pour l'expression, le regard et la position de
// la lune, le DERNIER geste actif de la liste l'emporte.
//
// Repère des gestes (le « repère de Mondo », fixe pendant un geste) : x = vers la droite de l'ÉCRAN (à l'horizontale),
// y = le haut du monde, z = vers la caméra (à l'horizontale). Les longueurs sont en DIAMÈTRES de Mondo (dep, luneDecal)
// ou en pixels-planète pour la lune « locale » (24 px = un diamètre ; la lune au repos est en [9.6, 8.8, 10.6]).

export type Contexte = {
  f: number;
  /** centre du corps avant les gestes (monde) */
  centre: V3;
  /** diamètre du corps, en blocs */
  diametre: number;
  /** repère de Mondo (vecteurs unitaires du monde) */
  X: V3;
  Y: V3;
  Z: V3;
  cam: Cam;
  W: number;
  H: number;
};

export type CibleLune = {
  /** position visée, dans le monde… */
  monde?: V3;
  /** …ou dans le repère de Mondo, en pixels-planète depuis son centre */
  local?: V3;
  /** 0 = la lune reste où elle était, 1 = sur la cible ; < 0 (anticipation) et > 1 (dépassement) sont permis */
  poids: number;
  /** direction (monde) vers laquelle la lune se tourne et s'étire */
  vise?: V3;
  /** orientation imposée, en degrés dans le repère de Mondo [tangage, lacet, roulis] */
  rot?: V3;
  /** étirement le long de `vise` (1 = cube) */
  etire?: number;
  /** grossissement de la lune (1 = sa taille) : elle « claque » plus gros quand elle désigne, pour se lire sur un téléphone */
  grossit?: number;
};

export type Apport = {
  /** déplacement du corps, en diamètres, dans le repère de Mondo */
  dep?: V3;
  /** écrasement (−) / étirement (+) ajouté à 1 */
  ecrase?: number;
  /** rotations ajoutées, en degrés : tangage (+ = il regarde vers le bas), lacet (+ = il tourne la tête vers la droite de l'écran), roulis (+ = il penche vers la gauche de l'écran) */
  tangage?: number;
  lacet?: number;
  roulis?: number;
  expression?: Expression;
  regard?: [Cran, Cran];
  paupiere?: Paupiere;
  joues?: boolean;
  parole?: Parole;
  lune?: CibleLune;
  /** décalage de la lune, en diamètres, dans le repère de Mondo */
  luneDecal?: V3;
  /** true = Mondo n'est pas dessiné (avant de surgir) */
  cache?: boolean;
  /**
   * LIGNE DE COUPE : tout ce qui, VU DE LA CAMÉRA, est sous cette ligne n'est pas dessiné (ni le corps, ni la lune, ni
   * leur ombre). Un point du monde = la ligne horizontale de l'image qui passe par ce point ; deux points = la droite
   * qui les joint (une arête du décor). Sert à surgir de derrière un bord sans dépendre de la profondeur.
   */
  coupe?: V3 | [V3, V3];
};

export type Geste = (c: Contexte) => Apport | null;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const deg = (r: number) => (r * 180) / Math.PI;
/** Coordonnées d'un vecteur du monde dans le repère de Mondo. */
const dansRepere = (c: Contexte, v: V3): V3 => [dot(v, c.X), dot(v, c.Y), dot(v, c.Z)];
/** Rayon du corps et côté de la lune, en blocs. */
const rayon = (c: Contexte) => c.diametre / 2;
const COTE_LUNE = 6 / 24; // en diamètres

// ---------------------------------------------------------------------------------------------
// Pointer : un point du monde → une position de lune, un regard, une attitude
// ---------------------------------------------------------------------------------------------

export type Pointage = {
  /** position de la lune (centre), dans le monde */
  lune: V3;
  /** la même, en pixels-planète dans le repère de la mascotte tournée vers la caméra (prop `luneAt` de <Mondo>) */
  luneAt: V3;
  /** direction corps → cible (monde, unitaire) et direction « aplatie » réellement suivie par la lune */
  dir: V3;
  vise: V3;
  /** regard de la mascotte vers la cible */
  regard: [Cran, Cran];
  /** attitude du corps tournée vers la cible, en degrés (à ajouter à l'orientation face caméra) */
  lacet: number;
  tangage: number;
  roulis: number;
  /** distance corps → cible, en blocs */
  distance: number;
};

/**
 * Convertit un point du monde en POSE DE POINTAGE : où mettre la lune pour qu'elle désigne `cible`, vers où
 * regarder, comment tourner le corps. Géométrie seule (pas de temps) : le geste `G.pointer` y ajoute
 * l'anticipation, le trajet et le dépassement.
 *  - la lune se place sur la droite corps → cible, à `portee` rayons du centre (1,75 par défaut), sans jamais
*    dépasser la cible ; avec une caméra, la part « en profondeur » de la direction est aplatie pour que la lune
 *    reste à côté du corps à l'écran (elle ne passe ni derrière lui ni devant son visage) ;
 *  - `centre` = centre du corps de Mondo (monde), `taille` = sa taille (1 = 1,5 bloc).
 */
export function pointerVers(cible: V3, centre: V3, opts: { taille?: number; cam?: Cam; portee?: number; W?: number; H?: number } = {}): Pointage {
  const taille = opts.taille ?? 1;
  const R = (DIAMETRE_MONDO * taille) / 2;
  const v = sub(cible, centre);
  const distance = long(v);
  const dir = unit(v);
  // repère de Mondo tourné vers la caméra (ou vers +Z sans caméra)
  let X: V3 = [1, 0, 0], Z: V3 = [0, 0, 1];
  const Y: V3 = [0, 1, 0];
  const ly = dot(dir, Y);
  let vise: V3 = dir, versCam: V3 = Z;
  let sx = dir[0], sy = ly;
  let portee = Math.max(R * 1.3, Math.min((opts.portee ?? 1.75) * R, distance - COTE_LUNE * R));
  if (opts.cam) {
    const W = opts.W ?? ECRAN_L, H = opts.H ?? ECRAN_H;
    const vers = sub(opts.cam.pos, centre);
    const l = Math.hypot(vers[0], vers[2]) || 1;
    Z = [vers[0] / l, 0, vers[2] / l];
    X = [Z[2], 0, -Z[0]];
    const r = repereCam(opts.cam, W, H);
    versCam = mul(r.avant, -1);
    // Ce que voit le spectateur, c'est l'IMAGE : la lune se place sur la droite qui joint, À L'ÉCRAN, Mondo à sa
    // cible (une direction prise dans le monde vise à côté dès que la caméra plonge ou que la cible est en
    // profondeur). On projette donc les deux points, et la lune part dans le plan de l'image le long de cette droite ;
    // la profondeur ne compte que pour 25 % (elle reste à côté du corps, ni derrière lui ni devant son visage).
    const pc = versEcran(opts.cam, centre, W, H, r), pt = versEcran(opts.cam, cible, W, H, r);
    const ex = pt.x - pc.x, ey = pt.y - pc.y, e = Math.hypot(ex, ey);
    if (pc.profondeur > 0.05 && pt.profondeur > 0.05 && e > 2) {
      sx = ex / e;
      sy = -ey / e;
      const fond = 0.25 * dot(dir, r.avant);
      vise = unit(add(add(mul(r.droite, sx), mul(r.haut, sy)), mul(r.avant, fond)));
      // jamais plus loin que la cible à l'image (cible juste derrière lui en profondeur : la lune reste près du corps)
      portee = Math.max(R * 1.3, Math.min(portee, (e * pc.profondeur) / r.focale - COTE_LUNE * R));
    } else {
      // cible derrière la caméra ou pile dans l'axe : direction du monde, profondeur aplatie
      const lx = dot(dir, X), lz = dot(dir, Z);
      const plat = unit([lx, ly, lz * 0.25]);
      vise = add(add(mul(X, plat[0]), mul(Y, plat[1])), mul(Z, plat[2]));
      sx = dot(dir, r.droite);
      sy = dot(dir, r.haut);
    }
  }
  const lx = dot(dir, X), lz = dot(dir, Z);
  // un peu en avant du corps (vers la caméra), pour qu'elle reste devant lui à l'image
  const lune = add(add(centre, mul(vise, portee)), mul(versCam, R * 0.35));
  const regard: [Cran, Cran] = [sx > 0.36 ? 1 : sx < -0.36 ? -1 : 0, sy > 0.36 ? -1 : sy < -0.36 ? 1 : 0];
  const angle = deg(Math.atan2(lx, Math.max(0.05, lz)));
  const local = sub(lune, centre);
  return {
    lune,
    luneAt: [dot(local, X) / (PX * taille), dot(local, Y) / (PX * taille), dot(local, Z) / (PX * taille)],
    dir,
    vise,
    regard,
    lacet: clamp(angle * 0.3, -24, 24),
    tangage: clamp(-deg(Math.asin(clamp(ly, -1, 1))) * 0.45, -18, 18),
    roulis: clamp(-9 * sx, -9, 9),
    distance,
  };
}

// ---------------------------------------------------------------------------------------------
// Les gestes
// ---------------------------------------------------------------------------------------------

/** Images des contacts d'un tapotement (pour caler des gouttes, un son). */
export const imagesTapes = (debut: number, coups = 3, periode = 5): number[] => Array.from({ length: coups }, (_, i) => debut + i * periode);

/** Durée de la montée d'une traction, en images, selon l'effort (0 = ça glisse, 1 = ça résiste). */
export const dureeTraction = (effort = 1) => Math.round(4 + 6 * clamp(effort, 0, 1));

/**
 * Profil d'UNE traction à l'image f (coup donné à l'image c) : −0,18 pendant l'élan (la lune repart vers la charge),
 * monte à 1 (elle tire), tient 2 images, puis revient à 0 (elle reprend la corde plus loin).
 */
function profilCoup(f: number, c: number, effort: number): number {
  const t = f - c, D = dureeTraction(effort);
  if (t < -3 || t > D + 7) return 0;
  if (t < 0) return -0.18 * Math.sin((Math.PI / 2) * ((t + 3) / 3));
  if (t <= D) {
    const u = t / D;
    // à sec : par à-coups (3 petites marches) ; mouillé : d'un trait
    const forme = effort > 0.5 ? 0.55 * u + 0.45 * (Math.floor(u * 3) + E.out(u * 3 - Math.floor(u * 3))) / 3 : E.out(u);
    return -0.18 + 1.18 * Math.min(1, forme);
  }
  if (t <= D + 2) return 1;
  return 1 - E.inOut((t - D - 2) / 5);
}

const parCoup = (v: number | number[] | undefined, i: number, defaut: number) => (Array.isArray(v) ? v[i] ?? v[v.length - 1] ?? defaut : v ?? defaut);

/**
 * Ce que la corde a AVANCÉ à l'image f, traction par traction : un tableau de valeurs 0 → 1 (une par coup). La charge
 * suit quand la lune tire et ne recule pas quand elle reprend la corde : position du traîneau = départ + somme des
 * (cran du coup × valeur). Donne les mêmes `coups` et le même `effort` qu'à G.tirer.
 */
export function avanceCorde(f: number, coups: number[], effort: number | number[] = 1): number[] {
  return coups.map((c, i) => {
    const e = clamp(parCoup(effort, i, 1), 0, 1);
    const t = f - c, D = dureeTraction(e);
    if (t <= 0) return 0;
    return t >= D ? 1 : clamp((profilCoup(f, c, e) + 0.18) / 1.18, 0, 1);
  });
}

export const G = {
  /**
   * POINTER un point du monde : les yeux partent d'abord, la lune recule (élan) puis file vers la cible en
   * s'étirant, dépasse, se cale ; le corps se tourne et penche vers la cible avec deux images de retard.
   * `a` = départ de la lune (à caler sur le mot) ; elle est en place 5 images plus tard ; `fin` = elle rentre.
   * `fleche` = variante « elle part comme une flèche et entraîne tout » (plus loin, plus étirée, elle tire le corps).
   * `grossit` = taille de la lune tant qu'elle désigne (1,35 par défaut ; 1 = inchangée).
   */
  pointer:
    (o: { a: number; fin: number; cible: V3; fleche?: boolean; portee?: number; elan?: number; expression?: Expression; grossit?: number }): Geste =>
    (c) => {
      const { a, fin } = o, elan = o.elan ?? 5, vol = o.fleche ? 4 : 5;
      if (c.f < a - elan - 2 || c.f > fin + 13) return null;
      const p = pointerVers(o.cible, c.centre, { taille: c.diametre / DIAMETRE_MONDO, cam: c.cam, portee: o.portee ?? (o.fleche ? 2.7 : 2.3), W: c.W, H: c.H });
      const w = (f: number) =>
        kf(f, [[a - elan, 0], [a - 1, -0.2, E.out], [a + vol, 1.14, E.outQuad], [a + vol + 3, 0.95], [a + vol + 7, 1], [fin, 1], [fin + 3, 1.06, E.out], [fin + 11, 0, E.inOut]]);
      const wl = w(c.f);
      const wc = w(c.f - 2); // le corps suit avec 2 images de retard
      const k = clamp(wc, 0, 1);
      const tenu = c.f > a + vol + 7 && c.f < fin;
      // pendant la tenue : deux petites piques vers la cible, et la flèche qui tire
      const pique = tenu ? 0.1 * bump(c.f, a + vol + 12, a + vol + 18) + (o.fleche ? 0.05 * Math.sin((c.f - a) * 0.9) : 0) : 0;
      const cibleLune = add(p.lune, mul(p.vise, pique * c.diametre));
      const v = dansRepere(c, p.vise);
      const tire = o.fleche ? 0.16 : 0.08;
      return {
        dep: [v[0] * tire * wc, v[1] * tire * wc, 0],
        ecrase: -0.07 * bump(c.f, a - elan, a + 1) + 0.08 * bump(c.f, a, a + vol + 2) + wobble(c.f, a + vol, 0.05, 3, 8),
        lacet: p.lacet * k,
        tangage: p.tangage * k,
        roulis: p.roulis * wc + wobble(c.f, a + vol, o.fleche ? 5 : 3, 2.6, 6) * Math.sign(p.roulis || 1),
        regard: c.f >= a - elan + 1 && c.f <= fin + 2 ? p.regard : undefined,
        expression: o.expression && c.f >= a - elan && c.f <= fin + 2 ? o.expression : undefined,
        lune: {
          monde: cibleLune,
          poids: wl,
          vise: p.vise,
          etire: 1 + 0.28 * clamp(wl, 0, 1) + (o.fleche ? 0.9 : 0.55) * bump(c.f, a - 1, a + vol + 1),
          // elle grossit en partant (un « pop »), puis reste un peu plus grosse tant qu'elle désigne
          grossit: 1 + ((o.grossit ?? 1.35) - 1) * (clamp(wl, 0, 1) + 0.5 * bump(c.f, a, a + vol + 4)),
        },
      };
    },

  /**
   * REBOND à un impact (le bloc se cale, « toc ») : Mondo est soulevé par l'onde, écrasé puis rebondit ;
   * surpris quelques images, puis ravi ; la lune sursaute avec deux images de retard. `a` = image de l'impact.
   */
  rebondir:
    (o: { a: number; force?: number; surprise?: number; joie?: number }): Geste =>
    (c) => {
      const t = c.f - o.a, force = o.force ?? 1, surprise = o.surprise ?? 7, joie = o.joie ?? 20;
      if (t < 0 || t > Math.max(45, surprise + joie)) return null;
      const saut = kf(c.f, [[o.a, 0], [o.a + 4, 0.2, E.out], [o.a + 9, 0, E.in]]) + wobble(c.f, o.a + 9, -0.035, 3, 7);
      return {
        dep: [0, saut * force, 0],
        ecrase: wobbleCos(c.f, o.a, -0.2 * force, 3.0, 6),
        roulis: wobble(c.f, o.a, 7 * force, 2.6, 5),
        tangage: wobble(c.f, o.a, -4 * force, 2.4, 6),
        expression: t < surprise ? 'surpris' : t < surprise + joie ? 'joie' : undefined,
        joues: t >= surprise && t < surprise + joie ? true : undefined,
        paupiere: t < surprise ? 0 : undefined,
        regard: t < surprise + 4 ? [0, 0] : undefined,
        luneDecal: [0, force * (wobble(c.f, o.a + 2, 0.3, 2.6, 5) + (t >= 2 ? 0.2 * Math.exp(-(t - 2) / 4) : 0)), 0],
      };
    },

  /** SURSAUT : il s'étire d'un coup vers le haut, yeux ronds, la lune bondit ; `a` = image du sursaut. */
  sursauter:
    (o: { a: number; force?: number; duree?: number; expression?: Expression | null }): Geste =>
    (c) => {
      const t = c.f - o.a, force = o.force ?? 1, duree = o.duree ?? 12;
      if (t < 0 || t > Math.max(40, duree)) return null;
      const expression = o.expression === null ? undefined : o.expression ?? 'surpris';
      return {
        dep: [0, force * (kf(c.f, [[o.a, 0], [o.a + 3, 0.17, E.out], [o.a + 8, 0, E.in]]) + wobble(c.f, o.a + 8, -0.03, 3, 7)), 0],
        ecrase: wobbleCos(c.f, o.a, 0.22 * force, 3.4, 6.5),
        roulis: wobble(c.f, o.a, -8 * force, 2.6, 5),
        expression: t < duree ? expression : undefined,
        paupiere: t < duree ? 0 : undefined,
        luneDecal: [wobble(c.f, o.a + 2, 0.06 * force, 3, 6), force * (kf(c.f, [[o.a + 1, 0], [o.a + 5, 0.36, E.out], [o.a + 11, 0, E.in]]) + wobble(c.f, o.a + 11, -0.08, 2.6, 5.5)), 0],
      };
    },

  /**
   * DEMI-TOUR : il se TASSE (anticipation), pivote d'un coup en s'étirant et en clignant, se cale en dépassant.
   * `a` = départ du pivot ; `angle` en degrés (+ = vers la droite de l'écran ; 70 par défaut : de trois quarts dos, on garde un profil ; 180 = de dos) ;
   * `retour` = image où il se retourne vers nous (facultatif).
   */
  demiTour:
    (o: { a: number; retour?: number; angle?: number; elan?: number; duree?: number }): Geste =>
    (c) => {
      const angle = o.angle ?? 70, elan = o.elan ?? 5, duree = o.duree ?? 7;
      const fin = o.retour !== undefined ? o.retour + duree + 14 : Infinity;
      if (c.f < o.a - elan - 1 || c.f > fin) return null;
      const s = Math.sign(angle) || 1;
      let lacet = -0.12 * angle * bump(c.f, o.a - elan, o.a + 1) + kf(c.f, [[o.a, 0], [o.a + duree, angle, E.outBack]]);
      let ecrase = -0.13 * bump(c.f, o.a - elan, o.a + 1) + 0.11 * bump(c.f, o.a, o.a + duree) + wobble(c.f, o.a + duree, 0.06, 3, 8);
      let roulis = -s * 8 * bump(c.f, o.a, o.a + duree + 2);
      let saut = 0.05 * bump(c.f, o.a, o.a + duree);
      let cligne = c.f >= o.a + 1 && c.f <= o.a + 3;
      if (o.retour !== undefined && c.f >= o.retour - 3) {
        const r = o.retour;
        lacet = angle + 0.08 * angle * bump(c.f, r - 3, r + 1) - kf(c.f, [[r, 0], [r + duree, angle, E.outBack]]);
        ecrase = -0.1 * bump(c.f, r - 3, r + 1) + 0.09 * bump(c.f, r, r + duree) + wobble(c.f, r + duree, 0.06, 3, 8);
        roulis = s * 7 * bump(c.f, r, r + duree + 2);
        saut = 0.05 * bump(c.f, r, r + duree);
        cligne = c.f >= r + 1 && c.f <= r + 3;
      }
      return { lacet, ecrase, roulis, dep: [0, saut, 0], paupiere: cligne ? 2 : undefined, luneDecal: [-s * 0.1 * bump(c.f, o.a, o.a + duree + 3), 0, 0] };
    },

  /**
   * SE PENCHER pour regarder (en bas, vers un trou) : petit recul, puis il bascule vers `vers` (point du monde ;
   * sans lui : vers l'avant), le regard plonge. Tenu de `debut` à `fin`. `angle` en degrés (26 par défaut).
   */
  pencher:
    (o: { debut: number; fin: number; vers?: V3; angle?: number; avance?: number; regard?: [Cran, Cran]; expression?: Expression }): Geste =>
    (c) => {
      const { debut, fin } = o;
      if (c.f < debut - 5 || c.f > fin + 9) return null;
      const angle = o.angle ?? 26, avance = o.avance ?? 0.12;
      const k = kf(c.f, [[debut - 4, 0], [debut, -0.16, E.out], [debut + 8, 1, E.outBack], [fin, 1], [fin + 8, 0, E.inOut]]);
      // direction du penché dans le repère de Mondo (à plat)
      let tx = 0, tz = 1, gx: Cran = 0;
      if (o.vers) {
        const d = dansRepere(c, sub(o.vers, c.centre));
        const l = Math.hypot(d[0], d[2]) || 1;
        tx = d[0] / l;
        tz = Math.max(0.25, d[2] / l);
        gx = tx > 0.35 ? 1 : tx < -0.35 ? -1 : 0;
      }
      const actif = c.f >= debut && c.f <= fin + 2;
      return {
        tangage: angle * tz * k,
        roulis: -angle * 0.75 * tx * k,
        lacet: 16 * tx * clamp(k, 0, 1),
        dep: [tx * avance * k, -0.09 * k, tz * avance * 0.6 * k],
        ecrase: -0.05 * clamp(k, 0, 1) + wobble(c.f, debut + 8, 0.04, 3, 8),
        regard: actif ? o.regard ?? [gx, 1] : undefined,
        expression: o.expression && actif ? o.expression : undefined,
        luneDecal: [-tx * 0.06 * k, 0.07 * k, 0],
      };
    },

  /**
   * SURGIR de derrière un bord : un coup d'œil d'abord (seuls les yeux dépassent, il regarde à gauche, à droite),
   * puis il jaillit en s'étirant, dépasse et se cale ; la lune arrive après lui. Avant, il est caché.
   * `a` = image où il a jailli (à caler 2 à 4 images avant son premier mot) ; le coup d'œil commence 12 images avant
   * (`coucou: false` : il jaillit directement, 6 images avant `a`). `de` = d'où il vient, en diamètres dans le repère
   * de Mondo ([0, −1.25, 0] = d'en dessous). Pour le cacher tant qu'il est en bas, deux moyens :
   *  - `bord` (conseillé) : un point du monde sur l'arête derrière laquelle il se cache (ou deux points de cette
   *    arête) : tout ce qui est sous cette ligne À L'IMAGE est coupé, quelle que soit sa profondeur. Place-le alors
   *    DEVANT le décor (prop `ecran.distance` un peu plus petite que celle de l'arête) : il n'entre jamais dans la
   *    pierre, et il semble quand même monter de derrière l'arête. C'est le seul moyen quand la caméra plonge (on voit
   *    le dessus du décor derrière l'arête : derrière elle, il sortirait du sol comme une taupe) ;
   *  - ou un vrai décor DEVANT lui : une profondeur plus grande que celle du bord, et une caméra plus BASSE que
   *    l'arête (bord d'une fosse vu d'en bas).
   * La coupe dure jusqu'à `a + 26` : sa place finale doit dépasser entièrement le bord à l'image.
   */
  surgir:
    (o: { a: number; de?: V3; coucou?: boolean; expression?: Expression; bord?: V3 | [V3, V3] }): Geste =>
    (c) => {
      const a = o.a, de = o.de ?? [0, -1.25, 0], coucou = o.coucou ?? true;
      const debut = a - (coucou ? 12 : 6);
      if (c.f < debut) return { cache: true };
      if (c.f > a + 26) return null;
      const q = (f: number) =>
        coucou
          ? kf(f, [[debut, 1], [debut + 4, 0.5, E.out], [debut + 8, 0.48], [debut + 9, 0.56, E.inOut], [a, -0.11, E.out], [a + 4, 0.03, E.inOut], [a + 8, 0, E.inOut]])
          : kf(f, [[debut, 1], [debut + 1, 1.04], [a, -0.12, E.out], [a + 4, 0.03, E.inOut], [a + 8, 0, E.inOut]]);
      const k = q(c.f), kl = q(c.f - 4);
      const guette = coucou && c.f >= debut + 2 && c.f < a - 3;
      return {
        dep: mul(de, k),
        ecrase: 0.13 * bump(c.f, a - 4, a + 1) + wobbleCos(c.f, a, -0.11, 3.2, 7) + (coucou ? 0.06 * bump(c.f, debut, debut + 5) : 0),
        roulis: (coucou ? kf(c.f, [[debut + 2, 0], [debut + 5, 10, E.out], [a - 3, 10], [a + 1, 0]]) : 0) + wobble(c.f, a, 6, 2.6, 5.5),
        regard: guette ? (c.f < debut + 6 ? [-1, 0] : [1, 0]) : c.f <= a + 3 ? [0, 0] : undefined,
        paupiere: guette ? 0 : undefined,
        expression: o.expression && c.f <= a + 10 ? o.expression : guette ? 'curieux' : undefined,
        // la lune traîne derrière lui et rattrape son retard en dépassant
        luneDecal: add(mul(de, (kl - k) * 0.9), [0, (guette ? -0.32 : 0) + wobble(c.f, a + 4, 0.14, 2.6, 5.5), 0]),
        coupe: o.bord,
      };
    },

  /**
   * TIRER UNE CORDE avec la lune. La lune vient saisir la corde au point `prise` (monde) à `debut`, donne un coup
   * à chaque image de `coups` (élan de 3 images, traction de `course` blocs dans la direction `vers`, puis elle
   * reprend la corde), lâche à `fin`. La position MONDE de la lune est exportée par poseMondoGuide(...).lune :
   * attache la corde là. Le traîneau avance de avanceCorde(f, coups, effort)[i] × son cran à chaque coup.
   * `effort` (un nombre, ou un par coup) : 1 = à sec (lent, par à-coups, il s'étire de 20 %, joues rouges, la lune
   * tremble) ; 0 = ça glisse (un trait vif). `course` : un nombre ou un par coup.
   * `vers` = direction de traction (monde) ; par défaut de la prise vers Mondo, à l'horizontale.
   */
  tirer:
    (o: { debut: number; fin: number; prise: V3; coups: number[]; course?: number | number[]; vers?: V3; effort?: number | number[] }): Geste =>
    (c) => {
      const { debut, fin } = o;
      if (c.f < debut - 8 || c.f > fin + 11) return null;
      const horizontal = sub(c.centre, o.prise);
      const vers = unit(o.vers ?? [horizontal[0], 0, horizontal[2]]);
      let p = 0, effort = clamp(parCoup(o.effort, 0, 1), 0, 1), course = parCoup(o.course, 0, 0.5);
      let detente = 0;
      o.coups.forEach((cp, i) => {
        const e = clamp(parCoup(o.effort, i, 1), 0, 1);
        const v = profilCoup(c.f, cp, e);
        if (Math.abs(v) > Math.abs(p)) {
          p = v;
          effort = e;
          course = parCoup(o.course, i, 0.5);
        }
        // à la fin d'un coup, il se détend
        detente += wobbleCos(c.f, cp + dureeTraction(e) + 2, -0.07 - 0.05 * e, 3, 7);
      });
      const prend = kf(c.f, [[debut - 7, 0], [debut - 1, 1.08, E.out], [debut + 2, 1], [fin, 1], [fin + 2, 1.05], [fin + 10, 0, E.inOut]]);
      const force = Math.max(0, p);
      const tremble = effort * force * 0.035 * c.diametre;
      const lune = add(add(o.prise, mul(vers, course * p)), [noise('tirex', c.f * 0.9) * tremble, noise('tirey', c.f * 0.83) * tremble, 0]);
      const d = dansRepere(c, vers);
      const tenu = c.f >= debut - 2 && c.f <= fin;
      const dur = effort > 0.5 && force > 0.12 && tenu;
      // il se penche à l'opposé de la charge et s'étire
      const penche = (10 + 8 * effort) * force;
      return {
        dep: [d[0] * (0.07 + 0.07 * effort) * p, 0.05 * effort * force, d[2] * 0.05 * p],
        ecrase: (0.08 + 0.13 * effort) * force + detente,
        roulis: -penche * d[0],
        tangage: -penche * 0.5 * d[2],
        lacet: tenu ? -12 * d[0] : 0,
        expression: dur ? 'serieux' : undefined,
        joues: dur ? true : undefined,
        // au plus fort de l'effort il serre les yeux
        paupiere: dur ? (force > 0.7 ? 2 : force > 0.3 ? 1 : undefined) : undefined,
        regard: tenu ? [d[0] > 0.3 ? -1 : d[0] < -0.3 ? 1 : 0, 1] : undefined,
        lune: { monde: lune, poids: prend, vise: mul(vers, -1), etire: 1 + 0.18 * force * (0.4 + effort) },
      };
    },

  /**
   * MANQUER DE BASCULER : emporté par son élan, il part à la renverse dans la direction `vers` (monde ; par défaut
   * vers la droite de l'écran), yeux ronds, la lune mouline, puis il se rattrape en dépassant de l'autre côté.
   * `a` = image où il part.
   */
  basculer:
    (o: { a: number; vers?: V3; force?: number }): Geste =>
    (c) => {
      const t = c.f - o.a, force = o.force ?? 1;
      if (t < 0 || t > 34) return null;
      const d = o.vers ? dansRepere(c, unit(o.vers)) : ([1, 0, 0] as V3);
      const l = Math.hypot(d[0], d[2]) || 1;
      const tx = d[0] / l, tz = d[2] / l;
      // au bord de la chute il vacille (petits battements rapides) avant de se rattraper
      const vacille = 5 * Math.sin((t - 4) * 1.9) * bump(c.f, o.a + 4, o.a + 13);
      const angle = force * (kf(c.f, [[o.a, 0], [o.a + 5, 38, E.out], [o.a + 9, 43], [o.a + 14, -11, E.inOut], [o.a + 19, 4, E.inOut], [o.a + 24, 0, E.inOut]]) + vacille);
      const part = force * kf(c.f, [[o.a, 0], [o.a + 6, 0.3, E.out], [o.a + 9, 0.33], [o.a + 15, -0.05, E.inOut], [o.a + 21, 0, E.inOut]]);
      const r = 0.24 * force * Math.exp(-t / 8);
      return {
        dep: [tx * part, 0.09 * force * bump(c.f, o.a, o.a + 9) - 0.04 * force * bump(c.f, o.a + 9, o.a + 17), tz * part * 0.5],
        roulis: -angle * tx,
        tangage: angle * tz * 0.6,
        ecrase: wobbleCos(c.f, o.a, 0.13 * force, 3, 6) + wobbleCos(c.f, o.a + 14, -0.08 * force, 3.2, 7),
        expression: t < 12 ? 'surpris' : undefined,
        paupiere: t < 12 ? 0 : undefined,
        regard: t < 12 ? [0, 0] : undefined,
        luneDecal: [Math.cos(t * 1.15) * r - tx * 0.12 * force * bump(c.f, o.a, o.a + 12), Math.sin(t * 1.15) * r + 0.16 * force * bump(c.f, o.a, o.a + 10), 0],
      };
    },

  /**
   * « DEUX AVIS » : la lune, tenue comme une main à plat, penche d'un côté (à `debut`), passe par-dessus la tête et
   * penche de l'autre (à `milieu`) ; le corps et le regard suivent chaque fois. Elle rentre à `fin` (ou enchaîne
   * avec G.hausser, à mettre APRÈS dans la liste). `cote` : −1 = commence à gauche de l'écran (défaut).
   */
  balancer:
    (o: { debut: number; milieu: number; fin: number; cote?: -1 | 1; expression?: Expression }): Geste =>
    (c) => {
      const { debut, milieu, fin } = o, s0 = o.cote ?? -1;
      if (c.f < debut - 7 || c.f > fin + 9) return null;
      const entre = kf(c.f, [[debut - 6, 0], [debut, 1, E.out]]);
      const sort = kf(c.f, [[fin, 1], [fin + 8, 0, E.inOut]]);
      const cote = (f: number) => s0 * (kf(f, [[milieu - 4, 1], [milieu + 3, -1, E.inOut]]) + wobble(f, milieu + 3, -0.1, 3, 8));
      const s = cote(c.f), sc = cote(c.f - 2);
      const haut = Math.max(0, 1 - s * s);
      const actif = c.f >= debut - 2 && c.f <= fin;
      return {
        lune: { local: [16.8 * s, 0.5 + 16 * haut, 7.5 - 2 * haut], poids: entre * sort, rot: [0, 0, -30 * s] },
        luneDecal: [0, wobble(c.f, debut, -0.07, 3, 8) + wobble(c.f, milieu + 3, -0.07, 3, 8), 0],
        roulis: -10 * sc * entre * sort,
        lacet: 9 * sc * entre * sort,
        dep: [0.04 * sc * entre * sort, 0.03 * haut * entre, 0],
        ecrase: -0.06 * bump(c.f, debut - 3, debut + 3) - 0.06 * bump(c.f, milieu, milieu + 6) + 0.05 * haut * entre,
        regard: actif ? (s > 0.35 ? [1, 0] : s < -0.35 ? [-1, 0] : [0, -1]) : undefined,
        expression: o.expression && actif ? o.expression : undefined,
      };
    },

  /**
   * HAUSSEMENT D'ÉPAULES : la lune se lève à plat au-dessus de lui (paume vers le ciel) avec un petit sursaut,
   * le corps s'étire d'un coup puis retombe, la tête penche. `a` = image où la lune monte ; tenu jusqu'à `fin`.
   */
  hausser:
    (o: { a: number; fin: number; expression?: Expression | null; cote?: -1 | 1 }): Geste =>
    (c) => {
      const { a, fin } = o, s = o.cote ?? 1;
      if (c.f < a - 6 || c.f > fin + 10) return null;
      const w = kf(c.f, [[a - 5, 0], [a - 1, -0.12, E.out], [a + 4, 1.12, E.out], [a + 7, 0.96], [a + 10, 1], [fin, 1], [fin + 9, 0, E.inOut]]);
      const k = clamp(w, 0, 1);
      const actif = c.f >= a - 2 && c.f <= fin;
      const expression = o.expression === null ? undefined : o.expression ?? 'inquiet';
      return {
        lune: { local: [8.5 * s, 17.5, 5], poids: w, rot: [0, 0, 0] },
        luneDecal: [0, wobble(c.f, a + 4, 0.1, 3, 7), 0],
        ecrase: -0.06 * bump(c.f, a - 5, a) + 0.13 * bump(c.f, a - 1, a + 6) - 0.04 * k + wobble(c.f, a + 6, 0.04, 3, 8),
        dep: [0, 0.07 * bump(c.f, a - 1, a + 7), 0],
        roulis: -7 * s * k,
        tangage: -5 * k,
        regard: actif ? (c.f < a + 9 ? [0, -1] : [0, 0]) : undefined,
        expression: actif ? expression : undefined,
      };
    },

  /**
   * TAPOTER un point du monde : la lune se place au-dessus de `cible`, descend la toucher `coups` fois
   * (contacts aux images imagesTapes(debut, coups, periode)), puis rentre. Le corps hoche à chaque contact.
   */
  tapoter:
    (o: { debut: number; cible: V3; coups?: number; periode?: number; hauteur?: number }): Geste =>
    (c) => {
      const coups = o.coups ?? 3, periode = o.periode ?? 5, hauteur = o.hauteur ?? 0.3;
      const dernier = o.debut + (coups - 1) * periode;
      if (c.f < o.debut - 9 || c.f > dernier + 12) return null;
      const w = kf(c.f, [[o.debut - 8, 0], [o.debut - 2, 1, E.out], [dernier + 3, 1], [dernier + 11, 0, E.inOut]]);
      // hauteur au-dessus du point : 0 au contact, `hauteur` entre deux contacts
      const t = c.f - o.debut;
      const leve = t < 0 ? Math.min(1, -t / 2) : t > (coups - 1) * periode ? Math.min(1, (t - (coups - 1) * periode) / 3) : Math.abs(Math.sin((Math.PI * t) / periode));
      const contact = 1 - leve;
      const p = pointerVers(o.cible, c.centre, { taille: c.diametre / DIAMETRE_MONDO, cam: c.cam, W: c.W, H: c.H });
      const actif = c.f >= o.debut - 6 && c.f <= dernier + 3;
      return {
        lune: { monde: add(o.cible, [0, (leve * hauteur + COTE_LUNE / 2) * c.diametre, 0]), poids: w, rot: [0, 0, 0], etire: 1 },
        tangage: (4 + 5 * contact) * clamp(w, 0, 1),
        lacet: p.lacet * 0.6 * clamp(w, 0, 1),
        dep: [0, -0.03 * contact * clamp(w, 0, 1), 0],
        ecrase: -0.04 * contact * clamp(w, 0, 1),
        regard: actif ? p.regard : undefined,
      };
    },

  /** La lune se pose SOUS LE MENTON (il réfléchit), tête penchée. Tenu de `debut` à `fin`. */
  menton:
    (o: { debut: number; fin: number; cote?: -1 | 1 }): Geste =>
    (c) => {
      const { debut, fin } = o, s = o.cote ?? 1;
      if (c.f < debut - 7 || c.f > fin + 9) return null;
      const w = kf(c.f, [[debut - 6, 0], [debut - 1, 1.1, E.out], [debut + 2, 0.97], [debut + 5, 1], [fin, 1], [fin + 8, 0, E.inOut]]);
      const k = clamp(w, 0, 1);
      return {
        lune: { local: [3 * s, -12.6 + 0.5 * Math.sin((c.f - debut) * 0.7), 8.6], poids: w, rot: [0, 0, 8 * s] },
        roulis: -8 * s * k,
        tangage: -4 * k,
        ecrase: -0.03 * k + wobble(c.f, debut - 1, 0.04, 3, 8),
      };
    },

  /** HOCHER la tête (« oui ») : `fois` hochements à partir de `a`. */
  hocher:
    (o: { a: number; fois?: number; periode?: number; amplitude?: number }): Geste =>
    (c) => {
      const fois = o.fois ?? 2, periode = o.periode ?? 7, amplitude = o.amplitude ?? 13;
      const t = c.f - o.a;
      if (t < 0 || t > fois * periode + 8) return null;
      const u = t <= fois * periode ? Math.sin((Math.PI * t) / periode) ** 2 * (1 - (0.35 * t) / (fois * periode)) : 0;
      return { tangage: amplitude * u, ecrase: -0.05 * u + wobble(c.f, o.a + fois * periode, 0.03, 3, 8), dep: [0, -0.035 * u, 0], luneDecal: [0, -0.05 * Math.sin((Math.PI * Math.max(0, t - 2)) / periode) ** 2 * (t - 2 <= fois * periode ? 1 : 0), 0] };
    },

  /** REGARDER un point du monde ou une direction ([−1 gauche … 1 droite, −1 haut … 1 bas]) de `debut` à `fin` ; la tête suit un peu. */
  regarder:
    (o: { debut: number; fin: number; vers: V3 | [Cran, Cran]; tete?: number }): Geste =>
    (c) => {
      if (c.f < o.debut - 1 || c.f > o.fin + 6) return null;
      const regard: [Cran, Cran] = o.vers.length === 2 ? (o.vers as [Cran, Cran]) : pointerVers(o.vers as V3, c.centre, { cam: c.cam, W: c.W, H: c.H }).regard;
      const k = kf(c.f, [[o.debut, 0], [o.debut + 5, 1, E.outBack], [o.fin, 1], [o.fin + 6, 0, E.inOut]]) * (o.tete ?? 1);
      return { regard: c.f <= o.fin ? regard : undefined, lacet: 10 * regard[0] * k, tangage: 6 * regard[1] * k, roulis: -3 * regard[0] * k };
    },

  /** Imposer une EXPRESSION (et les joues, les paupières) de `debut` à `fin` ; un petit rebond marque le changement. */
  exprimer:
    (o: { debut: number; fin: number; expression?: Expression; joues?: boolean; paupiere?: Paupiere; regard?: [Cran, Cran] }): Geste =>
    (c) => {
      if (c.f < o.debut - 3 || c.f > o.fin + 12) return null;
      const actif = c.f >= o.debut && c.f < o.fin;
      return {
        expression: actif ? o.expression : undefined,
        joues: actif ? o.joues : undefined,
        paupiere: actif ? o.paupiere : undefined,
        regard: actif ? o.regard : undefined,
        ecrase: -0.06 * bump(c.f, o.debut - 3, o.debut + 1) + wobbleCos(c.f, o.debut, 0.07, 3, 7.5),
      };
    },

  /** CLIN D'ŒIL : la tête penche, petit bond, la lune sursaute ; `a` = image du clin, il dure `duree` images. */
  clin:
    (o: { a: number; duree?: number }): Geste =>
    (c) => {
      const t = c.f - o.a, duree = o.duree ?? 11;
      if (t < -3 || t > duree + 8) return null;
      const k = kf(c.f, [[o.a - 2, 0], [o.a + 3, 1, E.outBack], [o.a + duree, 1], [o.a + duree + 6, 0, E.inOut]]);
      return {
        expression: t >= 0 && t < duree ? 'clin' : undefined,
        joues: t >= 0 && t < duree ? true : undefined,
        regard: t >= 0 && t < duree ? [0, 0] : undefined,
        roulis: -10 * k,
        lacet: 6 * k,
        dep: [0, 0.06 * bump(c.f, o.a, o.a + 8), 0],
        ecrase: -0.05 * bump(c.f, o.a - 3, o.a) + wobbleCos(c.f, o.a, 0.07, 3, 8),
        luneDecal: [0, wobble(c.f, o.a, 0.16, 2.6, 5.5), 0],
      };
    },
};


/** Rayon utile aux réalisateurs : rayon de Mondo en blocs pour un contexte donné. */
export const rayonMondo = rayon;
