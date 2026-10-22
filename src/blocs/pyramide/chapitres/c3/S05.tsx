import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { E, wobble } from '../../../../anim/motion';
import { Humain, leveeLevier } from '../../../persos/Humain';
import { Plateau } from '../../decors/Plateau';
import { Carriere, LOOK_CARRIERE, REPERES_CARRIERE as RC } from '../../decors/Carriere';
import { Eclats, Poussiere } from '../../objets';
import { CADRE_VERROU, CadreVisee, TAMPON_CHUTE, TamponTexte, TEXTES, viser } from '../../habillage/ui';
import { motDe, SHOTS } from '../../timing';
import { camOrbite, H, RACCORD, W } from './commun';

// S05 — LA CARRIÈRE (L05 « Sans fer ni chariot à roues : du cuivre, de la pierre, du bois. »)
// Un seul décor (Plateau + Carriere), quatre temps, tous calés sur les mots :
//   1. dès la coupe : plan moyen sur les deux niveaux, deux carriers qui frappent en décalé (tic, tac) ; le tampon
//      « IL Y A PLUS DE 4 500 ANS » claque sur le silence et s'efface avant « chariot » ; la caméra monte du carrier
//      du bas vers celui du haut et se resserre ;
//   2. « cuivre » : plan rapproché, le ciseau de cuivre frappé au maillet de bois sur la saignée de notre bloc ;
//   3. « pierre » : le pic à tête de pierre sombre entaille la saignée du second bloc ;
//   4. « bois » : deux leviers de bois pèsent, NOTRE BLOC se décolle d'un cran ; le cadre de visée se verrouille dessus
//      et la caméra vient le centrer : c'est le cadrage de la première image de S06 (raccord).

const S = SHOTS.S05;
const CH = RC.carriers.haut, CB = RC.carriers.bas;
/**
 * Contournement d'un défaut de REPERES_CARRIERE.carriers.haut : sa `cible` a le signe de x du côté du maillet
 * (cote = +1), si bien que le ciseau tombait à 0,85 de `outil`, au milieu du dessus de notre bloc. Avec x retourné
 * (la convention cibleTaille(cote) de l'ouvrier), la pointe du ciseau tombe pile sur `outil`, dans la saignée sud.
 */
const CIBLE_CISEAU: V3 = [-CH.cible[0], CH.cible[1], CH.cible[2]];
const NB = RC.notreBloc.avant;
const Y_HAUT = RC.niveaux.plateforme, Y_FOND = RC.niveaux.fond;

// ——— la partition (images GLOBALES, tout vient des mots) ———
const CHARIOT = motDe('L05', 'chariot');
const CUIVRE = motDe('L05', 'cuivre');
const PIERRE = motDe('L05', 'pierre');
const BOIS = motDe('L05', 'bois');
/** coupe vers le pic, un peu avant le mot (le pic est levé à la coupe, il s'abat sur le mot) */
const COUPE_PIERRE = PIERRE - 5;
/** coupe vers les leviers : sur le « du » de « du bois » (les deux hommes sont en plein élan) */
const COUPE_BOIS = motDe('L05', 'du', 1) - 2;
/** les leviers s'abattent : le poids arrive 4 images après l'instant donné à l'action */
const APPUI = BOIS - 4;
/** coups de maillet : réguliers depuis la coupe, le quatrième PILE sur « cuivre », un dernier pendant le mot */
const PREMIER_COUP = S.from + 12; // après le claquement du tampon (S.from + 6), pour que les deux chocs ne se marchent pas dessus
const COUPS_TAILLE = [0, 1, 2, 3].map((i) => Math.round(PREMIER_COUP + ((CUIVRE - PREMIER_COUP) * i) / 3)).concat(CUIVRE + 14);
/** coups de pic : le premier dès la coupe, puis à contretemps des coups de maillet (tic, tac), puis PILE sur « pierre », et un second pendant le mot */
const COUPS_PIC = [PREMIER_COUP - 9, ...COUPS_TAILLE.slice(0, -1).map((t, i) => Math.round((t + COUPS_TAILLE[i + 1]) / 2)), PIERRE, PIERRE + 13];
/** le cadre de visée part quand le bloc se soulève, se verrouille CADRE_VERROU images plus tard */
const VISEE = BOIS - 2;

