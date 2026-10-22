import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';

// Outils communs des décors « intérieurs » de la vidéo 3 (hangar, terrain d'aviation, maquette, table d'atelier) :
//  - des LOTS DE PAVÉS fusionnés en une seule géométrie (planches, poutres, caisses, bidons, clôtures…), avec un grain
//    de bois en pixels (16 pixels par unité, comme les tuiles du kit) et la couleur portée par les sommets ;
//  - des NAPPES DE LUMIÈRE additives (rais de soleil poussiéreux) ;
//  - quelques textures et un mémo « une fois par onglet ».
// Tout est construit UNE fois (au premier affichage) puis gardé au niveau du module : rien n'est refait à chaque image.

/** Valeur calculée une seule fois par onglet de rendu (au premier appel). */
export function memo<T>(fabrique: () => T): () => T {
  let v: T | undefined;
  return () => (v === undefined ? (v = fabrique()) : v);
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export type Boite = {
  /** centre du pavé */
  at: V3;
  /** taille (x, y, z) */
  size: V3;
  /** couleur '#rrggbb' */
  c: string;
  /** 'bois' (veines en pixels, défaut) ou 'uni' (grain fin : métal peint, toile, papier, pierre) */
  grain?: 'bois' | 'uni';
  /** axe du fil du bois : 0 = x, 1 = y, 2 = z (défaut : le plus long côté) */
  fil?: 0 | 1 | 2;
  /** rotation en degrés (ordre YXZ) autour de `pivot` (défaut : le centre) */
  rot?: V3;
  pivot?: V3;
  /** écart de luminosité propre au pavé (défaut 0,08 : chaque planche a sa nuance) */
  ecart?: number;
  /** luminosité du bas des côtés (défaut 0,84 : ombre de contact) ; 1 = aucune */
  pied?: number;
};

type Tampon = { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[]; n: number };
const tampon = (): Tampon => ({ pos: [], nor: [], uv: [], col: [], idx: [], n: 0 });

// faces d'un pavé : normale, axes u et v (indices), signes
const FACES: { n: V3; a: 0 | 1 | 2; b: 0 | 1 | 2 }[] = [
  { n: [1, 0, 0], a: 2, b: 1 },
  { n: [-1, 0, 0], a: 2, b: 1 },
  { n: [0, 1, 0], a: 0, b: 2 },
  { n: [0, -1, 0], a: 0, b: 2 },
  { n: [0, 0, 1], a: 0, b: 1 },
  { n: [0, 0, -1], a: 0, b: 1 },
];

function versGeometrie(t: Tampon): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
  g.setIndex(t.n > 65535 ? new THREE.Uint32BufferAttribute(t.idx, 1) : new THREE.Uint16BufferAttribute(t.idx, 1));
  g.computeBoundingSphere();
  return g;
}

export type LotBoites = { bois: THREE.BufferGeometry; uni: THREE.BufferGeometry };

const couleur = new THREE.Color();
const mat4 = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
const v3 = new THREE.Vector3();
const RAD = Math.PI / 180;

