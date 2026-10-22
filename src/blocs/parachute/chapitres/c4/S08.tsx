import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, project, shake } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { Castor, SORT_CAISSE, avanceSortie } from '../../../castor/Castor';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { TerrainAviation, REPERES_TERRAIN as RT } from '../../decors/Terrain';
import { CompteurEssais, ETIQUETTE_IMPACT, EtiquetteSurtitre, TEXTES } from '../../habillage/index';
import { CaisseParachute, etatDescente, instantsDescente, lesOuvertures } from '../../objets';
import type { OptionsDescente } from '../../objets';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { BORD_FERMEE, BORD_OUVERTE, CHUTE, ChocCaisse, DEVANT, GRAINE, LACET, LOOK_C4, TAILLE, Y_PLANCHER, clamp, devant, lisse, mix } from './commun';

// S08 — GERONIMO, LE TESTEUR (L08 « Son testeur : un vieux castor, Geronimo, largué encore et encore. »)
// Quatre temps, séparés par des coupes franches (montage de plus en plus serré, de plus en plus court) :
//   0. la présentation : Geronimo en plan serré devant sa caisse sanglée, Mondo le désigne de la lune,
//      l'étiquette « GERONIMO » s'accroche à lui (il lève les yeux vers elle) ;
//   1. « largué » : la caisse descend sous son parachute, touche l'herbe, CLAC, il bondit dehors, sonné (étoiles) ;
//   2. « encore » : elle retombe (plus vite), CLAC, il ressort d'un bond sec, paupières mi-closes ;
//   3. « encore » : elle s'écrase presque dans le cadre, CLAC, les parois tombent : il ne bouge même plus, résigné.
// Le compteur « ESSAI N° 1, 2, 3 » claque à chaque contact. Tout est calé sur les mots de L08.

const S = SHOTS.S08;
const L08 = ligne('L08');
const m = (fragment: string, occurrence = 0) => motDe('L08', fragment, occurrence);

// ——— les instants (images GLOBALES) ———
/** contact de la caisse avec l'herbe, pour chaque essai : sur « largué », « encore », « encore » */
const CONTACTS = [m('largué') - 2, m('encore') + 6, m('encore', 1) + 1];
/** images de chute visibles avant chaque contact (de plus en plus court) */
const CHUTES = [17, 5, 4];
/** coupes franches : début de chaque essai */
const COUPES = CONTACTS.map((c, i) => c - CHUTES[i]);
/** hauteur du dessous de la caisse à la coupe */
const HAUTEURS = [5.6, 2.5, 2.0];
const DESCENTES: OptionsDescente[] = CONTACTS.map((contact, i) => {
  const avant = 8; // la descente a commencé avant la coupe (elle est déjà en mouvement à la première image)
  const n = CHUTES[i] + avant;
  return {
    depart: [CHUTE[0] + [-0.5, 0.3, -0.15][i] * (n / CHUTES[i]), CHUTE[1] + (HAUTEURS[i] * n) / CHUTES[i], CHUTE[2]],
    arrivee: CHUTE,
    debut: COUPES[i] - avant,
    contact,
    amplitude: 5,
    delaiOuverture: 2,
    dureeAffaissement: [34, 28, 26][i],
    graine: i + 1,
  };
});
const INS = DESCENTES.map(instantsDescente);
/** vitesse de jeu de la sortie de caisse (les essais 2 et 3 sont expédiés) */
const VITESSE_SORTIE = [1.2, 1.35, 1];
/** image où Geronimo commence à sortir (il se tasse) */
const SORTIES = [INS[0].clac, CONTACTS[1], 100000];
const NIVEAUX = [1, 2, 3] as const;
const FINS = [COUPES[1], COUPES[2], S.to];
/** l'étiquette « GERONIMO » : elle arrive sur « castor », un temps AVANT que la voix (et le sous-titre) ne disent son nom */
const ETIQUETTE = m('castor') - 4 - ETIQUETTE_IMPACT;
const ETIQUETTE_FIN = COUPES[0] - 7;

