import React from 'react';
import * as THREE from 'three';
import { fbm, hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { RIVE } from './ville';

// L'AIR de Londres : la brume sur le fleuve, le soleil qui perce, les bancs de nuages.

// ——————————————————————————— BRUME SUR LE FLEUVE ———————————————————————————
// Des voiles verticaux en travers du fleuve (d'un quai à l'autre, ils ne coupent aucune façade) : épais au ras de
// l'eau, ils s'effacent en montant. Ils descendent aussi SOUS l'eau (même profil) pour embrumer les reflets comme
// les objets. La brume basse des façades, elle, est dans les matières du décor (paves.ts).
// Coordonnées INTERNES (z interne = −z du monde).

let texVoile: THREE.CanvasTexture | null = null;
let texNappe: THREE.CanvasTexture | null = null;
const H_VOILE = 46;

function textureVoile(): THREE.CanvasTexture {
  if (texVoile) return texVoile;
  const w = 256, hh = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hh;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, hh);
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < w; x++) {
      const yy = Math.abs((y + 0.5) / hh - 0.5) * 2 * H_VOILE; // hauteur au-dessus (ou au-dessous) de l'eau
      // bruit périodique en x (la texture se répète le long du voile)
      const a = (x / w) * Math.PI * 2;
      const n = 0.5 + 0.5 * (0.6 * Math.sin(a * 2 + 1.3) * Math.cos(a * 3 + yy * 0.12) + 0.4 * Math.sin(a * 7 + yy * 0.3 + 2.0));
      const haut = 6 + 8 * n; // hauteur caractéristique de la nappe, variable le long du voile
      const al = Math.exp(-yy / haut) * (0.8 + 0.2 * n) * (1 - Math.min(1, Math.max(0, (yy - 34) / 12)));
      const o = (y * w + x) * 4;
      img.data[o] = 255; img.data[o + 1] = 255; img.data[o + 2] = 255; img.data[o + 3] = Math.round(255 * al);
    }
  ctx.putImageData(img, 0, 0);
  texVoile = new THREE.CanvasTexture(c);
  texVoile.wrapS = THREE.RepeatWrapping;
  texVoile.colorSpace = THREE.SRGBColorSpace;
  return texVoile;
}

function textureNappe(): THREE.CanvasTexture {
  if (texNappe) return texNappe;
  const w = 64, hh = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hh;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, hh);
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < w; x++) {
      const n = fbm(x / 14, y / 30, 77, 4);
      const bord = Math.min(1, x / 10, (w - 1 - x) / 10) * Math.min(1, y / 40, (hh - 1 - y) / 40);
      const al = Math.max(0, Math.min(1, (n - 0.36) * 2.6)) * Math.max(0, bord);
      const o = (y * w + x) * 4;
      img.data[o] = 255; img.data[o + 1] = 255; img.data[o + 2] = 255; img.data[o + 3] = Math.round(255 * al);
    }
  ctx.putImageData(img, 0, 0);
  texNappe = new THREE.CanvasTexture(c);
  texNappe.colorSpace = THREE.SRGBColorSpace;
  return texNappe;
}

const matsBrume = new Map<string, THREE.MeshBasicMaterial>();
/** une matière par voile (clé stable) : couleur et opacité sont réglées à chaque image, rien n'est recréé */
function matiereBrume(cle: string, tex: THREE.Texture, couleur: string, opacite: number): THREE.MeshBasicMaterial {
  let m = matsBrume.get(cle);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    matsBrume.set(cle, m);
  }
  m.color.set(couleur);
  m.opacity = opacite;
  return m;
}

/** voiles en travers du fleuve : [z interne, force]. Aucun entre z = −8 et 44 : c'est la zone des caméras. */
const VOILES_Z: [number, number][] = [[-9, 0.1], [-20, 0.12], [-33, 0.14], [-48, 0.16], [-66, 0.19], [-88, 0.22], [-114, 0.26], [-140, 0.3], [-172, 0.4], [-200, 0.5], [46, 0.16], [68, 0.2], [98, 0.26], [138, 0.34], [182, 0.45]];
const geoVoileZ = new THREE.PlaneGeometry(RIVE * 2, H_VOILE * 2);
const geoNappe = new THREE.PlaneGeometry(RIVE * 2, 150);

export const Brume: React.FC<{ f: number; couleur: string; force?: number }> = ({ f, couleur, force = 1 }) => {
  if (force <= 0) return null;
  const tv = textureVoile(), tn = textureNappe();
  // la dérive lente des voiles est portée par le décalage de leur texture
  tv.repeat.set(0.35, 1);
  tv.offset.x = f * 0.0002;
  return (
    <group>
      {VOILES_Z.map(([z, a], i) => (
        <mesh key={`z${i}`} geometry={geoVoileZ} material={matiereBrume(`z${i}`, tv, couleur, Math.min(1, a * force))} position={[0, 0, z]} renderOrder={3} />
      ))}
      {/* nappes basses qui traînent sur l'eau, loin du pont (elles glissent lentement) */}
      {[-104, 122].map((z, i) => (
        <mesh key={`n${i}`} geometry={geoNappe} material={matiereBrume(`n${i}`, tn, couleur, Math.min(1, 0.34 * force))} position={[0, 0.7 + i * 0.25, z + Math.sin(f * 0.003 + i * 2) * 3]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2} />
      ))}
    </group>
  );
};

