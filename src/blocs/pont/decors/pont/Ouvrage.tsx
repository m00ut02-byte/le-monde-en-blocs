import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { blocsPont, BlocPont, FENETRE_DEFAUT, nbVisibles, reperesPont, tempsRang } from './gabarit';
import { creerLot, creerMatiereGranit } from './matiere';
import { Lampadaire } from './Lampadaire';

// LE PONT : un seul InstancedMesh (un cube par bloc). À chaque image on ne fait que réécrire les matrices des
// blocs en mouvement et l'opacité des numéros : aucune géométrie n'est reconstruite.

export type PropsPont = {
  /**
   * Avancement de la construction, 0 → 1 : 0 = rien, 1 = pont entier. Les blocs arrivent dans l'ordre de leurs
   * numéros, assise par assise ; chacun tombe à sa place, s'écrase un peu et se détend. Jouer 1 → 0 le démonte
   * de haut en bas (les blocs se soulèvent et s'envolent). Défaut 1.
   */
  progres?: number;
  /**
   * Numéros blancs peints sur les blocs, 0 → 1 : ils apparaissent en vague à partir du bloc vedette
   * (0 = aucun ; 0,02 = le bloc vedette seul ; 1 = tous). Défaut 0.
   */
  numeros?: number;
  /** une seconde vague, qui EFFACE les numéros derrière la première (0 = rien d'effacé, 1 = tout). Défaut 0. */
  numerosEfface?: number;
  /** point de départ de la vague (repère du pont). Défaut : le bloc vedette. */
  origineNumeros?: V3;
  /** éclat des numéros au passage de la vague (0 = aucun). Défaut 1. */
  eclatNumeros?: number;
  /** noyau de béton : les blocs du cœur sont toujours là, en béton lisse ; seul le parement se pose. Défaut false. */
  noyau?: boolean;
  /** numéros des blocs laissés VIDES quel que soit `progres` (ex. [7] : le logement du bloc n° 7). */
  vides?: number[];
  /**
   * Fondations (blocs sous y = 0) : 'auto' = chacune apparaît quand le bloc du pied est posé dessus (défaut) ;
   * 'toujours' ; 'jamais'.
   */
  fondations?: 'auto' | 'toujours' | 'jamais';
  /** part de la progression que dure le mouvement d'un bloc (défaut 0,12) : plus grand = plus de blocs en l'air à la fois */
  fenetre?: number;
  /** hauteur de vol des blocs, en unités (défaut 2,4) */
  envol?: number;
  /** lampadaires sur les parapets (ils jaillissent quand leur socle est posé). Défaut true. */
  lampadaires?: boolean;
  /** lanternes allumées, 0 → 1 (défaut 0 : éteintes, verre crème) */
  lampes?: number;
  /** bouffées de poussière à la pose et au départ des blocs du parement, 0 = aucune (défaut 1) */
  poussiere?: number;
  couleurPoussiere?: string;
  /** teinte multiplicative de la pierre, '#rrggbb' (défaut blanc) */
  teinte?: string;
  /** patine et coulures (suie de Londres), 0 → 1 (défaut 0,5) */
  patine?: number;
  /** trace sombre de l'eau au pied des piles, 0 → 1 (défaut 0,6 ; 0 pour un pont tout propre) */
  maree?: number;
  ombres?: boolean;
};

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();

let cacheRepos: Float32Array | null = null;
/** matrices des blocs au repos (calculées une fois) */
function matricesRepos(): Float32Array {
  if (cacheRepos) return cacheRepos;
  const L = blocsPont();
  const a = new Float32Array(L.length * 16);
  L.forEach((b, i) => {
    E.set(0, 0, b.angle);
    Q.setFromEuler(E);
    M.compose(P.set(...b.centre), Q, S.set(...b.taille));
    M.toArray(a, i * 16);
  });
  cacheRepos = a;
  return a;
}

