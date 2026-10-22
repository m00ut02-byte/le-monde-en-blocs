import React from 'react';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { Humain, placePorteur } from '../../../persos/Humain';
import { imageMot } from '../../../marque';
import { Plateau, REPERES_PLATEAU } from '../../decors/Plateau';
import { Convoi, aCoupsConvoi, reperesConvoi } from '../../objets/Convoi';
import type { OptionsConvoi } from '../../objets/Convoi';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { APPOINT_SOL, LOOK_PISTE_SOIR } from '../c4/S09';
import { camCourbe, plus, sat, sm } from './commun';
import { LampeVisage } from '../LampeVisage';

// S10 — PAS DES ESCLAVES. Même équipe et même piste que S09 (convoi graine 'heros', 8 haleurs, notre bloc, soir doré).
// Plan rapproché sur l'homme de tête (D0), de trois quarts face, lent travelling à hauteur de visage, peu de profondeur
// de champ. « mobilisés » : l'à-coup ; « nourris » : le porteur (panier de pains coniques sur l'épaule) lui tend la jarre,
// il boit tête en arrière, s'essuie ; « pas des esclaves » : il se tourne vers la caméra, fier, hoche, reprend la corde.
// Tout est calé sur timing.ts (images GLOBALES).

const S = SHOTS.S10;
const P = REPERES_PLATEAU;
const L10 = ligne('L10');

// ——— les instants (mots) ———
export const MOBILISES = motDe('L10', 'mobilis');
export const NOURRIS = motDe('L10', 'nourris');
const PAS_DES = motDe('L10', 'pas');
export const ESCLAVES = motDe('L10', 'esclaves');
const FIN_ESCLAVES = imageMot(L10, 'esclaves', true);

/** premier à-coup, à cheval sur la coupe (coupe dans le mouvement, raccord avec la fin de S09) */
export const A_COUP_COUPE = S.from + 1;
/** il prend la jarre pile sur « nourris » */
// (tour 1 : tête en arrière 2 images de moins, le visage revient plus tôt)
// (tour 2 : il rend la jarre 8 images plus tôt : le regard fier tombe SUR « pas », la syllabe la plus forte de la phrase ;
// avant, à cet instant, il était de profil, yeux fermés, en train de rendre la jarre)
const CLES_BOIT = { prend: 10, boit: 13, finBoit: 18, essuie: 19, rend: 22 };
export const T_BOIT = NOURRIS - CLES_BOIT.prend;
export const BOIT = T_BOIT + CLES_BOIT.boit;
/** la tête se tourne vers la caméra sur « (pas) des », le hochement tombe sur « esclaves » */
export const T_FIER = T_BOIT + CLES_BOIT.rend;
// (tour 1 : le hochement tombe SUR « esclaves », 5 images plus tôt, et le sourire tient 12 images au lieu de 5)
const CLES_FIER = { tourne: 0, hoche: ESCLAVES - 3 - T_FIER, reprend: ESCLAVES + 13 - T_FIER };
export const HOCHE = T_FIER + CLES_FIER.hoche;
/** la file repart : à-coup juste après la phrase (ou plus tard si l'assemblage donne de l'air avant L11) */
export const REPRISE = Math.max(FIN_ESCLAVES + 4, S.to - 9);

/** lacet de la tête vers la caméra (elle est devant lui, sur sa gauche) */
const TOURNE = 13;

export const S10_CONVOI: OptionsConvoi = {
  // raccord avec S09 (c4/S09.tsx) : même piste, même équipe ; le traîneau repart d'où ses trois à-coups l'ont laissé
  de: [P.piste.axe, 0, 155.1], // (tour 2 : S09 a quatre à-coups au lieu de trois)
  vers: [P.piste.axe, 0, 126],
  aCoups: [A_COUP_COUPE, MOBILISES, REPRISE],
  haleurs: 8,
  detailles: 'tous',
  // pas de « ho… hisse » ici (c'était S09) : visage sérieux, dents serrées, il ne se retourne pas vers sa file
  meneur: false,
  ecartFiles: 1.5,
  boutLibre: 0.85,
  epaisseurCorde: 0.13,
  charge: 'notre',
  graine: 'heros',
  sequences: {
    D0: [
      // il se tourne vers l'extérieur (côté de sa corde, à l'est) : le porteur vient de là, face au soleil du soir
      { de: T_BOIT, action: 'boit', cles: CLES_BOIT },
      { de: T_FIER, action: 'fierte', tourne: TOURNE, cles: CLES_FIER },
      { de: T_FIER + CLES_FIER.reprend + 2, action: 'tireCorde' },
    ],
  },
};
export const A_COUPS_S10 = aCoupsConvoi(S10_CONVOI);

// ——— où se tient le héros pendant qu'il boit (point fixe du monde) ———
const HEROS = reperesConvoi(T_BOIT + 20, S10_CONVOI).haleurs.D0;
const ARRET: V3 = HEROS.pieds;
const CAP = reperesConvoi(T_BOIT + 20, S10_CONVOI).cap;
const PAS_CONVOI = S10_CONVOI.pas ?? 0.22;
/** le panier de pains est sur l'épaule du côté de la caméra */
const COTE_PANIER = -1;
/** le porteur se tient presque épaule contre épaule, tourné de trois quarts vers nous (120° au lieu de 95°) : on voit son visage */
// (tour 1 : 112° → 100° : une fente de ciel s'ouvre entre les deux corps, la jarre tendue s'y détache)
const PORTEUR = placePorteur({ at: ARRET, yaw: CAP }, HEROS.cote, COTE_PANIER, 100);
const CLES_PORTEUR = { arrive: T_BOIT + 5, tend: T_BOIT + 8, lache: T_BOIT + CLES_BOIT.prend, reprend: T_BOIT + CLES_BOIT.rend };

