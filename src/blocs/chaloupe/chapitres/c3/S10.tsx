import React from 'react';
import { AbsoluteFill } from 'remotion';
import { wobble } from '../../../../anim/motion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Chaloupe, LOOK_MER_AUBE, Mer, PLACES_CHALOUPE, PLACES_VIDEES, pointMonde, poseChaloupe } from '../../decors/index';
import { Chale, FouleChaloupe } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { BonnetMondo } from './bonnet';
import { ACCROUPIS, CHARGE_ALLEGEE, placeVers } from './commun';
import { FORCE_AUBE } from './S09';

// S10 — L10 « Quelques heures de plus… et personne n'aurait eu à sauter. »
// Plan FIXE (seule la houle le fait respirer), lumière du matin. Les places vides le long du plat-bord, au premier
// plan ; le châle bleu d'une sœur plié sur le banc du milieu. Mondo est assis sur le banc vide des deux sœurs :
// il regarde le châle, sa lune monte saisir son bonnet par le pompon (dans le silence après « plus… »), le retire,
// puis il baisse la tête et la garde baissée. La musique s'est arrêtée : le plan le plus calme de la vidéo.

const S = SHOTS.S10;
const PLUS = motDe('L10', 'plus');
/** la lune monte vers le bonnet (en place à RETIRE + 5) */
const RETIRE = PLUS + 6;
const TENU = RETIRE + 5;
/** la lune redescend avec le bonnet */
const DESCEND = RETIRE + 12;
/** tête baissée (sur « personne ») */
const BAISSE = motDe('L10', 'personne') - 6;
export const T10 = { retire: RETIRE, tenu: TENU, baisse: BAISSE };

// plongée douce (≈ 29°) depuis l'avant tribord, à ≈ 4 m : le banc vide des sœurs au centre, Mondo au bout, le châle
// sur le banc ; quelques passagers immobiles au loin vers la poupe ; beaucoup de bois nu, soleil rasant
const CAM: Cam = { pos: [3.9, 2.55, 3.0], target: [0, -0.3, 0.3], fov: 44, bokeh: 0.4 };
function camS10(f: number): Cam {
  // plan fixe : une respiration à peine visible (la chaloupe flotte, la caméra aussi)
  const t = f / 30;
  return { ...CAM, pos: [CAM.pos[0], CAM.pos[1] + 0.025 * Math.sin(t * 0.8), CAM.pos[2]], roll: 0.35 * Math.sin(t * 0.8 + 0.5) };
}

const LOOK: Look = { ...LOOK_MER_AUBE, exposure: 0.95, sunIntensity: 3.0, saturation: 0.14, bloom: 0.34, vignette: 0.42 };
const REGLAGE = { force: FORCE_AUBE, charge: CHARGE_ALLEGEE };

/** Mondo sur le banc des deux sœurs (banc x = 0, tribord, leurs deux places vides), le châle posé à côté de lui. */
const PLACE_MONDO = { ...PLACES_CHALOUPE[3], z: 0.82 };
const PLACE_CHALE = PLACES_CHALOUPE[3];
const TAILLE_MONDO = 0.46;
// à la place de la sœur cadette (intérieure), à côté de Mondo
const CHALE_LOCAL: V3 = [PLACE_CHALE.x, PLACE_CHALE.y, 0.05];

/** plan calme : seuls quelques passagers immobiles au loin (vers la poupe) restent dans le champ */
const GARDES = [1, placeVers(-1.1, -0.28), placeVers(-2.2, 0.28), placeVers(-2.2, -0.28)];
const MASQUE = PLACES_CHALOUPE.map((_, i) => i).filter((i) => !GARDES.includes(i));
const ACTIONS: Partial<Record<number, ConsignePlace>> = {
  1: { action: 'teteBasse' },
  [placeVers(-1.1, 0.28)]: { action: 'assis', expr: 'resigne' },
  [placeVers(0, -0.28)]: { action: 'assis', expr: 'resigne' },
};

function propsMondo(f: number): MondoGuideProps {
  const pose = poseChaloupe({ f, ...REGLAGE });
  const r = (TAILLE_MONDO * 1.5) / 2;
  const centre = pointMonde([PLACE_MONDO.x, PLACE_MONDO.y + r + 0.02, PLACE_MONDO.z - 0.04], pose);
  const chale = pointMonde(CHALE_LOCAL, pose);
  const dessus: V3 = [centre[0], centre[1] + 3, centre[2]];
  return {
    f,
    cam: camS10,
    depuis: S.from,
    monde: { at: centre, taille: TAILLE_MONDO },
    retard: 0,
    verve: 0,
    lumiere: LUMIERE_MONDO.desert,
    expression: 'triste',
    gestes: [
      G.regarder({ debut: S.from, fin: RETIRE - 7, vers: chale, tete: 0.8 }),
      G.pointer({ a: RETIRE, fin: DESCEND, cible: dessus, portee: 1.35, grossit: 1, elan: 4, expression: 'triste' }),
      G.pencher({ debut: BAISSE, fin: S.to + 30, angle: 24, avance: 0.05, expression: 'triste' }),
    ],
  };
}

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  const pm = propsMondo(f);
  const pose = poseMondoGuide(pm);
  const tenu = Math.max(0, Math.min(1, (f - TENU + 2) / 3));
  const balance = wobble(f, DESCEND + 6, 9, 0.9, 1.6);
  return (
    <AbsoluteFill style={{ background: '#4c5f88' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} shadowSize={6} shadowCenter={[0, 0.5, 0]}>
        <Mer f={f} look="aube" force={FORCE_AUBE} centre={[0, -6]} />
        <Chaloupe f={f} {...REGLAGE} lisere={0.3}>
          <FouleChaloupe places={PLACES_CHALOUPE} f={f} vides={PLACES_VIDEES} masque={MASQUE} action={ACTIONS} humeur={0.7} roulis={1.2} />
          <Chale position={CHALE_LOCAL} yaw={Math.PI} f={f} />
        </Chaloupe>
        <MondoGuide {...pm} />
        <BonnetMondo pose={pose} tenu={tenu} balance={balance} />
      </Stage>
    </AbsoluteFill>
  );
};

