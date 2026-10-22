import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { grilleDetail } from '../../../marque/d/glyphes';
import { memoTex } from '../../../parachute/objets/outils';
import { mat, matPure, cubeUnite } from '../../../wombat/objets/outils';

// Outils communs aux décors « foire » de la vidéo 7 (foire, légiste, cimetière) et aux accessoires :
// lettrage pixel en texture (avec « É » et « Ô »), guirlandes d'ampoules, plaques de texte.

export { boites, matiereBoites } from '../../../tunnel/decors/commun';
export type { Boite } from '../../../tunnel/decors/commun';

/**
 * Grille d'un texte (police gras 7 px de la marque) ; « Ô » ajouté ici (accent circonflexe sur le O).
 * Plusieurs lignes séparées par `|`, centrées. « c » = petit c minuscule (McCURDY). Renvoie 1 (encre) ou 0.
 */
export function grilleTexte(texte: string, interligne = 2): number[][] {
  const lignes = texte.split('|').map((l) => {
    const sans = l.replace(/Ô/g, 'O');
    const { g, lettre } = grilleDetail(sans, 1);
    let rows: number[][] = g.map((r) => r.map((v) => (v ? 1 : 0)));
    const chars = [...l];
    const iO = chars.map((c, i) => (c === 'Ô' ? i : -1)).filter((i) => i >= 0);
    if (iO.length) {
      if (rows.length === 7) rows = [...Array.from({ length: 3 }, () => rows[0].map(() => 0)), ...rows];
      for (const i of iO) {
        const cols = lettre.map((v, c) => (v === i ? c : -1)).filter((c) => c >= 0);
        const c0 = cols[0];
        rows[0][c0 + 2] = rows[0][c0 + 3] = 1;
        rows[1][c0 + 1] = rows[1][c0 + 4] = 1;
      }
    }
    // « c » minuscule (McCURDY) : petite lettre de 4 rangs, posée sur la ligne de base
    const off = rows.length - 7;
    chars.forEach((c, i) => {
      if (c !== 'c') return;
      const c0 = lettre.indexOf(i);
      const motif = ['......', '......', '......', '.####.', '##....', '##....', '.####.'];
      for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) rows[off + y][c0 + x] = motif[y][x] === '#' ? 1 : 0;
    });
    return rows;
  });
  const w = Math.max(...lignes.map((r) => r[0]?.length ?? 0));
  const out: number[][] = [];
  lignes.forEach((r, k) => {
    if (k > 0) for (let i = 0; i < interligne; i++) out.push(new Array(w).fill(0));
    const dx = Math.floor((w - r[0].length) / 2);
    for (const row of r) {
      const ligne = new Array(w).fill(0);
      row.forEach((v, x) => (ligne[x + dx] = v));
      out.push(ligne);
    }
  });
  return out;
}

export type OptionsTexte = {
  /** couleur du fond ; null = transparent (lettres seules) */
  fond: string | null;
  encre: string;
  /** contour d'un pixel autour des lettres */
  contour?: string;
  /** marge en pixels autour du texte */
  marge?: number;
  /** liseré du cadre */
  cadre?: string;
  /** grain du fond (0 = uni) */
  grain?: number;
};

/** Texture pixel d'un texte, avec son rapport largeur / hauteur. y = 0 en haut. */
export function texTexte(texte: string, o: OptionsTexte): { t: THREE.Texture; ratio: number } {
  const g = grilleTexte(texte);
  const m = o.marge ?? 3;
  const w = g[0].length + 2 * m, h = g.length + 2 * m;
  const cle = `mcfoire:${texte}:${o.fond}:${o.encre}:${o.contour}:${m}:${o.cadre}:${o.grain}`;
  const t = memoTex(cle, () =>
    pixelTexture(w, h, (x, y) => {
      const gx = x - m, gy = y - m;
      const plein = (a: number, b: number) => (g[b]?.[a] ?? 0) === 1;
      if (plein(gx, gy)) return o.encre;
      if (o.contour) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (plein(gx + dx, gy + dy)) return o.contour;
      }
      if (o.cadre && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) return o.cadre;
      if (o.fond === null) return null;
      if (!o.grain) return o.fond;
      const k = 1 + (hash2(x >> 1, y >> 1, 717) - 0.5) * o.grain;
      return ton(o.fond, k);
    }),
  );
  return { t, ratio: w / h };
}

/** Éclaircit (k > 1) ou fonce (k < 1) une couleur '#rrggbb'. */
export function ton(c: string, k: number): string {
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0');
}

const matsTexte = new Map<string, THREE.MeshStandardMaterial>();
/** Matière d'une texture de texte : découpe nette (alphaTest), lueur optionnelle (néon). */
export function matTexte(t: THREE.Texture, lueur = 0, rugosite = 0.85): THREE.MeshStandardMaterial {
  const cle = `${t.uuid}/${lueur}/${rugosite}`;
  let m = matsTexte.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: rugosite, metalness: 0, envMapIntensity: 0.3 });
    if (lueur > 0) {
      m.emissive = new THREE.Color('#ffffff');
      m.emissiveMap = t;
      m.emissiveIntensity = lueur;
    }
    matsTexte.set(cle, m);
  }
  return m;
}

