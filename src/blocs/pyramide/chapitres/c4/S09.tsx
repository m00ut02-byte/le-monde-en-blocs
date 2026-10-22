import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, wobble } from '../../../../anim/motion';
import { Cam, V3, camKeys, project } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { DESERT_SOIR } from '../../../kit/saisons';
import { Look, Stage } from '../../../kit/Stage';
import { FileSilhouettes, SILHOUETTE_VITESSE } from '../../../persos/Silhouettes';
import { Plateau, REPERES_PLATEAU as P } from '../../decors/Plateau';
import { CADRE_VERROU, CadreVisee, ETIQUETTE_CHUTE, EtiquettePosee, TEXTES, viser } from '../../habillage/ui';
import { Cubes } from '../../objets';
import type { Cube } from '../../objets';
import { Convoi, aCoupsConvoi, reperesConvoi } from '../../objets/Convoi';
import type { OptionsConvoi } from '../../objets/Convoi';
import { H, SHOTS, W, motDe } from '../../timing';
import { LampeVisage } from '../LampeVisage';

// S09 — DES BRAS (L09 « Et des bras : de quelques milliers à 20 000 hommes. »)
// Retour sur le plateau, sur la piste de sol damé, le soir. Départ serré sur les mains du meneur agrippées à la corde ;
// à-coup pile sur « bras » ; la caméra recule le long de la corde en montant : deux, quatre, huit haleurs en deux files,
// notre bloc clair sur son traîneau derrière eux (le cadre de visée clignote quand il se découvre) ; au fond, d'autres
// équipes et des porteurs en silhouettes se perdent dans la poussière dorée. Sur « 20 000 » : l'étiquette.
//
// GÉOGRAPHIE (note du conseiller historique, option A) : l'équipe tire le bloc VERS la pyramide, donc vers le nord ;
// pour voir les visages, la caméra est devant eux et regarde vers le sud-sud-ouest : le soleil du soir (ouest-sud-ouest)
// est face à elle, c'est un vrai contre-jour, et la pyramide est DANS NOTRE DOS. Elle n'est donc pas à l'image :
// au fond, on voit ce qui s'y trouve vraiment, le bord de la carrière d'où viennent les blocs.

const S = SHOTS.S09;
const m = (fragment: string) => motDe('L09', fragment);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const AXE = P.piste.axe;

// ——— les instants (images GLOBALES) ———
const BRAS = m('bras');
/**
 * L'ÉQUIPE DE NOTRE BLOC, la même qu'en S10 et S11 (graine 'heros') : huit haleurs en deux files, le meneur en tête de
 * la file de droite, notre bloc clair. Elle avance vers le nord sur l'axe de la piste.
 */
export const HEROS_S09: OptionsConvoi = {
  de: [AXE, 0, 156],
  vers: [AXE, 0, 126],
  // (tour 2 : un à-coup DÈS LA COUPE — coupe dans le mouvement, avec son « han » : la coupe labo → chantier était muette)
  aCoups: [S.from + 1, BRAS, m('milliers') - 3, m('20') + 1], // « ho… hisse » : pile sur « bras », puis à cadence régulière
  decalage: 3, // (tour 2) chaque rang tire un temps après le précédent : plus quatre visages dans la même pose au même instant
  haleurs: 8,
  detailles: 'tous', // huit visages (la caméra les voit de face)
  meneur: 'D0',
  ecartFiles: 1.5, // de face : les deux files s'écartent, on voit notre bloc entre elles
  boutLibre: 0.85, // le bout de corde dépasse devant les mains du meneur : on lit « une corde »
  epaisseurCorde: 0.13,
  charge: 'notre',
  graine: 'heros',
};
const A_COUPS = aCoupsConvoi(HEROS_S09);
const RECUL_DEBUT = BRAS + 3; // la caméra part quand l'à-coup est donné
const RECUL_FIN = m('milliers') + 9;
const ETIQUETTE = m('20') - ETIQUETTE_CHUTE; // elle s'abat pile sur « 20 000 »

