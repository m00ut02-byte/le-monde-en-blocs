import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { NUIT, mixCouleur } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { LOOK_PRAIRIE } from './Prairie';
import { LOOK_ILE } from './Ile';

// L'INTÉRIEUR DU TUNNEL (S06, S07, S08) : conduit carré de 3 × 3 le long de Y, vu de côté par une caméra placée DANS
// le conduit (paroi du fond à z = −1,5, parois gauche et droite à x = ±1,5, rien devant). Le voyageur reste à
// l'origine ; ce sont les parois qui défilent. Elles sont faites d'UN motif de blocs en relief (12 de haut) répété :
// aucun maillage reconstruit, la couleur des strates est calculée dans la matière selon `profondeur`.

/** Strates dans l'ordre de la descente : terre, roche grise, roche brune, manteau, noyau liquide, graine. */
export const STRATES = ['#7f5632', '#98a2ae', '#5e3426', '#e2501a', '#ffc21a', '#ffe9a0'] as const;
export const NOMS_STRATES = ['terre', 'roche grise', 'roche brune', 'manteau', 'noyau', 'graine'] as const;
/** émission de chaque strate (> 1 = incandescent, déclenche le halo) */
const EMISSION = [1, 1, 1, 1.1, 1.25, 1.3];
/** nœuds (enfoncement 0 = surface → 1 = centre) → indice de strate continu */
const NOEUDS_D = [0, 0.05, 0.2, 0.4, 0.62, 0.84, 1];
const NOEUDS_Q = [0.35, 1, 2, 3, 4, 5, 5.95];
/** hauteur d'une bande de strate à l'écran, en unités (plus haute que le cadre : de GRANDES bandes) */
const BANDE = 13;
/** longueur du conduit restant, en unités, quand `profondeur` vaut 0 ou 1 (place de l'ouverture au-dessus du voyageur) */
const LONGUEUR = 120;
const P = 12, CELL = 0.5, RANGS = P / CELL;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** enfoncement : 0 aux deux bords, 1 au centre de la Terre */
export const enfoncement = (profondeur: number) => 1 - Math.abs(2 * clamp01(profondeur) - 1);
/** indice de strate continu (0 = terre … 5,95 = cœur de la graine) à la hauteur du voyageur */
export function strateA(profondeur: number): number {
  const d = enfoncement(profondeur);
  for (let i = 1; i < NOEUDS_D.length; i++)
    if (d <= NOEUDS_D[i]) return NOEUDS_Q[i - 1] + ((NOEUDS_Q[i] - NOEUDS_Q[i - 1]) * (d - NOEUDS_D[i - 1])) / (NOEUDS_D[i] - NOEUDS_D[i - 1]);
  return NOEUDS_Q[NOEUDS_Q.length - 1];
}
/** couleur de la strate où se trouve le voyageur */
export const couleurStrate = (profondeur: number) => STRATES[Math.min(5, Math.floor(strateA(profondeur)))];
/** chaleur 0 (roche froide) → 1 (noyau, graine) */
export const chaleurTunnel = (profondeur: number) => clamp01((strateA(profondeur) - 2.6) / 1.6);

/**
 * Look du tunnel : la lumière vient des parois (lampes posées par <Tunnel>), froide dans la roche, très chaude au
 * centre avec halo. Le ciel (vu seulement par l'ouverture) est celui de la prairie avant le centre, de l'île après.
 */
export function LOOK_TUNNEL(profondeur: number): Look {
  const c = couleurStrate(profondeur), ch = chaleurTunnel(profondeur);
  const ciel = profondeur < 0.5 ? LOOK_PRAIRIE : LOOK_ILE;
  return {
    ...NUIT,
    sunDir: [0.4, 0.55, 1],
    sunColor: '#fff3e6',
    sunIntensity: 2.0 + 0.3 * ch,
    skyLight: mixCouleur(mixCouleur(c, '#ffffff', 0.4), '#bcd4ff', 0.35 * (1 - ch)),
    groundLight: mixCouleur(c, '#20242c', 0.45 - 0.3 * ch),
    hemiIntensity: 0.75 + 0.25 * ch,
    horizon: ciel.horizon,
    zenith: ciel.zenith,
    fog: c,
    fogNear: 80,
    fogFar: 600,
    exposure: 1.02 - 0.12 * ch,
    bloom: 0.3 + 0.3 * ch,
    vignette: 0.44,
    saturation: 0.14,
    contrast: 0.1,
    etoiles: profondeur < 0.5 ? 0 : 1,
  };
}

// ——— Le motif des parois (construit une fois) ———

