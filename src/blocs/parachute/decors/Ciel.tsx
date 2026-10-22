import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { hash2 } from '../../kit/noise';
import { LOOK_DOREE, LOOK_MATIN } from './nature/outils';
import { Nuages, PoseNuage } from './nature/nuages';
import { Montagnes } from './nature/relief';
import { ruisseauX } from './nature/terrainVallee';

// LE PLEIN CIEL (S01 et S11) : le décor des plans où la caisse descend sous son parachute.
// Le SUJET reste à l'origine ([0, 0, 0] = dessous de la caisse) et c'est le décor qui défile vers le haut :
//   <Stage cam={REPERES_CIEL.cameras.s01} look={REPERES_CIEL.looks.doree}><CielNuages f={f} /> … la caisse … </Stage>
// La caméra regarde vers le NORD (−Z), comme le grand recul de S02 sur la vallée : même massif, même soleil.
// Ce qu'il contient, du plus près au plus loin (la parallaxe est réelle : tout est à sa vraie distance) :
//   - des LAMBEAUX de nuage qui filent tout près, sur les côtés (jamais devant le sujet : |x| ≥ 5) ;
//   - des cumulus PROCHES (25 à 120 unités derrière), puis LOINTAINS (170 à 700) ;
//   - un BANC de nuages posé sur l'horizon, derrière les sommets (fixe) ;
//   - tout en bas du cadre, le PAYSAGE : la vallée (prairie, ruban du ruisseau), ses versants boisés et les
//     sommets rocheux en gros blocs, dans la brume.

export type PropsCiel = {
  /** image (défaut : image courante) : sert au défilement quand `descente` n'est pas donnée */
  f?: number;
  /** vitesse de descente en unités par seconde (défaut 6 ≈ un parachute) */
  vitesse?: number;
  /** hauteur déjà descendue, en unités (prioritaire sur f × vitesse) : pour ralentir, accélérer ou figer le défilement */
  descente?: number;
  /** hauteur de la caméra au-dessus du fond de la vallée (défaut 430) ; la baisser fait monter les sommets dans le cadre */
  altitude?: number;
  /** paysage en bas du cadre (défaut true) */
  paysage?: boolean;
  /** lambeaux de nuage tout proches (défaut true ; false si un personnage 2D occupe un bord du cadre) */
  lambeaux?: boolean;
};

type Couche = { graine: number; x: number; z: number; u: number; bloc: number; etire: number; petit: boolean; lo: number; hi: number };

const h = (n: number, k: number) => hash2(n * 19 + k, k * 7 - n, 641);
const COUCHES: Couche[] = [];
// lambeaux
for (let n = 0; n < 10; n++) {
  const cote = n % 2 ? 1 : -1;
  const z = -13 + h(n, 1) * 13.5;
  const bloc = 0.36 + h(n, 2) * 0.3;
  COUCHES.push({ graine: 20 + n, x: cote * (5.2 + h(n, 3) * 8), z, u: (n + h(n, 4) * 0.6) / 10, bloc, etire: 1 + h(n, 5) * 0.6, petit: true, lo: -16, hi: 24 });
}
// proches
for (let n = 0; n < 8; n++) {
  const z = -30 - h(n, 6) * 95;
  let x = (h(n, 7) - 0.5) * 170;
  if (z > -70 && Math.abs(x) < 16) x = (x < 0 ? -1 : 1) * (16 + Math.abs(x));
  const bloc = 1.1 + h(n, 8) * 1.5;
  COUCHES.push({ graine: 1 + (n % 7), x, z, u: (n + h(n, 9) * 0.7) / 8, bloc, etire: 1 + h(n, 10) * 0.5, petit: false, lo: z * 0.55 - bloc * 6 - 8, hi: -z * 0.95 + bloc * 10 + 8 });
}
// lointains
for (let n = 0; n < 11; n++) {
  const z = -170 - h(n, 11) * 540;
  const x = (h(n, 12) - 0.5) * (500 - z * 1.1);
  const bloc = 3.5 + h(n, 13) * 5.5;
  COUCHES.push({ graine: 1 + ((n * 3) % 7), x, z, u: (n + h(n, 14) * 0.7) / 11, bloc, etire: 1 + h(n, 15) * 0.9, petit: false, lo: z * 0.5 - bloc * 6, hi: -z * 0.9 + bloc * 10 });
}
/** banc de nuages sur l'horizon (fixe) */
const BANC: PoseNuage[] = Array.from({ length: 9 }, (_, n) => ({
  graine: 1 + (n % 7),
  at: [(n / 8 - 0.5) * 2600 + (h(n, 16) - 0.5) * 220, 60 + h(n, 17) * 260, -1500 - h(n, 18) * 900] as V3,
  bloc: 13 + h(n, 19) * 10,
  etire: 1.4 + h(n, 20) * 1.0,
}));

