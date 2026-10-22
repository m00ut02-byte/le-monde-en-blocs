import React from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import type { V3 } from '../../kit/camera';
import { Cubes } from '../../pyramide/objets/pave';
import { GT, deplacementTermite, poseTermite, suiteTermite } from './termite/poses';
import type { ActionTermite, EtapeTermite, OptionsTermite, PoseTermite } from './termite/poses';
import { PAL_TERMITE, chitineTex, terreTex, visageTex } from './termite/textures';

// Termite ouvrier en blocs (vidéo 12, échelle MACRO : 1 unité = 1 cm, corps de 1,2) : grosse tête ronde orangée à
// grands yeux pixel, mandibules, antennes perlées qui ondulent, thorax en trois pièces, abdomen rond annelé brun-roux,
// 6 pattes articulées qui marchent en trépied. Mignon et travailleur, jamais inquiétant. Fonction pure de f.
// Repère : il regarde +Z, +X = son flanc gauche, `at` = le sol sous le milieu de son corps. Notice : notices/termite.md.

export type { ActionTermite, EtapeTermite, OptionsTermite, PoseTermite } from './termite/poses';
export { ACTIONS_TERMITE, GT as GEOMETRIE_TERMITE, VITESSE_TERMITE, CREUSE, DEPOSE, FIER, TIRE, poseTermite, deplacementTermite } from './termite/poses';
export { PAL_TERMITE, TERRE as COULEURS_TERRE } from './termite/textures';

// ——— Pavés à géométrie et matières partagées (une file de termites ne crée aucune géométrie) ———
const CUBE = new THREE.BoxGeometry(1, 1, 1);
type Faces = Partial<Record<'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz', THREE.Texture>>;
const ORDRE = ['px', 'nx', 'py', 'ny', 'pz', 'nz'] as const;
const mats = new Map<THREE.Texture | string, THREE.MeshStandardMaterial>();
/** Chitine légèrement brillante (roughness 0,55) : les reflets du soleil rasant la font lire « vivante ». */
function mat(t: THREE.Texture | undefined, couleur: string) {
  const k = t ?? couleur;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t ?? null, color: t ? '#ffffff' : couleur, roughness: 0.55, metalness: 0, envMapIntensity: 0.5 });
    mats.set(k, m);
  }
  return m;
}
const tableaux = new Map<string, THREE.MeshStandardMaterial[]>();
function matsFaces(f: Faces, defaut: THREE.Texture) {
  const cle = ORDRE.map((o) => (f[o] ?? defaut).uuid).join('|');
  let a = tableaux.get(cle);
  if (!a) {
    a = ORDRE.map((o) => mat(f[o] ?? defaut, '#ffffff'));
    tableaux.set(cle, a);
  }
  return a;
}
const Pav: React.FC<{ t: V3; at?: V3; tex?: THREE.Texture; faces?: Faces; couleur?: string; ombre?: boolean }> = ({ t, at = [0, 0, 0], tex, faces, couleur = '#ffffff', ombre = true }) => (
  <mesh geometry={CUBE} scale={t} position={at} material={faces && tex ? matsFaces(faces, tex) : mat(tex, couleur)} castShadow={ombre} receiveShadow />
);
const J: React.FC<{ at?: V3; rot?: V3; scale?: V3 | number; children?: React.ReactNode }> = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1, children }) => (
  <group position={at} rotation={[(rot[0] * Math.PI) / 180, (rot[1] * Math.PI) / 180, (rot[2] * Math.PI) / 180, 'YXZ']} scale={scale}>
    {children}
  </group>
);

/** Écrasement / étirement à volume constant (s < 1 : aplati et élargi). */
const etire = (s: number): V3 => {
  const k = Math.max(0.4, s);
  return [k ** -0.5, k, k ** -0.5];
};

