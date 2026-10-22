import React from 'react';
import type { V3 } from '../../kit/camera';
import { Brin } from '../../persos/humain/hooverTenue';

// Outils de la vidéo 10 (agent « persos ») : la corde des acrobates, le marteau-piqueur, le bâton de dynamite, la selle
// de corde, l'allumette et le plan de l'ingénieur. Les gestes de l'humain (persos/humain/hoover.ts) dessinent déjà
// selle, marteau, dynamite, allumette et plan ; ces composants servent aux plans où l'objet est seul (posé, au loin…).
// Notice : src/blocs/notices/persos-hoover.md.
export { MarteauPiqueur, MARTEAU, BatonDynamite, Allumette, PlanIngenieur, PLAN_ING, SelleCorde, SELLE, Brin, CasqueBouilli } from '../../persos/humain/hooverTenue';

const CHANVRE_CLAIR = ['#c2a470', '#b39462', '#cdb07c', '#a88a58'];
/**
 * Corde de chanvre tendue de `de` (le haut : la crête, un piton) à `a` (en général le repère 'anneau' d'un suspendu :
 * `repereHumain('anneau', q)`). `mou` = flèche au milieu en fraction de la longueur (défaut 0,015 : tendue par le poids
 * d'un homme) ; `ep` = épaisseur (défaut 0,045 ; en vue large, 0,12 pour qu'elle se lise) ; `segments` (défaut 12).
 */
export const Corde: React.FC<{ de: V3; a: V3; mou?: number; ep?: number; segments?: number }> = ({ de, a, mou = 0.015, ep = 0.045, segments = 12 }) => {
  const L = Math.hypot(a[0] - de[0], a[1] - de[1], a[2] - de[2]);
  const pt = (t: number): V3 => [de[0] + (a[0] - de[0]) * t, de[1] + (a[1] - de[1]) * t - 4 * mou * L * t * (1 - t), de[2] + (a[2] - de[2]) * t];
  const n = Math.max(1, segments);
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Brin key={i} de={pt(i / n)} a={pt((i + 1) / n)} ep={ep} tons={CHANVRE_CLAIR} />
      ))}
    </>
  );
};
