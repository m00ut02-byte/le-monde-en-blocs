import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { V3 } from '../../kit/camera';
import { matBois, matUni } from './ouest/bois';

// LE CERCUEIL de la vidéo 7 (S06, S07, S08, S12) : forme hexagonale classique en bois sombre, intérieur de satin crème,
// poignées de laiton, couvercle séparé à charnière sur le flanc +X.
// Cotes (contrat) : extérieur 0,75 × 2,15 × 0,55 (profondeur), intérieur 0,62 × 2,0 × 0,45.
//
// Repère COUCHÉ (défaut) : pivot au sol sous le centre, longueur le long de Z, TÊTE vers −Z, pieds vers +Z, ouverture
// vers le haut (+Y). Pour le poser le long de X : yaw 90 (tête vers −X… non : yaw 90 envoie −Z vers −X).
// Repère DEBOUT (`debout`) : pieds au sol (y = 0), tête en haut, ouverture tournée vers +Z ; fond du cercueil à
// z = −0,275, bord avant à z = +0,275. Elmer debout dedans : ses pieds en CERCUEIL.piedsDebout, il regarde +Z.

export const CERCUEIL = {
  largeur: 0.75,
  longueur: 2.15,
  profondeur: 0.55,
  interieur: { largeur: 0.62, longueur: 2.0, profondeur: 0.45 },
  /** épaisseur du fond et des parois */
  fond: 0.1,
  paroi: 0.065,
  /** couché : z des épaules (endroit le plus large), tête à −1,075 */
  zEpaules: -0.575,
  /** couché : fond intérieur (où repose le dos d'Elmer), centre */
  fondCouche: [0, 0.1, 0] as V3,
  /** debout : pivot des pieds d'Elmer (au sol du cercueil, centré dans la profondeur restante) */
  piedsDebout: [0, 0.075, 0.03] as V3,
  /** debout : centre de la bouche d'un homme de 1,9 debout dedans (pour la pièce de S07) */
  boucheDebout: [0, 1.66, 0.25] as V3,
  /** debout : hauteur totale */
  hauteurDebout: 2.15,
} as const;

/** Polygone extérieur (x, z) vu de dessus, couché, tête à −Z. */
const EXT: [number, number][] = [
  [-0.26, -1.075], [0.26, -1.075], [0.375, -0.575], [0.21, 1.075], [-0.21, 1.075], [-0.375, -0.575],
];
/** Polygone décalé vers l'intérieur de `d` (polygone convexe, sommets dans le sens horaire vu de dessus). */
function retrait(poly: [number, number][], d: number): [number, number][] {
  const n = poly.length;
  const lignes = poly.map((p, i) => {
    const q = poly[(i + 1) % n];
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
    // normale tournée vers l'intérieur
    const nx = -dz / l, nz = dx / l;
    return { p: [p[0] + nx * d, p[1] + nz * d] as [number, number], d: [dx / l, dz / l] as [number, number] };
  });
  return lignes.map((a, i) => {
    const b = lignes[(i + n - 1) % n];
    // intersection de la ligne b et de la ligne a
    const den = b.d[0] * a.d[1] - b.d[1] * a.d[0];
    const t = ((a.p[0] - b.p[0]) * a.d[1] - (a.p[1] - b.p[1]) * a.d[0]) / den;
    return [b.p[0] + b.d[0] * t, b.p[1] + b.d[1] * t] as [number, number];
  });
}
// sens : EXT va de la tête gauche vers la tête droite puis descend côté +X : vu de dessus (x à droite, z vers le bas),
// c'est le sens horaire, la normale (−dz, dx) pointe vers l'intérieur.
const INT = retrait(EXT, CERCUEIL.paroi);

/** Dalle hexagonale (extrudée) de y0 à y0 + h. */
function dalle(poly: [number, number][], y0: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  // UV en mètres pour le grain du bois
  const pos = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 2, pos.getZ(i) * 2);
  return g;
}

/** Paroi droite entre deux points (x, z), du bas y0 sur la hauteur h, épaisseur e (centrée sur le segment). */
const Mur: React.FC<{ a: [number, number]; b: [number, number]; y0: number; h: number; e: number; mat: THREE.Material; plus?: number }> = ({
  a, b, y0, h, e, mat, plus = 0,
}) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  return (
    <mesh position={[(a[0] + b[0]) / 2, y0 + h / 2, (a[1] + b[1]) / 2]} rotation={[0, -Math.atan2(dz, dx), 0]} material={mat} castShadow receiveShadow>
      <boxGeometry args={[l + plus, h, e]} />
    </mesh>
  );
};

export type PropsCercueil = {
  /** dressé debout (S06, S07), sinon couché (S08, S12) */
  debout?: boolean;
  /** couvercle : 0 = fermé, 1 = grand ouvert (pivote sur le flanc +X) */
  ouvert?: number;
  /** sans couvercle du tout (il a été posé ailleurs) */
  sansCouvercle?: boolean;
  /** image (petit balancement des poignées) ; défaut : image courante */
  f?: number;
  /** balancement des poignées 0…1 (cercueil porté) */
  balance?: number;
  at?: V3;
  /** rotation autour de Y (degrés) */
  yaw?: number;
  /** debout : légère inclinaison vers l'arrière (degrés), comme appuyé au mur */
  penche?: number;
  /** ce qui est DANS le cercueil (Elmer), dans le repère du cercueil couché : tête vers −Z, dos sur le fond (y = 0,1) */
  contenu?: React.ReactNode;
  /** bois (défaut brun très sombre) */
  bois?: string;
};

