import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { cubeUnite, mat, matPure } from '../../wombat/objets/outils';
import { matBois } from '../../mccurdy/objets/ouest/bois';
import { boites, clamp01, entre, lerp, lisse, matPeau, ton } from './rue/commun';
import type { Boite } from './rue/commun';

// MAISON EN BOIS DE DEUX ÉTAGES qu'on déménage sur des rondins (S06). Repère : origine au sol sous le centre de la
// maison à `avance` 0 ; emprise 8 (X, −4…4) × 6 (Z, −3…3) ; plancher à y = 0,6 sur un châssis de poutres posé sur 4
// rondins de 0,4 couchés selon Z. La maison avance de `avance` vers +X. Les rondins roulent sans glisser NI sous la
// maison NI sur la boue : leur centre avance de avance / 2 et ils tournent de avance / 0,4 (radians) ; le rondin
// arrière sort par l'arrière à `avance` ≈ 1,3 (MAISON.sortieRondin) et reste couché dans la boue jusqu'à ce que deux
// porteurs le ramènent devant (`porte` 0…1). Grande fenêtre sud (+Z) : la famille dîne dans la pièce éclairée.

export const MAISON = {
  longueur: 8,
  profondeur: 6,
  plancher: 0.6,
  rRondin: 0.2,
  longueurRondin: 6.8,
  /** x (repère maison, avance 0) des 4 rondins au départ, de l'avant vers l'arrière */
  rondins0: [3.6, 1.2, -1.2, -3.6],
  /** avance à laquelle le rondin arrière quitte l'emprise (x relatif −4,25) */
  sortieRondin: 1.3,
  etage: 2.8,
  /** grande fenêtre du rez (façade sud z = 3) */
  fenetre: { x0: -1.6, x1: 1.6, y0: 1.25, y1: 2.95 },
  /** dessus de l'assise des chaises, dessus de la table */
  assiseY: 1.06,
  tableY: 1.35,
};

const PLACES = {
  /** pied de la chaise (sur le plancher), assis face à la fenêtre (+Z) ; repère de la maison à avance 0 */
  pere: { at: [-0.95, MAISON.plancher, -0.5] as V3, yaw: 0 },
  enfant: { at: [0, MAISON.plancher, -0.5] as V3, yaw: 0 },
  mere: { at: [0.95, MAISON.plancher, -0.5] as V3, yaw: 0 },
};
/** point d'attache de la corde à l'avant (+X) du châssis */
const ATTELAGE: V3 = [4.38, 0.5, 0];
/** la Mule conseillée : pivot à 3,1 devant l'attelage, regard vers +X */
const MULE_REL: V3 = [7.5, 0, 0];

const rel = (avance: number, k: number) => MAISON.rondins0[k] - avance / 2;
/** position (repère du parent), rotation de roulement autour de son axe, quarts de tour autour de Y (0 = axe Z, 1 = axe X) */
export type EtatRondin = { at: V3; rot: number; quart: number; porte: boolean };

const Z_PORT = MAISON.profondeur / 2 + 0.55;
/** le rondin est porté à bout de bras, sous l'appui de la grande fenêtre (on voit la famille par-dessus) */
const EPAULE = 0.95;
/** Les 4 rondins pour `avance` et `porte` : repère du parent de la maison (`at` = position de la maison à avance 0). */
export function rondinsMaison(avance: number, porte = 0, at: V3 = [0, 0, 0]): EtatRondin[] {
  const r = MAISON.rRondin;
  const roule = (a: number) => -a / (2 * r);
  const out: EtatRondin[] = [];
  for (let k = 0; k < 4; k++) {
    if (k < 3 || avance <= MAISON.sortieRondin) {
      out.push({ at: [at[0] + avance + rel(avance, k), at[1] + r, at[2]], rot: roule(avance), quart: 0, porte: false });
      continue;
    }
    // rondin arrière sorti : couché dans la boue là où il a quitté la maison ; puis porté (porte 0…1) :
    // tiré vers le sud le long de son axe, levé à l'épaule en tournant d'un quart, porté le long de la façade sud,
    // reposé devant en finissant son demi-tour, poussé sous l'avant
    const x0 = at[0] + MAISON.sortieRondin + rel(MAISON.sortieRondin, 3);
    const xD = at[0] + avance + 4.45;
    const p = clamp01(porte);
    const g1 = lisse(p / 0.12), lv = lisse((p - 0.12) / 0.14), tr = lisse((p - 0.26) / 0.5), ps = lisse((p - 0.76) / 0.12), g2 = lisse((p - 0.88) / 0.12);
    const x = lerp(x0, xD, tr);
    const y = lerp(lerp(r, EPAULE, lv), r, ps) + (tr > 0 && tr < 1 ? 0.04 * Math.abs(Math.sin(tr * Math.PI * 7)) : 0);
    const z = at[2] + Z_PORT * (g1 - g2);
    out.push({ at: [x, at[1] + y, z], rot: roule(MAISON.sortieRondin), quart: lv + ps, porte: p > 0 && p < 1 });
  }
  return out;
}

