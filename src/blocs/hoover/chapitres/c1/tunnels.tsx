import React from 'react';
import { E, kf, noise } from '../../../../anim/motion';
import type { V3 } from '../../../kit/camera';
import { REPERES_CANYON as RC } from '../../decors/index';
import { EAU, ECHELLE_Z_S03 as KZ, ENGINS, RESSORT, creuse, ecorche } from './cameras';

// S03 : la maquette en écorché des 4 tunnels de dérivation (dessinée PAR-DESSUS la roche, sans test de profondeur,
// comme une vue aux rayons X). Chaque tunnel : bouche d'amont (cotes de REPERES_CANYON.bouches) → sort de la falaise
// en biais → file parallèle au fleuve dans la roche → revient à la bouche d'aval (REPERES_CANYON.sorties).
// L'eau (ruban bleu lumineux + tirets qui avancent) quitte le lit en amont, parcourt les tubes et retombe dans le lit
// en aval. Fonction pure de f (image GLOBALE). Aucune géométrie reconstruite : des boîtes posées par segment.

type P2 = [number, number]; // (x, z)
const Y_TUBE = 12;
const Y_EAU = 6;

/** les 4 tunnels : côté (−1 ouest, +1 est), bouche, sortie, écart dans la roche (intérieur 82 m, extérieur 104 m) */
const TUNNELS = [0, 1, 2, 3].map((i) => {
  const b = RC.bouches[i], s = RC.sorties[i];
  const cote = b.x < 0 ? -1 : 1;
  const exterieur = i === 0 || i === 2; // la bouche la plus en amont ressort la plus en aval : tubes emboîtés
  const xo = cote * (exterieur ? 104 : 82);
  const roche: P2[] = [[b.x, b.z], [xo, b.z + 26], [xo, s.z - 26], [s.x, s.z]];
  const amont: P2[] = [[cote * (exterieur ? 22 : 9), -300], [cote * (exterieur ? 26 : 14), b.z - 70], [b.x - cote * 4, b.z]];
  const aval: P2[] = [[s.x - cote * 4, s.z], [cote * (exterieur ? 20 : 10), s.z + 55], [cote * (exterieur ? 16 : 8), s.z + 150]];
  return { cote, roche, amont, aval, i };
});

