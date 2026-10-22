import React, { useMemo } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { Box, Joint } from '../kit/rig';
import type { V3 } from '../kit/camera';
import { Cubes } from '../pyramide/objets/pave';
import type { Cube } from '../pyramide/objets/pave';
import { GP, Y_NAGE, deplacementPoisson, posePoisson } from './poissonglobe/poses';
import type { ActionPoisson, EtapePoisson, OptionsPoisson, Pose } from './poissonglobe/poses';
import { COULEURS_SABLE, bullesPoisson, sablePoisson } from './poissonglobe/particules';
import { PAL_POISSON, boucheTex, nageoireTex, oeilCoteTex, oeilTex, peauTex } from './poissonglobe/textures';
import type { Variante } from './poissonglobe/textures';

// Poisson-globe de 12 cm en blocs (vidéo 9, échelle 1 unité = 10 cm) : corps trapu brun-gris semé de points blancs,
// ventre blanc, grands yeux expressifs, petite bouche, pectorales qui frétillent, dorsale / anale qui ondulent, queue.
// Femelle (`variante="femelle"`) plus claire, sans taches. Mignon, jamais menaçant, ne se gonfle pas en boule.
// Tout est piloté par l'image locale f (fonction pure). Notice : notices/poisson-globe.md.

export type { ActionPoisson, EtapePoisson, OptionsPoisson, Pose as PosePoisson, FormeOeil as FormeOeilPoisson, Bouche as BouchePoisson, Deplacement as DeplacementPoisson } from './poissonglobe/poses';
export { GP as GEOMETRIE_POISSON, Y_NAGE, LABOUR, COQUILLAGE, PIROUETTE, PONTE, CHASSE, posePoisson, deplacementPoisson } from './poissonglobe/poses';
export { PAL_POISSON } from './poissonglobe/textures';
export { COULEURS_SABLE } from './poissonglobe/particules';

type Skins = ReturnType<typeof makeSkins>;
function makeSkins(v: Variante) {
  const blanc = peauTex(v, 'ventre', 20, 22, { blanc: true });
  return {
    dos: peauTex(v, 'dos', 20, 8, { dos: 8 }),
    blanc,
    face: peauTex(v, 'face', 12, 21, { ventre: 9, dos: 3 }),
    museau: peauTex(v, 'museau', 12, 12, { ventre: 8 }),
    joue: peauTex(v, 'joue', 6, 6, { ventre: 3 }),
    pedoncule: { px: peauTex(v, 'ped', 6, 8, { ventre: 3, dos: 2 }), nx: peauTex(v, 'ped2', 6, 8, { ventre: 3, dos: 2 }), py: peauTex(v, 'pedh', 7, 6, { dos: 6 }), ny: blanc, pz: peauTex(v, 'pedz', 7, 8, { ventre: 3 }), nz: peauTex(v, 'pedz', 7, 8, { ventre: 3 }) },
    nageoire: nageoireTex(v),
    caudale: nageoireTex(v, 9, 10),
  };
}
const skinsCache = new Map<Variante, Skins>();
const skinsDe = (v: Variante) => {
  let s = skinsCache.get(v);
  if (!s) {
    s = makeSkins(v);
    skinsCache.set(v, s);
  }
  return s;
};

const hex2 = (v: number) => Math.round(v).toString(16).padStart(2, '0');
/** Mélange de deux couleurs, par crans de 1/8 (peu de matières en cache). */
function teinte(a: string, b: string, t: number): string {
  const k = Math.round(Math.min(1, Math.max(0, t)) * 8) / 8;
  const c = (i: number) => parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k;
  return `#${hex2(c(1))}${hex2(c(3))}${hex2(c(5))}`;
}
/** Écrasement / étirement à volume constant : s > 1 allonge (en hauteur et vers l'avant), s < 1 tasse. */
const etire = (s: number): V3 => {
  const k = Math.max(0.3, s);
  return [k ** -0.75, k ** 0.5, k ** 0.25];
};