const H = CERCUEIL.profondeur;
const L2 = CERCUEIL.longueur / 2;

export const Cercueil: React.FC<PropsCercueil> = ({
  debout = false, ouvert = 0, sansCouvercle = false, f, balance = 0, at = [0, 0, 0], yaw = 0, penche = 0, contenu, bois = '#4a2c1a',
}) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geos = useMemo(
    () => ({
      fond: dalle(EXT, 0, CERCUEIL.fond),
      satin: dalle(INT, CERCUEIL.fond, 0.02),
      couv: dalle(EXT, 0, 0.06),
      panneau: dalle(retrait(EXT, 0.08), 0.06, 0.03),
    }),
    [],
  );
  const mBois = matBois(bois);
  const mBord = matBois('#6b4428');
  const mSatin = matUni('#efe2c8', 0.6);
  const mLaiton = matUni('#c9a04a', 0.35, 0.7);
  const ang = Math.min(1, Math.max(0, ouvert)) * 112;
  const oscil = Math.sin(t * 0.35) * 10 * balance;
  // couché : tout est construit ici ; debout = rotation de 90° autour de X (la tête monte, l'ouverture regarde +Z)
  const corps = (
    <group>
      <mesh geometry={geos.fond} material={mBois} castShadow receiveShadow />
      {/* parois : extérieur bois sombre, face intérieure satin, liseré clair sur le chant */}
      {EXT.map((a, i) => {
        const b = EXT[(i + 1) % 6], ia = INT[i], ib = INT[(i + 1) % 6];
        const m: [number, number] = [(a[0] + ia[0]) / 2, (a[1] + ia[1]) / 2], n: [number, number] = [(b[0] + ib[0]) / 2, (b[1] + ib[1]) / 2];
        return (
          <group key={i}>
            <Mur a={m} b={n} y0={CERCUEIL.fond} h={H - CERCUEIL.fond} e={CERCUEIL.paroi - 0.012} mat={mBois} plus={0.05} />
            <Mur a={ia} b={ib} y0={CERCUEIL.fond} h={H - CERCUEIL.fond - 0.02} e={0.012} mat={mSatin} />
            <Mur a={m} b={n} y0={H - 0.025} h={0.03} e={CERCUEIL.paroi + 0.012} mat={mBord} plus={0.06} />
            {/* plinthe moulurée en bas */}
            <Mur a={a} b={b} y0={0} h={0.06} e={0.03} mat={mBord} plus={0.03} />
          </group>
        );
      })}
      <mesh geometry={geos.satin} material={mSatin} receiveShadow />
      {/* coussin de satin à la tête */}
      <mesh position={[0, CERCUEIL.fond + 0.06, -0.86]} material={mSatin} castShadow receiveShadow>
        <boxGeometry args={[0.4, 0.1, 0.22]} />
      </mesh>
      {/* poignées de laiton : 3 par flanc, qui balancent quand on porte le cercueil */}
      {[-0.55, 0.05, 0.6].map((z, k) =>
        [1, -1].map((s) => {
          const hw = z < -0.575 ? 0.26 + ((0.375 - 0.26) * (z + 1.075)) / 0.5 : 0.375 - ((0.375 - 0.21) * (z + 0.575)) / 1.65;
          return (
            <group key={`${k}${s}`} position={[s * (hw + 0.012), 0.3, z]} rotation={[0, 0, s * (oscil + 4) * (Math.PI / 180)]}>
              <mesh position={[s * 0.03, -0.04, 0]} material={mLaiton} castShadow>
                <boxGeometry args={[0.03, 0.03, 0.2]} />
              </mesh>
              <mesh position={[s * 0.015, -0.01, -0.09]} material={mLaiton}>
                <boxGeometry args={[0.03, 0.06, 0.025]} />
              </mesh>
              <mesh position={[s * 0.015, -0.01, 0.09]} material={mLaiton}>
                <boxGeometry args={[0.03, 0.06, 0.025]} />
              </mesh>
            </group>
          );
        }),
      )}
      {contenu}
      {sansCouvercle ? null : (
        // charnière le long de Z sur le flanc +X, au ras du dessus
        <group position={[0.375, H, 0]} rotation={[0, 0, (ang * Math.PI) / 180]}>
          <group position={[-0.375, 0, 0]}>
            <mesh geometry={geos.couv} material={mBois} castShadow receiveShadow />
            <mesh geometry={geos.panneau} material={mBord} castShadow receiveShadow />
            {/* petite plaque de laiton */}
            <mesh position={[0, 0.095, -0.35]} material={mLaiton} castShadow>
              <boxGeometry args={[0.2, 0.012, 0.12]} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      {debout ? (
        <group rotation={[(-penche * Math.PI) / 180, 0, 0]}>
          <group position={[0, L2, -H / 2]} rotation={[Math.PI / 2, 0, 0]}>
            {corps}
          </group>
        </group>
      ) : (
        corps
      )}
    </group>
  );
};