const sortieElastique = (t: number) => {
  const c = 1.9;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

/** écrit la matrice d'un bloc en vol (t de 0 à 1) */
function matriceEnVol(b: BlocPont, t: number, envol: number, cible: Float32Array, i: number) {
  const h1 = hash2(b.n, 3, 611), h2 = hash2(b.n, 5, 612), h3 = hash2(b.n, 9, 613);
  const tv = Math.min(1, t / 0.8);
  // apparition : le bloc gonfle en l'air
  const sApp = t < 0.16 ? Math.max(0.02, sortieElastique(t / 0.16)) : 1;
  // chute accélérée, dérive vers l'extérieur de la façade
  const haut = (envol * (0.75 + 0.6 * h1)) * (1 - tv * tv);
  const derive = Math.pow(1 - tv, 1.5);
  const dx = (h2 - 0.5) * 1.3 * derive;
  const dz = (b.cote * 1.1 + (h3 - 0.5) * 0.7) * derive;
  // il arrive un peu de travers et se redresse
  const penche = (1 - tv) * (1 - tv);
  const rz = b.angle + (h2 - 0.5) * 0.9 * penche;
  const rx = (h3 - 0.5) * 0.8 * penche;
  const ry = (h1 - 0.5) * 0.7 * penche;
  // écrasement à la pose (18 %), puis détente
  let sy = 1, sxz = 1;
  if (t > 0.8) {
    const u = (t - 0.8) / 0.2;
    const k = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - 0.55 * u);
    sy = 1 - 0.18 * k;
    sxz = 1 + 0.09 * k;
  } else if (t > 0.62) {
    // étirement juste avant le contact
    const k = Math.sin((Math.PI * (t - 0.62)) / 0.18);
    sy = 1 + 0.07 * k;
    sxz = 1 - 0.035 * k;
  }
  E.set(rx, ry, rz, 'ZYX');
  Q.setFromEuler(E);
  // l'écrasement garde la base du bloc en place
  const bas = (b.taille[1] * (1 - sy)) / 2;
  P.set(b.centre[0] + dx, b.centre[1] + haut - bas * Math.cos(b.angle), b.centre[2] + dz);
  S.set(b.taille[0] * sxz * sApp, b.taille[1] * sy * sApp, b.taille[2] * sxz * sApp);
  M.compose(P, Q, S);
  M.toArray(cible, i * 16);
}

const NB_POUSSIERE = 360;
const cubePoussiere = new THREE.BoxGeometry(1, 1, 1);

/**
 * Le pont de Londres de 1831 en blocs de granit numérotés. Posé à l'origine, axe long = X (x de −20 à +20),
 * chaussée à y = 6, pied des piles à y = 0, fondations jusqu'à y = −3. À placer dans un <Stage> ; pour le déplacer
 * (il s'enfonce d'un cran), l'envelopper dans un <group position=…>.
 */