/** Instants exportés pour les repères sonores (CUES_C4). */

// ——— la caméra ———
const R0 = reperesConvoi(S.from, HEROS_S09);
const MAINS = R0.mainsPremier.milieu;
const CENTRE = R0.centre;
/** [dx, dy, dz de la caméra, dx, dy, dz de la cible, focale] par rapport aux mains du meneur (plan serré) */
const SERRE = [3.3, 0.62, -4.5, -0.2, 0.02, 0.25, 30];
/** idem par rapport au milieu du convoi (plan large) */
// (tour 1 : caméra BASSE, à hauteur de poitrine (y = 1,1 au lieu de 2,2 : plus de plongée), de trois quarts (45° de l'axe
// au lieu de 25°) : les visages se suivent en file au lieu de s'empiler, on voit les corps arc-boutés et la corde, notre
// bloc sur son traîneau au bout de la file, et le ciel du soir avec la foule en silhouettes sur l'horizon)
// (tour 2, réglé sur images par la revue : plus loin, plus haut — y 1,1 → 2,6 — et plus serré — focale 48 → 36 : les huit haleurs
// en deux files entre y 540 et 1100, notre bloc à gauche, et les équipes du fond s'ÉTAGENT au-dessus d'eux au lieu de se
// masquer ; plus de ciel vide ni de 45 % de sol nu)
// (puis ajusté sur mes essais, out/blocs/pyramide/tour2/s09_e1.jpg : moins plongeant — l'horizon et la foule descendent sous
// l'étiquette, qui se pose sur le ciel — et un peu plus ouvert)
const LARGE_DEFAUT = [8.4, 2.1, -9.3, -1.5, -0.2, 0, 45];

export const camS09 = (f: number, LARGE: number[] = LARGE_DEFAUT): Cam => {
  const r = reperesConvoi(f, HEROS_S09);
  // la caméra suit l'avance LISSÉE de l'équipe (les à-coups restent à l'image, pas dans le cadre)
  const suit: V3 = [r.direction[0] * (r.avanceLisse - R0.avanceLisse), 0, r.direction[2] * (r.avanceLisse - R0.avanceLisse)];
  const serre0: Cam = { pos: plus(MAINS, [SERRE[0], SERRE[1], SERRE[2]]), target: plus(MAINS, [SERRE[3], SERRE[4], SERRE[5]]), fov: SERRE[6], bokeh: 2.0 };
  const serre1: Cam = { ...serre0, pos: plus(serre0.pos, [-0.12, 0.03, 0.14]) };
  const large0: Cam = { pos: plus(CENTRE, [LARGE[0], LARGE[1], LARGE[2]]), target: plus(CENTRE, [LARGE[3], LARGE[4], LARGE[5]]), fov: LARGE[6], bokeh: 0.9 };
  // (pendant la lecture de l'étiquette, elle continue d'AVANCER vers l'équipe : les visages grossissent, la tenue n'est pas à l'arrêt)
  const large1: Cam = { ...large0, pos: plus(large0.pos, [-0.35, 0.02, 0.4]), fov: LARGE[6] - 1.5 };
  const base = camKeys(f, [
    [S.from, serre0],
    [RECUL_DEBUT, serre1, E.linear],
    [RECUL_FIN, large0, E.inOut],
    [S.to, large1, E.linear],
  ]);
  // chaque à-coup secoue un rien la caméra (la pierre racle)
  const dy = A_COUPS.reduce((s, t) => s + wobble(f, t + 1, 0.03, 7, 9), 0);
  return { ...base, pos: [base.pos[0] + suit[0], base.pos[1] + dy, base.pos[2] + suit[2]], target: [base.target[0] + suit[0], base.target[1] + dy, base.target[2] + suit[2]] };
};