/** Profil en goutte : tranches le long de Z (du nez vers la queue), hauteur h, largeur w, centre vertical y. */
const TRANCHES: { z0: number; z1: number; h: number; w: number; y: number }[] = [
  { z0: 0.36, z1: 0.42, h: 0.5, w: 0.48, y: 0.01 },
  { z0: 0.28, z1: 0.36, h: 0.57, w: 0.53, y: 0.005 },
  { z0: 0.16, z1: 0.28, h: 0.6, w: 0.55, y: 0 },
  { z0: 0.04, z1: 0.16, h: 0.58, w: 0.54, y: -0.005 },
  { z0: -0.06, z1: 0.04, h: 0.53, w: 0.5, y: -0.01 },
  { z0: -0.15, z1: -0.06, h: 0.46, w: 0.43, y: -0.01 },
  { z0: -0.23, z1: -0.15, h: 0.37, w: 0.34, y: -0.005 },
  { z0: -0.3, z1: -0.23, h: 0.28, w: 0.26, y: 0 },
];
const AV = GP.avant;
/** Une tranche ronde vue de face : trois pavés en croix (large et bas, moyen, étroit et haut). */
const Tranche: React.FC<{ i: number; v: Variante; sk: Skins }> = ({ i, v, sk }) => {
  const t = TRANCHES[i];
  const d = t.z1 - t.z0, zc = (t.z0 + t.z1) / 2;
  const couches: [number, number][] = [
    [1, 0.62],
    [0.84, 0.86],
    [0.6, 1],
  ];
  return (
    <>
      {couches.map(([kw, kh], j) => {
        const w = t.w * kw, h = t.h * kh;
        const flanc = peauTex(v, `tr${i}`, Math.max(2, Math.round(d / 0.025)), Math.round(h / 0.025), { ventre: Math.round((h * 0.42) / 0.025), dos: Math.round((h * 0.12) / 0.025) });
        const avant = peauTex(v, `tra${i}:${j}`, Math.round(w / 0.025), Math.round(h / 0.025), { ventre: Math.round((h * 0.42) / 0.025), dos: Math.round((h * 0.12) / 0.025) });
        return <Box key={j} size={[w, h, d]} at={[0, t.y, zc]} skin={{ px: flanc, nx: flanc, py: sk.dos, ny: sk.blanc, pz: i === 0 && j === 2 ? sk.face : avant, nz: avant }} />;
      })}
    </>
  );
};

const Visage: React.FC<{ p: Pose; v: Variante; sk: Skins }> = ({ p, v, sk }) => {
  const P = PAL_POISSON[v];
  const { ouv, forme, taille } = p.yeux;
  const gx = Math.max(-2, Math.min(2, Math.round(p.yeux.gx))), gy = Math.max(-2, Math.min(2, Math.round(p.yeux.gy)));
  const cote = GP.oeil * taille;
  const prof = 0.08;
  const [ox, oy] = GP.oeilC;
  const rouge = teinte(P.flanc[0], PAL_POISSON.rouge, p.rouge);
  const j = p.joues;
  return (
    <>
      {[1, -1].map((sx, i) => {
        const x = sx * ox;
        const hPaup = cote * (1 - Math.max(0, Math.min(1, ouv)));
        const s = p.sourcils[i];
        const flancOeil = oeilCoteTex(forme, v);
        const zc = AV - prof / 2 + 0.016;
        return (
          <group key={sx}>
            <Box size={[cote, cote, prof]} at={[x, oy, zc]} skin={{ pz: oeilTex(forme, gx, gy, v, sx > 0), px: flancOeil, nx: flancOeil }} color={P.flanc[0]} />
            {/* paupière couleur peau, un peu plus étroite que l'œil (pas de cadre) */}
            {forme !== 'heureux' && ouv < 0.97 ? <Box size={[cote * 0.86, hPaup + 0.006, prof + 0.008]} at={[x, oy + cote / 2 - hPaup / 2 - 0.004, zc + 0.001]} color={P.dos[0]} /> : null}
            {forme !== 'heureux' && ouv < 0.6 ? <Box size={[cote * 0.8, 0.018, prof + 0.012]} at={[x, oy + cote / 2 - hPaup - 0.002, zc + 0.002]} color={PAL_POISSON.trait} /> : null}
            {/* sourcil pixel : r > 0 relève le bout intérieur (inquiet, ému), r < 0 le fronce (effort, colère) */}
            <Joint at={[x - sx * 0.005, oy + cote / 2 + 0.026 + s.y, AV + 0.01]} rot={[0, 0, -sx * s.r]}>
              <Box size={[0.12, 0.026, 0.022]} color={PAL_POISSON.sourcil} />
            </Joint>
            {/* joues : elles gonflent (émotion, colère), rougissent */}
            <Joint at={[sx * 0.255, -0.08, 0.3]} scale={[0.5 + 1.1 * j, 1 + 0.35 * j, 1 + 0.3 * j]}>
              <Box size={[0.06, 0.16, 0.14]} skin={sk.joue} />
            </Joint>
            {p.rouge > 0.06 ? <Box size={[0.06, 0.04, 0.01]} at={[sx * 0.19, -0.03, AV + 0.006]} color={rouge} /> : null}
          </group>
        );
      })}
      {/* museau arrondi et lèvres en bec */}
      <Box size={[0.3, 0.26, 0.05]} at={[0, -0.12, AV + 0.025]} skin={{ pz: sk.museau, px: sk.museau, nx: sk.museau, ny: sk.blanc, py: sk.dos }} />
      <Box size={[0.2, 0.22, 0.04]} at={[0, -0.1, AV + 0.065]} skin={{ pz: sk.museau, px: sk.museau, nx: sk.museau, ny: sk.blanc, py: sk.dos }} />
      <Box size={GP.levres} at={GP.levresC} skin={{ pz: boucheTex(p.bouche) }} color={PAL_POISSON.levres[1]} />
    </>
  );
};

