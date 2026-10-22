import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { Boite, boites, matiereBoites } from '../../tunnel/decors/commun';
import { matLumiere, matUni } from './ouest/bois';

// LE TRAIN DE 1911 (S04, S05) : locomotive à vapeur noire et rouge, tender, wagon-poste (porte coulissante au sud) et
// voiture de voyageurs aux fenêtres éclairées. Panache de vapeur en cubes qui monte et dérive vers l'arrière.
// Repère : origine = centre du WAGON-POSTE au niveau du sol, voie le long de X (rails à z = ±0,72, dessus à y = 0,27),
// la loco devant vers +X. Plancher du wagon à y = 1,2 ; porte coulissante sur le flanc SUD (+Z), marchepied dessous.

export const TRAIN = {
  railY: 0.27,
  ecartement: 1.44,
  plancher: 1.2,
  /** seuil de la porte (centre), sur la face sud du wagon */
  porte: [0, 1.2, 1.42] as V3,
  /** largeur et hauteur de l'ouverture */
  porteLargeur: 1.6,
  porteHauteur: 2.0,
  /** marchepied (dessus) */
  marchepied: [0, 0.62, 1.62] as V3,
  /** au sol devant la porte, là où Elmer prend son élan */
  devantPorte: [0, 0, 2.6] as V3,
  /** dans le wagon, juste derrière la porte */
  interieur: [0, 1.2, 0.6] as V3,
  /** coffre-fort au fond du wagon */
  coffre: [0.9, 1.2, -1.0] as V3,
  /** haut de la cheminée (départ du panache) */
  cheminee: [17, 4.75, 0] as V3,
  /** bornes en X : voiture de voyageurs, wagon-poste, tender, loco (chasse-pierres compris) */
  x: { voyageursDebut: -14, wagonDebut: -4.5, wagonFin: 4.5, tender: 5, loco: 10, avant: 19.4 },
  largeur: 2.8,
} as const;

const NOIR = '#24211f', NOIR2 = '#34302c', ROUGE = '#a8261c', ROUGE2 = '#c8382a', LAITON = '#d6a84a';
const WAGON = '#7b3a22', WAGON2 = '#6a311d', VERT = '#2f4a32', VERT2 = '#3b5a3c', TOIT = '#3a3532';

/** Caisse de wagon en planches verticales, avec ou sans ouverture de porte au sud. */
function caisse(l: Boite[], x0: number, x1: number, c1: string, c2: string, porte: boolean, fenetres: boolean) {
  const z = 1.4, y0 = 1.2, y1 = 3.7;
  // châssis et plancher
  l.push({ a: [x0 + 0.1, 0.95, -1.3], b: [x1 - 0.1, 1.2, 1.3], c: NOIR });
  l.push({ a: [x0, 1.15, -z], b: [x1, 1.22, z], c: '#5a3a24' });
  // planches verticales, face nord et sud
  const n = Math.round((x1 - x0) / 0.3);
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, xm = (a + b) / 2;
    const c = hash2(i, x0, 7) < 0.5 ? c1 : c2;
    l.push({ a: [a, y0, -z], b: [b, y1, -z + 0.08], c });
    if (porte && Math.abs(xm) < 0.8) {
      l.push({ a: [a, 3.2, z - 0.08], b: [b, y1, z], c });
      continue;
    }
    if (fenetres && i % 3 === 1) {
      l.push({ a: [a, y0, z - 0.08], b: [b, 2.0, z], c });
      l.push({ a: [a, 2.9, z - 0.08], b: [b, y1, z], c });
      l.push({ a: [a, y0, -z], b: [b, 2.0, -z + 0.08], c });
      continue;
    }
    l.push({ a: [a, y0, z - 0.08], b: [b, y1, z], c });
  }
  // bouts
  l.push({ a: [x0, y0, -z], b: [x0 + 0.08, y1, z], c: c2 });
  l.push({ a: [x1 - 0.08, y0, -z], b: [x1, y1, z], c: c2 });
  // filets jaunes, ceinture basse
  for (const s of [1, -1]) {
    l.push({ a: [x0, 3.55, s > 0 ? z : -z - 0.03], b: [x1, 3.62, s > 0 ? z + 0.03 : -z], c: '#e0b04a', lum: 1.05 });
    l.push({ a: [x0, 1.2, s > 0 ? z : -z - 0.04], b: [x1, 1.32, s > 0 ? z + 0.04 : -z], c: NOIR2 });
  }
  // toit à deux pentes en gradins (débord de 0,12), lanterneau au milieu
  l.push({ a: [x0 - 0.12, 3.7, -z - 0.15], b: [x1 + 0.12, 3.82, z + 0.15], c: TOIT });
  l.push({ a: [x0 - 0.05, 3.82, -z + 0.25], b: [x1 + 0.05, 3.94, z - 0.25], c: '#45403b' });
  l.push({ a: [x0 + 0.6, 3.94, -0.55], b: [x1 - 0.6, 4.12, 0.55], c: TOIT });
  // tampons et attelages
  for (const x of [x0 - 0.25, x1]) for (const s of [-0.6, 0.6]) l.push({ a: [x, 1.0, s - 0.12], b: [x + 0.25, 1.24, s + 0.12], c: NOIR2 });
  // bogies
  for (const xb of [x0 + 1.5, x1 - 1.5]) l.push({ a: [xb - 1.1, 0.55, -0.9], b: [xb + 1.1, 0.95, 0.9], c: NOIR });
}

