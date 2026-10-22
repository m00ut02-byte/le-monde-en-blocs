import React from 'react';
import { EtatFusee, FUSEE, pointFusee, transformFusee } from '../../decors/fusee';
import { SuitFusee } from '../../decors/SuitFusee';
import { Bloc, Blocs, Etape, COULEURS_FLAMME, clamp01, h1, jet, lisse, V3 } from './outils';

// FLAMME des 3 tuyères (FUSEE.tuyeres), en blocs jaune-orange au cœur crème.
// mode 'libre'      : jets vers le bas DANS le repère de la fusée (SuitFusee) : ils suivent tremblement, bascule, décollage.
// mode 'dalle'      : fusée posée sur la dalle pleine : la flamme éclate en couronne au ras du sol (S02).
// mode 'deflecteur' : plonge dans le trou de la table, glisse sur la rampe (4 ; −2,5) → (−10 ; −13,5), file au fond
//                     de la tranchée et ressort en x = −55 par le fossé (S03, S12).
// `toussote` 0…1 : la tuyère 2 (FUSEE.tuyeres[1]) crachote par à-coups, flammes inégales, bouffées sombres (S08).

export type ModeFlamme = 'libre' | 'dalle' | 'deflecteur';
export type PropsFlamme = {
  f: number;
  etat: EtatFusee;
  /** 0…1 : longueur et densité du jet */
  force?: number;
  mode?: ModeFlamme;
  toussote?: number;
  /** lumière ponctuelle orangée (défaut vrai) */
  lumiere?: boolean;
};

/** Facteur 0…1 de la tuyère qui toussote à l'image f (à-coups de 3 images). */
export function crachote(f: number, toussote: number): number {
  if (toussote <= 0) return 1;
  const v = h1(Math.floor(f / 3), 77);
  const k = v < 0.4 ? 0.06 : v < 0.65 ? 0.45 : 1;
  return 1 - clamp01(toussote) * (1 - k);
}

/** Hauteur du dessus du déflecteur à l'abscisse x (rampe (4 ; −2,5) → (−10 ; −13,5)). */
export const yDeflecteur = (x: number) => -2.5 - ((4 - x) * 11) / 14;