/** Instants exportés pour les repères sonores (CUES_C4). */
export const T08 = { contacts: CONTACTS, coupes: COUPES, clacs: INS.map((i) => i.clac), aPlat: INS.map((i) => i.aPlat), sorties: SORTIES, vitesses: VITESSE_SORTIE, etiquette: ETIQUETTE + ETIQUETTE_IMPACT };

/** numéro de l'essai en cours (−1 = la présentation) */
const essaiA = (f: number): number => (f < COUPES[0] ? -1 : f < COUPES[1] ? 0 : f < COUPES[2] ? 1 : 2);

// ——— 0. la présentation ———
/** où se tient Geronimo : bien en avant de sa caisse sanglée, qui reste au second plan à droite */
const PRESENTE: V3 = [devant(2.3)[0] - 0.95, 0, devant(2.3)[2]];
const LACET_PRESENTE = LACET - 8;
const AP = (LACET_PRESENTE * Math.PI) / 180;
/** centre de sa tête (il est à quatre pattes : la tête est basse, en avant du corps) */
const TETE_PRESENTE: V3 = [PRESENTE[0] + Math.sin(AP) * 0.43, 0.45, PRESENTE[2] + Math.cos(AP) * 0.43];
const CAM_P0: Cam = { pos: [TETE_PRESENTE[0] - 0.75, 0.52, TETE_PRESENTE[2] + 3.55], target: [TETE_PRESENTE[0] + 0.02, 0.42, TETE_PRESENTE[2]], fov: 35, bokeh: 0.9 };
const CAM_P1: Cam = { pos: [TETE_PRESENTE[0] - 0.6, 0.5, TETE_PRESENTE[2] + 3.05], target: [TETE_PRESENTE[0] + 0.04, 0.42, TETE_PRESENTE[2]], fov: 34, bokeh: 0.9 };

// ——— 1 à 3. les essais : on part large et levé vers la caisse, on plonge avec elle, on se resserre sur Geronimo ———
// (le sol du point de chute est cadré vers y ≈ 1100 : la caisse posée et Geronimo sorti restent AU-DESSUS des sous-titres)
const CAMS: [Cam, Cam, Cam][] = [
  [
    { pos: [-1.9, 0.85, 9.6], target: [-0.1, 3.1, 0], fov: 42, bokeh: 0.5 },
    { pos: [-1.7, 0.85, 8.4], target: [0, 0.65, 0.2], fov: 40, bokeh: 0.6 },
    { pos: [-1.3, 0.8, 6.0], target: [-0.1, 0.28, 0.6], fov: 35, bokeh: 0.9 },
  ],
  [
    { pos: [-1.4, 0.8, 7.2], target: [0, 1.3, 0.2], fov: 40, bokeh: 0.6 },
    { pos: [-1.3, 0.8, 6.6], target: [0, 0.5, 0.3], fov: 38, bokeh: 0.7 },
    { pos: [-1.1, 0.78, 5.4], target: [-0.1, 0.28, 0.6], fov: 34, bokeh: 0.9 },
  ],
  [
    { pos: [-1.0, 0.75, 6.0], target: [0, 1.2, 0.1], fov: 38, bokeh: 0.7 },
    { pos: [-0.95, 0.74, 5.5], target: [0, 0.8, 0.1], fov: 36, bokeh: 0.8 },
    { pos: [-0.8, 0.72, 4.3], target: [0, 0.8, 0.1], fov: 31, bokeh: 1 },
  ],
];

export const camS08 = (f: number): Cam => {
  const i = essaiA(f);
  if (i < 0) return camKeys(f, [[S.from, CAM_P0], [COUPES[0], CAM_P1, E.out]]);
  const [a, b, c] = CAMS[i];
  const base = camKeys(f, [[COUPES[i], a], [CONTACTS[i], b, E.in], [Math.min(FINS[i], CONTACTS[i] + 13), c, E.out], [FINS[i] + 20, { ...c, pos: [c.pos[0] + 0.12, c.pos[1], c.pos[2] - 0.35] }, E.linear]]);
  return shake(base, f, CONTACTS[i], 0.07, 9, 8);
};

