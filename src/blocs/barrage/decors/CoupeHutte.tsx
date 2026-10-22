import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Look } from '../../kit/Stage';
import { defaultTint, worldMaterials } from '../../kit/World';
import { B, buildMeshes, Grid } from '../../kit/voxel';
import { getAtlas, tileUV, TileName } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { AUTOMNE, HIVER, mixLook, soleil } from '../../kit/saisons';
import { E } from '../../../anim/motion';
import { tex } from './matieres';
import { CHAMBRE, COUPE, getCoupe } from './coupe';

// Décor S08 : la coupe du lac de castors (voir coupe.ts pour la construction et les emplacements).
// Automne → hiver : les trembles perdent leurs feuilles, la neige tombe et se pose (couche épaisse
// visible dans la tranche), la glace se forme bloc par bloc depuis les rives ; l'entrée du tunnel
// reste sous la glace. Sous la surface, l'eau de la tranche est bleutée (profondeur, caustiques, rayons).

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const sm = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ——— Lumière ———
// Soleil de face, venant de la gauche : la tranche (+Z) est éclairée, la berge de gauche aussi,
// la chambre reçoit un peu de lumière rasante. Neige / glace / feuillage du kit désactivés :
// la coupe les dessine elle-même (sinon le kit mettrait de la neige sur le plancher de la chambre).
const SANS_KIT = { neige: 0, glace: 0, feuillage: 1 };
export const LOOK_COUPE_AUTOMNE: Look = {
  ...AUTOMNE,
  ...SANS_KIT,
  sunDir: soleil(-38, 34),
  sunIntensity: 2.5,
  hemiIntensity: 0.62,
  fogNear: 160,
  fogFar: 600,
  vignette: 0.48,
};
export const LOOK_COUPE_HIVER: Look = {
  ...HIVER,
  ...SANS_KIT,
  sunDir: soleil(-30, 26),
  sunIntensity: 2.1,
  hemiIntensity: 0.75,
  fogNear: 140,
  fogFar: 520,
  vignette: 0.48,
};
/** Ambiance de la coupe pour un passage automne (0) → hiver (1). */
export const lookCoupe = (hiver: number): Look => mixLook(LOOK_COUPE_AUTOMNE, LOOK_COUPE_HIVER, hiver);
/** Réglages d'ombre conseillés pour <Stage>. */
export const OMBRES_COUPE = { shadowSize: 34, shadowCenter: [COUPE.HX + 4, 14, COUPE.HZ - 8] as [number, number, number] };

// ——— Eau de la coupe : shader dédié (la tranche d'eau se lit comme un aquarium) ———
const EAU_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;
const EAU_FRAG = /* glsl */ `
uniform float uSurf;
uniform float uT;
uniform float uHiver;
uniform float uVoile;
varying vec3 vW;
varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_fragment>
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  #include <logdepthbuf_fragment>
  vec3 c;
  float a;
  if (vN.y > 0.5 && uVoile < 0.5) {
    // surface : sarcelle, reflets pixel du soleil
    vec2 q = floor(vW.xz * 8.0);
    float w = h21(q + floor(uT * 4.0));
    float lointain = smoothstep(26.0, 4.0, vW.z);
    c = mix(vec3(0.04, 0.15, 0.18), vec3(0.09, 0.22, 0.27), 0.5 + 0.5 * sin(vW.x * 0.7 + vW.z * 0.4 + uT));
    c = mix(c, vec3(0.22, 0.27, 0.30), lointain * 0.4);
    c += vec3(1.0, 0.8, 0.5) * step(0.996, w) * 1.2 * (1.0 - uHiver);
    a = 0.86;
  } else {
    // tranche : clair sous la surface, bleu profond vers le fond
    float d = max(0.0, uSurf - vW.y);
    vec3 haut = mix(vec3(0.10, 0.36, 0.40), vec3(0.08, 0.22, 0.32), uHiver);
    vec3 bas = mix(vec3(0.012, 0.05, 0.11), vec3(0.008, 0.03, 0.08), uHiver);
    float k = 1.0 - exp(-d / 3.2);
    c = mix(haut, bas, k);
    vec2 p = floor(vec2(vW.x + vW.z, vW.y) * 8.0) / 8.0;
    // caustiques (lumière dansante) juste sous la surface — très atténuées sous la glace
    // (v3 : plus faibles et plus près de la surface : floutées, elles faisaient « pluie » sur toute la hauteur)
    float ca = sin(p.x * 3.1 + uT * 1.7 + sin(p.y * 2.3 + uT)) * sin(p.x * 1.7 - p.y * 2.9 - uT * 1.3);
    c += vec3(0.14, 0.24, 0.22) * smoothstep(0.55, 0.95, ca) * exp(-d / 1.4) * (1.0 - 0.8 * uHiver);
    // rayons obliques qui descendent
    float s = p.x + p.y * 0.5;
    float r = sin(s * 0.8 + 1.3) * sin(s * 0.33 + uT * 0.25);
    c += vec3(0.035, 0.07, 0.07) * smoothstep(0.35, 1.0, r) * exp(-d / 8.0) * (1.0 - 0.6 * uHiver);
    // ligne claire juste sous la surface (ménisque)
    c += vec3(0.35, 0.55, 0.55) * smoothstep(0.25, 0.0, d) * (1.0 - uHiver);
    a = mix(0.5, 0.9, k);
    // voile sur les coupes des solides immergés (fond, base de la hutte, parois du tunnel)
    if (uVoile > 0.5) a = mix(0.14, 0.4, k);
    // eau du tunnel : plus sombre (on lit un couloir creusé dans la hutte)
    if (uVoile > 1.5) { c = mix(c, vec3(0.004, 0.022, 0.05), 0.8); a = 0.72; }
  }
  gl_FragColor = vec4(c, a);
}`;

