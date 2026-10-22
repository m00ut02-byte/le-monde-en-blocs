import { CHAPITRES, motAt, SHOTS } from '../../timing';

// Minutage du chapitre C4 (plans S08, S09) : TOUT est dérivé de SHOTS / motAt (images GLOBALES).
// Quand la voix change, le chapitre suit. Aucun numéro d'image en dur ici, seulement des écarts
// (en images) autour des mots de la voix.
// Remontage sur la voix ElevenLabs (10/10/2026) : les actions sont recalées mot par mot ; les tenues
// de fin de plan sont accrochées à la fin du plan (S08.to) ou au début de la phrase suivante (L09),
// si bien qu'un GAP_MIN ajouté dans timing.ts allonge la tenue sans rien décaler d'autre.

export const S08 = SHOTS.S08;
export const S09 = SHOTS.S09;
export const C4_DEBUT = CHAPITRES.C4.from;
export const C4_FIN = CHAPITRES.C4.to;

// ——— S08 : la coupe de la hutte (L07 « Le but : un lac assez profond pour que l'entrée de la hutte
// reste sous l'eau, même sous la glace. ») ———
// mots : 0 Le · 1 but · 2 un · 3 lac · 4 assez · 5 profond · 6 pour · 7 que · 8 l'entrée · 9 de · 10 la
//        11 hutte · 12 reste · 13 sous · 14 l'eau · 15 même · 16 sous · 17 la · 18 glace
const L7 = (i: number) => motAt('L07', i);
export const T8 = {
  /** le castor nage déjà au large (sous l'eau) au début du plan */
  nageDebut: S08.from,
  /** la caméra a fini de glisser du lac vers la hutte (cadre large : chambre + tunnel + entrée) sur « pour » */
  cadreHutte: L7(6),
  /** il passe la sortie du tunnel sur « l'entrée » */
  entree: L7(8),
  /** la caméra pousse vers la chambre pendant qu'il remonte le tunnel (« la hutte ») */
  pousseeDebut: L7(9) + 1,
  pousseeFin: L7(12) - 2,
  /** il jaillit du trou du plancher dans la chambre, juste avant « reste » */
  jaillit: L7(12) - 3,
  /** il atterrit sur la litière */
  atterrit: L7(12) + 5,
  /** il s'ébroue */
  ebroue: L7(12) + 9,
  /** passage à l'hiver (feuilles, neige, puis glace entre 30 % et 95 %) : complet sur « glace » */
  hiverDebut: L7(14) - 2,
  hiverFin: L7(18) + 3,
  /** la caméra recule vers la coupe entière sur « même » ; elle est posée sur « sous (la glace) » */
  reculDebut: L7(15) - 2,
  reculFin: L7(16) + 2,
  /** étiquette ENTRÉE (1re fois) : le panneau finit d'éclore sur « l'entrée » */
  etiquetteEntree: L7(8) - 9,
  etiquetteEntreeFin: L7(9) + 2,
  /** étiquette GLACE : le panneau finit d'éclore sur « glace » */
  etiquetteGlace: L7(18) - 12,
  /** étiquette ENTRÉE (rappel, sous la glace) : juste après GLACE */
  etiquetteEntree2: L7(18) - 6,
  /** un second castor passe sous la glace vers l'entrée (le plan final ne reste pas figé) */
  nageur2Debut: L7(15),
  /** mots repères */
  profond: L7(5),
  glace: L7(18),
};

// ——— S09 : l'accéléré 1980 → 1990 (L08) puis les générations (L09) ———
// L08 : 0 En · 1 1980 · 2 il · 3 n'existait · 4 pas · 5 10 · 6 ans · 7 plus · 8 tard · 9 il · 10 était · 11 là
// L09 : 0 Bâti · 1 par · 2 des · 3 générations · 4 de · 5 castors
const L8 = (i: number) => motAt('L08', i);
const L9 = (i: number) => motAt('L09', i);
export const T9 = {
  /** le compteur apparaît sur « 1980 » (valeur 1980) */
  compteurDebut: L8(1) - 3,
  /** les années défilent à partir de « 10 ans plus tard » */
  roule: L8(5) - 6,
  /** 1990 sur « là » */
  compteurFin: L8(11),
  /** le compteur sort quand la caméra plonge (il ne reste pas sur les têtes) */
  compteurSortie: L9(0) - 6,
  /** tracé fantôme du futur barrage : il se dessine d'un bout à l'autre pendant « 1980, il n'existait pas » */
  fantome: L8(1) + 12,
  fantomeFin: L8(4),
  /** le barrage pousse d'un bout à l'autre pendant « 10 ans plus tard » : complet sur « il était » */
  barrageDebut: L8(5) - 4,
  barrageFin: L8(10),
  /** le lac monte (un peu en retard sur le barrage) : plein sur « là » */
  lacDebut: L8(5) + 4,
  lacFin: L8(11) + 2,
  /** les saisons défilent du défilement des années jusqu'à la fin des générations */
  saisonsDebut: L8(5) - 8,
  saisonsFin: S09.to - 10,
  /** tenue sur le barrage complet (« il était là »), puis la caméra plonge vers la crête pendant « Bâti par des » */
  plongeeDebut: L9(0) - 8,
  // (revue v4 : la plongée finit sur « par » ; le trio complet tient ~42 images au lieu de 33, l'ancien n'est plus seul)
  plongeeFin: L9(1) + 2,
  /** générations en cascade : l'ancien est là, le 2e éclot sur « par », le petit juste avant « générations » */
  naissance1: L9(1),
  naissance2: L9(3) - 4,
  /** sur « castors » : les trois regardent la caméra, le petit saute de joie */
  saut: L9(5) - 4,
  generations: L9(3),
  castors: L9(5),
};
