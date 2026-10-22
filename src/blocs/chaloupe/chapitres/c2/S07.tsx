import React from 'react';
import { SHOTS, motDe } from '../../timing';
import { LOOK_MER_NUIT, PLACES_CHALOUPE, pointMonde } from '../../decors/index';
import { FouleChaloupe, Plouf } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { LEVE_DEUX_CLES } from '../../../persos/Humain';
import { MERES, LueurLanterne, SceneChaloupe, Second, camBord, cl, pose, pres } from './commun';
import { EAU_NUIT, FORCE_NUIT } from './S05';
import { VICTIME } from './S06';

// S07 — « L'un d'eux, Frank, supplie : juste jusqu'au matin. Ses deux sœurs le suivent dans la mer. »
// A : gros plan de Frank (place 2), mains jointes, yeux levés vers Holmes, la lanterne chaude sur son visage ;
//     derrière lui, flous, ses deux sœurs.
// B : face à elles (caméra à 22°) : les deux sœurs se lèvent et se prennent la main au bord, dignes (Frank n'est plus là).
// C : l'eau noire contre la coque, des remous qui s'effacent, la lanterne qui tremble au-dessus (main hors champ).

export const S07_INSTANTS = {
  soeurs: motDe('L07', 'Ses') - 12,
  eau: motDe('L07', 'suivent') + 4,
};
const I = S07_INSTANTS;
/** déjà passés par-dessus bord avant Frank (« un par un ») */
const AVANT = [VICTIME, 10, 11];

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const p = pose(f, FORCE_NUIT);
  if (f < I.soeurs) {
    // A : gros plan de Frank. La caméra est entre les bancs, devant lui, presque à hauteur d'yeux (≈ 10°).
    const camP: [number, number, number] = [-5.6, 2.65, 0.84];
    const u = cl((f - SHOTS.S07.from) / (I.soeurs - SHOTS.S07.from));
    const cam = camBord(p, f, { pos: camP, cible: [-1.1, 1.3, 0.84], fov: 27, pos2: [-5.3, 2.6, 0.84], cible2: [-1.1, 1.32, 0.84], fov2: 25, focus: 4.5, bokeh: 5 }, u);
    const action: Partial<Record<number, ConsignePlace>> = {
      2: { action: 'supplie', de: SHOTS.S07.from - 20, expr: 'supplie', tourne: -25, regard: [-0.3, 0.6] },
      3: { action: 'assis', expr: 'resigne', regard: [0.4, 0.2] },
      4: { action: 'assis', expr: 'resigne', regard: [0.5, 0.2] },
    };
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={3}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.6} action={action} vides={AVANT} masque={[0, 1, 9, 32]} />
        <LueurLanterne f={f} position={[-1.9, 2.1, 0.45]} intensite={3} portee={2.8} tremble={0.4} />
      </SceneChaloupe>
    );
  }
  if (f < I.eau) {
    // B : les deux sœurs (places 3 et 4, banc du milieu) se lèvent main dans la main. Caméra face à elles, 22°.
    const camP: [number, number, number] = [-4.0, 2.3, 2.1];
    const cam = camBord(p, f, { pos: camP, cible: [0, 1.05, 0.56], fov: 48, pos2: [-3.8, 2.25, 2.05], cible2: [0, 1.1, 0.56], fov2: 45, focus: 4.3, bokeh: 2 }, cl((f - I.soeurs) / (I.eau - I.soeurs)));
    const de = I.soeurs - LEVE_DEUX_CLES.monte + 6;
    const action: Partial<Record<number, ConsignePlace>> = {
      3: { action: 'leveDeux', vers: 4, de, expr: 'resigne' },
      4: { action: 'leveDeux', vers: 3, de: de + 2, expr: 'resigne' },
    };
    [16, 17, 19, 22].forEach((i, k) => {
      if (!MERES.includes(i)) action[i] = { action: k % 2 ? 'cache' : 'detourne', de: de + 10 + 4 * k, cote: k % 2 ? 1 : -1 };
    });
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={5}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.65} action={action} vides={[...AVANT, 2]} masque={[0, 1]} />
        <LueurLanterne f={f} position={[-1.4, 2.4, 0.3]} intensite={3.5} portee={3.5} tremble={0.4} />
      </SceneChaloupe>
    );
  }
  // C : l'eau noire contre le bordé tribord, remous qui s'effacent, la lanterne qui tremble (anneau hors champ en haut)
  const camP: [number, number, number] = [0.5, 1.35, 4.6];
  const cam = camBord(p, f, { pos: camP, cible: [0.0, 1.0, 1.2], fov: 40, pos2: [0.45, 1.33, 4.4], focus: 2.6, bokeh: 2 }, cl((f - I.eau) / (SHOTS.S07.to - I.eau)));
  const r = pointMonde([0.1, 0, 2.15], p);
  return (
    <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={4}
      monde={<Plouf t={0.5 + 0.35 * cl((f - I.eau) / (SHOTS.S07.to - I.eau))} position={[r[0], 0, r[2]]} f={f} force={FORCE_NUIT} taille={1.2} />}>
      <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.6} vides={[...AVANT, 2, 3, 4]} masque={[0, ...pres(camP, 0.6)]} />
      <Second f={f} etat={{ mode: 'lanterne', de: I.eau - 40, tremble: 1 }} at={[-0.2, 0, 0.6]} yaw={0} intensite={1.6} />
      {/* la lanterne éclaire son visage par en dessous */}
      <pointLight position={[0.05, 1.35, 0.85]} color="#ffa654" intensity={3.2} distance={1.6} decay={1.5} />
    </SceneChaloupe>
  );
};