// ——— Textures (mises en cache) ———
const TX = {
  tete: () => chitineTex('tete', PAL_TERMITE.tete, 16, 14, { reflet: true }),
  teteDessus: () => chitineTex('teteD', PAL_TERMITE.tete, 16, 14, { reflet: true }),
  thorax: () => chitineTex('thorax', PAL_TERMITE.thorax, 10, 5, { reflet: true, ventre: 1 }),
  abdoCote: () => chitineTex('abdoC', PAL_TERMITE.abdo, 4, 12, { ventre: 3 }),
  abdoDessus: () => chitineTex('abdoD', PAL_TERMITE.abdo, 8, 4, { reflet: true }),
  ventre: () => chitineTex('ventre', PAL_TERMITE.ventre, 8, 8),
  patte: () => chitineTex('patte', PAL_TERMITE.patte, 6, 2),
  antenne: () => chitineTex('ant', PAL_TERMITE.antenne, 2, 2),
};

// ——— Boulette de terre ———
export type BouletteProps = {
  /** centre (repère du parent) ; posée au sol : y = rayon (GEOMETRIE_TERMITE.boulette = 0,075) */
  at?: V3;
  /** diamètre (défaut 0,15) */
  taille?: number;
  /** tassement 0…1 (elle s'aplatit, le dessous reste au sol) */
  ecrase?: number;
  graine?: string;
  rot?: V3;
};
/** Boulette de terre rousse humide (≈ 0,15 cm), ronde en pavés croisés, quelques grains collés. */
export const Boulette: React.FC<BouletteProps> = ({ at = [0, GT.boulette, 0], taille = GT.boulette * 2, ecrase = 0, graine = 'b', rot = [0, 0, 0] }) => {
  const d = taille;
  const e = Math.max(0, Math.min(1, ecrase));
  const sy = 1 - 0.4 * e, sxz = 1 + 0.3 * e;
  const tx = terreTex(graine.length % 3 === 0 ? 'b' : graine.length % 3 === 1 ? 'c' : 'd', true);
  const g = (k: number) => random(`${graine}:${k}`);
  return (
    <group position={[at[0], at[1] - (d / 2) * (1 - sy), at[2]]} scale={[sxz, sy, sxz]}>
      <J rot={[rot[0] + g(0) * 40, rot[1] + g(1) * 90, rot[2]]}>
        <Pav t={[d * 0.82, d * 0.82, d * 0.82]} tex={tx} />
        <Pav t={[d, d * 0.62, d * 0.62]} tex={tx} />
        <Pav t={[d * 0.62, d, d * 0.62]} tex={tx} />
        <Pav t={[d * 0.62, d * 0.62, d]} tex={tx} />
        {[0, 1, 2].map((k) => (
          <Pav key={k} t={[d * 0.22, d * 0.22, d * 0.22]} at={[(g(k + 3) - 0.5) * d * 0.7, d * 0.38, (g(k + 6) - 0.5) * d * 0.7]} couleur={['#cf8452', '#9a5230', '#e2a066'][k]} />
        ))}
      </J>
    </group>
  );
};

