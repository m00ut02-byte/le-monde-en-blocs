import React from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { BlocC, BlocT, G, Panache, Segment, cles, frac, plus, texPlaque, ton, tourne, versMonde } from './outils';

// Pelleteuse jaune sur chenilles (5 × 2,2 × 3) : tourelle qui pivote, flèche, balancier et godet articulés.
// `cycle` 0…1 = un coup de pelle complet : elle tend le bras, plonge, racle vers elle (le sable gicle),
// lève le godet plein, pivote, déverse (les blocs de sable tombent), revient. Tout est fonction pure de `cycle`.
// Origine : au sol, sous l'axe de la tourelle. Le bras travaille vers +X à lacet 0.

const JAUNE = '#e8ae1a', JAUNE_SOMBRE = '#c48d12', NOIR = '#25272b', ACIER = '#4a4d53', CHROME = '#c9cdd1', VITRE = '#3b5566';
const SABLE = ['#dcb67c', '#cfa568', '#e6c591', '#c2965a'];

const L1 = 2.4, L2 = 1.7, L3 = 0.72;
const PIVOT: V3 = [0.95, 1.25, -0.32];

export const PELLETEUSE = { longueur: 5, largeur: 2.2, hauteur: 3, fleche: L1, balancier: L2, godet: L3 };

type Pose = { a1: number; a2: number; a3: number; tourelle: number; plein: number };
/** Pose du bras pour une fraction de cycle u (0…1). Angles en degrés dans le plan du bras, 0 = vers l'avant, positif = vers le haut. */
export function poseCycle(u: number, coteDeverse = 1, angleDeverse = 78): Pose {
  const t = frac(u);
  return {
    a1: cles(t, [[0, 36], [0.06, 40], [0.2, 4], [0.34, 0], [0.48, 46], [0.7, 48], [0.8, 44], [0.9, 46], [1, 36]]),
    a2: cles(t, [[0, -82], [0.2, -74], [0.34, -116], [0.48, -122], [0.7, -120], [0.78, -84], [0.9, -86], [1, -82]]),
    a3: cles(t, [[0, -30], [0.2, -16], [0.34, -96], [0.48, -112], [0.7, -110], [0.78, -8], [0.9, -14], [1, -30]]),
    tourelle: coteDeverse * angleDeverse * cles(t, [[0, 0], [0.48, 0], [0.7, 1], [0.86, 1], [1, 0]]),
    plein: cles(t, [[0, 0], [0.24, 0], [0.34, 1], [0.72, 1], [0.8, 0], [1, 0]]),
  };
}
const dir = (a: number): [number, number] => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
/** Articulations du bras dans le repère de la TOURELLE (avant le pivotement). */
function bras(p: Pose) {
  const [c1, s1] = dir(p.a1), [c2, s2] = dir(p.a1 + p.a2), [c3, s3] = dir(p.a1 + p.a2 + p.a3);
  const coude: V3 = [PIVOT[0] + L1 * c1, PIVOT[1] + L1 * s1, PIVOT[2]];
  const poignet: V3 = [coude[0] + L2 * c2, coude[1] + L2 * s2, PIVOT[2]];
  const dents: V3 = [poignet[0] + L3 * c3, poignet[1] + L3 * s3, PIVOT[2]];
  return { coude, poignet, dents };
}
/** Pointe des dents du godet, repère de la pelleteuse (tourelle comprise), pour une fraction de cycle. */
export function pointeGodet(u: number, coteDeverse = 1, angleDeverse = 78): V3 {
  const p = poseCycle(u, coteDeverse, angleDeverse);
  return tourne(bras(p).dents, [0, p.tourelle, 0]);
}

/** Instants d'un cycle (fractions 0…1) : pour caler les sons et les secousses. */
export const INSTANTS_PELLE = { plonge: 0.2, racle: 0.27, leve: 0.34, pivote: 0.48, deverse: 0.76, retour: 0.86 };
/** Repères (repère de la pelleteuse). */
export const REPERES_PELLETEUSE = {
  /** où le godet mord le sol (y négatif : il creuse sous le niveau du sol) */
  creuse: pointeGodet(0.2),
  /** au-dessus de quoi il déverse (côté +1) */
  deverse: pointeGodet(0.78),
  cabine: [0.35, 2.0, 0.55] as V3,
  pot: [-1.0, 2.55, -0.55] as V3,
};

