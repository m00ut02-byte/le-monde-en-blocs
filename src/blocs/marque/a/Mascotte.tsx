import React from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { FaceKey, Joint, squash } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { blinkAt, noise } from '../../../anim/motion';
import { PEAU_VIOLET, Peau } from './palette';
import { COIN, Expr, LUEUR, N, Parole, Paupiere, Peint, texCorps, texOr, texUni, texVisage } from './textures';

// LE CUBE CURIEUX — mascotte / logo / futur narrateur de la chaîne.
// Un cube violet (rig de pavés du kit) + un grand visage en pixels + deux petits pieds.
// Sa particularité : il lui MANQUE UN COIN. Ce coin est un morceau de lui (violet) qui s'est détaché
// et flotte juste au-dessus de son logement ; là où ça s'est cassé, on voit l'INTÉRIEUR du cube :
// il est plein d'une lumière dorée (sa curiosité). Le coin peut partir montrer quelque chose à
// l'écran, sauter quand le cube est surpris, et se remboîter (« clac ») quand il a compris.
// Tout est une fonction pure de l'image `f`.
//
// Repère : pieds posés à l'origine, le cube regarde vers +Z, il mesure 1 bloc (× taille).
// Le coin manquant est en haut à droite de l'écran (côté +X) : orienter le cube avec un lacet
// POSITIF (il regarde vers la droite de l'écran) pour que l'encoche morde dans la silhouette.

export type { Expr, Parole } from './textures';

const PX = 1 / N;
/** côté du coin détaché (unités monde, pour taille = 1) */
export const C = COIN * PX;
/** hauteur des pieds (le dessous du cube est à cette hauteur) */
export const H_PIEDS = 0.12;
/** position de repos du coin quand il flotte, par rapport à son logement (sur la diagonale du creux) */
export const FLOTTE: V3 = [0.1, 0.14, 0.05];
/** le coin est affiché un peu plus gros quand il flotte (lisible en tout petit) */
export const GROSSI = 1.06;

type Sourcil = { y: number; incl: number };
type Sourcils = { g: Sourcil; d: Sourcil; x: [number, number] };
/**
 * Sourcils (pavés en relief de 5 × 2 texels) : rangée du centre (0 = haut du visage), inclinaison en
 * degrés et centre en x. Le sourcil droit ne monte jamais au-dessus de la rangée 6 (le creux est juste
 * au-dessus) : c'est ce qui rend le regard toujours asymétrique.
 * incl > 0 : le bout droit monte. Sourcil gauche : incl > 0 = « / » (doux, étonné) ; incl < 0 = froncé.
 */
