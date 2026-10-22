import React from 'react';
import { VoxelWorld } from '../../kit/World';
import type { Cam, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { B } from '../../kit/voxel';
import { fbm, hash2, vnoise } from '../../kit/noise';
import { soleil } from '../../kit/saisons';
import { chicot, clamp, Cube, epinette, geometrieCubes, GrillePlancher, LOOK_MATIN, matiereCubes, pin, rocher, teinteNature, touffe } from './nature/outils';
import { Montagnes } from './nature/relief';
import { anneauNuages, Nuages } from './nature/nuages';
import { ruisseauX } from './nature/terrainVallee';

// LE SENTIER DE MONTAGNE (S05, le gag de la mule) : un sentier étroit en plein soleil, à flanc de versant.
// À poser tel quel dans un <Stage> (coordonnées propres au décor) :
//   <Stage cam={REPERES_SENTIER.cameras.large} look={REPERES_SENTIER.look} {...REPERES_SENTIER.ombres}><Sentier /></Stage>
// Le sentier court le long de X (on marche vers +X = la droite de l'écran), à y = 0 ; la caméra est au sud (+Z) et
// regarde vers le nord. Côté nord : un talus de 5 à 8 de haut (rochers, herbe sèche, quelques conifères), puis une
// épaule ; au-delà, le vide, le ciel et les sommets lointains. Côté sud (vers la caméra) : un accotement, puis la
// pente qui dévale (éboulis, touffes, cimes d'arbres plantés plus bas qui remontent dans le bas du cadre).

export type PropsSentier = {
  /** montagnes lointaines et nuages (défaut true) */
  lointain?: boolean;
  /** touffes d'herbe sèche et cailloux (défaut true) */
  semis?: boolean;
};

const ZONE = { x0: -64, z0: -56, sx: 128, sz: 96, sy: 76 };
const YOFF = 38;
/** z de l'axe du sentier pour un x (il ondule un peu) */
const axeZ = (x: number) => 2.2 * Math.sin(x / 21) + 0.8 * Math.sin(x / 7.5 + 1);
const DEMI = 1.7;

type Terrain = { grille: GrillePlancher; sol: Int16Array; semis: ReturnType<typeof geometrieCubes> };
let cache: Terrain | null = null;

function hauteurBrute(x: number, z: number): { h: number; zone: 'sentier' | 'talus' | 'epaule' | 'bord' | 'pente' } {
  const dz = z - axeZ(x);
  if (Math.abs(dz) <= DEMI) return { h: 0, zone: 'sentier' };
  if (dz < 0) {
    const n = -dz - DEMI;
    const haut = 1.3 + 2.2 * vnoise(x / 13, 0.5, 801) + 1.0 * vnoise(x / 5, 2.5, 802);
    // petit talus (1 à 4 de haut), une épaule étroite qui ondule, puis le versant retombe : le ciel et les sommets derrière
    const monte = Math.min(haut, n * (0.5 + 0.3 * vnoise(x / 9, z / 9, 803)));
    const epaule = (fbm(x / 18, z / 18, 804, 3) - 0.5) * 2.6 * clamp((n - 4) / 6, 0, 1);
    const retombe = Math.max(0, n - 13 - 5 * vnoise(x / 17, 4.5, 808)) * 0.6;
    return { h: Math.round(monte + epaule - retombe), zone: n < 6 ? 'talus' : 'epaule' };
  }
  const s = dz - DEMI;
  // côté caméra : un replat herbeux d'une dizaine d'unités (quelques bosses d'un bloc), puis la pente
  const replat = 10 + 4 * vnoise(x / 9, 1.5, 805);
  if (s < replat) return { h: s > 3 && s < 8 && Math.abs(x) > 5 && vnoise(x / 6, z / 6, 809) > 0.74 ? 1 : 0, zone: 'bord' };
  const pente = (s - replat) * (0.45 + 0.2 * vnoise(x / 11, z / 11, 806)) + (vnoise(x / 5, z / 5, 807) - 0.5) * 1.2;
  return { h: -Math.max(1, Math.round(pente)), zone: 'pente' };
}

function getTerrain(): Terrain {
  if (cache) return cache;
  const { sx: SX, sz: SZ, sy: SY } = ZONE;
  const g = new GrillePlancher(SX, SY, SZ);
  const sol = new Int16Array(SX * SZ);
  const zone = new Uint8Array(SX * SZ);
  const I = (x: number, z: number) => x + SX * z;
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const r = hauteurBrute(gx + 0.5 + ZONE.x0, gz + 0.5 + ZONE.z0);
      sol[I(gx, gz)] = clamp(r.h, -YOFF + 2, SY - YOFF - 22);
      zone[I(gx, gz)] = r.zone === 'sentier' ? 0 : r.zone === 'talus' ? 1 : r.zone === 'epaule' ? 2 : r.zone === 'bord' ? 3 : 4;
    }
  const hAt = (x: number, z: number) => sol[I(clamp(x, 0, SX - 1), clamp(z, 0, SZ - 1))];
  const expose = (gx: number, gz: number) => Math.min(hAt(gx - 1, gz), hAt(gx + 1, gz), hAt(gx, gz - 1), hAt(gx, gz + 1)) < sol[I(gx, gz)];
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const i = I(gx, gz);
      const top = sol[i] + YOFF - 1;
      const bas = Math.max(0, Math.min(top, hAt(gx - 1, gz) + YOFF - 1, hAt(gx + 1, gz) + YOFF - 1, hAt(gx, gz - 1) + YOFF - 1, hAt(gx, gz + 1) + YOFF - 1) - 1);
      g.plancher[i] = bas;
      const marche = Math.max(Math.abs(hAt(gx + 1, gz) - hAt(gx - 1, gz)), Math.abs(hAt(gx, gz + 1) - hAt(gx, gz - 1)));
      const n = vnoise(gx / 4, gz / 4, 811), m = vnoise(gx / 10, gz / 10, 812);
      let surf: number;
      if (zone[i] === 0) surf = n > 0.7 ? B.piste : n < 0.14 ? B.cailloutis : B.sand; // sentier : terre battue claire, cailloux
      else if (zone[i] === 3) surf = n < 0.07 ? B.gravel : B.grass;
      else if (marche >= 3 || (zone[i] === 1 && (m > 0.7 || (expose(gx, gz) && m > 0.36)))) surf = n > 0.66 ? B.gravel : B.stone; // talus : ressauts de roche, replats d'herbe // barres rocheuses du talus, éboulis
      else if (zone[i] === 4 && m > 0.66) surf = n > 0.5 ? B.gravel : B.stone;
      else surf = n > 0.9 ? B.gravel : B.grass;
      const roc = surf === B.stone || surf === B.gravel;
      const herbe = surf === B.grass;
      for (let y = bas; y < top; y++) g.set(gx, y, gz, roc || y < top - 3 ? B.stone : herbe ? B.reeds : B.dirt);
      // talus herbeux : blocs aux côtés verts (pas de bande de terre à chaque marche)
      g.set(gx, top, gz, herbe && Math.min(hAt(gx - 1, gz), hAt(gx + 1, gz), hAt(gx, gz - 1), hAt(gx, gz + 1)) < sol[i] ? B.reeds : surf);
    }
  const pieds = (x: number, z: number) => sol[I(x - ZONE.x0, z - ZONE.z0)] + YOFF;
  const zs = (x: number, dz: number) => Math.floor(axeZ(x) + dz);
  // éléments posés à la main autour du point d'arrêt (x = 0), dans le champ de la caméra « large »
  const roches: [number, number, number][] = [[3, -4, 1.3], [-4, -5, 1.7], [8, -7, 1.3], [-9, -4, 1.2], [-4, 5, 1.0], [5, 6, 1.2], [13, -5, 2.0], [-14, -6, 1.6], [10, 4, 1.0]];
  roches.forEach(([x, dz, r], n) => rocher(g, x - ZONE.x0, pieds(x, zs(x, dz)), zs(x, dz) - ZONE.z0, r, 900 + n, n % 2 === 0));
  const arbres: [number, number, number, number][] = [
    // x, écart en z à l'axe, type (0 épinette, 1 épinette mince, 2 pin, 3 chicot), tirage
    [-7, -9, 0, 0.2], [7, -11, 1, 0.3], [13, -9, 0, 0.5], [-14, -10, 1, 0.6], [-1, -14, 1, 0.1], [19, -8, 2, 0.2], [-21, -8, 1, 0.6], [25, -11, 0, 0.6],
    // plantés plus bas, côté caméra : leurs cimes remontent dans le bas du cadre
    [-8, 22, 1, 0.5], [9, 21, 0, 0.3], [14, 25, 1, 0.7], [-14, 24, 2, 0.6], [19, 19, 0, 0.5], [-20, 18, 1, 0.7],
    [9, -5, 3, 0.2],
  ];
  for (const [x, dz, type, r] of arbres) {
    const z = zs(x, dz), y0 = pieds(x, z);
    if (type === 0) epinette(g, x - ZONE.x0, y0, z - ZONE.z0, r);
    else if (type === 1) epinette(g, x - ZONE.x0, y0, z - ZONE.z0, r, true);
    else if (type === 2) pin(g, x - ZONE.x0, y0, z - ZONE.z0, r);
    else chicot(g, x - ZONE.x0, y0, z - ZONE.z0, 4);
  }
  // le reste : semis clairsemé (le versant est sec et ouvert)
  for (let n = 0; n < 150; n++) {
    const gx = 4 + Math.floor(hash2(n, 1, 821) * (SX - 8)), gz = 4 + Math.floor(hash2(n, 2, 821) * (SZ - 8));
    const i = I(gx, gz);
    const x = gx + ZONE.x0;
    if (zone[i] === 0 || zone[i] === 3 || Math.abs(x) < 26) continue;
    if (g.get(gx, sol[i] + YOFF, gz) !== B.air) continue;
    const r = hash2(n, 3, 821), r2 = hash2(n, 4, 821);
    if (r < 0.35) rocher(g, gx, sol[i] + YOFF, gz, 1.1 + r2 * 2, n);
    else if (r < 0.62) epinette(g, gx, sol[i] + YOFF, gz, r2);
    else if (r < 0.82) epinette(g, gx, sol[i] + YOFF, gz, r2, true);
    else pin(g, gx, sol[i] + YOFF, gz, r2);
  }
  // touffes d'herbe sèche, cailloux, quelques fleurs (cubes hors grille)
  const cubes: Cube[] = [];
  for (let gz = 20; gz < SZ - 6; gz++)
    for (let gx = 10; gx < SX - 10; gx++) {
      const i = I(gx, gz);
      if (g.get(gx, sol[i] + YOFF, gz) !== B.air) continue;
      const x = gx + ZONE.x0, z = gz + ZONE.z0, y = sol[i];
      const h1 = hash2(gx, gz, 831), h2 = hash2(gx, gz, 832), h3 = hash2(gx, gz, 833);
      if (zone[i] === 0) {
        if (h1 < 0.07) cubes.push({ c: [x + 0.2 + h2 * 0.6, y + 0.06, z + 0.2 + h3 * 0.6], s: [0.2 + h3 * 0.14, 0.12, 0.2 + h2 * 0.12], col: h3 > 0.5 ? '#9a9288' : '#b8ad9c' });
      } else if (h1 < 0.26) {
        touffe(cubes, x + 0.2 + h3 * 0.6, y, z + 0.2 + h2 * 0.6, 0.25 + h2 * 0.4, h3 > 0.5 ? '#a8a04a' : '#7d9a3c', h3 > 0.5 ? '#d6c66a' : '#a9c052', gx * 7 + gz);
      } else if (h1 > 0.95) {
        const fh = 0.2 + h2 * 0.2;
        cubes.push({ c: [x + 0.5, y + fh / 2, z + 0.5], s: [0.06, fh, 0.06], col: '#6f8f38' });
        cubes.push({ c: [x + 0.5, y + fh + 0.07, z + 0.5], s: [0.17, 0.14, 0.17], col: h3 > 0.6 ? '#f2d03a' : h3 > 0.25 ? '#f4efe2' : '#a877dc' });
      }
    }
  cache = { grille: g, sol, semis: geometrieCubes(cubes) };
  return cache;
}

