import React from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { matLumiere, matUni } from '../../objets/ouest/bois';

// Petits éléments vivants des décors « ouest » : poussière dorée, lanterne qui vacille, corbeaux.

const matsPoussiere: THREE.MeshBasicMaterial[] = [];
/**
 * Poussière dorée en suspension : `n` petits cubes lumineux qui dérivent lentement (montée, ondulation) dans une
 * boîte centrée sur `centre`, demi-tailles `etendue`. Scintillement doux. Fonction pure de `f`.
 */
export const Poussiere: React.FC<{ centre: V3; etendue: V3; f: number; n?: number; couleur?: string; taille?: number; force?: number }> = ({
  centre, etendue, f, n = 70, couleur = '#ffd79a', taille = 0.03, force = 1,
}) => {
  const groupes = 4;
  for (let g = 0; g < groupes; g++) {
    if (!matsPoussiere[g]) matsPoussiere[g] = new THREE.MeshBasicMaterial({ color: couleur, transparent: true, depthWrite: false, toneMapped: false });
    matsPoussiere[g].color.set(couleur);
    matsPoussiere[g].opacity = force * (0.45 + 0.4 * (0.5 + 0.5 * Math.sin(f * 0.13 + g * 1.7)));
  }
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const u = (hash2(i, 1, 51) + f * (0.0018 + 0.0014 * hash2(i, 2, 51))) % 1;
        const x = centre[0] + (hash2(i, 3, 51) * 2 - 1) * etendue[0] + Math.sin(f * 0.031 + i) * 0.25;
        const y = centre[1] + (u * 2 - 1) * etendue[1];
        const z = centre[2] + (hash2(i, 4, 51) * 2 - 1) * etendue[2] + Math.cos(f * 0.027 + i * 1.3) * 0.25;
        const s = taille * (0.6 + 0.9 * hash2(i, 5, 51));
        return (
          <mesh key={i} position={[x, y, z]} rotation={[i, f * 0.02 + i, 0]} material={matsPoussiere[i % groupes]}>
            <boxGeometry args={[s, s, s]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Lanterne de shérif posée sur un piquet (origine au sol) : cage noire, verre ambré lumineux, vraie lumière qui vacille. */
export const Lanterne: React.FC<{ at: V3; f: number; graine?: number; piquet?: number; force?: number; portee?: number }> = ({
  at, f, graine = 0, piquet = 1.1, force = 1, portee = 9,
}) => {
  const vac = 0.82 + 0.1 * Math.sin(f * 0.9 + graine * 2.1) + 0.08 * Math.sin(f * 2.3 + graine);
  const noir = matUni('#1d1b1a', 0.6, 0.5);
  return (
    <group position={at}>
      {piquet > 0 ? (
        <mesh position={[0, piquet / 2, 0]} material={matUni('#4a3424', 0.9)} castShadow>
          <boxGeometry args={[0.07, piquet, 0.07]} />
        </mesh>
      ) : null}
      <group position={[0, piquet, 0]}>
        <mesh position={[0, 0.03, 0]} material={noir}>
          <boxGeometry args={[0.24, 0.06, 0.24]} />
        </mesh>
        <mesh position={[0, 0.2, 0]} material={matLumiere(vac > 0.88 ? '#ffd27a' : '#ffbe5c')}>
          <boxGeometry args={[0.17, 0.28, 0.17]} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], k) => (
          <mesh key={k} position={[a * 0.1, 0.2, b * 0.1]} material={noir}>
            <boxGeometry args={[0.03, 0.32, 0.03]} />
          </mesh>
        ))}
        <mesh position={[0, 0.39, 0]} material={noir}>
          <boxGeometry args={[0.2, 0.08, 0.2]} />
        </mesh>
        <mesh position={[0, 0.5, 0]} material={noir}>
          <boxGeometry args={[0.03, 0.14, 0.12]} />
        </mesh>
        <pointLight position={[0, 0.2, 0]} color="#ffb058" intensity={6 * force * vac} distance={portee} decay={1.6} />
      </group>
    </group>
  );
};