/** Le cadre de visée arrive quand notre bloc entre dans le champ (pendant le recul) ; il se verrouille 6 images après. */
const CADRE_VU = (() => {
  for (let f = RECUL_DEBUT; f < S.to; f++) {
    const p = project(camS09(f), reperesConvoi(f, HEROS_S09).bloc, W, H);
    if (p.visible && p.x > 105 && p.x < W - 105 && p.y > 220 && p.y < 1150) return f;
  }
  return null;
})();
/**
 * Si un cadrage laissait notre bloc hors champ, il n'y aurait ni viseur ni « tic » (le repère sonore suit ce drapeau).
 */
export const BLOC_DANS_LE_CHAMP = CADRE_VU !== null;
const CADRE = CADRE_VU ?? RECUL_FIN;

/** Instants exportés pour les repères sonores (CUES_C4). */
export const T09 = { bras: BRAS, aCoups: A_COUPS, reculDebut: RECUL_DEBUT, reculFin: RECUL_FIN, cadre: CADRE + CADRE_VERROU, etiquette: ETIQUETTE + ETIQUETTE_CHUTE };

// ——— le fond : d'autres équipes et des porteurs, en silhouettes, dans la poussière à contre-jour ———
/** une équipe derrière la nôtre, sur le rocher à l'ouest de la piste (à l'image : au-dessus de notre bloc, à gauche) */
const FOND_A: OptionsConvoi = { de: [AXE - 7.5, 0, 172], vers: [AXE - 7.5, 0, 130], premier: S.from + 9, periode: 26, haleurs: 8, detailles: 'aucun', graine: 'fond9a', contreJour: 1, loin: true, poussiere: 0 };
/** une autre, plus à l'ouest (à l'image : à droite, derrière nos haleurs) */
const FOND_B: OptionsConvoi = { de: [AXE - 14.5, 0, 170.5], vers: [AXE - 14.5, 0, 130], premier: S.from + 18, periode: 26, haleurs: 8, detailles: 'aucun', graine: 'fond9b', contreJour: 1, loin: true, poussiere: 0 };

/**
 * (Tour 2) LA FOULE : « de quelques milliers à 20 000 hommes » ne se voyait pas (deux équipes et sept porteurs, une bande
 * de 30 px sur l'horizon). Six équipes de plus, de plus en plus loin vers la carrière (à l'ouest ET à l'est de l'axe),
 * chacune avec son panache de poussière à contre-jour, et cinq longues files de porteurs en rangs sur l'horizon.
 */
const FOND_PLUS: OptionsConvoi[] = (
  [
    [-22, 176, 3, 'c'], [-31, 181, 11, 'd'], [-41, 188, 20, 'e'], [-53, 196, 7, 'f'], [-67, 205, 15, 'g'], [-83, 214, 24, 'h'],
    [6.5, 171, 5, 'i'], [14, 178, 14, 'j'], [24, 187, 22, 'k'],
  ] as [number, number, number, string][]
).map(([dx, z, premier, g]) => ({ de: [AXE + dx, 0, z], vers: [AXE + dx, 0, z - 42], premier: S.from + premier, periode: 26, haleurs: 12, detailles: 'aucun' as const, graine: `fond9${g}`, contreJour: 1, loin: true, poussiere: 0.6 }));
/** files de porteurs en rangs, loin : [x de départ, z de départ, x d'arrivée, z d'arrivée, nombre] par rapport à l'axe */
const RANGS: [number, number, number, number, number][] = [
  [-46, 186, 8, 181, 14], [-58, 197, 12, 191, 14], [-36, 207, 20, 201, 13], [-70, 214, 4, 209, 14], [-52, 224, 26, 218, 13],
];