export type PropsPelleteuse = {
  /** point au sol sous l'axe de la tourelle */
  position?: V3;
  /** 0 = le bras travaille vers +X */
  lacet?: number;
  /** avancement du coup de pelle ; la partie entière compte les coups déjà donnés (2,35 = 3e coup, à 35 %) */
  cycle?: number;
  /** durée d'un cycle en images (défaut 60) : sert à la chute des blocs de sable */
  dureeCycle?: number;
  /** image courante : fumée du pot, tremblement du moteur */
  f?: number;
  /** distance parcourue sur ses chenilles (les patins défilent) */
  avance?: number;
  /** côté où elle déverse : 1 = vers −Z (à sa droite), −1 = vers +Z */
  coteDeverse?: 1 | -1;
  /** angle de pivotement pour déverser (défaut 78°) */
  angleDeverse?: number;
  /** hauteur du sol où retombe le sable déversé, relative à `position` (défaut 0) */
  solDeverse?: number;
  /** blocs de sable qui sautent (1 ; 0 = aucun) */
  sable?: number;
  couleursSable?: string[];
  graine?: number;
  echelle?: number;
};

/** Blocs de sable : gerbe au raclage, puis chute du godet au déversement. Fonction pure du cycle. */
function blocsSable(cycle: number, duree: number, cote: 1 | -1, angle: number, sol: number, quantite: number, couleurs: string[], graine: number): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const coup = Math.floor(cycle), u = frac(cycle);
  const r = (i: number, k: number) => hash2(i * 7 + k + coup * 13, graine * 5 + k, 995 + k);
  const NG = Math.round(16 * quantite), ND = Math.round(13 * quantite);
  // gerbe : des blocs arrachés pendant que le godet racle (0,2 → 0,34), projetés vers l'avant et le haut
  for (let i = 0; i < NG; i++) {
    const un = 0.2 + 0.14 * (i / NG);
    const t = ((u - un) * duree) / 30;
    if (t <= 0 || t > 1.1) continue;
    const o = pointeGodet(un, cote, angle);
    const vx = 0.6 + 2.4 * r(i, 0), vy = 2.6 + 2.6 * r(i, 1), vz = (r(i, 2) - 0.5) * 2.6;
    let y = Math.max(o[1], -0.1) + vy * t - 4.9 * t * t;
    if (y < 0.06 && t > 0.3) y = 0.06;
    const pose = y <= 0.061 && t > 0.3;
    const s = (0.13 + 0.14 * r(i, 3)) * Math.min(1, t * 12) * (pose ? Math.max(0, 1 - (t - 0.3) * 1.6) : 1);
    if (s < 0.01) continue;
    out.push(<BlocC key={`g${i}`} at={[o[0] + vx * Math.min(t, 0.9), y, o[2] + vz * Math.min(t, 0.9)]} size={[s, s, s]} rot={pose ? [0, r(i, 4) * 90, 0] : [t * 300 * r(i, 4), t * 200, t * 260 * r(i, 5)]} c={couleurs[i % couleurs.length]} />);
  }
  // déversement : les blocs glissent hors du godet (0,74 → 0,84) et tombent en tas
  for (let i = 0; i < ND; i++) {
    const un = 0.745 + 0.09 * (i / ND);
    const t = ((u - un) * duree) / 30;
    if (t <= 0) continue;
    const o = pointeGodet(un, cote, angle);
    const chute = Math.sqrt(Math.max(0.01, (o[1] - sol) / 4.9));
    const tt = Math.min(t, chute);
    const apres = t - chute;
    if (apres > 0.5) continue;
    const dx = (r(i, 6) - 0.5) * 0.9, dz = (r(i, 7) - 0.5) * 0.9;
    const s = (0.16 + 0.16 * r(i, 8)) * Math.min(1, t * 10) * (apres > 0 ? Math.max(0, 1 - apres * 2) : 1);
    if (s < 0.01) continue;
    const y = apres > 0 ? sol + s / 2 + 0.25 * Math.max(0, Math.sin(apres * 14)) * Math.exp(-apres * 8) : o[1] - 4.9 * tt * tt;
    out.push(<BlocC key={`d${i}`} at={[o[0] + dx * (tt / chute), y, o[2] + dz * (tt / chute)]} size={[s, s, s]} rot={apres > 0 ? [0, r(i, 4) * 90, 0] : [t * 220 * r(i, 4), t * 150, t * 200 * r(i, 5)]} c={couleurs[(i + 1) % couleurs.length]} />);
  }
  return out;
}

