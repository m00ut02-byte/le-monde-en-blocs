import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, dist, shake, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { AssiseTravail } from '../../decors/Pyramide';
import { FileSilhouettes, SILHOUETTE_VITESSE } from '../../../persos/Silhouettes';
import type { TypeSilhouette } from '../../../persos/Silhouettes';
import { Convoi, instantsConvoi, reperesConvoi } from '../../objets/Convoi';
import type { OptionsConvoi } from '../../objets/Convoi';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { LOOK_C1, R, TOC_S01, Y, cadrer, celluleLogement, mel, mel3, sat } from './commun';

// S01 — L'ACCROCHE. Sur l'assise de travail à l'aube : un bloc glisse déjà sur son traîneau vers le logement vide,
// les leviers le poussent, il se cale sur « posé » (le « toc » : écrasement, rebond, poussière, secousse), puis la
// caméra recule et s'élève d'un seul geste sur « toutes les 2 minutes » : le bord de la terrasse, l'arête en gradins,
// les autres équipes. Mondo, en place dès l'image 0, dit la phrase, pointe le logement sur « bloc », rebondit au « toc ».

const PLAN = SHOTS.S01;
const L = R.logementCentral;
const VIDE = R.central;
/** logements vides du décor (même tableau à chaque image : le décor ne se reconstruit pas) */
const VIDES = [VIDE];

// ——— le minutage (tout vient des mots) ———
const TOC = TOC_S01;
const BLOC = motDe('L01', 'bloc');
/** le recul part 13 images après le « toc » : la poussière a le temps de jaillir avant l'envol */
const RECUL = motDe('L01', 'toutes') + 4;
/** dernier à-coup possible avant que les leviers ne mordent (pose à deux poussées : « ho… hisse ») */
const DERNIER = TOC - 25;
/**
 * (Tour 2) un à-coup toutes les 13 ou 14 images, le PREMIER À L'IMAGE 2 : l'équipe s'arc-boute, le traîneau saute d'un
 * cran, la poussière jaillit et le « han » s'entend dès le premier dixième de seconde (avant : le premier à-coup était
 * en cours à l'image 0, donc presque fini, et rien ne bougeait fort avant l'image 10).
 */
const A_COUPS = [PLAN.from + 2, PLAN.from + 16, PLAN.from + 30, PLAN.from + 43, DERNIER];

// ——— notre équipe ———
export const S01_NOTRE: OptionsConvoi = {
  de: L.approche,
  vers: L.arret,
  ancre: 'arrivee',
  aCoups: A_COUPS,
  pas: 0.34,
  haleurs: 8,
  detailles: ['G3', 'D3'], // les deux haleurs les plus proches du bloc
  leviersDetailles: 1, // et un homme au levier
  celluleBloc: celluleLogement(VIDE),
  pose: { logement: L.sol, impact: TOC, poussiere: 2 },
  degage: TOC + 15,
  graine: 'equipe1',
  contreJour: 0.25,
};
export const INSTANTS_S01 = instantsConvoi(S01_NOTRE);

// ——— les autres équipes de la terrasse, découvertes par le recul (le débit est celui de tout le chantier) ———
const AUTRES: OptionsConvoi[] = [
  // un bloc arrive par le milieu de la terrasse ; un traîneau vide repart (placés pour que Mondo ne passe devant personne)
  { de: [2, Y, -46], vers: [40, Y, -46], premier: 6, periode: 30, detailles: 'aucun', loin: true, graine: 'autre1', contreJour: 0.3 },
  { de: [30, Y, -41], vers: [2, Y, -41], premier: 18, periode: 34, detailles: 'aucun', loin: true, charge: false, graine: 'autre2', contreJour: 0.3 },
  // « une autre arrive » : l'équipe suivante entre dans le couloir ; son homme de tête reste derrière nos hommes au levier
  { de: [0, Y, R.couloir.zAxe], vers: [L.arret[0] - 4.2, Y, R.couloir.zAxe], ancre: 'tete', aCoups: [TOC - 20, TOC + 8, TOC + 34], pas: 0.3, detailles: 'aucun', graine: 'autre3', contreJour: 0.3 },
];

// ——— des porteurs passent au premier plan, hors champ à droite : leurs ombres longues strient la terrasse sous le bloc ———
// (soleil à l'est-sud-est : les ombres filent vers l'ouest-nord-ouest, huit à neuf blocs de long). Ils ne sont plus
// dessinés à partir du recul : la caméra s'envole juste au-dessus d'eux.
const PORTEURS = { de: [31.6, Y, -49.9] as V3, vers: [36.7, Y, -49.3] as V3, n: 4, types: ['panier', 'marcheur', 'jarre', 'marcheur'] as TypeSilhouette[] };

