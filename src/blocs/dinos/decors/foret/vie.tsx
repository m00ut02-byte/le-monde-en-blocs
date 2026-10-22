import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';

// La petite vie de la forêt : rais de lumière, poussière dorée qui flotte dedans, libellules, lucioles (nuit),
// nappes de brume basse (matin). Tout est piloté par le temps `t` (secondes) : rien d'aléatoire d'une image à l'autre.

const BASES_RAIS: [number, number, number][] = [
  [-2.5, -3, 0.9], [3, -6.5, 1.2], [-6.5, -1, 0.7], [1.2, 4.5, 0.8], [6.5, 2.5, 1.1], [-0.5, -9.5, 1.4], [-4.5, 7, 0.9], [9, -9, 1.3], [-10, -6, 1.2], [12, 6, 1.5],
];

let matRais: THREE.ShaderMaterial | null = null;
function matiereRais(): THREE.ShaderMaterial {
  matRais ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { couleur: { value: new THREE.Color() }, force: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vU;
      void main() {
        vU = uv.y;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 couleur; uniform float force;
      varying vec3 vN; varying vec3 vV; varying float vU;
      void main() {
        float bord = pow(abs(dot(normalize(vN), normalize(vV))), 3.0);
        float fondu = smoothstep(0.0, 0.08, vU) * (1.0 - smoothstep(0.35, 1.0, vU));
        gl_FragColor = vec4(couleur * bord * fondu * force, 1.0);
      }`,
  });
  return matRais;
}

/** Rais de lumière : cylindres additifs, orientés vers la source (soleil ou lune). */
export const Rais: React.FC<{ dir: V3; couleur: string; force: number; t: number }> = ({ dir, couleur, force, t }) => {
  const mat = matiereRais();
  mat.uniforms.couleur.value.set(couleur);
  mat.uniforms.force.value = 0.05 * force;
  const d = new THREE.Vector3(...dir).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const L = 40;
  if (force <= 0.001) return null;
  return (
    <group>
      {BASES_RAIS.map(([x, z, r], i) => {
        const pulse = 0.75 + 0.25 * Math.sin(t * 0.6 + i * 1.7);
        return (
          <mesh key={i} position={[x + d.x * L * 0.5, d.y * L * 0.5, z + d.z * L * 0.5]} quaternion={quat} material={mat} renderOrder={3} scale={[pulse, 1, pulse]}>
            <cylinderGeometry args={[r * 0.75, r * 0.9, L, 18, 1, true]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Poussière dorée qui flotte dans les rais (points additifs). */
export const Poussiere: React.FC<{ dir: V3; couleur: string; force: number; t: number }> = ({ dir, couleur, force, t }) => {
  const N = 520;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.PointsMaterial({ size: 0.03, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), []);
  if (force <= 0.001) return null;
  mat.color.set(couleur).multiplyScalar(1.6);
  mat.opacity = 0.85 * force;
  const d = new THREE.Vector3(...dir).normalize();
  const a = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < N; i++) {
    const [bx, bz, r] = BASES_RAIS[i % BASES_RAIS.length];
    const u = hash2(i, 1, 1701) * 7;
    const ang = hash2(i, 2, 1701) * Math.PI * 2, rr = Math.sqrt(hash2(i, 3, 1701)) * r * 0.9;
    const ph = hash2(i, 4, 1701) * 20;
    a.setXYZ(
      i,
      bx + d.x * u + Math.cos(ang) * rr + Math.sin(t * 0.21 + ph) * 0.25,
      0.2 + d.y * u + Math.sin(t * 0.17 + ph * 1.3) * 0.18 + ((t * 0.04 + ph) % 1) * 0.3,
      bz + d.z * u + Math.sin(ang) * rr + Math.cos(t * 0.19 + ph) * 0.25,
    );
  }
  a.needsUpdate = true;
  return <points geometry={geo} material={mat} renderOrder={4} frustumCulled={false} />;
};

const CORPS = ['#1f8a96', '#2a6ab0', '#b0452a', '#3a9a5a', '#1f7aa0'];
/** Libellules du Crétacé : elles patrouillent la clairière, ailes qui vibrent. */
export const Libellules: React.FC<{ t: number; nombre?: number }> = ({ t, nombre = 5 }) => (
  <group>
    {Array.from({ length: nombre }, (_, i) => {
      const c: V3 = [-3 + hash2(i, 1, 1711) * 7, 1.1 + hash2(i, 2, 1711) * 1.4, -6 + hash2(i, 3, 1711) * 10];
      const s = 0.55 + hash2(i, 4, 1711) * 0.4;
      // vol saccadé : glisse, s'arrête, repart
      const k = t * s + i * 3.7;
      const tt = Math.floor(k) + Math.min(1, (k % 1) * 2.2);
      const p: V3 = [c[0] + Math.sin(tt * 1.3 + i) * 2.6, c[1] + Math.sin(tt * 2.1 + i * 2) * 0.35, c[2] + Math.cos(tt * 0.9 + i * 1.4) * 2.2];
      const vx = Math.cos(tt * 1.3 + i) * 1.3, vz = -Math.sin(tt * 0.9 + i * 1.4) * 0.9;
      const lacet = Math.atan2(vx, vz);
      const ail = Math.sin(t * 30 * 2.3 + i) * 0.5;
      const col = CORPS[i % CORPS.length];
      return (
        <group key={i} position={p} rotation={[0, lacet, 0]} scale={1.15}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.022, 0.022, 0.14]} />
            <meshStandardMaterial color={col} roughness={0.35} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.004, 0.08]}>
            <boxGeometry args={[0.034, 0.03, 0.03]} />
            <meshStandardMaterial color="#1c2a2a" roughness={0.3} />
          </mesh>
          {[-1, 1].map((cote) =>
            [0.035, 0.0].map((zz, j) => (
              <mesh key={`${cote}${j}`} position={[cote * 0.002, 0.012, zz]} rotation={[0, 0, cote * (ail + (j ? 0.2 : 0))]}>
                <mesh position={[cote * 0.055, 0, 0]}>
                  <boxGeometry args={[0.1, 0.003, 0.026]} />
                  <meshStandardMaterial color="#dfeaf0" transparent opacity={0.55} roughness={0.2} depthWrite={false} />
                </mesh>
              </mesh>
            )),
          )}
        </group>
      );
    })}
  </group>
);

/** Lucioles (nuit) : petites lueurs vert-jaune qui clignotent dans les fougères autour de la clairière. */
export const Lucioles: React.FC<{ t: number; force: number }> = ({ t, force }) => {
  if (force <= 0.001) return null;
  return (
    <group>
      {Array.from({ length: 46 }, (_, i) => {
        const a = hash2(i, 1, 1721) * Math.PI * 2, R = 4 + hash2(i, 2, 1721) * 9;
        const x = 0.5 + Math.cos(a) * R + Math.sin(t * 0.3 + i) * 0.4, z = 1 + Math.sin(a) * R + Math.cos(t * 0.25 + i * 2) * 0.4;
        const y = 0.3 + hash2(i, 3, 1721) * 2 + Math.sin(t * 0.5 + i) * 0.2;
        const on = Math.max(0, Math.sin(t * (0.8 + hash2(i, 4, 1721)) + i * 2.1));
        const s = 0.025 + 0.02 * on;
        return (
          <mesh key={i} position={[x, y, z]} scale={s}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color={new THREE.Color('#d6ff7a').multiplyScalar(1 + 3 * on * force)} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};

let texBrume: THREE.CanvasTexture | null = null;
function textureBrume(): THREE.CanvasTexture {
  if (texBrume) return texBrume;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      // bruit périodique (tuilable) : somme de sinus déphasés + bruit de valeur sur un tore
      const u = (x / N) * Math.PI * 2, v = (y / N) * Math.PI * 2;
      let n = 0.5 + 0.18 * Math.sin(u * 2 + Math.sin(v * 3) * 0.8) + 0.14 * Math.sin(v * 2 + Math.cos(u * 3) * 1.1) + 0.1 * Math.sin((u + v) * 3);
      n += (vnoise(Math.cos(u) * 3 + 10, Math.sin(v) * 3 + Math.sin(u) * 2, 1731) - 0.5) * 0.4;
      const a = Math.max(0, Math.min(1, (n - 0.3) * 1.6));
      const o = (y * N + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(a * 255);
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  texBrume = new THREE.CanvasTexture(c);
  texBrume.wrapS = texBrume.wrapT = THREE.RepeatWrapping;
  texBrume.repeat.set(7, 7);
  return texBrume;
}

const NAPPES = [0.27, 0.63, 1.07, 1.61, 2.43];
/** Brume basse : nappes horizontales transparentes qui dérivent (hauteurs choisies hors des multiples de 25 cm). */
export const BrumeBasse: React.FC<{ couleur: string; force: number; t: number }> = ({ couleur, force, t }) => {
  const mats = useMemo(
    () =>
      NAPPES.map(() => {
        const tx = textureBrume().clone();
        tx.needsUpdate = true;
        return new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaMap: tx });
      }),
    [],
  );
  if (force <= 0.001) return null;
  return (
    <group>
      {NAPPES.map((y, i) => {
        const m = mats[i];
        m.alphaMap!.offset.set(t * 0.004 * (i % 2 ? 1 : -0.7) + i * 0.37, t * 0.0025 + i * 0.21);
        m.color.set(couleur);
        m.opacity = force * [0.34, 0.22, 0.13, 0.07, 0.04][i];
        return (
          <mesh key={i} position={[0, y, -4]} rotation={[-Math.PI / 2, 0, 0]} material={m} renderOrder={2}>
            <planeGeometry args={[150, 150]} />
          </mesh>
        );
      })}
    </group>
  );
};
