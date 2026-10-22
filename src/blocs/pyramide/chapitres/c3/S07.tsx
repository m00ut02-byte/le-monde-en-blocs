import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Cam, camKeys, project, V3 } from '../../../kit/camera';
import { DESERT_JOUR, mixLook } from '../../../kit/saisons';
import { E } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Plateau, REPERES_PLATEAU as RP } from '../../decors/Plateau';
import { Carriere, LOOK_CARRIERE } from '../../decors/Carriere';
import { ContourPointille, Pyramide } from '../../decors/Pyramide';
import { BlocPierre } from '../../objets';
import { aCoupsConvoi, Convoi, reperesConvoi } from '../../objets/Convoi';
import type { OptionsConvoi } from '../../objets/Convoi';
import { CadreVisee, ETIQUETTE_CHUTE, EtiquettePosee, LignePointillee, TEXTES, viser } from '../../habillage/ui';
import { ligne, motDe, SHOTS } from '../../timing';
import { H, sat, W } from './commun';
import { APPOINT_FOSSE } from './S05';

// S07 — LA BASCULE (L07 « Alors, comment tenir ce rythme ? Une carrière juste à côté. »)
// UNE seule scène : Plateau + Carriere emboîtée + Pyramide à mi-hauteur sous son contour pointillé.
//   1. à la coupe, au fond de la fosse : notre bloc est sur un traîneau au bas de la piste (le viseur clignote),
//      douze haleurs en pente ; Mondo surgit de derrière le bord de la fosse, en haut à gauche, et pose la question ;
//      premier à-coup de l'équipe sur « rythme » ;
//   2. « Une carrière » : Mondo se tasse, fait demi-tour, sa lune part vers la droite et ENTRAÎNE la caméra, qui sort
//      de la fosse en tournant à droite et découvre, tout près, la pyramide en chantier ;
//   3. « juste à côté » : une ligne pointillée (sans chiffre) file du bord de la carrière au pied de la pyramide,
//      l'étiquette « JUSTE À CÔTÉ » (surtitre « LA CARRIÈRE ») s'abat ; Mondo se retourne vers nous, joie, hochement.

const S = SHOTS.S07;
const L07 = ligne('L07');
const AXE = RP.piste.axe;

// ——— la partition (images GLOBALES) ———
const ALORS = motDe('L07', 'Alors');
const RYTHME = motDe('L07', 'rythme');
const UNE = motDe('L07', 'Une');
const JUSTE = motDe('L07', 'juste');
const COTE = motDe('L07', 'côté');
/** la lune part à UNE + 1 ; la caméra la suit deux images plus tard */
const PAN = UNE + 3;
/** la caméra est sortie de la fosse et posée sur la pyramide un peu avant « juste » */
const ARRIVEE = JUSTE - 2;
/** la ligne se trace pendant « juste », l'étiquette tombe sur « juste à », le bout de la ligne s'allume sur « côté » */
const LIGNE_DEBUT = JUSTE - 3;
const LIGNE_FIN = COTE - 3;
const ETIQUETTE = JUSTE + 2;

// ——— notre bloc : douze haleurs le sortent de la fosse par la piste en pente (quatre détaillés, près du traîneau) ———
const Z_DEPART = 236.5;
const NOTRE: OptionsConvoi = {
  de: [AXE, RP.piste.hauteur(Z_DEPART), Z_DEPART],
  vers: [AXE, RP.piste.hauteur(200), 200],
  // (tour 1) l'équipe tire DÈS LA COUPE (le premier à-coup est en cours à la coupe : avant, 1,5 s d'équipe arrêtée) ;
  // un à-coup tombe toujours sur « rythme », puis la cadence continue pendant le panoramique
  aCoups: [S.from + 3, RYTHME - 20, RYTHME, RYTHME + 22, RYTHME + 44],
  haleurs: 12,
  detailles: ['G5', 'D5', 'G4', 'D4'],
  charge: 'notre',
  arrime: true,
  graine: 'notre',
};
/** trois autres convois sur la piste du plateau, entre la fosse et la pyramide : des silhouettes qui tirent par à-coups */
const PISTE: OptionsConvoi[] = [150, 163, 176].map((z, i) => ({
  de: [AXE, 0, z] as V3,
  vers: RP.piste.pied,
  premier: S.from + 5 + 7 * i,
  periode: 24,
  detailles: 'aucun' as const,
  loin: true,
  contreJour: 0.35,
  graine: `piste${i}`,
}));