export const Pont: React.FC<PropsPont> = ({
  progres = 1,
  numeros = 0,
  numerosEfface = 0,
  origineNumeros,
  eclatNumeros = 1,
  noyau = false,
  vides,
  fondations = 'auto',
  fenetre = FENETRE_DEFAUT,
  envol = 2.4,
  lampadaires = true,
  lampes = 0,
  poussiere = 1,
  couleurPoussiere = '#d8d2c6',
  teinte = '#ffffff',
  patine = 0.5,
  maree = 0.6,
  ombres = true,
}) => {
  const etat = useMemo(() => {
    const L = blocsPont();
    const { mat, u } = creerMatiereGranit();
    const lot = creerLot(
      L.map((b) => ({ taille: b.taille, n: b.n, graine: b.graine, matiere: b.matiere, interieur: !b.peau, dessus: b.dessus, ton: b.ton, repos: b.centre })),
      mat,
    );
    const matP = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false });
    const nuage = new THREE.InstancedMesh(cubePoussiere, matP, NB_POUSSIERE);
    nuage.frustumCulled = false;
    nuage.renderOrder = 3;
    nuage.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return { lot, mat, u, nuage, matP };
  }, []);
  useEffect(
    () => () => {
      etat.lot.mesh.geometry.dispose();
      etat.mat.dispose();
      etat.matP.dispose();
      etat.lot.mesh.dispose();
      etat.nuage.dispose();
    },
    [etat],
  );

  const L = blocsPont();
  const NV = nbVisibles();
  const R = reperesPont();
  const repos = matricesRepos();
  const p = Math.max(0, Math.min(1, progres));
  const cleVides = (vides ?? []).join(',');
  const setVides = useMemo(() => new Set(vides ?? []), [cleVides]); // eslint-disable-line react-hooks/exhaustive-deps

  // ——— uniformes ———
  etat.u.uTeinte.value.set(teinte);
  etat.u.uNoyau.value = noyau ? 1 : 0;
  etat.u.uPatine.value = patine;
  etat.u.uMaree.value = maree;
  etat.lot.mesh.castShadow = ombres;
  etat.lot.mesh.receiveShadow = ombres;

  // ——— matrices des blocs ———
  const mats = etat.lot.mesh.instanceMatrix.array as Float32Array;
  mats.set(repos);
  const temps = new Float32Array(L.length);
  const nuage = etat.nuage;
  let np = 0;
  const cachee = (i: number) => mats.fill(0, i * 16, i * 16 + 16);
  for (let i = 0; i < L.length; i++) {
    const b = L[i];
    let t: number;
    if (b.assise < 6) {
      // fondation : elle suit le bloc du pied posé au-dessus d'elle
      if (fondations === 'toujours') t = 1;
      else if (fondations === 'jamais') t = 0;
      else t = setVides.has(b.ref + 1) ? 1 : tempsRang(b.rang, NV, p, fenetre) >= 1 ? 1 : 0;
      if (noyau && !b.peau && fondations !== 'jamais') t = 1;
    } else if (noyau && !b.peau) t = 1;
    else if (setVides.has(b.n)) t = 0;
    else t = tempsRang(b.rang, NV, p, fenetre);
    temps[i] = t;
    if (t >= 1) continue;
    if (t <= 0) {
      cachee(i);
      continue;
    }
    matriceEnVol(b, t, envol, mats, i);
    // bouffée de poussière au contact (parement seulement, un bloc sur deux)
    if (poussiere > 0 && b.peau && t > 0.78 && np < NB_POUSSIERE - 2 && hash2(b.n, 1, 620) < 0.55 * Math.min(1, poussiere)) {
      const u = (t - 0.78) / 0.22;
      for (let k = 0; k < 2; k++) {
        const hx = hash2(b.n, k, 621) - 0.5, hz = hash2(b.n, k, 622) - 0.5;
        const g = (0.1 + 0.3 * u) * (0.7 + 0.6 * hash2(b.n, k, 623)) * Math.sin(Math.PI * Math.min(1, u * 1.05)) * Math.min(1.6, poussiere);
        if (g < 0.01) continue;
        P.set(b.centre[0] + hx * b.taille[0] * (1 + u), b.centre[1] - b.taille[1] / 2 + 0.05 + 0.35 * u, b.centre[2] + (b.cote * 0.3 + hz * 0.5) * (0.4 + u));
        E.set(hx * 2, hz * 3 + u, hz * 2);
        Q.setFromEuler(E);
        M.compose(P, Q, S.set(g, g, g));
        M.toArray(nuage.instanceMatrix.array as Float32Array, np * 16);
        np++;
      }
    }
  }
  etat.lot.mesh.instanceMatrix.needsUpdate = true;
  nuage.count = np;
  nuage.instanceMatrix.needsUpdate = true;
  etat.matP.color.set(couleurPoussiere);

  // ——— numéros : vague qui part du bloc vedette ———
  const peint = etat.lot.peint.array as Float32Array;
  const o = origineNumeros ?? R.blocVedette.centre;
  const num = Math.max(0, Math.min(1, numeros)), eff = Math.max(0, Math.min(1, numerosEfface));
  const LARG = 0.07;
  if (num <= 0 || eff >= 1) {
    for (let i = 0; i < L.length; i++) peint[i * 2] = 0;
  } else {
    const dMax = 23 + Math.abs(o[0]);
    const front = num * (1 + LARG + 0.05), frontE = eff * (1 + LARG + 0.05);
    for (let i = 0; i < L.length; i++) {
      const c = L[i].centre;
      const d0 = Math.hypot(c[0] - o[0], (c[1] - o[1]) * 1.6, (c[2] - o[2]) * 0.6);
      // le bloc d'origine (distance nulle) apparaît dès que numeros > 0
      const d = d0 / dMax + 0.045 * hash2(L[i].n, 2, 630) * Math.min(1, d0 / 2);
      const a = num >= 1 ? 1 : Math.max(0, Math.min(1, (front - d) / LARG));
      const e = eff <= 0 ? 0 : Math.max(0, Math.min(1, (frontE - d) / LARG));
      // éclat bref au passage du front
      const eclat = num >= 1 ? 0 : eclatNumeros * 1.3 * Math.max(0, 1 - Math.abs(front - d - LARG) / (LARG * 1.6)) * (a > 0 ? 1 : 0);
      peint[i * 2] = a * (1 - e) * (1 + eclat);
    }
  }
  etat.lot.peint.needsUpdate = true;

  return (
    <group>
      <primitive object={etat.lot.mesh} />
      {poussiere > 0 ? <primitive object={nuage} /> : null}
      {lampadaires
        ? R.lampadaires.map((l, i) => {
            const t = temps[l.socle - 1];
            if (t < 0.86) return null;
            const s = t >= 1 ? 1 : sortieElastique((t - 0.86) / 0.14);
            return <Lampadaire key={i} pied={l.pied} echelle={s} lampes={lampes} ombre={ombres} />;
          })
        : null}
    </group>
  );
};