// ——— la caméra ———
// Image 0 : à hauteur du bloc, presque de face (le hook est sur du ciel) : Mondo, le bloc, le logement sombre.
// Tant que le sous-titre d'accroche est à l'écran, l'action reste au-dessus de sa bande. Dès qu'il s'efface (« environ »),
// la caméra monte comme une grue et tourne vers l'est : le logement reste à droite du bloc, l'action descend SOUS Mondo
// (les hommes au levier entrent par la gauche et passent sous lui en quelques images). Recul : d'un seul geste elle sort au-dessus du
// vide, au nord-est, et se retourne vers le coin : l'arête en gradins plonge entre une face au soleil et une face à l'ombre.
/** fin du sous-titre d'accroche « LA GRANDE PYRAMIDE / C'EST » : la grue peut partir */
const GRUE = motDe('L01', 'environ');
// Première seconde : les deux cadrages visent le MÊME point fixe du monde (là où sera le bloc à la fin de l'approche) :
// la caméra avance, et le bloc, lui, glisse vraiment à l'écran par à-coups (vers la droite) en grossissant d'un tiers.
const POINT_APPROCHE = reperesConvoi(GRUE - 4, S01_NOTRE).bloc;
// (tour 2 : nettement plus près — distance 14,5 → 10,8 puis 10,7 → 8,8 : le bloc passe de 22 % à 26 % puis 32 % de la
// largeur, le dallage vide du bas n'occupe plus 42 % de l'image, et le bloc traverse vraiment l'écran vers la droite)
const CAM_0 = cadrer(POINT_APPROCHE, [860, 990], 10, 4, 10.8, 36, 1);
const CAM_APPROCHE = cadrer(POINT_APPROCHE, [650, 995], 7, 4, 8.8, 36, 1);
const CAM_GRUE = cadrer(L.centre, [815, 1385], -39, 12.5, 11.8, 40, 0.8);
const CAM_TOC = cadrer(L.centre, [800, 1385], -42, 13, 11.5, 40, 0.8);
const CAM_TENUE = cadrer(L.centre, [790, 1375], -44, 13, 11.9, 40, 0.6);
const CAM_RECUL: Cam = { pos: [120, 101, -90], target: [48, 79, -57], fov: 46 };
/** le recul part vite (le souffle) et ralentit jusqu'à la coupe, sans jamais s'arrêter */
const elanRecul = (t: number) => 1 - Math.pow(1 - Math.pow(t, 1.3), 2.3);
export function camS01(f: number): Cam {
  let cam: Cam;
  if (f <= RECUL) {
    cam = camKeys(f, [
      [PLAN.from, CAM_0],
      [GRUE - 4, CAM_APPROCHE, E.linear],
      [INSTANTS_S01.pose!.arretAuBord, CAM_GRUE, E.inOut],
      [TOC - 2, CAM_TOC, E.out],
      [RECUL, CAM_TENUE, E.linear],
    ]);
  } else {
    // la hauteur prend de l'avance : la caméra passe AU-DESSUS de l'équipe avant de filer vers le nord-est
    const u = elanRecul((f - RECUL) / (PLAN.to - RECUL));
    const uy = 1 - Math.pow(1 - u, 3);
    const a = CAM_TENUE, b = CAM_RECUL;
    cam = {
      pos: [mel(a.pos[0], b.pos[0], u), mel(a.pos[1], b.pos[1], uy), mel(a.pos[2], b.pos[2], u)],
      target: mel3(a.target, b.target, u),
      fov: mel(a.fov, b.fov, u),
      bokeh: mel(a.bokeh ?? 0, 0, sat(u * 4)),
      focus: mel(dist(a.pos, a.target), dist(b.pos, b.target), u),
    };
  }
  // (tour 2 : secousse presque doublée, 0,085 → 0,15 : l'impact doit se SENTIR sans le son)
  return shake(cam, f, TOC, 0.15, 10, 8);
}

