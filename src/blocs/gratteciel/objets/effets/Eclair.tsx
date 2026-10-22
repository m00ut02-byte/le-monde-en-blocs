import React from 'react';
import { deformePoint, EtatDeformation, HAUTEUR_TOUR } from '../../decors/deformation';
import { Bloc, Blocs, clamp01, h1, lisse, V3 } from './commun';

// ÉCLAIR : un zigzag de blocs violet-bleu lumineux qui descend du ciel et frappe le paratonnerre, deux ramifications,
// gerbe d'étincelles au contact, une lumière violette brève (jamais un aplat blanc). `t` 0…1 :
// 0-0,1 il descend ; 0,1-0,45 frappe (deux trous de scintillement) ; 0,45-0,58 s'éteint. `flashEclair(t)` donne la force
// du flash (0…1) pour qu'un chapitre éclaircisse un peu son ciel s'il le souhaite.

export type PropsEclair = {
  /** 0…1 */
  t: number;
  /** pointe du paratonnerre, repère de la tour au repos (défaut [0, hauteur + 24, 0]) */
  cible?: V3;
  etat?: EtatDeformation;
  hauteur?: number;
  /** départ dans le ciel, relatif à la cible (défaut [−90, 520, −20]) */
  depart?: V3;
  /** épaisseur du cœur en m (défaut 3) */
  epaisseur?: number;
  graine?: number;
  /** lumière ponctuelle (défaut vrai) */
  lumiere?: boolean;
};

export const COULEURS_ECLAIR = { coeur: '#c4b8ff', halo: '#7a66f2', etincelles: '#d6c4ff' };

/** Force du flash 0…1 (pic à la frappe, rebond au second coup). */
export function flashEclair(t: number): number {
  const a = lisse(0.09, 0.12, t) * (1 - lisse(0.14, 0.24, t));
  const b = 0.65 * lisse(0.25, 0.27, t) * (1 - lisse(0.29, 0.38, t));
  return Math.max(a, b);
}

function chemin(a: V3, b: V3, n: number, ampl: number, g: number): V3[] {
  const pts: V3[] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    const k = j === 0 || j === n ? 0 : 1;
    pts.push([
      a[0] + (b[0] - a[0]) * u + k * (h1(j, g) - 0.5) * 2 * ampl,
      a[1] + (b[1] - a[1]) * u + k * (h1(j, g + 1) - 0.5) * ampl * 0.3,
      a[2] + (b[2] - a[2]) * u + k * (h1(j, g + 2) - 0.5) * ampl * 0.4,
    ]);
  }
  return pts;
}

function trace(pts: V3[], jusque: number, taille: number, out: Bloc[]) {
  // jusque : 0…1 de la longueur révélée (du haut vers le bas)
  const n = pts.length - 1;
  for (let j = 0; j < n; j++) {
    const a = pts[j], b = pts[j + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const m = Math.max(1, Math.ceil(L / (taille * 0.9)));
    for (let q = 0; q < m; q++) {
      const u = (j + q / m) / n;
      if (u > jusque) return;
      const w = q / m;
      out.push({ p: [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w], s: taille });
    }
  }
}

export function blocsEclair(p: PropsEclair): { coeur: Bloc[]; halo: Bloc[]; etincelles: Bloc[]; cible: V3 } {
  const t = p.t;
  const H = p.hauteur ?? HAUTEUR_TOUR;
  const c0 = p.cible ?? [0, H + 24, 0];
  const cible = p.etat ? deformePoint(c0, p.etat) : c0;
  const coeur: Bloc[] = [], halo: Bloc[] = [], etincelles: Bloc[] = [];
  if (t <= 0 || t >= 0.58) return { coeur, halo, etincelles, cible };
  const g = p.graine ?? 0;
  const d = p.depart ?? [-90, 520, -20];
  const haut: V3 = [cible[0] + d[0], cible[1] + d[1], cible[2] + d[2]];
  const tronc = chemin(haut, cible, 11, 34, g + 10);
  const jusque = lisse(0, 0.1, t);
  const visible = !(t > 0.19 && t < 0.225) && !(t > 0.31 && t < 0.33);
  const e = (p.epaisseur ?? 3) * (1 - lisse(0.45, 0.58, t));
  if (visible) {
    trace(tronc, jusque, e, coeur);
    trace(tronc, jusque, e * 2.8, halo);
    // ramifications
    [3, 6].forEach((j, q) => {
      const a = tronc[j];
      const sg = q === 0 ? 1 : -1;
      const b: V3 = [a[0] + sg * (40 + 30 * h1(q, g + 4)), a[1] - 70 - 40 * h1(q, g + 5), a[2] + 10 * (h1(q, g + 6) - 0.5)];
      const br = chemin(a, b, 4, 12, g + 20 + q * 7);
      const k = clamp01((jusque - j / 11) * 4) * (1 - lisse(0.3, 0.42, t));
      trace(br, k, e * 0.6, coeur);
      trace(br, k, e * 1.7, halo);
    });
  }
  // étincelles au contact
  const te = t - 0.1;
  if (te > 0 && te < 0.3) {
    for (let i = 0; i < 22; i++) {
      const r = (k: number) => h1(i * 5 + k, g + 40);
      const a = r(0) * Math.PI * 2, el = 0.2 + r(1) * 1.1;
      const v = 60 + 90 * r(2);
      const x = te * v;
      const s = (0.5 + 0.9 * r(3)) * (1 - te / 0.3);
      etincelles.push({ p: [cible[0] + Math.cos(a) * Math.cos(el) * x, cible[1] + Math.sin(el) * x - 220 * te * te, cible[2] + Math.sin(a) * Math.cos(el) * x], s, r: [r(4) * 3, r(5) * 3, 0] });
    }
  }
  return { coeur, halo, etincelles, cible };
}

export const Eclair: React.FC<PropsEclair> = (p) => {
  const { coeur, halo, etincelles, cible } = blocsEclair(p);
  const fl = flashEclair(p.t);
  return (
    <>
      <Blocs blocs={halo} couleur={COULEURS_ECLAIR.halo} opacite={0.32} ordre={8} max={1500} />
      <Blocs blocs={coeur} couleur={COULEURS_ECLAIR.coeur} ordre={0} max={1500} />
      <Blocs blocs={etincelles} couleur={COULEURS_ECLAIR.etincelles} ordre={0} max={64} />
      {p.lumiere !== false && fl > 0.01 ? <pointLight position={[cible[0], cible[1] + 20, cible[2] + 30]} color="#8f7cff" intensity={fl * 6} distance={700} decay={1} /> : null}
    </>
  );
};
