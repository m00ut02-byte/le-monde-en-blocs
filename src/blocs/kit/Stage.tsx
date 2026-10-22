import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useFrame, useThree } from '@react-three/fiber';
import { useCurrentFrame, useDelayRender, useRemotionEnvironment } from 'remotion';
import { EffectComposer, Bloom, DepthOfField, ToneMapping, Vignette, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { applyCam, Cam, dist, V3 } from './camera';
import { SkyEnvironment } from './World';
import { EauStyle, reglerMatieres } from './matieres';

// Plateau commun à toutes les vidéos « blocs » : caméra pilotée par le numéro d'image,
// soleil avec ombres douces qui suivent la caméra, ciel dégradé, brume, et étalonnage « film ».

export type Look = {
  /** direction vers le soleil (sera normalisée) */
  sunDir: V3;
  sunColor: string;
  sunIntensity: number;
  skyLight: string;
  groundLight: string;
  hemiIntensity: number;
  horizon: string;
  zenith: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  exposure: number;
  bloom: number;
  vignette: number;
  saturation: number;
  contrast: number;
  // ——— options (absentes = comportement d'origine) ———
  /** étoiles dans le ciel, 0 → 1 (nuit, espace) */
  etoiles?: number;
  /** neige sur le dessus des blocs exposés au ciel, 0 → 1 */
  neige?: number;
  /** gel de l'eau depuis les rives, 0 (libre) → 1 (lac entièrement gelé) */
  glace?: number;
  /** feuillage des trembles : 0 = vert d'été, 1 = doré (défaut), 2 = nu */
  feuillage?: number;
  /** réglages de l'eau (voir EAU_DEFAUT dans matieres.ts) */
  eau?: Partial<EauStyle>;
  /**
   * Bande de brume collée à l'horizon du ciel, de la couleur `fog` (désert : brume de sable dorée sous un ciel
   * resté bleu). Valeur = épaisseur de la bande (sinus de la hauteur où elle a perdu les deux tiers de sa force :
   * 0,05 ≈ 3°, 0,1 ≈ 6°). Absent ou 0 = pas de bande, ciel d'origine (horizon → zénith).
   */
  brumeCiel?: number;
};

/** Heure dorée boréale : soleil bas et chaud, ombres bleutées. */
export const GOLDEN_HOUR: Look = {
  sunDir: [-0.55, 0.32, -0.42],
  sunColor: '#ffc98a',
  sunIntensity: 2.4,
  skyLight: '#9cc3ff',
  groundLight: '#5a4630',
  hemiIntensity: 0.6,
  horizon: '#ffcf9e',
  zenith: '#5d8fd6',
  fog: '#e9c9a6',
  fogNear: 120,
  fogFar: 900,
  exposure: 0.95,
  bloom: 0.35,
  vignette: 0.45,
  saturation: 0.08,
  contrast: 0.06,
};

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const SkyDome: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => {
  // Deux variantes du shader : celle d'origine, inchangée au caractère près (looks sans bande de brume : les vidéos
  // déjà faites se rendent à l'identique), et celle du désert (look.brumeCiel > 0).
  const desert = (look.brumeCiel ?? 0) > 0;
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          horizon: { value: new THREE.Color() },
          zenith: { value: new THREE.Color() },
          sunColor: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3() },
          etoiles: { value: 0 },
          temps: { value: 0 },
          brume: { value: new THREE.Color() },
          brumeH: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 horizon; uniform vec3 zenith; uniform vec3 sunColor; uniform vec3 sunDir;
          uniform float etoiles; uniform float temps;${desert ? ' uniform vec3 brume; uniform float brumeH;' : ''}
          varying vec3 vDir;
          float h21(vec2 p) {
            uvec2 q = uvec2(ivec2(floor(p)) + 65536);
            uint h = q.x * 1597334677u ^ q.y * 3812015801u;
            h = (h ^ (h >> 15)) * 0x2c1b3c6du; h ^= h >> 12; h *= 0x297a2d39u; h ^= h >> 15;
            return float(h) * (1.0 / 4294967296.0);
          }
          // étoiles déterministes : grille sur les 6 faces d'un cube (pas de pôles écrasés)
          vec3 champEtoiles(vec3 d) {
            vec3 a = abs(d); vec2 uv; float face;
            if (a.x >= a.y && a.x >= a.z) { uv = d.zy / a.x; face = d.x > 0.0 ? 0.0 : 1.0; }
            else if (a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 2.0 : 3.0; }
            else { uv = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
            vec3 acc = vec3(0.0);
            for (int l = 0; l < 3; l++) {
              float fl = float(l);
              float N = 260.0 - fl * 70.0;
              vec2 g = uv * N;
              vec2 id = floor(g) + vec2(face * 1031.0 + fl * 7919.0, fl * 313.0);
              vec2 f = fract(g);
              float hh = h21(id);
              float seuil = 0.982 - fl * 0.012;
              if (hh > seuil) {
                vec2 c = vec2(h21(id + 17.0), h21(id + 29.0)) * 0.6 + 0.2;
                float r = length(f - c);
                float b = (hh - seuil) / (1.0 - seuil);
                float tw = 0.75 + 0.25 * sin(temps * (2.0 + 5.0 * h21(id + 41.0)) + hh * 60.0);
                float k = smoothstep(0.3, 0.0, r) * (0.45 + 1.8 * b * b) * tw * (1.0 + fl * 0.8);
                float tc = h21(id + 53.0);
                vec3 teinte = tc < 0.3 ? vec3(1.0, 0.82, 0.62) : tc > 0.75 ? vec3(0.7, 0.82, 1.0) : vec3(1.0);
                acc += teinte * k;
              }
            }
            // voie lactée : bande diffuse le long d'un grand cercle
            vec3 axe = normalize(vec3(0.35, 0.82, -0.45));
            float bande = exp(-pow(dot(d, axe), 2.0) * 22.0);
            vec2 nq = uv * 7.0 + face * 13.0;
            vec2 ni = floor(nq), nf = fract(nq);
            nf = nf * nf * (3.0 - 2.0 * nf);
            float nuage = mix(mix(h21(ni), h21(ni + vec2(1.0, 0.0)), nf.x), mix(h21(ni + vec2(0.0, 1.0)), h21(ni + vec2(1.0, 1.0)), nf.x), nf.y) * 0.8 + 0.2;
            acc += vec3(0.55, 0.6, 0.85) * bande * 0.05 * nuage;
            acc *= 1.0 + bande * 1.5;
            return acc;
          }
          void main() {
            vec3 d = normalize(vDir);
            float h = d.y;
            vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55));
            col = mix(col, horizon * 0.75, smoothstep(0.0, -0.25, h));${
              desert
                ? `
            // bande de brume à l'horizon (look.brumeCiel) : pleine sous l'horizon, elle s'efface en montant
            col = mix(col, brume, exp(-max(h, 0.0) / max(brumeH, 0.0001)));`
                : ''
            }
            float s = max(dot(d, normalize(sunDir)), 0.0);
            col += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.12);
            if (etoiles > 0.001) col += champEtoiles(d) * etoiles * (1.0 - smoothstep(0.0, 0.6, dot(col, vec3(0.33))));
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [desert],
  );
  mat.uniforms.horizon.value.set(look.horizon);
  mat.uniforms.zenith.value.set(look.zenith);
  mat.uniforms.sunColor.value.set(look.sunColor);
  mat.uniforms.sunDir.value.set(...norm(look.sunDir));
  mat.uniforms.etoiles.value = look.etoiles ?? 0;
  mat.uniforms.temps.value = frame / 30;
  mat.uniforms.brume.value.set(look.fog);
  mat.uniforms.brumeH.value = look.brumeCiel ?? 0;
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
  });
  return (
    <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[3000, 32, 16]} />
    </mesh>
  );
};