export type Porteur = { at: V3; yaw: number; marche: number; epaule: V3 };
/** Les deux porteurs du rondin arrière (pieds au sol, regard +X, à 2,4 de part et d'autre du milieu, rondin à leur gauche tenu à 0,95) ; null hors portage. */
export function porteursMaison(avance: number, porte: number, at: V3 = [0, 0, 0]): [Porteur, Porteur] | null {
  if (avance <= MAISON.sortieRondin || porte <= 0 || porte >= 1) return null;
  const R = rondinsMaison(avance, porte, at)[3];
  const phi = (R.quart * Math.PI) / 2;
  const ax = [Math.sin(phi), Math.cos(phi)], perp = [-Math.cos(phi) * 0.38, Math.sin(phi) * 0.38];
  const x0 = rondinsMaison(avance, 0.26, at)[3].at[0];
  return [-2.4, 2.4].map((d) => ({
    at: [R.at[0] + d * ax[0] + perp[0], at[1], R.at[2] + d * ax[1] + perp[1]] as V3,
    yaw: 90,
    marche: Math.max(0, R.at[0] - x0),
    epaule: [R.at[0] + d * ax[0], R.at[1], R.at[2] + d * ax[1]] as V3,
  })) as [Porteur, Porteur];
}

/** Repères de la maison pour `avance` (repère du parent, `at` = position de la maison à avance 0). */
export function reperesMaison(avance = 0, porte = 0, at: V3 = [0, 0, 0]) {
  const w = (p: V3): V3 => [at[0] + avance + p[0], at[1] + p[1], at[2] + p[2]];
  return {
    places: { pere: { at: w(PLACES.pere.at), yaw: 0 }, mere: { at: w(PLACES.mere.at), yaw: 0 }, enfant: { at: w(PLACES.enfant.at), yaw: 0 } },
    assiseY: at[1] + MAISON.assiseY,
    tableY: at[1] + MAISON.tableY,
    /** centre de la grande fenêtre (cible de caméra) */
    fenetre: w([0, (MAISON.fenetre.y0 + MAISON.fenetre.y1) / 2, MAISON.profondeur / 2]),
    attelage: w(ATTELAGE),
    mule: { at: w(MULE_REL), yaw: 90 },
    rondins: rondinsMaison(avance, porte, at),
    porteurs: porteursMaison(avance, porte, at),
  };
}
export const REPERES_MAISON = { ...MAISON, places: PLACES, attelage: ATTELAGE, mule: { at: MULE_REL, yaw: 90 }, reperes: reperesMaison };