function corps(): Boite[] {
  const l: Boite[] = [];
  const X = TRAIN.x;
  caisse(l, X.wagonDebut, X.wagonFin, WAGON, WAGON2, true, false);
  caisse(l, X.voyageursDebut, X.wagonDebut - 0.5, VERT, VERT2, false, true);
  // intérieur du wagon-poste : sacs postaux, casiers, coffre-fort
  l.push({ a: [-4.3, 1.2, -1.3], b: [-2.6, 2.9, -0.8], c: '#8a6a44' });
  for (let k = 0; k < 5; k++) l.push({ a: [-4.25, 1.4 + k * 0.3, -0.81], b: [-2.65, 1.43 + k * 0.3, -0.78], c: '#3a2a1a' });
  l.push({ a: [0.5, 1.2, -1.3], b: [1.3, 2.1, -0.7], c: '#3b4044' });
  l.push({ a: [0.55, 1.25, -0.71], b: [1.25, 2.05, -0.69], c: '#4b5256' });
  l.push({ a: [0.82, 1.6, -0.69], b: [0.98, 1.76, -0.66], c: LAITON, lum: 1.1 });
  l.push({ a: [-1.6, 1.2, -1.2], b: [-0.9, 1.75, -0.6], c: '#c8b48a' });
  l.push({ a: [2.2, 1.2, -1.25], b: [2.9, 1.6, -0.75], c: '#b8a07a' });
  // rail de la porte coulissante et marchepied
  l.push({ a: [-2.6, 3.22, 1.4], b: [0.9, 3.3, 1.52], c: NOIR2 });
  l.push({ a: [-0.55, 0.56, 1.3], b: [0.55, 0.62, 1.85], c: '#5b4a3a' });
  for (const x of [-0.5, 0.45]) l.push({ a: [x, 0.62, 1.38], b: [x + 0.05, 1.18, 1.44], c: NOIR2 });
  for (const x of [-0.95, 0.88]) l.push({ a: [x, 1.5, 1.42], b: [x + 0.06, 2.8, 1.5], c: LAITON });

  // —— tender ——
  const t0 = X.tender, t1 = X.loco - 0.5;
  l.push({ a: [t0, 0.9, -1.3], b: [t1, 1.25, 1.3], c: NOIR });
  l.push({ a: [t0, 1.25, -1.35], b: [t1, 2.8, 1.35], c: NOIR2 });
  l.push({ a: [t0, 2.55, -1.37], b: [t1, 2.66, 1.37], c: ROUGE });
  l.push({ a: [t0 + 0.2, 2.8, -1.2], b: [t1 - 1.2, 3.1, 1.2], c: '#1a1817' });
  for (let i = 0; i < 26; i++) {
    const x = t0 + 0.3 + hash2(i, 1, 4) * (t1 - t0 - 1.8), z = -1.0 + hash2(i, 2, 4) * 2;
    l.push({ a: [x, 3.0, z], b: [x + 0.3, 3.15 + hash2(i, 3, 4) * 0.25, z + 0.3], c: '#151413' });
  }
  for (const xb of [t0 + 1.1, t1 - 1.1]) l.push({ a: [xb - 1.0, 0.55, -0.9], b: [xb + 1.0, 0.95, 0.9], c: NOIR });

  // —— locomotive ——
  const c0 = X.loco, c1 = c0 + 1.9;
  l.push({ a: [c0 - 0.2, 0.85, -1.15], b: [18.4, 1.25, 1.15], c: NOIR }); // longerons
  l.push({ a: [c0 - 0.2, 1.22, -1.38], b: [18.3, 1.32, 1.38], c: ROUGE }); // tablier rouge
  // cabine
  l.push({ a: [c0, 1.3, -1.35], b: [c1, 1.9, 1.35], c: ROUGE });
  l.push({ a: [c0, 1.9, -1.35], b: [c0 + 0.25, 3.9, 1.35], c: ROUGE });
  l.push({ a: [c1 - 0.25, 1.9, -1.35], b: [c1, 3.9, 1.35], c: ROUGE });
  for (const s of [1, -1]) {
    const zz = s * 1.35;
    l.push({ a: [c0, 1.9, Math.min(zz, zz - s * 0.08)], b: [c0 + 0.45, 3.9, Math.max(zz, zz - s * 0.08)], c: ROUGE2 });
    l.push({ a: [c0 + 1.45, 1.9, Math.min(zz, zz - s * 0.08)], b: [c1, 3.9, Math.max(zz, zz - s * 0.08)], c: ROUGE2 });
    l.push({ a: [c0 + 0.45, 3.2, Math.min(zz, zz - s * 0.08)], b: [c0 + 1.45, 3.9, Math.max(zz, zz - s * 0.08)], c: ROUGE2 });
  }
  l.push({ a: [c0 - 0.3, 3.9, -1.55], b: [c1 + 0.2, 4.08, 1.55], c: NOIR });
  l.push({ a: [c0 - 0.1, 4.08, -1.2], b: [c1, 4.18, 1.2], c: NOIR2 });
  // chaudière : octogone en pavés empilés (bandes rouges et cerclages de laiton)
  const b0 = c1, b1 = 17.6, yc = 2.25, r = 0.85;
  for (const [hw, hh] of [[r, r * 0.42], [r * 0.42, r]] as [number, number][]) l.push({ a: [b0, yc - hh, -hw], b: [b1, yc + hh, hw], c: NOIR2 });
  l.push({ a: [b0, yc - r * 0.72, -r * 0.72], b: [b1, yc + r * 0.72, r * 0.72], c: NOIR2 });
  for (const xb of [b0 + 0.6, 13.8, 15.9]) {
    l.push({ a: [xb, yc - r - 0.02, -r * 0.44], b: [xb + 0.14, yc + r + 0.02, r * 0.44], c: LAITON, lum: 1.05 });
    l.push({ a: [xb, yc - r * 0.44, -r - 0.02], b: [xb + 0.14, yc + r * 0.44, r + 0.02], c: LAITON, lum: 1.05 });
  }
  // boîte à fumée et porte
  l.push({ a: [b1, yc - 0.95, -0.95], b: [18.3, yc + 0.95, 0.95], c: '#1c1a19' });
  l.push({ a: [18.3, yc - 0.6, -0.6], b: [18.4, yc + 0.6, 0.6], c: '#2c2826' });
  // dôme de laiton, sablière, cloche
  l.push({ a: [14.6, yc + 0.8, -0.38], b: [15.3, yc + 1.35, 0.38], c: LAITON, lum: 1.05 });
  l.push({ a: [14.7, yc + 1.35, -0.26], b: [15.2, yc + 1.5, 0.26], c: LAITON, lum: 1.1 });
  l.push({ a: [12.9, yc + 0.8, -0.34], b: [13.5, yc + 1.25, 0.34], c: NOIR2 });
  l.push({ a: [16.0, yc + 0.85, -0.18], b: [16.35, yc + 1.25, 0.18], c: LAITON, lum: 1.1 });
  // cheminée évasée (« en diabolo »)
  const xc = TRAIN.cheminee[0];
  l.push({ a: [xc - 0.28, yc + 0.8, -0.28], b: [xc + 0.28, 3.9, 0.28], c: '#1c1a19' });
  l.push({ a: [xc - 0.4, 3.9, -0.4], b: [xc + 0.4, 4.3, 0.4], c: '#1c1a19' });
  l.push({ a: [xc - 0.52, 4.3, -0.52], b: [xc + 0.52, 4.62, 0.52], c: '#24211f' });
  l.push({ a: [xc - 0.56, 4.62, -0.56], b: [xc + 0.56, 4.72, 0.56], c: ROUGE });
  // phare
  l.push({ a: [17.9, 3.15, -0.35], b: [18.5, 3.75, 0.35], c: NOIR2 });
  l.push({ a: [17.95, 3.75, -0.25], b: [18.45, 3.85, 0.25], c: LAITON });
  // cylindres et bielles
  for (const s of [1, -1]) {
    l.push({ a: [16.6, 0.65, s > 0 ? 0.95 : -1.4], b: [17.9, 1.2, s > 0 ? 1.4 : -0.95], c: NOIR2 });
    l.push({ a: [11.4, 0.92, s > 0 ? 1.2 : -1.27], b: [15.0, 1.02, s > 0 ? 1.27 : -1.2], c: '#9a9590' });
  }
  // chasse-pierres rouge, en gradins
  for (let k = 0; k < 5; k++) {
    const x = 18.4 + k * 0.2, w = 1.2 - k * 0.2, h = 1.0 - k * 0.17;
    l.push({ a: [x, 0.3, -w], b: [x + 0.2, 0.3 + h, w], c: k % 2 ? ROUGE2 : ROUGE });
  }
  return l;
}

