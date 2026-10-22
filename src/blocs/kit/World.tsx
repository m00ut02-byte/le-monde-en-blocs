import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { getAtlas } from './textures';
import { buildMeshes, Grid, MeshOptions } from './voxel';
import { V3 } from './camera';
import { vnoise } from './noise';
import type { Look } from './Stage';
import { brancherEau, brancherSolide } from './matieres';

/** Teinte douce par colonne pour casser la répétition des textures. */
export const defaultTint: MeshOptions['tint'] = (x, _y, z) => 0.9 + 0.16 * vnoise(x / 7, z / 7, 3);

let solidMat: THREE.MeshStandardMaterial | null = null;
let waterMat: THREE.MeshStandardMaterial | null = null;
let iceMat: THREE.MeshStandardMaterial | null = null;
/**
 * Matériaux partagés du monde (créés une fois par onglet) :
 *  - solid : blocs opaques (+ neige look.neige, feuillage look.feuillage : voir matieres.ts)
 *  - water : eau « shader pack » (profondeur, reflets plafonnés, vagues, scintillement, écume, gel look.glace).
 *    Sa couleur vient de look.eau (EAU_DEFAUT) : color / opacity / roughness / envMapIntensity sont ignorés.
 *  - ice : blocs B.ice (translucide bleuté)
 */
export function worldMaterials() {
  const atlas = getAtlas();
  if (!solidMat) {
    solidMat = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.3 });
    brancherSolide(solidMat);
  }
  if (!waterMat) {
    waterMat = new THREE.MeshStandardMaterial({
      map: atlas,
      vertexColors: true,
      color: '#8fb8de',
      transparent: true,
      opacity: 0.86,
      roughness: 0.12,
      metalness: 0,
      envMapIntensity: 0.7,
      depthWrite: false,
    });
    brancherEau(waterMat);
  }
  iceMat ??= new THREE.MeshStandardMaterial({
    map: atlas,
    vertexColors: true,
    color: '#e4f2ff',
    transparent: true,
    opacity: 0.82,
    roughness: 0.08,
    metalness: 0,
    envMapIntensity: 0.9,
    depthWrite: true,
  });
  return { solid: solidMat, water: waterMat, ice: iceMat };
}

// Cache par grille (et par fonction de teinte) : une vidéo découpée en plusieurs <Sequence>,
// chacune avec son propre ThreeCanvas, ne reconstruit pas le maillage à chaque plan.
const meshCache = new WeakMap<Grid, Map<unknown, Map<unknown, ReturnType<typeof buildMeshes>>>>();
export function cachedMeshes(grid: Grid, tint: MeshOptions['tint'], nuance?: MeshOptions['nuance']) {
  let byTint = meshCache.get(grid);
  if (!byTint) meshCache.set(grid, (byTint = new Map()));
  let byNuance = byTint.get(tint);
  if (!byNuance) byTint.set(tint, (byNuance = new Map()));
  let m = byNuance.get(nuance);
  if (!m) byNuance.set(nuance, (m = buildMeshes(grid, { tint, nuance })));
  return m;
}

/** Affiche une grille de blocs (la géométrie est construite une fois par grille, puis gardée en cache). */
export const VoxelWorld: React.FC<{
  grid: Grid;
  position?: V3;
  tint?: MeshOptions['tint'];
  /** nuance de couleur par bloc, en plus de `tint` (ex. nuanceDesert) ; référence stable, comme `tint` */
  nuance?: MeshOptions['nuance'];
}> = ({ grid, position = [0, 0, 0], tint = defaultTint, nuance }) => {
  const meshes = useMemo(() => cachedMeshes(grid, tint, nuance), [grid, tint, nuance]);
  const mats = worldMaterials();
  return (
    <group position={position}>
      <mesh geometry={meshes.solid} material={mats.solid} castShadow receiveShadow />
      <mesh geometry={meshes.water} material={mats.water} receiveShadow renderOrder={1} />
      {meshes.ice.getAttribute('position').count > 0 ? <mesh geometry={meshes.ice} material={mats.ice} receiveShadow renderOrder={2} /> : null}
    </group>
  );
};

/** Éclairage d'ambiance et reflets tirés du ciel (eau qui reflète le couchant). */
export const SkyEnvironment: React.FC<{ look: Look }> = ({ look }) => {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const sky = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const d = new THREE.Vector3(...look.sunDir).normalize();
    const desert = (look.brumeCiel ?? 0) > 0;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        horizon: { value: new THREE.Color(look.horizon) },
        zenith: { value: new THREE.Color(look.zenith) },
        sunColor: { value: new THREE.Color(look.sunColor) },
        sunDir: { value: d },
        // désert (look.brumeCiel) : bande de brume à l'horizon et sol clair éclairé qui renvoie du chaud vers les faces à l'ombre
        ...(desert ? { brume: { value: new THREE.Color(look.fog) }, brumeH: { value: look.brumeCiel ?? 0 } } : {}),
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      // Deux variantes : celle d'origine, inchangée au caractère près (looks sans bande de brume), et celle du désert.
      fragmentShader: desert
        ? `uniform vec3 horizon; uniform vec3 zenith; uniform vec3 sunColor; uniform vec3 sunDir; uniform vec3 brume; uniform float brumeH; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir); float h = d.y; vec3 c = mix(horizon, zenith, pow(clamp(h,0.0,1.0),0.55));
        c = mix(c, brume, exp(-max(h, 0.0) / brumeH)); c = mix(c, brume * 0.62, smoothstep(0.0,-0.3,h));
        float s = max(dot(d, sunDir),0.0);
        c += sunColor * (pow(s, 300.0)*12.0 + pow(s, 12.0)*0.5); gl_FragColor = vec4(c,1.0); }`
        : `uniform vec3 horizon; uniform vec3 zenith; uniform vec3 sunColor; uniform vec3 sunDir; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir); float h = d.y; vec3 c = mix(horizon, zenith, pow(clamp(h,0.0,1.0),0.55));
        c = mix(c, horizon*0.5, smoothstep(0.0,-0.3,h)); float s = max(dot(d, sunDir),0.0);
        c += sunColor * (pow(s, 300.0)*12.0 + pow(s, 12.0)*0.5); gl_FragColor = vec4(c,1.0); }`,
    });
    sky.add(new THREE.Mesh(geo, mat));
    const env = pmrem.fromScene(sky, 0.02).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
      geo.dispose();
      mat.dispose();
    };
  }, [gl, scene, look.horizon, look.zenith, look.sunColor, look.sunDir, (look.brumeCiel ?? 0) > 0 ? look.fog : '', look.brumeCiel ?? 0]);
  return null;
};