const longueur = (p: P2[]) => p.slice(1).reduce((l, q, k) => l + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0);
/** point à l'abscisse curviligne d (m) */
const pointA = (p: P2[], d: number): P2 => {
  let r = d;
  for (let k = 1; k < p.length; k++) {
    const l = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
    if (r <= l || k === p.length - 1) {
      const t = Math.max(0, Math.min(1, r / l));
      return [p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t];
    }
    r -= l;
  }
  return p[p.length - 1];
};
/** direction (unitaire) à l'abscisse d */
const dirA = (p: P2[], d: number): P2 => {
  const a = pointA(p, Math.max(0, d - 1)), b = pointA(p, d + 1);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

type Mat = { couleur: string; opacite: number; ordre: number; brut?: boolean };
/** un ruban de boîtes le long de la polyligne, de d0 à d1 (m) */
const Ruban: React.FC<{ p: P2[]; d0: number; d1: number; y: number; larg: number; haut: number; mat: Mat }> = ({ p, d0, d1, y, larg, haut, mat }) => {
  if (d1 - d0 < 0.5 || mat.opacite <= 0.01) return null;
  const morceaux: React.ReactNode[] = [];
  let acc = 0;
  for (let k = 1; k < p.length; k++) {
    const l = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
    const a = Math.max(d0, acc), b = Math.min(d1, acc + l);
    if (b > a) {
      const t0 = (a - acc) / l, t1 = (b - acc) / l;
      const x0 = p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t0, z0 = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t0;
      const x1 = p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t1, z1 = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t1;
      // on prolonge d'une demi-largeur pour que les coudes se recouvrent
      const ext = k > 1 && a === acc ? larg / 2 : 0;
      const len = Math.hypot(x1 - x0, z1 - z0) + ext;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const ux = Math.sin(yaw), uz = Math.cos(yaw);
      morceaux.push(
        <mesh key={k} position={[(x0 + x1) / 2 - (ux * ext) / 2, y, (z0 + z1) / 2 - (uz * ext) / 2]} rotation={[0, yaw, 0]} renderOrder={mat.ordre}>
          <boxGeometry args={[larg, haut, len]} />
          <meshBasicMaterial color={mat.couleur} transparent opacity={mat.opacite} depthTest={false} depthWrite={false} toneMapped={!mat.brut} />
        </mesh>,
      );
    }
    acc += l;
  }
  return <>{morceaux}</>;
};

const Cube: React.FC<{ at: V3; s: number; couleur: string; opacite?: number; ordre?: number; yaw?: number; long?: number }> = ({ at, s, couleur, opacite = 1, ordre = 8, yaw = 0, long }) => (
  <mesh position={at} rotation={[0, yaw, 0]} renderOrder={ordre}>
    <boxGeometry args={[s, s * 0.6, long ?? s]} />
    <meshBasicMaterial color={couleur} transparent opacity={opacite} depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>
);

// couleurs de la maquette
const ROCHE_COUPE = '#1c120c';
const BORD_COUPE = '#f2dcb4';
const BETON = '#e4dccf';
const VIDE = '#3a251a';
const EAU_C = '#4fa8c8';
const EAU_CLAIR = '#dff8ff';
const FORET = '#ffd27a';

/** fenêtre d'écorché : la roche ouverte de chaque côté, bordée d'un trait clair (la coupe de la maquette) */
const Fenetre: React.FC<{ cote: number; o: number }> = ({ cote, o }) => {
  const x0 = cote * 62, x1 = cote * 122, z0 = -200, z1 = 372;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lx = Math.abs(x1 - x0), lz = z1 - z0;
  const bord = (at: V3, sx: number, sz: number, k: string) => (
    <mesh key={k} position={at} renderOrder={1}>
      <boxGeometry args={[sx, 1, sz]} />
      <meshBasicMaterial color={BORD_COUPE} transparent opacity={0.85 * o} depthTest={false} depthWrite={false} />
    </mesh>
  );
  return (
    <group>
      <mesh position={[cx, Y_TUBE, cz]} renderOrder={0}>
        <boxGeometry args={[lx, 1, lz]} />
        <meshBasicMaterial color={ROCHE_COUPE} transparent opacity={0.78 * o} depthTest={false} depthWrite={false} />
      </mesh>
      {bord([x1, Y_TUBE, cz], 3, lz, 'a')}
      {bord([cx, Y_TUBE, z0], lx, 3, 'b')}
      {bord([cx, Y_TUBE, z1], lx, 3, 'c')}
    </group>
  );
};

/** front d'eau (m le long du trajet complet amont + roche + aval) à l'image f */
const frontEau = (f: number, la: number, lr: number, lv: number) =>
  kf(f, [
    [EAU.depart, 0],
    [EAU.bouche, la, E.out],
    [EAU.sortie, la + lr, E.inOut],
    [EAU.fin, la + lr + lv, E.out],
  ]);

const Tunnel: React.FC<{ f: number; t: (typeof TUNNELS)[number] }> = ({ f, t }) => {
  const lr = longueur(t.roche), la = longueur(t.amont), lv = longueur(t.aval);
  const dig = creuse(f, t.i) * lr;
  const front = frontEau(f, la, lr, lv) - t.i * 4;
  const plein = [...t.amont, ...t.roche.slice(1), ...t.aval.slice(1)];
  const lp = la + lr + lv;
  // le tube : béton clair, intérieur sombre (vide) ; l'eau remplit l'intérieur derrière le front
  const eauRoche0 = 0, eauRoche1 = Math.max(0, Math.min(lr, front - la));
  const els: React.ReactNode[] = [
    <Ruban key="tube" p={t.roche} d0={0} d1={dig} y={Y_TUBE} larg={18} haut={2} mat={{ couleur: BETON, opacite: 0.95, ordre: 2 }} />,
    <Ruban key="vide" p={t.roche} d0={0} d1={Math.max(0, dig - 2)} y={Y_TUBE + 1} larg={11} haut={2} mat={{ couleur: VIDE, opacite: 1, ordre: 3 }} />,
    <Ruban key="eauR" p={t.roche} d0={eauRoche0} d1={eauRoche1} y={Y_TUBE + 2} larg={11} haut={2} mat={{ couleur: EAU_C, opacite: 1, ordre: 4, brut: true }} />,
    // hors de la roche : le flux dans le lit (amont et aval), ruban plus fin
    <Ruban key="eauA" p={t.amont} d0={0} d1={Math.min(la, front)} y={Y_EAU} larg={9} haut={1} mat={{ couleur: EAU_C, opacite: 0.95, ordre: 4, brut: true }} />,
    <Ruban key="eauV" p={t.aval} d0={0} d1={Math.max(0, front - la - lr)} y={Y_EAU} larg={9} haut={1} mat={{ couleur: EAU_C, opacite: 0.95, ordre: 4, brut: true }} />,
  ];
  // tirets qui avancent dans le sens du courant (derrière le front)
  const PAS = 36, VITESSE = 5.2;
  const dec = (f * VITESSE + t.i * 9) % PAS;
  for (let d = dec; d < Math.min(front, lp); d += PAS) {
    const [x, z] = pointA(plein, d);
    const [dx, dz] = dirA(plein, d);
    const dansRoche = d > la && d < la + lr;
    els.push(<Cube key={'t' + d.toFixed(1)} at={[x, dansRoche ? Y_TUBE + 3 : Y_EAU + 1, z]} s={dansRoche ? 5 : 4.5} long={30} yaw={Math.atan2(dx, dz)} couleur={EAU_CLAIR} ordre={6} />);
  }
  // tête d'écume du front
  if (front > 0 && front < lp) {
    const [x, z] = pointA(plein, front);
    const p = 1 + 0.25 * Math.sin(f * 1.7 + t.i);
    els.push(<Cube key="tete" at={[x, Y_TUBE + 3, z]} s={12 * p} couleur={EAU_CLAIR} ordre={7} />);
  }
  // la foreuse : tête jaune qui pulse, éclats autour, tant que le tube avance
  if (dig > 0.5 && dig < lr - 0.5) {
    const [x, z] = pointA(t.roche, dig);
    const p = 1 + 0.3 * Math.abs(Math.sin(f * 1.3 + t.i * 2));
    els.push(<Cube key="foret" at={[x, Y_TUBE + 4, z]} s={17 * p} couleur={FORET} ordre={8} />);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047 + f * 0.9 + t.i;
      const r = 12 + 8 * Math.abs(noise('ec' + t.i + k, f / 3));
      els.push(<Cube key={'e' + k} at={[x + Math.cos(a) * r, Y_TUBE + 5, z + Math.sin(a) * r]} s={3.5} couleur="#fff1c4" ordre={8} opacite={0.9} />);
    }
  }
  // l'eau RESSORT : gerbe de cubes blancs à la bouche d'aval
  const ts = f - (RESSORT + t.i * 2);
  if (ts >= 0 && ts < 26) {
    const [sx, sz] = t.roche[t.roche.length - 1];
    const u = ts / 26;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 1.2 - Math.PI * 0.6 + (t.cote < 0 ? 0 : Math.PI);
      const r = 6 + 34 * E.out(u);
      els.push(<Cube key={'g' + k} at={[sx - t.cote * 6 + Math.cos(a) * r * 0.6 * -t.cote, Y_EAU + 4, sz + (Math.sin(a) * r) / KZ]} s={5 * (1 - u) + 1} couleur={EAU_CLAIR} ordre={7} opacite={1 - u} />);
    }
  }
  return <>{els}</>;
};

