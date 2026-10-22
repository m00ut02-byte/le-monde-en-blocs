import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { fbm, hash2 } from '../../../kit/noise';

// Effets de lumière partagés par le train fantôme et le cinéma : tubes néon (lumineux, ils « bavent » au bloom),
// faisceaux de projecteur visibles dans la fumée (cônes additifs), nappes de fumée basse qui dérivent.

const matsNeon = new Map<string, THREE.MeshBasicMaterial>();
/** Matière d'un tube néon : couleur poussée au-delà de 1 (non étalonnée) pour accrocher le bloom. */
export function matiereNeon(couleur: string, force = 1): THREE.MeshBasicMaterial {
  const cle = `${couleur}|${force.toFixed(2)}`;
  let m = matsNeon.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(2.4 * force), toneMapped: false, fog: false });
    matsNeon.set(cle, m);
  }
  return m;
}

const HAUT = new THREE.Vector3(0, 1, 0);
/** Orientation (quaternion) d'un pavé dont l'axe Y va de a vers b. */
function versAxe(a: V3, b: V3): { pos: V3; q: THREE.Quaternion; l: number } {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(HAUT, d.normalize());
  return { pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q, l };
}

/** Un tube néon (ou une baguette quelconque) de a à b, section carrée `e`. */
export const Tube: React.FC<{ a: V3; b: V3; e?: number; materiel: THREE.Material; ombre?: boolean }> = ({ a, b, e = 0.06, materiel, ombre = false }) => {
  const { pos, q, l } = versAxe(a, b);
  return (
    <mesh position={pos} quaternion={q} material={materiel} castShadow={ombre} receiveShadow={ombre}>
      <boxGeometry args={[e, l + e, e]} />
    </mesh>
  );
};

/** Ligne brisée de tubes (néon en zigzag, câble posé au sol…). */
export const Polyligne: React.FC<{ points: V3[]; e?: number; materiel: THREE.Material; ombre?: boolean }> = ({ points, e, materiel, ombre }) => (
  <group>
    {points.slice(1).map((p, i) => (
      <Tube key={i} a={points[i]} b={p} e={e} materiel={materiel} ombre={ombre} />
    ))}
  </group>
);

let texFaisceau: THREE.CanvasTexture | null = null;
function textureFaisceau(): THREE.CanvasTexture {
  if (texFaisceau) return texFaisceau;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(64, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 64; x++) {
      // y = 0 en haut du canevas = bout de la lampe (fort), y = 127 = bout lointain (éteint)
      const t = y / 127;
      const fondu = Math.pow(1 - t, 1.6) * (0.35 + 0.65 * Math.min(1, t * 8));
      const poussiere = 0.7 + 0.3 * fbm(x / 9, y / 22, 31, 3) + 0.15 * (hash2(x, y, 5) - 0.5);
      const v = Math.max(0, Math.min(255, Math.round(255 * fondu * poussiere)));
      const o = (y * 64 + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  texFaisceau = new THREE.CanvasTexture(c);
  texFaisceau.wrapS = THREE.RepeatWrapping;
  return texFaisceau;
}

/**
 * Faisceau visible : cône additif de la lampe `de` vers la cible `vers`, de rayon `r0` à la lampe et `r1` au bout.
 * `force` 0…1 (0 = invisible). Le grain de poussière défile doucement avec `f`.
 */
export const Faisceau: React.FC<{ de: V3; vers: V3; r0?: number; r1?: number; couleur?: string; force?: number; f?: number }> = ({
  de,
  vers,
  r0 = 0.14,
  r1 = 1.1,
  couleur = '#fff2d6',
  force = 1,
  f = 0,
}) => {
  const { pos, q, l } = versAxe(vers, de);
  const mats = useMemo(
    () =>
      [0, 1].map(
        () => {
          const t = textureFaisceau().clone();
          t.needsUpdate = true;
          return new THREE.MeshBasicMaterial({
            map: t,
            color: couleur,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            fog: false,
            toneMapped: false,
          });
        },
      ),
    [couleur],
  );
  if (force <= 0.001) return null;
  mats.forEach((m, i) => {
    m.opacity = force * (i === 0 ? 0.2 : 0.3);
    m.map!.offset.set(f * (i === 0 ? 0.0021 : -0.0034), 0);
  });
  return (
    <group position={pos} quaternion={q}>
      <mesh material={mats[0]} renderOrder={5}>
        <cylinderGeometry args={[r0, r1, l, 32, 1, true]} />
      </mesh>
      <mesh material={mats[1]} renderOrder={6}>
        <cylinderGeometry args={[r0 * 0.6, r1 * 0.45, l, 24, 1, true]} />
      </mesh>
    </group>
  );
};

let texFumee: THREE.CanvasTexture | null = null;
function textureFumee(): THREE.CanvasTexture {
  if (texFumee) return texFumee;
  const W = 256, H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // nuage qui boucle en X (on additionne deux échantillons décalés d'une période), dense en bas, fondu en haut
      const u = x / W;
      const n = fbm(u * 8, y / 14, 77, 4) * (1 - u) + fbm((u - 1) * 8, y / 14, 77, 4) * u;
      const t = y / (H - 1);
      const haut = Math.pow(t, 1.3) * Math.min(1, (1 - t) * 6);
      const a = Math.max(0, Math.min(1, (n - 0.32) * 2.1)) * haut;
      const o = (y * W + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * a);
    }
  ctx.putImageData(img, 0, 0);
  texFumee = new THREE.CanvasTexture(c);
  texFumee.wrapS = THREE.RepeatWrapping;
  return texFumee;
}

/**
 * Fumée basse : voiles verticaux face à +Z (donc face à une caméra qui regarde vers −Z), posés au sol, qui dérivent.
 * `nappes` : [x centre, z, largeur, hauteur, couleur, opacité].
 */
export const Fumee: React.FC<{ nappes: [number, number, number, number, string, number][]; f: number; force?: number }> = ({ nappes, f, force = 1 }) => {
  const mats = useMemo(
    () =>
      nappes.map(([, , , , c]) => {
        const t = textureFumee().clone();
        t.needsUpdate = true;
        return new THREE.MeshBasicMaterial({ map: t, color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nappes.length],
  );
  return (
    <group>
      {nappes.map(([x, z, w, h, , op], i) => {
        const m = mats[i];
        m.opacity = op * force;
        m.map!.repeat.set(w / 9, 1);
        m.map!.offset.set(f * (0.0011 + 0.0006 * (i % 3)) * (i % 2 ? 1 : -1) + i * 0.37, 0);
        return (
          <mesh key={i} position={[x, h / 2 - 0.05, z]} material={m} renderOrder={4 + i * 0.01}>
            <planeGeometry args={[w, h]} />
          </mesh>
        );
      })}
    </group>
  );
};