/** Fusionne une liste de pavés en deux géométries (bois, uni). À appeler une fois (voir `memo`). */
export function construireBoites(boites: Boite[]): LotBoites {
  const T = { bois: tampon(), uni: tampon() };
  boites.forEach((b, k) => {
    const t = T[b.grain ?? 'bois'];
    const fil = b.fil ?? (b.size[0] >= b.size[1] && b.size[0] >= b.size[2] ? 0 : b.size[1] >= b.size[2] ? 1 : 2);
    const h = [b.size[0] / 2, b.size[1] / 2, b.size[2] / 2];
    couleur.set(b.c);
    const e = 1 + (b.ecart ?? 0.08) * (hash2(k * 7 + Math.round(b.at[0] * 31), Math.round(b.at[2] * 17 + b.at[1] * 13), 811) - 0.5) * 2;
    const pied = b.pied ?? 0.84;
    const du = hash2(k, 3, 812) * 2, dv = hash2(k, 5, 813) * 2;
    let rot = false;
    if (b.rot) {
      rot = true;
      euler.set(b.rot[0] * RAD, b.rot[1] * RAD, b.rot[2] * RAD, 'YXZ');
      quat.setFromEuler(euler);
      mat4.makeRotationFromQuaternion(quat);
    }
    const pv = b.pivot ?? b.at;
    for (const f of FACES) {
      const kn = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
      const sn = f.n[kn];
      // fil du bois : u le long du fil si la face le contient
      const [ka, kb] = f.a === fil ? [f.a, f.b] : f.b === fil ? [f.b, f.a] : [f.a, f.b];
      const coins: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const base = t.n;
      for (const [sa, sb] of coins) {
        const p: V3 = [0, 0, 0];
        p[kn] = sn * h[kn];
        p[ka] = sa * h[ka];
        p[kb] = sb * h[kb];
        const bas = kn !== 1 && p[1] < 0;
        const dessous = kn === 1 && sn < 0;
        const lum = e * (bas || dessous ? pied : 1);
        v3.set(b.at[0] + p[0] - pv[0], b.at[1] + p[1] - pv[1], b.at[2] + p[2] - pv[2]);
        if (rot) v3.applyMatrix4(mat4);
        t.pos.push(v3.x + pv[0], v3.y + pv[1], v3.z + pv[2]);
        v3.set(f.n[0], f.n[1], f.n[2]);
        if (rot) v3.applyMatrix4(mat4);
        t.nor.push(v3.x, v3.y, v3.z);
        t.uv.push((p[ka] + h[ka]) / 2 + du, (p[kb] + h[kb]) / 2 + dv);
        t.col.push(couleur.r * lum, couleur.g * lum, couleur.b * lum);
        t.n++;
      }
      // sens des triangles : (a × b) doit suivre la normale
      const va: V3 = [0, 0, 0], vb: V3 = [0, 0, 0];
      va[ka] = 1;
      vb[kb] = 1;
      const cx = va[1] * vb[2] - va[2] * vb[1], cy = va[2] * vb[0] - va[0] * vb[2], cz = va[0] * vb[1] - va[1] * vb[0];
      const dir = cx * f.n[0] + cy * f.n[1] + cz * f.n[2];
      if (dir > 0) t.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else t.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  });
  return { bois: versGeometrie(T.bois), uni: versGeometrie(T.uni) };
}

/** Grain de bois en pixels (gris clair : la couleur vient des sommets) : veines le long de u, nœuds rares. */
const texBois = memo(() => {
  const t = pixelTexture(32, 32, (x, y) => {
    const ligne = hash2(0, y, 821);
    let v = 0.88 + 0.1 * ligne;
    const veine = hash2(Math.floor((x + ligne * 32) / (7 + Math.floor(ligne * 11))), y, 822);
    if (veine > 0.78) v -= 0.07;
    else if (veine < 0.1) v += 0.03;
    if (hash2(x >> 1, y, 823) > 0.992) v -= 0.14;
    const g = Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0');
    return `#${g}${g}${g}`;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});
/** Grain fin (métal peint, toile, pierre) : léger bruit de pixels. */
const texUni = memo(() => {
  const t = pixelTexture(16, 16, (x, y) => {
    const v = 0.9 + 0.1 * hash2(x, y, 824) - (hash2(x, y, 825) > 0.95 ? 0.08 : 0);
    const g = Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0');
    return `#${g}${g}${g}`;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

export const matBois = memo(() => new THREE.MeshStandardMaterial({ map: texBois(), vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.22 }));
export const matUni = memo(() => new THREE.MeshStandardMaterial({ map: texUni(), vertexColors: true, roughness: 0.8, metalness: 0, envMapIntensity: 0.3 }));

/** Affiche un lot de pavés (géométries déjà construites). */
export const Boites: React.FC<{ lot: LotBoites; ombre?: boolean }> = ({ lot, ombre = true }) => (
  <>
    {lot.bois.getAttribute('position').count > 0 ? <mesh geometry={lot.bois} material={matBois()} castShadow={ombre} receiveShadow /> : null}
    {lot.uni.getAttribute('position').count > 0 ? <mesh geometry={lot.uni} material={matUni()} castShadow={ombre} receiveShadow /> : null}
  </>
);

// ——— Rais de lumière ———
export type Nappe = {
  /** les deux bouts de la fente (dans le mur) */
  a: V3;
  b: V3;
  /** force (0 → 1, défaut 1) */
  force?: number;
};

/**
 * Géométrie des nappes de lumière qui partent de fentes et suivent la direction `vers` (direction de PROPAGATION de
 * la lumière, normalisée) jusqu'au sol (y = `sol`) ou sur `longueurMax`. La couleur des sommets porte l'intensité :
 * forte à la fente, elle s'éteint en avançant. À rendre avec `matRais()` (additif).
 */
export function construireNappes(nappes: Nappe[], vers: V3, sol = 0, longueurMax = 22): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  let n = 0;
  const bout = (p: V3): [V3, number] => {
    const t = vers[1] < -1e-4 ? Math.min(longueurMax, (p[1] - sol) / -vers[1]) : longueurMax;
    return [[p[0] + vers[0] * t, p[1] + vers[1] * t, p[2] + vers[2] * t], t];
  };
  for (const s of nappes) {
    const k = s.force ?? 1;
    const [a2, ta] = bout(s.a);
    const [b2, tb] = bout(s.b);
    const fa = k * Math.max(0, 1 - ta / longueurMax) * 0.6, fb = k * Math.max(0, 1 - tb / longueurMax) * 0.6;
    pos.push(...s.a, ...s.b, ...b2, ...a2);
    col.push(k, k, k, k, k, k, fb, fb, fb, fa, fa, fa);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const raisCache = new Map<string, THREE.MeshBasicMaterial>();
/** Matière additive des rais (une par couleur et par force, arrondie : très peu d'instances). */
export function matRais(teinte: string, force: number): THREE.MeshBasicMaterial {
  const f = Math.round(clamp(force, 0, 4) * 50) / 50;
  const cle = `${teinte}|${f}`;
  let m = raisCache.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(teinte).multiplyScalar(f),
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    raisCache.set(cle, m);
  }
  return m;
}

/** Halo rond en dégradé (fond de studio, flaque de lumière) : couleur au centre → transparent au bord. */
export function texHalo(centre: string, milieu: string, bord: string): THREE.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  d.addColorStop(0, centre);
  d.addColorStop(0.4, milieu);
  d.addColorStop(1, bord);
  g.fillStyle = d;
  g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const unis = new Map<string, THREE.MeshBasicMaterial>();
/** Matière « lumière pure » (poussière dans un rai, verre d'ampoule) : non éclairée, additive si demandé. */
export function matLumiere(teinte: string, force = 1, additif = false): THREE.MeshBasicMaterial {
  const f = Math.round(force * 20) / 20;
  const cle = `${teinte}|${f}|${additif}`;
  let m = unis.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(teinte).multiplyScalar(f), transparent: additif, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !additif, fog: !additif });
    unis.set(cle, m);
  }
  return m;
}

export const cube = memo(() => new THREE.BoxGeometry(1, 1, 1));

// ——— Accessoires d'époque, en pavés (à ajouter à une liste de Boite) ———
const OLIVE = ['#59603a', '#4f5634', '#636a41'];
const BOIS_CAISSE = ['#b08a58', '#a37d4e', '#bd9763', '#96724a'];

/** Caisse de bois à lattes : coin bas-centre `at` (centre au sol), taille (l, h, p). `militaire` = olive à étoile blanche. */
export function caisse(out: Boite[], at: V3, l: number, h: number, p: number, graine: number, militaire = false, lacet = 0) {
  const c = militaire ? OLIVE[graine % OLIVE.length] : BOIS_CAISSE[graine % BOIS_CAISSE.length];
  const fonce = militaire ? '#3e4429' : '#7a5a38';
  const pivot: V3 = [at[0], at[1], at[2]];
  const rot: V3 | undefined = lacet ? [0, lacet, 0] : undefined;
  const pousse = (b: Boite) => out.push({ ...b, rot: b.rot ?? rot, pivot: b.pivot ?? pivot });
  pousse({ at: [at[0], at[1] + h / 2, at[2]], size: [l, h, p], c, fil: 0 });
  // cadres (lattes en relief) sur les quatre arêtes verticales et les ceintures haute et basse
  const r = 0.035, e = 0.11;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) pousse({ at: [at[0] + sx * (l / 2 - e / 2 + r), at[1] + h / 2, at[2] + sz * (p / 2 - e / 2 + r)], size: [e, h + 0.01, e], c: fonce, fil: 1 });
  for (const y of [e / 2, h - e / 2]) {
    for (const sz of [-1, 1]) pousse({ at: [at[0], at[1] + y, at[2] + sz * (p / 2 + r - e / 2)], size: [l, e, e], c: fonce, fil: 0 });
    for (const sx of [-1, 1]) pousse({ at: [at[0] + sx * (l / 2 + r - e / 2), at[1] + y, at[2]], size: [e, e, p], c: fonce, fil: 2 });
  }
  if (militaire) {
    // étoile blanche (un losange de pixels) sur la face avant, bande blanche au pochoir
    const z = at[2] + p / 2 + 0.012, y = at[1] + h * 0.52, s = Math.min(h, l) * 0.16;
    pousse({ at: [at[0], y, z], size: [s * 2.6, s * 0.7, 0.02], c: '#e9e4d2', grain: 'uni', ecart: 0 });
    pousse({ at: [at[0], y, z], size: [s * 0.9, s * 2.4, 0.02], c: '#e9e4d2', grain: 'uni', ecart: 0 });
    pousse({ at: [at[0], y, z + 0.004], size: [s * 1.6, s * 1.5, 0.02], c: '#e9e4d2', grain: 'uni', ecart: 0 });
  } else if (h > 0.6 && !lacet) {
    // latte en diagonale (caisse d'expédition)
    const centre: V3 = [at[0], at[1] + h / 2, at[2] + p / 2 + r - 0.02];
    pousse({ at: centre, size: [Math.hypot(l, h) * 0.86, e * 0.9, 0.05], c: fonce, fil: 0, rot: [0, 0, (Math.atan2(h, l) * 180) / Math.PI], pivot: centre });
  }
}

/** Bidon de 200 litres (fût à nervures) : centre au sol `at`. */
export function fut(out: Boite[], at: V3, teinte: string, graine = 0, h = 1.25, d = 0.86) {
  const y = at[1];
  out.push({ at: [at[0], y + h / 2, at[2]], size: [d, h, d], c: teinte, grain: 'uni', pied: 0.7 });
  // pans coupés : un second pavé tourné de 45° donne un fût à huit pans
  out.push({ at: [at[0], y + h / 2, at[2]], size: [d, h, d], c: teinte, grain: 'uni', rot: [0, 45, 0], pied: 0.7 });
  for (const k of [0.04, 0.36, 0.66, 0.97]) {
    out.push({ at: [at[0], y + h * k, at[2]], size: [d + 0.07, 0.07, d + 0.07], c: teinte, grain: 'uni', ecart: 0.02, pied: 0.7 });
    out.push({ at: [at[0], y + h * k, at[2]], size: [d + 0.07, 0.07, d + 0.07], c: teinte, grain: 'uni', rot: [0, 45, 0], ecart: 0.02, pied: 0.7 });
  }
  // bonde et tache de rouille
  out.push({ at: [at[0] + d * 0.22, y + h + 0.03, at[2] + d * 0.1], size: [0.14, 0.06, 0.14], c: '#2a2a26', grain: 'uni' });
  if (graine % 2) out.push({ at: [at[0] + 0.05, y + h * 0.5, at[2] + d / 2 + 0.008], size: [d * 0.5, h * 0.2, 0.02], c: '#e9e4d2', grain: 'uni', ecart: 0 });
}

/** Jerrican (bidon d'essence plat à poignée) : centre au sol `at`. */
export function jerrican(out: Boite[], at: V3, lacet = 0, teinte = '#4d5533') {
  const rot: V3 = [0, lacet, 0];
  const pivot: V3 = at;
  out.push({ at: [at[0], at[1] + 0.27, at[2]], size: [0.4, 0.54, 0.2], c: teinte, grain: 'uni', rot, pivot, pied: 0.7 });
  out.push({ at: [at[0], at[1] + 0.27, at[2] + 0.105], size: [0.26, 0.36, 0.02], c: '#3d4429', grain: 'uni', rot, pivot });
  out.push({ at: [at[0] - 0.04, at[1] + 0.6, at[2]], size: [0.2, 0.05, 0.06], c: '#3d4429', grain: 'uni', rot, pivot });
  out.push({ at: [at[0] + 0.14, at[1] + 0.59, at[2]], size: [0.08, 0.1, 0.08], c: '#2c2f1f', grain: 'uni', rot, pivot });
}