// ——— Mondo ———
// En place dès l'image 0, à gauche sous le hook. Il dit la phrase ; UN geste : sur « bloc » sa lune file pointer le
// logement vide ; au « toc » il rebondit (surpris puis joie). Accroché à l'écran pendant le recul, il disparaît à la coupe.
const L01 = ligne('L01');
// (tour 1 : un quart de la largeur au lieu d'un cinquième ; sa lune va plus loin et grossit, elle montre le logement)
// (tour 2 : entre l'homme au levier et le bloc, plus haut : il ne cache plus le visage de l'homme au levier)
const ECRAN_MONDO = { x: 345, y: 835, largeur: 225, sol: R.yRangee, tailleMax: 0.9 };
const GESTES_MONDO = [G.pointer({ a: BLOC - 2, fin: TOC + 1, cible: L.centre, portee: 3.2, grossit: 1.6 }), G.rebondir({ a: TOC })];
export function mondoS01(f: number, cam: (f: number) => Cam): MondoGuideProps {
  // (tour 2) au « toc », sa bouche fait « O » pendant 7 images : la bouche de la voix (un trait plat dans la pause après
  // « posé ») écrasait l'expression « surpris » du rebond
  const parole = f >= TOC && f < TOC + 7 ? (3 as const) : undefined;
  return { f, cam, depuis: PLAN.from, ecran: ECRAN_MONDO, voix: L01, lumiere: LUMIERE_MONDO.desert, gestes: GESTES_MONDO, parole };
}

export const PlanS01: React.FC<{ f: number; camForcee?: Cam }> = ({ f, camForcee }) => {
  const camAt = camForcee ? () => camForcee : camS01;
  const cam = camAt(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_C1} shadowSize={Math.max(13, Math.min(90, dist(cam.pos, cam.target) * 1.05))} frame={f}>
        <AssiseTravail cote="est" vides={VIDES} />
        {/* (tour 2) le bloc calé reste un ton plus clair jusqu'au recul (éclair de 3 images à l'impact) : l'œil ne perd plus le héros dans la rangée */}
        <Convoi f={f} {...S01_NOTRE} teinteBloc={f < TOC ? undefined : f < TOC + 3 ? 1.24 : f < RECUL + 12 ? 1.1 : undefined} />
        {AUTRES.map((c, i) => (
          <Convoi key={i} f={f} {...c} />
        ))}
        {f < RECUL ? <FileSilhouettes f={f} de={PORTEURS.de} vers={PORTEURS.vers} n={PORTEURS.n} type={PORTEURS.types} yaw={90} glisse={(f - PLAN.from) * SILHOUETTE_VITESSE} decalage={5} graine="porteurs1" contreJour={0.2} /> : null}
        <MondoGuide {...mondoS01(f, camAt)} />
      </Stage>
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
const im = (s: number) => Math.round(s * 30);
/** premier appui des hommes au levier pour la pose (image) */
const APPUI_LEVIER = Math.min(...INSTANTS_S01.appuisLeviers.flat().filter((a) => a >= INSTANTS_S01.pose!.leviers));
export const CUES_S01: Cue[] = [
  { id: 's01_ambiance', image: PLAN.from, son: 'ambiance_chantier', note: 'fond très bas, en boucle jusqu’à la fin de S02' },
  { id: 's01_vent', image: PLAN.from, son: 'vent_sable', note: 'fond, en boucle jusqu’à la fin de S02' },
  ...INSTANTS_S01.aCoups.filter((a) => a >= PLAN.from).flatMap((a, i): Cue[] => [
    // (tour 2) le PREMIER à-coup (image 2) est le premier son de la vidéo, avant la voix : le mixage le relève (règles s01_han0 / s01_racle0)
    { id: `s01_racle${i}`, image: a, son: 'traineau_racle_a', note: 'à-coup : le traîneau racle la terrasse' },
    { id: `s01_han${i}`, image: a, son: i % 2 ? 'han_equipe_b' : 'han_equipe_a', note: 'à-coup : l’équipe' },
  ]),
  { id: 's01_leviers', image: APPUI_LEVIER - im(sons.levier_craque.repere_s.craquement), son: 'levier_craque', note: 'l’homme au levier s’abat sur sa poutre : le craquement du fichier tombe sur son appui' },
  { id: 's01_glisse', image: TOC - im(sons.glisse_bloc.duree_s), son: 'glisse_bloc', note: 'finit pile sur le toc' },
  { id: 's01_toc', image: TOC, son: 'toc_a', note: 'LEITMOTIV : le bloc se cale sur « posé »' },
  { id: 's01_souffle', image: TOC + 1, son: 'souffle_poussiere', note: 'la gerbe de poussière (renfort du toc)' },
  { id: 's01_eclats', image: TOC + 3, son: 'eclats_pierre', gain_db: -10, note: 'éclats qui retombent, léger' },
  { id: 's01_recul', image: RECUL - 3, son: 'whoosh_recul', note: 'la caméra recule et s’élève' },
  { id: 's01_degage', image: INSTANTS_S01.degage ?? TOC + 15, son: 'bois_frotte', note: 'le traîneau vide repart' },
];
