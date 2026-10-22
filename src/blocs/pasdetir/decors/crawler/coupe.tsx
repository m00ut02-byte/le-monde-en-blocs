import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Boite, Inst, Instances, h1, lisse, mat, seg, texGrain } from './outils';
import { ChassisChenille, geoPatin, matPatin, patinsChenilles } from './engin';

// Coupe de la route (S11) : bloc-diagramme coupé au plan z = 0, x ∈ [−14, 14], z ∈ [−7, 0].
// Strates : sable et calcaire (y −4,5 → −1,7), cailloutis compacté (−1,7 → −0,5), puis la surface :
// goudron noir (−0,5 → 0) qui se fend et s'écrase sous une chenille, ou trois lits de galets ronds de rivière (−0,5 → 0,46).

export const COUPE_ROUTE = { x0: -14, x1: 14, z0: -7, yGoudron: 0, yGalets: 0.46, zChenille: -3.5 };

const matSable = () => mat('coupeSable', '#c6b285', { tex: texGrain('#c6b285', 0.08, 31, { h: 5, k: 0.9 }), rugo: 0.95 });
const matCalcaire = () => mat('coupeCalcaire', '#b0a283', { tex: texGrain('#b0a283', 0.1, 32, { h: 4, v: 7, k: 0.86 }), rugo: 0.95 });
const matCailloutis = () => mat('coupeCailloutis', '#8f8b82', { tex: texGrain('#8f8b82', 0.22, 33), rugo: 0.95 });
const matGoudron = () => mat('coupeGoudron', '#2b2a29', { tex: texGrain('#2b2a29', 0.18, 34), rugo: 0.7 });
const matGalet = () => mat('coupeGalet', '#8f8776', { rugo: 0.6 });
const matTrain = () => mat('coupeTrain', '#4c5154', { tex: texGrain('#4c5154', 0.08, 35, { h: 4 }), rugo: 0.7, metal: 0.2 });
const matPilier = () => mat('coupePilier', '#d0a134', { rugo: 0.6 });

const geoGalet = new THREE.IcosahedronGeometry(1, 1);
const geoTuile = new THREE.BoxGeometry(1, 1, 1);
const geoEclat = new THREE.BoxGeometry(1, 1, 1);

const LITS = 3;
const PAS = 0.46;

/** Galets ronds rangés en 3 lits (positions de repos, tirées une fois). */
function semisGalets() {
  const out: { x: number; y: number; z: number; s: [number, number, number]; r: [number, number, number]; c: number; lit: number; d: number }[] = [];
  const { x0, x1, z0 } = COUPE_ROUTE;
  let i = 0;
  for (let lit = 0; lit < LITS; lit++)
    for (let z = z0 + PAS / 2; z < -0.05; z += PAS * 0.92)
      for (let x = x0 + PAS / 2 + (lit % 2) * PAS * 0.5; x < x1 - 0.1; x += PAS) {
        i++;
        const jx = (h1(i, 1) - 0.5) * 0.12, jz = (h1(i, 2) - 0.5) * 0.1;
        const zz = Math.min(-0.13, z + jz);
        out.push({
          x: x + jx,
          y: -0.5 + 0.17 + lit * 0.27 + (h1(i, 3) - 0.5) * 0.04,
          z: zz,
          s: [0.23 + h1(i, 4) * 0.06, 0.14 + h1(i, 5) * 0.04, 0.2 + h1(i, 6) * 0.05],
          r: [h1(i, 7) * 0.6, h1(i, 8) * 6.3, h1(i, 9) * 0.6],
          c: 0.82 + h1(i, 10) * 0.3,
          lit,
          d: ((x - x0) / (x1 - x0)) * 0.75 + h1(i, 11) * 0.25,
        });
      }
  return out;
}

