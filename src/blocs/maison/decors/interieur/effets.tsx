import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';
import { memo, texHalo } from '../../../parachute/decors/interieurs/outils';
import { BOUCHES, CASSEROLE, ENTREE_AIR, FUITE, PLAFOND, POELE, REJET, SEAU, SOL, X_COUPE, Z_AVANT } from './cotes';
import { Bloc, Blocs, BlocsFondus, clamp01, hh, lisse } from './cubes';

// Effets vivants de l'intérieur, tous fonctions pures de l'image : feu du poêle, fuite et seau, chaleur (cubes orange),
// vapeur (cubes blancs translucides), air neuf (cubes bleu clair). Couleurs de code constantes d'un plan à l'autre.

export const COULEURS = { chaleur: '#ff7417', vapeur: '#f4f7fa', air: '#9fdcff', eau: '#6fb8f0', moisi: '#1b261c' };
const G = 9.8;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ═══════════════ FEU DU POÊLE ═══════════════
const texFeu = memo(() => texHalo('rgba(255,190,90,1)', 'rgba(255,120,30,0.45)', 'rgba(255,80,10,0)'));

export const Feu: React.FC<{ f: number; poele: number }> = ({ f, poele }) => {
  const p = clamp01(poele);
  const vit = p > 0.01 ? 0.75 + 0.25 * noise('feuG', f / 7) : 0;
  const coeur: Bloc[] = [], flamme: Bloc[] = [], braise: Bloc[] = [];
  const [px, , pz] = POELE.at;
  const xf = px + POELE.l / 2 - 0.13; // juste derrière la vitre
  if (p > 0.01) {
    for (let j = 0; j < 7; j++) {
      const z = pz - 0.13 + j * 0.043;
      const h = (0.1 + 0.2 * (0.5 + 0.5 * noise(`fl${j}`, f / 4 + j * 3.1))) * p * (j === 0 || j === 6 ? 0.55 : 1);
      const n = Math.max(1, Math.round(h / 0.045));
      for (let k = 0; k < n; k++) {
        const u = k / n;
        const y = 0.5 + k * 0.045;
        const dz = 0.012 * Math.sin(f * 0.6 + j * 2 + k);
        const s = 0.055 * (1 - u * 0.55);
        (u < 0.45 ? coeur : flamme).push({ p: [xf - 0.02 * hh(j, k), y, z + dz], s: [s, s * 1.15, s], c: 0.85 + 0.3 * hh(j * 9 + k, Math.floor(f / 3)) });
      }
    }
    for (let j = 0; j < 9; j++) braise.push({ p: [xf - 0.04, 0.455, pz - 0.14 + j * 0.035], s: 0.035, c: 0.6 + 0.6 * (0.5 + 0.5 * Math.sin(f * 0.3 + j * 1.7)) });
  }
  const halo = texFeu();
  return (
    <group>
      <mesh position={[px - 0.02, 0.47, pz]}>
        <boxGeometry args={[0.18, 0.05, 0.3]} />
        <meshStandardMaterial color="#3d2416" roughness={1} />
      </mesh>
      <Blocs blocs={braise} couleur="#ff5a1a" emissif="#ff4a10" force={2.2 * p} max={16} />
      <Blocs blocs={flamme} couleur="#ff6a12" emissif="#ff4a00" force={1.5} max={64} />
      <Blocs blocs={coeur} couleur="#ffc23a" emissif="#ff9a10" force={1.7} max={64} />
      {/* vitre */}
      <mesh position={[px + POELE.l / 2 - 0.02, 0.63, pz]} renderOrder={5}>
        <boxGeometry args={[0.006, 0.4, 0.34]} />
        <meshStandardMaterial color="#3a2112" emissive="#ff7a2a" emissiveIntensity={0.25 * p * vit} transparent opacity={0.3} roughness={0.05} depthWrite={false} />
      </mesh>
      {p > 0.01 ? (
        <>
          <mesh position={[px + 0.75, SOL + 0.035, pz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
            <planeGeometry args={[1.6, 1.4]} />
            <meshBasicMaterial map={halo} transparent opacity={0.5 * p * vit} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={[px + POELE.l / 2 + 0.03, 0.63, pz]} rotation={[0, Math.PI / 2, 0]} renderOrder={5}>
            <planeGeometry args={[0.9, 0.8]} />
            <meshBasicMaterial map={halo} transparent opacity={0.55 * p * vit} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <pointLight position={[px + 0.55, 0.62, pz]} color="#ff9a44" intensity={(10 + 5 * vit) * p} distance={5.5} decay={1.5} />
        </>
      ) : null}
    </group>
  );
};

// ═══════════════ SEAU ═══════════════
const matSeau = memo(() => new THREE.MeshStandardMaterial({ color: '#a7b0b8', metalness: 0.55, roughness: 0.38, flatShading: true, side: THREE.DoubleSide }));
const matSeauFond = memo(() => new THREE.MeshStandardMaterial({ color: '#69727a', metalness: 0.4, roughness: 0.5, flatShading: true }));
const matEau = memo(() => new THREE.MeshStandardMaterial({ color: '#5fa8db', emissive: '#2d6fa8', emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.1 }));
const geoSeau = memo(() => new THREE.CylinderGeometry(SEAU.rayon, SEAU.rayon * 0.78, SEAU.hauteur, 12, 1, true));

export type PropsSeau = {
  /** centre du fond (défaut : sous la fuite) */
  at?: V3;
  /** 0 = vide → 1 = presque plein */
  remplissage?: number;
  f?: number;
  /** image (même horloge que `f`) d'un impact de goutte : l'eau ride */
  impact?: number;
};

/** Seau en zinc à anse (l'anse relevée regarde +X : on la voit en arc depuis la coupe). Haut de l'anse : at + [0, hauteur + 0,16, 0]. */
export const Seau: React.FC<PropsSeau> = ({ at = SEAU.at, remplissage = 0, f = 0, impact }) => {
  const r = clamp01(remplissage);
  const lvl = 0.02 + r * (SEAU.hauteur - 0.06);
  const rad = lerp(SEAU.rayon * 0.78, SEAU.rayon, lvl / SEAU.hauteur) - 0.008;
  const di = impact !== undefined ? f - impact : -1;
  const anse: Bloc[] = [];
  for (let k = 0; k <= 18; k++) {
    const a = (Math.PI * k) / 18;
    anse.push({ p: [0, SEAU.hauteur + Math.sin(a) * 0.16, Math.cos(a) * (SEAU.rayon + 0.01)], s: 0.03 });
  }
  return (
    <group position={at}>
      <mesh geometry={geoSeau()} material={matSeau()} position={[0, SEAU.hauteur / 2, 0]} castShadow receiveShadow />
      <mesh material={matSeauFond()} position={[0, 0.006, 0]}>
        <cylinderGeometry args={[SEAU.rayon * 0.78, SEAU.rayon * 0.78, 0.012, 12]} />
      </mesh>
      <mesh material={matSeau()} position={[0, SEAU.hauteur, 0]}>
        <torusGeometry args={[SEAU.rayon, 0.012, 4, 12]} />
      </mesh>
      {r > 0.01 ? (
        <mesh material={matEau()} position={[0, lvl, 0]}>
          <cylinderGeometry args={[rad, rad, 0.012, 12]} />
        </mesh>
      ) : null}
      {di >= 0 && di < 16 && r > 0.01 ? (
        <mesh position={[0, lvl + 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.25 + (di / 16) * Math.min(1, rad / 0.1) * 1.1}>
          <ringGeometry args={[0.08, 0.1, 16]} />
          <meshBasicMaterial color="#e8f6ff" transparent opacity={0.8 * (1 - di / 16)} depthWrite={false} />
        </mesh>
      ) : null}
      <Blocs blocs={anse} couleur="#5d656d" max={20} rugosite={0.4} />
      {[-1, 1].map((s) => (
        <mesh key={s} material={matSeauFond()} position={[0, SEAU.hauteur - 0.01, s * (SEAU.rayon + 0.005)]}>
          <boxGeometry args={[0.035, 0.035, 0.02]} />
        </mesh>
      ))}
    </group>
  );
};

// ═══════════════ FUITE : gouttes du plafond, seau qui se remplit, tache au plafond ═══════════════
const PERIODE_GOUTTE = 22;
const texTache = memo(() => {
  const n = 32;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
      const v = d + (hh(x * 31 + y, 4) - 0.5) * 0.35;
      if (v > 0.95) continue;
      const a = v < 0.25 ? 0.9 : v < 0.7 ? 0.72 : 0.45;
      g.fillStyle = v > 0.82 ? `rgba(110,80,48,${a})` : v < 0.3 ? `rgba(62,48,34,${a})` : `rgba(84,64,42,${a})`;
      g.fillRect(x, y, 1, 1);
    }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

/** Dernière image d'impact (≤ f) d'une goutte de la fuite principale dans le seau, ou undefined. */
export function impactFuite(f: number, fuite: number): number | undefined {
  if (fuite <= 0.02) return undefined;
  const lvl = SOL + 0.02 + clamp01(fuite) * (SEAU.hauteur - 0.06);
  const chute = 30 * Math.sqrt((2 * (PLAFOND - 0.04 - lvl)) / G);
  const k = Math.floor((f - chute) / PERIODE_GOUTTE);
  return k * PERIODE_GOUTTE + chute;
}

function goutteQuiTombe(out: Bloc[], gicl: Bloc[], f: number, t0: number, de: V3, ySol: number, graine: number) {
  const dt = f - t0;
  const chute = 30 * Math.sqrt((2 * (de[1] - 0.04 - ySol)) / G);
  if (dt >= -9 && dt < 0) {
    const g = (dt + 9) / 9;
    out.push({ p: [de[0], de[1] - 0.03 - g * 0.03, de[2]], s: [0.05 + 0.03 * g, 0.05 + 0.05 * g, 0.05 + 0.03 * g] });
  } else if (dt >= 0 && dt < chute) {
    const t = dt / 30;
    const y = de[1] - 0.04 - 0.5 * G * t * t;
    const v = G * t;
    out.push({ p: [de[0], y, de[2]], s: [0.065, 0.08 + Math.min(0.12, v * 0.018), 0.065] });
    if (dt > 3) out.push({ p: [de[0], y + 0.13 + Math.min(0.1, v * 0.012), de[2]], s: [0.035, 0.07, 0.035] });
  } else if (dt >= chute && dt < chute + 13) {
    const u = (dt - chute) / 30;
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2 + hh(graine + j, 2);
      const vh = 0.5 + hh(graine + j, 3) * 0.6, vy = 1.2 + hh(graine + j, 4) * 1.1;
      const y = ySol + vy * u - 0.5 * G * u * u;
      if (y < ySol - 0.01) continue;
      gicl.push({ p: [de[0] + Math.cos(a) * vh * u, y, de[2] + Math.sin(a) * vh * u], s: 0.04 * (1 - (dt - chute) / 16) });
    }
  }
}

export const Fuite: React.FC<{ f: number; fuite: number; goutteTete?: number; tete?: V3 }> = ({ f, fuite, goutteTete, tete }) => {
  const r = clamp01(fuite);
  if (r <= 0.005) return null;
  const lvl = SOL + 0.02 + r * (SEAU.hauteur - 0.06);
  const gouttes: Bloc[] = [], gicl: Bloc[] = [];
  const k0 = Math.floor(f / PERIODE_GOUTTE);
  for (let k = k0 - 2; k <= k0 + 1; k++) goutteQuiTombe(gouttes, gicl, f, k * PERIODE_GOUTTE, FUITE, lvl, k * 13);
  if (goutteTete !== undefined && tete) {
    const chute = 30 * Math.sqrt((2 * (PLAFOND - 0.04 - tete[1])) / G);
    goutteQuiTombe(gouttes, gicl, f, goutteTete - chute, [tete[0], PLAFOND, tete[2]], tete[1], 977);
  }
  const imp = impactFuite(f, r);
  return (
    <group>
      <mesh position={[FUITE[0], PLAFOND - 0.004, FUITE[2]]} rotation={[Math.PI / 2, 0, 0]} scale={0.6 + 0.9 * r} renderOrder={3}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial map={texTache()} transparent opacity={Math.min(1, 0.4 + r)} depthWrite={false} roughness={1} />
      </mesh>
      <Blocs blocs={gouttes} couleur={COULEURS.eau} emissif="#2f86e0" force={0.8} max={16} rugosite={0.1} />
      <Blocs blocs={gicl} couleur="#a9dcff" emissif="#5aa6e6" force={0.6} max={32} rugosite={0.1} />
      <Seau remplissage={r} f={f} impact={imp} />
    </group>
  );
};

// ═══════════════ CHALEUR ═══════════════
const N_CHALEUR = 72;
export const Chaleur: React.FC<{ f: number; chaleur: number; isolant: number }> = ({ f, chaleur, isolant }) => {
  const c = clamp01(chaleur);
  if (c <= 0.005) return null;
  const iso = clamp01(isolant);
  const L: Bloc[] = [];
  const P = 96;
  const [px, , pz] = POELE.at;
  for (let i = 0; i < N_CHALEUR; i++) {
    if (hh(i, 2) > c) continue;
    const ph = hh(i, 1) * P;
    const cy = Math.floor((f + ph) / P);
    const t = ((f + ph) % P) / P;
    const passe = hh(i * 3 + cy * 17, 3) >= iso;
    const x0 = px + 0.15 + (hh(i, cy + 4) - 0.5) * 0.55, z0 = pz + (hh(i, cy + 5) - 0.5) * 0.5;
    const dx = (hh(i, cy + 6) - 0.25) * 2.2, dz = (hh(i, cy + 7) - 0.5) * 2.6;
    const base = 0.12 * (0.75 + 0.5 * hh(i, 8)) * (0.6 + 0.4 * c);
    const env = lisse(0, 0.07, t) * (1 - lisse(0.82, 1, t));
    const ond = 0.06 * Math.sin(t * 11 + i);
    const y0 = 1.0, v = 5.2;
    let p: V3, s: V3;
    if (passe) {
      const y = y0 + t * v;
      p = [Math.min(X_COUPE + 0.6, x0 + dx * t * 0.6 + ond), y, z0 + dz * t * 0.35];
      const sk = base * env;
      s = [sk, sk, sk];
    } else {
      const yc = PLAFOND - 0.06 - base / 2;
      const tc = (yc - y0) / v;
      if (t < tc) {
        p = [x0 + dx * t * 0.6 + ond, y0 + t * v, z0 + dz * t * 0.35];
        s = [base * env, base * env, base * env];
      } else {
        const tau = t - tc;
        const reb = 0.2 * Math.abs(Math.sin(tau * 16)) * Math.exp(-tau * 7);
        const x = Math.min(X_COUPE - 0.12, x0 + dx * tc * 0.6 + dx * tau * 0.8);
        const z = Math.max(0.15, Math.min(Z_AVANT - 0.12, z0 + dz * tc * 0.35 + dz * tau * 1.1));
        const desc = lisse(0.55, 1, t) * 0.55 * (Math.abs(z - pz) / 1.4);
        p = [x, yc - reb - desc + 0.025 * Math.sin(f * 0.15 + i), z];
        const ec = Math.exp(-tau * 22);
        s = [base * env * (1 + 0.25 * ec), base * env * (1 - 0.4 * ec), base * env * (1 + 0.25 * ec)];
      }
    }
    L.push({ p, s, r: [0, t * 2 + i, 0], c: 0.85 + 0.3 * hh(i, 9) });
  }
  const nappe = c * iso;
  return (
    <group>
      <Blocs blocs={L} couleur={COULEURS.chaleur} emissif="#ff4800" force={0.85} max={N_CHALEUR} rugosite={0.5} />
      {nappe > 0.02 ? (
        <mesh position={[2.25, PLAFOND - 0.2, 1.4]} renderOrder={6}>
          <boxGeometry args={[2.85, 0.36, 2.5]} />
          <meshBasicMaterial color="#ff8a3a" transparent opacity={0.13 * nappe} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
};

// ═══════════════ VAPEUR (douche, casserole, souffle) + aspiration ═══════════════
const bouchePres = (z: number): V3 => (z > 0 ? BOUCHES.cuisine : BOUCHES.sdb);

function aspire(p: V3, s: number, a: number, t: number): [V3, number] {
  if (a <= 0) return [p, s];
  const b = bouchePres(p[2]);
  const w = a * lisse(0.1, 0.8, t);
  const q: V3 = [lerp(p[0], b[0], w), lerp(p[1], b[1] - 0.06, w), lerp(p[2], b[2], w)];
  return [q, s * (1 - a * lisse(0.65, 0.95, t))];
}

export type Souffle = { bouche: V3; yaw: number };

export const Vapeur: React.FC<{ f: number; vapeur: number; aspiration: number; souffle?: Souffle | null }> = ({ f, vapeur, aspiration, souffle }) => {
  const v = clamp01(vapeur);
  const a = clamp01(aspiration);
  const L: Bloc[] = [];
  const sources = Math.min(1, v * 3);
  if (v > 0.005) {
    // douche : la vapeur déborde du rideau et monte au plafond
    for (let i = 0; i < 26; i++) {
      if (hh(i, 21) > sources) continue;
      const P = 70, ph = hh(i, 22) * P, cy = Math.floor((f + ph) / P), t = ((f + ph) % P) / P;
      const x = 2.6 + hh(i, cy + 23) * 0.95, z = -2.55 + hh(i, cy + 24) * 0.7;
      const y = Math.min(PLAFOND - 0.12, 1.75 + t * 1.6);
      const etal = lisse(0.4, 1, t);
      const p: V3 = [x + 0.45 * etal * (hh(i, 25) - 0.6) + 0.06 * Math.sin(t * 7 + i), y, z + 1.0 * etal * hh(i, 26)];
      const [q, s] = aspire(p, (0.1 + 0.2 * t) * (0.8 + 0.4 * hh(i, 27)), a, t);
      L.push({ p: q, s, r: [t + i, t * 1.4, 0], o: lisse(0, 0.15, t) * (1 - lisse(0.75, 1, t)) * 0.95 });
    }
    // casserole : colonne qui ondule
    for (let i = 0; i < 18; i++) {
      if (hh(i, 31) > sources) continue;
      const P = 64, ph = hh(i, 32) * P, cy = Math.floor((f + ph) / P), t = ((f + ph) % P) / P;
      const y = CASSEROLE[1] + 0.2 + t * (PLAFOND - 0.15 - CASSEROLE[1] - 0.2);
      const etal = lisse(0.55, 1, t);
      const p: V3 = [
        CASSEROLE[0] - 0.05 + 0.1 * Math.sin(t * 9 + i * 0.7 + f * 0.05) - etal * 0.9 * hh(i, cy + 33),
        y,
        CASSEROLE[2] - 0.05 + 0.06 * Math.cos(t * 7 + i) - etal * 1.3 * hh(i, cy + 34),
      ];
      const [q, s] = aspire(p, (0.06 + 0.2 * t) * (0.8 + 0.4 * hh(i, 35)), a, t);
      L.push({ p: q, s, r: [t * 2, t + i, 0], o: lisse(0, 0.12, t) * (1 - lisse(0.8, 1, t)) });
    }
    // souffle de l'habitant : une bouffée toutes les 46 images
    if (souffle) {
      const P = 46;
      const k0 = Math.floor(f / P);
      const dir: V3 = [Math.sin((souffle.yaw * Math.PI) / 180), 0, Math.cos((souffle.yaw * Math.PI) / 180)];
      for (let k = k0 - 1; k <= k0; k++)
        for (let j = 0; j < 6; j++) {
          const dt = f - (k * P + j * 1.5);
          const vie = 44;
          if (dt < 0 || dt > vie) continue;
          const t = dt / vie;
          const loin = 0.42 * (1 - Math.exp(-dt / 6)) * (0.8 + 0.4 * hh(k * 7 + j, 41));
          const lat = (hh(k * 7 + j, 42) - 0.5) * 0.18 * t;
          const p: V3 = [
            souffle.bouche[0] + dir[0] * loin + dir[2] * lat,
            souffle.bouche[1] - 0.02 + t * 0.55 + 0.03 * Math.sin(dt * 0.4 + j),
            souffle.bouche[2] + dir[2] * loin - dir[0] * lat,
          ];
          const [q, s] = aspire(p, (0.045 + 0.13 * t) * (0.8 + 0.4 * hh(k * 7 + j, 43)), a * 0.6, t);
          L.push({ p: q, s, r: [dt * 0.05, j, 0], o: lisse(0, 0.08, t) * (1 - lisse(0.7, 1, t)) });
        }
    }
    // nappe qui s'accumule sous le plafond (elle part vers les bouches quand la VMC aspire)
    const acc = v;
    const K = 90;
    for (let i = 0; i < K; i++) {
      if (hh(i, 51) > acc) continue;
      const x = 0.95 + hh(i, 52) * (X_COUPE - 0.2 - 0.95);
      let z = -2.55 + hh(i, 53) * 5.1;
      if (Math.abs(z) < 0.18) z = z < 0 ? -0.2 : 0.2;
      const ep = 0.1 + 0.32 * acc;
      const y = PLAFOND - 0.1 - hh(i, 54) * ep + 0.03 * Math.sin(f * 0.05 + i);
      let p: V3 = [x + 0.08 * Math.sin(f * 0.03 + i * 1.3), y, z + 0.08 * Math.cos(f * 0.025 + i)];
      let s = (0.16 + 0.16 * hh(i, 55)) * lisse(0, 0.3, acc - hh(i, 51) + 0.3);
      if (a > 0) {
        const si = lisse(hh(i, 56) * 0.55, hh(i, 56) * 0.55 + 0.45, a);
        const b = bouchePres(z);
        p = [lerp(p[0], b[0], si), lerp(p[1], b[1] - 0.08, si), lerp(p[2], b[2], si)];
        s *= 1 - si;
      }
      L.push({ p, s: [s, s * 0.7, s], r: [0, i, 0], o: 0.3 + 0.6 * hh(i, 57) });
    }
  }
  // rejet par le toit : la vapeur aspirée ressort au-dessus du chapeau du conduit
  if (a > 0.01) {
    for (let i = 0; i < 14; i++) {
      const P = 44, ph = hh(i, 61) * P, t = ((f + ph) % P) / P;
      const p: V3 = [REJET[0] + 0.08 * Math.sin(t * 8 + i), REJET[1] + 0.12 + t * 1.2, REJET[2] - t * 0.5 + (hh(i, 62) - 0.5) * 0.2];
      L.push({ p, s: (0.08 + 0.28 * t) * Math.min(1, a * 2) * (v > 0 ? 1 : 0.4), r: [t, i, 0], o: (1 - lisse(0.6, 1, t)) * lisse(0, 0.1, t) });
    }
  }
  return <BlocsFondus blocs={L} couleur={COULEURS.vapeur} emissif="#c9d3dc" force={0.06} opacite={0.7} max={220} />;
};

/** Brume légère sous le plafond (s'ajoute aux cubes de vapeur). */
export const Brume: React.FC<{ quantite: number }> = ({ quantite }) =>
  quantite > 0.02 ? (
    <mesh position={[2.3, PLAFOND - 0.32, 0]} renderOrder={5}>
      <boxGeometry args={[2.75, 0.6, 5.3]} />
      <meshBasicMaterial color="#e8eef3" transparent opacity={0.025 * quantite} depthWrite={false} />
    </mesh>
  ) : null;

// ═══════════════ AIR NEUF (entrée au-dessus de la fenêtre de la cuisine) ═══════════════
export const AirNeuf: React.FC<{ f: number; force: number; depart?: V3; sens?: V3; portee?: number }> = ({ f, force, depart = ENTREE_AIR, sens = [0, 0, -1], portee = 2.3 }) => {
  const k = clamp01(force);
  if (k <= 0.01) return null;
  const L: Bloc[] = [];
  for (let i = 0; i < 30; i++) {
    if (hh(i, 71) > k) continue;
    const P = 90, ph = hh(i, 72) * P, cy = Math.floor((f + ph) / P), t = ((f + ph) % P) / P;
    const ox = (hh(i, cy + 73) - 0.5) * 0.7;
    const d = t * portee;
    const p: V3 = [
      depart[0] + ox * (1 + t) + sens[0] * d + 0.04 * Math.sin(t * 9 + i),
      depart[1] - 0.04 - t * 0.85 + 0.05 * Math.sin(t * 6 + i * 2),
      depart[2] + sens[2] * d - 0.06,
    ];
    const s = 0.075 * (0.8 + 0.4 * hh(i, 74)) * lisse(0, 0.08, t) * (1 - lisse(0.8, 1, t));
    L.push({ p, s: [s, s * 0.8, s], r: [0, t * 3, 0] });
  }
  return <Blocs blocs={L} couleur={COULEURS.air} emissif="#7fd0ff" force={0.9} max={30} rugosite={0.4} />;
};