export type Corbeau = { at: V3; yaw: number };

/**
 * Corbeaux posés (tête qui pivote, petit sautillement) puis, selon `envol` 0…1, qui décollent chacun leur tour
 * (décalage 0,07), battent des ailes et s'éloignent en montant dans la direction `fuite`.
 */
export const Corbeaux: React.FC<{ liste: Corbeau[]; envol: number; f: number; fuite?: V3; taille?: number }> = ({ liste, envol, f, fuite = [0.3, 1, -0.5], taille = 1 }) => {
  const noir = matUni('#151417', 0.55), bec = matUni('#4a4540', 0.5), oeil = matLumiere('#d8c890');
  return (
    <group>
      {liste.map((c, i) => {
        const dep = i * 0.07;
        const u = Math.max(0, Math.min(1, (envol - dep) / 0.45));
        const vole = u > 0;
        const dir: V3 = [fuite[0] + (hash2(i, 1, 61) - 0.5) * 1.2, fuite[1] * (0.8 + 0.4 * hash2(i, 2, 61)), fuite[2] + (hash2(i, 3, 61) - 0.5) * 1.2];
        const d = 22 * u * u + 3 * u;
        const p: V3 = [c.at[0] + dir[0] * d, c.at[1] + dir[1] * d + Math.sin(u * 9) * 0.3 * u, c.at[2] + dir[2] * d];
        const cap = vole ? (Math.atan2(dir[0], dir[2]) * 180) / Math.PI : c.yaw;
        const bat = vole ? Math.sin(f * 1.3 + i * 1.9) * 60 : 0;
        const tete = vole ? 0 : Math.sin(Math.floor((f + i * 17) / 23) * 2.3) * 40;
        const saut = vole ? 0 : Math.max(0, Math.sin((f + i * 31) * 0.21)) > 0.97 ? 0.05 : 0;
        const tangage = vole ? -18 : 0;
        return (
          <group key={i} position={[p[0], p[1] + saut, p[2]]} rotation={[0, (cap * Math.PI) / 180, 0]} scale={taille}>
            <group rotation={[(tangage * Math.PI) / 180, 0, 0]}>
              <mesh position={[0, 0.16, 0]} material={noir} castShadow>
                <boxGeometry args={[0.18, 0.18, 0.34]} />
              </mesh>
              <mesh position={[0, 0.12, -0.24]} rotation={[0.35, 0, 0]} material={noir}>
                <boxGeometry args={[0.12, 0.04, 0.18]} />
              </mesh>
              <group position={[0, 0.27, 0.14]} rotation={[0, (tete * Math.PI) / 180, 0]}>
                <mesh material={noir}>
                  <boxGeometry args={[0.14, 0.13, 0.14]} />
                </mesh>
                <mesh position={[0, -0.01, 0.11]} material={bec}>
                  <boxGeometry args={[0.05, 0.04, 0.1]} />
                </mesh>
                {[1, -1].map((s) => (
                  <mesh key={s} position={[s * 0.071, 0.02, 0.03]} material={oeil}>
                    <boxGeometry args={[0.01, 0.025, 0.025]} />
                  </mesh>
                ))}
              </group>
              {[1, -1].map((s) => (
                <group key={s} position={[s * 0.09, 0.22, 0]} rotation={[0, 0, (s * (vole ? bat : 8) * Math.PI) / 180]}>
                  <mesh position={[s * (vole ? 0.2 : 0.02), 0, -0.02]} material={noir}>
                    <boxGeometry args={vole ? [0.4, 0.02, 0.22] : [0.03, 0.12, 0.3]} />
                  </mesh>
                </group>
              ))}
              {!vole
                ? [1, -1].map((s) => (
                    <mesh key={s} position={[s * 0.05, 0.03, 0.02]} material={bec}>
                      <boxGeometry args={[0.02, 0.07, 0.02]} />
                    </mesh>
                  ))
                : null}
            </group>
          </group>
        );
      })}
    </group>
  );
};
