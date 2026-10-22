import React from 'react';
import { Cam, dist, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { clamp, matiereCubes } from '../../parachute/decors/nature/outils';
import { anneauNuages, Nuages } from '../../parachute/decors/nature/nuages';
import { matiereBush } from './bush/mailleur';
import { BOMBEE, BOMBEE_DIM, getTerrainBush, hauteurSol, PIEDESTAUX_LOIN, PIERRE2, profilBombee, SENTIER, SOUCHE, surSentier, TERRIER, VEDETTE, ZONE } from './bush/terrain';
import { DIR_LUNE, LOOKS_BUSH, LumiereBush, Lune } from './bush/lumieres';

// LE BUSH (S01, S02, S03, S04, S11) : un coin de bush du sud-est de l'Australie, UN seul décor pour tous les plans
// d'extérieur. À poser tel quel dans un <Stage> (coordonnées MONDE, 1 unité = 1 m, +X = est, +Z = sud) :
//   const cam = REPERES_BUSH.cameras.s01;
//   <Stage cam={cam} look={REPERES_BUSH.look('crepuscule', cam)} {...REPERES_BUSH.ombres(cam)}><Bush lumiere="crepuscule" /></Stage>
// Origine = centre de la PIERRE PLATE vedette, au sol (son dessus est à y = 0,35). Une clairière plate (y = 0) court
// d'ouest en est ; le sentier du wombat sort du terrier (talus au nord-ouest), passe devant la pierre plate, longe la
// souche, la seconde pierre et la pierre bombée, puis serpente vers l'est entre deux lisières d'eucalyptus.

export type PropsBush = {
  /** lumière du plan : ne règle ici que la lune et les nuages (le look se passe au Stage). Défaut 'crepuscule'. */
  lumiere?: LumiereBush;
  /** force de la lune, 0 → 1 (défaut : 1 de nuit, 0 sinon) : pour fondre le crépuscule dans la nuit */
  lune?: number;
  /** plaine et collines boisées au-delà de la zone détaillée (défaut true) */
  lointain?: boolean;
  /** touffes d'herbe sèche, cailloux, écorces tombées (défaut true) */
  semis?: boolean;
  /** nuages en blocs (défaut : oui sauf de nuit) */
  nuages?: boolean;
};

const NUAGES = anneauNuages([20, 0, -60], 5, 16, 120);

export const Bush: React.FC<PropsBush> = ({ lumiere = 'crepuscule', lune, lointain = true, semis = true, nuages }) => {
  const t = getTerrainBush();
  const mat = matiereBush();
  const cubes = matiereCubes();
  return (
    <group>
      <mesh geometry={t.sol} material={mat} castShadow receiveShadow />
      <mesh geometry={t.accessoires} material={mat} castShadow receiveShadow />
      <mesh geometry={t.arbresPres} material={mat} castShadow receiveShadow />
      <mesh geometry={t.arbresLoin} material={mat} castShadow receiveShadow />
      {semis ? <mesh geometry={t.semis} material={cubes} castShadow receiveShadow /> : null}
      {lointain ? <mesh geometry={t.lointain} material={cubes} receiveShadow /> : null}
      {(nuages ?? lumiere !== 'nuit') ? <Nuages liste={NUAGES} /> : null}
      <Lune force={lune ?? (lumiere === 'nuit' ? 1 : 0)} />
    </group>
  );
};

// ——— Repères ———
const v = (x: number, y: number, z: number): V3 => [x, y, z];

/** les quatre places de cube sur la pierre plate (centre du DESSOUS de chaque cube), d'ouest en est */
const RANGEE: V3[] = [-0.15, 0.07, 0.29, 0.51].map((x) => v(VEDETTE.x + x, VEDETTE.haut, VEDETTE.z - 0.02));

const WOMBAT_S01 = v(VEDETTE.x - 0.8, 0, VEDETTE.z + 0.85);

/** recul du pivot du wombat (milieu du corps) par rapport au bord d'un piédestal quand il y pose les pattes avant */
const RECUL_PATTES = 0.42;

const yCrete = BOMBEE.z + 0.05;
/** point de la surface de la pierre bombée à l'écart dx de son centre, sur la ligne de roulement */
const surBombee = (dx: number): V3 => [BOMBEE.x + dx, profilBombee(dx), yCrete];
const DX_BOULETTE = -0.28, DX_CUBE = 0.42, DX_BORD = -(BOMBEE_DIM.demiX + 0.07);

const PIEDESTAUX = [
  { nom: 'souche', type: 'souche' as const, dessus: v(SOUCHE.x, SOUCHE.haut, SOUCHE.z), demi: SOUCHE.rayon },
  { nom: 'pierre', type: 'pierre' as const, dessus: v(PIERRE2.x, PIERRE2.haut, PIERRE2.z), demi: 0.28 },
  { nom: 'bombee', type: 'pierre' as const, dessus: v(BOMBEE.x + 0.15, BOMBEE_DIM.haut, yCrete), demi: 0.3 },
  ...PIEDESTAUX_LOIN.map((p) => ({ nom: p.nom, type: p.type, dessus: v(p.x, p.haut, p.z), demi: p.demi * 0.8 })),
];

const DEPART_MARCHE = 11;

export const REPERES_BUSH = {
  /** la PIERRE PLATE vedette (image 0 et dernière image) */
  vedette: {
    /** centre du dessus */
    dessus: v(VEDETTE.x, VEDETTE.haut, VEDETTE.z),
    yDessus: VEDETTE.haut,
    /** dimensions utiles du dessus (le long de X, le long de Z) */
    longueur: VEDETTE.lx - 0.15,
    largeur: VEDETTE.lz - 0.12,
    /** les 4 places de cube (centre du dessous), d'ouest en est : les 3 premières à l'image 0, la 4e pour le « pop » */
    rangee: RANGEE,
    /** le cube de la vitrine de S02 (le deuxième de la rangée) */
    vitrine: RANGEE[1],
    /** place du wombat de S01 : devant la pierre et à gauche (la rangée reste visible à sa droite, derrière lui) */
    wombat: WOMBAT_S01,
    /** lacet conseillé (degrés, 0 = regarde +Z) : trois quarts face, tête vers la gauche de l'écran, croupe vers la pierre */
    wombatLacet: -30,
    /** pied de la touffe d'herbe qu'il mâchonne (devant son museau) */
    touffe: v(WOMBAT_S01[0] - 0.42, 0, WOMBAT_S01[2] + 0.62),
  },
  /** la SOUCHE du sentier (S03) : dessus à 0,45, diamètre 0,6 */
  souche: {
    dessus: v(SOUCHE.x, SOUCHE.haut, SOUCHE.z),
    rayon: SOUCHE.rayon,
    /** où s'arrête le pivot du wombat (il arrive de l'ouest, cap 90) pour poser les pattes avant dessus */
    arret: v(SOUCHE.x - SOUCHE.rayon - RECUL_PATTES, 0, SOUCHE.z),
    /** place du cube qui apparaît (côté est du dessus, loin des pattes) */
    cube: v(SOUCHE.x + 0.1, SOUCHE.haut, SOUCHE.z),
  },
  /** la seconde PIERRE plate du sentier (S03) : dessus à 0,35, 0,9 × 0,6 */
  pierre: {
    dessus: v(PIERRE2.x, PIERRE2.haut, PIERRE2.z),
    longueur: PIERRE2.lx - 0.15,
    largeur: PIERRE2.lz - 0.12,
    arret: v(PIERRE2.x - PIERRE2.lx / 2 - RECUL_PATTES, 0, PIERRE2.z),
    cube: v(PIERRE2.x + 0.15, PIERRE2.haut, PIERRE2.z),
  },
  /** ligne de marche de S03, d'ouest en est (cap 90 = vers +X, la droite de l'écran) ; le sol est à y = 0 partout */
  marche: {
    cap: 90,
    /** entrée de champ, à gauche */
    depart: v(1.6, 0, 1.3),
    /** arrêt devant la souche (pattes avant dessus) */
    souche: v(SOUCHE.x - SOUCHE.rayon - RECUL_PATTES, 0, SOUCHE.z),
    /** contournement de la souche par le sud (côté caméra) */
    contourneSouche: [v(5.15, 0, 1.95), v(6.25, 0, 1.95)] as [V3, V3],
    /** arrêt devant la seconde pierre */
    pierre: v(PIERRE2.x - PIERRE2.lx / 2 - RECUL_PATTES, 0, PIERRE2.z),
    contournePierre: [v(8.3, 0, 1.95), v(9.6, 0, 1.9)] as [V3, V3],
    /** sortie de champ, à droite */
    sortie: v(12.6, 0, 1.3),
    /** la ligne complète, dans l'ordre */
    points: [v(1.6, 0, 1.3), v(SOUCHE.x - SOUCHE.rayon - RECUL_PATTES, 0, SOUCHE.z), v(5.15, 0, 1.95), v(6.25, 0, 1.95), v(7.2, 0, 1.25), v(PIERRE2.x - PIERRE2.lx / 2 - RECUL_PATTES, 0, PIERRE2.z), v(8.3, 0, 1.95), v(9.6, 0, 1.9), v(12.6, 0, 1.3)] as V3[],
  },
  /** la PIERRE BOMBÉE de S04 : calotte plate à 0,5 (de dx −0,22 à +0,51), pente ronde à gauche, 1,7 × 1,04 au sol */
  bombee: {
    /** centre, au sol */
    centre: v(BOMBEE.x, 0, BOMBEE.z),
    yDessus: BOMBEE_DIM.haut,
    demiLargeur: BOMBEE_DIM.demiX,
    /** z de la ligne de crête (là où l'on pose la boulette et le cube) */
    zCrete: yCrete,
    /** départ de la boulette (point de la SURFACE, moitié gauche : elle est déjà au bord de la pente) */
    boulette: surBombee(DX_BOULETTE),
    /** place du cube (centre du dessous, moitié droite, sur la calotte plate) */
    cube: surBombee(DX_CUBE),
    /** hauteur de la surface à l'écart dx du centre (le long de X) */
    profil: profilBombee,
    /** point de la SURFACE le long de la pente, u de 0 (départ de la boulette) à 1 (bord de la pierre, au sol) : y ajouter le rayon de la boulette */
    pente: (u: number): V3 => surBombee(DX_BOULETTE + (DX_BORD - DX_BOULETTE) * clamp(u, 0, 1)),
    /** où la boulette touche le sol, puis où elle disparaît dans les hautes herbes */
    chute: v(BOMBEE.x + DX_BORD - 0.12, 0, yCrete + 0.05),
    herbe: v(BOMBEE.x - 1.25, 0, yCrete + 0.15),
    /** le second wombat : il arrive par la droite (cap −90 = vers −X), s'arrête pour renifler le cube, repart */
    wombat2: { arrivee: v(BOMBEE.x + 3.4, 0, BOMBEE.z + 0.35), renifle: v(BOMBEE.x + 1.45, 0, BOMBEE.z + 0.15), lacet: -90 },
  },
  /** les 10 piédestaux du sentier (S02, S11), d'ouest en est : centre du DESSUS et demi-largeur utile. La pierre plate vedette n'y est pas. */
  piedestaux: PIEDESTAUX,
  /** le TERRIER (S11) : bouche en arche de 0,84 × 0,87 dans le talus, tunnel de 4 m vers le nord */
  terrier: {
    /** milieu du seuil, au sol */
    seuil: v(TERRIER.x, 0, TERRIER.z),
    /** fond du tunnel (le wombat a disparu bien avant) */
    fond: v(TERRIER.x, 0, TERRIER.z - TERRIER.profondeur + 0.6),
    /** cap pour y entrer (180 = vers −Z, de dos) */
    lacet: 180,
    largeur: 0.84,
    hauteur: 0.87,
    /** chemin depuis la place du wombat de S01 jusqu'au fond du terrier */
    chemin: [WOMBAT_S01, v(-2.3, 0, 0.35), v(-3.3, 0, -0.9), v(TERRIER.x, 0, TERRIER.z), v(TERRIER.x, 0, TERRIER.z - TERRIER.profondeur + 0.6)] as V3[],
  },
  /** le sentier de terre battue : axe complet (du terrier vers l'est), y = 0 */
  sentier: {
    axe: SENTIER.map(([x, z]) => v(x, 0, z)),
    /** point de l'axe à s mètres après la pierre bombée (s de 0 à 80), et cap du sentier à cet endroit */
    point: (s: number): V3 => {
      const p = surSentier(s, DEPART_MARCHE);
      return [p.x, 0, p.z];
    },
    cap: (s: number): number => {
      const p = surSentier(s, DEPART_MARCHE);
      return (Math.atan2(p.dx, p.dz) * 180) / Math.PI;
    },
    largeur: 1.9,
  },
  /** hauteur du dessus du sol (y) au point (x, z) de la zone détaillée ; 0 dans toute la clairière */
  hauteurSol: (x: number, z: number): number => (x < ZONE.x0 || z < ZONE.z0 || x >= ZONE.x0 + ZONE.sx || z >= ZONE.z0 + ZONE.sz ? 0 : hauteurSol(Math.floor(x) + 0.5, Math.floor(z) + 0.5)),
  zoneDetail: { x0: ZONE.x0, x1: ZONE.x0 + ZONE.sx, z0: ZONE.z0, z1: ZONE.z0 + ZONE.sz },
  /** direction de la lune visible (vecteur unitaire) */
  lune: DIR_LUNE,
  looks: LOOKS_BUSH,
  /** look d'un plan : celui de la lumière, brume recalée pour le grand recul (sinon le sentier se noie) */
  look: (nom: LumiereBush, cam?: Cam): Look => {
    const l = LOOKS_BUSH[nom];
    if (!cam) return l;
    const d = dist(cam.pos, cam.target);
    return d < 12 ? l : { ...l, fogNear: l.fogNear + (d - 12) * 0.6, fogFar: l.fogFar + (d - 12) * 6 };
  },
  /** props d'ombres du Stage adaptées à la caméra : ombres fines en gros plan, larges en grand recul */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter: V3 } => {
    const d = dist(cam.pos, cam.target);
    if (d < 3) return { shadowSize: 5, shadowCenter: cam.target };
    if (d < 12) return { shadowSize: Math.max(9, d * 1.5), shadowCenter: [cam.target[0], 0, cam.target[2] - 1] };
    return { shadowSize: Math.min(60, d * 1.9), shadowCenter: [cam.target[0] + (cam.target[0] - cam.pos[0]) * 0.25, 0, cam.target[2] + (cam.target[2] - cam.pos[2]) * 0.25] };
  },
  cameras: {
    /** S01, gros plan : le wombat (40 % de la largeur) à gauche, la rangée de cubes sur la pierre à droite, derrière lui */
    s01: { pos: [0.4, 0.72, 7.1], target: [-0.3, 0.3, 0.3], fov: 36, bokeh: 2.6, focus: 6.4 } as Cam,
    /** S02, vitrine : très gros plan sur le deuxième cube de la rangée */
    s02Vitrine: { pos: [-0.45, 0.62, 1.2], target: [RANGEE[1][0], VEDETTE.haut + 0.085, VEDETTE.z], fov: 26, bokeh: 3, focus: 1.33 } as Cam,
    /** S02, fin du recul : la pierre plate en bas, la souche, la pierre, le sentier jalonné qui file vers l'est */
    s02Recul: { pos: [-11.5, 3.6, 4.2], target: [6, 0.6, -0.4], fov: 50 } as Cam,
    /** S03 : plan moyen de profil sur la souche */
    s03Souche: { pos: [5.2, 0.95, 8.6], target: [5.2, 0.62, 1.2], fov: 44 } as Cam,
    /** S03 : plan moyen de profil sur la seconde pierre */
    s03Pierre: { pos: [8.5, 0.95, 8.6], target: [8.5, 0.62, 1.1], fov: 44 } as Cam,
    /** S03 : les deux piédestaux dans le cadre (pour les deux étiquettes) */
    s03Large: { pos: [7.0, 1.25, 11.6], target: [7.1, 0.7, 1.1], fov: 44 } as Cam,
    /** S04 : cadrage frontal en deux moitiés, la pierre bombée au centre (boulette à gauche, cube à droite) */
    s04: { pos: [BOMBEE.x + 0.1, 0.85, 5.6], target: [BOMBEE.x + 0.1, 0.6, BOMBEE.z], fov: 48 } as Cam,
    /** S11, grand recul : la clairière à l'aube, le soleil se lève au bout du sentier */
    s11Recul: { pos: [-11.5, 3.6, 4.2], target: [6, 0.6, -0.4], fov: 50 } as Cam,
    /** S11, premier plan : la pierre plate et sa rangée, le wombat, et le terrier au fond à gauche */
    s11Premier: { pos: [3.4, 1.25, 3.9], target: [-1.7, 0.45, -0.5], fov: 42 } as Cam,
  },
};