/** La caméra suit l'avance du héros sans ses saccades (il avance d'un cran par à-coup, vers le nord = −Z). */
function suivi(f: number): number {
  return PAS_CONVOI * (-(1 - sm(A_COUP_COUPE - 2, A_COUP_COUPE + 16, f)) - (1 - sm(MOBILISES - 3, MOBILISES + 18, f)) + sm(REPRISE - 1, REPRISE + 16, f));
}

/** Caméras clés, données par rapport aux pieds du héros : [px, py, pz, cx, cy, cz, focale]. */
const CLES_CAM: number[][] = [
  [-2.97, 0.72, -4.83, 0.05, 1.0, 0, 33], // rapproché, de trois quarts face, en contre-plongée : la tête sur le ciel du soir
  [-2.53, 0.74, -5.26, 0.15, 1.02, 0, 33],
  // (tour 2 : pendant qu'il boit, la caméra passe sur son côté — 35° de l'axe au lieu de 8° : la jarre est vue de profil,
  // à ses lèvres, et ne lui cache plus tout le visage)
  [-3.7, 0.86, -6.5, 0.5, 1.02, 0, 34], // on glisse en s'écartant : le porteur entre par la gauche, panier sur l'épaule
  [-3.4, 0.88, -6.4, 0.46, 1.04, 0, 34],
  [-1.09, 0.85, -5.3, 0.03, 1.18, 0, 32], // on resserre sur le regard fier
  [-0.99, 0.85, -5.1, 0.0, 1.18, 0, 32],
];
const T_CAM: number[] = [S.from, MOBILISES + 6, NOURRIS - 3, T_FIER - 3, ESCLAVES - 1, S.to];

export function camS10(f: number): Cam {
  const z = ARRET[2] - suivi(f);
  const ref: V3 = [ARRET[0], ARRET[1], z];
  const cles: Cam[] = CLES_CAM.map((c) => ({ pos: plus(ref, [c[0], c[1], c[2]]), target: plus(ref, [c[3], c[4], c[5]]), fov: c[6], bokeh: 2.2 }));
  // temps → abscisse de la courbe : chaque clé à son instant, passage doux
  let i = 0;
  while (i + 2 < T_CAM.length && f >= T_CAM[i + 1]) i++;
  const t = sat((f - T_CAM[i]) / (T_CAM[i + 1] - T_CAM[i]));
  const u = (i + t * t * (3 - 2 * t) * 0.5 + t * 0.5) / (T_CAM.length - 1);
  const cam = camCourbe(cles, u);
  // respiration de la caméra à l'épaule (très légère)
  const r = 0.012 * Math.sin(f * 0.21) + 0.008 * Math.sin(f * 0.13 + 1.2);
  return { ...cam, pos: [cam.pos[0], cam.pos[1] + r, cam.pos[2]], target: [cam.target[0] + 0.5 * r, cam.target[1] + 0.6 * r, cam.target[2]] };
}

/** Le soir doré de S09 (même brume de poussière resserrée : le fond se perd, l'équipe s'en détache). */
// (tour 1 : le même réglage que S09 — ambiance réchauffée, saturation 0,17, brume moins dense : la piste n'est plus « de la neige »)
const LOOK: Look = LOOK_PISTE_SOIR;

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  return (
    <>
      <Stage width={W} height={H} cam={cam} look={LOOK} shadowSize={15} shadowCenter={[ARRET[0], 0, ARRET[2] + 3]} frame={f}>
        <Plateau />
        {/* appoint chaud vertical, sans ombre (le même qu'en S09) : le sol n'est plus blanc rosé à ombres lavande */}
        <directionalLight {...APPOINT_SOL} />
        <Convoi f={f} {...S10_CONVOI} />
        <Humain f={f} action="porteur" tenue="ouvrier" graine="porteur" physique="mer" taille={0.94} at={PORTEUR.at} yaw={PORTEUR.yaw} cote={COTE_PANIER} cles={CLES_PORTEUR} />
        {/* contre-jour doré : une lampe chaude près de la caméra rattrape les visages */}
        {/* (tour 2 : 5 → 9, plus neutre : le visage du regard fier était à 55 de luminance et virait au rouge brique) */}
        <pointLight position={[cam.pos[0] + 0.6, cam.pos[1] + 0.9, cam.pos[2] - 0.2]} color="#fff0dc" intensity={9} distance={15} decay={1.25} />
        {/* (tour 2) et un projecteur étroit sur le visage et le torse du héros : la peau reste brune, plus rouge brique */}
        <LampeVisage de={[cam.pos[0], cam.pos[1] + 0.7, cam.pos[2]]} vers={[cam.target[0], cam.target[1] + 0.3, cam.target[2]]} intensite={15} angle={20} portee={16} couleur="#fff2e4" />
      </Stage>
    </>
  );
};
