import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Coin, demiCoteA, GABARIT, SIGNES_COIN } from './gabarit';

// Contour pointillé de la FUTURE pyramide : quatre arêtes jusqu'au sommet, en tirets épais clairs à bord
// sombre, tracées au-dessus des assises déjà posées.
//
// Les tirets sont fixes dans le monde (ancrés au sommet : ils ne glissent pas quand la pyramide monte) ;
// leur ÉPAISSEUR est calculée à l'écran : une largeur en unités du monde, bornée entre un minimum et un
// maximum en pixels. De très loin (S03, S07) ils gardent donc une épaisseur lisible sur téléphone ; de près
// (arrivée de S11) ils ne deviennent pas des poutres. Ni brume ni étalonnage de la pierre : ce sont des
// traits de dessin posés dans le ciel (ils restent cachés par ce qui est construit devant eux).

/** Longueur d'une arête (du coin de la base au sommet). */
export const LONGUEUR_ARETE = Math.hypot(GABARIT.demiCote * Math.SQRT2, GABARIT.hauteur);
/** Pas des tirets le long de l'arête et longueur d'un tiret (unités). */
export const PAS_TIRET = 14;
export const LONGUEUR_TIRET = 8.5;

const COINS: Coin[] = ['NE', 'NO', 'SE', 'SO'];

type Tirets = { a: number[]; b: number[]; coin: number[]; idx: number[]; n: number };
const vide = (): Tirets => ({ a: [], b: [], coin: [], idx: [], n: 0 });
function tiret(t: Tirets, A: [number, number, number], B: [number, number, number]) {
  const base = t.n;
  for (const [le, cote] of [[0, -1], [1, -1], [1, 1], [0, 1]] as const) {
    t.a.push(A[0], A[1], A[2]);
    t.b.push(B[0], B[1], B[2]);
    t.coin.push(le, cote);
    t.n++;
  }
  t.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function finir(t: Tirets): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.a, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(t.b, 3));
  g.setAttribute('aCoin', new THREE.Float32BufferAttribute(t.coin, 2));
  g.setIndex(t.idx);
  // les tirets sont élargis à l'écran par le shader : pas de tri par boîte englobante
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, GABARIT.hauteur / 2, 0), 400);
  return g;
}

const geoAretes = new Map<string, THREE.BufferGeometry>();
/** Les tirets des quatre arêtes, du sommet vers la base (un tiret part du sommet sur chaque arête) ; en cache par pas. */
function aretes(pas: number, longueur: number): THREE.BufferGeometry {
  const cle = `${pas}:${longueur}`;
  const deja = geoAretes.get(cle);
  if (deja) return deja;
  const t = vide();
  const L = LONGUEUR_ARETE;
  const point = (coin: Coin, s: number): [number, number, number] => {
    const y = GABARIT.hauteur * (1 - Math.min(L, s) / L);
    const [sx, sz] = SIGNES_COIN[coin];
    const h = demiCoteA(y);
    return [sx * h, y, sz * h];
  };
  for (const coin of COINS) for (let s = 0; s < L - 0.5; s += pas) tiret(t, point(coin, s), point(coin, s + longueur));
  const g = finir(t);
  geoAretes.set(cle, g);
  return g;
}

let geoCarre: THREE.BufferGeometry | null = null;
const TIRETS_PAR_COTE = 12;
/** Un carré de demi-côté 1 dans le plan y = 0 (mis à l'échelle pour le pied du contour), tirets partant des coins. */
function carre(): THREE.BufferGeometry {
  if (geoCarre) return geoCarre;
  const t = vide();
  const pas = 2 / (TIRETS_PAR_COTE - 0.4);
  const long = pas * 0.6;
  const coins: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let c = 0; c < 4; c++) {
    const [ax, az] = coins[c], [bx, bz] = coins[(c + 1) % 4];
    const P = (u: number): [number, number, number] => [ax + (bx - ax) * u, 0, az + (bz - az) * u];
    for (let k = 0; k < TIRETS_PAR_COTE; k++) tiret(t, P((k * pas) / 2), P(Math.min(1, (k * pas + long) / 2)));
  }
  geoCarre = finir(t);
  geoCarre.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2);
  return geoCarre;
}

