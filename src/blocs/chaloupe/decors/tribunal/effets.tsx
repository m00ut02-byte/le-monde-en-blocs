import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { fbm, hash2 } from '../../../kit/noise';
import { matLumiere, matUni } from '../../../mccurdy/objets/ouest/bois';

// Effets de lumière du tribunal : rais de soleil poussiéreux (prismes additifs), chandelles, lustres, appliques.

let texRai: THREE.CanvasTexture | null = null;
/** dégradé le long du rai (u = travers, v = longueur : fort à la fenêtre, éteint au bout), grain de poussière */
function textureRai(): THREE.CanvasTexture {
  if (texRai) return texRai;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(64, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 64; x++) {
      const t = y / 127;
      const bord = Math.min(1, Math.min(x, 63 - x) / 10); // bords adoucis
      const fondu = Math.pow(1 - t, 1.3) * Math.min(1, t * 10 + 0.3);
      const grain = 0.65 + 0.35 * fbm(x / 7, y / 16, 17, 3) + 0.12 * (hash2(x, y, 4) - 0.5);
      const v = Math.max(0, Math.min(255, Math.round(255 * fondu * grain * bord)));
      const o = (y * 64 + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  texRai = new THREE.CanvasTexture(c);
  texRai.wrapS = THREE.RepeatWrapping;
  return texRai;
}

/**
 * Rai de lumière : prisme qui part d'une ouverture rectangulaire verticale dans le plan x = x0 (centre z, de y0 à y1,
 * demi-largeur `demi`) et file le long de `dir` (sens de la lumière) sur `longueur`. Faces additives, sans écriture
 * de profondeur ; le sol le coupe naturellement.
 */
export const Rai: React.FC<{ x0: number; z: number; y0: number; y1: number; demi: number; dir: V3; longueur: number; force?: number; couleur?: string; f?: number }> = ({
  x0, z, y0, y1, demi, dir, longueur, force = 1, couleur = '#ffd9a0', f = 0,
}) => {
  const geo = useMemo(() => {
    const n = Math.hypot(dir[0], dir[1], dir[2]);
    const d: V3 = [(dir[0] / n) * longueur, (dir[1] / n) * longueur, (dir[2] / n) * longueur];
    const coins: V3[] = [[x0, y0, z - demi], [x0, y0, z + demi], [x0, y1, z + demi], [x0, y1, z - demi]];
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
    let nv = 0;
    for (let k = 0; k < 4; k++) {
      const a = coins[k], b = coins[(k + 1) % 4];
      const e = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const nn = e.clone().cross(new THREE.Vector3(d[0], d[1], d[2])).normalize();
      for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [[b[0] + d[0], b[1] + d[1], b[2] + d[2]], 1, 1], [[a[0] + d[0], a[1] + d[1], a[2] + d[2]], 0, 1]] as [V3, number, number][]) {
        pos.push(p[0], p[1], p[2]);
        uv.push(u, v);
        nor.push(nn.x, nn.y, nn.z);
      }
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }, [x0, z, y0, y1, demi, dir, longueur]);
  // les faces vues par la tranche s'effacent (pas d'arête dure) : alpha ∝ |n · regard|
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { map: { value: textureRai() }, couleur: { value: new THREE.Color(couleur) }, opacite: { value: 0.2 }, decal: { value: new THREE.Vector2() } },
        vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
          void main() { vUv = uv; vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 couleur; uniform float opacite; uniform vec2 decal; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
          void main() { vec3 r = normalize(cameraPosition - vP); float face = pow(abs(dot(normalize(vN), r)), 1.6);
            float g = texture2D(map, vUv + decal).r * texture2D(map, vec2(vUv.x * 0.5 + 0.25, vUv.y)).r;
            gl_FragColor = vec4(couleur * g * opacite * face, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [couleur],
  );
  if (force <= 0.001) return null;
  mat.uniforms.opacite.value = 0.45 * force;
  (mat.uniforms.decal.value as THREE.Vector2).set(f * 0.0016, 0);
  return <mesh geometry={geo} material={mat} renderOrder={5} />;
};

/** une chandelle : cire, flamme qui vacille (étirement), halo ; `graine` décale le vacillement */
export const Chandelle: React.FC<{ at: V3; f: number; graine?: number; h?: number }> = ({ at, f, graine = 0, h = 0.16 }) => {
  const v = Math.sin(f * 0.7 + graine * 2.3) * 0.5 + Math.sin(f * 1.9 + graine) * 0.3;
  return (
    <group position={at}>
      <mesh position={[0, h / 2, 0]} material={matUni('#efe4cc', 0.7)}>
        <boxGeometry args={[0.035, h, 0.035]} />
      </mesh>
      <mesh position={[0.004 * v, h + 0.035, 0]} scale={[1 - 0.12 * v, 1 + 0.2 * v, 1 - 0.12 * v]} material={matLumiere(v > 0.2 ? '#fff0b0' : '#ffd27a')}>
        <boxGeometry args={[0.028, 0.06, 0.028]} />
      </mesh>
    </group>
  );
};

/** lustre : couronne de fer à `n` chandelles, chaîne jusqu'au plafond, vraie lumière chaude qui vacille */
export const Lustre: React.FC<{ at: V3; f: number; plafond: number; r?: number; n?: number; force?: number; graine?: number }> = ({ at, f, plafond, r = 0.75, n = 8, force = 1, graine = 0 }) => {
  const fer = matUni('#1e1a16', 0.55, 0.6);
  const vac = 0.9 + 0.06 * Math.sin(f * 0.8 + graine) + 0.04 * Math.sin(f * 2.1 + graine * 3);
  const bal = 0.012 * Math.sin(f * 0.05 + graine);
  return (
    <group position={[at[0], plafond, at[2]]} rotation={[bal, 0, bal * 0.6]}>
      <mesh position={[0, (at[1] - plafond) / 2, 0]} material={fer}>
        <boxGeometry args={[0.03, plafond - at[1], 0.03]} />
      </mesh>
      <group position={[0, at[1] - plafond, 0]}>
        {Array.from({ length: n }, (_, k) => {
          const a = (k / n) * Math.PI * 2;
          return (
            <group key={k}>
              <mesh position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[0, -a, 0]} material={fer}>
                <boxGeometry args={[0.06, 0.05, 2 * r * Math.sin(Math.PI / n) + 0.05]} />
              </mesh>
              <mesh position={[Math.cos(a) * r, 0.04, Math.sin(a) * r]} material={matUni('#b08a3a', 0.4, 0.7)}>
                <boxGeometry args={[0.07, 0.03, 0.07]} />
              </mesh>
              <Chandelle at={[Math.cos(a) * r, 0.055, Math.sin(a) * r]} f={f} graine={graine * 7 + k} />
            </group>
          );
        })}
        <mesh position={[0, 0.05, 0]} material={fer}>
          <boxGeometry args={[0.16, 0.16, 0.16]} />
        </mesh>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} position={[Math.cos(k * 1.571) * r * 0.5, 0.02, Math.sin(k * 1.571) * r * 0.5]} rotation={[0, -k * 1.571, 0]} material={fer}>
            <boxGeometry args={[r, 0.03, 0.03]} />
          </mesh>
        ))}
        <pointLight position={[0, 0.15, 0]} color="#ffb766" intensity={14 * force * vac} distance={11} decay={1.5} />
      </group>
    </group>
  );
};

