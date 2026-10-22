import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Look } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { matUni } from '../../mccurdy/objets/ouest/bois';
import { Poussiere } from '../../mccurdy/decors/ouest/elements';

// LE TIRAGE AU SORT IMAGINAIRE (S12, sur « tirer au sort ») : un haut-de-forme retourné sur une table sombre, plein
// de petits papiers pliés ; une main (manche de redingote, manchette blanche) descend, en pince un et le remonte
// vers la caméra. Studio noir « imaginaire » : un halo chaud derrière, une douche de lumière dessus.
// Repère : fond du chapeau posé à l'origine sur la table (y = 0), bord du chapeau à y = 0,2 ; la caméra regarde −Z.

export const LOOK_TIRAGE: Look = {
  sunDir: soleil(25, 62),
  sunColor: '#ffd8a8',
  sunIntensity: 2.6,
  skyLight: '#6a5a6e',
  groundLight: '#1a1210',
  hemiIntensity: 0.32,
  horizon: '#140e0c',
  zenith: '#080608',
  fog: '#0c0808',
  fogNear: 2.5,
  fogFar: 7,
  exposure: 1.15,
  bloom: 0.7,
  vignette: 0.72,
  saturation: 0,
  contrast: 0.12,
};

/** caméra conseillée (le chapeau entre y ≈ 800 et 1100 px, la main qui remonte vers y ≈ 550) et sa fin (léger avancé) */
export const CAMERA_TIRAGE: Cam = { pos: [0.05, 0.6, 1.05], target: [0, 0.27, 0], fov: 46, bokeh: 0.35 };
export const CAMERA_TIRAGE_FIN: Cam = { pos: [0.02, 0.56, 0.9], target: [0, 0.32, 0], fov: 44, bokeh: 0.35 };
/** zone d'ombres pour le Stage */
export const OMBRES_TIRAGE = { shadowSize: 1.2, shadowCenter: [0, 0.2, 0] as V3 };

const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let texHalo: THREE.CanvasTexture | null = null;
function textureHalo(): THREE.CanvasTexture {
  if (texHalo) return texHalo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  texHalo = new THREE.CanvasTexture(c);
  return texHalo;
}

/** un petit papier plié en deux (V ouvert), centré à l'origine */
const Papier: React.FC<{ couleur: string; ouvert?: number; clair?: boolean }> = ({ couleur, ouvert = 0.35, clair }) => {
  const m = clair ? matUni(couleur, 0.9, 0, '#fff0d0', 0.35) : matUni(couleur, 0.9);
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.022 * Math.cos(ouvert), 0.022 * Math.sin(ouvert) * 0.5, 0]} rotation={[0, 0, s * ouvert]} material={m}>
          <boxGeometry args={[0.045, 0.004, 0.034]} />
        </mesh>
      ))}
    </group>
  );
};

const PAPIERS = Array.from({ length: 30 }, (_, k) => {
  const a = k === 0 ? 0 : hash2(k, 1, 21) * Math.PI * 2, r = k === 0 ? 0 : 0.095 * Math.sqrt(hash2(k, 2, 21));
  return {
    p: [Math.cos(a) * r, 0.155 + 0.035 * hash2(k, 3, 21) + (k === 0 ? 0.03 : 0), Math.sin(a) * r] as V3,
    rot: [hash2(k, 4, 21) * 0.5 - 0.25, hash2(k, 5, 21) * 6.28, hash2(k, 6, 21) * 0.5 - 0.25] as V3,
    c: ['#efe6d0', '#e6dcc2', '#f4ecd8', '#ddd2b8'][k % 4],
  };
});

export type PropsTirage = {
  /** 0…1 : la main descend (0 → 0,35), pince un papier (0,35 → 0,5), le remonte vers la caméra (0,5 → 1) */
  pioche: number;
  f?: number;
  /** table, halo, poussière et lumières du studio (défaut true) */
  studio?: boolean;
};