let geoMurs: THREE.BufferGeometry | null = null;
function murs(): THREE.BufferGeometry {
  if (geoMurs) return geoMurs;
  const pos: number[] = [], uv: number[] = [], cell: number[] = [], cy: number[] = [], sh: number[] = [], idx: number[] = [];
  let nv = 0;
  type V = [number, number, number];
  const quad = (p: V, u: V, v: V, su: number, sv: number, c: V, y: number, ombre: number) => {
    const coins: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const [a, b] of coins) {
      pos.push(p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b, p[2] + u[2] * a + v[2] * b);
      uv.push(a * su, b * sv);
      cell.push(c[0], c[1], c[2]);
      cy.push(y);
      sh.push(ombre);
    }
    idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
    nv += 4;
  };
  const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
  const add = (...l: V[]): V => l.reduce((s, a) => [s[0] + a[0], s[1] + a[1], s[2] + a[2]] as V, [0, 0, 0] as V);
  const Y: V = [0, 1, 0];
  // paroi : origine, tangente horizontale, normale vers l'intérieur, nombre de cases, luminosité
  const parois: { o: V; t: V; n: V; nb: number; l: number }[] = [
    { o: [-1.5, 0, -1.5], t: [1, 0, 0], n: [0, 0, 1], nb: 6, l: 0.86 },
    { o: [-1.5, 0, 3], t: [0, 0, -1], n: [1, 0, 0], nb: 9, l: 1 },
    { o: [1.5, 0, -1.5], t: [0, 0, 1], n: [-1, 0, 0], nb: 9, l: 1 },
  ];
  parois.forEach((w, wi) => {
    for (let a = 0; a < w.nb; a++)
      for (let r = 0; r < RANGS; r++) {
        const h = hash2(a + wi * 31, r, 53);
        const d = h < 0.42 ? 0 : h < 0.74 ? 0.13 : h < 0.93 ? 0.26 : 0.42;
        const p0 = add(w.o, mul(w.t, a * CELL), mul(Y, r * CELL - P / 2));
        const c: V = [a, r, wi];
        const y = r * CELL - P / 2 + CELL / 2;
        const tu = mul(w.t, CELL), yu = mul(Y, CELL), nd = mul(w.n, d);
        quad(add(p0, nd), tu, yu, 1, 1, c, y, w.l);
        if (d > 0) {
          const k = d / CELL;
          quad(add(p0, yu), nd, tu, k, 1, c, y, w.l * 1.12);
          quad(p0, tu, nd, 1, k, c, y, w.l * 0.5);
          quad(p0, nd, yu, k, 1, c, y, w.l * 0.72);
          quad(add(p0, tu), yu, nd, 1, k, c, y, w.l * 0.72);
        }
      }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('cell', new THREE.Float32BufferAttribute(cell, 3));
  geo.setAttribute('cy', new THREE.Float32BufferAttribute(cy, 1));
  geo.setAttribute('sh', new THREE.Float32BufferAttribute(sh, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 12);
  geoMurs = geo;
  return geo;
}

let matMurs: THREE.ShaderMaterial | null = null;
function matiereMurs(): THREE.ShaderMaterial {
  matMurs ??= new THREE.ShaderMaterial({
    uniforms: {
      q0: { value: 0 },
      kq: { value: 1 / BANDE },
      yOuv: { value: 1e6 },
      pal: { value: STRATES.map((c) => new THREE.Color(c)) },
      emi: { value: EMISSION },
    },
    vertexShader: `
      attribute vec3 cell; attribute float cy; attribute float sh;
      uniform float q0; uniform float kq;
      varying vec2 vUv; varying vec3 vCell; varying float vQ; varying float vY; varying float vSh;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        float yc = (modelMatrix * vec4(0.0, cy, 0.0, 1.0)).y;
        float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vQ = q0 - yc * kq + (h - 0.5) * 0.11;
        vY = yc; vUv = uv; vCell = cell; vSh = sh;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 pal[6]; uniform float emi[6]; uniform float yOuv;
      varying vec2 vUv; varying vec3 vCell; varying float vQ; varying float vY; varying float vSh;
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        if (vY > yOuv) discard;
        int i = int(clamp(floor(vQ), 0.0, 5.0));
        vec3 c = pal[i]; float e = emi[i];
        float chaud = i >= 3 ? 1.0 : 0.0;
        vec2 px = floor(vUv * 8.0);
        float n = hsh(px + vCell.xy * 17.0 + vCell.z * 3.0);
        float bloc = hsh(vCell.xy * 1.7 + vCell.z * 9.0);
        float g = 0.84 + 0.2 * n + 0.14 * (bloc - 0.5);
        if (n > 0.9) g *= mix(0.68, 1.5, chaud);
        if (n < 0.07) g *= mix(1.22, 0.8, chaud);
        float bord = (px.x < 1.0 || px.y < 1.0) ? mix(0.74, 0.9, chaud) : 1.0;
        vec3 froid = mix(vec3(0.94, 0.99, 1.1), vec3(1.0), chaud);
        gl_FragColor = vec4(c * froid * g * bord * mix(vSh, 0.75 + 0.25 * vSh, chaud) * e, 1.0);
      }`,
  });
  return matMurs;
}

const N_BRAISES = 46, N_TRAITS = 26;
const geoCube = new THREE.BoxGeometry(1, 1, 1);
let matTrait: THREE.MeshBasicMaterial | null = null;
const matsBraise: THREE.MeshBasicMaterial[] = [];

export type PropsTunnel = {
  /** position du voyageur dans la traversée : 0 = bord de départ, 0,5 = centre de la Terre, 1 = bord d'arrivée */
  profondeur: number;
  /** décalage vertical des parois en unités : il CROÎT pendant la descente (les parois montent), il DÉCROÎT pendant la remontée */
  defile: number;
  /** image (braises) ; défaut : image courante */
  f?: number;
  /** traits de vitesse, 0 → 1 */
  vitesse?: number;
  /** hauteur (y monde) de l'ouverture du conduit au-dessus du voyageur ; défaut : min(profondeur, 1 − profondeur) × 120. `null` = jamais d'ouverture */
  bout?: number | null;
  /** braises et bulles de lave près du centre (défaut true) */
  braises?: boolean;
  /** lampes des parois qui éclairent le voyageur (défaut true) */
  lampes?: boolean;
};

export const Tunnel: React.FC<PropsTunnel> = ({ profondeur, defile, f, vitesse = 0, bout, braises = true, lampes = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geo = murs(), mat = matiereMurs();
  const q = strateA(profondeur), ch = chaleurTunnel(profondeur), coul = couleurStrate(profondeur);
  const yOuv = bout === null ? 1e6 : bout ?? Math.min(clamp01(profondeur), 1 - clamp01(profondeur)) * LONGUEUR;
  mat.uniforms.q0.value = q;
  mat.uniforms.yOuv.value = yOuv;
  const dec = ((defile % P) + P) % P;
  const sens = profondeur <= 0.5 ? 1 : -1;
  matTrait ??= new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false });
  matTrait.opacity = 0.6 * clamp01(vitesse);
  if (!matsBraise.length)
    ['#ffe45c', '#ff9a2a', '#fff3b0'].forEach((c) => matsBraise.push(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), fog: false, toneMapped: false })));
  const forceBraises = clamp01((q - 2.8) / 1.2);
  const nuit = profondeur > 0.5;
  return (
    <group>
      {[-2, -1, 0, 1].map((n) => (
        <mesh key={n} geometry={geo} material={mat} position={[0, dec + n * P, 0]} frustumCulled={false} />
      ))}
      {lampes ? (
        <>
          <pointLight position={[-1.25, 0.4, 0.9]} color={mixCouleur(coul, '#ffffff', 0.35)} intensity={0.9 + 0.7 * ch} decay={0} />
          <pointLight position={[1.25, -0.3, 0.9]} color={mixCouleur(coul, '#ffffff', 0.2)} intensity={0.7 + 0.6 * ch} decay={0} />
          <pointLight position={[0, 0.2, -1.2]} color={coul} intensity={0.6 + 1.0 * ch} decay={0} />
          {/* la lumière du bout du tunnel tombe d'en haut */}
          {yOuv < 30 ? <pointLight position={[0, Math.min(yOuv, 6), 0.4]} color={nuit ? '#9fc0ff' : '#fff6d8'} intensity={(nuit ? 2.2 : 3) * clamp01((30 - yOuv) / 22)} decay={0} /> : null}
        </>
      ) : null}
      {vitesse > 0.01
        ? Array.from({ length: N_TRAITS }, (_, i) => {
            const cote = i % 2 ? 1 : -1;
            const x = cote * (0.5 + 0.92 * hash2(i, 1, 61)), z = -1.2 + 2.3 * hash2(i, 2, 61);
            const L = (0.5 + 2.6 * vitesse) * (0.6 + 0.8 * hash2(i, 3, 61));
            const y = ((((hash2(i, 4, 61) * 14 + defile * (1.6 + hash2(i, 5, 61)) + sens * t * 0.9) % 14) + 14) % 14) - 7;
            return <mesh key={`t${i}`} geometry={geoCube} material={matTrait!} position={[x, y, z]} scale={[0.035, L, 0.035]} renderOrder={3} />;
          })
        : null}
      {braises && forceBraises > 0.02
        ? Array.from({ length: N_BRAISES }, (_, i) => {
            if (hash2(i, 9, 71) > forceBraises) return null;
            const a = hash2(i, 1, 71) * Math.PI * 2, r = 0.75 + 0.7 * hash2(i, 2, 71);
            const x = Math.cos(a) * r * 1.05 + 0.1 * Math.sin(t * 0.11 + i), z = Math.max(-1.35, Math.min(1.6, Math.sin(a) * r));
            const y = ((((hash2(i, 3, 71) * 9 + t * (0.02 + 0.03 * hash2(i, 4, 71)) + defile * 0.55) % 9) + 9) % 9) - 4.5;
            const s = (0.05 + 0.1 * hash2(i, 5, 71)) * (0.75 + 0.25 * Math.sin(t * 0.3 + i * 1.7));
            return <mesh key={`b${i}`} geometry={geoCube} material={matsBraise[i % 3]} position={[x, y, z]} scale={s} rotation={[0, 0, (i % 4) * 0.4]} />;
          })
        : null}
    </group>
  );
};