export const S05_INSTANTS = {
  tampon: S.from + TAMPON_CHUTE,
  coupsTaille: COUPS_TAILLE,
  coupsPic: COUPS_PIC,
  coupePierre: COUPE_PIERRE,
  coupeBois: COUPE_BOIS,
  appui: APPUI,
  decolle: BOIS,
  verrou: VISEE + CADRE_VERROU,
};

// ——— caméras ———
/** plan moyen du début : le carrier du bas et son bloc au milieu, celui du haut et notre bloc au-dessus à droite, le ciel en haut */
const C_LARGE: Cam = { pos: [-127.4, -9.7, 207.9], target: [-135.3, -10.35, 215.1], fov: 44 };
/**
 * (Tour 1) « cuivre » vu de l'EST-NORD-EST (proche de la caméra du décor REPERES_CARRIERE.cameras.s05Haut) : derrière le carrier, la bande
 * sombre du redan à l'ombre ; notre bloc a une face au soleil et une face à l'ombre (avant : plein ouest, beige sur beige).
 */
// (réglé sur image : plus à l'est que la caméra du décor, sinon le maillet qui s'abat passe DEVANT le visage du carrier)
// (tour 2 : flou de fond accentué sur les trois gros plans — 1,5 → 2,5, 2 → 3, 1,2 → 2 : la paroi ocre, de la même teinte
// que la peau et les blocs, se fond en aplat et le sujet s'en décolle)
const C_HAUT: Cam = { pos: [-131.0, -8.3, 214.4], target: [-136.8, -9.0, 216.0], fov: 32, bokeh: 2.5 };
const C_HAUT2: Cam = { pos: [-131.25, -8.33, 214.47], target: [-136.8, -9.0, 216.0], fov: 31, bokeh: 2.5 };
/** puis la caméra plonge sur l'outil : le ciseau de cuivre (orangé, il accroche le soleil) sous le maillet de bois */
// (tour 1 : la cible glisse de 0,25 vers le nord, la caméra tourne à droite : le visage du carrier ne sort plus du cadre)
const C_CISEAU: Cam = { pos: [-133.0, -8.52, 216.42], target: [CH.outil[0], CH.outil[1] + 0.2, CH.outil[2] - 0.33], fov: 30, bokeh: 3 };
const C_CISEAU_FIN: Cam = { pos: [-133.15, -8.54, 216.4], target: [CH.outil[0], CH.outil[1] + 0.2, CH.outil[2] - 0.33], fov: 30, bokeh: 3 };
/** « pierre » : plein est, un peu au-dessus ; la saignée s'ouvre face à nous entre les deux blocs, le visage du carrier au-dessus */
// (tour 1 : même axe nord-est → sud-ouest que « cuivre », la caméra du décor cameras.s05Bas : bloc à deux tons, gradins au soleil au fond)
const C_PIERRE: Cam = { pos: [-129.6, -10.3, 211.9], target: [-134.2, -11.0, 215.0], fov: 36, bokeh: 2 };
const C_PIERRE_FIN: Cam = { pos: [-129.85, -10.33, 212.07], target: [-134.2, -11.0, 215.0], fov: 35, bokeh: 2 };
/** « bois » : presque de profil depuis l'est, un peu en plongée ; notre bloc à gauche, les deux leviers sur leurs cales, les deux hommes à droite */
const MILIEU_LEVIER: V3 = [-136.5, -9.5, 214.35];
// (tour 1 : le regard tourne de l'ouest vers le SUD-OUEST, caps −76/−78 → −57/−59 : au fond, le redan à l'ombre et une
// bande de ciel au lieu de la paroi ouest en plein soleil ; notre bloc a une face au soleil et une face à l'ombre)
// (tour 2, réglé sur images par la revue : plus près, 9,2 → 7,2, et recadré : le bloc et les deux hommes occupent 60 % de la
// largeur entre y 540 et 1180 ; avant, la paroi ocre unie remplissait la moitié basse de l'image)
// (puis décalé de 0,2 à −0,05 / −0,3 bloc vers la droite : pendant la poussée vers le raccord, notre bloc et son viseur sortaient du cadre à gauche)
const C_LEVIER: Cam = camOrbite(MILIEU_LEVIER, -57, -9, 7.2, 44, [-0.05, 0.25], { bokeh: 1 });
const C_LEVIER2: Cam = camOrbite(MILIEU_LEVIER, -59, -8.5, 7.0, 44, [-0.3, 0.25], { bokeh: 1 });
/** fin du plan : notre bloc centré, à la taille et à la place exactes qu'il a sur la première image de S06 */
const C_BLOC: Cam = camOrbite(RC.notreBloc.pose(1, 'nord').centre, -47, -2, RACCORD.distance, RACCORD.fov, RACCORD.decal, { bokeh: 1.2 });
/** la poussée vers le bloc dure 9 images après le décollement (elle finit sur la dernière image du plan avec le minutage actuel) */
const FIN_POUSSEE = Math.min(S.to - 1, BOIS + 10);

