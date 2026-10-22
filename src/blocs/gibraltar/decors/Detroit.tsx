import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../kit/noise';
import { worldMaterials } from '../../kit/World';
import { tileUV, TileName } from '../../kit/textures';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { CHENAL, Epoque, fondChenal, geoNappe, geoNappes, geoRelief, coteNord, coteSud } from './detroit/relief';
import { FLOT, geoFlot, matiereCascade, matiereFilet, surfaceFlot, UniformsFlot } from './detroit/flot';
import { BLOC_RETIRE, baseBloc, MUR, REPERES_DETROIT, ROCHER_MONDO, TOUR_ECHELLE } from './detroit/reperes';

export { REPERES_DETROIT, LOOK_DETROIT_SOLEIL, LOOK_DETROIT_ANCIEN, lookDetroit } from './detroit/reperes';
export type { Epoque } from './detroit/relief';

// LE DÉTROIT DE GIBRALTAR en blocs (vidéo 13, échelle B : 1 unité = 10 m). Quatre briques :
//  - <Detroit> : relief des deux rives, rocher de Gibraltar, djebel Musa, villes et cargos (aujourd'hui), mer et courant ;
//  - <MurBlocs> : le mur de Mondo, 47 blocs gris de 300 m qui tombent un à un (rebond, gerbe, poussière), `retire` ;
//  - <DigueRoche> : le seuil de roche de l'époque ancienne, `fissure` puis `cede` (blocs qui dévalent, premier filet) ;
//  - <Cascade> : l'Atlantique qui dévale 1,5 km de pente, `debit` (flot en blocs, bouillons, gerbes, brume, arc-en-ciel).
// Tout est une fonction pure de l'image : maillages construits une fois, mouvements par matrices d'instances et uniformes.

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const h3 = (a: number, b: number, s: number) => hash2(a * 31 + 7, b * 17 + 3, s);