const matsEau: THREE.ShaderMaterial[] = [];
/** 0 : eau (surface + tranche) ; 1 : voile bleuté sur les coupes des solides immergés ; 2 : assombrit l'eau du tunnel. */
function materiauEau(voile: 0 | 1 | 2) {
  matsEau[voile] ??= new THREE.ShaderMaterial({
    vertexShader: EAU_VERT,
    fragmentShader: EAU_FRAG,
    uniforms: { uSurf: { value: COUPE.surface }, uT: { value: 0 }, uHiver: { value: 0 }, uVoile: { value: voile } },
    transparent: true,
    depthWrite: false,
  });
  return matsEau[voile];
}

// Maillage propre à la coupe : l'eau n'est PAS abaissée (sinon la tranche d'eau est zébrée d'un
// interstice de 0,125 bloc à chaque rangée).
let maillage: { solid: THREE.BufferGeometry; water: THREE.BufferGeometry; voile: THREE.BufferGeometry; tunnel: THREE.BufferGeometry } | null = null;
function maillageCoupe(g: Grid) {
  if (maillage) return maillage;
  const { bordCreux, creux } = getCoupe();
  // les parois des creux (chambre, tunnel) sont assombries : on lit un vide dans la coupe
  const tint = (x: number, y: number, z: number, id: number) => {
    let t = defaultTint!(x, y, z, id);
    if (id === B.stone || id === B.gravel) t *= 0.72; // socle rocheux moins clair
    return bordCreux[x + COUPE.sx * (z + COUPE.sz * y)] ? t * 0.4 : t;
  };
  const m = buildMeshes(g, { tint, waterDrop: 0 });
  // voile : un carré devant chaque coupe de solide immergé proche de l'eau
  const pos: number[] = [];
  const posT: number[] = [];
  const z = COUPE.sz + 0.004;
  const zc = COUPE.sz - 1;
  const eauPres = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (g.get(x + dx, y + dy, zc) === B.water) return true;
    return false;
  };
  for (let y = 0; y < COUPE.EAU; y++)
    for (let x = 0; x < COUPE.sx; x++) {
      const v = g.get(x, y, zc);
      if (v === B.water && creux[x + COUPE.sx * (zc + COUPE.sz * y)]) posT.push(x, y, z, x + 1, y, z, x + 1, y + 1, z, x, y, z, x + 1, y + 1, z, x, y + 1, z);
      if (!v || v === B.water || !eauPres(x, y)) continue;
      pos.push(x, y, z, x + 1, y, z, x + 1, y + 1, z, x, y, z, x + 1, y + 1, z, x, y + 1, z);
    }
  const voile = new THREE.BufferGeometry();
  voile.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  voile.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  const tunnel = new THREE.BufferGeometry();
  tunnel.setAttribute('position', new THREE.Float32BufferAttribute(posT, 3));
  tunnel.setAttribute('normal', new THREE.Float32BufferAttribute(posT.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  maillage = { solid: m.solid, water: m.water, voile, tunnel };
  return maillage;
}

// ——— Pavés texturés d'une tuile de l'atlas (bâtons, feuilles) ———
const geoTuiles = new Map<string, THREE.BoxGeometry>();
function boiteTuile(tuile: TileName): THREE.BoxGeometry {
  let g = geoTuiles.get(tuile);
  if (g) return g;
  g = new THREE.BoxGeometry(1, 1, 1);
  const [u0, v0, u1, v1] = tileUV(tuile);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + (1 - uv.getY(i)) * (v1 - v0));
  uv.needsUpdate = true;
  geoTuiles.set(tuile, g);
  return g;
}
const matsAtlas = new Map<string, THREE.MeshStandardMaterial>();
function matAtlas(teinte: string) {
  let m = matsAtlas.get(teinte);
  if (!m) matsAtlas.set(teinte, (m = new THREE.MeshStandardMaterial({ map: getAtlas(), color: teinte, roughness: 0.9, metalness: 0 })));
  return m;
}