const VERTEX = /* glsl */ `
attribute vec3 aB;
attribute vec2 aCoin;
uniform vec2 uRes;
uniform float uLargeur;
uniform float uPxMin;
uniform float uPxMax;
uniform float uBord;
varying vec2 vPx;
varying vec2 vDemi;
varying float vY;
void main() {
  vec4 wa = modelMatrix * vec4(position, 1.0);
  vec4 wb = modelMatrix * vec4(aB, 1.0);
  // les tirets sont tirés vers la caméra d'une fraction d'unité (et d'un peu plus au loin, où la profondeur est
  // moins précise) : ils passent devant la pierre qu'ils longent, jamais à travers la pyramide
  vec4 va = viewMatrix * wa;
  vec4 vb = viewMatrix * wb;
  float da = length(va.xyz), db = length(vb.xyz);
  va.xyz *= 1.0 - min(0.5, max(0.35, 0.0016 * da) / max(da, 0.001));
  vb.xyz *= 1.0 - min(0.5, max(0.35, 0.0016 * db) / max(db, 0.001));
  vec4 ca = projectionMatrix * va;
  vec4 cb = projectionMatrix * vb;
  vY = mix(wa.y, wb.y, aCoin.x);
  vPx = vec2(0.0);
  vDemi = vec2(1.0);
  // un tiret qui traverse le plan de la caméra n'est pas dessiné (ils sont courts : on n'en perd qu'un)
  if (ca.w < 0.3 || cb.w < 0.3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 pa = ca.xy / ca.w * uRes * 0.5;
  vec2 pb = cb.xy / cb.w * uRes * 0.5;
  vec2 d = pb - pa;
  float len = max(length(d), 0.001);
  vec2 dir = d / len;
  vec2 nrm = vec2(-dir.y, dir.x);
  vec4 c = mix(ca, cb, aCoin.x);
  // pixels par unité du monde à cette profondeur
  float ppu = 0.5 * uRes.y * projectionMatrix[1][1] / c.w;
  float demiL = 0.5 * clamp(uLargeur * ppu, uPxMin, uPxMax) + uBord;
  vec2 dec = nrm * aCoin.y * demiL + dir * (aCoin.x * 2.0 - 1.0) * uBord;
  c.xy += dec * 2.0 / uRes * c.w;
  gl_Position = c;
  vPx = vec2((aCoin.x - 0.5) * (len + 2.0 * uBord), aCoin.y * demiL);
  vDemi = vec2(0.5 * len + uBord, demiL);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uClair;
uniform vec3 uSombre;
uniform float uBord;
uniform float uOpacite;
uniform float uYMin;
uniform float uYMax;
uniform float uYTrace;
varying vec2 vPx;
varying vec2 vDemi;
varying float vY;
void main() {
  if (vY < uYMin || vY > uYMax || vY > uYTrace) discard;
  float bord = min(vDemi.x - abs(vPx.x), vDemi.y - abs(vPx.y));
  float k = smoothstep(uBord - 0.6, uBord + 0.6, bord);
  gl_FragColor = vec4(mix(uSombre, uClair, k), uOpacite);
  #include <colorspace_fragment>
}`;

