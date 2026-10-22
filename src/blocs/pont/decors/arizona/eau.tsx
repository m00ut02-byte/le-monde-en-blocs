import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { worldMaterials } from '../../../kit/World';
import { tileUV } from '../../../kit/textures';
import { Box, Joint } from '../../../kit/rig';
import { champ, Matiere, matiereArizona, matiereVague, pave, Tampon } from './mailleur';
import { CANAL } from './terrain';

// L'EAU DU CANAL, pilotée par un seul nombre `eau` de 0 à 1 :
//  - de 0 à PASSAGE (0,6) : la VAGUE. Un front d'écume en blocs (crête plus haute que les berges) file du nord
//    (la vanne, z = −100) vers le sud le long du canal ; derrière lui l'eau est basse (y = −1,8). Le front passe sous
//    le pont à eau = SOUS_LE_PONT (≈ 0,28) : gerbes de blocs contre les piles.
//  - de PASSAGE à 1 : le niveau monte de −1,8 à −0,5 et l'eau se calme.
// Rien n'est remaillé : la nappe est un plan étiré, le front un maillage (4 variantes qui alternent) qu'on déplace.

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** part de `eau` consacrée au passage de la vague */
export const PASSAGE = 0.6;
const COURSE = CANAL.zS - CANAL.zN + 14;
/** z du front de la vague pour `eau` (du nord, −100, vers le sud) */
export const zFront = (eau: number) => CANAL.zN + COURSE * clamp(eau / PASSAGE, 0, 1);
/** valeur de `eau` quand le front atteint le plan z */
export const eauAuFront = (z: number) => (clamp((z - CANAL.zN) / COURSE, 0, 1)) * PASSAGE;
/** y de la surface de l'eau derrière le front */
export const niveauEau = (eau: number) => lerp(CANAL.yVague, CANAL.yPlein, clamp((eau - PASSAGE) / (1 - PASSAGE), 0, 1));
/** y de la surface au plan z, ou null si l'eau n'y est pas encore */
export const surfaceEau = (eau: number, z: number): number | null => (eau > 0 && z < zFront(eau) - 3 ? niveauEau(eau) : null);

const LP = 26;
const M_PIED: Matiere = { haut: ['ecume'], cote: ['ecume'] };
const M_CRETE: Matiere = { haut: ['ecume'], cote: ['eauBloc'], coteHaut: ['eauEcume'] };
const M_MI: Matiere = { haut: ['eauBloc', 'ecume', 'eauBloc'], cote: ['eauBloc'], coteHaut: ['eauBloc', 'eauEcume'] };
const M_EAU: Matiere = { haut: ['eauBloc'], cote: ['eauBloc'] };

/** hauteur au-dessus du fond et matière de la colonne i au rang r derrière le bord d'attaque */
function profil(i: number, r: number, g: number): [number, Matiere] | null {
  const dent = Math.floor(hash2(i, g, 861) * 3);
  const rr = r - dent;
  if (rr < 0) return null;
  const hh = hash2(i * 3 + g, r * 7, 862);
  const q = (n: number) => Math.floor(hh * n) * 0.25;
  if (rr === 0) return [0.5 + q(3), M_PIED];
  if (rr === 1) return [1.5 + q(3), M_CRETE];
  if (rr <= 3) return [2.5 + q(4) + (hash2(i >> 1, g + rr, 865) > 0.72 ? 0.75 : 0), M_CRETE];
  if (rr <= 5) return [2.5 - (rr - 4) * 0.25 + q(3), M_MI];
  if (rr <= 9) return [2.0 - (rr - 6) * 0.2 + q(2), hh > 0.55 ? M_MI : M_EAU];
  if (rr <= 17) return [Math.round((1.25 - (rr - 10) * 0.09 + (hh - 0.5) * 0.3) * 4) / 4, hh > 0.88 ? M_MI : M_EAU];
  return [Math.max(0.25, Math.round((0.5 - (rr - 18) * 0.05) * 4) / 4), M_EAU];
}

type Vague = { fronts: THREE.BufferGeometry[]; trainee: THREE.BufferGeometry };
let vague: Vague | null = null;
function getVague(): Vague {
  if (vague) return vague;
  const fronts = [0, 1, 2, 3].map((g) => {
    const cache = new Map<number, [number, Matiere] | null>();
    const P = (i: number, j: number) => {
      const k = i + 2 + (j + 2) * 100;
      if (!cache.has(k)) cache.set(k, i < 0 || i >= 30 || j < 0 || j >= LP ? null : profil(i, LP - 1 - j, g * 37));
      return cache.get(k) ?? null;
    };
    return champ(new Tampon(), {
      x0: -CANAL.demi, z0: -LP, nx: 30, nz: LP, c: 1, base: CANAL.yFond, graine: g * 5,
      h: (i, j) => {
        const p = P(i, j);
        return p ? CANAL.yFond + p[0] : null;
      },
      mat: (i, j) => P(i, j)![1],
      teinte: (x, y, z, face) => {
        const haut = y - CANAL.yFond;
        // corps bleu franc, plus clair vers la crête ; pied des murs plus sombre
        const l = face === 1 ? 0.78 + 0.1 * haut : 0.92 + 0.06 * hash2(Math.floor(x), Math.floor(z) + g, 863);
        return [l * 0.96, l, l * 1.04];
      },
    }).geometrie();
  });
  // traînée d'écume derrière le front : plaques blanches minces posées sur la nappe
  const t = new Tampon();
  for (let k = 0; k < 70; k++) {
    const x = -13.6 + hash2(k, 1, 864) * 27.2, z = -LP + 6 - hash2(k, 2, 864) * 62;
    const loin = clamp((-z - LP) / 60, 0, 1);
    const w = (0.9 - 0.55 * loin) * (0.5 + hash2(k, 3, 864)), l = w * (1.2 + 1.8 * hash2(k, 4, 864));
    pave(t, [x - w / 2, 0, z - l / 2], [x + w / 2, 0.07, z + l / 2], 'ecume', { graine: k });
  }
  vague = { fronts, trainee: t.geometrie() };
  return vague;
}

