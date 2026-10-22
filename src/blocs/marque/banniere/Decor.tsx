import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import type { Immeuble } from './monde';

// Le décor « hors grille » de la bannière : ciel d'aube peint, soleil en pixels, cumulus en blocs, lave,
// panache du volcan, ville aux fenêtres allumées, grue. Tout est immobile (image fixe).

// ---------------------------------------------------------------------------------------------
// Ciel d'aube : bleu nuit en haut, mauve à l'horizon, lueur chaude serrée autour du soleil, étoiles carrées
// ---------------------------------------------------------------------------------------------

export type Ciel = {
  bas: string;
  milieu: string;
  haut: string;
  /** halo : couleur au ras du disque (ambre) */
  lueur1: string;
  /** halo : couleur au loin (orange profond, il se fond dans le bleu nuit sans virer au rose) */
  lueur2: string;
  /** bande chaude sur l'horizon, du côté du soleil */
  bande: string;
  /** force du liseré serré (0 → 1) et sa portée au-delà du disque, en radians */
  gain1: number;
  portee1: number;
  /** force du grand halo (0 → 1) et sa portée au-delà du disque, en radians */
  gain2: number;
  portee2: number;
  /** bande d'horizon : force, demi-largeur en azimut (radians), hauteur (pente) */
  gainBande: number;
  largeurBande: number;
  hauteurBande: number;
  etoiles: number;
};

/** `rayon` = rayon apparent du disque du soleil (radians) : le halo part de son bord. */
export const CielAube: React.FC<{ ciel: Ciel; soleil: V3; rayon: number; centre: V3 }> = ({ ciel, soleil, rayon, centre }) => {
  const dpr = useThree((s) => s.gl.getPixelRatio());
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          bas: { value: new THREE.Color() },
          milieu: { value: new THREE.Color() },
          haut: { value: new THREE.Color() },
          lueur1: { value: new THREE.Color() },
          lueur2: { value: new THREE.Color() },
          bande: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3() },
          halo: { value: new THREE.Vector4() },
          rayon: { value: 0.08 },
          bandeP: { value: new THREE.Vector3() },
          etoiles: { value: 1 },
          echelle: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 bas; uniform vec3 milieu; uniform vec3 haut; uniform vec3 lueur1; uniform vec3 lueur2; uniform vec3 bande;
          uniform vec3 sunDir; uniform vec4 halo; uniform float rayon; uniform vec3 bandeP; uniform float etoiles; uniform float echelle;
          varying vec3 vDir;
          float h21(vec2 p) {
            uvec2 q = uvec2(ivec2(floor(p)) + 65536);
            uint h = q.x * 1597334677u ^ q.y * 3812015801u;
            h = (h ^ (h >> 15)) * 0x2c1b3c6du; h ^= h >> 12; h *= 0x297a2d39u; h ^= h >> 15;
            return float(h) * (1.0 / 4294967296.0);
          }
          void main() {
            vec3 d = normalize(vDir);
            float e = d.y;
            vec3 col = mix(bas, milieu, smoothstep(-0.01, 0.13, e));
            col = mix(col, haut, smoothstep(0.08, 0.40, e));
            float ang = acos(clamp(dot(d, sunDir), -1.0, 1.0));
            float az = acos(clamp(dot(normalize(d.xz), normalize(sunDir.xz)), -1.0, 1.0));
            // bande chaude sur l'horizon, serrée autour du soleil
            float kb = bandeP.x * exp(-max(e, 0.0) / bandeP.z) * exp(-az * az / (2.0 * bandeP.y * bandeP.y));
            // halo : il part du bord du disque et s'éteint vite (le texte est sur du bleu nuit)
            float dd = max(ang - rayon, 0.0);
            float k1 = exp(-dd / halo.y);
            float k2 = exp(-(dd * dd) / (halo.w * halo.w));
            float k = clamp(halo.x * k1 + halo.z * k2, 0.0, 1.0);
            float chaud = clamp(max(k, kb), 0.0, 1.0);
            // étoiles carrées, calées sur les pixels de l'image (aucune dans le halo)
            vec2 g = floor(gl_FragCoord.xy / (4.0 * echelle));
            vec2 gg = floor(g / 13.0);
            float r = h21(gg + 3.0);
            if (r > 0.42) {
              vec2 p = floor(vec2(h21(gg + 7.0), h21(gg + 11.0)) * 12.0);
              vec2 q = g - gg * 13.0 - p;
              float gros = step(0.9, r);
              if (q.x >= 0.0 && q.y >= 0.0 && q.x <= gros && q.y <= gros) {
                float t = h21(gg + 19.0);
                vec3 teinte = t < 0.3 ? vec3(1.0, 0.86, 0.7) : t > 0.7 ? vec3(0.72, 0.8, 1.0) : vec3(1.0, 0.96, 0.86);
                col += teinte * (0.25 + 0.75 * t) * etoiles * smoothstep(0.09, 0.24, e) * (1.0 - smoothstep(0.02, 0.3, chaud));
              }
            }
            col = mix(col, bande, clamp(kb, 0.0, 1.0));
            col = mix(col, mix(lueur2, lueur1, clamp(k1 * 1.15, 0.0, 1.0)), k);
            col = mix(col, bas * 0.55, smoothstep(0.0, -0.04, e));
            col += (h21(gl_FragCoord.xy) - 0.5) * 0.004;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [],
  );
  const u = mat.uniforms;
  u.bas.value.set(ciel.bas);
  u.milieu.value.set(ciel.milieu);
  u.haut.value.set(ciel.haut);
  u.lueur1.value.set(ciel.lueur1);
  u.lueur2.value.set(ciel.lueur2);
  u.bande.value.set(ciel.bande);
  u.sunDir.value.set(...soleil).normalize();
  u.halo.value.set(ciel.gain1, ciel.portee1, ciel.gain2, ciel.portee2);
  u.rayon.value = rayon;
  u.bandeP.value.set(ciel.gainBande, ciel.largeurBande, ciel.hauteurBande);
  u.etoiles.value = ciel.etoiles;
  u.echelle.value = dpr;
  return (
    <mesh position={centre} material={mat} renderOrder={-0.5} frustumCulled={false}>
      <sphereGeometry args={[2800, 48, 24]} />
    </mesh>
  );
};