const plan = new THREE.PlaneGeometry(1, 1);
/**
 * Plaque de texte : un plan face à +Z (centre `at`, hauteur `h`, largeur selon le texte) posé 2 cm devant
 * un panneau de fond optionnel (épaisseur 0,06).
 */
export const PlaqueTexte: React.FC<{
  texte: string;
  at: V3;
  h: number;
  rot?: V3;
  o: OptionsTexte;
  lueur?: number;
  panneau?: string;
  /** marge du panneau autour du texte, en unités */
  bordPanneau?: number;
}> = ({ texte, at, h, rot = [0, 0, 0], o, lueur = 0, panneau, bordPanneau = 0.08 }) => {
  const { t, ratio } = texTexte(texte, o);
  const w = h * ratio;
  return (
    <group position={at} rotation={[rot[0], rot[1], rot[2]]}>
      {panneau ? (
        <mesh geometry={cubeUnite()} material={mat(panneau, { rugosite: 0.8 })} position={[0, 0, -0.04]} scale={[w + 2 * bordPanneau, h + 2 * bordPanneau, 0.06]} castShadow receiveShadow />
      ) : null}
      <mesh geometry={plan} material={matTexte(t, lueur)} scale={[w, h, 1]} position={[0, 0, 0.002]} receiveShadow />
    </group>
  );
};

/** Couleurs d'ampoules de foire (blanc chaud dominant, quelques rouges, jaunes, verts). */
export const AMPOULES = ['#fff1c8', '#ffd76a', '#fff1c8', '#ff7a4a', '#fff1c8', '#ffe28a', '#9dff9a'];

/**
 * Guirlande d'ampoules pendue entre a et b (flèche `mou`), `n` ampoules ; scintillement léger avec `f`.
 * `chenille` > 0 : un allumage qui court (vitesse en ampoules par image).
 */
export const Guirlande: React.FC<{ a: V3; b: V3; mou?: number; n?: number; f?: number; couleurs?: string[]; taille?: number; graine?: number; chenille?: number; force?: number }> = ({
  a, b, mou = 0.5, n = 14, f = 0, couleurs = AMPOULES, taille = 0.075, graine = 0, chenille = 0, force = 2.6,
}) => {
  const pts: V3[] = [];
  const N = 10;
  const p = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - mou * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i <= N; i++) pts.push(p(i / N));
  const fil = mat('#2a2420', { rugosite: 0.9 });
  return (
    <group>
      {pts.slice(1).map((q, i) => {
        const o = pts[i];
        const d = new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]);
        const l = d.length();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        return <mesh key={i} geometry={cubeUnite()} material={fil} position={[(o[0] + q[0]) / 2, (o[1] + q[1]) / 2, (o[2] + q[2]) / 2]} quaternion={quat} scale={[0.018, l, 0.018]} />;
      })}
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n;
        const q = p(t);
        const c = couleurs[Math.floor(hash2(i, graine, 41) * couleurs.length)];
        const sc = 0.88 + 0.12 * Math.sin(f * 0.21 + i * 1.7 + graine);
        const ch = chenille > 0 ? (Math.floor(f * chenille + i) % 3 === 0 ? 1.25 : 0.55) : 1;
        return (
          <group key={'a' + i} position={[q[0], q[1] - taille * 0.9, q[2]]}>
            <mesh geometry={cubeUnite()} material={mat('#3a3530', { rugosite: 0.7, metal: 0.4 })} position={[0, taille * 0.75, 0]} scale={taille * 0.45} />
            <mesh geometry={cubeUnite()} material={matPure(c, force * sc * ch)} scale={taille} />
          </group>
        );
      })}
    </group>
  );
};

/** Ampoule nue (douille + globe lumineux) suspendue à un fil depuis `haut`. */
export const AmpouleNue: React.FC<{ at: V3; fil?: number; couleur?: string; force?: number; taille?: number }> = ({ at, fil = 0.6, couleur = '#ffe6a8', force = 3, taille = 0.12 }) => (
  <group position={at}>
    <mesh geometry={cubeUnite()} material={mat('#2a2420')} position={[0, fil / 2 + taille * 0.6, 0]} scale={[0.02, fil, 0.02]} />
    <mesh geometry={cubeUnite()} material={mat('#4a4038', { metal: 0.5, rugosite: 0.5 })} position={[0, taille * 0.7, 0]} scale={[taille * 0.55, taille * 0.4, taille * 0.55]} />
    <mesh geometry={cubeUnite()} material={matPure(couleur, force)} scale={taille} />
  </group>
);

/** Petite valeur pseudo-aléatoire stable. */
export const h = (a: number, b: number, s: number) => hash2(a, b, s);