export function camS05(f: number): Cam {
  if (f < COUPE_PIERRE) return camKeys(f, [[S.from, C_LARGE], [CUIVRE - 3, C_HAUT, E.inOut], [CUIVRE + 3, C_HAUT2, E.linear], [CUIVRE + 13, C_CISEAU, E.inOut], [COUPE_PIERRE, C_CISEAU_FIN, E.linear]]);
  if (f < COUPE_BOIS) {
    // chaque coup de pic secoue un peu le cadre
    let cam = camKeys(f, [[COUPE_PIERRE, C_PIERRE], [COUPE_BOIS, C_PIERRE_FIN, E.linear]]);
    for (const t of COUPS_PIC) if (t >= COUPE_PIERRE) cam = shake(cam, f, t, 0.025, 11, 9);
    return cam;
  }
  const base = camKeys(f, [[COUPE_BOIS, C_LEVIER], [BOIS + 1, C_LEVIER2, E.linear], [FIN_POUSSEE, C_BLOC, E.inOut]]);
  return shake(base, f, BOIS, 0.035, 10, 8);
}

/**
 * (Tour 2) Lumières d'appoint de la fosse, partagées avec S06.
 * APPOINT_FOSSE : chaude, à la VERTICALE, sans ombre : le sol à l'ombre des parois ne recevait que le bleu du ciel
 * (#555d67, teinte 213° : une flaque d'eau au fond de la carrière sur un téléphone) ; il devient brun chaud.
 */
export const APPOINT_FOSSE = { position: [0, 100, 0] as V3, color: '#ffc890', intensity: 0.5 };
/** les gros plans « cuivre » et « pierre » : un rien moins saturés (la paroi ocre à 0,63 de saturation mangeait le sujet) */
const LOOK_GROS_PLANS = { ...LOOK_CARRIERE, saturation: 0.06 };