/** chandelier de laiton à 3 branches posé (pupitre, table), petite lumière chaude */
export const Chandelier: React.FC<{ at: V3; f: number; graine?: number; force?: number }> = ({ at, f, graine = 0, force = 1 }) => {
  const laiton = matUni('#c89a44', 0.35, 0.75);
  const vac = 0.9 + 0.1 * Math.sin(f * 1.1 + graine * 1.7);
  return (
    <group position={at}>
      <mesh position={[0, 0.02, 0]} material={laiton}>
        <boxGeometry args={[0.16, 0.04, 0.16]} />
      </mesh>
      <mesh position={[0, 0.17, 0]} material={laiton}>
        <boxGeometry args={[0.035, 0.3, 0.035]} />
      </mesh>
      <mesh position={[0, 0.3, 0]} material={laiton}>
        <boxGeometry args={[0.32, 0.03, 0.035]} />
      </mesh>
      {[-0.15, 0, 0.15].map((x, k) => (
        <group key={k}>
          <mesh position={[x, k === 1 ? 0.35 : 0.33, 0]} material={laiton}>
            <boxGeometry args={[0.05, 0.03, 0.05]} />
          </mesh>
          <Chandelle at={[x, k === 1 ? 0.365 : 0.345, 0]} f={f} graine={graine * 3 + k} h={0.14} />
        </group>
      ))}
      <pointLight position={[0, 0.65, 0.25]} color="#ffb060" intensity={4.5 * force * vac} distance={5} decay={1.6} />
    </group>
  );
};

/** applique murale (bras de laiton, une chandelle, petite plaque réfléchissante) ; `normale` = direction vers la salle */
export const Applique: React.FC<{ at: V3; f: number; normale: V3; graine?: number; force?: number }> = ({ at, f, normale, graine = 0, force = 1 }) => {
  const laiton = matUni('#c89a44', 0.35, 0.75);
  const vac = 0.9 + 0.1 * Math.sin(f * 0.9 + graine * 2.9);
  const [nx, , nz] = normale;
  return (
    <group position={at}>
      <mesh material={laiton}>
        <boxGeometry args={[Math.abs(nx) > 0.5 ? 0.03 : 0.2, 0.3, Math.abs(nz) > 0.5 ? 0.03 : 0.2]} />
      </mesh>
      <mesh position={[nx * 0.12, -0.08, nz * 0.12]} material={laiton}>
        <boxGeometry args={[Math.abs(nx) > 0.5 ? 0.24 : 0.03, 0.03, Math.abs(nz) > 0.5 ? 0.24 : 0.03]} />
      </mesh>
      <Chandelle at={[nx * 0.22, -0.07, nz * 0.22]} f={f} graine={graine} h={0.14} />
      <pointLight position={[nx * 0.4, 0.15, nz * 0.4]} color="#ffb060" intensity={3.2 * force * vac} distance={4.5} decay={1.6} />
    </group>
  );
};