// ——————————————————————————— LE SOLEIL QUI PERCE ———————————————————————————
// Le ciel du kit dessine déjà un petit disque. On ajoute, très loin dans la direction du soleil : un disque pâle
// plus gros, un grand halo derrière la ville, et un voile de lumière très léger PAR-DESSUS la ville (la brume
// éclairée qui mange les silhouettes). Coordonnées MONDE (à poser hors du groupe retourné).

let texHalo: THREE.CanvasTexture | null = null;
let texDisque: THREE.CanvasTexture | null = null;
function textureRadiale(disque: boolean): THREE.CanvasTexture {
  const deja = disque ? texDisque : texHalo;
  if (deja) return deja;
  const n = 128;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const al = disque ? Math.pow(Math.max(0, Math.min(1, (0.95 - r) / 0.7)), 1.6) : Math.pow(Math.max(0, 1 - r), 2.4);
      const o = (y * n + x) * 4;
      img.data[o] = 255; img.data[o + 1] = 255; img.data[o + 2] = 255; img.data[o + 3] = Math.round(255 * al);
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (disque) texDisque = t;
  else texHalo = t;
  return t;
}
const matsSoleil = new Map<string, THREE.SpriteMaterial>();
function matiereSoleil(cle: string, disque: boolean, dessus: boolean): THREE.SpriteMaterial {
  let m = matsSoleil.get(cle);
  if (!m) {
    m = new THREE.SpriteMaterial({ map: textureRadiale(disque), transparent: true, depthWrite: false, depthTest: !dessus, fog: false, blending: THREE.AdditiveBlending });
    matsSoleil.set(cle, m);
  }
  return m;
}

export const SoleilBrume: React.FC<{ dir: V3; couleur: string; force?: number }> = ({ dir, couleur, force = 1 }) => {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const p: V3 = [(dir[0] / l) * 1500, (dir[1] / l) * 1500, (dir[2] / l) * 1500];
  const c = new THREE.Color(couleur);
  const disque = matiereSoleil('disque', true, false), halo = matiereSoleil('halo', false, false), voile = matiereSoleil('voile', false, true);
  disque.color.setRGB(c.r * 1.5 * force, c.g * 1.35 * force, c.b * 1.1 * force);
  halo.color.setRGB(c.r * 0.9 * force, c.g * 0.62 * force, c.b * 0.36 * force);
  voile.color.setRGB(c.r * 0.2 * force, c.g * 0.13 * force, c.b * 0.07 * force);
  return (
    <group position={p}>
      <sprite material={halo} scale={[1300, 1300, 1]} renderOrder={-0.6} />
      <sprite material={disque} scale={[90, 90, 1]} renderOrder={-0.5} />
      <sprite material={voile} scale={[1700, 1700, 1]} renderOrder={9} />
    </group>
  );
};

// ——————————————————————————— NUAGES EN BANCS ———————————————————————————
// De longs bancs plats, très loin et très haut, autour du soleil : le dessous accroche la lumière chaude.
// Ils meublent le haut du cadre vertical. Coordonnées MONDE.
let geoBancs: THREE.BufferGeometry | null = null;
const matBancs = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, fog: false, side: THREE.DoubleSide });
function bancs(azSoleil: number): THREE.BufferGeometry {
  if (geoBancs) return geoBancs;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c1 = new THREE.Color(), c2 = new THREE.Color();
  let nv = 0;
  for (let i = 0; i < 26; i++) {
    const r = (k: number) => hash2(i, k, 811);
    const az = ((azSoleil + (r(1) - 0.5) * 150) * Math.PI) / 180;
    const d = 900 + r(2) * 500, y = 150 + r(3) * 520;
    const cx = Math.sin(az) * d, cz = Math.cos(az) * d;
    const tx = Math.cos(az), tz = -Math.sin(az); // tangente
    const pres = 1 - Math.min(1, Math.abs(r(1) - 0.5) * 2.4); // proche de l'axe du soleil = plus chaud
    for (let k = 0; k < 3; k++) {
      const L = (150 + r(4 + k) * 260) * (1 - k * 0.22), e = 12 + r(7 + k) * 14, o = (r(10 + k) - 0.5) * 90;
      const y0 = y + k * e * 0.8;
      c1.set('#c9d2e2').lerp(new THREE.Color('#f3e6da'), 0.3 + 0.4 * pres);
      c2.set('#e8cdb4').lerp(new THREE.Color('#ffd9a8'), pres);
      const p: V3[] = [[cx + tx * (o - L), y0, cz + tz * (o - L)], [cx + tx * (o + L), y0, cz + tz * (o + L)], [cx + tx * (o + L), y0 + e, cz + tz * (o + L)], [cx + tx * (o - L), y0 + e, cz + tz * (o - L)]];
      p.forEach((q, j) => {
        pos.push(q[0], q[1], q[2]);
        const kk = j < 2 ? c2 : c1;
        col.push(kk.r, kk.g, kk.b);
      });
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  geoBancs = g;
  return g;
}
export const Bancs: React.FC<{ azimut: number; opacite?: number }> = ({ azimut, opacite = 0.7 }) => {
  matBancs.opacity = opacite;
  return <mesh geometry={bancs(azimut)} material={matBancs} renderOrder={-0.7} frustumCulled={false} />;
};