/** Roue à rayons (repère : centre, plan XY, épaisseur le long de Z). */
const Roue: React.FC<{ at: V3; r: number; angle: number; couleur: string }> = ({ at, r, angle, couleur }) => {
  const m = matUni(couleur, 0.6, 0.2), mj = matUni('#1a1a1a', 0.5, 0.4);
  return (
    <group position={at} rotation={[0, 0, angle]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mj} castShadow>
        <cylinderGeometry args={[r, r, 0.1, 12]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, Math.sign(at[2]) * 0.03]} material={m}>
        <cylinderGeometry args={[r * 0.84, r * 0.84, 0.1, 12]} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} rotation={[0, 0, (k * Math.PI) / 4]} position={[0, 0, Math.sign(at[2]) * 0.07]} material={mj}>
          <boxGeometry args={[r * 1.6, 0.06, 0.03]} />
        </mesh>
      ))}
      <mesh position={[0, 0, Math.sign(at[2]) * 0.09]} material={m}>
        <boxGeometry args={[r * 0.35, r * 0.35, 0.05]} />
      </mesh>
    </group>
  );
};

const VAPEUR = 28;
const matsVapeur: THREE.MeshStandardMaterial[] = [];
function matVapeur(i: number): THREE.MeshStandardMaterial {
  if (!matsVapeur[i]) matsVapeur[i] = new THREE.MeshStandardMaterial({ color: '#f4ece0', roughness: 1, transparent: true, depthWrite: false, emissive: '#5a4a3a', emissiveIntensity: 0.25 });
  return matsVapeur[i];
}

