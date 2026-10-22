import React from 'react';
import { Stage } from '../../../kit/Stage';
import { VoxelWorld } from '../../../kit/World';
import { B, Grid, melangePlateau, nuanceDesert, tintDesert } from '../../../kit/voxel';
import { vnoise } from '../../../kit/noise';
import type { Cam, V3 } from '../../../kit/camera';
import { dist, project, shake } from '../../../kit/camera';
import { DESERT_SOIR, mixLook } from '../../../kit/saisons';
import { APPOINT_SOL, LOOK_PISTE_SOIR } from '../c4/S09';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, extraitVoix, imageMot } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { AssiseTravail, ContourPointille, PlateauLointain, lookAssise, reperesAssise } from '../../decors/Pyramide';
import { Convoi, aCoupsConvoi, instantsConvoi, reperesConvoi } from '../../objets/Convoi';
import type { OptionsConvoi } from '../../objets/Convoi';
import { BlocPierre, Poussiere } from '../../objets';
import { CADRE_VERROU, CadreVisee, Interrogation, TEXTES, viser } from '../../habillage/ui';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { camCourbe, sat } from './commun';
import { REPRISE } from './S10';
import { LampeVisage } from '../LampeVisage';
import { getInputProps } from 'remotion';

// S11 — LA CHUTE, en trois temps, dans UN SEUL décor (la pyramide en chantier, côté ouest, au soleil du soir) :
//  (1) au pied du flanc OUEST (celui que le soleil du soir éclaire, et celui de l'assise de travail), contre-plongée : notre bloc arrive et s'arrête contre le premier gradin, viseur
//      « NOTRE BLOC » ; sur « On le sait » l'équipe lâche la corde, mains sur les hanches, et lève la tête ;
//  (2) sur « Comment ils montaient », la caméra décolle et remonte le flanc le long de l'ARÊTE nord-ouest (les
//      marches défilent en profil contre le ciel), de plus en plus vite ;
//  (3) elle passe le bord de la terrasse (le contour pointillé de ce qui reste à bâtir file dans le ciel) et se pose
//      devant la rangée : UN logement vide, cerné du viseur en tirets. Silence. « ? » sur « débat ». Mondo.
// AUCUNE rampe, aucune corde montante, aucun levage : la caméra seule monte.

const S = SHOTS.S11;
const L11 = ligne('L11');
const R = reperesAssise('ouest');
const LOG = R.logementCentral;

// ——— les instants (mots) ———
export const TIRAIT = motDe('L11', 'tirait');
export const BLOCS = motDe('L11', 'blocs');
const ON_SAIT = imageMot(L11, ['On', 0]);
export const COMMENT = motDe('L11', 'Comment');
const FIN_MONTAIENT = imageMot(L11, 'montaient', true);
const ON_DEBAT = imageMot(L11, ['On', 1]);
export const DEBAT = motDe('L11', 'débat');
const ENCORE = motDe('L11', 'encore');
const FIN_ENCORE = imageMot(L11, 'encore', true);

/** la caméra décolle sur « Comment » et se pose juste avant la fin de « montaient ? » : la musique se coupe LÀ */
export const DECOLLE = COMMENT;
export const ARRIVEE = FIN_MONTAIENT - 8;
/** l'équipe lâche la corde dès la fin de « …les blocs ? » : mains sur les hanches sur « On le », têtes levées sur « sait » */
export const LACHE = Math.min(BLOCS + 3, ON_SAIT - 8);
/** le viseur se verrouille sur « blocs » */
export const VERROU = BLOCS;
/** Mondo monte de derrière la rangée dès que la caméra est posée : il est sorti sur la fin de « montaient ? » */
export const MONDO_MONTE = ARRIVEE + 6;
export const INTERRO = DEBAT;

