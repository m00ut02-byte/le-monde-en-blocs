import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, project, shake, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { Humain, POUSSE } from '../../../persos/Humain';
import { Plateau } from '../../decors/Plateau';
import { Carriere, LOOK_CARRIERE, REPERES_CARRIERE as RC } from '../../decors/Carriere';
import { BlocPierre, Poussiere } from '../../objets';
import { CadreVisee, ETIQUETTE_CHUTE, EtiquettePosee, TEXTES, viser } from '../../habillage/ui';
import { motDe, SHOTS } from '../../timing';
import { camOrbite, H, RACCORD, W } from './commun';
import { APPOINT_FOSSE } from './S05';
import { LampeVisage } from '../LampeVisage';

// S06 — LE POIDS (L06 « 2 à 3 tonnes le bloc, en moyenne. ») : le gag.
// Raccord dans l'axe sur notre bloc : il est à la même place et à la même taille que sur la dernière image de S05 (le cadre de
// visée ne bouge pas, il clignote une demi-seconde et s'efface). Le bloc est maintenant au sol de la carrière ; un
// ouvrier SEUL tente de le pousser : il recule d'un pas, pousse sur « 2 à 3 », ses pieds patinent, le bloc ne bouge
// pas d'un pixel ; sur « tonnes » il glisse et finit la joue écrasée contre la pierre, au moment où l'étiquette
// « 2 À 3 TONNES » (surtitre « EN MOYENNE ») s'abat sur le bloc ; sur « en moyenne » il regarde la caméra, joues
// gonflées, cligne, puis toise le bloc pendant le silence qui suit.

const S = SHOTS.S06;
const Y_FOND = RC.niveaux.fond;
/**
 * Mise en place (tour 1 : c'est celle que le décor prévoyait, REPERES_CARRIERE.blocSol et cameras.s06). Le bloc est posé
 * sur le fond de la fosse ; l'ouvrier est à l'OUEST du bloc et pousse vers l'EST (vers la rampe), le soleil de la matinée
 * dans la figure. La caméra, au nord-est, regarde vers le SUD-OUEST : derrière eux le redan sud, À L'OMBRE, les gradins
 * au soleil et une bande de ciel. (Avant : caméra plein ouest, la paroi ouest en plein soleil plein cadre, 90 % de beige.)
 */
const BASE: V3 = [RC.blocSol.base[0], Y_FOND, RC.blocSol.base[2]];
const CENTRE: V3 = [BASE[0], BASE[1] + 0.5, BASE[2]];
const POUSSEUR: V3 = [BASE[0] - 0.5 - POUSSE.faceZ, Y_FOND, BASE[2]];
/** direction du regard de la caméra (degrés : 0 = vers le sud, −90 = vers l'ouest) */
const CAP = -38;
const RAD = (CAP * Math.PI) / 180;
/** point du sol à `droite` blocs à droite de l'image et `fond` blocs plus loin que notre bloc (repère de la caméra) */
const auSol = (droite: number, fond: number, y: number = Y_FOND): V3 => [BASE[0] - Math.cos(RAD) * droite + Math.sin(RAD) * fond, y, BASE[2] + Math.sin(RAD) * droite + Math.cos(RAD) * fond];

/**
 * Blocs en attente HORS CHAMP à gauche (au sud-est du sujet) : le soleil du sud-est couche leurs ombres vers le
 * nord-ouest, donc de gauche à droite en travers du premier plan (pas de tiers bas uni).
 */
