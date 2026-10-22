import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, noise } from '../../../../anim/motion';
import { Cam, V3, camKeys } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { Castor, imagesRetour } from '../../../castor/Castor';
import { Humain, avanceApproche } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { TerrainAviation, REPERES_TERRAIN as RT } from '../../decors/Terrain';
import { CaisseParachute } from '../../objets';
import { H, SHOTS, W } from '../../timing';
import { BORD_OUVERTE, CHUTE, GRAINE, LOOK_C4, TAILLE, Y_PLANCHER, clamp, lisse } from './commun';

// S09 — LE MOMENT TENDRE (L09 « À la fin, il retournait tout seul dans sa caisse. »)
// Gros plan au ras de l'herbe. Le garde arrive de la gauche à pas de loup, mains tendues ; Geronimo le regarde,
// soupire, lui tourne le dos, remonte de lui-même sur le plancher de la caisse ouverte, se retourne, s'assoit,
// croise les bras et nous regarde. Les mains du garde se referment sur le vide : il reste là, penaud.
// Le geste complet de Geronimo (`retourCaisse`) dure 4 s pour un plan de 3,1 s : on le joue un peu plus vite au
// milieu (demi-tour, marche, saut, pivot), à vitesse presque réelle pour le soupir, et on garde une tenue finale
// « bras croisés, regard caméra ». Tout se recale tout seul si l'assemblage donne plus d'air après L09.

const S = SHOTS.S09;
const N = S.to - S.from;

// ——— Geronimo : l'horloge de `retourCaisse` ———
/** distance (taille 1) entre Geronimo et le centre de la caisse : le minimum de la brique (une marche de 4 images) */
const DISTANCE = 1.16;
const I = imagesRetour(DISTANCE);
/** tenue minimale de la pose finale (regard caméra) avant la coupe : 0,8 s */
const TENUE = 24;
/** image locale du geste à la première image du plan : il inspire déjà (le soupir a commencé hors champ) */
const L0 = 4;
/** les trois tronçons du geste : [image locale de fin, vitesse souhaitée] */
const TRONCONS: [number, number][] = [
  [I.demiTour, 1.1], // le soupir : presque à vitesse réelle
  [I.croise, 1.5], // demi-tour, marche, saut, pivot, il s'assoit : expédié, d'un pas décidé
  [I.regard, 1.2], // il croise les bras, tourne les yeux vers nous
];
/** durées réelles (images) des tronçons : serrées dans le temps disponible, jamais plus lentes que la brique */
const DUREES = (() => {
  const dispo = N - TENUE;
  let depart = L0;
  const voulu = TRONCONS.map(([fin, v]) => {
    const d = (fin - depart) / v;
    depart = fin;
    return d;
  });
  const reel = [I.demiTour - L0, I.croise - I.demiTour, I.regard - I.croise];
  const k = dispo / voulu.reduce((a, b) => a + b, 0);
  return voulu.map((d, i) => Math.min(reel[i], d * k));
})();
/** image locale de `retourCaisse` à l'image r du plan */
function localA(r: number): number {
  let t = r, depart = L0;
  for (let i = 0; i < TRONCONS.length; i++) {
    const fin = TRONCONS[i][0];
    if (t < DUREES[i]) return depart + ((fin - depart) * t) / DUREES[i];
    t -= DUREES[i];
    depart = fin;
  }
  return depart + t;
}
/** image du plan où le geste atteint l'image locale `l` */
function reelDe(l: number): number {
  let r = 0, depart = L0;
  for (let i = 0; i < TRONCONS.length; i++) {
    const fin = TRONCONS[i][0];
    if (l <= fin) return r + ((l - depart) / (fin - depart)) * DUREES[i];
    r += DUREES[i];
    depart = fin;
  }
  return r + (l - depart);
}
const im = (l: number) => S.from + Math.round(reelDe(l));

/**
 * Orientation de la caisse et de Geronimo dans ce plan (« à la fin » : un autre essai, la caisse est retombée
 * autrement) : de trois quarts vers la gauche, face au soleil. La caméra est en face : Geronimo assis nous regarde
 * EN COIN (la tête tourne vers nous à l'instant du regard caméra), et le garde reste à la profondeur de la caisse.
 */
const LACET = -35;
const AL = (LACET * Math.PI) / 180;
const DEVANT: V3 = [Math.sin(AL), 0, Math.cos(AL)];
/** où se tient Geronimo au début : devant la caisse, tourné comme elle */
const GERONIMO: V3 = [CHUTE[0] + DEVANT[0] * DISTANCE * TAILLE, 0, CHUTE[2] + DEVANT[2] * DISTANCE * TAILLE];

// ——— le garde : il arrive de la gauche, en longeant le devant de la moitié couchée de la caisse ; il reste à la
// profondeur de la caisse (à hauteur de Geronimo assis, jamais devant lui) ———
/** repère de la caisse (x le long de ses charnières, z vers son devant) → monde */
const local = (x: number, z: number): V3 => [CHUTE[0] + x * Math.cos(AL) + z * Math.sin(AL), 0, CHUTE[2] - x * Math.sin(AL) + z * Math.cos(AL)];
/** il marche presque parallèlement au devant de la caisse, vers Geronimo */
const ECART = 83;
const CAP = LACET + ECART;
const DIR: V3 = [Math.sin((CAP * Math.PI) / 180), 0, Math.cos((CAP * Math.PI) / 180)];
/** il marche déjà depuis AVANT images quand le plan commence */
const AVANT = 26;
/** il s'immobilise quand Geronimo lui tourne le dos */
const ARRET = AVANT + Math.round(reelDe(I.demiTour + 5));
const COURSE = avanceApproche(ARRET, { cles: { arret: ARRET } });
/**
 * point d'arrêt : devant le coin de la moitié gauche couchée (elle fait 1,2 de long et 0,7 de haut : on ne marche pas
 * dessus). Geronimo est parti avant qu'il n'arrive : ses mains se referment une cinquantaine de centimètres trop court.
 */