const Corps: React.FC<{ p: Pose; v: Variante; sk: Skins }> = ({ p, v, sk }) => (
  <>
    {TRANCHES.map((_, i) => (
      <Tranche key={i} i={i} v={v} sk={sk} />
    ))}
    <Visage p={p} v={v} sk={sk} />
    {/* pectorales : charnière devant, elles s'ouvrent et frétillent ; `pectBas` les fait battre vers le sable */}
    {[1, -1].map((sx, i) => (
      <Joint key={sx} at={[sx * GP.pect[0], GP.pect[1], GP.pect[2]]} rot={[-p.pectBas, -sx * p.pect[i], 0]}>
        <Box size={[0.02, 0.17, 0.15]} at={[0, 0, -0.075]} skin={sk.nageoire} />
      </Joint>
    ))}
    {/* dorsale et anale, en arrière, qui ondulent */}
    <Joint at={[0, 0.22, -0.12]} rot={[-14, 0, p.dors]}>
      <Box size={[0.025, 0.14, 0.15]} at={[0, 0.06, -0.04]} skin={sk.nageoire} />
    </Joint>
    <Joint at={[0, -0.22, -0.12]} rot={[14, 0, -p.dors]}>
      <Box size={[0.025, 0.12, 0.14]} at={[0, -0.05, -0.04]} skin={sk.nageoire} />
    </Joint>
    {/* pédoncule et grande caudale en éventail (suivi décalé) */}
    <Joint at={[0, 0, GP.pedoncule]} rot={[0, p.queue * 0.45, 0]}>
      <Box size={[0.18, 0.2, 0.16]} at={[0, 0, -0.07]} skin={sk.pedoncule} />
      <Joint at={[0, 0, -0.14]} rot={[0, p.queue * 0.8, 0]}>
        <Box size={[0.025, 0.24, 0.22]} at={[0, 0, -0.11]} skin={sk.caudale} />
        {[1, -1].map((sy) => (
          <Joint key={sy} rot={[sy * 28, 0, 0]}>
            <Box size={[0.025, 0.12, 0.24]} at={[0, sy * 0.07, -0.12]} skin={sk.caudale} />
          </Joint>
        ))}
      </Joint>
    </Joint>
  </>
);