/** Herbe sèche d'août en plein soleil : plus jaune que dans la vallée. */
const nuanceSec = (x: number, _y: number, z: number, id: number): readonly [number, number, number] => {
  if (id === B.grass || id === B.reeds) {
    const k = 0.45 + 0.9 * vnoise(x / 13, z / 13, 841);
    return [1.02 + 0.2 * k, 0.94, 0.74 - 0.14 * k];
  }
  if (id === B.stone || id === B.gravel) return [1.08, 1.02, 0.92];
  return [1, 1, 1];
};

/** Sentier de terre battue : un ton plus sombre que le sable et la piste claire du kit (sinon il brûle en plein soleil). */
const teinteSec = (x: number, y: number, z: number, id: number): number => (id === B.piste || id === B.sand || id === B.cailloutis ? 0.66 + 0.1 * vnoise(x / 6, z / 6, 842) : id === B.grass || id === B.reeds ? 0.68 + 0.2 * vnoise(x / 11, z / 11, 843) : teinteNature(x, y, z, id));

const NUAGES = anneauNuages([0, 0, -200], 11, 20, 150);

export const Sentier: React.FC<PropsSentier> = ({ lointain = true, semis = true }) => {
  const t = getTerrain();
  return (
    <group>
      <VoxelWorld grid={t.grille} position={[ZONE.x0, -YOFF, ZONE.z0]} tint={teinteSec} nuance={nuanceSec} />
      {semis ? <mesh geometry={t.semis} material={matiereCubes()} receiveShadow /> : null}
      {lointain ? (
        <>
          {/* le sentier domine la vallée de 92 unités : au-delà de l'épaule, on voit le massif du nord */}
          <group position={[0, -92, -130]}>
            <Montagnes ech={8} riviere={ruisseauX} />
          </group>
          <Nuages liste={NUAGES} />
        </>
      ) : null}
    </group>
  );
};

