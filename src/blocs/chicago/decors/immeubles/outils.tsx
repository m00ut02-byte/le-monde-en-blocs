import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { memoTex } from '../../../parachute/objets/outils';

// Outils des immeubles de Chicago : textures de mur peintes d'un seul tenant (brique, brique peinte, pierre de
// taille, 16 pixels par mètre comme le kit), mur percé (géométrie en rectangles, UV continues), vitres pixel.

export { boites, matiereBoites } from '../../../tunnel/decors/commun';
export type { Boite } from '../../../tunnel/decors/commun';
export { mat, matPure, cubeUnite } from '../../../wombat/objets/outils';

export const PX = 16;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('');
export const fonce = (c: string, k: number) => {
  const [r, g, b] = rgb(c);
  return hex(r * k, g * k, b * k);
};

/** Bruit de valeur lissé (grandes plages). */
export function vbruit(x: number, y: number, s: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export type Coulure = { x0: number; x1: number; y: number };
export type Mur = {
  genre: 'brique' | 'peinte' | 'pierre';
  /** tons des briques (ou des pierres) */
  palette: string[];
  mortier: string;
  /** couleur de la peinture (genre 'peinte') */
  peinture?: string;
  graine: number;
  /** suie sous la corniche, 0 → 1 */
  suie?: number;
};

/**
 * Texture d'un mur de `l` × `h` mètres. Brique : boutisses 8 × 4 px (0,5 × 0,25 m) à joints décalés, ton par
 * brique, briques sombres et claires semées, grandes plages, suie en haut, salissures en bas, coulures sous les
 * appuis (`coulures`, en mètres dans le repère du mur). y = 0 en bas.
 */
export function texMur(cle: string, l: number, h: number, m: Mur, coulures: Coulure[] = []): THREE.Texture {
  return memoTex('chimur:' + cle, () => {
    const W = Math.round(l * PX), H = Math.round(h * PX);
    const pal = m.palette.map(rgb), mo = rgb(m.mortier), pe = m.peinture ? rgb(m.peinture) : null;
    const g = m.graine, suie = m.suie ?? 0.6;
    const t = pixelTexture(W, H, (x, y) => {
      const yb = H - 1 - y;
      const ym = yb / PX, xm = x / PX;
      let r: number, v: number, b: number;
      const pierre = m.genre === 'pierre';
      const hc = pierre ? 8 : 4, lb = pierre ? 16 : 8;
      const assise = Math.floor(yb / hc), ry = yb % hc;
      const off = (assise % 2) * (lb / 2) + (pierre ? (hash2(assise, 0, g) * 6) | 0 : 0);
      const bx = Math.floor((x + off) / lb), cx = (x + off) % lb;
      const joint = ry === 0 || cx === 0;
      if (joint) {
        const k = 0.9 + 0.1 * hash2(x, yb, g + 1) - (ry === 0 && cx !== 0 ? 0.06 : 0);
        [r, v, b] = pe ? [pe[0] * 0.8 * k, pe[1] * 0.8 * k, pe[2] * 0.8 * k] : [mo[0] * k, mo[1] * k, mo[2] * k];
      } else {
        const hb = hash2(bx, assise, g + 2);
        let c = pal[Math.floor(hb * pal.length) % pal.length];
        let k = 1;
        const rare = hash2(bx, assise, g + 3);
        if (!pierre && rare > 0.95) k = 0.62; // brique recuite, presque noire
        else if (!pierre && rare < 0.045) { k = 1.16; }
        k *= 0.95 + 0.1 * hash2(x, yb, g + 4);
        if (ry === hc - 1) k *= 1.07;
        if (ry === 1) k *= 0.93;
        if (cx === lb - 1) k *= 0.95;
        if (pe) {
          const ecaille = vbruit(xm / 0.7, ym / 0.7, g + 5) > 0.74;
          if (!ecaille) c = [pe[0] * (0.97 + 0.05 * hb), pe[1] * (0.97 + 0.05 * hb), pe[2] * (0.97 + 0.05 * hb)];
        }
        [r, v, b] = [c[0] * k, c[1] * k, c[2] * k];
      }
      // grandes plages (2-3 m) et lots moyens : jamais une moquette uniforme
      const kp = (0.9 + 0.2 * vbruit(xm / 2.6, ym / 2.6, g + 6)) * (0.96 + 0.08 * vbruit(xm / 0.8, ym / 0.8, g + 7));
      r *= kp; v *= kp; b *= kp;
      // suie sous la corniche
      const ts = clamp(1 - (h - ym) / 3) * suie;
      if (ts > 0) {
        const gr = (r + v + b) / 3;
        r = (r * (1 - 0.35 * ts) + gr * 0.1 * ts) * (1 - 0.18 * ts);
        v = (v * (1 - 0.3 * ts) + gr * 0.1 * ts) * (1 - 0.18 * ts);
        b = (b * (1 - 0.25 * ts) + gr * 0.1 * ts) * (1 - 0.18 * ts);
      }
      // éclaboussures de boue en bas
      const tb = clamp(1 - ym / 0.9);
      if (tb > 0) {
        const k = 1 - 0.28 * tb * (0.7 + 0.3 * hash2(x >> 1, yb >> 1, g + 8));
        r *= k; v *= k * 0.97; b *= k * 0.92;
      }
      // coulures sous les appuis
      for (const c of coulures) {
        if (xm < c.x0 || xm > c.x1 || ym > c.y || ym < c.y - 1.8) continue;
        const d = (1 - (c.y - ym) / 1.8) * (0.45 + 0.55 * hash2(x, 0, g + 9)) * 0.22;
        r *= 1 - d; v *= 1 - d; b *= 1 - d * 0.9;
      }
      return hex(r, v, b);
    });
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    return t;
  });
}

export type Rect = { x0: number; x1: number; y0: number; y1: number };

/**
 * Mur de l × h (x de 0 à l, y de 0 à h, plan z = 0, normale +Z) percé de rectangles. UV continues sur tout le mur
 * (une seule texture). Aucun trou ne doit chevaucher un autre.
 */
export function geoMur(l: number, h: number, trous: Rect[]): THREE.BufferGeometry {
  const xs = [...new Set([0, l, ...trous.flatMap((t) => [clamp(t.x0, 0, l), clamp(t.x1, 0, l)])])].sort((a, b) => a - b);
  const ys = [...new Set([0, h, ...trous.flatMap((t) => [clamp(t.y0, 0, h), clamp(t.y1, 0, h)])])].sort((a, b) => a - b);
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  let nv = 0;
  for (let j = 0; j < ys.length - 1; j++) {
    const y0 = ys[j], y1 = ys[j + 1], cy = (y0 + y1) / 2;
    let debut = -1;
    for (let i = 0; i <= xs.length - 1; i++) {
      const plein = i < xs.length - 1 && !trous.some((t) => (xs[i] + xs[i + 1]) / 2 > t.x0 && (xs[i] + xs[i + 1]) / 2 < t.x1 && cy > t.y0 && cy < t.y1);
      if (plein && debut < 0) debut = i;
      if (!plein && debut >= 0) {
        const x0 = xs[debut], x1 = xs[i];
        for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
          pos.push(x, y, 0);
          nor.push(0, 0, 1);
          uv.push(x / l, y / h);
        }
        idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
        nv += 4;
        debut = -1;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export type Plan = { x: number; y: number; w: number; h: number; z: number };
/** Quadrilatères face à +Z fusionnés (centre x, BAS y), UV 0 → 1 chacun. */
export function geoPlans(liste: Plan[]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  liste.forEach((p, k) => {
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y0 = p.y, y1 = p.y + p.h;
    for (const [x, y, u, v] of [[x0, y0, 0, 0], [x1, y0, 1, 0], [x1, y1, 1, 1], [x0, y1, 0, 1]]) {
      pos.push(x, y, p.z);
      nor.push(0, 0, 1);
      uv.push(u, v);
    }
    const n = k * 4;
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ——— vitres ———
export type Vitre = 'sombre' | 'rideau' | 'allumee' | 'store' | 'cadre' | 'vitrine' | 'imposte';

const CADRE = '#e9e0cb', CADRE_O = '#b9ad94';
/**
 * Fenêtre à guillotine 2 sur 2 (24 × 44 px) ou vitrine de boutique (`motif`) ; `lueur` = carte d'émission
 * (bois noir, vitre éclairée seule).
 */
export function texVitre(type: Vitre, lueur = false, motif = 0): THREE.Texture {
  return memoTex(`chivitre:${type}:${lueur}:${motif}`, () => {
    const vitrine = type === 'vitrine';
    const W = vitrine ? 32 : 24, H = vitrine ? 40 : 44;
    return pixelTexture(W, H, (x, y) => {
      const yb = H - 1 - y;
      // bois du châssis
      let bois = x <= 1 || x >= W - 2 || yb <= 1 || yb >= H - 2;
      if (vitrine) bois ||= x === 15 || x === 16 || yb === 28 || yb === 29;
      else bois ||= ((x === 11 || x === 12) && type !== 'cadre') || yb === 21 || yb === 22 || yb === 23;
      if (bois) {
        if (lueur) return '#000000';
        if (vitrine) return x <= 0 || yb <= 0 ? '#2a1d14' : '#4a3424';
        return x === 0 || yb === H - 1 ? CADRE_O : CADRE;
      }
      if (type === 'cadre') return null;
      const haut = yb / H;
      const k = hash2(x, yb, 501);
      if (type === 'allumee' || type === 'imposte') {
        // lampe chaude, rideaux clairs sur les bords
        const bord = x < 5 || x > W - 6;
        if (bord && type === 'allumee') return lueur ? '#a8703a' : '#e8c890';
        const c = 1 - 0.35 * Math.abs(haut - 0.55);
        return lueur ? hex(255 * c, 196 * c, 110 * c) : hex(255 * c, 214 * c, 150 * c);
      }
      if (vitrine) {
        if (lueur && yb > 28) return hex(120, 80, 40);
        // intérieur éclairé : étagères et marchandises (motif = boutique)
        const etagere = yb === 8 || yb === 18 || yb === 27;
        if (etagere) return lueur ? '#3a2410' : '#5c3e26';
        const col = ['#9a4a3a', '#4a5a78', '#b39a52', '#5a7448', '#d6cdbb', '#6a4a58', '#3a3430'][(motif + ((x >> 2) % 3) + (yb >> 3)) % 7];
        const objet = yb < 27 && yb % 10 > 1 && yb % 10 < 7 && (x + motif) % 5 > 0 && hash2(x >> 2, yb >> 3, 503 + motif) > 0.25;
        if (objet) return lueur ? fonce(col, 0.55) : col;
        if (yb > 29) return lueur ? '#4a3018' : hex(150 + 40 * (1 - haut), 160, 170); // imposte : reflet du ciel
        return lueur ? hex(170 - 40 * haut, 112 - 30 * haut, 58) : hex(226 - 40 * haut, 176 - 30 * haut, 116);
      }
      if (lueur) return '#000000';
      // verre sombre : reflet du ciel en haut, bande claire en biais
      const reflet = ((x + yb * 0.6) | 0) % 17 < 3 ? 0.18 : 0;
      let c = [42 + 110 * haut + 30 * reflet * 5, 52 + 118 * haut + 30 * reflet * 5, 62 + 120 * haut + 26 * reflet * 5];
      if (type === 'rideau') {
        const pli = (x % 4 === 0 ? 0.88 : 1) * (0.96 + 0.04 * k);
        const ouvert = x > 9 && x < 14;
        if (!ouvert && yb < H - 4) c = [214 * pli, 206 * pli, 190 * pli];
      }
      if (type === 'store' && yb > H * 0.55) c = yb % 3 === 0 ? [176, 150, 108] : [216, 190, 140];
      return hex(c[0] * (0.96 + 0.06 * k), c[1] * (0.96 + 0.06 * k), c[2] * (0.96 + 0.06 * k));
    });
  });
}

const matsVitre = new Map<string, THREE.MeshStandardMaterial>();
/** Matière d'une vitre ; `lueur` > 0 pour les fenêtres éclairées et les vitrines. */
export function matVitre(type: Vitre, lueur = 0, motif = 0): THREE.MeshStandardMaterial {
  const cle = `${type}/${lueur}/${motif}`;
  let m = matsVitre.get(cle);
  if (!m) {
    const t = texVitre(type, false, motif);
    m = new THREE.MeshStandardMaterial({ map: t, roughness: type === 'cadre' ? 0.8 : 0.25, metalness: 0, envMapIntensity: type === 'sombre' ? 0.9 : 0.4, alphaTest: type === 'cadre' ? 0.5 : 0 });
    if (lueur > 0) {
      m.emissive = new THREE.Color('#ffffff');
      m.emissiveMap = texVitre(type, true, motif);
      m.emissiveIntensity = lueur;
    }
    matsVitre.set(cle, m);
  }
  return m;
}

/** Volet à persiennes (blanc : la couleur vient de la matière). */
export const texVolet = () =>
  memoTex('chivolet', () =>
    pixelTexture(8, 24, (x, y) => {
      if (x === 0 || x === 7 || y === 0 || y === 23 || y === 11) return '#cfcfcf';
      return y % 2 === 0 ? '#8a8a8a' : '#f2f2f2';
    }),
  );

/** Planches à clin / bois peint (blanc, répétable), 16 px par mètre. */
export const texPlanches = () =>
  memoTex('chiplanches', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      const p = y % 4;
      const k = 0.86 + 0.12 * hash2(x >> 2, y >> 2, 521) - (p === 3 ? 0.18 : 0) + (p === 0 ? 0.06 : 0);
      const g = Math.round(clamp(k) * 255);
      return hex(g, g, g);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

/** Dessous d'un immeuble : solives sombres. */
export const texSolives = () =>
  memoTex('chisolives', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      const sol = x % 8 < 2;
      const k = sol ? 0.32 : 0.5 + 0.1 * hash2(x, y >> 2, 531);
      return hex(120 * k, 96 * k, 72 * k);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

/** Terre battue et cailloux sous l'immeuble. */
export const texTerre = () =>
  memoTex('chiterre', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      const k = 0.8 + 0.2 * hash2(x >> 1, y >> 1, 541);
      if (hash2(x, y, 542) > 0.93) return hex(150 * k, 140 * k, 120 * k);
      return hex(96 * k, 74 * k, 54 * k);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

/** Papier peint rayé (chambre du client). */
export const texPapierPeint = () =>
  memoTex('chipapier', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      if (y >= 12) return y === 12 ? '#3a2418' : hash2(x, y, 551) > 0.5 ? '#6a3e26' : '#5e3622'; // lambris
      const r = x % 8;
      const c = r < 3 ? '#8e3a3a' : r === 3 || r === 7 ? '#c8a060' : '#d9c7a4';
      return (x + y) % 5 === 0 && r >= 4 ? fonce(c, 0.92) : c;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

/** Petite valeur pseudo-aléatoire stable. */
export const h = (a: number, b: number, s: number) => hash2(a, b, s);