export const ChapeauTirage: React.FC<PropsTirage> = ({ pioche, f = 0, studio = true }) => {
  const feutre = matUni('#241e26', 0.5);
  const dedans = matUni('#4a3628', 1);
  const ruban = matUni('#8a2a2c', 0.45);
  const manche = matUni('#2a2228', 0.85);
  const peau = matUni('#e2ae88', 0.8);
  const halo = useMemo(
    () => new THREE.MeshBasicMaterial({ map: textureHalo(), color: '#ffb46a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }),
    [],
  );
  halo.opacity = 0.55 + 0.05 * Math.sin(f * 0.07);
  // trajectoire de la main : descente avec anticipation, pince, remontée avec léger dépassement
  const desc = lisse(0, 0.35, pioche), pince = lisse(0.35, 0.48, pioche), mont = lisse(0.5, 0.92, pioche);
  const depasse = pioche > 0.92 ? 0.012 * Math.sin(((pioche - 0.92) / 0.08) * Math.PI) : 0;
  const yMain = 0.82 - 0.6 * desc + 0.05 * Math.sin(Math.min(1, pioche / 0.12) * Math.PI) * (1 - desc) - 0.015 * pince + 0.22 * mont + depasse;
  const zMain = 0.02 + 0.12 * mont;
  const inclin = -0.25 * mont; // le poignet tourne le papier vers la caméra
  const doigts = 0.4 - 0.36 * pince; // écartement pouce-index
  const tient = pioche >= 0.42;
  return (
    <group>
      {/* le chapeau retourné (fond sur la table) */}
      <mesh position={[0, 0.1, 0]} material={feutre} castShadow receiveShadow>
        <cylinderGeometry args={[0.135, 0.128, 0.2, 12, 1, true]} />
      </mesh>
      <mesh position={[0, 0.1, 0]} material={dedans}>
        <cylinderGeometry args={[0.125, 0.118, 0.199, 12, 1, true]} />
      </mesh>
      <mesh position={[0, 0.005, 0]} material={feutre} receiveShadow>
        <cylinderGeometry args={[0.128, 0.128, 0.01, 12]} />
      </mesh>
      <mesh position={[0, 0.172, 0]} material={ruban}>
        <cylinderGeometry args={[0.138, 0.137, 0.035, 12, 1, true]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]} material={feutre} castShadow receiveShadow>
        <ringGeometry args={[0.13, 0.23, 12, 1]} />
      </mesh>
      <mesh position={[0, 0.197, 0]} rotation={[Math.PI / 2, 0, 0]} material={feutre}>
        <ringGeometry args={[0.13, 0.23, 12, 1]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} material={feutre}>
        <cylinderGeometry args={[0.23, 0.23, 0.012, 12, 1, true]} />
      </mesh>
      <mesh position={[0, 0.15, 0]} material={matUni('#9a8466', 1)}>
        <cylinderGeometry args={[0.122, 0.122, 0.01, 12]} />
      </mesh>
      <mesh position={[0, 0.207, 0]} material={matUni('#3a2c26', 0.3, 0.2, '#ffb870', 0.9)}>
        <cylinderGeometry args={[0.233, 0.233, 0.006, 24, 1, true]} />
      </mesh>
      <mesh position={[0, 0.2065, 0]} rotation={[-Math.PI / 2, 0, 0]} material={matUni('#3a2c26', 0.3, 0.2, '#ffb870', 0.6)}>
        <ringGeometry args={[0.215, 0.232, 24, 1]} />
      </mesh>
      <mesh position={[0, 0.172, 0.139]} material={matUni('#c89a44', 0.35, 0.75)}>
        <boxGeometry args={[0.035, 0.03, 0.006]} />
      </mesh>
      <pointLight position={[0, 0.32, 0.05]} color="#ffe2b0" intensity={0.35} distance={0.5} decay={1.5} />
      {/* papiers pliés (le n° 0 part avec la main) */}
      {PAPIERS.map((q, k) =>
        k === 0 && tient ? null : (
          <group key={k} position={q.p} rotation={q.rot}>
            <Papier couleur={q.c} ouvert={0.3 + 0.2 * hash2(k, 7, 21)} clair={k === 0} />
          </group>
        ),
      )}
      {/* la main : paume, trois doigts repliés, pouce et index qui pincent le papier tourné vers la caméra */}
      <group position={[0, yMain, zMain]} rotation={[inclin, 0, 0]}>
        <mesh position={[0, 0.45, 0]} material={manche} castShadow>
          <boxGeometry args={[0.12, 0.62, 0.12]} />
        </mesh>
        <mesh position={[0, 0.125, 0]} material={matUni('#efe8da', 0.8)}>
          <boxGeometry args={[0.105, 0.04, 0.105]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} material={peau} castShadow>
          <boxGeometry args={[0.085, 0.09, 0.05]} />
        </mesh>
        {[-0.022, 0, 0.022].map((x, k) => (
          <mesh key={k} position={[x + 0.012, 0.012, -0.018]} material={peau}>
            <boxGeometry args={[0.02, 0.035, 0.035]} />
          </mesh>
        ))}
        {/* index (côté +X) et pouce (côté −X) : ils se rejoignent au bout quand doigts → 0,05 */}
        <group position={[0.03, 0.02, 0.012]} rotation={[0, 0, -0.2 + doigts * 0.8]}>
          <mesh position={[0, -0.04, 0]} material={peau} castShadow>
            <boxGeometry args={[0.022, 0.08, 0.024]} />
          </mesh>
        </group>
        <group position={[-0.042, 0.03, 0.012]} rotation={[0, 0, 0.5 - doigts * 1.5]}>
          <mesh position={[0, -0.035, 0]} material={peau} castShadow>
            <boxGeometry args={[0.024, 0.07, 0.026]} />
          </mesh>
        </group>
        {tient ? (
          <group position={[0.002, -0.067, 0.014]} rotation={[-0.12 * mont, 0.15 * (1 - mont), 0]}>
            {[-1, 1].map((sg) => (
              <group key={sg} rotation={[0, sg * (0.45 - 0.25 * mont), 0]}>
                <mesh position={[sg * 0.017, 0, 0]} material={matUni('#fffaf0', 0.9, 0, '#fff0d0', 0.35)}>
                  <boxGeometry args={[0.034, 0.05, 0.003]} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0.024, 0]} material={matUni('#d8ccb0', 0.9)}>
              <boxGeometry args={[0.004, 0.003, 0.004]} />
            </mesh>
          </group>
        ) : null}
      </group>
      {studio ? (
        <>
          {/* table ronde de velours sombre, halo derrière, douche de lumière */}
          <mesh position={[0, -0.03, 0]} material={matUni('#2a1c1a', 0.95)} receiveShadow>
            <cylinderGeometry args={[0.62, 0.62, 0.06, 16]} />
          </mesh>
          <mesh position={[0, -0.03, 0]} material={matUni('#4a3418', 0.5, 0.6)}>
            <cylinderGeometry args={[0.625, 0.625, 0.02, 16]} />
          </mesh>
          <mesh position={[0, 0.34, -0.9]} material={halo} renderOrder={2}>
            <planeGeometry args={[1.9, 1.9]} />
          </mesh>
          <Poussiere centre={[0, 0.5, -0.3]} etendue={[0.5, 0.45, 0.3]} f={f} n={40} taille={0.008} couleur="#ffd8a0" force={0.8} />
          <pointLight position={[0.0, 0.9, 0.25]} color="#ffcf98" intensity={1.1} distance={2.5} decay={1.4} />
          <pointLight position={[-0.4, 0.35, -0.5]} color="#ff9a50" intensity={1.2} distance={1.6} decay={1.4} />
        </>
      ) : null}
    </group>
  );
};
