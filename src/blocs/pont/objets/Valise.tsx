import React from 'react';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { BlocC, BlocT, G, clamp, cles, texPlaque, ton } from './outils';

// Valise de cuir posée à plat : le couvercle (charnière à l'arrière, côté −Z) se lève, on voit les liasses
// vertes, et des billets en blocs s'envolent en gerbe, papillonnent et retombent.

const CUIR = '#7b4a27', CUIR_CLAIR = '#99623a', LAITON = '#d9b04a', VERT = ['#4fae5a', '#3f9a4c', '#66c06c', '#2f8440'], BANDE = '#efe6c8';

export const VALISE = { largeur: 0.84, profondeur: 0.54, hauteur: 0.26, coque: 0.14, angleOuvert: 108 };
/** Repères dans le repère de la valise. */
export const REPERES_VALISE = {
  /** centre de l'ouverture : d'où partent les billets */
  bouche: [0, 0.16, 0] as V3,
  poignee: [0, 0.07, 0.31] as V3,
  dessus: [0, 0.26, 0] as V3,
};

/** Ouverture « clac » : t images depuis le déclic → 0…1 avec un rebond du couvercle (≈ 14 images). */
export function ouvertureValise(t: number): number {
  if (t <= 0) return 0;
  return cles(t, [[0, 0], [5, 1.0], [8, 0.86], [11, 1.0], [14, 0.97], [17, 1]]);
}

export type PropsValise = {
  /** centre du dessous */
  position?: V3;
  lacet?: number;
  /** [tangage, lacet, roulis], prioritaire sur `lacet` */
  rotation?: V3;
  /** 0 = fermée, 1 = couvercle grand ouvert (108°) */
  ouverture?: number;
  /** images écoulées depuis le début de l'envol des billets (absent ou négatif = aucun billet en l'air) */
  envol?: number;
  /** durée de l'émission, en images (défaut 34) */
  duree?: number;
  /** nombre de billets (défaut 54) */
  quantite?: number;
  /** 0…1 : elle tressaute avant de s'ouvrir (anticipation) */
  tremble?: number;
  /** image courante (tremblement) */
  f?: number;
  /** hauteur du sol sous la valise, relative à `position` : les billets s'y posent (défaut −1,2) */
  sol?: number;
  echelle?: number;
};

const Billet: React.FC<{ i: number; t: number; sol: number }> = ({ i, t, sol }) => {
  const r = (k: number) => hash2(i * 5 + k, k * 11 + 3, 970 + k);
  const s = t / 30;
  const angle = r(0) * Math.PI * 2;
  const ouvert = 0.35 + 0.85 * r(1);
  const vy = 3.4 + 2.2 * r(2);
  // l'air freine vite les billets : ils montent d'un jet puis redescendent en feuille morte
  const k = (1 - Math.exp(-2.6 * s)) / 2.6;
  const chute = 0.95 * Math.max(0, s - 0.55);
  const papillon = Math.sin(s * 7 + r(3) * 6) * 0.16 * Math.min(1, s * 1.5);
  let y = 0.16 + vy * k - chute * (0.75 + 0.5 * r(4)) - 0.25 * chute * chute;
  const x = Math.cos(angle) * ouvert * k * 1.9 + papillon;
  const z = Math.sin(angle) * ouvert * k * 1.5 + papillon * 0.6;
  const pose = y <= sol + 0.01;
  if (pose) y = sol + 0.012 + 0.004 * (i % 5);
  const tourne = pose ? 0 : 1;
  const taille = Math.min(1, t / 2.5);
  return (
    <G at={[x, y, z]} rot={[tourne * (s * 250 * (r(5) - 0.5) + 40 * Math.sin(s * 6 + i)), r(6) * 360 + tourne * s * 120, tourne * (30 * Math.sin(s * 8 + i * 2))]} scale={taille}>
      <BlocC at={[0, 0, 0]} size={[0.2, 0.014, 0.1]} c={VERT[i % VERT.length]} ombre={false} />
      <BlocC at={[0, 0.001, 0]} size={[0.06, 0.016, 0.06]} c={ton(VERT[(i + 2) % VERT.length], 1.25)} ombre={false} />
    </G>
  );
};