/** blocs en attente sur le fond de la fosse, tout près de la caméra : ils restent sous la bande des sous-titres et donnent la profondeur */
const Y_FOND = RP.fosse.yFond;
const ATTENTE: { p: V3; lacet: number; variante: 'calcaire' | 'moyen'; cellule: V3; taille?: number }[] = [
  { p: [-38.2, Y_FOND, 233.6], lacet: 14, variante: 'calcaire', cellule: [2, 0, 3] },
  { p: [-39.55, Y_FOND, 232.25], lacet: -20, variante: 'moyen', cellule: [4, 0, 1], taille: 0.55 },
];

export const S07_INSTANTS = { viseeFin: S.from + 15, surgit: ALORS - 2, rythme: RYTHME, aCoups: aCoupsConvoi(NOTRE), demiTour: UNE - 1, lune: UNE + 1, pan: PAN, arrivee: ARRIVEE, ligneDebut: LIGNE_DEBUT, ligneFin: LIGNE_FIN, etiquette: ETIQUETTE, hoche: COTE };

// ——— caméras ———
/** au fond de la fosse, à l'est du bas de la rampe : le traîneau à gauche, les haleurs de profil qui montent vers la droite */
// (tour 2 : tournée d'environ 5° vers la droite et un peu plus ouverte : quatre ou cinq haleurs entiers au lieu de deux coupés par le bord)
const C_FOND: Cam = { pos: [-34.6, -10.0, 231.2], target: [-45.5, -10.2, 234.3], fov: 55 };
/** (tour 1 : elle se resserre nettement, focale 52 → 47, pendant que l'équipe tire : le plan avance) */
const C_FOND2: Cam = { pos: [-34.2, -9.85, 232.0], target: [-45.5, -10.2, 234.2], fov: 50 };
/** passage : la caméra recule vers le sud-ouest en s'élevant et en tournant à droite, la pyramide entre par la droite */
const C_SORTIE: Cam = { pos: [-112, 46, 340], target: [-50, 24, 160], fov: 62 };
/**
 * La révélation : de trois quarts depuis le sud-sud-ouest ; la face sud au soleil, la face ouest à l'ombre.
 * (Tour 1 : caméra abaissée de y = 140 à 85 et focale 68 → 60 : la pyramide et tout son contour pointillé COUPENT
 * L'HORIZON et se détachent sur le ciel bleu ; avant, elle était entièrement sous l'horizon, ocre sur sol beige,
 * comme une carte de jeu de stratégie. Elle continue d'avancer de 7 % jusqu'à la coupe.)
 */
// (tour 2, réglé sur images par la revue : la cible descend, la carrière — le sujet de la phrase — remonte de y 1100-1380
// à 840-1080 et sort de sous le sous-titre ; le bout du pointillé ne touche plus le texte)
const C_FIN: Cam = { pos: [-215, 85, 480], target: [-75, -20, 140], fov: 60 };
const C_FIN2: Cam = { pos: [-203.8, 81.15, 456.2], target: [-75, -20, 140], fov: 60 };

export function camS07(f: number): Cam {
  return camKeys(f, [[S.from, C_FOND], [PAN, C_FOND2, E.linear], [PAN + 9, C_SORTIE, E.in], [ARRIVEE, C_FIN, E.out], [S.to, C_FIN2, E.linear]]);
}

// ——— lumière : matinée dorée, la même qu'en S05-S06 dans la fosse ; dehors, la brume d'horizon se réchauffe ———
const DEHORS: Look = { ...DESERT_JOUR, brumeCiel: 0.035, contrast: DESERT_JOUR.contrast + 0.05 };
/**
 * La pierre de la pyramide en chantier : le parement brut BLANC CASSÉ du contrat, comme en S01, S03 et S11.
 * (Tour 1 : la teinte '#f4dfb8' la jaunissait en beige doré, l'aspect de la ruine actuelle ; elle se détache
 * maintenant par le modelé — face à l'ombre plus sombre — et par le ciel derrière elle, pas par le jaune.)
 */
const TEINTE_PYRAMIDE = '#fff3e2';
function lookS07(f: number, cam: Cam): Look {
  const u = sat((f - PAN) / 10);
  const base = u <= 0 ? LOOK_CARRIERE : u >= 1 ? DEHORS : mixLook(LOOK_CARRIERE, DEHORS, u);
  return RP.lookRecul(base, cam);
}

// ——— Mondo ———
/** point d'appui de l'étiquette : le bord nord de la fosse, vers son coin nord-ouest */
const ETIQUETTE_APPUI: V3 = [RP.fosse.x0 + 18, 0, RP.fosse.z0 + 1];

