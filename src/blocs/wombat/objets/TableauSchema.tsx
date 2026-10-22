import React from 'react';
import * as THREE from 'three';
import { Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { fbm, hash2 } from '../../kit/noise';
import { memoTex, tourne } from '../../parachute/objets/outils';
import { Boite, Boites, construireBoites } from '../../parachute/decors/interieurs/outils';
import { clamp, cubeUnite, lerp, lisse, mat, matPure, memo, versMonde } from './outils';

// LE TABLEAU DU SCHÉMA (S06) : un tableau d'école vert sur chevalet, avec un dessin NAÏF à la craie du wombat de
// profil (il regarde vers la droite) et, à l'arrière, un petit CARRÉ POINTILLÉ qui devient un ROND (prop `rond`).
// Aucun texte n'est dessiné : « SORTIE CARRÉE ? » et le tampon « RATÉ » sont des calques 2D, à poser sur les zones
// exportées (`REPERES_TABLEAU.zoneTexte`, `.zoneTampon`).
// Repère : origine au sol (ou sur la table), au pied du chevalet, au milieu ; le tableau fait face à +Z.

const W = 3.4, H = 2.25, Y0 = 0.9, PENCHE = -6, PX = 40; // 40 pixels de craie par unité
const TW = W * PX, TH = H * PX; // 136 × 90
/** centre et demi-côté du repère pointillé (repère du PLAN du tableau : x depuis le milieu, y depuis le bas de l'ardoise) */
const MARQUE = { x: -0.78, y: 0.76, demi: 0.27 };

const CRAIE = '#f4f1e4', CRAIE_PALE = '#b7c4b4';

const texArdoise = memo(() =>
  memoTex('wtableau', () => {
    const d = new Uint8Array(TW * TH); // 0 = ardoise, 1 = craie, 2 = craie pâle
    const pt = (x: number, y: number, v = 1) => {
      const ix = Math.round(x), iy = Math.round(y);
      if (ix >= 0 && iy >= 0 && ix < TW && iy < TH) d[iy * TW + ix] = v;
    };
    const gros = (x: number, y: number, v = 1) => {
      pt(x, y, v); pt(x + 1, y, v); pt(x, y + 1, v); pt(x + 1, y + 1, v);
    };
    const ligne = (x0: number, y0: number, x1: number, y1: number, v = 1, tirets = 0) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
      for (let k = 0; k <= n; k++) if (!tirets || Math.floor(k / (tirets * 2)) % 2 === 0) gros(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, v);
    };
    // le wombat de profil : un gros corps en coussin, une tête ronde, une oreille, un œil, une truffe, deux pattes
    const C = { x: 72, y: 56, a: 31, b: 17, n: 2.7 }, T = { x: 103, y: 51, r: 13.5 };
    const dansCorps = (x: number, y: number) => Math.pow(Math.abs((x - C.x) / C.a), C.n) + Math.pow(Math.abs((y - C.y) / C.b), C.n) < 1;
    const dansTete = (x: number, y: number) => Math.hypot(x - T.x, y - T.y) < T.r;
    const mx = (MARQUE.x + W / 2) * PX, my = (H - MARQUE.y) * PX;
    for (let k = 0; k < 720; k++) {
      const th = (k / 720) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const x = C.x + C.a * Math.sign(c) * Math.pow(Math.abs(c), 2 / C.n), y = C.y + C.b * Math.sign(s) * Math.pow(Math.abs(s), 2 / C.n);
      // le trait s'interrompt sous la tête et à l'endroit du repère pointillé
      if (!dansTete(x, y) && !(Math.abs(x - mx) < 15 && Math.abs(y - my) < 13)) gros(x, y);
      const hx = T.x + T.r * c, hy = T.y + T.r * s;
      if (!dansCorps(hx, hy)) gros(hx, hy);
    }
    ligne(95, 41, 98, 34); ligne(98, 34, 103, 38); // oreille
    gros(107, 48); gros(108, 48); gros(107, 49); // œil
    for (let x = 114; x <= 117; x++) for (let y = 52; y <= 54; y++) pt(x, y); // truffe
    ligne(107, 58, 110, 60); ligne(110, 60, 113, 58); // sourire
    for (const x of [52, 84]) {
      ligne(x, 72, x, 80); ligne(x, 80, x + 8, 80); ligne(x + 8, 80, x + 8, 73);
    }
    ligne(24, 83, 126, 83, 2, 3); // le sol, en pointillé pâle
    // petite flèche de craie pâle : du repère vers l'extérieur (la « sortie »)
    ligne(mx - 14, my, mx - 24, my, 2); ligne(mx - 24, my, mx - 20, my - 3, 2); ligne(mx - 24, my, mx - 20, my + 3, 2);
    return pixelTexture(TW, TH, (x, y) => {
      const v = d[y * TW + x];
      // craie : un trait un peu mangé, comme tracé à la main
      if (v === 1) return hash2(x, y, 970) > 0.9 ? '#c9d2c2' : CRAIE;
      if (v === 2) return hash2(x, y, 971) > 0.8 ? '#7f9684' : CRAIE_PALE;
      // ardoise verte : grandes traces d'éponge, grain fin
      const trace = fbm(x / 26, y / 11, 972, 3);
      const g = hash2(x, y, 973);
      const k = 0.86 + 0.3 * trace + (g > 0.93 ? 0.08 : 0);
      const c = (n: number) => Math.round(clamp((n * k) / 255) * 255).toString(16).padStart(2, '0');
      return `#${c(0x2b)}${c(0x4d)}${c(0x3d)}`;
    });
  }),
);