// ---------------------------------------------------------------------------------------------
// Soleil : un disque en pixels (24 de diamètre, comme la mascotte) au jaune de la marque. Les teintes sont
// celles qui RESSORTENT en #FFC42E (bord) → #FFD84A (cœur) après l'étalonnage ; il ne brille pas (pas de halo
// blanc qui le délave) : c'est le ciel qui porte la lueur.
// ---------------------------------------------------------------------------------------------

let texSoleilCache: THREE.CanvasTexture | null = null;
function texSoleil() {
  if (texSoleilCache) return texSoleilCache;
  const n = 24;
  texSoleilCache = pixelTexture(n, n, (x, y) => {
    const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2);
    if (r > n / 2) return null;
    return r < 6.2 ? '#ffd324' : r < 9.4 ? '#ffc02a' : '#ffb12c';
  });
  return texSoleilCache;
}

/** `dir` = direction vers le soleil ; `rayon` = rayon apparent en radians. */
export const Soleil: React.FC<{ dir: V3; depuis: V3; rayon: number; gain?: number }> = ({ dir, depuis, rayon, gain = 1 }) => {
  const D = 2500;
  const { pos, quat, mat } = useMemo(() => {
    const d = new THREE.Vector3(...dir).normalize();
    const o = new THREE.Vector3(...depuis);
    const p = o.clone().addScaledVector(d, D);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, p, new THREE.Vector3(0, 1, 0)));
    const m = new THREE.MeshBasicMaterial({ map: texSoleil(), alphaTest: 0.5, fog: false });
    return { pos: p, quat: q, mat: m };
  }, [dir, depuis]);
  mat.color.setScalar(gain);
  const c = 2 * D * Math.tan(rayon);
  return (
    <mesh position={pos} quaternion={quat} material={mat} scale={[c, c, 1]}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
};

