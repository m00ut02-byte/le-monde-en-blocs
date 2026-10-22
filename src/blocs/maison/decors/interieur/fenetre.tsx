import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { Boite, Boites, construireBoites, memo } from '../../../parachute/decors/interieurs/outils';
import { ENTREE_AIR, FENETRE_CUISINE as FC, PLAFOND, SOL, X_COUPE, Z_AVANT } from './cotes';
import { Bloc, Blocs, clamp01, hh, lisse } from './cubes';
import { AirNeuf } from './effets';
import { Mobilier } from './mobilier';

// Gros plan de la fenêtre de la cuisine vue de l'intérieur (S13-S14). Derrière la vitre, un vrai dehors d'hiver (jardin
// enneigé, arbre, clôture, ciel gris) ; PAR-DESSUS, un voile de buée blanc givré (pixels) qui gagne depuis les bords et le
// bas ; des coulures verticales qui laissent des traînées claires où l'on revoit le dehors ; une tache noir-verdâtre qui
// s'étend dans l'angle du mur et du dormant ; désembuage du haut vers le bas quand l'air neuf entre par la grille.

const HASH = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }';
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const FRAG_BUEE = `
uniform float uBuee, uDes, uGouttes, uT, uLum;
uniform vec2 uCells;
varying vec2 vUv;
${HASH}
void main(){
  vec2 c = floor(vUv * uCells);
  vec2 uv = (c + 0.5) / uCells;
  float n = h(c), n2 = h(floor(c / 3.0) + 7.0);
  float bord = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float seuil = 0.08 + 0.6 * smoothstep(0.0, 0.3, bord) + 0.2 * uv.y + 0.18 * n2 + 0.06 * n;
  float fog = smoothstep(seuil - 0.04, seuil + 0.04, uBuee * 1.3);
  float ligne = 1.18 - uDes * 1.55;
  fog *= 1.0 - smoothstep(ligne - 0.1, ligne + 0.02, uv.y + 0.14 * n2);
  float dense = 0.66 + 0.22 * (1.0 - smoothstep(0.0, 0.22, bord)) + 0.1 * n;
  vec3 col = mix(vec3(0.86, 0.89, 0.92), vec3(1.0), n);
  float clair = 0.0, perle = 0.0, ombre = 0.0;
  float lx = 1.0 / uCells.x, ly = 1.0 / uCells.y;
  for (int k = 0; k < 10; k++) {
    float fk = float(k);
    float actif = step(fk / 10.0, uGouttes * 1.05 - 0.02);
    float x = 0.06 + 0.88 * h(vec2(fk, 3.7));
    float per = 80.0 + 60.0 * h(vec2(fk, 5.3));
    float tt = mod(uT + h(vec2(fk, 8.1)) * per, per) / per;
    float y0 = 0.55 + 0.38 * h(vec2(fk, 9.9));
    float pr = clamp(tt * 1.2 + 0.04 * sin(tt * 22.0 + fk), 0.0, 1.0);
    float yh = y0 - pr * (y0 + 0.02);
    float xs = x + 0.01 * sin(floor(uv.y * 14.0) + fk);
    float dx = abs(uv.x - xs);
    clair = max(clair, actif * step(dx, lx * 1.05) * step(yh, uv.y) * step(uv.y, y0));
    float t = actif * step(0.3, uBuee) * (1.0 - smoothstep(0.0, 0.5, uDes));
    perle = max(perle, t * step(dx, lx * 1.6) * step(abs(uv.y - yh), ly * 1.6));
    ombre = max(ombre, t * step(dx, lx * 1.6) * step(abs(uv.y - (yh - ly * 2.2)), ly * 0.7));
  }
  float alpha = fog * dense * (1.0 - clair * 0.94);
  col = mix(col, vec3(0.6, 0.65, 0.7), ombre);
  alpha = max(alpha, ombre * 0.85 * step(0.1, fog));
  col = mix(col, vec3(0.98, 1.0, 1.0), perle);
  alpha = max(alpha, perle * 0.96);
  float film = step(uv.y, 0.03) * uGouttes * (1.0 - uDes);
  col = mix(col, vec3(0.94, 0.97, 1.0), film);
  alpha = max(alpha, film * 0.55);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * uLum, alpha);
}`;

