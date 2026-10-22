import React from 'react';
import * as THREE from 'three';
import { Box } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { hash2 } from '../../kit/noise';
import { BlocC, BlocT, G, Panache, clamp, cles, memoTex, texPlaque, ton } from './outils';

// Petits accessoires de la vidéo 5 : le plan du chantier (feuille bleue), le pinceau de peinture blanche,
// la grande vanne du canal.

// ——————————————————————————— PlanChantier ———————————————————————————
const BLEU = '#2c5cab', BLEU_CLAIR = '#3a6bba', TRAIT = '#eef3fb';

/** Le dessin du pont (48 × 32) : tablier, parapet, cinq arches, quatre piles, eau en pointillé, cartouche. */
function texPlan(): THREE.Texture {
  return memoTex('pont:plan', () => {
    const W = 48, H = 32;
    const arches = [6, 14, 24, 34, 42]; // centres ; la centrale est plus large
    const demi = [3, 4, 5, 4, 3];
    return pixelTexture(W, H, (x, y) => {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return TRAIT;
      // tablier et parapet
      if (x >= 2 && x <= 45 && (y === 10 || y === 12)) return TRAIT;
      // lampadaires
      if ((x === 10 || x === 19 || x === 29 || x === 38) && y >= 7 && y <= 9) return TRAIT;
      // arches : demi-ellipses sous le tablier
      for (let i = 0; i < 5; i++) {
        const dx = (x - arches[i]) / demi[i];
        if (Math.abs(dx) <= 1 && y >= 13 && y <= 20) {
          const yy = 20 - Math.round(Math.sqrt(Math.max(0, 1 - dx * dx)) * 6);
          if (y === yy) return TRAIT;
          if (Math.abs(x - arches[i]) === demi[i] && y >= yy) return TRAIT;
        }
      }
      // piles jusqu'à l'eau
      if ((x === 2 || x === 45) && y >= 12 && y <= 22) return TRAIT;
      // eau en pointillé
      if (y === 22 && x >= 2 && x <= 45 && x % 3 !== 0) return TRAIT;
      // cote (flèche de mesure) et cartouche
      if (y === 5 && x >= 4 && x <= 43 && x % 2 === 0) return TRAIT;
      if ((x === 4 || x === 43) && y >= 4 && y <= 6) return TRAIT;
      if (x >= 32 && x <= 44 && (y === 25 || y === 29)) return TRAIT;
      if ((x === 32 || x === 44) && y >= 25 && y <= 29) return TRAIT;
      if (y === 27 && x >= 34 && x <= 42 && x % 2 === 0) return TRAIT;
      if (x >= 4 && x <= 14 && y === 27 && x % 4 !== 3) return TRAIT;
      // quadrillage discret
      if (x % 8 === 0 || y % 8 === 0) return BLEU_CLAIR;
      return ton(BLEU, 1 + 0.05 * (hash2(x >> 1, y >> 1, 1001) - 0.5));
    });
  });
}

export const PLAN = { largeur: 0.6, hauteur: 0.4 };
/** Repères (repère du plan) : où le tiennent les deux mains. */
export const REPERES_PLAN = { mainGauche: [-0.3, 0, 0] as V3, mainDroite: [0.3, 0, 0] as V3 };

export type PropsPlanChantier = {
  /** centre de la feuille */
  position?: V3;
  /** [tangage, lacet, roulis] en degrés ; le dessin regarde +Z. « À l'envers » : roulis de 180 */
  rotation?: V3;
  /** image courante : la feuille frémit */
  f?: number;
  /** pliure : angle des deux moitiés (0 = à plat, 20 = bien creusée) ; défaut 8 */
  pli?: number;
  echelle?: number;
};

/** Plan du chantier : feuille bleue (0,6 × 0,4) au dessin blanc du pont, tenue à deux mains. */
export const PlanChantier: React.FC<PropsPlanChantier> = ({ position = [0, 0, 0], rotation = [0, 0, 0], f = 0, pli = 8, echelle = 1 }) => {
  const t = texPlan();
  // deux moitiés (texture répétée ×2 puis décalée) : le pli du milieu respire
  const moitie = (cote: 0 | 1) =>
    memoTex(`pont:plan:${cote}`, () => {
      const m = t.clone();
      m.repeat.set(0.5, 1);
      m.offset.set(cote * 0.5, 0);
      m.needsUpdate = true;
      return m;
    });
  const dos = texPlaque('planDos', 12, 16, '#cfdcf0', { bruit: 0.04 });
  const a = pli + 2.5 * Math.sin(f * 0.21);
  const W = PLAN.largeur / 2, H = PLAN.hauteur;
  return (
    <G at={position} rot={rotation} scale={echelle}>
      {([0, 1] as const).map((c) => (
        <G key={c} rot={[0, (c ? -1 : 1) * a, 0]}>
          <group position={[(c ? 1 : -1) * (W / 2), 0, 0]}>
            <Box size={[W, H, 0.012]} skin={{ pz: moitie(c), nz: dos }} color="#cfdcf0" />
            {/* bord roulé */}
            <BlocC at={[(c ? 1 : -1) * (W / 2), 0, -0.012]} size={[0.03, H, 0.03]} c="#dfe8f6" />
          </group>
        </G>
      ))}
    </G>
  );
};

