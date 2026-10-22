import React from 'react';
import { random } from 'remotion';
import { Box, Joint, squash } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { blinkAt, noise } from '../../../anim/motion';
import { LUNE, PAVES, RAYON, peauPave, texLune } from './corps';
import { PIGMENTS, Tons } from './palette';
import type { Cran, Expression, Paupiere, Parole } from './visage';

// « Mondo », la mascotte du Monde en Blocs : une petite planète en blocs avec un grand visage en pixels,
// et sa lune carrée — le signe qui n'appartient qu'à elle. La lune est aussi sa « main » de narrateur :
// elle pointe, se pose sur un chiffre, sursaute comme un point d'exclamation (prop `luneAt`).
// Composant 3D à poser dans un <Stage> du kit (ou le <Studio> de la marque). Fonction pure de l'image f.
//
// Repères : elle regarde vers +Z quand rot = [0, 0, 0] ; `at` = le point au sol sous elle ;
// taille 1 = 1,5 bloc de diamètre (24 pixels-planète de 1/16 de bloc).

/** Taille d'un pixel-planète en blocs du monde. */
export const PX = 0.0625;

export type VieMascotte = {
  /** étirement vertical de la respiration (1 = repos) */
  souffle: number;
  /** flottement vertical, en blocs */
  flotte: number;
  /** petits mouvements de tête, en degrés */
  lacet: number;
  roulis: number;
  tangage: number;
  paupiere: Paupiere;
  gx: Cran;
  gy: Cran;
};

const REGARDS: [Cran, Cran][] = [[-1, 0], [1, 0], [0, -1], [1, -1], [-1, -1], [0, 1]];
const PERIODE_REGARD = 46;

/** Regard « de vie » : la plupart du temps vers nous, parfois un coup d'œil ailleurs. */
function regardAuto(k: number, graine: string): [Cran, Cran] {
  const r = random(`${graine}:regard:${k}`);
  if (k <= 0 || r < 0.55) return [0, 0];
  return REGARDS[Math.floor(random(`${graine}:dir:${k}`) * REGARDS.length)];
}

/** Petit mouvement de vie permanent : respiration, flottement, clignements, regards. */
export function vieMascotte(f: number, graine = 'mondo'): VieMascotte {
  const souffle = 1 + 0.028 * Math.sin((2 * Math.PI * f) / 70);
  const flotte = 0.07 * Math.sin((2 * Math.PI * (f + 12)) / 92);
  // clignements : un toutes les ~2,7 s, irréguliers, parfois doublés
  let ouverture = 1;
  for (let k = Math.max(0, Math.floor(f / 80) - 1); k <= Math.floor(f / 80) + 1; k++) {
    const t = 26 + k * 80 + Math.floor(random(`${graine}:clin:${k}`) * 34);
    ouverture = Math.min(ouverture, blinkAt(f, t));
    if (random(`${graine}:double:${k}`) > 0.7) ouverture = Math.min(ouverture, blinkAt(f, t + 9));
  }
  const paupiere: Paupiere = ouverture > 0.75 ? 0 : ouverture > 0.3 ? 1 : 2;
  // regards : sauts nets (pas de glissement), la tête suit avec un petit retard amorti
  const k = Math.floor(f / PERIODE_REGARD);
  const [gx, gy] = regardAuto(k, graine);
  const [px, py] = regardAuto(k - 1, graine);
  const u = Math.min(1, (f - k * PERIODE_REGARD) / 9);
  const suit = 1 - Math.pow(1 - u, 3) + 0.25 * Math.sin(u * Math.PI) * (1 - u);
  const lacet = (px + (gx - px) * suit) * 7 + 2.2 * noise(`${graine}l`, f / 45);
  const tangage = (py + (gy - py) * suit) * 5 + 1.4 * noise(`${graine}t`, f / 52);
  const roulis = 2.2 * Math.sin((2 * Math.PI * (f + 30)) / 140) + 1.2 * noise(`${graine}r`, f / 60);
  return { souffle, flotte, lacet, roulis, tangage, paupiere, gx, gy };
}

/**
 * La place de la lune au repos (pixels-planète, relative au centre) : à cheval sur le bord haut-droit,
 * devant la planète — elle se détache sur le bleu, jamais devant un œil.
 */
export const LUNE_MAISON: V3 = [9.6, 8.8, 10.6];

/** Inclinaison de l'orbite : le passage de devant se fait AU-DESSUS du front, jamais devant les yeux. */
const ORBITE_PENCHE = 38;

/**
 * Position de la lune sur son orbite (pixels-planète, relative au centre) pour un angle en degrés :
 * 0° = à droite de l'écran, 90° = devant, au-dessus du front, 180° = à gauche, 270° = derrière, en bas.
 */
export function orbiteLune(angle: number, rayon = 17): V3 {
  const a = (angle * Math.PI) / 180, t = (ORBITE_PENCHE * Math.PI) / 180;
  return [rayon * Math.cos(a), rayon * Math.sin(a) * Math.sin(t), rayon * Math.sin(a) * Math.cos(t)];
}