// ——— (1) le pied du flanc ouest : un sol de roche, de sable et de piste damée, en cubes ———
const X_PISTE = -121.4; // axe du traîneau : il longe le premier gradin (face du gradin à x = −120)
const Z_ARRET = -60; // où le bloc s'arrête
const SOL = { x0: -164, z0: -150, sx: 48, sz: 124 };
let solPied: Grid | null = null;
/** Le sol du pied ouest (une seule instance, mémorisée) : dessus à y = 0, posé un demi-bloc au-dessus du plateau lointain. */
function grillePied(): Grid {
  if (solPied) return solPied;
  const g = new Grid(SOL.sx, 1, SOL.sz);
  for (let z = 0; z < SOL.sz; z++)
    for (let x = 0; x < SOL.sx; x++) {
      const wx = SOL.x0 + x, wz = SOL.z0 + z;
      // la piste de sol damé clair longe le pied (bords irréguliers), des éclats de taille au pied du gradin
      const bord = 3.6 + 1.5 * vnoise(wz / 5, 0.3, 77);
      const dPiste = Math.abs(wx + 0.5 - X_PISTE);
      let id = melangePlateau(wx, 0, wz, true, 1.15);
      if (dPiste < bord) id = B.piste;
      else if (wx >= -121 && vnoise(wx / 1.7, wz / 1.7, 78) > 0.42) id = B.eclats;
      g.set(x, 0, z, id);
    }
  solPied = g;
  return g;
}
const POS_SOL: V3 = [SOL.x0, -1, SOL.z0];

/** Blocs déjà livrés, en attente au pied du gradin (centres des bases) : hors champ à gauche, ils strient le sol de leurs ombres. */
const EN_ATTENTE: { p: V3; lacet: number; cellule: V3 }[] = [
  { p: [X_PISTE - 5.7, 0, Z_ARRET + 3.5], lacet: 8, cellule: [3, 0, 1] },
  { p: [X_PISTE - 5.9, 1, Z_ARRET + 3.4], lacet: -5, cellule: [7, 1, 2] },
  { p: [X_PISTE - 6.6, 0, Z_ARRET + 1.2], lacet: 14, cellule: [5, 0, 9] },
  { p: [X_PISTE - 5.2, 0, Z_ARRET - 9.5], lacet: -9, cellule: [1, 0, 4] },
  { p: [X_PISTE + 0.85, 0, Z_ARRET - 11.6], lacet: 0, cellule: [9, 0, 3] },
  { p: [X_PISTE + 0.85, 0, Z_ARRET - 12.75], lacet: 3, cellule: [2, 0, 7] },
  { p: [X_PISTE + 0.8, 1, Z_ARRET - 12.2], lacet: -4, cellule: [4, 1, 5] },
];
/** Éclats de taille épars au premier plan (petits cubes clairs, chacun avec son ombre longue). */
const ECLATS_SOL: { p: V3; t: number; lacet: number }[] = Array.from({ length: 12 }, (_, i) => {
  const a = vnoise(i * 3.1, 0.7, 81), b = vnoise(0.4, i * 2.3, 82), c = vnoise(i * 1.7, i * 0.9, 83);
  return { p: [X_PISTE - 4.4 + 2.9 * a, 0, Z_ARRET + 2.6 - 3.4 * b] as V3, t: 0.05 + 0.08 * c, lacet: 90 * a };
});

/** Blocs livrés sur la terrasse, hors champ à gauche du cadrage final (leurs ombres strient le dallage), et un éclat au premier plan. */
const EN_HAUT: { p: V3; lacet: number; cellule: V3; taille?: number }[] = [
  { p: [LOG.sol[0] - 5.5, R.yTerrasse, LOG.sol[2] + 3.2], lacet: 6, cellule: [3, 0, 1] },
  { p: [LOG.sol[0] - 5.45, R.yTerrasse + 1, LOG.sol[2] + 3.25], lacet: -7, cellule: [7, 1, 2] },
  { p: [LOG.sol[0] - 6.5, R.yTerrasse, LOG.sol[2] + 5.4], lacet: -10, cellule: [5, 0, 9] },
  { p: [LOG.sol[0] - 6.55, R.yTerrasse + 1, LOG.sol[2] + 5.35], lacet: 4, cellule: [1, 1, 4] },
  { p: [LOG.sol[0] - 1.55, R.yTerrasse, LOG.sol[2] + 4.15], lacet: 25, cellule: [4, 0, 6], taille: 0.35 },
];