// ——— Geronimo ———
/** regard de la présentation : la caméra, puis l'étiquette qui vient de se poser sur sa tête, puis Mondo, puis nous */
function regardPresente(f: number): [number, number] {
  const e = ETIQUETTE + ETIQUETTE_IMPACT;
  const haut = kf(f, [[e - 1, 0], [e + 3, 1, E.out], [e + 13, 1], [e + 17, 0, E.inOut]]);
  const cote = kf(f, [[S.from + 8, 0], [S.from + 13, 0.8, E.out], [S.from + 26, 0.8], [S.from + 31, 0, E.inOut]]);
  // juste avant la coupe : il lève le nez vers le ciel (il sait ce qui l'attend)
  const ciel = kf(f, [[COUPES[0] - 10, 0], [COUPES[0] - 4, 1, E.out]]);
  return [0.75 * cote + 0.15 * haut + 0.2 * ciel, Math.min(1, 0.55 * cote + 0.9 * haut + ciel)];
}

/** troisième essai : il ne sort même plus. Les parois tombent, il fixe l'herbe, puis lève lentement les yeux vers nous. */
function regardResigne(f: number): [number, number] {
  const p = INS[2].aPlat;
  return [kf(f, [[p, 0], [p + 5, -0.25, E.inOut]]) + wobble(f, CONTACTS[2], 0.2, 3, 7), kf(f, [[CONTACTS[2], -0.2], [p, -0.8, E.out], [p + 3, -0.8], [p + 9, 0.1, E.inOut]])];
}

const GeronimoEssai: React.FC<{ f: number; i: number; position: V3 }> = ({ f, i, position }) => {
  const l = (f - SORTIES[i]) * VITESSE_SORTIE[i];
  const k = clamp((l - SORT_CAISSE.envol) / (SORT_CAISSE.sol - SORT_CAISSE.envol));
  // il part du plancher de la caisse (qui rebondit encore) et se pose dans l'herbe
  const y = mix(position[1] + Y_PLANCHER, 0, lisse(k));
  return <Castor f={Math.max(0, l)} action="sortCaisse" niveau={NIVEAUX[i]} at={[CHUTE[0], y, CHUTE[2]]} yaw={LACET} taille={TAILLE} variante="geronimo" graine={GRAINE} bord={BORD_OUVERTE} />;
};

/** Dessus de la tête de Geronimo (monde) pendant la présentation : l'étiquette s'y accroche. */
const dessusTete = (f: number): V3 => [TETE_PRESENTE[0] - 0.03, 0.78 + 0.012 * Math.sin(f * 0.21), TETE_PRESENTE[2]];

