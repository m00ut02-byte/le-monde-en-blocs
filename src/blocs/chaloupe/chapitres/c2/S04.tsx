import React from 'react';
import { SHOTS, motDe } from '../../timing';
import { LOOK_MER_TEMPETE, PLACES_CHALOUPE, pointMonde } from '../../decors/index';
import { FouleChaloupe } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { SceneChaloupe, Second, LueurLanterne, camBord, cl, degage, pose, lerp, ss } from './commun';
import { Ecope } from '../../objets/index';
import { ECOPE_PERIODE, ecopeLance } from '../../../persos/Humain';

// S04 — « La mer grossit. La chaloupe prend l'eau. On écope avec les mains, avec les chapeaux. »
// A : de l'extérieur, au ras de l'eau, la chaloupe surchargée dans la tempête, une vague passe par-dessus le plat-bord.
// B : « prend l'eau » : gros plan du filet d'eau entre deux bordages, le niveau monte au fond, des pieds dans l'eau.
// C : « On écope » : face aux passagers (caméra à 25°), mains et chapeaux qui rejettent l'eau, visages de peur.

const FORCE = 1;
export const S04_INSTANTS = {
  vague: motDe('L04', 'grossit') - 4,
  fuite: motDe('L04', 'prend') - 3,
  ecope: motDe('L04', 'écope') - 4,
  chapeaux: motDe('L04', 'chapeaux'),
};
const I = S04_INSTANTS;
/** écopeurs du banc x = −1,1 : place, geste, décalage (images) */
const ECOPE_C: [number, 'ecope' | 'ecopeChapeau', number][] = [[15, 'ecopeChapeau', 0], [16, 'ecope', 9], [17, 'ecopeChapeau', 4], [2, 'ecope', 14]];


export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const p = pose(f, FORCE);
  const eau = lerp(0.12, 0.42, ss(I.fuite - 6, SHOTS.S04.to, f));
  const sous = f < I.fuite ? 'A' : f < I.ecope ? 'B' : 'C';
  const vague = cl((f - I.vague) / 32);

  if (sous === 'A') {
    // extérieur : la chaloupe (proue au nord) vue de trois quarts tribord-arrière, au ras des crêtes ; lent travelling
    const u = cl((f - SHOTS.S04.from) / (I.fuite - SHOTS.S04.from));
    const c = pointMonde([0.2, 0.7, 0], p);
    const cam = {
      pos: [lerp(5.4, 4.6, u), 2.0 + 0.25 * Math.sin(f * 0.05), lerp(6.6, 5.6, u)] as [number, number, number],
      target: [c[0] * 0.5, c[1] * 0.5 + 0.35, c[2] * 0.5] as [number, number, number],
      fov: 46,
    };
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_TEMPETE} lookMer="tempete" force={FORCE} pluie={1} eauDedans={eau} vague={vague} ombres={9}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.85} masque={[0]} />
        <Second f={f} etat={{ mode: 'assis', de: SHOTS.S04.from }} />
      </SceneChaloupe>
    );
  }
  if (sous === 'B') {
    // le filet d'eau entre deux bordages (bâbord), vu de l'intérieur, sans personne devant ; l'eau monte au fond
    const camP: [number, number, number] = [-0.5, 1.6, 0.4];
    const cam = camBord(p, f, { pos: camP, cible: [0.62, 0.35, -1.0], fov: 42, pos2: [-0.4, 1.5, 0.3], focus: 2.2, bokeh: 3 }, cl((f - I.fuite) / (I.ecope - I.fuite)));
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_TEMPETE} lookMer="tempete" force={FORCE} pluie={1} eauDedans={eau} fuite={1} ombres={4}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.85} enfants={false} masque={[0, ...degage(camP, [[0.62, 0, -1.0]], 1.4, [], 2.6)]} />
        <LueurLanterne f={f} position={[-0.6, 2.2, -0.3]} intensite={3} portee={4} tremble={0.5} />
      </SceneChaloupe>
    );
  }
  // C : on écope. Face au banc x = −1,1 (Frank, 15, 16, 17), à 3,5 m, presque à hauteur d'yeux ; rien devant eux.
  const u = cl((f - I.ecope) / (SHOTS.S04.to - I.ecope));
  const camP: [number, number, number] = [-4.7, 1.95, 0.05];
  const cam = camBord(p, f, { pos: camP, cible: [-1.1, 0.8, 0.0], fov: 52, pos2: [-4.45, 1.9, 0.05], cible2: [-1.1, 0.82, 0.0], fov2: 49 }, u);
  const action: Partial<Record<number, ConsignePlace>> = {};
  const jets: React.ReactNode[] = [];
  ECOPE_C.forEach(([i, a, d]) => {
    const q = PLACES_CHALOUPE[i];
    const cote = q.z >= 0 ? 1 : -1;
    const de = I.ecope - 18 + d;
    action[i] = { action: a, de, cote, expr: 'peur' };
    // giclée blanche par-dessus le plat-bord, calée sur chaque jet du geste
    const lf = f - de - ecopeLance(0);
    const t = lf >= 0 ? (lf % ECOPE_PERIODE) / 21 : -1;
    jets.push(<Ecope key={i} t={t} position={[q.x - 0.15, 1.15, cote * 0.95]} direction={cote > 0 ? 0 : Math.PI} portee={1.3} quantite={1.6} />);
  });
  return (
    <SceneChaloupe f={f} cam={cam} look={LOOK_MER_TEMPETE} lookMer="tempete" force={FORCE} pluie={1} eauDedans={eau} fuite={0.6} ombres={6}>
      <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.9} action={action} enfants={false} masque={[0, ...degage(camP, [[-1.1, 0, -0.84], [-1.1, 0, 0], [-1.1, 0, 0.84]], 0.55)]} />
      {jets}
      <LueurLanterne f={f} position={[-2.6, 2.3, 0.2]} intensite={4} portee={4} tremble={0.5} />
    </SceneChaloupe>
  );
};
