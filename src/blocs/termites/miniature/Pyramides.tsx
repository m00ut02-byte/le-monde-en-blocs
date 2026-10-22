import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

// Rangées de pyramides à gradins (simples, instanciées) posées au loin derrière l'océan de buttes de la miniature.
// Une pyramide = `marches` pavés empilés. 1 u = 1 m.

type Props = { centres: [number, number][]; hauteur: number; marches?: number; couleur?: string };

export const RangeesPyramides: React.FC<Props> = ({ centres, hauteur, marches = 14, couleur = '#e2b47a' }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = centres.length * marches;
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const base = hauteur * 1.6;
    const h = hauteur / marches;
    let i = 0;
    for (const [x, z] of centres) {
      for (let k = 0; k < marches; k++) {
        const c = base * (1 - k / marches);
        o.position.set(x, h * (k + 0.5), z);
        o.scale.set(c, h, c);
        o.rotation.set(0, 0.35, 0);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  }, [centres, hauteur, marches]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, n]} frustumCulled={false}>
      <meshStandardMaterial color={couleur} roughness={0.95} />
    </instancedMesh>
  );
};