// —————————————————————————————— géométrie (une fois) ——————————————————————————————
const JAUNE = ['#d8c48a', '#d2bc80', '#dcc892', '#ccb67a', '#d6c088'];
const BLANC = '#ece4d2';
type Geo = { bois: THREE.BufferGeometry; uni: THREE.BufferGeometry; interieur: THREE.BufferGeometry };
let geo: Geo | null = null;
function construire(): Geo {
  if (geo) return geo;
  const bois: Boite[] = [], uni: Boite[] = [], inter: Boite[] = [];
  const P = MAISON.plancher, E = MAISON.etage, H = P + 2 * E, X = 4, Z = 3;
  const Fw = MAISON.fenetre;
  // ouvertures : sud (grande fenêtre, porte, 3 fenêtres à l'étage), nord (2), est / ouest (1 par étage)
  type O = { a: number; b: number; ya: number; yb: number };
  const sud: O[] = [{ a: Fw.x0, b: Fw.x1, ya: Fw.y0, yb: Fw.y1 }, { a: 2.45, b: 3.35, ya: P, yb: P + 2.15 }, ...[-2.6, 0, 2.6].map((x) => ({ a: x - 0.42, b: x + 0.42, ya: P + E + 0.7, yb: P + E + 1.95 }))];
  const nord: O[] = [-2, 2].map((x) => ({ a: x - 0.42, b: x + 0.42, ya: P + E + 0.7, yb: P + E + 1.95 }));
  const flanc: O[] = [{ a: -0.45, b: 0.45, ya: P + 0.9, yb: P + 2.1 }, { a: -0.45, b: 0.45, ya: P + E + 0.7, yb: P + E + 1.95 }];
  // planches à clin : bandes de 0,22 avec un jour sombre de 0,03 ; par face, découpées autour des ouvertures
  const clin = (face: 'S' | 'N' | 'E' | 'O', ouv: O[]) => {
    const L = face === 'S' || face === 'N' ? X : Z;
    let k = 0;
    for (let y = P; y < H - 0.01; y += 0.25, k++) {
      const y1 = Math.min(H, y + 0.22);
      const trous = ouv.filter((o) => o.ya < y + 0.125 && o.yb > y + 0.125).sort((p, q) => p.a - q.a);
      let s = -L;
      const seg = (a: number, b: number) => {
        if (b - a < 0.01) return;
        const c = ton(JAUNE[Math.floor(hash2(k, a * 10, 501) * JAUNE.length)], 0.97 + 0.06 * hash2(k, b * 10, 502));
        if (face === 'S') bois.push({ a: [a, y, Z], b: [b, y1, Z + 0.05], c });
        if (face === 'N') bois.push({ a: [a, y, -Z - 0.05], b: [b, y1, -Z], c });
        if (face === 'E') bois.push({ a: [X, y, a], b: [X + 0.05, y1, b], c });
        if (face === 'O') bois.push({ a: [-X - 0.05, y, a], b: [-X, y1, b], c });
      };
      for (const o of trous) {
        seg(s, o.a);
        s = Math.max(s, o.b);
      }
      seg(s, L);
    }
  };
  clin('S', sud);
  clin('N', nord);
  clin('E', flanc);
  clin('O', flanc);
  // âme sombre derrière les planches (on la voit dans les jours) — percée aux ouvertures du sud
  const ame = '#4a3a2a';
  const ys = [P, Fw.y0, Fw.y1, P + E + 0.7, P + E + 1.95, H];
  for (let i = 0; i < ys.length - 1; i++) {
    const ym = (ys[i] + ys[i + 1]) / 2;
    const tr = sud.filter((o) => o.ya < ym && o.yb > ym).sort((p, q) => p.a - q.a);
    let s = -X;
    for (const o of tr) {
      if (o.a > s) uni.push({ a: [s, ys[i], Z - 0.1], b: [o.a, ys[i + 1], Z - 0.02], c: ame });
      s = o.b;
    }
    uni.push({ a: [s, ys[i], Z - 0.1], b: [X, ys[i + 1], Z - 0.02], c: ame });
  }
  uni.push({ a: [-X + 0.02, P, -Z + 0.02], b: [X - 0.02, H, -Z + 0.1], c: ame });
  for (const s of [-1, 1]) uni.push({ a: [s > 0 ? X - 0.1 : -X + 0.02, P, -Z + 0.1], b: [s > 0 ? X - 0.02 : -X + 0.1, H, Z - 0.1], c: ame });
  // planches d'angle, bandeau d'étage, encadrements blancs, appuis
  for (const [x, z] of [[-X, Z], [X, Z], [-X, -Z], [X, -Z]]) uni.push({ a: [x - 0.09, P, z - 0.09], b: [x + 0.09, H + 0.05, z + 0.09], c: BLANC });
  uni.push({ a: [-X - 0.08, P + E - 0.08, Z], b: [X + 0.08, P + E + 0.1, Z + 0.09], c: BLANC });
  uni.push({ a: [-X - 0.08, H - 0.06, Z], b: [X + 0.08, H + 0.12, Z + 0.14], c: BLANC });
  for (const o of sud) {
    uni.push({ a: [o.a - 0.09, o.ya, Z], b: [o.a, o.yb, Z + 0.08], c: BLANC }, { a: [o.b, o.ya, Z], b: [o.b + 0.09, o.yb, Z + 0.08], c: BLANC });
    uni.push({ a: [o.a - 0.12, o.yb, Z], b: [o.b + 0.12, o.yb + 0.12, Z + 0.1], c: BLANC });
    if (o.ya > P + 0.1) uni.push({ a: [o.a - 0.12, o.ya - 0.08, Z], b: [o.b + 0.12, o.ya, Z + 0.16], c: BLANC });
  }
  // volets verts ouverts aux fenêtres de l'étage, porte verte
  for (const o of sud.slice(2)) for (const s of [-1, 1]) bois.push({ a: [s < 0 ? o.a - 0.52 : o.b + 0.1, o.ya, Z + 0.06], b: [s < 0 ? o.a - 0.1 : o.b + 0.52, o.yb, Z + 0.1], c: '#4a6a44' });
  bois.push({ a: [2.45, P, Z - 0.06], b: [3.35, P + 2.15, Z - 0.01], c: '#3e5a3a' });
  // toit à deux pans (faîte le long de X), débord, cheminée
  for (let k = 0; k < 9; k++) {
    const y = H + k * 0.26, z = (Z + 0.45) * (1 - k / 9.3);
    for (const s of [-1, 1]) uni.push({ a: [-X - 0.35, y, s > 0 ? z - 0.75 : -z], b: [X + 0.35, y + 0.26, s > 0 ? z : -z + 0.75], c: k % 2 ? '#5a4a42' : '#64544a' });
    // pignons en gradins (planches)
    if (z - 0.4 > -z + 0.45) for (const xx of [-X - 0.04, X - 0.01]) bois.push({ a: [xx, y, -z + 0.4], b: [xx + 0.05, y + 0.26, z - 0.4], c: JAUNE[k % 5] });
  }
  uni.push({ a: [-X - 0.35, H + 9 * 0.26, -0.3], b: [X + 0.35, H + 9 * 0.26 + 0.16, 0.3], c: '#4a3c36' });
  uni.push({ a: [1.6, H + 0.6, -1.6], b: [2.3, H + 3.4, -0.9], c: '#8a4a36' }, { a: [1.52, H + 3.4, -1.68], b: [2.38, H + 3.55, -0.82], c: '#3e3632' });
  // châssis : deux longrines sur les rondins, traverses, plancher qui déborde un peu ; anneau d'attelage
  for (const s of [-1, 1]) uni.push({ a: [-X - 0.3, 0.4, s * 2.55 - 0.16], b: [X + 0.3, 0.6, s * 2.55 + 0.16], c: '#5a4632' });
  for (const x of [-3.6, -1.2, 1.2, 3.6]) uni.push({ a: [x - 0.12, 0.42, -2.75], b: [x + 0.12, 0.58, 2.75], c: '#4e3c2a' });
  uni.push({ a: [-X - 0.05, 0.56, -Z - 0.05], b: [X + 0.05, 0.62, Z + 0.05], c: '#6a5440' });
  uni.push({ a: [X + 0.3, 0.42, -0.2], b: [X + 0.42, 0.58, 0.2], c: '#3a3028' });
  // marchepied devant la porte
  uni.push({ a: [2.35, 0.3, Z + 0.05], b: [3.45, 0.38, Z + 0.5], c: '#6a5440' });
  // ——— intérieur du rez : papier peint chaud, plancher, buffet, cadre, horloge, table et trois chaises ———
  const I = { x0: -X + 0.1, x1: X - 0.1, z0: -Z + 0.1, z1: Z - 0.1, y0: P + 0.02, y1: P + E };
  for (let x = I.x0; x < I.x1 - 0.01; x += 0.3) inter.push({ a: [x, I.y0, I.z0], b: [Math.min(I.x1, x + 0.3), I.y1, I.z0 + 0.05], c: Math.round((x - I.x0) / 0.3) % 2 ? '#b8724a' : '#a8663e' });
  for (const s of [-1, 1]) inter.push({ a: [s < 0 ? I.x0 : I.x1 - 0.05, I.y0, I.z0], b: [s < 0 ? I.x0 + 0.05 : I.x1, I.y1, I.z1], c: '#a8663e' });
  inter.push({ a: [I.x0, I.y0 - 0.02, I.z0], b: [I.x1, I.y0, I.z1], c: '#7a5634' });
  inter.push({ a: [I.x0, I.y1 - 0.05, I.z0], b: [I.x1, I.y1, I.z1], c: '#6a5038' });
  inter.push({ a: [I.x0, I.y0, I.z0 + 0.05], b: [I.x1, I.y0 + 0.9, I.z0 + 0.08], c: '#6a4a30' }); // lambris
  inter.push({ a: [-2.9, I.y0, I.z0 + 0.05], b: [-1.6, I.y0 + 1.9, I.z0 + 0.55], c: '#5a3a24' }); // buffet
  for (const y of [1.0, 1.5]) inter.push({ a: [-2.85, I.y0 + y, I.z0 + 0.5], b: [-1.65, I.y0 + y + 0.04, I.z0 + 0.6], c: '#4a2e1c' });
  for (let i = 0; i < 4; i++) inter.push({ a: [-2.75 + i * 0.28, I.y0 + 1.54, I.z0 + 0.52], b: [-2.55 + i * 0.28, I.y0 + 1.76, I.z0 + 0.56], c: i % 2 ? '#e8e0d0' : '#4a6a9a' });
  inter.push({ a: [0.4, I.y0 + 1.25, I.z0 + 0.05], b: [1.4, I.y0 + 1.95, I.z0 + 0.09], c: '#c8a050' }, { a: [0.48, I.y0 + 1.33, I.z0 + 0.09], b: [1.32, I.y0 + 1.87, I.z0 + 0.1], c: '#6a8a6a' });
  inter.push({ a: [2.2, I.y0, I.z0 + 0.05], b: [2.7, I.y0 + 2.1, I.z0 + 0.45], c: '#4e3020' }, { a: [2.3, I.y0 + 1.55, I.z0 + 0.45], b: [2.6, I.y0 + 1.85, I.z0 + 0.47], c: '#efe6cc' });
  // table (nappe blanche à bord rouge) et vaisselle
  const ty = MAISON.tableY;
  inter.push({ a: [-1.5, ty - 0.05, -0.05], b: [1.5, ty, 0.85], c: '#efe8da' });
  inter.push({ a: [-1.52, ty - 0.22, -0.07], b: [1.52, ty - 0.05, 0.87], c: '#b8382e' });
  for (const [x, z] of [[-1.4, 0.0], [1.4, 0.0], [-1.4, 0.75], [1.4, 0.75]]) inter.push({ a: [x - 0.05, I.y0, z - 0.05], b: [x + 0.05, ty - 0.22, z + 0.05], c: '#4a3020' });
  for (const p of [PLACES.pere, PLACES.enfant, PLACES.mere]) {
    inter.push({ a: [p.at[0] - 0.13, ty, 0.12], b: [p.at[0] + 0.13, ty + 0.02, 0.38], c: '#f4f0e6' });
    inter.push({ a: [p.at[0] - 0.05, ty + 0.02, 0.18], b: [p.at[0] + 0.05, ty + 0.05, 0.3], c: p === PLACES.enfant ? '#d8a040' : '#8a5a34' });
    const yA = MAISON.assiseY;
    inter.push({ a: [p.at[0] - 0.22, yA - 0.06, p.at[2] - 0.22], b: [p.at[0] + 0.22, yA, p.at[2] + 0.22], c: '#6a4428' });
    inter.push({ a: [p.at[0] - 0.22, yA, p.at[2] - 0.26], b: [p.at[0] + 0.22, yA + 0.62, p.at[2] - 0.2], c: '#5a3820' });
    for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) inter.push({ a: [p.at[0] + dx - 0.03, I.y0, p.at[2] + dz - 0.03], b: [p.at[0] + dx + 0.03, yA - 0.06, p.at[2] + dz + 0.03], c: '#4a2e1c' });
  }
  inter.push({ a: [-0.2, ty, 0.42], b: [0.2, ty + 0.18, 0.62], c: '#5a5a5a' }, { a: [0.5, ty, 0.5], b: [0.8, ty + 0.1, 0.7], c: '#c89050' });
  geo = { bois: boites(bois), uni: boites(uni), interieur: boites(inter) };
  return geo;
}

