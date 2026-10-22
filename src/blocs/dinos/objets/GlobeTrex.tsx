import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3, Cam } from '../../kit/camera';
import { Globe, GLOBE_R, GLOBE_CENTRE, latLonVersMonde, rotationPourVoir } from '../../geo/index';
import { LOOK_ESPACE } from '../../geo/looks';

// Globe de `geo/` (non modifié) + zone rouge pulsante sur l'ouest de l'Amérique du Nord (aire du T-rex :
// des Rocheuses canadiennes au Nouveau-Mexique). La zone est une coque pixel posée 6 blocs au-dessus de la mer
// (au-dessus du relief et des nuages : jamais dans le même plan), avec un liseré vif et une onde « radar ».

/** Contour (lat, lon) de la zone, dessiné à la main. */
const CONTOUR: [number, number][] = [
  [60, -121], [58, -112], [54, -108], [50, -103], [46, -100], [42, -101], [37, -102], [33, -104],
  [31, -107], [32, -111], [36, -113], [41, -114], [46, -116], [51, -118], [55, -121], [58, -123],
];
/** Centre de la zone (pour la caméra et les étiquettes). */
export const ZONE_TREX = { lat: 46, lon: -110 };
const LAT0 = 25, LAT1 = 66, LON0 = -130, LON1 = -94, PAS = 1.5;
const NX = Math.round((LON1 - LON0) / PAS), NY = Math.round((LAT1 - LAT0) / PAS);

function dedans(lat: number, lon: number): boolean {
  let c = false;
  for (let i = 0, j = CONTOUR.length - 1; i < CONTOUR.length; j = i++) {
    const [ai, bi] = CONTOUR[i], [aj, bj] = CONTOUR[j];
    if (ai > lat !== aj > lat && lon < ((bj - bi) * (lat - ai)) / (aj - ai) + bi) c = !c;
  }
  return c;
}

let texMasque: THREE.DataTexture | null = null;
function masque(): THREE.DataTexture {
  if (texMasque) return texMasque;
  const d = new Uint8Array(NX * NY * 4);
  const ok = (i: number, j: number) => i >= 0 && j >= 0 && i < NX && j < NY && dedans(LAT0 + (j + 0.5) * PAS, LON0 + (i + 0.5) * PAS);
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const o = (j * NX + i) * 4;
      if (!ok(i, j)) continue;
      const bord = !ok(i + 1, j) || !ok(i - 1, j) || !ok(i, j + 1) || !ok(i, j - 1);
      d[o] = 255;
      d[o + 1] = bord ? 255 : 0;
      d[o + 3] = 255;
    }
  const t = new THREE.DataTexture(d, NX, NY, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  texMasque = t;
  return t;
}

