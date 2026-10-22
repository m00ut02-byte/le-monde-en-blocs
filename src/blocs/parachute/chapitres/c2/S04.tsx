import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { E, kf, wobble } from '../../../../anim/motion';
import { LOOK_MAQUETTE_ROUTE, MaquetteRoute, REPERES_MAQUETTE as RM } from '../../decors/Maquette';
import { CX_UTILE, ETIQUETTE_IMPACT, EtiquetteSurtitre, TEXTES } from '../../habillage/index';
import { motDe, SHOTS } from '../../timing';
import { ajoute, H, W } from './commun';

// S04 — AUCUNE ROUTE (L04 « Il fallait les emmener loin, là où aucune route ne va. »)
// La maquette, filmée de trois quarts et de près (pas à la verticale) : on roule derrière la tête du pointillé.
//   1. « Il fallait les emmener loin » : le pointillé part du chalet au bord du lac et file sur la route de terre ;
//      la caméra, basse, le suit vers l'est ;
//   2. « là où aucune route » : la tête BUTE contre la barrière rayée, la route s'arrête net ; l'étiquette
//      « AUCUNE ROUTE » claque au-dessus ;
//   3. « ne va » : les montagnes se dressent derrière la barrière, la caméra recule et s'élève, le pointillé repart,
//      les survole et retombe dans la vallée verte, au pied du fanion jaune.

const S = SHOTS.S04;
const U_ROUTE = RM.trace.uFinRoute;

// ——— la partition (images GLOBALES) ———
const LOIN = motDe('L04', 'loin');
const AUCUNE = motDe('L04', 'aucune');
const ROUTE = motDe('L04', 'route');
const VA = motDe('L04', 'va');
/** la tête bute contre la barrière un rien avant « aucune » */
const BUTE = AUCUNE - 3;
const ETIQUETTE = AUCUNE + 1;
/** les montagnes surgissent derrière la barrière dès que la tête a buté dessus (le terrain nu au-delà ne reste pas à l'image) */
const MONTS: [number, number] = [BUTE + 1, ROUTE + 10];
/** le pointillé repart par-dessus et arrive dans la vallée juste avant la coupe */
const SURVOL: [number, number] = [ROUTE + 2, S.to - 3];

/** avancée du pointillé : déjà parti à la coupe, il bute sur la barrière (petit recul), puis survole */
export function avanceS04(f: number): number {
  if (f < SURVOL[0]) {
    const u = kf(f, [[S.from, 0.035], [LOIN, U_ROUTE * 0.6, E.linear], [BUTE, U_ROUTE, E.out]]);
    return Math.min(U_ROUTE, u) - (f >= BUTE ? Math.abs(wobble(f, BUTE, 0.018, 5, 9)) : 0);
  }
  return kf(f, [[SURVOL[0], U_ROUTE], [SURVOL[1], 1, E.inOut]]);
}
const montagnesS04 = (f: number) => kf(f, [[MONTS[0], 0], [MONTS[1], 1, E.linear]]);

export const S04_INSTANTS = { depart: S.from, bute: BUTE, etiquette: ETIQUETTE, monts: MONTS, survol: SURVOL, arrivee: SURVOL[1] };

// ——— caméras : de trois quarts depuis le sud-ouest (le soleil dans le dos), en plongée douce ———
const tete = (u: number): V3 => RM.tete(u, 0);
/** poursuite : derrière la tête et à sa droite, elle regarde un peu devant elle */
const chasse = (u: number, recul = 1): Cam => {
  const t = tete(u);
  return { pos: ajoute(t, [-12 * recul, 10 * recul, 8 * recul]), target: ajoute(t, [7, -2.2, -2]), fov: 36, bokeh: 1.2 };
};
/** à la coupe : le chalet et le lac plein cadre */
const C_DEBUT: Cam = { pos: [10, 13.5, 21], target: [26.5, 4.4, 2.5], fov: 36, bokeh: 1.2 };
/** la barrière : dans l'axe de la route claire, qui monte au milieu du cadre et s'arrête net contre elle */
const C_BARRIERE: Cam = { pos: [40.5, 19, 5.5], target: [50.6, 3.6, -1.1], fov: 36, bokeh: 1.2 };
/** la muraille : la caméra redescend au ras de la maquette pendant que les montagnes se dressent derrière la barrière */
const C_MUR: Cam = { pos: [33, 9.5, 6.5], target: [60, 9, -2], fov: 40 };
/** par-dessus : elle s'élève avec le pointillé et découvre la vallée verte et son fanion */
const C_FIN: Cam = { pos: [68, 26, 22], target: [112, 3, 0], fov: 36 };

export function camS04(f: number): Cam {
  const c = camKeys(f, [
    [S.from, C_DEBUT],
    [S.from + 12, chasse(avanceS04(S.from + 12)), E.inOut],
    [LOIN, chasse(avanceS04(LOIN)), E.linear],
    [BUTE, C_BARRIERE, E.out],
    [ETIQUETTE + 2, C_BARRIERE, E.linear],
    [MONTS[1] - 3, C_MUR, E.inOut],
    [S.to, C_FIN, E.inOut],
  ]);
  // pendant la poursuite, la caméra colle à la tête (les clés ci-dessus ne donnent que les extrémités)
  const suivi = f > S.from + 12 && f < LOIN ? chasse(avanceS04(f)) : c;
  return shake(suivi, f, BUTE, 0.12, 10, 9);
}

export const PlanS04: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS04(f);
  const u = avanceS04(f);
  const m = montagnesS04(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MAQUETTE_ROUTE} frame={f} {...RM.ombres} shadowCenter={[Math.min(90, cam.target[0]), 3, 0]}>
        <MaquetteRoute f={f} pointille={u} montagnes={m} />
      </Stage>
      <EtiquetteSurtitre f={f} x={CX_UTILE} y={470} lignes={TEXTES.S04.texte} debut={ETIQUETTE - ETIQUETTE_IMPACT} poussiere={false} />
    </AbsoluteFill>
  );
};
