import React from 'react';
import type { V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { BOUCHES, CAISSON, ENTREE_AIR, PLAFOND, REJET, Y_CONDUIT } from './cotes';
import { Bloc, Blocs, clamp01 } from './cubes';

// VMC : bouches au plafond (cuisine, salle de bain), conduits souples jusqu'au caisson du grenier (ventilateur qui tourne),
// conduit de rejet qui sort du toit côté arrière, grille d'entrée d'air au-dessus de la fenêtre de la cuisine.
// `vmc` 0 → 1 : les pièces se posent dans cet ordre, chacune avec un rebond.

const pop = (u: number) => (u <= 0 ? 0 : E.outBack(clamp01(u)));
const fen = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));

type Seg = [V3, V3];
const C_CUISINE: V3[] = [
  [BOUCHES.cuisine[0], PLAFOND, BOUCHES.cuisine[2]],
  [BOUCHES.cuisine[0], Y_CONDUIT, BOUCHES.cuisine[2]],
  [BOUCHES.cuisine[0], Y_CONDUIT, CAISSON[2] + 0.1],
  [CAISSON[0] - 0.31, Y_CONDUIT, CAISSON[2] + 0.1],
];
const C_SDB: V3[] = [
  [BOUCHES.sdb[0], PLAFOND, BOUCHES.sdb[2]],
  [BOUCHES.sdb[0], Y_CONDUIT, BOUCHES.sdb[2]],
  [BOUCHES.sdb[0], Y_CONDUIT, CAISSON[2] - 0.1],
  [CAISSON[0] - 0.31, Y_CONDUIT, CAISSON[2] - 0.1],
];
const C_REJET: V3[] = [
  [REJET[0], CAISSON[1] + 0.05, CAISSON[2] - 0.25],
  [REJET[0], CAISSON[1] + 0.05, REJET[2]],
  [REJET[0], REJET[1], REJET[2]],
];

const longueur = (pts: V3[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);

/** Pavés d'un conduit souple (manchon + nervures tous les 12 cm), tracé jusqu'à la fraction `u` de sa longueur. */
function conduit(out: Bloc[], nerv: Bloc[], pts: V3[], u: number, e = 0.16) {
  let reste = longueur(pts) * clamp01(u);
  for (let i = 1; i < pts.length && reste > 0; i++) {
    const a = pts[i - 1], b = pts[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = Math.min(L, reste);
    reste -= l;
    const d: V3 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
    const c: V3 = [a[0] + (d[0] * l) / 2, a[1] + (d[1] * l) / 2, a[2] + (d[2] * l) / 2];
    const s: V3 = [Math.abs(d[0]) * l + e * (1 - Math.abs(d[0])), Math.abs(d[1]) * l + e * (1 - Math.abs(d[1])), Math.abs(d[2]) * l + e * (1 - Math.abs(d[2]))];
    out.push({ p: c, s: [s[0] + 0.001, s[1] + 0.001, s[2] + 0.001] });
    for (let t = 0.06; t < l; t += 0.12) {
      const p: V3 = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
      const r = e + 0.03;
      nerv.push({ p, s: [Math.abs(d[0]) > 0.5 ? 0.03 : r, Math.abs(d[1]) > 0.5 ? 0.03 : r, Math.abs(d[2]) > 0.5 ? 0.03 : r] });
    }
  }
}

const Bouche: React.FC<{ at: V3; k: number }> = ({ at, k }) =>
  k > 0.001 ? (
    <group position={[at[0], at[1] - 0.04, at[2]]} scale={k}>
      <mesh>
        <cylinderGeometry args={[0.19, 0.17, 0.08, 16]} />
        <meshStandardMaterial color="#b9c0c6" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.042, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.01, 16]} />
        <meshStandardMaterial color="#24282d" roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.012, 12]} />
        <meshStandardMaterial color="#e6e8ea" roughness={0.6} />
      </mesh>
    </group>
  ) : null;

export const Vmc: React.FC<{ f: number; vmc: number; aspiration: number }> = ({ f, vmc, aspiration }) => {
  const v = clamp01(vmc);
  if (v <= 0.001) return null;
  const manchons: Bloc[] = [], nervures: Bloc[] = [];
  conduit(manchons, nervures, C_CUISINE, fen(v, 0.15, 0.45));
  conduit(manchons, nervures, C_SDB, fen(v, 0.2, 0.55));
  conduit(manchons, nervures, C_REJET, fen(v, 0.58, 0.82), 0.18);
  const kc = pop(fen(v, 0.42, 0.6));
  const tourne = fen(v, 0.6, 0.75) * (0.35 + 0.35 * clamp01(aspiration));
  const ang = f * tourne;
  const kr = pop(fen(v, 0.8, 0.9));
  const ke = pop(fen(v, 0.85, 1));
  return (
    <group>
      <Bouche at={BOUCHES.cuisine} k={pop(fen(v, 0, 0.16))} />
      <Bouche at={BOUCHES.sdb} k={pop(fen(v, 0.06, 0.22))} />
      <Blocs blocs={manchons} couleur="#c6cbd0" max={16} rugosite={0.35} ombres />
      <Blocs blocs={nervures} couleur="#9ea5ac" max={96} rugosite={0.4} />
      {kc > 0.001 ? (
        <group position={CAISSON} scale={kc}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.62, 0.38, 0.5]} />
            <meshStandardMaterial color="#e9ebec" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.64, 0.03, 0.52]} />
            <meshStandardMaterial color="#7d8790" roughness={0.5} />
          </mesh>
          <mesh position={[0.312, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.15, 0.15, 0.02, 20]} />
            <meshStandardMaterial color="#2f3337" roughness={0.7} />
          </mesh>
          <group position={[0.325, 0, 0]} rotation={[ang, 0, 0]}>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} rotation={[(i * Math.PI) / 2, 0, 0]} position={[0, 0, 0]}>
                <boxGeometry args={[0.012, 0.25, 0.07]} />
                <meshStandardMaterial color="#f4f6f8" emissive="#9fdcff" emissiveIntensity={0.15} roughness={0.4} />
              </mesh>
            ))}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.035, 0.035, 0.03, 10]} />
              <meshStandardMaterial color="#9ea5ac" />
            </mesh>
          </group>
          {/* témoin vert : elle tourne */}
          <mesh position={[0.315, 0.13, 0.19]}>
            <boxGeometry args={[0.01, 0.03, 0.03]} />
            <meshStandardMaterial color="#6cff8a" emissive="#4cff6a" emissiveIntensity={tourne > 0 ? 2 : 0} />
          </mesh>
        </group>
      ) : null}
      {kr > 0.001 ? (
        <group position={[REJET[0], REJET[1], REJET[2]]} scale={kr}>
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[0.34, 0.05, 0.34]} />
            <meshStandardMaterial color="#3b3f44" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.2, 0.08, 0.2]} />
            <meshStandardMaterial color="#3b3f44" roughness={0.6} />
          </mesh>
        </group>
      ) : null}
      {ke > 0.001 ? (
        <group position={[ENTREE_AIR[0], ENTREE_AIR[1], ENTREE_AIR[2] - 0.012]} scale={ke}>
          <mesh>
            <boxGeometry args={[0.72, 0.08, 0.024]} />
            <meshStandardMaterial color="#f1f2f2" roughness={0.6} />
          </mesh>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[-0.3 + i * 0.075, 0, -0.013]}>
              <boxGeometry args={[0.03, 0.05, 0.004]} />
              <meshStandardMaterial color="#5b6168" />
            </mesh>
          ))}
        </group>
      ) : null}
    </group>
  );
};