export const Flamme: React.FC<PropsFlamme> = ({ f, etat, force = 1, mode = 'libre', toussote = 0, lumiere = true }) => {
  const F = clamp01(force);
  if (F <= 0.001) return null;
  const coeur: Bloc[] = [];
  const halo: Bloc[] = [];
  const fumee: Bloc[] = [];
  const kT = crachote(f, toussote);
  const kTuyere = (i: number) => (i === 1 ? kT : 1);

  if (mode === 'libre') {
    FUSEE.tuyeres.forEach((t, i) => {
      const k = kTuyere(i);
      const L = (6 + 34 * F) * (0.3 + 0.7 * k);
      const ch: Etape[] = [
        { p: [t[0], -0.3, t[2]], e: [0.25, 0.1, 0.25], s: 0.9 },
        { p: [t[0] * 1.3, -L * 0.35, t[2] * 1.3], e: [0.7, 1.5, 0.7], s: 1.5 },
        { p: [t[0] * 1.8, -L, t[2] * 1.8], e: [1.8, 2, 1.8], s: 2.2 },
      ];
      jet(ch, f, Math.round((60 + 90 * F) * (0.3 + 0.7 * k)), 2.2, 1, 11 + i * 13, coeur);
      jet(ch, f, Math.round(30 * F * k), 2.2, 1, 51 + i * 13, halo);
      if (i === 1 && toussote > 0.01 && k < 0.5)
        for (let q = 0; q < 6; q++) {
          const a = ((f % 9) / 9 + q * 0.16) % 1;
          fumee.push({ p: [t[0] + (h1(q, 5) - 0.5) * 2, -1 - a * 7, t[2] + (h1(q, 6) - 0.5) * 2], s: 0.6 + a * 1.6, r: [q, q * 2, 0], c: '#5c5650' });
        }
    });
    return (
      <>
        <SuitFusee etat={etat}>
          <Blocs blocs={coeur} max={700} />
          <Blocs blocs={halo} couleur="#ff9a3a" opacite={0.32} ordre={9} max={200} />
          <Blocs blocs={fumee} opacite={0.75} ordre={10} max={16} />
        </SuitFusee>
        {lumiere ? <Lueur etat={etat} F={F * (0.6 + 0.4 * kT)} f={f} y={-6} /> : null}
      </>
    );
  }

  const bases = FUSEE.tuyeres.map((t) => pointFusee(t, etat));
  if (mode === 'dalle') {
    // jets courts jusqu'à la dalle
    bases.forEach((b, i) => {
      jet([{ p: b, e: [0.3, 0.1, 0.3], s: 1 }, { p: [b[0], 0.6, b[2]], e: [1, 0.3, 1], s: 1.6 }], f, 20, 1, 1, 31 + i * 5, coeur);
    });
    // couronne : blocs qui fusent en rayons au ras de la dalle et se relèvent au bout
    const c = transformFusee(etat).position;
    const R = 6 + 20 * F;
    const n = Math.round(420 * F);
    for (let i = 0; i < n; i++) {
      const u = ((f * 1.6) / R + h1(i, 3)) % 1;
      const th = h1(i, 4) * Math.PI * 2 + 0.15 * Math.sin(f * 0.07 + i);
      const r = 3.2 + u * R;
      const y = 0.5 + 1.4 * h1(i, 5) * (0.4 + u) + 7 * u * u * u * h1(i, 6);
      const s = (0.9 + 2.2 * u) * (0.7 + 0.6 * h1(i, 7)) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      const ci = Math.max(0, Math.min(4, Math.floor(u * 5 + (h1(i, 8) - 0.5) * 0.6)));
      const bl: Bloc = { p: [c[0] + r * Math.cos(th), y, c[2] + r * Math.sin(th)], s, r: [0, th, 0.3 * u], c: COULEURS_FLAMME[ci] };
      (h1(i, 9) < 0.8 ? coeur : halo).push(bl);
    }
  } else {
    // déflecteur, en 4 temps révélés par `force` :
    // 1) chaque tuyère PLONGE dans le trou jusqu'à la rampe ; 2) GERBE à l'impact sur la rampe (éclate en éventail) ;
    // 3) TORRENT turbulent qui glisse sur la rampe puis file au fond de la tranchée ; 4) PANACHE qui jaillit en x = −55.
    const chaleur = (c: number) => COULEURS_FLAMME[Math.max(0, Math.min(4, Math.round((1 - clamp01(c)) * 4)))];
    const tic = Math.floor(f / 2);
    bases.forEach((b, i) => {
      const k = kTuyere(i);
      const ch: Etape[] = [
        { p: [b[0], b[1] - 0.2, b[2]], e: [0.3, 0.1, 0.3], s: 1.1 },
        { p: [b[0], yDeflecteur(b[0]) + 0.8, b[2]], e: [1, 0.4, 1], s: 1.7 },
      ];
      jet(ch, f, Math.round(70 * F * k), 1.6, 1, 21 + i * 17, coeur);
      jet(ch, f, Math.round(16 * F * k), 1.6, 1, 61 + i * 17, halo);
    });
    // 2) gerbe : éventail qui rebondit sur la rampe (vers −X, vers le haut et sur les côtés)
    const G = lisse(0.05, 0.25, F);
    for (let i = 0; i < Math.round(220 * G); i++) {
      const r = (q: number) => h1(i * 9 + q, 131);
      const per = 9 + Math.floor(6 * r(0));
      const t = ((f + r(1) * per) % per) / per;
      const x0 = -3 + 6 * r(2), z0 = -10 + (r(3) - 0.5) * 6;
      const v = 7 + 9 * r(4), ang = r(5) * 1.2;
      const p: V3 = [x0 - v * t * Math.cos(ang) * 0.9, yDeflecteur(x0) + 0.6 + v * t * Math.sin(ang) * 0.8 - 6 * t * t, z0 + (r(6) - 0.5) * 14 * t];
      p[1] = Math.max(p[1], yDeflecteur(p[0]) + 0.4);
      const s = (0.8 + 1.6 * r(7)) * (1 - 0.5 * t);
      (r(8) < 0.82 ? coeur : halo).push({ p, s, r: [r(9), r(10) * 3, 0], c: chaleur(1 - t * 0.9 - 0.25 * r(11)) });
    }
    // 3) torrent : de la rampe (x = 2) au bout de la tranchée (x = −55), épais et turbulent
    const jusque = clamp01((F - 0.15) / 0.6);
    for (let i = 0; i < Math.round(900 * Math.min(1, F * 1.4)); i++) {
      const r = (q: number) => h1(i * 7 + q, 211);
      const u = ((f * 2.4) / 57 + r(0)) % 1;
      if (u > jusque) continue;
      const x = 2 - 57 * u;
      const sol = x > -10 ? yDeflecteur(x) : -14;
      const ep = 2.5 + 4.5 * clamp01((-x - 4) / 40); // épaisseur du flot
      const hv = r(1);
      const turb = 1.4 * Math.sin(x * 0.33 + f * 0.45 + r(2) * 6) + 0.8 * Math.sin(x * 0.9 - f * 0.7 + i);
      const y = sol + 0.8 + hv * ep + turb * hv;
      const larg = x > -10 ? 3 + 0.3 * (2 - x) : 6.4;
      const zz = (r(3) - 0.5) * 2;
      const z = -10 + zz * larg + 0.8 * Math.sin(f * 0.3 + x * 0.5 + i);
      const s = (1.1 + 1.9 * r(4)) * (0.8 + 0.4 * h1(i, tic));
      const coeurTorrent = 1 - 0.75 * hv - 0.45 * Math.abs(zz) - 0.35 * u + 0.25 * (r(5) - 0.5);
      (r(6) < 0.85 ? coeur : halo).push({ p: [x + (r(7) - 0.5) * 1.5, y, Math.max(-16.3, Math.min(-3.7, z))], s: [s * 1.3, s, s], r: [0.4 * (r(8) - 0.5), r(9) * 3, 0.5 * (r(10) - 0.5)], c: chaleur(coeurTorrent) });
    }
    // 4) panache : jaillit au bout de la tranchée, monte en s'élargissant, finit en fumée sombre chaude
    const P = lisse(0.7, 0.95, F);
    for (let i = 0; i < Math.round(420 * P); i++) {
      const r = (q: number) => h1(i * 5 + q, 307);
      const u = ((f * 1.3) / 40 + r(0)) % 1;
      const x = -55 - 22 * u - 6 * u * u * r(1);
      const y = -11 + 4 * r(2) + 30 * u * (0.7 + 0.5 * r(3)) * P + 2 * Math.sin(f * 0.2 + i);
      const z = -10 + (r(4) - 0.5) * (12 + 20 * u);
      const s = (1.6 + 3.4 * u) * (0.7 + 0.6 * r(5));
      const fumee = u > 0.72;
      (fumee || r(6) < 0.8 ? coeur : halo).push({ p: [x, y, z], s, r: [r(7), r(8) * 3, 0], c: fumee ? (r(9) < 0.5 ? '#6e5f55' : '#857367') : chaleur(0.8 - u * 1.1 + 0.3 * (r(10) - 0.5)) });
    }
  }
  return (
    <>
      <Blocs blocs={coeur} max={2200} />
      <Blocs blocs={halo} couleur="#ff9a3a" opacite={0.32} ordre={9} max={600} />
      {lumiere ? <Lueur etat={etat} F={F} f={f} y={mode === 'dalle' ? 3 : -8} x={mode === 'deflecteur' ? -25 : 0} /> : null}
    </>
  );
};

const Lueur: React.FC<{ etat: EtatFusee; F: number; f: number; y: number; x?: number }> = ({ etat, F, f, y, x = 0 }) => {
  const p: V3 = pointFusee([x, y, 4], etat);
  const vac = 0.85 + 0.15 * Math.sin(f * 1.7) * Math.sin(f * 0.63);
  return <pointLight position={p} color="#ff9a40" intensity={F * vac * 60} distance={90} decay={1.4} />;
};