export const Valise: React.FC<PropsValise> = ({ position = [0, 0, 0], lacet = 0, rotation, ouverture = 0, envol, duree = 34, quantite = 54, tremble = 0, f = 0, sol = -1.2, echelle = 1 }) => {
  const o = clamp(ouverture, 0, 1.1);
  const V = VALISE;
  const cuir = texPlaque('cuir', 28, 18, CUIR, { bruit: 0.07, bord: ton(CUIR, 0.7) });
  const cuirBas = texPlaque('cuirBas', 28, 6, ton(CUIR, 0.92), { bruit: 0.07, bord: ton(CUIR, 0.7) });
  const tr = clamp(tremble);
  const saut = tr * 0.025 * Math.abs(Math.sin(f * 1.9)), roul = tr * 3.5 * Math.sin(f * 2.3);
  const billets: React.ReactNode[] = [];
  if (envol !== undefined && envol >= 0) {
    for (let i = 0; i < quantite; i++) {
      const naissance = (i / quantite) * duree * (0.6 + 0.4 * hash2(i, 7, 977));
      const t = envol - naissance;
      if (t > 0) billets.push(<Billet key={i} i={i} t={t} sol={sol / echelle} />);
    }
  }
  const reste = envol === undefined ? 1 : 1 - 0.6 * clamp(envol / duree);
  return (
    <G at={position} rot={rotation ?? [0, lacet, 0]} scale={echelle}>
      <G at={[0, saut, 0]} rot={[0, 0, roul]}>
        {/* coque du bas */}
        <BlocT at={[0, V.coque / 2, 0]} size={[V.largeur, V.coque, V.profondeur]} t={cuirBas} />
        <BlocC at={[0, V.coque - 0.004, 0]} size={[V.largeur - 0.06, 0.012, V.profondeur - 0.06]} c="#3a2414" ombre={false} />
        {/* liasses : six piles à bande claire, qui baissent quand les billets s'envolent */}
        {o > 0.05
          ? [-1, 0, 1].flatMap((ix) =>
              [-1, 1].map((iz) => {
                const h = 0.09 * reste * (0.8 + 0.4 * hash2(ix, iz, 971));
                return (
                  <React.Fragment key={`${ix}${iz}`}>
                    <BlocC at={[ix * 0.25, V.coque - 0.06 + h / 2, iz * 0.12]} size={[0.21, h, 0.19]} c={VERT[(ix + iz + 4) % VERT.length]} ombre={false} />
                    <BlocC at={[ix * 0.25, V.coque - 0.06 + h / 2, iz * 0.12]} size={[0.06, h + 0.006, 0.194]} c={BANDE} ombre={false} />
                  </React.Fragment>
                );
              }),
            )
          : null}
        {/* coins renforcés, fermoirs, poignée sur le devant */}
        {[-1, 1].map((sx) => (
          <React.Fragment key={sx}>
            <BlocC at={[sx * (V.largeur / 2 - 0.04), V.coque / 2, V.profondeur / 2 - 0.04]} size={[0.1, V.coque + 0.012, 0.1]} c={CUIR_CLAIR} />
            <BlocC at={[sx * 0.22, V.coque - 0.02, V.profondeur / 2 + 0.008]} size={[0.07, 0.06, 0.02]} c={LAITON} metal={0.6} rugosite={0.4} />
          </React.Fragment>
        ))}
        <BlocC at={[0, 0.07, V.profondeur / 2 + 0.05]} size={[0.26, 0.04, 0.04]} c={ton(CUIR, 0.7)} />
        <BlocC at={[-0.12, 0.07, V.profondeur / 2 + 0.025]} size={[0.035, 0.05, 0.05]} c={LAITON} metal={0.6} rugosite={0.4} />
        <BlocC at={[0.12, 0.07, V.profondeur / 2 + 0.025]} size={[0.035, 0.05, 0.05]} c={LAITON} metal={0.6} rugosite={0.4} />
        {/* couvercle : charnière à l'arrière */}
        <G at={[0, V.coque, -V.profondeur / 2]} rot={[-o * V.angleOuvert, 0, 0]}>
          <BlocT at={[0, (V.hauteur - V.coque) / 2, V.profondeur / 2]} size={[V.largeur, V.hauteur - V.coque, V.profondeur]} t={cuir} />
          <BlocC at={[0, 0.004, V.profondeur / 2]} size={[V.largeur - 0.06, 0.012, V.profondeur - 0.06]} c="#c9b78e" ombre={false} />
          {[-1, 1].map((sx) => (
            <React.Fragment key={sx}>
              <BlocC at={[sx * 0.24, (V.hauteur - V.coque) / 2, V.profondeur / 2]} size={[0.06, V.hauteur - V.coque + 0.012, V.profondeur + 0.012]} c={CUIR_CLAIR} />
              <BlocC at={[sx * 0.22, 0.03, V.profondeur + 0.008]} size={[0.07, 0.05, 0.02]} c={LAITON} metal={0.6} rugosite={0.4} />
            </React.Fragment>
          ))}
        </G>
      </G>
      {billets}
    </G>
  );
};