const tmp = new THREE.Object3D();
const DEG = Math.PI / 180;

/** Bâtons de la réserve et brindilles de la hutte (statiques). */
const Batons: React.FC = () => {
  const { batons } = getCoupe();
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    batons.forEach((b, i) => {
      tmp.position.set(...b.at);
      tmp.rotation.set(b.rot[0] * DEG, b.rot[1] * DEG, b.rot[2] * DEG, 'YXZ');
      tmp.scale.set(b.ep, b.long, b.ep);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [batons]);
  return <instancedMesh ref={ref} args={[boiteTuile('sticksA'), matAtlas('#f2e2c8'), batons.length]} castShadow receiveShadow frustumCulled={false} />;
};

/** Feuilles des trembles : en place à l'automne, elles tombent une à une au début du passage à l'hiver. */
const Feuilles: React.FC<{ f: number; hiver: number }> = ({ f, hiver }) => {
  const { feuilles } = getCoupe();
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    feuilles.forEach((p, i) => {
      const t0 = 0.02 + hash2(i, 1, 50) * 0.42;
      const u = clamp01((hiver - t0) / 0.22);
      const vent = Math.sin(f * 0.11 + i * 1.7) * 0.04;
      if (u >= 1) {
        tmp.scale.set(0, 0, 0);
      } else if (u <= 0) {
        tmp.position.set(p[0] + vent, p[1], p[2]);
        tmp.rotation.set(0, 0, vent);
        tmp.scale.set(1, 1, 1);
      } else {
        // décroche, rapetisse en « feuille » et tombe en tournoyant
        const s = 1 - 0.72 * sm(0, 0.25, u);
        tmp.position.set(p[0] + Math.sin(u * 9 + i) * 0.6 * u, p[1] - 7.5 * u * u - 0.6 * u, p[2] + Math.cos(u * 7 + i) * 0.4 * u);
        tmp.rotation.set(u * 6 + i, u * 4, u * 5);
        const fin = 1 - sm(0.8, 1, u);
        tmp.scale.set(s * fin, s * fin * 0.35 + 0.65 * s * fin * (1 - sm(0, 0.25, u)), s * fin);
      }
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[boiteTuile('aspen'), matAtlas('#ffffff'), feuilles.length]} castShadow receiveShadow frustumCulled={false} />;
};

/** Couche de neige posée sur les dessus (épaisseur visible dans la tranche). */
const EP_NEIGE = 0.32;
const Neige: React.FC<{ hiver: number }> = ({ hiver }) => {
  const { neige } = getCoupe();
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex('neige'), roughness: 0.75, metalness: 0, envMapIntensity: 0.4 }), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    neige.forEach((c, i) => {
      const p = E.out(clamp01((hiver - c.t) / 0.22));
      tmp.position.set(c.x + 0.5, c.y + (EP_NEIGE * p) / 2 - 0.001, c.z + 0.5);
      tmp.rotation.set(0, 0, 0);
      const s = p > 0 ? 1.002 : 0;
      tmp.scale.set(s, Math.max(0.0001, EP_NEIGE * p), s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[new THREE.BoxGeometry(1, 1, 1), mat, neige.length]} castShadow receiveShadow frustumCulled={false} />;
};

/** Glace : se forme bloc par bloc depuis les rives ; dessus à peine au-dessus de l'eau, 1,3 bloc d'épaisseur. */
const HAUT_GLACE = COUPE.EAU + 0.06;
const EP_GLACE = 1.3;
const Glace: React.FC<{ hiver: number }> = ({ hiver }) => {
  const { glace } = getCoupe();
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: tex('glace'), color: '#f2faff', transparent: true, opacity: 0.94, roughness: 0.12, metalness: 0, envMapIntensity: 1.1 }),
    [],
  );
  // la glace se forme entre 30 % et 95 % du passage
  const g = clamp01((hiver - 0.3) / 0.65);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    glace.forEach((c, i) => {
      const p = clamp01((g - c.t * 0.88) / 0.12);
      const pop = p <= 0 ? 0 : E.outBack(p);
      const ep = EP_GLACE * E.out(p);
      tmp.position.set(c.x + 0.5, HAUT_GLACE - ep / 2, c.z + 0.5 + (c.z === COUPE.sz - 1 ? 0.03 : 0));
      tmp.rotation.set(0, 0, 0);
      const s = p > 0 ? 0.55 + 0.452 * Math.min(1.08, pop) : 0;
      tmp.scale.set(s, Math.max(0.0001, ep), s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[new THREE.BoxGeometry(1, 1, 1), mat, glace.length]} receiveShadow renderOrder={2} frustumCulled={false} />;
};

/** Flocons qui tombent pendant le passage à l'hiver (puis une petite neige continue). */
const N_FLOCONS = 260;
const Flocons: React.FC<{ f: number; hiver: number }> = ({ f, hiver }) => {
  const { grid } = getCoupe();
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: true }), []);
  const densite = sm(0.04, 0.25, hiver) * (1 - 0.6 * sm(0.85, 1, hiver));
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const t = f / 30;
    for (let i = 0; i < N_FLOCONS; i++) {
      const vis = hash2(i, 1, 60) < densite;
      const v = 1.6 + hash2(i, 2, 60) * 1.4;
      const x = hash2(i, 3, 60) * COUPE.sx + Math.sin(t * 1.3 + i) * 0.5;
      const z = 8 + hash2(i, 4, 60) * (COUPE.sz - 8) + Math.cos(t * 1.1 + i * 2) * 0.3;
      const y = 40 - ((t * v + hash2(i, 5, 60) * 26) % 26);
      const sol = grid.top(Math.floor(x), Math.floor(z)) + 1;
      const s = vis && y > sol + 0.2 ? 0.11 + hash2(i, 6, 60) * 0.06 : 0;
      tmp.position.set(x, y, z);
      tmp.rotation.set(t + i, t * 0.7, 0);
      tmp.scale.set(s, s, s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[new THREE.BoxGeometry(1, 1, 1), mat, N_FLOCONS]} frustumCulled={false} />;
};

