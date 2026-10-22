import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { soleil } from '../../../kit/saisons';
import { LOOKS_SOL } from '../../../gratteciel/decors/solville/reperes';

// Lumières et caméras conseillées de la brique site (vertical 1080 × 1920). Les looks partent de ceux du sol du gratte-ciel
// (même logique : coupe +Z éclairée), avec la mer (réglages `eau` du kit) et une brume plus lointaine (horizon marin).

export const LOOKS_SITE: Record<'jour' | 'orage' | 'coucher', Look> = {
  /** soleil franc de face-droite (sud-est) : coupe éclairée, océan bleu-vert, reflets doux */
  jour: {
    ...LOOKS_SOL.jour,
    sunDir: soleil(38, 48),
    groundLight: '#7a6c55',
    fog: '#c8dcea',
    fogNear: 320,
    fogFar: 2400,
    exposure: 0.86,
    eau: {
      peu: '#4fa59a',
      profond: '#1d5878',
      profondeur: 3,
      alphaPeu: 0.6,
      alphaProfond: 0.95,
      reflet: 0.42,
      refletTeinte: '#a8cde6',
      refletNeutre: 0.5,
      lisiere: '#5f7a3a',
      rive: 0.2,
      ecume: '#d6d6cf',
      ecumeForce: 0.8,
      ecumeLargeur: 1.2,
      vagues: 0.8,
      scintille: 0.7,
    },
  },
  /** ciel bas gris-violet, lumière plate (S07 : foudre) ; sol mouillé */
  orage: {
    ...LOOKS_SOL.orage,
    fogNear: 200,
    fogFar: 1300,
    eau: {
      peu: '#3e5660',
      profond: '#1b2834',
      alphaPeu: 0.7,
      alphaProfond: 0.96,
      reflet: 0.35,
      refletTeinte: '#6c6a80',
      refletNeutre: 0.6,
      lisiere: '#2e3a2a',
      rive: 0.3,
      ecume: '#a9aaa8',
      ecumeForce: 0.9,
      vagues: 1.1,
      scintille: 0.2,
    },
  },
  /** soleil bas orangé à l'ouest (gauche du cadre), ombres longues vers l'est ; S12 */
  coucher: {
    ...LOOKS_SOL.coucher,
    sunDir: soleil(-62, 9),
    fogNear: 300,
    fogFar: 2000,
    eau: {
      peu: '#4c6c7a',
      profond: '#263a58',
      alphaPeu: 0.65,
      alphaProfond: 0.95,
      reflet: 0.45,
      refletTeinte: '#e0a888',
      refletNeutre: 0.5,
      lisiere: '#4a4038',
      rive: 0.2,
      ecume: '#d8c4b4',
      ecumeForce: 0.7,
      vagues: 0.8,
      scintille: 0.9,
    },
  },
};

/** réglages de la mer qui ne sont pas dans le Look : reflet du soleil sur l'eau et force de la houle */
export const MER_SITE: Record<'jour' | 'orage' | 'coucher', { reflet: number; force: number }> = {
  jour: { reflet: 0.35, force: 0.16 },
  orage: { reflet: 0, force: 0.45 },
  coucher: { reflet: 0.7, force: 0.14 },
};

const cam = (pos: V3, target: V3, fov: number, near: number): Cam => ({ pos, target, fov, near, far: 5000 });

export const REPERES_SITE = {
  cameras: {
    /** plan large de trois quarts depuis le sud-ouest : dalle, fusée entière, coupe en bas, plage et océan à droite */
    large: cam([-38, 36, 94], [12, 26, -22], 50, 1),
    /** S01-S02 : la dalle nue et la fusée posée (fusée entière, dalle et coupe de la dalle en bas) */
    dalle: cam([22, 50, 92], [0, 26, -14], 50, 1),
    /** S03 : la coupe ; tranchée, déflecteur et fossé de profil en bas, fusée entière en haut */
    coupe: cam([-20, 18, 100], [-20, 15, -6], 50, 1),
    /** gros plan de profil : table percée, piliers, déflecteur, fond de la tranchée */
    tranchee: cam([-4, 1, 58], [-6, -2, -8], 50, 0.5),
    /** la plage et l'océan, vus en plongée depuis la dalle */
    plage: cam([28, 26, 64], [72, 0, -36], 50, 0.5),
    /** S12 : pas de tir complet au coucher, recul (la fusée peut monter dans le cadre) */
    final: cam([-62, 40, 120], [8, 45, -24], 52, 1),
  },
  /** `shadowSize` conseillé par caméra */
  ombres: { large: 120, dalle: 80, coupe: 80, tranchee: 45, plage: 70, final: 150 },
  points: {
    deflecteur: [-3, -8, -3] as V3,
    table: [0, -1, -2] as V3,
    trou: [0, 0, -10] as V3,
    tranchee: [-30, -8, -3] as V3,
    sortie: [-55, -7, -10] as V3,
    piliers: [7, -8, -5] as V3,
    cratere: [0, -1, -10] as V3,
    nappe: [-60, -25, 0] as V3,
    plage: [62, -1, -20] as V3,
  },
};