export const SOURCILS: Record<Expr, Sourcils> = {
  neutre: { g: { y: 4.9, incl: 4 }, d: { y: 6.15, incl: -2 }, x: [4, 12] },
  curieux: { g: { y: 3.3, incl: 10 }, d: { y: 6.35, incl: -4 }, x: [4.5, 12] },
  clin: { g: { y: 4.6, incl: 6 }, d: { y: 6.3, incl: 6 }, x: [4, 12.5] },
  surpris: { g: { y: 3.3, incl: 6 }, d: { y: 6.1, incl: 0 }, x: [3.5, 12.5] },
  joie: { g: { y: 5.4, incl: 8 }, d: { y: 6.3, incl: -8 }, x: [3.5, 12.5] },
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Sourcils intermédiaires entre deux expressions (t = 0 → a, 1 → b) : à animer sur ~4 images. */
export function melangeSourcils(a: Expr, b: Expr, t: number): Sourcils {
  const A = SOURCILS[a], B = SOURCILS[b];
  const k = Math.max(0, Math.min(1, t));
  const s = (u: Sourcil, v: Sourcil): Sourcil => ({ y: mix(u.y, v.y, k), incl: mix(u.incl, v.incl, k) });
  return { g: s(A.g, B.g), d: s(A.d, B.d), x: [mix(A.x[0], B.x[0], k), mix(A.x[1], B.x[1], k)] };
}

/** Clignements : un par tranche de ~3 s, à un instant tiré au hasard (stable), parfois double. */
function paupiereAuto(f: number, graine: string): Paupiere {
  const T = 84;
  let ouverture = 1;
  for (const k of [Math.floor(f / T) - 1, Math.floor(f / T)]) {
    if (k < 0) continue;
    const t = k * T + 14 + Math.floor(random(`${graine}:cl:${k}`) * (T - 30));
    ouverture = Math.min(ouverture, blinkAt(f, t));
    if (random(`${graine}:cl2:${k}`) > 0.72) ouverture = Math.min(ouverture, blinkAt(f, t + 8));
  }
  return ouverture > 0.75 ? 0 : ouverture > 0.3 ? 1 : 2;
}

const REGARDS: [number, number][] = [
  [0, 0], [1, 0], [0, 0], [-1, 0], [1, -1], [0, 0], [0, -1], [-1, -1], [0, 0], [1, 0],
];
/** Regard automatique : sauts tenus ~1,3 s (pixels entiers). */
function regardAuto(f: number, graine: string): [number, number] {
  const k = Math.floor((f + 20) / 40);
  return REGARDS[Math.floor(random(`${graine}:rg:${k}`) * REGARDS.length)];
}

// ——— matière propre à la mascotte : pavé texturé + lumière propre (voir textures.ts) ———
const ORDRE: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
/**
 * Carte d'environnement NOIRE : posée sur une matière, elle remplace les reflets du ciel de la scène.
 * Sans elle, le ciel éclaire la mascotte à sa couleur : violet pourpre sous un ciel doré, bleu sous un
 * ciel de nuit. Avec elle, le violet est le même dans toutes les scènes.
 */
let noir: THREE.DataTexture | null = null;
export function sansReflets(): THREE.DataTexture {
  if (!noir) {
    noir = new THREE.DataTexture(new Uint8Array(4 * 2 * 4).map((_, i) => (i % 4 === 3 ? 255 : 0)), 4, 2);
    noir.mapping = THREE.EquirectangularReflectionMapping;
    noir.needsUpdate = true;
  }
  return noir;
}

const matieres = new Map<string, THREE.MeshStandardMaterial>();
function matiere(t: Peint, force: number): THREE.MeshStandardMaterial {
  const cle = `${t.carte.uuid}:${force.toFixed(2)}`;
  let m = matieres.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t.carte, emissive: '#ffffff', emissiveMap: t.lueur, emissiveIntensity: force, roughness: 0.85, metalness: 0, envMap: sansReflets(), envMapIntensity: 0 });
    matieres.set(cle, m);
  }
  return m;
}
type Faces = Partial<Record<FaceKey, Peint>>;
const Pave: React.FC<{ size: V3; at?: V3; faces: Faces; defaut: Peint; forces?: Partial<Record<FaceKey, number>> }> = ({ size, at = [0, 0, 0], faces, defaut, forces }) => (
  <mesh position={at} material={ORDRE.map((k) => matiere(faces[k] ?? defaut, forces?.[k] ?? 1))} castShadow receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

export type CubeCurieuxProps = {
  /** image courante (vie : respiration, clignements, regards) */
  f: number;
  expr?: Expr;
  /** expression précédente + avancement 0 → 1 : les sourcils glissent de l'une à l'autre (≈ 4 images) */
  exprDe?: Expr;
  transition?: number;
  at?: V3;
  /** rotation en degrés [x, y, z] (y = lacet : 0 → regarde vers +Z ; > 0 → vers la droite de l'écran) */
  rot?: V3;
  taille?: number;
  /** écrasement (< 1) / étirement (> 1) à volume constant, pivot aux pieds */
  etire?: number;
  /** regard imposé, en pixels (−1…1) ; sinon regard automatique */
  regard?: [number, number];
  /** paupières imposées ; sinon clignement automatique */
  paupiere?: Paupiere;
  /** bouche qui parle (1 fermée, 2 mi-ouverte, 3 ouverte) ; 0 = bouche de l'expression */
  parle?: Parole;
  /** false (ou 0) = pose figée (logo, filigrane) : ni respiration ni clignement ni regard ; un nombre 0…1 dose la vie */
  vie?: boolean | number;
  /** le coin : 1 = flotte au-dessus de son logement (défaut), 0 = remboîté (cube complet) */
  coin?: number;
  /** décalage ajouté au coin (pour le faire sauter, montrer quelque chose, tourner autour…) */
  coinDecal?: V3;
  peau?: Peau;
  graine?: string;
};

export const CubeCurieux: React.FC<CubeCurieuxProps> = ({
  f,
  expr = 'neutre',
  exprDe,
  transition = 1,
  at = [0, 0, 0],
  rot = [0, 0, 0],
  taille = 1,
  etire = 1,
  regard,
  paupiere,
  parle = 0,
  vie = true,
  coin = 1,
  coinDecal = [0, 0, 0],
  peau = PEAU_VIOLET,
  graine = 'cube',
}) => {
  const v = typeof vie === 'number' ? Math.max(0, Math.min(1, vie)) : vie ? 1 : 0;
  const vivant = v > 0.5;
  // ——— vie ———
  const souffle = 1 + v * 0.022 * Math.sin((2 * Math.PI * f) / 80);
  const [rx, ry] = regard ?? (vivant ? regardAuto(f, graine) : [0, 0]);
  const paup = paupiere ?? (vivant ? paupiereAuto(f, graine) : 0);
  const roulis = v * 1.3 * noise(`${graine}:z`, f / 42);
  const lacet = v * (2.5 * noise(`${graine}:y`, f / 57) + rx * 3);
  const tangage = v * (1.2 * noise(`${graine}:x`, f / 49) + ry * 2);
  const sourcilVie = v * 0.2 * noise(`${graine}:s`, f / 30);
  const s = etire * souffle;

  // ——— textures (le cube = 3 pavés : le bas, et le haut en « L » autour du coin manquant) ———
  const dx = Math.round(rx), dy = Math.round(ry);
  const R = N - COIN; // 11 : largeur de ce qui reste à côté du creux
  const corps = texCorps(peau, 'dessous');
  const creux = (cle: string, k: number) => texOr(peau, 4, 4, k, cle);
  const bas: Faces = {
    pz: texVisage(peau, expr, paup, dx, dy, { x: 0, y: COIN, w: N, h: R }, parle),
    px: texCorps(peau, 'cote', { x: 0, y: COIN, w: N, h: R }),
    nx: texCorps(peau, 'cote', { x: 0, y: COIN, w: N, h: R }),
    nz: texCorps(peau, 'dos', { x: 0, y: COIN, w: N, h: R }),
    ny: corps,
    py: creux('sol', LUEUR.creux), // le fond du creux (le reste de cette face est caché)
  };
  const hautA: Faces = {
    pz: texVisage(peau, 'neutre', 0, 0, 0, { x: 0, y: 0, w: R, h: COIN }),
    nz: texCorps(peau, 'dos', { x: COIN, y: 0, w: R, h: COIN }),
    py: texCorps(peau, 'dessus', { x: 0, y: 0, w: R, h: N }),
    nx: texCorps(peau, 'cote', { x: 0, y: 0, w: N, h: COIN }),
    px: creux('paroi', LUEUR.creux * 0.8), // paroi gauche du creux
  };
  const hautB: Faces = {
    px: texCorps(peau, 'cote', { x: COIN, y: 0, w: R, h: COIN }),
    py: texCorps(peau, 'dessus', { x: R, y: 0, w: COIN, h: R }),
    nz: texCorps(peau, 'dos', { x: 0, y: 0, w: COIN, h: COIN }),
    pz: creux('fond', LUEUR.creux * 0.9), // paroi du fond du creux
  };
  // le coin détaché : dehors, la peau violette du cube (c'est un morceau de lui) ; sur les faces de coupe, l'or
  const coupe = texOr(peau, COIN, COIN, LUEUR.coupe, 'coupe');
  const morceau: Faces = {
    pz: texVisage(peau, 'neutre', 0, 0, 0, { x: R, y: 0, w: COIN, h: COIN }),
    px: texCorps(peau, 'cote', { x: 0, y: 0, w: COIN, h: COIN }),
    py: texCorps(peau, 'dessus', { x: R, y: R, w: COIN, h: COIN }),
  };
  const texPied = texUni(`pied:${peau.nom}`, 5, 2, [peau.pieds], LUEUR.corps);
  const texSourcil = texUni(`sourcil:${peau.nom}`, 5, 2, [peau.trait]);

  const sc = exprDe ? melangeSourcils(exprDe, expr, transition) : SOURCILS[expr];
  const sourcil = (cote: 0 | 1) => {
    const d = cote === 0 ? sc.g : sc.d;
    // quand l'œil se ferme, le sourcil descend d'un demi-pixel (le visage « travaille »)
    const y = d.y + (cote === 0 ? sourcilVie : Math.max(0, sourcilVie)) + (paup === 2 ? 0.4 : 0);
    return (
      <Joint at={[(sc.x[cote] - N / 2) * PX, (N / 2 - y) * PX, 0.5 + 0.02]} rot={[0, 0, d.incl]}>
        <Pave size={[5 * PX, 2 * PX, 0.05]} faces={{}} defaut={texSourcil} />
      </Joint>
    );
  };

  // ——— le coin : flotte au-dessus de son logement, se balance, suit le cube avec un temps de retard ———
  const k = Math.max(0, Math.min(1, coin));
  const largeur = 1 / Math.sqrt(Math.max(0.05, s)); // le cube s'élargit quand il s'écrase
  const logement: V3 = [(0.5 - C / 2) * largeur, H_PIEDS + (1 - C / 2) * s, (0.5 - C / 2) * largeur];
  const exprEt: V3 = expr === 'surpris' ? [0.05, 0.22, 0] : expr === 'curieux' ? [0.01, 0.03, 0.02] : expr === 'joie' ? [0, 0.08, 0] : [0, 0, 0];
  const flotte = v * 0.04 * Math.sin((2 * Math.PI * (f - 9)) / 80);
  const posCoin: V3 = [
    logement[0] + k * (FLOTTE[0] + exprEt[0] + v * 0.012 * noise(`${graine}:ex`, f / 35)) + coinDecal[0],
    logement[1] + k * (FLOTTE[1] + exprEt[1] + flotte) + coinDecal[1],
    logement[2] + k * (FLOTTE[2] + exprEt[2]) + coinDecal[2],
  ];
  // légèrement tourné pour montrer ses deux faces de coupe dorées (celles qui regardent le creux)
  const rotCoin: V3 = [k * (-10 + v * 4 * noise(`${graine}:ea`, f / 33)), k * (6 + v * 8 * Math.sin((2 * Math.PI * f) / 110)), k * (-6 + v * 4 * noise(`${graine}:eb`, f / 37))];
  const leCoin = (
    <Joint scale={1 + (GROSSI - 1) * k}>
      <Pave size={[C, C, C]} faces={morceau} defaut={coupe} forces={{ nx: 1.25, ny: 1.25, nz: 1.25 }} />
    </Joint>
  );

  return (
    <Joint at={at} rot={[0, rot[1], 0]} scale={taille}>
      <Joint rot={[rot[0], 0, rot[2]]}>
        {/* pieds : restent au sol, s'écartent un peu quand le cube s'écrase */}
        {[-1, 1].map((c) => (
          <Pave key={c} size={[0.3, 0.16, 0.38]} at={[c * (0.24 + (1 - Math.min(1, etire)) * 0.12), 0.08, 0.05]} faces={{}} defaut={texPied} />
        ))}
        <Joint at={[0, H_PIEDS, 0]} scale={squash(s)}>
          <Joint at={[0, 0.5, 0]} rot={[tangage, lacet, roulis]}>
            <Pave size={[1, 1 - C, 1]} at={[0, -C / 2, 0]} faces={bas} defaut={corps} />
            <Pave size={[1 - C, C, 1]} at={[-C / 2, 0.5 - C / 2, 0]} faces={hautA} defaut={corps} />
            <Pave size={[C, C, 1 - C]} at={[0.5 - C / 2, 0.5 - C / 2, -C / 2]} faces={hautB} defaut={corps} />
            {sourcil(0)}
            {sourcil(1)}
            {/* la lumière dorée qui sort du creux (éteinte quand le coin est remboîté) */}
            {k > 0.05 ? <pointLight position={[0.5 - C * 0.45, 0.5 - C * 0.4, 0.5 - C * 0.45]} color="#FFC21F" intensity={0.1 * k} distance={1.5} decay={2} /> : null}
            {k <= 0.001 ? <Joint at={[0.5 - C / 2 + coinDecal[0], 0.5 - C / 2 + coinDecal[1], 0.5 - C / 2 + coinDecal[2]]}>{leCoin}</Joint> : null}
          </Joint>
        </Joint>
        {k > 0.001 ? (
          <Joint at={posCoin} rot={rotCoin}>
            {leCoin}
          </Joint>
        ) : null}
      </Joint>
    </Joint>
  );
};