export type MascotteProps = {
  /** image locale : anime la respiration, les clignements, les regards et la lune */
  f: number;
  expression?: Expression;
  /** point au sol sous la mascotte */
  at?: V3;
  /** orientation supplémentaire en degrés : [tangage, lacet, roulis] */
  rot?: V3;
  taille?: number;
  /** hauteur du bas de la planète au-dessus du sol, en blocs (elle flotte) */
  hauteur?: number;
  /** écrasement/étirement en plus de la respiration (1 = repos, 0,7 = écrasée, 1,2 = étirée) */
  ecrase?: number;
  /** pivot de l'écrasement : le centre (en l'air) ou le bas (posée, à l'impact) */
  appui?: 'centre' | 'bas';
  /** regard imposé (sinon regard de vie) */
  regard?: [Cran, Cran];
  paupiere?: Paupiere;
  /** joues roses (par défaut : seulement pour « joie ») */
  joues?: boolean;
  /** bouche de parole : 0 fermée, 1 entrouverte, 2 ouverte, 3 « o » (remplace la bouche de l'expression) */
  parole?: Parole;
  /** false = pas de clignement, de regard ni de flottement automatiques (pose tenue d'un logo) */
  vie?: boolean;
  /** lune : false = sans ; true = à sa place (elle flotte) ; nombre = position sur son orbite, en degrés */
  lune?: boolean | number;
  /** position imposée de la lune, en pixels-planète depuis le centre (la « main » du narrateur) */
  luneAt?: V3;
  /** décalage de la lune (pour la faire sursauter), en blocs */
  luneDecal?: V3;
  /** orientation de la lune en degrés (sinon elle se dandine doucement) */
  luneRot?: V3;
  graine?: string;
  /** jeu de tons (par défaut les pigments de la version 3D) */
  tons?: Tons;
};

export const Mascotte: React.FC<MascotteProps> = ({
  f,
  expression = 'neutre',
  at = [0, 0, 0],
  rot = [0, 0, 0],
  taille = 1,
  hauteur = 0.35,
  ecrase = 1,
  appui = 'centre',
  regard,
  paupiere,
  joues,
  parole,
  vie = true,
  lune = true,
  luneAt,
  luneDecal = [0, 0, 0],
  luneRot,
  graine = 'mondo',
  tons = PIGMENTS,
}) => {
  const v = vieMascotte(f, graine);
  const gx = regard ? regard[0] : vie ? v.gx : 0;
  const gy = regard ? regard[1] : vie ? v.gy : 0;
  const pau = paupiere ?? (vie ? v.paupiere : 0);
  const etat = { expression, gx, gy, paupiere: pau, joues: joues ?? expression === 'joie', parole };
  const R = RAYON * PX;
  const sq = squash(ecrase * v.souffle);
  const lacet = vie ? v.lacet : 0, tangage = vie ? v.tangage : 0, roulis = vie ? v.roulis : 0;
  // la lune : à sa place (elle flotte un peu, à contretemps du corps), sur son orbite, ou là où on la pose
  const derive: V3 = vie ? [0.5 * Math.sin((2 * Math.PI * (f + 20)) / 110), 0.8 * Math.sin((2 * Math.PI * (f + 47)) / 76), 0] : [0, 0, 0];
  const pl: V3 = luneAt ?? (typeof lune === 'number' ? orbiteLune(lune) : [LUNE_MAISON[0] + derive[0], LUNE_MAISON[1] + derive[1], LUNE_MAISON[2]]);
  const rl: V3 = luneRot ?? [-10 + 4 * Math.sin((2 * Math.PI * f) / 90), -22 + 8 * Math.sin((2 * Math.PI * (f + 15)) / 130), 9];
  const peauLune = texLune(tons);
  return (
    <Joint at={at} rot={[0, rot[1], 0]} scale={taille}>
      <Joint at={[0, hauteur + (vie ? v.flotte : 0) + R, 0]} rot={[rot[0], 0, rot[2]]}>
        {/* le corps : écrasement autour du centre (en l'air) ou du bas (à l'impact) */}
        <Joint at={[0, appui === 'bas' ? -R : 0, 0]} scale={sq}>
          <Joint at={[0, appui === 'bas' ? R : 0, 0]} rot={[tangage, lacet, roulis]}>
            <group scale={PX}>
              {PAVES.map((p, i) => (
                <Box key={i} size={p.taille} at={p.centre} skin={peauPave(i, etat, tons)} />
              ))}
            </group>
          </Joint>
        </Joint>
        {lune === false ? null : (
          <Joint at={[pl[0] * PX + luneDecal[0], pl[1] * PX + luneDecal[1], pl[2] * PX + luneDecal[2]]} rot={rl}>
            <Box size={[LUNE * PX, LUNE * PX, LUNE * PX]} skin={peauLune} />
          </Joint>
        )}
      </Joint>
    </Joint>
  );
};
