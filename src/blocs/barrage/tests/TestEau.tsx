import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid, melangeBarrage } from '../../kit/voxel';
import { fbm, hash2, vnoise } from '../../kit/noise';
import { Cam, camKeys, dist } from '../../kit/camera';
import { AUTOMNE, ESPACE, cycleSaisons } from '../../kit/saisons';
import { E } from '../../../anim/motion';

// Test des matières du kit (composition BarrageTestEau, 10 s) :
//  0-150   vue du ciel (satellite) → descente continue jusqu'au ras de l'eau, face au soleil
//  150-200 au ras de l'eau : scintillement, écume des rives, glace, barrage varié
//  200-255 saisons en accéléré (automne → hiver → printemps → été) : neige, gel, feuillage
//  255-300 look ESPACE : le diorama flotte sur un ciel étoilé
// Petit lac avec berges, barrage varié (melangeBarrage + variantes), hutte, roseaux,
// plaque de glace (B.ice), coin enneigé (B.snowGrass, B.spruceSnow).

const SX = 128;
const SY = 40;
const SZ = 128;
/** y du dernier bloc d'eau (surface visible = WL + 1 − 0,125) */
const WL = 20;
const CREST = WL + 2;
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const damZ = (x: number) => 30 + 7 * ((x - 64) / 46) ** 2;

let cache: Grid | null = null;
function getLac(): Grid {
  if (cache) return cache;
  const g = new Grid(SX, SY, SZ);
  const heights = new Int16Array(SX * SZ);
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      const xc = x + 0.5, zc = z + 0.5;
      const sd = zc - damZ(xc);
      const snowy = xc + (vnoise(x / 6, z / 6, 9) - 0.5) * 10 > 92 && zc > 84;
      let h: number;
      let surf: number;
      let water = -1;
      const hi = 23 + fbm(x / 30, z / 30, 4, 3) * 6;
      if (sd > 0) {
        const r = Math.hypot((xc - 64) / 47, (zc - 76) / 41) + (fbm(x / 18, z / 18, 5, 3) - 0.5) * 0.28;
        if (r < 1) {
          const depth = 1 + Math.round(7 * sm(0, 0.62, 1 - r) + (vnoise(x / 6, z / 6, 6) - 0.5) * 1.6);
          h = WL - Math.max(1, depth);
          const n = vnoise(x / 4, z / 4, 7);
          surf = depth <= 2 ? (n > 0.55 ? B.sand : n > 0.3 ? B.gravel : B.mud) : depth <= 3 && n > 0.7 ? B.gravel : B.mud;
          water = WL;
        } else {
          h = Math.round(WL + 1 + Math.min(hi - WL - 1, (r - 1) * 16 + (vnoise(x / 5, z / 5, 8) - 0.5) * 1.5));
          const beach = r < 1.07 && h <= WL + 1;
          surf = beach ? (vnoise(x / 5, z / 5, 10) > 0.45 ? B.sand : B.gravel) : snowy ? B.snowGrass : B.grass;
        }
      } else {
        // aval : prairie humide plus basse, petit ruisseau
        const cx = 64 + 9 * Math.sin(zc / 9);
        const creek = sd < -7 && Math.abs(xc - cx) < 1.8;
        const t = sm(0, 12, -sd);
        h = Math.round(WL - 5 * t + (vnoise(x / 6, z / 6, 11) - 0.5) * 1.2);
        if (Math.abs(xc - 64) > 50) h = Math.max(h, Math.round(hi));
        surf = B.grass;
        if (creek) {
          h -= 2;
          surf = B.gravel;
          water = h + 1;
        }
      }
      heights[x + SX * z] = h;
      g.fill(x, 0, z, x, h - 4, z, B.stone);
      g.fill(x, Math.max(0, h - 3), z, x, h - 1, z, surf === B.mud || surf === B.sand || surf === B.gravel ? B.mud : B.dirt);
      g.set(x, h, z, surf);
      if (water > h) g.fill(x, h + 1, z, x, water, z, B.water);
    }
  // barrage varié (arc) : crête large de 3, talus amont dans l'eau, talus aval
  for (let z = 10; z < 50; z++)
    for (let x = 14; x < 114; x++) {
      const sd = z + 0.5 - damZ(x + 0.5);
      if (sd < -9 || sd > 5) continue;
      let top: number;
      if (Math.abs(sd) <= 1.5) top = CREST + (hash2(x >> 1, 0, 3) > 0.75 ? 1 : 0);
      else if (sd > 1.5) top = Math.round(CREST - (sd - 1.5) * 1.4);
      else top = Math.round(CREST - (-1.5 - sd) * 0.85 + (vnoise(x / 3, sd / 2, 12) - 0.5) * 2);
      const h = heights[x + SX * z];
      if (top <= h) continue;
      for (let y = Math.max(0, h - 1); y <= top; y++) g.set(x, y, z, melangeBarrage(x, y, z, y === top || sd < -1.5));
    }
  // bûches qui dépassent
  for (let i = 0; i < 26; i++) {
    const x = 20 + Math.floor(hash2(i, 1, 13) * 88);
    const z = Math.floor(damZ(x + 0.5) - 1 - hash2(i, 2, 13) * 3);
    const y = g.top(x, z) + 1;
    if (hash2(i, 3, 13) > 0.5) g.fill(x, y, z, x, y + Math.floor(hash2(i, 4, 13) * 2), z, B.log);
    else for (let k = 0; k < 4; k++) g.set(x, CREST - 1, z - k, B.brush);
  }
  // hutte
  const LX = 48, LZ = 44, LR = 4.6;
  for (let z = LZ - 6; z <= LZ + 6; z++)
    for (let x = LX - 6; x <= LX + 6; x++) {
      const d = Math.hypot(x + 0.5 - LX, z + 0.5 - LZ) / LR + (vnoise(x / 2, z / 2, 14) - 0.5) * 0.25;
      if (d >= 1) continue;
      const top = Math.max(WL, Math.round(WL + 4 * Math.sqrt(1 - d * d) - 0.5));
      for (let y = heights[x + SX * z]; y <= top; y++) g.set(x, y, z, y === top ? melangeBarrage(x, y, z) : B.branches);
    }
  // plaque de glace sur la partie nord-est du lac
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      if (g.get(x, WL, z) !== B.water) continue;
      if (x + (vnoise(x / 5, z / 5, 15) - 0.5) * 12 > 80 && z + (vnoise(x / 5, z / 5, 16) - 0.5) * 10 > 86) g.set(x, WL, z, B.ice);
    }
  // roseaux le long des rives peu profondes
  for (let z = 1; z < SZ - 1; z++)
    for (let x = 1; x < SX - 1; x++) {
      if (g.get(x, WL, z) !== B.water || g.get(x, WL - 1, z) === B.water) continue;
      if (hash2(x, z, 17) > 0.55 || x > 78) continue;
      g.set(x, WL, z, B.reeds);
      if (hash2(x, z, 18) > 0.6) g.set(x, WL + 1, z, B.reeds);
    }
  // arbres (épinettes ; enneigées dans le coin nord-est)
  for (let cz = 0; cz < SZ / 5; cz++)
    for (let cx = 0; cx < SX / 5; cx++) {
      const x = cx * 5 + Math.floor(hash2(cx, cz, 21) * 5), z = cz * 5 + Math.floor(hash2(cx, cz, 22) * 5);
      if (x < 2 || z < 2 || x >= SX - 2 || z >= SZ - 2) continue;
      const top = g.get(x, g.top(x, z), z);
      if (top !== B.grass && top !== B.snowGrass) continue;
      const sd = z + 0.5 - damZ(x + 0.5);
      if (sd > -12 && sd < 6 && x > 10 && x < 118) continue;
      if (hash2(cx, cz, 23) > 0.55) continue;
      const leaf = top === B.snowGrass ? B.spruceSnow : B.spruce;
      const y0 = g.top(x, z) + 1;
      const H = 7 + Math.floor(hash2(cx, cz, 24) * 6);
      g.fill(x, y0, z, x, y0 + H - 2, z, B.log);
      for (let k = 2; k <= H; k++) {
        const rr = Math.max(0, Math.round(((H - k) / (H - 2)) * 2.4 - (k % 2 ? 0.8 : 0)));
        for (let dz = -rr; dz <= rr; dz++)
          for (let dx = -rr; dx <= rr; dx++) if (Math.abs(dx) + Math.abs(dz) <= rr + (rr >= 2 ? 1 : 0) && g.get(x + dx, y0 + k, z + dz) === B.air) g.set(x + dx, y0 + k, z + dz, leaf);
      }
      g.set(x, y0 + H + 1, z, leaf);
    }
  cache = g;
  return g;
}