/** Matière de buée (une par vitre : ses uniforms bougent à chaque image). */
function useMatBuee(cells: [number, number]) {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uBuee: { value: 0 }, uDes: { value: 0 }, uGouttes: { value: 0 }, uT: { value: 0 }, uLum: { value: 1 }, uCells: { value: new THREE.Vector2(cells[0], cells[1]) } },
        vertexShader: VERT,
        fragmentShader: FRAG_BUEE,
        transparent: true,
        depthWrite: false,
      }),
    [cells[0], cells[1]],
  );
}

export type PropsBuee = { f: number; buee: number; gouttes?: number; desembue?: number; lum?: number; at: V3; taille: [number, number]; rotY?: number };
/** Voile de buée sur une vitre (plan tourné vers −Z par défaut, côté intérieur). */
export const BueeVitre: React.FC<PropsBuee> = ({ f, buee, gouttes = 0, desembue = 0, lum = 1, at, taille, rotY = Math.PI }) => {
  const m = useMatBuee([Math.round(taille[0] * 40), Math.round(taille[1] * 40)]);
  m.uniforms.uBuee.value = clamp01(buee);
  m.uniforms.uDes.value = clamp01(desembue);
  m.uniforms.uGouttes.value = clamp01(gouttes);
  m.uniforms.uT.value = f;
  m.uniforms.uLum.value = lum;
  if (buee <= 0.005) return null;
  return (
    <mesh position={at} rotation={[0, rotY, 0]} material={m} renderOrder={7}>
      <planeGeometry args={taille} />
    </mesh>
  );
};

const FRAG_MOISI = `
uniform float uM, uRayon;
uniform vec2 uCells, uCoin, uTaille;
varying vec2 vUv;
${HASH}
void main(){
  vec2 c = floor(vUv * uCells);
  vec2 uv = (c + 0.5) / uCells;
  float n = h(c), n2 = h(floor(c / 3.0) + 17.0), n3 = h(floor(c / 7.0) + 41.0);
  float d = length((uv - uCoin) * uTaille);
  float front = (uM * uRayon - d + ((n3 - 0.5) * 0.3 + (n2 - 0.5) * 0.16 + (n - 0.5) * 0.07) * uRayon) / uRayon;
  float coeur = step(0.0, front);
  float halo = step(-0.12, front) * (1.0 - coeur);
  float spore = step(0.88, n) * step(-0.3, front) * (1.0 - coeur) * step(0.02, uM);
  vec3 noir = mix(vec3(0.003, 0.006, 0.003), vec3(0.012, 0.022, 0.01), n);
  vec3 vert = mix(vec3(0.03, 0.045, 0.022), vec3(0.055, 0.07, 0.032), n);
  vec3 col = coeur > 0.5 ? noir : vert;
  float alpha = coeur * 0.97 + halo * 0.6 * (0.5 + 0.5 * n2) + spore * 0.9;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(col, alpha);
}`;

const Moisi: React.FC<{ m: number; at: V3; rot: V3; taille: [number, number]; coin: [number, number]; rayon: number }> = ({ m, at, rot, taille, coin, rayon }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uM: { value: 0 },
          uRayon: { value: rayon },
          uCells: { value: new THREE.Vector2(Math.max(2, Math.round(taille[0] * 40)), Math.max(2, Math.round(taille[1] * 40))) },
          uCoin: { value: new THREE.Vector2(coin[0], coin[1]) },
          uTaille: { value: new THREE.Vector2(taille[0], taille[1]) },
        },
        vertexShader: VERT,
        fragmentShader: FRAG_MOISI,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [taille[0], taille[1], coin[0], coin[1], rayon],
  );
  mat.uniforms.uM.value = m;
  if (m <= 0.005) return null;
  return (
    <mesh position={at} rotation={rot} material={mat} renderOrder={6}>
      <planeGeometry args={taille} />
    </mesh>
  );
};

