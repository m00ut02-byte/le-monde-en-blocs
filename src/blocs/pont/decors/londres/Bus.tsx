import React from 'react';
import { Box, Joint } from '../../../kit/rig';
import type { V3 } from '../../../kit/camera';

// LE BUS ROUGE À IMPÉRIALE (6 × 2 × 3,6) : un personnage, pas un accessoire. Son visage est à l'ÉTAGE, pour rester
// visible par-dessus le parapet du pont, même vu d'en bas : ses yeux sont les deux vitres avant de l'impériale,
// sa bouche est la girouette (le bandeau de destination). Il roule (roues qui tournent), rebondit sur ses roues
// (caisse qui saute, tangue et s'écrase), l'impériale suit avec un temps de retard, il cligne des yeux, et il sait
// faire la GRIMACE (sourcils en accent circonflexe, yeux plissés, dents serrées, goutte de sueur).
// Convention du projet : à lacet 0 il regarde +Z ; `at` = point du sol sous son centre.

export const BUS = { longueur: 6, largeur: 2, hauteur: 3.6, rayonRoue: 0.45 } as const;

export type PropsBus = {
  /** point de la chaussée sous le centre du bus */
  at: V3;
  /** cap en degrés (0 = regarde +Z, 90 = +X, −90 = −X) */
  lacet?: number;
  /** numéro d'image : ronron du moteur et clignements (défaut 0 = figé) */
  f?: number;
  /** distance parcourue, en unités : fait tourner les roues et cadence les rebonds (un rebond tous les 1,7) */
  avance?: number;
  /** ampleur des rebonds (0 = caisse immobile, 1 = normal, 2 = cahots) */
  rebond?: number;
  /** la grimace, 0 → 1 */
  grimace?: number;
  /** regard, −1…1 : [vers sa gauche (+) ou sa droite (−), vers le haut (+)] */
  regard?: [number, number];
  /** écrasement (< 1) ou étirement (> 1) de la caisse en plus des rebonds (freinage, sursaut) */
  ecrase?: number;
  /** tangage ajouté, en degrés (+ = il pique du nez) */
  pique?: number;
};

const R = '#c4241c', R2 = '#a51e18', CREME = '#efe6c8', VITRE = '#28323e', REFLET = '#7f97aa', NOIR = '#1b1c1e';

const Vitre: React.FC<{ at: V3; s: V3; axe: 'x' | 'z' }> = ({ at, s, axe }) => (
  <>
    <Box size={s} at={at} color={VITRE} />
    {axe === 'x' ? (
      <Box size={[s[0] + 0.008, s[1] * 0.28, s[2] * 0.4]} at={[at[0], at[1] + s[1] * 0.26, at[2] - s[2] * 0.2]} color={REFLET} />
    ) : (
      <Box size={[s[0] * 0.4, s[1] * 0.28, s[2] + 0.008]} at={[at[0] - s[0] * 0.2, at[1] + s[1] * 0.26, at[2]]} color={REFLET} />
    )}
  </>
);