/** Voile de poussière dorée : des cubes translucides qui dérivent lentement entre notre équipe et le fond. */
const NUAGE: { p: V3; t: number; v: number; ph: number }[] = Array.from({ length: 80 }, (_, i) => {
  const a = hash2(i, 3, 909), b = hash2(i, 7, 909), c = hash2(i, 11, 909), d = hash2(i, 17, 909);
  return { p: [AXE - 24 + 22 * a, 0.3 + 2.2 * c * c, 158 + 18 * b], t: 0.9 + 1.5 * d, v: 0.004 + 0.008 * c, ph: 6.28 * a };
});
const voile = (f: number): Cube[] =>
  NUAGE.map((n) => ({
    p: [n.p[0] + (f - S.from) * n.v, n.p[1] + 0.2 * Math.sin(n.ph + (f - S.from) * 0.03), n.p[2] - (f - S.from) * n.v * 0.5],
    t: [n.t, n.t * 0.6, n.t],
    r: [0, n.ph * 30, 0],
    couleur: '#f6d3a0',
  }));

/** Le soir doré, la brume resserrée : le fond se perd dans la poussière, l'équipe s'en détache. */
// (tour 1 : lumière d'ambiance réchauffée et saturation remontée : la piste se lisait comme de la neige, blanc rosé à
// ombres lavande ; brume moins dense : les équipes du fond sont de vraies silhouettes sombres, plus des fantômes beiges)
// (le sol, tourné vers le haut, prend la lumière « du ciel » : c'est elle qu'on dore, comme sous un ciel chargé de poussière)
// (tour 2 : saturation 0,25 → 0,10 et ciel d'ambiance plus jaune : la peau des ouvriers virait au rouge brique, #5c1501 ;
// le sol se réchauffe par l'appoint JAUNE, pas par la saturation globale)
export const LOOK_PISTE_SOIR: Look = { ...DESERT_SOIR, fog: '#f1c48e', fogNear: 14, fogFar: 260, skyLight: '#eed9a0', groundLight: '#e0b27a', hemiIntensity: 0.48, saturation: 0.1, exposure: 0.78,
  // un vrai couchant (bande dorée sur l'horizon, zénith bleu) au lieu d'un ciel lavande vide ; le même en S09, S10 et au pied de S11 (raccord)
  horizon: '#f0c592', zenith: '#5a74c8', brumeCiel: 0.1 };
const LOOK: Look = LOOK_PISTE_SOIR;
/**
 * Lumière d'appoint chaude qui tombe À LA VERTICALE (sans ombre) : le soleil du soir, très bas, éclaire à peine le sol,
 * qui ne recevait que le bleu du ciel (piste blanc rosé, ombres lavande : « de la neige »). Elle réchauffe le sol et les
 * ombres portées (brun violacé), comme le ferait un ciel chargé de poussière dorée. Même réglage en S10.
 */
// (tour 2 : plus jaune et plus fort, '#ffab66' × 1,1 → '#ffc868' × 1,5 : le sol était rosé, teinte 20° ; mesuré après : teinte 34°, saturation 0,30)
export const APPOINT_SOL = { position: [0, 100, 0] as V3, color: '#ffc868', intensity: 1.5 };

/** Mode essai (réglage du plan large et de la lumière) : voir C4.tsx. */
export type EssaiC4 = { f: number; large?: number[]; look?: Partial<Look>; appoint?: number; appointCouleur?: string; lampe?: number; visages?: number };