export const Pelleteuse: React.FC<PropsPelleteuse> = ({
  position = [0, 0, 0], lacet = 0, cycle = 0, dureeCycle = 60, f = 0, avance = 0, coteDeverse = 1, angleDeverse = 78, solDeverse = 0, sable = 1, couleursSable = SABLE, graine = 0, echelle = 1,
}) => {
  const u = frac(cycle);
  const p = poseCycle(u, coteDeverse, angleDeverse);
  const b = bras(p);
  const jaune = (cle: string, w: number, h: number) => texPlaque(`pelle:${cle}`, w, h, JAUNE, { bruit: 0.05, bord: JAUNE_SOMBRE });
  // la machine vit : le moteur tremble, elle pique du nez quand le godet mord, se cabre quand il lève plein
  const effort = cles(u, [[0, 0], [0.18, 0], [0.24, 1], [0.34, 0.6], [0.44, -0.7], [0.52, 0], [0.76, 0], [0.79, -0.6], [0.84, 0.3], [0.9, 0], [1, 0]]);
  const moteur = 0.01 * Math.sin(f * 2.7 + graine);
  const patins = frac(avance / 0.4) * 0.4;
  const hyd = (a: V3, c: V3) => (
    <>
      <Segment a={a} b={[(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]} ep={0.16} couleur={NOIR} />
      <Segment a={a} b={c} ep={0.08} couleur={CHROME} />
    </>
  );
  const along = (a: V3, c: V3, k: number): V3 => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
  const angBoom = p.a1, angStick = p.a1 + p.a2, angGodet = p.a1 + p.a2 + p.a3;
  return (
    <G at={position} rot={[0, lacet, 0]} scale={echelle}>
      {/* chenilles : deux trains, patins qui défilent avec `avance` */}
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <BlocC at={[0, 0.3, s * 0.85]} size={[3.3, 0.6, 0.5]} c={NOIR} />
          <BlocC at={[0, 0.3, s * 0.85]} size={[3.5, 0.36, 0.48]} c={NOIR} />
          <BlocC at={[0, 0.32, s * 1.105]} size={[2.5, 0.2, 0.02]} c={ACIER} ombre={false} />
          {[-1.3, -0.45, 0.45, 1.3].map((x) => (
            <BlocC key={x} at={[x, 0.3, s * 1.11]} size={[0.3, 0.3, 0.03]} c={JAUNE_SOMBRE} ombre={false} />
          ))}
          {Array.from({ length: 9 }, (_, i) => -1.6 + i * 0.4 + patins).map((x, i) => (
            <React.Fragment key={i}>
              <BlocC at={[x, 0.615, s * 0.85]} size={[0.14, 0.05, 0.56]} c={ACIER} ombre={false} />
              <BlocC at={[-x, 0.0, s * 0.85]} size={[0.14, 0.05, 0.56]} c={ACIER} ombre={false} />
            </React.Fragment>
          ))}
        </React.Fragment>
      ))}
      <BlocC at={[0, 0.45, 0]} size={[1.4, 0.4, 1.3]} c={ACIER} />

      {/* tourelle */}
      <G at={[0, moteur, 0]} rot={[0, p.tourelle, -effort * 2.2]}>
        <BlocC at={[0, 0.72, 0]} size={[1.0, 0.16, 1.0]} c={NOIR} />
        <BlocT at={[-0.25, 1.05, 0]} size={[2.9, 0.5, 2.1]} t={jaune('socle', 24, 5)} />
        {/* capot moteur et contrepoids à l'arrière */}
        <BlocT at={[-0.95, 1.75, -0.2]} size={[1.5, 0.9, 1.6]} t={jaune('capot', 12, 8)} />
        <BlocC at={[-1.55, 1.3, 0]} size={[0.4, 1.0, 2.14]} c={ACIER} />
        {[1.5, 1.7, 1.9].map((y) => (
          <BlocC key={y} at={[-0.95, y, 0.61]} size={[1.0, 0.07, 0.02]} c={NOIR} ombre={false} />
        ))}
        <BlocC at={[-1.0, 2.38, -0.55]} size={[0.12, 0.4, 0.12]} c={NOIR} />
        <Panache f={f} origine={REPERES_PELLETEUSE.pot} n={5} vie={24} vitesse={[-0.3, 1.5, 0]} disperse={0.3} taille={[0.1, 0.36]} couleurs={['#45474b', '#66686c', '#85878a']} graine={graine + 2} opacite={0.85} />
        {/* cabine vitrée à gauche du bras */}
        <BlocT at={[0.35, 1.5, 0.55]} size={[1.1, 0.4, 0.95]} t={jaune('cab', 9, 4)} />
        <BlocC at={[0.35, 2.05, 0.55]} size={[1.0, 0.7, 0.86]} c={VITRE} rugosite={0.25} />
        {[-1, 1].map((sx) => [-1, 1].map((sz) => <BlocC key={`${sx}${sz}`} at={[0.35 + sx * 0.5, 2.05, 0.55 + sz * 0.43]} size={[0.1, 0.72, 0.1]} c={JAUNE} />))}
        <BlocC at={[0.35, 2.46, 0.55]} size={[1.2, 0.12, 1.06]} c={JAUNE} />
        <BlocC at={[0.6, 2.56, 0.55]} size={[0.16, 0.1, 0.16]} c="#ff8a1e" lueur={0.9 * (0.5 + 0.5 * Math.sin(f * 0.5))} />
        {/* pied de flèche */}
        <BlocC at={[PIVOT[0] - 0.05, 1.2, PIVOT[2]]} size={[0.5, 0.5, 0.62]} c={JAUNE_SOMBRE} />

        {/* flèche (coudée : deux pavés), balancier, godet */}
        <G at={PIVOT} rot={[0, 0, angBoom]}>
          <BlocT at={[L1 / 2, 0.02, 0]} size={[L1 + 0.2, 0.36, 0.36]} t={jaune('fleche', 20, 3)} />
          <BlocC at={[L1 * 0.5, 0.22, 0]} size={[L1 * 0.5, 0.2, 0.3]} c={JAUNE} />
          <BlocC at={[L1, 0, 0]} size={[0.3, 0.3, 0.44]} c={ACIER} />
        </G>
        <G at={b.coude} rot={[0, 0, angStick]}>
          <BlocT at={[L2 / 2 - 0.1, 0, 0]} size={[L2 + 0.4, 0.28, 0.28]} t={jaune('balancier', 16, 3)} />
          <BlocC at={[L2, 0, 0]} size={[0.24, 0.24, 0.4]} c={ACIER} />
        </G>
        <G at={b.poignet} rot={[0, 0, angGodet]}>
          {/* godet : un U ouvert vers −Y local (vers la machine quand il plonge), dents au bout */}
          <BlocC at={[L3 / 2, 0.2, 0]} size={[L3, 0.08, 0.86]} c={ACIER} />
          <BlocC at={[0.03, -0.04, 0]} size={[0.08, 0.56, 0.86]} c={ACIER} />
          {[-1, 1].map((s) => (
            <BlocC key={s} at={[L3 / 2, -0.02, s * 0.43]} size={[L3, 0.5, 0.07]} c={NOIR} />
          ))}
          {[-0.3, 0, 0.3].map((z) => (
            <BlocC key={z} at={[L3 + 0.07, 0.2, z]} size={[0.2, 0.07, 0.14]} c={CHROME} metal={0.5} />
          ))}
          {/* la charge : des blocs de sable qui dépassent du godet */}
          {p.plein > 0.02
            ? [0, 1, 2, 3, 4].map((i) => {
                const s = (0.24 + 0.1 * hash2(i, graine, 996)) * p.plein;
                return <BlocC key={i} at={[0.16 + (i % 3) * 0.2, -0.02 - (i > 2 ? 0.2 : 0), -0.24 + ((i * 2) % 5) * 0.12]} size={[s, s, s]} rot={[0, i * 31, 8 * i]} c={couleursSable[i % couleursSable.length]} />;
              })
            : null}
        </G>
        {/* vérins : de la tourelle à la flèche, de la flèche au balancier, du balancier au godet */}
        {hyd([PIVOT[0] + 0.25, 0.95, PIVOT[2] + 0.26], plus(along(PIVOT, b.coude, 0.45), [0, -0.08, 0.26]))}
        {hyd(plus(along(PIVOT, b.coude, 0.55), [0, 0.3, 0]), plus(along(b.coude, b.poignet, -0.16), [0, 0.02, 0]))}
        {hyd(plus(along(b.coude, b.poignet, 0.25), [0, 0.18, 0.2]), plus(along(b.poignet, b.dents, 0.1), [0, 0.3, 0.2]))}
      </G>

      {sable > 0 ? blocsSable(cycle, dureeCycle, coteDeverse, angleDeverse, solDeverse, sable, couleursSable, graine) : null}
      {/* poussière au moment où le godet racle */}
      {sable > 0 && u > 0.2 && u < 0.44 ? (
        <Panache f={u * dureeCycle} origine={pointeGodet(Math.min(u, 0.34), coteDeverse, angleDeverse)} n={8} vie={16} vitesse={[0.4, 1.0, 0]} disperse={[0.9, 0.5, 0.9]} taille={[0.14, 0.5]} couleurs={['#e6cfa6', '#d9bd8e']} graine={graine + Math.floor(cycle)} opacite={0.8} sol={0} />
      ) : null}
    </G>
  );
};

/** Point du repère de la pelleteuse → point du monde. */
export const pointPelleteuse = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);