// ——— outils : pavé unité texturé à l'atlas du kit, lot d'instances ———
const pavesAtlas = new Map<string, THREE.BoxGeometry>();
function paveAtlas(haut: TileName, cote: TileName): THREE.BoxGeometry {
  const k = haut + '/' + cote;
  let g = pavesAtlas.get(k);
  if (g) return g;
  g = new THREE.BoxGeometry(1, 1, 1);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let f = 0; f < 6; f++) {
    const r = tileUV(f === 2 ? haut : cote);
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, r[0] + (r[2] - r[0]) * uv.getX(i), r[1] + (r[3] - r[1]) * uv.getY(i));
    }
  }
  const n = uv.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('ciel', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
  pavesAtlas.set(k, g);
  return g;
}
const cubeUni = new THREE.BoxGeometry(1, 1, 1);
const matsUnis = new Map<string, THREE.MeshStandardMaterial>();
function matUni(nom: string, o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  let m = matsUnis.get(nom);
  if (!m) matsUnis.set(nom, (m = new THREE.MeshStandardMaterial(o)));
  return m;
}

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
type Inst = { p: V3; s: V3; r?: V3; c?: string };
function useLot(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, ombre = true): THREE.InstancedMesh {
  return useMemo(() => {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.castShadow = ombre;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    return m;
  }, [geo, mat, max, ombre]);
}
function remplir(m: THREE.InstancedMesh, liste: Inst[]) {
  const n = Math.min(liste.length, m.instanceMatrix.count);
  for (let i = 0; i < n; i++) {
    const it = liste[i];
    tmpE.set(((it.r?.[0] ?? 0) * Math.PI) / 180, ((it.r?.[1] ?? 0) * Math.PI) / 180, ((it.r?.[2] ?? 0) * Math.PI) / 180, 'YXZ');
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(tmpP.set(...it.p), tmpQ, tmpS.set(Math.max(1e-4, it.s[0]), Math.max(1e-4, it.s[1]), Math.max(1e-4, it.s[2])));
    m.setMatrixAt(i, tmpM);
    m.setColorAt(i, tmpC.set(it.c ?? '#ffffff'));
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

// ════════════════════════════ DÉTROIT ════════════════════════════

export type PropsDetroit = {
  /** image (globale de préférence) : courant, cargos, écume */
  f: number;
  /** 'aujourdhui' (villes, cargos, mer partout) ou 'ancien' (pont de terre, chenal, bassin vide à l'est) */
  epoque?: Epoque;
  /** courant 0…1 : traînées d'écume qui filent vers l'est (ancien : vers le chenal) */
  courant?: number;
  /** cargos (aujourd'hui seulement), défaut true */
  cargos?: boolean;
};

export const Detroit: React.FC<PropsDetroit> = ({ f, epoque = 'aujourdhui', courant = 0.6, cargos = true }) => {
  const relief = geoRelief(epoque);
  const nappes = geoNappes(epoque);
  const M = worldMaterials();
  const ecume = useLot(cubeUni, matUni('ecumeDetroit', { color: '#ffffff', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.06 }), 420, false);
  const liste: Inst[] = [];
  if (courant > 0.01) {
    for (let k = 0; k < 420; k++) {
      const a = h3(k, 1, 51), b = h3(k, 2, 51), vit = 0.7 + 0.6 * h3(k, 3, 51);
      const L = (14 + 30 * h3(k, 4, 51)) * (0.5 + 0.5 * courant);
      if (epoque === 'aujourdhui') {
        const x = ((a * 3200 + f * vit * 1.1 * courant) % 3200) - 1600;
        const zMax = Math.min(-coteNord(x), coteSud(x)) - 40;
        const z = (b * 2 - 1) * Math.min(zMax, 900);
        const vie = Math.sin(Math.PI * (((a * 3200 + f * vit * 1.1 * courant) % 160) / 160));
        if (vie <= 0.05 || zMax < 40) continue;
        liste.push({ p: [x, 0.25, z], s: [L * vie, 0.4, 1.4 + 1.2 * h3(k, 5, 51)], c: k % 4 === 0 ? '#d8eef5' : '#ffffff' });
      } else {
        // l'océan converge vers le chenal (et accélère)
        const s = (a + f * 0.0016 * vit * (0.4 + courant)) % 1;
        const x = -1300 + 1290 * Math.pow(s, 0.8);
        const z = (b * 2 - 1) * 650 * Math.pow(1 - s, 1.3) + (b * 2 - 1) * 150;
        const vie = Math.sin(Math.PI * s);
        liste.push({ p: [x, 0.25, z], s: [L * (0.6 + 1.4 * s) * vie, 0.4, 1.6], r: [0, (-Math.atan2(-(b * 2 - 1) * 650 * 1.3 * Math.pow(1 - s, 0.3), 1290) * 180) / Math.PI, 0] });
      }
    }
  }
  remplir(ecume, liste);
  return (
    <group>
      <mesh geometry={relief} material={M.solid} castShadow receiveShadow />
      {nappes.map((g, i) => (
        <mesh key={i} geometry={g} material={M.water} receiveShadow renderOrder={1} />
      ))}
      <primitive object={ecume} />
      {epoque === 'aujourdhui' && cargos ? <Cargos f={f} /> : null}
    </group>
  );
};

/** Quatre cargos (200 m) qui traversent le détroit, sillage d'écume. */
const Cargos: React.FC<{ f: number }> = ({ f }) => (
  <group>
    {[
      { z: -420, x0: -1300, v: 0.55, coque: '#7a2f28' },
      { z: -180, x0: 600, v: -0.5, coque: '#24324a' },
      { z: 260, x0: -400, v: 0.6, coque: '#2d4a3a' },
      { z: 520, x0: 1100, v: -0.45, coque: '#5a3a26' },
    ].map((c, i) => {
      const x = c.x0 + c.v * f;
      const s = Math.sign(c.v);
      return (
        <group key={i} position={[x, 0, c.z]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <Box size={[20, 2.2, 3.6]} at={[0, 0.6, 0]} color={c.coque} />
          <Box size={[13, 1.6, 3.2]} at={[1.5, 2.4, 0]} color={i % 2 ? '#c46a3c' : '#3f78b0'} />
          <Box size={[2.4, 3.2, 3.2]} at={[-8, 3.1, 0]} color="#f2f2ee" />
          <Box size={[16, 0.25, 4.6]} at={[-17, 0.15, 0]} color="#f6fbfb" />
          <Box size={[10, 0.2, 7]} at={[-30, 0.1, 0]} color="#e4f2f6" />
        </group>
      );
    })}
  </group>
);

// ════════════════════════════ MUR DE BLOCS ════════════════════════════

export type PropsMurBlocs = {
  f: number;
  /** nombre de blocs posés (fractionnaire : la partie décimale = le bloc en cours de chute), 0 … 47 */
  blocs: number;
  /** 0…1 : le dernier bloc se soulève (étiré), passe au-dessus de la plage et s'y repose (écrasé) */
  retire?: number;
};

/** Transformation du bloc i pour `blocs` et `retire` : centre de BASE, échelle (x, y, z), rotation (degrés). */
export function poseBlocMur(i: number, blocs: number, retire = 0): { base: V3; echelle: V3; rot: V3; p: number } | null {
  const p = clamp(blocs - i);
  if (p <= 0) return null;
  const b = baseBloc(i);
  const H = MUR.haut - b[1];
  const C = MUR.cote;
  // chute (p 0 → 0,5) depuis 140 au-dessus, étirée ; puis écrasement 15 %, rebond amorti
  let y = b[1], sy = 1, sxz = 1, inc = 0;
  if (p < 0.5) {
    const t = p / 0.5;
    y = b[1] + 140 * (1 - t * t);
    sy = 1 + 0.12 * t;
    sxz = 1 - 0.04 * t;
    inc = (h3(i, 1, 61) - 0.5) * 8 * (1 - t);
  } else {
    const t = (p - 0.5) / 0.5;
    const r = Math.exp(-4.2 * t) * Math.cos(t * 13);
    sy = 1 - 0.15 * r;
    sxz = 1 + 0.07 * r;
  }
  let base: V3 = [b[0], y, b[2]];
  let rot: V3 = [0, 0, inc];
  if (i === MUR.n - 1 && retire > 0) {
    // levée (étiré), traversée en arc vers la plage, pose (écrasé, rebond)
    const R = BLOC_RETIRE;
    const tl = lisse(retire / 0.3), tt = lisse((retire - 0.25) / 0.5), tp = clamp((retire - 0.75) / 0.25);
    const yArc = lerp(b[1] + 40 * tl, R[1] + 0.2, tt) + 55 * Math.sin(Math.PI * tt) * (tt > 0 ? 1 : 0) * 0.6;
    base = [lerp(b[0], R[0], tt), tt > 0 ? yArc : b[1] + 40 * tl, lerp(b[2], R[2], tt)];
    const r = tp > 0 ? Math.exp(-4 * tp) * Math.cos(tp * 12) : 0;
    sy = tp > 0 ? 1 - 0.15 * r : 1 + 0.12 * tl * (1 - tt);
    sxz = tp > 0 ? 1 + 0.07 * r : 1 - 0.04 * tl * (1 - tt);
    rot = [0, 0, -14 * Math.sin(Math.PI * tt)];
    return { base, echelle: [C * sxz, H * sy, C * sxz], rot, p };
  }
  return { base, echelle: [C * sxz, H * sy, C * sxz], rot, p };
}

export const MurBlocs: React.FC<PropsMurBlocs> = ({ f, blocs, retire = 0 }) => {
  const M = worldMaterials();
  const geo = paveAtlas('calcaireClair', 'calcaireClair');
  const lot = useLot(geo, M.solid, MUR.n);
  const gerbe = useLot(cubeUni, matUni('gerbeMur', { color: '#ffffff', roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.05 }), 900, false);
  const blocsL: Inst[] = [], gerbeL: Inst[] = [];
  for (let i = 0; i < MUR.n; i++) {
    const P = poseBlocMur(i, blocs, retire);
    if (!P) continue;
    const g = 0.84 + 0.12 * h3(i, 2, 62);
    const teinte = `rgb(${Math.round(176 * g)},${Math.round(180 * g)},${Math.round(186 * g)})`;
    const yc = P.base[1] + P.echelle[1] / 2;
    // pivot à la base : on décale le centre selon l'inclinaison
    const a = (P.rot[2] * Math.PI) / 180;
    blocsL.push({ p: [P.base[0] - Math.sin(a) * P.echelle[1] / 2, P.base[1] + Math.cos(a) * (yc - P.base[1]), P.base[2]], s: P.echelle, r: P.rot, c: teinte });
    // gerbe à l'entrée dans l'eau (p 0,36 → 1) ou poussière sur la plage
    const b = baseBloc(i);
    const surPlage = b[1] > -1;
    if (P.p > 0.36 && P.p < 1) {
      const t = (P.p - 0.36) / 0.64;
      for (let k = 0; k < 22; k++) {
        const ang = h3(i, k, 63) * Math.PI * 2, v = 18 + 26 * h3(i, k, 64), up = (surPlage ? 18 : 55) + 50 * h3(i, k, 65);
        const tt = t * 1.25;
        const y = (surPlage ? b[1] : 0) + up * tt - 75 * tt * tt;
        if (y < (surPlage ? b[1] : -1)) continue;
        const r = 16 + v * tt;
        const s = (surPlage ? 5 : 4) * (0.6 + 0.8 * h3(i, k, 66)) * (1 - t * 0.7);
        gerbeL.push({ p: [b[0] + Math.cos(ang) * r, y, b[2] + Math.sin(ang) * r], s: [s, s, s], r: [tt * 200, k * 40, tt * 150], c: surPlage ? (k % 2 ? '#d9cdb0' : '#c8b896') : k % 3 === 0 ? '#bfe3f2' : '#ffffff' });
      }
      // anneau d'écume au pied
      if (!surPlage)
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2, r = 17 + 16 * t;
          gerbeL.push({ p: [b[0] + Math.cos(ang) * r, 0.4, b[2] + Math.sin(ang) * r], s: [9 * (1 - t), 1, 9 * (1 - t)], c: '#ffffff' });
        }
    }
    // remous permanent contre le mur posé (le courant bute dessus)
    if (P.p >= 1 && !surPlage) {
      // le courant de l'Atlantique bute contre le mur (ouest) : bourrelet d'écume et paquets qui sautent ; côté est, calme
      const w = 1 + 0.3 * Math.sin(f * 0.2 + i);
      gerbeL.push({ p: [b[0] - 18, 0.6, b[2]], s: [6 * w, 1.6, 30], c: '#f4fbff' });
      gerbeL.push({ p: [b[0] - 27, 0.3, b[2] + 6 * Math.sin(i)], s: [10 * w, 0.6, 14], c: '#e6f4f8' });
      for (let k = 0; k < 3; k++) {
        const ph = (h3(i, k, 68) + f * 0.04) % 1;
        const s = 3 * (1 - ph);
        gerbeL.push({ p: [b[0] - 17 - 4 * ph, 1 + 16 * ph * (1 - ph), b[2] + (h3(i, k, 69) - 0.5) * 26], s: [s, s, s], c: '#ffffff' });
      }
    }
  }
  // poussière à la pose du bloc retiré sur la plage
  if (retire > 0.75 && retire < 1) {
    const t = (retire - 0.75) / 0.25;
    const R = BLOC_RETIRE;
    for (let k = 0; k < 20; k++) {
      const ang = h3(k, 1, 67) * Math.PI * 2, r = 18 + 22 * t;
      const s = 6 * (1 - t) * (0.6 + 0.6 * h3(k, 2, 67));
      gerbeL.push({ p: [R[0] + Math.cos(ang) * r, R[1] + 3 + 10 * t * h3(k, 3, 67), R[2] + Math.sin(ang) * r], s: [s, s, s], c: '#d6c8a6' });
    }
  }
  remplir(lot, blocsL);
  remplir(gerbe, gerbeL);
  return (
    <group>
      <primitive object={lot} />
      <primitive object={gerbe} />
    </group>
  );
};

// ════════════════════════════ DIGUE DE ROCHE ════════════════════════════

type BlocDigue = { c: V3; s: V3; teinte: number; centre: boolean; d: number };
let blocsDigue: BlocDigue[] | null = null;
function getBlocsDigue(): BlocDigue[] {
  if (blocsDigue) return blocsDigue;
  const L: BlocDigue[] = [];
  const yb = -20;
  for (let ix = 0; ix < 3; ix++)
    for (let iz = 0; iz < 20; iz++) {
      const x = CHENAL.xSeuil0 + 10 + ix * 21, z = -190 + iz * 20;
      const encoche = iz === 9 || iz === 10;
      const top = encoche ? 2 : 6 + Math.round(h3(ix, iz, 71) * 4) * 2 - ix * 2;
      L.push({ c: [x, (yb + top) / 2, z], s: [21, top - yb, 20], teinte: 0.85 + 0.2 * h3(ix, iz, 72), centre: Math.abs(z) < 150, d: Math.abs(z) / 150 });
      if (!encoche && h3(ix, iz, 73) > 0.45) {
        const w = 8 + 8 * h3(ix, iz, 74), hh = 4 + 6 * h3(ix, iz, 75);
        L.push({ c: [x + (h3(ix, iz, 76) - 0.5) * 8, top + hh / 2, z + (h3(ix, iz, 77) - 0.5) * 8], s: [w, hh, w * 0.9], teinte: 0.8 + 0.2 * h3(ix, iz, 78), centre: Math.abs(z) < 150, d: Math.abs(z) / 150 });
      }
    }
  blocsDigue = L;
  return L;
}

export type PropsDigueRoche = {
  f: number;
  /** 0…1 : les fissures courent sur la roche, des jets suintent (> 0,35), un filet passe par l'encoche (> 0,5) */
  fissure?: number;
  /** 0…1 : la partie centrale (4 km → 3 km) s'effondre en blocs qui dévalent la pente ; gerbe à la brèche */
  cede?: number;
};

export const DigueRoche: React.FC<PropsDigueRoche> = ({ f, fissure = 0, cede = 0 }) => {
  const M = worldMaterials();
  const geo = paveAtlas('roche', 'rocheStrate');
  const blocs = getBlocsDigue();
  const lot = useLot(geo, M.solid, blocs.length);
  const fentes = useLot(cubeUni, matUni('fenteDigue', { color: '#24160e', roughness: 1 }), 260, false);
  const eau = useLot(cubeUni, matUni('jetDigue', { color: '#ffffff', roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.08 }), 700, false);
  const bl: Inst[] = [], fl: Inst[] = [], el: Inst[] = [];
  const tremble = cede > 0 ? 0 : clamp((fissure - 0.75) / 0.25) * 0.7;
  blocs.forEach((b, k) => {
    const g = b.teinte;
    const col = `rgb(${Math.round(178 * g)},${Math.round(146 * g)},${Math.round(120 * g)})`;
    if (b.centre && cede > 0) {
      const t = clamp((cede - b.d * 0.35 - h3(k, 1, 79) * 0.1) / 0.5);
      if (t >= 1) return;
      const x = b.c[0] + 20 * t + 520 * t * t;
      const y = Math.max(fondChenal(x) + b.s[1] / 2, b.c[1] - 60 * t * t) + 6 * Math.abs(Math.sin(t * 14)) * (1 - t);
      const s = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
      bl.push({ p: [x, y, b.c[2] + (h3(k, 2, 79) - 0.5) * 60 * t], s: [b.s[0] * s, b.s[1] * s, b.s[2] * s], r: [h3(k, 3, 79) * 90 * t, 0, -(120 * t + 300 * t * t)], c: col });
      return;
    }
    const tx = tremble * Math.sin(f * 2.3 + k) * (b.centre ? 1 : 0.3);
    bl.push({ p: [b.c[0] + tx, b.c[1], b.c[2]], s: b.s, c: col });
  });
  // fissures : zigzags sombres sur la face est et sur le dessus, qui s'allongent
  if (fissure > 0)
    for (let k = 0; k < 26; k++) {
      const z0 = -175 + h3(k, 1, 81) * 350;
      if (cede > 0 && Math.abs(z0) < 150 + 20) continue;
      const t = clamp((fissure - h3(k, 2, 81) * 0.5) / 0.4);
      if (t <= 0) continue;
      let y = 6 - h3(k, 3, 81) * 4, z = z0;
      for (let s = 0; s < 6; s++) {
        if (s / 6 > t) break;
        const a = (h3(k, s, 82) - 0.5) * 1.6 - Math.PI / 2;
        const L = 7 + 4 * h3(k, s, 83);
        const dy = Math.sin(a) * L, dz = Math.cos(a) * L;
        fl.push({ p: [CHENAL.xSeuil1 + 0.6, y + dy / 2, z + dz / 2], s: [0.8, 1.3, L], r: [(Math.atan2(dy, dz) * -180) / Math.PI, 0, 0] });
        y += dy;
        z += dz;
      }
      // sur le dessus
      fl.push({ p: [CHENAL.xSeuil0 + 30, 6.4, z0], s: [44 * t, 0.5, 1.2], r: [0, (h3(k, 9, 81) - 0.5) * 50, 0] });
    }
  // jets qui suintent par la face est (> 0,35)
  const jets = clamp((fissure - 0.35) / 0.4) * (cede > 0 ? 1 - clamp(cede * 3) : 1);
  if (jets > 0)
    for (let j = 0; j < 12; j++) {
      const z0 = -160 + h3(j, 1, 84) * 320, y0 = -6 + h3(j, 2, 84) * 10;
      const v = (10 + 10 * h3(j, 3, 84)) * jets;
      for (let k = 0; k < 14; k++) {
        const s = ((k / 14 + f * 0.05) % 1);
        const tt = s * 1.6;
        const x = CHENAL.xSeuil1 + v * tt, y = y0 - 9 * tt * tt;
        const sz = (1.4 + 1.2 * h3(j, k, 85)) * jets;
        el.push({ p: [x, y, z0 + (h3(j, k, 86) - 0.5) * 2], s: [sz, sz, sz], c: k % 3 ? '#ffffff' : '#9fd3ea' });
      }
    }
  // gerbe à la brèche pendant l'effondrement
  const breche = Math.sin(Math.PI * clamp(cede / 0.9));
  if (breche > 0.02)
    for (let k = 0; k < 340; k++) {
      const z = (h3(k, 1, 87) * 2 - 1) * 150 * clamp(0.3 + cede * 1.5);
      const ph = (h3(k, 2, 87) + f * 0.035) % 1;
      const vx = 30 + 50 * h3(k, 3, 87), vy = 35 + 45 * h3(k, 4, 87);
      const x = CHENAL.xSeuil0 + 10 + vx * ph * 1.4, y = 2 + (vy * ph - 55 * ph * ph) * breche;
      const s = (2.5 + 4.5 * h3(k, 5, 87)) * (1 - ph * 0.6) * (0.4 + 0.6 * breche);
      el.push({ p: [x, Math.max(y, fondChenal(x) + 2), z], s: [s, s, s], r: [ph * 300, k * 30, ph * 170], c: k % 4 === 0 ? '#b7dceb' : k % 7 === 0 ? '#c9a27e' : '#ffffff' });
    }
  // écume de l'océan qui bat contre la face ouest
  for (let k = 0; k < 18; k++) {
    if (cede > 0 && Math.abs(-180 + k * 21) < 150 * clamp(cede * 2)) continue;
    const w = 0.6 + 0.4 * Math.sin(f * 0.25 + k * 1.7);
    el.push({ p: [CHENAL.xSeuil0 - 3 - 2 * w, 0.4, -180 + k * 21], s: [5 * w, 0.9, 16], c: '#f4fbff' });
  }
  remplir(lot, bl);
  remplir(fentes, fl);
  remplir(eau, el);
  // le filet : un mince ruban d'eau par l'encoche, qui dévale la pente
  const filet = clamp((fissure - 0.5) / 0.5) + cede;
  const F = matiereFilet();
  reglerFlot(F.u, f, { ep: 0.06 + 0.12 * clamp(filet), front: lerp(40, 640, lisse(filet * 1.1)), demi: lerp(4, 30, clamp(filet)), zc: 0 });
  return (
    <group>
      <primitive object={lot} />
      <primitive object={fentes} />
      <primitive object={eau} />
      {filet > 0 && cede < 0.3 ? <mesh geometry={geoFlot()} material={F.mat} receiveShadow /> : null}
    </group>
  );
};

function reglerFlot(u: UniformsFlot, f: number, o: { ep: number; front: number; demi: number; zc: number }) {
  u.uT.value = f / 30;
  u.uEp.value = o.ep;
  u.uFront.value = o.front;
  u.uDemi.value = o.demi;
  u.uZc.value = o.zc;
}

// ════════════════════════════ CASCADE ════════════════════════════

let texBrume: THREE.CanvasTexture | null = null;
function textureBrume(): THREE.CanvasTexture {
  if (texBrume) return texBrume;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,255,255,1)');
  d.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  texBrume = new THREE.CanvasTexture(c);
  return texBrume;
}
const NB_BRUME = 90;
let matsBrume: THREE.SpriteMaterial[] | null = null;
const getMatsBrume = () =>
  (matsBrume ??= Array.from({ length: NB_BRUME }, () => new THREE.SpriteMaterial({ map: textureBrume(), color: '#fff4e8', transparent: true, depthWrite: false, opacity: 0, fog: true })));

let matArc: THREE.ShaderMaterial | null = null;
function getMatArc(): THREE.ShaderMaterial {
  return (matArc ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uR0: { value: 0 }, uR1: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uA; uniform float uR0; uniform float uR1; varying vec2 vP;
      vec3 teinte(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main() {
        float t = (length(vP) - uR0) / (uR1 - uR0);
        if (t < 0.0 || t > 1.0) discard;
        float bande = floor(t * 7.0) / 7.0;
        vec3 c = teinte(0.78 * bande);
        float bord = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.82, t);
        float pied = smoothstep(0.0, 0.35, vP.y / uR1);
        gl_FragColor = vec4(c * uA * bord * pied, 1.0);
      }`,
  }));
}
const geoArc = new THREE.RingGeometry(250, 290, 96, 1, 0, Math.PI);

export type PropsCascade = {
  f: number;
  /** 0…1 : 0 → 0,4 le front dévale la pente ; le flot s'élargit (→ 0,6) et s'épaissit (→ 0,8) ; brume (> 0,3) et arc-en-ciel (> 0,55) */
  debit: number;
  /** arc-en-ciel (défaut true) */
  arc?: boolean;
  /** position de la caméra (pour tourner l'arc-en-ciel vers elle ; défaut : caméra s10) */
  versCam?: V3;
  /** rocher de Mondo au bord du flot (défaut true) */
  rocher?: boolean;
  /** tour de 330 m en blocs sur la rive sud, repère d'échelle (défaut false) */
  tour?: boolean;
  /** multiplicateur d'opacité de la brume (défaut 1 ; 0,4 conseillé pour la caméra s10, sinon l'image blanchit) */
  brume?: number;
};

export const Cascade: React.FC<PropsCascade> = ({ f, debit, arc = true, versCam, rocher = true, tour = false, brume: kBrume = 1 }) => {
  const M = worldMaterials();
  const C = matiereCascade();
  const d = clamp(debit);
  const front = lerp(-60, FLOT.x1 + 40, lisse(d / 0.4));
  const largeur = lisse((d - 0.02) / 0.58);
  const demi = lerp(26, FLOT.demi, largeur);
  const ep = lerp(0.3, 1, lisse((d - 0.05) / 0.75));
  reglerFlot(C.u, f, { ep, front, demi, zc: 0 });
  const bouillons = useLot(cubeUni, matUni('bouillonCascade', { color: '#ffffff', roughness: 0.45, emissive: '#ffffff', emissiveIntensity: 0.08 }), 1400, false);
  const L: Inst[] = [];
  // bouillons : blocs d'écume qui roulent sur le flot, de plus en plus vite
  for (let k = 0; k < 160; k++) {
    const vit = 0.7 + 0.6 * h3(k, 1, 91);
    const s = (h3(k, 2, 91) + f * 0.0042 * vit) % 1;
    const x = -40 + 640 * Math.pow(s, 1.25);
    if (x > front - 10) continue;
    // seulement le long des bords
    const z = (h3(k, 3, 91) > 0.5 ? 1 : -1) * demi * (0.82 + 0.16 * h3(k, 7, 91));
    const raide = clamp((fondChenal(x - 20) - fondChenal(x + 20)) / 22);
    const t = 1.8 + 3.6 * h3(k, 4, 91) * (0.5 + raide);
    const saut = Math.abs(Math.sin(f * 0.12 * vit + k)) * (2 + 8 * raide);
    L.push({ p: [x, surfaceFlot(x, ep) + t * 0.3 + saut, z], s: [t * 1.4, t, t], r: [f * 3 * vit + k * 20, k * 37, f * 5 * vit], c: k % 3 === 0 ? '#a9d6e6' : k % 5 === 0 ? '#d6ecf2' : '#f6fbfc' });
  }
  // au pied : gerbes énormes qui montent dans la brume
  const pied = lisse((front - CHENAL.xPied) / 120) * ep;
  if (pied > 0)
    for (let k = 0; k < 260; k++) {
      const ph = (h3(k, 1, 92) + f * (0.012 + 0.01 * h3(k, 6, 92))) % 1;
      const z = (h3(k, 2, 92) * 2 - 1) * demi;
      const vx = 30 + 120 * h3(k, 3, 92), vy = 50 + 110 * h3(k, 4, 92);
      const tt = ph * 1.8;
      const x = CHENAL.xPied - 20 + vx * tt, y = -158 + (vy * tt - 60 * tt * tt) * pied;
      if (y < -162) continue;
      const s = (2 + 5 * h3(k, 5, 92)) * (1 - ph * 0.5) * (0.5 + 0.5 * pied);
      L.push({ p: [x, y, z], s: [s, s, s], r: [ph * 360, k * 13, ph * 220], c: k % 4 === 0 ? '#cfe8f0' : '#ffffff' });
    }
  remplir(bouillons, L);
  // brume immense : nuées douces au pied et le long de la chute
  const brume = lisse((d - 0.25) / 0.6) * kBrume;
  const mats = getMatsBrume();
  const nuees = mats.map((m, k) => {
    const pied2 = k < 60;
    const ph = (h3(k, 1, 93) + f * 0.0025 * (0.6 + h3(k, 2, 93))) % 1;
    const x = pied2 ? CHENAL.xPied - 60 + 170 * h3(k, 3, 93) + 60 * ph : 120 + 420 * h3(k, 3, 93);
    const z = (h3(k, 4, 93) * 2 - 1) * (pied2 ? 330 : 230);
    const y = pied2 ? -150 + 30 * h3(k, 5, 93) + 170 * ph : surfaceFlot(x, ep) + 20 + 50 * ph;
    const r = (pied2 ? 110 + 160 * h3(k, 6, 93) : 50 + 70 * h3(k, 6, 93)) * (0.7 + 0.6 * ph);
    m.opacity = brume * (pied2 ? 0.24 : 0) * Math.sin(Math.PI * ph);
    return <sprite key={k} material={m} position={[x, y, z]} scale={[r, r * 0.75, 1]} renderOrder={3} />;
  });
  // arc-en-ciel dans la brume, tourné vers la caméra
  const A = getMatArc();
  A.uniforms.uA.value = arc ? 0.3 * lisse((d - 0.55) / 0.35) : 0;
  A.uniforms.uR0.value = 250;
  A.uniforms.uR1.value = 290;
  const cv = versCam ?? REPERES_DETROIT.cameras.s10.pos;
  const centreArc: V3 = [CHENAL.xPied + 160, -175, 0];
  const yaw = Math.atan2(cv[0] - centreArc[0], cv[2] - centreArc[2]);
  // lac qui se forme au pied
  const lac = useMemo(() => geoNappe('ancien', 520, 1400, -460, 460, 12, -150), []);
  const yLac = -156 + 6 * lisse((d - 0.3) / 0.7);
  return (
    <group>
      <mesh geometry={geoFlot()} material={C.mat} receiveShadow />
      <primitive object={bouillons} />
      {pied > 0 ? <mesh geometry={lac} material={M.water} position={[0, yLac, 0]} renderOrder={1} /> : null}
      {nuees}
      {A.uniforms.uA.value > 0.001 ? <mesh geometry={geoArc} material={A} position={centreArc} rotation={[0, yaw, 0]} renderOrder={4} /> : null}
      {rocher ? <RocherMondo /> : null}
      {tour ? <TourEchelle at={TOUR_ECHELLE} /> : null}
    </group>
  );
};

/** Le rocher de Mondo : trois blocs de roche empilés au bord du flot, sommet = REPERES_DETROIT.rocherMondo.sommet. */
export const RocherMondo: React.FC = () => {
  const M = worldMaterials();
  const geo = paveAtlas('roche', 'rocheStrate');
  const [x, y, z] = ROCHER_MONDO.pied;
  const top = ROCHER_MONDO.sommet[1];
  const pieces: [V3, V3][] = [
    [[x, y - 6 + (top - y + 6) * 0.3, z], [26, (top - y + 6) * 0.6, 22]],
    [[x - 2, top - 5, z - 1], [17, 10, 15]],
    [[x + 9, y + 3, z + 7], [12, 12, 12]],
  ];
  return (
    <group>
      {pieces.map(([c, s], k) => (
        <mesh key={k} geometry={geo} material={M.solid} position={c} scale={s} castShadow receiveShadow />
      ))}
    </group>
  );
};

/** Repère d'échelle : une tour de fer de 330 m (33 unités) en blocs, pieds écartés. */
export const TourEchelle: React.FC<{ at: V3 }> = ({ at }) => {
  const fer = '#5b4a3e';
  const etages: [number, number, number][] = [
    [0, 5.5, 2.2],
    [5.5, 4.2, 2],
    [10, 3, 1.6],
    [14.5, 2, 1.2],
    [19, 1.4, 1],
    [24, 1, 0.8],
    [29, 0.6, 0.6],
  ];
  return (
    <group position={at}>
      {etages.map(([y, r, e], k) => (
        <group key={k}>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], q) => (
            <Box key={q} size={[e, 5, e]} at={[sx * r, y + 2.5, sz * r]} color={fer} />
          ))}
          <Box size={[r * 2 + e, 0.6, r * 2 + e]} at={[0, y + 5, 0]} color={fer} />
        </group>
      ))}
      <Joint at={[0, 33, 0]}>
        <Box size={[0.3, 3, 0.3]} color={fer} />
      </Joint>
    </group>
  );
};
