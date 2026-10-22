import React from 'react';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { Boite, Boites, construireBoites } from '../../parachute/decors/interieurs/outils';
import { clamp, cles, lerp, lisse, mat, matPure, memo, ROSE, sphere, Tube, versMonde } from './outils';

// L'INTESTIN EN SERPENTIN (S07), façon planche d'école : un long tube rose replié en six rangs, dans le plan XY
// (il fait face à +Z). Il S'ALLUME d'un bout à l'autre (`allume` 0 → 1) et SE DÉPLIE en ligne droite (`deplie` 0 → 1),
// à longueur constante, pour être comparé à l'AUTOBUS : déplié, il dépasse.
// Repère : origine au CENTRE de l'encombrement (replié comme déplié). Le début (côté bouche) est en haut à gauche,
// la fin (côté queue) en bas ; `miroir` retourne le tout (début en haut à droite).

const RANGS = 6, L_RANG = 1.9, R_VIRAGE = 0.13, EP = 0.15, PAS_VIRAGE = 6;
const L_VIRAGE = Math.PI * R_VIRAGE;
const LONGUEUR = RANGS * L_RANG + (RANGS - 1) * L_VIRAGE;

/** Encombrement du serpentin (échelle 1) : replié `largeur` × `hauteur`, déplié `longueur` ; `epaisseur` du tube. */
export const SERPENTIN = {
  largeur: L_RANG + 2 * R_VIRAGE + EP,
  hauteur: (RANGS - 1) * 2 * R_VIRAGE + EP,
  longueur: LONGUEUR,
  epaisseur: EP,
  rangs: RANGS,
};
/**
 * Échelle à donner au serpentin replié pour qu'il tienne dans le ventre du wombat de profil
 * (wombat de 1,1 de long × 0,7 de haut : on vise une boîte de 0,6 × 0,38 au milieu du corps).
 */
export const ECHELLE_SERPENTIN_WOMBAT = Math.min(0.6 / SERPENTIN.largeur, 0.38 / SERPENTIN.hauteur);

type Troncon = { a: [number, number]; b: [number, number]; s0: number; s1: number };

/** La chaîne des tronçons (plan XY, déjà centrée) pour une valeur de `deplie`. Les virages s'ouvrent en cascade. */
function chaine(deplie: number): Troncon[] {
  const d = clamp(deplie);
  const tr: Troncon[] = [];
  let x = 0, y = 0, cap = 0, s = 0;
  const avance = (l: number) => {
    const nx = x + Math.cos(cap) * l, ny = y + Math.sin(cap) * l;
    tr.push({ a: [x, y], b: [nx, ny], s0: s, s1: s + l });
    x = nx; y = ny; s += l;
  };
  for (let r = 0; r < RANGS; r++) {
    avance(L_RANG);
    if (r === RANGS - 1) break;
    // chaque virage s'ouvre un peu après le précédent (le tube se déroule comme un mètre ruban)
    const dk = lisse(clamp(d * 1.6 - 0.6 * (r / (RANGS - 2))));
    const total = Math.PI * (1 - dk) * (r % 2 ? 1 : -1);
    for (let k = 0; k < PAS_VIRAGE; k++) {
      cap += total / PAS_VIRAGE / 2;
      avance(L_VIRAGE / PAS_VIRAGE);
      cap += total / PAS_VIRAGE / 2;
    }
  }
  // recentrage sur l'encombrement
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const t of tr) for (const p of [t.a, t.b]) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (const t of tr) {
    t.a = [t.a[0] - cx, t.a[1] - cy];
    t.b = [t.b[0] - cx, t.b[1] - cy];
  }
  return tr;
}

/** Point du tube à la fraction u de sa longueur (0 = début, 1 = fin), repère local. */
export function pointSerpentin(u: number, deplie = 0, miroir = false): V3 {
  const tr = chaine(deplie), s = clamp(u) * LONGUEUR;
  const t = tr.find((q) => s <= q.s1) ?? tr[tr.length - 1];
  const k = (s - t.s0) / (t.s1 - t.s0);
  return [(miroir ? -1 : 1) * lerp(t.a[0], t.b[0], k), lerp(t.a[1], t.b[1], k), 0];
}
/** Le chemin du tube en n + 1 points (pour dérouler une ligne de mesure le long du tube). */
export function cheminSerpentin(deplie = 0, n = 80, miroir = false): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => pointSerpentin(i / n, deplie, miroir));
}

export type PropsIntestinSerpentin = {
  /** centre de l'encombrement */
  position?: V3;
  /** 0 = éteint … 1 = allumé d'un bout à l'autre (la lumière part du début) */
  allume?: number;
  /** 0 = replié en serpentin … 1 = ligne droite le long de X */
  deplie?: number;
  /** image courante : la tête de la lumière palpite, le tube allumé respire (0 = immobile) */
  f?: number;
  /** début en haut à DROITE (défaut : en haut à gauche) */
  miroir?: boolean;
  /** rotation en degrés autour de Z (dans son plan) */
  roulis?: number;
  lacet?: number;
  echelle?: number;
  /** embouts (petits colliers aux deux bouts ; défaut true) */
  embouts?: boolean;
  ombre?: boolean;
};