/** Tache noir-verdâtre qui part de l'angle mur-dormant en haut de la fenêtre (x = 3,0 ; y = 2,2) : mur, tableau, linteau, dormant ; une seconde au coin bas. */
export const Moisissure: React.FC<{ moisissure: number }> = ({ moisissure }) => {
  const m = clamp01(moisissure);
  return (
    <group>
      <Moisi m={m} at={[3.325, 2.1, Z_AVANT - 0.004]} rot={[0, Math.PI, 0]} taille={[0.65, 1.3]} coin={[1, 0.577]} rayon={0.5} />
      <Moisi m={m} at={[2.65, FC.y1 - 0.004, 2.76]} rot={[Math.PI / 2, 0, 0]} taille={[0.7, 0.12]} coin={[1, 0]} rayon={0.42} />
      <Moisi m={m} at={[FC.x1 - 0.004, 1.7, 2.76]} rot={[0, -Math.PI / 2, 0]} taille={[0.12, 1.0]} coin={[0, 1]} rayon={0.45} />
      <Moisi m={m * 0.85} at={[FC.x1 - 0.1, FC.y1 - 0.1, 2.816]} rot={[0, Math.PI, 0]} taille={[0.2, 0.2]} coin={[0, 1]} rayon={0.12} />
      <Moisi m={(m - 0.2) * 1.25} at={[FC.x1 + 0.2, FC.y0 + 0.16, Z_AVANT - 0.004]} rot={[0, Math.PI, 0]} taille={[0.4, 0.4]} coin={[1, 0.1]} rayon={0.3} />
    </group>
  );
};

// ——— Décor du gros plan : mur intérieur (enduit) percé de la fenêtre, pignon, plafond, menuiserie ———
const lotFenetre = memo(() => {
  const L: Boite[] = [];
  const p = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string, g: 'bois' | 'uni' = 'uni', e = 0.02) =>
    L.push({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], c, grain: g, ecart: e, pied: 0.94 });
  const ENDUIT = '#e2d6c2';
  const Z1 = FC.zExt;
  p(-0.5, SOL, Z_AVANT, FC.x0, PLAFOND, Z1, ENDUIT);
  p(FC.x1, SOL, Z_AVANT, X_COUPE, PLAFOND, Z1, ENDUIT);
  p(FC.x0, SOL, Z_AVANT, FC.x1, FC.y0, Z1, ENDUIT);
  p(FC.x0, FC.y1, Z_AVANT, FC.x1, PLAFOND, Z1, ENDUIT);
  p(X_COUPE, SOL, -0.3, X_COUPE + 0.25, PLAFOND, Z1, '#dccfba'); // pignon
  p(-0.5, PLAFOND, -0.3, X_COUPE + 0.25, PLAFOND + 0.15, Z1, '#e9e1d3'); // plafond
  const B = '#f3f0e8', zc0 = 2.82, zc1 = 2.9;
  p(FC.x0, FC.y0, zc0, FC.x0 + 0.06, FC.y1, zc1, B, 'bois');
  p(FC.x1 - 0.06, FC.y0, zc0, FC.x1, FC.y1, zc1, B, 'bois');
  p(FC.x0, FC.y0, zc0, FC.x1, FC.y0 + 0.07, zc1, B, 'bois');
  p(FC.x0, FC.y1 - 0.06, zc0, FC.x1, FC.y1, zc1, B, 'bois');
  p(2.36, FC.y0, zc0 - 0.01, 2.44, FC.y1, zc1, B, 'bois');
  p(2.335, 1.52, zc0 - 0.04, 2.355, 1.66, zc0 - 0.01, '#c9ced4');
  p(FC.x0 - 0.08, FC.y0 - 0.04, Z_AVANT - 0.12, FC.x1 + 0.08, FC.y0 + 0.005, zc0, '#efebe2', 'bois'); // appui intérieur
  return construireBoites(L);
});