// ——— Morceaux ———
/** Abdomen : 5 anneaux le long de −Z, de plus en plus larges puis effilés (bandes sombres entre deux). */
const ANNEAUX: { w: number; h: number; y: number }[] = [
  { w: 0.32, h: 0.24, y: 0 },
  { w: 0.4, h: 0.3, y: 0.012 },
  { w: 0.44, h: 0.32, y: 0.018 },
  { w: 0.4, h: 0.28, y: 0.012 },
  { w: 0.3, h: 0.2, y: 0 },
];
const LONG_ANNEAU = 0.09;
const Abdomen: React.FC<{ p: PoseTermite }> = ({ p }) => {
  const cote = TX.abdoCote(), dessus = TX.abdoDessus(), ventre = TX.ventre();
  return (
    <J at={[0, GT.y + 0.01, -0.11]} rot={[p.abdoLeve, 0, 0]} scale={[p.abdo, p.abdo, 1]}>
      {ANNEAUX.map((a, i) => {
        const z = -LONG_ANNEAU * (i + 0.5);
        const faces: Faces = { px: cote, nx: cote, py: dessus, ny: ventre, pz: cote, nz: cote };
        return (
          <group key={i}>
            <Pav t={[a.w, a.h * 0.6, LONG_ANNEAU - 0.012]} at={[0, a.y, z]} tex={cote} faces={faces} />
            <Pav t={[a.w * 0.86, a.h * 0.84, LONG_ANNEAU - 0.012]} at={[0, a.y, z]} tex={cote} faces={faces} />
            <Pav t={[a.w * 0.6, a.h, LONG_ANNEAU - 0.012]} at={[0, a.y, z]} tex={cote} faces={faces} />
            {/* bande sombre (articulation entre deux anneaux) */}
            <Pav t={[a.w * 0.9, a.h * 0.86, 0.014]} at={[0, a.y, z - LONG_ANNEAU / 2]} couleur={PAL_TERMITE.bande} />
          </group>
        );
      })}
      {/* pointe arrondie */}
      <Pav t={[0.18, 0.12, 0.05]} at={[0, -0.005, -LONG_ANNEAU * 5 - 0.02]} tex={cote} />
    </J>
  );
};

const PATTES_BASE = [30, 0, -32];
const Patte: React.FC<{ i: number; q: { lift: number; swing: number; pli: number } }> = ({ i, q }) => {
  const sx = i < 3 ? 1 : -1;
  const k = i % 3;
  const tx = TX.patte();
  const yaw = -sx * (PATTES_BASE[k] + q.swing);
  return (
    <J at={[sx * 0.1, GT.pattesY, GT.pattesZ[k]]} rot={[0, yaw, sx * q.lift]}>
      <J rot={[0, 0, sx * 35]}>
        <Pav t={[0.17, 0.05, 0.05]} at={[sx * 0.085, 0, 0]} tex={tx} />
        <J at={[sx * 0.17, 0, 0]} rot={[0, 0, -sx * (108 + q.pli)]}>
          <Pav t={[0.06, 0.06, 0.06]} couleur={PAL_TERMITE.genou} />
          <Pav t={[0.27, 0.038, 0.038]} at={[sx * 0.14, 0, 0]} tex={tx} />
          <Pav t={[0.05, 0.03, 0.045]} at={[sx * 0.28, -0.004, 0]} couleur={PAL_TERMITE.genou} />
        </J>
      </J>
    </J>
  );
};

/** Antenne perlée : 7 perles, ondulation en suivi décalé (la pointe suit la base avec un temps de retard). */
const Antenne: React.FC<{ sx: number; base: [number, number]; onde: number; vit: number; f: number; phase: number }> = ({ sx, base, onde, vit, f, phase }) => {
  const tx = TX.antenne();
  const n = 7;
  let enfant: React.ReactNode = null;
  for (let k = n - 1; k >= 0; k--) {
    const a = onde * (0.35 + k / n) * Math.sin(f * vit - k * 0.75 + phase);
    const b = onde * 0.5 * Math.cos(f * vit * 0.8 - k * 0.6 + phase * 1.3);
    const perle = k === n - 1 ? 0.042 : 0.03 - 0.002 * k;
    enfant = (
      <J at={k === 0 ? [0, 0, 0] : [0, 0, 0.06]} rot={k === 0 ? [base[0], base[1], 0] : [9 + a * 0.5, sx * b * 0.5, 0]}>
        <Pav t={[perle, perle, 0.05]} at={[0, 0, 0.03]} tex={tx} />
        {enfant}
      </J>
    );
  }
  return <>{enfant}</>;
};