const ALT = 6.5;
function geometrieCoque(): THREE.BufferGeometry {
  // calotte de sphère couvrant la boîte lat/lon (repère local du globe : lon 0 face à +Z, nord +Y)
  const g = new THREE.BufferGeometry();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const SX = 72, SY = 82, R = GLOBE_R + ALT, rad = Math.PI / 180;
  for (let j = 0; j <= SY; j++)
    for (let i = 0; i <= SX; i++) {
      const lat = LAT0 + ((LAT1 - LAT0) * j) / SY, lon = LON0 + ((LON1 - LON0) * i) / SX;
      pos.push(Math.cos(lat * rad) * Math.sin(lon * rad) * R, Math.sin(lat * rad) * R, Math.cos(lat * rad) * Math.cos(lon * rad) * R);
      uv.push(i / SX, j / SY);
    }
  for (let j = 0; j < SY; j++)
    for (let i = 0; i < SX; i++) {
      const a = j * (SX + 1) + i, b = a + 1, c = a + SX + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

let mat: THREE.ShaderMaterial | null = null;
function materiau(): THREE.ShaderMaterial {
  mat ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: { masque: { value: masque() }, temps: { value: 0 }, zone: { value: 1 }, centre: { value: new THREE.Vector2() }, taille: { value: new THREE.Vector2(NX, NY) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D masque; uniform float temps; uniform float zone; uniform vec2 centre; uniform vec2 taille;
      varying vec2 vUv;
      void main() {
        vec2 cel = floor(vUv * taille);
        vec4 m = texture2D(masque, (cel + 0.5) / taille);
        // onde radar : anneau pixel qui part du centre (aussi hors de la zone)
        float d = length(cel + 0.5 - centre);
        float onde = fract(temps * 0.55);
        float anneau = step(abs(d - onde * 22.0), 0.75) * (1.0 - onde) * zone;
        float pulse = 0.5 + 0.5 * sin(temps * 5.2);
        // apparition : la zone se remplit depuis le centre
        float rev = step(d, zone * 26.0);
        float a = 0.0; vec3 c = vec3(0.0);
        if (m.r > 0.5 && rev > 0.5) {
          float damier = mod(cel.x + cel.y, 2.0);
          c = m.g > 0.5 ? mix(vec3(1.0, 0.32, 0.22), vec3(1.0, 0.62, 0.42), pulse) : mix(vec3(0.86, 0.06, 0.05), vec3(0.95, 0.13, 0.09), damier * 0.5);
          a = m.g > 0.5 ? 0.95 : 0.42 + 0.28 * pulse;
        }
        if (anneau > 0.01 && a < 0.5) { c = vec3(1.0, 0.28, 0.2); a = max(a, anneau * 0.75); }
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);
      }`,
  });
  return mat;
}

export type GlobeTrexProps = {
  f: number;
  /** apparition de la zone 0…1 (0 = globe seul, 1 = zone pleine et pulsante) */
  zone?: number;
  /** rotation du globe (radians) ; défaut ROTATION_TREX (ouest de l'Amérique du Nord face à +Z) */
  rotation?: number;
  position?: V3;
  echelle?: number;
  nuages?: number;
};

/** Rotation qui met la zone face à une caméra placée sur +Z. */
export const ROTATION_TREX = rotationPourVoir(ZONE_TREX.lon);
/** Look conseillé (celui des globes de la chaîne). */
export const LOOK_GLOBE_TREX = LOOK_ESPACE;

/**
 * Caméra conseillée en vertical 1080×1920 : globe sur toute la largeur, zone au-dessus du centre de l'image
 * (laisse la bande des sous-titres libre). `recul` 0 = cadrage serré sur la zone, 1 = globe entier.
 */
export function camGlobeTrex(recul = 1, rotation = ROTATION_TREX, position: V3 = GLOBE_CENTRE, echelle = 1): Cam {
  const z = latLonVersMonde(ZONE_TREX.lat, ZONE_TREX.lon, rotation, 0, position, GLOBE_R * echelle);
  const dir = [z[0] - position[0], z[1] - position[1], z[2] - position[2]];
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  const n = dir.map((v) => v / l);
  const dist = (110 + 330 * recul) * echelle;
  // on vise sous la zone pour qu'elle monte dans le tiers haut de l'image
  const k = GLOBE_R * echelle * 0.3 * (1 - recul);
  const cible: V3 = [position[0] + n[0] * k, position[1] + n[1] * k - GLOBE_R * echelle * (0.12 + 0.16 * recul), position[2] + n[2] * k];
  const R = GLOBE_R * echelle + dist;
  return { pos: [position[0] + n[0] * R, position[1] + n[1] * R, position[2] + n[2] * R], target: cible, fov: 30 };
}

export const GlobeTrex: React.FC<GlobeTrexProps> = ({ f, zone = 1, rotation = ROTATION_TREX, position = GLOBE_CENTRE, echelle = 1, nuages = 0.55 }) => {
  const geo = useMemo(() => geometrieCoque(), []);
  const m = materiau();
  m.uniforms.temps.value = f / 30;
  m.uniforms.zone.value = Math.max(0, Math.min(1, zone));
  // centre de la zone en cellules du masque
  m.uniforms.centre.value.set((ZONE_TREX.lon - LON0) / PAS, (ZONE_TREX.lat - LAT0) / PAS);
  return (
    <group>
      <Globe f={f} rotation={rotation} position={position} echelle={echelle} nuages={nuages} />
      {zone > 0.001 ? (
        <group position={position} scale={echelle}>
          <group rotation={[0, rotation, 0]}>
            <mesh geometry={geo} material={m} renderOrder={6} />
          </group>
        </group>
      ) : null}
    </group>
  );
};