export const IntestinSerpentin: React.FC<PropsIntestinSerpentin> = ({ position = [0, 0, 0], allume = 0, deplie = 0, f = 0, miroir = false, roulis = 0, lacet = 0, echelle = 1, embouts = true, ombre = true }) => {
  const tr = chaine(deplie);
  const sl = clamp(allume) * LONGUEUR;
  const pulse = f ? 0.5 + 0.5 * Math.sin(f * 0.35) : 0.5;
  const eteint = mat('#c88d9b', { rugosite: 0.85, env: 0.2 });
  const vif = mat('#ffd3dc', { rugosite: 0.5, lueur: 1.5 + 0.3 * Math.round(pulse * 4) / 4, couleurLueur: '#ff5f8c' });
  const collier = mat(ROSE.moyen, { rugosite: 0.5 });
  const r = EP / 2;
  const p3 = (p: [number, number]): V3 => [p[0], p[1], 0];
  const mix = (t: Troncon, s: number): V3 => {
    const k = (s - t.s0) / (t.s1 - t.s0);
    return [lerp(t.a[0], t.b[0], k), lerp(t.a[1], t.b[1], k), 0];
  };
  const pieces: React.ReactNode[] = [];
  tr.forEach((t, i) => {
    const m = t.s1 <= sl ? vif : eteint;
    if (sl > t.s0 && sl < t.s1) {
      const c = mix(t, sl);
      pieces.push(<Tube key={`a${i}`} a={p3(t.a)} b={c} rayon={r} m={vif} ombre={ombre} />, <Tube key={`b${i}`} a={c} b={p3(t.b)} rayon={r} m={eteint} ombre={ombre} />);
    } else pieces.push(<Tube key={`t${i}`} a={p3(t.a)} b={p3(t.b)} rayon={r} m={m} ombre={ombre} />);
    // rotule : une petite sphère à chaque jonction (les virages restent lisses)
    pieces.push(<mesh key={`s${i}`} geometry={sphere()} material={m} position={p3(t.b)} scale={r} castShadow={ombre} />);
  });
  const debut = p3(tr[0].a), fin = p3(tr[tr.length - 1].b);
  const tete = sl > 0.001 && sl < LONGUEUR - 0.001 ? mix(tr.find((q) => sl <= q.s1) ?? tr[0], sl) : null;
  return (
    <Joint at={position} rot={[0, lacet, roulis]} scale={echelle}>
      <group scale={[miroir ? -1 : 1, 1, 1]}>
        {pieces}
        <mesh geometry={sphere()} material={sl > 0 ? vif : eteint} position={debut} scale={r} />
        {embouts ? (
          <>
            <Tube a={debut} b={[debut[0] + 0.1, debut[1], 0]} rayon={r * 1.38} m={collier} ombre={ombre} pans={12} />
            <Tube a={[fin[0] - Math.cos(capFin(tr)) * 0.1, fin[1] - Math.sin(capFin(tr)) * 0.1, 0]} b={fin} rayon={r * 1.38} m={collier} ombre={ombre} pans={12} />
          </>
        ) : null}
        {/* la tête de la lumière : une perle claire qui palpite */}
        {tete ? <mesh geometry={sphere()} material={matPure('#fff1d6', 2.2)} position={[tete[0], tete[1], 0.02]} scale={r * (1.5 + 0.35 * pulse)} /> : null}
      </group>
    </Joint>
  );
};
const capFin = (tr: Troncon[]) => {
  const t = tr[tr.length - 1];
  return Math.atan2(t.b[1] - t.a[1], t.b[0] - t.a[0]);
};

/** Point du repère du serpentin → monde (sans roulis). */
export const pointIntestin = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);

// ——— L'AUTOBUS : silhouette simple et sympathique, pour l'échelle ———
const LB = 7.6, HB = 3.56, WB = 2.6;
/** Encombrement de l'autobus (échelle 1) : court et dodu. Le serpentin déplié (13,4) le dépasse largement. */
export const AUTOBUS = { longueur: LB, hauteur: HB, largeur: WB };