const Tete: React.FC<{ p: PoseTermite; f: number; phase: number }> = ({ p, f, phase }) => {
  const [W, H, D] = GT.tete;
  const c = GT.teteC;
  const tex = TX.tete();
  const face = visageTex(p.yeux.forme, p.yeux.ouv, Math.max(-1, Math.min(1, Math.round(p.yeux.gx))), Math.max(-1, Math.min(1, Math.round(p.yeux.gy))), p.bouche, p.joues);
  const avant = c[2] + D / 2;
  return (
    <J at={GT.cou} rot={p.tete}>
      {/* cou */}
      <Pav t={[0.16, 0.12, 0.1]} at={[0, -0.01, 0.0]} couleur={PAL_TERMITE.thorax[0]} />
      {/* tête ronde : un pavé principal (visage devant) et deux pavés croisés pour arrondir */}
      <Pav t={[W, H, D]} at={c} tex={tex} faces={{ pz: face, py: TX.teteDessus() }} />
      <Pav t={[W + 0.07, H * 0.62, D * 0.8]} at={[c[0], c[1] - 0.012, c[2] - 0.02]} tex={tex} />
      <Pav t={[W * 0.68, H + 0.08, D * 0.8]} at={[c[0], c[1] + 0.008, c[2] - 0.02]} tex={tex} />
      <Pav t={[W * 0.86, H * 0.86, D + 0.012]} at={[c[0], c[1], c[2] - 0.012]} tex={tex} />
      {/* sourcils pixel : r > 0 relève le bout intérieur (surprise, joie), r < 0 le fronce (effort) */}
      {[1, -1].map((sx, i) => (
        <J key={sx} at={[sx * 0.0875, c[1] + 0.135 + p.sourcils[i].y, avant + 0.006]} rot={[0, 0, -sx * p.sourcils[i].r]}>
          <Pav t={[0.11, 0.024, 0.016]} couleur={PAL_TERMITE.sourcil} ombre={false} />
        </J>
      ))}
      {/* mandibules : elles s'ouvrent vers l'extérieur, pointes recourbées vers l'intérieur */}
      {[1, -1].map((sx) => (
        <J key={sx} at={[sx * 0.09, c[1] - 0.15, avant - 0.05]} rot={[10, sx * (6 + 30 * p.mand), 0]}>
          <Pav t={[0.045, 0.034, 0.11]} at={[0, 0, 0.055]} couleur={PAL_TERMITE.mandibule} />
          <J at={[0, 0, 0.105]} rot={[0, -sx * 42, 0]}>
            <Pav t={[0.032, 0.028, 0.07]} at={[0, 0, 0.032]} couleur={PAL_TERMITE.mandibulePointe} />
          </J>
        </J>
      ))}
      {/* labre (lèvre) entre les mandibules */}
      <Pav t={[0.1, 0.05, 0.04]} at={[0, c[1] - 0.15, avant + 0.005]} couleur={PAL_TERMITE.teteOmbre} />
      {/* antennes */}
      {[1, -1].map((sx, i) => (
        <J key={sx} at={[sx * 0.13, c[1] + 0.13, avant - 0.07]}>
          <Antenne sx={sx} base={p.ant[i]} onde={p.antOnde} vit={p.antVit} f={f} phase={phase + i * 1.9} />
        </J>
      ))}
      {p.boulette ? <Boulette at={GT.prise} graine="porte" /> : null}
    </J>
  );
};

const Corps: React.FC<{ p: PoseTermite; f: number; phase: number }> = ({ p, f, phase }) => {
  const th = TX.thorax();
  return (
    <>
      {/* thorax : pronotum en selle (il se bombe quand il est fier), mésothorax, métathorax */}
      <J at={[0, GT.y + 0.01, 0.1]} scale={[p.thorax, p.thorax, p.thorax]}>
        <Pav t={[0.27, 0.13, 0.12]} tex={th} />
        <Pav t={[0.2, 0.03, 0.1]} at={[0, 0.075, 0]} couleur={PAL_TERMITE.thorax[2]} />
      </J>
      <Pav t={[0.22, 0.11, 0.1]} at={[0, GT.y, 0.005]} tex={th} />
      <Pav t={[0.25, 0.12, 0.1]} at={[0, GT.y + 0.005, -0.075]} tex={th} />
      <Abdomen p={p} />
      {p.pattes.map((q, i) => (
        <Patte key={i} i={i} q={q} />
      ))}
      <Tete p={p} f={f} phase={phase} />
    </>
  );
};