/** Nappe d'eau : un plan de 30 de large (matière « eau » du kit : profondeur et distance à la berge par sommet). */
function geoNappe(): THREE.BufferGeometry {
  const xs = [-CANAL.demi, -CANAL.demi + 2, 0, CANAL.demi - 2, CANAL.demi];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  const um = (r[0] + r[2]) / 2, vm = (r[1] + r[3]) / 2;
  for (const z of [0, 1])
    for (const x of xs) {
      pos.push(x, 0, z);
      nor.push(0, 1, 0);
      uv.push(um, vm);
      col.push(1, 1, 1);
      eau.push(2, CANAL.demi - Math.abs(x));
    }
  for (let i = 0; i < xs.length - 1; i++) idx.push(i, i + 5, i + 6, i, i + 6, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.5), 400);
  return g;
}

export const EauCanal: React.FC<{
  eau: number;
  f: number;
  /** x des piles du pont dans le canal (gerbes et moustaches d'écume) */
  piles: number[];
}> = ({ eau, f, piles }) => {
  const nappe = useMemo(geoNappe, []);
  if (eau <= 0) return null;
  const V = getVague();
  const mats = worldMaterials();
  const zF = zFront(eau);
  const y = niveauEau(eau);
  const monte = clamp((eau - PASSAGE) / (1 - PASSAGE), 0, 1);
  // profondeur vue par la matière « eau » (couleur) : mise à jour dans le petit tampon de la nappe
  const a = nappe.getAttribute('eau') as THREE.BufferAttribute;
  const prof = y - CANAL.yFond;
  if (Math.abs(a.getX(0) - prof) > 1e-4) {
    for (let k = 0; k < a.count; k++) a.setX(k, prof);
    a.needsUpdate = true;
  }
  const zFin = Math.min(zF - 3, CANAL.zS);
  // le front s'efface en arrivant au bout sud du canal
  const amp = clamp((CANAL.zS - 2 - zF) / 9, 0, 1);
  const actif = eau < PASSAGE && amp > 0;
  const variante = Math.floor(f / 2) % 4;
  const yFront = -(1 - amp) * 3.6 + 0.07 * Math.sin(f * 0.9);
  const mv = matiereVague(), ma = matiereArizona();
  const h = (n: number, k: number) => hash2(n * 13 + k, n * 7 - k * 3, 871);
  return (
    <group>
      {zFin > CANAL.zN ? <mesh geometry={nappe} material={mats.water} position={[0, y, CANAL.zN]} scale={[1, 1, zFin - CANAL.zN]} receiveShadow renderOrder={1} /> : null}
      {actif ? (
        <>
          <mesh geometry={V.fronts[variante]} material={mv} position={[0, yFront, zF]} castShadow receiveShadow />
          <mesh geometry={V.trainee} material={ma} position={[0, y + 0.02, zF]} />
          {/* blocs d'écume qui sautent au-dessus de la crête */}
          {Array.from({ length: 20 }, (_, n) => {
            const p = (f / (11 + 5 * h(n, 1)) + h(n, 2)) % 1;
            const s = 0.34 + 0.4 * h(n, 3);
            return (
              <Joint key={n} at={[-14 + n * 1.47 + Math.sin(n * 7.1) * 0.6, yFront + 0.3 + 4 * p * (1 - p) * (1.5 + 1.6 * h(n, 4)), zF - 3.2 + p * 4.2]} rot={[p * 300, n * 40, p * 200]}>
                <Box size={[s, s, s]} color={n % 3 === 0 ? '#bfe2fa' : '#ffffff'} />
              </Joint>
            );
          })}
        </>
      ) : null}
      {/* contre les piles : gerbes au passage du front, puis moustaches d'écume tant que l'eau court */}
      {piles.map((xp, i) => {
        const s = zF - -3.8;
        if (s <= 0 || monte >= 1) return null;
        const tau = s / 22;
        const k = 1 - monte;
        return (
          <group key={i}>
            {tau < 1.4
              ? Array.from({ length: 7 }, (_, n) => {
                  const vx = (h(i * 9 + n, 5) - 0.5) * 6, vy = 7.5 + 4.5 * h(i * 9 + n, 6), vz = 0.5 + 3.5 * h(i * 9 + n, 7);
                  const yy = -1.5 + vy * tau - 9 * tau * tau;
                  if (yy < y - 0.2) return null;
                  const sz = 0.3 + 0.3 * h(i * 9 + n, 8);
                  return (
                    <Joint key={n} at={[xp + vx * tau, yy, -3.9 + vz * tau]} rot={[tau * 400, n * 50, tau * 260]}>
                      <Box size={[sz, sz, sz]} color={n % 3 === 1 ? '#bfe2fa' : '#ffffff'} />
                    </Joint>
                  );
                })
              : null}
            <Box size={[2.3 * k, 0.32, 0.7]} at={[xp, y + 0.1 + 0.05 * Math.sin(f * 0.6 + i), -3.85]} color="#ffffff" />
            <Box size={[0.4, 0.16, 3.2 * k]} at={[xp - 1.25, y + 0.06, -1.6]} color="#eaf6ff" />
            <Box size={[0.4, 0.16, 3.2 * k]} at={[xp + 1.25, y + 0.06, -1.6]} color="#eaf6ff" />
          </group>
        );
      })}
    </group>
  );
};