export const S11_CONVOI: OptionsConvoi = {
  de: [X_PISTE, 0, Z_ARRET + 10],
  vers: [X_PISTE, 0, Z_ARRET],
  ancre: 'arrivee',
  // le premier à-coup est celui de la fin de S10 (même image : la coupe tombe dans le mouvement), le dernier sur « tirait »
  aCoups: [REPRISE, TIRAIT],
  pas: 0.32,
  haleurs: 8,
  detailles: 'tous',
  charge: 'notre',
  lache: LACHE,
  regardLache: -40, // vers leur droite : la pyramide
  ecartFiles: 1.5, // (tour 2) comme en S09 et S10 : de face, on voit notre bloc entre les deux files
  eventailRegard: 70, // (tour 2) chacun regarde à sa façon : plus trois clones dans la même pose
  decalage: 3.5, // (tour 2) ils lâchent l'un après l'autre
  graine: 'heros',
};
export const A_COUPS_S11 = aCoupsConvoi(S11_CONVOI);
export const ARRET_BLOC = instantsConvoi(S11_CONVOI).arrive;
const BLOC_ARRETE = reperesConvoi(ARRET_BLOC + 30, S11_CONVOI).bloc;

// ——— les caméras ———
const camDe = (c: number[], bokeh = 0): Cam => ({ pos: [c[0], c[1], c[2]], target: [c[3], c[4], c[5]], fov: c[6], bokeh });
/** (1) au pied : derrière l'équipe, très bas, le flanc au soleil à droite, l'arête en gradins qui monte sur le ciel */
const PIED: Cam[] = ([
  [X_PISTE - 2.5, 0.18, Z_ARRET + 4.6, X_PISTE + 2.0, 1.5, Z_ARRET - 5.6, 56],
  [X_PISTE - 2.3, 0.2, Z_ARRET + 4.3, X_PISTE + 2.1, 1.6, Z_ARRET - 5.8, 56],
]).map((c) => ({ ...camDe(c, 1), focus: 5.6 }));
/**
 * (1 bis, tour 1) « Qui tirait les blocs ? On le sait. » se dit sur des VISAGES : caméra de trois quarts face, au
 * nord-ouest de l'équipe (soleil du soir dans le dos de la caméra : visages éclairés), le flanc au soleil derrière eux.
 * La vue de dos (PIED) ne sert plus qu'au départ de la remontée : coupe franche sur « Comment ».
 */
/**
 * (Tour 2) La caméra ne regarde plus LE MUR (79 % de beige, 0 % de ciel, un mur de briques vertical, l'équipe dans le quart
 * bas gauche) : placée devant l'équipe, à hauteur de poitrine, elle regarde LE LONG du flanc vers le sud. Le flanc monte à
 * gauche et se découpe sur le ciel du soir (on lit une PENTE), le plateau s'ouvre à droite, les visages viennent vers
 * nous (l'équipe tire vers le nord) et notre bloc est au bout de la piste, entre les deux files.
 * Mode essai : --props={"c5essais":[{"f":1123,"face":[dx,dy,dz,cx,cy,cz,focale]}]} (par rapport à [X_PISTE, 0, Z_ARRET]).
 */
// (réglé sur mes essais, out/blocs/pyramide/tour2/s11_e1.jpg et s11_e2.jpg : presque dans l'axe de la piste, pour que notre
// bloc se voie ENTRE les deux files ; de trois quarts il était caché par les haleurs, ou le mur redevenait un mur)
const FACE_DEFAUT = [-0.45, 1.1, -12.0, 0.15, 1.55, -2.4, 52];
type EssaiC5 = { f: number; face?: number[]; visages?: number };
const ESSAIS_C5 = ((typeof window === 'undefined' ? {} : getInputProps()) as { c5essais?: EssaiC5[] }).c5essais;
const faceDe = (d: number[]): Cam[] =>
  ([
    [X_PISTE + d[0], d[1], Z_ARRET + d[2], X_PISTE + d[3], d[4], Z_ARRET + d[5], d[6]],
    [X_PISTE + d[0] + 0.25, d[1] + 0.05, Z_ARRET + d[2] + 0.55, X_PISTE + d[3], d[4] + 0.05, Z_ARRET + d[5], d[6]],
  ]).map((c) => ({ ...camDe(c, 1), focus: Math.hypot(d[0] - d[3], d[2] - d[5]) * 0.72 }));
