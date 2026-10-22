import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Cam, dist, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { DESERT_JOUR, DESERT_SOIR, soleil } from '../../kit/saisons';
import { geometrieNuage, PoseNuage } from '../../parachute/decors/nature/nuages';
import { matiereArizona } from './arizona/mailleur';
import { CACTUS_VEDETTE, CANAL, CHANTIER, DIGUE, enfoncement, getTerrainArizona, hauteurSol, PISTE, REMBLAI, ROUTE, SAGUAROS, ZONE } from './arizona/terrain';
import { eauAuFront, EauCanal, niveauEau, PASSAGE, surfaceEau, zFront } from './arizona/eau';
import { Lezard, traverseeLezard } from './arizona/Lezard';

// LE DÉSERT D'ARIZONA DE LAKE HAVASU (S06 à S11) : sable et roche rouge-orangé, mesas et buttes à l'horizon,
// saguaros, buissons secs, une route droite, un chantier ; puis le canal qu'on creuse sous le pont, la vague qui
// arrive, et la carte postale (eau turquoise, palmiers, gazon, couchant). À poser tel quel dans un <Stage>
// (coordonnées MONDE, 1 unité = 1 m, +X = est, +Z = sud) :
//   const cam = REPERES_ARIZONA.cameras.s08Large;
//   <Stage cam={cam} look={REPERES_ARIZONA.look('jour', cam)} frame={f} {...REPERES_ARIZONA.ombres(cam)}>
//     <Arizona creuse={c} eau={e} f={f} />
//     <Pont progres={1} />
//   </Stage>
// LE PONT N'EST PAS DESSINÉ ICI. Il est le long de X, centré à l'origine (x de −20 à +20, z de −2,5 à +2,5), le sable
// est à y = 0. Le canal fait 30 de large (x de −15 à +15) et file le long de Z, du nord (z = −100, la digue et sa
// vanne) au sud (z = +100) ; son fond est à y = −2,5 ; plein, l'eau est à y = −0,5.

export type PropsArizona = {
  /** creusement du canal, 0 → 1 (défaut 0, ou 1 en carte postale) : 25 tronçons de 8 m s'enfoncent l'un après l'autre, du pont vers les deux bouts */
  creuse?: number;
  /** l'eau, 0 → 1 (défaut 0, ou 1 en carte postale) : de 0 à 0,6 la vague file du nord au sud, de 0,6 à 1 le niveau monte de −1,8 à −0,5. Creuser d'abord (creuse = 1). */
  eau?: number;
  /** version de S10 et S11 : gazon, promenade, palmiers, lauriers-roses, maisons à colombages ; plus de déblais ; canal creusé et plein par défaut. À rendre avec LOOK_CARTE_POSTALE. */
  cartePostale?: boolean;
  /** image (défaut : image courante) : lézard, bouillonnement de la vague */
  f?: number;
  /** le lézard : false = absent ; un nombre 0 → 1 = avancée de sa traversée ; absent = il traverse en boucle (150 images). Il disparaît dès qu'on creuse. */
  lezard?: number | false;
  /** échelle du lézard (défaut 1,6) */
  lezardEch?: number;
  /** le saguaro sous l'arche centrale (défaut true ; il s'enfonce avec le premier tronçon creusé) */
  cactusVedette?: boolean;
  /** remblais d'accès aux deux bouts du pont, jusqu'à y = 6 (défaut : seulement en carte postale) */
  remblais?: boolean;
  /** x des piles du pont dans le canal, pour les gerbes d'écume (défaut : celles du pont du contrat) */
  piles?: number[];
  /** mesas, buttes et sol lointain (défaut true) */
  lointain?: boolean;
  /** saguaros, buissons secs, cailloux (défaut true) */
  semis?: boolean;
  /** nuages en blocs (défaut true) */
  nuages?: boolean;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const v = (x: number, y: number, z: number): V3 => [x, y, z];

// cumulus bas au-dessus des mesas (ils meublent le ciel des cadres verticaux) : surtout au nord, là où regardent les caméras
const NUAGES: PoseNuage[] = [
  { graine: 3, at: [-170, 140, -640], bloc: 9, etire: 1.3 },
  { graine: 8, at: [150, 200, -760], bloc: 10, etire: 1.4 },
  { graine: 5, at: [10, 290, -600], bloc: 8 },
  { graine: 11, at: [380, 190, -560], bloc: 9, etire: 1.2 },
  { graine: 14, at: [-460, 230, -420], bloc: 10 },
  { graine: 2, at: [-640, 170, -120], bloc: 9, etire: 1.3 },
  { graine: 6, at: [-560, 200, 220], bloc: 9, etire: 1.3 },
  { graine: 9, at: [560, 220, 60], bloc: 9 },
  { graine: 4, at: [640, 160, -300], bloc: 8, etire: 1.2 },
  { graine: 7, at: [120, 240, 620], bloc: 10 },
];
let matNuage: THREE.MeshStandardMaterial | null = null;
/** nuages blancs (la matière des nuages de la vidéo 3 vire au beige sous ce soleil) */
const Cumulus: React.FC = () => {
  matNuage ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: '#e6e6e6', roughness: 1, metalness: 0, envMapIntensity: 0, emissive: '#a9bcdc', emissiveIntensity: 0.55 });
  return (
    <group>
      {NUAGES.map((n, i) => (
        <mesh key={i} geometry={geometrieNuage(n.graine, n.petit)} material={matNuage!} position={n.at} scale={[n.bloc * (n.etire ?? 1), n.bloc, n.bloc]} />
      ))}
    </group>
  );
};
const PILES_PONT = [-12.5, -4.5, 4.5, 12.5];
const LEZARD = { depart: v(-5.6, 0, 5.4), arrivee: v(6.4, 0, 4.4), boucle: 150 };