// ——— Le termite ———
export type TermiteProps = OptionsTermite & {
  /** image LOCALE de l'action (0 = début) */
  f: number;
  /**
   * 'repos' · 'marche' (cycle de pattes en trépied, rebond) · 'creuse' (coups de mandibules, grains qui volent) ·
   * 'porte' (boulette dans les mandibules, marche chargée) · 'depose' (s'arrête, pose et tasse la boulette, petit nuage,
   * bond de joie) · 'tireFeuille' (recule par à-coups en tirant ; la feuille est à accrocher au repère `prise`) ·
   * 'fier' (se dresse, pattes avant levées, antennes hautes, torse bombé) · 'regardeCamera' (se tourne vers `cap`, coucou d'antenne)
   */
  action?: ActionTermite;
  /** enchaînement [[image de début, action, options ?], …] (remplace `action` ; fondu de 6 images, déplacements cumulés) */
  suite?: EtapeTermite[];
  /** le sol sous le milieu du corps (repère du parent) */
  at?: V3;
  /** cap en degrés (0 = regarde +Z) */
  yaw?: number;
  /** pente du sol sous lui (degrés, > 0 = il monte vers l'avant) */
  pente?: number;
  /** échelle (1 = corps de 1,2 unité) */
  taille?: number;
  graine?: string;
  /** force la boulette dans les mandibules (true / false) ; défaut : selon l'action ('porte', 'depose' avant le lâcher) */
  porte?: boolean;
  /** impose le regard [x, y] −1…1 (x > 0 vers SON +X) */
  regard?: [number, number];
  /** dessine la boulette posée par 'depose' (défaut true) */
  depot?: boolean;
};

const actionDe = (p: TermiteProps): ActionTermite | EtapeTermite[] => (p.suite && p.suite.length ? p.suite : (p.action ?? 'repos'));
const optionsDe = (p: TermiteProps): OptionsTermite => ({ vitesse: p.vitesse, cap: p.cap, distance: p.distance, effets: p.effets });

function etatDe(props: TermiteProps): { p: PoseTermite; avance: number; base: number } {
  const { f, graine = 'termite' } = props;
  const a = actionDe(props);
  const o = optionsDe(props);
  let r: { pose: PoseTermite; avance: number; base: number };
  if (Array.isArray(a)) r = suiteTermite(a, f, graine, o);
  else r = { pose: poseTermite(a, f, graine, o), avance: deplacementTermite(a, f, o), base: 0 };
  const p = r.pose;
  if (props.porte !== undefined) p.boulette = props.porte;
  if (props.regard) {
    p.yeux.gx = Math.round(props.regard[0]);
    p.yeux.gy = Math.round(props.regard[1]);
  }
  return { p, avance: r.avance, base: r.base };
}

const OMBRE = new THREE.MeshBasicMaterial({ color: '#1a0c06', transparent: true, opacity: 0.38, depthWrite: false });
const OMBRE_G = new THREE.PlaneGeometry(0.62, 1.15);
/** Pivot du tangage du corps : vers l'arrière, au-dessus du sol (le nez se lève sans enfoncer l'abdomen). */
const PIVOT: V3 = [0, 0.1, -0.22];