/** cible de la lune : le milieu de la face sud, à mi-hauteur du chantier */
const PYRAMIDE: V3 = [0, 45, 90];
export const propsMondoS07 = (f: number): MondoGuideProps => ({
  f,
  cam: camS07,
  depuis: S.from,
  // plus loin que le bord de la fosse : le vrai décor le cache tant qu'il n'a pas surgi
  // (tour 2 : plus haut et plus à gauche : il ne mord plus sur l'arête ouest ni sur le sommet du contour pointillé)
  ecran: { x: 185, y: 440, largeur: 250, distance: 170 },
  // (tour 2) il ne pivote pas au-delà de 35° : tourné de 50°, il devenait un disque plat
  tourMax: 35,
  voix: L07,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: f < UNE ? 'curieux' : 'neutre',
  gestes: [
    G.surgir({ a: ALORS - 2, de: [0, -1.45, 0] }),
    // (tour 2) sur « tenir ce rythme », il regarde l'équipe qui tire : il n'est plus un autocollant posé sur le ciel
    G.regarder({ debut: motDe('L07', 'tenir'), fin: RYTHME + 6, vers: reperesConvoi(RYTHME, NOTRE).bloc }),
    G.menton({ debut: RYTHME, fin: UNE - 6 }),
    G.demiTour({ a: UNE - 1, retour: JUSTE + 1, angle: 35 }),
    // (tour 2 : plus de « flèche » : étirée, la lune devenait une barre grise puis une dalle posée sur la pyramide ; elle grossit et désigne)
    G.pointer({ a: UNE + 1, fin: JUSTE - 8, cible: PYRAMIDE, fleche: false, grossit: 1.6, portee: 3.0 }),
    G.exprimer({ debut: JUSTE + 3, fin: S.to + 1, expression: 'joie' }),
    G.hocher({ a: COTE }),
  ],
});

export const PlanS07: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS07(f);
  const look = lookS07(f, cam);
  const r = reperesConvoi(f, NOTRE);
  // la ligne « JUSTE À CÔTÉ » (sans chiffre) : elle part de notre bloc, au bas de la rampe, sort de la fosse et file
  // jusqu'au pied sud de la pyramide, le long de la piste
  const trace = [r.dessusBloc, RP.piste.haut, RP.piste.pied].map((p) => project(cam, p, W, H));
  // l'étiquette se pose sur le bord nord-ouest de la fosse, à gauche de la ligne, sans mordre sur la face au soleil
  // (tour 2 : 150 px plus bas : avec la nouvelle caméra elle couvrait le pied de la pyramide ; elle se pose sur les gradins ouest de la carrière)
  const appui = project(cam, ETIQUETTE_APPUI, W, H);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={look} {...RP.ombres(cam)}>
        <Plateau />
        <Carriere notreBloc={false} />
        {/* (tour 2) tant qu'on est au fond de la fosse : le même appoint chaud vertical qu'en S05-S06 (l'ombre du sol n'est pas bleue) */}
        {f < PAN + 10 ? <directionalLight {...APPOINT_FOSSE} intensity={APPOINT_FOSSE.intensity * (1 - sat((f - PAN) / 10))} /> : null}
        <Pyramide assises={75} teinte={TEINTE_PYRAMIDE} modele={0.85} />
        <ContourPointille depuis={75} />
        <Convoi f={f} {...NOTRE} />
        {/* blocs en attente au pied de la chaussée, au premier plan : ils portent des ombres sur le flanc (pas de tiers bas uni) */}
        {ATTENTE.map((b, n) => (
          <BlocPierre key={n} position={b.p} rotation={[0, b.lacet, 0]} variante={b.variante} cellule={b.cellule} taille={b.taille} />
        ))}
        {PISTE.map((c, i) => (
          <Convoi key={i} f={f} {...c} />
        ))}
        <MondoGuide {...propsMondoS07(f)} />
      </Stage>

      <>
          {/* ellipse par la coupe : notre bloc est maintenant sur son traîneau, le viseur clignote une demi-seconde */}
          <CadreVisee f={f} {...viser(cam, r.bloc)} debut={S.from} verrouillage={false} clignote={[S.from, S.from + 15]} fin={S.from + 15} />
          <LignePointillee f={f} points={trace} debut={LIGNE_DEBUT} fin={LIGNE_FIN} pas={22} />
          <EtiquettePosee f={f} x={appui.x} y={appui.y + 150} lignes={TEXTES.S07.texte} surtitre={TEXTES.S07.surtitre} debut={ETIQUETTE - ETIQUETTE_CHUTE} px={6} poussiere={false} />
      </>
    </AbsoluteFill>
  );
};
