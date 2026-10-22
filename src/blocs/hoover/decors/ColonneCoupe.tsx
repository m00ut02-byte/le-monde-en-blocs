import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../kit/camera';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { E } from '../../../anim/motion';
import { Boite, clamp, construireBoites, cube, matBois, memo } from '../../parachute/decors/interieurs/outils';
import { couleurChaleur, lueurChaleur, matBetonSec } from './chantier/beton';
import { Vapeur } from './chantier/vapeur';

// S10 et S13 — une colonne du barrage en coupe, comme une maquette de studio (vidéo 10).
// 7 couches de 1,50 m empilées (12 m de large, coupe sur z = 0, vue de face) ; dans chaque couche, un serpentin
// (deux passes reliées par un coude) affleure sur la face coupée. À droite, deux collecteurs verticaux : l'arrivée
// (derrière, z = −0,45) et le retour (devant). Sur le dessus, la pompe à manivelle qui envoie le coulis.
//   froid 0…1       l'eau bleue glacée entre (collecteur puis serpentins, flux de tirets lumineux) ; le béton passe du
//                   rouge au gris couche par couche, en commençant par le bas
//   remplissage 0…1 le coulis gris chasse l'eau, un serpentin après l'autre (du bas vers le haut) ; la manivelle tourne
// Usage :
//   <Stage width={1080} height={1920} cam={REPERES_COUPE_COLONNE.cameras.s10} look={LOOK_STUDIO_COUPE} frame={f} {...REPERES_COUPE_COLONNE.ombres}>
//     <ColonneCoupe f={f} froid={u} />
//   </Stage>

/** studio sombre et chaud : fond brun profond, lumière de maquette en haut à gauche ; le rouge et le bleu y brillent */
export const LOOK_STUDIO_COUPE: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.55, 0.72, 0.5],
  sunColor: '#ffe6c8',
  sunIntensity: 2.6,
  skyLight: '#c8b8a4',
  groundLight: '#3b2a20',
  hemiIntensity: 0.55,
  horizon: '#2a1e18',
  zenith: '#1b1512',
  fog: '#2a1e18',
  fogNear: 70,
  fogFar: 260,
  exposure: 0.95,
  bloom: 0.45,
  vignette: 0.5,
  saturation: 0.14,
  contrast: 0.12,
  neige: 0,
  glace: 0,
  etoiles: 0,
  feuillage: 0,
};

const N = 7; // couches
const H = 1.5;
const L = 6; // demi-largeur de la colonne
const P = 5; // profondeur derrière la coupe
const R = 0.15; // rayon des tuyaux (maquette : exagéré)
const XA = 6.45, ZA = -0.45; // collecteur d'arrivée
const XR = 6.95; // collecteur de retour (sur la coupe)
const HAUT = N * H;

// ——— Tuyaux : un tube par chemin, uv.x = abscisse le long du tube (sens du courant) ———
function chemin(points: V3[], rayon = 0.28): THREE.CurvePath<THREE.Vector3> {
  const c = new THREE.CurvePath<THREE.Vector3>();
  const p = points.map((q) => new THREE.Vector3(...q));
  let cur = p[0].clone();
  for (let i = 1; i < p.length; i++) {
    const a = p[i];
    if (i < p.length - 1) {
      const dIn = a.clone().sub(p[i - 1]).normalize(), dOut = p[i + 1].clone().sub(a).normalize();
      const r = Math.min(rayon, a.distanceTo(p[i - 1]) / 2, a.distanceTo(p[i + 1]) / 2);
      const e1 = a.clone().addScaledVector(dIn, -r), e2 = a.clone().addScaledVector(dOut, r);
      c.add(new THREE.LineCurve3(cur, e1));
      c.add(new THREE.QuadraticBezierCurve3(e1, a.clone(), e2));
      cur = e2;
    } else c.add(new THREE.LineCurve3(cur, a.clone()));
  }
  return c;
}
const tube = (pts: V3[], seg: number) => {
  const c = chemin(pts);
  return { geo: new THREE.TubeGeometry(c, seg, R, 10, false), long: c.getLength() };
};
const TUBES = memo(() => ({
  couches: Array.from({ length: N }, (_, k) => {
    const y = k * H;
    return tube(
      [
        [XA, y + 0.45, ZA],
        [L - 0.15, y + 0.45, 0.02],
        [-L + 1, y + 0.45, 0.02],
        [-L + 1, y + 1.05, 0.02],
        [XR, y + 1.05, 0.02],
      ],
      420,
    );
  }),
  arrivee: tube([[4.55, HAUT + 0.6, ZA], [XA, HAUT + 0.6, ZA], [XA, 0.3, ZA]], 300),
  retour: tube([[XR, 0.75, 0.02], [XR, HAUT + 0.9, 0.02], [10.5, HAUT + 0.9, 0.02]], 300),
}));

const VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vN;
void main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
uniform float uEau, uCoulis, uT, uLong;
varying vec2 vUv; varying vec3 vN;
void main() {
  float s = vUv.x;
  float lum = 0.32 + 0.68 * max(dot(normalize(vN), normalize(vec3(-0.45, 0.7, 0.55))), 0.0);
  vec3 c = vec3(0.16, 0.17, 0.18) * lum;                       // acier vide
  if (s < uEau) {
    float d = fract((s * uLong - uT * 2.2) / 1.1);
    float tiret = smoothstep(0.0, 0.12, d) * (1.0 - smoothstep(0.32, 0.48, d));
    c = mix(vec3(0.10, 0.55, 1.25), vec3(1.1, 1.75, 2.3), tiret) * (0.75 + 0.25 * lum);  // eau glacée lumineuse
    float front = smoothstep(uEau - 0.012, uEau, s);
    c = mix(c, vec3(1.6, 2.0, 2.4), front * 0.8);
  }
  if (s < uCoulis) {
    c = vec3(0.36, 0.355, 0.34) * lum;                          // coulis gris
    float front = smoothstep(uCoulis - 0.02, uCoulis, s);
    c = mix(c, vec3(0.55, 0.54, 0.52) * lum, front);
  }
  gl_FragColor = vec4(c, 1.0);
}`;
const nouveauTuyau = () => new THREE.ShaderMaterial({ uniforms: { uEau: { value: 0 }, uCoulis: { value: 0 }, uT: { value: 0 }, uLong: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG });
const MATS_TUYAUX = memo(() => Array.from({ length: N + 2 }, nouveauTuyau));

// ——— Béton : une boîte par couche, couleur réglée par sa chaleur ———
const COUCHE_GEO = memo(() => construireBoites([{ at: [0, H / 2, -P / 2], size: [2 * L, H - 0.012, P], c: '#ffffff', grain: 'uni', ecart: 0, pied: 0.86 }]));
const MATS_COUCHES = memo(() => Array.from({ length: N }, () => matBetonSec().clone() as THREE.MeshStandardMaterial));
/** joints sombres entre couches, sur la face coupée */
const JOINTS = memo(() =>
  construireBoites(Array.from({ length: N - 1 }, (_, k): Boite => ({ at: [0, (k + 1) * H, 0.005], size: [2 * L + 0.02, 0.06, 0.03], c: '#2c2724', grain: 'uni', ecart: 0, pied: 1 }))),
);

// ——— Studio : socle de roche, table, fond ———
const SOCLE = memo(() =>
  construireBoites([
    { at: [0, -0.7, -P / 2 + 0.2], size: [2 * L + 4, 1.4, P + 1.2], c: '#4b382c', grain: 'uni', ecart: 0.02 },
    { at: [0, -1.55, -3], size: [70, 0.3, 30], c: '#6a4a34', grain: 'bois', fil: 0, ecart: 0.03 },
  ]),
);
const matFond = memo(() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, '#120e0c');
  d.addColorStop(0.5, '#2c2019');
  d.addColorStop(1, '#3a2a20');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 256);
  const h = g.createRadialGradient(32, 120, 0, 32, 120, 110);
  h.addColorStop(0, 'rgba(120,80,50,0.45)');
  h.addColorStop(1, 'rgba(120,80,50,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, fog: false });
});
const geoFond = new THREE.PlaneGeometry(1, 1);

// ——— Pompe à manivelle (sur le dessus de la colonne, à droite) ———
const POMPE_AT: V3 = [3.4, HAUT, -0.9];
const POMPE = memo(() =>
  construireBoites([
    { at: [0, 0.075, 0], size: [1.9, 0.15, 1.2], c: '#7a5636', grain: 'bois', fil: 0 },
    { at: [0, 0.6, 0], size: [1.0, 0.9, 0.9], c: '#4f6b58', grain: 'uni', ecart: 0.02 },
    { at: [0, 1.28, 0], size: [1.15, 0.46, 1.0], c: '#363d39', grain: 'uni' },
    { at: [0.8, 0.6, 0.45], size: [0.62, 0.16, 0.16], c: '#2d3230', grain: 'uni' },
  ]),
);
const VOLANT = memo(() =>
  construireBoites([
    { at: [0, 0, 0], size: [1.0, 0.1, 0.06], c: '#2b302d', grain: 'uni' },
    { at: [0, 0, 0], size: [0.1, 1.0, 0.06], c: '#2b302d', grain: 'uni' },
    ...Array.from({ length: 12 }, (_, i): Boite => {
      const a = (i / 12) * Math.PI * 2;
      return { at: [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0], size: [0.12, 0.28, 0.08], c: '#3a403c', grain: 'uni', rot: [0, 0, (a * 180) / Math.PI] };
    }),
    { at: [0.42, 0, 0.16], size: [0.08, 0.08, 0.3], c: '#a5642f', grain: 'bois' },
  ]),
);
const matCoulis = new THREE.MeshStandardMaterial({ color: '#8c8984', roughness: 0.35 });

export type PropsColonneCoupe = {
  /** image (flux de l'eau, vapeur) */
  f?: number;
  /** 0 → 1 : l'eau glacée circule, le béton refroidit couche par couche (du bas vers le haut) */
  froid?: number;
  /** 0 → 1 : le coulis gris remplit les serpentins un à un (mettre froid à 1) */
  remplissage?: number;
  /** studio : socle, table, fond (défaut true) */
  studio?: boolean;
};

/** chaleur (0…1) de la couche k pour `froid` */
export const chaleurCouche = (k: number, froid: number) => 1 - E.inOut(clamp((froid - 0.2 - k * 0.085) / 0.26));
/** avancée de l'eau : collecteur d'arrivée, serpentins, retour */
const eau = (froid: number) => ({ arrivee: clamp(froid / 0.09), couche: E.inOut(clamp((froid - 0.07) / 0.14)), retour: clamp((froid - 0.18) / 0.08) });
/** coulis : arrivée, puis chaque serpentin à son tour, du bas vers le haut ; retour au fur et à mesure */
const coulis = (r: number) => {
  const a = clamp(r / 0.06);
  const couche = (k: number) => E.inOut(clamp((r - 0.06 - k * 0.13) / 0.11));
  return { arrivee: a, couche, retour: clamp((r - 0.08) / 0.92) };
};

const S10: Cam = { pos: [5.2, 9.6, 42.5], target: [1.2, 3.2, 0], fov: 40, bokeh: 0 };
/** plus serré sur la pompe et les couches du haut (S13) */
const S13: Cam = { pos: [3.6, 12.6, 34], target: [0.7, 6.0, 0], fov: 40, bokeh: 0.4 };

export const REPERES_COUPE_COLONNE = {
  couches: N,
  hauteur: HAUT,
  /** centre de la couche k sur la face coupée (étiquettes) */
  couche: (k: number): V3 => [0, k * H + H / 2, 0.05],
  /** coude gauche du serpentin de la couche k */
  serpentin: (k: number): V3 => [-L + 1, k * H + 0.75, 0.2],
  /** ligne « 1,50 M » le long du bord gauche de la couche k */
  regle150: (k: number) => ({ bas: [-L - 0.2, k * H, 0.05] as V3, haut: [-L - 0.2, (k + 1) * H, 0.05] as V3 }),
  /** pompe (pied) et place de l'ouvrier qui lève le pouce, sur le dessus de la colonne */
  pompe: POMPE_AT,
  ouvrier: { at: [1.2, HAUT, -1.1] as V3, yaw: 10 },
  chaleurCouche,
  cameras: { s10: S10, s13: S13 },
  ombres: { shadowSize: 16, shadowCenter: [1, 5, -2] as V3 },
};

export const ColonneCoupe: React.FC<PropsColonneCoupe> = ({ f = 0, froid = 0, remplissage = 0, studio = true }) => {
  const T = TUBES();
  const mt = MATS_TUYAUX();
  const mc = MATS_COUCHES();
  const w = eau(froid);
  const g = coulis(remplissage);
  const t = f / 30;
  const regle = (m: THREE.ShaderMaterial, e: number, cg: number, long: number) => {
    m.uniforms.uEau.value = e;
    m.uniforms.uCoulis.value = cg;
    m.uniforms.uT.value = t;
    m.uniforms.uLong.value = long;
  };
  T.couches.forEach((tb, k) => regle(mt[k], w.couche, g.couche(k), tb.long));
  regle(mt[N], w.arrivee, g.arrivee, T.arrivee.long);
  regle(mt[N + 1], w.retour, g.retour, T.retour.long);
  let chaudHaut = 0;
  mc.forEach((m, k) => {
    const h = chaleurCouche(k, froid);
    if (k === N - 1) chaudHaut = h;
    couleurChaleur(h, m.color);
    m.emissive.copy(m.color);
    m.emissiveIntensity = lueurChaleur(h);
  });
  const tour = -remplissage * 26;
  const nivTremie = 1.47 - 0.3 * clamp(remplissage);
  return (
    <group>
      {mc.map((m, k) => (
        <mesh key={k} geometry={COUCHE_GEO().uni} material={m} position={[0, k * H, 0]} castShadow receiveShadow />
      ))}
      <mesh geometry={JOINTS().uni} material={matBetonSec()} />
      {T.couches.map((tb, k) => (
        <mesh key={k} geometry={tb.geo} material={mt[k]} />
      ))}
      <mesh geometry={T.arrivee.geo} material={mt[N]} castShadow />
      <mesh geometry={T.retour.geo} material={mt[N + 1]} castShadow />
      {/* pompe à manivelle */}
      <group position={POMPE_AT}>
        <mesh geometry={POMPE().uni} material={matBetonSec()} castShadow receiveShadow />
        <mesh geometry={POMPE().bois} material={matBois()} castShadow receiveShadow />
        <mesh geometry={cube()} material={matCoulis} position={[0, nivTremie, 0]} scale={[0.95, 0.04, 0.82]} />
        <group position={[-0.2, 0.66, 0.52]} rotation={[0, 0, tour]}>
          <mesh geometry={VOLANT().uni} material={matBetonSec()} castShadow />
          <mesh geometry={VOLANT().bois} material={matBois()} castShadow />
        </group>
      </group>
      <Vapeur f={f} force={chaudHaut} zone={[-5.5, -4.5, 5.5, -0.5]} y={HAUT} n={34} hauteur={3} taille={0.75} graine={5} />
      {studio ? (
        <>
          <mesh geometry={SOCLE().uni} material={matBetonSec()} receiveShadow castShadow />
          <mesh geometry={SOCLE().bois} material={matBois()} receiveShadow />
          <mesh geometry={geoFond} material={matFond()} position={[0, 8, -40]} scale={[140, 110, 1]} />
        </>
      ) : null}
    </group>
  );
};