const Rig: React.FC<{ cam: Cam; look: Look; shadowSize: number; shadowCenter?: V3; frame: number }> = ({ cam, look, shadowSize, shadowCenter, frame }) => {
  const { camera, size, gl } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    applyCam(camera as THREE.PerspectiveCamera, cam, size.width / size.height);
    gl.toneMappingExposure = look.exposure;
    // eau, neige, glace, feuillage : réglés pour CE look et CETTE image (avant le rendu de ce canevas)
    reglerMatieres(look, frame);
    const L = sun.current;
    if (!L) return;
    const c = shadowCenter ?? cam.target;
    const d = norm(look.sunDir);
    // on « accroche » le centre des ombres à la grille des texels pour éviter qu'elles ne scintillent
    const texel = (shadowSize * 2) / L.shadow.mapSize.x;
    const snap = (v: number) => Math.round(v / texel) * texel;
    target.position.set(snap(c[0]), snap(c[1]), snap(c[2]));
    target.updateMatrixWorld();
    L.position.set(target.position.x + d[0] * 400, target.position.y + d[1] * 400, target.position.z + d[2] * 400);
    const sc = L.shadow.camera as THREE.OrthographicCamera;
    sc.left = -shadowSize; sc.right = shadowSize; sc.top = shadowSize; sc.bottom = -shadowSize;
    sc.near = 1; sc.far = 1200;
    sc.updateProjectionMatrix();
    L.shadow.normalBias = 0.015 * Math.max(1, shadowSize / 12);
  }, -1);
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={sun}
        target={target}
        color={look.sunColor}
        intensity={look.sunIntensity}
        castShadow
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-bias={-0.0004}
        shadow-radius={3}
      />
      <hemisphereLight args={[look.skyLight, look.groundLight, look.hemiIntensity]} />
      <fog attach="fog" args={[look.fog, look.fogNear, look.fogFar]} />
    </>
  );
};