// ---------------------------------------------------------------------------------------------
// Nuages : des cumulus en blocs empilés (bords en escalier), éclairés par dessous ; fumée du volcan
// ---------------------------------------------------------------------------------------------

export type Nuage = {
  /** centre de la base */
  at: V3;
  /** largeur (blocs du monde) */
  largeur: number;
  graine: number;
  /** teintes : dessous, face tournée vers nous, flanc côté soleil, flanc à l'ombre, dessus */
  dessous: string;
  face: string;
  soleil: string;
  ombre: string;
  dessus: string;
  /** de quel côté est le soleil : −1 = à gauche (−x), +1 = à droite */
  cote: 1 | -1;
};

const NX = 15, NZ = 6;

/** La géométrie d'un cumulus : une colonne de blocs par case, couleur par sommet (une teinte par face, grain par bloc). */
function geoNuage(n: Nuage): THREE.BufferGeometry {
  const u = n.largeur / NX, v = u * 0.78;
  const m1 = -0.42 + 0.5 * hash2(n.graine, 1, 5), m2 = m1 + 0.62 + 0.25 * hash2(n.graine, 2, 5);
  const bas: number[][] = [], haut: number[][] = [];
  for (let i = 0; i < NX; i++) {
    bas.push([]);
    haut.push([]);
    for (let j = 0; j < NZ; j++) {
      const ex = ((i + 0.5) / NX) * 2 - 1, ez = ((j + 0.5) / NZ) * 2 - 1;
      const r = ex * ex + ez * ez * 0.85 + (hash2(i, j, n.graine) - 0.5) * 0.34;
      if (r > 1) {
        bas[i].push(0);
        haut[i].push(0);
        continue;
      }
      // deux bosses inégales sur une base plate ; le bord est mince et son dessous remonte d'un demi-bloc
      const bosse = Math.max(Math.exp(-(((ex - m1) / 0.36) ** 2)), 0.72 * Math.exp(-(((ex - m2) / 0.28) ** 2)));
      const h = Math.max(1, Math.round(1 + 3.6 * bosse * Math.sqrt(Math.max(0, 1 - ez * ez)) * Math.min(1, (1 - r) * 2.2)));
      bas[i].push(r > 0.66 ? 0.5 : 0);
      haut[i].push(h);
    }
  }
  const H = (i: number, j: number) => (i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : haut[i][j]);
  const Bz = (i: number, j: number) => (i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : bas[i][j]);
  const pos: number[] = [], col: number[] = [];
  const c = (hex: string) => new THREE.Color(hex);
  const teintes = { dessous: c(n.dessous), face: c(n.face), soleil: c(n.soleil), ombre: c(n.ombre), dessus: c(n.dessus) };
  const quad = (p: V3[], t: THREE.Color, k: number) => {
    for (const q of [0, 1, 2, 0, 2, 3]) {
      pos.push(...p[q]);
      col.push(t.r * k, t.g * k, t.b * k);
    }
  };
  const x0 = -n.largeur / 2, z0 = -(NZ * u) / 2;
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NZ; j++) {
      const h = haut[i][j];
      if (!h) continue;
      const xa = x0 + i * u, xb = xa + u, za = z0 + j * u, zb = za + u, ya = bas[i][j] * v, yb = h * v;
      const grain = 0.93 + 0.14 * hash2(i * 3 + 1, j * 5 + 2, n.graine + 9);
      // dessous : plus chaud du côté du soleil
      const vers = 0.82 + 0.3 * (n.cote < 0 ? 1 - (i + 0.5) / NX : (i + 0.5) / NX);
      quad([[xa, ya, za], [xb, ya, za], [xb, ya, zb], [xa, ya, zb]], teintes.dessous, grain * vers);
      quad([[xa, yb, zb], [xb, yb, zb], [xb, yb, za], [xa, yb, za]], teintes.dessus, grain);
      // flancs : seulement la partie qui dépasse du voisin
      const flanc = (hv: number, bv: number, p: (y0: number, y1: number) => V3[], t: THREE.Color, k: number) => {
        if (hv < h) quad(p(Math.max(ya, hv * v), yb), t, k);
        if (hv > 0 && bv > bas[i][j]) quad(p(ya, bv * v), t, k);
      };
      const etage = 0.9 + 0.07 * h;
      flanc(H(i, j + 1), Bz(i, j + 1), (y0, y1) => [[xa, y0, zb], [xb, y0, zb], [xb, y1, zb], [xa, y1, zb]], teintes.face, grain * etage);
      flanc(H(i, j - 1), Bz(i, j - 1), (y0, y1) => [[xb, y0, za], [xa, y0, za], [xa, y1, za], [xb, y1, za]], teintes.ombre, grain);
      flanc(H(i + 1, j), Bz(i + 1, j), (y0, y1) => [[xb, y0, zb], [xb, y0, za], [xb, y1, za], [xb, y1, zb]], n.cote > 0 ? teintes.soleil : teintes.ombre, grain);
      flanc(H(i - 1, j), Bz(i - 1, j), (y0, y1) => [[xa, y0, za], [xa, y0, zb], [xa, y1, zb], [xa, y1, za]], n.cote < 0 ? teintes.soleil : teintes.ombre, grain);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const matNuage = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });

export const Nuages: React.FC<{ nuages: Nuage[] }> = ({ nuages }) => {
  const geos = useMemo(() => nuages.map(geoNuage), [nuages]);
  return (
    <>
      {nuages.map((n, i) => (
        <mesh key={i} position={n.at} geometry={geos[i]} material={matNuage} />
      ))}
    </>
  );
};

/**
 * Panache : une colonne de petits cubes gris-violet qui monte droit puis dérive et se disperse ; seul le cube
 * au ras du cratère est orangé. Ils sont éclairés par le soleil (leur flanc gauche prend la lumière de l'aube).
 */
export const Panache: React.FC<{ at: V3; vent?: number; hauteur?: number }> = ({ at, vent = 1, hauteur = 62 }) => {
  const paves = useMemo(() => {
    const out: { p: V3; t: number; c: THREE.Color; e: THREE.Color }[] = [];
    const sombre = new THREE.Color('#8a7a72'), clair = new THREE.Color('#ada19c'), feu = new THREE.Color('#ff6a1c');
    const N = 30;
    // près du cratère : petits ; ils grossissent en montant, puis s'amenuisent en se dispersant
    const taille = (u: number) => (2.4 + 2.6 * Math.min(1, u * 2.4)) * (u > 0.7 ? 1 - (u - 0.7) * 2 : 1);
    const pas = (u: number) => taille(u) * (0.5 + 0.5 * u);
    let total = 0;
    for (let i = 0; i < N - 1; i++) total += pas(i / (N - 1));
    let y = at[1] + 1;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const t = taille(u);
      const large = 1.5 + 3.5 * u;
      const x = at[0] + vent * (u * u * 11 + (hash2(i, 3, 1) - 0.5) * large);
      const z = at[2] - u * 6 + (hash2(i, 7, 3) - 0.5) * large;
      out.push({ p: [x, y, z], t, c: sombre.clone().lerp(clair, u), e: feu.clone().multiplyScalar(i === 0 ? 0.9 : i === 1 ? 0.12 : 0) });
      // un petit cube compagnon pour casser la colonne
      if (i > 1 && i % 2 === 0) out.push({ p: [x + (hash2(i, 9, 4) > 0.5 ? 1 : -1) * t * 0.85, y - t * 0.2, z + t * 0.5], t: t * 0.6, c: sombre.clone().lerp(clair, u * 0.8), e: new THREE.Color(0) });
      y += (pas(u) * hauteur) / total;
    }
    return out;
  }, [at, vent, hauteur]);
  return (
    <>
      {paves.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={[b.t, b.t, b.t]} />
          <meshStandardMaterial color={b.c} emissive={b.e} roughness={1} fog={false} />
        </mesh>
      ))}
    </>
  );
};