// ——————————————————————————— Pinceau ———————————————————————————
export const PINCEAU = { longueur: 0.46 };
/** Repères (repère du pinceau, axe +Y) : la prise du manche, la pointe des poils. */
export const REPERES_PINCEAU = { prise: [0, 0, 0] as V3, pointe: [0, 0.31, 0] as V3 };

export type PropsPinceau = {
  /** milieu du manche (la prise) */
  position?: V3;
  /** [tangage, lacet, roulis] ; au repos les poils pointent vers +Y */
  rotation?: V3;
  /** 0…1 : quantité de peinture blanche sur les poils (défaut 1) */
  peinture?: number;
  echelle?: number;
};

/** Gros pinceau plat : manche de bois rouge, virole de métal, poils chargés de peinture blanche. */
export const Pinceau: React.FC<PropsPinceau> = ({ position = [0, 0, 0], rotation = [0, 0, 0], peinture = 1, echelle = 1 }) => {
  const p = clamp(peinture);
  return (
    <G at={position} rot={rotation} scale={echelle}>
      <BlocC at={[0, -0.03, 0]} size={[0.045, 0.24, 0.035]} c="#b5422e" />
      <BlocC at={[0, -0.16, 0]} size={[0.055, 0.04, 0.04]} c="#8f3323" />
      <BlocC at={[0, 0.11, 0]} size={[0.1, 0.06, 0.045]} c="#c9cdd1" metal={0.5} rugosite={0.45} />
      <BlocC at={[0, 0.19, 0]} size={[0.11, 0.1, 0.04]} c="#5b4630" />
      {p > 0.02 ? (
        <>
          <BlocC at={[0, 0.24 + 0.035 * (1 - p), 0]} size={[0.118, 0.14 * p, 0.048]} c="#f4f1e8" lueur={0.12} />
          <BlocC at={[0.03, 0.17, 0.001]} size={[0.03, 0.05 * p, 0.05]} c="#f4f1e8" lueur={0.12} />
        </>
      ) : null}
    </G>
  );
};

// ——————————————————————————— Vanne ———————————————————————————
const BETON = '#b9b2a4', ACIER_V = '#3f6f78', ROUILLE = '#9a5a36';

export const VANNE = { hauteurVantail: 3.4, course: 2.9, pile: 0.8 };

export type PropsVanne = {
  /** milieu de la vanne, au niveau du FOND du canal */
  position?: V3;
  /** 0 = elle barre un canal qui coule le long de Z (elle s'étend le long de X) */
  lacet?: number;
  /** 0 = fermée, 1 = vantaux levés (2,9 de course) ; les vantaux partent en décalé */
  ouverture?: number;
  /** largeur totale à barrer (défaut 10) ; le nombre de vantaux s'en déduit (un tous les 3,4 environ) */
  largeur?: number;
  /** image courante : volants, tremblement, jets d'eau */
  f?: number;
  /** jets d'eau sous les vantaux qui se lèvent (1 ; 0 = aucun) ; l'eau part vers +Z */
  jets?: number;
  echelle?: number;
};

/** Hauteur des repères de la vanne au-dessus du fond : dessus des vantaux fermés, dessus du portique. */
export const REPERES_VANNE = { dessusVantail: 3.4, portique: 7.2, volant: 7.75 };

/**
 * Grande vanne au bout du canal : piles de béton, portique, crémaillères, vantaux d'acier bleu-vert qui se
 * lèvent (0…1) en tremblant, volants rouges qui tournent, jets d'eau en petits cubes par-dessous.
 */