/**
 * Pendant le rendu, ThreeCanvas dessine l'image AVANT que les effets (EffectComposer) soient
 * branchés au premier montage → image vide. Ce composant, placé en dernier, redessine après eux.
 */
const AdvanceAfterEffects: React.FC = () => {
  const { advance } = useThree();
  const frame = useCurrentFrame();
  const { isRendering } = useRemotionEnvironment();
  const { delayRender, continueRender } = useDelayRender();
  React.useLayoutEffect(() => {
    if (!isRendering) return;
    const handle = delayRender(`Effets de l'image ${frame}`);
    let raf = requestAnimationFrame(() => {
      advance(performance.now());
      raf = requestAnimationFrame(() => {
        advance(performance.now());
        continueRender(handle);
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      continueRender(handle);
    };
  }, [frame, advance, isRendering, delayRender, continueRender]);
  return null;
};

export const Stage: React.FC<{
  width: number;
  height: number;
  cam: Cam;
  look?: Look;
  /** demi-largeur de la zone couverte par les ombres (petite = ombres fines en gros plan) */
  shadowSize?: number;
  shadowCenter?: V3;
  /** désactive les effets (pour déboguer vite) */
  raw?: boolean;
  /**
   * Temps des matières animées (vagues, scintillement, étoiles), en images.
   * Par défaut l'image courante (useCurrentFrame) ; passer l'image globale pour que l'eau
   * ne « saute » pas d'un plan à l'autre.
   */
  frame?: number;
  children: React.ReactNode;
}> = ({ width, height, cam, look = GOLDEN_HOUR, shadowSize, shadowCenter, raw, frame, children }) => {
  const current = useCurrentFrame();
  const t = frame ?? current;
  const focus = cam.focus ?? dist(cam.pos, cam.target);
  const ss = shadowSize ?? Math.max(10, Math.min(260, dist(cam.pos, cam.target) * 0.9));
  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows={{ type: THREE.PCFShadowMap }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
      camera={{ fov: cam.fov, near: cam.near ?? 0.05, far: cam.far ?? 4000, position: cam.pos }}
      style={{ background: look.horizon }}
    >
      <Rig cam={cam} look={look} shadowSize={ss} shadowCenter={shadowCenter} frame={t} />
      <SkyDome look={look} frame={t} />
      <SkyEnvironment look={look} />
      {children}
      {raw ? null : (
        <EffectComposer multisampling={4}>
          <DepthOfField focusDistance={focus} focusRange={Math.max(0.5, focus * 0.35)} bokehScale={cam.bokeh ?? 0} />
          <Bloom intensity={look.bloom} luminanceThreshold={0.82} luminanceSmoothing={0.2} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <HueSaturation saturation={look.saturation} />
          <BrightnessContrast contrast={look.contrast} />
          <Vignette offset={0.32} darkness={look.vignette} />
        </EffectComposer>
      )}
      <AdvanceAfterEffects />
    </ThreeCanvas>
  );
};