/** engins du chantier au sec (maquette : un peu plus gros que nature), qui sortent en rebond et roulent */
const ENGINS_POS: [number, number, number][] = [
  [-22, 40, 1], [16, 95, -1], [-8, 150, 1], [24, 205, -1], [-26, 250, 1],
];
const Engins: React.FC<{ f: number }> = ({ f }) => (
  <>
    {ENGINS_POS.map(([x, z, sens], k) => {
      const l = f - ENGINS - k * 3;
      if (l < 0) return null;
      const s = 1.8 * kf(l, [[0, 0], [8, 1.15, E.out], [14, 1, E.inOut]]);
      const zz = z + (sens * l * 0.35) / KZ;
      return (
        <group key={k} position={[x, 0.5, zz]} rotation={[0, sens > 0 ? 0 : Math.PI, 0]} scale={[s, s, s / KZ]}>
          <mesh castShadow position={[0, 2.5, -2]}><boxGeometry args={[8, 4, 11]} /><meshStandardMaterial color="#e3ad2f" roughness={0.6} /></mesh>
          <mesh castShadow position={[0, 5.5, 4.5]}><boxGeometry args={[7, 5, 4]} /><meshStandardMaterial color="#d89a22" roughness={0.6} /></mesh>
          <mesh position={[0, 6.2, 6.6]}><boxGeometry args={[6, 2, 0.3]} /><meshStandardMaterial color="#2b2b30" roughness={0.3} /></mesh>
        </group>
      );
    })}
  </>
);

/** le monde maillé s'arrête à z = 700 : une dalle sombre le prolonge vers l'aval (sous la vignette) */
const PlateauLoin: React.FC = () => (
  <mesh position={[0, 254, 700 + 1500]}>
    <boxGeometry args={[4000, 8, 3000]} />
    <meshStandardMaterial color="#4a3426" roughness={1} />
  </mesh>
);

export const TunnelsEcorche: React.FC<{ f: number }> = ({ f }) => {
  const o = ecorche(f);
  return (
    <group>
      <PlateauLoin />
      {o > 0.01 ? <Fenetre cote={-1} o={o} /> : null}
      {o > 0.01 ? <Fenetre cote={1} o={o} /> : null}
      {TUNNELS.map((t) => <Tunnel key={t.i} f={f} t={t} />)}
      <Engins f={f} />
    </group>
  );
};

/** « 4 TUNNELS » vise la bouche amont intérieure est (monde réel ; projeter via `maquette`) */
export const POINT_ETIQUETTE: V3 = [RC.bouches[3].x, Y_TUBE + 8, RC.bouches[3].z];
/** la ligne « 1,2 KM » longe la falaise est, contre le tunnel intérieur, de la sortie aval (bas) à la bouche amont (haut) */
export const TRACE_KM: [V3, V3] = [
  [64, Y_TUBE, RC.sorties[3].z],
  [64, Y_TUBE, RC.bouches[3].z],
];