// ——— Dehors d'hiver : arbre nu enneigé, clôture, sol de neige, toile de fond (ciel gris, rideau d'arbres) ———
const lotDehors = memo(() => {
  const L: Boite[] = [];
  const TRONC = '#4b3b30', NEIGE = '#f4f7fa';
  const ax = 3.55, az = 7.6;
  L.push({ at: [ax, 1.3, az], size: [0.26, 2.6, 0.26], c: TRONC, grain: 'bois', fil: 1 });
  const branches: [number, number, number, number][] = [
    // hauteur, longueur, inclinaison (deg, vers +x si > 0), lacet (deg)
    [1.45, 1.2, 52, 0], [1.75, 1.05, -48, 10], [2.1, 0.9, 40, 160], [2.35, 0.8, -38, -150], [2.55, 0.7, 25, 70], [2.6, 0.55, -20, -60],
  ];
  for (const [y, l, inc, lac] of branches) {
    const at: V3 = [ax, y + l / 2, az];
    L.push({ at, size: [0.11, l, 0.11], c: TRONC, grain: 'bois', fil: 1, rot: [0, lac, -inc], pivot: [ax, y, az] });
    L.push({ at: [ax + (inc > 0 ? -0.06 : 0.06), y + l / 2, az], size: [0.05, l * 0.85, 0.1], c: NEIGE, grain: 'uni', rot: [0, lac, -inc], pivot: [ax, y, az], pied: 1, ecart: 0.02 });
  }
  L.push({ at: [ax, 2.62, az], size: [0.3, 0.06, 0.3], c: NEIGE, grain: 'uni', pied: 1 });
  // clôture de bois au fond du jardin, neige sur la lisse
  for (let x = -1.2; x < 7.5; x += 0.55) {
    L.push({ at: [x, 0.45, 11], size: [0.1, 0.9, 0.1], c: '#6a5444', grain: 'bois', fil: 1 });
    L.push({ at: [x, 0.92, 11], size: [0.14, 0.05, 0.14], c: NEIGE, grain: 'uni', pied: 1 });
  }
  L.push({ at: [3.15, 0.62, 11.06], size: [8.8, 0.1, 0.05], c: '#6a5444', grain: 'bois', fil: 0 });
  L.push({ at: [3.15, 0.69, 11.06], size: [8.8, 0.04, 0.09], c: NEIGE, grain: 'uni', pied: 1 });
  // congères
  for (let i = 0; i < 14; i++) L.push({ at: [-1 + hh(i, 1) * 8.5, 0.06, 4 + hh(i, 2) * 6.5], size: [0.6 + hh(i, 3), 0.12 + hh(i, 4) * 0.12, 0.5 + hh(i, 5) * 0.6], c: NEIGE, grain: 'uni', pied: 1, ecart: 0.02 });
  return construireBoites(L);
});