const FACE: Cam[] = faceDe(FACE_DEFAUT);
/** (2) la remontée : droit dans la pente du flanc ouest, le regard sur l'arête nord-ouest, puis le coin et la rangée */
const MONTEE: Cam[] = ([
  [X_PISTE - 6, 9, Z_ARRET + 8, -110, 21, -98, 54],
  [-112, 30, Z_ARRET + 9, -92, 44, -88, 54],
  [-92, 56, Z_ARRET + 9, -74, 66, -74, 52],
  [-70, R.yTerrasse + 7.5, -50, -46, R.yTerrasse + 3, -58.5, 50],
]).map((c) => camDe(c, 0));
/** (3) l'arrivée : la rangée, le logement vide au centre gauche, le ciel et le vide derrière */
const ARR = [LOG.sol[0] - 2.6, R.yTerrasse + 1.75, LOG.sol[2] + 8.0, LOG.sol[0] + 0.3, R.yTerrasse + 0.42, LOG.sol[2] + 0.5, 30];
const POSE: Cam = { ...camDe(ARR, 0.8), focus: 9.6 };
const POSE_FIN: Cam = { ...POSE, pos: [POSE.pos[0] + 0.22, POSE.pos[1] - 0.05, POSE.pos[2] - 0.38] };

export function camS11(f: number, face: Cam[] = FACE): Cam {
  if (f <= DECOLLE) {
    // lente poussée vers le bloc ; petite secousse quand il bute contre le gradin
    const k = sat((f - S.from) / (DECOLLE - S.from));
    const base = camCourbe(face, k * k * (3 - 2 * k) * 0.6 + k * 0.4);
    return shake(base, f, ARRET_BLOC, 0.03, 10, 9);
  }
  if (f < ARRIVEE) {
    // départ lent, de plus en plus vite, freinage court à l'arrivée (la pointe de vitesse est aux trois quarts)
    const s = (f - DECOLLE) / (ARRIVEE - DECOLLE);
    const u = 1 - Math.pow(1 - Math.pow(s, 2.6), 1.9);
    // elle s'incline dans la pente pendant la pointe de vitesse (sensation d'envol), se redresse avant de se poser
    return { ...camCourbe([PIED[PIED.length - 1], ...MONTEE, POSE], u), roll: -7 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * Math.sin(Math.PI * s) };
  }
  // posée : elle continue de glisser très lentement vers le trou jusqu'à la dernière image
  const k = sat((f - ARRIVEE) / (S.to + 30 - ARRIVEE));
  const base = camCourbe([POSE, POSE_FIN], 1 - (1 - k) * (1 - k));
  return shake(base, f, INTERRO, 0.02, 9, 9);
}