/** Panache de cubes : chaque cube naît à la source, monte, grossit, dérive vers −X et s'efface. Boucle sans fin. */
export const Panache: React.FC<{ source: V3; f: number; force?: number; vent?: V3; duree?: number; n?: number; taille?: number; graine?: number }> = ({
  source, f, force = 1, vent = [-0.055, 0.045, 0.006], duree = 70, n = VAPEUR, taille = 1, graine = 0,
}) => {
  if (force <= 0.001) return null;
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const ph = ((f + (i * duree) / n + hash2(i, graine, 9) * 6) % duree) / duree; // 0 → 1
        const k = Math.floor((f + (i * duree) / n) / duree);
        const jx = (hash2(i, k, 2 + graine) - 0.5) * 0.6, jz = (hash2(i, k, 3 + graine) - 0.5) * 0.9;
        const t = ph * duree;
        const montee = 1 - Math.exp(-ph * 3);
        const p: V3 = [source[0] + vent[0] * t + jx * ph * 3, source[1] + vent[1] * t + montee * 1.6 * taille, source[2] + vent[2] * t + jz * ph * 3];
        const s = (0.35 + 2.0 * Math.pow(ph, 0.7)) * taille * (0.75 + 0.5 * force);
        const m = matVapeur(i + graine * VAPEUR);
        m.opacity = Math.min(1, ph * 12) * (1 - ph) * 0.9 * force;
        return (
          <mesh key={i} position={p} rotation={[ph * 0.8 + i, ph * 0.6, i * 0.7]} material={m}>
            <boxGeometry args={[s, s * 0.85, s]} />
          </mesh>
        );
      })}
    </group>
  );
};

