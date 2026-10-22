import sons from '../../sons.json';
import { FPS, SHOTS, finMot, ligne, motDe } from '../../timing';
import { CADRE_VERROU } from '../../habillage/ui';

// Chapitre C2 (plans S03 et S04) : TOUS les instants, calculés depuis timing.ts (aucun numéro d'image en dur).
// Les images sont GLOBALES. Les décalages de quelques images (± 2 à 8) sont des durées d'animation, pas des dates.

const im = (s: number) => Math.round(s * FPS);

// ——————————————————————————— S03 : l'accéléré ———————————————————————————
const S3 = SHOTS.S03;
const pendant = motDe('L03', 'Pendant'); // le compteur démarre à 0, la montée commence
const selon = motDe('L03', 'selon'); // le surtitre « SELON LA TRADITION » arrive avec le mot
// (tour 2) « 20 ANS » claque dans la VIRGULE après « vingtaine d'années » (le creux de la voix, 2 images avant « selon »),
// comme le « toc » de S01 : avant, il claquait sur « tradition », 0,6 s après le nombre dit par la voix.
const ding = motDe('L03', 'selon') - 2; // « 20 ANS » claque, la dernière assise ferme le contour

// Les « toc » de l'accéléré : ce sont les coups du son tout fait `toc_accelere` (13 coups de plus en plus serrés,
// puis le roulement), posé sur la coupe ; la musique joue les mêmes instants. On les étire pour que la fin du son
// tombe sur le ding quel que soit le minutage (avec le minutage qui a servi à fabriquer le son : aucun étirement).
const ACC = sons.toc_accelere.repere_s;
const coups: number[] = ACC.coups.map((s) => S3.from + (s / ACC.fin) * (ding - S3.from));

export const T3 = {
  from: S3.from,
  to: S3.to,
  pendant,
  selon,
  ding,
  /** images (fractionnaires) des « toc » : le premier tombe sur la coupe (la première assise se pose) */
  coups,
  /** le compteur d'années apparaît (pop) 3 images avant « Pendant » : il est posé à 0 quand le mot commence */
  compteur: pendant - 3,
  /** fin du mot « tradition » */
  finVoix: finMot('L03', ligne('L03').mots.length - 1),
  /** le ravalement part du sommet sur le ding (le silence avant L04 a été resserré : la vague ne perd pas de temps)… */
  ravDebut: ding,
  /** … et touche la base 2 images après la fin de « tradition » : il se fait sur « selon la tradition », la pyramide blanche tient ensuite */
  ravFin: Math.min(S3.to - 6, finMot('L03', ligne('L03').mots.length - 1) + 2),
};

// ——————————————————————————— S04 : le compte ———————————————————————————
const S4 = SHOTS.S04;
const fais = motDe('L04', 'Fais');
const compte = motDe('L04', 'compte');
const environ = motDe('L04', 'environ');
const deuxTrois = motDe('L04', '2,3');
const millions = motDe('L04', 'millions');
const blocs = motDe('L04', 'blocs');

/** Durée d'un bond élastique de la caméra (images). */
export const BOND = 7;

export const T4 = {
  from: S4.from,
  to: S4.to,
  /** le cadre de visée arrive à la coupe + 1 et se verrouille (tic) CADRE_VERROU images plus tard */
  cadre: S4.from + 1,
  verrou: S4.from + 1 + CADRE_VERROU,
  /** départs des bonds de caméra : la rangée (« Fais »), le pan de mur (« compte »), la face (« environ »), la pyramide (« 2,3 ») */
  bonds: [fais, compte, environ, deuxTrois],
  /** le compteur déroule à toute vitesse… */
  deroule: deuxTrois,
  /** … et se bloque sur « ≈ 2 300 000 » (gros toc, halo) */
  blocage: millions,
  /** la vague de lumière part du sommet sur « blocs »… */
  vagueDebut: blocs,
  /** … et le parement est refermé 7 images avant la coupe (dernière image : la pyramide blanche et lisse) */
  vagueFin: S4.to - 7,
};

export { im };