export const PlanS09: React.FC<{ f: number; essai?: EssaiC4 }> = ({ f, essai }) => {
  const cam = camS09(f, essai?.large);
  const r = reperesConvoi(f, HEROS_S09);
  const t = f - S.from;
  const large = E.inOut(clamp((f - RECUL_DEBUT) / (RECUL_FIN - RECUL_DEBUT)));
  return (
    <AbsoluteFill style={{ background: '#c9b089' }}>
      <Stage width={W} height={H} cam={cam} look={essai?.look ? { ...LOOK, ...essai.look } : LOOK} shadowSize={15 + 9 * large} shadowCenter={[CENTRE[0] - 1, 0, CENTRE[2]]} frame={f}>
        <Plateau />
        <directionalLight {...APPOINT_SOL} intensity={essai?.appoint ?? APPOINT_SOL.intensity} color={essai?.appointCouleur ?? APPOINT_SOL.color} />
        <Convoi f={f} {...HEROS_S09} />
        <Convoi f={f} {...FOND_A} />
        <Convoi f={f} {...FOND_B} />
        {/* (tour 2) la foule : elle n'est dessinée que lorsque le recul la découvre */}
        {f >= RECUL_DEBUT
          ? FOND_PLUS.map((c, i) => <Convoi key={`fp${i}`} f={f} {...c} />)
          : null}
        {f >= RECUL_DEBUT
          ? RANGS.map(([x0, z0, x1, z1, n], i) => (
              <FileSilhouettes key={`rg${i}`} f={t + 5 * i} type={['marcheur', 'jarre', 'panier', 'marcheur']} n={n} de={[AXE + x0, 0, z0]} vers={[AXE + x1, 0, z1]} glisse={t * SILHOUETTE_VITESSE} bras={false} contreJour={1} graine={`rang9${i}`} decalage={5} desordre={0.3} />
            ))
          : null}
        {/* des porteurs (jarres, paniers de pains) coupent vers le chantier : la foule n'est pas faite que de haleurs */}
        <FileSilhouettes f={t} type={['panier', 'jarre', 'marcheur', 'jarre']} n={4} de={[AXE - 13, 0, 177]} vers={[AXE - 8.5, 0, 165]} glisse={t * SILHOUETTE_VITESSE} contreJour={1} graine="porteurs9" desordre={0.25} />
        <FileSilhouettes f={t + 7} type={['jarre', 'panier', 'marcheur']} n={3} de={[AXE - 18, 0, 177]} vers={[AXE - 15.5, 0, 168]} glisse={t * SILHOUETTE_VITESSE} contreJour={1} graine="porteurs9b" desordre={0.3} />
        <Cubes cubes={voile(f)} opacite={0.03} lueur={0.5} ombre={false} />
        {/* hors champ, à droite : des hommes redescendent vers la carrière ; leurs ombres très longues strient le premier plan */}
        <FileSilhouettes f={t + 3} type={['marcheur', 'jarre', 'marcheur', 'panier']} n={4} de={[AXE - 4.1, 0, 142]} vers={[AXE - 4.4, 0, 147.4]} glisse={t * SILHOUETTE_VITESSE} graine="ombres9" desordre={0.25} />
        {/* contre-jour : une lampe chaude près de la caméra rattrape les visages */}
        <pointLight position={[cam.pos[0], cam.pos[1] + 0.6, cam.pos[2]]} color="#fff0dc" intensity={6 * (1 - large) * (essai?.lampe ?? 1)} distance={16} decay={1.2} />
        {/* (tour 2) en plan large l'équipe est à 13 blocs : la lampe ponctuelle ne l'atteignait pas (peau à 36 de luminance,
            presque noir-rouge) ; un projecteur étroit, presque horizontal, éclaire les corps sans toucher le sol */}
        <LampeVisage
          de={[cam.pos[0], cam.pos[1] + 0.8, cam.pos[2]]}
          vers={[cam.target[0] + (r.centre[0] - cam.target[0]) * large, 1.3, cam.target[2] + (r.centre[2] - 2.5 - cam.target[2]) * large]}
          intensite={(essai?.visages ?? 1) * (16 + 34 * large)}
          angle={22}
          portee={26}
          couleur="#fff2e4"
        />
      </Stage>
      {BLOC_DANS_LE_CHAMP ? <CadreVisee f={f} {...viser(cam, r.bloc)} debut={CADRE} clignote={[CADRE + CADRE_VERROU, CADRE + CADRE_VERROU + 18]} fin={ETIQUETTE - 6} /> : null}
      <EtiquettePosee f={f} x={498} y={340} px={6} debut={ETIQUETTE} lignes={TEXTES.S09.lignes} surtitre={TEXTES.S09.surtitre} poussiere={false} />
    </AbsoluteFill>
  );
};