export const PlanS05: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const l = f - S.from;
  const cam = camEssai ?? camS05(f);
  const tailleur = f < COUPE_PIERRE; // le carrier du haut tient le ciseau ; ensuite il est au levier
  const levier = f >= COUPE_PIERRE; // les deux hommes se mettent aux leviers pendant que le pic travaille
  const planLevier = f >= COUPE_BOIS;
  const appuiLocal = [APPUI - S.from];
  const levee = leveeLevier(l, appuiLocal);
  // le bloc suit le bec des leviers, avec un petit rebond quand il se décolle
  const decolle = Math.min(1.3, Math.max(0, levee + (f >= BOIS ? wobble(f, BOIS, 0.16, 3.2, 6.5) : 0)));
  const pose = RC.notreBloc.pose(decolle, 'nord');
  const piedNord: V3 = [NB.base[0], Y_HAUT + 0.04, NB.base[2] - 0.5];
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={f >= CUIVRE - 3 && f < COUPE_BOIS ? LOOK_GROS_PLANS : LOOK_CARRIERE} {...RC.ombres}>
        <Plateau />
        <Carriere cote="nord" decolle={decolle} />
        <directionalLight {...APPOINT_FOSSE} />
        {/* l'homme au pic travaille à l'ombre du redan : une lampe chaude près de la caméra rattrape son visage */}
        {f >= COUPE_PIERRE && f < COUPE_BOIS ? <pointLight position={[cam.pos[0], cam.pos[1] + 0.5, cam.pos[2]]} color="#ffe2c0" intensity={9} distance={12} decay={1.2} /> : null}

        {/* niveau du haut : le ciseau de cuivre frappé au maillet de bois (aucune étincelle : seulement des éclats de calcaire) */}
        {tailleur ? (
          <>
            <Humain f={l} action="taille" tenue="ouvrier" graine="ouni" at={CH.at} yaw={CH.lacet} cible={CIBLE_CISEAU} cote={CH.cote} instants={COUPS_TAILLE.map((t) => t - S.from)} />
            <Eclats f={f} origine={CH.outil} depart={COUPS_TAILLE} direction={[0.8, 1, -0.5]} quantite={6} taille={0.9} force={0.9} sol={Y_HAUT + 1} graine={3} />
            <Poussiere f={f} origine={CH.outil} depart={COUPS_TAILLE} quantite={9} taille={0.7} force={0.6} vie={14} graine={4} />
          </>
        ) : null}

        {/* niveau du bas : le pic à tête de pierre sombre entaille la saignée, à contretemps */}
        {planLevier ? null : (
          <>
            <Humain f={l} action="pic" tenue="ouvrier" graine="hemi" at={CB.at} yaw={CB.lacet} cible={CB.cible} cote={CB.cote} instants={COUPS_PIC.map((t) => t - S.from)} />
            <Eclats f={f} origine={CB.outil} depart={COUPS_PIC} direction={[1, 1, -0.2]} quantite={7} taille={0.9} force={1} sol={Y_FOND} graine={7} />
            <Poussiere f={f} origine={CB.outil} depart={COUPS_PIC} quantite={10} taille={0.75} force={0.7} vie={15} graine={8} />
          </>
        )}

        {/* « bois » : deux leviers posés sur leurs cales au nord du bloc ; le second homme pèse un temps après le premier */}
        {levier
          ? RC.leviersNord.map((lv, n) => (
              <Humain key={n} f={l - n * 3} action="levier" tenue="ouvrier" graine={n ? 'mer' : 'ouni'} at={lv.pieds} yaw={lv.lacet} instants={appuiLocal} tient={40} />
            ))
          : null}
        {planLevier ? (
          <>
            <Poussiere f={f} origine={piedNord} depart={BOIS - 1} etendue={[0.45, 0, 0.05]} direction={[0.5, 0.6, -1]} quantite={30} taille={0.8} force={1.2} vie={22} sol={Y_HAUT} graine={11} />
            <Poussiere f={f} origine={piedNord} depart={BOIS} etendue={[0.4, 0.05, 0.1]} direction={[0.4, 0.5, -1]} quantite={9} taille={2.4} force={0.6} vie={26} voile={0.15} graine={12} />
            <Eclats f={f} origine={piedNord} depart={BOIS - 1} direction={[0.6, 1, -0.9]} quantite={7} sol={Y_HAUT} graine={13} />
          </>
        ) : null}
      </Stage>

      <>
          {/* la date : elle claque sur le silence d'avant la voix et a disparu avant « chariot » */}
          <TamponTexte f={f} debut={S.from} fin={CHARIOT - 8} />
          {/* notre bloc : le cadre se verrouille pendant qu'il se décolle ; il reste en place à la coupe (repris par S06) */}
          {planLevier ? <CadreVisee f={f} {...viser(cam, pose.centre)} debut={VISEE} etiquette={TEXTES.notreBloc} /> : null}
      </>
    </AbsoluteFill>
  );
};
