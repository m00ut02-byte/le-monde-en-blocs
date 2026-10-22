import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { CoupeFondMarin, LOOK_GROSPLANS_SOUSMER, REPERES_GROSPLANS as R } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { PositionsLigne } from '../../Habillage';
import { borne, entre, lisse } from './commun';

// S08 — L08 « Les géologues ont retrouvé ce sel : une couche de plus d'un kilomètre, enfouie sous le fond de la mer. »
// Coupe du fond marin en 3/4 (look sousMer) : le train de tiges descend dès la coupe et entre dans le sel juste avant
// « couche » (la couche blanche est lisible, la ligne « + DE 1 KM » du calque global s'y accroche), la carotte lumineuse
// remonte ; puis COUPE FRANCHE sur le pont (pas d'envol qui frôle la coque) : le géologue, déjà penché sur la carotte
// depuis « kilomètre », la soulève et la présente, fier.

const S = SHOTS.S08;
const COUCHE = motDe('L08', 'couche');
const KM = motDe('L08', 'kilomètre');
/** forage : de la coupe jusqu'au cœur du sel, juste avant « couche » */
const FORAGE = [S.from + 2, COUCHE - 6];
/** la carotte remonte dans le train de tiges (0 → 0,8) */
const CAROTTE = [COUCHE - 4, KM + 10];
/** coupe franche vers le pont : la ligne « + DE 1 KM » a claqué (« kilomètre » + 4) et reste lisible 11 images */
export const COUPE_PONT = KM + 15;
/** départ du geste souleveCarotte (image locale 0) : sur « kilomètre » */
const GESTE = KM;
export const T8 = { couche: COUCHE, km: KM, coupePont: COUPE_PONT, geste: GESTE, forage: FORAGE[0], carotte: CAROTTE[0] };

/** coupe large en 3/4 (recul de la caméra conseillée : bateau entier, sel au-dessus des sous-titres), légère avancée */
const DIR_COUPE: [number, number, number] = [55, 34.5, 90];
function camCoupe(u: number): Cam {
  const k = 2.4 - 0.3 * lisse(u);
  const ty = -38 - 2 * lisse(u);
  return { pos: [8 + DIR_COUPE[0] * k, ty + DIR_COUPE[1] * k, 4 + DIR_COUPE[2] * k], target: [8, ty, 4], fov: 40 };
}
export function camS08(f: number): Cam {
  if (f < COUPE_PONT) {
    const c = camCoupe(borne((f - S.from) / (COUPE_PONT - S.from)));
    const t = (f - S.from) / 30;
    // la caméra vit : léger flottement
    return { ...c, pos: [c.pos[0] + 0.6 * Math.sin(t * 0.8), c.pos[1] + 0.4 * Math.sin(t * 1.1 + 1), c.pos[2]], roll: 0.2 * Math.sin(t * 0.6) };
  }
  return R.cameras.s08Pont(borne((f - COUPE_PONT) / (S.to - COUPE_PONT)));
}

/** S08 : tracé de la ligne « + DE 1 KM » (haut → bas de la couche de sel, projetés) ; hors champ après la coupe vers le pont */
export function ligneSelS08(f: number): PositionsLigne {
  if (f >= COUPE_PONT) return { points: [{ x: -600, y: -900 }, { x: -600, y: -700 }] };
  const cam = camS08(Math.max(f, S.from));
  const a = project(cam, R.sel.haut, W, H);
  const b = project(cam, R.sel.bas, W, H);
  return { points: [{ x: Math.round(a.x), y: Math.round(a.y) }, { x: Math.round(b.x), y: Math.round(b.y) }] };
}

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const pont = f >= COUPE_PONT;
  const forage = entre(f, FORAGE[0], FORAGE[1]);
  const carotte = pont ? 1 : 0.8 * entre(f, CAROTTE[0], CAROTTE[1]);
  return (
    <AbsoluteFill style={{ background: '#2f6fae' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_GROSPLANS_SOUSMER} frame={f} {...(pont ? R.ombres.s08Pont : R.ombres.s08Coupe)}>
        <CoupeFondMarin f={f} forage={forage} carotte={carotte} geologue={pont ? f - GESTE : undefined} />
      </Stage>
    </AbsoluteFill>
  );
};