const ATTENTE: { p: V3; lacet: number; variante: 'calcaire' | 'moyen'; cellule: V3; taille?: number }[] = [
  { p: auSol(-1.75, -1.6), lacet: 8, variante: 'calcaire', cellule: [3, 0, 1] },
  { p: auSol(-1.75, -1.6, Y_FOND + 1), lacet: -6, variante: 'moyen', cellule: [3, 1, 1] },
  { p: auSol(-1.7, -3.7), lacet: 22, variante: 'calcaire', cellule: [5, 0, 2] },
  { p: auSol(-1.75, -3.75, Y_FOND + 1), lacet: 10, variante: 'calcaire', cellule: [6, 1, 3] },
  { p: auSol(-3.0, -2.7), lacet: -12, variante: 'calcaire', cellule: [1, 0, 4] },
  { p: auSol(-3.0, -2.7, Y_FOND + 1), lacet: -3, variante: 'moyen', cellule: [2, 1, 6] },
  // éclats de taille épars au premier plan (flous : la profondeur de champ en fait des taches claires, chacune avec son ombre)
  { p: auSol(0.5, -2.2), lacet: 30, variante: 'moyen', cellule: [4, 0, 4], taille: 0.2 },
  { p: auSol(1.5, -3.1), lacet: -20, variante: 'calcaire', cellule: [7, 0, 2], taille: 0.15 },
  { p: auSol(0.1, -3.8), lacet: 12, variante: 'moyen', cellule: [8, 0, 5], taille: 0.24 },
  { p: auSol(1.0, -4.9), lacet: 50, variante: 'calcaire', cellule: [9, 0, 1], taille: 0.13 },
  { p: auSol(0.75, -5.9), lacet: -35, variante: 'moyen', cellule: [3, 0, 7], taille: 0.12 },
  { p: auSol(1.9, -1.4), lacet: 5, variante: 'calcaire', cellule: [5, 0, 8], taille: 0.17 },
  // tout près de la caméra : deux éclats très flous qui glissent au premier plan quand elle tourne (profondeur)
  // (placés à droite du cadre du raccord : ils n'entrent dans l'image qu'une fois le viseur parti)
  { p: auSol(1.4, -7.5), lacet: 20, variante: 'moyen', cellule: [2, 0, 2], taille: 0.13 },
  { p: auSol(1.85, -7.0), lacet: -30, variante: 'calcaire', cellule: [6, 0, 6], taille: 0.11 },
];

// ——— la partition (images GLOBALES) ———
/** il se jette contre le bloc dès la coupe : 28 images de pieds qui patinent avant la glissade (20 avant le tour 1) */
const POUSSEE = S.from + 8;
const TONNES = motDe('L06', 'tonnes');
const REGARD = motDe('L06', 'en');
const TOISE = motDe('L06', 'moyenne') + 15;
/** le pied part 4 images avant « tonnes » : la joue arrive sur la pierre pile sur le mot */
const GLISSE = TONNES - 4;
/** le cadre de visée du raccord : fixe 6 images, clignote 12 images, puis s'efface */
const VISEE_CLIGNOTE: [number, number] = [S.from + 6, S.from + 18];

export const S06_INSTANTS = { recule: S.from + 2, pousse: POUSSEE, glisse: GLISSE, joue: TONNES, etiquette: TONNES, regard: REGARD, grosPlan: REGARD - 2, toise: TOISE, viseeFin: VISEE_CLIGNOTE[1] };

// ——— caméra : depuis le nord-est, au ras du sol ; l'ouvrier, à droite, pousse vers la gauche de l'image ; elle ne s'arrête jamais ———
/** première image : le cadrage du raccord (le bloc exactement où S05 l'a laissé, même taille) */
const C_RACCORD: Cam = camOrbite(CENTRE, CAP, 1, RACCORD.distance, RACCORD.fov, RACCORD.decal, { bokeh: 1.2 });
/** le viseur parti, le cadre recule et glisse vers la droite : l'ouvrier ENTIER tient dans l'image, ses pieds qui patinent compris */
// (le sujet descend aussi dans l'image, au ras de la bande des sous-titres : plus de ciel en haut, moins de sol vide en bas)
// (tour 2 : plus serré, distance × 1,06 → × 0,88 puis × 0,8 : l'ouvrier passe de 30 % à près de 40 % de la largeur, moins de sable vide)
const C_GAG: Cam = camOrbite(CENTRE, CAP + 3, 1, RACCORD.distance * 0.88, RACCORD.fov, [0.72, 0.2], { bokeh: 1.4 });
const C_GAG2: Cam = camOrbite(CENTRE, CAP + 5, 1.1, RACCORD.distance * 0.8, RACCORD.fov, [0.74, 0.22], { bokeh: 1.4 });
/**
 * (Tour 2) COUPE FRANCHE vers un GROS PLAN sur le regard caméra (« en moyenne ») : le visage écrasé contre la pierre
 * passe de 19 % à près de la moitié de la largeur, le gag se lit sur un téléphone, et le plan gagne une coupe au milieu
 * du passage le plus calme de la vidéo. La caméra continue de pousser jusqu'à la coupe.
 */