// ——— Mondo (moment 4) : il monte de derrière la rangée, à droite du logement ———
const DIT = extraitVoix(L11, ['On', 1]);
// (tour 1 : taille 0,6 → 0,8, environ 345 px : ses gestes se lisent)
// (tour 2 : un rien plus bas — son sommet frôlait le filigrane — et 0,3 plus loin : plus de liseré vert sur l'arête de la rangée ;
// 0,2 plus bas, essayé, le cachait à moitié derrière la rangée quand il se penche)
const M = [2.75, 1.38, -4.55, 0.8];
/** centre du corps (monde) : au-dessus du vide, derrière le rang du bord, à droite du logement */
const MONDO_AT: V3 = [LOG.sol[0] + M[0], R.yTerrasse + M[1], LOG.sol[2] + M[2]];
const TROU: V3 = [LOG.centre[0], LOG.centre[1] + 0.2, LOG.centre[2]];
export const propsMondoS11 = (f: number): MondoGuideProps => ({
  f,
  cam: camS11,
  depuis: ARRIVEE - 6,
  monde: { at: MONDO_AT, taille: M[3] },
  voix: DIT,
  lumiere: LUMIERE_MONDO.soir,
  ombre: false,
  verve: 0.7,
  gestes: [
    // il monte en regardant le trou (inquiet, léger vertige)
    G.surgir({ a: MONDO_MONTE, de: [0, -1.75, 0], coucou: false, expression: 'inquiet' }),
    G.regarder({ debut: MONDO_MONTE - 6, fin: ON_DEBAT + 2, vers: TROU }),
    // « On en débat encore. » face caméra : la lune penche d'un côté, puis de l'autre (deux avis), puis se lève
    G.balancer({ debut: ON_DEBAT, milieu: DEBAT, fin: ENCORE }),
    // (tour 1 : la lune au menton, près du visage : « on se le demande » ; levée, elle n'était qu'un carré perdu dans le ciel)
    G.menton({ debut: ENCORE, fin: FIN_ENCORE + 9 }),
    G.sursauter({ a: INTERRO + 1, force: 0.7, duree: 8 }),
    // dernière image : penché sur le trou, curieux (tenu jusqu'à la fin de marque)
    // (tour 2 : penché de 26° au lieu de 22, et son REGARD plonge dans le logement : il regardait vers le « ? »)
    G.pencher({ debut: FIN_ENCORE + 9, fin: S.to + 60, vers: TROU, angle: 26, expression: 'curieux' }),
    G.regarder({ debut: FIN_ENCORE + 9, fin: S.to + 60, vers: TROU }),
    // les yeux restent ouverts sur la dernière image (pas de clignement au moment où la fin de marque s'enchaîne)
    G.exprimer({ debut: FIN_ENCORE + 9, fin: S.to + 60, paupiere: 0 }),
  ],
});

// (tour 1 : la lumière dorée de S09-S10 — le sol prend la lumière « du ciel », qu'on dore — : le sol clair ne vire plus au blanc rosé)
const LOOK_PIED = { ...DESERT_SOIR, horizon: LOOK_PISTE_SOIR.horizon, zenith: LOOK_PISTE_SOIR.zenith, brumeCiel: LOOK_PISTE_SOIR.brumeCiel, skyLight: LOOK_PISTE_SOIR.skyLight, groundLight: LOOK_PISTE_SOIR.groundLight, hemiIntensity: LOOK_PISTE_SOIR.hemiIntensity, saturation: LOOK_PISTE_SOIR.saturation };
/** en haut, la brume du lointain tire un peu vers le rose du soir : la rangée au soleil, le « ? » jaune et Mondo s'en détachent */
// (tour 2 : une bande de couchant derrière Mondo et le « ? », zénith bleu : le ciel était un aplat rose #d4bbb0 sans horizon)
const LOOK_HAUT = { ...lookAssise(DESERT_SOIR), fog: '#dfb39b', horizon: '#f6c88e', zenith: '#6a78c0', brumeCiel: 0.04 };

