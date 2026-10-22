import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { matiereUnie } from '../../pyramide/objets';

// Outils communs aux accessoires de la vidéo « castors parachutés » : petite algèbre de vecteurs,
// segment (pavé fin tendu entre deux points : suspentes, sangles), fil détendu, textures pixel
// dessinées en code (bois clair de la caisse, sangle, toile kaki, tôle) à 16 pixels par unité.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const fois = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const rad = (d: number) => (d * Math.PI) / 180;

const eul = new THREE.Euler();
const vec = new THREE.Vector3();
/** Tourne un vecteur comme le ferait un `Joint` du kit (angles en degrés, ordre YXZ). */
export function tourne(v: V3, rot: V3): V3 {
  eul.set(rad(rot[0]), rad(rot[1]), rad(rot[2]), 'YXZ');
  vec.set(v[0], v[1], v[2]).applyEuler(eul);
  return [vec.x, vec.y, vec.z];
}

// ——— segment : un pavé fin entre deux points ———
const cube = new THREE.BoxGeometry(1, 1, 1);
const HAUT = new THREE.Vector3(0, 1, 0);
export const Segment: React.FC<{ a: V3; b: V3; ep?: number; couleur?: string; ombre?: boolean; lueur?: number }> = ({ a, b, ep = 0.035, couleur = '#d8d2c0', ombre = true, lueur = 0 }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = d.length();
  if (l < 1e-4) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(HAUT, d.multiplyScalar(1 / l));
  return (
    <mesh
      geometry={cube}
      material={matiereUnie(couleur, lueur)}
      position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
      quaternion={q}
      scale={[ep, l, ep]}
      castShadow={ombre}
      receiveShadow
    />
  );
};

/**
 * Fil entre deux points : tendu (mou = 0) ou pendant (mou = flèche en unités, vers le bas).
 * `sol` : hauteur sous laquelle le fil ne descend pas (il se couche par terre).
 */
export const Fil: React.FC<{ a: V3; b: V3; mou?: number; sol?: number; ep?: number; couleur?: string; ombre?: boolean; troncons?: number }> = ({ a, b, mou = 0, sol, ep, couleur, ombre, troncons = 5 }) => {
  if (mou < 0.01) return <Segment a={a} b={b} ep={ep} couleur={couleur} ombre={ombre} />;
  const pts: V3[] = [];
  for (let i = 0; i <= troncons; i++) {
    const t = i / troncons;
    const p = mix3(a, b, t);
    p[1] -= mou * 4 * t * (1 - t);
    if (sol !== undefined && i > 0 && i < troncons) p[1] = Math.max(sol, p[1]);
    pts.push(p);
  }
  return (
    <>
      {pts.slice(1).map((p, i) => (
        <Segment key={i} a={pts[i]} b={p} ep={ep} couleur={couleur} ombre={ombre} />
      ))}
    </>
  );
};

// ——— textures pixel ———
const textures = new Map<string, THREE.Texture>();
export const memoTex = (cle: string, fab: () => THREE.Texture) => {
  let t = textures.get(cle);
  if (!t) textures.set(cle, (t = fab()));
  return t;
};
const pick = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

/** Bois clair de la caisse (planches de résineux brut, un peu grisé pour ne pas virer à l'orange au soleil bas). */
export const BOIS_CAISSE = {
  tons: ['#e2c48e', '#dbbb83', '#e8cc99', '#d5b47a', '#e4c792'],
  veine: '#c9a66c',
  joint: '#96764a',
  noeud: '#b08d58',
  clou: '#a88a5c',
  trou: '#2e2218',
  trouBord: '#7d6240',
};