// cadre, gouttière à craies, chevalet : pavés de bois fusionnés
const lotCadre = memo(() => {
  const B: Boite[] = [];
  const c = '#9a6f3e', f = '#7d5a36';
  B.push({ at: [0, H / 2, -0.06], size: [W + 0.1, H + 0.1, 0.1], c: '#5d4026', fil: 0 }); // dos
  for (const sx of [-1, 1]) B.push({ at: [sx * (W / 2 + 0.07), H / 2, 0], size: [0.14, H + 0.28, 0.2], c, fil: 1 });
  for (const y of [-0.07, H + 0.07]) B.push({ at: [0, y, 0], size: [W + 0.28, 0.14, 0.2], c, fil: 0 });
  // gouttière : deux craies, une éponge
  B.push({ at: [0, -0.16, 0.17], size: [W * 0.78, 0.07, 0.3], c: f, fil: 0 });
  B.push({ at: [0, -0.1, 0.31], size: [W * 0.78, 0.1, 0.04], c: f, fil: 0 });
  B.push({ at: [-0.75, -0.09, 0.16], size: [0.34, 0.07, 0.07], c: '#f4f1e4', grain: 'uni', rot: [0, 12, 0] });
  B.push({ at: [-0.3, -0.09, 0.2], size: [0.22, 0.07, 0.07], c: '#f0b8c4', grain: 'uni', rot: [0, -20, 0] });
  B.push({ at: [0.7, -0.05, 0.16], size: [0.42, 0.15, 0.22], c: '#e3c56a', grain: 'uni' });
  B.push({ at: [0.7, 0.045, 0.16], size: [0.42, 0.05, 0.22], c: '#6a7f9a', grain: 'uni' });
  return construireBoites(B);
});
const lotChevalet = memo(() => {
  const B: Boite[] = [];
  const c = '#7d5a36';
  for (const sx of [-1, 1]) {
    B.push({ at: [sx * 1.25, (Y0 + H * 0.9) / 2, -0.2], size: [0.16, Y0 + H * 0.9, 0.16], c, fil: 1, rot: [PENCHE, 0, sx * -3], pivot: [sx * 1.25, 0, -0.1], pied: 0.6 });
  }
  B.push({ at: [0, (Y0 + H * 0.8) / 2, -0.75], size: [0.14, Y0 + H * 0.85, 0.14], c: '#6b4a2a', fil: 1, rot: [-22, 0, 0], pivot: [0, Y0 + H * 0.8, -0.25], pied: 0.6 });
  B.push({ at: [0, Y0 - 0.3, -0.16], size: [2.9, 0.12, 0.14], c, fil: 0 });
  return construireBoites(B);
});

export type FormeMarque = { x: number; y: number; angle: number }[];
/** Les 16 tirets du repère : positions (plan du tableau, autour du centre) et angle de chaque tiret, du carré (0) au rond (1). */
function tirets(rond: number): FormeMarque {
  const r = lisse(rond);
  // superellipse : exposant 14 (carré aux coins à peine adoucis) → 2 (rond)
  const n = lerp(14, 2, Math.pow(r, 0.6));
  const a = MARQUE.demi * lerp(1, 1.1, r);
  const N = 256;
  const pts: [number, number][] = [];
  for (let k = 0; k <= N; k++) {
    const th = (k / N) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    const rho = a / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), 1 / n);
    pts.push([rho * c, rho * s]);
  }
  const cum = [0];
  for (let k = 1; k <= N; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const out: FormeMarque = [];
  let j = 1;
  for (let i = 0; i < 16; i++) {
    const cible = ((i + 0.5) / 16) * cum[N];
    while (j < N && cum[j] < cible) j++;
    const t = (cible - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]);
    const p0 = pts[Math.max(0, j - 2)], p1 = pts[Math.min(N, j + 1)];
    out.push({ x: lerp(pts[j - 1][0], pts[j][0], t), y: lerp(pts[j - 1][1], pts[j][1], t), angle: (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI });
  }
  return out;
}