export type PoissonGlobeProps = OptionsPoisson & {
  /** image LOCALE de l'action (0 = début) */
  f: number;
  /** centre du corps (monde). Nage à ras du sable : y = sable + Y_NAGE (0,45, ventre à 0,15) */
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  variante?: Variante;
  /**
   * 'nager' · 'stationnaire' · 'labourer' (collé au sable, à-coups, gerbes) · 'coquillage' (3 coups de museau) ·
   * 'juger' (recule, penche la tête) · 'gene' (sursaut, se tourne vers `cap`, gêné) · 'emu' (figé, joues, yeux brillants) ·
   * 'pirouette' (joie) · 'inspecter' (femelle, lent, critique) · 'pondre' (femelle) · 'garde' (tourne) · 'chasser' (sprint, « ouste ») ·
   * 'eloigner' (accélère, regard en arrière) · 'camera' (fixe `cap`, puis air décidé)
   */
  action?: ActionPoisson;
  /** enchaînement : [[image de début, action, options ?], …] ; remplace `action` (fondu de 6 images, déplacements cumulés) */
  suite?: EtapePoisson[];
  /** impose le regard : [x, y] dans −1..1 (x > 0 vers SON +X, à droite de l'écran vu de face) */
  regard?: [number, number];
  /** joues gonflées 0..1 (s'ajoute à celles de l'action) */
  joues?: number;
  /** fatigue 0..1 : paupières lourdes, nageoires plus lentes (garde les sourcils têtus) */
  fatigue?: number;
  taille?: number;
  graine?: string;
  /** hauteur (monde) du sable sous lui ; défaut at.y − Y_NAGE × taille */
  sol?: number;
  /** gerbes de sable (couleurs) ou false ; bulles true/false */
  sable?: string[] | false;
  bulles?: boolean;
};

const actionDe = (p: Pick<PoissonGlobeProps, 'action' | 'suite'>): ActionPoisson | EtapePoisson[] => (p.suite && p.suite.length ? p.suite : (p.action ?? 'stationnaire'));
const optionsDe = (p: OptionsPoisson): OptionsPoisson => ({ vitesse: p.vitesse, rayon: p.rayon, cap: p.cap, pas: p.pas, regardArriere: p.regardArriere });

function poseDe(props: PoissonGlobeProps): Pose {
  const { f, graine = 'poisson', regard, joues = 0, fatigue = 0 } = props;
  const p = posePoisson(actionDe(props), f, graine, optionsDe(props));
  if (regard) {
    p.yeux.gx = regard[0] * 2;
    p.yeux.gy = regard[1] * 2;
  }
  p.joues = Math.max(p.joues, joues);
  if (joues > 0.3) p.rouge = Math.max(p.rouge, (joues - 0.3) * 1.2);
  if (fatigue > 0) {
    p.yeux.ouv *= 1 - 0.45 * fatigue;
    if (p.yeux.forme === 'plisse') p.yeux.forme = 'rond';
    p.pect = [p.pect[0] * (1 - 0.3 * fatigue), p.pect[1] * (1 - 0.3 * fatigue)];
    p.pitch += 4 * fatigue;
  }
  return p;
}

export const PoissonGlobe: React.FC<PoissonGlobeProps> = (props) => {
  const { f, at = [0, Y_NAGE, 0], yaw = 0, taille = 1, graine = 'poisson', variante = 'male', sable = COULEURS_SABLE, bulles = true } = props;
  const sk = useMemo(() => skinsDe(variante), [variante]);
  const action = actionDe(props);
  const o = optionsDe(props);
  const p = poseDe(props);
  const dep = deplacementPoisson(action, f, o);
  const solL = ((props.sol ?? at[1] - Y_NAGE * taille) - at[1]) / taille;
  const [grains, nuage] = sable ? sablePoisson(action, f, o, solL, sable) : [[], []];
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      {grains.length ? <Cubes cubes={grains} lueur={0.04} /> : null}
      {nuage.length ? <Cubes cubes={nuage} opacite={0.32} ombre={false} /> : null}
      {bulles ? <Cubes cubes={bullesPoisson(action, f, o, graine)} lueur={0.35} opacite={0.7} ombre={false} /> : null}
      <Joint at={dep.pos} rot={[0, dep.lacet, 0]}>
        <Joint at={p.pos} rot={[p.pitch, p.lacet, p.roll]}>
          <Joint scale={etire(p.s)}>
            <Corps p={p} v={variante} sk={sk} />
          </Joint>
        </Joint>
      </Joint>
    </Joint>
  );
};

// ————————————————————————————— repères MONDE —————————————————————————————
const rad = (d: number) => (d * Math.PI) / 180;
const T = (v: V3) => new THREE.Matrix4().makeTranslation(v[0], v[1], v[2]);
const R = (r: V3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ'));
const S = (s: V3) => new THREE.Matrix4().makeScale(s[0], s[1], s[2]);
const chaine = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.clone().multiply(b), new THREE.Matrix4());
const point = (m: THREE.Matrix4, v: V3 = [0, 0, 0]): V3 => new THREE.Vector3(...v).applyMatrix4(m).toArray() as V3;