export const CoupeRoute: React.FC<{
  f: number;
  /** 0…1 : la couche de goudron noir se pose d'un bout à l'autre */
  goudron?: number;
  /** 0…1 : une chenille arrive (0 → 0,3) puis le goudron se fend et s'écrase sous elle (0,3 → 1) */
  fend?: number;
  /** 0…1 : la chenille repart et le goudron cassé est enlevé (0 → 0,2), puis 3 lits de galets tombent un par un */
  galets?: number;
  /** 0…1 : une chenille passe sur les galets de gauche à droite */
  passe?: number;
}> = ({ f, goudron = 0, fend = 0, galets = 0, passe = 0 }) => {
  const { x0, x1, z0, zChenille } = COUPE_ROUTE;
  const sGalets = useMemo(semisGalets, []);
  const arrivee = lisse(seg(fend, 0, 0.3));
  const ecrase = lisse(seg(fend, 0.3, 0.75));
  const enleve = seg(galets, 0, 0.2);

  // —— chenille : position x et hauteur ——
  let cx = 999, cy = 0, visible = false, av = 0;
  if (passe > 0) {
    visible = true;
    cx = -24 + 48 * passe;
    cy = COUPE_ROUTE.yGalets - 0.06 * Math.max(0, 1 - Math.abs(cx) / 10);
    av = cx;
  } else if (galets > 0 && enleve < 1) {
    visible = true;
    cx = 26 * lisse(enleve);
    cy = -0.3 * ecrase * (1 - enleve);
    av = cx;
  } else if (fend > 0 && galets === 0) {
    visible = true;
    cx = -24 + 24 * arrivee;
    cy = -0.32 * ecrase;
    av = cx;
  }
  const secoue = ecrase > 0 && ecrase < 1 ? 0.03 * Math.sin(f * 2.7) : 0;

  // —— tuiles de goudron 1 × 1 ——
  const tuiles: Inst[] = [];
  if (goudron > 0 && enleve < 1) {
    let i = 0;
    for (let x = x0; x < x1; x++)
      for (let z = z0; z < 0; z++) {
        i++;
        const xm = x + 0.5, zm = z + 0.5;
        const pose = lisse(seg(goudron, ((xm - x0) / (x1 - x0)) * 0.6, ((xm - x0) / (x1 - x0)) * 0.6 + 0.4));
        if (pose <= 0) continue;
        const h = 0.5 * pose;
        // fissures : les tuiles se séparent un peu partout, beaucoup sous la chenille
        const sous = Math.max(0, 1 - Math.abs(xm - cx) / 6.2) * (Math.abs(zm - zChenille) < 2.2 ? 1 : 0.35);
        const fente = ecrase * (0.06 + 0.06 * h1(i, 21) + 0.16 * sous);
        const enfonce = -0.42 * ecrase * sous * (0.7 + 0.3 * h1(i, 22));
        const bourrelet = ecrase * 0.08 * Math.max(0, 1 - Math.abs(Math.abs(xm - cx) - 6.6) / 1.5);
        const incl: [number, number, number] = [(h1(i, 23) - 0.5) * 0.3 * ecrase * sous, 0, (h1(i, 24) - 0.5) * 0.3 * ecrase * sous];
        // enlèvement : chaque tuile monte et file à droite, les unes après les autres
        const e = lisse(seg(enleve, h1(i, 25) * 0.5, h1(i, 25) * 0.5 + 0.5));
        if (e >= 1) continue;
        const front = z === -1; // la rangée de devant garde sa face coupée exactement sur z = 0
        tuiles.push({
          p: [xm + e * 6, -0.5 + h / 2 + enfonce + bourrelet + e * 5, front ? -0.5 - fente / 2 : zm],
          r: [incl[0] + e * 1.5, e * 0.8, incl[2]],
          s: [(1 - fente) * (1 - e), h * (1 - e * 0.5), (front ? 1 - fente : 1 - fente) * (1 - e)],
          c: 0.85 + h1(i, 26) * 0.3,
        });
      }
  }

  // —— éclats de goudron qui sautent quand ça casse ——
  const eclats: Inst[] = [];
  if (fend > 0.3 && galets === 0) {
    const t = seg(fend, 0.32, 0.8);
    for (let k = 0; k < 40; k++) {
      const tk = t - h1(k, 31) * 0.4;
      if (tk <= 0 || tk >= 0.6) continue;
      const u = tk / 0.6;
      const vx = (h1(k, 32) - 0.5) * 9, vy = 2.5 + h1(k, 33) * 3;
      const side = h1(k, 34) > 0.5 ? 1 : -1;
      eclats.push({
        p: [cx + side * (5.8 + u * Math.abs(vx)), Math.max(-0.1, 0.1 + vy * u - 9 * u * u), -0.4 - h1(k, 35) * 6],
        r: [u * 8, u * 5, 0],
        s: [0.18, 0.12, 0.16],
        c: 0.9,
      });
    }
  }

  // —— galets : 3 lits qui tombent l'un après l'autre ——
  const galetsInst: Inst[] = [];
  if (galets > 0.2 || passe > 0) {
    for (const g of sGalets) {
      const debut = 0.22 + g.lit * 0.24 + g.d * 0.14;
      const t = passe > 0 ? 1 : seg(galets, debut, debut + 0.16);
      if (t <= 0) continue;
      const chute = 1 - t;
      const rebond = t < 1 ? Math.abs(Math.sin(t * Math.PI * 2)) * 0.08 * (1 - t) : 0;
      const sous = passe > 0 ? Math.max(0, 1 - Math.abs(g.x - cx) / 6) * (Math.abs(g.z - zChenille) < 1.6 ? 1 : 0.2) : 0;
      galetsInst.push({ p: [g.x, g.y + chute * chute * 3.5 + rebond - 0.05 * sous * (g.lit + 1) / 3, g.z], r: g.r, s: g.s, c: g.c });
    }
  }

  return (
    <group>
      {/* strates (face avant = la coupe, sur z = 0) */}
      <Boite min={[x0, -4.5, z0]} max={[x1, -3.0, 0]} m={matCalcaire()} t={1} />
      <Boite min={[x0, -3.0, z0]} max={[x1, -1.7, 0]} m={matSable()} t={1} />
      <Boite min={[x0, -1.7, z0]} max={[x1, -0.5, 0]} m={matCailloutis()} t={0.6} />
      {/* fond des lits de galets, un peu sous les galets (bouche les trous entre eux) */}
      {galets > 0.2 || passe > 0 ? (
        <Boite min={[x0 + 0.02, -0.48, z0 + 0.02]} max={[x1 - 0.02, -0.499 + 0.45 * (passe > 0 ? 1 : lisse(seg(galets, 0.22, 1))) + 0.001, -0.16]} m={mat('coupeGaletFond', '#6f6a60', { rugo: 0.95 })} t={1} ombre={false} />
      ) : null}
      <Instances geo={geoTuile} m={matGoudron()} items={tuiles} max={28 * 7} />
      <Instances geo={geoEclat} m={matGoudron()} items={eclats} max={40} ombre={false} />
      <Instances geo={geoGalet} m={matGalet()} items={galetsInst} max={sGalets.length} />
      {visible ? (
        <group position={[cx, cy + secoue, zChenille]} rotation={[0, Math.PI / 2, 0]}>
          <Instances geo={geoPatin()} m={matPatin()} items={patinsChenilles([[0, 0]], av)} max={46} />
          <ChassisChenille x={0} z={0} avance={av} />
          {/* bout de train et pilier du crawler au-dessus : le poids qui appuie */}
          <Boite min={[-1.6, 3.08, -5.2]} max={[1.6, 3.7, 5.2]} m={matTrain()} t={1} />
          <Boite min={[-1.2, 3.6, -1.5]} max={[1.2, 12, 1.5]} m={matPilier()} t={1} />
          <Boite min={[-1.7, 9, -7]} max={[1.7, 14, 7]} m={matTrain()} t={1} />
        </group>
      ) : null}
    </group>
  );
};