// ——— Mondo : en haut à droite, il présente Geronimo de la lune, puis suit chaque chute de la tête ———
const derniereCoupe = (f: number) => (f < COUPES[0] ? S.from : f < COUPES[1] ? COUPES[0] : f < COUPES[2] ? COUPES[1] : COUPES[2]);
export const propsMondoS08 = (f: number): MondoGuideProps => ({
  f,
  cam: camS08,
  depuis: derniereCoupe(f),
  // (pendant la présentation il est tenu DEVANT Geronimo, qui lève la tête vers lui : jamais caché par elle)
  ecran: f < COUPES[0] ? { x: 872, y: 392, largeur: 208, distance: 2.5 } : { x: 872, y: 400, largeur: 208 },
  voix: L08,
  lumiere: LUMIERE_MONDO.desert,
  retard: 0.5,
  verve: 0.8,
  ombre: false,
  gestes: [
    // « Son testeur » : la lune désigne Geronimo
    G.pointer({ a: m('testeur') - 2, fin: m('castor') + 6, cible: TETE_PRESENTE, grossit: 1.5, portee: 1.7 }),
    G.hocher({ a: m('Geronimo') + 1, fois: 1, periode: 8, amplitude: 9 }),
    // chaque essai : il lève la tête vers la caisse, la suit jusqu'au sol, sursaute au choc
    ...CONTACTS.flatMap((c, i) => [
      G.regarder({ debut: COUPES[i] - 3, fin: c - 2, vers: [0, 1] as [1 | 0 | -1, 1 | 0 | -1], tete: 1.4 }),
      G.regarder({ debut: c - 2, fin: FINS[i] - 3, vers: [-1, -1] as [1 | 0 | -1, 1 | 0 | -1], tete: 1.4 }),
      ...(i < 2 ? [G.sursauter({ a: c, force: 0.7 - 0.2 * i, duree: 9, expression: i === 0 ? 'surpris' : null })] : []),
    ]),
    // au troisième, il en a le tournis
    G.basculer({ a: CONTACTS[2] + 1, vers: [-1, 0, 0], force: 0.9 }),
    G.exprimer({ debut: CONTACTS[2] + 12, fin: S.to + 1, expression: 'inquiet', paupiere: 1 }),
  ],
});

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const i = essaiA(f);
  const mondo = propsMondoS08(f);

  if (i < 0) {
    // ——— la présentation ———
    const tete = project(cam, dessusTete(f), W, H);
    // un petit sursaut quand l'étiquette se plante sur sa tête
    const e = ETIQUETTE + ETIQUETTE_IMPACT;
    const tasse = wobble(f, e, 0.05, 4, 8);
    return (
      <AbsoluteFill style={{ background: '#9cc4ea' }}>
        <Stage width={W} height={H} cam={cam} look={LOOK_C4} {...RT.ombres(cam)} frame={f}>
          <TerrainAviation f={f} />
          <CaisseParachute position={CHUTE} lacet={LACET} f={f} ouverture={0} affaissement={1} gonflement={1} hauteurToile={4.4} cote={[0.55, -0.85]} />
          <Castor f={f - S.from + 40} action="idle" at={[PRESENTE[0], -tasse * 0.4, PRESENTE[2]]} yaw={LACET_PRESENTE} taille={TAILLE} variante="geronimo" graine={GRAINE} regard={regardPresente(f)} />
          <MondoGuide {...mondo} />
        </Stage>
        <EtiquetteSurtitre f={f} x={tete.x} y={tete.y} lignes={TEXTES.S08.nom} px={6} entree="pop" pointe debut={ETIQUETTE} fin={ETIQUETTE_FIN} />
      </AbsoluteFill>
    );
  }

  // ——— un essai ———
  const etat = etatDescente(f, DESCENTES[i]);
  const dehors = f >= SORTIES[i];
  const geronimo = <GeronimoEssai f={f} i={i} position={etat.props.position} />;
  return (
    <AbsoluteFill style={{ background: '#9cc4ea' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_C4} {...RT.ombres(cam)} frame={f}>
        <TerrainAviation f={f} />
        <CaisseParachute {...etat.props} f={f} lacet={LACET} hauteurToile={4.4} cote={[0.55, -0.85]}>
          {dehors ? null : (
            <Castor f={0} action="sortCaisse" niveau={NIVEAUX[i]} at={[0, 0, 0]} taille={TAILLE} variante="geronimo" graine={GRAINE} bord={lesOuvertures(etat.props.ouverture)[0] > 0.2 ? BORD_OUVERTE : BORD_FERMEE} regard={i === 2 ? regardResigne(f) : undefined} />
          )}
        </CaisseParachute>
        {dehors ? geronimo : null}
        <ChocCaisse f={f} contact={CONTACTS[i]} aPlat={INS[i].aPlat} force={1 - 0.15 * i} />
        <MondoGuide {...mondo} />
      </Stage>
      <CompteurEssais f={f} essais={CONTACTS.map((c) => c - 1)} debut={COUPES[0] + 2} />
    </AbsoluteFill>
  );
};

/** Avance de Geronimo hors de la caisse à la fin de l'essai i (blocs, le long du devant de la caisse). */
export const avanceEssai = (f: number, i: number) => avanceSortie((f - SORTIES[i]) * VITESSE_SORTIE[i]) * TAILLE;