export const PlanS11: React.FC<{ f: number }> = ({ f: brut }) => {
  const essai = ESSAIS_C5 ? ESSAIS_C5[Math.min(ESSAIS_C5.length - 1, Math.max(0, brut - S.from))] : undefined;
  const f = essai ? essai.f : brut;
  const cam = camS11(f, essai?.face ? faceDe(essai.face) : FACE);
  const enHaut = sat((f - DECOLLE) / (ARRIVEE - 10 - DECOLLE));
  const look = mixLook(LOOK_PIED, LOOK_HAUT, enHaut);
  const d = dist(cam.pos, cam.target);
  const ombre = Math.max(11, Math.min(110, d * 1.15));
  const auPied = f < DECOLLE + 16;
  const r = reperesConvoi(f, S11_CONVOI);
  // calques accrochés à la 3D
  const viseBloc = viser(cam, r.bloc);
  // (tour 2 : cadre recentré sur le trou — il débordait de 115 px à gauche)
  const viseTrou = viser(cam, [LOG.centre[0] + 0.14, LOG.centre[1], LOG.centre[2]], 1, 1.0);
  const dessusRangee = project(cam, [LOG.centre[0], R.yRangee, LOG.sol[2] + 0.5], W, H);
  return (
    <>
      <Stage width={W} height={H} cam={cam} look={look} shadowSize={ombre} frame={f}>
        <AssiseTravail cote="ouest" vides={[4]} plateau={false} />
        <PlateauLointain y={-0.5} ombrePyramide={76} brumeBasse={0.0008} />
        <VoxelWorld grid={grillePied()} position={POS_SOL} tint={tintDesert} nuance={nuanceDesert} />
        <ContourPointille depuis={R.yRangee} pas={3.5} pxMax={30} />
        {auPied ? (
          <>
            {/* le même appoint chaud vertical qu'en S09-S10 (raccord de la couleur du sol) ; il s'éteint pendant la remontée */}
            {/* (tour 2 : × 0,6 ici : l'ombre au sol, orange, était plus saturée que le sable éclairé) */}
            <directionalLight {...APPOINT_SOL} intensity={APPOINT_SOL.intensity * 0.6 * (1 - enHaut)} />
            {/* (tour 2) les visages viennent vers nous à contre-jour : un projecteur étroit les rattrape */}
            {f <= DECOLLE ? <LampeVisage de={[cam.pos[0], cam.pos[1] + 0.9, cam.pos[2]]} vers={[X_PISTE, 1.3, Z_ARRET - 6]} intensite={essai?.visages ?? 30} angle={26} portee={20} couleur="#fff2e4" /> : null}
            {EN_ATTENTE.map((b, i) => (
              <BlocPierre key={`a${i}`} position={b.p} rotation={[0, b.lacet, 0]} cellule={b.cellule} ombreContact={b.p[1] === 0} />
            ))}
            {ECLATS_SOL.map((e, i) => (
              <BlocPierre key={`e${i}`} position={e.p} rotation={[0, e.lacet, 0]} taille={e.t} variante={i % 3 ? 'calcaire' : 'moyen'} cellule={[i, 0, 2]} ombreContact={false} />
            ))}
            <Convoi f={f} {...S11_CONVOI} />
            {/* le bloc bute contre le gradin : bouffée de poussière au pied du mur */}
            <Poussiere f={f} origine={[X_PISTE + 0.75, 0.05, Z_ARRET - 0.9]} depart={ARRET_BLOC - 1} quantite={46} etendue={[0.25, 0.02, 0.9]} direction={[-0.5, 0.7, -0.6]} taille={1.0} force={1.3} vie={26} sol={0} graine={11} />
            <Poussiere f={f} origine={[X_PISTE + 0.6, 0.1, Z_ARRET - 0.6]} depart={ARRET_BLOC} quantite={16} etendue={[0.3, 0.05, 0.8]} direction={[-0.4, 0.8, -0.4]} taille={2.6} force={0.7} vie={34} voile={0.14} sol={0} graine={12} />
          </>
        ) : null}
        {/* (tour 1) en haut : deux piles de blocs HORS CHAMP à gauche, leurs ombres longues du soir rayent le dallage en diagonale
            (39 % de dallage sans une ombre sur la dernière image), et un éclat flou au premier plan en bas à gauche */}
        {!auPied
          ? EN_HAUT.map((b, i) => <BlocPierre key={`h${i}`} position={b.p} rotation={[0, b.lacet, 0]} cellule={b.cellule} taille={b.taille} ombreContact={b.p[1] === R.yTerrasse} />)
          : null}
        {/* (monté 4 images seulement avant qu'il jaillisse : plus tôt, sa lune flotterait seule dans le ciel) */}
        {f >= MONDO_MONTE - 4 ? <MondoGuide {...propsMondoS11(f)} /> : null}
      </Stage>
      {/* (1) « notre bloc » */}
      {f < DECOLLE + 8 ? (
        // (tour 2 : le cadre seul — l'étiquette « NOTRE BLOC », déjà lue en S05 et S06, touchait la tête d'un haleur)
        <CadreVisee f={f} {...viseBloc} debut={VERROU - CADRE_VERROU} fin={DECOLLE - 2} />
      ) : null}
      {/* (3) la place de notre bloc : un viseur vide, en tirets, puis le grand « ? » */}
      {f >= ARRIVEE - 5 ? <CadreVisee f={f} {...viseTrou} vide debut={ARRIVEE - 5} /> : null}
      <Interrogation f={f} x={dessusRangee.x - 6} y={dessusRangee.y - 215} debut={INTERRO} px={22} />
    </>
  );
};