export const Termite: React.FC<TermiteProps> = (props) => {
  const { f, at = [0, 0, 0], yaw = 0, pente = 0, taille = 1, graine = 'termite', depot = true } = props;
  const { p, avance, base } = etatDe(props);
  const phase = random(graine + 'ph') * 6.28;
  return (
    <J at={at} rot={[-pente, yaw, 0]} scale={taille}>
      <group position={[0, 0, base]}>
        {p.grains.length ? <Cubes cubes={p.grains} lueur={0.03} /> : null}
        {p.nuage.length ? <Cubes cubes={p.nuage} opacite={0.38} ombre={false} /> : null}
        {depot && p.depot ? <Boulette at={[p.depot[0], p.depot[1], p.depot[2] - base]} ecrase={p.depotEcrase} graine="porte" /> : null}
      </group>
      <group position={[0, 0, avance]}>
        {/* ombre de contact nette sous le corps : il se pose sur le sol rouge */}
        <mesh position={[0, 0.006, -0.05]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3} material={OMBRE} geometry={OMBRE_G} />
        <J at={[p.pos[0] + PIVOT[0], p.pos[1] + PIVOT[1], p.pos[2] + PIVOT[2]]} rot={[p.pitch, p.lacet, p.roll]}>
          <J at={[-PIVOT[0], -PIVOT[1], -PIVOT[2]]} scale={etire(p.s)}>
            <Corps p={p} f={f} phase={phase} />
          </J>
        </J>
      </group>
    </J>
  );
};

// ——— Repères MONDE ———
const rad = (d: number) => (d * Math.PI) / 180;
const T = (v: V3) => new THREE.Matrix4().makeTranslation(v[0], v[1], v[2]);
const R = (r: V3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ'));
const S = (s: V3) => new THREE.Matrix4().makeScale(s[0], s[1], s[2]);
const chaine = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.clone().multiply(b), new THREE.Matrix4());
const point = (m: THREE.Matrix4, v: V3 = [0, 0, 0]): V3 => new THREE.Vector3(...v).applyMatrix4(m).toArray() as V3;

export type ReperesTermite = {
  /** le sol sous le milieu du corps, déplacement compris (repère du parent) */
  sol: V3;
  /** centre de la tête */
  tete: V3;
  /** entre les pointes des mandibules : centre de la boulette portée ; là où accrocher la feuille ('tireFeuille') */
  prise: V3;
  /** centre de la boulette posée par 'depose' (null avant le lâcher) */
  depot: V3 | null;
  /** direction (unitaire, horizontale) et cap réel (degrés) */
  avant: V3;
  cap: number;
};
/** Repères du termite (repère du PARENT) à l'image f, mêmes props que <Termite>. */
export function reperesTermite(props: TermiteProps): ReperesTermite {
  const { at = [0, 0, 0], yaw = 0, pente = 0, taille = 1 } = props;
  const { p, avance } = etatDe(props);
  const racine = chaine(T(at), R([-pente, yaw, 0]), S([taille, taille, taille]));
  const corps = chaine(racine, T([0, 0, avance]), T([p.pos[0] + PIVOT[0], p.pos[1] + PIVOT[1], p.pos[2] + PIVOT[2]]), R([p.pitch, p.lacet, p.roll]), T([-PIVOT[0], -PIVOT[1], -PIVOT[2]]), S(etire(p.s)));
  const tete = chaine(corps, T(GT.cou), R(p.tete));
  const c = point(corps);
  const nez = point(corps, [0, 0, 1]);
  const av: V3 = [nez[0] - c[0], 0, nez[2] - c[2]];
  const n = Math.hypot(av[0], av[2]) || 1;
  return {
    sol: point(racine, [0, 0, avance]),
    tete: point(tete, GT.teteC),
    prise: point(tete, GT.prise),
    depot: p.depot ? point(racine, [p.depot[0], p.depot[1], p.depot[2]]) : null,
    avant: [av[0] / n, 0, av[2] / n],
    cap: yaw + p.lacet,
  };
}
/** Cap d'un point (la caméra) vu du termite, en degrés : à passer à l'option `cap` de 'regardeCamera'. */
export function capVersTermite(props: TermiteProps, cible: V3): number {
  const r = reperesTermite({ ...props, action: 'repos', suite: undefined });
  const a = (Math.atan2(cible[0] - r.sol[0], cible[2] - r.sol[2]) * 180) / Math.PI - r.cap;
  return ((((a + 180) % 360) + 360) % 360) - 180;
}