export type PropsContour = {
  /**
   * Hauteur (y) à partir de laquelle le contour est tracé : passer le nombre d'assises posées (même valeur,
   * fractionnaire ou non, que <Pyramide assises>). Défaut 0 : toute la pyramide.
   */
  depuis?: number;
  /** hauteur (y) où le contour s'arrête (défaut : le sommet, 150) */
  jusqua?: number;
  /** tracé progressif, de `depuis` (0) jusqu'au sommet (1) ; défaut 1 */
  trace?: number;
  /** ajoute le carré en tirets au pied du contour (à la hauteur `depuis`) ; défaut false : les quatre arêtes seules */
  pied?: boolean;
  /** largeur des tirets en unités du monde (défaut 1,4)… */
  largeur?: number;
  /** … bornée à l'écran entre `pxMin` et `pxMax` pixels (défauts 9 et 26, pour une image de 1080 de large) */
  pxMin?: number;
  pxMax?: number;
  /** épaisseur du bord sombre, en pixels (défaut 3) */
  bord?: number;
  /** couleur des tirets (défaut blanc chaud) et de leur bord (défaut brun très sombre) */
  couleur?: string;
  couleurBord?: string;
  /** luminosité des tirets (défaut 1,7 : ils restent blancs après l'étalonnage « film ») */
  eclat?: number;
  /** opacité d'ensemble, 0 → 1 (défaut 1) */
  opacite?: number;
  /**
   * Pas des tirets le long des arêtes, en unités (défaut 14 = PAS_TIRET, pensé pour les grands reculs). Pour un plan
   * tourné SUR le chantier (passage du coin en S11), passer 5 : de près, on voit alors une file de tirets monter dans
   * le ciel, et non un seul. Garder une valeur FIXE pendant un plan (une géométrie en cache par valeur).
   */
  pas?: number;
  /** longueur d'un tiret (défaut : 0,6 × pas) */
  tiret?: number;
};

/**
 * Le contour pointillé de la future pyramide. À poser dans la même scène que <Pyramide>, au même endroit
 * (pyramide centrée à l'origine) : `<ContourPointille depuis={n} />` avec n = nombre d'assises posées.
 */
export const ContourPointille: React.FC<PropsContour> = ({
  depuis = 0,
  jusqua = GABARIT.hauteur,
  trace = 1,
  pied = false,
  largeur = 1.4,
  pxMin = 9,
  pxMax = 26,
  bord = 3,
  couleur = '#fff8e6',
  couleurBord = '#2b1d12',
  eclat = 1.7,
  opacite = 1,
  pas = PAS_TIRET,
  tiret: longueurTiret,
}) => {
  const size = useThree((s) => s.size);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        uniforms: {
          uRes: { value: new THREE.Vector2(1080, 1920) },
          uLargeur: { value: 1.4 },
          uPxMin: { value: 9 },
          uPxMax: { value: 26 },
          uBord: { value: 3 },
          uClair: { value: new THREE.Color() },
          uSombre: { value: new THREE.Color() },
          uOpacite: { value: 1 },
          uYMin: { value: 0 },
          uYMax: { value: GABARIT.hauteur },
          uYTrace: { value: GABARIT.hauteur },
        },
      }),
    [],
  );
  // l'épaisseur est pensée pour 1080 de large : on la met à l'échelle si le canevas est plus petit (aperçu)
  const k = size.width / 1080;
  const U = mat.uniforms;
  U.uRes.value.set(size.width, size.height);
  U.uLargeur.value = largeur;
  U.uPxMin.value = pxMin * k;
  U.uPxMax.value = pxMax * k;
  U.uBord.value = bord * k;
  U.uClair.value.set(couleur).multiplyScalar(eclat);
  U.uSombre.value.set(couleurBord);
  U.uOpacite.value = Math.max(0, Math.min(1, opacite));
  const y0 = Math.max(0, Math.min(GABARIT.hauteur, depuis));
  U.uYMin.value = y0 - 0.001;
  U.uYMax.value = jusqua + 0.001;
  U.uYTrace.value = y0 + (GABARIT.hauteur - y0) * Math.max(0, Math.min(1, trace)) + 0.001;
  if (opacite <= 0.001 || trace <= 0) return null;
  const h = demiCoteA(y0);
  return (
    <group>
      <mesh geometry={aretes(Math.max(1, pas), longueurTiret ?? (pas === PAS_TIRET ? LONGUEUR_TIRET : Math.max(1, pas) * 0.6))} material={mat} renderOrder={6} frustumCulled={false} />
      {pied && h > 0.5 ? <mesh geometry={carre()} material={mat} position={[0, y0 + 0.02, 0]} scale={[h, 1, h]} renderOrder={6} frustumCulled={false} /> : null}
    </group>
  );
};