const texFond = memo(() => {
  const w = 120, hgt = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hgt;
  const g = c.getContext('2d')!;
  const hor = 56; // ligne d'horizon (y = 0 du monde)
  for (let y = 0; y < hor; y++) {
    const t = y / hor;
    g.fillStyle = `rgb(${Math.round(172 + 50 * t)},${Math.round(180 + 46 * t)},${Math.round(194 + 38 * t)})`;
    g.fillRect(0, y, w, 1);
  }
  // rideau d'arbres lointains (deux plans) et silhouette d'une ferme
  for (let pass = 0; pass < 2; pass++) {
    const coul = pass === 0 ? 'rgb(150,160,174)' : 'rgb(104,114,128)';
    g.fillStyle = coul;
    for (let x = 0; x < w; x++) {
      const ht = (pass === 0 ? 8 : 4) + Math.floor(hh(x * 3 + pass * 99, 1) * (pass === 0 ? 6 : 5)) + (x % 7 === 0 ? 3 : 0);
      g.fillRect(x, hor - ht, 1, ht);
    }
  }
  g.fillStyle = 'rgb(126,98,86)';
  g.fillRect(78, hor - 9, 12, 5);
  g.fillStyle = 'rgb(232,236,240)';
  for (let k = 0; k < 8; k++) g.fillRect(77 + k / 2, hor - 13 + k / 2, 14 - k, 1);
  for (let y = hor; y < hgt; y++)
    for (let x = 0; x < w; x++) {
      const v = 226 + Math.floor(hh(x * 57 + y, 5) * 18);
      g.fillStyle = `rgb(${v - 6},${v - 2},${v + 4})`;
      g.fillRect(x, y, 1, 1);
    }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

/** Flocons qui tombent dehors (instanciés). */
function flocons(f: number): Bloc[] {
  const out: Bloc[] = [];
  for (let i = 0; i < 60; i++) {
    const P = 150 + hh(i, 1) * 80, t = ((f + hh(i, 2) * P) % P) / P;
    out.push({ p: [0.6 + hh(i, 3) * 5 + 0.15 * Math.sin(t * 9 + i), 3.4 - t * 3.5, 3.6 + hh(i, 4) * 5.5], s: 0.022 + 0.012 * hh(i, 5) });
  }
  return out;
}

export type PropsFenetreCuisine = {
  f: number;
  /** 0 → 1 : le voile de buée blanc givré gagne la vitre depuis les bords et le bas, par-dessus le dehors */
  buee?: number;
  /** 0 → 1 : nombre de coulures verticales (traînées claires où l'on revoit le dehors, perle en tête, film d'eau en bas) */
  gouttes?: number;
  /** 0 → 1 : la tache noir-verdâtre s'étend depuis l'angle mur-dormant (haut de la fenêtre) ; une seconde au coin bas dès 0,2 */
  moisissure?: number;
  /** 0 → 1 : la grille d'entrée d'air se pose, l'air neuf (cubes bleu clair) entre, la vitre se dégage du haut vers le bas */
  desembue?: number;
};

/**
 * Gros plan autonome (S13-S14), aux vraies cotes de la cuisine : à poser SEUL dans un `<Stage>` (sans `MaisonTerrain`),
 * caméra `REPERES_INTERIEUR.cameras.fenetre`, look `interieur`.
 */
export const FenetreCuisine: React.FC<PropsFenetreCuisine> = ({ f, buee = 0, gouttes = 0, moisissure = 0, desembue = 0 }) => {
  const d = clamp01(desembue);
  const kg = d > 0 ? E.outBack(clamp01(d / 0.18)) : 0;
  return (
    <group>
      <Mobilier poele={false} />
      <Boites lot={lotFenetre()} />
      {/* vitre */}
      <mesh position={[(FC.x0 + FC.x1) / 2, (FC.y0 + FC.y1) / 2, 2.865]} renderOrder={3}>
        <planeGeometry args={[FC.x1 - FC.x0 - 0.1, FC.y1 - FC.y0 - 0.1]} />
        <meshStandardMaterial color="#b9c8d4" transparent opacity={0.1} roughness={0.04} metalness={0.3} depthWrite={false} />
      </mesh>
      <BueeVitre
        f={f}
        buee={buee}
        gouttes={gouttes}
        desembue={d}
        lum={0.97}
        at={[(FC.x0 + FC.x1) / 2, (FC.y0 + FC.y1) / 2 + 0.005, 2.85]}
        taille={[FC.x1 - FC.x0 - 0.12, FC.y1 - FC.y0 - 0.12]}
      />
      <Moisissure moisissure={moisissure} />
      {/* dehors */}
      <mesh position={[3, 0, 11.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 17]} />
        <meshStandardMaterial color="#eef2f6" roughness={1} />
      </mesh>
      <Boites lot={lotDehors()} />
      <mesh position={[4, 3, 20]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[18, 8]} />
        <meshBasicMaterial map={texFond()} color="#e6e9ee" fog={false} />
      </mesh>
      <Blocs blocs={flocons(f)} couleur="#ffffff" emissif="#dfe8f4" force={0.5} max={60} />
      <pointLight position={[2.6, 2.3, 4.2]} color="#d5e2f3" intensity={3} distance={6} decay={1.6} />
      <pointLight position={[1.2, 2.2, 0.3]} color="#ffd2a0" intensity={2.2} distance={5} decay={1.6} />
      {kg > 0.001 ? (
        <group position={[ENTREE_AIR[0], ENTREE_AIR[1] + 0.06, ENTREE_AIR[2] - 0.012]} scale={kg}>
          <mesh>
            <boxGeometry args={[0.72, 0.08, 0.024]} />
            <meshStandardMaterial color="#f1f2f2" roughness={0.6} />
          </mesh>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[-0.3 + i * 0.075, 0, -0.013]}>
              <boxGeometry args={[0.03, 0.05, 0.004]} />
              <meshStandardMaterial color="#5b6168" />
            </mesh>
          ))}
        </group>
      ) : null}
      <AirNeuf f={f} force={lisse(0.08, 0.3, d)} depart={[ENTREE_AIR[0], ENTREE_AIR[1] + 0.04, ENTREE_AIR[2]]} portee={1.0} />
    </group>
  );
};