/** Lave : blocs lumineux posés dans la grille (cellules vidées par monde.ts) + lueur au-dessus du cratère. */
export const Lave: React.FC<{ cellules: [number, number, number][]; cratere: V3 }> = ({ cellules, cratere }) => {
  const mats = useMemo(() => {
    const f = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false });
    return [f('#ff5a14', 1.6), f('#ff4a10', 1.5), f('#ff6a1c', 1.7)];
  }, []);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  return (
    <>
      {cellules.map(([x, y, z], i) => (
        <mesh key={i} position={[x + 0.5, y + 0.45, z + 0.5]} scale={[1, 0.9, 1]} geometry={geo} material={mats[Math.floor(hash2(x, z, 6) * 3)]} />
      ))}
      {/* le bord du cratère rougeoie : quelques blocs de lave qui débordent */}
      {[-3, -2, -1, 0, 1, 2].map((dx) => (
        <mesh key={`b${dx}`} position={[cratere[0] + dx, cratere[1] + 0.3, cratere[2] + 3.5 - Math.abs(dx + 0.5) * 0.5]} scale={[1, 1.4 + hash2(dx, 1, 8) * 1.6, 1]} geometry={geo} material={mats[(dx + 3) % 3]} />
      ))}
      <pointLight position={[cratere[0], cratere[1] + 6, cratere[2] + 4]} color="#ff8a40" intensity={110} decay={2} distance={50} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// Ville : des tours en blocs aux fenêtres allumées, et une grue de chantier
// ---------------------------------------------------------------------------------------------

const MURS = ['#3d4666', '#474f73', '#353c5c', '#4d4a6c', '#3a4a6a'];
const FENETRES = ['#ffd27a', '#ffc04a', '#ffe2a0', '#ffb347'];

function texFacade(l: number, h: number, graine: number, face: number) {
  const mur = MURS[graine % MURS.length];
  const allume = (x: number, y: number) => hash2(x + face * 31, y, graine) < 0.42;
  const fen = (x: number, y: number) => x > 0 && x < l - 1 && x % 2 === 1 && y > 1 && y < h - 1 && y % 3 !== 0;
  const map = pixelTexture(l, h, (x, yy) => {
    const y = h - 1 - yy;
    if (!fen(x, y)) return (x + y * 3 + graine) % 7 === 0 ? MURS[(graine + 1) % MURS.length] : mur;
    return allume(x, Math.floor(y / 3)) ? FENETRES[Math.floor(hash2(x, y, graine + 4) * FENETRES.length)] : '#1a2240';
  });
  const emi = pixelTexture(l, h, (x, yy) => {
    const y = h - 1 - yy;
    return fen(x, y) && allume(x, Math.floor(y / 3)) ? FENETRES[Math.floor(hash2(x, y, graine + 4) * FENETRES.length)] : '#000000';
  });
  return { map, emi };
}

const Tour: React.FC<{ b: Immeuble }> = ({ b }) => {
  const mats = useMemo(() => {
    const cote = (l: number, face: number) => {
      const t = texFacade(l, b.h, b.graine, face);
      return new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emi, emissive: '#ffffff', emissiveIntensity: 2.6, roughness: 0.8 });
    };
    const toit = new THREE.MeshStandardMaterial({ color: '#2c3350', roughness: 0.9 });
    return [cote(b.p, 0), cote(b.p, 1), toit, toit, cote(b.l, 2), cote(b.l, 3)];
  }, [b]);
  if (b.chantier) {
    // immeuble en chantier : des dalles et des poteaux, pas de façade
    const dalle = '#59607e', poteau = '#6c7290';
    const etages = Math.floor(b.h / 3);
    return (
      <group position={[b.x, b.y, b.z]}>
        {Array.from({ length: etages + 1 }, (_, i) => (
          <mesh key={i} position={[b.l / 2, i * 3 + 0.25, b.p / 2]} castShadow>
            <boxGeometry args={[b.l, 0.5, b.p]} />
            <meshStandardMaterial color={dalle} roughness={0.9} />
          </mesh>
        ))}
        {[[0.5, 0.5], [b.l - 0.5, 0.5], [0.5, b.p - 0.5], [b.l - 0.5, b.p - 0.5]].map(([x, z], i) => (
          <mesh key={`p${i}`} position={[x, (etages * 3) / 2, z]}>
            <boxGeometry args={[0.7, etages * 3, 0.7]} />
            <meshStandardMaterial color={poteau} roughness={0.9} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group position={[b.x + b.l / 2, b.y + b.h / 2, b.z + b.p / 2]}>
      <mesh material={mats} castShadow receiveShadow>
        <boxGeometry args={[b.l, b.h, b.p]} />
      </mesh>
      {/* édicule sur le toit, et balise rouge sur les plus hautes */}
      <mesh position={[b.l * 0.15, b.h / 2 + 0.75, -b.p * 0.1]} material={mats[2]}>
        <boxGeometry args={[b.l * 0.4, 1.5, b.p * 0.4]} />
      </mesh>
      {b.h > 28 && !b.sansBalise ? (
        <>
          <mesh position={[b.l * 0.15, b.h / 2 + 3.5, -b.p * 0.1]} material={mats[2]}>
            <boxGeometry args={[0.4, 4, 0.4]} />
          </mesh>
          <mesh position={[b.l * 0.15, b.h / 2 + 5.8, -b.p * 0.1]}>
            <boxGeometry args={[0.8, 0.8, 0.8]} />
            <meshBasicMaterial color={new THREE.Color('#ff3a2a').multiplyScalar(3)} fog={false} />
          </mesh>
        </>
      ) : null}
    </group>
  );
};

export const Ville: React.FC<{ immeubles: Immeuble[] }> = ({ immeubles }) => (
  <>
    {immeubles.map((b, i) => (
      <Tour key={i} b={b} />
    ))}
  </>
);

/** Grue à tour jaune : mât, flèche vers la gauche de l'image, contre-flèche et contrepoids, câble et crochet. */
export const Grue: React.FC<{ at: V3; h?: number; fleche?: number; contre?: number }> = ({ at, h = 27, fleche = 22, contre = 6 }) => {
  const jaune = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f5b21c', emissive: '#7a4a00', emissiveIntensity: 0.5, roughness: 0.7 }), []);
  const gris = useMemo(() => new THREE.MeshStandardMaterial({ color: '#555b78', roughness: 0.9 }), []);
  /** hauban : de la pointe (0, h + 5) à la flèche (x, h + 1) */
  const hauban = (x: number) => ({ l: Math.hypot(x, 4), angle: Math.atan2(-4, x) });
  return (
    <group position={at}>
      <mesh position={[0, h / 2, 0]} material={jaune} castShadow>
        <boxGeometry args={[1, h, 1]} />
      </mesh>
      <mesh position={[-(fleche - contre) / 2, h + 0.5, 0]} material={jaune} castShadow>
        <boxGeometry args={[fleche + contre, 1, 1]} />
      </mesh>
      {/* pointe et haubans : le triangle qui fait « grue » */}
      <mesh position={[0, h + 3, 0]} material={jaune}>
        <boxGeometry args={[1, 4, 1]} />
      </mesh>
      {[-(fleche - 7), contre - 1].map((x, i) => {
        const t = hauban(x);
        return (
          <mesh key={i} position={[x / 2, h + 3, 0]} rotation={[0, 0, t.angle]} material={jaune}>
            <boxGeometry args={[t.l, 0.45, 0.45]} />
          </mesh>
        );
      })}
      <mesh position={[contre - 1, h - 1, 0]} material={gris}>
        <boxGeometry args={[2, 2, 1.4]} />
      </mesh>
      {/* câble et charge */}
      <mesh position={[-fleche + 4, h - 5, 0]} material={gris}>
        <boxGeometry args={[0.25, 10, 0.25]} />
      </mesh>
      <mesh position={[-fleche + 4, h - 10.5, 0]} material={gris}>
        <boxGeometry args={[3, 1, 2]} />
      </mesh>
      <mesh position={[0, h + 5.4, 0]}>
        <boxGeometry args={[0.7, 0.7, 0.7]} />
        <meshBasicMaterial color={new THREE.Color('#ff3a2a').multiplyScalar(3)} fog={false} />
      </mesh>
    </group>
  );
};