export const Arizona: React.FC<PropsArizona> = ({ creuse, eau, cartePostale = false, f, lezard, lezardEch = 1.6, cactusVedette = true, remblais, piles = PILES_PONT, lointain = true, semis = true, nuages = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const c = clamp(creuse ?? (cartePostale ? 1 : 0), 0, 1);
  const e = clamp(eau ?? (cartePostale ? 1 : 0), 0, 1);
  const T = getTerrainArizona();
  const mat = matiereArizona();
  // un cran d'un demi-bloc à la fois : le bouchon descend par paliers
  const cran = (k: number) => Math.round(k * 5) / 5;
  const eVedette = enfoncement(c, 0, 1);
  let lez: React.ReactNode = null;
  if (lezard !== false && c <= 0 && !cartePostale) {
    const u = typeof lezard === 'number' ? lezard : (t % LEZARD.boucle) / LEZARD.boucle;
    const p = traverseeLezard(LEZARD.depart, LEZARD.arrivee, u);
    lez = <Lezard f={t} at={p.at} yaw={p.yaw} course={p.course} ech={lezardEch} />;
  }
  return (
    <group>
      <mesh geometry={T.sol} material={mat} castShadow receiveShadow />
      {lointain ? <mesh geometry={T.lointain} material={mat} receiveShadow /> : null}
      {semis ? <mesh geometry={T.semis} material={mat} castShadow receiveShadow /> : null}
      {semis && !cartePostale ? <mesh geometry={T.semisBerges} material={mat} castShadow receiveShadow /> : null}
      {c < 1
        ? T.troncons.map((tr, n) => (
            <React.Fragment key={n}>
              {tr.bouchons.map((g, j) => {
                const k = enfoncement(c, tr.d, j);
                return k >= 1 ? null : <mesh key={j} geometry={g} material={mat} position={[0, CANAL.yFond * cran(k), 0]} castShadow receiveShadow />;
              })}
            </React.Fragment>
          ))
        : null}
      {!cartePostale && c > 0
        ? T.troncons.map((tr, n) => {
            const k = cran(enfoncement(c, tr.d, 1));
            return tr.deblais && k > 0 ? <mesh key={n} geometry={tr.deblais} material={mat} position={[0, -2.4 * (1 - k), 0]} castShadow receiveShadow /> : null;
          })
        : null}
      {cactusVedette && !cartePostale && eVedette < 1 ? <mesh geometry={T.cactusVedette} material={mat} position={[0, CANAL.yFond * cran(eVedette) * 1.5, 0]} castShadow receiveShadow /> : null}
      {(remblais ?? cartePostale) ? <mesh geometry={T.remblais} material={mat} castShadow receiveShadow /> : null}
      {cartePostale ? <mesh geometry={T.carte} material={mat} castShadow receiveShadow /> : null}
      {lez}
      <EauCanal eau={e} f={t} piles={piles} />
      {nuages ? <Cumulus /> : null}
    </group>
  );
};

// ——— Lumières ———

/** Plein jour sur la roche rouge : soleil au sud-est (azimut 36°, hauteur 27°), ciel bleu franc, eau bleu vif. */
export const LOOK_ARIZONA: Look = {
  ...DESERT_JOUR,
  sunDir: soleil(36, 27),
  sunColor: '#fff0d6',
  sunIntensity: 3.4,
  skyLight: '#ecdcc8',
  groundLight: '#d8a070',
  hemiIntensity: 0.5,
  horizon: '#bcd8f4',
  zenith: '#2068d8',
  fog: '#f0c8a4',
  fogNear: 60,
  fogFar: 1100,
  brumeCiel: 0.045,
  exposure: 0.8,
  bloom: 0.28,
  saturation: 0.1,
  contrast: 0.12,
  eau: { peu: '#46acec', profond: '#1662cc', profondeur: 1.4, alphaPeu: 0.9, alphaProfond: 0.97, reflet: 0.36, refletTeinte: '#9cd0ff', refletNeutre: 0.45, lisiere: '#2a6cc8', rive: 0.25, ecume: '#ffffff', ecumeForce: 1, ecumeLargeur: 1.5, vagues: 1.5, scintille: 1.6, vitesse: 1.6 },
};

/** Carte postale : couchant doré (soleil à l'ouest-sud-ouest, azimut −60°, hauteur 13°), eau turquoise calme qui scintille. */
export const LOOK_CARTE_POSTALE: Look = {
  ...DESERT_SOIR,
  sunDir: soleil(-60, 13),
  sunColor: '#ffc88c',
  sunIntensity: 4.0,
  skyLight: '#e8d4c4',
  groundLight: '#d08c64',
  hemiIntensity: 0.5,
  horizon: '#ffc06e',
  zenith: '#6c8ee2',
  fog: '#ffb86c',
  fogNear: 60,
  fogFar: 1200,
  brumeCiel: 0.2,
  exposure: 0.94,
  bloom: 0.42,
  vignette: 0.42,
  saturation: 0.12,
  contrast: 0.1,
  eau: { peu: '#5ae4d2', profond: '#16b4bc', profondeur: 2.4, alphaPeu: 0.88, alphaProfond: 0.96, reflet: 0.24, refletTeinte: '#a8f0e0', refletNeutre: 0.75, lisiere: '#1a9aa4', rive: 0.2, ecume: '#f4fffa', ecumeForce: 0.5, ecumeLargeur: 0.7, vagues: 0.7, scintille: 1.8, vitesse: 0.7 },
};

const LOOKS = { jour: LOOK_ARIZONA, cartePostale: LOOK_CARTE_POSTALE };

// ——— Repères ———
const troncon0 = 0.11 + (0.6 / (CANAL.nD + 0.6)) * 0.89;

export const REPERES_ARIZONA = {
  /** niveau du sable (pied visible des piles du pont) */
  ySol: 0,
  /** hauteur du dessus du sol au point (x, z), canal creusé (−2,5 dans le canal) */
  hauteurSol,
  zoneDetail: ZONE,
  /** le canal : x de −15 à +15, z de −100 (digue, vanne) à +100 ; fond −2,5 ; eau pleine −0,5 ; eau derrière la vague −1,8 */
  canal: { demiLargeur: CANAL.demi, zNord: CANAL.zN, zSud: CANAL.zS, yFond: CANAL.yFond, yPlein: CANAL.yPlein, yVague: CANAL.yVague, troncon: CANAL.troncon },
  /** creusement : valeur de `creuse` à partir de laquelle le tronçon sous le pont a disparu ; avancée du tronçon de rang d (0 = sous le pont, 12 = aux deux bouts) */
  creuse: {
    sousLePont: troncon0,
    /** enfoncement (0 intact → 1 disparu) du tronçon de rang d pour une valeur de `creuse` (j : 0 ouest, 1 milieu, 2 est) */
    enfoncement,
    /** rang du tronçon qui contient le plan z */
    rang: (z: number) => Math.min(CANAL.nD, Math.round(Math.abs(z) / CANAL.troncon)),
    /** places de deux pelleteuses sous les arches au début (sur le sable, y = 0), puis au fond (y = −2,5) */
    pelleteuses: [v(-8.5, 0, 6.5), v(8.5, 0, -6.5)] as V3[],
  },
  /** l'eau : la vague puis la montée (voir la prop `eau`) */
  eau: {
    /** part de `eau` prise par le passage de la vague (0,6) */
    passage: PASSAGE,
    /** valeur de `eau` quand le front passe sous le pont (z = 0) */
    sousLePont: eauAuFront(0),
    /** valeur de `eau` quand le front atteint le plan z */
    auFront: eauAuFront,
    /** z du front pour une valeur de `eau` */
    front: zFront,
    /** y de la surface derrière le front (−1,8 pendant la vague, puis montée jusqu'à −0,5) */
    niveau: niveauEau,
    /** y de la surface au plan z, ou null si l'eau n'y est pas encore (pour faire flotter un bateau) */
    surface: surfaceEau,
    /** trajet d'un petit bateau qui passe sous l'arche centrale, du nord au sud (y à prendre dans `niveau`) */
    bateau: [v(0, 0, -30), v(0, 0, 30)] as [V3, V3],
  },
  /** la vanne : milieu du pied de la face sud de la digue (elle regarde +Z) ; la digue fait 3 à 7 de haut */
  vanne: v(0, CANAL.yFond, DIGUE.z1),
  /** la route goudronnée : droite, le long de Z, de z = −132 à +108 (et au-delà dans le lointain) ; 7 de large */
  route: {
    axe: ROUTE.axe,
    largeur: ROUTE.largeur,
    /** voie des camions qui descendent vers le sud (lacet 0), et voie d'en face */
    voieSud: ROUTE.axe - 1.7,
    voieNord: ROUTE.axe + 1.7,
    /** point de la voie sud au plan z */
    point: (z: number): V3 => [ROUTE.axe - 1.7, 0, z],
    depart: v(ROUTE.axe - 1.7, 0, -120),
    arrivee: v(ROUTE.axe - 1.7, 0, 60),
  },
  /** le chantier de S07 : sol damé plat (y = 0) au sud-est du pont, x de 2 à 31, z de 5 à 27 ; une piste de terre le quitte vers l'est (z de 14 à 18) */
  chantier: {
    zone: CHANTIER,
    centre: v(2, 0, 16),
    /** places de piles de blocs (centre de la base), de la plus proche du pont à la plus lointaine */
    piles: [v(9, 0, 9.5), v(15, 0, 12.5), v(21.5, 0, 10), v(26, 0, 14), v(7, 0, 17), v(13.5, 0, 21), v(22, 0, 22)] as V3[],
    /** places d'ouvriers (pieds), tournés vers le pont (lacet 180) */
    ouvriers: [v(5, 0, 7.5), v(12, 0, 8), v(18, 0, 15.5), v(10, 0, 13.5)] as V3[],
    piste: PISTE,
    /** l'Américain et son plan : au premier plan des caméras de S07 */
    chef: v(17, 0, 19),
  },
  /** le saguaro sous l'arche centrale : pied, hauteur */
  cactusVedette: { pied: v(CACTUS_VEDETTE.x, 0, CACTUS_VEDETTE.z), hauteur: CACTUS_VEDETTE.h },
  /** les saguaros posés autour du pont : [x, z, hauteur] */
  saguaros: SAGUAROS,
  /** traversée du lézard (devant le pont, côté sud) */
  lezard: { depart: LEZARD.depart, arrivee: LEZARD.arrivee, boucle: LEZARD.boucle, trajet: (u: number) => traverseeLezard(LEZARD.depart, LEZARD.arrivee, u) },
  /** remblais d'accès (prop `remblais`) : rampes de x = ±20 (y = 6) à x = ±58 (y = 0) */
  remblais: REMBLAI,
  /** berges aménagées de la carte postale : promenade dallée (x de 15 à 16,6, y = 0,18), gazon (jusqu'à x = 24, y = 0,1) ; places de touristes */
  rives: {
    promenadeEst: 15.8,
    promenadeOuest: -15.8,
    yPromenade: 0.18,
    yGazon: 0.1,
    touristes: [v(15.9, 0.18, 12), v(16.1, 0.18, 14.2), v(17.8, 0.1, 17), v(-15.9, 0.18, 9)] as V3[],
    /** pieds des palmiers */
    palmiers: (): V3[] => getTerrainArizona().palmiers,
  },
  looks: LOOKS,
  /** look d'un plan : celui du nom, brume reculée quand la caméra est loin de sa cible */
  look: (nom: keyof typeof LOOKS, cam?: Cam): Look => {
    const l = LOOKS[nom];
    if (!cam) return l;
    const d = dist(cam.pos, cam.target);
    return d < 45 ? l : { ...l, fogNear: l.fogNear + (d - 45) * 1.2, fogFar: l.fogFar + (d - 45) * 8 };
  },
  /** props d'ombres du Stage adaptées à la caméra */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter: V3 } => {
    const d = dist(cam.pos, cam.target);
    if (d < 6) return { shadowSize: 8, shadowCenter: cam.target };
    const k = d < 30 ? 0.15 : 0.3;
    return { shadowSize: clamp(d * 1.25, 14, 75), shadowCenter: [cam.target[0] + (cam.target[0] - cam.pos[0]) * k, 0, cam.target[2] + (cam.target[2] - cam.pos[2]) * k] };
  },
  cameras: {
    /** S06, vignette « camions » : la file descend la route vers nous, de trois quarts ; mesas et saguaros derrière */
    s06: { pos: [-40.2, 2.3, 28], target: [-46.6, 1.9, 4], fov: 40 } as Cam,
    /** S06, variante : fin de la vignette, la caméra a reculé et monté */
    s06Fin: { pos: [-39.4, 2.9, 32], target: [-46.6, 1.8, 6], fov: 40 } as Cam,
    /** S07, remontage : trois quarts depuis le sud-est, le chantier au premier plan */
    s07: { pos: [31, 5, 25], target: [-1, 3.4, 0], fov: 46 } as Cam,
    /** S07, plan rapproché sur le chantier (le plan tenu à l'envers, le bloc « 7 ») */
    s07Chantier: { pos: [22, 2.6, 26], target: [13, 1.6, 12], fov: 40 } as Cam,
    /** S08, plan large : le pont fini sur le sable sec, depuis le sud-ouest */
    s08Large: { pos: [-24, 1.5, 21], target: [0, 4.0, 0], fov: 52 } as Cam,
    /** S08, vue sous l'arche centrale : le saguaro dans l'arche, les mesas derrière */
    s08Arche: { pos: [3.6, 1.5, 14], target: [0.4, 2.3, 0], fov: 40 } as Cam,
    /** S09, le creusement : en plongée légère depuis le sud, la tranchée s'ouvre vers nous */
    s09Creuse: { pos: [8, 5.5, 31], target: [0, 1.2, 0], fov: 52 } as Cam,
    /** S09, enfilade du canal, caméra DANS le canal creusé (y = −0,6) : l'eau arrive vers nous sous le pont */
    s09: { pos: [1.5, -0.6, 24], target: [0, 2.6, 0], fov: 52 } as Cam,
    /** S09, fin : la caméra est descendue au ras de l'eau qui monte */
    s09Fin: { pos: [2.5, 1.5, 27], target: [0, 2.6, 0], fov: 52 } as Cam,
    /** S10, carte postale : trois quarts depuis le sud-est, au ras de l'eau turquoise */
    s10: { pos: [12.5, 0.5, 31], target: [-4, 4.4, -2], fov: 44 } as Cam,
    /** S10, variante large : tout le pont de trois quarts, les deux rives */
    s10Large: { pos: [26, 5, 50], target: [-2, 3.2, -4], fov: 50 } as Cam,
    /** S11, gros plan sur le parapet sud (à recaler sur le bloc vedette de REPERES_PONT) */
    s11Pres: { pos: [6.4, 6.9, 5.4], target: [5.6, 6.3, 2.5], fov: 30, bokeh: 2 } as Cam,
    /** S11, fin du recul : tout le pont, l'eau, les palmiers */
    s11Recul: { pos: [9, 7, 46], target: [0, 3.2, 0], fov: 46 } as Cam,
  },
};
