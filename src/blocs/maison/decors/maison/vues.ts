import { Cam, V3, project } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { HIVER, NUIT, PRINTEMPS, soleil } from '../../../kit/saisons';
import { COTES, DEG } from './cotes';

// Looks, caméras et repères de la maison (utilisés par tous les agents de la vidéo 14).

export type LookMaison = 'printemps' | 'hiver' | 'pluie' | 'nuitHiver' | 'interieur';

const sansNeigeKit = { neige: 0, glace: 0, feuillage: 0 };
export const LOOKS_MAISON: Record<LookMaison, Look> = {
  /** fin de matinée douce : soleil à l'est-sud-est (éclaire la face coupée x = +4 ET la façade), ciel bleu */
  printemps: {
    ...PRINTEMPS, ...sansNeigeKit, sunDir: soleil(62, 30), sunColor: '#fff0d8', sunIntensity: 2.7, skyLight: '#a8cdf5', groundLight: '#5a6a3a', hemiIntensity: 0.62,
    horizon: '#d8ecf6', zenith: '#4f92e0', fog: '#d4e6ee', fogNear: 45, fogFar: 420, exposure: 0.95, bloom: 0.32, vignette: 0.38, saturation: 0.16, contrast: 0.08,
  },
  /** neige, ciel blanc froid, soleil très bas et rasant */
  hiver: {
    ...HIVER, ...sansNeigeKit, sunDir: soleil(70, 13), sunColor: '#ffdcbc', sunIntensity: 2.0, skyLight: '#c2d2ea', groundLight: '#d8e0ea', hemiIntensity: 0.72,
    horizon: '#eef1f5', zenith: '#a7bad3', fog: '#e4e9f0', fogNear: 35, fogFar: 300, exposure: 0.84, bloom: 0.4, vignette: 0.4, saturation: 0.02, contrast: 0.07,
  },
  /** ciel gris bas, lumière diffuse, brume ; les surfaces mouillées brillent (prop pluie) */
  pluie: {
    ...PRINTEMPS, ...sansNeigeKit, sunDir: soleil(40, 55), sunColor: '#d6dee6', sunIntensity: 0.8, skyLight: '#aab6c2', groundLight: '#4a5244', hemiIntensity: 1.05,
    horizon: '#a2abb3', zenith: '#66717c', fog: '#959fa8', fogNear: 22, fogFar: 170, exposure: 1.05, bloom: 0.25, vignette: 0.45, saturation: -0.04, contrast: 0.1,
  },
  /** bleu nuit, lune froide, étoiles ; fenêtres et poêle orange (props lumiereFenetres, coupe) */
  nuitHiver: {
    ...NUIT, ...sansNeigeKit, sunDir: soleil(60, 35), sunColor: '#9db4ff', sunIntensity: 0.75, skyLight: '#3d5488', groundLight: '#1a2030', hemiIntensity: 0.5,
    horizon: '#21305a', zenith: '#070c1c', fog: '#1a2546', fogNear: 30, fogFar: 260, exposure: 1.15, bloom: 0.6, etoiles: 0.8,
  },
  /** jour d'hiver gris dehors ; l'intérieur tiède est éclairé par les lampes */
  interieur: {
    ...HIVER, ...sansNeigeKit, sunDir: soleil(50, 25), sunColor: '#e8eef6', sunIntensity: 1.0, skyLight: '#b9c4d2', groundLight: '#8a8f96', hemiIntensity: 0.85,
    horizon: '#cdd4dc', zenith: '#8e9db2', fog: '#c5ccd5', fogNear: 30, fogFar: 240, exposure: 0.95, bloom: 0.38, vignette: 0.4, saturation: 0.05, contrast: 0.08,
  },
};

/** Lumière intérieure conseillée par look (multipliée par la prop coupe ou lumiereFenetres). */
export const LUM_INTERIEURE: Record<LookMaison, number> = { printemps: 1.2, hiver: 1.3, pluie: 1.6, nuitHiver: 2.4, interieur: 2.0 };

/** Caméra en orbite : azimut 0 = depuis l'avant (+Z), 90 = depuis la droite (+X) ; élévation en degrés. */
export function orbite(cible: V3, azimut: number, elevation: number, distance: number, fov: number, extra: Partial<Cam> = {}): Cam {
  const a = azimut * DEG, e = elevation * DEG;
  return {
    pos: [cible[0] + distance * Math.cos(e) * Math.sin(a), cible[1] + distance * Math.sin(e), cible[2] + distance * Math.cos(e) * Math.cos(a)],
    target: cible,
    fov,
    ...extra,
  };
}