// ——— File d'ouvriers ———
type Echant = { pts: V3[]; cum: number[]; L: number };
const echantCache = new Map<string, Echant>();
function echantillons(chemin: V3[]): Echant {
  const cle = chemin.map((p) => p.join(',')).join(';');
  let e = echantCache.get(cle);
  if (!e) {
    const cum = [0];
    for (let i = 1; i < chemin.length; i++) cum.push(cum[i - 1] + Math.hypot(chemin[i][0] - chemin[i - 1][0], chemin[i][1] - chemin[i - 1][1], chemin[i][2] - chemin[i - 1][2]));
    e = { pts: chemin, cum, L: cum[cum.length - 1] };
    echantCache.set(cle, e);
  }
  return e;
}
/** Point du chemin à l'abscisse s (unités, bornée). */
export function pointChemin(chemin: V3[], s: number): V3 {
  const e = echantillons(chemin);
  const u = Math.max(0, Math.min(e.L, s));
  let i = 1;
  while (i < e.cum.length - 1 && e.cum[i] < u) i++;
  const a = e.pts[i - 1], b = e.pts[i];
  const l = e.cum[i] - e.cum[i - 1] || 1;
  const t = (u - e.cum[i - 1]) / l;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/** Longueur d'un chemin. */
export const longueurChemin = (chemin: V3[]) => echantillons(chemin).L;

export type FileTermitesProps = {
  /** points 3D du chemin (sol sous les termites, repère du parent), du départ vers l'arrivée */
  chemin: V3[];
  /** nombre de termites (défaut 8) */
  nombre?: number;
  /** image (globale ou locale) */
  f: number;
  /** vitesse le long du chemin (unités par image, défaut 0,028 chargés / 0,04 à vide) */
  vitesse?: number;
  /** boulette dans les mandibules (défaut true) */
  porte?: boolean;
  /** écart entre deux termites (défaut 1,7 : jamais serrés) */
  espacement?: number;
  /** décalage de départ le long du chemin (unités) */
  depart?: number;
  /** true (défaut) : la file tourne en boucle (prévoir les deux bouts hors champ) ; false : chacun s'arrête au bout du chemin */
  boucle?: boolean;
  taille?: number;
  graine?: string;
  effets?: boolean;
};
/**
 * File d'ouvriers qui suit un chemin 3D : chacun décalé d'un temps (et d'une graine : regards, clignements, antennes),
 * cap et pente pris sur le chemin (lissés), cycle de pattes calé sur la distance parcourue. Géométrie et matières partagées.
 */
export const FileTermites: React.FC<FileTermitesProps> = ({ chemin, nombre = 8, f, vitesse, porte = true, espacement = 1.7, depart = 0, boucle = true, taille = 1, graine = 'file', effets }) => {
  const e = echantillons(chemin);
  if (e.L <= 0) return null;
  const v = vitesse ?? (porte ? 0.028 : 0.04);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < nombre; i++) {
    // petit désordre : chacun a son pas et son écart (déterministe)
    const jeu = (random(`${graine}e${i}`) - 0.5) * 0.35 * espacement;
    let s = depart + f * v * (1 + (random(`${graine}v${i}`) - 0.5) * 0.06) - i * espacement + jeu;
    if (boucle) s = ((s % e.L) + e.L) % e.L;
    else if (s < 0) continue;
    else s = Math.min(s, e.L);
    const at = pointChemin(chemin, s);
    const a = pointChemin(chemin, s - 0.3), b = pointChemin(chemin, s + 0.3);
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
    const pente = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
    const arrive = !boucle && s >= e.L;
    out.push(
      <Termite
        key={i}
        f={f + i * 7}
        action={arrive ? 'repos' : porte ? 'porte' : 'marche'}
        distance={s}
        at={at}
        yaw={yaw}
        pente={pente}
        taille={taille * (0.96 + 0.08 * random(`${graine}t${i}`))}
        graine={`${graine}${i}`}
        porte={porte}
        effets={effets}
      />,
    );
  }
  return <>{out}</>;
};