export type PropsTrainVapeur = {
  /** porte coulissante du wagon-poste : 0 = fermée, 1 = grande ouverte (glisse vers −X) */
  porte?: number;
  /** force du panache 0…1 (défaut 1 : train arrêté qui fume) */
  vapeur?: number;
  /** distance parcourue (rotation des roues seulement : déplacer `at` soi-même) */
  roule?: number;
  /** fenêtres éclairées de la voiture de voyageurs et lampe du wagon (défaut true) */
  lumieres?: boolean;
  f?: number;
  at?: V3;
  yaw?: number;
};

export const TrainVapeur: React.FC<PropsTrainVapeur> = ({ porte = 0, vapeur = 1, roule = 0, lumieres = true, f, at = [0, 0, 0], yaw = 0 }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geo = useMemo(() => boites(corps()), []);
  const X = TRAIN.x;
  const roues: { x: number; r: number; c: string }[] = [];
  for (const xb of [X.wagonDebut + 1.5, X.wagonFin - 1.5, X.voyageursDebut + 1.5, X.wagonDebut - 2]) for (const d of [-0.6, 0.6]) roues.push({ x: xb + d, r: 0.42, c: '#4a1a14' });
  for (const xb of [X.tender + 1.1, X.loco - 1.6]) for (const d of [-0.55, 0.55]) roues.push({ x: xb + d, r: 0.42, c: NOIR });
  for (const x of [11.5, 13.2, 14.9]) roues.push({ x, r: 0.75, c: ROUGE });
  for (const x of [16.9, 17.8]) roues.push({ x, r: 0.4, c: ROUGE });
  const pr = Math.min(1, Math.max(0, porte));
  const souffle = 0.8 + 0.2 * Math.sin(t * 0.21);
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />
      {roues.map((w, i) =>
        [1, -1].map((s) => <Roue key={`${i}${s}`} at={[w.x, TRAIN.railY + w.r, s * (TRAIN.ecartement / 2 + 0.05)]} r={w.r} angle={-roule / w.r} couleur={w.c} />),
      )}
      {/* porte coulissante (planches + croisillon) */}
      <group position={[-TRAIN.porteLargeur * 1.05 * pr, 2.2, 1.47]}>
        <mesh material={matUni(WAGON2, 0.85)} castShadow receiveShadow>
          <boxGeometry args={[1.7, 2.04, 0.06]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, 0.04]} rotation={[0, 0, s * 0.95]} material={matUni('#4f2414', 0.85)}>
            <boxGeometry args={[2.3, 0.1, 0.03]} />
          </mesh>
        ))}
        <mesh position={[0.72, 0, 0.06]} material={matUni(LAITON, 0.4, 0.6)}>
          <boxGeometry args={[0.06, 0.3, 0.05]} />
        </mesh>
      </group>
      {/* vitres des voyageurs, éclairées de l'intérieur */}
      {lumieres
        ? Array.from({ length: 10 }, (_, i) => {
            const n = Math.round((X.wagonDebut - 0.5 - X.voyageursDebut) / 0.3);
            const pas = (X.wagonDebut - 0.5 - X.voyageursDebut) / n;
            const k = 1 + 3 * i;
            if (k >= n) return null;
            const x = X.voyageursDebut + pas * (k + 0.5);
            return [1, -1].map((s) => (
              <mesh key={`${i}${s}`} position={[x, 2.45, s * 1.36]} material={matLumiere(i % 3 === 1 ? '#ffc070' : '#ffb35c')}>
                <boxGeometry args={[pas * 0.92, 0.88, 0.04]} />
              </mesh>
            ));
          })
        : null}
      {lumieres ? (
        <>
          <pointLight position={[0, 3.1, -0.3]} color="#ffb060" intensity={4 * (0.85 + 0.15 * Math.sin(t * 0.7))} distance={5} decay={2} />
          <mesh position={[0, 3.25, -0.6]} material={matLumiere('#ffcf7a')}>
            <boxGeometry args={[0.16, 0.22, 0.16]} />
          </mesh>
          <mesh position={[18.52, 3.45, 0]} material={matLumiere('#fff0c0')}>
            <boxGeometry args={[0.04, 0.42, 0.42]} />
          </mesh>
        </>
      ) : null}
      <Panache source={TRAIN.cheminee} f={t} force={vapeur * souffle} />
      <Panache source={[17.3, 0.9, 1.5]} f={t} force={vapeur * 0.5} vent={[0.01, 0.006, 0.03]} duree={40} n={8} taille={0.45} graine={1} />
    </group>
  );
};