const C = cubeUnite();
const Rondin: React.FC<{ e: EtatRondin }> = ({ e }) => {
  const g = useMemo(() => new THREE.CylinderGeometry(MAISON.rRondin, MAISON.rRondin, MAISON.longueurRondin, 10), []);
  const ecorce = mat('#6a5038', { rugosite: 0.95 }), coeur = mat('#c8a878', { rugosite: 0.8 }), raie = mat('#3e2e20', { rugosite: 0.95 });
  const L = MAISON.longueurRondin;
  return (
    <group position={e.at} rotation={[0, (e.quart * Math.PI) / 2, 0]}>
      <group rotation={[0, 0, e.rot]}>
        <mesh geometry={g} material={ecorce} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow />
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={C} material={coeur} position={[0, 0, s * (L / 2 + 0.005)]} scale={[0.3, 0.3, 0.02]} />
        ))}
        {/* deux raies d'écorce sombre et une croix aux bouts : on voit le rondin tourner */}
        <mesh geometry={C} material={raie} position={[0, MAISON.rRondin - 0.01, 0]} scale={[0.08, 0.04, L * 0.98]} />
        <mesh geometry={C} material={raie} position={[0, -MAISON.rRondin + 0.01, 0]} scale={[0.08, 0.04, L * 0.98]} />
        {[-1, 1].map((s) => (
          <mesh key={'x' + s} geometry={C} material={raie} position={[0, 0, s * (L / 2 + 0.012)]} scale={[0.04, 0.26, 0.01]} />
        ))}
      </group>
    </group>
  );
};

