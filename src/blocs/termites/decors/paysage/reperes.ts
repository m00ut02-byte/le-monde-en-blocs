import type { Cam, V3 } from '../../../kit/camera';
import { buttesAutour, ESPACEMENT, H_BUTTE, R_BUTTE } from './commun';

// Repères de la plaine (échelle PAYSAGE, 1 u = 1 m). La butte du premier plan est à l'origine (nœud (0, 0) de la
// grille, sans désordre) ; ses voisines sont à ≈ 20 m. Soleil bas à l'ouest-sud-ouest (−X, +Z).

const proches = buttesAutour(0, 0, 45)
  .filter((b) => b.i !== 0 || b.j !== 0)
  .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))
  .map((b) => [b.x, 0, b.z] as V3);

const BASE = {
  espacement: ESPACEMENT,
  rayonButte: R_BUTTE,
  hauteurButte: H_BUTTE,
  /** la butte du premier plan (mesurée S03, ouverte S04, datée S10, le termite fier dessus S13) */
  buttePremierPlan: [0, 0, 0] as V3,
  /** sommet de la butte du premier plan */
  sommet: [0, H_BUTTE, 0] as V3,
  /** centres des buttes voisines, de la plus proche à la plus lointaine (rayon 45 m) */
  buttesProches: proches,
  /** S03 : lignes de mesure (2,5 M verticale, 9 M horizontale au pied, de part et d'autre) */
  mesure: { bas: [0, 0, 0] as V3, haut: [0, H_BUTTE, 0] as V3, gauche: [-R_BUTTE, 0.05, 0.6] as V3, droite: [R_BUTTE, 0.05, -0.6] as V3 },
  /** S03 / S11 : pivot du chercheur au pied de la butte, tourné vers elle (yaw en degrés) */
  chercheur: { at: [4.2, 0, 2.6] as V3, yaw: -60 },
  /** couloirs de caméra sans arbuste, à passer à <Plaine degager> (S03, S04, S10, S13) */
  degager: [[9, 10, 5], [12.5, 13.5, 3.5], [14.5, 4.5, 4], [7.5, 7, 3]] as [number, number, number][],
  /** S11 : le chercheur arrive par là (marche de `arrivee` vers `chercheur.at`) */
  arrivee: [16, 0, 14] as V3,
  /** S02 : bosquet de premier plan (Caatinga) où Mondo se faufile */
  bosquet: [6.5, 0, 9] as V3,
};

/** Caméras conseillées (fov vertical, format 9:16). debut → fin : mouvement lent à interpoler (mixCam / camKeys). */
export const CAMERAS_PAYSAGE: Record<string, { debut: Cam; fin: Cam; ombreTaille?: number }> = {
  /** survol rasant au soleil bas, vers le nord : rangées de buttes jusqu'à l'horizon, lumière de côté */
  S01: {
    debut: { pos: [-14, 16, 70], target: [6, 0, -130], fov: 46 },
    fin: { pos: [-9, 11, 34], target: [10, 0, -150], fov: 44 },
    ombreTaille: 140,
  },
  /** fin de S02 : plongée dans la caatinga, les buttes émergent entre les branches */
  S02fin: {
    debut: { pos: [14, 22, 34], target: [1, 0, 0], fov: 44 },
    fin: { pos: [11, 13, 22], target: [0, 0.6, 0], fov: 44 },
    ombreTaille: 45,
  },
  /** S03 : le chercheur au pied de la butte qui le domine (caméra basse) */
  S03: {
    debut: { pos: [10.0, 1.05, 14.0], target: [2.4, 1.35, 1.3], fov: 40 },
    fin: { pos: [9.4, 1.0, 13.0], target: [2.4, 1.35, 1.3], fov: 40 },
    ombreTaille: 22,
  },
  /** S04 : écorché, vue sur la diagonale (+X, +Z) qui montre les deux faces de coupe */
  S04: {
    debut: { pos: [11.5, 4.6, 12.5], target: [0, 1.0, 0], fov: 40 },
    fin: { pos: [10.2, 3.9, 11.0], target: [0, 1.0, 0], fov: 40 },
    ombreTaille: 22,
  },
  /** S10 : couches datées + ombres qui tournent (prévoir ombresAccelerees) */
  S10: {
    debut: { pos: [12.5, 5.2, 14.5], target: [0, 0.9, 0], fov: 44 },
    fin: { pos: [11.5, 4.6, 13.0], target: [0, 0.9, 0], fov: 44 },
    ombreTaille: 30,
  },
  /** S11 : défrichage vu de haut en oblique, bandes qui avancent vers l'est */
  S11: {
    debut: { pos: [-70, 62, 135], target: [12, 0, -25], fov: 46 },
    fin: { pos: [-55, 50, 112], target: [12, 0, -25], fov: 46 },
    ombreTaille: 160,
  },
  /** S13 : plan rasant vers le soleil couchant, la butte du premier plan devant, l'océan de buttes derrière */
  S13: {
    debut: { pos: [25, 6.8, 7.5], target: [-160, -7, -40], fov: 40 },
    fin: { pos: [23, 6.3, 6.8], target: [-160, -7, -40], fov: 40 },
    ombreTaille: 40,
  },
};

/** Repères + caméras conseillées (REPERES_PAYSAGE.cameras.S01.debut …). */
export const REPERES_PAYSAGE = { ...BASE, cameras: CAMERAS_PAYSAGE };