export const BusRouge: React.FC<PropsBus> = ({ at, lacet = 0, f = 0, avance = 0, rebond = 1, grimace = 0, regard = [0, 0], ecrase = 1, pique = 0 }) => {
  const g = Math.min(1, Math.max(0, grimace));
  const ph = avance / 1.7;
  const saut = Math.abs(Math.sin(Math.PI * ph));
  const y = rebond * 0.1 * saut + 0.008 * Math.sin(f * 1.9);
  const tangage = rebond * 1.4 * Math.sin(Math.PI * ph * 2 + 0.6) + pique;
  const sy = (1 + rebond * 0.04 * Math.cos(Math.PI * ph * 2)) * ecrase;
  const k = 1 / Math.sqrt(Math.max(0.2, sy));
  const roulis = rebond * 1.8 * Math.sin(Math.PI * ph + 0.9) + g * 2.2 * Math.sin(f * 1.3);
  const roue = ((avance / BUS.rayonRoue) * 180) / Math.PI;
  // clignement toutes les 2,5 s environ (jamais pendant la grimace : les yeux sont déjà plissés)
  const tc = f % 76;
  const cligne = g > 0.5 ? 0 : tc < 2 ? tc / 2 : tc < 3 ? 1 : tc < 5 ? (5 - tc) / 2 : 0;
  const paupiere = Math.min(1, 0.1 + 0.9 * cligne + 0.3 * g);
  const tremble = g * 0.012 * Math.sin(f * 2.7);
  const Z = 3.0;
  // le visage (repère de l'impériale : y = 0 au plancher de l'étage)
  const yOeil = 0.8, hOeil = 0.6, lOeil = 0.84, xOeil = 0.47;
  const lBouche = 1.3 + 0.4 * g, hBouche = 0.3 + 0.1 * g, yBouche = 0.2 - 0.02 * g;

  return (
    <Joint at={at} rot={[0, lacet, 0]}>
      {/* roues : elles restent au sol */}
      {[1, -1].flatMap((sx) =>
        [1.95, -1.85].map((z) => (
          <Joint key={`${sx}${z}`} at={[sx * 0.87, BUS.rayonRoue, z]} rot={[roue, 0, 0]}>
            <Box size={[0.3, 0.9, 0.9]} color={NOIR} />
            <Box size={[0.32, 0.42, 0.42]} color="#b9b2a0" />
            <Box size={[0.33, 0.12, 0.7]} color="#8d8778" />
          </Joint>
        )),
      )}
      <Joint at={[tremble, y, 0]} rot={[tangage, 0, 0]} scale={[k, sy, k]}>
        {/* ——— caisse du bas ——— */}
        <Box size={[2, 1.45, 6]} at={[0, 1.125, 0]} color={R} />
        <Box size={[2.04, 0.14, 6.04]} at={[0, 0.45, 0]} color={NOIR} />
        <Box size={[2.03, 0.16, 6.03]} at={[0, 1.93, 0]} color={CREME} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Vitre key={i} at={[0, 1.38, -1.72 + i * 0.96]} s={[2.024, 0.62, 0.8]} axe="x" />
        ))}
        {/* plate-forme arrière ouverte (côté gauche) et sa barre */}
        <Box size={[0.5, 1.3, 0.78]} at={[0.762, 1.12, -2.6]} color="#2a2422" />
        <Box size={[0.05, 1.3, 0.05]} at={[1.0, 1.12, -2.24]} color="#d9d2bd" />
        <Vitre at={[-0.2, 1.38, -3.0]} s={[1.3, 0.58, 0.024]} axe="z" />
        <Box size={[0.9, 0.2, 0.03]} at={[-0.2, 0.75, -3.0]} color="#efe9da" />
        {/* avant du bas : pare-brise, calandre, phares */}
        <Vitre at={[0, 1.38, Z]} s={[1.8, 0.64, 0.024]} axe="z" />
        <Box size={[0.08, 0.64, 0.03]} at={[0, 1.38, Z + 0.004]} color={R} />
        <Box size={[0.8, 0.36, 0.04]} at={[0, 0.76, Z]} color="#1d1b1b" />
        {[-0.24, -0.08, 0.08, 0.24].map((x) => (
          <Box key={x} size={[0.06, 0.3, 0.05]} at={[x, 0.76, Z + 0.004]} color="#c9c2ad" />
        ))}
        {[1, -1].map((sx) => (
          <group key={sx}>
            <Box size={[0.32, 0.32, 0.03]} at={[sx * 0.78, 0.78, Z + 0.004]} color="#d9d2bd" />
            <Box size={[0.24, 0.24, 0.05]} at={[sx * 0.78, 0.78, Z + 0.008]} color="#ffeeb0" />
          </group>
        ))}

        {/* ——— l'impériale : elle suit avec un temps de retard, et porte le visage ——— */}
        <Joint at={[0, 2.01, 0]} rot={[0, 0, roulis]}>
          <Box size={[2, 1.4, 6]} at={[0, 0.7, 0]} color={R} />
          <Box size={[1.9, 0.16, 5.8]} at={[0, 1.47, 0]} color={R2} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Vitre key={i} at={[0, 0.8, -2.4 + i * 0.96]} s={[2.024, 0.6, 0.8]} axe="x" />
          ))}
          {/* réclame peinte sur le flanc */}
          <Box size={[2.02, 0.3, 3.4]} at={[0, 0.24, -0.3]} color={CREME} />
          <Box size={[2.028, 0.14, 1.1]} at={[0, 0.24, -1.2]} color="#2f4f7a" />
          <Box size={[2.028, 0.14, 0.7]} at={[0, 0.24, 0.3]} color="#d0a23a" />
          <Vitre at={[0, 0.8, -3.0]} s={[1.5, 0.56, 0.024]} axe="z" />

          {/* les yeux : les deux vitres avant de l'étage */}
          <Box size={[1.9, 0.72, 0.03]} at={[0, yOeil, Z]} color={VITRE} />
          {[1, -1].map((sx) => (
            <group key={sx}>
              <Box size={[lOeil, hOeil, 0.05]} at={[sx * xOeil, yOeil, Z + 0.012]} color="#fbfaf2" />
              <Box size={[0.3, 0.36, 0.06]} at={[sx * xOeil + regard[0] * 0.22, yOeil - 0.02 + regard[1] * 0.1 - g * 0.05, Z + 0.024]} color="#16181a" />
              <Box size={[0.1, 0.1, 0.064]} at={[sx * xOeil + regard[0] * 0.22 - 0.07, yOeil + 0.08 + regard[1] * 0.1 - g * 0.05, Z + 0.026]} color="#ffffff" />
              {/* paupière du haut (rouge comme la caisse), inclinée en accent circonflexe pour la grimace */}
              <Joint at={[sx * xOeil, yOeil + hOeil / 2 + 0.02, Z + 0.04]} rot={[0, 0, -sx * 17 * g]}>
                <Box size={[lOeil + 0.16, hOeil * paupiere + 0.02, 0.05]} at={[0, -(hOeil * paupiere) / 2 + 0.03, 0]} color={R} />
                <Box size={[lOeil + 0.16, 0.07, 0.06]} at={[0, -hOeil * paupiere + 0.03, 0.004]} color="#6e120e" />
              </Joint>
              {/* paupière du bas : elle remonte quand il serre les dents */}
              <Box size={[lOeil + 0.06, 0.2 * g + 0.01, 0.055]} at={[sx * xOeil, yOeil - hOeil / 2 + 0.1 * g, Z + 0.04]} color={R} />
            </group>
          ))}
          <Box size={[0.1, 0.72, 0.05]} at={[0, yOeil, Z + 0.016]} color={R} />
          {/* la bouche : la girouette au repos, un rictus à dents serrées pour la grimace */}
          <Box size={[lBouche, hBouche, 0.04]} at={[0, yBouche, Z + 0.002]} color="#151515" />
          {g < 0.25 ? (
            <>
              <Box size={[1.0, 0.1, 0.05]} at={[0, 0.24, Z + 0.002]} color="#f1e7b6" />
              <Box size={[0.5, 0.05, 0.052]} at={[0, 0.13, Z + 0.002]} color="#f1e7b6" />
            </>
          ) : (
            <>
              <Box size={[lBouche - 0.12, hBouche - 0.1, 0.05]} at={[0, yBouche, Z + 0.006]} color="#fbfaf2" />
              {[-0.4, -0.2, 0, 0.2, 0.4].map((x) => (
                <Box key={x} size={[0.04, hBouche - 0.1, 0.056]} at={[x * (lBouche - 0.12), yBouche, Z + 0.008]} color="#151515" />
              ))}
              <Box size={[lBouche - 0.12, 0.04, 0.056]} at={[0, yBouche, Z + 0.008]} color="#151515" />
              {[1, -1].map((sx) => (
                <Box key={sx} size={[0.14, 0.18, 0.04]} at={[sx * (lBouche / 2 - 0.04), yBouche - 0.16, Z + 0.002]} color="#151515" />
              ))}
            </>
          )}
          {/* goutte de sueur de la grimace */}
          {g > 0.4 ? <Box size={[0.16, 0.24, 0.16]} at={[1.04, 1.25 - ((f * 0.022) % 0.6), Z - 0.3]} color="#bfe3f5" /> : null}
        </Joint>
      </Joint>
    </Joint>
  );
};
