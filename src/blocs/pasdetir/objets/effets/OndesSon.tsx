import React from 'react';
import { EtatFusee, FUSEE, transformFusee } from '../../decors/fusee';
import { clamp01 } from './outils';

// ONDES SONORES (S04, S05) : anneaux translucides bleu pâle (octogones « pixel ») qui naissent à la base de la fusée,
// montent en s'élargissant le long du corps et s'effacent. `eteint` 0…1 (le déluge) les étouffe : moins hauts,
// plus pâles, plus fins, puis plus rien.

export type PropsOndesSon = { f: number; force?: number; eteint?: number; etat?: EtatFusee; nombre?: number; periode?: number };

export const OndesSon: React.FC<PropsOndesSon> = ({ f, force = 1, eteint = 0, etat, nombre = 5, periode = 36 }) => {
  const F = clamp01(force) * (1 - clamp01(eteint));
  if (F <= 0.01) return null;
  const c = etat ? transformFusee(etat).position : [FUSEE.x, 0, FUSEE.z];
  const E = clamp01(eteint);
  return (
    <group>
      {Array.from({ length: nombre }, (_, k) => {
        const u = (f / periode + k / nombre) % 1;
        const y = 1.5 + u * 50 * (1 - 0.6 * E);
        const r = 4.5 + 13 * u;
        const o = F * 0.85 * Math.min(1, u / 0.12) * (1 - u);
        const ep = (0.5 + 0.7 * (1 - u)) * (1 - 0.5 * E);
        return (
          <group key={k} position={[c[0], y, c[2]]}>
            <mesh rotation={[Math.PI / 2, 0, (k * Math.PI) / 8]} renderOrder={6}>
              <torusGeometry args={[r, ep, 4, 12]} />
              <meshBasicMaterial color="#a8d6ff" transparent opacity={o} depthWrite={false} fog={false} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, (k * Math.PI) / 8]} renderOrder={7}>
              <torusGeometry args={[r * 0.82, ep * 0.5, 4, 12]} />
              <meshBasicMaterial color="#d2ecff" transparent opacity={o * 0.6} depthWrite={false} fog={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