// ——— Caméra et ambiance ———
const SURF = WL + 1 - 0.125;
const C = (pos: Cam['pos'], target: Cam['target'], fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });
const CIEL = C([64, 236, 70], [64, 18, 70.01], 31, { up: [1, 0, 0] });
const OBLIQUE = C([14, 64, 18], [64, 19, 70], 42);
const RAS = C([46, SURF + 1.5, 64], [112, SURF - 1.5, 60], 38);
const RAS2 = C([54, SURF + 0.8, 70], [124, SURF + 1.4, 76], 34, { focus: 30, bokeh: 1.0 });
const SAISONS = C([118, 58, 8], [62, 19, 66], 44);
const ESPACE_CAM = C([-150, 120, -170], [64, 14, 64], 30);

export const PLANS_EAU = { ciel: 0, ras: 150, saisons: 200, espace: 255 } as const;

function camAt(f: number): Cam {
  if (f < PLANS_EAU.saisons)
    return camKeys(f, [
      [0, CIEL],
      [20, CIEL],
      [95, OBLIQUE, E.inOut],
      [150, RAS, E.out],
      [200, RAS2, E.inOut],
    ]);
  if (f < PLANS_EAU.espace) return camKeys(f, [[PLANS_EAU.saisons, SAISONS], [PLANS_EAU.espace, C([110, 52, 12], [60, 19, 68], 44)]]);
  return camKeys(f, [[PLANS_EAU.espace, ESPACE_CAM], [300, C([-140, 100, -150], [64, 16, 64], 31)]]);
}

function lookAt(f: number, cam: Cam): Look {
  if (f >= PLANS_EAU.espace) return ESPACE;
  const base = f >= PLANS_EAU.saisons ? cycleSaisons(0.75 + ((f - PLANS_EAU.saisons) / (PLANS_EAU.espace - PLANS_EAU.saisons)) * 1.0, 0.3) : AUTOMNE;
  const d = dist(cam.pos, cam.target);
  const alt = Math.max(0, cam.pos[1] - 30);
  return { ...base, fogNear: base.fogNear + 0.9 * d + 0.5 * alt, fogFar: base.fogFar + 2.4 * d + 0.6 * alt };
}

export const BarrageTestEau: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = getLac();
  const cam = camAt(f);
  // débogage : --props='{"eau":{"rive":0}}' remplace des réglages de l'eau
  const dbg = getInputProps() as { eau?: Look['eau'] };
  const look0 = lookAt(f, cam);
  const look = dbg.eau ? { ...look0, eau: { ...(look0.eau ?? {}), ...dbg.eau } } : look0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={width} height={height} cam={cam} look={look} frame={f}>
        <VoxelWorld grid={grid} />
      </Stage>
    </AbsoluteFill>
  );
};
