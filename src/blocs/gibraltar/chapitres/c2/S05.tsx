import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { CAMERAS_MAQUETTE, LOOK_MAQUETTE_SOLEIL, MaquetteMediterranee, REPERES_MAQUETTE } from '../../decors/index';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, mixCam, ss } from './commun';

// S05 — « Les plages reculent, les îles deviennent des montagnes, et Marseille se retrouve au milieu d'un désert. »
// Maquette en accéléré : l'eau se retire (vide 0,1 → 0,8) sur le grand plan du bassin ouest, les îles deviennent des
// massifs sur « montagnes » ; sur « Marseille » la caméra fond sur le Vieux-Port perché au bord de la pente sèche.
// Mondo (moment 2) debout sur le quai : il regarde l'eau partir loin en bas, puis se gratte la tête.

export const S05_INSTANTS = {
  montagnes: motDe('L05', 'montagnes'),
  marseille: motDe('L05', 'Marseille'),
  desert: motDe('L05', 'désert'),
};
const I = S05_INSTANTS;
const C = CAMERAS_MAQUETTE.S05;
/** l'envol vers Marseille : il part juste avant le mot, arrive pendant « se retrouve » */
const ENVOL = [I.marseille - 10, I.marseille + 26] as const;

/** l'eau file vite jusqu'à « montagnes » (îles devenues massifs), puis finit de se retirer sous Marseille */
export const videS05 = (f: number) => lerp(0.1, 0.55, ss(SHOTS.S05.from, I.montagnes + 16, f)) + 0.25 * ss(I.montagnes + 10, SHOTS.S05.to - 10, f);

// ——— Mondo sur le quai, caméra d'arrivée par-dessus son épaule vers la pente sèche ———
const Q = REPERES_MAQUETTE.marseilleQuai;
/** caméra d'arrivée (remplace C.fin) : en plongée au-dessus du quai, côté est, vers la pente sèche qui descend au fond
 * (les cadrages en contrebas butaient contre le rebord du plateau et cachaient Mondo) */
const FIN: Cam = {
  pos: [Q.at[0] + 4.5, Q.at[1] + 2.9, Q.at[2] - 1.6],
  target: [Q.at[0] - 12, Q.at[1] - 7.2, Q.at[2] + 4.2],
  fov: 50,
};

const camS05 = (f: number): Cam => {
  if (f < ENVOL[0]) return derive(mixCam(C.debut, FIN, 0.06 * ss(SHOTS.S05.from, ENVOL[0], f), true), f, 0.12);
  const t = ss(ENVOL[0], ENVOL[1], f);
  const depart = mixCam(C.debut, FIN, 0.06, true);
  const c = mixCam(depart, FIN, t, true);
  // fin de plan : léger recul qui creuse la pente sous le port
  const r = ss(ENVOL[1], SHOTS.S05.to, f);
  const fin: Cam = { ...c, pos: [c.pos[0] + 0.5 * r, c.pos[1] + 0.25 * r, c.pos[2] - 0.35 * r] };
  return derive(fin, f, 0.03 * t + 0.12 * (1 - t));
};

/** taille monde pour qu'il fasse ≈ 210 px de large à l'arrivée de la caméra (≥ 18 % de la largeur) */
const TAILLE_MONDO = (() => {
  const p = FIN.pos;
  const d = Math.hypot(p[0] - Q.at[0], p[1] - Q.at[1], p[2] - Q.at[2]);
  const pxParU = H / (2 * d * Math.tan((FIN.fov * Math.PI) / 360));
  return 210 / pxParU / 1.5;
})();
const R_MONDO = (TAILLE_MONDO * 1.5) / 2;
const CENTRE_MONDO: V3 = [Q.at[0], Q.at[1] + R_MONDO * 0.98, Q.at[2]];
/** un point du fond qui se découvre, loin en bas (là où l'eau s'en va) */
const FOND: V3 = [Q.at[0] + Q.regard[0] * 14, -5.5, Q.at[2] + Q.regard[2] * 14];
const TETE: V3 = [CENTRE_MONDO[0], CENTRE_MONDO[1] + R_MONDO * 1.05, CENTRE_MONDO[2]];

export const propsMondoS05 = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: SHOTS.S05.from,
  monde: { at: CENTRE_MONDO, taille: TAILLE_MONDO },
  lumiere: LUMIERE_MONDO.desert,
  expression: 'curieux',
  gestes: [
    G.regarder({ debut: ENVOL[0], fin: I.desert - 4, vers: FOND, tete: 0.8 }),
    G.exprimer({ debut: ENVOL[1] - 6, fin: SHOTS.S05.to, expression: 'inquiet' }),
    G.tapoter({ debut: I.desert - 10, cible: TETE, coups: 4, periode: 5 }),
    G.regarder({ debut: I.desert + 12, fin: SHOTS.S05.to, vers: FOND, tete: 0.5 }),
  ],
});

export const PlanS05: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <Stage
      width={W}
      height={H}
      cam={camS05(f)}
      look={LOOK_MAQUETTE_SOLEIL}
      frame={f}
      shadowSize={f < ENVOL[0] ? C.ombreTaille : lerp(C.ombreTaille, 30, ss(ENVOL[0], ENVOL[1], f))}
    >
      <MaquetteMediterranee f={f} vide={videS05(f)} mur={1} look="soleil" villes />
      <MondoGuide {...propsMondoS05(f)} />
    </Stage>
  </AbsoluteFill>
);