const mod = (a: number, n: number) => ((a % n) + n) % n;
/** point de la vallée survolé (z monde de la vallée) et agrandissement du paysage */
const Z_SURVOL = 430, GROS = 2;

export const CielNuages: React.FC<PropsCiel> = ({ f, vitesse = 6, descente, altitude = 430, paysage = true, lambeaux = true }) => {
  const courant = useCurrentFrame();
  const d = descente ?? ((f ?? courant) / 30) * vitesse;
  const liste: PoseNuage[] = [];
  for (const c of COUCHES) {
    if (c.petit && !lambeaux) continue;
    const y = c.lo + mod(c.u * (c.hi - c.lo) + d, c.hi - c.lo);
    liste.push({ graine: c.graine, at: [c.x, y, c.z], bloc: c.bloc, etire: c.etire, petit: c.petit });
  }
  return (
    <group>
      <Nuages liste={liste} />
      <Nuages liste={BANC} />
      {paysage ? (
        <group position={[0, -altitude, -GROS * Z_SURVOL]} scale={GROS}>
          <Montagnes ech={8} riviere={ruisseauX} />
        </group>
      ) : null}
    </group>
  );
};

/** Looks du plein ciel : ceux de la vallée, avec une brume reculée (le paysage reste lisible à 3 000 unités). */
const LOOK_CIEL_DOREE: Look = { ...LOOK_DOREE, horizon: '#f6e6cc', zenith: '#3c82e0', fog: '#dccfbf', fogNear: 400, fogFar: 7000, bloom: 0.5 };
const LOOK_CIEL_MATIN: Look = { ...LOOK_MATIN, horizon: '#d9eef8', zenith: '#2f7ce0', fog: '#cfe0ec', fogNear: 400, fogFar: 7000, bloom: 0.42 };

export const REPERES_CIEL = {
  /** le sujet (dessous de la caisse du héros) : toujours à l'origine ; il regarde la caméra à lacet 0 (+Z) */
  sujet: [0, 0, 0] as V3,
  looks: { doree: LOOK_CIEL_DOREE, matin: LOOK_CIEL_MATIN },
  /** vitesse de défilement par défaut (unités par seconde) */
  vitesse: 6,
  /** places libres pour d'autres parachutes à l'arrière-plan (S01 : deux qui s'ouvrent ; S11 : les trois femelles) */
  parachutes: [[-7.5, 3.5, -13], [8.5, -1.5, -19], [4, 9, -34]] as V3[],
  /** passage de l'avion (S01, « depuis un avion ») : il traverse en haut du cadre, de gauche à droite, derrière le sujet */
  avion: { de: [-70, 30, -58] as V3, a: [80, 36, -74] as V3 },
  /** ombres : petite zone autour du sujet */
  ombres: { shadowSize: 12, shadowCenter: [0, 2, 0] as V3 },
  cameras: {
    /** S01, image 0 : gros plan, légère contre-plongée ; la caisse (1,2 de large à l'origine) fait 35 % de la largeur */
    s01: { pos: [1.3, -0.5, 7.6], target: [0, 1.0, 0], fov: 44, bokeh: 1.2, focus: 7.7 } as Cam,
    /** S01, « depuis un avion » : la caméra bascule vers le haut (la toile, puis l'avion et les parachutes derrière) */
    s01Haut: { pos: [1.6, -1.6, 9.5], target: [0.6, 7.5, -8], fov: 50 } as Cam,
    /** S11 : un peu plus large, Geronimo au centre, la place des trois autres parachutes autour */
    s11: { pos: [-1.6, 0.2, 11.5], target: [0.4, 1.6, 0], fov: 46 } as Cam,
    /** S11, fin de descente : la caméra passe au-dessus du sujet et regarde la vallée qui monte (baisser `altitude`) */
    s11Plongee: { pos: [-2, 5, 12], target: [0.5, 0.2, 0], fov: 50 } as Cam,
  },
};