export const Vanne: React.FC<PropsVanne> = ({ position = [0, 0, 0], lacet = 0, ouverture = 0, largeur = 10, f = 0, jets = 1, echelle = 1 }) => {
  const V = VANNE;
  const nb = Math.max(1, Math.round((largeur - V.pile) / 3.4));
  const pas = (largeur - V.pile) / nb;
  const lv = pas - V.pile; // largeur d'un vantail
  const beton = texPlaque('beton', 6, 56, BETON, { bruit: 0.07, pasY: 8, joint: ton(BETON, 0.85) });
  const tole = texPlaque(`vantail${Math.round(lv * 8)}`, Math.max(8, Math.round(lv * 8)), 27, ACIER_V, {
    bruit: 0.06,
    pasX: 8,
    pasY: 9,
    joint: ton(ACIER_V, 0.75),
    dessin: (x, y) => (y > 20 && hash2(x, y, 1010) > 0.55 + (27 - y) * 0.04 ? ROUILLE : null),
  });
  const o = clamp(ouverture);
  const x0 = -largeur / 2 + V.pile / 2;
  return (
    <G at={position} rot={[0, lacet, 0]} scale={echelle}>
      {Array.from({ length: nb + 1 }, (_, i) => (
        <React.Fragment key={`p${i}`}>
          <BlocT at={[x0 + i * pas, 3.5, 0]} size={[V.pile, 7.0, 1.4]} t={beton} />
          <BlocC at={[x0 + i * pas, 0.3, 0.9]} size={[V.pile, 0.6, 0.5]} c={ton(BETON, 0.9)} />
        </React.Fragment>
      ))}
      {/* portique et passerelle à garde-corps */}
      <BlocC at={[0, 7.1, 0]} size={[largeur + 0.4, 0.4, 1.7]} c={ton(BETON, 0.93)} />
      <BlocC at={[0, 7.7, -0.78]} size={[largeur + 0.3, 0.07, 0.07]} c="#c3291f" />
      {Array.from({ length: nb * 2 + 1 }, (_, i) => (
        <BlocC key={`g${i}`} at={[-largeur / 2 + (i * largeur) / (nb * 2), 7.5, -0.78]} size={[0.07, 0.42, 0.07]} c="#c3291f" />
      ))}
      {Array.from({ length: nb }, (_, i) => {
        // chaque vantail part un peu après son voisin, hésite (à-coup), puis monte
        const u = clamp(o * (1 + 0.18 * (nb - 1)) - i * 0.18);
        const leve = cles(u, [[0, 0], [0.12, 0.05], [0.2, 0.035], [1, 1]]) * V.course;
        const tremble = u > 0.01 && u < 0.98 ? 0.018 * Math.sin(f * 2.9 + i) : 0;
        const x = x0 + (i + 0.5) * pas;
        const debit = jets * clamp(u * 6) * (1 - 0.35 * clamp((u - 0.6) * 2.5));
        return (
          <React.Fragment key={`v${i}`}>
            <G at={[x + tremble, leve, 0]}>
              <BlocT at={[0, V.hauteurVantail / 2, 0]} size={[lv + 0.16, V.hauteurVantail, 0.22]} t={tole} />
              {[0.5, 1.7, 2.9].map((y) => (
                <BlocC key={y} at={[0, y, 0.13]} size={[lv + 0.1, 0.14, 0.06]} c={ton(ACIER_V, 0.8)} />
              ))}
              {/* crémaillère qui monte à travers le portique */}
              <BlocC at={[0, V.hauteurVantail + 2.0, 0]} size={[0.16, 4.0, 0.16]} c="#33363b" />
              {Array.from({ length: 9 }, (_, k) => (
                <BlocC key={k} at={[0.1, V.hauteurVantail + 0.3 + k * 0.42, 0]} size={[0.08, 0.14, 0.18]} c="#55585e" ombre={false} />
              ))}
            </G>
            {/* treuil et volant rouge (il tourne tant que le vantail monte) */}
            <BlocC at={[x, 7.55, 0.1]} size={[0.7, 0.5, 0.7]} c="#55585e" />
            <G at={[x, 7.75, 0.52]} rot={[0, 0, -u * 720]}>
              <BlocC at={[0, 0, 0]} size={[0.9, 0.12, 0.08]} c="#c3291f" />
              <BlocC at={[0, 0, 0]} size={[0.12, 0.9, 0.08]} c="#c3291f" />
              <BlocC at={[0, 0, 0.02]} size={[0.24, 0.24, 0.1]} c="#33363b" />
            </G>
            {debit > 0.01 ? (
              <>
                <Panache f={f} origine={[x, leve * 0.5 + 0.1, 0.25]} etendue={[lv / 2 - 0.1, Math.max(0.05, leve * 0.45), 0]} n={Math.round(16 + lv * 9)} vie={24} vitesse={[0, 0.6, 4.6 + 2.5 * u]} disperse={[0.5, 0.9, 1.2]} pesanteur={5} taille={[0.3, 0.5]} couleurs={['#5fc0e0', '#8fd8ee', '#e8f8fc', '#3aa2cf']} graine={i * 5 + 1} debit={debit} sol={0.02} />
                <Panache f={f} origine={[x, 0.1, 1.6 + 2 * u]} etendue={[lv / 2, 0, 0.6]} n={14} vie={18} vitesse={[0, 2.6, 1.6]} disperse={[0.9, 0.9, 0.9]} pesanteur={8} taille={[0.2, 0.28]} couleurs={['#ffffff', '#e8f8fc']} graine={i * 5 + 3} debit={debit} sol={0.02} />
              </>
            ) : null}
          </React.Fragment>
        );
      })}
    </G>
  );
};