const VISAGE: V3 = [BASE[0] - 0.78, Y_FOND + 1.0, BASE[2]];
const C_GROS: Cam = camOrbite(VISAGE, CAP + 6, 2, RACCORD.distance * 0.42, RACCORD.fov, [0.0, 0.0], { bokeh: 2.2 });
const C_GROS2: Cam = camOrbite(VISAGE, CAP + 9, 2.4, RACCORD.distance * 0.38, RACCORD.fov, [0.0, 0.0], { bokeh: 2.2 });
/** la coupe tombe 2 images avant « en » (l'attaque réelle du mot) */
const GROS_PLAN = REGARD - 2;

export function camS06(f: number): Cam {
  if (f >= GROS_PLAN) return camKeys(f, [[GROS_PLAN, C_GROS], [S.to, C_GROS2, E.linear]]);
  const base = camKeys(f, [[S.from, C_RACCORD], [S.from + 5, C_RACCORD], [POUSSEE + 2, C_GAG, E.inOut], [GROS_PLAN, C_GAG2, E.linear]]);
  // le choc de la joue et de l'étiquette : micro-secousse
  return shake(base, f, TONNES, 0.035, 10, 8);
}

export const PlanS06: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const l = f - S.from;
  const cam = camEssai ?? camS06(f);
  const cles = { recule: 2, pousse: POUSSEE - S.from, glisse: GLISSE - S.from, regard: REGARD - S.from, toise: TOISE - S.from };
  // l'étiquette s'abat sur le dessus du bloc, côté opposé à l'ouvrier (elle ne doit pas lui cacher le visage)
  // (tour 2 : ancre remontée de 1,1 à 1,34 bloc : l'étiquette ne touche plus les cheveux de l'ouvrier pendant le regard caméra)
  const ancre = project(cam, [BASE[0] + 0.62, BASE[1] + 1.34, BASE[2]], W, H);
  // dans le gros plan, elle reste lisible à une place fixe, en haut à gauche, au-dessus de la pierre
  const dessus = f >= GROS_PLAN ? { x: 330, y: 400 } : ancre;
  const pied: V3 = [BASE[0], Y_FOND + 0.04, BASE[2]];
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_CARRIERE} {...RC.ombres}>
        <Plateau />
        <Carriere notreBloc={false} />
        {/* (tour 2) appoint chaud vertical : l'ombre du fond de la fosse n'est plus bleue (elle se lisait comme de l'eau) */}
        <directionalLight {...APPOINT_FOSSE} />
        {/* (tour 2) une lampe chaude près de la caméra : le visage du gag était le plus sombre de la vidéo (luminance 48) */}
        {f >= GROS_PLAN ? (
          <LampeVisage de={[cam.pos[0], cam.pos[1] + 0.6, cam.pos[2]]} vers={VISAGE} intensite={13} angle={16} portee={12} />
        ) : (
          <LampeVisage de={[cam.pos[0], cam.pos[1] + 0.8, cam.pos[2]]} vers={VISAGE} intensite={30} angle={9} portee={18} />
        )}
        <BlocPierre notreBloc position={BASE} />
        {/* des blocs en attente, hors champ à gauche et au premier plan : leurs ombres longues strient le sol (pas de tiers bas uni) */}
        {ATTENTE.map((b, n) => (
          <BlocPierre key={n} position={b.p} rotation={[0, b.lacet, 0]} variante={b.variante} cellule={b.cellule} taille={b.taille} />
        ))}
        <Humain f={l} action="pousseBloc" tenue="ouvrier" graine="mer" at={POUSSEUR} yaw={90} tourne={48} cles={cles} />
        {/* le choc de l'étiquette : la poussière du sol saute autour du bloc */}
        <Poussiere f={f} origine={pied} depart={TONNES} anneau={0.5} quantite={64} taille={0.9} force={1.5} vie={24} sol={Y_FOND} graine={21} />
        <Poussiere f={f} origine={pied} depart={TONNES} anneau={0.5} quantite={18} taille={2.5} force={0.7} vie={28} voile={0.14} sol={Y_FOND} graine={22} />
      </Stage>

      <>
          <CadreVisee f={f} {...viser(cam, CENTRE)} debut={S.from} verrouillage={false} clignote={VISEE_CLIGNOTE} fin={VISEE_CLIGNOTE[1]} etiquette={TEXTES.notreBloc} etiquetteDebut={S.from - 10} />
          <EtiquettePosee f={f} x={dessus.x} y={dessus.y} lignes={TEXTES.S06.texte} surtitre={TEXTES.S06.surtitre} debut={TONNES - ETIQUETTE_CHUTE} px={5} />
      </>
    </AbsoluteFill>
  );
};