/** Cadre de maquette en noyer sombre autour de la tranche + socle. */
const Cadre: React.FC = () => {
  const { grid } = getCoupe();
  const { sx, sz } = COUPE;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex('noyer', 1, 1), roughness: 0.55, metalness: 0, envMapIntensity: 0.5 }), []);
  const hautG = grid.top(0, sz - 1) + 1;
  const hautD = Math.max(grid.top(sx - 1, sz - 1, false) + 1, COUPE.EAU);
  const e = 0.7; // épaisseur du cadre
  const avant = sz + 0.35;
  const P = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, k: string) => (
    <mesh key={k} position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} material={mat} castShadow receiveShadow>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  );
  return (
    <group>
      {P(-e, -4.6, -e, sx + e, 0, avant, 'socle')}
      {P(-e, 0, sz - 0.3, 0, hautG + 0.3, avant, 'gauche')}
      {P(sx, 0, sz - 0.3, sx + e, hautD + 0.3, avant, 'droite')}
      {P(-e, -4.6, sz - 0.3, sx + e, 0.25, avant + 0.05, 'bas')}
      {P(-e - 0.25, -4.9, -e - 0.25, sx + e + 0.25, -4.4, avant + 0.3, 'pied')}
      {/* (revue v4 : le liseré de laiton sous la tranche a été retiré : à l'écran, une barre brune vide de 530 px qui
          se lisait comme un bouton d'interface oublié) */}
    </group>
  );
};

/**
 * La coupe du lac (à placer dans un <Stage look={lookCoupe(h)} {...OMBRES_COUPE}>).
 * saison : 'automne' | 'hiver' ; transitionHiver (0..1) anime le passage (par défaut 0 en automne, 1 en hiver).
 */
export const CoupeHutte: React.FC<{ f: number; saison: 'automne' | 'hiver'; transitionHiver?: number }> = ({ f, saison, transitionHiver }) => {
  const coupe = getCoupe();
  const hiver = clamp01(transitionHiver ?? (saison === 'hiver' ? 1 : 0));
  const meshes = maillageCoupe(coupe.grid);
  const mats = worldMaterials();
  const eau = materiauEau(0);
  const voile = materiauEau(1);
  const sombre = materiauEau(2);
  for (const m of [eau, voile, sombre]) {
    m.uniforms.uT.value = f / 30;
    m.uniforms.uHiver.value = sm(0.3, 0.9, hiver);
  }
  const C = CHAMBRE;
  return (
    <group>
      <mesh geometry={meshes.solid} material={mats.solid} castShadow receiveShadow />
      <mesh geometry={meshes.water} material={eau} renderOrder={1} />
      <mesh geometry={meshes.voile} material={voile} renderOrder={1} />
      <mesh geometry={meshes.tunnel} material={sombre} renderOrder={1} />
      <Batons />
      <Feuilles f={f} hiver={hiver} />
      <Neige hiver={hiver} />
      <Glace hiver={hiver} />
      <Flocons f={f} hiver={hiver} />
      <Cadre />
      {/* chambre : petite lueur chaude (on y est au sec et à l'abri) */}
      <pointLight position={[C.cx, C.PLANCHER + 1.8, C.cz - 1.2]} color="#ffc98a" intensity={9} distance={8} decay={1.6} />
    </group>
  );
};
