import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { BLOC } from './gabarit';
import { creerLot, creerMatiereGranit, DescBloc } from './matiere';

// BLOCS LIBRES : un bloc de granit numéroté isolé (gros plans, camions, mains des ouvriers) et des piles rangées
// (quai de Londres, chantier d'Arizona). Même matière et mêmes chiffres que les blocs du pont.

let libre: ReturnType<typeof creerMatiereGranit> | null = null;
/** matière partagée des blocs libres (ni patine ni trace d'eau) */
function matiereLibre() {
  libre ??= creerMatiereGranit();
  return libre.mat;
}

const rad = (d: number) => (d * Math.PI) / 180;
const tonDe = (n: number, graine: number): V3 => {
  const t = 0.92 + 0.16 * hash2(n, graine, 641);
  const c = (hash2(n, graine, 642) - 0.5) * 0.04;
  return [t * (1 + c), t, t * (1 - c)];
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

export type PropsBlocNumerote = {
  /** numéro peint (1 à 9999 ; 0 = bloc nu) */
  n: number;
  /** centre de la BASE du bloc */
  position?: V3;
  /** rotation en degrés, ordre YXZ, pivot = centre de la base */
  rotation?: V3;
  /** dimensions (x, y, z). Défaut : le bloc de parement 1 × 0,5 × 0,5. Camion : [2, 1, 1]. */
  taille?: V3;
  /** échelle libre (pivot = centre de la base) ; prioritaire sur `hauteur` */
  echelle?: V3;
  /** écrasement à volume constant : 0,85 = écrasé de 15 %, 1,08 = étiré */
  hauteur?: number;
  /** opacité du numéro, 0 → 1 (au-delà de 1 : il brille). Défaut 1. */
  numero?: number;
  /** tracé du pinceau, 0 → 1 : le numéro se peint de gauche à droite. Défaut 1. */
  trace?: number;
  /** numéro aussi sur le dessus (défaut true) */
  dessus?: boolean;
  /** autre tirage du grain et du ton */
  graine?: number;
  /** multiplicateur de luminosité (ou rouge, vert, bleu) */
  teinte?: number | V3;
  ombre?: boolean;
};

/**
 * Un bloc de granit isolé avec son numéro blanc peint sur ses deux grandes faces (±Z) et sur le dessus.
 * Origine = centre de la base ; la grande face regarde +Z à rotation nulle.
 */
export const BlocNumerote: React.FC<PropsBlocNumerote> = ({
  n,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  taille = [BLOC.l, BLOC.h, BLOC.p],
  echelle,
  hauteur = 1,
  numero = 1,
  trace = 1,
  dessus = true,
  graine = 0,
  teinte = 1,
  ombre = true,
}) => {
  const tn = typeof teinte === 'number' ? ([teinte, teinte, teinte] as V3) : teinte;
  const cle = `${n}|${taille.join(',')}|${dessus}|${graine}|${tn.join(',')}`;
  const lot = useMemo(() => {
    const t0 = tonDe(n, graine);
    const d: DescBloc = { taille, n, graine: Math.floor(hash2(n, graine, 640) * 4096), matiere: 0, dessus, ton: [t0[0] * tn[0], t0[1] * tn[1], t0[2] * tn[2]], repos: [0, 3, 0] };
    const l = creerLot([d], matiereLibre());
    M.makeScale(taille[0], taille[1], taille[2]);
    M.toArray(l.mesh.instanceMatrix.array as Float32Array, 0);
    return l;
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => void lot.mesh.geometry.dispose(), [lot]);
  const a = lot.peint.array as Float32Array;
  a[0] = numero;
  a[1] = trace;
  lot.peint.needsUpdate = true;
  lot.mesh.castShadow = ombre;
  const large = 1 / Math.sqrt(Math.max(0.05, hauteur));
  const s: V3 = echelle ?? [large, hauteur, large];
  return (
    <group position={position} rotation={[rad(rotation[0]), rad(rotation[1]), rad(rotation[2]), 'YXZ']} scale={s}>
      <group position={[0, taille[1] / 2, 0]}>
        <primitive object={lot.mesh} />
      </group>
    </group>
  );
};

export type PropsPileBlocs = {
  /** coin bas, côté −X et −Z, de la première pile (le sol sous les piles) */
  position?: V3;
  /** lacet de l'ensemble, en degrés */
  lacet?: number;
  /** nombre de piles le long de X (défaut 3) et de rangs le long de Z (défaut 2) */
  colonnes?: number;
  rangs?: number;
  /** nombre de blocs par pile (défaut 3) */
  etages?: number;
  /** piles de hauteurs inégales, 0 → 1 (défaut 0,5 : certaines ont un ou deux blocs de moins) */
  inegal?: number;
  /** premier numéro (défaut 1) et pas entre deux blocs (défaut 1) */
  premier?: number;
  pas?: number;
  /** liste de numéros, prioritaire sur `premier` et `pas` */
  numeros?: number[];
  /** dimensions d'un bloc (défaut 1 × 0,5 × 0,5) */
  taille?: V3;
  /** espace entre deux piles (défaut 0,28) */
  ecart?: number;
  /** désordre des blocs (décalages et petits lacets), 0 → 1 (défaut 0,5) */
  desordre?: number;
  /** 0 → 1 : les blocs se posent un à un (pop élastique), pile après pile. Défaut 1. */
  progres?: number;
  /** opacité des numéros (défaut 1) */
  numero?: number;
  graine?: number;
  ombre?: boolean;
};

export type CasePile = { n: number; base: V3; lacet: number; pile: number; etage: number };

/** Cases d'un ensemble de piles, dans le repère local de <PileBlocs> (base de chaque bloc, lacet en degrés). */
export function casesPile(o: PropsPileBlocs = {}): CasePile[] {
  const { colonnes = 3, rangs = 2, etages = 3, inegal = 0.5, premier = 1, pas = 1, taille = [BLOC.l, BLOC.h, BLOC.p], ecart = 0.28, desordre = 0.5, graine = 0 } = o;
  const r: CasePile[] = [];
  let k = 0;
  for (let rg = 0; rg < rangs; rg++) {
    for (let c = 0; c < colonnes; c++) {
      const pile = rg * colonnes + c;
      const moins = Math.floor(hash2(pile, graine, 650) * 2.999 * Math.min(1, inegal * 1.4));
      const h = Math.max(1, etages - moins);
      for (let e = 0; e < h; e++) {
        const dx = (hash2(k, graine, 651) - 0.5) * 0.12 * desordre, dz = (hash2(k, graine, 652) - 0.5) * 0.1 * desordre;
        const n = o.numeros ? (o.numeros[k] ?? 0) : premier + k * pas;
        r.push({
          n,
          base: [c * (taille[0] + ecart) + taille[0] / 2 + dx, e * taille[1], rg * (taille[2] + ecart * 1.4) + taille[2] / 2 + dz],
          lacet: (hash2(k, graine, 653) - 0.5) * 9 * desordre,
          pile,
          etage: e,
        });
        k++;
      }
    }
  }
  return r;
}

const pop = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c = 2.2, u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

/**
 * Des piles rangées de blocs numérotés (un seul maillage instancié). Les numéros se lisent sur les faces ±Z et sur
 * le dessus : tourner l'ensemble pour que +Z (ou −Z) regarde la caméra.
 */
export const PileBlocs: React.FC<PropsPileBlocs> = (props) => {
  const { position = [0, 0, 0], lacet = 0, taille = [BLOC.l, BLOC.h, BLOC.p], progres = 1, numero = 1, graine = 0, ombre = true } = props;
  const { colonnes = 3, rangs = 2, etages = 3, inegal = 0.5, premier = 1, pas = 1, ecart = 0.28, desordre = 0.5 } = props;
  const cle = JSON.stringify([colonnes, rangs, etages, inegal, premier, pas, props.numeros ?? 0, taille, ecart, desordre, graine]);
  const { lot, cases } = useMemo(() => {
    const cs = casesPile(props);
    const l = creerLot(
      cs.map((c, i) => ({ taille, n: c.n, graine: Math.floor(hash2(c.n, graine + i, 654) * 4096), matiere: 0, dessus: true, ton: tonDe(c.n + i * 7, graine), repos: [0, 3, 0] as V3 })),
      matiereLibre(),
    );
    return { lot: l, cases: cs };
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => void lot.mesh.geometry.dispose(), [lot]);
  const mats = lot.mesh.instanceMatrix.array as Float32Array;
  const peint = lot.peint.array as Float32Array;
  const N = cases.length;
  const p = Math.max(0, Math.min(1, progres));
  cases.forEach((c, i) => {
    // chaque bloc met trois « tours de bloc » à se poser
    const t = p >= 1 ? 1 : Math.max(0, Math.min(1, (p * (N + 3) - i) / 3));
    const s = pop(t);
    const sy = t >= 1 ? 1 : s * (1 + 0.12 * Math.sin(Math.PI * t));
    E.set(0, rad(c.lacet), 0);
    Q.setFromEuler(E);
    P.set(c.base[0], c.base[1] + (taille[1] * sy) / 2 + (1 - Math.min(1, t * 1.4)) * 0.5, c.base[2]);
    S.set(taille[0] * s, taille[1] * sy, taille[2] * s);
    M.compose(P, Q, S);
    M.toArray(mats, i * 16);
    peint[i * 2] = numero;
    peint[i * 2 + 1] = 1;
  });
  lot.mesh.instanceMatrix.needsUpdate = true;
  lot.peint.needsUpdate = true;
  lot.mesh.castShadow = ombre;
  return (
    <group position={position} rotation={[0, rad(lacet), 0]}>
      <primitive object={lot.mesh} />
    </group>
  );
};