export type OptionsPlanches = {
  /** taille en pixels */
  w: number;
  h: number;
  /** sens des planches : 'h' = planches horizontales (joints horizontaux), 'v' = verticales */
  sens: 'h' | 'v';
  /** largeur d'une planche en pixels (défaut 5) */
  planche?: number;
  graine?: number;
  /** trous d'aération : centres en pixels (carrés de 2 × 2 cernés) */
  trous?: [number, number][];
  /** assombrit l'ensemble (faces intérieures) : 1 = normal */
  ton?: number;
};
const fonce = (c: string, k: number) => {
  if (k === 1) return c;
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
};
export function texPlanches(o: OptionsPlanches): THREE.Texture {
  const cle = `pl:${o.w}:${o.h}:${o.sens}:${o.planche ?? 5}:${o.graine ?? 0}:${JSON.stringify(o.trous ?? [])}:${o.ton ?? 1}`;
  return memoTex(cle, () => {
    const B = BOIS_CAISSE, g = o.graine ?? 0, lp = o.planche ?? 5, ton = o.ton ?? 1;
    return pixelTexture(o.w, o.h, (x, y) => {
      const l = o.sens === 'h' ? x : y, t = o.sens === 'h' ? y : x; // l : le long de la planche ; t : en travers
      const long = o.sens === 'h' ? o.w : o.h;
      for (const [tx, ty] of o.trous ?? []) {
        const dx = x - tx, dy = y - ty;
        if (dx >= 0 && dx < 2 && dy >= 0 && dy < 2) return dy === 0 ? B.trou : fonce(B.trouBord, 0.62);
      }
      const np = Math.floor(t / lp), dans = t - np * lp;
      if (dans === lp - 1) return fonce(B.joint, ton);
      const r = (a: number, b: number, k: number) => hash2(a * 7 + g * 31 + np * 3, b * 13 + k, 700 + k);
      // clous aux deux bouts de chaque planche
      if ((l === 1 || l === long - 2) && dans === Math.floor((lp - 1) / 2)) return fonce(B.clou, ton);
      // nœud rare
      const cn = 3 + Math.floor(r(np, 1, 0) * Math.max(1, long - 6));
      if (r(np, 2, 1) > 0.78 && l === cn && dans === 1 + Math.floor(r(np, 3, 2) * Math.max(1, lp - 3))) return fonce(B.noeud, ton);
      // veine : petits traits dans le fil
      if (r(dans, Math.floor((l + r(np, 4, 3) * 9) / 7), 4) > 0.86) return fonce(B.veine, ton);
      const base = Math.floor(r(np, 5, 5) * B.tons.length);
      const pas = 4 + Math.floor(r(dans, 6, 6) * 4);
      const v = r(dans, Math.floor(l / pas), 7);
      return fonce(B.tons[(base + (v > 0.7 ? 1 : 0)) % B.tons.length], ton);
    });
  });
}

/** Toile unie à grain pixel (sangles, sacs, toile de parachute) : `tons` tirés au hasard stable, `trame` = lignes de couture. */
export function texToile(nom: string, w: number, h: number, tons: string[], opts: { graine?: number; couture?: string; bord?: string; bandes?: { tous: number; couleur: string; sens: 'h' | 'v' } } = {}): THREE.Texture {
  return memoTex(`toile:${nom}:${w}:${h}:${opts.graine ?? 0}`, () =>
    pixelTexture(w, h, (x, y) => {
      if (opts.bord && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) return opts.bord;
      if (opts.bandes) {
        const k = opts.bandes.sens === 'h' ? y : x;
        if (k % opts.bandes.tous === opts.bandes.tous - 1) return opts.bandes.couleur;
      }
      if (opts.couture && ((x + y) % 4 === 0) && (y === 1 || y === h - 2)) return opts.couture;
      return pick(tons, hash2(x * 3 + (opts.graine ?? 0) * 17, y * 5, 720));
    }),
  );
}

/** Matière à texture, mise en cache par texture (mate par défaut). */
const mats = new Map<string, THREE.MeshStandardMaterial>();
export function matTex(t: THREE.Texture, o: { rugosite?: number; metal?: number; lueur?: number; couleurLueur?: string } = {}): THREE.MeshStandardMaterial {
  const cle = `${t.uuid}/${o.rugosite ?? 0.9}/${o.metal ?? 0}/${o.lueur ?? 0}`;
  let m = mats.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t, roughness: o.rugosite ?? 0.9, metalness: o.metal ?? 0, envMapIntensity: 0.35 });
    if (o.lueur) {
      m.emissive = new THREE.Color(o.couleurLueur ?? '#ffffff');
      m.emissiveMap = t;
      m.emissiveIntensity = o.lueur;
    }
    mats.set(cle, m);
  }
  return m;
}