export type ReperesPoisson = {
  /** centre du corps (monde), pose comprise */
  centre: V3;
  /** bout des lèvres (monde) : là où poser l'éclat de coquillage poussé (centre de l'éclat ≈ museau + 0,04 vers l'avant) */
  museau: V3;
  /** charnières des pectorales gauche (+X) et droite (monde) */
  nageoires: [V3, V3];
  /** sur le sable, juste derrière la queue : là où le sillon se creuse (y = sable) */
  sillon: V3;
  /** sur le sable, sous le ventre (place des œufs pendant 'pondre') */
  ponte: V3;
  /** projection du centre sur le sable */
  sol: V3;
  /** direction (monde, unitaire) vers laquelle il regarde, et cap réel en degrés */
  avant: V3;
  cap: number;
};

/** Repères du poisson dans le MONDE à l'image locale f (mêmes props que <PoissonGlobe>). */
export function reperesPoisson(props: PoissonGlobeProps): ReperesPoisson {
  const { f, at = [0, Y_NAGE, 0], yaw = 0, taille = 1 } = props;
  const action = actionDe(props);
  const o = optionsDe(props);
  const p = poseDe(props);
  const dep = deplacementPoisson(action, f, o);
  const sol = props.sol ?? at[1] - Y_NAGE * taille;
  const racine = chaine(T(at), R([0, yaw, 0]), S([taille, taille, taille]), T(dep.pos), R([0, dep.lacet, 0]));
  const corps = chaine(racine, T(p.pos), R([p.pitch, p.lacet, p.roll]), S(etire(p.s)));
  const auSol = (v: V3): V3 => {
    const q = point(racine, v);
    q[1] = sol;
    return q;
  };
  const c = point(corps);
  const nez = point(corps, [0, 0, 1]);
  const av: V3 = [nez[0] - c[0], 0, nez[2] - c[2]];
  const n = Math.hypot(av[0], av[2]) || 1;
  return {
    centre: c,
    museau: point(corps, [0, GP.levresC[1], GP.levresC[2] + GP.levres[2] / 2]),
    nageoires: [point(corps, [GP.pect[0], GP.pect[1], GP.pect[2]]), point(corps, [-GP.pect[0], GP.pect[1], GP.pect[2]])],
    sillon: auSol([0, 0, -0.7]),
    ponte: auSol([0, 0, 0.02]),
    sol: auSol([0, 0, 0]),
    avant: [av[0] / n, 0, av[2] / n],
    cap: yaw + dep.lacet,
  };
}

/** Cap d'un point du monde (la caméra) vu du poisson, en degrés : à passer à l'option `cap` de 'gene' / 'camera' (props SANS `cap`). */
export function capVers(props: PoissonGlobeProps, cible: V3): number {
  const r = reperesPoisson({ ...props, cap: 0 });
  const a = (Math.atan2(cible[0] - r.centre[0], cible[2] - r.centre[2]) * 180) / Math.PI - r.cap;
  return ((((a + 180) % 360) + 360) % 360) - 180;
}

/**
 * Pour tourner autour d'un point (inspecter, garde, nager avec `rayon`) : `at` et `yaw` de départ, l'angle étant
 * mesuré depuis +Z autour de `centre` (degrés). rayon > 0 : sens où le cap augmente (vu de dessus, anti-horaire… vers son +X).
 */
export function departCercle(centre: V3, rayon: number, angle = 0): { at: V3; yaw: number } {
  const a = rad(angle);
  const r = Math.abs(rayon);
  return { at: [centre[0] + r * Math.sin(a), centre[1], centre[2] + r * Math.cos(a)], yaw: angle + (rayon >= 0 ? 90 : -90) };
}

// ————————————————————————————— œufs et larves —————————————————————————————
const OR = ['#f4c24a', '#f8d36a', '#ebb43c', '#f6ca58'];
type Oeuf = { p: V3; seuil: number; c: number; dir: number };
const oeufsCache = new Map<string, Oeuf[]>();
function oeufsDe(n: number, rayon: number, graine: string): Oeuf[] {
  const cle = `${n}:${rayon}:${graine}`;
  let l = oeufsCache.get(cle);
  if (!l) {
    l = [];
    for (let i = 0; i < n; i++) {
      // semis en tournesol, quelques œufs posés sur les autres au centre
      const r = rayon * Math.sqrt((i + 0.5) / n);
      const a = i * 2.39996 + random(graine + 'a' + i) * 0.4;
      const dessus = i < n * 0.18 ? 1 : 0;
      l.push({ p: [r * Math.cos(a), 0.04 + dessus * 0.07, r * Math.sin(a)], seuil: 0.06 + 0.8 * random(graine + 's' + i), c: Math.floor(random(graine + 'c' + i) * OR.length), dir: a });
    }
    oeufsCache.set(cle, l);
  }
  return l;
}