export type PropsTableauSchema = {
  /** pied du chevalet (milieu), au sol ou sur la table */
  position?: V3;
  lacet?: number;
  /** 0 = le repère est un CARRÉ pointillé … 1 = c'est un ROND (défaut 0) */
  rond?: number;
  /** tracé du repère : 0 = pas encore dessiné … 1 = les 16 tirets sont là (défaut 1) */
  trace?: number;
  /** image courante : le repère palpite doucement pour attirer l'œil (0 = immobile) */
  f?: number;
  /** le dessin du wombat (défaut true ; false = ardoise vide, pour le dessiner autrement) */
  dessin?: boolean;
  /** le chevalet (défaut true ; false = le tableau seul, à accrocher) */
  chevalet?: boolean;
  echelle?: number;
};

const texVide = memo(() =>
  memoTex('wtableau-vide', () =>
    pixelTexture(TW, TH, (x, y) => {
      const k = 0.86 + 0.3 * fbm(x / 26, y / 11, 972, 3) + (hash2(x, y, 973) > 0.93 ? 0.08 : 0);
      const c = (n: number) => Math.round(clamp((n * k) / 255) * 255).toString(16).padStart(2, '0');
      return `#${c(0x2b)}${c(0x4d)}${c(0x3d)}`;
    }),
  ),
);

export const TableauSchema: React.FC<PropsTableauSchema> = ({ position = [0, 0, 0], lacet = 0, rond = 0, trace = 1, f = 0, dessin = true, chevalet = true, echelle = 1 }) => {
  const ardoise = mat('#ffffff', { map: dessin ? texArdoise() : texVide(), rugosite: 0.95, env: 0.1, lueur: 0.16, couleurLueur: '#ffffff' });
  const craie = matPure('#fffdf2', 1.25);
  const forme = tirets(rond);
  const nb = Math.round(clamp(trace) * 16);
  const r = clamp(rond);
  // pendant la transformation le repère gonfle un peu, puis il palpite
  const gonfle = 1 + 0.14 * Math.sin(Math.PI * r) + (f ? 0.03 * Math.sin(f * 0.22) : 0);
  const long = (2 * Math.PI * MARQUE.demi * 1.12) / 16 * 0.56;
  return (
    <Joint at={position} rot={[0, lacet, 0]} scale={echelle}>
      {chevalet ? <Boites lot={lotChevalet()} /> : null}
      <Joint at={[0, Y0, 0]} rot={[PENCHE, 0, 0]}>
        <Boites lot={lotCadre()} />
        <mesh position={[0, H / 2, 0.012]} material={ardoise} receiveShadow>
          <planeGeometry args={[W, H]} />
        </mesh>
        <group position={[MARQUE.x, MARQUE.y, 0.03]} scale={[gonfle, gonfle, 1]}>
          {forme.slice(0, nb).map((t, i) => (
            <mesh key={i} geometry={cubeUnite()} material={craie} position={[t.x, t.y, 0]} rotation={[0, 0, (t.angle * Math.PI) / 180]} scale={[long, 0.05, 0.012]} />
          ))}
        </group>
      </Joint>
    </Joint>
  );
};

/** Point du PLAN de l'ardoise (x depuis le milieu, y depuis le bas de l'ardoise, z = décollement) → repère local du tableau. */
const surArdoise = (x: number, y: number, z = 0.03): V3 => {
  const p = tourne([x, y, z], [PENCHE, 0, 0]);
  return [p[0], p[1] + Y0, p[2]];
};

/** Repères du tableau (repère local, échelle 1). Les zones sont dans le plan de l'ardoise, inclinée de 6° vers l'arrière. */
export const REPERES_TABLEAU = {
  largeur: W,
  hauteur: H,
  /** hauteur totale (haut du cadre) */
  hauteurTotale: Y0 + H + 0.14,
  /** inclinaison de l'ardoise en degrés (autour de X) */
  penche: PENCHE,
  /** centre de l'ardoise */
  centre: surArdoise(0, H / 2),
  /** bande LIBRE en haut pour « SORTIE CARRÉE ? » : centre et taille [largeur, hauteur] */
  zoneTexte: { centre: surArdoise(0, H - 0.33), taille: [3.0, 0.5] as [number, number] },
  /** zone du tampon « RATÉ » (sur le dessin, le repère reste visible à gauche) : centre et taille */
  zoneTampon: { centre: surArdoise(0.5, 0.98), taille: [2.1, 1.0] as [number, number] },
  /** centre du repère pointillé (carré puis rond) et son demi-côté */
  marque: { centre: surArdoise(MARQUE.x, MARQUE.y), demi: MARQUE.demi },
  /** œil du wombat dessiné (pour un regard, une goutte de gêne) */
  oeil: surArdoise((107.5 - TW / 2) / PX, H - 48.5 / PX),
  /** point quelconque de l'ardoise : x depuis le milieu (−1,7 … 1,7), y depuis le bas (0 … 2,25) */
  surArdoise,
};
/** Point du repère du tableau → monde. */
export const pointTableau = (local: V3, position: V3 = [0, 0, 0], lacet = 0, echelle = 1): V3 => versMonde(local, position, lacet, echelle);