const ARRIVEE: V3 = local(-1.2, 0.78);
const DEPART: V3 = [ARRIVEE[0] - DIR[0] * COURSE, 0, ARRIVEE[2] - DIR[2] * COURSE];
const SUITE: Etape[] = [
  { de: 0, action: 'approche', cles: { arret: ARRET } },
  // il se jette… sur rien, regarde ses mains, nous cherche du regard, reste penaud
  { de: ARRET, action: 'mainsVides', fondu: 4, tourne: -46, cles: { saisit: 7, vide: 16, cherche: 25, penaud: 35 } },
];
const TETE_GARDE = (f: number): V3 => {
  const a = avanceApproche(Math.min(f - S.from + AVANT, ARRET), { cles: { arret: ARRET } });
  return [DEPART[0] + DIR[0] * (a + 0.25), 1.2, DEPART[2] + DIR[2] * (a + 0.25)];
};

/** Instants exportés pour les repères sonores (CUES_C4), images GLOBALES. */
export const T09 = {
  soupir: im(11),
  demiTour: im(I.demiTour),
  appel: im(I.grimpe),
  dedans: im(I.dedans),
  assis: im(I.assis),
  croise: im(I.croise),
  regard: im(I.regard),
  sourcil: im(I.sourcil),
  mainsVides: S.from - AVANT + ARRET + 7 + 2,
  penaud: S.from - AVANT + ARRET + 35,
  tenue: S.to - im(I.regard),
};

// ——— la caméra : au ras de l'herbe, elle glisse du duo vers Geronimo assis ———
const TETE_ASSIS: V3 = [CHUTE[0] + DEVANT[0] * 0.25, 1.02, CHUTE[2] + DEVANT[2] * 0.25];
const CAM_A: Cam = { pos: [-0.75, 0.8, 5.9], target: [-0.7, 0.62, 0.3], fov: 39.5, bokeh: 2.2 };
const CAM_B: Cam = { pos: [-0.68, 0.8, 5.7], target: [-0.62, 0.68, 0.3], fov: 39.5, bokeh: 2.4 };
const CAM_C: Cam = { pos: [-0.56, 0.78, 5.4], target: [-0.52, 0.8, 0.25], fov: 39, bokeh: 2.6 };
/** la tenue finale : on glisse vers Geronimo, le garde reste dans le cadre, à gauche */
const CAM_D: Cam = { pos: [-0.56, 0.78, 5.15], target: [-0.54, 0.84, 0.25], fov: 37, bokeh: 2.8 };
export const camS09 = (f: number): Cam => {
  const base = camKeys(f, [
    [S.from, CAM_A],
    [T09.demiTour, CAM_B, E.linear],
    [T09.croise, CAM_C, E.inOut],
    [Math.max(S.to, T09.croise + 34), CAM_D, E.inOut],
  ]);
  // caméra à l'épaule, à peine : elle respire
  const dx = 0.012 * noise('c4x', f / 26), dy = 0.008 * noise('c4y', f / 31);
  return { ...base, pos: [base.pos[0] + dx, base.pos[1] + dy, base.pos[2]] };
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  const r = f - S.from;
  const l = localA(r);
  // il quitte l'herbe pour le plancher de la caisse pendant le saut
  // (assis, la brique le juche 0,1 plus haut pour passer un bord avant qui n'existe pas ici : on le repose sur les planches)
  const y = Y_PLANCHER * lisse((l - I.grimpe) / (I.dedans - I.grimpe)) - 0.07 * lisse((l - I.retourne) / (I.assis - I.retourne));
  return (
    <AbsoluteFill style={{ background: '#9cc4ea' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_C4} {...RT.ombres(cam)} frame={f}>
        <TerrainAviation f={f} />
        <CaisseParachute position={CHUTE} lacet={LACET} f={f} ouverture={1} affaissement={1} gonflement={1} hauteurToile={4.4} cote={[0.55, -0.85]} />
        <Castor
          f={l}
          action="retourCaisse"
          distance={DISTANCE}
          at={[GERONIMO[0], y, GERONIMO[2]]}
          yaw={LACET}
          taille={TAILLE}
          variante="geronimo"
          graine={GRAINE}
          bord={BORD_OUVERTE}
          cible={l < I.demiTour ? TETE_GARDE(f) : undefined}
          regard={l >= I.regard - 2 ? [0.85 * lisse((l - (I.regard - 2)) / 7), 0.05] : undefined}
        />
        <Humain f={r + AVANT} sequence={SUITE} tenue="garde" graine="elmo" at={DEPART} yaw={CAP} />
      </Stage>
    </AbsoluteFill>
  );
};

/** Pour le contrôle : la tête de Geronimo assis (monde) et la tenue finale disponible (images). */
export const REPERES_S09 = { teteAssis: TETE_ASSIS, tenue: clamp(S.to - im(I.regard), 0, 1000) };