/**
 * Ponte de petits œufs dorés (0,08) posés sur le sable en `at` (y = sable) ; `eclosion` 0..1 : ils frémissent,
 * s'ouvrent l'un après l'autre et laissent filer de minuscules larves (0,1) qui montent en frétillant.
 * `ponte` 0..1 : nombre d'œufs déjà pondus (pour 'pondre').
 */
export const Oeufs: React.FC<{ f: number; at?: V3; eclosion?: number; ponte?: number; n?: number; rayon?: number; graine?: string }> = ({ f, at = [0, 0, 0], eclosion = 0, ponte = 1, n = 36, rayon = 0.28, graine = 'oeufs' }) => {
  const liste = oeufsDe(n, rayon, graine);
  const cubes: Cube[] = [];
  const reflets: Cube[] = [];
  const larves: React.ReactNode[] = [];
  const visibles = Math.round(n * Math.max(0, Math.min(1, ponte)));
  liste.forEach((o, i) => {
    if (i >= visibles) return;
    const age = eclosion - o.seuil;
    if (age < 0) {
      // frémit juste avant d'éclore
      const tremble = age > -0.08 ? (1 + age / 0.08) * 12 * Math.sin(f * 1.7 + i) : 2 * Math.sin(f / 9 + i);
      cubes.push({ p: [o.p[0], o.p[1] + 0.003 * Math.sin(f / 11 + i), o.p[2]], t: 0.08, r: [tremble, (o.dir * 180) / Math.PI, 0], couleur: OR[o.c] });
      reflets.push({ p: [o.p[0] - 0.018, o.p[1] + 0.03, o.p[2] + 0.018], t: 0.022, couleur: '#fff4c8' });
      return;
    }
    // coquille ouverte à plat
    cubes.push({ p: [o.p[0] + 0.02, 0.012, o.p[2]], t: [0.06, 0.024, 0.05], r: [0, (o.dir * 180) / Math.PI, 18], couleur: '#f6e2a6' });
    cubes.push({ p: [o.p[0] - 0.025, 0.012, o.p[2] + 0.01], t: [0.05, 0.02, 0.05], r: [0, (o.dir * 180) / Math.PI + 30, -14], couleur: '#f6e2a6' });
    // larve : monte et s'éloigne en frétillant
    const a = Math.min(1, age / 0.35);
    const h = 0.05 + 1.4 * a;
    const d = 0.5 * a;
    const x = o.p[0] + Math.cos(o.dir) * d + 0.04 * Math.sin(f / 4 + i);
    const z = o.p[2] + Math.sin(o.dir) * d;
    const fond = a > 0.85 ? (1 - a) / 0.15 : 1;
    if (fond <= 0) return;
    larves.push(
      <Joint key={i} at={[x, h, z]} rot={[-35, 90 - (o.dir * 180) / Math.PI, 0]} scale={fond}>
        <Box size={[0.035, 0.04, 0.07]} color="#f3ecd4" />
        <Box size={[0.012, 0.012, 0.012]} at={[0.016, 0.01, 0.026]} color="#1a1410" />
        <Box size={[0.012, 0.012, 0.012]} at={[-0.016, 0.01, 0.026]} color="#1a1410" />
        <Box size={[0.025, 0.02, 0.012]} at={[0, -0.012, 0.012]} color="#f2c14e" />
        <Joint at={[0, 0, -0.035]} rot={[0, 35 * Math.sin(f * 1.4 + i), 0]}>
          <Box size={[0.008, 0.035, 0.04]} at={[0, 0, -0.02]} color="#e9e2cb" />
        </Joint>
      </Joint>,
    );
  });
  return (
    <group position={at}>
      <Cubes cubes={cubes} lueur={0.22} />
      <Cubes cubes={reflets} lueur={0.6} ombre={false} />
      {larves}
    </group>
  );
};
