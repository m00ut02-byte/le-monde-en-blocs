import React from 'react';
import * as THREE from 'three';

// S05 : toile de fond peinte de la maquette, posée DEVANT le fond de studio de CoupeRue (z = −24) et derrière la coupe
// (qui va de z = 0 à −9) : un ciel en dégradé bleu pâle → crème à l'horizon, et deux rangs de silhouettes plates de la
// ville de 1860 (toits, cheminées, clocher, château d'eau, élévateur à grain), le rang proche plus soutenu, quelques
// fenêtres allumées. Matières sans brouillard ni lumière (une toile peinte). Tout est construit UNE fois (cache module).

let cache: { ciel: THREE.MeshBasicMaterial; loin: THREE.MeshBasicMaterial; pres: THREE.MeshBasicMaterial; fen: THREE.MeshBasicMaterial; boite: THREE.BoxGeometry } | null = null;
const ressources = () => {
  if (cache) return cache;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const g = c.getContext('2d')!;
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, '#7fa9d6');
  d.addColorStop(0.45, '#b4cfe8');
  d.addColorStop(0.8, '#e6e4dc');
  d.addColorStop(1, '#f1e2c8');
  g.fillStyle = d;
  g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache = {
    ciel: new THREE.MeshBasicMaterial({ map: t, fog: false }),
    loin: new THREE.MeshBasicMaterial({ color: '#a9bccf', fog: false }),
    pres: new THREE.MeshBasicMaterial({ color: '#8094ab', fog: false }),
    fen: new THREE.MeshBasicMaterial({ color: '#f3d48a', fog: false }),
    boite: new THREE.BoxGeometry(1, 1, 1),
  };
  return cache;
};

type B = [number, number, number, number]; // x, largeur, hauteur, (0 = toit plat, 1 = pignon, 2 = clocher, 3 = château d'eau)
const RANG_LOIN: B[] = [
  [-11, 3.2, 5.5, 0], [-8, 2.4, 7.5, 1], [-5.6, 3, 6, 0], [-3, 2, 9.5, 2], [-1, 3.4, 6.5, 0], [1.6, 2.2, 8, 1], [3.8, 3.2, 5.8, 0], [6.4, 2.6, 7.2, 3], [9, 3.4, 6.2, 0], [11.6, 2.4, 7.8, 1],
];
const RANG_PRES: B[] = [
  [-10, 2.6, 4.2, 1], [-7.4, 3.2, 3.6, 0], [-4.6, 2.4, 4.8, 1], [-2.2, 2.8, 3.4, 0], [0.4, 2.2, 5.2, 1], [2.8, 3.4, 3.8, 0], [5.4, 2.4, 4.6, 1], [7.8, 3, 3.2, 0], [10.4, 2.6, 4.4, 1],
];

const Rang: React.FC<{ rang: B[]; z: number; mat: THREE.Material; base: number; fenetres?: boolean }> = ({ rang, z, mat, base, fenetres }) => {
  const R = ressources();
  const out: React.ReactNode[] = [];
  rang.forEach(([x, w, h, type], i) => {
    out.push(<mesh key={`c${i}`} geometry={R.boite} material={mat} position={[x, base + h / 2, z]} scale={[w, h, 0.2]} />);
    if (type === 1) {
      // pignon en escalier (3 marches de blocs)
      for (let k = 1; k <= 3; k++) out.push(<mesh key={`p${i}${k}`} geometry={R.boite} material={mat} position={[x, base + h + 0.3 * k - 0.15, z]} scale={[w * (1 - k * 0.26), 0.3, 0.2]} />);
    } else if (type === 2) {
      out.push(<mesh key={`s${i}`} geometry={R.boite} material={mat} position={[x, base + h + 1.2, z]} scale={[0.7, 2.4, 0.2]} />);
      out.push(<mesh key={`t${i}`} geometry={R.boite} material={mat} position={[x, base + h + 2.9, z]} scale={[0.25, 1.0, 0.2]} />);
    } else if (type === 3) {
      out.push(<mesh key={`r${i}`} geometry={R.boite} material={mat} position={[x, base + h + 0.9, z]} scale={[1.6, 1.4, 0.2]} />);
      out.push(<mesh key={`q${i}`} geometry={R.boite} material={mat} position={[x, base + h + 1.75, z]} scale={[1.0, 0.3, 0.2]} />);
    } else {
      out.push(<mesh key={`h${i}`} geometry={R.boite} material={mat} position={[x + w * 0.28, base + h + 0.45, z]} scale={[0.35, 0.9, 0.2]} />);
    }
    if (fenetres) {
      for (let r = 0; r < 2; r++)
        for (let k = 0; k < 2; k++)
          if ((i + r + k) % 3 !== 0) out.push(<mesh key={`f${i}${r}${k}`} geometry={R.boite} material={R.fen} position={[x + (k - 0.5) * w * 0.45, base + h - 1.0 - r * 1.1, z + 0.11]} scale={[0.32, 0.42, 0.02]} />);
    }
  });
  return <>{out}</>;
};

export const FondPeint: React.FC = () => {
  const R = ressources();
  return (
    <group>
      <mesh geometry={R.boite} material={R.ciel} position={[0, 8, -21]} scale={[48, 34, 0.1]} />
      <Rang rang={RANG_LOIN} z={-18} mat={R.loin} base={-2} />
      <Rang rang={RANG_PRES} z={-14} mat={R.pres} base={-2} fenetres />
    </group>
  );
};