export type PropsMaison = {
  /** position de la maison à avance 0 (repère du parent) */
  at?: V3;
  /** distance parcourue vers +X (m) */
  avance?: number;
  /** portage du rondin arrière une fois sorti : 0 = couché dans la boue, 0…1 = porté le long de la façade sud, 1 = reposé devant */
  porte?: number;
  /** lampe de l'intérieur 0…1 (défaut 1) */
  lampe?: number;
  /** image : flamme qui vacille, petit tangage de la maison quand elle roule */
  f?: number;
  /** corde d'attelage jusqu'à la Mule posée à `reperesMaison().mule` (défaut true) */
  corde?: boolean;
};

export const MaisonBois: React.FC<PropsMaison> = ({ at = [0, 0, 0], avance = 0, porte = 0, lampe = 1, f = 0, corde = true }) => {
  const G = construire();
  const R = rondinsMaison(avance, porte, at);
  const vac = 0.92 + 0.05 * Math.sin(f * 0.8) + 0.03 * Math.sin(f * 2.1);
  // tangage : la maison bascule à peine sur ses rondins (± 0,4°)
  const tang = Math.sin(avance * 2.6) * 0.007 * Math.min(1, avance * 2);
  const l = clamp01(lampe);
  const verre = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c8d8e0', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.12, envMapIntensity: 1.2, depthWrite: false }), []);
  const mule: V3 = [at[0] + avance + MULE_REL[0], at[1], at[2]];
  const att: V3 = [at[0] + avance + ATTELAGE[0], at[1] + ATTELAGE[1], at[2]];
  const palo: V3 = [mule[0] - 1.75, at[1] + 0.75, at[2]];
  const corde1 = entre(att, palo, 0.04);
  const traits = [-1, 1].map((s) => entre([palo[0], palo[1], palo[2] + s * 0.42], [mule[0] + 0.55, at[1] + 1.12, at[2] + s * 0.42], 0.035));
  const chanvre = mat('#b8a07a', { rugosite: 0.95 });
  return (
    <group>
      <group position={[at[0] + avance, at[1], at[2]]} rotation={[0, 0, tang]}>
        <mesh geometry={G.bois} material={matPeau('bois')} castShadow receiveShadow />
        <mesh geometry={G.uni} material={matPeau('uni')} castShadow receiveShadow />
        <mesh geometry={G.interieur} material={matPeau('uni')} receiveShadow />
        {/* vitres : la grande fenêtre presque invisible (reflet), petits bois blancs ; fenêtres de l'étage chaudes */}
        <mesh material={verre} position={[0, (MAISON.fenetre.y0 + MAISON.fenetre.y1) / 2, 3.0]} renderOrder={2}>
          <planeGeometry args={[MAISON.fenetre.x1 - MAISON.fenetre.x0, MAISON.fenetre.y1 - MAISON.fenetre.y0]} />
        </mesh>
        <mesh geometry={C} material={mat('#ece4d2')} position={[0, (MAISON.fenetre.y0 + MAISON.fenetre.y1) / 2, 3.02]} scale={[0.06, MAISON.fenetre.y1 - MAISON.fenetre.y0, 0.05]} />
        <mesh geometry={C} material={mat('#ece4d2')} position={[0, MAISON.fenetre.y0 + 1.15, 3.02]} scale={[MAISON.fenetre.x1 - MAISON.fenetre.x0, 0.05, 0.05]} />
        {[-2.6, 0, 2.6].map((x) => (
          <group key={x}>
            <mesh geometry={C} material={mat('#34404c', { rugosite: 0.12, metal: 0.55, env: 1.1 })} position={[x, MAISON.plancher + MAISON.etage + 1.32, 2.96]} scale={[0.84, 1.25, 0.02]} />
            {[-1, 1].map((s) => (
              <mesh key={s} geometry={C} material={mat('#e8e0cc', { rugosite: 0.9 })} position={[x + s * 0.3, MAISON.plancher + MAISON.etage + 1.4, 2.98]} scale={[0.22, 1.05, 0.02]} />
            ))}
          </group>
        ))}
        {/* rideaux repoussés sur les côtés de la grande fenêtre */}
        {[-1, 1].map((s) => (
          <mesh key={'r' + s} geometry={C} material={mat('#b84a3a', { rugosite: 0.9 })} position={[s * 1.42, 2.1, 2.82]} scale={[0.32, 1.75, 0.06]} />
        ))}
        {/* lampe à pétrole suspendue au-dessus de la table */}
        <mesh geometry={C} material={mat('#2a2420')} position={[0, 2.95, 0.4]} scale={[0.02, 0.5, 0.02]} />
        <mesh geometry={C} material={mat('#c8a050', { metal: 0.6, rugosite: 0.4 })} position={[0, 2.62, 0.4]} scale={[0.4, 0.08, 0.4]} />
        <mesh geometry={C} material={matPure('#ffd890', 0.4 + 1.3 * l * vac)} position={[0, 2.47, 0.4]} scale={[0.17, 0.22, 0.17]} />
        {l > 0.01 ? <pointLight position={[0, 2.35, 0.6]} color="#ffb868" intensity={9 * l * vac} distance={7} decay={1.4} /> : null}
        {l > 0.01 ? <pointLight position={[0, 1.9, 2.2]} color="#ffc88a" intensity={2.5 * l} distance={4} decay={1.6} /> : null}
      </group>
      {R.map((e, k) => (
        <Rondin key={k} e={e} />
      ))}
      {corde ? (
        <group>
          <mesh geometry={C} material={chanvre} position={corde1.position} quaternion={corde1.quaternion} scale={corde1.scale} castShadow />
          <mesh geometry={C} material={matBois('#6a5038')} position={palo} scale={[0.12, 0.1, 0.95]} castShadow />
          {traits.map((t, i) => (
            <mesh key={i} geometry={C} material={chanvre} position={t.position} quaternion={t.quaternion} scale={t.scale} castShadow />
          ))}
        </group>
      ) : null}
    </group>
  );
};