const lotBus = memo(() => {
  const B: Boite[] = [];
  const u = (b: Boite) => B.push({ grain: 'uni', ecart: 0.02, pied: 0.9, ...b });
  const jaune = '#f3b62f', jauneFonce = '#d99a1c', creme = '#f8edd4', vitre = '#34506e', reflet = '#9fc4e6', noir = '#2a2a30', gris = '#b9bcc2';
  // caisse : bas jaune, filet crème, haut crème, toit jaune arrondi par un ressaut
  u({ at: [0, 1.3, 0], size: [LB, 1.5, WB], c: jaune });
  u({ at: [0, 2.1, 0], size: [LB + 0.04, 0.14, WB + 0.04], c: creme });
  u({ at: [-0.1, 2.72, 0], size: [LB - 0.3, 1.1, WB - 0.1], c: creme });
  u({ at: [-0.1, 3.33, 0], size: [LB - 0.1, 0.16, WB], c: jaune });
  u({ at: [-0.1, 3.46, 0], size: [LB - 1.0, 0.1, WB - 0.5], c: jauneFonce });
  // bas de caisse sombre, pare-chocs
  u({ at: [0, 0.5, 0], size: [LB - 0.2, 0.2, WB - 0.1], c: '#5b5d63' });
  for (const sx of [-1, 1]) u({ at: [sx * (LB / 2 + 0.04), 0.66, 0], size: [0.16, 0.26, WB + 0.1], c: gris });
  // des deux côtés : quatre vitres à reflet (trois de passagers, une de conducteur), une porte
  for (const sz of [-1, 1]) {
    const z = sz * (WB / 2 - 0.03);
    for (const x of [-3.0, -1.78, -0.56, 2.6]) {
      u({ at: [x, 2.72, z], size: [0.98, 0.78, 0.1], c: vitre, ecart: 0 });
      u({ at: [x - 0.24, 2.9, z + sz * 0.012], size: [0.2, 0.2, 0.1], c: reflet, ecart: 0 });
      u({ at: [x - 0.04, 2.7, z + sz * 0.012], size: [0.12, 0.12, 0.1], c: reflet, ecart: 0 });
    }
    u({ at: [1.05, 1.92, z + sz * 0.03], size: [1.0, 2.5, 0.1], c: jauneFonce });
    u({ at: [1.05, 2.5, z + sz * 0.045], size: [0.74, 1.1, 0.1], c: vitre, ecart: 0 });
    u({ at: [1.05, 1.2, z + sz * 0.045], size: [0.74, 0.9, 0.1], c: '#e6a622' });
    // passages de roue et roues à huit pans, enjoliveur clair
    for (const x of [-2.3, 2.5]) {
      u({ at: [x, 0.95, sz * (WB / 2 - 0.01)], size: [1.5, 0.75, 0.1], c: '#44464c', ecart: 0 });
      for (const a of [0, 45]) u({ at: [x, 0.58, sz * (WB / 2 - 0.16)], size: [1.08, 1.08, 0.36], c: noir, rot: [0, 0, a], ecart: 0, pied: 1 });
      for (const a of [0, 45]) u({ at: [x, 0.58, sz * (WB / 2 + 0.03)], size: [0.44, 0.44, 0.06], c: gris, rot: [0, 0, a], ecart: 0, pied: 1 });
    }
  }
  // avant (+X) : pare-brise, deux phares ronds et une calandre qui sourit
  u({ at: [LB / 2 - 0.18, 2.72, 0], size: [0.1, 0.9, WB - 0.5], c: vitre, ecart: 0 });
  for (const sz of [-1, 1]) u({ at: [LB / 2 + 0.01, 1.25, sz * 0.85], size: [0.08, 0.34, 0.34], c: '#fff3c4', ecart: 0 });
  u({ at: [LB / 2 + 0.01, 1.05, 0], size: [0.08, 0.14, 1.0], c: noir, ecart: 0 });
  for (const sz of [-1, 1]) u({ at: [LB / 2 + 0.01, 1.17, sz * 0.5], size: [0.08, 0.14, 0.14], c: noir, ecart: 0 });
  // arrière : feux rouges ; girouette (sans texte) au-dessus du pare-brise
  for (const sz of [-1, 1]) u({ at: [-LB / 2 - 0.01, 1.5, sz * 0.95], size: [0.08, 0.3, 0.24], c: '#d8382c', ecart: 0 });
  u({ at: [LB / 2 - 0.5, 3.2, 0], size: [0.8, 0.2, WB - 0.9], c: noir, ecart: 0 });
  return construireBoites(B);
});

export type PropsAutobus = {
  /** point au sol sous le milieu de l'autobus */
  position?: V3;
  /** 0 = l'avant regarde +X (vu de profil depuis +Z) */
  lacet?: number;
  /** image courante : il ronronne sur ses amortisseurs (0 = immobile) */
  f?: number;
  /** 0 = absent … 1 = posé : il surgit du sol avec un rebond (défaut 1) */
  apparition?: number;
  echelle?: number;
};
export const Autobus: React.FC<PropsAutobus> = ({ position = [0, 0, 0], lacet = 0, f = 0, apparition = 1, echelle = 1 }) => {
  const a = clamp(apparition);
  if (a <= 0.001) return null;
  const t = cles(a, [[0, 0], [0.45, 1.1], [0.7, 0.97], [1, 1]]);
  const sy = cles(a, [[0, 1.25], [0.45, 1.12], [0.62, 0.9], [0.82, 1.04], [1, 1]]) * (1 + (f ? 0.006 * Math.sin(f * 0.8) : 0));
  const sx = 1 / Math.sqrt(sy);
  return (
    <Joint at={position} rot={[0, lacet, f ? 0.25 * Math.sin(f * 0.21) : 0]} scale={[echelle * t * sx, echelle * t * sy, echelle * t * sx]}>
      <Boites lot={lotBus()} />
    </Joint>
  );
};