const CAMERAS = {
  /** 3/4 avant-droite en plongée : façade, toit, jardin et face coupée droite (S01, S07, S08, S09, S15) */
  vueA: orbite([0.2, 1.5, 1.4], 40, 13, 29, 36),
  /** recul final sur la maison complète (S15) */
  recul: orbite([-0.4, 1.6, 0.8], 38, 14, 37, 36),
  /** presque de face sur la face coupée x = +4 : sol, fondations, maison ouverte, grenier, toit (S06, S10, S11, S12, S14) */
  coupe: orbite([2.0, 2.1, 0.2], 74, 9, 19.5, 40),
  /** même axe, resserré sur le sol sous le pignon : glace, tranchée, béton, limite du gel au-dessus des sous-titres (S02, S03) */
  coupeSol: orbite([4.0, -0.45, 1.3], 72, 13, 14, 36),
  /** gros plan du bas du pignon droit : béton, bande, humidité, moisissure (S04, S05) */
  basPignon: orbite([3.9, 0.6, 2.3], 48, 9, 6.4, 34),
  /** bord du toit avant : rideau d'eau, flaque boueuse, terre qui fonce dans la coupe (S08) */
  bordToit: orbite([2.4, 2.0, 3.9], 40, 6, 9.5, 40),
  /** coin de la gouttière : descente, tuyau enterré dans la face coupée, sortie dans le jardin (S09) */
  gouttiere: orbite([3.6, 0.7, 5.6], 66, 12, 13, 38),
  /** porte, volets et paillasson (S15) ; place de Mondo sur le paillasson */
  porte: orbite([0.6, 1.0, 3.2], 18, 13, 12, 38),
} satisfies Record<string, Cam>;

/** Points de la limite du gel à l'écran pour une caméra (pour poser « LIMITE DU GEL » au bout de la ligne). */
export function limiteGelEcran(cam: Cam, largeur = 1080, hauteur = 1920) {
  const T = COTES.terrain;
  const pts: { x: number; y: number; monde: V3 }[] = [];
  for (let z = T.z1; z >= T.z0 - 1e-6; z -= 0.25) {
    const monde: V3 = [T.x1 + 0.02, COTES.yGel, z];
    const p = project(cam, monde, largeur, hauteur);
    if (p.visible && p.x >= 0 && p.x <= largeur && p.y >= 0 && p.y <= hauteur) pts.push({ x: p.x, y: p.y, monde });
  }
  return {
    /** extrémité visible côté avant (gauche en vue coupe) */
    debut: pts[0] ?? null,
    /** extrémité visible côté arrière (droite en vue coupe) */
    fin: pts[pts.length - 1] ?? null,
    points: pts,
  };
}

export const REPERES_MAISON = {
  cameras: CAMERAS,
  cotes: COTES,
  points: {
    /** coin avant-droit qui se soulève (bas du mur) */
    coinSouleve: [4, 0.2, 3] as V3,
    /** fuite du toit plat au-dessus du salon (sous le plafond) et seau dessous */
    fuite: [2.6, 2.8, 0.9] as V3,
    seau: [2.6, 0.2, 0.9] as V3,
    poele: [2.0, 0.2, 1.3] as V3,
    fenetreCuisine: [2.4, 1.6, 2.85] as V3,
    bouchesVMC: { cuisine: [1.6, 2.8, 1.8] as V3, sdb: [2.2, 2.8, -1.6] as V3 },
    caissonVMC: [1.5, 3.0, 0] as V3,
    paillasson: [0, 0.035, COTES.paillasson.z] as V3,
    porte: [0, 1.25, 3.0] as V3,
    descente: [COTES.gouttiere.xDescente, 0, COTES.gouttiere.z] as V3,
    sortieTuyau: [3.75, 0.05, COTES.tuyau.z1] as V3,
    /** milieu de la ligne du gel sur la face coupée */
    limiteGel: [COTES.terrain.x1 + 0.02, COTES.yGel, 1.5] as V3,
    faite: [0, COTES.toit.yFaite, 0] as V3,
  },
  mondo: {
    /** S15 : sur le paillasson, face au jardin (pieds) */
    s15: [0, 0.035, COTES.paillasson.z] as V3,
  },
  limiteGelEcran,
  /** demi-largeur des ombres conseillée par caméra (prop shadowSize du Stage) */
  ombres: { vueA: 16, recul: 20, coupe: 12, coupeSol: 9, basPignon: 5, bordToit: 8, gouttiere: 9, porte: 7 },
};