/** Plein soleil d'un après-midi d'août : soleil haut et blanc-chaud venu de la gauche, ombres nettes, ciel bleu franc, chaleur. */
const LOOK_SENTIER: Look = {
  ...LOOK_MATIN,
  sunDir: soleil(-68, 34),
  sunColor: '#fff1d4',
  sunIntensity: 3.3,
  skyLight: '#a6c8ff',
  groundLight: '#7a6a3c',
  hemiIntensity: 0.5,
  horizon: '#dcebf2',
  zenith: '#2f7fe0',
  fog: '#e4e6d6',
  fogNear: 80,
  fogFar: 3200,
  exposure: 0.96,
  bloom: 0.46,
  vignette: 0.38,
  saturation: 0.2,
  contrast: 0.12,
};

const pt = (x: number, dz = 0): V3 => [x, 0, axeZ(x) + dz];
/** cap (degrés, 0 = +Z, 90 = +X) d'un marcheur qui suit le sentier vers +X au point x */
const cap = (x: number) => (Math.atan2(1, axeZ(x + 0.5) - axeZ(x - 0.5)) * 180) / Math.PI;

export const REPERES_SENTIER = {
  /** ligne de marche (milieu du sentier, y = 0), de gauche à droite de l'écran */
  ligne: {
    /** entrée de champ (hors cadre à gauche pour la caméra « large ») */
    depart: pt(-13),
    /** arrêt de la mule (elle renifle, rue) : centre du cadre */
    arret: pt(0),
    /** sortie de champ à droite (elle détale) ; le garde court derrière jusque-là */
    sortie: pt(15),
    /** plus loin encore, pour une fuite qui continue hors champ */
    fuite: pt(30),
    /** point du milieu du sentier pour un x quelconque (−60 ≤ x ≤ 60), décalé de dz vers le sud */
    point: pt,
    /** cap du sentier au point x (≈ 90 : vers +X) */
    cap,
    /** largeur praticable */
    largeur: DEMI * 2,
  },
  /** place du garde quand la mule s'arrête : 3,2 derrière elle sur le sentier */
  garde: pt(-3.2),
  /** hauteur du sol (y) au point (x, z) */
  hauteurSol: (x: number, z: number): number => {
    const gx = Math.floor(x - ZONE.x0), gz = Math.floor(z - ZONE.z0);
    if (gx < 0 || gz < 0 || gx >= ZONE.sx || gz >= ZONE.sz) return 0;
    return getTerrain().sol[gx + ZONE.sx * gz];
  },
  look: LOOK_SENTIER,
  ombres: { shadowSize: 30, shadowCenter: [0, 1, 0] as V3 },
  cameras: {
    /** plan d'ensemble du gag : la mule (2,5 de long) et le garde tiennent dans la largeur, ciel et sommets en haut */
    large: { pos: [2.6, 2.7, 19.5], target: [0.3, 2.0, 0], fov: 42 } as Cam,
    /** gros plan sur la caisse accrochée au flanc de la mule côté caméra (castor en sueur) */
    caisse: { pos: [1.4, 1.9, 6.2], target: [0, 1.3, 0.6], fov: 34, bokeh: 2.5, focus: 5.7 } as Cam,
    /** la mule détale : la caméra a pivoté vers la droite et un peu reculé */
    fuite: { pos: [1.5, 2.8, 21], target: [6, 2.0, 0], fov: 44 } as Cam,
  },
};
